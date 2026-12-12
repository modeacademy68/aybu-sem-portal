/* RoboRace Academy — Eğitmen Paneli / Takım Takip (büyük pano): takım kartları, skor, canlı akış, konsol, hızlı işlemler, ayarlar. */
(function () {
  const RR = (window.RR = window.RR || {});
  const C = RR.CONST;
  const $ = (id) => document.getElementById(id);
  const S = RR.store;
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const RING = 2 * Math.PI * 40;

  // çizgi stilinde sevimli robot araba ikonu
  const carArt = (col) => `<svg viewBox="0 0 140 100" class="td-car" style="--c:${col}"><g fill="none" stroke="${col}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
    <path d="M22 62 l10 -22 h58 l16 22 z" fill="${col}22"/><path d="M40 40 l6 -12 h34 l8 12"/><rect x="52" y="10" width="26" height="18" rx="5" fill="${col}22"/>
    <circle cx="60" cy="19" r="3.5"/><circle cx="71" cy="19" r="3.5"/><path d="M65 10 v-6"/><circle cx="65" cy="3" r="2"/>
    <path d="M58 52 q7 6 14 0"/><circle cx="57" cy="47" r="2.5" fill="${col}"/><circle cx="73" cy="47" r="2.5" fill="${col}"/>
    <circle cx="36" cy="72" r="15" fill="#0b1224"/><circle cx="36" cy="72" r="7"/><circle cx="104" cy="72" r="15" fill="#0b1224"/><circle cx="104" cy="72" r="7"/>
    <path d="M18 64 h8 M114 64 h8"/><path d="M92 40 h10 l6 8"/></g></svg>`;
  const spark = (hist, col) => {
    const h = (hist || []).slice(-60);
    if (h.length < 2) return `<svg viewBox="0 0 160 40" class="td-spark"><path d="M0 34 H160" stroke="${col}" stroke-opacity=".4" stroke-width="2"/></svg>`;
    const pts = h.map((p, i) => `${(i / (h.length - 1)) * 160},${36 - (Math.min(C.VMAX, p.v) / C.VMAX) * 30}`).join(' ');
    return `<svg viewBox="0 0 160 40" class="td-spark"><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
  };

  RR.Dashboard = class {
    constructor(app) { this.app = app; this.tab = 'teams'; this.built = false; }
    build() {
      if (this.built) return;
      this.built = true;
      document.querySelectorAll('[data-tdt]').forEach((b) => (b.onclick = () => { this.tab = b.dataset.tdt; document.querySelectorAll('[data-tdt]').forEach((x) => x.classList.toggle('on', x === b)); this.render(true); }));
      $('tdStartAll').onclick = () => this.allRaces('start');
      $('tdStopAll').onclick = () => this.allRaces('pause');
      $('tdResetAll').onclick = () => this.allRaces('reset');
      $('tdConsoleForm').onsubmit = (e) => { e.preventDefault(); const v = $('tdConsole').value.trim(); if (v) { this.command(v); $('tdConsole').value = ''; } };
    }
    open() { this.build(); this.render(true); }

    allRaces(act) {
      const races = Object.values(this.app.races).filter((r) => r.world.cars.length);
      if (!races.length) { RR.toast('Hiçbir pistte araç yok — Yarış Odaları\'ndan takım ekle.', 'err'); return; }
      races.forEach((r) => this.app[act](r));
      this.app.event(act === 'start' ? '▶' : act === 'pause' ? '■' : '↺', `${races.length} pist: ${act === 'start' ? 'yarış başlatıldı' : act === 'pause' ? 'durduruldu' : 'sıfırlandı'}`, '#22d3ee');
      this.render(true);
    }
    command(line) {
      const [cmd, ...rest] = line.split(/\s+/);
      const arg = rest.join(' ');
      const c = cmd.toLocaleLowerCase('tr');
      const room = (a) => { const k = Object.keys(RR.ROOMS).find((r) => r === a || ('oda' + a) === r); return k ? [this.app.races[k]] : Object.values(this.app.races).filter((r) => r.world.cars.length); };
      this.app.event('›', line, '#94a3b8', true);
      if (c === 'başlat' || c === 'baslat') room(arg).forEach((r) => this.app.start(r));
      else if (c === 'durdur') room(arg).forEach((r) => this.app.pause(r));
      else if (c === 'sıfırla' || c === 'sifirla') room(arg).forEach((r) => this.app.reset(r));
      else if (c === 'mesaj') { Object.values(this.app.races).forEach((r) => r.world.cars.forEach((car) => this.app.log(car, `📢 Eğitmen: ${arg}`, 'sys'))); this.app.event('📢', `Mesaj gönderildi: ${arg}`, '#facc15'); }
      else if (c === 'hız' || c === 'hiz') { const v = +arg; if ([1, 2, 4].includes(v)) { this.app.speedMul = v; this.app.event('⏩', `Simülasyon hızı ${v}×`, '#22d3ee'); } }
      else this.app.event('ℹ', 'Komutlar: başlat [oda1], durdur, sıfırla, mesaj <metin>, hız 1|2|4', '#94a3b8');
      this.render(true);
    }

    teamCard(team) {
      const f = this.app.carOfTeam(team.id);
      const car = f && f.car, race = f && f.race;
      const col = team.color;
      let status = ['İnaktif', 'off'];
      if (team.offline) status = ['Çevrimdışı', 'off'];
      else if (car) {
        if (car.runtime && car.runtime.error) status = ['Kod hatası', 'err'];
        else if (!car.profile.power.brain) status = ['Enerji yok', 'err'];
        else if (car.finished) status = ['Bitirdi', 'done'];
        else if (race.state === 'running') status = ['Aktif', 'on'];
        else status = ['Hazır', 'ready'];
      } else status = ['Odaya atanmadı', 'off'];
      const pct = car ? Math.round(car.pct() * 100) : 0;
      const lines = RR.countLines(team.user ? this.app.editor.value : team.code);
      const t = race ? race.world.time : 0;
      const bat = car && car.profile.battery ? Math.max(5, Math.round(100 - ((t / 3600) * car.profile.currentmA / car.profile.battery.mAh) * 100 * 25)) : 0;
      const conn = car ? (car.profile.power.brain ? 'Güçlü' : 'Yok') : '—';
      const sens = car ? (car.profile.us.ok ? `${Math.round(car.sensors.us)} cm` : car.profile.ir.ok ? `IR ${car.sensors.irL}${car.sensors.irM}${car.sensors.irR}` : '—') : '—';
      return `<div class="td-card st-${status[1]}" style="--c:${col}">
        <div class="td-card-head"><h3>${esc(team.name)}${team.user ? ' <small>(Sen)</small>' : ''}</h3><span class="td-st"><i></i>${status[0]}</span></div>
        <div class="td-card-grid">
          <div class="td-carbox">${carArt(col)}
            <div class="td-mini"><span>Bağlantı: <b class="${conn === 'Güçlü' ? 'g' : 'r'}">${conn}</b> ${conn === 'Güçlü' ? '📶' : ''}</span><span>Batarya: <b>${car ? bat + ' %' : '—'}</b></span><span>Sensör: <b>${sens}</b></span></div></div>
          <div class="td-ringbox"><span class="td-lbl">İlerleme</span>
            <svg viewBox="0 0 100 100" class="td-ring"><circle cx="50" cy="50" r="40" stroke="#1c2a44" stroke-width="9" fill="none"/><circle cx="50" cy="50" r="40" stroke="${col}" stroke-width="9" fill="none" stroke-linecap="round" stroke-dasharray="${RING}" stroke-dashoffset="${RING * (1 - pct / 100)}" transform="rotate(-90 50 50)" style="filter:drop-shadow(0 0 6px ${col})"/><text x="50" y="57" text-anchor="middle" class="td-ringtxt">${pct}%</text></svg>
            <div class="td-mini"><span>Tur: <b>${car ? `${car.lap()}/${car.world.laps}` : '—'}</b></span><span>Çarpışma: <b>${car ? car.collisions : '—'}</b></span><span>${car ? `${esc(race.world.room.short)} · Ş${car.laneIdx + 1}` : '—'}</span></div></div>
          <div class="td-codebox"><span class="td-lbl">Yazılan Kod</span><div class="td-big"><b style="color:${col}">${lines}</b> satır kod</div></div>
          <div class="td-speedbox"><span class="td-lbl">Hız: <b>${car ? (Math.abs(car.speed) / 100).toFixed(2) : '0.00'} m/s</b></span>${spark(car && car.history, col)}</div>
        </div>
        <div class="td-card-foot">${car ? `<button class="mini-btn" data-watch="${team.id}">👁 İzle</button>` : `<span class="muted">${team.offline ? 'Takım bağlı değil' : 'Yarış Odaları sekmesinden bir şeride ekle'}</span>`}<span class="muted">👥 ${esc(team.members)}</span></div>
      </div>`;
    }

    render(full) {
      if (this.app.view !== 'teacher') return;
      const body = $('tdBody');
      if (this.tab === 'teams') body.innerHTML = `<div class="td-cards">${RR.TEAMS.map((t) => this.teamCard(t)).join('')}</div>`;
      else if (full && this.tab === 'rooms') { body.innerHTML = '<div id="tdRooms" class="td-rooms"></div>'; RR.renderRooms(this.app, $('tdRooms')); }
      else if (this.tab === 'board') { body.innerHTML = Object.values(this.app.races).map((r) => `<div class="td-board-room"><div id="tdb_${r.id}"></div></div>`).join(''); Object.values(this.app.races).forEach((r) => RR.renderBoard(this.app, $('tdb_' + r.id), r)); }
      else if (full && this.tab === 'settings') this.renderSettings(body);
      else if (full && this.tab === 'tasks') RR.renderTeacherTasks(body);
      body.querySelectorAll('[data-watch]').forEach((b) => (b.onclick = () => { location.hash = '#/yaris'; setTimeout(() => { this.app.focusTeam(b.dataset.watch); this.app.renderer.setCamMode('close'); }, 150); }));
      // skor kutusu
      const rows = [];
      for (const r of Object.values(this.app.races)) for (const c of r.world.cars) rows.push({ c, r });
      rows.sort((a, b) => (b.c.finished - a.c.finished) || (a.c.finished ? RR.carTotal(a.c) - RR.carTotal(b.c) : b.c.pct() - a.c.pct()));
      $('tdScore').innerHTML = rows.length ? rows.slice(0, 5).map(({ c, r }, i) => `<div class="td-srow ${i === 0 ? 'top' : ''}"><span class="td-rank">${i + 1}</span>${carArt(c.team.color).replace('class="td-car"', 'class="td-car sm"')}<b>${esc(c.team.name)}</b><span class="mono">${c.finished ? RR.fmtTime(RR.carTotal(c)) : Math.round(c.pct() * 100) + '%'}</span></div>`).join('') : '<div class="empty">Pistlerde araç yok.</div>';
      // akış
      const feed = this.app.feed || [];
      $('tdFeed').innerHTML = feed.slice(-40).reverse().map((e) => `<div class="td-ev ${e.cmd ? 'cmd' : ''}"><span class="td-evi" style="color:${e.color}">${e.icon}</span><div><div>${esc(e.text)}</div><small>${RR.ago(e.at)}</small></div></div>`).join('') || '<div class="empty">Henüz olay yok. Yarış başlayınca burada görünür.</div>';
    }

    renderSettings(el) {
      const st = S.get('settings', {});
      el.innerHTML = `<div class="td-settings">
        <label>🏁 Tur sayısı <select id="tdLaps">${[1, 2, 3, 4, 5].map((n) => `<option ${n === C.LAPS ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label>⚠ Çarpışma cezası (sn) <select id="tdPen">${[0, 1, 2, 3, 5].map((n) => `<option ${n === C.PENALTY ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label>⏱ Süre sınırı (sn) <select id="tdLimit">${[60, 120, 240, 360, 600].map((n) => `<option ${n === this.app.raceLimit ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <label>⏩ Simülasyon hızı <select id="tdSpeed">${[1, 2, 4].map((n) => `<option ${n === this.app.speedMul ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <p class="muted">Tur sayısı ve ceza bir sonraki <b>↺ Sıfırla</b> ile tüm pistlerde geçerli olur. Ayarlar bu bilgisayarda saklanır.</p>
        <button class="hud-btn reset" id="tdApply">✔ Kaydet ve tüm pistleri sıfırla</button></div>`;
      $('tdApply').onclick = () => {
        C.LAPS = +$('tdLaps').value; C.PENALTY = +$('tdPen').value; this.app.raceLimit = +$('tdLimit').value; this.app.speedMul = +$('tdSpeed').value;
        S.set('settings', { ...st, laps: C.LAPS, penalty: C.PENALTY, limit: this.app.raceLimit });
        S.del('room_rules'); // eğitmen ayarı: oda 1-3'teki özel kuralları sıfırlar
        Object.values(RR.ROOMS).forEach((r) => { if (r.id !== 'ozel') delete r.rules; });
        Object.values(this.app.races).forEach((r) => this.app.reset(r));
        this.app.event('⚙', `Ayarlar: ${C.LAPS} tur, ${C.PENALTY} sn ceza, ${this.app.raceLimit} sn sınır`, '#a855f7');
        RR.toast('Ayarlar kaydedildi ✓', 'ok');
      };
    }
  };
})();
