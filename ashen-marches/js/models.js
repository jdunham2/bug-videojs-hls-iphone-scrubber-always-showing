'use strict';
/* Low-poly 3D paper dolls: one base body, swappable helmet / armour / weapon / shield meshes,
   built from the same doll descriptions the 2D sprites use. One unit = one battle tile.
   Figures face +X; their right hand is on +Z. */

const M3 = {
  _mat: new Map(), _geo: new Map(),
  available() { return typeof THREE !== 'undefined'; },

  mat(color, opt) {
    const key = color + (opt ? JSON.stringify(opt) : '');
    let m = this._mat.get(key);
    if (!m) {
      if (opt && opt.metal) m = new THREE.MeshPhongMaterial({ color, shininess: opt.shine ? 140 : 60, specular: opt.shine ? 0xffffff : 0x666666, emissive: opt.glow || 0x000000, flatShading: true });
      else if (opt && opt.basic) m = new THREE.MeshBasicMaterial({ color, transparent: !!opt.opacity, opacity: opt.opacity ?? 1, depthWrite: !opt.opacity });
      else m = new THREE.MeshLambertMaterial({ color, side: opt && opt.double ? THREE.DoubleSide : THREE.FrontSide });
      this._mat.set(key, m);
    }
    return m;
  },
  geo(key, make) { let g = this._geo.get(key); if (!g) { g = make(); this._geo.set(key, g); } return g; },
  box(w, h, d) { return this.geo(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)); },
  sph(r, seg, tl) { return this.geo(`s${r},${seg},${tl}`, () => new THREE.SphereGeometry(r, seg || 10, Math.max(4, (seg || 10) * 0.7 | 0), 0, Math.PI * 2, 0, tl || Math.PI)); },
  cyl(rt, rb, h, seg) { return this.geo(`c${rt},${rb},${h},${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg || 8)); },
  cone(r, h, seg) { return this.geo(`k${r},${h},${seg}`, () => new THREE.ConeGeometry(r, h, seg || 8)); },
  mesh(geo, mat, x, y, z, shadow) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (shadow !== false) m.castShadow = true;
    return m;
  },

  figure(d) {
    if (d.mounted) return this.rider(d);
    const g = new THREE.Group();
    if (d.kind === 'wolf') { this.wolf(g, d); g.userData.kind = 'wolf'; return g; }
    if (d.kind === 'dragon') { this.dragon(g); g.userData.kind = 'wolf'; return g; }
    if (d.kind === 'ram') { this.ram(g); g.userData.kind = 'wolf'; return g; }
    if (d.kind === 'wagon') { this.wagon(g); g.userData.kind = 'wolf'; return g; }
    const orc = d.kind === 'orc';
    const sc = (d.big ? 1.2 : 1) * (orc ? 1.08 : 1);
    const body = new THREE.Group(); g.add(body); g.userData.body = body;
    const tab = d.tabard !== undefined ? d.tabard : LOOK_TABARD[d.look];
    const armorCol = ARMOR_COL[d.armor] || '#86704f';
    const metalArmor = d.armor === 'mail' || d.armor === 'scale' || d.armor === 'scraps';
    const legs = this.mat('#2d2620');
    body.add(this.mesh(this.box(0.1, 0.3, 0.1), legs, 0, 0.15, 0.065), this.mesh(this.box(0.1, 0.3, 0.1), legs, 0, 0.15, -0.065));
    body.add(this.mesh(this.box(0.14, 0.05, 0.11), this.mat('#1b1612'), 0.025, 0.025, 0.065), this.mesh(this.box(0.14, 0.05, 0.11), this.mat('#1b1612'), 0.025, 0.025, -0.065));
    const torso = this.mesh(this.box(0.2, 0.32, 0.3), this.mat(armorCol, metalArmor ? { metal: true } : null), 0, 0.46, 0);
    body.add(torso);
    if (d.armor === 'rags' || d.armor === 'gambeson') body.add(this.mesh(this.box(0.22, 0.08, 0.32), this.mat(shade(armorCol, -20)), 0, 0.3, 0));
    if (d.armor === 'scraps') body.add(this.mesh(this.box(0.04, 0.14, 0.24), this.mat('#8a837c', { metal: true }), 0.11, 0.5, 0));
    if (tab) body.add(this.mesh(this.box(0.02, 0.34, 0.13), this.mat(tab), 0.105, 0.44, 0));
    // fine and masterwork armour gets a trim at the collar and hem
    if ((d.aq || 1) >= 2) { const trim = this.mat(d.aq >= 3 ? '#e6b34d' : '#dfe6ee', { metal: true, shine: true }); body.add(this.mesh(this.box(0.215, 0.035, 0.315), trim, 0, 0.6, 0), this.mesh(this.box(0.215, 0.03, 0.315), trim, 0, 0.31, 0)); }
    body.add(this.mesh(this.box(0.21, 0.04, 0.31), this.mat('#3a2a1c'), 0, 0.33, 0));
    const armMat = this.mat(shade(armorCol, -12));
    body.add(this.mesh(this.box(0.09, 0.28, 0.08), armMat, 0, 0.45, 0.195), this.mesh(this.box(0.09, 0.28, 0.08), armMat, 0, 0.45, -0.195));
    const skin = this.mat(d.skin);
    body.add(this.mesh(this.sph(0.048, 6), skin, 0.04, 0.3, 0.2), this.mesh(this.sph(0.048, 6), skin, 0.04, 0.3, -0.2));
    // head
    const hr = orc ? 0.115 : 0.1;
    const head = new THREE.Group(); head.position.y = 0.73; body.add(head);
    head.add(this.mesh(this.sph(hr, 10), skin));
    const eye = this.mat('#14100c');
    head.add(this.mesh(this.box(0.02, 0.025, 0.025), eye, hr * 0.9, 0.015, 0.035, false), this.mesh(this.box(0.02, 0.025, 0.025), eye, hr * 0.9, 0.015, -0.035, false));
    if (orc) {
      const tusk = this.mat('#efe6cf');
      const t1 = this.mesh(this.cone(0.015, 0.05, 4), tusk, hr * 0.85, -0.05, 0.04, false), t2 = this.mesh(this.cone(0.015, 0.05, 4), tusk, hr * 0.85, -0.05, -0.04, false);
      head.add(t1, t2);
      head.add(this.mesh(this.box(0.02, 0.02, 0.12), this.mat('#a3322a'), hr * 0.93, 0.05, 0, false));
    }
    if (!orc && d.beard) head.add(this.mesh(this.box(0.06, 0.08, 0.12), this.mat(d.hair), hr * 0.75, -0.07, 0));
    this.helmet(head, d.helmet || 'none', hr, d, orc);
    // shield (left / -Z)
    if (d.shield) {
      const sg = new THREE.Group(); sg.position.set(0.1, 0.42, -0.25); body.add(sg);
      const col = tab || '#7a5b3a';
      if (d.shield === 'buckler') {
        const disk = this.mesh(this.cyl(0.13, 0.13, 0.03, 12), this.mat(col)); disk.rotation.z = Math.PI / 2; sg.add(disk);
        const boss = this.mesh(this.sph(0.04, 6), this.mat('#c9ced4', { metal: true }), 0.02, 0, 0); sg.add(boss);
      } else {
        const shape = new THREE.Shape();
        shape.moveTo(-0.15, 0.17); shape.lineTo(0.15, 0.17); shape.lineTo(0.15, -0.02); shape.quadraticCurveTo(0.08, -0.2, 0, -0.27); shape.quadraticCurveTo(-0.08, -0.2, -0.15, -0.02); shape.lineTo(-0.15, 0.17);
        const geo = this.geo('kite', () => new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: false }));
        const k = this.mesh(geo, this.mat(col)); k.rotation.y = Math.PI / 2; k.position.x = 0.02; sg.add(k);
        sg.add(this.mesh(this.box(0.04, 0.4, 0.035), this.mat('#e8dcc0'), 0.035, -0.04, 0, false));
      }
    }
    // weapon (right hand / +Z)
    if (d.weapon) {
      const wg = new THREE.Group(); wg.position.set(0.05, 0.3, 0.2); wg.rotation.z = -0.35; body.add(wg);
      this.weapon(wg, d.weapon, d.wq || 1);
      g.userData.weapon = wg;
    }
    if (d.standard) {
      const st = new THREE.Group(); st.position.set(-0.12, 0.3, -0.1); body.add(st);
      st.add(this.mesh(this.cyl(0.018, 0.018, 1.3, 5), this.mat('#2a211a'), 0, 0.6, 0));
      const fl = this.mesh(this.box(0.02, 0.3, 0.38), this.mat(d.standard), 0, 1.1, 0.19); st.add(fl);
    }
    g.scale.setScalar(sc);
    return g;
  },
  rider(d) {
    const g = new THREE.Group();
    const horse = new THREE.Group(); g.add(horse);
    const coat = this.mat(d.horse || ['#5a3d26', '#2e2520', '#8a6a4a', '#ddd6c8'][(d.skin || '').length % 4]), dk = this.mat('#1e1812');
    horse.add(this.mesh(this.box(0.62, 0.26, 0.24), coat, 0, 0.5, 0));
    for (const [x, z] of [[0.24, 0.08], [0.24, -0.08], [-0.24, 0.08], [-0.24, -0.08]]) horse.add(this.mesh(this.box(0.07, 0.38, 0.07), coat, x, 0.19, z));
    const neck = this.mesh(this.box(0.12, 0.3, 0.14), coat, 0.33, 0.7, 0); neck.rotation.z = -0.5; horse.add(neck);
    horse.add(this.mesh(this.box(0.22, 0.11, 0.12), coat, 0.46, 0.82, 0));
    horse.add(this.mesh(this.box(0.04, 0.2, 0.05), dk, 0.3, 0.86, 0));
    const tail = this.mesh(this.box(0.05, 0.28, 0.05), dk, -0.34, 0.48, 0); tail.rotation.z = 0.5; horse.add(tail);
    if (d.tabard !== undefined || LOOK_TABARD[d.look]) horse.add(this.mesh(this.box(0.4, 0.14, 0.26), this.mat(d.tabard || LOOK_TABARD[d.look]), -0.02, 0.48, 0));
    const r = this.figure(Object.assign({}, d, { mounted: false }));
    r.position.y = 0.36; r.scale.multiplyScalar(0.9);
    g.add(r);
    g.userData.body = r.userData.body; g.userData.weapon = r.userData.weapon; g.userData.horse = horse;
    return g;
  },
  ram(g) {
    const wood = this.mat('#6d4c2c'), dk = this.mat('#3a2a1c');
    g.add(this.mesh(this.box(0.8, 0.12, 0.5), wood, 0, 0.18, 0));
    for (const [x, z] of [[0.3, 0.27], [-0.3, 0.27], [0.3, -0.27], [-0.3, -0.27]]) { const w = this.mesh(this.cyl(0.12, 0.12, 0.05, 10), dk, x, 0.12, z); w.rotation.x = Math.PI / 2; g.add(w); }
    const roof = this.mesh(this.cone(0.45, 0.4, 4), this.mat('#7a6448'), 0, 0.55, 0); roof.rotation.y = Math.PI / 4; roof.scale.set(1.3, 1, 0.8); g.add(roof);
    const log = this.mesh(this.cyl(0.07, 0.07, 1.0, 8), dk, 0.15, 0.32, 0); log.rotation.z = Math.PI / 2; g.add(log);
    g.add(this.mesh(this.sph(0.09, 6), this.mat('#8a8f96', { metal: true }), 0.66, 0.32, 0));
  },
  wagon(g) {
    g.add(this.mesh(this.box(0.8, 0.25, 0.45), this.mat('#6d4c2c'), 0, 0.3, 0));
    const cover = this.mesh(this.geo('cover', () => new THREE.CylinderGeometry(0.42, 0.42, 1.3, 8, 1, false, 0, Math.PI)), this.mat('#e8dcc0'), 0, 0.42, 0); cover.scale.set(0.6, 0.6, 0.6); cover.rotation.set(-Math.PI / 2, Math.PI / 2, Math.PI / 2); g.add(cover);
    for (const [x, z] of [[0.28, 0.25], [-0.28, 0.25], [0.28, -0.25], [-0.28, -0.25]]) { const w = this.mesh(this.cyl(0.14, 0.14, 0.05, 10), this.mat('#2a211a'), x, 0.14, z); w.rotation.x = Math.PI / 2; g.add(w); }
  },

  helmet(head, h, r, d, orc) {
    const metal = c => this.mat(c, { metal: true });
    if (h === 'none') {
      if (orc) head.add(this.mesh(this.box(0.04, 0.06, 0.04), this.mat(d.hair), 0, r * 0.95, 0));
      else {
        const hair = this.mesh(this.sph(r * 1.06, 10, Math.PI * 0.45), this.mat(d.band ? '#9c2f24' : d.hair), -0.01, 0.005, 0); head.add(hair);
        if (d.style === 1 && !d.band) head.add(this.mesh(this.box(0.06, 0.12, 0.16), this.mat(d.hair), -0.08, -0.05, 0));
      }
      return;
    }
    if (h === 'hood') {
      const hood = this.mesh(this.sph(r * 1.18, 10, Math.PI * 0.62), this.mat('#4f4334'), -0.015, 0, 0); hood.rotation.z = 0.25; head.add(hood);
    } else if (h === 'cap') {
      head.add(this.mesh(this.sph(r * 1.1, 10, Math.PI * 0.5), metal('#9aa3ad'), 0, 0.005, 0));
      head.add(this.mesh(this.box(0.02, 0.07, 0.022), metal('#7d858e'), r * 1.05, -0.02, 0));
    } else if (h === 'kettle') {
      head.add(this.mesh(this.sph(r * 1.08, 10, Math.PI * 0.5), metal('#8d959e'), 0, 0.01, 0));
      head.add(this.mesh(this.cyl(r * 1.75, r * 1.75, 0.015, 14), metal('#6f7780'), 0, 0.01, 0));
    } else if (h === 'greathelm') {
      head.add(this.mesh(this.cyl(r * 1.12, r * 1.12, r * 2.3, 10), metal('#a8b0b8'), 0, 0.01, 0));
      head.add(this.mesh(this.box(0.02, 0.02, 0.14), this.mat('#20252a'), r * 1.1, 0.025, 0, false));
    } else if (h === 'orchelm') {
      head.add(this.mesh(this.sph(r * 1.08, 10, Math.PI * 0.5), metal('#5b544e'), 0, 0.005, 0));
      for (const s of [1, -1]) { const horn = this.mesh(this.cone(0.025, 0.16, 6), this.mat('#e4d9bf'), 0, 0.08, s * r * 0.95); horn.rotation.x = s * -0.7; head.add(horn); }
    }
  },

  weapon(wg, w, q) {
    const wood = this.mat('#6d4c2c'), steel = q >= 4 ? this.mat('#d8c8ff', { metal: true, shine: true, glow: 0x2a1850 }) : q >= 3 ? this.mat('#f0d78a', { metal: true, shine: true }) : q >= 2 ? this.mat('#eef3f8', { metal: true, shine: true }) : q <= 0 ? this.mat('#8d8a84', { metal: true }) : this.mat('#c9d0d6', { metal: true }), dark = this.mat('#3a3f45', { metal: true }), gold = this.mat('#9b8a5a', { metal: true });
    const add = (geo, m, x, y, z, rz) => { const o = this.mesh(geo, m, x, y, z); if (rz) o.rotation.z = rz; wg.add(o); return o; };
    switch (w) {
      case 'sword': case 'lance': { const L = w === 'lance' ? 0.55 : 0.45; add(this.box(0.03, 0.1, 0.03), this.mat('#4a3524'), 0, 0.02, 0); add(this.box(0.03, 0.025, 0.14), gold, 0, 0.08, 0); add(this.box(0.018, L, 0.05), steel, 0, 0.09 + L / 2, 0); break; }
      case 'greatsword': add(this.box(0.03, 0.18, 0.03), this.mat('#4a3524'), 0, 0, 0); add(this.box(0.03, 0.03, 0.2), gold, 0, 0.1, 0); add(this.box(0.02, 0.75, 0.065), steel, 0, 0.48, 0); break;
      case 'dagger': add(this.box(0.03, 0.08, 0.03), this.mat('#4a3524'), 0, 0.02, 0); add(this.box(0.015, 0.18, 0.04), steel, 0, 0.15, 0); break;
      case 'club': add(this.cyl(0.035, 0.02, 0.45, 6), wood, 0, 0.2, 0); add(this.sph(0.05, 6), this.mat('#5b3e24'), 0, 0.43, 0); break;
      case 'axe': case 'cleaver': add(this.cyl(0.018, 0.018, 0.5, 6), wood, 0, 0.2, 0); add(this.box(w === 'axe' ? 0.13 : 0.2, w === 'axe' ? 0.12 : 0.18, 0.02), steel, 0.06, 0.4, 0); break;
      case 'mace': add(this.cyl(0.018, 0.018, 0.42, 6), wood, 0, 0.18, 0); add(this.geo('dode', () => new THREE.DodecahedronGeometry(0.065)), dark, 0, 0.42, 0); break;
      case 'maul': add(this.cyl(0.022, 0.022, 0.75, 6), wood, 0, 0.3, 0); add(this.box(0.16, 0.12, 0.12), this.mat('#4c4844', { metal: true }), 0, 0.66, 0); break;
      case 'spear': case 'pitchfork': {
        add(this.cyl(0.016, 0.016, 1.05, 6), wood, 0, 0.35, 0);
        if (w === 'spear') add(this.cone(0.035, 0.14, 4), steel, 0, 0.94, 0);
        else for (const z of [-0.035, 0, 0.035]) add(this.cyl(0.006, 0.006, 0.14, 4), steel, 0, 0.93, z);
        break;
      }
      case 'halberd': add(this.cyl(0.018, 0.018, 1.2, 6), wood, 0, 0.42, 0); add(this.box(0.16, 0.14, 0.02), steel, 0.08, 0.92, 0); add(this.cone(0.03, 0.14, 4), steel, 0, 1.08, 0); break;
      case 'bow': { const t = this.mesh(this.geo('bow', () => new THREE.TorusGeometry(0.32, 0.014, 4, 14, Math.PI * 0.9)), wood); t.rotation.z = -Math.PI * 0.45 + 0.35; t.position.set(0.02, 0.15, 0); wg.add(t); break; }
      case 'crossbow': add(this.box(0.4, 0.05, 0.05), wood, 0.12, 0.1, 0, 0.35); add(this.box(0.03, 0.03, 0.36), this.mat('#5b5048'), 0.26, 0.18, 0); break;
    }
  },

  dragon(g) {
    const sk = this.mat('#3a312c'), dk = this.mat('#241e1b'), wing = this.mat('#4a3f38', { double: true });
    const b = new THREE.Group(); g.add(b); g.userData.body = b;
    b.add(this.mesh(this.box(0.9, 0.36, 0.42), sk, 0, 0.52, 0));
    for (const [x, z] of [[0.28, 0.16], [0.28, -0.16], [-0.28, 0.16], [-0.28, -0.16]]) b.add(this.mesh(this.box(0.12, 0.36, 0.12), dk, x, 0.2, z));
    const neck = this.mesh(this.box(0.4, 0.16, 0.16), sk, 0.55, 0.78, 0); neck.rotation.z = 0.8; b.add(neck);
    b.add(this.mesh(this.box(0.3, 0.16, 0.2), sk, 0.78, 0.98, 0));
    for (const z of [0.07, -0.07]) { b.add(this.mesh(this.box(0.03, 0.03, 0.03), this.mat('#ff8a3a', { basic: true }), 0.9, 1.02, z, false)); const h = this.mesh(this.cone(0.03, 0.16, 4), dk, 0.68, 1.12, z); h.rotation.z = 0.9; b.add(h); }
    const tail = this.mesh(this.cyl(0.03, 0.12, 0.8, 5), sk, -0.75, 0.48, 0); tail.rotation.z = 1.2; b.add(tail);
    for (const s of [1, -1]) { const w = new THREE.Mesh(this.geo('dwing', () => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(-0.5, 0.9); sh.lineTo(-0.2, 0.6); sh.lineTo(-0.6, 0.5); sh.lineTo(-0.1, 0.1); return new THREE.ShapeGeometry(sh); }), wing); w.position.set(0.05, 0.68, 0.18 * s); w.rotation.x = s * -1.1; b.add(w); }
    g.scale.setScalar(1.25);
  },
  wolf(g, d) {
    const fur = this.mat(d.skin || '#6d6a66'), dk = this.mat(shade(d.skin || '#6d6a66', -30));
    const b = new THREE.Group(); g.add(b); g.userData.body = b;
    b.add(this.mesh(this.box(0.55, 0.22, 0.22), fur, 0, 0.34, 0));
    for (const [x, z] of [[0.2, 0.08], [0.2, -0.08], [-0.2, 0.08], [-0.2, -0.08]]) b.add(this.mesh(this.box(0.07, 0.25, 0.07), dk, x, 0.13, z));
    b.add(this.mesh(this.box(0.2, 0.17, 0.17), fur, 0.33, 0.45, 0));
    b.add(this.mesh(this.box(0.13, 0.08, 0.1), fur, 0.47, 0.41, 0));
    b.add(this.mesh(this.box(0.03, 0.03, 0.04), this.mat('#111'), 0.54, 0.43, 0, false));
    for (const z of [0.05, -0.05]) b.add(this.mesh(this.cone(0.035, 0.09, 4), fur, 0.3, 0.57, z));
    for (const z of [0.045, -0.045]) b.add(this.mesh(this.box(0.02, 0.025, 0.025), this.mat('#f2c84b', { basic: true }), 0.43, 0.48, z, false));
    const tail = this.mesh(this.cyl(0.03, 0.05, 0.3, 5), fur, -0.37, 0.42, 0); tail.rotation.z = 1.0; b.add(tail);
  },

  banner(color, rival, tall) {
    const g = new THREE.Group();
    const h = tall || 1.6;
    g.add(this.mesh(this.cyl(0.03, 0.03, h, 5), this.mat('#2a211a'), 0, h / 2, 0));
    const flag = new THREE.Mesh(this.geo('flag', () => { const p = new THREE.PlaneGeometry(0.7, 0.42, 6, 1); p.translate(0.35, 0, 0); return p; }), (!rival && typeof Banner !== 'undefined' ? Banner.flagMat(color) : this.mat(rival ? '#1d1712' : color, { double: true })));
    flag.position.y = h - 0.24; flag.castShadow = true; g.add(flag);
    g.userData.flag = flag;
    if (rival) g.add(this.mesh(this.sph(0.08, 6), this.mat('#f2c94c', { basic: true }), 0.3, h - 0.24, 0.01, false));
    return g;
  },
  waveFlag(flag, t, k) {
    const pos = flag.geometry.attributes.position;
    if (!flag.userData.orig) { flag.geometry = flag.geometry.clone(); flag.userData.orig = flag.geometry.attributes.position.array.slice(); }
    const a = flag.geometry.attributes.position, o = flag.userData.orig;
    for (let i = 0; i < a.count; i++) { const x = o[i * 3]; a.array[i * 3 + 2] = Math.sin(x * 6 - t * 4 + (k || 0)) * 0.06 * x; }
    a.needsUpdate = true;
  },
};
