// Tasks P10-F4-T1: engine, wind and city sound from Web Audio oscillators and noise; no audio files (card C7 = A).
// Without an AudioContext (Node, old browsers) every call is a silent no-op.
import { createRng } from '../core';
import { mixFor, type AudioInput, type AudioMix } from './mix';

export interface AudioState {
  /** The browser is really playing the graph (it refuses before the first key or click). */
  running: boolean;
  muted: boolean;
  /** Master volume 0..1, also while muted. */
  volume: number;
  /** The last mix asked for; null before the first `update`. */
  mix: AudioMix | null;
}

export interface CarAudio {
  /** Builds and starts the graph; call it from a key or click handler. Safe to call again. */
  start(): void;
  /** Once per rendered frame. */
  update(input: AudioInput): void;
  setMuted(muted: boolean): void;
  /** Stops the sound while the game does not run (hidden tab), without touching `muted`. */
  setPaused(paused: boolean): void;
  state(): AudioState;
  dispose(): void;
}

const SMOOTH_S = 0.07; // time constant of every change, so 30 updates a second do not click
const NOISE_S = 2;

interface Graph {
  ctx: AudioContext;
  master: GainNode;
  apply(mix: AudioMix): void;
}

function buildGraph(ctx: AudioContext, level: number): Graph {
  const master = ctx.createGain();
  master.gain.value = level;
  master.connect(ctx.destination);

  const gain = (): GainNode => {
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(master);
    return g;
  };
  const filter = (type: BiquadFilterType, hz: number, q: number, to: AudioNode): BiquadFilterNode => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    f.connect(to);
    return f;
  };

  // engine: a saw at the firing note and a square one octave down, through one low-pass
  const engineGain = gain();
  const engineFilter = filter('lowpass', 300, 0.8, engineGain);
  const engineOsc = ([['sawtooth', 1], ['square', 0.5]] as const).map(([type, ratio]) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.connect(engineFilter);
    o.start();
    return { o, ratio };
  });

  // wind and city: the same noise loop through two filters
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * NOISE_S), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  const random = createRng(1);
  for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  const windGain = gain();
  const windFilter = filter('bandpass', 400, 0.6, windGain);
  const cityGain = gain();
  noise.connect(windFilter);
  noise.connect(filter('lowpass', 240, 0.4, cityGain));
  noise.start();

  return {
    ctx,
    master,
    apply(m) {
      const set = (p: AudioParam, v: number): void => void p.setTargetAtTime(v, ctx.currentTime, SMOOTH_S);
      for (const { o, ratio } of engineOsc) set(o.frequency, m.engineHz * ratio);
      set(engineFilter.frequency, m.engineCutoffHz);
      set(engineGain.gain, m.engineGain);
      set(windFilter.frequency, m.windHz);
      set(windGain.gain, m.windGain);
      set(cityGain.gain, m.cityGain);
    },
  };
}

/** `volume` is the master level, 0..1. `createContext` is for tests; null = this platform has no audio. */
export function createCarAudio(
  volume: number,
  createContext: () => AudioContext | null = () => (typeof AudioContext === 'undefined' ? null : new AudioContext()),
): CarAudio {
  let graph: Graph | null = null;
  let muted = false;
  let paused = false;
  let disposed = false;
  let mix: AudioMix | null = null;
  // `resume` and `suspend` reject when the context closes meanwhile; there is nothing to do about it then
  const sync = (): void => void (paused ? graph?.ctx.suspend() : graph?.ctx.resume())?.catch(() => {});

  return {
    start() {
      if (disposed) return;
      if (!graph) {
        const ctx = createContext();
        if (!ctx) return;
        graph = buildGraph(ctx, muted ? 0 : volume);
        if (mix) graph.apply(mix);
      }
      if (graph.ctx.state !== 'running') sync();
    },
    update(input) {
      mix = mixFor(input);
      graph?.apply(mix);
    },
    setMuted(m) {
      muted = m;
      if (graph) graph.master.gain.setTargetAtTime(muted ? 0 : volume, graph.ctx.currentTime, SMOOTH_S);
    },
    setPaused(p) {
      paused = p;
      sync();
    },
    state: () => ({ running: graph?.ctx.state === 'running', muted, volume, mix: mix && { ...mix } }),
    dispose() {
      disposed = true;
      graph?.ctx.close().catch(() => {});
      graph = null;
    },
  };
}
