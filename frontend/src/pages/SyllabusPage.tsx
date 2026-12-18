import React, { useEffect, useState } from 'react';
import { BookOpen, Plus, Trash2, Upload } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Badge, Button, Card, EmptyState, ErrorBanner, LoadingBlock, PageHeader } from '../components/ui';

const TOPIC_STATUSES = ['not_started', 'learning', 'needs_revision', 'completed', 'mastered'];

export const SyllabusPage: React.FC = () => {
  const [subjects, setSubjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newExamDate, setNewExamDate] = useState('');
  const [unitForms, setUnitForms] = useState<Record<number, string>>({});
  const [topicForms, setTopicForms] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setSubjects(await apiFetch('/api/academics/subjects'));
    } catch (err: any) {
      setError(err?.message || 'Failed to load courses and syllabus.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const addSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode.trim() || !newName.trim()) return;
    setBusy(true);
    try {
      await apiFetch('/api/academics/subjects', {
        method: 'POST',
        body: JSON.stringify({ code: newCode, name: newName, exam_date: newExamDate || null }),
      });
      setNewCode('');
      setNewName('');
      setNewExamDate('');
      await load();
    } catch (err: any) {
      setError(err?.message);
    } finally {
      setBusy(false);
    }
  };

  const addUnit = async (subjectId: number, nextNum: number) => {
    const title = (unitForms[subjectId] || '').trim();
    if (!title) return;
    await apiFetch(`/api/academics/subjects/${subjectId}/units`, {
      method: 'POST',
      body: JSON.stringify({ unit_number: nextNum, title }),
    });
    setUnitForms({ ...unitForms, [subjectId]: '' });
    await load();
  };

  const addTopic = async (unitId: number) => {
    const title = (topicForms[unitId] || '').trim();
    if (!title) return;
    await apiFetch(`/api/academics/units/${unitId}/topics`, {
      method: 'POST',
      body: JSON.stringify({ title, difficulty: 3, estimated_hours: 2.0 }),
    });
    setTopicForms({ ...topicForms, [unitId]: '' });
    await load();
  };

  const updateTopicStatus = async (topicId: number, learning_status: string) => {
    await apiFetch(`/api/academics/topics/${topicId}`, {
      method: 'PATCH',
      body: JSON.stringify({ learning_status }),
    });
    await load();
  };

  const uploadSyllabusPdf = async (subjectId: number, file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    await apiFetch(`/api/academics/subjects/${subjectId}/syllabus-upload`, { method: 'POST', body: fd });
    await load();
  };

  if (loading) return <LoadingBlock label="Loading syllabus hierarchy..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Learning & Syllabus Manager"
        subtitle="Organize courses, units, topics, mastery status, and import syllabus PDFs across any institution or discipline."
        badge="Course · Unit · Topic Hierarchy"
      />

      {error && <ErrorBanner message={error} />}

      <Card>
        <form onSubmit={addSubject} className="grid gap-3 sm:grid-cols-4 items-end">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Course Code</label>
            <input value={newCode} onChange={(e) => setNewCode(e.target.value)} placeholder="e.g. CS201, ECON101" required className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-slate-400 mb-1">Course / Subject Title</label>
            <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Algorithms, Macroeconomics, Constitutional Law" required className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
          </div>
          <div className="flex gap-2">
            <input type="date" value={newExamDate} onChange={(e) => setNewExamDate(e.target.value)} className="flex-1 rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-2.5 py-2 text-xs text-white" />
            <Button type="submit" loading={busy}><Plus className="h-4 w-4" /> Add</Button>
          </div>
        </form>
      </Card>

      {subjects.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-7 w-7" />}
          title="No Courses Added Yet"
          description="Create your first subject above and import an official syllabus PDF or add units and topics manually to activate PYQ mapping and study planning."
        />
      ) : (
        <div className="space-y-5">
          {subjects.map((subj) => (
            <Card key={subj.id} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--edv-border)] pb-3">
                <div>
                  <div className="flex items-center gap-2.5">
                    <Badge tone="violet">{subj.code}</Badge>
                    <h2 className="text-lg font-semibold text-white font-display">{subj.name}</h2>
                    <Badge tone="cyan">{subj.completion_pct}% done</Badge>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">Exam: {subj.exam_date || 'Not scheduled'} · {subj.credits} credits</p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-[#8B7CFF]/40">
                    <Upload className="h-3.5 w-3.5 text-[#56C7F2]" /> Import Syllabus PDF
                    <input
                      type="file"
                      accept=".pdf,.txt,.md"
                      className="hidden"
                      onChange={(e) => e.target.files?.[0] && void uploadSyllabusPdf(subj.id, e.target.files[0])}
                    />
                  </label>
                  <button
                    onClick={async () => {
                      await apiFetch(`/api/academics/subjects/${subj.id}`, { method: 'DELETE' });
                      await load();
                    }}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
                    title="Delete course"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {subj.units.map((u: any) => (
                  <div key={u.id} className="rounded-xl border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-4 space-y-2.5">
                    <p className="text-sm font-semibold text-[#A99EFF]">Unit {u.unit_number}: {u.title}</p>
                    <div className="space-y-1.5">
                      {u.topics.map((t: any) => (
                        <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/[0.02] px-3 py-2 border border-[var(--edv-border)]">
                          <div className="min-w-0">
                            <p className="text-sm text-slate-100">{t.title}</p>
                            <p className="text-[11px] text-slate-400 font-mono">
                              PYQ Priority: {t.pyq_importance_score.toFixed(1)} · Mastery: {(t.mastery_prob * 100).toFixed(0)}% · Est: {t.estimated_hours}h
                            </p>
                          </div>
                          <select
                            value={t.learning_status}
                            onChange={(e) => void updateTopicStatus(t.id, e.target.value)}
                            className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-2.5 py-1 text-xs text-slate-200"
                          >
                            {TOPIC_STATUSES.map((st) => (
                              <option key={st} value={st}>{st.replace('_', ' ')}</option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2 pt-1">
                      <input
                        value={topicForms[u.id] || ''}
                        onChange={(e) => setTopicForms({ ...topicForms, [u.id]: e.target.value })}
                        placeholder="Add topic title..."
                        className="flex-1 rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-1.5 text-xs text-white"
                      />
                      <Button variant="secondary" onClick={() => void addTopic(u.id)} className="px-3 py-1.5 text-xs">
                        + Topic
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  value={unitForms[subj.id] || ''}
                  onChange={(e) => setUnitForms({ ...unitForms, [subj.id]: e.target.value })}
                  placeholder="New unit / module title..."
                  className="flex-1 rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-1.5 text-xs text-white"
                />
                <Button variant="secondary" onClick={() => void addUnit(subj.id, subj.units.length + 1)} className="text-xs">
                  + Add Unit
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
