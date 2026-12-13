// İki akademi sayfasını (cocuk-universitesi.html, bilisim-akademisi.html) tek şablondan üretir.
// Çalıştırma: node yap.js
const fs = require('fs');
const path = require('path');
const SITE = path.join(__dirname, 'site');
const V = '1';

const SAYFALAR = [
  {
    anahtar: 'cocuk', dosya: 'cocuk-universitesi.html', sinif: 'a-cocuk',
    ad: 'Çocuk Üniversitesi', kitle: '10–15 yaş',
    baslik: 'Merak eden çocuk,<br><em>üreten gence</em> dönüşür.',
    alt: 'Blok kodlamadan yapay zekâya, 3B modellemeden robotiğe: çocuklar üniversite çatısı altında, sıralı kurslarla ve kendi hızında ilerler.',
    gorsel: 'img/ussu/alan-teknofest-ortaokul.webp', gorselAlt: 'Atölyede robot arabasının devresini kuran öğrenci ve yanında eğitmeni',
    diger: ['bilisim-akademisi.html', 'Bilişim Akademisi', 'Lise ve üzeri için'],
    grupBaslik: 'Altı grup,<br>ilk adımdan projeye.',
    grupGiris: 'Bir grup seçin; kursların hangi sırayla alınacağını görün. Bir kursa tıklayınca bölümleri ve ders listesi açılır.',
    ucEtiket: 'Aileler için',
    ucBaslik: 'Çocuğunuz ne öğrenir,<br>siz ne görürsünüz?',
    uc: [
      ['Öğrenme biçimi', ['Kısa video, hemen ardından uygulama', 'Her bölüm sonunda küçük bir proje', 'Kurslar sırayla açılır; atlama olmaz']],
      ['Güvenli ortam', ['Reklam yok, yabancıyla mesajlaşma yok', 'Ödevler eğitmen ölçütleriyle değerlendirilir', 'Robotik devreleri önce sanal ortamda kurulur']],
      ['Veli ekranı', ['Derse giriş ve çıkış bilgisi', 'Tamamlanan dersler ve ödev puanları', 'Kazanılan sertifikalar']],
    ],
    kapanis: 'İlk kursunu seç,<br>gerisi sırayla gelir.',
  },
  {
    anahtar: 'bilisim', dosya: 'bilisim-akademisi.html', sinif: 'a-bilisim',
    ad: 'Bilişim Akademisi', kitle: 'Lise · üniversite · yetişkin',
    baslik: 'Kod yaz, tasarla,<br><em>yayınla.</em>',
    alt: 'Python, C ailesi, web, oyun geliştirme, animasyon ve yapay zekâ ajanları. Temelden ileri düzeye sıralı kurs grupları; her kurs sonunda üniversite onaylı sertifika.',
    gorsel: 'img/lise-takim.webp', gorselAlt: 'Atölyede insansız hava aracı üzerinde çalışan üç öğrenci',
    diger: ['cocuk-universitesi.html', 'Çocuk Üniversitesi', '10–15 yaş için'],
    grupBaslik: 'On bir grup,<br>temelden uzmanlığa.',
    grupGiris: 'Bir grup seçin; kursların hangi sırayla alınacağını görün. Bir kursa tıklayınca önkoşulları, bölümleri ve ders listesi açılır.',
    ucEtiket: 'Katılımcılar için',
    ucBaslik: 'Kimler katılır,<br>sonunda ne kalır?',
    uc: [
      ['Lise öğrencisi', ['TEKNOFEST ve TÜBİTAK projeleri için teknik temel', 'Roket ve elektrikli araç takımlarına hazırlık grupları', 'Üniversite ve meslek seçiminde portfolyo']],
      ['Üniversite öğrencisi', ['Bölüm derslerini destekleyen uygulamalı kurslar', 'Python, C++, web ve makine öğrenmesi', 'Özgeçmişe eklenecek üniversite onaylı sertifika']],
      ['Çalışan ve yetişkin', ['Kendi hızında, istenen gün ve saatte', 'n8n ile otomasyon ve yapay zekâ ajanları', 'Kodsuz araçlarla hızlı başlangıç grupları']],
    ],
    kapanis: 'Bir grup seç,<br>ilk kurstan başla.',
  },
];

const KOK = 'https://modeacademy68.github.io/aybu-sem-portal/';
const og = (s) => `<meta property="og:type" content="website">
<meta property="og:locale" content="tr_TR">
<meta property="og:site_name" content="AYBÜ Sürekli Eğitim Merkezi">
<meta property="og:title" content="${s.ad} · AYBÜ Sürekli Eğitim Merkezi">
<meta property="og:description" content="AYBÜ Sürekli Eğitim Merkezi ${s.ad}: sıralı kurs grupları ve üniversite onaylı sertifika.">
<meta property="og:url" content="${KOK}${s.dosya}">
<meta property="og:image" content="${KOK}img/paylasim.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
`;
const sayfa = (s) => `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${s.ad} · AYBÜ Sürekli Eğitim Merkezi · Öneri taslağı</title>
<meta name="description" content="AYBÜ Sürekli Eğitim Merkezi ${s.ad}: sıralı kurs grupları ve üniversite onaylı sertifika.">
${og(s)}<meta name="theme-color" content="#06283a">
<meta name="robots" content="noindex">
<link rel="icon" href="img/aybu-logo.png" type="image/png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800&family=Figtree:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="stil.css?v=${V}">
<link rel="stylesheet" href="aybu.css?v=11">
</head>
<body class="${s.sinif}" data-akademi="${s.anahtar}">

<div class="taslak-serit">AYBÜ Sürekli Eğitim Merkezine sunulmak üzere hazırlanmış öneri taslağıdır.</div>

<header class="ust">
  <a class="amblem" href="index.html" aria-label="AYBÜ Sürekli Eğitim Merkezi ana sayfa">
    <span class="amblem-logo"><img src="img/aybu-logo.png" alt="Ankara Yıldırım Beyazıt Üniversitesi logosu" width="99" height="99"></span>
    <span class="amblem-yazi"><b>${s.ad}</b><small>AYBÜ Sürekli Eğitim Merkezi</small></span>
  </a>
  <nav class="menu" aria-label="Sayfalar">
    <a href="cocuk-universitesi.html"${s.anahtar === 'cocuk' ? ' aria-current="page"' : ''}>Çocuk Üniversitesi</a>
    <a href="bilisim-akademisi.html"${s.anahtar === 'bilisim' ? ' aria-current="page"' : ''}>Bilişim Akademisi</a>
    <a href="egitimler.html">Tüm kurslar</a>
    <a href="robot/">Robot Atölyesi</a>
    <a href="index.html#veliler">Veliler</a>
    <a href="index.html#sertifika">Sertifika</a>
    <a href="index.html#sss">Sorular</a>
  </nav>
  <a class="dugme dugme-kucuk" href="basvuru.html?akademi=${s.anahtar}">Başvur</a>
</header>

<main>
<section class="ak">
  <div class="kap ak-izgara">
    <div>
      <p class="ust-etiket">${s.ad} · ${s.kitle}</p>
      <h1>${s.baslik}</h1>
      <p class="ak-alt">${s.alt}</p>
      <div class="acilis-dugmeler">
        <a class="dugme" href="#gruplar">Kurs gruplarını gör</a>
        <a class="bag bag-acik" href="basvuru.html?akademi=${s.anahtar}">Başvur</a>
      </div>
      <ul class="sayilar">
        <li><b data-say="${s.anahtar}.grup">–</b><span>kurs grubu</span></li>
        <li><b data-say="${s.anahtar}.kurs">–</b><span>kurs</span></li>
        <li><b data-say="${s.anahtar}.ders">–</b><span>ders</span></li>
      </ul>
      <p class="ak-diger">${s.diger[2]}: <a href="${s.diger[0]}">${s.diger[1]} →</a></p>
    </div>
    <figure class="ak-gorsel"><img src="${s.gorsel}" alt="${s.gorselAlt}"></figure>
  </div>
</section>

<section id="gruplar" class="egitimler">
  <div class="kap">
    <div class="bolum-ust">
      <div>
        <p class="ust-etiket koyu">Kurs grupları</p>
        <h2 class="bolum-baslik">${s.grupBaslik}</h2>
      </div>
      <p class="bolum-giris">${s.grupGiris}</p>
    </div>
    <div class="alan-sekme" role="tablist" aria-label="Kurs grupları" id="alanSekme"></div>
    <div class="yol-panel" id="yolPanel" role="tabpanel" aria-live="polite"></div>
  </div>
</section>

<section class="uc">
  <div class="kap">
    <p class="ust-etiket koyu">${s.ucEtiket}</p>
    <h2 class="bolum-baslik">${s.ucBaslik}</h2>
    <div class="belediye-izgara">
${s.uc.map(([b, m], i) => `      <article${i === 2 ? ' class="belediye-koyu"' : ''}>
        <span class="belediye-no">${i + 1}</span>
        <h3>${b}</h3>
        <ul>${m.map((x) => `<li>${x}</li>`).join('')}</ul>
      </article>`).join('\n')}
    </div>
  </div>
</section>

<section class="kapanis">
  <img class="kapanis-zemin" src="img/aybu/robot-atolye.webp" alt="" aria-hidden="true" loading="lazy">
  <div class="kap">
    <h2>${s.kapanis}</h2>
    <a class="dugme" href="basvuru.html?akademi=${s.anahtar}">Başvur</a>
  </div>
</section>
</main>

<footer class="alt alt2">
  <div class="kap alt-izgara">
    <div class="alt-kimlik">
      <img class="alt-logo" src="img/aybu-logo.png" alt="Ankara Yıldırım Beyazıt Üniversitesi logosu" width="99" height="99" loading="lazy">
      <p><b>Sürekli Eğitim Merkezi · ${s.ad}</b><span>Ankara Yıldırım Beyazıt Üniversitesi</span></p>
    </div>
    <nav aria-label="Akademiler">
      <b>Akademiler</b>
      <a href="cocuk-universitesi.html">Çocuk Üniversitesi</a>
      <a href="bilisim-akademisi.html">Bilişim Akademisi</a>
      <a href="egitimler.html">Tüm kurslar</a>
    </nav>
    <nav aria-label="Portal">
      <b>Portal</b>
      <a href="robot/">Robot Atölyesi</a>
      <a href="index.html#veliler">Veliler için</a>
      <a href="index.html#sertifika">Sertifika</a>
      <a href="index.html#sss">Sık sorulan sorular</a>
    </nav>
    <div class="alt-basvur">
      <b>Başvuru</b>
      <p>İki akademi için tek form. 18 yaşından küçükler için formu veli doldurur.</p>
      <a class="dugme dugme-kucuk" href="basvuru.html">Başvur</a>
    </div>
  </div>
  <div class="kap alt-son">
    <p class="not">Öneri taslağıdır; önizleme amaçlıdır, resmî bir AYBÜ sayfası değildir. Yaş aralıkları, ücret ve takvim Merkez ile birlikte kesinleştirilecektir. Fotoğraflar yapay zekâ ile üretilmiş temsilî görsellerdir.</p>
    <a class="alt-mode" href="https://modeacademy.tr" target="_blank" rel="noopener"><span>Eğitim içerikleri</span><img src="img/mode-academy-logo.webp" alt="Mode Academy" loading="lazy"></a>
  </div>
</footer>

<script src="ayar.js?v=${V}"></script>
<script src="egitim-veri.js?v=11"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/gsap/3.12.5/gsap.min.js"></script>
<script src="portal.js?v=7"></script>
<script src="paylas.js?v=1"></script>
<script src="menu.js?v=4${V}"></script>
</body>
</html>
`;

SAYFALAR.forEach((s) => { fs.writeFileSync(path.join(SITE, s.dosya), sayfa(s)); console.log('yazıldı:', s.dosya); });
