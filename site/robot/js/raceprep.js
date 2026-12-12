/* RoboRace — "Yarışa Hazırlan": yarış sayfasının sol paneli. Öğrenci arabasını, takımını, odasını, rakibini ve kuralları burada seçer. */
(function () {
  const RR = (window.RR = window.RR || {});
  const C = RR.CONST, HW = RR.HW;
  const S = RR.store;
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clean = (s) => String(s || '').replace(/[<>&"'`\\\r\n]/g, '').trim().slice(0, 18);
  const COLORS = ['#3b82f6', '#06b6d4', '#a855f7', '#ec4899', '#ef4444', '#eab308', '#f8fafc', '#14b8a6'];
  const MANUAL = { command: 1, kargo: 1, ika: 1 };
  const KEYS = { hw: ['hwA', 'g2_hw_'], code: ['codeA', 'g_code_'], blocks: ['blocksA', 'g_blocks_'], mode: ['modeA', 'g_mode_'] };

  RR.RacePrep = class {
    constructor(app) {
      this.app = app;
      this.sec = null;
      const id = S.get('race_car', null);
      const p = id && RR.Projects.get(id);
      this.carId = p && p.kind === 'car' ? id : null;
      const rr = S.get('room_rules', {}) || {};
      for (const k of Object.keys(rr)) if (RR.ROOMS[k]) RR.ROOMS[k].rules = rr[k];
      const t = S.get('team_a', {}) || {};
      const team = RR.TEAMS[0];
      team.name = clean(t.name) || team.name;
      if (COLORS.includes(t.color)) team.color = t.color;
    }

    /** Seçili arabanın kayıt anahtarı: araba projesi seçiliyse garajla aynı kayıt kullanılır */
    key(kind) { return this.carId ? KEYS[kind][1] + this.carId : KEYS[kind][0]; }
    touch() { if (this.carId) { RR.Projects.touch(this.carId); if (this.app.garage) this.app.garage.stale = true; } }

    busy() { const f = this.app.carOfTeam('A'); return !!f && (f.race.state === 'running' || f.race.state === 'countdown'); }
    anyBusy() { return Object.values(this.app.races).some((r) => r.state === 'running' || r.state === 'countdown'); }

    codeOf(p) { const T = RR.CAR_TYPES[p.sub]; return S.get('g_code_' + p.id, '') || (T && T.code) || ''; }
    statusOf(p) {
      const hw = S.get('g2_hw_' + p.id, null);
      if (!hw || !hw.parts.length) return { lv: 'none', t: 'Henüz parça yok' };
      const prof = HW.analyze(hw, 'car');
      if (prof.errs) return { lv: 'err', t: `${prof.errs} devre hatası` };
      const code = this.codeOf(p);
      if (!code) return { lv: 'warn', t: 'Program yok' };
      if (RR.compile(code).error) return { lv: 'err', t: 'Kodda hata var' };
      if (!prof.ir.ok) return { lv: 'warn', t: 'Çizgi sensörü yok' };
      if (MANUAL[p.sub]) return { lv: 'warn', t: 'Kumandalı araba' };
      return { lv: 'ok', t: 'Yarışa hazır' };
    }

    /** Seçili arabanın devresini ve programını kayıttan yükler */
    load() {
      const a = this.app;
      const hw = S.get(this.key('hw'), null);
      a.hwA = hw || HW.carStandard();
      a.hwA.chassisMigrated = true;
      a.profileA = HW.analyze(a.hwA, 'car');
      const f = a.carOfTeam('A');
      if (f) f.car.setHardware(a.hwA, a.profileA);
      if (a.circuit) a.circuit.view = null;
      if (a.ctab === 'circuit') a.showCenterTab('circuit');
      this.loadProgram();
      if (f) { f.race.state = 'idle'; a.prepare(f.race); }
    }
    loadProgram() {
      const a = this.app;
      const s = a.programSource();
      if (s.code) a.editor.set(s.code);
      if (a.ws) { a.setSync(s.mode !== 'code'); a.loadBlocks(s.blocks); if (s.mode === 'code') a.editor.set(s.code); }
      a.updateLineCount();
    }

    choose(id) {
      if (this.busy()) { RR.toast('Önce yarışı durdur, sonra arabanı değiştir.', 'err'); return false; }
      if (id) { const hw = S.get('g2_hw_' + id, null); if (!hw || !hw.parts.length) { location.hash = '#/garaj/' + id; return false; } }
      this.carId = id || null;
      S.set('race_car', this.carId);
      this.load();
      this.sec = null;
      this.render();
      return true;
    }

    /** Garajda yapılan değişiklikleri yarış sayfasına alır */
    refresh() {
      if (!this.carId || this.busy()) return;
      if (!RR.Projects.get(this.carId)) { this.carId = null; S.set('race_car', null); this.load(); return; }
      const a = this.app, hw = S.get(this.key('hw'), null);
      const hwChanged = hw && JSON.stringify(hw) !== JSON.stringify(a.hwA);
      const s = a.programSource();
      const progChanged = a.ws && s.mode !== 'code' ? JSON.stringify(s.blocks) !== JSON.stringify(Blockly.serialization.workspaces.save(a.ws)) : s.code !== a.editor.value;
      if (hwChanged || progChanged) this.load();
    }

    /* ---------- Takım ---------- */
    setTeam(name, color) {
      if (this.anyBusy()) { RR.toast('Yarış bitince takımını değiştirebilirsin.', 'err'); this.render(); return; }
      const a = this.app, team = RR.TEAMS[0];
      team.name = clean(name) || team.name;
      if (COLORS.includes(color)) team.color = color;
      S.set('team_a', { name: team.name, color: team.color });
      const f = a.carOfTeam('A');
      if (f) { a.buildRace(f.race.id); if (f.race.id === a.roomId) a.attachRenderer(); }
      if (a.ws) a.teamPanel.build();
      a.teamPanel.update();
      this.showTeamName();
      this.render();
    }
    showTeamName() { document.getElementById('raceTeamName').textContent = '· ' + RR.TEAMS[0].name; }

    /* ---------- Oda ---------- */
    pickRoom(id) {
      if (this.busy()) { RR.toast('Önce yarışı durdur, sonra oda değiştir.', 'err'); return; }
      const a = this.app, s = a.slots[id];
      if (!s.includes('A')) a.assign(id, s[0] == null ? 0 : s[1] == null ? 1 : 0, 'A');
      a.viewRoom(id);
      this.render();
    }
    swapLanes() {
      const a = this.app;
      if (a.race.state === 'running' || a.race.state === 'countdown') { RR.toast('Yarış sürerken şerit değişmez.', 'err'); return; }
      a.slots[a.roomId].reverse();
      S.set('slots', a.slots);
      a.buildRace(a.roomId);
      a.attachRenderer();
      a.teamPanel.update();
      if (a.tab === 'rooms') RR.renderRooms(a);
      this.render();
    }
    setRival(tid) {
      const a = this.app, s = a.slots[a.roomId], cur = s.indexOf('A');
      if (a.race.state === 'running' || a.race.state === 'countdown') { RR.toast('Yarış sürerken rakip değişmez.', 'err'); this.render(); return; }
      a.assign(a.roomId, cur === 0 ? 1 : cur === 1 ? 0 : s[0] && !s[1] ? 1 : 0, tid || null);
      this.render();
    }

    setRules(laps, penalty, limit) {
      if (this.anyBusy()) { RR.toast('Yarış sürerken kurallar değişmez.', 'err'); this.render(); return; }
      const id = this.app.roomId, all = S.get('room_rules', {}) || {};
      all[id] = { laps, hitPen: penalty, limit };
      S.set('room_rules', all);
      RR.ROOMS[id].rules = all[id];
      if (this.app.tab === 'rooms') RR.renderRooms(this.app);
      if (this.app.tab === 'board') RR.renderBoard(this.app);
      this.render();
    }

    /* ---------- Bozuk araba ---------- */
    carName() { const p = this.carId && RR.Projects.get(this.carId); return p ? p.name : 'Kit Arabası'; }
    problems() {
      const a = this.app, p = a.profileA, out = p.issues.filter((i) => i.lv === 'err').map((i) => ({ k: 'hw', t: i.t }));
      if (!out.length && !p.power.brain) out.push({ k: 'hw', t: 'Devrede enerji yok: pil, anahtar ve Arduino beslemesini kontrol et.' });
      if (!p.ir.ok && !out.some((x) => /çizgi|\bIR\b/i.test(x.t))) out.push({ k: 'hw', t: 'Çizgi sensörü bağlı değil: araba şeridi izleyemez.' });
      const res = RR.compile(a.editor.value);
      if (res.error) out.push({ k: 'code', t: res.error });
      return out;
    }
    updateChip() {
      const el = document.getElementById('prepChip');
      if (!el) return;
      const n = this.problems().length;
      el.textContent = n ? `⚠ ${n} sorun` : '✔ hazır';
      el.className = 'prep-chip ' + (n ? 'bad' : 'ok');
    }
    openCars() { this.app.setLeft('prep'); this.sec = 'car'; this.render(); }

    showFix(race) {
      const a = this.app, dlg = document.getElementById('carFixDialog'), probs = this.problems();
      const hasHw = probs.some((x) => x.k === 'hw'), hasCode = probs.some((x) => x.k === 'code');
      const ready = RR.Projects.list().filter((p) => p.kind === 'car' && p.id !== this.carId && this.statusOf(p).lv === 'ok').slice(0, 4);
      const kitProf = this.carId && HW.analyze(S.get('hwA', null) || HW.carStandard(), 'car');
      const kitReady = kitProf && !kitProf.errs && kitProf.ir.ok;
      const opt = (k, icon, t, d) => `<button class="fix-opt" data-fix="${k}"><span>${icon}</span><b>${t}</b><small>${d}</small></button>`;
      const opts = [
        hasHw ? opt('circuit', '🔌', 'Devreyi düzelt', 'Kabloları burada kontrol et') : '',
        hasHw && this.carId ? opt('garage', '🔧', 'Garajda düzelt', 'Parça ve kablo adımları') : '',
        hasHw && !this.carId ? opt('kit', '♻️', 'Hazır kiti yeniden kur', 'Kit Arabası standart kablolarına döner') : '',
        hasCode ? opt('code', '🧩', 'Kodu düzelt', 'Hatalı satırı gör') : '',
      ].join('');
      const list = [...ready.map((p) => [p.id, RR.Projects.art(p), p.name]), ...(kitReady ? [['', 'chassis', 'Kit Arabası']] : [])];
      dlg.innerHTML = `<h3>🛠 Araban yarışa hazır değil</h3>
        <p class="fix-sub"><b>${esc(this.carName())}</b> için bulunan sorunlar:</p>
        <ul class="fix-probs">${probs.slice(0, 5).map((x) => `<li>${esc(x.t)}</li>`).join('')}${probs.length > 5 ? `<li class="more">ve ${probs.length - 5} sorun daha</li>` : ''}</ul>
        <h4>Ne yapmak istersin?</h4>
        <div class="fix-opts">${opts}</div>
        ${list.length ? `<h4>Ya da hazır bir arabayla yarış</h4><div class="fix-cars">${list.map(([id, art, name]) => `<button class="rp-car" data-pick="${id}"><span class="rp-car-art">${RR.artSvg(art)}</span><b>${esc(name)}</b><small class="rp-st ok">Yarışa hazır</small></button>`).join('')}</div>` : ''}
        <div class="fix-foot"><button class="mini-btn" data-fix="all">🚗 Tüm arabalarım</button><span class="grow"></span>
          ${hasCode ? '' : '<button class="mini-btn" data-fix="force">Yine de yarış</button>'}<button class="mini-btn accent" data-fix="close">Vazgeç</button></div>`;
      const close = () => dlg.close();
      const acts = {
        circuit: () => { close(); a.showCenterTab('circuit'); },
        garage: () => { close(); location.hash = '#/garaj/' + this.carId; },
        kit: () => {
          if (!confirm('Kit Arabası standart devreye dönsün mü? Bu arabadaki kablo değişikliklerin silinir.')) return;
          a.hwA = HW.carStandard(); a.hwA.chassisMigrated = true; if (a.circuit) a.circuit.view = null;
          a.onHwAChange(); close();
          if (this.problems().length) this.showFix(race); else { a.prepare(race); RR.toast('Kit Arabası yeniden kuruldu.', 'ok'); }
        },
        code: () => { close(); RR.showCode('raceView'); },
        all: () => { close(); this.openCars(); },
        force: () => { close(); a.start(race, true); },
        close,
      };
      dlg.querySelectorAll('[data-fix]').forEach((b) => (b.onclick = acts[b.dataset.fix]));
      dlg.querySelectorAll('[data-pick]').forEach((b) => (b.onclick = () => { if (this.choose(b.dataset.pick)) { close(); a.start(race); } }));
      dlg.showModal();
    }

    render() {
      const a = this.app, el = document.getElementById('racePrep');
      if (!el) return;
      this.updateChip();
      if (a.leftMode !== 'prep') return;
      const old = el.querySelector('.rp-body'), top = old ? old.scrollTop : 0;
      const team = RR.TEAMS[0], cars = RR.Projects.list().filter((p) => p.kind === 'car').sort((x, y) => y.updated - x.updated);
      const room = a.race.world.room, slots = a.slots[a.roomId], mine = slots.indexOf('A'), rival = slots[mine === 1 ? 0 : mine === 0 ? 1 : 1] || (mine < 0 ? slots[0] : null);
      const card = (id, art, name, st) => `<button class="rp-car ${(id || '') === (this.carId || '') ? 'on' : ''}" data-car="${id || ''}"><span class="rp-car-art">${RR.artSvg(art)}</span><b>${esc(name)}</b><small class="rp-st ${st.lv}">${st.t}</small></button>`;
      const opt = (arr, cur, fmt) => arr.map((n) => `<option value="${n}" ${n === cur ? 'selected' : ''}>${fmt(n)}</option>`).join('');
      const kitSt = !this.carId && a.profileA.errs ? { lv: 'err', t: `${a.profileA.errs} devre hatası` } : { lv: 'ok', t: 'Sitenin hazır kiti' };
      const w = a.race.world, rules = RR.ruleLines(w, a.raceLimit), one = w.course.lanes.length === 1, isCustom = a.roomId === 'ozel';
      const lim = (room.rules && room.rules.limit) || a.raceLimit;
      const lineFields = S.get('custom_fields', []).filter((f) => f.type === 'line' && f.points.length >= 4);
      const selP = this.carId && RR.Projects.get(this.carId), probs = this.problems();
      const rivalName = (RR.TEAMS.find((t) => t.id === rival) || {}).name || 'rakipsiz';
      const sect = (k, n, title, sum, html) => `<section class="${this.sec === k ? 'open' : ''}"><button class="rp-sec" data-sec="${k}"><i>${n}</i><b>${title}</b><span class="rp-sum">${sum}</span><em>${this.sec === k ? '▴' : '▾'}</em></button>${this.sec === k ? `<div class="rp-sec-body">${html()}</div>` : ''}</section>`;
      el.innerHTML = `<div class="panel-head"><h2>🏁 Yarışa Hazırlan</h2><div class="head-actions"><button class="mini-btn" id="rpCode">🧩 Bloklar ve Kod</button><button class="mini-btn" id="rpClose" aria-label="Paneli kapat">✕</button></div></div>
      <div class="rp-body">
        ${sect('car', 1, 'Arabanı seç', `${esc(this.carName())} <span class="rp-st ${probs.length ? 'err' : 'ok'}">${probs.length ? '⚠' : '✔'}</span>`, () => `<div class="rp-cars">${card(null, 'chassis', 'Kit Arabası', kitSt)}${cars.map((p) => card(p.id, RR.Projects.art(p), p.name, this.statusOf(p))).join('')}
            <button class="rp-car rp-add" id="rpNew"><span class="rp-plus">＋</span><b>Yeni araba</b><small>Garajda kur</small></button></div>
          <div class="rp-acts">${selP ? `<a class="mini-btn" href="#/garaj/${selP.id}">🔧 Garajda düzenle</a>` : ''}<button class="mini-btn" id="rpCircuit">🔌 Devreyi gör</button></div>`)}
        ${sect('team', 2, 'Takımın', `<span class="rp-dot" style="background:${team.color}"></span>${esc(team.name)}`, () => `<div class="rp-team"><input id="rpName" maxlength="18" value="${esc(team.name)}" aria-label="Takım adı"/>
            <div class="rp-colors">${COLORS.map((c) => `<button class="${c === team.color ? 'on' : ''}" data-color="${c}" style="background:${c}" aria-label="Renk ${c}"></button>`).join('')}</div></div>`)}
        ${sect('room', 3, 'Oda ve rakip', `${esc(room.short)} · ${one ? 'tek araba' : esc(rivalName)}`, () => `<div class="rp-rooms">${Object.values(RR.ROOMS).map((r) => `<button class="rp-room ${r.id === a.roomId ? 'on' : ''}" data-room="${r.id}">${RR.roomSvg(a.races[r.id])}<b>${esc(r.short)}</b></button>`).join('')}${RR.ROOMS.ozel ? '' : '<a class="rp-room rp-newfield" href="#/saha/yeni"><span class="rp-plus">＋</span><b>Kendi sahan</b></a>'}</div>
          <p class="rp-desc">${esc(room.desc)}</p>
          ${isCustom ? `<div class="rp-row"><label>Saha<select id="rpField">${lineFields.map((f) => `<option value="${esc(f.id)}" ${f.id === room.boardKey ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select></label><a class="mini-btn" href="#/saha/${esc(room.boardKey)}">✏️ Düzenle</a></div>` : `<div class="rp-row"><label>Rakip<select id="rpRival"><option value="">Rakipsiz (tek başına)</option>${RR.TEAMS.filter((t) => !t.user && !t.offline).map((t) => `<option value="${t.id}" ${t.id === rival ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>
            <div class="rp-lane"><span>Şeridin: <b>${mine < 0 ? '—' : mine + 1}</b></span><button class="mini-btn" id="rpSwap">⇄ Değiştir</button></div></div>`}`)}
        ${sect('rules', 4, 'Kurallar', `${w.laps} tur · +${w.hitPen} sn`, () => `${isCustom ? `<a class="mini-btn" href="#/saha/${esc(room.boardKey)}">✏️ Saha kurallarını düzenle</a>` : `<div class="rp-rules"><label>Tur<select id="rpLaps">${opt([1, 2, 3, 4, 5], w.laps, (n) => n)}</select></label>
            <label>Ceza<select id="rpPen">${opt([0, 1, 2, 3, 5], w.hitPen, (n) => n + ' sn')}</select></label>
            <label>Süre<select id="rpLimit">${opt([60, 120, 240, 360, 600], lim, (n) => n + ' sn')}</select></label></div>`}
          <ul class="rp-list">${rules.map((r) => `<li>${r}</li>`).join('')}</ul>
          ${room.rules && room.rules.note ? `<p class="rp-desc">📝 ${esc(room.rules.note)}</p>` : ''}`)}
      </div>
      <div class="rp-foot">${probs.length ? `<button class="rp-prob" id="rpFix"><span>⚠ Araban yarışa hazır değil (${probs.length} sorun)</span><b>Seçenekleri gör →</b></button>` : '<div class="rp-okline">✔ Araban yarışa hazır</div>'}
        <button class="hud-btn start rp-go" id="rpGo">🏁 YARIŞA BAŞLA</button></div>`;
      el.querySelector('.rp-body').scrollTop = top;
      const on = (id, ev, fn) => { const n = el.querySelector('#' + id); if (n) n[ev] = fn; };
      on('rpCode', 'onclick', () => a.setLeft('code'));
      on('rpClose', 'onclick', () => a.setLeft('closed'));
      on('rpFix', 'onclick', () => this.showFix(a.race));
      on('rpNew', 'onclick', () => RR.NewProject.open());
      on('rpCircuit', 'onclick', () => a.showCenterTab('circuit'));
      on('rpName', 'onchange', (e) => this.setTeam(e.target.value));
      on('rpRival', 'onchange', (e) => this.setRival(e.target.value));
      on('rpField', 'onchange', (e) => { if (this.busy()) { RR.toast('Önce yarışı durdur.', 'err'); this.render(); return; } a.useCustomRoom(e.target.value); this.render(); });
      on('rpSwap', 'onclick', () => this.swapLanes());
      const rule = () => this.setRules(+el.querySelector('#rpLaps').value, +el.querySelector('#rpPen').value, +el.querySelector('#rpLimit').value);
      ['rpLaps', 'rpPen', 'rpLimit'].forEach((id) => on(id, 'onchange', rule));
      on('rpGo', 'onclick', () => { a.showCenterTab('track'); a.start(a.race); });
      el.querySelectorAll('[data-sec]').forEach((b) => (b.onclick = () => { this.sec = this.sec === b.dataset.sec ? null : b.dataset.sec; this.render(); }));
      el.querySelectorAll('[data-car]').forEach((b) => (b.onclick = () => this.choose(b.dataset.car)));
      el.querySelectorAll('[data-color]').forEach((b) => (b.onclick = () => this.setTeam(RR.TEAMS[0].name, b.dataset.color)));
      el.querySelectorAll('[data-room]').forEach((b) => (b.onclick = () => this.pickRoom(b.dataset.room)));
    }
  };
})();
