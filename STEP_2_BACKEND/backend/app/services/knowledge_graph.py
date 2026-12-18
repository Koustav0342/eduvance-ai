"""Academic Knowledge Graph engine built with NetworkX over PostgreSQL relational entities."""
from __future__ import annotations

from typing import Any, Dict, List, Optional

import networkx as nx
from sqlalchemy.orm import Session

from app.models.academics import (
    Assignment,
    Subject,
    Topic,
    TopicFormula,
    TopicPrerequisite,
    Unit,
)
from app.models.pyq import ExtractedQuestion
from app.models.research import ResearchPaper
from app.models.user import StudentProfile


def build_academic_knowledge_graph(db: Session, user_id: int, subject_id: Optional[int] = None) -> Dict[str, Any]:
    """Construct a typed, directed academic knowledge graph for traversal & visualization."""
    profile = db.query(StudentProfile).filter(StudentProfile.user_id == user_id).first()
    G = nx.DiGraph()

    univ_id = "univ:root"
    univ_label = f"{profile.university} ({profile.department}, Sem {profile.semester})" if profile else "Engineering Curriculum"
    G.add_node(univ_id, label=univ_label, node_type="curriculum", mastery=1.0)

    subj_q = db.query(Subject).filter(Subject.user_id == user_id)
    if subject_id:
        subj_q = subj_q.filter(Subject.id == subject_id)
    subjects = subj_q.all()

    subj_ids = [s.id for s in subjects]
    units = db.query(Unit).filter(Unit.subject_id.in_(subj_ids)).all() if subj_ids else []
    topics = db.query(Topic).filter(Topic.user_id == user_id, Topic.subject_id.in_(subj_ids)).all() if subj_ids else []
    prereqs = db.query(TopicPrerequisite).filter(TopicPrerequisite.user_id == user_id).all()
    formulas = db.query(TopicFormula).filter(TopicFormula.user_id == user_id).all()
    pyqs = db.query(ExtractedQuestion).filter(ExtractedQuestion.user_id == user_id, ExtractedQuestion.subject_id.in_(subj_ids)).all() if subj_ids else []
    assignments = db.query(Assignment).filter(Assignment.user_id == user_id).all()
    papers = db.query(ResearchPaper).filter(ResearchPaper.user_id == user_id, ResearchPaper.saved.is_(True)).limit(8).all()

    for s in subjects:
        sid = f"subj:{s.id}"
        G.add_node(sid, label=f"{s.code}: {s.name}", node_type="subject", db_id=s.id)
        G.add_edge(univ_id, sid, relation="contains_subject")

    for u in units:
        uid = f"unit:{u.id}"
        G.add_node(uid, label=f"Unit {u.unit_number}: {u.title}", node_type="unit", db_id=u.id)
        G.add_edge(f"subj:{u.subject_id}", uid, relation="contains_unit")

    topic_id_set = {t.id for t in topics}
    for t in topics:
        tid = f"topic:{t.id}"
        G.add_node(
            tid,
            label=t.title,
            node_type="topic",
            db_id=t.id,
            status=t.learning_status,
            mastery=round(t.mastery_prob, 2),
            pyq_score=round(t.pyq_importance_score, 1),
        )
        G.add_edge(f"unit:{t.unit_id}", tid, relation="contains_topic")

    for pr in prereqs:
        if pr.topic_id in topic_id_set and pr.prerequisite_topic_id in topic_id_set:
            G.add_edge(f"topic:{pr.prerequisite_topic_id}", f"topic:{pr.topic_id}", relation=pr.relation_type)

    for f in formulas:
        if f.topic_id in topic_id_set:
            fid = f"formula:{f.id}"
            G.add_node(fid, label=f.title, expression=f.expression, node_type="formula", db_id=f.id)
            G.add_edge(f"topic:{f.topic_id}", fid, relation="uses_formula")

    # Attach PYQ cluster summaries per topic
    pyq_counts: Dict[int, int] = {}
    for q in pyqs:
        if q.topic_id and q.topic_id in topic_id_set:
            pyq_counts[q.topic_id] = pyq_counts.get(q.topic_id, 0) + 1
    for tid_num, cnt in pyq_counts.items():
        pid = f"pyq_group:{tid_num}"
        G.add_node(pid, label=f"{cnt} Historical PYQ(s)", node_type="pyq", count=cnt)
        G.add_edge(f"topic:{tid_num}", pid, relation="tested_in_pyqs")

    for a in assignments:
        if a.subject_id and a.subject_id in subj_ids:
            aid = f"assign:{a.id}"
            G.add_node(aid, label=a.title, node_type="assignment", status=a.status)
            G.add_edge(f"subj:{a.subject_id}", aid, relation="has_assignment")

    for p in papers:
        rid = f"paper:{p.id}"
        G.add_node(rid, label=p.title[:80], node_type="research_paper", doi=p.doi)
        G.add_edge(univ_id, rid, relation="informed_by_research")

    # Identify prerequisite gaps for struggling topics
    topic_map = {t.id: t for t in topics}
    prerequisite_gaps: List[Dict[str, Any]] = []
    for pr in prereqs:
        target = topic_map.get(pr.topic_id)
        prereq = topic_map.get(pr.prerequisite_topic_id)
        if target and prereq and prereq.mastery_prob < 0.55 and target.learning_status in ("not_started", "learning", "needs_revision"):
            prerequisite_gaps.append(
                {
                    "target_topic": target.title,
                    "missing_prerequisite": prereq.title,
                    "prereq_mastery": round(prereq.mastery_prob, 2),
                    "recommendation": f"Strengthen '{prereq.title}' before advancing deeply into '{target.title}'.",
                }
            )

    # Topological learning sequence over topic subgraph
    topic_subgraph = G.subgraph([f"topic:{t.id}" for t in topics])
    try:
        topo_order = list(nx.topological_sort(topic_subgraph))
    except nx.NetworkXUnfeasible:
        topo_order = [f"topic:{t.id}" for t in topics]

    recommended_path = [
        {
            "node_id": nid,
            "topic_id": G.nodes[nid].get("db_id"),
            "title": G.nodes[nid].get("label"),
            "status": G.nodes[nid].get("status"),
            "mastery": G.nodes[nid].get("mastery"),
        }
        for nid in topo_order
    ]

    nodes = [{"id": n, **attrs} for n, attrs in G.nodes(data=True)]
    edges = [{"source": u, "target": v, **attrs} for u, v, attrs in G.edges(data=True)]

    return {
        "node_count": len(nodes),
        "edge_count": len(edges),
        "nodes": nodes,
        "edges": edges,
        "prerequisite_gaps": prerequisite_gaps,
        "recommended_learning_path": recommended_path,
    }
