// Yayımlanmamış bir sayıyı gerçek okuyucuyla gösterir. Veriyi yönetim panelinden alır.
let acildi = false;
addEventListener('message', (e) => {
  if (e.source !== parent || e.origin !== location.origin || acildi || !e.data?.sayfalar) return;
  acildi = true;
  const { renk, oran, baslik } = e.data;
  const [w, h] = oran;
  for (const [ad, deger] of Object.entries({ '--renk': renk.zemin, '--yazi': renk.yazi, '--koyu': renk.koyu, '--masa': renk.masa, '--oran': (w / h).toFixed(5) })) document.body.style.setProperty(ad, deger);
  document.getElementById('baslik').textContent = baslik;
  Okuyucu.acik = Okuyucu.ac({ ...e.data, onizleme: true, sesler: [1, 2, 3].map((n) => `../varlik/ses/sayfa-${n}.mp3`) });
});
document.querySelector('.geri').addEventListener('click', (e) => { e.preventDefault(); parent.postMessage('onizleme-kapat', location.origin); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && Okuyucu.acik?.durum().zum === 1) parent.postMessage('onizleme-kapat', location.origin); }, true);
parent.postMessage('onizleme-hazir', location.origin);
