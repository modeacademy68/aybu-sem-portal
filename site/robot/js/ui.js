/* RoboRace Academy — eğitmen paneli, telemetri, grafik ve seri monitör bileşenleri. */
(function () {
  const RR = (window.RR = window.RR || {});
  const C = RR.CONST;
  const $ = (id) => document.getElementById(id);

  RR.fmtTime = (t, sep = ':') => {
    if (t === Infinity) return 'DQ';
    t = Math.max(0, t || 0);
    const m = Math.floor(t / 60), s = Math.floor(t % 60), cs = Math.floor((t * 100) % 100);
    const p = (n) => String(n).padStart(2, '0');
    return `${p(m)}${sep}${p(s)}${sep}${p(cs)}`;
  };
  // Kayıtlar giriş yapan kullanıcıya göre ayrılır (misafir: rr2_, kullanıcı: rr2_u_<id>_)
  RR.userPrefix = () => { try { const se = JSON.parse(localStorage.getItem('rr2_session') || 'null'); return se && se.uid ? `rr2_u_${se.uid}_` : 'rr2_'; } catch { return 'rr2_'; } };
  RR.store = {
    get(k, d) { try { const v = localStorage.getItem(RR.userPrefix() + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(RR.userPrefix() + k, JSON.stringify(v)); } catch { /* depolama kapalı olabilir */ } },
    del(k) { try { localStorage.removeItem(RR.userPrefix() + k); } catch { /* */ } },
  };
  RR.toast = (msg, cls) => {
    const t = $('toast');
    t.textContent = msg;
    t.className = 'toast ' + (cls || '');
    t.hidden = false;
    clearTimeout(RR._toastT);
    RR._toastT = setTimeout(() => (t.hidden = true), 2600);
  };

  const carIcon = (color) => `<svg viewBox="0 0 34 22" aria-hidden="true"><rect x="3" y="6" width="26" height="9" rx="3" fill="${color}"/><rect x="9" y="2.5" width="12" height="5" rx="1.5" fill="${color}" opacity=".55"/><circle cx="9" cy="16.5" r="4" fill="#0b1220" stroke="${color}" stroke-width="1.6"/><circle cx="24" cy="16.5" r="4" fill="#0b1220" stroke="${color}" stroke-width="1.6"/><circle cx="29.5" cy="9" r="1.4" fill="#e2e8f0"/><circle cx="29.5" cy="12.5" r="1.4" fill="#e2e8f0"/></svg>`;
  RR.carIcon = carIcon;
  const RING_C = 2 * Math.PI * 26;
  const total = (c) => (c.dq ? Infinity : c.finishTime + c.penalty());
  RR.carTotal = total;

  /* ---------------- Takım kartları ---------------- */
  RR.TeamPanel = class {
    constructor(app) { this.app = app; this.el = $('tab-teams'); this.cards = new Map(); }
    build() {
      this.el.innerHTML = '<div class="section-title" id="teamSummary"></div>';
      this.cards.clear();
      for (const team of RR.TEAMS) {
        const card = document.createElement('div');
        card.className = 'team-card';
        card.style.setProperty('--tc', team.color);
        card.innerHTML = `
          <div><div class="team-top">${carIcon(team.color)}<div><div class="team-name">${team.name}${team.user ? ' <span class="muted">(Sen)</span>' : ''}</div>
            <div class="team-status"><i></i><span class="st-text">—</span></div></div></div></div>
          <div class="ring"><svg viewBox="0 0 62 62"><circle cx="31" cy="31" r="26" fill="none" stroke="#1c2a44" stroke-width="6"/>
            <circle class="ring-fg" cx="31" cy="31" r="26" fill="none" stroke="${team.color}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${RING_C}" stroke-dashoffset="${RING_C}" style="filter:drop-shadow(0 0 4px ${team.color})"/></svg>
            <span><div>0%<small>İlerleme</small></div></span></div>
          <div class="team-meta">
            <div>Yazılan Kod<br><b class="m-lines">0 satır kod</b></div>
            <div>Hız<br><b class="m-speed">—</b></div>
            <div>Oda / Şerit<br><b class="m-room">—</b></div>
            <div>Tur · Çarpışma<br><b class="m-lap">—</b></div>
          </div>
          <div class="muted" style="grid-column:1/-1;font-size:11px">👥 ${team.members}</div>`;
        card.addEventListener('click', () => this.app.focusTeam(team.id));
        this.el.appendChild(card);
        this.cards.set(team.id, { card, status: card.querySelector('.team-status'), stText: card.querySelector('.st-text'), ring: card.querySelector('.ring-fg'), pct: card.querySelector('.ring span div'), lines: card.querySelector('.m-lines'), speed: card.querySelector('.m-speed'), room: card.querySelector('.m-room'), lap: card.querySelector('.m-lap') });
      }
    }
    update() {
      const app = this.app;
      let active = 0, online = 0;
      for (const team of RR.TEAMS) {
        const r = this.cards.get(team.id);
        if (!r) continue;
        const found = app.carOfTeam(team.id);
        const car = found && found.car, race = found && found.race;
        r.lines.textContent = `${RR.countLines(team.user ? app.editor.value : team.code)} satır kod`;
        r.card.classList.toggle('sel', !!car && car === app.selected);
        let cls = '', txt = team.offline ? 'Çevrimdışı' : 'Çevrimiçi · odaya atanmadı', pct = 0;
        if (!team.offline) online++;
        if (car) {
          pct = car.pct();
          if (car.runtime && car.runtime.error) { cls = 'err'; txt = 'Kod hatası'; }
          else if (!car.profile.power.brain) { cls = 'err'; txt = 'Enerji yok (devre)'; }
          else if (car.finished) { cls = 'done'; txt = `Bitirdi · ${RR.fmtTime(total(car))}`; }
          else if (race.state === 'running') { cls = 'active'; txt = 'Aktif · yarışta'; active++; }
          else if (race.state === 'countdown') { cls = 'active'; txt = 'Geri sayım…'; }
          else if (race.state === 'paused') { cls = 'active'; txt = 'Duraklatıldı'; }
          else { cls = 'active'; txt = 'Hazır · start çizgisinde'; }
          r.speed.textContent = `${Math.abs(car.speed).toFixed(0)} cm/s`;
          r.room.textContent = `${race.world.room.short} · ${car.laneIdx + 1}`;
          r.lap.textContent = `${car.lap()}/${car.world.laps} · ${car.collisions}`;
        } else { r.speed.textContent = '—'; r.room.textContent = '—'; r.lap.textContent = '—'; }
        r.status.className = 'team-status ' + cls;
        r.stText.textContent = txt;
        r.ring.setAttribute('stroke-dashoffset', String(RING_C * (1 - pct)));
        r.pct.innerHTML = `${Math.round(pct * 100)}%<small>İlerleme</small>`;
      }
      $('teamSummary').textContent = `${online}/${RR.TEAMS.length} takım çevrimiçi · ${active} yarışta · her pistte en fazla ${C.MAX_CARS} araç`;
    }
  };

  /* ---------------- Yarış odaları (slotlar) ---------------- */
  /** Sahanın kurallarını öğrencinin okuyacağı satırlara çevirir */
  RR.ruleLines = function (w, defLimit) {
    const R = w.room.rules || {}, L = [];
    const limit = R.limit || defLimit;
    if (!w.room.open) L.push(`🏁 ${w.laps} tur tamamla`);
    L.push(`⚠ Her çarpışma +${w.hitPen} sn ceza`);
    if (limit) L.push(`⏱ En fazla ${Math.round((limit / 60) * 10) / 10} dakika`);
    if (R.offPen) L.push(`〰 Çizgiden her çıkış +${R.offPen} sn ceza`);
    if (w.zones.some((z) => z.kind === 'stop') && R.stopPen) L.push(`🚏 Durakta ${R.stopSec || 0} sn dur, durmazsan +${R.stopPen} sn ceza`);
    if (R.cargoPts) L.push(`📦 Teslim edilen her kargo ${R.cargoPts} puan`);
    if (R.dqHits) L.push(`⛔ ${R.dqHits} çarpışmada diskalifiye`);
    if (R.dqOff) L.push(`⛔ ${R.dqOff} sn çizgi dışında kalırsa diskalifiye`);
    if (w.room.gate) L.push('🚧 Bariyer kapalıyken dur, açılınca devam et');
    L.push('🏆 Sıralama: süre + ceza');
    return L;
  };

  RR.roomSvg = function (race) {
    const course = race.world.course;
    const path = (pts) => { let d = ''; pts.forEach((p, i) => { if (i % 3 === 0) d += (d ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }); return d + 'Z'; };
    const bridge = course.center.pts.filter((p) => p[2] > 6);
    const st = course.center.at(0);
    return `<svg viewBox="0 0 ${race.world.W} ${race.world.H}" preserveAspectRatio="xMidYMid meet">
      ${course.lanes.map((l, i) => `<path d="${path(l.pts)}" fill="none" stroke="${['#60a5fa', '#f472b6'][i]}" stroke-width="3" stroke-linejoin="round"/>`).join('')}
      ${bridge.length ? `<circle cx="${bridge[Math.floor(bridge.length / 2)][0]}" cy="${bridge[Math.floor(bridge.length / 2)][1]}" r="14" fill="none" stroke="#22d3ee" stroke-width="3" stroke-dasharray="4 3"/>` : ''}
      <rect x="${st.x - 4}" y="${st.y - 18}" width="8" height="36" fill="#f8fafc"/>
      ${race.world.gate ? `<rect x="${race.world.gate.x - 7}" y="${race.world.gate.y - 7}" width="14" height="14" fill="#ef4444" rx="2"/>` : ''}
    </svg>`;
  };

  RR.renderRooms = function (app, target) {
    const el = target || $('tab-rooms');
    el.innerHTML = '';
    for (const room of Object.values(RR.ROOMS)) {
      const race = app.races[room.id];
      const course = race.world.course;
      const slots = app.slots[room.id];
      const stateTxt = { idle: 'Hazır', countdown: 'Geri sayım', running: '🟢 Yarışta', paused: 'Duraklatıldı', done: '🏁 Bitti' }[race.state];
      const card = document.createElement('div');
      card.className = 'room-card' + (room.id === app.roomId ? ' cur' : '');
      card.innerHTML = `<h4>${room.name} <span class="muted">· ${stateTxt}</span></h4><p>${room.desc}</p>
        ${RR.roomSvg(race)}
        <div class="slot-row">${course.lanes.map((_, i) => `<label class="slot"><span style="color:${['#60a5fa', '#f472b6'][i]}">Şerit ${i + 1}</span>${app.slotSelect(room.id, i)}</label>`).join('')}</div>
        <div class="room-foot"><span>${race.world.laps} tur · ${(course.lanes[0].L / 100).toFixed(1)} m/tur · çarpışma +${race.world.hitPen} sn</span>
          <span class="room-btns">${room.id === app.roomId ? '<b style="color:var(--cyan)">Görüntüleniyor</b>' : `<button class="mini-btn" data-view="${room.id}">Görüntüle</button>`}
          <button class="mini-btn accent" data-run="${room.id}">${race.state === 'running' ? '■ Durdur' : '▶ Başlat'}</button></span></div>`;
      el.appendChild(card);
    }
    el.querySelectorAll('[data-view]').forEach((b) => (b.onclick = () => app.viewRoom(b.dataset.view)));
    el.querySelectorAll('[data-run]').forEach((b) => (b.onclick = () => { const r = app.races[b.dataset.run]; r.state === 'running' ? app.pause(r) : app.start(r); RR.renderRooms(app, el); }));
    app.bindSlotSelects(el);
  };

  /* ---------------- Skor tablosu ---------------- */
  RR.renderBoard = function (app, target, forRace) {
    const el = target || $('tab-board');
    const race = forRace || app.race;
    const cars = race.world.cars.filter((c) => c.active);
    const live = cars.slice().sort((a, b) => (b.finished - a.finished) || (a.finished ? total(a) - total(b) : b.progress - a.progress));
    const boardKey = race.world.room.boardKey || race.id;
    const all = RR.store.get('board', []).filter((e) => e.room === boardKey).sort((a, b) => a.total - b.total).slice(0, 10);
    const rank = (i) => `<span class="rank ${i < 3 ? 'r' + (i + 1) : ''}">${i + 1}</span>`;
    el.innerHTML = `
      <div class="section-title">Canlı sıralama · ${race.world.room.short}</div>
      ${live.length ? `<table class="board"><thead><tr><th></th><th>Takım</th><th>Tur</th><th>İlerleme</th><th>Süre</th></tr></thead><tbody>
      ${live.map((c, i) => `<tr><td>${rank(i)}</td><td style="color:${c.team.color};font-weight:600">${c.team.name}</td><td class="mono">${c.lap()}/${c.world.laps}</td><td class="mono">${Math.round(c.pct() * 100)}%</td><td class="mono">${c.finished ? RR.fmtTime(total(c)) : '—'}</td></tr>`).join('')}
      </tbody></table>` : '<div class="empty">Bu pistte araç yok — Şerit 1/2\'ye takım ekle.</div>'}
      <div class="section-title" style="margin-top:12px">🏆 En hızlı tamamlayanlar</div>
      ${all.length ? `<table class="board"><thead><tr><th></th><th>Takım</th><th>Toplam</th><th>Ceza</th><th>Saat</th></tr></thead><tbody>
      ${all.map((e, i) => `<tr><td>${rank(i)}</td><td style="color:${e.color};font-weight:600">${e.team}</td><td class="mono">${RR.fmtTime(e.total)}</td><td class="mono">${(e.pen != null ? e.pen : e.hits * C.PENALTY) ? '+' + (e.pen != null ? e.pen : e.hits * C.PENALTY) + 's' : '—'}</td><td class="muted">${new Date(e.at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</td></tr>`).join('')}
      </tbody></table>` : '<div class="empty">Henüz pisti tamamlayan yok. İlk bitiren sen ol! 🏁</div>'}
      <div class="muted" style="font-size:11px;margin-top:6px">Toplam = yarış süresi + cezalar.</div>`;
  };

  /* ---------------- Telemetri ---------------- */
  RR.Telemetry = class {
    constructor() {
      this.el = { L: $('barL'), R: $('barR'), vL: $('valL'), vR: $('valR'), d: $('valDist'), s: $('valSpeed'), irL: $('irL'), irM: $('irM'), irR: $('irR'), team: $('telemetryTeam') };
      this.spark = $('spark');
      this.ctx = this.spark.getContext('2d');
    }
    bar(el, v) {
      const p = (Math.abs(v) / 255) * 50;
      el.style.width = p + '%';
      el.style.left = v >= 0 ? '50%' : 50 - p + '%';
      el.classList.toggle('neg', v < 0);
    }
    update(car) {
      const e = this.el;
      if (!car) { e.team.textContent = '— (pistte araç yok)'; return; }
      e.team.textContent = `${car.team.name}${car.team.user ? ' (Sen)' : ''} · Şerit ${car.laneIdx + 1}`;
      this.bar(e.L, car.pwmL); this.bar(e.R, car.pwmR);
      e.vL.textContent = Math.round(car.pwmL); e.vR.textContent = Math.round(car.pwmR);
      e.d.textContent = !car.profile.us.ok ? 'bağlı değil' : car.sensors.us >= C.US_MAX ? '> 400 cm' : Math.round(car.sensors.us) + ' cm';
      e.s.textContent = Math.abs(car.speed).toFixed(1);
      e.irL.classList.toggle('on', !!car.sensors.irL && car.profile.ir.ok);
      e.irM.classList.toggle('on', !!car.sensors.irM && car.profile.ir.ok);
      e.irR.classList.toggle('on', !!car.sensors.irR && car.profile.ir.ok);
      this.drawSpark(car.history);
    }
    drawSpark(h) {
      const cv = this.spark, w = cv.clientWidth, hh = cv.clientHeight;
      if (!w || !hh) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(hh * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr); }
      const g = this.ctx;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, hh);
      g.strokeStyle = 'rgba(56,189,248,.08)'; g.lineWidth = 1;
      for (let y = 0; y <= 4; y++) { g.beginPath(); g.moveTo(0, (y * hh) / 4); g.lineTo(w, (y * hh) / 4); g.stroke(); }
      const N = 120;
      const line = (key, max, color) => {
        g.beginPath();
        h.forEach((p, i) => { const x = w - ((h.length - 1 - i) / (N - 1)) * w, y = hh - 6 - (Math.min(max, p[key]) / max) * (hh - 14); i ? g.lineTo(x, y) : g.moveTo(x, y); });
        g.strokeStyle = color; g.lineWidth = 1.8; g.stroke();
      };
      line('d', 200, 'rgba(248,113,113,.9)');
      line('v', C.VMAX, 'rgba(34,211,238,.95)');
      g.font = '10px Space Grotesk, sans-serif';
      g.fillStyle = 'rgba(34,211,238,.95)'; g.fillText('● hız (cm/s)', 8, 13);
      g.fillStyle = 'rgba(248,113,113,.9)'; g.fillText('● mesafe (cm, 200’e kadar)', 88, 13);
      g.fillStyle = 'rgba(125,139,165,.8)'; g.fillText('son 12 sn', w - 52, 13);
    }
  };

  /* ---------------- Seri monitör ---------------- */
  RR.SerialMonitor = class {
    constructor() { this.el = $('serialLog'); this.auto = $('autoscroll'); this.lastKey = null; }
    render(car, force) {
      if (!car) { if (this.lastKey !== 'none') { this.el.innerHTML = ''; this.lastKey = 'none'; } return; }
      const key = car.team.id + ':' + car.serialVer;
      if (!force && key === this.lastKey) return;
      this.lastKey = key;
      const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
      this.el.innerHTML = car.serial.slice(-220).map((l) => `<div class="${l.cls || ''}"><span class="t">${RR.fmtTime(l.t)}</span>${esc(l.text)}</div>`).join('');
      if (this.auto.checked) this.el.scrollTop = this.el.scrollHeight;
    }
  };
})();
