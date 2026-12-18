"""Academic Core, Attendance, Assignment, and Real PDF PYQ Extraction & Analytics integration tests."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pymupdf as fitz  # PyMuPDF

from tests.conftest import register_and_get_headers


def _make_sample_pyq_pdf(lines: list[str]) -> bytes:
    doc = fitz.open()
    page = doc.new_page()
    y = 60
    for line in lines:
        page.insert_text((50, y), line, fontsize=11)
        y += 22
    pdf_bytes = doc.tobytes()
    doc.close()
    return pdf_bytes


def test_attendance_calculations_and_simulation(client):
    headers = register_and_get_headers(client, "att_student@eduvance.org", "Att Student")
    subj = client.post(
        "/api/academics/subjects",
        headers=headers,
        json={"code": "EC501", "name": "Electromagnetic Waves"},
    ).json()

    # 3 present, 1 absent -> 75.0%
    for idx, st in enumerate(["present", "present", "present", "absent"]):
        r = client.post(
            "/api/academics/attendance",
            headers=headers,
            json={"subject_id": subj["id"], "class_date": f"2026-12-0{idx+1}", "status": st},
        )
        assert r.status_code == 201

    summary = client.get("/api/academics/attendance/summary", headers=headers).json()
    assert summary["overall"]["percentage"] == 75.0
    assert summary["overall"]["permissible_absences"] == 0

    sim = client.post(
        "/api/academics/attendance/simulate",
        headers=headers,
        json={"subject_id": subj["id"], "planned_absences": 1, "planned_attends": 0},
    ).json()
    assert sim["projected_percentage"] == 60.0
    assert sim["meets_requirement"] is False


def test_pyq_pdf_upload_extraction_classification_and_manual_correction(client):
    headers = register_and_get_headers(client, "pyq_student@eduvance.org", "PYQ Student")
    subj = client.post(
        "/api/academics/subjects",
        headers=headers,
        json={"code": "EC503", "name": "Digital Signal Processing"},
    ).json()
    unit = client.post(
        f"/api/academics/subjects/{subj['id']}/units",
        headers=headers,
        json={"unit_number": 1, "title": "FFT and Z-Transform"},
    ).json()
    t1 = client.post(
        f"/api/academics/units/{unit['id']}/topics",
        headers=headers,
        json={"title": "Radix-2 DIT FFT Algorithm", "difficulty": 4, "estimated_hours": 3.0},
    ).json()
    t2 = client.post(
        f"/api/academics/units/{unit['id']}/topics",
        headers=headers,
        json={"title": "Region of Convergence of Z-Transform", "difficulty": 3, "estimated_hours": 2.0},
    ).json()

    pdf1 = _make_sample_pyq_pdf([
        "1. Compute 8-point DFT using Radix-2 DIT FFT butterfly diagram. [10]",
        "2. Determine the Region of Convergence of causal Z-Transform sequence. [8]",
    ])
    pdf2 = _make_sample_pyq_pdf([
        "1. Compute 8-point DFT using Radix-2 DIT FFT butterfly diagram and complexity. [10]",
    ])

    up1 = client.post(
        "/api/pyq/upload",
        headers=headers,
        data={"subject_id": str(subj["id"]), "exam_year": "2023", "university": "MAKAUT"},
        files={"file": ("dsp_2023.pdf", pdf1, "application/pdf")},
    )
    assert up1.status_code == 201, up1.text
    assert up1.json()["questions_extracted"] >= 2

    up2 = client.post(
        "/api/pyq/upload",
        headers=headers,
        data={"subject_id": str(subj["id"]), "exam_year": "2024", "university": "MAKAUT"},
        files={"file": ("dsp_2024.pdf", pdf2, "application/pdf")},
    )
    assert up2.status_code == 201

    analytics = client.get(f"/api/pyq/analytics/{subj['id']}", headers=headers).json()
    assert analytics["papers_analysed"] == 2
    assert analytics["source_years"] == [2023, 2024]
    assert analytics["confidence_level"] == "preliminary"  # Honest about 2 papers!
    assert len(analytics["repeated_clusters"]) >= 1

    # Manual verification & correction
    qs = client.get(f"/api/pyq/questions/{subj['id']}", headers=headers).json()
    assert len(qs) >= 3
    patch_r = client.patch(
        f"/api/pyq/questions/{qs[0]['id']}",
        headers=headers,
        json={"topic_id": t2["id"], "marks": 12, "manually_verified": True},
    )
    assert patch_r.status_code == 200

    qs_after = client.get(f"/api/pyq/questions/{subj['id']}", headers=headers).json()
    assert qs_after[0]["manually_verified"] is True
    assert qs_after[0]["marks"] == 12


def test_assignment_deadline_conflict_detection(client):
    headers = register_and_get_headers(client, "assign_student@eduvance.org", "Assign Student")
    due = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    client.post(
        "/api/academics/assignments",
        headers=headers,
        json={"title": "Lab 1", "due_date": due, "estimated_hours": 3.0, "priority": "high"},
    )
    client.post(
        "/api/academics/assignments",
        headers=headers,
        json={"title": "Lab 2", "due_date": due, "estimated_hours": 2.0, "priority": "medium"},
    )
    data = client.get("/api/academics/assignments", headers=headers).json()
    assert len(data["assignments"]) == 2
    assert len(data["conflicts"]) >= 1
