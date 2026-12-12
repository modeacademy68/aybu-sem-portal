// AYBÜ SEM portalı için küçük statik sunucu (video için Range desteği var)
const http = require('http');
const fs = require('fs');
const path = require('path');
const KOK = path.join(__dirname, 'site');
const PORT = Number(process.env.PORT) || 3430;
const TUR = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp4': 'video/mp4' };

http.createServer((req, res) => {
  let yol = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (yol.endsWith('/')) yol += 'index.html';
  const dosya = path.join(KOK, yol);
  if (!dosya.startsWith(KOK)) { res.writeHead(403); return res.end(); }
  fs.stat(dosya, (hata, st) => {
    if (hata || !st.isFile()) { res.writeHead(404); return res.end('Bulunamadı'); }
    const tur = TUR[path.extname(dosya)] || 'application/octet-stream';
    const aralik = req.headers.range;
    if (aralik) {
      const [a, b] = aralik.replace('bytes=', '').split('-');
      const bas = Number(a), son = b ? Number(b) : st.size - 1;
      res.writeHead(206, { 'Content-Type': tur, 'Content-Range': `bytes ${bas}-${son}/${st.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': son - bas + 1 });
      return fs.createReadStream(dosya, { start: bas, end: son }).pipe(res);
    }
    res.writeHead(200, { 'Content-Type': tur, 'Content-Length': st.size, 'Accept-Ranges': 'bytes' });
    fs.createReadStream(dosya).pipe(res);
  });
}).listen(PORT, () => console.log('AYBÜ SEM portalı: http://localhost:' + PORT));
