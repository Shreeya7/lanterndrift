/**
 * Procedural Web Audio synthesizer inspired by Japanese pentatonic chimes (Yo scale),
 * temple singing bowls, gentle night-river ambience, and soft taiko water pulses.
 * Zero external audio files required — guarantees instant load and zero broken links.
 */

// Yo pentatonic scale across two octaves (D4, E4, G4, A4, B4, D5, E5, G5, A5, B5)
const PENTATONIC_HZ = [293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25, 783.99, 880.0, 987.77];

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private muted = false;
  private unlocked = false;
  private lastLinkChimeAt = 0;
  private lastBrushSoundAt = 0;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.65, now, 0.08);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /** Unlock Web Audio safely inside the user's first pointer/key gesture. */
  public unlock(): void {
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.65;
      this.masterGain.connect(this.ctx.destination);
      this.unlocked = true;
      this.startRiverAmbience();
    } catch {
      // Silently fail if browser blocks audio creation
    }
  }

  /** Gentle filtered noise murmur evoking a night river. */
  private startRiverAmbience(): void {
    if (!this.ctx || !this.masterGain) return;

    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    // Smooth pink-ish brown noise
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.024 * white) / 1.024;
      data[i] = lastOut * 2.4;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 0.65;

    // Subtle slow LFO modulating river wash
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.14;
    lfoGain.gain.value = 95;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0.085;

    noise.connect(filter);
    filter.connect(this.ambientGain);
    this.ambientGain.connect(this.masterGain);

    noise.start();
    lfo.start();
  }

  /** Soft harp/koto pluck when two lanterns link in resonance. */
  public playResonanceLink(clusterSize: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastLinkChimeAt < 0.16) return;
    this.lastLinkChimeAt = now;

    const idx = Math.min(PENTATONIC_HZ.length - 1, Math.max(0, clusterSize + Math.floor(Math.random() * 3) - 1));
    const freq = PENTATONIC_HZ[idx];

    const osc = this.ctx.createOscillator();
    const harmonic = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(freq * 2, now);

    const hGain = this.ctx.createGain();
    hGain.gain.value = 0.25;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);

    osc.connect(gain);
    harmonic.connect(hGain);
    hGain.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + 1.2);
    harmonic.stop(now + 1.2);
  }

  /** Soft water-silk brush tick when painting currents. */
  public playWaterStroke(speed: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (now - this.lastBrushSoundAt < 0.13) return;
    this.lastBrushSoundAt = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const baseFreq = 260 + Math.min(300, speed * 0.45) + Math.random() * 60;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.18, now + 0.12);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.022, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  /** Warm singing bowl & water drum for Resonance Ripple pulse. */
  public playRipplePulse(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Low warm taiko/water thump
    const bass = this.ctx.createOscillator();
    const bassGain = this.ctx.createGain();
    bass.type = 'sine';
    bass.frequency.setValueAtTime(146.83, now); // D3
    bass.frequency.exponentialRampToValueAtTime(73.42, now + 0.48);

    bassGain.gain.setValueAtTime(0.0001, now);
    bassGain.gain.linearRampToValueAtTime(0.28, now + 0.02);
    bassGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);

    bass.connect(bassGain);
    bassGain.connect(this.masterGain);
    bass.start(now);
    bass.stop(now + 0.9);

    // Golden bell shimmer
    const bellFreqs = [440, 587.33, 880];
    bellFreqs.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.03);
      gain.gain.setValueAtTime(0.0001, now + i * 0.03);
      gain.gain.linearRampToValueAtTime(0.075 / (i + 1), now + i * 0.03 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + i * 0.03);
      osc.stop(now + 1.9);
    });
  }

  /** Rich shrine bell chord when a lantern or harmony cluster arrives at a Torii Gate. */
  public playShrineArrival(clusterSize: number, sanctuary = false): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    const baseIdx = sanctuary ? 5 : 2;
    const noteCount = Math.min(4, Math.max(1, clusterSize));
    for (let i = 0; i < noteCount; i++) {
      const freq = PENTATONIC_HZ[Math.min(PENTATONIC_HZ.length - 1, baseIdx + i)];
      const osc = this.ctx.createOscillator();
      const shimmer = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      const delay = i * 0.065;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + delay);
      shimmer.type = 'triangle';
      shimmer.frequency.setValueAtTime(freq * 2.002, now + delay);

      const sGain = this.ctx.createGain();
      sGain.gain.value = 0.16;

      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.linearRampToValueAtTime(0.14 / Math.sqrt(noteCount), now + delay + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + (clusterSize >= 3 ? 2.4 : 1.55));

      osc.connect(gain);
      shimmer.connect(sGain);
      sGain.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now + delay);
      shimmer.start(now + delay);
      osc.stop(now + delay + 2.6);
      shimmer.stop(now + delay + 2.6);
    }
  }

  /** Soft steam-and-ember sigh when a lantern extinguishes. */
  public playLanternExtinguish(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.52);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  /** Rising luminous arpeggio on Stage Clear / Festival Finale. */
  public playStageClear(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const chord = [293.66, 392.0, 440.0, 587.33, 659.25, 880.0];

    chord.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const delay = i * 0.11;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now + delay);

      gain.gain.setValueAtTime(0.0001, now + delay);
      gain.gain.linearRampToValueAtTime(0.11, now + delay + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 2.8);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + delay);
      osc.stop(now + delay + 3.0);
    });
  }

  /** Warm crystalline chime note for Star Chimes mini-game and wind-chime taps. */
  public playChimeNote(noteIndex: number, brightness = 1): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freq = PENTATONIC_HZ[((noteIndex % PENTATONIC_HZ.length) + PENTATONIC_HZ.length) % PENTATONIC_HZ.length];

    const fundamental = this.ctx.createOscillator();
    const overtone = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const oGain = this.ctx.createGain();

    fundamental.type = 'sine';
    fundamental.frequency.setValueAtTime(freq, now);
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2.001, now);
    oGain.gain.value = 0.2 * brightness;

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.16 * Math.min(1.2, brightness), now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);

    fundamental.connect(gain);
    overtone.connect(oGain);
    oGain.connect(gain);
    gain.connect(this.masterGain);

    fundamental.start(now);
    overtone.start(now);
    fundamental.stop(now + 1.95);
    overtone.stop(now + 1.95);
  }

  /** Gentle whoosh + spark chord when lighting a paper lantern candle. */
  public playCandleIgnite(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [392.0, 587.33, 783.99].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.045);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.03, now + idx * 0.045 + 0.45);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.045);
      gain.gain.linearRampToValueAtTime(0.1, now + idx * 0.045 + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.045 + 1.1);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 1.2);
    });
  }

  /** Airy ascending shimmer when releasing a wish lantern into the night sky. */
  public playWishRelease(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    [329.63, 440.0, 587.33, 659.25, 987.77].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.085;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 2.75);
    });
  }
}
