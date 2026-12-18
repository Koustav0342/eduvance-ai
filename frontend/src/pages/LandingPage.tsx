import React, { Suspense, lazy, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useSpring } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Bot,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Cpu,
  FileBarChart2,
  FileSearch,
  GitBranch,
  Globe2,
  GraduationCap,
  HeartPulse,
  Layers,
  Lock,
  Microscope,
  Moon,
  Network,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { DarkAtmosphericBackdrop, EcosystemOrbitDiagram, PyqPipelineIllustration } from '../components/visuals/DarkGraphics';
import { StaticIntelligenceCoreSVG } from '../components/visuals/EduvanceArtwork';
import { useTheme } from '../contexts/ThemeContext';
import { fadeUpVariant, MOTION_DURATION, MOTION_EASE, staggerContainer } from '../lib/motion';

const IntelligenceCore3D = lazy(() => import('../components/visuals/IntelligenceCore3D'));

const PREVIEW_TABS = [
  {
    id: 'overview',
    label: 'Command Center',
    badge: 'Illustrative Workspace Preview',
    title: 'Unified Priorities & Daily Execution',
    metrics: [
      { k: 'Active Courses', v: '5 Enrolled' },
      { k: 'PYQs Analysed', v: '18 Papers' },
      { k: 'Workload Band', v: 'Balanced' },
    ],
    rows: [
      { title: 'Signal Processing — Frequency Analysis Review', meta: 'High historical recurrence · 90m focus block', tag: 'P1 Priority' },
      { title: 'Macroeconomic Policy Brief — Draft Milestone', meta: 'Due in 48 hours · 2 subtasks remaining', tag: 'Deadline' },
      { title: 'Institutional Attendance Compliance', meta: 'Tracked dynamically against configured policy', tag: 'Verified' },
    ],
  },
  {
    id: 'pyq',
    label: 'PYQ Studio',
    badge: 'Multi-Year Evidence Engine',
    title: 'Repetition Detection & Weighted Topic Priority',
    metrics: [
      { k: 'Papers Span', v: '4 Years' },
      { k: 'Mean Conf.', v: '0.89' },
      { k: 'Matching', v: 'Exact + Semantic' },
    ],
    rows: [
      { title: 'Transparent Scoring Breakdown', meta: 'Frequency + Recency + Marks Share + Mastery Gap', tag: 'Explainable' },
      { title: 'Page-Level Document Provenance', meta: 'Links every extracted question to PDF/image source page', tag: 'Traceable' },
      { title: 'Provisional Topic Taxonomy', meta: 'Automatically groups topics when no official syllabus is uploaded', tag: 'Universal' },
    ],
  },
  {
    id: 'tutor',
    label: 'AI Tutor & Notes',
    badge: 'Grounded RAG Workspace',
    title: '12-Section Exam Notes & Cited Explanations',
    metrics: [
      { k: 'Structure', v: '12 Sections' },
      { k: 'Grounding', v: 'Source-Cited' },
      { k: 'Output', v: 'Multilingual' },
    ],
    rows: [
      { title: 'Source-Derived vs AI Explanation Separation', meta: 'Cites uploaded notes, syllabi, and PYQs with page references', tag: 'Grounded' },
      { title: 'Configurable Marking & Rubric Formats', meta: '2-mark, 5-mark, 7-mark, 10-mark, or custom depth', tag: 'Flexible' },
      { title: 'Granular Section Regeneration', meta: 'Regenerate derivations, numericals, or summaries independently', tag: 'Editable' },
    ],
  },
  {
    id: 'research',
    label: 'Research & Twin',
    badge: 'Scholarly Discovery + Counterfactuals',
    title: 'OpenAlex / arXiv, Knowledge Graph & Digital Twin',
    metrics: [
      { k: 'APIs', v: 'OpenAlex · arXiv' },
      { k: 'Graph', v: 'Prerequisite DAG' },
      { k: 'Simulations', v: 'Counterfactuals' },
    ],
    rows: [
      { title: 'Verifiable DOI & Abstract-Bounded Synthesis', meta: 'Explicitly labels metadata/abstract vs full-text analysis', tag: 'Verified' },
      { title: 'Counterfactual Schedule Simulator', meta: 'Evaluates missed days and revision allocation trade-offs', tag: 'Digital Twin' },
      { title: 'Reproducible ML Experiment Lab', meta: 'Tracks real dataset rows, baselines, and metrics', tag: 'Research' },
    ],
  },
];

const EDUCATION_LEVELS = [
  'Primary & Secondary Education',
  'Higher Secondary & Pre-University',
  'Undergraduate Degrees (B.Tech, B.Sc, B.A, B.Com)',
  'Postgraduate & Doctoral Research',
  'Law, Medicine, Architecture & Pharmacy',
  'Competitive & Professional Qualifications',
];

const DISCIPLINES = [
  'Computer Science, Data & AI',
  'Electronics, Electrical & Mechanical Engineering',
  'Physics, Chemistry, Biology & Mathematics',
  'Economics, Accounting, Finance & Business',
  'Law, Humanities, History & Political Science',
  'Interdisciplinary & Custom Curricula',
];

const FAQS = [
  {
    q: 'Is EDUVANCE AI built only for one university or engineering curriculum?',
    a: 'No. Country, education level, institution type, institution name, programme, department, term system (Semester, Trimester, Year, Credit, or Custom), marking scheme, and language are completely configurable per learner.',
  },
  {
    q: 'Does EDUVANCE AI claim to predict exact upcoming exam questions?',
    a: 'Never. PYQ Intelligence computes historical frequency, marks weightage, recency, and confidence strictly from uploaded papers, and clearly states that historical recurrence is preparation evidence—never a future guarantee.',
  },
  {
    q: 'What works if external LLM API keys are not configured?',
    a: 'Document parsing, OCR fallback, TF-IDF semantic similarity clustering, Bloom classification, constraint study planning, SM-2 memory, Knowledge Graph traversal, Digital Twin simulation, Scikit-learn benchmarks, and citation retrieval all operate deterministically.',
  },
  {
    q: 'How are academic wellbeing check-ins handled?',
    a: 'Wellbeing telemetry tracks optional self-reported workload balance and break intervals non-clinically without diagnosing mental health conditions, with complete user skip and deletion controls.',
  },
];

export const LandingPage: React.FC = () => {
  const { resolved, toggleTheme } = useTheme();
  const [activePreview, setActivePreview] = useState(PREVIEW_TABS[0].id);
  const [heroView, setHeroView] = useState<'console' | 'core'>('console');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const currentTab = PREVIEW_TABS.find((t) => t.id === activePreview) || PREVIEW_TABS[0];

  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 140, damping: 28, restDelta: 0.001 });

  return (
    <div style={{ backgroundColor: 'var(--edv-bg)', color: 'var(--edv-text)' }} className="relative min-h-screen bg-grid-subtle">
      <div className="pointer-events-none fixed inset-0 edv-hero-mesh" aria-hidden="true" />
      <DarkAtmosphericBackdrop />

      <motion.div
        style={{ scaleX }}
        className="fixed top-0 left-0 right-0 z-50 h-[2px] origin-left bg-gradient-to-r from-[#8B7CFF] to-[#56C7F2]"
      />

      {/* Sticky Navigation */}
      <header
        style={{ backgroundColor: 'var(--edv-bg)' }}
        className="sticky top-0 z-40 border-b border-[var(--edv-border)] backdrop-blur-xl"
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to="/" aria-label="EDUVANCE AI Home">
            <BrandLogo size={28} />
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-[13px] font-medium text-slate-400">
            <a href="#preview" className="hover:text-white transition-colors">Platform</a>
            <a href="#universal" className="hover:text-white transition-colors">Universal Coverage</a>
            <a href="#pyq" className="hover:text-white transition-colors">PYQ Engine</a>
            <a href="#research" className="hover:text-white transition-colors">Research & Agents</a>
            <a href="#security" className="hover:text-white transition-colors">Privacy</a>
            <a href="#faq" className="hover:text-white transition-colors">FAQ</a>
          </nav>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-surface)] p-2 text-slate-300 hover:border-[#8B7CFF]/45"
              aria-label={`Switch to ${resolved === 'dark' ? 'light' : 'dark'} theme`}
            >
              {resolved === 'dark' ? <Sun className="h-4 w-4 text-[#F2B45D]" /> : <Moon className="h-4 w-4 text-[#635BFF]" />}
            </button>
            <Link
              to="/auth"
              className="rounded-lg border border-[var(--edv-border)] px-3.5 py-2 text-xs sm:text-[13px] font-medium text-slate-300 hover:border-[#8B7CFF]/45 hover:text-white transition-colors"
            >
              Sign in
            </Link>
            <Link
              to="/auth?mode=register"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#635BFF] hover:bg-[#736BFF] px-4 py-2 text-xs sm:text-[13px] font-semibold text-white transition-colors"
            >
              Explore EDUVANCE <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {/* 1 & 2. EDITORIAL ASYMMETRIC HERO + INTERACTIVE PRODUCT PREVIEW */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 pt-14 sm:pt-20 pb-20">
          <div className="grid gap-10 lg:grid-cols-12 items-center">
            <motion.div variants={fadeUpVariant} initial="hidden" animate="visible" className="lg:col-span-6 text-left">
              <div className="inline-flex items-center gap-2 rounded-md border border-[#8B7CFF]/30 bg-[#8B7CFF]/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#A99EFF] mb-6">
                <Sparkles className="h-3.5 w-3.5" />
                Intelligence in Motion
              </div>

              <h1 className="text-4xl sm:text-5xl xl:text-[54px] font-bold tracking-tight text-white leading-[1.06] font-display">
                Your Entire Academic World.
                <span className="block mt-2 text-slate-300">One Intelligent System.</span>
              </h1>

              <p className="mt-5 text-base sm:text-lg text-slate-400 leading-relaxed max-w-xl">
                An intelligent academic ecosystem that understands your learning, organizes your knowledge, analyzes examination patterns, accelerates research and helps you make better academic decisions.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  to="/auth?mode=register"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#635BFF] hover:bg-[#736BFF] px-5 py-3 text-sm font-semibold text-white shadow-sm shadow-[#635BFF]/25 transition-colors"
                >
                  Explore EDUVANCE <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#preview"
                  className="inline-flex items-center gap-2 rounded-lg border border-[var(--edv-border)] bg-[var(--edv-surface)] px-5 py-3 text-sm font-medium text-slate-200 hover:border-[#8B7CFF]/45 transition-colors"
                >
                  Discover the Platform
                </a>
              </div>

              <div className="mt-8 pt-6 border-t border-[var(--edv-border)] grid grid-cols-3 gap-4 text-xs">
                <div>
                  <p className="font-semibold text-white">Universal Scope</p>
                  <p className="text-slate-400 mt-0.5">Any university, level &amp; subject</p>
                </div>
                <div>
                  <p className="font-semibold text-white">Source Grounded</p>
                  <p className="text-slate-400 mt-0.5">Page citations &amp; honest gaps</p>
                </div>
                <div>
                  <p className="font-semibold text-white">16 Agents + Twin</p>
                  <p className="text-slate-400 mt-0.5">Audited plans &amp; counterfactuals</p>
                </div>
              </div>
            </motion.div>

            <motion.div
              id="preview"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: MOTION_DURATION.slow, ease: MOTION_EASE, delay: 0.08 }}
              className="lg:col-span-6 glass-card rounded-2xl p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 mb-4 border-b border-[var(--edv-border)]">
                <div className="flex flex-wrap gap-1">
                  {heroView === 'console' &&
                    PREVIEW_TABS.map((tab) => {
                      const active = tab.id === activePreview;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setActivePreview(tab.id)}
                          className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                            active
                              ? 'bg-[#8B7CFF]/15 text-white border border-[#8B7CFF]/40'
                              : 'text-slate-400 hover:text-white border border-transparent hover:bg-white/5'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  {heroView === 'core' && (
                    <span className="text-xs font-semibold text-[#56C7F2] px-1 py-1">Interactive 3D Intelligence Core</span>
                  )}
                </div>
                <div className="flex items-center gap-1 rounded-md border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setHeroView('console')}
                    className={`rounded px-2 py-1 font-medium transition-colors ${
                      heroView === 'console' ? 'bg-[#635BFF] text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    OS UI
                  </button>
                  <button
                    type="button"
                    onClick={() => setHeroView('core')}
                    className={`rounded px-2 py-1 font-medium transition-colors ${
                      heroView === 'core' ? 'bg-[#635BFF] text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    3D Core
                  </button>
                </div>
              </div>

              {heroView === 'core' ? (
                <div className="py-2">
                  <Suspense fallback={<StaticIntelligenceCoreSVG />}>
                    <IntelligenceCore3D />
                  </Suspense>
                  <p className="text-center text-[11px] text-slate-400 mt-1">
                    Connected knowledge nodes across courses, PYQs, citations &amp; simulations
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base sm:text-lg font-semibold text-white font-display">{currentTab.title}</h2>
                    <span className="text-[10px] font-medium text-slate-400 shrink-0">{currentTab.badge}</span>
                  </div>

                  <div className="mt-3.5 grid grid-cols-3 gap-2.5">
                    {currentTab.metrics.map((m) => (
                      <div key={m.k} className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-2.5">
                        <p className="text-[10px] uppercase tracking-wider text-slate-400">{m.k}</p>
                        <p className="mt-1 text-xs sm:text-sm font-semibold text-white font-mono">{m.v}</p>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 space-y-2">
                    {currentTab.rows.map((row) => (
                      <div
                        key={row.title}
                        className="flex items-start justify-between gap-3 rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-medium text-white">{row.title}</p>
                          <p className="mt-0.5 text-[11px] text-slate-400">{row.meta}</p>
                        </div>
                        <span className="shrink-0 rounded-md border border-[#56C7F2]/30 bg-[#56C7F2]/10 px-2 py-0.5 text-[10px] font-medium text-[#56C7F2]">
                          {row.tag}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </motion.div>
          </div>
        </section>

        {/* 3. UNIVERSAL ACADEMIC WORKSPACE */}
        <section id="universal" className="mx-auto max-w-7xl px-4 sm:px-6 py-16 border-t border-[var(--edv-border)]">
          <div className="grid gap-10 lg:grid-cols-12 items-start">
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#56C7F2] mb-3">
                <Globe2 className="h-4 w-4" /> Universal Academic Architecture
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white font-display">
                One platform across every country, level, and discipline.
              </h2>
              <p className="mt-3 text-sm text-slate-400 leading-relaxed">
                EDUVANCE carries zero hardcoded university or syllabus lock-in. Configure your education level, semester/trimester/annual term structure, marking scheme, and preferred academic language during onboarding or anytime in Settings.
              </p>
            </div>
            <div className="lg:col-span-7 grid gap-4 sm:grid-cols-2">
              <div className="glass-card rounded-xl p-5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-3">Supported Levels</p>
                <ul className="space-y-2 text-xs sm:text-sm text-slate-200">
                  {EDUCATION_LEVELS.map((lvl) => (
                    <li key={lvl} className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#35C98B] shrink-0" />
                      <span>{lvl}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="glass-card rounded-xl p-5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-3">Disciplines &amp; Custom Fields</p>
                <ul className="space-y-2 text-xs sm:text-sm text-slate-200">
                  {DISCIPLINES.map((disc) => (
                    <li key={disc} className="flex items-center gap-2">
                      <Layers className="h-3.5 w-3.5 text-[#8B7CFF] shrink-0" />
                      <span>{disc}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 4 & 5 & 6. PYQ INTELLIGENCE ENGINE + AI TUTOR + NOTES GENERATION */}
        <section id="pyq" className="mx-auto max-w-7xl px-4 sm:px-6 py-16 border-t border-[var(--edv-border)]">
          <div className="grid gap-8 lg:grid-cols-12 items-start">
            <div className="lg:col-span-7 glass-card rounded-2xl p-6 sm:p-7 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#A99EFF]">
                  <FileBarChart2 className="h-4 w-4" /> Universal PYQ Intelligence Engine
                </span>
                <span className="rounded-md border border-[var(--edv-border)] px-2 py-0.5 text-[11px] font-mono text-slate-400">
                  PDF · Scanned · DOCX · IMG
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-white font-display">
                From raw multi-year question papers to transparent priority rankings.
              </h2>
              <div className="rounded-xl border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-3">
                <PyqPipelineIllustration />
              </div>
              <div className="grid gap-3 sm:grid-cols-2 text-xs text-slate-300">
                <div className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-3.5">
                  <p className="font-semibold text-white">Exact &amp; Semantic Repetition</p>
                  <p className="mt-1 text-slate-400 leading-relaxed">
                    Separates identical phrasing from paraphrased conceptual recurrence via TF-IDF cosine clustering, linked to year and page number.
                  </p>
                </div>
                <div className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-3.5">
                  <p className="font-semibold text-white">Honest Evidence Scoring</p>
                  <p className="mt-1 text-slate-400 leading-relaxed">
                    Exposes normalized frequency, recency, marks weightage, confidence, and mastery gaps—never promising future exam questions.
                  </p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div className="glass-card rounded-xl p-5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#56C7F2] mb-2">
                  <GraduationCap className="h-4 w-4" /> Source-Grounded AI Tutor
                </div>
                <p className="text-sm font-medium text-white">Ask questions against your own course corpus</p>
                <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                  Chunked RAG retrieval streams explanations, step-by-step derivations, flashcards, and MCQs in English, Bengali, or bilingual formats with source citations.
                </p>
              </div>
              <div className="glass-card rounded-xl p-5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#35C98B] mb-2">
                  <BookOpen className="h-4 w-4" /> 12-Section Exam Notes Studio
                </div>
                <p className="text-sm font-medium text-white">Structured notes &amp; configurable answer rubrics</p>
                <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                  Generate theory, formulas, solved numericals, common pitfalls, and PYQ-linked model answers with single-section regeneration.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 7, 8, 9, 10, 11. PLANNING, RESEARCH, KNOWLEDGE GRAPH, AGENTS & DIGITAL TWIN */}
        <section id="research" className="mx-auto max-w-7xl px-4 sm:px-6 py-16 border-t border-[var(--edv-border)]">
          <div className="grid gap-8 lg:grid-cols-12 items-center mb-10">
            <div className="lg:col-span-6">
              <h2 className="text-2xl sm:text-3xl font-bold text-white font-display">
                Planning, Scholarly Research &amp; Counterfactual Intelligence
              </h2>
              <p className="mt-2.5 text-sm text-slate-400 leading-relaxed">
                Deterministic constraint planning paired with real literature discovery, prerequisite graph traversal, and auditable multi-agent workflows centered around one unified academic core.
              </p>
            </div>
            <div className="lg:col-span-6 glass-card rounded-2xl p-4">
              <EcosystemOrbitDiagram />
            </div>
          </div>

          <motion.div
            variants={staggerContainer}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, amount: 0.2 }}
            className="grid gap-4 md:grid-cols-2 lg:grid-cols-5"
          >
            <motion.div variants={fadeUpVariant} className="glass-card rounded-xl p-5">
              <CalendarClock className="h-5 w-5 text-[#35C98B] mb-3" />
              <h3 className="text-sm font-semibold text-white font-display">Adaptive Planner</h3>
              <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                OR-Tools timetable optimization, missed-session recovery, and 48-hour exam triage respecting sleep limits.
              </p>
            </motion.div>
            <motion.div variants={fadeUpVariant} className="glass-card rounded-xl p-5">
              <Microscope className="h-5 w-5 text-[#56C7F2] mb-3" />
              <h3 className="text-sm font-semibold text-white font-display">Research Lab</h3>
              <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                Live OpenAlex, arXiv &amp; Crossref queries with DOI verification and abstract-bounded methodology extraction.
              </p>
            </motion.div>
            <motion.div variants={fadeUpVariant} className="glass-card rounded-xl p-5">
              <Network className="h-5 w-5 text-[#8B7CFF] mb-3" />
              <h3 className="text-sm font-semibold text-white font-display">Knowledge Graph</h3>
              <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                Interactive prerequisite network connecting subjects, units, PYQs, formulas, and papers from your database.
              </p>
            </motion.div>
            <motion.div variants={fadeUpVariant} className="glass-card rounded-xl p-5">
              <Bot className="h-5 w-5 text-[#A99EFF] mb-3" />
              <h3 className="text-sm font-semibold text-white font-display">16-Agent Engine</h3>
              <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                Typed Pydantic orchestration with audit trails, execution timings, and human-in-the-loop approval gates.
              </p>
            </motion.div>
            <motion.div variants={fadeUpVariant} className="glass-card rounded-xl p-5">
              <GitBranch className="h-5 w-5 text-[#F2B45D] mb-3" />
              <h3 className="text-sm font-semibold text-white font-display">Digital Twin</h3>
              <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                Counterfactual scenario simulator comparing study strategies with explicit uncertainty and assumptions.
              </p>
            </motion.div>
          </motion.div>
        </section>

        {/* 12. SECURITY, PRIVACY & NON-CLINICAL WELLBEING */}
        <section id="security" className="mx-auto max-w-7xl px-4 sm:px-6 py-16 border-t border-[var(--edv-border)]">
          <div className="glass-card rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#35C98B] mb-2">
                <ShieldCheck className="h-4 w-4" /> Privacy, Security &amp; Non-Clinical Wellbeing
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-white font-display">
                Complete isolation, honest boundaries, and one-click export or deletion.
              </h2>
              <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                Uploaded question papers, notes, and optional wellbeing check-ins stay strictly private per user account. EDUVANCE never diagnoses clinical conditions and lets you export JSON archives or erase your account anytime.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 shrink-0 text-xs">
              <div className="flex items-center gap-2 rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] px-3 py-2 text-slate-200">
                <Lock className="h-3.5 w-3.5 text-[#8B7CFF]" /> Per-User Isolation
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] px-3 py-2 text-slate-200">
                <FileSearch className="h-3.5 w-3.5 text-[#56C7F2]" /> Source Provenance
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] px-3 py-2 text-slate-200">
                <HeartPulse className="h-3.5 w-3.5 text-[#35C98B]" /> Non-Clinical Radar
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] px-3 py-2 text-slate-200">
                <Cpu className="h-3.5 w-3.5 text-[#F2B45D]" /> Audited Execution
              </div>
            </div>
          </div>
        </section>

        {/* 13. FAQ */}
        <section id="faq" className="mx-auto max-w-4xl px-4 sm:px-6 py-16 border-t border-[var(--edv-border)]">
          <h2 className="text-2xl font-bold text-white text-center mb-8 font-display">
            Frequently Asked Questions
          </h2>
          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const open = openFaq === idx;
              return (
                <div key={item.q} className="glass-card rounded-xl overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 p-4 sm:p-5 text-left"
                  >
                    <span className="text-sm font-semibold text-white">{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 text-slate-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
                    />
                  </button>
                  {open && (
                    <div className="px-4 sm:px-5 pb-4 sm:pb-5 text-sm text-slate-400 border-t border-[var(--edv-border)] pt-3 leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* 14. FINAL CTA */}
        <section className="mx-auto max-w-5xl px-4 sm:px-6 pb-20">
          <div className="glass-card rounded-2xl p-8 sm:p-10 text-center">
            <h2 className="text-2xl sm:text-3xl font-bold text-white font-display">
              Ready to organize your entire academic journey?
            </h2>
            <p className="mt-2.5 text-sm text-slate-400 max-w-xl mx-auto">
              Configure your institution and academic term, upload question papers or lecture material, and plan with real evidence.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to="/auth?mode=register"
                className="inline-flex items-center gap-2 rounded-lg bg-[#635BFF] hover:bg-[#736BFF] px-6 py-2.5 text-sm font-semibold text-white transition-colors"
              >
                Explore EDUVANCE <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/auth"
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--edv-border)] bg-[var(--edv-surface)] px-5 py-2.5 text-sm font-medium text-slate-200 hover:border-[#8B7CFF]/45 transition-colors"
              >
                Sign In
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* 15. PROFESSIONAL FOOTER */}
      <footer className="border-t border-[var(--edv-border)] py-8 px-4 sm:px-6">
        <div className="mx-auto max-w-7xl flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-3">
            <BrandLogo size={24} />
            <span>· The Intelligence Layer for Your Entire Academic World.</span>
          </div>
          <p>Institution-independent · Privacy-first · Evidence-backed analytics</p>
        </div>
      </footer>
    </div>
  );
};
