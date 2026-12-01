/**
 * KAS EVENT TK — Backend (Google Apps Script)
 *
 * FILE MASTER (tempat script ini dipasang) — layout bebas, dibaca berdasarkan JUDUL KOLOM:
 *   Sheet "Master Event" : Evt id | Nama Event | Tanggal Mulai | Tanggal Selesai | Kebutuhan Budget | Iuran per Anak | Kategori | Catatan
 *                          (baris "Total" di kolom Nama Event = akhir tabel)
 *   Sheet "Wali Murid"   : Name id | No | Nama Wali Murid | Nama Murid  (+ kolom "No WA" & "Aktif" ditambah otomatis di kanan)
 *   Kategori iuran: "Bulanan" (iuran per anak per bulan dari Tanggal Mulai s.d. Tanggal Selesai) atau "Sekali Bayar".
 *
 * FILE TRANSAKSI (dibuat otomatis saat setup): "Kas Event TK - Transaksi"
 *   Sheet "Ringkasan" : rekap semua event (kolom A–J) + transaksi di luar event (mulai kolom L)
 *   1 sheet per event : Trx id | Tanggal | Keterangan | Kategori | Name id | Nama Murid | Periode | Pemasukan | Pengeluaran | Nota | Dibuat | Oleh
 *
 * VERSI PWA: script ini hanya menjadi API JSON. Tampilan aplikasi ada di GitHub Pages.
 *   Deploy: Aplikasi web · Jalankan sebagai: Saya · Akses: Siapa saja.
 *   Pintu masuk: doPost(e), body text/plain berisi JSON {action, token, data, reqId}.
 *   Keamanan: PIN per pengguna (disimpan sebagai hash di Script Properties), kunci 15 menit
 *   setelah 5x PIN salah, sesi memakai token acak (berlaku 180 hari).
 *
 * Fungsi yang dijalankan dari editor (pilih nama fungsi di atas, lalu klik Jalankan):
 *   setup            → pertama kali; membuat file Transaksi + PIN awal tiap pengguna (lihat Log eksekusi)
 *   resetPinUmmaRei / resetPinUmmaAzka / resetPinAdministrator → PIN baru acak untuk pengguna itu (lihat Log eksekusi)
 *   bukaKunci        → membuka kunci akibat PIN salah berkali-kali
 *   keluarkanSemua   → semua HP harus masuk ulang
 */

/* ==== PENGGUNA APLIKASI (maks. 3) ====
 * id    : kode tetap (JANGAN diubah: PIN & sesi disimpan per id). nama/sapaan boleh diganti.
 * nama  : tampil di layar login & kolom "Oleh"
 * peran : 'penuh' = semua fitur · 'lihat' = hanya melihat data + kirim WA tagihan (tanpa menu Master, tanpa catat/koreksi)
 */
const USERS = [
  { id: 'umma',   nama: 'Umma Rei',      sapaan: 'Umma Rei Haifa Cantik ✿', peran: 'penuh' },
  { id: 'admin',  nama: 'Umma Azka',     sapaan: 'Umma Azka',               peran: 'lihat' },
  { id: 'zainal', nama: 'Administrator', sapaan: 'Administrator',           peran: 'penuh' }
];
const AKSI_UBAH = ['saveSiswa', 'saveSiswaBulk', 'saveEvent', 'saveTransaksi', 'deleteTransaksi', 'saveSetting'];
const SESI_HARI = 180;      // token login berlaku 180 hari
const MAKS_SALAH = 5;       // 5x PIN salah ...
const KUNCI_MENIT = 15;     // ... dikunci 15 menit
const API_VERSI = 3;

const SH_EVENT = 'Master Event';
const SH_WALI = 'Wali Murid';
const RINGKASAN = 'Ringkasan';
const EV_HDR = { id: ['evt id', 'event id', 'id event'], nama: ['nama event'], mulai: ['tanggal mulai', 'tanggal'], selesai: ['tanggal selesai'],
  budget: ['kebutuhan budget', 'budget'], iuran: ['iuran per anak', 'iuran'], kategori: ['kategori', 'jenis iuran'], catatan: ['catatan'] };
const WL_HDR = { id: ['name id', 'id murid', 'murid id'], no: ['no', 'no.'], kelas: ['kelas'], wali: ['nama wali murid', 'nama wali'], murid: ['nama murid', 'nama anak'],
  wa: ['no wa', 'no. wa', 'no wa (opsional)'], aktif: ['aktif'] };
const T_HDR = ['Trx id', 'Tanggal', 'Keterangan', 'Kategori', 'Name id', 'Nama Murid', 'Periode', 'Pemasukan', 'Pengeluaran', 'Nota', 'Dibuat', 'Oleh'];
const U_HDR = ['Trx id', 'Tanggal', 'Keterangan', 'Kategori', 'Pemasukan', 'Pengeluaran', 'Nota', 'Dibuat', 'Oleh'];
const EV_ROW = 5;    // data transaksi di sheet event mulai baris 5
const U_COL = 12;    // transaksi di luar event: mulai kolom L di sheet Ringkasan
const U_ROW = 4;
const HDR_BG = '#156082';

/* ================= API JSON ================= */

let USER_ = null;   // pengguna yang sedang memanggil API (diisi setelah token dicek)

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function err_(msg, code) { const e = new Error(msg); e.code = code; return e; }

/** Cek cepat dari browser: buka link /exec → harus tampil {"ok":true,...} */
function doGet() { return json_({ ok: true, app: 'Kas Event TK API', versi: API_VERSI }); }

function doPost(e) {
  try {
    const req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    return json_({ ok: true, result: handle_(req) });
  } catch (err) {
    // selalu balas JSON (bila script melempar error, Google membalas HTML tanpa izin CORS)
    return json_({ ok: false, error: String((err && err.message) || err).replace(/^Error:\s*/, ''), code: (err && err.code) || '' });
  }
}

function handle_(req) {
  const action = String(req.action || '');
  const data = req.data;
  if (action === 'users') return USERS.map(function (u) { return { id: u.id, nama: u.nama }; });
  if (action === 'login') return login_(data || {});

  USER_ = sesi_(req.token);
  if (action === 'logout') { hapusToken_(req.token); return {}; }
  if (action === 'gantiPin') return gantiPin_(data || {}, req.token);
  if (action === 'riwayatKoreksi') return riwayatKoreksi_();

  const actions = { load: function () {}, saveSiswa: saveSiswa_, saveSiswaBulk: saveSiswaBulk_, saveEvent: saveEvent_,
    saveTransaksi: saveTransaksi_, deleteTransaksi: deleteTransaksi_, saveSetting: saveSetting_ };
  if (!actions[action]) throw new Error('Aksi tidak dikenal');
  if (USER_.peran === 'lihat' && AKSI_UBAH.indexOf(action) >= 0) throw err_('Akun ' + USER_.nama + ' hanya bisa melihat data', 'ROLE');
  const isTx = action === 'saveTransaksi' || action === 'deleteTransaksi';
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const props = PropertiesService.getScriptProperties();
    if (!props.getProperty('TRX_ID') || !props.getProperty('FOLDER_ID') || !trx_()) setup();
    // antrean offline bisa mengirim ulang permintaan yang sama → jangan dicatat dua kali
    const reqId = String(req.reqId || '').replace(/[^\w-]/g, '').slice(0, 40);
    if (isTx && reqId && reqSudah_(reqId)) return { partial: true, dup: true, tx: [] };
    const r = actions[action](data);
    if (isTx && reqId) reqCatat_(reqId);
    if (isTx) return { partial: true, tx: r || [] };   // respon ringan, tanpa baca ulang semua data
    return Object.assign(load_(), { me: userOut_(USER_) });   // nama/peran terbaru ikut terkirim
  } finally { lock.releaseLock(); }
}

/* ---------- PIN & sesi ---------- */

function userById_(id) { return USERS.filter(function (u) { return u.id === String(id || ''); })[0] || null; }
function userOut_(u) { return { id: u.id, nama: u.nama, sapaan: u.sapaan || u.nama, peran: u.peran === 'lihat' ? 'lihat' : 'penuh' }; }
function sha_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('');
}
function hashPin_(salt, pin) { let h = salt + ':' + pin; for (let i = 0; i < 200; i++) h = sha_(salt + h); return h; }
function setPin_(uid, pin) {
  const salt = Utilities.getUuid();
  PropertiesService.getScriptProperties().setProperty('PIN_' + uid, salt + '$' + hashPin_(salt, String(pin)));
}
function pinBenar_(uid, pin) {
  const v = PropertiesService.getScriptProperties().getProperty('PIN_' + uid);
  if (!v) return false;
  const p = v.split('$');
  return hashPin_(p[0], String(pin)) === p[1];
}
function pinAcak_() { let s = ''; for (let i = 0; i < 6; i++) s += Math.floor(Math.random() * 10); return s; }

/** Catat PIN salah; kunci setelah MAKS_SALAH kali. Mengembalikan true bila sekarang terkunci. */
function catatSalah_(uid) {
  const cache = CacheService.getScriptCache();
  const n = (+cache.get('salah_' + uid) || 0) + 1;
  cache.put('salah_' + uid, String(n), 21600);
  if (n % MAKS_SALAH === 0) { cache.put('kunci_' + uid, '1', KUNCI_MENIT * 60); return { kunci: true, sisa: 0 }; }
  return { kunci: false, sisa: MAKS_SALAH - n % MAKS_SALAH };
}
function cekKunci_(uid) {
  if (CacheService.getScriptCache().get('kunci_' + uid)) throw err_('Terlalu banyak PIN salah. Coba lagi dalam ' + KUNCI_MENIT + ' menit.', 'LOCKED');
}

function login_(d) {
  const u = userById_(d.user);
  if (!u) throw new Error('Pilih nama pengguna');
  const props = PropertiesService.getScriptProperties();
  cekKunci_(u.id);
  if (!props.getProperty('PIN_' + u.id)) throw new Error('PIN untuk ' + u.nama + ' belum dibuat. Jalankan setup di Apps Script.');
  if (!pinBenar_(u.id, d.pin)) {
    const s = catatSalah_(u.id);
    if (s.kunci) throw err_('Terlalu banyak PIN salah. Coba lagi dalam ' + KUNCI_MENIT + ' menit.', 'LOCKED');
    throw err_('PIN salah. Sisa ' + s.sisa + ' kali percobaan.', 'PIN');
  }
  CacheService.getScriptCache().remove('salah_' + u.id);
  bersihkanToken_();
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  props.setProperty('TOK_' + sha_(token).slice(0, 40), JSON.stringify({ u: u.id, exp: Date.now() + SESI_HARI * 864e5 }));
  USER_ = u;
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  let data;
  try {
    if (!props.getProperty('TRX_ID') || !props.getProperty('FOLDER_ID') || !trx_()) setup();
    data = load_();
  } finally { lock.releaseLock(); }
  return { token: token, user: userOut_(u), mustChange: props.getProperty('PINAWAL_' + u.id) === '1', data: data };
}

function sesi_(token) {
  if (!token) throw err_('Silakan masuk dulu', 'AUTH');
  const v = PropertiesService.getScriptProperties().getProperty('TOK_' + sha_(token).slice(0, 40));
  let s = null;
  try { s = JSON.parse(v || 'null'); } catch (e) {}
  const u = s && s.exp > Date.now() ? userById_(s.u) : null;
  if (!u) throw err_('Sesi sudah berakhir, silakan masuk lagi', 'AUTH');
  return u;
}
function hapusToken_(token) { if (token) PropertiesService.getScriptProperties().deleteProperty('TOK_' + sha_(token).slice(0, 40)); }
/** Hapus token kedaluwarsa; bila uid diisi, hapus juga semua token milik pengguna itu (kecuali token `kecuali`) */
function bersihkanToken_(uid, kecuali) {
  const props = PropertiesService.getScriptProperties(), all = props.getProperties(), now = Date.now();
  const skip = kecuali ? 'TOK_' + sha_(kecuali).slice(0, 40) : '';
  Object.keys(all).forEach(function (k) {
    if (k.indexOf('TOK_') !== 0 || k === skip) return;
    let s = null;
    try { s = JSON.parse(all[k]); } catch (e) {}
    if (!s || s.exp < now || (uid && s.u === uid)) props.deleteProperty(k);
  });
}

function gantiPin_(d, token) {
  const baru = String(d.baru || '');
  if (!/^\d{6,8}$/.test(baru)) throw new Error('PIN baru harus 6–8 angka');
  cekKunci_(USER_.id);
  if (!pinBenar_(USER_.id, d.lama)) {
    const s = catatSalah_(USER_.id);
    throw new Error(s.kunci ? 'Terlalu banyak PIN salah. Coba lagi dalam ' + KUNCI_MENIT + ' menit.' : 'PIN lama salah. Sisa ' + s.sisa + ' kali percobaan.');
  }
  CacheService.getScriptCache().remove('salah_' + USER_.id);
  setPin_(USER_.id, baru);
  PropertiesService.getScriptProperties().deleteProperty('PINAWAL_' + USER_.id);
  bersihkanToken_(USER_.id, token);   // HP lain milik pengguna ini harus masuk ulang
  return { ok: true };
}

/* ---------- cegah transaksi dobel dari antrean offline ---------- */
function reqSudah_(id) {
  return (',' + (PropertiesService.getScriptProperties().getProperty('REQ_LOG') || '') + ',').indexOf(',' + String(id) + ',') >= 0;
}
function reqCatat_(id) {
  const props = PropertiesService.getScriptProperties();
  const a = (props.getProperty('REQ_LOG') || '').split(',').filter(String);
  a.push(String(id));
  props.setProperty('REQ_LOG', a.slice(-250).join(','));
}

/* ---------- dijalankan dari editor Apps Script ---------- */
function resetPin_(uid) {
  const u = userById_(uid), pin = pinAcak_();
  setPin_(u.id, pin);
  PropertiesService.getScriptProperties().setProperty('PINAWAL_' + u.id, '1');
  bersihkanToken_(u.id);
  CacheService.getScriptCache().removeAll(['kunci_' + u.id, 'salah_' + u.id]);
  Logger.log('PIN baru untuk ' + u.nama + ': ' + pin + '  (minta ' + u.nama + ' menggantinya di menu Master → Pengaturan)');
}
function resetPinUmmaRei() { resetPin_('umma'); }
function resetPinUmmaAzka() { resetPin_('admin'); }
function resetPinAdministrator() { resetPin_('zainal'); }
function bukaKunci() {
  const keys = [];
  USERS.forEach(function (u) { keys.push('kunci_' + u.id, 'salah_' + u.id); });
  CacheService.getScriptCache().removeAll(keys);
  Logger.log('Kunci PIN dibuka untuk semua pengguna.');
}
function keluarkanSemua() {
  const props = PropertiesService.getScriptProperties();
  props.getKeys().forEach(function (k) { if (k.indexOf('TOK_') === 0) props.deleteProperty(k); });
  Logger.log('Semua sesi dihapus. Setiap HP harus masuk ulang dengan PIN.');
}

/** Jalankan SEKALI dari editor (aman dijalankan ulang) */
function setup() {
  const props = PropertiesService.getScriptProperties();
  const master = SpreadsheetApp.getActive();
  if (!master.getSheetByName(SH_EVENT)) {
    master.insertSheet(SH_EVENT).getRange(1, 1, 1, 8).setValues([['Evt id', 'Nama Event', 'Tanggal Mulai', 'Tanggal Selesai', 'Kebutuhan Budget', 'Iuran per Anak', 'Kategori', 'Catatan']]).setFontWeight('bold');
  }
  if (!master.getSheetByName(SH_WALI)) {
    master.insertSheet(SH_WALI).getRange(1, 1, 1, 4).setValues([['Name id', 'No', 'Nama Wali Murid', 'Nama Murid']]).setFontWeight('bold');
  }
  props.deleteProperty('PIN');   // PIN bersama versi lama, diganti PIN per pengguna
  const pinBaru = [];
  USERS.forEach(function (u) {
    if (props.getProperty('PIN_' + u.id)) return;
    const pin = pinAcak_();
    setPin_(u.id, pin);
    props.setProperty('PINAWAL_' + u.id, '1');
    pinBaru.push(u.nama + ': ' + pin);
  });
  if (!props.getProperty('NAMA')) props.setProperty('NAMA', 'Kas Event TK');
  let parent = null;
  try { parent = DriveApp.getFileById(master.getId()).getParents().next(); } catch (e) {}
  if (!props.getProperty('FOLDER_ID')) {
    props.setProperty('FOLDER_ID', (parent ? parent.createFolder('Nota Kas Event TK') : DriveApp.createFolder('Nota Kas Event TK')).getId());
  }
  if (!trx_()) {
    const t = SpreadsheetApp.create('Kas Event TK - Transaksi');
    t.getSheets()[0].setName(RINGKASAN);
    props.setProperty('TRX_ID', t.getId());
    props.deleteProperty('RING_SIG');
    try { if (parent) DriveApp.getFileById(t.getId()).moveTo(parent); } catch (e) {}
  }
  readWali_();
  sync_(true);
  Logger.log('Setup selesai.');
  if (pinBaru.length) Logger.log('PIN AWAL (catat, lalu minta tiap orang menggantinya di menu Master → Pengaturan):\n  ' + pinBaru.join('\n  '));
  else Logger.log('PIN semua pengguna sudah ada (tidak diubah). Lupa PIN? Jalankan resetPinUmmaRei / resetPinUmmaAzka / resetPinAdministrator.');
  Logger.log('File transaksi: ' + trx_().getUrl());
}

/* ================= helper umum ================= */

let TRX_CACHE_ = null;
function trx_() {
  if (TRX_CACHE_) return TRX_CACHE_;
  const id = PropertiesService.getScriptProperties().getProperty('TRX_ID');
  if (!id) return null;
  try { TRX_CACHE_ = SpreadsheetApp.openById(id); } catch (e) { return null; }
  return TRX_CACHE_;
}
function tz_() { return SpreadsheetApp.getActive().getSpreadsheetTimeZone(); }
function toDate_(s) {
  if (!s) return '';
  if (s instanceof Date) return s;
  const p = String(s).split('-');
  return p.length === 3 ? new Date(+p[0], +p[1] - 1, +p[2], 12) : s;   // jam 12 agar aman dari selisih zona waktu
}
function fmtDate_(v) { return v instanceof Date ? Utilities.formatDate(v, tz_(), 'yyyy-MM-dd') : String(v || '').trim(); }
function fmtYm_(v) { return v instanceof Date ? Utilities.formatDate(v, tz_(), 'yyyy-MM') : String(v || '').trim(); }
function n_(v) { if (typeof v === 'number') return v; return Number(String(v || '').replace(/[^0-9,-]/g, '').replace(',', '.')) || 0; }
function cleanWa_(no) { no = String(no || '').replace(/[^0-9+]/g, ''); return no ? "'" + no : ''; }
function normKat_(v) { return /bulan/i.test(String(v)) ? 'Bulanan' : 'Sekali Bayar'; }
function pad_(n, w) { n = String(n); while (n.length < w) n = '0' + n; return n; }
function nextId_(ids, prefix, width) {
  let max = 0;
  ids.forEach(function (id) { const m = String(id).match(/(\d+)\s*$/); if (m) max = Math.max(max, +m[1]); });
  return prefix + pad_(max + 1, width);
}
function nextTrxId_() {
  const props = PropertiesService.getScriptProperties();
  const n = (+props.getProperty('TRX_SEQ') || 0) + 1;
  props.setProperty('TRX_SEQ', String(n));
  return 'TRX-' + pad_(n, 5);
}

/** Cari baris judul tabel berdasarkan nama kolom (di 20 baris pertama) */
function findTable_(sh, spec, must) {
  const maxR = Math.min(sh.getLastRow(), 20), maxC = Math.max(sh.getLastColumn(), 1);
  if (maxR < 1) return null;
  const v = sh.getRange(1, 1, maxR, maxC).getDisplayValues();
  for (let r = 0; r < v.length; r++) {
    const norm = v[r].map(function (x) { return String(x).trim().toLowerCase(); });
    const cols = {};
    Object.keys(spec).forEach(function (k) {
      for (let a = 0; a < spec[k].length; a++) { const i = norm.indexOf(spec[k][a]); if (i >= 0) { cols[k] = i + 1; break; } }
    });
    if (cols[must]) {
      let lastHdr = 0;
      norm.forEach(function (x, i) { if (x) lastHdr = i + 1; });
      return { hdr: r + 1, cols: cols, lastHdr: lastHdr };
    }
  }
  return null;
}
function ensureCol_(sh, t, key, title) {
  if (t.cols[key]) return;
  const col = t.lastHdr + 1;
  sh.getRange(t.hdr, col).setValue(title);
  if (t.lastHdr > 0) sh.getRange(t.hdr, t.lastHdr).copyFormatToRange(sh, col, col, t.hdr, t.hdr);
  t.cols[key] = col;
  t.lastHdr = col;
}
function width_(t) { return Math.max.apply(null, Object.keys(t.cols).map(function (k) { return t.cols[k]; })); }

/* ================= master event ================= */

function evTable_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(SH_EVENT);
  if (!sh) throw new Error('Sheet "' + SH_EVENT + '" tidak ditemukan di file master');
  const t = findTable_(sh, EV_HDR, 'nama');
  if (!t) throw new Error('Kolom "Nama Event" tidak ditemukan di sheet ' + SH_EVENT);
  ensureCol_(sh, t, 'id', 'Evt id');
  return { sh: sh, t: t };
}

function readEvents_() {
  const o = evTable_(), sh = o.sh, t = o.t, c = t.cols;
  const res = { list: [], sh: sh, t: t, totalRow: null, empty: [], lastRow: t.hdr };
  const last = sh.getLastRow();
  if (last <= t.hdr) return res;
  const v = sh.getRange(t.hdr + 1, 1, last - t.hdr, width_(t)).getValues();
  const g = function (r, k) { return c[k] ? r[c[k] - 1] : ''; };
  const ids = v.map(function (r) { return g(r, 'id'); }).filter(String);
  for (let i = 0; i < v.length; i++) {
    const r = v[i], row = t.hdr + 1 + i;
    const nama = String(g(r, 'nama')).trim();
    if (nama.toLowerCase() === 'total') { res.totalRow = row; break; }
    if (!nama) { if (!String(g(r, 'id')).trim()) res.empty.push(row); continue; }
    let id = String(g(r, 'id')).trim();
    if (!id) { id = nextId_(ids, 'Ev-', 4); ids.push(id); sh.getRange(row, c.id).setValue(id); }
    res.lastRow = row;
    res.list.push({ id: id, nama: nama, mulai: fmtDate_(g(r, 'mulai')), selesai: fmtDate_(g(r, 'selesai')), budget: n_(g(r, 'budget')),
      iuran: n_(g(r, 'iuran')), kategori: normKat_(g(r, 'kategori')), catatan: String(g(r, 'catatan') || ''), _row: row });
  }
  return res;
}

function saveEvent_(d) {
  if (!d || !String(d.nama || '').trim()) throw new Error('Nama event wajib diisi');
  const ev = readEvents_(), sh = ev.sh, c = ev.t.cols;
  const ex = ev.list.filter(function (e) { return e.id === String(d.id); })[0];
  let row, id;
  if (ex) { row = ex._row; id = ex.id; }
  else {
    id = nextId_(ev.list.map(function (e) { return e.id; }), 'Ev-', 4);
    const free = ev.empty.filter(function (r) { return !ev.totalRow || r < ev.totalRow; });
    if (free.length) row = free[0];
    else if (ev.totalRow && ev.totalRow - 2 > ev.t.hdr) { sh.insertRowAfter(ev.totalRow - 2); row = ev.totalRow - 1; }
    else if (ev.totalRow) { sh.insertRowBefore(ev.totalRow); row = ev.totalRow; }
    else row = Math.max(sh.getLastRow(), ev.t.hdr) + 1;
  }
  const val = { id: id, nama: String(d.nama).trim(), mulai: toDate_(d.mulai), selesai: toDate_(d.selesai), budget: n_(d.budget),
    iuran: n_(d.iuran), kategori: normKat_(d.kategori), catatan: d.catatan || '' };
  Object.keys(val).forEach(function (k) { if (c[k]) sh.getRange(row, c[k]).setValue(val[k]); });
  if (!ex) PropertiesService.getScriptProperties().setProperty('ACTIVE_EVENT', id);
  sync_();
}

/* ================= file transaksi: sheet event & ringkasan ================= */

function evSheets_() {
  const m = {};
  trx_().getSheets().forEach(function (s) {
    if (s.getName() === RINGKASAN || s.getName() === LOG_KOREKSI) return;
    const id = String(s.getRange('B2').getValue()).trim();
    if (id) m[id] = s;
  });
  return m;
}
function uniqueName_(t, base, except) {
  base = String(base).replace(/[\[\]\*\?\/\\:']/g, '').trim().slice(0, 90) || 'Event';
  if (base.toLowerCase() === RINGKASAN.toLowerCase()) base += ' (event)';
  let name = base, i = 2;
  while (t.getSheetByName(name) && name !== except) name = base + ' ' + (i++);
  return name;
}
function ensureEvSheet_(e, map) {
  const t = trx_();
  let s = map[e.id];
  if (!s) {
    s = t.insertSheet(uniqueName_(t, e.nama));
    s.getRange('A2:I2').setValues([['Evt id', e.id, '', 'Pemasukan', '=SUM(H' + EV_ROW + ':H)', 'Pengeluaran', '=SUM(I' + EV_ROW + ':I)', 'Saldo', '=E2-G2']]).setFontWeight('bold');
    s.getRange('E2').setNumberFormat('#,##0'); s.getRange('G2').setNumberFormat('#,##0'); s.getRange('I2').setNumberFormat('#,##0');
    s.getRange(EV_ROW - 1, 1, 1, T_HDR.length).setValues([T_HDR]).setFontWeight('bold').setBackground(HDR_BG).setFontColor('#ffffff');
    s.setFrozenRows(EV_ROW - 1);
    s.getRange('B:B').setNumberFormat('dd/mm/yyyy');
    s.getRange('G:G').setNumberFormat('@');
    s.getRange('H:I').setNumberFormat('#,##0');
    s.getRange('E2').setNumberFormat('#,##0');
    s.setColumnWidth(3, 230);
    map[e.id] = s;
    s.getRange('A1').setValue(e.nama).setFontWeight('bold').setFontSize(13).setFontColor(HDR_BG);
  } else {
    const nn = uniqueName_(t, e.nama, s.getName());
    if (nn !== s.getName()) { s.setName(nn); s.getRange('A1').setValue(e.nama).setFontWeight('bold').setFontSize(13).setFontColor(HDR_BG); }
  }
  return s;
}

function sync_(force) {
  const ev = readEvents_();
  const t = trx_(), props = PropertiesService.getScriptProperties();
  let cache = {};
  try { cache = JSON.parse(props.getProperty('EVMAP') || '{}'); } catch (e) {}
  const map = {};
  let miss = false;
  ev.list.forEach(function (e) { const s = cache[e.id] ? t.getSheetByName(cache[e.id]) : null; if (s) map[e.id] = s; else miss = true; });
  if (miss || force) { const full = evSheets_(); ev.list.forEach(function (e) { if (full[e.id]) map[e.id] = full[e.id]; }); }
  ev.list.forEach(function (e) { ensureEvSheet_(e, map); });
  saveEvMap_(map);
  rebuildRingkasan_(ev.list, map, force);
  return { list: ev.list, map: map };
}
function saveEvMap_(map) {
  const o = {};
  Object.keys(map).forEach(function (k) { o[k] = map[k].getName(); });
  PropertiesService.getScriptProperties().setProperty('EVMAP', JSON.stringify(o));
}
/** Ambil sheet event lewat peta cache (cepat); kalau tidak ketemu, sinkron penuh */
function evSheetFast_(evId) {
  let cache = {};
  try { cache = JSON.parse(PropertiesService.getScriptProperties().getProperty('EVMAP') || '{}'); } catch (e) {}
  const s = cache[evId] ? trx_().getSheetByName(cache[evId]) : null;
  if (s) return s;
  return sync_().map[evId] || null;
}

/** Tabel ringkasan kolom A–J (pakai rumus ke sheet event). Ditulis ulang hanya jika master event berubah. */
function rebuildRingkasan_(list, map, force) {
  const props = PropertiesService.getScriptProperties();
  const t = trx_();
  const nama = props.getProperty('NAMA') || 'Kas Event TK';
  const sig = JSON.stringify([nama, list.map(function (e) { return [e.id, e.nama, e.mulai, e.selesai, e.budget, e.kategori, map[e.id].getName()]; })]);
  let sh = t.getSheetByName(RINGKASAN);
  if (!force && sh && props.getProperty('RING_SIG') === sig) return;
  if (!sh) sh = t.insertSheet(RINGKASAN, 0);
  sh.getRange(1, 1, sh.getMaxRows(), 10).clear();
  sh.getRange('A1').setValue('RINGKASAN KAS — ' + nama).setFontWeight('bold').setFontSize(13).setFontColor(HDR_BG);
  sh.getRange('A2').setValue('Dihitung otomatis dari sheet tiap event. Transaksi di luar event dicatat di kolom L.').setFontColor('#667085').setFontStyle('italic');
  sh.getRange(3, 1, 1, 10).setValues([['Evt id', 'Event', 'Kategori', 'Tanggal Mulai', 'Tanggal Selesai', 'Kebutuhan Budget', 'Pemasukan', 'Pengeluaran', 'Saldo', 'Sisa Budget']])
    .setFontWeight('bold').setBackground(HDR_BG).setFontColor('#ffffff');
  const rows = [];
  list.slice().sort(function (a, b) { return String(a.mulai).localeCompare(String(b.mulai)); }).forEach(function (e) {
    const r = 4 + rows.length, q = "'" + map[e.id].getName() + "'";
    rows.push([e.id, e.nama, e.kategori, toDate_(e.mulai), toDate_(e.selesai), e.budget, '=' + q + '!E2', '=' + q + '!G2', '=G' + r + '-H' + r, '=IF(F' + r + '>0,F' + r + '-H' + r + ',"")']);
  });
  let r = 4 + rows.length;
  rows.push(['', 'Kas di luar event', '', '', '', '', '=SUM(P' + U_ROW + ':P)', '=SUM(Q' + U_ROW + ':Q)', '=G' + r + '-H' + r, '']);
  const lastData = r;
  r = lastData + 1;
  rows.push(['', 'TOTAL', '', '', '', '=SUM(F4:F' + lastData + ')', '=SUM(G4:G' + lastData + ')', '=SUM(H4:H' + lastData + ')', '=G' + r + '-H' + r, '']);
  sh.getRange(4, 1, rows.length, 10).setValues(rows);
  sh.getRange(4, 4, rows.length, 2).setNumberFormat('dd/mm/yyyy');
  sh.getRange(4, 6, rows.length, 5).setNumberFormat('#,##0');
  sh.getRange(r, 1, 1, 10).setFontWeight('bold').setBackground('#e7f0f5');
  sh.setColumnWidth(2, 190);
  sh.getRange(2, U_COL).setValue('TRANSAKSI DI LUAR EVENT').setFontWeight('bold').setFontColor(HDR_BG);
  sh.getRange(3, U_COL, 1, U_HDR.length).setValues([U_HDR]).setFontWeight('bold').setBackground('#b45309').setFontColor('#ffffff');
  const n = sh.getMaxRows() - U_ROW + 1;
  sh.getRange(U_ROW, U_COL + 1, n, 1).setNumberFormat('dd/mm/yyyy');
  sh.getRange(U_ROW, U_COL + 4, n, 2).setNumberFormat('#,##0');
  sh.setFrozenRows(3);
  t.setActiveSheet(sh); t.moveActiveSheet(1);
  props.setProperty('RING_SIG', sig);
}

/* ================= wali murid ================= */

function waliTable_() {
  const ss = SpreadsheetApp.getActive();
  const sh = ss.getSheetByName(SH_WALI) || ss.getSheetByName('Master Wali Murid');
  if (!sh) throw new Error('Sheet "' + SH_WALI + '" tidak ditemukan di file master');
  const t = findTable_(sh, WL_HDR, 'murid');
  if (!t) throw new Error('Kolom "Nama Murid" tidak ditemukan di sheet ' + sh.getName());
  ensureCol_(sh, t, 'id', 'Name id');
  ensureCol_(sh, t, 'wa', 'No WA');
  ensureCol_(sh, t, 'aktif', 'Aktif');
  return { sh: sh, t: t };
}

function readWali_() {
  const o = waliTable_(), sh = o.sh, t = o.t, c = t.cols;
  const res = { list: [], sh: sh, t: t, lastRow: t.hdr, maxNo: 0 };
  const last = sh.getLastRow();
  if (last <= t.hdr) return res;
  const v = sh.getRange(t.hdr + 1, 1, last - t.hdr, width_(t)).getValues();
  const g = function (r, k) { return c[k] ? r[c[k] - 1] : ''; };
  const ids = v.map(function (r) { return g(r, 'id'); }).filter(String);
  v.forEach(function (r, i) {
    const row = t.hdr + 1 + i;
    const wali = String(g(r, 'wali')).trim(), murid = String(g(r, 'murid')).trim();
    if (!wali && !murid) return;
    let id = String(g(r, 'id')).trim();
    if (!id) { id = nextId_(ids, 'TK', 3); ids.push(id); sh.getRange(row, c.id).setValue(id); }
    const a = String(g(r, 'aktif')).trim().toLowerCase();
    res.lastRow = row;
    res.maxNo = Math.max(res.maxNo, n_(g(r, 'no')));
    res.list.push({ id: id, no: g(r, 'no'), kelas: String(g(r, 'kelas') || '').trim(), nama_wali: wali, nama_anak: murid, no_wa: String(g(r, 'wa') || ''),
      aktif: !(a === 'tidak' || a === 'false' || a === 'n' || a === 'no' || a === 'keluar'), _row: row });
  });
  return res;
}

function waliRow_(w, d, id, no) {
  const c = w.t.cols, row = new Array(width_(w.t)).fill('');
  if (c.id) row[c.id - 1] = id;
  if (c.no) row[c.no - 1] = no;
  if (c.kelas) row[c.kelas - 1] = String(d.kelas || '').trim();
  row[c.wali - 1] = String(d.nama_wali || '').trim();
  row[c.murid - 1] = String(d.nama_anak || '').trim();
  if (c.wa) row[c.wa - 1] = cleanWa_(d.no_wa);
  if (c.aktif) row[c.aktif - 1] = d.aktif === false ? 'Tidak' : 'Ya';
  return row;
}
function appendWali_(w, rows) {
  const start = w.lastRow + 1, wd = rows[0].length;
  if (w.lastRow > w.t.hdr) w.sh.getRange(w.lastRow, 1, 1, wd).copyFormatToRange(w.sh, 1, wd, start, start + rows.length - 1);
  w.sh.getRange(start, 1, rows.length, wd).setValues(rows);
}

function saveSiswa_(d) {
  if (!d || !String(d.nama_anak || '').trim()) throw new Error('Nama murid wajib diisi');
  const w = readWali_(), c = w.t.cols;
  const ex = w.list.filter(function (s) { return s.id === String(d.id); })[0];
  if (ex) {
    w.sh.getRange(ex._row, c.wali).setValue(String(d.nama_wali || '').trim());
    w.sh.getRange(ex._row, c.murid).setValue(String(d.nama_anak).trim());
    if (c.kelas) w.sh.getRange(ex._row, c.kelas).setValue(String(d.kelas || '').trim());
    if (c.wa) w.sh.getRange(ex._row, c.wa).setValue(cleanWa_(d.no_wa));
    if (c.aktif) w.sh.getRange(ex._row, c.aktif).setValue(d.aktif === false ? 'Tidak' : 'Ya');
  } else {
    appendWali_(w, [waliRow_(w, d, nextId_(w.list.map(function (s) { return s.id; }), 'TK', 3), w.maxNo + 1)]);
  }
}

function saveSiswaBulk_(list) {
  const w = readWali_();
  const ids = w.list.map(function (s) { return s.id; });
  let no = w.maxNo;
  const rows = (list || []).filter(function (d) { return String(d.nama_anak || '').trim(); }).map(function (d) {
    const id = nextId_(ids, 'TK', 3); ids.push(id);
    return waliRow_(w, d, id, ++no);
  });
  if (rows.length) appendWali_(w, rows);
}

/* ================= transaksi ================= */

function readTrx_(list, map) {
  const out = [];
  list.forEach(function (e) {
    const s = map[e.id];
    const last = s.getLastRow();
    if (last < EV_ROW) return;
    s.getRange(EV_ROW, 1, last - EV_ROW + 1, T_HDR.length).getValues().forEach(function (r, i) {
      const masuk = n_(r[7]), keluar = n_(r[8]);
      if (!masuk && !keluar) return;
      if (!String(r[0]).trim()) { r[0] = nextTrxId_(); s.getRange(EV_ROW + i, 1).setValue(r[0]); }
      out.push({ id: String(r[0]), event_id: e.id, tanggal: fmtDate_(r[1]), keterangan: String(r[2] || ''), kategori: String(r[3] || 'Lainnya'),
        siswa_id: String(r[4] || ''), periode: fmtYm_(r[6]), jenis: masuk ? 'masuk' : 'keluar', nominal: masuk || keluar,
        nota_url: String(r[9] || ''), dibuat: r[10] instanceof Date ? String(r[10].getTime()) : String(r[10] || ''), oleh: String(r[11] || '') });
    });
  });
  const sh = trx_().getSheetByName(RINGKASAN);
  const n = sh.getLastRow() - U_ROW + 1;
  if (n > 0) {
    sh.getRange(U_ROW, U_COL, n, U_HDR.length).getValues().forEach(function (r, i) {
      const masuk = n_(r[4]), keluar = n_(r[5]);
      if (!masuk && !keluar) return;
      if (!String(r[0]).trim()) { r[0] = nextTrxId_(); sh.getRange(U_ROW + i, U_COL).setValue(r[0]); }
      out.push({ id: String(r[0]), event_id: 'UMUM', tanggal: fmtDate_(r[1]), keterangan: String(r[2] || ''), kategori: String(r[3] || 'Lainnya'),
        siswa_id: '', periode: '', jenis: masuk ? 'masuk' : 'keluar', nominal: masuk || keluar,
        nota_url: String(r[6] || ''), dibuat: r[7] instanceof Date ? String(r[7].getTime()) : String(r[7] || ''), oleh: String(r[8] || '') });
    });
  }
  return out;
}

function uploadNota_(d) {
  const m = String(d.nota || '').match(/^data:(.+?);base64,(.+)$/);
  if (!m) return '';
  const folder = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('FOLDER_ID'));
  const file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], 'nota_' + (d.tanggal || '') + '_' + String(d.keterangan || d.kategori || '').slice(0, 30) + '.jpg'));
  try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {}
  return file.getUrl();
}

function saveTransaksi_(d) {
  if (!d || !d.event_id) throw new Error('Pilih event');
  const items = (d.items && d.items.length) ? d.items : [{ periode: d.periode || '', nominal: d.nominal, keterangan: d.keterangan }];
  items.forEach(function (it) { if (!(n_(it.nominal) > 0)) throw new Error('Nominal harus lebih dari 0'); });
  const nota = d.nota ? uploadNota_(d) : '';
  const tgl = toDate_(d.tanggal) || new Date();
  const t = trx_();
  const oleh = USER_ ? USER_.nama : '';

  if (d.event_id === 'UMUM') {
    const sh = t.getSheetByName(RINGKASAN);
    hdrOleh_(sh, U_ROW - 1, U_COL + U_HDR.length - 1);
    const vals = sh.getRange(U_ROW, U_COL, Math.max(sh.getMaxRows() - U_ROW + 1, 1), 1).getValues();
    let lastIdx = -1;
    vals.forEach(function (r, i) { if (r[0] !== '') lastIdx = i; });
    const nom = n_(items[0].nominal), id = nextTrxId_();
    sh.getRange(U_ROW + lastIdx + 1, U_COL, 1, U_HDR.length).setValues([[id, tgl, d.keterangan || '', d.kategori || 'Lainnya',
      d.jenis === 'masuk' ? nom : '', d.jenis === 'keluar' ? nom : '', nota, new Date(), oleh]]);
    return [txOut_(d, id, nom, '', d.keterangan, nota)];
  }
  const s = evSheetFast_(String(d.event_id));
  if (!s) throw new Error('Event tidak ditemukan');
  hdrOleh_(s, EV_ROW - 1, T_HDR.length);
  let murid = d.nama_anak || '';
  if (d.siswa_id && !murid) {
    const w = readWali_().list.filter(function (x) { return x.id === String(d.siswa_id); })[0];
    murid = w ? w.nama_anak : '';
  }
  const out = [];
  const rows = items.map(function (it) {
    const nom = n_(it.nominal), id = nextTrxId_(), ket = it.keterangan || d.keterangan || '';
    out.push(txOut_(d, id, nom, it.periode || '', ket, nota));
    return [id, tgl, ket, d.kategori || 'Lainnya', d.siswa_id || '', murid, it.periode || '',
      d.jenis === 'masuk' ? nom : '', d.jenis === 'keluar' ? nom : '', nota, new Date(), oleh];
  });
  const start = Math.max(s.getLastRow(), EV_ROW - 1) + 1;
  s.getRange(start, 1, rows.length, T_HDR.length).setValues(rows);
  return out;
}
/** Sheet lama belum punya judul kolom "Oleh" → tambahkan (format disalin dari kolom sebelahnya) */
function hdrOleh_(sh, row, col) {
  const c = sh.getRange(row, col);
  if (String(c.getValue()).trim()) return;
  c.setValue('Oleh');
  sh.getRange(row, col - 1).copyFormatToRange(sh, col, col, row, row);
}
function txOut_(d, id, nom, periode, ket, nota) {
  return { id: id, event_id: String(d.event_id), tanggal: d.tanggal || Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd'), keterangan: ket || '',
    kategori: d.kategori || 'Lainnya', siswa_id: d.siswa_id || '', periode: periode, jenis: d.jenis === 'keluar' ? 'keluar' : 'masuk',
    nominal: nom, nota_url: nota, dibuat: String(Date.now()), oleh: USER_ ? USER_.nama : '' };
}

/** KOREKSI: batalkan satu transaksi utuh. Barisnya dihapus, isinya dicatat dulu ke sheet "Log Koreksi". */
const LOG_KOREKSI = 'Log Koreksi';
const H_LOG = ['Waktu Koreksi', 'Oleh', 'Alasan', 'Trx id', 'Event', 'Tanggal', 'Keterangan', 'Kategori', 'Name id', 'Nama Murid', 'Periode', 'Pemasukan', 'Pengeluaran', 'Nota'];
function logKoreksi_(alasan, evNama, r) {
  const t = trx_();
  let sh = t.getSheetByName(LOG_KOREKSI);
  if (!sh) {
    sh = t.insertSheet(LOG_KOREKSI);
    sh.getRange(1, 1, 1, H_LOG.length).setValues([H_LOG]).setFontWeight('bold').setBackground('#9b2c2c').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    sh.getRange('A:A').setNumberFormat('dd/mm/yyyy hh:mm');
    sh.getRange('F:F').setNumberFormat('dd/mm/yyyy');
    sh.getRange('K:K').setNumberFormat('@');
    sh.getRange('L:M').setNumberFormat('#,##0');
  }
  sh.appendRow([new Date(), USER_ ? USER_.nama : '', alasan || '', r.id, evNama, r.tanggal, r.ket, r.kat, r.sid || '', r.murid || '', r.periode || '', r.masuk, r.keluar, r.nota || '']);
}

/** Isi sheet "Log Koreksi" (300 terakhir, terbaru dulu) untuk layar Riwayat koreksi */
function riwayatKoreksi_() {
  const t = trx_();
  const sh = t ? t.getSheetByName(LOG_KOREKSI) : null;
  if (!sh) return [];
  const last = sh.getLastRow();
  if (last < 2) return [];
  const jml = Math.min(last - 1, 300), tz = tz_();
  return sh.getRange(last - jml + 1, 1, jml, H_LOG.length).getValues().reverse()
    .filter(function (r) { return String(r[3]).trim(); })
    .map(function (r) {
      return { waktu: r[0] instanceof Date ? Utilities.formatDate(r[0], tz, 'yyyy-MM-dd HH:mm') : String(r[0] || ''),
        oleh: String(r[1] || ''), alasan: String(r[2] || ''), id: String(r[3]), event: String(r[4] || ''), tanggal: fmtDate_(r[5]),
        keterangan: String(r[6] || ''), kategori: String(r[7] || ''), siswa_id: String(r[8] || ''), murid: String(r[9] || ''),
        periode: fmtYm_(r[10]), masuk: n_(r[11]), keluar: n_(r[12]), nota: String(r[13] || '') };
    });
}

function deleteTransaksi_(d) {
  const id = String(d && d.id || d);
  const alasan = d && d.alasan ? String(d.alasan) : '';
  const t = trx_();
  if (d && d.event_id === 'UMUM') {
    const sh = t.getSheetByName(RINGKASAN);
    const n = sh.getLastRow() - U_ROW + 1;
    const ids = n > 0 ? sh.getRange(U_ROW, U_COL, n, 1).getValues().map(function (r) { return String(r[0]); }) : [];
    const i = ids.indexOf(id);
    if (i < 0) throw new Error('Transaksi ' + id + ' tidak ditemukan (mungkin sudah dikoreksi)');
    const rg = sh.getRange(U_ROW + i, U_COL, 1, U_HDR.length), v = rg.getValues()[0];
    logKoreksi_(alasan, 'Di luar event', { id: v[0], tanggal: v[1], ket: v[2], kat: v[3], masuk: v[4], keluar: v[5], nota: v[6] });
    rg.deleteCells(SpreadsheetApp.Dimension.ROWS);
    return [];
  }
  const one = d && d.event_id ? evSheetFast_(String(d.event_id)) : null;
  let sheets = one ? [one] : [];
  if (!sheets.length) { const map = evSheets_(); sheets = Object.keys(map).map(function (k) { return map[k]; }); }
  for (let k = 0; k < sheets.length; k++) {
    const s = sheets[k], n = s.getLastRow() - EV_ROW + 1;
    if (n < 1) continue;
    const ids = s.getRange(EV_ROW, 1, n, 1).getValues().map(function (r) { return String(r[0]); });
    const i = ids.indexOf(id);
    if (i >= 0) {
      const v = s.getRange(EV_ROW + i, 1, 1, T_HDR.length).getValues()[0];
      logKoreksi_(alasan, s.getName(), { id: v[0], tanggal: v[1], ket: v[2], kat: v[3], sid: v[4], murid: v[5], periode: v[6], masuk: v[7], keluar: v[8], nota: v[9] });
      s.deleteRow(EV_ROW + i);
      return [];
    }
  }
  throw new Error('Transaksi ' + id + ' tidak ditemukan (mungkin sudah dikoreksi)');
}

/* ================= pengaturan & load ================= */

function saveSetting_(d) {
  const props = PropertiesService.getScriptProperties();
  if (d.nama) props.setProperty('NAMA', String(d.nama).trim());
}

function load_() {
  const props = PropertiesService.getScriptProperties();
  const s = sync_();
  return {
    siswa: readWali_().list.map(function (w) { return { id: w.id, no: w.no, kelas: w.kelas, nama_wali: w.nama_wali, nama_anak: w.nama_anak, no_wa: w.no_wa, aktif: w.aktif }; }),
    event: s.list.map(function (e) { return { id: e.id, nama: e.nama, mulai: e.mulai, selesai: e.selesai, budget: e.budget, iuran: e.iuran, kategori: e.kategori, catatan: e.catatan }; }),
    transaksi: readTrx_(s.list, s.map),
    settings: { nama: props.getProperty('NAMA') || 'Kas Event TK', activeEvent: props.getProperty('ACTIVE_EVENT') || '',
      masterUrl: SpreadsheetApp.getActive().getUrl(), trxUrl: trx_().getUrl() }
  };
}
