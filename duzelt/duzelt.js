/* Yerel elle düzeltme modu: yalnız sunucu.js ile yerelde açılan sayfalara eklenir, siteye dahil değildir. */
(() => {
  if (!/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || window.top !== window) return;
  const st = document.createElement('style');
  st.textContent = `
  .dz-cubuk{position:fixed;left:16px;bottom:16px;z-index:99999;display:flex;gap:8px;align-items:center;font:600 14px/1 system-ui,sans-serif;background:#06283a;color:#fff;padding:8px;border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.35)}
  .dz-cubuk button{font:inherit;border:0;border-radius:9px;padding:10px 14px;cursor:pointer;background:#22b8c9;color:#06283a}
  .dz-cubuk button.ikincil{background:rgba(255,255,255,.14);color:#fff}
  .dz-cubuk span{padding:0 6px;font-weight:500;opacity:.85}
  body.dz-acik{cursor:text}
  body.dz-acik [data-dz]{outline:1px dashed rgba(34,184,201,.55);outline-offset:2px;border-radius:3px}
  body.dz-acik [data-dz]:hover,body.dz-acik [data-dz]:focus{outline:2px solid #f6b93b;background:rgba(246,185,59,.12)}
  body.dz-acik img{cursor:copy;outline:2px dashed rgba(246,185,59,.7);outline-offset:-2px}
  body.dz-acik [data-dz].dz-degisti{outline:2px solid #22c55e}
  .dz-bilgi{position:fixed;left:16px;bottom:76px;z-index:99999;max-width:460px;background:#fff;color:#06283a;font:500 13px/1.5 system-ui,sans-serif;padding:12px 14px;border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.3);white-space:pre-wrap}`;
  document.head.appendChild(st);

  const cubuk = document.createElement('div');
  cubuk.className = 'dz-cubuk';
  cubuk.innerHTML = '<button type="button" data-is="ac">✎ Elle düzelt</button>';
  document.body.appendChild(cubuk);
  const dosya = document.createElement('input'); dosya.type = 'file'; dosya.accept = 'image/*'; dosya.hidden = true; document.body.appendChild(dosya);
  let acik = false, hedefImg = null, bilgiKutu = null;
  const dugumler = [];

  function bilgi(metin, sure) {
    if (bilgiKutu) bilgiKutu.remove();
    bilgiKutu = document.createElement('div'); bilgiKutu.className = 'dz-bilgi'; bilgiKutu.textContent = metin;
    document.body.appendChild(bilgiKutu);
    if (sure) setTimeout(() => bilgiKutu && bilgiKutu.remove(), sure);
  }
  function ac() {
    acik = true; document.body.classList.add('dz-acik'); dugumler.length = 0;
    const y = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = y.nextNode())) {
      const p = n.parentElement;
      if (!p || !n.nodeValue.trim() || p.closest('.dz-cubuk,.dz-bilgi,script,style,svg,noscript')) continue;
      dugumler.push({ n, eski: n.nodeValue });
      p.setAttribute('data-dz', ''); p.setAttribute('contenteditable', 'plaintext-only');
    }
    cubuk.innerHTML = '<span>Yazıya tıkla ve değiştir · görsele tıkla ve dosya seç</span><button type="button" data-is="kaydet">Kaydet</button><button type="button" class="ikincil" data-is="vazgec">Vazgeç</button>';
  }
  function degisenler() {
    return dugumler.filter((d) => d.n.isConnected && d.n.nodeValue.trim() !== d.eski.trim()).map((d) => ({ eski: d.eski.trim(), yeni: d.n.nodeValue.trim() }));
  }
  async function kaydet() {
    const liste = degisenler();
    if (!liste.length) { bilgi('Değişen yazı yok.', 2500); return; }
    const y = await fetch('/_kaydet', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sayfa: location.pathname, degisiklikler: liste }) }).then((r) => r.json()).catch((e) => ({ hata: String(e) }));
    if (y.hata) { bilgi('Kaydedilemedi: ' + y.hata); return; }
    const satir = y.sonuc.map((s) => (s.dosya ? '✓ ' : '✗ ') + '“' + s.eski.slice(0, 40) + '” → ' + (s.dosya ? s.dosya + (s.adet > 1 ? ' (' + s.adet + ' yerde)' : '') : 'kaynakta bulunamadı'));
    bilgi(satir.join('\n') + (y.sonuc.some((s) => !s.dosya) ? '\n\nBulunamayanlar hesaplanan değerlerdir (sayılar gibi) ya da birden çok parçadan oluşur.' : '\n\nSayfa yenileniyor…'));
    if (y.sonuc.every((s) => s.dosya)) setTimeout(() => location.reload(), 1400);
  }
  cubuk.addEventListener('click', (e) => {
    const is = e.target.dataset && e.target.dataset.is;
    if (is === 'ac') ac();
    if (is === 'kaydet') kaydet();
    if (is === 'vazgec') location.reload();
  });
  /* Düzenleme açıkken bağlantılar ve düğmeler çalışmaz; görsele tıklayınca dosya seçilir */
  document.addEventListener('click', (e) => {
    if (!acik || e.target.closest('.dz-cubuk')) return;
    e.preventDefault(); e.stopPropagation();
    if (e.target.tagName === 'IMG') { hedefImg = e.target; dosya.value = ''; dosya.click(); }
  }, true);
  document.addEventListener('keydown', (e) => { if (acik && e.key === 'Enter' && !e.target.closest('.dz-cubuk')) e.preventDefault(); }, true);
  document.addEventListener('input', (e) => { const p = e.target.closest && e.target.closest('[data-dz]'); if (p) p.classList.add('dz-degisti'); }, true);
  dosya.addEventListener('change', async () => {
    const f = dosya.files[0]; if (!f || !hedefImg) return;
    const yol = new URL(hedefImg.getAttribute('src'), location.href).pathname;
    const y = await fetch('/_gorsel?yol=' + encodeURIComponent(yol), { method: 'POST', body: f }).then((r) => r.json()).catch((e) => ({ hata: String(e) }));
    if (y.hata) { bilgi('Görsel değişmedi: ' + y.hata); return; }
    document.querySelectorAll('img').forEach((i) => { if (new URL(i.src).pathname === yol) i.src = yol + '?t=' + Date.now(); });
    bilgi('Görsel değişti: ' + yol.slice(1) + '\nEskisi yedek klasörüne alındı.', 4000);
  });
  addEventListener('beforeunload', (e) => { if (acik && degisenler().length && !document.querySelector('.dz-bilgi')) { e.preventDefault(); e.returnValue = ''; } });
})();
