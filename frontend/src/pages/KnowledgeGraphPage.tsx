import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Maximize2, Network, Search, ZoomIn, ZoomOut } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Badge, Card, EmptyState, ErrorBanner, LoadingBlock, PageHeader } from '../components/ui';

const TYPE_STYLES: Record<string, { color: string; badge: 'violet' | 'cyan' | 'emerald' | 'amber' | 'rose' | 'slate' }> = {
  curriculum: { color: '#A78BFA', badge: 'violet' },
  subject: { color: '#22D3EE', badge: 'cyan' },
  unit: { color: '#60A5FA', badge: 'slate' },
  topic: { color: '#34D399', badge: 'emerald' },
  formula: { color: '#FBBF24', badge: 'amber' },
  pyq: { color: '#FB7185', badge: 'rose' },
  assignment: { color: '#F59E0B', badge: 'amber' },
  research_paper: { color: '#C4B5FD', badge: 'violet' },
};

export const KnowledgeGraphPage: React.FC = () => {
  const [kg, setKg] = useState<any>(null);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [subjId, setSubjId] = useState<string>('');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<{ x: number; y: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async (sid?: string) => {
    setLoading(true);
    try {
      const [g, s] = await Promise.all([
        apiFetch(`/api/research/knowledge-graph${sid ? `?subject_id=${sid}` : ''}`),
        apiFetch('/api/academics/subjects'),
      ]);
      setKg(g);
      setSubjects(s);
      if (g?.nodes?.length > 0) setSelectedNodeId(g.nodes[0].id);
    } catch (err: any) {
      setError(err?.message || 'Failed to build Knowledge Universe.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  // Deterministic radial-orbital layout over actual graph nodes
  const layout = useMemo(() => {
    if (!kg?.nodes) return { positions: {} as Record<string, { x: number; y: number }>, filteredNodes: [] as any[] };
    const filteredNodes = kg.nodes.filter((n: any) => {
      const matchesType = typeFilter === 'all' || n.node_type === typeFilter;
      const matchesSearch = !search.trim() || String(n.label).toLowerCase().includes(search.toLowerCase());
      return matchesType && matchesSearch;
    });

    const ringRadius: Record<string, number> = {
      curriculum: 0,
      subject: 110,
      unit: 195,
      topic: 280,
      formula: 345,
      pyq: 350,
      assignment: 245,
      research_paper: 370,
    };

    const grouped: Record<string, any[]> = {};
    filteredNodes.forEach((n: any) => {
      grouped[n.node_type] = grouped[n.node_type] || [];
      grouped[n.node_type].push(n);
    });

    const positions: Record<string, { x: number; y: number }> = {};
    const cx = 420;
    const cy = 270;
    Object.entries(grouped).forEach(([ntype, list]) => {
      const r = ringRadius[ntype] ?? 260;
      list.forEach((node, idx) => {
        if (r === 0) {
          positions[node.id] = { x: cx, y: cy };
        } else {
          const angle = (2 * Math.PI * idx) / Math.max(1, list.length) - Math.PI / 2;
          positions[node.id] = {
            x: cx + r * Math.cos(angle),
            y: cy + r * 0.72 * Math.sin(angle),
          };
        }
      });
    });

    return { positions, filteredNodes };
  }, [kg, typeFilter, search]);

  if (loading) return <LoadingBlock label="Mapping Academic Knowledge Universe..." />;
  if (!kg) return null;

  const selectedNode = kg.nodes.find((n: any) => n.id === selectedNodeId);
  const connectedEdges = kg.edges.filter((e: any) => e.source === selectedNodeId || e.target === selectedNodeId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Interactive Knowledge Universe"
        subtitle="Explore real academic relationships across subjects, units, topics, prerequisites, formulas, PYQs, and research papers."
        badge={`${kg.node_count} nodes • ${kg.edge_count} edges`}
        actions={
          <select
            value={subjId}
            onChange={(e) => {
              setSubjId(e.target.value);
              void load(e.target.value);
            }}
            className="rounded-xl border border-white/10 bg-[var(--edv-surface)] px-3 py-2 text-sm text-white"
            aria-label="Filter Knowledge Universe by subject"
          >
            <option value="">Full Curriculum Universe</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
          </select>
        }
      />

      {error && <ErrorBanner message={error} />}

      {kg.node_count <= 1 ? (
        <EmptyState
          icon={<Network className="h-7 w-7" />}
          title="Knowledge Universe Awaits Your Curriculum"
          description="Add subjects and syllabus units in Syllabus Intelligence to materialize your interactive academic graph."
        />
      ) : (
        <>
          {kg.prerequisite_gaps.length > 0 && (
            <Card className="border-amber-500/30 bg-amber-500/5 space-y-1.5">
              <h3 className="text-sm font-semibold text-amber-200 flex items-center gap-2">
                <AlertCircle className="h-4 w-4" /> Prerequisite Knowledge Gaps
              </h3>
              {kg.prerequisite_gaps.map((g: any, i: number) => (
                <p key={i} className="text-xs text-slate-200">• {g.recommendation} (Mastery: {(g.prereq_mastery * 100).toFixed(0)}%)</p>
              ))}
            </Card>
          )}

          {/* Controls */}
          <Card className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative min-w-[210px]">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter nodes..."
                  className="w-full rounded-xl border border-white/10 bg-[var(--edv-input)] pl-8 pr-3 py-1.5 text-xs text-white"
                />
              </div>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-1.5 text-xs text-white"
              >
                <option value="all">All Entity Types</option>
                {Object.keys(TYPE_STYLES).map((k) => (
                  <option key={k} value={k}>{k.replace('_', ' ')}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <button onClick={() => setZoom((z) => Math.min(2.2, +(z + 0.15).toFixed(2)))} className="rounded-lg border border-white/10 p-1.5 text-slate-300 hover:bg-white/10" aria-label="Zoom in">
                <ZoomIn className="h-4 w-4" />
              </button>
              <button onClick={() => setZoom((z) => Math.max(0.55, +(z - 0.15).toFixed(2)))} className="rounded-lg border border-white/10 p-1.5 text-slate-300 hover:bg-white/10" aria-label="Zoom out">
                <ZoomOut className="h-4 w-4" />
              </button>
              <button onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }} className="rounded-lg border border-white/10 p-1.5 text-slate-300 hover:bg-white/10" aria-label="Reset view">
                <Maximize2 className="h-4 w-4" />
              </button>
            </div>
          </Card>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Interactive SVG Universe Canvas */}
            <Card className="lg:col-span-2 p-0 overflow-hidden">
              <div
                className="relative h-[480px] w-full cursor-grab active:cursor-grabbing select-none bg-[#070912]/60"
                onMouseDown={(e) => setDragging({ x: e.clientX - pan.x, y: e.clientY - pan.y })}
                onMouseMove={(e) => dragging && setPan({ x: e.clientX - dragging.x, y: e.clientY - dragging.y })}
                onMouseUp={() => setDragging(null)}
                onMouseLeave={() => setDragging(null)}
              >
                <svg viewBox="0 0 840 540" className="h-full w-full">
                  <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`} style={{ transformOrigin: '420px 270px' }}>
                    {/* Orbital Guide Rings */}
                    {[110, 195, 280, 350].map((r) => (
                      <ellipse key={r} cx={420} cy={270} rx={r} ry={r * 0.72} fill="none" stroke="rgba(139,92,246,0.12)" strokeDasharray="4 6" />
                    ))}

                    {/* Edges */}
                    {kg.edges.map((edge: any, idx: number) => {
                      const p1 = layout.positions[edge.source];
                      const p2 = layout.positions[edge.target];
                      if (!p1 || !p2) return null;
                      const isHighlighted = edge.source === selectedNodeId || edge.target === selectedNodeId;
                      return (
                        <line
                          key={idx}
                          x1={p1.x}
                          y1={p1.y}
                          x2={p2.x}
                          y2={p2.y}
                          stroke={isHighlighted ? '#22D3EE' : 'rgba(148, 163, 184, 0.22)'}
                          strokeWidth={isHighlighted ? 2 : 1}
                        />
                      );
                    })}

                    {/* Nodes */}
                    {layout.filteredNodes.map((n: any) => {
                      const pos = layout.positions[n.id];
                      if (!pos) return null;
                      const st = TYPE_STYLES[n.node_type] || { color: '#94A3B8' };
                      const isSelected = n.id === selectedNodeId;
                      return (
                        <g key={n.id} onClick={() => setSelectedNodeId(n.id)} className="cursor-pointer">
                          {isSelected && <circle cx={pos.x} cy={pos.y} r={16} fill={st.color} fillOpacity={0.22} />}
                          <circle
                            cx={pos.x}
                            cy={pos.y}
                            r={n.node_type === 'curriculum' ? 11 : n.node_type === 'subject' ? 8 : 6}
                            fill={st.color}
                            stroke={isSelected ? 'var(--edv-text)' : 'var(--edv-bg)'}
                            strokeWidth={isSelected ? 2 : 1.2}
                          />
                          <text
                            x={pos.x}
                            y={pos.y + 18}
                            textAnchor="middle"
                            fill="var(--edv-text-secondary)"
                            fontSize={9}
                            className="pointer-events-none"
                          >
                            {String(n.label).slice(0, 20)}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                </svg>
              </div>
            </Card>

            {/* Inspector & Learning Path */}
            <div className="space-y-6">
              <Card className="space-y-3">
                <h3 className="text-sm font-semibold text-white">Selected Node Inspector</h3>
                {selectedNode ? (
                  <div className="space-y-2 text-xs">
                    <Badge tone={TYPE_STYLES[selectedNode.node_type]?.badge || 'slate'}>
                      {selectedNode.node_type.replace('_', ' ')}
                    </Badge>
                    <p className="text-base font-semibold text-white">{selectedNode.label}</p>
                    {selectedNode.mastery !== undefined && (
                      <p className="text-slate-300">Estimated Mastery: {(selectedNode.mastery * 100).toFixed(0)}%</p>
                    )}
                    {selectedNode.pyq_score !== undefined && (
                      <p className="text-violet-300">PYQ Importance Score: {selectedNode.pyq_score}</p>
                    )}
                    {selectedNode.expression && (
                      <p className="rounded-lg bg-white/5 p-2 font-mono text-cyan-300">{selectedNode.expression}</p>
                    )}
                    <div className="pt-2 border-t border-white/[0.06]">
                      <p className="font-semibold text-slate-400 mb-1">Connections ({connectedEdges.length})</p>
                      <div className="space-y-1 max-h-36 overflow-y-auto">
                        {connectedEdges.map((e: any, i: number) => (
                          <p key={i} className="text-[11px] text-slate-300">
                            {e.source === selectedNode.id ? `→ ${e.relation} → ${e.target}` : `← ${e.relation} ← ${e.source}`}
                          </p>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">Click any node in the Knowledge Universe to inspect relationships.</p>
                )}
              </Card>

              <Card>
                <h3 className="text-sm font-semibold text-white mb-3">Topological Learning Sequence</h3>
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {kg.recommended_learning_path.map((item: any, idx: number) => (
                    <button
                      key={item.node_id}
                      onClick={() => setSelectedNodeId(item.node_id)}
                      className="flex w-full items-center justify-between rounded-xl border border-white/[0.06] bg-[var(--edv-bg-secondary)] px-3 py-2 text-xs hover:border-violet-500/40"
                    >
                      <span className="text-slate-200 truncate">
                        <strong className="text-violet-300 font-mono mr-2">{String(idx + 1).padStart(2, '0')}</strong>
                        {item.title}
                      </span>
                      <Badge tone={item.mastery >= 0.75 ? 'emerald' : 'amber'}>
                        {((item.mastery || 0) * 100).toFixed(0)}%
                      </Badge>
                    </button>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
