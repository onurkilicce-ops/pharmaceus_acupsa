// icerik/ klasöründeki sayılardan yayımlanacak siteyi üretir ve site/ klasörüne yazar.
// Kurulum gerektirmez, hiçbir ek pakete ihtiyaç duymaz: node araclar/olustur.mjs
import { readFileSync, readdirSync, existsSync, statSync, mkdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { bilgiCoz, sirala, sayfaDosyalari, instagramCoz, siteAdresiCoz, KIMLIK, UZANTILAR } from '../kaynak/ortak/veri.mjs';
import { bosSayfa, kapakYerTutucu } from '../kaynak/ortak/yertutucu.mjs';
import { girisSayfasi, bulunamadi } from '../kaynak/sablon/giris.mjs';
import { okumaSayfasi, okuyucuGovde } from '../kaynak/sablon/okuyucu.mjs';
import { kac } from '../kaynak/sablon/ortak.mjs';
import { kilavuzHtml } from './kilavuz.mjs';

export const KOK = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ozet = (v) => createHash('sha256').update(v).digest('hex').slice(0, 10);

export class IcerikHatasi extends Error {}

function jsonOku(yol, gorunen) {
  let ham;
  try { ham = readFileSync(yol, 'utf8').replace(/^\uFEFF/, ''); } catch { throw new IcerikHatasi(`${gorunen} bulunamadı.`); }
  let v;
  try { v = JSON.parse(ham); } catch (h) {
    throw new IcerikHatasi(`${gorunen} okunamadı. Dosyada bir yazım hatası var (eksik virgül ya da tırnak olabilir). Ayrıntı: ${h.message}`);
  }
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new IcerikHatasi(`${gorunen} beklenen biçimde değil; { ile başlayıp } ile bitmeli.`);
  return v;
}

const klasorDosyalari = (yol) => (existsSync(yol) ? readdirSync(yol, { withFileTypes: true }).filter((d) => d.isFile() && !d.name.startsWith('.')).map((d) => d.name) : []);

export function icerikOku(kok = KOK) {
  const dergiHam = jsonOku(join(kok, 'icerik', 'dergi.json'), 'icerik/dergi.json');
  const yazi = (v, y = '') => (typeof v === 'string' && v.trim() ? v.trim() : y);
  const dergi = {
    ad: yazi(dergiHam.ad, 'Pharmaceus'),
    altBaslik: yazi(dergiHam.altBaslik),
    aciklama: yazi(dergiHam.aciklama, yazi(dergiHam.altBaslik)),
    instagram: instagramCoz(dergiHam.instagram),
    eposta: yazi(dergiHam.eposta),
    siteAdresi: yazi(dergiHam.siteAdresi),
    sira: dergiHam.sira,
  };
  const uyarilar = [];
  if (dergi.instagram === null) { uyarilar.push(`dergi.json: "${dergiHam.instagram}" bir Instagram kullanıcı adı değil; bağlantı gösterilmiyor.`); dergi.instagram = ''; }
  const sayiKok = join(kok, 'icerik', 'sayilar');
  const klasorler = existsSync(sayiKok) ? readdirSync(sayiKok, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) : [];
  const gecerli = klasorler.filter((k) => {
    if (!KIMLIK.test(k)) { uyarilar.push(`icerik/sayilar/${k}: klasör adı yalnız küçük harf (Türkçe harfsiz), rakam ve tire içerebilir. Bu klasör atlandı.`); return false; }
    if (!existsSync(join(sayiKok, k, 'bilgi.json'))) { uyarilar.push(`icerik/sayilar/${k}: bilgi.json yok. Bu klasör atlandı.`); return false; }
    return true;
  });
  const sayilar = sirala(gecerli, dergi.sira).map((k) => {
    const dosyalar = klasorDosyalari(join(sayiKok, k, 'sayfalar'));
    const s = bilgiCoz(jsonOku(join(sayiKok, k, 'bilgi.json'), `icerik/sayilar/${k}/bilgi.json`), k, dosyalar);
    s.dosyalar = dosyalar;
    s.klasor = join(sayiKok, k, 'sayfalar');
    return s;
  });
  return { dergi, sayilar, uyarilar };
}

const AGIR = 1.5 * 1024 * 1024;

// Döndürdüğü harita: site içi yol -> { veri } (üretilen) ya da { kaynak } (kopyalanacak dosya)
export function siteyiUret({ kok = KOK, adres = '', depo = '', dal = 'main', surum = '' } = {}) {
  const { dergi, sayilar, uyarilar } = icerikOku(kok);
  const kaynak = (...y) => join(kok, 'kaynak', ...y);
  const oku = (...y) => readFileSync(kaynak(...y), 'utf8');
  const harfler = JSON.parse(oku('ortak', 'harfler.json'));
  const isaret = JSON.parse(oku('ortak', 'kelime-isareti.json'));
  const cikti = new Map();
  const yaz = (yol, veri) => cikti.set(yol, { veri });
  const kopyala = (yol, k) => cikti.set(yol, { kaynak: k });

  const ozelAdres = siteAdresiCoz(dergi.siteAdresi);
  if (ozelAdres === null) uyarilar.push(`dergi.json: siteAdresi "${dergi.siteAdresi}" geçerli bir adres değil, kullanılmadı. "https://" ile başlamalı.`);
  adres = ozelAdres || siteAdresiCoz(adres) || '';

  const kisalt = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '');
  const ortakCss = oku('stil', 'ortak.css');
  // Stil sayfanın içine gömülüdür; yazı tipi adresi sayfanın derinliğine göre ayarlanır.
  const css = (dosya, on) => kisalt((ortakCss + oku('stil', dosya)).replaceAll('%KOK%', on));

  const okuyucuJs = oku('okuyucu.js');
  const betik = `varlik/okuyucu.${ozet(okuyucuJs)}.js`;
  yaz(betik, okuyucuJs);
  for (const d of klasorDosyalari(kaynak('varlik'))) kopyala(`varlik/${d}`, kaynak('varlik', d));
  for (const alt of ['ses', 'yazitipi']) for (const d of klasorDosyalari(kaynak('varlik', alt))) kopyala(`varlik/${alt}/${d}`, kaynak('varlik', alt, d));

  const yayinda = sayilar.filter((s) => s.durum === 'yayinda');
  for (const s of yayinda) {
    if (!s.sayfalar.length) { uyarilar.push(`${s.baslik}: hiç sayfası yok, bir boş sayfayla gösteriliyor.`); s.sayfalar = [null]; }
    const [w, h] = s.oran;
    const kullanilan = new Set(s.sayfalar.flatMap((k) => Object.values(sayfaDosyalari(k, s.dosyalar) || {})));
    const bosta = s.dosyalar.filter((d) => d !== 'paylasim.jpg' && !kullanilan.has(d) && UZANTILAR.includes(d.split('.').pop().toLowerCase()));
    if (bosta.length) uyarilar.push(`${s.baslik}: sayfalar klasöründeki ${bosta.length} görsel hiçbir sayfada kullanılmıyor (${bosta.slice(0, 3).join(', ')}). bilgi.json içindeki "sayfalar" satırını silerseniz klasördeki görseller sırayla kullanılır.`);
    s.sayfalar = s.sayfalar.map((kayit, i) => {
      const d = sayfaDosyalari(kayit, s.dosyalar);
      if (kayit && !d) uyarilar.push(`${s.baslik}, ${i + 1}. sayfa: "${kayit}" görseli sayfalar klasöründe yok; boş sayfa gösteriliyor.`);
      if (d) {
        const yollar = {};
        for (const kat of ['k', 'o', 'b']) {
          const tam = join(s.klasor, d[kat]);
          yollar[kat] = `sayfa/${s.kimlik}/${encodeURIComponent(d[kat])}`;
          if (!cikti.has(yollar[kat])) {
            kopyala(`sayfa/${s.kimlik}/${d[kat]}`, tam);
            if (kat === 'o' && statSync(tam).size > AGIR) uyarilar.push(`${s.baslik}, ${i + 1}. sayfa: "${d[kat]}" ${(statSync(tam).size / 1048576).toFixed(1)} MB. Telefonda yavaş açılır; yönetim panelinden yüklenirse kendiliğinden küçülür.`);
          }
        }
        return yollar;
      }
      const svg = i === 0
        ? kapakYerTutucu({ harfler, isaret, baslik: s.baslik, tarih: s.tarih, renk: s.renk, oran: s.oran })
        : bosSayfa({ harfler, no: i + 1, oran: s.oran });
      const yol = i === 0 ? `sayfa/${s.kimlik}/kapak-${ozet(svg)}.svg` : `sayfa/bos/${w}x${h}-${i + 1}.svg`;
      yaz(yol, svg);
      return { k: yol, o: yol, b: yol };
    });
    if (s.dosyalar.includes('paylasim.jpg')) { s.paylasim = `sayfa/${s.kimlik}/paylasim.jpg`; kopyala(s.paylasim, join(s.klasor, 'paylasim.jpg')); }
    yaz(`sayi/${s.kimlik}/index.html`, okumaSayfasi({ dergi, sayi: s, css: css('okuyucu.css', '../../'), betik, adres }));
  }

  yaz('index.html', girisSayfasi({ dergi, sayilar: yayinda, isaret, harfler, css: css('giris.css', ''), adres }));
  // 404 sayfası her derinlikten açılabildiği için kök adresi mutlak olmalıdır.
  const kokYol = adres ? new URL(adres).pathname : '/';
  yaz('404.html', bulunamadi({ dergi, isaret, css: css('giris.css', kokYol), kok: kokYol }));

  // Yönetim paneli
  for (const d of klasorDosyalari(kaynak('yonetim'))) {
    if (d === 'index.html') yaz('yonetim/index.html', oku('yonetim', d).replaceAll('%DERGI%', () => kac(dergi.ad)).replace('%YAZITIPI%', () => ortakCss.replaceAll('%KOK%', '../')));
    else if (d === 'onizleme.html') yaz('yonetim/onizleme.html', oku('yonetim', d)
      .replace('%STIL%', () => css('okuyucu.css', '../'))
      .replace('%GOVDE%', () => okuyucuGovde({ baslik: '', geri: '#', geriYazi: 'Kapat', oran: [210, 297] }))
      .replace('%BETIK%', `../${betik}`));
    else kopyala(`yonetim/${d}`, kaynak('yonetim', d));
  }
  const kilavuz = join(kok, 'KILAVUZ.md');
  if (existsSync(kilavuz)) yaz('yonetim/kilavuz.html', `<!doctype html>\n<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${kac(dergi.ad)} kılavuzu</title><link rel="icon" href="../varlik/simge.svg" type="image/svg+xml"><style>${ortakCss.replaceAll('%KOK%', '../')}</style><link rel="stylesheet" href="yonetim.css"></head><body><main class="kilavuz">${kilavuzHtml(readFileSync(kilavuz, 'utf8'))}</main></body></html>\n`);
  const pdfKok = kaynak('yonetim', 'pdf');
  const gez = (yol, on) => { for (const d of existsSync(yol) ? readdirSync(yol, { withFileTypes: true }) : []) d.isDirectory() ? gez(join(yol, d.name), `${on}${d.name}/`) : kopyala(on + d.name, join(yol, d.name)); };
  gez(pdfKok, 'yonetim/pdf/');
  for (const d of klasorDosyalari(kaynak('ortak'))) kopyala(`ortak/${d}`, kaynak('ortak', d));
  yaz('yonetim/ayar.json', JSON.stringify({ depo, dal }));
  yaz('surum.json', JSON.stringify({ surum }));
  yaz('.nojekyll', '');
  yaz('robots.txt', `User-agent: *\nDisallow: ${kokYol}yonetim/\n`);
  // Netlify ve Cloudflare Pages bu dosyayı okur; GitHub Pages yok sayar.
  yaz('_headers', ['/varlik/*', '  Cache-Control: public, max-age=604800', '/sayfa/*', '  Cache-Control: public, max-age=604800', '/yonetim/*', '  X-Robots-Tag: noindex', '  X-Frame-Options: SAMEORIGIN', ''].join('\n'));
  return { cikti, uyarilar, sayilar, dergi };
}

function diskeYaz(cikti, hedef) {
  rmSync(hedef, { recursive: true, force: true });
  for (const [yol, d] of cikti) {
    const tam = join(hedef, yol);
    mkdirSync(dirname(tam), { recursive: true });
    if (d.kaynak) copyFileSync(d.kaynak, tam); else writeFileSync(tam, d.veri);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { cikti, uyarilar, sayilar } = siteyiUret({
      adres: process.env.SITE_ADRESI || '',
      depo: process.env.GITHUB_REPOSITORY || '',
      dal: process.env.GITHUB_REF_NAME || 'main',
      surum: process.env.GITHUB_SHA || process.env.COMMIT_REF || process.env.CF_PAGES_COMMIT_SHA || '',
    });
    diskeYaz(cikti, join(KOK, 'site'));
    for (const u of uyarilar) console.log((process.env.GITHUB_ACTIONS ? '::warning::' : 'UYARI  ') + u);
    const taslak = sayilar.filter((s) => s.durum === 'taslak').length;
    console.log(`Site hazır: site/ klasöründe ${cikti.size} dosya, ${sayilar.length - taslak} yayında sayı${taslak ? `, ${taslak} taslak` : ''}.`);
  } catch (h) {
    if (!(h instanceof IcerikHatasi)) throw h;
    console.error((process.env.GITHUB_ACTIONS ? '::error::' : 'HATA  ') + h.message);
    process.exit(1);
  }
}
