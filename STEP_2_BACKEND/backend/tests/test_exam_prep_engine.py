"""End-to-end tests for the AI Exam Preparation Intelligence Engine."""
from __future__ import annotations

import json

import pymupdf as fitz

from tests.conftest import register_and_get_headers


def _make_pdf(lines: list[str]) -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    y = 60
    for ln in lines:
        page.insert_text((50, y), ln, fontsize=11)
        y += 22
    out = doc.tobytes()
    doc.close()
    return out


def test_batch_upload_unknown_marks_recommendations_and_notes_generation(client):
    headers = register_and_get_headers(client, "examprep@eduvance.org", "Exam Prep Student")
    subj = client.post(
        "/api/academics/subjects",
        headers=headers,
        json={"code": "EC501", "name": "Electromagnetic Waves"},
    ).json()
    unit = client.post(
        f"/api/academics/subjects/{subj['id']}/units",
        headers=headers,
        json={"unit_number": 1, "title": "Transmission Lines"},
    ).json()
    t1 = client.post(
        f"/api/academics/units/{unit['id']}/topics",
        headers=headers,
        json={"title": "Telegrapher Equations and Characteristic Impedance", "difficulty": 4, "estimated_hours": 3.0},
    ).json()
    t2 = client.post(
        f"/api/academics/units/{unit['id']}/topics",
        headers=headers,
        json={"title": "Waveguides Cutoff Modes", "difficulty": 4, "estimated_hours": 3.0},
    ).json()

    pdf_2022 = _make_pdf([
        "1. (a) Derive Telegrapher equations for a uniform transmission line. [7]",
        "(b) State the condition for distortionless transmission line.",  # marks intentionally omitted -> must stay None!
    ])
    pdf_2024 = _make_pdf([
        "1. Derive Telegrapher equations and find characteristic impedance. [10]",
    ])

    # Batch upload 2 valid PDFs + 1 corrupted PDF
    batch = client.post(
        "/api/exam-prep/batch-upload",
        headers=headers,
        data={
            "subject_id": str(subj["id"]),
            "university": "MAKAUT",
            "department": "ECE",
            "semester": "5",
            "regulation": "R21",
            "exam_years_json": json.dumps([2022, 2024, 2023]),
        },
        files=[
            ("files", ("ec501_2022.pdf", pdf_2022, "application/pdf")),
            ("files", ("ec501_2024.pdf", pdf_2024, "application/pdf")),
            ("files", ("corrupt_2023.pdf", b"NOT_A_PDF", "application/pdf")),
        ],
    )
    assert batch.status_code == 201, batch.text
    b_json = batch.json()
    assert b_json["uploaded_count"] == 2
    assert b_json["files"][2]["status"] == "failed"

    # Verify unknown marks stayed None and subquestion '(b)' was extracted
    qs = client.get(f"/api/pyq/questions/{subj['id']}", headers=headers).json()
    sub_b = [q for q in qs if q["subquestion_id"] == "(b)"]
    assert len(sub_b) == 1
    assert sub_b[0]["marks"] is None

    # Recommendations + Learning Gap Analysis
    intel = client.get(f"/api/exam-prep/intelligence/{subj['id']}", headers=headers).json()
    assert len(intel["recommendations"]) >= 2
    assert len(intel["learning_gaps"]) >= 1
    # Waveguides has 0 PYQs -> flagged in uncovered_syllabus_topics
    assert any(u["topic_id"] == t2["id"] for u in intel["analytics"]["uncovered_syllabus_topics"])

    # Generate 12-section Exam Notes
    note_resp = client.post(
        "/api/exam-prep/notes/generate",
        headers=headers,
        json={
            "subject_id": subj["id"],
            "topic_id": t1["id"],
            "language": "bilingual",
            "style": "detailed",
            "makaut_mode": True,
        },
    )
    assert note_resp.status_code == 201, note_resp.text
    note = note_resp.json()
    assert len(note["sections"]) == 12
    assert len(note["source_pyqs"]) >= 1
    assert "MAKAUT" in note["sections"]["J_model_answers"]

    # Section-level regeneration
    regen = client.post(
        f"/api/exam-prep/notes/{note['id']}/regenerate-section",
        headers=headers,
        json={"section_key": "K_quick_revision", "style": "short_revision"},
    )
    assert regen.status_code == 200
    assert regen.json()["style"] == "short_revision"

    # Topic-scoped interactive AI Tutor
    tut = client.post(
        "/api/exam-prep/topic-tutor",
        headers=headers,
        json={"subject_id": subj["id"], "topic_id": t1["id"], "prompt": "Give a MAKAUT 7-mark answer"},
    )
    assert tut.status_code == 200
    assert "citations" in tut.json()

    # Adaptive 3-day prep plan
    plan = client.post(
        "/api/exam-prep/adaptive-plan",
        headers=headers,
        json={"duration_mode": "3d", "daily_hours": 4.0},
    )
    assert plan.status_code == 200
    assert plan.json()["sessions_count"] >= 1
