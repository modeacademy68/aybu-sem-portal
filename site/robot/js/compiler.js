/* RoboRace Academy — Arduino C++ alt kümesini JavaScript'e çeviren mini derleyici + çalışma zamanı.
   setup()/loop() ve kullanıcı fonksiyonları generator'a dönüşür; delay(ms) bir "yield" olur.
   Tüm pin işlemleri kablolamaya (HAL) gider: yanlış kablo = gerçekteki gibi çalışmayan devre. */
(function () {
  const RR = (window.RR = window.RR || {});
  const C = RR.CONST;

  const TYPES = '(?:unsigned\\s+long|unsigned\\s+int|long\\s+int|void|int|float|long|double|bool|boolean|byte|char|String|uint8_t|int16_t|uint16_t|int32_t|uint32_t|word|short)';

  RR.API_DOC = [
    ['— Araba kütüphanesi —', ''],
    ['mesafeOku()', 'HC-SR04 mesafesi (cm). Sensör kablolu değilse 0.'],
    ['kiskac(açı)', 'Kargo kıskacı (servo): 30 = kapat/tut, 150 = aç/bırak. Kapanması zaman alır → delay(300)'],
    ['hedefYonu()', 'GPS + pusula: sıradaki keşif noktası kaç derece sağda (+) / solda (−). GPS ve Pusula modülü takılı ve kablolu olmalı'],
    ['hedefMesafe()', 'GPS: sıradaki keşif noktasına uzaklık (cm)'],
    ['enerjiOku()', 'INA219 güç sensörü: şimdiye kadar harcanan enerji (Joule). Pil hattına seri bağlı olmalı'],
    ['kafaCevir(açı)', 'Radar kafayı (servo + HC-SR04) çevir: 0 = sağ, 90 = ileri, 180 = sol. Dönmesi zaman alır → delay(300)'],
    ['cizgiSol() / cizgiOrta() / cizgiSag()', 'IR çizgi sensörü: siyahta 1'],
    ['motorlar(sol, sag)', 'İki motor hızı −255…255 (sürücü pinleri üzerinden)'],
    ['ileri(h) / geri(h) / solaDon(h) / sagaDon(h) / dur()', 'Hazır hareketler'],
    ['— Arduino çekirdeği —', ''],
    ['pinMode(p, OUTPUT) / digitalWrite(p, HIGH)', 'Dijital çıkış (LED, IN1…)'],
    ['analogWrite(p, 0…255)', 'PWM (~3,5,6,9,10,11): LED parlaklığı, ENA hız'],
    ['digitalRead(p) / analogRead(A0)', 'Buton, IR, LDR, potansiyometre …'],
    ['pulseIn(ECHO_PIN, HIGH)', 'HC-SR04 yankı süresi (µs) → cm = süre / 58'],
    ['delay(ms) / millis()', 'Bekleme ve zaman'],
    ['tone(p, frekans, süre) / noTone(p)', 'Buzzer'],
    ['Servo s; s.attach(9); s.write(90);', 'Servo motor açısı'],
    ['LiquidCrystal_I2C lcd(0x27,16,2); lcd.init(); lcd.setCursor(0,0); lcd.print("Merhaba");', 'LCD ekran'],
    ['DHT dht(4, DHT11); dht.readTemperature();', 'Sıcaklık / nem'],
    ['Serial.begin(9600); Serial.println(x);', 'Seri Monitör'],
    ['Serial.available() / Serial.read()', 'Kumandadan / Bluetooth modülünden gelen komut harfi (F, B, L, R, S)'],
    ['Kablodan gelen sabitler', 'TRIG_PIN, ECHO_PIN, ENA, ENB, IN1…IN4, IR_SOL, IR_ORTA, IR_SAG, LED_PIN'],
  ];

  function stripComments(src) {
    return src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/\/\/[^\n]*/g, '');
  }
  function matchParen(src, open) {
    let depth = 1, i = open + 1;
    while (i < src.length && depth > 0) {
      const c = src[i];
      if (c === '"' || c === "'") { const q = c; i++; while (i < src.length && src[i] !== q) { if (src[i] === '\\') i++; i++; } }
      else if (c === '(') depth++;
      else if (c === ')') depth--;
      i++;
    }
    return depth === 0 ? i - 1 : -1;
  }
  function wrapCalls(src, name, make) {
    const re = new RegExp('\\b' + name + '\\s*\\(', 'g');
    let out = '', last = 0, m;
    while ((m = re.exec(src))) {
      const start = m.index;
      const before = src.slice(Math.max(0, start - 12), start);
      if (/function\*\s*$/.test(before) || /\.\s*$/.test(before) || /new\s+$/.test(before)) continue;
      const open = re.lastIndex - 1;
      const close = matchParen(src, open);
      if (close < 0) break;
      const args = wrapCalls(src.slice(open + 1, close), name, make);
      out += src.slice(last, start) + make(args);
      last = close + 1;
      re.lastIndex = close + 1;
    }
    return out + src.slice(last);
  }
  function injectGuards(src) {
    let out = '', i = 0, m;
    const re = /\b(while|for)\s*\(/g;
    while ((m = re.exec(src))) {
      const close = matchParen(src, re.lastIndex - 1);
      if (close < 0) break;
      let j = close + 1;
      while (j < src.length && /\s/.test(src[j])) j++;
      if (src[j] === '{') { out += src.slice(i, j + 1) + ' __g();'; i = j + 1; }
      re.lastIndex = close + 1;
    }
    return (out + src.slice(i)).replace(/\bdo\s*\{/g, 'do { __g();');
  }

  function translate(source) {
    let s = stripComments(source);
    s = s.replace(/^[ \t]*#include[^\n]*/gm, '');
    s = s.replace(/^[ \t]*#define[ \t]+(\w+)[ \t]+([^\n]+)/gm, 'const $1 = $2;');
    s = s.replace(/\b(Servo|LiquidCrystal_I2C|DHT)\s+(\w+)\s*(?:\(([^)]*)\))?\s*;/g, 'let $2 = new $1($3);');
    const fnNames = [];
    const fnRe = new RegExp('\\b(?:static\\s+)?' + TYPES + '\\s+(\\w+)\\s*\\(([^)]*)\\)\\s*\\{', 'g');
    s = s.replace(fnRe, (m, name, params) => {
      fnNames.push(name);
      const ps = params.split(',').map((p) => p.trim()).filter((p) => p && p !== 'void').map((p) => p.replace(/=.*$/, '').trim().split(/\s+/).pop().replace(/[\[\]&*]/g, ''));
      return `function* ${name}(${ps.join(', ')}) {`;
    });
    s = s.replace(new RegExp('\\(\\s*' + TYPES + '\\s*\\)', 'g'), '');
    s = s.replace(new RegExp('\\b(?:const\\s+)?' + TYPES + '\\s+(\\w+)\\s*\\[\\s*\\w*\\s*\\]\\s*=\\s*\\{([^}]*)\\}', 'g'), 'let $1 = [$2]');
    s = s.replace(new RegExp('\\b(?:const\\s+)?' + TYPES + '\\s+(\\w+)\\s*\\[\\s*(\\w+)\\s*\\]\\s*;', 'g'), 'let $1 = new Array($2).fill(0);');
    s = s.replace(new RegExp('\\b(?:static\\s+)?(?:const\\s+)?(?:volatile\\s+)?' + TYPES + '\\s+(?=[A-Za-z_])', 'g'), 'let ');
    s = s.replace(/\blet\s+(\w+)\s*;/g, 'let $1 = 0;');
    s = s.replace(/\blet\s+(\w+)\s*,\s*(\w+)\s*;/g, 'let $1 = 0, $2 = 0;');
    for (const name of fnNames) s = wrapCalls(s, name, (args) => `(yield* ${name}(${args}))`);
    s = wrapCalls(s, 'delay', (args) => `(yield (${args || 0}))`);
    s = wrapCalls(s, 'delayMicroseconds', (args) => `(yield ((${args || 0}) / 1000))`);
    s = injectGuards(s);
    const declared = new Set(fnNames);
    for (const m of s.matchAll(/\b(?:let|const|var)\s+([A-Za-z_]\w*)/g)) declared.add(m[1]);
    return { js: s, declared };
  }

  const API_NAMES = [
    'mesafeOku', 'ultrasonikOku', 'kafaCevir', 'kiskac', 'hedefYonu', 'hedefMesafe', 'enerjiOku', 'cizgiSol', 'cizgiOrta', 'cizgiSag', 'motorlar', 'motorSol', 'motorSag', 'ileri', 'geri', 'solaDon', 'sagaDon', 'dur',
    'millis', 'micros', 'Serial', 'HIGH', 'LOW', 'INPUT', 'OUTPUT', 'INPUT_PULLUP', 'LED_BUILTIN',
    'A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7',
    'TRIG_PIN', 'ECHO_PIN', 'ENA', 'ENB', 'IN1', 'IN2', 'IN3', 'IN4', 'IR_SOL', 'IR_ORTA', 'IR_SAG', 'LED_PIN',
    'pinMode', 'digitalWrite', 'digitalRead', 'analogRead', 'analogWrite', 'pulseIn', 'tone', 'noTone',
    'Servo', 'LiquidCrystal_I2C', 'DHT', 'DHT11', 'DHT22',
    'random', 'randomSeed', 'abs', 'min', 'max', 'sqrt', 'pow', 'sq', 'sin', 'cos', 'round', 'floor', 'ceil', 'constrain', 'map', 'PI',
    '__g', 'window', 'document', 'globalThis', 'fetch',
  ];

  /** Gerçek Arduino derleyicisi gibi eksik noktalı virgülü bulur. Emin olmadığı yerde sessiz kalır (doğru koda hata demesin). */
  function findMissingSemicolon(src) {
    // yorumları ve yazıları maskele; satır numaraları korunur
    let m = '';
    for (let i = 0; i < src.length; i++) {
      const c = src[i], n = src[i + 1];
      if (c === '/' && n === '/') { while (i < src.length && src[i] !== '\n') i++; m += '\n'; continue; }
      if (c === '/' && n === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') m += '\n'; i++; } i++; continue; }
      if (c === '"' || c === "'") {
        i++;
        while (i < src.length && src[i] !== c && src[i] !== '\n') { if (src[i] === '\\') i++; i++; }
        m += '\x01';
        if (src[i] === '\n') m += '\n';
        continue;
      }
      m += c;
    }
    const lines = m.split('\n'), orig = src.split('\n');
    const report = (ln) => `Satır ${ln + 1}: satırın sonunda noktalı virgül ( ; ) eksik → ${orig[ln].trim().slice(0, 60)}`;
    const nextCode = (from) => { for (let j = from + 1; j < lines.length; j++) { const t = lines[j].trim(); if (t && t[0] !== '#') return t; } return ''; };
    const TYPE_ONLY = /^(?:(?:unsigned|signed|const|static|volatile|inline|long|short|int|void|char|byte|bool|boolean|float|double|String|word|size_t|u?int(?:8|16|32)_t)\s*\**\s*)+$/;
    let paren = 0, prev = '', prevLine = 0, macro = false;
    const braces = [];
    for (let ln = 0; ln < lines.length; ln++) {
      const t = lines[ln].trim();
      if (macro) { macro = t.endsWith('\\'); continue; }
      if (t[0] === '#') { macro = t.endsWith('\\'); continue; }
      if (!t) continue;
      for (let k = 0; k < t.length; k++) {
        const ch = t[k];
        if (ch === '(' || ch === '[') paren++;
        else if (ch === ')' || ch === ']') paren = Math.max(0, paren - 1);
        else if (ch === '{') {
          const init = prev === '=' || prev === ',' || prev === '(' || (prev === '{' && braces[braces.length - 1] === 'init') || /\breturn\s*$/.test(t.slice(0, k));
          braces.push(init ? 'init' : 'block');
        } else if (ch === '}') {
          // { ... foo() }  → kapanış parantezinden önce ; olmalı
          if (braces.pop() === 'block' && paren === 0 && prev && !';{}:'.includes(prev) && prevLine === ln) return report(ln);
        }
        if (!/\s/.test(ch)) { prev = ch; prevLine = ln; }
      }
      if (paren !== 0 || braces[braces.length - 1] === 'init') continue;
      // if (...) / for (...) / else gibi başlıkları soy, geriye kalan komuta bak
      let body = t;
      for (;;) {
        const s = body.replace(/^\}\s*/, '');
        const w = s.match(/^(?:else|do)\b\s*/);
        if (w) { body = s.slice(w[0].length); continue; }
        const c = s.match(/^(?:if|for|while|switch)\b\s*\(/);
        if (!c) { body = s; break; }
        let d = 0, e = -1;
        for (let k = c[0].length - 1; k < s.length; k++) { if (s[k] === '(') d++; else if (s[k] === ')' && --d === 0) { e = k; break; } }
        if (e < 0) { body = ''; break; }
        body = s.slice(e + 1).trim();
      }
      if (!body) continue;
      const last = body[body.length - 1];
      if (';{},:\\'.includes(last) || '*/%&|^=<>?!~(.['.includes(last)) continue;
      if ((last === '+' || last === '-') && !/(\+\+|--)$/.test(body)) continue;
      if (TYPE_ONLY.test(body) || /^(?:struct|class|enum|union|namespace|template|typedef|public|private)\b/.test(body)) continue;
      const next = nextCode(ln);
      if (next[0] === '{' || /^[-+*/%&|^=<>?:,.)\](]/.test(next) || (last === '\x01' && next[0] === '\x01')) continue;
      return report(ln);
    }
    return null;
  }

  RR.compile = function (source) {
    const semi = findMissingSemicolon(source);
    if (semi) return { error: semi };
    let tr;
    try { tr = translate(source); } catch (e) { return { error: 'Çeviri hatası: ' + e.message }; }
    if (!/function\*\s+loop\s*\(/.test(tr.js)) return { error: 'loop() fonksiyonu bulunamadı. Arduino programı "void loop() { ... }" içermeli.' };
    const params = API_NAMES.filter((n) => !tr.declared.has(n));
    const body = '"use strict";\n' + tr.js + '\nreturn { setup: typeof setup === "function" ? setup : null, loop: loop };';
    let factory;
    try { factory = new Function(...params, body); } // eslint-disable-line no-new-func
    catch (e) { return { error: 'Sözdizimi hatası: ' + turkishHint(e.message), js: tr.js }; }
    return { factory, params, js: tr.js };
  };

  function turkishHint(msg) {
    if (/Unexpected end of input/.test(msg)) return msg + ' — bir "}" ya da ")" eksik olabilir.';
    if (/Unexpected token '\}'/.test(msg)) return msg + ' — fazladan "}" var ya da bir ifade yarım kalmış.';
    if (/Unexpected identifier/.test(msg)) return msg + ' — noktalı virgül ya da operatör eksik olabilir.';
    if (/already been declared/.test(msg)) return msg + ' — aynı isimde iki değişken tanımlanmış.';
    return msg;
  }

  /** dev: { hal, profile, hw, time(), readUS(), readLine(k), env(partId), lcd, servos, onTone } */
  RR.createRuntime = function (compiled, dev, log) {
    let guard = 0, lineBuf = '';
    const P = () => dev.profile;
    const H = () => dev.hal;
    const warnOnce = (k, msg) => { const h = H(); if (!h.warned.has(k)) { h.warned.add(k); log('⚠ ' + msg, 'warn'); } };
    const fmt = (x) => (typeof x === 'number' && !Number.isInteger(x) ? x.toFixed(2) : String(x));
    const board = () => P().board || { aBase: 14, aCount: 6 };
    const aPin = (p) => { const b = board(); return b.aBase > 0 && p >= 0 && p < b.aCount ? b.aBase + p : p; };
    const partsOf = (type) => Object.entries(P().parts).filter(([, s]) => s.type === type);
    const inputFor = (pin, analog) => {
      for (const [id, st] of Object.entries(P().parts)) {
        if (!st.ok && st.type !== 'button') continue;
        const v = dev.env(id);
        switch (st.type) {
          case 'button': if (st.ok && st.pin === pin) return analog ? (v ? 1023 : 0) * (st.mode === 'high' ? 1 : 0) : st.mode === 'high' ? (v ? 1 : 0) : v ? 0 : 1; break;
          case 'pot': case 'soil': if (st.pins.OUT === pin || st.pins.AO === pin) return analog ? Math.round(v) : v > 511 ? 1 : 0; break;
          case 'ldr': if (st.pins.AO === pin) return analog ? Math.round(v + (Math.random() - 0.5) * 6) : 0; if (st.pins.DO === pin) return v < 400 ? 1 : 0; break;
          case 'sound': if (st.pins.AO === pin) return analog ? Math.round(v) : 0; if (st.pins.DO === pin) return v > 500 ? 1 : 0; break;
          case 'irobs': if (st.pins.OUT === pin) return v ? 0 : 1; break;
          default:
        }
      }
      const ir = P().ir;
      if (ir.ok) for (const k of ['L', 'M', 'R']) if (ir[k] === pin) { const on = dev.readLine(k); return analog ? (on ? 880 + Math.floor(Math.random() * 60) : 60 + Math.floor(Math.random() * 40)) : on; }
      return analog ? 0 : H().level(pin) > 0 ? 1 : 0;
    };
    const lineRead = (k, name) => {
      const ir = P().ir;
      if (!ir.ok || ir[k] == null) { warnOnce('ir' + k, `${name}(): IR sensör ${k} çıkışı bağlı/beslenmiyor → 0. Devre ekranında kabloları kontrol et.`); return 0; }
      return dev.readLine(k);
    };
    const motors = (l, r) => {
      const a = H().setMotor('motorL', l), b = H().setMotor('motorR', r);
      if (!a || !b) warnOnce('mot', 'motorlar(): sürücü (L298N) pinleri ya da motor kabloları eksik — motor(lar) dönmeyebilir.');
    };

    class Servo {
      constructor() { this.pin = null; this.a = 90; }
      attach(p) { this.pin = p; dev.servos[p] = this.a; }
      write(a) { this.a = Math.max(0, Math.min(180, Number(a) || 0)); if (this.pin != null) dev.servos[this.pin] = this.a; }
      read() { return this.a; }
      detach() { this.pin = null; }
      attached() { return this.pin != null; }
    }
    class LiquidCrystal_I2C {
      constructor(addr, cols = 16, rows = 2) { this.cols = cols; this.rows = rows; this.cx = 0; this.cy = 0; dev.lcd.lines = Array.from({ length: rows }, () => ' '.repeat(cols)); }
      init() { dev.lcd.on = true; } begin() { dev.lcd.on = true; }
      backlight() { dev.lcd.light = true; } noBacklight() { dev.lcd.light = false; }
      clear() { dev.lcd.lines = dev.lcd.lines.map(() => ' '.repeat(this.cols)); this.cx = 0; this.cy = 0; }
      home() { this.cx = 0; this.cy = 0; }
      setCursor(c, r) { this.cx = c | 0; this.cy = Math.min(this.rows - 1, r | 0); }
      print(x) {
        const s = fmt(x);
        const L = dev.lcd.lines[this.cy] || '';
        dev.lcd.lines[this.cy] = (L.slice(0, this.cx) + s + L.slice(this.cx + s.length)).slice(0, this.cols).padEnd(this.cols, ' ');
        this.cx += s.length;
      }
    }
    class DHT {
      constructor(pin, type) { this.pin = pin; this.type = type; }
      begin() {}
      part() { return partsOf('dht11').find(([, s]) => s.ok && s.pins.DATA === this.pin); }
      readTemperature() { const p = this.part(); if (!p) { warnOnce('dht', `DHT: ${this.pin} pinine bağlı DHT sensörü yok → NaN`); return NaN; } return Math.round(dev.env(p[0]) * 10) / 10; }
      readHumidity() { const p = this.part(); return p ? Math.round(55 - dev.env(p[0]) * 0.6) : NaN; }
    }

    const pr = P();
    const api = {
      mesafeOku: () => { if (!P().us.ok) { warnOnce('us', 'mesafeOku(): HC-SR04 bağlı/beslenmiyor → 0 döndü. Devre ekranında kabloları kontrol et.'); return 0; } return Math.round(dev.readUS()); },
      ultrasonikOku: () => api.mesafeOku(),
      kafaCevir: (aci) => {
        const sv = Object.values(P().parts).find((st) => st.type === 'servo' && st.ok && st.pins.SIG != null);
        if (!sv) { warnOnce('radar', 'kafaCevir(): radar servosu takılı/kablolu değil (SIG → bir pin, VCC → 5V, GND → GND).'); return; }
        dev.servos[sv.pins.SIG] = Math.max(0, Math.min(180, Number(aci) || 0));
      },
      kiskac: (aci) => {
        const sv = Object.values(P().parts).find((st) => st.type === 'gripper' && st.ok && st.pins.SIG != null);
        if (!sv) { warnOnce('grip', 'kiskac(): Servo Kıskaç Kiti takılı/kablolu değil (SIG → A3, VCC → 5V, GND → GND).'); return; }
        dev.servos[sv.pins.SIG] = Math.max(0, Math.min(180, Number(aci) || 0));
      },
      hedefYonu: () => {
        const ps = Object.values(P().parts);
        if (!ps.some((st) => st.type === 'gps' && st.ok)) { warnOnce('gps', 'hedefYonu(): GPS modülü takılı/kablolu değil (TX → A1, VCC → 5V, GND → GND) → 0'); return 0; }
        if (!ps.some((st) => st.type === 'compass' && st.ok)) { warnOnce('cmp', 'hedefYonu(): Pusula modülü yok ya da I2C (SDA → A4, SCL → A5) bağlı değil → araç yönünü bilemez, 0'); return 0; }
        return dev.nav ? Math.round(dev.nav().a) : 0;
      },
      hedefMesafe: () => {
        if (!Object.values(P().parts).some((st) => st.type === 'gps' && st.ok)) { warnOnce('gps2', 'hedefMesafe(): GPS modülü takılı/kablolu değil → 0'); return 0; }
        return dev.nav ? Math.round(dev.nav().d) : 0;
      },
      enerjiOku: () => {
        const s = Object.values(P().parts).find((st) => st.type === 'ina219');
        if (!s || !s.ok) { warnOnce('ina', 'enerjiOku(): INA219 güç sensörü takılı değil ya da I2C (SDA → A4, SCL → A5) bağlı değil → 0'); return 0; }
        if (!s.measuring) { warnOnce('ina2', 'enerjiOku(): INA219 pil hattına seri bağlı değil, akım geçmiyor → 0'); return 0; }
        return dev.energy ? Math.round(dev.energy() * 10) / 10 : 0;
      },
      cizgiSol: () => lineRead('L', 'cizgiSol'), cizgiOrta: () => lineRead('M', 'cizgiOrta'), cizgiSag: () => lineRead('R', 'cizgiSag'),
      motorlar: motors,
      motorSol: (v) => { if (!H().setMotor('motorL', v)) warnOnce('mot', 'motorSol(): sol motor sürücüye tam bağlı değil.'); },
      motorSag: (v) => { if (!H().setMotor('motorR', v)) warnOnce('mot', 'motorSag(): sağ motor sürücüye tam bağlı değil.'); },
      ileri: (h = 180) => motors(h, h), geri: (h = 180) => motors(-h, -h),
      solaDon: (h = 180) => motors(-h, h), sagaDon: (h = 180) => motors(h, -h), dur: () => motors(0, 0),
      millis: () => Math.floor(dev.time() * 1000), micros: () => Math.floor(dev.time() * 1e6),
      Serial: {
        begin() {},
        available: () => (dev.serialIn ? dev.serialIn.length : 0),
        read: () => (dev.serialIn && dev.serialIn.length ? dev.serialIn.shift() : -1),
        readString: () => { const q = dev.serialIn || []; const r = q.join(''); q.length = 0; return r; },
        print(x = '') { lineBuf += fmt(x); if (lineBuf.length > 500) { log(lineBuf); lineBuf = ''; } },
        println(x = '') { log(lineBuf + fmt(x)); lineBuf = ''; },
      },
      HIGH: 1, LOW: 0, INPUT: 0, OUTPUT: 1, INPUT_PULLUP: 2, LED_BUILTIN: 13,
      A0: 0, A1: 1, A2: 2, A3: 3, A4: 4, A5: 5, A6: 6, A7: 7,
      TRIG_PIN: pr.us.trig ?? -1, ECHO_PIN: pr.us.echo ?? -1,
      ENA: pr.ch.A.en === 'J' ? -1 : pr.ch.A.en ?? -1, ENB: pr.ch.B.en === 'J' ? -1 : pr.ch.B.en ?? -1,
      IN1: pr.ch.A.in1 ?? -1, IN2: pr.ch.A.in2 ?? -1, IN3: pr.ch.B.in1 ?? -1, IN4: pr.ch.B.in2 ?? -1,
      IR_SOL: pr.ir.L ?? -1, IR_ORTA: pr.ir.M ?? -1, IR_SAG: pr.ir.R ?? -1,
      LED_PIN: (partsOf('led').map(([, s]) => s.pins['+']).find((v) => v != null)) ?? 13,
      pinMode() {},
      digitalWrite: (p, v) => H().digitalWrite(p, v),
      analogWrite: (p, v) => H().analogWrite(p, v),
      digitalRead: (p) => inputFor(p, false),
      analogRead: (p) => inputFor(aPin(p), true),
      pulseIn: (p) => { const u = P().us; if (u.ok && p === u.echo) { const d = dev.readUS(); return d >= C.US_MAX ? 0 : Math.round(d * 58); } return 0; },
      tone: (p, f, d) => { H().tones[p] = { f: Number(f) || 0, until: d ? dev.time() + d / 1000 : Infinity }; },
      noTone: (p) => { delete H().tones[p]; },
      Servo, LiquidCrystal_I2C, DHT, DHT11: 11, DHT22: 22,
      random: (a, b) => { if (b === undefined) { b = a; a = 0; } return Math.floor(a + Math.random() * (b - a)); },
      randomSeed() {},
      abs: Math.abs, min: Math.min, max: Math.max, sqrt: Math.sqrt, pow: Math.pow, sq: (x) => x * x,
      sin: Math.sin, cos: Math.cos, round: Math.round, floor: Math.floor, ceil: Math.ceil, PI: Math.PI,
      constrain: (x, a, b) => Math.min(b, Math.max(a, x)),
      map: (x, a, b, c, d) => Math.trunc(((x - a) * (d - c)) / (b - a) + c),
      __g: () => { if (++guard > 50000) throw new Error('Sonsuz döngü! while/for içinde çıkış koşulu ya da delay() eksik olabilir.'); },
      window: undefined, document: undefined, globalThis: undefined, fetch: undefined,
    };
    const prog = compiled.factory(...compiled.params.map((n) => api[n]));
    return {
      gen: null, wait: 0, error: null, started: false,
      runSetup() {
        if (!prog.setup) return;
        const g = prog.setup();
        let r, n = 0;
        guard = 0;
        while (!(r = g.next()).done && n++ < 10000) this.wait += Math.max(0, Number(r.value) || 0) / 1000;
      },
      tick(dt) {
        if (this.error) return;
        if (!P().power.brain) { warnOnce('pwr', 'Karta güç gelmiyor — program çalışmıyor. Devre ekranında pil/anahtar/VIN bağlantısını kontrol et.'); return; }
        try {
          if (!this.started) { this.started = true; this.runSetup(); }
          if (this.wait > 0) { this.wait -= dt; return; }
          guard = 0;
          if (!this.gen) this.gen = prog.loop();
          const r = this.gen.next();
          if (r.done) this.gen = null;
          else this.wait = Math.max(0, Number(r.value) || 0) / 1000;
        } catch (e) {
          this.error = e.message || String(e);
          (dev.onError || (() => {}))(this.error, lineOf(e));
        }
      },
    };
  };

  function lineOf(e) {
    const m = /<anonymous>:(\d+):\d+/.exec((e && e.stack) || '');
    return m ? Number(m[1]) - 3 : null;
  }
  RR.countLines = (src) => (src || '').split('\n').filter((l) => l.trim() && !/^\s*\/\//.test(l)).length;
})();
