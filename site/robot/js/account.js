/* RoboRace Academy — hesap (e-posta ile yerel giriş), projeler, "Yeni Proje" penceresi, parça tepsisi. */
(function () {
  const RR = (window.RR = window.RR || {});
  const S = RR.store;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  /* Profil avatarları: logoyla aynı dilde çizilmiş 8 robot yüzü (emoji yerine). Kimlik: "bot:0".."bot:7". */
  const BOTS = [
    { c: '#FFC83D', head: 'sq', eye: 'dot', top: 'ant', n: 'Sarı robot' },
    { c: '#6AA8FF', head: 'round', eye: 'visor', top: 'two', n: 'Mavi robot' },
    { c: '#3FCF8E', head: 'wide', eye: 'happy', top: 'ant', n: 'Yeşil robot' },
    { c: '#FF7A59', head: 'tall', eye: 'sq', top: 'bolt', n: 'Turuncu robot' },
    { c: '#36C5D0', head: 'sq', eye: 'visor', top: 'two', n: 'Turkuaz robot' },
    { c: '#FF8FB1', head: 'round', eye: 'happy', top: 'ant', n: 'Pembe robot' },
    { c: '#B6E05A', head: 'tall', eye: 'dot', top: 'none', n: 'Fıstık yeşili robot' },
    { c: '#C3CCDA', head: 'wide', eye: 'sq', top: 'bolt', n: 'Gümüş robot' },
  ];
  const AVATARS = BOTS.map((_, i) => 'bot:' + i);
  const INK = '#1B1607';
  const botIndex = (a) => {
    if (typeof a === 'string' && /^bot:\d$/.test(a)) return +a.slice(4) % BOTS.length;
    let h = 0; for (const ch of String(a || '')) h = (h * 31 + ch.codePointAt(0)) >>> 0; // eski emoji avatarlar
    return h % BOTS.length;
  };
  RR.avatarSvg = (a) => {
    const b = BOTS[botIndex(a)];
    const head = { sq: '<rect x="9" y="13" width="22" height="18" rx="6"/>', round: '<circle cx="20" cy="22" r="11"/>', wide: '<rect x="6" y="15" width="28" height="15" rx="7"/>', tall: '<rect x="11" y="11" width="18" height="21" rx="7"/>' }[b.head];
    const top = { ant: '<path d="M20 13V8" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/><circle cx="20" cy="7" r="2.6"/>', two: '<path d="M14 14l-2-5M26 14l2-5" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>', bolt: '<rect x="16.5" y="7.5" width="7" height="4" rx="1.5"/>', none: '' }[b.top];
    const eyes = { dot: '<circle cx="15.5" cy="22" r="2.7"/><circle cx="24.5" cy="22" r="2.7"/>', visor: '<rect x="12" y="19.5" width="16" height="5" rx="2.5"/>', happy: '<path d="M12.5 23.5q3-4 6 0M21.5 23.5q3-4 6 0" fill="none" stroke="' + b.c + '" stroke-width="2.4" stroke-linecap="round"/>', sq: '<rect x="13" y="19.5" width="5" height="5" rx="1.2"/><rect x="22" y="19.5" width="5" height="5" rx="1.2"/>' }[b.eye];
    return `<svg class="bot-av" viewBox="0 0 40 40" role="img" aria-label="${b.n}"><rect width="40" height="40" rx="12" fill="${b.c}"/><g fill="${INK}">${top}${head}</g><g fill="${b.c}">${eyes}</g></svg>`;
  };
  RR.avatarHtml = (u) => (u && u.photo ? `<img src="${esc(u.photo)}" alt="" referrerpolicy="no-referrer"/>` : RR.avatarSvg(u && u.avatar));
  RR.avatarPickerHtml = () => `<div class="acc-av-block"><div class="acc-av-label">Profil resmi <span class="muted">(isteğe bağlı)</span></div><div class="acc-avatars" role="radiogroup" aria-label="Profil resmi">${AVATARS.map((a, i) => `<button type="button" role="radio" aria-checked="false" data-av="${a}" title="${BOTS[i].n}" aria-label="${BOTS[i].n}">${RR.avatarSvg(a)}<span class="av-check" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7"/></svg></span></button>`).join('')}</div><div class="acc-av-picked" aria-live="polite">Seçmezsen sana bir robot verilir.</div></div>`;
  RR.bindAvatarPicker = (root, onPick) => {
    let av = null;
    const note = root.querySelector('.acc-av-picked');
    root.querySelectorAll('[data-av]').forEach((b) => (b.onclick = () => {
      av = av === b.dataset.av ? null : b.dataset.av;
      root.querySelectorAll('[data-av]').forEach((x) => { const on = x.dataset.av === av; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); });
      if (note) { note.textContent = av ? 'Seçildi: ' + BOTS[botIndex(av)].n : 'Seçmezsen sana bir robot verilir.'; note.classList.toggle('on', !!av); }
      onPick && onPick(av);
    }));
  };
  const GUEST_SVG = '<svg class="guest-av" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/></svg>';

  /* ---------------- Hesap ---------------- */
  const hash = (str) => { let h = 2166136261; for (const c of str) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  RR.Account = {
    current() { try { return JSON.parse(localStorage.getItem('rr2_session') || 'null'); } catch { return null; } },
    users() { try { return JSON.parse(localStorage.getItem('rr2_users') || '[]'); } catch { return []; } },
    login({ email, name, avatar, school, uidKey }) {
      email = String(email || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Geçerli bir e-posta yaz (ör. ali@okul.com).';
      name = String(name || '').trim().slice(0, 24) || email.split('@')[0];
      const uid = hash(uidKey || email);
      const users = this.users();
      let u = users.find((x) => x.uid === uid);
      if (u) Object.assign(u, { name: name || u.name, avatar: avatar || u.avatar, school: school ?? u.school, last: Date.now() });
      else { u = { uid, uidKey: uidKey || null, email, name, avatar: avatar || 'bot:' + botIndex(email + name), school: school || '', created: Date.now(), last: Date.now() }; users.push(u); }
      try { localStorage.setItem('rr2_users', JSON.stringify(users)); localStorage.setItem('rr2_session', JSON.stringify(u)); } catch { return 'Tarayıcı kayıt izni vermiyor.'; }
      return null;
    },
    logout() { localStorage.removeItem('rr2_session'); },
  };

  /* ---------------- Projeler ---------------- */
  const KIND = {
    car: { icon: '🚗', label: 'Araba', route: (p) => `#/garaj/${p.id}` },
    lab: { icon: '🛠', label: 'Atölye', route: (p) => `#/atolye/${p.sub}/${p.id}` },
    field: { icon: '🗺', label: 'Saha', route: (p) => `#/saha/${p.id}` },
  };
  RR.Projects = {
    list() { return S.get('projects', []); },
    save(list) { S.set('projects', list); },
    get(id) { return this.list().find((p) => p.id === id) || null; },
    create({ kind, sub, name }) {
      const list = this.list();
      const p = { id: 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), kind, sub, name: name || 'Projem', created: Date.now(), updated: Date.now() };
      list.push(p);
      this.save(list);
      return p;
    },
    ensure(id, def) { let p = this.get(id); if (!p) { const list = this.list(); p = { id, ...def, created: Date.now(), updated: Date.now() }; list.push(p); this.save(list); } return p; },
    touch(id) { const list = this.list(); const p = list.find((x) => x.id === id); if (p && Date.now() - p.updated > 3000) { p.updated = Date.now(); this.save(list); } },
    rename(id, name) { const list = this.list(); const p = list.find((x) => x.id === id); if (p) { p.name = name.slice(0, 32); this.save(list); } },
    remove(id) {
      const p = this.get(id) || (S.get('custom_fields', []).some((f) => f.id === id) ? { id, kind: 'field' } : null);
      this.save(this.list().filter((x) => x.id !== id));
      S.set('projects_gone', [...S.get('projects_gone', []).filter((g) => g !== id), id].slice(-500));
      const keys = p && p.kind === 'car' ? ['g2_hw_', 'g_code_', 'g_blocks_', 'g_mode_', 'g_field_'] : ['lab_hw_', 'lab_done_', 'lab_blocks_', 'lab_mode_', 'lab_code_'];
      keys.forEach((k) => S.del(k + id));
      if (p && p.kind === 'field') { S.set('custom_fields', S.get('custom_fields', []).filter((f) => f.id !== id)); S.del('field_bg_' + id); RR.loadCustomFields && RR.loadCustomFields(); }
    },
    route(p) { return KIND[p.kind].route(p); },
    art(p) { return p.kind === 'car' ? { line: 'ir3', obstacle: 'hcsr04', command: 'hc05', robotaksi: 'ir3', kargo: 'servo', ika: 'hcsr04', verim: 'battery' }[p.sub] || 'chassis' : p.kind === 'field' ? 'traffic' : ({ led: 'led', traffic: 'traffic', sensor: 'ldr' }[p.sub] || 'uno'); },
    all() {
      const list = this.list().slice();
      for (const f of S.get('custom_fields', [])) if (!list.some((p) => p.id === f.id)) list.push({ id: f.id, kind: 'field', sub: f.type, name: f.name, created: f.updated || 0, updated: f.updated || 0 });
      return list.sort((a, b) => b.updated - a.updated);
    },
  };
  const ago = (t) => {
    if (!t) return '—';
    const s = (Date.now() - t) / 1000;
    if (s < 60) return 'az önce';
    if (s < 3600) return `${Math.floor(s / 60)} dk önce`;
    if (s < 86400) return `${Math.floor(s / 3600)} saat önce`;
    return new Date(t).toLocaleDateString('tr-TR');
  };
  RR.ago = ago;

  RR.projectCard = (p) => {
    const k = KIND[p.kind];
    const sub = p.kind === 'car' ? RR.CAR_TYPES[p.sub] && RR.CAR_TYPES[p.sub].name : p.kind === 'lab' ? RR.PROJECTS[p.sub] && RR.PROJECTS[p.sub].title : 'Test sahası';
    return `<div class="proj-card" data-proj="${p.id}">
      <a class="proj-open" href="${RR.Projects.route(p)}"><div class="proj-art">${RR.artSvg(RR.Projects.art(p))}</div>
      <div class="proj-body"><span class="proj-kind">${k.icon} ${k.label}</span><b>${esc(p.name)}</b><small>${esc(sub || '')} · ${ago(p.updated)}</small></div></a>
      <div class="proj-actions"><button class="mini-btn" data-ren="${p.id}" title="Yeniden adlandır">✏️</button><button class="mini-btn" data-del="${p.id}" title="Sil">🗑</button></div></div>`;
  };
  RR.bindProjectCards = (root, after) => {
    root.querySelectorAll('[data-ren]').forEach((b) => (b.onclick = () => {
      const p = RR.Projects.all().find((x) => x.id === b.dataset.ren);
      const n = prompt('Projenin yeni adı:', p.name);
      if (n && n.trim()) {
        if (p.kind === 'field') { const fl = S.get('custom_fields', []); const f = fl.find((x) => x.id === p.id); if (f) { f.name = n.trim().slice(0, 24); S.set('custom_fields', fl); RR.loadCustomFields(); } }
        RR.Projects.rename(p.id, n.trim());
        after();
      }
    }));
    root.querySelectorAll('[data-del]').forEach((b) => (b.onclick = () => {
      const p = RR.Projects.all().find((x) => x.id === b.dataset.del);
      if (confirm(`"${p.name}" projesi silinsin mi? Bu geri alınamaz.`)) { RR.Projects.remove(p.id); after(); }
    }));
  };

  /* ---------------- Yeni Proje penceresi ---------------- */
  RR.NewProject = {
    open(preset) {
      let dlg = $('newProjDialog');
      if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'newProjDialog'; dlg.className = 'newproj'; document.body.appendChild(dlg); }
      this.sel = preset || null;
      this.render(dlg);
      dlg.showModal();
    },
    options() {
      const C = RR.CAR_TYPES;
      return [
        { key: 'car:line', kind: 'car', sub: 'line', icon: '⬛', title: 'Çizgi İzleyen Araba', text: 'Yerdeki siyah çizgiyi takip eden yarış arabası.', art: 'ir3', group: 'car' },
        { key: 'car:obstacle', kind: 'car', sub: 'obstacle', icon: '👀', title: 'Engelden Kaçan Araba', text: 'Önündeki engeli görüp yön değiştiren araba.', art: 'hcsr04', group: 'car' },
        { key: 'car:command', kind: 'car', sub: 'command', icon: '📱', title: 'Kumandalı Araba', text: 'Bluetooth ile telefondan sürülen araba.', art: 'hc05', group: 'car' },
        { key: 'lab:robot', kind: 'lab', sub: 'robot', icon: '🛠', title: 'Boş Atölye', text: 'Boş bir Arduino ile başla, istediğin parçaları tek tek ekle.', art: 'uno', group: 'free' },
        { key: 'field:new', kind: 'field', sub: 'line', icon: '🗺', title: 'Yarış Sahası', text: 'Kendi pistini çiz, engeller ve hedefler koy.', art: 'traffic', group: 'free' },
        { key: 'lab:led', kind: 'lab', sub: 'led', icon: '💡', title: 'LED örneği', text: 'Yanıp sönen LED, parlaklık, RGB.', art: 'led', group: 'tpl' },
        { key: 'lab:traffic', kind: 'lab', sub: 'traffic', icon: '🚦', title: 'Trafik lambası örneği', text: 'Lambalar, yaya butonu, buzzer.', art: 'traffic', group: 'tpl' },
        { key: 'lab:sensor', kind: 'lab', sub: 'sensor', icon: '🌡', title: 'Sensör örneği', text: 'Işık sensörü, LCD ekran, sıcaklık.', art: 'ldr', group: 'tpl' },
      ];
    },
    render(dlg) {
      const opts = this.options();
      const sel = opts.find((o) => o.key === this.sel);
      const card = (o) => `<button class="np-card ${o.key === this.sel ? 'on' : ''}" data-np="${o.key}"><div class="np-art">${RR.artSvg(o.art, o.art === 'led' ? { color: '#ef4444' } : {})}</div><b>${o.icon} ${o.title}</b><small>${o.text}</small></button>`;
      const n = RR.Projects.list().filter((p) => sel && p.kind === sel.kind && p.sub === sel.sub).length + 1;
      dlg.innerHTML = `
        <div class="np-head"><div><h2>➕ Yeni Proje</h2><p class="muted">Ne yapmak istiyorsun? Birini seç, adını yaz ve başla!</p></div><button class="ghost-btn" data-close>✕</button></div>
        <div class="np-body">
          <div class="np-step"><span>1</span> Bir araba yap</div>
          <div class="np-grid">${opts.filter((o) => o.group === 'car').map(card).join('')}</div>
          <div class="np-step"><span>2</span> ya da kendin tasarla</div>
          <div class="np-grid">${opts.filter((o) => o.group === 'free').map(card).join('')}</div>
          <details class="np-tpl"><summary>📚 İstersen hazır bir örnekten başla</summary><div class="np-grid">${opts.filter((o) => o.group === 'tpl').map(card).join('')}</div></details>
        </div>
        <div class="np-foot">
          ${sel ? `<label>Projenin adı <input id="npName" maxlength="32" value="${esc(`${sel.title} ${n}`)}"/></label><button class="hud-btn start big" id="npGo">Oluştur ve başla ▶</button>`
    : '<span class="muted">👆 Yukarıdan bir proje türü seç</span>'}
        </div>`;
      dlg.querySelector('[data-close]').onclick = () => dlg.close();
      dlg.onclick = (e) => { if (e.target === dlg) dlg.close(); };
      dlg.querySelectorAll('[data-np]').forEach((b) => (b.onclick = () => { this.sel = b.dataset.np; this.render(dlg); const i = $('npName'); if (i) { i.focus(); i.select(); } }));
      const go = $('npGo');
      if (go) {
        const create = () => {
          const name = $('npName').value.trim() || sel.title;
          dlg.close();
          if (sel.kind === 'field') { location.hash = '#/saha/yeni'; RR.pendingFieldName = name; return; }
          const p = RR.Projects.create({ kind: sel.kind, sub: sel.sub, name });
          if (sel.kind === 'lab' && sel.sub !== 'robot') S.set('lab_hw_' + p.id, RR.projectHw(sel.sub));
          if (sel.kind === 'lab' && sel.sub === 'robot') S.set('lab_hw_' + p.id, RR.projectHw('robot'));
          location.hash = RR.Projects.route(p);
          RR.toast(`🎉 "${name}" oluşturuldu!`, 'ok');
        };
        go.onclick = create;
        $('npName').onkeydown = (e) => { if (e.key === 'Enter') create(); };
      }
    },
  };

  /* ---------------- Atölye parça tepsisi ---------------- */
  RR.renderPartTray = (el, { counts = {}, onPick }) => {
    const q = (el._q || '').toLocaleLowerCase('tr');
    const cats = RR.HW.CATEGORIES.map(([k, t]) => [t, Object.values(RR.HW.CATALOG).filter((c) => c.cat === k && !c.noPlace && (!q || (c.name + c.short).toLocaleLowerCase('tr').includes(q)))]).filter(([, l]) => l.length);
    el.innerHTML = `<div class="tray-search"><input placeholder="🔎 Parça ara (servo, LED…)" value="${esc(el._q || '')}"/></div>
      <div class="muted tray-tip">Bir parçaya tıkla → çalışma alanına gelir. Sonra pinlerine tıklayarak kablola.</div>
      ${cats.map(([t, list]) => `<div class="section-title">${t}</div><div class="tray-grid">${list.map((c) => `<button class="tray-card ${counts[c.type] ? 'on' : ''}" data-tray="${c.type}" title="${esc(c.desc)}">${RR.artSvg(c.type, c.props)}<b>${esc(c.short)}</b>${counts[c.type] ? `<span class="tray-on">✔ ${counts[c.type]} adet</span>` : `<span class="tray-add">+ Ekle</span>`}${c.sim ? '' : '<i class="tray-vis">görsel</i>'}</button>`).join('')}</div>`).join('')}`;
    const inp = el.querySelector('input');
    inp.oninput = () => { el._q = inp.value; const pos = inp.selectionStart; RR.renderPartTray(el, { counts, onPick }); const n = el.querySelector('input'); n.focus(); n.setSelectionRange(pos, pos); };
    el.querySelectorAll('[data-tray]').forEach((b) => (b.onclick = () => onPick(b.dataset.tray)));
  };

  /* ---------------- Hesabım / Projelerim sayfası ---------------- */
  RR.renderAccount = () => {
    const u = RR.Account.current();
    const el = $('accountBody');
    const projects = RR.Projects.all();
    const board = S.get('board', []).filter((e) => e.team === 'Takım A').sort((a, b) => a.total - b.total)[0];
    const missions = Object.keys(RR.PROJECTS).reduce((s, k) => s + S.get('lab_done_' + k, []).length, 0) + RR.Projects.list().filter((p) => p.kind === 'lab').reduce((s, p) => s + S.get('lab_done_' + p.id, []).length, 0);
    const others = RR.Account.users().filter((x) => !u || x.uid !== u.uid);
    const cloudOn = !!(RR.Cloud && RR.Cloud.enabled && RR.cloudAuthHtml);
    const loginCard = cloudOn ? RR.cloudAuthHtml() : `<div class="acc-login">
        <h2>Giriş yap</h2>
        ${RR.Cloud && RR.Cloud.enabled
          ? `<div class="g-wrap" id="accGoogle"><div class="muted">Google düğmesi yükleniyor…</div></div>
             <p class="muted acc-note">Projelerin okulun PostgreSQL veritabanına kaydedilir: çıkış yapsan da, başka bilgisayardan girsen de aynı Gmail ile eski projelerin geri gelir.</p>
             <details class="acc-local" hidden><summary>E-posta ile gir</summary>`
          : `<button class="g-btn off" id="accGoogle" title="Eğitmen önce PostgreSQL + Google kurulumunu yapmalı"><b>G</b> Gmail ile giriş (kurulum bekliyor)</button>
             <p class="muted acc-note">Gmail girişi için eğitmen <b>POSTGRES_KURULUM.md</b> adımlarını bir kez yapmalı (sunucu: <code>npm start</code>). Şimdilik e-postanla gir: aynı bilgisayarda aynı e-postayla girince projelerin geri gelir.</p>
             <details class="acc-local" open><summary>E-posta ile gir (bu bilgisayar)</summary>`}
        <p class="muted">E-posta adresinle gir, projelerin sana özel kaydedilsin. Aynı bilgisayarı kullanan arkadaşların kendi hesaplarıyla girer.</p>
        <label>E-posta <input id="accEmail" type="email" placeholder="ornek@okul.com" autocomplete="email"/></label>
        <label>Adın <input id="accName" maxlength="24" placeholder="Adın (ör. Elif)"/></label>
        <label>Sınıf / okul <span class="muted">(isteğe bağlı)</span><input id="accSchool" maxlength="32" placeholder="5-A"/></label>
        <div class="acc-av-block"><div class="acc-av-label">Profil resmi <span class="muted">(isteğe bağlı)</span></div><div class="acc-avatars" role="radiogroup" aria-label="Profil resmi">${AVATARS.map((a, i) => `<button type="button" role="radio" aria-checked="false" data-av="${a}" title="${BOTS[i].n}" aria-label="${BOTS[i].n}">${RR.avatarSvg(a)}<span class="av-check" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7"/></svg></span></button>`).join('')}</div><div class="acc-av-picked" id="accAvPicked" aria-live="polite">Seçmezsen sana bir robot verilir.</div></div>
        <button class="hud-btn start big" id="accLogin">Giriş yap / Hesap oluştur</button>
        <div class="acc-err" id="accErr"></div>
        <p class="muted acc-note">Bu yolla hesabın yalnızca bu bilgisayarda saklanır. Başka bir bilgisayarda projelerin görünmez.</p>
        </details>
        ${others.length && !(RR.Cloud && RR.Cloud.enabled) ? `<div class="section-title">Bu bilgisayardaki hesaplar</div><div class="acc-quick">${others.map((x) => `<button class="mini-btn" data-quick="${esc(x.email)}"><span class="q-av">${RR.avatarHtml(x)}</span>${esc(x.name)}</button>`).join('')}</div>` : ''}
      </div>`;
    const profile = u ? `<div class="acc-profile"><div class="acc-avatar">${RR.avatarHtml(u)}</div><div><h2>${esc(u.name)}</h2><div class="muted">${u.cloud ? (u.team ? 'Takım hesabı · ' : 'Bireysel hesap · ') : ''}${esc(u.email)}${u.school ? ' · ' + esc(u.school) : ''} · üye: ${new Date(u.created).toLocaleDateString('tr-TR')}</div>
      <div class="acc-cloud" data-cloud-status>${u.cloud && RR.Cloud ? RR.Cloud.statusText() : 'Bu bilgisayarda kayıtlı'}</div></div><button class="mini-btn" id="accLogout">Çıkış yap</button></div>${!u.cloud && cloudOn ? `<div class="acc-link"><div><b>Bu hesap yalnızca bu bilgisayarda</b><small>Başka bilgisayardan da görmek için çıkış yapıp Bireysel ya da Takım hesabı aç.</small></div></div>` : ''}${u.cloud && RR.teamPanelHtml ? RR.teamPanelHtml(u) : ''}${u.cloud && RR.accountSettingsHtml ? RR.accountSettingsHtml(u) : ''}` : '';
    const stats = `<div class="acc-stats">
        <div><b>${projects.length}</b><span>proje</span></div>
        <div><b>${projects.filter((p) => p.kind === 'car').length}</b><span>araba</span></div>
        <div><b>${missions}</b><span>tamamlanan görev</span></div>
        <div><b>${board ? RR.fmtTime(board.total) : '—'}</b><span>en iyi yarış süresi</span></div></div>`;
    el.innerHTML = `
      ${u ? profile : `<div class="acc-guest">Şu an <b>misafir</b> olarak çalışıyorsun. Projelerini kendi adına kaydetmek için giriş yap.</div>`}
      <div class="acc-grid">
        ${u ? '' : loginCard}
        <div class="acc-main">
          ${stats}
          <div id="accTasks"></div>
          ${u && u.cloud ? '<div id="accComps"></div>' : ''}
          <div class="acc-proj-head"><h2 id="projeler">${u && u.team ? 'Takım projeleri' : 'Projelerim'}</h2><button class="hud-btn start" id="accNew">Yeni proje</button></div>
          ${projects.length ? `<div class="proj-grid">${projects.map(RR.projectCard).join('')}</div>` : '<div class="empty big-empty">Henüz projen yok. <b>Yeni proje</b> ile ilkini oluştur.</div>'}
        </div>
      </div>`;
    if (!u && cloudOn) RR.bindCloudAuth(el);
    else if (!u) {
      let av = null;
      el.querySelectorAll('[data-av]').forEach((b) => (b.onclick = () => {
        av = av === b.dataset.av ? null : b.dataset.av; // aynı robota tekrar basınca seçim kalkar
        el.querySelectorAll('[data-av]').forEach((x) => { const on = x.dataset.av === av; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); });
        $('accAvPicked').textContent = av ? 'Seçildi: ' + BOTS[botIndex(av)].n : 'Seçmezsen sana bir robot verilir.';
        $('accAvPicked').classList.toggle('on', !!av);
      }));
      const doLogin = (email, name) => {
        const err = RR.Account.login({ email, name, avatar: av || (RR.Account.users().find((y) => y.email === String(email || '').trim().toLowerCase()) || {}).avatar || 'bot:' + botIndex(String(email || '') + name), school: $('accSchool') ? $('accSchool').value : '' });
        if (err) { $('accErr').textContent = err; return; }
        location.hash = '#/hesap';
        location.reload();
      };
      $('accLogin').onclick = () => doLogin($('accEmail').value, $('accName').value);
      if ($('accGoogle')) $('accGoogle').onclick = () => RR.toast('Gmail girişi için önce PostgreSQL + Google kurulumu gerekli (POSTGRES_KURULUM.md).', '');
      $('accEmail').onkeydown = (e) => { if (e.key === 'Enter') $('accName').focus(); };
      $('accName').onkeydown = (e) => { if (e.key === 'Enter') $('accLogin').click(); };
      el.querySelectorAll('[data-quick]').forEach((b) => (b.onclick = () => { const x = RR.Account.users().find((y) => y.email === b.dataset.quick); av = x.avatar; doLogin(x.email, x.name); }));
    } else $('accLogout').onclick = async () => {
      if (!confirm(u.cloud ? 'Çıkış yapılsın mı? Projelerin sunucuda güvende; tekrar girince geri gelir.' : 'Çıkış yapılsın mı? Aynı e-postayla bu bilgisayarda tekrar girince projelerin geri gelir.')) return;
      if (u.cloud && RR.Cloud) await RR.Cloud.signOut();
      RR.Account.logout(); location.hash = '#/'; location.reload();
    };
    if (u && u.cloud && RR.bindAccountSettings) RR.bindAccountSettings(el, u);
    $('accNew').onclick = () => RR.NewProject.open();
    RR.bindProjectCards(el, () => RR.renderAccount());
    RR.renderMyTasks && RR.renderMyTasks();
    if (u && u.cloud && RR.renderStudentComps) RR.renderStudentComps($('accComps'));
    RR.syncStaffNav && RR.syncStaffNav();
  };

  RR.renderUserChip = () => {
    const u = RR.Account.current();
    const b = $('userChip');
    if (!b) return;
    b.innerHTML = u ? `<span class="uc-av">${RR.avatarHtml(u)}</span><span class="uc-name">${esc(u.name)}</span>` : `<span class="uc-av">${GUEST_SVG}</span><span class="uc-name">Giriş yap</span>`;
  };
})();
