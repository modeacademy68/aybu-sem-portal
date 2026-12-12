/* RoboRace Academy — three.js: arena, köprü, başlangıç kapısı, tribün, kabloya göre kurulan araba modeli. */
(function () {
  const RR = (window.RR = window.RR || {});
  const C = RR.CONST;
  let W = C.ARENA_W, H = C.ARENA_H; // seçili sahaya göre değişir (render/setWorld başında ayarlanır)

  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.1, ...o });
  const toWorld = (x, y, h = 0) => new THREE.Vector3(x - W / 2, h, y - H / 2);
  RR.toWorld = toWorld;

  function canvasTex(w, h, draw, repeat) {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv);
    t.encoding = THREE.sRGBEncoding;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    return t;
  }
  RR.canvasTex = canvasTex;

  const TEX = {};
  function textures() {
    if (TEX.stripe) return TEX;
    TEX.stripe = canvasTex(256, 32, (g, w, h) => {
      g.fillStyle = '#f8fafc'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#dc2626';
      for (let x = -h; x < w + h; x += 32) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, h); g.lineTo(x + 16 + h, 0); g.lineTo(x + h, 0); g.fill(); }
    });
    TEX.wood = canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = '#b07b46'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) {
        g.strokeStyle = `rgba(${90 + Math.random() * 30},${55 + Math.random() * 20},25,${0.25 + Math.random() * 0.3})`;
        g.lineWidth = 1 + Math.random() * 2;
        const y = Math.random() * h;
        g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + Math.random() * 8 - 4, w * 0.6, y + Math.random() * 8 - 4, w, y + Math.random() * 6 - 3); g.stroke();
      }
    });
    TEX.crate = (color) => canvasTex(128, 128, (g, w, h) => {
      g.fillStyle = color; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(0,0,0,.35)';
      for (let y = 18; y < h - 18; y += 22) for (let x = 14; x < w - 14; x += 26) g.fillRect(x, y, 16, 12);
      g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
    });
    TEX.deck = canvasTex(64, 64, (g, w, h) => {
      g.fillStyle = '#4b5563'; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,.05)';
      for (let i = 0; i < 60; i++) g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }, [1, 8]);
    TEX.banner = canvasTex(1024, 128, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, 0);
      gr.addColorStop(0, '#0f172a'); gr.addColorStop(0.5, '#1e3a8a'); gr.addColorStop(1, '#0f172a');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.font = 'bold 62px Space Grotesk, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = '#22d3ee'; g.shadowColor = '#22d3ee'; g.shadowBlur = 18;
      g.fillText('AYBÜ ROBOT ATÖLYESİ', w / 2, h / 2 + 4);
    });
    TEX.screen = canvasTex(256, 160, (g, w, h) => {
      g.fillStyle = '#020617'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#0ea5e9'; g.font = 'bold 19px Space Grotesk, sans-serif'; g.fillText('AYBÜ Robot Atölyesi', 14, 34);
      g.font = '13px JetBrains Mono, monospace';
      ['void loop() {', '  if (cizgiOrta())', '    motorlar(180,180);', '}'].forEach((l, i) => { g.fillStyle = ['#c084fc', '#facc15', '#4ade80', '#c084fc'][i]; g.fillText(l, 14, 66 + i * 20); });
    });
    return TEX;
  }

  /* ---------------- Araba modeli (kablolamaya göre) ---------------- */
  const UNO_A = (n) => { // kart pin konumları (araç koordinatı)
    if (/^D(\d+)$/.test(n)) return [6.3 - (+n.slice(1) - 2) * 0.47, 9.75, 3.65];
    if (/^G(\d+)$/.test(n)) return [6.3 - ((+n.slice(1) * 7) % 12) * 0.47, 9.75, 3.65];
    if (/^A(\d+)$/.test(n)) return [3.6 + +n.slice(1) * 0.47, 9.75, -1.25];
    return { VIN: [1.2, 9.75, -1.25], GND: [1.65, 9.75, -1.25], '5V': [2.1, 9.75, -1.25], '3V3': [2.55, 9.75, -1.25] }[n] || [2, 9.75, -1.25];
  };
  const EXTRA_SLOTS = [[-6.5, 9.0, 3.6], [-2.2, 9.0, -4.9], [8.6, 9.0, 4.6], [-7.6, 9.0, -4.6], [7.5, 9.0, -4.8], [-4, 9.0, 5.2]];
  function anchorFor(part, pin, slots) {
    const t = part.type, i = (HW_PINS(t).indexOf(pin) + 0);
    if (RR.HW.isBrain(t)) return UNO_A(pin);
    switch (t) {
      case 'l298n': case 'l293d': {
        const L = ['ENA', 'IN1', 'IN2', 'IN3', 'IN4', 'ENB'].indexOf(pin);
        if (L >= 0) return [3.1, 5.0, -1.5 + L * 0.6];
        const P = { '12V': [6.9, 5.6, -1.6], GND: [6.9, 5.6, 0], '5V': [6.9, 5.6, 1.6], VCC: [6.9, 5.6, 1.6], OUT1: [4.4, 5.0, -2.4], OUT2: [5.6, 5.0, -2.4], OUT3: [4.4, 5.0, 2.4], OUT4: [5.6, 5.0, 2.4] };
        return P[pin];
      }
      case 'motor': { const s = part.id === 'motorR' ? 1 : -1; return pin === 'M+' ? [-1.5, 3.6, s * 3.9] : [-1.5, 2.6, s * 3.9]; }
      case 'battery': case 'battery9v': case 'lipo': return pin === '+' ? [-8.4, 5.4, 1.2] : [-8.4, 5.4, -1.2];
      case 'switch': return pin === 'COM' ? [-9.2, 5.2, -4.4] : [-9.2, 5.2, -5.4];
      case 'hcsr04': return [12.4, 5.0, -1.2 + i * 0.8];
      case 'ir3': return [9.6, 4.2, -1.2 + i * 0.6];
      default: {
        const s = slots.get(part.id) || [0, 9, 0];
        return [s[0] + (i - 1) * 0.5, s[1] + 0.4, s[2]];
      }
    }
  }
  const HW_PINS = (t) => (RR.HW.CATALOG[t] ? RR.HW.CATALOG[t].pins.map((p) => p.n) : []);

  function makeCar(color, hw, profile) {
    const car = new THREE.Group();
    const parts = new Map((hw ? hw.parts : []).map((p) => [p.id, p]));
    const has = (type) => !hw || hw.parts.some((p) => p.type === type);
    const groups = {};
    const grp = (k) => { if (!groups[k]) { groups[k] = new THREE.Group(); groups[k].userData.comp = k; car.add(groups[k]); } return groups[k]; };
    const add = (geo, mat, x, y, z, parent) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
      (parent || grp('chassis')).add(m);
      return m;
    };
    const teamMat = std(color, { metalness: 0.25, roughness: 0.4 });
    const black = std('#111418', { roughness: 0.8 });
    const gold = std('#d4a73a', { metalness: 0.8, roughness: 0.3 });
    const silver = std('#cbd5e1', { metalness: 0.9, roughness: 0.25 });
    const refs = { wheels: [], led: null, builtin: null, power: null, buzzer: null };

    // şasi
    const hasChassis = !hw || hw.parts.some((p) => p.type === 'chassis');
    if (hasChassis) {
    const lower = add(new THREE.BoxGeometry(22, 0.5, 13), teamMat, 2, 4.2, 0);
    lower.add(new THREE.LineSegments(new THREE.EdgesGeometry(lower.geometry), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35 })));
    for (const [hx, hz] of [[-7, -3], [-7, 3], [12, -4], [12, 4], [2, -5.6], [2, 5.6]]) add(new THREE.CylinderGeometry(0.45, 0.45, 0.06, 12), std('#0b1020'), hx, 4.48, hz);
    // ön tampon + farlar + stop lambaları
    add(new THREE.BoxGeometry(0.8, 1.6, 12), std('#1f2937', { roughness: 0.6 }), 13.2, 3.8, 0);
    for (const z of [-4.6, 4.6]) {
      add(new THREE.SphereGeometry(0.6, 14, 10), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#e0f2fe', emissiveIntensity: 1.6 }), 13.7, 4.2, z);
      add(new THREE.BoxGeometry(0.4, 0.6, 1.2), new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#dc2626', emissiveIntensity: 1.1 }), -9.1, 4.6, z);
    }
    const top = add(new THREE.BoxGeometry(20, 0.35, 12.5), new THREE.MeshStandardMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.3, roughness: 0.05 }), 2, 8.7, 0);
    top.castShadow = false;
    top.add(new THREE.LineSegments(new THREE.EdgesGeometry(top.geometry), new THREE.LineBasicMaterial({ color: '#e0f2fe', transparent: true, opacity: 0.75 })));
    for (const [x, z] of [[-6.5, -5.4], [-6.5, 5.4], [10.5, -5.4], [10.5, 5.4]]) add(new THREE.CylinderGeometry(0.35, 0.35, 4.2, 8), gold, x, 6.55, z);
    add(new THREE.SphereGeometry(1.3, 16, 12), silver, 10, 1.3, 0);
    add(new THREE.CylinderGeometry(0.9, 1.2, 2.6, 10), silver, 10, 3.0, 0);
    }

    // motorlar + tekerler
    for (const [id, side] of [['motorL', -1], ['motorR', 1]]) {
      const present = !hw || parts.has(id);
      const g = grp(id);
      if (hw && !present) { refs.wheels.push(new THREE.Group()); continue; }
      const hub = new THREE.Group();
      hub.position.set(-4, 3.3, side * 8.1);
      g.add(hub);
      if (present) add(new THREE.BoxGeometry(6.5, 2.4, 2.2), std('#facc15'), -3.2, 3.0, side * 5.0, g);
      const tire = add(new THREE.CylinderGeometry(3.1, 3.1, 2.3, 40), std('#1c1c1e', { roughness: 0.95 }), 0, 0, 0, hub);
      tire.rotation.x = Math.PI / 2;
      const treadMat = std('#111113', { roughness: 1 });
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2;
        const tr = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.45, 2.4), treadMat);
        tr.position.set(Math.cos(a) * 3.15, Math.sin(a) * 3.15, 0);
        tr.rotation.z = a;
        hub.add(tr);
      }
      const rim = add(new THREE.CylinderGeometry(2.0, 2.0, 2.4, 20), std(present ? '#fde047' : '#64748b'), 0, 0, 0, hub);
      rim.rotation.x = Math.PI / 2;
      for (let k = 0; k < 3; k++) add(new THREE.BoxGeometry(3.8, 0.5, 2.5), std('#ca8a04'), 0, 0, 0, hub).rotation.z = (k * Math.PI) / 3;
      refs.wheels.push(hub);
    }
    // pil
    const batPart = hw ? hw.parts.find((p) => RR.HW.CATALOG[p.type].power) : { type: 'battery' };
    if (batPart) {
      const g = grp('battery');
      if (batPart.type === 'battery9v') { add(new THREE.BoxGeometry(4.8, 2.6, 2.6), std('#1f2937'), -4.5, 5.75, 0, g); add(new THREE.BoxGeometry(1.4, 2.7, 2.7), std('#facc15'), -2.6, 5.75, 0, g); }
      else if (batPart.type === 'lipo') add(new THREE.BoxGeometry(7, 1.6, 3.6), std('#d4d4d8', { metalness: 0.5 }), -4.5, 5.25, 0, g);
      else {
        add(new THREE.BoxGeometry(7.5, 1.0, 4.8), black, -4.5, 4.95, 0, g);
        for (const z of [-1.2, 1.2]) add(new THREE.CylinderGeometry(1.0, 1.0, 6.6, 14), std('#2563eb', { metalness: 0.3 }), -4.5, 5.9, z, g).rotation.z = Math.PI / 2;
      }
    }
    if (has('switch')) { const g = grp('switch'); add(new THREE.BoxGeometry(1.6, 1.0, 2.2), black, -9.2, 4.9, -4.9, g); refs.switchKnob = add(new THREE.BoxGeometry(0.6, 0.6, 0.8), std('#e2e8f0'), -9.2, 5.6, -4.6, g); }
    // sürücü
    const drv = hw ? hw.parts.find((p) => RR.HW.CATALOG[p.type].driver) : { type: 'l298n' };
    if (drv) {
      const g = grp('l298n');
      if (drv.type === 'l293d') { add(new THREE.BoxGeometry(4.0, 0.25, 4.0), std('#14532d'), 5, 4.6, 0, g); add(new THREE.BoxGeometry(2.0, 0.7, 1.2), black, 5, 5.1, 0, g); }
      else {
        add(new THREE.BoxGeometry(4.3, 0.25, 4.3), std('#b91c1c'), 5, 4.6, 0, g);
        add(new THREE.BoxGeometry(2.0, 1.6, 3.8), black, 5, 5.5, 0, g);
        for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(2.0, 1.2, 0.18), black, 5, 6.8, -1.6 + i * 0.8, g);
      }
      for (const z of [-1.6, 0, 1.6]) add(new THREE.BoxGeometry(0.9, 0.9, 0.9), std('#1d4ed8'), 6.9, 5.2, z, g);
    }
    // kart
    const brain = hw ? hw.parts.find((p) => RR.HW.isBrain(p.type)) : { type: 'uno' };
    if (brain) {
      const g = grp('uno');
      const bc = RR.HW.CATALOG[brain.type];
      add(new THREE.BoxGeometry(6.9, 0.22, 5.3), std(bc.color, { roughness: 0.45 }), 3.3, 9.0, 1.2, g);
      add(new THREE.BoxGeometry(1.7, 1.1, 1.2), silver, -0.1, 9.65, 2.6, g);
      add(new THREE.BoxGeometry(1.4, 1.0, 0.9), black, -0.2, 9.6, -0.6, g);
      add(new THREE.BoxGeometry(3.5, 0.35, 0.9), black, 4.0, 9.28, 1.0, g);
      add(new THREE.BoxGeometry(5.6, 0.75, 0.25), black, 3.6, 9.5, 3.65, g);
      add(new THREE.BoxGeometry(5.0, 0.75, 0.25), black, 3.9, 9.5, -1.25, g);
      refs.power = add(new THREE.BoxGeometry(0.5, 0.15, 0.35), new THREE.MeshBasicMaterial({ color: '#22c55e' }), 6.2, 9.15, 0.2, g);
      refs.builtin = add(new THREE.BoxGeometry(0.5, 0.15, 0.35), new THREE.MeshBasicMaterial({ color: '#3f3a12' }), 5.6, 9.15, 2.8, g);
      const bb = grp('breadboard');
      add(new THREE.BoxGeometry(5.6, 0.9, 3.8), std('#f1f5f9', { roughness: 0.7 }), -4.6, 9.3, -2.6, bb);
    }
    // HC-SR04
    if (has('hcsr04')) {
      const g = grp('hcsr04');
      add(new THREE.BoxGeometry(0.22, 2.1, 4.6), std('#1e40af'), 12.7, 6.2, 0, g);
      for (const z of [-1.3, 1.3]) {
        add(new THREE.CylinderGeometry(0.85, 0.85, 1.3, 20), silver, 13.4, 6.2, z, g).rotation.z = Math.PI / 2;
        add(new THREE.CylinderGeometry(0.7, 0.7, 0.05, 16), std('#334155', { roughness: 1 }), 14.06, 6.2, z, g).rotation.z = Math.PI / 2;
      }
      add(new THREE.BoxGeometry(2.0, 0.3, 3.0), black, 11.6, 4.6, 0, g);
    }
    if (has('ir3')) {
      const g = grp('ir3');
      add(new THREE.BoxGeometry(1.4, 0.3, 9.2), black, 9.6, 1.6, 0, g);
      add(new THREE.BoxGeometry(0.4, 2.6, 0.6), black, 9.8, 2.9, 0, g);
      for (const z of [-C.SENSOR_SPREAD, 0, C.SENSOR_SPREAD]) {
        add(new THREE.CylinderGeometry(0.32, 0.32, 0.6, 10), std('#e2e8f0'), 9.3, 1.2, z - 0.4, g);
        add(new THREE.CylinderGeometry(0.32, 0.32, 0.6, 10), std('#0f172a'), 9.3, 1.2, z + 0.4, g);
      }
    }
    // ek parçalar (LED, buzzer, servo …) — üst katta yuvalara
    const slots = new Map();
    let si = 0;
    const known = new Set(['chassis', 'motor', 'l298n', 'l293d', 'battery', 'battery9v', 'lipo', 'switch', 'hcsr04', 'ir3', 'breadboard', 'chassis', 'jumper']);
    refs.leds = [];
    for (const p of hw ? hw.parts : [{ id: 'led', type: 'led', props: { color: '#ef4444' } }]) {
      if (RR.HW.isBrain(p.type) || known.has(p.type)) continue;
      const s = p.type === 'led' && si === 0 && p.id === 'led' ? [11.6, 9.0, -5.2] : EXTRA_SLOTS[si++ % EXTRA_SLOTS.length];
      slots.set(p.id, s);
      const g = grp(p.id);
      const c = RR.HW.CATALOG[p.type];
      if (p.type === 'led') {
        const col = (p.props && p.props.color) || '#ef4444';
        const bulb = add(new THREE.SphereGeometry(0.75, 14, 10), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.05, transparent: true, opacity: 0.9 }), s[0], s[1] + 1.1, s[2], g);
        add(new THREE.CylinderGeometry(0.75, 0.75, 0.9, 14), bulb.material, s[0], s[1] + 0.5, s[2], g);
        refs.leds.push({ id: p.id, mesh: bulb });
      } else if (p.type === 'buzzer') refs.buzzer = add(new THREE.CylinderGeometry(1.2, 1.2, 0.9, 18), black, s[0], s[1] + 0.5, s[2], g);
      else if (p.type === 'servo') { add(new THREE.BoxGeometry(2.4, 2.2, 1.2), std('#2563eb'), s[0], s[1] + 1.1, s[2], g); refs.servo = add(new THREE.BoxGeometry(2.6, 0.2, 0.5), std('#f8fafc'), s[0], s[1] + 2.4, s[2], g); }
      else add(new THREE.BoxGeometry(2.4, 0.5, 1.8), std(c.color), s[0], s[1] + 0.3, s[2], g);
    }

    // kablolar
    const wg = grp('wires');
    const wires = hw ? hw.wires : [];
    let k = 0;
    for (const w of wires) {
      const [ia, pa] = w.a.split('.'), [ib, pb] = w.b.split('.');
      const A = parts.get(ia), B = parts.get(ib);
      if (!A || !B) continue;
      const a = anchorFor(A, pa, slots), b = anchorFor(B, pb, slots);
      if (!a || !b) continue;
      const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
      const lift = Math.max(va.y, vb.y) + 0.8 + (k++ % 5) * 0.35;
      const mid = va.clone().lerp(vb, 0.5); mid.y = lift;
      const curve = new THREE.CatmullRomCurve3([va, new THREE.Vector3(va.x, va.y + 0.8, va.z), mid, new THREE.Vector3(vb.x, vb.y + 0.8, vb.z), vb]);
      const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.15, 6), std(w.color, { roughness: 0.6 }));
      m.castShadow = true;
      wg.add(m);
    }
    if (profile && refs.power) refs.power.material.color.set(profile.power.brain ? '#22c55e' : '#1f2a1f');
    return { group: car, wheels: refs.wheels, refs, groups };
  }
  RR.makeCarModel = makeCar;
  RR._car3d = { anchorFor, EXTRA_SLOTS, std };

  /* ---------------- Sahne ---------------- */
  class Renderer3D {
    constructor(canvas, labelsEl) {
      this.canvas = canvas;
      this.labelsEl = labelsEl;
      const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true }));
      // Uyarlanır kalite: güçlü ekranda keskin (≥1.5), yavaş bilgisayarda kendiliğinden ekran oranına iner
      this.prMax = Math.min(2, Math.max(1.5, window.devicePixelRatio || 1));
      this.prMin = Math.min(1, window.devicePixelRatio || 1);
      this.perf = { t0: 0, n: 0, warm: 0 };
      r.setPixelRatio(this.prMax);
      r.shadowMap.enabled = true;
      r.shadowMap.type = THREE.PCFSoftShadowMap;
      r.outputEncoding = THREE.sRGBEncoding;
      r.toneMapping = THREE.ACESFilmicToneMapping;
      r.toneMappingExposure = 1.05;
      const scene = (this.scene = new THREE.Scene());
      scene.background = new THREE.Color('#060a13');
      scene.fog = new THREE.Fog('#060a13', 560, 1300);
      this.camera = new THREE.PerspectiveCamera(40, 1, 1, 3000);
      scene.add(new THREE.HemisphereLight('#bcd7ff', '#0b1220', 0.55));
      const sun = new THREE.DirectionalLight('#ffffff', 1.25);
      sun.position.set(-140, 260, 120);
      sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048);
      Object.assign(sun.shadow.camera, { left: -200, right: 200, top: 160, bottom: -160, near: 50, far: 700 });
      sun.shadow.bias = -0.0006;
      scene.add(sun);
      const rimA = new THREE.PointLight('#22d3ee', 0.8, 600); rimA.position.set(220, 80, -160); scene.add(rimA);
      const rimB = new THREE.PointLight('#f97316', 0.5, 600); rimB.position.set(-220, 70, 170); scene.add(rimB);
      const ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), std('#070d1a', { roughness: 1 }));
      ground.rotation.x = -Math.PI / 2; ground.position.y = -0.4; ground.receiveShadow = true;
      scene.add(ground);
      const grid = new THREE.GridHelper(2400, 120, '#12305a', '#0d1d38');
      grid.position.y = -0.3;
      scene.add(grid);
      this.buildEnvironment();
      RR.applyEnv && RR.applyEnv(r, scene);

      this.orbit = { az: 0.55, el: 0.82, dist: 300, target: new THREE.Vector3(0, 0, 8) };
      this.camMode = 'iso';
      this.carVis = new Map();
      this.selected = null;
      this.showTrails = true;
      this.clock = 0;
      this.initControls();
      new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
      this.resize();
    }

    buildEnvironment() {
      const env = new THREE.Group();
      const tx = textures();
      // tribün (arka taraf)
      const seat = std('#1e293b', { roughness: 0.8 });
      for (let row = 0; row < 4; row++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(300, 6, 12), seat);
        m.position.set(0, 3 + row * 6, -H / 2 - 40 - row * 12); m.receiveShadow = true; env.add(m);
        for (let i = 0; i < 18; i++) {
          if (Math.random() < 0.25) continue;
          const col = ['#f97316', '#22c55e', '#3b82f6', '#e879f9', '#facc15', '#f8fafc', '#ef4444'][(i + row * 3) % 7];
          const p = new THREE.Group();
          const body = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 7, 10), std(col));
          body.position.y = 3.5;
          const head = new THREE.Mesh(new THREE.SphereGeometry(2, 12, 10), std('#f1c7a1'));
          head.position.y = 9;
          p.add(body, head);
          p.position.set(-140 + i * 16.5 + (row % 2) * 6, 6 + row * 6, -H / 2 - 40 - row * 12);
          p.userData.bob = Math.random() * 6;
          env.add(p);
          (this.crowd = this.crowd || []).push(p);
        }
      }
      // laboratuvar masaları + monitörler
      for (const [x, z, ry] of [[-W / 2 - 70, -40, Math.PI / 2], [-W / 2 - 70, 60, Math.PI / 2], [W / 2 + 70, -40, -Math.PI / 2], [W / 2 + 70, 60, -Math.PI / 2]]) {
        const desk = new THREE.Group();
        const top = new THREE.Mesh(new THREE.BoxGeometry(60, 2, 30), std('#e5e7eb', { roughness: 0.6 }));
        top.position.y = 22; top.castShadow = top.receiveShadow = true;
        desk.add(top);
        for (const [lx, lz] of [[-27, -12], [27, -12], [-27, 12], [27, 12]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(2, 22, 2), std('#475569')); leg.position.set(lx, 11, lz); desk.add(leg); }
        const mon = new THREE.Mesh(new THREE.BoxGeometry(36, 22, 1.5), std('#0f172a'));
        mon.position.set(0, 37, -8); desk.add(mon);
        const scr = new THREE.Mesh(new THREE.PlaneGeometry(33, 19), new THREE.MeshBasicMaterial({ map: tx.screen }));
        scr.position.set(0, 37, -7.2); desk.add(scr);
        const kb = new THREE.Mesh(new THREE.BoxGeometry(24, 1, 8), std('#1f2937')); kb.position.set(0, 23.5, 6); desk.add(kb);
        const box = new THREE.Mesh(new THREE.BoxGeometry(14, 6, 9), std('#3b82f6', { roughness: 0.4 })); box.position.set(20, 26, 5); desk.add(box);
        desk.position.set(x, 0, z); desk.rotation.y = ry;
        env.add(desk);
      }
      this.scene.add((this.env = env));
    }

    resize() {
      const el = this.canvas.parentElement;
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.orbit.dist = Math.max(260, 300 * Math.max(1, 1.45 / this.camera.aspect)) * (this.sizeK || 1);
      this.camera.updateProjectionMatrix();
    }

    initControls() {
      const cv = this.canvas;
      let drag = null;
      cv.addEventListener('contextmenu', (e) => e.preventDefault());
      cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, b: e.button }; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener('pointermove', (e) => {
        if (!drag) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        drag.x = e.clientX; drag.y = e.clientY;
        if (this.camMode !== 'iso' && this.camMode !== 'close') this.setCamMode('iso');
        if (this.camMode === 'close') return;
        const o = this.orbit;
        if (drag.b === 2 || e.shiftKey) {
          const s = o.dist / 600, fx = Math.sin(o.az), fz = Math.cos(o.az);
          o.target.x = Math.max(-W, Math.min(W, o.target.x - (dx * fz - dy * fx) * s));
          o.target.z = Math.max(-H, Math.min(H, o.target.z - (-dx * fx - dy * fz) * s));
        } else { o.az -= dx * 0.006; o.el = Math.max(0.15, Math.min(1.5, o.el + dy * 0.005)); }
      });
      const end = () => { drag = null; };
      cv.addEventListener('pointerup', end);
      cv.addEventListener('pointercancel', end);
      cv.addEventListener('wheel', (e) => {
        if (this.noWheel) return;
        e.preventDefault();
        if (this.camMode === 'follow') { this.followDist = Math.max(22, Math.min(160, (this.followDist || 45) * (1 + e.deltaY * 0.001))); return; }
        if (this.camMode === 'close') { this.closeDist = Math.max(20, Math.min(140, (this.closeDist || 46) * (1 + e.deltaY * 0.001))); return; }
        if (this.camMode !== 'iso') this.setCamMode('iso');
        this.orbit.dist = Math.max(40, Math.min(1000, this.orbit.dist * (1 + e.deltaY * 0.001)));
      }, { passive: false });
    }

    setCamMode(mode) {
      this.camMode = mode;
      document.querySelectorAll('[data-cam]').forEach((b) => b.classList.toggle('on', b.dataset.cam === mode));
    }

    clearCars() {
      for (const v of this.carVis.values()) { v.label.remove(); v.callUs.remove(); v.callMotor.remove(); this.worldGroup.remove(v.model.group, v.trail, v.beam, v.beamLine, v.hitDot, ...v.irDots); }
      this.carVis.clear();
    }

    /* ---------- Dünya inşası ---------- */
    setWorld(world) {
      if (this.worldGroup) { this.clearCars(); this.scene.remove(this.worldGroup); this.worldGroup.traverse((o) => o.geometry && o.geometry.dispose()); }
      this.world = world;
      W = world.W; H = world.H;
      this.sizeK = Math.max(0.6, W / C.ARENA_W, H / C.ARENA_H);
      if (this.env) { const es = Math.max(1, this.sizeK); this.env.scale.set(es, 1, es); }
      this.resize();
      const G = (this.worldGroup = new THREE.Group());
      this.scene.add(G);
      const tx = textures();
      const S = 8;
      const floorTex = canvasTex(W * S, H * S, (g) => this.drawFloor(g, world, S));
      floorTex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, H), std('#ffffff', { map: floorTex, roughness: 0.85 }));
      floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
      G.add(floor);

      const wallMat = std('#0f1b33', { roughness: 0.6 });
      const neon = new THREE.MeshBasicMaterial({ color: '#22d3ee' });
      const mk = (w, d, x, z) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, 3, d), wallMat); m.position.set(x, 1.5, z); m.castShadow = m.receiveShadow = true; G.add(m);
        const n = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, d + 0.2), neon); n.position.set(x, 3.1, z); G.add(n);
      };
      mk(W + 4, 2, 0, -H / 2 - 1); mk(W + 4, 2, 0, H / 2 + 1); mk(2, H, -W / 2 - 1, 0); mk(2, H, W / 2 + 1, 0);

      this.buildBridge(G, world);
      if (!world.room.open) this.buildGantry(G, world); else this.startLights = null;

      // engeller
      const coneMat = std('#f97316', { roughness: 0.5, emissive: '#7c2d12', emissiveIntensity: 0.25 });
      const white = std('#f8fafc');
      const crateTex = [tx.crate('#eab308'), tx.crate('#2563eb'), tx.crate('#dc2626')];
      let ci = 0;
      for (const o of world.obstacles) {
        const g = new THREE.Group();
        g.position.copy(toWorld(o.x, o.y));
        g.rotation.y = -(o.rot || 0);
        const add = (geo, mat, y, x = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
        if (o.kind === 'cone') {
          add(new THREE.BoxGeometry(8, 0.7, 8), std('#c2410c'), 0.35);
          add(new THREE.ConeGeometry(o.r, o.h, 24), coneMat, 0.7 + o.h / 2);
          add(new THREE.CylinderGeometry(1.65, 2.25, 1.5, 24, 1, true), white, 0.7 + 4.4);
        } else if (o.kind === 'crate') add(new THREE.BoxGeometry(o.w, o.h, o.d), std('#ffffff', { map: crateTex[ci++ % 3], roughness: 0.6 }), o.h / 2);
        else if (o.kind === 'block') add(new THREE.BoxGeometry(o.w, o.h, o.d), std('#ffffff', { map: tx.wood, roughness: 0.8 }), o.h / 2);
        else if (o.kind === 'barrier') {
          add(new THREE.BoxGeometry(o.w, 4.2, 1.2), std('#ffffff', { map: tx.stripe, roughness: 0.5 }), 6.4);
          for (const x of [-o.w / 2 + 3, o.w / 2 - 3]) { add(new THREE.BoxGeometry(1, 6, 1), std('#475569', { metalness: 0.5 }), 3, x); add(new THREE.BoxGeometry(2, 0.6, o.d + 2), std('#334155'), 0.3, x); }
        }
        G.add(g);
      }
      // kapı
      this.gateVis = null;
      if (world.gate) {
        const gt = world.gate;
        const post = new THREE.Group();
        post.position.copy(toWorld(gt.a[0], gt.a[1]));
        const pm = new THREE.Mesh(new THREE.BoxGeometry(3, 12, 3), std('#334155', { metalness: 0.4 })); pm.position.y = 6; pm.castShadow = true; post.add(pm);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.3, 14, 10), new THREE.MeshBasicMaterial({ color: '#ef4444' })); lamp.position.y = 13; post.add(lamp);
        const len = Math.hypot(gt.b2[0] - gt.a[0], gt.b2[1] - gt.a[1]);
        const pivot = new THREE.Group(); pivot.position.y = 9; pivot.rotation.y = -Math.atan2(gt.b2[1] - gt.a[1], gt.b2[0] - gt.a[0]); post.add(pivot);
        const lift = new THREE.Group(); pivot.add(lift);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(len + 2, 1.8, 1.6), std('#ffffff', { map: tx.stripe })); arm.position.x = len / 2 + 1; arm.castShadow = true; lift.add(arm);
        G.add(post);
        this.gateVis = { lift, lamp };
      }
      // yol noktası pinleri
      this.pins = [];
      const pinMat = new THREE.MeshStandardMaterial({ color: '#22d3ee', emissive: '#22d3ee', emissiveIntensity: 0.9 });
      const pinSpots = world.room.open ? world.checkpoints.map((c) => ({ x: c.x, y: c.y, z: 0 })) : [1, 2, 3, 4, 5].map((k) => world.track.at((world.track.L * k) / 6));
      for (const at of pinSpots) {
        const pin = new THREE.Group();
        pin.position.copy(toWorld(at.x, at.y, at.z));
        const head = new THREE.Mesh(new THREE.SphereGeometry(2.2, 16, 12), pinMat); head.position.y = 22;
        const tip = new THREE.Mesh(new THREE.ConeGeometry(2.0, 6, 16), pinMat); tip.rotation.x = Math.PI; tip.position.y = 18.5;
        pin.add(head, tip);
        if (world.room.open) { head.material = pinMat.clone(); tip.material = head.material; }
        G.add(pin);
        this.pins.push(pin);
      }
      this.trimShadows(G);
    }

    buildBridge(G, world) {
      const ct = world.course.center;
      const tx = textures();
      const idx = [];
      for (let i = 0; i < ct.n; i++) if (ct.pts[i][2] > 0.15) idx.push(i);
      if (!idx.length) return;
      // ardışık sırala (kapanış sınırını aşabilir)
      idx.sort((a, b) => a - b);
      let start = 0;
      for (let k = 1; k < idx.length; k++) if (idx[k] - idx[k - 1] > 1) { start = k; break; }
      const seq = idx.slice(start).concat(idx.slice(0, start));
      const half = C.LANE_OFF + 9;
      const top = [], bottom = [], lines = [[], []];
      for (const i of seq) {
        const p = ct.pts[i], th = ct.tangent(i), nx = -Math.sin(th), ny = Math.cos(th);
        top.push([p[0] - nx * half, p[1] - ny * half, p[0] + nx * half, p[1] + ny * half, p[2]]);
      }
      const pos = [], uv = [], ind = [];
      top.forEach(([lx, ly, rx, ry, z], k) => {
        const a = toWorld(lx, ly, z + 0.05), b = toWorld(rx, ry, z + 0.05);
        pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
        uv.push(0, k / 20, 1, k / 20);
        if (k > 0) { const o = (k - 1) * 2; ind.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(ind);
      geo.computeVertexNormals();
      const deckMat = std('#ffffff', { map: tx.deck, side: THREE.DoubleSide, roughness: 0.8 });
      const deck = new THREE.Mesh(geo, deckMat);
      deck.receiveShadow = true; deck.castShadow = true;
      G.add(deck);
      // alt kalınlık: biraz aşağı kopya
      const under = deck.clone(); under.position.y = -1.4; under.material = std('#1f2937', { side: THREE.DoubleSide }); G.add(under);
      // şerit çizgileri ve korkuluklar
      const lineMat = new THREE.MeshBasicMaterial({ color: '#0b0b0d' });
      for (const lane of world.course.lanes) {
        const pts = lane.pts.filter((p) => p[2] > 0.3);
        if (pts.length < 2) continue;
        let segs = [[]];
        lane.pts.forEach((p) => { if (p[2] > 0.3) segs[segs.length - 1].push(p); else if (segs[segs.length - 1].length) segs.push([]); });
        segs = segs.filter((s) => s.length > 2);
        if (segs.length > 1 && lane.pts[0][2] > 0.3) { segs[0] = segs.pop().concat(segs[0]); }
        for (const s of segs) {
          const curve = new THREE.CatmullRomCurve3(s.map((p) => toWorld(p[0], p[1], p[2] + 0.12)));
          const m = new THREE.Mesh(new THREE.TubeGeometry(curve, s.length, C.LINE_HALF, 4), lineMat);
          m.scale.y = 1; G.add(m);
        }
      }
      for (const side of [0, 1]) {
        const pts = top.filter((t) => t[4] > 2).map((t) => toWorld(side ? t[2] : t[0], side ? t[3] : t[1], t[4] + 2.2));
        if (pts.length < 2) continue;
        const curve = new THREE.CatmullRomCurve3(pts);
        G.add(new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length, 0.5, 6), new THREE.MeshBasicMaterial({ color: '#22d3ee' })));
        const post = std('#94a3b8', { metalness: 0.6 });
        for (let k = 0; k < pts.length; k += 12) {
          const p = pts[k];
          const m = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 2.2, 6), post);
          m.position.set(p.x, p.y - 1.1, p.z); G.add(m);
        }
      }
      for (const pl of world.pillars || []) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(3, pl.h - 1.4, 3), std('#64748b', { roughness: 0.9 }));
        m.position.copy(toWorld(pl.x, pl.y, (pl.h - 1.4) / 2)); m.castShadow = m.receiveShadow = true;
        G.add(m);
      }
    }

    buildGantry(G, world) {
      const ct = world.track;
      const st = ct.at(0);
      const g = new THREE.Group();
      g.position.copy(toWorld(st.x, st.y));
      g.rotation.y = -st.th;
      const half = C.LANE_OFF + 17;
      const postMat = std('#1e293b', { metalness: 0.5 });
      for (const s of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(2.5, 30, 2.5), postMat);
        p.position.set(0, 15, s * half); p.castShadow = true; g.add(p);
        const n = new THREE.Mesh(new THREE.BoxGeometry(2.7, 30, 0.4), new THREE.MeshBasicMaterial({ color: '#22d3ee' }));
        n.position.set(1.3, 15, s * half); g.add(n);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(3, 7, half * 2 + 3), std('#0f172a'));
      beam.position.set(0, 31, 0); beam.castShadow = true; g.add(beam);
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, 6), new THREE.MeshBasicMaterial({ map: textures().banner }));
      banner.position.set(-1.6, 31, 0); banner.rotation.y = -Math.PI / 2; g.add(banner);
      const banner2 = banner.clone(); banner2.position.x = 1.6; banner2.rotation.y = Math.PI / 2; g.add(banner2);
      this.startLights = [];
      for (let i = 0; i < 5; i++) {
        const l = new THREE.Mesh(new THREE.SphereGeometry(1.5, 14, 10), new THREE.MeshBasicMaterial({ color: '#3b0a0a' }));
        l.position.set(-1.9, 25.5, -8 + i * 4); g.add(l);
        const l2 = l.clone(); l2.material = l.material; l2.position.x = 1.9; g.add(l2);
        this.startLights.push(l);
      }
      G.add(g);
    }

    drawFloor(g, world, S) {
      const w = W * S, h = H * S;
      g.fillStyle = '#a7aeb8'; g.fillRect(0, 0, w, h);
      for (let x = 0; x <= W; x += 10) { g.strokeStyle = x % 50 === 0 ? 'rgba(45,55,72,.5)' : 'rgba(60,72,90,.22)'; g.lineWidth = x % 50 === 0 ? 3 : 2; g.beginPath(); g.moveTo(x * S, 0); g.lineTo(x * S, h); g.stroke(); }
      for (let y = 0; y <= H; y += 10) { g.strokeStyle = y % 50 === 0 ? 'rgba(45,55,72,.5)' : 'rgba(60,72,90,.22)'; g.lineWidth = y % 50 === 0 ? 3 : 2; g.beginPath(); g.moveTo(0, y * S); g.lineTo(w, y * S); g.stroke(); }
      const bg = world.room.bgId && RR.fieldBg && RR.fieldBg[world.room.bgId];
      if (bg && bg.complete && bg.naturalWidth) g.drawImage(bg, 0, 0, w, h);
      g.lineJoin = 'round'; g.lineCap = 'round';
      this.drawZones(g, world, S, false);
      if (world.room.open) {
        world.checkpoints.forEach((c, i) => {
          g.strokeStyle = 'rgba(8,145,178,.9)'; g.lineWidth = 1.2 * S; g.setLineDash([2 * S, 1.5 * S]);
          g.beginPath(); g.arc(c.x * S, c.y * S, 14 * S, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
          g.fillStyle = 'rgba(8,145,178,.85)'; g.font = `bold ${7 * S}px Space Grotesk, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
          g.fillText(String(i + 1), c.x * S, c.y * S);
        });
        if (world.room.start) { const [x, y] = world.room.start; g.fillStyle = 'rgba(34,197,94,.35)'; g.fillRect((x - 12) * S, (y - 12) * S, 24 * S, 24 * S); g.fillStyle = '#14532d'; g.font = `bold ${4 * S}px Space Grotesk, sans-serif`; g.textAlign = 'center'; g.fillText('START', x * S, (y + 16) * S); }
        return;
      }
      const strokeGround = (pts, style, width) => {
        g.strokeStyle = style; g.lineWidth = width;
        g.beginPath();
        let pen = false;
        for (let i = 0; i <= pts.length; i++) {
          const p = pts[i % pts.length];
          if (p[2] > 0.3) { pen = false; continue; }
          if (!pen) { g.moveTo(p[0] * S, p[1] * S); pen = true; } else g.lineTo(p[0] * S, p[1] * S);
        }
        g.stroke();
      };
      const wide = world.course.lanes.length > 1 ? C.LANE_OFF * 2 : 0;
      strokeGround(world.course.center.pts, 'rgba(14,165,233,.14)', (wide + 18) * S);
      strokeGround(world.course.center.pts, 'rgba(14,165,233,.12)', (wide + 8) * S);
      world.course.lanes.forEach((l) => strokeGround(l.pts, '#0d0d0f', C.LINE_HALF * 2 * S));
      // dama desenli start/finish (iki şerit boyunca)
      const st = world.track.at(0);
      g.save(); g.translate(st.x * S, st.y * S); g.rotate(st.th);
      const sq = 2.5 * S;
      for (let i = -10; i < 10; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 === 0 ? '#f8fafc' : '#0f172a'; g.fillRect(j * sq - sq, i * sq, sq, sq); }
      g.fillStyle = 'rgba(15,23,42,.85)'; g.font = `bold ${5 * S}px Space Grotesk, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (world.course.lanes.length > 1) { g.fillText('1', -8 * S, -C.LANE_OFF * S); g.fillText('2', -8 * S, C.LANE_OFF * S); }
      g.restore();
      if (world.gate) {
        const gt = world.gate;
        g.save(); g.translate(gt.x * S, gt.y * S); g.rotate(gt.th);
        g.fillStyle = 'rgba(234,179,8,.85)';
        for (let i = -6; i < 6; i++) g.fillRect(-1.2 * S, i * 4.4 * S + S, 2.4 * S, 2.4 * S);
        g.restore();
      }
      this.drawZones(g, world, S, true);
    }

    drawZones(g, world, S, top) {
      const label = (t, x, y, col, size = 4.2) => { g.fillStyle = col; g.font = `bold ${size * S}px Space Grotesk, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x * S, y * S); };
      for (const z of world.zones || []) {
        if (z.kind === 'stop' && top) {
          g.save(); g.translate(z.x * S, z.y * S); g.rotate(z.th);
          g.fillStyle = '#0b0f19'; g.fillRect(-1.6 * S, -9 * S, 3.2 * S, 18 * S);
          g.fillStyle = 'rgba(37,99,235,.9)'; g.fillRect(-9 * S, 12 * S, 18 * S, 6 * S);
          g.fillStyle = '#fff'; g.font = `bold ${3.4 * S}px Space Grotesk, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DURAK ' + (z.n || ''), 0, 15 * S);
          g.restore();
        } else if (z.kind === 'mud' && !top) {
          g.fillStyle = 'rgba(120,72,30,.78)'; g.beginPath(); g.arc(z.x * S, z.y * S, z.r * S, 0, Math.PI * 2); g.fill();
          g.fillStyle = 'rgba(70,40,15,.6)';
          for (let i = 0; i < 26; i++) { const a = i * 2.39, r = (z.r - 3) * Math.sqrt((i + 0.5) / 26); g.beginPath(); g.ellipse((z.x + Math.cos(a) * r) * S, (z.y + Math.sin(a) * r) * S, 2 * S, 1.2 * S, a, 0, Math.PI * 2); g.fill(); }
          label('ÇAMUR', z.x, z.y, '#fde68a');
        } else if ((z.kind === 'pickup' || z.kind === 'drop') && !top) {
          const col = z.kind === 'pickup' ? '234,179,8' : '34,197,94';
          g.fillStyle = `rgba(${col},.28)`; g.strokeStyle = `rgba(${col},.95)`; g.lineWidth = 1.2 * S; g.setLineDash([2 * S, 1.4 * S]);
          g.fillRect((z.x - z.r) * S, (z.y - z.r) * S, 2 * z.r * S, 2 * z.r * S); g.strokeRect((z.x - z.r) * S, (z.y - z.r) * S, 2 * z.r * S, 2 * z.r * S); g.setLineDash([]);
          label(z.kind === 'pickup' ? 'KARGO AL' : 'TESLİM', z.x, z.y - z.r - 4, z.kind === 'pickup' ? '#854d0e' : '#14532d');
        }
      }
    }

    ensureCar(car) {
      let v = this.carVis.get(car);
      if (v && v.hwVer === car.hwVer) return v;
      if (v) { this.worldGroup.remove(v.model.group); v.model = RR.makeCarModel(car.team.color, car.hw, car.profile); this.trimShadows(v.model.group); v.hwVer = car.hwVer; this.worldGroup.add(v.model.group); return v; }
      const model = RR.makeCarModel(car.team.color, car.hw, car.profile);
      this.trimShadows(model.group);
      this.worldGroup.add(model.group);
      const irDots = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.55, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.85, depthWrite: false })); this.worldGroup.add(m); return m; });
      const beamGeo = new THREE.BufferGeometry(); beamGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
      const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false }));
      const blg = new THREE.BufferGeometry(); blg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const beamLine = new THREE.Line(blg, new THREE.LineBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.7 }));
      const hitDot = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 8), new THREE.MeshBasicMaterial({ color: '#22d3ee' }));
      const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(270 * 3), 3));
      const trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: car.team.color, transparent: true, opacity: 0.55 }));
      trail.frustumCulled = false;
      this.worldGroup.add(beam, beamLine, hitDot, trail);
      const label = document.createElement('div'); label.className = 'car-label'; label.style.color = car.team.color;
      const callUs = document.createElement('div'); callUs.className = 'callout';
      const callMotor = document.createElement('div'); callMotor.className = 'callout motor';
      this.labelsEl.append(label, callUs, callMotor);
      v = { model, irDots, beam, beamLine, hitDot, trail, label, callUs, callMotor, hwVer: car.hwVer };
      this.carVis.set(car, v);
      return v;
    }

    project(vec) {
      const p = vec.clone().project(this.camera);
      const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
      return { x: ((p.x + 1) / 2) * w, y: ((1 - p.y) / 2) * h, vis: p.z < 1 && p.x > -1.1 && p.x < 1.1 && p.y > -1.1 && p.y < 1.1 };
    }

    render(dt, race) {
      const world = this.world;
      if (!world) return;
      W = world.W; H = world.H;
      this.clock += dt;
      const sel = this.selected;
      for (const car of world.cars) this.ensureCar(car);
      for (const [car, v] of this.carVis) {
        if (!world.cars.includes(car)) continue;
        const shown = car.active;
        v.model.group.visible = shown;
        v.trail.visible = shown && this.showTrails;
        v.irDots.forEach((d) => (d.visible = shown));
        const isSel = shown && car === sel;
        v.beamLine.visible = v.hitDot.visible = isSel && car.profile.us.ok;
        v.beam.visible = false;
        v.label.style.display = shown ? '' : 'none';
        v.callUs.style.display = v.callMotor.style.display = isSel ? '' : 'none';
        if (!shown) continue;
        const g = v.model.group;
        g.position.copy(toWorld(car.x, car.y, car.z));
        g.rotation.order = 'YZX';
        g.rotation.y = -car.th;
        g.rotation.z = car.pitch || 0;
        v.model.wheels[0].rotation.z = -car.wheelRotL;
        v.model.wheels[1].rotation.z = -car.wheelRotR;
        // LED'ler
        const R = v.model.refs;
        if (R.builtin) R.builtin.material.color.set(car.hal.level(13) > 0 ? '#facc15' : '#3f3a12');
        if (R.power) R.power.material.color.set(car.profile.power.brain ? '#22c55e' : '#1f2a1f');
        for (const L of R.leds || []) {
          const st = car.profile.parts[L.id];
          const lvl = st && st.ok ? (st.always ? 1 : car.hal.level(st.pins['+']) / 255) : 0;
          L.mesh.material.emissiveIntensity = 0.05 + lvl * 3;
        }
        const s = car.sensors;
        const ir = [s.irL, s.irM, s.irR];
        s.irPts.forEach((p, i) => {
          v.irDots[i].position.copy(toWorld(p[0], p[1], car.z + 0.06));
          v.irDots[i].material.color.set(!car.profile.ir.ok ? '#475569' : ir[i] ? '#ff3b3b' : '#f87171');
          v.irDots[i].scale.setScalar(ir[i] ? 1.25 : 0.9);
          const ib = v.model.refs.irBeams && v.model.refs.irBeams[i];
          if (ib) ib.material.opacity = !car.profile.ir.ok ? 0.04 : ir[i] ? 0.8 : 0.28;
        });
        if (v.model.refs.radar) v.model.refs.radar.rotation.y = -(car.usPan || 0);
        if (car.carrying && !v.model.cargo) {
          const box = new THREE.Mesh(new THREE.BoxGeometry(6, 5, 6), std('#ffffff', { map: textures().crate('#b45309'), roughness: 0.7 }));
          box.position.set(-2, 14, 0); box.castShadow = true; v.model.group.add(box); v.model.cargo = box;
        }
        if (v.model.cargo) v.model.cargo.visible = !!car.carrying;
        if (v.model.refs.jaws) { const open = (((car.gripAngle ?? 150) - 30) / 120) * 0.55; for (const j of v.model.refs.jaws) j.rotation.y = -j.userData.side * open; }
        if (v.model.cargo && v.model.refs.jaws) v.model.cargo.position.set(16.2, 2.6, 0);
        const fan = v.model.refs.usFan;
        if (fan) { fan.visible = isSel && car.profile.us.ok; if (fan.visible) { const fd = Math.min(s.us, 160); fan.scale.set(fd, fd, 1); } }
        if (isSel && s.usOrigin && car.profile.us.ok) {
          const h = car.z + 6.2;
          const o = toWorld(s.usOrigin[0], s.usOrigin[1], h);
          const d = Math.min(s.us, 160);
          const half = 0.13 * d + 1.5;
          const fx = Math.cos(car.th), fy = Math.sin(car.th);
          const end = [s.usOrigin[0] + fx * d, s.usOrigin[1] + fy * d];
          const l = toWorld(end[0] + fy * half, end[1] - fx * half, h), r = toWorld(end[0] - fy * half, end[1] + fx * half, h);
          const pa = v.beam.geometry.attributes.position;
          pa.setXYZ(0, o.x, o.y, o.z); pa.setXYZ(1, l.x, l.y, l.z); pa.setXYZ(2, r.x, r.y, r.z); pa.needsUpdate = true;
          v.beam.geometry.computeBoundingSphere();
          const hit = toWorld(s.usHit[0], s.usHit[1], h);
          const la = v.beamLine.geometry.attributes.position;
          la.setXYZ(0, o.x, o.y, o.z); la.setXYZ(1, hit.x, hit.y, hit.z); la.needsUpdate = true;
          v.beamLine.geometry.computeBoundingSphere();
          v.hitDot.position.copy(hit);
          v.hitDot.visible = s.us < C.US_MAX;
          const cp = this.project(s.us < 160 ? hit : toWorld(end[0], end[1], h));
          v.callUs.style.transform = `translate(${cp.x}px, ${cp.y}px) translate(-50%, -140%)`;
          v.callUs.innerHTML = `📡 Mesafe: <b>${Math.round(s.us)}</b> cm`;
          v.callUs.style.display = cp.vis ? '' : 'none';
        } else v.callUs.style.display = 'none';
        if (isSel) {
          const mp = this.project(toWorld(car.x, car.y, car.z + 4));
          v.callMotor.style.transform = `translate(${mp.x + 26}px, ${mp.y}px) translate(0, -50%)`;
          v.callMotor.innerHTML = `Motor Sol: <b>${Math.round(car.pwmL)}</b><br>Motor Sağ: <b>${Math.round(car.pwmR)}</b>`;
          v.callMotor.style.display = mp.vis ? '' : 'none';
        }
        if (this.showTrails) {
          const pa = v.trail.geometry.attributes.position;
          const n = car.trail.length;
          for (let i = 0; i < n; i++) { const p = car.trail[i]; pa.setXYZ(i, p[0] - W / 2, p[2] + 0.2, p[1] - H / 2); }
          pa.setXYZ(n, car.x - W / 2, car.z + 0.2, car.y - H / 2);
          pa.needsUpdate = true;
          v.trail.geometry.setDrawRange(0, n + 1);
        }
        const lp = this.project(toWorld(car.x, car.y, car.z + 16));
        v.label.style.transform = `translate(${lp.x}px, ${lp.y}px) translate(-50%, -100%)`;
        v.label.style.display = lp.vis ? '' : 'none';
        const status = car.runtime && car.runtime.error ? ' · ⚠ hata' : !car.profile.power.brain ? ' · ⚡ enerji yok' : car.finished ? ' · 🏁' : ` · ${Math.abs(car.speed).toFixed(0)} cm/s`;
        v.label.textContent = `${car.label || car.team.name + ' · Şerit ' + (car.laneIdx + 1)}${status}`;
        v.label.style.opacity = isSel ? '1' : '.8';
      }
      if (this.gateVis && world.gate) {
        this.gateVis.lift.rotation.z = world.gate.lift * (Math.PI / 2 - 0.08);
        this.gateVis.lamp.material.color.set(world.gateBlocking() ? '#ef4444' : '#22c55e');
      }
      // başlangıç ışıkları
      if (this.startLights) {
        let on = 0, col = '#ef4444';
        if (race && race.state === 'countdown') on = Math.min(5, Math.floor((3 - race.countdown) / 0.6) + 1);
        else if (race && race.state === 'running' && world.time < 1.5) { on = 5; col = '#22c55e'; }
        this.startLights.forEach((l, i) => l.material.color.set(i < on ? col : '#3b0a0a'));
      }
      if (world.room.open && world.cars[0]) this.pins.forEach((p, i) => { const cp = world.cars[0].cp; p.children[0].material.color.set(i < cp ? '#22c55e' : i === cp ? '#facc15' : '#22d3ee'); p.children[0].material.emissive.set(i < cp ? '#22c55e' : i === cp ? '#facc15' : '#22d3ee'); });
      this.pins.forEach((p, i) => { const y = Math.sin(this.clock * 2 + i) * 1.2; p.children[0].position.y = 22 + y; p.children[1].position.y = 18.5 + y; });
      if (this.crowd) {
        const excited = race && race.state === 'running';
        this.crowd.forEach((p) => { p.position.y = p.userData.baseY ?? (p.userData.baseY = p.position.y); p.position.y = p.userData.baseY + (excited ? Math.abs(Math.sin(this.clock * 6 + p.userData.bob)) * 2 : 0); });
      }
      this.updateCamera(dt);
      this.renderer.render(this.scene, this.camera);
      this.adaptQuality();
    }

    /* Kare hızı 2 sn boyunca 30'un altındaysa çözünürlüğü düşürür (zayıf okul bilgisayarları için) */
    adaptQuality() {
      const now = performance.now(), P = this.perf;
      if (!P.t0 || now - P.last > 3000) { P.t0 = now; P.n = 0; P.last = now; return; } // sekme gizliydi / sayfa yeni açıldı
      P.last = now; P.n++;
      if (now - P.t0 < 2000) return;
      const fps = (P.n * 1000) / (now - P.t0);
      P.t0 = now; P.n = 0;
      if (++P.warm < 2) return; // ilk ölçüm: gölgelendirici derlemesi, sayma
      const pr = this.renderer.getPixelRatio();
      if (fps < 30 && pr > this.prMin) { this.renderer.setPixelRatio(this.prMin); this.resize(); }
      else if (fps < 24 && this.renderer.shadowMap.enabled && pr <= this.prMin) {
        this.renderer.shadowMap.enabled = false; // son çare: gölgeleri kapat
        this.scene.traverse((m) => { if (m.material) [].concat(m.material).forEach((x) => (x.needsUpdate = true)); });
      }
    }

    /* Çok küçük parçaların (vida, pim, LED…) gölgesi görünmez ama her karede ayrıca çizilir → kapat */
    trimShadows(root) {
      root.traverse((m) => {
        if (!m.isMesh || !m.castShadow || !m.geometry) return;
        if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
        if (m.geometry.boundingSphere.radius * Math.abs(m.scale.x || 1) < 1.5) m.castShadow = false;
      });
    }

    updateCamera(dt) {
      const cam = this.camera;
      if (this.customCam) { this.customCam(cam, dt); return; }
      const k = Math.min(1, dt * 4);
      if (this.camMode === 'close' && this.selected && this.selected.active) {
        const c = this.selected, t = this.clock * 0.22, r = this.closeDist || 46;
        const want = toWorld(c.x + Math.cos(t) * r, c.y + Math.sin(t) * r, c.z + r * 0.5);
        cam.position.lerp(want, Math.min(1, dt * 3));
        const look = toWorld(c.x, c.y, c.z + 5);
        this._look = this._look ? this._look.lerp(look, Math.min(1, dt * 6)) : look;
        cam.lookAt(this._look);
        return;
      }
      if (this.camMode === 'follow' && this.selected && this.selected.active) {
        const c = this.selected, fd = this.followDist || 45;
        const fx = Math.cos(c.th), fy = Math.sin(c.th);
        cam.position.lerp(toWorld(c.x - fx * fd, c.y - fy * fd, c.z + fd * 0.62), k);
        const look = toWorld(c.x + fx * 25, c.y + fy * 25, c.z + 2);
        this._look = this._look ? this._look.lerp(look, k * 1.5) : look;
        cam.lookAt(this._look);
        return;
      }
      let want, look;
      if (this.camMode === 'top') { want = new THREE.Vector3(0, Math.max(340, 340 / Math.min(1, this.camera.aspect / 1.45)) * (this.sizeK || 1), 30); look = new THREE.Vector3(0, 0, 0); }
      else {
        const o = this.orbit;
        want = new THREE.Vector3(o.target.x + o.dist * Math.cos(o.el) * Math.sin(o.az), o.target.y + o.dist * Math.sin(o.el), o.target.z + o.dist * Math.cos(o.el) * Math.cos(o.az));
        look = o.target.clone();
      }
      cam.position.lerp(want, this._snap ? 1 : k * 2);
      this._look = this._look ? this._look.lerp(look, this._snap ? 1 : k * 2) : look;
      this._snap = false;
      cam.lookAt(this._look);
    }
  }
  RR.Renderer3D = Renderer3D;

  /* ---------------- Montaj (atölye) 3D önizleme ---------------- */
  RR.AssemblyView = class {
    constructor(canvas) {
      this.canvas = canvas;
      const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }));
      r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      r.outputEncoding = THREE.sRGBEncoding;
      r.shadowMap.enabled = true;
      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(35, 1, 1, 500);
      this.scene.add(new THREE.HemisphereLight('#dbeafe', '#0b1220', 0.8));
      const d = new THREE.DirectionalLight('#fff', 1.1); d.position.set(30, 60, 40); d.castShadow = true; this.scene.add(d);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(24, 26, 2, 48), std('#0f172a', { metalness: 0.4 }));
      base.position.y = -1; base.receiveShadow = true; this.scene.add(base);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(25, 0.3, 8, 64), new THREE.MeshBasicMaterial({ color: '#22d3ee' }));
      ring.rotation.x = Math.PI / 2; this.scene.add(ring);
      this.turn = new THREE.Group(); this.scene.add(this.turn);
      RR.applyEnv && RR.applyEnv(r, this.scene);
      this.explode = 0; this.explodeT = 0; this.angle = 0.6; this.auto = true;
      let drag = null;
      canvas.addEventListener('pointerdown', (e) => { drag = e.clientX; this.auto = false; });
      window.addEventListener('pointerup', () => (drag = null));
      canvas.addEventListener('pointermove', (e) => { if (drag != null) { this.angle += (e.clientX - drag) * 0.01; drag = e.clientX; } });
      new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
      this.resize();
    }
    resize() {
      const el = this.canvas.parentElement, w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    }
    setCar(color, hw, profile) {
      const prev = this.model ? new Set(Object.keys(this.model.groups).filter((k) => this.model.groups[k].children.length)) : null;
      if (this.model) this.turn.remove(this.model.group);
      this.model = RR.makeCarModel(color, hw, profile);
      this.drop = this.drop || {};
      if (prev) for (const [k, g] of Object.entries(this.model.groups)) if (g.children.length && !prev.has(k) && k !== 'wires') this.drop[k] = 1;
      this.model.group.position.set(-2, 0, 0);
      this.turn.add(this.model.group);
    }
    render(dt) {
      if (!this.model) return;
      if (this.auto) this.angle += dt * 0.35;
      this.explode += (this.explodeT - this.explode) * Math.min(1, dt * 5);
      this.turn.rotation.y = this.angle;
      const OFF = { uno: [0, 9, 0], breadboard: [0, 8, 0], wires: [0, 12, 0], hcsr04: [7, 3, 0], ir3: [5, -4, 0], l298n: [0, 4, 0], battery: [-4, 2, 0], motorL: [0, 0, -7], motorR: [0, 0, 7], switch: [-4, 2, -4] };
      for (const [k, g] of Object.entries(this.model.groups)) {
        const o = OFF[k] || [0, 11, 0];
        const d = this.drop && this.drop[k] ? (this.drop[k] = Math.max(0, this.drop[k] - dt * 1.6)) : 0;
        const ease = d * d * 28;
        g.position.set(o[0] * this.explode, o[1] * this.explode + ease, o[2] * this.explode);
        const hl = this.highlight === k ? 1 + Math.sin(performance.now() / 160) * 0.04 : 1;
        g.scale.setScalar(hl);
        if (k === 'wires') g.visible = this.explode < 0.2;
      }
      this.camera.position.set(0, 26 + this.explode * 8, 52 + this.explode * 14);
      this.camera.lookAt(0, 6 + this.explode * 5, 0);
      this.renderer.render(this.scene, this.camera);
    }
  };
})();
