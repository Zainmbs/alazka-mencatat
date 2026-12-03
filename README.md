# Kas Event TK

Aplikasi pencatatan kas bendahara event TK, dipakai di HP sebagai **PWA** (bisa dipasang di layar utama dan dibuka tanpa sinyal).
Tampilan di-host di GitHub Pages; data tetap di Google Sheets lewat API Google Apps Script.

**Cara pasang langkah demi langkah: [PANDUAN-PASANG.md](PANDUAN-PASANG.md)**

## Isi folder
| File | Isi |
|---|---|
| `index.html`, `style.css`, `app.js` | Tampilan dan logika aplikasi |
| `config.js` | Alamat API Apps Script (`API_URL`). Kosong = mode contoh |
| `mock.js` | Server tiruan untuk mode contoh / pengujian |
| `pdf.js`, `lib/` | Pembuat laporan PDF (jsPDF + autotable, lisensi MIT di `lib/LICENSES.txt`) |
| `sw.js` | Service worker: simpan aplikasi di HP supaya bisa dibuka offline. **Naikkan `VERSI` setiap ada perubahan tampilan** |
| `manifest.webmanifest`, `img/` | Nama, ikon jerapah, warna aplikasi |
| `apps-script/Code.gs` | Backend (API JSON). Ditempel ke file `Kode.gs` di Apps Script file Sheets Master |
| `intro.js` | Animasi "Apa yang baru" ±25 detik (sekali tiap versi baru, bisa diputar ulang dari menu Akun) |
| `splash.js` | Layar pembuka beranimasi ±4 detik: wajah jerapah berkedip → lencana → terbang ke logo halaman masuk/kartu saldo (ketuk untuk lewati) |
| `assets/jerapah-bulat.webp` | Gambar jerapah bulat, sumber semua ikon (`img/*-v2*`, `img/jerapah.png`, logo PDF `img/jerapah-pdf.jpg`) |
| `assets/jerapah-asli.png` | Ilustrasi cat air lama (sudah tidak dipakai sejak v2.6, disimpan sebagai arsip) |
| `CLAUDE.md` | Konteks lengkap proyek untuk Claude Code |

## Mencoba tanpa Google (mode contoh)
Jalankan server lokal di folder ini, misalnya `python3 -m http.server 8000`, lalu buka `http://localhost:8000/?mock`.
Semua pengguna memakai PIN `123456`; data contoh hanya disimpan di browser itu.
