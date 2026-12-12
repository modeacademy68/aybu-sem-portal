/* RoboRace Academy — devre çalışma alanı için gerçekçi parça çizimleri (Tinkercad tarzı, tam boy SVG).
   Pin konumları HW.CATALOG ile birebir aynıdır; kart başlıkları ve etiketleri pinlerin tam üstüne çizilir. */
(function () {
  const RR = (window.RR = window.RR || {});
  const HW = RR.HW;
  const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-family="Space Grotesk,Arial,sans-serif" font-size="${o.fs || 9}" font-weight="${o.fw || 700}" fill="${o.fill || '#fff'}" text-anchor="${o.a || 'middle'}" ${o.rot != null ? `transform="rotate(${o.rot} ${x} ${y})"` : ''} ${o.ls ? `letter-spacing="${o.ls}"` : ''}>${s}</text>`;
  const isPwm = (c, n) => c.pwm === 'all' ? !/^A/.test(n) && /^[DG]/.test(n) : c.pwm.includes(c.num[n]);

  function header(pins, y, hgt = 16) {
    if (!pins.length) return '';
    const xs = pins.map((p) => p.x);
    const x0 = Math.min(...xs) - 11, x1 = Math.max(...xs) + 11;
    return `<rect x="${x0}" y="${y}" width="${x1 - x0}" height="${hgt}" rx="2" fill="#1f2328"/>` +
      pins.map((p) => `<rect x="${p.x - 4}" y="${y + hgt / 2 - 4}" width="8" height="8" rx="1" fill="#5b6470"/><rect x="${p.x - 2}" y="${y + hgt / 2 - 2}" width="4" height="4" fill="#20242a"/>`).join('');
  }
  // bir grubu yatay olarak kapsayan merkez
  const mid = (pins) => (Math.min(...pins.map((p) => p.x)) + Math.max(...pins.map((p) => p.x))) / 2;

  function brain(p, c) {
    const w = c.w, h = c.h;
    const top = c.pins.filter((x) => x.side === 'top');
    const pwr = c.pins.filter((x) => x.side === 'bottom' && x.t !== 'd');
    const ana = c.pins.filter((x) => x.side === 'bottom' && x.t === 'd');
    const esp = p.type === 'esp32', nano = p.type === 'nano';
    const board = esp ? '#1f2937' : c.color;
    let s = `<rect x="0" y="0" width="${w}" height="${h}" rx="${nano ? 6 : 12}" fill="${board}" stroke="rgba(0,0,0,.35)" stroke-width="2"/>`;
    s += `<rect x="3" y="3" width="${w - 6}" height="${h - 6}" rx="${nano ? 5 : 10}" fill="none" stroke="rgba(255,255,255,.12)"/>`;
    if (!nano) for (const [x, y] of [[w - 14, h - 14], [w - 14, 44], [18, h - 50]]) s += `<circle cx="${x}" cy="${y}" r="7" fill="#f8fafc" stroke="rgba(0,0,0,.25)"/>`;
    // USB + güç girişi
    s += `<rect x="${nano ? -12 : -16}" y="${nano ? h / 2 - 14 : 40}" width="${nano ? 30 : 58}" height="${nano ? 28 : 46}" rx="3" fill="#d4d8de" stroke="#9aa3ad" stroke-width="2"/><rect x="${nano ? -6 : -8}" y="${nano ? h / 2 - 7 : 52}" width="${nano ? 14 : 30}" height="${nano ? 14 : 22}" fill="#aeb6bf"/>`;
    if (!nano && !esp) s += `<rect x="-12" y="${h - 84}" width="50" height="40" rx="3" fill="#18181b"/><circle cx="6" cy="${h - 64}" r="9" fill="#3f3f46"/>`;
    // başlıklar
    s += header(top, 4) + header(pwr, h - 20) + header(ana, h - 20);
    // pin numaraları
    for (const pn of top) s += T(pn.x + 3, 28, (isPwm(c, pn.n) ? '~' : '') + pn.n.replace(/^[DG]/, ''), { rot: -90, a: 'end', fs: 9.5 });
    for (const pn of [...pwr, ...ana]) s += T(pn.x + 3, h - 26, pn.n, { rot: -90, a: 'start', fs: 9 });
    if (top.length) { const m = mid(top); s += `<line x1="${m - 70}" y1="${nano ? 50 : 66}" x2="${m + 70}" y2="${nano ? 50 : 66}" stroke="#fff" stroke-width="1.5"/>` + T(m, nano ? 62 : 80, esp ? 'GPIO' : 'DIGITAL (PWM ~)', { fs: 10.5, ls: 0.5 }); }
    if (pwr.length && !nano) s += T(mid(pwr), h - 66, 'POWER', { fs: 10 });
    if (ana.length && !nano) s += T(mid(ana), h - 66, esp ? 'ADC' : 'ANALOG IN', { fs: 10 });
    // logo / modül
    const cx = w * 0.6, cy = nano ? h * 0.48 : h * 0.47;
    if (esp) {
      s += `<rect x="${w * 0.36}" y="${h * 0.3}" width="${w * 0.42}" height="${h * 0.34}" rx="4" fill="#d1d5db" stroke="#9ca3af" stroke-width="2"/>` + T(w * 0.57, h * 0.5, 'ESP-WROOM-32', { fill: '#374151', fs: 11 }) +
        `<path d="M${w * 0.4} ${h * 0.34} h10 v8 h-6 v8 h12 v-8 h6 v8 h10" stroke="#6b7280" fill="none" stroke-width="2"/>`;
    } else {
      const r = nano ? 9 : 14;
      s += `<circle cx="${cx - r}" cy="${cy}" r="${r}" fill="none" stroke="#fff" stroke-width="${nano ? 3 : 4.5}"/><circle cx="${cx + r}" cy="${cy}" r="${r}" fill="none" stroke="#fff" stroke-width="${nano ? 3 : 4.5}"/>` +
        `<rect x="${cx - r - 5}" y="${cy - 1.5}" width="10" height="3" fill="#fff"/><rect x="${cx + r - 5}" y="${cy - 1.5}" width="10" height="3" fill="#fff"/><rect x="${cx + r - 1.5}" y="${cy - 5}" width="3" height="10" fill="#fff"/>`;
      if (!nano) s += `<rect x="${cx + 2 * r + 8}" y="${cy - 15}" width="${p.type === 'mega' ? 80 : 62}" height="30" rx="15" fill="none" stroke="#fff" stroke-width="2"/>` + T(cx + 2 * r + 8 + (p.type === 'mega' ? 40 : 31), cy + 7, { uno: 'UNO', uno4: 'UNO R4', mega: 'MEGA' }[p.type] || 'UNO', { fs: p.type === 'uno4' ? 14 : 19, fw: 500 });
      s += T(cx, cy + r + (nano ? 13 : 20), nano ? 'NANO' : 'ARDUINO', { fs: nano ? 9 : 13, fw: 800, ls: 1 });
    }
    // çip
    if (!esp) {
      const cw = nano ? 26 : w * 0.46, chx = nano ? w * 0.36 : w * 0.4, chy = nano ? h * 0.36 : h - 82;
      s += `<rect x="${chx}" y="${chy}" width="${cw}" height="${nano ? 26 : 26}" rx="2" fill="#24272c"/>` + Array.from({ length: nano ? 0 : 14 }, (_, i) => `<rect x="${chx + 6 + i * (cw - 12) / 13 - 1.5}" y="${chy - 4}" width="3" height="4" fill="#9ca3af"/><rect x="${chx + 6 + i * (cw - 12) / 13 - 1.5}" y="${chy + 26}" width="3" height="4" fill="#9ca3af"/>`).join('') +
        `<circle cx="${chx + 8}" cy="${chy + 13}" r="3" fill="#3f444b"/>`;
    }
    // reset + LED'ler
    if (!esp) s += `<rect x="${nano ? w * 0.2 : 50}" y="${nano ? h * 0.36 : 96}" width="18" height="18" rx="2" fill="#d1d5db"/><circle cx="${(nano ? w * 0.2 : 50) + 9}" cy="${(nano ? h * 0.36 : 96) + 9}" r="6" fill="#dc2626"/>`;
    s += `<rect x="${w * 0.24}" y="${nano ? h * 0.66 : 108}" width="12" height="6" fill="#e5e7eb"/>${T(w * 0.24 - 8, (nano ? h * 0.66 : 108) + 6, 'L', { fs: 8, a: 'end' })}`;
    s += `<rect x="${w - 52}" y="${nano ? h * 0.66 : 128}" width="12" height="6" fill="#e5e7eb"/>${T(w - 34, (nano ? h * 0.66 : 128) + 6, 'ON', { fs: 8, a: 'start' })}`;
    return { svg: s, ownLabels: true, bare: true };
  }

  function breadboard(p, c) {
    const w = c.w, h = c.h;
    let s = `<rect width="${w}" height="${h}" rx="5" fill="#e9ecef" stroke="#c4cad1" stroke-width="2"/>`;
    s += `<line x1="8" y1="13" x2="${w - 8}" y2="13" stroke="#ef4444" stroke-width="1.6"/><line x1="8" y1="${h - 13}" x2="${w - 8}" y2="${h - 13}" stroke="#3b82f6" stroke-width="1.6"/>`;
    s += T(6, 17, '+', { fill: '#ef4444', fs: 11, a: 'start' }) + T(w - 6, 17, '+', { fill: '#ef4444', fs: 11, a: 'end' }) + T(6, h - 7, '−', { fill: '#3b82f6', fs: 12, a: 'start' }) + T(w - 6, h - 7, '−', { fill: '#3b82f6', fs: 12, a: 'end' });
    for (let x = 14; x < w - 8; x += 8) {
      for (const y of [24, 31, 49, 56]) s += `<rect x="${x - 1.6}" y="${y - 1.6}" width="3.2" height="3.2" fill="#9aa1a9"/>`;
    }
    s += `<rect x="6" y="37" width="${w - 12}" height="5" fill="#d7dce1"/>`;
    return { svg: s, ownLabels: false, bare: true };
  }

  function hcsr04(p, c) {
    const w = c.w, h = c.h;
    let s = `<rect width="${w}" height="${h}" rx="6" fill="#123a7a" stroke="#0b2552" stroke-width="2"/>`;
    for (const x of [42, w - 42]) s += `<circle cx="${x}" cy="30" r="25" fill="#d6d9de" stroke="#8b939c" stroke-width="2"/><circle cx="${x}" cy="30" r="18" fill="#c8b45a"/><circle cx="${x}" cy="30" r="14" fill="#9aa0a6"/><circle cx="${x}" cy="30" r="9" fill="#b8bec5"/>`;
    s += `<rect x="${w / 2 - 14}" y="6" width="28" height="11" rx="5.5" fill="#c9ced4" stroke="#8b939c"/>` + T(w / 2, 34, 'HC-SR04', { fs: 11, fw: 800 }) + T(18, 64, 'T', { fs: 10 }) + T(w - 18, 64, 'R', { fs: 10 });
    return { svg: s, ownLabels: false, bare: true };
  }

  function buzzer(p, c) {
    const w = c.w, h = c.h, r = Math.min(w, h) / 2 - 2;
    return { svg: `<circle cx="${w / 2}" cy="${h * 0.42}" r="${r}" fill="#121417" stroke="#000" stroke-width="2"/><circle cx="${w / 2}" cy="${h * 0.42}" r="${r * 0.18}" fill="#c9b878"/>` + T(22, h * 0.42 + r * 0.62, '+', { fs: 13 }) + T(48, h * 0.42 + r * 0.62, '−', { fs: 13 }), ownLabels: false, bare: true };
  }

  function led(p, c) {
    const col = (p.props && p.props.color) || '#ef4444';
    const w = c.w;
    return { svg: `<line x1="18" y1="48" x2="18" y2="${c.h}" stroke="#a3a7ad" stroke-width="2.5"/><path d="M42 48 v12 l-3 5 v${c.h - 65}" stroke="#a3a7ad" stroke-width="2.5" fill="none"/>
      <rect x="${w / 2 - 17}" y="44" width="34" height="6" rx="2" fill="${col}" opacity=".85"/>
      <path d="M${w / 2 - 14} 46 v-24 a14 14 0 0 1 28 0 v24 z" fill="${col}" opacity=".88" stroke="rgba(0,0,0,.25)"/>
      <ellipse cx="${w / 2 - 5}" cy="22" rx="4" ry="8" fill="#fff" opacity=".45"/>`, ownLabels: false, bare: true };
  }

  function generic(p, c) {
    const w = c.w, h = c.h;
    return { svg: `<rect width="${w}" height="${h}" rx="10" fill="#ffffff" stroke="#cfd6de" stroke-width="2"/>
      <svg x="${w * 0.15}" y="${Math.min(22, h * 0.2)}" width="${w * 0.7}" height="${h * 0.62}" viewBox="0 0 120 80">${RR.ART[p.type] ? RR.ART[p.type](p.props && p.props.color) : ''}</svg>
      ${T(w / 2, 14, c.short, { fill: '#334155', fs: 11 })}`, ownLabels: false, bare: false };
  }

  const BODIES = { breadboard, hcsr04, buzzer, led };
  RR.partBody = (p) => {
    const c = HW.CATALOG[p.type];
    if (c.brain) return brain(p, c);
    return (BODIES[p.type] || generic)(p, c);
  };

  /** 3D doku için tek başına SVG (parça + pinler) */
  RR.partSvgString = (p, scale = 2) => {
    const c = HW.CATALOG[p.type];
    const b = RR.partBody(p);
    const pad = 20;
    const pins = c.pins.map((d) => `<circle cx="${d.x}" cy="${d.y}" r="4" fill="#d4a73a" stroke="#6b5414"/>`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${(c.w + pad * 2) * scale}" height="${(c.h + pad * 2) * scale}" viewBox="${-pad} ${-pad} ${c.w + pad * 2} ${c.h + pad * 2}">${b.svg}${pins}</svg>`;
  };
})();
