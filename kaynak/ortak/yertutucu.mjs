// Boş sayfalar ve kapağı henüz yüklenmemiş sayılar için SVG üretir.
// Hem siteyi oluşturan betik (Node) hem yönetim paneli (tarayıcı) bu dosyayı kullanır.
// Harfler SVG yoluna çevrilmiş hâlde gelir (harfler.json); böylece yazı tipi yüklenmesini beklemez.
import { renkBul } from './renkler.mjs';

export const KAGIT = '#fdfdfe';
const EN = 1000; // SVG iç genişliği; yükseklik orana göre hesaplanır

export function yaziYolu(harfler, metin, x, y, punto, hiza = 'sol') {
  const o = punto / harfler.em;
  const varOlan = [...metin].map((h) => harfler.harf[h] || harfler.harf[' ']);
  const genislik = varOlan.reduce((t, h) => t + h[0], 0) * o;
  let ilerle = hiza === 'sag' ? x - genislik : x;
  let yol = '';
  for (const [en, d] of varOlan) {
    if (d) yol += `<path transform="translate(${ilerle.toFixed(1)} ${y}) scale(${o.toFixed(5)} ${(-o).toFixed(5)})" d="${d}"/>`;
    ilerle += en * o;
  }
  return { yol, genislik };
}

export function kelimeIsareti(isaret, x, y, genislik) {
  const o = genislik / isaret.genislik;
  return isaret.parca
    .map(([dx, d]) => `<path transform="translate(${(x + dx * o).toFixed(1)} ${y}) scale(${o.toFixed(5)} ${(-o).toFixed(5)})" d="${d}"/>`)
    .join('');
}

const boy = (oran) => Math.round((EN * oran[1]) / oran[0]);
const sar = (oran, ic) => {
  const b = boy(oran);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${EN}" height="${b}" viewBox="0 0 ${EN} ${b}">${ic}</svg>`;
};

// Boş iç sayfa: yalnız kâğıt ve dış alt köşede sayfa numarası.
export function bosSayfa({ harfler, no, oran }) {
  const b = boy(oran);
  const solda = no % 2 === 0;
  const { yol } = yaziYolu(harfler, String(no), solda ? 70 : EN - 70, b - 66, 34, solda ? 'sol' : 'sag');
  return sar(oran, `<rect width="${EN}" height="${b}" fill="${KAGIT}"/><g fill="#8d87a6">${yol}</g>`);
}

// Uzun adları önce küçültür, sonra kelime aralarından en çok üç satıra böler
function satirla(harfler, metin, en) {
  const olc = (m, p) => yaziYolu(harfler, m, 0, 0, p).genislik;
  if (olc(metin, 120) <= en) return { satirlar: [metin], punto: Math.min(168, (168 * en) / Math.max(1, olc(metin, 168))) };
  let satirlar = [metin], punto = 132;
  for (; punto >= 40; punto -= 6) {
    satirlar = [''];
    for (const k of metin.split(/\s+/)) { const son = satirlar.at(-1), aday = son ? `${son} ${k}` : k; if (son && olc(aday, punto) > en) satirlar.push(k); else satirlar[satirlar.length - 1] = aday; }
    if (satirlar.length <= 3 && satirlar.every((s) => olc(s, punto) <= en)) break;
  }
  return { satirlar: satirlar.slice(0, 3), punto };
}

// Kapağı yüklenmemiş sayı: düz renk, derginin adı, sayının adı. Gerçek kapak yüklenince kullanılmaz.
export function kapakYerTutucu({ harfler, isaret, baslik, tarih, renk, oran }) {
  const b = boy(oran);
  const r = renkBul(renk);
  const ic = EN - 140;
  const { satirlar, punto } = satirla(harfler, baslik, ic);
  const taban = tarih ? b - 168 : b - 92;
  const kr = 262; // kapsülün yarıçapı
  const kapsul =
    `<g transform="translate(610 ${Math.round(b * 0.545)}) rotate(-38)">` +
    `<path d="M0 ${-kr}h${-300}a${kr} ${kr} 0 0 0 0 ${kr * 2}h300z" fill="${r.ton}"/>` +
    `<path d="M14 ${-kr}h286a${kr} ${kr} 0 0 1 0 ${kr * 2}h-286z" fill="none" stroke="${r.ton}" stroke-width="14"/></g>`;
  return sar(
    oran,
    `<rect width="${EN}" height="${b}" fill="${r.zemin}"/>${kapsul}` +
      `<g fill="${r.yazi}">${kelimeIsareti(isaret, 70, 178, ic)}` +
      satirlar.map((s, i) => yaziYolu(harfler, s, 66, taban - (satirlar.length - 1 - i) * punto * 1.04, punto).yol).join('') +
      (tarih ? yaziYolu(harfler, tarih, 70, b - 88, 52).yol : '') +
      '</g>',
  );
}

export const svgAdresi = (svg) => 'data:image/svg+xml,' + encodeURIComponent(svg).replace(/%20/g, ' ').replace(/%3D/g, '=').replace(/%3A/g, ':').replace(/%2F/g, '/').replace(/%22/g, "'");
