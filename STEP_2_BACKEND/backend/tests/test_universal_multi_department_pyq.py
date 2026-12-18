"""Universal Multi-Department PYQ Acceptance Test across 8 distinct academic disciplines + DOCX + metadata detection."""
from __future__ import annotations

import io
import zipfile

import pymupdf as fitz

from tests.conftest import register_and_get_headers


def _make_pdf(lines: list[str]) -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    y = 50
    for ln in lines:
        page.insert_text((45, y), ln, fontsize=10.5)
        y += 20
    out = doc.tobytes()
    doc.close()
    return out


def _make_docx(lines: list[str]) -> bytes:
    paragraphs = "".join(
        f"<w:p><w:r><w:t>{ln.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')}</w:t></w:r></w:p>"
        for ln in lines
    )
    xml = (
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
        f"<w:body>{paragraphs}</w:body></w:document>"
    )
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("[Content_Types].xml", '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>')
        zf.writestr("word/document.xml", xml)
    return buf.getvalue()


UNIVERSAL_SUBJECT_CASES = [
    (
        "CS301",
        "Data Structures & Algorithms",
        [
            "Calcutta Institute University",
            "B.Tech Department: Computer Science Engineering Semester: 3 Year: 2024 Full Marks: 70",
            "1. Define AVL tree rotations and balance factor with an example. [5]",
            "2. Design a dynamic programming algorithm for longest common subsequence and analyze complexity. [10]",
            "OR",
            "3. Explain Dijkstra shortest path algorithm using priority queue and graph traversal. [10]",
        ],
    ),
    (
        "EC302",
        "Network Theory",
        [
            "West Bengal Technical University",
            "B.Tech Department: Electronics and Communication Semester: 3 Year: 2023",
            "1. State and prove Thevenin theorem and Norton equivalent circuit. [8]",
            "2. Calculate Z-parameters and ABCD parameters for a symmetric two-port T-network. [10]",
        ],
    ),
    (
        "ME401",
        "Thermodynamics",
        [
            "State Engineering University",
            "B.Tech Department: Mechanical Engineering Semester: 4 Year: 2024",
            "1. Derive the thermal efficiency of a reversible Carnot cycle and explain entropy generation. [10]",
            "2. Calculate enthalpy and dryness fraction in an ideal Rankine steam power cycle. [10]",
        ],
    ),
    (
        "CE501",
        "Structural Analysis",
        [
            "National Technical University",
            "B.Tech Department: Civil Engineering Semester: 5 Year: 2023",
            "1. Determine bending moment and shear force diagram for a simply supported beam. [10]",
            "2. Analyze axial member forces in a Warren pin-jointed truss by method of joints. [10]",
        ],
    ),
    (
        "EE502",
        "Power Systems",
        [
            "Eastern Power University",
            "B.Tech Department: Electrical Engineering Semester: 5 Year: 2024",
            "1. Derive Newton-Raphson load flow equations using bus admittance matrix Y-bus. [10]",
            "2. Calculate symmetrical three-phase fault current using per-unit reactance diagram. [8]",
        ],
    ),
    (
        "MA201",
        "Linear Algebra",
        [
            "Premier Science University",
            "B.Sc Department: Mathematics Semester: 2 Year: 2023",
            "1. State and prove Rank-Nullity theorem for finite-dimensional vector spaces. [8]",
            "2. Calculate eigenvalues, eigenvectors, and singular value decomposition of a matrix. [10]",
        ],
    ),
    (
        "PH102",
        "Electromagnetism",
        [
            "Central Physics University",
            "B.Sc Department: Physics Semester: 2 Year: 2024",
            "1. Derive Maxwell electromagnetic wave equations in vacuum using Gauss and Ampere laws. [10]",
            "2. Calculate electric field intensity inside a uniformly charged dielectric sphere. [8]",
        ],
    ),
    (
        "CM204",
        "Financial Accounting",
        [
            "Metropolitan Commerce University",
            "B.Com Department: Commerce Semester: 4 Year: 2024",
            "1. Prepare a cash flow statement separating operating, investing, and financing activities. [10]",
            "2. Compare straight-line depreciation method and written-down value depreciation in trial balance. [8]",
        ],
    ),
]


def test_universal_eight_subject_pyq_ingestion_without_predefined_syllabus(client):
    headers = register_and_get_headers(client, "universal_pyq@eduvance.org", "Universal Tester")

    for idx, (code, name, lines) in enumerate(UNIVERSAL_SUBJECT_CASES):
        subj = client.post(
            "/api/academics/subjects",
            headers=headers,
            json={"code": code, "name": name},
        ).json()

        # Upload as PDF for first 7 and DOCX for 8th (Commerce) to verify multi-format ingestion!
        if idx == len(UNIVERSAL_SUBJECT_CASES) - 1:
            payload_bytes = _make_docx(lines)
            fname = f"{code}_2024.docx"
            mime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        else:
            payload_bytes = _make_pdf(lines)
            fname = f"{code}_paper.pdf"
            mime = "application/pdf"

        up = client.post(
            "/api/pyq/upload",
            headers=headers,
            data={"subject_id": str(subj["id"]), "exam_type": "End-Semester"},
            files={"file": (fname, payload_bytes, mime)},
        )
        assert up.status_code == 201, f"{code} failed: {up.text}"
        assert up.json()["questions_extracted"] >= 2

        # Verify dynamic metadata detection + provisional taxonomy inference
        docs = client.get(f"/api/pyq/documents?subject_id={subj['id']}", headers=headers).json()
        assert len(docs) == 1
        assert docs[0]["exam_year"] in (2023, 2024)
        assert docs[0]["detected_metadata"]["programme"] != ""

        analytics = client.get(f"/api/pyq/analytics/{subj['id']}", headers=headers).json()
        assert analytics["has_provisional_taxonomy"] is True
        assert "not an official syllabus" in analytics["taxonomy_disclaimer"].lower()
        assert analytics["matched_questions"] >= 2
        assert len(analytics["bloom_distribution"]) >= 1

        # Confirm metadata edit endpoint works
        confirm = client.patch(
            f"/api/pyq/documents/{docs[0]['id']}",
            headers=headers,
            json={"metadata_confirmed": True, "exam_year": docs[0]["exam_year"]},
        )
        assert confirm.status_code == 200
        assert confirm.json()["metadata_confirmed"] is True

    # Verify OR-alternative detection on CS301
    cs_subj = [s for s in client.get("/api/academics/subjects", headers=headers).json() if s["code"] == "CS301"][0]
    cs_qs = client.get(f"/api/pyq/questions/{cs_subj['id']}", headers=headers).json()
    assert any(q["is_or_alternative"] for q in cs_qs)
