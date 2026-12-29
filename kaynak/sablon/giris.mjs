import { kac, kafa, SIMGE } from './ortak.mjs';
import { renkBul } from '../ortak/renkler.mjs';
import { kelimeIsareti, yaziYolu } from '../ortak/yertutucu.mjs';
import { KATLAR } from '../ortak/veri.mjs';

export function isaretSvg(isaret, ad) {
  // Harflerin üst sınırı 1314, alt sınırı -39 birim; kutu buna göre kesilir.
  const en = 1000, o = en / isaret.genislik, ust = 1314 * o, alt = 40 * o;
  return `<svg class="isaret" viewBox="9.6 0 ${en - 11.8} ${(ust + alt).toFixed(1)}" role="img" aria-label="${kac(ad)}">${kelimeIsareti(isaret, 0, ust.toFixed(1), en)}</svg>`;
}

// Büyük başlığın sığması gereken en geniş satır, em cinsinden. Kısa adlar tek satırda kalır, uzunlar kelime aralarından bölünür;
// hiçbir ad kelimenin ortasından kırılmaz.
function baslikEni(harfler, ad) {
  const olc = (m) => yaziYolu(harfler, m, 0, 0, 1).genislik * 1.08;
  const tum = olc(ad);
  return Math.max(tum <= 5.4 ? tum : 0, ...ad.split(/\s+/).map(olc), Math.min(tum, 5)).toFixed(2);
}

function sayiOgesi(s, i, harfler) {
  const r = renkBul(s.renk);
  const [w, h] = s.oran;
  const k = s.sayfalar[0];
  const ilk = i === 0;
  const kaynaklar = k.k !== k.o ? ` srcset="${k.k} ${KATLAR.k}w, ${k.o} ${KATLAR.o}w" sizes="${ilk ? '(min-width: 1500px) 400px, (min-width: 1000px) 26vw, (min-width: 640px) 36vw, 58vw' : '(min-width: 1720px) 330px, (min-width: 1000px) 16vw, (min-width: 640px) 24vw, 36vw'}"` : '';
  return `<li class="sayi${ilk ? ' son' : ''}" style="--renk:${r.zemin};--yazi:${r.yazi};--koyu:${r.koyu};--oran:${w}/${h};--o:${(w / h).toFixed(4)}${ilk ? `;--h:${baslikEni(harfler, s.baslik)}` : ''}">
<a href="sayi/${s.kimlik}/">
<span class="kapak"><img src="${k.o}"${kaynaklar} width="${w * 4}" height="${h * 4}" alt="" ${ilk || i < 3 ? (ilk ? 'fetchpriority="high"' : '') : 'loading="lazy" decoding="async"'} style="view-transition-name:kapak-${s.kimlik}${k.k !== k.o && ilk ? `;background-image:url('${k.k}')` : ''}"></span>
<span class="kunye"><span class="yazi"><strong>${kac(s.baslik)}</strong>${s.konu ? `<span class="konu">${kac(s.konu)}</span>` : ''}${s.tarih ? `<span class="tarih">${kac(s.tarih)}</span>` : ''}</span>${ilk ? '<span class="oku">Son sayıyı oku</span>' : ''}</span>
</a>
</li>`;
}

export function girisSayfasi({ dergi, sayilar, isaret, harfler, css, adres }) {
  const baglar = [
    dergi.instagram && `<a href="https://www.instagram.com/${encodeURIComponent(dergi.instagram)}/" rel="noopener">${SIMGE.instagram}<span>${kac(dergi.instagram)}</span></a>`,
    dergi.eposta && `<a href="mailto:${kac(dergi.eposta)}">${SIMGE.posta}<span>${kac(dergi.eposta)}</span></a>`,
  ].filter(Boolean);
  const onYukle = `<script type="speculationrules">{"prefetch":[{"where":{"href_matches":"/*sayi/*"},"eagerness":"moderate"}]}</script>\n`;
  return `${kafa({ baslik: `${dergi.ad} | ${dergi.altBaslik}`, aciklama: dergi.aciklama, kok: '', css, kanonik: adres || '', gorsel: adres ? `${adres}varlik/paylasim.png` : '', ek: onYukle })}
<body>
<a class="atla" href="#sayilar">Sayılara geç</a>
<div class="prospektus">
<header>
<h1>${isaretSvg(isaret, dergi.ad)}</h1>
<p>${kac(dergi.altBaslik)}</p>
</header>
<main id="sayilar">
<h2 class="gizli">Sayılar</h2>
${sayilar.length ? `<ol class="sayilar">\n${sayilar.map((s, i) => sayiOgesi(s, i, harfler)).join('\n')}\n</ol>` : '<p class="bos">Henüz yayımlanmış sayı yok.</p>'}
</main>
${baglar.length ? `<footer>${baglar.join('')}</footer>` : ''}
</div>
</body>
</html>
`;
}

export function bulunamadi({ dergi, isaret, css, kok }) {
  return `${kafa({ baslik: `Sayfa bulunamadı | ${dergi.ad}`, aciklama: dergi.aciklama, kok, css, ek: '<meta name="robots" content="noindex">\n' })}
<body>
<div class="prospektus">
<header><h1>${isaretSvg(isaret, dergi.ad)}</h1><p>Aradığınız sayfa yok ya da taşınmış.</p></header>
<main class="kayip"><a class="oku" href="${kok}">Bütün sayıları gör</a></main>
</div>
</body>
</html>
`;
}
