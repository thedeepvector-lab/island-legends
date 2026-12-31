import type { Settings } from "@/shared/types";

/** All sound is synthesised with the Web Audio API: no audio files to download. */
export class GameAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode; private music!: GainNode; private amb!: GainNode; private fx!: GainNode;
  private waves!: GainNode; private night!: GainNode;
  private timer: ReturnType<typeof setInterval> | null = null;
  private step = 0;
  private vol = { master: 0.8, music: 0.5, ambience: 0.7, effects: 0.8 };
  isNight = false; atSea = false;

  /** Browsers only allow sound after a tap or key press, so this is called from the first input. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === "suspended") void this.ctx.resume(); return; }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    this.master = c.createGain(); this.master.connect(c.destination);
    this.music = c.createGain(); this.amb = c.createGain(); this.fx = c.createGain();
    for (const g of [this.music, this.amb, this.fx]) g.connect(this.master);
    // Waves: looping noise through a slowly breathing low-pass filter.
    const buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = buf.getChannelData(0);
    let last = 0; for (let i = 0; i < d.length; i++) { last = (last + (Math.random() * 2 - 1) * 0.08) * 0.985; d[i] = last * 3; }
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 500;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.13; lg.gain.value = 260; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    this.waves = c.createGain(); this.waves.gain.value = 0.5; src.connect(lp); lp.connect(this.waves); this.waves.connect(this.amb); src.start();
    this.night = c.createGain(); this.night.gain.value = 0; this.night.connect(this.amb);
    this.apply();
    this.timer = setInterval(() => this.tick(), 420);
  }
  setVolumes(s: Pick<Settings, "master" | "music" | "ambience" | "effects">) { this.vol = { master: s.master, music: s.music, ambience: s.ambience, effects: s.effects }; this.apply(); }
  private apply() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.vol.master, t, 0.05); this.music.gain.setTargetAtTime(this.vol.music * 0.5, t, 0.05);
    this.amb.gain.setTargetAtTime(this.vol.ambience * 0.5, t, 0.05); this.fx.gain.setTargetAtTime(this.vol.effects, t, 0.05);
  }
  private tone(freq: number, dur: number, out: GainNode, type: OscillatorType = "sine", vol = 0.2, when = 0, slide = 0) {
    const c = this.ctx; if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + when;
    o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
  }
  private noise(dur: number, freq: number, vol = 0.25, when = 0) {
    const c = this.ctx; if (!c) return;
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = buf; f.type = "bandpass"; f.frequency.value = freq; f.Q.value = 0.8; g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(this.fx); s.start(c.currentTime + when);
  }
  /** Gentle generative music (pentatonic plucks) plus birds by day and crickets by night. */
  private tick() {
    const c = this.ctx; if (!c || c.state !== "running") return;
    this.step++;
    const scale = this.isNight ? [220, 261.6, 293.7, 349.2, 392, 440] : [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3];
    if (this.step % 2 === 0 && Math.random() < 0.55) this.tone(scale[Math.floor(Math.random() * scale.length)] * (Math.random() < 0.25 ? 2 : 1), 1.6, this.music, "triangle", 0.09);
    if (this.step % 16 === 0) { const root = this.isNight ? 110 : 130.8; this.tone(root, 6, this.music, "sine", 0.07); this.tone(root * 1.5, 6, this.music, "sine", 0.04); }
    if (!this.isNight && !this.atSea && Math.random() < 0.07) { const f = 2200 + Math.random() * 1400; this.tone(f, 0.12, this.amb, "sine", 0.05, 0, 500); this.tone(f * 1.1, 0.1, this.amb, "sine", 0.05, 0.16, -400); }
    if (this.isNight && !this.atSea && this.step % 2 === 0) { this.tone(4200, 0.05, this.amb, "square", 0.012); this.tone(4200, 0.05, this.amb, "square", 0.012, 0.09); }
    this.waves.gain.setTargetAtTime(this.atSea ? 0.9 : 0.5, c.currentTime, 0.5);
  }
  sfx(name: "gather" | "chop" | "mine" | "pop" | "craft" | "place" | "discover" | "quest" | "error" | "splash" | "bite" | "click" | "sail" | "steam" | "water" | "step" | "good" | "open" | "puzzle" | "gate") {
    if (!this.ctx) return;
    const f = this.fx;
    switch (name) {
      case "gather": this.noise(0.12, 1800, 0.2); break;
      case "chop": this.noise(0.09, 700, 0.4); this.tone(140, 0.1, f, "square", 0.12); break;
      case "mine": this.tone(1500, 0.08, f, "triangle", 0.18); this.noise(0.06, 3000, 0.2); break;
      case "pop": this.tone(660, 0.12, f, "sine", 0.2, 0, 400); break;
      case "craft": this.tone(523, 0.12, f, "triangle", 0.2); this.tone(784, 0.2, f, "triangle", 0.2, 0.1); break;
      case "place": this.tone(180, 0.15, f, "sine", 0.3, 0, -80); this.noise(0.08, 500, 0.25); break;
      case "discover": [523, 659, 784, 1047].forEach((n, i) => this.tone(n, 0.3, f, "triangle", 0.16, i * 0.09)); break;
      case "quest": [392, 523, 659, 784, 1047].forEach((n, i) => this.tone(n, 0.45, f, "triangle", 0.18, i * 0.11)); this.tone(1319, 0.8, f, "sine", 0.12, 0.6); break;
      case "error": this.tone(200, 0.18, f, "square", 0.08, 0, -60); break;
      case "splash": this.noise(0.35, 900, 0.35); break;
      case "bite": this.tone(988, 0.1, f, "square", 0.12); this.tone(1319, 0.2, f, "square", 0.12, 0.1); break;
      case "click": this.tone(900, 0.04, f, "sine", 0.1); break;
      case "open": this.tone(440, 0.08, f, "sine", 0.12, 0, 220); break;
      case "sail": this.noise(1.2, 400, 0.3); break;
      case "steam": this.noise(0.7, 2600, 0.3); break;
      case "water": this.noise(0.5, 1400, 0.2); this.noise(0.4, 2400, 0.12, 0.15); break;
      case "step": this.noise(0.04, 300, 0.05); break;
      case "good": this.tone(659, 0.12, f, "sine", 0.16); this.tone(988, 0.2, f, "sine", 0.16, 0.08); break;
      case "puzzle": this.tone(587, 0.5, f, "sine", 0.2); this.tone(880, 0.6, f, "sine", 0.12, 0.05); break;
      case "gate": [196, 294, 392, 587, 784, 1175].forEach((n, i) => this.tone(n, 2.2, f, "sine", 0.14, i * 0.22)); break;
    }
  }
  dispose() { if (this.timer) clearInterval(this.timer); void this.ctx?.close(); this.ctx = null; }
}
