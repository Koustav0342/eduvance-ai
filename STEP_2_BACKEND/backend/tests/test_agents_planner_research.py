"""End-to-end tests for Multi-Agent Orchestrator, Planner, Exam Rescue, RAG, KG, BKT, Digital Twin, ML Lab, and Wellbeing."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

from tests.conftest import register_and_get_headers


def test_full_makaut_demo_workflow_and_agents(client):
    # Sign into explicitly labelled MAKAUT ECE demo account
    login = client.post("/api/auth/demo-login")
    assert login.status_code == 200, login.text
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    dash = client.get("/api/academics/dashboard", headers=headers)
    assert dash.status_code == 200
    d_json = dash.json()
    assert d_json["user"]["is_demo"] is True
    assert d_json["metrics"]["subjects_count"] >= 3
    assert d_json["metrics"]["pyq_papers_analysed"] >= 3

    subj_id = d_json["subject_progress"][0]["id"]

    # 1. Study Plan generation & missed-session recovery
    plan = client.post("/api/planning/generate", headers=headers, json={"horizon_days": 5, "daily_hours": 4.0}).json()
    assert plan["sessions_count"] >= 1
    first_sess_id = plan["sessions"][0]["id"]

    miss = client.patch(f"/api/planning/sessions/{first_sess_id}", headers=headers, json={"status": "missed"})
    assert miss.status_code == 200

    rec = client.get("/api/planning/recovery-check", headers=headers).json()
    assert rec["missed_count"] >= 1
    assert rec["requires_user_approval"] is True

    # 2. 48-Hour Exam Rescue
    rescue = client.post(
        "/api/planning/exam-rescue",
        headers=headers,
        json={
            "subject_id": subj_id,
            "exam_datetime": (datetime.now(timezone.utc) + timedelta(hours=44)).isoformat(),
            "available_hours": 14.0,
            "strategy": "balanced",
        },
    ).json()
    assert "P1" in rescue["tiers"]
    assert "night_1" in rescue["schedules"]
    assert "does NOT guarantee" in rescue["disclaimer"]

    # 3. Multi-Agent Orchestrator + Human Approval Gate
    orch = client.post(
        "/api/agents/orchestrate",
        headers=headers,
        json={"request_text": "I missed a session and need to recover my study schedule", "subject_id": subj_id},
    )
    assert orch.status_code == 200
    o_json = orch.json()
    assert o_json["intent"] == "autonomous_recovery"
    assert o_json["approval_required"] is True

    appr = client.post(
        f"/api/agents/executions/{o_json['execution_id']}/approve",
        headers=headers,
        json={"approve": True},
    )
    assert appr.status_code == 200
    assert appr.json()["approved"] is True

    # 4. RAG Tutor grounded citations
    tutor = client.post(
        "/api/tutor/ask",
        headers=headers,
        json={"question": "Explain Telegrapher equations and characteristic impedance", "subject_id": subj_id},
    )
    assert tutor.status_code == 200
    assert len(tutor.json()["citations"]) >= 1

    # 5. Knowledge Graph & Cognitive Memory BKT
    kg = client.get(f"/api/research/knowledge-graph?subject_id={subj_id}", headers=headers).json()
    assert kg["node_count"] >= 5
    assert len(kg["recommended_learning_path"]) >= 2

    topic_id = kg["recommended_learning_path"][0]["topic_id"]
    bkt1 = client.post(
        "/api/research/cognitive-memory/interact",
        headers=headers,
        json={"topic_id": topic_id, "is_correct": True, "confidence_reported": 4},
    ).json()
    assert bkt1["total_attempts"] >= 1
    assert bkt1["updated_mastery"] < 1.0  # Never claims 100% from 1 question

    # 6. Digital Twin & Causal Lab
    twin = client.post(
        "/api/research/digital-twin/simulate",
        headers=headers,
        json={"daily_study_hours": 6.0, "horizon_days": 14, "missed_days": 1, "strategy": "pyq_first"},
    ).json()
    assert twin["is_simulation"] is True
    assert "comparison" in twin

    # 7. ML Experiment Studio & Clustering
    clust = client.get("/api/research/ml-clustering", headers=headers).json()
    assert clust["status"] == "ok"

    exp = client.post(
        "/api/research/experiments/run",
        headers=headers,
        json={"experiment_type": "experiment_f_knowledge_tracing", "sample_size": 100},
    ).json()
    assert exp["is_synthetic"] is True
    assert "f1_score" in exp["model_metrics"]


def test_wellbeing_and_privacy_cohort_threshold(client):
    h = register_and_get_headers(client, "priv_student@eduvance.org", "Privacy Student")
    net = client.get("/api/wellbeing/insights-network", headers=h).json()
    # With < 3 opted-in users, threshold must suppress cohort aggregates
    assert net["threshold_met"] is False
    assert net["aggregates"] is None

    radar = client.get("/api/wellbeing/radar", headers=h).json()
    assert "does NOT diagnose" in radar["non_clinical_disclaimer"]
