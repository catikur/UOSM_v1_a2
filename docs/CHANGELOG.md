# Degisiklik gunlugu

Bicim: [Keep a Changelog](https://keepachangelog.com/tr/1.1.0/).
Surumleme: uygulama surumu `package.json`'da, veri surumu
`data/meta.json` → `dataVersion` alanindadir.

## [2.2.1] — 2026-12-07

Veri surumu: `2024.04.30+3`.

### Duzeltildi (klinik kural)

- FDG **Tani** ICD listesi daraltildi. 2.2.0'daki `C00-C32` araligi, listede
  olmamasi gereken C15, C16 ve C18-C21'i de kabul ediyordu. Yeni liste yalnizca
  acikca sayilan kodlar: `C00-C14`, `C17`, `C22-C25`, `C32`, `C34`, `C37`, `C38`,
  `C49`, `C71`, `C74`, `C80`, `D48.9`.

## [2.2.0] — 2026-12-07

Veri surumu: `2024.04.30+2`.

### Degisti (klinik kural)

- FDG PET/BT **Tani** amaci artik yalnizca su ICD-10 kodlarinda kabul ediliyor:
  `C00-C32`, `C34`, `C37`, `C38`, `C49`, `C71`, `C74`, `C80`, `D48.9`
  (klinik ekibin talebi). Liste disindaki kodlarda kitle boyutu sorulmadan
  **kapsam disi** sonucu ve gerekcesi gosterilir. Evreleme, yeniden evreleme
  ve tedavi yaniti akislari bu kisitlamadan etkilenmez.

### Eklendi

- `icdStartsWith` kosulunda kategori araligi (`"C00-C32"`, iki uc dahil).
  Dogrulayici gecersiz onek/araligi `P-02` ile yakalar; belgede
  "araligindaysa" olarak gosterilir.
- 4 yeni test (toplam 87).

## [2.1.0] — 2026-12-06

### Kaldirildi

- Arayuzdeki sabit gelistirici imzasi (doktor adi; giris ekrani ve alt bilgi).
  `meta.app.author` alani veriden ve semadan cikarildi; bir test, depodaki
  hicbir dosyada doktor adi/bas harfleri kalmadigini denetler. Ayni imza
  README'den ve `legacy/` altindaki orijinal HTML'den de cikarildi (orijinalde
  satir numaralari korundu).

### Duzeltildi

- Bir kopyada `data/meta.json` degistirilmis ama `index.html` yeniden
  derlenmemisti; eski ad ekranda kaliyordu ve asagidaki test hatasi
  yuzunden surukleme denetimi bunu yakalayamiyordu.
- Testler `index.html`'i yerinde yeniden yaziyordu; bu da bayat bir derlemeyi
  sessizce "duzeltip" surukleme denetimini sonraki kosularda etkisiz kiliyordu.
  Derleme cekirdegi (`scripts/lib/build-core.mjs`) artik dosya yazmiyor.
- ICD girisi: ondalik virgul kabul ediliyor (`C50,9` → `C50.9`), noktasiz alt
  kod kanonik bicime getiriliyor (`C509` → `C50.9`); kod eslestirmeleri nokta
  yazimindan bagimsiz.
- Calisma zamani tazeleme: eski bir `bundle.json` gomulu veriyi geriye
  alabiliyor, bozuk bir paket uygulamayi kirabiliyor ve yeni veri kullanicinin
  yarim kalan degerlendirmesini sifirliyordu. Uc durum da giderildi.
- `Wizard.choose` gecersiz secimde geri alma gecmisine bos adim yaziyordu.
- Tema: sistem tercihi ilk acilista kalici olarak kaydediliyordu; artik yalnizca
  kullanici dugmeye basinca kaydediliyor, aksi halde sistem ayari izleniyor.
- Gelistirme sunucusu: onek karsilastirmasi yuzunden kardes klasorlere
  cikilabiliyordu, `.git` gibi gizli dosyalari sunuyordu, bozuk bir adreste
  cokuyordu ve tum ag arayuzlerinden erisilebiliyordu.
- Giris ekraninda `<button>` icindeki `<h1>` (gecersiz HTML) kaldirildi.

### Eklendi

- Parmak izli Icerik Guvenlik Politikasi (CSP) ve `no-referrer`.
- CI is akisina zaman asimi siniri.
- 12 yeni test (toplam 83).

## [2.0.0] — 2026-09-21

Tek dosyalik prototipten veri odakli, test edilen bir projeye gecis.

### Eklendi

- `data/*.json`: klinik bilginin tamami veriye tasindi; karar agaci saf veri.
- `schema/*.json` ve bagimliliksiz sema dogrulayicisi.
- `scripts/validate.mjs`: sema + dosyalar arasi capraz referans denetimi
  (kod kumeleri, dugum atiflari, parametreler, ikonlar, SUT atiflari,
  erisilemeyen kurallar).
- `scripts/build.mjs`: tek dosyalik, kendi kendine yeten `index.html`;
  yeniden uretilebilir derleme ve `--check` ile surukleme denetimi.
- `scripts/gen-docs.mjs`: `docs/klinik-kurallar.md` ve `docs/icd-kodlari.md`
  veriden uretilir (Mermaid akis semalari dahil).
- `scripts/fetch-sources.mjs`: resmi kaynak izleme, gurultu normallestirme.
- `scripts/check-updates.mjs`: tek sayfalik guncellik raporu.
- 64 test (`node:test`), 15'i gerileme testi.
- GitHub Actions: CI, Pages yayini, haftalik SUT kaynak izleme.
- Calisma zamani veri tazeleme: acilista gomulu anlik goruntu, arka planda
  `bundle.json` kontrolu, daha yeni surum varsa sicak degistirme.
- Koyu tema, klavye gezinmesi (1-9 / Backspace / Esc), canli bolge
  duyurulari, sonuc ozetini panoya kopyalama, yazdirma duzeni.
- PWA manifesti (veriden uretilir).

### Degisti

- Tailwind CDN yerine tasarim belirtecli el yazimi CSS; webfont kaldirildi.
  `index.html` artik disariya hicbir istek atmiyor.
- Ayni kurum sorusunu soran 6 dugum tek parametrik dugume indi;
  4 tedavi-araligi dugumunun 3'u tek parametrik dugume indi.
- Geri alma, adim kimligi yerine tam durum anlik goruntusu kullaniyor.

### Duzeltildi

Tam liste ve dogrulama: [`duzeltmeler.md`](./duzeltmeler.md).

- **H-01** Yatakli radyonuklid tedavi unitesi olan ozel hastane, PSMA tedavi
  planlamasinda yanlislikla reddediliyordu.
- **H-02** Kurum basamagi iki kez soruluyor, celiskili cevap kabul ediliyordu.
- **H-03** Kemik PET hizli secimindeki "Prostat (C61)" tusu her zaman
  "odenmez" veriyordu.
- **H-04** "PSA Yuksekligi" kisayolu R39.1 (idrar yapma guclugu) koduna
  bagliydi; R97.2 olmali.
- **H-05** Beyin PET ve DOTATATE hicbir ICD dogrulamasi yapmiyordu.
- **H-06** Gizlenen secenek, elle numaralandirmada bosluk birakiyordu.
- **H-07** Onkolojik olmayan `M95` kodu FDG listesindeydi (isaretlendi).
- **T-01** Kullanici girdisi kacirilmadan `innerHTML`'e enterpole ediliyordu.
- **T-02** Geri alma ICD/kurum durumunu geri sarmiyordu.
- **T-03** Sonuc nesnesi dugum arama tablosuna anahtar olarak veriliyordu.
- **T-04** Dogrulama hatasi icin `alert()` kullaniliyordu.
- **T-05** `user-scalable=no` yakinlastirmayi engelliyordu (WCAG 1.4.4).
- **T-06** Uretimde Tailwind CDN derleyicisi calisiyordu.
- **T-07** Tanimsiz/gecersiz CSS siniflari (`hide-scrollbar`,
  `shadow-current/30`, eksik `danger:hover`).
- **T-08** Bozuk SVG yollari (giris sembolu, `refresh` ikonu).
- **T-09** Giris ekrani klavyeyle acilamiyordu.
- **T-10** PWA ust verisi vardi ama manifest yoktu.
- **T-11** Koyu tema yoktu.
- **T-12** Klinik bilgi kodun icine gomuluydu.

## [1.0.0]

Tek dosyalik ilk surum. `legacy/pet_ct_sgk_uygunluk_rehberi.original.html`
icinde degistirilmeden saklaniyor.
