// Synthesized sound for EMBER RUSH: every bleep is a WebAudio oscillator, so the
// game ships no audio files at all. The engine stays silent until the player
// first interacts (browsers block audio before a gesture), and every call is
// guarded so a headless screenshot run never throws.
export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicTimer = null;
    this.musicStep = 0;
  }

  // Call from the first user gesture. Safe to call repeatedly.
  ensure() {
    try {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') void this.ctx.resume();
        return;
      }
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.16;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null; // no audio on this machine; the game plays on silently
    }
  }

  tone(freq, durMs, type, vol, slideTo) {
    if (!this.ctx || !this.master) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + durMs / 1000);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durMs / 1000);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + durMs / 1000 + 0.02);
    } catch {
      // A tone that cannot play is never worth crashing the game over.
    }
  }

  // Collect: the pitch climbs with the combo, so a hot streak sounds hot.
  collect(combo) {
    const base = 520 * Math.pow(1.059, Math.min(combo, 12));
    this.tone(base, 90, 'sine', 0.5);
    this.tone(base * 1.5, 120, 'triangle', 0.25);
  }

  star() {
    this.tone(880, 110, 'sine', 0.5);
    this.tone(1320, 160, 'sine', 0.3);
  }

  nearMiss() {
    this.tone(1800, 60, 'square', 0.12, 2400);
  }

  hit() {
    this.tone(220, 260, 'sawtooth', 0.5, 55);
    this.tone(90, 300, 'triangle', 0.5, 40);
  }

  powerUp() {
    [660, 880, 1100].forEach((f, i) => {
      window.setTimeout(() => this.tone(f, 120, 'sine', 0.35), i * 70);
    });
  }

  waveClear() {
    [523, 659, 784, 1047].forEach((f, i) => {
      window.setTimeout(() => this.tone(f, 160, 'triangle', 0.35), i * 80);
    });
  }

  gameOver() {
    [392, 330, 262, 196].forEach((f, i) => {
      window.setTimeout(() => this.tone(f, 260, 'triangle', 0.35), i * 160);
    });
  }

  // A quiet two-bar bass pulse under the game. Starts on first gesture.
  startMusic() {
    if (!this.ctx || this.musicTimer !== null) return;
    const bass = [110, 0, 130.8, 0, 98, 0, 146.8, 0];
    this.musicTimer = window.setInterval(() => {
      const note = bass[this.musicStep % bass.length];
      this.musicStep += 1;
      if (note > 0) this.tone(note, 220, 'sine', 0.22);
    }, 240);
  }
}
