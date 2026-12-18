import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Download, Monitor, Moon, Shield, Sun, Trash2, UserCircle, Volume2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useSound } from '../contexts/SoundContext';
import { ThemePreference, useTheme } from '../contexts/ThemeContext';
import { useToast } from '../contexts/ToastContext';
import { apiFetch } from '../lib/api';
import { Button, Card, ErrorBanner, LoadingBlock, PageHeader } from '../components/ui';

export const SettingsPage: React.FC = () => {
  const { logout } = useAuth();
  const { preference, setPreference } = useTheme();
  const { enabled: soundEnabled, volume: soundVolume, setEnabled: setSoundEnabled, setVolume: setSoundVolume, playTone } = useSound();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [consent, setConsent] = useState<any>(null);
  const [prefs, setPrefs] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [c, p] = await Promise.all([apiFetch('/api/auth/consent'), apiFetch('/api/auth/preferences')]);
      setConsent(c);
      setPrefs(p);
    } catch (err: any) {
      setError(err?.message || 'Failed to load settings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const updateConsent = async (patch: Record<string, boolean>) => {
    setConsent(await apiFetch('/api/auth/consent', { method: 'PUT', body: JSON.stringify(patch) }));
    pushToast('Privacy consent updated', 'success');
  };

  const updatePref = async (patch: Record<string, any>) => {
    setPrefs(await apiFetch('/api/auth/preferences', { method: 'PUT', body: JSON.stringify(patch) }));
    pushToast('Notification preferences saved', 'success');
  };

  const exportData = async () => {
    const data = await apiFetch('/api/auth/export');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'eduvance_academic_export.json';
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Academic data exported as JSON', 'success');
  };

  const deleteAccount = async () => {
    if (!window.confirm('Permanently delete your EDUVANCE AI account and all academic data? This cannot be undone.')) return;
    await apiFetch('/api/auth/account', { method: 'DELETE' });
    logout();
    navigate('/');
  };

  if (loading) return <LoadingBlock label="Loading appearance, sound, and privacy controls..." />;

  const themes: { id: ThemePreference; label: string; icon: React.ReactNode }[] = [
    { id: 'dark', label: 'Obsidian Dark', icon: <Moon className="h-4 w-4" /> },
    { id: 'light', label: 'Editorial Light', icon: <Sun className="h-4 w-4" /> },
    { id: 'system', label: 'System Default', icon: <Monitor className="h-4 w-4" /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings, Appearance & Privacy"
        subtitle="Manage theme mode, optional audio feedback, notification triggers, privacy consent, and account data."
        actions={
          <Link to="/profile">
            <Button variant="secondary">
              <UserCircle className="h-4 w-4" /> Academic Configuration
            </Button>
          </Link>
        }
      />
      {error && <ErrorBanner message={error} />}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          <h3 className="text-base font-semibold text-white font-display">Appearance &amp; Theme</h3>
          <p className="text-xs text-slate-400">
            Both Obsidian Dark and Editorial Light modes maintain consistent semantic tokens across every module.
          </p>
          <div className="flex flex-wrap gap-2.5">
            {themes.map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setPreference(t.id);
                  pushToast(`Switched theme to ${t.label}`, 'info');
                }}
                className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                  preference === t.id
                    ? 'border-[#8B7CFF]/50 bg-[#8B7CFF]/15 text-white'
                    : 'border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] text-slate-300 hover:border-[#8B7CFF]/35'
                }`}
              >
                {t.icon} {t.label}
              </button>
            ))}
          </div>
        </Card>

        <Card className="space-y-4">
          <h3 className="text-base font-semibold text-white font-display flex items-center gap-2">
            <Volume2 className="h-4 w-4 text-[#56C7F2]" /> Optional Interface Sound System
          </h3>
          <p className="text-xs text-slate-400">
            Minimal Web Audio confirmation tones for completed tasks. Disabled by default; never autoplays.
          </p>
          <label className="flex items-center gap-3 text-sm text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={soundEnabled}
              onChange={(e) => {
                setSoundEnabled(e.target.checked);
                if (e.target.checked) setTimeout(() => playTone('success'), 50);
              }}
              className="rounded border-[var(--edv-border)] bg-[var(--edv-input)]"
            />
            <span>Enable subtle UI feedback tones</span>
          </label>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-400 w-16">Volume</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={soundVolume}
              disabled={!soundEnabled}
              onChange={(e) => setSoundVolume(Number(e.target.value))}
              className="flex-1 accent-[#8B7CFF]"
            />
            <Button variant="secondary" disabled={!soundEnabled} onClick={() => playTone('success')} className="text-xs py-1 px-2.5">
              Test
            </Button>
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {consent && (
          <Card className="space-y-4">
            <h3 className="text-base font-semibold text-white font-display flex items-center gap-2">
              <Shield className="h-4 w-4 text-[#35C98B]" /> Informed Consent Controls
            </h3>
            {[
              { key: 'wellbeing_radar_opt_in', label: 'Enable Academic Wellbeing Check-Ins (non-clinical workload balance)' },
              { key: 'ml_personalization_opt_in', label: 'Enable Personalized ML Duration & Topic Recommendations' },
              { key: 'research_network_opt_in', label: 'Opt in to De-identified Learning Insights Network' },
            ].map((item) => (
              <label key={item.key} className="flex items-start gap-3 text-sm text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(consent[item.key])}
                  onChange={(e) => void updateConsent({ [item.key]: e.target.checked })}
                  className="mt-1 rounded border-[var(--edv-border)] bg-[var(--edv-input)]"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </Card>
        )}

        {prefs && (
          <Card className="space-y-4">
            <h3 className="text-base font-semibold text-white font-display">Reminder &amp; Notification Preferences</h3>
            {[
              { key: 'reminder_assignments', label: 'Upcoming assignment and deadline reminders' },
              { key: 'reminder_exams', label: 'Examination countdown reminders' },
              { key: 'reminder_attendance', label: 'Course attendance threshold alerts' },
              { key: 'reminder_revisions', label: 'SM-2 spaced repetition review alerts' },
              { key: 'reminder_missed_targets', label: 'End-of-day schedule recovery proposals' },
            ].map((item) => (
              <label key={item.key} className="flex items-center gap-3 text-sm text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(prefs[item.key])}
                  onChange={(e) => void updatePref({ [item.key]: e.target.checked })}
                  className="rounded border-[var(--edv-border)] bg-[var(--edv-input)]"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </Card>
        )}
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-4 border-[#F27685]/25">
        <div>
          <h3 className="text-base font-semibold text-white font-display">Data Portability &amp; Account Deletion</h3>
          <p className="text-xs text-slate-400">Export a complete JSON archive of your academic workspace or permanently erase your account.</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="secondary" onClick={exportData}>
            <Download className="h-4 w-4" /> Export JSON
          </Button>
          <Button variant="danger" onClick={deleteAccount}>
            <Trash2 className="h-4 w-4" /> Delete Account
          </Button>
        </div>
      </Card>
    </div>
  );
};
