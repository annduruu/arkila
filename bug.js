/* REPORT A BUG. Loaded by index.html and admin.html.
   Any element with data-bug opens the form. Reports go to the database (table bug_reports, via submit_bug in arkila-supabase.sql).
   With no database, or if sending fails, the report is kept on this device and the visitor can email it instead.
   What is sent: the message, an optional way to reach the person, the page (never the #part of the address, which can hold sign-in codes),
   browser, screen size, language, site version and the last few script errors. No names, bookings or saved data. */
(function(){
'use strict';
const V=(()=>{const s=document.currentScript;const m=s&&/[?&]v=([\w.-]+)/.exec(s.src);return m?m[1]:''})();
const KIND=/(^|\/)admin(\.html)?$/.test(location.pathname)?'admin':'site';
const E=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const cut=(s,n)=>String(s==null?'':s).slice(0,n);

/* keep the last 5 script errors so a report says what broke (messages only, trimmed) */
const ERRS=[];
const keep=m=>{m=cut(m,200);if(m&&ERRS[ERRS.length-1]!==m){ERRS.push(m);if(ERRS.length>5)ERRS.shift()}};
window.addEventListener('error',e=>{keep((e.message||'Error')+(e.filename?' @ '+String(e.filename).split('/').pop().split('?')[0]+':'+(e.lineno||0):''))});
window.addEventListener('unhandledrejection',e=>{const r=e.reason;keep('Promise: '+(r&&r.message?r.message:String(r)))});

const css=`#bugd{border:0;padding:0;border-radius:18px;width:min(460px,calc(100vw - 24px));max-height:calc(100vh - 24px);background:var(--surface,#fff);color:var(--ink,#111);box-shadow:0 20px 60px rgba(0,0,0,.35)}
#bugd::backdrop{background:rgba(0,0,0,.45)}
#bugd form{display:flex;flex-direction:column;gap:12px;padding:18px}
#bugd .bh{display:flex;align-items:center;justify-content:space-between;gap:8px}#bugd h2{margin:0;font-size:18px}
#bugd .bx{border:0;background:transparent;color:inherit;font-size:22px;line-height:1;cursor:pointer;padding:4px 8px;border-radius:8px}
#bugd label{display:flex;flex-direction:column;gap:6px;font-size:14px;font-weight:600}
#bugd textarea,#bugd input{font:inherit;font-weight:400;padding:10px 12px;border:1px solid var(--line,#ccc);border-radius:12px;background:var(--bg,#fff);color:inherit;width:100%;box-sizing:border-box}
#bugd textarea{min-height:120px;resize:vertical}
#bugd small,#bugd .bn{color:var(--muted,#666);font-size:12px;font-weight:400}
#bugd .bhp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
#bugd .bact{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
#bugd .bb{font:inherit;font-weight:600;border:0;border-radius:12px;padding:10px 16px;cursor:pointer;background:var(--accent,#2563eb);color:#fff}
#bugd .bb.g{background:transparent;color:inherit;border:1px solid var(--line,#ccc)}
#bugd .berr{color:var(--bad,#c00);font-size:13px;margin:0}
#bugd .bok{text-align:center;padding:10px 0}#bugd .bok b{display:block;font-size:17px;margin-bottom:6px}
.bugbtn{font:inherit;cursor:pointer}`;

function dlg(){let d=document.getElementById('bugd');if(d)return d;
  const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
  d=document.createElement('dialog');d.id='bugd';d.setAttribute('aria-labelledby','bugh');document.body.appendChild(d);
  d.addEventListener('click',e=>{if(e.target===d)d.close()});/* tap outside closes */
  return d}

function form(d,msg,contact,err){
  d.innerHTML=`<form novalidate><div class="bh"><h2 id="bugh">Report a bug</h2><button type="button" class="bx" data-bx aria-label="Close">&times;</button></div>
  <label>What went wrong?<textarea name="m" maxlength="2000" required placeholder="What did you tap, what did you expect, and what happened instead?">${E(msg)}</textarea></label>
  <label>How can we reach you? <small>Optional: email, phone or Messenger name, only if you want a reply</small><input name="c" maxlength="120" autocomplete="email" value="${E(contact)}"></label>
  <div class="bhp" aria-hidden="true"><label>Leave empty<input name="hp" tabindex="-1" autocomplete="off"></label></div>
  <p class="bn">We also send the page you are on, your browser and screen size, and any recent error messages, to help us find the problem. Nothing else from your device.</p>
  ${err?`<p class="berr" role="alert">${E(err)}</p>`:''}
  <div class="bact"><button type="button" class="bb g" data-bx>Cancel</button><button type="submit" class="bb">Send report</button></div></form>`;
  const f=d.querySelector('form');
  d.querySelectorAll('[data-bx]').forEach(b=>b.onclick=()=>d.close());
  f.onsubmit=e=>{e.preventDefault();const fd=new FormData(f);send(d,String(fd.get('m')||'').trim(),String(fd.get('c')||'').trim(),String(fd.get('hp')||''))};
  setTimeout(()=>{const t=f.querySelector('textarea');if(t)t.focus()},30)}

function info(){return {page:cut(location.pathname+location.search,200),ua:cut(navigator.userAgent,300),
  vw:Math.round(innerWidth)+'x'+Math.round(innerHeight),lang:cut(navigator.language||'',20),ver:cut(V,20),kind:KIND,errs:ERRS.slice(-5),at:new Date().toISOString()}}

function saveLocal(r){try{const k='arkila2-bugs',a=JSON.parse(localStorage.getItem(k)||'[]');a.unshift(r);localStorage.setItem(k,JSON.stringify(a.slice(0,20)))}catch(e){}}

function done(d,html){d.innerHTML=`<form method="dialog"><div class="bok">${html}</div><div class="bact"><button class="bb">Close</button></div></form>`}

async function send(d,msg,contact,hp){
  if(msg.length<5){form(d,msg,contact,'Please describe the problem in a few words.');return}
  const btn=d.querySelector('button[type=submit]');if(btn){btn.disabled=true;btn.textContent='Sending…'}
  const r=Object.assign({msg:cut(msg,2000),contact:cut(contact,120),hp:cut(hp,50)},info());
  if(hp){done(d,'<b>Thanks!</b>');return}/* spam trap: bots fill the hidden field */
  const on=typeof DB!=='undefined'&&DB.supa&&DB.supa();
  if(on){try{await DB.rpc('submit_bug',{p:r});done(d,'<b>Thanks, we got it.</b><span class="bn">We will look into it'+(contact?' and get back to you.':'.')+'</span>');return}
    catch(e){if(/slow down|busy/.test(e&&e.msg||'')){form(d,msg,contact,'Too many reports from here just now. Please try again in a while.');return}}}
  /* no database, or it could not be reached: keep it here and offer email */
  saveLocal(r);
  const to=typeof BRAND!=='undefined'&&BRAND.email?String(BRAND.email):'';
  const body=msg+'\n\n'+(contact?'Contact: '+contact+'\n':'')+'Page: '+r.page+'\nBrowser: '+r.ua+'\nScreen: '+r.vw+'\nVersion: '+r.ver+(r.errs.length?'\nErrors:\n'+r.errs.join('\n'):'');
  done(d,on?'<b>Could not send right now.</b><span class="bn">Your report is saved on this device.'+(to?' You can email it to us instead:':'')+'</span>'
          :'<b>Thanks!</b><span class="bn">Saved on this device (the site is in test mode).'+(to?' You can also email it to us:':'')+'</span>');
  if(to){const a=document.createElement('a');a.className='bb';a.style.cssText='display:inline-block;margin-top:12px;text-decoration:none';
    a.href='mailto:'+encodeURIComponent(to)+'?subject='+encodeURIComponent('Arkila bug report')+'&body='+encodeURIComponent(body.slice(0,1800));a.textContent='Email the report';d.querySelector('.bok').appendChild(a)}}

function openBug(){const d=dlg();form(d,'','','');if(!d.open){try{d.showModal()}catch(e){d.setAttribute('open','')}}}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-bug]');if(!b)return;e.preventDefault();e.stopPropagation();openBug()},true);
window.openBug=openBug;

/* ---- Admin: list, mark fixed and delete reports (staff only; the database refuses everyone else) ---- */
if(KIND!=='admin')return;
const fdt=s=>{const t=new Date(s);return isNaN(t)?'':t.toLocaleString('en',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})};
async function listBugs(){const d=dlg();d.innerHTML='<form method="dialog"><div class="bh"><h2 id="bugh">Bug reports</h2><button class="bx" aria-label="Close">&times;</button></div><p class="bn">Loading…</p></form>';
  if(!d.open){try{d.showModal()}catch(e){d.setAttribute('open','')}}
  let rows=null,err='';
  if(typeof DB!=='undefined'&&DB.supa()&&DB.staff()){try{rows=await DB.rest('bug_reports?select=id,data,status,created_at&order=created_at.desc&limit=200',{auth:1})}catch(e){err=/404|does not exist|schema cache/.test(String(e&&(e.msg||e.message)))?'The bug_reports table is missing. Re-run arkila-supabase.sql in Supabase.':'Could not load reports. Sign in again and retry.'}}
  else{try{rows=JSON.parse(localStorage.getItem('arkila2-bugs')||'[]').map((x,i)=>({id:'L'+i,data:x,status:'open',created_at:x.at}))}catch(e){rows=[]}}
  const f=d.querySelector('form');
  const item=r=>{const x=r.data||{},fixed=r.status==='fixed';return `<div style="border:1px solid var(--line,#ccc);border-radius:12px;padding:10px 12px;${fixed?'opacity:.55':''}">
    <div style="display:flex;justify-content:space-between;gap:8px"><b style="font-size:13px">${E(fdt(r.created_at))} · ${E(x.kind==='admin'?'Admin':'Website')}${fixed?' · Fixed':''}</b>
    ${String(r.id).startsWith('L')?'':`<span style="display:flex;gap:6px"><button type="button" class="bb g" style="padding:4px 10px;font-size:12px" data-bfix="${E(r.id)}" data-st="${fixed?'open':'fixed'}">${fixed?'Reopen':'Mark fixed'}</button><button type="button" class="bb g" style="padding:4px 10px;font-size:12px" data-bdel="${E(r.id)}">Delete</button></span>`}</div>
    <p style="margin:6px 0;white-space:pre-wrap;word-break:break-word">${E(x.msg)}</p>
    ${x.contact?`<div class="bn">Contact: ${E(x.contact)}</div>`:''}
    <details class="bn"><summary>Details</summary><div>Page: ${E(x.page)}</div><div>Screen: ${E(x.vw)} · ${E(x.lang)} · v${E(x.ver)}</div><div style="word-break:break-all">${E(x.ua)}</div>${Array.isArray(x.errs)&&x.errs.length?'<div>Errors:<br>'+x.errs.map(E).join('<br>')+'</div>':''}</details></div>`};
  f.innerHTML=`<div class="bh"><h2 id="bugh">Bug reports</h2><button class="bx" aria-label="Close">&times;</button></div>
    ${err?`<p class="berr">${E(err)}</p>`:!rows||!rows.length?'<p class="bn">No reports yet.</p>':`<p class="bn">${rows.filter(r=>r.status!=='fixed').length} open of ${rows.length}.</p>`+rows.map(item).join('')}`;
  f.onclick=async e=>{const fx=e.target.closest('[data-bfix]'),dl=e.target.closest('[data-bdel]');if(!fx&&!dl)return;e.preventDefault();
    try{if(fx)await DB.rest('bug_reports?id=eq.'+encodeURIComponent(fx.dataset.bfix),{m:'PATCH',auth:1,b:{status:fx.dataset.st}});
      else{if(!confirm('Delete this report?'))return;await DB.rest('bug_reports?id=eq.'+encodeURIComponent(dl.dataset.bdel),{m:'DELETE',auth:1})}
      listBugs()}catch(er){alert('Not saved. Sign in again and retry.')}}}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-buglist]');if(!b)return;e.preventDefault();e.stopPropagation();listBugs()},true);
})();
