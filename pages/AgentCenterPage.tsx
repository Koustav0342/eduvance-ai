import React, { useEffect, useState } from 'react';
import { Bot, CheckCircle2, Cpu, Send, ShieldCheck, XCircle } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Badge, Button, Card, ErrorBanner, LoadingBlock, PageHeader } from '../components/ui';

export const AgentCenterPage: React.FC = () => {
  const [registry, setRegistry] = useState<any[]>([]);
  const [llmStatus, setLlmStatus] = useState<any>(null);
  const [executions, setExecutions] = useState<any[]>([]);
  const [prompt, setPrompt] = useState('Analyze my syllabus, PYQ priorities, and build a balanced recovery plan');
  const [running, setRunning] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [reg, llm, ex] = await Promise.all([
        apiFetch('/api/agents/registry'),
        apiFetch('/api/agents/llm-status'),
        apiFetch('/api/agents/executions'),
      ]);
      setRegistry(reg.agents || []);
      setLlmStatus(llm);
      setExecutions(ex);
    } catch (err: any) {
      setError(err?.message || 'Failed to load AI Agent Control Centre.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const runOrchestrator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    setRunning(true);
    setError('');
    try {
      await apiFetch('/api/agents/orchestrate', {
        method: 'POST',
        body: JSON.stringify({ request_text: prompt }),
      });
      await load();
    } catch (err: any) {
      setError(err?.message || 'Orchestration failed.');
    } finally {
      setRunning(false);
    }
  };

  const decideApproval = async (execId: number, approve: boolean) => {
    await apiFetch(`/api/agents/executions/${execId}/approve`, {
      method: 'POST',
      body: JSON.stringify({ approve }),
    });
    await load();
  };

  if (loading) return <LoadingBlock label="Connecting to 16-Agent Orchestrator..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Agent Control Centre"
        subtitle="Central orchestrator with intent routing, scoped context access, real tool calls, evidence validation, and human approval gates."
        badge={`${registry.length} Registered Agents`}
      />

      {error && <ErrorBanner message={error} />}

      {llmStatus && (
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs">
            <Cpu className="h-4 w-4 text-cyan-400" />
            <span className="font-semibold text-white">LLM Synthesis Layer:</span>
            <Badge tone={llmStatus.configured ? 'emerald' : 'amber'}>
              {llmStatus.configured ? `${llmStatus.provider} (${llmStatus.model})` : 'Deterministic Fallback Active'}
            </Badge>
          </div>
          <p className="text-xs text-slate-400">{llmStatus.message}</p>
        </Card>
      )}

      {/* Prompt Bar */}
      <Card>
        <form onSubmit={runOrchestrator} className="flex flex-col sm:flex-row gap-3">
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe an academic goal, exam rescue, missed session recovery, or research task..."
            className="flex-1 rounded-xl border border-white/10 bg-[var(--edv-input)] px-4 py-2.5 text-sm text-white"
          />
          <Button type="submit" loading={running}>
            <Send className="h-4 w-4" /> Execute Orchestrator
          </Button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          {[
            'I missed a session and need to recover my study schedule',
            'Analyze my PYQ topics and cognitive revision queue',
            'I have my exam in two days; generate a 2-night rescue strategy',
          ].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setPrompt(preset)}
              className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-slate-300 hover:bg-white/10"
            >
              {preset}
            </button>
          ))}
        </div>
      </Card>

      {/* Execution History */}
      <div className="space-y-4">
        <h2 className="text-base font-semibold text-white">Verified Execution Logs ({executions.length})</h2>
        {executions.length === 0 ? (
          <Card><p className="text-sm text-slate-400">No agent runs recorded yet. Submit a prompt above to execute real multi-agent coordination.</p></Card>
        ) : (
          executions.map((ex) => (
            <Card key={ex.id} className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] pb-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge tone="violet">Run #{ex.id}</Badge>
                    <Badge tone="cyan">{ex.intent}</Badge>
                    <Badge tone={ex.status === 'completed' ? 'emerald' : ex.status === 'awaiting_approval' ? 'amber' : 'slate'}>
                      {ex.status}
                    </Badge>
                    <span className="text-xs font-mono text-slate-400">{ex.execution_ms}ms</span>
                  </div>
                  <p className="mt-1.5 text-sm text-white">{ex.request_text}</p>
                </div>
                {ex.status === 'awaiting_approval' && (
                  <div className="flex items-center gap-2">
                    <Button onClick={() => void decideApproval(ex.id, true)} className="text-xs py-1.5 px-3">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve Schedule Change
                    </Button>
                    <Button variant="danger" onClick={() => void decideApproval(ex.id, false)} className="text-xs py-1.5 px-3">
                      <XCircle className="h-3.5 w-3.5" /> Decline
                    </Button>
                  </div>
                )}
              </div>

              <div className="grid gap-2.5 md:grid-cols-2">
                {ex.steps.map((st: any) => (
                  <div key={st.id} className="rounded-xl border border-white/[0.06] bg-[var(--edv-bg-secondary)] p-3 text-xs">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-semibold text-violet-300 flex items-center gap-1.5">
                        <Bot className="h-3.5 w-3.5" /> {st.agent_name}
                      </span>
                      <span className="font-mono text-slate-500">{st.duration_ms}ms</span>
                    </div>
                    <p className="text-slate-200">{st.output_summary}</p>
                    {st.tools_used?.length > 0 && (
                      <p className="mt-1.5 text-[11px] font-mono text-cyan-300/80">Tools: {st.tools_used.join(', ')}</p>
                    )}
                  </div>
                ))}
              </div>

              {ex.result?.evidence?.length > 0 && (
                <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-xs text-emerald-200">
                  <p className="font-semibold flex items-center gap-1.5 mb-1">
                    <ShieldCheck className="h-3.5 w-3.5" /> Evidence Validator Attestation
                  </p>
                  {ex.result.evidence.slice(0, 3).map((ev: string, i: number) => (
                    <p key={i} className="text-emerald-200/90">• {ev}</p>
                  ))}
                </div>
              )}
            </Card>
          ))
        )}
      </div>

      {/* Registry Directory */}
      <Card>
        <h2 className="text-base font-semibold text-white mb-4">16-Agent Registry & Permission Boundaries</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {registry.map((ag) => (
            <div key={ag.agent_id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3 text-xs">
              <Badge tone="slate">{ag.category}</Badge>
              <p className="mt-2 font-semibold text-white">{ag.name}</p>
              <p className="mt-1 text-slate-400">{ag.purpose}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
