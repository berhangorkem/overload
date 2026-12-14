# Overload

Telefona kurulabilen, kişisel antrenman takip uygulaması. Haftalık programını girer, antrenmanını set set kaydeder, ilerlemeni grafiklerle izlersin. Tüm veriler telefonunda kalır; hesap ya da sunucu yoktur.

## Özellikler

- **Bugün ekranı:** Sadece bugünün planını gösterir. İstersen başka bir günün planını seçebilir ya da sıfırdan boş bir antrenman başlatabilirsin.
- **Antrenman akışı:** Hareketler tek tek, sırayla gelir. Sıra ekranından istediğin harekete atlayabilir, sırayı değiştirebilirsin.
- **Set girişi:** Kilo ve tekrarı artı/eksi düğmeleriyle ya da doğrudan yazarak girersin. Son seferki değerler hazır gelir. İstediğin hareketin başına ısınma setleri ekleyebilirsin; ısınma setleri hiçbir hesaba katılmaz.
- **Ağırlık artırma önerisi:** Hedef tekrarı tamamladığın hareketlerde bir sonraki seferde denemen gereken kilo önerilir.
- **Dinlenme kronometresi:** Bir seti tamamlayınca set arası süre saymaya başlar; ekran kilitlense bile doğru kalır. 3 dakika dolunca sayaç kırmızıya döner ve uygulama açıksa kısa bir bip çalar (Android'de titreşim de).
- **Ekipman çeşitleri ve alternatifler:** Aynı hareketin barbell, dumbbell, makine, smith, kablo ve vücut ağırlığı çeşitleri vardır. Antrenman sırasında tek dokunuşla çeşit değiştirebilir veya başka bir alternatif seçebilirsin. Geniş bir hareket kütüphanesi hazır gelir, kendi hareketlerini de ekleyebilirsin.
- **İlerleme:** Hareketler günlere ya da kas bölgelerine göre listelenir; bölgeler açılır liste halindedir ve aynı hareketin çeşitleri tek başlık altında toplanır. Her satırda son performans ve trend oku vardır. Hareket detayında grafikler (en ağır set, hacim) ve kişisel rekorlar bulunur.
- **Geçmiş:** Antrenmanlar hafta hafta gruplanır; her hafta için programı ne kadar takip ettiğini (ör. 4/5 antrenman) görürsün.
- **Düzenlenebilir program:** Günleri, hareketleri, set ve tekrar hedeflerini istediğin gibi değiştirebilirsin. Değişiklikler geçmiş antrenmanları etkilemez.
- **Yedekleme:** Ayarlar'dan tüm verini JSON dosyası olarak dışa aktarır, tekrar içe aktarabilirsin.
- **Türkçe ve English** arayüz; **çevrimdışı çalışır.**

## Telefona kurulum

Uygulama adresi: https://berhangorkem.github.io/overload/

- **iPhone:** Safari'de adresi aç, Paylaş düğmesine dokun, ardından "Ana Ekrana Ekle"yi seç. Safari sekmesindeki veriler ana ekran uygulamasına taşınmaz; bu yüzden önce kur, sonra kullanmaya başla.
- **Android:** Chrome'da adresi aç, menüden "Yükle" ya da "Ana ekrana ekle"yi seç.

## Verilerin

Tüm antrenman kayıtların yalnızca cihazında saklanır, hiçbir yere gönderilmez. Telefonu değiştirirsen ya da tarayıcı verilerini silersen kayıtlar kaybolabilir; bu yüzden Ayarlar'dan düzenli olarak yedek al. Uygulama, bir hafta yedek alınmadığında seni hatırlatır.

## Geliştirme

Node 22 gerekir.

```sh
npm install
npm run dev          # http://localhost:5173
npm test -- --run    # testler
npm run build        # üretim derlemesi
```

Teknik ayrıntılar için [SPEC.md](SPEC.md) dosyasına bak. `main` dalına yapılan her push, GitHub Actions ile test edilip GitHub Pages'e yayınlanır.

## Ekran görüntüleri

<table>
  <tr>
    <td align="center"><img src="docs/screenshots/today.png" width="220" alt="Bugün"><br>Bugünün planı</td>
    <td align="center"><img src="docs/screenshots/workout.png" width="220" alt="Antrenman"><br>Isınma ve çalışma setleri, dinlenme kronometresi</td>
    <td align="center"><img src="docs/screenshots/rest-alert.png" width="220" alt="Dinlenme uyarısı"><br>3 dakika dolunca uyarı</td>
    <td align="center"><img src="docs/screenshots/alternatives.png" width="220" alt="Alternatifler"><br>Ekipman çeşitleri ve alternatifler</td>
  </tr>
  <tr>
    <td align="center"><img src="docs/screenshots/progress.png" width="220" alt="İlerleme"><br>Bölgelere göre ilerleme, çeşitler tek başlıkta</td>
    <td align="center"><img src="docs/screenshots/progress-chart.png" width="220" alt="Grafik"><br>Hareket grafiği ve rekorlar</td>
    <td align="center"><img src="docs/screenshots/history.png" width="220" alt="Geçmiş"><br>Haftalık geçmiş ve program takibi</td>
    <td align="center"><img src="docs/screenshots/program.png" width="220" alt="Program"><br>Program düzenleme</td>
  </tr>
</table>
