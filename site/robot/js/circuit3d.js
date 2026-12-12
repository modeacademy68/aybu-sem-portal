/* RoboRace Academy — devrenin 3D görünümü: parçalar masada, gerçek çizimleri üst yüzlerinde, kablolar kavisli. */
(function () {
  const RR = (window.RR = window.RR || {});
  const HW = RR.HW;
  const S = 0.1; // 10 px = 1 birim
  const THICK = { breadboard: 1.4, led: 0.6, buzzer: 2.4, hcsr04: 1.2, battery: 3, battery9v: 4, lipo: 2.4, motor: 3, servo: 3, l298n: 2.6, chassis: 0.6 };

  const texCache = new Map();
  function partTexture(p, onReady) {
    const key = p.type + '|' + JSON.stringify(p.props || {});
    if (texCache.has(key)) return texCache.get(key);
    const c = HW.CATALOG[p.type];
    const pad = 20, sc = 2;
    const cv = document.createElement('canvas');
    cv.width = (c.w + pad * 2) * sc; cv.height = (c.h + pad * 2) * sc;
    const tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    const img = new Image();
    img.onload = () => { cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); tex.needsUpdate = true; onReady && onReady(); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(RR.partSvgString(p, sc));
    texCache.set(key, tex);
    return tex;
  }

  RR.Circuit3D = class {
    constructor(host) {
      this.host = host;
      this.canvas = document.createElement('canvas');
      host.appendChild(this.canvas);
      const r = (this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true }));
      r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
      r.outputEncoding = THREE.sRGBEncoding;
      r.shadowMap.enabled = true;
      r.shadowMap.type = THREE.PCFSoftShadowMap;
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color('#e9eef4');
      this.camera = new THREE.PerspectiveCamera(38, 1, 1, 2000);
      this.scene.add(new THREE.HemisphereLight('#ffffff', '#b8c2cc', 0.85));
      const d = (this.sun = new THREE.DirectionalLight('#ffffff', 0.75));
      d.position.set(-40, 120, 60); d.castShadow = true; d.shadow.mapSize.set(2048, 2048);
      Object.assign(d.shadow.camera, { left: -120, right: 120, top: 120, bottom: -120, near: 1, far: 400 });
      this.scene.add(d, d.target);
      const table = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshStandardMaterial({ color: '#f4f6f9', roughness: 0.95 }));
      table.rotation.x = -Math.PI / 2; table.receiveShadow = true;
      this.scene.add(table);
      const grid = new THREE.GridHelper(1200, 240, '#d3dae2', '#e2e7ed'); grid.position.y = 0.02;
      this.scene.add(grid);
      this.group = new THREE.Group();
      this.scene.add(this.group);
      this.orbit = { az: 0.35, el: 0.95, dist: 120, target: new THREE.Vector3() };
      let drag = null;
      this.canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY, b: e.button }; this.canvas.setPointerCapture(e.pointerId); });
      this.canvas.addEventListener('pointermove', (e) => {
        if (!drag) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY;
        const o = this.orbit;
        if (drag.b === 2 || e.shiftKey) { const s = o.dist / 500, fx = Math.sin(o.az), fz = Math.cos(o.az); o.target.x -= (dx * fz - dy * fx) * s; o.target.z -= (-dx * fx - dy * fz) * s; }
        else { o.az -= dx * 0.007; o.el = Math.max(0.2, Math.min(1.5, o.el + dy * 0.006)); }
      });
      this.canvas.addEventListener('pointerup', () => (drag = null));
      this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
      this.canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.orbit.dist = Math.max(25, Math.min(500, this.orbit.dist * (1 + e.deltaY * 0.001))); }, { passive: false });
      new ResizeObserver(() => this.resize()).observe(host);
    }
    resize() {
      const w = this.host.clientWidth, h = this.host.clientHeight;
      if (!w || !h) return;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    }

    setHw(hw) {
      this.group.clear();
      if (!hw.parts.length) return;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      const tops = new Map();
      for (const p of hw.parts) {
        const c = HW.CATALOG[p.type];
        x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x + c.w); y1 = Math.max(y1, p.y + c.h);
        const t = THICK[p.type] ?? (c.brain ? 1.6 : 1.8);
        tops.set(p.id, t);
        const pad = 20;
        const W = (c.w + pad * 2) * S, D = (c.h + pad * 2) * S;
        const top = new THREE.MeshStandardMaterial({ map: partTexture(p), transparent: true, roughness: 0.6, alphaTest: 0.05 });
        // gövde: gerçek boyut; doku dolgu payını da kapsayan ince bir "çıkartma" olarak üstte
        const side = new THREE.MeshStandardMaterial({ color: c.brain ? c.color : p.type === 'breadboard' ? '#dfe3e8' : '#e5e7eb', roughness: 0.7 });
        const body = new THREE.Mesh(new THREE.BoxGeometry(c.w * S, t, c.h * S), side);
        body.position.set((p.x + c.w / 2) * S, t / 2, (p.y + c.h / 2) * S);
        body.castShadow = body.receiveShadow = true;
        if (['led', 'buzzer'].includes(p.type)) body.visible = false;
        this.group.add(body);
        const decal = new THREE.Mesh(new THREE.PlaneGeometry(W, D), top);
        decal.rotation.x = -Math.PI / 2;
        decal.position.set((p.x + c.w / 2) * S, t + 0.03, (p.y + c.h / 2) * S);
        this.group.add(decal);
        // bazı parçalara gerçek 3D detay
        if (p.type === 'hcsr04') for (const dx of [42, c.w - 42]) { const cyl = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 1.6, 28), new THREE.MeshStandardMaterial({ color: '#d1d5db', metalness: 0.6, roughness: 0.3 })); cyl.position.set((p.x + dx) * S, t + 0.8, (p.y + 30) * S); cyl.castShadow = true; this.group.add(cyl); }
        if (p.type === 'led') { const col = (p.props && p.props.color) || '#ef4444'; const dome = new THREE.Mesh(new THREE.SphereGeometry(1.4, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: col, transparent: true, opacity: 0.85, emissive: col, emissiveIntensity: 0.15 })); dome.position.set((p.x + c.w / 2) * S, 2.6, (p.y + 30) * S); const cylm = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 2.6, 20), dome.material); cylm.position.set(dome.position.x, 1.3, dome.position.z); this.group.add(dome, cylm); }
        if (p.type === 'buzzer') { const b = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 2.2, 32), new THREE.MeshStandardMaterial({ color: '#16181b', roughness: 0.5 })); b.position.set((p.x + c.w / 2) * S, 1.1, (p.y + c.h * 0.42) * S); b.castShadow = true; this.group.add(b); }
      }
      // kablolar
      const pin = (pid) => {
        const [id, n] = pid.split('.');
        const p = hw.parts.find((x) => x.id === id);
        if (!p) return null;
        const c = HW.CATALOG[p.type];
        const d = c.pins.find((x) => x.n === n);
        if (!d) return null;
        const off = c.brain ? (d.side === 'top' ? 12 : d.side === 'bottom' ? -12 : 0) : 0;
        return new THREE.Vector3((p.x + d.x) * S, (tops.get(id) || 1) + 0.25, (p.y + d.y + off) * S);
      };
      hw.wires.forEach((w, i) => {
        const a = pin(w.a), b = pin(w.b);
        if (!a || !b) return;
        const dist = a.distanceTo(b);
        const lift = 2 + Math.min(10, dist * 0.22) + (i % 4) * 0.4;
        const m = a.clone().lerp(b, 0.5); m.y = Math.max(a.y, b.y) + lift;
        const curve = new THREE.CatmullRomCurve3([a, new THREE.Vector3(a.x, a.y + lift * 0.5, a.z), m, new THREE.Vector3(b.x, b.y + lift * 0.5, b.z), b]);
        const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.28, 8), new THREE.MeshStandardMaterial({ color: w.color, roughness: 0.45 }));
        tube.castShadow = true;
        this.group.add(tube);
        for (const pt of [a, b]) { const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1, 10), new THREE.MeshStandardMaterial({ color: '#1f2937' })); tip.position.copy(pt).add(new THREE.Vector3(0, 0.4, 0)); this.group.add(tip); }
      });
      const cx = ((x0 + x1) / 2) * S, cz = ((y0 + y1) / 2) * S;
      this.orbit.target.set(cx, 0, cz);
      this.orbit.dist = Math.max(60, Math.max(x1 - x0, y1 - y0) * S * 1.25);
      this.sun.position.set(cx - 40, 120, cz + 60); this.sun.target.position.set(cx, 0, cz);
    }
    start() { if (this.running) return; this.running = true; this.resize(); const loop = () => { if (!this.running) return; this.render(); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
    stop() { this.running = false; }
    render() {
      const o = this.orbit, cam = this.camera;
      cam.position.set(o.target.x + o.dist * Math.cos(o.el) * Math.sin(o.az), o.dist * Math.sin(o.el), o.target.z + o.dist * Math.cos(o.el) * Math.cos(o.az));
      cam.lookAt(o.target);
      this.renderer.render(this.scene, cam);
    }
  };
})();
