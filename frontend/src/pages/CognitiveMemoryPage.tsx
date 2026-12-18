import React, { useEffect, useState } from 'react';
import { Brain, Check, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Badge, Card, ErrorBanner, LoadingBlock, PageHeader, StatTile } from '../components/ui';

export const CognitiveMemoryPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      setData(await apiFetch('/api/research/cognitive-memory'));
    } catch (err: any) {
      setError(err?.message || 'Failed to load Cognitive Memory Engine.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const recordAttempt = async (topicId: number, isCorrect: boolean) => {
    const res = await apiFetch('/api/research/cognitive-memory/interact', {
      method: 'POST',
      body: JSON.stringify({ topic_id: topicId, is_correct: isCorrect, confidence_reported: isCorrect ? 4 : 2 }),
    });
    setFeedback(`${res.topic_title}: BKT mastery updated ${(res.prior_mastery * 100).toFixed(0)}% → ${(res.updated_mastery * 100).toFixed(0)}% (Next SM-2 revision in ${res.interval_days}d). ${res.mastery_note}`);
    await load();
  };

  if (loading) return <LoadingBlock label="Loading Cognitive Memory Engine (BKT + SM-2)..." />;
  if (!data) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Cognitive Memory & Knowledge Tracing Engine"
        subtitle="Bayesian Knowledge Tracing (BKT) state estimation paired with SM-2 adaptive retrieval-practice scheduling."
        badge="BKT + SM-2 Spaced Repetition"
      />
      {error && <ErrorBanner message={error} />}

      <div className="rounded-2xl border border-violet-500/25 bg-violet-500/5 p-3.5 text-xs text-violet-200">
        {data.methodology_note}
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
          {feedback}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-4">
        <StatTile label="Due Today" value={data.summary.due_today_count} accent="violet" icon={<Brain className="h-5 w-5" />} />
        <StatTile label="Overdue Revisions" value={data.summary.overdue_count} accent="amber" />
        <StatTile label="Weak Concepts" value={data.summary.weak_count} accent="cyan" />
        <StatTile label="Total Recall Checks" value={data.summary.total_interactions} accent="emerald" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-3">
          <h3 className="text-sm font-semibold text-white">Today&apos;s Retrieval Practice Queue</h3>
          {data.due_today.length === 0 ? (
            <p className="text-xs text-slate-400">No topics currently due for retrieval practice.</p>
          ) : (
            data.due_today.map((item: any) => (
              <div key={item.topic_id} className="rounded-xl border border-white/[0.06] bg-[var(--edv-bg-secondary)] p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-white truncate">{item.topic_title}</p>
                  <p className="text-xs text-slate-400">{item.subject} • Mastery {(item.mastery_prob * 100).toFixed(0)}% • Retention proxy {(item.retention_proxy * 100).toFixed(0)}%</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => void recordAttempt(item.topic_id, true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-300 hover:bg-emerald-500/20"
                  >
                    <Check className="h-3.5 w-3.5" /> Recalled
                  </button>
                  <button
                    onClick={() => void recordAttempt(item.topic_id, false)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs text-rose-300 hover:bg-rose-500/20"
                  >
                    <X className="h-3.5 w-3.5" /> Missed
                  </button>
                </div>
              </div>
            ))
          )}
        </Card>

        <Card className="space-y-3">
          <h3 className="text-sm font-semibold text-white">Uncertain & Weak Concepts</h3>
          {[...data.weak_concepts, ...data.uncertain_concepts].slice(0, 8).map((c: any) => (
            <div key={c.topic_id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-white truncate">{c.topic_title}</p>
                <p className="text-[11px] text-slate-400">{c.reason || `${c.attempts} attempt(s) recorded`}</p>
              </div>
              <Badge tone="amber">{(c.mastery_prob * 100).toFixed(0)}%</Badge>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
};
