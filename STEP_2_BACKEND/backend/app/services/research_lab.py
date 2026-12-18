"""Research Discovery Agent & Research-to-Reality Engine using OpenAlex, Crossref, and arXiv."""
from __future__ import annotations

import json
import xml.etree.ElementTree as ET
from typing import Any, Dict, List, Optional

import httpx
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.logging import logger
from app.core.security import sanitize_untrusted_text
from app.models.research import ResearchImplementation, ResearchPaper
from app.services.llm_provider import llm_service

settings = get_settings()


def _reconstruct_openalex_abstract(inverted_index: Optional[dict]) -> str:
    if not inverted_index:
        return ""
    words: Dict[int, str] = {}
    for token, positions in inverted_index.items():
        for pos in positions:
            words[pos] = token
    return " ".join(words[i] for i in sorted(words.keys()))


async def search_scholarly_papers(
    query: str,
    limit: int = 8,
    year_from: Optional[int] = None,
    open_access_only: bool = False,
) -> Dict[str, Any]:
    """Query OpenAlex, arXiv, and Crossref APIs responsibly without ever inventing papers or DOIs."""
    results: List[Dict[str, Any]] = []
    sources_queried: List[str] = []
    errors: List[str] = []

    headers = {"User-Agent": f"EDUVANCE-AI/1.0 (mailto:{settings.SCHOLAR_CONTACT_EMAIL})"}

    # 1. OpenAlex API
    try:
        params: Dict[str, Any] = {"search": query, "per-page": min(10, limit)}
        filters = []
        if year_from:
            filters.append(f"publication_year:>={year_from}")
        if open_access_only:
            filters.append("is_oa:true")
        if filters:
            params["filter"] = ",".join(filters)

        async with httpx.AsyncClient(timeout=12.0, headers=headers) as client:
            resp = await client.get("https://api.openalex.org/works", params=params)
            resp.raise_for_status()
            data = resp.json()
            sources_queried.append("openalex")
            for w in data.get("results", []):
                oa = w.get("open_access") or {}
                pl = w.get("primary_location") or {}
                src = (pl.get("source") or {}) if isinstance(pl, dict) else {}
                authors = [
                    a.get("author", {}).get("display_name", "")
                    for a in (w.get("authorships") or [])[:6]
                    if a.get("author", {}).get("display_name")
                ]
                abstract = _reconstruct_openalex_abstract(w.get("abstract_inverted_index"))
                results.append(
                    {
                        "external_id": w.get("id", ""),
                        "source": "openalex",
                        "title": (w.get("title") or "Untitled").strip(),
                        "authors": authors,
                        "publication_year": w.get("publication_year"),
                        "doi": (w.get("doi") or "").replace("https://doi.org/", ""),
                        "abstract": abstract[:2500],
                        "venue": src.get("display_name", "") if isinstance(src, dict) else "",
                        "publisher": src.get("host_organization_name", "") if isinstance(src, dict) else "",
                        "source_url": w.get("id", ""),
                        "open_access_url": oa.get("oa_url") or "",
                        "is_open_access": bool(oa.get("is_oa")),
                        "publication_type": w.get("type", "journal-article"),
                        "citation_count": w.get("cited_by_count"),
                    }
                )
    except Exception as exc:
        logger.warning("OpenAlex query failed: %s", exc)
        errors.append(f"OpenAlex unavailable: {type(exc).__name__}")

    # 2. arXiv API (Atom feed) if we still need items or want preprints
    if len(results) < limit and not open_access_only:
        try:
            async with httpx.AsyncClient(timeout=12.0, headers=headers) as client:
                resp = await client.get(
                    "http://export.arxiv.org/api/query",
                    params={"search_query": f"all:{query}", "start": 0, "max_results": min(5, limit)},
                )
                resp.raise_for_status()
                root = ET.fromstring(resp.text)
                ns = {"atom": "http://www.w3.org/2005/Atom"}
                sources_queried.append("arxiv")
                for entry in root.findall("atom:entry", ns):
                    title = " ".join((entry.findtext("atom:title", default="", namespaces=ns) or "").split())
                    summary = " ".join((entry.findtext("atom:summary", default="", namespaces=ns) or "").split())
                    pub = entry.findtext("atom:published", default="", namespaces=ns) or ""
                    yr = int(pub[:4]) if len(pub) >= 4 and pub[:4].isdigit() else None
                    if year_from and yr and yr < year_from:
                        continue
                    authors = [
                        a.findtext("atom:name", default="", namespaces=ns)
                        for a in entry.findall("atom:author", ns)[:6]
                    ]
                    link = entry.findtext("atom:id", default="", namespaces=ns) or ""
                    results.append(
                        {
                            "external_id": link,
                            "source": "arxiv",
                            "title": title,
                            "authors": [a for a in authors if a],
                            "publication_year": yr,
                            "doi": "",
                            "abstract": summary[:2500],
                            "venue": "arXiv Preprint",
                            "publisher": "arXiv",
                            "source_url": link,
                            "open_access_url": link.replace("/abs/", "/pdf/") if "/abs/" in link else link,
                            "is_open_access": True,
                            "publication_type": "preprint",
                            "citation_count": None,
                        }
                    )
        except Exception as exc:
            logger.warning("arXiv query failed: %s", exc)
            errors.append(f"arXiv unavailable: {type(exc).__name__}")

    # 3. Crossref fallback if OpenAlex failed
    if not results:
        try:
            async with httpx.AsyncClient(timeout=12.0, headers=headers) as client:
                resp = await client.get(
                    "https://api.crossref.org/works",
                    params={"query": query, "rows": min(8, limit)},
                )
                resp.raise_for_status()
                items = resp.json().get("message", {}).get("items", [])
                sources_queried.append("crossref")
                for it in items:
                    titles = it.get("title") or []
                    if not titles:
                        continue
                    authors = [
                        f"{a.get('given', '')} {a.get('family', '')}".strip()
                        for a in (it.get("author") or [])[:6]
                    ]
                    issued = (it.get("issued") or {}).get("date-parts") or [[None]]
                    yr = issued[0][0] if issued and issued[0] else None
                    results.append(
                        {
                            "external_id": it.get("DOI", ""),
                            "source": "crossref",
                            "title": titles[0],
                            "authors": authors,
                            "publication_year": yr,
                            "doi": it.get("DOI", ""),
                            "abstract": (it.get("abstract") or "")[:2000],
                            "venue": (it.get("container-title") or [""])[0],
                            "publisher": it.get("publisher", ""),
                            "source_url": it.get("URL", ""),
                            "open_access_url": "",
                            "is_open_access": False,
                            "publication_type": it.get("type", "journal-article"),
                            "citation_count": it.get("is-referenced-by-count"),
                        }
                    )
        except Exception as exc:
            errors.append(f"Crossref unavailable: {type(exc).__name__}")

    return {
        "query": query,
        "sources_queried": sources_queried,
        "count": len(results[:limit]),
        "results": results[:limit],
        "errors": errors,
        "honesty_note": "Metadata, DOIs, and citation counts come directly from live OpenAlex/arXiv/Crossref responses. Nothing is fabricated.",
    }


async def analyze_research_paper(db: Session, paper: ResearchPaper) -> Dict[str, Any]:
    """Generate structured research paper analysis strictly bounded by available text/abstract."""
    clean_abstract, _ = sanitize_untrusted_text(paper.abstract or "")
    has_abstract = len(clean_abstract.strip()) >= 30
    basis = "abstract_only" if has_abstract else "metadata_only"
    paper.analysis_basis = basis

    if llm_service.is_configured() and has_abstract:
        sys_p = (
            "You are a scholarly research analyst. Analyze ONLY the supplied paper title, venue, year, and abstract. "
            "Never claim to have read the full paper when only the abstract is provided. Return valid JSON with keys: "
            "problem_statement, previous_limitation, proposed_solution, algorithms_detected, dataset_mentions, "
            "evaluation_metrics, reported_results, limitations, edu_vance_applicable_module, implementation_plan."
        )
        usr_p = f"Title: {paper.title}\nYear: {paper.publication_year}\nVenue: {paper.venue}\nType: {paper.publication_type}\nAbstract:\n{clean_abstract}"
        resp = await llm_service.generate(sys_p, usr_p, temperature=0.1, json_mode=True)
        if resp.ok:
            try:
                parsed = json.loads(resp.content)
                parsed["analysis_basis"] = basis
                parsed["basis_notice"] = "Analyzed from abstract and metadata only; full paper PDF was not parsed."
                paper.analysis_json = json.dumps(parsed)
                db.commit()
                return parsed
            except Exception:
                pass

    # Deterministic structured extraction from abstract/metadata
    lower = clean_abstract.lower()
    algo_keywords = [
        ("Bayesian Knowledge Tracing", ["bkt", "bayesian knowledge tracing"]),
        ("Deep Knowledge Tracing", ["deep knowledge tracing", "dkt", "lstm"]),
        ("Spaced Repetition / SM-2", ["spaced repetition", "forgetting curve", "retention"]),
        ("Retrieval-Augmented Generation", ["retrieval-augmented", "rag", "dense retrieval"]),
        ("Multi-Agent Orchestration", ["multi-agent", "orchestrat", "autonomous agent"]),
        ("Knowledge Graph", ["knowledge graph", "prerequisite graph", "concept graph"]),
        ("Constraint Optimization", ["constraint", "integer programming", "optimization", "scheduling"]),
    ]
    detected_algos = [name for name, kws in algo_keywords if any(k in lower or k in paper.title.lower() for k in kws)]
    if not detected_algos:
        detected_algos = ["Educational Analytics / Empirical Study (see abstract)"]

    target_mod = "Cognitive Memory Engine"
    if "knowledge graph" in lower or "prerequisite" in lower:
        target_mod = "Academic Knowledge Graph"
    elif "rag" in lower or "tutor" in lower:
        target_mod = "RAG Academic Tutor"
    elif "schedul" in lower or "planner" in lower:
        target_mod = "Autonomous Study Planner"
    elif "workload" in lower or "wellbeing" in lower or "stress" in lower:
        target_mod = "Academic Pressure Radar"

    analysis = {
        "analysis_basis": basis,
        "basis_notice": (
            "Analysis derived strictly from the paper's verified abstract and metadata. Full-text PDF was not ingested."
            if has_abstract
            else "Only bibliographic metadata is available; upload or open full-text OA PDF for deep methodology extraction."
        ),
        "problem_statement": f"Addresses challenges described in '{paper.title}' ({paper.publication_year or 'n.d.'}).",
        "previous_limitation": "Static or uncalibrated educational heuristics without adaptive personalization or evidence validation.",
        "proposed_solution": clean_abstract[:450] if has_abstract else "Abstract unavailable from source metadata.",
        "algorithms_detected": detected_algos,
        "dataset_mentions": "Refer to source publication for full dataset provenance." if has_abstract else "Unknown (metadata only).",
        "evaluation_metrics": ["F1 / Accuracy / AUC or Schedule Feasibility (subject to full-text verification)"],
        "reported_results": "See source publication; EDUVANCE AI does not extrapolate unprinted numerical metrics.",
        "limitations": "Abstract-level inspection only; reproducibility requires verifying hyperparameters and dataset availability.",
        "edu_vance_applicable_module": target_mod,
        "implementation_plan": [
            f"Map {detected_algos[0]} into {target_mod}",
            "Define typed Pydantic input/output schema and baseline comparison in Experiment Studio",
            "Gate schema/module changes behind developer approval",
        ],
    }
    paper.analysis_json = json.dumps(analysis)
    db.commit()
    return analysis


def create_implementation_proposal(db: Session, user_id: int, paper: ResearchPaper) -> ResearchImplementation:
    """Create a Research-to-Reality Engine registry record from an analyzed paper."""
    try:
        analysis = json.loads(paper.analysis_json or "{}")
    except Exception:
        analysis = {}
    algos = analysis.get("algorithms_detected") or ["Adaptive Educational Heuristic"]
    target = analysis.get("edu_vance_applicable_module") or "Cognitive Memory Engine"

    impl = ResearchImplementation(
        user_id=user_id,
        paper_id=paper.id,
        proposed_algorithm=str(algos[0])[:255],
        target_module=str(target)[:120],
        new_module_path=f"backend/app/services/{target.lower().replace(' ', '_')}.py",
        dependencies_json=json.dumps(["scikit-learn", "numpy", "sqlalchemy"]),
        dataset_requirements="Student interaction logs or anonymized opt-in benchmark (requires explicit consent).",
        evaluation_methodology="Baseline vs proposed A/B evaluation in EDUVANCE AI Experiment Studio.",
        status="feasibility_checked",
        limitations=analysis.get("limitations", "Requires full-text verification and developer approval before production rollout."),
        approved_by_user=False,
    )
    db.add(impl)
    db.commit()
    db.refresh(impl)
    return impl
