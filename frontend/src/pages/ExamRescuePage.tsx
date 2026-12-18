import React, { useEffect, useState } from 'react';
import { AlertTriangle, Flame, Moon, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Badge, Button, Card, EmptyState, ErrorBanner, LoadingBlock, PageHeader } from '../components/ui';

export const ExamRescuePage: React.FC = () => {
  const [subjects, setSubjects] = useState<any[]>([]);
  const [subjectId, setSubjectId] = useState<number | null>(null);
  const [availableHours, setAvailableHours] = useState(16);
  const [sleepHours, setSleepHours] = useState(6.5);
  const [strategy, setStrategy] = useState<'balanced' | 'high_priority' | 'recovery'>('balanced');
  const [plan, setPlan] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const s = await apiFetch('/api/academics/subjects');
        setSubjects(s);
        if (s.length > 0) setSubjectId(s[0].id);
      } catch (err: any) {
        setError(err?.message || 'Failed to load subjects.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const generateRescue = async () => {
    if (!subjectId) return;
    setRunning(true);
    setError('');
    try {
      const examDt = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
      const res = await apiFetch('/api/planning/exam-rescue', {
        method: 'POST',
        body: JSON.stringify({
          subject_id: subjectId,
          exam_datetime: examDt,
          available_hours: availableHours,
          sleep_hours_per_night: sleepHours,
          strategy,
        }),
      });
      setPlan(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to generate rescue strategy.');
    } finally {
      setRunning(false);
    }
  };

  if (loading) return <LoadingBlock label="Loading 48-Hour Exam Rescue Engine..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="2-Night / 48-Hour Exam Rescue Engine"
        subtitle="Emergency academic triage using P1/P2/P3 PYQ prioritization, sleep protection, and explicit topic exclusion reasoning."
        badge="Emergency Preparation"
      />

      {error && <ErrorBanner message={error} />}

      {subjects.length === 0 ? (
        <EmptyState
          icon={<Flame className="h-7 w-7" />}
          title="No Subjects Available"
          description="Add a subject and syllabus topics in Syllabus Intelligence before launching Exam Rescue Mode."
        />
      ) : (
        <>
          <Card>
            <div className="grid gap-4 sm:grid-cols-5 items-end">
              <div className="sm:col-span-2">
                <label className="block text-xs text-slate-400 mb-1">Target Subject</label>
                <select
                  value={subjectId ?? ''}
                  onChange={(e) => setSubjectId(Number(e.target.value))}
                  className="w-full rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-2 text-sm text-white"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.code} — {s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Available Hours (48h)</label>
                <input
                  type="number"
                  min={4}
                  max={34}
                  value={availableHours}
                  onChange={(e) => setAvailableHours(Number(e.target.value))}
                  className="w-full rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Strategy</label>
                <select
                  value={strategy}
                  onChange={(e) => setStrategy(e.target.value as any)}
                  className="w-full rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-2 text-sm text-white"
                >
                  <option value="balanced">Balanced Preparation</option>
                  <option value="high_priority">High-Priority Only</option>
                  <option value="recovery">Recovery (Behind)</option>
                </select>
              </div>
              <Button loading={running} onClick={generateRescue}>
                <Flame className="h-4 w-4" /> Generate Rescue Plan
              </Button>
            </div>
          </Card>

          {plan && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200 space-y-1.5">
                <p className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 text-amber-300" /> {plan.feasibility_warning}
                </p>
                <p className="flex items-center gap-1.5 text-slate-200">
                  <Moon className="h-3.5 w-3.5 text-cyan-300" /> {plan.sleep_recommendation}
                </p>
                <p className="text-amber-200/80">{plan.disclaimer}</p>
              </div>

              {/* P1 / P2 / P3 Tiers */}
              <div className="grid gap-4 md:grid-cols-3">
                {(['P1', 'P2', 'P3'] as const).map((tier) => (
                  <Card key={tier}>
                    <div className="flex items-center justify-between mb-3">
                      <Badge tone={tier === 'P1' ? 'rose' : tier === 'P2' ? 'amber' : 'slate'}>{tier} Priority</Badge>
                      <span className="text-xs text-slate-400">{plan.tiers[tier].length} topics</span>
                    </div>
                    <div className="space-y-2">
                      {plan.tiers[tier].map((t: any) => (
                        <div key={t.id} className="rounded-lg bg-white/[0.03] px-3 py-2 text-xs text-slate-200 flex justify-between gap-2">
                          <span className="truncate">{t.title}</span>
                          <span className="font-mono text-violet-300 shrink-0">{t.pyq_score.toFixed(0)}</span>
                        </div>
                      ))}
                      {plan.tiers[tier].length === 0 && <p className="text-xs text-slate-500">None in this tier</p>}
                    </div>
                  </Card>
                ))}
              </div>

              {/* Night 1, Day 2, Night 2 Schedules */}
              <div className="grid gap-5 lg:grid-cols-3">
                {[
                  { key: 'night_1', title: 'Night 1 Schedule' },
                  { key: 'day_2', title: 'Day 2 Schedule' },
                  { key: 'night_2', title: 'Night 2 Final Recall' },
                ].map((phase) => {
                  const sec = plan.schedules[phase.key];
                  return (
                    <Card key={phase.key}>
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="text-sm font-semibold text-white">{phase.title}</h3>
                        <Badge tone="cyan">{sec.hours}h budget</Badge>
                      </div>
                      <div className="space-y-2.5">
                        {sec.blocks.map((b: any, i: number) => (
                          <div key={i} className="rounded-xl border border-white/[0.06] bg-[var(--edv-bg-secondary)] p-3">
                            <div className="flex items-center justify-between gap-2">
                              <Badge tone={b.priority_tier === 'P1' ? 'rose' : 'amber'}>{b.priority_tier}</Badge>
                              <span className="text-xs font-mono text-slate-400">{b.duration_minutes}m</span>
                            </div>
                            <p className="mt-1.5 text-sm font-medium text-white">{b.topic_title}</p>
                            <p className="text-xs text-slate-400 mt-0.5">{b.activity}</p>
                          </div>
                        ))}
                      </div>
                    </Card>
                  );
                })}
              </div>

              {/* Excluded Topics & Formula Checklist */}
              <div className="grid gap-6 lg:grid-cols-2">
                <Card>
                  <h3 className="text-sm font-semibold text-white mb-3">Intentionally Excluded Topics ({plan.excluded_topics.length})</h3>
                  {plan.excluded_topics.length === 0 ? (
                    <p className="text-xs text-slate-400">No topics excluded under this strategy.</p>
                  ) : (
                    <div className="space-y-2">
                      {plan.excluded_topics.map((ex: any) => (
                        <div key={ex.id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3">
                          <p className="text-xs font-medium text-slate-200">{ex.title}</p>
                          <p className="text-[11px] text-slate-400 mt-0.5">{ex.reason}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
                <Card>
                  <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-emerald-400" /> Formula & Concept Verification Checklist
                  </h3>
                  <ul className="space-y-2 text-xs text-slate-300">
                    {plan.formula_revision_checklist.map((item: string, idx: number) => (
                      <li key={idx} className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                        {item}
                      </li>
                    ))}
                  </ul>
                </Card>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
