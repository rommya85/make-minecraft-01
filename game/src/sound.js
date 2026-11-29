// Ember Spire — every sound is synthesised in the browser with WebAudio: no
// files, no samples. One job: short block sounds, the ember sea's low rumble,
// the rise warning, the Beacon chime and the win/lose stingers.
export class Soundscape {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.rumble = null;
    this.rumbleGain = null;
    this.muted = false;
  }

  /** Called from the first real click, as browsers require a gesture. */
  wake() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    this.master.connect(this.ctx.destination);

    const buffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 90;
    filter.Q.value = 1.2;
    const gain = this.ctx.createGain();
    gain.gain.value = 0;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start();
    this.rumble = source;
    this.rumbleGain = gain;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.55;
  }

  toggle() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /** 0..1 how close the ember sea feels, for the continuous rumble bed. */
  setRumble(amount) {
    if (!this.rumbleGain) return;
    this.rumbleGain.gain.setTargetAtTime(Math.max(0, Math.min(1, amount)) * 0.34, this.ctx.currentTime, 0.4);
  }

  tone(freq, duration, type = 'sine', volume = 0.2, slide = null) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slide), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  hiss(duration, cutoff, volume) {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const source = this.ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoff;
    filter.Q.value = 0.9;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(now);
    source.stop(now + duration);
  }

  dig(blockId) {
    const pitch = blockId === 6 ? 196 : blockId === 3 ? 142 : 168;
    this.tone(pitch, 0.07, 'square', 0.05, pitch * 0.7);
    this.hiss(0.05, 900, 0.035);
  }

  breakBlock(blockId) {
    const pitch = blockId === 6 ? 320 : 210;
    this.tone(pitch, 0.16, 'triangle', 0.1, pitch * 0.45);
    this.hiss(0.18, 1500, 0.1);
  }

  place() {
    this.tone(520, 0.05, 'square', 0.05, 420);
    this.hiss(0.04, 2200, 0.03);
  }

  denied() {
    this.tone(130, 0.16, 'sawtooth', 0.06, 96);
  }

  warn() {
    this.tone(660, 0.14, 'triangle', 0.09);
    setTimeout(() => this.tone(880, 0.16, 'triangle', 0.09), 150);
  }

  rise() {
    this.tone(70, 1.1, 'sawtooth', 0.16, 42);
    this.hiss(1.2, 320, 0.14);
  }

  chime() {
    [523, 659, 784, 1046].forEach((note, i) => {
      setTimeout(() => this.tone(note, 0.4, 'sine', 0.12), i * 110);
    });
  }

  fanfare() {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((note, i) => {
      setTimeout(() => this.tone(note, 0.5, 'triangle', 0.14), i * 120);
    });
    setTimeout(() => this.tone(1046, 1.2, 'sine', 0.12), 700);
  }

  descent() {
    [392, 330, 262, 196].forEach((note, i) => {
      setTimeout(() => this.tone(note, 0.5, 'sawtooth', 0.08, note * 0.8), i * 160);
    });
    this.hiss(1.4, 240, 0.12);
  }
}
