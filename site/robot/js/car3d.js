/* RoboRace Academy — gerçekçi Arduino akıllı araba modeli (yüksek detay).
   Mavi akrilik çift kat şasi, pirinç ayaklar, dokulu Arduino Uno, breadboard, L298N + soğutucu,
   HC-SR04, sarı TT motorlar, dişli lastikler, IR sensör ışınları, Dupont kablolar. Kablolamaya göre kurulur. */
(function () {
  const RR = (window.RR = window.RR || {});
  const C = RR.CONST;
  const PI = Math.PI;

  /* ---------- paylaşılan malzemeler / dokular ---------- */
  const M = {};
  function mats() {
    if (M.brass) return M;
    M.brass = new THREE.MeshStandardMaterial({ color: '#c9a240', metalness: 0.95, roughness: 0.28 });
    M.steel = new THREE.MeshStandardMaterial({ color: '#d7dde4', metalness: 1, roughness: 0.18 });
    M.chrome = new THREE.MeshStandardMaterial({ color: '#eef2f6', metalness: 1, roughness: 0.08 });
    M.black = new THREE.MeshStandardMaterial({ color: '#121417', roughness: 0.55 });
    M.plastic = new THREE.MeshStandardMaterial({ color: '#1b1e23', roughness: 0.4 });
    M.rubber = new THREE.MeshStandardMaterial({ color: '#1c1d20', roughness: 0.92 });
    M.yellow = new THREE.MeshStandardMaterial({ color: '#f5c518', roughness: 0.38 });
    M.yellowDark = new THREE.MeshStandardMaterial({ color: '#c99a0a', roughness: 0.5 });
    M.tt = new THREE.MeshStandardMaterial({ color: '#f2c12e', roughness: 0.45 });
    M.red = new THREE.MeshStandardMaterial({ color: '#c81e1e', roughness: 0.5 });
    M.blueTerm = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.4 });
    M.pcbBlue = new THREE.MeshStandardMaterial({ color: '#1546a8', roughness: 0.5 });
    M.cell = new THREE.MeshStandardMaterial({ color: '#1f6feb', roughness: 0.35, metalness: 0.2 });
    M.gold = new THREE.MeshStandardMaterial({ color: '#d4a73a', metalness: 0.9, roughness: 0.3 });
    M.white = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.5 });
    M.irBeam = new THREE.MeshBasicMaterial({ color: '#ff1f1f', transparent: true, opacity: 0.35, depthWrite: false });
    M.mesh = new THREE.MeshStandardMaterial({ map: meshTex(), metalness: 0.6, roughness: 0.5 });
    M.bb = new THREE.MeshStandardMaterial({ map: breadboardTex(), roughness: 0.75 });
    M.uno = new THREE.MeshStandardMaterial({ map: boardTex('uno'), roughness: 0.45 });
    return M;
  }
  function canvasTex(w, h, draw) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
    return t;
  }
  function meshTex() {
    return canvasTex(128, 128, (g, w) => {
      g.fillStyle = '#6b7280'; g.fillRect(0, 0, w, w);
      g.fillStyle = '#2d3138';
      for (let y = 4; y < w; y += 7) for (let x = 4 + ((y / 7) % 2) * 3.5; x < w; x += 7) { g.beginPath(); g.arc(x, y, 2.3, 0, 7); g.fill(); }
      const gr = g.createRadialGradient(64, 64, 10, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,.15)'); gr.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = gr; g.fillRect(0, 0, w, w);
    });
  }
  function breadboardTex() {
    return canvasTex(512, 300, (g, w, h) => {
      g.fillStyle = '#f2e6c9'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#e4d4ad'; g.fillRect(0, h / 2 - 8, w, 16);
      g.strokeStyle = '#d33'; g.lineWidth = 4; g.beginPath(); g.moveTo(14, 18); g.lineTo(w - 14, 18); g.stroke();
      g.strokeStyle = '#2563eb'; g.beginPath(); g.moveTo(14, h - 18); g.lineTo(w - 14, h - 18); g.stroke();
      g.fillStyle = '#3a3226';
      for (let x = 20; x < w - 12; x += 15) {
        for (const y of [30, 42]) g.fillRect(x, y, 6, 6);
        for (let r = 0; r < 5; r++) { g.fillRect(x, 70 + r * 14, 6, 6); g.fillRect(x, h / 2 + 18 + r * 14, 6, 6); }
        for (const y of [h - 48, h - 36]) g.fillRect(x, y, 6, 6);
      }
    });
  }
  // Arduino'nun gerçekçi 2D çizimini (parts2d) karta doku olarak bas
  function boardTex(type) {
    const c = RR.HW.CATALOG[type];
    const cv = document.createElement('canvas'); cv.width = c.w * 3; cv.height = c.h * 3;
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; t.flipY = false;
    const g = cv.getContext('2d'); g.fillStyle = c.color; g.fillRect(0, 0, cv.width, cv.height);
    if (RR.partBody) {
      const body = RR.partBody({ id: 'x', type, props: {} });
      const img = new Image();
      img.onload = () => { g.drawImage(img, 0, 0, cv.width, cv.height); t.needsUpdate = true; };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${cv.width}" height="${cv.height}" viewBox="0 0 ${c.w} ${c.h}">${body.svg}</svg>`);
    }
    return t;
  }

  let SHADOW_TEX = null;
  function shadowTex() {
    if (SHADOW_TEX) return SHADOW_TEX;
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g = cv.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 6, 64, 64, 62);
    gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(0.6, 'rgba(0,0,0,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return (SHADOW_TEX = new THREE.CanvasTexture(cv));
  }
  const WIRE_MAT = {};
  const wireMat = (c) => (WIRE_MAT[c] = WIRE_MAT[c] || new THREE.MeshStandardMaterial({ color: c, roughness: 0.42, metalness: 0.02 }));

  /* ---------- geometri yardımcıları ---------- */
  function roundedDeck(len, wid, r, holes) {
    const s = new THREE.Shape();
    const x0 = -len / 2, x1 = len / 2, y0 = -wid / 2, y1 = wid / 2, rf = r * 1.8;
    s.moveTo(x0 + r, y0); s.lineTo(x1 - rf, y0); s.quadraticCurveTo(x1, y0, x1, y0 + rf); s.lineTo(x1, y1 - rf); s.quadraticCurveTo(x1, y1, x1 - rf, y1);
    s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
    for (const [hx, hy, hr] of holes) { const h = new THREE.Path(); h.absarc(hx, hy, hr, 0, PI * 2, true); s.holes.push(h); }
    // uzun yuvalar (kablo geçişi)
    for (const [sx, sy, sl] of [[-2.5, -3.6, 3.2], [-2.5, 3.6, 3.2], [6.5, 0, 2.6]]) {
      const h = new THREE.Path(), r2 = 0.32;
      h.absarc(sx - sl / 2, sy, r2, PI / 2, PI * 1.5, false); h.absarc(sx + sl / 2, sy, r2, PI * 1.5, PI * 2.5, false);
      s.holes.push(h);
    }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.32, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.06, bevelSegments: 2, curveSegments: 18 });
    g.rotateX(-PI / 2);
    return g;
  }
  const DECK_HOLES = [];
  for (let x = -9; x <= 9; x += 2.4) for (const y of [-5.2, 5.2]) DECK_HOLES.push([x, y, 0.28]);
  for (const [x, y] of [[-8, 0], [-5, -2.5], [-5, 2.5], [9, -2.6], [9, 2.6], [10.5, 0]]) DECK_HOLES.push([x, y, 0.42]);

  function tireGeo() {
    const pts = [[2.15, -1.32], [3.05, -1.32], [3.38, -1.08], [3.5, -0.5], [3.52, 0], [3.5, 0.5], [3.38, 1.08], [3.05, 1.32], [2.15, 1.32]].map(([r, y]) => new THREE.Vector2(r, y));
    const g = new THREE.LatheGeometry(pts, 48);
    g.rotateX(PI / 2);
    return g;
  }
  let TIRE, TREAD, RIM, SPOKE;
  function wheel(side) {
    mats();
    TIRE = TIRE || tireGeo();
    TREAD = TREAD || new THREE.BoxGeometry(0.62, 0.32, 1.05);
    RIM = RIM || new THREE.CylinderGeometry(2.15, 2.15, 2.1, 40).rotateX(PI / 2);
    SPOKE = SPOKE || new THREE.BoxGeometry(0.62, 1.8, 0.5);
    const hub = new THREE.Group();
    const tire = new THREE.Mesh(TIRE, M.rubber); tire.castShadow = true; hub.add(tire);
    // dişler (instanced, çapraz desen)
    const n = 30, inst = new THREE.InstancedMesh(TREAD, M.rubber, n * 2);
    const o = new THREE.Object3D();
    for (let i = 0; i < n * 2; i++) {
      const row = i % 2, a = ((Math.floor(i / 2) + row * 0.5) / n) * PI * 2;
      o.position.set(Math.cos(a) * 3.52, Math.sin(a) * 3.52, row ? 0.62 : -0.62);
      o.rotation.set(0, 0, a); o.rotateX(row ? 0.45 : -0.45);
      o.updateMatrix(); inst.setMatrixAt(i, o.matrix);
    }
    inst.castShadow = true; hub.add(inst);
    const rimInner = new THREE.Mesh(RIM, M.yellowDark); hub.add(rimInner);
    const face = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.05, 0.1, 40).rotateX(PI / 2), M.yellowDark);
    face.position.z = side * 1.02; hub.add(face);
    for (let k = 0; k < 6; k++) { const sp = new THREE.Mesh(SPOKE, M.yellow); sp.position.set(Math.cos((k * PI) / 3) * 1.05, Math.sin((k * PI) / 3) * 1.05, side * 1.08); sp.rotation.z = (k * PI) / 3 - PI / 2; hub.add(sp); }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.2, 10, 40), M.yellow); ring.position.z = side * 1.08; hub.add(ring);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.3, 20).rotateX(PI / 2), M.yellow); cap.position.z = side * 1.15; hub.add(cap);
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 12).rotateX(PI / 2), M.chrome); screw.position.z = side * 1.32; hub.add(screw);
    return hub;
  }

  /* ---------- araba ---------- */
  RR.makeCarModel = function makeCar(color, hw, profile) {
    mats();
    const { anchorFor, EXTRA_SLOTS } = RR._car3d;
    const car = new THREE.Group();
    const parts = new Map((hw ? hw.parts : []).map((p) => [p.id, p]));
    const has = (type) => !hw || hw.parts.some((p) => p.type === type);
    const groups = {};
    const grp = (k) => { if (!groups[k]) { groups[k] = new THREE.Group(); groups[k].userData.comp = k; car.add(groups[k]); } return groups[k]; };
    const add = (geo, mat, x, y, z, parent, rot) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (rot) m.rotation.set(...rot); m.castShadow = true; m.receiveShadow = true; (parent || grp('chassis')).add(m); return m; };
    const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    const Cy = (r, h, seg = 20) => new THREE.CylinderGeometry(r, r, h, seg);
    const refs = { wheels: [], leds: [], irBeams: [] };
    const tint = new THREE.Color(color).lerp(new THREE.Color('#2f6fe8'), 0.35);
    const acrylic = new THREE.MeshPhysicalMaterial({ color: tint, emissive: tint.clone().multiplyScalar(0.12), transparent: true, opacity: 0.36, roughness: 0.03, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide, depthWrite: false });
    const edgeMat = new THREE.LineBasicMaterial({ color: tint.clone().lerp(new THREE.Color('#bfe0ff'), 0.55), transparent: true, opacity: 1 });

    /* şasi: iki akrilik kat + pirinç ayaklar */
    if (!hw || has('chassis')) {
      for (const [y, len] of [[3.95, 25], [8.55, 23]]) {
        const geo = roundedDeck(len, 14, 2.2, DECK_HOLES);
        const deck = add(geo, acrylic, 1.6, y, 0); deck.castShadow = false;
        const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), edgeMat); deck.add(e);
      }
      for (const [x, z] of [[-8.6, -5.6], [-8.6, 5.6], [11.2, -5.0], [11.2, 5.0], [1.5, -6.0], [1.5, 6.0]]) {
        add(Cy(0.34, 4.3, 6), M.brass, x, 6.4, z);
        add(Cy(0.42, 0.22, 6), M.steel, x, 8.98, z);
        add(Cy(0.42, 0.22, 6), M.steel, x, 3.75, z);
      }
      // ön tampon çizgisi + sarhoş teker
      add(Cy(1.05, 1.0, 20), M.steel, 11.2, 2.9, 0);
      add(new THREE.SphereGeometry(1.05, 24, 16), M.chrome, 11.2, 1.05, 0);
      add(B(2.4, 0.3, 2.4), M.steel, 11.2, 3.6, 0);
      // farlar (beyaz LED) + stop
      for (const z of [-4.2, 4.2]) {
        add(new THREE.SphereGeometry(0.5, 14, 10), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#dbeafe', emissiveIntensity: 2 }), 13.4, 4.3, z);
        add(B(0.35, 0.5, 1.2), new THREE.MeshStandardMaterial({ color: '#f87171', emissive: '#dc2626', emissiveIntensity: 1.3 }), -9.75, 4.3, z);
      }
    }

    /* TT motorlar + tekerler */
    for (const [id, side] of [['motorL', -1], ['motorR', 1]]) {
      const present = !hw || parts.has(id);
      const g = grp(id);
      if (!present) { refs.wheels.push(new THREE.Group()); continue; }
      add(B(6.4, 2.2, 2.2), M.tt, -3.6, 2.55, side * 4.9, g);
      add(B(2.0, 2.4, 2.3), M.tt, -6.2, 2.55, side * 4.9, g);
      add(Cy(0.95, 2.6, 24), M.steel, -0.3, 2.55, side * 4.9, g, [0, 0, PI / 2]);
      add(Cy(0.5, 0.3, 16), M.white, 1.1, 2.55, side * 4.9, g, [0, 0, PI / 2]);
      add(Cy(0.28, 1.6, 10), M.white, -4.0, 3.3, side * 6.3, g, [PI / 2, 0, 0]);
      // akrilik motor tutucu (T braket) + vidalar
      const brk = new THREE.MeshPhysicalMaterial({ color: '#9cc4ff', transparent: true, opacity: 0.45, roughness: 0.05, clearcoat: 1, depthWrite: false });
      for (const x of [-5.4, -1.8]) { add(B(0.3, 2.6, 2.6), brk, x, 2.6, side * 4.9, g); add(Cy(0.18, 2.9, 8), M.steel, x, 2.6, side * 4.9, g, [PI / 2, 0, 0]); }
      for (const dz of [-0.45, 0.45]) add(B(0.12, 0.5, 0.25), M.gold, 1.3, 2.55 + dz, side * 4.9, g);
      const hub = wheel(side);
      hub.position.set(-4.0, 3.5, side * 8.1);
      g.add(hub);
      refs.wheels.push(hub);
    }

    /* pil yatağı (2×18650) */
    const bat = hw ? hw.parts.find((p) => RR.HW.CATALOG[p.type].power) : { type: 'battery' };
    if (bat) {
      const g = grp('battery');
      if (bat.type === 'battery9v') { add(B(4.8, 2.6, 2.6), M.plastic, -4.5, 5.6, 0, g); add(B(1.3, 2.7, 2.7), new THREE.MeshStandardMaterial({ color: '#facc15' }), -2.5, 5.6, 0, g); }
      else if (bat.type === 'lipo') { add(B(7, 1.6, 3.6), new THREE.MeshStandardMaterial({ color: '#c0c6cf', metalness: 0.6, roughness: 0.35 }), -4.5, 5.1, 0, g); }
      else {
        add(B(7.8, 0.35, 4.6), M.plastic, -4.5, 4.35, 0, g);
        for (const x of [-8.3, -0.7]) add(B(0.35, 1.9, 4.6), M.plastic, x, 5.2, 0, g);
        for (const z of [-2.15, 2.15]) add(B(7.8, 1.2, 0.3), M.plastic, -4.5, 4.9, z, g);
        for (const z of [-1.05, 1.05]) {
          add(Cy(0.92, 6.5, 24), M.cell, -4.5, 5.45, z, g, [0, 0, PI / 2]);
          add(Cy(0.5, 0.3, 16), M.steel, -1.1, 5.45, z, g, [0, 0, PI / 2]);
        }
        add(Cy(0.12, 3, 6), new THREE.MeshStandardMaterial({ color: '#dc2626' }), -0.4, 5.6, 1.6, g, [PI / 2, 0, 0.3]);
      }
    }
    if (has('switch')) { const g = grp('switch'); add(B(1.6, 1.0, 2.2), M.plastic, -9.2, 4.9, -4.9, g); add(B(0.6, 0.6, 0.8), M.white, -9.2, 5.6, -4.6, g); }

    /* motor sürücü L298N: kırmızı kart + kanatlı soğutucu */
    const drv = hw ? hw.parts.find((p) => RR.HW.CATALOG[p.type].driver) : { type: 'l298n' };
    if (drv) {
      const g = grp('l298n');
      if (drv.type === 'l293d') { add(B(4.0, 0.18, 4.0), new THREE.MeshStandardMaterial({ color: '#14532d' }), 5, 4.5, 0, g); add(B(2.0, 0.7, 1.2), M.plastic, 5, 4.95, 0, g); }
      else {
        add(B(4.4, 0.18, 4.4), M.red, 5, 4.5, 0, g);
        add(B(1.6, 0.8, 3.6), M.black, 5.1, 5.0, 0, g);
        for (let i = 0; i < 8; i++) add(B(1.9, 2.2, 0.16), M.black, 5.1, 6.4, -1.6 + i * 0.46, g);
        for (const z of [-1.6, 0, 1.6]) add(B(0.9, 0.95, 1.2), M.blueTerm, 6.85, 5.05, z, g);
        for (const x of [4.2, 5.5]) for (const z of [-2.4, 2.4]) add(B(0.9, 0.95, 0.9), M.blueTerm, x, 5.05, z, g);
        for (let i = 0; i < 6; i++) add(B(0.18, 0.6, 0.18), M.gold, 3.1, 4.9, -1.5 + i * 0.6, g);
        add(B(0.5, 0.4, 0.5), new THREE.MeshStandardMaterial({ color: '#facc15' }), 3.6, 4.8, 1.9, g);
        for (const [x, z] of [[3.6, -1.6], [3.6, -0.9]]) { add(Cy(0.32, 0.9, 16), M.plastic, x, 5.05, z, g); add(Cy(0.3, 0.04, 16), M.steel, x, 5.52, z, g); }
        add(B(0.6, 0.5, 0.25), M.black, 6.4, 4.85, -1.95, g); add(B(0.6, 0.6, 0.06), M.steel, 6.4, 5.0, -2.1, g);
      }
    }

    /* Arduino (dokulu kart) + breadboard — üst kat */
    const brain = hw ? hw.parts.find((p) => RR.HW.isBrain(p.type)) : { type: 'uno' };
    if (brain) {
      const g = grp('uno');
      const bc = RR.HW.CATALOG[brain.type];
      const top = brain.type === 'uno' ? M.uno : (M['b_' + brain.type] = M['b_' + brain.type] || new THREE.MeshStandardMaterial({ map: boardTex(brain.type), roughness: 0.45 }));
      add(B(7.3, 0.16, 4.8), new THREE.MeshStandardMaterial({ color: bc.color, roughness: 0.5 }), 3.3, 8.98, 1.2, g);
      const decal = new THREE.Mesh(new THREE.PlaneGeometry(7.3, 4.8), top);
      decal.rotation.x = -PI / 2; decal.position.set(3.3, 9.07, 1.2); g.add(decal);
      add(B(1.7, 1.15, 1.25), M.steel, -0.2, 9.65, 2.4, g);
      add(B(1.5, 1.05, 0.95), M.black, -0.25, 9.6, -0.35, g);
      add(B(5.6, 0.8, 0.26), M.black, 3.55, 9.5, 3.5, g);
      add(B(5.0, 0.8, 0.26), M.black, 3.8, 9.5, -1.05, g);
      for (let i = 0; i < 12; i++) add(B(0.12, 0.4, 0.12), M.gold, 6.3 - i * 0.47, 9.95, 3.5, g);
      // ATmega328P (DIP-28) + bacaklar
      add(B(3.5, 0.38, 0.85), M.plastic, 4.0, 9.27, 0.55, g);
      add(Cy(0.1, 0.02, 10), M.steel, 2.45, 9.47, 0.55, g);
      for (let i = 0; i < 14; i++) for (const dz of [-0.5, 0.5]) add(B(0.08, 0.32, 0.12), M.steel, 2.45 + i * 0.24, 9.18, 0.55 + dz, g);
      // kristal (16 MHz) + 2 elektrolitik kondansatör
      add(new THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(0.17, 0.5, 4, 10) : B(0.3, 0.3, 0.8), M.chrome, 4.5, 9.27, -0.45, g, [0, 0, PI / 2]);
      for (const [x, z] of [[1.0, 0.2], [1.6, 0.2]]) { add(Cy(0.3, 0.55, 18), M.plastic, x, 9.36, z, g); add(Cy(0.28, 0.03, 18), M.steel, x, 9.65, z, g); }
      // ICSP 2x3 başlık + reset düğmesi
      for (let i = 0; i < 3; i++) for (const dz of [0, 0.26]) add(B(0.12, 0.45, 0.12), M.gold, 6.5 + dz, 9.3, 0.9 + i * 0.26, g);
      add(B(0.5, 0.25, 0.5), M.steel, 1.0, 9.2, 2.9, g); add(Cy(0.17, 0.18, 12), new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.4 }), 1.0, 9.38, 2.9, g);
      refs.power = add(B(0.4, 0.14, 0.3), new THREE.MeshBasicMaterial({ color: '#22c55e' }), 6.1, 9.12, 0.2, g);
      refs.builtin = add(B(0.4, 0.14, 0.3), new THREE.MeshBasicMaterial({ color: '#3f3a12' }), 5.6, 9.12, 2.75, g);
      const bb = grp('breadboard');
      add(B(5.6, 0.9, 3.8), [M.white, M.white, M.bb, M.white, M.white, M.white], -4.6, 9.3, -2.6, bb);
    }

    /* HC-SR04: iki metal örgülü "göz" — servo varsa dönen RADAR KAFA */
    const servoPart = hw ? hw.parts.find((p) => p.type === 'servo') : null;
    const radar = has('hcsr04') && !!servoPart;
    if (has('hcsr04')) {
      const g = grp('hcsr04');
      let host = g, ox = 0, oy = 0;
      if (radar) {
        // servo gövdesi üst katın önünde, kafa servonun kolunda (pivot = servo mili)
        const sg = grp(servoPart.id);
        const blue = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.35 });
        add(B(2.4, 2.2, 1.25), blue, 10.9, 10.0, 0, sg);
        add(B(3.3, 0.22, 1.25), blue, 10.9, 10.6, 0, sg);
        add(Cy(0.45, 0.5, 16), M.white, 11.6, 11.3, 0, sg);
        for (const [c, dz] of [['#7c2d12', -0.25], ['#dc2626', 0], ['#f97316', 0.25]]) add(Cy(0.07, 2.2, 6), new THREE.MeshStandardMaterial({ color: c }), 9.6, 9.5, dz, sg, [0, 0, PI / 2.6]);
        const pivot = new THREE.Group();
        pivot.position.set(11.6, 11.55, 0);
        g.add(pivot);
        refs.radar = pivot;
        host = pivot; ox = -11.6; oy = -11.55 + 5.3; // kafayı servo milinin üstüne taşı
        add(B(2.6, 0.18, 0.6), M.white, 0.6, 0.05, 0, pivot); // servo kolu
        add(B(0.25, 1.3, 4.0), M.plastic, 1.05, 0.7, 0, pivot); // L braket
      }
      const P = (x, y) => [x + ox, y + oy];
      add(B(0.18, 2.2, 4.8), M.pcbBlue, ...P(12.75, 6.25), 0, host);
      for (const z of [-1.3, 1.3]) {
        add(Cy(0.88, 1.25, 28), M.steel, ...P(13.45, 6.25), z, host, [0, 0, PI / 2]);
        const face = add(new THREE.CircleGeometry(0.78, 28), M.mesh, ...P(14.09, 6.25), z, host, [0, PI / 2, 0]);
        face.castShadow = false;
      }
      add(new THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(0.22, 0.6, 4, 10) : B(0.4, 0.4, 1), M.steel, ...P(12.95, 7.15), 0, host, [PI / 2, 0, 0]);
      if (!radar) add(B(2.2, 0.3, 3.2), M.plastic, 11.7, 4.6, 0, g);
      for (let i = 0; i < 4; i++) add(B(0.14, 0.6, 0.14), M.gold, ...P(12.55, 4.95), -1.2 + i * 0.8, host);
      // ultrasonik tarama yelpazesi (HUD)
      const fanG = new THREE.CircleGeometry(1, 32, -0.27, 0.54);
      const fan = new THREE.Mesh(fanG, new THREE.MeshBasicMaterial({ color: '#06b6d4', transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false }));
      fan.rotation.x = -PI / 2; fan.position.set(14.1, 6.25, 0);
      if (radar) fan.position.set(14.1 - 11.6, 6.25 - 11.55 + 5.3, 0);
      for (const r of [0.35, 0.68, 1]) { const arc = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 21 }, (_, i) => { const a = -0.27 + (i / 20) * 0.54; return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0.001); })), new THREE.LineBasicMaterial({ color: '#0891b2' })); fan.add(arc); }
      fan.visible = false;
      (refs.radar || car).add(fan);
      refs.usFan = fan;
    }

    /* 3'lü IR çizgi sensörü + kırmızı ışınlar */
    if (has('ir3')) {
      const g = grp('ir3');
      add(B(1.6, 0.16, 9.4), M.plastic, 9.9, 1.75, 0, g);
      add(B(0.5, 2.6, 0.7), M.plastic, 10.4, 3.0, 0, g);
      for (const z of [-C.SENSOR_SPREAD, 0, C.SENSOR_SPREAD]) {
        add(B(0.9, 0.55, 1.5), M.black, 9.5, 1.42, z, g);
        add(Cy(0.26, 0.4, 10), M.white, 9.5, 1.08, z - 0.38, g);
        add(Cy(0.26, 0.4, 10), M.plastic, 9.5, 1.08, z + 0.38, g);
        add(B(0.5, 0.35, 0.5), M.blueTerm, 10.4, 1.95, z, g);
        const beam = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.0, 16, 1, true), M.irBeam.clone());
        beam.position.set(9.5, 0.4, z);
        g.add(beam);
        refs.irBeams.push(beam);
      }
    }

    /* ek parçalar: LED, buzzer, servo … */
    const slots = new Map();
    let si = 0;
    const known = new Set(['chassis', 'motor', 'l298n', 'l293d', 'battery', 'battery9v', 'lipo', 'switch', 'hcsr04', 'ir3', 'breadboard', 'jumper', 'tracks', 'gripper', 'gps', 'compass', 'ina219']);
    const pcbMat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 });
    const pinRow = (n, x, y, z, g, dz = 0.25) => { for (let i = 0; i < n; i++) add(B(0.08, 0.5, 0.08), M.gold, x, y, z - ((n - 1) * dz) / 2 + i * dz, g); };
    const mast = (x, z, h, g) => { add(Cy(0.22, h, 10), M.steel, x, 9.0 + h / 2, z, g); add(Cy(0.5, 0.2, 14), M.plastic, x, 9.1, z, g); };
    for (const p of hw ? hw.parts : []) {
      if (p.type === 'gripper') {
        // servo kıskaç: öne, tampona vidalı; çeneler car.gripAngle ile açılır/kapanır
        const g = grp(p.id);
        slots.set(p.id, [12.0, 3.4, 0]);
        add(B(2.6, 2.4, 1.3), new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.4 }), 12.2, 3.0, 0, g);
        add(B(3.2, 0.25, 1.3), new THREE.MeshStandardMaterial({ color: '#172554' }), 12.2, 3.6, 0, g);
        add(B(1.6, 0.25, 3.6), new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.8, roughness: 0.3 }), 13.8, 2.2, 0, g);
        const jawMat = new THREE.MeshStandardMaterial({ color: '#d4d8de', metalness: 0.85, roughness: 0.25 });
        const tipMat = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.6 });
        refs.jaws = [];
        for (const side of [-1, 1]) {
          const piv = new THREE.Group(); piv.position.set(14.2, 2.2, side * 1.5); g.add(piv);
          const arm = new THREE.Mesh(B(4.2, 0.9, 0.3), jawMat); arm.position.set(2.1, 0, 0); arm.castShadow = true; piv.add(arm);
          const tip = new THREE.Mesh(B(0.5, 1.0, 1.0), tipMat); tip.position.set(4.1, 0, -side * 0.45); piv.add(tip);
          for (const x of [0.6, 1.8, 3.0]) { const h = new THREE.Mesh(Cy(0.16, 0.36, 8), M.steel); h.rotation.x = PI / 2; h.position.set(x, 0.2, 0); piv.add(h); }
          piv.userData.side = side; refs.jaws.push(piv);
        }
      } else if (p.type === 'gps') {
        // GPS: arka direk üstünde, seramik patch anten gökyüzüne bakar
        const g = grp(p.id);
        mast(-8.2, 3.2, 3.2, g);
        slots.set(p.id, [-8.2, 12.2, 3.2]);
        add(B(2.6, 0.18, 2.4), pcbMat('#1d4ed8'), -8.2, 12.3, 3.2, g);
        add(B(1.7, 0.45, 1.7), new THREE.MeshStandardMaterial({ color: '#c8a868', roughness: 0.7 }), -8.2, 12.6, 3.2, g);
        add(Cy(0.25, 0.06, 12), M.steel, -8.2, 12.85, 3.2, g);
        add(B(0.9, 0.25, 0.7), new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.7 }), -7.2, 12.5, 2.4, g);
        refs.gpsLed = add(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshStandardMaterial({ color: '#22c55e', emissive: '#22c55e', emissiveIntensity: 1.5 }), -9.2, 12.45, 2.4, g);
        pinRow(4, -9.3, 12.1, 3.2, g);
      } else if (p.type === 'compass') {
        // pusula: motorlardan uzak, uzun direğin en tepesinde
        const g = grp(p.id);
        mast(-8.2, -3.2, 4.6, g);
        slots.set(p.id, [-8.2, 13.6, -3.2]);
        add(B(1.6, 0.16, 1.3), pcbMat('#1d4ed8'), -8.2, 13.7, -3.2, g);
        add(B(0.45, 0.2, 0.45), M.black, -8.2, 13.85, -3.2, g);
        add(new THREE.ConeGeometry(0.18, 0.45, 8), new THREE.MeshStandardMaterial({ color: '#ef4444' }), -7.6, 13.85, -3.2, g, [0, 0, -PI / 2]);
        pinRow(4, -9.0, 13.5, -3.2, g, 0.22);
      } else if (p.type === 'ina219') {
        const g = grp(p.id);
        slots.set(p.id, [-6.0, 9.0, -2.0]);
        add(B(2.2, 0.16, 1.8), pcbMat('#6d28d9'), -6.0, 9.15, -2.0, g);
        add(B(0.9, 0.7, 1.4), M.blueTerm || pcbMat('#2563eb'), -6.7, 9.6, -2.0, g);
        add(B(0.7, 0.25, 0.35), M.black, -5.5, 9.35, -1.6, g);
        add(B(0.45, 0.2, 0.45), M.black, -5.5, 9.32, -2.4, g);
      }
    }
    for (const p of hw ? hw.parts : [{ id: 'led', type: 'led', props: { color: '#ef4444' } }]) {
      if (RR.HW.isBrain(p.type) || known.has(p.type)) continue;
      if (radar && p === servoPart) { slots.set(p.id, [10.4, 9.0, 0]); continue; }
      const s = p.type === 'led' && p.id === 'led' ? [11.6, 9.0, -5.2] : EXTRA_SLOTS[si++ % EXTRA_SLOTS.length];
      slots.set(p.id, s);
      const g = grp(p.id);
      const c = RR.HW.CATALOG[p.type];
      if (p.type === 'led') {
        const col = (p.props && p.props.color) || '#ef4444';
        const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.05, transparent: true, opacity: 0.88, roughness: 0.15 });
        const bulb = add(new THREE.SphereGeometry(0.62, 16, 12), mat, s[0], s[1] + 1.2, s[2], g);
        add(Cy(0.62, 0.9, 16), mat, s[0], s[1] + 0.65, s[2], g);
        add(Cy(0.72, 0.15, 16), mat, s[0], s[1] + 0.22, s[2], g);
        refs.leds.push({ id: p.id, mesh: bulb });
      } else if (p.type === 'buzzer') refs.buzzer = add(Cy(1.2, 0.9, 24), M.black, s[0], s[1] + 0.5, s[2], g);
      else if (p.type === 'servo') { add(B(2.4, 2.2, 1.2), new THREE.MeshStandardMaterial({ color: '#2563eb' }), s[0], s[1] + 1.1, s[2], g); refs.servo = add(B(2.6, 0.2, 0.5), M.white, s[0], s[1] + 2.4, s[2], g); }
      else add(B(2.4, 0.5, 1.8), new THREE.MeshStandardMaterial({ color: c.color }), s[0], s[1] + 0.3, s[2], g);
    }

    /* palet seti: her yanda kauçuk palet + avare dişli (tekerlekleri sarar) */
    if (hw && has('tracks')) {
      const tg = grp('tracks');
      const rub = new THREE.MeshStandardMaterial({ color: '#1f1f22', roughness: 0.95 });
      const lugM = new THREE.MeshStandardMaterial({ color: '#2b2b30', roughness: 0.9 });
      const idl = new THREE.MeshStandardMaterial({ color: '#52525b', metalness: 0.5, roughness: 0.4 });
      for (const side of [-1, 1]) {
        const z = side * 8.1, x0 = -4.0, x1 = 7.0, r = 3.5, y = 3.5;
        add(B(x1 - x0, 0.45, 2.7), rub, (x0 + x1) / 2, y + r, z, tg);
        add(B(x1 - x0, 0.45, 2.7), rub, (x0 + x1) / 2, y - r + 0.1, z, tg);
        for (const xc of [x0, x1]) {
          const ring = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.2, r + 0.2, 2.7, 28, 1, true, xc === x1 ? -PI / 2 : PI / 2, PI), rub);
          ring.rotation.x = PI / 2; ring.position.set(xc, y, z); ring.material.side = THREE.DoubleSide; tg.add(ring);
        }
        for (let xx = x0; xx <= x1; xx += 1.1) { add(B(0.4, 0.3, 2.8), lugM, xx, y + r + 0.3, z, tg); add(B(0.4, 0.3, 2.8), lugM, xx, y - r - 0.1, z, tg); }
        add(Cy(r - 0.4, 2.2, 24), idl, x1, y, z, tg, [PI / 2, 0, 0]);
        add(Cy(1.6, 2.3, 16), idl, (x0 + x1) / 2, y - r + 1.9, z, tg, [PI / 2, 0, 0]);
        add(B(x1 - x0, 0.3, 0.3), M.steel, (x0 + x1) / 2, y, z - side * 1.2, tg);
      }
    }

    /* Dupont jumper kablolar */
    const wg = grp('wires');
    const wires = hw ? hw.wires : RR.HW.carStandard().wires;
    const wparts = hw ? parts : new Map(RR.HW.carStandard().parts.map((p) => [p.id, p]));
    const hous = B(0.3, 0.9, 0.3);
    const pinG = Cy(0.045, 0.5, 6);
    let k = 0;
    for (const w of wires) {
      const [ia, pa] = w.a.split('.'), [ib, pb] = w.b.split('.');
      const A = wparts.get(ia), Bp = wparts.get(ib);
      if (!A || !Bp) continue;
      const anc = (part, pin) => radar && part.type === 'hcsr04' ? [10.2, 10.9, -1.2 + ['VCC', 'TRIG', 'ECHO', 'GND'].indexOf(pin) * 0.8] : anchorFor(part, pin, slots);
      const a = anc(A, pa), b = anc(Bp, pb);
      if (!a || !b) continue;
      const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
      const i = k++;
      const d = va.distanceTo(vb);
      // jumper: dik çıkar, yukarı kavis yapar, ortada hafifçe sarkar; her kablo biraz yana kayık
      const side = new THREE.Vector3(vb.z - va.z, 0, va.x - vb.x).normalize().multiplyScalar(((i % 5) - 2) * 0.22);
      const top = Math.max(va.y, vb.y) + 0.9 + Math.min(2.4, d * 0.16) + (i % 3) * 0.18;
      const p1 = va.clone().add(new THREE.Vector3(0, 1.1, 0));
      const p2 = va.clone().lerp(vb, 0.28).add(side); p2.y = top;
      const p3 = va.clone().lerp(vb, 0.5).add(side); p3.y = top - Math.min(0.6, d * 0.05);
      const p4 = va.clone().lerp(vb, 0.72).add(side); p4.y = top;
      const p5 = vb.clone().add(new THREE.Vector3(0, 1.1, 0));
      const curve = new THREE.CatmullRomCurve3([va.clone().add(new THREE.Vector3(0, 0.85, 0)), p1, p2, p3, p4, p5, vb.clone().add(new THREE.Vector3(0, 0.85, 0))], false, 'centripetal');
      const m = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(24, Math.round(d * 4)), 0.11, 7), wireMat(w.color));
      m.castShadow = true; wg.add(m);
      for (const v of [va, vb]) {
        const h = new THREE.Mesh(hous, M.plastic); h.position.set(v.x, v.y + 0.45, v.z); wg.add(h);
        const pin = new THREE.Mesh(pinG, M.gold); pin.position.set(v.x, v.y - 0.05, v.z); wg.add(pin);
      }
    }
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(30, 22), new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false }));
    shadow.rotation.x = -PI / 2; shadow.position.set(1.5, 0.04, 0); shadow.renderOrder = -1;
    car.add(shadow);
    if (profile && refs.power) refs.power.material.color.set(profile.power.brain ? '#22c55e' : '#1f2a1f');
    return { group: car, wheels: refs.wheels, refs, groups };
  };

  /* ---------- sahne ortamı: parlak metaller için yansıma haritası ---------- */
  RR.applyEnv = function (renderer, scene) {
    try {
      const pm = new THREE.PMREMGenerator(renderer);
      const env = new THREE.Scene();
      const room = new THREE.Mesh(new THREE.BoxGeometry(100, 60, 100), new THREE.MeshBasicMaterial({ color: '#1b2a4a', side: THREE.BackSide }));
      env.add(room);
      for (const [x, y, z, w, h, col] of [[0, 29, 0, 60, 1, '#ffffff'], [-49, 10, 0, 1, 18, '#7dd3fc'], [49, 10, 0, 1, 18, '#c4b5fd'], [0, 10, -49, 50, 14, '#e0f2fe']]) {
        const l = new THREE.Mesh(new THREE.BoxGeometry(w, h, Math.max(1, x ? 40 : z ? 1 : 40)), new THREE.MeshBasicMaterial({ color: col }));
        l.position.set(x, y, z); env.add(l);
      }
      scene.environment = pm.fromScene(env, 0.04).texture;
      pm.dispose();
    } catch (e) { /* ortam haritası opsiyonel */ }
  };
})();
