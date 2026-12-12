/* RoboRace Academy — laboratuvar sayfası: blok/kod + canlı devre simülasyonu + görevler. */
(function () {
  const RR = (window.RR = window.RR || {});
  const HW = RR.HW;
  const $ = (id) => document.getElementById(id);
  const S = RR.store;

  RR.Lab = class {
    constructor() {
      this.running = false;
      this.t = 0;
      this.serial = [];
      this.serialVer = 0;
      this.dev = null;
    }

    build() {
      if (this.built) return;
      this.built = true;
      this.editor = new RR.CodeEditor({
        textarea: $('labCode'), hl: $('labHl'), gutter: $('labGutter'),
        onInput: () => { this.markTouched(); this.setSync(false); this.saveCode(); this.dirty = true; $('labLines').textContent = `${RR.countLines(this.editor.value)} satır`; },
      });
      this.circuit = new RR.CircuitEditor($('labCircuit'), {
        mode: 'lab',
        getHw: () => this.hw,
        getProfile: () => this.profile,
        getLive: () => (this.dev ? { hal: this.dev.hal, profile: this.profile, dev: this.dev } : null),
        onChange: (kind) => this.onHwChange(kind),
        onReset: () => { if (confirm('Başlangıç devresi yüklensin mi? Mevcut devre silinir.')) { this.hw = RR.projectHw(this.pid); this.circuit.view = null; this.onHwChange('reset'); this.circuit.render(); } },
      });
      $('labRun').onclick = () => this.run();
      $('labStop').onclick = () => this.stop();
      $('labReset').onclick = () => { this.stop(); this.resetDevice(); this.log('↺ Kart sıfırlandı.', 'sys'); };
      $('labUpload').onclick = () => this.run();
      $('labExample').onclick = () => { if (confirm('Projenin başlangıç blokları yüklensin mi? Mevcut kod silinir.')) { this.setSync(true); this.loadBlocks(RR.PROJECTS[this.pid].blocks()); } };
      $('labBackBlocks').onclick = () => { this.setSync(true); this.regenerate(); };
      $('labClearSerial').onclick = () => { this.serial = []; this.serialVer++; };
      $('labReport').onclick = () => RR.showReport(this.reportData());
      document.querySelectorAll('#labView .lab-right .tab').forEach((t) => (t.onclick = () => {
        document.querySelectorAll('#labView .lab-right .tab').forEach((x) => x.classList.toggle('on', x === t));
        ['missions', 'checks'].forEach((n) => ($('lab-' + n).hidden = n !== t.dataset.tab));
      }));
      document.querySelectorAll('[data-ltab]').forEach((t) => (t.onclick = () => this.showLeft(t.dataset.ltab)));
      document.querySelector('#labView .panel.left')._showCode = () => this.showLeft('code');
    }

    /* sol panel: 🧰 Parçalar (her zaman) ya da 🧩 Kod (istenince) */
    showLeft(tab) {
      this.leftTab = tab;
      document.querySelectorAll('[data-ltab]').forEach((t) => t.classList.toggle('on', t.dataset.ltab === tab));
      $('labParts').hidden = tab !== 'parts';
      $('labCodePane').hidden = tab !== 'code';
      if (tab === 'code') {
        if (!this.ws) {
          this.ws = RR.createWorkspace($('labBlockly'), RR.LAB_TOOLBOX);
          $('labBlockly').addEventListener('pointerdown', () => (this._userBlocks = true), true);
          new ResizeObserver(() => Blockly.svgResize(this.ws)).observe($('labBlockly'));
          this.ws.addChangeListener((e) => {
            if (e.isUiEvent || this._loading) return;
            if (this._userBlocks && !e.isUiEvent) this.markTouched();
            S.set('lab_blocks_' + this.key, Blockly.serialization.workspaces.save(this.ws));
            if (this.sync) this.regenerate();
          });
        }
        if (this.blocksFor !== this.key) this.loadBlocksForProject();
        setTimeout(() => Blockly.svgResize(this.ws), 30);
      } else this.renderTray();
    }
    loadBlocksForProject() {
      this.blocksFor = this.key;
      const mode = S.get('lab_mode_' + this.key, 'blocks');
      this.setSync(mode !== 'code');
      this.loadBlocks(S.get('lab_blocks_' + this.key, null) || RR.PROJECTS[this.pid].blocks());
      if (mode === 'code') this.editor.set(S.get('lab_code_' + this.key, ''));
      $('labLines').textContent = `${RR.countLines(this.editor.value)} satır`;
    }
    renderTray() {
      const counts = {};
      (this.hw ? this.hw.parts : []).forEach((p) => (counts[p.type] = (counts[p.type] || 0) + 1));
      RR.renderPartTray($('labParts'), { counts, onPick: (t) => { this.circuit.addPart(t); this.renderTray(); } });
    }

    open(pid, key) {
      this.build();
      if (!RR.PROJECTS[pid]) pid = 'robot';
      this.stop();
      this.pid = pid;
      this.key = key || pid;
      const P = RR.PROJECTS[pid];
      this.projDef = { kind: 'lab', sub: pid, name: P.title };
      const proj = RR.Projects && RR.Projects.get(this.key);
      $('labTitle').innerHTML = `${P.icon} ${proj ? proj.name : P.title} <span class="muted">· ${P.level}</span>`;
      $('labDesc').textContent = P.desc;
      this.hw = S.get('lab_hw_' + this.key, null) || RR.projectHw(pid);
      this.done = new Set(S.get('lab_done_' + this.key, []));
      this.mem = P.missions.map(() => ({}));
      this.serial = [];
      this.serialVer++;
      this.circuit.view = null;
      this.blocksFor = null;
      this.editor.set(S.get('lab_code_' + this.key, '') || '// Kod yazmak için bloklar ya da bu editör.\nvoid setup() {\n  Serial.begin(9600);\n}\n\nvoid loop() {\n}\n');
      this.showLeft(this.leftTab === 'code' ? 'code' : 'parts');
      this.onHwChange('open');
      this.circuit.render();
      this.renderMissions();
      this.log(`${P.icon} Atölye açıldı. Soldan parçaları tek tek al, kabloları bağla, sonra 🧩 Kod sekmesinde programla ve ▶ ÇALIŞTIR'a bas.`, 'sys');
      setTimeout(() => { if (this.ws) Blockly.svgResize(this.ws); this.circuit.fit(); this.circuit.render(); }, 30);
    }

    loadBlocks(json) {
      this._userBlocks = false;
      this._loading = true;
      try { this.ws.clear(); Blockly.serialization.workspaces.load(json, this.ws); }
      catch (e) { this.ws.clear(); Blockly.serialization.workspaces.load(RR.PROJECTS[this.pid].blocks(), this.ws); }
      this._loading = false;
      if (this.sync) this.regenerate();
    }
    regenerate() {
      this.editor.set(RR.generateCode(this.ws, RR.PROJECTS[this.pid].title));
      this.saveCode();
      this.dirty = true;
      $('labLines').textContent = `${RR.countLines(this.editor.value)} satır`;
    }
    setSync(on) {
      this.sync = on;
      $('labManual').hidden = on;
      const b = $('labSync');
      b.textContent = on ? 'Bloklar → Kod senkron' : 'Elle kod modu';
      b.classList.toggle('off', !on);
      if (this.key) S.set('lab_mode_' + this.key, on ? 'blocks' : 'code');
    }
    saveCode() { if (this.key) RR.Projects && RR.Projects.touch(this.key); if (this.key) S.set('lab_code_' + this.key, this.editor.value); }

    /** Öğrenci gerçekten bir şey değiştirdiğinde projeyi "Projelerim"e ekle */
    markTouched() {
      if (!RR.Projects || !this.key) return;
      if (!RR.Projects.get(this.key)) RR.Projects.ensure(this.key, this.projDef);
      RR.Projects.touch(this.key);
    }

    onHwChange(kind) {
      if (kind && kind !== 'open') this.markTouched();
      S.set('lab_hw_' + this.key, this.hw);
      if (RR.Projects) RR.Projects.touch(this.key);
      if (this.leftTab !== 'code' && kind === 'part') this.renderTray();
      this.profile = HW.analyze(this.hw, 'lab');
      if (this.dev) this.dev.hal.p = this.profile;
      this.renderChecks();
    }

    resetDevice() {
      this.t = 0;
      const hal = new HW.HAL(this.profile);
      const self = this;
      this.dev = {
        hal,
        get profile() { return self.profile; },
        time: () => this.t,
        env: (id) => {
          const p = this.hw.parts.find((x) => x.id === id);
          if (!p) return 0;
          const c = HW.CATALOG[p.type];
          if (p.props.env != null) return p.props.env;
          return c.control === 'slider' ? c.range[2] : c.control === 'distance' ? 60 : c.control === 'line3' ? [0, 1, 0] : 0;
        },
        readUS: () => { const p = this.hw.parts.find((x) => x.type === 'hcsr04'); return p ? this.dev.env(p.id) : 400; },
        readLine: (k) => { const p = this.hw.parts.find((x) => x.type === 'ir3'); return p ? this.dev.env(p.id)[{ L: 0, M: 1, R: 2 }[k]] : 0; },
        servos: {}, lcd: { lines: [], light: true },
        onError: (msg, line) => { this.log(`✖ Çalışma hatası${line ? ` (satır ${line})` : ''}: ${msg}`, 'err'); if (line) { RR.showCode('labView'); this.editor.markError(line); } this.running = false; this.updateButtons(); },
      };
      this.runtime = null;
      this.circuit && this.circuit.updateLive();
    }

    run() {
      this.markTouched();
      this.resetDevice();
      const res = RR.compile(this.editor.value);
      if (res.error) { RR.showCode('labView'); this.log('✖ Derleme hatası: ' + res.error, 'err'); RR.toast('Derleme hatası — Seri Monitör\'e bak', 'err'); return; }
      try { this.runtime = RR.createRuntime(res, this.dev, (t, cls) => this.log(t, cls)); }
      catch (e) { this.log('✖ ' + e.message, 'err'); return; }
      this.editor.markError(null);
      this.mem = RR.PROJECTS[this.pid].missions.map(() => ({}));
      this.running = true;
      this.dirty = false;
      this.log(`▶ Kod karta yüklendi (${RR.countLines(this.editor.value)} satır) — çalışıyor.`, 'sys');
      this.updateButtons();
    }
    stop() {
      if (!this.running) return;
      this.running = false;
      this.log('■ Durduruldu.', 'sys');
      this.updateButtons();
    }
    updateButtons() {
      $('labRun').textContent = this.running ? '↻ YENİDEN YÜKLE' : '▶ ÇALIŞTIR';
      $('labStop').disabled = !this.running;
      $('labState').textContent = this.running ? 'Çalışıyor' : 'Durdu';
      $('labState').className = 'badge ' + (this.running ? '' : 'off');
    }

    log(text, cls) {
      this.serial.push({ t: this.t, text, cls });
      if (this.serial.length > 400) this.serial.splice(0, 100);
      this.serialVer++;
    }

    frame(dt) {
      if (this.running && this.runtime) {
        let n = Math.round(dt / RR.CONST.STEP);
        while (n-- > 0 && this.running) { this.t += RR.CONST.STEP; this.runtime.tick(RR.CONST.STEP); }
        // tone sesleri
        this.sound();
        this.checkMissions();
      }
      this._liveT = (this._liveT || 0) + dt;
      if (this._liveT > 0.05) { this._liveT = 0; this.circuit.updateLive(); }
      if (this.serialVer !== this._sv) {
        this._sv = this.serialVer;
        const el = $('labSerial');
        const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
        el.innerHTML = this.serial.slice(-200).map((l) => `<div class="${l.cls || ''}"><span class="t">${RR.fmtTime(l.t, ':')}</span>${esc(l.text)}</div>`).join('');
        el.scrollTop = el.scrollHeight;
      }
    }

    sound() {
      if (!this.dev) return;
      const buz = Object.entries(this.profile.parts).find(([, s]) => s.type === 'buzzer' && s.ok);
      let f = 0;
      if (buz) {
        const pin = buz[1].pins['+'];
        const t = this.dev.hal.tones[pin];
        if (t && this.t < t.until) f = t.f;
        else if (this.dev.hal.level(pin) > 0) f = 2300;
      }
      RR.beep(f);
    }

    checker() {
      const self = this;
      const pin = (id, n) => { const s = self.profile.parts[id]; return s ? (s.pins[n] ?? null) : null; };
      return {
        pin, level: (p) => (p == null ? 0 : self.dev.hal.level(p)), env: (id) => self.dev.env(id), time: () => self.t,
        tone: (p) => { const t = p != null && self.dev.hal.tones[p]; return !!(t && self.t < t.until); },
        lcd: () => (self.dev.lcd.lines || []).join(' '), hw: () => self.hw, profile: () => self.profile, servos: () => self.dev.servos,
      };
    }
    checkMissions() {
      const P = RR.PROJECTS[this.pid];
      const L = this.checker();
      let changed = false;
      P.missions.forEach((m, i) => {
        if (this.done.has(i)) return;
        let ok = false;
        try { ok = m.check(L, this.mem[i]); } catch (e) { ok = false; }
        if (ok) { this.done.add(i); changed = true; this.log(`🏅 Görev tamamlandı: ${m.t}`, 'sys'); RR.toast('🏅 Görev tamamlandı!', 'ok'); }
      });
      if (changed) { S.set('lab_done_' + this.key, [...this.done]); this.renderMissions(); }
    }

    renderMissions() {
      const P = RR.PROJECTS[this.pid];
      const n = this.done.size;
      $('lab-missions').innerHTML = `
        <div class="mission-progress"><div style="width:${(n / P.missions.length) * 100}%"></div></div>
        <div class="muted" style="font-size:12px">${n}/${P.missions.length} görev tamamlandı</div>
        ${P.missions.map((m, i) => `<div class="mission ${this.done.has(i) ? 'done' : ''}"><span>${this.done.has(i) ? '🏅' : '◯'}</span><div>${m.t}</div></div>`).join('')}
        <div class="section-title" style="margin-top:10px">💡 İpuçları</div>
        ${P.tips.map((t) => `<div class="tip">${t}</div>`).join('')}
        <button class="mini-btn" id="labResetMissions" style="margin-top:6px">Görevleri sıfırla</button>`;
      $('labResetMissions').onclick = () => { this.done.clear(); S.set('lab_done_' + this.key, []); this.renderMissions(); };
    }
    renderChecks() {
      const p = this.profile;
      const ico = { err: '✖', warn: '⚠', ok: '✔', info: 'ℹ' };
      $('lab-checks').innerHTML = `
        <div class="health"><b>${p.score}</b><span>Devre sağlığı</span></div>
        ${p.issues.map((i) => `<div class="issue ${i.lv}"><span>${ico[i.lv]}</span>${i.t}</div>`).join('') || '<div class="empty">Henüz parça yok.</div>'}
        <div class="section-title" style="margin-top:8px">Pin haritası</div>
        ${p.pinMap.length ? `<table class="board">${p.pinMap.map((r) => `<tr><td class="mono">${r.pin}</td><td>${r.to.join(', ')}</td></tr>`).join('')}</table>` : '<div class="empty">Karta bağlı kablo yok.</div>'}`;
      $('labHealth').textContent = `Devre: ${p.score}%`;
      $('labHealth').className = 'badge ' + (p.errs ? 'bad' : p.warns ? 'off' : '');
    }

    reportData() {
      return { title: RR.PROJECTS[this.pid].title, team: 'Takım A', hw: this.hw, profile: this.profile, code: this.editor.value, missions: RR.PROJECTS[this.pid].missions.map((m, i) => ({ t: m.t, done: this.done.has(i) })) };
    }
  };

  /* basit buzzer sesi (WebAudio) — yalnızca kullanıcı etkileşiminden sonra çalar */
  let actx = null, osc = null, gain = null, curF = 0;
  RR.beep = function (f) {
    if (f === curF) return;
    curF = f;
    try {
      if (!actx) { if (!f) return; actx = new (window.AudioContext || window.webkitAudioContext)(); gain = actx.createGain(); gain.gain.value = 0; gain.connect(actx.destination); osc = actx.createOscillator(); osc.type = 'square'; osc.connect(gain); osc.start(); }
      if (f) { osc.frequency.setValueAtTime(f, actx.currentTime); gain.gain.setTargetAtTime(0.04, actx.currentTime, 0.01); }
      else gain.gain.setTargetAtTime(0, actx.currentTime, 0.01);
    } catch (e) { /* ses kapalı olabilir */ }
  };
})();
