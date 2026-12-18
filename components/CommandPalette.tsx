import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Bot,
  Brain,
  CalendarClock,
  CheckSquare,
  Compass,
  FileBarChart2,
  Flame,
  FlaskConical,
  GitBranch,
  GraduationCap,
  Headphones,
  HeartPulse,
  LayoutDashboard,
  Microscope,
  Moon,
  Network,
  Search,
  Settings,
  Sparkles,
  Sun,
  UserCheck,
} from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

interface CommandItem {
  id: string;
  label: string;
  section: string;
  keywords: string;
  icon: React.ReactNode;
  shortcut?: string;
  action: () => void;
}

export const CommandPalette: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const navigate = useNavigate();
  const { resolved, toggleTheme } = useTheme();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const items: CommandItem[] = useMemo(() => {
    const go = (path: string) => () => {
      navigate(path);
      onClose();
    };
    return [
      { id: 'exam-prep', label: 'Notes Studio & Exam Generator', section: 'Workspace', keywords: 'notes pyq recommendations rubric', icon: <Sparkles className="h-4 w-4 text-[#8B7CFF]" />, shortcut: 'G E', action: go('/exam-prep') },
      { id: 'dashboard', label: 'Command Center Overview', section: 'Workspace', keywords: 'overview home dashboard', icon: <LayoutDashboard className="h-4 w-4 text-[#56C7F2]" />, shortcut: 'G D', action: go('/dashboard') },
      { id: 'pyq', label: 'PYQ Studio & Analytics', section: 'Workspace', keywords: 'previous year question papers ocr', icon: <FileBarChart2 className="h-4 w-4 text-[#8B7CFF]" />, action: go('/pyq') },
      { id: 'rescue', label: 'Exam Rescue (48h Triage)', section: 'Academic Management', keywords: 'emergency two night triage', icon: <Flame className="h-4 w-4 text-[#F2B45D]" />, action: go('/exam-rescue') },
      { id: 'syllabus', label: 'My Learning & Syllabus', section: 'Workspace', keywords: 'units topics pdf courses', icon: <BookOpen className="h-4 w-4 text-[#56C7F2]" />, action: go('/syllabus') },
      { id: 'planner', label: 'Study Planner & Recovery', section: 'Academic Management', keywords: 'schedule timetable ortools', icon: <CalendarClock className="h-4 w-4 text-[#35C98B]" />, action: go('/planner') },
      { id: 'attendance', label: 'Attendance Intelligence', section: 'Academic Management', keywords: 'classes threshold csv calculator', icon: <UserCheck className="h-4 w-4 text-[#56C7F2]" />, action: go('/attendance') },
      { id: 'assignments', label: 'Assignments & Deadlines', section: 'Academic Management', keywords: 'labs due tasks', icon: <CheckSquare className="h-4 w-4 text-[#F2B45D]" />, action: go('/assignments') },
      { id: 'tutor', label: 'AI Tutor (Source-Grounded RAG)', section: 'Workspace', keywords: 'ask notes citations multilingual', icon: <GraduationCap className="h-4 w-4 text-[#8B7CFF]" />, action: go('/tutor') },
      { id: 'agents', label: 'AI Agents Orchestrator', section: 'Intelligence', keywords: 'orchestrator approvals logs', icon: <Bot className="h-4 w-4 text-[#35C98B]" />, action: go('/agents') },
      { id: 'cognitive', label: 'Cognitive Memory (BKT + SM-2)', section: 'Intelligence', keywords: 'spaced repetition flashcards', icon: <Brain className="h-4 w-4 text-[#8B7CFF]" />, action: go('/cognitive-memory') },
      { id: 'focus', label: 'Focus Studio & Pomodoro', section: 'Academic Management', keywords: 'timer rain white noise', icon: <Headphones className="h-4 w-4 text-[#56C7F2]" />, action: go('/focus') },
      { id: 'wellbeing', label: 'Academic Wellbeing', section: 'Academic Management', keywords: 'workload balance survey', icon: <HeartPulse className="h-4 w-4 text-[#F27685]" />, action: go('/wellbeing') },
      { id: 'research', label: 'Research Lab (OpenAlex / arXiv)', section: 'Intelligence', keywords: 'openalex arxiv crossref papers', icon: <Microscope className="h-4 w-4 text-[#56C7F2]" />, action: go('/research') },
      { id: 'kg', label: 'Academic Knowledge Graph', section: 'Intelligence', keywords: 'prerequisites graph networkx', icon: <Network className="h-4 w-4 text-[#8B7CFF]" />, action: go('/knowledge-graph') },
      { id: 'twin', label: 'Academic Digital Twin', section: 'Intelligence', keywords: 'simulate causal scenarios', icon: <GitBranch className="h-4 w-4 text-[#8B7CFF]" />, action: go('/digital-twin') },
      { id: 'mllab', label: 'ML Experiment Lab', section: 'Intelligence', keywords: 'clustering pca benchmarks', icon: <FlaskConical className="h-4 w-4 text-[#35C98B]" />, action: go('/ml-lab') },
      { id: 'insights', label: 'Learning Insights Network', section: 'Intelligence', keywords: 'cohort privacy opt-in', icon: <Compass className="h-4 w-4 text-[#56C7F2]" />, action: go('/insights-network') },
      { id: 'settings', label: 'Settings & Privacy Controls', section: 'Personal', keywords: 'consent export delete theme', icon: <Settings className="h-4 w-4 text-slate-400" />, action: go('/settings') },
      {
        id: 'toggle-theme',
        label: `Switch to ${resolved === 'dark' ? 'Light' : 'Dark'} Theme`,
        section: 'Actions',
        keywords: 'theme dark light appearance mode',
        icon: resolved === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-violet-400" />,
        shortcut: 'Theme',
        action: () => {
          toggleTheme();
          onClose();
        },
      },
    ];
  }, [navigate, onClose, resolved, toggleTheme]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.section.toLowerCase().includes(q) ||
        i.keywords.toLowerCase().includes(q),
    );
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].action();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, filtered, activeIndex, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center pt-[12vh] px-4" role="dialog" aria-modal="true" aria-label="Command Palette">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-xl glass-panel rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-3.5">
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages, AI Exam Prep, PYQs, or toggle theme..."
            className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
          />
          <kbd className="rounded-md border border-white/15 px-1.5 py-0.5 text-[10px] font-mono text-slate-400">ESC</kbd>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">No matching commands.</p>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                onClick={item.action}
                onMouseEnter={() => setActiveIndex(idx)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${
                  idx === activeIndex ? 'bg-violet-600/20 text-white border border-violet-500/30' : 'text-slate-300 border border-transparent hover:bg-white/5'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  {item.icon}
                  <span className="truncate font-medium">{item.label}</span>
                </span>
                <span className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] text-slate-400">{item.section}</span>
                  {item.shortcut && (
                    <kbd className="rounded border border-white/10 px-1.5 py-0.5 text-[10px] font-mono text-slate-400">
                      {item.shortcut}
                    </kbd>
                  )}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
