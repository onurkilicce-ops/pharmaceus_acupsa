// Sayı renkleri: eczane rafındaki ayıraç ve antiseptiklerden alındı.
// zemin: kapak yer tutucusunun ve vurguların rengi, yazi: üstündeki yazı, ton: tek tonluk kapsül deseni,
// masa: okuma ekranının açık zemin rengi, koyu: açık zeminde okunacak vurgu.
export const RENKLER = {
  viyole:  { ad: 'Jansiyan moru',  zemin: '#43289a', yazi: '#ffffff', ton: '#5639b4', masa: '#dcd8ec', koyu: '#43289a' },
  rivanol: { ad: 'Rivanol sarısı', zemin: '#f4c91b', yazi: '#241653', ton: '#ffdc55', masa: '#ece6cf', koyu: '#6d5600' },
  metilen: { ad: 'Metilen mavisi', zemin: '#0c5aa6', yazi: '#ffffff', ton: '#1f70c1', masa: '#d3dfeb', koyu: '#0c5aa6' },
  malakit: { ad: 'Malakit yeşili', zemin: '#0a7458', yazi: '#ffffff', ton: '#1c8a6d', masa: '#d1e2dc', koyu: '#0a6b51' },
  eozin:   { ad: 'Eozin pembesi',  zemin: '#c92f5c', yazi: '#ffffff', ton: '#dc4c76', masa: '#eed9df', koyu: '#b02650' },
  iyot:    { ad: 'İyot kahvesi',   zemin: '#7a3a1d', yazi: '#ffffff', ton: '#93502f', masa: '#e6dbd4', koyu: '#7a3a1d' },
};
export const VARSAYILAN_RENK = 'viyole';
export const renkBul = (ad) => RENKLER[ad] || RENKLER[VARSAYILAN_RENK];
