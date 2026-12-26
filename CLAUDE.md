# Popeye Defender

Node 22.12+ ve npm ci kullan. Yerelde HTTP üzerinden aç. npm test için Python 3 ve Playwright Chromium gerekir. Alternatif olarak CHROMIUM_PATH tanımlanabilir.

- js/game.js sabit 60 Hz simülasyon, js/main.js Phaser Canvas, girişler ve menüler. Denge ve reklam kimlikleri js/config.js içinde.
- assets/src PNG sayfalarını değiştirdikten sonra node tools/sprites.mjs çalıştır. Atlas, js/atlas.js, katmanlar, kapak ve simgeyi birlikte kaydet.
- Kayıt öneki pd. Oyun adı 16 dilde aynı kalır.
- Android projesi scripts/hazirla.js ile üretilir. İş akışı sadece elle başlatılır. İmza anahtarı ve derleme çıktısı depoya girmez.
