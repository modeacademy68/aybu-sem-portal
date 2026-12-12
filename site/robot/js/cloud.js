/* ModeRABOT — bulut katmanı: kendi sunucumuzdaki PHP API (api/index.php) ile
   - Bireysel hesap: e-posta + şifre
   - Takım hesabı: takım adı + üyenin e-postası + tek ortak takım şifresi
   Tüm kayıtlar (projeler, devreler, kodlar, sonuçlar) anahtar/değer olarak sunucuya eşitlenir.
   Takımdaki herkes aynı veri alanını paylaşır; 30 sn'de bir takım arkadaşlarının değişiklikleri çekilir.
   Sunucu yoksa (ör. yerel önizleme) hiçbir şey yapmaz; site yerel modda çalışır. */
(function () {
  const RR = (window.RR = window.RR || {});
  const Cloud = (RR.Cloud = { enabled: false, ready: false, user: null, status: 'off', lastSync: 0, comps: null });

  const ep = (r, qs = '') => `api/index.php?r=${r}${qs}`;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  /* Sunucu anlık meşgulse ya da bağlantı koptuysa 3 kez yeniden dener (aynı anda çok öğrenci girerken) */
  const api = async (r, opts = {}, qs = '') => {
    let last;
    for (let i = 0; i < 3; i++) {
      if (i) await wait(700 * i + Math.random() * 600);
      let res;
      try { res = await fetch(ep(r, qs), { credentials: 'same-origin', ...opts, headers: { 'Content-Type': 'application/json', 'X-RR': '1', ...(opts.headers || {}) } }); }
      catch { last = Object.assign(new Error('İnternet bağlantısı koptu ya da sunucuya ulaşılamadı. Tekrar dene.'), { status: 0 }); continue; }
      const j = await res.json().catch(() => null);
      if (res.ok && j) return j;
      last = Object.assign(new Error((j && j.error) || 'Sunucu şu an meşgul. Birkaç saniye sonra tekrar dene.'), { status: res.status });
      // yalnızca sunucu hatası / ağ sorunu yeniden denenir; "şifre yanlış" gibi cevaplar hemen gösterilir
      if (j && j.error && res.status < 500) throw last;
    }
    throw last;
  };
  const setStatus = (st) => { Cloud.status = st; document.querySelectorAll('[data-cloud-status]').forEach((e) => (e.textContent = Cloud.statusText())); };
  const hhmm = (t) => new Date(t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  Cloud.statusText = () => ({
    connecting: 'Sunucuya bağlanıyor…',
    syncing: 'Kaydediliyor…',
    ok: `Sunucuya kaydedildi${Cloud.lastSync ? ' · ' + hhmm(Cloud.lastSync) : ''}`,
    error: 'Sunucuya ulaşılamadı. Değişiklikler bu bilgisayarda bekliyor.',
  }[Cloud.status] || '');

  /* ---------- eşitleme ---------- */
  const prefix = () => RR.userPrefix();
  const metaKey = () => prefix() + '__sync';
  const meta = () => { try { return JSON.parse(localStorage.getItem(metaKey()) || '{}'); } catch { return {}; } };
  const saveMeta = (m) => { try { localStorage.setItem(metaKey(), JSON.stringify(m)); } catch { /* */ } };
  const pending = new Map();
  let timer = null, pullTimer = null, lastServerNow = 0;
  const online = () => { const se = RR.Account.current(); return !!(Cloud.user && se && se.cloud); };

  function queue(k, deleted) {
    const m = meta(); m[k] = Date.now(); saveMeta(m);
    if (!online()) return;
    pending.set(k, deleted);
    clearTimeout(timer);
    timer = setTimeout(flush, 1200);
  }
  async function flush(keepalive) {
    if (!online() || !pending.size) return;
    const m = meta(), p = prefix();
    const items = [...pending.entries()].map(([key, deleted]) => (deleted ? { key, deleted: true, t: m[key] || Date.now() } : { key, value: localStorage.getItem(p + key) ?? 'null', t: m[key] || Date.now() }));
    pending.clear();
    setStatus('syncing');
    try {
      for (let i = 0; i < items.length; i += 200) await api('data', { method: 'PUT', body: JSON.stringify({ items: items.slice(i, i + 200) }), keepalive: !!keepalive });
      Cloud.lastSync = Date.now(); setStatus('ok');
    } catch (e) {
      console.warn('Sunucu kaydı başarısız', e);
      for (const it of items) if (!pending.has(it.key)) pending.set(it.key, !!it.deleted);
      setStatus('error');
      if (e.status === 401) return expired();
      clearTimeout(timer); timer = setTimeout(flush, 8000);
    }
  }
  window.addEventListener('pagehide', () => flush(true));

  // RR.store yazımlarını sunucuya da gönder
  const st = RR.store, oSet = st.set.bind(st), oDel = st.del.bind(st);
  st.set = (k, v) => { oSet(k, v); if (RR.Account && RR.Account.current()) queue(k, false); };
  st.del = (k) => { oDel(k); if (RR.Account && RR.Account.current()) queue(k, true); };

  /* Listeler (projeler, sahalar) tek kayıtta durur: iki üye aynı anda proje açarsa biri diğerini ezmesin diye birleştirilir */
  const MERGE = { projects: 'updated', custom_fields: 'updated', projects_gone: null };
  const parse = (s, d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch { return d; } };
  function mergeList(key, localRaw, serverRaw) {
    if (key === 'projects_gone') return JSON.stringify([...new Set([...parse(localRaw, []), ...parse(serverRaw, [])])].slice(-500));
    const byId = new Map();
    for (const x of [...parse(serverRaw, []), ...parse(localRaw, [])]) {
      if (!x || !x.id) continue;
      const o = byId.get(x.id);
      if (!o || (x.updated || 0) >= (o.updated || 0)) byId.set(x.id, x);
    }
    const gone = new Set(parse(localStorage.getItem(prefix() + 'projects_gone'), []));
    return JSON.stringify([...byId.values()].filter((x) => !gone.has(x.id)));
  }

  /** sunucudakileri indir (daha yeniyse), yerelde olup sunucuda olmayanları yükle */
  async function pull(incremental) {
    if (!incremental) setStatus('syncing');
    const { items, now } = await api('data', {}, incremental && lastServerNow ? '&since=' + (lastServerNow - 5000) : '');
    lastServerNow = now || Date.now();
    const m = meta(), p = prefix();
    let changed = 0;
    const serverT = new Map();
    // önce silinenler listesi, sonra diğerleri
    items.sort((a, b) => (a.key === 'projects_gone' ? -1 : b.key === 'projects_gone' ? 1 : 0));
    for (const x of items) {
      serverT.set(x.key, x.t || 0);
      const local = localStorage.getItem(p + x.key);
      if (x.key in MERGE) {
        const merged = local == null ? x.value : mergeList(x.key, local, x.value);
        if (merged !== local) { localStorage.setItem(p + x.key, merged); changed++; }
        if (merged !== x.value) pending.set(x.key, false);
        m[x.key] = Math.max(m[x.key] || 0, x.t || 0);
        continue;
      }
      if (!(x.key in m) || (x.t || 0) > (m[x.key] || 0)) {
        if (local !== x.value) { localStorage.setItem(p + x.key, x.value); changed++; }
        m[x.key] = x.t || 0;
      }
    }
    saveMeta(m);
    if (!incremental) {
      for (let i = 0; i < localStorage.length; i++) {
        const full = localStorage.key(i);
        if (!full.startsWith(p) || full === metaKey()) continue;
        const k = full.slice(p.length);
        if (!serverT.has(k) || (m[k] || 0) > serverT.get(k)) pending.set(k, false);
      }
    }
    Cloud.lastSync = Date.now();
    setStatus('ok');
    if (pending.size) await flush();
    return changed;
  }

  /** takım arkadaşlarının değişikliklerini düzenli çek; açık listeleri yenile */
  function startTeamPull() {
    clearInterval(pullTimer);
    pullTimer = setInterval(async () => {
      if (!online() || document.hidden) return;
      try {
        const n = await pull(true);
        const v = RR.app && RR.app.view;
        if (v === 'account') { // üyelerin giriş durumunu da yenile
          const before = JSON.stringify((RR.Account.current() || {}).team || null);
          await Cloud.refreshMe();
          if (n || JSON.stringify((RR.Account.current() || {}).team || null) !== before) RR.renderAccount && RR.renderAccount();
          return;
        }
        if (!n) return;
        if (v === 'account') RR.renderAccount && RR.renderAccount();
        else if (v === 'home') RR.app.renderHome && RR.app.renderHome();
        else RR.toast('Takım arkadaşından yeni değişiklik geldi. Görmek için projeyi yeniden aç.', 'ok');
      } catch (e) { if (e.status === 401) expired(); }
    }, 30000);
  }

  /* ---------- giriş / kayıt ---------- */
  async function afterLogin(user, fresh) {
    Cloud.user = user;
    const team = user.kind === 'team' ? user.team : null;
    // takım verisi kişisel verilerle karışmasın: yerel kimlik takıma özel
    const uidKey = team ? `team:${team.id}:${user.email}` : user.email;
    let se = RR.Account.current();
    const switched = !se || se.uidKey !== uidKey;
    if (switched) {
      const old = RR.Account.users().find((x) => x.uidKey === uidKey || (!x.uidKey && !team && x.email === user.email));
      const err = RR.Account.login({ email: user.email, name: user.name, avatar: (old && old.avatar) || Cloud._avatar || null, uidKey });
      if (err) throw new Error(err);
      se = RR.Account.current();
    }
    Object.assign(se, { cloud: true, kind: user.kind, name: user.name, team: team || null });
    localStorage.setItem('rr2_session', JSON.stringify(se));
    const changed = await pull(false);
    startTeamPull();
    if (changed || switched || fresh) { location.hash = '#/hesap'; location.reload(); return; }
    RR.renderUserChip && RR.renderUserChip();
  }
  const run = async (r, body) => {
    setStatus('connecting');
    const { user, recovery } = await api(r, { method: 'POST', body: JSON.stringify(body) });
    if (recovery) sessionStorage.setItem('mrb_recovery', recovery); // yeniden yüklemeden sonra bir kez gösterilir
    await afterLogin(user, true);
  };
  const post = (r, body) => api(r, { method: 'POST', body: JSON.stringify(body || {}) });
  Cloud.changePassword = (current, password) => post('password', { current, password });
  Cloud.newRecovery = async () => (await post('recovery')).code;
  Cloud.reset = (b) => post('reset', b);
  const teamOp = async (r, email) => { const { team } = await post(r, { email }); const se = RR.Account.current(); if (se && team) { se.team = team; localStorage.setItem('rr2_session', JSON.stringify(se)); if (Cloud.user) Cloud.user.team = team; } return team; };
  Cloud.addMember = (email) => teamOp('member_add', email);
  Cloud.removeMember = (email) => teamOp('member_remove', email);
  /* Hesap açma: ilk deneme sunucuda başarılı olup cevabı yolda kaybolduysa, tekrar basınca "zaten var" demek yerine aynı bilgilerle girer */
  Cloud.register = async (b) => {
    Cloud._avatar = b.avatar;
    try { return await run('register', b); }
    catch (e) { if (e.status === 409) { try { return await run('login', { email: b.email, password: b.password }); } catch { /* başka birinin hesabı */ } } throw e; }
  };
  Cloud.login = (b) => run('login', b);
  Cloud.registerTeam = async (b) => {
    Cloud._avatar = b.avatar;
    try { return await run('team_register', b); }
    catch (e) { if (e.status === 409) { try { return await run('team_login', { teamName: b.teamName, email: b.emails[0], name: b.creatorName, password: b.password }); } catch { /* başka takımın adı */ } } throw e; }
  };
  Cloud.loginTeam = (b) => { Cloud._avatar = b.avatar; return run('team_login', b); };
  Cloud.refreshMe = async () => { const { user } = await api('me'); if (user) { Cloud.user = user; const se = RR.Account.current(); if (se) { se.team = user.team || null; localStorage.setItem('rr2_session', JSON.stringify(se)); } } return user; };

  /* Atölyede oturumu açık öğrenci ModeRABOT'u açınca kendiliğinden girer (tarayıcı oturumunda bir kez denenir;
     çıkış yapan için kapanır, "Mode Academy hesabımla gir"e basınca yeniden açılır) */
  function ssoSessiz() {
    if (!Cloud.ssoUrl || sessionStorage.getItem('mrb_sso_denendi') || localStorage.getItem('mrb_sso_kapali')) return false;
    sessionStorage.setItem('mrb_sso_denendi', '1');
    location.replace(Cloud.ssoUrl + '?sessiz=1');
    return true;
  }
  Cloud.maGiris = () => { localStorage.removeItem('mrb_sso_kapali'); location.href = Cloud.ssoUrl; };

  function expired() {
    const se = RR.Account.current();
    Cloud.user = null;
    clearInterval(pullTimer);
    if (se && se.cloud) { RR.toast('Oturum süresi doldu. Tekrar giriş yap.', 'err'); RR.Account.logout(); setTimeout(() => { location.hash = '#/hesap'; location.reload(); }, 1500); }
  }
  Cloud.signOut = async () => {
    try { localStorage.setItem('mrb_sso_kapali', '1'); } catch { /* */ }
    clearTimeout(timer);
    clearInterval(pullTimer);
    try { await flush(); await api('logout', { method: 'POST', body: '{}' }); } catch { /* */ }
    // ortak bilgisayarda başkası görmesin: her şey sunucuya gittiyse bu tarayıcıdaki kopyayı sil
    if (!pending.size) {
      const p = prefix(), se = RR.Account.current();
      Object.keys(localStorage).filter((k) => k.startsWith(p)).forEach((k) => localStorage.removeItem(k));
      if (se) localStorage.setItem('rr2_users', JSON.stringify(RR.Account.users().filter((x) => x.uid !== se.uid)));
    }
    Cloud.user = null;
  };

  // eski arayüz çağrıları için (sınıf görevleri şimdilik yerel)
  Cloud.saveClass = async () => {};
  Cloud.renderButton = () => {};

  Cloud.init = (async () => {
    let cfg;
    try { cfg = await api('config'); } catch { return; } // statik önizleme / çevrimdışı → yerel mod
    if (!cfg.db) return;
    Cloud.db = true;
    Cloud.enabled = cfg.auth === 'password';
    Cloud.comps = cfg.comps || null;
    Cloud.ssoUrl = cfg.sso || ''; // (27.11) Mode Academy (atölye) hesabıyla giriş
    const sso = new URLSearchParams(location.search).get('sso');
    if (sso) {
      sessionStorage.setItem('mrb_sso_denendi', '1');
      history.replaceState(null, '', location.pathname + location.hash);
      if (sso === 'hata') setTimeout(() => RR.toast && RR.toast('Mode Academy girişi tamamlanamadı. Tekrar dene.', 'err'), 900);
    }
    Cloud.ready = true;
    if (!Cloud.enabled) return;
    setStatus('connecting');
    try {
      const { user } = await api('me');
      const se = RR.Account.current();
      if (user) await afterLogin(user, false);
      else if (se && se.cloud) { RR.Account.logout(); location.reload(); return; }
      else if (ssoSessiz()) return;
      else setStatus('off');
    } catch { setStatus('error'); }
    if (RR.app && RR.app.view === 'account') RR.renderAccount();
  })();
})();
