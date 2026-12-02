'use strict';
/* Paper-doll figures: one base body, swappable helmet / armour / weapon / shield.
   All drawing is done in a 48-unit box centred on the tile, then scaled. */

const SKINS = ['#f1c9a5', '#e3b088', '#c98e62', '#9e6c47', '#6f4b31'];
const HAIRS = ['#2a1d14', '#5a3a22', '#8a5a2b', '#c9a15a', '#d8d0c0', '#7a2e1c', '#141414'];
const ORC_SKINS = ['#6f8f4a', '#5d7d3e', '#7d8f55', '#64744a'];
let PLAYER_COLOR = '#5fc4a6';
const LOOK_TABARD = { player: PLAYER_COLOR, valcrest: '#4f7fd0', guild: '#d9a83a', blackmaw: '#b33a2c', redtide: '#8d5ad0', paleflame: '#ece6d4', northmen: '#3f7d8c', hollow: null, merc: '#7b8794', bandit: null, militia: '#8a8f7a', wolf: null };

const ARMOR_COL = { rags: '#86704f', gambeson: '#c7b089', mail: '#8f969e', scale: '#a98a4f', scraps: '#6a6460', hide: '#7a6247' };

function newLook(kind, look) {
  if (kind === 'orc') return { kind, look, skin: U.pick(ORC_SKINS), hair: '#1a1a14', beard: false, style: U.ri(0, 2) };
  if (kind === 'wolf') return { kind, look, skin: U.pick(['#6d6a66', '#57524c', '#8a8379', '#3e3a36']) };
  if (look === 'hollow') return { kind, look, skin: U.pick(['#9aa596', '#8a9486', '#a8ad9c']), hair: '#3a3a34', beard: false, style: 0 };
  if (look === 'redtide') return { kind, look, skin: U.pick(SKINS), hair: U.pick(HAIRS), beard: U.chance(0.6), style: U.ri(0, 3), band: U.chance(0.5) };
  return { kind, look, skin: U.pick(SKINS), hair: U.pick(HAIRS), beard: U.chance(0.45), style: U.ri(0, 3), band: look === 'bandit' && U.chance(0.5) };
}

/* d: {kind, look, skin, hair, beard, style, band, weapon, armor, helmet, shield, tabard} */
function drawFigure(ctx, x, y, s, d, opt) {
  opt = opt || {};
  const facing = opt.facing || 1;
  const k = (s / 48) * (d.big ? 1.18 : 1) * (d.kind === 'orc' ? 1.08 : 1);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing * k, k);
  if (opt.alpha != null) ctx.globalAlpha = opt.alpha;
  if (!opt.noShadow) {
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ctx.beginPath(); ctx.ellipse(0, 17, 14, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (d.kind === 'wolf') { drawWolf(ctx, d); ctx.restore(); return; }
  if (d.kind === 'dragon') { ctx.scale(1.5, 1.5); drawDragon(ctx); ctx.restore(); return; }
  if (d.kind === 'ram' || d.kind === 'wagon') {
    ctx.fillStyle = '#6d4c2c'; rr(ctx, -16, 2, 32, 9, 2);
    ctx.fillStyle = d.kind === 'ram' ? '#7a6448' : '#e8dcc0'; ctx.beginPath(); ctx.moveTo(-15, 2); ctx.quadraticCurveTo(0, -16, 15, 2); ctx.fill();
    ctx.fillStyle = '#2a211a'; circ(ctx, -10, 13, 4); circ(ctx, 10, 13, 4);
    if (d.kind === 'ram') { ctx.fillStyle = '#3a2a1c'; ctx.fillRect(-10, 2, 30, 4); }
    ctx.restore(); return;
  }
  if (d.mounted) {
    ctx.fillStyle = '#5a3d26'; ctx.beginPath(); ctx.ellipse(0, 8, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-14, 10, 3, 9); ctx.fillRect(11, 10, 3, 9); ctx.fillRect(-8, 10, 3, 8); ctx.fillRect(6, 10, 3, 8);
    ctx.beginPath(); ctx.moveTo(12, 6); ctx.lineTo(22, -6); ctx.lineTo(25, -2); ctx.lineTo(16, 9); ctx.fill();
    ctx.translate(0, -10); ctx.scale(0.85, 0.85);
  }
  const tab = d.tabard !== undefined ? d.tabard : LOOK_TABARD[d.look];
  const W = d.weapon ? ITEMS[d.weapon] : null;
  // long weapons behind the body
  if (W && (d.weapon === 'spear' || d.weapon === 'pitchfork')) drawWeapon(ctx, d.weapon);
  // legs
  ctx.fillStyle = '#2d2620';
  rr(ctx, -6.5, 5, 4.5, 12, 1.5); rr(ctx, 2, 5, 4.5, 12, 1.5);
  ctx.fillStyle = '#1b1612'; rr(ctx, -7.5, 14.5, 6, 3, 1); rr(ctx, 1.5, 14.5, 6, 3, 1);
  // torso
  const ac = ARMOR_COL[d.armor] || '#86704f';
  ctx.fillStyle = ac;
  ctx.beginPath();
  ctx.moveTo(-9, -6); ctx.quadraticCurveTo(0, -9, 9, -6);
  ctx.lineTo(9.5, 8); ctx.lineTo(-9.5, 8); ctx.closePath(); ctx.fill();
  armorDetail(ctx, d.armor);
  if (tab) {
    ctx.fillStyle = tab;
    ctx.beginPath(); ctx.moveTo(-4, -7.5); ctx.lineTo(4, -7.5); ctx.lineTo(4.5, 9); ctx.lineTo(0, 11); ctx.lineTo(-4.5, 9); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(-9.5, 6, 19, 2.5); // belt
  // back arm
  ctx.fillStyle = shade(ac, -18); rr(ctx, -12.5, -5, 4.5, 10, 2);
  ctx.fillStyle = d.skin; circ(ctx, -10.3, 6, 2.6);
  // head
  const orc = d.kind === 'orc';
  ctx.fillStyle = d.skin;
  circ(ctx, 0.5, -14, orc ? 8 : 7);
  ctx.fillStyle = shade(d.skin, -25); circ(ctx, 6.4, -13.5, 1.6); // ear/cheek shade
  // face
  ctx.fillStyle = '#16110d';
  circ(ctx, 4.2, -15.2, 1.05);
  if (orc) {
    ctx.fillStyle = '#efe6cf';
    ctx.beginPath(); ctx.moveTo(3.5, -10); ctx.lineTo(4.5, -13); ctx.lineTo(5.6, -10); ctx.fill();
    ctx.fillStyle = '#a3322a'; ctx.fillRect(-1, -17.5, 7, 1.4); // war paint
  }
  if (!orc && d.age && typeof drawAgeLines === 'function') drawAgeLines(ctx, d);
  if (!orc && d.beard) { ctx.fillStyle = d.hair; ctx.beginPath(); ctx.moveTo(-1, -12); ctx.quadraticCurveTo(3, -5, 7, -11.5); ctx.lineTo(6.5, -10); ctx.quadraticCurveTo(3, -7.5, -1, -10.5); ctx.fill(); }
  // hair / helmet
  const hel = d.helmet || 'none';
  if (hel === 'none') {
    if (!orc) {
      ctx.fillStyle = d.band ? '#9c2f24' : d.hair;
      ctx.beginPath(); ctx.arc(0.5, -15, 7.3, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
      if (d.style === 1 && !d.band) { ctx.fillStyle = d.hair; rr(ctx, -7, -16, 4, 8, 2); }
      if (d.band) { ctx.fillStyle = '#9c2f24'; ctx.fillRect(-8.5, -15, 3, 5); }
    } else {
      ctx.fillStyle = d.hair; ctx.fillRect(-2, -22.5, 4, 4);
    }
  } else drawHelmet(ctx, hel, orc);
  if (d.shield) drawShield(ctx, d.shield, tab);
  // front arm + weapon
  if (W && !(d.weapon === 'spear' || d.weapon === 'pitchfork')) drawWeapon(ctx, d.weapon);
  ctx.fillStyle = shade(ac, -8); rr(ctx, 7.5, -5, 4.5, 10, 2);
  ctx.fillStyle = d.skin; circ(ctx, 10.5, 5.5, 2.7);
  ctx.restore();
}

function armorDetail(ctx, a) {
  ctx.save();
  if (a === 'mail') {
    ctx.fillStyle = 'rgba(255,255,255,.22)';
    for (let yy = -5; yy < 7; yy += 2.4) for (let xx = -8; xx < 9; xx += 2.4) circ(ctx, xx + ((yy * 10) % 2 ? 1.2 : 0), yy, 0.55);
  } else if (a === 'gambeson') {
    ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 0.8;
    for (let yy = -3; yy < 8; yy += 3) { ctx.beginPath(); ctx.moveTo(-9, yy); ctx.lineTo(9, yy); ctx.stroke(); }
  } else if (a === 'scale') {
    ctx.strokeStyle = 'rgba(60,40,10,.55)'; ctx.lineWidth = 0.8;
    for (let yy = -4; yy < 8; yy += 2.6) for (let xx = -8; xx < 9; xx += 3) { ctx.beginPath(); ctx.arc(xx, yy, 1.5, 0, Math.PI); ctx.stroke(); }
  } else if (a === 'scraps') {
    ctx.fillStyle = '#8a837c'; rr(ctx, -8, -5, 7, 6, 1); rr(ctx, 1, -2, 7, 7, 1);
    ctx.fillStyle = '#4b4642'; circ(ctx, -6.5, -3.5, 0.7); circ(ctx, 6.5, 0, 0.7);
  } else if (a === 'rags') {
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.moveTo(-9.5, 8); ctx.lineTo(-7, 11); ctx.lineTo(-4, 8); ctx.lineTo(-1, 11.5); ctx.lineTo(3, 8); ctx.lineTo(6, 11); ctx.lineTo(9.5, 8); ctx.fill();
  } else if (a === 'hide') {
    ctx.fillStyle = 'rgba(40,25,10,.3)'; for (let i = 0; i < 6; i++) circ(ctx, -6 + i * 2.4, -2 + (i % 2) * 4, 1.2);
  }
  ctx.restore();
}

function drawHelmet(ctx, h, orc) {
  const ox = 0.5, oy = -14, r = orc ? 8 : 7;
  if (h === 'hood') {
    ctx.fillStyle = '#4f4334';
    ctx.beginPath(); ctx.arc(ox, oy - 0.5, r + 1.6, Math.PI * 0.8, Math.PI * 2.15); ctx.lineTo(ox - 2, oy + 6); ctx.lineTo(ox - 8.5, oy + 5); ctx.closePath(); ctx.fill();
  } else if (h === 'cap') {
    ctx.fillStyle = '#9aa3ad'; ctx.beginPath(); ctx.arc(ox, oy - 1, r + 0.8, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7d858e'; ctx.fillRect(ox - r - 0.8, oy - 1.6, (r + 0.8) * 2, 2); ctx.fillRect(ox + 3, oy - 1.5, 1.6, 5.5);
  } else if (h === 'kettle') {
    ctx.fillStyle = '#8d959e'; ctx.beginPath(); ctx.arc(ox, oy - 1.5, r, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6f7780'; ctx.beginPath(); ctx.ellipse(ox, oy - 1.4, r + 4.5, 2, 0, 0, Math.PI * 2); ctx.fill();
  } else if (h === 'greathelm') {
    ctx.fillStyle = '#a8b0b8'; rr(ctx, ox - r - 0.6, oy - r - 1.5, (r + 0.6) * 2, r * 2 + 2.5, 3);
    ctx.fillStyle = '#20252a'; ctx.fillRect(ox - 1, oy - 2.4, r + 1, 1.6); ctx.fillRect(ox + 2.5, oy - 1, 1, 4);
    ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(ox - r + 1, oy - r, 2, r * 1.6);
  } else if (h === 'orchelm') {
    ctx.fillStyle = '#5b544e'; ctx.beginPath(); ctx.arc(ox, oy - 1, r + 0.5, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e4d9bf';
    ctx.beginPath(); ctx.moveTo(ox - r, oy - 3); ctx.quadraticCurveTo(ox - r - 6, oy - 8, ox - r - 3, oy - 14); ctx.quadraticCurveTo(ox - r - 2, oy - 8, ox - r + 3, oy - 5); ctx.fill();
    ctx.beginPath(); ctx.moveTo(ox + r, oy - 3); ctx.quadraticCurveTo(ox + r + 6, oy - 8, ox + r + 3, oy - 14); ctx.quadraticCurveTo(ox + r + 2, oy - 8, ox + r - 3, oy - 5); ctx.fill();
  }
}

function drawShield(ctx, sh, tab) {
  const col = tab || '#7a5b3a';
  if (sh === 'buckler') {
    ctx.fillStyle = '#5a4630'; circ(ctx, -11, 2, 6.5);
    ctx.fillStyle = col; circ(ctx, -11, 2, 5);
    ctx.fillStyle = '#c9ced4'; circ(ctx, -11, 2, 1.8);
  } else {
    ctx.fillStyle = '#3a2e22';
    ctx.beginPath(); ctx.moveTo(-17, -8); ctx.lineTo(-5, -8); ctx.lineTo(-5, 4); ctx.quadraticCurveTo(-8, 13, -11, 15); ctx.quadraticCurveTo(-14, 13, -17, 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(-15.8, -6.8); ctx.lineTo(-6.2, -6.8); ctx.lineTo(-6.2, 3.6); ctx.quadraticCurveTo(-8.4, 11, -11, 13.2); ctx.quadraticCurveTo(-13.6, 11, -15.8, 3.6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(-11.6, -6.8, 1.2, 18);
  }
}

function drawWeapon(ctx, w) {
  ctx.save();
  ctx.lineCap = 'round';
  const wood = '#6d4c2c', steel = '#c9d0d6', dark = '#3a3f45';
  const line = (x1, y1, x2, y2, wd, c) => { ctx.strokeStyle = c; ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  switch (w) {
    case 'sword': case 'lance':
      line(10.5, 5, 12, 1, 2.2, '#4a3524');
      line(8, 1.5, 15, 0, 2, '#9b8a5a');
      line(12, 0.5, w === 'lance' ? 20 : 18, w === 'lance' ? -22 : -18, 2.6, steel);
      break;
    case 'dagger':
      line(10.5, 5, 11.5, 2, 2, '#4a3524'); line(9, 2.4, 14, 1.6, 1.5, '#9b8a5a'); line(11.5, 2, 14.5, -6, 2.2, steel); break;
    case 'club':
      line(10.5, 7, 15, -10, 3, wood); ctx.fillStyle = '#5b3e24'; circ(ctx, 15.4, -11, 3.4); break;
    case 'axe': case 'cleaver':
      line(10.5, 8, 14, -12, 2.4, wood);
      ctx.fillStyle = steel;
      ctx.beginPath();
      if (w === 'axe') { ctx.moveTo(13, -9); ctx.quadraticCurveTo(21, -12, 20, -4); ctx.lineTo(14, -6); }
      else { ctx.moveTo(12.5, -13); ctx.lineTo(22, -14); ctx.quadraticCurveTo(24, -6, 19, -2); ctx.lineTo(13, -4); }
      ctx.closePath(); ctx.fill();
      break;
    case 'mace':
      line(10.5, 7, 14, -9, 2.4, wood); ctx.fillStyle = dark; circ(ctx, 14.5, -10.5, 3.6);
      ctx.fillStyle = steel; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; circ(ctx, 14.5 + Math.cos(a) * 3.6, -10.5 + Math.sin(a) * 3.6, 1.1); }
      break;
    case 'maul':
      line(9, 12, 15, -14, 3, wood); ctx.fillStyle = '#4c4844'; rr(ctx, 9.5, -21, 12, 8, 1.5); break;
    case 'spear': case 'pitchfork':
      line(5, 14, 19, -24, 2.2, wood);
      ctx.fillStyle = steel;
      if (w === 'spear') { ctx.beginPath(); ctx.moveTo(18, -21); ctx.lineTo(21.5, -30); ctx.lineTo(20.5, -20); ctx.fill(); }
      else { line(17, -22, 18.5, -28, 1.3, '#9aa0a5'); line(19, -22, 21, -28, 1.3, '#9aa0a5'); line(16.5, -21.5, 20, -21, 1.4, '#9aa0a5'); }
      break;
    case 'bow':
      ctx.strokeStyle = wood; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(9, -2, 12, -Math.PI * 0.42, Math.PI * 0.42); ctx.stroke();
      ctx.strokeStyle = '#e8e2d0'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(12.7, -13.4); ctx.lineTo(12.7, 9.4); ctx.stroke();
      break;
    case 'crossbow':
      line(4, 3, 20, 1, 3, wood); line(17, -6, 18, 8, 2, '#5b5048'); ctx.strokeStyle = '#e8e2d0'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(17.5, -6); ctx.lineTo(11, 2); ctx.lineTo(18, 8); ctx.stroke();
      break;
  }
  ctx.restore();
}

function drawWolf(ctx, d) {
  const c = d.skin, dk = shade(c, -30);
  ctx.fillStyle = dk;
  rr(ctx, -12, 4, 3.5, 12, 1.5); rr(ctx, 7, 4, 3.5, 12, 1.5);
  ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-14, -1); ctx.quadraticCurveTo(-22, -4, -21, -12); ctx.stroke();
  ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(-1, 0, 15, 8, 0, 0, Math.PI * 2); ctx.fill();
  rr(ctx, -9, 4, 3.5, 12, 1.5); rr(ctx, 10, 4, 3.5, 12, 1.5);
  ctx.beginPath(); ctx.moveTo(9, -6); ctx.lineTo(16, -14); ctx.lineTo(23, -9); ctx.lineTo(24, -5); ctx.lineTo(16, -2); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(13, -12); ctx.lineTo(14, -19); ctx.lineTo(17.5, -13); ctx.fill();
  ctx.fillStyle = '#f2c84b'; circ(ctx, 17.8, -10, 1.2);
  ctx.fillStyle = '#111'; circ(ctx, 24, -6.5, 1.2);
  ctx.fillStyle = shade(c, 25); ctx.beginPath(); ctx.ellipse(1, 4, 9, 3, 0, 0, Math.PI); ctx.fill();
}

function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); ctx.fill(); }
function circ(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = U.clamp((n >> 16) + amt, 0, 255), g = U.clamp(((n >> 8) & 255) + amt, 0, 255), b = U.clamp((n & 255) + amt, 0, 255);
  return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
}

/* Doll description from a merc record. */
function mercDoll(m) {
  return { kind: 'human', look: 'player', skin: m.looks.skin, hair: m.looks.hair, beard: m.looks.beard, style: m.looks.style,
    weapon: m.weapon && m.weapon.base, armor: m.armor ? m.armor.base : 'rags', helmet: m.helmet ? m.helmet.base : 'none', shield: m.shield && m.shield.base,
    wq: m.weapon ? (m.weapon.unique ? 4 : qOf(m.weapon)) : 1, aq: m.armor ? qOf(m.armor) : 1, ...(typeof ageDoll === 'function' ? ageDoll({ hair: m.looks.hair }, m) : {}) };
}

const _portraitCache = new Map();
function portraitCanvas(doll, size, bg) {
  const key = JSON.stringify(doll) + size + bg;
  let src = _portraitCache.get(key);
  if (!src) {
    const c = document.createElement('canvas');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = size * dpr; c.height = size * dpr;
    const ctx = c.getContext('2d');
    ctx.scale(dpr, dpr);
    if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, size, size); }
    const s = doll.kind === 'wolf' ? size * 1.1 : size * 1.5;
    const yOff = doll.kind === 'wolf' ? size * 0.55 : size * 0.9;
    drawFigure(ctx, size * 0.5 - (doll.kind === 'wolf' ? 0 : size * 0.03), yOff, s, doll, { noShadow: true });
    src = c.toDataURL();
    if (_portraitCache.size > 300) _portraitCache.clear();
    _portraitCache.set(key, src);
  }
  return src;
}
function portraitImg(doll, size, cls) {
  if (typeof Portrait3D !== 'undefined' && size >= 36 && Portrait3D.ok()) {
    const k = Portrait3D.key(doll, size), src = Portrait3D.get(doll, size);
    if (!src) Portrait3D.request(doll, size);
    return `<img class="${cls || 'pt'}${src ? ' p3d' : ''}" width="${size}" height="${size}" alt="" data-p3="${U.esc(k)}" src="${src || portraitCanvas(doll, size, null)}">`;
  }
  return `<img class="${cls || 'pt'}" width="${size}" height="${size}" alt="" src="${portraitCanvas(doll, size, null)}">`;
}
