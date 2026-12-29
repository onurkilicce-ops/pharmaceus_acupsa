// Bir sayı kaydedilirken hangi dosyanın yazılacağını, silineceğini ya da kurtarılacağını hesaplar.
// Ekrandan ve GitHub'dan bağımsızdır; araclar/test.mjs bu dosyayı sınar.
import { sayfaDosyalari } from './veri.mjs';

const PANEL_ADI = /^[0-9a-f]{12}-[kob]\.\w+$/; // panelin kendi ürettiği dosya adları

// sayfalar: { kayit } (önceden kayıtlı), { yeni: { ad, uzanti, boylar } } (bu oturumda eklenen) ya da {} (boş)
// eskiDosyalar: düzenleme açıldığında klasörde olanlar; simdikiDosyalar: kayıt anında olanlar
// paylasim: 'koru' | 'yaz' | 'yok'
export function kayitPlani({ eskiBilgi = {}, eskiDosyalar = [], simdikiDosyalar = [], sayfalar, alanlar, paylasim = 'koru' }) {
  const gerekli = new Set(paylasim === 'yok' ? [] : ['paylasim.jpg']);
  const ekle = new Map(), kurtar = new Set();
  const adlar = sayfalar.map((p) => {
    if (p.kayit) {
      for (const d of Object.values(sayfaDosyalari(p.kayit, eskiDosyalar) || {})) {
        gerekli.add(d);
        if (!simdikiDosyalar.includes(d)) kurtar.add(d);
      }
      return p.kayit; // dosyası bulunamayan ad da korunur; elle düzeltilebilsin
    }
    if (!p.yeni) return null;
    for (const [kat, veri] of Object.entries(p.yeni.boylar)) {
      const d = `${p.yeni.ad}-${kat}.${p.yeni.uzanti}`;
      gerekli.add(d);
      if (!simdikiDosyalar.includes(d)) ekle.set(d, veri);
    }
    return p.yeni.ad;
  });
  // Yalnız bu sayının daha önce kullandığı ya da panelin ürettiği dosyalar silinir. Elle konmuş, hiç kullanılmamış dosyalara dokunulmaz.
  const oncekiler = new Set((Array.isArray(eskiBilgi.sayfalar) ? eskiBilgi.sayfalar : []).flatMap((k) => Object.values(sayfaDosyalari(k, eskiDosyalar) || {})));
  if (paylasim === 'yok') oncekiler.add('paylasim.jpg');
  const sil = simdikiDosyalar.filter((d) => !gerekli.has(d) && (oncekiler.has(d) || PANEL_ADI.test(d)));
  return { bilgi: { ...eskiBilgi, ...alanlar, sayfalar: adlar }, ekle: [...ekle].map(([dosya, veri]) => ({ dosya, veri })), sil, kurtar: [...kurtar].filter((d) => !ekle.has(d)) };
}

const duz = (v) => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
export const ayni = (a, b) => duz(a) === duz(b);
