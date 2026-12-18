import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowLeft, KeyRound, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { BrandLogo } from '../components/BrandLogo';
import { DarkAtmosphericBackdrop } from '../components/visuals/DarkGraphics';
import { Button, ErrorBanner } from '../components/ui';
import { fadeUpVariant } from '../lib/motion';

export const AuthPage: React.FC = () => {
  const { login, register, demoLogin } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [mode, setMode] = useState<'login' | 'register'>(params.get('mode') === 'register' ? 'register' : 'login');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [showRecoveryInfo, setShowRecoveryInfo] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const profile =
        mode === 'register'
          ? await register(email, fullName, password)
          : await login(email, password);
      navigate(profile.onboarding_completed ? '/dashboard' : '/onboarding');
    } catch (err: any) {
      setError(err?.message || 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDemo = async () => {
    setError('');
    setBusy(true);
    try {
      await demoLogin();
      navigate('/dashboard');
    } catch (err: any) {
      setError(err?.message || 'Unable to launch sample workspace.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      style={{ backgroundColor: 'var(--edv-bg)', color: 'var(--edv-text)' }}
      className="relative min-h-screen bg-grid-subtle flex flex-col justify-center items-center p-4"
    >
      <div className="pointer-events-none fixed inset-0 edv-hero-mesh" aria-hidden="true" />
      <DarkAtmosphericBackdrop />

      <motion.div
        variants={fadeUpVariant}
        initial="hidden"
        animate="visible"
        className="relative z-10 w-full max-w-md"
      >
        <div className="mb-6 flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to home
          </Link>
          <BrandLogo size={26} />
        </div>

        <div className="glass-panel rounded-2xl p-7 shadow-2xl">
          <div className="mb-5">
            <h1 className="text-xl font-bold text-white font-display">
              {mode === 'login' ? 'Sign in to EDUVANCE AI' : 'Create your academic workspace'}
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Your institution settings, question papers, notes, and study plans remain strictly isolated per account.
            </p>
          </div>

          <div className="flex rounded-lg bg-white/[0.04] p-1 mb-6 border border-[var(--edv-border)]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 rounded-md py-2 text-xs font-medium transition-colors ${
                mode === 'login' ? 'bg-[#635BFF] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 rounded-md py-2 text-xs font-medium transition-colors ${
                mode === 'register' ? 'bg-[#635BFF] text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && <ErrorBanner message={error} />}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">Full Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Elena Vance"
                  className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3.5 py-2.5 text-sm text-white focus:border-[#8B7CFF] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="learner@institution.edu"
                className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3.5 py-2.5 text-sm text-white focus:border-[#8B7CFF] focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-slate-300">Password</label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => setShowRecoveryInfo((v) => !v)}
                    className="text-[11px] text-[#A99EFF] hover:underline inline-flex items-center gap-1"
                  >
                    <KeyRound className="h-3 w-3" /> Password help
                  </button>
                )}
              </div>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3.5 py-2.5 text-sm text-white focus:border-[#8B7CFF] focus:outline-none"
              />
            </div>

            {showRecoveryInfo && (
              <div className="rounded-lg border border-[#56C7F2]/25 bg-[#56C7F2]/5 p-3 text-xs text-slate-300">
                Email password-reset delivery requires an SMTP provider in production. For local deployments, contact your instance administrator or create a new workspace account.
              </div>
            )}

            <Button type="submit" loading={busy} className="w-full py-2.5">
              {mode === 'register' ? 'Create Workspace' : 'Sign In'}
            </Button>
          </form>

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-[var(--edv-border)]" />
            <span className="text-[11px] uppercase tracking-wider text-slate-500">Or inspect sample data</span>
            <div className="h-px flex-1 bg-[var(--edv-border)]" />
          </div>

          <Button type="button" variant="secondary" loading={busy} onClick={handleDemo} className="w-full py-2.5">
            <Sparkles className="h-4 w-4 text-[#56C7F2]" />
            Open Sample Engineering Workspace
          </Button>
          <p className="mt-2.5 text-center text-[11px] text-slate-500 flex items-center justify-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-[#35C98B]" />
            Isolated sample workspace with pre-seeded courses and notes.
          </p>
        </div>
      </motion.div>
    </div>
  );
};
