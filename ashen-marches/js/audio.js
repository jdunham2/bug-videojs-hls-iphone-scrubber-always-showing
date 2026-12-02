'use strict';
/* Player preferences and tiny synthesized sound effects (WebAudio, no files). */

const Prefs = (() => {
  // phones start in performance mode: no shadows, lower resolution, thinner forests
  const phone = window.matchMedia && window.matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 700;
  let p = { three: true, sound: true, music: true, perf: !!phone };
  try { Object.assign(p, JSON.parse(localStorage.getItem('ashen-prefs') || '{}')); } catch (e) { /* storage unavailable */ }
  p.save = () => { try { localStorage.setItem('ashen-prefs', JSON.stringify({ three: p.three, sound: p.sound, music: p.music, perf: p.perf })); } catch (e) { /* ignore */ } };
  return p;
})();

const Sfx = {
  ctx: null,
  ensure() {
    if (this.ctx || !Prefs.sound) return this.ctx;
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; }
    return this.ctx;
  },
  tone(freq, dur, type, vol, slide, delay) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + (delay || 0);
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
    g.gain.setValueAtTime(vol || 0.15, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
  },
  noise(dur, vol, hp, delay) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + (delay || 0);
    const len = Math.max(1, (c.sampleRate * dur) | 0), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = c.createBufferSource(); s.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp || 800;
    const g = c.createGain(); g.gain.value = vol || 0.2;
    s.connect(f).connect(g).connect(c.destination); s.start(t);
  },
  play(name) {
    if (!Prefs.sound || !this.ensure()) return;
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    switch (name) {
      case 'hit': this.noise(0.12, 0.25, 600); this.tone(140, 0.12, 'square', 0.06, 0.5); break;
      case 'crit': this.noise(0.18, 0.3, 400); this.tone(220, 0.2, 'sawtooth', 0.08, 0.4); break;
      case 'miss': this.noise(0.15, 0.08, 2500); break;
      case 'bow': this.tone(600, 0.12, 'triangle', 0.06, 0.4); this.noise(0.08, 0.05, 3000); break;
      case 'kill': this.tone(180, 0.35, 'sawtooth', 0.08, 0.3); this.noise(0.25, 0.2, 300); break;
      case 'fall': this.tone(300, 0.6, 'sine', 0.12, 0.3); break;
      case 'stance': this.tone(520, 0.08, 'triangle', 0.06); this.tone(780, 0.1, 'triangle', 0.05, 1, 0.07); break;
      case 'horn': this.tone(196, 0.9, 'sawtooth', 0.05, 0.9); this.tone(147, 1.2, 'sawtooth', 0.04, 0.9, 0.5); break;
      case 'fanfare': [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.45, 'square', 0.04, 1, i * 0.16)); break;
      case 'win': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.08, 1, i * 0.12)); break;
      case 'lose': [392, 330, 262].forEach((f, i) => this.tone(f, 0.45, 'sine', 0.09, 1, i * 0.2)); break;
      case 'coin': this.tone(1200, 0.08, 'square', 0.04); this.tone(1600, 0.12, 'square', 0.04, 1, 0.06); break;
      case 'click': this.tone(700, 0.04, 'triangle', 0.04); break;
      case 'event': this.tone(330, 0.4, 'sine', 0.06); this.tone(495, 0.5, 'sine', 0.05, 1, 0.15); break;
      case 'war': this.tone(98, 0.6, 'sawtooth', 0.06); this.tone(98, 0.6, 'sawtooth', 0.05, 1, 0.3); break;
    }
  },
};
