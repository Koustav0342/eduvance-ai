import React, { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Check,
  CheckCircle2,
  Download,
  FileBarChart2,
  FileText,
  Filter,
  Layers,
  Repeat,
  Search,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Upload,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { apiFetch } from '../lib/api';
import { Badge, Button, Card, EmptyState, ErrorBanner, LoadingBlock, PageHeader, StatTile } from '../components/ui';

type PyqTab = 'overview' | 'questions' | 'topics' | 'repetition' | 'trends' | 'marks' | 'syllabus' | 'documents';

const TABS: { id: PyqTab; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', label: 'Overview', icon: <FileBarChart2 className="h-3.5 w-3.5" /> },
  { id: 'questions', label: 'Extracted Questions', icon: <Search className="h-3.5 w-3.5" /> },
  { id: 'topics', label: 'Topics & Priority', icon: <Layers className="h-3.5 w-3.5" /> },
  { id: 'repetition', label: 'Repetition', icon: <Repeat className="h-3.5 w-3.5" /> },
  { id: 'trends', label: 'Yearly Trends', icon: <TrendingUp className="h-3.5 w-3.5" /> },
  { id: 'marks', label: 'Marks & Bloom', icon: <Sparkles className="h-3.5 w-3.5" /> },
  { id: 'syllabus', label: 'Syllabus Mapping', icon: <CheckCircle2 className="h-3.5 w-3.5" /> },
  { id: 'documents', label: 'Source Documents', icon: <FileText className="h-3.5 w-3.5" /> },
];

export const PyqPage: React.FC = () => {
  const { profile } = useAuth();
  const { pushToast } = useToast();
  const [subjects, setSubjects] = useState<any[]>([]);
  const [selectedSubj, setSelectedSubj] = useState<number | null>(null);
  const [docs, setDocs] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [questions, setQuestions] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<PyqTab>('overview');

  // Upload metadata (defaults from user's profile or empty — never hardcoded university)
  const [examYear, setExamYear] = useState<string>('');
  const [examType, setExamType] = useState('End-Semester');
  const [university, setUniversity] = useState(profile?.university || '');
  const [programme, setProgramme] = useState(profile?.programme || '');
  const [department, setDepartment] = useState(profile?.department || '');
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Question explorer filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterYear, setFilterYear] = useState('all');
  const [filterType, setFilterType] = useState('all');
  const [filterBloom, setFilterBloom] = useState('all');
  const [filterVerified, setFilterVerified] = useState<'all' | 'verified' | 'unverified'>('all');

  const loadSubjectData = async (subjId: number) => {
    const [dList, an, qList, subjs] = await Promise.all([
      apiFetch(`/api/pyq/documents?subject_id=${subjId}`),
      apiFetch(`/api/pyq/analytics/${subjId}`),
      apiFetch(`/api/pyq/questions/${subjId}`),
      apiFetch('/api/academics/subjects'),
    ]);
    setDocs(dList);
    setAnalytics(an);
    setQuestions(qList);
    setSubjects(subjs);
  };

  useEffect(() => {
    (async () => {
      try {
        const subjs = await apiFetch('/api/academics/subjects');
        setSubjects(subjs);
        if (subjs.length > 0) {
          setSelectedSubj(subjs[0].id);
          await loadSubjectData(subjs[0].id);
        }
      } catch (err: any) {
        setError(err?.message || 'Failed to load PYQ Intelligence Studio.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleUpload = async (file: File) => {
    if (!selectedSubj) return;
    setUploading(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('subject_id', String(selectedSubj));
      if (examYear.trim()) fd.append('exam_year', examYear.trim());
      fd.append('exam_type', examType);
      fd.append('university', university);
      fd.append('department', department);
      fd.append('file', file);
      await apiFetch('/api/pyq/upload', { method: 'POST', body: fd });
      await loadSubjectData(selectedSubj);
      pushToast(`Analysed ${file.name}`, 'success');
    } catch (err: any) {
      setError(err?.message || 'PYQ upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const confirmDocMetadata = async (doc: any) => {
    await apiFetch(`/api/pyq/documents/${doc.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        university: doc.university,
        department: doc.department,
        programme: doc.programme,
        exam_year: doc.exam_year,
        metadata_confirmed: true,
      }),
    });
    if (selectedSubj) await loadSubjectData(selectedSubj);
    pushToast('Document metadata confirmed', 'success');
  };

  const verifyQuestionTopic = async (qId: number, topicId: number) => {
    await apiFetch(`/api/pyq/questions/${qId}`, {
      method: 'PATCH',
      body: JSON.stringify({ topic_id: topicId, manually_verified: true }),
    });
    if (selectedSubj) await loadSubjectData(selectedSubj);
    pushToast('Topic mapping updated & analytics recomputed', 'success');
  };

  const currentSubjObj = subjects.find((s) => s.id === selectedSubj);
  const allTopics = currentSubjObj ? currentSubjObj.units.flatMap((u: any) => u.topics) : [];

  const availableYears = useMemo(
    () => Array.from(new Set(questions.map((q) => q.exam_year).filter((y) => y !== null))).sort((a: any, b: any) => b - a),
    [questions],
  );
  const availableTypes = useMemo(
    () => Array.from(new Set(questions.map((q) => q.question_type).filter(Boolean))),
    [questions],
  );
  const availableBlooms = useMemo(
    () => Array.from(new Set(questions.map((q) => q.bloom_level).filter(Boolean))),
    [questions],
  );

  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      if (searchQuery.trim() && !String(q.question_text || '').toLowerCase().includes(searchQuery.toLowerCase())) {
        return false;
      }
      if (filterYear !== 'all' && String(q.exam_year ?? 'unknown') !== filterYear) return false;
      if (filterType !== 'all' && q.question_type !== filterType) return false;
      if (filterBloom !== 'all' && q.bloom_level !== filterBloom) return false;
      if (filterVerified === 'verified' && !q.manually_verified) return false;
      if (filterVerified === 'unverified' && q.manually_verified) return false;
      return true;
    });
  }, [questions, searchQuery, filterYear, filterType, filterBloom, filterVerified]);

  const exportJsonReport = () => {
    if (!analytics) return;
    const payload = {
      subject: currentSubjObj ? `${currentSubjObj.code} - ${currentSubjObj.name}` : selectedSubj,
      exported_at: new Date().toISOString(),
      analytics,
      extracted_questions: questions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eduvance_pyq_report_${currentSubjObj?.code || selectedSubj}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportCsvQuestions = () => {
    if (questions.length === 0) return;
    const headers = ['Exam Year', 'Question #', 'Subquestion', 'Marks', 'Type', 'Bloom Level', 'Confidence', 'Verified', 'Page', 'Question Text'];
    const escapeCsv = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = questions.map((q) =>
      [q.exam_year ?? 'unknown', q.question_number, q.subquestion_id, q.marks ?? 'unknown', q.question_type, q.bloom_level, q.classification_confidence, q.manually_verified, q.page_number ?? '', q.question_text]
        .map(escapeCsv)
        .join(','),
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eduvance_pyq_questions_${currentSubjObj?.code || selectedSubj}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <LoadingBlock label="Loading Universal PYQ Intelligence Studio..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Universal PYQ Intelligence Studio"
        subtitle="Upload question papers across any discipline or institution (PDF, scanned PDF, DOCX, JPG, PNG, TXT) with OCR fallback, exact/semantic repetition clustering, Bloom classification, and exportable reports."
        badge="Multi-Discipline · OCR · Similarity · Verifiable"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {subjects.length > 0 && (
              <select
                value={selectedSubj ?? ''}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  setSelectedSubj(id);
                  void loadSubjectData(id);
                }}
                className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-surface)] px-3 py-2 text-xs sm:text-sm text-white"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
                ))}
              </select>
            )}
            {analytics && analytics.total_questions > 0 && (
              <>
                <Button variant="secondary" onClick={exportCsvQuestions} className="text-xs px-3 py-2">
                  <Download className="h-3.5 w-3.5" /> CSV
                </Button>
                <Button variant="secondary" onClick={exportJsonReport} className="text-xs px-3 py-2">
                  <Download className="h-3.5 w-3.5" /> JSON Report
                </Button>
              </>
            )}
          </div>
        }
      />

      {error && <ErrorBanner message={error} />}

      {subjects.length === 0 ? (
        <EmptyState
          icon={<FileBarChart2 className="h-7 w-7" />}
          title="Create a Course or Subject First"
          description="Add any subject (Engineering, Physics, Economics, Law, Humanities, etc.) in Syllabus & Courses before uploading question papers."
        />
      ) : (
        <>
          {/* Upload Panel */}
          <Card>
            <div className="grid gap-3 sm:grid-cols-6 items-end">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Institution (auto if blank)</label>
                <input value={university} onChange={(e) => setUniversity(e.target.value)} placeholder="Auto-detect" className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-xs text-white" />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Programme</label>
                <input value={programme} onChange={(e) => setProgramme(e.target.value)} placeholder="e.g. B.Sc, LLB, MBA" className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-xs text-white" />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Department / Field</label>
                <input value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="Any discipline" className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-xs text-white" />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Exam Year (optional)</label>
                <input type="number" min={2000} max={2035} value={examYear} onChange={(e) => setExamYear(e.target.value)} placeholder="Auto-detect" className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-xs text-white" />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Exam Pattern</label>
                <input value={examType} onChange={(e) => setExamType(e.target.value)} className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-xs text-white" />
              </div>
              <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#635BFF] hover:bg-[#736BFF] px-4 py-2 text-xs font-semibold text-white transition-colors">
                <Upload className="h-4 w-4" />
                {uploading ? 'Extracting...' : 'Upload Paper'}
                <input
                  type="file"
                  accept=".pdf,.docx,.png,.jpg,.jpeg,.txt"
                  disabled={uploading}
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && void handleUpload(e.target.files[0])}
                />
              </label>
            </div>
          </Card>

          {/* Disclaimer Banners */}
          {analytics && (
            <div className="space-y-2.5">
              <div className="flex items-start gap-3 rounded-xl border border-[#F2B45D]/30 bg-[#F2B45D]/10 p-3.5 text-xs text-amber-200">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-[#F2B45D]" />
                <div>
                  <p className="font-semibold">
                    Papers Analysed: {analytics.papers_analysed} · Questions: {analytics.total_questions} ({analytics.matched_questions} mapped, {analytics.unknown_marks_count ?? 0} unknown marks) · Confidence: {String(analytics.confidence_level || '').toUpperCase()}
                  </p>
                  <p className="mt-1 opacity-90">{analytics.disclaimer}</p>
                </div>
              </div>
              {analytics.has_provisional_taxonomy && (
                <div className="flex items-center gap-2 rounded-xl border border-[#56C7F2]/30 bg-[#56C7F2]/10 px-4 py-2.5 text-xs text-cyan-100">
                  <Sparkles className="h-4 w-4 text-[#56C7F2] shrink-0" />
                  <span>{analytics.taxonomy_disclaimer}</span>
                </div>
              )}
            </div>
          )}

          {/* Tabbed Workspace Navigation */}
          <div className="flex flex-wrap gap-1.5 border-b border-[var(--edv-border)] pb-3">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[#8B7CFF]/15 text-white border border-[#8B7CFF]/35'
                      : 'text-slate-400 hover:text-white border border-transparent hover:bg-white/5'
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Empty state if no questions yet */}
          {(!analytics || analytics.total_questions === 0) && activeTab !== 'documents' && (
            <EmptyState
              icon={<FileBarChart2 className="h-7 w-7" />}
              title="No Question Papers Analysed Yet"
              description="Upload PDF, scanned image, DOCX, or text question papers above to extract questions, cluster exact and semantic repeats, and inspect topic weightage."
            />
          )}

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && analytics && analytics.total_questions > 0 && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatTile label="Papers Analysed" value={analytics.papers_analysed} hint={`Years: ${analytics.source_years.join(', ') || 'Unspecified'}`} accent="violet" />
                <StatTile label="Extracted Questions" value={analytics.total_questions} hint={`${Math.round((analytics.data_coverage || 0) * 100)}% topic coverage`} accent="cyan" />
                <StatTile label="Exact Repeats" value={analytics.repetition_breakdown?.exact_repeats ?? 0} hint={`${analytics.repetition_breakdown?.paraphrased_or_similar ?? 0} semantic matches`} accent="emerald" />
                <StatTile label="Confidence Tier" value={analytics.confidence_level} hint={`${analytics.unclassified_questions} unclassified`} accent="amber" />
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <Card>
                  <h3 className="text-sm font-semibold text-white mb-3 font-display">Top Priority Topics (Evidence-Weighted)</h3>
                  <div className="h-60">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={(analytics.topic_rankings || []).slice(0, 7)}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                        <XAxis dataKey="topic_title" tickFormatter={(v) => String(v).slice(0, 12)} stroke="#94a3b8" fontSize={11} />
                        <YAxis stroke="#94a3b8" fontSize={11} />
                        <Tooltip contentStyle={{ backgroundColor: '#141927', border: '1px solid #242C3E', borderRadius: 10 }} />
                        <Bar dataKey="priority_score" name="Priority Score" fill="#8B7CFF" radius={[4, 4, 0, 0]} />
                        <Bar dataKey="marks_contribution" name="Observed Marks" fill="#56C7F2" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>

                <Card>
                  <h3 className="text-sm font-semibold text-white mb-3 font-display">Unit Marks Distribution</h3>
                  <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
                    {(analytics.unit_distribution || []).length === 0 ? (
                      <p className="text-xs text-slate-400">No unit-level marks mapped yet.</p>
                    ) : (
                      analytics.unit_distribution.map((u: any) => (
                        <div key={u.unit} className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-3 flex items-center justify-between">
                          <span className="text-xs font-medium text-white truncate">{u.unit}</span>
                          <Badge tone="cyan">{u.marks} marks</Badge>
                        </div>
                      ))
                    )}
                  </div>
                </Card>
              </div>
            </div>
          )}

          {/* TAB 2: EXTRACTED QUESTIONS */}
          {activeTab === 'questions' && questions.length > 0 && (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search extracted question text..."
                    className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] pl-8 pr-3 py-1.5 text-xs text-white"
                  />
                </div>
                <div className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Filter className="h-3.5 w-3.5" />
                  <select value={filterYear} onChange={(e) => setFilterYear(e.target.value)} className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-2.5 py-1.5 text-xs text-white">
                    <option value="all">All Years</option>
                    {availableYears.map((y: any) => <option key={y} value={String(y)}>{y}</option>)}
                  </select>
                  <select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-2.5 py-1.5 text-xs text-white">
                    <option value="all">All Types</option>
                    {availableTypes.map((t: any) => <option key={t} value={t}>{t}</option>)}
                  </select>
                  <select value={filterBloom} onChange={(e) => setFilterBloom(e.target.value)} className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-2.5 py-1.5 text-xs text-white">
                    <option value="all">All Bloom</option>
                    {availableBlooms.map((b: any) => <option key={b} value={b}>{b}</option>)}
                  </select>
                  <select value={filterVerified} onChange={(e) => setFilterVerified(e.target.value as any)} className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-2.5 py-1.5 text-xs text-white">
                    <option value="all">All Status</option>
                    <option value="verified">Manually Verified</option>
                    <option value="unverified">Needs Review</option>
                  </select>
                </div>
              </div>

              <p className="text-xs text-slate-400">Showing {filteredQuestions.length} of {questions.length} extracted questions.</p>

              <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
                {filteredQuestions.map((q) => (
                  <div key={q.id} className="rounded-xl border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
                        <Badge tone="slate">{q.exam_year ?? 'Year unknown'} · Q{q.question_number}{q.subquestion_id}</Badge>
                        <Badge tone="violet">{q.marks !== null ? `${q.marks}M` : 'Marks unknown'} ({q.question_type})</Badge>
                        <Badge tone="cyan">{q.bloom_level}</Badge>
                        {q.page_number && <Badge tone="slate">Page {q.page_number}</Badge>}
                        {q.is_or_alternative && <Badge tone="amber">OR Choice</Badge>}
                        <Badge tone={q.manually_verified ? 'emerald' : 'amber'}>
                          {q.manually_verified ? <><Check className="h-3 w-3" /> Verified</> : `Auto (${(q.classification_confidence * 100).toFixed(0)}%)`}
                        </Badge>
                      </div>
                      <p className="text-sm text-slate-200 leading-relaxed">{q.question_text}</p>
                    </div>
                    <select
                      value={q.topic_id ?? ''}
                      onChange={(e) => e.target.value && void verifyQuestionTopic(q.id, Number(e.target.value))}
                      className="shrink-0 rounded-lg border border-[var(--edv-border)] bg-[var(--edv-surface)] px-2.5 py-1.5 text-xs text-slate-200 max-w-[230px]"
                      aria-label={`Assign topic for question ${q.question_number}`}
                    >
                      <option value="">Unclassified</option>
                      {allTopics.map((t: any) => (
                        <option key={t.id} value={t.id}>{t.title}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* TAB 3: TOPICS & PRIORITY BREAKDOWN */}
          {activeTab === 'topics' && analytics && analytics.total_questions > 0 && (
            <div className="space-y-3">
              {analytics.topic_rankings.map((r: any) => (
                <Card key={r.topic_id} className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-white font-display">{r.topic_title}</h3>
                      <p className="text-xs text-slate-400">{r.unit_title} · Status: {r.learning_status}</p>
                    </div>
                    <Badge tone="violet">Priority Score {r.priority_score}</Badge>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-5 text-[11px] text-slate-300">
                    <div className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-2">Freq Norm: {r.score_breakdown?.frequency_norm}</div>
                    <div className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-2">Marks Norm: {r.score_breakdown?.marks_norm}</div>
                    <div className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-2">Recency: {r.score_breakdown?.recency}</div>
                    <div className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-2">Confidence: {r.avg_confidence}</div>
                    <div className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-2">Mastery Gap: {r.score_breakdown?.prep_gap}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span>{r.question_frequency} questions · {r.marks_contribution} marks · Years: {r.years_appeared.join(', ') || 'unspecified'}</span>
                    {r.supporting_papers?.map((sp: any) => (
                      <Badge key={sp.document_id} tone="slate">{sp.filename} ({sp.exam_year ?? 'n/a'})</Badge>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          )}

          {/* TAB 4: REPETITION */}
          {activeTab === 'repetition' && analytics && analytics.total_questions > 0 && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <StatTile label="Exact Text Repeats" value={analytics.repetition_breakdown?.exact_repeats ?? 0} hint="Normalized identical question phrasing" accent="emerald" />
                <StatTile label="Semantic Recurrence" value={analytics.repetition_breakdown?.paraphrased_or_similar ?? 0} hint="TF-IDF cosine-similar concept questions" accent="cyan" />
              </div>

              {(analytics.repeated_clusters || []).length === 0 ? (
                <EmptyState
                  icon={<Repeat className="h-6 w-6" />}
                  title="No Cross-Paper Repetitions Detected Yet"
                  description="Upload 2 or more years of question papers to surface exact repeats and semantically similar concepts."
                />
              ) : (
                analytics.repeated_clusters.map((cl: any) => (
                  <Card key={cl.cluster_id} className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge tone="cyan">{cl.count} occurrences · Years: {cl.years.join(', ') || 'unspecified'}</Badge>
                      <span className="text-xs text-slate-400">Match modes: {cl.match_types.join(', ')}</span>
                    </div>
                    <p className="text-sm font-medium text-white">{cl.representative_question}</p>
                    <div className="space-y-1.5 border-t border-[var(--edv-border)] pt-2.5">
                      {cl.questions.map((item: any) => (
                        <div key={item.id} className="text-xs text-slate-300 flex items-start justify-between gap-3">
                          <span className="truncate">{item.question_text}</span>
                          <span className="shrink-0 text-slate-400">{item.exam_year ?? 'n/a'} · {item.marks ?? '?'}M · p.{item.page_number ?? '?'}</span>
                        </div>
                      ))}
                    </div>
                  </Card>
                ))
              )}
            </div>
          )}

          {/* TAB 5: YEARLY TRENDS */}
          {activeTab === 'trends' && analytics && analytics.total_questions > 0 && (
            <Card>
              <h3 className="text-sm font-semibold text-white mb-4 font-display">Year-by-Year Questions & Marks Volume</h3>
              {(analytics.year_wise_trends || []).length === 0 ? (
                <p className="text-xs text-slate-400">Upload papers with examination years to inspect year-over-year patterns.</p>
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.year_wise_trends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis dataKey="year" stroke="#94a3b8" fontSize={12} />
                      <YAxis stroke="#94a3b8" fontSize={12} />
                      <Tooltip contentStyle={{ backgroundColor: '#141927', border: '1px solid #242C3E', borderRadius: 10 }} />
                      <Bar dataKey="questions" name="Questions" fill="#8B7CFF" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="marks" name="Total Marks" fill="#56C7F2" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          )}

          {/* TAB 6: MARKS & BLOOM */}
          {activeTab === 'marks' && analytics && analytics.total_questions > 0 && (
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <h3 className="text-sm font-semibold text-white mb-3 font-display">Bloom&apos;s Cognitive Taxonomy</h3>
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.bloom_distribution || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                      <XAxis dataKey="level" stroke="#94a3b8" fontSize={12} />
                      <YAxis stroke="#94a3b8" fontSize={12} />
                      <Tooltip contentStyle={{ backgroundColor: '#141927', border: '1px solid #242C3E', borderRadius: 10 }} />
                      <Bar dataKey="count" name="Questions" fill="#56C7F2" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
              <Card className="space-y-4">
                <h3 className="text-sm font-semibold text-white font-display">Format & Weightage Split</h3>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-3">
                    <p className="text-slate-400">Numerical Problems</p>
                    <p className="mt-1 text-xl font-bold text-white">{analytics.numerical_vs_theoretical?.numerical ?? 0}</p>
                  </div>
                  <div className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-3">
                    <p className="text-slate-400">Theoretical / Conceptual</p>
                    <p className="mt-1 text-xl font-bold text-white">{analytics.numerical_vs_theoretical?.theoretical ?? 0}</p>
                  </div>
                  <div className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-3">
                    <p className="text-slate-400">Short Answers</p>
                    <p className="mt-1 text-xl font-bold text-white">{analytics.short_vs_long?.short ?? 0}</p>
                  </div>
                  <div className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-3">
                    <p className="text-slate-400">Long / Analytical Answers</p>
                    <p className="mt-1 text-xl font-bold text-white">{analytics.short_vs_long?.long ?? 0}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(analytics.question_type_distribution || []).map((qt: any) => (
                    <Badge key={qt.type} tone="slate">{qt.type}: {qt.count}</Badge>
                  ))}
                </div>
              </Card>
            </div>
          )}

          {/* TAB 7: SYLLABUS MAPPING */}
          {activeTab === 'syllabus' && analytics && (
            <Card className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white font-display">Syllabus Coverage & Uncovered Topics</h3>
                <Badge tone={analytics.has_provisional_taxonomy ? 'cyan' : 'emerald'}>
                  {analytics.has_provisional_taxonomy ? 'Provisional Taxonomy (No Official Syllabus)' : 'Official Syllabus Mapped'}
                </Badge>
              </div>
              <p className="text-xs text-slate-400">{analytics.taxonomy_disclaimer}</p>
              <div className="grid gap-4 sm:grid-cols-3 text-xs">
                <div className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-3">
                  <p className="text-slate-400">Matched Questions</p>
                  <p className="mt-1 text-lg font-semibold text-white">{analytics.matched_questions}</p>
                </div>
                <div className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-3">
                  <p className="text-slate-400">Unclassified Questions</p>
                  <p className="mt-1 text-lg font-semibold text-white">{analytics.unclassified_questions}</p>
                </div>
                <div className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-3">
                  <p className="text-slate-400">Topics Without PYQs</p>
                  <p className="mt-1 text-lg font-semibold text-white">{(analytics.uncovered_syllabus_topics || []).length}</p>
                </div>
              </div>
              {(analytics.uncovered_syllabus_topics || []).length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-slate-300">Syllabus topics with zero observed PYQs so far:</p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {analytics.uncovered_syllabus_topics.map((ut: any) => (
                      <div key={ut.topic_id} className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-2.5 text-xs">
                        <p className="font-medium text-white">{ut.topic_title}</p>
                        <p className="text-slate-400">{ut.unit_title} · {ut.learning_status}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          )}

          {/* TAB 8: SOURCE DOCUMENTS */}
          {activeTab === 'documents' && (
            <Card className="space-y-3">
              <h3 className="text-sm font-semibold text-white font-display">Source Question Papers ({docs.length})</h3>
              {docs.length === 0 ? (
                <p className="text-xs text-slate-400">No source documents uploaded for this subject yet.</p>
              ) : (
                <div className="grid gap-3 md:grid-cols-2">
                  {docs.map((d) => (
                    <div key={d.id} className="rounded-xl border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-3.5 text-xs space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-white truncate">{d.filename}</span>
                        <Badge tone={d.metadata_confirmed ? 'emerald' : 'amber'}>
                          {d.metadata_confirmed ? 'Confirmed' : 'Auto-Detected'}
                        </Badge>
                      </div>
                      <p className="text-slate-400">
                        {d.university || 'Institution unknown'} · {d.programme || 'Programme unknown'} · {d.department || 'Discipline unknown'} · Year: {d.exam_year ?? 'unknown'}
                      </p>
                      {!d.metadata_confirmed && (
                        <Button variant="secondary" onClick={() => void confirmDocMetadata(d)} className="text-[11px] py-1 px-2.5">
                          <CheckCircle2 className="h-3 w-3 text-[#35C98B]" /> Confirm Metadata
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}
        </>
      )}
    </div>
  );
};
