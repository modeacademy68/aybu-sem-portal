// AYBÜ SEM portalı için küçük statik sunucu (video için Range desteği var).
// Yerelde açılan sayfalara "Elle düzelt" modu eklenir: yazılar tıklanıp değiştirilir, görseller dosya seçilerek yenilenir.
// Değişiklikler kaynak dosyalara yazılır; önceki hâlleri yedek/ klasörüne alınır. Bu mod site/ içine girmez, yayına çıkmaz.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const KOK = path.join(__dirname, 'site');
const PORT = Number(process.env.PORT) || 3430;
const TUR = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp4': 'video/mp4' };
const URETILEN = ['cocuk-universitesi.html', 'bilisim-akademisi.html'];   // yap.js üretir
const VERI = ['site/ayar.js', 'site/egitim-veri.js', 'site/portal.js', 'site/egitimler.js'];

const yerel = (req) => /^(::1|127\.0\.0\.1|::ffff:127\.0\.0\.1)$/.test(req.socket.remoteAddress || '');
const govde = (req, sinir) => new Promise((coz, red) => {
  const p = []; let n = 0;
  req.on('data', (c) => { n += c.length; if (n > sinir) { red(new Error('Dosya çok büyük')); req.destroy(); } else p.push(c); });
  req.on('end', () => coz(Buffer.concat(p))); req.on('error', red);
});
const json = (res, kod, veri) => { res.writeHead(kod, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(veri)); };
let yedekKlasor = null;
function yedekle(goreli) {
  if (!yedekKlasor) yedekKlasor = path.join(__dirname, 'yedek', new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19));
  const hedef = path.join(yedekKlasor, goreli);
  if (fs.existsSync(hedef)) return;
  fs.mkdirSync(path.dirname(hedef), { recursive: true });
  fs.copyFileSync(path.join(__dirname, goreli), hedef);
}
const htmlKac = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const jsKac = (s) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '\\"').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');

function yaziKaydet(sayfa, degisiklikler) {
  const ad = path.basename(sayfa === '/' ? '/index.html' : sayfa);
  const uretilen = URETILEN.includes(ad);
  const adaylar = (uretilen ? ['yap.js'] : ['site/' + ad]).concat(VERI);
  const sonuc = degisiklikler.map(({ eski, yeni }) => {
    if (!eski || eski.length < 2) return { eski, dosya: null };
    for (const goreli of adaylar) {
      const tam = path.join(__dirname, goreli);
      if (!fs.existsSync(tam)) continue;
      const kaynak = fs.readFileSync(tam, 'utf8');
      const js = goreli.endsWith('.js');
      // Aynı yazı kaynakta düz, HTML kaçışlı ya da JS kaçışlı durabilir
      const bicimler = js ? [[eski, jsKac(yeni)], [jsKac(eski), jsKac(yeni)], [htmlKac(eski), jsKac(htmlKac(yeni))]] : [[eski, htmlKac(yeni)], [htmlKac(eski), htmlKac(yeni)]];
      // Veri dosyalarında kısa ya da sayısal yazılar aranmaz: başka bir değeri bozabilir
      if (js && (eski.length < 6 || /^[\d.,\s]+$/.test(eski))) continue;
      for (const [ara, koy] of bicimler) {
        const adet = kaynak.split(ara).length - 1;
        if (!adet) continue;
        yedekle(goreli);
        fs.writeFileSync(tam, kaynak.split(ara).join(koy));
        return { eski, dosya: goreli, adet };
      }
    }
    return { eski, dosya: null };
  });
  // Akademi sayfaları şablondan yeniden üretilir
  try { execFileSync(process.execPath, [path.join(__dirname, 'yap.js')], { cwd: __dirname }); } catch (e) { return { sonuc, hata: 'yap.js çalışmadı: ' + e.message }; }
  return { sonuc };
}

http.createServer(async (req, res) => {
  const adres = new URL(req.url, 'http://x');
  let yol = decodeURIComponent(adres.pathname);

  if (yol === '/_duzelt.js') { res.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' }); return fs.createReadStream(path.join(__dirname, 'duzelt', 'duzelt.js')).pipe(res); }
  if (req.method === 'POST') {
    if (!yerel(req)) return json(res, 403, { hata: 'Yalnız bu bilgisayardan' });
    try {
      if (yol === '/_kaydet') {
        const v = JSON.parse((await govde(req, 2e6)).toString('utf8'));
        return json(res, 200, yaziKaydet(String(v.sayfa || '/'), Array.isArray(v.degisiklikler) ? v.degisiklikler : []));
      }
      if (yol === '/_gorsel') {
        const istenen = path.join(KOK, decodeURIComponent(adres.searchParams.get('yol') || ''));
        if (!istenen.startsWith(path.join(KOK, 'img') + path.sep) || !fs.existsSync(istenen)) return json(res, 400, { hata: 'Yalnız site/img içindeki mevcut görseller değişir' });
        const veri = await govde(req, 15e6);
        if (!veri.length) return json(res, 400, { hata: 'Boş dosya' });
        yedekle(path.relative(__dirname, istenen));
        fs.writeFileSync(istenen, veri);
        return json(res, 200, { tamam: true });
      }
    } catch (e) { return json(res, 500, { hata: e.message }); }
    return json(res, 404, { hata: 'Bilinmeyen işlem' });
  }

  if (yol.endsWith('/')) yol += 'index.html';
  const dosya = path.join(KOK, yol);
  if (!dosya.startsWith(KOK)) { res.writeHead(403); return res.end(); }
  fs.stat(dosya, (hata, st) => {
    if (hata || !st.isFile()) { res.writeHead(404); return res.end('Bulunamadı'); }
    const uz = path.extname(dosya);
    const tur = TUR[uz] || 'application/octet-stream';
    if (uz === '.html' && !yol.startsWith('/robot/')) {   // yerelde düzeltme betiği eklenir; dosyanın kendisi değişmez
      const html = fs.readFileSync(dosya, 'utf8').replace('</body>', '<script src="/_duzelt.js"></script>\n</body>');
      res.writeHead(200, { 'Content-Type': tur, 'Cache-Control': 'no-store' });
      return res.end(html);
    }
    const aralik = req.headers.range;
    if (aralik) {
      const [a, b] = aralik.replace('bytes=', '').split('-');
      const bas = Number(a), son = b ? Number(b) : st.size - 1;
      res.writeHead(206, { 'Content-Type': tur, 'Content-Range': `bytes ${bas}-${son}/${st.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': son - bas + 1 });
      return fs.createReadStream(dosya, { start: bas, end: son }).pipe(res);
    }
    res.writeHead(200, { 'Content-Type': tur, 'Content-Length': st.size, 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-cache' });
    fs.createReadStream(dosya).pipe(res);
  });
}).listen(PORT, () => console.log('AYBÜ SEM portalı: http://localhost:' + PORT));
