import React, { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  AlertTriangle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  FileBarChart2,
  GraduationCap,
  RefreshCw,
  Send,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { apiFetch } from '../lib/api';
import { FileDropzone, QueuedFileItem } from '../components/FileDropzone';
import { Badge, Button, Card, EmptyState, ErrorBanner, LoadingBlock, PageHeader, StatTile } from '../components/ui';

export const ExamPrepPage: React.FC = () => {
  const { profile } = useAuth();
  const { pushToast } = useToast();

  const [subjects, setSubjects] = useState<any[]>([]);
  const [subjectId, setSubjectId] = useState<number | null>(null);
  const [intel, setIntel] = useState<any>(null);
  const [notesList, setNotesList] = useState<any[]>([]);
  const [activeNote, setActiveNote] = useState<any>(null);

  // Batch upload metadata
  const [university, setUniversity] = useState(profile?.university || '');
  const [department, setDepartment] = useState(profile?.department || '');
  const [semester, setSemester] = useState(profile?.semester || 1);
  const [regulation, setRegulation] = useState(profile?.regulation || '');
  const [queued, setQueued] = useState<QueuedFileItem[]>([]);
  const [batchResults, setBatchResults] = useState<any[]>([]);
  const [uploading, setUploading] = useState(false);

  // Notes customization
  const [language, setLanguage] = useState<'english' | 'bengali' | 'bilingual'>('english');
  const [style, setStyle] = useState<'detailed' | 'short_revision' | 'formula_sheet'>('detailed');
  const [makautMode, setMakautMode] = useState(() => (profile?.university || '').toUpperCase().includes('MAKAUT'));
  const [generatingTopicId, setGeneratingTopicId] = useState<number | null>(null);
  const [regenSectionKey, setRegenSectionKey] = useState<string | null>(null);

  // Embedded Topic AI Tutor
  const [tutorPrompt, setTutorPrompt] = useState('');
  const [tutorReply, setTutorReply] = useState<any>(null);
  const [tutorLoading, setTutorLoading] = useState(false);

  // Adaptive Plan Duration
  const [planDuration, setPlanDuration] = useState<'today' | '3d' | '7d' | '15d' | '48h'>('7d');
  const [generatedPlan, setGeneratedPlan] = useState<any>(null);
  const [planLoading, setPlanLoading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadSubjectIntelligence = async (sid: number) => {
    const [iRes, nRes] = await Promise.all([
      apiFetch(`/api/exam-prep/intelligence/${sid}`),
      apiFetch(`/api/exam-prep/notes?subject_id=${sid}`),
    ]);
    setIntel(iRes);
    setNotesList(nRes);
    if (nRes.length > 0 && (!activeNote || activeNote.subject_id !== sid)) {
      setActiveNote(nRes[0]);
    } else if (nRes.length === 0) {
      setActiveNote(null);
    }
  };

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const subjs = await apiFetch('/api/academics/subjects');
        setSubjects(subjs);
        if (subjs.length > 0) {
          setSubjectId(subjs[0].id);
          await loadSubjectIntelligence(subjs[0].id);
        }
      } catch (err: any) {
        setError(err?.message || 'Failed to load AI Exam Prep Engine.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleBatchUpload = async () => {
    if (!subjectId || queued.length === 0) return;
    setUploading(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('subject_id', String(subjectId));
      fd.append('university', university);
      fd.append('department', department);
      fd.append('semester', String(semester));
      fd.append('regulation', regulation);
      fd.append(
        'exam_years_json',
        JSON.stringify(queued.map((q) => (q.year.trim() ? Number(q.year) : null))),
      );
      queued.forEach((q) => fd.append('files', q.file));

      const res = await apiFetch('/api/exam-prep/batch-upload', { method: 'POST', body: fd });
      setBatchResults(res.files || []);
      setQueued([]);
      await loadSubjectIntelligence(subjectId);
      pushToast(`Processed ${res.uploaded_count} question paper(s)`, 'success');
    } catch (err: any) {
      setError(err?.message || 'Batch upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleGenerateNotes = async (rec: any) => {
    if (!subjectId) return;
    setGeneratingTopicId(rec.topic_id);
    setError('');
    try {
      const note = await apiFetch('/api/exam-prep/notes/generate', {
        method: 'POST',
        body: JSON.stringify({
          subject_id: subjectId,
          topic_id: rec.topic_id,
          language,
          style,
          makaut_mode: makautMode,
          priority_tier: rec.priority_category,
        }),
      });
      setActiveNote(note);
      await loadSubjectIntelligence(subjectId);
      pushToast(`Generated 12-section exam notes for ${rec.topic_title}`, 'success');
    } catch (err: any) {
      setError(err?.message || 'Failed to generate notes.');
    } finally {
      setGeneratingTopicId(null);
    }
  };

  const handleRegenerateSection = async (sectionKey: string) => {
    if (!activeNote) return;
    setRegenSectionKey(sectionKey);
    try {
      const updated = await apiFetch(`/api/exam-prep/notes/${activeNote.id}/regenerate-section`, {
        method: 'POST',
        body: JSON.stringify({ section_key: sectionKey, language, style, makaut_mode: makautMode }),
      });
      setActiveNote(updated);
      pushToast('Regenerated section cleanly', 'success');
    } catch (err: any) {
      setError(err?.message || 'Section regeneration failed.');
    } finally {
      setRegenSectionKey(null);
    }
  };

  const askTopicTutor = async (promptText: string) => {
    if (!subjectId || !activeNote?.topic_id || !promptText.trim()) return;
    setTutorLoading(true);
    try {
      const res = await apiFetch('/api/exam-prep/topic-tutor', {
        method: 'POST',
        body: JSON.stringify({
          subject_id: subjectId,
          topic_id: activeNote.topic_id,
          prompt: promptText,
          language,
        }),
      });
      setTutorReply(res);
    } catch (err: any) {
      setError(err?.message || 'Topic tutor failed.');
    } finally {
      setTutorLoading(false);
    }
  };

  const generateDurationPlan = async () => {
    setPlanLoading(true);
    try {
      const res = await apiFetch('/api/exam-prep/adaptive-plan', {
        method: 'POST',
        body: JSON.stringify({ duration_mode: planDuration }),
      });
      setGeneratedPlan(res);
      pushToast(`Generated ${planDuration.toUpperCase()} adaptive study plan`, 'success');
    } catch (err: any) {
      setError(err?.message || 'Failed to generate study plan.');
    } finally {
      setPlanLoading(false);
    }
  };

  if (loading) return <LoadingBlock label="Initializing AI Exam Preparation Intelligence Engine..." />;

  const analytics = intel?.analytics;
  const recommendations = intel?.recommendations || [];
  const gaps = intel?.learning_gaps || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Exam Preparation & Notes Studio"
        subtitle="Batch-analyse multi-year question papers, detect syllabus gaps, prioritize topics with verifiable evidence, and generate customizable 12-section study notes."
        badge="PYQ · Gaps · 12-Section Notes · Adaptive Plan"
        actions={
          subjects.length > 0 && (
            <select
              value={subjectId ?? ''}
              onChange={(e) => {
                const sid = Number(e.target.value);
                setSubjectId(sid);
                void loadSubjectIntelligence(sid);
              }}
              className="rounded-xl border border-white/10 bg-[var(--edv-surface)] px-3.5 py-2 text-sm text-white"
              aria-label="Select Subject"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
              ))}
            </select>
          )
        }
      />

      {error && <ErrorBanner message={error} />}

      {subjects.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-7 w-7" />}
          title="Add a Subject First"
          description="Create your courses and syllabus units in Syllabus & Courses to begin batch PYQ analysis and structured notes generation."
        />
      ) : (
        <>
          {/* 1. Batch Upload Center */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-white">1. Batch Question Paper Upload (2–10 Years)</h2>
                <p className="text-xs text-slate-400">Specify academic context and drop PDFs, scanned PDFs, JPG/PNG, or TXT papers.</p>
              </div>
              <Badge tone="cyan">Corrupted files safely isolated</Badge>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <input value={university} onChange={(e) => setUniversity(e.target.value)} placeholder="University" className="rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-2 text-xs text-white" />
              <input value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="Branch / Dept" className="rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-2 text-xs text-white" />
              <input type="number" min={1} max={8} value={semester} onChange={(e) => setSemester(Number(e.target.value))} placeholder="Semester" className="rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-2 text-xs text-white" />
              <input value={regulation} onChange={(e) => setRegulation(e.target.value)} placeholder="Regulation (e.g. R21)" className="rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-2 text-xs text-white" />
            </div>

            <FileDropzone
              queued={queued}
              disabled={uploading}
              onAddFiles={(files) =>
                setQueued((prev) => [...prev, ...files.map((file) => ({ file, year: '' }))].slice(0, 10))
              }
              onRemove={(idx) => setQueued((prev) => prev.filter((_, i) => i !== idx))}
              onYearChange={(idx, yr) =>
                setQueued((prev) => prev.map((it, i) => (i === idx ? { ...it, year: yr } : it)))
              }
            />

            {queued.length > 0 && (
              <div className="flex justify-end">
                <Button loading={uploading} onClick={handleBatchUpload}>
                  <Wand2 className="h-4 w-4" /> Analyse {queued.length} Question Paper(s)
                </Button>
              </div>
            )}

            {batchResults.length > 0 && (
              <div className="grid gap-2 sm:grid-cols-3">
                {batchResults.map((r, i) => (
                  <div key={i} className={`rounded-xl border p-3 text-xs ${r.status === 'completed' ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100' : 'border-rose-500/30 bg-rose-500/10 text-rose-100'}`}>
                    <p className="font-semibold truncate">{r.filename}</p>
                    <p className="mt-0.5">{r.status === 'completed' ? `Extracted (${r.page_count}p${r.ocr_used ? ', OCR' : ''})` : r.error}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* 2. Multi-Year Analytics & Gap Metrics */}
          {analytics && (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatTile label="Papers Analysed" value={analytics.papers_analysed} hint={`Years: ${analytics.source_years.join(', ') || 'None'}`} icon={<FileBarChart2 className="h-5 w-5" />} accent="violet" />
                <StatTile label="Questions Extracted" value={analytics.total_questions} hint={`${analytics.unknown_marks_count || 0} with unknown marks`} accent="cyan" />
                <StatTile label="Learning Gaps" value={gaps.length} hint="High-PYQ but unprepared" icon={<AlertTriangle className="h-5 w-5" />} accent="amber" />
                <StatTile label="Generated Notes" value={notesList.length} hint={`Confidence: ${analytics.confidence_level}`} icon={<BookOpen className="h-5 w-5" />} accent="emerald" />
              </div>

              <div className="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-3.5 text-xs text-amber-200">
                {analytics.disclaimer}
              </div>

              {analytics.has_provisional_taxonomy && (
                <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3 text-xs text-cyan-100">
                  {analytics.taxonomy_disclaimer}
                </div>
              )}

              {gaps.length > 0 && (
                <Card className="border-amber-500/30 bg-amber-500/5 space-y-2">
                  <h3 className="text-sm font-semibold text-amber-200 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4" /> Personalized Learning Gap Analysis
                  </h3>
                  {gaps.map((g: any) => (
                    <p key={g.topic_id} className="text-xs text-slate-200">• {g.message}</p>
                  ))}
                </Card>
              )}

              {analytics.topic_rankings.length > 0 && (
                <Card>
                  <h3 className="text-sm font-semibold text-white mb-3">Historical Marks & Priority Score by Topic</h3>
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.topic_rankings.slice(0, 8)}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                        <XAxis dataKey="topic_title" tickFormatter={(v) => String(v).slice(0, 14)} stroke="#94a3b8" fontSize={11} />
                        <YAxis stroke="#94a3b8" fontSize={11} />
                        <Tooltip contentStyle={{ backgroundColor: 'var(--edv-surface)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12 }} />
                        <Bar dataKey="priority_score" name="Priority Score" fill="#8B5CF6" radius={[6, 6, 0, 0]} />
                        <Bar dataKey="marks_contribution" name="Observed Marks" fill="#22D3EE" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              )}
            </>
          )}

          {/* 3. Personalized Recommendations + GENERATE MY EXAM NOTES */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-3">
              <div>
                <h2 className="text-base font-semibold text-white">2. Personalized Topic Priority & Exam Notes Generator</h2>
                <p className="text-xs text-slate-400">Customize notes format before clicking &quot;GENERATE MY EXAM NOTES&quot; on any topic.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select value={language} onChange={(e) => setLanguage(e.target.value as any)} className="rounded-xl border border-white/10 bg-[var(--edv-input)] px-2.5 py-1.5 text-xs text-white">
                  <option value="english">English</option>
                  <option value="bengali">Bengali</option>
                  <option value="bilingual">Bilingual</option>
                </select>
                <select value={style} onChange={(e) => setStyle(e.target.value as any)} className="rounded-xl border border-white/10 bg-[var(--edv-input)] px-2.5 py-1.5 text-xs text-white">
                  <option value="detailed">Detailed Textbook</option>
                  <option value="short_revision">Short Revision</option>
                  <option value="formula_sheet">Formula Sheet</option>
                </select>
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--edv-border)] bg-white/[0.03] px-3 py-1.5 text-xs text-slate-200 cursor-pointer">
                  <input type="checkbox" checked={makautMode} onChange={(e) => setMakautMode(e.target.checked)} className="rounded" />
                  2M / 5M / 7M Exam Rubric
                </label>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {recommendations.map((rec: any) => (
                <div key={rec.topic_id} className="rounded-xl border border-white/[0.07] bg-[var(--edv-bg-secondary)] p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2 flex-wrap mb-1.5">
                      <Badge tone={rec.priority_category === 'High Priority' ? 'rose' : rec.priority_category === 'Medium Priority' ? 'amber' : 'slate'}>
                        {rec.priority_category}
                      </Badge>
                      <span className="text-xs font-mono text-violet-300">
                        {rec.frequency} Q(s) • {rec.total_observed_marks}M • Score {rec.priority_score}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-white">{rec.topic_title}</h3>
                    <p className="text-xs text-slate-400 mt-0.5">{rec.unit_title} • Depth: {rec.recommended_depth}</p>
                    <p className="text-xs text-slate-300 mt-1.5">{rec.why_recommended}</p>
                  </div>
                  <Button
                    loading={generatingTopicId === rec.topic_id}
                    onClick={() => void handleGenerateNotes(rec)}
                    className="w-full text-xs py-2"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> GENERATE MY EXAM NOTES
                  </Button>
                </div>
              ))}
            </div>
          </Card>

          {/* 4. 12-Section Exam Notes Studio + Topic AI Tutor */}
          {activeNote && (
            <div className="grid gap-6 lg:grid-cols-3">
              <Card className="lg:col-span-2 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge tone="violet">{activeNote.priority_tier}</Badge>
                      <Badge tone="cyan">{activeNote.language}</Badge>
                      <Badge tone={activeNote.llm_used ? 'emerald' : 'amber'}>
                        {activeNote.llm_used ? 'AI Synthesized' : 'Grounded Extractive Mode'}
                      </Badge>
                    </div>
                    <h2 className="mt-2 text-lg font-bold text-white">{activeNote.topic_title} — Exam Notes</h2>
                  </div>
                  {notesList.length > 1 && (
                    <select
                      value={activeNote.id}
                      onChange={(e) => {
                        const found = notesList.find((n) => n.id === Number(e.target.value));
                        if (found) setActiveNote(found);
                      }}
                      className="rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-1.5 text-xs text-white"
                    >
                      {notesList.map((n) => (
                        <option key={n.id} value={n.id}>{n.topic_title}</option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="space-y-3 max-h-[700px] overflow-y-auto pr-1">
                  {Object.entries(activeNote.section_labels || {}).map(([key, label]) => (
                    <div key={key} className="rounded-xl border border-white/[0.07] bg-[var(--edv-bg-secondary)] p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-cyan-300">{String(label)}</h3>
                        <button
                          onClick={() => void handleRegenerateSection(key)}
                          disabled={regenSectionKey === key}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/10"
                        >
                          <RefreshCw className={`h-3 w-3 ${regenSectionKey === key ? 'animate-spin' : ''}`} />
                          Regenerate
                        </button>
                      </div>
                      <div className="text-xs sm:text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                        {activeNote.sections?.[key] || 'Not generated.'}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              {/* Right Column: Embedded Topic AI Tutor + Adaptive Plan */}
              <div className="space-y-6">
                <Card className="space-y-3">
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <GraduationCap className="h-4 w-4 text-violet-400" /> Topic Interactive AI Tutor
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      'Explain in simple language',
                      'Write a 7-mark structured answer',
                      'Explain derivation step by step',
                      'Give me more numerical problems',
                      'Quick revision before exam',
                      'Test my preparation with 3 questions',
                    ].map((chip) => (
                      <button
                        key={chip}
                        onClick={() => {
                          setTutorPrompt(chip);
                          void askTopicTutor(chip);
                        }}
                        className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-slate-300 hover:bg-violet-500/15"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={tutorPrompt}
                      onChange={(e) => setTutorPrompt(e.target.value)}
                      placeholder="Ask about this topic..."
                      className="flex-1 rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-2 text-xs text-white"
                    />
                    <Button loading={tutorLoading} onClick={() => void askTopicTutor(tutorPrompt)} className="px-3 py-2">
                      <Send className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  {tutorReply && (
                    <div className="rounded-xl border border-white/[0.08] bg-[var(--edv-bg-secondary)] p-3 text-xs text-slate-200 whitespace-pre-wrap max-h-64 overflow-y-auto">
                      {tutorReply.answer}
                    </div>
                  )}
                </Card>

                <Card className="space-y-3">
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <CalendarClock className="h-4 w-4 text-cyan-400" /> Adaptive Exam Prep Plan
                  </h3>
                  <div className="flex gap-2">
                    <select value={planDuration} onChange={(e) => setPlanDuration(e.target.value as any)} className="flex-1 rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-2 text-xs text-white">
                      <option value="today">Today&apos;s Study Plan</option>
                      <option value="3d">3-Day Revision Plan</option>
                      <option value="7d">7-Day Preparation Plan</option>
                      <option value="15d">15-Day Preparation Plan</option>
                      <option value="48h">Emergency 48-Hour Plan</option>
                    </select>
                    <Button loading={planLoading} onClick={generateDurationPlan} className="text-xs">
                      Generate
                    </Button>
                  </div>
                  {generatedPlan && (
                    <div className="space-y-1.5 text-xs">
                      <p className="text-emerald-300 flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Created {generatedPlan.sessions_count} sessions ({generatedPlan.start_date} → {generatedPlan.end_date})
                      </p>
                      {generatedPlan.sessions.slice(0, 4).map((s: any) => (
                        <div key={s.id} className="rounded-lg bg-white/[0.03] px-2.5 py-1.5 text-slate-300">
                          {s.scheduled_date} {s.start_time}: {s.title}
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
