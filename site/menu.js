/* Ortak: telefonda açılır menü + klavye için "içeriğe geç" bağlantısı */
(() => {
  const ust = document.querySelector('header.ust');
  const menu = ust && ust.querySelector('.menu');
  const ana = document.querySelector('main');
  if (ana) {
    if (!ana.id) ana.id = 'icerik';
    const gec = document.createElement('a');
    gec.className = 'icerige-gec';
    gec.href = '#' + ana.id;
    gec.textContent = 'İçeriğe geç';
    document.body.prepend(gec);
  }
  /* Üst çubuk, taslak şeridinin hemen altında durur; şerit kaydırılınca en üste yapışır */
  const serit = document.querySelector('.taslak-serit');
  if (ust && serit) {
    const yerles = () => { ust.style.top = Math.max(0, Math.round(serit.getBoundingClientRect().bottom)) + 'px'; };
    addEventListener('scroll', yerles, { passive: true });
    addEventListener('resize', yerles);
    yerles();
  }
  if (!menu) return;
  if (!menu.id) menu.id = 'anaMenu';
  const d = document.createElement('button');
  d.type = 'button';
  d.className = 'menu-dugme';
  d.setAttribute('aria-controls', menu.id);
  d.setAttribute('aria-expanded', 'false');
  d.setAttribute('aria-label', 'Menüyü aç');
  d.innerHTML = '<span></span><span></span><span></span>';
  ust.appendChild(d);
  const ayarla = (acik) => {
    ust.classList.toggle('menu-acik', acik);
    d.setAttribute('aria-expanded', acik);
    d.setAttribute('aria-label', acik ? 'Menüyü kapat' : 'Menüyü aç');
  };
  d.addEventListener('click', () => ayarla(!ust.classList.contains('menu-acik')));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) ayarla(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') ayarla(false); });
  document.addEventListener('click', (e) => { if (!ust.contains(e.target)) ayarla(false); });
})();
