/* RoboRace Academy — radar ekranı: servo üzerindeki HC-SR04'ün taramasını yeşil radar gibi çizer. */
(function () {
  const RR = (window.RR = window.RR || {});
  const MAX = 200; // cm

  RR.RadarHUD = class {
    constructor(host) {
      this.el = document.createElement('div');
      this.el.className = 'radar-hud';
      this.el.innerHTML = '<div class="radar-title">📡 RADAR <span></span></div><canvas width="440" height="250"></canvas>';
      host.appendChild(this.el);
      this.cv = this.el.querySelector('canvas');
      this.g = this.cv.getContext('2d');
      this.info = this.el.querySelector('.radar-title span');
      this.el.hidden = true;
    }
    draw(car) {
      if (!car || !car.hasRadar) { this.el.hidden = true; return; }
      this.el.hidden = false;
      const g = this.g, W = this.cv.width, H = this.cv.height;
      const cx = W / 2, cy = H - 18, R = H - 34;
      const now = car.world.time;
      g.clearRect(0, 0, W, H);
      g.fillStyle = 'rgba(2,20,12,.86)'; g.beginPath(); g.arc(cx, cy, R + 8, Math.PI, 0); g.closePath(); g.fill();
      // ızgara: mesafe halkaları + açı çizgileri
      g.strokeStyle = 'rgba(74,222,128,.28)'; g.lineWidth = 1.5; g.font = '600 13px JetBrains Mono, monospace'; g.fillStyle = 'rgba(134,239,172,.75)';
      for (let k = 1; k <= 4; k++) { const r = (R * k) / 4; g.beginPath(); g.arc(cx, cy, r, Math.PI, 0); g.stroke(); g.fillText(`${(MAX * k) / 4}`, cx + 4, cy - r + 14); }
      for (let a = 0; a <= 180; a += 30) { const t = (a * Math.PI) / 180; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(t) * R, cy - Math.sin(t) * R); g.stroke(); }
      g.fillText('SAĞ', cx + R - 34, cy - 4); g.fillText('SOL', cx - R + 2, cy - 4); g.fillText('İLERİ', cx - 20, cy - R - 2 + 14);
      // tarama izi (son ~0.6 sn) + noktalar
      const a0 = (car.servoAngle * Math.PI) / 180;
      const grad = g.createLinearGradient(cx, cy, cx + Math.cos(a0) * R, cy - Math.sin(a0) * R);
      grad.addColorStop(0, 'rgba(74,222,128,.0)'); grad.addColorStop(1, 'rgba(74,222,128,.55)');
      g.strokeStyle = grad; g.lineWidth = 3;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a0) * R, cy - Math.sin(a0) * R); g.stroke();
      for (const p of car.radarPts) {
        const age = now - p.t;
        if (age > 3) continue;
        if (p.d >= MAX) continue;
        const t = (p.a * Math.PI) / 180, r = (p.d / MAX) * R;
        g.fillStyle = `rgba(${p.d < 25 ? '248,113,113' : '74,222,128'},${Math.max(0, 1 - age / 3)})`;
        g.beginPath(); g.arc(cx + Math.cos(t) * r, cy - Math.sin(t) * r, 4.5, 0, Math.PI * 2); g.fill();
      }
      // araba simgesi
      g.fillStyle = '#86efac'; g.beginPath(); g.moveTo(cx, cy - 12); g.lineTo(cx - 8, cy + 6); g.lineTo(cx + 8, cy + 6); g.closePath(); g.fill();
      this.info.textContent = `${Math.round(car.servoAngle)}° · ${car.sensors.us >= 400 ? '—' : Math.round(car.sensors.us) + ' cm'}`;
    }
  };
})();
