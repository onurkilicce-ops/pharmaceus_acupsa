// Sayfa çevirme seslerini sıfırdan üretir (kayıt değil, hesapla üretilmiş kâğıt hışırtısı).
// Telif sorunu olmasın diye hazır ses dosyası kullanılmadı.
// Kullanım: node araclar/ses-uret.mjs   (mp3 için bilgisayarda ffmpeg gerekir)
// Sitenin çalışması için bu betiğe gerek yoktur; yalnız sesleri yeniden üretmek isteyen çalıştırır.
import { writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const HZ = 44100;
const klasor = join(dirname(fileURLToPath(import.meta.url)), '..', 'kaynak', 'varlik', 'ses');

function rastgele(tohum) {
  let a = tohum >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Merkez frekansı zamanla değişen bant geçiren süzgeç (durum değişkenli süzgeç)
function bant(girdi, frekans, q) {
  const cikti = new Float32Array(girdi.length);
  let alcak = 0, orta = 0;
  for (let i = 0; i < girdi.length; i++) {
    const g = Math.tan((Math.PI * Math.min(frekans(i / HZ), HZ * 0.45)) / HZ);
    const k = 1 / q;
    const a = 1 / (1 + g * (g + k));
    const v1 = a * (orta + g * (girdi[i] - alcak));
    const v2 = alcak + g * v1;
    orta = 2 * v1 - orta;
    alcak = 2 * v2 - alcak;
    cikti[i] = v1 * k;
  }
  return cikti;
}

const tepe = (t, bas, zirve, son, ic = 1.6, dis = 1.8) => {
  if (t <= bas || t >= son) return 0;
  return t < zirve ? ((t - bas) / (zirve - bas)) ** ic : ((son - t) / (son - zirve)) ** dis;
};

function sayfaSesi({ tohum, sure, inis, tiz, canlilik }) {
  const r = rastgele(tohum);
  const n = Math.round(sure * HZ);
  const beyaz = () => Float32Array.from({ length: n }, () => r() * 2 - 1);

  // 1) Süzülme: kâğıdın havayı yararak geçişi; önce açılıp sonra kapanan hışırtı
  const govde = bant(beyaz(), (t) => 700 + tiz * tepe(t, -0.05, inis * 0.5, inis * 1.25, 1, 1), 0.8);
  const ust = bant(beyaz(), (t) => 4200 + 2600 * tepe(t, 0, inis * 0.42, inis, 1, 1), 0.7);

  // Kâğıdın dalgalanması: düzensiz, yavaş genlik oynaması
  const dalga = new Float32Array(n);
  let hedef = 1, deger = 1;
  for (let i = 0; i < n; i++) {
    if (i % 520 === 0) hedef = 0.45 + r() * 1.1;
    deger += (hedef - deger) * 0.0035;
    dalga[i] = deger;
  }

  // 2) Çıtırtı: liflerin kırılması; çok kısa, tiz tanecikler
  const cit = new Float32Array(n);
  const adet = Math.round(46 * canlilik);
  for (let j = 0; j < adet; j++) {
    const t0 = 0.012 + (r() + r()) * 0.5 * (inis * 0.98);
    const uz = 0.0008 + r() * 0.0032;
    const guc = (0.12 + r() ** 3) * 0.9;
    const bas = Math.floor(t0 * HZ);
    for (let i = 0; i < uz * HZ * 5 && bas + i < n; i++) cit[bas + i] += (r() * 2 - 1) * guc * Math.exp(-i / (uz * HZ));
  }
  const citSuz = bant(cit, () => 5200, 0.6);

  // 3) İniş: sayfanın öbür yığına yumuşak oturuşu
  const tok = bant(beyaz(), () => 210, 0.9);
  const puf = bant(beyaz(), () => 1300, 0.6);

  const cikti = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / HZ;
    const suz = tepe(t, 0, inis * 0.45, inis * 1.12, 1.25, 1.5);
    const tut = tepe(t, 0, 0.012, 0.075, 1, 1.4);
    const in1 = t < inis ? 0 : Math.exp(-(t - inis) / 0.022) * Math.min(1, (t - inis) / 0.004);
    const in2 = t < inis - 0.03 ? 0 : Math.exp(-Math.abs(t - inis) / 0.034);
    cikti[i] =
      govde[i] * dalga[i] * suz * 0.95 +
      ust[i] * dalga[i] * suz * 0.5 +
      ust[i] * tut * 0.35 +
      citSuz[i] * 1.15 * (0.35 + suz) +
      tok[i] * in1 * 2.1 +
      puf[i] * in2 * 0.42;
  }
  // Uçlarda tıkırtı olmasın, tepe değeri -4 dB olsun
  let buyuk = 0;
  for (let i = 0; i < n; i++) {
    cikti[i] *= Math.min(1, i / 60, (n - i) / 900);
    buyuk = Math.max(buyuk, Math.abs(cikti[i]));
  }
  for (let i = 0; i < n; i++) cikti[i] *= 0.63 / buyuk;
  return cikti;
}

function wav(ornekler) {
  const b = Buffer.alloc(44 + ornekler.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + ornekler.length * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(HZ, 24); b.writeUInt32LE(HZ * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(ornekler.length * 2, 40);
  ornekler.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  return b;
}

const cesitler = [
  { tohum: 11, sure: 0.74, inis: 0.56, tiz: 2300, canlilik: 1 },
  { tohum: 47, sure: 0.72, inis: 0.53, tiz: 2700, canlilik: 0.7 },
  { tohum: 83, sure: 0.78, inis: 0.59, tiz: 2000, canlilik: 1.25 },
];
cesitler.forEach((c, i) => {
  const gecici = join(klasor, `sayfa-${i + 1}.wav`);
  const hedef = join(klasor, `sayfa-${i + 1}.mp3`);
  writeFileSync(gecici, wav(sayfaSesi(c)));
  const s = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', gecici, '-ac', '1', '-b:a', '80k', hedef], { stdio: 'inherit' });
  if (s.status === 0) { rmSync(gecici); console.log('yazıldı', hedef); }
  else console.log('ffmpeg yok; wav bırakıldı:', gecici);
});
