/*
 * Laporan PDF Kas Event TK — dibuat langsung di HP (jsPDF + autotable, folder lib/), bisa dibagikan ke WA.
 * Dimuat hanya saat dibutuhkan (lihat pdfSiapkan di app.js). Memakai fungsi global app.js:
 * events, evById, UMUM, calc, stName, bln, tgl, BL, perLabel, KAT_COL, S, today.
 *
 * Isi laporan (urut):
 *  1. Kepala: LAPORAN KAS, nama kelas/sekolah, event, periode
 *  2. Ringkasan 4 kotak: saldo awal, pemasukan, pengeluaran, saldo akhir + 1 kalimat penjelasan
 *  3. Budget (bila satu event dan ada budget): batang terpakai vs budget
 *  4. Pemasukan: iuran digabung per event (jumlah anak & bulan), lainnya per transaksi
 *  5. Pengeluaran: per transaksi + ada nota/tidak, lalu batang "untuk apa saja uangnya" per kategori
 *  6. Status iuran per event (per tanggal akhir periode) + opsional daftar nama yang belum bayar
 *  7. Opsional lampiran: rekap iuran per anak per bulan
 *  Kaki halaman: dibuat kapan & oleh siapa, nomor halaman.
 */
var PDFX = (function () {
  var C = { tx: [74, 51, 32], tx2: [134, 112, 79], tx3: [181, 161, 127], acc: [242, 176, 61], cream: [251, 245, 230],
    card: [255, 253, 247], zebra: [253, 249, 238], line: [236, 222, 193], green: [74, 134, 40], red: [207, 74, 64], amber: [173, 106, 10], blue: [59, 123, 192] };
  var W = 210, H = 297, M = 14;

  function rp(n) { return 'Rp ' + Math.round(Number(n) || 0).toLocaleString('id-ID'); }
  function tglS(s) { var p = String(s || '').split('-'); return p.length < 3 ? s : (+p[2]) + ' ' + BL[(+p[1]) - 1]; }
  function hex(h) { h = String(h || '#6b6b6b').replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function bersih(s) { return String(s == null ? '' : s).replace(/[^\x20-\x7E -ÿ–—‘’“”•…]/g, '').trim(); }

  function gambar(url) {
    return fetch(url).then(function (r) { return r.blob(); }).then(function (b) {
      return new Promise(function (res) { var f = new FileReader(); f.onload = function () { res(f.result); }; f.onerror = function () { res(null); }; f.readAsDataURL(b); });
    }).catch(function () { return null; });
  }

  function buat(o) {
    return gambar('img/head.jpg').then(function (img) {
      var doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
      var at = window.autoTable;
      var satu = o.ev !== 'ALL', evs = satu ? [evById(o.ev) || UMUM] : events().concat([UMUM]);
      var ids = evs.map(function (e) { return String(e.id); });
      var judul = satu ? evs[0].nama : 'Semua event';
      var semua = S.data.transaksi.filter(function (t) { return !t._req && ids.indexOf(String(t.event_id)) >= 0; });
      var sgn = function (t) { return (t.jenis === 'masuk' ? 1 : -1) * (Number(t.nominal) || 0); };
      var sebelum = semua.filter(function (t) { return String(t.tanggal) < o.dari; });
      var dalam = semua.filter(function (t) { return String(t.tanggal) >= o.dari && String(t.tanggal) <= o.sampai; })
        .sort(function (a, b) { return (String(a.tanggal) + a.id).localeCompare(String(b.tanggal) + b.id); });
      var tIn = dalam.filter(function (t) { return t.jenis === 'masuk'; }), tOut = dalam.filter(function (t) { return t.jenis === 'keluar'; });
      var awal = sebelum.reduce(function (s, t) { return s + sgn(t); }, 0);
      var masuk = tIn.reduce(function (s, t) { return s + Number(t.nominal); }, 0);
      var keluar = tOut.reduce(function (s, t) { return s + Number(t.nominal); }, 0);
      var akhir = awal + masuk - keluar, per = perLabel(o.dari, o.sampai);
      var evNama = function (id) { var e = evById(id); return e ? e.nama : '-'; };
      var y;

      function font(gaya, ukuran, warna) { doc.setFont('helvetica', gaya); doc.setFontSize(ukuran); doc.setTextColor.apply(doc, warna || C.tx); }
      function ruang(perlu) { if (y + perlu > H - 22) { doc.addPage(); y = 18; } }
      function judulSeksi(t, sub) {
        ruang(22);
        font('bold', 12.5); doc.text(t, M, y);
        doc.setDrawColor.apply(doc, C.acc); doc.setLineWidth(0.9); doc.line(M, y + 1.8, M + 14, y + 1.8);
        if (sub) { font('normal', 8.5, C.tx2); doc.text(sub, W - M, y, { align: 'right' }); }
        y += 6;
      }
      var gayaTabel = {
        theme: 'striped', margin: { left: M, right: M, bottom: 20 }, rowPageBreak: 'avoid',
        styles: { font: 'helvetica', fontSize: 9, textColor: C.tx, cellPadding: { top: 1.8, bottom: 1.8, left: 2, right: 2 }, lineColor: C.line, valign: 'middle' },
        headStyles: { fillColor: C.cream, textColor: C.tx2, fontStyle: 'bold', fontSize: 8.5 },
        alternateRowStyles: { fillColor: C.zebra }, bodyStyles: { fillColor: [255, 255, 255] },
        footStyles: { fillColor: C.cream, fontStyle: 'bold', fontSize: 9.5 }
      };
      function tabel(opsi) { at(doc, Object.assign({}, gayaTabel, opsi, { startY: y })); y = doc.lastAutoTable.finalY + 7; }

      /* ---------- 1. kepala ---------- */
      doc.setFillColor.apply(doc, C.cream); doc.rect(0, 0, W, 38, 'F');
      doc.setDrawColor.apply(doc, C.acc); doc.setLineWidth(1.4); doc.line(0, 38, W, 38);
      var tx0 = M;
      if (img) { doc.addImage(img, 'JPEG', M, 7, 24, 24); doc.setDrawColor.apply(doc, C.line); doc.setLineWidth(0.6); doc.roundedRect(M, 7, 24, 24, 4, 4, 'S'); tx0 = M + 29; }
      font('bold', 18); doc.text('LAPORAN KAS', tx0, 15);
      font('normal', 10, C.tx2); doc.text(bersih(S.data.settings.nama || 'Kas Event TK'), tx0, 21.5);
      font('bold', 12); doc.text(doc.splitTextToSize(bersih(judul), 92)[0], tx0, 28.5);
      font('normal', 8.5, C.tx2); doc.text('PERIODE', W - M, 13, { align: 'right' });
      font('bold', 12); doc.text(per, W - M, 20, { align: 'right' });
      font('normal', 8.5, C.tx2); doc.text(tgl(o.dari) + ' s.d. ' + tgl(o.sampai), W - M, 26, { align: 'right' });
      y = 48;

      /* ---------- 2. ringkasan ---------- */
      judulSeksi('Ringkasan');
      var kotak = [
        ['Saldo awal', rp(awal), 'sebelum ' + tglS(o.dari), C.tx],
        ['Pemasukan', '+ ' + rp(masuk), tIn.length + ' transaksi', C.green],
        ['Pengeluaran', '- ' + rp(keluar), tOut.length + ' transaksi', C.red],
        ['Saldo akhir', rp(akhir), 'per ' + tglS(o.sampai), C.tx]
      ];
      var gap = 3, bw = (W - 2 * M - gap * 3) / 4;
      kotak.forEach(function (k, i) {
        var x = M + i * (bw + gap), akhirnya = i === 3;
        doc.setFillColor.apply(doc, akhirnya ? C.cream : C.card); doc.setDrawColor.apply(doc, akhirnya ? C.acc : C.line); doc.setLineWidth(akhirnya ? 0.8 : 0.4);
        doc.roundedRect(x, y, bw, 21, 3, 3, 'FD');
        font('normal', 8, C.tx2); doc.text(k[0], x + 3.5, y + 5.5);
        var uk = 12; font('bold', uk, k[3]);
        while (doc.getTextWidth(k[1]) > bw - 6 && uk > 7) { uk -= 0.5; doc.setFontSize(uk); }
        doc.text(k[1], x + 3.5, y + 12.5);
        font('normal', 7.5, C.tx3); doc.text(k[2], x + 3.5, y + 18);
      });
      y += 28;
      var beda = masuk - keluar;
      var kalimat = 'Selama periode ini kas ' + (beda > 0 ? 'bertambah ' + rp(beda) : beda < 0 ? 'berkurang ' + rp(-beda) : 'tidak berubah') +
        '. Uang kas yang ada per ' + tgl(o.sampai) + ' sebesar ' + rp(akhir) + '.';
      font('normal', 10); var bar1 = doc.splitTextToSize(kalimat, W - 2 * M); doc.text(bar1, M, y); y += bar1.length * 5 + 4;

      /* ---------- 3. budget (satu event) ---------- */
      if (satu && evs[0].id !== 'UMUM' && Number(evs[0].budget) > 0) {
        var bud = Number(evs[0].budget);
        var pakai = semua.filter(function (t) { return t.jenis === 'keluar' && String(t.tanggal) <= o.sampai; }).reduce(function (s, t) { return s + Number(t.nominal); }, 0);
        var pc = Math.round(pakai / bud * 100);
        ruang(22);
        judulSeksi('Budget event', 'per ' + tgl(o.sampai));
        font('normal', 9.5); doc.text('Kebutuhan ' + rp(bud) + '   ·   terpakai ' + rp(pakai) + ' (' + pc + '%)   ·   sisa ' + rp(bud - pakai), M, y + 1);
        y += 4;
        doc.setFillColor.apply(doc, C.line); doc.roundedRect(M, y, W - 2 * M, 4.5, 2.2, 2.2, 'F');
        if (pakai > 0) { doc.setFillColor.apply(doc, pakai > bud ? C.red : C.blue); doc.roundedRect(M, y, Math.max(4.5, (W - 2 * M) * Math.min(1, pakai / bud)), 4.5, 2.2, 2.2, 'F'); }
        y += 12;
      }

      /* ---------- 4. pemasukan ---------- */
      judulSeksi('Pemasukan', tIn.length ? tIn.length + ' transaksi' : '');
      var baris = [], grup = {};
      tIn.forEach(function (t) {
        if (t.kategori === 'Iuran' && t.siswa_id) {
          var g = grup[t.event_id] = grup[t.event_id] || { ev: t.event_id, n: 0, anak: {}, bulan: {}, jml: 0, a: t.tanggal, b: t.tanggal };
          g.n++; g.anak[t.siswa_id] = 1; if (t.periode) g.bulan[t.periode] = 1; g.jml += Number(t.nominal);
          if (t.tanggal < g.a) g.a = t.tanggal; if (t.tanggal > g.b) g.b = t.tanggal;
        }
      });
      var sudahGrup = {};
      tIn.forEach(function (t) {
        if (t.kategori === 'Iuran' && t.siswa_id) {
          if (sudahGrup[t.event_id]) return; sudahGrup[t.event_id] = 1;
          var g = grup[t.event_id], bl = Object.keys(g.bulan).sort();
          var anak = Object.keys(g.anak).length;
          var sub = anak + ' anak · ' + g.n + ' pembayaran' + (bl.length ? ' · untuk ' + (bl.length > 3 ? bln(bl[0]) + ' – ' + bln(bl[bl.length - 1]) : bl.map(bln).join(', ')) : '');
          baris.push([g.a === g.b ? tglS(g.a) : g.a.slice(0, 7) === g.b.slice(0, 7) ? (+g.a.slice(8)) + '–' + tglS(g.b) : tglS(g.a) + ' – ' + tglS(g.b), bersih('Iuran ' + evNama(g.ev)) + '\n' + sub, rp(g.jml)]);
        } else {
          baris.push([tglS(t.tanggal), bersih(t.keterangan || t.kategori) + '\n' + t.kategori + (satu ? '' : ' · ' + bersih(evNama(t.event_id))), rp(t.nominal)]);
        }
      });
      if (baris.length) {
        tabel({ head: [['Tanggal', 'Uraian', 'Jumlah']], body: baris, foot: [['', 'Total pemasukan', rp(masuk)]],
          columnStyles: { 0: { cellWidth: 26 }, 2: { cellWidth: 34, halign: 'right' } },
          didParseCell: function (d) { if (d.column.index === 2) { d.cell.styles.halign = 'right'; if (d.section === 'foot') d.cell.styles.textColor = C.green; } } });
      } else { font('italic', 9.5, C.tx2); doc.text('Tidak ada pemasukan pada periode ini.', M, y + 1); y += 9; }

      /* ---------- 5. pengeluaran ---------- */
      judulSeksi('Pengeluaran', tOut.length ? tOut.length + ' transaksi' : '');
      if (tOut.length) {
        tabel({ head: [['Tanggal', 'Uraian', 'Nota', 'Jumlah']],
          body: tOut.map(function (t) { return [tglS(t.tanggal), bersih(t.keterangan || t.kategori) + '\n' + t.kategori + (satu ? '' : ' · ' + bersih(evNama(t.event_id))), t.nota_url ? 'Ada' : '-', rp(t.nominal)]; }),
          foot: [['', 'Total pengeluaran', '', rp(keluar)]],
          columnStyles: { 0: { cellWidth: 26 }, 2: { cellWidth: 14, halign: 'center' }, 3: { cellWidth: 34, halign: 'right' } },
          didParseCell: function (d) { if (d.column.index === 3) { d.cell.styles.halign = 'right'; if (d.section === 'foot') d.cell.styles.textColor = C.red; } } });
        // untuk apa saja uangnya
        var kat = {}; tOut.forEach(function (t) { kat[t.kategori] = (kat[t.kategori] || 0) + Number(t.nominal); });
        var ks = Object.keys(kat).sort(function (a, b) { return kat[b] - kat[a]; });
        ruang(14 + Math.ceil(ks.length / 3) * 5);
        font('bold', 9.5); doc.text('Uang keluar dipakai untuk:', M, y); y += 3;
        var x = M, lebar = W - 2 * M;
        ks.forEach(function (k) { var w = lebar * kat[k] / keluar; doc.setFillColor.apply(doc, hex(KAT_COL[k])); doc.rect(x, y, w, 5, 'F'); x += w; });
        y += 9;
        ks.forEach(function (k, i) {
          var cx = M + (i % 3) * (lebar / 3), cy = y + Math.floor(i / 3) * 5;
          doc.setFillColor.apply(doc, hex(KAT_COL[k])); doc.circle(cx + 1.3, cy - 1.1, 1.3, 'F');
          font('normal', 8.5); doc.text(k + '  ' + Math.round(kat[k] / keluar * 100) + '%  (' + rp(kat[k]) + ')', cx + 4, cy);
        });
        y += Math.ceil(ks.length / 3) * 5 + 6;
      } else { font('italic', 9.5, C.tx2); doc.text('Tidak ada pengeluaran pada periode ini.', M, y + 1); y += 9; }

      /* ---------- 6. status iuran ---------- */
      var evIuran = evs.filter(function (e) { return e.id !== 'UMUM' && Number(e.iuran) > 0; });
      if (evIuran.length) {
        judulSeksi('Status iuran', 'per ' + tgl(o.sampai));
        var cs = evIuran.map(function (e) { return { e: e, c: calc(e, o.sampai) }; });
        tabel({ head: [['Event', 'Lunas / lancar', 'Nunggak / sebagian', 'Belum bayar', 'Terkumpul']],
          body: cs.map(function (x) {
            var c = x.c;
            return [bersih(x.e.nama) + '\n' + (c.bulanan ? rp(c.iuran) + ' / bulan · ' + c.rows.length + ' anak' : rp(c.iuran) + ' sekali bayar · ' + c.rows.length + ' anak'),
              c.lunas + ' anak', c.sebagian + ' anak', c.belum + ' anak', rp(c.terkumpul) + '\ndari ' + rp(c.target)];
          }),
          columnStyles: { 1: { halign: 'center', cellWidth: 24 }, 2: { halign: 'center', cellWidth: 28 }, 3: { halign: 'center', cellWidth: 22 }, 4: { halign: 'right', cellWidth: 36 } },
          didParseCell: function (d) {
            if (d.section !== 'body') return;
            var c = cs[d.row.index].c;
            if (d.column.index === 1) d.cell.styles.textColor = C.green;
            if (d.column.index === 2) d.cell.styles.textColor = c.bulanan ? C.red : C.amber;
            if (d.column.index === 3) d.cell.styles.textColor = c.bulanan ? C.amber : C.red;
          } });
        if (cs.some(function (x) { return x.c.bulanan; })) {
        font('normal', 8, C.tx2);
        var ket = doc.splitTextToSize('Iuran bulanan: "Nunggak" = ada bulan yang sudah lewat belum lunas; "Belum bayar" = hanya bulan berjalan yang belum dibayar.', W - 2 * M);
        y -= 4; doc.text(ket, M, y); y += ket.length * 4 + 4;
        }

        if (o.belum) {
          cs.forEach(function (x) {
            var b = x.c.rows.filter(function (r) { return r.st !== 'lunas'; });
            if (!b.length) return;
            ruang(18);
            font('bold', 10); doc.text('Belum lunas · ' + bersih(x.e.nama) + ' (' + b.length + ' anak)', M, y); y += 2;
            tabel({ head: [['No', 'Nama anak', 'Kelas', 'Keterangan']],
              body: b.map(function (r, i) {
                var k = x.c.bulanan ? (r.st === 'sebagian' ? 'Nunggak ' + r.tung.map(bln).join(', ') + (r.blm.length ? '; belum bayar ' + bln(r.blm[0]) : '') : 'Belum bayar ' + bln(r.blm[0]))
                  : (r.p ? 'Sudah ' + rp(r.p) + ', kurang ' + rp(r.sisa) : 'Belum bayar');
                return [i + 1, bersih(r.s.nama_anak), r.s.kelas || '-', k];
              }),
              columnStyles: { 0: { cellWidth: 10, halign: 'center' }, 2: { cellWidth: 16, halign: 'center' } } });
          });
        }
      }

      /* ---------- 7. lampiran rekap per anak ---------- */
      if (o.rekap && evIuran.length) {
        var lampPertama = true;
        evIuran.forEach(function (e) {
          var c = calc(e, o.sampai);
          if (!c.rows.length) return;
          if (lampPertama) { doc.addPage(); y = 18; lampPertama = false; } else { y += 3; ruang(40); }
          judulSeksi('Lampiran · Rekap iuran per anak', bersih(e.nama) + ' · per ' + tgl(o.sampai));
          if (c.bulanan) {
            var ms = c.ms.filter(function (m) { return m <= String(o.sampai).slice(0, 7); });
            if (!ms.length) ms = c.ms.slice(0, 1);
            var lw = Math.max(9, Math.min(16, (W - 2 * M - 70) / ms.length));
            var cols = { 0: { cellWidth: 8, halign: 'center' }, 2: { cellWidth: 13, halign: 'center' } };
            ms.forEach(function (m, i) { cols[3 + i] = { cellWidth: lw, halign: 'center', fontSize: ms.length > 8 ? 6.5 : 7.5 }; });
            tabel({ head: [['No', 'Nama anak', 'Kelas'].concat(ms.map(function (m) { return BL[(+m.slice(5, 7)) - 1] + ' ' + m.slice(2, 4); }))],
              body: c.rows.map(function (r, i) {
                return [i + 1, bersih(r.s.nama_anak), r.s.kelas || '-'].concat(ms.map(function (m) {
                  var x = r.mrows.filter(function (z) { return z.m === m; })[0];
                  return !x ? '' : x.ok ? 'Lunas' : x.paid ? 'Kurang' : x.due ? 'Belum' : '';
                }));
              }),
              styles: Object.assign({}, gayaTabel.styles, { fontSize: 8, cellPadding: 1.4 }),
              columnStyles: cols,
              didParseCell: function (d) {
                if (d.section !== 'body' || d.column.index < 3) return;
                var v = d.cell.raw; d.cell.styles.textColor = v === 'Lunas' ? C.green : v === 'Kurang' ? C.amber : v === 'Belum' ? C.red : C.tx3;
                if (v) d.cell.styles.fontStyle = 'bold';
              } });
            font('normal', 8, C.tx2); doc.text('Lunas = sudah dibayar penuh · Kurang = dibayar sebagian · Belum = sudah jatuh tempo tapi belum dibayar', M, y - 3); y += 3;
          } else {
            tabel({ head: [['No', 'Nama anak', 'Kelas', 'Sudah bayar', 'Status']],
              body: c.rows.map(function (r, i) { return [i + 1, bersih(r.s.nama_anak), r.s.kelas || '-', r.p ? rp(r.p) : '-', stName(c, r.st)]; }),
              columnStyles: { 0: { cellWidth: 10, halign: 'center' }, 2: { cellWidth: 16, halign: 'center' }, 3: { halign: 'right', cellWidth: 32 }, 4: { cellWidth: 24, halign: 'center' } },
              didParseCell: function (d) { if (d.section === 'body' && d.column.index === 4) { var st = c.rows[d.row.index].st; d.cell.styles.textColor = st === 'lunas' ? C.green : st === 'sebagian' ? C.amber : C.red; d.cell.styles.fontStyle = 'bold'; } } });
          }
        });
      }

      /* ---------- kaki halaman ---------- */
      var n = doc.getNumberOfPages(), skr = new Date();
      var dibuat = 'Dibuat ' + tgl(today()) + ' ' + String(skr.getHours()).padStart(2, '0') + '.' + String(skr.getMinutes()).padStart(2, '0') + (S.user ? ' oleh ' + bersih(S.user.nama) : '') + ' · Bukti nota tersimpan dan dapat dilihat bila diperlukan.';
      for (var i = 1; i <= n; i++) {
        doc.setPage(i);
        doc.setDrawColor.apply(doc, C.line); doc.setLineWidth(0.3); doc.line(M, H - 14, W - M, H - 14);
        font('normal', 7.5, C.tx2);
        doc.text(dibuat, M, H - 9.5);
        doc.text('Halaman ' + i + ' dari ' + n, W - M, H - 9.5, { align: 'right' });
      }

      var nama = ('Laporan Kas ' + bersih(judul) + ' ' + per).replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim() + '.pdf';
      return { blob: doc.output('blob'), nama: nama, judul: 'Laporan Kas ' + judul, periode: per, halaman: n,
        teks: 'Laporan kas ' + judul + ' periode ' + per + '. Terima kasih 🙏' };
    });
  }
  return { buat: buat };
})();
