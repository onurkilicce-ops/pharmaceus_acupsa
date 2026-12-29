// Kullanıcıya olduğu gibi gösterilebilecek, Türkçe açıklaması olan hata
export class BilinenHata extends Error {
  constructor(mesaj, tur = 'genel') { super(mesaj); this.tur = tur; }
}
