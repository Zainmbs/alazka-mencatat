# Panduan pasang Kas Event TK versi PWA

Ada 3 bagian: **A. Apps Script** (server data), **B. GitHub Pages** (tempat aplikasi), **C. HP** (pasang di layar utama).
Kerjakan berurutan. Kira-kira 20 menit.

> Data tetap di Google Sheets yang sama. Tidak ada data yang dipindah atau dihapus.

---

## A. Apps Script (dikerjakan pemilik file Sheets Master)

1. Buka file Google Sheets **Master** → menu **Ekstensi** → **Apps Script**.
   Kalau login lebih dari satu akun Google, pakai jendela **Incognito** dan login dengan akun pemilik file.
2. Di kiri, klik **Kode.gs**. Tekan `Ctrl+A` lalu `Delete` (isi lama dihapus).
3. Buka file [`apps-script/Code.gs`](apps-script/Code.gs) di GitHub → klik tombol **Copy raw file** (ikon dua kotak) → kembali ke Apps Script → `Ctrl+V` → klik ikon **Simpan** (disket).
4. File **Index** di kiri sudah tidak dipakai: klik titik tiga di sebelahnya → **Hapus**.
5. Di bagian atas, pilih fungsi **setup** → klik **Jalankan**. Bila diminta izin: **Tinjau izin** → pilih akun → **Lanjutan** → **Buka … (tidak aman)** → **Izinkan**.
6. Di bawah muncul **Log eksekusi**. Catat 3 baris PIN awal, misalnya:
   ```
   Umma Rei: 123456
   Umma Azka: 654321
   Administrator: 112233
   ```
   PIN ini hanya muncul sekali. Berikan ke masing-masing orang lewat pesan pribadi, jangan di grup.
7. Klik **Terapkan** (kanan atas) → **Deployment baru**.
   - Klik ikon gerigi di samping "Pilih jenis" → **Aplikasi web**.
   - Deskripsi: `API PWA`
   - **Jalankan sebagai: Saya** (akun pemilik)
   - **Siapa yang memiliki akses: Siapa saja**
   - Klik **Terapkan** → salin **URL aplikasi web** (berakhiran `/exec`).
8. Cek: tempel URL tadi di browser. Harus tampil tulisan seperti `{"ok":true,"app":"Kas Event TK API","versi":2}`.
9. Link lama (versi sebelum PWA) sudah tidak dipakai: **Terapkan** → **Kelola deployment** → pilih deployment lama → **Arsipkan**.

> Kenapa "Siapa saja"? Aplikasi sekarang dibuka dari GitHub, bukan dari Google, jadi login akun Google tidak bisa dipakai.
> Penggantinya: **PIN pribadi** per orang, dan setelah **5 kali PIN salah, akun dikunci 15 menit**.
> Kalau pilihan "Siapa saja" tidak muncul (akun kantor/Google Workspace), pakai akun Gmail pribadi untuk file Master.

---

## B. GitHub Pages

1. Buka repo **alazka-mencatat** di GitHub → buka file **config.js** → klik ikon **pensil** (Edit).
2. Isi alamat dari langkah A.7 di antara tanda kutip:
   ```js
   API_URL: 'https://script.google.com/macros/s/XXXXXXXX/exec'
   ```
   Klik **Commit changes…** → **Commit changes**.
3. Ubah repo jadi publik (GitHub Pages gratis hanya untuk repo publik):
   **Settings** → **General** → paling bawah **Danger Zone** → **Change visibility** → **Change to public** → ikuti konfirmasinya.
   Repo hanya berisi kode dan gambar jerapah. PIN, nama murid, nomor WA, dan uang tetap di Google Sheets.
4. **Settings** → **Pages** (menu kiri) → bagian **Build and deployment**:
   Source **Deploy from a branch** → Branch **main** dan folder **/ (root)** → **Save**.
5. Tunggu 1–2 menit, lalu muat ulang halaman Settings → Pages. Muncul alamat:
   **https://zainmbs.github.io/alazka-mencatat/**

---

## C. Di HP (Umma Rei, Umma Azka, Administrator)

**Android (Chrome)**
1. Buka **https://zainmbs.github.io/alazka-mencatat/** di aplikasi **Chrome**.
   Kalau link diketuk dari WhatsApp, link terbuka di "browser WhatsApp". Ketuk **⋮** → **Buka di Chrome** dulu.
2. Ketuk menu **⋮** → **Tambahkan ke layar utama** → pilih **Instal** (JANGAN *Buat pintasan*) → **Instal**.
   Di sebagian HP, menunya langsung bernama **Instal aplikasi**.
3. Buka ikon jerapah **Kas TK** di layar utama. Kalau benar terinstal, **tidak ada kolom alamat (URL)** di atas, tampil penuh seperti aplikasi biasa.

> **Masih terlihat URL?** Berarti yang terpasang hanya *pintasan*. Tekan lama ikonnya → **Hapus**, lalu ulangi langkah 1–2 dan pastikan memilih **Instal**.
> Ikon hasil instal biasanya juga muncul di **daftar semua aplikasi** (laci aplikasi), bukan hanya di layar utama.

**iPhone (Safari)**
1. Buka alamat yang sama di **Safari** (harus Safari).
2. Ketuk tombol **Bagikan** (kotak dengan panah ke atas) → **Tambah ke Layar Utama** → **Tambah**.

**Hak akses**
| Nama di layar login | Bisa apa |
|---|---|
| Umma Rei | Semua fitur |
| Umma Azka | Melihat data, laporan, riwayat koreksi, dan kirim WA tagihan. Tidak ada menu Master, tidak bisa catat/koreksi transaksi |
| Administrator | Semua fitur |

Menu **Akun** (lingkaran berisi inisial nama di kanan atas) ada untuk semua orang: ganti PIN, tema, keluar.

**Masuk pertama kali**
1. Ketuk nama sendiri → ketik PIN awal → **Masuk**.
2. Muncul "Ganti PIN awal" → isi PIN lama (PIN awal), PIN baru 6–8 angka, ulangi → **Simpan PIN baru**.
   Bisa juga nanti dari menu **Akun** (lingkaran inisial di kanan atas) → **Ganti PIN saya**.

Setelah masuk, HP tetap dalam keadaan masuk selama 180 hari (tidak perlu ketik PIN setiap kali).

---

## Tanpa sinyal (offline)

- Aplikasi tetap bisa dibuka dan menampilkan **data terakhir** (ada tanda "Offline · data jam …" di kanan atas).
- **Catat transaksi** dan **koreksi** tetap bisa. Barisnya bertanda **"Belum terkirim"** dan di kiri bawah ada tanda "*n* menunggu sinyal".
- Begitu ada sinyal dan aplikasi dibuka, semuanya **terkirim otomatis** ke Google Sheets. Tidak akan tercatat dobel.
- Yang wajib online: masuk (login), ganti PIN, ubah Master Event / Wali Murid, dan pengaturan.
- Jangan "Hapus data situs" atau uninstall aplikasi saat masih ada yang "menunggu sinyal". Data yang belum terkirim akan ikut terhapus.

---

## Kalau ada masalah

| Masalah | Yang dilakukan (di editor Apps Script: pilih fungsi → **Jalankan**) |
|---|---|
| Lupa PIN | Jalankan `resetPinUmmaRei`, `resetPinUmmaAzka`, atau `resetPinAdministrator`. PIN baru muncul di Log eksekusi. |
| "Terlalu banyak PIN salah" | Tunggu 15 menit, atau jalankan `bukaKunci`. |
| HP hilang / dipinjam orang | Jalankan `keluarkanSemua` (semua HP harus masuk ulang), lalu ganti PIN. |
| Ganti nama atau hak akses pengguna | Ubah `nama` / `peran` di daftar `USERS` di baris atas Code.gs (`id` jangan diubah) → Simpan → **Terapkan → Kelola deployment → pensil → Versi: Versi baru → Terapkan**. |
| Muncul "Versi baru tersedia" | Ketuk **Muat ulang**. |
| Terlihat kolom alamat (URL) di atas | Yang terpasang baru pintasan. Lihat bagian C: hapus ikon, pasang ulang dengan **Instal**. |
| "Tidak bisa terhubung ke server" padahal ada sinyal | Cek URL di `config.js` sama dengan URL /exec di langkah A.7, dan deployment-nya "Siapa saja". |

## Memperbarui aplikasi di kemudian hari

- **Ubah Code.gs**: tempel kode baru → Simpan → **Terapkan → Kelola deployment → pensil → Versi: Versi baru → Terapkan**. Link /exec tidak berubah.
- **Ubah tampilan** (index.html, app.js, style.css, gambar): upload ke GitHub, dan **naikkan angka `VERSI` di `sw.js`** (misalnya `kas-v1` → `kas-v2`). Tanpa itu, HP tetap memakai versi lama.
