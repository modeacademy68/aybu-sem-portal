/* RoboRace Academy — parça kataloğu, kablolama (net) analizi ve donanım soyutlama katmanı (HAL).
   Hem yarış arabası hem LED / trafik lambası / sensör laboratuvarları bu motoru kullanır. */
(function () {
  const RR = (window.RR = window.RR || {});
  const HW = (RR.HW = {});

  const T = (names, x0, dx, t) => names.map((n, i) => ({ n, x: x0 + i * dx, y: 0, side: 'top', t: t ? t[i] : 's' }));
  const Bt = (names, x0, dx, h, t) => names.map((n, i) => ({ n, x: x0 + i * dx, y: h, side: 'bottom', t: t ? t[i] : 's' }));
  const Lf = (names, y0, dy, t) => names.map((n, i) => ({ n, x: 0, y: y0 + i * dy, side: 'left', t: t ? t[i] : 's' }));
  const Rt = (names, y0, dy, w, t) => names.map((n, i) => ({ n, x: w, y: y0 + i * dy, side: 'right', t: t ? t[i] : 's' }));
  const tpw = (names) => names.map((n) => (/^(VCC|5V|3V3|VIN)$/.test(n) ? 'v' : /^(GND|-)$/.test(n) ? 'g' : 's'));

  /* ---------- Kartlar (beyin) ---------- */
  function brainDef(o) {
    const pins = [
      ...T(o.top, 26, o.dx, o.top.map(() => 'd')),
      ...Bt(o.pwr, 26, 24, o.h, o.pwr.map((n) => (n === 'GND' ? 'g' : 'pw'))),
      ...Bt(o.bot, o.botX, o.dx, o.h, o.bot.map(() => 'd')),
    ];
    const num = {};
    for (const p of pins) {
      if (/^D\d+$/.test(p.n)) num[p.n] = +p.n.slice(1);
      else if (/^G\d+$/.test(p.n)) num[p.n] = +p.n.slice(1);
      else if (/^A\d+$/.test(p.n)) num[p.n] = o.aBase + +p.n.slice(1);
    }
    return { ...o, brain: true, cat: 'brain', pins, num, sim: true };
  }
  const UNO_TOP = ['D13', 'D12', 'D11', 'D10', 'D9', 'D8', 'D7', 'D6', 'D5', 'D4', 'D3', 'D2'];

  HW.CATEGORIES = [
    ['brain', '🧠 Beyinler ve Güç'],
    ['move', '⚙️ Hareket ve Eyleyiciler'],
    ['sense', '👁️ Sensörler'],
    ['comm', '📡 Haberleşme'],
    ['display', '📟 Ekranlar ve Göstergeler'],
    ['extra', '🛠️ Tasarım ve Ekstra'],
  ];

  HW.CATALOG = {
    uno: brainDef({ name: 'Arduino Uno R3', short: 'Uno R3', color: '#0e6fbf', w: 320, h: 210, top: UNO_TOP, pwr: ['VIN', 'GND', '5V', '3V3'], bot: ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'], botX: 170, dx: 23, aBase: 14, aCount: 6, pwm: [3, 5, 6, 9, 10, 11], sda: 18, scl: 19, vout: ['5V', '3V3'], price: 450, mA: 50, desc: 'Robotun ana beyni — başlangıç için en ideal kart. 6 PWM (~3,5,6,9,10,11).' }),
    uno4: brainDef({ name: 'Arduino Uno R4 WiFi', short: 'Uno R4', color: '#0f8b8d', w: 320, h: 210, top: UNO_TOP, pwr: ['VIN', 'GND', '5V', '3V3'], bot: ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'], botX: 170, dx: 23, aBase: 14, aCount: 6, pwm: [3, 5, 6, 9, 10, 11], sda: 18, scl: 19, vout: ['5V', '3V3'], price: 900, mA: 80, desc: 'Uno ile aynı pin düzeni; daha hızlı işlemci, dahili Wi-Fi ve LED matris.' }),
    nano: brainDef({ name: 'Arduino Nano', short: 'Nano', color: '#1666b0', w: 300, h: 130, top: UNO_TOP, pwr: ['VIN', 'GND', '5V', '3V3'], bot: ['A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7'], botX: 124, dx: 21, aBase: 14, aCount: 8, pwm: [3, 5, 6, 9, 10, 11], sda: 18, scl: 19, vout: ['5V', '3V3'], price: 250, mA: 30, desc: 'Küçük ve kompakt tasarımlar için. Uno ile aynı kodu çalıştırır.' }),
    mega: brainDef({ name: 'Arduino Mega 2560', short: 'Mega', color: '#0e6fbf', w: 430, h: 220, top: [...UNO_TOP, 'D20', 'D21', 'D22', 'D23', 'D24', 'D25', 'D26', 'D27'], pwr: ['VIN', 'GND', '5V', '3V3'], bot: ['A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7'], botX: 150, dx: 19.5, aBase: 54, aCount: 8, pwm: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], sda: 20, scl: 21, vout: ['5V', '3V3'], price: 750, mA: 70, desc: 'Çok sensör ve motor kullanan gelişmiş projeler için: 54 dijital, 16 analog pin.' }),
    esp32: brainDef({ name: 'ESP32 DevKit', short: 'ESP32', color: '#1f2937', w: 330, h: 170, top: ['G23', 'G22', 'G21', 'G19', 'G18', 'G17', 'G16', 'G15', 'G14', 'G13', 'G12', 'G5', 'G4', 'G2'], pwr: ['VIN', 'GND', '3V3'], bot: ['G25', 'G26', 'G27', 'G32', 'G33', 'G34', 'G35'], botX: 120, dx: 20, aBase: 0, aCount: 0, pwm: 'all', sda: 21, scl: 22, vout: ['VIN', '3V3'], analog: [32, 33, 34, 35], price: 300, mA: 120, desc: 'Wi-Fi + Bluetooth\'lu akıllı kart. Pinler GPIO numarasıyla kullanılır (ör. 2, 4, 21).' }),

    breadboard: { cat: 'brain', name: 'Breadboard (Devre Tahtası)', short: 'Breadboard', color: '#e2e8f0', w: 220, h: 80, sim: true, price: 40, mA: 0, desc: 'Lehimsiz bağlantı. Üst kırmızı (+) ve alt mavi (−) raylar kendi içinde bağlıdır.', pins: [...T(['+1', '+2', '+3', '+4', '+5'], 30, 40, Array(5).fill('x')), ...Bt(['-1', '-2', '-3', '-4', '-5'], 30, 40, 80, Array(5).fill('x'))], rails: [['+1', '+2', '+3', '+4', '+5'], ['-1', '-2', '-3', '-4', '-5']] },
    battery: { cat: 'brain', name: '2×18650 Pil Yatağı (7.4V)', short: 'Pil 7.4V', color: '#1e293b', w: 170, h: 70, sim: true, power: 7.4, mAh: 2200, price: 160, mA: 0, desc: 'Arabaya hareket enerjisi sağlar.', pins: T(['+', '-'], 50, 70, ['p', 'n']) },
    battery9v: { cat: 'brain', name: '9V Pil', short: 'Pil 9V', color: '#1f2937', w: 100, h: 90, sim: true, power: 9, mAh: 500, price: 60, mA: 0, desc: 'Küçük projeler için; motorlu araçta kısa sürede biter.', pins: T(['+', '-'], 30, 40, ['p', 'n']) },
    lipo: { cat: 'brain', name: 'LiPo Batarya 2S (7.4V)', short: 'LiPo', color: '#a1a1aa', w: 150, h: 70, sim: true, power: 7.4, mAh: 1500, price: 400, mA: 0, desc: 'Hafif ve yüksek akımlı yarış bataryası.', pins: T(['+', '-'], 45, 60, ['p', 'n']) },
    switch: { cat: 'brain', name: 'Sürgülü Anahtar (On/Off)', short: 'Anahtar', color: '#27272a', w: 90, h: 70, sim: true, price: 5, mA: 0, desc: 'Robotu açıp kapatır: pil (+) hattını keser. Şemada üzerine tıklayarak aç/kapat.', pins: Bt(['COM', 'ON'], 25, 40, 70, ['x', 'x']), control: 'toggle' },

    motor: { cat: 'move', name: 'DC Motor (TT) + Tekerlek', short: 'DC Motor', color: '#ca8a04', w: 90, h: 62, sim: true, price: 45, mA: 250, desc: 'Arabanın ileri-geri gitmesini sağlayan redüktörlü motor.', pins: Lf(['M+', 'M-'], 20, 22, ['m', 'm']) },
    l298n: { cat: 'move', name: 'L298N Motor Sürücü', short: 'L298N', color: '#b91c1c', w: 180, h: 190, sim: true, driver: true, reg5v: true, price: 120, mA: 36, desc: 'Motorların hızını (ENA/ENB PWM) ve yönünü (IN1–IN4) kontrol eder. Dahili 5V çıkışı var.', pins: [...Lf(['ENA', 'IN1', 'IN2', 'IN3', 'IN4', 'ENB'], 30, 22), ...Bt(['12V', 'GND', '5V'], 40, 50, 190, ['x', 'g', 'x']), ...Rt(['OUT1', 'OUT2'], 30, 26, 180, ['o', 'o']), ...Rt(['OUT3', 'OUT4'], 134, 26, 180, ['o', 'o'])] },
    l293d: { cat: 'move', name: 'L293D Motor Sürücü', short: 'L293D', color: '#18181b', w: 160, h: 170, sim: true, driver: true, reg5v: false, price: 35, mA: 30, desc: 'Küçük motorlar için entegre sürücü. Mantık için 5V (VCC) beslemesi ister.', pins: [...Lf(['ENA', 'IN1', 'IN2', 'IN3', 'IN4', 'ENB'], 24, 22), ...Bt(['12V', 'GND', 'VCC'], 30, 50, 170, ['x', 'g', 'v']), ...Rt(['OUT1', 'OUT2'], 26, 24, 160, ['o', 'o']), ...Rt(['OUT3', 'OUT4'], 116, 24, 160, ['o', 'o'])] },
    servo: { cat: 'move', name: 'Servo Motor (SG90)', short: 'Servo', color: '#2563eb', w: 110, h: 70, sim: true, price: 40, mA: 100, desc: '0–180° hassas döner. Mesafe sensörünü çevirmek veya robot kol için.', pins: Bt(['GND', 'VCC', 'SIG'], 25, 30, 70, ['g', 'v', 's']) },
    gripper: { cat: 'move', name: 'Servo Kıskaç Kiti (MG90S + alüminyum pençe)', short: 'Kıskaç', color: '#1e3a8a', w: 130, h: 80, sim: true, price: 180, mA: 180, desc: 'Kargo/nesne tutan robot pençesi. Metal dişli MG90S servo pençeyi açar-kapatır: kiskac(30) tut, kiskac(150) bırak. SIG → bir pin, VCC → 5V, GND → GND.', pins: Bt(['GND', 'VCC', 'SIG'], 30, 35, 80, ['g', 'v', 's']) },
    stepper: { cat: 'move', name: 'Step Motor 28BYJ-48 + ULN2003', short: 'Step Motor', color: '#71717a', w: 130, h: 90, sim: false, price: 70, mA: 240, desc: 'Adım adım hassas tur/mesafe kontrolü. (Simülasyonu yakında — şimdilik görsel parça.)', pins: Bt(['IN1', 'IN2', 'IN3', 'IN4', 'VCC', 'GND'], 15, 20, 90, ['s', 's', 's', 's', 'v', 'g']) },
    buzzer: { cat: 'move', name: 'Buzzer (Aktif/Pasif)', short: 'Buzzer', color: '#18181b', w: 70, h: 80, sim: true, price: 10, mA: 30, desc: 'Engel veya yarış sonu için korna/melodi. tone(pin, frekans) ile çalar.', pins: Bt(['+', '-'], 22, 26, 80, ['s', 'g']) },
    led: { cat: 'move', name: 'LED + 220Ω (Kırmızı/Yeşil/Sarı)', short: 'LED', color: '#3f0d0d', w: 60, h: 80, sim: true, price: 3, mA: 15, desc: 'Far, stop lambası, sinyal. Uzun bacak (+) pine, kısa bacak (−) GND\'ye.', pins: Bt(['+', '-'], 18, 24, 80, ['s', 'g']), props: { color: '#ef4444' }, colors: [['#ef4444', 'Kırmızı'], ['#22c55e', 'Yeşil'], ['#facc15', 'Sarı'], ['#3b82f6', 'Mavi'], ['#f8fafc', 'Beyaz']] },
    rgb: { cat: 'move', name: 'RGB LED (ortak katot)', short: 'RGB LED', color: '#27272a', w: 90, h: 80, sim: true, price: 8, mA: 45, desc: 'Renk değiştirebilen durum ışığı: R, G, B pinlerine PWM ver.', pins: Bt(['R', '-', 'G', 'B'], 15, 20, 80, ['s', 'g', 's', 's']) },
    traffic: { cat: 'move', name: 'Trafik Lambası Modülü', short: 'Trafik Lambası', color: '#18181b', w: 70, h: 130, sim: true, price: 25, mA: 45, desc: 'Kırmızı-sarı-yeşil 3 LED tek modülde (dirençli).', pins: Rt(['R', 'Y', 'G', 'GND'], 22, 28, 70, ['s', 's', 's', 'g']) },

    hcsr04: { cat: 'sense', name: 'Ultrasonik Mesafe (HC-SR04)', short: 'HC-SR04', color: '#1d4ed8', w: 180, h: 70, sim: true, price: 40, mA: 15, desc: 'Robotun "gözleri": önündeki engeli cm olarak ölçer.', pins: Bt(['VCC', 'TRIG', 'ECHO', 'GND'], 34, 37, 70, ['v', 's', 's', 'g']), control: 'distance' },
    ir3: { cat: 'sense', name: 'Kızılötesi Çizgi Sensörü ×3 (TCRT5000)', short: 'IR Çizgi ×3', color: '#111827', w: 150, h: 170, sim: true, price: 70, mA: 60, desc: 'Yerdeki siyah çizgiyi takip eder: siyahta HIGH (1).', pins: Rt(['VCC', 'GND', 'L', 'M', 'R'], 30, 27, 150, ['v', 'g', 's', 's', 's']), control: 'line3' },
    irobs: { cat: 'sense', name: 'IR Engel Algılama Sensörü', short: 'IR Engel', color: '#1d4ed8', w: 110, h: 70, sim: true, price: 20, mA: 20, desc: 'Yakın engel var/yok. Engel görünce çıkış LOW (0) olur.', pins: Bt(['VCC', 'GND', 'OUT'], 25, 30, 70, ['v', 'g', 's']), control: 'toggle' },
    ldr: { cat: 'sense', name: 'LDR Işık Sensörü', short: 'LDR', color: '#1d4ed8', w: 110, h: 70, sim: true, price: 15, mA: 5, desc: 'Karanlık/aydınlık algılar — farları otomatik açmak için. AO: 0 (karanlık) … 1023 (aydınlık).', pins: Bt(['VCC', 'GND', 'AO', 'DO'], 18, 25, 70, ['v', 'g', 's', 's']), control: 'slider', range: [0, 1023, 700, 'ışık'] },
    gps: { cat: 'sense', name: 'GPS Modülü (u-blox NEO-6M + seramik anten)', short: 'GPS', color: '#1d4ed8', w: 150, h: 80, sim: true, price: 260, mA: 45, desc: 'Uydulardan aracın konumunu bulur. hedefMesafe() / hedefYonu() için gerekir. TX → Arduino\'da bir pin (SoftwareSerial, ör. A1), RX → A2, VCC → 5V, GND → GND. Anten gökyüzünü görmeli (üstte dursun).', pins: Bt(['VCC', 'GND', 'TX', 'RX'], 30, 30, 80, ['v', 'g', 's', 's']) },
    compass: { cat: 'sense', name: 'Pusula / Manyetometre (GY-271 QMC5883L)', short: 'Pusula', color: '#1d4ed8', w: 120, h: 80, sim: true, i2c: true, price: 70, mA: 3, desc: 'Aracın baktığı yönü (kuzeye göre açı) ölçer — GPS ile birlikte hedefYonu() için gerekir. I2C: SDA → A4, SCL → A5. Motorlardan uzak (direk üstüne) monte edilir.', pins: Bt(['VCC', 'GND', 'SCL', 'SDA'], 22, 25, 80, ['v', 'g', 's', 's']) },
    ina219: { cat: 'sense', name: 'Akım / Güç Sensörü (INA219)', short: 'INA219', color: '#7c3aed', w: 170, h: 80, sim: true, i2c: true, shunt: true, price: 85, mA: 1, desc: 'Pilin verdiği akımı ve gerilimi ölçer → enerjiOku(). Pil (+) hattına SERİ takılır: anahtar → VIN+, VIN− → motor sürücü 12V. I2C: SDA → A4, SCL → A5.', pins: Bt(['VIN+', 'VIN-', 'VCC', 'GND', 'SCL', 'SDA'], 20, 26, 80, ['x', 'x', 'v', 'g', 's', 's']) },
    mpu6050: { cat: 'sense', name: 'Jiroskop + İvmeölçer (MPU6050)', short: 'MPU6050', color: '#1d4ed8', w: 110, h: 80, sim: false, price: 60, mA: 4, desc: 'Denge, eğim ve savrulmayı ölçer (I2C). (Simülasyonu yakında — görsel parça.)', pins: Bt(['VCC', 'GND', 'SCL', 'SDA'], 18, 25, 80, ['v', 'g', 's', 's']) },
    dht11: { cat: 'sense', name: 'Sıcaklık & Nem (DHT11/22)', short: 'DHT11', color: '#0284c7', w: 80, h: 100, sim: true, price: 30, mA: 3, desc: 'Ortam sıcaklığı ve nemi. DHT dht(pin, DHT11); dht.readTemperature()', pins: Bt(['VCC', 'DATA', 'GND'], 15, 25, 100, ['v', 's', 'g']), control: 'slider', range: [-10, 50, 24, '°C'] },
    soil: { cat: 'sense', name: 'Toprak Nem Sensörü', short: 'Toprak Nem', color: '#a16207', w: 90, h: 100, sim: true, price: 20, mA: 10, desc: 'Tarım robotları için toprağın ıslaklığı. AO: 0 (kuru) … 1023 (ıslak).', pins: Bt(['VCC', 'GND', 'AO'], 20, 25, 100, ['v', 'g', 's']), control: 'slider', range: [0, 1023, 400, 'nem'] },
    sound: { cat: 'sense', name: 'Ses Sensörü (Mikrofon)', short: 'Ses', color: '#1d4ed8', w: 110, h: 70, sim: true, price: 20, mA: 5, desc: 'Alkışla başlatma! AO ses seviyesi, DO eşik üstünde HIGH.', pins: Bt(['VCC', 'GND', 'AO', 'DO'], 18, 25, 70, ['v', 'g', 's', 's']), control: 'slider', range: [0, 1023, 80, 'ses'] },

    hc05: { cat: 'comm', name: 'Bluetooth Modülü (HC-05/06)', short: 'HC-05', color: '#0369a1', w: 110, h: 70, sim: true, price: 90, mA: 40, desc: 'Arabayı telefondan kablosuz sürmek için: kumanda komutlarını (F/B/L/R/S) Seri porta iletir. VCC→5V, GND→GND, TXD→bir dijital pin.', pins: Bt(['VCC', 'GND', 'TXD', 'RXD'], 18, 25, 70, ['v', 'g', 's', 's']) },
    irrx: { cat: 'comm', name: 'IR Alıcı + Kumanda', short: 'IR Alıcı', color: '#27272a', w: 90, h: 80, sim: false, price: 25, mA: 5, desc: 'TV kumandası gibi yönlendirme. (Görsel parça — simülasyonu yakında.)', pins: Bt(['OUT', 'GND', 'VCC'], 20, 25, 80, ['s', 'g', 'v']) },
    rfid: { cat: 'comm', name: 'RFID Kart Okuyucu (RC522)', short: 'RFID', color: '#1d4ed8', w: 160, h: 90, sim: false, price: 55, mA: 26, desc: 'İstasyonlarda kart okutup görev tamamlamak için. (Görsel parça — simülasyonu yakında.)', pins: Bt(['SDA', 'SCK', 'MOSI', 'MISO', 'RST', 'GND', '3V3'], 14, 22, 90, ['s', 's', 's', 's', 's', 'g', 'v']) },

    lcd: { cat: 'display', name: 'LCD 16×2 (I2C)', short: 'LCD 16×2', color: '#15803d', w: 220, h: 90, sim: true, i2c: true, price: 80, mA: 25, desc: 'Hız ve mesafeyi yazılı gösterir. SDA/SCL\'yi kartın I2C pinlerine bağla (Uno: A4/A5).', pins: Lf(['GND', 'VCC', 'SDA', 'SCL'], 15, 20, ['g', 'v', 's', 's']) },
    oled: { cat: 'display', name: 'OLED Ekran 0.96" (I2C)', short: 'OLED', color: '#111827', w: 110, h: 90, sim: false, price: 70, mA: 20, desc: 'Küçük ama gelişmiş grafik ekran. (Görsel parça — simülasyonu yakında.)', pins: T(['GND', 'VCC', 'SCL', 'SDA'], 18, 25, ['g', 'v', 's', 's']) },
    seg7: { cat: 'display', name: '7 Segment Gösterge (ortak katot)', short: '7 Segment', color: '#18181b', w: 100, h: 160, sim: true, price: 10, mA: 70, desc: 'Kronometre / sayaç. a–g segment pinleri, COM → GND.', pins: [...Lf(['a', 'b', 'c', 'd', 'e', 'f', 'g'], 18, 20), ...Rt(['COM'], 80, 0, 100, ['g'])] },

    pot: { cat: 'extra', name: 'Potansiyometre (10kΩ)', short: 'Pot', color: '#1d4ed8', w: 90, h: 80, sim: true, price: 8, mA: 1, desc: 'Hızı veya hassasiyeti elle ayarlayan döner düğme. OUT → analog pin.', pins: Bt(['VCC', 'OUT', 'GND'], 18, 27, 80, ['v', 's', 'g']), control: 'slider', range: [0, 1023, 512, 'değer'] },
    button: { cat: 'extra', name: 'Buton (Push Button)', short: 'Buton', color: '#27272a', w: 80, h: 80, sim: true, price: 3, mA: 0, desc: 'BAŞLAT görevini fiziksel tetikler. Bir bacak pine, diğeri 5V\'ye (basınca HIGH) ya da GND\'ye (INPUT_PULLUP, basınca LOW).', pins: Bt(['A', 'B'], 20, 40, 80, ['x', 'x']), control: 'press' },
    chassis: { cat: 'extra', name: 'Robot Şasisi (Pleksi)', short: 'Şasi', color: '#334155', w: 120, h: 80, sim: false, price: 150, mA: 0, desc: 'Motorların ve Arduino\'nun vidalandığı gövde. (Mekanik parça)', pins: [] },
    tracks: { cat: 'extra', name: 'Palet Seti (kauçuk palet + avare dişli)', short: 'Palet', color: '#27272a', w: 120, h: 80, sim: false, price: 380, mA: 0, desc: 'Tekerlekleri paletli yürüyüşe çevirir: çamur ve engebede çok daha iyi tutunur (İKA araçları gibi). Mekanik parça — kablo yok.', pins: [] },
    jumper: { cat: 'extra', name: 'Jumper Kablolar (E-E, D-E)', short: 'Jumper', color: '#334155', w: 120, h: 80, sim: false, price: 30, mA: 0, desc: 'Tüm parçaları bağlayan renkli kablolar. Şemada iki pine sırayla tıklayarak çizilir.', pins: [], noPlace: true },
  };
  for (const [k, v] of Object.entries(HW.CATALOG)) v.type = k;

  HW.isBrain = (type) => !!(HW.CATALOG[type] && HW.CATALOG[type].brain);
  HW.pinLabel = (n, brain) => {
    if (n == null) return '—';
    if (n === 'J') return 'jumper (5V)';
    const b = brain && HW.CATALOG[brain];
    if (b) { const name = Object.keys(b.num).find((k) => b.num[k] === n); if (name) return name; }
    return 'D' + n;
  };

  /* ---------- Hazır projeler (parça yerleşimi + kablolar) ---------- */
  const part = (id, type, x, y, props) => ({ id, type, x, y, props: props || {} });
  const wire = (a, b, color) => ({ a, b, color });
  const R = '#ef4444', K = '#1f2937', Y = '#f59e0b', G = '#22c55e', B = '#3b82f6', P = '#a855f7', W = '#e2e8f0', O = '#f97316';

  HW.carStandard = () => ({
    parts: [
      part('chassis', 'chassis', 60, 560), part('uno', 'uno', 330, 250), part('l298n', 'l298n', 700, 225), part('motorL', 'motor', 905, 140), part('motorR', 'motor', 905, 420),
      part('battery', 'battery', 690, 560), part('switch', 'switch', 560, 560, { on: true }), part('hcsr04', 'hcsr04', 390, 50), part('ir3', 'ir3', 55, 255), part('led', 'led', 160, 60, { color: '#ef4444' }),
    ],
    wires: [
      wire('battery.+', 'switch.COM', R), wire('switch.ON', 'l298n.12V', R), wire('battery.-', 'l298n.GND', K), wire('l298n.GND', 'uno.GND', K), wire('l298n.5V', 'uno.5V', R),
      wire('uno.D5', 'l298n.ENA', Y), wire('uno.D7', 'l298n.IN1', G), wire('uno.D8', 'l298n.IN2', B), wire('uno.D9', 'l298n.IN3', P), wire('uno.D10', 'l298n.IN4', W), wire('uno.D6', 'l298n.ENB', O),
      wire('l298n.OUT1', 'motorL.M+', R), wire('l298n.OUT2', 'motorL.M-', K), wire('l298n.OUT3', 'motorR.M+', R), wire('l298n.OUT4', 'motorR.M-', K),
      wire('hcsr04.VCC', 'uno.5V', R), wire('hcsr04.GND', 'uno.GND', K), wire('hcsr04.TRIG', 'uno.D12', G), wire('hcsr04.ECHO', 'uno.D11', Y),
      wire('ir3.VCC', 'uno.5V', R), wire('ir3.GND', 'uno.GND', K), wire('ir3.L', 'uno.D2', B), wire('ir3.M', 'uno.D3', P), wire('ir3.R', 'uno.D4', O),
      wire('led.+', 'uno.D13', G), wire('led.-', 'uno.GND', K),
    ],
  });

  HW.STANDARD_GUIDE = HW.carStandard().wires.map((w) => [w.a, w.b]).concat([['hc05.VCC', 'uno.5V'], ['hc05.GND', 'uno.GND'], ['hc05.TXD', 'uno.D2'], ['hc05.RXD', 'uno.D3'], ['servo1.SIG', 'uno.A0'], ['servo1.VCC', 'uno.5V'], ['servo1.GND', 'uno.GND'],
    ['gripper.SIG', 'uno.A3'], ['gripper.VCC', 'uno.5V'], ['gripper.GND', 'uno.GND'],
    ['gps.VCC', 'uno.5V'], ['gps.GND', 'uno.GND'], ['gps.TX', 'uno.A1'], ['gps.RX', 'uno.A2'],
    ['compass.VCC', 'uno.5V'], ['compass.GND', 'uno.GND'], ['compass.SDA', 'uno.A4'], ['compass.SCL', 'uno.A5'],
    ['switch.ON', 'ina219.VIN+'], ['ina219.VIN-', 'l298n.12V'], ['ina219.VCC', 'uno.5V'], ['ina219.GND', 'uno.GND'], ['ina219.SDA', 'uno.A4'], ['ina219.SCL', 'uno.A5']]);

  HW.PROJECT_HW = {
    led: () => ({
      parts: [part('uno', 'uno', 300, 260), part('bb', 'breadboard', 330, 60), part('led1', 'led', 130, 70, { color: '#ef4444' }), part('led2', 'led', 720, 80, { color: '#22c55e' }), part('rgb', 'rgb', 720, 300)],
      wires: [wire('uno.GND', 'bb.-1', K), wire('led1.+', 'uno.D13', G), wire('led1.-', 'bb.-2', K), wire('led2.+', 'uno.D9', Y), wire('led2.-', 'bb.-5', K),
        wire('rgb.R', 'uno.D6', R), wire('rgb.G', 'uno.D5', G), wire('rgb.B', 'uno.D3', B), wire('rgb.-', 'uno.GND', K)],
    }),
    traffic: () => ({
      parts: [part('uno', 'uno', 300, 280), part('lamba', 'traffic', 170, 40), part('yaya', 'traffic', 760, 60), part('btn', 'button', 740, 330), part('buz', 'buzzer', 620, 520), part('seg', 'seg7', 60, 300)],
      wires: [wire('lamba.R', 'uno.D10', R), wire('lamba.Y', 'uno.D9', Y), wire('lamba.G', 'uno.D8', G), wire('lamba.GND', 'uno.GND', K),
        wire('yaya.R', 'uno.D12', R), wire('yaya.G', 'uno.D11', G), wire('yaya.GND', 'uno.GND', K),
        wire('btn.A', 'uno.D2', B), wire('btn.B', 'uno.5V', R), wire('buz.+', 'uno.D7', O), wire('buz.-', 'uno.GND', K)],
    }),
    sensor: () => ({
      parts: [part('uno', 'uno', 300, 280), part('ldr', 'ldr', 100, 60), part('pot', 'pot', 60, 300), part('lcd', 'lcd', 690, 70), part('far', 'led', 760, 330, { color: '#f8fafc' }), part('dht', 'dht11', 560, 40)],
      wires: [wire('ldr.VCC', 'uno.5V', R), wire('ldr.GND', 'uno.GND', K), wire('ldr.AO', 'uno.A0', Y), wire('pot.VCC', 'uno.5V', R), wire('pot.GND', 'uno.GND', K), wire('pot.OUT', 'uno.A1', G),
        wire('lcd.GND', 'uno.GND', K), wire('lcd.VCC', 'uno.5V', R), wire('lcd.SDA', 'uno.A4', B), wire('lcd.SCL', 'uno.A5', P),
        wire('far.+', 'uno.D9', W), wire('far.-', 'uno.GND', K), wire('dht.VCC', 'uno.5V', R), wire('dht.GND', 'uno.GND', K), wire('dht.DATA', 'uno.D4', O)],
    }),
    robot: () => ({ parts: [part('uno', 'uno', 330, 280), part('bb', 'breadboard', 330, 60)], wires: [wire('uno.5V', 'bb.+1', R), wire('uno.GND', 'bb.-1', K)] }),
  };

  /* ---------------- Net (bağlantı) analizi ---------------- */
  HW.analyze = function (hw, mode = 'lab') {
    const byId = new Map(hw.parts.map((p) => [p.id, p]));
    const cat = (id) => HW.CATALOG[byId.get(id).type];
    const parent = new Map();
    const find = (x) => {
      if (!parent.has(x)) parent.set(x, x);
      let r = x;
      while (parent.get(r) !== r) r = parent.get(r);
      parent.set(x, r);
      return r;
    };
    const union = (a, b) => parent.set(find(a), find(b));
    const wires = hw.wires.filter((w) => byId.has(w.a.split('.')[0]) && byId.has(w.b.split('.')[0]));
    for (const w of wires) union(w.a, w.b);
    for (const p of hw.parts) {
      const c = HW.CATALOG[p.type];
      if (c.rails) for (const rail of c.rails) rail.forEach((n) => union(`${p.id}.${rail[0]}`, `${p.id}.${n}`));
      if (p.type === 'switch' && p.props.on) union(`${p.id}.COM`, `${p.id}.ON`);
      if (c.shunt) union(`${p.id}.VIN+`, `${p.id}.VIN-`); // INA219 şönt direnci ≈ 0.1 Ω
    }
    const same = (a, b) => find(a) === find(b);
    const issues = [];
    const E = (t) => issues.push({ lv: 'err', t }), Wn = (t) => issues.push({ lv: 'warn', t }), OK = (t) => issues.push({ lv: 'ok', t }), INF = (t) => issues.push({ lv: 'info', t });

    const brains = hw.parts.filter((p) => HW.isBrain(p.type));
    const brain = brains[0] || null;
    if (brains.length > 1) Wn(`Birden fazla kart var — yalnızca ${HW.CATALOG[brain.type].short} (${brain.id}) programı çalıştırır.`);
    const bc = brain ? HW.CATALOG[brain.type] : null;
    const L = (n) => HW.pinLabel(n, brain && brain.type);
    const bPins = bc ? Object.keys(bc.num) : [];
    const pinsOn = (pid) => bPins.filter((p) => same(`${brain.id}.${p}`, pid)).map((p) => bc.num[p]);
    const first = (pid) => { const a = pinsOn(pid); return a.length ? a[0] : null; };

    // --- güç ---
    const bat = hw.parts.find((p) => HW.CATALOG[p.type].power);
    let bp = null, bn = null;
    if (bat) {
      if (same(bat.id + '.+', bat.id + '.-')) E('KISA DEVRE! Pilin + ve − uçları birbirine bağlı.');
      else { bp = find(bat.id + '.+'); bn = find(bat.id + '.-'); }
    }
    const isP = (pid) => bp != null && find(pid) === bp;
    const isN = (pid) => bn != null && find(pid) === bn;
    const sw = hw.parts.find((p) => p.type === 'switch');

    const drvPart = hw.parts.find((p) => HW.CATALOG[p.type].driver);
    let drv = false;
    if (drvPart) {
      const d = drvPart.id, dc = HW.CATALOG[drvPart.type];
      if (isP(d + '.12V') && isN(d + '.GND')) { drv = true; OK(`${dc.short} motor beslemesi bağlı (${HW.CATALOG[bat.type].power}V).`); }
      else if (isN(d + '.12V') && isP(d + '.GND')) E(`${dc.short} ters polariteyle bağlı (12V ↔ GND) — modül yanabilir!`);
      else if (mode === 'car') Wn(`${dc.short} motor beslemesi yok: 12V → pil (+)${sw ? ' (anahtar açık mı?)' : ''}, GND → pil (−).`);
    }

    let brainOn = false;
    if (brain) {
      const g = `${brain.id}.GND`;
      if (mode !== 'car') { brainOn = true; INF(`${bc.short} USB ile bilgisayardan besleniyor.`); }
      else {
        const gnd = isN(g);
        const v5 = `${brain.id}.${bc.vout[0]}`;
        if (bc.vout[0] === '5V' && isP(v5)) E(`Pil doğrudan ${bc.short} 5V pinine bağlı — kart yanar! VIN pinini kullan.`);
        else if (isP(`${brain.id}.VIN`) && gnd) { brainOn = true; OK(`${bc.short} VIN üzerinden pil ile besleniyor.`); }
        else if (drv && HW.CATALOG[drvPart.type].reg5v && same(v5, drvPart.id + '.5V') && gnd) { brainOn = true; OK(`${bc.short}, ${HW.CATALOG[drvPart.type].short} 5V regülatöründen besleniyor.`); }
        else if (!gnd && (isP(`${brain.id}.VIN`) || (drvPart && same(v5, drvPart.id + '.5V')))) E(`${bc.short} GND'si pil GND'siyle ortak değil — devre tamamlanmıyor.`);
        else if (sw && !sw.props.on) Wn('Anahtar KAPALI — robot enerjisiz. Şemada anahtara tıklayarak aç.');
        else E(`${bc.short} enerjisiz: VIN → pil (+) ya da 5V → sürücü 5V; GND → ortak GND.`);
      }
    } else E('Programı çalıştıracak bir kart (Arduino / ESP32) yok.');

    const v5 = new Set();
    if (brainOn) bc.vout.forEach((n) => v5.add(find(`${brain.id}.${n}`)));
    if (drv && HW.CATALOG[drvPart.type].reg5v) v5.add(find(drvPart.id + '.5V'));
    const gnd = new Set();
    if (brain) gnd.add(find(brain.id + '.GND'));
    if (bn != null) gnd.add(bn);
    if ([...v5].some((n) => gnd.has(n))) { E('5V hattı GND ile kısa devre!'); v5.clear(); brainOn = false; }
    const isV = (pid) => v5.has(find(pid));
    const isG = (pid) => gnd.has(find(pid));

    // --- parça bazında bağlar (LED, buton, sensör, ekran …) ---
    const parts = {};
    for (const p of hw.parts) {
      const c = HW.CATALOG[p.type];
      if (c.brain || c.power || ['breadboard', 'switch', 'chassis', 'jumper', 'tracks'].includes(p.type)) continue;
      const st = (parts[p.id] = { type: p.type, pins: {}, powered: true, ok: false });
      for (const pin of c.pins) {
        const pid = `${p.id}.${pin.n}`;
        if (pin.t === 'v' && !isV(pid)) st.powered = false;
        if (pin.t === 'g' && !isG(pid)) st.powered = false;
        if (pin.t === 's') st.pins[pin.n] = first(pid);
      }
      const label = `${c.short} (${p.id})`;
      if (!c.sim) { INF(`${label}: görsel parça — simülasyonu henüz yok.`); continue; }
      if (c.pins.some((x) => x.t === 'v' || x.t === 'g') && !st.powered && brainOn) Wn(`${label}: besleme eksik (VCC → 5V, GND → GND).`);
      if (p.type === 'led' || p.type === 'buzzer') {
        if (isG(`${p.id}.+`) && first(`${p.id}.-`) != null) { Wn(`${label} ters takılmış — çalışmaz (+ pine, − GND'ye).`); st.pins['+'] = null; }
        st.always = isV(`${p.id}.+`) && isG(`${p.id}.-`);
        st.ok = st.powered && (st.pins['+'] != null || st.always);
        if (st.always) INF(`${label} doğrudan 5V'a bağlı — sürekli açık.`);
        else if (!st.ok && brainOn) Wn(`${label}: devre tamamlanmamış.`);
      } else if (p.type === 'button') {
        const a = first(`${p.id}.A`), b = first(`${p.id}.B`);
        st.pin = a != null ? a : b;
        const other = a != null ? `${p.id}.B` : `${p.id}.A`;
        st.mode = isV(other) ? 'high' : isG(other) ? 'low' : null;
        st.ok = st.pin != null && st.mode != null;
        if (!st.ok && brainOn) Wn(`${label}: bir bacak pine, diğeri 5V ya da GND'ye bağlanmalı.`);
      } else if (c.i2c) {
        st.ok = st.powered && bc && same(`${p.id}.SDA`, `${brain.id}.${Object.keys(bc.num).find((k) => bc.num[k] === bc.sda) || 'A4'}`) && same(`${p.id}.SCL`, `${brain.id}.${Object.keys(bc.num).find((k) => bc.num[k] === bc.scl) || 'A5'}`);
        if (!st.ok && brainOn) Wn(`${label}: SDA/SCL kartın I2C pinlerine (${L(bc.sda)}/${L(bc.scl)}) bağlanmalı.`);
        if (c.shunt) {
          st.measuring = isP(`${p.id}.VIN+`);
          if (st.ok && !st.measuring) Wn(`${label}: akım ölçmüyor — VIN+ / VIN− pil (+) hattına SERİ bağlanmalı (anahtar → VIN+, VIN− → sürücü 12V).`);
        }
      } else {
        const sig = Object.values(st.pins);
        st.ok = st.powered && sig.some((v) => v != null);
        if (st.powered && sig.length && sig.every((v) => v == null) && brainOn && !['hcsr04', 'ir3'].includes(p.type)) Wn(`${label}: sinyal pini karta bağlı değil.`);
      }
      if (st.ok && !['hcsr04', 'ir3'].includes(p.type)) OK(`${label} hazır${Object.entries(st.pins).filter(([, v]) => v != null).map(([k, v]) => ` · ${k}→${L(v)}`).join('')}.`);
    }

    // --- araç: motor kanalları, motorlar, sensörler ---
    const ch = { A: { en: null, in1: null, in2: null }, B: { en: null, in1: null, in2: null } };
    const motors = { motorL: { ch: null, pol: 0, direct: 0 }, motorR: { ch: null, pol: 0, direct: 0 } };
    const us = { ok: false, trig: null, echo: null };
    const ir = { ok: false, L: null, M: null, R: null };
    if (drvPart && brain) {
      const d = drvPart.id;
      for (const [k, en, i1, i2] of [['A', 'ENA', 'IN1', 'IN2'], ['B', 'ENB', 'IN3', 'IN4']]) {
        const c = ch[k];
        c.en = isV(`${d}.${en}`) ? 'J' : first(`${d}.${en}`);
        c.in1 = first(`${d}.${i1}`); c.in2 = first(`${d}.${i2}`);
        if (mode !== 'car' && c.en == null && c.in1 == null) continue;
        const pwmOk = bc.pwm === 'all' || bc.pwm.includes(c.en);
        if (c.en == null) Wn(`Sürücü ${en} bağlı değil — kanal ${k} dönmez (PWM pinine bağla).`);
        else if (c.en !== 'J' && !pwmOk) Wn(`${en} PWM olmayan ${L(c.en)} pinine bağlı — hız ayarı yok, sadece tam hız/dur.`);
        if (c.in1 == null || c.in2 == null) Wn(`Sürücü ${i1}/${i2} bağlı değil — kanal ${k} yön kontrolü yok.`);
      }
      if (drv && brainOn && !same(d + '.GND', brain.id + '.GND')) Wn('Sürücü ile kart ortak GND\'de değil — sinyaller güvenilmez.');
      if (!HW.CATALOG[drvPart.type].reg5v && !isV(d + '.VCC')) Wn('L293D mantık beslemesi (VCC → 5V) eksik.');
    }
    const motorParts = hw.parts.filter((p) => p.type === 'motor');
    const motorSide = { motorL: motorParts.find((p) => p.id === 'motorL') || motorParts[0], motorR: motorParts.find((p) => p.id === 'motorR') || motorParts[1] };
    for (const [side, lbl] of [['motorL', 'Sol'], ['motorR', 'Sağ']]) {
      const mp = motorSide[side];
      const r = motors[side];
      if (!mp) { if (mode === 'car') E(`${lbl} motor takılı değil.`); continue; }
      const p = mp.id + '.M+', n = mp.id + '.M-';
      if (drvPart) for (const [k, o1, o2] of [['A', 'OUT1', 'OUT2'], ['B', 'OUT3', 'OUT4']]) {
        if (same(p, `${drvPart.id}.${o1}`) && same(n, `${drvPart.id}.${o2}`)) Object.assign(r, { ch: k, pol: 1 });
        else if (same(p, `${drvPart.id}.${o2}`) && same(n, `${drvPart.id}.${o1}`)) Object.assign(r, { ch: k, pol: -1 });
      }
      if (!r.ch) {
        if (isP(p) && isN(n)) { r.direct = 1; Wn(`${lbl} motor doğrudan pile bağlı — kod ne derse desin sürekli tam hız döner!`); }
        else if (isN(p) && isP(n)) { r.direct = -1; Wn(`${lbl} motor pile ters bağlı — sürekli geri döner!`); }
        else if (mode === 'car') E(`${lbl} motor sürücü çıkışlarına (OUT1/2 ya da OUT3/4) bağlı değil.`);
      } else if (r.pol < 0) Wn(`${lbl} motorun + / − kabloları ters — motor ters yönde döner.`);
      else OK(`${lbl} motor → sürücü kanal ${r.ch}.`);
    }
    if (motors.motorL.ch && motors.motorL.ch === motors.motorR.ch) Wn('İki motor aynı sürücü kanalında — ayrı ayrı yönlendirilemez, araç dönemez.');

    const usPart = hw.parts.find((p) => p.type === 'hcsr04');
    if (usPart) {
      us.trig = first(usPart.id + '.TRIG'); us.echo = first(usPart.id + '.ECHO');
      const pw = parts[usPart.id].powered;
      if (us.trig == null || us.echo == null) Wn('HC-SR04 TRIG/ECHO karta bağlı değil.');
      us.ok = pw && brainOn && us.trig != null && us.echo != null;
      if (us.ok) OK(`HC-SR04 hazır (TRIG ${L(us.trig)}, ECHO ${L(us.echo)}).`);
    } else if (mode === 'car') INF('Mesafe sensörü (HC-SR04) yok — mesafeOku() 0 döner.');
    const irPart = hw.parts.find((p) => p.type === 'ir3');
    if (irPart) {
      ir.L = first(irPart.id + '.L'); ir.M = first(irPart.id + '.M'); ir.R = first(irPart.id + '.R');
      ir.ok = parts[irPart.id].powered && brainOn;
      const miss = ['L', 'M', 'R'].filter((k) => ir[k] == null);
      if (miss.length) Wn(`IR çizgi çıkış(lar)ı bağlı değil: ${miss.join(', ')}.`);
      else if (ir.ok) OK(`IR çizgi sensörü hazır (Sol ${L(ir.L)}, Orta ${L(ir.M)}, Sağ ${L(ir.R)}).`);
    } else if (mode === 'car') INF('Çizgi sensörü yok — çizgi izleme yapılamaz.');

    // --- pin haritası & çakışmalar ---
    const pinMap = [];
    if (brain) {
      for (const pn of [...bPins, ...bc.vout, 'GND', 'VIN'].filter((v, i, a) => a.indexOf(v) === i)) {
        const pid = `${brain.id}.${pn}`;
        const to = [];
        for (const w of wires) for (const q of [w.a, w.b]) if (!q.startsWith(brain.id + '.') && same(q, pid) && !to.includes(q)) to.push(q);
        if (!to.length) continue;
        pinMap.push({ pin: pn, num: bc.num[pn], to });
        const sig = to.filter((q) => { const [pid2, pn2] = q.split('.'); const pc = byId.get(pid2) && HW.CATALOG[byId.get(pid2).type]; const d = pc && pc.pins.find((x) => x.n === pn2); return d && (d.t === 's'); });
        if (bc.num[pn] != null && sig.length > 1) Wn(`${pn} pini birden fazla sinyale bağlı (${sig.join(', ')}) — çakışma!`);
      }
    }

    if (mode === 'car' && !hw.parts.some((p) => p.type === 'chassis')) Wn('Şasi takılı değil — parçaların vidalanacağı bir gövde yok (Montaj penceresinden tak).');
    const errs = issues.filter((i) => i.lv === 'err').length, warns = issues.filter((i) => i.lv === 'warn').length;
    const ord = { err: 0, warn: 1, ok: 2, info: 3 };
    issues.sort((a, b) => ord[a.lv] - ord[b.lv]);
    return {
      mode, issues, errs, warns, brain: brain && brain.id, brainType: brain && brain.type, board: bc,
      score: Math.max(0, 100 - errs * 22 - warns * 7),
      power: { battery: bp != null, drv, uno: brainOn, brain: brainOn },
      ch, motors, us, ir, parts, pinMap, wiresUsed: wires.length,
      currentmA: hw.parts.reduce((s, p) => s + (HW.CATALOG[p.type].mA || 0), 0),
      battery: bat ? HW.CATALOG[bat.type] : null,
    };
  };

  /* ---------------- HAL: pin durumları → motor PWM, LED parlaklığı ---------------- */
  HW.HAL = class {
    constructor(profile) {
      this.p = profile;
      this.out = new Float32Array(64);
      this.tones = {};
      this.warned = new Set();
    }
    pwmOk(pin) { const b = this.p.board; return !!b && (b.pwm === 'all' || b.pwm.includes(pin)); }
    write(pin, v) { if (Number.isInteger(pin) && pin >= 0 && pin < 64) this.out[pin] = v; }
    digitalWrite(pin, v) { this.write(pin, v ? 255 : 0); }
    analogWrite(pin, v) {
      v = Math.max(0, Math.min(255, Math.round(Number(v) || 0)));
      this.write(pin, this.pwmOk(pin) ? v : v >= 128 ? 255 : 0);
    }
    level(pin) { return Number.isInteger(pin) ? this.out[pin] : 0; }
    motorPwm(side) {
      const m = this.p.motors[side];
      if (!m || !this.p.power.battery) return 0;
      if (m.direct) return 255 * m.direct;
      if (!m.ch || !this.p.power.drv || !this.p.power.uno) return 0;
      const c = this.p.ch[m.ch];
      const en = c.en === 'J' ? 255 : this.level(c.en);
      const a = this.level(c.in1) > 0, b = this.level(c.in2) > 0;
      const dir = a && !b ? 1 : !a && b ? -1 : 0;
      return dir * en * m.pol;
    }
    /** Kütüphane fonksiyonu: kablodaki pinleri kullanır, ters bağlı motoru düzeltmez (gerçekteki gibi). */
    setMotor(side, v) {
      const m = this.p.motors[side];
      v = Math.max(-255, Math.min(255, Math.round(Number(v) || 0)));
      if (!m || !m.ch) return false;
      const c = this.p.ch[m.ch];
      if (c.in1 == null || c.in2 == null || c.en == null) return false;
      this.digitalWrite(c.in1, v > 0 ? 1 : 0);
      this.digitalWrite(c.in2, v < 0 ? 1 : 0);
      if (c.en !== 'J') this.analogWrite(c.en, Math.abs(v));
      return true;
    }
  };
})();
