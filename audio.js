/**
 * Procedural Web Audio Synthesizer for Sky Striker
 * Generates helicopter rotor chop, cannon blasts, explosions, and pickups
 * without requiring external audio assets.
 */
window.HeliGame = window.HeliGame || {};

window.HeliGame.SoundEngine = class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = localStorage.getItem('skystriker_muted') === 'true';
    this.rotorNodes = null;
    this.rotorRunning = false;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  setMuted(muted) {
    this.muted = muted;
    localStorage.setItem('skystriker_muted', String(muted));
    if (this.rotorNodes && this.ctx) {
      const target = muted || !this.rotorRunning ? 0 : 0.08;
      this.rotorNodes.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.06);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _createNoiseBuffer(duration = 1.5) {
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  startRotor() {
    this.init();
    if (!this.ctx) return;
    this.rotorRunning = true;

    if (!this.rotorNodes) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this._createNoiseBuffer(2.0);
      noise.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 180;
      filter.Q.value = 2.4;

      const chopGain = this.ctx.createGain();
      chopGain.gain.value = 0.5;

      const lfo = this.ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 15;

      const lfoDepth = this.ctx.createGain();
      lfoDepth.gain.value = 0.45;

      const masterGain = this.ctx.createGain();
      masterGain.gain.value = 0;

      lfo.connect(lfoDepth);
      lfoDepth.connect(chopGain.gain);

      noise.connect(filter);
      filter.connect(chopGain);
      chopGain.connect(masterGain);
      masterGain.connect(this.ctx.destination);

      noise.start();
      lfo.start();

      this.rotorNodes = { noise, filter, lfo, masterGain };
    }

    const vol = this.muted ? 0 : 0.09;
    this.rotorNodes.masterGain.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.15);
  }

  updateRotor(isThrusting) {
    if (!this.rotorNodes || !this.ctx || !this.rotorRunning) return;
    const now = this.ctx.currentTime;
    const targetFreq = isThrusting ? 20.5 : 14.5;
    const targetCutoff = isThrusting ? 280 : 165;
    const targetVol = this.muted ? 0 : (isThrusting ? 0.12 : 0.07);

    this.rotorNodes.lfo.frequency.setTargetAtTime(targetFreq, now, 0.08);
    this.rotorNodes.filter.frequency.setTargetAtTime(targetCutoff, now, 0.08);
    this.rotorNodes.masterGain.gain.setTargetAtTime(targetVol, now, 0.08);
  }

  stopRotor() {
    this.rotorRunning = false;
    if (this.rotorNodes && this.ctx) {
      this.rotorNodes.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
    }
  }

  playShoot() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.09);

    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.1);
  }

  playPickup(type = 'cell') {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const notes = type === 'shield' ? [523, 659, 987] :
                  type === 'repair' ? [440, 554, 659] :
                  type === 'overdrive' ? [587, 880, 1174] :
                  [660, 880];

    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  playHit() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.22);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  playShieldBreak() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1100, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.28);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.31);
  }

  playExplosion(large = false) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const dur = large ? 0.65 : 0.34;

    // Noise burst
    const noise = this.ctx.createBufferSource();
    noise.buffer = this._createNoiseBuffer(dur);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(large ? 900 : 1200, now);
    filter.frequency.exponentialRampToValueAtTime(90, now + dur);

    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(large ? 0.28 : 0.16, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.ctx.destination);
    noise.start(now);

    // Sub-bass thump
    const sub = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(large ? 110 : 150, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + dur);
    sGain.gain.setValueAtTime(large ? 0.3 : 0.18, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    sub.connect(sGain);
    sGain.connect(this.ctx.destination);
    sub.start(now);
    sub.stop(now + dur + 0.02);
  }
};
