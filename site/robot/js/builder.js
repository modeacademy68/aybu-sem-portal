/* RoboRace Academy — Araba montajı: parça tepsisinden tek tek takarak 3D'de kurma (Garaj'ın "Kur" aşaması). */
(function () {
  const RR = (window.RR = window.RR || {});
  const HW = RR.HW;
  const $ = (id) => document.getElementById(id);

  RR.TRAY = [
    ['Gövde', ['chassis', 'tracks']],
    ['Hareket', ['motor', 'l298n', 'l293d', 'servo', 'gripper']],
    ['Güç', ['battery', 'lipo', 'battery9v', 'switch']],
    ['Beyin', ['uno', 'nano', 'uno4', 'mega', 'esp32']],
    ['Sensörler & iletişim', ['ir3', 'hcsr04', 'hc05', 'gps', 'compass', 'ina219', 'irobs', 'ldr']],
    ['Işık, ses, ekran', ['led', 'buzzer', 'rgb', 'lcd']],
  ];
  const role = (type) => { const c = HW.CATALOG[type]; return c.brain ? 'brain' : c.power ? 'power' : c.driver ? 'driver' : type; };
  RR.partRole = role;
  const UNIQUE = new Set(['brain', 'power', 'driver', 'chassis', 'switch', 'ir3', 'hcsr04', 'hc05', 'gripper', 'gps', 'compass', 'ina219', 'tracks']);
  const groupKey = (p) => { const r = role(p.type); return r === 'brain' ? 'uno' : r === 'driver' ? 'l298n' : r === 'power' ? 'battery' : p.type === 'motor' ? p.id : ['chassis', 'switch', 'hcsr04', 'ir3', 'gripper', 'gps', 'compass', 'ina219', 'tracks'].includes(p.type) ? p.type : p.id; };
  const STD_POS = Object.fromEntries(HW.carStandard().parts.map((p) => [p.id, [p.x, p.y]]));
  STD_POS.hc05 = [120, 420];

  const has = (h, f) => h.some(f);
  const PART_STEPS = {
    line: [['ir3', 'Çizgi sensörünü (3\'lü IR) alta, öne doğru tak']],
    obstacle: [['hcsr04', 'Mesafe sensörünü (HC-SR04) öne tak']],
    command: [['hc05', 'Bluetooth modülünü (HC-05) tak']],
    robotaksi: [['ir3', 'Şerit (çizgi) sensörünü alta tak'], ['hcsr04', 'Ön mesafe sensörünü (HC-SR04) tampona tak']],
    kargo: [['gripper', 'Servo kıskacı öne, tampona vidala'], ['hc05', 'Bluetooth modülünü (HC-05) tak']],
    ika: [['tracks', 'Palet setini tekerleklere geçir (avare dişliyi öne tak)'], ['hcsr04', 'Ön mesafe sensörünü (HC-SR04) tak'], ['gps', 'GPS modülünü arka direğe, anteni yukarı bakacak şekilde tak'], ['compass', 'Pusulayı motorlardan uzak, direğin üstüne tak']],
    verim: [['ir3', 'Çizgi sensörünü alta tak'], ['ina219', 'INA219 güç sensörünü pil hattına seri tak']],
  };
  RR.buildSteps = (carType) => [
    { t: 'Şasiyi (gövdeyi) yerleştir', ok: (h) => has(h, (p) => p.type === 'chassis') },
    { t: 'Sol motoru ve tekerini tak', ok: (h) => has(h, (p) => p.id === 'motorL') },
    { t: 'Sağ motoru ve tekerini tak', ok: (h) => has(h, (p) => p.id === 'motorR') },
    { t: 'Pil yatağını (güç) yerleştir', ok: (h) => has(h, (p) => HW.CATALOG[p.type].power) },
    { t: 'Açma/kapama anahtarını tak', ok: (h) => has(h, (p) => p.type === 'switch') },
    { t: 'Motor sürücüyü (L298N) tak', ok: (h) => has(h, (p) => HW.CATALOG[p.type].driver) },
    { t: 'Arduino kartını (beyin) üst kata vidala', ok: (h) => has(h, (p) => HW.CATALOG[p.type].brain) },
    ...(PART_STEPS[carType] || PART_STEPS.line).map(([type, t]) => ({ t, ok: (h) => has(h, (p) => p.type === type) })),
  ];

  /** opts: { prefix, color, getHw, getProfile, onChange(msg), carType() } */
  RR.CarBuilder = class {
    constructor(opts) { this.o = opts; this.sel = null; }
    el(n) { return $(this.o.prefix + n); }
    get hw() { return this.o.getHw(); }

    open() {
      if (!this.asm) {
        this.asm = new RR.AssemblyView(this.el('Canvas'));
        const ex = this.el('Explode');
        if (ex) ex.onclick = () => { this.asm.explodeT = this.asm.explodeT ? 0 : 1; ex.classList.toggle('on', !!this.asm.explodeT); };
      }
      this.asm.setCar(this.o.color, this.hw, this.o.getProfile());
      this.render();
      setTimeout(() => this.asm.resize(), 30);
    }
    refresh3d() { if (this.asm) this.asm.setCar(this.o.color, this.hw, this.o.getProfile()); }
    changed(msg) { this.o.onChange(msg); this.refresh3d(); this.render(); }

    install(type) {
      const hw = this.hw, c = HW.CATALOG[type];
      if (type !== 'chassis' && !hw.parts.some((p) => p.type === 'chassis')) { RR.toast('Önce şasiyi (gövdeyi) yerleştir — parçalar ona vidalanır.', 'err'); this.flash('chassis'); return; }
      const r = role(type);
      let id;
      if (type === 'motor') {
        id = !hw.parts.some((p) => p.id === 'motorL') ? 'motorL' : !hw.parts.some((p) => p.id === 'motorR') ? 'motorR' : null;
        if (!id) { RR.toast('Arabada en fazla 2 motor var (sol + sağ).', 'err'); return; }
      } else if (UNIQUE.has(r)) {
        const old = hw.parts.find((p) => role(p.type) === r);
        if (old) {
          if (old.type === type) { this.select(old.id); return; }
          if (!confirm(`${HW.CATALOG[old.type].short} çıkarılıp yerine ${c.short} takılsın mı? Eski parçanın kabloları sökülür.`)) return;
          this.removePart(old.id, true);
        }
        id = { brain: 'uno', power: 'battery', driver: 'l298n' }[r] || type;
      } else { let n = 1; while (hw.parts.some((p) => p.id === type + n)) n++; id = type === 'led' && !hw.parts.some((p) => p.id === 'led') ? 'led' : type + n; }
      const pos = STD_POS[id] || [80 + Math.random() * 700, 40 + Math.random() * 500];
      hw.parts.push({ id, type, x: Math.round(pos[0] / 10) * 10, y: Math.round(pos[1] / 10) * 10, props: c.props ? { ...c.props } : {} });
      this.sel = id;
      this.changed(`🔩 ${c.short} takıldı.`);
      if (this.asm) this.asm.highlight = groupKey(hw.parts[hw.parts.length - 1]);
    }
    removePart(id, silent) {
      const hw = this.hw;
      hw.parts = hw.parts.filter((p) => p.id !== id);
      hw.wires = hw.wires.filter((w) => !w.a.startsWith(id + '.') && !w.b.startsWith(id + '.'));
      if (this.sel === id) this.sel = null;
      if (!silent) this.changed('🔧 Parça söküldü.');
    }
    select(id) {
      this.sel = id;
      const p = this.hw.parts.find((x) => x.id === id);
      if (this.asm) this.asm.highlight = p ? groupKey(p) : null;
      this.render();
    }
    flash(type) {
      const el = document.querySelector(`[data-tray="${type}"]`);
      if (el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
    }

    stepState() {
      const steps = RR.buildSteps(this.o.carType());
      const done = steps.map((s) => s.ok(this.hw.parts));
      return { steps, done, n: done.filter(Boolean).length, next: done.indexOf(false) };
    }

    render() {
      const hw = this.hw;
      const hasChassis = hw.parts.some((p) => p.type === 'chassis');
      const T = RR.CAR_TYPES && RR.CAR_TYPES[this.o.carType()];
      const need = new Set(['chassis', 'motor', 'battery', 'switch', 'l298n', 'uno', ...(T ? T.parts || [T.sensor] : [])]);
      this.el('Tray').innerHTML = RR.TRAY.map(([title, types]) => `<div class="section-title">${title}</div><div class="tray-grid">${types.map((t) => {
        const c = HW.CATALOG[t];
        const inst = hw.parts.filter((p) => p.type === t);
        const locked = t !== 'chassis' && !hasChassis;
        const state = inst.length ? `<span class="tray-on">✔ takılı${inst.length > 1 ? ' ×' + inst.length : ''}</span>` : locked ? '<span class="tray-lock">🔒 önce şasi</span>' : '<span class="tray-add">+ Tak</span>';
        return `<button class="tray-card ${inst.length ? 'on' : ''} ${locked ? 'locked' : ''}" data-tray="${t}" title="${c.desc}">${need.has(t) && !inst.length ? '<i class="tray-need">gerekli</i>' : ''}${RR.artSvg(t, c.props)}<b>${c.short}</b>${state}</button>`;
      }).join('')}</div>`).join('');
      this.el('Tray').querySelectorAll('[data-tray]').forEach((b) => (b.onclick = () => {
        const t = b.dataset.tray;
        const inst = hw.parts.filter((p) => p.type === t);
        if (inst.length && (t !== 'motor' || inst.length >= 2) && !['led', 'buzzer', 'rgb', 'servo'].includes(t)) this.select(inst[0].id);
        else this.install(t);
      }));
      const st = this.stepState();
      this.el('Progress').style.width = `${(st.n / st.steps.length) * 100}%`;
      this.el('ProgressText').textContent = `${st.n}/${st.steps.length} parça adımı`;
      this.el('Hint').textContent = st.next >= 0 ? (hw.parts.length ? '❓ Takılı kaldıysan Yardım\'a bas' : '🧰 Soldaki tepsiden ilk parçayı seç') : '🎉 Montaj tamam! Sıradaki aşama: ③ Kablola';
      this.el('Installed').innerHTML = hw.parts.length ? hw.parts.map((p) => `<button class="inst-chip ${p.id === this.sel ? 'on' : ''}" data-sel="${p.id}">${HW.CATALOG[p.type].short}</button>`).join('') : '<span class="muted" style="font-size:12px">Araba boş — sıfırdan kuruyorsun.</span>';
      this.el('Installed').querySelectorAll('[data-sel]').forEach((b) => (b.onclick = () => this.select(b.dataset.sel)));
      const sp = hw.parts.find((p) => p.id === this.sel);
      const info = this.el('Info');
      if (sp) {
        const c = HW.CATALOG[sp.type];
        const wires = hw.wires.filter((w) => w.a.startsWith(sp.id + '.') || w.b.startsWith(sp.id + '.'));
        info.hidden = false;
        info.innerHTML = `<div class="b-info-art">${RR.artSvg(sp.type, sp.props)}</div><div><h4>${c.name}</h4><p class="muted">${c.desc}</p>
          <div class="b-pins">${c.pins.map((pn) => { const pid = `${sp.id}.${pn.n}`; const w = wires.find((x) => x.a === pid || x.b === pid); return `<span class="${w ? 'on' : ''}" title="${w ? (w.a === pid ? w.b : w.a) : 'bağlı değil'}">${pn.n}</span>`; }).join('') || '<span>pin yok (mekanik)</span>'}</div>
          <div class="b-info-foot"><span class="muted">${wires.length} kablo · ~${c.price}₺</span><button class="mini-btn" data-rm>🔧 Sök</button><button class="mini-btn" data-close>✕</button></div></div>`;
        info.querySelector('[data-rm]').onclick = () => this.removePart(sp.id);
        info.querySelector('[data-close]').onclick = () => { this.sel = null; if (this.asm) this.asm.highlight = null; this.render(); };
      } else info.hidden = true;
    }

    helpHtml() {
      const st = this.stepState();
      return `<h4>🔩 Montaj adımları</h4><div class="mission-progress"><div style="width:${(st.n / st.steps.length) * 100}%"></div></div>
        ${st.steps.map((s, i) => `<div class="mission ${st.done[i] ? 'done' : ''} ${i === st.next ? 'next' : ''}"><span>${st.done[i] ? '✔' : i === st.next ? '👉' : '◯'}</span><div>${s.t}</div></div>`).join('')}
        <div class="tip">Gerçekte de böyle kurulur: önce gövde, sonra motorlar ve güç, en son elektronik kartlar ve sensörler. Fazladan LED, buzzer, servo da ekleyebilirsin.</div>`;
    }
    frame(dt) { this.asm && this.asm.render(dt); }
  };
})();
