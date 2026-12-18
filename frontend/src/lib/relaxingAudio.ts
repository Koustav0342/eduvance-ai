/**
 * Royalty-Free Procedural Relaxing Music & Calm Soundscape Engine (Web Audio API)
 * Never autoplays; starts only on explicit user action with smooth fade-in/out.
 */

export type AmbientTrackId =
  | 'none'
  | 'lofi_pads'
  | 'cosmic_theta'
  | 'gentle_rain_chimes'
  | 'ocean_swell'
  | 'night_breeze'
  | 'warm_brown';

export interface AmbientTrackMeta {
  id: AmbientTrackId;
  name: string;
  subtitle: string;
  category: 'Relax Music' | 'Calm Nature' | 'Silent';
}

export const AMBIENT_TRACKS: AmbientTrackMeta[] = [
  { id: 'lofi_pads', name: 'Midnight Lo-Fi Ambient Pads', subtitle: 'Warm Cmaj9–Am9–Fmaj9 synth chords & soft pentatonic bells', category: 'Relax Music' },
  { id: 'cosmic_theta', name: 'Deep Obsidian Harmony', subtitle: 'Soothing layered harmonic drone with slow breathing filter', category: 'Relax Music' },
  { id: 'gentle_rain_chimes', name: 'Soft Rain & Wind Chimes', subtitle: 'Velvet rainfall paired with sparse peaceful chimes', category: 'Calm Nature' },
  { id: 'ocean_swell', name: 'Calm Midnight Ocean Waves', subtitle: 'Slow organic tidal swell filtered for deep relaxation', category: 'Calm Nature' },
  { id: 'night_breeze', name: 'Quiet Forest Night Breeze', subtitle: 'Warm gentle night air modulation', category: 'Calm Nature' },
  { id: 'warm_brown', name: 'Velvet Warm Brown Noise', subtitle: 'Sub-420Hz soft acoustic blanket', category: 'Calm Nature' },
  { id: 'none', name: 'Silence (Off)', subtitle: 'No background audio', category: 'Silent' },
];

// Cmaj9 -> Am9 -> Fmaj9 -> G6 voicings (Hz) for lush warm ambient chords
const CHORD_PROGRESSION: number[][] = [
  [130.81, 196.0, 246.94, 293.66, 329.63], // C3 G3 B3 D4 E4
  [110.0, 164.81, 246.94, 261.63, 329.63], // A2 E3 B3 C4 E4
  [174.61, 220.0, 261.63, 329.63, 392.0],  // F3 A3 C4 E4 G4
  [146.83, 196.0, 246.94, 293.66, 329.63], // D3 G3 B3 D4 E4
];

const PENTATONIC_BELLS = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

export class RelaxingAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private cleanupFns: Array<() => void> = [];
  private timers: number[] = [];
  private activeTrack: AmbientTrackId = 'none';

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public start(track: AmbientTrackId, volume: number, muted: boolean): boolean {
    this.stop();
    if (track === 'none') return false;

    try {
      const ctx = this.ensureContext();
      const master = ctx.createGain();
      const targetVol = muted ? 0 : Math.max(0, Math.min(0.85, volume));
      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      master.gain.linearRampToValueAtTime(targetVol, ctx.currentTime + 0.9);
      master.connect(ctx.destination);
      this.masterGain = master;
      this.activeTrack = track;

      if (track === 'lofi_pads') {
        this.buildLofiPads(ctx, master);
      } else if (track === 'cosmic_theta') {
        this.buildCosmicDrone(ctx, master);
      } else if (track === 'gentle_rain_chimes') {
        this.buildFilteredNoise(ctx, master, 1150, 0.42);
        this.buildSoftChimes(ctx, master, 3800, 0.14);
      } else if (track === 'ocean_swell') {
        this.buildOceanWaves(ctx, master);
      } else if (track === 'night_breeze') {
        this.buildFilteredNoise(ctx, master, 680, 0.36, 0.12);
      } else if (track === 'warm_brown') {
        this.buildFilteredNoise(ctx, master, 360, 0.48);
      }

      return true;
    } catch {
      this.stop();
      return false;
    }
  }

  public setGain(volume: number, muted: boolean): void {
    if (!this.ctx || !this.masterGain) return;
    const target = muted ? 0.0001 : Math.max(0.0001, Math.min(0.85, volume));
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.15);
  }

  public stop(): void {
    for (const t of this.timers) {
      window.clearInterval(t);
    }
    this.timers = [];
    for (const fn of this.cleanupFns) {
      try {
        fn();
      } catch {
        // ignore stop error
      }
    }
    this.cleanupFns = [];
    try {
      this.masterGain?.disconnect();
    } catch {
      // ignore
    }
    this.masterGain = null;
    this.activeTrack = 'none';
  }

  public getTrack(): AmbientTrackId {
    return this.activeTrack;
  }

  private buildLofiPads(ctx: AudioContext, dest: AudioNode): void {
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 620;
    padFilter.Q.value = 0.7;

    const padBus = ctx.createGain();
    padBus.gain.value = 0.24;
    padBus.connect(padFilter);
    padFilter.connect(dest);

    let chordIdx = 0;

    const playChord = () => {
      const notes = CHORD_PROGRESSION[chordIdx % CHORD_PROGRESSION.length];
      chordIdx += 1;
      const now = ctx.currentTime;
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc2.type = 'sine';
        osc.frequency.value = freq;
        osc2.frequency.value = freq * 1.003; // gentle warm chorus detune

        const notePeak = i === 0 ? 0.22 : 0.14;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(notePeak, now + 2.2);
        g.gain.setValueAtTime(notePeak, now + 4.8);
        g.gain.linearRampToValueAtTime(0.0001, now + 7.6);

        osc.connect(g);
        osc2.connect(g);
        g.connect(padBus);
        osc.start(now);
        osc2.start(now);
        osc.stop(now + 7.8);
        osc2.stop(now + 7.8);
      });
    };

    playChord();
    const chordTimer = window.setInterval(playChord, 6600);
    this.timers.push(chordTimer);

    // Subtle soft felt-piano / harp chime melody
    this.buildSoftChimes(ctx, dest, 2800, 0.11);
    this.cleanupFns.push(() => {
      padBus.disconnect();
      padFilter.disconnect();
    });
  }

  private buildCosmicDrone(ctx: AudioContext, dest: AudioNode): void {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 460;

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 180;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    const bus = ctx.createGain();
    bus.gain.value = 0.2;
    bus.connect(filter);
    filter.connect(dest);

    const freqs = [110, 164.81, 220, 277.18, 329.63];
    const oscs: OscillatorNode[] = [];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f * (1 + (idx - 2) * 0.0012);
      g.gain.value = idx === 0 ? 0.35 : 0.16;
      osc.connect(g);
      g.connect(bus);
      osc.start();
      oscs.push(osc);
    });
    lfo.start();

    this.cleanupFns.push(() => {
      oscs.forEach((o) => o.stop());
      lfo.stop();
      bus.disconnect();
      filter.disconnect();
    });
  }

  private buildSoftChimes(ctx: AudioContext, dest: AudioNode, intervalMs: number, level: number): void {
    const chimeFilter = ctx.createBiquadFilter();
    chimeFilter.type = 'lowpass';
    chimeFilter.frequency.value = 1800;
    chimeFilter.connect(dest);

    const triggerChime = () => {
      if (Math.random() < 0.25) return; // organic spacing
      const now = ctx.currentTime;
      const freq = PENTATONIC_BELLS[Math.floor(Math.random() * PENTATONIC_BELLS.length)];
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(level, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 3.2);
      osc.connect(g);
      g.connect(chimeFilter);
      osc.start(now);
      osc.stop(now + 3.4);
    };

    const t = window.setInterval(triggerChime, intervalMs);
    this.timers.push(t);
    this.cleanupFns.push(() => chimeFilter.disconnect());
  }

  private buildFilteredNoise(
    ctx: AudioContext,
    dest: AudioNode,
    cutoffHz: number,
    gainLevel: number,
    swayHz = 0,
  ): void {
    const bufferSize = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = lastOut * 3.1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoffHz;

    let lfo: OscillatorNode | null = null;
    if (swayHz > 0) {
      lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = swayHz;
      lfoGain.gain.value = cutoffHz * 0.25;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();
    }

    const g = ctx.createGain();
    g.gain.value = gainLevel;

    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    src.start();

    this.cleanupFns.push(() => {
      src.stop();
      lfo?.stop();
      filter.disconnect();
      g.disconnect();
    });
  }

  private buildOceanWaves(ctx: AudioContext, dest: AudioNode): void {
    const bufferSize = ctx.sampleRate * 5;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2) * 0.45;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 520;

    const waveGain = ctx.createGain();
    waveGain.gain.value = 0.34;

    const lfo = ctx.createOscillator();
    const lfoAmp = ctx.createGain();
    const lfoFilter = ctx.createGain();
    lfo.frequency.value = 0.085; // ~12-second soothing ocean swell cycle
    lfoAmp.gain.value = 0.22;
    lfoFilter.gain.value = 340;
    lfo.connect(lfoAmp);
    lfo.connect(lfoFilter);
    lfoAmp.connect(waveGain.gain);
    lfoFilter.connect(filter.frequency);

    src.connect(filter);
    filter.connect(waveGain);
    waveGain.connect(dest);
    src.start();
    lfo.start();

    this.cleanupFns.push(() => {
      src.stop();
      lfo.stop();
      filter.disconnect();
      waveGain.disconnect();
    });
  }
}
