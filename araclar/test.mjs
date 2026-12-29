// Ek paket gerektirmeyen kontroller: node --test araclar/test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, cpSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { kimlikUret, sayfalariCoz, sayfaDosyalari, sirala, instagramCoz, siteAdresiCoz, ortakDepoluAdres } from '../kaynak/ortak/veri.mjs';
import { kayitPlani, ayni } from '../kaynak/ortak/kayit.mjs';
import { siteyiUret, KOK, IcerikHatasi } from './olustur.mjs';
import { parcala, githubDepo } from '../kaynak/yonetim/depo.js';
import { kilavuzHtml } from './kilavuz.mjs';

const govde = (cikti, yol) => String(cikti.get(yol)?.veri ?? '');

function deneme(is) {
  const kok = mkdtempSync(join(tmpdir(), 'pharmaceus-'));
  try {
    cpSync(join(KOK, 'kaynak'), join(kok, 'kaynak'), { recursive: true, filter: (y) => !/[\\/]pdf([\\/]|$)/.test(y) });
    mkdirSync(join(kok, 'icerik', 'sayilar'), { recursive: true });
    writeFileSync(join(kok, 'icerik', 'dergi.json'), JSON.stringify({ ad: 'Pharmaceus', altBaslik: 'Deneme', sira: [] }));
    const sayi = (k, bilgi, dosyalar = []) => {
      mkdirSync(join(kok, 'icerik', 'sayilar', k, 'sayfalar'), { recursive: true });
      writeFileSync(join(kok, 'icerik', 'sayilar', k, 'bilgi.json'), typeof bilgi === 'string' ? bilgi : JSON.stringify(bilgi));
      dosyalar.forEach((d) => writeFileSync(join(kok, 'icerik', 'sayilar', k, 'sayfalar', d), 'x'));
    };
    return is({ kok, sayi, uret: (s) => siteyiUret({ kok, ...s }) });
  } finally { rmSync(kok, { recursive: true, force: true }); }
}

test('sayı adından adres üretimi Türkçe harfleri ve çakışmayı çözer', () => {
  assert.equal(kimlikUret('4. Sayı'), '4');
  assert.equal(kimlikUret('Özel Sayı: Şifalı Işık'), 'ozel-sayi-sifali-isik');
  assert.equal(kimlikUret('4. Sayı', ['4']), '4-2');
  assert.equal(kimlikUret('!!!'), 'sayi');
});

test('sayfa listesi üç yazım biçimini de anlar', () => {
  assert.deepEqual(sayfalariCoz(3, []), [null, null, null]);
  assert.deepEqual(sayfalariCoz([null, 'ab', ''], []), [null, 'ab', null]);
  assert.deepEqual(sayfalariCoz(undefined, ['sayfa-10.jpg', 'sayfa-2.jpg', 'x-o.webp', 'not.txt']), ['sayfa-2.jpg', 'sayfa-10.jpg']);
});

test('eksik boylar en yakın boyla tamamlanır', () => {
  assert.deepEqual(sayfaDosyalari('ab', ['ab-k.webp', 'ab-o.webp', 'ab-b.webp']), { k: 'ab-k.webp', o: 'ab-o.webp', b: 'ab-b.webp' });
  assert.deepEqual(sayfaDosyalari('ab', ['ab-k.webp', 'ab-o.webp']), { k: 'ab-k.webp', o: 'ab-o.webp', b: 'ab-o.webp' });
  assert.equal(sayfaDosyalari('yok', []), null);
});

test('sıralama listeyi izler, listede olmayanı başa koyar', () => {
  assert.deepEqual(sirala(['1', '2', '3', '10'], ['2', '1']), ['10', '3', '2', '1']);
  assert.deepEqual(sirala(['1'], ['1', '1', 'yok']), ['1']);
});

test('taslak sayı siteye hiçbir biçimde çıkmaz', () => deneme(({ sayi, uret }) => {
  sayi('1', { baslik: '1. Sayı', sayfalar: 4 });
  sayi('2', { baslik: 'GİZLİ TASLAK', durum: 'taslak', sayfalar: ['a.jpg'] }, ['a.jpg']);
  const { cikti } = uret();
  assert.ok(cikti.has('sayi/1/index.html'));
  assert.ok(![...cikti.keys()].some((y) => /^(sayi|sayfa)\/2\//.test(y)));
  assert.ok(![...cikti.values()].some((d) => d.veri && String(d.veri).includes('GİZLİ TASLAK')));
}));

test('içerikteki yazı HTML olarak çalışmaz', () => deneme(({ sayi, uret }) => {
  sayi('1', { baslik: '</script><img src=x onerror=alert(1)>', konu: '"><b>', sayfalar: 2 });
  const { cikti } = uret({ adres: 'https://ornek.org/' });
  for (const y of ['index.html', 'sayi/1/index.html']) { assert.ok(!govde(cikti, y).includes('<img src=x'), y); assert.ok(!govde(cikti, y).includes('"><b>'), y); }
}));

test('eksik görsel boş sayfaya döner ve uyarı verir', () => deneme(({ sayi, uret }) => {
  sayi('1', { baslik: '1. Sayı', sayfalar: ['yok', null] });
  const { cikti, uyarilar } = uret();
  assert.ok(uyarilar.some((u) => u.includes('"yok"')));
  assert.ok([...cikti.keys()].some((y) => y.startsWith('sayfa/1/kapak-')));
}));

test('bozuk bilgi.json anlaşılır bir hata verir', () => deneme(({ sayi, uret }) => {
  sayi('1', '{ "baslik": "1. Sayı" "tarih": "" }');
  assert.throws(() => uret(), (h) => h instanceof IcerikHatasi && h.message.includes('icerik/sayilar/1/bilgi.json'));
}));

test('hiç sayı yokken site yine açılır', () => deneme(({ uret }) => {
  assert.ok(govde(uret().cikti, 'index.html').includes('Henüz yayımlanmış sayı yok'));
}));

test('üretilen sayfalardaki iç bağlantıların hepsi var', () => {
  const { cikti } = siteyiUret({ adres: 'https://ornek.github.io/pharmaceus/' });
  for (const [yol, d] of cikti) {
    if (!yol.endsWith('.html') || !d.veri) continue;
    const taban = new URL(yol, 'https://ornek.github.io/pharmaceus/');
    for (const [, b] of String(d.veri).matchAll(/(?:href|src)="([^"#]+)"/g)) {
      const u = new URL(b, taban);
      if (u.origin !== taban.origin) continue;
      assert.ok(u.pathname.startsWith('/pharmaceus/'), `${yol}: ${b} site klasörünün dışına çıkıyor`);
      let i = decodeURIComponent(u.pathname.slice('/pharmaceus/'.length));
      if (i === '' || i.endsWith('/')) i += 'index.html';
      assert.ok(cikti.has(i), `${yol}: ${b} yok`);
    }
  }
});

test('paylaşım etiketleri tam adresle yazılır', () => {
  const { cikti } = siteyiUret({ adres: 'https://ornek.github.io/pharmaceus' });
  assert.match(govde(cikti, 'index.html'), /og:image" content="https:\/\/ornek\.github\.io\/pharmaceus\/varlik\/paylasim\.png"/);
});

test('yükleme parçaları: json en sonda, hiçbir dosya kaybolmaz', () => {
  const ekle = [{ yol: 'icerik/dergi.json', veri: '{}' }, ...Array.from({ length: 9 }, (_, i) => ({ yol: `g${i}.webp`, veri: { size: 3e6 } }))];
  const p = parcala(ekle);
  assert.equal(p.flat().length, 10);
  assert.ok(p.at(-1).some((e) => e.yol.endsWith('.json')) && p.slice(0, -1).flat().every((e) => !e.yol.endsWith('.json')));
});

/* ---- Kayıt planı: neyin yazılıp neyin silineceği */
const uc = (ad) => ['k', 'o', 'b'].map((k) => `${ad}-${k}.webp`);
const A = 'aaaaaaaaaaaa', B = 'bbbbbbbbbbbb', C = 'cccccccccccc';
const yeniSayfa = (ad) => ({ yeni: { ad, uzanti: 'webp', boylar: { k: 1, o: 2, b: 3 } } });
// Planı uygulayınca klasörde ne kalır?
const uygula = (p, simdiki) => new Set([...simdiki.filter((d) => !p.sil.includes(d)), ...p.ekle.map((e) => e.dosya), ...p.kurtar]);
const butun = (p, dosyalar) => p.bilgi.sayfalar.every((s) => s === null || sayfaDosyalari(s, [...dosyalar]));

test('plan: sayfa değişince eskisi silinir, yenisi yazılır, bilinmeyen alanlar korunur', () => {
  const dosyalar = [...uc(A), ...uc(B), 'paylasim.jpg'];
  const p = kayitPlani({ eskiBilgi: { sayfalar: [A, B], editorNotu: 'dursun' }, eskiDosyalar: dosyalar, simdikiDosyalar: dosyalar, sayfalar: [{ kayit: A }, yeniSayfa(C)], alanlar: { baslik: 'x' } });
  assert.deepEqual(p.sil.sort(), uc(B).sort());
  assert.deepEqual(p.ekle.map((e) => e.dosya).sort(), uc(C).sort());
  assert.equal(p.bilgi.editorNotu, 'dursun');
  assert.ok(butun(p, uygula(p, dosyalar)));
});

test('plan: aynı görseli kullanan iki sayfadan biri silinince dosya kalır', () => {
  const p = kayitPlani({ eskiBilgi: { sayfalar: [A, A] }, eskiDosyalar: uc(A), simdikiDosyalar: uc(A), sayfalar: [{ kayit: A }], alanlar: {} });
  assert.deepEqual(p.sil, []);
});

test('plan: çakışmada silinmiş dosyalar kurtarma listesine girer, sayfa asla dosyasız kalmaz', () => {
  // Ben A,B ile açtım; başkası bu arada hepsini C ile değiştirip A ve B dosyalarını sildi
  const p = kayitPlani({ eskiBilgi: { sayfalar: [A, B] }, eskiDosyalar: [...uc(A), ...uc(B)], simdikiDosyalar: uc(C), sayfalar: [{ kayit: A }, { kayit: B }], alanlar: {} });
  assert.deepEqual(p.kurtar.sort(), [...uc(A), ...uc(B)].sort());
  assert.ok(butun(p, uygula(p, uc(C))));
});

test('plan: elle konmuş ve kullanılmayan dosyalara dokunulmaz, bulunamayan ad korunur', () => {
  const dosyalar = ['01.jpg', '02.jpg', 'Kapak.jpg'];
  const p = kayitPlani({ eskiBilgi: { sayfalar: 16 }, eskiDosyalar: dosyalar, simdikiDosyalar: dosyalar, sayfalar: [{ kayit: 'kapak.jpg' }, {}], alanlar: {}, paylasim: 'yok' });
  assert.deepEqual(p.sil, []);
  assert.deepEqual(p.bilgi.sayfalar, ['kapak.jpg', null]);
});

test('içerik karşılaştırması anahtar sırasına bakmaz', () => {
  assert.ok(ayni({ a: 1, b: [1, { c: 2, d: 3 }] }, { b: [1, { d: 3, c: 2 }], a: 1 }));
  assert.ok(!ayni({ a: [1, 2] }, { a: [2, 1] }));
});

test('Instagram ve site adresi yapıştırıldığı biçimden bağımsız çözülür', () => {
  for (const v of ['pharmaceus_acupsa', '@pharmaceus_acupsa', 'https://www.instagram.com/pharmaceus_acupsa/', 'https://www.instagram.com/pharmaceus_acupsa?igsh=MXV0&utm_source=qr', 'instagram.com/pharmaceus_acupsa/reels/']) assert.equal(instagramCoz(v), 'pharmaceus_acupsa', v);
  assert.equal(instagramCoz('iki kelime'), null);
  assert.equal(siteAdresiCoz('https://hesap.github.io/pharmaceus/yonetim/'), 'https://hesap.github.io/pharmaceus/');
  assert.equal(siteAdresiCoz('https://pharmaceus.org?x=1#y'), 'https://pharmaceus.org/');
  assert.equal(siteAdresiCoz('https://ornek.org/ecza-sayi/'), 'https://ornek.org/ecza-sayi/');
  for (const v of ['https://pharmaceus.org (yakında)', 'pharmaceus.org', 'javascript:alert(1)']) assert.equal(siteAdresiCoz(v), null, v);
});

test('anahtar github.io adresinde kalıcı saklanmaz, kendi alan adında saklanabilir', () => {
  for (const s of ['onurkilicce-ops.github.io', 'ORNEK.GitHub.io', 'github.io']) assert.equal(ortakDepoluAdres(s), true, s);
  for (const s of ['pharmaceus.org', 'github.io.ornek.com', 'sahtegithub.io', 'localhost']) assert.equal(ortakDepoluAdres(s), false, s);
});

test('bozuk site adresi yayını durdurmaz', () => deneme(({ kok, sayi, uret }) => {
  sayi('1', { baslik: '1. Sayı', sayfalar: 2 });
  writeFileSync(join(kok, 'icerik', 'dergi.json'), JSON.stringify({ ad: 'A<b>&"$&', siteAdresi: 'https://x.org (yakında)' }));
  const { cikti, uyarilar } = uret({ adres: 'https://ornek.github.io/p/' });
  assert.ok(uyarilar.some((u) => u.includes('siteAdresi')));
  assert.match(govde(cikti, 'index.html'), /https:\/\/ornek\.github\.io\/p\//);
  assert.ok(!govde(cikti, 'yonetim/index.html').includes('<b>'));
}));

test('kullanılmayan görsel için uyarı verilir', () => deneme(({ sayi, uret }) => {
  sayi('1', { baslik: '1. Sayı', sayfalar: 4 }, ['01.jpg', '02.JPG']);
  assert.ok(uret().uyarilar.some((u) => u.includes('2 görsel hiçbir sayfada kullanılmıyor')));
}));

/* ---- GitHub kaydı, belgelerdeki kurallara uyan küçük bir taklitle */
function sahteGithub(baslangic) {
  const dosyalar = new Map(Object.entries(baslangic)), bloblar = new Map();
  let surum = 1;
  const sha = (v) => { const s = `s${v}`; bloblar.set(s, v); return s; };
  const yanit = (kod, v, ham) => new Response(ham ?? JSON.stringify(v), { status: kod });
  const kayitlar = [];
  const fetch_ = async (adres, s = {}) => {
    const y = new URL(adres).pathname;
    if (y === '/repos/d/p') return yanit(200, { private: false });
    if (y.endsWith('/git/ref/heads/main')) return yanit(200, { object: { sha: `v${surum}` } });
    if (y.includes('/git/trees/')) return yanit(200, { tree: [...dosyalar].map(([path, v]) => ({ path, type: 'blob', sha: sha(v) })) });
    if (y.includes('/git/blobs/')) { const v = bloblar.get(decodeURIComponent(y.split('/git/blobs/')[1])); return v === undefined ? yanit(404, {}) : yanit(200, null, v); }
    const { input } = JSON.parse(s.body).variables;
    if (input.expectedHeadOid !== `v${surum}`) return yanit(200, { errors: [{ type: 'STALE_DATA', message: 'Expected branch to point to x' }] });
    const { additions, deletions } = input.fileChanges;
    if (deletions.some((x) => !dosyalar.has(x.path))) return yanit(200, { errors: [{ message: 'olmayan dosya silinemez' }] });
    additions.forEach((x) => dosyalar.set(x.path, Buffer.from(x.contents, 'base64').toString()));
    deletions.forEach((x) => dosyalar.delete(x.path));
    kayitlar.push(input.message.headline);
    return yanit(200, { data: { createCommitOnBranch: { commit: { oid: `v${++surum}` } } } });
  };
  return { dosyalar, kayitlar, fetch: fetch_, disaridan(yol, v) { if (v === null) dosyalar.delete(yol); else dosyalar.set(yol, v); surum++; } };
}

test('GitHub: araya giren kayıt fark edilir, silinen görsel geçmişten geri gelir', async () => {
  const on = 'icerik/sayilar/1/';
  const g = sahteGithub({ 'icerik/dergi.json': '{"sira":["1"]}', [`${on}bilgi.json`]: `{"baslik":"1","sayfalar":["${A}"]}`, [`${on}sayfalar/${A}-o.webp`]: 'eski-gorsel' });
  const asil = globalThis.fetch;
  globalThis.fetch = g.fetch;
  try {
    const depo = githubDepo({ depo: 'd/p', anahtar: 'x' });
    const benimki = (await depo.oku()).sayilar[0];
    g.disaridan(`${on}sayfalar/${A}-o.webp`, null);
    g.disaridan(`${on}bilgi.json`, '{"baslik":"1","sayfalar":[]}');
    await assert.rejects(depo.kaydet({ ekle: [{ yol: `${on}bilgi.json`, veri: '{}' }], sil: [] }, 'x'), (h) => h.tur === 'cakisma');
    const taze = (await depo.oku()).sayilar[0];
    assert.notEqual(taze.damga, benimki.damga);
    assert.equal(await (await depo.eskiDosya(benimki, `${A}-o.webp`)).text(), 'eski-gorsel');
    await depo.kaydet({ ekle: [{ yol: `${on}bilgi.json`, veri: '{"tamam":1}' }], sil: [`${on}sayfalar/yok.webp`] }, 'tamam');
    assert.equal(g.dosyalar.get(`${on}bilgi.json`), '{"tamam":1}');
  } finally { globalThis.fetch = asil; }
});

test('kılavuz sayfaya çevrilirken yazı HTML olarak çalışmaz', () => {
  const h = kilavuzHtml('# A\n\n1. **b** <script>\n2. c\n\n| x | y |\n| --- | --- |\n| `1` | [z](README.md) |');
  assert.match(h, /<ol><li><strong>b<\/strong> &lt;script&gt;<\/li><li>c<\/li><\/ol>/);
  assert.match(h, /<td><code>1<\/code><\/td><td>z<\/td>/);
});

test('depodaki içerik hatasız okunur', () => {
  assert.doesNotThrow(() => siteyiUret());
});
