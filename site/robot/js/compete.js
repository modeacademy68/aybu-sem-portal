/* ModeRABOT — Yarışmalar
   - Öğrenci / takım: araba projesine ad verir, açık bir yarışmaya gönderir, sonucu görür (Hesabım sayfası)
   - Öğretmen / yönetici: #/yonetim panelinde yarışma açar, katılımcıları yönetir, yarışı çalıştırır, sonuçları yayınlar
   - Yönetici ayrıca öğretmen hesabı ekler / çıkarır
   Yarış, yöneticinin tarayıcısında ekransız çalışır. Simülasyon rastgelelik içermediği için
   aynı araba aynı pistte her zaman aynı süreyi yapar; sonuçlar adil ve tekrarlanabilir. */
(function () {
  const RR = (window.RR = window.RR || {});
  const S = RR.store;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const KIND = { personal: 'Bireysel', team: 'Takım' };
  const STATUS = { draft: 'Taslak', open: 'Araç kabul ediyor', closed: 'Gönderim kapandı', running: 'Yarış başladı', finished: 'Sonuçlar yayında' };
  const fmtDate = (t) => (t ? new Date(t).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '');
  const fmtT = (s) => (RR.fmtTime ? RR.fmtTime(s) : s.toFixed(2) + ' sn');

  /* ---------------- sunucu ---------------- */
  const call = async (r, body, qs = '') => {
    let last;
    for (let i = 0; i < 3; i++) {
      if (i) await new Promise((ok) => setTimeout(ok, 600 * i));
      let res;
      try { res = await fetch(`api/index.php?r=${r}${qs}`, { method: body ? 'POST' : 'GET', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-RR': '1' }, body: body ? JSON.stringify(body) : undefined }); }
      catch { last = new Error('Sunucuya ulaşılamadı. İnternet bağlantını kontrol et.'); continue; }
      const j = await res.json().catch(() => null);
      if (res.ok && j) return j;
      last = Object.assign(new Error((j && j.error) || 'Sunucu şu an meşgul. Tekrar dene.'), { status: res.status });
      if (j && j.error && res.status < 500) throw last;
    }
    throw last;
  };
  const C = (RR.Compete = { call });

  /* ---------------- araç verisi ---------------- */
  C.carProjects = () => (RR.Projects ? RR.Projects.list().filter((p) => p.kind === 'car') : []);
  C.carName = (pid) => S.get('car_name_' + pid, '') || '';
  C.snapshot = (p) => {
    const T = RR.CAR_TYPES && RR.CAR_TYPES[p.sub];
    const hw = S.get('g2_hw_' + p.id, null) || (RR.HW.carStandard ? RR.HW.carStandard() : null);
    const code = S.get('g_code_' + p.id, '') || (T && T.code) || '';
    return { hw, code, sub: p.sub, project: p.name };
  };
  /** göndermeden önce: devre ve kod çalışır mı? */
  C.check = (snap) => {
    if (!snap.hw) return 'Bu arabanın devresi yok. Önce Araba Yap bölümünde devreyi kur.';
    const prof = RR.HW.analyze(snap.hw, 'car');
    if (prof.errs) return `Devrede ${prof.errs} hata var. Araba Yap → Devre bölümünde düzelt, sonra gönder.`;
    if (!snap.code.trim()) return 'Bu arabanın kodu henüz yok. Arabayı Araba Yap bölümünde bir kez aç (bloklardan kod oluşur), sonra tekrar gönder.';
    const c = RR.compile(snap.code);
    if (c.error) return 'Kodda hata var: ' + c.error;
    return '';
  };

  /* ---------------- ekransız yarış ---------------- */
  const DT = (RR.CONST && RR.CONST.STEP) || 0.005; // canlı yarışla aynı adım
  const COLORS = ['#4aa8ff', '#22b8c9', '#3fcf8e', '#f472b6', '#facc15', '#a78bfa', '#22d3ee', '#fb7185'];
  /** tek bir aracı yarışmanın pistinde tek başına koşturur (zamana karşı) */
  C.runEntry = (entry, comp, i = 0, onTick = null) => new Promise((resolve) => {
    const snap = entry.snapshot || {};
    const room = { ...RR.ROOMS[comp.room], rules: { ...((RR.ROOMS[comp.room] || {}).rules || {}), laps: comp.laps, hitPen: comp.hitPen } };
    const world = new RR.World(room);
    const team = { id: 'e' + entry.id, name: entry.car_name, color: COLORS[i % COLORS.length] };
    let profile;
    try { profile = RR.HW.analyze(snap.hw, 'car'); } catch { return resolve({ entryId: entry.id, finished: false, dq: 'Devre okunamadı', pct: 0 }); }
    const car = new RR.Car(team, world, 0, snap.hw, profile);
    car.active = true;
    world.cars.push(car);
    let dq = '';
    world.on('dq', (c, why) => { dq = why || 'Diskalifiye'; });
    world.on('runtimeError', (c, msg) => { dq = dq || 'Kod hatası: ' + msg; });
    const res = RR.compile(snap.code || '');
    if (res.error) return resolve({ entryId: entry.id, finished: false, dq: 'Kod derlenemedi', pct: 0 });
    const dev = {
      get hal() { return car.hal; }, get profile() { return car.profile; },
      time: () => world.time, readUS: () => car.sensors.us, readLine: (k) => car.sensors['ir' + k], env: () => 0,
      get servos() { return car.servos; }, lcd: { lines: [] }, energy: () => car.energy, onError: (msg, line) => world.emit('runtimeError', car, msg, line),
    };
    try { car.runtime = RR.createRuntime(res, dev, () => {}); } catch (e) { return resolve({ entryId: entry.id, finished: false, dq: 'Program başlatılamadı', pct: 0 }); }
    const limit = comp.timeLimit || comp.laps * 75 + 30; // saniye: öğretmenin süre sınırı, yoksa takılan araç sonsuza kadar beklemesin
    const chunk = () => {
      for (let k = 0; k < 4000; k++) {
        world.step(DT);
        if (car.finished || car.dq || dq || world.time > limit) {
          const done = car.finished && !car.dq && !dq;
          return resolve({
            entryId: entry.id, finished: done,
            time: done ? +car.finishTime.toFixed(3) : 0, pen: car.penalty(), total: done ? +RR.carTotal(car).toFixed(3) : 0,
            hits: car.collisions, laps: car.lapsDone(), pct: +car.pct().toFixed(4), lapTimes: car.lapTimes.map((t) => +t.toFixed(3)),
            dq: car.dq || dq || (done ? '' : `Süre doldu (${Math.round(limit)} sn)`),
          });
        }
      }
      if (onTick) onTick(car.pct(), world.time);
      setTimeout(chunk, 0); // tarayıcı donmasın
    };
    chunk();
  });
  /** bitirenler toplam süreye göre, bitiremeyenler gittikleri yola göre */
  C.rank = (results) => {
    const list = [...results].sort((a, b) => (b.finished - a.finished) || (a.finished ? a.total - b.total : b.pct - a.pct));
    list.forEach((r, i) => (r.rank = i + 1));
    return list;
  };

  /* ================= Başvuru durumu, kurallar, Katıl penceresi ================= */
  const ESTAT = { pending: 'Onay bekliyor', ok: 'Kabul edildi', rejected: 'Kabul edilmedi' };
  const partName = (t) => { const c = RR.HW && RR.HW.CATALOG[t]; return c ? c.short || c.name : t; };
  const ROOM_SUB = { oda1: 'line', oda2: 'obstacle' };
  function entryState(e, c) {
    const st = e.status || 'pending';
    return `<div class="cp-entry st-${st}"><span class="cp-echip ${st}">${ESTAT[st] || st}</span>
      <p>Aracın: <b>${esc(e.carName)}</b>${e.byName ? ' · gönderen ' + esc(e.byName) : ''} · ${fmtDate(e.submitted)}</p>
      ${st === 'rejected' && e.reviewNote ? `<p class="cp-why">Öğretmenin notu: ${esc(e.reviewNote)}</p>` : ''}
      ${st === 'pending' ? '<p class="ca-note">Öğretmen onaylayınca bildirim alacaksın.</p>' : ''}
      ${st === 'rejected' && c.status === 'open' ? '<p class="ca-note">Arabanı düzeltip yeniden gönderebilirsin.</p>' : ''}
      ${st === 'ok' && c.status !== 'finished' ? `<p class="ca-note">${c.status === 'running' ? 'Yarış başladı. Sonuçlar yayınlanınca sıranı göreceksin.' : 'Yarış günü bekleniyor.'}</p>` : ''}
    </div>`;
  }
  /** öğretmenin kurallarını okunur satırlara çevirir */
  function ruleLines(c) {
    const r = c.rules || {}, out = [];
    if (r.parts && r.parts.length) out.push(`Zorunlu parçalar: <b>${r.parts.map(partName).map(esc).join(', ')}</b>`);
    if (r.mustFinish) out.push('Araç, göndermeden önce deneme koşusunda <b>pisti bitirmeli</b>.');
    if (r.maxHits) out.push(`Deneme koşusunda en fazla <b>${r.maxHits} çarpma</b>.`);
    return out;
  }
  /** senkron kontroller: devre/kod + zorunlu parçalar */
  function syncChecks(c, snap) {
    const items = [];
    const bad = C.check(snap);
    items.push({ ok: !bad, label: 'Devre ve kod çalışıyor', detail: bad });
    const have = new Set(((snap.hw && snap.hw.parts) || []).map((p) => p.type));
    for (const t of (c.rules && c.rules.parts) || []) items.push({ ok: have.has(t), label: `${partName(t)} takılı`, detail: have.has(t) ? '' : `${partName(t)} bu yarışmada zorunlu. Araba Yap bölümünde ekle ve kablola.` });
    return items;
  }

  /** Katıl penceresi: araba seç (ya da yeni oluştur) → kurallar ✓ → gönder */
  RR.joinComp = (c, preselect) => {
    const old = document.querySelector('.jm'); if (old) old.remove();
    const cars = C.carProjects();
    const r = c.rules || {};
    const needTrial = !!(r.mustFinish || r.maxHits);
    const st = { pid: preselect && cars.some((p) => p.id === preselect) ? preselect : (cars[0] && cars[0].id), trial: null, running: false, token: 0 };
    const root = document.createElement('div');
    root.className = 'jm'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', 'jmTitle');
    document.body.appendChild(root);
    const prevFocus = document.activeElement;
    const close = () => { st.token++; document.removeEventListener('keydown', onKey); root.remove(); if (prevFocus && prevFocus.isConnected) prevFocus.focus(); };
    const onKey = (ev) => { if (ev.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    root.addEventListener('mousedown', (ev) => { if (ev.target === root) close(); });

    const draw = () => {
      const p = cars.find((x) => x.id === st.pid);
      const snap = p ? C.snapshot(p) : null;
      const items = snap ? syncChecks(c, snap) : [];
      const syncOk = items.every((i) => i.ok);
      if (snap && needTrial) {
        if (!syncOk) items.push({ ok: false, label: 'Deneme koşusu', detail: 'Önce yukarıdaki sorunları düzelt.' });
        else if (st.running) items.push({ ok: null, label: `Deneme koşusu yapılıyor… %${Math.round((st.trial && st.trial.pct || 0) * 100)}` });
        else if (st.trial && st.trial.done) {
          const t = st.trial.res;
          if (r.mustFinish) items.push({ ok: t.finished, label: t.finished ? `Pisti bitirdi · ${fmtT(t.total)}` : 'Pisti bitiremedi', detail: t.finished ? '' : (t.dq || 'Araç turları tamamlayamadı') + `. Gittiği yol %${Math.round(t.pct * 100)}. Kodunu antrenman pistinde dene.` });
          if (r.maxHits) items.push({ ok: t.hits <= r.maxHits, label: `Çarpma: ${t.hits} / en fazla ${r.maxHits}`, detail: t.hits <= r.maxHits ? '' : 'Çok fazla çarpıyor. Hızı düşür ya da sensörü kullan.' });
        }
      }
      const allOk = !!snap && items.length > 0 && items.every((i) => i.ok === true);
      const lines = ruleLines(c);
      root.innerHTML = `<div class="jm-box">
        <header class="jm-head"><div><h2 id="jmTitle">${esc(c.name)} · katıl</h2><p class="cp-meta">${esc(c.roomName)} · ${c.laps} tur · ${KIND[c.kind]} · çarpma +${c.hitPen} sn</p></div><button type="button" class="jm-x" id="jmClose" aria-label="Kapat">×</button></header>
        <section class="jm-sec"><h3><span>1</span>Arabanı seç</h3>
          ${cars.length ? `<div class="jm-cars" role="radiogroup" aria-label="Araba projelerin">${cars.map((x) => `<button type="button" role="radio" aria-checked="${x.id === st.pid}" class="jm-car ${x.id === st.pid ? 'on' : ''}" data-pid="${x.id}"><b>${esc(x.name)}</b><span>${esc((RR.CAR_TYPES[x.sub] || {}).name || 'Araba')}</span></button>`).join('')}</div>` : '<p class="ca-note">Henüz araba projen yok. Aşağıdan yeni bir araba oluştur.</p>'}
          <div class="jm-new"><label class="ca-field">Yeni araba oluştur<input id="jmNewName" maxlength="32" placeholder="ör. Şimşek" /></label><button type="button" class="mini-btn" id="jmNew">Oluştur ve garaja git</button></div>
          <p class="ca-note">Yeni arabayı garajda kurup programladıktan sonra üstteki “Yarışmaya gönder” bandıyla buraya dönersin.</p>
        </section>
        <section class="jm-sec"><h3><span>2</span>Kurallara uyuyor mu?</h3>
          ${lines.length ? `<ul class="jm-rules">${lines.map((l) => `<li>${l}</li>`).join('')}</ul>` : '<p class="ca-note">Öğretmen ek kural koymadı. Devre ve kodun çalışması yeterli.</p>'}
          ${snap ? `<ul class="jm-checks">${items.map((i) => `<li class="${i.ok === true ? 'ok' : i.ok === false ? 'bad' : 'wait'}"><span aria-hidden="true">${i.ok === true ? '✓' : i.ok === false ? '✗' : '…'}</span><div><b>${i.label}</b>${i.detail ? `<p>${esc(i.detail)}</p>` : ''}</div></li>`).join('')}</ul>
            ${!allOk && p ? `<a class="mini-btn" href="#/garaj/${p.id}" id="jmFix">Garajda düzelt</a>` : ''}` : ''}
        </section>
        <section class="jm-sec"><h3><span>3</span>Gönder</h3>
          <label class="ca-field">Aracının adı<input id="jmName" maxlength="24" placeholder="ör. Şimşek-1" value="${esc((p && (C.carName(p.id) || (c.myEntry && c.myEntry.carName))) || '')}"/></label>
          <div class="cp-actions"><button type="button" class="ca-go" id="jmSend" ${allOk ? '' : 'disabled'}>${allOk ? 'Gönder (öğretmen onayına)' : 'Kurallar tamamlanınca gönderebilirsin'}</button></div>
          <div class="acc-err" id="jmErr" role="alert"></div>
        </section>
      </div>`;
      bind(p, snap);
      if (p && needTrial && syncOk && !st.running && !(st.trial && st.trial.pid === p.id)) runTrial(p, snap);
    };
    const runTrial = async (p, snap) => {
      const token = ++st.token;
      st.running = true; st.trial = { pid: p.id, pct: 0 }; draw();
      let last = 0;
      const res = await C.runEntry({ id: 0, car_name: 'deneme', snapshot: snap }, c, 0, (pct) => { if (token !== st.token) return; st.trial.pct = pct; const t = performance.now(); if (t - last > 200) { last = t; draw(); } });
      if (token !== st.token) return;
      st.running = false; st.trial = { pid: p.id, done: true, res }; draw();
    };
    const bind = (p, snap) => {
      root.querySelector('#jmClose').onclick = close;
      root.querySelectorAll('[data-pid]').forEach((b) => (b.onclick = () => { st.token++; st.running = false; st.trial = null; st.pid = b.dataset.pid; draw(); }));
      root.querySelector('#jmNew').onclick = () => {
        const name = root.querySelector('#jmNewName').value.trim() || c.name + ' arabası';
        const np = RR.Projects.create({ kind: 'car', sub: ROOM_SUB[c.room] || 'line', name });
        S.set('comp_target', { id: c.id, name: c.name });
        close();
        location.hash = '#/garaj/' + np.id;
      };
      const fix = root.querySelector('#jmFix');
      if (fix) fix.onclick = () => { S.set('comp_target', { id: c.id, name: c.name }); close(); };
      const send = root.querySelector('#jmSend');
      if (send) send.onclick = async () => {
        const err = root.querySelector('#jmErr'); err.textContent = '';
        const name = root.querySelector('#jmName').value.trim();
        if (name.length < 2) { err.textContent = 'Aracına en az 2 harfli bir ad ver.'; return; }
        S.set('car_name_' + p.id, name);
        const t = st.trial && st.trial.res;
        if (t) snap.trial = { finished: t.finished, total: t.total || 0, hits: t.hits || 0, pct: t.pct || 0 };
        send.disabled = true; send.textContent = 'Gönderiliyor…';
        try {
          const { comp } = await call('entry_submit', { compId: c.id, carName: name, snapshot: snap });
          S.del ? S.del('comp_target') : S.set('comp_target', null);
          if (studentCache) studentCache.comps = studentCache.comps.map((x) => (x.id === comp.id ? comp : x));
          RR.toast(`${name} gönderildi. Öğretmen onaylayınca bildirim alacaksın.`, 'ok');
          close();
          if ($('cpsList') && studentCache) drawStudent($('cpsList'));
        } catch (e) { err.textContent = e.message; send.disabled = false; send.textContent = 'Gönder (öğretmen onayına)'; }
      };
      if (!root.contains(document.activeElement)) (root.querySelector('.jm-car.on') || root.querySelector('#jmNewName')).focus();
    };
    draw();
  };

  /* Garajda yarışma için hazırlanan öğrenciye bant: "Yarışmaya gönder" */
  function compBanner() {
    let bar = document.getElementById('compBar');
    const tgt = S.get('comp_target', null);
    const inGarage = /^#\/(garaj|montaj)/.test(location.hash);
    if (!tgt || !inGarage) { if (bar) bar.remove(); return; }
    if (!bar) { bar = document.createElement('div'); bar.id = 'compBar'; bar.className = 'comp-bar'; bar.setAttribute('role', 'region'); bar.setAttribute('aria-label', 'Yarışma hazırlığı'); document.body.appendChild(bar); }
    bar.innerHTML = `<span><b>${esc(tgt.name)}</b> için hazırlanıyorsun</span><button type="button" class="mini-btn accent" id="compBarGo">Yarışmaya gönder</button><button type="button" class="jm-x" id="compBarX" aria-label="Bandı kapat">×</button>`;
    $('compBarX').onclick = () => { S.set('comp_target', null); bar.remove(); };
    $('compBarGo').onclick = async () => {
      const g = RR.app && RR.app.garage;
      if (g && g.codeLoaded && g.save) g.save();
      const pid = g && g.pkey;
      try {
        const d = await call('comps');
        const c = d.comps.find((x) => x.id === tgt.id);
        if (!c) { RR.toast('Bu yarışma artık yok.', 'err'); S.set('comp_target', null); bar.remove(); return; }
        location.hash = '#/yarismalar';
        setTimeout(() => RR.joinComp(c, pid), 400);
      } catch (e) { RR.toast(e.message, 'err'); }
    };
  }
  window.addEventListener('hashchange', compBanner);
  document.addEventListener('DOMContentLoaded', () => setTimeout(compBanner, 600));

  /* ================= Bildirimler (zil) ================= */
  const N = { items: [], unread: 0, timer: 0 };
  async function loadNotifs() {
    const u = RR.Account && RR.Account.current();
    const btn = $('notifBtn');
    if (!btn) return;
    if (!u || !u.cloud) { btn.hidden = true; return; }
    btn.hidden = false;
    try { const d = await call('notifs'); N.items = d.items; N.unread = d.unread; } catch { return; }
    const n = btn.querySelector('.nb-count');
    n.textContent = N.unread > 9 ? '9+' : N.unread; n.hidden = !N.unread;
    btn.setAttribute('aria-label', N.unread ? `Bildirimler, ${N.unread} okunmamış` : 'Bildirimler');
  }
  RR.loadNotifs = loadNotifs;
  function togglePanel() {
    let pnl = $('notifPanel');
    const btn = $('notifBtn');
    if (pnl) { pnl.remove(); btn.setAttribute('aria-expanded', 'false'); return; }
    pnl = document.createElement('div');
    pnl.id = 'notifPanel'; pnl.className = 'nb-panel'; pnl.setAttribute('role', 'region'); pnl.setAttribute('aria-label', 'Bildirimler');
    pnl.innerHTML = `<div class="nb-head"><b>Bildirimler</b></div>${N.items.length ? `<ul>${N.items.map((n) => `<li class="${n.seen ? '' : 'new'}"><a href="${esc(n.link || '#/yarismalar')}"><span>${esc(n.text)}</span><time>${fmtDate(n.created)}</time></a></li>`).join('')}</ul>` : '<p class="ca-note">Henüz bildirim yok. Yarışmaya araç gönderince öğretmenin kararı burada görünür.</p>'}`;
    document.body.appendChild(pnl);
    const r = btn.getBoundingClientRect();
    pnl.style.top = r.bottom + 8 + 'px'; pnl.style.right = Math.max(8, innerWidth - r.right) + 'px';
    btn.setAttribute('aria-expanded', 'true');
    pnl.querySelectorAll('a').forEach((a) => (a.onclick = () => togglePanel()));
    if (N.unread) call('notifs_seen', {}).then(() => { N.unread = 0; N.items.forEach((n) => (n.seen = true)); const c = btn.querySelector('.nb-count'); c.hidden = true; btn.setAttribute('aria-label', 'Bildirimler'); }).catch(() => {});
  }
  document.addEventListener('DOMContentLoaded', () => {
    const btn = $('notifBtn');
    if (!btn) return;
    btn.onclick = (ev) => { ev.stopPropagation(); togglePanel(); };
    document.addEventListener('click', (ev) => { const p = $('notifPanel'); if (p && !p.contains(ev.target)) { p.remove(); btn.setAttribute('aria-expanded', 'false'); } });
    document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && $('notifPanel')) { $('notifPanel').remove(); btn.setAttribute('aria-expanded', 'false'); btn.focus(); } });
    clearInterval(N.timer);
    N.timer = setInterval(() => { if (!document.hidden) loadNotifs(); }, 60000);
  });

  /* ================= Öğrenci: Hesabım → Yarışmalar ================= */
  let studentCache = null;
  /* Hesabım sayfasında kısa özet: asıl liste Yarışmalar sayfasında */
  RR.renderStudentComps = async (el) => {
    if (!el) return;
    let n = 0, mine = 0;
    try { const d = await call('comps'); n = d.comps.filter((c) => c.status === 'open').length; mine = d.comps.filter((c) => c.myEntry).length; } catch { /* sessiz */ }
    el.innerHTML = `<a class="cp-teaser" href="#/yarismalar"><div><b>Yarışmalar</b><span>${n ? `${n} yarışma araç kabul ediyor` : 'Şu an açık yarışma yok'}${mine ? ` · ${mine} yarışmada aracın var` : ''}</span></div><span class="mini-btn accent">Yarışmalara git</span></a>`;
  };

  /* Yarışmalar sayfası (#/yarismalar): herkes görür; göndermek için giriş gerekir */
  RR.renderCompsPage = async (el) => {
    if (!el) return;
    el.innerHTML = `<div class="cps"><header class="cps-top"><div><h1>Yarışmalar</h1><p class="cp-meta">Öğretmenlerin açtığı gerçek yarışmalar. Arabanı gönder, sonuç yayınlanınca sıranı gör.</p></div>
      <a class="big-btn" href="#/yaris">Antrenman pistinde dene</a></header><div id="cpsList"><p class="ca-note">Yükleniyor…</p></div></div>`;
    try { studentCache = await call('comps'); } catch (e) { $('cpsList').innerHTML = `<p class="acc-err">${esc(e.message)}</p>`; return; }
    drawStudent($('cpsList'));
  };

  /* Ana sayfa: son gerçek yarışmanın podyumu ve açık yarışmalar (sahte TV yerine) */
  RR.renderHomeResults = async (el) => {
    if (!el) return;
    el.dataset.mode = 'results';
    if (!el.dataset.ready) { el.innerHTML = '<div class="hr-card"><p class="ca-note">Yarışmalar yükleniyor…</p></div>'; el.dataset.ready = '1'; }
    let comps = [];
    try { comps = (await call('comps')).comps.filter((c) => c.status !== 'draft'); } catch { /* sunucu yoksa boş göster */ }
    const done = comps.filter((c) => c.status === 'finished').sort((a, b) => b.finished - a.finished);
    const open = comps.filter((c) => c.status === 'open' && !(c.closes && Date.now() > c.closes));
    let podium = '';
    if (done.length) {
      try {
        const { board } = await call('comp_board', null, '&id=' + done[0].id);
        const top = board.filter((r) => r.finished).slice(0, 3);
        podium = `<div class="hr-block"><div class="hr-label">Son yarışma · ${esc(done[0].name)}</div>
          ${top.length ? `<ol class="hr-pod">${top.map((r) => `<li class="p${r.rank}"><span class="hr-rank">${r.rank}</span><div><b>${esc(r.car)}</b><span>${esc(r.owner)}</span></div><span class="mono">${fmtT(r.total)}</span></li>`).join('')}</ol>` : '<p class="ca-note">Bu yarışmayı bitiren araç olmadı.</p>'}</div>`;
      } catch { /* */ }
    }
    const openHtml = open.length ? `<div class="hr-block"><div class="hr-label">Araç kabul eden yarışmalar</div><ul class="hr-open">${open.slice(0, 3).map((c) => `<li><a href="#/yarismalar"><b>${esc(c.name)}</b><span>${esc(c.roomName)} · ${KIND[c.kind]}${c.closes ? ' · son ' + fmtDate(c.closes) : ''}</span></a></li>`).join('')}</ul></div>` : '';
    el.innerHTML = `<div class="hr-card">
      <div class="hr-head"><h2>Yarışmalar</h2><a class="mini-btn" href="#/yarismalar">Tümünü gör</a></div>
      ${podium || openHtml ? podium + openHtml : `<div class="hr-empty"><b>Henüz yarışma yok</b><p>Öğretmenin yarışma açınca burada görünecek. Şimdilik arabanı kur ve antrenman pistinde dene.</p><div class="cp-actions"><a class="mini-btn accent" href="#/garaj">Araba yap</a><a class="mini-btn" href="#/yaris">Antrenman pisti</a></div></div>`}
    </div>`;
  };

  /* Ana sayfa tanıtım videosu: yalnızca giriş yapmamış ziyaretçiye. Sessiz otomatik oynar (altyazılı), sesi açma düğmesi var. */
  RR.renderHomeVideo = (el) => {
    if (!el) return;
    if (el.dataset.mode === 'video') return; // her renderHome'da videoyu baştan başlatma
    el.dataset.mode = 'video'; el.dataset.ready = '';
    el.innerHTML = `<div class="hv">
      <video id="hvVideo" src="assets/video/aybu-robot-tanitim.mp4?v=1" poster="assets/video/aybu-robot-tanitim.jpg?v=1" autoplay muted loop playsinline preload="metadata" aria-label="AYBÜ Robot Atölyesi tanıtım videosu: araba kur, bloklarla kodla, antrenman pistinde dene, yarışmaya gönder"></video>
      <button type="button" class="hv-sound" id="hvSound" aria-pressed="false">Sesi aç</button>
    </div>`;
    const v = el.querySelector('#hvVideo'), b = el.querySelector('#hvSound');
    b.onclick = () => { v.muted = !v.muted; if (!v.muted && v.paused) v.play().catch(() => {}); b.textContent = v.muted ? 'Sesi aç' : 'Sesi kapat'; b.setAttribute('aria-pressed', String(!v.muted)); };
    // hareket azaltma tercihinde otomatik oynatma yok
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) { v.removeAttribute('autoplay'); v.pause(); v.controls = true; }
  };

  function drawStudent(el) {
    const u = RR.Account.current();
    const cloud = !!(u && u.cloud);
    const isTeam = !!(u && u.team);
    const comps = studentCache.comps.filter((c) => c.status !== 'draft');
        const card = (c) => {
      const fits = (c.kind === 'team') === isTeam;
      const late = c.closes && Date.now() > c.closes;
      const e = c.myEntry;
      const open = c.status === 'open' && !late;
      let body = '';
      if (c.status === 'finished') {
        body = e && e.result && e.status === 'ok' ? `<div class="cp-res"><b>${e.result.finished ? e.result.rank + '. sıra' : 'Bitiremedi'}</b><span>${e.result.finished ? 'Toplam ' + fmtT(e.result.total) : esc(e.result.dq || '')}</span></div>` : '';
        body += `<button type="button" class="mini-btn" data-board="${c.id}">Sonuç tablosunu gör</button><div class="cp-board" id="cpBoard${c.id}"></div>`;
      } else if (!cloud) {
        body = open ? `<a class="ca-go cp-join" href="#/hesap">Katılmak için giriş yap</a>` : '<p class="ca-note">Gönderim kapandı. Sonuçlar yayınlanınca burada görünecek.</p>';
      } else if (!fits) {
        body = `<p class="ca-note">Bu yarışma ${c.kind === 'team' ? 'takımlar' : 'bireysel hesaplar'} için. ${c.kind === 'team' ? 'Takım hesabınla' : 'Bireysel hesabınla'} girip katılabilirsin.</p>`;
      } else {
        if (e) body += entryState(e, c);
        if (open) body += `<div class="cp-actions"><button type="button" class="ca-go cp-join" data-join="${c.id}">${e ? 'Aracı değiştir' : 'Katıl'}</button>${e ? `<button type="button" class="mini-btn" data-withdraw="${c.id}">Geri çek</button>` : ''}</div>`;
        else if (!e) body += `<p class="ca-note">${c.status === 'running' ? 'Yarış başladı.' : 'Gönderim kapandı.'}</p>`;
      }
      return `<article class="cp-card ${c.status}" id="cpCard${c.id}">
        <div class="cp-card-top"><div><h3>${esc(c.name)}</h3><div class="cp-meta">${esc(c.roomName)} · ${c.laps} tur · ${KIND[c.kind]} · ${c.entries} araç</div></div><span class="cp-chip ${late && c.status === 'open' ? 'closed' : c.status}">${STATUS[late && c.status === 'open' ? 'closed' : c.status]}</span></div>
        ${rulesHtml(c)}
        ${c.closes && c.status === 'open' ? `<p class="cp-meta">Son gönderim: <b>${fmtDate(c.closes)}</b></p>` : ''}
        ${c.raceAt && c.status !== 'finished' ? `<p class="cp-meta">Yarış günü: <b>${fmtDate(c.raceAt)}</b></p>` : ''}
        ${body}</article>`;
    };
    const isOpen = (c) => c.status === 'open' && !(c.closes && Date.now() > c.closes);
    const groups = [
      ['Araç kabul ediyor', comps.filter(isOpen)],
      ['Yarış başladı / sonuç bekleniyor', comps.filter((c) => c.status !== 'finished' && !isOpen(c))],
      ['Bitti', comps.filter((c) => c.status === 'finished')],
    ].filter(([, list]) => list.length);
    el.innerHTML = comps.length
      ? `${cloud ? `<p class="cp-meta cps-who">${isTeam ? `<b>${esc(u.team.name)}</b> takımıyla katılırsın: herhangi bir üye gönderebilir. Takım yarışmalarına gönderebilirsin.` : 'Bireysel hesapla katılırsın: bireysel yarışmalara gönderebilirsin.'}</p>` : ''}
        ${groups.map(([t, list]) => `<section class="cp-sec"><div class="cp-head"><h2>${t}</h2><span class="cp-meta">${list.length} yarışma</span></div><div class="cp-grid">${list.map(card).join('')}</div></section>`).join('')}`
      : `<div class="cps-empty"><h2>Henüz yarışma yok</h2><p>Öğretmenin bir yarışma açınca burada görünecek. O zamana kadar arabanı hazırla ve antrenman pistinde dene.</p><div class="cp-actions"><a class="mini-btn accent" href="#/garaj">Araba yap</a><a class="mini-btn" href="#/yaris">Antrenman pisti</a></div></div>`;

    el.querySelectorAll('[data-join]').forEach((b) => (b.onclick = () => RR.joinComp(studentCache.comps.find((x) => x.id === +b.dataset.join))));
    el.querySelectorAll('[data-withdraw]').forEach((b) => (b.onclick = async () => {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Emin misin?'; return; }
      try { const { comp } = await call('entry_withdraw', { compId: +b.dataset.withdraw }); studentCache.comps = studentCache.comps.map((x) => (x.id === comp.id ? comp : x)); drawStudent(el); }
      catch (e) { RR.toast(e.message, 'err'); }
    }));
    el.querySelectorAll('[data-board]').forEach((b) => (b.onclick = async () => {
      const box = $('cpBoard' + b.dataset.board);
      try { const { board } = await call('comp_board', null, '&id=' + b.dataset.board); box.innerHTML = boardTable(board); b.remove(); }
      catch (e) { box.innerHTML = `<p class="acc-err">${esc(e.message)}</p>`; }
    }));
  }

  /** öğretmenin koyduğu kurallar: öğrenci göndermeden önce görür */
  function rulesHtml(c) {
    const auto = c.laps * 75 + 30;
    return `<details class="cp-rules"><summary>Kurallar</summary><ul>
      <li><b>${esc(c.roomName)}</b> pistinde <b>${c.laps} tur</b>, zamana karşı: her araç tek başına koşar.</li>
      <li>Her çarpma <b>+${c.hitPen} sn</b> ceza. Sıralama toplam süreye (süre + ceza) göre.</li>
      ${c.raceAt ? `<li>Yarış günü <b>${fmtDate(c.raceAt)}</b>: öğretmen araçları sınıfta sırayla koşturur.</li>` : ''}
      <li>Süre sınırı <b>${c.timeLimit || auto} sn</b>. Bitiremeyen araçlar gittikleri yola göre sıralanır.</li>
      ${ruleLines(c).map((l) => `<li>${l}</li>`).join('')}
      <li>${c.kind === 'team' ? 'Yalnızca takımlar katılır; takımdan bir üye gönderir.' : 'Yalnızca bireysel hesaplar katılır.'} Son gönderilen araç geçerlidir; öğretmen onaylayınca yarışa girer.</li>
    </ul>${c.note ? `<p class="cp-note">${esc(c.note).replace(/\n/g, '<br>')}</p>` : ''}</details>`;
  }

  /** sıralama tablosu (öğrenci ve yönetim ortak) */
  function boardTable(rows) {
    if (!rows.length) return '<p class="ca-note">Sonuç yok.</p>';
    return `<div class="cp-table-wrap"><table class="cp-table"><thead><tr><th>Sıra</th><th>Araç</th><th>Takım / kişi</th><th>Toplam</th></tr></thead><tbody>
      ${rows.map((r) => `<tr class="${r.rank <= 3 && r.finished ? 'pod p' + r.rank : ''}"><td class="cp-rank">${r.rank}</td><td><b>${esc(r.car)}</b></td><td>${esc(r.owner)}</td>
        <td class="mono" title="${r.finished ? 'süre ' + fmtT(r.time) + ' + ceza ' + r.pen + ' sn' : ''}"><b>${r.finished ? fmtT(r.total) : 'Bitiremedi'}</b></td></tr>`).join('')}
    </tbody></table></div>`;
  }

  /* ================= Yönetim paneli (#/yonetim) ================= */
  // Sekmeler: Takvim · Yarışmalar · Yeni yarışma (4 adım) · Öğretmenler (yalnız yönetici). Yarış günü ekranı tam ekran açılır.
  const A = { data: null, tab: 'cal', open: null, entries: null, results: null, editing: null, wiz: null, teachers: null, month: null };
  const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const DAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
  const STEPS = ['Ad ve katılımcılar', 'Pist ve kurallar', 'Tarihler', 'Görev ve onay'];
  const toLocal = (t) => (t ? new Date(t - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');
  const fromLocal = (s) => (s ? new Date(s).getTime() : 0);
  const dayKey = (t) => { const d = new Date(t); return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); };
  const hhmm = (t) => new Date(t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  const blank = () => ({ name: '', room: 'oda1', laps: 3, hitPen: 2, timeLimit: 0, kind: '', closes: 0, raceAt: 0, note: '', rules: { parts: [], mustFinish: false, maxHits: 0 } });
  const RULE_PARTS = ['ir3', 'hcsr04', 'irobs', 'servo', 'hc05', 'mpu6050', 'ldr', 'buzzer', 'led', 'lcd'];

  RR.renderAdmin = async (el) => {
    el.innerHTML = '<div class="adm"><p class="ca-note">Yükleniyor…</p></div>';
    const u = RR.Account.current();
    if (!u || !u.cloud) { el.innerHTML = `<div class="adm"><h1>Yönetim paneli</h1><p class="ca-note">Öğretmen ya da yönetici hesabınla <a href="#/hesap">giriş yap</a>.</p></div>`; return; }
    try { A.data = await call('comps'); } catch (e) { el.innerHTML = `<div class="adm"><p class="acc-err">${esc(e.message)}</p></div>`; return; }
    if (!A.data.role) { el.innerHTML = `<div class="adm"><h1>Yönetim paneli</h1><p class="ca-note">Bu bölüm öğretmen ve yöneticiler içindir. Öğretmen hesabı için okulunun yöneticisine başvur.</p></div>`; return; }
    if (A.data.role === 'admin') { try { A.teachers = (await call('teachers')).teachers; } catch { A.teachers = []; } }
    if (!A.month) { const d = new Date(); A.month = new Date(d.getFullYear(), d.getMonth(), 1); }
    if (!A.data.comps.length && A.tab === 'cal') A.tab = 'new';
    drawAdmin(el);
  };

  /* ---------- Takvim ---------- */
  function events() {
    const out = [];
    for (const c of A.data.comps) {
      if (c.raceAt) out.push({ t: c.raceAt, type: 'race', c });
      if (c.closes && c.status !== 'finished') out.push({ t: c.closes, type: 'close', c });
    }
    return out.sort((a, b) => a.t - b.t);
  }
  function calHtml() {
    const m = A.month, y = m.getFullYear(), mo = m.getMonth();
    const start = new Date(y, mo, 1 - ((m.getDay() + 6) % 7)); // haftanın pazartesisi
    const evs = events(), byDay = new Map();
    evs.forEach((e) => { const k = dayKey(e.t); if (!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(e); });
    const today = dayKey(Date.now());
    let cells = '';
    for (let i = 0; i < 42; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      if (i >= 35 && d.getMonth() !== mo) break; // son satır tamamen sonraki ayda ise çizme
      const list = byDay.get(dayKey(d)) || [];
      cells += `<div class="cal-day ${d.getMonth() !== mo ? 'out' : ''} ${dayKey(d) === today ? 'today' : ''}">
        <span class="cal-n">${d.getDate()}</span>
        ${list.slice(0, 3).map((e) => `<button type="button" class="cal-ev ${e.type} ${e.c.status === 'draft' ? 'draft' : ''}" data-go="${e.c.id}" title="${e.type === 'race' ? 'Yarış günü' : 'Son gönderim'} · ${esc(e.c.name)} · ${hhmm(e.t)}"><span>${e.type === 'race' ? 'Yarış' : 'Son gün'}</span> ${esc(e.c.name)}</button>`).join('')}
        ${list.length > 3 ? `<span class="cal-more">+${list.length - 3} daha</span>` : ''}
      </div>`;
    }
    const now = new Date(); now.setHours(0, 0, 0, 0);
    const next = evs.filter((e) => e.t >= now.getTime() && e.c.status !== 'finished').slice(0, 8);
    const undated = A.data.comps.filter((c) => !c.raceAt && c.status !== 'finished');
    return `<div class="cal-wrap">
      <section class="cal" aria-label="Yarışma takvimi">
        <div class="cal-head">
          <h2>${MONTHS[mo]} ${y}</h2>
          <div class="cal-nav"><button type="button" class="mini-btn" data-month="-1" aria-label="Önceki ay">‹</button><button type="button" class="mini-btn" data-month="0">Bugün</button><button type="button" class="mini-btn" data-month="1" aria-label="Sonraki ay">›</button></div>
        </div>
        <div class="cal-grid">${DAYS.map((d) => `<div class="cal-dow">${d}</div>`).join('')}${cells}</div>
        <div class="cal-key"><span class="k race"></span>Yarış günü <span class="k close"></span>Son gönderim <span class="k draft"></span>Taslak</div>
      </section>
      <aside class="cal-side">
        <h2 class="adm-h">Yaklaşanlar</h2>
        ${next.length ? `<ol class="cal-next">${next.map((e) => { const d = new Date(e.t); return `<li><button type="button" data-go="${e.c.id}">
            <span class="cal-date"><b>${d.getDate()}</b>${MONTHS[d.getMonth()].slice(0, 3)}</span>
            <span class="cal-txt"><b>${esc(e.c.name)}</b><span>${e.type === 'race' ? 'Yarış günü' : 'Son gönderim'} · ${hhmm(e.t)} · ${e.c.entries} araç</span></span>
            <span class="cp-chip ${e.c.status}">${STATUS[e.c.status]}</span></button></li>`; }).join('')}</ol>` : '<p class="ca-note">Yaklaşan tarih yok.</p>'}
        ${undated.length ? `<div class="cal-undated"><b>${undated.length} yarışmanın yarış günü yok</b><p>Takvimde görünmesi için tarih ekle:</p><ul>${undated.map((c) => `<li><button type="button" class="link-btn" data-edit="${c.id}">${esc(c.name)}</button></li>`).join('')}</ul></div>` : ''}
        <button type="button" class="ca-go cal-new" data-tab="new">Yeni yarışma planla</button>
      </aside>
    </div>`;
  }

  /* ---------- Yeni yarışma / düzenle: 4 adım ---------- */
  function startWizard(c) {
    A.editing = c ? c.id : null;
    A.wiz = { step: 1, v: c ? { name: c.name, room: c.room, laps: c.laps, hitPen: c.hitPen, timeLimit: c.timeLimit, kind: c.kind, closes: c.closes, raceAt: c.raceAt || 0, note: c.note, status: c.status, rules: { parts: [...((c.rules || {}).parts || [])], mustFinish: !!(c.rules || {}).mustFinish, maxHits: (c.rules || {}).maxHits || 0 } } : blank() };
  }
  function wizHtml() {
    if (!A.wiz) startWizard(null);
    const { step, v } = A.wiz, rooms = A.data.rooms, ed = !!A.editing;
    const stepper = `<ol class="wiz-steps">${STEPS.map((s, i) => `<li class="${i + 1 === step ? 'on' : i + 1 < step ? 'done' : ''}"><button type="button" data-step="${i + 1}" ${ed || i + 1 < step ? '' : 'disabled'} ${i + 1 === step ? 'aria-current="step"' : ''}><span>${i + 1}</span>${s}</button></li>`).join('')}</ol>`;
    let body = '';
    if (step === 1) body = `
      <label class="ca-field">Yarışmanın adı<input id="afName" maxlength="60" value="${esc(v.name)}" placeholder="ör. Aralık Kupası"/></label>
      <div class="ca-field">Kimler yarışacak?<div class="ca-seg adm-seg" role="radiogroup">${Object.entries(KIND).map(([k, n]) => `<button type="button" role="radio" aria-checked="${k === v.kind}" class="${k === v.kind ? 'on' : ''}" data-kind="${k}">${n === 'Takım' ? 'Takımlar' : 'Bireysel öğrenciler'}</button>`).join('')}</div><span class="muted">Takımlar yalnızca takımlarla, bireysel öğrenciler yalnızca bireysellerle yarışır.</span></div>`;
    if (step === 2) body = `
      <div class="ca-field">Pist<div class="wiz-rooms" role="radiogroup">${Object.entries(rooms).map(([k, n]) => `<button type="button" role="radio" aria-checked="${k === v.room}" class="${k === v.room ? 'on' : ''}" data-room="${k}"><b>${esc(n)}</b><span>${k === 'oda1' ? 'Çizgi izleme, köprülü sekiz' : k === 'oda2' ? 'Engelden kaçma, mesafe sensörü' : 'Düz hızlanma, kısa tur'}</span></button>`).join('')}</div></div>
      <div class="adm-row">
        <label class="ca-field">Tur sayısı<select id="afLaps">${[1, 2, 3, 4, 5].map((n) => `<option ${n === v.laps ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label class="ca-field">Çarpma cezası (sn)<input id="afPen" type="number" min="0" max="10" step="0.5" value="${v.hitPen}"/></label>
      </div>
      <label class="ca-field">Süre sınırı (sn) <span class="muted">boş bırakırsan ${v.laps * 75 + 30} sn</span><input id="afLimit" type="number" min="30" max="900" step="10" value="${v.timeLimit || ''}" placeholder="${v.laps * 75 + 30}"/></label>
      <fieldset class="wiz-rules"><legend>Gönderme kuralları <span class="muted">öğrenci bunlara uymadan gönderemez</span></legend>
        <div class="ca-field">Zorunlu parçalar<div class="wiz-parts">${RULE_PARTS.map((t) => `<label class="adm-check"><input type="checkbox" data-rpart="${t}" ${v.rules.parts.includes(t) ? 'checked' : ''}/> ${esc(partName(t))}</label>`).join('')}</div></div>
        <label class="adm-check"><input type="checkbox" id="afMust" ${v.rules.mustFinish ? 'checked' : ''}/> Araç göndermeden önce deneme koşusunda pisti bitirmeli</label>
        <label class="ca-field">Deneme koşusunda en fazla çarpma <span class="muted">boş = sınır yok</span><input id="afHits" type="number" min="0" max="50" step="1" value="${v.rules.maxHits || ''}" placeholder="sınır yok"/></label>
      </fieldset>`;
    if (step === 3) body = `
      <label class="ca-field">Son gönderim <span class="muted">boşsa sen kapatana kadar açık</span><input id="afCloses" type="datetime-local" value="${toLocal(v.closes)}"/></label>
      <label class="ca-field">Yarış günü <span class="muted">takvimde görünür, öğrenciler de görür</span><input id="afRace" type="datetime-local" value="${toLocal(v.raceAt)}"/></label>
      <p class="ca-note">Yarış günü sınıfta Yarış günü ekranını açıp araçları sırayla koşturursun. Son gönderim, yarış gününden önce olmalı.</p>`;
    if (step === 4) body = `
      <label class="ca-field">Görev ve kurallar <span class="muted">öğrenciler görür</span><textarea id="afNote" maxlength="1200" rows="4" placeholder="ör. Çizgiyi izleyerek 3 tur at. Mesafe sensörü zorunlu. 6-A ve 6-B sınıfları için.">${esc(v.note)}</textarea></label>
      <dl class="wiz-sum">
        <div><dt>Ad</dt><dd>${esc(v.name) || '—'}</dd></div>
        <div><dt>Katılımcılar</dt><dd>${v.kind ? (v.kind === 'team' ? 'Takımlar' : 'Bireysel öğrenciler') : '—'}</dd></div>
        <div><dt>Pist</dt><dd>${esc(rooms[v.room])} · ${v.laps} tur</dd></div>
        <div><dt>Kurallar</dt><dd>Çarpma +${v.hitPen} sn · süre sınırı ${v.timeLimit || v.laps * 75 + 30} sn</dd></div>
        <div class="wide"><dt>Gönderme kuralları</dt><dd>${[v.rules.parts.length ? 'Zorunlu: ' + v.rules.parts.map(partName).map(esc).join(', ') : '', v.rules.mustFinish ? 'pisti bitirmeli' : '', v.rules.maxHits ? 'en fazla ' + v.rules.maxHits + ' çarpma' : ''].filter(Boolean).join(' · ') || 'Yalnızca çalışan devre ve kod'}</dd></div>
        <div><dt>Son gönderim</dt><dd>${v.closes ? fmtDate(v.closes) : 'Sen kapatana kadar'}</dd></div>
        <div><dt>Yarış günü</dt><dd>${v.raceAt ? fmtDate(v.raceAt) : 'Belirlenmedi'}</dd></div>
      </dl>`;
    const primary = ed ? (v.status === 'draft' ? 'Yarışmayı aç' : 'Değişiklikleri kaydet') : 'Yarışmayı aç';
    return `<form class="adm-form wiz" id="admForm" novalidate>
      <div class="wiz-top"><h2>${ed ? 'Yarışmayı düzenle' : 'Yeni yarışma planla'}</h2>${ed ? '<button type="button" class="mini-btn" id="afCancel">Vazgeç</button>' : ''}</div>
      ${stepper}
      <div class="wiz-body">${body}</div>
      <div class="acc-err" id="afErr" role="alert"></div>
      <div class="wiz-foot">
        ${step > 1 ? '<button type="button" class="mini-btn" id="afBack">Geri</button>' : '<span></span>'}
        <div class="cp-actions">
          ${step < 4 ? '<button type="submit" class="ca-go">İleri</button>' : `<button type="button" class="mini-btn" id="afDraft">Taslak olarak sakla</button><button type="submit" class="ca-go">${primary}</button>`}
        </div>
      </div>
    </form>`;
  }
  // görünen adımın alanlarını A.wiz.v'ye yaz
  function collect() {
    const v = A.wiz.v, val = (id) => ($(id) ? $(id).value : null);
    if (val('afName') !== null) v.name = val('afName').trim();
    if (val('afLaps') !== null) v.laps = +val('afLaps');
    if (val('afPen') !== null) v.hitPen = +val('afPen') || 0;
    if (val('afLimit') !== null) v.timeLimit = +val('afLimit') || 0;
    if (val('afCloses') !== null) v.closes = fromLocal(val('afCloses'));
    if (val('afRace') !== null) v.raceAt = fromLocal(val('afRace'));
    if (val('afNote') !== null) v.note = val('afNote').trim();
    if ($('afMust')) { v.rules.mustFinish = $('afMust').checked; v.rules.maxHits = +val('afHits') || 0; v.rules.parts = [...document.querySelectorAll('[data-rpart]:checked')].map((x) => x.dataset.rpart); }
  }
  function stepError(step) {
    const v = A.wiz.v;
    if (step === 1 && v.name.length < 3) return 'Yarışmaya en az 3 harfli bir ad ver.';
    if (step === 1 && !v.kind) return 'Bireysel öğrenciler mi takımlar mı yarışacak, seç.';
    if (step === 3 && v.raceAt && v.closes && v.raceAt < v.closes) return 'Yarış günü, son gönderimden önce olamaz.';
    return '';
  }

  /* ---------- Yarışmalar listesi ve ayrıntı ---------- */
  function compRow(c) {
    return `<article class="cp-card adm-comp ${A.open === c.id ? 'sel' : ''}">
      <div class="cp-card-top"><div><h3>${esc(c.name)}</h3><div class="cp-meta">${esc(c.roomName)} · ${c.laps} tur · ${KIND[c.kind]}${A.data.role === 'admin' && !c.mine ? ' · açan: ' + esc(c.ownerName) : ''}</div></div><span class="cp-chip ${c.status}">${STATUS[c.status]}</span></div>
      <div class="cp-meta"><b>${c.entries}</b> başvuru · <b>${c.accepted || 0}</b> kabul${c.closes ? ' · son gönderim ' + fmtDate(c.closes) : ''}</div>
      ${c.pending ? `<div class="adm-pend">${c.pending} başvuru onay bekliyor</div>` : ''}
      ${c.raceAt ? `<div class="cp-meta adm-race">Yarış günü: <b>${fmtDate(c.raceAt)}</b></div>` : ''}
      <div class="cp-actions">
        <button type="button" class="mini-btn accent" data-open="${c.id}">${c.status === 'finished' ? 'Sonuçlar' : 'Katılımcılar'}</button>
        ${c.status === 'running' ? `<button type="button" class="mini-btn" data-day="${c.id}">Yarış günü ekranı</button>` : ''}
        ${c.status !== 'finished' ? `<button type="button" class="mini-btn" data-edit="${c.id}">Düzenle</button>` : ''}
        ${c.status === 'open' ? `<button type="button" class="mini-btn" data-close="${c.id}">Gönderimi kapat</button>` : c.status === 'closed' || c.status === 'running' ? `<button type="button" class="mini-btn" data-reopen="${c.id}">Gönderimi yeniden aç</button>` : ''}
        <button type="button" class="mini-btn danger" data-del="${c.id}">Sil</button>
      </div></article>`;
  }

  function detail() {
    const c = A.data.comps.find((x) => x.id === A.open);
    if (!c || !A.entries) return '';
    const rows = A.entries;
    const res = A.results ? new Map(A.results.map((r) => [r.entryId, r])) : null;
    const ok = rows.filter((e) => e.status === 'ok');
    const pend = rows.filter((e) => e.status === 'pending');
    return `<section class="adm-detail" id="admDetail">
      <div class="cp-head"><h2>${esc(c.name)}</h2><span class="cp-meta">${esc(c.roomName)} · ${c.laps} tur · ${KIND[c.kind]} · çarpma +${c.hitPen} sn · zamana karşı</span></div>
      ${rows.length ? `<div class="cp-table-wrap"><table class="cp-table"><thead><tr><th>${res ? 'Sıra' : '#'}</th><th>Araç</th><th>Takım / kişi</th><th>Gönderen</th><th>${res ? 'Sonuç' : 'Gönderim'}</th><th>Durum</th><th></th></tr></thead><tbody>
        ${(res ? [...rows].sort((a, b) => ((res.get(a.id) || {}).rank || 999) - ((res.get(b.id) || {}).rank || 999)) : rows).map((e, i) => {
          const r = res && res.get(e.id);
          return `<tr class="${e.status === 'rejected' ? 'off' : ''} ${r && r.finished && r.rank <= 3 ? 'pod p' + r.rank : ''}"><td class="cp-rank">${r ? r.rank || '—' : i + 1}</td><td><b>${esc(e.car_name)}</b></td><td>${esc(e.owner_name)} <span class="cp-kind">${e.owner_kind === 'team' ? 'takım' : 'bireysel'}</span></td><td>${esc(e.by_name)}</td>
            <td class="mono">${r ? (r.finished ? `<b>${fmtT(r.total)}</b> <span class="muted">(${fmtT(r.time)} + ${r.pen} sn)</span>` : esc(r.dq || 'Bitiremedi') + ' · %' + Math.round(r.pct * 100)) : fmtDate(e.submitted)}${!r && e.snapshot && e.snapshot.trial ? `<div class="muted">deneme: ${e.snapshot.trial.finished ? fmtT(e.snapshot.trial.total) : 'bitiremedi'} · ${e.snapshot.trial.hits} çarpma</div>` : ''}</td>
            <td><span class="cp-echip ${e.status}">${ESTAT[e.status] || e.status}</span>${e.status === 'rejected' && e.review_note ? `<div class="muted">${esc(e.review_note)}</div>` : ''}</td>
            <td class="adm-acts">${c.status === 'finished' ? '' : `${e.status !== 'ok' ? `<button type="button" class="mini-btn accent" data-acc="${e.id}">Kabul et</button>` : ''}${e.status !== 'rejected' ? `<button type="button" class="tp-rm" data-rej="${e.id}">Reddet</button>` : ''}`}</td></tr>`;
        }).join('')}</tbody></table></div>` : '<p class="ca-note">Henüz başvuru yok. Öğrenciler Yarışmalar sayfasında “Katıl” ile gönderir.</p>'}
      ${pend.length && c.status !== 'finished' ? `<div class="adm-pendbar"><span><b>${pend.length}</b> başvuru onay bekliyor.</span><button type="button" class="mini-btn accent" id="admAccAll">Hepsini kabul et</button></div>` : ''}
      ${ok.length ? `<div class="adm-run">
          ${c.status === 'running' || c.status === 'finished' ? `<button type="button" class="ca-go" data-day="${c.id}">Yarış günü ekranını aç</button>` : `<button type="button" class="ca-go" id="admStart">Yarışmayı başlat · ${ok.length} araç</button>`}
          ${c.status !== 'finished' ? `<button type="button" class="mini-btn" id="admRun">${A.results ? 'Ekransız yeniden çalıştır' : 'Ekransız hızlı çalıştır'}</button>` : ''}
          ${c.status !== 'finished' && A.results ? '<button type="button" class="ca-go adm-pub" id="admPub">Sonuçları yayınla</button>' : ''}
          <div class="adm-prog" id="admProg" hidden><div></div></div><p class="ca-note" id="admRunNote">${c.status === 'finished' ? 'Sonuçlar yayında. Yarış günü ekranında sıralamayı yeniden gösterebilirsin.' : A.results ? 'Yayınlayınca öğrenciler sonucu görür ve yarışma kapanır.' : (c.status === 'running' ? 'Yarış başladı. Yarış günü ekranında araçları koştur, sıralamayı göster ve yayınla.' : 'Başlatınca gönderim kapanır ve kabul edilen araçların sahiplerine bildirim gider. Sonra Yarış günü ekranı açılır.')}</p>
        </div>` : ''}
      <div class="acc-err" id="admErr" role="alert"></div>
    </section>`;
  }

  function teachersHtml() {
    return `<div class="adm-teach-grid"><section class="adm-side-box"><h2>Öğretmenler</h2>
      ${A.teachers.length ? `<ul class="adm-teachers">${A.teachers.map((t) => `<li><div><b>${esc(t.name)}</b><span>${esc(t.email)} · ${t.comps} yarışma</span></div><button type="button" class="tp-rm" data-trm="${esc(t.email)}">Çıkar</button></li>`).join('')}</ul>` : '<p class="ca-note">Henüz öğretmen yok.</p>'}
      </section><section class="adm-side-box"><h2>Öğretmen ekle</h2>
      <form class="adm-form" id="tForm" novalidate>
        <label class="ca-field">Adı<input id="tName" maxlength="40" placeholder="ör. Ayşe Demir"/></label>
        <label class="ca-field">E-posta<input id="tEmail" type="email" placeholder="ogretmen@okul.com"/></label>
        <label class="ca-field">Geçici şifre<input id="tPw" type="text" minlength="6" placeholder="En az 6 karakter" autocomplete="off"/></label>
        <button type="submit" class="mini-btn accent">Öğretmen ekle</button>
        <p class="ca-note">Öğretmenin zaten bireysel hesabı varsa yalnızca e-postasını yaz; hesabı öğretmen olur.</p>
        <div class="acc-err" id="tErr" role="alert"></div><div id="tOut"></div>
      </form></section></div>`;
  }

  function drawAdmin(el) {
    const comps = A.data.comps;
    const tabs = [['cal', 'Takvim'], ['list', `Yarışmalar <span class="adm-count">${comps.length}</span>${comps.reduce((n, c) => n + (c.pending || 0), 0) ? `<span class="adm-count pend" title="onay bekleyen başvuru">${comps.reduce((n, c) => n + (c.pending || 0), 0)}</span>` : ''}`], ['new', A.editing ? 'Yarışmayı düzenle' : 'Yeni yarışma']];
    if (A.data.role === 'admin') tabs.push(['teachers', 'Öğretmenler']);
    let body = '';
    if (A.tab === 'cal') body = calHtml();
    if (A.tab === 'list') body = comps.length ? `<div class="cp-grid">${comps.map(compRow).join('')}</div>${detail()}` : '<div class="cps-empty"><h2>Henüz yarışma yok</h2><p>İlk yarışmanı 4 adımda planla: ad, pist ve kurallar, tarihler, görev.</p><button type="button" class="ca-go" data-tab="new">Yeni yarışma planla</button></div>';
    if (A.tab === 'new') body = `<div class="wiz-wrap">${wizHtml()}</div>`;
    if (A.tab === 'teachers') body = teachersHtml();
    el.innerHTML = `<div class="adm">
      <header class="adm-top"><div><h1>Yönetim paneli</h1><p class="cp-meta">${A.data.role === 'admin' ? 'Yönetici: tüm yarışmaları ve öğretmenleri yönetirsin.' : 'Öğretmen: açtığın yarışmaları yönetirsin.'}</p></div></header>
      <nav class="adm-tabs" role="tablist" aria-label="Yönetim bölümleri">${tabs.map(([k, n]) => `<button type="button" role="tab" aria-selected="${A.tab === k}" class="${A.tab === k ? 'on' : ''}" data-tab="${k}">${n}</button>`).join('')}</nav>
      <div class="adm-body">${body}</div></div>`;
    bindAdmin(el);
  }

  async function refresh(el) { A.data = await call('comps'); drawAdmin(el); }
  async function loadEntries(id) {
    A.open = id; A.results = null;
    const { entries } = await call('comp_entries', null, '&id=' + id);
    A.entries = entries;
    if (entries.some((e) => e.result)) A.results = entries.filter((e) => e.result).map((e) => ({ entryId: e.id, ...e.result }));
  }
  async function openComp(el, id) {
    await loadEntries(id);
    A.tab = 'list';
    drawAdmin(el);
    const d = $('admDetail'); if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function bindAdmin(el) {
    const on = (sel, fn) => el.querySelectorAll(sel).forEach((b) => (b.onclick = (ev) => Promise.resolve(fn(b, ev)).catch((e) => RR.toast(e.message, 'err'))));
    on('[data-tab]', (b) => { if (b.dataset.tab === 'new' && (A.editing || !A.wiz)) startWizard(null); A.tab = b.dataset.tab; drawAdmin(el); });
    on('[data-month]', (b) => { const k = +b.dataset.month, m = A.month; A.month = k ? new Date(m.getFullYear(), m.getMonth() + k, 1) : new Date(new Date().getFullYear(), new Date().getMonth(), 1); drawAdmin(el); });
    on('[data-go]', (b) => openComp(el, +b.dataset.go));
    on('[data-open]', (b) => openComp(el, +b.dataset.open));
    on('[data-edit]', (b) => { startWizard(A.data.comps.find((c) => c.id === +b.dataset.edit)); A.tab = 'new'; drawAdmin(el); const n = $('afName'); n && n.focus(); });
    on('[data-day]', async (b) => { const id = +b.dataset.day; if (A.open !== id || !A.entries) await loadEntries(id); raceDay(el, A.data.comps.find((c) => c.id === id)); });
    const statusTo = async (id, status) => { const c = A.data.comps.find((x) => x.id === id); await call('comp_save', { ...c, id, status }); await refresh(el); };
    on('[data-close]', (b) => statusTo(+b.dataset.close, 'closed'));
    on('[data-reopen]', (b) => statusTo(+b.dataset.reopen, 'open'));
    on('[data-del]', async (b) => {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Gönderilen araçlarla birlikte silinsin mi?'; return; }
      await call('comp_delete', { id: +b.dataset.del }); if (A.open === +b.dataset.del) { A.open = null; A.entries = null; } await refresh(el);
    });
    on('[data-acc]', async (b) => { b.disabled = true; await call('entry_status', { id: +b.dataset.acc, status: 'ok' }); A.results = null; A.data = await call('comps'); await openComp(el, A.open); });
    on('[data-rej]', async (b) => {
      const cell = b.closest('td');
      if (!cell.querySelector('.adm-rej')) { cell.innerHTML = `<div class="adm-rej"><input maxlength="160" placeholder="Neden? (öğrenci görür)" aria-label="Reddetme nedeni"/><button type="button" class="tp-rm warn">Reddet</button><button type="button" class="link-btn">Vazgeç</button></div>`;
        const box = cell.querySelector('.adm-rej'); box.querySelector('input').focus();
        box.querySelector('.link-btn').onclick = () => drawAdmin(el);
        box.querySelector('.tp-rm').onclick = async () => { try { await call('entry_status', { id: +b.dataset.rej, status: 'rejected', note: box.querySelector('input').value.trim() }); A.results = null; A.data = await call('comps'); await openComp(el, A.open); } catch (e) { RR.toast(e.message, 'err'); } };
        return; }
    });
    if ($('admAccAll')) $('admAccAll').onclick = async () => { try { const r = await call('entries_accept_all', { id: A.open }); RR.toast(r.accepted + ' başvuru kabul edildi. Öğrencilere bildirim gitti.', 'ok'); A.data = await call('comps'); await openComp(el, A.open); } catch (e) { RR.toast(e.message, 'err'); } };
    if ($('admStart')) $('admStart').onclick = async (ev) => {
      const b = ev.currentTarget, c = A.data.comps.find((x) => x.id === A.open);
      const pend = A.entries.filter((e) => e.status === 'pending').length;
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = pend ? `${pend} başvuru hâlâ onay bekliyor. Onlarsız başlat?` : 'Başlatılsın mı? Gönderim kapanır, öğrencilere bildirim gider'; return; }
      try {
        const r = await call('comp_start', { id: c.id });
        RR.toast(`Yarışma başladı. ${r.notified} öğrenciye bildirim gitti.`, 'ok');
        A.data = await call('comps'); await loadEntries(c.id);
        raceDay(el, A.data.comps.find((x) => x.id === c.id));
      } catch (e) { RR.toast(e.message, 'err'); }
    };

    // sihirbaz
    if ($('admForm')) {
      const f = $('admForm');
      f.querySelectorAll('[data-kind]').forEach((b) => (b.onclick = () => { A.wiz.v.kind = b.dataset.kind; f.querySelectorAll('[data-kind]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); }); }));
      f.querySelectorAll('[data-room]').forEach((b) => (b.onclick = () => { A.wiz.v.room = b.dataset.room; f.querySelectorAll('[data-room]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', x === b); }); }));
      if ($('afLaps')) $('afLaps').onchange = () => { const l = $('afLimit'); if (l) l.placeholder = +$('afLaps').value * 75 + 30; };
      const go = (to) => { collect(); A.wiz.step = to; drawAdmin(el); const first = $('admForm').querySelector('input, textarea, select, [data-kind]'); first && first.focus(); };
      f.querySelectorAll('[data-step]').forEach((b) => (b.onclick = () => go(+b.dataset.step)));
      if ($('afBack')) $('afBack').onclick = () => go(A.wiz.step - 1);
      if ($('afCancel')) $('afCancel').onclick = () => { startWizard(null); A.tab = 'list'; drawAdmin(el); };
      const save = async (draft) => {
        collect();
        for (const s of [1, 3]) { const e = stepError(s); if (e) { $('afErr').textContent = e; return; } }
        const v = A.wiz.v, ed = A.editing;
        const status = draft ? 'draft' : ed && (v.status === 'closed' || v.status === 'running') ? v.status : 'open';
        try {
          await call('comp_save', { id: ed || 0, name: v.name, room: v.room, laps: v.laps, hitPen: v.hitPen, timeLimit: v.timeLimit, kind: v.kind, closes: v.closes, raceAt: v.raceAt, rules: v.rules, note: v.note, status });
          RR.toast(draft ? 'Taslak kaydedildi. Öğrenciler görmez.' : ed ? 'Yarışma güncellendi.' : 'Yarışma açıldı. Öğrenciler Yarışmalar sayfasında görüyor.', 'ok');
          startWizard(null); A.tab = v.raceAt ? 'cal' : 'list';
          if (v.raceAt) A.month = new Date(new Date(v.raceAt).getFullYear(), new Date(v.raceAt).getMonth(), 1);
          await refresh(el);
        } catch (e) { $('afErr').textContent = e.message; }
      };
      if ($('afDraft')) $('afDraft').onclick = () => save(true);
      f.onsubmit = (ev) => {
        ev.preventDefault();
        collect();
        const err = stepError(A.wiz.step);
        if (err) { $('afErr').textContent = err; return; }
        if (A.wiz.step < 4) go(A.wiz.step + 1); else save(false);
      };
    }

    if ($('admRun')) $('admRun').onclick = async () => {
      const c = A.data.comps.find((x) => x.id === A.open);
      const list = A.entries.filter((e) => e.status === 'ok');
      const btn = $('admRun'), prog = $('admProg'), note = $('admRunNote');
      btn.disabled = true; prog.hidden = false;
      const out = [];
      for (let i = 0; i < list.length; i++) {
        note.textContent = `${i + 1}/${list.length}: ${list[i].car_name} koşuyor…`;
        prog.firstElementChild.style.width = (i / list.length) * 100 + '%';
        out.push(await C.runEntry(list[i], c, i));
      }
      A.results = C.rank(out);
      try { await call('comp_results', { id: c.id, results: A.results }); } catch (e) { RR.toast('Sonuçlar kaydedilemedi: ' + e.message, 'err'); }
      RR.toast('Yarış bitti. Sonuçları kontrol edip yayınla.', 'ok');
      drawAdmin(el);
      const d = $('admDetail'); if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    if ($('admPub')) $('admPub').onclick = async (ev) => {
      const b = ev.currentTarget;
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Yayınlansın mı? Sonra değiştirilemez'; return; }
      try { await call('comp_results', { id: A.open, results: A.results, publish: true }); RR.toast('Sonuçlar yayınlandı. Öğrenciler Yarışmalar sayfasında görüyor.', 'ok'); await refresh(el); await openComp(el, A.open); }
      catch (e) { $('admErr').textContent = e.message; }
    };
    // öğretmenler
    if ($('tForm')) $('tForm').onsubmit = async (ev) => {
      ev.preventDefault();
      $('tErr').textContent = ''; $('tOut').innerHTML = '';
      try {
        const r = await call('teacher_add', { name: $('tName').value.trim(), email: $('tEmail').value.trim(), password: $('tPw').value });
        const em = $('tEmail').value.trim(), pw = $('tPw').value;
        A.teachers = (await call('teachers')).teachers;
        drawAdmin(el);
        $('tOut').innerHTML = r.existing ? `<p class="acc-ok">Var olan hesap öğretmen yapıldı.</p>` : `<div class="ca-code-box"><b>Öğretmen hesabı açıldı</b><p class="ca-note">Öğretmene ilet: <b>Hesabım → Giriş yap → Bireysel</b>, e-posta <b>${esc(em)}</b>, şifre <b>${esc(pw)}</b>. Girince Hesap ayarları'ndan şifresini değiştirsin.</p><p class="ca-note">Kurtarma kodu:</p><code class="ca-code">${esc(r.recovery)}</code></div>`;
      } catch (e) { $('tErr').textContent = e.message; }
    };
    on('[data-trm]', async (b) => {
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Emin misin?'; b.classList.add('warn'); return; }
      await call('teacher_remove', { email: b.dataset.trm }); A.teachers = (await call('teachers')).teachers; drawAdmin(el);
    });
  }

  /* ================= Yarış günü ekranı (projeksiyon) ================= */
  // Araçlar sırayla koşar (kartlarda canlı ilerleme), sonra sıralama sondan başa tek tek açılır; ilk üç kürsüye çıkar.
  function raceDay(adminEl, comp) {
    const list = A.entries.filter((e) => e.status === 'ok');
    const R = { phase: A.results ? 'ready' : 'lineup', live: new Map(), res: A.results ? new Map(A.results.map((r) => [r.entryId, r])) : new Map(), shown: 0, running: false };
    const old = document.querySelector('.rd'); if (old) old.remove();
    const root = document.createElement('div');
    root.className = 'rd'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Yarış günü ekranı: ' + comp.name);
    document.body.appendChild(root);
    const prevFocus = document.activeElement;
    const byId = new Map(list.map((e) => [e.id, e]));
    const ranked = () => [...R.res.values()].sort((a, b) => a.rank - b.rank);
    const resultTxt = (r) => (r.finished ? fmtT(r.total) : esc(r.dq || 'Bitiremedi'));

    const card = (e, i) => {
      const r = R.res.get(e.id), lv = R.live.get(e.id);
      const st = r ? 'done' : lv ? 'run' : R.phase === 'running' ? 'wait' : '';
      return `<li class="rd-car ${st}" style="--c:${COLORS[i % COLORS.length]}">
        <span class="rd-num">${i + 1}</span>
        <div class="rd-car-txt"><b>${esc(e.car_name)}</b><span>${esc(e.owner_name)}</span></div>
        <div class="rd-car-st">${r ? `<b class="${r.finished ? '' : 'dq'}">${resultTxt(r)}</b>` : lv ? `<span>Koşuyor · %${Math.round(lv.pct * 100)}</span>` : R.phase === 'running' ? '<span>Sırada</span>' : ''}</div>
        ${lv && !r ? `<div class="rd-bar"><div style="width:${Math.min(100, lv.pct * 100).toFixed(1)}%"></div></div>` : ''}
      </li>`;
    };
    const podium = () => {
      const rk = ranked(), n = rk.length;
      const shownFrom = n - R.shown; // ilk shownFrom sıra henüz gizli (sondan açılır)
      const slot = (rank) => {
        const r = rk[rank - 1];
        if (!r) return `<div class="rd-pod p${rank} empty"></div>`;
        const vis = rank > shownFrom;
        const e = byId.get(r.entryId) || {};
        return `<div class="rd-pod p${rank} ${vis && rank === shownFrom + 1 ? 'in' : ''}"><span class="rd-pod-rank">${rank}</span>${vis ? `<b>${esc(e.car_name)}</b><span>${esc(e.owner_name)}</span><em>${resultTxt(r)}</em>` : '<b class="rd-q">?</b>'}</div>`;
      };
      const rest = rk.slice(3).filter((r) => r.rank > shownFrom).sort((a, b) => a.rank - b.rank);
      return `<div class="rd-podium">${slot(2)}${slot(1)}${slot(3)}</div>
        ${rest.length ? `<ol class="rd-rest">${rest.map((r) => { const e = byId.get(r.entryId) || {}; return `<li class="${r.rank === shownFrom + 1 ? 'in' : ''}"><span>${r.rank}</span><b>${esc(e.car_name)}</b><i>${esc(e.owner_name)}</i><em class="${r.finished ? '' : 'dq'}">${resultTxt(r)}</em></li>`; }).join('')}</ol>` : ''}`;
    };
    const draw = () => {
      const total = R.res.size, all = R.shown >= total;
      let main = '', actions = '';
      if (R.phase === 'reveal') {
        main = podium();
        actions = all
          ? (comp.status === 'finished' ? '<span class="rd-note">Sonuçlar yayında.</span>' : '<button type="button" class="rd-btn blue" id="rdPub">Sonuçları yayınla</button>') + '<button type="button" class="rd-btn ghost" id="rdLineup">Araçlara dön</button>'
          : `<button type="button" class="rd-btn" id="rdNext">${total - R.shown <= 3 ? (total - R.shown) + '. sırayı göster' : 'Sıradakini göster'}</button><button type="button" class="rd-btn ghost" id="rdAll">Hepsini göster</button><span class="rd-note">Boşluk tuşu da sıradakini açar</span>`;
      } else {
        main = `<ol class="rd-cars">${list.map(card).join('')}</ol>`;
        if (R.phase === 'lineup') actions = `<button type="button" class="rd-btn" id="rdGo">Yarışı başlat · ${list.length} araç</button><span class="rd-note">Her araç pistte tek başına, zamana karşı koşar.</span>`;
        if (R.phase === 'running') { const k = R.res.size; actions = `<span class="rd-status">${k + 1 > list.length ? list.length : k + 1}/${list.length} · ${esc((list[k] || {}).car_name || '')} koşuyor</span>`; }
        if (R.phase === 'ready') actions = `<button type="button" class="rd-btn" id="rdShow">Sıralamayı göster</button>${comp.status !== 'finished' ? '<button type="button" class="rd-btn ghost" id="rdGo">Yeniden koştur</button>' : ''}<span class="rd-note">${comp.status === 'finished' ? 'Bu yarışmanın sonuçları yayında.' : 'Tüm araçlar koştu.'}</span>`;
      }
      root.innerHTML = `<div class="rd-in">
        <header class="rd-top"><div class="rd-brand"><img src="assets/logo.png?v=7" alt="" width="40" height="40"/><span>AYBÜ Robot Atölyesi · Yarış günü</span></div>
          <div class="rd-tools"><button type="button" class="rd-tool" id="rdFull">${document.fullscreenElement ? 'Tam ekrandan çık' : 'Tam ekran'}</button><button type="button" class="rd-tool" id="rdClose" ${R.running ? 'disabled' : ''}>Kapat</button></div></header>
        <div class="rd-hero"><h1>${esc(comp.name)}</h1><p>${esc(comp.roomName)} · ${comp.laps} tur · ${comp.kind === 'team' ? 'Takımlar' : 'Bireysel'} · çarpma +${comp.hitPen} sn${comp.raceAt ? ' · ' + fmtDate(comp.raceAt) : ''}</p></div>
        <main class="rd-main">${main}</main>
        <footer class="rd-actions" aria-live="polite">${actions}</footer>
      </div>`;
      bind();
    };
    let lastDraw = 0;
    const drawSoon = () => { const t = performance.now(); if (t - lastDraw > 120) { lastDraw = t; draw(); } };
    const run = async () => {
      R.phase = 'running'; R.running = true; R.res = new Map(); R.live = new Map(); R.shown = 0; draw();
      const out = [];
      for (let i = 0; i < list.length; i++) {
        R.live.set(list[i].id, { pct: 0 }); draw();
        const r = await C.runEntry(list[i], comp, i, (pct) => { R.live.set(list[i].id, { pct }); drawSoon(); });
        out.push(r); R.res.set(r.entryId, r); R.live.delete(list[i].id); draw();
      }
      const ranked = C.rank(out);
      R.res = new Map(ranked.map((r) => [r.entryId, r]));
      A.results = ranked;
      try { await call('comp_results', { id: comp.id, results: ranked }); } catch (e) { RR.toast('Sonuçlar kaydedilemedi: ' + e.message, 'err'); }
      R.running = false; R.phase = 'ready'; draw();
    };
    const next = () => { if (R.phase === 'reveal' && R.shown < R.res.size) { R.shown++; draw(); } };
    const close = () => {
      if (R.running) return;
      document.removeEventListener('keydown', onKey);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      root.remove();
      drawAdmin(adminEl);
      if (prevFocus && prevFocus.isConnected) prevFocus.focus();
    };
    const onKey = (ev) => {
      if (ev.key === 'Escape' && !document.fullscreenElement) { ev.preventDefault(); close(); }
      if ((ev.key === ' ' || ev.key === 'ArrowRight') && R.phase === 'reveal' && !/INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) { ev.preventDefault(); next(); }
    };
    document.addEventListener('keydown', onKey);
    function bind() {
      const b = (id, fn) => { const x = root.querySelector('#' + id); if (x) x.onclick = fn; };
      b('rdClose', close);
      b('rdFull', () => { (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen()).catch(() => {}).finally(() => setTimeout(draw, 150)); });
      b('rdGo', run);
      b('rdShow', () => { R.phase = 'reveal'; R.shown = 0; draw(); });
      b('rdNext', next);
      b('rdAll', () => { R.shown = R.res.size; draw(); });
      b('rdLineup', () => { R.phase = 'ready'; draw(); });
      b('rdPub', async (ev) => {
        const x = ev.currentTarget;
        if (x.dataset.sure !== '1') { x.dataset.sure = '1'; x.textContent = 'Yayınlansın mı? Sonra değiştirilemez'; return; }
        try { await call('comp_results', { id: comp.id, results: ranked(), publish: true }); comp.status = 'finished'; RR.toast('Sonuçlar yayınlandı.', 'ok'); A.data = await call('comps'); draw(); }
        catch (e) { RR.toast(e.message, 'err'); }
      });
      const focusable = root.querySelector('.rd-actions button') || root.querySelector('#rdClose');
      if (focusable && !root.contains(document.activeElement)) focusable.focus();
    }
    draw();
  }

  /* menüde "Yönetim" bağlantısı yalnızca öğretmen ve yöneticiye görünür */
  RR.syncStaffNav = () => {
    const u = RR.Cloud && RR.Cloud.user;
    const on = !!(u && u.role);
    document.body.classList.toggle('is-staff', on);
    const a = document.querySelector('[data-nav="admin"]');
    if (a) a.hidden = !on;
    if (RR.loadNotifs) RR.loadNotifs();
  };
  // cloud.js bu dosyadan sonra yüklenir: sayfa hazır olunca bağlan
  document.addEventListener('DOMContentLoaded', () => { if (RR.Cloud && RR.Cloud.init && RR.Cloud.init.then) RR.Cloud.init.then(RR.syncStaffNav); });
})();
