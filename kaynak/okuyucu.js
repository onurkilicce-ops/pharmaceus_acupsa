/* Pharmaceus dergi okuyucusu.
 *
 * Duran sayfalar sıradan <img> öğeleridir: hızlı açılır, net görünür, WebGL olmasa da okunur.
 * Yalnız havadaki yaprak, üstteki saydam tuvale WebGL ile çizilir. Yaprak bir silindire sarılıyormuş
 * gibi kıvrılır; arkasında dergideki gerçek arka sayfa görünür.
 *
 * Sözlük: yaprak = bir kâğıt (önü ve arkası iki sayfa), s = sola çevrilmiş yaprak sayısı,
 * çift = iki sayfa yan yana (yatay ekran), tek = telefonda tek sayfa.
 */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const sinirla = (v, a, b) => Math.min(b, Math.max(a, v));
  const yumusak = (v) => { v = sinirla(v, 0, 1); return v * v * (3 - 2 * v); };
  const bosta = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 1200 }) : (f) => setTimeout(f, 120);
  const saklananOku = (ad) => { try { return localStorage.getItem(ad); } catch { return null; } };
  const sakla = (ad, v) => { try { localStorage.setItem(ad, v); } catch { /* gizli gezinti */ } };

  /* ------------------------------------------------------------------ Kıvrım: havadaki yaprağı çizer */

  const KOSE = `#version 300 es
void main() { vec2 k = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(k * 2.0 - 1.0, 0.0, 1.0); }`;

  // Her piksel için "bu noktada yaprağın neresi var?" sorusunu çözer.
  // Kat çizgisi: dot(p, N) = C. Çizginin gerisi düz yatar, ilerisi R yarıçaplı silindire sarılıp ters yüz olur.
  const RENK = `#version 300 es
precision highp float;
uniform vec2 uTuval, uMerkez, uBoy, uN;
uniform float uD, uC, uR, uAyna, uHayalet;
uniform int uGecis;
uniform sampler2D uOn, uArka;
out vec4 renk;
const float PI = 3.14159265;
const vec3 GOLGE = vec3(26.0, 15.0, 56.0) / 255.0;
const vec3 KAGIT = vec3(253.0, 253.0, 254.0) / 255.0;

float kutu(vec2 p) {
  vec2 d = vec2(abs(p.x - uBoy.x * 0.5) - uBoy.x * 0.5, abs(p.y) - uBoy.y * 0.5);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float ort(float uzaklik) { return clamp(0.5 - uzaklik * uD, 0.0, 1.0); }
vec3 oku(sampler2D d, vec2 p, bool ters, float gerilme) {
  float u = clamp(p.x / uBoy.x, 0.0, 1.0);
  return textureLod(d, vec2(ters ? 1.0 - u : u, clamp(p.y / uBoy.y + 0.5, 0.0, 1.0)), clamp(log2(gerilme), 0.0, 4.0)).rgb;
}
// Sırt gölgesi: okuyucu.css içindeki .golge ile aynı duraklar
vec3 sirt(vec3 c, float x) {
  float t = x / uBoy.x, a;
  if (t < 0.02) a = mix(0.30, 0.16, t / 0.02);
  else if (t < 0.06) a = mix(0.16, 0.07, (t - 0.02) / 0.04);
  else if (t < 0.14) a = mix(0.07, 0.025, (t - 0.06) / 0.08);
  else a = mix(0.025, 0.0, clamp((t - 0.14) / 0.16, 0.0, 1.0));
  return mix(c, GOLGE, a);
}
vec3 isikla(vec3 c, float b) {
  b = mix(1.0, b, smoothstep(0.5, 9.0, uR)); // yaprak yatarken ışık farkı da kapanır
  c *= mix(vec3(0.60, 0.585, 0.64), vec3(1.0), clamp(b, 0.0, 1.0));
  return mix(c, vec3(1.0), clamp((b - 1.0) * 0.22, 0.0, 0.14));
}
vec4 ustune(vec4 alt, vec3 c, float a) { return vec4(c * a, a) + alt * (1.0 - a); }

void main() {
  vec2 q = vec2(gl_FragCoord.x, uTuval.y - gl_FragCoord.y) / uD - uMerkez;
  q.x *= uAyna;
  float d = dot(q, uN) - uC;
  bool ters = uAyna < 0.0;

  if (uGecis == 0) {
    if (d > 0.0) discard;
    float a = ort(kutu(q));
    renk = vec4(sirt(oku(uOn, q, ters, 1.0), q.x) * a, a);
    return;
  }

  float egik = asin(clamp(d / max(uR, 1e-3), 0.0, 1.0));
  float isikN = dot(uN, vec2(-0.5 * uAyna, -0.22)) / 0.84;

  // Üst kat (ters yüz olmuş kısım) bu pikselde yaprağın hangi noktasına denk geliyor?
  float aci = d > 0.0 ? PI - egik : PI;
  float sarim = d > 0.0 ? uR * aci : PI * uR - d;
  vec2 ust = q + (sarim - d) * uN;
  float ustUzak = kutu(ust);

  // Gölge: havadaki kâğıdın altına ve kıvrımın önüne düşer; kâğıt yatınca kaybolur
  float yukseklik = 2.0 * uR;
  float yayilma = 7.0 + yukseklik * 0.95;
  float golgeSarim = PI * uR - d - (d > 0.0 ? min(d, uR) * (PI * 0.5 - 1.0) + max(d - uR, 0.0) * -1.0 : 0.0);
  float mesafe = length(vec2(max(d - uR, 0.0), max(kutu(q + (golgeSarim - d) * uN), 0.0)));
  float g = 1.0 - clamp(mesafe / yayilma, 0.0, 1.0);
  g = 0.32 * g * g * smoothstep(0.0, 16.0, yukseklik);
  vec4 c = vec4(0.0);

  // Alt kat: silindirin yükselen yüzü, hâlâ ön sayfa
  if (d > 0.0 && d < uR) {
    vec2 p = q + (uR * egik - d) * uN;
    float a = ort(kutu(p)) * step(d, uR - 1.0 / uD); // son piksel üst kata ait; koyu ön yüz kenardan sızmasın
    vec3 r = sirt(oku(uOn, p, ters, 1.0 / max(cos(egik), 0.06)), p.x);
    c = ustune(c, isikla(r, cos(egik) - sin(egik) * isikN), a);
  }
  c = ustune(c, GOLGE, g);
  if (d < uR) {
    float a = ort(ustUzak) * clamp((uR - d) * uD + 0.5, 0.0, 1.0);
    float gerilme = 1.0 / max(-cos(aci), 0.06);
    vec3 r = uHayalet > 0.0 ? mix(KAGIT, oku(uOn, ust, ters, gerilme), uHayalet) : oku(uArka, ust, !ters, gerilme);
    if (uHayalet <= 0.0) r = sirt(r, ust.x);
    r = isikla(r, sin(aci) * isikN - cos(aci));
    float parlak = (aci - 2.4) / 0.24;
    r += 0.09 * exp(-parlak * parlak) * smoothstep(6.0, 26.0, uR);
    r *= 1.0 - 0.10 * (1.0 - smoothstep(0.0, 1.4, -ustUzak)) * smoothstep(0.0, 10.0, yukseklik);
    c = ustune(c, r, a);
  }
  renk = c;
}`;

  function kivrimKur(tuval) {
    let gl = null, prog, yer, doluluk = 0, keskin = null;
    const kagit = {};

    function baslat() {
      gl = tuval.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
      if (!gl) return false;
      const derle = (tur, kod) => { const g = gl.createShader(tur); gl.shaderSource(g, kod); gl.compileShader(g); return g; };
      prog = gl.createProgram();
      gl.attachShader(prog, derle(gl.VERTEX_SHADER, KOSE));
      gl.attachShader(prog, derle(gl.FRAGMENT_SHADER, RENK));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        if (!gl.isContextLost()) console.warn('Sayfa kıvrımı kurulamadı:', gl.getProgramInfoLog(prog));
        gl = null;
        return false;
      }
      gl.useProgram(prog);
      yer = {};
      for (const ad of ['uTuval', 'uMerkez', 'uBoy', 'uN', 'uD', 'uC', 'uR', 'uAyna', 'uHayalet', 'uGecis', 'uOn', 'uArka']) yer[ad] = gl.getUniformLocation(prog, ad);
      gl.bindVertexArray(gl.createVertexArray());
      gl.uniform1i(yer.uOn, 0);
      gl.uniform1i(yer.uArka, 1);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.enable(gl.SCISSOR_TEST);
      keskin = gl.getExtension('EXT_texture_filter_anisotropic');
      kagit.doku = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, kagit.doku);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([253, 253, 254, 255]));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      return true;
    }

    return {
      baslat,
      get hazir() { return !!gl && !gl.isContextLost(); },
      dokuYap(kaynak) {
        const d = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, d);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, kaynak);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        if (keskin) gl.texParameterf(gl.TEXTURE_2D, keskin.TEXTURE_MAX_ANISOTROPY_EXT, 4);
        return d;
      },
      dokuSil(d) { if (gl) gl.deleteTexture(d); },
      boyutla(en, boy, d) {
        const w = Math.round(en * d), h = Math.round(boy * d);
        if (tuval.width !== w || tuval.height !== h) { tuval.width = w; tuval.height = h; }
        // Kesirli ekran oranlarında (ör. 2,625) tuval esneyip bulanıklaşmasın: görünen boy, piksel sayısından hesaplanır
        tuval.style.width = `${w / d}px`;
        tuval.style.height = `${h / d}px`;
        doluluk = d;
      },
      // yapraklar: [{ ayna, nx, ny, c, r, on, arka, hayalet }] ve çizim sırası
      ciz(yapraklar, sira, merkezX, merkezY, W, H) {
        const d = doluluk, tw = tuval.width, th = tuval.height;
        gl.viewport(0, 0, tw, th);
        gl.scissor(0, 0, tw, th);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        // Yalnız kitabın çevresi boyanır; geniş ekranlarda piksel yükünü düşürür
        const tasma = H * 0.3 + 40;
        const x0 = Math.max(0, Math.floor((merkezX - W * 1.25) * d)), x1 = Math.min(tw, Math.ceil((merkezX + W * 1.25) * d));
        const y0 = Math.max(0, Math.floor((merkezY - H / 2 - tasma) * d)), y1 = Math.min(th, Math.ceil((merkezY + H / 2 + tasma) * d));
        if (x1 <= x0 || y1 <= y0) return;
        gl.scissor(x0, th - y1, x1 - x0, y1 - y0);
        gl.uniform2f(yer.uTuval, tw, th);
        gl.uniform2f(yer.uMerkez, merkezX, merkezY);
        gl.uniform2f(yer.uBoy, W, H);
        gl.uniform1f(yer.uD, d);
        const birak = (y, gecis) => {
          gl.uniform2f(yer.uN, y.nx, y.ny);
          gl.uniform1f(yer.uC, y.c);
          gl.uniform1f(yer.uR, y.r);
          gl.uniform1f(yer.uAyna, y.ayna);
          gl.uniform1f(yer.uHayalet, y.hayalet);
          gl.uniform1i(yer.uGecis, gecis);
          gl.activeTexture(gl.TEXTURE1);
          gl.bindTexture(gl.TEXTURE_2D, y.arka || kagit.doku);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, y.on || kagit.doku);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        };
        // Önce yatan kısımlar (alttaki yapraktan üsttekine), sonra kıvrılan kısımlar (ters sırayla)
        for (let i = sira.length - 1; i >= 0; i--) birak(yapraklar[sira[i]], 0);
        for (const i of sira) birak(yapraklar[i], 1);
      },
      isit(W, H) { if (gl) this.ciz([{ ayna: 1, nx: 1, ny: 0, c: W * 0.5, r: W * 0.1, hayalet: 0 }], [0], W, H, W, H); },
    };
  }

  /* ------------------------------------------------------------------ Ses */

  function sesKur(adresler, dugme) {
    let ortam = null, acik = saklananOku('pharmaceus-ses') !== 'kapali', son = -1;
    let tamponlar = [];
    const goster = () => { dugme.setAttribute('aria-pressed', String(acik)); dugme.title = acik ? 'Sayfa sesi açık' : 'Sayfa sesi kapalı'; };
    goster();
    let istendi = false;
    async function yukle() {
      if (istendi) return;
      istendi = true;
      const Cevrimdisi = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!Cevrimdisi) return;
      const cozucu = new Cevrimdisi(1, 1, 44100);
      const liste = await Promise.all(adresler.map(async (a) => {
        try {
          const ham = await (await fetch(a, { priority: 'low' })).arrayBuffer();
          const t = await new Promise((tamam, hata) => cozucu.decodeAudioData(ham, tamam, hata));
          // mp3 başındaki sessizliği atla ki ses sayfayla aynı anda başlasın
          const v = t.getChannelData(0);
          let i = 0;
          while (i < v.length && Math.abs(v[i]) < 0.004) i++;
          return { t, bas: i / t.sampleRate };
        } catch { return null; }
      }));
      tamponlar = liste.filter(Boolean);
    }
    const uyandir = () => {
      const Ortam = window.AudioContext || window.webkitAudioContext;
      if (!Ortam || !acik) return;
      if (!ortam) ortam = new Ortam({ latencyHint: 'interactive' });
      if (ortam.state !== 'running') ortam.resume().catch(() => {});
    };
    dugme.addEventListener('click', () => { acik = !acik; sakla('pharmaceus-ses', acik ? 'acik' : 'kapali'); goster(); if (acik) { yukle(); uyandir(); cal(0); } });
    function cal(ilerleme = 0, hiz = 1) {
      if (!acik) return;
      uyandir();
      if (!ortam || !tamponlar.length) return;
      let i = Math.floor(Math.random() * tamponlar.length);
      if (i === son) i = (i + 1) % tamponlar.length;
      son = i;
      const { t, bas } = tamponlar[i];
      const k = ortam.createBufferSource(), g = ortam.createGain();
      k.buffer = t;
      k.playbackRate.value = hiz * (0.94 + Math.random() * 0.12);
      g.gain.value = 0.55 + Math.random() * 0.12;
      k.connect(g).connect(ortam.destination);
      k.start(0, bas + sinirla(ilerleme, 0, 0.8) * 0.3);
    }
    return { cal, yukle, uyandir, get acik() { return acik; } };
  }

  /* ------------------------------------------------------------------ Okuyucu */

  function ac(veri) {
    const N = veri.sayfalar.length;
    const masa = $('masa'), kitap = $('kitap'), tuval = $('kivrim'), govde = document.body;
    const yuz = { sol: kitap.querySelector('.yuz.sol'), sag: kitap.querySelector('.yuz.sag') };
    const golge = { sol: kitap.querySelector('.golge.sol'), sag: kitap.querySelector('.golge.sag') };
    const yigin = { sol: kitap.querySelector('.yigin.sol'), sag: kitap.querySelector('.yigin.sag') };
    const [dOnceki, dSonraki, dZum, dTam, sayac, konum, onizleme, ipucu] = ['onceki', 'sonraki', 'zum', 'tam', 'sayac', 'konum', 'onizleme', 'ipucu'].map($);
    const azHareket = matchMedia('(prefers-reduced-motion: reduce)');
    const ses = sesKur(veri.sesler || [], $('ses'));
    const kivrim = kivrimKur(tuval);
    const kucuk = (no) => veri.sayfalar[no - 1][0];
    const orta = (no) => veri.sayfalar[no - 1][1] || kucuk(no);
    const buyuk = (no) => veri.sayfalar[no - 1][2] || orta(no);

    let W = 0, H = 0, masaW = 0, masaH = 0, merkezX = 0, merkezY = 0, cift = false, solPay = 0;
    let s = 0;               // sola çevrilmiş yaprak sayısı
    let okunan = 1;          // tek/çift geçişinde korunacak sayfa
    let havada = [];         // çevrilmekte olan yapraklar
    let izler = [];          // inmiş ama altındaki <img> boyanana dek birkaç kare daha gösterilen yapraklar
    let sonYon = 1;
    let kareIstendi = false;
    let zum = 1, zx = 0, zy = 0;
    let dokunuldu = false;

    /* Sayfa düzeni */
    const yaprakSayisi = () => (cift ? Math.ceil(N / 2) : N);
    const enCok = () => (cift ? Math.floor(N / 2) : N - 1);
    const onSayfa = (i) => (cift ? 2 * i + 1 : i + 1);
    const arkaSayfa = (i) => (cift ? 2 * i + 2 : 0);
    const sirasi = (no) => (cift ? Math.floor(no / 2) : no - 1);
    const gorunenler = (d = s) => (cift ? [2 * d, 2 * d + 1].filter((n) => n >= 1 && n <= N) : [d + 1]);
    const ortulu = (i) => havada.some((y) => i >= y.i0 && i <= y.i1);
    const sonX = () => (cift ? -1 : -1 - (solPay + 26) / W);

    /* ---------------- Duran sayfalar: her iki yanda üst üste duran <img> yığını */
    const havuz = new Map();

    const sayfaAdi = (no) => (no === 1 ? 'Kapak' : `Sayfa ${no}`);

    // İnmeyen görsel, sayfa yakında kaldığı sürece artan aralıklarla yeniden istenir. alt boşken tarayıcı kırık resim simgesi
    // göstermez; bu sırada varsa küçük kopya görünür.
    function gorselKoptu(no, el) {
      const kacinci = Number(el.dataset.hata || 0) + 1;
      el.dataset.hata = kacinci;
      el.alt = '';
      clearTimeout(el.saat);
      el.saat = setTimeout(() => yenidenIste(no, el), Math.min(20000, 1200 * 2 ** (kacinci - 1)));
    }
    function yenidenIste(no, el) {
      if (havuz.get(no) !== el || !el.dataset.hata) return;
      clearTimeout(el.saat);
      const a = orta(no);
      el.src = /^(blob|data):/.test(a) ? a : `${a}?tekrar=${el.dataset.hata}`;
    }
    const kopuklariIste = () => { for (const [no, el] of havuz) if (el.dataset.hata) yenidenIste(no, el); };
    addEventListener('online', kopuklariIste);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) kopuklariIste(); });

    function sayfaOgesi(no, oncelik = 'auto') {
      let el = havuz.get(no);
      if (el) return el;
      el = yuz.sag.querySelector(`img[data-no="${no}"]`);
      if (!el) {
        el = new Image();
        el.className = 'sayfa';
        el.dataset.no = no;
        el.dataset.gizli = '';
        el.draggable = false;
        el.decoding = 'sync';
        el.alt = sayfaAdi(no);
        if ('fetchPriority' in el) el.fetchPriority = oncelik;
        if (kucuk(no) !== orta(no)) el.style.backgroundImage = `url("${kucuk(no)}")`;
        el.src = orta(no);
      }
      el.draggable = false;
      el.addEventListener('load', () => { const geri = el.dataset.hata; delete el.dataset.hata; el.alt = sayfaAdi(no); if (geri) bosta(dokulariHazirla); });
      el.addEventListener('error', () => gorselKoptu(no, el));
      if (el.complete && !el.naturalWidth) gorselKoptu(no, el);
      havuz.set(no, el);
      return el;
    }

    function yerlestir(no) {
      const el = sayfaOgesi(no);
      const solda = cift && no % 2 === 0;
      const kap = solda ? yuz.sol : yuz.sag;
      if (el.parentNode !== kap) kap.appendChild(el);
      const i = cift ? Math.floor((no - 1) / 2) : no - 1;
      const gorunur = !ortulu(i) && (solda ? i < s : i >= s);
      el.style.zIndex = solda ? i + 1 : 2000 - i;
      if (gorunur) delete el.dataset.gizli; else el.dataset.gizli = '';
      const okunur = gorunenler().includes(no);
      if (okunur) el.removeAttribute('aria-hidden'); else el.setAttribute('aria-hidden', 'true');
    }

    // Yakın sayfaları önceden indirir: önce sıradaki, sonra önceki, sonra uzaktakiler
    const tutumlu = !!(navigator.connection && navigator.connection.saveData);
    const onbellek = new Set();
    // 0: yalnız açılan sayfa, 1: ona ek olarak sıradaki yaprak, 2: bütün komşular. Hat sırayla kullanılır ki okunacak sayfa hiç beklemesin.
    let asama = 0;
    function yakinlar() {
      const adim = cift ? 2 : 1;
      const ilk = gorunenler()[0], son = gorunenler().at(-1);
      const liste = [...gorunenler()];
      if (asama === 0) return liste;
      const ekle = (n) => { if (n >= 1 && n <= N && !liste.includes(n)) liste.push(n); };
      const ileri = tutumlu || asama === 1 ? 1 : 3, geri = asama === 1 ? 0 : tutumlu ? 1 : 2;
      for (let k = 1; k <= Math.max(ileri, geri); k++) {
        if (k <= ileri) for (let j = 1; j <= adim; j++) ekle(son + (k - 1) * adim + j);
        if (k <= geri) for (let j = 1; j <= adim; j++) ekle(ilk - (k - 1) * adim - j);
      }
      return liste;
    }
    function kucukleriIste(uzaklik = 9) {
      if (tutumlu) return;
      const o = gorunenler().at(-1);
      for (let k = 1; k <= uzaklik; k++) for (const n of uzaklik > 3 ? [o + k, o - k] : [o + k]) {
        if (n < 1 || n > N || onbellek.has(n) || kucuk(n) === orta(n)) continue;
        onbellek.add(n);
        const g = new Image();
        if ('fetchPriority' in g) g.fetchPriority = uzaklik > 3 ? 'low' : 'auto';
        g.src = kucuk(n);
      }
    }
    const indiMi = (el) => el.complete || new Promise((t) => { el.addEventListener('load', t, { once: true }); el.addEventListener('error', t, { once: true }); });
    async function asamalariYurut() {
      await Promise.all(gorunenler().map((n) => indiMi(sayfaOgesi(n))));
      if (asama < 1) { asama = 1; kucukleriIste(3); sayfalariYaz(); dokulariHazirla(); }
      await Promise.race([Promise.all(yakinlar().map((n) => indiMi(sayfaOgesi(n)))), new Promise((t) => setTimeout(t, 6000))]);
      if (asama < 2) { asama = 2; sayfalariYaz(); dokulariHazirla(); }
      bosta(() => kucukleriIste());
    }

    function sayfalariYaz() {
      const liste = yakinlar();
      // Uçan yaprakların yüzleri ve onların altında görünen sayfalar da listede kalmalı
      const alttakiler = [];
      for (let i = s - 1; i >= 0; i--) if (cift && !ortulu(i)) { alttakiler.push(arkaSayfa(i)); break; }
      for (let i = s; i < yaprakSayisi(); i++) if (!ortulu(i)) { alttakiler.push(onSayfa(i)); break; }
      for (const n of [...havada.flatMap((y) => [y.on, y.arka]), ...alttakiler]) if (n && n <= N && !liste.includes(n)) liste.push(n);
      liste.forEach((n, i) => sayfaOgesi(n, i < (cift ? 4 : 2) ? 'high' : 'low'));
      for (const [n, el] of havuz) if (!liste.includes(n)) { clearTimeout(el.saat); el.remove(); havuz.delete(n); }
      liste.forEach(yerlestir);

      const n = yaprakSayisi();
      let sagda = false, solda = false;
      for (let i = s; i < n && !sagda; i++) if (!ortulu(i) && onSayfa(i) <= N) sagda = true;
      if (cift) for (let i = s - 1; i >= 0 && !solda; i--) if (!ortulu(i)) solda = true;
      golge.sag.style.opacity = sagda ? 1 : 0;
      golge.sol.style.opacity = solda ? 1 : 0;
      yigin.sag.style.opacity = sagda ? 1 : 0;
      yigin.sol.style.opacity = solda ? 1 : 0;
      const kalin = Math.min(9, 2 + N / 12);
      yigin.sag.style.setProperty('--kalin', `${Math.max(1, Math.round(kalin * (1 - s / Math.max(1, n))))}px`);
      yigin.sol.style.setProperty('--kalin', `${Math.max(1, Math.round((kalin * s) / Math.max(1, n)))}px`);
      kitap.dataset.hazir = '';
    }

    /* ---------------- Dokular: havalanacak yaprakların yüzleri önceden ekran kartına konur */
    const dokular = new Map(); // no -> { doku, seviye, en }
    const islenen = new Set();
    let yuklenecek = [];

    async function yuzeyHazirla(no, adres, w, h) {
      const svg = /\.svg($|\?)|^data:image\/svg/.test(adres);
      const el = havuz.get(no);
      const yalniz = !el || !el.naturalWidth ? null : el.naturalWidth / el.naturalHeight;
      const uyar = yalniz !== null && Math.abs(yalniz / (w / h) - 1) < 0.012;
      if (!svg && uyar && window.createImageBitmap) {
        try {
          const b = await (await fetch(adres)).blob();
          return await createImageBitmap(b, { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' });
        } catch { /* aşağıdaki yol dener */ }
      }
      const g = new Image();
      g.src = adres;
      await g.decode();
      return tuvaleCiz(g, w, h);
    }
    function tuvaleCiz(g, w, h) {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const x = c.getContext('2d');
      x.fillStyle = '#fdfdfe';
      x.fillRect(0, 0, w, h);
      x.imageSmoothingQuality = 'high';
      const o = Math.min(w / g.naturalWidth, h / g.naturalHeight);
      x.drawImage(g, (w - g.naturalWidth * o) / 2, (h - g.naturalHeight * o) / 2, g.naturalWidth * o, g.naturalHeight * o);
      return c;
    }

    const oran = () => {
      let d = Math.min(window.devicePixelRatio || 1, 3);
      const enBuyuk = 5.5e6;
      if (masaW * masaH * d * d > enBuyuk) d = Math.sqrt(enBuyuk / (masaW * masaH));
      return d;
    };

    // Zayıf cihazda kareler yetişmiyorsa havadaki yaprağın çözünürlüğü kademeli düşer; duran sayfalar etkilenmez
    let kalite = 1, sonKare = 0, sureler = [], oncekiSure = 0, ayarBitti = false;
    function kareSay(simdi, hareketli) {
      if (hareketli && sonKare && simdi - sonKare < 250) sureler.push(simdi - sonKare);
      sonKare = hareketli ? simdi : 0;
    }
    function kaliteyiAyarla() {
      const liste = sureler.sort((a, b) => a - b);
      sureler = [];
      if (ayarBitti || liste.length < 12) return;
      const sure = liste[Math.floor(liste.length * 0.6)];
      if (oncekiSure && sure > oncekiSure * 0.85) {
        // Çözünürlük düşünce hızlanmadıysa sınır ekran kartı değil (ör. pil tasarrufu 30 kare); tam kaliteye dön ve bırak
        kalite = 1; ayarBitti = true;
      } else if (sure > 21 && kalite > 0.6) { oncekiSure = sure; kalite = Math.max(0.55, kalite * 0.74); } else return;
      kivrim.boyutla(masaW, masaH, oran() * kalite);
    }

    async function dokuIste(no, seviye) {
      if (!no || no > N || !kivrim.hazir) return;
      const en = Math.round(W * oran()), var_ = dokular.get(no);
      if (var_ && var_.en === en && (var_.seviye === 'o' || seviye === 'k')) return;
      const anahtar = `${no}${seviye}${en}`;
      if (islenen.has(anahtar)) return;
      islenen.add(anahtar);
      try {
        const adres = seviye === 'k' ? kucuk(no) : orta(no);
        const tek = kucuk(no) === orta(no);
        const w = seviye === 'k' && !tek ? Math.min(480, en) : en;
        if (seviye === 'o') {
          const el = sayfaOgesi(no);
          if (!el.complete) await new Promise((t, h) => { el.addEventListener('load', t, { once: true }); el.addEventListener('error', h, { once: true }); });
        }
        const yuzey = await yuzeyHazirla(no, adres, w, Math.round((w * H) / W));
        yuklenecek.push({ no, seviye: tek ? 'o' : seviye, en, yuzey });
        kareIste();
      } catch { /* sayfa gelmedi; yaprak boş kâğıt olarak çevrilir */ } finally { islenen.delete(anahtar); }
    }

    function dokuKoy(no, yuzey, seviye, en) {
      const eski = dokular.get(no);
      if (eski && eski.en === en && !(eski.seviye === 'k' && seviye === 'o')) return;
      if (eski) kivrim.dokuSil(eski.doku);
      dokular.set(no, { doku: kivrim.dokuYap(yuzey), seviye, en });
    }

    // Yükleme kısa bir takılma yaratabilir; bu yüzden karede en çok bir tane. Uçana gerekli olan önce gelir,
    // sıradaki sayfalarınki sayfa inince konur. Yalnız art arda hızlı çevirmede uçuş sırasında, birer kare arayla konur.
    let dinlen = false, hizli = false, sonCevirme = 0;
    const temposuna = () => { const t = performance.now(); hizli = t - sonCevirme < 1000; sonCevirme = t; };
    function dokuYukle() {
      if (!yuklenecek.length || !kivrim.hazir) return;
      const ucan = new Set(havada.flatMap((y) => [y.on, y.arka]));
      let i = havada.length ? yuklenecek.findIndex((y) => ucan.has(y.no)) : 0;
      if (i < 0) { if (!hizli) return; dinlen = !dinlen; if (dinlen) return; i = 0; }
      const { no, seviye, en, yuzey } = yuklenecek.splice(i, 1)[0];
      dokuKoy(no, yuzey, seviye, en);
      if (yuzey.close) yuzey.close();
    }

    // Yaprak havalanırken dokusu hazır değilse, ekranda duran görselin kendisinden hemen yapılır; sayfa bir an bile boş kâğıda dönmez
    function dokuHemen(no) {
      if (!no || dokular.has(no) || !kivrim.hazir) return;
      const el = havuz.get(no);
      if (!el || !el.complete || !el.naturalWidth) return;
      const en = Math.round(W * oran()), boy = Math.round((en * H) / W), oranli = Math.abs(el.naturalWidth / el.naturalHeight / (en / boy) - 1) < 0.012;
      try { dokuKoy(no, oranli && !/\.svg($|\?)|^data:image\/svg/.test(el.src) ? el : tuvaleCiz(el, en, boy), 'o', en); } catch { /* aşağıda küçük kopya istenir */ }
    }

    // Çevirme yönündeki yaprakları önce hazırlar; art arda çevirirken de çağrılır
    function dokulariHazirla(yon = sonYon) {
      if (!kivrim.hazir || azHareket.matches || zum > 1 || asama === 0) return;
      const sirali = yon > 0 ? [s, s + 1, s - 1, s + 2] : [s - 1, s - 2, s, s - 3];
      const izinli = new Set([...yakinlar()]);
      const gerekli = [];
      for (const i of sirali) if (i >= 0 && i < yaprakSayisi()) for (const n of [onSayfa(i), arkaSayfa(i)]) if (n >= 1 && n <= N && izinli.has(n)) gerekli.push(n);
      const koru = new Set([...gerekli, ...havada.flatMap((y) => [y.on, y.arka]), ...izler.flatMap((y) => [y.on, y.arka])]);
      for (const [no, d] of dokular) if (!koru.has(no) && dokular.size > (cift ? 12 : 8)) { kivrim.dokuSil(d.doku); dokular.delete(no); }
      yuklenecek = yuklenecek.filter((y) => koru.has(y.no) || (y.yuzey.close && y.yuzey.close(), false));
      gerekli.forEach((n) => dokuIste(n, 'o'));
    }

    /* ---------------- Yaprak geometrisi
       x: yaprağın serbest kenarının yeri (1 = sağda yatıyor, -1 = sola inmiş), e: kat çizgisinin eğimi, gy: tutulan yükseklik */
    function geometri(y) {
      const enGenis = W * (cift ? 0.13 : 0.15);
      const T = Math.max(0, W - y.x * W);
      let r = enGenis * (1 - Math.exp(-T / (Math.PI * enGenis)));
      if (cift) r *= yumusak((2 * W - T) / (0.9 * W));
      const sinir = Math.max(0, (0.9 * (1 + y.x) * W) / H);
      const sin = sinirla(y.e, -sinir, sinir), cos = Math.sqrt(1 - sin * sin);
      let c = W * cos + y.gy * H * 0.5 * sin - (T / cos + Math.PI * r) / 2;
      if (cift) c = Math.max(c, (H / 2) * Math.abs(sin)); // kat çizgisi sırtı kesmesin: kâğıt cilde bağlı
      const d = (n) => (n && dokular.get(n) ? dokular.get(n).doku : null);
      return { ayna: y.yon, nx: cos, ny: sin, c, r, on: d(y.on), arka: d(y.arka), hayalet: cift ? 0 : 0.14 };
    }

    // Yaprağın çevrilme oranı: 0 sağda, 1 solda
    const cevrilme = (y) => { const t = sinirla((1 - y.x) / (1 - sonX()), 0, 1); return y.yon > 0 ? t : 1 - t; };

    function kaydirma() {
      if (!cift) return -W / 2;
      const durum = (i) => { const y = havada.find((h) => i >= h.i0 && i <= h.i1) || izler.find((h) => i >= h.i0 && i <= h.i1); return y ? cevrilme(y) : i < s ? 1 : 0; };
      let k = -(W / 2) * (1 - yumusak(durum(0)));
      if (N % 2 === 0) k += (W / 2) * yumusak(durum(yaprakSayisi() - 1));
      return k;
    }

    function donustur(gecisli) {
      const k = kaydirma();
      kitap.style.transition = gecisli ? 'transform .28s cubic-bezier(.2,.7,.2,1)' : 'none';
      kitap.style.transform = zum === 1 && !zx && !zy ? `translate3d(${k}px,0,0)` : `translate3d(${zx + k * zum}px,${zy}px,0) scale(${zum})`;
      return k;
    }

    /* ---------------- Uçuş */
    function ucur(y, hedef, sure, hiz) {
      const fark = hedef - y.x;
      if (Math.abs(fark) < 1e-4) { y.x = hedef; y.ucus = { x0: hedef, x1: hedef, v: 0, D: 1, t0: performance.now(), e0: y.e }; return kareIste(); }
      const D = sure;
      // Taşma olmasın diye başlangıç hızı sınırlanır
      const v = sinirla((hiz * D) / fark, 0, 2.9) * fark;
      y.ucus = { x0: y.x, x1: hedef, v, D, t0: performance.now(), e0: y.e };
      kareIste();
    }

    function yaprakAc(i0, i1, yon) {
      izler = izler.filter((z) => z.i1 < i0 || z.i0 > i1);
      const sagaDonuyor = yon < 0;
      const y = { i0, i1, on: onSayfa(i0), arka: arkaSayfa(i1), yon: cift ? yon : 1, x: 1, e: 0, gy: 1 };
      if (sagaDonuyor) {
        if (cift) { y.on = arkaSayfa(i1); y.arka = onSayfa(i0); } // ayna: sol sayfa ön yüz, altındaki sağ sayfa arka yüz olur
        else y.x = sonX();
      }
      havada.push(y);
      for (const n of [y.on, y.arka]) if (n) { dokuHemen(n); if (!dokular.has(n)) { dokuIste(n, 'k'); dokuIste(n, 'o'); } }
      return y;
    }

    // Bir yaprağın "sola inmiş" ve "sağa inmiş" hedefleri, geometrisinin yönüne göre
    const hedefX = (y, sola) => (y.yon > 0 ? (sola ? sonX() : 1) : sola ? 1 : -1);

    const cevrilebilir = () => kivrim.hazir && !azHareket.matches;

    function git(hedef, { sesli = true, gy = 1 } = {}) {
      hedef = sinirla(hedef, 0, enCok());
      if (hedef === s) return false;
      zumSifirla(false);
      ipucuKapat();
      asama = 2;
      const yon = hedef > s ? 1 : -1;
      sonYon = yon;
      if (!cevrilebilir()) {
        s = hedef;
        if (sesli) ses.cal();
        bitir();
        if (!azHareket.matches && kitap.animate) for (const k of [yuz.sol, yuz.sag]) k.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 180 });
        return true;
      }
      const uzak = Math.abs(hedef - s) > 1;
      if (uzak && havada.length) bitir();
      const i0 = Math.min(s, hedef), i1 = Math.max(s, hedef) - 1;
      let y = havada.find((h) => h.i0 === i0 && h.i1 === i1);
      if (!y) {
        for (const h of havada) if (h.bekle) kosedenBirak(h);
        if (havada.length > 4) indir(havada[0]);
        y = yaprakAc(i0, i1, yon);
        y.e = 0.3 * gy;
        y.gy = gy;
      }
      if (tut && tut.y0 === y) tut = null; // sürüklenen yaprağı tuş devraldı
      y.surukle = false; y.bekle = false;
      s = hedef;
      const kalabalik = havada.length > 1;
      const taban = cift ? 780 : 680;
      const sure = kalabalik ? taban * 0.72 : taban;
      const x1 = hedefX(y, yon > 0);
      ucur(y, x1, sure, (0.9 * (x1 - y.x)) / sure);
      if (sesli) ses.cal(0, kalabalik ? 1.18 : 1);
      temposuna();
      guncelle();
      if (hizli) dokulariHazirla(yon); // sakin okumada sayfa inince hazırlanır, uçuş pürüzsüz kalır
      return true;
    }

    // Tek yaprağı uçuşu beklemeden yerine koyar (çok hızlı art arda çevirmede en eskisi)
    function indir(y) {
      y.x = hedefX(y, y.i0 < s);
      havada = havada.filter((h) => h !== y);
      izler.push(Object.assign(y, { ucus: null, kalan: 3 }));
    }

    // Havadaki her şeyi yerine koyar
    function bitir() {
      havada = []; izler = [];
      guncelle();
      kareIste();
    }

    function guncelle() {
      sayfalariYaz();
      const g = gorunenler();
      if (!g.includes(okunan)) okunan = g[0];
      const yazi = g.length > 1 ? `${g[0]}–${g[1]}` : `${g[0]}`;
      if (sayac.dataset.v !== `${yazi}/${N}`) { sayac.dataset.v = `${yazi}/${N}`; sayac.textContent = `${yazi} / ${N}`; }
      konum.max = enCok();
      konum.value = s;
      konum.disabled = enCok() === 0;
      konum.style.setProperty('--p', `${enCok() ? yuzde(s / enCok()) : 100}%`);
      konum.setAttribute('aria-valuetext', `Sayfa ${yazi}, toplam ${N}`);
      // Odak düğmedeyken düğme kapanırsa klavye kullanıcısı yerini kaybetmesin
      if (s > 0) dOnceki.disabled = false;
      if (s < enCok()) dSonraki.disabled = false;
      if (s === 0 && document.activeElement === dOnceki) dSonraki.focus();
      if (s === enCok() && document.activeElement === dSonraki) dOnceki.focus();
      dOnceki.disabled = s === 0;
      dSonraki.disabled = s === enCok();
      if (!veri.onizleme) adresYaz();
    }
    // Bazı tarayıcılar kısa sürede çok sayıda adres değişikliğini hata sayar; son sayfayı gecikmeli yazmak yeter
    let adresSaat = 0;
    function adresYaz() {
      clearTimeout(adresSaat);
      adresSaat = setTimeout(() => {
        const n = gorunenler()[0], adres = `#sayfa-${n}`;
        if (location.hash === adres || (n === 1 && !location.hash)) return;
        try { history.replaceState(null, '', n === 1 ? location.pathname + location.search : adres); } catch { /* önemli değil */ }
      }, 350);
    }
    // Kapsülün ek yeri tutamağın ortasıyla aynı yerde dursun: tutamak 28px, çubuğun içinde kalır
    function yuzde(t) { const en = konum.clientWidth || 300; return ((14 + t * (en - 28)) / en) * 100; }

    function kareIste() { if (!kareIstendi) { kareIstendi = true; requestAnimationFrame(kare); } }

    function kare(simdi) {
      kareIstendi = false;
      let hareket = false, indi = false;
      for (const y of havada) {
        if (y.surukle) {
          // Parmağı yumuşakça izle
          const a = 0.55;
          y.x += (y.hx - y.x) * a; y.e += (y.he - y.e) * 0.3;
          if (Math.abs(y.hx - y.x) > 0.0008 || Math.abs(y.he - y.e) > 0.002) hareket = true;
        } else if (y.ucus) {
          const u = y.ucus, t = sinirla((simdi - u.t0) / u.D, 0, 1), t2 = t * t, t3 = t2 * t;
          y.x = (2 * t3 - 3 * t2 + 1) * u.x0 + (t3 - 2 * t2 + t) * u.v + (3 * t2 - 2 * t3) * u.x1;
          if (u.x1 < 0) y.e = u.e0 * Math.pow(1 - sinirla((u.x0 - y.x) / (u.x0 - u.x1 || 1), 0, 1), 1.25);
          else if (!cift && !y.bekle && u.x0 < -0.5) y.e = u.e0 * (1 - t) + 0.16 * Math.sin(Math.PI * t);
          else if (!y.bekle) y.e = u.e0 * (1 - sinirla((y.x - u.x0) / (u.x1 - u.x0 || 1), 0, 1));
          if (t >= 1) {
            y.ucus = null;
            if (!y.bekle) { y.bitti = true; indi = true; }
          } else hareket = true;
        }
      }
      if (indi) {
        for (const y of havada) if (y.bitti) izler.push(Object.assign(y, { kalan: 3 }));
        havada = havada.filter((y) => !y.bitti);
        sayfalariYaz();
        if (!havada.length) bosta(() => { if (!havada.length) { kaliteyiAyarla(); dokulariHazirla(); kucukleriIste(); } });
      }
      kareSay(simdi, havada.some((y) => y.ucus));
      dokuYukle();
      const k = donustur(false);
      const hepsi = [...izler, ...havada];
      if (hepsi.length && kivrim.hazir) {
        // Sonraki yaprak öncekinin çevresine sarılır; sıra yaprağın kendi yönünden çıkar, son basılan düğmeden değil
        const sira = hepsi.map((_, i) => i).sort((a, b) => hepsi[b].yon - hepsi[a].yon || (hepsi[a].i0 - hepsi[b].i0) * hepsi[a].yon);
        kivrim.ciz(hepsi.map(geometri), sira, merkezX + k, merkezY, W, H);
        tuval.style.visibility = 'visible';
      } else tuval.style.visibility = 'hidden';
      if (izler.length) { izler.forEach((z) => z.kalan--); izler = izler.filter((z) => z.kalan > 0); hareket = true; }
      if (hareket || (yuklenecek.length && !havada.length)) kareIste();
    }

    /* ---------------- Ölçü */
    function olc() {
      const stil = getComputedStyle(govde);
      const yeniCift = N > 1 && stil.getPropertyValue('--sutun').trim() === '2';
      // Ölçüler ekran pikseline yuvarlanır ki duran sayfa ile havalanan yaprak aynı yerde ve aynı boyda çizilsin
      for (const ad of ['--en', '--boy']) govde.style.removeProperty(ad);
      kitap.style.left = kitap.style.top = '';
      const px = window.devicePixelRatio || 1, yuvarla = (v) => Math.round(v * px) / px;
      const kutu = getComputedStyle(yuz.sag), yer = getComputedStyle(kitap), oranSayi = parseFloat(kutu.width) / parseFloat(kutu.height);
      const cifteTam = Math.floor((parseFloat(kutu.width) * px) / 2) * 2; // yarısı da tam piksel olsun
      W = cifteTam / px; H = (Math.round(W * px / oranSayi / 2) * 2) / px;
      merkezX = yuvarla(parseFloat(yer.left)); merkezY = yuvarla(parseFloat(yer.top));
      govde.style.setProperty('--en', `${W}px`);
      govde.style.setProperty('--boy', `${H}px`);
      kitap.style.left = `${merkezX}px`;
      kitap.style.top = `${merkezY}px`;
      masaW = masa.clientWidth; masaH = masa.clientHeight;
      solPay = Math.max(0, merkezX - W / 2);
      if (yeniCift !== cift) {
        cift = yeniCift;
        for (const el of havuz.values()) el.remove();
        s = sinirla(sirasi(okunan), 0, enCok());
      }
      if (kivrim.hazir) kivrim.boyutla(masaW, masaH, oran() * kalite);
    }
    let olcSaat = 0;
    function yenidenOlc() {
      zumSifirla(false);
      havada = []; izler = [];
      olc();
      guncelle();
      donustur(false);
      kareIste();
      clearTimeout(olcSaat);
      olcSaat = setTimeout(dokulariHazirla, 220);
    }

    /* ---------------- Yakınlaştırma */
    const parmaklar = new Map();
    let buyukler = [];
    function kapsam() {
      if (!cift) return [-W / 2, W / 2];
      const k = kaydirma(), g = gorunenler();
      return [k - (g.some((n) => n % 2 === 0) ? W : 0), k + (g.some((n) => n % 2 === 1) ? W : 0)];
    }
    function sinirIcinde() {
      const [sol, sag] = kapsam(), pay = 16;
      const dar = (a, b, alt, ust) => (b - a <= ust - alt ? (alt + ust) / 2 - (a + b) / 2 : null);
      const x = dar(sol * zum, sag * zum, -merkezX, masaW - merkezX);
      zx = x !== null ? x : sinirla(zx, masaW - merkezX - pay - sag * zum, -merkezX + pay - sol * zum);
      const ust = -merkezY, alt = masaH - merkezY, yari = (H / 2) * zum;
      zy = 2 * yari <= alt - ust - 2 * pay ? sinirla(zy, 0, 0) : sinirla(zy, alt - 70 - yari, ust + 60 + yari);
    }
    function zumla(yeni, px, py, gecisli) {
      if (havada.length) bitir();
      yeni = sinirla(yeni, 1, 4.5);
      const x = px - merkezX, y = py - merkezY;
      zx = x - ((x - zx) / zum) * yeni;
      zy = y - ((y - zy) / zum) * yeni;
      zum = yeni;
      if (zum < 1.02) return zumSifirla(gecisli);
      sinirIcinde();
      donustur(gecisli);
      if (document.activeElement === dOnceki || document.activeElement === dSonraki) dZum.focus(); // oklar yakınken gizlenir
      govde.dataset.zum = '';
      dZum.setAttribute('aria-pressed', 'true');
      dZum.setAttribute('aria-label', 'Uzaklaştır'); dZum.title = 'Uzaklaştır';
      clearTimeout(zumla.saat);
      zumla.saat = setTimeout(buyukleriKoy, 160);
    }
    function buyukleriKoy() {
      if (zum <= 1.05) return;
      for (const n of gorunenler()) {
        if (buyuk(n) === orta(n) || buyukler.some((b) => b.no === n)) continue;
        const g = new Image(), kap = havuz.get(n)?.parentNode;
        if (!kap) continue;
        const kayit = { no: n, g };
        buyukler.push(kayit);
        g.className = 'sayfa'; g.alt = ''; g.draggable = false; g.style.zIndex = 5000;
        g.src = buyuk(n);
        g.decode().then(() => { if (buyukler.includes(kayit)) kap.appendChild(g); }).catch(() => { buyukler = buyukler.filter((b) => b !== kayit); });
      }
    }
    function zumSifirla(gecisli) {
      if (zum === 1 && !zx && !zy && !buyukler.length && !('zum' in govde.dataset)) return;
      zum = 1; zx = 0; zy = 0;
      delete govde.dataset.zum;
      dZum.setAttribute('aria-pressed', 'false');
      dZum.setAttribute('aria-label', 'Yakınlaştır'); dZum.title = 'Yakınlaştır';
      donustur(gecisli);
      const eski = buyukler;
      buyukler = [];
      setTimeout(() => eski.forEach((b) => b.g.remove()), gecisli ? 300 : 0);
      bosta(dokulariHazirla);
    }

    /* ---------------- Dokunma ve fare */
    let tut = null, kistir = null, sonDokunus = { t: 0, x: 0, y: 0 };

    const yerel = (e) => ({ x: e.clientX - masa.getBoundingClientRect().left, y: e.clientY - masa.getBoundingClientRect().top });
    // Sırta göre konum: sayfa eni ve yarı boy biriminde
    const kitapta = (p) => ({ x: (p.x - merkezX - kaydirma()) / W, y: (p.y - merkezY) / (H / 2) });
    const ustunde = (k) => Math.abs(k.y) <= 1 && k.x <= 1 && k.x >= (cift ? -1 : 0);

    // Dokunulan yer çevirme bölgesi mi? 1 ileri, -1 geri, 0 değil
    function bolge(k) {
      if (!ustunde(k)) return 0;
      const g = gorunenler();
      const sagVar = g.some((n) => !cift || n % 2 === 1), solVar = cift && g.some((n) => n % 2 === 0);
      if (k.x >= 0 && !sagVar) return 0;
      if (k.x < 0 && !solVar) return 0;
      if (s === 0) return enCok() > 0 ? 1 : 0; // kapağın her yeri dergiyi açar
      if (cift && s === enCok() && N % 2 === 0) return -1; // arka kapak
      if (cift) return k.x > 0.6 ? (s < enCok() ? 1 : 0) : k.x < -0.6 ? -1 : 0;
      return k.x > 0.68 ? (s < enCok() ? 1 : 0) : k.x < 0.32 ? -1 : 0;
    }

    function surukleBasla(yon) {
      const i = yon > 0 ? s : s - 1;
      if (yon > 0 ? s >= enCok() : s <= 0) return false;
      if (!cevrilebilir()) return true;
      let y = havada.find((h) => h.i0 === i && h.i1 === i);
      if (havada.some((h) => h !== y && h.i1 - h.i0 > 0)) bitir();
      if (!y) { y = yaprakAc(i, i, yon); y.gy = sinirla(tut.k.y, -1, 1); }
      y.surukle = true; y.ucus = null; y.bekle = false;
      y.hx = y.x; y.he = y.e;
      sonYon = yon;
      const uzak = cift ? Math.abs(tut.k.x) : 1;
      tut.kazanc = cift ? sinirla(1 / Math.max(uzak, 0.4), 1, 1.9) : 1.75;
      tut.y0 = y; tut.x0 = y.x;
      ipucuKapat();
      asama = 2;
      sayfalariYaz();
      return true;
    }

    function surukle(p) {
      const y = tut.y0;
      if (!y) return;
      const dx = (p.x - tut.bas.x) / W, dy = (p.y - tut.bas.y) / H;
      const yatay = y.yon > 0 ? dx : -dx;
      y.hx = sinirla(tut.x0 + yatay * tut.kazanc, sonX(), 1);
      const ac_ = 1 - cevrilmeHam(y.hx);
      y.he = sinirla(0.26 * y.gy * ac_ - dy * 0.85, -0.6, 0.6);
      kareIste();
    }
    const cevrilmeHam = (x) => sinirla((1 - x) / 2, 0, 1);

    function birak() {
      const y = tut.y0;
      // Hız, son parmak hareketlerinden ölçülür; parmak durup beklediyse sıfırdır
      const son = tut.iz.at(-1), sonHareket = tut.iz.at(-2) || son, ilk = tut.iz.find((i) => sonHareket.t - i.t < 120) || sonHareket;
      const hizPx = son.t - sonHareket.t < 160 && sonHareket.t > ilk.t ? (sonHareket.x - ilk.x) / (sonHareket.t - ilk.t) : 0;
      if (!y) { // kıvrım yoksa basit kaydırma
        const dx = son.x - tut.bas.x;
        if (Math.abs(dx) > 40 || Math.abs(hizPx) > 0.35) git(s + (dx < 0 ? 1 : -1));
        return;
      }
      if (!havada.includes(y) || !y.surukle) return;
      y.surukle = false;
      const v = ((y.yon > 0 ? hizPx : -hizPx) / W) * tut.kazanc; // x birimi / ms
      const yon = tut.yon;
      // Biraz çekip bırakmak da, kısa ve hızlı bir savurma da sayfayı çevirir
      const yol = Math.abs(son.x - tut.bas.x) / W;
      const hizYonde = yon > 0 ? -hizPx : hizPx;
      const cevir = hizYonde > 0.25 || (hizYonde > -0.15 && yol > (cift ? 0.3 : 0.22));
      const sola = yon > 0 ? cevir : !cevir;
      const x1 = hedefX(y, sola);
      const uzaklik = Math.abs(x1 - y.x);
      const sure = sinirla((cift ? 620 : 520) * Math.pow(uzaklik / 2, 0.55), 190, 680);
      if (cevir) { temposuna(); s = sinirla(s + yon, 0, enCok()); ses.cal(cevrilmeHam(y.x) * (yon > 0 || cift ? 1 : 0), sinirla(700 / sure, 0.95, 1.35)); }
      ucur(y, x1, sure, v);
      guncelle();
      if (hizli) dokulariHazirla(yon); // sakin okumada sayfa inince hazırlanır, uçuş pürüzsüz kalır
    }

    masa.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button') || (e.pointerType === 'mouse' && e.button !== 0)) return;
      dokunuldu = true;
      ses.uyandir();
      const p = yerel(e);
      parmaklar.set(e.pointerId, p);
      try { masa.setPointerCapture(e.pointerId); } catch { /* öğe kalkmış olabilir */ }
      if (parmaklar.size === 2) {
        if (tut && tut.basladi && tut.y0) { tut.iz.push({ x: tut.bas.x, t: e.timeStamp + 1 }); vazgec(); }
        tut = null;
        const [a, b] = [...parmaklar.values()];
        kistir = { uz: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: zum, ox: (a.x + b.x) / 2, oy: (a.y + b.y) / 2 };
        return;
      }
      if (parmaklar.size > 2) return;
      tut = { id: e.pointerId, bas: p, k: kitapta(p), iz: [{ x: p.x, y: p.y, t: e.timeStamp }], basladi: false, zx, zy, tur: e.pointerType };
    });

    function vazgec() {
      const y = tut.y0;
      if (y && havada.includes(y)) { y.surukle = false; ucur(y, hedefX(y, tut.yon < 0), 200, 0); }
    }

    masa.addEventListener('pointermove', (e) => {
      const p = yerel(e);
      if (!parmaklar.has(e.pointerId)) { if (e.pointerType === 'mouse') uzerinde(p, e.target); return; }
      // Fare düğmesi pencerenin dışında bırakıldıysa bırakma olayı gelmeyebilir; tutuş asılı kalmasın
      if (e.pointerType === 'mouse' && e.buttons === 0) { try { masa.releasePointerCapture(e.pointerId); } catch { /* zaten bırakılmış */ } parmakKalkti(e, true); return; }
      parmaklar.set(e.pointerId, p);
      if (kistir && parmaklar.size === 2) {
        const [a, b] = [...parmaklar.values()];
        const uz = Math.hypot(a.x - b.x, a.y - b.y), ox = (a.x + b.x) / 2, oy = (a.y + b.y) / 2;
        zx += ox - kistir.ox; zy += oy - kistir.oy;
        kistir.ox = ox; kistir.oy = oy;
        zumla(sinirla((kistir.z * uz) / kistir.uz, 1, 4.5), ox, oy, false);
        return;
      }
      if (!tut || tut.id !== e.pointerId) return;
      tut.iz.push({ x: p.x, y: p.y, t: e.timeStamp });
      if (tut.iz.length > 24) tut.iz.splice(0, 8);
      const dx = p.x - tut.bas.x, dy = p.y - tut.bas.y;
      if (zum > 1) {
        if (!tut.basladi && Math.hypot(dx, dy) < 5) return;
        tut.basladi = true;
        zx = tut.zx + dx; zy = tut.zy + dy;
        sinirIcinde();
        donustur(false);
        return;
      }
      if (!tut.basladi) {
        const esik = tut.tur === 'mouse' ? 5 : 8;
        if (Math.abs(dx) < esik || Math.abs(dx) < Math.abs(dy) * 0.8) return;
        tut.basladi = true;
        tut.yon = dx < 0 ? 1 : -1;
        tut.bas = p; // eşik kadar sıçrama olmasın
        if (!surukleBasla(tut.yon)) { tut = null; return; }
      }
      surukle(p);
    });

    function parmakKalkti(e, vazgecildi) {
      if (!parmaklar.delete(e.pointerId)) return;
      if (kistir) { if (parmaklar.size < 2) { kistir = null; tut = null; if (zum < 1.12) zumSifirla(true); } return; }
      if (!tut || tut.id !== e.pointerId) return;
      const t = tut;
      if (vazgecildi === true || e.type === 'pointercancel') { if (t.basladi && zum === 1) vazgec(); tut = null; return; }
      if (t.basladi) { if (zum === 1) { t.iz.push({ ...yerel(e), t: e.timeStamp }); birak(); } tut = null; return; }
      tut = null;
      // Dikey kaydırma ya da uzun basma sayfa çevirmez; yalnız kısa ve yerinde bir dokunuş çevirir
      const p = yerel(e);
      if (Math.hypot(p.x - t.bas.x, p.y - t.bas.y) < 12 && e.timeStamp - t.iz[0].t < 600) dokun(p, e.timeStamp);
    }
    masa.addEventListener('pointerup', parmakKalkti);
    masa.addEventListener('pointercancel', parmakKalkti);

    function dokun(p, zaman) {
      const k = kitapta(p);
      const ikinci = zaman - sonDokunus.t < 320 && Math.hypot(p.x - sonDokunus.x, p.y - sonDokunus.y) < 40;
      sonDokunus = { t: ikinci ? 0 : zaman, x: p.x, y: p.y };
      if (zum > 1) { if (ikinci) zumSifirla(true); return; }
      const b = bolge(k);
      if (b) { sonDokunus.t = 0; git(s + b, { gy: k.y < -0.2 ? -1 : 1 }); return; }
      if (ikinci && ustunde(k)) zumla(cift ? 2 : 2.4, p.x, p.y, true);
    }

    // Fare sayfa kenarına gelince yaprağın köşesi hafifçe kalkar
    function uzerinde(p, hedef) {
      if (zum > 1) return;
      const k = kitapta(p);
      const b = hedef.closest('button') ? 0 : bolge(k);
      masa.style.cursor = b ? 'pointer' : '';
      if (!cevrilebilir()) return;
      const kenar = b > 0 ? k.x > 0.86 : b < 0 ? (cift ? k.x < -0.86 : false) : false;
      const bakan = havada.find((y) => y.bekle);
      if (kenar && !havada.length) {
        const i = b > 0 ? s : s - 1;
        const y = yaprakAc(i, i, b);
        y.gy = k.y < 0 ? -1 : 1; y.e = 0.34 * y.gy; y.bekle = true;
        sonYon = b;
        ucur(y, 0.87, 260, 0);
        sayfalariYaz();
      } else if (!kenar && bakan) kosedenBirak(bakan);
    }
    function kosedenBirak(y) { y.bekle = false; ucur(y, y.yon > 0 || cift ? 1 : sonX(), 200, 0); }
    masa.addEventListener('pointerleave', () => { const y = havada.find((h) => h.bekle); if (y) kosedenBirak(y); });

    let teker = 0, tekerZaman = 0;
    masa.addEventListener('wheel', (e) => {
      e.preventDefault();
      const p = yerel(e);
      if (e.ctrlKey || e.metaKey) { zumla(zum * Math.exp(-e.deltaY * 0.01), p.x, p.y, false); return; }
      if (zum > 1) { zx -= e.deltaX; zy -= e.deltaY; sinirIcinde(); donustur(false); return; }
      // Dokunmatik yüzeyde yana kaydırma
      if (e.timeStamp - tekerZaman > 260) teker = 0;
      tekerZaman = e.timeStamp;
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      if (teker === Infinity) return;
      teker += e.deltaX;
      if (Math.abs(teker) > 50) { git(s + Math.sign(teker)); teker = Infinity; }
    }, { passive: false });

    /* ---------------- Düğmeler, klavye, adres */
    // Ses ortamı parmak değdiği anda kurulur; sayfa çevrilirken beklenmez
    addEventListener('pointerdown', () => ses.uyandir(), { capture: true, passive: true });
    dSonraki.addEventListener('click', () => git(s + 1));
    dOnceki.addEventListener('click', () => git(s - 1));
    dZum.addEventListener('click', () => (zum > 1 ? zumSifirla(true) : zumla(cift ? 1.9 : 2.2, merkezX + kapsam()[0], merkezY - H / 2, true)));
    document.addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.target === konum && !['Escape'].includes(e.key)) return;
      const is = {
        ArrowRight: () => git(s + 1), ArrowLeft: () => git(s - 1), PageDown: () => git(s + 1), PageUp: () => git(s - 1),
        Home: () => git(0), End: () => git(enCok()), '+': () => zumla(zum * 1.4, merkezX, merkezY, true), '=': () => zumla(zum * 1.4, merkezX, merkezY, true),
        '-': () => zumla(zum / 1.4, merkezX, merkezY, true), Escape: () => zumSifirla(true),
      }[e.key];
      if (!is) return;
      dokunuldu = true;
      e.preventDefault();
      if (e.repeat && havada.length > 2) return; // tuş basılı tutulursa yapraklar üst üste yığılmasın
      is();
    });

    let kaydiriliyor = false;
    konum.addEventListener('pointerdown', () => { kaydiriliyor = true; ses.uyandir(); });
    addEventListener('pointerup', () => { if (kaydiriliyor) { kaydiriliyor = false; setTimeout(() => { onizleme.hidden = true; }, 60); } });
    konum.addEventListener('input', () => {
      const h = Number(konum.value), t = enCok() ? h / enCok() : 0, y = yuzde(t);
      konum.style.setProperty('--p', `${y}%`);
      if (!kaydiriliyor) return;
      const g = gorunenler(h);
      onizleme.innerHTML = '';
      const kap = document.createElement('div');
      g.forEach((n) => { const i = new Image(); i.src = kucuk(n); i.alt = ''; i.style.aspectRatio = `${W} / ${H}`; kap.appendChild(i); });
      onizleme.append(kap, g.join('–'));
      onizleme.hidden = false;
      const yari = onizleme.offsetWidth / 2, sinir = konum.getBoundingClientRect(), orta_ = (y / 100) * sinir.width;
      onizleme.style.left = `${sinirla(orta_, yari - sinir.left + 6, innerWidth - sinir.left - yari - 6)}px`;
    });
    konum.addEventListener('change', () => { onizleme.hidden = true; dokunuldu = true; git(Number(konum.value)); });

    if (document.fullscreenEnabled || document.webkitFullscreenEnabled) {
      const kok = document.documentElement, iste = kok.requestFullscreen || kok.webkitRequestFullscreen;
      dTam.hidden = !iste;
      dTam.addEventListener('click', () => { const acik = document.fullscreenElement || document.webkitFullscreenElement; const s_ = acik ? (document.exitFullscreen || document.webkitExitFullscreen).call(document) : iste.call(kok); if (s_ && s_.catch) s_.catch(() => {}); });
    }

    const adrestenOku = () => { const m = /^#sayfa-(\d+)$/.exec(location.hash); return m ? sinirla(Number(m[1]), 1, N) : 0; };
    addEventListener('hashchange', () => { const n = adrestenOku(); if (n) { okunan = n; git(sirasi(n)); } });

    /* ---------------- İlk açılış ipucu */
    let ipucuSaat = 0;
    function ipucuKapat() {
      clearTimeout(ipucuSaat);
      if (ipucu.hidden || 'sonuk' in ipucu.dataset) return;
      ipucu.dataset.sonuk = '';
      setTimeout(() => { ipucu.hidden = true; }, 320);
      if (!veri.onizleme) sakla('pharmaceus-ipucu', '1');
    }
    function ipucuVer() {
      if (dokunuldu || s >= enCok() || saklananOku('pharmaceus-ipucu')) return;
      ipucu.textContent = matchMedia('(pointer: coarse)').matches ? 'Çevirmek için sola kaydırın' : 'Çevirmek için tıklayın ya da ok tuşlarını kullanın';
      ipucu.hidden = false;
      ipucuSaat = setTimeout(ipucuKapat, 5200);
      if (!cevrilebilir() || havada.length) return;
      // Sayfanın köşesi bir kez kendiliğinden kalkıp iner
      const y = yaprakAc(s, s, 1);
      y.e = 0.34; y.bekle = true;
      sayfalariYaz();
      ucur(y, 0.72, 520, 0);
      setTimeout(() => { if (havada.includes(y) && y.bekle) { y.bekle = false; ucur(y, 1, 460, 0); } }, 760);
    }

    /* ---------------- Başlangıç */
    masa.addEventListener('dragstart', (e) => e.preventDefault());
    masa.addEventListener('contextmenu', (e) => { if (e.pointerType === 'touch') e.preventDefault(); });
    tuval.addEventListener('webglcontextlost', (e) => { e.preventDefault(); dokular.clear(); yuklenecek = []; bitir(); });
    tuval.addEventListener('webglcontextrestored', () => { if (kivrim.baslat()) { olc(); dokulariHazirla(); } });
    azHareket.addEventListener?.('change', bitir);

    okunan = adrestenOku() || 1;
    cift = false;
    olc();
    s = sinirla(sirasi(okunan), 0, enCok());
    // Sayfayla gelen hazır kapak, dergi başka bir sayfadan açıldıysa yığının altında unutulmasın
    if (!gorunenler().includes(1)) yuz.sag.querySelector('img[data-no="1"]')?.remove();
    guncelle();
    donustur(false);

    // Çevirme düzeneği ilk boyamadan hemen sonra hazırlanır, kapağın inmesini beklemez
    requestAnimationFrame(() => setTimeout(() => {
      if (kivrim.baslat()) { kivrim.boyutla(masaW, masaH, oran() * kalite); kivrim.isit(W, H); }
      dokulariHazirla();
      asamalariYurut();
      bosta(() => ses.yukle());
      setTimeout(ipucuVer, 900);
    }, 0));

    new ResizeObserver(() => { if (masa.clientWidth !== masaW || masa.clientHeight !== masaH) yenidenOlc(); }).observe(masa);
    return { durum: () => ({ s, enCok: enCok(), cift, havada: havada.length, sayfalar: gorunenler(), dokular: dokular.size, zum, kalite, webgl: kivrim.hazir }) };
  }

  window.Okuyucu = { ac };
  const gomulu = $('veri');
  if (gomulu) window.Okuyucu.acik = ac(JSON.parse(gomulu.textContent));
})();
