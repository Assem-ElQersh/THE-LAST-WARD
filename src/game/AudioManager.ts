import type { AudioSettings } from './GameState';

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private humGain: GainNode | null = null;

  private ambientNodes: AudioNode[] = [];
  private isStarted = false;
  private isPaused = false;
  private powerRestored = false;
  private distantNoiseTimer = 9.0;

  private settings: AudioSettings = {
    masterVolume: 0.75,
    ambientVolume: 0.65,
    muted: false,
  };

  /**
   * Initializes or resumes Web Audio API strictly from a user interaction gesture.
   */
  public initFromUserGesture(): void {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();

        this.masterGain = this.ctx.createGain();
        this.ambientGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();

        this.ambientGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);

        this.applyGainSettings();
        this.startAmbientBeds();
        this.isStarted = true;
      }

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // Headless or restricted audio environments should fail gracefully without blocking gameplay
    }
  }

  private startAmbientBeds(): void {
    if (!this.ctx || !this.ambientGain) return;

    // 1. Low eerie hospital ventilation drone (detuned dual saw/sine through lowpass)
    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 128;
    droneFilter.Q.value = 2.2;

    const droneGain = this.ctx.createGain();
    droneGain.gain.value = 0.22;

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 46;

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 46.6; // slow haunting beating

    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.14;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 26;
    lfo.connect(lfoGain);
    lfoGain.connect(droneFilter.frequency);

    osc1.connect(droneFilter);
    osc2.connect(droneFilter);
    droneFilter.connect(droneGain);
    droneGain.connect(this.ambientGain);

    osc1.start();
    osc2.start();
    lfo.start();

    // 2. Subtle fluorescent electrical 60Hz / 120Hz hum
    const humFilter = this.ctx.createBiquadFilter();
    humFilter.type = 'bandpass';
    humFilter.frequency.value = 120;
    humFilter.Q.value = 4.5;

    this.humGain = this.ctx.createGain();
    this.humGain.gain.value = 0.055;

    const humOsc1 = this.ctx.createOscillator();
    humOsc1.type = 'sawtooth';
    humOsc1.frequency.value = 60;

    const humOsc2 = this.ctx.createOscillator();
    humOsc2.type = 'sine';
    humOsc2.frequency.value = 120;

    humOsc1.connect(humFilter);
    humOsc2.connect(humFilter);
    humFilter.connect(this.humGain);
    this.humGain.connect(this.ambientGain);

    humOsc1.start();
    humOsc2.start();

    this.ambientNodes.push(
      osc1,
      osc2,
      lfo,
      lfoGain,
      droneFilter,
      droneGain,
      humOsc1,
      humOsc2,
      humFilter,
      this.humGain,
    );
  }

  public applySettings(settings: AudioSettings): void {
    this.settings = { ...settings };
    this.applyGainSettings();
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    this.applyGainSettings();
  }

  public setElectricalPower(restored: boolean): void {
    this.powerRestored = restored;
    if (this.ctx && this.humGain) {
      const target = restored ? 0.095 : 0.045;
      this.humGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
    }
  }

  private applyGainSettings(): void {
    if (!this.ctx || !this.masterGain || !this.ambientGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const effectiveMaster = this.settings.muted ? 0 : this.settings.masterVolume;
    const ambientMul = this.isPaused ? 0.0 : this.settings.ambientVolume;

    this.masterGain.gain.setTargetAtTime(effectiveMaster, now, 0.04);
    this.ambientGain.gain.setTargetAtTime(ambientMul, now, 0.08);
    this.sfxGain.gain.setTargetAtTime(this.isPaused ? 0.2 : 1.0, now, 0.04);
  }

  public update(dt: number, activeGameplay: boolean): void {
    if (!this.isStarted || !activeGameplay || this.isPaused || this.settings.muted) return;
    this.distantNoiseTimer -= dt;
    if (this.distantNoiseTimer <= 0) {
      this.playDistantMetallicNoise();
      this.distantNoiseTimer = 11 + Math.random() * 14;
    }
  }

  /**
   * Non-positional stereo procedural horror stinger for the jumpscare.
   * Plays directly into sfxGain -> masterGain at consistent volume regardless of camera direction/distance.
   */
  public playJumpscareStinger(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // 1. Sub-bass impact slam
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + 0.55);
    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.62, now + 0.018);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    sub.connect(subGain);
    subGain.connect(this.sfxGain);
    sub.start(now);
    sub.stop(now + 1.0);

    // 2. Dissonant metallic screech cluster (minor second + tritone)
    const freqs = [311.1, 329.6, 440.0, 622.2];
    const clusterGain = this.ctx.createGain();
    clusterGain.gain.setValueAtTime(0.001, now);
    clusterGain.gain.linearRampToValueAtTime(0.32, now + 0.03);
    clusterGain.gain.exponentialRampToValueAtTime(0.001, now + 1.25);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1450, now);
    bp.frequency.exponentialRampToValueAtTime(420, now + 1.15);
    bp.Q.value = 1.6;

    clusterGain.connect(bp);
    bp.connect(this.sfxGain);

    for (const f of freqs) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * 0.93, now + 1.2);
      osc.connect(clusterGain);
      osc.start(now);
      osc.stop(now + 1.3);
    }

    // 3. Sharp white-noise burst
    this.playNoiseBurst(0.38, 1800, 0.35, 0.01);
  }

  public playScareRumble(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(52, now);
    osc.frequency.linearRampToValueAtTime(38, now + 0.35);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  public playDistantMetallicNoise(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // Distant pipe resonance with soft stereo pan
    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = (Math.random() - 0.5) * 1.4;
      panner.connect(this.sfxGain);
    }
    const dest = panner ?? this.sfxGain;

    const baseFreq = 260 + Math.random() * 190;
    const ratios = [1, 1.54, 2.38];
    for (const r of ratios) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = baseFreq * r;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.045 / r, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 1.4 + Math.random() * 0.6);
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 2.1);
    }
  }

  public playDoorOpen(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // Mechanical latch click
    this.playNoiseBurst(0.06, 1200, 0.16, 0.005);

    // Subtle metallic hinge creak
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now + 0.05);
    osc.frequency.exponentialRampToValueAtTime(215, now + 0.34);
    osc.frequency.exponentialRampToValueAtTime(165, now + 0.55);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 540;
    filter.Q.value = 5;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now + 0.04);
    g.gain.linearRampToValueAtTime(0.11, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    osc.start(now + 0.04);
    osc.stop(now + 0.62);
  }

  public playDoorLocked(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const start = now + i * 0.13;
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = 148;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.12, start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.09);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.1);
    }
  }

  public playKeycardUnlock(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const notes = [660, 880, 1175];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + idx * 0.075;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  public playInteractChime(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playFlashlightClick(): void {
    if (!this.ctx || !this.sfxGain) return;
    this.playNoiseBurst(0.032, 2400, 0.2, 0.002);
  }

  public playElectricalSwitch(on: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    // Heavy breaker mechanical thud
    this.playNoiseBurst(0.09, 650, 0.28, 0.005);

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(on ? 85 : 165, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(on ? 190 : 55, now + 0.45);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now + 0.04);
    g.gain.linearRampToValueAtTime(0.18, now + 0.1);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    osc.start(now + 0.04);
    osc.stop(now + 0.52);
  }

  public playFootstep(sprinting: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const pitchJitter = 0.92 + Math.random() * 0.16;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime((sprinting ? 96 : 78) * pitchJitter, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.085);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(sprinting ? 0.15 : 0.09, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playEscapeSwell(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const chord = [220, 277.2, 329.6, 440];
    for (const freq of chord) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.085, now + 0.7);
      g.gain.exponentialRampToValueAtTime(0.001, now + 2.4);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 2.5);
    }
  }

  private playNoiseBurst(duration: number, centerFreq: number, volume: number, attack: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const sampleRate = this.ctx.sampleRate;
    const bufferSize = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, bufferSize, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = centerFreq;
    filter.Q.value = 1.2;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(volume, now + attack);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
  }

  public reset(): void {
    this.setElectricalPower(false);
    this.distantNoiseTimer = 9.0;
  }

  public dispose(): void {
    for (const n of this.ambientNodes) {
      try {
        if ('stop' in n && typeof (n as OscillatorNode).stop === 'function') {
          (n as OscillatorNode).stop();
        }
        n.disconnect();
      } catch {
        // already stopped
      }
    }
    this.ambientNodes.length = 0;
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.isStarted = false;
  }
}
