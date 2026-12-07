// Every sound is synthesised with WebAudio: no audio files, no network. A kick is a low
// sine thump, the whistle is two sharp tones, the crowd is filtered noise that swells, and
// the goal horn is a little brass chord. The context starts on the first user gesture;
// headless screenshot runs simply never unlock it and stay silent.

export class SoundBank {
  constructor() {
    this.context = null;
    this.master = null;
    this.unlocked = false;
  }

  /** Create the context on a gesture (click or keypress); safe to call more than once. */
  unlock() {
    if (this.unlocked) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.context.destination);
      this.unlocked = true;
    } catch {
      this.context = null;
    }
  }

  resume() {
    if (this.context && this.context.state === 'suspended') this.context.resume().catch(() => {});
  }

  tone(freq, seconds, type, gainValue, when = 0) {
    if (!this.context || !this.master) return;
    const start = this.context.currentTime + when;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(gainValue, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  /** A short low thump for a kick or a save. */
  kick(hard = false) {
    this.tone(hard ? 110 : 150, 0.12, 'sine', hard ? 0.9 : 0.55);
    this.tone(hard ? 55 : 75, 0.16, 'triangle', hard ? 0.7 : 0.4);
  }

  /** A soft tick for a pass. */
  pass() {
    this.tone(320, 0.07, 'sine', 0.35);
  }

  /** Two referee blasts: kickoff, full time, or a goal. */
  whistle(blasts = 2) {
    for (let i = 0; i < blasts; i += 1) {
      this.tone(2350, 0.22, 'square', 0.12, i * 0.3);
      this.tone(2470, 0.22, 'square', 0.08, i * 0.3);
    }
  }

  /** A rising filtered-noise swell: the crowd going up for a goal. */
  cheer(seconds = 1.8) {
    if (!this.context || !this.master) return;
    const start = this.context.currentTime;
    const length = Math.floor(this.context.sampleRate * seconds);
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    filter.Q.value = 0.6;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.5, start + 0.25);
    gain.gain.linearRampToValueAtTime(0.001, start + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(start);
  }

  /** Three-note brass chord for a goal. */
  horn() {
    this.tone(233, 0.9, 'sawtooth', 0.16);
    this.tone(294, 0.9, 'sawtooth', 0.16);
    this.tone(349, 0.9, 'sawtooth', 0.14);
  }
}
