/* RoboRace Academy — uygulama: ana sayfa, yönlendirme, yarış odaları (pist başına ≤2 araç), devre/montaj, rapor. */
(function () {
  const RR = (window.RR = window.RR || {});
  const C = RR.CONST;
  const HW = RR.HW;
  const $ = (id) => document.getElementById(id);
  const S = RR.store;
  const RACE_LIMIT = 240;
  const DEFAULT_CODE_A = `// Takım A — başlangıç programı
void setup() {
  Serial.begin(9600);
  Serial.println("Takim A hazir!");
}

void loop() {
  if (cizgiOrta()) {
    motorlar(140, 140);
  } else if (cizgiSol()) {
    motorlar(0, 150);
  } else {
    motorlar(150, 0);
  }
}
`;

  const app = (RR.app = {
    races: {},
    roomId: 'oda1',
    selected: null,
    speedMul: 1,
    view: null,

    get race() { return this.races[this.roomId]; },
    carOfTeam(id) {
      for (const race of Object.values(this.races)) { const car = race.world.cars.find((c) => c.team.id === id); if (car) return { car, race }; }
      return null;
    },
    get userCar() { const f = this.carOfTeam('A'); return f && f.car; },

    init() {
      if (!window.THREE || !window.Blockly) {
        document.body.innerHTML = '<div style="padding:40px;font-family:sans-serif;color:#fff">3D ve blok kütüphaneleri yüklenemedi. İnternet bağlantını kontrol edip sayfayı yenile.</div>';
        return;
      }
      this.prep = new RR.RacePrep(this);
      this.hwA = S.get(this.prep.key('hw'), null) || HW.carStandard();
      if (!this.hwA.chassisMigrated) { if (this.hwA.parts.length && !this.hwA.parts.some((p) => p.type === 'chassis')) this.hwA.parts.unshift({ id: 'chassis', type: 'chassis', x: 60, y: 560, props: {} }); this.hwA.chassisMigrated = true; }
      this.profileA = HW.analyze(this.hwA, 'car');
      this.botHw = HW.carStandard();
      this.botProfile = HW.analyze(this.botHw, 'car');
      this.slots = Object.assign({ oda1: ['A', null], oda2: [null, null], oda3: [null, null] }, S.get('slots', {}));
      // eski kayıtlarda kalan sahte takımları pistten çıkar
      for (const k in this.slots) this.slots[k] = (this.slots[k] || [null, null]).map((t) => (t && RR.TEAMS.some((x) => x.id === t) ? t : null));
      const ozel = this.customRoom();
      if (ozel) { RR.ROOMS.ozel = ozel; this.slots.ozel = this.slots.ozel || [null, null]; } else delete this.slots.ozel;
      this.roomId = S.get('room', 'oda1');
      if (!RR.ROOMS[this.roomId]) this.roomId = 'oda1';

      this.renderer = new RR.Renderer3D($('scene'), $('labels'));
      this.radarHud = new RR.RadarHUD($('viewport'));
      this.editor = new RR.CodeEditor({
        textarea: $('code'), hl: $('hl'), gutter: $('gutter'),
        onInput: () => { this.setSync(false); this.saveCode(); this.updateLineCount(); },
      });
      this.editor.set(S.get(this.prep.key('code'), '') || DEFAULT_CODE_A);
      this.teamPanel = new RR.TeamPanel(this);
      this.telemetry = new RR.Telemetry();
      this.serial = new RR.SerialMonitor();
      this.lab = new RR.Lab();
      this.dash = new RR.Dashboard(this);
      this.feed = [];
      const st = S.get('settings', {});
      if (st.laps) C.LAPS = st.laps;
      if (st.penalty != null) C.PENALTY = st.penalty;
      this.raceLimit = st.limit || RACE_LIMIT;
      this.garage = new RR.Garage(this);
      this.fieldEditor = new RR.FieldEditor(this);

      for (const id of Object.keys(RR.ROOMS)) this.buildRace(id);
      const sel = $('roomSelect');
      for (const r of Object.values(RR.ROOMS)) sel.add(new Option(r.name, r.id));
      sel.onchange = () => this.viewRoom(sel.value);

      this.bindUi();
      this.initCodeToggles();
      this.prep.showTeamName();
      this.renderHome();
      window.addEventListener('hashchange', () => this.route());
      this.route();
      let last = performance.now();
      const frame = (now) => {
        const raw = (now - last) / 1000;
        const dt = Math.min(0.05, raw);
        last = now;
        this.rawDt = Math.min(0.5, raw);
        try { this.frame(dt); } catch (e) { console.error(e); }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    },

    /* Yarış sayfasında kod paneli yalnızca istenince açılır */
    initCodeToggles() {
      document.querySelectorAll('#raceView .panel.left').forEach((p) => {
        const key = 'codeOpen_raceView';
        const btn = document.createElement('button');
        btn.className = 'mini-btn';
        const set = (open) => { if (open) this.setLeft('code'); p.classList.toggle('code-hidden', !open); btn.textContent = open ? '⌨️ Kodu gizle' : '⌨️ Kodu göster'; S.set(key, open); };
        btn.onclick = () => set(p.classList.contains('code-hidden'));
        p.querySelector('.editor-head .head-actions').prepend(btn);
        p._showCode = () => set(true);
        const saved = S.get(key, false);
        p.classList.toggle('code-hidden', !saved);
        btn.textContent = saved ? '⌨️ Kodu gizle' : '⌨️ Kodu göster';
      });
      $('backToPrep').onclick = () => this.setLeft('prep');
      $('closeLeft').onclick = () => this.setLeft('closed');
      $('openPrep').onclick = () => this.setLeft(this.leftMode === 'closed' ? 'prep' : 'closed');
      this.setLeft('closed');
      RR.showCode = (viewId) => { const p = document.querySelector('#' + viewId + ' .panel.left'); if (p && p._showCode) p._showCode(); };
    },

    /* Kullanıcının çizdiği çizgi sahası "Oda 4" olur (tek şerit: tek araba) */
    customRoom() {
      const list = S.get('custom_fields', []).filter((f) => f.type === 'line' && f.points.length >= 4);
      let id = S.get('custom_room', null);
      if (!list.some((f) => f.id === id)) id = list.length ? list[list.length - 1].id : null;
      const f = id && RR.FIELDS[id];
      return f ? { ...f, id: 'ozel', name: `Oda 4 · ${f.short}`, desc: 'Kendi çizdiğin saha. Tek şerit olduğu için süreye karşı tek araba yarışır.', boardKey: id } : null;
    },
    syncCustomRoom() {
      const next = this.customRoom(), cur = RR.ROOMS.ozel, sel = $('roomSelect');
      let opt = [...sel.options].find((o) => o.value === 'ozel');
      if (!next) {
        if (!cur) return;
        const hadCar = (this.slots.ozel || []).includes('A');
        delete RR.ROOMS.ozel; delete this.races.ozel; delete this.slots.ozel;
        if (opt) opt.remove();
        if (this.roomId === 'ozel') this.viewRoom('oda1');
        if (hadCar) this.assign('oda1', this.slots.oda1[0] == null ? 0 : this.slots.oda1[1] == null ? 1 : 0, 'A');
        return;
      }
      if (cur && JSON.stringify(cur) === JSON.stringify(next)) return;
      const race = this.races.ozel;
      if (race && (race.state === 'running' || race.state === 'countdown')) return;
      RR.ROOMS.ozel = next;
      this.slots.ozel = this.slots.ozel || [null, null];
      this.buildRace('ozel');
      if (!opt) { opt = new Option(next.name, 'ozel'); sel.add(opt); }
      opt.text = next.name;
      if (this.roomId === 'ozel') this.attachRenderer();
    },
    useCustomRoom(fieldId) {
      S.set('custom_room', fieldId);
      this.syncCustomRoom();
      if (this.view === 'race') this.prep.pickRoom('ozel');
      else this.wantCustom = true; // takım paneli yarış sayfası açılınca kurulur
    },

    /* Sol panel: 'closed'  = kapalı (varsayılan), 'prep' = yarış hazırlığı, 'code' = bloklar ve kod */
    setLeft(mode) {
      this.leftMode = mode;
      $('layout').classList.toggle('no-left', mode === 'closed');
      document.querySelector('#raceView .panel.left').classList.toggle('prep-mode', mode !== 'code');
      $('openPrep').classList.toggle('on', mode !== 'closed');
      if (mode === 'prep') { this.prep.sec = null; this.prep.render(); }
      setTimeout(() => { if (this.ws && mode === 'code') Blockly.svgResize(this.ws); this.renderer.resize(); }, 30);
    },
    programSource() {
      const p = this.prep.carId && RR.Projects.get(this.prep.carId), T = p && RR.CAR_TYPES[p.sub];
      const mode = S.get(this.prep.key('mode'), 'blocks');
      return { mode, code: S.get(this.prep.key('code'), '') || (T && T.code) || '', blocks: S.get(this.prep.key('blocks'), null) || (T && T.blocks && T.blocks()) || RR.DEFAULT_BLOCKS.oda1 };
    },

    /* ---------- Yönlendirme ---------- */
    route() {
      const h = location.hash.replace(/^#\/?/, '');
      const [a, b, c] = h.split('/');
      if (a === 'yaris') this.showView('race');
      else if (a === 'garaj' || a === 'montaj') { this.showView('garage'); this.garage.open(a === 'montaj' ? 'build' : null, b || null); }
      else if (a === 'saha') { this.showView('field'); this.fieldEditor.open(b || null); }
      else if ((a === 'atolye' || a === 'lab') && RR.PROJECTS[b || 'robot']) { this.showView('lab'); const key = c || (b || 'robot'); if (this.lab.key !== key) this.lab.open(b || 'robot', key); }
      else if (a === 'teknofest') { this.showView('tf'); RR.renderTeknofest($('tfView')); }
      else if (a === 'yonetim') { this.showView('admin'); RR.renderAdmin($('adminView')); }
      else if (a === 'egitmen') { location.replace('#/yonetim'); return; }
      else if (a === 'yarismalar') { this.showView('comps'); RR.renderCompsPage($('compsView')); }
      else if (a === 'hesap' || a === 'projeler') { this.showView('account'); RR.renderAccount(); if (a === 'projeler') setTimeout(() => { const e = document.getElementById('projeler'); if (e) e.scrollIntoView({ behavior: 'smooth' }); }, 50); }
      else { this.showView('home'); this.renderHome(); }
      RR.beep(0);
    },
    showView(v) {
      this.view = v;
      for (const n of ['home', 'race', 'lab', 'garage', 'field', 'account', 'teacher', 'tf', 'admin', 'comps']) $(n + 'View').hidden = n !== v;
      document.querySelectorAll('[data-nav]').forEach((a) => a.classList.toggle('on', a.dataset.nav === v || (v === 'race' && a.dataset.nav === 'comps')));
      $('raceChips').hidden = v !== 'race' && v !== 'teacher';
      document.body.dataset.view = v;
      if (RR.mountGuide && RR.GUIDES[v === 'lab' ? 'lab' : v]) RR.mountGuide(v === 'lab' ? 'lab' : v);
      if (v === 'race') {
        if (!this.ws) this.initRaceBlocks();
        setTimeout(() => { Blockly.svgResize(this.ws); this.renderer.resize(); }, 20);
        this.syncCustomRoom();
        this.viewRoom(this.roomId, true);
        if (this.wantCustom) { this.wantCustom = false; this.prep.pickRoom('ozel'); }
        this.prep.refresh();
        this.prep.render();
      }
    },

    /* ---------- Ana sayfa ---------- */
    renderHome() {
      const u = RR.Account.current();
      const recent = RR.Projects.all().slice(0, 4);
      // giriş yapmamış ziyaretçi: tanıtım videosu · giriş yapan öğrenci: gerçek yarışma sonuçları
      if (u) RR.renderHomeResults && RR.renderHomeResults($('homeTV'));
      else RR.renderHomeVideo && RR.renderHomeVideo($('homeTV'));
      $('homeHello').innerHTML = u ? `Merhaba, ${u.name.replace(/</g, '&lt;')}!` : 'Çevrim içi atölye';
      $('homeRecent').innerHTML = recent.length
        ? `<div class="home-row-head"><h2>Kaldığın yerden devam et</h2><a href="#/projeler" class="mini-btn">Tüm projelerim</a></div><div class="proj-grid">${recent.map(RR.projectCard).join('')}</div>`
        : '';
      RR.bindProjectCards($('homeRecent'), () => this.renderHome());
      RR.renderMyTasks && RR.renderMyTasks();
      RR.renderTFBanner && RR.renderTFBanner($('homeTF'));
      const tile = (href, art, title, desc, color, btn) => `<a class="area-card" href="${href}" style="--ac:${color}"><div class="area-art">${art}</div><div class="area-body"><h3>${title}</h3><p>${desc}</p></div><span class="area-go">${btn}</span></a>`;
      const three = (a, b, c) => `<div class="race-art">${RR.artSvg(a)}${RR.artSvg(b)}${RR.artSvg(c)}</div>`;
      $('homeAreas').innerHTML =
        tile('#/garaj', three('chassis', 'motor', 'ir3'), 'Araba Yap', 'Bir araba seç, boş şasiden parça parça kur, kablola, programla ve test et.', '#22c55e', 'Garaja git') +
        tile('#/atolye/robot', three('uno', 'led', 'servo'), 'Atölye', 'Boş bir Arduino al, parçaları tek tek ekle ve kendi icadını yap.', '#f97316', 'Atölyeye git') +
        tile('#/saha/yeni', three('traffic', 'chassis', 'jumper'), 'Saha Tasarla', 'Kendi yarış pistini çiz; koni, kasa, bariyer ve hedef koy.', '#a855f7', 'Çizmeye başla') +
        tile('#/yarismalar', three('hcsr04', 'chassis', 'motor'), 'Yarışmalar', 'Öğretmeninin açtığı yarışmalara arabanı gönder, sonuçlarda sıranı gör.', '#22d3ee', 'Yarışmalara git');
      $('homeSteps').innerHTML = [['1', '➕', 'Proje oluştur', 'Ne yapacağını seç'], ['2', '🔩', 'Parçaları tak', 'Tek tek, gerçekteki gibi'], ['3', '🔌', 'Kabloları bağla', 'Pinleri istediğin yere'], ['4', '🧩', 'Programla', 'Bloklarla ya da kodla'], ['5', '▶', 'Test et', 'Çalışıyor mu, dene']]
        .map(([n, i, t, d]) => `<div class="hstep"><span class="hstep-n">${n}</span><span class="hstep-i">${i}</span><b>${t}</b><small>${d}</small></div>`).join('');
    },

    bindUi() {
      $('libBtn').onclick = () => RR.Library.open(null);
      document.querySelectorAll('[data-newproj]').forEach((b) => (b.onclick = (e) => { e.preventDefault(); RR.NewProject.open(); }));
      $('userChip').onclick = () => (location.hash = '#/hesap');
      RR.renderUserChip();
      $('helpBtn').onclick = () => $('helpDialog').showModal();
      $('helpGrid').innerHTML = RR.API_DOC.map(([c, d]) => (d ? `<code>${c}</code><span>${d}</span>` : `<b class="help-sep">${c}</b>`)).join('');
      $('startBtn').onclick = () => this.start(this.race);
      $('stopBtn').onclick = () => this.pause(this.race);
      $('resetBtn').onclick = () => this.reset(this.race);
      $('uploadBtn').onclick = () => this.upload(true);
      $('finishAgain').onclick = () => { $('finishCard').hidden = true; this.reset(this.race); this.start(this.race); };
      $('finishBoard').onclick = () => { $('finishCard').hidden = true; this.showTab('board'); };
      $('resetCodeBtn').onclick = () => { if (confirm('Örnek blok programı yüklensin mi? Mevcut kodun silinir.')) { this.setSync(true); this.loadBlocks(RR.DEFAULT_BLOCKS[this.roomId]); } };
      $('backToBlocks').onclick = () => { this.setSync(true); this.regenerate(); };
      $('clearSerial').onclick = () => { const c = this.selected; if (c) { c.serial = []; c.serialVer++; this.serial.render(c, true); } };
      $('toggleTeacher').onclick = () => { location.hash = this.view === 'teacher' ? '#/yaris' : '#/egitmen'; };
      $('layout').classList.add('no-teacher'); // eski yerel eğitmen paneli kaldırıldı (yerine #/yonetim)
      document.querySelectorAll('[data-cam]').forEach((b) => (b.onclick = () => this.renderer.setCamMode(b.dataset.cam)));
      document.querySelectorAll('[data-speed]').forEach((b) => (b.onclick = () => { this.speedMul = Number(b.dataset.speed); document.querySelectorAll('[data-speed]').forEach((x) => x.classList.toggle('on', x === b)); }));
      $('trailToggle').onchange = (e) => (this.renderer.showTrails = e.target.checked);
      document.querySelectorAll('#raceView .tab').forEach((t) => (t.onclick = () => this.showTab(t.dataset.tab)));
      document.querySelectorAll('[data-ctab]').forEach((b) => (b.onclick = () => this.showCenterTab(b.dataset.ctab)));
      $('raceReport').onclick = () => RR.showReport(this.reportData());
      $('asmExplode').onclick = () => { this.asm.explodeT = this.asm.explodeT ? 0 : 1; $('asmExplode').classList.toggle('on', !!this.asm.explodeT); };
      window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('reportView').hidden) $('reportClose').click(); });
    },

    initRaceBlocks() {
      this.ws = RR.createWorkspace($('blocklyDiv'), RR.TOOLBOX);
      new ResizeObserver(() => Blockly.svgResize(this.ws)).observe($('blocklyDiv'));
      this.ws.addChangeListener((e) => {
        if (e.isUiEvent || this._loadingBlocks) return;
        S.set(this.prep.key('blocks'), Blockly.serialization.workspaces.save(this.ws));
        this.prep.touch();
        if (this.syncBlocks) this.regenerate();
      });
      const src = this.programSource();
      this.setSync(src.mode !== 'code');
      this.loadBlocks(src.blocks);
      if (src.mode === 'code') this.editor.set(src.code);
      this.updateLineCount();
      this.teamPanel.build();
      this.showTab('teams');
    },
    loadBlocks(json) {
      this._loadingBlocks = true;
      try { this.ws.clear(); Blockly.serialization.workspaces.load(json, this.ws); }
      catch (e) { this.ws.clear(); Blockly.serialization.workspaces.load(RR.DEFAULT_BLOCKS.oda1, this.ws); }
      this._loadingBlocks = false;
      if (this.syncBlocks) this.regenerate();
    },
    regenerate() { this.editor.set(RR.generateCode(this.ws, RR.TEAMS[0].name)); this.saveCode(); this.updateLineCount(); },
    setSync(on) {
      this.syncBlocks = on;
      $('manualBanner').hidden = on;
      const b = $('syncBadge');
      b.textContent = on ? 'Bloklar → Kod senkron' : 'Elle kod modu';
      b.classList.toggle('off', !on);
      S.set(this.prep.key('mode'), on ? 'blocks' : 'code');
    },
    saveCode() {
      S.set(this.prep.key('code'), this.editor.value);
      this.prep.touch();
      clearTimeout(this._chipT);
      this._chipT = setTimeout(() => this.prep.updateChip(), 400);
    },
    updateLineCount() { $('lineCount').textContent = `${RR.countLines(this.editor.value)} satır`; },

    showTab(name) {
      document.querySelectorAll('#raceView .tab').forEach((t) => t.classList.toggle('on', t.dataset.tab === name));
      for (const n of ['teams', 'rooms', 'board']) $('tab-' + n).hidden = n !== name;
      this.tab = name;
      if (name === 'rooms') RR.renderRooms(this);
      if (name === 'board') RR.renderBoard(this);
    },

    showCenterTab(name) {
      this.ctab = name;
      document.querySelectorAll('[data-ctab]').forEach((b) => b.classList.toggle('on', b.dataset.ctab === name));
      $('viewport').hidden = name !== 'track';
      $('raceCircuitWrap').hidden = name !== 'circuit';
      if (name === 'circuit') {
        if (!this.circuit) {
          this.circuit = new RR.CircuitEditor($('raceCircuit'), {
            mode: 'car', zones: true, getHw: () => this.hwA, getProfile: () => this.profileA,
            getLive: () => { const c = this.userCar; return c ? { hal: c.hal, profile: c.profile, dev: { time: () => c.world.time, lcd: {}, servos: c.servos }, motorPwm: (id) => (id === 'motorR' ? c.pwmR : c.pwmL) } : null; },
            onChange: () => this.onHwAChange(),
            onReset: () => { if (confirm('Standart araba kiti kurulsun ve kablolansın mı?')) { this.hwA = HW.carStandard(); this.circuit.view = null; this.onHwAChange(); this.circuit.render(); } },
          });
          this.asm = new RR.AssemblyView($('asmCanvas'));
        }
        this.asm.setCar('#3b82f6', this.hwA, this.profileA);
        const key = this.hwA.parts.map((p) => p.id).sort().join(',');
        if (this.hwA.layoutKey !== key) { RR.autoLayoutCar(this.hwA); this.circuit.view = null; S.set(this.prep.key('hw'), this.hwA); }
        this.renderRaceChecks();
        setTimeout(() => { this.circuit.fit(); this.circuit.render(); this.asm.resize(); }, 20);
      } else setTimeout(() => this.renderer.resize(), 20);
    },
    onHwAChange() {
      S.set(this.prep.key('hw'), this.hwA);
      this.prep.touch();
      this.profileA = HW.analyze(this.hwA, 'car');
      const f = this.carOfTeam('A');
      if (f) f.car.setHardware(this.hwA, this.profileA);
      if (this.asm) this.asm.setCar('#3b82f6', this.hwA, this.profileA);
      this.renderRaceChecks();
      this.prep.render();
    },
    renderRaceChecks() {
      const p = this.profileA, ico = { err: '✖', warn: '⚠', ok: '✔', info: 'ℹ' };
      $('raceChecks').innerHTML = `<div class="race-note">🚗 Bu, <b>yarış arabanın</b> devresi. Başka araba için soldaki <b>1 · Arabanı seç</b> listesini kullan. <a href="#/garaj">Garaja git →</a></div><div class="health"><b>${p.score}</b><span>Devre sağlığı · yarış araban</span></div>
        ${p.issues.map((i) => `<div class="issue ${i.lv}"><span>${ico[i.lv]}</span>${i.t}</div>`).join('')}`;
      $('circuitBadge').textContent = p.errs ? `${p.errs} hata` : p.warns ? `${p.warns} uyarı` : '✔';
      $('circuitBadge').className = 'cbadge ' + (p.errs ? 'bad' : p.warns ? 'mid' : 'good');
    },

    /* ---------- Yarış odaları ---------- */
    buildRace(id) {
      const old = this.races[id];
      const world = new RR.World(id);
      const race = { id, world, state: 'idle', countdown: 0 };
      world.on('hit', (car, what) => { this.onHit(race, car, what); this.event('⚠', `${car.team.name} çarptı (${what})`, '#f97316'); });
      world.on('lap', (car, lap) => this.event('🏁', `${car.team.name} ${lap}. tura geçti (${RR.ROOMS[id].short})`, car.team.color));
      world.on('lap', (car, lap) => this.log(car, `🏁 Tur ${lap}/${car.world.laps} başladı (önceki tur ${RR.fmtTime(car.lapTimes[car.lapTimes.length - 1])})`, 'sys'));
      world.on('finish', (car) => { this.onFinish(race, car); this.event('🏆', `${car.team.name} yarışı bitirdi: ${RR.fmtTime(RR.carTotal(car))}`, '#facc15'); });
      world.on('runtimeError', (car, msg, line) => { this.onRuntimeError(car, msg, line); this.event('✖', `${car.team.name} kod hatası: ${msg}`, '#ef4444'); });
      world.on('rule', (car, text, cls) => { this.log(car, text, cls); if (cls === 'warn' && car.team.user && race.id === this.roomId && this.view === 'race') RR.toast(text, 'err'); });
      world.on('dq', (car, why) => this.onDq(race, car, why));
      (this.slots[id] || []).forEach((tid, lane) => {
        if (!tid || lane >= world.course.lanes.length) return;
        const team = RR.TEAMS.find((t) => t.id === tid);
        if (!team || team.offline) return;
        const car = team.user ? new RR.Car(team, world, lane, this.hwA, this.profileA) : new RR.Car(team, world, lane, this.botHw, this.botProfile);
        car.active = true;
        world.cars.push(car);
      });
      this.races[id] = race;
      this.prepare(race);
      if (old && this.roomId === id && this.renderer.world === old.world) this.attachRenderer();
      return race;
    },
    attachRenderer() {
      const race = this.race;
      this.renderer.setWorld(race.world);
      this.renderer._snap = true;
      const u = race.world.cars.find((c) => c.team.user);
      this.selected = u || race.world.cars[0] || null;
      this.renderer.selected = this.selected;
      this.serial.render(this.selected, true);
      this.renderSlotBar();
    },
    viewRoom(id, force) {
      if (!RR.ROOMS[id]) return;
      if (id === this.roomId && !force && this.renderer.world === this.race.world) return;
      this.roomId = id;
      S.set('room', id);
      $('roomSelect').value = id;
      $('finishCard').hidden = true;
      if (this.renderer.world !== this.race.world) this.attachRenderer();
      if (this.tab === 'rooms') RR.renderRooms(this);
      if (this.tab === 'board') RR.renderBoard(this);
      if (this.view === 'race') this.prep.render();
    },

    slotSelect(roomId, lane) {
      const cur = this.slots[roomId][lane];
      const where = (tid) => { for (const [r, s] of Object.entries(this.slots)) if (s.includes(tid) && !(r === roomId && s[lane] === tid)) return RR.ROOMS[r].short; return null; };
      return `<select data-slot="${roomId}:${lane}"><option value="">— boş (araç ekle) —</option>${RR.TEAMS.map((t) => `<option value="${t.id}" ${t.id === cur ? 'selected' : ''} ${t.offline ? 'disabled' : ''}>${t.name}${t.user ? ' (Sen)' : ''}${t.offline ? ' · çevrimdışı' : where(t.id) ? ' · ' + where(t.id) + "'dan taşı" : ''}</option>`).join('')}</select>`;
    },
    bindSlotSelects(root) {
      root.querySelectorAll('[data-slot]').forEach((s) => (s.onchange = () => { const [r, l] = s.dataset.slot.split(':'); this.assign(r, +l, s.value || null); }));
    },
    renderSlotBar() {
      $('slotBar').innerHTML = `<span class="slot-title">🚗 Pistteki araçlar (en fazla ${this.race.world.course.lanes.length})</span>` + this.race.world.course.lanes.map((_, i) => `<label class="slot"><span style="color:${['#60a5fa', '#f472b6'][i]}">Şerit ${i + 1}</span>${this.slotSelect(this.roomId, i)}</label>`).join('');
      this.bindSlotSelects($('slotBar'));
    },
    assign(roomId, lane, teamId) {
      const touched = new Set([roomId]);
      if (teamId) for (const [r, s] of Object.entries(this.slots)) s.forEach((t, i) => { if (t === teamId && !(r === roomId && i === lane)) { s[i] = null; touched.add(r); } });
      this.slots[roomId][lane] = teamId;
      S.set('slots', this.slots);
      for (const r of touched) this.buildRace(r);
      if (touched.has(this.roomId)) this.attachRenderer();
      this.teamPanel.update();
      if (this.tab === 'rooms') RR.renderRooms(this);
      if (this.view === 'race') this.prep.render();
      RR.toast(teamId ? `${RR.TEAMS.find((t) => t.id === teamId).name} → ${RR.ROOMS[roomId].short}, Şerit ${lane + 1}` : `Şerit ${lane + 1} boşaltıldı`, 'ok');
    },
    focusTeam(id) {
      const f = this.carOfTeam(id);
      if (!f) { RR.toast('Bu takım bir piste atanmadı — Yarış Odaları\'ndan ekle.', ''); this.showTab('rooms'); return; }
      if (f.race.id !== this.roomId) this.viewRoom(f.race.id);
      this.selected = f.car;
      this.renderer.selected = f.car;
      this.serial.render(f.car, true);
      this.teamPanel.update();
    },

    /* ---------- Derleme ---------- */
    compileFor(car, src) {
      const res = RR.compile(src);
      if (res.error) return res;
      const world = car.world;
      const dev = {
        get hal() { return car.hal; }, get profile() { return car.profile; },
        time: () => world.time, readUS: () => car.sensors.us, readLine: (k) => car.sensors['ir' + k], env: () => 0,
        get servos() { return car.servos; }, lcd: { lines: [] }, energy: () => car.energy, onError: (msg, line) => world.emit('runtimeError', car, msg, line),
      };
      try { car.runtime = RR.createRuntime(res, dev, (t, cls) => this.serialOut(car, t, cls)); }
      catch (e) { return { error: 'Program başlatılamadı: ' + e.message }; }
      return res;
    },
    upload(manual) {
      const f = this.carOfTeam('A');
      if (!f) { if (manual) RR.toast('Araban hiçbir pistte değil. Yarışa Hazırlan bölümünden oda seç.', 'err'); return false; }
      const car = f.car;
      const res = this.compileFor(car, this.editor.value);
      if (res.error) {
        car.runtime = null;
        this.log(car, '✖ Derleme hatası: ' + res.error, 'err');
        RR.toast('Derleme hatası — Seri Monitör\'e bak', 'err');
        RR.showCode('raceView');
        return false;
      }
      if (manual) this.event('⬆', `${car.team.name} kod yükledi (${RR.countLines(this.editor.value)} satır)`, '#22c55e');
      if (manual) { this.log(car, `✔ Kod yüklendi (${RR.countLines(this.editor.value)} satır).`, 'sys'); RR.toast('Kod arabaya yüklendi ✓', 'ok'); }
      this.editor.markError(null);
      return true;
    },
    prepare(race) {
      race.world.time = 0;
      if (race.world.gate) race.world.gate.lift = 0;
      for (const car of race.world.cars) {
        car.reset();
        car.serial = []; car.serialVer++;
        const res = this.compileFor(car, car.team.user ? this.editor.value : car.team.code);
        if (res.error) { car.runtime = null; this.log(car, '✖ Derleme hatası: ' + res.error, 'err'); }
      }
    },
    start(race, force) {
      if (race.state === 'running' || race.state === 'countdown') return;
      if (!race.world.cars.length) { RR.toast('Pistte araç yok — Şerit 1/2\'ye takım ekle.', 'err'); return; }
      if (race.state === 'paused') { race.state = 'running'; return; }
      if (!force && this.view === 'race' && race.world.cars.some((c) => c.team.user) && this.prep.problems().length) { this.prep.showFix(race); return; }
      $('finishCard').hidden = true;
      this.prepare(race);
      const u = race.world.cars.find((c) => c.team.user);
      if (u && !u.runtime) { RR.toast('Kodda hata var, yarış başlamadı. Seri Monitör\'e bak.', 'err'); RR.showCode('raceView'); return; }
      if (u && !u.profile.power.brain) RR.toast('Uyarı: arabanın devresinde enerji yok — Devre sekmesine bak!', 'err');
      race.state = 'countdown';
      race.countdown = 3;
      this.event('🚦', `${race.world.room.short}: yarış başlıyor (${race.world.cars.map((c) => c.team.name).join(' vs ')})`, '#22d3ee');
      race.world.cars.forEach((c) => this.log(c, '🚦 Geri sayım: 3… 2… 1…', 'sys'));
    },
    pause(race) { if (race.state === 'running') race.state = 'paused'; },
    reset(race) {
      race.state = 'idle';
      $('finishCard').hidden = true;
      this.prepare(race);
      race.world.cars.forEach((c) => this.log(c, '↺ Pist sıfırlandı. Arabalar start çizgisinde.', 'sys'));
    },

    /* ---------- Olaylar ---------- */
    event(icon, text, color, cmd) {
      this.feed.push({ icon, text, color: color || '#94a3b8', at: Date.now(), cmd });
      if (this.feed.length > 120) this.feed.splice(0, 40);
    },
    serialOut(car, text, cls) {
      const t = car.world.time;
      car._sw = car._sw && t - car._sw.t < 1 ? car._sw : { t, n: 0 };
      if (++car._sw.n > 60) { if (car._sw.n === 61) this.log(car, '… çok hızlı yazdırma, bazı satırlar atlandı (delay() ekleyebilirsin)', 'warn'); return; }
      this.log(car, text, cls);
    },
    log(car, text, cls) {
      if (!car) return;
      car.serial.push({ t: car.world.time, text, cls });
      if (car.serial.length > 400) car.serial.splice(0, car.serial.length - 300);
      car.serialVer++;
    },
    onHit(race, car, what) {
      this.log(car, `⚠ Çarpışma (${what})! +${race.world.hitPen} sn ceza (toplam ${car.collisions})`, 'warn');
      if (car.team.user && race.id === this.roomId && this.view === 'race') RR.toast(`Çarpışma (${what})! +${race.world.hitPen} sn ceza`, 'err');
    },
    onFinish(race, car) {
      const tot = RR.carTotal(car);
      this.log(car, `🏆 ${car.team.name} bitirdi! ${RR.fmtTime(car.finishTime)} + ${car.penalty()} sn ceza = ${RR.fmtTime(tot)}`, 'sys');
      const board = S.get('board', []);
      board.push({ team: car.team.name, color: car.team.color, room: race.world.room.boardKey || race.id, time: car.finishTime, hits: car.collisions, pen: car.penalty(), total: tot, at: Date.now() });
      S.set('board', board.sort((a, b) => a.total - b.total).slice(0, 80));
      if (car.team.user && race.id === this.roomId) {
        const rank = race.world.cars.filter((c) => c.finished && RR.carTotal(c) <= tot).length;
        $('finishTitle').textContent = rank === 1 ? 'Birinci oldun! 🥇' : `Yarış tamamlandı — ${rank}. sıra`;
        $('finishText').innerHTML = `Süre <b class="mono">${RR.fmtTime(car.finishTime)}</b> · ${car.collisions} çarpışma · Ceza +${car.penalty()} sn · Toplam <b class="mono">${RR.fmtTime(tot)}</b><br>Turlar: ${car.lapTimes.map((t) => RR.fmtTime(t)).join(' · ')}`;
        $('finishCard').hidden = false;
      }
      if (this.tab === 'board') RR.renderBoard(this);
    },
    onDq(race, car, why) {
      this.log(car, `⛔ Diskalifiye: ${why}`, 'err');
      this.event('⛔', `${car.team.name} diskalifiye: ${why}`, '#ef4444');
      if (car.team.user && race.id === this.roomId) {
        $('finishTitle').textContent = '⛔ Diskalifiye';
        $('finishText').textContent = `Kural: ${why}. Arabanı düzeltip tekrar dene.`;
        $('finishCard').hidden = false;
      }
      if (this.tab === 'board') RR.renderBoard(this);
    },
    onRuntimeError(car, msg, line) {
      this.log(car, `✖ Çalışma hatası${line ? ` (satır ${line})` : ''}: ${msg}`, 'err');
      if (car.team.user) { RR.toast('Kod çalışırken hata verdi', 'err'); if (line) { RR.showCode('raceView'); this.editor.markError(line); } }
    },

    reportData() {
      const f = this.carOfTeam('A');
      return {
        title: 'Takım A — Arduino Yarış Arabası', team: 'Takım A', hw: this.hwA, profile: this.profileA, code: this.editor.value,
        race: f ? { car: f.car, cars: f.race.world.cars, room: f.race.world.room.name } : null,
      };
    },

    updateHud() {
      const race = this.race, c = this.selected;
      $('lapText').textContent = c ? `${c.lap()}/${c.world.laps}` : '—';
      $('timerText').textContent = RR.fmtTime(c && c.finished ? c.finishTime : race.world.time);
      $('hitText').textContent = c ? c.collisions : '0';
      $('startBtn').disabled = race.state === 'running' || race.state === 'countdown';
      $('stopBtn').disabled = race.state !== 'running';
      $('startBtn').textContent = race.state === 'paused' ? '▶ DEVAM' : '▶ BAŞLAT';
      const cd = $('countdown');
      if (race.state === 'countdown') { cd.hidden = false; cd.textContent = Math.ceil(race.countdown); }
      else if (race.state === 'running' && race.world.time < 0.8) { cd.hidden = false; cd.textContent = 'BAŞLA!'; }
      else cd.hidden = true;
    },

    /* ---------- Ana döngü ---------- */
    frame(dt) {
      for (const race of Object.values(this.races)) {
        const w = race.world;
        if (race.state === 'countdown') {
          race.countdown -= this.rawDt || dt;
          if (race.countdown <= 0) { race.state = 'running'; w.cars.forEach((c) => this.log(c, '▶ Yarış başladı!', 'sys')); }
        }
        if (race.state === 'running') {
          let n = Math.round((dt * this.speedMul) / C.STEP);
          while (n-- > 0) {
            w.step(C.STEP);
            if (Math.floor(w.time * 10) !== Math.floor((w.time - C.STEP) * 10))
              for (const c of w.cars) { c.history.push({ v: Math.abs(c.speed), d: c.sensors.us }); if (c.history.length > 120) c.history.shift(); }
          }
          const act = w.cars.filter((c) => c.active);
          const allDone = act.every((c) => c.finished);
          const limit = (w.room.rules && w.room.rules.limit) || this.raceLimit;
          if (allDone || w.time > limit) {
            race.state = 'done';
            act.forEach((c) => this.log(c, allDone ? '✅ Pistteki tüm araçlar bitirdi.' : `⏱ Süre doldu (${Math.round((limit / 60) * 10) / 10} dk).`, allDone ? 'sys' : 'warn'));
          }
        } else if (race.state !== 'paused') for (const c of w.cars) c.sense();
      }
      if (this.view === 'race') {
        if (this.ctab === 'circuit') { this.asm && this.asm.render(dt); this._cl = (this._cl || 0) + dt; if (this._cl > 0.08) { this._cl = 0; this.circuit.updateLive(); } }
        else this.renderer.render(dt, this.race);
        this.telemetry.update(this.selected);
        if (this.ctab !== 'circuit') this.radarHud.draw(this.selected);
        this.serial.render(this.selected);
        this.updateHud();
        this._panelT = (this._panelT || 0) + dt;
        if (this._panelT > 0.25) {
          this._panelT = 0;
          this.teamPanel.update();
          if (this.tab === 'board' && this.race.state === 'running') RR.renderBoard(this);
        }
        // seçili arabanın buzzer'ı
        const c = this.selected;
        let f = 0;
        if (c && this.race.state === 'running') for (const [, st] of Object.entries(c.profile.parts)) if (st.type === 'buzzer' && st.ok) { const t = c.hal.tones[st.pins['+']]; if (t && c.world.time < t.until) f = t.f; }
        RR.beep(f);
      } else if (this.view === 'lab') this.lab.frame(dt);
      else if (this.view === 'teacher') { this._dashT = (this._dashT || 0) + dt; if (this._dashT > 0.5) { this._dashT = 0; this.dash.render(false); } }
      else if (this.view === 'garage') this.garage.frame(dt);
      else if (this.view === 'home' && this.tv) this.tv.frame(dt);
    },
  });

  window.addEventListener('DOMContentLoaded', () => app.init());
})();
