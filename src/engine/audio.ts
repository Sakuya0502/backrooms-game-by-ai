import { AmbientAudioKind } from '../types/game';

class BackroomsAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientNodes: AudioNode[] = [];
  private ambientTimer: number | null = null;
  private muted = false;
  private currentKind: AmbientAudioKind | null = null;
  private lastStepTime = 0;
  private lastHeartbeatTime = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.42;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
    if (this.currentKind && !this.muted && this.ambientNodes.length === 0) {
      this.setAmbient(this.currentKind);
    }
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.42, this.ctx.currentTime, 0.05);
    }
    if (!m && this.currentKind) {
      this.setAmbient(this.currentKind);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public stopAmbient() {
    if (this.ambientTimer !== null) {
      window.clearInterval(this.ambientTimer);
      this.ambientTimer = null;
    }
    for (const n of this.ambientNodes) {
      try {
        if ('stop' in n && typeof (n as OscillatorNode).stop === 'function') {
          (n as OscillatorNode).stop();
        }
        n.disconnect();
      } catch {
        // ignore already stopped
      }
    }
    this.ambientNodes = [];
  }

  public setAmbient(kind: AmbientAudioKind) {
    this.currentKind = kind;
    this.stopAmbient();
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const addOsc = (type: OscillatorType, freq: number, gainVal: number, detune = 0) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      osc.detune.value = detune;
      gain.gain.value = gainVal;
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start();
      this.ambientNodes.push(osc, gain);
      return { osc, gain };
    };

    switch (kind) {
      case 'fluorescent_hum': {
        // Classic 60Hz & 120Hz Backrooms Level 0 hum
        addOsc('sawtooth', 60, 0.045);
        addOsc('sine', 120, 0.05);
        addOsc('triangle', 180, 0.015);
        break;
      }
      case 'industrial_drone': {
        addOsc('sawtooth', 48, 0.045);
        addOsc('sine', 72, 0.04);
        break;
      }
      case 'alarm_sprint': {
        // Blaring Level ! hospital klaxon pulse
        const { osc, gain } = addOsc('sawtooth', 440, 0.08);
        let high = true;
        this.ambientTimer = window.setInterval(() => {
          if (!this.ctx || this.muted) return;
          const now = this.ctx.currentTime;
          osc.frequency.setTargetAtTime(high ? 680 : 410, now, 0.04);
          gain.gain.setTargetAtTime(high ? 0.1 : 0.04, now, 0.04);
          high = !high;
        }, 480);
        break;
      }
      case 'hotel_vinyl': {
        addOsc('sine', 146.8, 0.035);
        addOsc('triangle', 220, 0.02, -8);
        break;
      }
      case 'ocean_waves': {
        const bufferSize = ctx.sampleRate * 2;
        const buf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 320;
        const g = ctx.createGain();
        g.gain.value = 0.08;
        src.connect(filter);
        filter.connect(g);
        g.connect(this.masterGain);
        src.start();
        this.ambientNodes.push(src, filter, g);
        break;
      }
      case 'synthwave_pad': {
        addOsc('triangle', 130.81, 0.04);
        addOsc('sine', 196.0, 0.032, 4);
        addOsc('sine', 246.94, 0.022, -4);
        break;
      }
      case 'hell_rumble': {
        addOsc('sawtooth', 38, 0.09);
        addOsc('triangle', 57, 0.055);
        break;
      }
      case 'party_music': {
        const notes = [261.6, 329.6, 392.0, 329.6, 293.7, 349.2, 329.6, 246.9];
        let step = 0;
        this.ambientTimer = window.setInterval(() => {
          if (!this.ctx || this.muted || !this.masterGain) return;
          const now = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(notes[step % notes.length], now);
          osc.detune.setValueAtTime((Math.random() - 0.5) * 28, now);
          g.gain.setValueAtTime(0.055, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
          osc.connect(g);
          g.connect(this.masterGain);
          osc.start(now);
          osc.stop(now + 0.58);
          step++;
        }, 620);
        break;
      }
      case 'metro_hum': {
        addOsc('sine', 64, 0.05);
        addOsc('triangle', 96, 0.03);
        break;
      }
      case 'pool_echo': {
        addOsc('sine', 174.6, 0.035);
        addOsc('sine', 261.6, 0.025, 3);
        break;
      }
      case 'glitch_static': {
        addOsc('square', 55, 0.035);
        this.ambientTimer = window.setInterval(() => {
          if (!this.ctx || this.muted || !this.masterGain) return;
          if (Math.random() > 0.45) return;
          const now = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.value = 180 + Math.random() * 1400;
          g.gain.setValueAtTime(0.04, now);
          g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
          osc.connect(g);
          g.connect(this.masterGain);
          osc.start(now);
          osc.stop(now + 0.08);
        }, 420);
        break;
      }
      case 'cavern_drip':
      case 'suburban_wind':
      case 'void_whisper':
      case 'library_quiet':
      default: {
        addOsc('sine', 52, 0.04);
        addOsc('sine', 105, 0.018, 6);
        break;
      }
    }
  }

  public playFootstep(surface: string, sprinting: boolean) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = performance.now();
    const minInterval = sprinting ? 290 : 460;
    if (now - this.lastStepTime < minInterval) return;
    this.lastStepTime = now;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    let freq = 110;
    let dur = 0.08;
    if (surface === 'water') {
      freq = 320 + Math.random() * 140;
      osc.type = 'triangle';
      dur = 0.14;
    } else if (surface === 'metal') {
      freq = 190 + Math.random() * 40;
      osc.type = 'square';
    } else if (surface === 'tile' || surface === 'concrete') {
      freq = 145 + Math.random() * 25;
      osc.type = 'triangle';
    } else {
      freq = 85 + Math.random() * 20;
      osc.type = 'sine';
    }
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(35, t + dur);
    g.gain.setValueAtTime(sprinting ? 0.11 : 0.07, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  public playHeartbeat(intensity: number) {
    if (intensity < 0.25) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = performance.now();
    const interval = Math.max(360, 1050 - intensity * 650);
    if (now - this.lastHeartbeatTime < interval) return;
    this.lastHeartbeatTime = now;

    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(62, t);
    osc.frequency.exponentialRampToValueAtTime(30, t + 0.16);
    g.gain.setValueAtTime(0.16 * intensity, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  public playDamage() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.35);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.4);
  }

  public playPickup() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(840, t + 0.12);
    g.gain.setValueAtTime(0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  public playFlashlightClick() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(980, t);
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.05);
  }

  public playFiresaltBlast() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(640, t);
    osc.frequency.exponentialRampToValueAtTime(75, t + 0.45);
    g.gain.setValueAtTime(0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.5);
  }

  public playLevelTransition() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.35);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.48);
  }

  public dispose() {
    this.stopAmbient();
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }
}

export const audio = new BackroomsAudio();
