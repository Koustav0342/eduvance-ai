"""PYQ Intelligence Engine: segmentation, normalization, TF-IDF classification, similarity clustering, and weighted scoring."""
from __future__ import annotations

import math
import re
from collections import defaultdict
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sqlalchemy.orm import Session

from app.models.academics import Subject, Topic, Unit
from app.models.pyq import ExtractedQuestion, PYQDocument
from app.services.document_proc import extract_document_text

_QUESTION_SPLIT_RE = re.compile(
    r"(?:^|\n)\s*(?:Q\.?\s*\d+[a-z]?|\d+\s*[\.\)]\s*(?:\([a-z]\))?|\([a-z]\)|Group\s*[-:]?\s*[A-C])\s*",
    re.IGNORECASE,
)
_MARKS_RE = re.compile(r"[\[\(]\s*(\d{1,2})\s*(?:marks?|m)?\s*[\]\)]|\b(\d{1,2})\s*marks?\b", re.IGNORECASE)


def normalize_question_text(text: str) -> str:
    cleaned = re.sub(r"\s+", " ", text or "").strip()
    cleaned = re.sub(r"[\[\(]\s*\d{1,2}\s*(?:marks?|m)?\s*[\]\)]", "", cleaned, flags=re.IGNORECASE)
    return cleaned.strip().lower()


def infer_bloom_level(text: str) -> str:
    lower = (text or "").lower()
    if any(k in lower for k in ["design", "construct", "formulate", "develop", "propose", "synthesize"]):
        return "Create"
    if any(k in lower for k in ["evaluate", "justify", "critique", "assess", "compare and contrast", "recommend"]):
        return "Evaluate"
    if any(k in lower for k in ["derive", "analyze", "analyse", "differentiate", "distinguish", "examine", "prove"]):
        return "Analyze"
    if any(k in lower for k in ["calculate", "compute", "solve", "determine", "find the", "apply", "sketch", "balance", "prepare"]):
        return "Apply"
    if any(k in lower for k in ["explain", "describe", "discuss", "illustrate", "summarize", "interpret"]):
        return "Understand"
    return "Remember"


def extract_paper_metadata(full_text: str) -> Dict[str, Any]:
    """Dynamically extract university, programme, department, semester, year, marks, and exam pattern from header text."""
    header = "\n".join((full_text or "").splitlines()[:20])
    detected: Dict[str, Any] = {
        "university": "",
        "programme": "",
        "department": "",
        "semester": None,
        "subject_code": "",
        "exam_year": None,
        "full_marks": None,
        "duration": "",
        "exam_pattern": "Descriptive",
    }

    u_match = re.search(r"([A-Z][A-Za-z\s&\.]{3,70}(?:University|Institute|Board|Autonomous))", header)
    if u_match:
        detected["university"] = u_match.group(1).strip()

    p_match = re.search(r"\b(B\.?\s?Tech|M\.?\s?Tech|B\.?\s?E\.?|B\.?\s?Sc|M\.?\s?Sc|B\.?\s?Com|BBA|MBA|Diploma|LLB|B\.?\s?Pharm)\b", header, re.IGNORECASE)
    if p_match:
        detected["programme"] = p_match.group(1).strip()

    d_match = re.search(r"(?:Department|Dept\.?|Branch|Stream)\s*[:\-]?\s*([A-Za-z&\s]{3,60})", header, re.IGNORECASE)
    if d_match:
        detected["department"] = d_match.group(1).strip().splitlines()[0]

    sem_match = re.search(r"Sem(?:ester)?\s*[-:]?\s*([1-8]|VIII|VII|VI|IV|V|III|II|I)\b", header, re.IGNORECASE)
    roman_map = {"I": 1, "II": 2, "III": 3, "IV": 4, "V": 5, "VI": 6, "VII": 7, "VIII": 8}
    if sem_match:
        sval = sem_match.group(1).upper()
        detected["semester"] = int(sval) if sval.isdigit() else roman_map.get(sval)

    code_match = re.search(r"\b([A-Z]{2,5}[-\s]?\d{3,4})\b", header)
    if code_match:
        detected["subject_code"] = code_match.group(1).strip()

    yr_match = re.search(r"\b(20(?:1[0-9]|2[0-9]|30))\b", header)
    if yr_match:
        detected["exam_year"] = int(yr_match.group(1))

    fm_match = re.search(r"(?:Full\s*Marks|Max\.?\s*Marks|Total\s*Marks)\s*[:\-]?\s*(\d{2,3})", header, re.IGNORECASE)
    if fm_match:
        detected["full_marks"] = int(fm_match.group(1))

    dur_match = re.search(r"(?:Time|Duration)\s*[:\-]?\s*(\d+\s*(?:hours?|hrs?))", header, re.IGNORECASE)
    if dur_match:
        detected["duration"] = dur_match.group(1).strip()

    lower_h = (full_text or "")[:1200].lower()
    if "mcq" in lower_h or "multiple choice" in lower_h:
        detected["exam_pattern"] = "MCQ"
    elif "mid" in lower_h and "sem" in lower_h:
        detected["exam_pattern"] = "Mid-Semester"
    elif "viva" in lower_h or "practical" in lower_h:
        detected["exam_pattern"] = "Practical / Viva"

    return detected


def infer_question_type(text: str, marks: Optional[int]) -> str:
    lower = text.lower()
    if any(k in lower for k in ["derive", "derivation", "prove that", "show that", "obtain an expression"]):
        return "derivation"
    if any(k in lower for k in ["calculate", "find the", "determine the", "compute", "solve", "numerical", "evaluate"]):
        return "numerical"
    if any(k in lower for k in ["(a)", "(b)", "(c)", "(d)", "choose the correct", "mcq"]):
        return "mcq"
    if marks is not None and marks >= 8:
        return "long"
    return "short"


def segment_questions(page_texts: List[Tuple[int, str]]) -> List[Dict[str, Any]]:
    """Segment extracted page text into individual questions/subquestions with honest marks (None if unknown)."""
    candidates: List[Dict[str, Any]] = []
    q_counter = 1

    subq_re = re.compile(r"^\s*(\([a-z]{1,3}\)|\([ivx]{1,4}\))\s+(.*)$", re.IGNORECASE)
    sec_re = re.compile(r"^(?:Group|Section|Part)\s*[-:]?\s*([A-Z0-9]+)\b.*$", re.IGNORECASE)
    q_start = re.compile(r"^(?:Q\.?\s*(\d+[a-z]?)|(\d{1,2})\s*[\.\)])\s*(?:\(([a-z]|[ivx]{1,4})\))?\s*(.*)$", re.IGNORECASE)

    for page_num, text in page_texts:
        if not text.strip():
            continue
        lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
        buffer: List[str] = []
        current_qnum = str(q_counter)
        current_subq = ""
        current_section = ""
        next_is_or = False

        def flush_buf():
            nonlocal q_counter, next_is_or
            joined = " ".join(buffer).strip()
            if len(joined) >= 18 and not joined.lower().startswith(("time:", "full marks", "answer any", "group", "section")):
                marks: Optional[int] = None
                m = _MARKS_RE.search(joined)
                if m:
                    val = m.group(1) or m.group(2)
                    if val and val.isdigit():
                        marks = max(1, min(30, int(val)))
                candidates.append(
                    {
                        "question_number": current_qnum,
                        "subquestion_id": current_subq,
                        "section_label": current_section,
                        "is_or_alternative": next_is_or,
                        "question_text": joined,
                        "normalized_text": normalize_question_text(joined),
                        "marks": marks,
                        "question_type": infer_question_type(joined, marks),
                        "bloom_level": infer_bloom_level(joined),
                        "page_number": page_num,
                    }
                )
                q_counter += 1
                next_is_or = False

        for ln in lines:
            if re.fullmatch(r"OR", ln.strip(), re.IGNORECASE):
                if buffer:
                    flush_buf()
                    buffer = []
                next_is_or = True
                continue
            secm = sec_re.match(ln)
            if secm and len(ln) <= 60:
                if buffer:
                    flush_buf()
                    buffer = []
                current_section = ln[:48]
                continue
            m = q_start.match(ln)
            if m:
                if buffer:
                    flush_buf()
                    buffer = []
                current_qnum = (m.group(1) or m.group(2) or str(q_counter)).strip()
                current_subq = f"({m.group(3)})" if m.group(3) else ""
                rest = (m.group(4) or "").strip()
                if rest:
                    buffer.append(rest)
            else:
                sm = subq_re.match(ln)
                if sm and buffer:
                    flush_buf()
                    buffer = [sm.group(2).strip()]
                    current_subq = sm.group(1).strip()
                else:
                    buffer.append(ln)
        if buffer:
            flush_buf()

    # Fallback if paper had unnumbered lines
    if not candidates:
        combined = " ".join(t for _, t in page_texts)
        chunks = [c.strip() for c in re.split(r"[?\n]+", combined) if len(c.strip()) >= 20]
        for idx, chunk in enumerate(chunks[:40], start=1):
            m = _MARKS_RE.search(chunk)
            marks_fb: Optional[int] = None
            if m:
                val = m.group(1) or m.group(2)
                if val and val.isdigit():
                    marks_fb = max(1, min(30, int(val)))
            candidates.append(
                {
                    "question_number": str(idx),
                    "subquestion_id": "",
                    "section_label": "",
                    "is_or_alternative": False,
                    "question_text": chunk,
                    "normalized_text": normalize_question_text(chunk),
                    "marks": marks_fb,
                    "question_type": infer_question_type(chunk, marks_fb),
                    "bloom_level": infer_bloom_level(chunk),
                    "page_number": 1,
                }
            )
    return candidates


def classify_questions_against_topics(
    questions: List[Dict[str, Any]],
    topics: List[Topic],
) -> List[Dict[str, Any]]:
    """Classify extracted questions to syllabus topics using TF-IDF cosine similarity + keyword overlap."""
    if not questions or not topics:
        return [
            {**q, "topic_id": None, "unit_id": None, "confidence": 0.0}
            for q in questions
        ]

    topic_texts = [f"{t.title} {t.subtopics_json}" for t in topics]
    q_texts = [q["normalized_text"] for q in questions]

    vectorizer = TfidfVectorizer(ngram_range=(1, 2), stop_words="english")
    matrix = vectorizer.fit_transform(topic_texts + q_texts)
    t_mat = matrix[: len(topics)]
    q_mat = matrix[len(topics) :]
    sims = cosine_similarity(q_mat, t_mat)

    classified = []
    for idx, q in enumerate(questions):
        row = sims[idx]
        best_idx = int(np.argmax(row))
        best_score = float(row[best_idx])

        # Token overlap boost for domain acronyms (BJT, MOSFET, KVL, FFT, Z-transform, etc.)
        q_tokens = set(re.findall(r"[a-z0-9]+", q["normalized_text"]))
        best_bonus = 0.0
        for t_i, t in enumerate(topics):
            t_tokens = set(re.findall(r"[a-z0-9]+", t.title.lower()))
            if t_tokens:
                overlap = len(q_tokens & t_tokens) / max(1, len(t_tokens))
                combined = float(row[t_i]) + 0.35 * overlap
                if combined > best_score + best_bonus:
                    best_idx = t_i
                    best_score = float(row[t_i])
                    best_bonus = 0.35 * overlap

        conf = min(0.98, round(best_score + best_bonus, 3))
        if conf >= 0.14:
            matched_topic = topics[best_idx]
            classified.append(
                {
                    **q,
                    "topic_id": matched_topic.id,
                    "unit_id": matched_topic.unit_id,
                    "confidence": conf,
                }
            )
        else:
            classified.append({**q, "topic_id": None, "unit_id": None, "confidence": conf})
    return classified


def detect_similarity_clusters(db: Session, user_id: int, subject_id: int) -> None:
    """Detect exact duplicates and semantically similar questions across all uploaded papers of a subject."""
    questions = (
        db.query(ExtractedQuestion)
        .filter(ExtractedQuestion.user_id == user_id, ExtractedQuestion.subject_id == subject_id)
        .order_by(ExtractedQuestion.id.asc())
        .all()
    )
    if len(questions) < 2:
        for q in questions:
            q.match_type = "unique"
            q.similarity_cluster_id = q.id
        db.commit()
        return

    texts = [q.normalized_text for q in questions]
    vec = TfidfVectorizer(ngram_range=(1, 2), stop_words="english")
    mat = vec.fit_transform(texts)
    sim = cosine_similarity(mat)

    cluster_id_map: dict[int, int] = {}
    next_cluster = 1

    for i, q in enumerate(questions):
        q.duplicate_of_id = None
        q.match_type = "unique"
        if i in cluster_id_map:
            q.similarity_cluster_id = cluster_id_map[i]
            continue

        cid = next_cluster
        next_cluster += 1
        cluster_id_map[i] = cid
        q.similarity_cluster_id = cid

        for j in range(i + 1, len(questions)):
            score = float(sim[i, j])
            if questions[i].normalized_text == questions[j].normalized_text or score >= 0.88:
                cluster_id_map[j] = cid
                questions[j].duplicate_of_id = q.id
                questions[j].match_type = "exact_repeat"
                q.match_type = "exact_repeat"
            elif score >= 0.52:
                cluster_id_map[j] = cid
                questions[j].duplicate_of_id = q.id
                questions[j].match_type = "semantic_similar"
                if q.match_type == "unique":
                    q.match_type = "semantic_similar"
            elif score >= 0.34 and questions[i].topic_id and questions[i].topic_id == questions[j].topic_id:
                if questions[j].match_type == "unique":
                    questions[j].match_type = "related"
    db.commit()


def discover_provisional_taxonomy(
    db: Session,
    user_id: int,
    subject_id: int,
    questions: List[Dict[str, Any]],
    max_topics: int = 6,
) -> List[Topic]:
    """Automatically infer a provisional topic taxonomy from uploaded papers when no official syllabus exists."""
    if not questions:
        return []

    texts = [q["normalized_text"] for q in questions if q.get("normalized_text")]
    if not texts:
        return []

    # Filter out generic exam verbs so discovered labels reflect actual domain terminology
    exam_stopwords = list(TfidfVectorizer(stop_words="english").get_stop_words()) + [
        "explain", "derive", "calculate", "determine", "find", "state", "prove",
        "define", "discuss", "describe", "compare", "write", "short", "notes",
        "question", "marks", "following", "using", "obtain", "expression", "show",
    ]
    vec = TfidfVectorizer(ngram_range=(1, 2), stop_words=exam_stopwords, max_features=60)
    try:
        mat = vec.fit_transform(texts)
        terms = vec.get_feature_names_out()
    except ValueError:
        return []

    if len(terms) == 0:
        return []

    # Group questions via KMeans or per-question top keyphrases
    n_topics = min(max_topics, max(2, len(texts) // 2), len(texts))
    unit = Unit(
        subject_id=subject_id,
        unit_number=1,
        title="Provisional Inferred Taxonomy (Not Official Syllabus)",
        description="Automatically discovered from uploaded question papers because no official syllabus topics were present.",
    )
    db.add(unit)
    db.commit()
    db.refresh(unit)

    labels_created: List[str] = []
    if len(texts) >= 3 and n_topics >= 2:
        from sklearn.cluster import KMeans

        km = KMeans(n_clusters=n_topics, n_init=5, random_state=42)
        cids = km.fit_predict(mat)
        for c in range(n_topics):
            centroid = km.cluster_centers_[c]
            top_idx = np.argsort(-centroid)[:3]
            phrase = " & ".join(terms[i].title() for i in top_idx if centroid[i] > 0)
            if phrase and phrase not in labels_created:
                labels_created.append(phrase[:180])
    else:
        for row_idx in range(min(max_topics, len(texts))):
            row = mat[row_idx].toarray()[0]
            top_idx = np.argsort(-row)[:2]
            phrase = " ".join(terms[i].title() for i in top_idx if row[i] > 0)
            if phrase and phrase not in labels_created:
                labels_created.append(phrase[:180])

    created_topics: List[Topic] = []
    for title in labels_created:
        t = Topic(
            unit_id=unit.id,
            subject_id=subject_id,
            user_id=user_id,
            title=title,
            is_provisional_inferred=True,
            learning_status="not_started",
        )
        db.add(t)
        created_topics.append(t)
    db.commit()
    for t in created_topics:
        db.refresh(t)
    return created_topics


def process_pyq_document_pipeline(
    db: Session,
    pyq_doc: PYQDocument,
    file_bytes: bytes,
) -> PYQDocument:
    """Execute the full deterministic + NLP PYQ extraction pipeline on an uploaded paper."""
    import json

    try:
        pyq_doc.processing_status = "processing"
        pyq_doc.processing_stage = "document_extraction"
        pyq_doc.progress_pct = 20
        db.commit()

        extraction = extract_document_text(file_bytes, pyq_doc.filename)
        pyq_doc.page_count = extraction.page_count
        pyq_doc.ocr_used = extraction.ocr_used
        if extraction.warnings and not extraction.full_text.strip():
            pyq_doc.error_message = "; ".join(extraction.warnings)

        # Auto-detect metadata from paper header without overwriting explicit user input
        detected_meta = extract_paper_metadata(extraction.full_text)
        pyq_doc.detected_metadata_json = json.dumps(detected_meta)
        if pyq_doc.exam_year is None and detected_meta.get("exam_year"):
            pyq_doc.exam_year = detected_meta["exam_year"]
        if not pyq_doc.department and detected_meta.get("department"):
            pyq_doc.department = detected_meta["department"][:120]
        if not pyq_doc.programme and detected_meta.get("programme"):
            pyq_doc.programme = detected_meta["programme"][:80]
        if pyq_doc.semester is None and detected_meta.get("semester"):
            pyq_doc.semester = detected_meta["semester"]
        if (not pyq_doc.university or pyq_doc.university == "MAKAUT") and detected_meta.get("university"):
            pyq_doc.university = detected_meta["university"][:120]

        pyq_doc.processing_stage = "question_segmentation"
        pyq_doc.progress_pct = 45
        db.commit()

        page_tuples = [(p.page_number, p.text) for p in extraction.pages]
        segmented = segment_questions(page_tuples)

        pyq_doc.processing_stage = "topic_classification"
        pyq_doc.progress_pct = 70
        db.commit()

        topics = (
            db.query(Topic)
            .filter(Topic.user_id == pyq_doc.user_id, Topic.subject_id == pyq_doc.subject_id)
            .all()
        )
        if not topics:
            topics = discover_provisional_taxonomy(db, pyq_doc.user_id, pyq_doc.subject_id, segmented)

        classified = classify_questions_against_topics(segmented, topics)
        topic_title_map = {t.id: t for t in topics}

        # Clear any prior extracted questions for idempotent re-runs
        db.query(ExtractedQuestion).filter(ExtractedQuestion.document_id == pyq_doc.id).delete()

        for item in classified:
            matched_t = topic_title_map.get(item["topic_id"]) if item.get("topic_id") else None
            eq = ExtractedQuestion(
                document_id=pyq_doc.id,
                user_id=pyq_doc.user_id,
                subject_id=pyq_doc.subject_id,
                question_number=item["question_number"][:32],
                subquestion_id=item.get("subquestion_id", "")[:24],
                section_label=item.get("section_label", "")[:48],
                is_or_alternative=bool(item.get("is_or_alternative", False)),
                question_text=item["question_text"],
                normalized_text=item["normalized_text"],
                marks=item["marks"],
                question_type=item["question_type"],
                bloom_level=item.get("bloom_level", "Understand"),
                exam_year=pyq_doc.exam_year,
                page_number=item["page_number"],
                unit_id=item["unit_id"],
                topic_id=item["topic_id"],
                provisional_topic=matched_t.title if (matched_t and matched_t.is_provisional_inferred) else "",
                classification_confidence=item["confidence"],
                manually_verified=False,
            )
            db.add(eq)
        db.commit()

        pyq_doc.processing_stage = "similarity_analysis"
        pyq_doc.progress_pct = 88
        db.commit()
        detect_similarity_clusters(db, pyq_doc.user_id, pyq_doc.subject_id)

        recompute_topic_pyq_scores(db, pyq_doc.user_id, pyq_doc.subject_id)

        pyq_doc.processing_status = "completed"
        pyq_doc.processing_stage = "report_generation"
        pyq_doc.progress_pct = 100
        db.commit()
        db.refresh(pyq_doc)
        return pyq_doc
    except Exception as exc:
        pyq_doc.processing_status = "failed"
        pyq_doc.error_message = str(exc)[:500]
        db.commit()
        raise


def recompute_topic_pyq_scores(
    db: Session,
    user_id: int,
    subject_id: int,
    weights: Optional[Dict[str, float]] = None,
) -> Dict[str, Any]:
    """Compute transparent, normalized PYQ importance scores and analytics from actual DB records."""
    w = weights or {
        "frequency": 0.30,
        "recency": 0.20,
        "marks": 0.25,
        "confidence": 0.10,
        "prep_gap": 0.15,
    }
    docs = (
        db.query(PYQDocument)
        .filter(PYQDocument.user_id == user_id, PYQDocument.subject_id == subject_id, PYQDocument.processing_status == "completed")
        .all()
    )
    questions = (
        db.query(ExtractedQuestion)
        .filter(ExtractedQuestion.user_id == user_id, ExtractedQuestion.subject_id == subject_id)
        .all()
    )
    topics = db.query(Topic).filter(Topic.user_id == user_id, Topic.subject_id == subject_id).all()
    units = db.query(Unit).filter(Unit.subject_id == subject_id).all()

    unit_map = {u.id: u for u in units}
    topic_map = {t.id: t for t in topics}
    doc_map = {d.id: d for d in docs}

    source_years = sorted({d.exam_year for d in docs if d.exam_year is not None})
    max_year = max(source_years) if source_years else datetime.now(timezone.utc).year
    min_year = min(source_years) if source_years else max_year

    topic_stats: Dict[int, Dict[str, Any]] = defaultdict(
        lambda: {
            "question_count": 0,
            "total_marks": 0,
            "years": set(),
            "confidences": [],
            "verified_count": 0,
            "repeat_count": 0,
            "paper_ids": set(),
        }
    )

    unclassified_count = 0
    unknown_marks_count = 0
    year_counts: Dict[int, Dict[str, int]] = defaultdict(lambda: {"questions": 0, "marks": 0})
    unit_marks: Dict[str, int] = defaultdict(int)
    qtype_counts: Dict[str, int] = defaultdict(int)
    cluster_groups: Dict[int, List[ExtractedQuestion]] = defaultdict(list)

    bloom_counts: Dict[str, int] = defaultdict(int)
    num_vs_theo = {"numerical": 0, "theoretical": 0}
    short_vs_long = {"short": 0, "long": 0}
    exact_repeat_cnt = 0
    paraphrased_cnt = 0

    for q in questions:
        q_marks = q.marks if q.marks is not None else 0
        if q.marks is None:
            unknown_marks_count += 1
        if q.exam_year is not None:
            year_counts[q.exam_year]["questions"] += 1
            year_counts[q.exam_year]["marks"] += q_marks
        qtype_counts[q.question_type] += 1
        bloom_counts[q.bloom_level or "Understand"] += 1
        if q.question_type == "numerical":
            num_vs_theo["numerical"] += 1
        else:
            num_vs_theo["theoretical"] += 1
        if q.question_type == "long" or (q.marks is not None and q.marks >= 8):
            short_vs_long["long"] += 1
        else:
            short_vs_long["short"] += 1
        if q.match_type == "exact_repeat":
            exact_repeat_cnt += 1
        elif q.match_type == "semantic_similar":
            paraphrased_cnt += 1
        if q.similarity_cluster_id:
            cluster_groups[q.similarity_cluster_id].append(q)
        if q.unit_id and q.unit_id in unit_map:
            u_label = f"Unit {unit_map[q.unit_id].unit_number}: {unit_map[q.unit_id].title}"
            unit_marks[u_label] += q_marks
        if q.topic_id and q.topic_id in topic_map:
            st = topic_stats[q.topic_id]
            st["question_count"] += 1
            st["total_marks"] += q_marks
            if q.exam_year is not None:
                st["years"].add(q.exam_year)
            st["confidences"].append(q.classification_confidence)
            if q.manually_verified:
                st["verified_count"] += 1
            if q.match_type in ("exact_repeat", "semantic_similar"):
                st["repeat_count"] += 1
            st["paper_ids"].add(q.document_id)
        else:
            unclassified_count += 1

    max_q = max((s["question_count"] for s in topic_stats.values()), default=1)
    max_m = max((s["total_marks"] for s in topic_stats.values()), default=1)

    topic_rankings: List[Dict[str, Any]] = []
    uncovered_syllabus_topics: List[Dict[str, Any]] = []
    for t in topics:
        st = topic_stats.get(t.id)
        u = unit_map.get(t.unit_id)
        if not st:
            t.pyq_importance_score = 0.0
            uncovered_syllabus_topics.append(
                {
                    "topic_id": t.id,
                    "topic_title": t.title,
                    "unit_title": f"Unit {u.unit_number}: {u.title}" if u else "Unassigned",
                    "learning_status": t.learning_status,
                }
            )
            continue
        freq_norm = st["question_count"] / max(1, max_q)
        marks_norm = st["total_marks"] / max(1, max_m)
        avg_conf = sum(st["confidences"]) / len(st["confidences"])
        latest_y = max(st["years"]) if st["years"] else max_year
        recency = 1.0 if max_year == min_year else (latest_y - min_year) / max(1, (max_year - min_year))
        prep_gap = 1.0 - min(1.0, max(0.0, t.mastery_prob))

        score = round(
            100.0
            * (
                w["frequency"] * freq_norm
                + w["recency"] * recency
                + w["marks"] * marks_norm
                + w["confidence"] * avg_conf
                + w["prep_gap"] * prep_gap
            ),
            2,
        )
        t.pyq_importance_score = score

        u = unit_map.get(t.unit_id)
        supporting_papers = [
            {
                "document_id": did,
                "filename": doc_map[did].filename if did in doc_map else "paper",
                "exam_year": doc_map[did].exam_year if did in doc_map else None,
            }
            for did in sorted(st["paper_ids"])
        ]
        topic_rankings.append(
            {
                "topic_id": t.id,
                "topic_title": t.title,
                "unit_title": f"Unit {u.unit_number}: {u.title}" if u else "Unassigned",
                "learning_status": t.learning_status,
                "question_frequency": st["question_count"],
                "marks_contribution": st["total_marks"],
                "years_appeared": sorted(st["years"]),
                "repeat_recurrence": st["repeat_count"],
                "avg_confidence": round(avg_conf, 3),
                "manually_verified_count": st["verified_count"],
                "priority_score": score,
                "supporting_papers": supporting_papers,
                "score_breakdown": {
                    "frequency_norm": round(freq_norm, 3),
                    "recency": round(recency, 3),
                    "marks_norm": round(marks_norm, 3),
                    "confidence": round(avg_conf, 3),
                    "prep_gap": round(prep_gap, 3),
                },
            }
        )

    db.commit()
    topic_rankings.sort(key=lambda x: x["priority_score"], reverse=True)

    repeated_clusters = []
    for cid, grp in cluster_groups.items():
        if len(grp) > 1:
            repeated_clusters.append(
                {
                    "cluster_id": cid,
                    "count": len(grp),
                    "years": sorted({g.exam_year for g in grp if g.exam_year is not None}),
                    "match_types": sorted({g.match_type for g in grp}),
                    "representative_question": grp[0].question_text,
                    "questions": [
                        {
                            "id": g.id,
                            "exam_year": g.exam_year,
                            "marks": g.marks,
                            "page_number": g.page_number,
                            "question_text": g.question_text,
                            "match_type": g.match_type,
                        }
                        for g in grp
                    ],
                }
            )
    repeated_clusters.sort(key=lambda x: x["count"], reverse=True)

    total_q = len(questions)
    matched_q = total_q - unclassified_count
    papers_count = len(docs)
    data_coverage = round(matched_q / total_q, 3) if total_q else 0.0
    confidence_level = (
        "insufficient"
        if papers_count == 0
        else ("preliminary" if papers_count < 3 else ("moderate" if papers_count < 5 else "strong"))
    )

    has_provisional = any(t.is_provisional_inferred for t in topics)

    return {
        "subject_id": subject_id,
        "papers_analysed": papers_count,
        "total_questions": total_q,
        "matched_questions": matched_q,
        "unclassified_questions": unclassified_count,
        "unknown_marks_count": unknown_marks_count,
        "uncovered_syllabus_topics": uncovered_syllabus_topics,
        "has_provisional_taxonomy": has_provisional,
        "taxonomy_disclaimer": (
            "Topics were automatically inferred from your uploaded papers (provisional taxonomy, not an official syllabus). Upload your official syllabus PDF anytime to map against official units."
            if has_provisional
            else "Mapped against your configured syllabus topics."
        ),
        "data_coverage": data_coverage,
        "confidence_level": confidence_level,
        "source_years": source_years,
        "weights_used": w,
        "disclaimer": (
            f"Analytics derived strictly from {papers_count} uploaded paper(s) covering years {source_years or ['none']}. "
            "Historical recurrence highlights syllabus emphasis and does NOT guarantee future examination questions."
        ),
        "topic_rankings": topic_rankings,
        "year_wise_trends": [
            {"year": yr, "questions": vals["questions"], "marks": vals["marks"]}
            for yr, vals in sorted(year_counts.items())
        ],
        "unit_distribution": [
            {"unit": k, "marks": v} for k, v in sorted(unit_marks.items())
        ],
        "question_type_distribution": [
            {"type": k, "count": v} for k, v in sorted(qtype_counts.items())
        ],
        "bloom_distribution": [
            {"level": k, "count": v} for k, v in sorted(bloom_counts.items())
        ],
        "numerical_vs_theoretical": num_vs_theo,
        "short_vs_long": short_vs_long,
        "repetition_breakdown": {
            "exact_repeats": exact_repeat_cnt,
            "paraphrased_or_similar": paraphrased_cnt,
        },
        "repeated_clusters": repeated_clusters,
    }
