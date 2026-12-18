import React, { useEffect, useState } from 'react';
import { Headphones, Music2, Pause, Play, RotateCcw, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { useSound } from '../contexts/SoundContext';
import { apiFetch } from '../lib/api';
import { AMBIENT_TRACKS, AmbientTrackId } from '../lib/relaxingAudio';
import { FocusBreathingOrb } from '../components/visuals/DarkGraphics';
import { Badge, Button, Card, PageHeader } from '../components/ui';

export const FocusPage: React.FC = () => {
  const {
    ambientTrack,
    ambientPlaying,
    ambientVolume,
    ambientMuted,
    setAmbientTrack,
    toggleAmbientPlay,
    stopAmbient,
    setAmbientVolume,
    setAmbientMuted,
  } = useSound();

  const [mode, setMode] = useState<'pomodoro' | 'deep_work' | 'custom'>('pomodoro');
  const [plannedMinutes, setPlannedMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [activeId, setActiveId] = useState<number | null>(null);
  const [goal, setGoal] = useState('Focused problem solving & revision');
  const [history, setHistory] = useState<any>({ stats: {}, sessions: [] });

  const loadHistory = async () => {
    setHistory(await apiFetch('/api/planning/focus'));
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          if (activeId) {
            void apiFetch(`/api/planning/focus/${activeId}`, {
              method: 'PATCH',
              body: JSON.stringify({ actual_minutes: plannedMinutes, completed: true }),
            }).then(loadHistory);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [running, activeId, plannedMinutes]);

  const startFocus = async () => {
    if (!activeId) {
      const res = await apiFetch('/api/planning/focus', {
        method: 'POST',
        body: JSON.stringify({
          mode,
          planned_minutes: plannedMinutes,
          ambient_sound: ambientTrack,
          session_goal: goal,
        }),
      });
      setActiveId(res.id);
    }
    setRunning(true);
  };

  const resetFocus = async () => {
    setRunning(false);
    if (activeId) {
      const elapsed = Math.max(1, Math.round((plannedMinutes * 60 - secondsLeft) / 60));
      await apiFetch(`/api/planning/focus/${activeId}`, {
        method: 'PATCH',
        body: JSON.stringify({ actual_minutes: elapsed, completed: false }),
      });
      setActiveId(null);
      await loadHistory();
    }
    setSecondsLeft(plannedMinutes * 60);
  };

  const selectTrack = (trackId: AmbientTrackId) => {
    setAmbientTrack(trackId);
    if (trackId !== 'none' && !ambientPlaying) {
      // Explicit user click on a track starts playback softly without needing extra click
      setTimeout(() => toggleAmbientPlay(), 0);
    } else if (trackId === 'none' && ambientPlaying) {
      stopAmbient();
    }
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');
  const activeMeta = AMBIENT_TRACKS.find((t) => t.id === ambientTrack) || AMBIENT_TRACKS[0];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Focus Studio & Relaxing Soundscapes"
        subtitle="Calm deep-work timer paired with procedural Lo-Fi ambient pads, warm ocean waves, and soft rain soundscapes. Keeps playing across pages until paused."
        badge={ambientPlaying ? `Playing · ${activeMeta.name}` : 'Calm Mode'}
      />

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Left: Calm Dark Breathing Timer Stage */}
        <Card className="lg:col-span-7 flex flex-col items-center justify-center py-9 text-center space-y-5">
          <div className="flex flex-wrap justify-center gap-2">
            {[
              { id: 'pomodoro', label: 'Pomodoro (25m)', min: 25 },
              { id: 'deep_work', label: 'Deep Work (50m)', min: 50 },
              { id: 'custom', label: 'Quick Sprint (15m)', min: 15 },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => {
                  setRunning(false);
                  setMode(m.id as any);
                  setPlannedMinutes(m.min);
                  setSecondsLeft(m.min * 60);
                  setActiveId(null);
                }}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-medium border transition-colors ${
                  mode === m.id
                    ? 'border-[#8B7CFF]/45 bg-[#8B7CFF]/15 text-white'
                    : 'border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] text-slate-400 hover:text-white'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <FocusBreathingOrb active={running} musicPlaying={ambientPlaying} />

          <div className="text-5xl sm:text-6xl font-mono font-bold tracking-tight text-white tabular-nums">
            {mm}:{ss}
          </div>

          <input
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            className="w-full max-w-md rounded-lg border border-[var(--edv-border)] bg-[var(--edv-input)] px-3.5 py-2 text-center text-sm text-slate-200"
            placeholder="What are you focusing on?"
          />

          <div className="flex items-center gap-3">
            {!running ? (
              <Button onClick={startFocus}>
                <Play className="h-4 w-4" /> Start Focus
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => setRunning(false)}>
                <Pause className="h-4 w-4" /> Pause Timer
              </Button>
            )}
            <Button variant="ghost" onClick={resetFocus}>
              <RotateCcw className="h-4 w-4" /> End / Reset
            </Button>
          </div>
        </Card>

        {/* Right: Relaxing Music Selector + Stats */}
        <div className="lg:col-span-5 space-y-6">
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white font-display flex items-center gap-2">
                <Music2 className="h-4 w-4 text-[#56C7F2]" /> Relaxing Ambient Music
              </h3>
              <Badge tone={ambientPlaying ? 'emerald' : 'slate'}>
                {ambientPlaying ? 'Playing' : 'Ready'}
              </Badge>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Royalty-free synthesized music &amp; calm nature textures (warm Lo-Fi pads, deep harmonics, rain chimes, ocean waves). Never autoplays.
            </p>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {AMBIENT_TRACKS.map((track) => {
                const selected = ambientTrack === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    onClick={() => selectTrack(track.id)}
                    className={`w-full text-left rounded-lg border px-3 py-2.5 transition-colors flex items-center justify-between gap-2 ${
                      selected
                        ? 'border-[#8B7CFF]/50 bg-[#8B7CFF]/12 text-white'
                        : 'border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] text-slate-300 hover:border-[#8B7CFF]/30'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate flex items-center gap-1.5">
                        {selected && ambientPlaying && <Sparkles className="h-3 w-3 text-[#56C7F2] shrink-0" />}
                        {track.name}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">{track.subtitle}</p>
                    </div>
                    <Badge tone={track.category === 'Relax Music' ? 'violet' : track.category === 'Calm Nature' ? 'cyan' : 'slate'}>
                      {track.category}
                    </Badge>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2.5 pt-2 border-t border-[var(--edv-border)]">
              <Button
                variant="secondary"
                disabled={ambientTrack === 'none'}
                onClick={toggleAmbientPlay}
                className="flex-1 text-xs"
              >
                {ambientPlaying ? <><Pause className="h-3.5 w-3.5" /> Pause Music</> : <><Play className="h-3.5 w-3.5" /> Play Relaxing Music</>}
              </Button>
              <button
                type="button"
                onClick={() => setAmbientMuted(!ambientMuted)}
                className="rounded-lg border border-[var(--edv-border)] bg-[var(--edv-bg-secondary)] p-2 text-slate-300 hover:border-[#8B7CFF]/40"
                aria-label={ambientMuted ? 'Unmute music' : 'Mute music'}
              >
                {ambientMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>

            <div className="flex items-center gap-3">
              <Headphones className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <input
                type="range"
                min={0.05}
                max={0.85}
                step={0.05}
                value={ambientVolume}
                onChange={(e) => setAmbientVolume(Number(e.target.value))}
                className="w-full accent-[#8B7CFF]"
                aria-label="Relaxing music volume"
              />
              <span className="text-[11px] font-mono text-slate-400 w-9 text-right">
                {Math.round((ambientVolume / 0.85) * 100)}%
              </span>
            </div>
          </Card>

          <Card className="space-y-3">
            <h3 className="text-sm font-semibold text-white font-display">Focus Metrics</h3>
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="rounded-lg bg-[var(--edv-bg-secondary)] p-3 border border-[var(--edv-border)]">
                <p className="text-[11px] text-slate-400">Completed</p>
                <p className="text-xl font-bold text-white font-mono">{history.stats.completed_sessions || 0}</p>
              </div>
              <div className="rounded-lg bg-[var(--edv-bg-secondary)] p-3 border border-[var(--edv-border)]">
                <p className="text-[11px] text-slate-400">Minutes (7d)</p>
                <p className="text-xl font-bold text-[#56C7F2] font-mono">{history.stats.total_minutes_7d || 0}</p>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
