/*
 * Animasi pembuka "Apa yang baru" (±25 detik), Kas Event TK.
 * Tampil sekali setiap ada versi baru (localStorage kas_intro), bisa dilewati,
 * dan bisa diputar ulang dari menu Akun. Dimuat saat dibutuhkan saja.
 * Warna mengikuti tema aktif (--acc, --accbg, --bg, --card, --tx).
 */
(function () {
  var DUR = 25000;
  var SCENES = [ // [id, mulai(ms), selesai(ms)]
    ['s1', 0, 3800], ['s2', 3800, 7000], ['s3', 7000, 11500], ['s4', 11500, 15500],
    ['s5', 15500, 19500], ['s6', 19500, 22500], ['s7', 22500, DUR]
  ];

  var CSS = [
    '#intro{position:fixed;inset:0;z-index:70;background:var(--bg);color:var(--tx);font-family:var(--font),Nunito,sans-serif;overflow:hidden;-webkit-user-select:none;user-select:none}',
    '#intro .blob{position:absolute;border-radius:50%;background:var(--accbg);filter:blur(2px);opacity:.9}',
    '#intro .b1{width:340px;height:340px;left:-120px;top:-90px;animation:inDrift 9s ease-in-out infinite alternate}',
    '#intro .b2{width:280px;height:280px;right:-110px;bottom:-60px;animation:inDrift 7s ease-in-out -3s infinite alternate-reverse}',
    '#intro .b3{width:90px;height:90px;right:40px;top:120px;background:var(--acc);opacity:.12;animation:inDrift 5s ease-in-out infinite alternate}',
    '@keyframes inDrift{from{transform:translate(0,0) scale(1)}to{transform:translate(40px,60px) scale(1.15)}}',
    '#intro .bar{position:absolute;left:16px;right:16px;top:calc(12px + env(safe-area-inset-top));height:4px;border-radius:4px;background:rgba(0,0,0,.08);overflow:hidden;z-index:3}',
    '#intro .bar i{display:block;height:100%;width:100%;background:var(--acc);transform-origin:left;transform:scaleX(0);animation:inBar ' + DUR + 'ms linear forwards}',
    '@keyframes inBar{to{transform:scaleX(1)}}',
    '#intro .skip{position:absolute;right:14px;top:calc(26px + env(safe-area-inset-top));z-index:3;border:0;background:var(--card);color:var(--tx2);font-weight:800;font-size:13px;padding:7px 14px;border-radius:20px;box-shadow:0 2px 8px rgba(0,0,0,.08)}',
    '#intro .sc{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:70px 26px 40px;text-align:center;opacity:0;visibility:hidden;transition:opacity .45s ease,transform .45s ease,visibility 0s .45s;transform:scale(1.04)}',
    '#intro .sc.on{opacity:1;visibility:visible;transform:none;transition:opacity .4s ease .28s,transform .4s ease .28s}',
    '#intro .sc.off{opacity:0;transform:scale(.94) translateY(-14px);transition:opacity .28s ease,transform .28s ease}',
    '#intro .pop{opacity:0}',
    '#intro .sc.on .pop{animation:inPop .6s cubic-bezier(.2,1.5,.45,1) both}',
    '#intro .sc.on .up{animation:inUp .55s cubic-bezier(.2,.9,.3,1) both}',
    '#intro .up{opacity:0}',
    '@keyframes inPop{0%{opacity:0;transform:scale(.3)}100%{opacity:1;transform:none}}',
    '@keyframes inUp{0%{opacity:0;transform:translateY(26px)}100%{opacity:1;transform:none}}',
    '#intro .num{display:inline-block;background:var(--acc);color:var(--onacc);font-weight:900;font-size:13px;letter-spacing:1px;padding:4px 12px;border-radius:20px;margin-bottom:12px}',
    '#intro h2{margin:0 0 8px;font-size:27px;line-height:1.15;font-weight:900;letter-spacing:-.4px}',
    '#intro p{margin:0;font-size:15px;color:var(--tx2);max-width:300px}',
    '#intro .stage{position:relative;width:280px;height:300px;margin:22px 0 4px}',
    /* s1: logo */
    '#intro .logo{position:relative;width:170px;height:170px}',
    '#intro .logo img{position:relative;width:100%;height:100%;display:block;filter:drop-shadow(0 10px 18px rgba(0,0,0,.16))}',
    '#intro .sc.on .logo img{animation:inLogo 1.1s cubic-bezier(.2,1.4,.4,1) both,inBob 2.6s ease-in-out 1.2s infinite}',
    '@keyframes inLogo{0%{transform:translateY(-260px) rotate(-30deg) scale(.5);opacity:0}55%{opacity:1}100%{transform:none}}',
    '@keyframes inBob{0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(-8px) rotate(3deg)}}',
    '#intro .ring{position:absolute;inset:0;border-radius:50%;border:3px solid var(--acc);opacity:0}',
    '#intro .sc.on .ring{animation:inRing 1.8s ease-out infinite}',
    '#intro .sc.on .ring.r2{animation-delay:.6s}#intro .sc.on .ring.r3{animation-delay:1.2s}',
    '@keyframes inRing{0%{transform:scale(.9);opacity:.7}100%{transform:scale(1.9);opacity:0}}',
    '#intro .ttl{margin-top:26px;font-size:34px;font-weight:900;letter-spacing:-.5px;display:flex;gap:1px;justify-content:center;flex-wrap:wrap}',
    '#intro .ttl span{display:inline-block;opacity:0}',
    '#intro .sc.on .ttl span{animation:inLetter .5s cubic-bezier(.2,1.6,.4,1) both}',
    '@keyframes inLetter{0%{opacity:0;transform:translateY(30px) rotate(12deg) scale(.6)}100%{opacity:1;transform:none}}',
    '#intro .ver{margin-top:12px;display:inline-flex;gap:8px;align-items:center;background:var(--card);border-radius:20px;padding:7px 16px;font-weight:800;font-size:14px;box-shadow:0 3px 10px rgba(0,0,0,.06)}',
    '#intro .ver b{color:var(--accT,var(--acc))}',
    /* s2: kata bergantian */
    '#intro .kin{font-size:46px;font-weight:900;line-height:1.05;letter-spacing:-1px}',
    '#intro .kin .w{position:relative;display:block;height:56px;width:260px;margin:4px auto 0}',
    '#intro .kin .w span{position:absolute;left:0;right:0;opacity:0;color:var(--accT,var(--acc))}',
    '#intro .sc.on .kin .w span{animation:inWord 1s cubic-bezier(.2,.9,.3,1) both}',
    '#intro .sc.on .kin .w span:nth-child(2){animation-delay:.95s}#intro .sc.on .kin .w span:nth-child(3){animation-delay:1.9s;animation-name:inWordLast;animation-fill-mode:both}',
    '@keyframes inWord{0%{opacity:0;transform:translateY(40px) scale(.8)}18%,78%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-36px) scale(.9)}}',
    '@keyframes inWordLast{0%{opacity:0;transform:translateY(40px) scale(.8)}30%,100%{opacity:1;transform:none}}',
    '#intro .uline{height:10px;width:200px;margin:2px auto 0;border-radius:6px;background:var(--acc);transform-origin:left;transform:scaleX(0)}',
    '#intro .sc.on .uline{animation:inWipe 2.7s ease-in-out .2s both}',
    '@keyframes inWipe{0%{transform:scaleX(0)}25%{transform:scaleX(1);transform-origin:left}26%{transform-origin:right}50%{transform:scaleX(0);transform-origin:right}51%{transform-origin:left}80%,100%{transform:scaleX(1);transform-origin:left}}',
    '#intro .hint{margin-top:30px;font-weight:800;color:var(--tx2);font-size:15px}',
    '#intro .hint i{display:inline-block;font-style:normal}',
    '#intro .sc.on .hint i{animation:inBounce 1s ease-in-out infinite}',
    '@keyframes inBounce{50%{transform:translateY(6px)}}',
    /* s3: HP mini dengan bar bawah */
    '#intro .mph{position:absolute;left:15px;top:0;width:250px;height:300px;border-radius:34px;background:var(--bg);border:4px solid var(--tx);box-shadow:0 16px 30px rgba(0,0,0,.14);overflow:hidden}',
    '#intro .mph .blk{position:absolute;left:14px;right:14px;border-radius:14px;background:var(--card);box-shadow:0 2px 6px rgba(0,0,0,.05)}',
    '#intro .mph .nb{position:absolute;left:10px;right:10px;bottom:12px;height:46px;border-radius:16px;background:var(--card);box-shadow:0 4px 12px rgba(0,0,0,.10)}',
    '#intro .mph .nb u{position:absolute;bottom:9px;width:14px;height:14px;margin-left:-7px;border-radius:4px;border:2px solid var(--tx3);text-decoration:none}',
    '#intro .mph .bub{position:absolute;bottom:31px;width:36px;height:36px;margin-left:-18px;border-radius:50%;background:var(--acc);box-shadow:0 0 0 6px var(--bg),0 6px 12px var(--accsh);left:22.6px}',
    '#intro .mph .bub::after{content:"";position:absolute;left:11px;top:11px;width:14px;height:14px;border-radius:4px;border:2px solid var(--onacc)}',
    '#intro .sc.on .mph .bub{animation:inBub 3.6s cubic-bezier(.5,0,.2,1) .5s both}',
    '@keyframes inBub{0%,12%{left:22.6px}25%,37%{left:113px}50%,62%{left:203.4px}75%,100%{left:67.8px}}',
    '#intro .tap{position:absolute;width:34px;height:34px;border-radius:50%;background:var(--tx);opacity:0;bottom:4px;margin-left:-17px}',
    '#intro .sc.on .tap{animation:inTap 3.6s ease .5s both}',
    '@keyframes inTap{0%{left:113px;opacity:0}8%{opacity:.18;transform:scale(1.3)}12%{opacity:0;transform:scale(.6)}20%{left:203.4px;opacity:0}33%{opacity:.18;transform:scale(1.3)}37%{opacity:0}45%{left:67.8px;opacity:0}58%{opacity:.18;transform:scale(1.3)}62%,100%{opacity:0;left:67.8px}}',
    /* s4: PDF terbang ke WA */
    '#intro .doc{position:absolute;left:30px;top:10px;width:150px;height:196px;background:#fff;border-radius:12px;box-shadow:0 14px 28px rgba(0,0,0,.16);padding:14px 12px;text-align:left;opacity:0}',
    '#intro .doc .hd{height:10px;width:70%;border-radius:4px;background:var(--acc);margin-bottom:6px}',
    '#intro .doc .ln{height:6px;border-radius:3px;background:#e9e3d8;margin:6px 0}',
    '#intro .doc .bars{display:flex;align-items:flex-end;gap:8px;height:70px;margin-top:12px}',
    '#intro .doc .bars i{flex:1;border-radius:4px 4px 0 0;background:var(--acc);transform-origin:bottom;transform:scaleY(0)}',
    '#intro .doc .bars i:nth-child(2){background:#3aa76d}#intro .doc .bars i:nth-child(3){background:#e0645a}',
    '#intro .doc .tag{position:absolute;right:-10px;top:-10px;background:#e0464f;color:#fff;font-weight:900;font-size:12px;padding:4px 8px;border-radius:8px}',
    '#intro .sc.on .doc{animation:inDoc 3.4s cubic-bezier(.5,0,.3,1) .1s both}',
    '@keyframes inDoc{0%{opacity:0;transform:translateY(80px) rotate(-8deg)}15%{opacity:1;transform:rotate(-3deg)}55%{opacity:1;transform:rotate(-3deg)}75%{opacity:1;transform:translate(105px,50px) scale(.25) rotate(20deg)}80%,100%{opacity:0;transform:translate(108px,52px) scale(.1)}}',
    '#intro .sc.on .doc .bars i{animation:inGrow .6s cubic-bezier(.2,1.4,.4,1) both}',
    '#intro .sc.on .doc .bars i:nth-child(1){animation-delay:.7s;height:85%}#intro .sc.on .doc .bars i:nth-child(2){animation-delay:.85s;height:60%}#intro .sc.on .doc .bars i:nth-child(3){animation-delay:1s;height:35%}',
    '@keyframes inGrow{to{transform:scaleY(1)}}',
    '#intro .wa{position:absolute;left:170px;top:118px;width:76px;height:76px;border-radius:50%;background:#25a35a;display:flex;align-items:center;justify-content:center;box-shadow:0 10px 22px rgba(37,163,90,.4);opacity:0}',
    '#intro .wa svg{width:38px;height:38px;fill:none;stroke:#fff;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}',
    '#intro .sc.on .wa{animation:inPop .6s cubic-bezier(.2,1.5,.45,1) 1.3s both,inGulp .5s ease 2.6s}',
    '@keyframes inGulp{50%{transform:scale(1.25)}}',
    '#intro .chat{position:absolute;left:18px;right:18px;bottom:0;background:#dcf8c6;color:#1f3b2a;border-radius:16px 16px 4px 16px;padding:10px 12px;display:flex;align-items:center;gap:10px;font-weight:800;font-size:14px;text-align:left;box-shadow:0 6px 16px rgba(0,0,0,.10);opacity:0}',
    '#intro .chat .pf{width:34px;height:40px;border-radius:6px;background:#e0464f;color:#fff;font-size:10px;display:flex;align-items:center;justify-content:center;flex:none}',
    '#intro .chat small{display:block;font-weight:600;color:#4f6b5a;font-size:12px}',
    '#intro .chat .ck{margin-left:auto;color:#34b7f1;font-weight:900}',
    '#intro .sc.on .chat{animation:inUp .5s cubic-bezier(.2,1.4,.4,1) 2.9s both}',
    /* s5: koreksi pakai nama anak */
    '#intro .rw{position:absolute;left:10px;right:10px;height:58px;background:var(--card);border-radius:16px;display:flex;align-items:center;gap:12px;padding:0 14px;text-align:left;box-shadow:0 3px 10px rgba(0,0,0,.06);opacity:0;transition:box-shadow .3s}',
    '#intro .rw .av{width:36px;height:36px;border-radius:50%;background:var(--accbg);color:var(--accT,var(--acc));font-weight:900;font-size:13px;display:flex;align-items:center;justify-content:center;flex:none}',
    '#intro .rw b{display:block;font-size:14.5px}#intro .rw small{color:var(--tx2);font-size:12px}',
    '#intro .sc.on .rw{animation:inSlide .5s cubic-bezier(.2,1.2,.4,1) both}',
    '#intro .sc.on .rw:nth-child(2){animation-delay:.15s}#intro .sc.on .rw:nth-child(3){animation-delay:.3s}',
    '@keyframes inSlide{0%{opacity:0;transform:translateX(-60px)}100%{opacity:1;transform:none}}',
    '#intro .sc.on .rw.pick{animation:inSlide .5s cubic-bezier(.2,1.2,.4,1) .15s both,inPick .5s ease 1.3s both}',
    '@keyframes inPick{to{box-shadow:0 0 0 3px var(--acc),0 8px 18px var(--accsh);transform:scale(1.04)}}',
    '#intro .rk{position:absolute;left:24px;right:24px;bottom:0;background:var(--tx);color:var(--bg);border-radius:18px;padding:12px 14px;text-align:left;opacity:0}',
    '#intro .rk b{display:flex;align-items:center;gap:8px;font-size:14px;margin-bottom:6px}',
    '#intro .rk b svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}',
    '#intro .rk div{font-size:12.5px;opacity:.85;padding:3px 0;border-top:1px solid rgba(255,255,255,.15)}',
    '#intro .sc.on .rk{animation:inUp .55s cubic-bezier(.2,1.3,.4,1) 2.1s both}',
    /* s6: peran */
    '#intro .roles{display:flex;gap:12px;justify-content:center;margin:26px 0 6px}',
    '#intro .role{width:96px;background:var(--card);border-radius:20px;padding:14px 6px 12px;box-shadow:0 4px 14px rgba(0,0,0,.07)}',
    '#intro .role .av{width:52px;height:52px;margin:0 auto 8px;border-radius:50%;background:var(--acc);color:var(--onacc);font-weight:900;font-size:17px;display:flex;align-items:center;justify-content:center}',
    '#intro .role.lh .av{background:var(--accbg);color:var(--accT,var(--acc))}',
    '#intro .role b{display:block;font-size:13px}',
    '#intro .role span{display:inline-block;margin-top:6px;font-size:11px;font-weight:800;padding:3px 8px;border-radius:10px;background:var(--accbg);color:var(--accT,var(--acc))}',
    '#intro .sc.on .role:nth-child(2){animation-delay:.2s}#intro .sc.on .role:nth-child(3){animation-delay:.4s}',
    /* s7: penutup */
    '#intro .s7 .logo{width:150px;height:150px}',
    '#intro .sc.on.s7 .logo img{animation:inZoom .8s cubic-bezier(.2,1.5,.4,1) both,inBob 2.6s ease-in-out .9s infinite}',
    '@keyframes inZoom{0%{transform:scale(0) rotate(-180deg)}100%{transform:none}}',
    '#intro .cf{position:absolute;left:50%;top:50%;width:12px;height:12px;margin:-6px;border-radius:3px;opacity:0}',
    '#intro .sc.on .cf{animation:inBurst 1.4s cubic-bezier(.1,.8,.3,1) .35s both}',
    '@keyframes inBurst{0%{opacity:1;transform:rotate(var(--a)) translateY(0) scale(.4)}70%{opacity:1}100%{opacity:0;transform:rotate(var(--a)) translateY(var(--d)) rotate(200deg) scale(1)}}',
    '#intro .hati{display:inline-block;width:.9em;height:.9em;vertical-align:-.08em;fill:#f2b03d}',
    '#intro .sc.on .hati{animation:inBeat 1s ease-in-out 1.2s infinite}',
    '@keyframes inBeat{0%,100%{transform:scale(1)}15%{transform:scale(1.25)}30%{transform:scale(.95)}45%{transform:scale(1.15)}}',
    '#intro .go{margin-top:22px;border:0;background:var(--acc);color:var(--onacc);font-weight:900;font-size:17px;padding:14px 44px;border-radius:18px;box-shadow:0 8px 20px var(--accsh)}',
    '@media (prefers-reduced-motion:reduce){#intro *{animation-duration:.01ms!important;animation-delay:0s!important;animation-iteration-count:1!important}}'
  ].join('\n');

  function huruf(t) { return t.split('').map(function (c, i) { return '<span style="animation-delay:' + (0.55 + i * 0.05).toFixed(2) + 's">' + (c === ' ' ? '&nbsp;' : c) + '</span>'; }).join(''); }
  function konfeti() {
    var w = ['var(--acc)', '#3aa76d', '#e0645a', '#4f7fe0', '#f2b03d', '#b06be0'], h = '';
    for (var i = 0; i < 22; i++) h += '<i class="cf" style="--a:' + (i * 360 / 22) + 'deg;--d:-' + (110 + (i % 4) * 30) + 'px;background:' + w[i % w.length] + ';' + (i % 3 ? '' : 'border-radius:50%;') + '"></i>';
    return h;
  }

  function html(versi) {
    var slot = [22.6, 67.8, 113, 158.2, 203.4].map(function (x) { return '<u style="left:' + (x - 10) + 'px"></u>'; }).join('');
    var jam = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
    var chat = '<svg viewBox="0 0 24 24"><path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.2A8.5 8.5 0 1 1 21 12z"/><path d="M9 10h6M9 14h4"/></svg>';
    return '<div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div>' +
      '<div class="bar"><i></i></div><button class="skip" data-act="tutup">Lewati</button>' +
      '<section class="sc s1"><div class="logo"><i class="ring"></i><i class="ring r2"></i><i class="ring r3"></i><img src="img/jerapah.png" alt=""></div>' +
        '<div class="ttl">' + huruf('Kas Event TK') + '</div>' +
        '<div class="ver up" style="animation-delay:1.4s">Versi <b>' + versi + '</b> · ada yang baru!</div></section>' +
      '<section class="sc s2"><div class="kin">Sekarang<br>lebih<div class="w"><span>rapi.</span><span>cepat.</span><span>ceria!</span></div></div><div class="uline"></div>' +
        '<div class="hint up" style="animation-delay:2.2s">Lihat yang baru <i>↓</i></div></section>' +
      '<section class="sc s3"><span class="num pop">MUDAH</span><h2 class="up" style="animation-delay:.1s">Memudahkan Umma,<br>Mami, Umi, Bunda<br>&amp; semua Ibu</h2><p class="up" style="animation-delay:.2s">Sekali ketuk, langsung ke menu yang dicari.</p>' +
        '<div class="stage"><div class="mph"><div class="blk" style="top:18px;height:70px"></div><div class="blk" style="top:100px;height:44px"></div><div class="blk" style="top:156px;height:44px;opacity:.7"></div>' +
        '<div class="nb">' + slot + '</div><i class="bub"></i><i class="tap"></i></div></div></section>' +
      '<section class="sc s4"><span class="num pop">TRANSPARAN</span><h2 class="up" style="animation-delay:.1s">Laporan rapi,<br>sekali kirim ke grup</h2><p class="up" style="animation-delay:.2s">Semua wali murid bisa lihat uangnya ke mana. Jelas dan bikin tenang.</p>' +
        '<div class="stage" style="height:270px"><div class="doc"><span class="tag">PDF</span><div class="hd"></div><div class="ln" style="width:90%"></div><div class="ln" style="width:60%"></div><div class="bars"><i></i><i></i><i></i></div><div class="ln" style="width:80%"></div></div>' +
        '<div class="wa">' + chat + '</div>' +
        '<div class="chat"><span class="pf">PDF</span><span>Laporan Kas.pdf<small>Ringkasan · pemasukan · pengeluaran</small></span><span class="ck">✓✓</span></div></div></section>' +
      '<section class="sc s5"><span class="num pop">TENANG</span><h2 class="up" style="animation-delay:.1s">Salah catat?<br>Santai saja, Umma</h2><p class="up" style="animation-delay:.2s">Cari nama si kecil, betulkan, beres. Semua tercatat di Riwayat.</p>' +
        '<div class="stage" style="height:280px"><div style="position:absolute;inset:0">' +
          '<div class="rw" style="top:0"><span class="av">AP</span><span><b>Alya Putri</b><small>Iuran Nov · Pentas Seni</small></span></div>' +
          '<div class="rw pick" style="top:68px"><span class="av">BS</span><span><b>Bima Satria</b><small>Iuran Des · Pentas Seni</small></span></div>' +
          '<div class="rw" style="top:136px"><span class="av">CA</span><span><b>Citra Ayu</b><small>Iuran Nov · Market Day</small></span></div></div>' +
          '<div class="rk"><b>' + jam + 'Riwayat koreksi</b><div>Bima Satria · Rp 50.000 → Rp 25.000</div></div></div></section>' +
      '<section class="sc s6"><span class="num pop">KOMPAK</span><h2 class="up" style="animation-delay:.1s">Kerja bareng,<br>saling percaya</h2><p class="up" style="animation-delay:.2s">Tiap Ibu punya PIN sendiri. Ada yang mencatat, ada yang memantau dan menagih lewat WA.</p>' +
        '<div class="roles"><div class="role pop" style="animation-delay:.3s"><div class="av">UR</div><b>Umma Rei</b><span>Penuh</span></div>' +
        '<div class="role lh pop" style="animation-delay:.5s"><div class="av">MA</div><b>Mami Azka</b><span>Lihat + WA</span></div>' +
        '<div class="role pop" style="animation-delay:.7s"><div class="av">AD</div><b>Administrator</b><span>Penuh</span></div></div></section>' +
      '<section class="sc s7">' + konfeti() + '<div class="logo"><img src="img/jerapah.png" alt=""></div><h2 class="up" style="margin-top:22px;animation-delay:.5s">Terima kasih,<br>Ibu-ibu hebat! <svg class="hati" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C1 8.6 3 5 6.6 5c2.1 0 3.6 1.2 4.4 2.6h2C13.8 6.2 15.3 5 17.4 5 21 5 23 8.6 21.6 11.8 19.5 16.4 12 21 12 21z"/></svg></h2>' +
        '<p class="up" style="animation-delay:.65s">Semangat mengurus kas untuk si kecil.</p><button class="go pop" style="animation-delay:.9s" data-act="tutup">Mulai</button></section>';
  }

  var el = null, timers = [], selesai = null;
  function tutup() {
    if (!el) return;
    timers.forEach(clearTimeout); timers = [];
    var e = el; el = null;
    e.style.transition = 'opacity .35s ease'; e.style.opacity = '0';
    setTimeout(function () { e.remove(); }, 360);
    if (selesai) { var f = selesai; selesai = null; f(); }
  }

  function putar(versi, cb) {
    if (el) return;
    selesai = cb || null;
    if (!document.getElementById('introCss')) { var st = document.createElement('style'); st.id = 'introCss'; st.textContent = CSS; document.head.appendChild(st); }
    el = document.createElement('div'); el.id = 'intro';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Apa yang baru di versi ' + versi);
    el.innerHTML = html(versi);
    el.addEventListener('click', function (e) { var t = e.target.closest('[data-act]'); if (t) tutup(); });
    document.body.appendChild(el);
    var sc = el.querySelectorAll('.sc');
    SCENES.forEach(function (s, i) {
      timers.push(setTimeout(function () { if (!el) return; if (i) sc[i - 1].classList.add('off'); sc[i].classList.add('on'); }, s[1]));
      if (i < SCENES.length - 1) timers.push(setTimeout(function () { if (el) sc[i].classList.remove('on'); }, s[2] + 450));
    });
    timers.push(setTimeout(tutup, DUR + 600));
  }

  window.INTRO = { putar: putar, tutup: tutup, DUR: DUR, SCENES: SCENES };
})();
