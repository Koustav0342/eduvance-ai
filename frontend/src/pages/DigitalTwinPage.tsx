import React, { useEffect, useState } from 'react';
import { GitBranch, Play, ShieldAlert } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Badge, Button, Card, ErrorBanner, PageHeader } from '../components/ui';

export const DigitalTwinPage: React.FC = () => {
  const [dailyHours, setDailyHours] = useState(5.5);
  const [horizonDays, setHorizonDays] = useState(14);
  const [missedDays, setMissedDays] = useState(0);
  const [strategy, setStrategy] = useState<'balanced' | 'pyq_first' | 'hard_first' | 'assignment_first'>('pyq_first');
  const [reviseTwice, setReviseTwice] = useState(false);
  const [sim, setSim] = useState<any>(null);
  const [causal, setCausal] = useState<any>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  const runSimulation = async () => {
    setRunning(true);
    setError('');
    try {
      const [sRes, cRes] = await Promise.all([
        apiFetch('/api/research/digital-twin/simulate', {
          method: 'POST',
          body: JSON.stringify({
            daily_study_hours: dailyHours,
            horizon_days: horizonDays,
            missed_days: missedDays,
            strategy,
            revise_twice: reviseTwice,
          }),
        }),
        apiFetch('/api/research/causal-lab'),
      ]);
      setSim(sRes);
      setCausal(cRes);
    } catch (err: any) {
      setError(err?.message || 'Digital Twin simulation failed.');
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    void runSimulation();
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Counterfactual Academic Digital Twin & Causal Lab"
        subtitle="Test 'what-if' schedule interventions on your real syllabus, deadlines, and topic hours before committing."
        badge="Simulation ≠ Observed Outcome"
      />
      {error && <ErrorBanner message={error} />}

      <Card>
        <div className="grid gap-4 sm:grid-cols-5 items-end">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Daily Study Hours</label>
            <input type="number" step={0.5} min={1} max={12} value={dailyHours} onChange={(e) => setDailyHours(Number(e.target.value))} className="w-full rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Horizon (days)</label>
            <input type="number" min={3} max={45} value={horizonDays} onChange={(e) => setHorizonDays(Number(e.target.value))} className="w-full rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Simulated Missed Days</label>
            <input type="number" min={0} max={14} value={missedDays} onChange={(e) => setMissedDays(Number(e.target.value))} className="w-full rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Topic Ordering Strategy</label>
            <select value={strategy} onChange={(e) => setStrategy(e.target.value as any)} className="w-full rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-2 text-sm text-white">
              <option value="balanced">Balanced</option>
              <option value="pyq_first">PYQ-Heavy First</option>
              <option value="hard_first">Difficult Topics First</option>
              <option value="assignment_first">Assignments First</option>
            </select>
          </div>
          <Button loading={running} onClick={runSimulation}>
            <Play className="h-4 w-4" /> Run Counterfactual
          </Button>
        </div>
        <label className="mt-3 inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
          <input type="checkbox" checked={reviseTwice} onChange={(e) => setReviseTwice(e.target.checked)} className="rounded border-white/20 bg-[var(--edv-input)]" />
          Simulate revising every topic twice (1.35× time multiplier)
        </label>
      </Card>

      {sim && (
        <>
          <div className="rounded-2xl border border-cyan-500/25 bg-cyan-500/5 p-3.5 text-xs text-cyan-100 flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-cyan-300 shrink-0" />
            <span>{sim.disclaimer}</span>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {[
              { title: 'Baseline Profile Schedule', data: sim.baseline, tone: 'slate' as const },
              { title: 'Simulated Counterfactual Scenario', data: sim.counterfactual, tone: 'violet' as const },
            ].map((panel) => (
              <Card key={panel.title} className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold text-white flex items-center gap-2">
                    <GitBranch className="h-4 w-4 text-violet-400" /> {panel.title}
                  </h3>
                  <Badge tone={panel.data.feasible ? 'emerald' : 'rose'}>
                    {panel.data.feasible ? 'Feasible' : 'Conflict / Overload'}
                  </Badge>
                </div>
                <p className="text-3xl font-bold text-white">{panel.data.projected_syllabus_completion_pct}%</p>
                <p className="text-xs text-slate-400">
                  Uncertainty interval: {panel.data.uncertainty_band_pct[0]}% – {panel.data.uncertainty_band_pct[1]}% • Usable capacity: {panel.data.usable_capacity_hours}h
                </p>
                <p className="text-xs text-slate-300">
                  Topics covered: {panel.data.topics_covered_count} • Remaining unfinished: {panel.data.topics_unfinished_count} • Overload risk: {panel.data.overload_risk}
                </p>
                {panel.data.conflicts.length > 0 && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-200 space-y-1">
                    {panel.data.conflicts.map((c: string, i: number) => <p key={i}>• {c}</p>)}
                  </div>
                )}
              </Card>
            ))}
          </div>
        </>
      )}

      {causal && (
        <Card className="space-y-3">
          <h3 className="text-sm font-semibold text-white">Academic Causal Lab — Intervention Comparison</h3>
          <div className="grid gap-3 sm:grid-cols-5">
            {causal.interventions.map((iv: any) => (
              <div key={iv.intervention} className="rounded-xl border border-white/[0.06] bg-[var(--edv-bg-secondary)] p-3 text-xs">
                <p className="font-mono text-violet-300 truncate">{iv.intervention}</p>
                <p className="mt-1.5 text-lg font-bold text-white">{iv.projected_completion_pct}%</p>
                <p className="text-[11px] text-slate-400">{iv.feasible ? 'Feasible' : 'Conflict'} • {iv.overload_risk}</p>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};
