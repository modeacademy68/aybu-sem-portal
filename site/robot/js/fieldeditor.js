/* RoboRace Academy — Saha Tasarımcısı: öğrenci alet seçip kendi test sahasını çizer, kaydeder, Garajda test eder. */
(function () {
  const RR = (window.RR = window.RR || {});
  const C = RR.CONST;
  const $ = (id) => document.getElementById(id);
  const S = RR.store;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ZONES = new Set(['stop', 'mud', 'pickup', 'drop']);
  const isObstacle = (i) => i.k !== 'target' && !ZONES.has(i.k);
  RR.DEFAULT_RULES = { laps: 3, limit: 240, hitPen: 2, offPen: 0, stopSec: 2, stopPen: 0, cargoPts: 0, dqHits: 0, dqOff: 0, note: '' };
  RR.fieldBg = {};
  // [anahtar, etiket, en az, en çok, ne zaman görünür]
  const RULE_FIELDS = [
    ['laps', '🏁 Tur sayısı', 1, 10, (d) => d.type === 'line'],
    ['limit', '⏱ Süre sınırı (sn)', 10, 1200, (d) => d.type !== 'obstacle'],
    ['hitPen', '⚠ Çarpma cezası (sn)', 0, 60, () => true],
    ['offPen', '〰 Çizgiden çıkma cezası (sn)', 0, 60, (d) => d.type === 'line'],
    ['stopSec', '🚏 Durakta bekleme (sn)', 0, 30, (d) => d.items.some((i) => i.k === 'stop')],
    ['stopPen', '🚏 Durakta durmama cezası (sn)', 0, 60, (d) => d.items.some((i) => i.k === 'stop')],
    ['cargoPts', '📦 Kargo başına puan', 0, 100, (d) => d.type === 'kargo'],
    ['dqHits', '⛔ Kaç çarpmada diskalifiye (0 = yok)', 0, 50, () => true],
    ['dqOff', '⛔ Kaç sn çizgi dışı diskalifiye (0 = yok)', 0, 60, (d) => d.type === 'line'],
  ];

  const OVAL = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [160 + Math.cos(a) * 118, 110 + Math.sin(a) * 72]; });

  const TOOLS = [
    { id: 'line', icon: '✏️', name: 'Çizgi çiz', art: 'ir3', hint: 'Pistin köşe noktalarına sırayla tıkla (en az 4). Çizgi otomatik kapanır ve yumuşar.' },
    { id: 'cone', icon: '🟧', name: 'Koni', art: null, hint: 'Tıkla: trafik konisi koy.' },
    { id: 'crate', icon: '📦', name: 'Kasa', art: null, hint: 'Tıkla: plastik kasa koy.' },
    { id: 'block', icon: '🪵', name: 'Ahşap blok', art: null, hint: 'Tıkla: blok koy. Seçip R ile döndür.' },
    { id: 'barrier', icon: '🚧', name: 'Bariyer', art: null, hint: 'Tıkla: bariyer koy. Seçip R ile döndür.' },
    { id: 'target', icon: '🎯', name: 'Hedef', art: null, hint: 'Komut sahası için numaralı hedefler (sırayla).' },
    { id: 'start', icon: '🟢', name: 'Başlangıç', art: null, hint: 'Tıkla ve sürükle: başlangıç yeri ve yönü (açık sahalar).' },
    { id: 'stop', icon: '🚏', name: 'Durak', art: null, hint: 'Çizginin üstüne tıkla: siyah durak çizgisi. Araba burada durmak zorunda.' },
    { id: 'mud', icon: '🟤', name: 'Çamur', art: null, hint: 'Tıkla: arabayı yavaşlatan alan. Seçip + / - ile boyutunu değiştir.' },
    { id: 'pickup', icon: '📥', name: 'Kargo al', art: null, hint: 'Tıkla: kargo alma alanı. Seçip + / - ile boyutunu değiştir.' },
    { id: 'drop', icon: '📤', name: 'Teslim', art: null, hint: 'Tıkla: kargo teslim alanı. Seçip + / - ile boyutunu değiştir.' },
    { id: 'move', icon: '✋', name: 'Taşı / seç', art: null, hint: 'Nokta, engel, hedef ya da başlangıcı sürükle. Seçiliyi R ile döndür, Delete ile sil.' },
    { id: 'erase', icon: '🧽', name: 'Silgi', art: null, hint: 'Silmek istediğin şeye tıkla.' },
  ];
  const TYPES = { line: '⬛ Çizgi izleme', obstacle: '🧱 Engel (çizgisiz)', command: '📱 Komut / hedef', kargo: '📦 Kargo taşıma' };

  /* kayıtlı sahaları RR.FIELDS'e ekle */
  RR.toField = (d) => {
    const zone = (i) => ({ kind: i.k, x: i.x, y: i.y, r: i.size || 20 });
    const base = { id: d.id, type: d.type, icon: '🛠', name: `${d.name} (öğrenci sahası)`, short: d.name, desc: `${TYPES[d.type]} · öğrenci tasarımı`, custom: true,
      w: d.w || C.ARENA_W, h: d.h || C.ARENA_H, rules: { ...RR.DEFAULT_RULES, ...d.rules }, bgId: d.hasBg && d.bg3d ? d.id : null,
      props: d.items.filter(isObstacle).map((i) => [i.k + 'free', i.x, i.y, i.r || 0]) };
    if (d.type === 'line') {
      const zones = d.items.filter((i) => i.k === 'mud').map(zone);
      const stops = d.items.filter((i) => i.k === 'stop');
      if (stops.length && d.points.length >= 4) {
        const c = RR.buildCourse({ points: d.points, single: true }).center;
        stops.forEach((s, n) => zones.push({ kind: 'stop', at: (c.nearestGlobal(s.x, s.y).i * c.ds) / c.L, n: n + 1 }));
      }
      return { ...base, single: true, points: d.points, zones };
    }
    return { ...base, open: true, points: OVAL, start: d.start || [30, 110, 0], zones: d.items.filter((i) => i.k === 'mud' || (d.type === 'kargo' && (i.k === 'pickup' || i.k === 'drop'))).map(zone), checkpoints: d.type === 'command' ? d.items.filter((i) => i.k === 'target').map((i) => [i.x, i.y]) : [], duration: d.type === 'obstacle' ? d.duration || 60 : undefined };
  };
  RR.loadCustomFields = () => {
    for (const k of Object.keys(RR.FIELDS)) if (RR.FIELDS[k].custom) delete RR.FIELDS[k];
    RR.fieldBg = {};
    for (const d of S.get('custom_fields', [])) {
      RR.FIELDS[d.id] = RR.toField(d);
      if (d.hasBg && d.bg3d) { const src = S.get('field_bg_' + d.id, null); if (src) { const img = new Image(); img.src = src; RR.fieldBg[d.id] = img; } }
    }
  };
  RR.loadCustomFields();

  RR.FieldEditor = class {
    constructor(app) { this.app = app; this.tool = 'line'; this.sel = null; }
    blank(type = 'line') { return { id: 'c_' + Date.now().toString(36), name: 'Benim saham', type, points: [], items: [], start: [30, 110, 0], duration: 60, w: C.ARENA_W, h: C.ARENA_H, rules: { ...RR.DEFAULT_RULES } }; }
    size() { return { W: this.d.w || C.ARENA_W, H: this.d.h || C.ARENA_H }; }

    build() {
      if (this.built) return;
      this.built = true;
      this.cv = $('fCanvas');
      this.g = this.cv.getContext('2d');
      new ResizeObserver(() => this.draw()).observe(this.cv.parentElement);
      $('fTools').innerHTML = TOOLS.map((t) => `<button class="tool ${t.id === this.tool ? 'on' : ''}" data-tool="${t.id}"><span>${t.icon}</span>${t.name}</button>`).join('');
      document.querySelectorAll('[data-tool]').forEach((b) => (b.onclick = () => this.setTool(b.dataset.tool)));
      $('fType').innerHTML = Object.entries(TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
      $('fType').onchange = () => { this.d.type = $('fType').value; this.afterChange(); };
      $('fBgFile').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) this.uploadBg(f); };
      $('fBgOp').oninput = () => { this.d.bgOp = +$('fBgOp').value; this.draw(); };
      $('fBg3d').onchange = () => { this.d.bg3d = $('fBg3d').checked; };
      $('fBgDel').onclick = () => { this.d.hasBg = false; this.d.bg3d = false; this.bgData = null; this.bgImg = null; this.showBg(); this.afterChange(); };
      $('fW').onchange = () => this.setSize(+$('fW').value, this.size().H);
      $('fH').onchange = () => this.setSize(this.size().W, +$('fH').value);
      $('fRace').onclick = () => { if (this.save()) { this.app.useCustomRoom(this.d.id); location.hash = '#/yaris'; } };
      $('fName').oninput = () => { this.d.name = $('fName').value.slice(0, 24) || 'Benim saham'; };
      $('fDur').oninput = () => { this.d.duration = Math.max(10, Math.min(240, +$('fDur').value || 60)); };
      $('fNew').onclick = () => { if (!this.d.points.length && !this.d.items.length || confirm('Yeni boş saha açılsın mı? Kaydedilmemiş değişiklikler kaybolur.')) this.load(this.blank()); };
      $('fOval').onclick = () => { const { W, H } = this.size(); this.d.points = OVAL.map((p) => [Math.round((p[0] * W) / C.ARENA_W), Math.round((p[1] * H) / C.ARENA_H)]); this.d.type = 'line'; this.afterChange(); };
      $('fClear').onclick = () => { if (confirm('Sahadaki her şey silinsin mi?')) { this.d.points = []; this.d.items = []; this.afterChange(); } };
      $('fSave').onclick = () => this.save();
      $('fTest').onclick = () => { if (this.save()) { const g = this.app.garage; S.set('g_field_' + this.d.type, this.d.id); S.set('g_type', this.d.type); g.type = null; g.pendingStage = 'test'; location.hash = '#/garaj'; } };
      const cv = this.cv;
      cv.addEventListener('pointerdown', (e) => this.down(e));
      cv.addEventListener('pointermove', (e) => this.move(e));
      window.addEventListener('pointerup', () => this.up());
      window.addEventListener('keydown', (e) => {
        if (this.app.view !== 'field' || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
        if ((e.key === 'r' || e.key === 'R') && this.sel && this.sel.kind === 'item') { this.d.items[this.sel.i].r = ((this.d.items[this.sel.i].r || 0) + Math.PI / 12) % (Math.PI * 2); this.afterChange(); }
        if ((e.key === '+' || e.key === '-' || e.key === '=') && this.sel && this.sel.kind === 'item' && this.d.items[this.sel.i].size) { const it = this.d.items[this.sel.i]; it.size = Math.max(10, Math.min(60, it.size + (e.key === '-' ? -2 : 2))); this.afterChange(); }
        if ((e.key === 'Delete' || e.key === 'Backspace') && this.sel) { e.preventDefault(); this.erase(this.sel); this.sel = null; this.afterChange(); }
      });
    }

    open(id) {
      this.build();
      const list = S.get('custom_fields', []);
      if (id === 'yeni') {
        const d = this.blank();
        if (RR.pendingFieldName) { d.name = RR.pendingFieldName.slice(0, 24); RR.pendingFieldName = null; }
        this.load(d);
        history.replaceState(null, '', '#/saha/' + d.id);
      } else if (id && (!this.d || this.d.id !== id)) {
        const f = list.find((x) => x.id === id);
        this.load(f ? JSON.parse(JSON.stringify(f)) : this.blank());
      } else if (!this.d) this.load(list.length ? JSON.parse(JSON.stringify(list[list.length - 1])) : this.blank());
      this.renderList();
      setTimeout(() => this.draw(), 30);
    }
    load(d) {
      d.w = d.w || C.ARENA_W; d.h = d.h || C.ARENA_H; d.rules = { ...RR.DEFAULT_RULES, ...d.rules };
      this.d = d; this.sel = null; this.ruleSig = null;
      $('fName').value = d.name; $('fType').value = d.type; $('fDur').value = d.duration || 60;
      $('fW').value = d.w; $('fH').value = d.h;
      this.bgData = d.hasBg ? S.get('field_bg_' + d.id, null) : null;
      this.bgImg = null;
      if (this.bgData) this.setBgImage(this.bgData);
      this.showBg();
      this.afterChange();
    }
    /* ---------- Saha görseli ---------- */
    showBg() {
      const has = !!this.d.hasBg;
      $('fBgCtl').hidden = !has;
      $('fBgOp').value = this.d.bgOp || 60;
      $('fBg3d').checked = !!this.d.bg3d;
    }
    setBgImage(src) {
      const img = new Image();
      img.onload = () => { if (this.bgData === src) { this.bgImg = img; this.draw(); } };
      img.src = src;
    }
    uploadBg(file) {
      if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { RR.toast('Yalnızca PNG, JPG veya WEBP resim yüklenebilir.', 'err'); return; }
      if (file.size > 15e6) { RR.toast('Resim çok büyük (en fazla 15 MB).', 'err'); return; }
      const url = URL.createObjectURL(file), img = new Image();
      img.onerror = () => { URL.revokeObjectURL(url); RR.toast('Bu resim açılamadı.', 'err'); };
      img.onload = () => {
        URL.revokeObjectURL(url);
        // küçült + yeniden kodla: kayıt alanı sınırlı, dosyanın kendisi saklanmaz
        const k = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight));
        const cv = document.createElement('canvas');
        cv.width = Math.max(1, Math.round(img.naturalWidth * k)); cv.height = Math.max(1, Math.round(img.naturalHeight * k));
        const g = cv.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
        g.drawImage(img, 0, 0, cv.width, cv.height);
        let q = 0.72, data = cv.toDataURL('image/jpeg', q);
        while (data.length > 260000 && q > 0.3) { q -= 0.1; data = cv.toDataURL('image/jpeg', q); }
        const d = this.d;
        this.bgData = data;
        this.setBgImage(data);
        d.hasBg = true; d.bgOp = d.bgOp || 60;
        if (!d.points.length && !d.items.length) {
          d.h = Math.max(100, Math.min(500, Math.round(((d.w * cv.height) / cv.width) / 10) * 10));
          $('fH').value = d.h;
          RR.toast(`Boy resme göre ${d.h} cm yapıldı. Gerçek ölçüyü yaz, sonra çizgiyi resmin üstünden çiz.`, 'ok');
        } else RR.toast('Görsel eklendi. Sahaya tam oturacak şekilde gerilir.', 'ok');
        this.showBg();
        this.afterChange();
      };
      img.src = url;
    }
    setSize(w, h) {
      const d = this.d, old = this.size();
      w = Math.max(120, Math.min(600, Math.round(w / 10) * 10 || old.W));
      h = Math.max(100, Math.min(500, Math.round(h / 10) * 10 || old.H));
      const kx = w / old.W, ky = h / old.H, sc = (p) => [Math.round(p[0] * kx), Math.round(p[1] * ky)];
      d.points = d.points.map(sc);
      d.items.forEach((i) => { [i.x, i.y] = sc([i.x, i.y]); });
      if (d.start) [d.start[0], d.start[1]] = sc(d.start);
      d.w = w; d.h = h;
      $('fW').value = w; $('fH').value = h;
      this.afterChange();
    }
    renderRules() {
      const d = this.d, list = RULE_FIELDS.filter((f) => f[4](d)), sig = d.id + list.map((f) => f[0]).join();
      if (sig === this.ruleSig) return;
      this.ruleSig = sig;
      $('fRules').innerHTML = list.map(([k, t, a, b]) => `<label>${t}<input type="number" min="${a}" max="${b}" data-rule="${k}" value="${d.rules[k]}"/></label>`).join('')
        + `<label>📝 Diğer kurallar (yalnızca yazı)<textarea id="fNote" maxlength="300" rows="3"></textarea></label>`;
      $('fNote').value = d.rules.note || '';
      $('fNote').oninput = () => { d.rules.note = $('fNote').value.slice(0, 300); };
      list.forEach(([k, , a, b]) => {
        const el = $('fRules').querySelector(`[data-rule="${k}"]`);
        el.onchange = () => { d.rules[k] = Math.max(a, Math.min(b, Math.round(+el.value) || 0)); el.value = d.rules[k]; };
      });
    }

    setTool(t) {
      this.tool = t;
      document.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
      $('fHint').textContent = TOOLS.find((x) => x.id === t).hint;
    }

    /* koordinatlar */
    layout() {
      const r = this.cv.parentElement.getBoundingClientRect(), { W, H } = this.size();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      this.cv.width = r.width * dpr; this.cv.height = r.height * dpr;
      const s = Math.min((r.width - 40) / W, (r.height - 40) / H);
      this.view = { s, ox: (r.width - W * s) / 2, oy: (r.height - H * s) / 2, dpr };
    }
    toArena(e) { const r = this.cv.getBoundingClientRect(), v = this.view; return [(e.clientX - r.left - v.ox) / v.s, (e.clientY - r.top - v.oy) / v.s]; }
    clampPt(p) { const { W, H } = this.size(); return [Math.round(Math.max(18, Math.min(W - 18, p[0]))), Math.round(Math.max(18, Math.min(H - 18, p[1])))]; }

    hit(p) {
      const d = this.d, near = (x, y, r) => Math.hypot(x - p[0], y - p[1]) < r;
      if (d.start && near(d.start[0], d.start[1], 12) && d.type !== 'line') return { kind: 'start' };
      for (let i = d.items.length - 1; i >= 0; i--) if (near(d.items[i].x, d.items[i].y, d.items[i].k === 'barrier' ? 15 : d.items[i].size || 10)) return { kind: 'item', i };
      for (let i = 0; i < d.points.length; i++) if (near(d.points[i][0], d.points[i][1], 8)) return { kind: 'point', i };
      return null;
    }
    erase(h) {
      if (!h) return;
      if (h.kind === 'item') this.d.items.splice(h.i, 1);
      else if (h.kind === 'point') this.d.points.splice(h.i, 1);
    }
    down(e) {
      const p = this.toArena(e);
      const { W, H } = this.size();
      if (p[0] < 0 || p[1] < 0 || p[0] > W || p[1] > H) return;
      const t = this.tool, d = this.d;
      const q = this.clampPt(p);
      if (t === 'line') { d.points.push(q); if (d.type !== 'line') d.type = 'line'; }
      else if (['cone', 'crate', 'block', 'barrier', 'target'].includes(t)) {
        d.items.push({ k: t, x: q[0], y: q[1], r: 0 });
        if (t === 'target' && d.type === 'line') d.type = 'command';
        this.sel = { kind: 'item', i: d.items.length - 1 };
      } else if (ZONES.has(t)) {
        d.items.push(t === 'stop' ? { k: t, x: q[0], y: q[1], r: 0 } : { k: t, x: q[0], y: q[1], r: 0, size: t === 'mud' ? 24 : 20 });
        if ((t === 'pickup' || t === 'drop') && d.type === 'line') d.type = 'kargo';
        this.sel = { kind: 'item', i: d.items.length - 1 };
      } else if (t === 'start') { d.start = [q[0], q[1], d.start ? d.start[2] : 0]; this.drag = { kind: 'startdir' }; if (d.type === 'line') d.type = 'obstacle'; }
      else if (t === 'erase') { this.erase(this.hit(p)); }
      else if (t === 'move') { this.sel = this.hit(p); if (this.sel) this.drag = this.sel; }
      this.afterChange();
    }
    move(e) {
      const p = this.toArena(e);
      this.hover = p;
      if (!this.drag) { if (this.tool === 'line') this.draw(); return; }
      const d = this.d, q = this.clampPt(p);
      if (this.drag.kind === 'startdir') { d.start[2] = Math.atan2(p[1] - d.start[1], p[0] - d.start[0]); }
      else if (this.drag.kind === 'point') d.points[this.drag.i] = q;
      else if (this.drag.kind === 'item') Object.assign(d.items[this.drag.i], { x: q[0], y: q[1] });
      else if (this.drag.kind === 'start') { d.start[0] = q[0]; d.start[1] = q[1]; }
      this.draw();
    }
    up() { if (this.drag) { this.drag = null; this.afterChange(); } }

    afterChange() {
      $('fType').value = this.d.type;
      $('fDurWrap').hidden = this.d.type !== 'obstacle';
      this.renderRules();
      this.validate();
      this.draw();
    }
    validate() {
      const d = this.d, msg = [];
      const targets = d.items.filter((i) => i.k === 'target').length;
      if (d.type === 'line' && d.points.length < 4) msg.push(['err', `Çizgi pisti için en az 4 nokta gerekli (şu an ${d.points.length}). "✏️ Çizgi çiz" aleti ile tıkla.`]);
      if (d.type === 'line' && d.points.length >= 4) {
        try {
          const course = RR.buildCourse({ points: d.points, single: true });
          const L = course.center.L;
          msg.push(['ok', `Çizgi uzunluğu ${(L / 100).toFixed(1)} m (${d.rules.laps} tur = ${((L * d.rules.laps) / 100).toFixed(1)} m).`]);
          let tight = 0;
          for (let i = 0; i < course.center.n; i += 4) { let a = course.center.tangent((i + 6) % course.center.n) - course.center.tangent(i); while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; if (Math.abs(a) > 0.9) tight++; }
          if (tight) msg.push(['warn', 'Çok keskin virajlar var — araba çizgiyi kaybedebilir (zorluk ↑).']);
          const close = d.items.filter((it) => isObstacle(it) && course.center.pts.some((p) => Math.hypot(p[0] - it.x, p[1] - it.y) < (it.k === 'barrier' ? 26 : 18))).length;
          if (close) msg.push(['warn', `${close} engel çizgiye çok yakın — araba geçerken çarpabilir (bilerek zorlaştırıyorsan sorun yok).`]);
        } catch (e) { msg.push(['err', 'Çizgi oluşturulamadı.']); }
      }
      if (d.type === 'command' && !targets) msg.push(['err', 'Komut sahası için en az 1 🎯 hedef koy.']);
      if (d.type === 'kargo' && !(d.items.some((i) => i.k === 'pickup') && d.items.some((i) => i.k === 'drop'))) msg.push(['err', 'Kargo sahası için 📥 Kargo al ve 📤 Teslim alanı koy.']);
      if (d.type !== 'line' && d.items.some((i) => i.k === 'stop')) msg.push(['warn', 'Durak yalnızca çizgi sahasında çalışır.']);
      if (d.type !== 'kargo' && d.items.some((i) => i.k === 'pickup' || i.k === 'drop')) msg.push(['warn', 'Kargo alanları yalnızca kargo sahasında çalışır.']);
      if (d.hasBg) msg.push(['info', 'Görsel sadece çizim için şablondur. Araba senin çizdiğin çizgiyi izler.']);
      if (d.type !== 'line' && d.points.length) msg.push(['warn', 'Bu saha türünde çizgi kullanılmaz (gizlenir). Çizgi pisti için türü "Çizgi izleme" yap.']);
      if (d.type === 'line' && targets) msg.push(['warn', 'Hedefler yalnızca komut sahasında sayılır.']);
      const obs = d.items.filter(isObstacle).length;
      $('fRace').disabled = d.type !== 'line';
      msg.push(['info', `${obs} engel · ${targets} hedef · tür: ${TYPES[d.type]}`]);
      this.valid = !msg.some((m) => m[0] === 'err');
      $('fCheck').innerHTML = msg.map(([lv, t]) => `<div class="issue ${lv}"><span>${{ err: '✖', warn: '⚠', ok: '✔', info: 'ℹ' }[lv]}</span>${t}</div>`).join('');
      $('fTest').disabled = !this.valid;
    }

    save() {
      if (!this.valid) { RR.toast('Saha henüz hazır değil — kontrol listesine bak.', 'err'); return false; }
      const list = S.get('custom_fields', []);
      const i = list.findIndex((x) => x.id === this.d.id);
      this.d.updated = Date.now();
      const bgKey = 'field_bg_' + this.d.id;
      if (this.d.hasBg && this.bgData) {
        if (S.get(bgKey, null) !== this.bgData) S.set(bgKey, this.bgData);
        if (S.get(bgKey, null) !== this.bgData) { this.d.hasBg = false; this.d.bg3d = false; this.showBg(); RR.toast('Tarayıcı hafızası dolu: görsel kaydedilemedi, saha görselsiz kaydedildi.', 'err'); }
      } else S.del(bgKey);
      const copy = JSON.parse(JSON.stringify(this.d));
      if (i >= 0) list[i] = copy; else list.push(copy);
      list.slice(0, -20).forEach((x) => S.del('field_bg_' + x.id));
      S.set('custom_fields', list.slice(-20));
      RR.loadCustomFields();
      this.renderList();
      RR.toast(`💾 "${this.d.name}" kaydedildi — Garajda saha olarak seçilebilir.`, 'ok');
      return true;
    }
    renderList() {
      const list = S.get('custom_fields', []);
      $('fList').innerHTML = list.length ? list.map((d) => `<div class="f-item ${this.d && d.id === this.d.id ? 'on' : ''}"><button data-fload="${d.id}">🛠 ${esc(d.name)}<small>${TYPES[d.type]}</small></button><button class="mini-btn" data-fdel="${d.id}" title="Sil">🗑</button></div>`).join('') : '<div class="empty">Henüz kayıtlı saha yok.</div>';
      document.querySelectorAll('[data-fload]').forEach((b) => (b.onclick = () => this.load(JSON.parse(JSON.stringify(list.find((x) => x.id === b.dataset.fload))))));
      document.querySelectorAll('[data-fdel]').forEach((b) => (b.onclick = () => {
        if (!confirm('Bu saha silinsin mi?')) return;
        S.set('custom_fields', list.filter((x) => x.id !== b.dataset.fdel));
        S.del('field_bg_' + b.dataset.fdel);
        RR.loadCustomFields();
        this.renderList();
      }));
    }

    draw() {
      if (!this.cv || !this.d || !this.cv.parentElement.offsetParent) return;
      this.layout();
      const g = this.g, v = this.view, d = this.d, s = v.s, { W, H } = this.size();
      g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
      g.clearRect(0, 0, this.cv.width, this.cv.height);
      g.save();
      g.translate(v.ox, v.oy);
      // zemin
      g.fillStyle = '#a7aeb8'; g.fillRect(0, 0, W * s, H * s);
      if (d.hasBg && this.bgImg) { g.globalAlpha = (d.bgOp || 60) / 100; g.drawImage(this.bgImg, 0, 0, W * s, H * s); g.globalAlpha = 1; }
      for (let x = 0; x <= W; x += 10) { g.strokeStyle = x % 50 ? 'rgba(60,72,90,.22)' : 'rgba(45,55,72,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x * s, 0); g.lineTo(x * s, H * s); g.stroke(); }
      for (let y = 0; y <= H; y += 10) { g.strokeStyle = y % 50 ? 'rgba(60,72,90,.22)' : 'rgba(45,55,72,.5)'; g.beginPath(); g.moveTo(0, y * s); g.lineTo(W * s, y * s); g.stroke(); }
      g.strokeStyle = '#22d3ee'; g.lineWidth = 3; g.strokeRect(0, 0, W * s, H * s);
      // çizgi
      const lineOn = d.type === 'line';
      if (d.points.length >= 3) {
        const course = RR.buildCourse({ points: d.points, single: true });
        g.lineJoin = 'round';
        g.beginPath(); course.center.pts.forEach((p, i) => (i ? g.lineTo(p[0] * s, p[1] * s) : g.moveTo(p[0] * s, p[1] * s))); g.closePath();
        g.strokeStyle = lineOn ? 'rgba(14,165,233,.25)' : 'rgba(15,23,42,.15)'; g.lineWidth = 12 * s; g.stroke();
        g.strokeStyle = lineOn ? '#0d0d0f' : 'rgba(15,23,42,.35)'; g.lineWidth = C.LINE_HALF * 2 * s; g.setLineDash(lineOn ? [] : [6, 6]); g.stroke(); g.setLineDash([]);
        if (lineOn) { const st = course.center.at(0); g.fillStyle = '#22c55e'; g.beginPath(); g.arc(st.x * s, st.y * s, 5, 0, Math.PI * 2); g.fill(); g.fillStyle = '#14532d'; g.font = `bold ${Math.max(10, 4 * s)}px Space Grotesk`; g.fillText('START', st.x * s + 8, st.y * s - 6); }
      } else if (d.points.length) {
        g.strokeStyle = '#0d0d0f'; g.lineWidth = C.LINE_HALF * 2 * s;
        g.beginPath(); d.points.forEach((p, i) => (i ? g.lineTo(p[0] * s, p[1] * s) : g.moveTo(p[0] * s, p[1] * s))); g.stroke();
      }
      if (this.tool === 'line' && this.hover && d.points.length) {
        const last = d.points[d.points.length - 1];
        g.strokeStyle = 'rgba(14,165,233,.8)'; g.setLineDash([5, 5]); g.lineWidth = 2;
        g.beginPath(); g.moveTo(last[0] * s, last[1] * s); g.lineTo(this.hover[0] * s, this.hover[1] * s); g.stroke(); g.setLineDash([]);
      }
      d.points.forEach((p, i) => {
        const sel = this.sel && this.sel.kind === 'point' && this.sel.i === i;
        g.fillStyle = sel ? '#22d3ee' : '#f8fafc'; g.strokeStyle = '#0369a1'; g.lineWidth = 2;
        g.beginPath(); g.arc(p[0] * s, p[1] * s, 6, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = '#0f172a'; g.font = 'bold 9px Space Grotesk'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), p[0] * s, p[1] * s);
      });
      // nesneler
      let tn = 0;
      d.items.forEach((it, i) => {
        const sel = this.sel && this.sel.kind === 'item' && this.sel.i === i;
        g.save(); g.translate(it.x * s, it.y * s); g.rotate(it.r || 0);
        const box = (w, h, fill, stroke) => { g.fillStyle = fill; g.strokeStyle = stroke; g.lineWidth = 2; g.fillRect(-w * s / 2, -h * s / 2, w * s, h * s); g.strokeRect(-w * s / 2, -h * s / 2, w * s, h * s); };
        if (it.k === 'cone') { g.fillStyle = '#f97316'; g.beginPath(); g.arc(0, 0, 4 * s, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 1.6 * s, 0, Math.PI * 2); g.fill(); }
        else if (it.k === 'crate') box(12, 12, '#eab308', '#713f12');
        else if (it.k === 'block') box(16, 8, '#b07b46', '#5c3a1b');
        else if (it.k === 'barrier') { box(30, 4, '#f8fafc', '#991b1b'); g.fillStyle = '#dc2626'; for (let x = -15; x < 15; x += 6) g.fillRect(x * s, -2 * s, 3 * s, 4 * s); }
        else if (it.k === 'mud') { g.fillStyle = 'rgba(120,72,30,.7)'; g.beginPath(); g.arc(0, 0, it.size * s, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fde68a'; g.font = 'bold 11px Space Grotesk'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ÇAMUR', 0, 0); }
        else if (it.k === 'pickup' || it.k === 'drop') { const c = it.k === 'pickup' ? '234,179,8' : '34,197,94'; g.fillStyle = `rgba(${c},.35)`; g.strokeStyle = `rgb(${c})`; g.lineWidth = 2; g.fillRect(-it.size * s, -it.size * s, 2 * it.size * s, 2 * it.size * s); g.strokeRect(-it.size * s, -it.size * s, 2 * it.size * s, 2 * it.size * s); g.fillStyle = '#0f172a'; g.font = 'bold 11px Space Grotesk'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(it.k === 'pickup' ? 'KARGO AL' : 'TESLİM', 0, 0); }
        else if (it.k === 'stop') { g.restore(); g.save(); let px = it.x, py = it.y, th = 0; if (d.points.length >= 4) { const c = RR.buildCourse({ points: d.points, single: true }).center, n = c.nearestGlobal(it.x, it.y).i; px = c.pts[n][0]; py = c.pts[n][1]; th = c.tangent(n); } g.translate(px * s, py * s); g.rotate(th); g.fillStyle = '#0b0f19'; g.fillRect(-1.6 * s, -9 * s, 3.2 * s, 18 * s); g.fillStyle = 'rgba(37,99,235,.95)'; g.font = 'bold 11px Space Grotesk'; g.textAlign = 'center'; g.fillText('DURAK', 0, -12 * s); }
        else if (it.k === 'target') { tn++; g.strokeStyle = '#0891b2'; g.lineWidth = 3; g.setLineDash([4, 3]); g.beginPath(); g.arc(0, 0, 14 * s, 0, Math.PI * 2); g.stroke(); g.setLineDash([]); g.fillStyle = '#0891b2'; g.font = `bold ${Math.max(12, 7 * s)}px Space Grotesk`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(tn), 0, 0); }
        if (sel) { g.strokeStyle = '#22d3ee'; g.lineWidth = 2; g.setLineDash([3, 3]); g.strokeRect(-17 * s, -9 * s, 34 * s, 18 * s); g.setLineDash([]); }
        g.restore();
      });
      if (d.type !== 'line' && d.start) {
        const [x, y, th] = d.start;
        g.save(); g.translate(x * s, y * s); g.rotate(th);
        g.fillStyle = 'rgba(34,197,94,.45)'; g.fillRect(-12 * s, -12 * s, 24 * s, 24 * s);
        g.fillStyle = '#14532d'; g.beginPath(); g.moveTo(14 * s, 0); g.lineTo(2 * s, -6 * s); g.lineTo(2 * s, 6 * s); g.fill();
        g.restore();
        g.fillStyle = '#14532d'; g.font = 'bold 10px Space Grotesk'; g.textAlign = 'center'; g.fillText('START', x * s, (y + 17) * s);
      }
      g.restore();
    }
  };
})();
