# Pharmaceus dergi ekibi kılavuzu

Bu kılavuz dergiyi siteye koyacak kişiler içindir. Kod bilmeniz gerekmez. Her şey sitenin yönetim sayfasından yapılır.

**Yönetim sayfası:** `https://onurkilicce-ops.github.io/pharmaceus_acupsa/yonetim/`. Site adresi değişirse yeni adresin sonuna `yonetim/` ekleyin. Bu kılavuz o sayfanın üst köşesindeki **Kılavuz** bağlantısında da durur.

En rahatı bilgisayarda, güncel bir Chrome ya da Edge ile çalışmaktır. Telefonla da küçük düzeltmeler yapılabilir.

## Giriş yapmak

1. Yönetim sayfasını açın.
2. Size verilen **dergi anahtarını** yapıştırın. `github_pat_` ile başlayan uzun bir yazıdır.
3. **Giriş yap** düğmesine basın.

Anahtarı şifre gibi saklayın: gruba yazmayın, ekran görüntüsünü paylaşmayın. Anahtar yalnız açık olan sekmede tutulur, sekmeyi kapatınca yeniden istenir. Bu yüzden onu güvenli bir yerde, en iyisi bir parola yöneticisinde bulundurun. Ortak bir bilgisayardaysanız işiniz bitince **Çıkış yap** deyin.

Site kendi alan adına taşınırsa girişte "Bu cihazda hatırla" kutusu çıkar. Ortak bilgisayarda onu işaretlemeyin.

## PDF'i hazırlamak

Dergiyi Canva, InDesign ya da başka bir programda bitirip PDF olarak indirin.

- Bütün dergi tek bir PDF dosyası olsun. PDF'in her sayfasında derginin bir sayfası bulunsun, iki sayfa yan yana durmasın. Yanlışlıkla yan yana indirdiyseniz sorun olmaz, site ortadan bölmeyi teklif eder.
- İlk sayfa ön kapak, son sayfa arka kapak olsun.
- Toplam sayfa sayısı çift olsun ki arka kapak yerine otursun.
- Canva'da **Paylaş > İndir > PDF Standart** yeterlidir. PDF Baskı seçerseniz kesim işaretlerini kapalı tutun.

## Yeni sayı eklemek

1. **Yeni sayı ekle** düğmesine basın.
2. Sayının adını yazın. Tarih, konu ve açıklama boş kalabilir.
3. Sayıya bir renk seçin. Bu renk okuma ekranında ve kapağı yüklenmemiş sayılarda kullanılır.
4. PDF dosyasını kesik çizgili kutuya sürükleyin ya da **PDF seç** deyin. Sayfalar hazırlanırken sekmeyi açık tutun. 30 sayfa yarım dakika kadar sürer.
5. **Önizle** ile sayfaları çevirerek bakın. Sol üstteki **Kapat** ile dönün.
6. **Kaydet** düğmesine basın.

Altta "Site yenileniyor" yazar. Bir iki dakika sonra bu yazı "Değişiklik yayında" olur, yeni sayı artık sitededir.

**Hazır olmadan kaydetmek isterseniz** "Sitede yayımla" kutusunun işaretini kaldırın. Sayı taslak olarak saklanır, sitede görünmez. Hazır olunca kutuyu işaretleyip yeniden kaydedin.

Taslak gizli değildir: sayfaları sitede görünmese de herkese açık GitHub deposunda durur ve arayan bulabilir. Yayımlanmadan görülmemesi gereken bir sayıyı erken yüklemeyin, hazır olunca yükleyin.

## Boş bir sayıyı doldurmak

Sitede örnek olarak üç boş sayı duruyor. Birini doldurmak için yanındaki **Düzenle** düğmesine basın, PDF'i kutuya bırakın, **Kaydet** deyin. Boş sayfaların yerini PDF'teki sayfalar alır.

Elinizde PDF değil de tek tek görseller varsa **Görselleri seç** ile hepsini birden seçin. Dosya adına göre sıralanıp boş sayfalara yerleşirler, o yüzden adlarını `01`, `02`, `03` diye başlatın. Sonda kullanılmayan boş sayfa kalırsa panel çıkarmayı teklif eder.

## Tek bir sayfayı ya da kapağı değiştirmek

1. Sayının yanındaki **Düzenle** düğmesine basın.
2. Değiştirmek istediğiniz sayfanın resmine tıklayıp yeni görseli seçin. Kapak, ilk sıradaki sayfadır.
3. **Kaydet** deyin.

Her sayfanın altında dört düğme vardır:

| Düğme | Ne yapar |
| --- | --- |
| Sol ve sağ ok | Sayfayı bir öne ya da bir arkaya alır |
| Çarpı | Görseli kaldırır, sayfa boş kalır |
| Çöp kutusu | Sayfayı tamamen çıkarır |

Bilgisayarda sayfayı sürükleyip başka bir sayfanın üstüne bırakarak da taşıyabilirsiniz. Araya boş sayfa eklemek için sayfaların altındaki satıra kaç sayfa ekleneceğini ve hangi sayfadan sonra geleceğini yazıp **Boş sayfa ekle** deyin.

Boş bir sayıya ilk koyduğunuz görsel bütün sayfaların biçimini belirler. Bu yüzden önce kapağı koyun.

## Sayının bilgilerini, sırasını değiştirmek ya da sayıyı kaldırmak

- **Bilgiler:** Düzenle'ye basın, ad, tarih, konu ya da rengi değiştirip kaydedin.
- **Sıra:** Listede yukarı ve aşağı oklarını kullanın. En üstteki sayı giriş sayfasında büyük görünür.
- **Siteden kaldırmak:** Düzenle'de "Sitede yayımla" işaretini kaldırıp kaydedin. Sayfalar silinmez, istediğinizde geri açarsınız.
- **Tamamen silmek:** Düzenle'de en alttaki **Sayıyı sil** düğmesi.

Derginin tanımını, Instagram kullanıcı adını ve e-postasını **Dergi bilgileri** düğmesinden değiştirirsiniz.

## Bir şey ters giderse

| Gördüğünüz | Yapmanız gereken |
| --- | --- |
| "Anahtar geçersiz ya da süresi dolmuş" | Siteyi kuran kişiden yeni anahtar isteyin. Kaydederken çıktıysa yeni anahtarı açılan kutuya yapıştırıp devam edin, hazırladıklarınız kaybolmaz |
| "Bu anahtarın dergi deposuna yazma izni yok" | Siteyi kuran kişiye bu iletiyi gösterin, anahtarın izni eksik |
| "Siz kaydederken başka biri de kaydetti" | Hazırladıklarınız duruyor, yeniden **Kaydet** deyin |
| "Bu sayıyı az önce başka biri de değiştirdi" | Önce o kişiyle konuşun. **Vazgeç** onun hâlini, **Benimkini kaydet** sizin hâlinizi bırakır |
| "Kaydedildi, ama sitenin yenilenmesi uzun sürüyor" | Beş on dakika sonra siteye bakın. Hâlâ eskisi duruyorsa siteyi kuran kişiye haber verin |
| Sitede eski kapak ya da sayfa görünüyor | Sayfayı yenileyin. Tarayıcı eski hâli on dakika kadar saklayabilir |
| PDF açılmıyor | PDF parola korumalı olabilir. Parolasız yeniden indirin |
| Yanlışlıkla bir şey sildiniz | Henüz kaydetmediyseniz **Geri dön**, sonra **Kaydetmeden çık** deyin. Kaydettiyseniz bir daha kaydetmeden siteyi kuran kişiye yazın, eski hâl geri getirilebilir |

## Ekip değişince

Anahtarı bilen biri ekipten ayrılırsa siteyi kuran kişi eski anahtarı silip yenisini oluşturmalıdır. Nasıl yapılacağı projedeki [README.md](README.md) dosyasında yazıyor.
