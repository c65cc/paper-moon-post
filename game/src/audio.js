// Synthesized sound: paper shuffles, stamp thumps, ink splats and a soft
// music-box loop. No audio files, everything is Web Audio oscillators/noise.
export class AudioEngine {
  constructor() { this.ctx = null; this.muted = false; this.musicTimer = 0; this.noteIdx = 0; }
  ensure() {
    if (!this.ctx) {
      try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { this.ctx = null; }
      if (this.ctx) {
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }
  tone(freq, dur, type = 'sine', vol = 0.2, slide = 0, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur, vol = 0.15, freq = 1200, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(f); f.connect(g); g.connect(this.master);
    src.start(t);
  }
  play(name) {
    this.ensure();
    if (!this.ctx || this.muted) return;
    switch (name) {
      case 'card': this.noise(0.12, 0.12, 2400); break;
      case 'hit': this.noise(0.15, 0.25, 500); this.tone(140, 0.15, 'triangle', 0.25, -70); break;
      case 'bigHit': this.noise(0.3, 0.35, 350); this.tone(90, 0.35, 'triangle', 0.35, -50); break;
      case 'block': this.tone(320, 0.12, 'square', 0.08); this.noise(0.08, 0.08, 900); break;
      case 'stamp': this.tone(70, 0.25, 'sine', 0.5, -30); this.noise(0.1, 0.2, 300); break;
      case 'postmark': [660, 880, 1320].forEach((f, i) => this.tone(f, 0.25, 'sine', 0.18, 0, i * 0.07)); break;
      case 'coin': this.tone(1560, 0.12, 'sine', 0.15); this.tone(2090, 0.2, 'sine', 0.12, 0, 0.06); break;
      case 'heal': [523, 659, 784].forEach((f, i) => this.tone(f, 0.3, 'sine', 0.12, 0, i * 0.09)); break;
      case 'hurt': this.tone(220, 0.2, 'sawtooth', 0.15, -110); break;
      case 'death': this.noise(0.4, 0.2, 700); this.tone(400, 0.4, 'triangle', 0.15, -300); break;
      case 'click': this.tone(900, 0.05, 'sine', 0.08); break;
      case 'win': [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.45, 'triangle', 0.18, 0, i * 0.13)); break;
      case 'lose': [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.16, 0, i * 0.18)); break;
      case 'draw': this.noise(0.08, 0.06, 3200); break;
      case 'power': this.tone(440, 0.3, 'sine', 0.14, 440); break;
    }
  }
  updateMusic(dt, playing) {
    if (!this.ctx || this.muted || !playing) return;
    this.musicTimer -= dt;
    if (this.musicTimer <= 0) {
      this.musicTimer = 0.62;
      const scale = [523.25, 587.33, 659.25, 783.99, 880, 783.99, 659.25, 587.33];
      const f = scale[this.noteIdx % scale.length];
      this.noteIdx++;
      this.tone(f, 0.9, 'sine', 0.045);
      if (this.noteIdx % 8 === 0) this.tone(261.63, 2.2, 'sine', 0.05);
      if (this.noteIdx % 8 === 4) this.tone(196, 2.2, 'sine', 0.04);
    }
  }
}
