/* RoboRace Academy — Arduino sistem raporu: donanım listesi, pin haritası, kablolar, devre kontrolü,
   güç bütçesi, kod analizi, yarış performansı, öneriler. Yazdırılabilir / HTML olarak indirilebilir. */
(function () {
  const RR = (window.RR = window.RR || {});
  const HW = RR.HW;
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  function analyzeCode(code, profile) {
    const c = code || '';
    const has = (re) => re.test(c);
    const uses = {
      'Mesafe sensörü': has(/mesafeOku|pulseIn/), 'Çizgi sensörü': has(/cizgi(Sol|Orta|Sag)|IR_/), 'Motorlar': has(/motorlar|motorSol|motorSag|ileri|geri|sola|saga|analogWrite\s*\(\s*ENA/),
      'Dijital çıkış': has(/digitalWrite/), 'PWM': has(/analogWrite/), 'Dijital giriş': has(/digitalRead/), 'Analog giriş': has(/analogRead/),
      'Bekleme (delay)': has(/delay\s*\(/), 'Zaman (millis)': has(/millis/), 'Seri Monitör': has(/Serial\./), 'Servo': has(/Servo/), 'LCD': has(/lcd\./), 'Buzzer': has(/tone\s*\(/), 'DHT': has(/DHT/),
    };
    const fns = [...c.matchAll(/\b(?:void|int|float|bool|long)\s+(\w+)\s*\(/g)].map((m) => m[1]);
    const tips = [];
    if (profile.us.ok && !uses['Mesafe sensörü'] && profile.mode === 'car') tips.push('Mesafe sensörü takılı ama kodda kullanılmıyor — engel/bariyer için mesafeOku() ekle.');
    if (!/Serial\.begin/.test(c) && /Serial\.print/.test(c)) tips.push('Serial.println kullanılıyor ama Serial.begin(9600) yok.');
    if ((c.match(/delay\s*\(/g) || []).length > 6) tips.push('Çok fazla delay() var — sensörleri geç okursun. millis() ile zamanlamayı dene.');
    if (/while\s*\(\s*(true|1)\s*\)/.test(c)) tips.push('while(true) döngüsü loop()\'u kilitleyebilir.');
    if (profile.mode === 'car' && !/sonYon|last|onceki/i.test(c)) tips.push('Çizgi kaybolunca son görülen yönü hatırlayan bir değişken (ör. sonYon) virajlarda çok işe yarar.');
    return { lines: RR.countLines(c), chars: c.length, uses, fns, tips };
  }

  RR.buildReport = function (d) {
    const p = d.profile, hw = d.hw;
    const bc = p.board;
    const now = new Date();
    const counts = {};
    hw.parts.forEach((x) => (counts[x.type] = (counts[x.type] || 0) + 1));
    const bom = Object.entries(counts).map(([t, n]) => ({ c: HW.CATALOG[t], n }));
    const total = bom.reduce((s, r) => s + r.c.price * r.n, 0) + Math.ceil(hw.wires.length / 10) * 30;
    const code = analyzeCode(d.code, p);
    const bat = p.battery;
    const mA = p.currentmA;
    const life = bat ? (bat.mAh / Math.max(1, mA)) * 60 * 0.8 : null;
    const ico = { err: '✖', warn: '⚠', ok: '✔', info: 'ℹ' };
    const tips = [...code.tips];
    if (p.errs) tips.unshift(`Devrede ${p.errs} kritik hata var — önce bunları düzelt (kırmızı satırlar).`);
    if (p.motors.motorL.pol < 0 || p.motors.motorR.pol < 0) tips.push('Ters bağlı motor: M+ / M− kablolarını yer değiştir ya da kodda o motorun hızını eksi yap.');
    const race = d.race;
    if (race && race.car) {
      const c = race.car;
      if (c.collisions) tips.push(`${c.collisions} çarpışma = +${c.collisions * RR.CONST.PENALTY} sn ceza. Virajlarda iç tekeri yavaşlat, engele mesafe sensörüyle tepki ver.`);
      if (c.stats.n && c.stats.onLine / c.stats.n < 0.8) tips.push('Araç zamanın %20\'sinden fazlasında çizgiyi kaybetti — dönüş hızlarını düşür ya da sonYon hafızası ekle.');
    }
    const speedChart = (h) => {
      if (!h || h.length < 2) return '';
      const w = 600, ht = 120;
      const pts = h.map((s, i) => `${(i / (h.length - 1)) * w},${ht - (Math.min(RR.CONST.VMAX, s.v) / RR.CONST.VMAX) * (ht - 10) - 4}`).join(' ');
      return `<svg viewBox="0 0 ${w} ${ht}" class="rp-chart"><polyline points="${pts}" fill="none" stroke="#0ea5e9" stroke-width="2"/></svg>`;
    };
    return `
    <article class="rp">
      <header class="rp-head">
        <div><div class="rp-kicker">AYBÜ Robot Atölyesi · Arduino Sistem Raporu</div><h1>${esc(d.title)}</h1>
        <div class="rp-meta">${esc(d.team)} · ${now.toLocaleDateString('tr-TR')} ${now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}${bc ? ' · Kart: ' + esc(bc.name) : ''}</div></div>
        <div class="rp-score ${p.errs ? 'bad' : p.warns ? 'mid' : 'good'}"><b>${p.score}</b><span>Devre sağlığı</span></div>
      </header>
      <section class="rp-kpis">
        <div><b>${hw.parts.length}</b><span>parça</span></div>
        <div><b>${hw.wires.length}</b><span>kablo</span></div>
        <div><b>${code.lines}</b><span>satır kod</span></div>
        <div><b>${p.errs}/${p.warns}</b><span>hata / uyarı</span></div>
        ${race && race.car ? `<div><b>${race.car.finished ? RR.fmtTime(race.car.finishTime + race.car.collisions * RR.CONST.PENALTY, ':') : Math.round(race.car.pct() * 100) + '%'}</b><span>${race.car.finished ? 'toplam süre' : 'ilerleme'}</span></div>` : ''}
        ${d.missions ? `<div><b>${d.missions.filter((m) => m.done).length}/${d.missions.length}</b><span>görev</span></div>` : ''}
      </section>

      <h2>1. Donanım listesi (BOM)</h2>
      <table><thead><tr><th></th><th>Parça</th><th>Adet</th><th>Simülasyon</th><th>Tahmini fiyat</th></tr></thead><tbody>
      ${bom.map((r) => `<tr><td class="rp-art">${RR.artSvg(r.c.type, r.c.props)}</td><td><b>${esc(r.c.name)}</b><br><small>${esc(r.c.desc)}</small></td><td>${r.n}</td><td>${r.c.sim ? '✔' : '◌ görsel'}</td><td>${r.c.price * r.n} ₺</td></tr>`).join('')}
      <tr><td></td><td>Jumper kablolar</td><td>${hw.wires.length}</td><td>✔</td><td>${Math.ceil(hw.wires.length / 10) * 30} ₺</td></tr>
      </tbody><tfoot><tr><td></td><td colspan="3"><b>Toplam (yaklaşık)</b></td><td><b>${total} ₺</b></td></tr></tfoot></table>

      <h2>2. Pin haritası</h2>
      ${p.pinMap.length ? `<table><thead><tr><th>Kart pini</th><th>Tür</th><th>Bağlı olduğu</th></tr></thead><tbody>
      ${p.pinMap.map((r) => `<tr><td class="mono">${esc(r.pin)}</td><td>${r.num == null ? 'güç' : /^A/.test(r.pin) ? 'analog' : bc && (bc.pwm === 'all' || bc.pwm.includes(r.num)) ? 'dijital · PWM ~' : 'dijital'}</td><td>${r.to.map(esc).join(', ')}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Karta bağlı kablo yok.</p>'}

      <h2>3. Kablo listesi</h2>
      <table><thead><tr><th></th><th>Nereden</th><th>Nereye</th></tr></thead><tbody>
      ${hw.wires.map((w) => `<tr><td><i class="rp-sw" style="background:${w.color}"></i></td><td class="mono">${esc(w.a)}</td><td class="mono">${esc(w.b)}</td></tr>`).join('')}</tbody></table>

      <h2>4. Devre kontrolü</h2>
      <ul class="rp-issues">${p.issues.map((i) => `<li class="${i.lv}"><span>${ico[i.lv]}</span>${esc(i.t)}</li>`).join('')}</ul>

      <h2>5. Güç bütçesi</h2>
      <table><tbody>
        <tr><td>Toplam tahmini akım</td><td><b>${mA} mA</b> ${p.motors.motorL.ch || p.motors.motorR.ch ? '(motorlar tam yükte)' : ''}</td></tr>
        <tr><td>Güç kaynağı</td><td>${bat ? `${esc(bat.name)} — ${bat.power} V, ${bat.mAh} mAh` : p.mode === 'car' ? '<b>Yok!</b>' : 'USB (bilgisayar) — 5 V, ~500 mA'}</td></tr>
        ${life ? `<tr><td>Tahmini çalışma süresi</td><td><b>${life > 120 ? (life / 60).toFixed(1) + ' saat' : Math.round(life) + ' dakika'}</b> (%80 verimle)</td></tr>` : ''}
        ${!bat && mA > 450 ? '<tr><td colspan="2">⚠ USB 500 mA sınırını aşıyor olabilir — harici güç kullan.</td></tr>' : ''}
      </tbody></table>

      <h2>6. Kod analizi</h2>
      <p>${code.lines} satır · ${code.fns.length} fonksiyon (${code.fns.map(esc).join(', ') || '—'})</p>
      <div class="rp-tags">${Object.entries(code.uses).map(([k, v]) => `<span class="${v ? 'on' : ''}">${v ? '✔' : '·'} ${k}</span>`).join('')}</div>

      ${race && race.car ? `<h2>7. Yarış performansı — ${esc(race.room)}</h2>
      <table><thead><tr><th>Takım</th><th>Şerit</th><th>Tur süreleri</th><th>Ort. / maks. hız</th><th>Çizgide</th><th>Çarpışma</th><th>Sonuç</th></tr></thead><tbody>
      ${race.cars.map((c) => `<tr><td style="color:${c.team.color}"><b>${esc(c.team.name)}</b></td><td>${c.laneIdx + 1}</td><td class="mono">${c.lapTimes.map((t) => RR.fmtTime(t, ':')).join(' · ') || '—'}</td>
        <td>${c.stats.n ? (c.stats.sumV / c.stats.n).toFixed(1) : 0} / ${c.stats.maxV.toFixed(1)} cm/s</td><td>${c.stats.n ? Math.round((c.stats.onLine / c.stats.n) * 100) : 0}%</td><td>${c.collisions}</td>
        <td>${c.finished ? RR.fmtTime(c.finishTime + c.collisions * RR.CONST.PENALTY, ':') : Math.round(c.pct() * 100) + '%'}</td></tr>`).join('')}</tbody></table>
      <div class="rp-chart-wrap"><div class="muted">${esc(race.car.team.name)} — son 12 sn hız grafiği</div>${speedChart(race.car.history)}</div>` : ''}

      ${d.missions ? `<h2>${race ? 8 : 7}. Görevler</h2><ul class="rp-issues">${d.missions.map((m) => `<li class="${m.done ? 'ok' : 'info'}"><span>${m.done ? '🏅' : '◯'}</span>${esc(m.t)}</li>`).join('')}</ul>` : ''}

      <h2>Öneriler</h2>
      <ul class="rp-tips">${(tips.length ? tips : ['Harika! Devre ve kod temiz görünüyor. Daha hızlı tur için PWM değerlerini kademeli artır.']).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>

      <h2>Ek: Program kodu</h2>
      <pre class="rp-code">${esc(d.code)}</pre>
    </article>`;
  };

  RR.showReport = function (d) {
    const view = document.getElementById('reportView');
    document.getElementById('reportBody').innerHTML = RR.buildReport(d);
    view.hidden = false;
    document.body.classList.add('report-open');
    document.getElementById('reportClose').onclick = () => { view.hidden = true; document.body.classList.remove('report-open'); };
    document.getElementById('reportPrint').onclick = () => window.print();
    document.getElementById('reportDownload').onclick = () => {
      const css = [...document.styleSheets].map((s) => { try { return [...s.cssRules].map((r) => r.cssText).join('\n'); } catch { return ''; } }).join('\n');
      const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${esc(d.title)} — Rapor</title><style>${css}</style></head><body class="report-file">${document.getElementById('reportBody').innerHTML}</body></html>`;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
      a.download = `AYBU-Robot-Atolyesi-Rapor-${d.title.replace(/[^\wğüşöçıİĞÜŞÖÇ]+/g, '-')}.html`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    };
  };
})();
