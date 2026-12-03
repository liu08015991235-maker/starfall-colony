// All sound is synthesised with WebAudio oscillators and filtered noise —
// there are no audio files. The context is created lazily on the first
// user gesture (browsers refuse one before that) and every call is a
// no-op until then, so screenshot staging and silent autoplay never
// touch it.

export class SoundBank {
  constructor() {
    this.context = null;
    this.master = null;
    this.muted = false;
  }

  /** Call from a click or key handler; safe to call again and again. */
  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume();
      return;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    this.context = new Ctor();
    this.master = this.context.createGain();
    this.master.gain.value = this.muted ? 0 : 0.3;
    this.master.connect(this.context.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.3;
    return this.muted;
  }

  /** One short oscillator note with an exponential decay envelope. */
  blip(freqStart, freqEnd, seconds, type = 'sine', volume = 0.5) {
    if (!this.context || this.muted) return;
    const now = this.context.currentTime;
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  /** One short burst of filtered noise: thocks, hammers, rustles. */
  thump(seconds, cutoff, volume = 0.5) {
    if (!this.context || this.muted) return;
    const now = this.context.currentTime;
    const length = Math.max(1, Math.floor(this.context.sampleRate * seconds));
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = this.context.createGain();
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(this.master);
    source.start(now);
  }

  /** An axe biting wood. */
  chop() { this.thump(0.09, 900, 0.5); }

  /** A hammer on a scaffold nail. */
  hammer() { this.thump(0.06, 2400, 0.35); this.blip(1180, 900, 0.05, 'square', 0.08); }

  /** Stone cracking under a pick. */
  mine() { this.thump(0.07, 1800, 0.4); this.blip(640, 300, 0.06, 'triangle', 0.12); }

  /** Crops gathered: a small bright chime. */
  harvest() { this.blip(880, 1320, 0.16, 'sine', 0.3); }

  /** A new day dawns. */
  dayChime() { this.blip(523, 523, 0.14, 'sine', 0.25); setTimeout(() => this.blip(784, 784, 0.2, 'sine', 0.25), 110); }

  /** Food is gone or a colonist is starving: two low stings. */
  warning() { this.blip(196, 150, 0.22, 'sawtooth', 0.22); setTimeout(() => this.blip(196, 150, 0.26, 'sawtooth', 0.22), 180); }

  /** A building plot is staked out. */
  place() { this.thump(0.08, 600, 0.4); this.blip(330, 440, 0.09, 'triangle', 0.15); }

  /** A building stands finished. */
  built() { this.blip(440, 440, 0.1, 'triangle', 0.25); setTimeout(() => this.blip(660, 660, 0.16, 'triangle', 0.25), 90); }

  /** Interface clicks. */
  click() { this.blip(700, 620, 0.05, 'square', 0.1); }
}
