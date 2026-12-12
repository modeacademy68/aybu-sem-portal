/* RoboRace Academy — Tinkercad benzeri devre editörü (SVG) + görsel parça kütüphanesi penceresi. */
(function () {
  const RR = (window.RR = window.RR || {});
  const HW = RR.HW;
  const NS = 'http://www.w3.org/2000/svg';
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const WIRE_COLORS = ['#ef4444', '#1f2937', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#f97316', '#e2e8f0'];
  const DIR = { top: [0, -1], bottom: [0, 1], left: [-1, 0], right: [1, 0] };
  const isPowerPin = (n) => /^(5V|VCC|\+|12V|VIN|3V3|\+\d)$/.test(n);
  const isGndPin = (n) => /^(GND|-|-\d|COM)$/.test(n);

  /* ---------- araba devresi: gruplar ve otomatik yerleşim ---------- */
  const ZONES = {
    power: { label: '⚡ Güç', color: '#ef4444' },
    brain: { label: '🧠 Beyin (Arduino)', color: '#3b82f6' },
    driver: { label: '⚙️ Motor sürücü', color: '#f97316' },
    motors: { label: '🛞 Motorlar', color: '#eab308' },
    sensors: { label: '👁 Sensörler', color: '#22c55e' },
    extras: { label: '💡 Işık, ses, iletişim', color: '#a855f7' },
  };
  RR.CAR_ZONES = ZONES;
  RR.zoneOf = (type) => {
    const c = HW.CATALOG[type];
    if (!c) return 'extras';
    if (c.brain) return 'brain';
    if (c.power || type === 'switch') return 'power';
    if (c.driver) return 'driver';
    if (type === 'motor' || type === 'servo' || type === 'stepper' || type === 'gripper') return 'motors';
    if (c.cat === 'sense') return 'sensors';
    if (type === 'breadboard') return 'power';
    return 'extras';
  };
  RR.HIDE_IN_WIRING = new Set(['chassis', 'jumper', 'tracks']);
  /** Tüm parçaları gruplarına göre üst üste binmeden yerleştirir */
  RR.autoLayoutCar = (hw) => {
    const vis = hw.parts.filter((p) => !RR.HIDE_IN_WIRING.has(p.type));
    const by = {};
    vis.forEach((p) => (by[RR.zoneOf(p.type)] = by[RR.zoneOf(p.type)] || []).push(p));
    const W = (p) => HW.CATALOG[p.type].w, H = (p) => HW.CATALOG[p.type].h;
    const GAP = 70;
    const brain = (by.brain || [])[0];
    const bw = brain ? W(brain) : 320, bh = brain ? H(brain) : 210;
    const BX = 360, BY = 260;
    // beyin (fazla kart varsa yan yana)
    let x = BX;
    (by.brain || []).forEach((p) => { p.x = x; p.y = BY; x += W(p) + GAP; });
    // sensörler: solda dikey
    const sensW = Math.max(150, ...(by.sensors || []).map(W));
    let y = 80;
    (by.sensors || []).forEach((p) => { p.x = BX - GAP * 1.6 - sensW + (sensW - W(p)); p.y = y; y += H(p) + 56; });
    // sürücü: beynin sağında
    const DX = BX + bw + GAP * 1.4;
    let dy = BY - 10, dmaxW = 0;
    (by.driver || []).forEach((p) => { p.x = DX; p.y = dy; dy += H(p) + 50; dmaxW = Math.max(dmaxW, W(p)); });
    // motorlar: sürücünün sağında, üst/alt
    const MX = DX + Math.max(dmaxW, 160) + GAP * 1.3;
    const ms = by.motors || [];
    const order = ms.slice().sort((a, b) => (a.id === 'motorL' ? -1 : b.id === 'motorL' ? 1 : a.id === 'motorR' ? -1 : 1));
    order.forEach((p, i) => { p.x = MX; p.y = BY - 90 + i * (H(p) + 120); });
    // güç: altta yatay
    let px = BX - 40;
    const PY = BY + bh + 150;
    (by.power || []).sort((a, b) => (a.type === 'switch') - (b.type === 'switch')).forEach((p) => { p.x = px; p.y = PY; px += W(p) + GAP; });
    // ekstra: üstte yatay
    let ex = BX;
    (by.extras || []).forEach((p) => { p.x = ex; p.y = 40 - H(p) + 60; ex += W(p) + 50; });
    hw.layoutKey = hw.parts.map((p) => p.id).sort().join(',');
    return hw;
  };

  RR.CircuitEditor = class {
    /** opts: { getHw, onChange(kind), mode: 'car'|'lab', getLive() → {hal, profile, dev} } */
    constructor(host, opts) {
      this.host = host;
      this.opts = opts;
      this.color = WIRE_COLORS[2];
      this.sel = null; // {kind:'wire', i} | {kind:'part', id}
      this.pending = null;
      host.innerHTML = `
        <div class="ce-toolbar">
          <button class="mini-btn accent" data-act="lib">➕ Parça Ekle</button>
          <div class="ce-colors">${WIRE_COLORS.map((c) => `<button class="sw" data-color="${c}" style="background:${c}" title="Kablo rengi"></button>`).join('')}</div>
          <button class="mini-btn" data-act="del" title="Seçili kabloyu/parçayı sil (Delete)">🗑 Sil</button>
          ${!opts.onReset ? '' : opts.mode === 'car' ? '<button class="mini-btn" data-act="std" title="Standart araba kitini kur ve kablola">⚡ Standart kit</button>' : '<button class="mini-btn" data-act="std" title="Projenin başlangıç devresi">↺ Başlangıç devresi</button>'}
          <button class="mini-btn" data-act="clearw" title="Tüm kabloları sök">🧹 Kabloları sök</button>
          ${opts.zones ? '<button class="mini-btn" data-act="arrange" title="Tüm parçaları gruplarına göre düzenli yerleştir">🧩 Düzenle</button>' : ''}
          <button class="mini-btn" data-act="fit">🔍 Sığdır</button>
          <div class="ce-view"><button class="seg on" data-v="2d">✏️ 2D</button><button class="seg" data-v="3d">🧊 3D</button></div>
          <span class="ce-hint" data-el="hint">Pin → pin tıklayarak kablo çek · parçayı sürükleyerek taşı</span>
        </div>
        <div class="ce-stage"><svg class="ce-svg" xmlns="${NS}"></svg><div class="ce-3d" hidden></div></div>`;
      this.svg = host.querySelector('svg');
      this.hint = host.querySelector('[data-el=hint]');
      host.querySelector(`[data-color="${this.color}"]`).classList.add('on');
      host.querySelectorAll('[data-color]').forEach((b) => (b.onclick = () => {
        this.color = b.dataset.color;
        host.querySelectorAll('[data-color]').forEach((x) => x.classList.toggle('on', x === b));
        if (this.sel && this.sel.kind === 'wire') { this.hw.wires[this.sel.i].color = this.color; this.changed('wire'); }
      }));
      host.querySelector('[data-act=lib]').onclick = () => RR.Library.open((type) => this.addPart(type));
      host.querySelector('[data-act=del]').onclick = () => this.deleteSel();
      if (opts.onReset) host.querySelector('[data-act=std]').onclick = () => opts.onReset();
      host.querySelector('[data-act=clearw]').onclick = () => { if (confirm('Tüm kablolar sökülsün mü?')) { this.hw.wires = []; this.changed('wire'); } };
      host.querySelector('[data-act=fit]').onclick = () => this.fit();
      if (opts.zones) host.querySelector('[data-act=arrange]').onclick = () => { RR.autoLayoutCar(this.hw); this.fit(); this.changed('move'); };
      host.querySelectorAll('[data-v]').forEach((b) => (b.onclick = () => this.setView(b.dataset.v)));
      this.bindSvg();
      this.keyHandler = (e) => {
        if (!this.host.offsetParent || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
        if (e.key === 'Delete' || e.key === 'Backspace') { if (this.sel) { e.preventDefault(); this.deleteSel(); } }
        if (e.key === 'Escape') { this.pending = null; this.sel = null; this.render(); }
      };
      window.addEventListener('keydown', this.keyHandler);
    }
    get hw() { return this.opts.getHw(); }
    changed(kind) { this.opts.onChange && this.opts.onChange(kind); this.render(); if (this.view3d && this.c3d) this.c3d.setHw(this.hw); }

    /* 2D (düzenleme) / 3D (inceleme) görünümü */
    setView(v) {
      this.view3d = v === '3d';
      this.host.querySelectorAll('[data-v]').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
      this.svg.style.display = this.view3d ? 'none' : '';
      const box = this.host.querySelector('.ce-3d');
      box.hidden = !this.view3d;
      this.hint.textContent = this.view3d ? '🧊 3D: sürükleyerek döndür, tekerlekle yakınlaş. Düzenlemek için ✏️ 2D.' : 'Pin → pin tıklayarak kablo çek · parçayı sürükleyerek taşı';
      if (this.view3d) {
        if (!this.c3d) this.c3d = new RR.Circuit3D(box);
        this.c3d.setHw(this.hw);
        this.c3d.start();
      } else if (this.c3d) this.c3d.stop();
    }

    pinPos(pid) {
      const [id, pn] = pid.split('.');
      const p = this.hw.parts.find((x) => x.id === id);
      if (!p) return null;
      const d = HW.CATALOG[p.type].pins.find((x) => x.n === pn);
      if (!d) return null;
      const off = HW.CATALOG[p.type].brain ? (d.side === 'top' ? 12 : d.side === 'bottom' ? -12 : 0) : 0;
      return { x: p.x + d.x, y: p.y + d.y + off, side: d.side };
    }
    wirePath(a, b) {
      const da = DIR[a.side] || [0, 0], db = DIR[b.side] || [0, 0];
      const k = Math.max(30, Math.min(120, Math.hypot(b.x - a.x, b.y - a.y) * 0.35));
      return `M${a.x} ${a.y} C${a.x + da[0] * k} ${a.y + da[1] * k} ${b.x + db[0] * k} ${b.y + db[1] * k} ${b.x} ${b.y}`;
    }
    toSvg(e) {
      const pt = this.svg.createSVGPoint();
      pt.x = e.clientX; pt.y = e.clientY;
      return pt.matrixTransform(this.svg.getScreenCTM().inverse());
    }

    fit() {
      const ps = this.hw.parts;
      if (!ps.length) { this.svg.setAttribute('viewBox', '0 0 1000 680'); return; }
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const p of ps) { if (this.opts.zones && RR.HIDE_IN_WIRING.has(p.type)) continue; const c = HW.CATALOG[p.type]; x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x + c.w); y1 = Math.max(y1, p.y + c.h); }
      const pad = 60;
      this.view = [x0 - pad, y0 - pad - 10, Math.max(700, x1 - x0 + pad * 2), Math.max(480, y1 - y0 + pad * 2 + 10)];
      this.svg.setAttribute('viewBox', this.view.join(' '));
    }

    render() {
      const hw = this.hw;
      if (!this.view) this.fit();
      const profile = this.opts.getProfile();
      const brainType = profile && profile.brainType;
      const bc = brainType && HW.CATALOG[brainType];
      const pwmPins = bc ? (bc.pwm === 'all' ? null : bc.pwm) : [];
      // gövdeler
      let bodies = '', pins = '', wires = '', live = '', zones = '';
      if (this.opts.zones) {
        const box = {};
        for (const p of hw.parts) {
          if (RR.HIDE_IN_WIRING.has(p.type)) continue;
          const z = RR.zoneOf(p.type), c = HW.CATALOG[p.type];
          const b = (box[z] = box[z] || [Infinity, Infinity, -Infinity, -Infinity]);
          b[0] = Math.min(b[0], p.x); b[1] = Math.min(b[1], p.y); b[2] = Math.max(b[2], p.x + c.w); b[3] = Math.max(b[3], p.y + c.h);
        }
        for (const [z, b] of Object.entries(box)) {
          const Z = RR.CAR_ZONES[z], pad = 26;
          zones += `<g class="ce-zone"><rect x="${b[0] - pad}" y="${b[1] - pad - 18}" width="${b[2] - b[0] + pad * 2}" height="${b[3] - b[1] + pad * 2 + 34}" rx="18" fill="${Z.color}" fill-opacity=".07" stroke="${Z.color}" stroke-opacity=".55" stroke-width="2" stroke-dasharray="8 6"/>
            <text x="${b[0] - pad + 14}" y="${b[1] - pad - 26}" fill="${Z.color}" class="ce-zone-lbl">${Z.label}</text></g>`;
        }
      }
      for (const p of hw.parts) {
        const c = HW.CATALOG[p.type];
        if (this.opts.zones && RR.HIDE_IN_WIRING.has(p.type)) continue;
        const sel = this.sel && this.sel.kind === 'part' && this.sel.id === p.id;
        const body = RR.partBody(p);
        p._own = body.ownLabels;
        bodies += `<g class="ce-part ${sel ? 'sel' : ''}" data-part="${p.id}" transform="translate(${p.x},${p.y})">
          <rect class="ce-body ce-hit" x="-4" y="-4" width="${c.w + 8}" height="${c.h + 8}" rx="12" fill="transparent"/>
          <g class="ce-shape">${body.svg}</g>
          <text x="${c.w / 2}" y="${c.h + (c.control ? 15 : 16)}" class="ce-cap" text-anchor="middle">${esc(c.short)} · ${esc(p.id)}${c.sim ? '' : ' · görsel parça'}</text>
        </g>`;
        for (const d of c.pins) {
          const pid = `${p.id}.${d.n}`;
          const x = p.x + d.x, y = p.y + d.y;
          const num = c.brain ? c.num[d.n] : null;
          const pwm = c.brain && num != null && (pwmPins === null ? !/^A/.test(d.n) : pwmPins.includes(num)) && !/^A/.test(d.n);
          const lab = (pwm ? '~' : '') + d.n;
          const pc = isPowerPin(d.n) ? '#ef4444' : isGndPin(d.n) ? '#94a3b8' : '#facc15';
          const pend = this.pending === pid;
          const lx = d.side === 'left' ? x + 9 : d.side === 'right' ? x - 9 : x;
          const ly = d.side === 'top' ? y + 14 : d.side === 'bottom' ? y - 8 : y + 3.5;
          const anchor = d.side === 'left' ? 'start' : d.side === 'right' ? 'end' : 'middle';
          const own = c.brain;
          const ky = own ? (d.side === 'top' ? y + 12 : y - 12) : y;
          pins += `<g class="ce-pin ${pend ? 'pend' : ''} ${own ? 'brainpin' : ''}" data-pin="${pid}"><title>${esc(d.n)}${pwm ? ' (PWM ~)' : ''} — ${esc(p.id)}</title>
            ${own ? `<rect x="${x - 6}" y="${ky - 6}" width="12" height="12" rx="2" class="ce-sock"/>` : `<circle cx="${x}" cy="${y}" r="6" class="ce-dot" stroke="${pc}"/><circle cx="${x}" cy="${y}" r="2.4" fill="${pc}"/>`}
            ${own ? '' : `<text x="${lx}" y="${ly}" text-anchor="${anchor}" class="ce-pinlab">${esc(lab)}</text>`}</g>`;
        }
      }
      hw.wires.forEach((w, i) => {
        const a = this.pinPos(w.a), b = this.pinPos(w.b);
        if (!a || !b) return;
        const sel = this.sel && this.sel.kind === 'wire' && this.sel.i === i;
        const d = this.wirePath(a, b);
        wires += `<g class="ce-wire ${sel ? 'sel' : ''}" data-wire="${i}"><path d="${d}" class="ce-wire-hit"/><path d="${d}" class="ce-wire-shadow"/><path d="${d}" stroke="${w.color}" class="ce-wire-line"/></g>`;
      });
      this.svg.innerHTML = `<defs><linearGradient id="ceShade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
        <pattern id="ceGrid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="rgba(100,116,139,.16)"/><circle cx="0" cy="0" r="1.2" fill="rgba(100,116,139,.35)"/></pattern>
        <filter id="ceGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter></defs>
        <rect x="-3000" y="-3000" width="7000" height="7000" fill="url(#ceGrid)" class="ce-bg"/>
        <g class="ce-zones">${zones}</g><g class="ce-bodies">${bodies}</g><g class="ce-wires">${wires}</g><g class="ce-pins">${pins}</g><g class="ce-live"></g><path class="ce-temp" d=""/>`;
      this.liveG = this.svg.querySelector('.ce-live');
      this.temp = this.svg.querySelector('.ce-temp');
      this.buildControls();
      this.updateLive();
    }

    /* Sürgü / buton / anahtar gibi etkileşimli kontroller (simülasyon girdileri) */
    buildControls() {
      const mode = this.opts.mode;
      let html = '';
      for (const p of this.hw.parts) {
        const c = HW.CATALOG[p.type];
        if (!c.control) continue;
        if (mode === 'car' && ['hcsr04', 'ir3'].includes(p.type)) continue;
        const env = p.props.env;
        const fx = p.x, fy = p.y + c.h + 26;
        if (c.control === 'slider' || c.control === 'distance') {
          const [mn, mx, def, unit] = c.control === 'distance' ? [2, 300, 60, 'cm'] : c.range;
          html += `<foreignObject x="${fx - 10}" y="${fy}" width="${Math.max(140, c.w + 20)}" height="34"><div xmlns="http://www.w3.org/1999/xhtml" class="ce-ctl"><input type="range" min="${mn}" max="${mx}" value="${env ?? def}" data-env="${p.id}"/><span>${Math.round(env ?? def)} ${unit}</span></div></foreignObject>`;
        } else if (c.control === 'toggle') {
          const on = p.type === 'switch' ? p.props.on : env;
          html += `<foreignObject x="${fx - 10}" y="${fy}" width="${Math.max(130, c.w + 20)}" height="34"><div xmlns="http://www.w3.org/1999/xhtml" class="ce-ctl"><button class="ce-tog ${on ? 'on' : ''}" data-tog="${p.id}">${p.type === 'switch' ? (on ? 'AÇIK' : 'KAPALI') : on ? 'Engel VAR' : 'Engel yok'}</button></div></foreignObject>`;
        } else if (c.control === 'press') {
          html += `<foreignObject x="${fx - 10}" y="${fy}" width="${c.w + 40}" height="34"><div xmlns="http://www.w3.org/1999/xhtml" class="ce-ctl"><button class="ce-press" data-press="${p.id}">Bas (basılı tut)</button></div></foreignObject>`;
        } else if (c.control === 'line3') {
          const v = env || [0, 1, 0];
          html += `<foreignObject x="${fx}" y="${fy}" width="${c.w + 20}" height="34"><div xmlns="http://www.w3.org/1999/xhtml" class="ce-ctl">${['L', 'M', 'R'].map((k, i) => `<button class="ce-tog ${v[i] ? 'on' : ''}" data-line="${p.id}" data-k="${i}">${k}</button>`).join('')}</div></foreignObject>`;
        }
      }
      const g = document.createElementNS(NS, 'g');
      g.innerHTML = html;
      this.svg.appendChild(g);
      g.querySelectorAll('[data-env]').forEach((inp) => inp.addEventListener('input', () => {
        const p = this.hw.parts.find((x) => x.id === inp.dataset.env);
        p.props.env = Number(inp.value);
        inp.nextElementSibling.textContent = `${inp.value} ${HW.CATALOG[p.type].control === 'distance' ? 'cm' : HW.CATALOG[p.type].range[3]}`;
        this.opts.onChange && this.opts.onChange('env');
      }));
      g.querySelectorAll('[data-tog]').forEach((b) => b.addEventListener('click', () => {
        const p = this.hw.parts.find((x) => x.id === b.dataset.tog);
        if (p.type === 'switch') { p.props.on = !p.props.on; this.changed('switch'); }
        else { p.props.env = !p.props.env; this.changed('env'); }
      }));
      g.querySelectorAll('[data-line]').forEach((b) => b.addEventListener('click', () => {
        const p = this.hw.parts.find((x) => x.id === b.dataset.line);
        const v = (p.props.env || [0, 1, 0]).slice(); v[+b.dataset.k] = v[+b.dataset.k] ? 0 : 1; p.props.env = v;
        this.changed('env');
      }));
      g.querySelectorAll('[data-press]').forEach((b) => {
        const p = this.hw.parts.find((x) => x.id === b.dataset.press);
        const set = (v) => { p.props.env = v; b.classList.toggle('on', v); };
        b.addEventListener('pointerdown', (e) => { e.stopPropagation(); set(true); });
        b.addEventListener('pointerup', () => set(false));
        b.addEventListener('pointerleave', () => set(false));
      });
      g.querySelectorAll('foreignObject').forEach((fo) => fo.addEventListener('pointerdown', (e) => e.stopPropagation()));
    }

    /* Canlı durum: LED parlaklığı, LCD yazısı, servo açısı, 7-segment … */
    updateLive() {
      const L = this.opts.getLive && this.opts.getLive();
      if (!this.liveG) return;
      if (!L || !L.hal) { this.liveG.innerHTML = ''; return; }
      const { hal, profile, dev } = L;
      let s = '';
      const lvl = (pin) => (pin == null ? 0 : hal.level(pin) / 255);
      for (const p of this.hw.parts) {
        const c = HW.CATALOG[p.type];
        const st = profile.parts[p.id];
        const cx = p.x + c.w / 2, cy = p.y + c.h * 0.45;
        if (!st) {
          const nano = p.type === 'nano', ly = (f) => p.y + (nano ? c.h * 0.66 : f) + 3;
          if (c.brain && profile.power.brain) s += `<circle cx="${p.x + c.w - 46}" cy="${ly(128)}" r="7" fill="#22c55e" filter="url(#ceGlow)"/><rect x="${p.x + c.w - 52}" y="${ly(128) - 3}" width="12" height="6" fill="#4ade80"/>`;
          if (c.brain && hal.level(13) > 0) s += `<circle cx="${p.x + c.w * 0.24 + 6}" cy="${ly(108)}" r="7" fill="#facc15" filter="url(#ceGlow)"/><rect x="${p.x + c.w * 0.24}" y="${ly(108) - 3}" width="12" height="6" fill="#fde047"/>`;
          continue;
        }
        if (!st.ok && p.type !== 'motor') continue;
        if (p.type === 'led') {
          const b = st.always ? 1 : lvl(st.pins['+']);
          if (b > 0.01) s += `<circle cx="${cx}" cy="${p.y + c.h * 0.42}" r="${14 + b * 10}" fill="${p.props.color || '#ef4444'}" opacity="${0.25 + b * 0.6}" filter="url(#ceGlow)"/>`;
        } else if (p.type === 'rgb') {
          const r = lvl(st.pins.R), g = lvl(st.pins.G), b = lvl(st.pins.B);
          if (r + g + b > 0.02) s += `<circle cx="${cx}" cy="${p.y + c.h * 0.42}" r="22" fill="rgb(${r * 255 | 0},${g * 255 | 0},${b * 255 | 0})" opacity="${0.4 + Math.max(r, g, b) * 0.6}" filter="url(#ceGlow)"/>`;
        } else if (p.type === 'traffic') {
          [['R', '#ef4444', 18], ['Y', '#facc15', 38], ['G', '#22c55e', 58]].forEach(([k, col, yy]) => {
            const b = lvl(st.pins[k]);
            if (b > 0.01) s += `<circle cx="${p.x + c.w * 0.15 + (60 / 120) * c.w * 0.7}" cy="${p.y + Math.min(22, c.h * 0.2) + (yy / 80) * c.h * 0.62}" r="12" fill="${col}" opacity="${0.4 + b * 0.6}" filter="url(#ceGlow)"/>`;
          });
        } else if (p.type === 'buzzer') {
          const t = hal.tones[st.pins['+']];
          const on = (t && dev.time() < t.until) || lvl(st.pins['+']) > 0;
          if (on) s += `<text x="${p.x + c.w + 4}" y="${p.y + 24}" class="ce-note">♪ ${t ? t.f + ' Hz' : ''}</text><circle cx="${cx}" cy="${p.y + 36}" r="26" fill="none" stroke="#facc15" stroke-width="2" opacity=".6"/>`;
        } else if (p.type === 'seg7') {
          const seg = { a: [30, 14, 22, 5], b: [70, 18, 5, 22], c: [70, 44, 5, 22], d: [48, 64, 22, 5], e: [43, 44, 5, 22], f: [43, 18, 5, 22], g: [48, 39, 22, 5] };
          const ox = p.x + c.w * 0.15, oy = p.y + Math.min(22, c.h * 0.2), sx = (c.w * 0.7) / 120, sy = (c.h * 0.62) / 80;
          for (const [k, [x, y, w, h]] of Object.entries(seg)) if (lvl(st.pins[k]) > 0) s += `<rect x="${ox + (k === 'a' ? 48 : x) * sx}" y="${oy + y * sy}" width="${w * sx}" height="${h * sy}" fill="#ff4d4d" filter="url(#ceGlow)"/><rect x="${ox + (k === 'a' ? 48 : x) * sx}" y="${oy + y * sy}" width="${w * sx}" height="${h * sy}" fill="#ffb4b4"/>`;
        } else if (p.type === 'lcd') {
          const lines = (dev.lcd && dev.lcd.lines) || [];
          s += `<rect x="${p.x + 24}" y="${p.y + 22}" width="${c.w - 34}" height="48" rx="3" fill="${dev.lcd && dev.lcd.light === false ? '#3f5a1a' : '#a3e635'}"/>`;
          lines.forEach((ln, i) => (s += `<text x="${p.x + 30}" y="${p.y + 42 + i * 20}" class="ce-lcd">${esc(ln)}</text>`));
        } else if (p.type === 'servo') {
          const a = dev.servos && dev.servos[st.pins.SIG];
          if (a != null) {
            const ox = p.x + c.w * 0.15 + (40 / 120) * c.w * 0.7, oy = p.y + Math.min(22, c.h * 0.2) + (30 / 80) * c.h * 0.62;
            const rad = ((a - 90) * Math.PI) / 180;
            s += `<line x1="${ox}" y1="${oy}" x2="${ox + Math.sin(rad) * 26}" y2="${oy - Math.cos(rad) * 26}" stroke="#f8fafc" stroke-width="6" stroke-linecap="round"/><text x="${ox + 30}" y="${oy - 18}" class="ce-note">${Math.round(a)}°</text>`;
          }
        } else if (p.type === 'motor' && L.motorPwm) {
          const v = L.motorPwm(p.id);
          if (Math.abs(v) > 1) s += `<text x="${p.x + c.w / 2}" y="${p.y - 6}" class="ce-note" text-anchor="middle">${v > 0 ? '⟳' : '⟲'} ${Math.round(v)}</text>`;
        }
      }
      this.liveG.innerHTML = s;
    }

    bindSvg() {
      const svg = this.svg;
      let drag = null;
      svg.addEventListener('pointerdown', (e) => {
        const pinEl = e.target.closest('[data-pin]');
        const wireEl = e.target.closest('[data-wire]');
        const partEl = e.target.closest('[data-part]');
        if (pinEl) {
          const pid = pinEl.dataset.pin;
          if (this.pending && this.pending !== pid) this.connect(this.pending, pid);
          else { this.pending = pid; this.sel = null; this.render(); this.hint.textContent = `${pid} seçildi → bağlanacak ikinci pine tıkla (Esc: iptal)`; }
          e.preventDefault();
          return;
        }
        if (wireEl) { this.sel = { kind: 'wire', i: +wireEl.dataset.wire }; this.pending = null; this.render(); this.hint.textContent = 'Kablo seçildi — renk değiştir ya da Delete ile sil'; return; }
        if (partEl) {
          const p = this.hw.parts.find((x) => x.id === partEl.dataset.part);
          const pt = this.toSvg(e);
          drag = { p, dx: pt.x - p.x, dy: pt.y - p.y, moved: false, el: partEl };
          svg.setPointerCapture(e.pointerId);
          return;
        }
        if (this.pending || this.sel) { this.pending = null; this.sel = null; this.render(); }
        // boş alanda sürükle = kaydır
        const pt = this.toSvg(e);
        drag = { pan: true, x: pt.x, y: pt.y };
        svg.setPointerCapture(e.pointerId);
      });
      svg.addEventListener('pointermove', (e) => {
        const pt = this.toSvg(e);
        if (this.pending && this.temp) {
          const a = this.pinPos(this.pending);
          if (a) this.temp.setAttribute('d', this.wirePath(a, { x: pt.x, y: pt.y, side: null }));
        }
        if (!drag) return;
        if (drag.pan) {
          this.view[0] -= pt.x - drag.x; this.view[1] -= pt.y - drag.y;
          svg.setAttribute('viewBox', this.view.join(' '));
          return;
        }
        const nx = Math.round((pt.x - drag.dx) / 10) * 10, ny = Math.round((pt.y - drag.dy) / 10) * 10;
        if (nx !== drag.p.x || ny !== drag.p.y) { drag.p.x = nx; drag.p.y = ny; drag.moved = true; this.render(); }
      });
      svg.addEventListener('pointerup', (e) => {
        if (drag && drag.p) {
          if (drag.moved) this.opts.onChange && this.opts.onChange('move');
          else { this.sel = { kind: 'part', id: drag.p.id }; this.render(); this.hint.textContent = `${drag.p.id} seçildi — Delete ile kaldır`; }
        }
        drag = null;
        const pinEl = document.elementFromPoint(e.clientX, e.clientY);
        const pe = pinEl && pinEl.closest && pinEl.closest('[data-pin]');
        if (this.pending && pe && pe.dataset.pin !== this.pending) this.connect(this.pending, pe.dataset.pin);
      });
      svg.addEventListener('dblclick', (e) => {
        const wireEl = e.target.closest('[data-wire]');
        if (wireEl) { this.hw.wires.splice(+wireEl.dataset.wire, 1); this.sel = null; this.changed('wire'); }
      });
      svg.addEventListener('wheel', (e) => {
        e.preventDefault();
        const pt = this.toSvg(e);
        const f = 1 + e.deltaY * 0.001;
        const v = this.view;
        v[0] = pt.x - (pt.x - v[0]) * f; v[1] = pt.y - (pt.y - v[1]) * f; v[2] *= f; v[3] *= f;
        svg.setAttribute('viewBox', v.join(' '));
      }, { passive: false });
    }

    focusPart(id) {
      const p = this.hw.parts.find((x) => x.id === id);
      if (!p) return;
      const c = HW.CATALOG[p.type];
      const w = Math.max(520, c.w * 2.6), h = w * 0.62;
      this.view = [p.x + c.w / 2 - w / 2, p.y + c.h / 2 - h / 2, w, h];
      this.svg.setAttribute('viewBox', this.view.join(' '));
      this.sel = { kind: 'part', id };
      this.render();
      this.hint.textContent = `${c.name} (${id}) — pinlerine tıklayarak kablola. 🔍 Sığdır ile tümünü gör.`;
    }

    connect(a, b) {
      this.pending = null;
      if (a.split('.')[0] === b.split('.')[0] && !HW.CATALOG[this.hw.parts.find((p) => p.id === a.split('.')[0]).type].brain) { this.hint.textContent = 'Aynı parçanın iki pini bağlanamaz.'; this.render(); return; }
      if (this.hw.wires.some((w) => (w.a === a && w.b === b) || (w.a === b && w.b === a))) { this.render(); return; }
      const na = a.split('.')[1], nb = b.split('.')[1];
      const color = isPowerPin(na) || isPowerPin(nb) ? '#ef4444' : isGndPin(na) || isGndPin(nb) ? '#1f2937' : this.color;
      this.hw.wires.push({ a, b, color });
      this.hint.textContent = `Kablo bağlandı: ${a} ↔ ${b}`;
      this.changed('wire');
    }

    deleteSel() {
      if (!this.sel) return;
      if (this.sel.kind === 'wire') this.hw.wires.splice(this.sel.i, 1);
      else {
        const id = this.sel.id;
        this.hw.parts = this.hw.parts.filter((p) => p.id !== id);
        this.hw.wires = this.hw.wires.filter((w) => !w.a.startsWith(id + '.') && !w.b.startsWith(id + '.'));
      }
      this.sel = null;
      this.changed('part');
    }

    addPart(type) {
      const c = HW.CATALOG[type];
      if (c.noPlace) { this.hint.textContent = 'Kablo çekmek için iki pine sırayla tıkla.'; return; }
      const hw = this.hw;
      let id;
      if (type === 'motor' && !hw.parts.some((p) => p.id === 'motorL')) id = 'motorL';
      else if (type === 'motor' && !hw.parts.some((p) => p.id === 'motorR')) id = 'motorR';
      else { let n = 1; const base = type.replace(/\d+$/, ''); while (hw.parts.some((p) => p.id === base + n)) n++; id = base + n; }
      if (HW.isBrain(type) && hw.parts.some((p) => HW.isBrain(p.type))) this.hint.textContent = 'Not: devrede zaten bir kart var — yalnızca ilki program çalıştırır.';
      const v = this.view || [0, 0, 1000, 680];
      const x = Math.round((v[0] + v[2] / 2 - c.w / 2 + (Math.random() - 0.5) * 120) / 10) * 10;
      const y = Math.round((v[1] + v[3] / 2 - c.h / 2 + (Math.random() - 0.5) * 80) / 10) * 10;
      hw.parts.push({ id, type, x, y, props: c.props ? { ...c.props } : {} });
      this.sel = { kind: 'part', id };
      this.changed('part');
      this.hint.textContent = `${c.name} eklendi (${id}). Pinlerine tıklayarak kablola.`;
    }
  };

  /* Parça kütüphanesi: js/library.js */
})();
