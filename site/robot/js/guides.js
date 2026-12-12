/* RoboRace Academy — sayfa rehberleri: "Bu sayfada ne yaparım?" adım adım bant (öğrenci için). */
(function () {
  const RR = (window.RR = window.RR || {});
  const S = RR.store;

  RR.GUIDES = {
    lab: { mount: '#labView .lab-head', title: '🛠 Atölyede ne yaparım?', steps: [['🧰', 'Soldan bir parçaya tıkla', 'çalışma alanına gelir'], ['🔌', 'Pinlere sırayla tıkla', 'kablo bağlanır'], ['🧩', '"Kod" sekmesini aç', 'bloklarla programla'], ['▶', 'ÇALIŞTIR\'a bas', 'LED yanıyor mu?'], ['🎯', 'Görevleri tamamla', 'sağda madalya kazan']] },
    race: { mount: '#raceView .center-tabs', title: '🏁 Yarışta ne yaparım?', steps: [['🚗', '"Yarışa Hazırlan"a bas', 'garajda kurduğun arabayı seç'], ['🏁', 'Oda ve rakip seç', 'kuralları da ayarla'], ['▶', 'YARIŞA BAŞLA', '3-2-1 ve yarış!'], ['🧩', 'Kod sadece istersen', 'Bloklar ve Kod düğmesi'], ['🎥', 'Kamerayı değiştir', 'Yakın, Takip, Üstten']] },
    field: { mount: '#fieldView .lab-head', title: '🗺 Sahamı nasıl yaparım?', steps: [['✏️', 'Çizgi aletini seç', 'köşelere tıkla (en az 4)'], ['🟧', 'Engel koy', 'koni, kasa, bariyer'], ['🎯', 'Hedef ve başlangıç', 'komut sahası için'], ['💾', 'Kaydet', 'adını yazmayı unutma'], ['🧪', 'Garajda test et', 'arabanla dene']] },
  };

  RR.mountGuide = function (key) {
    const G = RR.GUIDES[key];
    const anchor = document.querySelector(G.mount);
    if (!anchor) return;
    let bar = document.getElementById('guide_' + key);
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'guide_' + key;
      bar.className = 'guide-bar';
      anchor.insertAdjacentElement('afterend', bar);
      // tekrar açma düğmesi
      const btn = document.createElement('button');
      btn.className = 'mini-btn guide-open';
      btn.textContent = '❓ Nasıl?';
      btn.title = 'Bu sayfanın rehberini göster';
      btn.onclick = () => { S.set('guide_off_' + key, false); RR.mountGuide(key); };
      const host = anchor.querySelector('.lab-actions') || anchor;
      host.appendChild(btn);
      bar._btn = btn;
    }
    const off = S.get('guide_off_' + key, false);
    bar.hidden = off;
    bar._btn.hidden = !off;
    bar.innerHTML = `<b class="guide-title">${G.title}</b>
      <ol class="guide-steps">${G.steps.map(([i, t, d], n) => `<li><span class="gs-n">${n + 1}</span><span class="gs-i">${i}</span><span><b>${t}</b><small>${d}</small></span></li>`).join('')}</ol>
      <button class="mini-btn guide-ok">Anladım ✓</button>`;
    bar.querySelector('.guide-ok').onclick = () => { S.set('guide_off_' + key, true); RR.mountGuide(key); };
  };
})();
