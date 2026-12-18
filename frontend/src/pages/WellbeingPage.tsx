import React, { useEffect, useState } from 'react';
import { Line, LineChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { HeartPulse, ShieldAlert, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Badge, Button, Card, ErrorBanner, LoadingBlock, PageHeader } from '../components/ui';

export const WellbeingPage: React.FC = () => {
  const [radar, setRadar] = useState<any>(null);
  const [stress, setStress] = useState(3);
  const [satisfaction, setSatisfaction] = useState(4);
  const [sleep, setSleep] = useState(7.0);
  const [breaks, setBreaks] = useState('regular');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      setRadar(await apiFetch('/api/wellbeing/radar'));
    } catch (err: any) {
      setError(err?.message || 'Failed to load Academic Pressure Radar.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const submitSurvey = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiFetch('/api/wellbeing/survey', {
        method: 'POST',
        body: JSON.stringify({
          stress_level: stress,
          workload_satisfaction: satisfaction,
          sleep_hours: sleep,
          break_frequency: breaks,
        }),
      });
      await load();
    } catch (err: any) {
      setError(err?.message || 'Could not submit survey.');
    }
  };

  const deleteAll = async () => {
    await apiFetch('/api/wellbeing/records', { method: 'DELETE' });
    await load();
  };

  if (loading) return <LoadingBlock label="Loading Academic Pressure Radar..." />;
  if (!radar) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Academic Pressure Radar"
        subtitle="Transparent, non-clinical workload balance indicators from optional check-ins, assignment density, and study schedule adherence."
        badge={`${radar.workload_band} (${radar.workload_index}/100)`}
        actions={
          <Button variant="danger" onClick={deleteAll}>
            <Trash2 className="h-4 w-4" /> Delete My Check-Ins
          </Button>
        }
      />

      {error && <ErrorBanner message={error} />}

      <div className="rounded-2xl border border-cyan-500/25 bg-cyan-500/5 p-4 text-xs text-cyan-100 flex items-start gap-2.5">
        <ShieldAlert className="h-4 w-4 text-cyan-300 shrink-0 mt-0.5" />
        <span>{radar.non_clinical_disclaimer}</span>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
            <HeartPulse className="h-4 w-4 text-rose-400" /> Optional Workload Check-In
          </h3>
          <form onSubmit={submitSurvey} className="space-y-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Academic Pressure (1=Calm, 5=Very High)</label>
              <input type="range" min={1} max={5} value={stress} onChange={(e) => setStress(Number(e.target.value))} className="w-full accent-violet-500" />
              <span className="text-xs text-violet-300 font-mono">Level {stress}/5</span>
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Workload Satisfaction (1–5)</label>
              <input type="range" min={1} max={5} value={satisfaction} onChange={(e) => setSatisfaction(Number(e.target.value))} className="w-full accent-cyan-400" />
              <span className="text-xs text-cyan-300 font-mono">Level {satisfaction}/5</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Sleep (hours)</label>
                <input type="number" step={0.5} min={3} max={12} value={sleep} onChange={(e) => setSleep(Number(e.target.value))} className="w-full rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Breaks</label>
                <select value={breaks} onChange={(e) => setBreaks(e.target.value)} className="w-full rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-2 text-sm text-white">
                  <option value="none">None</option>
                  <option value="minimal">Minimal</option>
                  <option value="regular">Regular</option>
                  <option value="frequent">Frequent</option>
                </select>
              </div>
            </div>
            <Button type="submit" className="w-full">Save Check-In</Button>
          </form>
        </Card>

        <Card className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Self-Reported Pressure & Sleep Trend</h3>
            <Badge tone="violet">{radar.indicators.survey_entries_count} check-in(s)</Badge>
          </div>
          {radar.recent_entries.length > 0 ? (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={radar.recent_entries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="recorded_at" tickFormatter={(v) => String(v).slice(5, 10)} stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: 'var(--edv-surface)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12 }} />
                  <Line type="monotone" dataKey="stress_level" name="Pressure (1-5)" stroke="#F43F5E" strokeWidth={2} />
                  <Line type="monotone" dataKey="sleep_hours" name="Sleep (hrs)" stroke="#22D3EE" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-slate-400 py-8">Submit an optional check-in on the left to visualize trends.</p>
          )}
          <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
            {radar.suggestions.map((s: string, i: number) => (
              <p key={i} className="text-xs text-slate-300">• {s}</p>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
};
