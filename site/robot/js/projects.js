/* RoboRace Academy — laboratuvar projeleri: başlangıç devresi, başlangıç blokları, görevler. */
(function () {
  const RR = (window.RR = window.RR || {});
  const HW = RR.HW;

  // blok zinciri yardımcıları
  const chain = (...bs) => { for (let i = bs.length - 2; i >= 0; i--) bs[i].next = { block: bs[i + 1] }; return bs[0]; };
  const dw = (pin, v) => ({ type: 'lab_dwrite', fields: { PIN: pin, V: v ? 'HIGH' : 'LOW' } });
  const wait = (ms) => ({ type: 'rr_delay', fields: { MS: ms } });
  const txt = (t) => ({ block: { type: 'rr_text', fields: { T: t } } });
  const print = (t) => ({ type: 'rr_print', inputs: { V: txt(t) } });
  const prog = (setup, loop) => ({ blocks: { languageVersion: 0, blocks: [
    { type: 'rr_setup', x: 20, y: 16, inputs: setup ? { DO: { block: setup } } : {} },
    { type: 'rr_loop', x: 20, y: 140, deletable: false, inputs: loop ? { DO: { block: loop } } : {} },
  ] } });

  RR.PROJECTS = {
    led: {
      id: 'led', icon: '💡', title: 'Arduino LED Atölyesi', level: 'Başlangıç', color: '#ef4444', art: 'led',
      desc: 'İlk devren: LED yak-söndür (Blink), PWM ile parlaklık (Fade) ve RGB LED ile renk karıştır.',
      blocks: () => prog(print('LED atolyesi basladi'), chain(dw(13, 1), wait(500), dw(13, 0), wait(500))),
      missions: [
        { t: 'Blink: kırmızı LED (led1) en az 3 kez yanıp sönsün', check: (L, m) => { const v = L.level(L.pin('led1', '+')) > 0; if (v !== m.last) { m.n = (m.n || 0) + 1; m.last = v; } return m.n >= 6; } },
        { t: 'Fade: yeşil LED (led2) PWM ile en az 8 farklı parlaklık alsın', check: (L, m) => { const v = L.level(L.pin('led2', '+')); m.s = m.s || new Set(); if (v > 0 && v < 255) m.s.add(Math.round(v)); return m.s.size >= 8; } },
        { t: 'RGB LED en az 3 farklı renk göstersin', check: (L, m) => { const k = ['R', 'G', 'B'].map((c) => Math.round(L.level(L.pin('rgb', c)) / 64)).join(); m.s = m.s || new Set(); if (k !== '0,0,0') m.s.add(k); return m.s.size >= 3; } },
      ],
      tips: ['analogWrite yalnızca ~ işaretli pinlerde (3,5,6,9,10,11) parlaklık ayarlar.', 'Parça Ekle → LED ile yeni LED\'ler ekleyip farklı pinlere bağla.', '"i = 0 → 255" döngüsü + PWM yaz bloğu ile Fade yapabilirsin.'],
    },
    traffic: {
      id: 'traffic', icon: '🚦', title: 'Trafik Lambası', level: 'Başlangıç+', color: '#facc15', art: 'traffic',
      desc: 'Araç ve yaya lambalarını programla. Yaya butonu, buzzer uyarısı ve 7 segment geri sayımı ekle.',
      blocks: () => prog(chain(print('Trafik lambasi'), dw(12, 1)), chain(dw(10, 1), wait(3000), dw(10, 0), dw(8, 1), wait(3000), dw(8, 0), dw(9, 1), wait(1000), dw(9, 0))),
      missions: [
        { t: 'Araç lambası Kırmızı → Yeşil → Sarı sırasıyla yansın', check: (L, m) => { const s = ['R', 'Y', 'G'].filter((k) => L.level(L.pin('lamba', k)) > 0).join(''); if (s && s !== m.last) { m.seq = ((m.seq || '') + s + ',').slice(-30); m.last = s; } return /R,G,Y,/.test(m.seq || ''); } },
        { t: 'Yaya butonuna basınca 8 sn içinde yaya yeşili yansın', check: (L, m) => { if (L.env('btn')) m.at = L.time(); return m.at != null && L.time() - m.at < 8 && L.level(L.pin('yaya', 'G')) > 0; } },
        { t: 'Yaya yeşilken buzzer ötsün (tone)', check: (L) => L.level(L.pin('yaya', 'G')) > 0 && L.tone(L.pin('buz', '+')) },
        { t: '7 segmentte en az 3 farklı rakam göster (a–g pinlerini bağla)', check: (L, m) => { const k = 'abcdefg'.split('').map((c) => (L.level(L.pin('seg', c)) > 0 ? 1 : 0)).join(''); m.s = m.s || new Set(); if (k !== '0000000') m.s.add(k); return m.s.size >= 3; } },
      ],
      tips: ['Butonun bir bacağı D2\'ye, diğeri 5V\'ye bağlı: basınca digitalRead(2) = 1.', 'Buton beklerken delay kullanırsan basışı kaçırabilirsin — millis() ile dene!', 'tone(7, 1000, 100) kısa bir bip sesi çıkarır.'],
    },
    sensor: {
      id: 'sensor', icon: '🌡', title: 'Sensör Laboratuvarı', level: 'Orta', color: '#22d3ee', art: 'ldr',
      desc: 'LDR ile otomatik far, potansiyometre ile parlaklık, DHT11 ile sıcaklık — hepsini LCD ekrana yaz.',
      blocks: () => prog(print('Sensor lab'), chain(
        { type: 'lab_lcd', fields: { R: '0', C: 0 }, inputs: { V: txt('Isik: ') } },
        { type: 'lab_lcd', fields: { R: '0', C: 6 }, inputs: { V: { block: { type: 'lab_aread', fields: { PIN: 'A0' } } } } },
        { type: 'lab_lcd', fields: { R: '0', C: 10 }, inputs: { V: txt('    ') } },
        { type: 'rr_ifelse', inputs: { COND: { block: { type: 'rr_compare', fields: { OP: '<' }, inputs: { A: { block: { type: 'lab_aread', fields: { PIN: 'A0' } } }, B: { block: { type: 'rr_number', fields: { N: 300 } } } } } }, DO: { block: dw(9, 1) }, ELSE: { block: dw(9, 0) } } },
        wait(200),
      )),
      missions: [
        { t: 'LDR (A0) değerini LCD ekranda göster', check: (L) => { const n = (L.lcd().match(/\d+/g) || []).map(Number); return n.some((v) => Math.abs(v - L.env('ldr')) < 40); } },
        { t: 'Karanlıkta far yansın, aydınlıkta sönsün (LDR sürgüsünü oynat)', check: (L, m) => { const e = L.env('ldr'), f = L.level(L.pin('far', '+')) > 0; if (e < 300 && f) m.d = true; if (e > 600 && !f) m.l = true; return m.d && m.l; } },
        { t: 'Potansiyometre (A1) ile far parlaklığını ayarla (PWM)', check: (L, m) => { const v = L.level(L.pin('far', '+')); m.s = m.s || new Set(); if (v > 0 && v < 255) m.s.add(Math.round(v / 8)); return m.s.size >= 5; } },
        { t: 'Sıcaklığı (DHT11, D4) LCD\'ye yaz', check: (L) => (L.lcd().match(/-?\d+/g) || []).map(Number).includes(Math.round(L.env('dht'))) },
      ],
      tips: ['LCD 16 karakter genişliğinde: kısalan sayının arkasını boşlukla temizle.', 'map(analogRead(A1), 0, 1023, 0, 255) ile potu PWM\'e çevir.', 'DHT dht(4, DHT11); setup\'ta dht.begin(); sonra dht.readTemperature().'],
    },
    robot: {
      id: 'robot', icon: '🤖', title: 'Robotik Geliştirme (Serbest Atölye)', level: 'Serbest', color: '#a855f7', art: 'servo',
      desc: 'Boş bir kart ve breadboard ile başla. Kütüphaneden istediğin parçayı ekle, kendi robotunu tasarla ve programla.',
      blocks: () => prog(print('Serbest atolye'), null),
      missions: [
        { t: 'Devreye en az 3 parça ekle', check: (L) => L.hw().parts.length >= 5 },
        { t: 'Bir çıkış çalıştır (LED, buzzer, servo, motor …)', check: (L) => Object.entries(L.profile().parts).some(([id, s]) => s.ok && Object.values(s.pins).some((p) => p != null && (L.level(p) > 0 || L.tone(p)))) || Object.keys(L.servos()).length > 0 },
        { t: 'Devre kontrolünde hata kalmasın', check: (L) => L.profile().errs === 0 && L.hw().parts.length >= 3 },
      ],
      tips: ['Kütüphanede ✔ işaretli parçalar simüle edilir; ◌ olanlar şimdilik görsel.', 'Servo: Servo s; s.attach(9); s.write(90);', 'Kartı değiştirmek için mevcut kartı sil, Nano / Mega / ESP32 ekle.'],
    },
  };

  RR.projectHw = (id) => HW.PROJECT_HW[id]();
})();
