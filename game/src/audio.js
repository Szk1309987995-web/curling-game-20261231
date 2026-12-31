// Frostline Curling — every sound is synthesized live with Web Audio.
// No audio files: the slide whoosh, brush swish, stone click, score chime
// and the quiet rink melody are all built from oscillators and noise.

export class SoundEngine {
  constructor() {
    this.enabled = true;
    this.context = null;
    this.slideGain = null;
    this.slideSource = null;
    this.sweepGain = null;
    this.sweepSource = null;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  // The browser only lets audio start after a user gesture.
  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume().catch(() => {});
      return;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.context = new Ctx();
      this._startSlideLoop();
      this._startSweepLoop();
      this._startMusic();
    } catch {
      this.context = null;
    }
  }

  setEnabled(on) {
    this.enabled = on;
    if (!this.context) return;
    if (!on) {
      this._setSlideLevel(0);
      this._setSweepLevel(0);
    }
  }

  _noiseBuffer(seconds = 1) {
    const ctx = this.context;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  _startSlideLoop() {
    const ctx = this.context;
    const source = ctx.createBufferSource();
    source.buffer = this._noiseBuffer(2);
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
    this.slideSource = source;
    this.slideGain = gain;
  }

  _startSweepLoop() {
    const ctx = this.context;
    const source = ctx.createBufferSource();
    source.buffer = this._noiseBuffer(1);
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 2400;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start();
    this.sweepSource = source;
    this.sweepGain = gain;
  }

  _setSlideLevel(level) {
    if (this.slideGain && this.context) {
      this.slideGain.gain.setTargetAtTime(this.enabled ? level : 0, this.context.currentTime, 0.08);
    }
  }

  _setSweepLevel(level) {
    if (this.sweepGain && this.context) {
      this.sweepGain.gain.setTargetAtTime(this.enabled ? level : 0, this.context.currentTime, 0.05);
    }
  }

  // Called every frame with the fastest moving stone's speed (0 when still).
  updateSlide(speed) {
    if (!this.context) return;
    const level = Math.min(0.14, Math.max(0, speed / 6000));
    this._setSlideLevel(level);
  }

  updateSweep(sweeping) {
    if (!this.context) return;
    this._setSweepLevel(sweeping ? 0.1 : 0);
  }

  click(strength = 1) {
    if (!this.context || !this.enabled) return;
    const ctx = this.context;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(620, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(180, ctx.currentTime + 0.07);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22 * strength, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.09);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.1);
  }

  thud() {
    if (!this.context || !this.enabled) return;
    const ctx = this.context;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(60, ctx.currentTime + 0.12);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.15);
  }

  // A short rising chime when an end is scored.
  chime() {
    if (!this.context || !this.enabled) return;
    const ctx = this.context;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      const t = ctx.currentTime + i * 0.11;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.55);
    });
  }

  // A gentle four-note rink melody, one soft pluck every beat.
  _startMusic() {
    const notes = [261.63, 329.63, 392.0, 493.88, 392.0, 329.63, 293.66, 246.94];
    this.musicTimer = window.setInterval(() => {
      if (!this.context || !this.enabled) return;
      const ctx = this.context;
      const freq = notes[this.musicStep % notes.length];
      this.musicStep += 1;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      const t = ctx.currentTime;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.045, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.95);
    }, 620);
  }
}
