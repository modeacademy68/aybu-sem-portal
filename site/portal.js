/* AYBÜ SEM portalı: ana sayfa kapıları + akademi sayfalarında sıralı kurs grupları */
(() => {
  const P = window.PORTAL, E = window.EGITIM;
  const K = E.kurslar, KG = E.kursGruplari;
  const azHareket = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s) => document.querySelector(s);

  /* Üst çubuk: kaydırınca zemin alır */
  const ust = $('.ust');
  if (ust && !ust.classList.contains('as-ust')) {
    const g = () => ust.classList.toggle('dolu', scrollY > 40);
    addEventListener('scroll', g, { passive: true }); g();
  }

  const seviye = (r) => (!r || r[0] <= 1 ? 1 : r[0] <= 3 ? 2 : 3);
  const SEVIYE = ['', 'Başlangıç', 'Orta', 'İleri'];

  /* Grubun yaş aralığını akademinin aralığıyla kesiştir */
  function yasYazi(grup, a) {
    const [gAlt, gUst] = grup.yas.split('–').map(Number);
    const alt = Math.max(gAlt, a.yas[0]);
    if (a.yas[1] == null) return alt + '+ yaş';
    return alt + '–' + Math.min(gUst, a.yas[1]) + ' yaş';
  }

  function gruplar(anahtar) {
    const a = P.akademiler[anahtar];
    return a.gruplar.map((id) => KG.find((g) => g.id === id)).filter(Boolean).map((g) => ({
      ...g, yasYazi: yasYazi(g, a),
      kurslar: g.k.map((id) => ({ id, ...K[id], sv: seviye(K[id].r) })),
    }));
  }
  const ozet = (anahtar) => {
    const gs = gruplar(anahtar);
    const kurs = new Set(gs.flatMap((g) => g.k).filter((id) => !K[id].paket));
    return { grup: gs.length, kurs: kurs.size, ders: [...kurs].reduce((t, id) => t + (K[id].ders || 0), 0) };
  };

  /* Sayı yer tutucuları: <b data-say="cocuk.grup"> */
  document.querySelectorAll('[data-say]').forEach((el) => {
    const [a, alan] = el.dataset.say.split('.');
    let d;
    if (a === 'tum') {
      const c = ozet('cocuk'), b = ozet('bilisim');
      const kurs = new Set([...gruplar('cocuk'), ...gruplar('bilisim')].flatMap((g) => g.k));
      d = { grup: c.grup + b.grup, kurs: kurs.size }[alan];
    } else d = ozet(a)[alan];
    el.textContent = Number(d).toLocaleString('tr-TR');
  });

  /* Ana sayfa: akademi başına kurs grubu kartları */
  document.querySelectorAll('[data-grup-kartlari]').forEach((kap) => {
    const anahtar = kap.dataset.grupKartlari, a = P.akademiler[anahtar];
    kap.innerHTML = gruplar(anahtar).map((g) => `
      <a class="gk${g.one ? ' one' : ''}" href="${a.sayfa}#grup=${g.id}">${g.one ? '<em class="one-rozet">Öne çıkan</em>' : ''}
        <span class="gk-kapak"><img src="img/yol/${(g.kapak ? K[g.kapak] : g.kurslar[0]).g}.webp" alt="" loading="lazy"><span class="gk-say">${g.kurslar.length} kurs</span></span>
        <b>${g.ad}</b>
        <span class="gk-ozet">${g.ozet}</span>
        <span class="gk-adim" aria-hidden="true">${g.kurslar.map((k) => `<i class="s-${k.sv}"></i>`).join('')}</span>
        <span class="gk-alt"><i>${g.yasYazi}</i><i>${g.kurslar[0].sv === g.kurslar[g.kurslar.length - 1].sv ? SEVIYE[g.kurslar[0].sv] : SEVIYE[g.kurslar[0].sv] + ' → ' + SEVIYE[g.kurslar[g.kurslar.length - 1].sv]}</i></span>
      </a>`).join('');
    const n = kap.children.length;
    if (n > 4) {
      kap.classList.add('kisa');
      const t = document.createElement('button');
      t.type = 'button'; t.className = 'gk-tumu'; t.textContent = 'Tüm grupları göster (' + n + ')';
      t.addEventListener('click', () => { kap.classList.remove('kisa'); t.remove(); });
      kap.after(t);
    }
  });

  /* Akademi sayfası: sekmeler + sıralı kurs yolu */
  const sekme = $('#alanSekme'), panel = $('#yolPanel');
  const anahtar = document.body.dataset.akademi;
  if (sekme && panel && anahtar) {
    const gs = gruplar(anahtar);
    sekme.innerHTML = gs.map((g, i) => `<button type="button" role="tab" class="alan-dugme${g.one ? ' one' : ''}" aria-selected="false" data-i="${i}"><b>${g.ad}${g.one ? ' <em class="one-rozet">Öne çıkan</em>' : ''}</b><span>${g.kurslar.length} kurs · ${g.yasYazi}</span></button>`).join('');
    const goster = (i, hareket) => {
      const g = gs[i];
      sekme.querySelectorAll('.alan-dugme').forEach((d, n) => { d.classList.toggle('secili', n === i); d.setAttribute('aria-selected', n === i); });
      const ders = g.kurslar.reduce((t, k) => t + (k.ders || 0), 0);
      panel.innerHTML = `
        <div class="yol-bas">
          <div><h3>${g.ad}</h3>${(g.uzun || [g.ozet]).map((x) => `<p>${x}</p>`).join('')}</div>
          <dl><div><dt>Yaş</dt><dd>${g.yasYazi}</dd></div><div><dt>Kurs</dt><dd>${g.kurslar.length}</dd></div>${ders ? `<div><dt>Ders</dt><dd>${ders.toLocaleString('tr-TR')}</dd></div>` : ''}</dl>
        </div>
        <ol class="kurs-sira">${g.kurslar.map((k, n) => `
          <li class="adim">
            <a href="egitimler.html#kurs=${k.id}">
              <span class="adim-no">${n + 1}</span>
              <span class="adim-gorsel"><img src="img/yol/${k.g}.webp" alt="" loading="lazy"></span>
              <span class="adim-seviye s-${k.sv}">${SEVIYE[k.sv]}</span>
              <b>${k.ad}</b>
              <small class="adim-ders">${k.ders ? k.ders + ' ders' : ''}</small>
            </a>
            <button type="button" class="paylas-dugme kucuk" data-paylas data-baslik="${k.ad}" data-url="egitimler.html#kurs=${k.id}" aria-haspopup="menu" aria-expanded="false" aria-label="${k.ad} kursunu paylaş"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4"/></svg><span>Paylaş</span></button>
          </li>`).join('')}
        </ol>
        <p class="yol-alt"><span>Kurslar sırayla alınır: her kurs bir sonrakinin temelidir.</span> <span class="yol-eylem"><button type="button" class="paylas-dugme acik" data-paylas data-baslik="${g.ad}" data-url="${P.akademiler[anahtar].sayfa}#grup=${g.id}" aria-haspopup="menu" aria-expanded="false"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4"/></svg><span>Grubu paylaş</span></button><a class="bag" href="basvuru.html?akademi=${anahtar}&grup=${g.id}">Bu gruba başvur</a></span></p>`;
      if (hareket && window.gsap && !azHareket) gsap.from(panel.querySelectorAll('.adim'), { opacity: 0, x: -24, duration: 0.4, stagger: 0.05, ease: 'power2.out' });
    };
    sekme.addEventListener('click', (e) => {
      const d = e.target.closest('.alan-dugme'); if (!d) return;
      goster(+d.dataset.i, true);
      history.replaceState(null, '', '#grup=' + gs[+d.dataset.i].id);
    });
    const istenen = (location.hash.match(/grup=([\w-]+)/) || [])[1];
    const ilk = Math.max(0, gs.findIndex((g) => g.id === istenen));
    goster(ilk, false);
    if (istenen) requestAnimationFrame(() => $('#gruplar').scrollIntoView());
  }
})();
