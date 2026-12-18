import React, { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  Bell,
  BookOpen,
  Bot,
  Brain,
  CalendarClock,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  FileBarChart2,
  Flame,
  FlaskConical,
  GitBranch,
  GraduationCap,
  Headphones,
  HeartPulse,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  Microscope,
  Moon,
  Music2,
  Network,
  Pause,
  Search,
  Settings,
  Sun,
  UserCheck,
  UserCircle,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useSound } from '../contexts/SoundContext';
import { useTheme } from '../contexts/ThemeContext';
import { MOTION_DURATION, MOTION_EASE } from '../lib/motion';
import { BrandLogo } from './BrandLogo';
import { CommandPalette } from './CommandPalette';
import { DarkAtmosphericBackdrop } from './visuals/DarkGraphics';
import { Breadcrumbs } from './ui';

interface NavGroup {
  label: string;
  items: { to: string; label: string; icon: React.ReactNode }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
      { to: '/syllabus', label: 'My Learning', icon: <BookOpen className="h-4 w-4" /> },
      { to: '/tutor', label: 'AI Tutor', icon: <GraduationCap className="h-4 w-4" /> },
      { to: '/exam-prep', label: 'Notes Studio', icon: <Wand2 className="h-4 w-4" /> },
      { to: '/pyq', label: 'PYQ Studio', icon: <FileBarChart2 className="h-4 w-4" /> },
    ],
  },
  {
    label: 'Academic Management',
    items: [
      { to: '/planner', label: 'Study Planner', icon: <CalendarClock className="h-4 w-4" /> },
      { to: '/attendance', label: 'Attendance', icon: <UserCheck className="h-4 w-4" /> },
      { to: '/assignments', label: 'Assignments', icon: <CheckSquare className="h-4 w-4" /> },
      { to: '/exam-rescue', label: 'Exam Rescue (48h)', icon: <Flame className="h-4 w-4" /> },
      { to: '/focus', label: 'Focus Studio', icon: <Headphones className="h-4 w-4" /> },
      { to: '/wellbeing', label: 'Academic Wellbeing', icon: <HeartPulse className="h-4 w-4" /> },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { to: '/research', label: 'Research Lab', icon: <Microscope className="h-4 w-4" /> },
      { to: '/knowledge-graph', label: 'Knowledge Graph', icon: <Network className="h-4 w-4" /> },
      { to: '/agents', label: 'AI Agents', icon: <Bot className="h-4 w-4" /> },
      { to: '/digital-twin', label: 'Academic Digital Twin', icon: <GitBranch className="h-4 w-4" /> },
      { to: '/cognitive-memory', label: 'Cognitive Memory', icon: <Brain className="h-4 w-4" /> },
      { to: '/ml-lab', label: 'ML Experiment Lab', icon: <FlaskConical className="h-4 w-4" /> },
    ],
  },
  {
    label: 'Personal',
    items: [
      { to: '/profile', label: 'My Profile & Setup', icon: <UserCircle className="h-4 w-4" /> },
      { to: '/notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
      { to: '/settings', label: 'Settings & Privacy', icon: <Settings className="h-4 w-4" /> },
    ],
  },
];

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profile, logout, wsConnected } = useAuth();
  const { resolved, toggleTheme } = useTheme();
  const { enabled: soundEnabled, setEnabled: setSoundEnabled, ambientPlaying, toggleAmbientPlay } = useSound();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const breadcrumbItems = useMemo(() => {
    for (const grp of NAV_GROUPS) {
      const match = grp.items.find((i) => location.pathname === i.to);
      if (match) {
        return [
          { label: 'EDUVANCE', to: '/dashboard' },
          { label: grp.label },
          { label: match.label },
        ];
      }
    }
    return [{ label: 'EDUVANCE', to: '/dashboard' }, { label: 'Workspace' }];
  }, [location.pathname]);

  const contextLabel = profile
    ? [profile.university || profile.education_level || 'Universal Profile', profile.department || profile.programme]
        .filter(Boolean)
        .join(' · ')
    : '';

  const SidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-4 h-16 border-b border-[var(--edv-border)]">
        <Link to="/dashboard" className="overflow-hidden">
          <BrandLogo showText={!collapsed} size={28} />
        </Link>
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:inline-flex rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                      isActive
                        ? 'bg-[#8B7CFF]/15 text-white border border-[#8B7CFF]/35'
                        : 'text-slate-400 hover:bg-white/5 hover:text-slate-100 border border-transparent'
                    }`
                  }
                >
                  <span className="shrink-0">{item.icon}</span>
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="border-t border-[var(--edv-border)] p-3">
        {!collapsed && profile && (
          <Link
            to="/profile"
            onClick={() => setMobileOpen(false)}
            className="block mb-2 rounded-lg bg-white/[0.03] px-3 py-2 border border-[var(--edv-border)] hover:border-[#8B7CFF]/40 transition-colors"
          >
            <p className="text-xs font-semibold text-white truncate">{profile.full_name}</p>
            <p className="text-[11px] text-slate-400 truncate">{contextLabel || 'Configure institution'}</p>
          </Link>
        )}
        <button
          onClick={() => {
            logout();
            navigate('/auth');
          }}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium text-slate-400 hover:bg-rose-500/10 hover:text-rose-300 transition-colors"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div style={{ backgroundColor: 'var(--edv-bg)', color: 'var(--edv-text)' }} className="relative min-h-screen flex">
      <div className="pointer-events-none fixed inset-0 edv-hero-mesh opacity-60" aria-hidden="true" />
      <DarkAtmosphericBackdrop />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />

      {/* Desktop Sidebar */}
      <aside
        style={{ backgroundColor: 'var(--edv-sidebar)' }}
        className={`relative z-20 hidden lg:flex flex-col shrink-0 border-r border-[var(--edv-border)] transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside style={{ backgroundColor: 'var(--edv-sidebar)' }} className="relative z-10 w-68 max-w-[82vw] border-r border-[var(--edv-border)] h-full">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-400 hover:text-white"
              aria-label="Close navigation drawer"
            >
              <X className="h-5 w-5" />
            </button>
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="relative z-10 flex-1 flex flex-col min-w-0">
        <header
          style={{ backgroundColor: 'var(--edv-bg)' }}
          className="sticky top-0 z-30 h-16 border-b border-[var(--edv-border)] backdrop-blur-xl px-4 sm:px-6 flex items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slate-300 hover:bg-white/5"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden xl:block shrink-0">
              <Breadcrumbs items={breadcrumbItems} />
            </div>
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="flex items-center justify-between gap-3 w-full max-w-md rounded-lg border border-[var(--edv-border)] bg-[var(--edv-surface)] px-3.5 py-2 text-xs text-slate-400 hover:border-[#8B7CFF]/45 transition-colors"
            >
              <span className="flex items-center gap-2 truncate">
                <Search className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Search modules, PYQs, notes, or commands...</span>
              </span>
              <kbd className="hidden sm:inline-block rounded border border-[var(--edv-border)] px-1.5 py-0.5 text-[10px] font-mono">
                Ctrl+K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {profile?.is_demo && (
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-[#F2B45D]/30 bg-[#F2B45D]/10 px-2.5 py-1 text-[11px] font-medium text-[#F2B45D]">
                Sample Workspace
              </span>
            )}
            <span
              className={`hidden md:inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium ${
                wsConnected
                  ? 'border-[#35C98B]/30 bg-[#35C98B]/10 text-[#35C98B]'
                  : 'border-[var(--edv-border)] bg-[var(--edv-surface)] text-slate-400'
              }`}
            >
              <Activity className="h-3 w-3" />
              {wsConnected ? 'Live' : 'Ready'}
            </span>
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="hidden sm:inline-flex rounded-lg border border-[var(--edv-border)] bg-[var(--edv-surface)] p-2 text-slate-300 hover:border-[#8B7CFF]/40"
              aria-label="Quick help & commands"
              title="Command Palette & Help (Ctrl+K)"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={toggleAmbientPlay}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                ambientPlaying
                  ? 'border-[#56C7F2]/45 bg-[#56C7F2]/12 text-[#56C7F2]'
                  : 'border-[var(--edv-border)] bg-[var(--edv-surface)] text-slate-300 hover:border-[#8B7CFF]/40'
              }`}
              aria-label={ambientPlaying ? 'Pause relaxing music' : 'Play relaxing focus music'}
              title={ambientPlaying ? 'Relaxing Music: Playing (click to pause)' : 'Play Relaxing Study Music'}
            >
              {ambientPlaying ? <Pause className="h-3.5 w-3.5" /> : <Music2 className="h-3.5 w-3.5 text-[#8B7CFF]" />}
              <span className="hidden xl:inline">{ambientPlaying ? 'Relaxing' : 'Relax Music'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-surface)] p-2 text-slate-300 hover:border-[#8B7CFF]/40"
              aria-label={soundEnabled ? 'Mute UI feedback sounds' : 'Enable UI feedback sounds'}
              title={soundEnabled ? 'UI Sound: On' : 'UI Sound: Off'}
            >
              {soundEnabled ? <Volume2 className="h-4 w-4 text-[#56C7F2]" /> : <VolumeX className="h-4 w-4 text-slate-400" />}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-surface)] p-2 text-slate-300 hover:border-[#8B7CFF]/40"
              aria-label={`Switch to ${resolved === 'dark' ? 'light' : 'dark'} theme`}
              title={`Theme: ${resolved}`}
            >
              {resolved === 'dark' ? <Sun className="h-4 w-4 text-[#F2B45D]" /> : <Moon className="h-4 w-4 text-[#635BFF]" />}
            </button>
            <Link
              to="/notifications"
              className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-surface)] p-2 text-slate-300 hover:border-[#8B7CFF]/40"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
            </Link>
            <Link
              to="/profile"
              className="hidden sm:inline-flex items-center gap-2 rounded-lg border border-[var(--edv-border)] bg-[var(--edv-surface)] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-[#8B7CFF]/40"
              aria-label="Open academic profile"
            >
              <UserCircle className="h-4 w-4 text-[#8B7CFF]" />
              <span className="max-w-[96px] truncate">{profile?.full_name.split(' ')[0] || 'Profile'}</span>
            </Link>
          </div>
        </header>

        <motion.main
          key={location.pathname}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: MOTION_DURATION.base, ease: MOTION_EASE }}
          className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto"
        >
          {children}
        </motion.main>
      </div>
    </div>
  );
};
