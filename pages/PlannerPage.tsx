import React, { useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, RefreshCw, Sparkles, XCircle } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Badge, Button, Card, EmptyState, ErrorBanner, LoadingBlock, PageHeader } from '../components/ui';

export const PlannerPage: React.FC = () => {
  const [planData, setPlanData] = useState<any>(null);
  const [recovery, setRecovery] = useState<any>(null);
  const [horizonDays, setHorizonDays] = useState(7);
  const [dailyHours, setDailyHours] = useState(4.5);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [curr, rec] = await Promise.all([
        apiFetch('/api/planning/current'),
        apiFetch('/api/planning/recovery-check'),
      ]);
      setPlanData(curr);
      setRecovery(rec);
    } catch (err: any) {
      setError(err?.message || 'Failed to load study planner.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const generatePlan = async () => {
    setGenerating(true);
    setError('');
    try {
      await apiFetch('/api/planning/generate', {
        method: 'POST',
        body: JSON.stringify({ horizon_days: horizonDays, daily_hours: dailyHours }),
      });
      await load();
    } catch (err: any) {
      setError(err?.message || 'Plan generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const updateStatus = async (sessionId: number, status: string) => {
    await apiFetch(`/api/planning/sessions/${sessionId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await load();
  };

  const applyRecovery = async () => {
    if (!recovery?.proposed_changes?.length) return;
    await apiFetch('/api/planning/recovery-apply', {
      method: 'POST',
      body: JSON.stringify({
        missed_session_ids: recovery.proposed_changes.map((c: any) => c.missed_session_id),
      }),
    });
    await load();
  };

  if (loading) return <LoadingBlock label="Loading OR-Tools Study Planner..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Autonomous AI Study Planner"
        subtitle="Constraint-optimized timetable balancing exam dates, PYQ importance, prerequisites, assignments, and 15% recovery buffer."
        badge="OR-Tools CP-SAT Solver"
        actions={
          <div className="flex items-center gap-2 flex-wrap">
            <input
              type="number"
              min={1}
              max={14}
              value={horizonDays}
              onChange={(e) => setHorizonDays(Number(e.target.value))}
              className="w-20 rounded-xl border border-white/10 bg-[var(--edv-surface)] px-2.5 py-2 text-xs text-white"
              title="Horizon days"
            />
            <input
              type="number"
              step={0.5}
              min={1}
              max={10}
              value={dailyHours}
              onChange={(e) => setDailyHours(Number(e.target.value))}
              className="w-20 rounded-xl border border-white/10 bg-[var(--edv-surface)] px-2.5 py-2 text-xs text-white"
              title="Daily study hours"
            />
            <Button loading={generating} onClick={generatePlan}>
              <Sparkles className="h-4 w-4" /> Generate Adaptive Plan
            </Button>
          </div>
        }
      />

      {error && <ErrorBanner message={error} />}

      {/* Autonomous End-of-Day Review & Recovery Proposal */}
      {recovery && recovery.requires_user_approval && (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                <RefreshCw className="h-3.5 w-3.5" /> Autonomous Recovery Proposal (Approval Required)
              </p>
              <p className="mt-1 text-sm text-slate-200">{recovery.summary}</p>
            </div>
            <Button onClick={applyRecovery} className="shrink-0">Approve & Reschedule</Button>
          </div>
        </Card>
      )}

      {!planData?.plan ? (
        <EmptyState
          icon={<CalendarClock className="h-7 w-7" />}
          title="No Active Study Plan"
          description="Click 'Generate Adaptive Plan' above to schedule your syllabus topics and pending assignments without exceeding your daily hour budget."
        />
      ) : (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-3 border-b border-white/[0.07]">
            <div>
              <h2 className="text-base font-semibold text-white">{planData.plan.title}</h2>
              <p className="text-xs text-slate-400">{planData.plan.start_date} → {planData.plan.end_date}</p>
            </div>
            <Badge tone="violet">{planData.sessions.length} scheduled blocks</Badge>
          </div>

          <div className="space-y-2.5">
            {planData.sessions.map((s: any) => (
              <div key={s.id} className="rounded-xl border border-white/[0.06] bg-[var(--edv-bg-secondary)] p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge tone="slate">{s.scheduled_date} • {s.start_time}-{s.end_time}</Badge>
                    <Badge tone="cyan">{s.session_type}</Badge>
                    <Badge tone={s.status === 'completed' ? 'emerald' : s.status === 'missed' ? 'rose' : 'violet'}>{s.status}</Badge>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-white">{s.title}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{s.explanation}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => void updateStatus(s.id, 'completed')}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-300 hover:bg-emerald-500/20"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                  </button>
                  <button
                    onClick={() => void updateStatus(s.id, 'missed')}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs text-rose-300 hover:bg-rose-500/20"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Mark Missed
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};
