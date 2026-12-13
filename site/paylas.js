/* Paylaş düğmesi: <button data-paylas data-baslik="…" data-url="göreli-ya-da-tam-adres">
   Telefonda cihazın paylaşım penceresi açılır; bilgisayarda küçük bir menü çıkar. */
(() => {
  let menu = null, sahip = null;
  const kapat = () => { if (menu) { menu.remove(); menu = null; if (sahip) sahip.setAttribute('aria-expanded', 'false'); sahip = null; } };
  const bildir = (d, yazi) => {
    const eski = d.dataset.eskiYazi || d.querySelector('span').textContent;
    d.dataset.eskiYazi = eski; d.querySelector('span').textContent = yazi;
    setTimeout(() => { d.querySelector('span').textContent = eski; }, 2200);
  };
  async function kopyala(adres) {
    try { await navigator.clipboard.writeText(adres); return true; } catch (e) {
      const t = document.createElement('textarea'); t.value = adres; t.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(t); t.select(); let ok = false;
      try { ok = document.execCommand('copy'); } catch (e2) { /* yok */ }
      t.remove(); return ok;
    }
  }
  document.addEventListener('click', async (e) => {
    const d = e.target.closest('[data-paylas]');
    if (!d) { if (menu && !e.target.closest('.paylas-menu')) kapat(); return; }
    e.preventDefault();
    const adres = new URL(d.dataset.url || location.href, location.href).href;
    const baslik = d.dataset.baslik || document.title;
    const metin = baslik + ' · AYBÜ Sürekli Eğitim Merkezi';
    const dokunmatik = matchMedia('(pointer:coarse)').matches;
    if (navigator.share && dokunmatik) {
      try { await navigator.share({ title: baslik, text: metin, url: adres }); } catch (hata) { /* vazgeçildi */ }
      return;
    }
    if (menu && sahip === d) { kapat(); return; }
    kapat();
    sahip = d; d.setAttribute('aria-expanded', 'true');
    menu = document.createElement('div');
    menu.className = 'paylas-menu'; menu.setAttribute('role', 'menu'); menu.setAttribute('aria-label', 'Paylaş');
    const u = encodeURIComponent(adres), m = encodeURIComponent(metin);
    menu.innerHTML = `
      <button type="button" role="menuitem" data-kopya>Bağlantıyı kopyala</button>
      <a role="menuitem" target="_blank" rel="noopener" href="https://wa.me/?text=${m}%20${u}">WhatsApp</a>
      <a role="menuitem" target="_blank" rel="noopener" href="https://x.com/intent/post?text=${m}&url=${u}">X</a>
      <a role="menuitem" target="_blank" rel="noopener" href="https://www.linkedin.com/sharing/share-offsite/?url=${u}">LinkedIn</a>
      <a role="menuitem" href="mailto:?subject=${encodeURIComponent(baslik)}&body=${m}%0A${u}">E-posta</a>`;
    document.body.appendChild(menu);
    const k = d.getBoundingClientRect(), mk = menu.getBoundingClientRect();
    let sol = Math.min(Math.max(8, k.left), innerWidth - mk.width - 8);
    let ust = k.bottom + 8; if (ust + mk.height > innerHeight - 8) ust = Math.max(8, k.top - mk.height - 8);
    menu.style.left = sol + 'px'; menu.style.top = ust + 'px';
    menu.querySelector('[data-kopya]').focus();
    menu.addEventListener('click', async (o) => {
      if (o.target.closest('[data-kopya]')) { const ok = await kopyala(adres); const hedef = d; kapat(); bildir(hedef, ok ? 'Bağlantı kopyalandı' : 'Kopyalanamadı'); hedef.focus(); }
      else if (o.target.closest('a')) kapat();
    });
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu) { const s = sahip; kapat(); if (s) s.focus(); } });
  addEventListener('scroll', kapat, { passive: true, capture: true });
  addEventListener('resize', kapat);
})();
