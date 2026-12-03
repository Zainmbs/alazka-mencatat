/* Kas Event TK — aplikasi PWA. Data di Google Sheets lewat API Apps Script (apps-script/Code.gs). */
var APP_VERSI='2.6';
var INTRO_VERSI='2.5'; /* naikkan hanya kalau isi animasi "Apa yang baru" (intro.js) diganti */
var T0=Date.now();
/** tutup layar pembuka: tampil minimal ±1 detik supaya animasinya terlihat, lalu memudar */
function hideSplash(){
  var sp=$('#splash');if(!sp||sp.hidden||sp._tutup)return;sp._tutup=1;
  setTimeout(function(){sp.classList.add('out');setTimeout(function(){sp.hidden=true},380)},Math.max(0,1100-(Date.now()-T0)));
}
var IMG_HEAD='img/jerapah.png';

/* ================= util ================= */
var UMUM={id:'UMUM',nama:'Kas di luar event',mulai:'',selesai:'',budget:0,iuran:0,kategori:'Sekali Bayar'};
var S={token:'',user:null,data:{siswa:[],event:[],transaksi:[],settings:{}},dataAt:0,recent:[],ev:null,tab:'home',filter:'semua',q:'',mq:'',txf:'semua',lapEv:null,lapBelum:true,lapRinci:true,lp:{per:'ini',bln:'',dari:'',sampai:'',belum:false,rekap:false}};
var KAT={masuk:['Iuran','Donasi','Sisa kas sebelumnya','Lainnya'],keluar:['Konsumsi','Dekorasi','Kostum','Hadiah','Transport','Sewa','Cetak','Sosial','Lainnya']};
function $(s){return document.querySelector(s)}
function rp(n){return 'Rp '+Math.round(Number(n)||0).toLocaleString('id-ID')}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function today(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
var BL=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
function tgl(s){if(!s)return '';var p=String(s).split('-');if(p.length<3)return s;return (+p[2])+' '+BL[(+p[1])-1]+' '+p[0]}
function rentang(e){if(!e.mulai&&!e.selesai)return '';if(!e.selesai||e.selesai===e.mulai)return tgl(e.mulai);return tgl(e.mulai)+' – '+tgl(e.selesai)}
function ym(s){return String(s||'').slice(0,7)}
function bln(k){if(!k)return '';var p=k.split('-');return BL[(+p[1])-1]+' '+p[0]}
function blnS(k){var p=k.split('-');return BL[(+p[1])-1]+" '"+p[0].slice(2)}
function months(e){
  if(e.kategori!=='Bulanan')return [];
  var a=ym(e.mulai)||ym(today()),b=ym(e.selesai)||a;if(b<a)b=a;
  var out=[],y=+a.slice(0,4),m=+a.slice(5,7);
  while(out.length<36){var k=y+'-'+String(m).padStart(2,'0');out.push(k);if(k>=b)break;m++;if(m>12){m=1;y++}}
  return out;
}
function num(s){return Number(String(s||'').replace(/[^0-9]/g,''))||0}
function sum(a){return a.reduce(function(t,x){return t+(Number(x.nominal)||0)},0)}
function initials(n){return String(n||'?').trim().split(/\s+/).slice(0,2).map(function(w){return w[0]}).join('').toUpperCase()}
function waNo(no){no=String(no||'').replace(/[^0-9]/g,'');if(!no)return '';if(no[0]==='0')no='62'+no.slice(1);else if(no[0]==='8')no='62'+no;return no}
var store={get:function(k){try{return localStorage.getItem(k)}catch(e){return null}},set:function(k,v){try{localStorage.setItem(k,v)}catch(e){}},del:function(k){try{localStorage.removeItem(k)}catch(e){}}};
function toast(m){var t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toast._t);toast._t=setTimeout(function(){t.hidden=true},2600)}
function loading(on){$('#load').hidden=!on}
function errMsg(e){return String((e&&e.message)||e||'Terjadi kesalahan').replace(/^Error:\s*/,'')}
function jam(ms){if(!ms)return '-';var d=new Date(ms),hm=String(d.getHours()).padStart(2,'0')+'.'+String(d.getMinutes()).padStart(2,'0');return (new Date().toDateString()===d.toDateString()?'':d.getDate()+' '+BL[d.getMonth()]+' ')+hm}
function newReq(){return 'r'+Date.now().toString(36)+Math.random().toString(36).slice(2,8)}

/* ================= penyimpanan di HP (IndexedDB, cadangan localStorage) ================= */
var kv=(function(){
  var dbp=null;
  function db(){
    if(!dbp)dbp=new Promise(function(res,rej){
      if(!window.indexedDB)return rej(new Error('IndexedDB tidak ada'));
      var r=indexedDB.open('kas-event-tk',1);
      r.onupgradeneeded=function(){r.result.createObjectStore('kv')};
      r.onsuccess=function(){res(r.result)};r.onerror=function(){rej(r.error)};
    });
    return dbp;
  }
  function run(mode,fn){return db().then(function(d){return new Promise(function(res,rej){var t=d.transaction('kv',mode),q=fn(t.objectStore('kv'));t.oncomplete=function(){res(q&&q.result)};t.onerror=t.onabort=function(){rej(t.error)}})})}
  return {
    get:function(k){return run('readonly',function(s){return s.get(k)}).catch(function(){try{return JSON.parse(store.get('kv_'+k)||'null')||undefined}catch(e){return undefined}})},
    set:function(k,v){return run('readwrite',function(s){s.put(v,k)}).catch(function(){store.set('kv_'+k,JSON.stringify(v))})},
    del:function(k){return run('readwrite',function(s){s.delete(k)}).catch(function(){store.del('kv_'+k)})}
  };
})();
function saveCache(){if(S.user)kv.set('data',{u:S.user.id,at:S.dataAt,data:S.data})}

/* ================= server ================= */
var CFG=window.KAS_CONFIG||{};
var API=String(CFG.API_URL||'').trim();
var MOCK=!API||/[?&]mock\b/.test(location.search);
function netErr(m){var e=new Error(m||'Tidak ada sinyal internet');e.net=true;return e}
var mockP=null;
function loadMock(){
  if(!mockP)mockP=new Promise(function(res,rej){var s=document.createElement('script');s.src='mock.js';s.onload=function(){res(window.Mock)};s.onerror=function(){mockP=null;rej(netErr('Mode contoh gagal dimuat'))};document.head.appendChild(s)});
  return mockP;
}
/** kirim {action, token, data, reqId} ke Apps Script; selalu dibalas {ok, result | error, code} */
function rpc(body){
  if(MOCK)return loadMock().then(function(M){return new Promise(function(res,rej){
    setTimeout(function(){if(!navigator.onLine)return rej(netErr());try{res(M.handle(JSON.parse(JSON.stringify(body))))}catch(e){rej(e)}},/^(load|users|login|logout)$/.test(body.action)?250:900);
  })});
  if(!navigator.onLine)return Promise.reject(netErr());
  var ctl=window.AbortController?new AbortController():null,tm=setTimeout(function(){if(ctl)ctl.abort()},60000);
  // tanpa header Content-Type → dikirim sebagai text/plain, jadi tidak perlu izin CORS tambahan
  return fetch(API,{method:'POST',body:JSON.stringify(body),redirect:'follow',signal:ctl?ctl.signal:undefined})
    .catch(function(){throw netErr('Tidak bisa terhubung ke server')})
    .then(function(r){return r.json().catch(function(){throw netErr('Server sedang sibuk, coba lagi')})})
    .then(function(j){if(j&&j.ok)return j.result;var e=new Error((j&&j.error)||'Terjadi kesalahan');e.code=j&&j.code;throw e})
    .finally(function(){clearTimeout(tm)});
}
function backend(action,data,extra){
  var b=Object.assign({action:action,token:S.token,data:data==null?null:data},extra||{});
  return rpc(b).catch(function(e){if(e.code==='AUTH'&&S.token)sesiHabis(errMsg(e));throw e});
}
/** aksi yang wajib online (master data, pengaturan): layar terkunci sebentar, lalu data diperbarui */
function call(action,data){
  loading(true);var sent=Date.now();
  return backend(action,data).then(function(r){setData(r,sent);return r})
    .catch(function(e){toast(e.net?'Perlu sinyal internet untuk ini. '+errMsg(e):errMsg(e));if(e.code==='ROLE')refresh(true);throw e})
    .finally(function(){loading(false)});
}
/** pasang data dari server, tanpa menghilangkan transaksi yang masih antre / baru saja tersimpan */
function setData(r,sent){
  var keep=S.data.transaksi.filter(function(t){return t._req});
  var del=Q.list.filter(function(q){return q.action==='deleteTransaksi'}).map(function(q){return q.data.id});
  var list=r.transaksi||[],ids={};
  list.forEach(function(t){ids[t.id]=1});
  S.recent=S.recent.filter(function(x){return Date.now()-x.at<600000});
  if(sent)S.recent.forEach(function(x){if(x.at<sent)return;(x.tx||[]).forEach(function(t){if(!ids[t.id]){ids[t.id]=1;list.push(t)}});if(x.del)del.push(x.del)});
  r.transaksi=list.filter(function(t){return del.indexOf(t.id)<0}).concat(keep);
  if(r.me){S.user=r.me;store.set('kas_user',JSON.stringify(r.me));delete r.me}
  S.data=r;S.dataAt=Date.now();pickEvent();render();saveCache();
}
/** muat ulang data di latar belakang (tanpa mengunci layar) */
function refresh(quiet){
  if(!S.token)return Promise.resolve();
  if(S.refreshing)return S.refreshing;
  var sent=Date.now();
  S.refreshing=backend('load').then(function(r){setData(r,sent)}).catch(function(e){if(e.code==='AUTH'||(quiet&&e.net))return;toast(errMsg(e))})
    .finally(function(){S.refreshing=null;renderHdr()});
  renderHdr();
  return S.refreshing;
}

/* ================= antrean simpan: transaksi & koreksi tetap bisa dicatat tanpa sinyal ================= */
var Q={list:[],busy:false,net:false,cur:null};
function qSave(){kv.set('queue',Q.list)}
function qPending(){return Q.list.filter(function(x){return !x.fail}).length}
function qFailed(){return Q.list.filter(function(x){return x.fail}).length}
function enqueue(it){Q.list.push(it);qSave();syncBadge();flush()}
function flush(){
  if(Q.busy||!S.token)return;
  var it=Q.list.filter(function(x){return !x.fail})[0];
  if(!it){Q.net=false;syncBadge();return}
  if(!navigator.onLine){Q.net=true;syncBadge();return}
  Q.busy=true;Q.cur=it;syncBadge();
  backend(it.action,it.data,{reqId:it.req}).then(function(r){Q.net=false;qDone(it,r);return true},function(e){
    if(e.net){Q.net=true;return false}                 // tidak ada sinyal: coba lagi nanti
    if(e.code==='AUTH')return false;                   // harus masuk ulang dulu; antrean tetap disimpan
    if(it.action==='deleteTransaksi'&&/tidak ditemukan/i.test(errMsg(e))){qDone(it,{tx:[]});return true}
    qFail(it,errMsg(e));return true;
  }).then(function(more){Q.busy=false;Q.cur=null;syncBadge();if(more)flush()});
}
function qDone(it,r){
  Q.list=Q.list.filter(function(x){return x!==it});qSave();
  var tx=(r&&r.tx)||[];
  S.recent.push({at:Date.now(),tx:tx,del:it.action==='deleteTransaksi'?it.data.id:null});
  if(it.action==='saveTransaksi'){
    S.data.transaksi=S.data.transaksi.filter(function(t){return t._req!==it.req}).concat(tx);
    toast(r&&r.dup?'Sudah tersimpan sebelumnya':'Tersimpan'+(tx[0]?' · '+tx[0].id:''));
  }else{
    var baru=rkDariAntre(it,false);
    (S.rk?Promise.resolve(S.rk):kv.get('riwayat')).then(function(c){S.rk=S.rk||c||{at:0,list:[]};S.rk.list.unshift(baru);kv.set('riwayat',S.rk);rkList()});
    toast('Koreksi tersimpan · '+it.data.id+' dibatalkan');
  }
  rkList();
  render();saveCache();
  if(r&&r.dup)refresh(true);
}
function qFail(it,msg){
  if(it.action==='deleteTransaksi'){
    Q.list=Q.list.filter(function(x){return x!==it});
    if(it.undo&&!S.data.transaksi.some(function(t){return t.id===it.undo.id}))S.data.transaksi.push(it.undo);
    toast('Koreksi gagal: '+msg);
  }else{
    it.fail=msg;
    S.data.transaksi.forEach(function(t){if(t._req===it.req)t._fail=true});
    toast('Gagal menyimpan: '+msg+'. Ketuk transaksi untuk coba lagi.');
  }
  qSave();render();saveCache();
}
function syncBadge(){
  var b=$('#sync');if(!b)return;
  var p=qPending(),f=qFailed(),off=!navigator.onLine||Q.net;
  b.hidden=!(p||f);b.classList.toggle('fail',!p&&!!f);
  b.textContent=p?(Q.busy?'Menyimpan '+p+'…':off?p+' menunggu sinyal':p+' belum terkirim'):f?f+' gagal tersimpan':'';
}
function syncInfo(){
  var rows=Q.list.map(function(it){
    var d=it.data,t=S.data.transaksi.filter(function(x){return x._req===it.req})[0];
    var title=it.action==='deleteTransaksi'?'Koreksi '+d.id:(d.keterangan||d.kategori)+' · '+rp(d.items&&d.items.length?d.items.reduce(function(a,x){return a+Number(x.nominal)},0):d.nominal);
    var st=it.fail?'<span style="color:var(--red);font-weight:700">Gagal: '+esc(it.fail)+'</span>':Q.cur===it?'Sedang dikirim…':'Menunggu';
    return '<div class="tx"'+(t?' onclick="txDetail(\''+t.id+'\')"':'')+'><div class="grow"><div class="t1">'+esc(title)+'</div><div class="t2">'+st+' · dicatat '+jam(it.at)+'</div></div></div>';
  }).join('');
  sheet('Belum terkirim','<div class="t2">'+(navigator.onLine?'Data dikirim otomatis satu per satu.':'HP sedang tidak ada sinyal. Data aman tersimpan di HP ini dan dikirim otomatis saat ada sinyal.')+'</div>'+
    '<div class="card" style="padding:4px 16px;margin-top:10px;background:var(--card2)">'+(rows||'<div class="empty">Semua sudah terkirim.</div>')+'</div>'+
    (qPending()?'<button class="btn pri" onclick="Q.net=false;closeSheet();flush()">Kirim sekarang</button>':''));
}
function retryTx(req){
  var it=Q.list.filter(function(x){return x.req===req})[0];if(!it)return;
  delete it.fail;Q.net=false;
  S.data.transaksi.forEach(function(t){if(t._req===req)t._fail=false});
  qSave();closeSheet();render();flush();
}
function dropTx(req){
  if(Q.cur&&Q.cur.req===req){toast('Sedang dikirim, tunggu sebentar');return}
  Q.list=Q.list.filter(function(x){return x.req!==req});qSave();
  S.data.transaksi=S.data.transaksi.filter(function(t){return t._req!==req});
  closeSheet();render();saveCache();syncBadge();toast('Transaksi dibatalkan');
}
function tmpTx(d,req){
  var items=d.items&&d.items.length?d.items:[{periode:'',nominal:d.nominal,keterangan:d.keterangan}];
  return items.map(function(it,i){return {id:'tmp-'+req+'-'+i,_req:req,event_id:d.event_id,tanggal:d.tanggal,keterangan:it.keterangan||d.keterangan||'',kategori:d.kategori,siswa_id:d.siswa_id||'',periode:it.periode||'',jenis:d.jenis,nominal:Number(it.nominal),nota_url:'',dibuat:String(Date.now()),oleh:S.user?S.user.nama:''}});
}

/* ================= maskot (gambar buatan sendiri) ================= */
var INK='#4a3540',PINK='#ffa8bb';
function maskotNow(){return 'jerapah'}
function imgJerapah(sz){return '<img src="'+IMG_HEAD+'" width="'+sz+'" height="'+sz+'" alt="" style="border-radius:50%;display:block;margin:0 auto;object-fit:cover">'}
function maskot(sz){return imgJerapah(sz)}
function loginLogo(){if(temaNow()==='savana')return '<div class="banner"><i class="bs b1"></i><i class="bs b2"></i><i class="bs b3"></i><i class="bs b4"></i><img src="'+IMG_HEAD+'" alt="Jerapah Kas TK"></div>';var m=maskot(84,false);return m?'<div class="mlogo">'+m+'</div>':'<div class="logo">Rp</div>'}

/* ================= tema ================= */
var TEMAS=[['savana','Savana',['#bfe0f2','#f2b03d','#b8cf6e']],['peach','Peach',['#ffd3dd','#e8577b','#ffe4d3']],['lavender','Lavender',['#e1d8ff','#7c5cf0','#fbd8ea']],['mint','Mint',['#c9f1e3','#13a58c','#fff0c4']]];
function temaNow(){var t=store.get('kas_tema');return ['savana','peach','lavender','mint'].indexOf(t)>=0?t:'savana'}
function applyTema(t){document.documentElement.setAttribute('data-tema',t);var m=document.querySelector('meta[name=theme-color]');if(m)m.content=cssv('--bg')}
function setTema(t){store.set('kas_tema',t);applyTema(t);render();if($('#sheet .temas'))$('#sheet .temas').innerHTML=temaPicker();var lt=$('#loginTema');if(lt)lt.innerHTML=temaPicker();var lg=$('#loginLogo');if(lg)lg.innerHTML=loginLogo()}
function temaPicker(){var n=temaNow();return TEMAS.map(function(x){return '<button type="button" class="tema'+(x[0]===n?' on':'')+'" onclick="setTema(\''+x[0]+'\')"><span>'+x[2].map(function(c){return '<i style="background:'+c+'"></i>'}).join('')+'</span>'+x[1]+'</button>'}).join('')}
applyTema(temaNow());

/* ================= login: pilih nama + PIN pribadi ================= */
var USERS_DEF=[{id:'umma',nama:'Umma Rei'},{id:'admin',nama:'Mami Azka'},{id:'zainal',nama:'Administrator'}];
/** peran 'lihat' (Mami Azka): hanya melihat data + kirim WA; tanpa menu Master, catat, atau koreksi. Server juga menolak. */
function bisaUbah(){return !(S.user&&S.user.peran==='lihat')}
function peranLabel(u){return u&&u.peran==='lihat'?'Lihat data & kirim WA':'Akses penuh'}
function usersNow(){try{var l=JSON.parse(store.get('kas_users')||'null');return l&&l.length?l:USERS_DEF}catch(e){return USERS_DEF}}
function renderUsers(){
  var sel=S.pickUser||'';
  $('#userPick').innerHTML=usersNow().map(function(u){return '<button type="button" class="user'+(u.id===sel?' on':'')+'" data-u="'+esc(u.id)+'" onclick="pickUser(this.dataset.u)"><span class="av">'+esc(initials(u.nama))+'</span>'+esc(u.nama)+'</button>'}).join('');
}
function pickUser(id){S.pickUser=id;renderUsers();$('#pinErr').textContent='';$('#pin').focus()}
function showLogin(msg){
  hideSplash();$('#app').hidden=true;$('#login').hidden=false;closeSheet();
  S.pickUser=S.pickUser||store.get('kas_lastuser')||'';
  renderUsers();$('#loginTema').innerHTML=temaPicker();$('#loginLogo').innerHTML=loginLogo();
  $('#pinErr').textContent=msg||'';
  var n=Q.list.length;
  $('#loginHint').textContent=(MOCK?'Mode contoh · PIN semua pengguna 123456. ':'')+(n?n+' catatan menunggu dikirim setelah masuk.':'');
  rpc({action:'users'}).then(function(l){if(l&&l.length){store.set('kas_users',JSON.stringify(l));renderUsers()}}).catch(function(){});
}
function doLogin(){
  var uid=S.pickUser,pin=$('#pin').value.trim();
  if(!uid){$('#pinErr').textContent='Ketuk nama Anda dulu';return}
  if(!pin){$('#pinErr').textContent='Masukkan PIN';return}
  $('#pinErr').textContent='';loading(true);
  rpc({action:'login',data:{user:uid,pin:pin}}).then(function(r){
    S.token=r.token;S.user=r.user;
    store.set('kas_tok',r.token);store.set('kas_user',JSON.stringify(r.user));store.set('kas_lastuser',r.user.id);
    $('#pin').value='';
    showApp();setData(r.data);flush();rkSync();
    if(r.mustChange)setTimeout(function(){formPin(true)},500);
  }).catch(function(e){$('#pinErr').textContent=e.net?'Tidak ada sinyal. Masuk perlu internet (sesudahnya aplikasi bisa dibuka tanpa sinyal).':errMsg(e);$('#pin').select()})
  .finally(function(){loading(false)});
}
function showApp(){hideSplash();$('#login').hidden=true;$('#app').hidden=false;render();syncBadge();introCek()}
/* animasi "Apa yang baru": sekali tiap versi baru, bisa diputar ulang dari menu Akun */
var introP=null;
function introCek(){
  if(store.get('kas_intro')===INTRO_VERSI)return;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){store.set('kas_intro',INTRO_VERSI);return}
  setTimeout(function(){introPutar(true)},Math.max(400,1550-(Date.now()-T0)));
}
function introPutar(auto){
  if(!introP)introP=muatScript('intro.js').catch(function(e){introP=null;throw e});
  introP.then(function(){if(auto&&($('#app').hidden||store.get('kas_intro')===INTRO_VERSI))return;store.set('kas_intro',INTRO_VERSI);INTRO.putar(INTRO_VERSI)}).catch(function(){if(!auto)toast('Animasi gagal dimuat, coba lagi saat online')});
}
function sesiHabis(msg){S.token='';store.del('kas_tok');showLogin(msg||'Sesi berakhir, silakan masuk lagi')}
function logout(){
  var n=Q.list.length;
  if(n&&!confirm(n+' catatan belum terkirim ke Google Sheets.\nCatatan itu tetap tersimpan di HP ini dan dikirim setelah masuk lagi.\n\nTetap keluar?'))return;
  if(S.token)rpc({action:'logout',token:S.token}).catch(function(){});
  S.token='';S.user=null;S.tab='home';S.ev=null;store.del('kas_tok');store.del('kas_user');
  S.rk=null;if(!n){kv.del('data');kv.del('riwayat');S.data={siswa:[],event:[],transaksi:[],settings:{}};S.dataAt=0}
  $('#pin').value='';showLogin();
}
function formPin(awal){
  var f=function(id,lbl){return '<label>'+lbl+'<input id="'+id+'" type="password" inputmode="numeric" maxlength="8" autocomplete="off"></label>'};
  sheet(awal?'Ganti PIN awal':'Ganti PIN saya',
    (awal?'<div class="note">PIN Anda masih PIN awal dari Apps Script. Ganti dengan PIN pilihan sendiri supaya hanya Anda yang tahu.</div>':'')+
    f('p_old','PIN lama')+f('p_new','PIN baru (6–8 angka)')+f('p_new2','Ulangi PIN baru')+
    '<div class="err" id="f_err"></div><button class="btn pri" onclick="savePin()">Simpan PIN baru</button>'+(awal?'<button class="btn" onclick="closeSheet()">Nanti saja</button>':''));
}
function savePin(){
  var a=$('#p_old').value.trim(),b=$('#p_new').value.trim(),c=$('#p_new2').value.trim(),er=$('#f_err');
  if(!a){er.textContent='Isi PIN lama';return}
  if(!/^\d{6,8}$/.test(b)){er.textContent='PIN baru harus 6–8 angka';return}
  if(/^(\d)\1+$/.test(b)||'01234567890'.indexOf(b)>=0||'09876543210'.indexOf(b)>=0){er.textContent='PIN terlalu mudah ditebak, pilih yang lain';return}
  if(b!==c){er.textContent='Ulangi PIN baru belum sama';return}
  loading(true);
  backend('gantiPin',{lama:a,baru:b}).then(function(){closeSheet();toast('PIN diganti')})
  .catch(function(e){if($('#f_err'))$('#f_err').textContent=e.net?'Perlu sinyal internet untuk ganti PIN':errMsg(e)})
  .finally(function(){loading(false)});
}

/* ================= data & kalkulasi ================= */
function events(){return S.data.event.slice().sort(function(a,b){return String(a.mulai||'9').localeCompare(String(b.mulai||'9'))})}
function evById(id){return id==='UMUM'?UMUM:S.data.event.filter(function(e){return e.id==id})[0]}
function status(e){var t=today();if(e.selesai&&e.selesai<t)return 'selesai';if(e.mulai&&e.mulai>t)return 'datang';return 'jalan'}
function upcoming(){var ev=events();return ev.filter(function(e){return status(e)!=='selesai'})[0]||ev[ev.length-1]}
function pickEvent(){var id=(S.ev&&S.ev.id)||store.get('kas_ev')||S.data.settings.activeEvent;S.ev=evById(id)||upcoming()||null}
function siswaAktif(){return S.data.siswa.filter(function(s){return s.aktif!==false}).sort(function(a,b){return String(a.nama_anak).localeCompare(String(b.nama_anak))})}
function kelasList(){var m={};siswaAktif().forEach(function(s){if(s.kelas)m[s.kelas]=1});return Object.keys(m).sort(function(a,b){return a.localeCompare(b,'id',{numeric:true})})}
function kelasOpts(sel,allLabel){return '<option value="">'+allLabel+'</option>'+kelasList().map(function(k){return '<option'+(k===sel?' selected':'')+'>'+esc(k)+'</option>'}).join('')}
function siswaById(id){return S.data.siswa.filter(function(s){return s.id==id})[0]}
/** asOf (yyyy-mm-dd, opsional): hitung status per tanggal itu, hanya transaksi s.d. tanggal itu (dipakai laporan PDF) */
function calc(ev,asOf){
  var tx=S.data.transaksi.filter(function(t){return t.event_id==ev.id&&(!asOf||String(t.tanggal)<=asOf)});
  var mIn=tx.filter(function(t){return t.jenis==='masuk'}),mOut=tx.filter(function(t){return t.jenis==='keluar'});
  var iuran=Number(ev.iuran)||0,bulanan=ev.kategori==='Bulanan'&&ev.id!=='UMUM',ms=bulanan?months(ev):[],nPer=bulanan?ms.length:1;
  var cur=ym(asOf||today()),past=ms.filter(function(m){return m<cur}),curM=ms.indexOf(cur)>=0?cur:(bulanan&&ms.length&&cur<ms[0]?ms[0]:null);
  var due=past.concat(curM&&past.indexOf(curM)<0?[curM]:[]);
  var paid={},paidM={},katOut={},katIn={};
  mIn.forEach(function(t){var n=Number(t.nominal);katIn[t.kategori]=(katIn[t.kategori]||0)+n;if(t.siswa_id&&t.kategori==='Iuran'){paid[t.siswa_id]=(paid[t.siswa_id]||0)+n;if(t.periode){paidM[t.siswa_id]=paidM[t.siswa_id]||{};paidM[t.siswa_id][t.periode]=(paidM[t.siswa_id][t.periode]||0)+n}}});
  mOut.forEach(function(t){katOut[t.kategori]=(katOut[t.kategori]||0)+Number(t.nominal)});
  var full=iuran*nPer;
  var rows=ev.id==='UMUM'?[]:siswaAktif().map(function(s){
    var p=paid[s.id]||0,r={s:s,p:p,sisa:Math.max(full-p,0)};
    if(!bulanan){r.st=iuran<=0?'lunas':p>=iuran?'lunas':p>0?'sebagian':'belum';return r}
    var pm=paidM[s.id]||{};
    r.mrows=ms.map(function(m){var v=pm[m]||0;return {m:m,paid:v,ok:v>=iuran,due:due.indexOf(m)>=0}});
    r.nOk=r.mrows.filter(function(x){return x.ok}).length;
    r.tung=past.filter(function(m){return (pm[m]||0)<iuran});          /* bulan lalu belum lunas = nunggak */
    r.blm=curM&&(pm[curM]||0)<iuran&&past.indexOf(curM)<0?[curM]:[];  /* bulan berjalan belum dibayar */
    r.unpaid=r.tung.concat(r.blm);
    r.sd='';for(var i=0;i<r.mrows.length;i++){if(r.mrows[i].ok)r.sd=r.mrows[i].m;else break}
    r.st=iuran<=0?'lunas':r.tung.length?'sebagian':r.blm.length?'belum':'lunas';
    return r;
  });
  var c={tx:tx,masuk:sum(mIn),keluar:sum(mOut),iuran:iuran,budget:Number(ev.budget)||0,rows:rows,katOut:katOut,katIn:katIn,paid:paid,bulanan:bulanan,ms:ms,due:due,nPer:nPer,cur:cur,curM:curM};
  c.saldo=c.masuk-c.keluar;
  c.lunas=rows.filter(function(r){return r.st==='lunas'}).length;
  c.sebagian=rows.filter(function(r){return r.st==='sebagian'}).length;
  c.belum=rows.filter(function(r){return r.st==='belum'}).length;
  c.target=full*rows.length;
  c.terkumpul=rows.reduce(function(t,r){return t+Math.min(r.p,full)},0);
  c.kurang=rows.reduce(function(t,r){return t+r.sisa},0);
  return c;
}
function stName(c,k){return c.bulanan?{lunas:'Lancar',sebagian:'Nunggak',belum:'Belum bayar'}[k]:{lunas:'Lunas',sebagian:'Sebagian',belum:'Belum'}[k]}
function stCls(c,k){return c.bulanan?({sebagian:'belum',belum:'sebagian'}[k]||k):k}
function stLabel(c,r){if(c.bulanan&&r.st==='sebagian')return 'Nunggak '+r.tung.length+' bln';if(c.bulanan&&r.st==='belum')return 'Belum bayar '+BL[(+r.blm[0].slice(5,7))-1];return stName(c,r.st)}
function sortTx(a){return a.slice().sort(function(x,y){return (String(y.tanggal)+String(y.dibuat)+String(y.id)).localeCompare(String(x.tanggal)+String(x.dibuat)+String(x.id))})}

/* ================= render ================= */
function go(t){
  if(t==='master'&&!bisaUbah())t='home';
  S.tab=t;
  if(t==='iuran'&&(!S.ev||S.ev.id==='UMUM'))S.ev=upcoming()||null;
  if(t==='ev'&&!S.ev)S.ev=upcoming()||UMUM;
  render();window.scrollTo(0,0);
}
/* bar bawah: lekukan + gelembung mengikuti tab aktif */
var NX=null,NXA=0;
function notchD(x){var w=50,d=37;return 'M'+(x-w)+',-2H'+(x-w)+'C'+(x-w*.5)+',-2 '+(x-30)+','+d+' '+x+','+d+'C'+(x+30)+','+d+' '+(x+w*.5)+',-2 '+(x+w)+',-2Z'}
function navSet(x){var p=$('#nnotch'),i=document.querySelector('nav .ind');if(p)p.setAttribute('d',notchD(x));if(i)i.style.transform='translate('+x+'px,0)'}
function navNotch(){
  var b=document.querySelector('nav button.on'),ind=document.querySelector('nav .ind');if(!ind)return;
  if(!b||!b.offsetWidth){ind.classList.remove('on');$('#nnotch').setAttribute('d','');NX=null;return}
  var x1=b.offsetLeft+b.offsetWidth/2;ind.classList.add('on');
  var diam=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(NX===null||diam||Math.abs(NX-x1)<1){NX=x1;navSet(x1);return}
  var x0=NX,t0=performance.now(),id=++NXA;
  (function step(now){if(id!==NXA)return;var k=Math.min(1,(now-t0)/380),e=1-Math.pow(1-k,3);NX=x0+(x1-x0)*e;navSet(NX);if(k<1)requestAnimationFrame(step)})(t0);
}
window.addEventListener('resize',function(){NX=null;if(!$('#app').hidden)navNotch()});
function render(){
  if($('#app').hidden)return;
  document.querySelectorAll('nav button').forEach(function(b){b.classList.toggle('on',b.getAttribute('data-t')===S.tab)});
  if(S.tab==='master'&&!bisaUbah())S.tab='home';
  $('#fab').hidden=!bisaUbah()||!(S.tab==='home'||S.tab==='ev');
  var nm=document.querySelector('nav button[data-t="master"]');if(nm)nm.hidden=!bisaUbah();
  navNotch();
  $('#hdr').innerHTML=header();
  var v={home:vHome,ev:vEv,iuran:vIuran,lap:vLap,master:vMaster}[S.tab];
  $('#main').innerHTML=v();
  if(S.tab==='iuran'&&S.ev)renderList();
  if(S.tab==='master')renderWali();
  if(S.tab==='home')bindCharts();
}
function renderHdr(){if(!$('#app').hidden)$('#hdr').innerHTML=header()}
function netPill(){
  if(!navigator.onLine)return '<button class="st off" onclick="toast(\'Tanpa sinyal: menampilkan data terakhir (diambil '+jam(S.dataAt)+')\')"><i></i>Offline · data '+jam(S.dataAt)+'</button>';
  if(S.refreshing)return '<span class="st"><i></i>Memperbarui…</span>';
  return '';
}
function header(){
  var top='<div class="htop"><div class="app">'+esc(S.data.settings.nama||'Kas Event TK')+'</div><div class="hr">'+netPill()+'<button class="me" onclick="akunSheet()" aria-label="Akun">'+esc(initials(S.user?S.user.nama:'?'))+'</button></div></div>';
  if(S.tab==='home')return top+'<div class="hello" style="margin-top:6px">'+salam()+', '+esc(S.user?S.user.sapaan||S.user.nama:'')+'</div><div class="evchip" style="margin-top:0">Ringkasan kas</div><div class="evdate">'+S.data.event.length+' event · per '+tgl(today())+'</div>';
  if(S.tab==='master')return top+'<div class="evchip">Master data</div><div class="evdate">Event, wali murid, dan pengaturan</div>';
  if(S.tab==='lap')return top+'<div class="evchip">Laporan</div><div class="evdate">Siap dikirim ke grup WA</div>';
  if(!S.ev)return top+'<div class="evchip">Belum ada event</div>';
  var e=S.ev,sub=e.id==='UMUM'?'Pemasukan dan pengeluaran di luar event':[rentang(e),e.budget?'Budget '+rp(e.budget):'',e.iuran?'Iuran '+rp(e.iuran)+(e.kategori==='Bulanan'?'/bulan':'/anak'):''].filter(Boolean).join(' · ');
  return top+'<button class="evchip" onclick="sheetEvent()">'+esc(e.nama)+' <small>&#9662; ganti</small></button><div class="evdate">'+sub+'</div>';
}
function salam(){var j=new Date().getHours();return j<11?'Selamat pagi':j<15?'Selamat siang':j<18?'Selamat sore':'Selamat malam'}
function noEvent(){return '<div class="card empty">'+(maskot(70,false)?'<div style="margin-bottom:6px">'+maskot(70,false)+'</div>':'')+'<div style="font-size:16px;font-weight:600;color:var(--tx);margin-bottom:6px">Belum ada event</div>'+(bisaUbah()?'Buat dulu di Master Event, misalnya pentas seni, outing, atau market day.<button class="btn pri" onclick="formEvent()">Buat event</button>':'Event dibuat oleh bendahara di menu Master.')+'</div>'}
function tagHtml(e){var s=status(e);return s==='selesai'?'<span class="tag done">Selesai</span>':s==='datang'?'<span class="tag">Akan datang</span>':'<span class="tag run">Berjalan</span>'}

/* ---------- Ringkasan ---------- */
var KAT_COL={Konsumsi:'#338ced',Dekorasi:'#e76624',Kostum:'#00a888',Hadiah:'#d28e05',Transport:'#e24d8b',Sewa:'#0aac23',Cetak:'#9887ef',Sosial:'#eb6263',Lainnya:'#6b6b6b'};
var SRC_COL={'Iuran':'#338ced','Donasi':'#e76624','Sisa kas sebelumnya':'#00a888','Lainnya':'#6b6b6b'};
function cssv(n){return getComputedStyle(document.documentElement).getPropertyValue(n).trim()}
function kcol(k,map){return map[k]||'#6b6b6b'}
function short(n){n=Math.round(n);var a=Math.abs(n);if(a>=1e6)return (n/1e6).toFixed(a>=1e7?0:1).replace('.',',').replace(',0','')+' jt';if(a>=1e3)return Math.round(n/1e3)+' rb';return String(n)}
function homeTx(){
  var f=S.hf||'ALL',per=S.hp||'bulan',cur=ym(today());
  return S.data.transaksi.filter(function(t){return (f==='ALL'||t.event_id==f)&&(per==='semua'||ym(t.tanggal)===cur)});
}
function arc(cx,cy,r,a0,a1){var x0=cx+r*Math.sin(a0),y0=cy-r*Math.cos(a0),x1=cx+r*Math.sin(a1),y1=cy-r*Math.cos(a1);return 'M'+x0.toFixed(2)+','+y0.toFixed(2)+'A'+r+','+r+' 0 '+(a1-a0>Math.PI?1:0)+' 1 '+x1.toFixed(2)+','+y1.toFixed(2)}
function donut(items,center,sub){
  var cx=80,cy=80,r=64,tot=items.reduce(function(t,x){return t+x.v},0),s='';
  if(!tot)s='<circle cx="80" cy="80" r="64" fill="none" stroke="'+cssv('--card2')+'" stroke-width="13"/>';
  else{var a=0,gap=items.length>1?0.26:0;items.forEach(function(x){var da=2*Math.PI*x.v/tot,a0=a+gap/2,a1=a+da-gap/2;if(a1-a0<0.02){a0=a+da/2-0.01;a1=a0+0.02}
    s+='<path d="'+arc(cx,cy,r,a0,a1)+'" fill="none" stroke="'+x.c+'" stroke-width="'+(x.on?16:13)+'" stroke-linecap="round" class="hit" data-k="'+esc(x.k)+'"/>';a+=da})}
  s+='<text x="80" y="'+(sub?84:89)+'" text-anchor="middle" style="font-size:30px;font-weight:700;fill:'+(items.filter(function(x){return x.on})[0]||{c:'#8cc8f5'}).c+'">'+center+'</text>';
  if(sub)s+='<text x="80" y="104" text-anchor="middle" style="font-size:11px;fill:'+cssv('--tx2')+'">'+esc(sub)+'</text>';
  return '<svg viewBox="0 0 160 160" style="display:block;width:100%;max-width:170px;margin:0 auto" role="img" aria-label="Pengeluaran per kategori">'+s+'</svg>';
}
function pie(items){
  var tot=items.reduce(function(t,x){return t+x.v},0),cx=80,cy=80,r=56,s='';
  if(!tot)return '<svg viewBox="0 0 160 160" style="display:block;width:100%;max-width:150px;margin:0 auto"><circle cx="80" cy="80" r="56" fill="'+cssv('--card2')+'"/></svg>';
  var a=0;
  items.forEach(function(x,i){
    var da=2*Math.PI*x.v/tot,mid=a+da/2,off=items.length>1?6:0,ox=off*Math.sin(mid),oy=-off*Math.cos(mid),rr=r-(i?6*i:0);rr=Math.max(rr,38);
    var d=da>=2*Math.PI-1e-6?'M'+cx+','+(cy-rr)+'a'+rr+','+rr+' 0 1 1 0,'+(2*rr)+'a'+rr+','+rr+' 0 1 1 0,'+(-2*rr):'M'+cx+','+cy+'L'+(cx+rr*Math.sin(a)).toFixed(2)+','+(cy-rr*Math.cos(a)).toFixed(2)+'A'+rr+','+rr+' 0 '+(da>Math.PI?1:0)+' 1 '+(cx+rr*Math.sin(a+da)).toFixed(2)+','+(cy-rr*Math.cos(a+da)).toFixed(2)+'Z';
    s+='<path d="'+d+'" transform="translate('+ox.toFixed(1)+','+oy.toFixed(1)+')" fill="'+x.c+'" stroke="'+x.c+'" stroke-width="8" stroke-linejoin="round"/>';
    a+=da;
  });
  return '<svg viewBox="0 0 160 160" style="display:block;width:100%;max-width:150px;margin:0 auto;overflow:visible" role="img" aria-label="Sumber dana">'+s+'</svg>';
}
function legend(items,tot,click){return '<ul class="lg">'+items.map(function(x){return '<li class="'+(x.on?'on':'')+'"'+(click?' onclick="S.hk=\''+esc(x.k).replace(/&#39;/g,"\\'")+'\';render()"':'')+'><i style="background:'+x.c+'"></i>'+esc(x.k)+'<b>'+Math.round(x.v/tot*100)+'%</b></li>'}).join('')+'</ul>'}
function monthsBack(n){var out=[],d=new Date();d.setDate(1);for(var i=n-1;i>=0;i--){var x=new Date(d.getFullYear(),d.getMonth()-i,1);out.push(x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0'))}return out}
function lineData(){
  var f=S.hf||'ALL',met=S.hm||'masuk',ms=monthsBack(8),mi={},run=0,vals=ms.map(function(){return 0});
  ms.forEach(function(m,i){mi[m]=i});
  var tx=S.data.transaksi.filter(function(t){return f==='ALL'||t.event_id==f});
  if(met==='saldo'){
    var by={};tx.forEach(function(t){var k=ym(t.tanggal);by[k]=(by[k]||0)+(t.jenis==='masuk'?1:-1)*Number(t.nominal)});
    Object.keys(by).sort().forEach(function(k){if(k<ms[0])run+=by[k]});
    vals=ms.map(function(m){run+=by[m]||0;return run});
  }else tx.forEach(function(t){var i=mi[ym(t.tanggal)];if(i!=null&&t.jenis===met)vals[i]+=Number(t.nominal)});
  return {ms:ms,vals:vals};
}
function smooth(p){var d='M'+p[0][0]+','+p[0][1];for(var i=0;i<p.length-1;i++){var p0=p[i-1]||p[i],p1=p[i],p2=p[i+1],p3=p[i+2]||p2;var lo=Math.min(p1[1],p2[1]),hi=Math.max(p1[1],p2[1]),cl=function(v){return Math.max(lo,Math.min(hi,v))};var c1x=p1[0]+(p2[0]-p0[0])/6,c1y=cl(p1[1]+(p2[1]-p0[1])/6),c2x=p2[0]-(p3[0]-p1[0])/6,c2y=cl(p2[1]-(p3[1]-p1[1])/6);d+='C'+c1x.toFixed(1)+','+c1y.toFixed(1)+' '+c2x.toFixed(1)+','+c2y.toFixed(1)+' '+p2[0].toFixed(1)+','+p2[1].toFixed(1)}return d}
function chartLine(){
  var L=lineData(),W=340,H=120,PL=10,PR=10,T=14,B=24,pw=W-PL-PR,ph=H-T-B;
  var lo=Math.min(0,Math.min.apply(null,L.vals)),hi=Math.max.apply(null,L.vals);if(hi===lo)hi=lo+1;
  var X=function(i){return PL+pw*i/(L.ms.length-1)},Y=function(v){return T+ph-ph*(v-lo)/(hi-lo)};
  var pts=L.vals.map(function(v,i){return [X(i),Y(v)]}),s='<path d="'+smooth(pts)+'" fill="none" stroke="'+cssv('--line2')+'" stroke-width="3" stroke-linecap="round"/>';
  var last=pts[pts.length-1];s+='<circle cx="'+last[0]+'" cy="'+last[1]+'" r="4.5" fill="'+cssv('--line2')+'" stroke="'+cssv('--card')+'" stroke-width="2"/>';
  L.ms.forEach(function(m,i){s+='<text x="'+X(i)+'" y="'+(H-4)+'" text-anchor="middle" class="ax'+(i===L.ms.length-1?' on':'')+'">'+BL[(+m.slice(5,7))-1]+'</text>';
    var x0=i?(X(i-1)+X(i))/2:0,x1=i<L.ms.length-1?(X(i)+X(i+1))/2:W;
    s+='<rect x="'+x0+'" y="0" width="'+(x1-x0)+'" height="'+(H-B)+'" fill="transparent" class="hit" data-tip="'+esc('<b>'+bln(m)+'</b><br>'+rp(L.vals[i]))+'" data-x="'+X(i)+'" data-y="'+Y(L.vals[i])+'"/>'});
  return '<div class="chart"><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Tren per bulan">'+s+'<line class="xh" x1="0" x2="0" y1="'+T+'" y2="'+(T+ph)+'" style="display:none"/><circle class="xd" r="5" fill="'+cssv('--line2')+'" stroke="'+cssv('--card')+'" stroke-width="2" style="display:none"/></svg><div class="tip" hidden></div></div>';
}
function bindCharts(){
  document.querySelectorAll('.chart').forEach(function(ch){
    var svg=ch.querySelector('svg'),tip=ch.querySelector('.tip'),xh=svg.querySelector('.xh'),xd=svg.querySelector('.xd');
    function show(r){
      var vb=svg.viewBox.baseVal,sc=svg.getBoundingClientRect().width/vb.width,x=+r.dataset.x;
      tip.innerHTML=r.dataset.tip;tip.hidden=false;
      var left=x*sc-tip.offsetWidth/2;left=Math.max(0,Math.min(left,ch.offsetWidth-tip.offsetWidth));tip.style.left=left+'px';
      if(xh){xh.setAttribute('x1',x);xh.setAttribute('x2',x);xh.style.display='';xd.setAttribute('cx',x);xd.setAttribute('cy',r.dataset.y);xd.style.display=''}
    }
    function hide(){tip.hidden=true;if(xh){xh.style.display='none';xd.style.display='none'}}
    ch.querySelectorAll('.hit').forEach(function(r){r.addEventListener('pointerenter',function(){show(r)});r.addEventListener('click',function(){show(r)})});
    ch.addEventListener('pointerleave',hide);
  });
  document.querySelectorAll('.duo path.hit').forEach(function(p){p.addEventListener('click',function(){S.hk=p.dataset.k;render()})});
}
function vHome(){
  var evs=events(),tm=0,tk=0,cards='',tg=0,tt=0,bb=0,bk=0;
  evs.forEach(function(e){
    var c=calc(e);tm+=c.masuk;tk+=c.keluar;tg+=c.terkumpul;tt+=c.target;if(c.budget){bb+=c.budget;bk+=c.keluar}
    var bp=c.budget?Math.round(c.keluar/c.budget*100):0,ip=c.target?Math.round(c.terkumpul/c.target*100):0;
    cards+='<button class="evc" onclick="setEv(\''+e.id+'\',\'ev\')"><div class="top"><div class="grow"><div class="t1">'+esc(e.nama)+'</div><div class="t2" style="margin-top:3px">'+tagHtml(e)+' '+(e.kategori==='Bulanan'?'<span class="tag done">Bulanan</span>':'')+' · '+esc(e.id)+'</div></div><div class="r"><div class="sal">'+rp(c.saldo)+'</div><div class="t2">saldo</div></div></div>'+
      (c.budget?'<div class="meta"><span>Budget terpakai '+short(c.keluar)+' / '+short(c.budget)+'</span><b>'+bp+'%</b></div><div class="bar"><i class="'+(bp>100?'over':'bud')+'" style="width:'+Math.min(bp,100)+'%"></i></div>':'')+
      (c.iuran?'<div class="meta"><span>Iuran terkumpul '+short(c.terkumpul)+' / '+short(c.target)+'</span><b>'+ip+'%</b></div><div class="bar"><i style="width:'+Math.min(ip,100)+'%"></i></div>':'')+'</button>';
  });
  var u=calc(UMUM);tm+=u.masuk;tk+=u.keluar;
  var deco=(maskotNow()!=='tanpa'||temaNow()==='savana'?'':'<svg class="deco" style="right:-14px;top:-18px" width="120" height="120" viewBox="0 0 120 120"><g fill="#fff" opacity=".55"><circle cx="60" cy="34" r="16"/><circle cx="86" cy="60" r="16"/><circle cx="60" cy="86" r="16"/><circle cx="34" cy="60" r="16"/></g><circle cx="60" cy="60" r="11" fill="#fff" opacity=".85"/></svg>')+(temaNow()==='savana'?'':'<svg class="deco" style="'+(maskotNow()!=='tanpa'?'right:118px;top:18px':'left:14px;bottom:10px')+'" width="40" height="40" viewBox="0 0 40 40"><path d="M20 4l3.5 12.5L36 20l-12.5 3.5L20 36l-3.5-12.5L4 20l12.5-3.5z" fill="#fff" opacity=".7"/></svg>');
  var mk=maskot(96,true),sav=temaNow()==='savana',lf=mk||sav;
  var h='<div class="hero'+(lf?' hasm':'')+'">'+deco+(mk?'<div class="hm">'+mk+'</div>':'')+'<div class="ht"><div><div class="brand">KAS TK</div><div class="hl">Total saldo</div>'+(lf?'<div class="hv" style="text-align:left;margin-top:4px"><small>Rp</small>'+Math.round(tm-tk).toLocaleString('id-ID')+'</div>':'')+'</div>'+(lf?'':'<div class="hv"><small>Rp</small>'+Math.round(tm-tk).toLocaleString('id-ID')+'</div>')+'</div>'+
    '<div class="hb"><span class="pill">'+evs.length+' event</span><span class="pill">Masuk <b>'+short(tm)+'</b></span><span class="pill">Keluar <b>'+short(tk)+'</b></span></div></div>';
  /* kontrol */
  var f=S.hf||'ALL',per=S.hp||'bulan';
  h+='<div class="ctl"><label class="dd" style="margin:0"><i style="background:'+cssv('--line2')+'"></i><select onchange="S.hf=this.value;S.hk=null;render()"><option value="ALL">Semua event</option>'+evs.map(function(e){return '<option value="'+e.id+'"'+(f==e.id?' selected':'')+'>'+esc(e.nama)+'</option>'}).join('')+'<option value="UMUM"'+(f==='UMUM'?' selected':'')+'>Di luar event</option></select></label>'+
     '<div class="tg"><button class="'+(per==='bulan'?'on':'')+'" onclick="S.hp=\'bulan\';S.hk=null;render()">Bulan ini</button><button class="'+(per==='semua'?'on':'')+'" onclick="S.hp=\'semua\';S.hk=null;render()">Semua</button></div></div>';
  /* donut + pie */
  var tx=homeTx(),ko={},si={};
  tx.forEach(function(t){var n=Number(t.nominal);if(t.jenis==='keluar')ko[t.kategori]=(ko[t.kategori]||0)+n;else si[t.kategori]=(si[t.kategori]||0)+n});
  var kItems=Object.keys(ko).sort(function(a,b){return ko[b]-ko[a]}).map(function(k){return {k:k,v:ko[k],c:kcol(k,KAT_COL)}});
  var kt=kItems.reduce(function(t,x){return t+x.v},0);
  if(kItems.length){var sel=kItems.filter(function(x){return x.k===S.hk})[0]||kItems[0];sel.on=true}
  var sItems=Object.keys(si).sort(function(a,b){return si[b]-si[a]}).map(function(k){return {k:k,v:si[k],c:kcol(k,SRC_COL)}});
  var st=sItems.reduce(function(t,x){return t+x.v},0);
  var selK=kItems.filter(function(x){return x.on})[0];
  h+='<div class="duo"><div class="card" style="margin:0;padding:16px 12px">'+
       '<div class="dtitle" style="font-size:14px;color:var(--tx2);font-weight:600">Pengeluaran</div>'+
       donut(kItems,kt?Math.round(selK.v/kt*100)+'%':'—',kt?selK.k:'belum ada')+(kt?legend(kItems.slice(0,5),kt,true):'<div class="t2" style="text-align:center;margin-top:10px">Belum ada pengeluaran</div>')+'</div>'+
     '<div class="card" style="margin:0;padding:16px 12px"><div class="dtitle">'+(per==='bulan'?BL[new Date().getMonth()]+' '+new Date().getFullYear():'Semua waktu')+'</div>'+
       pie(sItems)+(st?legend(sItems.slice(0,4),st,false):'<div class="t2" style="text-align:center;margin-top:10px">Belum ada pemasukan</div>')+
       '<div class="t2" style="text-align:center;margin-top:6px">Sumber dana · '+short(st)+'</div></div></div>';
  /* garis */
  var met=S.hm||'masuk',L=lineData(),lastV=L.vals[L.vals.length-1];
  h+='<div class="lcard"><div class="lhead"><label class="dd" style="margin:0"><i style="background:'+cssv('--line2')+'"></i><select onchange="S.hm=this.value;render()"><option value="masuk"'+(met==='masuk'?' selected':'')+'>Pemasukan</option><option value="keluar"'+(met==='keluar'?' selected':'')+'>Pengeluaran</option><option value="saldo"'+(met==='saldo'?' selected':'')+'>Saldo</option></select></label>'+
     '<div class="lbadge">'+BL[new Date().getMonth()]+' <b>'+short(lastV)+'</b></div></div><div style="margin-top:22px">'+chartLine()+'</div></div>';
  /* kpi */
  var ipc=tt?Math.round(tg/tt*100):0,bpc=bb?Math.round(bk/bb*100):0;
  h+='<div class="kpis"><div class="kpi"><div class="lbl">Iuran terkumpul</div><div class="kval">'+ipc+'%</div><div class="bar"><i style="width:'+Math.min(ipc,100)+'%"></i></div><div class="t2">'+short(tg)+' dari '+short(tt)+'</div></div>'+
     '<div class="kpi"><div class="lbl">Budget terpakai</div><div class="kval">'+bpc+'%</div><div class="bar"><i class="'+(bpc>100?'over':'bud')+'" style="width:'+Math.min(bpc,100)+'%"></i></div><div class="t2">'+short(bk)+' dari '+short(bb)+'</div></div></div>';
  h+='<div class="sec">Event</div>'+(evs.length?cards:noEvent());
  h+='<div class="sec">Di luar event</div><button class="evc" onclick="setEv(\'UMUM\',\'ev\')"><div class="top"><div class="grow"><div class="t1">Kas di luar event</div><div class="t2">Masuk '+rp(u.masuk)+' · Keluar '+rp(u.keluar)+'</div></div><div class="r"><div class="sal">'+rp(u.saldo)+'</div><div class="t2">saldo</div></div></div></button>';
  return h;
}

/* ---------- Event (detail) ---------- */
function vEv(){
  if(!S.ev)return noEvent();
  var c=calc(S.ev),h='';
  h+='<div class="card"><div class="lbl">Saldo</div><div class="big" style="color:'+(c.saldo<0?'var(--red)':'var(--tx)')+'">'+rp(c.saldo)+'</div><div class="grid2"><div class="mini in"><div class="lbl">Pemasukan</div><div class="v">'+rp(c.masuk)+'</div></div><div class="mini out"><div class="lbl">Pengeluaran</div><div class="v">'+rp(c.keluar)+'</div></div></div></div>';
  if(c.budget){
    var bp=Math.round(c.keluar/c.budget*100),sisa=c.budget-c.keluar;
    h+='<div class="card"><div class="h2"><b>Budget <span class="t2">(Rp)</span></b><b>'+bp+'%</b></div><div class="bar"><i class="'+(bp>100?'over':'bud')+'" style="width:'+Math.min(bp,100)+'%"></i></div>'+
       '<div class="stats"><div class="stat"><div class="t2">Budget</div><div class="bv">'+rp(c.budget).slice(3)+'</div></div><div class="stat"><div class="t2">Terpakai</div><div class="bv">'+rp(c.keluar).slice(3)+'</div></div><div class="stat"><div class="t2">Sisa</div><div class="bv" style="color:'+(sisa<0?'var(--red)':'var(--green)')+'">'+rp(sisa).slice(3)+'</div></div></div>'+
       '<div class="t2" style="margin-top:8px">'+(c.iuran&&c.rows.length?'Target iuran '+rp(c.target)+' ('+c.rows.length+' anak'+(c.bulanan?' × '+c.nPer+' bulan':'')+') '+(c.target>=c.budget?'sudah menutup budget.':'— kurang '+rp(c.budget-c.target)+' dari budget.'):'Dana masuk '+rp(c.masuk)+(c.masuk>=c.budget?', sudah menutup budget.':', kurang '+rp(c.budget-c.masuk)+'.'))+'</div></div>';
  }
  if(c.iuran>0){
    var pct=c.target?Math.min(100,Math.round(c.terkumpul/c.target*100)):0;
    h+='<div class="card"><div class="h2"><b>Progres iuran</b><button class="link" onclick="go(\'iuran\')">Lihat per anak</button></div>'+
       (c.bulanan?'<div class="t2" style="margin:-4px 0 8px">'+rp(c.iuran)+' × '+c.nPer+' bulan ('+bln(c.ms[0])+' – '+bln(c.ms[c.ms.length-1])+') · status s.d. '+bln(c.due[c.due.length-1])+'</div>':'')+
       '<div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px"><span>'+rp(c.terkumpul)+' <span style="color:var(--tx2)">dari '+rp(c.target)+'</span></span><b>'+pct+'%</b></div><div class="bar"><i style="width:'+pct+'%"></i></div>'+
       '<div class="stats"><button class="stat l" onclick="S.filter=\'lunas\';go(\'iuran\')"><div class="n">'+c.lunas+'</div><div class="t2">'+stName(c,'lunas')+'</div></button><button class="stat '+(c.bulanan?'b':'s')+'" onclick="S.filter=\'sebagian\';go(\'iuran\')"><div class="n">'+c.sebagian+'</div><div class="t2">'+stName(c,'sebagian')+'</div></button><button class="stat '+(c.bulanan?'s':'b')+'" onclick="S.filter=\'belum\';go(\'iuran\')"><div class="n">'+c.belum+'</div><div class="t2">'+stName(c,'belum')+'</div></button></div></div>';
  }
  var ks=Object.keys(c.katOut).sort(function(a,b){return c.katOut[b]-c.katOut[a]});
  if(ks.length){var mx=c.katOut[ks[0]];h+='<div class="card"><div class="h2"><b>Pengeluaran per kategori</b></div>'+ks.map(function(k){return '<div class="kat"><div class="nm">'+esc(k)+'</div><div class="bar"><i style="width:'+Math.round(c.katOut[k]/mx*100)+'%"></i></div><div class="v">'+rp(c.katOut[k])+'</div></div>'}).join('')+'</div>'}
  var f=[['semua','Semua'],['masuk','Pemasukan'],['keluar','Pengeluaran']];
  var list=sortTx(c.tx.filter(function(t){return S.txf==='semua'||t.jenis===S.txf}));
  h+='<div class="sec" style="display:flex;justify-content:space-between;align-items:center">Transaksi<span><button class="link" onclick="riwayatKoreksi()">Riwayat koreksi</button>'+(bisaUbah()?' · <button class="link" onclick="koreksiPick()">✎ Koreksi</button>':'')+'</span></div><div class="chips">'+f.map(function(x){return '<button class="chip'+(S.txf===x[0]?' on':'')+'" onclick="S.txf=\''+x[0]+'\';render()">'+x[1]+'</button>'}).join('')+'</div>';
  h+='<div class="card" style="padding:4px 16px">'+(list.length?list.map(txRow).join(''):'<div class="empty">'+(maskot(56,false)?'<div>'+maskot(56,false)+'</div>':'')+'Belum ada transaksi. Ketuk tombol + untuk mencatat.</div>')+'</div>';
  return h;
}
function txRow(t){
  var inn=t.jenis==='masuk',s=t.siswa_id?siswaById(t.siswa_id):null;
  var title=t.keterangan||(s?'Iuran '+s.nama_anak:t.kategori);
  return '<div class="tx" onclick="txDetail(\''+t.id+'\')"><div class="ic '+(inn?'in':'out')+'">'+(inn?'&#8595;':'&#8593;')+'</div><div class="grow"><div class="t1">'+esc(title)+'</div><div class="t2">'+(t._fail?'<span style="color:var(--red);font-weight:700">Gagal tersimpan</span>':t._req?'<span style="color:var(--amber);font-weight:700">Belum terkirim</span>':esc(t.id))+' · '+esc(t.kategori)+' · '+tgl(t.tanggal)+(t.nota_url?' · nota':'')+'</div></div><div class="amt '+(inn?'in':'out')+'">'+(inn?'+':'−')+rp(t.nominal).replace('Rp ','')+'</div></div>';
}
function txDetail(id){
  var t=S.data.transaksi.filter(function(x){return x.id==id})[0];if(!t)return;
  if(t._req){txAntre(t);return}
  var s=t.siswa_id?siswaById(t.siswa_id):null,inn=t.jenis==='masuk',e=evById(t.event_id);
  sheet('Detail transaksi','<div class="big" style="color:'+(inn?'var(--green)':'var(--red)')+';margin-bottom:8px">'+(inn?'+':'−')+rp(t.nominal)+'</div>'+
    '<div class="kv"><span>Trx id</span><b>'+esc(t.id)+'</b></div><div class="kv"><span>Event</span><b>'+esc(e?(e.id!=='UMUM'?e.id+' · ':'')+e.nama:'-')+'</b></div><div class="kv"><span>Jenis</span><b>'+(inn?'Pemasukan':'Pengeluaran')+'</b></div><div class="kv"><span>Kategori</span><b>'+esc(t.kategori)+'</b></div>'+
    (s?'<div class="kv"><span>Murid</span><b>'+esc(s.id+' · '+s.nama_anak)+'</b></div>':'')+(t.periode?'<div class="kv"><span>Periode</span><b>'+bln(t.periode)+'</b></div>':'')+
    '<div class="kv"><span>Tanggal</span><b>'+tgl(t.tanggal)+'</b></div>'+(t.keterangan?'<div class="kv"><span>Keterangan</span><b>'+esc(t.keterangan)+'</b></div>':'')+
    (t.oleh?'<div class="kv"><span>Dicatat oleh</span><b>'+esc(t.oleh)+'</b></div>':'')+
    (t.nota_url?'<a class="btn" target="_blank" href="'+esc(t.nota_url)+'">Lihat foto nota</a>':'')+
    (bisaUbah()?'<button class="btn danger" onclick="koreksiForm(\''+id+'\')">Koreksi transaksi</button>':''));
}
/** transaksi yang belum sampai di Google Sheets (antre / gagal) */
function txAntre(t){
  var it=Q.list.filter(function(x){return x.req===t._req})[0],sending=Q.cur&&Q.cur.req===t._req,inn=t.jenis==='masuk';
  var n=S.data.transaksi.filter(function(x){return x._req===t._req}).length;
  var info=t._fail?'Server menolak transaksi ini: <b>'+esc(it&&it.fail||'')+'</b>'
    :sending?'Sedang dikirim ke Google Sheets…'
    :'Belum terkirim ke Google Sheets'+(navigator.onLine?'.':' karena HP tidak ada sinyal.')+' Data aman tersimpan di HP ini dan dikirim otomatis.';
  sheet(t._fail?'Gagal tersimpan':'Belum terkirim','<div class="big" style="color:'+(inn?'var(--green)':'var(--red)')+';margin-bottom:4px">'+(inn?'+':'−')+rp(t.nominal)+'</div>'+
    '<div class="t2">'+esc(t.keterangan||t.kategori)+' · '+tgl(t.tanggal)+(n>1?' · bagian dari '+n+' bulan sekaligus':'')+'</div><div class="note">'+info+'</div>'+
    (sending?'':'<button class="btn pri" onclick="retryTx(\''+t._req+'\')">'+(t._fail?'Coba simpan lagi':'Kirim sekarang')+'</button>'+
      '<button class="btn danger" onclick="dropTx(\''+t._req+'\')">Batalkan transaksi'+(n>1?' ('+n+' bulan)':'')+'</button>'));
}
function koreksiForm(id){
  if(!bisaUbah())return;
  var t=S.data.transaksi.filter(function(x){return x.id==id})[0];if(!t)return;
  if(t._req){txAntre(t);return}
  var s=t.siswa_id?siswaById(t.siswa_id):null,inn=t.jenis==='masuk',e=evById(t.event_id);
  sheet('Koreksi transaksi','<div class="card" style="background:var(--card2);margin:0 0 10px;padding:14px">'+
    '<div class="t2">'+esc(t.id)+' · '+(inn?'Pemasukan':'Pengeluaran')+'</div><div class="big" style="font-size:24px;color:'+(inn?'var(--green)':'var(--red)')+'">'+(inn?'+':'−')+rp(t.nominal)+'</div>'+
    '<div class="t2" style="margin-top:4px">'+esc(t.keterangan||t.kategori)+'<br>'+esc(e?e.nama:'-')+' · '+esc(t.kategori)+(s?' · '+esc(s.nama_anak):'')+(t.periode?' · '+bln(t.periode):'')+' · '+tgl(t.tanggal)+'</div></div>'+
    '<div class="t2">Koreksi membatalkan <b>seluruh</b> transaksi ini ('+rp(t.nominal)+') dan menghapus barisnya dari Google Sheets. Datanya tetap tercatat di sheet <b>Log Koreksi</b>.</div>'+
    '<label>Alasan koreksi<input id="k_al" placeholder="Contoh: salah nominal, seharusnya 75.000"></label>'+
    '<div class="err" id="f_err"></div>'+
    '<button class="btn pri" onclick="doKoreksi(\''+id+'\',true)">Koreksi &amp; input ulang yang benar</button>'+
    '<button class="btn danger" onclick="doKoreksi(\''+id+'\',false)">Koreksi saja (batalkan)</button>');
}
function doKoreksi(id,ulang){
  var t=S.data.transaksi.filter(function(x){return x.id==id})[0];if(!t)return;
  var al=$('#k_al').value.trim();
  if(al.length<3){$('#f_err').textContent='Isi alasan koreksi dulu';return}
  closeSheet();
  S.data.transaksi=S.data.transaksi.filter(function(x){return x.id!=id});render();saveCache();
  toast(navigator.onLine?'Mengoreksi…':'Tidak ada sinyal · koreksi dikirim otomatis nanti');
  enqueue({req:newReq(),action:'deleteTransaksi',data:{id:id,event_id:t.event_id,alasan:al},undo:t,at:Date.now()});
  if(ulang)formTx({event_id:t.event_id,jenis:t.jenis,kategori:t.kategori,siswa_id:t.siswa_id,nominal:t.nominal,tanggal:t.tanggal,keterangan:t.keterangan,title:'Input ulang (pengganti '+t.id+')'});
}
function koreksiPick(){
  if(!bisaUbah())return;
  sheet('Pilih transaksi yang dikoreksi','<input class="search" id="kp_q" placeholder="Cari nama murid, kelas, keterangan, Trx id" oninput="koreksiList()" style="background:var(--card2)">'+
    '<button class="link" style="margin:0 0 8px" onclick="riwayatKoreksi()">Lihat riwayat koreksi →</button><div id="kp_l"></div>');
  koreksiList();
}
/** judul & keterangan baris transaksi: nama murid lebih dulu (lebih mudah dicari daripada Trx id) */
function txLabel(t){
  var s=t.siswa_id?siswaById(t.siswa_id):null,e=evById(t.event_id);
  var jenis=t.periode?'Iuran '+bln(t.periode):t.kategori;
  return {
    t1:s?s.nama_anak+(s.kelas?' ('+s.kelas+')':''):(t.keterangan||t.kategori),
    t2:(s?jenis:t.kategori)+' · '+(e?e.nama:'-')+' · '+tgl(t.tanggal),
    t3:esc(t.id)+(s&&t.keterangan?' · '+esc(t.keterangan):'')
  };
}
function koreksiList(){
  var q=($('#kp_q').value||'').toLowerCase();
  var l=sortTx(S.data.transaksi.filter(function(t){if(t._req)return false;var s=t.siswa_id?siswaById(t.siswa_id):null,e=evById(t.event_id);return !q||(t.id+' '+t.keterangan+' '+t.kategori+' '+(s?s.nama_anak+' '+(s.kelas||'')+' '+(s.nama_wali||''):'')+' '+(e?e.nama:'')+' '+(t.periode?bln(t.periode):'')+' '+t.nominal).toLowerCase().indexOf(q)>=0})).slice(0,60);
  $('#kp_l').innerHTML=l.length?l.map(function(t){var inn=t.jenis==='masuk',L=txLabel(t);return '<div class="tx" onclick="koreksiForm(\''+t.id+'\')"><div class="ic '+(inn?'in':'out')+'">'+(inn?'&#8595;':'&#8593;')+'</div><div class="grow"><div class="t1">'+esc(L.t1)+'</div><div class="t2">'+esc(L.t2)+'</div><div class="t3">'+L.t3+'</div></div><div class="amt '+(inn?'in':'out')+'">'+rp(t.nominal).replace('Rp ','')+'</div></div>'}).join(''):'<div class="empty">Tidak ada transaksi yang cocok.</div>';
}

/* ---------- riwayat koreksi (dari sheet Log Koreksi) ---------- */
function tglJam(s){var p=String(s||'').split(' ');return tgl(p[0])+(p[1]?' '+p[1].replace(':','.'):'')}
/** koreksi yang masih di antrean / baru terkirim → bentuk yang sama dengan baris Log Koreksi */
function rkDariAntre(it,pending){
  var t=it.undo||{},s=t.siswa_id?siswaById(t.siswa_id):null,e=evById(t.event_id),n=Number(t.nominal)||0;
  return {pending:pending,fail:it.fail||'',waktu:pending?'':today()+' '+String(new Date().getHours()).padStart(2,'0')+':'+String(new Date().getMinutes()).padStart(2,'0'),
    oleh:S.user?S.user.nama:'',alasan:it.data.alasan||'',id:it.data.id,event:e?e.nama:'',tanggal:t.tanggal||'',keterangan:t.keterangan||'',kategori:t.kategori||'',
    siswa_id:t.siswa_id||'',murid:s?s.nama_anak:'',periode:t.periode||'',masuk:t.jenis==='masuk'?n:0,keluar:t.jenis==='keluar'?n:0};
}
/** ambil riwayat di latar belakang supaya tetap bisa dilihat saat offline */
function rkSync(){
  if(!S.token||!navigator.onLine)return;
  backend('riwayatKoreksi').then(function(r){S.rk={at:Date.now(),list:r||[]};kv.set('riwayat',S.rk);rkList()}).catch(function(){});
}
function riwayatKoreksi(){
  S.rkErr='';
  sheet('Riwayat koreksi','<input class="search" id="rk_q" placeholder="Cari nama murid, alasan, Trx id, siapa" oninput="rkList()" style="background:var(--card2)"><div id="rk_l"><div class="empty">Memuat…</div></div>');
  var tampil=function(){rkList()};
  if(S.rk)tampil();else kv.get('riwayat').then(function(c){if(c&&!S.rk){S.rk=c;tampil()}});
  backend('riwayatKoreksi').then(function(r){S.rk={at:Date.now(),list:r||[]};kv.set('riwayat',S.rk);tampil()})
  .catch(function(e){S.rkErr=e.net?'Tidak ada sinyal · menampilkan riwayat terakhir yang tersimpan di HP':errMsg(e);tampil()});
}
function rkList(){
  var el=$('#rk_l');if(!el)return;
  var q=(($('#rk_q')||{}).value||'').toLowerCase();
  var antre=Q.list.filter(function(x){return x.action==='deleteTransaksi'}).map(function(x){return rkDariAntre(x,true)});
  var all=antre.concat(S.rk?S.rk.list:[]);
  var l=all.filter(function(r){return !q||[r.murid,r.alasan,r.id,r.oleh,r.event,r.keterangan,r.kategori].join(' ').toLowerCase().indexOf(q)>=0});
  var info=S.rkErr?'<div class="note">'+esc(S.rkErr)+(S.rk?' ('+jam(S.rk.at)+')':'')+'</div>':'';
  if(!S.rk&&!antre.length){el.innerHTML=info||'<div class="empty">Memuat…</div>';return}
  el.innerHTML=info+'<div class="t2" style="margin:2px 0 6px">'+all.length+' koreksi'+(q?' · '+l.length+' cocok':'')+'</div>'+(l.length?l.map(function(r){
    var inn=r.masuk>0,nom=r.masuk||r.keluar;
    var judul=r.murid||r.keterangan||r.kategori||r.id;
    var jenis=r.murid?(r.periode?'Iuran '+bln(r.periode):r.kategori):r.kategori;
    var st=r.pending?(r.fail?'<span style="color:var(--red);font-weight:700">Gagal: '+esc(r.fail)+'</span>':'<span style="color:var(--amber);font-weight:700">Belum terkirim</span>'):'Dikoreksi '+esc(tglJam(r.waktu))+(r.oleh?' oleh <b>'+esc(r.oleh)+'</b>':'');
    return '<div class="tx" style="align-items:flex-start"><div class="ic '+(inn?'in':'out')+'">'+(inn?'&#8595;':'&#8593;')+'</div><div class="grow">'+
      '<div class="t1">'+esc(judul)+'</div><div class="t2">'+esc(jenis)+(r.event?' · '+esc(r.event):'')+(r.tanggal?' · '+tgl(r.tanggal):'')+'</div>'+
      '<div class="t2" style="color:var(--tx)">Alasan: '+esc(r.alasan||'-')+'</div><div class="t3">'+st+' · '+esc(r.id)+'</div></div>'+
      '<div class="amt" style="color:var(--tx3);text-decoration:line-through">'+(inn?'+':'−')+rp(nom).replace('Rp ','')+'</div></div>';
  }).join(''):'<div class="empty">'+(all.length?'Tidak ada yang cocok.':'Belum ada transaksi yang dikoreksi.')+'</div>');
}

/* ---------- form transaksi ---------- */
function formTx(p){
  if(!bisaUbah())return;
  p=p||{};
  var evId=p.event_id||(S.ev?S.ev.id:(upcoming()||UMUM).id);
  sheet('Catat transaksi',
    '<div class="seg"><button type="button" id="jm" class="m" onclick="setJenis(\'masuk\')">Pemasukan</button><button type="button" id="jk" class="k" onclick="setJenis(\'keluar\')">Pengeluaran</button></div>'+
    '<label>Event<select id="f_ev" onchange="setJenis(formTx.j)">'+events().map(function(e){return '<option value="'+e.id+'">'+esc(e.nama)+'</option>'}).join('')+'<option value="UMUM">Di luar event (masuk Ringkasan)</option></select></label>'+
    '<label>Kategori<select id="f_kat" onchange="katChange()"></select></label>'+
    '<label id="w_kelas">Kelas<select id="f_kelas" onchange="S.lastKelas=this.value;katChange()"></select></label>'+
    '<label id="w_siswa">Nama murid<select id="f_siswa" onchange="siswaChange()"></select></label>'+
    '<div id="w_bln" hidden><div class="lbl" style="margin-top:10px">Bayar untuk bulan</div><div class="blns" id="f_bln"></div></div>'+
    '<label>Nominal (Rp)<input id="f_nom" inputmode="numeric" placeholder="0" oninput="fmtNom(this)"></label>'+
    '<label>Tanggal<input id="f_tgl" type="date" value="'+today()+'"></label>'+
    '<label>Keterangan<input id="f_ket" placeholder="Contoh: Beli snack gladi"></label>'+
    '<label id="w_nota">Foto nota (opsional)<input id="f_nota" type="file" accept="image/*"></label>'+
    '<div class="err" id="f_err"></div><button class="btn pri" onclick="submitTx()">Simpan</button>');
  $('#f_ev').value=evId;
  setJenis(p.jenis||'masuk',p.kategori);
  if(p.title)$('#sheet .sh-h b').textContent=p.title;
  if(p.tanggal)$('#f_tgl').value=p.tanggal;
  if(p.keterangan&&!(p.kategori==='Iuran'&&p.siswa_id))$('#f_ket').value=p.keterangan;
  if(p.nominal&&!$('#f_nom').readOnly)$('#f_nom').value=Number(p.nominal).toLocaleString('id-ID');
  if(p.siswa_id){var ps=siswaById(p.siswa_id);if(ps&&ps.kelas&&ps.kelas!==(S.lastKelas||'')){S.lastKelas=ps.kelas;katChange()}$('#f_siswa').value=p.siswa_id;siswaChange()}
}
function setJenis(j,kat){
  formTx.j=j;
  var umum=$('#f_ev').value==='UMUM';kat=kat||$('#f_kat').value;
  $('#jm').classList.toggle('on',j==='masuk');$('#jk').classList.toggle('on',j==='keluar');
  $('#f_kat').innerHTML=KAT[j].filter(function(k){return !(umum&&k==='Iuran')}).map(function(k){return '<option'+(k===kat?' selected':'')+'>'+k+'</option>'}).join('');
  $('#w_nota').hidden=j!=='keluar';
  katChange();
}
function isIuranForm(){return formTx.j==='masuk'&&$('#f_kat').value==='Iuran'&&$('#f_ev').value!=='UMUM'}
function katChange(){
  var isI=isIuranForm();
  var kl=kelasList();
  $('#w_siswa').hidden=!isI;$('#w_kelas').hidden=!isI||!kl.length;$('#w_bln').hidden=true;$('#f_nom').readOnly=false;
  if(isI){
    var c=calc(evById($('#f_ev').value)),kel=S.lastKelas||'';
    if(kel&&kl.indexOf(kel)<0)kel='';
    $('#f_kelas').innerHTML=kelasOpts(kel,'Semua kelas');
    var rows=c.rows.filter(function(r){return !kel||r.s.kelas===kel}).sort(function(a,b){return (a.st==='lunas')-(b.st==='lunas')||String(a.s.nama_anak).localeCompare(String(b.s.nama_anak))});
    $('#f_siswa').innerHTML='<option value="">— pilih murid ('+rows.length+') —</option>'+rows.map(function(r){return '<option value="'+r.s.id+'">'+esc(r.s.nama_anak)+' · '+(c.bulanan?r.nOk+'/'+c.nPer+' bln':r.st==='sebagian'?'kurang '+rp(r.sisa):stName(c,r.st).toLowerCase())+'</option>'}).join('');
    if(c.bulanan)$('#f_nom').readOnly=true;
  }
}
function siswaChange(){
  var id=$('#f_siswa').value,c=calc(evById($('#f_ev').value));
  var r=c.rows.filter(function(x){return x.s.id==id})[0];
  if(!r){$('#w_bln').hidden=true;return}
  if(!c.bulanan){if(r.sisa>0)$('#f_nom').value=r.sisa.toLocaleString('id-ID');return}
  var first=r.mrows.filter(function(x){return !x.ok})[0];
  $('#f_bln').innerHTML=r.mrows.map(function(x){return '<button type="button" class="bm'+(x.ok?' paid':'')+(first&&x.m===first.m?' on':'')+'" data-m="'+x.m+'" data-sisa="'+Math.max(c.iuran-x.paid,0)+'" '+(x.ok?'disabled':'onclick="this.classList.toggle(\'on\');blnSum()"')+'>'+blnS(x.m)+(x.ok?' ✓':'')+'</button>'}).join('');
  $('#w_bln').hidden=false;blnSum();
}
function blnSum(){var t=0;document.querySelectorAll('#f_bln .bm.on').forEach(function(b){t+=+b.dataset.sisa});$('#f_nom').value=t?t.toLocaleString('id-ID'):''}
function fmtNom(el){var n=num(el.value);el.value=n?n.toLocaleString('id-ID'):''}
function compress(file){
  return new Promise(function(res,rej){
    var fr=new FileReader();
    fr.onload=function(){var img=new Image();img.onload=function(){var m=1280,r=Math.min(1,m/Math.max(img.width,img.height));var cv=document.createElement('canvas');cv.width=Math.round(img.width*r);cv.height=Math.round(img.height*r);cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);res(cv.toDataURL('image/jpeg',0.7))};img.onerror=function(){rej(new Error('Foto tidak bisa dibaca'))};img.src=fr.result};
    fr.onerror=function(){rej(new Error('Foto tidak bisa dibaca'))};fr.readAsDataURL(file);
  });
}
function submitTx(){
  var j=formTx.j,ev=$('#f_ev').value,kat=$('#f_kat').value,isI=isIuranForm(),sid=isI?$('#f_siswa').value:'',nom=num($('#f_nom').value);
  var c=isI?calc(evById(ev)):null,s=sid?siswaById(sid):null,ket=$('#f_ket').value.trim();
  if(isI&&!sid){$('#f_err').textContent='Pilih nama murid';return}
  var d={event_id:ev,jenis:j,kategori:kat,siswa_id:sid,nominal:nom,tanggal:$('#f_tgl').value||today(),keterangan:ket};
  if(isI&&c.bulanan){
    var bs=[].slice.call(document.querySelectorAll('#f_bln .bm.on'));
    if(!bs.length){$('#f_err').textContent='Pilih minimal satu bulan';return}
    d.items=bs.map(function(b){return {periode:b.dataset.m,nominal:+b.dataset.sisa,keterangan:ket||('Iuran '+bln(b.dataset.m)+' - '+s.nama_anak)}});
  }else{
    if(!nom){$('#f_err').textContent='Isi nominal';return}
    if(!ket&&s)d.keterangan='Iuran - '+s.nama_anak;
  }
  if(s)d.nama_anak=s.nama_anak;
  var f=j==='keluar'?$('#f_nota').files[0]:null,req=newReq();
  // tampil langsung di layar; dikirim ke Google Sheets lewat antrean (otomatis menunggu sinyal bila offline)
  S.data.transaksi=S.data.transaksi.concat(tmpTx(d,req));
  closeSheet();render();saveCache();
  toast(navigator.onLine?'Menyimpan…':'Tidak ada sinyal · disimpan di HP, dikirim otomatis nanti');
  (f?compress(f).catch(function(e){toast(errMsg(e)+' · disimpan tanpa foto');return null}):Promise.resolve(null)).then(function(img){
    if(img)d.nota=img;
    enqueue({req:req,action:'saveTransaksi',data:d,at:Date.now()});
  });
}

/* ---------- Iuran ---------- */
function vIuran(){
  if(!S.ev)return noEvent();
  var c=calc(S.ev),h='';
  if(c.iuran<=0)return '<div class="card empty">Event ini tidak memakai iuran per anak.<br>'+(bisaUbah()?'Atur nominal iuran di Master Event.<button class="btn" onclick="formEvent(\''+S.ev.id+'\')">Ubah event</button>':'')+'</div>';
  h+='<div class="card">'+(c.bulanan?'<div class="t2" style="margin-bottom:8px">Iuran bulanan '+rp(c.iuran)+' × '+c.nPer+' bulan · status s.d. '+bln(c.due[c.due.length-1])+'</div>':'')+'<div class="grid2" style="margin-top:0"><div><div class="lbl">Terkumpul</div><div style="font-weight:700;font-size:17px;color:var(--green)">'+rp(c.terkumpul)+'</div></div><div><div class="lbl">Belum masuk</div><div style="font-weight:700;font-size:17px;color:var(--red)">'+rp(c.kurang)+'</div></div></div></div>';
  var f=[['semua','Semua',c.rows.length],['belum',stName(c,'belum'),c.belum],['sebagian',stName(c,'sebagian'),c.sebagian],['lunas',stName(c,'lunas'),c.lunas]];
  h+='<div class="chips">'+f.map(function(x){return '<button class="chip'+(S.filter===x[0]?' on':'')+'" onclick="S.filter=\''+x[0]+'\';render()">'+x[1]+' ('+x[2]+')</button>'}).join('')+'</div>';
  if(kelasList().length)h+='<select class="pick" onchange="S.kelas=this.value;renderList()">'+kelasOpts(S.kelas||'','Semua kelas')+'</select>';
  h+='<input class="search" placeholder="Cari nama murid atau wali" value="'+esc(S.q)+'" oninput="S.q=this.value;renderList()">';
  h+='<div class="card" style="padding:4px 16px" id="list"></div>';
  h+='<button class="btn wa" onclick="waSheet()">Kirim pesan WA ke grup</button>';
  return h;
}
function renderList(){
  var el=$('#list');if(!el)return;
  var c=calc(S.ev),q=S.q.toLowerCase();
  var rows=c.rows.filter(function(r){return (S.filter==='semua'||r.st===S.filter)&&(!S.kelas||r.s.kelas===S.kelas)&&(!q||(r.s.nama_anak+' '+r.s.nama_wali+' '+r.s.id).toLowerCase().indexOf(q)>=0)});
  el.innerHTML=rows.length?rows.map(function(r){
    return '<div class="tx" onclick="siswaAct(\''+r.s.id+'\')"><div class="av">'+esc(initials(r.s.nama_anak))+'</div><div class="grow"><div class="t1">'+esc(r.s.nama_anak)+'</div><div class="t2">'+esc(r.s.id)+(r.s.kelas?' · '+esc(r.s.kelas):'')+(r.s.nama_wali?' · '+esc(r.s.nama_wali):'')+'</div></div><div class="r"><span class="badge b-'+stCls(c,r.st)+'">'+stLabel(c,r)+'</span><div class="t2" style="margin-top:3px">'+(c.bulanan?r.nOk+'/'+c.nPer+' bulan':(r.p?rp(r.p):'—'))+'</div></div></div>';
  }).join(''):'<div class="empty">'+(c.rows.length?'Tidak ada yang cocok.':'Master wali murid masih kosong.'+(bisaUbah()?'<button class="btn" onclick="go(\'master\')">Isi master wali murid</button>':''))+'</div>';
}
function waOpts(c){return c.bulanan?[['both','Belum bayar + Nunggak'],['nunggak','Nunggak saja'],['belum','Belum bayar saja'],['semua','Semua murid']]:[['both','Belum lunas'],['nunggak','Bayar sebagian'],['belum','Belum bayar'],['semua','Semua murid']]}
function waSheet(){
  var c=calc(S.ev);S.waP=S.waP||'both';if(S.waK==null)S.waK=S.kelas||'';
  sheet('Kirim pesan WA','<div class="lbl">Siapa yang dimasukkan ke pesan?</div><div class="chips" style="flex-wrap:wrap;margin-top:8px">'+waOpts(c).map(function(o){return '<button type="button" class="chip'+(S.waP===o[0]?' on':'')+'" data-p="'+o[0]+'" onclick="S.waP=this.dataset.p;waSheet()">'+o[1]+'</button>'}).join('')+'</div>'+
    (kelasList().length?'<label>Kelas<select onchange="S.waK=this.value;waFill()">'+kelasOpts(S.waK,'Semua kelas')+'</select></label>':'')+
    '<label>Isi pesan (boleh diedit)<textarea id="wa_txt" style="min-height:260px;font-size:14px" oninput="waLink()"></textarea></label>'+
    '<div class="t2" id="wa_n" style="margin-top:6px"></div>'+
    '<div class="row2"><button class="btn" onclick="salinTeks($(\'#wa_txt\').value)">Salin teks</button><a class="btn wa" id="wa_go" target="_blank" href="#">Kirim ke WA</a></div>');
  waFill();
}
function waFill(){var r=waText(calc(S.ev),S.waP,S.waK);$('#wa_txt').value=r.t;$('#wa_n').textContent=r.n+' murid masuk daftar';waLink()}
function waLink(){var a=$('#wa_go');if(a)a.href='https://wa.me/?text='+encodeURIComponent($('#wa_txt').value)}
function waLine(c,r){
  var k=r.s.kelas?' ('+r.s.kelas+')':'';
  if(!c.bulanan)return r.s.nama_anak+k+' — '+(r.st==='lunas'?'✅ lunas':r.st==='sebagian'?'sudah '+rp(r.p)+', kurang '+rp(r.sisa):'belum bayar');
  if(r.st==='lunas')return r.s.nama_anak+k+' — ✅ lunas s.d. '+bln(r.sd||c.due[c.due.length-1]);
  if(r.st==='belum')return r.s.nama_anak+k+' — belum bayar '+bln(r.blm[0])+(r.sd?' (lunas s.d. '+bln(r.sd)+')':'');
  return r.s.nama_anak+k+' — nunggak '+r.tung.map(blnS).join(', ')+(r.blm.length?' · '+blnS(r.blm[0])+' belum bayar':'')+(r.sd?' (lunas s.d. '+bln(r.sd)+')':'');
}
function waText(c,P,K){
  var rows=c.rows.filter(function(r){return !K||r.s.kelas===K}).sort(function(a,b){return String(a.s.kelas||'').localeCompare(String(b.s.kelas||''),'id',{numeric:true})||String(a.s.nama_anak).localeCompare(String(b.s.nama_anak))});
  var L=['*Info iuran '+S.ev.nama+'*'+(K?' · Kelas '+K:'')];
  if(S.data.settings.nama)L.push(S.data.settings.nama);
  L.push('Iuran '+rp(c.iuran)+(c.bulanan?' / bulan ('+bln(c.ms[0])+' – '+bln(c.ms[c.ms.length-1])+')':' / anak'));
  L.push('Per '+tgl(today()));L.push('');
  var n=0,list=function(title,arr){if(!arr.length)return;if(title)L.push('*'+title+'* ('+arr.length+')');arr.forEach(function(r,i){L.push((i+1)+'. '+waLine(c,r))});L.push('');n+=arr.length};
  var nung=rows.filter(function(r){return r.st==='sebagian'}),blm=rows.filter(function(r){return r.st==='belum'});
  var tBlm=c.bulanan?'Belum bayar '+bln(c.curM||c.due[c.due.length-1]):'Belum bayar',tNung=c.bulanan?'Nunggak':'Bayar sebagian';
  if(P==='semua')list('',rows);
  else if(P==='nunggak')list(tNung,nung);
  else if(P==='belum')list(tBlm,blm);
  else{list(tNung,nung);list(tBlm,blm)}
  if(!n){L.push(P==='semua'?'Belum ada data murid.':'Alhamdulillah, semua sudah membayar 🎉');L.push('')}
  L.push(P==='semua'||!n?'Terima kasih 🙏':'Mohon Bapak/Ibu dapat segera melunasi. Terima kasih 🙏');
  return {t:L.join('\n'),n:n};
}
function salinTeks(t){
  var fb=function(){var ta=document.createElement('textarea');ta.value=t;document.body.appendChild(ta);ta.select();try{document.execCommand('copy');toast('Teks disalin')}catch(e){toast('Gagal menyalin')}ta.remove()};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(function(){toast('Teks disalin')},fb);else fb();
}
function textBelum(c){
  var l=c.rows.filter(function(r){return r.st!=='lunas'});
  return '*Pengingat iuran '+S.ev.nama+'*\nIuran '+rp(c.iuran)+(c.bulanan?' per bulan (s.d. '+bln(c.due[c.due.length-1])+')':' per anak')+'\n\nYang belum '+(c.bulanan?'membayar':'lunas')+':\n'+
    l.map(function(r,i){return (i+1)+'. '+r.s.nama_anak+(c.bulanan?' ('+r.tung.length+' bln: '+r.tung.map(blnS).join(', ')+')':(r.p?' (kurang '+rp(r.sisa)+')':''))}).join('\n')+'\n\nMohon Bapak/Ibu dapat melunasi. Terima kasih.';
}
function siswaAct(id){
  var c=calc(S.ev),r=c.rows.filter(function(x){return x.s.id==id})[0];if(!r)return;
  var hist=sortTx(c.tx.filter(function(t){return t.siswa_id==id})),no=waNo(r.s.no_wa),h='',kurang=c.bulanan?r.unpaid.reduce(function(t,m){var x=r.mrows.filter(function(y){return y.m===m})[0];return t+Math.max(c.iuran-(x?x.paid:0),0)},0):r.sisa;
  h+='<div class="kv"><span>Name id</span><b>'+esc(r.s.id)+'</b></div><div class="kv"><span>Wali murid</span><b>'+esc(r.s.nama_wali||'-')+'</b></div><div class="kv"><span>Sudah bayar</span><b style="color:var(--green)">'+rp(r.p)+'</b></div>';
  if(c.bulanan){
    h+='<div class="kv"><span>Lunas s.d.</span><b>'+(r.sd?bln(r.sd):'Belum ada')+'</b></div>';
    h+='<div class="kv"><span>Nunggak</span><b style="color:'+(r.tung.length?'var(--red)':'var(--green)')+'">'+(r.tung.length?r.tung.map(blnS).join(', '):'Tidak ada')+'</b></div>';
    if(r.blm.length)h+='<div class="kv"><span>Belum bayar bulan ini</span><b style="color:var(--amber)">'+bln(r.blm[0])+'</b></div>';
    if(kurang)h+='<div class="kv"><span>Harus dibayar sekarang</span><b style="color:var(--red)">'+rp(kurang)+'</b></div>';
    h+='<div class="blns" style="margin:10px 0 4px">'+r.mrows.map(function(x){return '<span class="bm '+(x.ok?'paid':x.paid?'part':r.tung.indexOf(x.m)>=0?'late':r.blm.indexOf(x.m)>=0?'part':'')+'">'+blnS(x.m)+(x.ok?' ✓':'')+'</span>'}).join('')+'</div><div class="t2">Hijau = lunas · merah = nunggak · kuning = bulan ini / sebagian · abu = bulan berikutnya</div>';
  }else h+='<div class="kv"><span>Sisa</span><b style="color:'+(r.sisa?'var(--red)':'var(--green)')+'">'+(r.sisa?rp(r.sisa):'Lunas')+'</b></div>';
  if(hist.length)h+='<div class="lbl" style="margin-top:12px">Riwayat bayar</div>'+hist.map(function(t){return '<div class="kv"><span>'+tgl(t.tanggal)+(t.periode?' · '+bln(t.periode):'')+'</span><b>'+rp(t.nominal)+'</b></div>'}).join('');
  if(r.sisa>0&&bisaUbah())h+='<button class="btn pri" onclick="closeSheet();formTx({event_id:\''+S.ev.id+'\',jenis:\'masuk\',kategori:\'Iuran\',siswa_id:\''+id+'\'})">Catat pembayaran</button>';
  if(no&&kurang>0){
    var msg='Assalamu\'alaikum Bapak/Ibu '+(r.s.nama_wali||'')+',\nmengingatkan iuran *'+S.ev.nama+'* untuk ananda '+r.s.nama_anak+(c.bulanan?' bulan '+r.unpaid.map(bln).join(', ')+' (total '+rp(kurang)+')':' sebesar '+rp(c.iuran)+(r.p?' (sudah dibayar '+rp(r.p)+', sisa '+rp(r.sisa)+')':''))+'.\nTerima kasih.';
    h+='<a class="btn wa" target="_blank" href="https://wa.me/'+no+'?text='+encodeURIComponent(msg)+'">Kirim pengingat WA</a>';
  }
  sheet(r.s.nama_anak,h);
}

/* ---------- Laporan ---------- */
function lapEvent(e){
  var c=calc(e),L=[];
  L.push('*LAPORAN KAS — '+e.nama.toUpperCase()+'*');L.push(S.data.settings.nama||'');
  if(e.id!=='UMUM'&&rentang(e))L.push('Periode: '+rentang(e));
  L.push('Per '+tgl(today()));L.push('');
  if(c.budget){L.push('Kebutuhan budget: '+rp(c.budget));L.push('Terpakai: '+rp(c.keluar)+' ('+Math.round(c.keluar/c.budget*100)+'%)');L.push('Sisa budget: '+rp(c.budget-c.keluar));L.push('')}
  if(c.iuran>0){L.push('Iuran: '+rp(c.iuran)+(c.bulanan?' / bulan × '+c.nPer+' bulan':' / anak')+' · '+c.rows.length+' anak');L.push('')}
  L.push('*Pemasukan: '+rp(c.masuk)+'*');
  Object.keys(c.katIn).forEach(function(k){L.push('• '+k+(k==='Iuran'?' ('+Object.keys(c.paid).length+' anak)':'')+': '+rp(c.katIn[k]))});
  L.push('');L.push('*Pengeluaran: '+rp(c.keluar)+'*');
  if(S.lapRinci)sortTx(c.tx.filter(function(t){return t.jenis==='keluar'})).reverse().forEach(function(t){L.push('• '+tgl(t.tanggal)+' – '+(t.keterangan||t.kategori)+': '+rp(t.nominal))});
  else Object.keys(c.katOut).forEach(function(k){L.push('• '+k+': '+rp(c.katOut[k]))});
  L.push('');L.push('*SALDO: '+rp(c.saldo)+'*');
  if(c.iuran>0){
    L.push('');L.push('Status iuran'+(c.bulanan?' s.d. '+bln(c.due[c.due.length-1]):'')+': '+c.lunas+' '+stName(c,'lunas').toLowerCase()+', '+c.sebagian+' '+stName(c,'sebagian').toLowerCase()+', '+c.belum+' '+stName(c,'belum').toLowerCase());
    if(S.lapBelum){var b=c.rows.filter(function(r){return r.st!=='lunas'});if(b.length){L.push(c.bulanan?'Belum membayar:':'Belum lunas:');b.forEach(function(r,i){L.push((i+1)+'. '+r.s.nama_anak+(c.bulanan?' ('+stLabel(c,r).toLowerCase()+')':(r.p?' (kurang '+rp(r.sisa)+')':'')))})}}
  }
  L.push('');L.push('Bukti nota tersimpan dan bisa dilihat bila diperlukan. Terima kasih.');
  return L.join('\n');
}
function lapAll(){
  var L=[],tm=0,tk=0;
  L.push('*RINGKASAN KAS — '+(S.data.settings.nama||'').toUpperCase()+'*');L.push('Per '+tgl(today()));L.push('');
  events().forEach(function(e,i){var c=calc(e);tm+=c.masuk;tk+=c.keluar;
    L.push((i+1)+'. *'+e.nama+'*'+(rentang(e)?' ('+rentang(e)+')':''));
    if(c.budget)L.push('   Budget '+rp(c.budget));
    L.push('   Masuk '+rp(c.masuk)+' · Keluar '+rp(c.keluar));L.push('   Saldo '+rp(c.saldo))});
  var u=calc(UMUM);tm+=u.masuk;tk+=u.keluar;
  if(u.tx.length){L.push('');L.push('*Kas di luar event*');L.push('   Masuk '+rp(u.masuk)+' · Keluar '+rp(u.keluar));L.push('   Saldo '+rp(u.saldo))}
  L.push('');L.push('*TOTAL SALDO KAS: '+rp(tm-tk)+'*');L.push('');L.push('Terima kasih.');
  return L.join('\n');
}
function laporan(){var id=S.lapEv||(S.ev?S.ev.id:'ALL');return id==='ALL'?lapAll():lapEvent(evById(id)||UMUM)}
var BLN_PANJANG=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
/** "November 2026", "Desember 2026 (s.d. 1 Des)", atau "3 Nov 2026 – 20 Des 2026" */
function perLabel(a,b){
  var y=+a.slice(0,4),m=+a.slice(5,7),akhir=new Date(y,m,0).getDate();
  if(a.slice(8)==='01'&&a.slice(0,7)===b.slice(0,7)){var nm=BLN_PANJANG[m-1]+' '+y;return +b.slice(8)===akhir?nm:nm+' (s.d. '+(+b.slice(8))+' '+BL[m-1]+')'}
  return tgl(a)+' – '+tgl(b);
}
/** periode laporan PDF dari pilihan: bulan ini / bulan lalu / pilih bulan / pilih tanggal (tidak melewati hari ini) */
function lapPeriode(){
  var t=today(),d=new Date(),P=S.lp,a,b;
  var akhirBln=function(k){var y=+k.slice(0,4),m=+k.slice(5,7);return k+'-'+String(new Date(y,m,0).getDate()).padStart(2,'0')};
  if(P.per==='lalu'){var x=new Date(d.getFullYear(),d.getMonth()-1,1);a=x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-01';b=akhirBln(a.slice(0,7))}
  else if(P.per==='bulan'){var k=P.bln||ym(t);a=k+'-01';b=akhirBln(k)}
  else if(P.per==='rentang'){a=P.dari||ym(t)+'-01';b=P.sampai||t}
  else{a=ym(t)+'-01';b=t}
  if(b>t)b=t;if(a>b)a=b;
  return {dari:a,sampai:b};
}
function vLap(){
  var id=S.lapEv||(S.ev?S.ev.id:'ALL'),t=laporan(),p=lapPeriode(),per=S.lp.per;
  var opt='<option value="ALL"'+(id==='ALL'?' selected':'')+'>Ringkasan semua event</option>'+events().map(function(e){return '<option value="'+e.id+'"'+(id==e.id?' selected':'')+'>'+esc(e.nama)+'</option>'}).join('')+'<option value="UMUM"'+(id==='UMUM'?' selected':'')+'>Kas di luar event</option>';
  var h='<select class="pick" onchange="S.lapEv=this.value;render()">'+opt+'</select>';
  /* laporan PDF */
  h+='<div class="card"><div class="h2"><b>Laporan PDF</b><span class="t2">untuk dibagikan ke grup WA</span></div>'+
     '<div class="lbl">Periode</div><div class="chips" style="flex-wrap:wrap;margin:6px 0 0">'+[['ini','Bulan ini'],['lalu','Bulan lalu'],['bulan','Pilih bulan'],['rentang','Pilih tanggal']].map(function(x){return '<button class="chip'+(per===x[0]?' on':'')+'" onclick="S.lp.per=\''+x[0]+'\';render()">'+x[1]+'</button>'}).join('')+'</div>'+
     (per==='bulan'?'<label>Bulan<input type="month" value="'+(S.lp.bln||ym(today()))+'" max="'+ym(today())+'" onchange="S.lp.bln=this.value;render()"></label>':'')+
     (per==='rentang'?'<div class="row2"><label>Dari tanggal<input type="date" value="'+p.dari+'" max="'+today()+'" onchange="S.lp.dari=this.value;render()"></label><label>Sampai tanggal<input type="date" value="'+p.sampai+'" max="'+today()+'" onchange="S.lp.sampai=this.value;render()"></label></div>':'')+
     '<div class="note">Periode: <b>'+perLabel(p.dari,p.sampai)+'</b><br><span class="t2">'+tgl(p.dari)+' s.d. '+tgl(p.sampai)+'</span></div>'+
     (id!=='UMUM'?'<label class="chk"><input type="checkbox" '+(S.lp.belum?'checked':'')+' onchange="S.lp.belum=this.checked">Sertakan nama anak yang belum lunas</label>'+
       '<label class="chk"><input type="checkbox" '+(S.lp.rekap?'checked':'')+' onchange="S.lp.rekap=this.checked">Lampiran rekap iuran per anak per bulan</label>':'')+
     '<button class="btn wa" onclick="pdfBuat()">Buat PDF &amp; bagikan</button></div>';
  /* laporan teks (lama) */
  h+='<div class="card"><div class="h2"><b>Laporan teks</b><span class="t2">langsung ditempel di chat</span></div>';
  if(id!=='ALL')h+='<label class="chk"><input type="checkbox" '+(S.lapRinci?'checked':'')+' onchange="S.lapRinci=this.checked;render()">Rincian pengeluaran per item</label>'+(id!=='UMUM'?'<label class="chk"><input type="checkbox" '+(S.lapBelum?'checked':'')+' onchange="S.lapBelum=this.checked;render()">Sertakan daftar yang belum bayar</label>':'');
  h+='<pre class="rep">'+esc(t)+'</pre><div class="row2"><button class="btn" onclick="salin()">Salin teks</button><a class="btn wa" target="_blank" href="https://wa.me/?text='+encodeURIComponent(t)+'">Kirim ke WA</a></div></div>';
  return h;
}
/* ---------- laporan PDF: library dimuat saat pertama dipakai (tersimpan di HP untuk offline) ---------- */
var pdfP=null;
function muatScript(src){return new Promise(function(res,rej){var s=document.createElement('script');s.src=src;s.onload=function(){res()};s.onerror=function(){rej(new Error('gagal memuat '+src))};document.head.appendChild(s)})}
function pdfSiapkan(){
  if(!pdfP)pdfP=['lib/jspdf.umd.min.js','lib/jspdf.plugin.autotable.min.js','pdf.js'].reduce(function(p,src){return p.then(function(){return muatScript(src)})},Promise.resolve()).catch(function(e){pdfP=null;throw e});
  return pdfP;
}
function pdfBuat(){
  var id=S.lapEv||(S.ev?S.ev.id:'ALL'),p=lapPeriode();
  loading(true);
  pdfSiapkan().then(function(){return PDFX.buat({ev:id,dari:p.dari,sampai:p.sampai,belum:id!=='UMUM'&&!!S.lp.belum,rekap:id!=='UMUM'&&!!S.lp.rekap})})
  .then(function(r){
    r.file=new File([r.blob],r.nama,{type:'application/pdf'});S.pdf=r;
    var bisa=!!(navigator.canShare&&navigator.canShare({files:[r.file]}));
    // tombol bagikan dipisah supaya ketukan baru (HP mewajibkan "share" dipicu langsung oleh ketukan)
    sheet('PDF siap','<div class="tx"><div class="ic out" style="font-size:11px">PDF</div><div class="grow"><div class="t1">'+esc(r.nama)+'</div><div class="t2">'+r.halaman+' halaman · '+Math.max(1,Math.round(r.blob.size/1024))+' KB</div></div></div>'+
      (bisa?'<button class="btn wa" onclick="pdfBagikan()">Bagikan ke WA</button><div class="t2" style="margin:8px 2px 0">Pilih <b>WhatsApp</b>, lalu pilih grup atau orangnya.</div>'
        :'<div class="note">Browser ini belum bisa membagikan file langsung. Unduh PDF-nya, lalu di WA ketuk lampiran (📎) → <b>Dokumen</b> → pilih file ini.</div>')+
      '<button class="btn" onclick="pdfUnduh()">Lihat / unduh PDF</button>');
  }).catch(function(e){toast('Gagal membuat PDF: '+errMsg(e))}).finally(function(){loading(false)});
}
function pdfBagikan(){
  var r=S.pdf;if(!r)return;
  navigator.share({files:[r.file],title:r.judul,text:r.teks}).catch(function(e){if(e&&e.name==='AbortError')return;toast('Tidak bisa membagikan: '+errMsg(e)+'. Coba "Lihat / unduh PDF".')});
}
function pdfUnduh(){
  var r=S.pdf;if(!r)return;
  var u=URL.createObjectURL(r.blob),a=document.createElement('a');a.href=u;a.download=r.nama;document.body.appendChild(a);a.click();a.remove();
  setTimeout(function(){URL.revokeObjectURL(u)},60000);
}
function salin(){
  var t=laporan();
  var fb=function(){var ta=document.createElement('textarea');ta.value=t;document.body.appendChild(ta);ta.select();try{document.execCommand('copy');toast('Teks disalin')}catch(e){toast('Gagal menyalin')}ta.remove()};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(function(){toast('Teks disalin')},fb);else fb();
}

/* ---------- Master ---------- */
function vMaster(){
  var evs=events(),sw=siswaAktif(),h='';
  h+='<div class="card"><div class="h2"><b>Master Event</b><button class="link" onclick="formEvent()">+ Event baru</button></div>'+
     (evs.length?evs.map(function(e){return '<div class="evitem" onclick="formEvent(\''+e.id+'\')"><div class="grow"><div class="t1">'+esc(e.nama)+' <span class="t2">'+esc(e.id)+'</span></div><div class="t2">'+[rentang(e)||'Tanggal belum diisi','Budget '+rp(e.budget),e.iuran?'Iuran '+rp(e.iuran)+(e.kategori==='Bulanan'?'/bulan':' sekali bayar'):'Tanpa iuran'].join(' · ')+'</div></div><span class="link">Ubah</span></div>'}).join(''):'<div class="empty">Belum ada event.</div>')+'</div>';
  h+='<div class="card"><div class="h2"><b>Master Wali Murid</b><span class="t2">'+sw.length+' murid</span></div>'+
     '<input class="search" placeholder="Cari nama wali, murid, atau Name id" value="'+esc(S.mq)+'" oninput="S.mq=this.value;renderWali()"><div id="wali"></div>'+
     '<div class="row2"><button class="btn" onclick="formSiswa()">+ Tambah</button><button class="btn" onclick="formBulk()">Tempel daftar</button></div></div>';
  h+='<div class="card"><div class="h2"><b>Pengaturan</b></div>'+
     '<div class="lbl">Tema tampilan (berlaku di HP ini)</div><div class="temas">'+temaPicker()+'</div>'+
     '<label>Nama kelas / sekolah<input id="s_nama" value="'+esc(S.data.settings.nama||'')+'"></label><button class="btn" onclick="saveNama()">Simpan nama</button>'+
     (S.data.settings.masterUrl?'<a class="btn" target="_blank" href="'+esc(S.data.settings.masterUrl)+'">Buka file Master (Sheets)</a>':'')+
     (S.data.settings.trxUrl?'<a class="btn" target="_blank" href="'+esc(S.data.settings.trxUrl)+'">Buka file Transaksi (Sheets)</a>':'')+
     '<button class="btn" onclick="riwayatKoreksi()">Riwayat koreksi</button>'+
     '<button class="btn" onclick="call(\'load\').then(function(){toast(\'Data diperbarui\')})">Muat ulang data</button></div>';
  return h;
}
/* ---------- akun (tombol bulat di kanan atas, untuk semua pengguna) ---------- */
function akunSheet(){
  sheet('Akun',
    '<div class="kv"><span>Masuk sebagai</span><b>'+esc(S.user?S.user.nama:'-')+'</b></div>'+
    '<div class="kv"><span>Hak akses</span><b>'+peranLabel(S.user)+'</b></div>'+
    '<div class="kv"><span>Data terakhir diambil</span><b>'+jam(S.dataAt)+'</b></div>'+
    '<div class="kv"><span>Versi aplikasi</span><b>'+APP_VERSI+(MOCK?' · mode contoh':'')+'</b></div>'+
    '<div class="lbl" style="margin-top:12px">Tema tampilan (berlaku di HP ini)</div><div class="temas">'+temaPicker()+'</div>'+
    installBtn()+
    '<button class="btn" onclick="closeSheet();introPutar()">✨ Lihat yang baru di versi '+INTRO_VERSI+'</button>'+
    '<button class="btn" onclick="closeSheet();refresh()">Muat ulang data</button>'+
    '<button class="btn" onclick="formPin()">Ganti PIN saya</button><button class="btn danger" onclick="logout()">Keluar</button>');
}
/* ---------- pasang ke layar utama ---------- */
var INSTALL=null;
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();INSTALL=e;if(S.tab==='master')render()});
window.addEventListener('appinstalled',function(){INSTALL=null;toast('Aplikasi terpasang di layar utama')});
function isStandalone(){return (window.matchMedia&&matchMedia('(display-mode: standalone)').matches)||navigator.standalone===true}
function installBtn(){
  if(isStandalone())return '';
  if(INSTALL)return '<button class="btn pri" onclick="pasangApp()">Pasang aplikasi di layar utama</button>';
  if(/iphone|ipad|ipod/i.test(navigator.userAgent))return '<div class="note">Pasang di iPhone: buka di <b>Safari</b> → ketuk tombol <b>Bagikan</b> (kotak panah ke atas) → <b>Tambah ke Layar Utama</b>.</div>';
  return '<div class="note">Pasang di HP Android: buka di <b>Chrome</b> → menu <b>⋮</b> → <b>Tambahkan ke layar utama</b> → pilih <b>Instal</b> (bukan <i>Buat pintasan</i>).</div>';
}
function pasangApp(){if(!INSTALL)return;INSTALL.prompt();INSTALL.userChoice.then(function(){INSTALL=null;render()},function(){INSTALL=null})}
function renderWali(){
  var el=$('#wali');if(!el)return;
  var q=S.mq.toLowerCase(),all=siswaAktif(),l=all.filter(function(s){return !q||(s.id+' '+(s.kelas||'')+' '+s.nama_wali+' '+s.nama_anak).toLowerCase().indexOf(q)>=0});
  var shown=q?l:l.slice(0,8);
  el.innerHTML=shown.length?shown.map(function(s){return '<div class="tx" onclick="formSiswa(\''+s.id+'\')"><div class="av">'+esc(initials(s.nama_anak))+'</div><div class="grow"><div class="t1">'+esc(s.nama_anak)+'</div><div class="t2">'+esc(s.id)+(s.kelas?' · '+esc(s.kelas):'')+' · Wali: '+esc(s.nama_wali||'-')+'</div></div><span class="link">Ubah</span></div>'}).join('')+(!q&&l.length>8?'<div class="t2" style="padding:8px 0">+'+(l.length-8)+' lainnya — gunakan pencarian.</div>':'')
    :'<div class="empty">'+(all.length?'Tidak ada yang cocok.':'Belum ada data.')+'</div>';
}
function formSiswa(id){
  var s=id?siswaById(id):{};
  sheet(id?'Ubah data murid':'Tambah murid',(id?'<div class="kv"><span>Name id</span><b>'+esc(s.id)+'</b></div>':'<div class="t2">Name id dibuat otomatis.</div>')+
    '<label>Nama wali murid<input id="f_nw" value="'+esc(s.nama_wali||'')+'"></label>'+
    '<label>Nama murid<input id="f_na" value="'+esc(s.nama_anak||'')+'"></label>'+
    '<label>Kelas<input id="f_kl" list="kl_list" placeholder="B1" value="'+esc(s.kelas||'')+'"><datalist id="kl_list">'+kelasList().map(function(k){return '<option value="'+esc(k)+'">'}).join('')+'</datalist></label>'+
    '<label>No. WhatsApp wali (opsional, untuk pengingat)<input id="f_wa" inputmode="tel" placeholder="08123456789" value="'+esc(s.no_wa||'')+'"></label>'+
    '<div class="err" id="f_err"></div><button class="btn pri" onclick="saveSiswa(\''+(id||'')+'\')">Simpan</button>'+
    (id?'<button class="btn danger" onclick="nonaktif(\''+id+'\',this)">Nonaktifkan (murid sudah keluar)</button>':''));
}
function saveSiswa(id){
  var d=Object.assign({},id?siswaById(id):{},{nama_wali:$('#f_nw').value.trim(),nama_anak:$('#f_na').value.trim(),kelas:$('#f_kl').value.trim(),no_wa:$('#f_wa').value.trim()});
  if(!d.nama_anak){$('#f_err').textContent='Nama murid wajib diisi';return}
  call('saveSiswa',d).then(function(){closeSheet();toast('Tersimpan')});
}
function nonaktif(id,b){
  if(!b.dataset.ok){b.dataset.ok=1;b.textContent='Ketuk lagi untuk yakin';return}
  closeSheet();call('saveSiswa',Object.assign({},siswaById(id),{aktif:false})).then(function(){toast('Dinonaktifkan')});
}
function formBulk(){
  sheet('Tempel daftar murid','<div class="t2">Satu baris untuk satu murid, pisahkan dengan koma:<br><b>Nama wali, Nama murid, Kelas, No WA (opsional)</b></div>'+
    '<label><textarea id="f_bulk" placeholder="Hendra Pratama, Muhammad Rizky Pratama, B1&#10;Siti Nurhaliza, Putri Aulia Rahma, B2, 081234567890"></textarea></label>'+
    '<div class="err" id="f_err"></div><button class="btn pri" onclick="saveBulk()">Simpan semua</button>');
}
function saveBulk(){
  var list=$('#f_bulk').value.split('\n').map(function(l){var p=l.split(/\t|,|;/).map(function(x){return x.trim()});return {nama_wali:p[0]||'',nama_anak:p[1]||'',kelas:p[2]||'',no_wa:p[3]||''}}).filter(function(x){return x.nama_anak});
  if(!list.length){$('#f_err').textContent='Format: Nama wali, Nama murid (nama murid wajib ada)';return}
  call('saveSiswaBulk',list).then(function(){closeSheet();toast(list.length+' murid ditambahkan')});
}
function formEvent(id){
  var e=id?evById(id):{kategori:'Sekali Bayar'};
  sheet(id?'Ubah event':'Event baru',(id?'<div class="kv"><span>Evt id</span><b>'+esc(e.id)+'</b></div>':'<div class="t2">Evt id dibuat otomatis.</div>')+
    '<label>Nama event / program<input id="e_nama" placeholder="Pentas Seni" value="'+esc(e.nama||'')+'"></label>'+
    '<div class="row2"><label>Tanggal mulai<input id="e_mulai" type="date" value="'+esc(e.mulai||'')+'" onchange="hintIuran()"></label><label>Tanggal selesai<input id="e_sel" type="date" value="'+esc(e.selesai||'')+'" onchange="hintIuran()"></label></div>'+
    '<label>Kebutuhan budget (Rp)<input id="e_bud" inputmode="numeric" placeholder="0" oninput="fmtNom(this);hintIuran()" value="'+(e.budget?Number(e.budget).toLocaleString('id-ID'):'')+'"></label>'+
    '<label>Kategori iuran<select id="e_kat" onchange="hintIuran()"><option'+(e.kategori!=='Bulanan'?' selected':'')+'>Sekali Bayar</option><option'+(e.kategori==='Bulanan'?' selected':'')+'>Bulanan</option></select></label>'+
    '<label>Iuran per anak (Rp)<input id="e_iuran" inputmode="numeric" placeholder="0 jika tanpa iuran" oninput="fmtNom(this);hintIuran()" value="'+(e.iuran?Number(e.iuran).toLocaleString('id-ID'):'')+'"></label>'+
    '<div class="t2" id="e_hint" style="margin-top:6px"></div>'+
    '<label>Catatan<input id="e_cat" value="'+esc(e.catatan||'')+'"></label>'+
    '<div class="err" id="f_err"></div><button class="btn pri" onclick="saveEvent(\''+(id||'')+'\')">Simpan</button>');
  hintIuran();
}
function hintIuran(){
  var el=$('#e_hint');if(!el)return;
  var n=siswaAktif().length,b=num($('#e_bud').value),i=num($('#e_iuran').value),kat=$('#e_kat').value;
  var nb=kat==='Bulanan'?months({kategori:'Bulanan',mulai:$('#e_mulai').value,selesai:$('#e_sel').value}).length:1;
  var t=[];
  if(n&&b)t.push('Saran: '+rp(Math.ceil(b/n/nb/1000)*1000)+(kat==='Bulanan'?' per bulan':' per anak')+' untuk menutup budget ('+n+' murid'+(kat==='Bulanan'?' × '+nb+' bulan':'')+').');
  if(n&&i)t.push('Total iuran: '+rp(i*n*nb)+(b?(i*n*nb>=b?' (cukup)':' (kurang '+rp(b-i*n*nb)+')'):'')+'.');
  el.textContent=t.join(' ');
}
function saveEvent(id){
  var d=Object.assign({},id?evById(id):{},{nama:$('#e_nama').value.trim(),mulai:$('#e_mulai').value,selesai:$('#e_sel').value,budget:num($('#e_bud').value),kategori:$('#e_kat').value,iuran:num($('#e_iuran').value),catatan:$('#e_cat').value.trim()});
  if(!d.nama){$('#f_err').textContent='Nama event wajib diisi';return}
  if(d.mulai&&d.selesai&&d.selesai<d.mulai){$('#f_err').textContent='Tanggal selesai tidak boleh sebelum tanggal mulai';return}
  var before=S.data.event.map(function(x){return x.id});
  call('saveEvent',d).then(function(){
    if(!id){var n=S.data.event.filter(function(x){return before.indexOf(x.id)<0})[0];if(n){S.ev=n;store.set('kas_ev',n.id);render()}}
    closeSheet();toast('Event tersimpan');
  });
}
function saveNama(){var n=$('#s_nama').value.trim();if(!n)return;call('saveSetting',{nama:n}).then(function(){toast('Nama tersimpan')})}

/* ---------- pilih event & sheet ---------- */
function setEv(id,tab){S.ev=evById(id);store.set('kas_ev',id);closeSheet();if(tab)go(tab);else render()}
function sheetEvent(){
  var list=events().concat(S.tab==='iuran'?[]:[UMUM]);
  sheet('Pilih event',list.map(function(e){var on=S.ev&&S.ev.id==e.id;return '<div class="evitem" onclick="setEv(\''+e.id+'\')"><div class="dot'+(on?' on':'')+'"></div><div class="grow"><div class="t1">'+esc(e.nama)+'</div><div class="t2">'+(rentang(e)?rentang(e)+' · ':'')+'Saldo '+rp(calc(e).saldo)+'</div></div></div>'}).join(''));
}
function sheet(title,html){$('#sheet').innerHTML='<div class="sh-h"><b>'+esc(title)+'</b><button class="x" onclick="closeSheet()" aria-label="Tutup">&times;</button></div>'+html;$('#ov').hidden=false}
function closeSheet(){$('#ov').hidden=true;$('#sheet').innerHTML=''}

/* ================= service worker (aplikasi bisa dibuka tanpa sinyal + pembaruan) ================= */
var SWREG=null;
function daftarSW(){
  if(!('serviceWorker' in navigator)||location.protocol==='file:')return;
  navigator.serviceWorker.register('sw.js').then(function(reg){
    SWREG=reg;
    var tunjuk=function(){if(navigator.serviceWorker.controller)$('#upd').hidden=false};
    if(reg.waiting)tunjuk();
    reg.addEventListener('updatefound',function(){var w=reg.installing;if(w)w.addEventListener('statechange',function(){if(w.state==='installed')tunjuk()})});
    setInterval(function(){reg.update().catch(function(){})},30*60*1000);
  }).catch(function(){});
  var sudah=false;
  navigator.serviceWorker.addEventListener('controllerchange',function(){if(S.swReload&&!sudah){sudah=true;location.reload()}});
}
function pasangUpdate(){
  if(Q.busy){toast('Tunggu sebentar, masih menyimpan…');return}
  S.swReload=true;
  if(SWREG&&SWREG.waiting)SWREG.waiting.postMessage('skipWaiting');else location.reload();
}

/* ================= mulai ================= */
window.addEventListener('online',function(){Q.net=false;syncBadge();renderHdr();flush();if(Date.now()-S.dataAt>60000)refresh(true)});
window.addEventListener('offline',function(){syncBadge();renderHdr()});
document.addEventListener('visibilitychange',function(){if(document.visibilityState!=='visible'||!S.token)return;flush();if(Date.now()-S.dataAt>120000)refresh(true)});
setInterval(function(){if(S.token&&qPending()&&navigator.onLine&&!Q.busy)flush()},20000);
function start(){
  daftarSW();
  Promise.all([kv.get('queue'),kv.get('data')]).then(function(a){
    Q.list=Array.isArray(a[0])?a[0]:[];
    S.token=store.get('kas_tok')||'';
    try{S.user=JSON.parse(store.get('kas_user')||'null')}catch(e){S.user=null}
    var c=a[1];
    if(c&&c.data){
      // data terakhir yang tersimpan di HP: langsung tampil, lalu diperbarui dari server
      var reqs=Q.list.map(function(x){return x.req}),fails=Q.list.filter(function(x){return x.fail}).map(function(x){return x.req});
      c.data.transaksi=(c.data.transaksi||[]).filter(function(t){return !t._req||reqs.indexOf(t._req)>=0});
      c.data.transaksi.forEach(function(t){if(t._req)t._fail=fails.indexOf(t._req)>=0});
      S.data=c.data;S.dataAt=c.at||0;pickEvent();
    }
    if(!S.token||!S.user)return showLogin();
    showApp();
    if(!c)loading(true);
    refresh(!!c).then(function(){loading(false);flush();rkSync()});
  });
}
start();
