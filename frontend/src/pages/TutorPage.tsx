import React, { useEffect, useState } from 'react';
import { BookMarked, FileText, GraduationCap, MessageSquarePlus, Send, Sparkles, Upload } from 'lucide-react';
import { API_BASE, apiFetch, getAccessToken } from '../lib/api';
import { Badge, Button, Card, ErrorBanner, LoadingBlock, PageHeader } from '../components/ui';

interface TutorTurn {
  id: string;
  question: string;
  mode: string;
  language: string;
  answer: string;
  meta: any;
}

const FOLLOWUP_CHIPS = [
  { label: 'Explain intuitively', mode: 'explain' as const, prefix: 'Explain step by step in simple terms: ' },
  { label: 'Step-by-step derivation', mode: 'derivation' as const, prefix: 'Provide the full step-by-step derivation: ' },
  { label: 'Generate flashcards', mode: 'flashcards' as const, prefix: 'Create active-recall flashcards for: ' },
  { label: 'Quick practice MCQs', mode: 'mcq' as const, prefix: 'Generate conceptual MCQs with solutions for: ' },
];

export const TutorPage: React.FC = () => {
  const [docs, setDocs] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [question, setQuestion] = useState('');
  const [subjectId, setSubjectId] = useState<string>('');
  const [mode, setMode] = useState<'explain' | 'derivation' | 'flashcards' | 'mcq' | 'summary'>('explain');
  const [language, setLanguage] = useState<'english' | 'bengali' | 'bilingual'>('english');
  const [turns, setTurns] = useState<TutorTurn[]>([]);
  const [activeTurnId, setActiveTurnId] = useState<string | null>(null);
  const [streaming, setStreaming] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [dRes, sRes] = await Promise.all([apiFetch('/api/tutor/documents'), apiFetch('/api/academics/subjects')]);
      setDocs(dRes);
      setSubjects(sRes);
    } catch (err: any) {
      setError(err?.message || 'Failed to load AI Tutor.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const uploadDoc = async (file: File) => {
    const fd = new FormData();
    fd.append('title', file.name.replace(/\.[^.]+$/, ''));
    fd.append('doc_type', 'notes');
    if (subjectId) fd.append('subject_id', subjectId);
    fd.append('file', file);
    await apiFetch('/api/tutor/upload', { method: 'POST', body: fd });
    await load();
  };

  const askTutor = async (e?: React.FormEvent, overridePrompt?: string, overrideMode?: typeof mode) => {
    if (e) e.preventDefault();
    const promptText = (overridePrompt ?? question).trim();
    const activeMode = overrideMode ?? mode;
    if (!promptText) return;

    const turnId = `${Date.now()}`;
    const newTurn: TutorTurn = {
      id: turnId,
      question: promptText,
      mode: activeMode,
      language,
      answer: '',
      meta: null,
    };
    setTurns((prev) => [newTurn, ...prev]);
    setActiveTurnId(turnId);
    if (!overridePrompt) setQuestion('');
    setStreaming(true);
    setError('');

    try {
      const token = getAccessToken();
      const resp = await fetch(`${API_BASE}/api/tutor/ask-stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          question: promptText,
          subject_id: subjectId ? Number(subjectId) : null,
          mode: activeMode,
          language,
        }),
      });
      if (!resp.ok || !resp.body) throw new Error('Tutor request failed.');
      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';
        for (const evt of events) {
          if (!evt.startsWith('data: ')) continue;
          const payload = JSON.parse(evt.slice(6));
          if (payload.event === 'meta') {
            setTurns((prev) => prev.map((t) => (t.id === turnId ? { ...t, meta: payload } : t)));
          }
          if (payload.event === 'delta') {
            setTurns((prev) => prev.map((t) => (t.id === turnId ? { ...t, answer: t.answer + payload.text } : t)));
          }
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Tutor streaming failed.');
    } finally {
      setStreaming(false);
    }
  };

  if (loading) return <LoadingBlock label="Initializing Source-Grounded AI Tutor..." />;

  const activeTurn = turns.find((t) => t.id === activeTurnId) || turns[0] || null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Grounded RAG AI Tutor"
        subtitle="Query your uploaded lecture notes, syllabi, and question banks with source-page citations, derivations, flashcards, and multilingual support."
        badge="Retrieval-Augmented Generation · SSE"
        actions={
          turns.length > 0 && (
            <Button
              variant="secondary"
              onClick={() => {
                setTurns([]);
                setActiveTurnId(null);
              }}
            >
              <MessageSquarePlus className="h-4 w-4" /> New Session
            </Button>
          )
        }
      />
      {error && <ErrorBanner message={error} />}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left Sidebar: Sources + Conversation History */}
        <div className="lg:col-span-4 space-y-5">
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white font-display flex items-center gap-2">
                <BookMarked className="h-4 w-4 text-[#56C7F2]" /> Knowledge Sources ({docs.length})
              </h2>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-[#8B7CFF]/40">
                <Upload className="h-3.5 w-3.5 text-[#A99EFF]" /> Upload
                <input type="file" accept=".pdf,.txt,.md,.png,.jpg,.jpeg" className="hidden" onChange={(e) => e.target.files?.[0] && void uploadDoc(e.target.files[0])} />
              </label>
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {docs.map((d) => (
                <div key={d.id} className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-2.5">
                  <p className="text-xs font-medium text-white flex items-center gap-1.5 truncate">
                    <FileText className="h-3.5 w-3.5 text-[#8B7CFF] shrink-0" /> {d.title}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1">{d.page_count} page(s) · {d.chunk_count} chunk(s) · {d.status}</p>
                </div>
              ))}
              {docs.length === 0 && (
                <p className="text-xs text-slate-400">Upload lecture notes, textbooks, or PDFs to ground AI Tutor responses in your corpus.</p>
              )}
            </div>
          </Card>

          {turns.length > 0 && (
            <Card className="space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Session History ({turns.length})</h2>
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                {turns.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTurnId(t.id)}
                    className={`w-full text-left rounded-lg border px-3 py-2 text-xs transition-colors ${
                      activeTurn?.id === t.id
                        ? 'border-[#8B7CFF]/45 bg-[#8B7CFF]/12 text-white'
                        : 'border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] text-slate-300 hover:border-[#8B7CFF]/30'
                    }`}
                  >
                    <p className="font-medium truncate">{t.question}</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">{t.mode} · {t.language}</p>
                  </button>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* Main Chat & Citation Workspace */}
        <Card className="lg:col-span-8 space-y-5">
          <form onSubmit={(e) => void askTutor(e)} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-xs text-white">
                <option value="">All Courses</option>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
              </select>
              <select value={mode} onChange={(e) => setMode(e.target.value as any)} className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-xs text-white">
                <option value="explain">Step-by-Step Explain</option>
                <option value="derivation">Mathematical / Formal Derivation</option>
                <option value="flashcards">Active-Recall Flashcards</option>
                <option value="mcq">Practice MCQs</option>
                <option value="summary">Revision Summary</option>
              </select>
              <select value={language} onChange={(e) => setLanguage(e.target.value as any)} className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-xs text-white">
                <option value="english">English</option>
                <option value="bengali">Bengali</option>
                <option value="bilingual">Bilingual (EN + BN)</option>
              </select>
            </div>
            <div className="flex gap-2">
              <input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask a conceptual question, derivation, numerical problem, or request practice flashcards..."
                className="flex-1 rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3.5 py-2.5 text-sm text-white"
              />
              <Button type="submit" loading={streaming}>
                <Send className="h-4 w-4" /> Ask Tutor
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {FOLLOWUP_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  disabled={streaming}
                  onClick={() => {
                    const seed = question.trim() || activeTurn?.question || '';
                    if (seed) {
                      void askTutor(undefined, `${chip.prefix}${seed}`, chip.mode);
                    } else {
                      setMode(chip.mode);
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] px-2.5 py-1 text-[11px] text-slate-300 hover:border-[#8B7CFF]/45 hover:text-white transition-colors"
                >
                  <Sparkles className="h-3 w-3 text-[#56C7F2]" /> {chip.label}
                </button>
              ))}
            </div>
          </form>

          {activeTurn ? (
            <div className="space-y-4 border-t border-[var(--edv-border)] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-white">{activeTurn.question}</p>
                {activeTurn.meta && (
                  <Badge tone={activeTurn.meta.llm_used ? 'emerald' : 'amber'}>
                    {activeTurn.meta.llm_used ? `Synthesized (${activeTurn.meta.llm_provider})` : 'Grounded Extractive Mode'}
                  </Badge>
                )}
              </div>

              {activeTurn.meta?.source_grounding_note && (
                <p className="text-xs text-slate-400">{activeTurn.meta.source_grounding_note}</p>
              )}

              <div className="rounded-xl border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-5 text-sm text-slate-200 whitespace-pre-wrap leading-relaxed font-sans">
                {activeTurn.answer || (streaming ? 'Retrieving passages and synthesizing response...' : '')}
              </div>

              {activeTurn.meta?.citations?.length > 0 && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Source Citations</p>
                  <div className="space-y-2">
                    {activeTurn.meta.citations.map((c: any) => (
                      <div key={c.citation_id} className="rounded-lg border border-[#56C7F2]/25 bg-[#56C7F2]/5 p-3 text-xs">
                        <p className="font-semibold text-[#56C7F2]">
                          [Source {c.citation_id}] {c.title} · Page {c.page_number} (relevance {c.relevance_score})
                        </p>
                        <p className="mt-1 text-slate-300 leading-relaxed">{c.excerpt}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[var(--edv-border)] p-10 text-center text-sm text-slate-400">
              <GraduationCap className="h-8 w-8 mx-auto mb-2 text-[#8B7CFF]/70" />
              Enter any subject question above to retrieve relevant excerpts from your uploaded material and generate citation-linked explanations.
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
