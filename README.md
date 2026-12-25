# Herkül Finans 🐱

Telefon ve tablet için geliştirilmiş, **yerel-öncelikli (offline-first)** kişisel finans, abonelik, taksit ve gelecek birikim/borç projeksiyonu uygulaması.

## Öne Çıkan Özellikler
- **Cihazlar Arası Bağımsız Veri:** Telefon ve tablette veriler tamamen yerel olarak cihazda saklanır; otomatik senkronizasyonla birbirine karışmaz.
- **Gelir & Gider Yönetimi:** Düzenli (aylık tekrarlı) ve tek seferlik gelir-gider kaydı.
- **Abonelik Takibi (TL / USD / EUR):** Aylık, 3 aylık ve yıllık aboneliklerin hem aylık eşdeğerini hem **yıllık toplam yükünü** gösterir.
- **Taksit Takibi:** Kredi kartı ve alışveriş taksitlerinin bitiş takvimi ve kalan borç hesabı.
- **Gelecek Öngörüsü & Yıllık Analiz (v1.1.0+):** Önümüzdeki 3–6–12 ayda aylık ortalama ne kadar birikim veya borç oluşacağını önceden gösterir.
- **Koyu & Açık Tema + Cihaz Bazlı Yedekleme (v1.2.0+):** JSON/CSV yedek alma, geri yükleme ve tablet uyumlu geniş ekran arayüzü.

## Kurulum (Android APK)
1. [Releases](https://github.com/Hrcan/herkul-finans/releases) sayfasından veya Google Drive yedek klasöründen en güncel `.apk` dosyasını indirin.
2. Android cihazınızda dosyayı açıp kurulumu tamamlayın.

## Geliştirme
```bash
npm install
npm run dev
npm run build
npx cap sync android
```
