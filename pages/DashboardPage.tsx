import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpRight,
  BookOpen,
  Bot,
  CalendarClock,
  CheckCircle2,
  Clock,
  FileBarChart2,
  Flame,
  GraduationCap,
  HeartPulse,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import { Badge, Button, Card, EmptyState, ErrorBanner, LoadingBlock, PageHeader } from '../components/ui';

export const DashboardPage: React.FC = () => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch('/api/academics/dashboard');
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to load command center.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  if (loading) return <LoadingBlock label="Synchronizing Academic Command Center..." />;
  if (error) return <ErrorBanner message={error} onRetry={load} />;
  if (!data) return null;

  const {
    user,
    profile,
    metrics,
    subject_progress,
    today_schedule,
    upcoming_assignments,
    wellbeing,
    ai_recommendations,
    recent_agent_activity,
  } = data;

  const contextMeta = [
    profile.country,
    profile.education_level,
    profile.university,
    profile.programme,
    profile.department,
    `${profile.term_system || 'Term'} ${profile.semester}`,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${user.full_name.split(' ')[0]}`}
        subtitle={contextMeta || 'Configure your academic institution, courses, and schedule preferences in Profile.'}
        badge={user.is_demo ? 'Sample Workspace Dataset' : 'Live Database Telemetry'}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/tutor">
              <Button variant="secondary">
                <GraduationCap className="h-4 w-4 text-[#56C7F2]" /> AI Tutor
              </Button>
            </Link>
            <Link to="/pyq">
              <Button variant="secondary">
                <FileBarChart2 className="h-4 w-4 text-[#8B7CFF]" /> PYQ Studio
              </Button>
            </Link>
            <Link to="/exam-rescue">
              <Button variant="secondary">
                <Flame className="h-4 w-4 text-[#F2B45D]" /> 48h Rescue
              </Button>
            </Link>
            <Link to="/agents">
              <Button>
                <Sparkles className="h-4 w-4" /> Ask Agents
              </Button>
            </Link>
          </div>
        }
      />

      {/* Executive Summary Bar */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-card rounded-xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Course Mastery</p>
            <p className="mt-1 text-2xl font-bold text-white font-mono">{metrics.syllabus_completion_pct}%</p>
            <p className="text-xs text-slate-400">{metrics.topics_completed} / {metrics.topics_total} topics</p>
          </div>
          <BookOpen className="h-5 w-5 text-[#8B7CFF]" />
        </div>
        <div className="glass-card rounded-xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Attendance</p>
            <p className="mt-1 text-2xl font-bold text-white font-mono">
              {metrics.overall_attendance_pct !== null ? `${metrics.overall_attendance_pct}%` : 'No logs'}
            </p>
            <p className="text-xs text-slate-400">Policy target: {profile.attendance_threshold}%</p>
          </div>
          <UserCheck className="h-5 w-5 text-[#56C7F2]" />
        </div>
        <div className="glass-card rounded-xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-400">PYQ Corpus</p>
            <p className="mt-1 text-2xl font-bold text-white font-mono">{metrics.pyq_papers_analysed} papers</p>
            <p className="text-xs text-slate-400">{metrics.pyq_questions_extracted} questions extracted</p>
          </div>
          <FileBarChart2 className="h-5 w-5 text-[#35C98B]" />
        </div>
        <div className="glass-card rounded-xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Focus (7 Days)</p>
            <p className="mt-1 text-2xl font-bold text-white font-mono">{metrics.focus_minutes_7d} min</p>
            <p className="text-xs text-slate-400">{metrics.pending_assignments_count} pending assignments</p>
          </div>
          <Clock className="h-5 w-5 text-[#F2B45D]" />
        </div>
      </div>

      {/* Main Command Workspace: Asymmetric 8 / 4 Split */}
      {subject_progress.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-7 w-7" />}
          title="Set Up Your Courses to Activate Intelligence"
          description="Add your subjects, syllabus units, or upload a syllabus or question paper to activate adaptive study planning, PYQ analytics, and attendance projections."
          action={
            <div className="flex flex-wrap gap-2.5 justify-center">
              <Link to="/syllabus">
                <Button>Add Courses &amp; Syllabus</Button>
              </Link>
              <Link to="/pyq">
                <Button variant="secondary">Upload Question Papers</Button>
              </Link>
            </div>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12 items-start">
          {/* Primary Left 8 Columns */}
          <div className="lg:col-span-8 space-y-6">
            {/* Today's Academic Timeline */}
            <Card className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-white font-display flex items-center gap-2">
                    <CalendarClock className="h-4 w-4 text-[#8B7CFF]" /> Today&apos;s Study Timeline &amp; Priorities
                  </h2>
                  <p className="text-xs text-slate-400">Real scheduled sessions from your constraint planner</p>
                </div>
                <Link to="/planner" className="inline-flex items-center gap-1 text-xs font-medium text-[#A99EFF] hover:underline">
                  Open Study Planner <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {today_schedule.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[var(--edv-border)] p-4 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-3">
                  <span>No sessions scheduled for today yet. Generate an adaptive timetable tailored to your exam dates.</span>
                  <Link to="/planner">
                    <Button variant="secondary" className="text-xs py-1.5 px-3">Generate Schedule</Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {today_schedule.map((sess: any) => (
                    <div key={sess.id} className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white truncate">{sess.title}</p>
                        <p className="mt-0.5 text-xs text-slate-400 font-mono">
                          {sess.start_time} – {sess.end_time} · {sess.duration_minutes}m
                        </p>
                      </div>
                      <Badge tone={sess.status === 'completed' ? 'emerald' : sess.status === 'missed' ? 'rose' : 'violet'}>
                        {sess.status}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Subject Mastery & Attendance Chart */}
            <Card className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-white font-display">Course Completion &amp; Attendance Standing</h2>
                  <p className="text-xs text-slate-400">Calculated directly from logged syllabus topics and class attendance records</p>
                </div>
                <Link to="/syllabus" className="inline-flex items-center gap-1 text-xs font-medium text-[#56C7F2] hover:underline">
                  Manage Courses <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={subject_progress}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey="code" stroke="#94a3b8" fontSize={12} />
                    <YAxis stroke="#94a3b8" fontSize={12} domain={[0, 100]} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'var(--edv-surface)',
                        border: '1px solid var(--edv-border)',
                        borderRadius: 10,
                        color: 'var(--edv-text)',
                      }}
                    />
                    <Bar dataKey="completion_pct" name="Syllabus %" fill="#8B7CFF" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="attendance_pct" name="Attendance %" fill="#56C7F2" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          {/* Contextual Right 4-Column Rail */}
          <div className="lg:col-span-4 space-y-6">
            {/* AI Topic Recommendations */}
            <Card className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white font-display flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#56C7F2]" /> AI Priority Queue
                </h2>
                <Link to="/ml-lab" className="text-xs text-[#56C7F2] hover:underline">Explore →</Link>
              </div>
              {ai_recommendations.length === 0 ? (
                <p className="text-xs text-slate-400">Add topics or upload PYQs to view evidence-weighted study priorities.</p>
              ) : (
                <div className="space-y-2">
                  {ai_recommendations.map((rec: any) => (
                    <div key={rec.topic_id} className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-white truncate">{rec.subject_code}: {rec.topic_title}</p>
                        <Badge tone="cyan">{rec.hybrid_score}</Badge>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">{rec.why_selected}</p>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Upcoming Exams & Assignments */}
            <Card className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white font-display">Exam Horizon &amp; Deadlines</h2>
                <Link to="/assignments" className="text-xs text-[#A99EFF] hover:underline">Tasks →</Link>
              </div>
              <div className="space-y-2">
                {subject_progress.slice(0, 4).map((s: any) => (
                  <div key={s.id} className="flex items-center justify-between rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] px-3 py-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-white truncate">{s.code} — {s.name}</p>
                      <p className="text-[11px] text-slate-400">{s.exam_date || 'Exam date unset'}</p>
                    </div>
                    {s.days_to_exam !== null && (
                      <Badge tone={s.days_to_exam <= 4 ? 'rose' : s.days_to_exam <= 12 ? 'amber' : 'slate'}>
                        {s.days_to_exam}d
                      </Badge>
                    )}
                  </div>
                ))}
                {upcoming_assignments.slice(0, 2).map((a: any) => (
                  <div key={a.id} className="flex items-center justify-between rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] px-3 py-2">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-white truncate">{a.title}</p>
                      <p className="text-[11px] text-slate-400">Due {new Date(a.due_date).toLocaleDateString()}</p>
                    </div>
                    <Badge tone={a.priority === 'critical' ? 'rose' : 'amber'}>{a.priority}</Badge>
                  </div>
                ))}
              </div>
            </Card>

            {/* Workload & Agent Telemetry */}
            <Card className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white font-display flex items-center gap-2">
                  <HeartPulse className="h-4 w-4 text-[#F27685]" /> Workload Balance
                </h2>
                <Badge tone={wellbeing.workload_index >= 65 ? 'rose' : wellbeing.workload_index >= 35 ? 'amber' : 'emerald'}>
                  {wellbeing.workload_index}/100
                </Badge>
              </div>
              <p className="text-xs font-medium text-slate-200">{wellbeing.workload_band}</p>
              <p className="text-[11px] text-slate-400 leading-relaxed">{wellbeing.non_clinical_disclaimer}</p>
              {recent_agent_activity.length > 0 && (
                <div className="pt-2 border-t border-[var(--edv-border)] space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span className="inline-flex items-center gap-1"><Bot className="h-3 w-3 text-[#35C98B]" /> Recent Agent Telemetry</span>
                    <Link to="/agents" className="text-[#35C98B] hover:underline">View →</Link>
                  </div>
                  {recent_agent_activity.slice(0, 2).map((ag: any) => (
                    <div key={ag.id} className="flex items-center justify-between text-xs text-slate-300">
                      <span className="inline-flex items-center gap-1 truncate"><CheckCircle2 className="h-3 w-3 text-[#8B7CFF]" /> {ag.intent}</span>
                      <span className="font-mono text-[11px] text-slate-400">{ag.execution_ms}ms</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
};
