# Roadmap

## İstenen dört sınırlı düzeltme
- [x] Masaüstü yatay başlık, geniş ana alan, maç kartı ve üçlü özet düzeni.
- [x] Mobilde dört ana sekmeyi alt menüye topla ve haftanın oyuncusunu taşmadan göster.
- [x] Kısa konum başlığından adres, yönetici notu ve Google Maps penceresini aç.
- [x] Mevcut not alanını maç konum ayarlarına bağla; veritabanını değiştirme.

- [ ] Oyuncu kimliğine bağlı kalıcı fotoğraflar, eski fotoğrafların taşınması ve yalnızca yönetici yüklemesi.
- [ ] Tüm oyuncu görünümlerinde ortak avatar, 400×400 kare kırpma ve doğrulama.

- [x] Fotoğrafları galeride göster ve büyük görüntülemeyi bağla; yüklemeyi temizle.
- [x] Yönetici Gol Krallığı ve maç bazlı Puanlar ekranlarını tamamla.
- [x] Galeri, sıralamalar ve ana sayfa için canlı yenilemeyi bağla.
- [x] Fotoğraf yüklemesindeki "Geçersiz tür" hatasını düzelt ve gerçek fotoğrafla doğrula.
- [x] Testleri ve gerçek kullanım kontrollerini tamamla; değişiklikleri kaydet.
- [x] Yönetici kadrosunda kişi adını düzenleme.
- [x] Kişiye tıklayarak profil fotoğrafı yükleme ve kadroda gösterme.
- [x] Sıradaki maç için saatlik hava şeridi, animasyonlu pencere ve deneme temalarını ekle.
- [x] Hava seçim kurallarını test et ve masaüstü/mobil kullanımını doğrula.
- [ ] Yönetici için dokunmatik sürükle-bırak kadro ekranı ve atomik yer değiştirme kaydı.
- [ ] Herkesi yedeğe alma, otomatik dengelemeyi engelleme ve hata durumunda geri dönüş testleri.
- [ ] Gerçek yönetici kullanımı, mobil kontrol ve değişiklikleri kaydetme.
- [ ] Maç başına güvenli kaptan linkleri, ayarlanabilir diziliş ve tercih aşaması.
- [ ] Canlı kaptan draftı: yazı-tura, dönüşümlü mevki seçimi, süre aşımı ve otomatik kadro kaydı.
- [ ] Draft kuralları, iki kaptanlı gerçek kullanım ve mobil görünüm testleri.

## Midnight Navy & Tangerine tasarımı
- [ ] Tüm arayüzün lacivert/turuncu renklerini ve ortak kart/buton stilini uygula.
- [ ] Masaüstü ana sayfa, yatay maç kartı, üçlü özet ve mobil mini kadroyu tamamla.
- [ ] Üyeliksiz profil, sabit mobil menü ve tüm sayfa yerleşimlerini kontrol et.
- [ ] Gerçek sayfa gezinmesini, mobil/masaüstü görünümünü ve mevcut testleri doğrula.

## Yeni görünüm ve bildirimler
- [x] Bağlantıdaki genel Firebase web ayarlarını zil ve panel ekranına güvenli şekilde bağla.
- [x] İstenen yatay ana alan, canlı kadro, maç notu ve MVP/son maç özetleri.
- [x] Kompakt başlık, zil, yeni mobil sekmeler ve konum bağlantısı.
- [x] PIN korumalı duyuru gönderme, özel cihaz kayıtları ve FCM gönderimi.
- [x] iOS PWA izin/kayıt ve Android Capacitor token bağlantısı; eksik dış ayarları açıkça göster.
- [x] Üç hedefli test; gerçek PIN girişinden duyuru gönderme ve zil menüsünde okuma; mobil/masaüstü taşma kontrolü.
- [ ] Gerçek telefona bildirim teslimi: Firebase Include web push alanları ve mevcut Android APK’nın native Firebase yapılandırması gerekiyor.

## Telefon bildirimi ve duyuru yönetimi
- [x] Eksik Android bildirim desteğini çağırmadan kontrol et ve Chrome’da açma seçeneği sun.
- [x] PIN korumalı duyuru silme ve onay penceresi ekle.
- [x] Mobil alt menüde Saha yerine Puan Tablosu göster.
- [ ] APK üzerinden gerçek teslim: Android kaynakları ve eşleşen Firebase dosyası hazır; Android Studio derlemesi ve gerçek telefon kontrolü bekleniyor.

## Yüklenen Android paketi
- [x] Eksik PushNotifications eklentisini bağla, Capacitor sürümlerini eşleştir ve Android bildirim iznini ekle.
- [x] Paket kimliğini koru, temiz kaynak ZIP ve Türkçe kurulum yönergelerini hazırla; siteyi değiştirme.
- [x] Yüklenen google-services.json dosyasını paket ve Firebase projesiyle doğrula; yeni kaynak ZIP'e ekle.
- [ ] APK derlemesi ve telefona teslim: Android Studio ile derleme ve cihaz kontrolü gerekiyor.

## Alan adi sonrasi Android paketi
- [x] Android kaynak ve senkronize adresini bazirsaha.app olarak guncelle; Firebase ve uygulama kimligini koru.
- [x] Surumu artir ve v3 kaynak ZIP ile kurulum adimlarini hazirla.
- [ ] Yeni APKyi derleme ve telefonda uygulama icinde acilisi dogrulama: Android Studio ve fiziksel telefon gerekiyor.

## Oyuncu başarımları
- [ ] Mevcut verilerle 11 rozet ve güvenli, hafif katılım sayısı okuması.
- [ ] Profilde ortak Başarımlar grid'i ve iki sıralamadan görüntüleme penceresi.
- [ ] Mobil görünüm, hesaplama ve salt-okunur kullanım doğrulaması.
