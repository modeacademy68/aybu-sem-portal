/* RoboRace Academy — 2D fizik / sensör simülasyonu.
   Birim: 1 = 1 cm. Arena x sağa, y aşağı (3D'de z). θ arttıkça araç sağa döner.
   Her pist "sekiz" biçimli ve köprülüdür: iki şerit (iki araba) aynı uzunluktadır. */
(function () {
  const RR = (window.RR = window.RR || {});

  const C = (RR.CONST = {
    ARENA_W: 320, ARENA_H: 220,
    LINE_HALF: 2.2, LANE_OFF: 11, BRIDGE_H: 13, BRIDGE_FLAT: 30, BRIDGE_RAMP: 55,
    VMAX: 45, DEADZONE: 35, WHEEL_BASE: 13, WHEEL_R: 3.3, CAR_R: 8.5,
    SENSOR_AHEAD: 9, SENSOR_SPREAD: 3.4, US_AHEAD: 11, US_MAX: 400,
    LAPS: 3, STEP: 0.005, PENALTY: 2, MAX_CARS: 2,
  });

  RR.ROOMS = {
    oda1: {
      id: 'oda1', name: 'Oda 1 · Köprülü Sekiz', short: 'Köprülü Sekiz',
      desc: 'İki şeritli sekiz pist. Köprüden geç, şeridinde kal, rakibinle 3 tur kafa kafaya yarış!',
      points: [[250, 182], [200, 166], [160, 110], [120, 56], [70, 38], [36, 72], [36, 148], [70, 182], [120, 164], [160, 110], [200, 56], [250, 38], [284, 72], [284, 148]],
      props: [['cone', 0.03, 30], ['cone', 0.06, 30], ['crate', 0.33, -31], ['block', 0.4, 31], ['barrier', 0.46, -32], ['cone', 0.55, 30], ['cone', 0.58, 30], ['crate', 0.8, 31], ['barrier', 0.88, -32], ['conefree', 160, 190], ['conefree', 172, 196], ['cratefree', 160, 24], ['blockfree', 300, 205]],
      gate: null,
    },
    oda2: {
      id: 'oda2', name: 'Oda 2 · Engel Algılama', short: 'Engel Algılama',
      desc: 'İki şeridi birden kesen bir bariyer açılıp kapanıyor. Mesafe sensörüyle dur, kalkınca devam et.',
      points: [[244, 186], [198, 170], [160, 112], [124, 52], [64, 36], [32, 66], [32, 150], [64, 184], [124, 172], [160, 112], [198, 52], [258, 34], [288, 68], [288, 152]],
      props: [['cone', 0.05, 30], ['crate', 0.3, -31], ['cone', 0.42, 30], ['block', 0.5, -31], ['cone', 0.62, 30], ['crate', 0.84, 31], ['cratefree', 160, 22], ['conefree', 150, 200], ['conefree', 170, 200]],
      gate: { at: 0.39, closed: 3.0, open: 3.5, offset: 1.2 },
    },
    oda3: {
      id: 'oda3', name: 'Oda 3 · Sprint', short: 'Sprint',
      desc: 'Uzun düzlükler ve geniş köprü virajı. Hızını ayarla, rakibini geç!',
      points: [[230, 190], [186, 172], [160, 112], [132, 56], [84, 34], [40, 58], [34, 112], [42, 164], [86, 188], [132, 170], [160, 112], [186, 52], [236, 32], [282, 56], [292, 112], [282, 166]],
      props: [['cone', 0.04, 30], ['barrier', 0.2, -32], ['crate', 0.34, 31], ['cone', 0.5, -30], ['block', 0.66, 31], ['cone', 0.78, 30], ['cratefree', 160, 200], ['blockfree', 160, 22]],
      gate: null,
    },
  };

  /* ---------------- Geometri ---------------- */
  function catmullClosed(pts) {
    const out = [];
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      const k = Math.max(8, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 0.5));
      for (let j = 0; j < k; j++) {
        const t = j / k, t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1]), 0]);
      }
    }
    return out;
  }

  function resample(raw, ds) {
    const cum = [0];
    for (let i = 1; i <= raw.length; i++) {
      const a = raw[i - 1], b = raw[i % raw.length];
      cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    const L = cum[raw.length];
    const n = Math.round(L / ds);
    const step = L / n;
    const pts = [];
    let j = 0;
    for (let i = 0; i < n; i++) {
      const s = i * step;
      while (cum[j + 1] < s) j++;
      const a = raw[j], b = raw[(j + 1) % raw.length];
      const t = (s - cum[j]) / (cum[j + 1] - cum[j] || 1);
      pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
    }
    return { pts, n, L, ds: step };
  }

  function segDist2(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy || 1e-9;
    let t = ((px - ax) * dx + (py - ay) * dy) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = ax + dx * t - px, qy = ay + dy * t - py;
    return qx * qx + qy * qy;
  }
  RR.segDist2 = segDist2;

  class Track {
    constructor(raw, alreadyUniform) {
      Object.assign(this, alreadyUniform ? raw : resample(raw, 1.0));
      this.cell = 8;
      this.grid = new Map();
      for (let i = 0; i < this.n; i++) {
        const a = this.pts[i];
        const key = this.key(Math.floor(a[0] / this.cell), Math.floor(a[1] / this.cell));
        if (!this.grid.has(key)) this.grid.set(key, []);
        this.grid.get(key).push(i);
      }
    }
    key(cx, cy) { return cx * 10007 + cy; }
    /** z verilirse yalnızca aynı katmandaki (yer / köprü) çizgiyi görür */
    distToLine(x, y, z) {
      const cx = Math.floor(x / this.cell), cy = Math.floor(y / this.cell);
      let best = Infinity;
      for (let gx = cx - 1; gx <= cx + 1; gx++)
        for (let gy = cy - 1; gy <= cy + 1; gy++) {
          const list = this.grid.get(this.key(gx, gy));
          if (!list) continue;
          for (const i of list) {
            const a = this.pts[i], b = this.pts[(i + 1) % this.n];
            if (z != null && Math.abs(a[2] - z) > 4) continue;
            const d = segDist2(x, y, a[0], a[1], b[0], b[1]);
            if (d < best) best = d;
          }
        }
      return Math.sqrt(best);
    }
    nearestLocal(x, y, hint, range) {
      let bi = hint, bd = Infinity;
      for (let k = -range; k <= range; k++) {
        const i = (hint + k + this.n) % this.n;
        const p = this.pts[i];
        const d = (p[0] - x) ** 2 + (p[1] - y) ** 2;
        if (d < bd) { bd = d; bi = i; }
      }
      return { i: bi, d: Math.sqrt(bd) };
    }
    nearestGlobal(x, y) { return this.nearestLocal(x, y, 0, Math.floor(this.n / 2)); }
    tangent(i) {
      const p = this.pts[(i - 2 + this.n) % this.n], q = this.pts[(i + 2) % this.n];
      return Math.atan2(q[1] - p[1], q[0] - p[0]);
    }
    at(s) {
      const f = ((s / this.ds) % this.n + this.n) % this.n;
      const i = Math.floor(f), t = f - i;
      const a = this.pts[i], b = this.pts[(i + 1) % this.n];
      return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, z: a[2] + (b[2] - a[2]) * t, th: this.tangent(i), i };
    }
  }
  RR.Track = Track;

  /** Merkez çizgiden iki şerit + köprü yüksekliği */
  function buildCourse(room) {
    const center = resample(catmullClosed(room.points), 1.0);
    const { pts, n } = center;
    if (room.single || room.open) {
      const t = new Track(center, true);
      return { center: t, lanes: [t], cross: null };
    }
    // kesişme noktasını bul
    let best = { d: Infinity, i: 0, j: 0 };
    for (let i = 0; i < n; i += 1)
      for (let j = i + Math.floor(n / 5); j < n; j += 1) {
        if (n - (j - i) < n / 5) continue;
        const d = (pts[i][0] - pts[j][0]) ** 2 + (pts[i][1] - pts[j][1]) ** 2;
        if (d < best.d) best = { d, i, j };
      }
    const jb = best.j;
    for (let k = 0; k < n; k++) {
      let d = Math.abs(k - jb);
      d = Math.min(d, n - d) * center.ds;
      const f = d < C.BRIDGE_FLAT ? 1 : d < C.BRIDGE_FLAT + C.BRIDGE_RAMP ? (() => { const u = 1 - (d - C.BRIDGE_FLAT) / C.BRIDGE_RAMP; return u * u * (3 - 2 * u); })() : 0;
      pts[k][2] = C.BRIDGE_H * f;
    }
    const centerTrack = new Track(center, true);
    const lanes = [-1, 1].map((k) => {
      const raw = pts.map((p, i) => {
        const th = centerTrack.tangent(i);
        return [p[0] - Math.sin(th) * k * C.LANE_OFF, p[1] + Math.cos(th) * k * C.LANE_OFF, p[2]];
      });
      return new Track(raw);
    });
    return { center: centerTrack, lanes, cross: best };
  }
  RR.buildCourse = buildCourse;

  /* ---------------- Engeller ---------------- */
  function boxSegs(x, y, w, d, rot) {
    const c = Math.cos(rot), s = Math.sin(rot);
    const corners = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]);
    return corners.map((p, i) => [p, corners[(i + 1) % 4]]);
  }

  function blocksSight(track, x, y, r) {
    const n = track.n;
    for (let i = 0; i < n; i += 2) {
      const p = track.pts[i];
      if (p[2] > 1) continue;
      const th = track.tangent(i), tx = Math.cos(th), ty = Math.sin(th);
      const sx = p[0] + tx * 11, sy = p[1] + ty * 11;
      for (const da of [-0.13, 0, 0.13]) {
        const c = Math.cos(da), s = Math.sin(da);
        const dx = tx * c - ty * s, dy = tx * s + ty * c;
        if (segDist2(x, y, sx, sy, sx + dx * 25, sy + dy * 25) < r * r) return true;
      }
    }
    return false;
  }

  function buildObstacles(room, course) {
    const list = [];
    const SIZES = { crate: [12, 12, 9], block: [16, 8, 7], barrier: [30, 4, 9] };
    const W = room.w || C.ARENA_W, H = room.h || C.ARENA_H;
    for (const [kind, a, b, r] of room.props) {
      let x, y, rot = 0;
      if (kind.endsWith('free')) { x = a; y = b; rot = r != null ? r : (a * 7) % 1.2; }
      else {
        const at = course.center.at(a * course.center.L);
        x = at.x - Math.sin(at.th) * b; y = at.y + Math.cos(at.th) * b; rot = at.th;
      }
      const k = kind.replace('free', '');
      const rad = k === 'cone' ? 4 : Math.hypot(SIZES[k][0], SIZES[k][1]) / 2;
      if (x < rad + 2 || y < rad + 2 || x > W - rad - 2 || y > H - rad - 2) continue;
      if (!room.open && !room.custom && course.lanes.some((l) => l.distToLine(x, y) < rad + 9 || blocksSight(l, x, y, rad + 4))) continue;
      if (course.center.pts.some((p) => p[2] > 0.5 && Math.hypot(p[0] - x, p[1] - y) < 26)) continue;
      if (k === 'cone') list.push({ kind: 'cone', x, y, r: 3.6, h: 9 });
      else { const [w, d, h] = SIZES[k]; list.push({ kind: k, x, y, w, d, h, rot, segs: boxSegs(x, y, w, d, rot) }); }
    }
    return list;
  }

  /* ---------------- Araç ---------------- */
  class Car {
    constructor(team, world, laneIdx, hw, profile) {
      this.team = team;
      this.world = world;
      this.laneIdx = laneIdx;
      this.lane = world.course.lanes[laneIdx];
      this.serial = [];
      this.serialVer = 0;
      this.setHardware(hw, profile);
      this.reset();
    }
    setHardware(hw, profile) {
      this.hw = hw;
      this.profile = profile;
      this.hal = new RR.HW.HAL(profile);
      this.hwVer = (this.hwVer || 0) + 1;
      // radar kafa: HC-SR04 bir servonun kolunda mı?
      const sv = profile && Object.values(profile.parts).find((st) => st.type === 'servo' && st.ok && st.pins.SIG != null);
      this.servoPin = sv ? sv.pins.SIG : null;
      const gr = profile && Object.values(profile.parts).find((st) => st.type === 'gripper' && st.ok && st.pins.SIG != null);
      this.gripPin = gr ? gr.pins.SIG : null;
      this.hasTracks = !!(hw && hw.parts.some((p) => p.type === 'tracks'));
      this.radarPin = sv && hw && hw.parts.some((p) => p.type === 'hcsr04') ? sv.pins.SIG : null;
      this.hasRadar = this.radarPin != null;
    }
    reset() {
      const tr = this.lane;
      const p = this.world.room.start ? { x: this.world.room.start[0], y: this.world.room.start[1], th: this.world.room.start[2], z: 0 } : tr.at(-12);
      this.x = p.x; this.y = p.y; this.th = p.th; this.z = p.z; this.pitch = 0;
      this.odo = 0; this.cp = 0; this.energy = 0; this.carrying = 0; this.gripAngle = 150;
      this.extraPen = 0; this.points = 0; this.offT = 0; this.isOff = false; this.dq = null;
      this.stopState = (this.world.zones || []).map(() => ({ t: 0, inside: false, ok: false }));
      this.vl = 0; this.vr = 0; this.pwmL = 0; this.pwmR = 0;
      this.wheelRotL = 0; this.wheelRotR = 0;
      this.trackIdx = tr.nearestGlobal(p.x, p.y).i;
      this.progress = 0;
      this.collisions = 0;
      this.lastHit = -10;
      this.finished = false;
      this.finishTime = null;
      this.lapTimes = [];
      this.trail = [];
      this.trailTimer = 0;
      this.speed = 0;
      this.stats = { maxV: 0, sumV: 0, n: 0, onLine: 0 };
      this.history = [];
      this.sensors = { us: C.US_MAX, usHit: null, irL: 0, irM: 0, irR: 0, irPts: [] };
      this.runtime = null;
      this.servos = {};
      this.servoAngle = 90;
      this.usPan = 0;
      this.radarPts = [];
      this.radarT = 0;
      this.hal = new RR.HW.HAL(this.profile);
      this.sense();
    }
    setMotors(l, r) { this.hal.setMotor('motorL', l); this.hal.setMotor('motorR', r); }
    lapsDone() { return Math.floor(Math.max(0, this.progress) / this.lane.L); }
    lap() { return Math.min(this.world.laps, this.lapsDone() + 1); }
    pct() { return Math.max(0, Math.min(1, this.progress / (this.world.laps * this.lane.L))); }
    penalty() { return this.collisions * this.world.hitPen + this.extraPen; }

    sense() {
      const w = this.world, tr = this.lane;
      const c = Math.cos(this.th), s = Math.sin(this.th);
      const fx = this.x + c * C.SENSOR_AHEAD, fy = this.y + s * C.SENSOR_AHEAD;
      const rx = -s, ry = c;
      const pts = [[fx - rx * C.SENSOR_SPREAD, fy - ry * C.SENSOR_SPREAD], [fx, fy], [fx + rx * C.SENSOR_SPREAD, fy + ry * C.SENSOR_SPREAD]];
      const on = pts.map(([px, py]) => (!w.room.open && (tr.distToLine(px, py, this.z) <= C.LINE_HALF || w.onStopBar(px, py)) ? 1 : 0));
      this.sensors.irPts = pts;
      [this.sensors.irL, this.sensors.irM, this.sensors.irR] = on;
      const ox = this.x + c * C.US_AHEAD, oy = this.y + s * C.US_AHEAD;
      let best = C.US_MAX, hit = null;
      for (const da of [-0.13, 0, 0.13]) {
        const a = this.th + (this.usPan || 0) + da;
        const d = w.raycast(ox, oy, Math.cos(a), Math.sin(a), C.US_MAX, this);
        if (d < best) { best = d; hit = [ox + Math.cos(a) * d, oy + Math.sin(a) * d]; }
      }
      this.sensors.us = best;
      this.sensors.usHit = hit || [ox + Math.cos(this.th + (this.usPan || 0)) * Math.min(best, 120), oy + Math.sin(this.th + (this.usPan || 0)) * Math.min(best, 120)];
      this.sensors.usOrigin = [ox, oy];
    }

    physics(dt) {
      const m0 = this.world.mudAt(this.x, this.y);
      this.inMud = m0 < 1;
      const mud = m0 < 1 && this.hasTracks ? 0.85 : m0; // palet çamurda tutunur
      const target = (pwm) => (Math.abs(pwm) < C.DEADZONE * (mud < 1 ? 1.6 : 1) ? 0 : (pwm / 255) * C.VMAX * mud);
      const k = Math.min(1, dt * 9);
      this.vl += (target(this.pwmL) - this.vl) * k;
      this.vr += (target(this.pwmR) - this.vr) * k;
      const v = (this.vl + this.vr) / 2;
      this.th += ((this.vl - this.vr) / C.WHEEL_BASE) * dt;
      this.x += Math.cos(this.th) * v * dt;
      this.y += Math.sin(this.th) * v * dt;
      this.wheelRotL += (this.vl * dt) / C.WHEEL_R;
      this.wheelRotR += (this.vr * dt) / C.WHEEL_R;
      this.speed = v;
      this.odo += Math.abs(v) * dt;
    }

    pushOut(nx, ny, pen) {
      this.x += nx * pen; this.y += ny * pen;
      const vn = Math.cos(this.th) * nx + Math.sin(this.th) * ny;
      if (vn < -0.2) { this.vl *= 0.3; this.vr *= 0.3; return true; }
      return false;
    }

    collide() {
      const w = this.world;
      let impact = false;
      const R = C.CAR_R;
      const segCollide = (a, b) => {
        const dx = b[0] - a[0], dy = b[1] - a[1];
        let t = ((this.x - a[0]) * dx + (this.y - a[1]) * dy) / (dx * dx + dy * dy);
        t = Math.max(0, Math.min(1, t));
        const ex = this.x - (a[0] + dx * t), ey = this.y - (a[1] + dy * t);
        const d = Math.hypot(ex, ey);
        if (d < R && d > 1e-6) impact = this.pushOut(ex / d, ey / d, R - d) || impact;
      };
      if (this.z < 3) {
        for (const o of w.obstacles) {
          if (o.kind === 'cone' || o.kind === 'pillar') {
            const ex = this.x - o.x, ey = this.y - o.y, d = Math.hypot(ex, ey);
            if (d < R + o.r && d > 1e-6) impact = this.pushOut(ex / d, ey / d, R + o.r - d) || impact;
          } else if (Math.hypot(this.x - o.x, this.y - o.y) < R + 20) for (const [a, b] of o.segs) segCollide(a, b);
        }
        if (w.gateBlocking()) segCollide(w.gate.a, w.gate.b2);
      }
      if (this.x < R) { this.x = R; impact = impact || Math.cos(this.th) < -0.3; }
      if (this.y < R) { this.y = R; impact = impact || Math.sin(this.th) < -0.3; }
      if (this.x > w.W - R) { this.x = w.W - R; impact = impact || Math.cos(this.th) > 0.3; }
      if (this.y > w.H - R) { this.y = w.H - R; impact = impact || Math.sin(this.th) > 0.3; }
      if (impact) this.registerHit('engel');
    }
    registerHit(what) {
      const w = this.world;
      if (w.time - this.lastHit > 0.8 && Math.abs(this.speed) > 4) {
        this.lastHit = w.time;
        this.collisions++;
        w.emit('hit', this, what);
      }
    }

    trackProgress(dt) {
      const tr = this.lane;
      if (this.world.room.open) {
        const cps = this.world.checkpoints;
        const cp = cps[this.cp];
        if (cp && Math.hypot(cp.x - this.x, cp.y - this.y) < 14) {
          this.cp++;
          this.world.emit('checkpoint', this, this.cp);
          if (this.cp >= cps.length && !this.finished) { this.finished = true; this.finishTime = this.world.time; this.world.emit('finish', this); }
        }
        this.progress = cps.length ? (this.cp / cps.length) * this.world.laps * tr.L : 0;
        this.z = 0; this.pitch = 0;
        return;
      }
      let r = tr.nearestLocal(this.x, this.y, this.trackIdx, 30);
      if (r.d > 22) r = tr.nearestGlobal(this.x, this.y);
      let delta = r.i - this.trackIdx;
      if (delta > tr.n / 2) delta -= tr.n;
      if (delta < -tr.n / 2) delta += tr.n;
      const before = this.lapsDone();
      if (Math.abs(delta) <= 40 && r.d < 30) this.progress += delta * tr.ds;
      this.trackIdx = r.i;
      this.lineDist = r.d;
      // yükseklik (köprü) + eğim
      const zt = r.d < 25 ? tr.pts[r.i][2] : 0;
      this.z += (zt - this.z) * Math.min(1, dt * 25);
      const a = tr.pts[(r.i - 3 + tr.n) % tr.n], b = tr.pts[(r.i + 3) % tr.n];
      const slope = Math.atan2(b[2] - a[2], 6 * tr.ds);
      this.pitch = slope * Math.cos(this.th - tr.tangent(r.i));
      const after = this.lapsDone();
      if (after > before) {
        this.lapTimes.push(this.world.time - (this.lapTimes.reduce((s, t) => s + t, 0)));
        if (after < this.world.laps) this.world.emit('lap', this, after + 1);
      }
      if (!this.finished && this.progress >= this.world.laps * tr.L) {
        this.finished = true;
        this.finishTime = this.world.time;
        this.world.emit('finish', this);
      }
    }

    /* Sahanın kuralları: çizgi dışı, durak, diskalifiye */
    disqualify(why) {
      this.dq = why;
      this.finished = true;
      this.finishTime = this.world.time;
      this.world.emit('dq', this, why);
    }
    applyRules(dt) {
      const w = this.world, R = w.room.rules;
      if (!R || this.finished) return;
      if (!w.room.open && (R.offPen || R.dqOff)) {
        const d = this.lineDist || 0, off = this.isOff ? d > 6 : d > 9;
        if (off) {
          this.offT += dt;
          if (!this.isOff && this.offT >= 0.5) {
            this.isOff = true;
            if (R.offPen) { this.extraPen += R.offPen; w.emit('rule', this, `〰 Çizgiden çıktı: +${R.offPen} sn ceza`, 'warn'); }
          }
          if (R.dqOff && this.offT >= R.dqOff) { this.disqualify(`${R.dqOff} saniye çizgi dışında kaldı`); return; }
        } else { this.offT = 0; this.isOff = false; }
      }
      if (R.dqHits && this.collisions >= R.dqHits) { this.disqualify(`${R.dqHits} kez çarptı`); return; }
      if (R.stopPen && w.zones.length) w.zones.forEach((z, i) => {
        if (z.kind !== 'stop') return;
        const st = this.stopState[i], dist = Math.hypot(this.x - z.x, this.y - z.y);
        if (dist < 12) {
          st.inside = true;
          if (Math.abs(this.speed) < 1.5) { st.t += dt; if (st.t >= (R.stopSec || 0) && !st.ok) { st.ok = true; w.emit('rule', this, `🚏 Durak ${z.n || i + 1}: kural tamam`, 'sys'); } }
        } else if (st.inside && dist > 16) {
          if (!st.ok) { this.extraPen += R.stopPen; w.emit('rule', this, `🚏 Durak ${z.n || i + 1}: durmadı, +${R.stopPen} sn ceza`, 'warn'); }
          st.inside = false; st.ok = false; st.t = 0;
        }
      });
    }

    step(dt) {
      this.sense();
      if (!this.finished && this.runtime) this.runtime.tick(dt);
      if (this.servoPin != null) {
        // gerçek servo gibi: ~300°/sn ile hedef açıya döner (anında değil!)
        const target = Math.max(0, Math.min(180, this.servos[this.servoPin] ?? 90));
        const step = 300 * dt;
        this.servoAngle += Math.max(-step, Math.min(step, target - this.servoAngle));
      }
      if (this.gripPin != null) {
        const tg = Math.max(0, Math.min(180, this.servos[this.gripPin] ?? 150));
        const st = 300 * dt;
        this.gripAngle += Math.max(-st, Math.min(st, tg - this.gripAngle));
      }
      if (this.hasRadar) {
        this.usPan = -((this.servoAngle - 90) * Math.PI) / 180;
        this.radarT += dt;
        if (this.radarT > 0.04) { this.radarT = 0; this.radarPts.push({ a: this.servoAngle, d: this.sensors.us, t: this.world.time }); if (this.radarPts.length > 150) this.radarPts.shift(); }
      }
      const moving = !this.finished && this.runtime && !this.runtime.error;
      this.pwmL = moving ? this.hal.motorPwm('motorL') : 0;
      this.pwmR = moving ? this.hal.motorPwm('motorR') : 0;
      // enerji (Joule, basit model): elektronik ~0.4 W + motorlar (çamurda daha çok çeker)
      if (moving && this.profile && this.profile.power.brain) this.energy += (0.4 + (2.5 * (Math.abs(this.pwmL) / 255) ** 1.5 + 2.5 * (Math.abs(this.pwmR) / 255) ** 1.5) * (this.inMud ? (this.hasTracks ? 1.25 : 1.6) : 1) * (this.hasTracks ? 1.1 : 1)) * dt;
      this.physics(dt);
      this.collide();
      this.trackProgress(dt);
      this.applyRules(dt);
      const v = Math.abs(this.speed);
      this.stats.maxV = Math.max(this.stats.maxV, v);
      this.stats.sumV += v; this.stats.n++;
      if (v > 0.5 && (this.sensors.irL || this.sensors.irM || this.sensors.irR)) this.stats.onLine++; // duran araba "çizgide" sayılmaz
      this.trailTimer += dt;
      if (this.trailTimer > 0.06) {
        this.trailTimer = 0;
        this.trail.push([this.x, this.y, this.z]);
        if (this.trail.length > 260) this.trail.shift();
      }
    }
  }
  RR.Car = Car;

  /* ---------------- Dünya ---------------- */
  class World {
    constructor(roomId) {
      this.room = typeof roomId === 'object' ? roomId : RR.ROOMS[roomId] || RR.ROOMS.oda1;
      this.W = this.room.w || C.ARENA_W;
      this.H = this.room.h || C.ARENA_H;
      this.course = buildCourse(this.room);
      this.track = this.course.center;
      this.obstacles = buildObstacles(this.room, this.course);
      // köprü ayakları (tablanın altında — yalnızca görsel)
      const ct = this.course.center;
      this.pillars = [];
      for (const off of this.course.cross ? [-50, -22, 22, 50] : []) {
        const at = ct.at(this.course.cross.j * ct.ds + off);
        if (at.z < 4) continue;
        for (const side of [-1, 1]) {
          const half = C.LANE_OFF + 6;
          this.pillars.push({ x: at.x - Math.sin(at.th) * side * half, y: at.y + Math.cos(at.th) * side * half, h: at.z });
        }
      }
      this.walls = [[[0, 0], [this.W, 0]], [[this.W, 0], [this.W, this.H]], [[this.W, this.H], [0, this.H]], [[0, this.H], [0, 0]]];
      this.gate = null;
      if (this.room.gate) {
        const g = this.room.gate;
        const at = ct.at(g.at * ct.L);
        const nx = -Math.sin(at.th), ny = Math.cos(at.th);
        const half = C.LANE_OFF + 13;
        this.gate = { cfg: g, x: at.x, y: at.y, th: at.th, a: [at.x - nx * half, at.y - ny * half], b2: [at.x + nx * half, at.y + ny * half], lift: 0 };
      }
      this.checkpoints = (this.room.checkpoints || []).map(([x, y]) => ({ x, y }));
      // özel bölgeler: durak çizgisi, çamur, kargo alma/teslim
      this.zones = (this.room.zones || []).map((z) => {
        if (z.at == null) return { r: 18, ...z };
        const at = ct.at(z.at * ct.L);
        return { r: 12, ...z, x: at.x, y: at.y, th: at.th };
      });
      this.cars = [];
      this.time = 0;
      this.listeners = {};
    }
    get laps() { const r = this.room.rules; return (r && r.laps) || C.LAPS; }
    get hitPen() { const r = this.room.rules; return r && r.hitPen != null ? r.hitPen : C.PENALTY; }
    on(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
    emit(ev, ...a) { (this.listeners[ev] || []).forEach((f) => f(...a)); }
    mudAt(x, y) {
      for (const z of this.zones) if (z.kind === 'mud' && Math.hypot(x - z.x, y - z.y) < z.r) return 0.45;
      return 1;
    }
    onStopBar(px, py) {
      for (const z of this.zones) {
        if (z.kind !== 'stop') continue;
        const dx = px - z.x, dy = py - z.y;
        const along = dx * Math.cos(z.th) + dy * Math.sin(z.th);
        const across = -dx * Math.sin(z.th) + dy * Math.cos(z.th);
        if (Math.abs(along) <= 1.6 && Math.abs(across) <= 9) return true;
      }
      return false;
    }
    zoneAt(kind, x, y) { return this.zones.find((z) => z.kind === kind && Math.hypot(x - z.x, y - z.y) < z.r) || null; }
    gateClosedTarget() {
      if (!this.gate) return false;
      const g = this.gate.cfg, T = g.closed + g.open;
      return (this.time + g.offset) % T < g.closed;
    }
    gateBlocking() { return !!this.gate && this.gate.lift < 0.35; }
    raycast(ox, oy, dx, dy, max, self) {
      let best = max;
      const z = self ? self.z : 0;
      const raySeg = (a, b) => {
        const ex = b[0] - a[0], ey = b[1] - a[1];
        const den = dx * ey - dy * ex;
        if (Math.abs(den) < 1e-9) return;
        const t = ((a[0] - ox) * ey - (a[1] - oy) * ex) / den;
        const u = ((a[0] - ox) * dy - (a[1] - oy) * dx) / den;
        if (t > 0 && t < best && u >= 0 && u <= 1) best = t;
      };
      const rayCircle = (cx, cy, r) => {
        const fx = cx - ox, fy = cy - oy;
        const tca = fx * dx + fy * dy;
        if (tca < 0) return;
        const d2 = fx * fx + fy * fy - tca * tca;
        if (d2 > r * r) return;
        const t = tca - Math.sqrt(r * r - d2);
        if (t > 0 && t < best) best = t;
      };
      if (z < 3) {
        for (const o of this.obstacles) {
          if (o.kind === 'cone' || o.kind === 'pillar') rayCircle(o.x, o.y, o.r + 0.5);
          else for (const [a, b] of o.segs) raySeg(a, b);
        }
        if (this.gateBlocking()) raySeg(this.gate.a, this.gate.b2);
        for (const [a, b] of this.walls) raySeg(a, b);
      }
      for (const c of this.cars) if (c !== self && c.active && Math.abs(c.z - z) < 5) rayCircle(c.x, c.y, C.CAR_R - 1);
      return best;
    }
    step(dt) {
      this.time += dt;
      if (this.gate) {
        const target = this.gateClosedTarget() ? 0 : 1;
        const sp = dt / 0.7;
        this.gate.lift += Math.max(-sp, Math.min(sp, target - this.gate.lift));
      }
      const act = this.cars.filter((c) => c.active);
      for (const car of act) car.step(dt);
      // araç–araç çarpışması
      for (let i = 0; i < act.length; i++)
        for (let j = i + 1; j < act.length; j++) {
          const a = act[i], b = act[j];
          if (Math.abs(a.z - b.z) > 4) continue;
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
          const min = C.CAR_R * 2;
          if (d < min && d > 1e-6) {
            const nx = dx / d, ny = dy / d, pen = (min - d) / 2;
            const ha = a.pushOut(-nx, -ny, pen), hb = b.pushOut(nx, ny, pen);
            if (ha || hb) { a.registerHit('araç'); b.registerHit('araç'); }
          }
        }
    }
  }
  RR.World = World;
})();
