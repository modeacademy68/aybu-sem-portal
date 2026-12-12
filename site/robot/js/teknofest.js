/* RoboRace Academy — TEKNOFEST hazırlık merkezi.
   Gerçek TEKNOFEST yarışmalarından esinlenen alıştırma araçları/sahaları + takım hazırlık listesi.
   Not: Resmî kurallar her yıl teknofest.org'daki şartnamelerde yayımlanır; buradaki sahalar alıştırmadır. */
(function () {
  const RR = (window.RR = window.RR || {});
  const S = RR.store;
  const $ = (id) => document.getElementById(id);

  const COMPS = [
    { key: 'robotaksi', field: 'tf_robotaksi', icon: '🚕', title: 'Robotaksi-Binek Otonom Araç', color: '#facc15',
      real: 'Takımlar sürücüsüz araçlarıyla gerçek bir parkurda trafik işaret ve ışıklarına uyar, şeritte kalır, durakta yolcu alıp bırakır, engellerden kaçar ve kurallara uygun park eder.',
      practice: ['Çizgi (şerit) izlemeyi öğren', 'Durak çizgisini fark edip 2 sn bekle', 'Kapalı bariyerde mesafe sensörüyle dur', '3 turu çarpmadan tamamla'],
      skills: ['Sensör füzyonu (IR + ultrasonik)', 'Durum makinesi (sür → dur → bekle → devam)', 'millis() ile zamanlama'] },
    { key: 'kargo', field: 'tf_robolig', icon: '📦', title: 'TEKNOFEST Robolig', color: '#f97316', level: 'Ortaokul ve lise kategorileri',
      real: 'Robotlar bir sahada puanlı görevler yapar: kargo taşıma, belirli rotalarda ilerleme, rampadan geçme gibi. Takımlar karşılaşmalarda topladıkları puanlarla sıralanır.',
      practice: ['Bluetooth kumandayla hassas sürüş', 'Servo kıskaçla kargo tut (G) / bırak (O)', '3 kargoyu teslim alanına taşı', 'Süreyi kısalt, çarpışmayı azalt'],
      skills: ['Servo motor kontrolü', 'Seri haberleşme (HC-05)', 'Takım içinde sürücü + stratejist rolleri'] },
    { key: 'ika', field: 'tf_ika', icon: '🚜', title: 'İnsansız Kara Aracı', color: '#22c55e',
      real: 'İnsansız kara araçları zorlu arazide görev yapar: engelleri aşar, hedef noktalara ulaşır, otonom karar verir.',
      practice: ['Konum modülüyle (hedefYonu) keşif noktalarına git', 'Engel görünce geri çekil ve dön', 'Çamurdan kaçın: yavaşlatır, enerji yakar', '5 noktayı 150 sn altında bitir'],
      skills: ['Yön bulma ve oransal kontrol', 'Engelden kaçma algoritması', 'Arazi/enerji planlama'] },
    { key: 'verim', field: 'tf_verim', icon: '🔋', title: 'Efficiency Challenge (Elektrikli Araç Yarışları)', color: '#38bdf8',
      real: 'Takımlar kendi elektrikli araçlarını tasarlar; amaç parkuru belirlenen sürede en az enerji harcayarak tamamlamaktır.',
      practice: ['3 turu 80 sn altında bitir', 'Enerjiyi 185 J altında tut', 'Hız ayarını dene: hızlı mı, verimli mi?', 'Zikzak yapmayan düzgün sürüş yaz'],
      skills: ['Enerji = güç × zaman', 'Deney yapıp ölçme (enerjiOku)', 'Optimizasyon: en iyi hız'] },
  ];
  RR.TF_COMPS = COMPS;

  const CHECK = [
    ['team', '👥 Takımımı kurdum (2–6 kişi, bir danışman öğretmen)'],
    ['rules', '📜 Seçtiğim yarışmanın güncel şartnamesini teknofest.org\'da okudum'],
    ['dates', '📅 Başvuru son tarihini takvime yazdım'],
    ['car', '🚗 Sitede alıştırma aracımı kurdum ve kabloladım'],
    ['goals', '🏅 Alıştırma sahasında 3/3 hedefi tamamladım'],
    ['code', '💻 Kodumu yorum satırlarıyla açıkladım (rapor için)'],
    ['report', '📝 Ön tasarım raporu taslağını yazdım (araç, sensörler, algoritma, bütçe)'],
    ['video', '🎬 Aracın çalıştığını gösteren kısa video çektim'],
    ['budget', '💰 Parça listesi ve bütçe hazırladım (sitedeki "Rapor" fiyatları yardımcı olur)'],
  ];

  const best = (fieldId) => S.get('g_best', {})[fieldId] || null;
  const ready = (c) => { const b = best(c.field); return b ? b.n : 0; };

  /** gerçek malzeme listesi (BOM) + montaj adımları */
  function bom(type) {
    const T = RR.CAR_TYPES[type], C = RR.HW.CATALOG;
    const rows = [['chassis', 1], ['motor', 2], ['battery', 1], ['switch', 1], ['l298n', 1], ['uno', 1], ...(T.parts || [T.sensor]).map((x) => [x, 1]), ['jumper', 1]];
    return rows.map(([k, n]) => ({ k, n, name: C[k].name, price: C[k].price * n }));
  }
  function bomHtml(type) {
    const rows = bom(type);
    const total = rows.reduce((s, r) => s + r.price, 0);
    const steps = RR.buildSteps(type);
    const guide = RR.HW.STANDARD_GUIDE.filter(([a, b]) => { const ids = new Set(['chassis', 'motorL', 'motorR', 'battery', 'switch', 'l298n', 'uno', ...(RR.CAR_TYPES[type].parts || [])]); return ids.has(a.split('.')[0]) && ids.has(b.split('.')[0]); });
    return `<details class="tf-bom"><summary>Malzeme listesi · ${rows.reduce((s, r) => s + r.n, 0)} parça · ~${total.toLocaleString('tr-TR')} ₺</summary>
      <div class="tf-bom-grid">${rows.map((r) => `<div class="tf-bom-row"><span class="tf-bom-art">${RR.artSvg(r.k)}</span><span><b>${r.n > 1 ? r.n + ' × ' : ''}${r.name}</b></span><span class="mono">~${r.price} ₺</span></div>`).join('')}</div>
      <h4>Montaj sırası (garajda aynı adımlar)</h4><ol class="tf-steps">${steps.map((s) => `<li>${s.t}</li>`).join('')}<li>Kablola: önerilen ${guide.length} bağlantı (garajda Yardım içindeki bağlantı rehberi)</li><li>Programla → Örnek programı yükle, kendine göre değiştir</li><li>Test et → alıştırma sahasında 3 hedefi tamamla</li></ol>
      <p class="muted" style="font-size:12px">Fiyatlar yaklaşık piyasa fiyatlarıdır; gerçekte de bu parçalarla aynı aracı yapabilirsin.</p></details>`;
  }

  function startCar(type) {
    const n = RR.Projects.list().filter((p) => p.kind === 'car' && p.sub === type).length + 1;
    const T = RR.CAR_TYPES[type];
    const p = RR.Projects.create({ kind: 'car', sub: type, name: `${T.name} ${n}` });
    S.set('g_field_' + p.id, T.field);
    RR.toast(`${T.icon} ${T.name} — boş şasiden kur! Parça listesi: ${(T.parts || []).map((x) => RR.HW.CATALOG[x].short).join(', ')}`, 'ok');
    location.hash = '#/garaj/' + p.id;
  }

  /* ---------- Takım sihirbazı: 1 alan seç → 2 takım kur → 3 gerekenleri işaretle → proje ---------- */
  // Takım büyüklüğü: alıştırma kuralı. Resmî sayılar her yıl şartnamede değişebilir; buradan güncellenir.
  const TEAM = {
    robotaksi: { min: 3, max: 6 },
    kargo: { min: 2, max: 5 },
    ika: { min: 3, max: 6 },
    verim: { min: 3, max: 6 },
  };
  const ROLES = ['Kaptan', 'Yazılım', 'Donanım / kablolama', 'Mekanik', 'Rapor ve sunum', 'Test sürücüsü'];
  const NEEDS = {
    common: [
      ['rules', 'Güncel şartnameyi teknofest.org\'da okuduk'],
      ['dates', 'Başvuru son tarihini takvime yazdık'],
      ['advisor', 'Danışman öğretmenimiz takımı onayladı'],
      ['roles', 'Herkesin görevi belli (kaptan, yazılım, donanım, rapor)'],
      ['budget', 'Parça listesi ve bütçeyi konuştuk'],
    ],
    robotaksi: [['lane', 'Şerit izleme için çizgi sensörü (IR) planladık'], ['stop', 'Engel ve durak için mesafe sensörü planladık']],
    kargo: [['grip', 'Kargo tutmak için servo kıskaç planladık'], ['remote', 'Bluetooth kumanda (HC-05) ile sürüşü planladık']],
    ika: [['nav', 'Hedefe gitmek için yön bulma planladık'], ['terrain', 'Engel ve zorlu zeminde ne yapacağımızı konuştuk']],
    verim: [['energy', 'Enerjiyi nasıl ölçeceğimizi konuştuk'], ['speed', 'Hız ve enerji dengesini deneyeceğiz']],
  };
  const blankTeam = () => ({ comp: null, name: '', advisor: '', members: [], checks: {}, step: 1 });
  const getTeam = () => Object.assign(blankTeam(), S.get('tf_team', {}));
  const saveTeam = (t) => S.set('tf_team', t);
  const escH = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const needsFor = (key) => [...NEEDS.common, ...(NEEDS[key] || [])];
  const filled = (t) => t.members.filter((m) => m.name.trim()).length;

  function wizardHtml(t) {
    const c = COMPS.find((x) => x.key === t.comp);
    const lim = c ? TEAM[c.key] : null;
    const n = filled(t);
    const teamOk = c && t.name.trim() && t.advisor.trim() && n >= lim.min && n <= lim.max;
    const needs = c ? needsFor(c.key) : [];
    const doneNeeds = needs.filter(([k]) => t.checks[k]).length;
    const step = Math.min(t.step, !c ? 1 : !teamOk ? 2 : 3);
    const stepper = [['Alan seç', 1], ['Takım kur', 2], ['Gerekenler', 3]].map(([l, i]) =>
      `<button type="button" class="tfw-step ${step === i ? 'on' : ''} ${(i === 1 && c) || (i === 2 && teamOk) || (i === 3 && doneNeeds === needs.length && needs.length) ? 'ok' : ''}" data-tfstep="${i}" ${i > 1 && !c ? 'disabled' : ''} ${i > 2 && !teamOk ? 'disabled' : ''}><b>${i}</b>${l}</button>`).join('<span class="tfw-line"></span>');

    const s1 = `<div class="tfw-pane">
      <h2>Hangi alanda yarışacaksınız?</h2>
      <p class="tfw-lead">Bir alan seç. Takımının kaç kişi olacağı ve neler gerektiği bu seçime göre değişir.</p>
      <div class="tfw-comps">${COMPS.map((x) => `<button type="button" class="tfw-comp ${t.comp === x.key ? 'on' : ''}" data-tfcomp="${x.key}" style="--tc:${x.color}" aria-pressed="${t.comp === x.key}">
        <span class="tfw-comp-bar"></span><b>${x.title}</b><span class="tfw-comp-size">${TEAM[x.key].min}–${TEAM[x.key].max} kişi + 1 danışman</span><span class="tfw-comp-real">${x.real}</span></button>`).join('')}</div>
      <div class="tfw-foot"><span></span><button type="button" class="big-btn primary" data-tfnext="2" ${c ? '' : 'disabled'}>Takımı kur</button></div></div>`;

    const s2 = c ? `<div class="tfw-pane">
      <h2>Takımını kur</h2>
      <div class="tfw-size" style="--tc:${c.color}"><div><span>Alan</span><b>${c.title}</b></div><div><span>En az</span><b>${lim.min} kişi</b></div><div><span>En çok</span><b>${lim.max} kişi</b></div><div><span>Danışman</span><b>1 öğretmen</b></div></div>
      <div class="tfw-form">
        <label>Takım adı<input id="tfName" maxlength="32" placeholder="ör. Şimşek Robotik" value="${escH(t.name)}"/></label>
        <label>Danışman öğretmen<input id="tfAdvisor" maxlength="32" placeholder="ör. Ayşe Öğretmen" value="${escH(t.advisor)}"/></label>
      </div>
      <div class="tfw-members-head"><h3>Takım üyeleri</h3><span class="tfw-count ${n < lim.min ? 'low' : 'ok'}">${n} / ${lim.max} kişi${n < lim.min ? ` · en az ${lim.min - n} kişi daha ekle` : ''}</span></div>
      <div class="tfw-members">${t.members.map((m, i) => `<div class="tfw-member"><span class="tfw-num">${i + 1}</span><input data-tfm="${i}" maxlength="24" placeholder="Ad Soyad" value="${escH(m.name)}" aria-label="${i + 1}. üyenin adı"/><select data-tfr="${i}" aria-label="${i + 1}. üyenin görevi">${ROLES.map((r) => `<option ${m.role === r ? 'selected' : ''}>${r}</option>`).join('')}</select><button type="button" class="tfw-del" data-tfdel="${i}" aria-label="${i + 1}. üyeyi çıkar">×</button></div>`).join('')}</div>
      <button type="button" class="tfw-add" data-tfadd ${t.members.length >= lim.max ? 'disabled' : ''}>${t.members.length >= lim.max ? `En çok ${lim.max} kişi olabilir` : '+ Üye ekle'}</button>
      <div class="tfw-foot"><button type="button" class="big-btn" data-tfnext="1">Geri</button><span class="tfw-hint">${teamOk ? '' : !t.name.trim() ? 'Takım adını yaz.' : !t.advisor.trim() ? 'Danışman öğretmeni yaz.' : n < lim.min ? `En az ${lim.min} üye adı gerekli.` : ''}</span><button type="button" class="big-btn primary" data-tfnext="3" ${teamOk ? '' : 'disabled'}>Devam et</button></div></div>` : '';

    const s3 = c && teamOk ? `<div class="tfw-pane">
      <h2>Başlamadan önce gerekenler</h2>
      <p class="tfw-lead"><b>${escH(t.name)}</b> · ${c.title} · ${n} kişi. Hepsini işaretleyince takımınızın projesi açılır.</p>
      <div class="tfw-needs">${needs.map(([k, l]) => `<label class="tfw-need ${t.checks[k] ? 'on' : ''}"><input type="checkbox" data-tfneed="${k}" ${t.checks[k] ? 'checked' : ''}/><span class="tfw-box" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7"/></svg></span><span>${l}</span></label>`).join('')}</div>
      <div class="tfw-bar"><i style="width:${Math.round((doneNeeds / needs.length) * 100)}%"></i></div>
      <div class="tfw-foot"><button type="button" class="big-btn" data-tfnext="2">Geri</button><span class="tfw-hint">${doneNeeds === needs.length ? 'Hazırsınız.' : `${needs.length - doneNeeds} madde kaldı.`}</span><button type="button" class="big-btn primary" data-tfcreate ${doneNeeds === needs.length ? '' : 'disabled'}>Takım projesini oluştur</button></div></div>` : '';

    return `<section class="tfw"><nav class="tfw-steps" aria-label="Adımlar">${stepper}</nav>${step === 1 ? s1 : step === 2 ? s2 : s3}</section>`;
  }

  function teamState(t) {
    const lim = TEAM[t.comp]; const n = filled(t);
    const ok = !!(t.name.trim() && t.advisor.trim() && n >= lim.min && n <= lim.max);
    const hint = ok ? '' : !t.name.trim() ? 'Takım adını yaz.' : !t.advisor.trim() ? 'Danışman öğretmeni yaz.' : `En az ${lim.min} üye adı gerekli.`;
    return { lim, n, ok, hint };
  }
  function refreshTeam(el, t) {
    if (!t.comp) return;
    const st = teamState(t);
    const cnt = el.querySelector('.tfw-count');
    if (cnt) { cnt.textContent = `${st.n} / ${st.lim.max} kişi${st.n < st.lim.min ? ` · en az ${st.lim.min - st.n} kişi daha ekle` : ''}`; cnt.className = 'tfw-count ' + (st.n < st.lim.min ? 'low' : 'ok'); }
    const nx = el.querySelector('[data-tfnext="3"]'); if (nx) nx.disabled = !st.ok;
    const st3 = el.querySelector('[data-tfstep="3"]'); if (st3) st3.disabled = !st.ok;
    const h = el.querySelector('.tfw-pane .tfw-hint'); if (h) h.textContent = st.hint;
  }

  function bindWizard(el) {
    const t = getTeam();
    const rerender = () => RR.renderTeknofest(el);
    const upd = (fn, re = true) => { fn(t); saveTeam(t); if (re) rerender(); };
    el.querySelectorAll('[data-tfcomp]').forEach((b) => (b.onclick = () => upd((x) => {
      if (x.comp !== b.dataset.tfcomp) x.checks = {};
      x.comp = b.dataset.tfcomp;
      const lim = TEAM[x.comp];
      while (x.members.length < lim.min) x.members.push({ name: '', role: ROLES[Math.min(x.members.length, ROLES.length - 1)] });
      if (x.members.length > lim.max) x.members = x.members.slice(0, lim.max);
    })));
    el.querySelectorAll('[data-tfstep],[data-tfnext]').forEach((b) => (b.onclick = () => upd((x) => { x.step = +(b.dataset.tfstep || b.dataset.tfnext); })));
    const live = (id, key) => { const i = $(id); if (i) i.oninput = () => { t[key] = i.value; saveTeam(t); refreshTeam(el, t); }; };
    live('tfName', 'name'); live('tfAdvisor', 'advisor');
    el.querySelectorAll('[data-tfm]').forEach((i) => (i.oninput = () => { t.members[+i.dataset.tfm].name = i.value; saveTeam(t); refreshTeam(el, t); }));
    el.querySelectorAll('[data-tfr]').forEach((s) => (s.onchange = () => upd((x) => { x.members[+s.dataset.tfr].role = s.value; }, false)));
    el.querySelectorAll('[data-tfdel]').forEach((b) => (b.onclick = () => upd((x) => { x.members.splice(+b.dataset.tfdel, 1); })));
    const add = el.querySelector('[data-tfadd]');
    if (add) add.onclick = () => upd((x) => { if (x.members.length < TEAM[x.comp].max) x.members.push({ name: '', role: ROLES[Math.min(x.members.length, ROLES.length - 1)] }); });
    el.querySelectorAll('[data-tfneed]').forEach((i) => (i.onchange = () => upd((x) => { x.checks[i.dataset.tfneed] = i.checked; })));
    const mk = el.querySelector('[data-tfcreate]');
    if (mk) mk.onclick = () => {
      const T = RR.CAR_TYPES[t.comp];
      const p = RR.Projects.create({ kind: 'car', sub: t.comp, name: `${t.name} · ${T.name}` });
      S.set('g_field_' + p.id, T.field);
      S.set('tf_team_' + p.id, { name: t.name, advisor: t.advisor, comp: t.comp, members: t.members.filter((m) => m.name.trim()), created: Date.now() });
      RR.toast(`${t.name} takımının projesi oluşturuldu. Boş şasiden kurmaya başlayın.`, 'ok');
      location.hash = '#/garaj/' + p.id;
    };
  }

  RR.renderTeknofest = function (el) {
    const t = getTeam();
    const totalGoals = COMPS.reduce((s, c) => s + ready(c), 0);
    const tc = COMPS.find((x) => x.key === t.comp);
    el.innerHTML = `
      <div class="tf-wrap">
        <header class="tf-hero">
          <div><h1>TEKNOFEST Hazırlık Merkezi</h1>
          <p>Alanını seç, takımını kur, gerekenleri işaretle ve takım projenizi açın. Sonra aracınızı burada kurup alıştırma sahasında deneyin.</p>
          <div class="tf-meter"><div><b>${totalGoals}/12</b><span>alıştırma hedefi</span></div><div><b>${tc ? escH(t.name) || 'İsimsiz takım' : '—'}</b><span>${tc ? tc.title : 'henüz takım yok'}</span></div></div></div>
          <div class="tf-hero-art">${RR.artSvg('chassis')}${RR.artSvg('servo')}${RR.artSvg('battery')}</div>
        </header>
        ${wizardHtml(t)}
        <div class="tfw-section-head"><h2>Alıştırma araçları</h2><p>Her alan için sitede kurabileceğin bir araç ve alıştırma sahası var.</p></div>
        <div class="tf-grid">${COMPS.map((c) => {
          const b = best(c.field);
          return `<article class="tf-card ${t.comp === c.key ? 'mine' : ''}" style="--tc:${c.color}">
            <div class="tf-card-head"><div><h2>${c.title}</h2><small>${TEAM[c.key].min}–${TEAM[c.key].max} kişilik takım${c.level ? ' · ' + c.level : ''}</small></div>${t.comp === c.key ? '<span class="tf-mine">Takımınızın alanı</span>' : ''}</div>
            <p class="tf-real"><b>Gerçek yarışmada:</b> ${c.real}</p>
            <div class="tf-cols">
              <div><h4>Burada alıştırma</h4><ol>${c.practice.map((x) => `<li>${x}</li>`).join('')}</ol></div>
              <div><h4>Öğreneceklerin</h4><ul>${c.skills.map((x) => `<li>${x}</li>`).join('')}</ul></div>
            </div>
            ${bomHtml(c.key)}
            <div class="tf-prog">${[0, 1, 2].map((i) => `<i class="${b && b.n > i ? 'on' : ''}"></i>`).join('')}<span>${b ? `En iyi: ${b.n}/3 hedef · ${RR.fmtTime(b.t)} · ${b.hits} çarpışma` : 'Henüz denemedin'}</span></div>
            <div class="tf-acts"><button class="mini-btn" data-tfcar="${c.key}">Tek başına dene</button><button class="mini-btn" data-tfmine="${c.key}">Projelerim</button></div>
          </article>`;
        }).join('')}</div>
        <section class="tf-box tf-year"><h3>Bir TEKNOFEST yılı nasıl geçer?</h3>
          <ol class="tf-time">
            <li><b>Başvuru:</b> genellikle yılın ilk aylarında, teknofest.org üzerinden takımca.</li>
            <li><b>Rapor aşamaları:</b> ön tasarım veya proje raporu; bazı yarışmalarda video ya da kritik tasarım raporu.</li>
            <li><b>Değerlendirme:</b> raporu geçen takımlar finale çağrılır.</li>
            <li><b>Final yarışları:</b> genellikle yaz sonu ile sonbahar arasında, festival alanında.</li>
          </ol>
          <p class="muted">Takım büyüklükleri, tarihler ve kurallar her yıl değişebilir. Buradaki kişi sayıları alıştırma içindir; kesin bilgi için <a href="https://www.teknofest.org/tr/yarismalar/" target="_blank" rel="noopener">teknofest.org/yarismalar</a> sayfasındaki güncel şartnameye bakın.</p>
        </section>
      </div>`;
    bindWizard(el);
    el.querySelectorAll('[data-tfcar]').forEach((b) => (b.onclick = () => startCar(b.dataset.tfcar)));
    el.querySelectorAll('[data-tfmine]').forEach((b) => (b.onclick = () => {
      const p = RR.Projects.list().filter((x) => x.kind === 'car' && x.sub === b.dataset.tfmine).sort((a, c) => c.updated - a.updated)[0];
      if (p) location.hash = '#/garaj/' + p.id; else RR.toast('Bu alanda henüz projen yok. Önce takımını kur ya da "Tek başına dene" ile başla.', '');
    }));
  };

  RR.renderTFBanner = function (el) {
    if (!el) return;
    const g = COMPS.reduce((s, c) => s + ready(c), 0);
    el.innerHTML = `<a class="tf-banner" href="#/teknofest"><div><b>TEKNOFEST'e takımınla hazırlan</b><small>Alanını seç, takımını kur, projeni aç: Robotaksi, Robolig, İnsansız Kara Aracı, Efficiency Challenge</small></div><span class="tf-b-prog">${g}/12 hedef</span><span class="area-go">Takımı kur</span></a>`;
  };
})();
