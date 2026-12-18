import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, CheckSquare, Plus, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Badge, Button, Card, EmptyState, ErrorBanner, LoadingBlock, PageHeader } from '../components/ui';

export const AssignmentsPage: React.FC = () => {
  const [data, setData] = useState<any>({ conflicts: [], assignments: [] });
  const [subjects, setSubjects] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [subjectId, setSubjectId] = useState<string>('');
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 16));
  const [hours, setHours] = useState(3);
  const [priority, setPriority] = useState('high');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [aRes, sRes] = await Promise.all([
        apiFetch('/api/academics/assignments'),
        apiFetch('/api/academics/subjects'),
      ]);
      setData(aRes);
      setSubjects(sRes);
    } catch (err: any) {
      setError(err?.message || 'Failed to load assignments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const createAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/academics/assignments', {
      method: 'POST',
      body: JSON.stringify({
        title,
        subject_id: subjectId ? Number(subjectId) : null,
        due_date: new Date(dueDate).toISOString(),
        estimated_hours: hours,
        priority,
      }),
    });
    setTitle('');
    await load();
  };

  const toggleSubtask = async (a: any, idx: number) => {
    const updated = a.subtasks.map((st: any, i: number) => (i === idx ? { ...st, done: !st.done } : st));
    await apiFetch(`/api/academics/assignments/${a.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ subtasks: updated }),
    });
    await load();
  };

  if (loading) return <LoadingBlock label="Loading assignments & deadline conflicts..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assignments & Deadline Manager"
        subtitle="Track labs and coursework, auto-decompose large deliverables, detect deadline clusters, and feed effort into the AI Study Planner."
      />
      {error && <ErrorBanner message={error} />}

      {data.conflicts.length > 0 && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-1 text-xs text-amber-200">
          {data.conflicts.map((c: string, i: number) => (
            <p key={i} className="flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-amber-300 shrink-0" /> {c}</p>
          ))}
        </div>
      )}

      <Card>
        <form onSubmit={createAssignment} className="grid gap-3 sm:grid-cols-5 items-end">
          <div className="sm:col-span-2">
            <label className="block text-xs text-slate-400 mb-1">Assignment / Lab Title</label>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. DSP FFT Lab Record" className="w-full rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Subject</label>
            <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="w-full rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-2 text-sm text-white">
              <option value="">General</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.code}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Due Date</label>
            <input type="datetime-local" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full rounded-xl border border-white/10 bg-[var(--edv-input)] px-2.5 py-2 text-xs text-white" />
          </div>
          <div className="flex gap-2">
            <select value={priority} onChange={(e) => setPriority(e.target.value)} className="rounded-xl border border-white/10 bg-[var(--edv-input)] px-2.5 py-2 text-xs text-white">
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
            <Button type="submit"><Plus className="h-4 w-4" /></Button>
          </div>
        </form>
      </Card>

      {data.assignments.length === 0 ? (
        <EmptyState icon={<CheckSquare className="h-7 w-7" />} title="No Assignments Tracked" description="Create an assignment above to schedule effort blocks and detect deadline conflicts." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.assignments.map((a: any) => (
            <Card key={a.id} className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {a.subject_code && <Badge tone="violet">{a.subject_code}</Badge>}
                    <Badge tone={a.priority === 'critical' ? 'rose' : a.priority === 'high' ? 'amber' : 'slate'}>{a.priority}</Badge>
                    <Badge tone={a.status === 'completed' ? 'emerald' : 'cyan'}>{a.status}</Badge>
                  </div>
                  <h3 className="mt-2 text-base font-semibold text-white">{a.title}</h3>
                  <p className="text-xs text-slate-400">Due {new Date(a.due_date).toLocaleString()} • Est. {a.estimated_hours}h</p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={async () => {
                      await apiFetch(`/api/academics/assignments/${a.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ status: a.status === 'completed' ? 'pending' : 'completed' }),
                      });
                      await load();
                    }}
                    className="rounded-lg p-1.5 text-emerald-400 hover:bg-emerald-500/10"
                    title="Toggle complete"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={async () => {
                      await apiFetch(`/api/academics/assignments/${a.id}`, { method: 'DELETE' });
                      await load();
                    }}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-300"
                    title="Delete assignment"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              {a.subtasks.length > 0 && (
                <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
                  {a.subtasks.map((st: any, idx: number) => (
                    <label key={idx} className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                      <input type="checkbox" checked={st.done} onChange={() => void toggleSubtask(a, idx)} className="rounded border-white/20 bg-[var(--edv-input)]" />
                      <span className={st.done ? 'line-through text-slate-500' : ''}>{st.title}</span>
                    </label>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
