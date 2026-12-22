# Rekapin — APK WebView

Shell WebView untuk https://rekapin.sman1bantarujeg.sch.id.
Perubahan pada web langsung tampil di aplikasi tanpa perlu build ulang APK.

## Fitur
- Sesi login tersimpan (cookie WebView di-flush saat pause/page finish)
- Upload file (form Excel/foto) lewat `onShowFileChooser`
- Unduh file via DownloadManager dengan header Cookie (template/export tetap terotorisasi)
- Overlay error + tombol Coba Lagi saat offline, progress bar di atas
- Link luar (domain lain, mailto/tel) dibuka di browser; domain app tetap di WebView
- Tombol back: kembali halaman sebelumnya, double-press untuk keluar

## Build
```bash
cd android && ./build_apk.sh
```
Output: `android/releases/rekapin-<versi>.apk` (minSdk 26 / targetSdk 34, signed `keystore/rekapin.jks`).

Update rilis: naikkan `VERSION_CODE` + `VERSION_NAME` di `build_apk.sh`, jalankan ulang.
Jangan ganti keystore — update tidak bisa terpasang jika tanda tangan berbeda.
