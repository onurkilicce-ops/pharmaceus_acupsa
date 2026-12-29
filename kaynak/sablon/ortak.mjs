export const kac = (m) => String(m).replace(/[&<>"']/g, (h) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[h]);

// <script> içine güvenle gömülebilen JSON
export const jsonGom = (v) => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

export const SIMGE = {
  instagram: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="16.8" cy="7.2" r=".6" fill="currentColor"/></svg>',
  posta: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="m4 7.5 8 6 8-6"/></svg>',
  geri: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg>',
  ileri: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 5.5 16 12l-6.5 6.5"/></svg>',
  sesAcik: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="M15.5 9.2a4 4 0 0 1 0 5.6M18 6.8a7.4 7.4 0 0 1 0 10.4"/></svg>',
  sesKapali: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/><path d="m16 9.5 5 5m0-5-5 5"/></svg>',
  buyut: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5M10.5 8v5M8 10.5h5"/></svg>',
  kucult: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5M8 10.5h5"/></svg>',
  tamEkran: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15"/></svg>',
};

export function kafa({ baslik, aciklama, kok, css, renk = '#eceef4', kanonik, gorsel, ek = '' }) {
  const g = gorsel
    ? `<meta property="og:image" content="${kac(gorsel)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">`
    : '';
  return `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${kac(baslik)}</title>
<meta name="description" content="${kac(aciklama)}">
<meta name="theme-color" content="${renk}">
<meta property="og:type" content="website"><meta property="og:locale" content="tr_TR">
<meta property="og:title" content="${kac(baslik)}"><meta property="og:description" content="${kac(aciklama)}">
${kanonik ? `<link rel="canonical" href="${kac(kanonik)}"><meta property="og:url" content="${kac(kanonik)}">` : ''}${g}
<link rel="icon" href="${kok}varlik/simge.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${kok}varlik/simge-180.png">
<link rel="preload" href="${kok}varlik/yazitipi/anek-latin.woff2" as="font" type="font/woff2" crossorigin>
${ek}<style>${css}</style>
</head>`;
}
