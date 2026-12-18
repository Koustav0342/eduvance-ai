import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Globe2, GraduationCap } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { apiFetch } from '../lib/api';
import { BrandLogo } from '../components/BrandLogo';
import { Button, Card, ErrorBanner } from '../components/ui';

const EDUCATION_LEVELS = [
  'Primary Education',
  'Secondary Education',
  'Higher Secondary',
  'Undergraduate',
  'Postgraduate',
  'Doctoral Research',
  'Professional Qualification',
  'Competitive Examination',
  'Independent Learning',
];

const INSTITUTION_TYPES = [
  'University',
  'College / Autonomous Institute',
  'High School / Academy',
  'Research Institute',
  'Exam Board / Self-Paced',
  'Custom',
];

const TERM_SYSTEMS = ['Semester', 'Trimester', 'Year', 'Credit-Based', 'Annual', 'Modular', 'Custom'];

export const OnboardingPage: React.FC = () => {
  const { profile, refreshProfile } = useAuth();
  const navigate = useNavigate();

  const [country, setCountry] = useState(profile?.country || '');
  const [educationLevel, setEducationLevel] = useState(profile?.education_level || 'Undergraduate');
  const [institutionType, setInstitutionType] = useState(profile?.institution_type || 'University');
  const [university, setUniversity] = useState(profile?.university || '');
  const [programme, setProgramme] = useState(profile?.programme || '');
  const [department, setDepartment] = useState(profile?.department || '');
  const [regulation, setRegulation] = useState(profile?.regulation || '');
  const [termSystem, setTermSystem] = useState(profile?.term_system || 'Semester');
  const [academicYear, setAcademicYear] = useState(profile?.academic_year || 'Year 1');
  const [semester, setSemester] = useState(profile?.semester || 1);
  const [markingScheme, setMarkingScheme] = useState(profile?.marking_scheme || 'Percentage / GPA');
  const [academicLanguage, setAcademicLanguage] = useState(profile?.academic_language || 'English');
  const [attendanceThreshold, setAttendanceThreshold] = useState(profile?.attendance_threshold || 75);
  const [dailyHours, setDailyHours] = useState(profile?.daily_study_hours || 4.0);
  const [sleepHours, setSleepHours] = useState(profile?.sleep_target_hours || 7.0);
  const [preferredTime, setPreferredTime] = useState(profile?.preferred_study_time || 'evening');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await apiFetch('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          country,
          education_level: educationLevel,
          institution_type: institutionType,
          university,
          programme,
          regulation,
          department,
          term_system: termSystem,
          academic_year: academicYear,
          semester: Number(semester),
          marking_scheme: markingScheme,
          academic_language: academicLanguage,
          attendance_threshold: Number(attendanceThreshold),
          daily_study_hours: Number(dailyHours),
          sleep_target_hours: Number(sleepHours),
          preferred_study_time: preferredTime,
          onboarding_completed: true,
        }),
      });
      await refreshProfile();
      navigate('/dashboard');
    } catch (err: any) {
      setError(err?.message || 'Failed to save academic configuration.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ backgroundColor: 'var(--edv-bg)', color: 'var(--edv-text)' }} className="min-h-screen bg-grid-subtle py-10 px-4">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 flex items-center justify-between">
          <BrandLogo size={28} />
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A99EFF] border border-[#8B7CFF]/30 bg-[#8B7CFF]/10 px-3 py-1 rounded-md">
            <Globe2 className="h-3.5 w-3.5" /> Universal Academic Calibration
          </span>
        </div>

        <Card className="p-7">
          <div className="flex items-center gap-3 mb-6">
            <div className="rounded-lg bg-[#8B7CFF]/15 border border-[#8B7CFF]/30 p-2.5 text-[#A99EFF]">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-white font-display">Configure Your Learning Environment</h1>
              <p className="text-sm text-slate-400">
                Tell EDUVANCE AI your institution, level, discipline, marking style, and capacity—no preset assumptions.
              </p>
            </div>
          </div>

          {error && <ErrorBanner message={error} />}

          <form onSubmit={handleComplete} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Country / Region</label>
                <input
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  placeholder="e.g. India, UK, USA, Germany"
                  className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Education Level</label>
                <select
                  value={educationLevel}
                  onChange={(e) => setEducationLevel(e.target.value)}
                  className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white"
                >
                  {EDUCATION_LEVELS.map((l) => <option key={l}>{l}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Institution Type</label>
                <select
                  value={institutionType}
                  onChange={(e) => setInstitutionType(e.target.value)}
                  className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white"
                >
                  {INSTITUTION_TYPES.map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Institution / Board / University</label>
                <input
                  value={university}
                  onChange={(e) => setUniversity(e.target.value)}
                  placeholder="Any university, school, exam board, or Independent"
                  className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Degree / Programme</label>
                <input
                  value={programme}
                  onChange={(e) => setProgramme(e.target.value)}
                  placeholder="e.g. B.Sc Physics, LLB, MBA, High School STEM"
                  className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Department / Discipline</label>
                <input
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="e.g. Economics, Computer Science, Biology, Law"
                  className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Syllabus / Curriculum Version</label>
                <input
                  value={regulation}
                  onChange={(e) => setRegulation(e.target.value)}
                  placeholder="e.g. 2024 Curriculum, Custom"
                  className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Term Structure</label>
                <select
                  value={termSystem}
                  onChange={(e) => setTermSystem(e.target.value)}
                  className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white"
                >
                  {TERM_SYSTEMS.map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Academic Year / Stage</label>
                <input
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  placeholder="e.g. Year 2, Grade 12"
                  className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Current Term / Sem #</label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={semester}
                  onChange={(e) => setSemester(Number(e.target.value))}
                  className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Academic Language</label>
                <input
                  value={academicLanguage}
                  onChange={(e) => setAcademicLanguage(e.target.value)}
                  placeholder="English, Bengali, Hindi..."
                  className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-4 pt-3 border-t border-[var(--edv-border)]">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Marking Scheme</label>
                <input
                  value={markingScheme}
                  onChange={(e) => setMarkingScheme(e.target.value)}
                  placeholder="GPA / Percentage / Marks"
                  className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Attendance Policy (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={attendanceThreshold}
                  onChange={(e) => setAttendanceThreshold(Number(e.target.value))}
                  className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Daily Study Hours</label>
                <input
                  type="number"
                  step={0.5}
                  min={1}
                  max={14}
                  value={dailyHours}
                  onChange={(e) => setDailyHours(Number(e.target.value))}
                  className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Peak Study Window</label>
                <select
                  value={preferredTime}
                  onChange={(e) => setPreferredTime(e.target.value)}
                  className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3 py-2 text-sm text-white"
                >
                  <option value="morning">Morning</option>
                  <option value="afternoon">Afternoon</option>
                  <option value="evening">Evening</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <p className="text-xs text-slate-400">Sleep target: {sleepHours} hrs/night (editable anytime in Profile)</p>
              <Button type="submit" loading={busy}>
                <CheckCircle2 className="h-4 w-4" /> Complete Setup & Enter Command Center
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
};
