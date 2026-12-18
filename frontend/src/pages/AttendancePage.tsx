import React, { useEffect, useState } from 'react';
import { Calculator, Upload, UserCheck } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Badge, Button, Card, EmptyState, ErrorBanner, LoadingBlock, PageHeader } from '../components/ui';

export const AttendancePage: React.FC = () => {
  const [summary, setSummary] = useState<any>(null);
  const [selectedSubj, setSelectedSubj] = useState<number | null>(null);
  const [statusVal, setStatusVal] = useState<'present' | 'absent'>('present');
  const [classDate, setClassDate] = useState(new Date().toISOString().slice(0, 10));
  const [simAbsences, setSimAbsences] = useState(2);
  const [simAttends, setSimAttends] = useState(0);
  const [simResult, setSimResult] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const data = await apiFetch('/api/academics/attendance/summary');
      setSummary(data);
      if (data.subjects.length > 0 && !selectedSubj) setSelectedSubj(data.subjects[0].subject_id);
    } catch (err: any) {
      setError(err?.message || 'Failed to load attendance.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const logClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubj) return;
    await apiFetch('/api/academics/attendance', {
      method: 'POST',
      body: JSON.stringify({ subject_id: selectedSubj, class_date: classDate, status: statusVal }),
    });
    await load();
  };

  const runSim = async () => {
    if (!selectedSubj) return;
    const res = await apiFetch('/api/academics/attendance/simulate', {
      method: 'POST',
      body: JSON.stringify({ subject_id: selectedSubj, planned_absences: simAbsences, planned_attends: simAttends }),
    });
    setSimResult(res);
  };

  const uploadCsv = async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    await apiFetch('/api/academics/attendance/csv', { method: 'POST', body: fd });
    await load();
  };

  if (loading) return <LoadingBlock label="Computing deterministic attendance margins..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Intelligence"
        subtitle="Deterministic subject-wise attendance tracking, permissible absence margins, CSV import, and scenario calculator."
        badge={summary ? `Policy Threshold: ${summary.threshold_pct}%` : undefined}
        actions={
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/10">
            <Upload className="h-3.5 w-3.5 text-cyan-300" /> Import CSV
            <input type="file" accept=".csv" className="hidden" onChange={(e) => e.target.files?.[0] && void uploadCsv(e.target.files[0])} />
          </label>
        }
      />
      {error && <ErrorBanner message={error} />}

      {!summary || summary.subjects.length === 0 ? (
        <EmptyState
          icon={<UserCheck className="h-7 w-7" />}
          title="No Subjects Configured"
          description="Add subjects in Syllabus Intelligence to track class attendance and permissible absences."
        />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            {summary.subjects.map((s: any) => (
              <Card key={s.subject_id}>
                <div className="flex items-center justify-between mb-2">
                  <Badge tone="violet">{s.code}</Badge>
                  <Badge tone={s.status === 'safe' ? 'emerald' : 'rose'}>
                    {s.percentage}%
                  </Badge>
                </div>
                <h3 className="text-sm font-semibold text-white truncate">{s.name}</h3>
                <p className="mt-1 text-xs text-slate-400">{s.present} present / {s.total_classes} held</p>
                <p className="mt-2 text-xs font-medium text-cyan-300">
                  {s.status === 'safe'
                    ? `Safe buffer: ${s.permissible_absences} permissible absence(s)`
                    : `Recovery needed: attend next ${s.classes_needed_to_recover} consecutive class(es)`}
                </p>
              </Card>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <h3 className="text-sm font-semibold text-white mb-4">Record Class Attendance</h3>
              <form onSubmit={logClass} className="grid gap-3 sm:grid-cols-2">
                <select value={selectedSubj ?? ''} onChange={(e) => setSelectedSubj(Number(e.target.value))} className="rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-2 text-sm text-white">
                  {summary.subjects.map((s: any) => (
                    <option key={s.subject_id} value={s.subject_id}>{s.code} — {s.name}</option>
                  ))}
                </select>
                <input type="date" value={classDate} onChange={(e) => setClassDate(e.target.value)} className="rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
                <select value={statusVal} onChange={(e) => setStatusVal(e.target.value as any)} className="rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-2 text-sm text-white">
                  <option value="present">Present</option>
                  <option value="absent">Absent</option>
                </select>
                <Button type="submit">Log Class</Button>
              </form>
            </Card>

            <Card>
              <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
                <Calculator className="h-4 w-4 text-cyan-400" /> Interactive Attendance Simulator
              </h3>
              <div className="grid gap-3 sm:grid-cols-3 items-end">
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Planned Absences</label>
                  <input type="number" min={0} max={30} value={simAbsences} onChange={(e) => setSimAbsences(Number(e.target.value))} className="w-full rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
                </div>
                <div>
                  <label className="block text-xs text-slate-400 mb-1">Planned Attends</label>
                  <input type="number" min={0} max={30} value={simAttends} onChange={(e) => setSimAttends(Number(e.target.value))} className="w-full rounded-xl border border-white/10 bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
                </div>
                <Button variant="secondary" onClick={runSim}>Simulate</Button>
              </div>
              {simResult && (
                <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs">
                  Projected Attendance: <strong className={simResult.meets_requirement ? 'text-emerald-300' : 'text-rose-300'}>{simResult.projected_percentage}%</strong> ({simResult.projected_present}/{simResult.projected_total}) — {simResult.meets_requirement ? 'Meets policy threshold' : 'Drops below threshold!'}
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
};
