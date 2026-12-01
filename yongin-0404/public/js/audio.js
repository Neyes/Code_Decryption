/* 효과음 엔진 — 외부 음원 없이 Web Audio API로만 합성합니다. window.Sfx */
(function () {
  'use strict';
  const NOTE = { 도: 523.25, 레: 587.33, 미: 659.25, 파: 698.46, 솔: 783.99, 라: 880.0, 시: 987.77 };
  const S = {
    ctx: null, master: null, duck: null, echo: null, on: true, level: 1, drone: null, ringT: null, heartT: null, radio: null,
    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        const c = this.ctx = new AC();
        this.duck = c.createGain(); this.duck.gain.value = 1;
        this.master = c.createGain(); this.master.gain.value = 0.85;
        const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
        this.master.connect(this.duck).connect(comp).connect(c.destination);
        const d = c.createDelay(1.2); d.delayTime.value = 0.34;
        const fb = c.createGain(); fb.gain.value = 0.45;
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1600;
        d.connect(lp).connect(fb).connect(d); lp.connect(this.master);
        this.echo = d;
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    },
    ok() { return this.on && this.ctx && this.ctx.state === 'running'; },
    now() { return this.ctx.currentTime; },
    out(pan) { if (pan == null || !this.ctx.createStereoPanner) return this.master; const p = this.ctx.createStereoPanner(); p.pan.value = pan; p.connect(this.master); return p; },
    tone(f, at, dur, o) {
      o = o || {}; const c = this.ctx, t = this.now() + (at || 0);
      const osc = c.createOscillator(), g = c.createGain();
      osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(f, t);
      if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
      if (o.detune) osc.detune.value = o.detune;
      const peak = (o.gain == null ? 0.2 : o.gain) * this.level;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + (o.attack || 0.01)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const dest = o.dest || this.out(o.pan);
      osc.connect(g).connect(dest); if (o.wet) g.connect(this.echo);
      osc.start(t); osc.stop(t + dur + 0.05);
      return osc;
    },
    buf(sec, brown) {
      const c = this.ctx, b = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * sec)), c.sampleRate), d = b.getChannelData(0);
      let last = 0;
      for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w; }
      return b;
    },
    noise(at, dur, o) {
      o = o || {}; const c = this.ctx, t = this.now() + (at || 0);
      const src = c.createBufferSource(); src.buffer = this.buf(dur + 0.1, o.brown);
      const f = c.createBiquadFilter(); f.type = o.filter || 'lowpass'; f.frequency.value = o.freq || 500; f.Q.value = o.q || 0.7;
      const g = c.createGain(); const peak = (o.gain || 0.2) * this.level;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + (o.attack || 0.04)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(f).connect(g).connect(o.dest || this.out(o.pan)); if (o.wet) g.connect(this.echo);
      if (o.trem) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = o.trem; lg.gain.value = peak * 0.8; l.connect(lg).connect(g.gain); l.start(t); l.stop(t + dur); }
      src.start(t); src.stop(t + dur + 0.05);
    },

    /* --- 배경 --- */
    ambience(start) {
      if (!this.ctx) return;
      if (!start) { if (this.drone) { this.drone.forEach((n) => { try { n.stop(); } catch (e) {} }); this.drone = null; } return; }
      if (this.drone || !this.on) return;
      const c = this.ctx, g = c.createGain(); g.gain.value = 0.05 * this.level; g.connect(this.master);
      const o1 = c.createOscillator(), o2 = c.createOscillator(); o1.frequency.value = 55; o2.frequency.value = 55.7; o1.type = o2.type = 'sine';
      const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 0.03 * this.level; lfo.connect(lg).connect(g.gain);
      const hum = c.createBufferSource(); hum.buffer = this.buf(4, true); hum.loop = true; const hf = c.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 160; const hg = c.createGain(); hg.gain.value = 0.25 * this.level;
      o1.connect(g); o2.connect(g); hum.connect(hf).connect(hg).connect(this.master);
      [o1, o2, lfo, hum].forEach((n) => n.start());
      this.drone = [o1, o2, lfo, hum];
    },
    silence(ms) { if (!this.ctx) return; const g = this.duck.gain, t = this.now(); g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0.02, t + 0.25); g.setValueAtTime(0.02, t + ms / 1000); g.linearRampToValueAtTime(1, t + ms / 1000 + 0.05); },

    /* --- 공포 --- */
    bell() {
      if (!this.ok()) return;
      let at = 0.02;
      ['솔', '미', '파', '레'].forEach((n, i) => {
        const f = NOTE[n] * 0.5, dur = 0.7 + i * 0.38, sag = 0.94 - i * 0.045;
        this.tone(f, at, dur + 0.6, { to: f * sag, gain: 0.22, wet: true });
        this.tone(f * 2.01, at, dur, { to: f * 2 * sag * 0.97, gain: 0.05, type: 'triangle', wet: true });
        this.tone(f * 0.5, at, dur + 0.4, { to: f * 0.5 * sag, gain: 0.08, detune: -35 });
        at += dur * 0.85;
      });
      this.noise(0, at + 1.2, { brown: true, freq: 110, gain: 0.5, attack: 0.3, trem: 3.3 });
      this.tone(38, 0, at + 1.2, { gain: 0.25, attack: 0.4 });
    },
    pa() { if (!this.ok()) return; [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => { this.tone(f, i * 0.42, 1.3, { gain: 0.12, wet: true }); this.tone(f * 2, i * 0.42, 0.6, { gain: 0.02 }); }); this.noise(1.8, 4, { filter: 'bandpass', freq: 1800, q: 0.5, gain: 0.03 }); },
    glitch() { if (!this.ok()) return; for (let i = 0; i < 14; i++) this.tone(80 + Math.random() * 1800, i * 0.09, 0.07, { type: 'square', gain: 0.05 }); this.bell(); },
    footsteps(near) {
      if (!this.ok()) return;
      const n = near ? 10 : 7;
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1); const pan = -1 + k * (near ? 1.0 : 0.6); const gain = (near ? 0.18 + k * 0.5 : 0.12 + k * 0.12);
        this.noise(i * 0.58, 0.16, { brown: true, freq: 180, gain, attack: 0.005, pan, wet: true });
        this.tone(60, i * 0.58, 0.18, { to: 40, gain: gain * 0.6, pan });
      }
    },
    slam() { if (!this.ok()) return; this.noise(0, 0.5, { freq: 900, gain: 0.7, attack: 0.003, wet: true }); this.tone(70, 0, 0.6, { to: 35, gain: 0.5, attack: 0.003 }); },
    whisper() { if (!this.ok()) return; const pan = Math.random() * 2 - 1; for (let i = 0; i < 4; i++) this.noise(i * 0.55, 0.5, { filter: 'bandpass', freq: 2600 + Math.random() * 1200, q: 3, gain: 0.12, trem: 9 + Math.random() * 6, pan, wet: true }); },
    typing() { if (!this.ok()) return; for (let i = 0; i < 9; i++) this.noise(i * 0.13 + Math.random() * 0.05, 0.03, { filter: 'highpass', freq: 3000, gain: 0.05, attack: 0.002 }); },
    flicker() { if (!this.ok()) return; for (let i = 0; i < 6; i++) { this.tone(120, i * 0.22, 0.16, { type: 'sawtooth', gain: 0.06 }); this.noise(i * 0.22, 0.05, { filter: 'highpass', freq: 4000, gain: 0.12, attack: 0.002 }); } },
    blackout() { if (!this.ok()) return; this.tone(440, 0, 1.1, { to: 30, type: 'sawtooth', gain: 0.12 }); this.noise(0, 0.4, { filter: 'highpass', freq: 3000, gain: 0.1 }); },
    jumpscare() {
      if (!this.ok()) return;
      [233.08, 246.94, 261.63, 277.18, 466.16].forEach((f) => this.tone(f, 0, 1.4, { type: 'sawtooth', gain: 0.16, attack: 0.004 }));
      this.noise(0, 0.9, { filter: 'highpass', freq: 800, gain: 0.8, attack: 0.002 });
      this.tone(50, 0, 1.2, { to: 30, gain: 0.6, attack: 0.002 });
    },
    heartbeat(on) {
      clearInterval(this.heartT); this.heartT = null;
      if (!on || !this.ctx) return;
      const beat = () => { if (!this.ok()) return; this.tone(55, 0, 0.18, { to: 40, gain: 0.35, attack: 0.005 }); this.tone(55, 0.24, 0.2, { to: 38, gain: 0.25, attack: 0.005 }); };
      beat(); this.heartT = setInterval(beat, 950);
    },
    ring(on) {
      clearInterval(this.ringT); this.ringT = null;
      if (!on) return;
      const r = () => { if (!this.ok()) return; [0, 0.18, 0.36, 0.54].forEach((t, i) => this.tone([1318.5, 1046.5, 1174.7, 1568][i], t, 0.16, { gain: 0.1, type: 'triangle' })); [1.1, 1.28, 1.46, 1.64].forEach((t, i) => this.tone([1318.5, 1046.5, 1174.7, 1568][i], t, 0.16, { gain: 0.1, type: 'triangle' })); };
      r(); this.ringT = setInterval(r, 3000);
    },
    vibrate() { if (!this.ok()) return; this.tone(150, 0, 0.35, { type: 'square', gain: 0.03 }); this.tone(150, 0.5, 0.35, { type: 'square', gain: 0.03 }); },
    notify() { if (!this.ok()) return; this.tone(1320, 0, 0.12, { gain: 0.07 }); this.tone(990, 0.09, 0.16, { gain: 0.06 }); },
    ghost() { if (!this.ok()) return; this.tone(880, 0, 0.5, { to: 600, gain: 0.08, detune: 18, wet: true }); this.tone(884, 0.02, 0.5, { to: 590, gain: 0.06, detune: -22 }); },
    key() { if (!this.ok()) return; this.tone(1700, 0, 0.035, { gain: 0.04, type: 'square' }); },
    good() { if (!this.ok()) return; [523.25, 659.25, 783.99].forEach((f, i) => this.tone(f, i * 0.09, 0.4, { gain: 0.12, wet: true })); },
    bad() { if (!this.ok()) return; this.tone(110, 0, 0.5, { gain: 0.16, type: 'square' }); this.tone(104, 0, 0.5, { gain: 0.1, type: 'sawtooth' }); },
    unlockSound() { if (!this.ok()) return; this.noise(0, 0.06, { filter: 'highpass', freq: 2500, gain: 0.12, attack: 0.002 }); this.tone(880, 0.05, 0.12, { gain: 0.05 }); },
    camera() { if (!this.ok()) return; this.noise(0, 0.05, { filter: 'highpass', freq: 3000, gain: 0.3, attack: 0.001 }); this.noise(0.08, 0.06, { filter: 'highpass', freq: 2500, gain: 0.25, attack: 0.001 }); },
    shutter() { if (!this.ok()) return; this.noise(0, 2.4, { freq: 230, gain: 0.4, trem: 18, attack: 0.2 }); },
    escape() { if (!this.ok()) return; this.shutter(); [392, 493.88, 587.33, 783.99].forEach((f, i) => this.tone(f, 2.3 + i * 0.25, 1.8, { gain: 0.1, wet: true })); },
    powerOff() { if (!this.ok()) return; this.tone(880, 0, 1.0, { to: 30, gain: 0.2, type: 'sawtooth' }); this.noise(0, 0.8, { filter: 'highpass', freq: 2000, gain: 0.1 }); setTimeout(() => this.bell(), 900); },
    melody(names) {
      if (!this.ok()) return 0;
      names.forEach((n, i) => { const f = NOTE[n] || 523; this.tone(f, i * 0.62, 0.9, { gain: 0.16, wet: true }); this.tone(f * 2, i * 0.62, 0.4, { gain: 0.03, type: 'triangle' }); });
      return names.length * 0.62 + 0.6;
    },
    mumble(sec) { if (!this.ok()) return; this.noise(0, sec, { filter: 'bandpass', freq: 750, q: 2.5, gain: 0.16, trem: 6.5 }); },
    hiss(sec) { if (!this.ok()) return; this.noise(0, sec, { filter: 'bandpass', freq: 3000, q: 0.4, gain: 0.035, attack: 0.2 }); },
    radioOn(on) {
      if (this.radio) { try { this.radio.src.stop(); this.radio.hum.stop(); } catch (e) {} this.radio = null; }
      if (!on || !this.ok()) return;
      const c = this.ctx, src = c.createBufferSource(); src.buffer = this.buf(2); src.loop = true;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.Q.value = 0.6;
      const ng = c.createGain(); ng.gain.value = 0.05; src.connect(bp).connect(ng).connect(this.master); src.start();
      const hum = c.createOscillator(); hum.type = 'triangle'; hum.frequency.value = 220; const hg = c.createGain(); hg.gain.value = 0; hum.connect(hg).connect(this.master); hum.start();
      this.radio = { src, ng, hum, hg };
    },
    radioMix(dist) { if (!this.radio) return; const lock = dist < 0.05; this.radio.ng.gain.value = (lock ? 0.008 : Math.min(0.09, 0.03 + dist * 0.06)) * this.level; this.radio.hg.gain.value = (lock ? 0.03 : 0) * this.level; }
  };
  window.Sfx = S;
})();
