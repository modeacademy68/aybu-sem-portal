/* RoboRace Academy — Blockly blokları ve Arduino C++ kod üreteci (Türkçe). */
(function () {
  const RR = (window.RR = window.RR || {});
  const COL = { sensor: '#0ea5e9', logic: '#8b5cf6', motor: '#f97316', ctrl: '#eab308', serial: '#10b981', root: '#334155', pin: '#06b6d4', out: '#ec4899', screen: '#14b8a6' };
  let defined = false;

  RR.defineBlocks = function () {
    if (defined) return;
    defined = true;
    const PIN = (name = 'PIN', value = 13) => ({ type: 'field_number', name, value, min: 0, max: 60 });
    Blockly.defineBlocksWithJsonArray([
      { type: 'rr_setup', message0: '⚙️ setup() — başlangıçta bir kez %1 %2', args0: [{ type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }], colour: COL.root },
      { type: 'rr_loop', message0: '🔁 loop() — sürekli tekrarla %1 %2', args0: [{ type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }], colour: COL.root },
      { type: 'rr_distance', message0: '📡 Mesafe Sensörü (cm)', output: 'Number', colour: COL.sensor },
      { type: 'rr_line', message0: '⬛ Çizgi Sensörü %1 siyah görüyor', args0: [{ type: 'field_dropdown', name: 'SIDE', options: [['Sol', 'Sol'], ['Orta', 'Orta'], ['Sağ', 'Sag']] }], output: 'Boolean', colour: COL.sensor },
      { type: 'rr_millis', message0: '⏲ geçen süre (ms)', output: 'Number', colour: COL.sensor },
      { type: 'rr_number', message0: '%1', args0: [{ type: 'field_number', name: 'N', value: 0 }], output: 'Number', colour: COL.logic },
      { type: 'rr_text', message0: '“ %1 ”', args0: [{ type: 'field_input', name: 'T', text: 'merhaba' }], output: 'String', colour: COL.serial },
      { type: 'rr_compare', message0: '%1 %2 %3', args0: [{ type: 'input_value', name: 'A' }, { type: 'field_dropdown', name: 'OP', options: [['<', '<'], ['>', '>'], ['=', '=='], ['≤', '<='], ['≥', '>='], ['≠', '!=']] }, { type: 'input_value', name: 'B' }], inputsInline: true, output: 'Boolean', colour: COL.logic },
      { type: 'rr_logic', message0: '%1 %2 %3', args0: [{ type: 'input_value', name: 'A' }, { type: 'field_dropdown', name: 'OP', options: [['ve', '&&'], ['veya', '||']] }, { type: 'input_value', name: 'B' }], inputsInline: true, output: 'Boolean', colour: COL.logic },
      { type: 'rr_not', message0: 'değil %1', args0: [{ type: 'input_value', name: 'A' }], output: 'Boolean', colour: COL.logic },
      { type: 'lab_math', message0: '%1 %2 %3', args0: [{ type: 'input_value', name: 'A' }, { type: 'field_dropdown', name: 'OP', options: [['+', '+'], ['−', '-'], ['×', '*'], ['÷', '/'], ['mod', '%']] }, { type: 'input_value', name: 'B' }], inputsInline: true, output: 'Number', colour: COL.logic },
      { type: 'lab_map', message0: '%1 değerini 0–1023 → 0–%2 aralığına çevir', args0: [{ type: 'input_value', name: 'A' }, { type: 'field_number', name: 'MAX', value: 255 }], inputsInline: true, output: 'Number', colour: COL.logic },
      { type: 'rr_if', message0: 'Eğer %1 ise %2 %3', args0: [{ type: 'input_value', name: 'COND' }, { type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }], previousStatement: null, nextStatement: null, colour: COL.ctrl },
      { type: 'rr_ifelse', message0: 'Eğer %1 ise %2 %3 değilse %4 %5', args0: [{ type: 'input_value', name: 'COND' }, { type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }, { type: 'input_dummy' }, { type: 'input_statement', name: 'ELSE' }], previousStatement: null, nextStatement: null, colour: COL.ctrl },
      { type: 'rr_repeat', message0: '%1 kez tekrarla %2 %3', args0: [{ type: 'field_number', name: 'N', value: 3, min: 1, max: 100 }, { type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }], previousStatement: null, nextStatement: null, colour: COL.ctrl },
      { type: 'lab_for', message0: 'i = %1 → %2, adım %3 için %4 %5', args0: [{ type: 'field_number', name: 'FROM', value: 0 }, { type: 'field_number', name: 'TO', value: 255 }, { type: 'field_number', name: 'STEP', value: 5 }, { type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }], previousStatement: null, nextStatement: null, colour: COL.ctrl },
      { type: 'lab_i', message0: 'i', output: 'Number', colour: COL.ctrl },
      { type: 'rr_delay', message0: '⏱ Bekle %1 ms', args0: [{ type: 'field_number', name: 'MS', value: 500, min: 0, max: 60000 }], previousStatement: null, nextStatement: null, colour: COL.ctrl },
      { type: 'rr_motor', message0: '⚙ Motor Hızı  Sol %1  Sağ %2', args0: [{ type: 'field_number', name: 'L', value: 150, min: -255, max: 255 }, { type: 'field_number', name: 'R', value: 150, min: -255, max: 255 }], previousStatement: null, nextStatement: null, colour: COL.motor },
      { type: 'rr_move', message0: '%1 hız %2', args0: [{ type: 'field_dropdown', name: 'DIR', options: [['⬆ İleri git', 'ileri'], ['⬇ Geri git', 'geri'], ['↺ Sola dön', 'solaDon'], ['↻ Sağa dön', 'sagaDon']] }, { type: 'field_number', name: 'H', value: 180, min: 0, max: 255 }], previousStatement: null, nextStatement: null, colour: COL.motor },
      { type: 'rr_stop', message0: '⏹ Motorları durdur', previousStatement: null, nextStatement: null, colour: COL.motor },
      { type: 'rr_print', message0: '🖥 Seri Monitöre yaz %1', args0: [{ type: 'input_value', name: 'V' }], previousStatement: null, nextStatement: null, colour: COL.serial },
      // --- laboratuvar (pin seviyesi) ---
      { type: 'lab_dwrite', message0: '💡 pin %1 → %2', args0: [PIN(), { type: 'field_dropdown', name: 'V', options: [['YÜKSEK (yak)', 'HIGH'], ['DÜŞÜK (söndür)', 'LOW']] }], previousStatement: null, nextStatement: null, colour: COL.pin },
      { type: 'lab_awrite', message0: '🌗 PWM pin %1 değer %2', args0: [PIN('PIN', 9), { type: 'input_value', name: 'V' }], inputsInline: true, previousStatement: null, nextStatement: null, colour: COL.pin, tooltip: '0–255 (yalnızca ~ PWM pinleri)' },
      { type: 'lab_dread', message0: '🔘 dijital oku pin %1', args0: [PIN('PIN', 2)], output: 'Number', colour: COL.pin },
      { type: 'lab_aread', message0: '🎚 analog oku %1', args0: [{ type: 'field_dropdown', name: 'PIN', options: [['A0', 'A0'], ['A1', 'A1'], ['A2', 'A2'], ['A3', 'A3'], ['A4', 'A4'], ['A5', 'A5']] }], output: 'Number', colour: COL.pin },
      { type: 'lab_tone', message0: '🔊 Buzzer pin %1 frekans %2 Hz süre %3 ms', args0: [PIN('PIN', 7), { type: 'field_number', name: 'F', value: 880 }, { type: 'field_number', name: 'D', value: 200 }], previousStatement: null, nextStatement: null, colour: COL.out },
      { type: 'lab_notone', message0: '🔇 Buzzer sustur pin %1', args0: [PIN('PIN', 7)], previousStatement: null, nextStatement: null, colour: COL.out },
      { type: 'lab_servo', message0: '🦾 Servo pin %1 açı %2°', args0: [PIN('PIN', 9), { type: 'input_value', name: 'A' }], inputsInline: true, previousStatement: null, nextStatement: null, colour: COL.out },
      { type: 'lab_lcd', message0: '📟 LCD satır %1 sütun %2 yaz %3', args0: [{ type: 'field_dropdown', name: 'R', options: [['1', '0'], ['2', '1']] }, { type: 'field_number', name: 'C', value: 0, min: 0, max: 15 }, { type: 'input_value', name: 'V' }], inputsInline: true, previousStatement: null, nextStatement: null, colour: COL.screen },
      { type: 'lab_lcdclear', message0: '📟 LCD temizle', previousStatement: null, nextStatement: null, colour: COL.screen },
      { type: 'rr_grip', message0: '🦾 Kıskaç %1', args0: [{ type: 'field_dropdown', name: 'A', options: [['✊ kapat (kargoyu tut)', '30'], ['🖐 aç (kargoyu bırak)', '150']] }], previousStatement: null, nextStatement: null, colour: '#b45309', tooltip: 'Servo kıskaç. Arkasına "Bekle 300 ms" koy.' },
      { type: 'rr_navdir', message0: '🧭 hedef yönü (°)', output: 'Number', colour: '#b45309', tooltip: 'Sıradaki keşif noktası kaç derece sağda (+) / solda (−)' },
      { type: 'rr_navdist', message0: '📍 hedefe mesafe (cm)', output: 'Number', colour: '#b45309' },
      { type: 'rr_energy', message0: '🔋 harcanan enerji (J)', output: 'Number', colour: '#b45309' },
      { type: 'rr_radar', message0: '🦾 Radar kafasını çevir %1 °', args0: [{ type: 'field_dropdown', name: 'A', options: [['↻ Sağa (20)', '20'], ['⬆ İleri (90)', '90'], ['↺ Sola (160)', '160'], ['↗ Sağ çapraz (55)', '55'], ['↖ Sol çapraz (125)', '125']] }], previousStatement: null, nextStatement: null, colour: '#16a34a', tooltip: 'Servo üzerindeki HC-SR04 kafasını çevirir. Dönmesi zaman alır: arkasına "Bekle 300 ms" koy.' },
      { type: 'rr_cmd', message0: '📱 Komut geldi: %1', args0: [{ type: 'field_dropdown', name: 'C', options: [['⬆ İleri (F)', 'F'], ['⬇ Geri (B)', 'B'], ['⬅ Sol (L)', 'L'], ['➡ Sağ (R)', 'R'], ['■ Dur (S)', 'S'], ['🔊 Korna (H)', 'H']] }], output: 'Boolean', colour: '#0d9488', tooltip: 'Kumandadan / Bluetooth modülünden gelen komut harfi' },
      { type: 'lab_temp', message0: '🌡 sıcaklık (DHT pin %1)', args0: [PIN('PIN', 4)], output: 'Number', colour: COL.sensor },
    ]);
  };

  const cat = (name, colour, types) => ({ kind: 'category', name, colour, contents: types.map((t) => (typeof t === 'string' ? { kind: 'block', type: t } : { kind: 'block', ...t })) });
  const num = (n) => ({ block: { type: 'rr_number', fields: { N: n } } });
  const LOGIC = cat('Mantık', COL.logic, [{ type: 'rr_compare', inputs: { A: { block: { type: 'rr_distance' } }, B: num(20) } }, 'rr_logic', 'rr_not', { type: 'rr_number', fields: { N: 100 } }, { type: 'lab_math', inputs: { A: num(1), B: num(1) } }]);
  const CTRL = cat('Kontrol', COL.ctrl, ['rr_if', 'rr_ifelse', 'rr_repeat', 'rr_delay']);
  const SERIAL = cat('Seri Monitör', COL.serial, [{ type: 'rr_print', inputs: { V: { block: { type: 'rr_text' } } } }, 'rr_text']);
  RR.TOOLBOX = {
    kind: 'categoryToolbox',
    contents: [
      cat('Sensörler', COL.sensor, [{ type: 'rr_distance' }, { type: 'rr_line', fields: { SIDE: 'Orta' } }, { type: 'rr_line', fields: { SIDE: 'Sol' } }, { type: 'rr_line', fields: { SIDE: 'Sag' } }, 'rr_millis']),
      LOGIC, CTRL,
      cat('Motorlar', COL.motor, ['rr_motor', 'rr_move', 'rr_stop']),
      cat('Radar (Servo)', '#16a34a', [{ type: 'rr_radar', fields: { A: '20' } }, { type: 'rr_radar', fields: { A: '90' } }, { type: 'rr_radar', fields: { A: '160' } }, { type: 'rr_delay', fields: { MS: 300 } }, 'rr_distance']),
      cat('TEKNOFEST', '#b45309', [{ type: 'rr_grip', fields: { A: '30' } }, { type: 'rr_grip', fields: { A: '150' } }, 'rr_navdir', 'rr_navdist', 'rr_energy']),
      cat('Işık & Ses', COL.out, ['lab_dwrite', { type: 'lab_tone' }, 'lab_notone']),
      SERIAL,
    ],
  };
  RR.GARAGE_TOOLBOX = { kind: 'categoryToolbox', contents: [...RR.TOOLBOX.contents.slice(0, 4), cat('Kumanda', '#0d9488', [{ type: 'rr_cmd' }, { type: 'rr_cmd', fields: { C: 'B' } }, { type: 'rr_cmd', fields: { C: 'L' } }, { type: 'rr_cmd', fields: { C: 'R' } }, { type: 'rr_cmd', fields: { C: 'S' } }]), ...RR.TOOLBOX.contents.slice(4)] };
  RR.LAB_TOOLBOX = {
    kind: 'categoryToolbox',
    contents: [
      cat('Pinler', COL.pin, ['lab_dwrite', { type: 'lab_awrite', inputs: { V: num(128) } }, 'lab_dread', 'lab_aread']),
      cat('Kontrol', COL.ctrl, ['rr_if', 'rr_ifelse', 'rr_repeat', 'lab_for', 'lab_i', 'rr_delay', 'rr_millis']),
      cat('Mantık & Matematik', COL.logic, [{ type: 'rr_compare', inputs: { A: { block: { type: 'lab_aread' } }, B: num(500) } }, 'rr_logic', 'rr_not', { type: 'rr_number', fields: { N: 100 } }, { type: 'lab_math', inputs: { A: num(1), B: num(1) } }, { type: 'lab_map', inputs: { A: { block: { type: 'lab_aread' } } } }]),
      cat('Ses & Hareket', COL.out, ['lab_tone', 'lab_notone', { type: 'lab_servo', inputs: { A: num(90) } }]),
      cat('Ekran & Sensör', COL.screen, [{ type: 'lab_lcd', inputs: { V: { block: { type: 'rr_text' } } } }, 'lab_lcdclear', 'lab_temp']),
      SERIAL,
    ],
  };

  /* ---------- Kod üreteci ---------- */
  function gen(ws) {
    const ctx = { out: new Set(), servos: new Set(), lcd: false, dht: new Set() };
    const val = (b, fb) => {
      if (!b) return fb;
      const A = (n, f = '0') => val(b.getInputTargetBlock(n), f);
      switch (b.type) {
        case 'rr_distance': return 'mesafeOku()';
        case 'rr_navdir': return 'hedefYonu()';
        case 'rr_navdist': return 'hedefMesafe()';
        case 'rr_energy': return 'enerjiOku()';
        case 'rr_line': return `cizgi${b.getFieldValue('SIDE')}()`;
        case 'rr_millis': return 'millis()';
        case 'rr_number': return String(b.getFieldValue('N'));
        case 'rr_text': return JSON.stringify(b.getFieldValue('T'));
        case 'rr_compare': return `${A('A')} ${b.getFieldValue('OP')} ${A('B')}`;
        case 'rr_logic': return `(${A('A', 'false')}) ${b.getFieldValue('OP')} (${A('B', 'false')})`;
        case 'rr_not': return `!(${A('A', 'false')})`;
        case 'lab_math': return `(${A('A')} ${b.getFieldValue('OP')} ${A('B')})`;
        case 'lab_map': return `map(${A('A')}, 0, 1023, 0, ${b.getFieldValue('MAX')})`;
        case 'lab_i': return 'i';
        case 'lab_dread': return `digitalRead(${b.getFieldValue('PIN')})`;
        case 'lab_aread': return `analogRead(${b.getFieldValue('PIN')})`;
        case 'rr_cmd': ctx.cmd = true; return `komut == '${b.getFieldValue('C')}'`;
        case 'lab_temp': ctx.dht.add(b.getFieldValue('PIN')); return `dht${b.getFieldValue('PIN')}.readTemperature()`;
        default: return fb;
      }
    };
    const stmts = (b, ind) => { let o = ''; for (; b; b = b.getNextBlock()) o += stmt(b, ind); return o; };
    const stmt = (b, ind) => {
      const I = ind + '  ';
      const A = (n, f = '0') => val(b.getInputTargetBlock(n), f);
      switch (b.type) {
        case 'rr_if': return `${ind}if (${A('COND', 'false')}) {\n${stmts(b.getInputTargetBlock('DO'), I)}${ind}}\n`;
        case 'rr_ifelse': {
          let s = `${ind}if (${A('COND', 'false')}) {\n${stmts(b.getInputTargetBlock('DO'), I)}${ind}}`;
          let e = b.getInputTargetBlock('ELSE');
          while (e && !e.getNextBlock() && (e.type === 'rr_ifelse' || e.type === 'rr_if')) {
            s += ` else if (${val(e.getInputTargetBlock('COND'), 'false')}) {\n${stmts(e.getInputTargetBlock('DO'), I)}${ind}}`;
            if (e.type === 'rr_if') { e = null; break; }
            e = e.getInputTargetBlock('ELSE');
          }
          if (e) s += ` else {\n${stmts(e, I)}${ind}}`;
          return s + '\n';
        }
        case 'rr_repeat': return `${ind}for (int k = 0; k < ${b.getFieldValue('N')}; k++) {\n${stmts(b.getInputTargetBlock('DO'), I)}${ind}}\n`;
        case 'lab_for': { const f = b.getFieldValue('FROM'), t = b.getFieldValue('TO'), st = Math.abs(b.getFieldValue('STEP')) || 1; const up = t >= f; return `${ind}for (int i = ${f}; i ${up ? '<=' : '>='} ${t}; i ${up ? '+' : '-'}= ${st}) {\n${stmts(b.getInputTargetBlock('DO'), I)}${ind}}\n`; }
        case 'rr_delay': return `${ind}delay(${b.getFieldValue('MS')});\n`;
        case 'rr_motor': return `${ind}motorlar(${b.getFieldValue('L')}, ${b.getFieldValue('R')});\n`;
        case 'rr_move': return `${ind}${b.getFieldValue('DIR')}(${b.getFieldValue('H')});\n`;
        case 'rr_stop': return `${ind}dur();\n`;
        case 'rr_grip': return `${ind}kiskac(${b.getFieldValue('A')});\n`;
        case 'rr_radar': return `${ind}kafaCevir(${b.getFieldValue('A')});\n`;
        case 'rr_print': return `${ind}Serial.println(${A('V', '""')});\n`;
        case 'lab_dwrite': ctx.out.add(b.getFieldValue('PIN')); return `${ind}digitalWrite(${b.getFieldValue('PIN')}, ${b.getFieldValue('V')});\n`;
        case 'lab_awrite': ctx.out.add(b.getFieldValue('PIN')); return `${ind}analogWrite(${b.getFieldValue('PIN')}, ${A('V')});\n`;
        case 'lab_tone': return `${ind}tone(${b.getFieldValue('PIN')}, ${b.getFieldValue('F')}, ${b.getFieldValue('D')});\n`;
        case 'lab_notone': return `${ind}noTone(${b.getFieldValue('PIN')});\n`;
        case 'lab_servo': ctx.servos.add(b.getFieldValue('PIN')); return `${ind}servo${b.getFieldValue('PIN')}.write(${A('A', '90')});\n`;
        case 'lab_lcd': ctx.lcd = true; return `${ind}lcd.setCursor(${b.getFieldValue('C')}, ${b.getFieldValue('R')});\n${ind}lcd.print(${A('V', '""')});\n`;
        case 'lab_lcdclear': ctx.lcd = true; return `${ind}lcd.clear();\n`;
        default: return '';
      }
    };
    const tops = ws.getTopBlocks(true);
    const setup = tops.find((b) => b.type === 'rr_setup');
    const loop = tops.find((b) => b.type === 'rr_loop');
    const setupBody = setup ? stmts(setup.getInputTargetBlock('DO'), '  ') : '';
    const loopBody = loop ? stmts(loop.getInputTargetBlock('DO'), '  ') : '';
    return { ctx, setupBody, loopBody: (ctx.cmd ? '  char komut = Serial.read();   // kumanda / Bluetooth komutu (yoksa -1)\n' : '') + loopBody };
  }

  RR.generateCode = function (ws, title) {
    const { ctx, setupBody, loopBody } = gen(ws);
    const inc = [], glob = [], init = [];
    if (ctx.servos.size) { inc.push('#include <Servo.h>'); ctx.servos.forEach((p) => { glob.push(`Servo servo${p};`); init.push(`  servo${p}.attach(${p});`); }); }
    if (ctx.lcd) { inc.push('#include <LiquidCrystal_I2C.h>'); glob.push('LiquidCrystal_I2C lcd(0x27, 16, 2);'); init.push('  lcd.init();', '  lcd.backlight();'); }
    if (ctx.dht.size) { inc.push('#include <DHT.h>'); ctx.dht.forEach((p) => { glob.push(`DHT dht${p}(${p}, DHT11);`); init.push(`  dht${p}.begin();`); }); }
    ctx.out.forEach((p) => init.push(`  pinMode(${p}, OUTPUT);`));
    return `// ${title} — bloklardan üretildi (AYBÜ Robot Atölyesi)
${inc.join('\n')}${inc.length ? '\n' : ''}${glob.join('\n')}${glob.length ? '\n\n' : '\n'}void setup() {
  Serial.begin(9600);
${init.join('\n')}${init.length ? '\n' : ''}${setupBody}}

void loop() {
${loopBody}}
`;
  };

  RR.createWorkspace = function (el, toolbox) {
    RR.defineBlocks();
    const theme = Blockly.Theme.defineTheme('rrDark', {
      base: Blockly.Themes.Classic,
      componentStyles: {
        workspaceBackgroundColour: '#08101f', toolboxBackgroundColour: '#0c1426', toolboxForegroundColour: '#cbd5e1',
        flyoutBackgroundColour: '#101a2e', flyoutForegroundColour: '#cbd5e1', flyoutOpacity: 0.97,
        scrollbarColour: '#334155', scrollbarOpacity: 0.6, insertionMarkerColour: '#ffffff', insertionMarkerOpacity: 0.3, cursorColour: '#d0d0d0',
      },
      fontStyle: { family: 'Space Grotesk, sans-serif', weight: '600', size: 11 },
    });
    return Blockly.inject(el, {
      toolbox: toolbox || RR.TOOLBOX, theme, renderer: 'zelos', trashcan: true, sounds: false,
      zoom: { controls: true, wheel: true, startScale: 0.72, maxScale: 1.6, minScale: 0.35, scaleSpeed: 1.15 },
      grid: { spacing: 24, length: 2, colour: '#16233d', snap: true },
      move: { scrollbars: true, drag: true, wheel: false },
    });
  };
})();
