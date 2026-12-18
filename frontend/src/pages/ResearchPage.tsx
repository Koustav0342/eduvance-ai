import React, { useEffect, useState } from 'react';
import { BookmarkPlus, CheckCircle2, ExternalLink, Microscope, Search, Sparkles } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Badge, Button, Card, ErrorBanner, PageHeader } from '../components/ui';

export const ResearchPage: React.FC = () => {
  const [query, setQuery] = useState('Bayesian Knowledge Tracing spaced repetition');
  const [oaOnly, setOaOnly] = useState(false);
  const [results, setResults] = useState<any[]>([]);
  const [savedPapers, setSavedPapers] = useState<any[]>([]);
  const [implementations, setImplementations] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchMeta, setSearchMeta] = useState<any>(null);
  const [error, setError] = useState('');

  const loadLibrary = async () => {
    const [p, im] = await Promise.all([
      apiFetch('/api/research/papers'),
      apiFetch('/api/research/implementations'),
    ]);
    setSavedPapers(p);
    setImplementations(im);
  };

  useEffect(() => {
    void loadLibrary();
  }, []);

  const searchPapers = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearching(true);
    setError('');
    try {
      const res = await apiFetch(`/api/research/discover?q=${encodeURIComponent(query)}&open_access_only=${oaOnly}`);
      setResults(res.results || []);
      setSearchMeta(res);
    } catch (err: any) {
      setError(err?.message || 'Scholarly search failed.');
    } finally {
      setSearching(false);
    }
  };

  const savePaper = async (paper: any) => {
    await apiFetch('/api/research/papers', { method: 'POST', body: JSON.stringify(paper) });
    await loadLibrary();
  };

  const analyzePaper = async (id: number) => {
    await apiFetch(`/api/research/papers/${id}/analyze`, { method: 'POST' });
    await loadLibrary();
  };

  const proposeImpl = async (id: number) => {
    await apiFetch(`/api/research/papers/${id}/propose-implementation`, { method: 'POST' });
    await loadLibrary();
  };

  const approveImpl = async (id: number) => {
    await apiFetch(`/api/research/implementations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ approved_by_user: true }),
    });
    await loadLibrary();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Research Intelligence & Discovery Lab"
        subtitle="Query live OpenAlex, arXiv, and Crossref scholarly APIs, run abstract-bounded methodology extraction, and manage Research-to-Reality proposals."
        badge="OpenAlex • arXiv • Crossref"
      />
      {error && <ErrorBanner message={error} />}

      <Card>
        <form onSubmit={searchPapers} className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search topic, methodology, author, or DOI..."
              className="w-full rounded-xl border border-white/10 bg-[var(--edv-input)] pl-9 pr-3 py-2 text-sm text-white"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input type="checkbox" checked={oaOnly} onChange={(e) => setOaOnly(e.target.checked)} className="rounded border-white/20 bg-[var(--edv-input)]" />
            Open Access Only
          </label>
          <Button type="submit" loading={searching}>
            <Microscope className="h-4 w-4" /> Discover Papers
          </Button>
        </form>
        {searchMeta && (
          <p className="mt-3 text-xs text-slate-400">
            Sources queried: {searchMeta.sources_queried.join(', ') || 'none'} • {searchMeta.honesty_note}
          </p>
        )}
      </Card>

      {results.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-white">Live Discovery Results ({results.length})</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {results.map((p, idx) => (
              <Card key={idx} className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <Badge tone="violet">{p.source}</Badge>
                    {p.publication_year && <Badge tone="slate">{p.publication_year}</Badge>}
                    {p.is_open_access && <Badge tone="emerald">Open Access</Badge>}
                  </div>
                  {p.citation_count !== null && p.citation_count !== undefined && (
                    <span className="text-xs text-slate-400">{p.citation_count} citations</span>
                  )}
                </div>
                <h3 className="text-sm font-semibold text-white">{p.title}</h3>
                <p className="text-xs text-slate-400">{(p.authors || []).join(', ') || 'Authors unlisted'} {p.doi ? `• DOI: ${p.doi}` : ''}</p>
                {p.abstract && <p className="text-xs text-slate-300 line-clamp-3">{p.abstract}</p>}
                <div className="flex items-center gap-2 pt-1">
                  <Button variant="secondary" onClick={() => void savePaper(p)} className="text-xs py-1.5 px-3">
                    <BookmarkPlus className="h-3.5 w-3.5" /> Save to Library
                  </Button>
                  {p.source_url && (
                    <a href={p.source_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-cyan-300 hover:underline">
                      Source <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Saved Papers & Analysis */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-3">
          <h2 className="text-base font-semibold text-white">Saved Research Library ({savedPapers.length})</h2>
          {savedPapers.length === 0 ? (
            <p className="text-xs text-slate-400">Discover and save papers above to extract methodologies and generate implementation proposals.</p>
          ) : (
            savedPapers.map((sp) => (
              <div key={sp.id} className="rounded-xl border border-white/[0.06] bg-[var(--edv-bg-secondary)] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="cyan">{sp.analysis_basis.replace('_', ' ')}</Badge>
                  <span className="text-xs text-slate-400">{sp.publication_year}</span>
                </div>
                <p className="text-sm font-semibold text-white">{sp.title}</p>
                {sp.analysis?.edu_vance_applicable_module && (
                  <p className="text-xs text-violet-300">
                    Target Module: <strong>{sp.analysis.edu_vance_applicable_module}</strong> • Algorithms: {(sp.analysis.algorithms_detected || []).join(', ')}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" onClick={() => void analyzePaper(sp.id)} className="text-xs py-1 px-2.5">
                    <Sparkles className="h-3 w-3" /> Analyze Abstract
                  </Button>
                  <Button onClick={() => void proposeImpl(sp.id)} className="text-xs py-1 px-2.5">
                    Register R2R Proposal
                  </Button>
                </div>
              </div>
            ))
          )}
        </Card>

        <Card className="space-y-3">
          <h2 className="text-base font-semibold text-white">Research-to-Reality Implementation Registry ({implementations.length})</h2>
          {implementations.length === 0 ? (
            <p className="text-xs text-slate-400">No proposals registered yet. Analyze a saved paper and register a Research-to-Reality proposal.</p>
          ) : (
            implementations.map((im) => (
              <div key={im.id} className="rounded-xl border border-white/[0.06] bg-[var(--edv-bg-secondary)] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone={im.approved_by_user ? 'emerald' : 'amber'}>{im.status}</Badge>
                  <span className="text-xs font-mono text-cyan-300">{im.target_module}</span>
                </div>
                <p className="text-sm font-semibold text-white">{im.proposed_algorithm}</p>
                <p className="text-xs text-slate-400">{im.evaluation_methodology}</p>
                <p className="text-[11px] text-slate-500">Limitations: {im.limitations}</p>
                {!im.approved_by_user && (
                  <Button variant="secondary" onClick={() => void approveImpl(im.id)} className="text-xs py-1 px-3">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Approve Engineering Proposal
                  </Button>
                )}
              </div>
            ))
          )}
        </Card>
      </div>
    </div>
  );
};
