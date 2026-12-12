/* ModeRABOT — sunucu açıkken giriş/kayıt kartı: Giriş yap · Bireysel hesap · Takım hesabı
   ve takım hesabının profil paneli. Sunucu işlemleri RR.Cloud üzerinden (cloud.js). */
(function () {
  const RR = (window.RR = window.RR || {});
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const COMP_NAMES = { robotaksi: 'Robotaksi-Binek Otonom Araç', kargo: 'TEKNOFEST Robolig', ika: 'İnsansız Kara Aracı', verim: 'Efficiency Challenge' };
  const limits = () => (RR.Cloud && RR.Cloud.comps) || { robotaksi: [3, 6], kargo: [2, 5], ika: [3, 6], verim: [3, 6] };

  const state = { tab: 'login', loginKind: 'team', comp: null, size: 0 };

  const field = (id, label, attrs = '') => `<label class="ca-field">${label}<input id="${id}" ${attrs}/></label>`;
  const pw = (id, label, ac = 'current-password') => field(id, label, `type="password" minlength="6" autocomplete="${ac}" placeholder="En az 6 karakter"`);

  function loginPane() {
    const team = state.loginKind === 'team';
    return `<div class="ca-seg" role="tablist" aria-label="Giriş türü">
        <button type="button" role="tab" aria-selected="${team}" class="${team ? 'on' : ''}" data-lk="team">Takım ile</button>
        <button type="button" role="tab" aria-selected="${!team}" class="${!team ? 'on' : ''}" data-lk="personal">Bireysel</button></div>
      ${team
        ? `<p class="ca-note">Takımı kuran kişinin söylediği takım adı ve şifreyi, kendi e-postanla yaz.</p>
           ${field('caTeam', 'Takım adı', 'maxlength="32" autocomplete="organization" placeholder="ör. Şimşek Robotik"')}
           ${field('caEmail', 'E-postan', 'type="email" autocomplete="email" placeholder="ornek@okul.com"')}
           ${field('caName', 'Adın <span class="muted">(ilk girişte)</span>', 'maxlength="40" autocomplete="name" placeholder="ör. Elif Yılmaz"')}
           ${pw('caPw', 'Takım şifresi')}`
        : `${field('caEmail', 'E-posta', 'type="email" autocomplete="email" placeholder="ornek@okul.com"')}
           ${pw('caPw', 'Şifre')}`}
      <button type="button" class="ca-go" id="caSubmit">${team ? 'Takıma gir' : 'Giriş yap'}</button>
      <button type="button" class="ca-link" data-tab="reset">Şifremi unuttum</button>`;
  }

  function resetPane() {
    const team = state.loginKind === 'team';
    if (state.newCode) return `<div class="ca-code-box"><b>Şifren yenilendi.</b><p class="ca-note">Yeni kurtarma kodun aşağıda. Eski kod artık çalışmaz; bunu bir yere yaz.</p><code class="ca-code">${esc(state.newCode)}</code></div>
      <button type="button" class="ca-go" id="caBack">Yeni şifreyle giriş yap</button>`;
    return `<div class="ca-seg" role="tablist" aria-label="Hesap türü">
        <button type="button" role="tab" aria-selected="${team}" class="${team ? 'on' : ''}" data-lk="team">Takım şifresi</button>
        <button type="button" role="tab" aria-selected="${!team}" class="${!team ? 'on' : ''}" data-lk="personal">Bireysel şifre</button></div>
      <p class="ca-note">Hesabı açarken sana verilen <b>kurtarma kodu</b> ile yeni şifre belirlersin.${team ? ' Takımın kodunu takımı kuran kişi saklar.' : ''}</p>
      ${team ? field('caTeam', 'Takım adı', 'maxlength="32" autocomplete="organization"') : field('caEmail', 'E-posta', 'type="email" autocomplete="email"')}
      ${field('caCode', 'Kurtarma kodu', 'maxlength="20" autocomplete="off" spellcheck="false" placeholder="ABCD-EFGH-JKLM"')}
      ${pw('caPw', 'Yeni şifre', 'new-password')}
      ${pw('caPw2', 'Yeni şifre (tekrar)', 'new-password')}
      <button type="button" class="ca-go" id="caSubmit">Şifreyi yenile</button>
      <button type="button" class="ca-link" data-tab="login">Girişe dön</button>`;
  }

  function personalPane() {
    return `<p class="ca-note">Projelerin yalnızca sana ait olur. Hangi bilgisayardan girersen gir aynı projeleri görürsün.</p>
      ${field('caName', 'Adın', 'maxlength="40" autocomplete="name" placeholder="ör. Elif Yılmaz"')}
      ${field('caEmail', 'E-posta', 'type="email" autocomplete="email" placeholder="ornek@okul.com"')}
      ${pw('caPw', 'Şifre', 'new-password')}
      ${pw('caPw2', 'Şifre (tekrar)', 'new-password')}
      ${RR.avatarPickerHtml ? RR.avatarPickerHtml() : ''}
      <button type="button" class="ca-go" id="caSubmit">Hesabımı aç</button>`;
  }

  function teamPane() {
    const L = limits();
    const c = state.comp;
    const [min, max] = c ? L[c] : [0, 0];
    if (c && (state.size < min || state.size > max)) state.size = min;
    const n = state.size;
    return `<ol class="ca-steps">
      <li><h3>Yarışma alanını seç</h3>
        <div class="ca-comps" role="radiogroup" aria-label="Yarışma alanı">${Object.keys(COMP_NAMES).map((k) => `<button type="button" role="radio" aria-checked="${c === k}" class="ca-comp ${c === k ? 'on' : ''}" data-comp="${k}"><b>${COMP_NAMES[k]}</b><span>${L[k][0]}–${L[k][1]} kişi</span></button>`).join('')}</div></li>
      <li class="${c ? '' : 'ca-locked'}"><h3>Takım kaç kişi?</h3>
        ${c ? `<p class="ca-note">${COMP_NAMES[c]} için en az <b>${min}</b>, en çok <b>${max}</b> kişi.</p>
        <div class="ca-sizes" role="radiogroup" aria-label="Kişi sayısı">${Array.from({ length: max - min + 1 }, (_, i) => min + i).map((k) => `<button type="button" role="radio" aria-checked="${n === k}" class="${n === k ? 'on' : ''}" data-size="${k}">${k}</button>`).join('')}</div>` : '<p class="ca-note">Önce alanı seç.</p>'}</li>
      <li class="${c ? '' : 'ca-locked'}"><h3>Takım adı ve ortak şifre</h3>
        ${c ? `${field('caTeam', 'Takım adı', 'maxlength="32" autocomplete="organization" placeholder="ör. Şimşek Robotik"')}
        ${field('caName', 'Senin adın (takımı kuran)', 'maxlength="40" autocomplete="name" placeholder="ör. Elif Yılmaz"')}
        ${pw('caPw', 'Takım şifresi', 'new-password')}
        ${pw('caPw2', 'Takım şifresi (tekrar)', 'new-password')}
        <p class="ca-note">Bu şifreyi takım arkadaşlarına sen söyleyeceksin. Herkes aynı şifreyle girer.</p>` : ''}</li>
      <li class="${c ? '' : 'ca-locked'}"><h3>Üyelerin e-postaları</h3>
        ${c ? `<div class="ca-emails">${Array.from({ length: n }, (_, i) => `<label class="ca-email"><span>${i + 1}</span><input data-em="${i}" type="email" autocomplete="${i === 0 ? 'email' : 'off'}" placeholder="${i === 0 ? 'Senin e-postan' : (i + 1) + '. üyenin e-postası'}" aria-label="${i === 0 ? 'Senin e-postan' : (i + 1) + '. üyenin e-postası'}"/></label>`).join('')}</div>
        <p class="ca-note">Yalnızca bu e-postalar takıma girebilir.</p>` : ''}</li>
    </ol>
    <button type="button" class="ca-go" id="caSubmit" ${c ? '' : 'disabled'}>Takımı kur</button>`;
  }

  RR.cloudAuthHtml = () => {
    const tabs = [['login', 'Giriş yap'], ['personal', 'Bireysel hesap'], ['team', 'Takım hesabı']];
    const ma = RR.Cloud && RR.Cloud.ssoUrl ? `<div class="ca-ma">
        <button type="button" class="ca-go" id="caMa">Mode Academy hesabımla gir</button>
        <p class="ca-note">Mode Academy'ye ya da atölyeye kayıtlıysan ayrı hesap açma. Bu düğmeyle ya da aşağıda Mode Academy e-posta ve şifrenle gir, projelerin hesabında kalır.</p>
        <div class="ca-or"><span>ya da</span></div></div>` : '';
    return `<div class="acc-login ca">${ma}
      <div class="ca-tabs" role="tablist">${tabs.map(([k, l]) => { const on = state.tab === k || (k === 'login' && state.tab === 'reset'); return `<button type="button" role="tab" aria-selected="${on}" class="${on ? 'on' : ''}" data-tab="${k}">${l}</button>`; }).join('')}</div>
      <div class="ca-pane" id="caPane">${state.tab === 'login' ? loginPane() : state.tab === 'reset' ? resetPane() : state.tab === 'personal' ? personalPane() : teamPane()}</div>
      <div class="acc-err" id="caErr" role="alert"></div>
    </div>`;
  };

  RR.bindCloudAuth = (root) => {
    const card = root.querySelector('.ca');
    if (!card) return;
    const keep = () => { const v = {}; card.querySelectorAll('input[id],input[data-em]').forEach((i) => (v[i.id || 'em' + i.dataset.em] = i.value)); return v; };
    const restore = (v) => card.querySelectorAll('input[id],input[data-em]').forEach((i) => { const k = i.id || 'em' + i.dataset.em; if (v[k] != null && i.type !== 'password') i.value = v[k]; });
    const redraw = () => { const v = keep(); card.outerHTML = RR.cloudAuthHtml(); RR.bindCloudAuth(root); restore(v); };
    card.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { state.tab = b.dataset.tab; state.newCode = null; redraw(); }));
    if ($('caMa')) $('caMa').onclick = () => RR.Cloud.maGiris();
    if ($('caBack')) $('caBack').onclick = () => { state.tab = 'login'; state.newCode = null; redraw(); };
    card.querySelectorAll('[data-lk]').forEach((b) => (b.onclick = () => { state.loginKind = b.dataset.lk; redraw(); }));
    card.querySelectorAll('[data-comp]').forEach((b) => (b.onclick = () => { state.comp = b.dataset.comp; state.size = limits()[state.comp][0]; redraw(); }));
    card.querySelectorAll('[data-size]').forEach((b) => (b.onclick = () => { state.size = +b.dataset.size; redraw(); }));
    let avatar = null;
    if (RR.bindAvatarPicker) RR.bindAvatarPicker(card, (a) => (avatar = a));
    const err = (m) => { $('caErr').textContent = m || ''; };
    const val = (id) => ($(id) ? $(id).value.trim() : '');
    const btn = $('caSubmit');
    const submit = async () => {
      err('');
      try {
        if (state.tab === 'login') {
          if (state.loginKind === 'team') {
            if (!val('caTeam') || !val('caEmail') || !$('caPw').value) return err('Takım adı, e-posta ve takım şifresini yaz.');
            btn.disabled = true; btn.textContent = 'Giriliyor…';
            await RR.Cloud.loginTeam({ teamName: val('caTeam'), email: val('caEmail'), name: val('caName'), password: $('caPw').value });
          } else {
            if (!val('caEmail') || !$('caPw').value) return err('E-posta ve şifreyi yaz.');
            btn.disabled = true; btn.textContent = 'Giriliyor…';
            await RR.Cloud.login({ email: val('caEmail'), password: $('caPw').value });
          }
        } else if (state.tab === 'reset') {
          const team = state.loginKind === 'team';
          if (!(team ? val('caTeam') : val('caEmail')) || !val('caCode')) return err(team ? 'Takım adını ve kurtarma kodunu yaz.' : 'E-postanı ve kurtarma kodunu yaz.');
          if ($('caPw').value.length < 6) return err('Yeni şifre en az 6 karakter olmalı.');
          if ($('caPw').value !== $('caPw2').value) return err('İki şifre aynı değil.');
          btn.disabled = true; btn.textContent = 'Yenileniyor…';
          const r = await RR.Cloud.reset({ kind: team ? 'team' : 'personal', teamName: val('caTeam'), email: val('caEmail'), code: val('caCode'), password: $('caPw').value });
          state.newCode = r.recovery; redraw(); return;
        } else if (state.tab === 'personal') {
          if ($('caPw').value !== $('caPw2').value) return err('İki şifre aynı değil.');
          btn.disabled = true; btn.textContent = 'Hesap açılıyor…';
          await RR.Cloud.register({ name: val('caName'), email: val('caEmail'), password: $('caPw').value, avatar });
        } else {
          const emails = [...card.querySelectorAll('[data-em]')].map((i) => i.value.trim());
          if (emails.some((e) => !e)) return err(`${emails.length} üyenin de e-postasını yaz.`);
          if ($('caPw').value !== $('caPw2').value) return err('İki takım şifresi aynı değil.');
          btn.disabled = true; btn.textContent = 'Takım kuruluyor…';
          await RR.Cloud.registerTeam({ comp: state.comp, size: state.size, teamName: val('caTeam'), creatorName: val('caName'), password: $('caPw').value, emails });
        }
      } catch (e) {
        err(e.message);
        btn.disabled = false;
        btn.textContent = state.tab === 'reset' ? 'Şifreyi yenile' : state.tab === 'login' ? (state.loginKind === 'team' ? 'Takıma gir' : 'Giriş yap') : state.tab === 'personal' ? 'Hesabımı aç' : 'Takımı kur';
      }
    };
    if (btn) btn.onclick = submit;
    card.querySelectorAll('input').forEach((i) => (i.onkeydown = (e) => { if (e.key === 'Enter') submit(); }));
  };

  /** takım hesabıyla girilmişse profilin altında takım paneli */
  RR.teamPanelHtml = (u) => {
    const t = u && u.team;
    if (!t) return '';
    const joined = t.members.filter((m) => m.joined).length;
    const owner = t.owner === u.email;
    const ownerName = (t.members.find((m) => m.email === t.owner) || {}).name || t.owner;
    const max = t.max || t.members.length, min = t.min || 1;
    return `<section class="team-panel">
      <div class="tp-head"><div><span class="tp-kicker">${esc(COMP_NAMES[t.comp] || t.comp)}</span><h2>${esc(t.name)}</h2></div>
        <div class="tp-count"><b>${joined}/${t.members.length}</b><span>üye giriş yaptı</span></div></div>
      <ul class="tp-members">${t.members.map((m) => `<li class="${m.joined ? 'in' : ''}"><span class="tp-dot" aria-hidden="true"></span><span class="tp-name">${esc(m.name || m.email.split('@')[0])}</span><span class="tp-mail">${esc(m.email)}</span><span class="tp-st">${m.email === u.email ? 'Sen' : m.joined ? 'Takımda' : 'Davet bekliyor'}${m.email === t.owner ? ' · kurucu' : ''}</span>${owner && m.email !== t.owner ? `<button type="button" class="tp-rm" data-rm="${esc(m.email)}" ${t.members.length <= min ? `disabled title="En az ${min} kişi olmalı"` : ''}>Çıkar</button>` : ''}</li>`).join('')}</ul>
      ${owner ? `<div class="tp-add">${t.members.length < max ? `<label class="ca-field">Takıma üye ekle <span class="muted">(${t.members.length}/${max} kişi)</span><span class="tp-add-row"><input id="tpAddEmail" type="email" autocomplete="off" placeholder="yeni üyenin e-postası"/><button type="button" class="mini-btn" id="tpAdd">Ekle</button></span></label>` : `<p class="ca-note">Takım dolu: bu alanda en çok ${max} kişi olabilir.</p>`}<div class="acc-err" id="tpErr" role="alert"></div></div>` : `<p class="ca-note tp-owner-note">Üye ekleme, çıkarma ve takım şifresini <b>${esc(ownerName)}</b> (takımı kuran) değiştirir.</p>`}
      <p class="tp-how">Takım arkadaşların kendi bilgisayarlarından <b>Hesabım → Giriş yap → Takım ile</b> sekmesinde takım adı, kendi e-postaları ve takım şifresiyle girer. Takımdaki tüm projeleri herkes görür; biri kaydedince diğerleri 30 saniye içinde son hâlini alır.</p>
    </section>`;
  };
  /* hesap ayarları: kurtarma kodu uyarısı, şifre değiştirme, yeni kurtarma kodu */
  RR.accountSettingsHtml = (u) => {
    const fresh = sessionStorage.getItem('mrb_recovery');
    const canEdit = !u.team || u.team.owner === u.email;
    return `${fresh ? `<section class="ca-code-box acc-recovery" id="accRecovery"><b>Kurtarma kodunu bir yere yaz</b>
        <p class="ca-note">${u.team ? 'Takım şifresi' : 'Şifren'} unutulursa giriş ekranındaki <b>Şifremi unuttum</b> ile bu kodla yenilenir. Bu kod bir daha gösterilmez.</p>
        <code class="ca-code">${esc(fresh)}</code><button type="button" class="mini-btn" id="accRecOk">Yazdım, kapat</button></section>` : ''}
      ${canEdit ? `<details class="acc-set"><summary>Hesap ayarları</summary>
        <div class="acc-set-grid">
          <div class="acc-set-box"><h3>${u.team ? 'Takım şifresini değiştir' : 'Şifreni değiştir'}</h3>
            ${pw('setCur', u.team ? 'Şu anki takım şifresi' : 'Şu anki şifren')}
            ${pw('setPw', 'Yeni şifre', 'new-password')}
            ${pw('setPw2', 'Yeni şifre (tekrar)', 'new-password')}
            <button type="button" class="mini-btn" id="setPwGo">Şifreyi değiştir</button>
            <p class="ca-note">${u.team ? 'Değişince diğer üyelerin oturumu kapanır; yeni şifreyi onlara söyle.' : 'Değişince diğer bilgisayarlardaki oturumların kapanır.'}</p></div>
          <div class="acc-set-box"><h3>Kurtarma kodu</h3>
            <p class="ca-note">${u.team ? 'Takım şifresi' : 'Şifren'} unutulursa giriş ekranındaki <b>Şifremi unuttum</b> ile bu kod yazılıp yeni şifre belirlenir. Kodu kaybettiysen yenisini al; eskisi geçersiz olur.</p>
            <div id="setCodeOut"></div>
            <button type="button" class="mini-btn" id="setCodeGo">Yeni kurtarma kodu al</button></div>
        </div><div class="acc-err" id="setErr" role="alert"></div><div class="acc-ok" id="setOk" role="status"></div></details>` : ''}`;
  };

  RR.bindAccountSettings = (root, u) => {
    const q = (id) => root.querySelector('#' + id);
    if (q('accRecOk')) q('accRecOk').onclick = () => { sessionStorage.removeItem('mrb_recovery'); q('accRecovery').remove(); };
    const say = (bad, good) => { if (q('setErr')) q('setErr').textContent = bad || ''; if (q('setOk')) q('setOk').textContent = good || ''; };
    if (q('setPwGo')) q('setPwGo').onclick = async (e) => {
      const b = e.currentTarget;
      say();
      if (q('setPw').value.length < 6) return say('Yeni şifre en az 6 karakter olmalı.');
      if (q('setPw').value !== q('setPw2').value) return say('İki yeni şifre aynı değil.');
      b.disabled = true;
      try {
        await RR.Cloud.changePassword(q('setCur').value, q('setPw').value);
        ['setCur', 'setPw', 'setPw2'].forEach((i) => (q(i).value = ''));
        say('', u.team ? 'Takım şifresi değişti. Yeni şifreyi takım arkadaşlarına söyle.' : 'Şifren değişti.');
      } catch (x) { say(x.message); }
      b.disabled = false;
    };
    if (q('setCodeGo')) q('setCodeGo').onclick = async (e) => {
      const b = e.currentTarget;
      say();
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Eski kod geçersiz olacak. Yine de al'; return; }
      b.disabled = true;
      try {
        const code = await RR.Cloud.newRecovery();
        q('setCodeOut').innerHTML = `<code class="ca-code">${esc(code)}</code><p class="ca-note">Bunu bir yere yaz. Sayfadan çıkınca bir daha gösterilmez.</p>`;
        b.remove();
      } catch (x) { say(x.message); b.disabled = false; }
    };
    // takım üyeleri (yalnızca kurucu görür)
    const tErr = (m) => { if (q('tpErr')) q('tpErr').textContent = m || ''; };
    const add = async () => {
      const v = q('tpAddEmail').value.trim();
      if (!v) return tErr('Yeni üyenin e-postasını yaz.');
      q('tpAdd').disabled = true;
      try { await RR.Cloud.addMember(v); RR.toast('Üye eklendi. Takım adını ve şifreyi ona söyle.', 'ok'); RR.renderAccount(); }
      catch (x) { tErr(x.message); q('tpAdd').disabled = false; }
    };
    if (q('tpAdd')) { q('tpAdd').onclick = add; q('tpAddEmail').onkeydown = (e) => { if (e.key === 'Enter') add(); }; }
    root.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = async () => {
      tErr();
      if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Emin misin?'; b.classList.add('warn'); return; }
      b.disabled = true;
      try { await RR.Cloud.removeMember(b.dataset.rm); RR.toast('Üye takımdan çıkarıldı.', 'ok'); RR.renderAccount(); }
      catch (x) { tErr(x.message); b.disabled = false; }
    }));
  };
})();
