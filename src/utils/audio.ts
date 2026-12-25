// Web Audio API Sound Synthesizer & Adaptive Chapter Music Engine for Bubble Pop Blast 3D
// Self-contained sound effects and procedural soundtrack (zero external assets)

interface ChapterMusicProfile {
  bpm: number;
  chords: number[][]; // 4-bar progressions in Hz
  bassWave: OscillatorType;
  leadWave: OscillatorType;
  filterHz: number;
}

const CHAPTER_MUSIC: Record<number, ChapterMusicProfile> = {
  // Glass Atrium — airy crystalline synthwave
  1: {
    bpm: 102,
    chords: [
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0], // G6
      [164.81, 196.0, 246.94, 329.63], // Em7
    ],
    bassWave: 'triangle',
    leadWave: 'sine',
    filterHz: 1150,
  },
  // Emerald Foundry — driving industrial pulse
  2: {
    bpm: 112,
    chords: [
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
      [116.54, 146.83, 174.61, 220.0], // Bbmaj7
      [110.0, 138.59, 164.81, 220.0], // A7
    ],
    bassWave: 'sawtooth',
    leadWave: 'triangle',
    filterHz: 950,
  },
  // Amber Observatory — warm celestial arpeggio
  3: {
    bpm: 108,
    chords: [
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
      [146.83, 185.0, 220.0, 293.66], // D6
    ],
    bassWave: 'triangle',
    leadWave: 'sine',
    filterHz: 1400,
  },
  // Violet Vault — mysterious neon minor
  4: {
    bpm: 118,
    chords: [
      [164.81, 196.0, 246.94, 311.13], // Em(maj7)
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [123.47, 146.83, 185.0, 246.94], // Bm7
    ],
    bassWave: 'sawtooth',
    leadWave: 'triangle',
    filterHz: 1200,
  },
  // Prism Citadel — heroic high-energy climax
  5: {
    bpm: 124,
    chords: [
      [261.63, 311.13, 392.0, 466.16], // Cm7
      [207.65, 261.63, 311.13, 392.0], // Abmaj7
      [233.08, 293.66, 349.23, 466.16], // Bb6
      [196.0, 246.94, 293.66, 392.0], // G7
    ],
    bassWave: 'sawtooth',
    leadWave: 'sawtooth',
    filterHz: 1600,
  },
};

class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private isMutedState: boolean = false;

  // Adaptive music engine state
  private musicTimer: number | null = null;
  private musicGain: GainNode | null = null;
  private musicStep: number = 0;
  private musicChapter: number = 1;
  private musicIntensity: number = 0.25; // 0..1 (scales with fever / boss / low time)
  private musicActive: boolean = false;
  private isBossTrack: boolean = false;

  private init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.musicGain && this.ctx) {
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.isMutedState ? 0 : 0.14;
      this.musicGain.connect(this.ctx.destination);
    }
  }

  unlock() {
    if (this.isMutedState) return;
    this.init();
    if (this.musicActive && !this.musicTimer) {
      this.scheduleNextBeat();
    }
  }

  setMute(mute: boolean) {
    this.isMutedState = mute;
    if (this.musicGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(mute ? 0 : 0.14, now, 0.06);
    }
    if (!mute) {
      this.init();
      if (this.musicActive && !this.musicTimer) {
        this.scheduleNextBeat();
      }
    }
  }

  isMuted(): boolean {
    return this.isMutedState;
  }

  // Adaptive music controls
  setMusicContext(chapter: number, isBoss: boolean, intensity: number) {
    this.musicChapter = Math.max(1, Math.min(5, chapter));
    this.isBossTrack = isBoss;
    this.musicIntensity = Math.max(0, Math.min(1, intensity));
  }

  startMusic() {
    this.musicActive = true;
    if (!this.isMutedState && this.ctx && this.ctx.state === 'running' && !this.musicTimer) {
      this.scheduleNextBeat();
    }
  }

  stopMusic() {
    this.musicActive = false;
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private scheduleNextBeat() {
    if (!this.musicActive || this.isMutedState || !this.ctx || !this.musicGain) {
      this.musicTimer = null;
      return;
    }
    if (this.ctx.state !== 'running') {
      this.musicTimer = null;
      return;
    }

    const profile = CHAPTER_MUSIC[this.musicChapter] || CHAPTER_MUSIC[1];
    const effectiveBpm = profile.bpm + this.musicIntensity * 18 + (this.isBossTrack ? 12 : 0);
    const stepMs = (60_000 / effectiveBpm) / 2; // 8th-note steps

    this.playMusicStep(profile, stepMs / 1000);
    this.musicStep = (this.musicStep + 1) % 32;

    this.musicTimer = window.setTimeout(() => this.scheduleNextBeat(), stepMs);
  }

  private playMusicStep(profile: ChapterMusicProfile, stepSec: number) {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const bar = Math.floor(this.musicStep / 8) % 4;
    const beatInBar = this.musicStep % 8;
    const chord = profile.chords[bar];

    // Warm bass pulse on beats 0, 2, 4, 6 (or driving 8ths during boss/fever)
    const playBass = beatInBar % 2 === 0 || this.musicIntensity > 0.65 || this.isBossTrack;
    if (playBass) {
      const bassOsc = this.ctx.createOscillator();
      const bassFilter = this.ctx.createBiquadFilter();
      const bassGain = this.ctx.createGain();
      bassOsc.type = profile.bassWave;
      const rootHz = chord[0] * 0.5;
      bassOsc.frequency.setValueAtTime(beatInBar === 6 && this.isBossTrack ? rootHz * 1.122 : rootHz, now);
      bassFilter.type = 'lowpass';
      bassFilter.frequency.setValueAtTime(profile.filterHz * (0.42 + this.musicIntensity * 0.58), now);
      bassGain.gain.setValueAtTime(0.001, now);
      bassGain.gain.linearRampToValueAtTime(beatInBar % 4 === 0 ? 0.24 : 0.14, now + 0.015);
      bassGain.gain.exponentialRampToValueAtTime(0.001, now + stepSec * 0.9);
      bassOsc.connect(bassFilter);
      bassFilter.connect(bassGain);
      bassGain.connect(this.musicGain);
      bassOsc.start(now);
      bassOsc.stop(now + stepSec);
    }

    // Soft ambient pad chord swell at the start of every bar
    if (beatInBar === 0) {
      const padFilter = this.ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.value = profile.filterHz * (0.65 + this.musicIntensity * 0.45);
      const padGain = this.ctx.createGain();
      padGain.gain.setValueAtTime(0.001, now);
      padGain.gain.linearRampToValueAtTime(0.055, now + 0.18);
      padGain.gain.exponentialRampToValueAtTime(0.001, now + stepSec * 7.8);
      padFilter.connect(padGain);
      padGain.connect(this.musicGain);

      chord.slice(0, 3).forEach((freq) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.connect(padFilter);
        osc.start(now);
        osc.stop(now + stepSec * 7.9);
      });
    }

    // Shimmering arpeggio sparkle (brighter with fever / intensity)
    if (beatInBar % 2 === 1 || this.musicIntensity > 0.35) {
      const arpNote = chord[(beatInBar + bar) % chord.length] * (this.musicIntensity > 0.7 ? 2 : 1);
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = profile.leadWave;
      osc.frequency.setValueAtTime(arpNote, now);
      filter.type = 'lowpass';
      filter.frequency.value = profile.filterHz * (0.9 + this.musicIntensity * 0.9);
      const peak = 0.04 + this.musicIntensity * 0.06;
      g.gain.setValueAtTime(peak, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + stepSec * 1.15);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + stepSec * 1.2);
    }

    // Soft electronic kick pulse during intense moments or boss fights
    if ((this.musicIntensity > 0.45 || this.isBossTrack) && beatInBar % 4 === 0) {
      const kick = this.ctx.createOscillator();
      const kg = this.ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(128, now);
      kick.frequency.exponentialRampToValueAtTime(38, now + 0.11);
      kg.gain.setValueAtTime(this.isBossTrack ? 0.28 : 0.18, now);
      kg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      kick.connect(kg);
      kg.connect(this.musicGain);
      kick.start(now);
      kick.stop(now + 0.13);
    }
  }

  // A crisp, bubbly POP sound
  playPop(pitchMultiplier: number = 1.0) {
    if (this.isMutedState) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    const startFreq = 300 * pitchMultiplier;
    const endFreq = 900 * pitchMultiplier;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.08);

    gainNode.gain.setValueAtTime(0.28, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.1);

    osc.start(now);
    osc.stop(now + 0.12);
  }

  // Metallic crack when breaking an armored bubble shield
  playShieldCrack() {
    if (this.isMutedState) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.12);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  // A bouncy, rubbery thud
  playBounce(intensity: number = 0.5) {
    if (this.isMutedState) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    const startFreq = 180 + Math.min(intensity * 120, 100);
    const endFreq = 70;

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.15);

    gainNode.gain.setValueAtTime(0.36 * intensity, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.18);

    osc.start(now);
    osc.stop(now + 0.2);
  }

  // Massive explosive blast
  playBlast() {
    if (this.isMutedState) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.linearRampToValueAtTime(30, now + 0.3);

    gainNode.gain.setValueAtTime(0.38, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.4);

    osc.start(now);
    osc.stop(now + 0.45);

    const bufferSize = this.ctx.sampleRate * 0.35;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1000;
    filter.Q.value = 1.5;

    const noiseGain = this.ctx.createGain();
    noiseGain.gain.setValueAtTime(0.18, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.ctx.destination);

    noise.start(now);
    noise.stop(now + 0.35);

    for (let i = 0; i < 4; i++) {
      window.setTimeout(() => {
        if (!this.isMutedState) {
          this.playPop(1.5 + Math.random() * 0.8);
        }
      }, i * 45);
    }
  }

  // Harmonic Chime series for cascade combos
  playChime(multiplierNum: number = 0) {
    if (this.isMutedState) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const pentatonic = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];
    const index = Math.min(multiplierNum, pentatonic.length - 1);
    const baseFreq = pentatonic[index];

    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);

    const oscDetune = this.ctx.createOscillator();
    const gainDetune = this.ctx.createGain();
    oscDetune.type = 'sine';
    oscDetune.frequency.setValueAtTime(baseFreq * 2.01, now);
    oscDetune.connect(gainDetune);
    gainDetune.connect(this.ctx.destination);

    gainNode.gain.setValueAtTime(0.15, now);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    gainDetune.gain.setValueAtTime(0.08, now);
    gainDetune.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.start(now);
    osc.stop(now + 0.5);
    oscDetune.start(now);
    oscDetune.stop(now + 0.4);
  }

  // Electric laser piercer zap sound
  playLaser() {
    if (this.isMutedState) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(1600, now);
    osc1.frequency.exponentialRampToValueAtTime(140, now + 0.32);
    osc2.frequency.setValueAtTime(2400, now);
    osc2.frequency.exponentialRampToValueAtTime(280, now + 0.28);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(400, now);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    gainNode.gain.setValueAtTime(0.22, now);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.38);
    osc2.stop(now + 0.38);
  }

  // Shimmering prismatic arpeggio for rainbow bubble matches
  playRainbow() {
    if (this.isMutedState) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  // Fever mode ignition fanfare
  playFever() {
    if (this.isMutedState) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const chord = [440, 554.37, 659.25, 880, 1108.73];
    chord.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 2400;
      const t = now + idx * 0.04;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(f);
      f.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }

  // Reward chime when earning a free bonus power-up
  playPowerUpEarn() {
    if (this.isMutedState) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = [659.25, 880, 1174.66];
    notes.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.06;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  // Heavy resonant impact on boss core damage
  playBossHit() {
    if (this.isMutedState) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.22);
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  // Celebratory chord fanfare when defeating a Boss
  playBossDefeat() {
    if (this.isMutedState) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.7);
    });
  }

  // UI select click
  playClick() {
    if (this.isMutedState) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1200, now);
    osc.frequency.exponentialRampToValueAtTime(300, now + 0.04);

    gainNode.gain.setValueAtTime(0.12, now);
    gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.start(now);
    osc.stop(now + 0.05);
  }
}

export const gameAudio = new GameAudioEngine();
