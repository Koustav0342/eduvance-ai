import React, { useState } from 'react';
import { Save } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { apiFetch } from '../lib/api';
import { Button, Card, ErrorBanner, PageHeader } from '../components/ui';

export const ProfilePage: React.FC = () => {
  const { profile, refreshProfile } = useAuth();
  const [form, setForm] = useState({
    full_name: profile?.full_name || '',
    country: profile?.country || '',
    education_level: profile?.education_level || 'Undergraduate',
    institution_type: profile?.institution_type || 'University',
    university: profile?.university || '',
    programme: profile?.programme || '',
    regulation: profile?.regulation || '',
    department: profile?.department || '',
    term_system: profile?.term_system || 'Semester',
    academic_year: profile?.academic_year || 'Year 1',
    semester: profile?.semester || 1,
    marking_scheme: profile?.marking_scheme || 'Percentage / GPA',
    academic_language: profile?.academic_language || 'English',
    attendance_threshold: profile?.attendance_threshold ?? 75,
    daily_study_hours: profile?.daily_study_hours ?? 4.0,
    sleep_target_hours: profile?.sleep_target_hours ?? 7.0,
    target_cgpa: profile?.target_cgpa ?? 8.0,
    preferred_study_time: profile?.preferred_study_time || 'evening',
    learning_speed: profile?.learning_speed || 'moderate',
    bio: profile?.bio || '',
  });
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [error, setError] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSavedMsg('');
    try {
      await apiFetch('/api/auth/profile', { method: 'PUT', body: JSON.stringify(form) });
      await refreshProfile();
      setSavedMsg('Universal academic profile saved.');
    } catch (err: any) {
      setError(err?.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Academic Profile & System Configuration"
        subtitle="Configure country, education level, institution, discipline, marking scheme, and study capacity."
      />
      {error && <ErrorBanner message={error} />}
      {savedMsg && (
        <div className="mb-4 rounded-xl border border-[#35C98B]/30 bg-[#35C98B]/10 px-4 py-2.5 text-sm text-[#35C98B]">
          {savedMsg}
        </div>
      )}
      <Card>
        <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Full Name</label>
            <input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Country / Region</label>
            <input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} placeholder="Any country" className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Education Level</label>
            <input value={form.education_level} onChange={(e) => setForm({ ...form, education_level: e.target.value })} className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Institution Type</label>
            <input value={form.institution_type} onChange={(e) => setForm({ ...form, institution_type: e.target.value })} className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Institution / University / Board</label>
            <input value={form.university} onChange={(e) => setForm({ ...form, university: e.target.value })} placeholder="Your institution" className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Programme / Degree</label>
            <input value={form.programme} onChange={(e) => setForm({ ...form, programme: e.target.value })} placeholder="e.g. B.Sc, MBA, LLB" className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Department / Discipline</label>
            <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} placeholder="Any academic discipline" className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Curriculum / Regulation</label>
            <input value={form.regulation} onChange={(e) => setForm({ ...form, regulation: e.target.value })} className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Term Structure</label>
            <input value={form.term_system} onChange={(e) => setForm({ ...form, term_system: e.target.value })} className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Current Term / Semester #</label>
            <input type="number" min={1} max={12} value={form.semester} onChange={(e) => setForm({ ...form, semester: Number(e.target.value) })} className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Marking Scheme</label>
            <input value={form.marking_scheme} onChange={(e) => setForm({ ...form, marking_scheme: e.target.value })} className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Academic Language</label>
            <input value={form.academic_language} onChange={(e) => setForm({ ...form, academic_language: e.target.value })} className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Attendance Threshold (%)</label>
            <input type="number" min={0} max={100} value={form.attendance_threshold} onChange={(e) => setForm({ ...form, attendance_threshold: Number(e.target.value) })} className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Available Daily Study Hours</label>
            <input type="number" step={0.5} min={1} max={14} value={form.daily_study_hours} onChange={(e) => setForm({ ...form, daily_study_hours: Number(e.target.value) })} className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Sleep Target (hours/night)</label>
            <input type="number" step={0.5} min={4} max={11} value={form.sleep_target_hours} onChange={(e) => setForm({ ...form, sleep_target_hours: Number(e.target.value) })} className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs text-slate-400 mb-1">Academic Notes / Goals</label>
            <textarea rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white" />
          </div>
          <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
            <Button type="submit" loading={saving}>
              <Save className="h-4 w-4" /> Save Academic Profile
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};
