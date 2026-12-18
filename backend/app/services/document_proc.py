"""Document extraction pipeline: PyMuPDF, pdfplumber, Pillow, and Tesseract OCR fallback."""
from __future__ import annotations

import io
import re
import shutil
from dataclasses import dataclass
from typing import List, Tuple

import pymupdf as fitz  # PyMuPDF
import pdfplumber
from PIL import Image

from app.core.security import sanitize_untrusted_text


@dataclass
class ExtractedPage:
    page_number: int
    text: str
    ocr_used: bool


@dataclass
class DocumentExtractionResult:
    pages: List[ExtractedPage]
    full_text: str
    page_count: int
    ocr_used: bool
    injection_flags: List[str]
    warnings: List[str]


def is_tesseract_available() -> bool:
    return shutil.which("tesseract") is not None


def _ocr_pil_image(img: Image.Image) -> Tuple[str, bool]:
    if not is_tesseract_available():
        return "", False
    import pytesseract

    gray = img.convert("L")
    text = pytesseract.image_to_string(gray)
    return text or "", True


def extract_document_text(content: bytes, filename: str) -> DocumentExtractionResult:
    """Extract text from PDF, image, or plain text with OCR fallback and prompt-injection filtering."""
    lower = (filename or "").lower()
    warnings: List[str] = []
    pages: List[ExtractedPage] = []
    ocr_used = False

    if lower.endswith((".txt", ".md", ".csv")):
        raw = content.decode("utf-8", errors="replace")
        cleaned, flags = sanitize_untrusted_text(raw)
        pages.append(ExtractedPage(page_number=1, text=cleaned, ocr_used=False))
        return DocumentExtractionResult(
            pages=pages,
            full_text=cleaned,
            page_count=1,
            ocr_used=False,
            injection_flags=flags,
            warnings=warnings,
        )

    if lower.endswith(".docx"):
        import xml.etree.ElementTree as ET
        import zipfile

        paragraphs: List[str] = []
        with zipfile.ZipFile(io.BytesIO(content)) as zf:
            if "word/document.xml" in zf.namelist():
                xml_bytes = zf.read("word/document.xml")
                root = ET.fromstring(xml_bytes)
                ns = {"w": "http://schemas.openxmlformats.org/wordprocessingml/2006/main"}
                for p in root.findall(".//w:p", ns):
                    txt = "".join(t.text or "" for t in p.findall(".//w:t", ns)).strip()
                    if txt:
                        paragraphs.append(txt)
        raw_docx = "\n".join(paragraphs)
        cleaned, flags = sanitize_untrusted_text(raw_docx)
        pages.append(ExtractedPage(page_number=1, text=cleaned, ocr_used=False))
        return DocumentExtractionResult(
            pages=pages,
            full_text=cleaned,
            page_count=1,
            ocr_used=False,
            injection_flags=flags,
            warnings=warnings,
        )

    if lower.endswith((".png", ".jpg", ".jpeg")):
        img = Image.open(io.BytesIO(content))
        ocr_text, did_ocr = _ocr_pil_image(img)
        if not did_ocr:
            warnings.append("Tesseract OCR binary is not installed on this host; scanned image text could not be extracted.")
        cleaned, flags = sanitize_untrusted_text(ocr_text)
        pages.append(ExtractedPage(page_number=1, text=cleaned, ocr_used=did_ocr))
        return DocumentExtractionResult(
            pages=pages,
            full_text=cleaned,
            page_count=1,
            ocr_used=did_ocr,
            injection_flags=flags,
            warnings=warnings,
        )

    # PDF Extraction: PyMuPDF primary + pdfplumber supplement + OCR fallback on low-text pages
    all_flags: List[str] = []
    doc = fitz.open(stream=content, filetype="pdf")
    try:
        plumber_texts: dict[int, str] = {}
        try:
            with pdfplumber.open(io.BytesIO(content)) as pdf:
                for idx, p in enumerate(pdf.pages, start=1):
                    plumber_texts[idx] = p.extract_text() or ""
        except Exception:
            plumber_texts = {}

        for idx in range(len(doc)):
            page_num = idx + 1
            fitz_page = doc.load_page(idx)
            text = (fitz_page.get_text("text") or "").strip()
            p_text = (plumber_texts.get(page_num) or "").strip()
            if len(p_text) > len(text):
                text = p_text

            page_ocr = False
            if len(text) < 25:
                # Scanned page fallback
                pix = fitz_page.get_pixmap(dpi=200)
                img = Image.open(io.BytesIO(pix.tobytes("png")))
                ocr_text, did_ocr = _ocr_pil_image(img)
                if did_ocr and ocr_text.strip():
                    text = ocr_text.strip()
                    page_ocr = True
                    ocr_used = True
                elif not did_ocr and len(text) == 0:
                    warnings.append(f"Page {page_num} appears scanned, and Tesseract OCR is unavailable on this server.")

            cleaned, flags = sanitize_untrusted_text(text)
            all_flags.extend(flags)
            pages.append(ExtractedPage(page_number=page_num, text=cleaned, ocr_used=page_ocr))
    finally:
        page_count = len(doc)
        doc.close()

    full_text = "\n\n".join(p.text for p in pages if p.text.strip())
    return DocumentExtractionResult(
        pages=pages,
        full_text=full_text,
        page_count=page_count,
        ocr_used=ocr_used,
        injection_flags=list(dict.fromkeys(all_flags)),
        warnings=list(dict.fromkeys(warnings)),
    )


def parse_syllabus_structure(raw_text: str) -> List[dict]:
    """Deterministically parse syllabus text into Units/Modules and Topics."""
    lines = [ln.strip() for ln in raw_text.splitlines() if ln.strip()]
    unit_re = re.compile(r"^(?:unit|module|chapter)\s*[-:]?\s*(\d+|[ivx]+)\s*[:.\-]?\s*(.*)$", re.IGNORECASE)
    units: List[dict] = []
    current_unit: dict | None = None

    for ln in lines:
        m = unit_re.match(ln)
        if m:
            num_raw = m.group(1)
            unit_num = int(num_raw) if num_raw.isdigit() else len(units) + 1
            title = m.group(2).strip() or f"Module {unit_num}"
            current_unit = {"unit_number": unit_num, "title": title[:180], "topics": []}
            units.append(current_unit)
            continue

        if current_unit is None:
            current_unit = {"unit_number": 1, "title": "Core Syllabus", "topics": []}
            units.append(current_unit)

        # Split comma/semicolon separated topic lists on reasonable lines
        if len(ln) <= 220 and not ln.lower().startswith(("course outcome", "text book", "reference")):
            parts = [p.strip("•-* \t") for p in re.split(r"[;]", ln) if p.strip("•-* \t")]
            for p in parts:
                if 4 <= len(p) <= 180:
                    current_unit["topics"].append(p)

    return [u for u in units if u["topics"] or u["title"]]
