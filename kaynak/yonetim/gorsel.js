// Yüklenen görselleri ve PDF sayfalarını sitenin kullandığı üç boya küçültür.
import { KATLAR } from '../ortak/veri.mjs';
import { BilinenHata } from '../ortak/hata.mjs';

const tuvaldenBlob = (c, tur, nitelik) => new Promise((t) => c.toBlob(t, tur, nitelik));
const NITELIK = { k: 0.66, o: 0.78, b: 0.7 };

let webpVar = null;
async function sikistir(c, kat) {
  if (webpVar !== false) {
    const b = await tuvaldenBlob(c, 'image/webp', NITELIK[kat]);
    if (b && b.type === 'image/webp') { webpVar = true; return b; }
    webpVar = false; // Safari WebP yazamaz; JPEG'e düşülür
  }
  return tuvaldenBlob(c, 'image/jpeg', NITELIK[kat] + 0.04);
}

// kaynak: canvas, ImageBitmap ya da img. Sayfa oranına sığdırılır, boşluk beyaz kalır.
export async function isle(kaynak, oran) {
  const kw = kaynak.naturalWidth || kaynak.width, kh = kaynak.naturalHeight || kaynak.height;
  const o = oran[1] / oran[0];
  const anaEn = Math.min(KATLAR.b, Math.round(Math.max(kw, kh / o)));
  const boylar = {};
  let onceki = kaynak, ow = kw, oh = kh;
  for (const kat of ['b', 'o', 'k']) {
    const en = Math.min(KATLAR[kat], anaEn);
    if (kat === 'b' && anaEn < KATLAR.o * 1.15) continue; // kaynak küçükse büyük boy bir şey kazandırmaz
    const c = document.createElement('canvas');
    c.width = en; c.height = Math.round(en * o);
    const x = c.getContext('2d', { alpha: false });
    x.fillStyle = '#ffffff';
    x.fillRect(0, 0, c.width, c.height);
    x.imageSmoothingQuality = 'high';
    const q = Math.min(c.width / ow, c.height / oh);
    // Oran farkı binde birkaçsa kenarda ince beyaz çizgi kalmasın diye tam doldur
    const tam = Math.abs(ow / oh / (c.width / c.height) - 1) < 0.012;
    const w = tam ? c.width : ow * q, h = tam ? c.height : oh * q;
    x.drawImage(onceki, (c.width - w) / 2, (c.height - h) / 2, w, h);
    boylar[kat] = await sikistir(c, kat);
    onceki = c; ow = c.width; oh = c.height;
  }
  const ozet = await crypto.subtle.digest('SHA-256', await (boylar.b || boylar.o).arrayBuffer());
  const ad = [...new Uint8Array(ozet)].slice(0, 6).map((b) => b.toString(16).padStart(2, '0')).join('');
  return { ad, uzanti: boylar.o.type === 'image/webp' ? 'webp' : 'jpg', boylar };
}

export async function gorselAc(dosya) {
  const adres = URL.createObjectURL(dosya);
  try {
    const g = new Image();
    g.src = adres;
    await g.decode();
    if (!g.naturalWidth) throw new Error('boş görsel');
    return g;
  } catch {
    throw new BilinenHata(`"${dosya.name}" açılamadı. JPG, PNG ya da WebP biçiminde bir görsel seçin.`);
  } finally { setTimeout(() => URL.revokeObjectURL(adres), 60000); }
}

let pdfjs = null;
export async function pdfAc(dosya) {
  if (!pdfjs) {
    try { pdfjs = await import('./pdf/pdf.min.mjs'); } catch { throw new BilinenHata('PDF açmak için gereken dosyalar indirilemedi. İnternet bağlantınızı denetleyin, kaydedilmemiş bir şey yoksa sayfayı yenileyip yeniden deneyin.', 'ag'); }
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('./pdf/pdf.worker.min.mjs', import.meta.url).href;
  }
  const kok = new URL('./pdf/', import.meta.url).href;
  let belge;
  try {
    belge = await pdfjs.getDocument({ data: await dosya.arrayBuffer(), wasmUrl: `${kok}wasm/`, standardFontDataUrl: `${kok}yazitipi/`, iccUrl: `${kok}icc/`, isEvalSupported: false }).promise;
  } catch (h) {
    if (h?.name === 'PasswordException') throw new BilinenHata('Bu PDF parola korumalı. Parolasız kaydedip yeniden seçin.');
    throw new BilinenHata(`"${dosya.name}" açılamadı. Dosya bozuk olabilir ya da PDF değil.`);
  }
  const boyutlar = [];
  for (let i = 1; i <= belge.numPages; i++) {
    const g = (await belge.getPage(i)).getViewport({ scale: 1 });
    boyutlar.push([g.width, g.height]);
  }
  // Tasarım programları bazen iki sayfayı yan yana tek sayfa olarak dışa aktarır
  const yatay = boyutlar.filter(([w, h]) => w > h * 1.15).length;
  return {
    sayi: belge.numPages,
    boyutlar,
    ciftSayfali: yatay > 0 && yatay >= belge.numPages - 2,
    async ciz(no, bol) {
      const s = await belge.getPage(no);
      const ham = s.getViewport({ scale: 1 });
      const ikili = bol && ham.width > ham.height * 1.15;
      const g = s.getViewport({ scale: (KATLAR.b * (ikili ? 2 : 1)) / ham.width });
      const c = document.createElement('canvas');
      c.width = Math.round(g.width); c.height = Math.round(g.height);
      await s.render({ canvas: c, canvasContext: c.getContext('2d', { alpha: false }), viewport: g, background: '#ffffff' }).promise;
      s.cleanup();
      if (!ikili) return [c];
      const yarim = Math.round(c.width / 2);
      return [0, 1].map((i) => {
        const y = document.createElement('canvas');
        y.width = yarim; y.height = c.height;
        y.getContext('2d', { alpha: false }).drawImage(c, i * yarim, 0, yarim, c.height, 0, 0, yarim, c.height);
        return y;
      });
    },
    kapat() { belge.loadingTask?.destroy?.(); },
  };
}

// WhatsApp ve Instagram'da bağlantı paylaşılınca görünen yatay görsel
export async function paylasimGorseli(kapakAdresi, zemin) {
  const g = new Image();
  g.crossOrigin = 'anonymous';
  g.src = kapakAdresi;
  await g.decode();
  const c = document.createElement('canvas');
  c.width = 1200; c.height = 630;
  const x = c.getContext('2d', { alpha: false });
  x.fillStyle = zemin;
  x.fillRect(0, 0, 1200, 630);
  const h = 550, w = (h * g.naturalWidth) / g.naturalHeight;
  x.imageSmoothingQuality = 'high';
  x.shadowColor = 'rgba(26,15,56,.45)'; x.shadowBlur = 36; x.shadowOffsetY = 14;
  x.drawImage(g, (1200 - w) / 2, 40, w, h);
  return tuvaldenBlob(c, 'image/jpeg', 0.84);
}
