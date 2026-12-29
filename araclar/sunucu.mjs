// Bilgisayarda deneme sunucusu. Siteyi ve yönetim panelini açar; panelde yapılan değişiklikler icerik/ klasörüne yazılır.
// Kullanım: node araclar/sunucu.mjs [kapı]
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdirSync, writeFileSync, rmSync, readdirSync, rmdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, dirname, resolve, sep } from 'node:path';
import { spawn } from 'node:child_process';
import { siteyiUret, icerikOku, KOK, IcerikHatasi } from './olustur.mjs';

const ilkKapi = Number(process.argv.find((a) => /^\d+$/.test(a))) || 4173;
const sessiz = process.argv.includes('--acma');
const TUR = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8',
  json: 'application/json; charset=utf-8', svg: 'image/svg+xml', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', avif: 'image/avif',
  woff2: 'font/woff2', mp3: 'audio/mpeg', txt: 'text/plain; charset=utf-8', wasm: 'application/wasm', bcmap: 'application/octet-stream', pfb: 'application/octet-stream', ttf: 'font/ttf', icc: 'application/octet-stream',
};
const YAZILABILIR = /^icerik\/(dergi\.json|sayilar\/[a-z0-9][a-z0-9-]{0,59}\/(bilgi\.json|sayfalar\/[^\/\\:*?\x22<>|\x00-\x1f.][^\/\\:*?\x22<>|\x00-\x1f]{0,160}))$/;
const ENBUYUK = 80 * 1024 * 1024;

// Site, içerik değişmedikçe yeniden üretilmez.
let onbellek = null;
function damga() {
  let t = '';
  const gez = (y) => { for (const d of readdirSync(y, { withFileTypes: true })) { const p = join(y, d.name); if (d.isDirectory()) gez(p); else { const s = statSync(p); t += `${p}:${s.mtimeMs}:${s.size};`; } } };
  gez(join(KOK, 'icerik')); gez(join(KOK, 'kaynak'));
  return t;
}
let sonDamga = '', sonBakis = 0;
function site() {
  if (onbellek && Date.now() - sonBakis < 400) return onbellek;
  const d = damga();
  if (!onbellek || d !== sonDamga) { onbellek = siteyiUret({ surum: 'yerel' }); sonDamga = d; onbellek.uyarilar.forEach((u) => console.log('UYARI  ' + u)); }
  sonBakis = Date.now();
  return onbellek;
}

const govdeOku = (istek) => new Promise((tamam, hata) => {
  const parcalar = []; let boy = 0;
  istek.on('data', (p) => { boy += p.length; if (boy > ENBUYUK) { hata(new Error('istek çok büyük')); istek.destroy(); } else parcalar.push(p); });
  istek.on('end', () => tamam(Buffer.concat(parcalar)));
  istek.on('error', hata);
});

function yanit(istek, y, kod, tur, veri, ek = {}) {
  let b = Buffer.isBuffer(veri) ? veri : Buffer.from(veri);
  const basliklar = { 'Content-Type': tur, 'Cache-Control': 'no-cache', ...ek };
  if (/text|json|svg|javascript/.test(tur) && b.length > 600 && /gzip/.test(istek.headers['accept-encoding'] || '')) { b = gzipSync(b); basliklar['Content-Encoding'] = 'gzip'; }
  basliklar['Content-Length'] = b.length;
  y.writeHead(kod, basliklar);
  y.end(istek.method === 'HEAD' ? undefined : b);
}
const json = (istek, y, kod, v) => yanit(istek, y, kod, TUR.json, JSON.stringify(v), { 'Cache-Control': 'no-store' });

function yerelMi(istek) {
  // Yalnız bu bilgisayardan ve yalnız bu sunucunun kendi sayfasından gelen istekler dosyalara dokunabilir.
  const kapi = sunucu.address().port;
  const izinli = [`localhost:${kapi}`, `127.0.0.1:${kapi}`];
  if (!izinli.includes(istek.headers.host)) return false;
  const kaynak = istek.headers.origin;
  return !kaynak || izinli.some((h) => kaynak === `http://${h}`);
}

async function yerelApi(istek, y, yol, adres) {
  if (!yerelMi(istek)) return json(istek, y, 403, { hata: 'Bu istek reddedildi.' });
  if (yol === '/__yerel/durum') return json(istek, y, 200, { yerel: true });
  if (yol === '/__yerel/icerik') {
    const dergi = JSON.parse(readFileSync(join(KOK, 'icerik', 'dergi.json'), 'utf8').replace(/^\uFEFF/, ''));
    const { sayilar } = icerikOku();
    return json(istek, y, 200, { dergi, sayilar: sayilar.map((s) => ({ kimlik: s.kimlik, dosyalar: s.dosyalar, bilgi: JSON.parse(readFileSync(join(KOK, 'icerik', 'sayilar', s.kimlik, 'bilgi.json'), 'utf8').replace(/^\uFEFF/, '')) })) });
  }
  if (yol === '/__yerel/dosya') {
    const d = adres.searchParams.get('yol') || '';
    const tam = resolve(KOK, d);
    if (!tam.startsWith(join(KOK, 'icerik') + sep) || !existsSync(tam) || !statSync(tam).isFile()) return json(istek, y, 404, { hata: 'Dosya yok.' });
    return yanit(istek, y, 200, TUR[tam.split('.').pop().toLowerCase()] || 'application/octet-stream', readFileSync(tam));
  }
  if (yol === '/__yerel/kaydet' && istek.method === 'POST') {
    if (!/^application\/json/.test(istek.headers['content-type'] || '')) return json(istek, y, 415, { hata: 'Beklenmeyen istek türü.' });
    const { ekle = [], sil = [] } = JSON.parse(await govdeOku(istek));
    for (const yy of [...ekle.map((e) => e.yol), ...sil]) if (!YAZILABILIR.test(yy) || yy.includes('..')) return json(istek, y, 400, { hata: `Bu yola yazılamaz: ${yy}` });
    for (const e of ekle) { const tam = join(KOK, e.yol); mkdirSync(dirname(tam), { recursive: true }); writeFileSync(tam, Buffer.from(e.veri, 'base64')); }
    for (const s of sil) {
      const tam = join(KOK, s);
      rmSync(tam, { force: true });
      for (let k = dirname(tam); k.startsWith(join(KOK, 'icerik', 'sayilar') + sep) && existsSync(k) && !readdirSync(k).length; k = dirname(k)) rmdirSync(k);
    }
    onbellek = null;
    return json(istek, y, 200, { tamam: true });
  }
  return json(istek, y, 404, { hata: 'Bilinmeyen istek.' });
}

const sunucu = createServer(async (istek, y) => {
  try {
    const adres = new URL(istek.url, 'http://localhost');
    let yol = decodeURIComponent(adres.pathname);
    if (yol.startsWith('/__yerel/')) return await yerelApi(istek, y, yol, adres);
    if (istek.method !== 'GET' && istek.method !== 'HEAD') return yanit(istek, y, 405, TUR.txt, 'Desteklenmiyor');
    const { cikti } = site();
    let anahtar = yol.slice(1);
    if (anahtar === '' || anahtar.endsWith('/')) anahtar += 'index.html';
    else if (!cikti.has(anahtar) && cikti.has(anahtar + '/index.html')) { y.writeHead(301, { Location: adres.pathname + '/' + adres.search }); return y.end(); }
    const d = cikti.get(anahtar);
    if (!d) return yanit(istek, y, 404, TUR.html, cikti.get('404.html').veri);
    const tur = TUR[anahtar.split('.').pop().toLowerCase()] || 'application/octet-stream';
    const kalici = /^(varlik|sayfa)\//.test(anahtar) ? { 'Cache-Control': 'public, max-age=600' } : {};
    yanit(istek, y, 200, tur, d.kaynak ? readFileSync(d.kaynak) : d.veri, kalici);
  } catch (h) {
    const ileti = h instanceof IcerikHatasi ? h.message : `Beklenmeyen hata: ${h.message}`;
    if (!(h instanceof IcerikHatasi)) console.error(h);
    if (istek.url.startsWith('/__yerel/')) return json(istek, y, 500, { hata: ileti });
    yanit(istek, y, 500, TUR.html, `<!doctype html><html lang="tr"><meta charset="utf-8"><title>İçerik hatası</title><body style="font:18px/1.6 system-ui;max-width:640px;margin:12vh auto;padding:0 20px"><h1>Site oluşturulamadı</h1><p>${ileti.replace(/[<&]/g, (c) => ({ '<': '&lt;', '&': '&amp;' })[c])}</p>`);
  }
});

let deneme = 0;
sunucu.on('error', (h) => {
  if (h.code === 'EADDRINUSE' && deneme < 20) { deneme++; sunucu.listen(ilkKapi + deneme, '127.0.0.1'); } else throw h;
});
sunucu.listen(ilkKapi, '127.0.0.1', () => {
  const a = `http://127.0.0.1:${sunucu.address().port}/`; // "localhost" adı Windows'ta her bağlantıya 0,2 sn ekliyor
  console.log(`\n  Site:            ${a}\n  Yönetim paneli:  ${a}yonetim/\n\n  Kapatmak için bu pencereyi kapatın ya da Ctrl+C'ye basın.\n`);
  if (!sessiz) {
    const [k, ...p] = process.platform === 'win32' ? ['cmd', '/c', 'start', '', a] : process.platform === 'darwin' ? ['open', a] : ['xdg-open', a];
    spawn(k, p, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
  }
});
