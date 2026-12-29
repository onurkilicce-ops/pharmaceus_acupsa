import { kac, kafa, jsonGom, SIMGE } from './ortak.mjs';
import { renkBul } from '../ortak/renkler.mjs';

// Okuma ekranının gövdesi. Yönetim panelindeki önizleme de aynı gövdeyi kullanır.
export function okuyucuGovde({ baslik, geri, kapak, kapakKucuk, kimlik, oran, geriYazi = 'Sayılar' }) {
  return `<header class="ust">
<a class="geri" href="${geri}">${SIMGE.geri}<span>${geriYazi}</span></a>
<h1 id="baslik">${kac(baslik)}</h1>
<div class="grup">
<button type="button" id="ses" aria-pressed="true" aria-label="Sayfa sesi" title="Sayfa sesi">${SIMGE.sesAcik}${SIMGE.sesKapali}</button>
<button type="button" id="tam" aria-label="Tam ekran" title="Tam ekran" hidden>${SIMGE.tamEkran}</button>
</div>
</header>
<main id="masa" class="masa">
<div id="kitap" class="kitap" role="group" aria-roledescription="dergi" aria-label="${kac(baslik)}">
<div class="yigin sol" aria-hidden="true"></div><div class="yigin sag" aria-hidden="true"></div>
<div class="yuz sol"></div>
<div class="yuz sag">${kapak ? `<img class="sayfa" data-no="1" src="${kapak}" alt="Kapak" width="${oran[0] * 4}" height="${oran[1] * 4}" fetchpriority="high" decoding="sync" style="view-transition-name:kapak-${kimlik}${kapakKucuk && kapakKucuk !== kapak ? `;background-image:url('${kapakKucuk}')` : ''}">` : ''}</div>
<div class="golge sol" aria-hidden="true"></div><div class="golge sag" aria-hidden="true"></div>
</div>
<canvas id="kivrim" aria-hidden="true"></canvas>
<button type="button" class="yan sol" id="onceki" aria-label="Önceki sayfa" title="Önceki sayfa">${SIMGE.geri}</button>
<button type="button" class="yan sag" id="sonraki" aria-label="Sonraki sayfa" title="Sonraki sayfa">${SIMGE.ileri}</button>
<p id="ipucu" class="ipucu" hidden></p>
</main>
<footer class="alt">
<output id="sayac" class="sayac" aria-live="polite"></output>
<div class="cubuk"><input id="konum" type="range" min="0" max="1" value="0" step="1" aria-label="Sayfaya git"><div id="onizleme" class="onizleme" aria-hidden="true" hidden></div></div>
<button type="button" id="zum" aria-pressed="false" aria-label="Yakınlaştır" title="Yakınlaştır">${SIMGE.buyut}${SIMGE.kucult}</button>
</footer>`;
}

export function okumaSayfasi({ dergi, sayi, css, betik, adres }) {
  const r = renkBul(sayi.renk);
  const kok = '../../';
  const veri = {
    baslik: sayi.baslik,
    kimlik: sayi.kimlik,
    oran: sayi.oran,
    sesler: [1, 2, 3].map((n) => `${kok}varlik/ses/sayfa-${n}.mp3`),
    sayfalar: sayi.sayfalar.map((s) => (s.k === s.o && s.o === s.b ? [kok + s.o] : [kok + s.k, kok + s.o, kok + s.b])),
  };
  const baslik = [dergi.ad, sayi.baslik].join(' ');
  const aciklama = sayi.aciklama || [sayi.baslik, sayi.konu, sayi.tarih].filter(Boolean).join(', ') + `. ${dergi.ad}, ${dergi.altBaslik}.`;
  const [w, h] = sayi.oran;
  return `${kafa({
    baslik, aciklama, kok, css, renk: r.masa,
    kanonik: adres ? `${adres}sayi/${sayi.kimlik}/` : '',
    gorsel: adres ? adres + (sayi.paylasim || 'varlik/paylasim.png') : '',
    ek: `<link rel="preload" href="${kok}${betik}" as="script">\n`,
  })}
<body style="--renk:${r.zemin};--yazi:${r.yazi};--koyu:${r.koyu};--masa:${r.masa};--oran:${(w / h).toFixed(5)}">
${okuyucuGovde({ baslik: sayi.baslik, geri: kok, kapak: kok + sayi.sayfalar[0].o, kapakKucuk: kok + sayi.sayfalar[0].k, kimlik: sayi.kimlik, oran: sayi.oran })}
<noscript><style>html,body{height:auto}body{position:static;overflow:visible;-webkit-user-select:auto;user-select:auto}.ust{position:static}.alt,.yan,.grup,.masa{display:none}.duz{display:grid;gap:12px;padding:12px;max-width:760px;margin:auto}.duz img{width:100%;height:auto}</style><div class="duz">${sayi.sayfalar.map((s, i) => `<img src="${kok + s.o}" width="${w * 4}" height="${h * 4}" alt="Sayfa ${i + 1}" loading="lazy">`).join('')}</div></noscript>
<script type="application/json" id="veri">${jsonGom(veri)}</script>
<script src="${kok}${betik}" defer></script>
</body>
</html>
`;
}
