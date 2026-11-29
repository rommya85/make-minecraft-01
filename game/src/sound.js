// All of Ember Spire's sound is synthesised with WebAudio; no audio file is loaded.
// A low noise loop rumbles under the island, the pickaxe has a pitch per block, the
// lava warning is a two-tone klaxon and the Beacon answers with a rising chime.
import { COAL, EMBER, IRON, LEAVES, STONE } from './settings.js';

export class Soundscape {
  constructor() {
    this.context = null;
    this.master = null;
    this.noise = null;
    this.rumbleGain = null;
    this.muted = false;
  }

  /** Create the audio graph on the first real gesture, as browsers require. */
  unlock() {
    if (!this.context) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      this.context = new AudioCtor();
      this.master = this.context.createGain();
      this.master.gain.value = this.muted ? 0 : 0.85;
      this.master.connect(this.context.destination);

      const length = Math.floor(this.context.sampleRate * 2);
      this.noise = this.context.createBuffer(1, length, this.context.sampleRate);
      const data = this.noise.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i += 1) {
        last = last * 0.94 + (Math.random() * 2 - 1) * 0.06;
        data[i] = last * 3.2;
      }

      const source = this.context.createBufferSource();
      source.buffer = this.noise;
      source.loop = true;
      const filter = this.context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 95;
      this.rumbleGain = this.context.createGain();
      this.rumbleGain.gain.value = 0;
      source.connect(filter).connect(this.rumbleGain).connect(this.master);
      source.start();
    }
    if (this.context.state === 'suspended') this.context.resume();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.85;
  }

  ready() {
    return this.context && this.context.state === 'running';
  }

  tone({ freq = 440, end = freq, type = 'sine', duration = 0.2, volume = 0.16, delay = 0 }) {
    if (!this.ready()) return;
    const at = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(freq, at);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, end), at + duration);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    oscillator.connect(gain).connect(this.master);
    oscillator.start(at);
    oscillator.stop(at + duration + 0.02);
  }

  burst({ duration = 0.12, volume = 0.18, cutoff = 1800, delay = 0, type = 'bandpass' }) {
    if (!this.ready()) return;
    const at = this.context.currentTime + delay;
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    const filter = this.context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = cutoff;
    filter.Q.value = 0.9;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    source.connect(filter).connect(gain).connect(this.master);
    source.start(at);
    source.stop(at + duration + 0.02);
  }

  /** Soft repeated tap while the pickaxe works; pitch tells the material. */
  dig(block) {
    const pitch = block === STONE ? 130 : block === LEAVES ? 320 : 190;
    this.burst({ duration: 0.07, volume: 0.06, cutoff: 1200 + pitch });
    this.tone({ freq: pitch, end: pitch * 0.8, type: 'triangle', duration: 0.07, volume: 0.05 });
  }

  /** The block gives way. Ore rings brighter. */
  breakBlock(block) {
    const pitch = block === EMBER ? 300 : block === COAL ? 150 : block === IRON ? 240 : 120;
    this.burst({ duration: 0.24, volume: 0.26, cutoff: 1400 });
    this.tone({ freq: pitch, end: pitch * 0.6, type: 'square', duration: 0.18, volume: 0.07 });
    if (block === EMBER) this.tone({ freq: 620, end: 940, type: 'sine', duration: 0.3, volume: 0.09, delay: 0.05 });
  }

  place() {
    this.burst({ duration: 0.05, volume: 0.12, cutoff: 2400, type: 'highpass' });
    this.tone({ freq: 210, end: 160, type: 'triangle', duration: 0.08, volume: 0.08 });
  }

  jump() {
    this.tone({ freq: 190, end: 260, type: 'sine', duration: 0.09, volume: 0.045 });
  }

  riseWarning() {
    this.tone({ freq: 310, end: 210, type: 'sawtooth', duration: 0.28, volume: 0.14 });
    this.tone({ freq: 310, end: 210, type: 'sawtooth', duration: 0.28, volume: 0.14, delay: 0.36 });
  }

  lavaRise() {
    this.burst({ duration: 1.1, volume: 0.34, cutoff: 260, type: 'lowpass' });
    this.tone({ freq: 70, end: 42, type: 'sine', duration: 1.2, volume: 0.16 });
  }

  /** Called each frame with 0..1 closeness to the lava, for the ambient bed. */
  setRumble(amount) {
    if (!this.rumbleGain || !this.context) return;
    const target = Math.min(0.4, Math.max(0, amount));
    this.rumbleGain.gain.setTargetAtTime(target, this.context.currentTime, 0.4);
  }

  beaconChime() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, index) => {
      this.tone({ freq, end: freq * 1.01, type: 'sine', duration: 0.55, volume: 0.12, delay: index * 0.14 });
    });
    this.tone({ freq: 130.81, end: 65.4, type: 'triangle', duration: 1.8, volume: 0.12 });
  }

  winFanfare() {
    const melody = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.5];
    melody.forEach((freq, index) => {
      this.tone({ freq, end: freq, type: 'triangle', duration: 0.32, volume: 0.1, delay: index * 0.13 });
    });
  }

  lose() {
    this.tone({ freq: 220, end: 55, type: 'sawtooth', duration: 1.6, volume: 0.16 });
    this.tone({ freq: 110, end: 40, type: 'sine', duration: 1.9, volume: 0.14 });
  }

  deny() {
    this.tone({ freq: 170, end: 130, type: 'square', duration: 0.12, volume: 0.06 });
  }
}

export const ORE_SOUND = { COAL, IRON, EMBER };
