# AYBÜ Sürekli Eğitim Merkezi · Çocuk Üniversitesi ve Bilişim Akademisi (öneri taslağı)

Ankara Yıldırım Beyazıt Üniversitesi Sürekli Eğitim Merkezine sunulmak üzere hazırlanmış portal önerisi.
Üniversitenin onayı olmadan yayınlanmaz; sayfalar arama motorlarına kapalıdır (noindex).

## Çalıştırma

```
node sunucu.js
```

http://localhost:3430 adresinde açılır. Ek paket gerekmez.

## Yapı

- `site/` — statik site (HTML, CSS, JS, görseller)
  - `index.html` ana sayfa, `egitimler.html` tüm kurslar, `basvuru.html` örnek başvuru formu
  - `cocuk-universitesi.html`, `bilisim-akademisi.html` — `yap.js` ile üretilir, elle düzenlenmez
  - `ayar.js` — akademiler, yaş aralıkları, hangi kurs grubu hangi akademide
  - `egitim-veri.js` — kurslar ve sıralı kurs grupları; `kurs-icerik.js` — ders listeleri
  - `portal.js` — grup kartları, sekmeler, sıralı kurs yolu
- `yap.js` — iki akademi sayfasını tek şablondan üretir: `node yap.js`
- `kaynak/` — kapak görsellerinin düzenlenebilir kaynakları

## Notlar

- Fotoğraflar yapay zekâ ile üretilmiş temsilî görsellerdir.
- Başvuru formu örnektir, bilgi göndermez.
- Ücret, takvim ve sertifika ifadeleri Merkez ile birlikte kesinleştirilecektir.
