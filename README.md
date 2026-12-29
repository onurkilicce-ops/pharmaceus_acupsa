# Pharmaceus dergi sitesi

Derginin sayılarının listelendiği ve sayfa çevirerek okunduğu site. Statik HTML üretir, sunucu ya da veritabanı istemez, hiçbir npm paketi kurulmaz.

- Dergi ekibi için: [KILAVUZ.md](KILAVUZ.md)
- Kararlar, testler, eksikler ve varsayımlar: [TESLIM.md](TESLIM.md)

## Bilgisayarda çalıştırmak

[Node.js](https://nodejs.org) 20 ya da daha yenisi gerekir. Windows'ta `baslat.cmd` dosyasına çift tıklayın ya da:

```powershell
node araclar/sunucu.mjs
```

Site `http://127.0.0.1:4173/`, yönetim paneli `http://127.0.0.1:4173/yonetim/` adresinde açılır. Bu kipte panel anahtar istemez ve değişiklikleri doğrudan `icerik/` klasörüne yazar.

Kontroller:

```powershell
node --test araclar/test.mjs
```

Yayımlanacak dosyaları `site/` klasörüne üretmek:

```powershell
node araclar/olustur.mjs
```

## Yayına almak (GitHub Pages, ücretsiz)

Dergi adına ayrı bir GitHub hesabı açmanızı öneririm. Aşağıdaki anahtarı yalnız deponun sahibi üretebilir; hesap kişisel olursa o kişi ayrılınca ekip zorlanır.

Bilgisayarda [Git](https://git-scm.com) kurulu olmalı. İlk kez kullanıyorsanız adınızı ve e-postanızı bir defa tanıtın. Depo herkese açık olduğu için bu e-posta da görünür:

```powershell
git config --global user.name "Adınız"
```

```powershell
git config --global user.email "eposta@ornek.com"
```

1. GitHub'da `pharmaceus` adında **Public** bir depo açın. README eklemeyin.
2. Proje klasöründe boş bir yere Shift basılıyken sağ tıklayıp **PowerShell penceresini burada aç** ya da **Terminalde aç** deyin. Sırayla çalıştırın (`HESAP` yerine kendi hesabınızı yazın):

```powershell
git init -b main
```

```powershell
git add .
```

```powershell
git commit -m "Pharmaceus sitesi"
```

```powershell
git remote add origin https://github.com/HESAP/pharmaceus.git
```

```powershell
git push -u origin main
```

   Son komutta GitHub giriş penceresi açılırsa kişisel hesabınızla değil, deponun sahibi olan hesapla girin.

3. Depoda **Settings > Pages > Source** kısmından **GitHub Actions** seçin.
4. **Actions** sekmesinde "Siteyi yayımla" satırını açıp **Re-run all jobs** deyin. İlk çalışma 3. adımdan önce başladığı için kırmızı görünebilir, bu normaldir.
5. Satır yeşile dönünce site `https://HESAP.github.io/pharmaceus/` adresindedir.

Bundan sonra panelden yapılan her kayıt siteyi kendiliğinden yeniler.

### Ekip anahtarı oluşturmak

1. Depo sahibinin hesabında **Settings > Developer settings > Personal access tokens > Fine-grained tokens > Generate new token**.
2. **Repository access:** "Only select repositories" ve yalnız dergi deposu.
3. **Permissions > Repository permissions > Contents:** "Read and write". Başka izin vermeyin.
4. Süre olarak bir yıl seçin, bitiş tarihini takvime yazın.
5. Çıkan anahtarı ekibe güvenli bir yoldan iletin (parola yöneticisi en iyisi).

Bu anahtar yalnız bu depoyu değiştirebilir. Sızarsa aynı sayfadan silip yenisini üretin. Silinen ya da bozulan içerik deponun geçmişinden geri alınabilir.

### Kendi alan adı

**Settings > Pages > Custom domain** alanına adresi yazın, alan adı sağlayıcınızda GitHub'ın istediği kaydı ekleyin. Sonra panelde **Dergi bilgileri > Site adresi** alanına aynı adresi `https://` ile yazın.

### Başka bir yerde barındırmak

`site/` klasörü herhangi bir statik barındırmada çalışır. Netlify ya da Cloudflare Pages için oluşturma komutu `node araclar/olustur.mjs`, çıktı klasörü `site`. Panel yine GitHub deposuna kaydeder; barındırıcı o depoyu izlemelidir. Bu iki yer denenmedi.

## Klasörler

| Yer | İçinde ne var |
| --- | --- |
| `icerik/dergi.json` | Derginin tanımı, bağlantıları, sayıların sırası |
| `icerik/sayilar/<sayı>/bilgi.json` | Sayının adı, tarihi, konusu, rengi, durumu, sayfa listesi |
| `icerik/sayilar/<sayı>/sayfalar/` | Sayfa görselleri |
| `kaynak/okuyucu.js` | Sayfa çevirme, ses, yakınlaştırma |
| `kaynak/stil/`, `kaynak/sablon/` | Görünüm ve sayfa kalıpları |
| `kaynak/ortak/` | Renkler, içerik kuralları, boş sayfa ve kapak yer tutucuları |
| `kaynak/yonetim/` | Yönetim paneli |
| `araclar/` | Siteyi oluşturan betik, deneme sunucusu, kılavuz sayfası, kontroller |

## İçeriği panelsiz, elle değiştirmek

`bilgi.json` içindeki `sayfalar` üç biçimde yazılabilir:

- `16`: on altı boş sayfa.
- `["kapak.jpg", null, "sayfa-03.jpg"]`: `sayfalar/` klasöründeki dosyalar, `null` boş sayfa.
- Hiç yazılmazsa klasördeki görseller ada göre sıralanır. Örnek sayılarda bu satır bir sayıdır (`16` gibi); görselleri elle koyarken ya listeye çevirin ya da silin.

Elle konan görseller küçültülmez, olduğu gibi kullanılır. 1200 piksel genişlik ve 400 KB altı uygundur. Klasör adı adres olur: yalnız küçük İngilizce harf, rakam ve tire.

Çevirme sesini değiştirmek için `kaynak/varlik/ses/` içindeki üç mp3 dosyasının yerine aynı adla kendi dosyalarınızı koyun.

## Kullanılan dış parçalar

- Yazı tipi: Anek Latin (SIL Open Font License, `kaynak/varlik/yazitipi/OFL.txt`).
- Yalnız yönetim panelinde: Mozilla pdf.js 6.5.438 (Apache 2.0, `kaynak/yonetim/pdf/LICENSE`).
- Sesler `araclar/ses-uret.mjs` ile hesaplanarak üretildi, kayıt değildir.
