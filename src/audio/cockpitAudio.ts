import type { SimSoundEvent } from '../simulation/vehicleEngine';

/**
 * Procedural Web Audio synthesizer for luxury GT/EV cockpit sounds.
 * Zero external audio assets required.
 */
export class CockpitAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private initialized = false;

  // Continuous engine synth nodes
  private masterGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private oscLow: OscillatorNode | null = null;
  private oscHarm: OscillatorNode | null = null;
  private oscEvWhir: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.initialized) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.65;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Engine harmonic stack through warm lowpass filter
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 260;
      filter.Q.value = 1.6;
      this.engineFilter = filter;

      const engGain = ctx.createGain();
      engGain.gain.value = 0;
      this.engineGain = engGain;

      const oscLow = ctx.createOscillator();
      oscLow.type = 'sawtooth';
      oscLow.frequency.value = 54;

      const oscHarm = ctx.createOscillator();
      oscHarm.type = 'triangle';
      oscHarm.frequency.value = 108;

      const oscEvWhir = ctx.createOscillator();
      oscEvWhir.type = 'sine';
      oscEvWhir.frequency.value = 240;

      const lowGain = ctx.createGain();
      lowGain.gain.value = 0.45;
      const harmGain = ctx.createGain();
      harmGain.gain.value = 0.25;
      const evGain = ctx.createGain();
      evGain.gain.value = 0.08;

      oscLow.connect(lowGain).connect(filter);
      oscHarm.connect(harmGain).connect(filter);
      oscEvWhir.connect(evGain).connect(engGain);
      filter.connect(engGain).connect(master);

      oscLow.start();
      oscHarm.start();
      oscEvWhir.start();

      this.oscLow = oscLow;
      this.oscHarm = oscHarm;
      this.oscEvWhir = oscEvWhir;
      this.initialized = true;
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.65, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updateEngine(rpm: number, speedKmh: number, throttle: number, engineOn: boolean): void {
    if (!this.ctx || !this.engineGain || !this.oscLow || !this.oscHarm || !this.oscEvWhir || !this.engineFilter) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!engineOn || this.ctx.state !== 'running') {
      this.engineGain.gain.setTargetAtTime(0, now, 0.12);
      return;
    }

    const rpmNorm = Math.max(0, Math.min(1, rpm / 8000));
    const speedNorm = Math.max(0, Math.min(1, speedKmh / 260));

    // Luxury V6/Hybrid tone curve
    const baseFreq = 46 + rpmNorm * 142;
    this.oscLow.frequency.setTargetAtTime(baseFreq, now, 0.06);
    this.oscHarm.frequency.setTargetAtTime(baseFreq * 1.995, now, 0.06);
    this.oscEvWhir.frequency.setTargetAtTime(220 + speedNorm * 680 + rpmNorm * 160, now, 0.08);

    this.engineFilter.frequency.setTargetAtTime(220 + rpmNorm * 1150 + throttle * 380, now, 0.08);
    const targetGain = 0.045 + rpmNorm * 0.08 + throttle * 0.045;
    this.engineGain.gain.setTargetAtTime(targetGain, now, 0.08);
  }

  public playEvent(event: SimSoundEvent): void {
    if (this.muted) return;
    if (!this.ctx || this.ctx.state !== 'running' || !this.masterGain) return;
    const now = this.ctx.currentTime;

    switch (event) {
      case 'click':
        this.playPop(now, 880, 0.04, 0.08);
        break;
      case 'gear':
        this.playPop(now, 520, 0.06, 0.11);
        this.playPop(now + 0.045, 760, 0.05, 0.08);
        break;
      case 'signalOn':
        this.playRelayTick(now, 1480, 0.09);
        break;
      case 'signalOff':
        this.playRelayTick(now, 1080, 0.055);
        break;
      case 'start':
        this.playChime(now, [523.25, 659.25, 783.99, 1046.5], 0.08, 0.12);
        break;
      case 'stop':
        this.playChime(now, [783.99, 659.25, 523.25], 0.09, 0.1);
        break;
      case 'reset':
        this.playChime(now, [659.25, 987.77], 0.07, 0.1);
        break;
      case 'alert':
        this.playChime(now, [880, 880], 0.09, 0.09);
        break;
    }
  }

  private playPop(time: number, freq: number, duration: number, volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.65, time + duration);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    osc.connect(gain).connect(this.masterGain);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  private playRelayTick(time: number, freq: number, volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.45, time + 0.028);
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    filter.Q.value = 2.4;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.032);
    osc.connect(filter).connect(gain).connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.045);
  }

  private playChime(time: number, freqs: number[], spacing: number, volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    freqs.forEach((f, idx) => {
      const start = time + idx * spacing;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(volume, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
      osc.connect(gain).connect(this.masterGain!);
      osc.start(start);
      osc.stop(start + 0.45);
    });
  }

  public dispose(): void {
    try {
      this.oscLow?.stop();
      this.oscHarm?.stop();
      this.oscEvWhir?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore already closed audio contexts
    }
    this.initialized = false;
    this.ctx = null;
  }
}
