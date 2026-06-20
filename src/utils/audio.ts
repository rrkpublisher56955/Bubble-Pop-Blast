// Web Audio API Sound Synthesizer for Bubble Pop Blast
// Self-contained sound effects with safe instantiation (browser autoplay-friendly)

class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private isMutedState: boolean = false;

  constructor() {
    // Lazy initialize on first interaction
  }

  private init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setMute(mute: boolean) {
    this.isMutedState = mute;
    if (!mute) {
      this.init();
    }
  }

  isMuted(): boolean {
    return this.isMutedState;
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

    // Warm bubbly frequency curve
    const startFreq = 300 * pitchMultiplier;
    const endFreq = 900 * pitchMultiplier;

    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.08);

    gainNode.gain.setValueAtTime(0.3, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.1);

    osc.start(now);
    osc.stop(now + 0.12);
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

    // Low, rubbery wooden/spring sound
    const startFreq = 180 + Math.min(intensity * 120, 100);
    const endFreq = 70;

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.15);

    gainNode.gain.setValueAtTime(0.4 * intensity, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.18);

    osc.start(now);
    osc.stop(now + 0.2);
  }

  // Massive, satisfying explosive blast (Splash Zone)
  playBlast() {
    if (this.isMutedState) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    
    // First, play a heavy bass thump
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.linearRampToValueAtTime(30, now + 0.3);

    gainNode.gain.setValueAtTime(0.4, now);
    gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.4);

    osc.start(now);
    osc.stop(now + 0.45);

    // Add some noise for the sparkling pop textures
    const bufferSize = this.ctx.sampleRate * 0.35; // 350ms of noise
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

    // A fast cascade of small high-pitched pops
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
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
    
    // Melodic sequence based on pentatonic notes
    const pentatonic = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25, 587.33, 659.25, 783.99, 880.00];
    const index = Math.min(multiplierNum, pentatonic.length - 1);
    const baseFreq = pentatonic[index];

    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc.type = 'sine';
    // Clear bell frequency
    osc.frequency.setValueAtTime(baseFreq, now);
    
    // Add slightly detuned overlay oscillator for sweet bell tone
    const oscDetune = this.ctx.createOscillator();
    const gainDetune = this.ctx.createGain();
    
    oscDetune.type = 'sine';
    oscDetune.frequency.setValueAtTime(baseFreq * 2.01, now); // Sweet octave overtone
    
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
