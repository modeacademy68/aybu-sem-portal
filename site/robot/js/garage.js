/* RoboRace Academy — Garaj: gerçek hayattaki gibi aşamalı araba geliştirme.
   ① Araba seç → ② Sıfırdan kur → ③ Kablola → ④ Programla → ⑤ Test et.
   Kod penceresi yalnızca programlama aşamasında, yardım yalnızca istenince açılır. */
(function () {
  const RR = (window.RR = window.RR || {});
  const C = RR.CONST;
  const HW = RR.HW;
  const $ = (id) => document.getElementById(id);
  const S = RR.store;

  const oval = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [160 + Math.cos(a) * 118, 110 + Math.sin(a) * 72]; });
  RR.FIELDS = {
    line_oval: { id: 'line_oval', type: 'line', icon: '⭕', name: 'Çizgi · Oval Pist', short: 'Oval', desc: 'Tek şerit, yumuşak virajlar. İlk çizgi izleme denemen için.', single: true, points: oval, props: [['cone', 0.1, 20], ['cone', 0.35, -20], ['crate', 0.6, 22], ['cone', 0.85, 20]] },
    line_curvy: { id: 'line_curvy', type: 'line', icon: '〰️', name: 'Çizgi · Kıvrımlı Pist', short: 'Kıvrımlı', desc: 'S virajları ve keskin dönüşler — PD kontrolü dene!', single: true, points: [[50, 52], [130, 36], [210, 46], [272, 62], [292, 110], [266, 156], [212, 162], [172, 136], [130, 150], [108, 186], [58, 186], [32, 142], [32, 92]], props: [['cone', 0.06, 18], ['barrier', 0.24, -20], ['crate', 0.31, 22], ['block', 0.47, 20], ['crate', 0.66, -21], ['barrier', 0.9, -20]] },
    obstacle: { id: 'obstacle', type: 'obstacle', icon: '🧱', name: 'Engel Labirenti', short: 'Engel', desc: 'Çizgi yok! 60 saniye boyunca mesafe sensörüyle engellere çarpmadan dolaş.', open: true, duration: 60, start: [26, 110, 0], points: oval,
      props: [['barrierfree', 100, 62], ['barrierfree', 100, 160], ['cratefree', 160, 110], ['blockfree', 220, 50], ['blockfree', 220, 172], ['conefree', 262, 110], ['cratefree', 62, 30], ['cratefree', 62, 192], ['conefree', 145, 28], ['conefree', 145, 194], ['barrierfree', 285, 40], ['barrierfree', 285, 182], ['cratefree', 196, 110]] },
    command: { id: 'command', type: 'command', icon: '📱', name: 'Komut Sahası · Hedefler', short: 'Komut', desc: 'Arabayı Bluetooth kumandayla (F/B/L/R/S) sür, numaralı hedeflere sırayla ulaş.', open: true, start: [30, 190, -Math.PI / 2], points: oval,
      checkpoints: [[60, 45], [160, 112], [272, 45], [282, 180], [160, 198]],
      props: [['cratefree', 110, 80], ['cratefree', 214, 82], ['conefree', 222, 142], ['conefree', 100, 152], ['blockfree', 226, 196]] },
  };
  // ---- TEKNOFEST hazırlık sahaları (gerçek yarışmalardan esinlenen alıştırmalar) ----
  const city = [[42, 38], [160, 28], [280, 38], [294, 110], [280, 184], [160, 194], [42, 184], [26, 110]];
  Object.assign(RR.FIELDS, {
    tf_robotaksi: { id: 'tf_robotaksi', type: 'robotaksi', tf: true, icon: '🚕', name: 'TEKNOFEST · Robotaksi Şehri', short: 'Robotaksi', desc: 'Şeridi izle, iki DURAKta yolcu için en az 2 sn bekle, kapalı bariyerde dur. 3 tur.', single: true, points: city,
      gate: { at: 0.55, closed: 3.5, open: 4.0, offset: 0.6 }, zones: [{ kind: 'stop', at: 0.2, n: 1 }, { kind: 'stop', at: 0.8, n: 2 }],
      props: [['cone', 0.08, 20], ['crate', 0.34, -22], ['cone', 0.45, 20], ['block', 0.66, -21], ['cone', 0.92, 20]] },
    tf_robolig: { id: 'tf_robolig', type: 'kargo', tf: true, icon: '📦', name: 'TEKNOFEST · Robolig Kargo Sahası', short: 'Robolig', desc: 'Kumandayla sür: KARGO AL alanında kıskacı kapat (G), TESLİM alanında aç (O). 3 kargo taşı.', open: true, start: [40, 190, -Math.PI / 2], points: oval,
      zones: [{ kind: 'pickup', x: 52, y: 48, r: 20 }, { kind: 'drop', x: 268, y: 172, r: 20 }],
      props: [['barrierfree', 160, 70], ['barrierfree', 160, 150], ['cratefree', 110, 110], ['cratefree', 214, 110], ['conefree', 250, 60], ['conefree', 70, 150], ['blockfree', 285, 100]] },
    tf_ika: { id: 'tf_ika', type: 'ika', tf: true, icon: '🚜', name: 'TEKNOFEST · İKA Arazisi', short: 'İKA', desc: 'Engebeli arazi: çamur aracı yavaşlatır ve enerji yakar. 5 keşif noktasına sırayla ulaş (otonom ya da kumandalı).', open: true, start: [26, 196, -Math.PI / 3], points: oval,
      checkpoints: [[78, 42], [182, 64], [288, 40], [262, 178], [150, 172]],
      zones: [{ kind: 'mud', x: 128, y: 52, r: 22 }, { kind: 'mud', x: 236, y: 118, r: 26 }, { kind: 'mud', x: 206, y: 196, r: 17 }, { kind: 'mud', x: 70, y: 128, r: 20 }],
      props: [['blockfree', 120, 100], ['blockfree', 200, 30], ['cratefree', 290, 110], ['conefree', 160, 128], ['blockfree', 100, 190], ['cratefree', 240, 60]] },
    tf_verim: { id: 'tf_verim', type: 'verim', tf: true, icon: '🔋', name: 'TEKNOFEST · Verimlilik Pisti', short: 'Verimlilik', desc: '3 turu 80 saniyenin altında ve en fazla 185 J enerjiyle bitir. Çok hızlı = enerji biter, çok yavaş = süre biter!', single: true, points: oval, energyGoal: 185,
      props: [['cone', 0.2, 20], ['cone', 0.5, -20], ['cone', 0.8, 20]] },
  });
  for (const r of Object.values(RR.ROOMS)) RR.FIELDS['r_' + r.id] = { ...r, id: 'r_' + r.id, type: 'line', icon: '🏁', name: `Yarış Pisti · ${r.short} (antrenman)`, short: r.short, desc: 'Gerçek yarış pistinde tek başına antrenman: köprü dahil.' };

  const GOALS = {
    line: [
      { t: '3 turu tamamla', ok: (c) => c.finished },
      { t: 'Zamanın %90\'ından fazlasında çizgide kal', ok: (c) => c.stats.n > 3000 && c.stats.onLine / c.stats.n >= 0.9 },
      { t: 'Hiç çarpmadan bitir', ok: (c) => c.finished && c.collisions === 0 },
    ],
    obstacle: [
      { t: '60 saniye boyunca sür (durmadan)', ok: (c, w) => w.time >= 60 && c.odo > 300 },
      { t: 'En az 10 metre yol al', ok: (c) => c.odo >= 1000 },
      { t: '60 sn sonunda en fazla 1 çarpışma', ok: (c, w) => w.time >= 60 && c.collisions <= 1 },
    ],
    robotaksi: [
      { t: 'İki durakta da en az 2 sn bekle (yolcu al / bırak)', ok: (c, w, g) => g.zs && w.zones.filter((z, i) => z.kind === 'stop' && g.zs[i].done).length >= 2 },
      { t: '3 turu tamamla', ok: (c) => c.finished },
      { t: 'Bariyere ve engellere hiç çarpmadan bitir', ok: (c) => c.finished && c.collisions === 0 },
    ],
    kargo: [
      { t: '3 kargoyu TESLİM alanına taşı', ok: (c, w, g) => g.delivered >= 3 },
      { t: '150 saniyenin altında bitir', ok: (c, w, g) => g.delivered >= 3 && c.finishTime < 150 },
      { t: 'En fazla 1 çarpışma', ok: (c, w, g) => g.delivered >= 3 && c.collisions <= 1 },
    ],
    ika: [
      { t: '5 keşif noktasına sırayla ulaş', ok: (c) => c.finished },
      { t: '150 saniyenin altında bitir', ok: (c) => c.finished && c.finishTime < 150 },
      { t: 'En fazla 2 çarpışma', ok: (c) => c.finished && c.collisions <= 2 },
    ],
    verim: [
      { t: '3 turu tamamla', ok: (c) => c.finished },
      { t: '80 saniye sınırını aşma', ok: (c) => c.finished && c.finishTime < 80 },
      { t: 'Enerji bütçesi: ≤ 185 J ile bitir', ok: (c, w) => c.finished && c.energy <= (w.room.energyGoal || 185) },
    ],
    command: [
      { t: 'Tüm hedeflere sırayla ulaş', ok: (c) => c.finished },
      { t: '90 saniyenin altında bitir', ok: (c) => c.finished && c.finishTime < 90 },
      { t: 'Hiç çarpmadan bitir', ok: (c) => c.finished && c.collisions === 0 },
    ],
  };

  const mv = (dir, h) => ({ type: 'rr_move', fields: { DIR: dir, H: h } });
  const wait = (ms) => ({ type: 'rr_delay', fields: { MS: ms } });
  const chain = (...bs) => { for (let i = bs.length - 2; i >= 0; i--) bs[i].next = { block: bs[i + 1] }; return bs[0]; };
  const prog = (msg, loop) => ({ blocks: { languageVersion: 0, blocks: [
    { type: 'rr_setup', x: 20, y: 16, inputs: { DO: { block: { type: 'rr_print', inputs: { V: { block: { type: 'rr_text', fields: { T: msg } } } } } } } },
    { type: 'rr_loop', x: 20, y: 110, deletable: false, inputs: loop ? { DO: { block: loop } } : {} },
  ] } });
  const cmdIf = (c, body) => ({ type: 'rr_if', inputs: { COND: { block: { type: 'rr_cmd', fields: { C: c } } }, DO: { block: body } } });

  RR.CAR_TYPES = {
    line: { icon: '⬛', name: 'Çizgi İzleyen Araba', art: 'ir3', field: 'line_oval', sensor: 'ir3',
      desc: 'Altındaki 3\'lü IR sensörle yerdeki siyah çizgiyi takip eder. Yarış pistleri için.',
      need: (p) => (p.ir.ok ? null : 'IR çizgi sensörü kablolu/beslemeli değil'),
      blocks: () => prog('Cizgi izleyen araba hazir', null), example: () => RR.DEFAULT_BLOCKS.oda1 },
    obstacle: { icon: '👀', name: 'Engelden Kaçan Araba', art: 'hcsr04', field: 'obstacle', sensor: 'hcsr04',
      desc: 'Önündeki HC-SR04 ultrasonik "gözlerle" engeli görür, geri çekilip yön değiştirir.',
      need: (p) => (p.us.ok ? null : 'HC-SR04 mesafe sensörü kablolu/beslemeli değil'),
      blocks: () => prog('Engelden kacan araba hazir', null),
      example: () => prog('Engelden kacan araba', { type: 'rr_ifelse', inputs: { COND: { block: { type: 'rr_compare', fields: { OP: '<' }, inputs: { A: { block: { type: 'rr_distance' } }, B: { block: { type: 'rr_number', fields: { N: 25 } } } } } }, DO: { block: chain(mv('geri', 150), wait(300), mv('sagaDon', 170), wait(350)) }, ELSE: { block: mv('ileri', 170) } } }) },
    command: { icon: '📱', name: 'Komutla Sürülen Araba', art: 'hc05', field: 'command', sensor: 'hc05',
      desc: 'HC-05 Bluetooth modülüyle telefondan / kumandadan gelen F, B, L, R, S komutlarıyla sürülür.',
      need: (p) => (Object.values(p.parts).some((s) => s.type === 'hc05' && s.ok) ? null : 'HC-05 Bluetooth modülü kablolu/beslemeli değil'),
      blocks: () => prog('Kumanda bekleniyor', null),
      example: () => prog('Kumanda hazir: F B L R S', chain(cmdIf('F', { type: 'rr_motor', fields: { L: 170, R: 170 } }), cmdIf('B', { type: 'rr_motor', fields: { L: -150, R: -150 } }), cmdIf('L', { type: 'rr_motor', fields: { L: -120, R: 120 } }), cmdIf('R', { type: 'rr_motor', fields: { L: 120, R: -120 } }), cmdIf('S', { type: 'rr_stop' }))) },
    // ---- TEKNOFEST hazırlık araçları ----
    robotaksi: { icon: '🚕', name: 'Robotaksi Mini', tf: 'Robotaksi-Binek Otonom Araç', art: 'ir3', field: 'tf_robotaksi', sensor: 'ir3', parts: ['ir3', 'hcsr04'],
      desc: 'Otonom taksi: şerit izler (IR), durakta yolcu bekler, bariyer ve engelde durur (HC-SR04).',
      need: (p) => (!p.ir.ok ? 'IR çizgi sensörü kablolu/beslemeli değil' : !p.us.ok ? 'HC-SR04 mesafe sensörü kablolu/beslemeli değil' : null),
      blocks: () => prog('Robotaksi hazir', null), example: () => RR.DEFAULT_BLOCKS.oda1, code: `// Robotaksi Mini — TEKNOFEST Robotaksi hazırlığı
// Şeridi (siyah çizgiyi) izler, DURAK çizgisinde yolcu için bekler,
// önünde engel ya da kapalı bariyer görünce durur.
unsigned long sonDurak = 0;

void setup() {
  Serial.begin(9600);
  Serial.println("Robotaksi hazir");
}

void loop() {
  int mesafe = mesafeOku();
  int sol = cizgiSol();
  int orta = cizgiOrta();
  int sag = cizgiSag();

  if (mesafe > 0 && mesafe < 18) {
    dur();                              // bariyer / engel: bekle
  } else if (sol && orta && sag && millis() - sonDurak > 4000) {
    dur();
    Serial.println("Durak: yolcu iniyor / biniyor");
    delay(2500);                        // durakta en az 2 sn bekle
    sonDurak = millis();
    ileri(140);
    delay(250);
  } else if (orta) {
    ileri(150);
  } else if (sol) {
    motorlar(0, 150);
  } else if (sag) {
    motorlar(150, 0);
  } else {
    motorlar(90, 90);
  }
}
` },
    kargo: { icon: '📦', name: 'Kargo Robotu (Robolig)', tf: 'TEKNOFEST Robolig', art: 'servo', field: 'tf_robolig', sensor: 'hc05', parts: ['gripper', 'hc05'],
      desc: 'Bluetooth ile sürülür, servo kıskaçla kargo alır ve teslim alanına bırakır.',
      need: (p) => (!Object.values(p.parts).some((s) => s.type === 'hc05' && s.ok) ? 'HC-05 Bluetooth modülü kablolu/beslemeli değil' : !Object.values(p.parts).some((s) => s.type === 'gripper' && s.ok) ? 'Servo Kıskaç Kiti kablolu değil (SIG → A3, VCC → 5V, GND → GND)' : null),
      blocks: () => prog('Kargo robotu hazir', null), example: () => prog('Kargo robotu', null), code: `// Kargo Robotu — TEKNOFEST Robolig hazırlığı
// Bluetooth kumanda: F B L R S ile sür, G = kargoyu tut, O = kargoyu bırak.
void setup() {
  Serial.begin(9600);
  kiskac(150);                    // kıskaç açık başla
  Serial.println("Kargo robotu hazir: F B L R S  G=tut  O=birak");
}

void loop() {
  if (Serial.available() > 0) {
    char k = Serial.read();
    if (k == 'F') ileri(170);
    if (k == 'B') geri(150);
    if (k == 'L') motorlar(-120, 120);
    if (k == 'R') motorlar(120, -120);
    if (k == 'S') dur();
    if (k == 'G') { dur(); kiskac(30);  Serial.println("Kargo tutuldu"); }
    if (k == 'O') { dur(); kiskac(150); Serial.println("Kargo birakildi"); }
  }
}
` },
    ika: { icon: '🚜', name: 'İnsansız Kara Aracı (İKA)', tf: 'İnsansız Kara Aracı', art: 'hcsr04', field: 'tf_ika', sensor: 'hcsr04', parts: ['tracks', 'hcsr04', 'gps', 'compass'],
      desc: 'Paletli arazi aracı: GPS + pusula ile keşif noktalarını bulur, engelden kaçar, çamurda tutunur.',
      need: (p) => { const ps = Object.values(p.parts); return !p.us.ok ? 'HC-SR04 mesafe sensörü kablolu/beslemeli değil' : !ps.some((s) => s.type === 'gps' && s.ok) ? 'GPS modülü kablolu değil (TX → A1, VCC → 5V, GND → GND)' : !ps.some((s) => s.type === 'compass' && s.ok) ? 'Pusula I2C ile bağlı değil (SDA → A4, SCL → A5)' : null; },
      blocks: () => prog('IKA hazir', null), example: () => prog('IKA', null), code: `// İnsansız Kara Aracı (İKA) — otonom keşif
// Konum modülü sıradaki keşif noktasının yönünü verir; engel görünce kaçar.
void setup() {
  Serial.begin(9600);
  Serial.println("IKA otonom keşfe basliyor");
}

void loop() {
  int yon = hedefYonu();          // + ise hedef sağda, - ise solda
  int onde = mesafeOku();
  if (onde > 0 && onde < 20) {
    geri(150);   delay(250);
    sagaDon(170); delay(300);
  } else {
    int fark = yon * 2;
    if (fark > 120) fark = 120;
    if (fark < -120) fark = -120;
    motorlar(170 + fark, 170 - fark);
  }
}
` },
    verim: { icon: '🔋', name: 'Verimli Elektrikli Araç', tf: 'Efficiency Challenge (Elektrikli Araç)', art: 'battery', field: 'tf_verim', sensor: 'ir3', parts: ['ir3', 'ina219'],
      desc: 'Enerji yarışı: INA219 ile harcanan enerjiyi ölç, pisti süre sınırında en az Joule ile tamamla.',
      need: (p) => { const s = Object.values(p.parts).find((x) => x.type === 'ina219'); return !p.ir.ok ? 'IR çizgi sensörü kablolu/beslemeli değil' : !s || !s.ok ? 'INA219 güç sensörü I2C ile bağlı değil (SDA → A4, SCL → A5)' : !s.measuring ? 'INA219 pil hattına seri bağlı değil (anahtar → VIN+, VIN− → L298N 12V)' : null; },
      blocks: () => prog('Verimli arac hazir', null), example: () => RR.DEFAULT_BLOCKS.oda1, code: `// Verimli Elektrikli Araç — TEKNOFEST Efficiency Challenge hazırlığı
// Amaç: 3 turu süre sınırında, EN AZ ENERJİYLE bitirmek.
// İpucu: zikzak ve sert fren enerji yakar; düzgün ve sabit hız en verimlisidir.
int hiz = 130;

void setup() {
  Serial.begin(9600);
}

void loop() {
  if (cizgiOrta()) {
    motorlar(hiz, hiz);
  } else if (cizgiSol()) {
    motorlar(hiz / 3, hiz);
  } else if (cizgiSag()) {
    motorlar(hiz, hiz / 3);
  } else {
    motorlar(hiz / 2, hiz / 2);
  }
}
` },
  };

  const STAGES = ['choose', 'build', 'wire', 'program', 'test'];
  RR.RADAR_EXAMPLE = `// Radar kafalı engelden kaçan araba\n// Önde engel görünce durur, kafayı sağa ve sola çevirip ölçer, boş tarafa döner.\nint sag = 0, sol = 0;\n\nvoid setup() {\n  Serial.begin(9600);\n  kafaCevir(90);      // kafa ileri baksın\n  delay(300);\n}\n\nvoid loop() {\n  int onde = mesafeOku();\n  if (onde < 25) {\n    dur();\n    kafaCevir(20);   delay(350);  sag = mesafeOku();   // sağa bak\n    kafaCevir(160);  delay(500);  sol = mesafeOku();   // sola bak\n    kafaCevir(90);   delay(250);                       // tekrar ileri\n    Serial.print("sag="); Serial.print(sag);\n    Serial.print(" sol="); Serial.println(sol);\n    geri(150);  delay(250);\n    if (sol > sag) { solaDon(170); } else { sagaDon(170); }\n    delay(380);\n  } else {\n    ileri(170);\n  }\n}\n`;

  RR.Garage = class {
    constructor(app) { this.app = app; this.state = 'idle'; this.speedMul = 1; this.serialIn = []; this.stage = 'choose'; }

    /* ---------------- kurulum ---------------- */
    build() {
      if (this.built) return;
      this.built = true;
      this.editor = new RR.CodeEditor({ textarea: $('gCode'), hl: $('gHl'), gutter: $('gGutter'), onInput: () => { this.setSync(false); this.save(); } });
      this.builder = new RR.CarBuilder({ prefix: 'gb', color: '#3b82f6', getHw: () => this.hw, getProfile: () => this.profile, carType: () => this.type, onChange: (m) => this.hwChanged(m) });
      this.circuit = new RR.CircuitEditor($('gwCircuit'), {
        mode: 'car', zones: true, getHw: () => this.hw, getProfile: () => this.profile,
        getLive: () => null, onChange: () => this.hwChanged(),
      });
      document.querySelectorAll('[data-stage]').forEach((b) => (b.onclick = () => this.showStage(b.dataset.stage)));
      document.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => this.showStage(b.dataset.go)));
      $('gHelpBtn').onclick = () => this.toggleHelp();
      $('gHelpClose').onclick = () => this.toggleHelp(false);
      $('gbEmpty').onclick = () => { if (confirm('Arabadaki tüm parçalar ve kablolar sökülsün mü?')) { this.hw.parts = []; this.hw.wires = []; this.builder.changed('🧹 Araba söküldü.'); } };
      $('gStart').onclick = () => this.start();
      $('gStop').onclick = () => { if (this.state === 'running') this.state = 'paused'; };
      $('gReset').onclick = () => this.reset();
      $('gAgain').onclick = () => { this.reset(); this.start(); };
      $('gExample').onclick = () => {
        if (!confirm('Örnek program yüklensin mi? Mevcut kodun silinir.')) return;
        const radar = this.hw.parts.some((p) => p.type === 'servo') && this.hw.parts.some((p) => p.type === 'hcsr04');
        const T = RR.CAR_TYPES[this.type];
        if (T.code) { this.setSync(false); this.editor.set(T.code); this.save(); RR.toast(`${T.icon} ${T.name} örneği yüklendi (kod modu).`, 'ok'); }
        else if (radar) { this.setSync(false); this.editor.set(RR.RADAR_EXAMPLE); this.save(); RR.toast('📡 Radar kafalı örnek yüklendi (kod modu).', 'ok'); }
        else { this.setSync(true); this.loadBlocks(RR.CAR_TYPES[this.type].example()); }
      };
      $('gBack').onclick = () => { this.setSync(true); this.regenerate(); };
      $('gToRace').onclick = () => this.toRace();
      $('gClear').onclick = () => { if (this.car) { this.car.serial = []; this.car.serialVer++; } };
      document.querySelectorAll('[data-gcam]').forEach((b) => (b.onclick = () => this.renderer.setCamMode(b.dataset.gcam)));
      document.querySelectorAll('[data-gspeed]').forEach((b) => (b.onclick = () => { this.speedMul = +b.dataset.gspeed; document.querySelectorAll('[data-gspeed]').forEach((x) => x.classList.toggle('on', x === b)); }));
      document.querySelectorAll('[data-cmd]').forEach((b) => {
        b.addEventListener('pointerdown', (e) => { e.preventDefault(); this.cmd(b.dataset.cmd); b.classList.add('on'); });
        const up = () => { if (b.classList.contains('on')) { b.classList.remove('on'); if (!'SHGO'.includes(b.dataset.cmd)) this.cmd('S', true); } };
        b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up);
      });
      $('gSendForm').onsubmit = (e) => { e.preventDefault(); const v = $('gSendText').value; if (v) { [...v].forEach((ch) => this.cmd(ch)); $('gSendText').value = ''; } };
      const KEYS = { ArrowUp: 'F', ArrowDown: 'B', ArrowLeft: 'L', ArrowRight: 'R', w: 'F', s: 'B', a: 'L', d: 'R', ' ': 'S', h: 'H', g: 'G', o: 'O' };
      const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
      window.addEventListener('keydown', (e) => { if (this.app.view !== 'garage' || this.stage !== 'test' || typing() || e.repeat) return; const k = KEYS[e.key]; if (k) { e.preventDefault(); this.cmd(k); } });
      window.addEventListener('keyup', (e) => { if (this.app.view !== 'garage' || this.stage !== 'test' || typing()) return; if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 's', 'a', 'd'].includes(e.key)) this.cmd('S', true); });
    }

    /** projectId verilirse o araba projesi açılır; yoksa "araba seç" ekranı */
    open(stage, projectId) {
      this.build();
      const reloadId = projectId || (this.stale ? this.pkey : null);
      if (reloadId && (reloadId !== this.pkey || this.stale)) {
        const p = RR.Projects.get(reloadId);
        this.stale = false;
        if (p && p.kind === 'car') { this.loadProject(p); stage = stage || 'build'; }
      }
      if (!projectId && !stage) { this.type = null; this.pkey = null; $('gCarBadge').textContent = 'Araba seçilmedi'; }
      const pend = this.pendingStage; this.pendingStage = null;
      this.showStage(stage || pend || (this.type ? (this.stage === 'choose' ? 'build' : this.stage) : 'choose'));
    }

    loadProject(p) {
      const t = p.sub;
      this.pkey = p.id;
      this.type = t;
      S.set('g_last', p.id);
      this.hw = S.get('g2_hw_' + p.id, null) || { parts: [], wires: [] };
      this.profile = HW.analyze(this.hw, 'car');
      this.fieldId = S.get('g_field_' + p.id, RR.CAR_TYPES[t].field);
      this.circuit.view = null;
      this.codeLoaded = false;
      this.blocksLoaded = false;
      this.world = null;
      $('gCarBadge').innerHTML = `${RR.CAR_TYPES[t].icon} ${p.name.replace(/</g, '&lt;')}`;
    }

    chooseType(t) {
      const n = RR.Projects.list().filter((p) => p.kind === 'car' && p.sub === t).length + 1;
      const p = RR.Projects.create({ kind: 'car', sub: t, name: `${RR.CAR_TYPES[t].name} ${n}` });
      location.hash = `#/garaj/${p.id}`;
      RR.toast(`${RR.CAR_TYPES[t].icon} Yeni araba projesi — boş şasiden kur!`, 'ok');
    }

    hwChanged(msg) {
      S.set('g2_hw_' + this.pkey, this.hw); RR.Projects.touch(this.pkey);
      this.profile = HW.analyze(this.hw, 'car');
      if (this.car) this.car.setHardware(this.hw, this.profile);
      if (msg) RR.toast(msg, 'ok');
      if (this.stage === 'wire') { this.wireAsm.setCar('#3b82f6', this.hw, this.profile); this.renderWireStatus(); }
      this.renderStepper();
      if (!$('gHelp').hidden) this.toggleHelp(true);
    }

    /* ---------------- aşamalar ---------------- */
    showStage(s) {
      if (s !== 'choose' && !this.type) { RR.toast('Önce hangi arabayı yapacağını seç.', 'err'); s = 'choose'; }
      if (s !== 'test' && this.state === 'running') this.state = 'paused';
      this.stage = s;
      document.querySelectorAll('#garageView [data-st]').forEach((el) => (el.hidden = el.dataset.st !== s));
      if (s === 'choose') this.renderChoose();
      if (s === 'build') this.builder.open();
      if (s === 'wire') {
        if (!this.wireAsm) this.wireAsm = new RR.AssemblyView($('gwCanvas'));
        const key = this.hw.parts.map((p) => p.id).sort().join(',');
        if (this.hw.layoutKey !== key) { RR.autoLayoutCar(this.hw); this.circuit.view = null; S.set('g2_hw_' + this.pkey, this.hw); }
        this.wireAsm.setCar('#3b82f6', this.hw, this.profile);
        this.renderWireStatus();
        setTimeout(() => { this.circuit.fit(); this.circuit.render(); this.wireAsm.resize(); }, 30);
      }
      if (s === 'program') {
        if (!this.ws) {
          this.ws = RR.createWorkspace($('gBlockly'), RR.GARAGE_TOOLBOX);
          new ResizeObserver(() => Blockly.svgResize(this.ws)).observe($('gBlockly'));
          this.ws.addChangeListener((e) => { if (e.isUiEvent || this._loading) return; S.set('g_blocks_' + this.pkey, Blockly.serialization.workspaces.save(this.ws)); if (this.sync) this.regenerate(); });
        }
        if (!this.codeLoaded || !this.blocksLoaded) this.loadCode();
        this.renderPins();
        setTimeout(() => Blockly.svgResize(this.ws), 30);
      }
      if (s === 'test') {
        if (!this.renderer) {
          this.renderer = new RR.Renderer3D($('gScene'), $('gLabels'));
          this.radarHud = new RR.RadarHUD($('gViewport'));
          this.renderer.setCamMode = (m) => { this.renderer.camMode = m; document.querySelectorAll('[data-gcam]').forEach((b) => b.classList.toggle('on', b.dataset.gcam === m)); };
        }
        if (!this.codeLoaded) this.loadCode();
        this.renderFields();
        this.buildWorld();
        setTimeout(() => this.renderer.resize(), 30);
      }
      this.renderStepper();
      if (!$('gHelp').hidden) this.toggleHelp(true);
    }

    renderStepper() {
      const has = !!this.type;
      const st = has ? this.builder.stepState() : null;
      const p = this.profile;
      const wired = has && p.errs === 0 && p.wiresUsed >= 10;
      const status = {
        choose: has ? '✔' : '',
        build: has ? `${st.n}/${st.steps.length}` : '',
        wire: has ? (wired ? '✔' : `${p.wiresUsed} kablo`) : '',
        program: has && this.codeLoaded ? `${RR.countLines(this.editor.value)} satır` : '',
        test: '',
      };
      const done = { choose: has, build: has && st.next < 0, wire: wired, program: false, test: false };
      document.querySelectorAll('[data-stage]').forEach((b) => {
        const k = b.dataset.stage;
        b.classList.toggle('on', k === this.stage);
        b.classList.toggle('done', !!done[k]);
        b.querySelector('small').textContent = status[k];
      });
      $('gToRace').disabled = !has;
    }

    renderChoose() {
      $('gChoose').innerHTML = Object.entries(RR.CAR_TYPES).map(([k, t]) => {
        const n = RR.Projects.list().filter((p) => p.kind === 'car' && p.sub === k).length;
        const parts = ['chassis', 'motor', 'battery', 'switch', 'l298n', 'uno', ...(t.parts || [t.sensor])];
        return `<button class="choose-card ${k === this.type ? 'on' : ''}" data-choose="${k}">
          <div class="choose-art">${RR.artSvg(t.art)}${RR.artSvg('chassis')}</div>
          <h3>${t.icon} ${t.name}</h3>${t.tf ? `<span class="tf-tag">🏆 TEKNOFEST: ${t.tf}</span>` : ''}<p>${t.desc}</p>
          <div class="choose-parts">${parts.map((x) => `<span>${HW.CATALOG[x].short}${x === 'motor' ? ' ×2' : ''}</span>`).join('')}</div>
          <div class="choose-foot"><span class="muted">${n ? n + ' projen var' : 'Boş şasiden kur'}</span><b>Yeni yap →</b></div></button>`;
      }).join('');
      const mine = RR.Projects.all().filter((p) => p.kind === 'car');
      $('gMine').innerHTML = mine.length ? `<div class="section-title">🚗 Araba projelerin — kaldığın yerden devam et</div><div class="proj-grid">${mine.map(RR.projectCard).join('')}</div>` : '';
      RR.bindProjectCards($('gMine'), () => this.renderChoose());
      document.querySelectorAll('[data-choose]').forEach((b) => (b.onclick = () => this.chooseType(b.dataset.choose)));
    }

    renderWireStatus() {
      const p = this.profile;
      this.renderPartList();
      const errs = p.issues.filter((i) => i.lv === 'err').length, warns = p.issues.filter((i) => i.lv === 'warn').length;
      $('gwStatus').innerHTML = `<div class="health"><b>${p.score}</b><span>Devre sağlığı</span></div>
        <div class="w-counts"><span class="bad">✖ ${errs} hata</span><span class="mid">⚠ ${warns} uyarı</span><span>🔌 ${p.wiresUsed} kablo</span></div>
        <div class="muted" style="font-size:11.5px">Kabloları istediğin pine tak — devre gerçek gibi davranır. Ayrıntılı kontrol ve bağlantı rehberi için <b>❓ Yardım</b>.</div>`;
    }

    /* Kablola: arabadaki TÜM parçalar, grup grup, pin bağlantı durumuyla */
    renderPartList() {
      const hw = this.hw;
      const used = new Set(hw.wires.flatMap((w) => [w.a, w.b]));
      const groups = {};
      for (const p of hw.parts) (groups[RR.HIDE_IN_WIRING.has(p.type) ? 'mech' : RR.zoneOf(p.type)] = groups[RR.HIDE_IN_WIRING.has(p.type) ? 'mech' : RR.zoneOf(p.type)] || []).push(p);
      const order = ['brain', 'power', 'driver', 'motors', 'sensors', 'extras', 'mech'];
      const name = (p) => p.id === 'motorL' ? 'Sol motor' : p.id === 'motorR' ? 'Sağ motor' : HW.CATALOG[p.type].short;
      $('gwParts').innerHTML = `<div class="section-title">🚗 Arabadaki parçalar (${hw.parts.length})</div>` + (hw.parts.length ? order.filter((z) => groups[z]).map((z) => {
        const Z = z === 'mech' ? { label: '🔩 Mekanik (kablo yok)', color: '#64748b' } : RR.CAR_ZONES[z];
        return `<div class="wp-group" style="--zc:${Z.color}"><div class="wp-head">${Z.label}</div>${groups[z].map((p) => {
          const c = HW.CATALOG[p.type];
          const n = c.pins.filter((d) => used.has(`${p.id}.${d.n}`)).length, t = c.pins.length;
          const st = !t ? 'mech' : n === 0 ? 'none' : n < t && !c.brain ? 'part' : 'ok';
          return `<button class="wp-item ${st}" data-focus="${p.id}" ${!t ? 'disabled' : ''}>${RR.artSvg(p.type, p.props)}<span><b>${name(p)}</b><small>${t ? (c.brain ? `${n} pin kullanıldı` : `${n}/${t} pin bağlı`) : 'şasiye vidalı'}</small></span><i>${{ ok: '✔', part: '◐', none: '○', mech: '🔩' }[st]}</i></button>`;
        }).join('')}</div>`;
      }).join('') : '<div class="empty">Araba boş — ② Kur aşamasında parça tak.</div>');
      $('gwParts').querySelectorAll('[data-focus]').forEach((b) => (b.onclick = () => this.circuit.focusPart(b.dataset.focus)));
    }

    renderPins() {
      const p = this.profile;
      const L = (n) => HW.pinLabel(n, p.brainType);
      const rows = [];
      if (p.ch.A.in1 != null || p.ch.A.en != null) rows.push(['Sol motor', `ENA ${L(p.ch.A.en)} · IN1 ${L(p.ch.A.in1)} · IN2 ${L(p.ch.A.in2)}`]);
      if (p.ch.B.in1 != null || p.ch.B.en != null) rows.push(['Sağ motor', `ENB ${L(p.ch.B.en)} · IN3 ${L(p.ch.B.in1)} · IN4 ${L(p.ch.B.in2)}`]);
      if (p.ir.L != null || p.ir.M != null) rows.push(['IR çizgi', `Sol ${L(p.ir.L)} · Orta ${L(p.ir.M)} · Sağ ${L(p.ir.R)}`]);
      if (p.us.trig != null) rows.push(['HC-SR04', `TRIG ${L(p.us.trig)} · ECHO ${L(p.us.echo)}`]);
      for (const [id, s] of Object.entries(p.parts)) if (['led', 'buzzer', 'hc05', 'servo', 'gripper', 'gps', 'compass', 'ina219'].includes(s.type)) rows.push([`${HW.CATALOG[s.type].short} (${id})`, Object.entries(s.pins).map(([k, v]) => `${k} ${L(v)}`).join(' · ') || '—']);
      const need = RR.CAR_TYPES[this.type].need(p);
      $('gPins').innerHTML = `${need ? `<div class="issue err"><span>✖</span>${need} — ③ Kablola aşamasına dön.</div>` : '<div class="issue ok"><span>✔</span>Araba programlanmaya hazır.</div>'}
        <p class="muted" style="font-size:12px;margin:4px 0">Kodda bu pinleri kullan (kütüphane fonksiyonları — mesafeOku(), motorlar() … — bunları otomatik bilir):</p>
        ${rows.length ? `<table class="board">${rows.map((r) => `<tr><td><b>${r[0]}</b></td><td class="mono">${r[1]}</td></tr>`).join('')}</table>` : '<div class="empty">Henüz karta bağlı kablo yok.</div>'}`;
    }

    /* ---------------- yardım (yalnızca istenince) ---------------- */
    toggleHelp(force) {
      const el = $('gHelp');
      const show = force != null ? force : el.hidden;
      el.hidden = !show;
      $('gHelpBtn').classList.toggle('on', show);
      if (!show) return;
      let h = '';
      if (this.stage === 'choose' || !this.type) h = `<h4>🚗 Araba nasıl geliştirilir?</h4><ol class="help-ol"><li><b>Araba seç:</b> hangi tür robot yapacaksın?</li><li><b>Kur:</b> tepsiden parçaları tek tek tak (önce şasi).</li><li><b>Kablola:</b> pinleri istediğin gibi bağla — yanlış kablo gerçekteki gibi çalışmaz.</li><li><b>Programla:</b> bloklar ya da Arduino C++.</li><li><b>Test et:</b> sahayı seç, dene, hedefleri tamamla.</li></ol>`;
      else if (this.stage === 'build') h = this.builder.helpHtml();
      else if (this.stage === 'wire') {
        const ids = new Set(this.hw.parts.map((p) => p.id));
        const guide = HW.STANDARD_GUIDE.filter(([a, b]) => ids.has(a.split('.')[0]) && ids.has(b.split('.')[0]));
        const ico = { err: '✖', warn: '⚠', ok: '✔', info: 'ℹ' };
        h = `<h4>🔍 Devre kontrolü</h4>${this.profile.issues.map((i) => `<div class="issue ${i.lv}"><span>${ico[i.lv]}</span>${i.t}</div>`).join('')}
          <details class="guide"><summary>📘 Önerilen bağlantı rehberi (ipucu)</summary><table class="board">${guide.map(([a, b]) => `<tr><td class="mono">${a}</td><td>→</td><td class="mono">${b}</td></tr>`).join('') || '<tr><td>Önce parçaları tak.</td></tr>'}</table>
          <p class="muted" style="font-size:11.5px">Bu sadece bir öneri — başka pinler de kullanabilirsin (ENA/ENB için ~PWM pinleri).</p></details>`;
      } else if (this.stage === 'program') h = `<h4>⌨️ Komutlar</h4><div class="help-grid mono">${RR.API_DOC.map(([c, d]) => (d ? `<code>${c}</code><span>${d}</span>` : `<b class="help-sep">${c}</b>`)).join('')}</div><p class="muted" style="font-size:11.5px">"Örnek" düğmesi bu araba türü için çalışan bir başlangıç programı yükler.</p>`;
      else h = `<h4>🧪 Test</h4><div class="tip">Saha seç → ▶ TEST ET. Hedefler sağda otomatik işaretlenir.</div>${this.type === 'command' ? '<div class="tip">Kumanda: ok tuşları / WASD (bırakınca S). Komutlar ancak HC-05 doğru kabloluysa arabaya ulaşır.</div>' : ''}<div class="tip">Araba hareket etmiyorsa: Seri Monitör'deki ⚠ mesajlarına bak, ③ Kablola aşamasında devre kontrolünü aç.</div>`;
      $('gHelpBody').innerHTML = h;
    }

    toRace() {
      if (!confirm('Bu araba (devre + program) yarış arabası olarak seçilsin mi?')) return;
      if (this.codeLoaded) this.save();
      if (!this.app.prep.choose(this.pkey)) return;
      RR.toast('🏁 Araban yarış pistine aktarıldı!', 'ok');
    }

    /* ---------------- program ---------------- */
    loadCode() {
      const T = RR.CAR_TYPES[this.type];
      const mode = S.get('g_mode_' + this.pkey, 'blocks');
      if (this.ws) {
        this.setSync(mode !== 'code');
        this.loadBlocks(S.get('g_blocks_' + this.pkey, null) || T.blocks());
        this.blocksLoaded = true;
      }
      if (mode === 'code' || !this.ws) this.editor.set(S.get('g_code_' + this.pkey, '') || this.editor.value);
      this.codeLoaded = !!this.ws || !!this.editor.value;
      $('gLines').textContent = `${RR.countLines(this.editor.value)} satır`;
    }
    loadBlocks(json) {
      this._loading = true;
      try { this.ws.clear(); Blockly.serialization.workspaces.load(json, this.ws); } catch (e) { this.ws.clear(); }
      this._loading = false;
      if (this.sync) this.regenerate();
    }
    regenerate() { this.editor.set(RR.generateCode(this.ws, RR.CAR_TYPES[this.type].name)); this.save(); }
    save() { if (!this.pkey) return; RR.Projects.touch(this.pkey); S.set('g_code_' + this.pkey, this.editor.value); $('gLines').textContent = `${RR.countLines(this.editor.value)} satır`; }
    setSync(on) {
      this.sync = on;
      $('gManual').hidden = on;
      $('gSync').textContent = on ? 'Bloklar → Kod' : 'Elle kod';
      $('gSync').classList.toggle('off', !on);
      if (this.type) S.set('g_mode_' + this.pkey, on ? 'blocks' : 'code');
    }

    /* ---------------- test ---------------- */
    renderFields() {
      $('gFields').innerHTML = '<span class="slot-title">Test sahası:</span>' + Object.values(RR.FIELDS).map((f) => {
        const fit = f.type === this.type;
        return `<button class="field-chip ${f.id === this.fieldId ? 'on' : ''} ${fit ? 'fit' : ''}" data-field="${f.id}" title="${f.desc}">${f.icon} ${f.short}${fit ? ' <i>✔ uygun</i>' : ''}</button>`;
      }).join('') + '<a class="field-chip design" href="#/saha">➕ Kendi sahanı tasarla</a>';
      document.querySelectorAll('[data-field]').forEach((b) => (b.onclick = () => { this.fieldId = b.dataset.field; S.set('g_field_' + this.pkey, this.fieldId); this.renderFields(); this.buildWorld(); }));
    }
    buildWorld() {
      if (!RR.FIELDS[this.fieldId]) this.fieldId = RR.CAR_TYPES[this.type].field;
      const field = RR.FIELDS[this.fieldId];
      const world = (this.world = new RR.World(field));
      const car = (this.car = new RR.Car(RR.TEAMS[0], world, 0, this.hw, this.profile));
      car.active = true;
      car.label = `${RR.CAR_TYPES[this.type].icon} ${RR.CAR_TYPES[this.type].name}`;
      world.cars.push(car);
      world.on('hit', (c, what) => this.log(`⚠ Çarpışma (${what})! Toplam ${c.collisions}`, 'warn'));
      world.on('lap', (c, lap) => this.log(`🏁 Tur ${lap}/${world.laps}`, 'sys'));
      world.on('rule', (c, text, cls) => { this.log(text, cls); if (cls === 'warn') RR.toast(text, 'err'); });
      world.on('dq', (c, why) => { this.log(`⛔ Diskalifiye: ${why}`, 'err'); RR.toast(`⛔ Diskalifiye: ${why}`, 'err'); this.onDone(); });
      world.on('checkpoint', (c, n) => { this.log(`🎯 Hedef ${n}/${world.checkpoints.length} alındı!`, 'sys'); RR.toast(`🎯 Hedef ${n}/${world.checkpoints.length}`, 'ok'); });
      world.on('finish', () => this.onDone(true));
      world.on('runtimeError', (c, msg, line) => this.log(`✖ Çalışma hatası${line ? ` (satır ${line})` : ''}: ${msg}`, 'err'));
      this.renderer.setWorld(world);
      this.renderer.selected = car;
      this.renderer._snap = true;
      this.state = 'idle';
      $('gFinish').hidden = true;
      $('gFieldName').textContent = `${field.icon} ${field.name}`;
      $('gPadWrap').hidden = !['command', 'kargo', 'ika'].includes(this.type);
      this.prepare();
      this.renderGoals();
    }
    prepare() {
      const car = this.car, world = this.world;
      world.time = 0;
      if (world.gate) world.gate.lift = 0;
      car.setHardware(this.hw, this.profile);
      car.reset();
      car.serialVer = (car.serialVer || 0) + 1;
      this.serialIn.length = 0;
      this.done = new Set();
      const res = RR.compile(this.editor.value);
      if (res.error) { this.log('✖ Derleme hatası: ' + res.error, 'err'); return false; }
      const dev = {
        get hal() { return car.hal; }, get profile() { return car.profile; },
        time: () => world.time, readUS: () => car.sensors.us, readLine: (k) => car.sensors['ir' + k], env: () => 0,
        get servos() { return car.servos; }, lcd: { lines: [] }, serialIn: this.serialIn, onError: (m, l) => world.emit('runtimeError', car, m, l),
        energy: () => car.energy,
        nav: () => {
          const cp = world.checkpoints[car.cp];
          if (!cp) return { a: 0, d: 0 };
          let a = Math.atan2(cp.y - car.y, cp.x - car.x) - car.th;
          while (a > Math.PI) a -= Math.PI * 2;
          while (a < -Math.PI) a += Math.PI * 2;
          return { a: (a * 180) / Math.PI, d: Math.hypot(cp.x - car.x, cp.y - car.y) };
        },
      };
      this.zs = world.zones.map(() => ({ t: 0, done: false }));
      this.delivered = 0; this.cargoLeft = 3; this.gripClosed = false;
      car.runtime = RR.createRuntime(res, dev, (t, cls) => this.log(t, cls));
      return true;
    }
    start() {
      if (this.state === 'running') return;
      if (this.state === 'paused') { this.state = 'running'; return; }
      $('gFinish').hidden = true;
      if (!RR.countLines(this.editor.value) || !/loop\s*\(/.test(this.editor.value)) {
        RR.toast('Önce ④ Programla aşamasında arabanı programla (bloklar ya da "Örnek").', 'err');
        const b = document.querySelector('[data-stage=program]'); b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse');
        return;
      }
      if (!this.prepare()) { RR.toast('Derleme hatası — ④ Programla aşamasına dön', 'err'); return; }
      const need = RR.CAR_TYPES[this.type].need(this.profile);
      if (!this.profile.power.brain) RR.toast('⚡ Arabaya güç gelmiyor — ③ Kablola aşamasına bak', 'err');
      else if (need) RR.toast('Uyarı: ' + need, 'err');
      this.state = 'running';
      this.log(`▶ Test başladı: ${RR.FIELDS[this.fieldId].name}`, 'sys');
    }
    reset() { this.state = 'idle'; $('gFinish').hidden = true; this.prepare(); this.log('↺ Araba başlangıçta.', 'sys'); this.renderGoals(); }
    btOk() { return Object.values(this.profile.parts).some((s) => s.type === 'hc05' && s.ok && s.pins.TXD != null); }
    cmd(ch, quiet) {
      if (this.state !== 'running') { if (!quiet) RR.toast('Önce ▶ TEST ET\'e bas', ''); return; }
      if (!this.btOk()) { if (!quiet) RR.toast('📡 HC-05 Bluetooth takılı/kablolu değil — komut arabaya ulaşmadı.', 'err'); return; }
      this.serialIn.push(ch);
      if (this.serialIn.length > 20) this.serialIn.shift();
      this.log(`📱 > ${ch}`, 'cmd');
    }
    log(text, cls) {
      const c = this.car;
      if (!c) return;
      c.serial.push({ t: this.world.time, text, cls });
      if (c.serial.length > 300) c.serial.splice(0, 100);
      c.serialVer++;
    }
    onDone() {
      if (this.state === 'done') return;
      this.state = 'done';
      this.checkGoals();
      const c = this.car, w = this.world;
      const g = GOALS[RR.FIELDS[this.fieldId].type];
      const n = this.done.size;
      $('gFinishTitle').textContent = n === g.length ? 'Mükemmel! Tüm hedefler tamam 🏅' : `Test bitti — ${n}/${g.length} hedef`;
      $('gFinishText').innerHTML = `Süre <b class="mono">${RR.fmtTime(c.finishTime || w.time)}</b> · Yol <b>${(c.odo / 100).toFixed(1)} m</b> · ${c.collisions} çarpışma · Ort. hız ${(c.stats.sumV / Math.max(1, c.stats.n)).toFixed(1)} cm/s · 🔋 ${c.energy.toFixed(0)} J${this.world.zones.some((z) => z.kind === 'drop') ? ` · 📦 ${this.delivered}/3 kargo` : ''}`;
      if (w.room.rules) $('gFinishText').innerHTML = `${c.dq ? `<b style="color:#fca5a5">⛔ Diskalifiye: ${c.dq}</b><br>` : ''}${c.extraPen ? `Kural cezası: <b>+${c.extraPen} sn</b> · ` : ''}${c.points ? `Puan: <b>${c.points}</b><br>` : ''}` + $('gFinishText').innerHTML;
      $('gFinish').hidden = false;
      const best = S.get('g_best', {});
      const score = n * 1000 - (c.finishTime || w.time) - c.collisions * 5;
      if (!best[this.fieldId] || score > best[this.fieldId].score) { best[this.fieldId] = { score, n, t: c.finishTime || w.time, hits: c.collisions }; S.set('g_best', best); }
      const pr = S.get('g_res_' + this.pkey, null);
      if (!pr || score > pr.score) S.set('g_res_' + this.pkey, { score, n, total: g.length, t: c.finishTime || w.time, hits: c.collisions, field: this.fieldId });
      this.renderGoals();
    }
    /** TEKNOFEST sahaları: durakta bekleme, kargo alma/teslim */
    zoneStep(dt) {
      const c = this.car, w = this.world;
      w.zones.forEach((z, i) => {
        if (z.kind !== 'stop' || this.zs[i].done) return;
        if (Math.hypot(c.x - z.x, c.y - z.y) < 14 && Math.abs(c.speed) < 1.5) {
          this.zs[i].t += dt;
          if (this.zs[i].t >= 2) { this.zs[i].done = true; this.log(`🚏 Durak ${z.n}: yolcu alındı / bırakıldı`, 'sys'); RR.toast(`🚏 Durak ${z.n} tamam`, 'ok'); }
        } else this.zs[i].t = 0;
      });
      if (c.gripPin == null) return;
      const closed = c.gripAngle < 50, open = c.gripAngle > 110;
      if (closed && !this.gripClosed) {
        this.gripClosed = true;
        if (!c.carrying && this.cargoLeft > 0 && w.zoneAt('pickup', c.x, c.y)) { c.carrying = 1; this.cargoLeft--; this.log('📦 Kargo kıskaçta!', 'sys'); }
      } else if (open && this.gripClosed) {
        this.gripClosed = false;
        if (c.carrying) {
          c.carrying = 0;
          if (w.zoneAt('drop', c.x, c.y)) {
            this.delivered++;
            if (w.room.rules && w.room.rules.cargoPts) c.points += w.room.rules.cargoPts;
            this.log(`🏁 Kargo teslim edildi (${this.delivered}/3)`, 'sys'); RR.toast(`📦 Teslim ${this.delivered}/3`, 'ok');
            if (this.delivered >= 3 && !c.finished) { c.finished = true; c.finishTime = w.time; this.onDone(); }
          } else { this.cargoLeft++; this.log('⚠ Kargo yere düştü — KARGO AL alanına geri döndü.', 'warn'); }
        }
      }
    }
    renderGoals() {
      const field = RR.FIELDS[this.fieldId];
      const g = GOALS[field.type];
      const need = RR.CAR_TYPES[this.type].need(this.profile);
      const best = S.get('g_best', {})[this.fieldId];
      $('gGoals').innerHTML = `<p class="muted" style="margin:0;font-size:12px">${field.desc}</p>
        ${field.type !== this.type ? `<div class="issue warn"><span>⚠</span>Bu saha "${RR.CAR_TYPES[field.type].name}" için. Denemek serbest!</div>` : ''}
        ${!this.profile.power.brain ? '<div class="issue err"><span>✖</span>Arabaya güç gelmiyor (pil / anahtar / kablolar).</div>' : need ? `<div class="issue err"><span>✖</span>${need}.</div>` : ''}
        ${g.map((x, i) => `<div class="mission ${this.done.has(i) ? 'done' : ''}"><span>${this.done.has(i) ? '🏅' : '◯'}</span><div>${x.t.replace(/^3 turu/, `${(field.rules && field.rules.laps) || C.LAPS} turu`)}</div></div>`).join('')}
        ${field.rules ? `<div class="g-rules">${(this.world ? RR.ruleLines(this.world, field.duration) : []).map((t) => `<div>${t}</div>`).join('')}</div>` : ''}
        <div class="g-metrics"><div><span>Yol</span><b id="gmOdo">0.0 m</b></div><div><span>Ort. hız</span><b id="gmAvg">0</b></div><div><span>Çizgide</span><b id="gmLine">—</b></div><div><span>Mesafe</span><b id="gmUs">—</b></div><div><span>🔋 Enerji</span><b id="gmEn">0 J</b></div></div>
        ${best ? `<div class="muted" style="font-size:11.5px">En iyi denemen: ${best.n}/${g.length} hedef · ${RR.fmtTime(best.t)} · ${best.hits} çarpışma</div>` : ''}`;
    }
    checkGoals() {
      const g = GOALS[RR.FIELDS[this.fieldId].type];
      let ch = false;
      if (this.car.dq) return;
      g.forEach((x, i) => { if (!this.done.has(i) && x.ok(this.car, this.world, this)) { this.done.add(i); ch = true; this.log(`🏅 Hedef: ${x.t}`, 'sys'); } });
      if (ch) this.renderGoals();
    }

    frame(dt) {
      if (this.stage === 'build') return this.builder.frame(dt);
      if (this.stage === 'wire') return this.wireAsm && this.wireAsm.render(dt);
      if (this.stage !== 'test' || !this.world) return;
      const w = this.world, c = this.car, field = RR.FIELDS[this.fieldId];
      if (this.state === 'running') {
        let n = Math.round((dt * this.speedMul) / C.STEP);
        while (n-- > 0 && this.state === 'running') {
          w.step(C.STEP);
          if (w.zones.length) this.zoneStep(C.STEP);
          if (Math.floor(w.time * 10) !== Math.floor((w.time - C.STEP) * 10)) { c.history.push({ v: Math.abs(c.speed), d: c.sensors.us }); if (c.history.length > 120) c.history.shift(); }
          if ((field.duration && w.time >= field.duration) || w.time > ((field.rules && field.rules.limit) || 240)) this.onDone();
        }
        this._gt = (this._gt || 0) + dt;
        if (this._gt > 0.3) { this._gt = 0; this.checkGoals(); }
      } else if (this.state !== 'paused') c.sense();
      this.renderer.render(dt, { state: this.state === 'running' ? 'running' : 'idle', countdown: 0 });
      this.radarHud.draw(c);
      $('gTime').textContent = RR.fmtTime(c.finished ? c.finishTime : w.time) + (field.duration ? ` / ${field.duration}s` : '');
      $('gHits').textContent = c.collisions;
      $('gProg').textContent = field.open ? (w.checkpoints.length ? `${c.cp}/${w.checkpoints.length}` : `${(c.odo / 100).toFixed(1)} m`) : `${c.lap()}/${w.laps}`;
      $('gProgLbl').textContent = field.open ? (w.checkpoints.length ? 'Hedef' : 'Yol') : 'Tur';
      $('gStart').disabled = this.state === 'running';
      $('gStart').textContent = this.state === 'paused' ? '▶ DEVAM' : '▶ TEST ET';
      $('gStop').disabled = this.state !== 'running';
      const m = (id, v) => { const e = $(id); if (e) e.textContent = v; };
      m('gmOdo', (c.odo / 100).toFixed(1) + ' m');
      m('gmAvg', (c.stats.sumV / Math.max(1, c.stats.n)).toFixed(1) + ' cm/s');
      m('gmLine', field.open ? '—' : Math.round((c.stats.onLine / Math.max(1, c.stats.n)) * 100) + '%');
      m('gmEn', c.energy.toFixed(0) + ' J' + (c.inMud ? ' 🟤' : ''));
      m('gmUs', c.profile.us.ok ? Math.round(c.sensors.us) + ' cm' : 'bağlı değil');
      if (c.serialVer !== this._sv) {
        this._sv = c.serialVer;
        const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
        const el = $('gSerial');
        el.innerHTML = c.serial.slice(-150).map((l) => `<div class="${l.cls || ''}"><span class="t">${RR.fmtTime(l.t)}</span>${esc(l.text)}</div>`).join('');
        el.scrollTop = el.scrollHeight;
      }
    }
  };
})();
