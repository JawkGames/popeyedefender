# Popeye Defender

## v0.01

İlk sürüm. Paket `com.jawk.popeyedefender`. Yatay 1280 × 720, çevrimli 4480 birimlik dünya, 8 denizci ve 3 can.

Korsan helikopterini vur, düşen denizciyi yakala ve bir adanın üstüne alçal. Kurtarma 500 puan kazandırır. Kaçırmayı tamamlayan helikopter kanatlı piranhaya dönüşür. Tüm denizciler kaybolursa düşmanlar dalga sonuna kadar hızlanır. Her dört dalgada bir mürekkep balığı zeplini gelir.

Sanal kolla yön değiştir ve yüksekliği ayarla. Ateş düğmesini basılı tutabilirsin. Ispanak ekrandaki düşmanları temizler. Işınlanma bazen düşmanın yakınına çıkarır. Tarayıcıda yön tuşları veya WASD, boşluk, B, T, P ve O kullanılır.

## AdMob

| Alan | Kimlik |
| --- | --- |
| appId | ca-app-pub-7983529419004158~8323587692 |
| interstitialId | ca-app-pub-7983529419004158/8403478746 |
| rewardedId | ca-app-pub-7983529419004158/5697424355 |
| rewardedInterstitialId | ca-app-pub-7983529419004158/4464233734 |

Oyun başına bir ödüllü devam hakkı var. Her üçüncü tamamlanan oyundan sonra geçiş reklamı denenir. Geçişler arasında 60 saniye ve ödülden sonra 45 saniye beklenir. Ödüllü geçiş kimliği modülde hazırdır. İçerik sınırı General (G). Tarayıcı ve debug sürümü reklam çağırmadan ödül verir.

Android iş akışı workflow_dispatch ile çalışır. Varsayılan çıktılar debug APK ve imzasız release AAB olur.
