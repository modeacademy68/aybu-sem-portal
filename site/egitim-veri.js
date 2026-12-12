// Eğitim haritası verisi — gruplar, dallar, meslek rotaları ve kurslar.
// Kurs: ad, ders (ders sayısı), g (img/yol görseli), r (rozet aralığı 0–5), plan (henüz hazırlanıyor), on (önkoşul kurslar)
window.EGITIM = {
  rozetler: [
    { ad: 'Seyyah', renk: '#3fb6f0', ozet: 'Yetenek keşfi: alanı tanımak için basit düzey eğitimler alır.' },
    { ad: 'Kaşif', renk: '#86b36f', ozet: 'Küçük projeler geliştirir; temel seviye eğitimler alır.' },
    { ad: 'Kalfa', renk: '#1c8fd8', ozet: 'Yarışmalar için gelişmiş projeler yapar; orta seviye eğitimler alır. Sektöre henüz hazır değildir.' },
    { ad: 'Lider', renk: '#13294f', ozet: 'Mentör liderliğinde sektöre hazır içerik üretir; uzman seviyesinde eğitimler alır.' },
    { ad: 'Usta', renk: '#f2b632', ozet: 'Gruplara liderlik eder; mentör denetiminde sektöre hazır, proje odaklı içerik üretir.' },
    { ad: 'Bilge', renk: '#f28c28', ozet: 'Mentöre ihtiyaç duymadan sektöre hazır içerik üretir.' },
  ],

  kurlar: [
    { no: 1, ad: '1. Kur', ozet: 'Temel meslek rotaları: ilk sertifika ve ilk portfolyo işi.' },
    { no: 2, ad: '2. Kur', ozet: 'Orta seviye rotalar: yarışma ve gerçek proje deneyimi.' },
    { no: 3, ad: '3. Kur', ozet: 'Uzmanlık rotaları: sektöre hazır, ileri seviye üretim.' },
  ],

  kurslar: {
    py20: { ad: 'Python', ders: 286, g: '20', r: [0, 1] },
    py79: { ad: 'Python OOP Yapıları', ders: 134, g: '79', r: [1, 2], on: ['py20'] },
    py89: { g: 'py89', ad: 'Python’da Bir Üst Seviye: Prompt Yaz, Kodu Oku, Uygulamayı Yayınla', ders: 129, r: [2, 3], on: ['py79'] },
    mat: { g: 'mat', ad: 'Temel Matematik', plan: 1, r: [0, 2] },
    vbk: { g: 'vbk', ad: 'Veri Bilimi Kütüphaneleri', plan: 1, r: [1, 2], on: ['py20', 'mat'] },
    sql: { g: 'sql', ad: 'SQL Eğitimi', plan: 1, r: [1, 2] },
    gor: { g: 'gor', ad: 'Veri Görselleştirme', plan: 1, r: [1, 2], on: ['vbk'] },
    ml94: { ad: 'Python ile Makine Öğrenmesi', ders: 268, g: '94', r: [2, 3], on: ['vbk'] },
    buv: { g: 'buv', ad: 'Büyük Veri Eğitimi', plan: 1, r: [2, 4], on: ['sql'] },
    bul: { g: 'bul', ad: 'Bulut Tabanlı Sistemler', plan: 1, r: [2, 4] },
    mlo: { g: 'mlo', ad: 'MLOps Eğitimi', plan: 1, r: [3, 4], on: ['ml94'] },
    dl: { g: 'dl', ad: 'Derin Öğrenme', plan: 1, r: [3, 4], on: ['ml94'] },
    rl104: { ad: 'Temel Seviye Pekiştirmeli Öğrenme', ders: 193, g: '104', r: [2, 3], on: ['ml94'] },
    nlp: { g: 'nlp', ad: 'Doğal Dil İşleme', plan: 1, r: [3, 4], on: ['dl'] },
    llm: { g: 'llm', ad: 'Büyük Dil Modelleri', plan: 1, r: [4, 5], on: ['nlp'] },
    cv: { g: 'cv', ad: 'Görüntü İşleme', plan: 1, r: [3, 4], on: ['dl'] },

    w91: { ad: 'Web Geliştirme I', ders: 111, g: '91', r: [0, 1] },
    w92: { ad: 'Web Geliştirme II', ders: 158, g: '92', r: [1, 2], on: ['w91'] },
    fe: { g: 'fe', ad: 'Frontend Geliştirme', plan: 1, r: [2, 3], on: ['w92'] },
    be: { g: 'be', ad: 'Backend Geliştirme', plan: 1, r: [2, 3], on: ['py79', 'sql'] },
    fs: { g: 'fs', ad: 'Full Stack Proje', plan: 1, r: [3, 5], on: ['fe', 'be'] },
    mob: { g: 'mob', ad: 'Mobil Uygulama Geliştirme', plan: 1, r: [2, 3], on: ['w92'] },

    u42: { ad: 'Unity ile Oyun Programlama (Seyyah 1)', ders: 129, g: '42', r: [0, 0] },
    u47: { ad: 'Unity ile Oyun Programlama (Kaşif 1)', ders: 164, g: '47', r: [1, 1], on: ['u42'] },
    cs7: { ad: 'C# Programlama', ders: 245, g: '7', r: [1, 2] },
    u81: { ad: 'Unity ile Oyun Geliştirme 2', ders: 106, g: 'ug', r: [2, 3], on: ['u47', 'cs7'] },
    c105: { ad: 'Claude ile 3D Oyun Yapımı 1 · Oyunun Dünyası', ders: 108, g: '105', r: [0, 1] },
    c106: { ad: 'Claude ile 3D Oyun Yapımı 2 · Web’de Oyun', ders: 117, g: '106', r: [1, 2], on: ['c105'] },
    c107: { ad: 'Claude ile 3D Oyun Yapımı 3 · Unity’ye Taşı', ders: 49, g: '107', r: [2, 3], on: ['c106'] },
    c99: { ad: 'Claude Ustalık Serisi', ders: 306, g: '99', r: [1, 4], paket: 1 },
    cl1: { ad: 'Claude ile Tanışma ve Kurulum', ders: 18, g: 'cl1', r: [0, 1] },
    cl2: { ad: 'Claude ile Animasyonlu Web Sayfaları', ders: 29, g: 'cl2', r: [1, 1], on: ['cl1'] },
    cl3: { ad: 'Claude ile Etkileşimli Web Uygulamaları', ders: 32, g: 'cl3', r: [1, 2], on: ['cl2'] },
    cl4: { ad: 'Claude ile 2D Oyun Yapımı', ders: 30, g: 'cl4', r: [1, 2], on: ['cl1'] },
    cl5: { ad: 'Claude ile Three.js ve 3D Web', ders: 23, g: 'cl5', r: [2, 3], on: ['cl4'] },
    cl6: { ad: 'Claude ile Blender', ders: 23, g: 'cl6', r: [2, 3], on: ['cl1'] },
    cl7: { ad: 'Claude ile Film: Flow ve ElevenLabs', ders: 23, g: 'cl7', r: [2, 3], on: ['cl1'] },
    cl8: { ad: 'Claude ile Hikâye ve Çizgi Roman', ders: 25, g: 'cl8', r: [2, 2], on: ['cl1'] },
    cl9: { ad: 'Claude ile Müzik ve Dudak Senkronlu Klip', ders: 31, g: 'cl9', r: [2, 3], on: ['cl7'] },
    cl10: { ad: 'Claude ile Instagram ve YouTube Otomasyonu', ders: 29, g: 'cl10', r: [2, 3], on: ['cl7'] },
    cl11: { ad: 'Claude ile Skill, MCP ve Ajanlar', ders: 29, g: 'cl11', r: [4, 5], on: ['cl1'] },
    cl12: { ad: 'Claude Ustalık Final Projeleri', ders: 14, g: 'cl12', r: [4, 5], on: ['cl5', 'cl8', 'cl9', 'cl10', 'cl11'] },
    ue12: { ad: 'Unreal Engine Çevre Tasarımı', ders: 51, g: '12', r: [0, 1] },
    ue8: { ad: 'Unreal Engine ile Animasyon [Unreal Engine]', ders: 44, g: '8', r: [0, 0], on: ['ue12'] },
    ue15: { ad: 'Unreal Engine ile Animasyon [Unreal Engine] · İkinci Kur', g: '15', r: [1, 2], on: ['ue8'] },
    bp: { g: 'bp', ad: 'UE Blueprint', plan: 1, r: [0, 2], on: ['ue8'] },
    cpp108: { g: 'cpp108', ad: 'Harezmî ile C++ Macerası', ders: 76, r: [0, 1] },
    cpp109: { g: 'cpp109', ad: 'Harezmî ile C++ 2 · Kalfalık Yolu', ders: 36, r: [1, 2], on: ['cpp108'] },
    cpp110: { g: 'cpp110', ad: 'Harezmî ile C++ 3 · Ustalık Yolu', ders: 36, r: [2, 4], on: ['cpp109'] },
    uecpp: { g: 'uecpp', ad: 'UE C++', plan: 1, r: [0, 5], on: ['bp', 'cpp110'] },

    tw6: { ad: 'Twinmotion ile Sanal Gerçeklik', ders: 59, g: '6', r: [0, 2] },
    sin: { g: 'sin', ad: 'Sinematik Çekim ve Kurgu', plan: 1, r: [2, 3], on: ['ue8'] },
    vp: { g: 'vp', ad: 'Gerçek Zamanlı Sanal Prodüksiyon', plan: 1, r: [3, 5], on: ['ue15', 'sin'] },

    b31: { ad: 'Bootcamp Blender', ders: 34, g: '31', r: [0, 0] },
    b38: { ad: 'Blender ile Temel Tasarım (Seyyah)', ders: 79, g: '38', r: [0, 0] },
    b9: { ad: 'Blender 4.3 Giriş', ders: 47, g: '9', r: [0, 1] },
    b41: { ad: 'Blender 4.5 ile Modelleme (Kaşif 1)', ders: 57, g: '41', r: [1, 1], on: ['b38'] },
    kos: { g: 'kos', ad: 'Kostüm ve Karakter Tasarımı', plan: 1, r: [2, 3], on: ['b41'] },
    boy: { g: 'boy', ad: '3B Boyama ve Doku', plan: 1, r: [2, 3], on: ['b41'] },

    tc44: { ad: 'Tinkercad ile 3D Tasarıma Giriş', ders: 55, g: '44', r: [0, 0] },
    tc48: { ad: 'Tinkercad Temel Şekiller ile Tasarım', ders: 46, g: '48', r: [0, 1], on: ['tc44'] },
    tc84: { ad: 'Tinkercad 3B Modelleme Projeleri', ders: 11, g: '84', r: [1, 1], on: ['tc48'] },
    tc88: { g: 'tc88', ad: 'Tinkercad Kodlama ile Modelleme', ders: 95, r: [1, 2], on: ['tc84'] },
    tc46: { ad: 'Tinkercad Devrelere Giriş', ders: 66, g: '46', r: [0, 0] },
    tc49: { ad: 'Tinkercad ile Temel Devre Elemanları', ders: 62, g: '49', r: [0, 1], on: ['tc46'] },
    tc86: { ad: 'Tinkercad Devre Projeleri', ders: 42, g: '86', r: [1, 1], on: ['tc49'] },
    ar103: { ad: 'Robotik Kodlama 2 Kodlama', ders: 103, g: '103', r: [1, 2], on: ['tc86'] },
    f90: { ad: 'Autodesk Fusion ile 3B Tasarım', ders: 182, g: '90', r: [1, 3] },
    f102: { ad: 'Autodesk Fusion ile Elektrikli Araç Tasarımı', ders: 106, g: '102', r: [2, 4], on: ['f90'] },

    h87: { ad: 'Harezmî ile Yapay Zekâ 1 · Görmek', ders: 64, g: '87', r: [0, 0] },
    h100: { ad: 'Harezmî ile Yapay Zekâ 2 · Duymak ve Hareket', ders: 147, g: '100', r: [0, 1], on: ['h87'] },
    h101: { ad: 'Harezmî ile Yapay Zekâ 3 · Öğrenen Makineler', ders: 49, g: '101', r: [1, 1], on: ['h100'] },
    yz58: { ad: 'Prompt Yazımı · Görsel Tasarım Atölyesi', ders: 115, g: '58', r: [0, 1] },
    yz60: { ad: 'Video Üretim Atölyesi', ders: 88, g: '60', r: [0, 1], on: ['yz58'] },
    yz56: { ad: 'Müzik ve Ses Atölyesi', ders: 52, g: '56', r: [0, 1] },
    yz72: { ad: 'Animasyon [Unreal Engine] Filmi Üretim Atölyesi', ders: 47, g: '72', r: [1, 2], on: ['yz60'] },
    n54: { ad: 'Herkes İçin n8n: Temel Otomasyon', ders: 62, g: '54', r: [0, 1] },
    n55: { ad: 'n8n ile Kendi Chatbot’unu ve API’ni Tasarla', ders: 88, g: '55', r: [1, 2], on: ['n54'] },
    n78: { ad: 'n8n ve Yapay Zekâ ile Otonom İçerik Üretimi', ders: 102, g: '78', r: [2, 3], on: ['n55'] },
  },

  gruplar: [
    {
      id: 'kodlama', ad: 'Kodlama Temelli Eğitimler', kisa: 'Kodlama', motor: 'Python', renk: '#1c8fd8', yas: '12–18',
      ozet: 'Her şey Python ile başlar; oradan yapay zekâya, yazılım mühendisliğine ve oyun geliştirmeye dallanır.',
      dallar: [
        {
          ad: 'Yapay Zekâ', kisa: 'AI', rotalar: [
            { ad: 'Data Analyst', kur: 1, k: ['py20', 'mat', 'vbk', 'sql'] },
            { ad: 'Data Vision Expert', kur: 1, k: ['py20', 'vbk', 'gor'] },
            { ad: 'Data Engineer', kur: 1, k: ['py20', 'py79', 'sql', 'buv', 'bul'] },
            { ad: 'Data Scientist', kur: 2, k: ['py20', 'mat', 'vbk', 'sql', 'ml94'] },
            { ad: 'Machine Learning Developer', kur: 2, k: ['py20', 'py79', 'vbk', 'ml94', 'mlo'] },
            { ad: 'Machine Learning Engineer', kur: 2, k: ['py20', 'py79', 'mat', 'ml94', 'mlo', 'bul'] },
            { ad: 'Deep Learning Engineer', kur: 3, k: ['py20', 'mat', 'ml94', 'dl', 'rl104'] },
            { ad: 'Computer Vision Engineer', kur: 3, k: ['py20', 'ml94', 'dl', 'cv'] },
            { ad: 'NLP Engineer', kur: 3, k: ['py20', 'ml94', 'dl', 'nlp', 'llm'] },
            { ad: 'AI Engineer', kur: 3, k: ['py20', 'py89', 'ml94', 'dl', 'llm', 'mlo'] },
            { ad: 'YZ Asistan Mühendisi', kur: 2, k: ['py20', 'py89', 'cl1', 'cl11', 'n54', 'n55', 'n78'] },
          ],
        },
        {
          ad: 'Yazılım Mühendisliği', kisa: 'Software Eng.', rotalar: [
            { ad: 'Python Developer', kur: 1, k: ['py20', 'py79', 'py89'] },
            { ad: 'Web Developer', kur: 1, k: ['py20', 'w91', 'w92'] },
            { ad: 'Mobile Developer', kur: 1, k: ['w91', 'w92', 'mob'] },
            { ad: 'Frontend Developer', kur: 1, k: ['w91', 'w92', 'fe'] },
            { ad: 'Backend Developer', kur: 2, k: ['py20', 'py79', 'sql', 'be'] },
            { ad: 'Full Stack Developer', kur: 3, k: ['w91', 'w92', 'py79', 'sql', 'fe', 'be', 'fs'] },
          ],
        },
        {
          ad: 'Oyun Geliştirme 2', kisa: 'Game Dev', rotalar: [
            { ad: 'Unreal Engine Game Developer', kur: 1, k: ['py20', 'ue12', 'ue8', 'bp', 'cpp108', 'cpp109', 'cpp110', 'uecpp'] },
            { ad: 'Unity Developer', kur: 1, k: ['u42', 'u47', 'cs7', 'u81'] },
            { ad: 'Game Developer Mid', kur: 2, k: ['c105', 'c106', 'c107', 'cs7', 'u81'] },
            { ad: 'Game Developer Prof.', kur: 3, k: ['cs7', 'u81', 'cl4', 'cl5', 'cpp110', 'uecpp'] },
          ],
        },
      ],
    },
    {
      id: 'sinema', ad: 'Sinema Temelli Eğitimler', kisa: 'Sinema', motor: 'Twinmotion · Unreal', renk: '#e0600c', yas: '13–18',
      ozet: 'Gerçek zamanlı motorlarla sahne kur, kamerayı yönet, filmini ve sanal gerçeklik deneyimini üret.',
      dallar: [
        {
          ad: 'Film', kisa: 'Film', rotalar: [
            { ad: 'Sinematik', kur: 2, k: ['ue12', 'ue8', 'ue15', 'sin'] },
            { ad: 'Virtual Reality', kur: 1, k: ['tw6', 'ue12', 'ue8'] },
            { ad: 'Realtime Virtual Production', kur: 3, k: ['ue12', 'ue8', 'ue15', 'sin', 'vp'] },
            { ad: 'Environment Designer', kur: 1, k: ['b38', 'ue12', 'tw6'] },
          ],
        },
      ],
    },
    {
      id: 'tasarim', ad: 'Tasarım Temelli Eğitimler', kisa: 'Tasarım', motor: 'Blender', renk: '#0d2a47', yas: '10–18',
      ozet: 'Modelle, boya, hareket ver: Blender ile karakterden sahneye üç boyutlu üretim.',
      dallar: [
        {
          ad: 'Sanat', kisa: 'Art', rotalar: [
            { ad: 'Animasyon [Unreal Engine]', kur: 2, k: ['b31', 'b38', 'b41', 'ue8', 'yz72'] },
            { ad: '2D – 3D Art', kur: 1, k: ['b38', 'b9', 'b41', 'yz58'] },
            { ad: 'Costume Design', kur: 2, k: ['b38', 'b41', 'kos'] },
            { ad: '3D Painting', kur: 2, k: ['b38', 'b41', 'boy'] },
          ],
        },
      ],
    },
    {
      id: 'robotik', ad: 'Robotik ve Mühendislik', kisa: 'Robotik', motor: 'Tinkercad · Arduino · Fusion', renk: '#2f8f5b', yas: '10–18',
      ozet: 'Devreyi sanalda kur, Arduino ile kodla, Fusion ile tasarla; robot, roket ve elektrikli araç takımlarına hazırlan.',
      dallar: [
        {
          ad: 'Elektronik ve Robotik', kisa: 'Robotik', rotalar: [
            { ad: 'Robotik Kodlama', kur: 1, k: ['tc46', 'tc49', 'tc86', 'ar103'] },
            { ad: 'Robot Yarışması Takımı', kur: 2, k: ['tc86', 'ar103', 'cpp108', 'cpp109', 'f90'] },
          ],
        },
        {
          ad: '3B Modelleme ve Üretim', kisa: '3B Tasarım', rotalar: [
            { ad: '3B Modelleme', kur: 1, k: ['tc44', 'tc48', 'tc84', 'tc88'] },
            { ad: 'Endüstriyel Tasarım', kur: 2, k: ['tc84', 'f90', 'f102'] },
          ],
        },
        {
          ad: 'Yarışma Araçları', kisa: 'TEKNOFEST', rotalar: [
            { ad: 'Roket Takımı', kur: 2, k: ['f90', 'cpp108', 'cpp109', 'cpp110'] },
            { ad: 'Elektrikli Araç Takımı', kur: 3, k: ['cpp108', 'cpp109', 'cpp110', 'f90', 'f102'] },
          ],
        },
      ],
    },
  ],
};

/* Kurs grupları: atölye panelindeki sıralı gruplar */
window.EGITIM.kursGruplari = [{"id":"oyun","ad":"Oyun Geliştirme 2","yas":"12–18","ozet":"Python ve C# ile kod yaz, Unity’de kendi oyununu adım adım geliştir.","k":["py20","cs7","u42","u47","u81"]},{"id":"ml","ad":"Makine Öğrenmesi","yas":"10–15","ozet":"Gören, duyan ve öğrenen makineler; arada C++ ile gerçek kod.","k":["h87","cpp108","h100","h101"]},{"id":"temel-yz","ad":"Temel Yapay Zekâ Eğitimleri","yas":"10–18","ozet":"Yapay zekâ ile görsel, video, müzik ve animasyon filmi üret.","k":["yz58","yz60","yz56","yz72"]},{"id":"yz-unity","ad":"Claude Ustalık Serisi","yas":"12–18","ozet":"Claude’u bir yardımcı gibi kullanarak gerçek ürünler yap: web sayfası, uygulama, oyun, kısa film ve otomasyon.","k":["cl1","cl2","cl3","cl4","cl5","cl6","cl7","cl8","cl9","cl10","cl11","cl12"]},{"id":"web","ad":"Web Tasarım","yas":"13–18","ozet":"HTML, CSS ve JavaScript ile kendi web sitesini yap ve yayınla.","k":["w91","w92"]},{"id":"c-ailesi","ad":"C Ailesi","yas":"12–18","ozet":"C# ile başla, C++’ta çıraklıktan ustalığa ilerle.","k":["cs7","cpp108","cpp109","cpp110"]},{"id":"roket","ad":"Roket","yas":"13–18","ozet":"Fusion’da roket gövdesini tasarla, C++ ile uçuş kontrol kodunu yaz.","k":["f90","cpp108","cpp109","cpp110"]},{"id":"elektrikli-araba","ad":"Elektrikli Araba","yas":"13–18","ozet":"C++ ile araç yazılımı, Fusion ile şasi ve elektrikli araç tasarımı.","k":["cpp108","cpp109","cpp110","f90","f102"]},{"id":"arduino","ad":"Robotik Kodlama 2","yas":"11–18","ozet":"Arduino kartıyla sensör okuyan, motor süren robotlar kodla.","k":["ar103"]},{"id":"pictoblox","ad":"PictoBlox ile Makine Öğrenmesi","yas":"10–14","ozet":"Blok kodla yüz tanıyan, ses anlayan ve öğrenen projeler yap.","k":["h87","h100","h101"]},{"id":"python","ad":"Python ile Kodlama","yas":"12–18","ozet":"Python temelinden nesneye yönelik programlamaya, makine öğrenmesine.","k":["py20","py79","py89","rl104","ml94"]},{"id":"blender","ad":"Blender ile 3D Tasarım","yas":"10–18","ozet":"Blender’da temel tasarımdan modellemeye.","k":["b31","b38","b41","b9"]},{"id":"animasyon","ad":"Animasyon [Unreal Engine]","yas":"13–18","ozet":"Blender’da modelle, Twinmotion ve Unreal Engine’de sahne kur, hareket ver.","k":["b38","b41","tw6","ue12","ue8"],"kapak":"ue8"},{"id":"3b","ad":"3B Modelleme","yas":"10–16","ozet":"Tinkercad ile 3B Modelleme, Temel Devre Tasarımı, Blok Kodlama.","k":["tc44","tc48","tc84","tc46","tc49","tc86","tc88"]},{"id":"claude-oyun","ad":"Oyun Geliştirme [Cloud] 2","yas":"12–18","ozet":"Yapay zekâ asistanıyla üç adımda 3B oyun; sonunda ustalık serisi.","k":["c105","c106","c107","c99"]},{"id":"n8n","ad":"n8n Ajan","yas":"14–18","ozet":"n8n ile otomasyon, sohbet botu ve yapay zekâ ajanları kur.","k":["n54","n55","n78","py20","py79"]}];

/* AYBÜ SEM eki: öne çıkan Drone eğitimleri (10 yaş ve üzeri) */
Object.assign(window.EGITIM.kurslar, {
  dr1: { ad: 'Drone Cup', ders: 0, g: 'drone-cube', r: [1, 2] },
  dr2: { ad: 'Drone FPV Simülasyon', ders: 0, g: 'drone-sim', r: [2, 3], on: ['dr1'] },
  dr3: { ad: 'Drone FPV', ders: 0, g: 'drone-fpv', r: [4, 5], on: ['dr2'] },
});
window.EGITIM.kursGruplari.unshift({
  id: 'drone', ad: 'Drone Eğitimleri', yas: '10–18', one: true,
  ozet: 'Kafesli sahada drone futboluyla ilk uçuş, simülatörde FPV pilotluğu, ardından gerçek FPV drone ile parkur.',
  k: ['dr1', 'dr2', 'dr3'],
});
