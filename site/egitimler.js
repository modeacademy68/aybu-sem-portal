/* Eğitim haritası: gruplar → dallar → meslek rotaları → sıralı kurslar */
(() => {
  const E = window.EGITIM;
  const K = E.kurslar;
  const R = E.rozetler;
  const $ = (s, k = document) => k.querySelector(s);
  const $$ = (s, k = document) => [...k.querySelectorAll(s)];
  const kucuk = (s) => s.toLocaleLowerCase('tr-TR');

  /* İlişki dizini */
  const yer = {};      // kurs → bulunduğu rotalar
  const sonra = {};    // kurs → önünü açtığı kurslar
  const rotalar = [];
  E.gruplar.forEach((g, gi) => g.dallar.forEach((d, di) => d.rotalar.forEach((r, ri) => {
    rotalar.push({ g, d, r, gi, di, ri });
    r.k.forEach((id, n) => (yer[id] = yer[id] || []).push({ g, d, r, gi, di, ri, n }));
  })));
  Object.entries(K).forEach(([id, k]) => (k.on || []).forEach((o) => (sonra[o] = sonra[o] || []).push(id)));

  const rozetAralik = (r) => (r[0] === r[1] ? R[r[0]].ad : R[r[0]].ad + ' – ' + R[r[1]].ad);
  const rozetCubuk = (r) => `<span class="rz-cubuk" title="${rozetAralik(r)}">${R.map((z, i) => `<i style="${i >= r[0] && i <= r[1] ? 'background:' + z.renk : ''}"></i>`).join('')}</span>`;
  const gorsel = (id) => {
    const k = K[id];
    return k.g ? `<img src="img/yol/${k.g}.webp" alt="" loading="lazy">` : `<span class="kurs-simge${k.plan ? ' plan' : ''}">${k.ad.replace(/[^A-Za-zÇĞİÖŞÜçğıöşü0-9+ ]/g, '').split(' ').filter(Boolean).slice(0, 2).map((s) => s[0]).join('')}</span>`;
  };
  const dersYazi = (k) => (k.plan ? 'Hazırlanıyor' : k.ders ? k.ders + ' ders' : 'Kurs');

  /* Sayılar */
  const grupKurs = new Set(); (E.kursGruplari || []).forEach((g) => g.k.forEach((id) => grupKurs.add(id)));
  const gercek = [...grupKurs].map((id) => K[id]).filter((k) => k && !k.plan && !k.paket);
  $('#ehSayilar').innerHTML = [
    [(E.kursGruplari || []).length, 'kurs grubu'],
    [gercek.length, 'hazır kurs'],
    [gercek.reduce((t, k) => t + (k.ders || 0), 0).toLocaleString('tr-TR'), 'ders'],
  ].map(([s, a]) => `<div><dd>${s}</dd><dt>${a}</dt></div>`).join('');

  /* Grup seçici */
  const grupSec = $('#grupSec');
  const panel = $('#grupPanel');
  let secGrup = 0;
  let gorunum = 'rota';
  grupSec.innerHTML = E.gruplar.map((g, i) => `
    <button type="button" role="tab" class="eh-grup${i ? '' : ' secili'}" aria-selected="${!i}" data-i="${i}" style="--g:${g.renk}">
      <span class="eh-grup-ust">${g.kisa.toLocaleUpperCase('tr-TR')} <small>temelli</small></span>
      <b>${g.motor.toLocaleUpperCase('tr-TR')}</b>
      <span class="eh-grup-dal">${g.dallar.map((d) => d.kisa).join(' · ')}</span>
    </button>`).join('');

  function rotaHtml(g, d, r, gi, di, ri) {
    const min = Math.min(...r.k.map((id) => K[id].r[0]));
    const max = Math.max(...r.k.map((id) => K[id].r[1]));
    return `
      <details class="rota" data-rota="${gi}-${di}-${ri}">
        <summary>
          <span class="rota-ad">${r.ad}</span>
          <span class="rota-bilgi"><em class="kur-rozet k${r.kur}">${r.kur}. kur</em><span>${r.k.length} kurs</span>${rozetCubuk([min, max])}</span>
        </summary>
        <ol class="zincir">${r.k.map((id, n) => {
          const k = K[id];
          return `<li><button type="button" class="adim-kart${k.plan ? ' plan' : ''}" data-kurs="${id}">
            <span class="adim-no">${n + 1}</span>
            <span class="adim-resim">${gorsel(id)}</span>
            <span class="adim-yazi"><b>${k.ad}</b><span>${dersYazi(k)} · ${rozetAralik(k.r)}</span>${rozetCubuk(k.r)}</span>
          </button></li>`;
        }).join('')}</ol>
      </details>`;
  }

  function agacHtml(g) {
    const kume = new Set();
    g.dallar.forEach((d) => d.rotalar.forEach((r) => r.k.forEach((id) => kume.add(id))));
    const kokler = [...kume].filter((id) => !(K[id].on || []).some((o) => kume.has(o)));
    const acildi = new Set();
    const dugum = (id, derin) => {
      const k = K[id];
      const cocuk = (sonra[id] || []).filter((c) => kume.has(c));
      const satir = `<button type="button" class="agac-kurs${k.plan ? ' plan' : ''}" data-kurs="${id}"><span class="adim-resim">${gorsel(id)}</span><span class="adim-yazi"><b>${k.ad}</b><span>${dersYazi(k)}</span>${rozetCubuk(k.r)}</span></button>`;
      if (!cocuk.length) return `<li class="agac-yaprak">${satir}</li>`;
      if (acildi.has(id)) return `<li class="agac-yaprak">${satir}<span class="agac-not">dalları yukarıda</span></li>`;
      acildi.add(id);
      return `<li><details${derin < 1 ? ' open' : ''}><summary>${satir}<span class="agac-say">${cocuk.length} dal</span></summary><ul>${cocuk.map((c) => dugum(c, derin + 1)).join('')}</ul></details></li>`;
    };
    return `<p class="agac-acik">Ok yönünde ilerle: bir kursu bitirmek altındaki dalların önünü açar. Bir dalı aç ya da kapat.</p><ul class="agac">${kokler.map((id) => dugum(id, 0)).join('')}</ul>`;
  }

  function grupGoster(i) {
    secGrup = i;
    const g = E.gruplar[i];
    $$('.eh-grup', grupSec).forEach((b) => { const s = +b.dataset.i === i; b.classList.toggle('secili', s); b.setAttribute('aria-selected', s); });
    const kursSay = new Set(g.dallar.flatMap((d) => d.rotalar.flatMap((r) => r.k))).size;
    panel.style.setProperty('--g', g.renk);
    panel.innerHTML = `
      <div class="gp-bas">
        <div><h2>${g.ad}</h2><p>${g.ozet}</p></div>
        <dl><div><dt>Yaş</dt><dd>${g.yas}</dd></div><div><dt>Dal</dt><dd>${g.dallar.length}</dd></div><div><dt>Rota</dt><dd>${g.dallar.reduce((t, d) => t + d.rotalar.length, 0)}</dd></div><div><dt>Kurs</dt><dd>${kursSay}</dd></div></dl>
      </div>
      <div class="gp-arac">
        <div class="gp-gorunum" role="group" aria-label="Görünüm">
          <button type="button" data-g="rota" aria-pressed="${gorunum === 'rota'}">Meslek rotaları</button>
          <button type="button" data-g="agac" aria-pressed="${gorunum === 'agac'}">Kurs ağacı</button>
        </div>
        <button type="button" class="gp-hepsi" id="hepsiAc">Tümünü aç</button>
      </div>
      <div class="gp-icerik">${gorunum === 'agac' ? agacHtml(g) : g.dallar.map((d, di) => `
        <details class="dal" ${g.dallar.length === 1 ? 'open' : ''}>
          <summary><span class="dal-etiket">${d.kisa}</span><b>${d.ad}</b><span class="dal-say">${d.rotalar.length} rota</span></summary>
          <div class="dal-rotalar">${d.rotalar.map((r, ri) => rotaHtml(g, d, r, i, di, ri)).join('')}</div>
        </details>`).join('')}</div>`;
  }

  grupSec.addEventListener('click', (e) => {
    const b = e.target.closest('.eh-grup'); if (!b) return;
    grupGoster(+b.dataset.i);
    history.replaceState(null, '', '#grup=' + E.gruplar[+b.dataset.i].id);
  });
  panel.addEventListener('click', (e) => {
    const gb = e.target.closest('.gp-gorunum button');
    if (gb) { gorunum = gb.dataset.g; grupGoster(secGrup); return; }
    if (e.target.closest('#hepsiAc')) {
      const d = $$('.gp-icerik details', panel);
      const ac = d.some((x) => !x.open);
      d.forEach((x) => (x.open = ac));
      e.target.textContent = ac ? 'Tümünü kapat' : 'Tümünü aç';
      return;
    }
    const k = e.target.closest('[data-kurs]');
    if (k) { e.preventDefault(); kursAc(k.dataset.kurs); }
  });

  function rotaAc(gi, di, ri) {
    gorunum = 'rota';
    grupGoster(gi);
    const r = $(`.rota[data-rota="${gi}-${di}-${ri}"]`, panel);
    r.closest('.dal').open = true;
    r.open = true;
    cekmeceKapat();
    r.scrollIntoView({ behavior: 'smooth', block: 'center' });
    r.classList.add('parla');
    setTimeout(() => r.classList.remove('parla'), 1600);
  }

  /* Kurs çekmecesi */
  const cekmece = $('#cekmece');
  let sonOdak = null;
  function vurgula(id) {
    $$('[data-kurs]', panel).forEach((b) => {
      const x = b.dataset.kurs;
      b.classList.toggle('vurgu-sec', x === id);
      b.classList.toggle('vurgu-on', !!id && (K[id].on || []).includes(x));
      b.classList.toggle('vurgu-sonra', !!id && (sonra[id] || []).includes(x));
    });
  }
  function kursCip(id) { return `<button type="button" class="kc-cip${K[id].plan ? ' plan' : ''}" data-kurs="${id}">${K[id].ad}</button>`; }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const dersTur = (x) => (/quiz|sınav/i.test(x[0]) ? ['s', 'Sınav'] : /proje/i.test(x[0]) ? ['p', 'Proje'] : /ödev|uygulama|etkinlik|oyun/i.test(x[0]) ? ['o', 'Uygulama'] : !x[1] || /^0?0:00$/.test(x[1]) ? ['o', 'Uygulama'] : ['v', 'Video']);
  function icerikHtml(id) {
    const c = (window.KURS_ICERIK || {})[id];
    if (!c || !c.b.length) return K[id].plan ? '' : '<h3 class="kc-alt">Kurs içeriği</h3><p class="ki-bos">Bu kursun ders listesi yakında eklenecek.</p>';
    const tum = c.b.reduce((t, b) => t.concat(b.d), []);
    const say = { v: 0, o: 0, s: 0, p: 0 }; tum.forEach((x) => { say[dersTur(x)[0]]++; });
    const ozet = [[say.v, 'video'], [say.o, 'uygulama'], [say.p, 'proje'], [say.s, 'sınav']].filter((x) => x[0]).map((x) => `<li><b>${x[0]}</b> ${x[1]}</li>`).join('');
    return `<h3 class="kc-alt">Kurs içeriği <span>${c.b.length} bölüm · ${tum.length} ders</span></h3>
      <ul class="ki-ozet">${ozet}</ul>
      <div class="ki-liste">${c.b.map((b, n) => `<details class="ki-bolum"${n === 0 ? ' open' : ''}>
        <summary><i>${n + 1}</i><b>${esc(b.ad)}</b><small>${b.d.length} ders</small></summary>
        <ol>${b.d.map((x) => { const t = dersTur(x); return `<li class="ki-${t[0]}"><em>${t[1]}</em><span>${esc(x[0])}</span>${t[0] === 'v' && x[1] ? `<small>${x[1]}</small>` : ''}</li>`; }).join('')}</ol>
      </details>`).join('')}</div>`;
  }
  function kursAc(id) {
    const k = K[id];
    sonOdak = document.activeElement;
    const on = k.on || [];
    const ac = sonra[id] || [];
    const yerler = yer[id] || [];
    $('#kcIcerik').innerHTML = `
      <div class="kc-resim">${gorsel(id)}</div>
      <p class="kc-durum ${k.plan ? 'plan' : ''}">${k.plan ? 'Hazırlanıyor · programa eklenecek' : dersYazi(k)}</p>
      <h2 id="kcAd">${k.ad}</h2>
      ${icerikHtml(id)}
      <div class="kc-iliski">
        <div><h3><span class="ok-sol" aria-hidden="true"></span>Önce bunlar</h3>${on.length ? on.map(kursCip).join('') : '<p>Önkoşulu yok; doğrudan başlayabilirsin.</p>'}</div>
        <div><h3><span class="ok-sag" aria-hidden="true"></span>Bitirince açılanlar</h3>${ac.length ? ac.map(kursCip).join('') : '<p>Bu dalın son basamağı.</p>'}</div>
      </div>
      <h3 class="kc-alt">Yer aldığı kurs grupları <span>${(kgYer[id] || []).length}</span></h3>
      <ul class="kc-rotalar">${(kgYer[id] || []).map((y) => `<li><button type="button" data-kg="${y.gi}"><i style="background:var(--turuncu)"></i><span><b>${y.g.ad}</b><small>${y.g.k.length} kursun ${y.n + 1}. sırası${y.n ? ' · önce: ' + K[y.g.k[y.n - 1]].ad : ' · ilk kurs'}</small></span></button></li>`).join('')}</ul>
      <h3 class="kc-alt">Yer aldığı meslek rotaları <span>${yerler.length}</span></h3>
      <ul class="kc-rotalar">${yerler.map((y) => `<li><button type="button" data-rota="${y.gi}-${y.di}-${y.ri}"><i style="background:${y.g.renk}"></i><span><b>${y.r.ad}</b><small>${y.g.kisa} › ${y.d.ad} · ${y.r.kur}. kur · ${y.n + 1}. sırada</small></span></button></li>`).join('')}</ul>
      <div class="kc-eylem"><a class="dugme kc-basvur" href="basvuru.html?kurs=${id}">Bu kursa başvur</a><button type="button" class="paylas-dugme" data-paylas data-baslik="${esc(k.ad)}" data-url="egitimler.html#kurs=${id}" aria-haspopup="menu" aria-expanded="false"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4"/></svg><span>Paylaş</span></button></div>`;
    cekmece.classList.add('acik');
    cekmece.setAttribute('aria-hidden', 'false');
    document.body.classList.add('kilit');
    $('.kc-kutu').scrollTop = 0;
    $('#kcKapat').focus();
    vurgula(id);
    history.replaceState(null, '', '#kurs=' + id);
  }
  function cekmeceKapat() {
    if (!cekmece.classList.contains('acik')) return;
    cekmece.classList.remove('acik');
    cekmece.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('kilit');
    vurgula(null);
    history.replaceState(null, '', '#grup=' + E.gruplar[secGrup].id);
    if (sonOdak && document.contains(sonOdak)) sonOdak.focus();
  }
  cekmece.addEventListener('click', (e) => {
    if (e.target === cekmece || e.target.closest('#kcKapat')) return cekmeceKapat();
    const k = e.target.closest('[data-kurs]');
    if (k) return kursAc(k.dataset.kurs);
    const kgb = e.target.closest('[data-kg]');
    if (kgb) return kgAc(+kgb.dataset.kg);
    const r = e.target.closest('[data-rota]');
    if (r) { const [a, b, c] = r.dataset.rota.split('-').map(Number); rotaAc(a, b, c); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { cekmeceKapat(); araSonuc.hidden = true; } });

  /* Kurs grupları (sıralı) */
  const KG = E.kursGruplari || [];
  const kgYer = {};
  KG.forEach((g, gi) => g.k.forEach((id, n) => (kgYer[id] = kgYer[id] || []).push({ g, gi, n })));
  const kgIzgara = $('#kgIzgara');
  kgIzgara.innerHTML = KG.map((g, gi) => {
    const ders = g.k.reduce((t, id) => t + (K[id].ders || 0), 0);
    return `<details class="kg-kart" id="kg-${g.id}"${gi < 3 ? ' open' : ''}>
      <summary><span class="kg-bas"><b>${g.ad}</b><small>${g.k.length} kurs${ders ? ' · ' + ders.toLocaleString('tr-TR') + ' ders' : ''} · ${g.yas} yaş</small></span></summary>
      <p class="kg-ozet">${g.ozet}</p>
      <ol class="kg-liste">${g.k.map((id, n) => `<li><button type="button" data-kurs="${id}"><span class="kg-no">${n + 1}</span><span class="kg-resim">${gorsel(id)}</span><span class="kg-ad"><b>${K[id].ad}</b><small>${dersYazi(K[id])}${(kgYer[id] || []).length > 1 ? ' · ' + kgYer[id].length + ' grupta' : ''}</small></span></button></li>`).join('')}</ol>
    </details>`;
  }).join('');
  kgIzgara.addEventListener('click', (e) => { const b = e.target.closest('[data-kurs]'); if (b) kursAc(b.dataset.kurs); });
  $('#kgTum').addEventListener('click', (e) => {
    const ac = e.currentTarget.textContent === 'Tümünü aç';
    $('.kg-kart', kgIzgara).forEach((d) => (d.open = ac));
    e.currentTarget.textContent = ac ? 'Tümünü kapat' : 'Tümünü aç';
  });
  function kgAc(gi) {
    const d = $('#kg-' + KG[gi].id); if (!d) return;
    cekmeceKapat(); d.open = true;
    d.scrollIntoView({ behavior: 'smooth', block: 'start' });
    d.classList.remove('parla'); void d.offsetWidth; d.classList.add('parla');
  }

  /* Arama */
  const ara = $('#kursAra');
  const araSonuc = $('#araSonuc');
  ara.addEventListener('input', () => {
    const q = kucuk(ara.value.trim());
    if (q.length < 2) { araSonuc.hidden = true; return; }
    const k = Object.entries(K).filter(([, x]) => kucuk(x.ad).includes(q)).slice(0, 6).map(([id, x]) => `<li><button type="button" data-kurs="${id}"><em>Kurs</em>${x.ad}</button></li>`);
    const r = rotalar.filter((x) => kucuk(x.r.ad).includes(q)).slice(0, 5).map((x) => `<li><button type="button" data-rota="${x.gi}-${x.di}-${x.ri}"><em>Rota</em>${x.r.ad} <small>${x.g.kisa}</small></button></li>`);
    araSonuc.innerHTML = k.join('') || '<li class="bos">Sonuç yok</li>';
    araSonuc.hidden = false;
  });
  araSonuc.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    araSonuc.hidden = true; ara.value = '';
    if (b.dataset.kurs) {
      const y = (yer[b.dataset.kurs] || [])[0];
      if (y) { gorunum = 'rota'; grupGoster(y.gi); }
      kursAc(b.dataset.kurs);
    } else { const [a, c, d] = b.dataset.rota.split('-').map(Number); rotaAc(a, c, d); }
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.eh-ara')) araSonuc.hidden = true; });

  /* Kur sistemi */
  $('#kurIzgara').innerHTML = E.kurlar.map((kur) => `
    <div class="kur-sutun">
      <h3><span class="kur-ok" aria-hidden="true"></span>${kur.ad}</h3>
      <p>${kur.ozet}</p>
      <ul>${rotalar.filter((x) => x.r.kur === kur.no).map((x) => `<li><button type="button" data-rota="${x.gi}-${x.di}-${x.ri}"><i style="background:${x.g.renk}"></i>${x.r.ad}</button></li>`).join('')}</ul>
    </div>`).join('');
  $('#kurIzgara').addEventListener('click', (e) => {
    const b = e.target.closest('[data-rota]'); if (!b) return;
    const [a, c, d] = b.dataset.rota.split('-').map(Number);
    rotaAc(a, c, d);
  });

  /* Rozetler */
  $('#rozetListe').innerHTML = R.map((z, i) => `
    <li style="--r:${z.renk}">
      <span class="rz-amblem"><b>${i + 1}</b></span>
      <h3>${z.ad}</h3>
      <p>${z.ozet}</p>
      <small>${Object.values(K).filter((k) => i >= k.r[0] && i <= k.r[1]).length} kurs bu basamakta</small>
    </li>`).join('');

  /* Adres: #grup=… ya da #kurs=… */
  const h = location.hash.slice(1).split('=');
  const gIlk = h[0] === 'grup' ? Math.max(0, E.gruplar.findIndex((g) => g.id === h[1])) : 0;
  grupGoster(gIlk);
  if (h[0] === 'kurs' && K[h[1]]) {
    const y = (yer[h[1]] || [])[0];
    if (y) grupGoster(y.gi);
    kursAc(h[1]);
  }

  /* Kodlama arayüzü: küçük bir Python yorumlayıcısı (atama + print) */
  const BEKLENEN = 'Ankarada kod yazıyorum';
  const kod = $('#kodAlan');
  const cikti = $('#kdCikti');
  const testListe = $('#kdTestSonuc');
  let xp = 150; let top = 750; let gonderildi = false;
  function xpYaz() {
    $('#dersXp').textContent = xp; $('#topXp').textContent = top;
    $('#dersXpCubuk').style.width = Math.min(100, xp / 3) + '%';
    $('#topXpCubuk').style.width = Math.min(100, top / 12) + '%';
  }
  function calistir(metin) {
    const deg = {}; const out = []; let hata = '';
    metin.split('\n').forEach((s, n) => {
      if (hata) return;
      const sat = s.replace(/#.*$/, '').trim();
      if (!sat) return;
      const deger = (ifade) => {
        ifade = ifade.trim();
        let m = ifade.match(/^(["'])(.*)\1$/);
        if (m) return m[2];
        if (/^-?\d+(\.\d+)?$/.test(ifade)) return ifade;
        if (/^[A-Za-z_ğüşıöçĞÜŞİÖÇ]\w*$/.test(ifade)) {
          if (ifade in deg) return deg[ifade];
          throw new Error(`NameError: name '${ifade}' is not defined`);
        }
        throw new Error('SyntaxError: geçersiz ifade');
      };
      try {
        let m = sat.match(/^print\((.*)\)$/);
        if (m) { out.push(m[1].trim() ? m[1].split(',').map(deger).join(' ') : ''); return; }
        m = sat.match(/^([A-Za-z_ğüşıöçĞÜŞİÖÇ]\w*)\s*=\s*(.+)$/);
        if (m) { deg[m[1]] = deger(m[2]); return; }
        throw new Error('SyntaxError: geçersiz söz dizimi');
      } catch (er) { hata = `Satır ${n + 1}: ${er.message}`; }
    });
    return { deg, out, hata };
  }
  function testEt() {
    const s = calistir(kod.value);
    const t1 = !s.hata && s.deg.cumle === BEKLENEN;
    const t2 = !s.hata && s.out.length && s.out[s.out.length - 1] === BEKLENEN && /print\(\s*cumle\s*\)/.test(kod.value);
    testListe.innerHTML = `<li class="${t1 ? 'ok' : 'hata'}">Test 1 · cumle değişkeni ……… ${t1 ? 'ok' : 'olmadı'}</li><li class="${t2 ? 'ok' : 'hata'}">Test 2 · ekran çıktısı ……… ${t2 ? 'ok' : 'olmadı'}</li>`;
    return t1 && t2;
  }
  $('#kdCalistir').addEventListener('click', () => {
    const s = calistir(kod.value);
    cikti.textContent = s.hata ? s.hata : (s.out.join('\n') || '(çıktı yok)');
    cikti.classList.toggle('hata', !!s.hata);
  });
  $('#kdTest').addEventListener('click', () => { $('#kdCalistir').click(); testEt(); });
  $('#kdGonder').addEventListener('click', () => {
    $('#kdCalistir').click();
    if (!testEt()) { cikti.textContent += '\n\nTestler geçmeden gönderilemez. İpuçlarına göz at.'; return; }
    if (!gonderildi) { gonderildi = true; xp += 100; top += 100; xpYaz(); }
    const a = $('.kd-adim .simdi'); if (a) { a.classList.replace('simdi', 'bitti'); if (a.nextElementSibling) a.nextElementSibling.classList.add('simdi'); }
    cikti.textContent += '\n\nTebrikler! Görev 5 tamamlandı, +100 XP.';
  });
  $$('.kd-ipucu').forEach((b) => b.addEventListener('click', () => {
    const m = b.nextElementSibling;
    if (!m.hidden) return;
    m.hidden = false; b.classList.add('acildi');
    const eksi = b.dataset.ipucu === '0' ? 15 : 30;
    xp = Math.max(0, xp - eksi); xpYaz();
  }));
  kod.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') { e.preventDefault(); const p = kod.selectionStart; kod.setRangeText('    ', p, kod.selectionEnd, 'end'); }
  });
})();
