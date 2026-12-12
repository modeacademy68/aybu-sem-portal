// AYBÜ Sürekli Eğitim Merkezi portalı ayarları — metinler ve grup dağılımı buradan değişir.
// Kurs grupları egitim-veri.js içindeki kursGruplari listesinden gelir (atölye panelindeki sıralı gruplar).
window.PORTAL = {
  kurum: 'Ankara Yıldırım Beyazıt Üniversitesi',
  merkez: 'Sürekli Eğitim Merkezi',
  kisa: 'AYBÜ SEM',
  logo: 'img/aybu-logo.png',

  akademiler: {
    cocuk: {
      ad: 'Çocuk Üniversitesi',
      sayfa: 'cocuk-universitesi.html',
      yas: [10, 15],                       // gösterilecek yaş aralığı
      kitle: '10–15 yaş',
      slogan: 'Merak eden çocuk, üreten gence dönüşür.',
      ozet: 'Blok kodlamadan yapay zekâya, 3B modellemeden robotiğe: çocuklar üniversite çatısı altında sıralı kurslarla ilerler.',
      gorsel: 'img/ussu/alan-teknofest-ortaokul.webp',
      gorselAlt: 'Atölyede robot arabasının devresini kuran öğrenci ve yanında eğitmeni',
      // Bu akademide yer alan kurs grupları (panel sırasıyla)
      gruplar: ['drone', '3b', 'arduino', 'pictoblox', 'blender', 'temel-yz'],
    },
    bilisim: {
      ad: 'Bilişim Akademisi',
      sayfa: 'bilisim-akademisi.html',
      yas: [12, null],                     // üst sınır yok
      kitle: 'Lise, üniversite ve yetişkin',
      slogan: 'Kod yaz, tasarla, yayınla.',
      ozet: 'Python, C ailesi, web, oyun geliştirme, animasyon ve yapay zekâ ajanları: temelden ileri düzeye sıralı kurs grupları.',
      gorsel: 'img/lise-takim.webp',
      gorselAlt: 'Atölyede insansız hava aracı üzerinde çalışan üç öğrenci',
      gruplar: ['drone', 'python', 'web', 'c-ailesi', 'oyun', 'claude-oyun', 'yz-unity', 'animasyon', 'n8n', 'roket', 'elektrikli-araba'],
    },
  },
};
