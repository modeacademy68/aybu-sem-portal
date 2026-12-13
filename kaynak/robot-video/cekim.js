const p = require('D:/Cloude/3_Hikaye_Podcast/Hikaye/video-araclar/node_modules/puppeteer-core');
const path = require('path');
const FF = 'C:/Users/peyk/AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.1-full_build/bin/ffmpeg.exe';
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await p.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 90000, args: ['--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
  const s = await b.newPage();
  await s.setViewport({ width: 1280, height: 720 });
  for (const n of [1, 2]) {
    await s.goto('about:blank');
    const r = await s.screencast({ path: `kart${n}.webm`, ffmpegPath: FF });
    await s.goto('file:///' + path.join(__dirname, 'kart.html').replace(/\\/g, '/') + '?n=' + n);
    await bekle(n === 1 ? 4200 : 3600); await r.stop();
  }
  s.on('pageerror', (e) => console.log('HATA', e.message));
  await s.goto('http://localhost:3430/robot/#/yarismalar', { waitUntil: 'networkidle2' });
  const tik = (ad) => s.evaluate((ad) => { const e = [...document.querySelectorAll('button, a')].filter((x) => x.offsetParent).find((x) => (x.textContent || '').trim().includes(ad)); if (e) { e.click(); return 'ok ' + ad; } return 'YOK ' + ad; }, ad);
  const yazi = (no, t) => s.evaluate((no, t) => { let e = document.getElementById('altyazi'); if (!e) { e = document.createElement('div'); e.id = 'altyazi'; e.style.cssText = 'position:fixed;left:50%;bottom:34px;transform:translateX(-50%);z-index:99999;display:flex;align-items:center;gap:12px;background:#06283a;color:#fff;font:700 24px Figtree,sans-serif;padding:12px 24px 12px 12px;border-radius:999px;box-shadow:0 12px 34px rgba(3,24,32,.45);white-space:nowrap'; document.body.appendChild(e); } e.innerHTML = `<b style="display:grid;place-items:center;width:38px;height:38px;border-radius:50%;background:#22b8c9;color:#06283a;font-size:20px">${no}</b>${t}`; }, no, t);
  await bekle(1200); console.log(await tik('Antrenman pistinde dene')); await bekle(3500); await tik('Anladım'); await bekle(400);
  console.log(await tik('Devre & Montaj')); await bekle(2500);
  const r = await s.screencast({ path: 'uygulama.webm', ffmpegPath: FF });
  await yazi(1, 'Arabanı parça parça kur ve kablola'); await bekle(2300);
  console.log(await tik('Patlatılmış görünüm')); await bekle(3200);
  console.log(await tik('Pist (3D)')); await bekle(300); console.log(await tik('Kodu göster')); await yazi(2, 'Bloklarla kodla, kod kendiliğinden yazılır'); await bekle(5200);
  await yazi(3, 'Antrenman pistinde dene'); console.log(await tik('BAŞLAT')); await bekle(4500);
  console.log(await tik('Takip')); await bekle(4500); console.log(await tik('İzometrik')); await bekle(3500);
  await r.stop(); await b.close();
})();
