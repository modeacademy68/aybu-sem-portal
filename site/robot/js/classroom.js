/* RoboRace Academy — Sınıf görevleri: eğitmen görev verir, öğrenci projesini teslim eder, eğitmen onaylar.
   Not: veriler bu bilgisayarın tarayıcısında ortak tutulur (tüm hesaplar aynı sınıfı görür). */
(function () {
  const RR = (window.RR = window.RR || {});
  const HW = RR.HW;
  const S = RR.store;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const KEY = 'rr2_classroom';

  const KINDS = {
    'car:line': { icon: '⬛', label: 'Çizgi izleyen araba', kind: 'car', sub: 'line' },
    'car:obstacle': { icon: '👀', label: 'Engelden kaçan araba', kind: 'car', sub: 'obstacle' },
    'car:command': { icon: '📱', label: 'Kumandalı araba', kind: 'car', sub: 'command' },
    'car:robotaksi': { icon: '🚕', label: 'TEKNOFEST · Robotaksi Mini', kind: 'car', sub: 'robotaksi' },
    'car:kargo': { icon: '📦', label: 'TEKNOFEST · Robolig kargo robotu', kind: 'car', sub: 'kargo' },
    'car:ika': { icon: '🚜', label: 'TEKNOFEST · İnsansız Kara Aracı', kind: 'car', sub: 'ika' },
    'car:verim': { icon: '🔋', label: 'TEKNOFEST · Verimli elektrikli araç', kind: 'car', sub: 'verim' },
    'lab:robot': { icon: '🛠', label: 'Atölye (serbest proje)', kind: 'lab', sub: 'robot' },
    'lab:traffic': { icon: '🚦', label: 'Trafik lambası', kind: 'lab', sub: 'traffic' },
    'lab:led': { icon: '💡', label: 'LED projesi', kind: 'lab', sub: 'led' },
    'lab:sensor': { icon: '🌡', label: 'Sensör projesi', kind: 'lab', sub: 'sensor' },
  };
  const TEMPLATES = [
    { t: 'Bu hafta engelden kaçan araba yap', d: 'Boş şasiden kur, HC-SR04 ile engelleri gör. Engel Labirenti sahasında 60 sn çarpmadan sür.', k: 'car:obstacle' },
    { t: 'Çizgi izleyen araba: 3 tur', d: 'IR sensörlü arabanı kur ve Oval pistte 3 turu çarpmadan tamamla.', k: 'car:line' },
    { t: 'Radar kafalı araba', d: 'Servo + HC-SR04 ile radar kafa yap. Engel görünce sağa-sola bak, boş tarafa dön.', k: 'car:obstacle' },
    { t: 'Kumandalı araba ile 5 hedef', d: 'HC-05 Bluetooth modülünü kablola, Komut sahasındaki 5 hedefe ulaş.', k: 'car:command' },
    { t: 'TEKNOFEST hazırlık: Robotaksi Mini', d: 'Robotaksi Şehri sahasında iki durakta bekle, bariyerde dur, 3 turu çarpmadan bitir.', k: 'car:robotaksi' },
    { t: 'TEKNOFEST hazırlık: Robolig kargo', d: 'Kıskaçlı robotunla 3 kargoyu 150 sn altında teslim alanına taşı.', k: 'car:kargo' },
    { t: 'TEKNOFEST hazırlık: Verimlilik', d: 'Verimlilik Pistinde 3 turu 80 sn altında ve 185 J altında enerjiyle bitir.', k: 'car:verim' },
    { t: 'Trafik lambası + yaya butonu', d: 'Kırmızı → yeşil → sarı sırası, butona basınca yaya yeşili ve buzzer.', k: 'lab:traffic' },
  ];
  RR.CLASS_KINDS = KINDS;

  const load = () => { try { return Object.assign({ assignments: [], submissions: [] }, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { return { assignments: [], submissions: [] }; } };
  const save = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* */ } if (RR.Cloud && RR.Cloud.saveClass) RR.Cloud.saveClass(d); };
  const me = () => RR.Account.current();
  const daysLeft = (due) => { if (!due) return null; const t = new Date(); t.setHours(0, 0, 0, 0); return Math.round((new Date(due + 'T00:00:00') - t) / 86400000); };
  const dueTxt = (due) => { const n = daysLeft(due); return n == null ? 'süresiz' : n < 0 ? `⏰ süre geçti` : n === 0 ? '⏰ bugün son gün' : `⏳ ${n} gün kaldı`; };

  /** proje durumundan teslim özeti */
  function projectStats(p) {
    if (!p) return null;
    if (p.kind === 'car') {
      const hw = S.get('g2_hw_' + p.id, { parts: [], wires: [] });
      const prof = HW.analyze(hw, 'car');
      const r = S.get('g_res_' + p.id, null);
      return { parts: hw.parts.length, wires: hw.wires.length, score: prof.score, errs: prof.errs, lines: RR.countLines(S.get('g_code_' + p.id, '')), goals: r ? `${r.n}/${r.total} hedef · ${r.hits} çarpma` : 'test yok' };
    }
    if (p.kind === 'lab') {
      const hw = S.get('lab_hw_' + p.id, null) || { parts: [], wires: [] };
      const prof = HW.analyze(hw, 'lab');
      const P = RR.PROJECTS[p.sub];
      return { parts: hw.parts.length, wires: hw.wires.length, score: prof.score, errs: prof.errs, lines: RR.countLines(S.get('lab_code_' + p.id, '')), goals: `${S.get('lab_done_' + p.id, []).length}/${P ? P.missions.length : 0} görev` };
    }
    return { parts: 0, wires: 0, score: 0, errs: 0, lines: 0, goals: '—' };
  }

  RR.Class = {
    data: load,
    links() { return S.get('assign_links', {}); },
    linkedAssignment(projectId) { const L = this.links(); const aid = Object.keys(L).find((k) => L[k] === projectId); return aid ? load().assignments.find((a) => a.id === aid) : null; },
    mySubmission(aid) { const u = me(); return u ? load().submissions.filter((s) => s.aid === aid && s.uid === u.uid).pop() : null; },
    status(a) {
      const sub = this.mySubmission(a.id);
      if (sub) return sub.status === 'onay' ? ['Onaylandı', 'ok'] : sub.status === 'duzelt' ? ['Düzeltme istendi', 'fix'] : ['Teslim edildi', 'sent'];
      return this.links()[a.id] ? ['Başladı', 'start'] : ['Yeni', 'new'];
    },
    start(aid) {
      const a = load().assignments.find((x) => x.id === aid);
      const k = KINDS[a.type];
      const L = this.links();
      let p = L[aid] && RR.Projects.get(L[aid]);
      if (!p) {
        p = RR.Projects.create({ kind: k.kind, sub: k.sub, name: a.title.slice(0, 32) });
        if (k.kind === 'lab') S.set('lab_hw_' + p.id, RR.projectHw(k.sub));
        L[aid] = p.id; S.set('assign_links', L);
      }
      location.hash = RR.Projects.route(p);
    },
    submit(aid) {
      const u = me();
      if (!u) { RR.toast('Teslim etmek için önce giriş yap (👤 sağ üstte).', 'err'); location.hash = '#/hesap'; return; }
      const pid = this.links()[aid];
      const p = pid && RR.Projects.get(pid);
      if (!p) { RR.toast('Önce ▶ Başla ile projeyi oluştur ve üzerinde çalış.', 'err'); return; }
      const stats = projectStats(p);
      if (!stats.parts) { RR.toast('Projen boş görünüyor — önce bir şeyler yap!', 'err'); return; }
      const note = prompt('Eğitmenine bir not yazmak ister misin? (isteğe bağlı)', '') || '';
      const d = load();
      d.submissions.push({ id: 's' + Date.now().toString(36), aid, uid: u.uid, fbUid: u.fbUid || null, name: u.name, avatar: u.avatar, projectName: p.name, projectId: p.id, at: Date.now(), stats, note, status: 'teslim', stars: 0, feedback: '' });
      save(d);
      RR.toast('📤 Görev teslim edildi! Eğitmenin inceleyecek.', 'ok');
      RR.renderMyTasks && RR.renderMyTasks();
    },
  };

  /* ---------- öğrenci: Görevlerim kartları ---------- */
  RR.renderMyTasks = function () {
    const els = [$('homeTasks'), $('accTasks')].filter(Boolean);
    const d = load();
    const list = d.assignments.slice().sort((a, b) => (a.due || '9') .localeCompare(b.due || '9'));
    const html = list.length ? `<div class="home-row-head"><h2>📋 Görevlerim <span class="muted">· eğitmeninden</span></h2></div><div class="task-grid">${list.map((a) => {
      const k = KINDS[a.type] || { icon: '📌', label: '' };
      const [st, cls] = RR.Class.status(a);
      const sub = RR.Class.mySubmission(a.id);
      const started = !!RR.Class.links()[a.id];
      return `<div class="task-card st-${cls}">
        <div class="task-top"><span class="task-kind">${k.icon} ${esc(k.label)}</span><span class="task-st">${st}${sub && sub.stars ? ' ' + '⭐'.repeat(sub.stars) : ''}</span></div>
        <h3>${esc(a.title)}</h3><p>${esc(a.desc)}</p>
        ${sub && sub.feedback ? `<div class="task-fb">💬 Eğitmen: ${esc(sub.feedback)}</div>` : ''}
        <div class="task-foot"><span class="muted">${dueTxt(a.due)}</span><span class="grow"></span>
          <button class="mini-btn accent" data-tstart="${a.id}">${started ? '✏️ Devam et' : '▶ Başla'}</button>
          ${started ? `<button class="mini-btn" data-tsubmit="${a.id}">📤 ${sub ? 'Yeniden teslim' : 'Teslim et'}</button>` : ''}</div></div>`;
    }).join('')}</div>` : '';
    for (const el of els) {
      el.innerHTML = html;
      el.querySelectorAll('[data-tstart]').forEach((b) => (b.onclick = () => RR.Class.start(b.dataset.tstart)));
      el.querySelectorAll('[data-tsubmit]').forEach((b) => (b.onclick = () => RR.Class.submit(b.dataset.tsubmit)));
    }
  };

  /* ---------- eğitmen: Görevler sekmesi ---------- */
  RR.renderTeacherTasks = function (el) {
    const d = load();
    el.innerHTML = `
      <div class="tt-new">
        <h3>➕ Yeni görev ver</h3>
        <div class="tt-tpls">${TEMPLATES.map((t, i) => `<button class="mini-btn" data-tpl="${i}">${KINDS[t.k].icon} ${esc(t.t)}</button>`).join('')}</div>
        <div class="tt-form">
          <label>Başlık <input id="ttTitle" maxlength="60" placeholder="ör. Bu hafta engelden kaçan araba yap"/></label>
          <label>Görev türü <select id="ttType">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}">${v.icon} ${v.label}</option>`).join('')}</select></label>
          <label>Son tarih <input id="ttDue" type="date"/></label>
          <label class="wide">Açıklama <textarea id="ttDesc" rows="2" maxlength="300" placeholder="Öğrenciler ne yapmalı?"></textarea></label>
          <button class="hud-btn start" id="ttAdd">📋 Görevi ver</button>
        </div>
      </div>
      <h3 class="tt-h">📚 Verilen görevler (${d.assignments.length})</h3>
      ${d.assignments.length ? d.assignments.slice().reverse().map((a) => {
        const subs = d.submissions.filter((s) => s.aid === a.id);
        const latest = Object.values(subs.reduce((m, s) => ((m[s.uid] = s), m), {}));
        const k = KINDS[a.type] || { icon: '📌', label: '' };
        return `<div class="tt-card"><div class="tt-card-head"><div><b>${k.icon} ${esc(a.title)}</b><small>${esc(k.label)} · ${dueTxt(a.due)} · ${latest.length} teslim</small><p>${esc(a.desc)}</p></div><button class="mini-btn" data-adel="${a.id}" title="Görevi sil">🗑</button></div>
          ${latest.length ? `<table class="board tt-subs"><thead><tr><th>Öğrenci</th><th>Proje</th><th>Devre</th><th>Kod</th><th>İlerleme</th><th>Teslim</th><th>Durum</th><th></th></tr></thead><tbody>
          ${latest.map((s) => `<tr><td><span class="q-av">${RR.avatarSvg ? RR.avatarSvg(s.avatar) : ''}</span> <b>${esc(s.name)}</b>${s.note ? `<br><small class="muted">“${esc(s.note)}”</small>` : ''}</td><td>${esc(s.projectName)}<br><small class="muted">${s.stats.parts} parça · ${s.stats.wires} kablo</small></td>
            <td class="mono ${s.stats.errs ? 'bad' : ''}">${s.stats.score}%</td><td class="mono">${s.stats.lines} satır</td><td>${esc(s.stats.goals)}</td><td class="muted">${RR.ago(s.at)}</td>
            <td><span class="tt-st ${s.status}">${{ teslim: '📥 Bekliyor', onay: '✔ Onaylandı', duzelt: '↺ Düzeltme' }[s.status]}</span>${s.stars ? '<br>' + '⭐'.repeat(s.stars) : ''}</td>
            <td class="tt-acts"><button class="mini-btn" data-ok="${s.id}">✔</button><button class="mini-btn" data-fix="${s.id}">↺</button><button class="mini-btn" data-star="${s.id}">⭐</button></td></tr>`).join('')}
          </tbody></table>` : '<div class="empty">Henüz teslim yok. Öğrenciler ana sayfalarındaki "📋 Görevlerim" bölümünden teslim eder.</div>'}</div>`;
      }).join('') : '<div class="empty">Henüz görev yok. Yukarıdan bir şablon seç ya da kendin yaz.</div>'}
      <p class="muted tt-note">${RR.Cloud && RR.Cloud.enabled ? '🐘 Görevler ve teslimler PostgreSQL veritabanında: Gmail ile giren tüm öğrenciler her bilgisayardan görür ve teslim eder. Görev vermek için Gmail adresin .env → TEACHER_EMAILS listesinde olmalı.' : 'ℹ️ Görevler bu bilgisayarın tarayıcısında saklanır. Tüm sınıfın her bilgisayardan görmesi için PostgreSQL kurulumu yap (POSTGRES_KURULUM.md).'}</p>`;
    el.querySelectorAll('[data-tpl]').forEach((b) => (b.onclick = () => { const t = TEMPLATES[+b.dataset.tpl]; $('ttTitle').value = t.t; $('ttDesc').value = t.d; $('ttType').value = t.k; const d7 = new Date(Date.now() + 7 * 86400000); $('ttDue').value = d7.toISOString().slice(0, 10); }));
    $('ttAdd').onclick = () => {
      const title = $('ttTitle').value.trim();
      if (!title) { RR.toast('Göreve bir başlık yaz.', 'err'); return; }
      const dd = load();
      dd.assignments.push({ id: 'a' + Date.now().toString(36), title, desc: $('ttDesc').value.trim(), type: $('ttType').value, due: $('ttDue').value || null, created: Date.now() });
      save(dd);
      RR.app && RR.app.event && RR.app.event('📋', `Yeni görev verildi: ${title}`, '#a855f7');
      RR.toast('📋 Görev verildi — öğrenciler ana sayfalarında görecek.', 'ok');
      RR.renderTeacherTasks(el);
    };
    const upd = (sid, fn) => { const dd = load(); const s = dd.submissions.find((x) => x.id === sid); if (s) { fn(s); save(dd); RR.renderTeacherTasks(el); } };
    el.querySelectorAll('[data-ok]').forEach((b) => (b.onclick = () => upd(b.dataset.ok, (s) => { s.status = 'onay'; if (!s.stars) s.stars = 3; })));
    el.querySelectorAll('[data-fix]').forEach((b) => (b.onclick = () => { const fb = prompt('Öğrenciye geri bildirimin (ne düzeltmeli?):', ''); if (fb != null) upd(b.dataset.fix, (s) => { s.status = 'duzelt'; s.feedback = fb; }); }));
    el.querySelectorAll('[data-star]').forEach((b) => (b.onclick = () => upd(b.dataset.star, (s) => { s.stars = (s.stars % 3) + 1; })));
    el.querySelectorAll('[data-adel]').forEach((b) => (b.onclick = () => { if (confirm('Görev ve teslimleri silinsin mi?')) { const dd = load(); dd.assignments = dd.assignments.filter((a) => a.id !== b.dataset.adel); dd.submissions = dd.submissions.filter((s) => s.aid !== b.dataset.adel); save(dd); RR.renderTeacherTasks(el); } }));
  };
})();
