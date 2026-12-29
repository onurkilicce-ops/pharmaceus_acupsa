// İçeriğin okunduğu ve yazıldığı yer. İki seçenek, aynı arayüz:
//   yerelDepo  -> bilgisayardaki icerik/ klasörü (node araclar/sunucu.mjs ile açıldığında)
//   githubDepo -> yayındaki sitenin GitHub deposu
//
// Arayüz: oku() -> { dergi, surum, sayilar: [{ kimlik, bilgi, dosyalar, damga, izler }] }
//         adres(kimlik, dosya) -> görselin adresi
//         eskiDosya(sayi, dosya) -> silinmiş bir görselin eski hâli (Blob) ya da null
//         kaydet({ ekle: [{ yol, veri }], sil: [yol] }, mesaj, ilerleme) -> surum; son oku() ile kayıt arasında
//         başkası bir şey kaydettiyse 'cakisma' hatası verir
//         yayinBekle(surum) -> yayına girince true, süre dolarsa false

import { BilinenHata } from '../ortak/hata.mjs';

export class DepoHatasi extends BilinenHata {}

const base64 = async (veri) => {
  const b = new Uint8Array(await (veri instanceof Blob ? veri : new Blob([veri])).arrayBuffer());
  let m = '';
  for (let i = 0; i < b.length; i += 0x8000) m += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000));
  return btoa(m);
};

// Dosyaları, tek istekte çok büyümesin diye yaklaşık 6 MB'lik parçalara böler. bilgi.json ve dergi.json her zaman
// son parçada gider: böylece görseller tamamlanmadan site hiçbir zaman yarım bir sayı göstermez.
export function parcala(ekle, sinir = 6 * 1024 * 1024) {
  const json = ekle.filter((e) => e.yol.endsWith('.json')), gorsel = ekle.filter((e) => !e.yol.endsWith('.json'));
  const parcalar = [[]];
  let boy = 0;
  for (const e of gorsel) {
    const b = e.veri.size ?? e.veri.length;
    if (boy && boy + b > sinir) { parcalar.push([]); boy = 0; }
    parcalar.at(-1).push(e);
    boy += b;
  }
  parcalar.at(-1).push(...json);
  return parcalar;
}

export function yerelDepo() {
  const iste = async (yol, secenek) => {
    let y;
    try { y = await fetch(`/__yerel/${yol}`, secenek); } catch { throw new DepoHatasi('Bilgisayarınızdaki site sunucusuna ulaşılamıyor. Siyah pencere kapanmış olabilir; siteyi yeniden başlatın.'); }
    const v = await y.json().catch(() => ({}));
    if (!y.ok) throw new DepoHatasi(v.hata || 'Beklenmeyen bir hata oluştu.');
    return v;
  };
  return {
    ad: 'yerel',
    async oku() {
      const v = await iste('icerik');
      return { dergi: v.dergi, sayilar: v.sayilar.map((s) => ({ ...s, damga: JSON.stringify(s.bilgi) })) };
    },
    async eskiDosya() { return null; },
    async adres(kimlik, dosya) { return `/__yerel/dosya?yol=${encodeURIComponent(`icerik/sayilar/${kimlik}/sayfalar/${dosya}`)}`; },
    async kaydet({ ekle, sil }, mesaj, ilerleme = () => {}) {
      const parcalar = parcala(ekle);
      for (let i = 0; i < parcalar.length; i++) {
        ilerleme(i / parcalar.length);
        const govde = { ekle: await Promise.all(parcalar[i].map(async (e) => ({ yol: e.yol, veri: await base64(e.veri) }))), sil: i === parcalar.length - 1 ? sil : [] };
        await iste('kaydet', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(govde) });
      }
      ilerleme(1);
      return 'yerel';
    },
    async yayinBekle() { return true; },
  };
}

const API = 'https://api.github.com';

export function githubDepo({ depo, dal = 'main', anahtar, api = API }) {
  let agac = new Map(); // yol -> sha
  let sonSurum = ''; // son okunan hâl; kayıt bunun üstüne yapılır
  let acik = false; // depo herkese açık mı
  const adresler = new Map();

  async function cagir(yol, secenek = {}, tur = 'application/vnd.github+json') {
    let y;
    try {
      y = await fetch(api + yol, { cache: 'no-store', ...secenek, headers: { Accept: tur, Authorization: `Bearer ${anahtar}`, 'X-GitHub-Api-Version': '2022-11-28', ...(secenek.body ? { 'Content-Type': 'application/json' } : {}) } });
    } catch { throw new DepoHatasi("GitHub'a ulaşılamıyor. İnternet bağlantınızı denetleyip yeniden deneyin.", 'ag'); }
    if (y.ok) return y;
    const v = await y.json().catch(() => ({}));
    if (y.status === 401) throw new DepoHatasi('Anahtar geçersiz ya da süresi dolmuş. Siteyi kuran kişiden yeni bir anahtar isteyin.', 'anahtar');
    if ((y.status === 403 || y.status === 429) && /rate limit|abuse/i.test(v.message || '')) throw new DepoHatasi('GitHub kısa süreliğine yavaşlamanızı istiyor. Birkaç dakika sonra yeniden deneyin; hazırladığınız sayfalar bu sekmede duruyor.', 'sinir');
    if (y.status === 403) throw new DepoHatasi('Bu anahtarın dergi deposuna yazma izni yok. Anahtar oluşturulurken "Contents" izni "Read and write" seçilmelidir.', 'izin');
    if (y.status === 404) throw new DepoHatasi(`"${depo}" deposu bulunamadı ya da bu anahtar ona erişemiyor. Depo adını ve anahtarı denetleyin.`, 'yok');
    throw new DepoHatasi(`GitHub isteği tamamlanamadı (${y.status}). ${v.message || ''}`.trim());
  }
  const json = async (yol, s) => (await cagir(yol, s)).json();
  const yazi = async (sha) => (await cagir(`/repos/${depo}/git/blobs/${sha}`, {}, 'application/vnd.github.raw+json')).text();
  const uc = async () => (await json(`/repos/${depo}/git/ref/heads/${encodeURIComponent(dal)}`)).object.sha;

  async function agaciOku() {
    const surum = await uc();
    const a = await json(`/repos/${depo}/git/trees/${surum}?recursive=1`);
    agac = new Map(a.tree.filter((t) => t.type === 'blob').map((t) => [t.path, t.sha]));
    sonSurum = surum;
  }

  async function yazGraphQL(degisken) {
    const v = await json('/graphql', { method: 'POST', body: JSON.stringify({ query: 'mutation($input: CreateCommitOnBranchInput!) { createCommitOnBranch(input: $input) { commit { oid } } }', variables: { input: degisken } }) });
    if (v.errors?.length) {
      const m = v.errors[0].message || '';
      if (v.errors[0].type === 'STALE_DATA' || /expected branch to point to/i.test(m)) throw new DepoHatasi('Siz kaydederken başka biri de kaydetti. Hazırladıklarınız duruyor; yeniden "Kaydet" düğmesine basın.', 'cakisma');
      if (/not accessible|permission|protected/i.test(m)) throw new DepoHatasi('Bu anahtarın dergi deposuna yazma izni yok. Anahtar oluşturulurken "Contents" izni "Read and write" seçilmelidir.', 'izin');
      throw new DepoHatasi(`GitHub kaydı kabul etmedi: ${m}`);
    }
    return v.data.createCommitOnBranch.commit.oid;
  }

  return {
    ad: 'github',
    async oku() {
      acik = !(await json(`/repos/${depo}`)).private;
      await agaciOku();
      const dergiSha = agac.get('icerik/dergi.json');
      if (!dergiSha) throw new DepoHatasi(`"${depo}" deposunda dergi içeriği (icerik/dergi.json) yok. Doğru depoyu yazdığınızdan emin olun.`, 'yok');
      const kimlikler = [...agac.keys()].map((y) => /^icerik\/sayilar\/([^/]+)\/bilgi\.json$/.exec(y)?.[1]).filter(Boolean);
      const coz = (m, ad) => { try { return JSON.parse(m.replace(/^\uFEFF/, '')); } catch { throw new DepoHatasi(`${ad} dosyasında yazım hatası var. Dosya GitHub üzerinden elle düzeltilmeli ya da önceki hâline döndürülmeli.`); } };
      const [dergi, ...bilgiler] = await Promise.all([
        yazi(dergiSha).then((m) => coz(m, 'icerik/dergi.json')),
        ...kimlikler.map((k) => yazi(agac.get(`icerik/sayilar/${k}/bilgi.json`)).then((m) => coz(m, `icerik/sayilar/${k}/bilgi.json`))),
      ]);
      return {
        dergi, surum: sonSurum,
        sayilar: kimlikler.map((k, i) => {
          const on = `icerik/sayilar/${k}/sayfalar/`;
          const izler = Object.fromEntries([...agac].filter(([y]) => y.startsWith(on)).map(([y, sha]) => [y.slice(on.length), sha]));
          return { kimlik: k, bilgi: bilgiler[i], damga: agac.get(`icerik/sayilar/${k}/bilgi.json`), dosyalar: Object.keys(izler), izler };
        }),
      };
    },
    // GitHub silinen dosyaların içeriğini saklar; izi (sha) bilinen görsel geri getirilebilir
    async eskiDosya(sayi, dosya) {
      const sha = sayi.izler?.[dosya];
      if (!sha) return null;
      try { return await (await cagir(`/repos/${depo}/git/blobs/${sha}`, {}, 'application/vnd.github.raw+json')).blob(); } catch (h) { if (h.tur === 'yok') return null; throw h; }
    },
    async adres(kimlik, dosya) {
      const yol = `icerik/sayilar/${kimlik}/sayfalar/${dosya}`;
      if (acik && api === API) return `https://raw.githubusercontent.com/${depo}/${encodeURIComponent(dal)}/${yol.split('/').map(encodeURIComponent).join('/')}`;
      const sha = agac.get(yol);
      if (!sha) return '';
      if (!adresler.has(sha)) adresler.set(sha, cagir(`/repos/${depo}/git/blobs/${sha}`, {}, 'application/vnd.github.raw+json').then((y) => y.blob()).then((b) => {
        const uz = dosya.split('.').pop();
        return URL.createObjectURL(new Blob([b], { type: `image/${uz === 'jpg' ? 'jpeg' : uz}` }));
      }).catch((h) => { adresler.delete(sha); throw h; }));
      return adresler.get(sha);
    },
    async kaydet({ ekle, sil }, mesaj, ilerleme = () => {}) {
      let surum = sonSurum;
      const varOlan = sil.filter((y) => agac.has(y)); // olmayan dosyayı silmeye çalışmak bütün kaydı bozar
      const parcalar = parcala(ekle);
      for (let i = 0; i < parcalar.length; i++) {
        const son = i === parcalar.length - 1;
        ilerleme(i / parcalar.length);
        const additions = await Promise.all(parcalar[i].map(async (e) => ({ path: e.yol, contents: await base64(e.veri) })));
        surum = await yazGraphQL({
          branch: { repositoryNameWithOwner: depo, branchName: dal },
          expectedHeadOid: surum,
          // Ara parçalar siteyi boşuna yeniden oluşturmasın
          message: { headline: son ? mesaj : `${mesaj} (görseller ${i + 1}/${parcalar.length - 1}) [skip ci]` },
          fileChanges: { additions, deletions: son ? varOlan.map((path) => ({ path })) : [] },
        });
      }
      // Kayıt bitti. Bundan sonraki okuma hataları kaydı başarısız göstermemeli; liste ayrıca yenilenir.
      sonSurum = surum;
      ilerleme(1);
      return surum;
    },
    async yayinBekle(surum, sureDk = 6) {
      const bitis = Date.now() + sureDk * 60000;
      let bakilan = '';
      while (Date.now() < bitis) {
        await new Promise((t) => setTimeout(t, 6000));
        try {
          const yayindaki = (await (await fetch(`../surum.json?t=${Date.now()}`, { cache: 'no-store' })).json()).surum;
          if (yayindaki === surum) return true;
          // Araya başkasının kaydı girdiyse yayındaki sürüm daha yenidir ve bu değişikliği de içerir
          if (yayindaki && yayindaki !== bakilan) {
            bakilan = yayindaki;
            if ((await json(`/repos/${depo}/compare/${surum}...${yayindaki}`)).status === 'ahead') return true;
          }
        } catch { /* site yenileniyor */ }
      }
      return false;
    },
  };
}
