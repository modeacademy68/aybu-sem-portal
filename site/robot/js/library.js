/* RoboRace Academy — Parça Kütüphanesi penceresi: kategoriler, arama, büyük kartlar, ayrıntı paneli. */
(function () {
  const RR = (window.RR = window.RR || {});
  const HW = RR.HW;
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const PIN_KIND = (t, n) => (t === 'v' || /^(5V|VCC|3V3|VIN|12V|\+)$/.test(n) ? ['güç', 'pw'] : t === 'g' || /^(GND|-|COM)$/.test(n) ? ['toprak (GND)', 'gnd'] : t === 'm' || t === 'o' ? ['motor', 'mot'] : t === 'p' ? ['pil +', 'pw'] : t === 'n' ? ['pil −', 'gnd'] : ['sinyal', 'sig']);
  const KID = {
    brain: 'Robotun beyni ve enerjisi. Kod kartta çalışır, pil her şeye güç verir.',
    move: 'Robotu hareket ettiren ve ışık/ses çıkaran parçalar.',
    sense: 'Robotun gözleri ve kulakları: çevreyi algılar.',
    comm: 'Robotla uzaktan konuşmak için (Bluetooth, kumanda).',
    display: 'Robotun bilgileri gösterdiği ekranlar.',
    extra: 'Düğmeler, ayar topuzları ve gövde.',
  };
  const usedIn = (type) => {
    const out = [];
    if (HW.carStandard().parts.some((p) => p.type === type)) out.push('🚗 Araba');
    for (const [k, f] of Object.entries(HW.PROJECT_HW)) if (f().parts.some((p) => p.type === type)) out.push({ led: '💡 LED örneği', traffic: '🚦 Trafik örneği', sensor: '🌡 Sensör örneği', robot: '🛠 Atölye' }[k]);
    return out;
  };

  RR.Library = {
    open(onPick) {
      let dlg = document.getElementById('libDialog');
      if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'libDialog'; dlg.className = 'lib2'; document.body.appendChild(dlg); }
      this.onPick = onPick;
      this.cat = this.cat || 'all';
      this.q = '';
      this.simOnly = false;
      this.sel = null;
      this.render(dlg);
      dlg.showModal();
      setTimeout(() => { const s = dlg.querySelector('.lib2-search'); s && s.focus(); }, 50);
    },
    items() {
      return Object.values(HW.CATALOG).filter((c) => !c.noPlace && (this.cat === 'all' || c.cat === this.cat) && (!this.simOnly || c.sim) && (!this.q || (c.name + ' ' + c.short + ' ' + c.desc).toLocaleLowerCase('tr').includes(this.q)));
    },
    render(dlg) {
      const all = Object.values(HW.CATALOG).filter((c) => !c.noPlace);
      const cats = [['all', '🧩 Tüm parçalar', all.length], ...HW.CATEGORIES.map(([k, t]) => [k, t, all.filter((c) => c.cat === k).length])];
      const items = this.items();
      dlg.innerHTML = `
        <div class="lib2-head">
          <div class="lib2-title"><img src="assets/logo-192.png?v=7" alt=""/><div><h2>Parça Kütüphanesi</h2><p>${this.onPick ? 'Bir parçaya tıkla, sonra <b>➕ Ekle</b>.' : 'Robotik setindeki parçaları incele. Atölyede ya da garajda kullanabilirsin.'}</p></div></div>
          <input type="search" class="lib2-search" placeholder="🔎 Ara: servo, LED, sensör…" value="${esc(this.q)}"/>
          <label class="lib2-sim"><input type="checkbox" ${this.simOnly ? 'checked' : ''}/> Sadece çalışanlar ✔</label>
          <button class="lib2-x" data-close aria-label="Kapat">✕</button>
        </div>
        <div class="lib2-main">
          <nav class="lib2-cats">${cats.map(([k, t, n]) => `<button class="${this.cat === k ? 'on' : ''}" data-cat="${k}"><span>${t}</span><em>${n}</em></button>`).join('')}</nav>
          <section class="lib2-grid-wrap">
            ${this.cat !== 'all' ? `<div class="lib2-cat-hint">${KID[this.cat]}</div>` : ''}
            <div class="lib2-grid">${items.map((c) => `
              <button class="lib2-card ${this.sel === c.type ? 'on' : ''}" data-type="${c.type}">
                <div class="lib2-art">${RR.artSvg(c.type, c.props)}</div>
                <b>${esc(c.short)}</b>
                <span class="tag ${c.sim ? 'sim' : 'vis'}">${c.sim ? '✔ çalışır' : '◌ görsel'}</span>
              </button>`).join('') || '<div class="empty">Bu aramayla parça bulunamadı.</div>'}</div>
          </section>
          <aside class="lib2-detail">${this.detail()}</aside>
        </div>`;
      dlg.querySelector('[data-close]').onclick = () => dlg.close();
      dlg.onclick = (e) => { if (e.target === dlg) dlg.close(); };
      dlg.querySelectorAll('[data-cat]').forEach((b) => (b.onclick = () => { this.cat = b.dataset.cat; this.render(dlg); }));
      const s = dlg.querySelector('.lib2-search');
      s.oninput = () => { this.q = s.value.toLocaleLowerCase('tr'); const pos = s.selectionStart; this.render(dlg); const n = dlg.querySelector('.lib2-search'); n.focus(); n.setSelectionRange(pos, pos); };
      dlg.querySelector('.lib2-sim input').onchange = (e) => { this.simOnly = e.target.checked; this.render(dlg); };
      dlg.querySelectorAll('[data-type]').forEach((b) => {
        b.onclick = () => { this.sel = b.dataset.type; this.render(dlg); };
        b.ondblclick = () => { if (this.onPick) { this.onPick(b.dataset.type); dlg.close(); } };
      });
      const add = dlg.querySelector('[data-add]');
      if (add) add.onclick = () => { this.onPick(this.sel); dlg.close(); };
    },
    detail() {
      if (!this.sel) return `<div class="lib2-empty"><div class="lib2-bigicon">👈</div><b>Bir parça seç</b><p>Ne işe yaradığını, kaç pini olduğunu ve nasıl bağlanacağını burada görürsün.</p></div>`;
      const c = HW.CATALOG[this.sel];
      const groups = {};
      c.pins.forEach((p) => { const [k, cls] = PIN_KIND(p.t, p.n); (groups[k] = groups[k] || { cls, list: [] }).list.push(p.n); });
      const used = usedIn(c.type);
      return `<div class="lib2-dart">${RR.artSvg(c.type, c.props)}</div>
        <h3>${esc(c.name)}</h3>
        <div class="lib2-tags"><span class="tag ${c.sim ? 'sim' : 'vis'}">${c.sim ? '✔ Simülasyonda çalışır' : '◌ Görsel parça (simülasyonu yakında)'}</span><span class="tag">~${c.price}₺</span>${c.mA ? `<span class="tag">⚡ ${c.mA} mA</span>` : ''}</div>
        <p class="lib2-desc">${esc(c.desc)}</p>
        ${c.pins.length ? `<div class="section-title">🔌 Pinleri (${c.pins.length})</div>${Object.entries(groups).map(([k, g]) => `<div class="lib2-pins"><span class="pk ${g.cls}">${k}</span>${g.list.map((n) => `<code class="${g.cls}">${esc(n)}</code>`).join('')}</div>`).join('')}` : '<p class="muted">Pini yok — mekanik parça.</p>'}
        ${used.length ? `<div class="section-title">📦 Nerede var?</div><div class="lib2-used">${used.map((u) => `<span>${u}</span>`).join('')}</div>` : ''}
        ${this.onPick ? '<button class="big-btn primary" data-add>➕ Ekle</button>' : ''}`;
    },
  };
})();
