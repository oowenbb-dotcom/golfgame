/**
 * Every sound is synthesised with the Web Audio API - no audio files needed.
 * The context is created lazily so browsers do not block autoplay.
 */
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.noiseBuffer = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);

    const len = Math.floor(this.ctx.sampleRate * 1.2);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
    return this.muted;
  }

  _noise(duration, { type = 'bandpass', freq = 1200, q = 1, gain = 0.3, sweepTo = null } = {}) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = ctx.createGain();
    const now = ctx.currentTime;
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    if (sweepTo) {
      filter.frequency.setValueAtTime(freq, now);
      filter.frequency.exponentialRampToValueAtTime(sweepTo, now + duration);
    }
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + duration + 0.05);
  }

  _tone(freq, duration, { type = 'sine', gain = 0.22, delay = 0, slideTo = null } = {}) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    const g = ctx.createGain();
    const now = ctx.currentTime + delay;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gain, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  swing() {
    this._noise(0.22, { type: 'bandpass', freq: 2400, sweepTo: 600, q: 0.9, gain: 0.22 });
  }

  hit(power = 0.6) {
    this._noise(0.09, { type: 'highpass', freq: 2200, gain: 0.25 + power * 0.2 });
    this._tone(150 + power * 90, 0.12, { type: 'triangle', gain: 0.16 });
  }

  bounce() {
    this._noise(0.1, { type: 'lowpass', freq: 700, gain: 0.16 });
    this._tone(110, 0.1, { type: 'sine', gain: 0.1 });
  }

  roll() {
    this._noise(0.12, { type: 'lowpass', freq: 420, gain: 0.06 });
  }

  splash() {
    this._noise(0.5, { type: 'lowpass', freq: 1800, sweepTo: 300, gain: 0.3 });
  }

  holed() {
    this._tone(880, 0.5, { type: 'sine', gain: 0.2 });
    this._tone(1320, 0.6, { type: 'sine', gain: 0.14, delay: 0.08 });
    this._noise(0.5, { type: 'bandpass', freq: 1800, q: 0.6, gain: 0.14 });
  }

  applause() {
    this._noise(0.9, { type: 'bandpass', freq: 2600, q: 0.4, gain: 0.18 });
  }

  penalty() {
    this._tone(220, 0.3, { type: 'sawtooth', gain: 0.14, slideTo: 120 });
  }

  ui() {
    this._tone(660, 0.06, { type: 'square', gain: 0.06 });
  }

  meterTick() {
    this._tone(1200, 0.03, { type: 'square', gain: 0.04 });
  }
}
