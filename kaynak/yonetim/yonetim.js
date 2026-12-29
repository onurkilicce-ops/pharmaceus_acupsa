import { yerelDepo, githubDepo, DepoHatasi } from './depo.js';
import { BilinenHata } from '../ortak/hata.mjs';
import { kayitPlani, ayni } from '../ortak/kayit.mjs';
import { isle, gorselAc, pdfAc, paylasimGorseli } from './gorsel.js';
import { bilgiCoz, sirala, kimlikUret, sayfaDosyalari, instagramCoz, siteAdresiCoz, ortakDepoluAdres, VARSAYILAN_ORAN } from '../ortak/veri.mjs';
import { RENKLER, VARSAYILAN_RENK, renkBul } from '../ortak/renkler.mjs';
import { bosSayfa, kapakYerTutucu, svgAdresi } from '../ortak/yertutucu.mjs';

const $ = (id) => document.getElementById(id);
const ekran = $('ekran');
const SIMGE = {
  sol: '<path d="M14.5 6 8.5 12l6 6"/>', sag: '<path d="m9.5 6 6 6-6 6"/>', yukari: '<path d="m6 14.5 6-6 6 6"/>', asagi: '<path d="m6 9.5 6 6 6-6"/>',
  sil: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7"/>', bosalt: '<path d="M6 6l12 12M18 6 6 18"/>',
};
const simge = (ad) => `<svg viewBox="0 0 24 24" aria-hidden="true">${SIMGE[ad]}</svg>`;

// Küçük öğe kurucu: metinler her zaman textContent ile yazılır, içerikten gelen yazı HTML olarak yorumlanmaz
function el(ad, oz = {}, ...cocuk) {
  const e = document.createElement(ad);
  for (const [k, v] of Object.entries(oz)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'simge') e.innerHTML = simge(v);
    else if (k === 'sinif') e.className = v;
    else if (k in e && !['list', 'form'].includes(k)) e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...cocuk.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return e;
}

let depo, icerik, harfler, isaret, degisti = false, ayar = {};

/* ---------- Bildirim, soru ve ilerleme pencereleri */
let bildirimSaat;
// kalici: kapatılana ya da yenisi gelene dek durur
function bildir(ic, { kalici = false } = {}) {
  const b = $('bildirim');
  b.replaceChildren(el('span', {}, ...[ic].flat()), el('button', { type: 'button', sinif: 'kapat', simge: 'bosalt', 'aria-label': 'Bildirimi kapat', onclick: () => { b.hidden = true; } }));
  b.hidden = false;
  clearTimeout(bildirimSaat);
  if (!kalici) bildirimSaat = setTimeout(() => { b.hidden = true; }, 9000);
}
function sor(baslik, metin, secenekler, alan) {
  return new Promise((tamam) => {
    const d = $('soru');
    let sonuc = null;
    $('soru-baslik').textContent = baslik;
    $('soru-metin').replaceChildren(metin, ...(alan ? [alan] : []));
    $('soru-dugmeler').replaceChildren(...secenekler.map((s) => el('button', { type: 'button', sinif: s.sinif || '', onclick: () => { sonuc = s.deger; d.close(); } }, s.yazi)));
    d.onclose = () => tamam(sonuc);
    d.showModal();
  });
}
const TAMAM = [{ yazi: 'Tamam', sinif: 'asil', deger: 1 }];

function isPenceresi(baslik, iptalVar = false) {
  const d = $('isler'), p = $('is-ilerleme'), i = $('is-iptal');
  let durduruldu = false, bitti = false;
  $('is-baslik').textContent = baslik;
  $('is-metin').textContent = '';
  p.removeAttribute('value');
  i.hidden = !iptalVar;
  i.disabled = false;
  i.onclick = () => { durduruldu = true; i.disabled = true; };
  // İş bitmeden pencere kapanmamalı: tarayıcılar Esc'e üst üste basılınca yine de kapatabiliyor, o zaman yeniden açılır
  d.oncancel = (e) => e.preventDefault();
  d.onclose = () => { if (!bitti && !d.open) d.showModal(); };
  if (!d.open) d.showModal();
  return { yaz(metin, oran) { $('is-metin').textContent = metin; if (oran === undefined) p.removeAttribute('value'); else p.value = oran; }, kapat() { bitti = true; if (d.open) d.close(); }, get durduruldu() { return durduruldu; } };
}
addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('isler').open && !$('soru').open) { e.preventDefault(); e.stopPropagation(); } }, true);

function hataYaz(h) {
  console.error(h);
  if (h instanceof BilinenHata) return h.message;
  if (h instanceof TypeError && /fetch|import|network|load/i.test(h.message)) return 'Gerekli dosyalar indirilemedi. İnternet bağlantınızı denetleyip yeniden deneyin.';
  return 'Beklenmeyen bir sorun çıktı. Yeniden deneyin; sürerse siteyi kuran kişiye haber verin.';
}
const hataSor = (h) => sor('Tamamlanamadı', hataYaz(h), TAMAM);

// Uzun işler tek tek yürür: iş sürerken ikinci bir basış yok sayılır, pencere ilk anda açılır.
// Anahtar sorunu çıkarsa hazırlananlar kaybolmadan yeni anahtar istenir ve iş baştan denenir.
let mesgul = false;
async function islem(baslik, is, iptalVar) {
  if (mesgul) return;
  mesgul = true;
  $('bildirim').hidden = true;
  try {
    for (;;) {
      const p = isPenceresi(baslik, iptalVar);
      try { return await is(p); } catch (h) {
        p.kapat();
        if (depo?.ad === 'github' && ['anahtar', 'izin'].includes(h.tur) && await anahtarYenile(hataYaz(h))) continue;
        if (!['anahtar', 'izin'].includes(h.tur) || depo?.ad !== 'github') await hataSor(h);
        return;
      } finally { p.kapat(); }
    }
  } finally { mesgul = false; }
}

addEventListener('beforeunload', (e) => { if (degisti) e.preventDefault(); });
async function ayrilabilir() {
  if (!degisti) return true;
  const c = await sor('Kaydedilmemiş değişiklikler var', 'Bu ekrandan çıkarsanız yaptığınız değişiklikler kaybolur.', [{ yazi: 'Kalıp devam et', sinif: 'asil', deger: false }, { yazi: 'Kaydetmeden çık', sinif: 'tehlike', deger: true }]);
  if (c) degisti = false;
  return !!c;
}
function goster(...ic) { ekran.replaceChildren(...ic); scrollTo(0, 0); ekran.focus({ preventScroll: true }); }
const DOSYA = { sayi: (k) => `icerik/sayilar/${k}/`, dergi: 'icerik/dergi.json' };

/* ---------- Giriş */
const ANAHTAR = 'pharmaceus-yonetim';
const KALICI_OLMAZ = ortakDepoluAdres(location.hostname);
// Anahtar her zaman yalnız bu sekmede tutulur. "Bu cihazda hatırla" denirse, adres başka sitelerle paylaşılmıyorsa cihazda da saklanır.
const kasa = {
  hatirliyor: () => !!localStorage.getItem(ANAHTAR),
  oku() {
    if (KALICI_OLMAZ) localStorage.removeItem(ANAHTAR); // önceki sürümde saklanmış olabilir
    try { return JSON.parse(sessionStorage.getItem(ANAHTAR) || localStorage.getItem(ANAHTAR)); } catch { return null; }
  },
  yaz(v, kalici) {
    sessionStorage.setItem(ANAHTAR, JSON.stringify(v));
    if (kalici && !KALICI_OLMAZ) localStorage.setItem(ANAHTAR, JSON.stringify(v)); else localStorage.removeItem(ANAHTAR);
  },
  sil() { sessionStorage.removeItem(ANAHTAR); localStorage.removeItem(ANAHTAR); },
};

function girisEkrani(hata, onceki = {}) {
  $('cikis').hidden = true;
  $('yer').textContent = 'Yönetim';
  const depoAlani = el('input', { type: 'text', id: 'g-depo', value: onceki.depo || ayar.depo || '', placeholder: 'kullaniciadi/pharmaceus', autocapitalize: 'none', autocomplete: 'off', spellcheck: false, required: true });
  const anahtarAlani = el('input', { type: 'password', id: 'g-anahtar', autocomplete: 'off', required: true });
  const hatirla = el('input', { type: 'checkbox' });
  goster(el('form', { sinif: 'giris', onsubmit: (e) => { e.preventDefault(); baglan({ depo: depoAlani.value.trim().replace(/^https:\/\/github\.com\//, '').replace(/\.git$|\/$/g, ''), anahtar: anahtarAlani.value.trim() }, hatirla.checked); } },
    el('h1', {}, 'Dergiyi düzenle'),
    el('p', { sinif: 'aciklama' }, 'Sayı eklemek, sayfaları doldurmak ve kapakları değiştirmek için dergi anahtarını girin.'),
    hata && el('p', { sinif: 'hata', role: 'alert' }, hata),
    el('div', { sinif: 'alan' }, el('label', { htmlFor: 'g-anahtar' }, 'Dergi anahtarı'), anahtarAlani, el('small', {}, 'github_pat_ ile başlar. Sizde yoksa siteyi kuran kişiden isteyin.')),
    el('div', { sinif: 'alan' }, el('label', { htmlFor: 'g-depo' }, 'Depo adı'), depoAlani, el('small', {}, 'Çoğu zaman dolu gelir, değiştirmeniz gerekmez.')),
    KALICI_OLMAZ ? el('p', { sinif: 'aciklama' }, 'Güvenlik için anahtar bu cihazda saklanmaz. Sekmeyi kapatınca yeniden istenir.') : el('label', { sinif: 'secim' }, hatirla, 'Bu cihazda hatırla (ortak bilgisayarda işaretlemeyin)'),
    el('div', { sinif: 'dugmeler' }, el('button', { type: 'submit', sinif: 'asil' }, 'Giriş yap'))));
  (depoAlani.value ? anahtarAlani : depoAlani).focus();
}

let oturum = null;
async function baglan(kimlik, kalici) {
  goster(el('p', { sinif: 'bekle' }, 'Dergi açılıyor…'));
  try {
    if (!/^[\w.-]+\/[\w.-]+$/.test(kimlik.depo)) throw new DepoHatasi('Depo adı "kullaniciadi/depo" biçiminde olmalı.');
    if (!/^[\x21-\x7e]+$/.test(kimlik.anahtar)) throw new DepoHatasi('Anahtar eksik ya da içinde geçersiz bir karakter var. Yeniden kopyalayıp yapıştırın.');
    depo = githubDepo({ ...kimlik, dal: ayar.dal || 'main' });
    icerik = await depo.oku();
    oturum = kimlik;
    kasa.yaz(kimlik, kalici ?? kasa.hatirliyor());
    $('cikis').hidden = false;
    $('yer').textContent = 'Yönetim';
    listeEkrani();
  } catch (h) {
    // Bağlantı kopukluğunda kayıtlı anahtarı yeniden yazdırmaya gerek yok
    if (h.tur === 'ag') goster(el('div', { sinif: 'giris' }, el('h1', {}, 'Bağlantı kurulamadı'), el('p', { sinif: 'aciklama' }, hataYaz(h)), el('button', { type: 'button', sinif: 'asil', onclick: () => baglan(kimlik, kalici) }, 'Yeniden dene')));
    else girisEkrani(hataYaz(h), kimlik);
  }
}

// Düzenleme sırasında anahtar geçersiz kalırsa, ekrandaki emek kaybolmadan yenisini alır
async function anahtarYenile(neden) {
  const alan = el('input', { type: 'password', autocomplete: 'off', 'aria-label': 'Yeni dergi anahtarı' });
  const c = await sor('Yeni anahtar gerekiyor', `${neden} Hazırladıklarınız duruyor. Yeni anahtarı yapıştırıp devam edebilirsiniz.`, [{ yazi: 'Devam et', sinif: 'asil', deger: true }, { yazi: 'Vazgeç', deger: null }], alan);
  const anahtar = alan.value.trim();
  if (!c || !/^[\x21-\x7e]+$/.test(anahtar)) return false;
  oturum = { ...oturum, anahtar };
  depo = githubDepo({ ...oturum, dal: ayar.dal || 'main' });
  kasa.yaz(oturum, kasa.hatirliyor());
  return true;
}
$('cikis').addEventListener('click', async () => { if (await ayrilabilir()) { kasa.sil(); girisEkrani(); } });

/* ---------- Yardımcılar */
const coz = (s) => ({ ...bilgiCoz(s.bilgi, s.kimlik, s.dosyalar), dosyalar: s.dosyalar, damga: s.damga, izler: s.izler, ham: s.bilgi });
const siraliSayilar = () => { const k = sirala(icerik.sayilar.map((s) => s.kimlik), icerik.dergi.sira); return k.map((id) => coz(icerik.sayilar.find((s) => s.kimlik === id))); };
const bosGorsel = (s, no) => svgAdresi(no === 1 ? kapakYerTutucu({ harfler, isaret, baslik: s.baslik, tarih: s.tarih, renk: s.renk, oran: s.oran }) : bosSayfa({ harfler, no, oran: s.oran }));
const jsonYaz = (v) => JSON.stringify(v, null, 2) + '\n';

// Kayıtlı bir sayfanın görsel adresi; kat: k, o, b
async function kayitAdresi(s, kayit, kat) {
  const d = sayfaDosyalari(kayit, s.dosyalar);
  return d ? depo.adres(s.kimlik, d[kat]) : null;
}

const yukle = (is, paket, mesaj) => depo.kaydet(paket, mesaj, (o) => is.yaz(o < 1 ? `Yükleniyor, yüzde ${Math.round(o * 100)}. Sekmeyi kapatmayın.` : 'Bitmek üzere.', o));

// Kayıt bittikten sonra listeyi yeniler. Yenileme başarısız olursa bu, kaydın başarısız olduğu anlamına gelmez.
async function listeyeDon(sonra) {
  degisti = false;
  try { icerik = await depo.oku(); listeEkrani(); sonra?.(); } catch (h) {
    console.error(h);
    goster(el('div', { sinif: 'giris' }, el('h1', {}, 'Kaydedildi'), el('p', { sinif: 'aciklama' }, 'Değişiklikleriniz kaydedildi, ama liste yenilenemedi. Bağlantınızı denetleyip listeyi açın.'), el('button', { type: 'button', sinif: 'asil', onclick: () => listeyeDon(sonra) }, 'Listeyi aç')));
  }
}

let yayinNo = 0;
async function yayinBildir(surum, adres) {
  const no = ++yayinNo, bag = el('a', { href: adres, target: '_blank' }, 'Sitede gör');
  if (depo.ad === 'yerel') return bildir(['Kaydedildi. ', bag], { kalici: true });
  bildir('Kaydedildi. Site yenileniyor, bu bir iki dakika sürer.', { kalici: true });
  const oldu = await depo.yayinBekle(surum);
  if (no !== yayinNo) return; // bu arada yeniden kaydedildi; haberi son kayıt verecek
  bildir([oldu ? 'Değişiklik yayında. ' : 'Kaydedildi, ama sitenin yenilenmesi uzun sürüyor. Birkaç dakika sonra bakın. ', bag], { kalici: true });
}

/* ---------- Sayı listesi */
function listeEkrani() {
  degisti = false;
  const sayilar = siraliSayilar();
  const satir = (s, i) => {
    const g = el('img', { alt: '', width: 62, height: 88, src: bosGorsel(s, 1) });
    kayitAdresi(s, s.sayfalar[0], 'k').then((a) => { if (a) g.src = a; }).catch(() => {});
    return el('li', { 'data-kimlik': s.kimlik }, g,
      el('div', {}, el('strong', {}, s.baslik), el('span', {}, [s.konu, s.tarih, `${s.sayfalar.length} sayfa`].filter(Boolean).join(', ')), s.durum === 'taslak' && el('div', { sinif: 'taslak' }, 'Taslak, sitede görünmüyor')),
      el('div', { sinif: 'dugmeler' },
        el('button', { type: 'button', sinif: 'kare', simge: 'yukari', title: 'Yukarı taşı', 'data-is': '-1', 'aria-label': `${s.baslik}: yukarı taşı`, disabled: i === 0, onclick: () => tasi(s.kimlik, -1) }),
        el('button', { type: 'button', sinif: 'kare', simge: 'asagi', title: 'Aşağı taşı', 'data-is': '1', 'aria-label': `${s.baslik}: aşağı taşı`, disabled: i === sayilar.length - 1, onclick: () => tasi(s.kimlik, 1) }),
        el('button', { type: 'button', 'aria-label': `${s.baslik}: düzenle`, onclick: () => duzenleEkrani(s) }, 'Düzenle')));
  };
  goster(
    el('div', { sinif: 'basla' }, el('div', {}, el('h1', {}, 'Sayılar'), el('p', { sinif: 'aciklama', style: 'margin:0' }, 'En üstteki sayı, giriş sayfasında büyük gösterilir.')),
      el('div', { sinif: 'dugmeler' }, el('button', { type: 'button', onclick: dergiEkrani }, 'Dergi bilgileri'), el('button', { type: 'button', sinif: 'asil', onclick: () => duzenleEkrani(null) }, 'Yeni sayı ekle'))),
    sayilar.length ? el('ol', { sinif: 'liste' }, sayilar.map(satir)) : el('p', { sinif: 'bilgi' }, 'Henüz sayı yok. "Yeni sayı ekle" ile başlayın.'));
}

function tasi(kimlik, yon) {
  return islem('Sıra kaydediliyor', async (is) => {
    const taze = await depo.oku();
    const sira = sirala(taze.sayilar.map((s) => s.kimlik), taze.dergi.sira), i = sira.indexOf(kimlik), j = i + yon;
    if (i >= 0 && j >= 0 && j < sira.length) {
      [sira[i], sira[j]] = [sira[j], sira[i]];
      const surum = await yukle(is, { ekle: [{ yol: DOSYA.dergi, veri: jsonYaz({ ...taze.dergi, sira }) }], sil: [] }, 'Sayıların sırası değişti');
      await listeyeDon(() => yayinBildir(surum, '../'));
    } else await listeyeDon();
    const li = ekran.querySelector(`[data-kimlik="${kimlik}"]`);
    setTimeout(() => (li?.querySelector(`[data-is="${yon}"]:not(:disabled)`) || li?.querySelector('button:not(:disabled)'))?.focus(), 0);
  });
}

/* ---------- Dergi bilgileri */
function dergiEkrani() {
  const d = icerik.dergi, alanlar = {};
  const alan = (ad, etiket, not, tur = 'text') => {
    alanlar[ad] = el(tur === 'uzun' ? 'textarea' : 'input', { id: `d-${ad}`, value: d[ad] || '', oninput: () => { degisti = true; }, ...(tur === 'uzun' ? {} : { type: tur }) });
    return el('div', { sinif: 'alan' }, el('label', { htmlFor: `d-${ad}` }, etiket), alanlar[ad], not && el('small', {}, not));
  };
  goster(el('form', { onsubmit: async (e) => {
    e.preventDefault();
    const yeni = Object.fromEntries(Object.entries(alanlar).map(([k, a]) => [k, a.value.trim()]));
    yeni.instagram = instagramCoz(yeni.instagram);
    if (yeni.instagram === null) { await sor('Instagram kullanıcı adı anlaşılamadı', 'Yalnız kullanıcı adını yazın, örneğin pharmaceus_acupsa', TAMAM); return alanlar.instagram.focus(); }
    yeni.siteAdresi = siteAdresiCoz(yeni.siteAdresi);
    if (yeni.siteAdresi === null) { await sor('Site adresi geçersiz', 'Adres https:// ile başlamalı ve boşluk içermemeli, örneğin https://pharmaceus.org', TAMAM); return alanlar.siteAdresi.focus(); }
    await islem('Kaydediliyor', async (is) => {
      // Yalnız bu ekranda değiştirilen alanlar yazılır; başkasının az önce değiştirdikleri korunur
      const degisen = Object.fromEntries(Object.entries(yeni).filter(([k, v]) => v !== (d[k] || '')));
      const surum = await yukle(is, { ekle: [{ yol: DOSYA.dergi, veri: jsonYaz({ ...(await depo.oku()).dergi, ...degisen }) }], sil: [] }, 'Dergi bilgileri güncellendi');
      await listeyeDon(() => yayinBildir(surum, '../'));
    });
  } },
    el('h1', {}, 'Dergi bilgileri'), el('p', { sinif: 'aciklama' }, 'Giriş sayfasında ve bağlantı paylaşıldığında görünen bilgiler.'),
  alan('altBaslik', 'Derginin tanımı', 'Büyük adın hemen altında görünür.'),
  alan('aciklama', 'Arama motorları için açıklama', 'Bir iki cümle. Google sonuçlarında ve paylaşılan bağlantılarda çıkar.', 'uzun'),
  el('div', { sinif: 'iki' }, alan('instagram', 'Instagram kullanıcı adı', 'Boş bırakılırsa bağlantı görünmez.'), alan('eposta', 'E-posta', 'Boş bırakılırsa görünmez.', 'email')),
  alan('siteAdresi', 'Site adresi', 'Yalnız kendi alan adınızı bağladıysanız doldurun.'),
  el('div', { sinif: 'kaydet' }, el('button', { type: 'button', onclick: async () => { if (await ayrilabilir()) listeEkrani(); } }, 'Geri dön'), el('span', {}), el('button', { type: 'submit', sinif: 'asil' }, 'Kaydet'))));
}

/* ---------- Sayı düzenleme */
function duzenleEkrani(eski) {
  degisti = false;
  const yeni = !eski;
  const enBuyuk = Math.max(0, ...icerik.sayilar.map((s) => Number(/^(\d+)/.exec(coz(s).baslik)?.[1] || 0)));
  const renkler = Object.keys(RENKLER);
  const sonRenk = siraliSayilar()[0]?.renk;
  // Çalışma kopyası. sayfalar: { kayit } (kayıtlı görsel), { yeni } (bu oturumda eklenen) ya da {} (boş)
  const s = eski
    ? { ...eski, sayfalar: eski.sayfalar.map((kayit) => (kayit ? { kayit } : {})) }
    : { kimlik: null, baslik: `${enBuyuk + 1}. Sayı`, tarih: '', konu: '', aciklama: '', renk: renkler[(renkler.indexOf(sonRenk) + 1) % renkler.length] || VARSAYILAN_RENK, durum: 'yayinda', oran: VARSAYILAN_ORAN, sayfalar: Array.from({ length: 16 }, () => ({})), dosyalar: [], ham: {} };
  if (!s.sayfalar.length) s.sayfalar.push({});
  const degis = () => { degisti = true; };
  const doluMu = (p) => !!p && (!!p.yeni || (!!p.kayit && !!sayfaDosyalari(p.kayit, s.dosyalar)));
  const dolu = () => s.sayfalar.filter(doluMu).length;

  const adres = async (p, no, kat) => (p.yeni ? p.yeni.adres[kat] || p.yeni.adres.o : p.kayit ? (await kayitAdresi(s, p.kayit, kat)) || bosGorsel(s, no) : bosGorsel(s, no));

  /* Bilgi alanları */
  const metin = (ad, etiket, not, uzun) => {
    const g = el(uzun ? 'textarea' : 'input', { id: `s-${ad}`, value: s[ad], ...(uzun ? {} : { type: 'text' }), maxLength: uzun ? 300 : 80, oninput: () => { s[ad] = g.value; degis(); if (ad === 'baslik' || ad === 'tarih') kapakYenile(); } });
    return el('div', { sinif: 'alan' }, el('label', { htmlFor: `s-${ad}` }, etiket), g, not && el('small', {}, not));
  };
  const renkSecimi = el('fieldset', {}, el('legend', {}, 'Sayının rengi'), el('div', { sinif: 'renkler' }, renkler.map((r) => el('label', {},
    el('input', { type: 'radio', name: 'renk', value: r, checked: r === s.renk, onchange: () => { s.renk = r; degis(); kapakYenile(); } }), el('i', { style: `background:${RENKLER[r].zemin}` }), RENKLER[r].ad))));
  const yayinda = el('input', { type: 'checkbox', checked: s.durum === 'yayinda', onchange: () => { s.durum = yayinda.checked ? 'yayinda' : 'taslak'; degis(); } });

  /* Sayfa ızgarası */
  const izgara = el('ol', { sinif: 'sayfalar' });
  const ozetYazi = el('p', { sinif: 'aciklama' });
  let suruklenen = null;

  function kapakYenile() { const p = s.sayfalar[0]; if (!doluMu(p)) { const g = izgara.querySelector('img'); if (g) g.src = bosGorsel(s, 1); } }

  const gozlemci = new IntersectionObserver((k) => k.forEach((g) => { if (g.isIntersecting) { gozlemci.unobserve(g.target); g.target.yukle?.(); } }), { rootMargin: '400px' });

  function izgaraCiz(odak) {
    const n = s.sayfalar.length;
    ozetYazi.textContent = `${n} sayfa var, ${dolu()} tanesi dolu.${n > 1 && n % 2 ? ' Sayfa sayısı tek; arka kapağın yerine oturması için bir sayfa ekleyin ya da çıkarın.' : ''}`;
    kacSayfa.value = n % 2 ? 1 : 2;
    neresi.max = n;
    neresi.value = n > 1 && doluMu(s.sayfalar[n - 1]) ? n - 1 : n;
    izgara.replaceChildren(...s.sayfalar.map((p, i) => {
      const no = i + 1, ad = no === 1 ? 'Kapak' : `${no}. sayfa`, bos = !doluMu(p);
      const g = el('img', { alt: '', loading: 'lazy' });
      const kutu = el('button', { type: 'button', sinif: 'onu', style: `aspect-ratio:${s.oran[0]}/${s.oran[1]}`, title: bos ? 'Görsel koy' : 'Görseli değiştir', 'aria-label': `${ad}: ${bos ? 'görsel koy' : 'görseli değiştir'}`, onclick: () => tekSec(i) }, g);
      g.yukle = () => adres(p, no, 'k').then((a) => { g.src = a; }).catch(() => { g.src = bosGorsel(s, no); });
      gozlemci.observe(g);
      const li = el('li', { draggable: true, 'data-i': i }, kutu, el('b', {}, ad),
        el('div', { sinif: 'araclar' },
          el('button', { type: 'button', simge: 'sol', title: 'Öne al', 'aria-label': `${ad}: öne al`, 'data-is': 'sol', disabled: i === 0, onclick: () => yerDegis(i, i - 1, 'sol') }),
          el('button', { type: 'button', simge: 'sag', title: 'Arkaya al', 'aria-label': `${ad}: arkaya al`, 'data-is': 'sag', disabled: i === n - 1, onclick: () => yerDegis(i, i + 1, 'sag') }),
          el('button', { type: 'button', simge: 'bosalt', title: 'Görseli kaldır, sayfa boş kalsın', 'aria-label': `${ad}: görseli kaldır`, disabled: bos, onclick: () => { s.sayfalar[i] = {}; degis(); izgaraCiz([i, null]); } }),
          el('button', { type: 'button', simge: 'sil', title: 'Sayfayı sil', 'aria-label': `${ad}: sayfayı sil`, disabled: n === 1, onclick: () => { s.sayfalar.splice(i, 1); degis(); izgaraCiz([Math.min(i, n - 2), null]); } })));
      li.addEventListener('dragstart', (e) => { suruklenen = i; li.classList.add('tasinan'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(no)); });
      li.addEventListener('dragend', () => { suruklenen = null; izgara.querySelectorAll('li').forEach((l) => l.classList.remove('tasinan', 'hedef')); });
      li.addEventListener('dragover', (e) => { e.preventDefault(); e.stopPropagation(); li.classList.add('hedef'); });
      li.addEventListener('dragleave', () => li.classList.remove('hedef'));
      li.addEventListener('drop', (e) => {
        e.preventDefault(); e.stopPropagation(); li.classList.remove('hedef');
        if (suruklenen !== null) { if (suruklenen !== i) yerDegis(suruklenen, i); } else if (e.dataTransfer.files.length) dosyalarGeldi([...e.dataTransfer.files], i);
      });
      return li;
    }));
    if (odak) (izgara.children[odak[0]]?.querySelector(odak[1] ? `[data-is="${odak[1]}"]:not(:disabled)` : '.onu') || izgara.children[odak[0]]?.querySelector('.onu'))?.focus();
  }
  function yerDegis(a, b, is) { const [p] = s.sayfalar.splice(a, 1); s.sayfalar.splice(b, 0, p); degis(); izgaraCiz([b, is]); }

  /* Görsel ve PDF ekleme */
  const sayfaYap = async (kaynak) => {
    const g = await isle(kaynak, s.oran);
    const a = Object.fromEntries(Object.entries(g.boylar).map(([k, b]) => [k, URL.createObjectURL(b)]));
    return { yeni: { ...g, adres: a } };
  };
  const oraniAl = (w, h) => { s.oran = [1000, Math.round((1000 * h) / w)]; };

  async function dosyalarGeldi(dosyalar, hedef = null) {
    if (mesgul) return;
    const pdfler = dosyalar.filter((d) => d.type === 'application/pdf' || /\.pdf$/i.test(d.name));
    if (pdfler.length > 1) return sor('Tek PDF seçin', 'Derginin bütün sayfaları tek bir PDF dosyasında olmalı.', TAMAM);
    if (pdfler.length) return pdfDoldur(pdfler[0]);
    const gorseller = dosyalar.filter((d) => /^image\//.test(d.type)).sort((a, b) => a.name.localeCompare(b.name, 'tr', { numeric: true }));
    if (!gorseller.length) return sor('Bu dosya kullanılamıyor', 'PDF, JPG, PNG ya da WebP biçiminde bir dosya seçin.', TAMAM);
    const sorunlu = [];
    let sonKonan = hedef;
    await islem('Görseller hazırlanıyor', async (is) => {
      for (const [k, d] of gorseller.entries()) {
        is.yaz(`${k + 1} / ${gorseller.length}`, k / gorseller.length);
        try {
          const g = await gorselAc(d);
          let i = hedef !== null && k === 0 ? hedef : s.sayfalar.findIndex((p, j) => !doluMu(p) && (hedef === null || j > hedef));
          if (i < 0) i = s.sayfalar.length;
          // Başka dolu sayfa yokken konan görsel, sayfaların biçimini belirler
          if (!s.sayfalar.some((p, j) => j !== i && doluMu(p))) {
            const yatay = g.naturalWidth > g.naturalHeight * 1.05;
            if (!yatay || await sor('Bu görsel yatay', 'Bütün sayfalar yatay olsun mu? Dergi dikeyse "Dikey kalsın" deyin; görsel sayfaya sığdırılır.', [{ yazi: 'Dikey kalsın', sinif: 'asil', deger: false }, { yazi: 'Yatay olsun', deger: true }])) oraniAl(g.naturalWidth, g.naturalHeight);
            else if (s.oran[0] > s.oran[1]) s.oran = VARSAYILAN_ORAN;
          }
          s.sayfalar[i] = await sayfaYap(g);
          sonKonan = i;
          degis();
        } catch (h) { sorunlu.push(hataYaz(h)); }
      }
    });
    if (!izgara.isConnected) return;
    izgaraCiz(hedef !== null ? [sonKonan, null] : undefined);
    if (sorunlu.length) await sor('Bazı görseller eklenemedi', sorunlu.join(' '), TAMAM);
    const sonDolu = s.sayfalar.findLastIndex(doluMu), artan = s.sayfalar.length - 1 - sonDolu;
    if (gorseller.length > 1 && sonDolu >= 0 && artan > 0 && await sor('Sonda boş sayfalar kaldı', `Son görselden sonra ${artan} boş sayfa var. Çıkarılsın mı?`, [{ yazi: 'Boşları çıkar', sinif: 'asil', deger: true }, { yazi: 'Kalsın', deger: false }])) { s.sayfalar.length = sonDolu + 1; degis(); izgaraCiz(); }
  }

  const pdfDoldur = (dosya) => islem('PDF açılıyor', async (ilk) => {
    const belge = await pdfAc(dosya);
    try {
      let bol = false, hepsi = true;
      if (belge.ciftSayfali) {
        ilk.kapat();
        bol = await sor('Sayfalar yan yana görünüyor', 'Bu PDF her sayfada iki dergi sayfası içeriyor gibi duruyor. Ortadan ikiye bölünsün mü?', [{ yazi: 'İkiye böl', sinif: 'asil', deger: true }, { yazi: 'Olduğu gibi bırak', deger: false }]);
        if (bol === null) return;
      }
      if (dolu()) {
        ilk.kapat();
        hepsi = await sor('Sayfalar değişsin mi?', `Bu sayıda ${dolu()} dolu sayfa var.`, [{ yazi: 'Hepsinin yerine koy', sinif: 'asil', deger: true }, { yazi: 'Boş sayfalara yerleştir', deger: false }, { yazi: 'Vazgeç', deger: null }]);
        if (hepsi === null) return;
      }
      ilk.kapat();
      const eskiOran = s.oran, yeniler = [];
      if (hepsi) { const [w, h] = belge.boyutlar[0]; oraniAl(bol && w > h * 1.15 ? w / 2 : w, h); }
      const is = isPenceresi('Sayfalar hazırlanıyor', true);
      try {
        for (let n = 1; n <= belge.sayi && !is.durduruldu; n++) {
          is.yaz(`${n} / ${belge.sayi}. sayfa. Bu sekmeyi açık tutun.`, (n - 1) / belge.sayi);
          for (const c of await belge.ciz(n, bol)) { yeniler.push(await sayfaYap(c)); c.width = c.height = 0; }
        }
      } catch (h) { s.oran = eskiOran; console.error(h); throw new BilinenHata('PDF sayfalara dönüştürülürken sorun çıktı. Dosyayı yeniden indirip deneyin; büyük bir dergiyse öbür sekmeleri kapatın.'); } finally { is.kapat(); }
      if (is.durduruldu || !izgara.isConnected) { s.oran = eskiOran; return; }
      if (hepsi) s.sayfalar = yeniler;
      else for (const p of yeniler) { const i = s.sayfalar.findIndex((q) => !doluMu(q)); if (i < 0) s.sayfalar.push(p); else s.sayfalar[i] = p; }
      degis();
      izgaraCiz();
      bildir(`${yeniler.length} sayfa yerleştirildi. Kaydetmeyi unutmayın.`);
    } finally { belge.kapat(); }
  });

  const dosyaSecici = (kabul, coklu, is) => el('input', { type: 'file', accept: kabul, multiple: coklu, sinif: 'dosya', tabIndex: -1, 'aria-hidden': 'true', onchange: (e) => { const d = [...e.target.files]; e.target.value = ''; if (d.length) is(d); } });
  const pdfSec = dosyaSecici('application/pdf,.pdf', false, (d) => dosyalarGeldi(d));
  const cokSec = dosyaSecici('image/jpeg,image/png,image/webp', true, (d) => dosyalarGeldi(d));
  let tekHedef = 0;
  const birSec = dosyaSecici('image/jpeg,image/png,image/webp', false, (d) => dosyalarGeldi(d, tekHedef));
  const tekSec = (i) => { tekHedef = i; birSec.click(); };

  const birakAlani = el('div', { sinif: 'birak' },
    el('p', {}, 'Derginin PDF dosyasını buraya bırakın; bütün sayfalar kendiliğinden yerleşir. İlk sayfa kapak olur.'),
    el('div', { sinif: 'dugmeler' }, el('button', { type: 'button', sinif: 'asil', onclick: () => pdfSec.click() }, 'PDF seç'), el('button', { type: 'button', onclick: () => cokSec.click() }, 'Görselleri seç')), pdfSec, cokSec, birSec);
  birakAlani.addEventListener('dragover', (e) => { if (suruklenen === null) { e.preventDefault(); birakAlani.classList.add('ustunde'); } });
  birakAlani.addEventListener('dragleave', () => birakAlani.classList.remove('ustunde'));
  birakAlani.addEventListener('drop', (e) => { e.preventDefault(); birakAlani.classList.remove('ustunde'); if (e.dataTransfer.files.length) dosyalarGeldi([...e.dataTransfer.files]); });

  const kacSayfa = el('input', { type: 'number', min: 1, max: 100, value: 2, 'aria-label': 'Kaç boş sayfa eklensin' });
  const neresi = el('input', { type: 'number', min: 0, value: 0, 'aria-label': 'Kaçıncı sayfadan sonra eklensin' });
  const bosEkle = () => {
    const n = Math.max(1, Math.min(100, Number(kacSayfa.value) || 1)), yer = Math.max(0, Math.min(s.sayfalar.length, neresi.value === '' ? s.sayfalar.length : Number(neresi.value)));
    s.sayfalar.splice(yer, 0, ...Array.from({ length: n }, () => ({})));
    degis();
    izgaraCiz([yer, null]);
  };

  /* Önizleme: gerçek okuyucu, kaydedilmemiş hâliyle */
  async function onizle() {
    if (mesgul) return;
    const is = isPenceresi('Önizleme hazırlanıyor');
    let sayfalar;
    try { sayfalar = await Promise.all(s.sayfalar.map(async (p, i) => { if (!doluMu(p)) return [bosGorsel(s, i + 1)]; return Promise.all(['k', 'o', 'b'].map((k) => adres(p, i + 1, k))); })); } catch (h) { is.kapat(); return hataSor(h); }
    is.kapat();
    const c = el('iframe', { sinif: 'cerceve', src: 'onizleme.html', title: 'Önizleme' });
    const dinle = (e) => {
      if (e.source !== c.contentWindow || e.origin !== location.origin) return;
      if (e.data === 'onizleme-hazir') { c.contentWindow.postMessage({ baslik: s.baslik, renk: renkBul(s.renk), oran: s.oran, sayfalar }, location.origin); c.focus(); }
      if (e.data === 'onizleme-kapat') { removeEventListener('message', dinle); c.remove(); document.body.style.overflow = ''; onizleDugmesi.focus(); }
    };
    addEventListener('message', dinle);
    document.body.style.overflow = 'hidden';
    document.body.append(c);
  }

  /* Kaydetme */
  async function sayiyiKaydet() {
    if (mesgul) return;
    s.baslik = s.baslik.trim();
    if (!s.baslik) { await sor('Sayının adı boş', 'Örneğin "4. Sayı" yazın.', TAMAM); $('s-baslik').focus(); return; }
    await islem(s.durum === 'taslak' ? 'Taslak kaydediliyor' : 'Kaydediliyor', async (is) => {
      is.yaz('Hazırlanıyor.');
      const { baslik, tarih, konu, aciklama, renk, durum, oran } = s;
      const taze = await depo.oku();
      const kimlikler = taze.sayilar.map((x) => x.kimlik);
      let su = s.kimlik ? taze.sayilar.find((x) => x.kimlik === s.kimlik) : null;
      const kapakDolu = doluMu(s.sayfalar[0]);
      const plan = () => kayitPlani({
        eskiBilgi: s.ham, eskiDosyalar: s.dosyalar, simdikiDosyalar: su ? su.dosyalar : [], sayfalar: s.sayfalar, paylasim: kapakDolu ? 'yaz' : 'yok',
        alanlar: { baslik, tarih: tarih.trim(), konu: konu.trim(), aciklama: aciklama.trim(), renk, durum, oran },
      });
      let p = plan();
      const bitir = (surum) => listeyeDon(() => {
        if (durum === 'taslak' && depo.ad !== 'yerel') bildir('Taslak kaydedildi. Hazır olunca "Sitede yayımla" kutusunu işaretleyip yeniden kaydedin.', { kalici: true });
        else yayinBildir(surum, durum === 'taslak' ? '../' : `../sayi/${s.kimlik}/`);
      });
      // Önceki deneme aslında tamamlanmış, yalnız yanıtı gelmemiş olabilir: aynı içerik zaten oradaysa yeniden yazma
      if (su && denendi && ayni(su.bilgi, p.bilgi)) return bitir(taze.surum);
      if (yeni && su) { s.kimlik = null; su = null; p = plan(); } // aynı adresi bu arada başkası almış
      if (!yeni && su?.damga !== s.damga) {
        const c = await sor(su ? 'Bu sayıyı az önce başka biri de değiştirdi' : 'Bu sayı az önce silindi',
          su ? '"Vazgeç" derseniz öbür kişinin hâli kalır. "Benimkini kaydet" derseniz sizin ekranınızdaki sayfalar ve bilgiler geçerli olur, onunkiler kaybolur.' : 'Kaydederseniz sayı, ekranınızdaki hâliyle yeniden oluşturulur.',
          [{ yazi: 'Vazgeç', sinif: 'asil', deger: null }, { yazi: 'Benimkini kaydet', sinif: 'tehlike', deger: true }]);
        if (!c) return;
      }
      s.kimlik ||= kimlikUret(baslik, kimlikler);
      denendi = true;
      const sayfaKok = `${DOSYA.sayi(s.kimlik)}sayfalar/`;
      const ekle = p.ekle.map((e) => ({ yol: sayfaKok + e.dosya, veri: e.veri }));
      // Bu ekranın kullandığı ama başkasının kaydıyla silinmiş görseller eski hâllerinden geri getirilir. Biri bile gelmezse kayıt yapılmaz.
      for (const dosya of p.kurtar) {
        const veri = await depo.eskiDosya(s, dosya);
        if (!veri) throw new BilinenHata('Bu sayının bazı sayfaları başka biri tarafından silinmiş ve geri getirilemiyor. Hiçbir şey kaydedilmedi. "Geri dön" deyip sayıyı yeniden açın.');
        ekle.push({ yol: sayfaKok + dosya, veri });
      }
      const kapak = s.sayfalar[0];
      if (kapakDolu && (kapak.yeni || !eski || eski.sayfalar[0] !== kapak.kayit || eski.renk !== renk || !su?.dosyalar.includes('paylasim.jpg'))) {
        try {
          const kurtarilan = ekle.find((e) => kapak.kayit && e.yol.startsWith(`${sayfaKok}${kapak.kayit}-o.`));
          ekle.push({ yol: `${sayfaKok}paylasim.jpg`, veri: await paylasimGorseli(kurtarilan ? URL.createObjectURL(kurtarilan.veri) : await adres(kapak, 1, 'o'), renkBul(renk).masa) });
        } catch (h) { console.warn('Paylaşım görseli üretilemedi', h); }
      }
      ekle.push({ yol: `${DOSYA.sayi(s.kimlik)}bilgi.json`, veri: jsonYaz(p.bilgi) });
      if (!su) ekle.push({ yol: DOSYA.dergi, veri: jsonYaz({ ...taze.dergi, sira: yeni ? [s.kimlik, ...sirala(kimlikler, taze.dergi.sira)] : sirala([s.kimlik, ...kimlikler], [...(taze.dergi.sira || [])]) }) });
      const surum = await yukle(is, { ekle, sil: p.sil.map((x) => sayfaKok + x) }, `${baslik} ${su ? 'güncellendi' : 'eklendi'}`);
      await bitir(surum);
    });
  }

  async function sayiyiSil() {
    if (mesgul || !(await sor(`${s.baslik} silinsin mi?`, 'Bütün sayfaları da silinir. Yalnız siteden kaldırmak istiyorsanız silmeyin, "Sitede yayımla" kutusunun işaretini kaldırıp kaydedin.', [{ yazi: 'Vazgeç', sinif: 'asil', deger: false }, { yazi: 'Sayıyı sil', sinif: 'tehlike', deger: true }]))) return;
    await islem('Siliniyor', async (is) => {
      const taze = await depo.oku(), su = taze.sayilar.find((x) => x.kimlik === s.kimlik), kok = DOSYA.sayi(s.kimlik);
      const surum = await yukle(is, { ekle: [{ yol: DOSYA.dergi, veri: jsonYaz({ ...taze.dergi, sira: sirala(taze.sayilar.map((x) => x.kimlik), taze.dergi.sira).filter((k) => k !== s.kimlik) }) }], sil: su ? [`${kok}bilgi.json`, ...su.dosyalar.map((x) => `${kok}sayfalar/${x}`)] : [] }, `${s.baslik} silindi`);
      await listeyeDon(() => yayinBildir(surum, '../'));
    });
  }

  let denendi = false;
  const onizleDugmesi = el('button', { type: 'button', onclick: onizle }, 'Önizle');
  izgaraCiz();
  goster(el('div', { sinif: 'duzen' },
    el('div', {}, el('h1', {}, yeni ? 'Yeni sayı' : s.baslik), el('p', { sinif: 'aciklama', style: 'margin:0' }, yeni ? 'Bilgileri yazın, PDF dosyasını bırakın, kaydedin.' : 'Değişiklikler kaydettikten sonra siteye geçer.')),
    el('section', {}, el('h2', {}, 'Bilgiler'),
      el('div', { sinif: 'iki' }, metin('baslik', 'Sayının adı', 'Örneğin "4. Sayı" ya da "Özel Sayı".'), metin('tarih', 'Tarih', 'Örneğin "Mayıs 2027". Boş kalabilir.')),
      metin('konu', 'Konu', 'Sayının dosya konusu. Boş kalabilir.'),
      metin('aciklama', 'Paylaşım açıklaması', 'Bağlantı paylaşıldığında görünür. Boş kalabilir.', true),
      renkSecimi, el('label', { sinif: 'secim' }, yayinda, 'Sitede yayımla (işaretli değilse taslak kalır)')),
    el('section', {}, el('h2', {}, 'Kapak ve sayfalar'), birakAlani, ozetYazi, izgara,
      el('div', { sinif: 'dugmeler sayfa-dugmeleri' }, el('div', { sinif: 'bos-ekle' }, el('span', {}, kacSayfa, ' boş sayfayı'), el('span', {}, neresi, '. sayfadan sonra'), el('button', { type: 'button', onclick: bosEkle }, 'Boş sayfa ekle')), !yeni && el('button', { type: 'button', sinif: 'tehlike', style: 'margin-left:auto', onclick: sayiyiSil }, 'Sayıyı sil')))),
  el('div', { sinif: 'kaydet' }, el('button', { type: 'button', onclick: async () => { if (await ayrilabilir()) listeEkrani(); } }, 'Geri dön'), el('span', {}), onizleDugmesi, el('button', { type: 'button', sinif: 'asil', onclick: sayiyiKaydet }, 'Kaydet')));
}

/* ---------- Başlangıç */
(async () => {
  try {
    [harfler, isaret, ayar] = await Promise.all(['../ortak/harfler.json', '../ortak/kelime-isareti.json', 'ayar.json'].map(async (a) => (await fetch(a)).json()));
    const yerel = ['localhost', '127.0.0.1'].includes(location.hostname) && (await fetch('/__yerel/durum').then((y) => y.ok && y.json()).catch(() => null));
    if (yerel?.yerel) {
      depo = yerelDepo();
      icerik = await depo.oku();
      $('yer').textContent = 'Deneme: kayıtlar bu bilgisayara yazılır';
      return listeEkrani();
    }
    const k = kasa.oku();
    if (k?.anahtar) baglan(k); else girisEkrani();
  } catch (h) { goster(el('div', { sinif: 'giris' }, el('p', { sinif: 'hata', role: 'alert' }, hataYaz(h)), el('button', { type: 'button', sinif: 'asil', onclick: () => location.reload() }, 'Yeniden dene'))); }
})();
