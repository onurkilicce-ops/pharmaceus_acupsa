// İçerik dosyalarının kuralları. Oluşturma betiği ve yönetim paneli aynı kuralları kullanır.
import { RENKLER, VARSAYILAN_RENK } from './renkler.mjs';

export const VARSAYILAN_ORAN = [210, 297]; // A4 dikey
export const KATLAR = { k: 480, o: 1200, b: 2200 }; // küçük, orta, büyük: piksel genişliği
export const UZANTILAR = ['webp', 'jpg', 'jpeg', 'png', 'avif'];
export const KIMLIK = /^[a-z0-9][a-z0-9-]{0,59}$/;

const HARF = { ç: 'c', ğ: 'g', ı: 'i', i: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
export function kimlikUret(baslik, alinmis = []) {
  const kucuk = baslik.toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, (h) => HARF[h]);
  const sayi = /^(\d+)\s*\.?\s*sayi$/.exec(kucuk.trim());
  let ad = sayi ? sayi[1] : kucuk.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48).replace(/-+$/, '');
  if (!ad) ad = 'sayi';
  let aday = ad;
  for (let i = 2; alinmis.includes(aday); i++) aday = `${ad}-${i}`;
  return aday;
}

// github.io altında bir hesabın bütün siteleri aynı tarayıcı deposunu paylaşır; oraya kalıcı yazılan anahtarı öbür siteler de okuyabilir.
// Kendi alan adında böyle bir ortaklık yoktur.
export const ortakDepoluAdres = (sunucu) => /(^|\.)github\.io$/i.test(sunucu);

// Yapıştırılan Instagram adresinden ya da @ad biçiminden kullanıcı adını çıkarır; anlaşılmazsa null
export function instagramCoz(v) {
  const ad = String(v ?? '').trim().replace(/^(https?:\/\/)?(www\.|m\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '');
  return ad === '' || /^[\w.]{1,30}$/.test(ad) ? ad : null;
}

// Site adresini sadeleştirir: sorgu, parça ve sona eklenmiş yonetim/ ya da sayi/ bölümü atılır; geçersizse null
export function siteAdresiCoz(v) {
  const ham = String(v ?? '').trim();
  if (!ham) return '';
  if (/\s/.test(ham)) return null;
  let u;
  try { u = new URL(ham); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || !/\.[a-z]{2,}$|^localhost$|^127\./i.test(u.hostname)) return null;
  const yol = u.pathname.replace(/(index\.html)$/, '').replace(/\/(yonetim|sayi)(\/.*)?$/, '/').replace(/\/*$/, '/');
  return u.origin + yol;
}

const metin = (v) => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');

// "sayfalar" üç biçimde yazılabilir:
//   16                      -> 16 boş sayfa
//   [null, "ab12", "x.jpg"] -> null boş sayfa; "ab12" panelin ürettiği üç boylu görsel; "x.jpg" elle konmuş tek dosya
//   hiç yazılmazsa          -> klasördeki görseller ada göre sıralanır
export function sayfalariCoz(ham, dosyalar) {
  if (typeof ham === 'string' && /^\d+$/.test(ham.trim())) ham = Number(ham);
  if (typeof ham === 'number') return Array.from({ length: Math.max(0, Math.min(400, Math.floor(ham))) }, () => null);
  if (Array.isArray(ham)) return ham.map((s) => (typeof s === 'string' && s.trim() ? s.trim() : null));
  const elle = dosyalar.filter((d) => UZANTILAR.includes(d.split('.').pop().toLowerCase()) && !/-[kob]\.\w+$/.test(d));
  return elle.sort((a, b) => a.localeCompare(b, 'tr', { numeric: true }));
}

// Bir sayfa kaydını dosya adlarına çevirir: { k, o, b } ya da dosya yoksa null
export function sayfaDosyalari(kayit, dosyalar) {
  if (!kayit) return null;
  if (dosyalar.includes(kayit)) return { k: kayit, o: kayit, b: kayit };
  const bul = (kat) => UZANTILAR.map((u) => `${kayit}-${kat}.${u}`).find((d) => dosyalar.includes(d));
  const o = bul('o') || bul('b') || bul('k');
  if (!o) return null;
  return { k: bul('k') || o, o, b: bul('b') || o };
}

export function bilgiCoz(ham, kimlik, dosyalar) {
  const oran = Array.isArray(ham.oran) && ham.oran.length === 2 && ham.oran.every((s) => Number(s) > 0) ? ham.oran.map(Number) : VARSAYILAN_ORAN;
  return {
    kimlik,
    baslik: metin(ham.baslik) || kimlik,
    tarih: metin(ham.tarih),
    konu: metin(ham.konu),
    aciklama: metin(ham.aciklama),
    renk: RENKLER[ham.renk] ? ham.renk : VARSAYILAN_RENK,
    durum: ham.durum === 'taslak' ? 'taslak' : 'yayinda',
    oran,
    sayfalar: sayfalariCoz(ham.sayfalar, dosyalar),
  };
}

// Sıra dergi.json içindeki "sira" listesinden gelir. Listede olmayan klasörler, en yenisi üstte olacak biçimde başa eklenir.
export function sirala(kimlikler, sira) {
  const liste = Array.isArray(sira) ? sira.map(String).filter((k, i, d) => kimlikler.includes(k) && d.indexOf(k) === i) : [];
  const kalan = kimlikler.filter((k) => !liste.includes(k)).sort((a, b) => b.localeCompare(a, 'tr', { numeric: true }));
  return [...kalan, ...liste];
}
