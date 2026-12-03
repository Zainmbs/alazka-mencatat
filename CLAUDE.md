# Kas Event TK — konteks proyek untuk Claude Code

Dokumen ini merangkum seluruh diskusi awal (dibuat di Claude chat, Nov–Des 2026) supaya pekerjaan bisa dilanjutkan tanpa mengulang. Baca seluruhnya sebelum mengubah kode.

## Tentang pengguna & aplikasi
- Pemilik: Muhammad Zainal Arifin (IT SPV, Oracle functional — bukan developer front-end). **Selalu jawab dalam Bahasa Indonesia**, langkah setup sesederhana mungkin, jelaskan klik-demi-klik.
- Pengguna utama: istrinya ("Umma Rei Haifa Cantik"), bendahara **event-event TK** di sekolah anaknya (bukan bendahara sekolah). Total ±60 murid, bisa bertambah. Maksimal 3 orang yang boleh akses (daftar `USERS` di atas Code.gs, `id` tidak boleh diubah karena PIN/sesi disimpan per id): **Umma Rei** (id `umma`, peran `penuh`), **Mami Azka** (id `admin`, peran `lihat`), **Administrator** (id `zainal`, yaitu Bang Modjaer, peran `penuh`). Nama diganti 2026-12-01; sebelumnya Umma/Zainal/Admin.
- Aplikasi dipakai di **HP**. UI berbahasa Indonesia, teks singkat, ramah.

## Arsitektur (versi PWA, dibuat 2026-12-01 di branch `pwa`)
Versi lama (UI di Apps Script `Index.html`, cek `EMAIL_IZIN`, PIN bersama) ada di commit `7bfd8dc`.
- **Frontend PWA** di root repo, di-host **GitHub Pages** (`https://zainmbs.github.io/alazka-mencatat/`), tanpa library/build:
  - `index.html` (markup), `style.css` (tema), `app.js` (semua logika UI, ES5 gaya lama: fungsi global + `onclick` inline), `config.js` (`KAS_CONFIG.API_URL`), `mock.js` (server tiruan, dimuat dinamis), `sw.js`, `manifest.webmanifest`, `img/` (hero/head/banner dari base64 lama + ikon 192/512/maskable/apple/favicon dari `assets/jerapah-asli.png`).
  - `API_URL` kosong atau URL berisi `?mock` → **mode contoh** (`mock.js`, localStorage `kas_mock6`, PIN semua pengguna `123456`, meniru token/kunci/anti-dobel, dan menolak saat `navigator.onLine` false).
- **Backend** `apps-script/Code.gs` (bound ke Sheets Master) = **API JSON**: `doPost(e)` menerima body text/plain berisi JSON `{action, token, data, reqId}` dan selalu membalas `{ok, result}` atau `{ok:false, error, code}` (code: `AUTH`, `PIN`, `LOCKED`). `doGet` = cek kesehatan. Deploy: *Jalankan sebagai: Saya* + *Akses: Siapa saja*.
  - Aksi tanpa token: `users`, `login {user,pin}` (balas `{token,user,mustChange,data}`). Dengan token: `logout`, `gantiPin {lama,baru}`, `riwayatKoreksi` (isi Log Koreksi, 300 terakhir), `load`, `saveSiswa`, `saveSiswaBulk`, `saveEvent`, `saveTransaksi`, `deleteTransaksi`, `saveSetting {nama}`.
  - **PIN per pengguna**: Script Property `PIN_<id>` = `salt$hash` (SHA-256 berulang 200x). PIN awal acak 6 angka dibuat `setup()` dan ditulis ke Log eksekusi; `PINAWAL_<id>`=1 → aplikasi meminta ganti. PIN baru wajib 6–8 angka.
  - **Kunci**: CacheService `salah_<id>` / `kunci_<id>`; tiap 5x salah → kunci 15 menit (per pengguna).
  - **Sesi**: token acak 64 hex, disimpan sebagai `TOK_<sha256(token)[:40]>` = `{u, exp}` (180 hari). Ganti PIN mencabut token lain milik pengguna itu. Token kedaluwarsa dibersihkan saat login.
  - **Anti-dobel antrean offline**: `REQ_LOG` (250 reqId terakhir); reqId sama → `{partial:true, dup:true}` tanpa menulis.
  - Fungsi editor: `setup`, `resetPinUmmaRei/MamiAzka/Administrator`, `bukaKunci`, `keluarkanSemua`.
  - **Peran**: `lihat` ditolak server (code `ROLE`) untuk `AKSI_UBAH` (saveSiswa, saveSiswaBulk, saveEvent, saveTransaksi, deleteTransaksi, saveSetting); boleh load, riwayatKoreksi, gantiPin, logout. Respons load menyertakan `me` (nama/sapaan/peran terbaru) yang dipakai aplikasi menggantikan `kas_user`. Di aplikasi `bisaUbah()` menyembunyikan menu Master, tombol +, Koreksi, Catat pembayaran. Menu **Akun** (tombol inisial kanan atas) untuk semua: hak akses, tema, pasang aplikasi, muat ulang, ganti PIN, keluar.
  - Kolom **Oleh** (nama pengguna) ditambahkan di akhir tabel transaksi (kolom L di sheet event, kolom T di Ringkasan bagian luar event; judul ditambah otomatis via `hdrOleh_`). Log Koreksi kolom "Oleh" kini berisi nama pengguna, bukan email.
- **Offline**: `sw.js` cache app shell (cache-first, `config.js` network-first, font Google stale-while-revalidate). Data terakhir disimpan di IndexedDB (`kas-event-tk`/`kv`, kunci `data`), antrean di kunci `queue`. `saveTransaksi` & `deleteTransaksi` (koreksi) selalu lewat antrean (`enqueue` → `flush` satu per satu, berhenti saat tidak ada sinyal, coba lagi saat `online`/buka aplikasi/tiap 20 dtk). Baris sementara punya `_req` (tampil "Belum terkirim"), gagal ditolak server → `_fail` (Coba lagi / Batalkan). Aksi lain wajib online (`call()`).
- **Setiap perubahan frontend wajib menaikkan `VERSI` di `sw.js`** (sekarang `kas-v7`), kalau tidak HP tetap memakai cache lama. Muncul banner "Versi baru tersedia → Muat ulang".
- **Jangan pernah menulis PIN/email/nomor WA asli ke repo** (repo akan publik untuk GitHub Pages).
- Update backend = tempel ulang Code.gs → Terapkan → Kelola deployment → pensil → **Versi baru** (link /exec tetap). Panduan klik-demi-klik untuk user: `PANDUAN-PASANG.md`.

## Data (Google Sheets)
Kolom dibaca **berdasarkan judul kolom** (`findTable_` mencari baris judul di 20 baris pertama) — layout bebas, ada judul/subjudul di atas tabel.

**File Master** (tempat script):
- Sheet `Master Event`: `Evt id | Nama Event | Tanggal Mulai | Tanggal Selesai | Kebutuhan Budget | Iuran per Anak | Kategori | Catatan`. Baris berisi "Total" di kolom Nama Event = akhir tabel (event baru disisipkan di atasnya). Kategori: `Bulanan` atau `Sekali Bayar`. ID format `Ev-0001`.
- Sheet `Wali Murid`: `Name id | No | Kelas | Nama Wali Murid | Nama Murid | No WA | Aktif`. ID format `TK001`. `No WA` & `Aktif` ditambah otomatis bila belum ada. Aktif kosong = aktif; "Tidak" = nonaktif.

**File Transaksi** ("Kas Event TK - Transaksi", dibuat otomatis oleh `setup()`, ID di Script Property `TRX_ID`):
- Sheet `Ringkasan`: kolom A–J rekap per event (pakai rumus ke sheet event), lalu baris "Kas di luar event" & TOTAL. **Transaksi di luar event** dicatat mulai **kolom L** baris 4: `Trx id | Tanggal | Keterangan | Kategori | Pemasukan | Pengeluaran | Nota | Dibuat | Oleh`.
- 1 sheet per event (nama = nama event; `A1` judul, `B2` = Evt id untuk pemetaan, total di baris 2, header baris 4, data mulai baris 5): `Trx id | Tanggal | Keterangan | Kategori | Name id | Nama Murid | Periode | Pemasukan | Pengeluaran | Nota | Dibuat | Oleh`. Kolom Periode format teks `yyyy-MM` (iuran bulanan, 1 baris per bulan).
- Sheet `Log Koreksi`: jejak setiap transaksi yang dikoreksi (waktu, email, alasan, isi baris).
- Trx id berurutan global `TRX-00001` (Script Property `TRX_SEQ`). Peta Evt id → nama sheet di-cache di Script Property `EVMAP`.
- Folder Drive "Nota Kas Event TK" (Script Property `FOLDER_ID`) untuk foto nota (dikompres di HP ke JPEG maks 1280 px).

## Aturan bisnis yang sudah disepakati
- **Iuran Bulanan**: iuran per anak per bulan, dari bulan Tanggal Mulai s.d. Tanggal Selesai.
  - **Nunggak** = ada bulan yang **sudah lewat** (< bulan berjalan) belum lunas → merah.
  - **Belum bayar [bulan]** = bulan-bulan lalu lunas, hanya bulan berjalan belum → kuning.
  - **Lancar** = lunas s.d. bulan berjalan → hijau. Sebelum event mulai, bulan pertama dianggap bulan berjalan.
  - Bayar beberapa bulan sekaligus → pilih bulan (chip), nominal otomatis.
- **Iuran Sekali Bayar**: Lunas / Sebagian / Belum.
- **Koreksi**: hanya memilih transaksi yang ada, **dibatalkan utuh** (tidak bisa sebagian), barisnya **dihapus** dari sheet, wajib alasan, dicatat di `Log Koreksi`. Ada opsi "Koreksi & input ulang yang benar" (form terisi data lama).
- Daftar **pilih koreksi** menampilkan **nama murid (kelas)** sebagai judul + "Iuran <bulan> · event · tanggal", Trx id kecil di bawah; bisa dicari nama/kelas/wali/keterangan/Trx id (permintaan user 2026-12-01).
- **Laporan PDF** (menu Laporan, semua peran termasuk Mami Azka): pilih event (atau semua / di luar event) + periode (Bulan ini s.d. hari ini, Bulan lalu, Pilih bulan, Pilih tanggal). Dibuat di HP oleh `pdf.js` dengan jsPDF 4.2.1 + jspdf-autotable 5.0.9 (`lib/`, MIT, dimuat saat dipakai dan di-cache SW → bisa offline). Isi: kepala (logo jerapah, nama, event, periode), ringkasan 4 kotak (saldo awal/pemasukan/pengeluaran/saldo akhir) + 1 kalimat, budget (bila 1 event), pemasukan (iuran digabung per event: jumlah anak & bulan), pengeluaran per transaksi + kolom Nota + batang "dipakai untuk" per kategori, status iuran per tanggal akhir (`calc(ev, asOf)`), opsional nama anak belum lunas & lampiran rekap per anak per bulan. Bagikan lewat `navigator.share({files})` (ketukan kedua di lembar "PDF siap", karena HP mewajibkan share dari ketukan langsung); cadangan: unduh lalu kirim manual di WA. Font Helvetica bawaan: teks non-Latin/emoji dibuang (`bersih()`).
- **Riwayat koreksi** (link "Riwayat" di tab Event, di layar pilih koreksi, dan tombol di Master): isi sheet Log Koreksi lewat aksi API `riwayatKoreksi`, terbaru di atas, nominal dicoret, alasan, "Dikoreksi <waktu> oleh <nama>"; koreksi yang masih antre tampil "Belum terkirim". Disimpan di IndexedDB kunci `riwayat` (diambil di latar belakang tiap buka aplikasi) supaya bisa dilihat offline.
- Kategori pemasukan: Iuran, Donasi, Sisa kas sebelumnya, Lainnya. Pengeluaran: Konsumsi, Dekorasi, Kostum, Hadiah, Transport, Sewa, Cetak, Sosial, Lainnya.
- Form transaksi: pilih Event (atau "Di luar event") → Kategori → **Kelas** (diingat) → Nama murid.
- Pesan WA ke grup dengan parameter: Belum bayar + Nunggak / Nunggak saja / Belum bayar saja / Semua murid (dengan "lunas s.d."), filter kelas, teks bisa diedit, kirim via `wa.me/?text=`.
- Simpan/koreksi transaksi bersifat **optimistic** lewat antrean offline (layar langsung berubah, server menyusul; ditolak server → tanda merah + "Coba simpan lagi"/"Batalkan"). Server mengembalikan respon ringan `{partial:true, tx:[...]}` untuk aksi transaksi.
- Login: pilih nama (Umma/Zainal/Admin) + PIN pribadi. Sapaan di Ringkasan memakai `sapaan` pengguna (Umma: "Umma Rei Haifa Cantik ✿").

## Desain UI
- Tema default **Savana** (diambil dari ilustrasi jerapah cat air milik user, `assets/jerapah-asli.png`): latar krem `#fbf5e6`, aksen kuning `#f2b03d` + teks cokelat `#4a3320`, kartu berbingkai krem, font **Nunito**. Tema lain yang boleh dipilih: Peach, Lavender, Mint (tema Gelap dan maskot lain **sudah dihapus atas permintaan user**). Maskot **hanya jerapah**.
- Halaman login: banner ilustrasi jerapah. Ringkasan: sapaan "Selamat pagi/siang/sore/malam, **Umma Rei Haifa Cantik** ✿", kartu saldo dengan wajah jerapah, grafik donat (pengeluaran per kategori), pie (sumber dana), garis (tren bulanan), KPI iuran & budget, kartu per event.
- Menu bawah berlabel (model lekukan + gelembung, lihat Status PWA): Ringkasan, Event, Iuran, Laporan, Master.
- Warna kategori grafik sudah divalidasi (CVD-safe); hijau = pemasukan, merah = pengeluaran di semua tema.

## Status PWA (Opsi B) — per 2026-12-01
- Repo GitHub: **Zainmbs/alazka-mencatat** (dulu kas-event-tk, diganti nama 2026-12-01; riwayat dibuat ulang jadi 1 commit dengan identitas lokal Zainmbs + email noreply, supaya email kantor tidak ikut publik). Folder lokal tetap `~/projects/kas-event-tk`; nama IndexedDB `kas-event-tk` sengaja tidak diubah.
- Keputusan user: pengguna ketiga = **Admin**; hosting = **repo publik + GitHub Pages**; offline = **lihat data terakhir + catat/koreksi antre**.
- Selesai di branch `pwa` dan lulus uji: frontend PWA di Chromium mode Mock 390×844 (login per pengguna, kunci 5x salah, simpan online, buka offline dari cache, antre 3 catatan termasuk iuran 2 bulan + koreksi, terkirim otomatis saat online tanpa dobel, gagal server, ganti PIN, keluar, token dicabut) dan logika PIN/sesi/anti-dobel Code.gs di Node dengan tiruan layanan Google.
- **Per 2026-12-01 09.55: sudah live.** Repo publik, GitHub Pages aktif di `https://zainmbs.github.io/alazka-mencatat/`, `config.js` berisi URL /exec (diisi user lewat web GitHub). API menjawab `doGet` versi 2 dan aksi `users`. Code.gs yang terpasang di Apps Script kemungkinan versi sebelum `riwayatKoreksi` → user perlu tempel ulang + Versi baru. Belum ada laporan uji transaksi/koreksi di Sheets asli. Langkah pasang: `PANDUAN-PASANG.md`.
- iOS: tidak ada splash khusus (iOS butuh gambar per ukuran layar); aplikasi memakai splash HTML (wajah jerapah di latar krem). Android memakai splash otomatis dari manifest.
- **Bar bawah (v2.5, 2026-12-03):** model "lekukan + gelembung": tab aktif naik ke lingkaran warna aksen, bar melengkung di bawahnya, semua tab berlabel. Lekukan = SVG `<mask>` (`#nnotch`) yang path-nya dihitung `notchD(x)` di app.js; `navNotch()` dipanggil tiap `render()` dan saat resize; gelembung `.ind` + lekukan dianimasikan bersama (requestAnimationFrame 380 ms). Mami Azka 4 tab (Master disembunyikan), posisi ikut tombol yang tampil.
- **Ikon baru (v2.5, 2026-12-03):** jerapah bulat kartun dari user (`assets/jerapah-bulat.webp`). Turunannya: `img/icon-v2-192/512.png` (bulat transparan), `img/maskable-v2-512.png` & `img/apple-touch-icon-v2.png` (latar krem), `img/favicon-v2-32.png`, `img/jerapah.png` (400px, layar pembuka + maskot di app), `img/jerapah-pdf.jpg` (220px latar putih, logo PDF supaya file tetap ±40–100 KB). Nama file sengaja diberi `v2` supaya ikon terpasang di HP ikut diperbarui. Sejak v2.6 tema Savana juga memakai jerapah bulat: kartu saldo bergradasi krem→langit dengan `img/jerapah.png` 112px di kanan, layar masuk berupa pita langit (`.banner`) dengan jerapah 150px mengambang; `hero.jpg`/`banner.jpg` dihapus.
- **Animasi "Apa yang baru" (v2.5):** `intro.js` (CSS disuntik sendiri, dimuat saat perlu). 7 adegan ±25 detik: logo → "Sekarang lebih rapi/cepat/ceria" → MUDAH (bar bawah, "Memudahkan Umma, Mami, Umi, Bunda & semua Ibu") → TRANSPARAN (PDF ke WA) → TENANG (koreksi nama anak, "Santai saja, Umma") → KOMPAK (peran) → "Terima kasih, Ibu-ibu hebat! 💛". Kalimat adegan 3–7 dipilih user 2026-12-03 (nada menyemangati ibu-ibu wali murid). Tampil otomatis sekali setelah masuk bila `localStorage.kas_intro` ≠ `INTRO_VERSI` (app.js, sekarang '2.5'; terpisah dari `APP_VERSI` '2.6' supaya animasi yang sama tidak diputar ulang tiap versi naik); tombol Lewati; diputar ulang dari Akun → "Lihat yang baru". Kalau isi adegan intro.js diganti, naikkan `INTRO_VERSI`. Uji otomatis lain harus men-set `kas_intro` lewat `addInitScript` supaya animasi tidak menutupi layar.

## Cara kerja yang diharapkan user
- Jelaskan singkat apa yang berubah + langkah pasang yang jelas (user menempel kode sendiri / upload ke GitHub).
- Uji di browser mode Mock sebelum menyerahkan (pratinjau ukuran HP 390×844): `python3 -m http.server` di root repo lalu buka `http://localhost:PORT/?mock`.
  - **WAJIB selalu pakai `?mock`** di setiap uji/skrip otomatis. `config.js` sekarang berisi URL /exec ASLI; tanpa `?mock` aplikasi tersambung ke server produksi. Insiden 2026-12-01: uji tanpa `?mock` mencoba PIN salah ke server asli → Umma Rei & Mami Azka terkunci 15 menit (tidak ada data berubah). Jangan memanggil API asli kecuali `doGet`/`users` (baca saja) dan atas izin user. Di mesin user ada Playwright di `~/tools/webshot/node_modules/playwright` (Chromium siap pakai) untuk uji otomatis/screenshot.
- Jangan menaruh data pribadi (PIN, email, nomor WA) di repo publik. Sarankan repo **private** bila memungkinkan (GitHub Pages dari repo private butuh akun berbayar — kalau gratis, repo publik hanya berisi kode tanpa data; data tetap di Google Sheets).
