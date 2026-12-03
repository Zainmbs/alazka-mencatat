/* Kas Event TK — layar pembuka beranimasi (gaya "motion graphics").
 * Alur ±3,9 detik: wajah jerapah memenuhi layar & berkedip → mundur memperlihatkan kepala jerapah
 * → mengecil, mengantuk, melompat → masuk ke lencana bulat (sama dengan logo) → terbang ke tempat
 * logo di halaman masuk / kartu saldo, sementara halaman di bawahnya muncul.
 * Dipanggil dari app.js: SPLASH.siap() saat halaman tujuan sudah dirender, SPLASH.selesai(cb).
 * Ketuk layar untuk melewati. */
(function () {
  var sp = document.getElementById('splash');
  if (!sp) return;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var bisa = !!(sp.animate) && !reduce;
  var siapFlag = false, introBeres = false, terbang = false, tamat = false, cbs = [], A = [];
  var KUNING = '#f7c64f', GARIS = '#6b4423';

  var svgJerapah =
    '<svg class="spg-j" viewBox="0 0 200 250" width="200" height="250" aria-hidden="true">' +
    '<defs>' +
    '<clipPath id="spHeadClip"><path d="M100 40C150 40 168 62 166 108C164 150 158 190 100 192C42 190 36 150 34 108C32 62 50 40 100 40Z"/></clipPath>' +
    '<linearGradient id="spNeckG" gradientUnits="userSpaceOnUse" x1="0" y1="236" x2="0" y2="315"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>' +
    '<mask id="spNeckM" maskUnits="userSpaceOnUse" x="-50" y="150" width="300" height="300"><rect x="-50" y="150" width="300" height="300" fill="url(#spNeckG)"/></mask>' +
    '</defs>' +
    /* leher (memudar ke bawah) */
    '<g mask="url(#spNeckM)"><path d="M72 170V420H128V170Z" fill="' + KUNING + '" stroke="' + GARIS + '" stroke-width="3.5"/>' +
    '<circle cx="88" cy="214" r="7" fill="#e8933f"/><circle cx="114" cy="238" r="9" fill="#b8763d"/><circle cx="90" cy="266" r="6" fill="#e8933f"/></g>' +
    /* tanduk */
    '<rect x="74" y="26" width="10" height="38" rx="5" fill="' + KUNING + '" stroke="' + GARIS + '" stroke-width="3"/>' +
    '<rect x="116" y="26" width="10" height="38" rx="5" fill="' + KUNING + '" stroke="' + GARIS + '" stroke-width="3"/>' +
    '<circle cx="79" cy="25" r="9" fill="#c98a3f" stroke="' + GARIS + '" stroke-width="3"/>' +
    '<circle cx="121" cy="25" r="9" fill="#c98a3f" stroke="' + GARIS + '" stroke-width="3"/>' +
    /* telinga */
    '<g class="spg-ek"><g transform="translate(44 72) rotate(-38)"><ellipse rx="24" ry="17" fill="' + KUNING + '" stroke="' + GARIS + '" stroke-width="3"/><ellipse cx="-2" rx="14" ry="9" fill="#f2a65a"/></g></g>' +
    '<g class="spg-ek2"><g transform="translate(156 72) rotate(38)"><ellipse rx="24" ry="17" fill="' + KUNING + '" stroke="' + GARIS + '" stroke-width="3"/><ellipse cx="2" rx="14" ry="9" fill="#f2a65a"/></g></g>' +
    /* kepala + bintik */
    '<path d="M100 40C150 40 168 62 166 108C164 150 158 190 100 192C42 190 36 150 34 108C32 62 50 40 100 40Z" fill="' + KUNING + '"/>' +
    '<g clip-path="url(#spHeadClip)">' +
    '<circle cx="100" cy="50" r="9" fill="#e8933f"/><circle cx="70" cy="56" r="6" fill="#b8763d"/><circle cx="133" cy="58" r="8" fill="#b8763d"/>' +
    '<circle cx="38" cy="120" r="11" fill="#e8933f"/><circle cx="163" cy="126" r="9" fill="#b8763d"/><circle cx="46" cy="166" r="9" fill="#b8763d"/>' +
    '<circle cx="157" cy="170" r="11" fill="#e8933f"/><circle cx="124" cy="186" r="7" fill="#b8763d"/><circle cx="80" cy="188" r="8" fill="#e8933f"/>' +
    '</g>' +
    '<path d="M100 40C150 40 168 62 166 108C164 150 158 190 100 192C42 190 36 150 34 108C32 62 50 40 100 40Z" fill="none" stroke="' + GARIS + '" stroke-width="3.5"/>' +
    /* pipi */
    '<ellipse cx="63" cy="134" rx="12" ry="7.5" fill="#f4a090" opacity=".8"/><ellipse cx="137" cy="134" rx="12" ry="7.5" fill="#f4a090" opacity=".8"/>' +
    /* mata (dikedipkan lewat .spg-m) */
    '<g transform="translate(75 110)"><g class="spg-m"><ellipse rx="7.5" ry="9.5" fill="#3a2416"/><circle cx="-2.4" cy="-3.6" r="2.6" fill="#fff"/></g></g>' +
    '<g transform="translate(125 110)"><g class="spg-m"><ellipse rx="7.5" ry="9.5" fill="#3a2416"/><circle cx="-2.4" cy="-3.6" r="2.6" fill="#fff"/></g></g>' +
    /* hidung + mulut */
    '<path d="M91 125q2.5-3.5 5 0M104 125q2.5-3.5 5 0" fill="none" stroke="' + GARIS + '" stroke-width="2.4" stroke-linecap="round"/>' +
    '<path class="spg-mu" d="M87 141q6.5 8 13 0q6.5 8 13 0" fill="none" stroke="' + GARIS + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' +
    '</svg>';
  /* lencana bulat di belakang jerapah: cincin cokelat, krem, langit + kilau */
  var svgLencana =
    '<svg class="spg-l" viewBox="-20 14 240 240" width="240" height="240" aria-hidden="true">' +
    '<defs><linearGradient id="spSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9d9ef"/><stop offset="1" stop-color="#d4edf8"/></linearGradient></defs>' +
    '<circle cx="100" cy="134" r="118" fill="' + GARIS + '"/><circle cx="100" cy="134" r="113" fill="#fbf0d8"/><circle cx="100" cy="134" r="105" fill="url(#spSky)"/>' +
    '</svg>';
  var kilau = '';
  [[18, 92, 7], [178, 70, 9], [170, 182, 6], [30, 196, 8], [150, 36, 5]].forEach(function (k, i) {
    kilau += '<i class="spg-k" style="left:' + (k[0] - k[2]) + 'px;top:' + (k[1] - k[2]) + 'px;width:' + 2 * k[2] + 'px;height:' + 2 * k[2] + 'px"></i>';
  });

  sp.innerHTML =
    '<div class="spg-mv"><div class="spg-z"><div class="spg-s">' + svgLencana + kilau + svgJerapah +
    '<img class="spg-img" src="img/jerapah.png" alt=""></div></div></div>' +
    '<div class="spg-hint">Kas Event TK</div>';

  var mv = sp.querySelector('.spg-mv'), z = sp.querySelector('.spg-z'), s = sp.querySelector('.spg-s');
  var jer = sp.querySelector('.spg-j'), lenc = sp.querySelector('.spg-l'), img = sp.querySelector('.spg-img');
  var mata = sp.querySelectorAll('.spg-m'), mulut = sp.querySelector('.spg-mu'), hint = sp.querySelector('.spg-hint');
  var kl = sp.querySelectorAll('.spg-k'), telinga = sp.querySelectorAll('.spg-ek,.spg-ek2');

  function an(el, kf, delay, dur, ease) {
    var a = el.animate(kf, { delay: delay, duration: dur, easing: ease || 'ease', fill: 'forwards' });
    A.push(a); return a;
  }
  function kedip(t) {
    for (var i = 0; i < mata.length; i++) an(mata[i], [{ transform: 'scaleY(1)' }, { transform: 'scaleY(.1)', offset: .45 }, { transform: 'scaleY(1)' }], t, 190, 'ease-in-out');
  }

  /* skala awal: wajah memenuhi layar (mata ±150 px terpisah di HP) */
  var S0 = Math.max(3.4, Math.min(innerWidth, 700) / 115);
  var OUT = 'cubic-bezier(.22,1,.36,1)', INOUT = 'cubic-bezier(.65,0,.35,1)', PANTUL = 'cubic-bezier(.34,1.56,.64,1)';
  var T_LENCANA = 2500, T_TERBANG = 3150;

  if (bisa) {
    sp.classList.add('anim');
    var bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#fbf5e6';
    /* 0–0,65 dtk: layar penuh kuning, wajah dekat sekali, kedip */
    an(sp, [{ backgroundColor: KUNING }, { backgroundColor: bg }], 700, 420, 'ease-in');
    kedip(330);
    an(mulut, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(1.18) translateY(1px)' }, { transform: 'scaleX(1)' }], 120, 420, 'ease-in-out');
    /* 0,62–1,24: mundur, kepala jerapah terlihat besar; 1,24–1,76: mengecil ke ukuran maskot (memantul) */
    z.style.transform = 'scale(' + S0 + ')';
    an(z, [{ transform: 'scale(' + S0 + ')', easing: INOUT }, { transform: 'scale(2.3)', offset: .54, easing: PANTUL }, { transform: 'scale(1)' }], 620, 1140, 'linear');
    /* telinga mengibas saat mendarat */
    for (var i = 0; i < telinga.length; i++) an(telinga[i], [{ transform: 'rotate(0)' }, { transform: 'rotate(' + (i ? 14 : -14) + 'deg)', offset: .35 }, { transform: 'rotate(0)' }], 1600, 450, 'ease-in-out');
    /* 1,75–2,6: mengantuk (gepeng, mata sayu) lalu melompat segar */
    an(s, [{ transform: 'scale(1,1)' }, { transform: 'scale(1.12,.86)', offset: .32 }, { transform: 'scale(1.12,.86)', offset: .5 },
      { transform: 'translateY(-26px) scale(.93,1.09)', offset: .72 }, { transform: 'translateY(0) scale(1.03,.97)', offset: .88 }, { transform: 'scale(1,1)' }], 1760, 860, 'ease-in-out');
    for (var j = 0; j < mata.length; j++) an(mata[j], [{ transform: 'scaleY(1)' }, { transform: 'scaleY(.22)', offset: .3 }, { transform: 'scaleY(.22)', offset: .62 },
      { transform: 'scale(1.18)', offset: .8 }, { transform: 'scale(1)' }], 1760, 760, 'ease-in-out');
    kedip(2700);
    /* 2,5–3,1: lencana bulat tumbuh, jerapah masuk ke dalam lingkaran, kilau muncul */
    an(lenc, [{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], T_LENCANA, 520, PANTUL);
    an(jer, [{ clipPath: 'circle(420px at 100px 134px)', transform: 'scale(1)' }, { clipPath: 'circle(119px at 100px 134px)', transform: 'translateY(6px) scale(.88)' }], T_LENCANA, 520, OUT);
    for (var k = 0; k < kl.length; k++) an(kl[k], [{ transform: 'scale(0) rotate(0)', opacity: 0 }, { transform: 'scale(1.3) rotate(45deg)', opacity: 1, offset: .6 }, { transform: 'scale(1) rotate(45deg)', opacity: 1 }], T_LENCANA + 220 + k * 70, 380, 'ease-out');
    an(hint, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], 2650, 380, 'ease-out');
    /* 2,95–3,15: berganti halus ke gambar logo asli */
    an(s, [{ transform: 'scale(1)' }, { transform: 'scale(1.07)', offset: .4 }, { transform: 'scale(1)' }], 2930, 320, 'ease-in-out');
    an(img, [{ opacity: 0 }, { opacity: 1 }], 2960, 140, 'ease');
    an(jer, [{ opacity: 1 }, { opacity: 0 }], 3010, 130, 'ease');
    for (var m = 0; m < kl.length; m++) an(kl[m], [{ opacity: 1 }, { opacity: 0 }], 3000, 200, 'ease');
    setTimeout(function () { introBeres = true; cobaTerbang(); }, T_TERBANG);
    sp.addEventListener('click', lewati);
  }

  function lewati() {
    if (terbang || tamat) return;
    A.forEach(function (a) { try { a.finish(); } catch (e) {} });
    introBeres = true; cobaTerbang();
  }

  function target() {
    var c = ['#login:not([hidden]) #loginLogo img', '#app:not([hidden]) .hero .hm img'];
    for (var i = 0; i < c.length; i++) {
      var el = document.querySelector(c[i]);
      if (el) { var r = el.getBoundingClientRect(); if (r.width > 20 && r.bottom > 0 && r.top < innerHeight) return el; }
    }
    return null;
  }

  function cobaTerbang() {
    if (!siapFlag || !introBeres || terbang) return;
    terbang = true;
    /* tunggu satu frame supaya halaman tujuan sudah tersusun */
    requestAnimationFrame(function () { requestAnimationFrame(terbangKe); });
  }

  function terbangKe() {
    var tg = target(), dur = 640;
    document.body.classList.add('sp-in');
    an(hint, [{ opacity: 1 }, { opacity: 0 }], 0, 200, 'ease');
    an(sp, [{ backgroundColor: getComputedStyle(sp).backgroundColor }, { backgroundColor: 'rgba(0,0,0,0)' }], 80, 460, 'ease');
    if (tg) {
      tg.classList.add('sp-target');
      var a = img.getBoundingClientRect(), b = tg.getBoundingClientRect();
      var ax = a.left + a.width / 2, ay = a.top + a.height / 2, k = b.width / a.width;
      mv.style.transformOrigin = ax + 'px ' + ay + 'px';
      an(mv, [{ transform: 'none' }, { transform: 'translate(' + (b.left + b.width / 2 - ax) + 'px,' + (b.top + b.height / 2 - ay) + 'px) scale(' + k + ')' }], 0, dur, 'cubic-bezier(.5,0,.2,1)');
    } else {
      an(mv, [{ transform: 'none', opacity: 1 }, { transform: 'scale(.6)', opacity: 0 }], 0, 420, 'ease-in');
      dur = 440;
    }
    setTimeout(function () { tutup(tg); }, dur + 20);
  }

  function tutup(tg) {
    if (tamat) return; tamat = true;
    if (tg) tg.classList.remove('sp-target');
    sp.hidden = true; sp.innerHTML = '';
    A.forEach(function (a) { try { a.cancel(); } catch (e) {} }); A = [];
    setTimeout(function () { document.body.classList.remove('sp-in'); }, 900);
    var l = cbs; cbs = []; l.forEach(function (f) { try { f(); } catch (e) {} });
  }

  window.SPLASH = {
    /** halaman tujuan (login / aplikasi) sudah tampil di bawah layar pembuka */
    siap: function () {
      if (siapFlag) return; siapFlag = true;
      if (!bisa) {
        /* tanpa animasi (HP lama / pengaturan kurangi gerakan): cukup memudar */
        sp.classList.add('out');
        setTimeout(function () { tutup(null); }, 380);
        return;
      }
      cobaTerbang();
    },
    selesai: function (f) { if (tamat) f(); else cbs.push(f); },
    lewati: lewati
  };
})();
