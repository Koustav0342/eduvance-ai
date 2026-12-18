import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AmbientTrackId, RelaxingAudioEngine } from '../lib/relaxingAudio';

interface SoundContextValue {
  enabled: boolean;
  volume: number;
  setEnabled: (val: boolean) => void;
  setVolume: (val: number) => void;
  playTone: (kind: 'success' | 'click' | 'notify') => void;
  // Persistent user-controlled relaxing background music
  ambientTrack: AmbientTrackId;
  ambientPlaying: boolean;
  ambientVolume: number;
  ambientMuted: boolean;
  setAmbientTrack: (track: AmbientTrackId) => void;
  toggleAmbientPlay: () => void;
  stopAmbient: () => void;
  setAmbientVolume: (v: number) => void;
  setAmbientMuted: (m: boolean) => void;
}

const SoundContext = createContext<SoundContextValue | null>(null);
const KEY_ENABLED = 'eduvance_ui_sound_enabled';
const KEY_VOLUME = 'eduvance_ui_sound_volume';
const KEY_AMBIENT_TRACK = 'eduvance_ambient_track';
const KEY_AMBIENT_VOL = 'eduvance_ambient_vol';

export const SoundProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Strictly disabled by default — never autoplays sound
  const [enabled, setEnabledState] = useState<boolean>(() => localStorage.getItem(KEY_ENABLED) === 'true');
  const [volume, setVolumeState] = useState<number>(() => {
    const v = Number(localStorage.getItem(KEY_VOLUME));
    return Number.isFinite(v) && v >= 0 && v <= 1 ? v : 0.2;
  });
  const [ambientTrack, setAmbientTrackState] = useState<AmbientTrackId>(() => {
    const saved = localStorage.getItem(KEY_AMBIENT_TRACK) as AmbientTrackId | null;
    return saved || 'lofi_pads';
  });
  const [ambientPlaying, setAmbientPlaying] = useState(false);
  const [ambientVolume, setAmbientVolumeState] = useState<number>(() => {
    const v = Number(localStorage.getItem(KEY_AMBIENT_VOL));
    return Number.isFinite(v) && v > 0 && v <= 0.85 ? v : 0.35;
  });
  const [ambientMuted, setAmbientMutedState] = useState(false);

  const ctxRef = useRef<AudioContext | null>(null);
  const engineRef = useRef<RelaxingAudioEngine | null>(null);

  useEffect(() => {
    engineRef.current = new RelaxingAudioEngine();
    return () => {
      engineRef.current?.stop();
    };
  }, []);

  const setEnabled = (val: boolean) => {
    setEnabledState(val);
    localStorage.setItem(KEY_ENABLED, String(val));
  };

  const setVolume = (val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    setVolumeState(clamped);
    localStorage.setItem(KEY_VOLUME, String(clamped));
  };

  const playTone = useCallback(
    (kind: 'success' | 'click' | 'notify') => {
      if (!enabled || volume <= 0.01) return;
      try {
        const Ctx = window.AudioContext || (window as any).webkitAudioContext;
        if (!Ctx) return;
        if (!ctxRef.current) ctxRef.current = new Ctx();
        const ctx = ctxRef.current;
        if (ctx.state === 'suspended') void ctx.resume();

        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';

        // Warm pentatonic marimba chimes rather than sharp electronic beeps
        if (kind === 'success') {
          osc.frequency.setValueAtTime(392.0, now);
          osc.frequency.exponentialRampToValueAtTime(523.25, now + 0.16);
        } else if (kind === 'notify') {
          osc.frequency.setValueAtTime(523.25, now);
          osc.frequency.exponentialRampToValueAtTime(440.0, now + 0.16);
        } else {
          osc.frequency.setValueAtTime(329.63, now);
        }

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(volume * 0.12, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + (kind === 'click' ? 0.07 : 0.24));

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.26);
      } catch {
        // AudioContext blocked or unavailable
      }
    },
    [enabled, volume],
  );

  const setAmbientTrack = useCallback(
    (track: AmbientTrackId) => {
      setAmbientTrackState(track);
      localStorage.setItem(KEY_AMBIENT_TRACK, track);
      if (ambientPlaying) {
        if (track === 'none') {
          engineRef.current?.stop();
          setAmbientPlaying(false);
        } else {
          const ok = engineRef.current?.start(track, ambientVolume, ambientMuted) ?? false;
          setAmbientPlaying(ok);
        }
      }
    },
    [ambientMuted, ambientPlaying, ambientVolume],
  );

  const toggleAmbientPlay = useCallback(() => {
    if (!engineRef.current) return;
    if (ambientPlaying) {
      engineRef.current.stop();
      setAmbientPlaying(false);
      return;
    }
    const targetTrack = ambientTrack === 'none' ? 'lofi_pads' : ambientTrack;
    if (targetTrack !== ambientTrack) {
      setAmbientTrackState(targetTrack);
      localStorage.setItem(KEY_AMBIENT_TRACK, targetTrack);
    }
    const ok = engineRef.current.start(targetTrack, ambientVolume, ambientMuted);
    setAmbientPlaying(ok);
  }, [ambientMuted, ambientPlaying, ambientTrack, ambientVolume]);

  const stopAmbient = useCallback(() => {
    engineRef.current?.stop();
    setAmbientPlaying(false);
  }, []);

  const setAmbientVolume = useCallback(
    (v: number) => {
      const clamped = Math.max(0.05, Math.min(0.85, v));
      setAmbientVolumeState(clamped);
      localStorage.setItem(KEY_AMBIENT_VOL, String(clamped));
      engineRef.current?.setGain(clamped, ambientMuted);
    },
    [ambientMuted],
  );

  const setAmbientMuted = useCallback(
    (m: boolean) => {
      setAmbientMutedState(m);
      engineRef.current?.setGain(ambientVolume, m);
    },
    [ambientVolume],
  );

  return (
    <SoundContext.Provider
      value={{
        enabled,
        volume,
        setEnabled,
        setVolume,
        playTone,
        ambientTrack,
        ambientPlaying,
        ambientVolume,
        ambientMuted,
        setAmbientTrack,
        toggleAmbientPlay,
        stopAmbient,
        setAmbientVolume,
        setAmbientMuted,
      }}
    >
      {children}
    </SoundContext.Provider>
  );
};

export function useSound(): SoundContextValue {
  const ctx = useContext(SoundContext);
  if (!ctx) throw new Error('useSound must be used inside SoundProvider');
  return ctx;
}
