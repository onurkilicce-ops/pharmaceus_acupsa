// KILAVUZ.md dosyasını, panelden açılabilen bir sayfaya çevirir. Yalnız kılavuzda kullanılan biçimleri tanır:
// başlık, paragraf, kalın, kod, bağlantı, madde, numaralı liste, tablo.
import { kac } from '../kaynak/sablon/ortak.mjs';

const satirIci = (m) => kac(m)
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>')
  .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

export function kilavuzHtml(md) {
  const satirlar = md.replace(/\r/g, '').split('\n'), cikti = [];
  let i = 0;
  while (i < satirlar.length) {
    const s = satirlar[i];
    const baslik = /^(#{1,3}) (.+)/.exec(s);
    if (baslik) { cikti.push(`<h${baslik[1].length}>${satirIci(baslik[2])}</h${baslik[1].length}>`); i++; continue; }
    if (/^\|/.test(s)) {
      const tablo = [];
      while (/^\|/.test(satirlar[i] || '')) tablo.push(satirlar[i++].replace(/^\||\|\s*$/g, '').split('|').map((h) => satirIci(h.trim())));
      const [ust, , ...alt] = tablo;
      cikti.push(`<table><thead><tr>${ust.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${alt.map((r) => `<tr>${r.map((h) => `<td>${h}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
      continue;
    }
    const madde = /^(-|\d+\.) /.exec(s);
    if (madde) {
      const tur = madde[1] === '-' ? 'ul' : 'ol', ogeler = [];
      while (/^(-|\d+\.) /.test(satirlar[i] || '')) ogeler.push(`<li>${satirIci(satirlar[i++].replace(/^(-|\d+\.) /, ''))}</li>`);
      cikti.push(`<${tur}>${ogeler.join('')}</${tur}>`);
      continue;
    }
    if (!s.trim()) { i++; continue; }
    const p = [];
    while (satirlar[i]?.trim() && !/^(#|\||- |\d+\. )/.test(satirlar[i])) p.push(satirlar[i++]);
    cikti.push(`<p>${satirIci(p.join(' '))}</p>`);
  }
  return cikti.join('\n');
}
