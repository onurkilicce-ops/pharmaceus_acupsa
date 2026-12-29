# Pharmaceus sitesi, teslim raporu

29 Aralık 2026

## Kısaca

- Site 29 Aralık 2026'da yayına alındı: https://onurkilicce-ops.github.io/pharmaceus_acupsa/
- Panelden gerçek bir anahtarla kayıt ve gerçek telefon henüz denenmedi. Yapılacak ilk iş bu iki deneme.
- Giriş sayfası, okuma ekranı, yönetim paneli ve ekip kılavuzu hazır.
- Üç örnek sayı var, sayfalarının hepsi boş. Kapaklarda yalnız derginin adı ve sayı numarası yazıyor.

| Belge | Kimin için |
| --- | --- |
| [KILAVUZ.md](KILAVUZ.md) | Dergi ekibi: sayı ekleme, sayfa doldurma, kapak değiştirme |
| [README.md](README.md) | Siteyi kuracak kişi: çalıştırma, yayına alma, anahtar oluşturma |
| Bu dosya | Kontrol edecek kişi |

## Ne yaptım, neden bu yolu seçtim

### Yapı: statik site, sıfır bağımlılık

Site, `icerik/` klasöründen düz HTML üreten küçük bir Node betiğidir. Sunucu, veritabanı ve npm paketi yoktur.

- **Hız:** Sayfalar hazır HTML olarak gelir. Giriş sayfası JavaScript beklemez.
- **Ömür:** Öğrenci ekipleri değişir. Güncellenmesi gereken paket olmadığı için site yıllar sonra da aynı komutla oluşur.
- **Maliyet:** GitHub Pages'te ücretsiz çalışır.

FlipHTML5 ya da Heyzine gibi bir servise gömmek daha kolaydı. Seçmedim, çünkü başkasının markasını taşır, hızı elimizde olmaz ve her sayı ayrı bir yerde yönetilir. Referans 2'nin okuma kısmı böyle çalışıyor.

### Sayfa çevirme: kendi yazdığım motor

Bildiğim hazır kütüphaneler (turn.js, StPageFlip) sayfayı düz bir üçgen gibi katlıyor, kâğıdın kıvrımını göstermiyor. Bu yüzden motoru yazdım (`kaynak/okuyucu.js`):

- Duran sayfalar sıradan görsellerdir: net görünür ve hızlı açılır.
- Yalnız havadaki yaprak ekran kartıyla çizilir. Kâğıt silindire sarılır gibi kıvrılır, ışık ve gölge kıvrıma göre değişir.
- Çift sayfa görünümünde yaprağın arkasında **gerçek arka sayfa** vardır. 5. sayfayı çevirirken arkasında 6, altında 7 görünür.
- Yaprak parmağı ya da fareyi izler. Yarıda bırakılırsa geri döner, hızlı savrulursa çevrilir.
- Art arda hızlı çevirmede birkaç yaprak aynı anda havada olabilir, öncekinin bitmesi beklenmez.
- Ses üç çeşittir. Kayıt değil, hesaplanarak üretildi, bu yüzden telif sorunu yoktur. Üst köşeden kapatılır ve tercih hatırlanır.

**Telefonda** dik tutulunca tek sayfa görünür ve yaprağın arkasında ön yüzün soluk, ters baskısı vardır. Bunu bilerek seçtim: tek sayfa düzeninde "gerçek arka sayfa" zaten alttan açılan sayfadır, ikisini birden göstermek aynı sayfayı iki kez gösterirdi. Referans 1'i telefon görünümünde kare kare inceledim, o da aynısını yapıyor. Telefon yan çevrilince çift sayfaya geçer ve gerçek arka yüz görünür.

### Hız

Her sayfa üç boyda tutulur: küçük (önizleme), orta (okuma), büyük (yakınlaştırma). Önce açılan sayfa iner, sonra sıradaki, sonra diğer komşular. Büyük boy yalnız yakınlaştırınca iner.

### İçerik ekleme: PDF bırakılan bir panel

Dergi ekipleri zaten Canva ya da InDesign'dan PDF alıyor. Panel (`/yonetim/`) PDF'i tarayıcıda sayfalara ayırır, üç boya küçültür, gerçek okuyucuda önizletir ve siteye gönderir. Dosya başka bir servise gitmez.

Kimlik doğrulama için ayrı bir sunucu kurmak yerine GitHub'ın yalnız bu depoya yazabilen anahtarını kullandım. Karşılığında ekip bir anahtarı saklamak zorunda.

### Görsel kimlik

Eczaneden yola çıktım, referanslardan renk ya da düzen almadım.

- **Giriş sayfası** açılmış bir ilaç prospektüsüdür: ince kâğıt, kat izleri, tek mürekkep. Her sayı bir kat gözünde durur.
- **Sayı renkleri** eczane rafındaki ayıraçlardan gelir: jansiyan moru, rivanol sarısı, metilen mavisi, malakit yeşili, eozin pembesi, iyot kahvesi. Okuma ekranının zemini de sayının rengini alır.
- **Kapsül** hem simgedir hem okuma çubuğu: iki yarının ek yeri okudukça ilerler.
- **Yazı tipi** Anek Latin'dir, açık lisanslıdır ve Türkçe harfleri tamdır.

## Çalıştırma ve yayına alma

Windows'ta `baslat.cmd` dosyasına çift tıklayın. Site ve panel bilgisayarda açılır, panel bu kipte anahtar istemez. Node.js 20 ya da yenisi gerekir.

Yayına alma [README.md](README.md) içinde adım adım yazıyor. Özeti: GitHub'da herkese açık bir depo açılır, bu klasör gönderilir, Pages kaynağı "GitHub Actions" seçilir, ekip için bir anahtar oluşturulur.

## Ekip nasıl sayı ekler

1. Yönetim sayfasını açar, anahtarla girer.
2. **Yeni sayı ekle** der ya da boş bir sayının yanındaki **Düzenle** düğmesine basar.
3. PDF'i kutuya bırakır, **Önizle** ile bakar, **Kaydet** der.
4. Bir iki dakika sonra sayı sitededir.

Tek sayfa ya da kapak değiştirmek için sayfanın resmine tıklayıp yeni görseli seçer. Ayrıntısı [KILAVUZ.md](KILAVUZ.md) içinde, panelden de açılır.

## Neyi test ettim

Denemeler geçici bir kopyada, uydurma içerikli 32 sayfalık bir PDF ile yapıldı. O içerik projede yok.

| Ne | Sonuç |
| --- | --- |
| Okuyucu davranışı: düğme, klavye, dokunma, sürükleme, savurma, çubuk, yakınlaştırma, hızlı çevirme, ekran döndürme, kopan bağlantı, ekran kartı desteği olmayan tarayıcı | Chrome 70, WebKit (Safari motoru) 70, Firefox 64 kontrol, kalan yok |
| Panel: giriş, PDF, bölme, düzenleme, çakışma, süresi dolmuş anahtar, kesilen yanıt, taslak, silme | Belgelerdeki kurallara göre davranan taklit GitHub'da 35 kontrol, Chrome ve WebKit'te kalan yok |
| Site üretimi ve kayıt mantığı (`node --test araclar/test.mjs`) | 24 test, kalan yok |
| Canlı site: gönderme, yayın akışı, bütün dosya türleri, 404 sayfası, telefon boyutunda çevirme, panelin giriş ekranı | GitHub Pages'te çalıştı |
| Lighthouse, giriş ve okuma ekranı | Erişilebilirlik, en iyi uygulamalar ve SEO 100 |
| Çalıştırma dosyası ve yerel panelin dışarıya kapalı olması | Windows'ta denendi |

Tarayıcı testleri projede değil, benim geçici klasörümdeydi. Projede kalan test, üretim ve kayıt mantığını sınayandır.

Hız, telefon boyutunda ve 4 kat yavaşlatılmış işlemciyle, bilgisayardan sunulan siteyle ölçüldü. Gerçek sunucuda değişecektir:

| Bağlantı | Sayfa görünür | Kapağın önizlemesi | Net kapak ve sıradaki sayfalar |
| --- | --- | --- | --- |
| Hızlı 4G (9 Mbit) | 0,3 sn | 0,4 sn | 1,7 sn |
| Yavaş 4G (1,6 Mbit) | 0,5 sn | 1,2 sn | 8,6 sn (tümü) |

Çevirirken karelerin yarısı 4 milisaniyenin altında hazırdı. Sakin okumada uçuş sırasında takılma ölçülmedi, 35–45 milisaniyelik bir duraklama sayfa indikten sonra, görünmeyen anda oluyor. Klavyeyle yapılan ilk çevirmede ses düzeneği kurulurken bir kez 0,1 saniyeye yakın takılma var. Ölçülen ekran kartı bilgisayarınkiydi, telefonunki değil.

Ayrıca dört bağımsız inceleyiciye (yapay zekâ aracıları) okuyucuyu, paneli, kılavuzu ve tasarımı ayrı ayrı incelettim. Bazıları ortak olmak üzere 55 bulgu verdiler. En önemlisi, iki kişi aynı sayıyı düzenlerse ikisinin de sayfalarının kaybolabilmesiydi. Düzelttim ve sınadım: eksik görseller GitHub geçmişinden geri getirilir, getirilemezse hiçbir şey kaydedilmez. Bulguların biri dışında hepsi için düzeltme yaptım. Dokunmadığım, yukarıda anlattığım telefondaki arka yüz tercihidir.

## Neyi test edemedim

- **Panelden gerçek kayıt:** Panelin GitHub'a yazması yalnız taklit sunucuda denendi. Gerçek bir anahtarla kayıt denenmedi, çünkü anahtarı hesap sahibi oluşturmalıdır.
- **Gerçek telefon ve Instagram'ın içindeki tarayıcı:** Yalnız telefon boyutunda ve dokunma taklidiyle denendi. Parmak hissi, gerçek akıcılık ve iPhone'da sesin çalması denenmedi.
- **Ses:** Dinleyemiyorum. Dosyaların yapısını ve tarayıcıda çaldığını doğruladım, kulağa inandırıcı gelip gelmediğine siz karar vermelisiniz. Beğenmezseniz `kaynak/varlik/ses/` içindeki üç dosyayı kendi kaydınızla değiştirmeniz yeter.
- **Ekran okuyucu:** Etiketler ve odak sırası denetlendi, gerçek bir ekran okuyucuyla kullanılmadı.
- **Gerçek dergi PDF'i:** InDesign ya da Canva'dan çıkmış gerçek bir dosya denenmedi.
- **Netlify ve Cloudflare Pages:** Çalışması beklenir, denenmedi.

## Eksikler ve bilinen sorunlar

- PDF'teki bağlantılar sitede tıklanmaz, sayfalar görseldir. Aynı nedenle sayfa içinde metin araması yoktur ve ekran okuyucular yalnız sayfa numarasını okur.
- iPhone sessiz moddayken çevirme sesinin duyulmamasını bekliyorum, bu telefonun kuralıdır.
- Tam ekrana izin vermeyen tarayıcılarda (iPhone'da beklenen budur) tam ekran düğmesi görünmez.
- Çok yavaş bağlantıda hızlı çevrilirse sayfa önce bulanık görünür, sonra netleşir.
- 32 sayfalık deneme sayısı yaklaşık 27 MB tuttu. GitHub Pages sınırı 1 GB olduğundan bu boyda kabaca 35 sayı sığar.
- Aynı sayıyı iki kişi düzenlerse panel uyarır ama değişiklikleri birleştirmez. Birinin hâli seçilir.
- Panelin anahtarı ortaktır. Kimin ne değiştirdiği ayrı ayrı görünmez, kayıtlar anahtar sahibinin adıyla geçer.
- Bir GitHub hesabının bütün Pages siteleri aynı tarayıcı deposunu paylaşır. Bu yüzden `github.io` adresinde anahtar cihazda saklanmaz ve "Bu cihazda hatırla" kutusu gösterilmez. Karşılığında ekip, sekmeyi her kapattığında anahtarı yeniden yapıştırır. Kutu yalnız kendi alan adında çıkar.
- Depo herkese açık olduğu için taslak sayıların sayfaları sitede görünmese de GitHub'da görülebilir.
- Yayında bir içerik yönetim sistemi kadar ayrıntılı yetki, yorum ya da istatistik yoktur. İstenmediği için eklenmedi.

## Varsayımlar

| Konu | Varsayımım |
| --- | --- |
| Instagram | `pharmaceus_acupsa` derginin Instagram adıdır. Giriş sayfasının altında bağlantı verdim |
| Üniversite | "acupsa"nın açılımını bilmediğim için hiçbir yerde kurum adı yazmadım |
| Logo ve renk | Derginin mevcut bir kimliğini bulamadım, sıfırdan tasarladım. Varsa bildirin, uyarlanır |
| Örnek sayılar | 1, 2 ve 3. sayı yer tutucudur, sayfa sayıları (16, 16, 24) rastgeledir |
| Alt başlık | "Eczacılık öğrenci dergisi" ifadesini ben yazdım, panelden değişir |
| Sayfa boyu | Boş sayılar A4 dikeydir. PDF yüklenince PDF'in boyutu geçerli olur |
| Kapak | Kapak, derginin ilk sayfasıdır. Ayrı bir kapak görseli tutulmaz |
| Sıra | Panelde en üstteki sayı "son sayı" sayılır ve büyük gösterilir |
| İçerik kaynağı | Ekip dergiyi başka bir programda tasarlayıp PDF ya da görsel olarak getirir. Panelde yazı yazılmaz |
| Barındırma | GitHub Pages. Site ve depo herkese açık olur |
| Ses | Açık başlar, çünkü müşteri sesi özellikle beğenmiş. İlk dokunuştan önce hiçbir ses çıkmaz |
