/* التقييم الشهري — ورديات الدهان */
(function(){
'use strict';
var API='https://script.google.com/macros/s/AKfycbzxTEUAHiMn5uJcB515LLJSBwbBjWjAeOzN5wdgoh99Cb9-SAxHSLTruzBRgwTqbhmA/exec';
var HASH='f2ebc9f24cc90560dcc524c2be0e52f8ee634248e3571dcf591e8bbd5a63144b';
var SECS=['Paint','F2','Plastic'];
var SAR={Paint:'الدهان',F2:'F2',Plastic:'البلاستيك',All:'الكل'};
var MN=['January','February','March','April','May','June','July','August','September','October','November','December'];
var P=[], PM={};
var now=new Date();
var Y=now.getFullYear(), M=now.getMonth();
var sec='All', view='cards', q='', stn='';
var reasons=[], entries=[], refs={}, store={reasons:[], months:{}};
var canWrite=false, loaded=false, rdir=-1, curP=null, draft=[];
var PW='', opened=false, busy=false;

function $(id){return document.getElementById(id)}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function arD(v){return String(v).replace(/[0-9]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'[d]})}
function pad(n){return String(n).padStart(2,'0')}
function mkey(){return Y+'-'+pad(M+1)}
function isoDate(s){
  s=String(s||'').trim();
  var m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s); if(m) return s;
  m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if(m) return m[3]+'-'+pad(+m[2])+'-'+pad(+m[1]);
  return s;
}
function fmtD(s){s=isoDate(s); var p=s.split('-'); return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:s}
function fmtP(v){var r=Math.round(v*100)/100; return (r>0?'+':r<0?'−':'')+Math.abs(r)+'%'}
function hireDate(p){var a=(p.h||'').split('/'); return a.length===3?new Date(+a[2],+a[1]-1,+a[0]):null}
function isNew(p){var h=hireDate(p); if(!h) return false; var t=new Date(h); t.setMonth(t.getMonth()+3); return t>now}
function totals(pid){var pc=0,pp=0,nc=0,np=0; for(var i=0;i<entries.length;i++){var e=entries[i]; if(e.pid!==pid) continue; if(e.type==='+'){pc++; pp+=+e.pct||0} else {nc++; np+=+e.pct||0}} return {pc:pc,pp:pp,nc:nc,np:np,net:pp-np}}
function status(t,w){var s=$('ev-st'); if(!s) return; s.textContent=t; s.className='ev-st'+(w?' w':'')}
function monthBag(){var k=mkey(); store.months=store.months||{}; if(!store.months[k]) store.months[k]={entries:[], ref:{}}; return store.months[k]}
function applyMonth(){
  var bag=monthBag();
  entries=(bag.entries||[]).map(function(e){return Object.assign({}, e, {date:isoDate(e.date)})});
  refs={};
  var rf=bag.ref||bag.incentive_ref||{};
  if(Array.isArray(rf)) rf.forEach(function(v){if(v&&v.pid) refs[v.pid]=v});
  else Object.keys(rf).forEach(function(id){var v=rf[id]||{}; refs[v.pid||id]=v});
}

async function sha256(text){
  var d=await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(d)).map(function(x){return x.toString(16).padStart(2,'0')}).join('');
}
async function api(body){
  var r=await fetch(API,{method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body:JSON.stringify(body)});
  var t=await r.text();
  var j; try{j=JSON.parse(t)}catch(e){throw new Error('bad')}
  return j;
}
function serverReady(j){return j && j.k==='eval'}

function drawSecF(){
  var f=$('ev-sf'); if(!f) return; f.innerHTML='';
  ['All'].concat(SECS).forEach(function(s){
    var b=document.createElement('button'); b.type='button'; b.className='ev-btn'+(s===sec?' sel':'');
    var n=s==='All'?P.length:P.filter(function(p){return p.s===s}).length;
    b.textContent=SAR[s]+' ('+arD(n)+')';
    b.onclick=function(){sec=s; stn=''; drawSecF(); render()};
    f.appendChild(b);
  });
  drawStF();
}
function drawStF(){
  var f=$('ev-stf'); if(!f) return; f.innerHTML='';
  if(sec==='All'){f.hidden=true; return}
  f.hidden=false;
  var A=P.filter(function(p){return p.s===sec});
  var G=[]; A.forEach(function(p){if(G.indexOf(p.ga)<0) G.push(p.ga)});
  [''].concat(G).forEach(function(g){
    var b=document.createElement('button'); b.type='button'; b.className='ev-btn'+(g===stn?' sel':'');
    var n=g?A.filter(function(p){return p.ga===g}).length:A.length;
    b.textContent=(g||'كل المحطات')+' ('+arD(n)+')';
    b.onclick=function(){stn=g; drawStF(); render()};
    f.appendChild(b);
  });
}
function visible(){
  var qq=q.trim().toLowerCase();
  return P.filter(function(p){
    return (sec==='All'||p.s===sec) && (!stn||p.ga===stn) && (!qq||p.n.toLowerCase().indexOf(qq)>=0||String(p.i).indexOf(qq)>=0||String(p.st).toLowerCase().indexOf(qq)>=0);
  });
}
function scoreHTML(t){if(!t.pc&&!t.nc) return ''; return (t.pc?'<i class="ps">+'+t.pc+'</i>':'')+(t.nc?'<i class="ng">−'+t.nc+'</i>':'')+'<i class="nt '+(t.net>0?'pos':t.net<0?'neg':'')+'">'+fmtP(t.net)+'</i>'}
function refHTML(rf){if(!rf) return ''; return '<div class="ev-rf" title="Recorded incentive (reference)">Incentive '+esc(rf.pct)+(String(rf.pct).indexOf('%')>=0?'':'%')+(rf.comment?' · '+esc(rf.comment):'')+'</div>'}

function render(){
  if(!$('ev-ml')) return;
  $('ev-ml').textContent=MN[M]+' '+Y;
  var L=visible(), m=$('ev-mm');
  if(view==='sum'){renderSum(L); return}
  if(view==='rank'){renderRank(L); return}
  if(view==='inc'){renderInc(L); return}
  var h='<div class="ev-lg"><span><i></i>Service under 3 months</span><span>Tap a person to add points</span></div>';
  if(!L.length) h+='<p class="ev-empty">No match.</p>';
  SECS.forEach(function(s){
    var A=L.filter(function(p){return p.s===s}); if(!A.length) return;
    h+='<section class="ev-sec"><h3 dir="rtl">'+esc(SAR[s])+' <span class="ev-tag">'+arD(A.length)+'</span></h3>';
    var sts=[]; A.forEach(function(p){if(sts.indexOf(p.ga)<0) sts.push(p.ga)});
    sts.forEach(function(st){
      var B=A.filter(function(p){return p.ga===st});
      h+='<div class="ev-stn" dir="rtl">'+esc(st)+' <span dir="ltr">'+esc(B[0].ge)+'</span><span>'+arD(B.length)+'</span></div><div class="ev-grid">';
      B.forEach(function(p){
        var t=totals(p.i), rf=refs[p.i];
        h+='<button type="button" class="ev-pc'+(isNew(p)?' nw':'')+(p.g==='Team Leader'?' tlb':p.g==='Supervisor'?' spv':'')+'" data-pid="'+esc(p.i)+'" title="'+esc(p.n)+'"><img src="f/'+esc(p.i)+'.jpg" alt="" loading="lazy"><div class="t"><div class="ev-nm">'+esc(p.sn)+'</div><div class="ev-em">'+esc(arD(p.i))+'</div>'+(p.g!=='Technician'?'<div class="ev-mt" style="direction:ltr;text-align:right"><span class="ev-tag">'+esc(p.g)+'</span></div>':'')+'<div class="ev-sc">'+scoreHTML(t)+'</div>'+refHTML(rf)+'</div></button>';
      });
      h+='</div>';
    });
    h+='</section>';
  });
  m.innerHTML=h;
}
function renderRank(L){
  var R=L.map(function(p){return {p:p,t:totals(p.i)}}).filter(function(x){return x.t.pc||x.t.nc}).sort(function(a,b){return rdir*(a.t.net-b.t.net)||(+a.p.i)-(+b.p.i)});
  var h='<div class="ev-lg"><span>'+MN[M]+' '+Y+' · '+R.length+' people with points</span><button type="button" class="ev-btn" id="ev-rdir">'+(rdir<0?'Highest first ▼':'Lowest first ▲')+'</button></div>';
  if(!R.length) h+='<p class="ev-empty">No one has points this month.</p>';
  else{
    h+='<div class="ev-tw"><table><thead><tr><th>Rank</th><th>Photo</th><th>Name</th><th>Code</th><th>Section</th><th>Station</th><th>+ %</th><th>− %</th><th>Net %</th></tr></thead><tbody>';
    R.forEach(function(x,k){var p=x.p,t=x.t; h+='<tr class="'+(isNew(p)?'nw':'')+'" data-pid="'+esc(p.i)+'" style="cursor:pointer"><td>'+(k+1)+'</td><td><img src="f/'+esc(p.i)+'.jpg" alt="" loading="lazy" style="width:56px;height:56px;border-radius:50%;object-fit:cover;display:block"></td><td class="n" style="font-weight:700;font-size:15px">'+esc(p.sn)+'</td><td>'+esc(p.i)+'</td><td>'+esc(p.s)+'</td><td>'+esc(p.st)+'</td><td class="r pos">'+(t.pc?fmtP(t.pp):'')+'</td><td class="r neg">'+(t.nc?fmtP(-t.np):'')+'</td><td class="r '+(t.net>0?'pos':t.net<0?'neg':'')+'"><b>'+(Math.round(t.net*100)?fmtP(t.net):'0%')+'</b></td></tr>'});
    h+='</tbody></table></div>';
  }
  $('ev-mm').innerHTML=h;
  var b=$('ev-rdir'); if(b) b.onclick=function(){rdir=-rdir; render()};
}
function renderInc(L){
  var R=L.filter(function(p){return refs[p.i]}); var n=Object.keys(refs).length;
  var h='<div class="ev-lg"><span><i></i>Service under 3 months</span><span>'+MN[M]+' '+Y+' · Incentive records (reference) · '+R.length+(R.length!==n?' of '+n:'')+' people</span></div>';
  if(!R.length){h+='<p class="ev-empty">No incentive records for '+MN[M]+' '+Y+'.</p>'; $('ev-mm').innerHTML=h; return}
  h+='<div class="ev-tw"><table><thead><tr><th>#</th><th>Code</th><th>Name</th><th>Section</th><th>Station</th><th>Hire date</th><th>Incentive %</th><th>Comment</th><th>Form</th></tr></thead><tbody>';
  R.forEach(function(p,k){var rf=refs[p.i]; h+='<tr class="'+(isNew(p)?'nw':'')+'" data-pid="'+esc(p.i)+'" style="cursor:pointer"><td>'+(k+1)+'</td><td>'+esc(p.i)+'</td><td class="n">'+esc(p.sn)+'</td><td>'+esc(p.s)+'</td><td>'+esc(p.st)+'</td><td>'+esc(p.h)+'</td><td class="r"><b>'+esc(rf.pct)+(isNaN(+String(rf.pct).replace('%',''))?'':'%')+'</b></td><td>'+esc(rf.comment||'')+'</td><td>'+esc(rf.sheet||'')+'</td></tr>'});
  h+='</tbody></table></div>'; $('ev-mm').innerHTML=h;
}
function renderSum(L){
  var h='<div class="ev-lg"><span><i></i>Service under 3 months</span><span>'+MN[M]+' '+Y+' · '+entries.length+' entries</span></div><div class="ev-tw"><table><thead><tr><th>#</th><th>Code</th><th>Name</th><th>Section</th><th>Station</th><th>Hire date</th><th>+ count</th><th>+ %</th><th>− count</th><th>− %</th><th>Net %</th></tr></thead><tbody>';
  L.forEach(function(p,k){var t=totals(p.i); h+='<tr class="'+(isNew(p)?'nw':'')+'"><td>'+(k+1)+'</td><td>'+esc(p.i)+'</td><td class="n">'+esc(p.sn)+'</td><td>'+esc(p.s)+'</td><td>'+esc(p.st)+'</td><td>'+esc(p.h)+'</td><td class="r">'+t.pc+'</td><td class="r pos">'+(t.pc?fmtP(t.pp):'')+'</td><td class="r">'+t.nc+'</td><td class="r neg">'+(t.nc?fmtP(-t.np):'')+'</td><td class="r '+(t.net>0?'pos':t.net<0?'neg':'')+'"><b>'+(t.pc||t.nc?fmtP(t.net):'')+'</b></td></tr>'});
  h+='</tbody></table></div>'; $('ev-mm').innerHTML=h;
}

function openP(pid){curP=pid; drawP(); $('ev-pd').showModal()}
function drawP(){
  var p=PM[curP]; if(!p) return; var d=$('ev-pd'); var t=totals(p.i);
  var mine=entries.filter(function(e){return e.pid===p.i}).sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:(a.ts||0)-(b.ts||0)});
  var last=new Date(Y,M+1,0).getDate();
  var today=(now.getFullYear()===Y&&now.getMonth()===M)?now.getDate():1;
  var act=reasons.filter(function(r){return r.active!==false});
  var opts='<option value="">— choose reason —</option>';
  [['+','Positive'],['-','Negative']].forEach(function(pair){
    var ty=pair[0], lb=pair[1], R=act.filter(function(r){return r.type===ty});
    if(R.length){opts+='<optgroup label="'+lb+'">'; R.forEach(function(r){opts+='<option value="'+esc(r.id)+'">'+(ty==='+'?'+ ':'− ')+esc(r.label)+' ('+(ty==='+'?'+':'−')+esc(r.pct)+'%)</option>'}); opts+='</optgroup>'}
  });
  var h='<div class="ev-dh"><img src="f/'+esc(p.i)+'.jpg" alt=""><div><div class="ev-nm" style="text-align:left">'+esc(p.n)+'</div><div class="ev-mt">'+esc(p.i)+' · '+esc(p.s)+' · '+esc(p.st)+' · '+esc(p.j)+'</div><div class="ev-mt">Hire date '+esc(p.h)+(isNew(p)?' · <b class="neg">under 3 months</b>':'')+'</div></div><button type="button" class="ev-btn x" id="ev-pdx">Close</button></div><div class="ev-db">';
  h+='<div class="ev-tot"><div class="pos">Positive: '+t.pc+' · '+fmtP(t.pp)+'</div><div class="neg">Negative: '+t.nc+' · '+fmtP(-t.np)+'</div><div><b>Net '+MN[M]+': '+fmtP(t.net)+'</b></div></div>';
  var rf=refs[p.i]; if(rf) h+='<div class="ev-rfd">Recorded incentive '+esc(rf.pct)+(String(rf.pct).indexOf('%')>=0?'':'%')+(rf.comment?' · '+esc(rf.comment):'')+(rf.sheet?' · '+esc(rf.sheet):'')+'</div>';
  if(canWrite){
    if(!act.length) h+='<p class="ev-empty">No reasons yet. Open <b>Reasons</b> and add the positive and negative reasons with their % values.</p>';
    else h+='<div class="ev-fr"><label for="ev-ed">Date</label><input id="ev-ed" type="date" min="'+mkey()+'-01" max="'+mkey()+'-'+pad(last)+'" value="'+mkey()+'-'+pad(today)+'"></div><div class="ev-fr"><label for="ev-er">Reason</label><select id="ev-er">'+opts+'</select></div><div class="ev-fr"><label for="ev-en">Note</label><input id="ev-en" type="text" maxlength="200" placeholder="Optional"></div><div style="text-align:right;margin-bottom:10px"><button type="button" class="ev-btn p" id="ev-ea">Add point</button></div>';
  } else h+='<p class="ev-empty">Read only.</p>';
  h+='<h3 style="font-size:14px;margin:6px 0">'+MN[M]+' '+Y+' entries</h3>';
  if(!mine.length) h+='<p class="ev-empty">No entries this month.</p>';
  else{h+='<ul class="ev-el">'; mine.forEach(function(e){h+='<li><span class="v '+(e.type==='+'?'pos':'neg')+'">'+(e.type==='+'?'+':'−')+esc(e.pct)+'%</span><span class="s">'+esc(e.label)+'<small>'+esc(fmtD(e.date))+(e.note?' · '+esc(e.note):'')+'</small></span>'+(canWrite?'<button type="button" class="ev-btn d" data-del="'+esc(e.id)+'" aria-label="Delete entry">✕</button>':'')+'</li>'}); h+='</ul>'}
  h+='</div>'; d.innerHTML=h;
  $('ev-pdx').onclick=function(){d.close()};
  var ea=$('ev-ea'); if(ea) ea.onclick=addEntry;
  d.querySelectorAll('[data-del]').forEach(function(b){b.onclick=function(){delEntry(b.dataset.del,b)}});
}
async function addEntry(){
  var date=$('ev-ed').value, rid=$('ev-er').value, note=$('ev-en').value.trim();
  if(!date||date.slice(0,7)!==mkey()){alert('Pick a date inside '+MN[M]+' '+Y+'.'); return}
  var r=reasons.find(function(x){return x.id===rid}); if(!r){alert('Choose a reason.'); return}
  var b=$('ev-ea'); b.disabled=true; b.textContent='Saving…';
  try{
    var j=await api({k:'eval', op:'add', pw:PW, month:mkey(), entry:{pid:curP, date:date, rid:r.id, label:r.label, type:r.type, pct:+r.pct, note:note, ts:Date.now()}});
    if(!serverReady(j)||j.error) throw new Error((j&&j.error)||'bad');
    takeStore(j.data); drawP();
  }catch(e){alert('Not saved: '+(e&&e.message||'error')); b.disabled=false; b.textContent='Add point'}
}
async function delEntry(id,b){
  if(!confirm('Delete this entry?')) return; b.disabled=true;
  try{
    var j=await api({k:'eval', op:'del', pw:PW, month:mkey(), id:id});
    if(!serverReady(j)||j.error) throw new Error((j&&j.error)||'bad');
    takeStore(j.data); drawP();
  }catch(e){alert('Not deleted: '+(e&&e.message||'error')); b.disabled=false}
}

function openR(){draft=reasons.map(function(r){return Object.assign({}, r)}); drawR(); $('ev-rd').showModal()}
function drawR(){
  var d=$('ev-rd');
  var h='<div class="ev-dh"><div><b style="font-size:16px">Reasons and values</b><div class="ev-mt">Value = % of monthly incentive. Changes apply to new entries; saved entries keep their value.</div></div><button type="button" class="ev-btn x" id="ev-rdx">Close</button></div><div class="ev-db">';
  h+='<div class="ev-rr ev-rh"><span>Reason</span><span>Type</span><span>Value %</span><span></span></div>';
  draft.forEach(function(r,k){h+='<div class="ev-rr"><input data-k="'+k+'" data-f="label" value="'+esc(r.label)+'" '+(canWrite?'':'disabled')+'><select data-k="'+k+'" data-f="type" '+(canWrite?'':'disabled')+'><option value="+"'+(r.type==='+'?' selected':'')+'>Positive</option><option value="-"'+(r.type==='-'?' selected':'')+'>Negative</option></select><input data-k="'+k+'" data-f="pct" type="number" min="0" step="0.5" value="'+esc(r.pct)+'" '+(canWrite?'':'disabled')+'>'+(canWrite?'<button type="button" class="ev-btn d" data-rm="'+k+'" aria-label="Remove reason">✕</button>':'<span></span>')+'</div>'});
  if(!draft.length) h+='<p class="ev-empty">No reasons yet.</p>';
  if(canWrite) h+='<div style="display:flex;gap:8px;justify-content:space-between;margin-top:10px"><button type="button" class="ev-btn" id="ev-ra">+ Add reason</button><button type="button" class="ev-btn p" id="ev-rs">Save reasons</button></div>';
  h+='</div>'; d.innerHTML=h;
  $('ev-rdx').onclick=function(){d.close()};
  d.querySelectorAll('[data-f]').forEach(function(el){el.oninput=function(){var r=draft[+el.dataset.k]; r[el.dataset.f]=el.dataset.f==='pct'?el.value:el.value}});
  d.querySelectorAll('[data-rm]').forEach(function(b){b.onclick=function(){draft.splice(+b.dataset.rm,1); drawR()}});
  var ra=$('ev-ra'); if(ra) ra.onclick=function(){draft.push({id:'',label:'',type:'-',pct:5}); drawR()};
  var rs=$('ev-rs'); if(rs) rs.onclick=saveR;
}
async function saveR(){
  for(var i=0;i<draft.length;i++){var r=draft[i]; r.label=String(r.label||'').trim(); if(!r.label||r.pct===''||isNaN(+r.pct)||+r.pct<0){alert('Every reason needs a name and a value of 0 or more.'); return}}
  var b=$('ev-rs'); b.disabled=true; b.textContent='Saving…';
  try{
    var payload=draft.map(function(r,k){return {id:r.id||'', label:r.label, type:r.type, pct:+r.pct, order:k, active:true}});
    var j=await api({k:'eval', op:'reasons', pw:PW, reasons:payload});
    if(!serverReady(j)||j.error) throw new Error((j&&j.error)||'bad');
    takeStore(j.data); $('ev-rd').close();
  }catch(e){alert('Not saved: '+(e&&e.message||'error')); b.disabled=false; b.textContent='Save reasons'}
}

function takeStore(data){
  store=data&&typeof data==='object'?data:{reasons:[], months:{}};
  reasons=(store.reasons||[]).slice().sort(function(a,b){return (a.order||0)-(b.order||0)});
  applyMonth(); loaded=true; refresh();
}
function refresh(){render(); if($('ev-pd')&&$('ev-pd').open) drawP()}
function setV(v){view=v; [['ev-vc','cards'],['ev-vs','sum'],['ev-vr','rank'],['ev-vi','inc']].forEach(function(pair){var el=$(pair[0]); if(el) el.classList.toggle('sel', pair[1]===v)}); render()}

async function loadStore(){
  status('Loading…');
  var j=await api({k:'eval', op:'load', pw:PW});
  if(!serverReady(j)) throw new Error('store');
  if(j.error) throw new Error(j.error);
  takeStore(j.data||{reasons:[], months:{}});
  var empty=!(store.reasons&&store.reasons.length) && !Object.keys(store.months||{}).length;
  canWrite=true;
  status(empty?'Saved online · no evaluation records yet':'Saved online · only you can see and edit');
}

function bindApp(){
  if(opened) return; opened=true;
  $('ev-mp').onclick=function(){M--; if(M<0){M=11; Y--} applyMonth(); render()};
  $('ev-mn').onclick=function(){M++; if(M>11){M=0; Y++} applyMonth(); render()};
  $('ev-q').oninput=function(e){q=e.target.value; render()};
  $('ev-vc').onclick=function(){setV('cards')};
  $('ev-vs').onclick=function(){setV('sum')};
  $('ev-vr').onclick=function(){setV('rank')};
  $('ev-vi').onclick=function(){setV('inc')};
  $('ev-rb').onclick=openR;
  $('ev-mm').addEventListener('click', function(e){var c=e.target.closest('.ev-pc,tr[data-pid]'); if(c) openP(c.dataset.pid)});
  drawSecF(); render();
}

function showGate(){$('evg').hidden=false; $('ev-app').hidden=true}
function showApp(){$('evg').hidden=true; $('ev-app').hidden=false}

async function unlock(pw){
  var h=await sha256(pw);
  if(h!==HASH) throw new Error('pw');
  PW=pw;
  try{sessionStorage.setItem('ev_ok','1'); sessionStorage.setItem('ev_pw', pw)}catch(e){}
  showApp(); bindApp();
  try{await loadStore()}
  catch(e){
    canWrite=false;
    if(String(e.message)==='pw'){lock(); throw e}
    status(/store|bad/i.test(e.message)?'Online storage is not ready yet. Deploy the evaluation Apps Script, then open this tab again.':'Data error: '+(e.message||'unknown'), true);
    reasons=[]; entries=[]; refs={}; render();
  }
}
function lock(){
  PW=''; canWrite=false;
  try{sessionStorage.removeItem('ev_ok'); sessionStorage.removeItem('ev_pw')}catch(e){}
  showGate();
}

async function bootPeople(){
  if(P.length) return;
  var r=await fetch('eval-people.json',{cache:'no-store'});
  P=await r.json();
  P.forEach(function(p){PM[p.i]=p});
}

async function onTab(){
  await bootPeople();
  var saved='';
  try{saved=sessionStorage.getItem('ev_pw')||''}catch(e){}
  if(PW){showApp(); bindApp(); applyMonth(); render(); return}
  if(saved){
    try{await unlock(saved); return}catch(e){lock()}
  }
  showGate();
  setTimeout(function(){var i=$('ev-pw'); if(i) i.focus()}, 50);
}

function wire(){
  var G=$('evg'), I=$('ev-pw'), B=$('ev-ok'), E=$('ev-err');
  if(!G||!I||!B) return;
  async function go(){
    if(busy) return; var pw=I.value; if(!pw){E.textContent='اكتب كلمة السر'; return}
    busy=true; E.textContent='جاري التحقق…';
    try{await unlock(pw); E.textContent=''; I.value=''}
    catch(e){E.textContent=/pw/i.test(e.message)?'كلمة السر غلط':'مش قادر أوصل للسيرفر'}
    busy=false;
  }
  B.onclick=go; I.onkeydown=function(e){if(e.key==='Enter') go()};
  var evb=$('evb');
  if(evb) evb.addEventListener('click', function(ev){ev.preventDefault(); if(window.__showTab) window.__showTab('ev', true)});
  var tab=document.querySelector('[data-tab="ev"]');
  if(tab) tab.addEventListener('click', function(){setTimeout(onTab, 0)});
  if(location.hash==='#eval' || location.hash==='#ev'){if(window.__showTab) window.__showTab('ev', false); onTab()}
  try{if(localStorage.getItem('sh_tab')==='ev') onTab()}catch(e){}
}

window.__evalTab=onTab;
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', wire); else wire();
})();
