'use strict';
/* Phase 4: a small procedural score. Three moods (travel, town, battle) are generated
   from scales and patterns with WebAudio oscillators, scheduled a little ahead of time. */

const Music = {
  on: false, mode: 'travel', ctx: null, master: null, step: 0, next: 0, timer: 0,
  MODES: {
    travel: { bpm: 76, root: 50, scale: [0, 2, 3, 5, 7, 9, 10], wave: 'triangle', vol: 0.05, pad: true, drums: false },
    town: { bpm: 96, root: 55, scale: [0, 2, 4, 5, 7, 9, 11], wave: 'triangle', vol: 0.05, pad: false, drums: false },
    battle: { bpm: 118, root: 45, scale: [0, 2, 3, 5, 7, 8, 10], wave: 'sawtooth', vol: 0.035, pad: true, drums: true },
  },
  start() {
    if (this.on || !Prefs.music) return;
    const ctx = Sfx.ensure() || (() => { try { return new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } })();
    if (!ctx) return;
    this.ctx = ctx; this.master = ctx.createGain(); this.master.gain.value = 0.0001; this.master.connect(ctx.destination);
    this.master.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 2);
    this.on = true; this.next = ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 100);
  },
  stop() {
    if (!this.on) return;
    clearInterval(this.timer); this.on = false;
    const m = this.master; m.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.6);
    setTimeout(() => m.disconnect(), 800);
  },
  setMode(m) {
    if (m === this.mode || !this.MODES[m]) return;
    this.mode = m; this.step = 0;
    if (this.on) { const g = this.master.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(0.3, t); g.linearRampToValueAtTime(1, t + 1.5); }
  },
  note(midi, t, dur, wave, vol) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
    o.type = wave; o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
    f.type = 'lowpass'; f.frequency.value = wave === 'sawtooth' ? 900 : 2400;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f).connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  },
  drum(t, low) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(low ? 90 : 160, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.25);
    g.gain.setValueAtTime(low ? 0.22 : 0.1, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + 0.35);
  },
  schedule() {
    if (!this.on) return;
    const M = this.MODES[this.mode], sec = 60 / M.bpm / 2;
    while (this.next < this.ctx.currentTime + 0.3) {
      const s = this.step, t = this.next, bar = Math.floor(s / 16) % 4;
      const chord = [0, 3, 4, 2][bar];
      // melody: a wandering arpeggio over the bar's chord, with rests
      const pat = [0, 2, 4, 2, 7, 4, 2, 4];
      if (s % 2 === 0 || this.mode === 'battle') {
        const deg = (chord + pat[s % 8] + (s % 32 > 24 ? 2 : 0)) % M.scale.length, oct = Math.floor((chord + pat[s % 8]) / M.scale.length);
        if (Math.random() > (this.mode === 'travel' ? 0.3 : 0.15)) this.note(M.root + 12 + M.scale[deg] + oct * 12, t, sec * (this.mode === 'battle' ? 1.2 : 2.6), M.wave, M.vol);
      }
      if (s % 16 === 0) { // bass and pad
        this.note(M.root - 12 + M.scale[chord % M.scale.length], t, sec * 15, 'sine', 0.07);
        if (M.pad) for (const k of [0, 2, 4]) this.note(M.root + M.scale[(chord + k) % M.scale.length], t, sec * 15, 'sine', 0.018);
      }
      if (M.drums) { if (s % 4 === 0) this.drum(t, true); if (s % 8 === 6) this.drum(t, false); if ((this.momentum || 0.5) < 0.38 && s % 2 === 1) this.drum(t, false); }
      if (typeof factionLayer === 'function') factionLayer(M, s, t, sec);
      if (this.mode === 'battle' && (this.momentum || 0.5) > 0.62 && s % 4 === 2) this.note(M.root + 24 + M.scale[(chord + 4) % M.scale.length], t, sec * 0.8, 'triangle', 0.025);
      else if (this.mode === 'town' && s % 8 === 4) this.note(M.root + 24, t, 0.05, 'square', 0.01);
      this.step++; this.next += sec;
    }
  },
};
