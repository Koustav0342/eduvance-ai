import React, { useEffect, useState } from 'react';
import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts';
import { FlaskConical, Play } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Badge, Button, Card, ErrorBanner, LoadingBlock, PageHeader } from '../components/ui';

export const MlLabPage: React.FC = () => {
  const [models, setModels] = useState<Record<string, any>>({});
  const [clustering, setClustering] = useState<any>(null);
  const [experiments, setExperiments] = useState<any[]>([]);
  const [expType, setExpType] = useState('experiment_b_pyq_ranking');
  const [sampleSize, setSampleSize] = useState(120);
  const [running, setRunning] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [m, c, e] = await Promise.all([
        apiFetch('/api/research/ml-models'),
        apiFetch('/api/research/ml-clustering'),
        apiFetch('/api/research/experiments'),
      ]);
      setModels(m);
      setClustering(c);
      setExperiments(e);
    } catch (err: any) {
      setError(err?.message || 'Failed to load ML & Experiment Studio.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const runExperiment = async () => {
    setRunning(true);
    setError('');
    try {
      await apiFetch('/api/research/experiments/run', {
        method: 'POST',
        body: JSON.stringify({ experiment_type: expType, sample_size: sampleSize }),
      });
      await load();
    } catch (err: any) {
      setError(err?.message || 'Experiment failed.');
    } finally {
      setRunning(false);
    }
  };

  if (loading) return <LoadingBlock label="Loading Scikit-learn ML Lab & Experiment Studio..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="ML Research Lab & Experiment Studio"
        subtitle="Inspect registered ML models, run KMeans+PCA clustering on your real session logs, and execute reproducible baseline-vs-model benchmarks."
        badge="Scikit-learn • Reproducible Benchmarks"
      />
      {error && <ErrorBanner message={error} />}

      {/* Model Registry */}
      <div className="grid gap-4 md:grid-cols-2">
        {Object.entries(models).map(([key, m]) => (
          <Card key={key} className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">{m.name}</h3>
              <Badge tone="cyan">v{m.version}</Badge>
            </div>
            <p className="text-xs text-violet-300 font-mono">{m.algorithm}</p>
            <p className="text-xs text-slate-400">Features: {m.features.join(', ')}</p>
            <p className="text-[11px] text-amber-200/80">Limitations: {m.limitations}</p>
          </Card>
        ))}
      </div>

      {/* Study Pattern Clustering */}
      {clustering && (
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-white">Study Pattern Clustering (K-Means + PCA on Your Real Sessions)</h3>
            <Badge tone={clustering.status === 'ok' ? 'emerald' : 'amber'}>N = {clustering.sample_size}</Badge>
          </div>
          {clustering.status !== 'ok' ? (
            <p className="text-xs text-slate-400">{clustering.message}</p>
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis type="number" dataKey="x" name="PCA-1" stroke="#94a3b8" fontSize={11} />
                  <YAxis type="number" dataKey="y" name="PCA-2" stroke="#94a3b8" fontSize={11} />
                  <Tooltip cursor={{ strokeDasharray: '3 3' }} contentStyle={{ backgroundColor: 'var(--edv-surface)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12 }} />
                  <Scatter name="Sessions" data={clustering.pca_points} fill="#8B5CF6" />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      )}

      {/* Reproducible Experiment Studio */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-white flex items-center gap-2">
              <FlaskConical className="h-4 w-4 text-cyan-400" /> Reproducible Experiment Runner
            </h3>
            <p className="text-xs text-slate-400">Computes live Scikit-learn evaluation metrics on clearly labelled synthetic benchmark splits (seed=42).</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select value={expType} onChange={(e) => setExpType(e.target.value)} className="rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-2 text-xs text-white">
              <option value="experiment_a_planner">Exp A: Static vs Adaptive Constraint Planner</option>
              <option value="experiment_b_pyq_ranking">Exp B: Simple Freq vs Weighted PYQ Ranking</option>
              <option value="experiment_f_knowledge_tracing">Exp F: Rule-Based vs Logistic/BKT Estimator</option>
              <option value="experiment_g_duration">Exp G: Mean vs Ridge/RF Duration Estimator</option>
            </select>
            <input type="number" min={40} max={500} value={sampleSize} onChange={(e) => setSampleSize(Number(e.target.value))} className="w-20 rounded-xl border border-white/10 bg-[var(--edv-input)] px-2.5 py-2 text-xs text-white" />
            <Button loading={running} onClick={runExperiment}>
              <Play className="h-4 w-4" /> Run Experiment
            </Button>
          </div>
        </div>

        <div className="space-y-3">
          {experiments.map((ex) => (
            <div key={ex.id} className="rounded-xl border border-white/[0.07] bg-[var(--edv-bg-secondary)] p-4 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-white">{ex.name}</span>
                <div className="flex gap-2">
                  <Badge tone="amber">{ex.is_synthetic ? 'Synthetic Benchmark' : 'Observed Dataset'}</Badge>
                  <Badge tone="slate">N={ex.sample_size}</Badge>
                </div>
              </div>
              <p className="text-slate-400">{ex.dataset_description}</p>
              <div className="grid gap-3 sm:grid-cols-2 pt-1">
                <div className="rounded-lg bg-white/[0.03] p-2.5 font-mono text-slate-300">
                  Baseline: {JSON.stringify(ex.baseline_metrics)}
                </div>
                <div className="rounded-lg bg-violet-500/10 border border-violet-500/20 p-2.5 font-mono text-violet-200">
                  Model: {JSON.stringify(ex.model_metrics)}
                </div>
              </div>
              <p className="text-[11px] text-slate-500">Limitations: {ex.limitations}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
