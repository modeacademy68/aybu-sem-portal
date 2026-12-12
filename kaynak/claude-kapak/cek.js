const p = require('D:/Cloude/3_Hikaye_Podcast/Hikaye/video-araclar/node_modules/puppeteer-core');
const sharp = require('D:/Cloude/3_Hikaye_Podcast/Hikaye/video-araclar/node_modules/sharp');
const path = require('path');
const hedef = process.argv[2], dosya = process.argv[3] || 'kapak.html', adet = +(process.argv[4] || 12), adlar = (process.argv[5] || '').split(',');
(async () => {
  const b = await p.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
  const s = await b.newPage();
  s.on('pageerror', (e) => console.log('HATA', e.message));
  await s.setViewport({ width: 960, height: 540, deviceScaleFactor: 1 });
  const parca = [];
  for (let n = 1; n <= adet; n++) {
    await s.goto('file:///' + path.join(__dirname, dosya).replace(/\\/g, '/') + '?n=' + n);
    const png = await s.screenshot({ type: 'png' });
    if (hedef) await sharp(png).webp({ quality: 86 }).toFile(path.join(hedef, (adlar[n - 1] || 'cl' + n) + '.webp'));
    parca.push({ input: await sharp(png).resize(480, 270).toBuffer(), left: ((n - 1) % 3) * 480, top: Math.floor((n - 1) / 3) * 270 });
  }
  await sharp({ create: { width: 1440, height: 1080, channels: 3, background: '#000' } }).composite(parca).jpeg({ quality: 88 }).toFile(path.join(__dirname, 'pano-' + dosya + '.jpg'));
  await b.close();
})();
