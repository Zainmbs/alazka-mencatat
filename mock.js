/* MODE CONTOH: dipakai bila config.js API_URL kosong (atau link diberi ?mock). Data contoh disimpan di browser ini saja.
   Meniru API Apps Script: login per pengguna (PIN 123456), token, kunci setelah 5x salah, cegah dobel reqId. */
var Mock=(function(){
  var db;
  function seed(){
    var names=[['Hendra Pratama','Muhammad Rizky Pratama'],['Bambang Suryanto','Kevin Surya Pratama'],['Siti Nurhaliza','Putri Aulia Rahma'],['Dedi Supriadi','Ahmad Fauzan Supriadi'],['Ratna Dewi','Farah Nabilah'],['Budi Santoso','Dimas Arya Santoso'],['Sri Wahyuni','Anisa Zahra'],['Agus Setiawan','Farel Aditya Setiawan']];
    var s=names.map(function(n,i){return {id:'TK00'+(i+1),no:i+1,kelas:i<5?'B1':'B2',nama_wali:n[0],nama_anak:n[1],no_wa:i<4?'08123456780'+i:'',aktif:true}});
    var e=[{id:'Ev-0001',nama:'Pentas Seni',mulai:'2026-11-01',selesai:'2027-06-01',budget:25000000,iuran:50000,kategori:'Bulanan',catatan:''},
           {id:'Ev-0002',nama:'Market Day',mulai:'2026-11-01',selesai:'2026-12-03',budget:5000000,iuran:50000,kategori:'Sekali Bayar',catatan:''},
           {id:'Ev-0003',nama:'Field Trip Zoo',mulai:'2026-11-01',selesai:'2026-12-10',budget:3000000,iuran:50000,kategori:'Sekali Bayar',catatan:''}];
    var t=[],n=0;function add(o){n++;o.id='TRX-'+String(n).padStart(5,'0');o.dibuat=String(n);o.nota_url='';o.siswa_id=o.siswa_id||'';o.periode=o.periode||'';t.push(o)}
    [0,1,2,3,4].forEach(function(i){add({tanggal:'2026-11-0'+(i+3),event_id:'Ev-0001',jenis:'masuk',kategori:'Iuran',keterangan:'Iuran Nov 2026 - '+names[i][1],nominal:50000,siswa_id:s[i].id,periode:'2026-11'})});
    add({tanggal:'2026-11-05',event_id:'Ev-0001',jenis:'masuk',kategori:'Iuran',keterangan:'Iuran Des 2026 - '+names[0][1],nominal:50000,siswa_id:s[0].id,periode:'2026-12'});
    [0,1,2,3,5,6].forEach(function(i){add({tanggal:'2026-11-1'+i,event_id:'Ev-0002',jenis:'masuk',kategori:'Iuran',keterangan:'Iuran - '+names[i][1],nominal:50000,siswa_id:s[i].id})});
    add({tanggal:'2026-11-20',event_id:'Ev-0002',jenis:'keluar',kategori:'Dekorasi',keterangan:'Banner dan meja stand',nominal:180000});
    add({tanggal:'2026-11-15',event_id:'Ev-0001',jenis:'keluar',kategori:'Kostum',keterangan:'DP sewa kostum',nominal:150000});
    add({tanggal:'2026-09-10',event_id:'UMUM',jenis:'masuk',kategori:'Sisa kas sebelumnya',keterangan:'Sisa kas tahun lalu',nominal:450000});
    add({tanggal:'2026-10-14',event_id:'UMUM',jenis:'keluar',kategori:'Lainnya',keterangan:'Jenguk guru sakit',nominal:150000});
    add({tanggal:'2026-10-20',event_id:'UMUM',jenis:'masuk',kategori:'Donasi',keterangan:'Donasi komite',nominal:300000});
    return {siswa:s,event:e,transaksi:t,seq:n,settings:{nama:'TK Contoh · Kelas B',activeEvent:'Ev-0001',masterUrl:'',trxUrl:''},
      pins:{umma:'123456',zainal:'123456',admin:'123456'},tokens:{},salah:{},kunci:{},reqs:[]};
  }
  var USERS=[{id:'umma',nama:'Umma Rei',sapaan:'Umma Rei Haifa Cantik ✿',peran:'penuh'},{id:'admin',nama:'Umma Azka',sapaan:'Umma Azka',peran:'lihat'},{id:'zainal',nama:'Administrator',sapaan:'Administrator',peran:'penuh'}];
  var AKSI_UBAH=['saveSiswa','saveSiswaBulk','saveEvent','saveTransaksi','deleteTransaksi','saveSetting'];
  function save(){try{localStorage.setItem('kas_mock6',JSON.stringify(db))}catch(e){}}
  function nextId(a,p,w){var m=0;a.forEach(function(x){var r=String(x.id).match(/(\d+)$/);if(r)m=Math.max(m,+r[1])});return p+String(m+1).padStart(w,'0')}
  function tid(){db.seq++;return 'TRX-'+String(db.seq).padStart(5,'0')}
  function err(m,c){var e=new Error(m);e.code=c||'';return e}
  function snap(){return JSON.parse(JSON.stringify({siswa:db.siswa,event:db.event,transaksi:db.transaksi,settings:db.settings}))}
  function salah(uid){db.salah[uid]=(db.salah[uid]||0)+1;if(db.salah[uid]%5===0){db.kunci[uid]=Date.now()+15*60000;save();return err('Terlalu banyak PIN salah. Coba lagi dalam 15 menit.','LOCKED')}save();return null}
  return {handle:function(b){
    if(!db){try{db=JSON.parse(localStorage.getItem('kas_mock6'))}catch(e){}if(!db)db=seed()}
    var action=b.action,d=b.data;
    if(action==='users')return USERS.map(function(u){return {id:u.id,nama:u.nama}});
    if(action==='login'){
      var u=USERS.filter(function(x){return x.id===(d&&d.user)})[0];if(!u)throw err('Pilih nama pengguna');
      if((db.kunci[u.id]||0)>Date.now())throw err('Terlalu banyak PIN salah. Coba lagi dalam 15 menit.','LOCKED');
      if(String(d.pin)!==db.pins[u.id]){var l=salah(u.id);if(l)throw l;throw err('PIN salah. Sisa '+(5-db.salah[u.id]%5)+' kali percobaan.','PIN')}
      db.salah[u.id]=0;var tok='mock-'+Date.now().toString(36)+Math.random().toString(36).slice(2);db.tokens[tok]=u.id;save();
      return {token:tok,user:u,mustChange:false,data:snap()};
    }
    var uid=db.tokens[b.token],me=USERS.filter(function(x){return x.id===uid})[0];
    if(!me)throw err('Sesi sudah berakhir, silakan masuk lagi','AUTH');
    if(action==='logout'){delete db.tokens[b.token];save();return {}}
    if(action==='gantiPin'){
      if(!/^\d{6,8}$/.test(String(d.baru)))throw err('PIN baru harus 6–8 angka');
      if((db.kunci[uid]||0)>Date.now())throw err('Terlalu banyak PIN salah. Coba lagi dalam 15 menit.','LOCKED');
      if(String(d.lama)!==db.pins[uid]){var l2=salah(uid);throw err(l2?l2.message:'PIN lama salah. Sisa '+(5-db.salah[uid]%5)+' kali percobaan.')}
      db.pins[uid]=String(d.baru);Object.keys(db.tokens).forEach(function(k){if(db.tokens[k]===uid&&k!==b.token)delete db.tokens[k]});save();return {ok:true};
    }
    db.log=db.log||[];
    if(action==='riwayatKoreksi')return JSON.parse(JSON.stringify(db.log.slice().reverse()));
    if(me.peran==='lihat'&&AKSI_UBAH.indexOf(action)>=0)throw err('Akun '+me.nama+' hanya bisa melihat data','ROLE');
    var isTx=action==='saveTransaksi'||action==='deleteTransaksi';
    if(isTx&&b.reqId&&db.reqs.indexOf(b.reqId)>=0)return {partial:true,dup:true,tx:[]};
    var out=[];
    if(action==='saveSiswa'){if(d.id){db.siswa=db.siswa.map(function(x){return x.id===d.id?d:x})}else{d.id=nextId(db.siswa,'TK',3);d.aktif=true;db.siswa.push(d)}}
    else if(action==='saveSiswaBulk')d.forEach(function(x){x.id=nextId(db.siswa,'TK',3);x.aktif=true;db.siswa.push(x)});
    else if(action==='saveEvent'){if(d.id){db.event=db.event.map(function(x){return x.id===d.id?d:x})}else{d.id=nextId(db.event,'Ev-',4);db.event.push(d)}}
    else if(action==='saveTransaksi'){
      if(!d||!d.event_id)throw err('Pilih event');
      var items=d.items&&d.items.length?d.items:[{periode:'',nominal:d.nominal,keterangan:d.keterangan}];
      items.forEach(function(it){if(!(Number(it.nominal)>0))throw err('Nominal harus lebih dari 0')});
      items.forEach(function(it){var t={id:tid(),event_id:d.event_id,tanggal:d.tanggal,keterangan:it.keterangan||d.keterangan||'',kategori:d.kategori,siswa_id:d.siswa_id||'',periode:it.periode||'',jenis:d.jenis,nominal:Number(it.nominal),nota_url:d.nota?'#nota-contoh':'',dibuat:String(Date.now()),oleh:me.nama};db.transaksi.push(t);out.push(t)});
    }
    else if(action==='deleteTransaksi'){
      if(!db.transaksi.some(function(t){return t.id===d.id}))throw err('Transaksi '+d.id+' tidak ditemukan (mungkin sudah dikoreksi)');
      var x=db.transaksi.filter(function(t){return t.id===d.id})[0],ev=db.event.filter(function(e){return e.id===x.event_id})[0],sw=db.siswa.filter(function(w){return w.id===x.siswa_id})[0],now=new Date();
      db.log.push({waktu:now.toISOString().slice(0,10)+' '+String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0'),oleh:me.nama,alasan:d.alasan||'',id:x.id,event:ev?ev.nama:'Di luar event',tanggal:x.tanggal,keterangan:x.keterangan,kategori:x.kategori,siswa_id:x.siswa_id,murid:sw?sw.nama_anak:'',periode:x.periode,masuk:x.jenis==='masuk'?x.nominal:0,keluar:x.jenis==='keluar'?x.nominal:0,nota:x.nota_url||''});
      db.transaksi=db.transaksi.filter(function(t){return t.id!==d.id});
    }
    else if(action==='saveSetting'){if(d.nama)db.settings.nama=d.nama}
    else if(action!=='load')throw err('Aksi tidak dikenal');
    if(isTx&&b.reqId){db.reqs.push(b.reqId);db.reqs=db.reqs.slice(-250)}
    save();
    if(isTx)return {partial:true,tx:JSON.parse(JSON.stringify(out))};
    var o=snap();o.me=me;return o;
  }};
})();
