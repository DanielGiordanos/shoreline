/* script */



const STATUSES = {
Waiting:     {color:'var(--s-waiting)',     bg:'var(--s-waiting-bg)'},
Exam:        {color:'var(--s-exam)',        bg:'var(--s-exam-bg)'},
Diagnostics: {color:'var(--s-diagnostics)', bg:'var(--s-diagnostics-bg)'},
Ultrasound:  {color:'var(--s-ultrasound)',  bg:'var(--s-ultrasound-bg)'},
Procedure:   {color:'var(--s-procedure)',   bg:'var(--s-procedure-bg)'},
Admitted:    {color:'var(--s-admitted)',    bg:'var(--s-admitted-bg)'},
Discharged:  {color:'var(--s-discharged)',  bg:'var(--s-discharged-bg)'},
Euthanized:  {color:'#8A82A8',              bg:'rgba(138,130,168,.16)'},
Hospitalized:{color:'#2FB6B9',              bg:'rgba(47,182,185,.16)'}
};
const FLOW_COLS = ['Waiting','Exam','Diagnostics','Ultrasound','Procedure'];
const STAGE_ORDER = ['Waiting','Exam','Diagnostics','Ultrasound','Procedure','Admitted','Discharged'];

const ROOMS = (window.Pravix && Pravix.getRooms) ? Pravix.getRooms() : ['Lobby','Room 1','Room 2','Room 3','Room 4','Room 5','Room 6','Room 7','Comfort Room'];
const ROOM_SPEC = (window.Pravix && Pravix.getRoomSpec) ? Pravix.getRoomSpec() : {'Room 2':'Oncology','Room 4':'Neurology','Comfort Room':'End-of-life'};





const DOCTOR_NAMES = (window.Pravix && Pravix.getDoctors) ? Pravix.getDoctors() : [
'Annie Downes',
'Kelley Harpin',
'Amber Koch',
'Mara Kraenzlin',
'Marissa Marinaccio',
'Michael McCann',
'Shaylan Meyer',
'Sarah Schiff',
'Klaudia Polak',
'Morgan Vrana'
];

const DOC_PALETTE = (window.Pravix && Pravix.getDoctorPalette) ? Pravix.getDoctorPalette() : ['var(--accent)','var(--purple)','#E8644A','var(--amber)','var(--s-admitted)','#3E7CB1','#2C7FB8','#C0568E','#5EA9A0','#9B7BD4'];
function docSlug(s){return s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');}
function docInitials(s){return s.split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase();}
const DOCTORS = DOCTOR_NAMES.map((name,i)=>({
id: docSlug(name), name,
initials: docInitials(name),
color: DOC_PALETTE[i % DOC_PALETTE.length],
baseColor: DOC_PALETTE[i % DOC_PALETTE.length]
}));
const UNASSIGNED = {id:'unassigned', name:'Unassigned', initials:'—', color:'#A9C0D4'};
function doc(id){return DOCTORS.find(d=>d.id===id) || UNASSIGNED;}

function patientsForDoctor(id){return PATIENTS.filter(p=>p.doctor===id);}
function activeCountForDoctor(id){return PATIENTS.filter(p=>p.doctor===id && isActive(p)).length;}



const LIAISON_NAMES = (window.Pravix && Pravix.getLiaisons) ? Pravix.getLiaisons() : [
'Melissa Hamilton',
'Jamie Cisneros',
'Tammy Guinto',
'Nyla Chase',
'Daniel Giordano',
'Alexa Marucci',
'Liz DeLauri',
'Alexandra Rimkus',
'Stephanie Bamford',
'Sara DeVitto',
'Rhiannon Cappannelli'
];
const LIA_PALETTE = (window.Pravix && Pravix.getLiaisonPalette) ? Pravix.getLiaisonPalette() : ['var(--purple)','var(--s-admitted)','var(--amber)','var(--accent)','#E8644A','#9B7BD4','#3E7CB1','#5EA9A0','#C0568E','#A888E0','#2C7FB8'];
const LIAISONS = LIAISON_NAMES.map((name,i)=>({
id: docSlug(name), name,
initials: docInitials(name),
color: LIA_PALETTE[i % LIA_PALETTE.length]
}));
const NO_LIAISON = {id:'none', name:'No liaison', initials:'', color:'#7A9BB5'};
function liaison(id){return id ? (LIAISONS.find(l=>l.id===id) || null) : null;}

function patientsForLiaison(id){return PATIENTS.filter(p=>p.liaison===id);}
/* n333: Flow only */





const TRIAGE_Q = [
{key:'eating',     label:'Eating Normally?',        normal:'yes'},
{key:'drinking',   label:'Drinking Normally?',      normal:'yes'},
{key:'vomiting',   label:'Vomiting?',               normal:'no',  note:true},
{key:'diarrhea',   label:'Diarrhea?',               normal:'no',  note:true},
{key:'urination',  label:'Normal Urination?',       normal:'yes'},
{key:'defecation', label:'Normal Defecation?',      normal:'yes'},
{key:'pain',       label:'Pain / Lameness?',        normal:'no',  note:true},
{key:'coughing',   label:'Coughing / Sneezing?',    normal:'no',  note:true},
{key:'collapse',   label:'Collapse?',               normal:'no',  note:true},
{key:'seizure',    label:'Seizures?',               normal:'no',  note:true},
{key:'dyspnea',    label:'Difficulty Breathing?',   normal:'no',  note:true},
{key:'toxin',      label:'Toxin Exposure?',         normal:'no',  note:true},
];
const TRIAGE_STATUS = {not_started:'Not Started', in_progress:'In Progress', complete:'Complete'};
/* n333: Flow only */
/* n333: Flow only */





const TRIAGE_VITALS = [
{key:'temp',   label:'Temperature',      unit:'°F',   fmt:fmtTemp},
{key:'hr',     label:'Heart Rate',       unit:'bpm',  fmt:fmtHR},
{key:'rr',     label:'Respiratory Rate', unit:'rpm',  fmt:fmtRR},
{key:'weight', label:'Weight',           unit:'kg',   fmt:fmtWeight},

];
const TRIAGE_ASSESS = [
{key:'mentation', label:'Mentation',        opts:['BAR','QAR','Dull','Obtunded','Stupor']},
{key:'mm',        label:'Mucous Membranes', opts:['Pink','Pale Pink','Pale','White','Injected','Cyanotic']},
{key:'crt',       label:'Capillary Refill Time', fmt:fmtCRT, opts:['<2 sec','2 sec','>2 sec']},   /* same choices as Treatment Sheets' Vitals (V_OPTS) */

];
function defaultTriage(){ return {status:'not_started', vitals:{}, assess:{}, chief:[], history:'', by:'', at:''}; }
function getTriage(p){ if(!p.triage) p.triage=defaultTriage(); return p.triage; }
const TRIAGE_SHORT = {vomiting:'Vomiting',diarrhea:'Diarrhea',seizure:'Seizures',toxin:'Toxin exposure',coughing:'Coughing / sneezing',pain:'Pain / lameness',collapse:'Collapse',dyspnea:'Difficulty breathing'};
function summarizeIntake(k){
const parts=[];
Object.keys(TRIAGE_SHORT).forEach(key=>{ if(k.q[key]==='yes') parts.push(TRIAGE_SHORT[key]); });
parts.push((k.medications&&k.medications.trim())?k.medications.trim():'No medications');
if(k.q.eating==='no') parts.push('Appetite decreased'); else if(k.q.eating==='yes') parts.push('Eating normally');
return parts.slice(0,3).join(' • ') || (k.complaint ||'Intake recorded');
}

const PRIO = {
1:{c:'var(--priority-p1)', t:'#fff',    l:'P1'},
2:{c:'var(--priority-p2)', t:'#1D1D1F', l:'P2'},
3:{c:'var(--priority-p3)', t:'#fff',    l:'P3'}
};
const PRIO_LABEL = {1:'Critical',2:'Urgent',3:'Stable'};


const now = new Date();
function mAgo(min){return new Date(now.getTime()-min*60000);}

let SEQ = 100;
function patient(o){
const n = SEQ++;
return Object.assign({
id:(window.crypto&&crypto.randomUUID)?crypto.randomUUID():('pt-'+Date.now().toString(36)+'-'+n), hid:'SH-'+(1042+(n-100)), tenant:TENANT_ID, tags:[], liaison:null, timeline:[], intake:null, careTeam:{assignments:[]}
}, o);
}


function tl(label, minAgo, meta){return {label, at:mAgo(minAgo), meta:meta||''};}

let PATIENTS = [];



const TENANT_ID = (function(){ try{ return (window.Pravix && Pravix.getCurrentHospital) ? (Pravix.getCurrentHospital().id||'shoreline') :'shoreline'; }catch(e){ return'shoreline'; } })();



/* cq1 (Dec 31 2026) · the check-in list is kept in memory and comes from the database.
   Before, the queue read the list back from this browser's storage, and a save there that failed (storage full) was ignored:
   the queue kept showing the old list and new check-ins never appeared, with no error.
   - The browser's copy holds only check-ins still waiting, has a size limit, and is removed when it can't be saved. It is
     only what the queue shows before the database has answered.
   - A feed that stops (refused, over quota, signed out and in again on the same page) is started again, and Flow says so
     while it is down: state().stalled, one notice, and a line in the Attention Center.
   - Accepting a check-in no longer puts back a list read before the save was sent. */
const FlowIntakeStore=(function(){
const KEY='pravix_client_intakes';
const COL='client_intakes';
const COPY_MAX=500000;   /* characters: the most this browser keeps */
const listeners=new Set();
let _db=null, _unsub=null, _bound=false;
let _mem=null, _live=false, _fails=0, _timer=null, _told=false, _gen=0, _auth=false;
function _waiting(r){ return !!r && r.status!=='completed' && r.status!=='dismissed'; }
function _copy(){ try{ const a=JSON.parse(localStorage.getItem(KEY)||'[]'); return Array.isArray(a)?a:[]; }catch(e){ return []; } }
function _all(){ return _mem ? _mem.slice() : _copy(); }
function _writeMirror(arr){
_mem = Array.isArray(arr) ? arr.slice() : [];
try{ const s=JSON.stringify(_mem.filter(_waiting)); if(s.length>COPY_MAX) localStorage.removeItem(KEY); else localStorage.setItem(KEY, s); }
catch(e){ try{ localStorage.removeItem(KEY); }catch(_){} }
}
function _saveAll(arr){ _writeMirror(arr); _emit(); }
function _emit(){ listeners.forEach(fn=>{ try{ fn(); }catch(e){} }); }
try{ window.addEventListener('storage', e=>{ if(e.key===KEY) _emit(); }); }catch(e){}
function _signedIn(){ try{ return (typeof AUTH==='undefined'||!AUTH) ? true : !!AUTH.currentUser; }catch(e){ return true; } }
function _say(back){
try{ if(!document.getElementById('cqList')) return;   /* only the page that shows the queue says so */
if(typeof notify==='function'){ if(back) notify('Check-in list is updating again'); else notify('Couldn’t update the check-in list','New check-ins may be missing. Reload the page.',{sticky:true}); }
else if(typeof toast==='function') toast(back?'Check-in list is updating again':'Couldn’t update the check-in list'); }catch(e){}
}
function _down(err){
_unsub=null; _live=false; _fails++;
console.warn('[intake-sync] subscription error',err&&err.code||'unknown');
try{window.dispatchEvent(new CustomEvent('pvx:intake-sync-error',{detail:{source:'subscription'}}))}catch(_){}
if(!_signedIn()) return;   /* signed out: the next sign-in starts the feed again */
if(_fails>=2 && !_told){ _told=true; _say(false); }
_emit();
if(_timer) clearTimeout(_timer);
_timer=setTimeout(_start, Math.min(60000, 5000*Math.pow(2,_fails-1)));   /* 5 s, 10 s, 20 s, 40 s, then every minute */
}
function _start(){
if(_timer){ clearTimeout(_timer); _timer=null; }
if(_unsub){ try{ _unsub(); }catch(e){} _unsub=null; }
if(!_db) return;
const gen=++_gen;
try{
_unsub = _db.collection(COL).where('tenant_id','==',TENANT_ID).onSnapshot(function(snap){
if(gen!==_gen) return;
const arr=[];
snap.forEach(function(d){ const v=d.data()||{}; const rec=(v && v.record)?v.record:v; if(rec && rec.id) arr.push(rec); });
arr.sort(function(a,b){ return String((b&&b.submittedAt)||'').localeCompare(String((a&&a.submittedAt)||'')); });
_writeMirror(arr); _live=true; _fails=0;
if(_told){ _told=false; _say(true); }
_emit();
}, function(err){ if(gen===_gen) _down(err); });
}catch(e){ _down(e); }
}
function _stop(){
_gen++; if(_timer){ clearTimeout(_timer); _timer=null; }
if(_unsub){ try{ _unsub(); }catch(e){} _unsub=null; }
_mem=null; _live=false; _fails=0; _told=false;
try{ localStorage.removeItem(KEY); }catch(e){}
_emit();
}
function _attach(db){
if(!db) return; _db=db;
if(!_auth){ _auth=true;
try{ if(typeof AUTH!=='undefined' && AUTH && AUTH.onAuthStateChanged) AUTH.onAuthStateChanged(function(u){ if(!u && _bound) _stop(); }); }catch(e){}
try{ window.addEventListener('online', function(){ if(_bound && !_unsub && _signedIn()) _start(); }); }catch(e){} }
if(_bound && _unsub) return;   /* the feed is running */
_bound=true; _start();
}
function _push(id, rec, extra){
function warn(error){ console.warn('[intake-sync] write failed',error&&error.code||'connection'); try{window.dispatchEvent(new CustomEvent('pvx:intake-sync-error',{detail:{source:'write',id:id}}))}catch(_){} try{if(typeof toast==='function')toast('Client intake failed to sync. Check your connection.')}catch(_){} return false; }
if(!_db) return Promise.resolve(warn(null));
try{ return _db.collection(COL).doc(id).set(Object.assign({ tenant_id:TENANT_ID, id:id, record:rec }, extra||{}), {merge:true}).then(function(){return true}).catch(warn); }catch(e){return Promise.resolve(warn(e))}
}
return {
getPendingIntakes(){ return _all().filter(_waiting); },
getIntake(id){ return _all().find(r=> r && r.id===id) || null; },
submitClientIntake(rec){ const q=_all(); q.unshift(rec); _saveAll(q); _push(rec.id, rec, { submittedAt: rec.submittedAt||new Date().toISOString() }); return rec; },
updateIntake(id,patch){ const q=_all(); const i=q.findIndex(r=>r&&r.id===id); let merged=null; if(i>=0){ merged=Object.assign({},q[i],patch); q[i]=merged; _saveAll(q); } _push(id, merged||patch); return merged; },
completeIntake(id){ return _push(id, {status:'completed'}).then(function(ok){ if(ok)_saveAll(_all().map(r=> (r&&r.id===id)?Object.assign({},r,{status:'completed'}):r )); return ok; }); },
onChange(fn){ listeners.add(fn); return ()=>listeners.delete(fn); },
state(){ return { live:_live, stalled:_bound && !_live && _fails>=2, fails:_fails }; },
_attach:_attach, _all:_all, _saveAll:_saveAll
};
})();

const FIREBASE_CONFIG = {
apiKey:'AIzaSyCf8iXW_wWRLvHi1G4YnYRH-iLpaDufZQE',
authDomain:'shoreline-flow.firebaseapp.com',
projectId:'shoreline-flow',
storageBucket:'shoreline-flow.firebasestorage.app',
messagingSenderId:'237404385636',
appId:'1:237404385636:web:1ee3ba27f22c946f748a71'
};
const SB_LOGIN_EMAIL ='au733@vca.com';
/* PVX-N149 decision #4: the shared front-desk login is now only the lobby screen's account. Keep in step with or/ and treatment/. */
const PVX_LOBBY_ACCOUNTS=['au733@vca.com'];
function pvxIsLobbyAccount(u){ var e=String(u&&u.email||u||'').toLowerCase(); return PVX_LOBBY_ACCOUNTS.indexOf(e)>-1; }
function pvxLobbyAccountCard(user){
  var el=document.getElementById('pvxLobbyAcct');
  if(!user){ if(el){ el.remove(); document.body.classList.remove('sb-locked'); document.querySelectorAll('.app, #mesh').forEach(function(x){ try{ x.removeAttribute('inert'); }catch(e){} }); } return; }
  try{ var ov=document.getElementById('sbLogin'); if(ov) ov.remove(); }catch(e){}
  if(el) return;
  el=document.createElement('div'); el.id='pvxLobbyAcct'; el.setAttribute('role','dialog'); el.setAttribute('aria-modal','true'); el.setAttribute('aria-labelledby','pvxLaT');
  el.innerHTML='<div class="card"><h2 id="pvxLaT">This is the lobby screen account</h2>'
    +'<p>'+String(user.email||'').replace(/[&<>"]/g,'')+' only shows the waiting-room display. To use the board, sign in with your own account.</p>'
    +'<div class="acts"><button type="button" class="primary" id="pvxLaOwn">Sign in with my own account</button><a href="?display=1" id="pvxLaTv">Open the lobby display</a></div></div>';
  document.body.appendChild(el); document.body.classList.add('sb-locked');
  document.querySelectorAll('.app, #mesh').forEach(function(x){ try{ x.setAttribute('inert',''); }catch(e){} });
  document.getElementById('pvxLaOwn').onclick=function(){ try{ AUTH.signOut(); }catch(e){} };   /* the normal sign-in card follows (showLogin) */
  setTimeout(function(){ try{ document.getElementById('pvxLaOwn').focus(); }catch(e){} },60);
}

try{try{ if(window.firebase && !firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG); }catch(e){}
}catch(__e){window.__n333Skip&&__n333Skip(__e,7023)}
const DB   = (window.firebase && firebase.firestore) ? firebase.firestore() : null;
/* Offline: keep a local copy of the board so Flow opens and keeps working without a connection. */
try{try{ if(DB && DB.settings) DB.settings({experimentalAutoDetectLongPolling:true, merge:true}); }catch(e){}
}catch(__e){window.__n333Skip&&__n333Skip(__e,7026)}   /* n92: Safari and SSL-inspection proxies stall Firestore's stream; long-polling keeps it live */
try{try{ if(DB && DB.enablePersistence && !(window.pvxFsMem&&pvxFsMem())) DB.enablePersistence({synchronizeTabs:true}).catch(function(){}); else if(window.pvxFsMem&&pvxFsMem()) console.warn('[flow-n249] running without the offline copy for this session'); }catch(e){}
}catch(__e){window.__n333Skip&&__n333Skip(__e,7027)}   /* n249: not after Safari lost its local database */
const AUTH = (window.firebase && firebase.auth)      ? firebase.auth()      : null;
const SB   = DB;

// One-time, narrowly-scoped enrollment for the two authorized test accounts.
// No new passwords are collected; Firestore Rules verify the signed UID,
// approved email and role. Unverified email onboarding is available only to
// existing Heather email/password sign-ins until the temporary expiry.
/* PVX-N369 - the sign-in's own alert (HIG Alerts). It used the browser's confirm() and alert(): an unstyled box headed
   "shoreline.pravix.app says", "OK" for every answer, no dark mode. This one names its buttons, follows light and dark, is an
   action sheet on a phone, and Esc / Cmd-. (Ctrl-. off a Mac) cancels. Resolves true for the action, false for Cancel. */
function pvxAaCss(){
  if(document.getElementById('pvxAaCss')) return; var s=document.createElement('style'); s.id='pvxAaCss'; s.textContent=
      '.pvx-aa{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:16px;background:rgba(6,10,20,.45)}'+
      '.pvx-aa-box{width:min(340px,100%);border-radius:18px;padding:20px 18px 16px;background:#fff;color:#1d1d1f;text-align:center;box-shadow:0 24px 60px rgba(0,0,0,.35);font:15px/1.4 -apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,sans-serif}'+
      'body.dark .pvx-aa-box{background:#172440;color:#E8EEF8}'+
      '.pvx-aa-box:focus{outline:none}.pvx-aa-box h2{margin:0 0 6px;font-size:17px;font-weight:700;line-height:1.3}.pvx-aa-box p{margin:0 0 16px;font-size:13px;opacity:.82}'+
      '.pvx-aa-b{display:flex;gap:8px}.pvx-aa-b button{flex:1;min-height:44px;border-radius:12px;border:0;padding:0 12px;font-family:inherit;font-size:15px;font-weight:600;line-height:1;background:rgba(127,127,127,.16);color:inherit;cursor:pointer}'+
      '.pvx-aa-b .pvx-aa-ok{background:#38BDD2;color:#04121A}.pvx-aa-b button:focus-visible{outline:2px solid #38BDD2;outline-offset:2px}'+
      '.pvx-aa{padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}'+
      '@media (max-width:700px){.pvx-aa{place-items:end center}.pvx-aa-b{flex-direction:column-reverse}}'+
      '#sbLogin #sbErr.pvx-info{color:inherit;opacity:.74}';
  document.head.appendChild(s);
}
function pvxAuthAlert(o){
  return new Promise(function(res){
    var d=document, back=d.activeElement, w=d.createElement('div'), k=String(Date.now());
    function esc(t){ return String(t==null?'':t).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
    pvxAaCss();
    w.className='pvx-aa';
    w.innerHTML='<div class="pvx-aa-box" role="alertdialog" aria-modal="true" aria-labelledby="pvxAaT'+k+'" aria-describedby="pvxAaM'+k+'" tabindex="-1">'
      +'<h2 id="pvxAaT'+k+'">'+esc(o.title)+'</h2><p id="pvxAaM'+k+'">'+esc(o.msg)+'</p><div class="pvx-aa-b">'
      +(o.cancel?'<button type="button" data-v="0">'+esc(o.cancel)+'</button>':'')+'<button type="button" data-v="1" class="pvx-aa-ok">'+esc(o.ok)+'</button></div></div>';
    d.body.appendChild(w);
    function trap(e){ if(w.parentNode&&!w.contains(e.target)){ try{ w.querySelector('.pvx-aa-ok').focus(); }catch(x){} } }   /* modal: focus can't wander behind it */
    function end(v){ d.removeEventListener('keydown',key,true); d.removeEventListener('focusin',trap,true); if(w.parentNode) w.parentNode.removeChild(w); try{ if(back&&back.focus) back.focus(); }catch(e){} res(v); }
    function key(e){
      if(e.key==='Escape'||((e.metaKey||e.ctrlKey)&&!e.altKey&&e.key==='.')){ e.preventDefault(); e.stopPropagation(); end(!o.cancel); return; }
      if(e.key==='Tab'){ var b=[].slice.call(w.querySelectorAll('button')), i=b.indexOf(d.activeElement); e.preventDefault(); e.stopPropagation(); b[(i+(e.shiftKey?-1:1)+b.length)%b.length].focus(); } }
    w.addEventListener('click',function(e){ var b=e.target.closest&&e.target.closest('button'); if(b) end(b.getAttribute('data-v')==='1'); });
    d.addEventListener('keydown',key,true); d.addEventListener('focusin',trap,true);
    try{ w.querySelector('.pvx-aa-ok').focus(); }catch(e){}
  });
}
/* PVX-N369: what happened at sign-in, said in place on the sign-in card (Brand §9.1: alerts only for decisions). The sign-out that
   follows shows the card (or keeps it), which picks the note up and puts its Sign in button back. A note that isn't a problem
   (info) is in the card's text colour, not red, until the person types or signs in again. */
var PVX_AUTH_NOTE='', PVX_AUTH_INFO=false;
function pvxAuthTone(e0,info){
  if(!e0) return; pvxAaCss(); e0.classList.toggle('pvx-info',!!info); var f=e0.closest&&e0.closest('form'); if(!info||!f) return;
  var off=function(){ e0.classList.remove('pvx-info'); f.removeEventListener('input',off,true); f.removeEventListener('submit',off,true); };
  f.addEventListener('input',off,true); f.addEventListener('submit',off,true);
}
function pvxAuthNote(t,info){ PVX_AUTH_NOTE=String(t||''); PVX_AUTH_INFO=!!info; var e0=document.getElementById('sbErr'); if(e0&&PVX_AUTH_NOTE){ e0.textContent=PVX_AUTH_NOTE; pvxAuthTone(e0,PVX_AUTH_INFO); } }
async function pvxActivateApprovedStaffMember(user){
  if(!user || !DB) return false;
  const approved={
    'daniel.giordano@pravix.app': {
      active:true,tenant_id:'shoreline',role:'owner',kura_owner:true,review_manager:true
    },
    'heather.galano@vca.com': {
      active:true,tenant_id:'shoreline',role:'management',kura_owner:false,review_manager:true
    }
  };
  const email=String(user.email||'').trim().toLowerCase();
  if(!Object.prototype.hasOwnProperty.call(approved,email)) return true;
  try{
    await user.reload();
    await user.getIdToken(true);
    // Existing Heather email/password authentication is sufficient for
    // prelaunch reviewer access; no additional verification email required.
    // The effective Firestore rules independently check the signed provider,
    // email, UID, hospital, exact role fields and temporary expiration.
    const heatherPasswordLogin = email==='heather.galano@vca.com' &&
      Array.isArray(user.providerData) &&
      user.providerData.some(p=>p&&p.providerId==='password');
    if(!user.emailVerified && !heatherPasswordLogin){
      const who=String(user.email||'your email');   /* PVX-N369: a Pravix alert for the decision; what happened is said in place on the sign-in card */
      if(await pvxAuthAlert({title:'Verify your email to use Pravix', msg:'Pravix needs to confirm '+who+' before your access can start. It will send you a link.', ok:'Send email', cancel:'Cancel'})){
        let sent=true; try{ await user.sendEmailVerification(); }catch(_){ sent=false; }
        pvxAuthNote(sent?'Link sent to '+who+'. Open it, then sign in again.':'The link didn’t send. Try again in a few minutes.', sent);
      } else pvxAuthNote('Verify your email, then sign in again.', true);
      return false;
    }
    const ref=DB.collection('staff_members').doc(user.uid);
    try{
      const existing=await ref.get();
      if(existing.exists && existing.data().active===true
          && existing.data().tenant_id==='shoreline') return true;
    }catch(_){ /* A missing membership is intentionally unreadable. */ }
    await ref.set(approved[email]);
    const verified=await ref.get();
    if(!verified.exists || verified.data().active!==true
        || verified.data().tenant_id!=='shoreline'){
      throw new Error('Membership confirmation failed');
    }
    try{ if(typeof toast==='function') toast('Your Pravix access is now active'); }catch(_){}
    return true;
  }catch(_){
    pvxAuthNote('Pravix couldn’t start your access. Check that your email is verified, then sign in again.');
    return false;
  }
}

let _persistLock = false;

function _toISO(d){ return d ? (d instanceof Date ? d.toISOString() : d) : null; }
function _fromTS(v){ if(!v) return null; if(v instanceof Date) return v; if(typeof v==='string') return new Date(v); if(v && v.toDate) try{ return v.toDate(); }catch(e){} return null; }

// Never use a predictable timestamp or Math.random() for client capabilities.
function genTrackCode(){
  const alphabet='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  if(!window.crypto||typeof crypto.getRandomValues!=='function')
    throw new Error('Secure random generator is unavailable');
  let code='';
  const limit=256-(256%alphabet.length);
  while(code.length<6){
    const bytes=new Uint8Array(12);crypto.getRandomValues(bytes);
    for(const b of bytes){if(b<limit&&code.length<6)code+=alphabet[b%alphabet.length];}
  }
  return code;
}
function genToken(){
  if(!window.crypto||typeof crypto.getRandomValues!=='function')
    throw new Error('Secure tracker token generator is unavailable');
  if(typeof crypto.randomUUID==='function') return crypto.randomUUID();
  const bytes=new Uint8Array(24);crypto.getRandomValues(bytes);
  return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
}



function fxVisitEnd(p){   /* how the visit ended, for the family tracker — Rounds outcome first, then Flow's final status */
  const o=p.rounds&&p.rounds.outcome&&p.rounds.outcome.type;
  if(o){ if(o==='Euthanized'||o==='Deceased') return 'loss'; if(o==='Transferred') return 'transferred'; if(o==='Discharged') return 'home'; return 'ended'; }
  if(p.status==='Euthanized'||p.status==='Deceased') return 'loss'; if(p.status==='Discharged') return 'home'; return null; }
function safeProjection(p){
  // Families can review a completed visit for up to 48 hours. Staff can
  // immediately revoke a link using pub.capability_revoked=true, a field
  // deliberately excluded here so later merge writes do not undo revocation.
  const closedAt=p.completed
    ? (p.completedAt && !isNaN(new Date(p.completedAt).getTime())
        ? new Date(p.completedAt) : new Date())
    : null;
  const readExpiresAt=closedAt
    ? new Date(closedAt.getTime()+48*60*60*1000)
    : null;
const docName = (p.doctor && p.doctor!=='unassigned') ? (doc(p.doctor).name||null) : null;
const liaName = p.liaison ? ((liaison(p.liaison)||{}).name||null) : null;
return {
tenant_id: TENANT_ID,
patient_name: ((p.name||'')+' '+(p.last||'')).trim(),
species: p.species||null, breed: p.breed||null, age: formatPatientAge(p)||p.age||null, sex: getSexDisplayLabel(p.sex)||null,
birthday: p.birthday||null, age_estimated: !!p.ageEstimated,
status: p.status||'Waiting', room_id: p.room||null,
doctor: docName, liaison: liaName,
doctor_id: (p.doctor && p.doctor!=='unassigned') ? p.doctor : null,
prio: p.prio||3, priority: p.prio||3, is_active: !p.completed,
arrival_time: _toISO(p.arrival) || new Date().toISOString(),
discharged_at: _toISO(p.completedAt),
access_expires_at: readExpiresAt,
track_code: p.trackCode||null,
visit_end: fxVisitEnd(p),
timeline: (p.timeline||[]).map(function(e){ return { label:e.label, at:_toISO(e.at) }; }),
resus_pref: (p.resusRequest&&p.resusRequest.pref)||p.resusPref||null, resus_status: p.resusRequest?'client_selected':(p.resusStatus||null), resus_recorded_at: p.resusRequest?(p.resusRequest.at||null):_toISO(p.resusRecordedAt),
updated_at: new Date().toISOString()
};
}


function recToDb(r){ if(!r) return null; return {
status:r.status||'not_requested', pdvm:r.pdvm||'', pdvmInfo:r.pdvmInfo||null,
method:r.method||'', note:r.note||'', requestedBy:r.requestedBy||'', requestedAt:_toISO(r.requestedAt),
history:(r.history||[]).map(h=>({ status:h.status, by:h.by, at:_toISO(h.at) })) }; }
function recToApp(r){ if(!r) return null; return {
status:r.status||'not_requested', pdvm:r.pdvm||'', pdvmInfo:r.pdvmInfo||null,
method:r.method||'', note:r.note||'', requestedBy:r.requestedBy||'', requestedAt:r.requestedAt?new Date(r.requestedAt):null,
history:(r.history||[]).map(h=>({ status:h.status, by:h.by, at:h.at?new Date(h.at):new Date() })) }; }

function usToDb(u){ if(!u) return null; return { study:u.study||null, clinicalQuestion:u.clinicalQuestion||'', diagnosticsNotes:u.diagnosticsNotes||'', status:u.status||'incomplete', requestedAt:_toISO(u.requestedAt), createdAt:_toISO(u.createdAt),
requestStatus:u.requestStatus||null, queuePosition:(typeof u.queuePosition==='number')?u.queuePosition:null,
acceptedAt:_toISO(u.acceptedAt), acceptedBy:u.acceptedBy||null, acceptedById:u.acceptedById||null,
startedAt:_toISO(u.startedAt), performingDoctor:u.performingDoctor||null, performingDoctorId:u.performingDoctorId||null,
completedAt:_toISO(u.completedAt), preliminaryFindings:u.preliminaryFindings||'',
criticalFinding:!!u.criticalFinding, critSeenAt:_toISO(u.critSeenAt), critSeenBy:u.critSeenBy||null, doctorDiscussionNeeded:!!u.doctorDiscussionNeeded,
internalMedicineNotes:u.internalMedicineNotes||''}; }
function usToApp(u){ if(!u) return null; return { study:u.study||'Abdominal Ultrasound', clinicalQuestion:u.clinicalQuestion||'', diagnosticsNotes:u.diagnosticsNotes||'', status:u.status||'incomplete', requestedAt:u.requestedAt?new Date(u.requestedAt):null, createdAt:u.createdAt?new Date(u.createdAt):null,
requestStatus:u.requestStatus||null, queuePosition:(typeof u.queuePosition==='number')?u.queuePosition:null,
acceptedAt:u.acceptedAt?new Date(u.acceptedAt):null, acceptedBy:u.acceptedBy||null, acceptedById:u.acceptedById||null,
startedAt:u.startedAt?new Date(u.startedAt):null, performingDoctor:u.performingDoctor||null, performingDoctorId:u.performingDoctorId||null,
completedAt:u.completedAt?new Date(u.completedAt):null, preliminaryFindings:u.preliminaryFindings||'',
criticalFinding:!!u.criticalFinding, critSeenAt:u.critSeenAt?new Date(u.critSeenAt):null, critSeenBy:u.critSeenBy||null, doctorDiscussionNeeded:!!u.doctorDiscussionNeeded,
internalMedicineNotes:u.internalMedicineNotes||''}; }
function mapToDb(p){
return {
id: p.id, tenant_id: TENANT_ID, visit_code: p.hid || null,
patient_name: ((p.name||'') +' '+ (p.last||'')).trim(),
owner_name: p.owner || null, phone_number: p.ownerPhone || null,
species: p.species || null, breed: p.breed || null, age: p.age || null,
birthday: p.birthday || null, age_estimated: !!p.ageEstimated, age_display: p.ageDisplay || null,
weight: p.weight || null, weight_kg: (typeof p.weightKg==='number'? p.weightKg : null), sex: normalizeSexValue(p.sex)||p.sex||null, arrival_type: p.arrivalType || null,
priority: p.prio || 3, status: p.status ||'Waiting', room_id: p.room || null,
doctor_id: (p.doctor && p.doctor !=='unassigned') ? p.doctor : null,
liaison_id: p.liaison || null, reason_for_visit: p.reason || null,
reason_id: p.reasonId || null, reason_category: p.reasonCategory || null,
reason_problems: Array.isArray(p.reasonProblems) ? p.reasonProblems.map(function(x){ return { id:x.id||null, label:x.label||'', category:x.category||null, durationValue:(x.durationValue==null?null:x.durationValue), durationUnit:x.durationUnit||null, durationText:x.durationText||null, frequencyCount:(x.frequencyCount==null?null:x.frequencyCount), frequencyLabel:x.frequencyLabel||null, frequencyText:x.frequencyText||null, onsetText:x.onsetText||null, originalInput:x.originalInput||''}; }) : [],
referring_hospital: p.referringHospital || null, referring_hospital_info: p.referringHospitalInfo || null,
triage: p.triage || null, intake: p.intake || null, records: recToDb(p.records), ultrasound: usToDb(p.ultrasound), rounds: rdToDb(p.rounds), care_team: ctToDb(p.careTeam),
timeline: (p.timeline||[]).map(function(e){ return { label:e.label, at:_toISO(e.at), meta:e.meta||''}; }),
arrival_time: _toISO(p.arrival) || new Date().toISOString(),
discharged_at: _toISO(p.completedAt),
exam_started_at: _toISO(p.examStartedAt), exam_started_by: p.examStartedByDoctorId || null,
exam_wait_min: (typeof p.examWaitMinutes==='number'? p.examWaitMinutes : null),
public_token: p.publicToken || null, track_code: p.trackCode || null,


resus_pref: p.resusPref || null, resus_status: p.resusStatus || null,
resus_recorded_at: _toISO(p.resusRecordedAt), resus_source: p.resusSource || null,
resus_request: (p.resusRequest&&p.resusRequest.pref)?{ pref:p.resusRequest.pref, at:p.resusRequest.at||null }:null, resus_request_dismissed: p.resusRequestDismissed || null,
resus_history: Array.isArray(p.resusHistory) ? p.resusHistory.map(function(h){ return { pref:h.pref||null, source:h.source||null, at:_toISO(h.at), by:h.by||null }; }) : [],
crit_taken_at: _toISO(p.critTakenAt), crit_taken_by: p.critTakenBy || null, crit_taken_uid: p.critTakenUid || null, waiting_on: p.waitingOn || null, stale_keep_until: _toISO(p.staleKeepUntil), ms_roomed_at: _toISO(p.msRoomedAt), ms_doctor_at: _toISO(p.msDoctorAt),
flags: (typeof fgToDb==='function'?fgToDb(p.flags):[]),
ts_sheet: (p.tsSheet&&p.tsSheet.board)?{board:p.tsSheet.board,at:p.tsSheet.at||null}:null, ts_sheet_id: p.tsSheetId||null,
ending: (typeof fvEndingToDb==='function'?fvEndingToDb(p.ending):null),
is_active: !(p.completed===true || p.active===false || p.status==='Discharged'|| p.status==='Admitted'|| p.status==='Euthanized'|| p.status==='Deceased')
};
}
function mapToApp(r){ return fxCleanPatient(_fxMapToApp(r)); }
function _fxMapToApp(r){
const full=(r.patient_name||'').trim();
const arrival = r.arrival_time ? new Date(r.arrival_time) : new Date();
const completedAt = r.discharged_at ? new Date(r.discharged_at) : null;
return {
id:r.id, hid:r.visit_code || ('SH-'+String(r.id).slice(0,4)), tenant:r.tenant_id,
name: full.split(/\s+/)[0]||'', last: full.split(/\s+/).slice(1).join(' '),
owner:r.owner_name||'', ownerPhone:r.phone_number||'',
species:r.species||'', breed:r.breed||'', age:r.age||'', birthday:r.birthday||'', ageEstimated:!!r.age_estimated, ageDisplay:r.age_display||'', weight:r.weight||'', weightKg:(typeof r.weight_kg==='number'?r.weight_kg:null), sex:getSexDisplayLabel(r.sex)||'',
arrivalType:r.arrival_type||'', prio:r.priority||3, status:r.status||'Waiting',
room:r.room_id||'Lobby', doctor:r.doctor_id||'unassigned', liaison:r.liaison_id||null,
reason:r.reason_for_visit||'', reasonId:r.reason_id||null, reasonCategory:r.reason_category||null, reasonProblems: Array.isArray(r.reason_problems)? r.reason_problems : [], referringHospital:r.referring_hospital||'', referringHospitalInfo:r.referring_hospital_info||null,
triage:r.triage||null, intake:r.intake||null, records:recToApp(r.records), ultrasound:usToApp(r.ultrasound), rounds:rdToApp(r.rounds), careTeam:ctToApp(r.care_team),
timeline:(r.timeline||[]).map(function(e){ return { label:e.label, at:e.at? new Date(e.at): new Date(), meta:e.meta||''}; }),
arrival:arrival, completed:!r.is_active, active:r.is_active, completedAt:completedAt, critTakenAt: r.crit_taken_at? new Date(r.crit_taken_at): null, critTakenBy: r.crit_taken_by||null, critTakenUid: r.crit_taken_uid||null, waitingOn: (r.waiting_on&&r.waiting_on.text)?r.waiting_on:null, staleKeepUntil: r.stale_keep_until?new Date(r.stale_keep_until):null, msRoomedAt: r.ms_roomed_at?new Date(r.ms_roomed_at):null, msDoctorAt: r.ms_doctor_at?new Date(r.ms_doctor_at):null, viewing: r.viewing||null, lastBy: r.last_by||null, lastByUid: r.last_by_uid||null, lastAt: r.last_at||null,
examStartedAt: r.exam_started_at? new Date(r.exam_started_at): null, examStartedByDoctorId: r.exam_started_by||null, examWaitMinutes: (typeof r.exam_wait_min==='number'? r.exam_wait_min : null),
totalMin: completedAt ? Math.round((completedAt-arrival)/60000) : undefined, publicToken:r.public_token||null, trackCode:r.track_code||null, admitRequest:(r.admit_request&&r.admit_request.at)?r.admit_request:null, orStatus:(r.or_status&&r.or_status.case)?r.or_status:null, ending:(r.ending&&r.ending.type)?r.ending:null, consentForm:(r.consent_form&&r.consent_form.status)?r.consent_form:null, tsSheet:(r.ts_sheet&&r.ts_sheet.board)?{board:r.ts_sheet.board,at:r.ts_sheet.at||null}:null, tsSheetId:r.ts_sheet_id||null, flags:(typeof fgToApp==='function'?fgToApp(r.flags):[]),
resusPref:r.resus_pref||null, resusStatus:r.resus_status||'not_selected', resusRecordedAt:r.resus_recorded_at?new Date(r.resus_recorded_at):null, resusSource:r.resus_source||null, resusHistory:Array.isArray(r.resus_history)?r.resus_history.map(function(h){ return { pref:h.pref||null, source:h.source||null, at:h.at?new Date(h.at):null, by:h.by||null }; }):[], resusRequest:(r.resus_request&&r.resus_request.pref)?{ pref:r.resus_request.pref, at:r.resus_request.at||null }:null, resusRequestDismissed:r.resus_request_dismissed||null, resusConfirmedBy:r.resus_confirmed_by||null, resusConfirmedAt:r.resus_confirmed_at?new Date(r.resus_confirmed_at):null, tags:[]
};
}
function mapSafeToApp(r){ return fxCleanPatient(_fxMapSafeToApp(r)); }
function _fxMapSafeToApp(r){
const full=(r.patient_name||'').trim();
return { id:r.id||r.public_token, name: full.split(/\s+/)[0]||'', last: full.split(/\s+/).slice(1).join(' '),
species:r.species||'', breed:r.breed||'', age:r.age||'', birthday:r.birthday||'', ageEstimated:!!r.age_estimated, prio:r.prio||r.priority||3, status:r.status||'Waiting',
room:r.room_id||'Lobby', doctor:r.doctor_id||'unassigned', liaison:null,
arrival:r.arrival_time? new Date(r.arrival_time): new Date(), active:r.is_active!==false, completed:r.is_active===false,
timeline:(r.timeline||[]).map(function(e){ return {label:e.label, at:e.at?new Date(e.at):new Date(), meta:''}; }), tags:[] };
}

const Backend = {
mode:'staff', channel:null, conn:'connecting', _poll:null, _lastRows:null,
setConn:function(state){
if(Backend.conn!==state) Backend._connSince=Date.now(); Backend.conn = state;
const map = { live:['Live','var(--s-admitted)'], connecting:['Connecting…','var(--s-admitted)'],
reconnecting:['Reconnecting…','var(--amber)'], offline:['Offline','#8A8FA0'], error:['Sync error','var(--priority-p1)'] };
const cfg = map[state] || map.live;
['connBadge','connBadgeCl'].forEach(function(id){
const el=document.getElementById(id); if(!el) return;
const label = (id==='connBadgeCl'&& state==='live') ?'Live · Updating': cfg[0];
el.innerHTML ='<span class="dot"></span>'+label; el.style.color = cfg[1];
const dot=el.querySelector('.dot'); if(dot){ dot.style.background=cfg[1]; dot.style.boxShadow='0 0 10px '+cfg[1]; }
});
},
init: async function(){
Backend.mode =/[?&](display|tv|lobby)=?/.test(location.search) ?'lobby':'staff';
if(!DB){ Backend.setConn('error'); return; }
Backend.setConn('connecting');
if(Backend.mode==='lobby'){   /* PVX-N149: the lobby screen signs in (its own account), then shows the Client Display */
  if(!AUTH){ return Backend.lobbyStart(); }
  if(Backend._authWired) return; Backend._authWired=true;
  AUTH.onAuthStateChanged(function(user){ if(user){ const ov=document.getElementById('sbLogin'); if(ov) sbFinishLogin(ov); if(!Backend._lobbyOn){ Backend._lobbyOn=true; Backend.lobbyStart(); } }
    else { Backend._lobbyOn=false; ['unsubAlertLobby','unsubPubLobby'].forEach(function(k){ if(Backend[k]){ try{ Backend[k](); }catch(e){} Backend[k]=null; } }); PATIENTS=[]; try{ renderClient(); }catch(e){} showLogin(); } });
  return; }


if(!AUTH){ showLogin(); return; }
if(Backend._authWired) return;
Backend._authWired = true;
AUTH.onAuthStateChanged(async function(user){
if(user&&pvxIsLobbyAccount(user)){ pvxLobbyAccountCard(user); return; }   /* PVX-N149: the lobby account never opens the staff board */
if(user){
  // The original Pravix sign-in is the only password entry surface.
  // Before staff subscriptions start, provision the approved UID from the
  // temporary, verified-email Firebase Security Rules bootstrap.
  if(!(await pvxActivateApprovedStaffMember(user))){
    try{ await AUTH.signOut(); }catch(_){}
    return;
  }
  /* PVX-N155: return to the page that asked for sign-in (a path on this site only) */ try{ var pvxNext=new URLSearchParams(location.search).get('next'); if(pvxNext&&/^\/(?![\/\\])[\w\-\/.#=&%?]*$/.test(pvxNext)){ location.replace(pvxNext); return; } }catch(e){}
  pvxLobbyAccountCard(null); try{ CURRENT_USER = userDisplayName(user); }catch(e){} try{ usApplyRoleForUser(user); }catch(e){} const ov=document.getElementById('sbLogin'); if(ov){ sbFinishLogin(ov); } Backend.loadAndSubscribe(); }
else { pvxClearPrivateLocalState(); pvxLobbyAccountCard(null); showLogin(); }
});
},
loadShifts: async function(){
try{
const snap = await DB.collection('shifts').doc(TENANT_ID).get();
const a = snap.exists ? ((typeof _shiftsForToday==='function') ? _shiftsForToday(snap.data()) : snap.data().assignments) : null;
if(a && typeof shiftAssign!=='undefined'){
Object.keys(shiftAssign).forEach(function(k){ shiftAssign[k]=null; });
Object.assign(shiftAssign, a);
if(typeof applyShiftColors==='function') applyShiftColors();
}
}catch(e){}
},
loadAlert: async function(){
try{
const snap = await DB.collection('alerts').doc(TENANT_ID).get();
const row = snap.exists ? snap.data() : null;
currentAlert = (row && row.active) ? row : null;
}catch(e){}
try{ if(typeof renderAlert==='function') renderAlert(); }catch(e){}
},
lobbyLoadAlert: async function(){
try{
const snap = await DB.collection('alerts').doc(TENANT_ID).get();
const row = snap.exists ? snap.data() : null;
currentAlert = (row && row.active && row.show_client!==false) ? row : null;
}catch(e){}
},
loadAndSubscribe: async function(){
var pvxFirst=Promise.all([ Backend.refetch(), Backend.loadShifts(), Backend.loadAlert() ]);
await Promise.race([ pvxFirst, new Promise(function(r){ setTimeout(r,4000); }) ]);   /* n249: a stalled first read never holds back the live feed */
if(!Backend._n249Watch){ Backend._n249Watch=true; var pvxT0=Date.now(); setTimeout(function n249Check(){ try{
  if(Backend.mode!=='staff'||!AUTH||!AUTH.currentUser) return;
  if(Backend._liveAt&&Backend._liveAt>=pvxT0) return;   /* the server has answered */
  if(!navigator.onLine){ setTimeout(n249Check,10000); return; }
  if(window.pvxFsRecover) pvxFsRecover('no answer from the server 20 s after sign-in');
}catch(e){} },20000); }
try{ FlowIntakeStore._attach(DB); }catch(e){}
try{ fxLobbySync(); }catch(e){}

Backend._subVisits=function(){   /* n92: one place that (re)starts the live visits feed */
if(Backend.unsubVisits){ try{ Backend.unsubVisits(); }catch(e){} }
window.__rdFeed=1;   /* n273: this is the feed Rounds waits for */
Backend.unsubVisits = fvVisitsListen(function(docs,meta){
if(fvKeepBoard(docs,meta)) return;   /* an empty answer from the local cache never wipes a board that has patients */
if(meta&&meta.real!==undefined?meta.real:(!(meta&&meta.fromCache)||(docs&&docs.length))) Backend._gotVisits=true;   /* n273: every census list answered for real (an empty list from the local cache isn't an answer yet) */
Backend._liveAt=Date.now(); Backend._retry=0;
_persistLock = true;
var pvxKeep=window.fvUnsavedTake?fvUnsavedTake():null;   /* n252 */
PATIENTS = docs.map(function(d){ return mapToApp(Object.assign({ id:d.id }, d.data())); }).concat(PATIENTS.filter(function(p){ return p._demo; }));
Backend._lastRows = fvRowsCopy(PATIENTS);
if(window.fvUnsavedPut) fvUnsavedPut(pvxKeep);   /* n252: what this screen hasn't saved yet stays, and is saved */
Backend._mergeResus();
_persistLock = false;
if(meta&&meta.fromCache) fvConfirmLive(); else Backend.setConn('live');   /* n92c: Firestore sends no second event when only the cache flag changes */
try{ if(typeof scheduleRender==='function'){ scheduleRender(function(){ try{ if(activePatient){ const p=PATIENTS.find(function(x){return x.id===activePatient;}); if(p && typeof fillDrawer==='function') fillDrawer(p); } }catch(e){} }); } else { if(typeof renderAll==='function') renderAll();
try{ if(activePatient){ const p=PATIENTS.find(function(x){return x.id===activePatient;}); if(p && typeof fillDrawer==='function') fillDrawer(p); } }catch(e){} } }catch(e){}
}, function(err){ console.warn('[visits] live feed stopped —',(err&&err.message)||err); Backend.setConn('reconnecting'); fvResubscribeSoon(); });
};
Backend._subVisits();

if(Backend.unsubPub){ try{ Backend.unsubPub(); }catch(e){} }
Backend.unsubPub = DB.collection('pub').where('tenant_id','==',TENANT_ID)
.onSnapshot(function(snap){
Backend._pubResus = {};
snap.docs.forEach(function(d){ const v=d.data(); if(v.resus_pref) Backend._pubResus[d.id]={ pref:v.resus_pref, status:v.resus_status||'client_selected', at:v.resus_recorded_at||null }; });
Backend._mergeResus();
try{ if(typeof scheduleRender==='function'){ scheduleRender(function(){ try{ if(activePatient){ const p=PATIENTS.find(function(x){return x.id===activePatient;}); if(p && typeof fillDrawer==='function') fillDrawer(p); } }catch(e){} }); } else { if(typeof renderAll==='function') renderAll();
try{ if(activePatient){ const p=PATIENTS.find(function(x){return x.id===activePatient;}); if(p && typeof fillDrawer==='function') fillDrawer(p); } }catch(e){} } }catch(e){}
}, function(){});

if(Backend.unsubShifts){ try{ Backend.unsubShifts(); }catch(e){} }
Backend.unsubShifts = DB.collection('shifts').doc(TENANT_ID)
.onSnapshot(function(d){
if(_shiftModalOpen) return;
const a = d.exists ? ((typeof _shiftsForToday==='function') ? _shiftsForToday(d.data()) : d.data().assignments) : null;
if(a && typeof shiftAssign!=='undefined'){
Object.keys(shiftAssign).forEach(function(k){ shiftAssign[k]=null; });
Object.assign(shiftAssign, a);
if(typeof applyShiftColors==='function') applyShiftColors();
if(typeof renderAll==='function') renderAll();
}
}, function(){});

if(Backend.unsubAlert){ try{ Backend.unsubAlert(); }catch(e){} }
Backend.unsubAlert = DB.collection('alerts').doc(TENANT_ID)
.onSnapshot(function(d){ const row=d.exists?d.data():null; currentAlert=(row&&row.active)?row:null; try{ if(typeof renderAlert==='function') renderAlert(); }catch(e){} }, function(){});

if(Backend.unsubMsgs){ try{ Backend.unsubMsgs(); }catch(e){} }
Backend.unsubMsgs = DB.collectionGroup('items')
.onSnapshot(function(snap){
snap.docChanges().forEach(function(ch){
if(ch.type!=='added') return;
const m=ch.doc.data(); if(!m || m.sender!=='client') return;
if(Backend._msgSeen[ch.doc.id]) return; Backend._msgSeen[ch.doc.id]=1;
if(Backend._msgWarm){ return; }
const token = ch.doc.ref.parent.parent ? ch.doc.ref.parent.parent.id : null;
const p = PATIENTS.find(function(x){ return x.publicToken===token; });
const dr=document.getElementById('drawer'); const open = dr && dr.classList.contains('open');
if(p && activePatient===p.id && open){
if(!_commOpen) _unreadMsgs.add(p.id);
loadThread(p); return;
}
if(p){ _unreadMsgs.add(p.id);
try{ notify('New message from family', bcEsc((p.name+' '+(p.last||'')).trim())+' · open to reply', {icon:'info', color:'#0A84FF'}); }catch(e){}
try{ renderTable(); renderBoard(); }catch(e){} }
});
Backend._msgWarm = false;
}, function(){});
},
_pubResus:{}, _msgSeen:{}, _msgWarm:true,
_mergeResus: function(){
try{ PATIENTS.forEach(function(p){ fxResusFromPub(p, Backend._pubResus[p.publicToken]); }); }catch(e){}   /* never straight onto the badge */
},
refetch: async function(){
_persistLock = true;
try{
const docs = await fvVisitsGetServer();   /* n92: never rebuild the board from the local cache */
Backend._gotVisits=true;   /* n272 */
var pvxKeep=window.fvUnsavedTake?fvUnsavedTake():null;   /* n252 */
PATIENTS = docs.map(function(d){ return mapToApp(Object.assign({ id:d.id }, d.data())); }).concat(PATIENTS.filter(function(p){ return p._demo; }));
Backend._lastRows = fvRowsCopy(PATIENTS);   /* n252: the server's copy, taken now (edits during the next read are this screen's) */
if(window.fvUnsavedPut) fvUnsavedPut(pvxKeep);
Backend._liveAt=Date.now();

const pub = await DB.collection('pub').where('tenant_id','==',TENANT_ID).get();
Backend._pubResus = {};
pub.docs.forEach(function(d){ const v=d.data(); if(v.resus_pref) Backend._pubResus[d.id]={ pref:v.resus_pref, status:v.resus_status||'client_selected', at:v.resus_recorded_at||null }; });
Backend._mergeResus();
if(Backend.conn!=='live') Backend.setConn('live');
}catch(e){ console.warn('[visits] refresh failed — keeping the board on screen',(e&&e.message)||e); Backend.setConn('reconnecting'); fvResubscribeSoon(); }
try{ if(typeof renderAll==='function') renderAll(); }catch(e){}
_persistLock = false;
try{ if(activePatient){ const p=PATIENTS.find(function(x){return x.id===activePatient;}); if(p && typeof fillDrawer==='function') fillDrawer(p); } }catch(e){}
},
lobbyStart: async function(){
document.body.classList.add('tv-mode');
if(Backend.unsubAlertLobby){ try{ Backend.unsubAlertLobby(); }catch(e){} }
Backend.unsubAlertLobby = DB.collection('alerts').doc(TENANT_ID)
.onSnapshot(function(d){
const row=d.exists?d.data():null;
currentAlert=(row&&row.active&&row.show_client!==false)?row:null;
try{ renderAlert(); }catch(e){}
}, function(){ Backend.setConn('error'); });

if(Backend.unsubPubLobby){ try{ Backend.unsubPubLobby(); }catch(e){} }
Backend.unsubPubLobby = DB.collection('lobby').where('tenant_id','==',TENANT_ID)
.onSnapshot(async function(snap){
_persistLock = true;
PATIENTS = snap.docs.map(function(d){ return mapSafeToApp(Object.assign({ id:d.id }, d.data())); })
.filter(function(p){ return p.active; });
_persistLock = false;
if(typeof renderClient==='function') renderClient(); else if(typeof renderAll==='function') renderAll();
try{ if(typeof renderAlert==='function') renderAlert(); }catch(e){}
Backend.setConn('live');
}, function(){ Backend.setConn('error'); });
try{ if(typeof switchView==='function') switchView('client'); }catch(e){}
try{ lobbyArmFullscreen(); }catch(e){}
},
lobbyLoad: async function(){ }
};



/* ═════════ VISITS — open visits + the last 30 days, not every visit ever (Oct 2026) ═════════
   Flow listened to every visit ever recorded: fine at first, slower every month. Now three live queries, merged by visit:
     open (is_active) · in the hospital (Admitted / Hospitalized — is_active is false for those) · saved in the last 30 days (last_at).
   The last one needs a composite index (visits: tenant_id ↑ last_at ↑). Until it exists, or if any query is refused, Flow falls
   back to the full list it always used, so nothing goes missing; the console says why. Older visits are read only when needed:
   fvVisitHistory() (Rounds archive) and fvVisitsByName() (flags from a visit more than 30 days ago). */
var FV_RECENT_DAYS=30;
function fvVisitsAll(){ return DB.collection('visits').where('tenant_id','==',TENANT_ID); }
function fvVisitQueries(){ var b=fvVisitsAll(), cut=new Date(Date.now()-FV_RECENT_DAYS*864e5).toISOString();
  return [b.where('is_active','==',true), b.where('status','in',['Admitted','Hospitalized']), b.where('last_at','>=',cut)]; }
function fvMerge(lists){ var seen={}, out=[]; lists.forEach(function(L){ (L||[]).forEach(function(d){ if(!seen[d.id]){ seen[d.id]=1; out.push(d); } }); }); return out; }
function fvVisitsListen(onDocs,onErr,opts){ opts=opts||{};
  var qs=fvVisitQueries(), parts=qs.map(function(){ return null; }), cache=qs.map(function(){ return false; }), subs=[], full=null, dead=false, t=null;
  var rdc=!!window.__rdFeed; window.__rdFeed=0; try{ rdc&&window.rdLoadFeed&&rdLoadFeed(qs.length); }catch(e){}   /* n273: only Flow's own feed (Backend) counts for Rounds' loader */
  function flush(){ t=null; if(dead||full) return; Backend._visitsMode='recent'; onDocs(fvMerge(parts),{fromCache:cache.some(Boolean),real:parts.every(function(x,i){ return !cache[i]||(x&&x.length); })}); }
  function fallback(err){ if(dead||full) return; console.warn('[visits] loading the full list instead —',(err&&err.message)||err);
    subs.forEach(function(u){ try{ u(); }catch(e){} }); subs=[]; Backend._visitsMode='all'; try{ rdc&&window.rdLoadFeed&&rdLoadFeed(1); }catch(e){}
    full=fvVisitsAll().onSnapshot(opts,function(s){ try{ rdc&&window.rdLoadPart&&rdLoadPart(0,!!s.metadata.fromCache,s.docs.length); }catch(e){} onDocs(s.docs,{fromCache:!!s.metadata.fromCache}); },onErr||function(){}); }
  qs.forEach(function(q,i){ subs.push(q.onSnapshot(opts,function(s){ parts[i]=s.docs; cache[i]=!!s.metadata.fromCache; try{ rdc&&window.rdLoadPart&&rdLoadPart(i,cache[i],s.docs.length); }catch(e){}
      if(parts.every(function(x){ return x!==null; })&&!t) t=setTimeout(flush,0); },   /* one change seen by two queries (a discharge) lands as one update */
    function(err){ fallback(err); })); });
  return function(){ dead=true; if(t) clearTimeout(t); subs.forEach(function(u){ try{ u(); }catch(e){} }); if(full) try{ full(); }catch(e){} }; }
function fvVisitsGet(){ return Promise.all(fvVisitQueries().map(function(q){ return q.get(); })).then(function(S){ Backend._visitsMode='recent'; return fvMerge(S.map(function(s){ return s.docs; })); })
  .catch(function(err){ console.warn('[visits] loading the full list instead —',(err&&err.message)||err); Backend._visitsMode='all'; return fvVisitsAll().get().then(function(s){ return s.docs; }); }); }
/* n92 — live connection guard (Safari / sleeping iPads / flaky Wi-Fi).
   The board is only ever replaced by an answer from the server. Cached answers that would empty it are ignored; a feed that errors
   restarts itself (2 s, 4 s … 30 s); waking the screen or coming back online re-checks with the server; the capsule says when it is not live. */
function fvVisitsGetServer(){ var o={source:'server'};
  return Promise.all(fvVisitQueries().map(function(q){ return q.get(o); })).then(function(S){ Backend._visitsMode='recent'; return fvMerge(S.map(function(s){ return s.docs; })); })
  .catch(function(err){ if(err&&/unavailable|offline|network/i.test((err.code||'')+' '+(err.message||''))) throw err;
    return fvVisitsAll().get(o).then(function(s){ Backend._visitsMode='all'; return s.docs; }); }); }
function fvKeepBoard(docs,meta){
  try{ if(!meta||!meta.fromCache||(docs&&docs.length)) return false;
    var have=PATIENTS.some(function(p){ return p&&!p._demo; }); if(!have) return false;
    console.warn('[visits] ignored an empty cached update — keeping the board'); fvConfirmLive(); return true; }catch(e){ return false; } }
var _fvConfT=null;
function fvConfirmLive(){ if(_fvConfT) return; _fvConfT=setTimeout(function(){ _fvConfT=null;
  fvVisitsAll().limit(1).get({source:'server'}).then(function(s){ Backend._liveAt=Date.now(); Backend._retry=0; if(!Backend._gotVisits){ if(!s||!s.docs||!s.docs.length){ Backend._gotVisits=true; try{ renderRounds(true); }catch(e){} } else if(!Backend._n273fetch){ Backend._n273fetch=1; Backend.refetch(); } } if(Backend.conn!=='live') Backend.setConn('live'); })
  .catch(function(){ Backend.setConn('reconnecting'); fvResubscribeSoon(); }); },400); }
var _fvRetryT=null;
function fvResubscribeSoon(){ if(_fvRetryT) return; var n=Backend._retry=(Backend._retry||0)+1, wait=Math.min(30000,1000*Math.pow(2,n));
  _fvRetryT=setTimeout(function(){ _fvRetryT=null; if(!navigator.onLine){ fvResubscribeSoon(); return; }
    try{ if(Backend._subVisits) Backend._subVisits(); Backend.refetch(); }catch(e){} },wait); }
try{(function(){ var hidAt=0;
  function wake(){ try{ if(Backend.mode!=='staff'||!Backend._subVisits) return; if(!AUTH||!AUTH.currentUser) return;
    Backend._subVisits(); Backend.refetch(); }catch(e){} }
  document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='hidden'){ hidAt=Date.now(); return; } if(hidAt&&Date.now()-hidAt>20000) wake(); hidAt=0; });
  window.addEventListener('pageshow',function(e){ if(e&&e.persisted) wake(); });   /* Safari back/forward cache */
  setInterval(function(){ try{ if(Backend.mode==='staff'&&Backend.conn!=='live'&&navigator.onLine&&Backend._subVisits&&!_fvRetryT) fvConfirmLive(); }catch(e){} },15000);   /* n92c: a cheap server check, not a full re-subscribe */
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,7487)}
var _fvHist=null;
function fvVisitHistory(){ if(_fvHist&&Date.now()-_fvHist.at<10*60000) return _fvHist.p;
  var p=fvVisitsAll().get().then(function(s){ return s.docs.map(function(d){ return mapToApp(Object.assign({id:d.id},d.data())); }); }); _fvHist={at:Date.now(),p:p}; p.catch(function(){ _fvHist=null; }); return p; }
function fvVisitsByName(full){ var n=String(full||'').trim().replace(/\s+/g,' '); if(!n) return Promise.resolve([]);
  var tc=n.toLowerCase().replace(/(^|[\s'-])(\S)/g,function(m,a,b){ return a+b.toUpperCase(); }), v=[n,tc,n.toUpperCase(),n.toLowerCase()].filter(function(x,i,A){ return A.indexOf(x)===i; });
  return fvVisitsAll().where('patient_name','in',v).get().then(function(s){ return s.docs.map(function(d){ return mapToApp(Object.assign({id:d.id},d.data())); }); }); }

function loadState(){ try{ Backend.init(); }catch(e){ if(SB) Backend.setConn('error'); } }




/* Oct 2026 — a copy, never the live objects: triage / intake are edited in place, and a live reference made every later change invisible */
function fvRowsCopy(list){ return (list||[]).map(function(p){ try{ return JSON.parse(JSON.stringify(mapToDb(p))); }catch(e){ return mapToDb(p); } }); }
function pvxPersistEvt(state,at){ try{ window.dispatchEvent(new CustomEvent('pvx:persist',{detail:{state:state,at:at}})); }catch(e){} }   /* PVX-N148 */
function persist(){
if(_persistLock) return;
if(Backend.mode!=='staff'|| !DB){ pvxPersistEvt('off',Date.now()); return; }   /* PVX-N148 */

const LIVE = PATIENTS.filter(function(p){ return !p._demo; });
LIVE.forEach(function(p){ if(!p.publicToken) p.publicToken=genToken(); if(!p.trackCode) p.trackCode=genTrackCode(); });
const rows = LIVE.map(mapToDb);
const prev = {}; (Backend._lastRows||[]).forEach(function(r){ prev[r.id]=JSON.stringify(r); });
const changed = LIVE.filter(function(p,i){ return prev[rows[i].id] !== JSON.stringify(rows[i]); });
if(!changed.length){ pvxPersistEvt('idle',Date.now()); return; }   /* PVX-N148: nothing waiting = everything is on the server */
clearTimeout(persist._t);
persist._t = setTimeout(async function(){
const pvxAt=Date.now();   /* PVX-N148: what this write covers */
try{
const batch = DB.batch();
changed.forEach(function(p){
if(typeof fvSaveVisit==='function') fvSaveVisit(batch,p,prev); else batch.set(DB.collection('visits').doc(String(p.id)), mapToDb(p));
batch.set(DB.collection('pub').doc(p.publicToken), safeProjection(p), { merge:true });
fxLobbyWrite(batch,p);
if(typeof fxCodesSync==='function') fxCodesSync([p],true);   /* n118: codes/{CODE}-{pet name}, its own batch (codes_n118.js) */
});
try{ await batch.commit(); }catch(err){ changed.forEach(function(p){ delete _fxLobby[String(p.id)]; }); throw err; /* Never rewrite a potentially stale entire patient record after a failed batch. */ }
Backend._lastRows = fvRowsCopy(LIVE);
if(Backend.conn!=='live') Backend.setConn('live');
pvxPersistEvt('saved',pvxAt);   /* PVX-N148: the server confirmed */
}catch(e){ Backend.setConn('error'); pvxPersistEvt('error',pvxAt); }
}, 250);
}




function showLogin(msg){
var existing=document.getElementById('sbLogin');
var pvxNoteInfo=false; if(!msg&&PVX_AUTH_NOTE){ msg=PVX_AUTH_NOTE; pvxNoteInfo=PVX_AUTH_INFO; PVX_AUTH_NOTE=''; }   /* PVX-N369 */
if(existing){ if(msg){ var e0=existing.querySelector('#sbErr'); if(e0){ e0.textContent=msg; pvxAuthTone(e0,pvxNoteInfo); } var b0=existing.querySelector('#sbBtn'); if(b0&&b0.disabled&&!b0.classList.contains('signed')){ b0.disabled=false; b0.textContent='Sign in'; } } return; }
var ov=document.createElement('div'); ov.id='sbLogin';
ov.setAttribute('role','dialog'); ov.setAttribute('aria-modal','true'); ov.setAttribute('aria-label','Sign in to Pravix');
ov.innerHTML=`<div class="login-wrap"><form class="card" id="sbLoginForm" novalidate><div class="brand"><img class="pravix-logo-img logo-lite" src="assets/img/pravix-logo-lite.png" alt="Pravix"><img class="pravix-logo-img logo-drk" src="assets/img/pravix-logo-drk.png" alt="Pravix"><div class="product">Shoreline Patient Flow</div><div class="secure-line"><svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="3"></rect><path d="M8 10V7a4 4 0 0 1 8 0v3"></path></svg>Secure sign in</div></div><div class="heading"><h1>${Backend.mode==='lobby'?'Lobby screen':'Sign in to Pravix'}</h1><p id="sbLead">${Backend.mode==='lobby'?'Sign in with the lobby screen account to show the waiting-room display.':'Sign in with your own account.'}</p></div><div class="form-stack"><label class="field-label" for="sbEmail">Email</label><div class="field"><div class="lock-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5.5" width="17" height="13" rx="3"></rect><path d="m5.5 8 6.5 5 6.5-5"></path></svg></div><input id="sbEmail" type="email" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="name@vca.com" /></div><label class="field-label" for="sbPass" style="margin-top:10px">Password</label><div class="field"><div class="lock-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="10" width="14" height="10" rx="3"></rect><path d="M8 10V7a4 4 0 0 1 8 0v3"></path></svg></div><input id="sbPass" type="password" autocomplete="current-password" placeholder="Enter password" /><button class="reveal" id="sbReveal" type="button" aria-label="Show password"><svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z"></path><circle cx="12" cy="12" r="2.5"></circle></svg></button></div><div class="caps-hint" id="sbCaps">Caps Lock is on</div><div class="error" id="sbErr" role="status" style="height:auto;min-height:23px"></div><button type="button" id="sbForgot" style="display:block;margin:2px auto 12px;background:none;border:none;color:var(--accent);font:inherit;font-size:0.75rem;font-weight:600;cursor:pointer;">Forgot password?</button><button class="continue is-inactive" id="sbBtn" type="submit">Sign in</button></div></form><div class="page-foot"><b>VCA Shoreline</b> · Protected Pravix Workspace</div></div>`;
document.body.appendChild(ov);
document.body.classList.add('sb-locked');
document.querySelectorAll('.app, #mesh').forEach(function(el){ try{ el.setAttribute('inert',''); }catch(e){} });
var form=ov.querySelector('#sbLoginForm'), email=ov.querySelector('#sbEmail'), password=ov.querySelector('#sbPass'),
reveal=ov.querySelector('#sbReveal'), btn=ov.querySelector('#sbBtn'), error=ov.querySelector('#sbErr'),
card=ov.querySelector('.card'), loginWrap=ov.querySelector('.login-wrap'), capsHint=ov.querySelector('#sbCaps'),
emailField=email.closest('.field'), passwordField=password.closest('.field');
if(msg && error){ error.textContent=msg; pvxAuthTone(error,pvxNoteInfo); }   /* PVX-N369 */
function updateButtonState(){ var ready=email.value.trim() && password.value.trim(); btn.classList.toggle('is-inactive', !ready); }
reveal.addEventListener('click', function(){ var showing=password.type==='text'; password.type=showing?'password':'text'; reveal.setAttribute('aria-label', showing?'Show password':'Hide password'); password.focus(); });
[email,password].forEach(function(el){ el.addEventListener('input', function(){ if(error.textContent) error.textContent=''; updateButtonState(); }); });
var forgot=ov.querySelector('#sbForgot');
if(forgot){ forgot.addEventListener('click', async function(){
var em=email.value.trim();
if(!em){ error.textContent='Enter your email above, then choose Forgot password.'; shake(emailField); email.focus(); return; }
forgot.disabled=true;
try{ await AUTH.sendPasswordResetEmail(em); error.textContent='Reset link sent to '+em+'. Check your inbox and spam.'; }
catch(e2){ error.textContent='Could not send a reset email — check the address and try again.'; }
forgot.disabled=false;
}); }
function capsCheck(e){ if(typeof e.getModifierState==='function') capsHint.classList.toggle('show', e.getModifierState('CapsLock')); }
password.addEventListener('keydown', capsCheck); password.addEventListener('keyup', capsCheck);
password.addEventListener('blur', function(){ capsHint.classList.remove('show'); });
email.addEventListener('keydown', function(e){ if(e.key==='Enter'){ e.preventDefault(); password.focus(); } });
password.addEventListener('keydown', function(e){ if(e.key==='Enter'&& email.value.trim() && password.value.trim()){ e.preventDefault(); form.requestSubmit(); } });
[emailField,passwordField].forEach(function(f){ f.addEventListener('animationend', function(){ f.classList.remove('error-shake'); }); });
card.addEventListener('pointermove', function(e){ var r=card.getBoundingClientRect(); card.style.setProperty('--mx', ((e.clientX-r.left)/r.width*100)+'%'); card.style.setProperty('--my', ((e.clientY-r.top)/r.height*100)+'%'); });
card.addEventListener('pointerleave', function(){ card.style.setProperty('--mx','50%'); card.style.setProperty('--my','18%'); });
function shake(field){ field.classList.remove('error-shake'); void field.offsetWidth; field.classList.add('error-shake'); }
form.addEventListener('submit', async function(e){
e.preventDefault();
if(!email.value.trim()){ error.textContent='Enter your email address.'; shake(emailField); email.focus(); return; }
if(!password.value.trim()){ error.textContent='Enter your password.'; shake(passwordField); password.focus(); return; }
error.textContent=''; btn.disabled=true; btn.classList.remove('signed'); btn.innerHTML='Signing in <span class="signin-progress" aria-hidden="true"></span>';
try{


await AUTH.signInWithEmailAndPassword(email.value.trim(), password.value);

}catch(err){
var wrong = err && (err.code==='auth/wrong-password'||err.code==='auth/invalid-credential'||err.code==='auth/user-not-found'||err.code==='auth/invalid-login-credentials'||err.code==='auth/invalid-email');
error.textContent = wrong ?'Incorrect email or password. Please try again.':'Connection problem. Try again.';
shake(passwordField); btn.disabled=false; btn.classList.remove('signed'); btn.textContent='Sign in';
try{ password.select(); }catch(e2){} updateButtonState();
}
});
updateButtonState();
setTimeout(function(){ try{ email.focus(); }catch(e){} }, 250);
}

function sbFinishLogin(ov){
try{ var btn=ov.querySelector('#sbBtn'), wrap=ov.querySelector('.login-wrap');
if(btn){ btn.disabled=true; btn.classList.add('signed'); btn.innerHTML='Signed in <span class="checkmark" aria-hidden="true"></span>'; }
if(wrap) wrap.classList.add('success'); }catch(e){}
setTimeout(function(){ try{ ov.remove(); }catch(e){}
document.body.classList.remove('sb-locked');
document.querySelectorAll('.app, #mesh').forEach(function(el){ try{ el.removeAttribute('inert'); }catch(e){} });
}, 480);
}

try{if(typeof window!=='undefined'&& window.addEventListener){
window.addEventListener('offline', function(){ Backend.setConn('offline'); });
window.addEventListener('online',  function(){ if(Backend.mode==='staff'){ Backend.setConn('reconnecting'); Backend.refetch(); } });
}
}catch(__e){window.__n333Skip&&__n333Skip(__e,7607)}



let filters = {status:null, prio:null, doctor:null, liaison:null};
 
const HOSP_TZ = (function(){ try{ return (window.Pravix && Pravix.getHospitalSettings) ? (Pravix.getHospitalSettings().timezone||'America/New_York') :'America/New_York'; }catch(e){ return'America/New_York'; } })();
let _hospFmt=null;   /* built once (it was built per call — the slowest part of every render) */
function _hospDayKey(d){ try{ if(!_hospFmt) _hospFmt=new Intl.DateTimeFormat('en-CA',{timeZone:HOSP_TZ,year:'numeric',month:'2-digit',day:'2-digit'}); return _hospFmt.format(new Date(d)); }catch(e){ return new Date(d).toDateString(); } }



function isTodayHosp(d){ return d ? _hospDayKey(d)===_hospDayKey(new Date()) : false; }





let _hospDayNow = _hospDayKey(new Date());
function checkHospDayRollover(){
const k=_hospDayKey(new Date());
if(k!==_hospDayNow){ _hospDayNow=k; try{ if(typeof renderAll==='function') renderAll(); }catch(e){} }
}
try{setInterval(checkHospDayRollover, 30000);
}catch(__e){window.__n333Skip&&__n333Skip(__e,7633)}
function completedTodayCount(status){ return PATIENTS.filter(p=>p.status===status && p.completedAt && isTodayHosp(p.completedAt)).length; }
let searchQ ='';
let activePatient = null;
let _tlFreshOpen=false;
let triExpanded = false;
let recExpanded = false;
let activeLoc = null;
let currentView ='dashboard';



function initials(p){const a=(p.name||'').trim()[0]||'';const b=(p.last||'').trim()[0]||'';return bcEsc((a+b).toUpperCase());}
function spCls(p){return p.species==='Feline'?'sp-fel':'sp-can';}
function spTag(p){return p.species==='Feline'?'FEL':'CAN';}
 
function pmInitial(p){ return bcEsc(((p&&p.name?String(p.name):'').trim()[0]||'?').toUpperCase()); }
function speciesCode(p){ if(!p||!p.species) return''; const s=String(p.species).trim().toLowerCase();
const map={feline:'FEL',cat:'FEL',canine:'CAN',dog:'CAN',avian:'AVI',bird:'AVI',reptile:'REP',rabbit:'RAB',exotic:'EXO',other:'EXO'};
return map[s]||'OTH'; }
function monoInner(p){ const sp=speciesCode(p); return'<span class="pm-mono" aria-hidden="true"><span class="pm-init">'+pmInitial(p)+'</span>'+(sp?'<span class="pm-sp">'+sp+'</span>':'')+'</span>'; }


function mono(p,variant,css){
if(!variant) return`<div class="pt-emoji ${spCls(p)}">${initials(p)}<span class="sp-tag">${spTag(p)}</span></div>`;
const pc=PRIO_CLR[p.prio]||PRIO_CLR[3];
return`<div class="pt-emoji ${variant} priority-p${p.prio} ${spCls(p)}" style="${css?css+';':''}--gc:${pc.c};--gcrgb:${pc.rgb}">${monoInner(p)}</div>`;
}
function waitMinutes(p){return Math.round((now - p.arrival)/60000);}

function roomSince(p){
if(p.roomSince) return p.roomSince;
const moves=(p.timeline||[]).filter(e=>/moved (to|from).*room|moved to room|moved to/i.test(e.label));
if(moves.length) return moves[moves.length-1].at;
return p.arrival;
}
function roomMinutes(p){return Math.max(0, Math.round((now - roomSince(p))/60000));}
function fmtWait(min){ min=Math.max(0,Math.round(min)); if(min<60) return min+'m'; const h=Math.floor(min/60),m=min%60; return m? h+'h '+m+'m': h+'h'; }
function fmtTime(d){let h=d.getHours(),m=d.getMinutes();const ap=h>=12?'PM':'AM';h=h%12||12;return h+':'+String(m).padStart(2,'0')+' '+ap;}
function docAv(id){const d=doc(id);return`<span class="dav" style="--dav-accent:${d.color}">${d.initials}</span>`;}
/* n333: Flow only */
function statusPill(s){return`<span class="pill st-${s.toLowerCase()}"><span class="d"></span>${s}</span>`;}
function eventColor(label){
for(const s of STAGE_ORDER){ if(STATUSES[s] && label.toLowerCase().includes(s.toLowerCase())) return STATUSES[s].color; }
if(/doctor|liaison/i.test(label)) return'var(--accent)';
if(/checked in|arriv/i.test(label)) return STATUSES.Waiting.color;
if(/discharg/i.test(label)) return STATUSES.Discharged.color;
return'var(--accent)';
}
function isActive(p){return !(p.completed===true || p.active===false || p.status==='Discharged'|| p.status==='Admitted'|| p.status==='Euthanized'|| p.status==='Deceased');}
function isCompleted(p){return p.status==='Discharged'|| p.status==='Admitted'|| p.status==='Euthanized'|| p.status==='Deceased';}

function toast(msg){const t=document.getElementById('toast');document.getElementById('toastMsg').textContent=msg;t.classList.add('show');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('show'),2600);}

 
const NOTE_ICONS = {
move:'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>',
doctor:'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M5 21v-1a7 7 0 0 1 14 0v1"/></svg>',
liaison:'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.4"/><path d="M2.5 20v-1a6 6 0 0 1 9.5-4"/><path d="M16 4a4 4 0 0 1 0 7.5"/></svg>',
discharge:'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
room:'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-6 9 6v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21V12h6v9"/></svg>',
info:'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>',
check:'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12l5 5L20 6"/></svg>'
};
function notify(title, sub, opts){
opts=opts||{};
const wrap=document.getElementById('notes'); if(!wrap) return;
const el=document.createElement('div'); el.className='note';
el.innerHTML=`<div class="n-ic" style="background:${opts.color||'var(--accent)'}">${NOTE_ICONS[opts.icon]||NOTE_ICONS.info}</div>
    <div class="n-body"><div class="n-title">${title}</div>${sub?`<div class="n-sub">${sub}</div>`:''}</div>
    <div class="n-time">now</div>`;
wrap.appendChild(el);
RAF ? RAF(()=>el.classList.add('show')) : el.classList.add('show');
if(opts.sticky){ el.setAttribute('role','alert'); el.classList.add('sticky'); const x=document.createElement('button'); x.type='button'; x.className='n-x'; x.setAttribute('aria-label','Dismiss'); x.innerHTML=(window.PVX_GI?PVX_GI.xmark:'×');
  x.onclick=()=>{ el.classList.add('hide'); setTimeout(()=>el.remove(),480); }; el.appendChild(x); }   /* PVX-N197: a failure waits to be read */
else setTimeout(()=>{ el.classList.add('hide'); setTimeout(()=>el.remove(),480); }, opts.dur||4200);
while(wrap.children.length>4){ const old=[...wrap.children].find(n=>!n.classList.contains('sticky'))||wrap.firstChild; old.remove(); }   /* PVX-N197: the oldest routine message goes first */
}



let ddOpen=null;
function createDropdown({items, selectedId=null, placeholder='Select', searchPlaceholder='Search…', variant='', onSelect, label=''}){
const lid='pvxdd'+(createDropdown.n=(createDropdown.n||0)+1);   /* PVX-N205 */
const field=label||String(placeholder).replace(/^(Assign|Add|Select)\s+(an?\s+)?/i,'').replace(/^All\s+/i,'Filter by ').replace(/^./,c=>c.toUpperCase());
const root=document.createElement('div');
root.className='dd'+(variant==='compact'?' dd-compact':'');
let sel=selectedId, hl=-1, q='';
const chev='<span class="chev"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg></span>';
const searchIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>';
const avatar=d=> d.badge ? d.badge
: d.initials ?`<span class="dd-av">${d.initials}</span>`
:`<span class="dd-av dd-av-dot" style="background:${d.color}"></span>`;
root.innerHTML=`
    <button type="button" class="dd-trigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="${lid}"></button>
    <div class="dd-panel" role="presentation">
      <div class="dd-search">${searchIcon}<input type="text" placeholder="${searchPlaceholder}" aria-label="${String(searchPlaceholder||'Search').replace(/…$/,'')}" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="${lid}"/></div>
      <div class="dd-list" role="listbox" id="${lid}" aria-label="${field}"></div>
    </div>`;
const trigger=root.querySelector('.dd-trigger');
const panel=root.querySelector('.dd-panel');
const input=root.querySelector('.dd-search input');
const list=root.querySelector('.dd-list');
const selItem=()=>items.find(i=>i.id===sel);
function renderTrigger(){
const d=selItem();
trigger.innerHTML = d
?`${avatar(d)}<span class="dd-name">${d.name}</span>${chev}`
:`<span class="dd-placeholder">${placeholder}</span>${chev}`;
trigger.setAttribute('aria-label', field+': '+(d?String(d.name).replace(/<[^>]*>/g,''):'none'));
}
const matches=()=>{const t=q.trim().toLowerCase();return t?items.filter(i=>i.name.toLowerCase().includes(t)):items;};
function renderList(){
const ms=matches();
if(!ms.length){list.innerHTML='<div class="dd-empty">No doctors found</div>';return;}
list.innerHTML=ms.map((i,idx)=>`
      <div class="dd-opt ${i.id===sel?'sel':''} ${idx===hl?'hl':''}" data-id="${i.id}" role="option" id="${lid}-o${idx}" aria-selected="${i.id===sel}">
        ${avatar(i)}<span class="dd-name">${i.name}</span>
        <span class="dd-check"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="19 7 9.5 17 5 12.5"/></svg></span>
      </div>`).join('');
list.querySelectorAll('.dd-opt').forEach(o=>o.onclick=()=>choose(o.dataset.id));
if(hl>=0&&ms[hl]) input.setAttribute('aria-activedescendant',lid+'-o'+hl); else input.removeAttribute('aria-activedescendant');
}
function choose(id){sel=id;renderTrigger();close();if(onSelect)onSelect(id);}

function reposition(){
const r=trigger.getBoundingClientRect();
panel.style.position='fixed'; panel.style.zIndex='1000'; panel.style.right='auto';
panel.style.width=r.width+'px'; panel.style.left=r.left+'px'; panel.style.top=(r.bottom+6)+'px';
const pw=panel.offsetWidth, ph=panel.offsetHeight, vw=innerWidth, vh=innerHeight, M=8;
let left=Math.max(M, Math.min(r.left, vw-M-pw));
let top=r.bottom+6;
if(top+ph>vh-M){ const above=r.top-6-ph; top = above>=M ? above : Math.max(M, vh-M-ph); }
panel.style.left=left+'px'; panel.style.top=top+'px';
}
function open(){
if(ddOpen && ddOpen.close!==close) ddOpen.close();
document.body.appendChild(panel);
root.classList.add('open'); panel.classList.add('open'); trigger.setAttribute('aria-expanded','true');
q='';input.value='';hl=-1;renderList();
reposition();
window.addEventListener('scroll', reposition, true);
window.addEventListener('resize', reposition);
ddOpen={close, root, panel};
setTimeout(()=>input.focus(),50);
}
function close(){
window.removeEventListener('scroll', reposition, true);
window.removeEventListener('resize', reposition);
panel.classList.remove('open'); root.classList.remove('open'); trigger.setAttribute('aria-expanded','false');
panel.style.position=panel.style.top=panel.style.left=panel.style.right=panel.style.width=panel.style.zIndex='';
if(panel.parentNode!==root) root.appendChild(panel);
if(ddOpen && ddOpen.close===close) ddOpen=null;
}
trigger.onclick=e=>{e.stopPropagation();root.classList.contains('open')?close():open();};
input.addEventListener('input',()=>{q=input.value;hl=-1;renderList();});
input.addEventListener('keydown',e=>{
const ms=matches();
if(e.key==='ArrowDown'){e.preventDefault();hl=Math.min(ms.length-1,hl+1);renderList();scrollHl();}
else if(e.key==='ArrowUp'){e.preventDefault();hl=Math.max(0,hl-1);renderList();scrollHl();}
else if(e.key==='PageDown'){e.preventDefault();hl=Math.min(ms.length-1,(hl<0?0:hl)+6);renderList();scrollHl();}
else if(e.key==='PageUp'){e.preventDefault();hl=Math.max(0,(hl<0?0:hl)-6);renderList();scrollHl();}
else if(e.key==='Home'){e.preventDefault();hl=0;renderList();scrollHl();}
else if(e.key==='End'){e.preventDefault();hl=ms.length-1;renderList();scrollHl();}
else if(e.key==='Enter'){e.preventDefault();if(ms[hl])choose(ms[hl].id);else if(ms.length===1)choose(ms[0].id);}
else if(e.key==='Escape'){e.preventDefault();close();}
else if(e.key==='Tab'){e.preventDefault();}
});

list.addEventListener('wheel',e=>{ e.stopPropagation(); },{passive:true});
list.addEventListener('touchmove',e=>{ e.stopPropagation(); },{passive:true});
function scrollHl(){const el=list.querySelector('.dd-opt.hl');if(el)el.scrollIntoView({block:'nearest'});}
renderTrigger();
return root;
}

try{document.addEventListener('click',e=>{
if(ddOpen && !ddOpen.root.contains(e.target) && !ddOpen.panel.contains(e.target)) ddOpen.close();
});
}catch(__e){window.__n333Skip&&__n333Skip(__e,7809)}



const CARE_TEAM_CONFIG = {
directoryUrl:'https://shoreline.pravix.app/directory',


serviceContacts: {},

services: ['Emergency service','Internal Medicine service','Surgery service','Neurology service','Oncology service','Urgent Care service']
};
const CT_ROLES = [
{ id:'primary',    label:'Primary clinician',                  mirror:true,  missing:'No primary clinician assigned'},
{ id:'technician', label:'Technician',                         multi:true,   missing:'No technician assigned'},
{ id:'supervising',label:'Supervising clinician',              opt:'when applicable', missing:'No supervising clinician'},
{ id:'consulting', label:'Consulting clinician / service',     opt:'optional', missing:'No consult recorded'},
{ id:'covering',   label:'After-hours / covering',             opt:'optional', missing:'No covering clinician or service'}
];
const CT_KIND_LABEL = { doctor:'Emergency doctor', im:'Internal Medicine', liaison:'Liaison', service:'Service', manual:'Staff (entered by name)'};
function ctRole(id){ return CT_ROLES.find(r=>r.id===id) || CT_ROLES[0]; }
function ctEsc(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function ctIso(d){ return d ? (d instanceof Date ? d.toISOString() : String(d)) : null; }
function ctFmt(iso){ if(!iso) return''; const d=new Date(iso); if(isNaN(d)) return''; const today=new Date(); const same=d.toDateString()===today.toDateString(); return (same?'':d.toLocaleDateString('en-US',{month:'short',day:'numeric'})+' ')+fmtTime(d); }
function ctUid(){ return'ct-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7); }

 
function ctRoster(){
const out=[];
DOCTORS.forEach(d=>out.push({ id:d.id, name:d.name, kind:'doctor', initials:d.initials, color:d.color }));
(typeof IM_DOCTORS!=='undefined'?IM_DOCTORS:[]).forEach(d=>{ if(!out.some(x=>x.id===d.id)) out.push({ id:d.id, name:d.name, kind:'im', initials:d.initials, color:d.color }); });
LIAISONS.forEach(l=>{ if(!out.some(x=>x.id===l.id)) out.push({ id:l.id, name:l.name, kind:'liaison', initials:l.initials, color:l.color }); });
CARE_TEAM_CONFIG.services.forEach(s=>out.push({ id:'svc-'+docSlug(s), name:s, kind:'service', initials:s.split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase(), color:'var(--ink-400)'}));
return out;
}
function ctStaff(id, fallbackName, kind){
const r=ctRoster().find(x=>x.id===id);
if(r) return r;
const name=fallbackName||id||'Unknown';
return { id, name, kind:kind||'manual', initials:docInitials(name), color:'var(--ink-400)'};
}
function ctProfileUrl(a){ if(!a || a.staffKind==='service'|| !CARE_TEAM_CONFIG.directoryUrl) return null; return CARE_TEAM_CONFIG.directoryUrl.replace(/[?#].*$/,'')+'?staff='+encodeURIComponent(String(a.staffId).replace(/^manual:/,'')); }

 
function ctList(p){ if(!p.careTeam || !Array.isArray(p.careTeam.assignments)) p.careTeam={ assignments:[] }; return p.careTeam.assignments; }
function ctCurrent(p, role){ return ctList(p).filter(a=>a.status==='current'&& (!role || a.role===role)); }
function ctPending(p, role){ return ctList(p).filter(a=>a.status==='pending'&& (!role || a.role===role)); }
function ctEnded(p){ return ctList(p).filter(a=>a.status==='ended').sort((a,b)=>String(b.endAt||'').localeCompare(String(a.endAt||''))); }
function ctTouch(a){ a.updatedAt=new Date().toISOString(); a.updatedBy=CURRENT_USER; }
function ctLastUpdate(p){ return ctList(p).reduce((m,a)=>(!m||String(a.updatedAt)>String(m.updatedAt))?a:m, null); }
function ctToDb(ct){ const L=(ct&&Array.isArray(ct.assignments))?ct.assignments:[]; return { assignments: L.map(a=>({ id:a.id, patient_id:a.patientId, staff_id:a.staffId, staff_name:a.staffName||'', staff_kind:a.staffKind||'manual', role:a.role, status:a.status,
start_at:ctIso(a.startAt), end_at:ctIso(a.endAt), updated_at:ctIso(a.updatedAt), updated_by:a.updatedBy||'', proposed_by:a.proposedBy||null, confirmed_by:a.confirmedBy||null, confirmed_at:ctIso(a.confirmedAt), ended_by:a.endedBy||null, end_reason:a.endReason||null, note:a.note||'', actor_uid:a.actorUid||null })) }; }
function ctToApp(row){ const L=(row&&Array.isArray(row.assignments))?row.assignments:[]; return { assignments: L.map(a=>({ id:a.id, patientId:a.patient_id, staffId:a.staff_id, staffName:a.staff_name||'', staffKind:a.staff_kind||'manual', role:a.role, status:a.status,
startAt:a.start_at||null, endAt:a.end_at||null, updatedAt:a.updated_at||null, updatedBy:a.updated_by||'', proposedBy:a.proposed_by||null, confirmedBy:a.confirmed_by||null, confirmedAt:a.confirmed_at||null, endedBy:a.ended_by||null, endReason:a.end_reason||null, note:a.note||'', actorUid:a.actor_uid||null })) }; }

function ctEndAssignment(p, a, reason){
if(!a || a.status==='ended') return;
a.status='ended'; a.endAt=new Date().toISOString(); a.endedBy=CURRENT_USER; a.endReason=reason||'ended'; ctTouch(a);
}
 
function ctAssign(p, roleId, staff, opts){
opts=opts||{}; const role=ctRole(roleId);
if(role.mirror && !opts.pending){
if(staff.kind!=='doctor'){ toast('Primary clinician must be one of Flow\'s emergency doctors'); return null; }
assignDoctor(p, staff.id); return ctCurrent(p,'primary')[0]||null;
}
const now=new Date().toISOString();
const a={ id:ctUid(), patientId:p.id, staffId:staff.id, staffName:staff.name, staffKind:staff.kind, role:roleId, status: opts.pending?'pending':'current',
startAt: opts.pending?null:now, endAt:null, updatedAt:now, updatedBy:CURRENT_USER, proposedBy: opts.pending?CURRENT_USER:null, confirmedBy:null, confirmedAt:null, endedBy:null, endReason:null, note:(opts.note||'').slice(0,160) };
if(!opts.pending && !role.multi) ctCurrent(p,roleId).forEach(x=>ctEndAssignment(p,x,'replaced'));
ctList(p).push(a);
p.timeline.push({ label: opts.pending?('Handoff proposed · '+role.label):(role.label+' assigned'), at:new Date(), meta: staff.name+' · '+CURRENT_USER });
notify(opts.pending?'Handoff proposed':'Care team updated',`${staff.name} → ${bcEsc(p.name)} (${role.label})`, {icon:'doctor', color:'var(--accent)'});
renderAll(); if(activePatient===p.id) fillDrawer(p);
return a;
}
function ctConfirm(p, aid){
const a=ctList(p).find(x=>x.id===aid); if(!a||a.status!=='pending') return;
const role=ctRole(a.role);
if(role.mirror){ if(a.staffKind!=='doctor'){ toast('Primary clinician must be an emergency doctor'); return; } a.status='ended'; a.endReason='confirmed-into-primary'; a.confirmedBy=CURRENT_USER; a.confirmedAt=new Date().toISOString(); ctTouch(a); assignDoctor(p, a.staffId); const c=ctCurrent(p,'primary')[0]; if(c){ c.confirmedBy=CURRENT_USER; c.confirmedAt=a.confirmedAt; c.proposedBy=a.proposedBy; } renderAll(); if(activePatient===p.id) fillDrawer(p); return; }
if(!role.multi) ctCurrent(p,a.role).forEach(x=>ctEndAssignment(p,x,'handed off'));
a.status='current'; a.startAt=new Date().toISOString(); a.confirmedBy=CURRENT_USER; a.confirmedAt=a.startAt; ctTouch(a);
p.timeline.push({ label:'Handoff confirmed · '+role.label, at:new Date(), meta:a.staffName+' · confirmed by '+CURRENT_USER });
notify('Handoff confirmed',`${a.staffName} now ${role.label.toLowerCase()} for ${bcEsc(p.name)}`, {icon:'doctor', color:'var(--s-admitted)'});
renderAll(); if(activePatient===p.id) fillDrawer(p);
}
function ctDecline(p, aid){
const a=ctList(p).find(x=>x.id===aid); if(!a||a.status!=='pending') return;
ctEndAssignment(p,a,'declined');
p.timeline.push({ label:'Handoff declined · '+ctRole(a.role).label, at:new Date(), meta:a.staffName+' · '+CURRENT_USER });
renderAll(); if(activePatient===p.id) fillDrawer(p);
}
function ctEnd(p, aid){
if(aid==='__doctor'){ assignDoctor(p,'unassigned'); return; }
const a=ctList(p).find(x=>x.id===aid); if(!a||a.status!=='current') return;
if(ctRole(a.role).mirror){ assignDoctor(p,'unassigned'); return; }
ctEndAssignment(p,a,'ended');
p.timeline.push({ label:ctRole(a.role).label+' assignment ended', at:new Date(), meta:a.staffName+' · '+CURRENT_USER });
renderAll(); if(activePatient===p.id) fillDrawer(p);
}
 
function ctSyncPrimary(p){
const cur=ctCurrent(p,'primary'); const want=(p.doctor && p.doctor!=='unassigned')?p.doctor:null;
cur.forEach(a=>{ if(a.staffId!==want) ctEndAssignment(p,a, want?'replaced':'unassigned'); });
if(want && !cur.some(a=>a.staffId===want)){ const d=doc(want); const now=new Date().toISOString();
ctList(p).push({ id:ctUid(), patientId:p.id, staffId:d.id, staffName:d.name, staffKind:'doctor', role:'primary', status:'current', startAt:now, endAt:null, updatedAt:now, updatedBy:CURRENT_USER, proposedBy:null, confirmedBy:null, confirmedAt:null, endedBy:null, endReason:null, note:''}); }
}

 
function ctSummary(p){
const cur=ctCurrent(p).filter(a=>a.role!=='primary'), pend=ctPending(p);
const tech=ctCurrent(p,'technician').length;
const parts=[]; const d=doc(p.doctor);
parts.push(p.doctor==='unassigned'?'No primary clinician':d.name);
parts.push(tech?`${tech} technician${tech>1?'s':''}`:'No technician');
if(ctCurrent(p,'supervising').length) parts.push('supervised');
if(ctCurrent(p,'covering').length) parts.push('covering set');
if(pend.length) parts.push(`${pend.length} pending handoff${pend.length>1?'s':''}`);
return { text:parts.join(' · '), tech, pending:pend.length, others:cur };
}
/* n333: Flow only */
/* n333: Flow only */
function renderCareTeamCard(p){
const m=document.getElementById('careTeamMount'); if(!m) return;
const s=ctSummary(p); const cls = s.pending?'ct-status-warn':(p.doctor!=='unassigned'&&s.tech?'ct-status-ok':'ct-status-none');
const st = s.pending?`${s.pending} pending handoff${s.pending>1?'s':''}`:(p.doctor==='unassigned'?'No primary clinician':(s.tech?'Team assigned':'Technician missing'));
m.innerHTML=`<div class="triage-card ct-card" id="careTeamCard" role="button" tabindex="0" aria-label="Care team — who is responsible? ${ctEsc(s.text)}">
    <div class="tc-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></div>
    <div class="tc-main"><div class="tc-title">Care team · Who is responsible?</div><div class="tc-sub">${ctEsc(s.text)}</div>
      <span class="tc-status ${cls}">${ctEsc(st)}</span></div>
    <div class="tc-chev"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg></div>
  </div>`;
const card=document.getElementById('careTeamCard');
card.onclick=()=>openCareTeam(p.id);
card.onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); openCareTeam(p.id); } };
}

 
let ctOpenId=null, ctFormRole=null, ctRestoreFocus=null;
function openCareTeam(pid){
const p=PATIENTS.find(x=>x.id===pid); if(!p) return;
ctOpenId=pid; ctFormRole=null; ctRestoreFocus=document.activeElement;
renderCareTeam();
document.getElementById('ctScrim').classList.add('open');
document.getElementById('ctModal').classList.add('open');
setTimeout(()=>{ const c=document.getElementById('ctClose'); if(c) c.focus(); }, 40);
}
function closeCareTeam(){
ctOpenId=null; ctFormRole=null;
document.getElementById('ctScrim').classList.remove('open');
document.getElementById('ctModal').classList.remove('open');
if(ctRestoreFocus && document.contains(ctRestoreFocus)){ try{ ctRestoreFocus.focus(); }catch(e){} }
ctRestoreFocus=null;
}
function ctPatient(){ return ctOpenId ? PATIENTS.find(x=>x.id===ctOpenId) : null; }
function renderCareTeam(){
const p=ctPatient(); if(!p) return;
document.getElementById('ctSub').textContent=`${p.name} ${p.last||''}`.trim()+' · '+(p.hid||'')+' · '+(p.room||'');
const body=document.getElementById('ctBody'), foot=document.getElementById('ctFoot');
let html='';
if(p._demo) html+='<div class="ct-banner warn"><strong>Preview census.</strong> This sample patient is not saved — assignments here are not shared.</div>';
else if(typeof Backend!=='undefined'&& Backend.conn!=='live') html+=`<div class="ct-banner warn"><strong>Assignment data may be out of date.</strong> Connection: ${ctEsc(Backend.conn)}. Changes will sync when the connection returns; confirm with the team before relying on this view.</div>`;
html+=CT_ROLES.map(r=>ctRoleHTML(p,r)).join('');
if(ctFormRole) html+=ctFormHTML(p, ctFormRole);
const hist=ctEnded(p);
html+=`<details class="ct-hist"><summary><svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>History · ${hist.length} ended assignment${hist.length===1?'':'s'}</summary>
    ${hist.length?hist.slice(0,30).map(a=>ctRowHTML(p,a,true)).join(''):'<div class="ct-empty">No ended assignments yet.</div>'}</details>`;
body.innerHTML=html;
const last=ctLastUpdate(p);
foot.innerHTML=`<span class="ct-updated">${last?`Last updated ${ctEsc(ctFmt(last.updatedAt))} by ${ctEsc(last.updatedBy||'—')}`:'No assignments recorded yet'}</span>`;
if(ctFormRole){ const f=document.getElementById('ctFormRoleSel')||document.querySelector('#ctFormBox select'); if(f) f.focus(); }
}
function ctRoleHTML(p, r){
let cur=ctCurrent(p,r.id); const pend=ctPending(p,r.id);
if(r.mirror && !cur.length && p.doctor && p.doctor!=='unassigned'){
const d=doc(p.doctor); cur=[{ id:'__doctor', staffId:d.id, staffName:d.name, staffKind:'doctor', role:'primary', status:'current', startAt:null, updatedAt:null, updatedBy:'', note:'', _legacy:true }];
}
let rows=cur.map(a=>ctRowHTML(p,a)).join('')+pend.map(a=>ctRowHTML(p,a)).join('');
if(!cur.length && !pend.length){
const sc=CARE_TEAM_CONFIG.serviceContacts[r.id];
rows=`<div class="ct-missing"><span><b>${ctEsc(r.missing)}</b>${sc?` · designated contact: ${ctEsc(sc.name)}${sc.ext?' · Ext. '+ctEsc(sc.ext):''}${sc.phone?' · '+ctEsc(sc.phone):''}`:''}</span><button class="ct-mini" type="button" onclick="ctShowForm('${r.id}')">Assign</button></div>`;
}
const canAdd = (r.multi || !cur.length) && (cur.length||pend.length);
return`<section class="ct-role" aria-label="${ctEsc(r.label)}"><div class="ct-role-head"><p class="sect-title">${ctEsc(r.label)}${r.opt?` <span class="opt">· ${ctEsc(r.opt)}</span>`:''}</p>
      ${(cur.length||pend.length)?`<button class="ct-mini" type="button" onclick="ctShowForm('${r.id}')">${r.multi?'Add':'Replace / hand off'}</button>`:''}</div>${rows}</section>`;
}
function ctRowHTML(p, a, history){
const s=ctStaff(a.staffId,a.staffName,a.staffKind), r=ctRole(a.role), url=ctProfileUrl(a);
const im=(a.staffKind==='im'&& typeof imContact==='function') ? imContact({id:a.staffId}) : null;
let sub='';
if(a._legacy) sub='Assigned doctor (set before care-team history began — no timestamp recorded)';
else if(a.status==='current') sub=`Since ${ctEsc(ctFmt(a.startAt))}${a.confirmedBy?` · handoff confirmed by ${ctEsc(a.confirmedBy)}`:''}${a.updatedBy?` · updated ${ctEsc(ctFmt(a.updatedAt))} by ${ctEsc(a.updatedBy)}`:''}`;
else if(a.status==='pending') sub=`Proposed by ${ctEsc(a.proposedBy||a.updatedBy||'—')} at ${ctEsc(ctFmt(a.updatedAt))} · waiting for ${ctEsc(s.name)} to confirm`;
else sub=`${ctEsc(r.label)} · ${ctEsc(ctFmt(a.startAt)||'proposed')} → ${ctEsc(ctFmt(a.endAt))} · ${ctEsc(a.endReason||'ended')} by ${ctEsc(a.endedBy||a.updatedBy||'—')}`;
if(a.note) sub+=` · “${ctEsc(a.note)}”`;
const actions = history ?'':`<div class="ct-actions">
      ${url?`<a class="ct-mini" href="${ctEsc(url)}" target="_blank" rel="noopener" title="Open directory profile (opens the Directory; sign-in applies)"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.6"/><path d="M5.5 20a6.5 6.5 0 0 1 13 0"/></svg>Profile</a>`:''}
      ${im&&im.phone?`<a class="ct-mini" href="tel:${ctEsc(im.phone)}">Call</a>`:''}${im&&im.email?`<a class="ct-mini" href="mailto:${ctEsc(im.email)}">Email</a>`:''}
      ${a.status==='pending'?`<button class="ct-mini primary" type="button" onclick="ctConfirm(ctPatient(),'${a.id}');renderCareTeam()" title="Recorded as confirmed by ${ctEsc(CURRENT_USER)}">Confirm handoff</button><button class="ct-mini danger" type="button" onclick="ctDecline(ctPatient(),'${a.id}');renderCareTeam()">Decline</button>`:''}
      ${a.status==='current'?`<button class="ct-mini danger" type="button" onclick="ctEnd(ctPatient(),'${a.id}');renderCareTeam()">End</button>`:''}
    </div>`;
return`<div class="ct-row ${a.status}"><span class="dav ${a.staffKind==='service'?'ct-av svc':''}" style="${a.staffKind==='service'?'--ct-c:var(--ink-400);width:32px;height:32px;font-size:0.6875rem':'--dav-accent:'+s.color}" aria-hidden="true">${ctEsc(s.initials)}</span>
    <div class="ct-main"><div class="ct-name">${ctEsc(s.name)}<span class="ct-pill ${a.status}">${a.status}</span>${history?'':`<span class="muted" style="font-size:0.6875rem;font-weight:600">${ctEsc(CT_KIND_LABEL[a.staffKind]||'')}</span>`}</div><div class="ct-sub">${sub}</div></div>${actions}</div>`;
}
function ctShowForm(roleId){ ctFormRole=roleId; renderCareTeam(); }
function ctFormHTML(p, roleId){
const r=ctRole(roleId), roster=ctRoster();
const groups=[['doctor','Emergency doctors'],['im','Internal Medicine'],['liaison','Liaisons'],['service','Services']];
const allowed = r.mirror ? ['doctor'] : (roleId==='technician'? ['doctor','im','liaison'] : ['doctor','im','service']);
const opts=groups.filter(g=>allowed.includes(g[0])).map(g=>`<optgroup label="${g[1]}">${roster.filter(x=>x.kind===g[0]).map(x=>`<option value="${ctEsc(x.id)}">${ctEsc(x.name)}</option>`).join('')}</optgroup>`).join('');
return`<div class="ct-form" id="ctFormBox" role="group" aria-label="Assign ${ctEsc(r.label)}">
    <div class="ct-field"><label class="k" for="ctFormRoleSel">Role</label><select id="ctFormRoleSel" onchange="ctShowForm(this.value)">${CT_ROLES.map(x=>`<option value="${x.id}" ${x.id===roleId?'selected':''}>${ctEsc(x.label)}</option>`).join('')}</select></div>
    <div class="ct-field"><label class="k" for="ctFormWho">Who</label><select id="ctFormWho" onchange="document.getElementById('ctFormManualWrap').hidden=this.value!=='__manual'">${opts}${r.mirror?'':'<optgroup label="Other"><option value="__manual">Someone else — enter a name</option></optgroup>'}</select>
      ${r.mirror?'<div class="ct-hint">The primary clinician is Flow’s doctor assignment — choosing here updates it exactly like the Assigned doctor control.</div>':''}</div>
    <div class="ct-field" id="ctFormManualWrap" hidden><label class="k" for="ctFormManual">Name</label><input type="text" id="ctFormManual" maxlength="60" placeholder="Full name as it appears in the Directory"><div class="ct-hint">Technicians and other staff aren't in Flow's rosters yet; the name is linked to the Directory by slug, so spell it as it appears there.</div></div>
    <div class="ct-field"><label class="ct-check"><input type="checkbox" id="ctFormPending"> <span><b>Needs confirmation (handoff)</b> — the incoming person confirms before they become responsible. Until then the current assignment stays in place.</span></label></div>
    <div class="ct-field"><label class="k" for="ctFormNote">Note <span style="text-transform:none;letter-spacing:0;font-weight:600">(optional)</span></label><input type="text" id="ctFormNote" maxlength="160" placeholder="e.g. covering until 7 AM"></div>
    <div class="ct-foot"><button class="ct-mini" type="button" onclick="ctFormRole=null;renderCareTeam()">Cancel</button><button class="ct-mini primary" type="button" onclick="ctFormSubmit()">Assign</button></div>
  </div>`;
}
function ctFormSubmit(){
const p=ctPatient(); if(!p) return;
const roleId=document.getElementById('ctFormRoleSel').value, who=document.getElementById('ctFormWho').value;
const pending=document.getElementById('ctFormPending').checked, note=document.getElementById('ctFormNote').value.trim();
let staff=null;
if(who==='__manual'){ const name=document.getElementById('ctFormManual').value.trim(); if(!name){ toast('Enter a name'); return; } staff={ id:'manual:'+docSlug(name), name, kind:'manual', initials:docInitials(name), color:'var(--ink-400)'}; }
else staff=ctStaff(who);
if(!staff){ toast('Choose who is responsible'); return; }
if(ctCurrent(p,roleId).some(a=>a.staffId===staff.id) && !pending){ toast(staff.name+' is already assigned'); return; }
ctFormRole=null;
ctAssign(p, roleId, staff, { pending, note });
renderCareTeam();
const c=document.getElementById('ctClose'); if(c) c.focus();
}
try{document.addEventListener('keydown', function(e){ if(e.key==='Escape'&& ctOpenId && document.getElementById('ctModal').classList.contains('open')){ e.stopPropagation(); closeCareTeam(); } }, true);
}catch(__e){window.__n333Skip&&__n333Skip(__e,8052)}

function assignDoctor(p,id){
if(p.doctor===id) return;
p.doctor=id;
try{ ctSyncPrimary(p); }catch(e){}
const d=doc(id);
p.timeline.push({label:'Doctor assigned', at:new Date(), meta:d.name});
notify('Doctor assigned',`${d.name} → ${bcEsc(p.name)}`, {icon:'doctor', color:'var(--accent)'});
scheduleRender(function(){ if(activePatient===p.id) fillDrawer(p); });
}
function assignLiaison(p,id){
if(p.liaison===id) return;
p.liaison=id;
const l=liaison(id);
p.timeline.push({label: l?'Liaison assigned':'Liaison removed', at:new Date(), meta: l?l.name:''});
notify(l?'Liaison assigned':'Liaison removed', l?`${l.name} → ${bcEsc(p.name)}`:p.name, {icon:'liaison', color:'var(--purple)'});
scheduleRender(function(){ if(activePatient===p.id) fillDrawer(p); });
}
function setPriority(p,level){
if(p.prio===level) return;
p.prio=level;
p.timeline.push({label:`Priority set to P${level}`, at:new Date(), meta:PRIO_LABEL[level]});
notify('Priority updated',`${bcEsc(p.name)} · P${level} · ${PRIO_LABEL[level]}`, {icon:'info', color:PRIO[level].c});
scheduleRender(function(){ if(activePatient===p.id) fillDrawer(p); });
}

function makeEditable(el, commit){
if(!el) return;
el.setAttribute('contenteditable','true'); el.spellcheck=false;
el.classList.add('editable');
el.dataset.orig=el.textContent;
el.onkeydown=ev=>{
if(ev.key==='Enter'){ ev.preventDefault(); el.blur(); }
else if(ev.key==='Escape'){ ev.preventDefault(); el._cancel=true; el.blur(); }
};
el.onblur=()=>{
if(el._cancel){ el._cancel=false; el.textContent=el.dataset.orig; return; }
const v=fxClean(el.textContent,true).trim();
if(v===el.dataset.orig.trim()) return;
commit(v);
};
}

function filtered(){
return PATIENTS.filter(p=>{
if(filters.status && p.status!==filters.status) return false;
if(filters.prio && p.prio!==filters.prio) return false;
if(filters.doctor && p.doctor!==filters.doctor) return false;
if(filters.liaison){ if(filters.liaison==='none'){ if(p.liaison) return false; } else if(p.liaison!==filters.liaison) return false; }
if(searchQ){
const l=liaison(p.liaison);
const hay=[p.name,p.last,p.species,p.reason,doc(p.doctor).name,l?l.name:'',p.room,p.owner,p.status].join(' ').toLowerCase();
if(!hay.includes(searchQ.toLowerCase())) return false;
}
return true;
});
}






function examPickupsToday(){ return PATIENTS.filter(p=>p.examStartedAt && typeof p.examWaitMinutes==='number'&& isTodayHosp(p.examStartedAt)); }
function avgExamWaitToday(){ const w=examPickupsToday().map(p=>p.examWaitMinutes); return w.length? Math.round(w.reduce((a,b)=>a+b,0)/w.length) : null; }
function computeKPIs(){
const active = PATIENTS.filter(isActive);
const waiting = active.filter(p=>p.status==='Waiting');
const waits = active.map(waitMinutes);
const longest = active.length? Math.max(...waits):0;
const longestP = active.find(p=>waitMinutes(p)===longest);
const countBy = s=>active.filter(p=>p.status===s).length;
const num = String;
const awToday = avgExamWaitToday();
return [
{feature:true, lab:'On Floor', raw:active.length, fmt:num, sub:'Patients', wash:WASH.cyan},
{lab:'Waiting', raw:waiting.length, fmt:num, sub:'Awaiting Assignment', wash:WASH.amber},
{lab:'Avg Wait', raw: awToday==null?'—': awToday, fmt: awToday==null? String : fmtWait, sub:'Check-in → Exam', wash:WASH.amber},
{lab:'Longest', raw: active.length? longest :'—', fmt: active.length? fmtWait : String, sub: longestP? (longestP.name+(longestP.last?' '+longestP.last:'')) :'—', wash:WASH.red},
{lab:'Exam', raw:countBy('Exam'), fmt:num, sub:'In Exam', wash:WASH.cyan},
{lab:'Diagnostics', raw:countBy('Diagnostics'), fmt:num, sub:'Lab & Imaging', wash:WASH.lavender},
{lab:'Ultrasound', raw:countBy('Ultrasound'), fmt:num, sub:'Ultrasound queue', wash:WASH.blue},
{lab:'Procedure', raw:countBy('Procedure'), fmt:num, sub:'In Procedure', wash:WASH.coral},
];
}

const WASH = {
cyan:'rgba(56,189,210,0.12)', teal:'rgba(58,196,190,0.12)', green:'rgba(72,184,136,0.12)',
blue:'rgba(90,169,240,0.11)', lavender:'rgba(168,136,224,0.12)', amber:'rgba(235,201,93,0.11)',
coral:'rgba(232,100,74,0.11)', red:'rgba(228,52,43,0.10)'
};
const RAF = (typeof requestAnimationFrame!=='undefined') ? requestAnimationFrame : null;
const nowMs = ()=> (typeof performance!=='undefined'&& performance.now) ? performance.now() : Date.now();
function countUp(el, target, fmt){
if(!RAF){ el.textContent=fmt(target); return; }
const dur=850, start=nowMs();
(function step(){
let p=Math.min(1,(nowMs()-start)/dur); p=1-Math.pow(1-p,3);
el.textContent=fmt(Math.round(target*p));
if(p<1) RAF(step);
})();
}


function ckpiCard(c,i,group){
return`<article class="command-kpi kpi-in command-kpi--${c.k}"
    style="animation-delay:${i*45}ms;--kaccent:${c.ac.h};--kaccent-rgb:${c.ac.r}">
    <div class="command-kpi__top">
      <span class="command-kpi__label">${bcEsc(c.lab)}</span>
      <span class="command-kpi__chip">${bcEsc(c.chip)}</span>
    </div>
    <div class="command-kpi__value${c.isName?' is-name':''}">${bcEsc(String(c.val))}</div>
    <div class="command-kpi__sub">${bcEsc(c.sub)}</div>
    ${ckpiSpark(group,c.lab)}
  </article>`;
}



const WAIT_ALERT_MIN=120;
const CQ_WAIT_ALERT_MIN=20;
const CKPI_AC={
cyan   :{h:'var(--accent)', r:'56,189,210'},  amber:{h:'var(--amber)', r:'235,201,93'},
purple :{h:'#A888E0', r:'168,136,224'}, blue :{h:'#5AA9F0', r:'90,169,240'},
coral  :{h:'#E8644A', r:'232,100,74'},  red  :{h:'var(--priority-p1)', r:'228,52,43'},
green  :{h:'var(--s-admitted)', r:'72,184,136'},  neutral:{h:'#8C9098', r:'140,144,152'}
};
 
const CKPI_META=[
{k:'onfloor',    ac:'cyan',    chip:()=>({t:'Live'})},
{k:'waiting',    ac:'amber',   chip:()=>({t:''})},
{k:'avg',        ac:'neutral', chip:()=>({t:'Today'})},
{k:'longest',    ac:'red',     chip:c=>(typeof c.raw==='number'&&c.raw>WAIT_ALERT_MIN)
?{t:'Above target',warn:true}:{t:'On target',ok:true}},
{k:'exam',       ac:'cyan',    chip:()=>({t:''})},
{k:'diagnostics',ac:'purple',  chip:()=>({t:''})},
{k:'ultrasound', ac:'blue',    chip:()=>({t:''})},
{k:'procedure',  ac:'coral',   chip:()=>({t:''})}
];


/* PVX-N191: sparklines keep the last hour (one sample a minute) on this device, and describe themselves */
const CKPI_HIST=(function(){ try{ const o=JSON.parse(localStorage.getItem('pvx:kpi:v1')||'{}'); return (o&&typeof o==='object')?o:{}; }catch(e){ return {}; } })(); const _ckpiMin={};
function ckpiSave(){ try{ localStorage.setItem('pvx:kpi:v1', JSON.stringify(CKPI_HIST)); }catch(e){} }
function ckpiSample(group,cards){
const m=Math.floor(Date.now()/60000);
if(_ckpiMin[group]===m) return; _ckpiMin[group]=m;
const cut=Date.now()-60*60000;
cards.forEach(c=>{ const k=group+'|'+c.lab; let a=Array.isArray(CKPI_HIST[k])?CKPI_HIST[k]:[];
a=a.filter(x=>x&&typeof x==='object'&&x.t>=cut);
if(typeof c.raw==='number'&&isFinite(c.raw)) a.push({t:Date.now(),v:c.raw});
CKPI_HIST[k]=a.slice(-60); });
ckpiSave();
}
function ckpiSpark(group,lab){
const cut=Date.now()-60*60000, a=(Array.isArray(CKPI_HIST[group+'|'+lab])?CKPI_HIST[group+'|'+lab]:[]).filter(x=>x&&x.t>=cut), X0=2, X1=62, Y0=5, Y1=26;
if(a.length<2) return'<svg class="command-kpi__spark is-empty" viewBox="0 0 64 31" aria-hidden="true"></svg>';
const vs=a.map(x=>x.v); let mn=Math.min.apply(null,vs), mx=Math.max.apply(null,vs);
const need=Math.max(4, Math.abs(mx)*0.2); if(mx-mn<need){ const mid=(mx+mn)/2; mn=mid-need/2; mx=mid+need/2; }
const span=mx-mn, t0=a[0].t, t1=a[a.length-1].t;
const pts=a.map(x=>[ Math.round((X0+(X1-X0)*((x.t-t0)/Math.max(1,t1-t0)))*10)/10, Math.round((Y1-(x.v-mn)/span*(Y1-Y0))*10)/10 ]);
const d='M'+pts.map(q=>q[0]+' '+q[1]).join(' L'), last=pts[pts.length-1];
const f=vs[0], l=vs[vs.length-1], diff=l-f, fmtT=new Date(t0).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
const r1=v=>Math.round(v*10)/10;
const say=lab+' since '+fmtT+': '+r1(f)+' to '+r1(l)+(diff>0?', up '+r1(diff):diff<0?', down '+r1(-diff):', no change');
const esc=x=>String(x).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
return'<svg class="command-kpi__spark" viewBox="0 0 64 31" role="img" aria-label="'+esc(say)+'"><title>'+esc(say)+'</title>'+
'<path class="line" d="'+d+'"/><circle cx="'+last[0]+'" cy="'+last[1]+'" r="2"/></svg>';
}

function renderKPIs(animate){
const cards=computeKPIs();
const row=document.getElementById('kpiRow');
ckpiSample('top',cards);
if(!row.children || !row.children.length){
row.innerHTML = cards.map((c,i)=>{
const m=CKPI_META[i]||CKPI_META[0], ac=CKPI_AC[m.ac];
return`<article class="command-kpi kpi-in command-kpi--${m.k}"
        style="animation-delay:${i*50}ms;--kaccent:${ac.h};--kaccent-rgb:${ac.r}">
        <div class="command-kpi__top">
          <span class="command-kpi__label">${c.lab}</span>
          <span class="command-kpi__chip"></span>
        </div>
        <div class="command-kpi__value">0</div>
        <div class="command-kpi__sub">${bcEsc(c.sub)}</div>
      </article>`;}).join('');
}
const els=[...row.children];
cards.forEach((c,i)=>{
const el=els[i]; if(!el) return;
const val=el.querySelector('.command-kpi__value'),
sub=el.querySelector('.command-kpi__sub'),
chip=el.querySelector('.command-kpi__chip'),
m=CKPI_META[i]||CKPI_META[0];
if(sub) sub.textContent=c.sub;
if(chip){ const ch=m.chip(c); chip.textContent=ch.t||''; chip.style.display=ch.t?'':'none'; chip.classList.toggle('is-warn',!!ch.warn); chip.classList.toggle('is-ok',!!ch.ok); }
const spark=ckpiSpark('top',c.lab), old=el.querySelector('.command-kpi__spark');
if(!old || old.outerHTML!==spark){ if(old) old.remove(); el.insertAdjacentHTML('beforeend',spark); }
if(!val) return;
if(animate && typeof c.raw==='number') countUp(val, c.raw, c.fmt);
else val.textContent = c.fmt(c.raw);
});
}

function attentionItems(){
const items=[];
const active=PATIENTS.filter(isActive);
active.forEach(p=>{
if(p.status==='Hospitalized') return;
const w=waitMinutes(p);

if(w>WAIT_ALERT_MIN) items.push({key:`wait:${p.id}:${p.status}`,sev:'red',icon:'clock',t:`${p.name} waiting over 2 hours`,s:`${fmtWait(w)} · ${p.status} · ${p.room}`,p});
if(p.doctor==='unassigned') items.push({key:`nodoc:${p.id}`,sev:'orange',icon:'user',t:`${p.name} has no doctor assigned`,s:fmtWait(w)+(p.reason?' · '+p.reason:''),p});
else if(!p.liaison && p.prio<=2) items.push({key:`nolia:${p.id}`,sev:'yellow',icon:'liaison',t:`${p.name} has no liaison`,s:`Optional · under ${doc(p.doctor).name}`,p});
if(p.status==='Diagnostics'&& w>90) items.push({key:`diag:${p.id}`,sev:'blue',icon:'flask',t:`${p.name} diagnostics may be complete`,s:`${fmtWait(w)} in diagnostics · check results`,p});
if(p.status==='Procedure'&& w>90) items.push({key:`proc:${p.id}`,sev:'green',icon:'check',t:`${p.name} procedure likely complete`,s:`Ready to admit or discharge · ${doc(p.doctor).name}`,p});
});

const waitingCount=active.filter(p=>p.status==='Waiting').length;
const clinRooms=ROOMS.filter(r=>r!=='Lobby'&&r!=='Comfort Room');
const freeRoom=clinRooms.find(r=>!active.some(p=>p.room===r));
if(waitingCount>0 && freeRoom) items.push({key:`roomavail:${freeRoom}`,sev:'warn',icon:'room',t:`${freeRoom} available while ${waitingCount} waiting`,s:'Consider moving a patient in',room:freeRoom});

try{ FlowIntakeStore.getPendingIntakes().forEach(r=>{
const nm=(r.patient&&r.patient.name)||'Client check-in';
const mins=(Date.now()-new Date(r.submittedAt).getTime())/60000;
if(r.urgentReview && r.urgentReview.flagged) items.push({key:`cq-urgent:${r.id}`,sev:'red',icon:'clock',t:`${nm} — needs CSR review`,s:'High-acuity phrase · client self check-in',intakeId:r.id});
else if(r.toxinWorkflow) items.push({key:`cq-toxin:${r.id}`,sev:'orange',icon:'flask',t:`${nm} — possible toxin exposure`,s:`${(r.toxinWorkflow.medication||'Substance')} · confirm with CSR`,intakeId:r.id});
else if(mins>CQ_WAIT_ALERT_MIN) items.push({key:`cq-wait:${r.id}`,sev:'yellow',icon:'clock',t:`${nm} waiting for review`,s:`${Math.round(mins)} min in Client Queue`,intakeId:r.id});
}); }catch(e){}
const order={red:0,orange:1,yellow:2,blue:3,green:4,warn:5};
return items.sort((a,b)=>(order[a.sev]-order[b.sev])||((a.p?a.p.prio:9)-(b.p?b.p.prio:9))||((b.p?waitMinutes(b.p):0)-(a.p?waitMinutes(a.p):0)));   /* n332 */
}


let dismissedAlerts = new Set();
function visibleAttentionItems(){
const all = attentionItems();
const currentKeys = new Set(all.map(a=>a.key));
dismissedAlerts.forEach(k=>{ if(!currentKeys.has(k)) dismissedAlerts.delete(k); });
return all.filter(a=>!dismissedAlerts.has(a.key));
}
function dismissAlert(key){ if(!key) return; dismissedAlerts.add(key); renderAttention(); }
function clearAllAlerts(){ visibleAttentionItems().forEach(a=>dismissedAlerts.add(a.key)); renderAttention(); }
/* n333: Flow only */
const SEV_ACCENT={red:'#E4342B',orange:'#E8934A',yellow:'var(--s-waiting)',blue:'var(--s-exam)',green:'var(--s-admitted)',warn:'var(--s-diagnostics)'};
const SEV_LABEL={red:'Overdue',orange:'High',yellow:'Watch',blue:'Review',green:'Ready',warn:'Open'};


function setNotificationCount(el, value){
if(typeof el==='string') el=document.getElementById(el);
if(!el) return;
const txt=el.querySelector('.badge-text'); if(!txt) return;
const count=Math.max(0,Math.floor(Number(value)||0));
txt.textContent = count>99 ?'99+': String(count);
el.classList.toggle('over-limit', count>99);
el.style.display = count===0 ?'none':'block';
el.setAttribute('aria-label', count>99 ?'99 or more notifications': count+' notifications');
}
function renderAttention(){
const items=visibleAttentionItems();
setNotificationCount('attnCount', items.length);
const clearAllBtn=document.getElementById('attnClearAll');
if(clearAllBtn) clearAllBtn.style.display = items.length ?'':'none';
const el=document.getElementById('attnList');
if(!items.length){el.innerHTML=`<div class="empty" style="padding:40px 20px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/></svg><b>No attention items</b><span>All current patients are clear.</span></div>`;return;}
el.innerHTML=items.map((it,i)=>{
const sev=it.sev; const accent=SEV_ACCENT[sev]||'var(--s-diagnostics)';
const nm=it.p?it.p.name:''; let rest=it.t; if(nm && rest.indexOf(nm)===0) rest=rest.slice(nm.length).trim();
const patient=nm||it.t; const issue=nm?rest:'';
const parts=String(it.s||'').split(' \u00b7 ');
const secHTML=parts.length>1 ?`<strong>${bcEsc(parts[0])}</strong> \u00b7 ${bcEsc(parts.slice(1).join(' \u00b7 '))}`: bcEsc(it.s||'');
return`<div class="attn-item${i===0?' primary':''}" data-pid="${it.p?it.p.id:''}" data-room="${it.room||''}" data-intake="${bcEsc(it.intakeId||'')}" data-key="${bcEsc(it.key)}" style="--accent:${accent};animation-delay:${i*40}ms"><div class="copy"><div class="primary-line"><span class="patient">${bcEsc(patient)}</span>${issue?`<span class="issue">${bcEsc(issue)}</span>`:''}</div><div class="secondary">${secHTML}</div></div>${sev==='red'?`<div class="overdue-badge" role="status" aria-label="Overdue"><span class="overdue-icon" aria-hidden="true">!</span><span class="overdue-text">OVERDUE</span></div>`:sev==='orange'?`<div class="high-badge" role="status" aria-label="High priority"><span class="high-icon" aria-hidden="true">!</span><span class="high-text">HIGH</span></div>`:sev==='blue'?`<div class="review-badge" role="status" aria-label="Diagnostics ready for review"><span class="review-icon" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M5 2.5h6"/><path d="M6 2.5v3.1L3.8 10a2.4 2.4 0 0 0 2.1 3.5h4.2a2.4 2.4 0 0 0 2.1-3.5L10 5.6V2.5"/><path d="M5 9h6"/></svg></span><span class="review-text">REVIEW</span></div>`:sev==='green'?`<div class="ready-badge" role="status" aria-label="Ready"><span class="ready-icon" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3 8.2 6.4 11.5 13 4.8"/></svg></span><span class="ready-text">READY</span></div>`:sev==='warn'?`<div class="room-open-badge" role="status" aria-label="Room open"><span class="room-open-icon" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M3.5 13.5V2.5h7v11"/><path d="M10.5 3.5 7 4.5v8l3.5 1"/><circle cx="8.7" cy="8.7" r="0.45" fill="currentColor" stroke="none"/><path d="M2.5 13.5h11"/></svg></span><span class="room-open-text">OPEN</span></div>`:sev==='yellow'?`<div class="watch-badge" role="status" aria-label="Watch"><span class="watch-icon" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="M1.8 8s2.3-4 6.2-4 6.2 4 6.2 4-2.3 4-6.2 4S1.8 8 1.8 8Z"/><circle cx="8" cy="8" r="1.8"/></svg></span><span class="watch-text">WATCH</span></div>`:`<div class="severity">${SEV_LABEL[sev]||''}</div>`}<div class="go"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg></div><button class="attn-clear" title="Clear this alert" aria-label="Clear alert: ${bcEsc(patient)}${issue?' '+bcEsc(issue):''}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button></div>`;
}).join('');
el.querySelectorAll('.attn-item').forEach(n=>n.onclick=()=>{ if(n.dataset.intake) openIntakeReview(n.dataset.intake); else if(n.dataset.pid) openDrawer(n.dataset.pid); else if(n.dataset.room) switchView('rooms'); });
el.querySelectorAll('.attn-clear').forEach(btn=>btn.onclick=(e)=>{ e.stopPropagation(); dismissAlert(btn.closest('.attn-item').dataset.key); });
}

function renderDist(animate){
const active=PATIENTS.filter(isActive);
const total=active.length;
document.getElementById('distTotal').textContent = total===1 ?'1 patient': total+' patients';
const rows=FLOW_COLS.map(s=>{
const n=active.filter(p=>p.status===s).length;
const pct=total? Math.round(n/total*100):0;
const c=STATUSES[s].color;
const shown=(animate&&RAF)?0:pct;
return`<div class="status-row"><div class="status-label"><span class="sdot" style="color:${c};background:${c}"></span>${s}</div>`
+`<div class="track${n===0?' zero':''}"><div class="fill" data-w="${pct}" style="--w:${shown}%;--c:${c}"></div></div>`
+`<div class="count">${n}</div></div>`;
}).join('');
const el=document.getElementById('distList');
el.innerHTML=rows;
if(animate && RAF){ RAF(()=>RAF(()=>{ el.querySelectorAll('.fill').forEach(f=>{ f.style.setProperty('--w', f.dataset.w+'%'); }); })); }
}

 
function docShort(id){ const d=doc(id); return d===UNASSIGNED ?'Unassigned':'Dr. '+d.name.split(' ').slice(-1)[0]; }
function execMetrics(){
const active=PATIENTS.filter(isActive);
const working=DOCTORS.map(d=>{
const pts=PATIENTS.filter(p=>p.doctor===d.id && isActive(p));
const waits=pts.map(waitMinutes);
return {d, n:pts.length, avg: waits.length? Math.round(waits.reduce((a,b)=>a+b,0)/waits.length):0};
}).filter(x=>x.n>0);
const assigned=active.filter(p=>p.doctor!=='unassigned').length;
const byCount=[...working].sort((a,b)=>b.n-a.n);
const clin=ROOMS.filter(r=>r!=='Lobby');
const inUse=clin.filter(r=>active.some(p=>p.room===r)).length;

const pickups=examPickupsToday();
const byDoc={};
pickups.forEach(p=>{ const id=p.examStartedByDoctorId; if(!id||id==='unassigned') return; (byDoc[id]=byDoc[id]||[]).push(p.examWaitMinutes); });
const showIds=new Set(Object.keys(byDoc));
DOCTORS.forEach(d=>{ if(active.some(p=>p.doctor===d.id)) showIds.add(d.id); });
const waitByDoc=[...showIds].map(id=>{ const ws=byDoc[id]||[];
const activePts=active.filter(p=>p.doctor===id);



const avg=activePts.length? Math.round(activePts.reduce((a,p)=>a+waitMinutes(p),0)/activePts.length) : null;
const longest=activePts.length
? [...activePts].sort((a,b)=>waitMinutes(b)-waitMinutes(a))[0]
: null;
return { d:doc(id), n:ws.length, avg, activePts, load:activePts.length, longest };
}).sort((a,b)=> ((b.avg==null?-1:b.avg)-(a.avg==null?-1:a.avg)) || (b.load-a.load) || a.d.name.localeCompare(b.d.name));
return {
working, doctorsWorking:working.length,
avgPerDoc: working.length? (assigned/working.length):0,
highest: byCount[0], lowest: byCount[byCount.length-1],
inUse, totalRooms:clin.length, util: clin.length? Math.round(inUse/clin.length*100):0,
waitByDoc, casesToday: pickups.length,
discharged: completedTodayCount('Discharged'), admitted: completedTodayCount('Admitted'), euthanized: completedTodayCount('Euthanized'), deceased: completedTodayCount('Deceased'), completed: completedTodayCount('Discharged')+completedTodayCount('Admitted')+completedTodayCount('Euthanized')+completedTodayCount('Deceased')
};
}


function pickedUpToday(doctorId){ return examPickupsToday().some(p=>p.examStartedByDoctorId===doctorId); }
function isDoctorBlocked(doctorId){
const d=doc(doctorId), wf=d.workflowState;
return d.unavailable===true || d.blocked===true ||
(typeof wf==='string'&& ['in-surgery','in-procedure','on-break','off-floor','unavailable'].indexOf(wf)>=0);
}
function isDoctorAvailableForAssignment(doctorId, activePatients){
const d=doc(doctorId);
const activeForDoctor=(activePatients||PATIENTS.filter(isActive)).filter(p=>p.doctor===doctorId);
const isOnService = (typeof d.onService==='boolean') ? d.onService
: (activeForDoctor.length>0 || pickedUpToday(doctorId));
const acceptsCases = d.acceptsCases!==false;
const manuallyUnavailable = d.unavailable===true;
const blocked = isDoctorBlocked(doctorId);
const cap = (typeof d.maxCapacity==='number') ? d.maxCapacity : 1;
const hasCapacity = activeForDoctor.length < cap;
return isOnService && acceptsCases && !manuallyUnavailable && !blocked && hasCapacity;
}


const WD_TREND_KEY='wd_trend_v1', WD_TREND_WINDOW=8*60*1000;
function wdComputeTrends(rows){
let store; try{store=JSON.parse(localStorage.getItem(WD_TREND_KEY))||{};}catch(e){store={};}
const now=Date.now(), out={}; let changed=false;
rows.forEach(x=>{
const id=x.d.id, avg=x.avg;
if(avg==null){ if(store[id]){ delete store[id]; changed=true; } out[id]={cls:'',text:'—'}; return; }
const e=store[id];
if(!e){ store[id]={base:avg,ts:now}; changed=true; out[id]={cls:'',text:'—'}; return; }
const delta=avg-e.base;
if(now-e.ts>WD_TREND_WINDOW){ store[id]={base:avg,ts:now}; changed=true; }
out[id]= delta>=1 ? {cls:'up',text:'↑ '+delta+'m'}
: delta<=-1 ? {cls:'down',text:'↓ '+Math.abs(delta)+'m'}
: {cls:'',text:'—'};
});
if(changed){ try{localStorage.setItem(WD_TREND_KEY,JSON.stringify(store)); }catch(e){} }
return out;
}
function renderOps(animate){
const m=execMetrics();
const avail=m.totalRooms-m.inUse;


const A=CKPI_AC;
const opsCards=[
{k:'doctors',    lab:'Doctors Working', ac:A.cyan,  raw:m.doctorsWorking,
val:m.doctorsWorking, sub:'On Shift Now',     chip:''},
{k:'rooms',      lab:'Rooms In Use',    ac:A.cyan,  rail:m.util,
val:`${m.inUse}<small>/${m.totalRooms}</small>`,
sub:`${avail} Room${avail===1?'':'s'} Available`, chip:m.util+'%'},
{k:'discharged', lab:'Discharged Today',ac:A.green, raw:m.discharged,
val:m.discharged,     sub:'Patients Released', chip:'Today'},
{k:'admitted',   lab:'Admitted Today',  ac:A.blue,  raw:m.admitted,
val:m.admitted,       sub:'To Hospital',       chip:'Today'},
{k:'completed',  lab:'Completed Today', ac:A.green, raw:m.completed,
val:m.completed,      sub:'Total Off The Board',chip:'Today'}
];
ckpiSample('ops', opsCards.filter(o=>typeof o.raw==='number'));
document.getElementById('opsGrid').innerHTML = opsCards.map(o=>
`<article class="command-kpi command-kpi--${o.k}" style="--kaccent:${o.ac.h};--kaccent-rgb:${o.ac.r}">
      <div class="command-kpi__top">
        <span class="command-kpi__label">${o.lab}</span>
        ${o.chip?`<span class="command-kpi__chip">${o.chip}</span>`:''}
      </div>
      <div class="command-kpi__value">${o.val}</div>
      <div class="command-kpi__sub">${o.sub}</div>
      ${o.rail!=null
        ? `<div class="command-kpi__rail">${o.rail>0?`<i style="width:${Math.min(100,o.rail)}%"></i>`:''}</div>`
        : ckpiSpark('ops',o.lab)}
    </article>`).join('');

document.getElementById('wdCount').textContent = m.waitByDoc.length + (m.waitByDoc.length===1?' doctor on service':' doctors on service');

const loads=m.waitByDoc.map(x=>x.load||0);
const maxLoad=loads.length?Math.max(...loads):0;
const minLoad=loads.length?Math.min(...loads):0;
const balance=(maxLoad-minLoad<=1)?'Balanced':'Needs Balancing';
const balEl=document.getElementById('wdBalance');
balEl.textContent=balance;
balEl.style.color=balance==='Balanced'?'var(--ink-400)':'var(--s-waiting)';
balEl.style.borderColor=balance==='Balanced'?'rgba(120,145,170,.11)':'rgba(235,201,93,.20)';
balEl.style.background=balance==='Balanced'?'rgba(255,255,255,.014)':'rgba(235,201,93,.06)';

const activeLoads=m.waitByDoc.filter(x=>x.load>0).map(x=>x.load);
const avgLoad=activeLoads.length ? activeLoads.reduce((a,b)=>a+b,0)/activeLoads.length : 0;
const wl=document.getElementById('opsWaitList');
const activeAll=PATIENTS.filter(isActive);
const wdTrends=wdComputeTrends(m.waitByDoc);

wl.innerHTML = m.waitByDoc.length ? m.waitByDoc.map(x=>{
const has=x.avg!=null;
const waitCls=!has?'':(x.avg>120?'crit':x.avg>60?'warn':'');


const state = isDoctorBlocked(x.d.id)
? {label:'Unavailable', cls:''}
: isDoctorAvailableForAssignment(x.d.id, activeAll)
? {label:'Available for Assignment', cls:'available'}
: (x.load>Math.max(1,Math.ceil(avgLoad)))
? {label:'High Load', cls:'high'}
: {label:'Accepting Cases', cls:''};

const longest=x.longest
?`Longest: ${bcEsc(x.longest.name)} · ${fmtWait(waitMinutes(x.longest))}`
:'No active cases';

return`<div class="wd-row ${x.load===0?'is-idle':''}" data-doctor="${x.d.id}" title="View ${docShort(x.d.id)}">
      <span class="wd-avatar" style="--wd-accent:${x.d.color}">${x.d.initials}</span>
      <div class="wd-main">
        <div class="wd-top">
          <span class="wd-name">${docShort(x.d.id)}</span>
          <span class="wd-count">${x.load} active patient${x.load===1?'':'s'}</span>
        </div>
        <div class="wd-subline">
          <span class="wd-longest">${longest}</span>
          <span class="wd-state ${state.cls}"${state.label!=='Unavailable'?` data-assign="${x.d.id}" title="Assign an unassigned patient to ${docShort(x.d.id)}"`:''}>${state.label}</span>
        </div>
      </div>
      <div class="wd-metrics">
        <span class="wd-trend ${wdTrends[x.d.id].cls}">${wdTrends[x.d.id].text}</span>
        <span class="wd-wait-stack">
          <span class="wd-wait ${waitCls}">${has?fmtWait(x.avg):'—'}</span>
          <span class="wd-wait-label">Avg Wait</span>
        </span>
        <span class="wd-action" aria-hidden="true">›</span>
      </div>
    </div>`;
}).join('') :`<div class="empty-mini"><div class="ico">${EMPTY_ICON}</div><b>No doctors on service</b></div>`;
}





try{document.addEventListener('click',e=>{
if(e.target.closest('.wd-state[data-assign]')) return;
const row=e.target.closest('.wd-row[data-doctor]');
if(!row) return;
const id=row.dataset.doctor;
if(!id) return;
filters.doctor=id;
const listSeg=document.querySelector('.seg[data-view="list"]');
if(listSeg) listSeg.click();
else{
renderFilterBar();
renderTable();
}
});
}catch(__e){window.__n333Skip&&__n333Skip(__e,8531)}



/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
try{document.addEventListener('click',function(e){ var s=e.target.closest('.wd-state[data-assign]'); if(s){ e.stopPropagation(); openAssignModal(s.dataset.assign); } });
}catch(__e){window.__n333Skip&&__n333Skip(__e,8579)}
/* n333: Flow only */
function renderFilterBar(){
const active=PATIENTS.filter(isActive);
const statusChips=FLOW_COLS.map(s=>{
const n=active.filter(p=>p.status===s).length;
return`<button class="chip ${filters.status===s?'active':''}" data-f="status" data-v="${s}" aria-pressed="${filters.status===s}">
      <span class="d" style="width:8px;height:8px;border-radius:50%;background:${STATUSES[s].color};display:inline-block"></span>${s}<span class="cnt">${n}</span></button>`;
}).join('');
const prioChips=[1,2,3].map(p=>`<button class="chip ${filters.prio===p?'active':''}" data-f="prio" data-v="${p}" aria-pressed="${filters.prio===p}"><span class="d" style="width:8px;height:8px;border-radius:50%;background:${PRIO[p].c};display:inline-block"></span>${PRIO[p].l}</button>`).join('');
const anyFilter=filters.status||filters.prio||filters.doctor||filters.liaison;
document.getElementById('filterBar').innerHTML =
statusChips +`<span style="width:1px;height:22px;background:var(--glass-hairline)"></span>`+
prioChips +
`<span class="grow"></span>`+
`<span style="width:1px;height:22px;background:var(--glass-hairline)"></span>`+
`<span id="docFilterMount"></span><span id="liaFilterMount"></span>`+
(anyFilter?`<button class="chip" data-f="clear"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>Clear</button>`:'') +
`<span class="result" id="resCount"></span>`;

document.querySelectorAll('#filterBar .chip').forEach(c=>c.onclick=()=>{
const f=c.dataset.f;
if(f==='clear'){filters={status:null,prio:null,doctor:null,liaison:null};}
else{const v=c.dataset.v;const val=f==='prio'?+v:v;filters[f]=filters[f]===val?null:val;}
renderFilterBar();renderTable();
});


document.getElementById('docFilterMount').appendChild(createDropdown({
items: [{id:'all', name:'All doctors', initials:'', color:'#B9C7D6'}, ...DOCTORS],
selectedId: filters.doctor ||'all',
placeholder:'All doctors', searchPlaceholder:'Search doctors…',
variant:'compact',
onSelect: id => { filters.doctor = (id==='all'? null : id); renderFilterBar(); renderTable(); }
}));

document.getElementById('liaFilterMount').appendChild(createDropdown({
items: [{id:'all', name:'All liaisons', initials:'', color:'#B9C7D6'},
{id:'none', name:'No liaison', initials:'', color:'#7A9BB5'}, ...LIAISONS],
selectedId: filters.liaison ||'all',
placeholder:'All liaisons', searchPlaceholder:'Search liaisons…',
variant:'compact',
onSelect: id => { filters.liaison = (id==='all'? null : id); renderFilterBar(); renderTable(); }
}));
}

/* n333: Flow only */



/* n333: Flow only */
const EMPTY_ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/></svg>';
/* n333: Flow only */
/* n333: Flow only */
let dragId=null;
/* n333: Flow only */
function moveStatus(p,newStatus){
if(newStatus==='Discharged'||newStatus==='Admitted') return completePatient(p,newStatus);
const old=p.status;
const at=new Date();
p.status=newStatus;


if(newStatus==='Exam'&& !p.examStartedAt){
p.examStartedAt = at;
p.examStartedByDoctorId = (p.doctor && p.doctor!=='unassigned') ? p.doctor : null;
p.examWaitMinutes = Math.max(0, Math.round((at - (p.arrival||at))/60000));
}
p.timeline.push({label:`${newStatus} started`, at:at, meta:`Moved from ${old}`});

if(newStatus==='Ultrasound'&& !p.ultrasound){
p.ultrasound = { study:'Abdominal Ultrasound', clinicalQuestion:'', status:'incomplete', requestStatus:'incomplete', requestedAt:null, createdAt:at };
}
const done = ['Diagnostics','Ultrasound','Procedure'].includes(old) ?`${old} completed`:`Moved to ${newStatus}`;
notify(done,`${bcEsc(p.name)} · now in ${p.room}`, {icon:'move', color:STATUSES[newStatus].color});
scheduleRender(function(){ if(activePatient===p.id) fillDrawer(p); });

if(newStatus==='Ultrasound'&& (!p.ultrasound || p.ultrasound.status!=='requested')){
const pid=p.id; setTimeout(function(){ openUltrasoundRequest(pid); }, 160);
}
}


const US_STUDIES = ['Abdominal Ultrasound','Thoracic Ultrasound','FAST / Point-of-Care Ultrasound','Other'];
const US_ICON_REQ ='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
const US_ICON_INC ='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h16.9a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>';
const US_ICON_WAVE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="16" r="1.3"/><path d="M8.9 12.6a4.4 4.4 0 0 1 6.2 0"/><path d="M6.2 9.8a8.2 8.2 0 0 1 11.6 0"/></svg>';
function usFlag(p){
const u=p.ultrasound; if(!u) return'';
const st=usEff(p);
if(st==='completed'){
if(p.status!=='Ultrasound'&& !(u.completedAt && isTodayHosp(u.completedAt))) return'';
const extra = (u.criticalFinding&&!u.critSeenAt?'<span class="us-flag crit" role="img" aria-label="Critical ultrasound finding, not yet seen">'+(window.PVX_GI?PVX_GI.warn:'')+'Critical ultrasound finding</span>':'')+(u.doctorDiscussionNeeded ?'<span class="us-flag disc">'+US_ICON_WAVE+'Discussion requested</span>':'');   /* PVX-N197 */
return'<span class="us-flag done">'+US_ICON_REQ+'Ultrasound · Completed '+(u.completedAt?fmtTime(u.completedAt):'')+'</span>'+extra;
}
if(p.status!=='Ultrasound') return'';
if(st==='incomplete') return'<button type="button" class="us-flag inc" data-usflag="'+p.id+'" title="Complete the ultrasound request" aria-label="'+bcEsc('Complete ultrasound request for '+(p.name+' '+(p.last||'')).trim())+'">'+US_ICON_INC+'Ultrasound · Request incomplete</button>';   /* PVX-N145 UR-06 */
if(st==='in_progress') return'<span class="us-flag prog"><span class="fd"></span>Ultrasound · In Progress</span>';
if(st==='accepted') return'<span class="us-flag acc">'+US_ICON_REQ+'Ultrasound · Accepted · '+bcEsc(drName(u.acceptedBy))+'</span>';
const pos=usQueuePos(p);
if(pos===1) return'<span class="us-flag req">'+US_ICON_WAVE+'Ultrasound · Next</span>';
if(pos)     return'<span class="us-flag req">'+US_ICON_WAVE+'Ultrasound · #'+pos+' in Queue</span>';
return'<span class="us-flag req">'+US_ICON_REQ+'Ultrasound · Requested</span>';
}

function usDiagnostics(p){
const out=[];
try{ if(p.records && p.records.status==='received') out.push('pDVM records received'+(p.records.pdvm?(' · '+p.records.pdvm):'')); }catch(e){}
return out;
}
let _usPid=null;
function openUltrasoundRequest(pid){
const p=(pid && typeof pid==='object') ? pid : PATIENTS.find(x=>x.id===pid); if(!p) return;
_usPid=p.id;
if(!p.ultrasound) p.ultrasound={ study:'Abdominal Ultrasound', clinicalQuestion:'', status:'incomplete', requestStatus:'incomplete', requestedAt:null, createdAt:new Date() };
const u=p.ultrasound;
const docName=(p.doctor&&p.doctor!=='unassigned')?('Dr. '+doc(p.doctor).name.split(/\s+/).slice(-1)[0]):'Unassigned';
const sub=['ER', docName, (p.species||'—'), (p.weight||'—')].join(' · ');
const hist=(p.reasonProblems&&p.reasonProblems.length)
?'<ul class="us-list">'+p.reasonProblems.map(pr=>'<li>'+bcEsc(formatProblem(pr))+'</li>').join('')+'</ul>'
:'<div class="us-empty">No presenting problems recorded</div>';
const dg=usDiagnostics(p);
const dxAuto = dg.length ?'<div class="us-sub">Auto-detected from Flow</div><ul class="us-list" style="margin-bottom:10px">'+dg.map(d=>'<li>'+bcEsc(d)+'</li>').join('')+'</ul><div class="us-sub">Doctor notes</div>':'';
let scrim=document.getElementById('usScrim'), modal=document.getElementById('usModal');
if(!scrim){ scrim=document.createElement('div'); scrim.id='usScrim'; scrim.className='us-scrim'; document.body.appendChild(scrim); scrim.addEventListener('click',closeUltrasound); }
if(!modal){ modal=document.createElement('div'); modal.id='usModal'; modal.className='us-modal'; document.body.appendChild(modal); }
modal.innerHTML =
'<div class="us-head"><div><div class="us-h-t" id="usHT">Ultrasound Request</div>'
+'<div class="us-h-name" id="usHN">'+bcEsc((p.name+' '+(p.last||'')).trim())+'</div>'
+'<div class="us-h-sub">'+bcEsc(sub)+'</div></div>'
+'<button class="us-x" id="usX" type="button" aria-label="Close">&times;</button></div>'
+'<div class="us-body">'
+'<div class="us-sect"><div class="us-lab">Study</div><div class="us-static">Abdominal Ultrasound</div></div>'
+'<div class="us-sect"><label class="us-lab" for="usCQ">Clinical Question<span class="req" aria-hidden="true">*</span></label>'
+'<textarea class="us-input" id="usCQ" required aria-required="true" placeholder="What do you want Internal Medicine to evaluate?">'+bcEsc(u.clinicalQuestion||'')+'</textarea></div>'
+'<div class="us-sect"><div class="us-lab">Relevant History</div>'+hist+'</div>'
+'<div class="us-sect"><label class="us-lab" for="usDx">Relevant Diagnostics</label>'+dxAuto
+'<textarea class="us-input" id="usDx" placeholder="Add pertinent lab results, imaging findings, or other diagnostic information…">'+bcEsc(u.diagnosticsNotes||'')+'</textarea></div>'
+'</div>'
+'<div class="us-foot"><button class="us-send" id="usSend" type="button">Send to Ultrasound</button></div>';
const cq=modal.querySelector('#usCQ'), send=modal.querySelector('#usSend');
function refreshSend(){ send.disabled = !cq.value.trim(); }
refreshSend();
cq.addEventListener('input',function(){ const pp=PATIENTS.find(x=>x.id===_usPid); if(pp&&pp.ultrasound) pp.ultrasound.clinicalQuestion=cq.value; refreshSend(); });
const dx=modal.querySelector('#usDx'); if(dx) dx.addEventListener('input',function(){ const pp=PATIENTS.find(x=>x.id===_usPid); if(pp&&pp.ultrasound) pp.ultrasound.diagnosticsNotes=dx.value; });
modal.querySelector('#usX').onclick=closeUltrasound;
send.onclick=sendUltrasound;
modal.onkeydown=function(e){ if(e.key==='Escape'){ e.preventDefault(); closeUltrasound(); } };
modal.setAttribute('role','dialog'); modal.setAttribute('aria-modal','true'); modal.setAttribute('aria-labelledby','usHT usHN'); modal.removeAttribute('aria-label');   /* PVX-N145 UR-07 */
RAF ? RAF(function(){ scrim.classList.add('open'); modal.classList.add('open'); }) : (scrim.classList.add('open'),modal.classList.add('open'));
setTimeout(function(){ try{ cq.focus(); }catch(e){} }, 140);
}
function closeUltrasound(){
const _pvxPid=_usPid; setTimeout(function(){ pvxUsRefocus(_pvxPid,'req'); },80); setTimeout(function(){ pvxUsRefocus(_pvxPid,'req'); },450);   /* PVX-N145 UR-08 */
const scrim=document.getElementById('usScrim'), modal=document.getElementById('usModal');
if(scrim) scrim.classList.remove('open');
if(modal) modal.classList.remove('open');
_usPid=null;
try{ persist(); }catch(e){}
try{ renderBoard(); }catch(e){}
try{ renderUltrasound(); }catch(e){}
}
function sendUltrasound(){
const p=PATIENTS.find(x=>x.id===_usPid); if(!p){ return closeUltrasound(); }
const modal=document.getElementById('usModal'); const cq=modal?modal.querySelector('#usCQ'):null;
if(!p.ultrasound) p.ultrasound={ study:'Abdominal Ultrasound'};
if(cq) p.ultrasound.clinicalQuestion=cq.value.trim();
if(!p.ultrasound.clinicalQuestion) return;
const dx=modal?modal.querySelector('#usDx'):null; if(dx) p.ultrasound.diagnosticsNotes=dx.value.trim();
p.ultrasound.study='Abdominal Ultrasound';
const _usWasReady = p.ultrasound.status==='requested';
p.ultrasound.status='requested';
if(!p.ultrasound.requestedAt) p.ultrasound.requestedAt=new Date();

if(!['accepted','in_progress','completed'].includes(p.ultrasound.requestStatus||'')){
p.ultrasound.requestStatus='ready';
if(typeof p.ultrasound.queuePosition!=='number') p.ultrasound.queuePosition=usNextQueuePos();
}
p.timeline.push({label:_usWasReady?'Ultrasound request updated':'Ultrasound requested', at:new Date(), meta:p.ultrasound.study});
try{ notify('Sent to Ultrasound', bcEsc((p.name+' '+(p.last||'')).trim())+' · '+bcEsc(p.ultrasound.study), {icon:'flask', color:'var(--accent)'}); }catch(e){}
closeUltrasound();
renderAll();
}




 
const IM_DOCTOR_NAMES = (window.Pravix && Pravix.getIMDoctors) ? Pravix.getIMDoctors() : [
'Larry Berkwitt',
'Dianne Kittrell'
];
const IM_PALETTE=['#4F9AD6','var(--accent)','#5E8CA8','#2C7FB8','#6FA8C4'];
const IM_DOCTORS = IM_DOCTOR_NAMES.map((name,i)=>({ id:docSlug(name), name, initials:docInitials(name), color:IM_PALETTE[i%IM_PALETTE.length] }));


const IM_CONTACT={
'larry-berkwitt':{title:'Internist',dept:'Internal Medicine',phone:'(203) 926-8580',email:'Larry.Berkwitt@vca.com'},
'dianne-kittrell':{title:'Internist',dept:'Internal Medicine',phone:'(917) 558-6653',email:'Dianne.Kittrell@vca.com'}
};
function imContact(d){ return IM_CONTACT[d.id]||{title:'Internist',dept:'Internal Medicine',phone:'',email:''}; }
function imDoc(id){ return IM_DOCTORS.find(d=>d.id===id) || null; }
function drName(n){ return n ? ('Dr. '+String(n).trim().split(/\s+/).slice(-1)[0]) :'—'; }



const USX_STATUS_KEY='pravix:'+((typeof TENANT_ID!=='undefined')?TENANT_ID:'shoreline')+':usdocstatus:v1';
let USDOC_STATUS={};
try{try{ USDOC_STATUS=JSON.parse(localStorage.getItem(USX_STATUS_KEY))||{}; }catch(e){ USDOC_STATUS={}; }
}catch(__e){window.__n333Skip&&__n333Skip(__e,8878)}
function usDocUnavailable(id){ return USDOC_STATUS[id]==='unavailable'; }
function usSetDocStatus(id,st){
USDOC_STATUS[id]=st;
try{ localStorage.setItem(USX_STATUS_KEY, JSON.stringify(USDOC_STATUS)); }catch(e){}
}

 
let currentApp='flow';
let currentUsView='today';
const US_VIEW_IDS={today:'view-us-today',queue:'view-us-queue',completed:'view-us-completed'};
function usxHideAllViews(){ Object.values(US_VIEW_IDS).forEach(id=>{ const el=document.getElementById(id); if(el) el.classList.add('hidden'); }); }
function switchAppShell(app){
currentApp=app;
const nf=document.getElementById('navFlow'), nu=document.getElementById('navUltrasound'), nr=document.getElementById('navRounds');
if(nf) nf.classList.toggle('active',app==='flow');
if(nu) nu.classList.toggle('active',app==='ultrasound');
if(nr) nr.classList.toggle('active',app==='rounds');
[nf,nu,nr].forEach(function(a){ if(!a) return; if(a.classList.contains('active')) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); });   /* n132 US-04 */
const sf=document.getElementById('subnavFlow'), su=document.getElementById('subnavUs'), sr=document.getElementById('subnavRd');
if(sf) sf.classList.toggle('hidden',app!=='flow');
if(su) su.classList.toggle('hidden',app!=='ultrasound');
if(sr) sr.classList.toggle('hidden',app!=='rounds');
document.body.classList.toggle('app-ultrasound',app==='ultrasound');
document.body.classList.toggle('app-rounds',app==='rounds');
const vbBrand=document.querySelector('.vb-brand');
if(vbBrand) vbBrand.textContent = app==='ultrasound'?'Pravix Ultrasound': (app==='rounds'?'Pravix Rounds':'Pravix Flow');
const vbVer=document.getElementById('versionLabel');
if(vbVer) vbVer.textContent = app==='ultrasound'?'Ultrasound v1.0': (app==='rounds'?'Rounds v3.0':'Flow v1.0');
}
function switchApp(app){
if(app===currentApp) return;
if(app==='ultrasound'){
switchAppShell('ultrasound');
document.body.classList.remove('client-mode');
try{ stopClientRotate(); stopClientCarousel(); }catch(e){}
['dashboard','list','flow','rooms','client'].forEach(x=>{ const el=document.getElementById('view-'+x); if(el) el.classList.add('hidden'); });
try{ rdHideAllViews(); }catch(e){}
switchUsView(currentUsView||'today');
}else if(app==='rounds'){
switchAppShell('rounds');
document.body.classList.remove('client-mode');
try{ stopClientRotate(); stopClientCarousel(); }catch(e){}
['dashboard','list','flow','rooms','client'].forEach(x=>{ const el=document.getElementById('view-'+x); if(el) el.classList.add('hidden'); });
usxHideAllViews();
switchRdView(currentRdView||'census');
}else{
switchAppShell('flow');
usxHideAllViews();
try{ rdHideAllViews(); }catch(e){}
switchView(currentView||'dashboard');
}
}
function switchUsView(v){
currentUsView=US_VIEW_IDS[v]?v:'today';
document.querySelectorAll('#switcherUs .seg').forEach(s=>s.classList.toggle('active',s.dataset.usview===currentUsView));
Object.keys(US_VIEW_IDS).forEach(k=>{
const el=document.getElementById(US_VIEW_IDS[k]); if(!el) return;
el.classList.toggle('hidden',k!==currentUsView);
if(k===currentUsView){ el.classList.remove('view'); void el.offsetWidth; el.classList.add('view'); }
});
renderUltrasound();
}



let usRole='im';
function usCanEdit(){ return usRole==='im'; }

var ADMIN_EMAILS=['daniel.giordano@pravix.app'];
var IS_ADMIN=false;
function isAdminUser(email){ return !!email && ADMIN_EMAILS.indexOf(String(email).toLowerCase())>-1; }

function usEmailIsIM(email){ if(!email) return false; email=String(email).toLowerCase();
try{ return Object.keys(IM_CONTACT).some(function(k){ return (IM_CONTACT[k].email||'').toLowerCase()===email; }); }catch(e){ return false; } }
function usApplyRoleForUser(user){ try{ IS_ADMIN = isAdminUser(user && user.email);
var im = IS_ADMIN || (user && usEmailIsIM(user.email)); usRole = im ?'im':'view';
var rt=document.getElementById('usxRole');
if(rt){ rt.style.display = im ?'':'none'; rt.querySelectorAll('button').forEach(function(x){ x.classList.toggle('on', x.dataset.role===usRole); }); }
}catch(e){ usRole='view'; } }
let usActingId = IM_DOCTORS.length ? IM_DOCTORS[0].id : null;
function usActingDoc(){ return imDoc(usActingId) || IM_DOCTORS[0] || null; }

 
function usEff(p){
const u=p&&p.ultrasound; if(!u) return null;
if(u.requestStatus) return u.requestStatus;
return (u.status==='requested') ?'ready':'incomplete';
}
function usActiveCases(){ return PATIENTS.filter(p=>p.ultrasound && usOpenCase(p)); }
/* the case's own status decides (admitting the patient doesn't end the request); it ends when the scan is completed or the patient leaves */
function usOpenCase(p){ const st=usEff(p); if(!st||st==='completed') return false; if(isActive(p)) return true; if(p.status!=='Admitted') return false;
  if(p.rounds) return !p.rounds.outcome;   /* on Rounds: while the admission is open */
  const t=p.completedAt?new Date(p.completedAt).getTime():0; return !!t&&Date.now()-t<48*3600e3; }   /* not on Rounds: 48 h after admission */
function usQueue(){
return usActiveCases().filter(p=>['ready','next','accepted'].includes(usEff(p))).sort((a,b)=>{
const qa=a.ultrasound.queuePosition, qb=b.ultrasound.queuePosition;
const na=(typeof qa==='number'), nb=(typeof qb==='number');
if(na&&nb) return qa-qb;
if(na) return -1; if(nb) return 1;
return (a.ultrasound.requestedAt||a.ultrasound.createdAt||0)-(b.ultrasound.requestedAt||b.ultrasound.createdAt||0);
});
}
function usNormalizeQueue(){
let changed=false;
usQueue().forEach((p,i)=>{ if(p.ultrasound.queuePosition!==i+1){ p.ultrasound.queuePosition=i+1; changed=true; } });
return changed;
}
function usQueuePos(p){ const i=usQueue().findIndex(x=>x.id===p.id); return i<0?null:i+1; }
function usNextQueuePos(){ return usQueue().length+1; }
function usInProgress(){ return usActiveCases().filter(p=>usEff(p)==='in_progress'); }
function usNeedsInfo(){ return usActiveCases().filter(p=>usEff(p)==='incomplete'&& p.status==='Ultrasound'); }
function usCompletedToday(){
return PATIENTS.filter(p=>p.ultrasound && p.ultrasound.completedAt && isTodayHosp(p.ultrasound.completedAt))
.sort((a,b)=>b.ultrasound.completedAt-a.ultrasound.completedAt);
}
function usRequestsToday(){
return PATIENTS.filter(p=>{ const u=p.ultrasound; if(!u) return false; const t=u.requestedAt||u.createdAt; return t && isTodayHosp(t); });
}
function usWaitMin(p){ const u=p.ultrasound; const t=u&&(u.requestedAt||u.createdAt); return t?Math.max(0,Math.round((now-t)/60000)):0; }
function usScanMin(p){ const u=p.ultrasound; return (u&&u.startedAt)?Math.max(0,Math.round(((u.completedAt||now)-u.startedAt)/60000)):0; }
function usTimeline(p,label,meta){ try{ (p.timeline=p.timeline||[]).push({label:label, at:new Date(), meta:meta||''}); }catch(e){} }
const USX_STATUS_LABEL={incomplete:'Needs Information', ready:'In Queue', next:'Next', accepted:'Taken', in_progress:'In Progress', completed:'Completed'};

 
function usTakeCase(pid){
const p=PATIENTS.find(x=>x.id===pid); if(!p||!p.ultrasound||!usCanEdit()) return;
const u=p.ultrasound, d=usActingDoc();
u.acceptedAt=new Date();
u.acceptedBy=d?d.name:CURRENT_USER;
u.acceptedById=d?d.id:null;
u.requestStatus='accepted';
usTimeline(p,'Accepted by Internal Medicine', drName(u.acceptedBy));
notify('Case taken', p.name+' · '+drName(u.acceptedBy), {icon:'doctor', color:'var(--s-ultrasound)'});
renderAll();
}
function usStartScan(pid){
const p=PATIENTS.find(x=>x.id===pid); if(!p||!p.ultrasound||!usCanEdit()) return;
const u=p.ultrasound;
if(usEff(p)!=='accepted'&& usEff(p)!=='ready'&& usEff(p)!=='next') return;
if(!u.acceptedAt){ const d=usActingDoc(); u.acceptedAt=new Date(); u.acceptedBy=d?d.name:CURRENT_USER; u.acceptedById=d?d.id:null; }
u.startedAt=new Date();
u.performingDoctor=u.acceptedBy;
u.performingDoctorId=u.acceptedById;
u.requestStatus='in_progress';
u.queuePosition=null;
usTimeline(p,'Ultrasound started', drName(u.performingDoctor));
notify('Ultrasound started', p.name+' · '+drName(u.performingDoctor), {icon:'flask', color:'var(--s-ultrasound)'});
renderAll();
}
let _usxForceComplete=null;
function usCompleteScan(pid){
const p=PATIENTS.find(x=>x.id===pid); if(!p||!p.ultrasound||!usCanEdit()) return;
const u=p.ultrasound; if(usEff(p)!=='in_progress') return;

if(!(u.preliminaryFindings||'').trim() && _usxForceComplete!==pid){
_usxForceComplete=pid;
notify('No preliminary findings','Add findings, or press Complete Ultrasound again to finish without them', {icon:'info', color:'var(--amber)'});
if(_usxCase===pid) fillUsxCase();
return;
}
_usxForceComplete=null;
const stamp=new Date();
u.completedAt=stamp;
u.requestStatus='completed';
u.performingDoctor=u.performingDoctor||u.acceptedBy||(usActingDoc()?usActingDoc().name:CURRENT_USER);
u.queuePosition=null;
usTimeline(p,(u.study||'Abdominal Ultrasound')+' completed', drName(u.performingDoctor));
if(u.criticalFinding) usTimeline(p,'Critical ultrasound finding flagged', drName(u.performingDoctor));
if(u.doctorDiscussionNeeded){
usTimeline(p,'Doctor discussion requested', drName(u.performingDoctor)+' → '+docShort(p.doctor));
notify('Discussion requested', drName(u.performingDoctor)+' requests discussion regarding '+bcEsc(p.name)+"’s ultrasound", {icon:'info', color:'var(--s-ultrasound)'});
}

notify('Ultrasound completed', p.name+' · '+fmtTime(stamp)+' · '+drName(u.performingDoctor)+(u.criticalFinding?' · critical finding flagged':''), {icon:'check', color:u.criticalFinding?'var(--priority-p1)':'var(--s-admitted)'});
renderAll();
if(_usxCase===pid) fillUsxCase();
}
function usRequestMoreInfo(pid){
const p=PATIENTS.find(x=>x.id===pid); if(!p) return;
usTimeline(p,'More information requested','Ultrasound request incomplete');
notify('More information requested', p.name+' · '+docShort(p.doctor)+' asked to complete the request', {icon:'info', color:'var(--amber)'});
openUltrasoundRequest(pid);
}

 
let _usxCase=null, _usxDrag=null;
function renderUltrasound(){
if(currentApp!=='ultrasound'){ return; }
if(_usxDrag) return;
usNormalizeQueue();
if(currentUsView==='today'){
renderUstNext();
renderUstScanning();
renderUstRoadmap();
renderUstNeeds();
renderUstAvg();
renderUstTeam();
renderUstControl();
} else if(currentUsView==='queue'){
renderUsxKpis('usxKpisQ');
renderUsxBoard();
} else if(currentUsView==='completed'){
renderUsxCompStats();
renderUsxCompleted('usxCompleted2','usxCCount2');
}
if(_usxCase){
const drawer=document.getElementById('usxDrawer');
const ae=document.activeElement;
const typing = drawer && ae && drawer.contains(ae) && (ae.tagName==='TEXTAREA'||ae.tagName==='INPUT');
if(!typing) fillUsxCase();
}
}

function renderUsxKpis(mountId){
const row=document.getElementById(mountId||'usxKpis'); if(!row) return;
const q=usQueue(), prog=usInProgress(), needs=usNeedsInfo(), done=usCompletedToday(), reqs=usRequestsToday();
const next=q[0];


const A=CKPI_AC;
const cards=[
{k:'usreq',  lab:'Requests Today', ac:A.cyan, raw:reqs.length, val:String(reqs.length),
chip:'Today', sub:'Submitted since midnight'},
{k:'uswait', lab:'Waiting', ac:q.length?A.amber:A.neutral, raw:q.length, val:String(q.length),
chip:q.length?(q.length+' active'):'Clear', sub:q.length?'In the IM queue':'Queue is clear'},
{k:'usnext', lab:'Next Patient', ac:next?A.cyan:A.neutral, isName:true, val:next?next.name:'—',
chip:next?'Next':'None',
sub:next?(PRIO_LABEL[next.prio]+' · waiting '+fmtWait(usWaitMin(next))):'No one waiting'},
{k:'usprog', lab:'In Progress', ac:prog.length?A.cyan:A.neutral, raw:prog.length, val:String(prog.length),
chip:prog.length?'Scanning':'Idle', sub:prog.length?prog.map(p=>p.name).join(', '):'No active scan'},
{k:'usinfo', lab:'Needs Information', ac:needs.length?A.amber:A.neutral, raw:needs.length, val:String(needs.length),
chip:needs.length?'Action needed':'All clear', sub:needs.length?'Incomplete requests':'All requests complete'},
{k:'usdone', lab:'Completed Today', ac:done.length?A.green:A.neutral, raw:done.length, val:String(done.length),
chip:'Today', sub:'Since hospital midnight'}
];
ckpiSample('usq',cards);
row.innerHTML=cards.map((c,i)=>ckpiCard(c,i,'usq')).join('');
}

function usxHistChips(p,max){
const a=p.reasonProblems||[];
if(!a.length) return'<span class="usx-empty">No presenting problems recorded</span>';
let h=a.slice(0,max).map(pr=>'<span class="usx-chip">'+bcEsc(formatProblem(pr))+'</span>').join('');
if(a.length>max) h+='<span class="usx-chip more">+'+(a.length-max)+'</span>';
return h;
}
function usxDxLine(p){
const u=p.ultrasound;
const parts=usDiagnostics(p).slice();
if(u.diagnosticsNotes&&u.diagnosticsNotes.trim()) parts.push(u.diagnosticsNotes.trim());
return parts.join(' · ');
}
const USX_GRIP='<svg viewBox="0 0 14 18" fill="currentColor"><circle cx="4" cy="3" r="1.5"/><circle cx="10" cy="3" r="1.5"/><circle cx="4" cy="9" r="1.5"/><circle cx="10" cy="9" r="1.5"/><circle cx="4" cy="15" r="1.5"/><circle cx="10" cy="15" r="1.5"/></svg>';



const US_WAIT_WARN=45;
const UST_RAIL_TARGET=30, UST_RAIL_TPCT=82, UST_RAIL_OVER=6;
const UST_CHECK='<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const UST_CLOCK='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5.3l3.3 2"/></svg>';
const UST_GRIP='<svg viewBox="0 0 14 18" fill="currentColor"><circle cx="4" cy="3" r="1.5"/><circle cx="10" cy="3" r="1.5"/><circle cx="4" cy="9" r="1.5"/><circle cx="10" cy="9" r="1.5"/><circle cx="4" cy="15" r="1.5"/><circle cx="10" cy="15" r="1.5"/></svg>';
function ustInitial(p){ return bcEsc(((p.name||'?').trim()[0]||'?').toUpperCase()); }


function usAvatar(p){
const pc=PRIO_CLR[p.prio]||PRIO_CLR[3];
return`<div class="cl-photo patient-medallion ${spCls(p)}" style="--gc:${pc.c};--gcrgb:${pc.rgb}">${monoInner(p)}</div>`;
}
function ustCQ(p){ const cq=(p.ultrasound.clinicalQuestion||'').trim(); return cq?bcEsc(cq):'<i>Not provided</i>'; }
function ustChips(p,max,cls){
const a=p.reasonProblems||[];
if(!a.length) return'<span class="'+cls+' none">No presenting problems recorded</span>';
let h=a.slice(0,max).map(pr=>'<span class="'+cls+'">'+bcEsc(formatProblem(pr))+'</span>').join('');
if(a.length>max) h+='<span class="'+cls+'">+'+(a.length-max)+'</span>';
return h;
}


function ustHandoffRail(u){
const stages=[
{l:'Requested',t:u.requestedAt||u.createdAt},
{l:'Accepted', t:u.acceptedAt},
{l:'Started',  t:u.startedAt},
{l:'Completed',t:u.completedAt}
];
let last=-1, next=-1;
stages.forEach((s,i)=>{ if(s.t) last=i; else if(next<0) next=i; });
const pct=last<0?0:(last+0.5)*(100/stages.length);
const cls=i=>stages[i].t?' is-done':(i===next?' is-next':'');
const nodes=stages.map((s,i)=>`<div class="nextup-node${cls(i)}"><span class="nextup-dot"></span></div>`).join('');
const labels=stages.map((s,i)=>`<div class="nextup-stage${cls(i)}">`
+`<div class="nextup-stage-name">${s.l}</div>`
+`<div class="nextup-stage-time">${s.t?bcEsc(fmtTime(s.t)):'—'}</div></div>`).join('');
return`<div class="nextup-handoff" aria-label="Requested, Accepted, Started, Completed">
      <div class="nextup-rail-wrap">
        <div class="nextup-rail" style="left:${pct}%"></div>
        ${last<0?'':`<div class="nextup-rail-progress" style="width:${pct}%"></div>`}
        <div class="nextup-nodes">${nodes}</div>
      </div>
      <div class="nextup-labels">${labels}</div>
    </div>`;
}



function umsSpark(n){
const g='us'+n;
return`<div class="timeline-spark" aria-label="Ultrasound progress: Taken, Started, Now">
        <svg viewBox="0 0 760 108" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="${g}Stroke" gradientUnits="userSpaceOnUse" x1="22" y1="0" x2="742" y2="0">
              <stop offset="0" stop-color="#22C3E6"/>
              <stop offset=".52" stop-color="#5B8DEF"/>
              <stop offset="1" stop-color="#24C1EE"/>
            </linearGradient>
            <linearGradient id="${g}Fill" gradientUnits="userSpaceOnUse" x1="0" y1="32" x2="0" y2="108">
              <stop offset="0" stop-color="#5B8DEF" stop-opacity=".18"/>
              <stop offset=".22" stop-color="#5B8DEF" stop-opacity=".11"/>
              <stop offset=".52" stop-color="#6B75EC" stop-opacity=".055"/>
              <stop offset=".76" stop-color="#24C1EE" stop-opacity=".022"/>
              <stop offset="1" stop-color="#22C3E6" stop-opacity="0"/>
            </linearGradient>
            <linearGradient id="${g}EdgeMask" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="760" y2="0">
              <stop offset="0" stop-color="white" stop-opacity="0"/>
              <stop offset=".06" stop-color="white" stop-opacity=".72"/>
              <stop offset=".18" stop-color="white"/>
              <stop offset=".82" stop-color="white"/>
              <stop offset=".94" stop-color="white" stop-opacity=".72"/>
              <stop offset="1" stop-color="white" stop-opacity="0"/>
            </linearGradient>
            <mask id="${g}AreaMask">
              <rect x="0" y="0" width="760" height="108" fill="url(#${g}EdgeMask)"/>
            </mask>
            <linearGradient id="${g}SweepGradient" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stop-color="#fff" stop-opacity="0"/>
              <stop offset=".5" stop-color="#fff" stop-opacity=".9"/>
              <stop offset="1" stop-color="#fff" stop-opacity="0"/>
            </linearGradient>
          </defs>
          <path class="us-spark-area" d="M8 32 H752 V108 H8 Z" fill="url(#${g}Fill)" mask="url(#${g}AreaMask)"/>
          <path class="us-spark-glow" d="M8 32 H752" stroke="url(#${g}Stroke)" stroke-width="6" stroke-linecap="round"/>
          <path class="us-spark-line" d="M8 32 H752" stroke="url(#${g}Stroke)" stroke-width="2.5" stroke-linecap="round"/>
          <rect class="us-sweep" x="-120" y="27" width="105" height="10" rx="5" fill="url(#${g}SweepGradient)" filter="blur(2px)"/>
          <circle class="stage-dot-ring taken-ring" cx="8" cy="32" r="7" fill="#22C3E6"/>
          <circle class="stage-dot taken-core" cx="8" cy="32" r="4.4" fill="#ffffff" stroke="#22C3E6" stroke-width="2.2"/>
          <circle class="stage-dot-ring started-ring" cx="380" cy="32" r="7.5" fill="#5B8DEF"/>
          <circle class="stage-dot started-core" cx="380" cy="32" r="4.4" fill="#ffffff" stroke="#5B8DEF" stroke-width="2.2"/>
          <circle class="us-spark-halo" cx="752" cy="32" r="8.5" fill="#24C1EE"/>
          <circle class="us-spark-dot" cx="752" cy="32" r="5.1" fill="#ffffff" stroke="#24C1EE" stroke-width="2.5"/>
        </svg>
      </div>`;
}
 
function drawUltrasoundTimeline(root){
if(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
(root||document).querySelectorAll('.timeline-spark').forEach(function(host){
var line=host.querySelector('.us-spark-line'), glow=host.querySelector('.us-spark-glow');
if(!line||!glow) return;
try{
var L=line.getTotalLength();
[line,glow].forEach(function(el){
el.style.strokeDasharray=L;
el.style.strokeDashoffset=L;
el.style.transition='stroke-dashoffset .85s cubic-bezier(.32,.72,0,1)';
});
requestAnimationFrame(function(){
requestAnimationFrame(function(){
line.style.strokeDashoffset='0';
glow.style.strokeDashoffset='0';
});
});
}catch(e){}
});
}

 
function renderUstNext(){
const el=document.getElementById('umNext'); if(!el) return;
const q=usQueue(), p=q[0];
if(!p){
el.className='um um-next';
el.style.removeProperty('--gc'); el.style.removeProperty('--gcrgb');
el.innerHTML='<div class="um-eyebrow">Next Up</div><div class="um-quiet"><b>Queue is clear</b><span>Requests submitted from Flow appear here automatically.</span></div>';
el.onclick=null; return;
}
const u=p.ultrasound, acc=usEff(p)==='accepted', w=usWaitMin(p), canEdit=usCanEdit();


const pc=PRIO_CLR[p.prio]||PRIO_CLR[3];
el.className='um um-next has-prio priority-p'+p.prio;
el.style.setProperty('--gc',pc.c); el.style.setProperty('--gcrgb',pc.rgb);
el.innerHTML=`
    <div class="um-eyebrow">Next Up<span class="cnt">#1</span></div>
    <div class="umn-id">
      ${usAvatar(p)}
      <div class="umn-idb">
        <div class="umn-name"><b>${bcEsc((p.name||'').toUpperCase())}</b>
          <span class="prio prio-${p.prio}" style="width:24px;height:24px;font-size:0.6875rem;flex:0 0 auto">${PRIO[p.prio].l}</span>
          ${acc?`<span class="um-rtag acc">Accepted · ${bcEsc(drName(u.acceptedBy))}</span>`:''}</div>
        <div class="umn-sub">${bcEsc([p.species,formatPatientAge(p)].filter(Boolean).join(' · ')||'—')} · ER · ${bcEsc(docShort(p.doctor))}</div>
      </div>
    </div>
    <div class="umn-fields">
      <div><span class="um-lab">Clinical Question</span><p class="umn-cq">${ustCQ(p)}</p></div>
      <div><span class="um-lab">Relevant History</span><div class="umn-chips">${ustChips(p,3,'umn-chip')}</div></div>
    </div>
    ${ustHandoffRail(u)}
    <div class="um-nfoot">
      <div class="um-nmeta">
        <span class="um-wait ${w>=US_WAIT_WARN?'warn':''}">${UST_CLOCK}Waiting ${fmtWait(w)}</span>
        <span class="um-doc ${u.acceptedBy?'':'none'}">${u.acceptedBy?bcEsc(drName(u.acceptedBy)):'Unassigned'}</span>
      </div>
      ${canEdit?`<button class="umt-qa" data-act="${acc?'start':'take'}" data-pid="${p.id}">${acc?'Start Ultrasound':'Take Case'}</button>`:''}
    </div>`;
el.onclick=()=>openUsxCase(p.id);
el.querySelectorAll('[data-act]').forEach(b=>b.addEventListener('click',e=>{
e.stopPropagation();
if(b.dataset.act==='take') usTakeCase(b.dataset.pid); else usStartScan(b.dataset.pid);
}));
}

 
function renderUstScanning(){
const el=document.getElementById('umScan'); if(!el) return;
const prog=usInProgress();
if(!prog.length){
el._sig=null;
el.innerHTML='<div class="um-eyebrow">Currently Scanning</div><div class="um-quiet"><b>No active scan</b><span>Take the next patient from the queue to begin.</span></div>';
return;
}



const sig=prog.map(p=>{const u=p.ultrasound; return p.id+'~'+(u.performingDoctorId||u.performingDoctor||'')
+'~'+(u.acceptedAt?fmtTime(u.acceptedAt):'')+'~'+(u.startedAt?fmtTime(u.startedAt):'')
+'~'+(u.clinicalQuestion||'');}).join(',');
if(el._sig===sig){
el.querySelectorAll('.ums-detail').forEach(c=>{
const p=prog.find(x=>x.id===c.dataset.open); if(!p) return;
const t=c.querySelector('.timeline-label.now .time'); if(t) t.textContent=fmtWait(usScanMin(p));
});
return;
}
el._sig=sig;
el.innerHTML=`<div class="um-eyebrow">Currently Scanning<span class="cnt">${prog.length}</span></div>`
+prog.map((p,i)=>{
const su=p.ultrasound;
return`<div class="ums-detail ultrasound-scan-card" data-open="${p.id}">
      <div class="ultrasound-scan-head">
        <div class="ultrasound-scan-title">${bcEsc(p.name||'')}</div>
        <div class="head-right">
          <div class="live"><span class="live-dot"></span> LIVE</div>
          <button class="detail-chevron" type="button" aria-label="Open patient details">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 6l6 6-6 6"></path>
            </svg>
          </button>
        </div>
      </div>
      <div class="timeline">
        ${umsSpark(i)}
        <div class="timeline-labels">
          <div class="timeline-label">
            <div class="label">Taken</div>
            <div class="time">${su.acceptedAt?fmtTime(su.acceptedAt):'—'}</div>
          </div>
          <div class="timeline-label">
            <div class="label">Started</div>
            <div class="time">${su.startedAt?fmtTime(su.startedAt):'—'}</div>
          </div>
          <div class="timeline-label now">
            <div class="label">Now</div>
            <div class="time">${fmtWait(usScanMin(p))}</div>
          </div>
        </div>
      </div>
      <div class="ultrasound-scan-footer">
        <span class="q">${ustCQ(p)}</span>
        <span class="doctor">${bcEsc(drName(su.performingDoctor))}</span>
      </div>
    </div>`;}).join('');
el.querySelectorAll('.ums-detail').forEach(d=>d.addEventListener('click',()=>openUsxCase(d.dataset.open)));
drawUltrasoundTimeline(el);
}

 
function renderUstRoadmap(){
const el=document.getElementById('umRoad'); if(!el) return;
const q=usQueue(), canEdit=usCanEdit();
const maxW=Math.max(1,...q.map(p=>usWaitMin(p)));
const nextIdx=q.findIndex(p=>usEff(p)!=='accepted');
el.innerHTML=`
    <div class="um-rhead"><h3 class="um-title">Ultrasound Queue</h3>
      <span class="note">${canEdit?'Bar length = time waiting · drag to reorder':'Bar length = time waiting · view only'}</span></div>
    ${q.length?`<div class="um-rows" id="umRows">${q.map((p,i)=>{
      const u=p.ultrasound, w=usWaitMin(p), acc=usEff(p)==='accepted';
      const tone=w>=US_WAIT_WARN?'warn':'';
      // Wait rail scale from pravix_ultrasound_queue_rail.html: the 30-minute
      // target sits at 82% and the remaining 18% is the overtime reserve, worth
      // about six more minutes. Past 36m the marker parks at the end and the
      // label keeps showing the real figure.
      const over=w>UST_RAIL_TARGET;
      const pos=Math.min(100, over
        ? UST_RAIL_TPCT + Math.min((w-UST_RAIL_TARGET)/UST_RAIL_OVER,1)*(100-UST_RAIL_TPCT)
        : Math.max(0,Math.min(UST_RAIL_TPCT,(w/UST_RAIL_TARGET)*UST_RAIL_TPCT)));
      // the dot and hover rail take the shared priority colour, same map Client
      // Display and Next Up use — no second priority palette anywhere
      const pc=PRIO_CLR[p.prio]||PRIO_CLR[3];
      return `<div class="um-rrow ${i===nextIdx?'next':''}" data-pid="${p.id}" style="--fc:${pc.c};--fcrgb:${pc.rgb}" ${canEdit?'draggable="true"':''}>
        ${canEdit?`<button type="button" class="um-rgrip us-move" data-move="${p.id}" title="Drag to reorder, or use the arrow keys" aria-label="Move ${bcEsc(p.name||'')} in the queue — position ${i+1} of ${q.length}. Arrow keys move it.">${UST_GRIP}</button>`:'<span class="um-rgrip"></span>'}
        <span class="um-rdot"></span>
        <div class="um-rbody">
          <div class="um-rtitle"><b><button type="button" class="pvx-open us-open" aria-label="Open ultrasound case: ${bcEsc(p.name||'')}">${bcEsc(p.name||'')}</button></b>
            <span class="prio prio-${p.prio}" style="width:19px;height:19px;font-size:0.5625rem;flex:0 0 auto">${PRIO[p.prio].l}</span></div>
          <div class="um-rsub">#${i+1} · ${acc?bcEsc(drName(u.acceptedBy)):'Unassigned'}</div>
          <div class="um-rflags">
            ${i===nextIdx?'<span class="um-rchip c-next">Next</span>':''}
            ${acc?'<span class="um-rchip c-acc">Accepted</span>':''}
            ${tone?'<span class="um-rchip c-wait">Long wait</span>':''}
          </div>
        </div>
        <div class="wait-rail ${over?'over':''}">
          <div class="target-label">30m target</div>
          <div class="rail"></div>
          <div class="elapsed ${i===nextIdx?'next':''}" style="width:${Math.min(pos,UST_RAIL_TPCT).toFixed(2)}%"></div>
          ${over?`<div class="overtime" style="width:${(pos-UST_RAIL_TPCT).toFixed(2)}%"></div>`:''}
          <div class="marker ${i===nextIdx?'next':''}" style="left:${pos.toFixed(2)}%"></div>
          <div class="wait-label" style="left:${pos.toFixed(2)}%">${fmtWait(w)}</div>
          <div class="rail-start">0m</div>
          <div class="target-tick-label">30m</div>
          <div class="rail-end">36m+</div>
        </div>
        <span class="um-rwait ${tone}">${fmtWait(w)}</span></div>`;}).join('')}</div>`
:'<div class="um-quiet" style="padding:34px 14px"><b>No patients waiting</b><span>Requests submitted from Flow enter the queue automatically.</span></div>'}`;
  const rows=document.getElementById('umRows'); if(!rows) return;
  rows.querySelectorAll('.um-rrow').forEach(r=>{
    r.addEventListener('click',()=>{ if(!r.classList.contains('dragging')) openUsxCase(r.dataset.pid); });
    if(canEdit){
      r.addEventListener('dragstart',e=>{ _usxDrag=r.dataset.pid; r.classList.add('dragging'); e.dataTransfer.effectAllowed='move'; });
      r.addEventListener('dragend',()=>{ r.classList.remove('dragging'); _usxDrag=null; renderUltrasound(); });
    }
  });
  if(!rows._umWired){
    rows._umWired=true;
    rows.addEventListener('dragover',e=>{
      if(!_usxDrag) return; e.preventDefault();
      const drag=rows.querySelector('.um-rrow.dragging'); if(!drag) return;
      const els=[...rows.querySelectorAll('.um-rrow:not(.dragging)')];
      const after=els.reduce((cl,ch)=>{ const b=ch.getBoundingClientRect(); const off=e.clientY-b.top-b.height/2;
        return (off<0&&off>cl.off)?{off:off,el:ch}:cl; },{off:-Infinity,el:null}).el;
      if(after==null) rows.appendChild(drag); else rows.insertBefore(drag,after);
    });
    rows.addEventListener('drop',e=>{
      if(!_usxDrag) return; e.preventDefault();
      const _pvxQ0=pvxQueueSnap(); [...rows.querySelectorAll('.um-rrow')].forEach((c,i)=>{ const p=PATIENTS.find(x=>x.id===c.dataset.pid); if(p&&p.ultrasound) p.ultrasound.queuePosition=i+1; });
      _usxDrag=null;
      pvxQueueUndo(_pvxQ0);
      renderAll();
    });
  }
}

/* ── NEEDS INFORMATION — collapses to a positive status card when clear ── */
function renderUstNeeds(){
  const el=document.getElementById('umNeed'); if(!el) return;
  const needs=usNeedsInfo(), canEdit=usCanEdit();
  if(!needs.length){ el.hidden=true; el.innerHTML=''; el.onclick=null; return; }
  el.hidden=false;
  const p=needs[0], miss=usbMissing(p);
  el.innerHTML=`
<div class="um-eyebrow">Needs Information</div>
<div class="umi-count">${needs.length}</div>
<div class="umi-pt"><b>${bcEsc(p.name||'')}</b><span class="who">ER · ${bcEsc(docShort(p.doctor))}</span></div>
<div class="umi-miss"><span class="l">Missing</span><p>${bcEsc(miss.length?miss.join(' · '):'Request not submitted')}</p></div>
${needs.length>1?`<span class="umi-more">+${needs.length-1} more awaiting details</span>`:''}
${canEdit?`<button class="umi-btn" data-pid="${p.id}">Request Info</button>`:''}`;
  el.onclick=()=>openUsxCase(p.id);
  const b=el.querySelector('.umi-btn');
  if(b) b.addEventListener('click',e=>{ e.stopPropagation(); usRequestMoreInfo(b.dataset.pid); });
}

/* ── AVERAGE WAIT — live average across the current queue ── */
/* ── AVG WAIT — pravix_avg_wait_card.html, wired to the live queue ───────────
   The card's markup, styling and its two animations are that file's code. Every
   figure here comes from usQueue() — the same list that draws the queue rows —
   so the two can never disagree. The prototype's LIVE badge is deliberately not
   carried over; Currently Scanning owns that indicator.                      */
const UST_AVG_TARGET=30, UST_AVG_NEAR=25;
const UST_AVG_ICONS={
  ok:'<path d="M5 12l4 4 10-10"></path>',
  at:'<path d="M5 12l4 4 10-10"></path>',
  near:'<circle cx="12" cy="12" r="9"></circle><path d="M12 7v5.2l3.2 2"></path>',
  over:'<circle cx="12" cy="12" r="9"></circle><path d="M12 7.6v5.2"></path><path d="M12 16.4v.01"></path>',
  idle:'<circle cx="12" cy="12" r="9"></circle><path d="M8.4 12h7.2"></path>'
};
function usAvgStatus(avg){
  if(avg===null) return {k:'idle',t:'Queue Clear',s:'No patients currently waiting',d:''};
  if(avg>UST_AVG_TARGET)  return {k:'over',t:'Above Target',s:'Average wait has exceeded the 30m target',d:fmtWait(avg-UST_AVG_TARGET)+' Over Target'};
  if(avg===UST_AVG_TARGET)return {k:'at',  t:'At Target',   s:'Average wait is exactly at the 30m target',d:'At Target'};
  if(avg>=UST_AVG_NEAR)   return {k:'near',t:'Approaching Target',s:'Average wait is nearing the 30m target',d:fmtWait(UST_AVG_TARGET-avg)+' Under Target'};
  return {k:'ok',t:'Within Target',s:'Current queue remains on pace',d:fmtWait(UST_AVG_TARGET-avg)+' Under Target'};
}
/* the prototype's soft number swap, taking the already-formatted string this app
   uses (fmtWait reads "1h 5m" past the hour) instead of a raw minute count */
function updateAvgWait(valueEl,text){
  if(!valueEl || valueEl.textContent===text) return;
  valueEl.classList.add('is-updating');
  setTimeout(function(){
    valueEl.textContent=text;
    requestAnimationFrame(function(){ valueEl.classList.remove('is-updating'); });
  },140);
}
function renderUstAvg(){
  const el=document.getElementById('umAvg'); if(!el) return;
  const waits=usQueue().map(p=>usWaitMin(p)), n=waits.length;
  const avg=n?Math.round(waits.reduce((a,b)=>a+b,0)/n):null;
  const lo=n?Math.min(...waits):null, hi=n?Math.max(...waits):null;
  // the marker reads the average against the spread it sits in, clamped so it
  // never rides off either end of the track
  const pos=!n?0:(hi===lo?50:Math.max(3,Math.min(97,((avg-lo)/(hi-lo))*100)));
  const st=usAvgStatus(avg), avgTxt=avg===null?'—':fmtWait(avg);
  const sig=n+'|'+st.k;
  if(el._sig===sig){                       // same shape — slide the numbers, keep the sweep running
    updateAvgWait(el.querySelector('.value'),avgTxt);
    const set=(s,v)=>{const x=el.querySelector(s); if(x) x.textContent=v;};
    set('.range-stat:not(.right) .range-value',lo===null?'—':fmtWait(lo));
    set('.range-stat.right .range-value',hi===null?'—':fmtWait(hi));
    set('.delta',st.d);
    ['.track-fill','.track-glow'].forEach(s=>{const x=el.querySelector(s); if(x) x.style.width=pos.toFixed(2)+'%';});
    ['.avg-marker','.avg-tag'].forEach(s=>{const x=el.querySelector(s); if(x) x.style.left=pos.toFixed(2)+'%';});
    return;
  }
  el._sig=sig;
  el.className='um um-avg avg-card';
  el.setAttribute('aria-label','Average ultrasound wait time');
  el.innerHTML=`
<div class="head"><div class="eyebrow">Avg Wait</div></div>
<div class="metric">
<div class="value">${bcEsc(avgTxt)}</div>
<div class="sub">${n?('Across '+n+' waiting '+(n===1?'patient':'patients')):'No patients waiting'}</div>
</div>
<div class="range-wrap">
<div class="range-top">
<div class="range-stat">
<div class="range-label">Shortest</div>
<div class="range-value">${lo===null?'—':bcEsc(fmtWait(lo))}</div>
</div>
<div class="range-stat right">
<div class="range-label">Longest</div>
<div class="range-value">${hi===null?'—':bcEsc(fmtWait(hi))}</div>
</div>
</div>
<div class="track-shell">
${n?`<div class="avg-tag" style="left:${pos.toFixed(2)}%">AVG</div>`:''}
<div class="track">
<div class="track-glow"style="width:${pos.toFixed(2)}%"></div>
<div class="track-fill"style="width:${pos.toFixed(2)}%"></div>
</div>
${n?`<div class="avg-marker" style="left:${pos.toFixed(2)}%"></div>`:''}
</div>
</div>
<div class="status is-${st.k}">
<div class="status-main">
<div class="status-icon"><svg viewBox="0 0 24 24"aria-hidden="true">${UST_AVG_ICONS[st.k]}</svg></div>
<div class="status-copy">
<div class="status-title">${st.t}</div>
<div class="status-sub">${st.s}</div>
</div>
</div>
${st.d?`<div class="delta">${bcEsc(st.d)}</div>`:''}
</div>`;
}

/* ── INTERNAL MEDICINE team ── */
/* Internal Medicine roster, built on the Directory's employee card: ringed
   avatar with a presence dot, name / title / department badge, a contact row and
   an actions row. Copy, Fav, Email and Call are dropped — the numbers stay
   readable in the contact row, and the only action this card owns is
   availability, so Set Unavailable is what sits in that slot. */
const UMT_IC_PHONE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6.2 3.8h3l1.5 3.7-2 1.4a12 12 0 0 0 5.4 5.4l1.4-2 3.7 1.5v3a1.7 1.7 0 0 1-1.9 1.7A15.7 15.7 0 0 1 4.5 5.7 1.7 1.7 0 0 1 6.2 3.8Z"/></svg>';
function renderUstTeam(){
  const el=document.getElementById('umTeam'); if(!el) return;
  const canEdit=usCanEdit();
  if(!IM_DOCTORS.length){ el.innerHTML='<div class="um-eyebrow">Internal Medicine</div><div class="um-quiet"><b>No ultrasound doctor assigned</b></div>'; return; }
  el.innerHTML=`<div class="um-eyebrow">Internal Medicine</div>
<div class="umt-row">${IM_DOCTORS.map(d=>{



const away=usDocUnavailable(d.id);
const st = away ? {t:'Unavailable',c:'off'} : {t:'Available',c:''};
const c=imContact(d), acting=usActingId===d.id;
return`<div class="umt-card ${canEdit?'pick':''} ${away?'off':''} ${acting?'acting':''}" data-imid="${d.id}" title="${canEdit?'Act as this doctor':''}">
        ${acting?'<span class="umt-acting">Acting</span>':''}
        <div class="umt-top">
          <span class="im-doctor-medallion-wrap">
            <span class="im-doctor-medallion ${away?'':'available'}${acting?' acting':''}">${d.initials}</span>
            ${away?'':'<span class="im-doctor-status-dot available"></span>'}
          </span>
          <div class="umt-idb">
            <div class="umt-name">Dr. ${bcEsc(d.name)}</div>
            <div class="umt-title">${bcEsc(c.title)}</div>
            <span class="umt-dept">${bcEsc(c.dept)}</span>
          </div>
        </div>
        <div class="umt-st ${st.c}"><span class="d"></span>${bcEsc(st.t)}</div>
        <div class="umt-contact">
          <span class="umt-ci">${UMT_IC_PHONE}${bcEsc(c.phone||'—')}</span>
          <span class="umt-ci mail">${bcEsc(c.email||'—')}</span>
        </div>
        ${canEdit?`<div class="umt-actions">
          <button class="umt-qa umt-btn" data-imid="${d.id}">${away?'Set available':'Set unavailable'}</button>
        </div>`:''}
      </div>`;}).join('')}</div>`;
  if(canEdit){
    el.querySelectorAll('.umt-card').forEach(r=>r.addEventListener('click',()=>{ usActingId=r.dataset.imid; renderUstTeam(); }));
    el.querySelectorAll('.umt-btn').forEach(b=>b.addEventListener('click',e=>{
      e.stopPropagation();
      const id=b.dataset.imid;
      usSetDocStatus(id, usDocUnavailable(id)?'available':'unavailable');
      renderUstTeam();
    }));
  }
}

/* ── QUEUE CONTROL utility ── */
function renderUstControl(){
  const el=document.getElementById('umCtrl'); if(!el) return;
  const canEdit=usCanEdit();
  el.innerHTML=`<div class="um-eyebrow">Queue Control</div>
<p class="umc-t">${canEdit
?'Internal Medicine only. Drag rows in the Ultrasound Queue to reorder, or open the full Queue board.'
:'Internal Medicine only. You have view-only access to the ultrasound queue.'}</p>
${canEdit?'<button class="umc-btn" id="umCtrlBtn">Edit order</button>':''}`;
  const b=el.querySelector('#umCtrlBtn');
  if(b) b.addEventListener('click',()=>switchUsView('queue'));
}

/* ── QUEUE BOARD — the live Internal Medicine ultrasound command board.
   Structurally inspired by Flow's Client Display card system (scannable
   patient cards + a clear stage rail), but staff-facing: full clinical
   detail and IM controls. Reads the same shared ultrasound request data
   as every other Pravix surface — no separate objects per page. ── */
const USB_CHECK='<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const USB_BANG ='<svg viewBox="0 0 24 24"><path d="M12 6.5v7"/><path d="M12 17.4h.01"/></svg>';
const USB_CLOCK='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5.3l3.3 2"/></svg>';
function usbMissing(p){ const u=p.ultrasound, m=[]; if(!(u.clinicalQuestion||'').trim()) m.push('Clinical Question'); return m; }

/* Ultrasound workflow timeline: Requested → Accepted → Started → Completed.
   Horizontal, per pravix_ultrasound_queue_hybrid.html. The state reading is
   unchanged — every node still comes from the request's own timestamps and
   usEff(), so nothing about the workflow moves; only the presentation does. */
function usbRailHTML(p){
  const u=p.ultrasound, st=usEff(p), reqT=u.requestedAt||u.createdAt;
  const step=(cls,lab)=>
    `<div class="usb-tstep ${cls}"><span class="usb-tdot">${cls==='done'?USB_CHECK:(cls==='warn'?USB_BANG:'')}</span>`
    +`<span class="usb-tlab">${lab}</span></div>`;
  let h='', note='';
  h+=step(reqT?'done':'todo','Requested');
  if(st==='incomplete'){
    const m=usbMissing(p);
    h+=step('warn','Missing Info');
    h+=step('todo','Started');
    h+=step('todo','Completed');
    note=bcEsc(m.length?m.join(' · '):'Request not submitted');
  }else{
    h+=step(u.acceptedAt?'done':'todo','Accepted');
    h+=step(u.startedAt?'done':'todo','Started');
    if(st==='in_progress') h+=step('live','In Progress');
    else h+=step(u.completedAt?'done':'todo','Completed');
  }
  return '<div class="usb-timeline"><div class="usb-track">'+h+'</div>'
    +(note?`<div class="usb-tnote">${note}</div>`:'')+'</div>';
}

/* One board card. kind: 'wait' | 'scan' | 'info' */
function usbCardHTML(p,o){
  o=o||{};
  const u=p.ultrasound, st=usEff(p), canEdit=usCanEdit();
  const cq=(u.clinicalQuestion||'').trim();
  const imName=u.performingDoctor||u.acceptedBy;
  let cls='usb-card', badge='', pos='', act='', foot='', drag='';
  if(o.kind==='scan'){
    cls+='scan';
    badge='<span class="usb-badge scan"><span class="d"></span>Scanning</span>';
    foot=`<span class="usb-wait live">${USB_CLOCK}Scanning · ${fmtWait(usScanMin(p))}</span>`;
    if(canEdit) act=`<button class="usx-btn primary" data-act="complete" data-pid="${p.id}">Complete Ultrasound</button>`;
  }else if(o.kind==='info'){
    cls+='warn';
    badge='<span class="usb-badge info">Needs Info</span>';
    const held=u.createdAt?Math.max(0,Math.round((now-u.createdAt)/60000)):0;
    foot=`<span class="usb-wait warn">${USB_CLOCK}Incomplete ${fmtWait(held)}</span>`;
    if(canEdit) act=`<button class="usx-btn amber" data-act="moreinfo" data-pid="${p.id}">Request More Information</button>`;
  }else{
    const w=usWaitMin(p);
    pos=`<span class="usb-pos">#${o.pos}</span>`;
    if(st==='accepted'){ cls+='acc'; badge=`<span class="usb-badge acc">Accepted · ${bcEsc(drName(u.acceptedBy))}</span>`; }
    else if(o.next){ cls+='next'; badge='<span class="usb-badge next">Next</span>'; }
    foot=`<span class="usb-wait ${w>=US_WAIT_WARN?'warn':''}">${USB_CLOCK}Waiting ${fmtWait(w)}</span>`;
    if(canEdit){
      act = (st==='accepted')
        ? `<button class="usx-btn primary" data-act="start" data-pid="${p.id}">Start Ultrasound</button>`
        : `<button class="usx-btn" data-act="take" data-pid="${p.id}">Take Case</button>`;
      drag='<button type="button" class="usb-grip us-move" data-move="'+p.id+'" title="Drag to reorder, or use the arrow keys" aria-label="Move '+bcEsc(p.name||'')+' in the queue — position '+o.pos+'. Arrow keys move it.">'+USX_GRIP+'</button>';
    }
  }
  /* the shared circular patient medallion — same component Client Display and
     Next Up wear, so one patient reads the same everywhere in Pravix */
  return `<div class="${cls} priority-p${p.prio}" data-pid="${p.id}" ${(o.kind==='wait'&&canEdit)?'draggable="true"':''}>
    ${drag}
    <div class="usb-top">${pos}${badge}</div>
    <div class="usb-id">
      ${usAvatar(p)}
      <div class="usb-idb">
        <div class="usb-name"><b><button type="button" class="pvx-open us-open" aria-label="Open ultrasound case: ${bcEsc(p.name||'')}">${bcEsc((p.name||'').toUpperCase())}</button></b>
          <span class="prio prio-${p.prio}" style="width:20px;height:20px;font-size:0.625rem;flex:0 0 auto">${PRIO[p.prio].l}</span></div>
        <div class="usb-sub">${bcEsc([p.species,formatPatientAge(p)].filter(Boolean).join(' · ')||'—')}</div>
        <div class="usb-sub">ER · ${bcEsc(docShort(p.doctor))}</div>
      </div>
    </div>
    <div class="usb-cq"><span class="l">Clinical Question</span><p>${cq?bcEsc(cq):'<i>Not provided</i>'}</p></div>
<div class="usb-chips">${usxHistChips(p,2)}</div>
${usbRailHTML(p)}
<div class="usb-foot">${foot}<span class="usb-doc ${imName?'':'none'}">${imName?bcEsc(drName(imName)):'Unassigned'}</span></div>
${act}
</div>`;
}

/* Wire click-to-open + state actions on a rendered zone */
function usbWireZone(el){
  if(!el) return;
  el.querySelectorAll('.usb-card').forEach(c=>c.addEventListener('click',()=>{ if(!c.classList.contains('dragging')) openUsxCase(c.dataset.pid); }));
  el.querySelectorAll('[data-act]').forEach(b=>b.addEventListener('click',e=>{
    e.stopPropagation();
    const a=b.dataset.act, pid=b.dataset.pid;
    if(a==='take') usTakeCase(pid);
    else if(a==='start') usStartScan(pid);
    else if(a==='complete') openUsxCase(pid);          // findings live in the case workspace
    else if(a==='moreinfo') usRequestMoreInfo(pid);
  }));
}

/* Grid-aware drop target: nearest card centre, before/after by pointer x */
function usbDropTarget(wrap,x,y){
  const els=[...wrap.querySelectorAll('.usb-card:not(.dragging)')];
  if(!els.length) return null;
  let best=null,bestD=Infinity,before=true;
  els.forEach(el=>{
    const b=el.getBoundingClientRect(), cx=b.left+b.width/2, cy=b.top+b.height/2;
    const d=(x-cx)*(x-cx)+(y-cy)*(y-cy)*0.25;         // rows weighted loosely so sideways moves feel natural
    if(d<bestD){ bestD=d; best=el; before=x<cx; }
  });
  return {el:best, before:before};
}

function renderUsxBoard(){
  const q=usQueue(), prog=usInProgress(), needs=usNeedsInfo();
  const hint=document.getElementById('usxQHint2');
  if(hint) hint.textContent = usCanEdit()
    ? (q.length>1?'Drag to reorder · queue order is set by Internal Medicine':'Queue order is set by Internal Medicine')
    : 'View only · Internal Medicine controls the queue order';

  /* WAITING — the NEXT badge marks the next case still available to take,
     so an accepted case reads as "Accepted · Dr. X" instead of a generic wait. */
  const wrap=document.getElementById('usbWaiting');
  const wc=document.getElementById('usbWCount'); if(wc) wc.textContent='('+q.length+')';
  if(wrap){
    const nextIdx=q.findIndex(p=>usEff(p)!=='accepted');
    wrap.innerHTML = q.length
      ? q.map((p,i)=>usbCardHTML(p,{kind:'wait',pos:i+1,next:i===nextIdx})).join('')
      : '<div class="usx-quiet usb-empty" style="padding:34px 18px"><b>No patients waiting</b><span>Requests submitted from Flow appear here automatically.</span></div>';
    usbWireZone(wrap);
    if(usCanEdit()){
      wrap.querySelectorAll('.usb-card').forEach(c=>{
        c.addEventListener('dragstart',e=>{ _usxDrag=c.dataset.pid; c.classList.add('dragging'); e.dataTransfer.effectAllowed='move'; });
        c.addEventListener('dragend',()=>{ c.classList.remove('dragging'); _usxDrag=null; renderUltrasound(); });
      });
    }
    if(!wrap._usbWired){
      wrap._usbWired=true;
      wrap.addEventListener('dragover',e=>{
        if(!_usxDrag) return; e.preventDefault();
        const drag=wrap.querySelector('.usb-card.dragging'); if(!drag) return;
        const t=usbDropTarget(wrap,e.clientX,e.clientY); if(!t) return;
        if(t.before) wrap.insertBefore(drag,t.el); else wrap.insertBefore(drag,t.el.nextSibling);
      });
      wrap.addEventListener('drop',e=>{
        if(!_usxDrag) return; e.preventDefault();
        const _pvxQ0=pvxQueueSnap(); [...wrap.querySelectorAll('.usb-card')].forEach((c,i)=>{ const p=PATIENTS.find(x=>x.id===c.dataset.pid); if(p&&p.ultrasound) p.ultrasound.queuePosition=i+1; });
        _usxDrag=null;
        pvxQueueUndo(_pvxQ0);
        renderAll();
      });
    }
  }

  /* IN PROGRESS */
  const sc=document.getElementById('usbScanning');
  const scn=document.getElementById('usbSCount'); if(scn) scn.textContent='('+prog.length+')';
  if(sc){
    sc.innerHTML = prog.length
      ? prog.map(p=>usbCardHTML(p,{kind:'scan'})).join('')
      : '<div class="usx-quiet usb-empty"><b>No active scan</b><span>Take the next case from the queue.</span></div>';
    usbWireZone(sc);
  }

  /* QUEUE AT A GLANCE — a quiet read-out of the same live queue the cards
     above are built from. Nothing here is stored or hard-coded: the longest
     wait is the max of usWaitMin() across the waiting list, the priority
     counts are that list filtered by p.prio, and the scanning count is
     usInProgress().length. */
  const gl=document.getElementById('usbGlance');
  if(gl){
    const waits=q.map(p=>usWaitMin(p));
    const rows=[
      ['Longest waiting', waits.length?fmtWait(Math.max.apply(null,waits)):'—'],
      ['Priority 1 waiting', String(q.filter(p=>p.prio===1).length)],
      ['Priority 2 waiting', String(q.filter(p=>p.prio===2).length)],
      ['Currently scanning', String(prog.length)]
    ];
    gl.innerHTML='<div class="usb-legend">'+rows.map(r=>
      `<div class="usb-legrow"><span>${r[0]}</span><b>${bcEsc(r[1])}</b></div>`).join('')+'</div>';
  }

  /* NEEDS INFORMATION — held out of the actionable queue until complete */
  const nd=document.getElementById('usbNeeds');
  const ndc=document.getElementById('usbNCount'); if(ndc) ndc.textContent='('+needs.length+')';
  if(nd){
    nd.innerHTML = needs.length
      ? needs.map(p=>usbCardHTML(p,{kind:'info'})).join('')
      : '<div class="usx-quiet usb-empty"><b>All requests complete</b><span>Incomplete requests are held here.</span></div>';
    usbWireZone(nd);
  }
}

/* ── IM presence — inferred Scanning + manual Available/Unavailable ── */
function renderUsxPresence(mountId){
  const el=document.getElementById(mountId); if(!el) return;
  if(!IM_DOCTORS.length){ el.innerHTML='<div class="usx-imnone">No ultrasound doctor currently assigned</div>'; return; }
  const prog=usInProgress();
  const rows=IM_DOCTORS.map(d=>{
    const scanning=prog.find(p=>p.ultrasound.performingDoctorId===d.id||p.ultrasound.performingDoctor===d.name);
    const accepted=!scanning && usQueue().find(p=>usEff(p)==='accepted'&&(p.ultrasound.acceptedById===d.id||p.ultrasound.acceptedBy===d.name));
    const away=!scanning&&!accepted&&usDocUnavailable(d.id);
    const st=scanning?{t:'Scanning'+scanning.name,c:'scan'}:accepted?{t:'Accepted ·'+accepted.name,c:'acc'}:away?{t:'Unavailable',c:'off'}:{t:'Available',c:''};
    return `<div class="usx-imrow ${away?'off':''}" data-imid="${d.id}" title="${usCanEdit()?'Set as acting ultrasound doctor':''}">
      <span class="dav">${d.initials}</span>
      <div class="b"><b>Dr. ${bcEsc(d.name)}</b><span class="usx-imst ${st.c}">${bcEsc(st.t)}</span></div>
      ${usActingId===d.id&&usCanEdit()?'<span class="usx-acting">Acting</span>':''}
      ${usCanEdit()&&!scanning?`<button class="usx-imtoggle" data-imid="${d.id}" title="${away?'Mark available':'Mark unavailable'}">${away?'Set available':'Set unavailable'}</button>`:''}
    </div>`;
  }).join('');
  el.innerHTML=rows+(usCanEdit()?'<div class="usx-imhint">Tap a doctor to act as them — Take Case &amp; findings are recorded under the acting doctor.</div>':'');
  if(usCanEdit()){
    el.querySelectorAll('.usx-imrow').forEach(r=>r.addEventListener('click',()=>{ usActingId=r.dataset.imid; renderUsxPresence(mountId); }));
    el.querySelectorAll('.usx-imtoggle').forEach(b=>b.addEventListener('click',e=>{
      e.stopPropagation();
      const id=b.dataset.imid;
      usSetDocStatus(id, usDocUnavailable(id)?'available':'unavailable');
      renderUsxPresence(mountId);
    }));
  }
}

/* ── completed — compact rows with a Flags column ── */
function renderUsxCompleted(mountId,countId){
  const el=document.getElementById(mountId); if(!el) return;
  const done=usCompletedToday();
  const cEl=document.getElementById(countId); if(cEl) cEl.textContent=done.length;
  if(!done.length){
    el.innerHTML='<div class="usx-quiet"style="padding:30px 18px"><b>Nothing completed yet today</b><span>Completed ultrasounds stay listed here until hospital midnight.</span></div>';
    return;
  }
  el.innerHTML=`<div class="tablewrap"><table aria-label="Completed ultrasounds today">
    <thead><tr><th>Patient</th><th>Department</th><th>Requesting Doctor</th><th>Completed By</th><th>Requested</th><th>Started</th><th>Completed</th><th>Wait</th><th>Scan Time</th><th>Flags</th></tr></thead>
    <tbody>${done.map(p=>{
      const u=p.ultrasound;
      const wait=(u.requestedAt&&u.startedAt)?fmtWait(Math.max(0,Math.round((u.startedAt-u.requestedAt)/60000))):'—';
      const scan=u.startedAt?fmtWait(usScanMin(p)):'—';
      const flags=(u.criticalFinding?'<span class="usx-mini crit">Critical</span>':'')
                 +(u.doctorDiscussionNeeded?'<span class="usx-mini disc">Discussion</span>':'');
      return `<tr data-pid="${p.id}"><td class="pt"><b>${bcEsc(p.name||'')}</b></td>
        <td>ER</td><td>${bcEsc(docShort(p.doctor))}</td><td>${bcEsc(drName(u.performingDoctor))}</td>
        <td>${u.requestedAt?fmtTime(u.requestedAt):'—'}</td><td>${u.startedAt?fmtTime(u.startedAt):'—'}</td><td>${u.completedAt?fmtTime(u.completedAt):'—'}</td>
        <td>${wait}</td><td>${scan}</td><td><span class="usx-flagcell">${flags||'<span class="usx-mini none">—</span>'}</span></td></tr>`;
    }).join('')}</tbody></table></div>`;
el.querySelectorAll('tr[data-pid]').forEach(r=>r.addEventListener('click',()=>openUsxCase(r.dataset.pid)));
}

 
function usxAvg(list){ if(!list.length) return null; return Math.round(list.reduce((a,b)=>a+b,0)/list.length); }
function usxTodayMetrics(){
const done=usCompletedToday();
const waits=done.filter(p=>p.ultrasound.requestedAt&&p.ultrasound.startedAt).map(p=>Math.max(0,Math.round((p.ultrasound.startedAt-p.ultrasound.requestedAt)/60000)));
const scans=done.filter(p=>p.ultrasound.startedAt).map(p=>usScanMin(p));
return { done:done, waits:waits, scans:scans,
avgWait:usxAvg(waits), avgScan:usxAvg(scans),
longestWait:waits.length?Math.max.apply(null,waits):null,
crit:done.filter(p=>p.ultrasound.criticalFinding).length,
disc:done.filter(p=>p.ultrasound.doctorDiscussionNeeded).length };
}
function renderUsxCompStats(){
const row=document.getElementById('usxCompStats'); if(!row) return;
const m=usxTodayMetrics();


const A=CKPI_AC;
const over=(m.avgWait!==null && usAvgStatus(m.avgWait).k==='over');
const cards=[
{k:'ucdone', lab:'Completed Today', ac:m.done.length?A.green:A.neutral, raw:m.done.length,
val:String(m.done.length), chip:'Today', sub:'Since hospital midnight'},
{k:'ucwait', lab:'Average Wait', ac:m.avgWait===null?A.neutral:(over?A.amber:A.cyan), raw:m.avgWait,
val:m.avgWait===null?'—':fmtWait(m.avgWait), chip:over?'Above target':'Today', sub:'Request → scan start'},
{k:'ucscan', lab:'Average Scan Time', ac:m.avgScan===null?A.neutral:A.cyan, raw:m.avgScan,
val:m.avgScan===null?'—':fmtWait(m.avgScan), chip:'Today', sub:'Start → completion'},
{k:'uccrit', lab:'Critical Findings', ac:m.crit?A.red:A.neutral, raw:m.crit, val:String(m.crit),
chip:m.crit?'Flagged':'None', sub:m.crit?'Flagged today':'None flagged'},
{k:'ucdisc', lab:'Discussions Requested', ac:m.disc?A.amber:A.neutral, raw:m.disc, val:String(m.disc),
chip:m.disc?'Requested':'None', sub:m.disc?'Awaiting doctor follow-up':'None requested'}
];
ckpiSample('uscomp',cards);
row.innerHTML=cards.map((c,i)=>ckpiCard(c,i,'uscomp')).join('');
}


const USX_CLOSE='<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';


function usxClinBar(p,st,stLabel){
const u=p.ultrasound;
const elapsed = u.startedAt
? {v:fmtWait(usScanMin(p)), l:u.completedAt?'Scan time':'Scanning'}
: {v:fmtWait(usWaitMin(p)), l:'Waiting'};
const stColor = (st==='ready'||st==='next'||st==='in_progress') ?'var(--us-2)'
: (st==='incomplete') ?'var(--amber)'
:'var(--ink-500)';
return`<span class="cb-stat"><b>${bcEsc(p.room||'—')}</b><i>Location</i></span>`
+`<span class="cb-stat cb-status"><b><span class="cb-statusdot" aria-hidden="true" style="color:${stColor}"></span>${bcEsc(stLabel||'—')}</b><i>Status</i></span>`   /* PVX-N145 UR-04 */
+`<span class="cb-pill"><span class="cb-statuscol"><span class="prio prio-${p.prio}" style="width:24px;height:24px;font-size:0.6875rem">${PRIO[p.prio].l}</span><i>Priority</i></span></span>`
+`<span class="cb-stat"><b>${elapsed.v}</b><i>${elapsed.l}</i></span>`;
}
function usxEnsureDrawer(){
let scrim=document.getElementById('usxScrim'), drawer=document.getElementById('usxDrawer');
if(!scrim){ scrim=document.createElement('div'); scrim.id='usxScrim'; scrim.className='scrim usx-scrim'; document.body.appendChild(scrim); scrim.addEventListener('click',closeUsxCase); }
if(!drawer){ drawer=document.createElement('aside'); drawer.id='usxDrawer'; drawer.className='drawer usx-drawer'; drawer.setAttribute('aria-label','Ultrasound case workspace'); document.body.appendChild(drawer); }
return drawer;
}
function openUsxCase(pid){
const p=PATIENTS.find(x=>x.id===pid); if(!p||!p.ultrasound) return;
try{ window.__pvxUsFrom=document.activeElement; window.__pvxUsPid=pid; }catch(e){}
(function(){ var d=document.getElementById('usxDrawer')||usxEnsureDrawer(); if(d&&!d.__pvxObs){ d.__pvxObs=new MutationObserver(function(){ if(!d.classList.contains('open')&&window.__pvxUsPid){ var id=window.__pvxUsPid; window.__pvxUsPid=null; setTimeout(function(){ pvxUsRefocus(id,'case'); },80); setTimeout(function(){ pvxUsRefocus(id,'case'); },450); } }); d.__pvxObs.observe(d,{attributes:true,attributeFilter:['class']}); } })();   /* PVX-N145 UR-05: however the workspace closes (Escape, scrim, ✕) */
_usxCase=pid; _usxForceComplete=null;
usxEnsureDrawer();
fillUsxCase();
document.getElementById('usxScrim').classList.add('open');
document.getElementById('usxDrawer').classList.add('open');
}
function closeUsxCase(){
const _pvxPid=_usxCase; setTimeout(function(){ pvxUsRefocus(_pvxPid,'case'); },80); setTimeout(function(){ pvxUsRefocus(_pvxPid,'case'); },450);   /* PVX-N145 UR-05 */
_usxCase=null; _usxForceComplete=null;
const s=document.getElementById('usxScrim'), d=document.getElementById('usxDrawer');
if(s) s.classList.remove('open'); if(d) d.classList.remove('open');
try{ persist(); }catch(e){}
}
function usxQualityRows(p){
const u=p.ultrasound;
const cq=(u.clinicalQuestion||'').trim();
const hist=(p.reasonProblems||[]).length;
const dx=((u.diagnosticsNotes||'').trim())?true:usDiagnostics(p).length>0;
const row=(l,cls,t)=>`<div class="usx-qr"><span>${l}</span><b class="${cls}">${t}</b></div>`;
return row('Clinical Question', cq?'ok':'miss', cq?PVX_GI.check+' Complete':PVX_GI.warn+' Missing')
+ row('Relevant History', hist?'ok':'none', hist?PVX_GI.check+' Available':'— None recorded')
+ row('Relevant Diagnostics', dx?'ok':'none', dx?PVX_GI.check+' Added':'— None added');
}
function fillUsxCase(){
const p=PATIENTS.find(x=>x.id===_usxCase); if(!p||!p.ultrasound) return;
const drawer=usxEnsureDrawer();
const u=p.ultrasound, st=usEff(p), pos=usQueuePos(p);
const stLabel = st==='ready'? (pos===1?'Next':(pos?('#'+pos+' in Queue'):'In Queue')) : (USX_STATUS_LABEL[st]||st);
const lia=liaison(p.liaison);
const cq=(u.clinicalQuestion||'').trim();
const hist=(p.reasonProblems&&p.reasonProblems.length)
?'<ul class="us-list">'+p.reasonProblems.map(pr=>'<li>'+bcEsc(formatProblem(pr))+'</li>').join('')+'</ul>'
:'<div class="us-empty">No presenting problems recorded</div>';
const dg=usDiagnostics(p);
const dxHtml=(dg.length||((u.diagnosticsNotes||'').trim()))
? ((dg.length?'<ul class="us-list" style="margin-bottom:'+(u.diagnosticsNotes?'8px':'0')+'">'+dg.map(d=>'<li>'+bcEsc(d)+'</li>').join('')+'</ul>':'')
+((u.diagnosticsNotes||'').trim()?'<div class="usx-read">'+bcEsc(u.diagnosticsNotes.trim())+'</div>':''))
:'<div class="us-empty">None added by the requesting doctor</div>';
const canEdit=usCanEdit();
const waitLive = !u.startedAt;
const trow=(l,v,cls)=>`<div class="usx-trow"><span>${l}</span><b class="${cls||''}">${v}</b></div>`;
let timing='';
timing+=trow('Request submitted', u.requestedAt?fmtTime(u.requestedAt):'Not yet submitted', u.requestedAt?'':'dim');
timing+=trow(u.startedAt?'Waited':'Time waiting', u.requestedAt?fmtWait(u.startedAt?Math.max(0,Math.round((u.startedAt-u.requestedAt)/60000)):usWaitMin(p)):'—', waitLive?'live':'');
timing+=trow('Taken', u.acceptedAt?(fmtTime(u.acceptedAt)+' · '+drName(u.acceptedBy)):'—', u.acceptedAt?'':'dim');
timing+=trow('Scan started', u.startedAt?fmtTime(u.startedAt):'—', u.startedAt?'':'dim');
timing+=trow('Scan completed', u.completedAt?fmtTime(u.completedAt):'—', u.completedAt?'':'dim');
if(u.startedAt) timing+=trow(u.completedAt?'Scan time':'Scanning for', fmtWait(usScanMin(p)), u.completedAt?'':'live');
const seg=(id,val)=>`<div class="usx-seg" id="${id}">
      <button data-v="0" class="${!val?'on':''}" ${canEdit?'':'disabled'}>No</button>
      <button data-v="1" class="${val?'on'+(id==='usxCrit'?' danger':''):''}" ${canEdit?'':'disabled'}>Yes</button></div>`;
const noFindings=!(u.preliminaryFindings||'').trim();
let foot='';
if(canEdit){
if(st==='incomplete') foot=`<button class="btn primary" id="usxAct" data-act="moreinfo">Request More Information</button><div class="usx-footnote">Held out of the queue until the Clinical Question is provided.</div>`;
else if(st==='ready'||st==='next') foot=`<button class="btn primary" id="usxAct" data-act="take">Take Case</button><div class="usx-footnote">Assigns this case to ${bcEsc(usActingDoc()?('Dr. '+usActingDoc().name):'Internal Medicine')} and records the taken time.</div>`;
else if(st==='accepted') foot=`<button class="btn primary" id="usxAct" data-act="start">Start Ultrasound</button><div class="usx-footnote">Records the start time under ${bcEsc(drName(u.acceptedBy))}.</div>`;
else if(st==='in_progress'){
const warn=_usxForceComplete===p.id&&noFindings;
foot=`<button class="btn primary" id="usxAct" data-act="complete">Complete Ultrasound</button>`
+(warn?`<div class="usx-footnote warn">No preliminary findings entered — press again to complete without them.</div>`
:`<div class="usx-footnote">${noFindings?'Preliminary findings are strongly encouraged before completing.':'Saves findings, stamps completion, and updates status everywhere in Pravix.'}</div>`);
}
else foot=`<button class="btn primary" disabled>${PVX_GI.check} Completed ${u.completedAt?fmtTime(u.completedAt):''}</button>`;
} else {
foot=`<div class="usx-footnote">View only — Internal Medicine performs case actions.</div>`;
}



const avatar=mono(p,'patient-medallion patient-medallion--compact');   /* AVATARS n131 */
drawer.innerHTML=`
    <div class="drawer-head">
      <button class="close" id="usxClose" aria-label="Close">${USX_CLOSE}</button>
      <div class="usx-dh-eyebrow">Ultrasound Case · Internal Medicine</div>
      <div class="dh-top">
        ${avatar}
        <div class="d-name-wrap"><h2>${bcEsc((p.name+' '+(p.last||'')).trim())}</h2>
          <div class="sub">${bcEsc([p.species,formatPatientAge(p)].filter(Boolean).join(' · ')||'—')} · ${bcEsc(p.weight||'—')} · ${PRIO_LABEL[p.prio]||''}</div></div>
      </div>
      <div class="dh-tags">
        ${u.criticalFinding?'<span class="pill usxd-flag crit"><span class="d"></span>Critical Finding</span>':''}
        ${u.doctorDiscussionNeeded?'<span class="pill usxd-flag disc"><span class="d"></span>Discussion Requested</span>':''}
      </div>
    </div>
    <div class="drawer-body">
      <div class="clin-bar">${usxClinBar(p,st,stLabel)}</div>
      <p class="sect-title">Request</p>
      <div class="d-grid">
        <div class="d-cell"><div class="k">Department</div><div class="v">ER</div></div>
        <div class="d-cell"><div class="k">Requesting Doctor</div><div class="v">${bcEsc(docShort(p.doctor))}</div></div>
        <div class="d-cell"><div class="k">Current Location</div><div class="v">${bcEsc(p.room||'—')}</div></div>
        <div class="d-cell"><div class="k">Requested</div><div class="v">${u.requestedAt?fmtTime(u.requestedAt):'—'}</div></div>
        <div class="d-cell"><div class="k">Liaison</div><div class="v">${lia?bcEsc(lia.name):'—'}</div></div>
        <div class="d-cell"><div class="k">Study</div><div class="v">${bcEsc(u.study||'Abdominal Ultrasound')}</div></div>
      </div>
      <div class="us-sect"><p class="sect-title">Request Information</p>${usxQualityRows(p)}</div>
      <div class="us-sect"><p class="sect-title">Clinical Question</p>
        <div class="usx-cqbox ${cq?'':'missing'}">${cq?bcEsc(cq):'Not provided — request more information before scanning.'}</div></div>
      <div class="us-sect"><p class="sect-title">Relevant History</p>${hist}</div>
      <div class="us-sect"><p class="sect-title">Relevant Diagnostics</p>${dxHtml}</div>

      <p class="sect-title" style="margin-top:26px;">Internal Medicine</p>
      <div class="d-grid" style="margin-bottom:16px">
        <div class="d-cell"><div class="k">Assigned</div><div class="v">${u.acceptedBy?bcEsc(drName(u.acceptedBy)):'Unassigned'}</div></div>
        <div class="d-cell"><div class="k">Performing</div><div class="v">${u.performingDoctor?bcEsc(drName(u.performingDoctor)):'—'}</div></div>
      </div>
      <div class="us-sect"><p class="sect-title">Timing</p>${timing}</div>
      <div class="us-sect">
        <p class="sect-title">Internal Medicine Notes</p>
        <div class="us-sub" style="margin:-6px 0 6px">Workflow notes — separate from preliminary findings</div>
        ${canEdit?`<textarea class="us-input" id="usxNotes" placeholder="Add workflow notes for Internal Medicine…">${bcEsc(u.internalMedicineNotes||'')}</textarea>`
                 :`<div class="usx-read ${u.internalMedicineNotes?'':'empty'}">${u.internalMedicineNotes?bcEsc(u.internalMedicineNotes):'No IM notes'}</div>`}
        <p class="sect-title" style="margin:16px 0 8px">Preliminary Findings</p>
        ${canEdit?`<textarea class="us-input" id="usxFind" style="min-height:96px" placeholder="Enter preliminary ultrasound findings…">${bcEsc(u.preliminaryFindings||'')}</textarea>`
                 :`<div class="usx-read ${u.preliminaryFindings?'':'empty'}">${u.preliminaryFindings?bcEsc(u.preliminaryFindings):'No preliminary findings entered'}</div>`}
        <div class="usx-flagrow">
          <div><p class="sect-title">Critical Finding</p>${seg('usxCrit',!!u.criticalFinding)}</div>
          <div><p class="sect-title">Discussion Needed</p>${seg('usxDisc',!!u.doctorDiscussionNeeded)}</div>
        </div>
        ${u.criticalFinding?`<div class="usx-critbanner">CRITICAL FINDING${u.completedAt?' — ensure '+bcEsc(docShort(p.doctor))+' has been notified directly':' — will be flagged across Pravix on completion'}</div>`:''}
        ${u.doctorDiscussionNeeded?`<div class="usx-comm"><svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg><span>${bcEsc(drName(u.performingDoctor||u.acceptedBy||(usActingDoc()&&usActingDoc().name)))} requests discussion regarding ${bcEsc(p.name)}’s ultrasound with ${bcEsc(docShort(p.doctor))}.</span></div>`:''}
      </div>
    </div>
    <div class="drawer-foot">${foot}</div>`;
drawer.querySelector('#usxClose').onclick=closeUsxCase;
const notes=drawer.querySelector('#usxNotes');
if(notes){ notes.addEventListener('input',()=>{ u.internalMedicineNotes=notes.value; });
notes.addEventListener('change',()=>{ try{ persist(); }catch(e){} }); }
const find=drawer.querySelector('#usxFind');
if(find){ find.addEventListener('input',()=>{ u.preliminaryFindings=find.value; if(_usxForceComplete===p.id) _usxForceComplete=null; });
find.addEventListener('change',()=>{ try{ persist(); }catch(e){} }); }
const wireSeg=(id,key)=>{ const el=drawer.querySelector('#'+id); if(!el) return;
el.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{ if(!usCanEdit()) return; u[key]=b.dataset.v==='1'; try{ persist(); }catch(e){} fillUsxCase(); }));};
wireSeg('usxCrit','criticalFinding');
wireSeg('usxDisc','doctorDiscussionNeeded');
const act=drawer.querySelector('#usxAct');
if(act) act.addEventListener('click',()=>{
const a=act.dataset.act;
if(a==='take') usTakeCase(p.id);
else if(a==='start') usStartScan(p.id);
else if(a==='complete') usCompleteScan(p.id);
else if(a==='moreinfo'){ closeUsxCase(); usRequestMoreInfo(p.id); return; }
fillUsxCase();
});
}

 
try{(function usxWireShell(){
const nf=document.getElementById('navFlow'), nu=document.getElementById('navUltrasound');
if(nf) nf.addEventListener('click',e=>{ e.preventDefault(); switchApp('flow'); });
if(nu) nu.addEventListener('click',e=>{ e.preventDefault(); switchApp('ultrasound'); });
const nrNav=document.getElementById('navRounds');
/* n305: Rounds is its own page; its tab is a plain link */
const sw=document.getElementById('switcherUs');
if(sw) sw.addEventListener('click',e=>{ const b=e.target.closest('.seg'); if(b) switchUsView(b.dataset.usview); });
const el=document.getElementById('usxRole');
if(el) el.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{
usRole=b.dataset.role;
el.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b));
renderUltrasound();
if(_usxCase) fillUsxCase();
}));
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,10078)}

 
const COMPLETION = {
Discharged: {tlLabel:'Patient discharged', title:'Patient discharged', icon:'discharge', color:'var(--s-admitted)', stampKey:'dischargedAt'},
Admitted:   {tlLabel:'Patient admitted',   title:'Patient admitted',   icon:'check',     color:'var(--s-admitted)', stampKey:'admittedAt'},
Euthanized: {tlLabel:'Patient euthanized',  title:'Patient euthanized',  icon:'info',      color:'#8A82A8',           stampKey:'euthanizedAt'}
};
function completePatient(p, finalStatus){
const old=p.status, oldRoom=p.room;
const cfg=COMPLETION[finalStatus]||COMPLETION.Discharged;
const stamp=new Date();
p.status=finalStatus;
p.completed=true; p.active=false;
p.completedAt=stamp;
p[cfg.stampKey]=stamp;
p.totalMin=Math.round((stamp - p.arrival)/60000);
p.totalTimeInHospital=p.totalMin;
p.timeline.push({label: cfg.tlLabel, at:stamp, meta:`From ${old}`});
try{ rdOnFlowComplete(p, finalStatus); }catch(e){ console.warn('[rounds] couldn’t update Rounds for',p&&p.name,e); }   /* n252: was silent */

notify(cfg.title,`${bcEsc(p.name)} · ${p.hid}`, {icon: cfg.icon, color: cfg.color});
if(oldRoom && oldRoom!=='Lobby') notify(`${oldRoom} available`,'Ready for next patient', {icon:'room', color:'var(--s-admitted)'});
scheduleRender(function(){ if(activePatient===p.id) fillDrawer(p); });
}
 



function archiveList(){ return PATIENTS.filter(p=>isCompleted(p) && p.completedAt && isTodayHosp(p.completedAt)).sort((a,b)=>(b.completedAt||0)-(a.completedAt||0)); }
function renderComplete(){
const dEl=document.getElementById('dischCount'), aEl=document.getElementById('admitCount'), eEl=document.getElementById('euthCount'), tEl=document.getElementById('czTotal');
const _dT=completedTodayCount('Discharged'), _aT=completedTodayCount('Admitted'), _eT=completedTodayCount('Euthanized');
if(dEl) dEl.textContent=_dT;
if(aEl) aEl.textContent=_aT;
if(eEl) eEl.textContent=_eT;
if(tEl) tEl.textContent=_dT+_aT+_eT;
const list=document.getElementById('czList'); if(!list) return;
const arch=archiveList();
list.innerHTML = arch.length ? arch.map(p=>`
    <div class="cz-item" data-pid="${p.id}">${mono(p,'patient-medallion patient-medallion--compact')}
      <div class="cz-main"><div class="cz-name">${bcEsc(p.name)} ${bcEsc(p.last)}</div>
        <div class="cz-sub">${p.doctor==='unassigned'?'No doctor':docShort(p.doctor)} · ${fmtWait(p.totalMin||0)} total</div></div>
      <div class="cz-rt"><span class="pill st-${p.status.toLowerCase()}"><span class="d"></span>${p.status}</span>
        <span class="cz-time">${p.completedAt?fmtTime(p.completedAt):''}</span></div>
    </div>`).join('') :`<div class="empty-mini empty-mini--stage"><div class="ico">${EMPTY_ICON}</div><b>No completions yet today</b></div>`;
list.querySelectorAll('.cz-item').forEach(n=>n.onclick=()=>openDrawer(n.dataset.pid));
}
/* n333: Flow only */

 
function moveRoom(p,newRoom){
const old=p.room;
if(old===newRoom) return;
const stamp=new Date();
p.room=newRoom;
p.roomSince=stamp;
p.timeline.push({label:`Moved from ${old} to ${newRoom}`, at:stamp, meta:''});
notify('Patient moved',`${bcEsc(p.name)} · ${old} → ${newRoom}`, {icon:'move', color:STATUSES[p.status].color});
if(old!=='Lobby'&& !PATIENTS.some(x=>x.id!==p.id && isActive(x) && x.room===old))
notify(`${old} available`,'Ready for next patient', {icon:'room', color:'var(--s-admitted)'});
scheduleRender(function(){ if(activePatient===p.id) fillDrawer(p); });
}

function canDropRoom(p,target){
if(!p || !target || p.room===target) return false;
if(target==='Lobby'|| target==='Treatment') return true;
if(!ROOMS.includes(target)) return false;
return !PATIENTS.some(x=>x.id!==p.id && isActive(x) && x.room===target);
}

function showConfirm(title, okLabel, onOk, opts){
opts=opts||{};
document.getElementById('confirmTitle').textContent=title;
document.getElementById('confirmOk').textContent=okLabel;
const sub=document.getElementById('confirmSub');
sub.textContent=opts.sub||''; sub.style.display=opts.sub?'':'none';
const ok=document.getElementById('confirmOk');
ok.classList.toggle('danger', !!opts.danger);
ok.classList.remove('is-confirming','is-success');
const scrim=document.getElementById('confirmScrim'), box=document.getElementById('confirmBox');
const close=()=>{scrim.classList.remove('open');box.classList.remove('open');};
scrim.classList.add('open');box.classList.add('open');
{ const cb=document.getElementById('confirmCancel'); cb.textContent=opts.cancelLabel||'Cancel'; cb.onclick=()=>{ close(); if(opts.onCancel) opts.onCancel(); }; }
document.getElementById('confirmScrim').onclick=close;
if(opts.fancyConfirm){


box.classList.add('confirm-fancy');
ok.innerHTML='<span class="success-ring" aria-hidden="true"></span>'
+'<span class="confirm-content"><svg class="confirm-icon" viewBox="0 0 18 18" aria-hidden="true"><path d="M3.7 9.2 7.1 12.4 14.1 5.6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="confirm-label"></span></span>'
+'<span class="shortcut" aria-hidden="true">↵</span>';
ok.querySelector('.confirm-label').textContent=okLabel;
const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion:reduce)').matches;
ok.onclick=()=>{
if(ok.classList.contains('is-confirming')) return;
if(reduce){ close(); onOk(); return; }
ok.classList.add('is-confirming');
const lbl=ok.querySelector('.confirm-label'); if(lbl) lbl.textContent='Confirming…';
setTimeout(()=>{ if(lbl) lbl.textContent='Confirmed'; ok.classList.add('is-success');
setTimeout(()=>{ close(); onOk(); }, 720); }, 520);
};
} else {
box.classList.remove('confirm-fancy');
ok.textContent=okLabel;
ok.onclick=()=>{close();onOk();};
}
}
 
try{(function(){var ok=document.getElementById('confirmOk'); if(!ok) return;
ok.addEventListener('pointermove',function(e){ if(!document.getElementById('confirmBox').classList.contains('confirm-fancy')) return; var r=ok.getBoundingClientRect(); ok.style.setProperty('--mx',(e.clientX-r.left)+'px'); ok.style.setProperty('--my',(e.clientY-r.top)+'px'); });
ok.addEventListener('pointerleave',function(){ ok.style.setProperty('--mx','50%'); ok.style.setProperty('--my','50%'); });
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,10221)}



function renderRooms(){
const occ=PATIENTS.filter(p=>isActive(p)).length;
document.getElementById('roomLive').textContent=`${PATIENTS.filter(p=>isActive(p)&&p.room!=='Lobby').length} ROOMS IN USE`;
const grid=document.getElementById('roomGrid');
const cards=ROOMS.map(rm=>{
const occupants=PATIENTS.filter(p=>isActive(p)&&p.room===rm);
const spec=ROOM_SPEC[rm];
if(rm==='Lobby'){
const waiting=occupants.length;
return`<div class="room ${waiting?'occupied':''}" data-room="${rm}" data-room-name="${rm}">
        ${waiting?`<div class="room-accent" style="background:var(--s-waiting)"></div>`:''}
        <div class="r-top"><div><div class="r-name"><button type="button" class="pvx-open" data-loc="Lobby" aria-label="Open Lobby">Lobby</button></div><div class="r-spec">Waiting area</div></div>
          <span class="r-state ${waiting?'clean':'avail'}">${waiting?waiting+' Waiting':'Empty'}</span></div>
        ${waiting?occupants.slice(0,3).map(p=>`<div class="r-pt r-drag" draggable="true" data-pid="${p.id}" style="margin-bottom:8px">${mono(p,'patient-medallion patient-medallion--compact','width:30px;height:30px;font-size:0.6875rem')}<div class="info"><b><button type="button" class="pvx-open" data-pid="${p.id}" aria-label="Open patient: ${bcEsc(p.name)}">${bcEsc(p.name)}</button><button type="button" class="pvx-move" aria-haspopup="menu" aria-expanded="false" data-pid="${p.id}" data-kind="room" aria-label="Move ${bcEsc(p.name)} to another room" title="Move to another room">${PVX_MOVE_ICON}</button></b><span>${fmtWait(waitMinutes(p))} · ${PRIO[p.prio].l}</span></div></div>`).join('')+(waiting>3?`<div class="muted" style="font-size:0.75rem;margin-top:4px">+${waiting-3} more</div>`:''):`<div class="r-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg>No patients waiting</div>`}
      </div>`;
}
const p=occupants[0];
if(!p){
return`<div class="room" data-room="${rm}" data-room-name="${rm}">
        <div class="r-top"><div><div class="r-name">${rm}</div>${spec?`<div class="r-spec">${spec}</div>`:'<div class="r-spec">&nbsp;</div>'}</div>
          <span class="r-state avail">Available</span></div>
        <div class="r-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="10" width="18" height="10" rx="2"/><path d="M6 10V7a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v3"/></svg>Ready for next patient</div>
      </div>`;
}
const rmin=roomMinutes(p); const rcls=rmin>120?'crit':rmin>60?'warn':'';
return`<div class="room occupied r-drag" draggable="true" data-pid="${p.id}" data-room-name="${rm}"> <div class="room-accent" style="background:${STATUSES[p.status].color}"></div> <div class="r-top"><div><div class="r-name">${rm}</div>${spec?`<div class="r-spec">${spec}</div>`:'<div class="r-spec">&nbsp;</div>'}</div> <span class="r-state busy">In Use</span><button type="button" class="pvx-move" aria-haspopup="menu" aria-expanded="false" data-pid="${p.id}" data-kind="room" aria-label="Move ${bcEsc(p.name)} to another room" title="Move to another room">${PVX_MOVE_ICON}</button></div>
      <div class="r-pt">${mono(p,'patient-medallion patient-medallion--compact')}<div class="info"><b><button type="button" class="pvx-open" data-pid="${p.id}" aria-label="Open patient: ${bcEsc(p.name)} ${bcEsc(p.last)} · ${rm}">${bcEsc(p.name)} ${bcEsc(p.last)}</button></b><span>${bcEsc(p.species)} · ${bcEsc(compactProblems(p).slice(0,26))}${compactProblems(p).length>26?'…':''}</span></div></div>
      ${typeof fgRoom==='function'?fgRoom(p):''}
      <div class="r-foot"><div class="dctr">${p.doctor==='unassigned'?'<span class="muted">No doctor</span>':docAv(p.doctor)+doc(p.doctor).name}</div>
        <div class="r-right"><span class="r-timer ${rcls}" title="Time in ${rm}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>${fmtWait(rmin)}</span>${statusPill(p.status)}</div></div>
    </div>`;
});

const ti = ROOMS.indexOf('Room 7');
cards.splice(ti+1, 0, treatmentCard());
grid.innerHTML = cards.join('');
grid.querySelectorAll('.room.occupied[data-pid]').forEach(n=>n.onclick=()=>openDrawer(n.dataset.pid));

grid.querySelectorAll('.room[data-room-name="Lobby"], .room[data-room-name="Treatment"]').forEach(card=>{
card.style.cursor='pointer';
card.onclick=()=>openLocDrawer(card.dataset.roomName);
});
wireRoomDnD();
}


function treatmentCard(){
const occ = PATIENTS.filter(p=>isActive(p) && p.room==='Treatment');
if(!occ.length){
return`<div class="room" data-room-name="Treatment">
        <div class="room-accent" style="background:#2FB6B9"></div>
        <div class="r-top"><div><div class="r-name">Treatment</div><div class="r-spec">ICU • Treatment • Wards</div></div>
          <span class="r-state avail">Available</span></div>
        <div class="r-empty"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="10" width="18" height="10" rx="2"/><path d="M6 10V7a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v3"/></svg>No patients</div>
      </div>`;
}
const lead=occ[0], rmin=roomMinutes(lead);
const rows = occ.slice(1,4).map(p=>`
      <div class="r-pt r-drag" draggable="true" data-pid="${p.id}" style="margin-top:9px;padding-top:9px;border-top:1px solid var(--glass-hairline)"> ${mono(p,'patient-medallion patient-medallion--compact')}<div class="info"><b><button type="button" class="pvx-open" data-pid="${p.id}" aria-label="Open patient: ${bcEsc(p.name)} ${bcEsc(p.last)}">${bcEsc(p.name)} ${bcEsc(p.last)}</button><button type="button" class="pvx-move" aria-haspopup="menu" aria-expanded="false" data-pid="${p.id}" data-kind="room" aria-label="Move ${bcEsc(p.name)} to another room" title="Move to another room">${PVX_MOVE_ICON}</button></b><span>${bcEsc(p.species)} · ${p.status}</span></div></div>`).join('');
const more = occ.length>4 ?`<div class="muted" style="font-size:0.75rem;margin-top:6px">+${occ.length-4} more in treatment</div>`:'';
return`<div class="room occupied" data-room-name="Treatment"> <div class="room-accent" style="background:#2FB6B9"></div> <div class="r-top"><div><div class="r-name"><button type="button" class="pvx-open" data-loc="Treatment" aria-label="Open Treatment">Treatment</button></div><div class="r-spec">ICU • Treatment • Wards</div></div>
        <span class="r-state busy">In Use</span></div>
      <div class="r-pt r-drag" draggable="true" data-pid="${lead.id}">${mono(lead,'patient-medallion patient-medallion--compact')}<div class="info"><b><button type="button" class="pvx-open" data-pid="${lead.id}" aria-label="Open patient: ${bcEsc(lead.name)} ${bcEsc(lead.last)}">${bcEsc(lead.name)} ${bcEsc(lead.last)}</button><button type="button" class="pvx-move" aria-haspopup="menu" aria-expanded="false" data-pid="${lead.id}" data-kind="room" aria-label="Move ${bcEsc(lead.name)} to another room" title="Move to another room">${PVX_MOVE_ICON}</button></b><span>${bcEsc(lead.species)} · ${bcEsc(compactProblems(lead).slice(0,26))}${compactProblems(lead).length>26?'…':''}</span></div></div>
      ${typeof fgRoom==='function'?fgRoom(lead):''}${rows}${more}
      <div class="r-foot"><div class="dctr">${lead.doctor==='unassigned'?'<span class="muted">No doctor</span>':docAv(lead.doctor)+doc(lead.doctor).name}</div>
        <div class="r-right"><span class="r-timer" title="Time in Treatment"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>${fmtWait(rmin)}</span>${statusPill(lead.status)}</div></div>
    </div>`;
}
let roomDragId=null;
function wireRoomDnD(){
const grid=document.getElementById('roomGrid');
grid.querySelectorAll('.r-drag[draggable="true"]').forEach(el=>{
el.addEventListener('dragstart',e=>{
roomDragId=el.dataset.pid; el.classList.add('dragging');
e.dataTransfer.effectAllowed='move';
const p=PATIENTS.find(x=>x.id===roomDragId);
grid.querySelectorAll('.room').forEach(r=>{ if(canDropRoom(p,r.dataset.roomName)) r.classList.add('room-available'); });
});
el.addEventListener('dragend',()=>{
el.classList.remove('dragging'); roomDragId=null;
grid.querySelectorAll('.room').forEach(r=>{ r.classList.remove('room-available','room-drop','room-nodrop'); r._pvxN=0; });
});
});
grid.querySelectorAll('.room').forEach(room=>{
const target=room.dataset.roomName;
room.addEventListener('dragenter',()=>{ if(!roomDragId) return; room._pvxN=(room._pvxN||0)+1; if(room._pvxN!==1) return;   /* PVX-N192 */
const p=PATIENTS.find(x=>x.id===roomDragId); if(p&&p.room!==target&&!canDropRoom(p,target)&&window.pvxSay) pvxSay(target+' is occupied'); });
room.addEventListener('dragover',e=>{
if(!roomDragId) return;
const p=PATIENTS.find(x=>x.id===roomDragId);
if(p && p.room===target) return;
e.preventDefault();
const ok=canDropRoom(p,target);
e.dataTransfer.dropEffect=ok?'move':'none';   /* PVX-N192: refused before release - "not allowed", and the patient slides back */
room.classList.toggle('room-drop',ok);
room.classList.toggle('room-nodrop',!ok);
});
room.addEventListener('dragleave',()=>{ if(room._pvxN>1){ room._pvxN--; return; } room._pvxN=0; room.classList.remove('room-drop','room-nodrop'); });
room.addEventListener('drop',e=>{
e.preventDefault();
room.classList.remove('room-drop','room-nodrop'); room._pvxN=0;
const p=PATIENTS.find(x=>x.id===roomDragId);
if(!p || p.room===target) return;
if(!canDropRoom(p,target)){ toast('Room already occupied'); return; }
if(target==='Comfort Room'){ showConfirm('Move patient to Comfort Room?','Move patient',()=>moveRoom(p,target)); }
else moveRoom(p,target);
});
});
}



/* n333: Flow only */
/* n333: Flow only */
 
try{(function initResusBurst(){
var t=document.getElementById('dTimeline'); if(!t) return;
t.addEventListener('click', function(e){
var tg=e.target.closest && e.target.closest('.resus-burst-toggle'); if(!tg) return;
var b=tg.closest('.resus-burst'); if(!b) return;
var open=b.classList.toggle('open'); tg.setAttribute('aria-expanded', open?'true':'false');
});
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,10352)}
 
try{(function initTimelineToggle(){
var head=document.getElementById('dTimelineHead'), tl=document.getElementById('dTimeline'); if(!head||!tl) return;
function toggle(){ var willOpen=tl.classList.contains('collapsed'); tl.classList.toggle('collapsed'); head.setAttribute('aria-expanded', willOpen?'true':'false');
if(willOpen){ tl.classList.remove('tl-animate'); void tl.offsetWidth; tl.classList.add('tl-animate'); } }
head.addEventListener('click', toggle);
head.addEventListener('keydown', function(e){ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); toggle(); } });
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,10361)}

 
function locPatients(loc){ return PATIENTS.filter(p=>isActive(p) && p.room===loc); }
/* n333: Flow only */
/* n333: Flow only */
function renderLocDrawer(){
if(!activeLoc) return;
const loc=activeLoc, list=locPatients(loc);
const word = loc==='Lobby'? (list.length===1?'patient waiting':'patients waiting')
: (list.length===1?'patient in treatment':'patients in treatment');
document.getElementById('locTitle').textContent=loc;
document.getElementById('locSub').textContent=`${list.length} ${word}`;
document.getElementById('locHint').style.display = list.length ?'':'none';
const body=document.getElementById('locBody');
if(!list.length){
const msg = loc==='Lobby'?'No patients waiting in Lobby':'No patients';
body.innerHTML =`<div class="empty" style="padding:56px 20px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/></svg><b>${msg}</b><span>Drag patients here from the Rooms grid</span></div>`;
return;
}
body.innerHTML = list.map(p=>{
const inLoc=roomMinutes(p), total=waitMinutes(p);
return`<div class="loc-pt r-drag" draggable="true" data-pid="${p.id}">
      ${mono(p,'patient-medallion patient-medallion--compact')}
      <div class="lp-main">
        <div class="lp-name">${bcEsc(p.name)} ${bcEsc(p.last)}</div>
        <div class="lp-reason">${bcEsc(p.species)} · ${bcEsc(p.reason)}</div>
        <div class="lp-tags"><span class="prio prio-${p.prio}" style="width:22px;height:22px;font-size:0.625rem">${PRIO[p.prio].l}</span>${statusPill(p.status)}
          ${p.doctor==='unassigned'?'<span class="muted" style="font-size:0.75rem">No doctor assigned</span>':`<span class="lp-doc">${docAv(p.doctor)}${doc(p.doctor).name}</span>`}</div>
        <div class="lp-meta"><span>${loc}: <b>${fmtWait(inLoc)}</b></span><span>Hospital: <b>${fmtWait(total)}</b></span></div>
      </div>
    </div>`;
}).join('');

body.querySelectorAll('.loc-pt').forEach(row=>{
row.addEventListener('dragstart',e=>{
roomDragId=row.dataset.pid; row.classList.add('dragging'); e.dataTransfer.effectAllowed='move';
const p=PATIENTS.find(x=>x.id===roomDragId);
document.querySelectorAll('#roomGrid .room').forEach(r=>{ if(canDropRoom(p,r.dataset.roomName)) r.classList.add('room-available'); });
});
row.addEventListener('dragend',()=>{
row.classList.remove('dragging'); roomDragId=null;
document.querySelectorAll('#roomGrid .room').forEach(r=>{ r.classList.remove('room-available','room-drop','room-nodrop'); r._pvxN=0; });
});
row.addEventListener('click',()=>{ if(!row.classList.contains('dragging')){ const pid=row.dataset.pid; closeLocDrawer(); openDrawer(pid); } });
});
}


let CURRENT_USER='Daniel Giordano';
function userDisplayName(u){ if(!u) return CURRENT_USER; if(u.displayName && u.displayName.trim()) return u.displayName.trim(); var lp=((u.email||'').split('@')[0]||''); if(lp.indexOf('.')>-1||lp.indexOf('_')>-1){ return lp.split(/[._]+/).filter(Boolean).map(function(w){return w.charAt(0).toUpperCase()+w.slice(1).toLowerCase();}).join(' '); } return'Front Desk'; }
const RECORDS_STATUS={
not_requested:{label:'Not requested', color:'#86868b'},
requested:{label:'Requested', color:'#3B82C4'},
partial:{label:'Partial', color:'#C98A1A'},
received:{label:'Received', color:'#3B9E74'},
unable:{label:'Unable to obtain', color:'var(--priority-p1)'}
};
const RECORD_METHODS=['Phone','Email'];
const REC_ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>';
function defaultRecords(){ return {status:'not_requested', pdvm:'', method:'', note:'', requestedBy:'', requestedAt:null, history:[]}; }
function getRecords(p){ if(!p.records) p.records=defaultRecords(); return p.records; }
function requestRecords(p){
const r=getRecords(p); if(r.status!=='not_requested') return;
const at=new Date();
r.status='requested'; r.requestedBy=CURRENT_USER; r.requestedAt=at;
r.history.push({status:'requested', by:CURRENT_USER, at});
p.timeline.push({label:'pDVM records requested', at, meta:CURRENT_USER});
recExpanded=true;
notify('Records requested',`${bcEsc(p.name)} · pDVM records`, {icon:'info', color:'#3B82C4'});
renderAll(); if(activePatient===p.id) fillDrawer(p);
}
function setRecordStatus(p, status){
const r=getRecords(p); if(r.status===status) return;
r.status=status; r.history.push({status, by:CURRENT_USER, at:new Date()});
renderAll(); if(activePatient===p.id) fillDrawer(p);
}
function cprPill(p){
const conf = p.resusStatus==='confirmed'?'Confirmed by staff':'Client preference recorded';
const when = p.resusRecordedAt?fmtTime(p.resusRecordedAt):'';
const title=('Resuscitation: CPR · '+conf+(when?' · '+when:'')).replace(/"/g,'&quot;');

var d='M1 13 C4 13,5 13,7 13 C8 13,9 11.8,10.2 11.3 C11.4 10.8,12.2 12.1,13.4 13 L16 13 L17.2 14.3 L18.5 10.5 L20.1 2.7 L21.6 21.4 L23.2 12.2 L26 13 C28 13,29 12.8,30 12.5 C32 11.2,33.4 9.8,35 10.2 C37 10.7,38 12.5,40 13 L42 13 C45 13,46 13,48 13 C49 13,50 11.8,51.2 11.3 C52.4 10.8,53.2 12.1,54.4 13 L57 13 L58.2 14.3 L59.5 10.5 L61.1 2.7 L62.6 21.4 L64.2 12.2 L67 13 C69 13,70 12.8,71 12.5 C72.5 11.4,73.5 10.4,75 10.8';
return'<span class="cpr-pill" role="button" tabindex="0" aria-label="Resuscitation: CPR — tap to change" title="'+title+'"><span class="ecg" aria-hidden="true"><svg class="ecg-svg" viewBox="0 0 76 26" preserveAspectRatio="xMidYMid meet"><path class="ecg-base" d="'+d+'"/><path class="ecg-live" d="'+d+'"/><circle class="ecg-dot" cx="1" cy="13" r="1.7"/></svg></span><span class="label">CPR</span></span>';
}


var CprEcg=(function(){
var raf=null, t0=null, live=null, dot=null, len=0; var DUR=2750;
function stop(){ if(raf){ cancelAnimationFrame(raf); raf=null; } t0=null; }
function frame(ts){
if(!live || !document.body.contains(live)){ stop(); return; }
if(t0===null) t0=ts;
var prog=((ts-t0)%DUR)/DUR;
var pt=live.getPointAtLength(prog*len);
dot.setAttribute('cx', pt.x.toFixed(2)); dot.setAttribute('cy', pt.y.toFixed(2));
live.style.strokeDashoffset=(len*(1-prog)).toFixed(2);
raf=requestAnimationFrame(frame);
}
function mount(){
stop();
var root=document.getElementById('dResus');

live = root ? root.querySelector('.cpr-pill .ecg-live, .dnr-pill .flatline-live') : null;
dot  = root ? root.querySelector('.cpr-pill .ecg-dot, .dnr-pill .flatline-dot')  : null;
if(!live || !dot){ live=null; return; }
try{ len=live.getTotalLength(); }catch(e){ len=0; }
if(!len){ live=null; return; }
live.style.strokeDasharray=len;
live.style.strokeDashoffset=len;
raf=requestAnimationFrame(frame);
}
return { mount:mount, stop:stop };
})();


function setResusPref(p, pref){
if(!p || (pref!=='CPR'&& pref!=='DNR') || p.resusPref===pref) return;
const at=new Date();
try{ if(p.publicToken&&p.resusPref) (_fxStaffResus[p.publicToken]=_fxStaffResus[p.publicToken]||{})[fxResusKey(p.resusPref,p.resusRecordedAt)]=1; }catch(e){}   /* the state being replaced */
p.resusPref=pref;
p.resusStatus='confirmed';
p.resusSource='staff_flow';
p.resusRecordedAt=at;
p.resusRequest=null;   /* staff decided */
if(!Array.isArray(p.resusHistory)) p.resusHistory=[];
p.resusHistory.push({ pref:pref, source:'staff_flow', at:at.toISOString(), by:CURRENT_USER });
if(Array.isArray(p.timeline)) p.timeline.push({ label:'Resuscitation preference: '+pref, at:at, meta:'Updated · '+CURRENT_USER });


try{ if(typeof Backend!=='undefined'&& Backend && Backend._pubResus && p.publicToken){ Backend._pubResus[p.publicToken]={ pref:pref, status:'confirmed', at:at.toISOString() }; } }catch(e){}
notify('Resuscitation updated', (p.name||'Patient')+' · '+pref, {icon:'info', color: pref==='CPR'?'var(--s-admitted)':'#8B4DB5'});
scheduleRender(function(){ if(activePatient===p.id) fillDrawer(p); });
}
function closeResusChooser(){ var pop=document.getElementById('resusPop'); if(pop) pop.remove();
document.removeEventListener('mousedown', _resusOutside, true); document.removeEventListener('keydown', _resusKey, true); }
function _resusOutside(e){ var pop=document.getElementById('resusPop');
if(pop && !pop.contains(e.target) && !(e.target.closest && e.target.closest('.cpr-pill,.dnr-pill,.resus-set'))) closeResusChooser(); }
function _resusKey(e){ if(e.key==='Escape'){ e.stopPropagation(); closeResusChooser(); } }
function openResusChooser(pillEl){
const p=PATIENTS.find(x=>x.id===activePatient); if(!p || isCompleted(p)){ return; }
closeResusChooser();
var cur=p.resusPref;
var check='<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
var pop=document.createElement('div'); pop.className='resus-pop'; pop.id='resusPop'; pop.setAttribute('role','menu');
['CPR','DNR'].forEach(function(v){
var b=document.createElement('button'); b.type='button';
b.className='rp-opt '+(v==='CPR'?'cpr':'dnr')+(cur===v?' active':'');
b.setAttribute('role','menuitemradio'); b.setAttribute('aria-checked', cur===v?'true':'false');
b.innerHTML='<span class="rp-dot" aria-hidden="true"></span><span>'+v+'</span><span class="rp-check" aria-hidden="true">'+check+'</span>';
b.onclick=function(){ setResusPref(p, v); closeResusChooser(); };
pop.appendChild(b);
});
document.body.appendChild(pop);
var r=pillEl.getBoundingClientRect(), pw=pop.offsetWidth, ph=pop.offsetHeight, vw=window.innerWidth, vh=window.innerHeight;
var left=r.left; if(left+pw>vw-8) left=vw-8-pw; if(left<8) left=8;
var top=r.bottom+6; if(top+ph>vh-8) top=r.top-6-ph;
pop.style.left=left+'px'; pop.style.top=top+'px';
var first=pop.querySelector('.rp-opt.active')||pop.querySelector('.rp-opt'); if(first) first.focus();
setTimeout(function(){ document.addEventListener('mousedown', _resusOutside, true); document.addEventListener('keydown', _resusKey, true); },0);
}
try{(function initResusChooser(){
var dr=document.getElementById('dResus'); if(!dr) return;
dr.addEventListener('click', function(e){ var pill=e.target.closest && e.target.closest('.cpr-pill,.dnr-pill,.resus-set'); if(pill) openResusChooser(pill); });
dr.addEventListener('keydown', function(e){ if(e.key==='Enter'||e.key===' '){ var pill=e.target.closest && e.target.closest('.cpr-pill,.dnr-pill,.resus-set'); if(pill){ e.preventDefault(); openResusChooser(pill); } } });
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,10535)}
function dnrPill(p){
const conf = p.resusStatus==='confirmed'?'Confirmed by staff':'Client preference recorded';
const when = p.resusRecordedAt?fmtTime(p.resusRecordedAt):'';
const title=('Resuscitation: DNR · '+conf+(when?' · '+when:'')).replace(/"/g,'&quot;');
return'<span class="dnr-pill" role="button" tabindex="0" aria-label="Resuscitation: DNR — tap to change" title="'+title+'"><span class="flatline" aria-hidden="true"><svg class="flatline-svg" viewBox="0 0 76 26" preserveAspectRatio="xMidYMid meet"><path class="flatline-base" d="M1 13 H75"/><path class="flatline-live" d="M1 13 H75"/><circle class="flatline-dot" cx="1" cy="13" r="1.7"/></svg></span><span class="label">DNR</span></span>';
}
/* n333: Flow only */
/* n333: Flow only */
const RESUS_ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M22 12h-4l-3 8-6-16-3 8H2"/></svg>';
 
function resusPill(p){ return _fxResusPill(p)+fxResusReqHTML(p); }
function _fxResusPill(p){
if(!p.resusPref) return'<span class="resus-set" role="button" tabindex="0" aria-label="Set resuscitation preference — CPR or DNR" title="Set resuscitation (CPR / DNR)"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h4l2-5 3 10 2-7 1.5 2H21"/></svg><span>Resuscitation</span></span>';
if(p.resusPref==='CPR') return cprPill(p);
if(p.resusPref==='DNR') return dnrPill(p);
const cls=p.resusPref==='CPR'?'cpr':'dnr';
const conf = p.resusStatus==='confirmed'?'Confirmed by staff':'Client preference recorded';
const title=`Resuscitation: ${p.resusPref} · ${conf}`;
return`<span class="resus-cap ${cls}" title="${title.replace(/"/g,'&quot;')}">${RESUS_ICON}${p.resusPref}</span>`;
}
/* n333: Flow only */
function renderRecordsCard(p){
const mount=document.getElementById('recordsMount'); if(!mount) return;
const r=getRecords(p), st=r.status;
const chip=`<span class="rec-chip rec-${st}">${RECORDS_STATUS[st].label}</span>`;
const head=`<div class="rec-ic">${REC_ICON}</div><div class="rec-title">pDVM Records</div>${chip}`;
if(st==='not_requested'){
mount.innerHTML=`<div class="rec-card"><div class="rec-head">${head}<button class="rec-req" id="recRequest" type="button">Request records</button></div></div>`;
document.getElementById('recRequest').onclick=()=>requestRecords(p);
return;
}
if(!recExpanded){
const ts=r.requestedAt?fmtTime(r.requestedAt):'—';
mount.innerHTML=`<div class="rec-card"><div class="rec-head">${head}<button class="rec-link" id="recEdit" type="button">Edit</button></div>
      <div class="rec-summary">${r.pdvm?bcEsc(r.pdvm):'pDVM not named'} · requested ${ts}</div></div>`;
document.getElementById('recEdit').onclick=()=>{ recExpanded=true; renderRecordsCard(p); };
return;
}
const hist=r.history.slice().reverse().map(h=>`<div class="rh-row"><span><b>${RECORDS_STATUS[h.status].label}</b></span><span>${bcEsc(h.by)} · ${fmtTime(h.at)}</span></div>`).join('');
mount.innerHTML=`<div class="rec-card"><div class="rec-head">${head}<button class="rec-link" id="recDone" type="button">Done</button></div>
    <div class="rec-body">
      <div class="rec-field"><label>pDVM / Hospital name</label>
        ${ r.pdvmInfo
          ? `<div class="hv-selected"><div class="hv-sel-main"><div class="hv-sel-name">${bcEsc(r.pdvmInfo.name)}</div><div class="hv-sel-sub">${bcEsc(r.pdvmInfo.town)}, CT</div></div><button class="hv-sel-change" id="recPdvmChange" type="button">Change</button></div>`
          : `<div class="bc-wrap"><input class="rec-input" id="recPdvm" placeholder="Search Connecticut hospitals…" autocomplete="off" value="${(r.pdvm||'').replace(/"/g,'&quot;')}"><div class="bc-panel hv-panel" id="recPdvmPanel"></div></div>` }
      </div>
      <div class="rec-grid2">
        <div class="rec-field"><label>Request method</label><div id="recMethodMount"></div></div>
        <div class="rec-field"><label>Status</label><div id="recStatusMount"></div></div>
      </div>
      <div class="rec-field"><label>Note <span style="color:var(--ink-400);font-weight:500">· optional</span></label><input class="rec-input" id="recNote" placeholder="Optional note" value="${(r.note||'').replace(/"/g,'&quot;')}"></div>
      <div class="rec-hist"><div class="rh-title">Activity</div>${hist||'<div class="rh-row"><span>No activity yet</span></div>'}</div>
    </div></div>`;
document.getElementById('recDone').onclick=()=>{ recExpanded=false; renderRecordsCard(p); };
if(r.pdvmInfo){
const chg=document.getElementById('recPdvmChange');
if(chg) chg.onclick=function(){ r.pdvm=''; r.pdvmInfo=null; renderRecordsCard(p);
const inp=document.getElementById('recPdvm'); if(inp) try{ inp.focus(); }catch(e){} };
} else {
const inp=document.getElementById('recPdvm');
if(inp) HospitalAutocomplete.attach(inp, document.getElementById('recPdvmPanel'), {
onSelect:function(h){ r.pdvm=h.name; r.pdvmInfo=h; renderRecordsCard(p); persist(); },
onInput:function(v){ r.pdvm=v; r.pdvmInfo=null; }
});
}
document.getElementById('recNote').oninput=e=>{ r.note=e.target.value; };
document.getElementById('recMethodMount').appendChild(createDropdown({
items: RECORD_METHODS.map(m=>({id:m,name:m,initials:'',color:'#7A98B8'})),
selectedId: r.method||null, placeholder:'Select method', searchPlaceholder:'Method…',
onSelect:id=>{ r.method=id; } }));
document.getElementById('recStatusMount').appendChild(createDropdown({
items: ['requested','received','partial','unable'].map(s=>({id:s,name:RECORDS_STATUS[s].label,initials:'',color:RECORDS_STATUS[s].color})),
selectedId: r.status, placeholder:'Status', searchPlaceholder:'Status…',
onSelect:id=>setRecordStatus(p,id) }));
}

 
function clinBar(p){
const t=getTriage(p), v=t.vitals||{};
const vv=(key)=>{ const val=v[key]; return (val!=null&&val!=='')?val:null; };
const temp=vv('temp'), hr=vv('hr'), weight=vv('weight');
const parts=[];
parts.push(`<span class="cb-stat"><b>${p.room}</b><i>Location</i></span>`);
parts.push(`<span class="cb-stat cb-status"><b><span class="cb-statusdot" aria-hidden="true" style="color:${(STATUSES[p.status]||{}).color||'var(--ink-400)'}"></span>${bcEsc((STATUSES[p.status]||{}).label||p.status||'—')}</b><i>Status</i></span>`);   /* PVX-N144 FLOW-07 */
parts.push(`<span class="cb-pill"><span class="cb-statuscol"><span class="prio prio-${p.prio}" style="width:24px;height:24px;font-size:0.6875rem">${PRIO[p.prio].l}</span><i>Priority</i></span></span>`);
parts.push(`<span class="cb-stat"><b>${fmtWait(waitMinutes(p))}</b><i>In hospital</i></span>`);
const _u=(x,u)=>/^\s*\d+(\.\d+)?\s*$/.test(String(x))?String(x).trim()+(u==='°F'?' °F':' '+u):String(x);   /* PVX-N144 FLOW-07: units */
if(temp)   parts.push(`<span class="cb-stat"><b>${bcEsc(_u(temp,'°F'))}</b><i>Temp</i></span>`);
if(hr)     parts.push(`<span class="cb-stat"><b>${bcEsc(_u(hr,'bpm'))}</b><i>Heart Rate</i></span>`);
if(weight) parts.push(`<span class="cb-stat"><b>${bcEsc(_u(weight,'kg'))}</b><i>Weight</i></span>`);
return parts.join('');
}
 
const TRI_CHECK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="19 7 9.5 17 5 12.5"/></svg>';
const TRI_CLIP='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1"/><path d="M9 11h6"/><path d="M9 15h4"/></svg>';
function triageCardHtml(p){
const t=getTriage(p), st=t.status||'not_started', v=t.vitals||{}, a=t.assess||{};
const vv=(key)=>{ const val=v[key]; return (val!=null&&val!=='')?val:'—'; };
const stateLabel = st==='complete'?PVX_GI.check+' Complete':(st==='in_progress'?'In Progress':'Not started');
const quick = ['weight','temp','hr'].map(k=>{ const c=TRIAGE_VITALS.find(x=>x.key===k);
return`<div class="tq"><span class="tq-v">${vv(k)}</span><span class="tq-l">${c.label}</span></div>`; }).join('');
const vitalsGrid = TRIAGE_VITALS.map(c=>`<div class="tv"><span class="tv-l">${c.label}</span><span class="tv-v">${vv(c.key)}</span></div>`).join('');
const assessRows = TRIAGE_ASSESS.map(c=>`<div class="tr-row"><span class="tr-l">${c.label}</span><span class="tr-v">${(a[c.key]!=null&&a[c.key]!=='')?a[c.key]:'—'}</span></div>`).join('');
const chief = (t.chief&&t.chief.length) ? t.chief.map(c=>`<span class="tri-chip">${bcEsc(c)}</span>`).join('') :'<span class="tri-muted">—</span>';
const byLine = st==='complete'?`Completed · ${bcEsc(t.by||'—')} • ${bcEsc(t.at||'')}`: (st==='in_progress'?'In progress':'Awaiting triage');
return`<div class="tri-card tri-${st}${triExpanded?' open':''}" id="triCard">
    <div class="tri-head" id="triHead">
      <div class="tri-badge">${st==='complete'?TRI_CHECK:TRI_CLIP}</div>
      <div class="tri-hmain">
        <div class="tri-title">Triage <span class="tri-state">${stateLabel}</span></div>
        <div class="tri-quick">${quick}</div>
        <div class="tri-by">${byLine}</div>
      </div>
      <button class="tri-edit" id="triEdit" type="button">Edit</button>
      <div class="tri-chev"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg></div>
    </div>
    <div class="tri-detail">
      <div class="tri-sect"><div class="tri-sh">Vitals</div><div class="tri-vgrid">${vitalsGrid}</div></div>
      <div class="tri-sect"><div class="tri-sh">Assessment</div>${assessRows}</div>
      <div class="tri-sect"><div class="tri-sh">Chief Complaint</div><div class="tri-chips">${chief}</div></div>
      <div class="tri-sect"><div class="tri-sh">History</div><div class="tri-text">${t.history?bcEsc(t.history):'—'}</div></div>
      <div class="tri-sect"><div class="tri-sh">Completed</div>
        <div class="tr-row"><span class="tr-l">Completed By</span><span class="tr-v">${bcEsc(t.by||'—')}</span></div>
        <div class="tr-row"><span class="tr-l">Completed At</span><span class="tr-v">${bcEsc(t.at||'—')}</span></div>
      </div>
      <button class="tri-collapse" id="triCollapse" type="button">Collapse <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg></button>
    </div>
  </div>`;
}
 
let triEditPatient=null;
/* n333: Flow only */
/* n333: Flow only */
function saveTriageEdit(){
const p0=triEditPatient; if(!p0) return;
const p=(typeof PATIENTS!=='undefined'&&PATIENTS.find(x=>x.id===p0.id))||p0;   /* n250: the board may have refreshed while the form was open */
const t=getTriage(p);
const body=document.getElementById('triEditBody');
const vitals={}; body.querySelectorAll('[data-vk]').forEach(el=>{ const c=TRIAGE_VITALS.find(x=>x.key===el.dataset.vk); const val=el.value.trim();
if(val!==''){ vitals[el.dataset.vk]=(c&&c.fmt)?c.fmt(val):val; } });
const assess={}; body.querySelectorAll('[data-ak]').forEach(el=>{ const c=TRIAGE_ASSESS.find(x=>x.key===el.dataset.ak); const val=el.value.trim();
if(val!==''){ assess[el.dataset.ak]=(c&&c.fmt&&el.tagName!=='SELECT')?c.fmt(val):val; } });
t.vitals=vitals; t.assess=assess;
t.chief=document.getElementById('triEditChief').value.split(',').map(s=>s.trim()).filter(Boolean);
t.history=document.getElementById('triEditHistory').value.trim();
t.by=document.getElementById('triEditBy').value.trim()||(typeof CURRENT_USER==='string'?CURRENT_USER:'');
t.at=fmtTime(new Date());
t.status='complete';
closeTriageEdit();
scheduleRender(function(){ if(activePatient===p.id) fillDrawer(p); });
notify('Triage updated',`${bcEsc(p.name)} · ${p.hid}`, {icon:'info', color:'var(--accent)'});
try{ if(typeof window.fvAfterTriage==='function') window.fvAfterTriage(p); }catch(e){ console.warn('[triage → sheet, Rounds]',e); }   /* n250 */
}
function fillDrawer(p){
const _dePc=(typeof PRIO_CLR!=='undefined')?(PRIO_CLR[p.prio]||PRIO_CLR[3]):null;
const de=document.getElementById('dEmoji');de.className='pt-emoji patient-medallion patient-medallion--compact priority-p'+p.prio+' '+spCls(p);
if(_dePc){ de.style.setProperty('--gc',_dePc.c); de.style.setProperty('--gcrgb',_dePc.rgb); }
de.innerHTML=monoInner(p);
const nameEl=document.getElementById('dName');
nameEl.textContent=`${p.name} ${p.last}`.trim();
const dResus=document.getElementById('dResus'); if(dResus){ dResus.innerHTML=resusPill(p); try{ CprEcg.mount(); }catch(e){} }
nameEl.classList.add('editable-hint');
nameEl.title='Edit name';
makeEditable(nameEl, val=>{
val=val.trim(); if(!val){ nameEl.textContent=`${p.name} ${p.last}`.trim(); return; }
const words=val.split(/\s+/);
if(words.length>1){ p.last=words.pop(); p.name=words.join(' '); } else { p.name=val; p.last=''; }
renderAll(); if(activePatient===p.id) fillDrawer(p);
});
document.getElementById('dSub').textContent=[p.species,patientAgeDisplay(p),p.breed].filter(x=>x&&x!=='—').join(' · ');
document.getElementById('dTags').innerHTML='';
document.getElementById('dClin').innerHTML=clinBar(p);
const w=waitMinutes(p);
document.getElementById('dGrid').innerHTML=`
    <div class="d-cell editable-hint"><div class="k">Owner</div><div class="v" id="dOwner">${bcEsc(p.owner)}</div></div>
    <div class="d-cell"><div class="k">Priority</div><div id="prioMount" style="margin-top:5px"></div></div>
    <div class="d-cell"><div class="k">Arrival</div><div class="v">${fmtTime(p.arrival)}</div></div>
    <div class="d-cell"><div class="k">Time in hospital</div><div class="v">${fmtWait(w)}</div></div>
    <div class="d-cell editable-hint" style="grid-column:1/3"><div class="k">Reason for visit</div><div class="v" id="dReason" style="font-size:0.8125rem;font-weight:600;line-height:1.5;white-space:pre-line">${bcEsc((p.reasonProblems&&p.reasonProblems.length)? p.reasonProblems.map(formatProblem).join('\n') : (p.reason||''))}</div></div>
    ${ownerHistoryCellHtml(p)}`;
wireOwnerHistoryToggle(p);

const prMount=document.getElementById('prioMount');
prMount.appendChild(createDropdown({ label:'Priority',
items: [1,2,3].map(n=>({id:String(n), name:`P${n} · ${PRIO_LABEL[n]}`, badge:`<span class="prio prio-${n}" style="width:24px;height:24px;font-size:0.6875rem;flex:0 0 auto">${PRIO[n].l}</span>`, color:PRIO[n].c, textColor:PRIO[n].t})),
selectedId: String(p.prio), variant:'compact', placeholder:'Set priority', searchPlaceholder:'Priority…',
onSelect: id => setPriority(p, +id)
}));

makeEditable(document.getElementById('dReason'), val=>{
val=val.trim(); if(!val){ fillDrawer(p); return; }
const probs=[]; val.split(/\n+/).forEach(function(line){ splitComplaints(line).forEach(function(seg){ if(seg.trim()) probs.push(parseProblem(seg)); }); });
p.reasonProblems = probs;
p.reason = probs.length ? problemsToString(probs) : val;
p.reasonId = probs.length ? (probs[0].id||null) : null;
p.reasonCategory = probs.length ? (probs[0].category||null) : null;
renderAll(); if(activePatient===p.id) fillDrawer(p);
});

makeEditable(document.getElementById('dOwner'), val=>{
val=val.trim(); if(!val){ document.getElementById('dOwner').textContent=p.owner; return; }
p.owner=val; renderAll(); if(activePatient===p.id) fillDrawer(p);
});

const dMount=document.getElementById('docAssignMount');
dMount.innerHTML='';
dMount.appendChild(createDropdown({
items: (typeof fvDoctorItems==='function'?fvDoctorItems():DOCTORS),
selectedId: p.doctor==='unassigned'? null : p.doctor,
placeholder:'Assign a doctor', searchPlaceholder:'Search doctors…',
onSelect: id => assignDoctor(p, id)
}));

const lMount=document.getElementById('liaAssignMount');
lMount.innerHTML='';
lMount.appendChild(createDropdown({
items: [NO_LIAISON, ...LIAISONS],
selectedId: p.liaison || null,
placeholder:'Add a liaison', searchPlaceholder:'Search liaisons…',
onSelect: id => assignLiaison(p, id==='none'? null : id)
}));

try{ renderCareTeamCard(p); }catch(e){}

renderRecordsCard(p);

const tm=document.getElementById('triageMount');
tm.innerHTML=triageCardHtml(p);
const triCard=document.getElementById('triCard');
document.getElementById('triHead').onclick=()=>{ triExpanded=!triExpanded; triCard.classList.toggle('open',triExpanded); };
document.getElementById('triCollapse').onclick=(e)=>{ e.stopPropagation(); triExpanded=false; triCard.classList.remove('open'); };
document.getElementById('triEdit').onclick=(e)=>{ e.stopPropagation(); openTriageEdit(p); };

const im=document.getElementById('intakeCardMount');
const kk=p.intake, ist=kk?kk.status:'not_started';
const isub = (kk && ist!=='not_started') ? summarizeIntake(kk) :'Owner history • Medications • Symptoms • Notes';
im.innerHTML=`<div class="triage-card" id="intakeCard">
    <div class="tc-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3v5a4 4 0 0 0 8 0V3"/><path d="M10 12a4 4 0 0 0 8 0v-1"/><circle cx="18" cy="9" r="2"/></svg></div>
    <div class="tc-main"><div class="tc-title">Triage Intake</div><div class="tc-sub">${isub}</div>
      <span class="tc-status tc-${ist}">${TRIAGE_STATUS[ist]}</span></div>
    <div class="tc-chev"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg></div>
  </div>`;
document.getElementById('intakeCard').onclick=()=>openIntake(p);
try{ renderMessages(p); }catch(e){}

document.getElementById('dAdv').innerHTML=STAGE_ORDER.filter(s=>s!==p.status && s!=='Admitted'&& s!=='Discharged').map(s=>
`<button data-s="${s}">${s}</button>`).join('');
document.querySelectorAll('#dAdv button').forEach(b=>b.onclick=()=>moveStatus(p,b.dataset.s));

const _tlRaw=[...p.timeline].sort((a,b)=>a.at-b.at);
const RESUS_WIN=10*60*1000;
const _resusPref=(l)=>{ const m=/\b(CPR|DNR)\b/i.exec(l||''); return m?m[1].toUpperCase():''; };
const _isResus=(l)=>/resuscitation preference/i.test(l||'');
const _stageClass=(l)=>{ l=(l||'').toLowerCase();
if(/waiting|checked in|arriv/.test(l)) return'waiting';
if(/exam/.test(l)) return'exam';
if(/diagnostic/.test(l)) return'diagnostics';
if(/ultrasound/.test(l)) return'ultrasound';
if(/procedure/.test(l)) return'procedure';
if(/admitted/.test(l)) return'admitted';
if(/discharg|euthan/.test(l)) return'discharged';
return''; };
const _actor=(m)=>{ if(!m) return''; const parts=String(m).split('·'); return parts.length>1?parts[parts.length-1].trim():''; };
const _items=[];
_tlRaw.forEach((e)=>{
if(_isResus(e.label)){
const last=_items[_items.length-1];
if(last && last.kind==='resus'&& (e.at-last.lastAt)<=RESUS_WIN){ last.entries.push(e); last.lastAt=e.at; last.finalPref=_resusPref(e.label)||last.finalPref; }
else { _items.push({kind:'resus', at:e.at, lastAt:e.at, entries:[e], finalPref:_resusPref(e.label)}); }
} else { _items.push({kind:'event', e:e}); }
});
let _curIdx=-1;
if(!isCompleted(p)){ for(let k=_items.length-1;k>=0;k--){ const it=_items[k]; if(it.kind==='event'){ const sc=_stageClass(it.e.label); if(sc && sc!=='discharged'){ _curIdx=k; break; } } } }
let tlHtml='';
_items.forEach((it, idx)=>{
const iv='--timeline-index:'+idx;
if(it.kind==='event'){
const sc=_stageClass(it.e.label);
const cls='timeline-event'+(sc?(' '+sc):'')+(idx===_curIdx?' current':'');
tlHtml+=`<div class="${cls}" style="${iv}"><div class="timeline-time">${fmtTime(it.e.at)}</div><div class="timeline-rail"><span class="timeline-dot"></span></div><div class="timeline-copy"><div class="timeline-event-title">${bcEsc(it.e.label)}</div>${it.e.meta?`<div class="timeline-event-detail">${bcEsc(it.e.meta)}</div>`:''}</div></div>`;
} else {
const fp=it.finalPref||'CPR', fpc=fp==='DNR'?'dnr':'cpr';
if(it.entries.length<=1){
const e0=it.entries[0];
tlHtml+=`<div class="timeline-event resus ${fpc}" style="${iv}"><div class="timeline-time">${fmtTime(e0.at)}</div><div class="timeline-rail"><span class="timeline-dot"></span></div><div class="timeline-copy"><div class="timeline-event-title">Resuscitation preference · ${fp}</div>${e0.meta?`<div class="timeline-event-detail">${bcEsc(e0.meta)}</div>`:''}</div></div>`;
} else {
const mins=Math.max(1,Math.round((it.lastAt-it.at)/60000));
const who=_actor(it.entries[it.entries.length-1].meta);
let rows='';
it.entries.forEach((en,ei)=>{
const to=_resusPref(en.label), from=ei>0?_resusPref(it.entries[ei-1].label):'';
const line = from ?`<span class="ra-${from==='DNR'?'dnr':'cpr'}">${from}</span> → <span class="ra-${to==='DNR'?'dnr':'cpr'}">${to}</span>`:`<span class="ra-${to==='DNR'?'dnr':'cpr'}">${to}</span>`;
const ac=_actor(en.meta);
rows+=`<div class="resus-audit"><div class="ra-time">${fmtTime(en.at)}</div><div><div class="ra-line">${line}</div>${ac?`<div class="ra-actor">${bcEsc(ac)}</div>`:''}</div></div>`;
});
tlHtml+=`<div class="timeline-event resus ${fpc}" style="${iv}"><div class="timeline-time">${fmtTime(it.at)}</div><div class="timeline-rail"><span class="timeline-dot"></span></div><div class="timeline-copy"><div class="resus-burst"><button type="button" class="resus-burst-toggle" aria-expanded="false"><div><div class="timeline-event-title">Resuscitation preference · ${fp}</div><div class="timeline-event-detail">Changed ${it.entries.length} times over ${mins} min${who?' · '+bcEsc(who):''}</div></div><span class="resus-chevron" aria-hidden="true">›</span></button><div class="resus-burst-more"><div class="resus-burst-inner">${rows}</div></div></div></div></div>`;
}
}
});
const _tlEl=document.getElementById('dTimeline');
_tlEl.innerHTML=tlHtml;
if(_tlFreshOpen){ _tlEl.classList.add('collapsed'); _tlEl.classList.remove('tl-animate'); const _th=document.getElementById('dTimelineHead'); if(_th) _th.setAttribute('aria-expanded','false'); }
_tlFreshOpen=false;
try{ renderDisposition(p); }catch(e){}
}

 
let intakePatient=null, intakeDraft=null;
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
function commitIntake(finalStatus){
if(!intakePatient||!intakeDraft) return;
const prev = intakePatient.intake ? intakePatient.intake.status :'not_started';
intakeDraft.status = finalStatus || (prev==='complete'?'complete':'in_progress');
intakePatient.intake = intakeDraft;
const p=intakePatient, label=finalStatus==='complete'?'Triage intake completed':'Triage intake saved';
p.timeline.push({label, at:new Date(), meta:''});
notify(label,`${bcEsc(p.name)} ${bcEsc(p.last)}`, {icon:'check', color:'var(--s-exam)'});
closeIntake();
scheduleRender(function(){ if(activePatient===p.id) fillDrawer(p); });
}





const CLIENT_STEPS=['Check-In','Triage','Doctor Exam','Diagnostics','Treatment','Recovery','Ready to Go Home'];
const CLIENT_STAGE={
Waiting:      {label:'Awaiting Doctor',  color:'var(--s-waiting)',     rgb:'235,201,93',  step:2},
Exam:         {label:'Doctor Exam',       color:'var(--s-exam)',        rgb:'56,189,210',  step:2},
Diagnostics:  {label:'Diagnostics',       color:'var(--s-diagnostics)', rgb:'168,136,224', step:3},
Ultrasound:   {label:'Ultrasound',        color:'var(--s-ultrasound)',  rgb:'79,154,214',  step:3},
Procedure:    {label:'Treatment',         color:'var(--s-procedure)',   rgb:'232,100,74',  step:4},
Hospitalized: {label:'Hospitalized',      color:'#2FB6B9',              rgb:'47,182,185',  step:5},
Admitted:     {label:'Recovering',        color:'var(--s-admitted)',    rgb:'72,184,136',  step:5},
Discharged:   {label:'Ready to Go Home',  color:'var(--s-discharged)',  rgb:'122,155,181', step:6}
};
function clientStage(p){ return CLIENT_STAGE[p.status] || CLIENT_STAGE.Exam; }

const PRIO_CLR={1:{c:'var(--priority-p1)',rgb:'228,52,43'},2:{c:'var(--priority-p2)',rgb:'242,199,68'},3:{c:'var(--priority-p3)',rgb:'92,199,90'}};
function stageMinutes(p){ const t=p.timeline; const last=(t&&t.length)?t[t.length-1].at:p.arrival; return Math.max(0,Math.round((now-last)/60000)); }
const CL_PAW='<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="6" cy="11" r="2"/><circle cx="10" cy="6.5" r="2"/><circle cx="14" cy="6.5" r="2"/><circle cx="18" cy="11" r="2"/><path d="M12 12c-2.6 0-4.7 2-4.7 4.2 0 1.7 1.4 2.6 3 2.3.7-.15 1.1-.35 1.7-.35s1 .2 1.7.35c1.6.3 3-.6 3-2.3C16.7 14 14.6 12 12 12z"/></svg>';
const CL_CHECK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="19 7 9.5 17 5 12.5"/></svg>';
function clientJourney(p, withLabels){
const cs=clientStage(p), cur=cs.step;
return`<div class="cl-journey${withLabels?'':' nolabel'}" style="--gc:${cs.color};--gcrgb:${cs.rgb}">`+
CLIENT_STEPS.map((lbl,i)=>{ const cls=i<cur?'done':(i===cur?'current':''); return`<div class="cl-step ${cls}"><div class="cl-node">${i<cur?CL_CHECK:''}</div>${withLabels?`<div class="cl-step-lbl">${lbl}</div>`:''}</div>`; }).join('')+
`</div>`;
}
function clientSegments(p){
const cs=clientStage(p), cur=cs.step;
return`<div class="cl-segs" style="--gc:${cs.color};--gcrgb:${cs.rgb}">`+
CLIENT_STEPS.map((_,i)=>`<span class="cl-seg ${i<cur?'done':(i===cur?'current':'')}"></span>`).join('')+`</div>`;
}
function clientBadge(p){ const cs=clientStage(p); return`<span class="cl-badge" style="--gc:${cs.color};--gcrgb:${cs.rgb}"><span class="cl-badge-dot"></span><span class="cl-badge-txt"><span class="cl-badge-inner">${cs.label}</span></span></span>`; }

function clientVJourney(p){
const cs=clientStage(p), cur=cs.step;
return`<div class="cl-vtl" style="--gc:${cs.color};--gcrgb:${cs.rgb}">`+
CLIENT_STEPS.map((lbl,i)=>{ const cls=i<cur?'done':(i===cur?'current':''); return`<div class="cl-vstep2 ${cls}"><span class="cl-vnode">${i<cur?CL_CHECK:''}</span><span class="cl-vlbl">${lbl}</span></div>`; }).join('')+
`</div>`;
}
function clientPlaceholder(idx){
return`<div class="cl-card cl-empty" style="animation-delay:${idx*40}ms"><div class="cl-empty-in"><span class="cl-empty-paw">${CL_PAW}</span><span class="cl-empty-txt">Available</span></div></div>`;
}
function clientCard(p, idx){
const cs=clientStage(p), pr=PRIO[p.prio]||PRIO[3], pc=PRIO_CLR[p.prio]||PRIO_CLR[3];


const docName = p.doctor==='unassigned'
?'<span class="assigning-text">Assigning<span class="assigning-dots" aria-hidden="true"></span></span>'
: bcEsc(docShort(p.doctor));
return`<div class="cl-card priority-p${p.prio}" style="--gc:${pc.c};--gcrgb:${pc.rgb};animation-delay:${idx*60}ms">
    <div class="cl-cardtop">
      <div class="cl-cardmain">
        <div class="cl-mainhead">
          <div class="cl-photo patient-medallion ${spCls(p)}">${monoInner(p)}</div>
          <span class="cl-prio" style="background:${pr.c};color:${pr.t}">P${p.prio}</span>
        </div>
        <div class="cl-name">${bcEsc(p.name)} ${bcEsc(p.last)}</div>
        <div class="cl-meta">${bcEsc(p.breed)} · ${formatPatientAge(p)}</div>
      </div>
      ${clientVJourney(p)}
    </div>
    <div class="cl-badgerow">${clientBadge(p)}<span class="cl-doc">${docName}</span></div>
  </div>`;
}
const CL_ICONS={
users:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
steth:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3v5a4 4 0 0 0 8 0V3"/><path d="M10 12a4 4 0 0 0 8 0v-1"/><circle cx="18" cy="9" r="2"/></svg>',
clock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 16 14"/></svg>',
check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>'
};
function countUpEl(el,target,fmt){
const dur=900, t0=Date.now(), fmtv=n=>fmt==='wait'?fmtWait(Math.round(n)):String(Math.round(n));
(function step(){ const p=Math.min(1,(Date.now()-t0)/dur), e=1-Math.pow(1-p,3);
el.textContent=fmtv(target*e); if(p<1){ RAF?RAF(step):setTimeout(step,16); } })();
}
const PETS_ICON="assets/img/pets-icon.png";
const DOCS_ICON="assets/img/docs-icon.png";
const DISCH_ICON="assets/img/disch-icon.png";
function renderClientStats(animate){
const el=document.getElementById('clStats'); if(!el) return;
const m=execMetrics(); const active=PATIENTS.filter(isActive).length;
const avg=computeKPIs().find(k=>k.lab==='Avg Wait'); const avgVal=(avg && typeof avg.raw==='number')?avg.raw:null;
const stats=[
{ic:'<img class="cl-stat-photo" src="'+PETS_ICON+'" alt="">', sc:'56,189,210',  raw:active,           l:'Pets Receiving Care',   s:'On floor now',   fmt:'num'},
{ic:'<img class="cl-stat-photo" src="'+DOCS_ICON+'" alt="">', sc:'72,184,136',  raw:m.doctorsWorking, l:'Doctors On Duty',       s:'Caring for pets',fmt:'num'},
{ic:'<img class="cl-stat-photo" src="'+DISCH_ICON+'" alt="">', sc:'72,184,136',  raw:m.discharged,     l:'Pets Discharged Today', s:'Home & happy',   fmt:'num'}
];
const _disp=s=> s.fmt==='wait'? (typeof s.raw==='number'?fmtWait(s.raw):'—') : String(s.raw);
el.innerHTML=stats.map(s=>`<div class="cl-stat" style="--sc:${s.sc}">
    <div class="cl-stat-ic">${s.ic}</div>
    <div><div class="cl-stat-v" data-raw="${typeof s.raw==='number'?s.raw:''}" data-fmt="${s.fmt}">${_disp(s)}</div>
      <div class="cl-stat-l">${s.l}</div></div></div>`).join('');
if(animate) el.querySelectorAll('.cl-stat-v').forEach(v=>{ if(v.dataset.raw!=='') countUpEl(v, +v.dataset.raw, v.dataset.fmt); });
}
function clQrSvg(){
const N=21, s=100/N; let seed=7, cells='';
const rnd=()=>{ seed=(seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff; };
const finder=(x,y)=>{ let r=''; for(let i=0;i<7;i++)for(let j=0;j<7;j++){ if(i===0||i===6||j===0||j===6||(i>=2&&i<=4&&j>=2&&j<=4)) r+=`<rect x="${(x+j)*s}" y="${(y+i)*s}" width="${s}" height="${s}"/>`; } return r; };
for(let y=0;y<N;y++)for(let x=0;x<N;x++){ if((x<7&&y<7)||(x>=N-7&&y<7)||(x<7&&y>=N-7)) continue; if(rnd()>0.55) cells+=`<rect x="${x*s}" y="${y*s}" width="${s}" height="${s}"/>`; }
return`<svg viewBox="0 0 100 100" fill="#0A1222" xmlns="http://www.w3.org/2000/svg">${cells}${finder(0,0)}${finder(N-7,0)}${finder(0,N-7)}</svg>`;
}
function updateClientClock(){ const c=document.getElementById('clClock'), d=document.getElementById('clDate'); if(!c) return;
c.textContent=fmtTime(now); if(d) d.textContent=now.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'}); }
let clPage=0, clPages=1, clRotateTimer=null;
function renderClient(animate){
const grid=document.getElementById('clGrid'); if(!grid) return;
const list=PATIENTS.filter(p=>isActive(p)&&p.status!=='Hospitalized').sort((a,b)=> a.prio-b.prio || waitMinutes(b)-waitMinutes(a));
const _clT=document.getElementById('clSecTitle'); if(_clT) _clT.textContent = list.length?'Pets Currently Receiving Care':'No pets are currently listed.';
const PER=clPerPage(grid);
clPages=Math.max(1,Math.ceil(list.length/PER));
if(clPage>=clPages) clPage=0;
const items=list.slice(clPage*PER, clPage*PER+PER);
let html=items.map((p,i)=>clientCard(p,i)).join('');
for(let i=items.length;i<PER;i++) html+=clientPlaceholder(i);
grid.innerHTML=html;
renderClientPager();
renderClientStats(animate);
updateClientClock();
const qr=document.getElementById('clQr'); if(qr && !qr.innerHTML) qr.innerHTML='<div style="background:#fff;padding:5px;border-radius:6px;line-height:0">'+(typeof makeQR==='function'?makeQR('https://shoreline.pravix.app/track.html'):clQrSvg())+'</div>';
const gq=document.getElementById('clGamesQr'); if(gq && !gq.innerHTML) gq.innerHTML='<div style="background:#fff;padding:5px;border-radius:6px;line-height:0">'+(typeof makeQR==='function'?makeQR('https://shoreline.pravix.app/arcade'):'')+'</div>';
fitClientBadges();
requestAnimationFrame(fitClientBadges);
}


function fitClientBadges(){
var grid=document.getElementById('clGrid'); if(!grid) return;
grid.querySelectorAll('.cl-badge-txt').forEach(function(txt){
var inner=txt.querySelector('.cl-badge-inner'); if(!inner) return;
inner.classList.remove('scroll'); inner.style.removeProperty('--scroll-dist'); inner.style.removeProperty('--scroll-dur');
var over=inner.scrollWidth - txt.clientWidth;
if(over>1){
var dist=Math.ceil(over);
var dur=Math.min(14, Math.max(5, over/10 + 4));
inner.style.setProperty('--scroll-dist', (-dist)+'px');
inner.style.setProperty('--scroll-dur', dur.toFixed(2)+'s');
inner.classList.add('scroll');
}
});
}
try{(function(){
var reflow=function(){ if(typeof currentView!=='undefined'&& currentView==='client'){ fitClientBadges(); clearTimeout(window.__clRerender); window.__clRerender=setTimeout(function(){ try{ if(currentView==='client') renderClient(false); }catch(e){} },150); } };
window.addEventListener('resize',reflow);
document.addEventListener('fullscreenchange',reflow);
document.addEventListener('webkitfullscreenchange',reflow);
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,11108)}
function clPerPage(grid){ try{ var cs=getComputedStyle(grid); var c=cs.gridTemplateColumns.split(' ').filter(Boolean).length, r=cs.gridTemplateRows.split(' ').filter(Boolean).length; var n=Math.max(1,c)*Math.max(1,r); return n>0?n:8; }catch(e){ return 8; } }
function renderClientPager(){
const pager=document.getElementById('clPager'); if(!pager) return;
if(clPages<=1){ pager.innerHTML=''; pager.style.visibility='hidden'; return; }
pager.style.visibility='';
let dots=''; for(let i=0;i<clPages;i++) dots+=`<button class="cl-dot ${i===clPage?'active':''}" data-pg="${i}" aria-label="Page ${i+1} of ${clPages}"${i===clPage?' aria-current="page"':''}></button>`;   /* PVX-N210 */
const mid=clPages>10?`<span class="cl-pcount">Page ${clPage+1} of ${clPages}</span>`:`<div class="cl-dots">${dots}</div>`;
pager.setAttribute('role','group'); pager.setAttribute('aria-label','Pages');
pager.innerHTML=`<button class="cl-pnav" data-dir="-1" aria-label="Previous page">‹ Previous</button>${mid}<button class="cl-pnav" data-dir="1" aria-label="Next page">Next ›</button>`;
pager.querySelectorAll('.cl-dot').forEach(d=>d.onclick=()=>clientSetPage(+d.dataset.pg));
pager.querySelectorAll('.cl-pnav').forEach(b=>b.onclick=()=>clientPage(+b.dataset.dir));
}

function clientFade(){
const grid=document.getElementById('clGrid'); if(!grid){ renderClient(); return; }
grid.classList.add('sliding');
setTimeout(()=>{ renderClient(); grid.classList.remove('sliding'); }, 260);
}
function clientPage(dir){ if(clPages<=1) return; clPage=(clPage+dir+clPages)%clPages; clientFade(); startClientRotate(); clSay(); }
function clientSetPage(i){ if(clPages<=1||i===clPage) return; clPage=i; clientFade(); startClientRotate(); clSay(); }
function clSay(){ var l=document.getElementById('clPageLive'); if(!l){ l=document.createElement('div'); l.id='clPageLive'; l.setAttribute('role','status'); l.className='cl-vh'; document.body.appendChild(l); }   /* PVX-N210: a chosen page is announced once */
  l.textContent=''; setTimeout(function(){ l.textContent='Page '+(clPage+1)+' of '+clPages; },60); }
function startClientRotate(){ stopClientRotate(); if(clPages>1){ clRotateTimer=setInterval(()=>{ clPage=(clPage+1)%clPages; clientFade(); }, 13000); } }
function stopClientRotate(){ if(clRotateTimer){ clearInterval(clRotateTimer); clRotateTimer=null; } }
 
let clSlide=0, clSlideTimer=null;
/* n333: Flow only */
/* n333: Flow only */
function stopClientCarousel(){ if(clSlideTimer){ clearInterval(clSlideTimer); clSlideTimer=null; } }

try{document.addEventListener('keydown',e=>{
if(currentView!=='client') return;
if(e.key==='ArrowRight'){ e.preventDefault(); clientPage(1); }
else if(e.key==='ArrowLeft'){ e.preventDefault(); clientPage(-1); }
});
}catch(__e){window.__n333Skip&&__n333Skip(__e,11145)}
try{(function clientSwipe(){
let x0=null;
document.addEventListener('touchstart',e=>{ if(currentView==='client'&& e.target.closest && e.target.closest('#clGrid')) x0=e.touches[0].clientX; },{passive:true});
document.addEventListener('touchend',e=>{ if(x0===null) return; const dx=e.changedTouches[0].clientX-x0; x0=null; if(Math.abs(dx)>60) clientPage(dx<0?1:-1); },{passive:true});
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,11150)}

/* n333: Flow only */
function scheduleRender(after){
if(typeof after==='function') _renderAfter.push(after);
if(_renderQueued) return;
_renderQueued=true;
requestAnimationFrame(_runQueuedRender);
setTimeout(_runQueuedRender,100);
}
function _runQueuedRender(){
if(!_renderQueued) return;
_renderQueued=false;
var cbs=_renderAfter; _renderAfter=[];
try{ renderAll(); }catch(e){ console.error('renderAll failed',e); }
for(var i=0;i<cbs.length;i++){ try{ cbs[i](); }catch(e){ console.error('post-render callback failed',e); } }
}
function flushRender(){ _runQueuedRender(); }
var _renderQueued=false, _renderAfter=[];
/* n333: this page's one render: Ultrasound and the critical-patient banner, then save (Flow's drew Flow's screens too) */
function renderAll(){ try{ now.setTime(Date.now()); }catch(e){} try{ renderAlert(); }catch(e){} try{ if(typeof renderCritAlert==='function') renderCritAlert(); }catch(e){} try{ renderUltrasound(); }catch(e){ console.warn('[ultrasound] render',e); } persist(); }



const AP_LOCATIONS = ['Lobby','Room 1','Room 2','Room 3','Room 4','Room 5','Room 6','Room 7','Treatment','Comfort Room'];
let apArrivalType='walkin', apPrio=2, apDoctorId='unassigned', apLocation='Lobby';
let apDoctorDD=null, apLocationDD=null;

 

const BREED_PINS={Feline:["Domestic Shorthair","Domestic Medium Hair","Domestic Longhair"], Canine:["Mixed Breed Dog"]};

 
let bcResults=[], bcHl=-1, bcOpen=false;
const bcPanel=()=>document.getElementById('apBreedPanel');
const bcInput=()=>document.getElementById('apBreed');
/* ═════════ flow-round2-oct6 ═════════ */
function bcEsc(s){ return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
/* Text that can come from the public check-in iPad. Every display point escapes, so ordinary characters (< > & quotes)
   are never touched; only control characters (→ a space; line breaks kept where asked) and invisible zero-width /
   direction-override characters (removed) go. Joiners stay, so emoji sequences survive. */
function fxClean(v,lines){ if(typeof v!=='string') return v;
  return v.replace(lines?/[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u2028\u2029]/g:/[\u0000-\u001F\u007F-\u009F\u2028\u2029]/g,' ')
    .replace(/[\u200B\u202A-\u202E\u2066-\u2069\uFEFF]/g,''); }
function fxCleanPatient(o){ if(!o) return o;
  ['name','last','owner','ownerPhone','breed','species','sex','age','ageDisplay','weight','referringHospital'].forEach(k=>{ if(typeof o[k]==='string') o[k]=fxClean(o[k]); });
  ['reason','transferNotes'].forEach(k=>{ if(typeof o[k]==='string') o[k]=fxClean(o[k],true); });
  if(Array.isArray(o.reasonProblems)) o.reasonProblems.forEach(x=>{ if(x&&typeof x==='object'){ ['label','originalInput','durationText','frequencyText','onsetText'].forEach(k=>{ if(typeof x[k]==='string') x[k]=fxClean(x[k]); }); } });
  return o; }

/* Already checked in? Same pet name and the same owner or phone, on a visit that hasn't ended. */
function fxKey(v){ const t=String(v==null?'':v).toLowerCase().replace(/\s+/g,' ').trim(); return t==='—'?'':t; }
function fxDigits(v){ return String(v==null?'':v).replace(/\D/g,'').slice(-10); }
function fxDupFind(f){
  const nm=fxKey((f.name||'')+' '+(f.last||'')); if(!nm) return null; const ow=fxKey(f.owner), ph=fxDigits(f.ownerPhone);
  return PATIENTS.find(p=>!p.completed&&!isCompleted(p)&&fxKey((p.name||'')+' '+(p.last||''))===nm
    &&((ow&&fxKey(p.owner)===ow)||(ph.length>=7&&fxDigits(p.ownerPhone)===ph)))||null; }
function fxDupAsk(f,go){
  const ex=fxDupFind(f); if(!ex) return false;
  const nm=((ex.name||'')+' '+(ex.last||'')).trim();
  showConfirm(nm+' is already checked in.','Open existing',()=>{ closeAddPatient(); openDrawer(ex.id); },   /* PVX-N209: Cancel never adds */
    {sub:'Owner '+(ex.owner||'—')+' · '+(ex.status||'')+' · '+(ex.room||'Lobby')+(ex.arrival instanceof Date?' · arrived '+fmtTime(ex.arrival):'')+'. Add a new visit only if this is a different pet.',
     alt:{label:'Add new visit', act:go}});
  return true; }
function fxCommitChecked(f){ if(fxDupAsk(f,()=>commitPatient(f))) return null; return commitPatient(f); }

/* Lobby screen: a display-only copy per visit in `lobby/{visit id}` — never the tracker token. Written where pub is written,
   removed when the visit ends or the patient is hospitalized (the lobby lists the pets being seen in the ER). */
var _fxLobby={};   /* visit id → what the lobby doc holds ('' = none) */
function fxLobbyOn(p){ return !!p&&!p._demo&&isActive(p)&&p.status!=='Hospitalized'; }
function lobbyProjection(p){ const t=p.timeline||[], last=t.length?t[t.length-1].at:p.arrival;
  return { tenant_id:TENANT_ID, patient_name:((p.name||'')+' '+(p.last||'')).trim(), species:p.species||null, breed:p.breed||null,
    age:formatPatientAge(p)||p.age||null, age_estimated:true, status:p.status||'Waiting', prio:p.prio||3,
    doctor_id:(p.doctor&&p.doctor!=='unassigned')?p.doctor:null, arrival_time:_toISO(p.arrival)||null,
    timeline:last?[{at:_toISO(last)}]:[], is_active:true }; }
function fxCanon(o){ return JSON.stringify(Object.keys(o||{}).sort().reduce((a,k)=>{ a[k]=o[k]; return a; },{})); }
function fxLobbyRef(id){ return DB.collection('lobby').doc(String(id)); }
function fxLobbyWrite(batch,p){ const id=String(p.id), ref=fxLobbyRef(id);
  if(fxLobbyOn(p)){ const d=lobbyProjection(p), j=fxCanon(d); if(_fxLobby[id]===j) return; batch.set(ref,d); _fxLobby[id]=j; }
  else if(_fxLobby[id]!==''){ batch.delete(ref); _fxLobby[id]=''; } }
async function fxLobbySync(){   /* once per staff load: add what's missing, drop what's left over */
  if(!DB||Backend.mode!=='staff') return;
  try{
    const snap=await DB.collection('lobby').where('tenant_id','==',TENANT_ID).get(), have={};
    snap.docs.forEach(d=>{ have[d.id]=fxCanon(d.data()); });
    PATIENTS.forEach(p=>{ if(!p._demo) _fxLobby[String(p.id)]=(have[String(p.id)]!==undefined)?have[String(p.id)]:''; });
    const b=DB.batch(); let n=0;
    Object.keys(have).forEach(id=>{ if(!PATIENTS.some(p=>String(p.id)===id&&fxLobbyOn(p))){ b.delete(fxLobbyRef(id)); _fxLobby[id]=''; n++; } });
    PATIENTS.forEach(p=>{ if(fxLobbyOn(p)&&n<450){ const d=lobbyProjection(p), j=fxCanon(d); if(_fxLobby[String(p.id)]!==j){ b.set(fxLobbyRef(p.id),d); _fxLobby[String(p.id)]=j; n++; } } });
    if(n) await b.commit();
  }catch(e){}
}

/* CPR/DNR from the family's tracker (pub) is a request: staff confirm it before it becomes the badge.
   No clock comparison (a family phone's clock can be behind the staff record): a pub value is ignored only when it is
   exactly a state staff had on record — the current one, one in the history, or one this screen replaced (a stale copy of
   our own write still on its way out of pub). */
var _fxStaffResus={};   /* tracker token → { 'CPR|<iso>':1 } states this screen replaced */
function fxIso(v){ if(!v) return ''; try{ if(v.toDate) v=v.toDate(); const d=new Date(v); return isNaN(d.getTime())?String(v):d.toISOString(); }catch(e){ return String(v); } }
function fxResusKey(pref,at){ return (pref||'')+'|'+fxIso(at); }
function fxStaffKnows(p,pref,at){ const k=fxResusKey(pref,at);
  if(fxResusKey(p.resusPref,p.resusRecordedAt)===k) return true;
  if((p.resusHistory||[]).some(h=>h&&h.source!=='client_tracker'&&fxResusKey(h.pref,h.at)===k)) return true;
  return !!(_fxStaffResus[p.publicToken]&&_fxStaffResus[p.publicToken][k]); }
function fxResusFromPub(p,r){
  if(!p||!r) return; const pref=normalizeResusPref(r.pref); if(!pref) return;
  const at=fxIso(r.at)||null;
  if(pref===p.resusPref){ if(p.resusRequest&&!fxStaffKnows(p,pref,at)) p.resusRequest=null; return; }   /* the family went back to what's on record */
  if(p.resusRequest&&p.resusRequest.pref===pref) return;                                                 /* already waiting */
  if(p.resusRequestDismissed===fxResusKey(pref,at)) return;                                              /* staff dismissed this one */
  if(fxStaffKnows(p,pref,at)) return;                                                                    /* our own earlier record */
  p.resusRequest={pref:pref, at:at};
}
function fxResusReqHTML(p){ const q=p&&p.resusRequest; if(!q) return '';
  return '<span class="fx-rr" role="group" aria-label="Client request — confirm"><span class="fx-rr-t">Client request — confirm <b>'+bcEsc(q.pref)+'</b>'
    +(q.at?'<small> · '+bcEsc(fmtTime(new Date(q.at)))+'</small>':'')+'</span>'
    +'<button type="button" class="fx-rr-ok" data-rr="ok">Confirm '+bcEsc(q.pref)+'</button><button type="button" class="fx-rr-no" data-rr="no">Dismiss</button></span>'; }
/* n333: Flow only */
function fxResusAccept(p){ const q=p&&p.resusRequest; if(!q) return;
  if(!Array.isArray(p.resusHistory)) p.resusHistory=[];
  p.resusHistory.push({ pref:q.pref, source:'client_tracker', at:q.at||new Date().toISOString(), by:null });
  if(p.resusPref===q.pref){ p.resusRequest=null; p.resusStatus='confirmed'; scheduleRender(function(){ if(activePatient===p.id) fillDrawer(p); }); }
  else setResusPref(p,q.pref);
  if(Array.isArray(p.timeline)) p.timeline.push({ label:'Client resuscitation request confirmed: '+q.pref, at:new Date(), meta:'Confirmed · '+CURRENT_USER }); }
function fxResusDismiss(p){ const q=p&&p.resusRequest; if(!q) return;
  p.resusRequestDismissed=fxResusKey(q.pref,q.at); p.resusRequest=null;
  if(Array.isArray(p.timeline)) p.timeline.push({ label:'Client resuscitation request dismissed: '+q.pref, at:new Date(), meta:'Kept '+(p.resusPref||'not set')+' · '+CURRENT_USER });
  scheduleRender(function(){ if(activePatient===p.id) fillDrawer(p); }); }
try{document.addEventListener('click',function(e){ const b=e.target.closest&&e.target.closest('[data-rr]'); if(!b) return;
  e.preventDefault(); e.stopPropagation(); const p=PATIENTS.find(x=>x.id===activePatient); if(!p) return;
  if(b.dataset.rr==='ok') fxResusAccept(p); else fxResusDismiss(p); },true);
}catch(__e){window.__n333Skip&&__n333Skip(__e,11311)}

function breedSpecies(){ const el=document.getElementById('apSpecies'); const v=el?el.value:''; return v==='Feline'?'Feline':(v==='Canine'?'Canine':null); }
function breedSource(){ const sp=breedSpecies(); return sp==='Feline'?FELINE_BREEDS.map(b=>b.name):(sp==='Canine'?CANINE_BREEDS:null); }


function _bnorm(s){ return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9]/g,''); }
function _buildBreedIndex(arr){ return arr.map(b=>{ const terms=[]; const add=a=>(a||[]).forEach(x=>{ const n=_bnorm(x); if(n&&terms.indexOf(n)<0) terms.push(n); }); add(b.aliases); add(b.variants); add(b.search_terms); return {name:b.name,id:b.id,nameNorm:_bnorm(b.name),terms:terms}; }); }
const FELINE_INDEX=_buildBreedIndex(FELINE_BREEDS);
const CANINE_INDEX=_buildBreedIndex(CANINE_BREEDS);
const FELINE_BY_NAME={},FELINE_BY_ID={}; try{FELINE_BREEDS.forEach(b=>{ FELINE_BY_NAME[b.name]=b; if(b.id) FELINE_BY_ID[b.id]=b; });
}catch(__e){window.__n333Skip&&__n333Skip(__e,11323)}
const CANINE_BY_NAME={},CANINE_BY_ID={}; try{CANINE_BREEDS.forEach(b=>{ CANINE_BY_NAME[b.name]=b; if(b.id) CANINE_BY_ID[b.id]=b; });
}catch(__e){window.__n333Skip&&__n333Skip(__e,11324)}
function breedMeta(k){ return FELINE_BY_NAME[k]||FELINE_BY_ID[k]||CANINE_BY_NAME[k]||CANINE_BY_ID[k]||null; }
function felineBreedMeta(k){ return FELINE_BY_NAME[k]||FELINE_BY_ID[k]||null; }


function breedFuzzyIndexed(INDEX,q){
const ql=_bnorm(q); if(!ql) return []; const rawL=q.toLowerCase(); const res=[];
for(let i=0;i<INDEX.length;i++){ const it=INDEX[i]; let score=-1;
if(it.nameNorm===ql) score=1000; else if(it.nameNorm.indexOf(ql)===0) score=900; else if(it.nameNorm.indexOf(ql)>=0) score=500;
if(score<800){ for(let t=0;t<it.terms.length;t++){ if(it.terms[t]===ql){ score=800; break; } } }
if(score<700){ for(let t=0;t<it.terms.length;t++){ if(it.terms[t].indexOf(ql)===0){ score=Math.max(score,700); } } }
if(score<400){ for(let t=0;t<it.terms.length;t++){ if(it.terms[t].indexOf(ql)>=0){ score=Math.max(score,400); break; } } }
if(score<0 && bcSubseq(it.nameNorm,ql)) score=100;
if(score>=0){ let ranges=null; const idxn=it.name.toLowerCase().indexOf(rawL); if(idxn>=0) ranges=[[idxn,q.length]]; res.push({name:it.name,score:score,ranges:ranges,len:it.name.length}); }
}
res.sort((a,b)=> b.score-a.score || a.len-b.len || a.name.localeCompare(b.name));
return res.map(r=>({name:r.name, html:bcHighlight(r.name,r.ranges), pinned:false}));
}
function breedOrdered(sp, source){
const pins=BREED_PINS[sp]||[];
const rest=source.filter(b=>pins.indexOf(b)<0).slice().sort((a,b)=>a.localeCompare(b));
return pins.concat(rest);
}
function bcWordBoundary(low,q){ let i=low.indexOf(q); while(i>0){ const c=low[i-1]; if(c===' '||c==='-'||c==='/') return i; i=low.indexOf(q,i+1); } return -1; }
function bcSubseq(low,q){ const r=[]; let qi=0; for(let i=0;i<low.length&&qi<q.length;i++){ if(low[i]===q[qi]){ r.push([i,1]); qi++; } } return qi===q.length?r:null; }
function bcHighlight(name, ranges){
if(!ranges||!ranges.length) return bcEsc(name);
const mark=new Array(name.length).fill(false);
ranges.forEach(r=>{ for(let i=r[0];i<r[0]+r[1];i++) if(i>=0&&i<name.length) mark[i]=true; });
let out='', run='', on=false;
for(let i=0;i<name.length;i++){ if(mark[i]!==on){ out += on?('<span class="bc-hl">'+bcEsc(run)+'</span>'):bcEsc(run); run=''; on=mark[i]; } run+=name[i]; }
out += on?('<span class="bc-hl">'+bcEsc(run)+'</span>'):bcEsc(run);
return out;
}
function breedFuzzy(list,q){
const ql=q.toLowerCase(); const res=[];
list.forEach(name=>{
const low=name.toLowerCase(); let score=-1, ranges=null;
const idx=low.indexOf(ql);
if(idx===0){ score=100; ranges=[[0,ql.length]]; }
else { const wb=bcWordBoundary(low,ql);
if(wb>0){ score=80; ranges=[[wb,ql.length]]; }
else if(idx>0){ score=60; ranges=[[idx,ql.length]]; }
else { const ss=bcSubseq(low,ql); if(ss){ score=30; ranges=ss; } } }
if(score>=0) res.push({name,score,ranges});
});
res.sort((a,b)=> b.score-a.score || a.name.length-b.name.length || a.name.localeCompare(b.name));
return res.map(r=>({name:r.name, html:bcHighlight(r.name,r.ranges), pinned:false}));
}
function breedCompute(q){
const sp=breedSpecies(); if(!sp) return null;
q=(q||'').trim();
const DS = sp==='Feline'?FELINE_BREEDS:CANINE_BREEDS;
const IDX = sp==='Feline'?FELINE_INDEX:CANINE_INDEX;
const pins = BREED_PINS[sp]||[];
if(!q){ const rest=DS.map(b=>b.name).filter(n=>pins.indexOf(n)<0).sort((a,b)=>a.localeCompare(b));
return pins.concat(rest).map(n=>({name:n, html:bcEsc(n), pinned:pins.indexOf(n)>=0})); }
return breedFuzzyIndexed(IDX,q);
}
function breedHls(){ const opts=bcPanel().querySelectorAll('.bc-opt'); opts.forEach((o,i)=>o.classList.toggle('hl', i===bcHl)); const el=opts[bcHl]; if(el) el.scrollIntoView({block:'nearest'}); }
function breedRefresh(){
const p=bcPanel(); if(!p) return;
const list=breedCompute(bcInput().value);
if(list===null){ breedClose(); return; }
bcResults=list; if(bcHl>=list.length) bcHl=list.length-1;
if(!list.length){ p.innerHTML='<div class="bc-empty">No matching breeds — “'+bcEsc(bcInput().value.trim())+'” will be used as entered.</div>'; }
else {
p.innerHTML='<div class="bc-list">'+list.map((r,i)=>'<div class="bc-opt'+(i===bcHl?' hl':'')+'" data-i="'+i+'"><span class="bc-name">'+r.html+'</span>'+(r.pinned?'<span class="bc-pin">Common</span>':'')+'</div>').join('')+'</div>';
p.querySelectorAll('.bc-opt').forEach(o=>{
o.onmousedown=e=>{ e.preventDefault(); breedSelect(bcResults[+o.dataset.i].name); };
o.onmouseenter=()=>{ bcHl=+o.dataset.i; breedHls(); };
});
}
p.classList.add('open'); bcOpen=true;
}
function breedSelect(name){ const bi=bcInput(); bi.value=name; breedClose(); bi.focus(); }
function breedClose(){ const p=bcPanel(); if(p) p.classList.remove('open'); bcOpen=false; bcHl=-1; }
function breedKey(e){
if(!bcOpen){ if(e.key==='ArrowDown'){ bcHl=-1; breedRefresh(); } return; }
const n=bcResults.length;
if(e.key==='ArrowDown'){ e.preventDefault(); if(n){ bcHl=(bcHl+1)%n; breedHls(); } }
else if(e.key==='ArrowUp'){ e.preventDefault(); if(n){ bcHl=(bcHl-1+n)%n; breedHls(); } }
else if(e.key==='Enter'){ if(bcHl>=0 && bcResults[bcHl]){ e.preventDefault(); breedSelect(bcResults[bcHl].name); } else { breedClose(); } }
else if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); breedClose(); }
else if(e.key==='Tab'){ breedClose(); }
}

function apAvailableLocations(){

return AP_LOCATIONS.filter(rm=>{
if(rm==='Lobby'||rm==='Treatment') return true;
return !PATIENTS.some(x=>isActive(x) && x.room===rm);
}).map(rm=>({id:rm, name:rm+(ROOM_SPEC[rm]?' · '+ROOM_SPEC[rm]:''), initials:'', color:'#7A98B8'}));
}
/* n333: Flow only */
function apMountLocation(){
const locs=apAvailableLocations();
if(!locs.some(l=>l.id===apLocation)) apLocation = locs[0]?locs[0].id:'Lobby';
apLocationDD=createDropdown({items:locs, selectedId:apLocation, placeholder:'Assign a location',
searchPlaceholder:'Search locations…', onSelect:id=>{apLocation=id;}});
const lm=document.getElementById('apLocationMount'); lm.innerHTML=''; lm.appendChild(apLocationDD);
}
function apSetArrival(type){
apArrivalType=type;
document.querySelectorAll('#apArrival .ap-seg-btn').forEach(b=>b.classList.toggle('active', b.dataset.arrival===type));
document.getElementById('apTransfer').style.display = type==='transfer'?'':'none';
document.getElementById('apHospNote').style.display = type==='hospitalized'?'':'none';
const lm=document.getElementById('apLocationMount');
if(type==='hospitalized'){ apLocation='Treatment'; apMountLocation(); lm.style.opacity='.5'; lm.style.pointerEvents='none'; }
else { if(apLocation==='Treatment') apLocation='Lobby'; apMountLocation(); lm.style.opacity=''; lm.style.pointerEvents=''; }
}
function apSetPrio(level){
apPrio=level;
document.querySelectorAll('#apPrio .ap-prio-btn').forEach(b=>b.classList.toggle('active', +b.dataset.prio===level));
}
 
function fmtTitleCase(s){
if(!s || !s.trim()) return s;
return s.trim().replace(/\s+/g,' ').toLowerCase()
.replace(/(^|[\s'’.-])([a-z])/g, (m,p,c)=>p+c.toUpperCase());
}
/* Phone: digits only, at most 10 (area code + number), shaped as you type — (401) 533-7580 (n91) */
function fmtPhoneLive(s){ const d=String(s||'').replace(/\D/g,'').replace(/^1(?=\d{10})/,'').slice(0,10);
if(d.length<4) return d; if(d.length<7) return '('+d.slice(0,3)+') '+d.slice(3); return '('+d.slice(0,3)+') '+d.slice(3,6)+'-'+d.slice(6); }
try{document.addEventListener('input',function(e){ const el=e.target; if(!el||el.id!=='apPhone') return; const v=fmtPhoneLive(el.value); if(el.value!==v) el.value=v; },true);
}catch(__e){window.__n333Skip&&__n333Skip(__e,11453)}
function fmtPhone(s){
if(!s) return s;
const d=s.replace(/\D/g,'');
return d.length===10 ?`(${d.slice(0,3)}) ${d.slice(3,6)}-${d.slice(6)}`: s;
}
function fmtAge(raw){
if(!raw || !raw.trim()) return raw;
const s=raw.trim();
if(/^\d+$/.test(s)){ const n=parseInt(s,10); return n+' Year'+(n===1?'':'s'); }
const map={y:'Year',yr:'Year',yrs:'Year',year:'Year',years:'Year',
m:'Month',mo:'Month',mos:'Month',month:'Month',months:'Month',
w:'Week',wk:'Week',wks:'Week',week:'Week',weeks:'Week',
d:'Day',day:'Day',days:'Day'};
const parts=[]; let matched=false;
const re=/(\d+)\s*([a-zA-Z]+)/g; let mch;
while((mch=re.exec(s))!==null){
const n=parseInt(mch[1],10), u=mch[2].toLowerCase();
if(!map[u]) return raw;
matched=true; parts.push(n+' '+map[u]+(n===1?'':'s'));
}
return (matched && parts.length) ? parts.join(', ') : raw;
}

function fmtNumUnit(s, unit){ if(s==null) return s; s=String(s).trim(); if(s==='') return s;
const m=s.match(/-?\d+(\.\d+)?/); return m ? (m[0]+unit) : s; }


const LB_TO_KG = 0.45359237;
function convertLbToKg(lb){ return lb * LB_TO_KG; }


function formatWeightKg(kg, converted){
if(kg==null || !isFinite(kg)) return'';


const r = converted ? (Math.round(kg*10)/10).toFixed(1) : String(Math.round(kg*100)/100);
return r +' kg';
}

function parseWeightInput(raw){
if(raw==null) return {valid:false, empty:true};
const s = String(raw).trim().toLowerCase();
if(s==='') return {valid:false, empty:true};
const bad = {valid:false, error:'Enter weight in kg or lb.'};
{ const lo=s.match(/^(\d+(?:\.\d+)?)\s*(?:lb|lbs|pounds?|#)\s*(\d+(?:\.\d+)?)\s*(?:oz|ounces?)$/);   /* 12 lb 8 oz */
  if(lo){ const kg0=convertLbToKg(parseFloat(lo[1])+parseFloat(lo[2])/16); return kg0>0?{valid:true,kg:Math.round(kg0*100)/100,display:formatWeightKg(kg0,true),lb:true}:bad; } }
const nums = s.match(/-?\d+(?:\.\d+)?/g) || [];
if(nums.length!==1) return bad;
const n = parseFloat(nums[0]);
if(!isFinite(n) || n<=0) return bad;
const unit = /#/.test(s) ? 'lb' : s.replace(nums[0],'').replace(/[^a-z]/g,'');   /* 44# = 44 lb */
let kg, converted=false;
if(/^(lb|lbs|pound|pounds)$/.test(unit)){ kg = convertLbToKg(n); converted=true; }
else if(/^(kg|kgs|kilo|kilos|kilogram|kilograms)$/.test(unit) || unit===''){ kg = n; }
else return bad;
if(!isFinite(kg) || kg<=0) return bad;
return { valid:true, kg: Math.round(kg*100)/100, display: formatWeightKg(kg, converted) };
}
function fmtWeight(s){ const r=parseWeightInput(s); return r.valid ? r.display : (s==null?s:String(s)); }
function fmtTemp(s){ return fmtNumUnit(s,'°F'); }
function fmtHR(s){ return fmtNumUnit(s,' bpm'); }
function fmtRR(s){ return fmtNumUnit(s,' rpm'); }
function fmtCRT(s){ if(s==null) return s; s=String(s).trim(); if(s==='') return s;
const low=s.toLowerCase(), m=s.match(/\d+(\.\d+)?/); if(!m) return s;
let sign='<';
if(low.includes('greater than')||low.includes('more than')||s.includes('>')) sign='>';
else if(low.includes('less than')||s.includes('<')) sign='<';
return sign+m[0]+' sec'; }
function apFormatFields(){
const f=(id,fn)=>{const el=document.getElementById(id); if(el) el.value=fn(el.value);};
f('apName',fmtTitleCase); f('apOwner',fmtTitleCase); f('apPhone',fmtPhone); f('apAge',fmtAge); f('apWeight',fmtWeight);
}


const REASON_VISIT_DATA = [{"id":"vomiting","rank": 1,"label":"Vomiting","category":"Gastrointestinal","keywords": ["throwing up","puking","vomit","emesis","regurgitating"],"description":"The single most common ER complaint; causes range from dietary indiscretion to obstruction or toxicity"}, {"id":"diarrhea","rank": 2,"label":"Diarrhea","category":"Gastrointestinal","keywords": ["loose stool","soft stool","runny stool","liquid poop"],"description":"Especially urgent when bloody, watery, or paired with vomiting/lethargy"}, {"id":"lethargy","rank": 3,"label":"Lethargy","category":"General & Systemic","keywords": ["tired","weak","low energy","not acting right","ADR","listless"],"description":"Vague but very common presenting sign; can signal almost any serious illness"}, {"id":"not-eating","rank": 4,"label":"Not Eating","category":"General & Systemic","keywords": ["anorexia","loss of appetite","won't eat","refusing food","inappetence","wont eat"],"description":"Refusing food >24 hrs, especially in cats (risk of hepatic lipidosis)"}, {"id":"hit-by-car","rank": 5,"label":"Hit by Car","category":"Trauma","keywords": ["HBC","car accident","run over","struck by vehicle","vehicular trauma"],"description":"Internal bleeding, lung contusions, and fractures may not be obvious at first"}, {"id":"chocolate-ingestion","rank": 6,"label":"Chocolate Ingestion","category":"Toxicity","keywords": ["chocolate toxicity","ate chocolate","cocoa","brownies","baking chocolate"],"description":"Theobromine poisoning; dark/baking chocolate most dangerous"}, {"id":"foreign-body-ingestion","rank": 7,"label":"Foreign Body Ingestion","category":"Gastrointestinal","keywords": ["ate a sock","ate a toy","swallowed object","obstruction","ate a bone","corn cob"],"description":"Can cause intestinal obstruction requiring surgery"}, {"id":"difficulty-breathing","rank": 8,"label":"Difficulty Breathing","category":"Respiratory","keywords": ["dyspnea","labored breathing","can't breathe","gasping","open mouth breathing","cant breathe"],"description":"Open-mouth breathing in cats is always an emergency"}, {"id":"seizures","rank": 9,"label":"Seizures","category":"Neurologic","keywords": ["convulsions","fitting","epilepsy","seizing","shaking episode"],"description":"First-time seizures, cluster seizures, or seizures >5 min (status epilepticus)"}, {"id":"bite-wounds-animal-attack","rank": 10,"label":"Bite Wounds / Animal Attack","category":"Trauma","keywords": ["dog fight","cat fight","attacked","bitten","BDLD","puncture wounds"],"description":"Puncture wounds often hide deep tissue damage and infection"}, {"id":"laceration-open-wound","rank": 11,"label":"Laceration / Open Wound","category":"Trauma","keywords": ["cut","gash","bleeding wound","torn skin","needs stitches"],"description":"Cuts from glass, metal, fencing needing sutures"}, {"id":"limping-lameness","rank": 12,"label":"Limping / Lameness","category":"Musculoskeletal","keywords": ["favoring leg","won't bear weight","holding leg up","limp","wont bear weight"],"description":"Sprains, cruciate (ACL) tears, fractures, dislocations"}, {"id":"allergic-reaction","rank": 13,"label":"Allergic Reaction","category":"Allergic & Immune","keywords": ["hives","swollen face","facial swelling","anaphylaxis","welts"],"description":"Often from insect stings, foods, or vaccines; can progress to anaphylaxis"}, {"id":"urinary-blockage","rank": 14,"label":"Urinary Blockage","category":"Urinary","keywords": ["blocked cat","can't pee","can't urinate","straining no urine","urethral obstruction","cant pee","cant urinate"],"description":"Straining with no urine produced is life-threatening within hours"}, {"id":"bloat-gdv","rank": 15,"label":"Bloat / GDV","category":"Gastrointestinal","keywords": ["twisted stomach","distended abdomen","swollen belly","retching nothing coming up","torsion"],"description":"Distended abdomen and unproductive retching in large deep-chested dogs; surgical emergency"}, {"id":"human-medication-ingestion","rank": 16,"label":"Human Medication Ingestion","category":"Toxicity","keywords": ["ate pills","ibuprofen","Advil","Tylenol","acetaminophen","Adderall","antidepressants"],"description":"One of the top toxin calls every year"}, {"id":"rat-poison-ingestion","rank": 17,"label":"Rat Poison Ingestion","category":"Toxicity","keywords": ["rodenticide","mouse poison","D-Con","bait block","bromethalin"],"description":"Anticoagulant and bromethalin baits; signs may be delayed days"}, {"id":"marijuana-ingestion","rank": 18,"label":"Marijuana Ingestion","category":"Toxicity","keywords": ["THC","weed","edibles","cannabis","pot","gummies"],"description":"Increasingly common; wobbliness, dribbling urine, dilated pupils"}, {"id":"grape-raisin-ingestion","rank": 19,"label":"Grape / Raisin Ingestion","category":"Toxicity","keywords": ["ate grapes","raisins","trail mix","currants"],"description":"Can cause acute kidney failure in dogs, even small amounts"}, {"id":"xylitol-ingestion","rank": 20,"label":"Xylitol Ingestion","category":"Toxicity","keywords": ["sugar-free gum","birch sugar","sugar free candy","peanut butter xylitol"],"description":"Causes severe hypoglycemia and liver failure in dogs"}, {"id":"collapse-fainting","rank": 21,"label":"Collapse / Fainting","category":"General & Systemic","keywords": ["syncope","passed out","fell over","went limp","unresponsive"],"description":"Cardiac disease, internal bleeding, or heat stroke until proven otherwise"}, {"id":"acute-pain","rank": 22,"label":"Acute Pain","category":"General & Systemic","keywords": ["crying","yelping","hunched","painful","whimpering","vocalizing"],"description":"Common presentation of back, abdominal, or orthopedic problems"}, {"id":"vomiting-blood","rank": 23,"label":"Vomiting Blood","category":"Gastrointestinal","keywords": ["hematemesis","blood in vomit","coffee grounds vomit"],"description":"Ulcers, toxins, clotting disorders, foreign bodies"}, {"id":"bloody-diarrhea","rank": 24,"label":"Bloody Diarrhea","category":"Gastrointestinal","keywords": ["HGE","blood in stool","hemorrhagic diarrhea","AHDS"],"description":"Sudden jam-like bloody stool with rapid dehydration"}, {"id":"blood-in-urine","rank": 25,"label":"Blood in Urine","category":"Urinary","keywords": ["hematuria","red urine","pink urine","bloody pee"],"description":"UTIs, bladder stones, or bleeding disorders"}, {"id":"straining-to-urinate","rank": 26,"label":"Straining to Urinate","category":"Urinary","keywords": ["dysuria","frequent urination","peeing small amounts","urinary accidents","UTI"],"description":"UTI or partial blockage; monitor closely for full obstruction"}, {"id":"dehydration","rank": 27,"label":"Dehydration","category":"General & Systemic","keywords": ["not drinking","sunken eyes","dry gums","tacky gums"],"description":"Usually secondary to vomiting, diarrhea, or not drinking"}, {"id":"broken-bone-fracture","rank": 28,"label":"Broken Bone / Fracture","category":"Trauma","keywords": ["broken leg","fractured","broken bone"],"description":"From falls, car accidents, rough play, or being stepped on"}, {"id":"fall-from-height","rank": 29,"label":"Fall from Height","category":"Trauma","keywords": ["fell off balcony","high-rise syndrome","fell out window","fell down stairs"],"description":"Common in cats; chest and jaw injuries typical"}, {"id":"heatstroke","rank": 30,"label":"Heatstroke","category":"Environmental","keywords": ["overheated","hot car","heat exhaustion","hyperthermia","heat stress"],"description":"Dogs in hot cars or over-exercised in heat; brachycephalic breeds at high risk"}, {"id":"eye-injury","rank": 31,"label":"Eye Injury","category":"Eye","keywords": ["squinting","pawing at eye","scratched eye","something in eye","eye trauma"],"description":"Scratches, punctures, and foreign material; vision-threatening"}, {"id":"corneal-ulcer","rank": 32,"label":"Corneal Ulcer","category":"Eye","keywords": ["eye ulcer","cloudy eye","scratched cornea"],"description":"Painful surface erosion of the eye, often after trauma"}, {"id":"sudden-blindness","rank": 33,"label":"Sudden Blindness","category":"Eye","keywords": ["can't see","bumping into things","vision loss","went blind","cant see"],"description":"Retinal detachment, glaucoma, SARDS, or hypertension"}, {"id":"eye-out-of-socket","rank": 34,"label":"Eye Out of Socket","category":"Eye","keywords": ["proptosis","eye popped out","eye bulging"],"description":"Common in short-nosed breeds after even minor trauma; true emergency"}, {"id":"pancreatitis","rank": 35,"label":"Pancreatitis","category":"Gastrointestinal","keywords": ["ate fatty food","table scraps","abdominal pain and vomiting","pancreas"],"description":"Often after a fatty meal (holiday table scraps); vomiting and belly pain"}, {"id":"parvovirus","rank": 36,"label":"Parvovirus","category":"Infectious Disease","keywords": ["parvo","puppy bloody diarrhea","unvaccinated puppy sick"],"description":"Severe vomiting/bloody diarrhea in unvaccinated puppies; often fatal untreated"}, {"id":"kennel-cough-respiratory-infection","rank": 37,"label":"Kennel Cough / Respiratory Infection","category":"Infectious Disease","keywords": ["honking cough","CIRDC","upper respiratory infection","URI","goose honk"],"description":"Honking cough; urgent if not eating or breathing hard"}, {"id":"asthma-attack-cat","rank": 38,"label":"Asthma Attack (Cat)","category":"Respiratory","keywords": ["feline asthma","wheezing cat","cat can't breathe","cat cant breathe"],"description":"Wheezing, crouched open-mouth breathing in cats"}, {"id":"choking","rank": 39,"label":"Choking","category":"Respiratory","keywords": ["something stuck in throat","gagging","object in mouth","ball stuck"],"description":"Balls, sticks, bones, chew treats"}, {"id":"persistent-cough","rank": 40,"label":"Persistent Cough","category":"Respiratory","keywords": ["coughing","hacking","won't stop coughing","wont stop coughing"],"description":"Heart disease, collapsing trachea, pneumonia"}, {"id":"snake-bite","rank": 41,"label":"Snake Bite","category":"Environmental","keywords": ["copperhead","rattlesnake","bitten by snake","snakebite"],"description":"In CT: copperhead and timber rattlesnake are venomous; any bite warrants a visit"}, {"id":"bee-wasp-sting","rank": 42,"label":"Bee / Wasp Sting","category":"Environmental","keywords": ["stung","insect sting","swollen muzzle","bee sting"],"description":"Facial swelling and hives; can escalate to anaphylaxis"}, {"id":"porcupine-quills","rank": 43,"label":"Porcupine Quills","category":"Environmental","keywords": ["quilled","quills in face","porcupine"],"description":"Require sedated removal; never cut quills"}, {"id":"antifreeze-ingestion","rank": 44,"label":"Antifreeze Ingestion","category":"Toxicity","keywords": ["ethylene glycol","coolant","radiator fluid"],"description":"Tiny amounts cause fatal kidney failure; sweet taste attracts pets"}, {"id":"lily-ingestion-cat","rank": 45,"label":"Lily Ingestion (Cat)","category":"Toxicity","keywords": ["ate lily","lily toxicity","chewed flowers"],"description":"All parts of true lilies cause kidney failure in cats, even pollen"}, {"id":"onion-garlic-ingestion","rank": 46,"label":"Onion / Garlic Ingestion","category":"Toxicity","keywords": ["ate onions","garlic toxicity","onion powder"],"description":"Damages red blood cells; includes onion/garlic powder in foods"}, {"id":"sago-palm-ingestion","rank": 47,"label":"Sago Palm Ingestion","category":"Toxicity","keywords": ["ate sago palm","cycad","palm plant"],"description":"Houseplant causing acute liver failure; often fatal"}, {"id":"mushroom-ingestion","rank": 48,"label":"Mushroom Ingestion","category":"Toxicity","keywords": ["wild mushroom","yard mushroom","amanita","ate mushroom"],"description":"Amanita species can cause fatal liver failure"}, {"id":"compost-moldy-food-ingestion","rank": 49,"label":"Compost / Moldy Food Ingestion","category":"Toxicity","keywords": ["garbage gut","got into trash","mycotoxins","moldy food"],"description":"Tremors and seizures after raiding trash or compost"}, {"id":"bread-dough-ingestion","rank": 50,"label":"Bread Dough Ingestion","category":"Toxicity","keywords": ["raw dough","yeast dough","ate dough","rising dough"],"description":"Rising yeast dough expands in the stomach and ferments into alcohol"}, {"id":"alcohol-ingestion","rank": 51,"label":"Alcohol Ingestion","category":"Toxicity","keywords": ["drank alcohol","ethanol","beer","wine","liquor"],"description":"Alcohol poisoning; wobbliness, vomiting, dangerous drops in blood sugar and body temperature"}, {"id":"battery-ingestion","rank": 52,"label":"Battery Ingestion","category":"Toxicity","keywords": ["ate battery","button battery","swallowed battery"],"description":"Chemical burns to mouth, esophagus, and stomach"}, {"id":"string-ingestion-cat","rank": 53,"label":"String Ingestion (Cat)","category":"Gastrointestinal","keywords": ["linear foreign body","ate ribbon","tinsel","thread","string hanging out"],"description":"Thread, ribbon, tinsel; can saw through intestines; never pull a visible string"}, {"id":"fish-hook-injury","rank": 54,"label":"Fish Hook Injury","category":"Trauma","keywords": ["hook in lip","swallowed hook","fishhook"],"description":"Embedded in lips, mouth, or swallowed; do not pull out"}, {"id":"household-chemical-exposure","rank": 55,"label":"Household Chemical Exposure","category":"Toxicity","keywords": ["bleach","drain cleaner","laundry pod","detergent","essential oils","cleaning products"],"description":"Bleach, drain cleaner, laundry pods, essential oils"}, {"id":"flea-tick-product-toxicity","rank": 56,"label":"Flea/Tick Product Toxicity","category":"Toxicity","keywords": ["permethrin","dog flea med on cat","spot-on reaction","flea treatment reaction"],"description":"Dog-only spot-on products applied to cats cause tremors and seizures"}, {"id":"vestibular-episode","rank": 57,"label":"Vestibular Episode","category":"Neurologic","keywords": ["head tilt","circling","stroke-like","eyes darting","nystagmus","old dog vestibular"],"description":"Alarming but often treatable, especially in older dogs"}, {"id":"back-pain-ivdd","rank": 58,"label":"Back Pain / IVDD","category":"Neurologic","keywords": ["slipped disc","hunched back","won't jump","neck pain","disc disease","wont jump"],"description":"Yelping, hunched back, reluctance to jump; dachshunds and similar breeds prone"}, {"id":"hind-limb-weakness-paralysis","rank": 59,"label":"Hind-Limb Weakness / Paralysis","category":"Neurologic","keywords": ["dragging back legs","can't walk","down in rear","paralyzed","cant walk"],"description":"Disc herniation or (in cats) aortic clot; time-critical"}, {"id":"ataxia-wobbly-gait","rank": 60,"label":"Ataxia / Wobbly Gait","category":"Neurologic","keywords": ["stumbling","walking drunk","uncoordinated","off balance"],"description":"Toxins, inner-ear disease, or neurologic injury"}, {"id":"head-trauma","rank": 61,"label":"Head Trauma","category":"Trauma","keywords": ["hit head","head injury","concussion","kicked in head"],"description":"After falls, kicks, or vehicle strikes; watch for uneven pupils, disorientation"}, {"id":"tremors-shaking","rank": 62,"label":"Tremors / Shaking","category":"Neurologic","keywords": ["trembling","muscle tremors","shaking all over"],"description":"Toxins (mycotoxins, permethrin), low calcium, pain, or neurologic disease"}, {"id":"congestive-heart-failure","rank": 63,"label":"Congestive Heart Failure","category":"Cardiovascular","keywords": ["CHF","fluid in lungs","heart failure","heavy breathing heart"],"description":"Rapid or labored breathing, coughing, blue-tinged gums"}, {"id":"saddle-thrombus-cat","rank": 64,"label":"Saddle Thrombus (Cat)","category":"Cardiovascular","keywords": ["FATE","cold back legs","sudden paralysis cat","aortic clot","screaming and dragging legs"],"description":"Sudden painful hind-leg paralysis with cold limbs; cardiac emergency"}, {"id":"heart-arrhythmia","rank": 65,"label":"Heart Arrhythmia","category":"Cardiovascular","keywords": ["irregular heartbeat","racing heart","abnormal rhythm"],"description":"Weakness, collapse, exercise intolerance"}, {"id":"pale-gums-anemia","rank": 66,"label":"Pale Gums / Anemia","category":"Blood & Immune","keywords": ["white gums","pale tongue","anemic"],"description":"Sign of internal bleeding, immune destruction of red cells, or toxins"}, {"id":"internal-bleeding","rank": 67,"label":"Internal Bleeding","category":"Blood & Immune","keywords": ["hemoabdomen","splenic mass","bleeding internally","collapsed and pale"],"description":"Sudden collapse and pale gums in older large-breed dogs"}, {"id":"immune-mediated-anemia-imha","rank": 68,"label":"Immune-Mediated Anemia (IMHA)","category":"Blood & Immune","keywords": ["IMHA","autoimmune anemia","destroying red blood cells"],"description":"Body attacks its own red blood cells; jaundice and weakness"}, {"id":"diabetic-crisis","rank": 69,"label":"Diabetic Crisis","category":"Metabolic & Endocrine","keywords": ["DKA","ketoacidosis","diabetes emergency","diabetic"],"description":"Vomiting, weakness, sweet-smelling breath in a diabetic pet"}, {"id":"low-blood-sugar","rank": 70,"label":"Low Blood Sugar","category":"Metabolic & Endocrine","keywords": ["hypoglycemia","insulin overdose","weak puppy","sugar crash"],"description":"Toy-breed puppies, diabetic pets after insulin, xylitol ingestion"}, {"id":"addisonian-crisis","rank": 71,"label":"Addisonian Crisis","category":"Metabolic & Endocrine","keywords": ["Addison's disease","adrenal crisis","hypoadrenocorticism","Addisons disease"],"description":"Collapse, vomiting, shock; \"the great pretender\""}, {"id":"acute-kidney-failure","rank": 72,"label":"Acute Kidney Failure","category":"Metabolic & Endocrine","keywords": ["renal failure","kidney injury","AKI","kidneys shutting down"],"description":"Toxins (antifreeze, lilies, grapes), infections, shock"}, {"id":"liver-failure-jaundice","rank": 73,"label":"Liver Failure / Jaundice","category":"Metabolic & Endocrine","keywords": ["yellow gums","yellow eyes","icterus","liver disease"],"description":"Toxins, infections, or chronic disease decompensating"}, {"id":"pyometra","rank": 74,"label":"Pyometra","category":"Reproductive","keywords": ["infected uterus","pus discharge","unspayed female sick","pyo"],"description":"Unspayed females weeks after heat; drinking a lot, discharge; surgical emergency"}, {"id":"difficulty-giving-birth","rank": 75,"label":"Difficulty Giving Birth","category":"Reproductive","keywords": ["dystocia","stuck puppy","stuck kitten","in labor too long","whelping trouble"],"description":"Active straining >30-60 min without a puppy/kitten"}, {"id":"eclampsia","rank": 76,"label":"Eclampsia","category":"Reproductive","keywords": ["milk fever","nursing mother shaking","low calcium","puerperal tetany"],"description":"Tremors and stiffness in small-breed nursing dogs"}, {"id":"mastitis","rank": 77,"label":"Mastitis","category":"Reproductive","keywords": ["swollen mammary gland","infected teat","hard hot gland"],"description":"Hot, painful, discolored gland in nursing mothers"}, {"id":"fever","rank": 78,"label":"Fever","category":"General & Systemic","keywords": ["high temperature","pyrexia","burning up","hot ears"],"description":"Temperature >103.5 F with lethargy"}, {"id":"abscess","rank": 79,"label":"Abscess","category":"Skin & Ear","keywords": ["swelling with pus","cat bite abscess","ruptured lump","draining wound"],"description":"Painful swelling that may rupture and drain; common after cat fights"}, {"id":"hot-spot","rank": 80,"label":"Hot Spot","category":"Skin & Ear","keywords": ["moist dermatitis","raw spot","weeping sore","licked raw"],"description":"Rapidly spreading moist, raw, painful sore, often self-inflicted by licking or chewing"}, {"id":"skin-infection","rank": 81,"label":"Skin Infection","category":"Skin & Ear","keywords": ["pyoderma","infected skin","pustules","crusty skin","skin rash"],"description":"Bacterial skin infection; redness, crusts, pustules, odor"}, {"id":"ear-infection","rank": 82,"label":"Ear Infection","category":"Skin & Ear","keywords": ["otitis","head shaking","ear discharge","smelly ear","scratching at ear"],"description":"Painful ear canal infection; head shaking, odor, and discharge"}, {"id":"swollen-ear-flap-aural-hematoma","rank": 83,"label":"Swollen Ear Flap (Aural Hematoma)","category":"Skin & Ear","keywords": ["aural hematoma","puffy ear","pillow ear","blood blister on ear"],"description":"Blood-filled swelling of the ear flap, usually after violent head shaking"}, {"id":"torn-nail","rank": 84,"label":"Torn Nail","category":"Trauma","keywords": ["broken nail","bleeding nail","ripped toenail","cracked claw"],"description":"Bleeds heavily and is very painful; usually quick to treat"}, {"id":"paw-pad-injury","rank": 85,"label":"Paw Pad Injury","category":"Trauma","keywords": ["burned pads","cut pad","hot pavement","raw paws"],"description":"Limping, licking paws, visible sores after summer walks"}, {"id":"degloving-injury","rank": 86,"label":"Degloving Injury","category":"Trauma","keywords": ["skin torn off","exposed tissue","road rash severe"],"description":"Skin torn away exposing tissue, usually from vehicle accidents"}, {"id":"burns-scalds","rank": 87,"label":"Burns / Scalds","category":"Trauma","keywords": ["burned","hot liquid","stove burn","heating pad burn"],"description":"From stoves, hot liquids, heating pads, fires"}, {"id":"electrocution","rank": 88,"label":"Electrocution","category":"Trauma","keywords": ["chewed cord","electric shock","bit power cable"],"description":"Mouth burns and fluid in the lungs; common in puppies and kittens"}, {"id":"near-drowning","rank": 89,"label":"Near Drowning","category":"Environmental","keywords": ["fell in pool","inhaled water","almost drowned"],"description":"Pools and ponds; lung injury can develop hours later"}, {"id":"smoke-inhalation","rank": 90,"label":"Smoke Inhalation","category":"Environmental","keywords": ["house fire","smoke exposure"],"description":"After house fires; airway swelling may be delayed"}, {"id":"hypothermia","rank": 91,"label":"Hypothermia","category":"Environmental","keywords": ["too cold","freezing","low body temperature","cold exposure"],"description":"Dangerously low body temperature after cold exposure; shivering, weakness, stupor"}, {"id":"frostbite","rank": 92,"label":"Frostbite","category":"Environmental","keywords": ["frozen ears","frozen tail","frostbitten paws","frost bite"],"description":"Freezing injury to ear tips, tail, and paws after winter exposure"}, {"id":"nosebleed","rank": 93,"label":"Nosebleed","category":"Blood & Immune","keywords": ["epistaxis","bleeding from nose","bloody nose"],"description":"Clotting disorders, rodenticide, tumors, or trauma"}, {"id":"broken-tooth","rank": 94,"label":"Broken Tooth","category":"Trauma","keywords": ["dental fracture","cracked tooth","fractured tooth","chipped tooth","slab fracture"],"description":"Fractured or cracked teeth, often from chewing hard objects (bones, antlers); exposed pulp is very painful"}, {"id":"jaw-injury","rank": 95,"label":"Jaw Injury","category":"Trauma","keywords": ["fractured jaw","broken jaw","jaw hanging open","mouth trauma","can't close mouth","cant close mouth"],"description":"Jaw fracture or dislocation from falls, fights, or vehicle strikes; drooling and inability to close the mouth"}, {"id":"gunshot-projectile-wound","rank": 96,"label":"Gunshot / Projectile Wound","category":"Trauma","keywords": ["shot","pellet gun","BB gun","arrow wound"],"description":"Includes arrows and pellet gun injuries"}, {"id":"tail-injury","rank": 97,"label":"Tail Injury","category":"Trauma","keywords": ["happy tail","broken tail","degloved tail","bleeding tail tip"],"description":"Bleeding tail-tip wounds that repeatedly reopen"}, {"id":"rectal-prolapse","rank": 98,"label":"Rectal Prolapse","category":"Gastrointestinal","keywords": ["tissue coming out of anus","prolapsed rectum"],"description":"Tissue protruding from the anus after straining"}, {"id":"constipation","rank": 99,"label":"Constipation","category":"Gastrointestinal","keywords": ["obstipation","can't poop","straining to defecate","megacolon","hasn't pooped","cant poop","hasnt pooped"],"description":"Common in older cats (megacolon); straining mistaken for urinary blockage"}, {"id":"anal-gland-abscess","rank": 100,"label":"Anal Gland Abscess","category":"Skin & Ear","keywords": ["scooting","ruptured anal gland","swelling near anus"],"description":"Scooting, licking, sudden painful swelling near the anus"}, {"id":"vaccine-reaction","rank": 101,"label":"Vaccine Reaction","category":"Allergic & Immune","keywords": ["reaction after shot","swollen face after vaccine","vomiting after vaccine"],"description":"Vomiting, hives, facial swelling, or collapse shortly after vaccination"}, {"id":"medication-reaction","rank": 102,"label":"Medication Reaction","category":"Allergic & Immune","keywords": ["drug reaction","adverse drug event","reaction to medication","side effects"],"description":"Adverse reaction to a prescribed or over-the-counter medication"}, {"id":"post-surgery-complication","rank": 103,"label":"Post-Surgery Complication","category":"General & Systemic","keywords": ["opened incision","dehiscence","chewed stitches","incision bleeding","licked incision"],"description":"Dehiscence, infection, or licking damage after any surgery"}, {"id":"maggots-flystrike","rank": 104,"label":"Maggots / Flystrike","category":"Skin & Ear","keywords": ["myiasis","maggot wound","fly larvae"],"description":"Fly larvae in wounds or soiled coats, usually in debilitated outdoor animals"}, {"id":"tick-borne-illness","rank": 105,"label":"Tick-Borne Illness","category":"Infectious Disease","keywords": ["Lyme disease","anaplasmosis","ehrlichia","tick fever","tick disease"],"description":"Lyme, anaplasmosis, or ehrlichiosis flare-ups; fever, shifting lameness, lethargy"}, {"id":"tick-paralysis","rank": 106,"label":"Tick Paralysis","category":"Infectious Disease","keywords": ["weak after ticks","covered in ticks","ascending paralysis"],"description":"Progressive weakness caused by tick salivary toxins; improves after tick removal"}, {"id":"behavior-change-hiding","rank": 107,"label":"Behavior Change / Hiding","category":"General & Systemic","keywords": ["acting strange","disoriented","hiding","not himself","confused","staring at walls"],"description":"Especially in cats, hiding is often the only sign of serious illness or pain"}];



/* n333: Flow only */

let apWeightKg=null;



const _rn = s => String(s||'').toLowerCase().replace(/['’]/g,'');

try{(function(){
try{
const ne=REASON_VISIT_DATA.find(x=>x.id==='not-eating');
if(ne){ ne.id='anorexia'; ne.label='Anorexia';
ne.keywords=['not eating','wont eat','no appetite','hasnt eaten','stopped eating','refusing food','anorexia','not eaten'].concat(ne.keywords||[]); }
if(!REASON_VISIT_DATA.some(x=>x.id==='hyporexia'))
REASON_VISIT_DATA.push({ id:'hyporexia', rank:4.5, label:'Hyporexia', category:'General & Systemic',
keywords:['barely eating','eating less','poor appetite','reduced appetite','decreased appetite','picky','not eating much','eating a little','hyporexia'],
description:'Reduced or partial appetite — eating less than normal'});
const vo=REASON_VISIT_DATA.find(x=>x.id==='vomiting'); if(vo){ ['vomited','threw up','puked','vomits','throwing up'].forEach(function(k){ if(vo.keywords.indexOf(k)<0) vo.keywords.push(k); }); }
const co=REASON_VISIT_DATA.find(x=>x.id==='persistent-cough'); if(co){ ['cough','coughs','coughed'].forEach(function(k){ if(co.keywords.indexOf(k)<0) co.keywords.push(k); }); }
const an=REASON_VISIT_DATA.find(x=>x.id==='anorexia'); if(an){ ['will not eat','has not eaten','refuses food','food refusal','not touching food','no interest in food','no interest in treats','wont take treats','not taking treats','didnt eat','off food','off feed','inappetence','anorexic','loss of appetite'].forEach(function(k){ if(an.keywords.indexOf(k)<0) an.keywords.push(k); }); }

const bu=REASON_VISIT_DATA.find(x=>x.id==='blood-in-urine'); if(bu){ bu.id='hematuria'; bu.label='Hematuria';
['bloody urine','blood in urine','blood when peeing','blood when urinating','peeing blood','urinating blood','red urine','pink urine','urine looks bloody','blood from urine','hematuria','haematuria'].forEach(function(k){ if(bu.keywords.indexOf(k)<0) bu.keywords.push(k); }); }
function _addReason(o){ if(!REASON_VISIT_DATA.some(x=>x.id===o.id)) REASON_VISIT_DATA.push(o); }
_addReason({ id:'bleeding-ruptured-mass', rank:79.5, label:'Bleeding / Ruptured Mass', category:'Dermatologic / Mass',
keywords:['mass on head popped','mass popped','popped lump','popped tumor','mass burst','mass ruptured','ruptured mass','ruptured lump','bleeding mass','mass bleeding','growth bleeding','bleeding growth','tumor bleeding','bleeding tumor','lump bleeding','bleeding lump','mass opened','mass broke open','growth opened','tumor opened','ulcerated mass','open mass'],
description:'A mass, lump, growth, or tumor that has ruptured, opened, ulcerated, or is actively bleeding'});
_addReason({ id:'urinary-tract-signs', rank:25.5, label:'Urinary Tract Signs', category:'Urinary',
keywords:['poss uti','possible uti','uti','urinary infection','possible urinary infection','urinary issue','urinary problem','urinary symptoms','frequent urination','peeing frequently','peeing a lot','peeing','urinating','urinating frequently','straining to urinate','straining to pee','difficulty urinating','difficulty peeing','painful urination','pain when urinating','urinary accidents','peeing in house','urinating in house','small amounts of urine','frequent small urinations','urinary discomfort'],
description:'Urinary signs such as straining, frequency, inappropriate urination, discomfort, or suspected urinary tract disease'});
_addReason({ id:'suspected-toxin-exposure', rank:16.5, label:'Suspected Toxin Exposure', category:'Toxicology',
keywords:['toxicity','toxin','toxic exposure','possible toxin','suspected toxin','poison','poisoning','poisoned','possible poisoning','ate something toxic','ingested toxin','toxin ingestion','toxic ingestion','possible ingestion','got into something','got into medication','ate medication','ate poison','chemical exposure','toxic substance','possible toxic substance'],
description:'Known or suspected exposure to a potentially toxic substance'});
}catch(e){}
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,11598)}

const EPISODE_LABEL_IDS=new Set(['seizures','collapse-fainting','diarrhea','bloody-diarrhea','tremors-shaking','fall-from-height']);


const REASON_NORMALIZE=[
{ id:'hyporexia', label:'Hyporexia', category:'General & Systemic',
re:[/barely (eating|eaten)/,/eating less/,/eats less/,/poor appetite/,/reduced appetite/,/decreased appetite/,/low appetite/,/\bpicky/,/not eating much/,/eating a little/,/hardly eating/,/eating poorly/,/hyporexi/] },
{ id:'anorexia', label:'Anorexia', category:'General & Systemic',
re:[/not eating/,/not eaten/,/not been eating/,/wont eat/,/will not eat/,/no appetite/,/hasnt eaten/,/has not eaten/,/stopped eating/,/quit eating/,/refus\w* (to )?eat/,/wont touch food/,/anorexi/,/loss of appetite/,/off (his |her |their )?(food|feed)/,/inappeten/] },

{ id:'bleeding-ruptured-mass', label:'Bleeding / Ruptured Mass', category:'Dermatologic / Mass',
re:[/(mass|tumou?r|growth|lump|nodule)\b[\s\S]*(bleed|ruptur|popp|burst|broke open|broke|opened|open|ulcerat|drain)/,
/(bleed|ruptur|popp|burst|ulcerat)[\s\S]*(mass|tumou?r|growth|lump|nodule)/] },


{ id:'suspected-toxin-exposure', label:'Suspected Toxin Exposure', category:'Toxicology',
re:[/^toxicity$/,/^toxin$/,/^toxic exposure$/,/^possible toxin$/,/^suspected toxin$/,/^poison$/,/^poisoned$/,/^poisoning$/,/^possible poisoning$/,/^chemical exposure$/,/^ate something toxic$/,/^got into something$/,/^toxic substance$/] }
];
function normalizeReason(sym){ const t=_rn(sym); for(const r of REASON_NORMALIZE){ if(r.re.some(rx=>rx.test(t))) return r; } return null; }
function _durUnit(u){ u=u.toLowerCase();
if(/^(h|hr|hrs|hour|hours)$/.test(u)) return'hours';
if(/^(d|day|days)$/.test(u)) return'days';
if(/^(w|wk|wks|week|weeks)$/.test(u)) return'weeks';
if(/^(min|mins|minute|minutes)$/.test(u)) return'minutes';
if(/^(mo|mos|month|months)$/.test(u)) return'months';
if(/^(y|yr|yrs|year|years)$/.test(u)) return'years';
return u; }
function _durText(v,u){ const sing={hours:'hour',days:'day',weeks:'week',minutes:'minute',months:'month',years:'year'}[u]||u; return v+' '+(v===1? sing : u); }
const _WORDNUM={once:1,twice:2,thrice:3,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10};


function parseModifiers(raw){
const orig=String(raw||''); let w=orig.toLowerCase(); const ranges=[];
function take(re){ const m=w.match(re); if(m){ const i=m.index; ranges.push([i,i+m[0].length]); w=w.slice(0,i)+' '.repeat(m[0].length)+w.slice(i+m[0].length); } return m; }
let durationValue=null,durationUnit=null,durationText=null, freqCount=null,freqText=null, onsetText=null, m;

m=take(/\bsince\s+(?:this (?:morning|afternoon|evening|night)|last (?:night|week|weekend|month)|yesterday|tonight|midnight|noon|monday|tuesday|wednesday|thursday|friday|saturday|sunday|[a-z]+day)\b/);
if(!m) m=take(/\b(?:overnight|last night|this (?:morning|afternoon|evening)|today|tonight|all day|all night|all morning|this week)\b/);
if(m) onsetText=orig.slice(m.index, m.index+m[0].length).trim();

m=take(/\b(\d+)\s*(?:x\b|times\b|time\b|episodes?\b|bouts?\b|epis\b)/);
if(m){ freqCount=parseInt(m[1],10); }
if(freqCount==null){ m=take(/\bx\s*(\d+)(?!\s*(?:h|hr|hrs|hour|hours|d|day|days|w|wk|wks|week|weeks|mo|month|months|y|yr|year|years|min|minute|minutes)\b)/); if(m) freqCount=parseInt(m[1],10); }
if(freqCount==null){ m=take(/\b(once|twice|thrice)\b/); if(m) freqCount=_WORDNUM[m[1]]; }
if(freqCount==null){ m=take(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\s+times?\b/); if(m) freqCount=_WORDNUM[m[1]]; }
if(freqCount==null){ m=take(/\b(several|multiple|many|numerous|a few|a couple|couple)\s+times?\b/); if(m) freqText=(m[1]+' times'); }

m=take(/\b(?:for\s+|x)?(\d+)\s*(h|hr|hrs|hour|hours|d|day|days|w|wk|wks|week|weeks|min|mins|minute|minutes|mo|mos|month|months|y|yr|yrs|year|years)\b/);
if(m){ durationValue=parseInt(m[1],10); durationUnit=_durUnit(m[2]); durationText=_durText(durationValue,durationUnit); }
if(durationText==null){ m=take(/\b(?:for\s+)?a few\s+(minutes|mins|hours|hrs|days|weeks|months)\b/); if(m){ const u=_durUnit(m[1]); durationUnit=u; durationText='a few '+u; } }

ranges.sort((a,b)=>a[0]-b[0]); let rem='', idx=0;
ranges.forEach(function(r){ if(r[0]>idx) rem+=orig.slice(idx,r[0]); idx=Math.max(idx,r[1]); });
rem+=orig.slice(idx);
rem=rem.replace(/\s+/g,' ').replace(/\b(for|x)\b\s*$/i,'').replace(/^[\s,;:-]+/,'').replace(/[\s,;:-]+$/,'').trim();
return { durationValue, durationUnit, durationText, freqCount, freqText, onsetText, remaining:rem };
}
function _freqUnit(id){ return EPISODE_LABEL_IDS.has(id) ?'episodes':'times'; }
function makeProblem(id,label,category,mods,original){
return { id:id||null, label:label, category:category||null,
durationValue:mods.durationValue, durationUnit:mods.durationUnit, durationText:mods.durationText,
frequencyCount:(mods.freqCount==null?null:mods.freqCount), frequencyLabel:(mods.freqCount==null?null:_freqUnit(id)),
frequencyText:mods.freqText||null, onsetText:mods.onsetText||null, originalInput:original };
}
/* PVX-N213: a token stands for what was typed - a word becomes a named problem only on a label, a label part,
   a whole keyword or a known form of one (collapsed / collapse, fainted / fainting); a prefix only suggests */
const _RV_FILL=new Set(['a','an','the','he','she','it','they','his','her','its','my','our','their','is','was','has','had','have','been','be','very','really','some','just','and','or','with','of','to','in','on','at','for','from','when','while','that','this','after','before','now','still','also','again','being','got','getting','keeps','kept','seems','seem','started','starting','lot','bit']);
function _rvWords(s){ return _rn(s).replace(/[^a-z0-9 ]+/g,' ').split(/\s+/).filter(Boolean); }
function _rvStem(w){ for(const x of ['ing','ed','es','ic','y','s','e']){ if(w.length-x.length>=4&&w.endsWith(x)) return w.slice(0,-x.length); } return w; }
function _rvCore(s){ return _rvWords(s).filter(w=>!_RV_FILL.has(w)).map(_rvStem).join(' '); }
function _rvCands(it){ return [it.label].concat(String(it.label).split(/\s*\/\s*/)).concat(it.keywords||[]); }
function _rvScore(sym,it){ const qc=_rvCore(sym); if(!qc) return 0; let best=0; const whole=[it.label].concat(it.keywords||[]);
  _rvCands(it).forEach(function(c){ const cc=_rvCore(c); if(cc&&cc===qc) best=Math.max(best,1000+cc.length); });   /* the whole entry, any label part */
  whole.forEach(function(c){ const cc=_rvCore(c); if(cc&&cc.length>=4&&qc.indexOf(cc+' ')===0) best=Math.max(best,cc.length); });   /* starts with a whole label or keyword */
  return best; }
function isConfidentReason(sym, item){ return _rvScore(sym,item)>0; }
function findConfidentReason(sym){ let best=null, bs=0; for(const it of REASON_VISIT_DATA){ const sc=_rvScore(sym,it); if(sc>bs){ bs=sc; best=it; } } return best; }
/* the typed words the match didn't use stay on the token */
function _rvExtra(sym, vocab){ const used=new Set(); (vocab||[]).forEach(function(t){ _rvWords(t).forEach(function(w){ used.add(_rvStem(w)); }); });
  const bare=w=>_rn(w).replace(/[^a-z0-9]+/g,'');
  const all=String(sym).replace(/[,;:]+/g,' ').split(/\s+/).filter(Boolean), first=all.findIndex(function(w){ const n=bare(w); return n&&used.has(_rvStem(n)); });
  const before=all.slice(0,Math.max(0,first)).some(function(w){ const n=bare(w); return n&&!_RV_FILL.has(n); });
  const keep=all.filter(function(w){ const n=bare(w); return n&&!used.has(_rvStem(n)); });
  while(keep.length&&_RV_FILL.has(bare(keep[0]))) keep.shift();
  while(keep.length&&_RV_FILL.has(bare(keep[keep.length-1]))) keep.pop();
  const hits=all.filter(function(w){ const n=bare(w); return n&&!_RV_FILL.has(n)&&used.has(_rvStem(n)); }).length, rest=keep.filter(function(w){ return !_RV_FILL.has(bare(w)); }).length;
  return keep.length?{text:keep.join(' '),before:before||rest>hits}:null; }   /* more left over than matched: keep the typed words */

function matchByAlias(sym){
const q=' '+_rn(sym).replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim()+' ';
let best=null, bestLen=0;
for(const it of REASON_VISIT_DATA){
const cands=[it.label].concat(it.keywords||[]);
for(const c of cands){ const cc=_rn(c).replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();
if(cc.length<3) continue;
if(q.indexOf(' '+cc+' ')>=0 && cc.length>bestLen){ best=it; bestLen=cc.length; } }
}
return best ? { item:best, len:bestLen } : null;
}

function parseProblem(raw){
const original=String(raw).trim();
const mods=parseModifiers(original);
const sym=(mods.remaining||original).trim();
function made(id,label,cat,vocab){ const pr=makeProblem(id,label,cat,mods,original), ex=_rvExtra(sym,vocab);   /* PVX-N213: nothing typed is dropped */
  if(ex){ if(/^\d+$/.test(ex.text)&&pr.frequencyCount==null){ pr.frequencyCount=+ex.text; pr.frequencyLabel=_freqUnit(id); }   /* "3 seizures" */
    else if(ex.before) pr.typedLabel=sym;   /* "trying to vomit": the token keeps the typed words (still filed under the problem) */
    else pr.extra=ex.text; }
  return pr; }
const norm=normalizeReason(sym);
if(norm){ const t=_rn(sym); let span=''; for(const rx of norm.re){ const m=t.match(rx); if(m){ span=m[0]; break; } } return made(norm.id,norm.label,norm.category,[norm.label,span]); }
const hit=findConfidentReason(sym);
if(hit) return made(hit.id,hit.label,hit.category,_rvCands(hit));
/* a loose phrase match never goes through a negation ("not vomiting" stays as typed) */
if(!/\b(no|not|never|without|isnt|hasnt|doesnt|didnt|denies)\b/.test(_rn(sym))){
const am=matchByAlias(sym);
if(am){ const symN=_rn(sym); const cov=am.len/Math.max(1,symN.length); const words=symN.split(/\s+/).filter(Boolean).length;
if(cov>=0.5 || words<=4){ const it=am.item; return made(it.id,it.label,it.category,_rvCands(it)); } }
}
return makeProblem(null,(sym||original),null,mods,original);
}



/* PVX-N213: only true modifiers stay with the problem before; complaints of their own (lethargic, limping, weak) split */
const _SPLIT_STOP=new Set(['bleeding','bloody','painful','pain','swollen','hot','red','open','ruptured','popped','draining','oozing','sore','itchy','worse','worsening']);
function _rvModOnly(p){ const r=parseModifiers(p).remaining.trim(); if(!r) return true; const w=_rvWords(r); return w.length===1&&_SPLIT_STOP.has(w[0])&&!findConfidentReason(r)&&!normalizeReason(r); }
function splitComplaints(raw){
const s=String(raw||'').replace(/\bv\s*\+/gi,' ; vomiting ; ').replace(/\s+&\s+/g,' ; ');
const base=s.split(/\s*;\s*/).map(x=>x.trim()).filter(Boolean);
const out=[];
base.forEach(function(seg0){
  /* commas: a part that is a problem of its own starts a new token; "3 times", "since this morning", "bloody" stay */
  const segs=[]; let lead='';
  seg0.split(/\s*,\s*/).filter(Boolean).forEach(function(c){
    if(_rvModOnly(c)){ if(segs.length) segs[segs.length-1]+=', '+c; else lead+=(lead?', ':'')+c; }
    else { segs.push(lead?lead+', '+c:c); lead=''; } });
  if(lead){ if(segs.length) segs[segs.length-1]+=', '+lead; else segs.push(lead); }
  segs.forEach(function(seg){
    const parts=seg.split(/\s+\b(?:and|plus)\b\s+/i);
    if(parts.length>1){ if(parts.some(_rvModOnly)) out.push(seg); else parts.forEach(function(p){ if(p.trim()) out.push(p.trim()); }); }
    else out.push(seg);
  });
});
return out.length?out:[String(raw).trim()];
}

function formatProblem(pr){
const parts=[pr.typedLabel||pr.label]; if(pr.extra) parts.push(pr.extra);   /* PVX-N213: the typed words the match didn't use */
if(pr.frequencyCount!=null){ const u=pr.frequencyLabel||'times'; parts.push(pr.frequencyCount+' '+(pr.frequencyCount===1? u.replace(/s$/,'') : u)); }
else if(pr.frequencyText){ parts.push(pr.frequencyText); }
if(pr.durationText) parts.push(pr.durationText);
if(pr.onsetText) parts.push(pr.onsetText);
return parts.join(' · ');
}
function problemsToString(arr){ return (arr||[]).map(formatProblem).join('; '); }
function compactMod(pr){
if(pr.frequencyCount!=null) return pr.frequencyCount+(pr.frequencyLabel==='episodes'?'ep':'×');
if(pr.durationValue && pr.durationUnit){ const sh={hours:'h',days:'d',weeks:'w',minutes:'m',months:'mo',years:'y'}[pr.durationUnit]; if(sh) return pr.durationValue+sh; }
if(pr.durationText) return pr.durationText;
if(pr.frequencyText) return pr.frequencyText;
if(pr.onsetText) return pr.onsetText;
return'';
}
function compactProblems(p){ const a=p&&p.reasonProblems; if(!a||!a.length) return (p&&p.reason)||''; const f=a[0]; const mod=compactMod(f); let s=f.label+(mod?(' · '+mod):''); if(a.length>1) s+=' +'+(a.length-1); return s; }

 
let apProblems=[], _rvCtrl=null, _rpBackspaceArmed=false, _rpLastRaw='';
let apReviewIntakeId=null;
function focusReasonInput(){ const i=document.getElementById('apReason'); if(i) try{ i.focus(); }catch(e){} }
let _rpSel=-1;   /* PVX-N213: the selected token (while _rpBackspaceArmed) */
function renderProblemChips(){
const wrap=document.getElementById('apProblemsChips'); if(!wrap) return;
if(!_rpBackspaceArmed||_rpSel<0||_rpSel>=apProblems.length){ if(_rpBackspaceArmed&&apProblems.length) _rpSel=apProblems.length-1; else { _rpSel=-1; _rpBackspaceArmed=false; } }
wrap.setAttribute('role','list'); wrap.setAttribute('aria-label','Problems');
wrap.innerHTML = apProblems.map(function(pr,i){
const t=formatProblem(pr), armed=(_rpBackspaceArmed&&i===_rpSel)?' armed':'';
return'<span class="rvp-chip'+armed+'" role="listitem" data-i="'+i+'"><button type="button" class="rvp-chip-t" data-i="'+i+'" title="Edit" aria-label="Edit '+bcEsc(t)+'">'+bcEsc(t)+'</button>'
+'<button type="button" class="rvp-chip-x" data-i="'+i+'" aria-label="Remove '+bcEsc(t)+'" title="Remove">&times;</button></span>';
}).join('');
wrap.querySelectorAll('.rvp-chip-x').forEach(function(b){ b.onclick=function(){ rpRemove(+b.dataset.i); }; });
wrap.querySelectorAll('.rvp-chip-t').forEach(function(b){ b.onclick=function(){ rpEdit(+b.dataset.i); }; });
wrap.style.display = apProblems.length ?'flex':'none';
}
function rpSay(msg){ let l=document.getElementById('apTokLive'); if(!l){ l=document.createElement('div'); l.id='apTokLive'; l.className='pvx-vh'; l.setAttribute('role','status'); document.body.appendChild(l); }
l.textContent=''; setTimeout(function(){ l.textContent=msg; },40); }
function rpRemove(i){ const pr=apProblems[i]; if(!pr) return; const t=formatProblem(pr); apProblems.splice(i,1); _rpBackspaceArmed=false; renderProblemChips(); focusReasonInput(); rpSay('Removed '+t); }
function rpEdit(i){ const pr=apProblems[i]; if(!pr) return; const input=document.getElementById('apReason'); if(!input) return;
const t=formatProblem(pr); apProblems.splice(i,1); _rpBackspaceArmed=false; renderProblemChips();
input.value=pr.originalInput||t; _rpLastRaw=input.value; focusReasonInput(); try{ input.setSelectionRange(input.value.length,input.value.length); }catch(e){}
rpSay('Editing '+t); }
/* n333: Flow only */
function addProblem(item){
const input=document.getElementById('apReason'); if(!input) return;

const raw = item ? (_rpLastRaw || input.value.trim()) : input.value.trim();
let prob;
if(item){ const mods=parseModifiers(raw); apProblems.push(makeProblem(item.id,item.label,item.category,mods,raw||item.label)); }
else { if(!raw) return; splitComplaints(raw).forEach(function(seg){ apProblems.push(parseProblem(seg)); }); }
input.value=''; _rpLastRaw=''; _rpBackspaceArmed=false;
if(_rvCtrl) _rvCtrl.close();
renderProblemChips(); focusReasonInput();
}
/* n333: Flow only */

/* n333: Flow only */
/* n333: Flow only */


function commitPatient(fields){
fields=fxCleanPatient(Object.assign({},fields));   /* flow-round2-oct6: no control or invisible override characters */
const p = patient(fields);
PATIENTS.push(p);
if(p.status==='Hospitalized'){ try{ rdEnroll(p); }catch(e){} }   /* a direct admit is on Rounds from the start */
closeAddPatient();
renderAll();
const full=((fields.name||'')+(fields.last?' '+fields.last:'')).trim();
notify(bcEsc(full)+' added successfully',
'Priority P'+fields.prio+' · '+(fields.status==='Hospitalized'?'In Treatment':'Awaiting assignment'),
{icon:'discharge', color:'var(--s-admitted)'});
const pid=p.id;
const flash=()=>{ document.querySelectorAll('[data-pid="'+pid+'"]').forEach(el=>{
el.classList.remove('just-added'); void el.offsetWidth; el.classList.add('just-added');
setTimeout(()=>el.classList.remove('just-added'),750); }); };
RAF ? RAF(()=>RAF(flash)) : flash();
return p;
}
function createPatient(){
if(apReviewIntakeId) return completeIntakeReview();
apFormatFields();
const val=id=>{const el=document.getElementById(id); return el?el.value.trim():'';};
const name=val('apName');
if(!name){ toast('Enter a patient name'); const n=document.getElementById('apName'); if(n) n.focus(); return; }
const parts=name.split(/\s+/); const first=parts.shift(); const last=parts.join(' ');
if(apArrivalType==='hospitalized'&&window.pvxCanAdmit&&!pvxCanAdmit()){ pvxAdmitDenied(); return; }   /* n253: a direct admit is an admission */
let room, status;
if(apArrivalType==='hospitalized'){ room='Treatment'; status='Hospitalized'; }
else { room = apLocation ||'Lobby'; status='Waiting'; }
const arrivalLabel = apArrivalType==='transfer'?'ER transfer': (apArrivalType==='hospitalized'?'Direct admit':'Walk-in');
const at=new Date();

{ const rin=document.getElementById('apReason'); if(rin && rin.value.trim()){ splitComplaints(rin.value.trim()).forEach(function(seg){ apProblems.push(parseProblem(seg)); }); rin.value=''; } }
const reasonStr = apProblems.length ? problemsToString(apProblems) :'Reason not specified';
fxCommitChecked({
name:first, last:last, species:val('apSpecies')||'—', age:val('apAge')||'—',
birthday:'', ageEstimated:true, ageDisplay:(val('apAge')||''),
breed:val('apBreed')||'—', owner:val('apOwner')||'—', ownerPhone:val('apPhone'),
sex:val('apSex'), weight:val('apWeight'), weightKg:(parseWeightInput(val('apWeight')).kg||null),
reason: reasonStr,
reasonProblems: apProblems.slice(),
reasonId: apProblems.length ? (apProblems[0].id||null) : null,
reasonCategory: apProblems.length ? (apProblems[0].category||null) : null,
doctor:apDoctorId, liaison:null,
room:room, status:status, prio:apPrio, arrival:at, arrivalType:apArrivalType,
referringHospital: apArrivalType==='transfer'?val('apRefHosp'):'',
referringHospitalInfo: (apArrivalType==='transfer'&& apRefHospObj && apRefHospObj.name===val('apRefHosp')) ? apRefHospObj : null,
transferNotes: apArrivalType==='transfer'?val('apTransferNotes'):'',
timeline: apArrivalType==='hospitalized'
? [ {label:'Checked in', at:at, meta:arrivalLabel+' · triaged P'+apPrio}, {label:'Admitted to Treatment', at:at, meta:'Hospitalized'} ]
: [ {label:'Checked in', at:at, meta:arrivalLabel+' · triaged P'+apPrio} ]
});
}

 
function intakeTimeAgo(iso){ const s=Math.max(0,(Date.now()-new Date(iso).getTime())/1000);
if(s<60) return Math.round(s)+' sec ago'; const m=s/60; if(m<60) return Math.round(m)+' min ago';
const h=m/60; if(h<24) return Math.round(h)+' hr ago'; return Math.round(h/24)+' d ago'; }




const FLOW_TRANSLATE_ENDPOINT = (typeof window!=='undefined'&& window.PRAVIX_TRANSLATE_URL) ||'';
const LANG_EN_NAME = {en:'English',fr:'French',es:'Spanish',zh:'Chinese',pt:'Portuguese',ja:'Japanese',ru:'Russian',ko:'Korean',ar:'Arabic'};
function langEnglishName(code){ return LANG_EN_NAME[String(code||'').toLowerCase().slice(0,2)] || (code||'their language'); }



const SPECIES_EN = {canine:'Canine', feline:'Feline', other:'Other'};
function speciesEnglish(v){ if(v==null||v==='') return''; const k=String(v).toLowerCase().trim();
if(SPECIES_EN[k]) return SPECIES_EN[k];
const legacy={canino:'Canine',perro:'Canine',dog:'Canine','cão':'Canine',chien:'Canine',
felino:'Feline',gato:'Feline',cat:'Feline',chat:'Feline', otro:'Other',outro:'Other',autre:'Other',other:'Other'};
return legacy[k] || v; }


const SEX_CANON_LABEL = { male_neutered:'Male (Neutered)', female_spayed:'Female (Spayed)',
male_intact:'Male (Intact)', female_intact:'Female (Intact)', unknown:'Unknown', male:'Male', female:'Female'};
function normalizeSexValue(v){
if(v==null) return'';
let s=String(v).toLowerCase().trim(); if(!s) return'';
s=s.replace(/[—–\-]/g,' ').replace(/[()]/g,' ').replace(/\s+/g,' ').trim();
const map={
'mn':'male_neutered','fs':'female_spayed','mi':'male_intact','fi':'female_intact','unknown':'unknown','unk':'unknown','u':'unknown',
'male neutered':'male_neutered','neutered male':'male_neutered','castrated male':'male_neutered','male castrated':'male_neutered','male castrado':'male_neutered',
'female spayed':'female_spayed','spayed female':'female_spayed',
'male intact':'male_intact','intact male':'male_intact','male entire':'male_intact','entire male':'male_intact',
'female intact':'female_intact','intact female':'female_intact','female entire':'female_intact','entire female':'female_intact',
'male':'male','female':'female','m':'male','f':'female',
'macho castrado':'male_neutered','hembra esterilizada':'female_spayed','macho entero':'male_intact','hembra entera':'female_intact',
'macho':'male','hembra':'female','desconocido':'unknown'
};
if(map[s]) return map[s];
if(SEX_CANON_LABEL[s.replace(/ /g,'_')]) return s.replace(/ /g,'_');
return s;
}
 
function getSexDisplayLabel(v){ const c=normalizeSexValue(v); return SEX_CANON_LABEL[c] || (v==null?'':String(v)); }
function sexEnglish(v){ return getSexDisplayLabel(v); }



const TranslationService = (function(){
// Clinical intake narratives are confidential. A public machine translation
// endpoint MUST NOT receive a pet's symptoms, complaint or medical history.
// The only permitted integration is an explicitly configured HTTPS endpoint
// on the SAME Pravix origin, where approved server controls can enforce
// authentication, audit and data-processing restrictions.
function endpoint(){
  const configured=(typeof window!=='undefined'&&window.PRAVIX_TRANSLATE_URL) || FLOW_TRANSLATE_ENDPOINT || '';
  if(!configured) return '';
  try{
    const base=new URL(window.location.href);
    const target=new URL(configured,base);
    if(base.protocol!=='https:' || target.protocol!=='https:' || target.origin!==base.origin)
      return '';
    if(target.username || target.password || target.search || target.hash) return '';
    return target.href;
  }catch(_){return '';}
}
async function _fetchT(url, opts){
const ctrl=(typeof AbortController!=='undefined')?new AbortController():null;
const timer=ctrl?setTimeout(()=>ctrl.abort(),12000):null;
try{ return await fetch(url, Object.assign({}, opts, ctrl?{signal:ctrl.signal}:{}, {cache:'no-store',credentials:'same-origin'})); }
finally{ if(timer) clearTimeout(timer); }
}
async function _viaEndpoint(url, list, source){
const resp=await _fetchT(url,{ method:'POST', headers:{'Content-Type':'application/json'},
body:JSON.stringify({ texts:list, source:source||null, target:'en'}) });
if(!resp.ok){ const err=new Error('translation http '+resp.status);err.code='http_'+resp.status;throw err; }
const data=await resp.json();
const out=data.translations||data.data||[];
if(!Array.isArray(out) || out.length!==list.length){ const err=new Error('translation shape mismatch');err.code='bad_response';throw err; }
return { translations:out.map(x=>String(x==null?'':x)),
detectedSourceLanguage:data.detectedSourceLanguage||data.detected||source||null,
provider:data.provider||'private-translation',model:data.model||null };
}
async function translateBatch(texts, source){
const list=(texts||[]).map(t=>t==null?'':String(t));
if(!list.length) return {translations:[],detectedSourceLanguage:source||null,provider:'none',model:null};
const url=endpoint();
if(!url){
  // The existing intake UI displays the unchanged original and a warning.
  // It must NOT silently retry through public Google/MyMemory endpoints.
  const err=new Error('Approved private translation is not configured');
  err.code='translation_not_configured';throw err;
}
return _viaEndpoint(url,list,source);
}
async function translateToEnglish(text,source){
const r=await translateBatch([text],source);
return { translatedText:r.translations[0]||'',sourceLanguage:r.detectedSourceLanguage||source||null,provider:r.provider,model:r.model };
}
return {translateBatch,translateToEnglish,endpoint};
})();

const _t9nPromises = {};
function intakeSourceLang(r){ return String((r&&r.sourceLanguage)||'en').toLowerCase().slice(0,2)||'en'; }
function intakeNeedsT9n(r){ return r && intakeSourceLang(r)!=='en'&& !(r.t9n && r.t9n.status); }


function intakeEnglishReason(r){
if(r && r.t9n && (r.t9n.status==='translated'||r.t9n.status==='failed')){
const parts=[]; if(r.t9n.reason && r.t9n.reason.english) parts.push(r.t9n.reason.english);
(r.t9n.additional||[]).forEach(a=>{ if(a && a.english) parts.push(a.english); });
if(parts.length) return parts.join('. ');
}
return [ (r&&r.reason)||''].concat((r&&r.additionalProblems)||[]).filter(Boolean).join('. ');
}
/* n333: Flow only */


function ensureIntakeTranslated(id){
const cur=FlowIntakeStore.getIntake(id);
if(!cur) return Promise.resolve(null);
if(cur.t9n && cur.t9n.status) return Promise.resolve(cur);
if(_t9nPromises[id]) return _t9nPromises[id];
const src=intakeSourceLang(cur);
const stamp=new Date().toISOString();
if(src==='en'){
FlowIntakeStore.updateIntake(id,{ t9n:{ status:'not_needed', sourceLanguage:'en', at:stamp } });
return Promise.resolve(FlowIntakeStore.getIntake(id));
}
const texts=[ cur.reason||''].concat(cur.additionalProblems||[]);
const p=(async()=>{
try{
const res=await TranslationService.translateBatch(texts, src);
const eng=res.translations||[];
FlowIntakeStore.updateIntake(id,{ t9n:{
status:'translated', sourceLanguage:res.detectedSourceLanguage||src,
provider:res.provider||'public', model:res.model||null, at:stamp,
reason:{ original:cur.reason||'', english:eng[0]||''},
additional:(cur.additionalProblems||[]).map((o,i)=>({ original:o, english:eng[i+1]||''}))
}});
}catch(e){
const code=(e&&e.code)||'error';
FlowIntakeStore.updateIntake(id,{ t9n:{
status:'failed', reasonCode:code, sourceLanguage:src, at:stamp,
reason:{ original:cur.reason||'', english:cur.reason||''},
additional:(cur.additionalProblems||[]).map(o=>({ original:o, english:o }))
}});
}
return FlowIntakeStore.getIntake(id);
})();
_t9nPromises[id]=p;
if(p.finally) p.finally(()=>{ delete _t9nPromises[id]; }); else p.then(()=>{ delete _t9nPromises[id]; },()=>{ delete _t9nPromises[id]; });
return p;
}


function translatePendingIntakes(){
try{ FlowIntakeStore.getPendingIntakes().forEach(r=>{ if(intakeNeedsT9n(r) && !_t9nPromises[r.id]) ensureIntakeTranslated(r.id); }); }catch(e){}
}


function t9nEnglishText(t){ if(!t) return''; const parts=[]; if(t.reason&&t.reason.english) parts.push(t.reason.english); (t.additional||[]).forEach(a=>{ if(a&&a.english) parts.push(a.english); }); return parts.join('. '); }
function t9nOriginalText(t){ if(!t) return''; const parts=[]; if(t.reason&&t.reason.original) parts.push(t.reason.original); (t.additional||[]).forEach(a=>{ if(a&&a.original) parts.push(a.original); }); return parts.join('. '); }
function patientIntakeT9n(p){ return (p && (p.reasonTranslation || (p.clientIntake && p.clientIntake.t9n))) || null; }
function ownerHistoryCellHtml(p){
const t=patientIntakeT9n(p); if(!t || !t.status) return'';
if(t.status!=='translated'&& t.status!=='failed') return'';
const eng=t9nEnglishText(t), orig=t9nOriginalText(t); if(!orig) return'';
const note = t.status==='translated'
?'Translated from '+langEnglishName(t.sourceLanguage)+' · <button type="button" class="t9n-link" id="dOwnerHistToggle">View original</button>'
:'Translation unavailable — showing original text';
const body = t.status==='translated'? (eng||orig) : orig;
return'<div class="d-cell" style="grid-column:1/3"><div class="k">Owner History</div>'
+'<div class="v" style="font-size:0.8125rem;font-weight:600;line-height:1.5;white-space:pre-line">'+bcEsc(body)+'</div>'
+'<div class="t9n-note" id="dOwnerHistNote">'+note+'</div>'
+'<div class="v t9n-orig" id="dOwnerHistOrig" style="display:none;margin-top:4px;white-space:pre-line">'+bcEsc(orig)+'</div></div>';
}
function wireOwnerHistoryToggle(p){
const tog=document.getElementById('dOwnerHistToggle'), orig=document.getElementById('dOwnerHistOrig');
if(tog && orig){ tog.onclick=()=>{ const show=orig.style.display==='none'; orig.style.display=show?'':'none'; tog.textContent=show?'Hide original':'View original'; }; }
}



function normalizeResusPref(v){
if(v==null) return''; const s=String(v).trim().toUpperCase().replace(/[_\-]/g,' ').replace(/\s+/g,' ');
if(s==='CPR'||s==='FULL'||s==='FULL CODE'||s==='FULLCODE'||s==='RESUSCITATE'||s==='YES') return'CPR';
if(s==='DNR'||s==='DNAR'||s==='NO CPR'||s==='DO NOT RESUSCITATE'||s==='NO') return'DNR';
return'';
}
function intakeResus(r){
const o=(r && r.resuscitation && typeof r.resuscitation==='object') ? r.resuscitation : null;
const legacyStr=(r && typeof r.resuscitation==='string') ? r.resuscitation :'';
const pref = normalizeResusPref(o&&o.preference) || normalizeResusPref(r&&r.cpr) ||
normalizeResusPref(r&&r.resuscitationPreference) || normalizeResusPref(r&&r.resuscitationStatus) ||
normalizeResusPref(r&&r.codeStatus) || normalizeResusPref(legacyStr) ||
normalizeResusPref(r&&r.consent && r.consent.cpr);
const at = (o&&o.selectedAt) || (r&&r.resuscitationSelectedAt) || (r&&r.submittedAt) || null;
const source = (o&&o.source) ||'client_checkin';
const authorized = o ? (o.authorizedByClient!==false) : true;
return { pref:pref||'', at:at||null, source:source, authorized:authorized };
}
let apReviewResus='';
/* n333: Flow only */
function intakeChip(r){
if(r.urgentReview && r.urgentReview.flagged) return {cls:'attn', label:'Needs Attention'};
if(r.toxinWorkflow) return {cls:'toxin', label:'Toxin Exposure'};
return {cls:'new', label:(r.status==='reviewing'?'Reviewing':'New')};
}
function intakeReasonSummary(r){
if(r.structuredProblems && r.structuredProblems.length) return r.structuredProblems.map(p=>p.label||p.name).filter(Boolean).join(', ');
return r.reason||'';
}
function renderClientQueue(){
const host=document.getElementById('cqList'); if(!host) return;
const q=FlowIntakeStore.getPendingIntakes();
q.forEach(r=>{ if(intakeNeedsT9n(r) && !_t9nPromises[r.id]) ensureIntakeTranslated(r.id); });
setNotificationCount('cqCount', q.length);
if(!q.length){ host.innerHTML='<div class="cq-empty">No client check-ins waiting.<br>Submissions from the client iPad appear here for review.</div>'; return; }
host.innerHTML=q.map(r=>{
const chip=intakeChip(r); const flag=(r.urgentReview&&r.urgentReview.flagged)||!!r.toxinWorkflow;
const pt=r.patient||{}, cl=r.client||{};
const sp=[pt.species,pt.breed].filter(Boolean).join(' · ');
const owner=[cl.first,cl.last].filter(Boolean).join(' ');
const reason=(r.t9n && r.t9n.status==='translated') ? intakeEnglishReason(r) : intakeReasonSummary(r);
return'<div class="cq-card'+(flag?' flag':'')+'" data-cq="'+bcEsc(r.id)+'">'
+'<div class="cq-main"><div class="cq-name">'+bcEsc(pt.name||'Unnamed')+'</div>'
+(sp?'<div class="cq-sub">'+bcEsc(sp)+'</div>':'')
+(owner?'<div class="cq-owner">'+bcEsc(owner)+'</div>':'')
+(reason?'<div class="cq-reason">'+bcEsc(reason)+'</div>':'')
+'<div class="cq-time">Submitted '+bcEsc(intakeTimeAgo(r.submittedAt))+'</div></div>'
+'<div class="cq-right"><span class="cq-chip '+chip.cls+'">'+chip.label+'</span>'
+'<button class="cq-review" data-cqr="'+bcEsc(r.id)+'">Review</button></div></div>';
}).join('');
host.querySelectorAll('[data-cqr]').forEach(b=>b.onclick=e=>{ e.stopPropagation(); openIntakeReview(b.getAttribute('data-cqr')); });
host.querySelectorAll('.cq-card').forEach(c=>c.onclick=()=>openIntakeReview(c.getAttribute('data-cq')));
}




function calculateAgeFromDOB(dob){
const empty={years:0,months:0,totalDays:null,display:''};
if(!dob) return empty;
let y,mo,d; const m=String(dob).match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
if(m){ y=+m[1]; mo=+m[2]; d=+m[3]; }
else { const dt=new Date(dob); if(isNaN(dt)) return empty; y=dt.getFullYear(); mo=dt.getMonth()+1; d=dt.getDate(); }
if(!y||!mo||!d) return empty;
const ref=(typeof now!=='undefined'&& now instanceof Date)?now:new Date();
const cy=ref.getFullYear(), cm=ref.getMonth()+1, cd=ref.getDate();
const birth=new Date(y,mo-1,d), today=new Date(cy,cm-1,cd);
if(birth.getTime()>today.getTime()) return empty;
const totalDays=Math.round((today.getTime()-birth.getTime())/86400000);
let years=cy-y, months=cm-mo;
if(cd<d) months-=1;
if(months<0){ years-=1; months+=12; }
if(years<0) return empty;
let display;
if(years>0 || months>0){
const yl=years+' Year'+(years===1?'':'s'), ml=months+' Month'+(months===1?'':'s');
display=(years>0&&months>0)?(yl+' '+ml):(years>0?yl:ml);
} else if(totalDays>=7){
const wk=Math.floor(totalDays/7); display=wk+' Week'+(wk===1?'':'s');
} else {
display=totalDays+' Day'+(totalDays===1?'':'s');
}
return {years:years,months:months,totalDays:totalDays,display:display};
}
/* n333: Flow only */
 
function normalizeAgeString(s){
if(s==null) return'';
s=String(s).trim(); if(!s) return'';
if(/^\d{4}-\d{1,2}-\d{1,2}/.test(s)){ const a=calculateAgeFromDOB(s); if(a.display) return a.display; }
return s.replace(/\s*[,·•]\s*/g,' ').replace(/\s+/g,' ').trim();
}
 
function formatPatientAge(p){
if(!p) return'';
if(p.birthday && !p.ageEstimated){ const a=calculateAgeFromDOB(p.birthday); if(a.display) return a.display; }
return normalizeAgeString(p.ageDisplay || p.age ||'');
}
function patientAgeDisplay(p){ return formatPatientAge(p); }
/* n333: Flow only */
/* n333: Flow only */
function completeIntakeReview(){
apFormatFields();
const val=id=>{const el=document.getElementById(id); return el?el.value.trim():'';};
const name=val('apName');
if(!name){ toast('Enter a patient name'); return; }
if(!val('apSpecies')){ toast('Select a species'); return; }
if(!val('apBreed')){ toast('Enter a breed'); return; }
if(!val('apAge')){ toast('Enter a DOB or approximate age'); return; }
if(!val('apSex')){ toast('Enter sex'); return; }
if(!val('apOwner')){ toast('Enter the owner name'); return; }
if(val('apPhone').replace(/\D/g,'').length<10){ toast('Enter a full phone number'); return; }
{ const rin=document.getElementById('apReason'); if(rin && rin.value.trim()){ splitComplaints(rin.value.trim()).forEach(seg=>apProblems.push(parseProblem(seg))); rin.value=''; } }
if(!apProblems.length){ toast('Enter a reason for visit'); return; }
if(apPrio==null){ toast('Select a medical priority (P1 / P2 / P3)'); return; }
const id=apReviewIntakeId;
const r=FlowIntakeStore.getIntake(id)||{};
const parts=name.split(/\s+/); const first=parts.shift(); const last=parts.join(' ');
const at=new Date();
const room=apLocation||'Lobby';
const rp=r.patient||{};
const exactDOB=(rp.birthday && !rp.birthdayEstimated)?rp.birthday:'';
const fields={
name:first, last:last, species:val('apSpecies')||'—', age:val('apAge')||'—', breed:val('apBreed')||'—',
birthday: exactDOB, ageEstimated: !exactDOB, ageDisplay: val('apAge')||'',
owner:val('apOwner')||'—', ownerPhone:val('apPhone'), sex:val('apSex'),
weight:val('apWeight'), weightKg:(parseWeightInput(val('apWeight')).kg||null),
reason: problemsToString(apProblems), reasonProblems: apProblems.slice(),
reasonId: apProblems[0]?(apProblems[0].id||null):null, reasonCategory: apProblems[0]?(apProblems[0].category||null):null,
doctor:apDoctorId, liaison:null, room:room, status:'Waiting', prio:apPrio, arrival:at, arrivalType:'walkin',



clientIntake: r, source:'client-checkin',


reasonTranslation: r.t9n || null, sourceLanguage: intakeSourceLang(r),
timeline:[
{label:'Client self check-in completed', at:new Date(r.submittedAt||at), meta:'Client Check-In'+(r.id?(' · '+r.id):'')},
{label:'CSR review completed', at:at, meta:'Reception confirmed the intake'},
{label:'Priority assigned: P'+apPrio, at:at, meta:'Triaged P'+apPrio+(PRIO[apPrio]?(' · '+PRIO[apPrio].l):'')},
{label:'Checked in', at:at, meta:'Walk-in · triaged P'+apPrio}
]
};


const cr=intakeResus(r);
const finalPref=normalizeResusPref(apReviewResus) || cr.pref;
if(finalPref){
const changed = !!cr.pref && finalPref!==cr.pref;
fields.resusPref=finalPref;
fields.resusStatus='client_selected';
fields.resusSource = changed ?'csr_modified': (cr.source||'client_checkin');
fields.resusRecordedAt = (!changed && cr.at) ? new Date(cr.at) : at;
const hist=[];
if(cr.pref) hist.push({ pref:cr.pref, source:cr.source||'client_checkin', at:_toISO(cr.at||r.submittedAt||at) });
if(changed) hist.push({ pref:finalPref, source:'csr_modified', at:_toISO(at), by:null });
fields.resusHistory=hist;
fields.timeline.push({ label:'Resuscitation preference: '+finalPref,
at:(fields.resusRecordedAt||at),
meta: changed ? ('Client selected '+cr.pref+' · CSR changed to '+finalPref+' during review')
:'Owner selected during client check-in'});
}
const fin=()=>{ apReviewIntakeId=null; apReviewResus=''; commitPatient(fields); FlowIntakeStore.completeIntake(id); };
if(fxDupAsk(fields,fin)) return;   /* already checked in? */
fin();
}



const CT_VET_HOSPITALS = [{"name":"Bethel Veterinary Hospital","town":"Bethel","county":"Fairfield","address":"25A Turkey Plain Rd, Bethel CT 06801","phone":"(203) 794-0247","type":"General practice"},{"name":"Bethel Village Square Animal Hospital","town":"Bethel","county":"Fairfield","address":"10 Elizabeth St Ste A, Bethel CT 06801","phone":"(203) 730-9800","type":"General practice"},{"name":"Danbury Animal Hospital (and Versatile Vets)","town":"Bethel","county":"Fairfield","address":"19 Stony Hill Rd, Bethel CT 06801","phone":"(203) 748-6430","type":"General practice"},{"name":"Veterinary Behavior Consultants","town":"Bethel","county":"Fairfield","address":"14 Ridgedale Rd, Bethel CT 06801","phone":"(845) 473-7406","type":"Specialty/referral"},{"name":"Ash Creek Animal Hospital & Spa","town":"Bridgeport","county":"Fairfield","address":"3290 Fairfield Ave, Bridgeport CT 06605","phone":"(203) 333-2195","type":"General practice"},{"name":"Black Rock Animal Hospital","town":"Bridgeport","county":"Fairfield","address":"2877 Fairfield Ave, Bridgeport CT 06605","phone":"(203) 366-5696","type":"General practice"},{"name":"Bridgeport Veterinary Hospital","town":"Bridgeport","county":"Fairfield","address":"2715 Main St, Bridgeport CT 06606","phone":"(203) 334-5548","type":"General practice"},{"name":"Brookside Veterinary Hospital","town":"Bridgeport","county":"Fairfield","address":"4540 Main St, Bridgeport CT 06606","phone":"(203) 374-6149","type":"General practice"},{"name":"Brookfield Animal Hospital","town":"Brookfield","county":"Fairfield","address":"329 Federal Rd, Brookfield CT 06804","phone":"(203) 775-3679","type":"General practice"},{"name":"Dunbarton Equine","town":"Brookfield","county":"Fairfield","address":"336 Federal Rd, Brookfield CT 06804","phone":"(203) 775-5561","type":"Equine/large animal"},{"name":"The Complete Cat Veterinary Clinic","town":"Brookfield","county":"Fairfield","address":"32 Old New Milford Rd, Brookfield CT 06804","phone":"(203) 775-5157","type":"General practice"},{"name":"Cat Clinic of Danbury (Feline Health Center)","town":"Danbury","county":"Fairfield","address":"30 Germantown Rd, Danbury CT 06810","phone":"(203) 748-2287","type":"General practice"},{"name":"Cutting Edge Veterinary Surgery, PC","town":"Danbury","county":"Fairfield","address":"260 Great Plain Rd, Danbury CT 06811","phone":"","type":"Specialty/referral"},{"name":"Mill Plain Veterinary Clinic","town":"Danbury","county":"Fairfield","address":"66 Mill Plain Rd, Danbury CT 06811","phone":"(203) 790-8387","type":"General practice"},{"name":"Noah's Ark Animal Hospital","town":"Danbury","county":"Fairfield","address":"44 Mill Plain Rd, Danbury CT 06811","phone":"(203) 743-9999","type":"General practice"},{"name":"Plumtrees Animal Hospital","town":"Danbury","county":"Fairfield","address":"65 Newtown Rd, Danbury CT 06810","phone":"(203) 748-8878","type":"General practice"},{"name":"VCA Northside Animal Hospital","town":"Danbury","county":"Fairfield","address":"21 Padanaram Rd, Danbury CT 06811","phone":"(203) 743-4521","type":"General practice"},{"name":"VIP Petcare Community Clinic","town":"Danbury","county":"Fairfield","address":"67 Newtown Rd, Danbury CT 06810","phone":"","type":"General practice"},{"name":"Park Animal Hospital","town":"Darien","county":"Fairfield","address":"168 Noroton Ave, Darien CT 06820","phone":"(203) 655-7795","type":"General practice"},{"name":"VCA Darien Animal Hospital","town":"Darien","county":"Fairfield","address":"1302 Post Rd, Darien CT 06820","phone":"(203) 655-1449","type":"General practice"},{"name":"Easton Veterinary Clinic","town":"Easton","county":"Fairfield","address":"796 Sport Hill Rd, Easton CT 06612","phone":"(203) 268-3304","type":"General practice"},{"name":"Aristokatz Veterinary Clinic for Cats","town":"Fairfield","county":"Fairfield","address":"636 Kings Highway East, Fairfield CT 06825","phone":"(203) 690-1099","type":"General practice"},{"name":"Bond Vet - Fairfield","town":"Fairfield","county":"Fairfield","address":"","phone":"","type":"General practice"},{"name":"Community Veterinary Clinic","town":"Fairfield","county":"Fairfield","address":"136 Fairfield Woods Rd, Fairfield CT 06825","phone":"(203) 372-2436","type":"General practice"},{"name":"Engelberg Kristy Animal Hospital","town":"Fairfield","county":"Fairfield","address":"181 Kings Highway East, Fairfield CT 06825","phone":"(203) 367-4475","type":"General practice"},{"name":"Fairfield Veterinary Hospital","town":"Fairfield","county":"Fairfield","address":"55 Ruane St, Fairfield CT 06824","phone":"(203) 256-1955","type":"General practice"},{"name":"Greenfield Animal Hospital","town":"Fairfield","county":"Fairfield","address":"212 Hillside Rd, Fairfield CT 06824","phone":"(203) 254-0700","type":"General practice"},{"name":"Highway Animal Hospital","town":"Fairfield","county":"Fairfield","address":"555 Kings Highway East, Fairfield CT 06825","phone":"(203) 366-6733","type":"General practice"},{"name":"Marcie Fallek DVM (holistic housecall practice)","town":"Fairfield","county":"Fairfield","address":"248 Alden St, Fairfield CT 06824","phone":"(203) 254-8642","type":"General practice"},{"name":"Southport Veterinary Center","town":"Fairfield","county":"Fairfield","address":"2131 Post Rd, Fairfield CT 06824","phone":"(203) 259-5295","type":"General practice"},{"name":"Blue Cross Animal Hospital","town":"Greenwich","county":"Fairfield","address":"530 E Putnam Ave, Greenwich CT 06830","phone":"","type":"General practice"},{"name":"David E. Vitka DVM","town":"Greenwich","county":"Fairfield","address":"352 W Putnam Ave, Greenwich CT 06830","phone":"(203) 661-6493","type":"General practice"},{"name":"Greenwich Animal Hospital","town":"Greenwich","county":"Fairfield","address":"430 W Putnam Ave, Greenwich CT 06830","phone":"(203) 869-0534","type":"General practice"},{"name":"Greenwich Veterinary Center","town":"Greenwich","county":"Fairfield","address":"264 W Putnam Ave, Greenwich CT 06830","phone":"(475) 325-5327","type":"General practice"},{"name":"Hospital for Veterinary Surgery","town":"Greenwich","county":"Fairfield","address":"","phone":"","type":"Specialty/referral"},{"name":"Veterinary Emergency Group (VEG) Greenwich","town":"Greenwich (Cos Cob)","county":"Fairfield","address":"409 E Putnam Ave, Cos Cob CT 06807","phone":"(203) 909-6560","type":"Emergency/24-hr"},{"name":"Monroe Animal Hospital","town":"Monroe","county":"Fairfield","address":"270 Main St, Monroe CT 06468","phone":"(203) 261-0544","type":"General practice"},{"name":"Monroe Town & Country Veterinary Hospital","town":"Monroe","county":"Fairfield","address":"607 Main St, Monroe CT 06468","phone":"(203) 268-8681","type":"General practice"},{"name":"Grove Street Veterinary Clinic","town":"New Canaan","county":"Fairfield","address":"73 Grove St, New Canaan CT 06840","phone":"(203) 972-7387","type":"General practice"},{"name":"New Canaan Veterinary Hospital","town":"New Canaan","county":"Fairfield","address":"7 Vitti St, New Canaan CT 06840","phone":"(203) 966-1627","type":"General practice"},{"name":"Fieldstone Veterinary Care","town":"New Fairfield","county":"Fairfield","address":"4 Cotton Tail Rd, New Fairfield CT 06812","phone":"(475) 282-2875","type":"General practice"},{"name":"New Fairfield Animal Hospital","town":"New Fairfield","county":"Fairfield","address":"28 Route 39, New Fairfield CT 06812","phone":"(203) 312-9000","type":"General practice"},{"name":"Brookfield Animal Hospital - Newtown","town":"Newtown","county":"Fairfield","address":"52 Church Hill Rd, Newtown CT 06470","phone":"(203) 270-8387","type":"General practice"},{"name":"Connecticut Equine Practice","town":"Newtown","county":"Fairfield","address":"53 Mt Nebo Rd, Newtown CT 06470","phone":"(203) 426-5040","type":"Equine/large animal"},{"name":"Fairfield Equine Associates","town":"Newtown","county":"Fairfield","address":"32 Barnabas Rd, Newtown CT 06470","phone":"(203) 270-3600","type":"Equine/large animal"},{"name":"Mt. Pleasant Hospital for Animals","town":"Newtown","county":"Fairfield","address":"119 Mt Pleasant Rd, Newtown CT 06470","phone":"(203) 426-8585","type":"General practice"},{"name":"Newtown Animal Clinic","town":"Newtown","county":"Fairfield","address":"98 S Main St, Newtown CT 06470","phone":"(203) 426-2777","type":"General practice"},{"name":"Newtown Veterinary Specialists","town":"Newtown","county":"Fairfield","address":"52 Church Hill Rd, Newtown CT 06470","phone":"(203) 270-8387","type":"Emergency/24-hr"},{"name":"Berkshire Veterinary Hospital","town":"Newtown (Sandy Hook)","county":"Fairfield","address":"1 Toddy Hill Rd, Sandy Hook CT 06482","phone":"(203) 426-4222","type":"General practice"},{"name":"Animal Wellness Veterinary Center","town":"Norwalk","county":"Fairfield","address":"570 Main Ave, Norwalk CT 06851","phone":"(203) 295-8080","type":"General practice"},{"name":"Banfield Pet Hospital - Norwalk","town":"Norwalk","county":"Fairfield","address":"500 Connecticut Ave, Norwalk CT 06851","phone":"(475) 489-9565","type":"General practice"},{"name":"Broad River Animal Hospital","town":"Norwalk","county":"Fairfield","address":"89 New Canaan Ave, Norwalk CT 06850","phone":"(203) 846-3495","type":"General practice"},{"name":"Eye Care for Animals - Norwalk","town":"Norwalk","county":"Fairfield","address":"178 Connecticut Ave, Norwalk CT 06854","phone":"(203) 855-1533","type":"Specialty/referral"},{"name":"MedVet Norwalk","town":"Norwalk","county":"Fairfield","address":"129 Glover Ave Ste 1A, Norwalk CT 06850","phone":"(203) 838-6626","type":"Emergency/24-hr"},{"name":"Norwalk Animal Hospital","town":"Norwalk","county":"Fairfield","address":"330 Main Ave, Norwalk CT 06851","phone":"(203) 847-7757","type":"General practice"},{"name":"Norwalk Veterinary Hospital","town":"Norwalk","county":"Fairfield","address":"726 Connecticut Ave, Norwalk CT 06854","phone":"(203) 838-8421","type":"General practice"},{"name":"Pet Animal Welfare Society (PAWS) Clinic","town":"Norwalk","county":"Fairfield","address":"504 Main St, Norwalk CT 06854","phone":"(203) 750-9572","type":"General practice"},{"name":"PetSmart Veterinary Services - Norwalk","town":"Norwalk","county":"Fairfield","address":"525 Connecticut Ave, Norwalk CT 06854","phone":"(475) 284-5025","type":"General practice"},{"name":"Strawberry Hill Animal Hospital","town":"Norwalk","county":"Fairfield","address":"350 Westport Ave, Norwalk CT 06851","phone":"(203) 847-5875","type":"General practice"},{"name":"United Veterinary Center","town":"Norwalk","county":"Fairfield","address":"48 Westport Ave, Norwalk CT 06851","phone":"","type":"General practice"},{"name":"VCA Veterinary Referral and Emergency Center","town":"Norwalk","county":"Fairfield","address":"123 W Cedar St, Norwalk CT 06854","phone":"(203) 854-9960","type":"Emergency/24-hr"},{"name":"Value Pet Vet","town":"Norwalk","county":"Fairfield","address":"17 Park St, Norwalk CT 06851","phone":"(203) 939-9590","type":"General practice"},{"name":"Georgetown Veterinary Hospital","town":"Redding","county":"Fairfield","address":"53 Redding Rd, Redding CT 06896","phone":"(203) 544-9098","type":"General practice"},{"name":"Redding Ridge Veterinary","town":"Redding","county":"Fairfield","address":"3 Meeker Hill Rd, Redding CT 06896","phone":"(203) 938-8018","type":"General practice"},{"name":"Mathews Veterinary Clinic","town":"Ridgefield","county":"Fairfield","address":"28 Lost Mine Pl, Ridgefield CT 06877","phone":"(203) 617-8664","type":"General practice"},{"name":"Pawpaw Tree Veterinary Clinic of Ridgefield","town":"Ridgefield","county":"Fairfield","address":"723 Branchville Rd, Ridgefield CT 06877","phone":"(475) 215-9005","type":"General practice"},{"name":"Quarry Ridge Animal Hospital","town":"Ridgefield","county":"Fairfield","address":"30 Old Quarry Rd, Ridgefield CT 06877","phone":"(203) 438-8878","type":"General practice"},{"name":"Redding Veterinary Hospital","town":"Ridgefield","county":"Fairfield","address":"235 Ethan Allen Hwy, Ridgefield CT 06877","phone":"(203) 438-3761","type":"General practice"},{"name":"Ridgefield Animal Hospital","town":"Ridgefield","county":"Fairfield","address":"614 Main St, Ridgefield CT 06877","phone":"(203) 431-4444","type":"General practice"},{"name":"Ridgefield Veterinary Center","town":"Ridgefield","county":"Fairfield","address":"722 Danbury Rd, Ridgefield CT 06877","phone":"(203) 438-2658","type":"General practice"},{"name":"Countryside Veterinary Hospital","town":"Shelton","county":"Fairfield","address":"374 Leavenworth Rd, Shelton CT 06484","phone":"(203) 929-0500","type":"General practice"},{"name":"Shelton Veterinary Center","town":"Shelton","county":"Fairfield","address":"560 Huntington St, Shelton CT 06484","phone":"(203) 929-7297","type":"General practice"},{"name":"VCA Shoreline Veterinary Referral and Emergency Center","town":"Shelton","county":"Fairfield","address":"895 Bridgeport Ave, Shelton CT 06484","phone":"(203) 929-8600","type":"Emergency/24-hr"},{"name":"Creature Comforts Mobile Veterinary Clinic","town":"Sherman","county":"Fairfield","address":"90 Route 39 S, Sherman CT 06784","phone":"","type":"General practice"},{"name":"Banfield Pet Hospital - Stamford","town":"Stamford","county":"Fairfield","address":"2000 W Main St, Stamford CT 06902","phone":"(203) 348-7787","type":"General practice"},{"name":"Bulls Head Pet Hospital","town":"Stamford","county":"Fairfield","address":"28 Long Ridge Rd, Stamford CT 06905","phone":"(203) 324-5711","type":"General practice"},{"name":"CoreVet Animal Hospital","town":"Stamford","county":"Fairfield","address":"670 Pacific St, Stamford CT 06902","phone":"(203) 807-5776","type":"General practice"},{"name":"Cornell University Veterinary Specialists","town":"Stamford","county":"Fairfield","address":"880 Canal St, Stamford CT 06902","phone":"(203) 595-2777","type":"Emergency/24-hr"},{"name":"High Ridge Animal Hospital","town":"Stamford","county":"Fairfield","address":"868 High Ridge Rd, Stamford CT 06905","phone":"(203) 322-0507","type":"General practice"},{"name":"Just Cats Veterinary Hospital","town":"Stamford","county":"Fairfield","address":"1029 E Main St, Stamford CT 06902","phone":"(203) 327-7220","type":"General practice"},{"name":"PetSmart Veterinary Services - Stamford","town":"Stamford","county":"Fairfield","address":"288 West Ave, Stamford CT 06902","phone":"(475) 291-3023","type":"General practice"},{"name":"Rippowam Animal Hospital","town":"Stamford","county":"Fairfield","address":"888 High Ridge Rd, Stamford CT 06905","phone":"(203) 329-8811","type":"General practice"},{"name":"Spot On Veterinary Hospital & Hotel","town":"Stamford","county":"Fairfield","address":"184 Selleck St, Stamford CT 06902","phone":"(203) 973-7768","type":"General practice"},{"name":"Stamford Veterinary Center","town":"Stamford","county":"Fairfield","address":"633 Hope St, Stamford CT 06907","phone":"(203) 293-2477","type":"General practice"},{"name":"Stamford-Springdale Animal Hospital","town":"Stamford","county":"Fairfield","address":"995 Hope St #1, Stamford CT 06907","phone":"(203) 323-9623","type":"General practice"},{"name":"VCA Davis Animal Hospital","town":"Stamford","county":"Fairfield","address":"2053 W Main St, Stamford CT 06902","phone":"(203) 327-0300","type":"General practice"},{"name":"Barnum Animal Hospital","town":"Stratford","county":"Fairfield","address":"755 Barnum Avenue Cutoff, Stratford CT 06614","phone":"(203) 378-0687","type":"General practice"},{"name":"Nutmeg Spay/Neuter Clinic","town":"Stratford","county":"Fairfield","address":"626 Surf Ave, Stratford CT 06615","phone":"(203) 690-1550","type":"General practice"},{"name":"Oronoque Veterinary Services","town":"Stratford","county":"Fairfield","address":"88 Ryders Lane, Stratford CT 06614","phone":"(203) 378-5229","type":"General practice"},{"name":"Pieper Veterinary - Stratford","town":"Stratford","county":"Fairfield","address":"95 Armory Rd, Stratford CT 06614","phone":"(475) 271-2287","type":"Mixed (GP + emergency)"},{"name":"Shakespeare Veterinary Hospital","town":"Stratford","county":"Fairfield","address":"47 Nichols Ave, Stratford CT 06614","phone":"(203) 378-8276","type":"General practice"},{"name":"Stratford Animal Hospital","town":"Stratford","county":"Fairfield","address":"480 Knowlton St, Stratford CT 06615","phone":"(203) 377-0235","type":"General practice"},{"name":"The Pet Hospital of Stratford","town":"Stratford","county":"Fairfield","address":"1185 Linden Ave, Stratford CT 06615","phone":"(203) 381-9488","type":"General practice"},{"name":"Home Veterinary Services","town":"Trumbull","county":"Fairfield","address":"37 Church Hill Rd, Trumbull CT 06611","phone":"(203) 261-7387","type":"General practice"},{"name":"Reid Veterinary Center","town":"Trumbull","county":"Fairfield","address":"165 Monroe Tpke, Trumbull CT 06611","phone":"(203) 261-9223","type":"General practice"},{"name":"Trumbull Animal Hospital","town":"Trumbull","county":"Fairfield","address":"6537 Main St, Trumbull CT 06611","phone":"(203) 268-6231","type":"General practice"},{"name":"Animal Doctor of Weston","town":"Weston","county":"Fairfield","address":"202 Weston Rd, Weston CT 06883","phone":"(203) 221-1440","type":"General practice"},{"name":"HomeVet","town":"Weston","county":"Fairfield","address":"49 White Birch Rd, Weston CT 06883","phone":"(203) 222-7979","type":"General practice"},{"name":"Bond Vet - Westport","town":"Westport","county":"Fairfield","address":"1 Main St, Westport CT 06880","phone":"(203) 309-1113","type":"General practice"},{"name":"Healing Center for Animals","town":"Westport","county":"Fairfield","address":"606 Post Rd E, Westport CT 06880","phone":"(203) 227-4943","type":"General practice"},{"name":"Schulhof Animal Hospital","town":"Westport","county":"Fairfield","address":"199 Post Rd W, Westport CT 06880","phone":"(203) 226-1231","type":"General practice"},{"name":"Spot On Veterinary Hospital - Westport","town":"Westport","county":"Fairfield","address":"950 Post Rd E, Westport CT 06880","phone":"","type":"General practice"},{"name":"Westport Animal Hospital","town":"Westport","county":"Fairfield","address":"814 Post Rd E, Westport CT 06880","phone":"(203) 227-4117","type":"General practice"},{"name":"Westport Veterinary Associates","town":"Westport","county":"Fairfield","address":"1677 Post Rd E, Westport CT 06880","phone":"(203) 259-3647","type":"General practice"},{"name":"Winslow Park Animal Hospital","town":"Westport","county":"Fairfield","address":"319 Post Rd E, Westport CT 06880","phone":"(203) 226-5555","type":"General practice"},{"name":"Animal Eye Clinic","town":"Wilton","county":"Fairfield","address":"783 Danbury Rd Ste A, Wilton CT 06897","phone":"(203) 587-1225","type":"Specialty/referral"},{"name":"Cannondale Animal Clinic","town":"Wilton","county":"Fairfield","address":"481 Danbury Rd, Wilton CT 06897","phone":"(203) 834-8855","type":"General practice"},{"name":"South Wilton Veterinary Group","town":"Wilton","county":"Fairfield","address":"51 Danbury Rd, Wilton CT 06897","phone":"(203) 762-2002","type":"Mixed (GP + emergency)"},{"name":"Wilton Hospital for Animals","town":"Wilton","county":"Fairfield","address":"215 Danbury Rd, Wilton CT 06897","phone":"(203) 762-8321","type":"General practice"},{"name":"Animal General","town":"Avon","county":"Hartford","address":"296 Country Club Road","phone":"(860) 673-4000","type":"General practice"},{"name":"Avon Veterinary Clinic","town":"Avon","county":"Hartford","address":"328 West Main Street","phone":"(860) 678-1122","type":"General practice"},{"name":"Progressive Animal Wellness (PAW)","town":"Avon","county":"Hartford","address":"70 E Main St","phone":"(860) 325-2124","type":"General practice"},{"name":"Compassionate Care Veterinary Hospital","town":"Berlin","county":"Hartford","address":"1088 Berlin Turnpike","phone":"(860) 438-7597","type":"General practice"},{"name":"Silver Lake Animal Hospital","town":"Berlin","county":"Hartford","address":"2762 Berlin Turnpike","phone":"(860) 828-4717","type":"General practice"},{"name":"Animal Hospital of Berlin","town":"Berlin (Kensington)","county":"Hartford","address":"369 New Britain Road","phone":"(860) 828-1770","type":"General practice"},{"name":"Kensington Bird & Animal Hospital","town":"Berlin (Kensington)","county":"Hartford","address":"977 Farmington Ave","phone":"","type":"General practice"},{"name":"Bloomfield Animal Hospital","town":"Bloomfield","county":"Hartford","address":"77 Old Windsor Rd","phone":"","type":"General practice"},{"name":"MacDonald Veterinary Hospital","town":"Bloomfield","county":"Hartford","address":"","phone":"(860) 242-5506","type":"General practice"},{"name":"Chippens Hill Veterinary Hospital","town":"Bristol","county":"Hartford","address":"595 Clark Avenue","phone":"(860) 583-9271","type":"General practice"},{"name":"VCA Bristol Animal Hospital","town":"Bristol","county":"Hartford","address":"865 Terryville Avenue","phone":"(860) 583-4641","type":"General practice"},{"name":"Burlington Veterinary Center","town":"Burlington","county":"Hartford","address":"","phone":"","type":"General practice"},{"name":"Canton Animal Hospital","town":"Canton","county":"Hartford","address":"198 Albany Turnpike","phone":"(860) 693-9300","type":"General practice"},{"name":"Roaring Brook Veterinary Hospital","town":"Canton","county":"Hartford","address":"60 Lovely Street","phone":"(860) 693-0214","type":"General practice"},{"name":"Veterinary Emergency Center of Canton","town":"Canton","county":"Hartford","address":"135 Dowd Avenue","phone":"(860) 693-6992","type":"Emergency/24-hr"},{"name":"East Hartford Animal Clinic","town":"East Hartford","county":"Hartford","address":"","phone":"","type":"General practice"},{"name":"POA SPAY!","town":"East Hartford","county":"Hartford","address":"144 Main Street, Unit E","phone":"(860) 206-7922","type":"General practice"},{"name":"VCA Animal Hospital of East Hartford","town":"East Hartford","county":"Hartford","address":"334 Silver Lane","phone":"(860) 569-1066","type":"General practice"},{"name":"Vet For Pet Animal Hospital","town":"East Hartford","county":"Hartford","address":"765 Main Street","phone":"(860) 216-5342","type":"General practice"},{"name":"Connecticut Mobile Veterinary Services","town":"East Windsor","county":"Hartford","address":"6 Newberry Road","phone":"(860) 682-0354","type":"General practice"},{"name":"Enfield Animal Hospital","town":"Enfield","county":"Hartford","address":"26 Oliver Road","phone":"(860) 745-1619","type":"General practice"},{"name":"Freshwater Veterinary Hospital","town":"Enfield","county":"Hartford","address":"151 Hazard Ave","phone":"","type":"General practice"},{"name":"Advanced Veterinary Care","town":"Farmington","county":"Hartford","address":"376 Scott Swamp Road","phone":"(860) 677-0309","type":"General practice"},{"name":"Farmington Animal Hospital","town":"Farmington","county":"Hartford","address":"204 Farmington Avenue","phone":"(860) 677-4400","type":"General practice"},{"name":"Star Meadow Animal Clinic","town":"Farmington","county":"Hartford","address":"1073 Farmington Ave","phone":"","type":"General practice"},{"name":"Banfield Pet Hospital - Glastonbury","town":"Glastonbury","county":"Hartford","address":"","phone":"","type":"General practice"},{"name":"Beckett & Associates Veterinary Services","town":"Glastonbury","county":"Hartford","address":"1269 Main Street","phone":"(860) 659-0848","type":"General practice"},{"name":"Glastonbury Animal Hospital","town":"Glastonbury","county":"Hartford","address":"55 Grove Street","phone":"(860) 633-8394","type":"General practice"},{"name":"Glastonbury Veterinary Hospital","town":"Glastonbury","county":"Hartford","address":"121 Pratt Street","phone":"(860) 633-3588","type":"General practice"},{"name":"Salmon Brook Veterinary Hospital","town":"Granby","county":"Hartford","address":"136 Salmon Brook Street","phone":"(860) 653-7238","type":"General practice"},{"name":"Banfield Pet Hospital - Manchester","town":"Manchester","county":"Hartford","address":"","phone":"","type":"General practice"},{"name":"Manchester Veterinary Clinic","town":"Manchester","county":"Hartford","address":"156 Spencer St","phone":"","type":"General practice"},{"name":"Glastonbury Animal Hospital of Marlborough","town":"Marlborough","county":"Hartford","address":"","phone":"","type":"General practice"},{"name":"Marlborough Animal Hospital (Pieper Veterinary)","town":"Marlborough","county":"Hartford","address":"212 E. Hampton Road","phone":"(860) 295-8381","type":"General practice"},{"name":"Marlborough Bird & Animal Hospital","town":"Marlborough","county":"Hartford","address":"21 South Main Street","phone":"(860) 295-1595","type":"General practice"},{"name":"UrgentVet New Britain","town":"New Britain","county":"Hartford","address":"462 Hartford Road","phone":"(860) 256-8800","type":"Urgent care"},{"name":"Fox Memorial Clinic (Connecticut Humane Society)","town":"Newington","county":"Hartford","address":"701-B Russell Road","phone":"(860) 594-4503","type":"General practice"},{"name":"Hartford Veterinary Hospital","town":"Newington","county":"Hartford","address":"2300 Berlin Turnpike","phone":"(860) 666-1447","type":"General practice"},{"name":"Newington Veterinary Clinic","town":"Newington","county":"Hartford","address":"177 Day St","phone":"","type":"General practice"},{"name":"Banfield Pet Hospital - Plainville","town":"Plainville","county":"Hartford","address":"","phone":"","type":"General practice"},{"name":"Ragged Mountain Animal Hospital","town":"Plainville","county":"Hartford","address":"137 New Britain Ave","phone":"","type":"General practice"},{"name":"VCA Old Canal Animal Hospital","town":"Plainville","county":"Hartford","address":"49 E. Main Street","phone":"(860) 747-2759","type":"General practice"},{"name":"Veterinary Urgent and Well Care Center","town":"Plainville","county":"Hartford","address":"","phone":"","type":"Urgent care"},{"name":"Animal Hospital of Rocky Hill","town":"Rocky Hill","county":"Hartford","address":"588 Cromwell Avenue","phone":"(860) 563-1027","type":"General practice"},{"name":"Catzablanca Cat Clinic and Hospital","town":"Rocky Hill","county":"Hartford","address":"1940 Silas Deane Highway","phone":"(860) 721-6369","type":"General practice"},{"name":"Hop Meadow Animal Hospital","town":"Simsbury","county":"Hartford","address":"235 Hopmeadow Street","phone":"(860) 658-1931","type":"General practice"},{"name":"Simsbury Veterinary Hospital","town":"Simsbury","county":"Hartford","address":"1450 Hopmeadow Street","phone":"(860) 658-5126","type":"General practice"},{"name":"South Windsor Veterinary Clinic","town":"South Windsor","county":"Hartford","address":"69 Oakland Road","phone":"(860) 644-3224","type":"General practice"},{"name":"VCA Valley Animal Hospital","town":"South Windsor","county":"Hartford","address":"39 Patria Road","phone":"(860) 528-2178","type":"General practice"},{"name":"Southington Veterinary Associates","town":"Southington","county":"Hartford","address":"35 Darling Street","phone":"(860) 621-9328","type":"General practice"},{"name":"Mountain Lore Animal Hospital (Pieper Veterinary)","town":"Southington (Plantsville)","county":"Hartford","address":"765 South End Road","phone":"(860) 276-8553","type":"General practice"},{"name":"River Valley Animal Center","town":"Suffield","county":"Hartford","address":"616 South Street","phone":"(860) 370-5277","type":"General practice"},{"name":"Suffield Veterinary Hospital","town":"Suffield","county":"Hartford","address":"577 East Street South","phone":"(860) 668-4041","type":"General practice"},{"name":"Cats Limited Veterinary Hospital","town":"West Hartford","county":"Hartford","address":"1260 New Britain Ave","phone":"","type":"General practice"},{"name":"Connecticut Veterinary Center","town":"West Hartford","county":"Hartford","address":"470 Oakwood Ave","phone":"(860) 233-8564","type":"Mixed (GP + emergency)"},{"name":"Petcare Veterinary Services","town":"West Hartford","county":"Hartford","address":"64 Raymond Road","phone":"(860) 232-6060","type":"General practice"},{"name":"VCA Veterinary Specialists of CT","town":"West Hartford","county":"Hartford","address":"993 North Main Street","phone":"(860) 236-3273","type":"Emergency/24-hr"},{"name":"Beaver Brook Animal Hospital","town":"Wethersfield","county":"Hartford","address":"434 Silas Deane Highway","phone":"(860) 757-3346","type":"General practice"},{"name":"Double A Veterinary Hospital","town":"Wethersfield","county":"Hartford","address":"106 Nott Street","phone":"(860) 529-0668","type":"General practice"},{"name":"Connecticut Veterinary Center - Windsor","town":"Windsor","county":"Hartford","address":"620 Bloomfield Ave","phone":"(860) 688-2026","type":"General practice"},{"name":"Kennedy Road Veterinary Clinic","town":"Windsor","county":"Hartford","address":"960 Kennedy Rd","phone":"","type":"General practice"},{"name":"New England Veterinary Center & Cancer Care","town":"Windsor","county":"Hartford","address":"955 Kennedy Rd","phone":"(860) 688-8400","type":"Emergency/24-hr"},{"name":"Windsor Animal Clinic","town":"Windsor","county":"Hartford","address":"46 Poquonock Avenue","phone":"(860) 688-4969","type":"General practice"},{"name":"Winsted Hospital for Animals","town":"Barkhamsted","county":"Litchfield","address":"319 New Hartford Road","phone":"(860) 379-0701","type":"General practice"},{"name":"Gold Coast Mobile Veterinary Service","town":"Bethlehem","county":"Litchfield","address":"80 Town Line Highway North","phone":"(203) 727-8600","type":"General practice"},{"name":"Sand Road Animal Hospital","town":"Canaan (Falls Village)","county":"Litchfield","address":"136 Sand Road","phone":"(860) 824-5223","type":"General practice"},{"name":"Dr. Brown's Cat Spay Neuter Clinic","town":"Goshen","county":"Litchfield","address":"6 Tyler Heights Ext","phone":"(860) 205-0035","type":"General practice"},{"name":"Litchfield Hills Veterinary Hospital","town":"Harwinton","county":"Litchfield","address":"172 Litchfield Road","phone":"(860) 485-1978","type":"General practice"},{"name":"Kent Animal Clinic","town":"Kent","county":"Litchfield","address":"13 Bridge Street","phone":"(860) 927-1200","type":"General practice"},{"name":"Litchfield Veterinary Hospital","town":"Litchfield","county":"Litchfield","address":"289 Torrington Road","phone":"(860) 567-1622","type":"General practice"},{"name":"Tri-State Veterinary Services","town":"Litchfield","county":"Litchfield","address":"499 Bantam Road, Unit D","phone":"(860) 459-0986","type":"Equine/large animal"},{"name":"Bantam Lake Animal Hospital","town":"Litchfield (Bantam)","county":"Litchfield","address":"180 Bantam Lake Road","phone":"(860) 567-8369","type":"General practice"},{"name":"Northwest Corner Veterinary Hospital","town":"Litchfield (Bantam)","county":"Litchfield","address":"646 Bantam Road","phone":"(860) 567-0766","type":"General practice"},{"name":"Candlewood Animal Hospital","town":"New Milford","county":"Litchfield","address":"117 Kent Road","phone":"(860) 355-3008","type":"General practice"},{"name":"New Milford Animal Hospital","town":"New Milford","county":"Litchfield","address":"2 Sega Drive","phone":"(860) 354-3316","type":"General practice"},{"name":"Park Lane Animal Hospital (Heart + Paw)","town":"New Milford","county":"Litchfield","address":"24 Park Lane Road","phone":"(860) 350-4937","type":"General practice"},{"name":"Valley Veterinary Hospital","town":"New Milford","county":"Litchfield","address":"","phone":"(860) 355-3756","type":"General practice"},{"name":"Roxbury Animal Clinic","town":"Roxbury","county":"Litchfield","address":"156 Baker Road","phone":"(860) 354-8612","type":"General practice"},{"name":"Bee Tree Veterinary Clinic","town":"Sharon","county":"Litchfield","address":"13 West Main Street","phone":"(860) 364-0008","type":"General practice"},{"name":"Sharon Veterinary Clinic","town":"Sharon","county":"Litchfield","address":"414 Cornwall Bridge Road","phone":"(860) 364-0058","type":"General practice"},{"name":"Thomaston Veterinary Clinic","town":"Thomaston","county":"Litchfield","address":"52 East Main Street","phone":"(860) 567-8369","type":"General practice"},{"name":"North Torrington Veterinary Hospital","town":"Torrington","county":"Litchfield","address":"493 Winsted Road","phone":"(860) 489-0607","type":"General practice"},{"name":"Torrington Animal Hospital","town":"Torrington","county":"Litchfield","address":"765 East Main Street","phone":"(860) 489-4231","type":"General practice"},{"name":"Aspetuck Animal Hospital","town":"Washington (New Preston)","county":"Litchfield","address":"78 New Milford Turnpike","phone":"(860) 868-2973","type":"General practice"},{"name":"Stone Veterinary Hospital","town":"Watertown","county":"Litchfield","address":"51 Depot Street, Unit 501","phone":"(860) 945-9339","type":"General practice"},{"name":"Watertown Veterinary Hospital","town":"Watertown","county":"Litchfield","address":"673 Litchfield Road","phone":"(860) 274-9651","type":"General practice"},{"name":"Davis Companion Animal Hospital","town":"Woodbury","county":"Litchfield","address":"127 Main Street North, Suite G","phone":"(203) 263-8866","type":"General practice"},{"name":"Middle Quarter Animal Hospital","town":"Woodbury","county":"Litchfield","address":"726 Main Street South","phone":"(203) 263-4772","type":"General practice"},{"name":"Sherman Hill Animal Hospital","town":"Woodbury","county":"Litchfield","address":"431 Sherman Hill Road","phone":"(203) 263-4222","type":"General practice"},{"name":"Woodbury Veterinary Clinic","town":"Woodbury","county":"Litchfield","address":"1188 Main Street South","phone":"(203) 263-3232","type":"General practice"},{"name":"VetCor of Chester","town":"Chester","county":"Middlesex","address":"264 Middlesex Avenue","phone":"(860) 526-5313","type":"General practice"},{"name":"Clinton Veterinary Hospital","town":"Clinton","county":"Middlesex","address":"93 Old Post Road","phone":"(860) 669-5721","type":"General practice"},{"name":"Shoreline Animal Hospital","town":"Clinton","county":"Middlesex","address":"18 West Main Street","phone":"(860) 669-9374","type":"General practice"},{"name":"Companion Animal Hospital","town":"Cromwell","county":"Middlesex","address":"5 Kirby Road","phone":"","type":"General practice"},{"name":"VCA Cromwell Animal Hospital","town":"Cromwell","county":"Middlesex","address":"547 Main Street","phone":"(860) 635-1979","type":"General practice"},{"name":"Deep River Animal Hospital","town":"Deep River","county":"Middlesex","address":"171 Winthrop Road","phone":"(860) 526-8387","type":"General practice"},{"name":"Durham Veterinary Hospital","town":"Durham","county":"Middlesex","address":"178 Parmelee Hill Road","phone":"(860) 349-3485","type":"General practice"},{"name":"East Haddam Veterinary Clinic (Pieper Veterinary)","town":"East Haddam","county":"Middlesex","address":"105 Town Street","phone":"(860) 873-8673","type":"General practice"},{"name":"Moodus Veterinary Practice","town":"East Haddam (Moodus)","county":"Middlesex","address":"5 Grist Mill Road","phone":"(860) 733-0411","type":"General practice"},{"name":"The Veterinary Clinic of East Hampton","town":"East Hampton","county":"Middlesex","address":"","phone":"","type":"General practice"},{"name":"Cobalt Veterinary Clinic","town":"East Hampton (Cobalt)","county":"Middlesex","address":"9 Middle Haddam Road","phone":"(860) 342-3399","type":"General practice"},{"name":"Essex Veterinary Clinic (Pieper Veterinary)","town":"Essex","county":"Middlesex","address":"114 Westbrook Road","phone":"(860) 767-7976","type":"General practice"},{"name":"Higganum Veterinary Clinic","town":"Haddam (Higganum)","county":"Middlesex","address":"92 Saybrook Road","phone":"(860) 345-3366","type":"General practice"},{"name":"Veterinary Associates of Killingworth","town":"Killingworth","county":"Middlesex","address":"208 Route 81","phone":"(860) 663-3003","type":"General practice"},{"name":"Middletown Animal Clinic (Pieper Veterinary)","town":"Middletown","county":"Middlesex","address":"","phone":"","type":"General practice"},{"name":"Middletown Veterinary Hospital","town":"Middletown","county":"Middlesex","address":"150 Berlin Street","phone":"(860) 346-0837","type":"General practice"},{"name":"Pieper Memorial Veterinary Center (Pieper Veterinary)","town":"Middletown","county":"Middlesex","address":"730 Randolph Road","phone":"(860) 347-8387","type":"Emergency/24-hr"},{"name":"Pieper Olson Veterinary Hospital","town":"Middletown","county":"Middlesex","address":"730 Randolph Road","phone":"(860) 347-1122","type":"General practice"},{"name":"Animal Hospital of Old Saybrook","town":"Old Saybrook","county":"Middlesex","address":"21 Spencer Plains Road","phone":"(860) 399-6249","type":"General practice"},{"name":"Saybrook Veterinary Hospital","town":"Old Saybrook","county":"Middlesex","address":"807 Middlesex Turnpike","phone":"(860) 388-9681","type":"General practice"},{"name":"Portland Veterinary Hospital","town":"Portland","county":"Middlesex","address":"455 Portland-Cobalt Road","phone":"(860) 342-3399","type":"General practice"},{"name":"TEAM Mobile Feline Unit","town":"Westbrook","county":"Middlesex","address":"1201 Boston Post Road","phone":"(888) 367-8326","type":"General practice"},{"name":"Ansonia Westfield Veterinary Hospital","town":"Ansonia","county":"New Haven","address":"10 Westfield Avenue","phone":"(203) 735-8634","type":"General practice"},{"name":"Beacon Falls Animal Hospital","town":"Beacon Falls","county":"New Haven","address":"45 Pines Bridge Road","phone":"(203) 828-6686","type":"General practice"},{"name":"Bethany Veterinary Hospital","town":"Bethany","county":"New Haven","address":"782 Amity Road","phone":"(203) 393-3650","type":"General practice"},{"name":"Country Companions Veterinary Services","town":"Bethany","county":"New Haven","address":"116 Old Amity Road","phone":"(203) 393-7387","type":"General practice"},{"name":"Branford Veterinary Hospital","town":"Branford","county":"New Haven","address":"125 North Branford Road","phone":"(203) 488-3949","type":"General practice"},{"name":"East Shore Animal Hospital","town":"Branford","county":"New Haven","address":"50 North Main Street","phone":"(203) 488-1686","type":"General practice"},{"name":"Lakes Veterinary Services","town":"Branford","county":"New Haven","address":"201 East Main Street","phone":"(203) 481-1394","type":"General practice"},{"name":"Mill Pond Veterinary Hospital","town":"Branford","county":"New Haven","address":"229 East Main Street","phone":"(203) 488-5990","type":"General practice"},{"name":"Animal Medical Care","town":"Cheshire","county":"New Haven","address":"490 Cornwall Avenue","phone":"(203) 439-2597","type":"General practice"},{"name":"Sandbank Veterinary Hospital","town":"Cheshire","county":"New Haven","address":"1320 Peck Lane","phone":"","type":"General practice"},{"name":"VCA Cheshire Animal Hospital","town":"Cheshire","county":"New Haven","address":"1572 South Main Street","phone":"(203) 272-3266","type":"General practice"},{"name":"River Valley Veterinary Hospital","town":"Derby","county":"New Haven","address":"88 Sodom Lane","phone":"(203) 257-1785","type":"General practice"},{"name":"Veterinary Associates of Derby","town":"Derby","county":"New Haven","address":"380 New Haven Avenue","phone":"(203) 734-2007","type":"General practice"},{"name":"Shore Haven Veterinary Hospital","town":"East Haven","county":"New Haven","address":"47 Frontage Road","phone":"(203) 469-6531","type":"General practice"},{"name":"VCA Foxon Animal Hospital","town":"East Haven","county":"New Haven","address":"981 Foxon Road","phone":"","type":"General practice"},{"name":"Central Hospital for Veterinary Medicine - Guilford","town":"Guilford","county":"New Haven","address":"535 Boston Post Road","phone":"(203) 533-6444","type":"Emergency/24-hr"},{"name":"Guilford Animal Medical Center","town":"Guilford","county":"New Haven","address":"1795 Boston Post Road","phone":"(203) 453-0375","type":"General practice"},{"name":"Guilford Veterinary Hospital","town":"Guilford","county":"New Haven","address":"81 Saw Mill Road","phone":"(203) 453-2707","type":"General practice"},{"name":"Pet's Friend Animal Hospital","town":"Guilford","county":"New Haven","address":"2477 Boston Post Road","phone":"(203) 453-4333","type":"General practice"},{"name":"Hamden Animal Hospital","town":"Hamden","county":"New Haven","address":"","phone":"","type":"General practice"},{"name":"Merryfield Veterinary Hospital","town":"Hamden","county":"New Haven","address":"625 Shepard Avenue","phone":"(203) 281-3811","type":"General practice"},{"name":"Mt. Carmel Veterinary Hospital","town":"Hamden","county":"New Haven","address":"3320 Whitney Avenue","phone":"(203) 281-7532","type":"General practice"},{"name":"Spring Glen Veterinary Clinic","town":"Hamden","county":"New Haven","address":"1632 Whitney Avenue","phone":"(203) 248-2104","type":"General practice"},{"name":"CareFur Veterinarians","town":"Madison","county":"New Haven","address":"1321 Boston Post Road","phone":"(203) 800-7850","type":"General practice"},{"name":"Hammonasset Veterinary Clinic","town":"Madison","county":"New Haven","address":"117 Cottage Road","phone":"(203) 245-3434","type":"General practice"},{"name":"Madison Veterinary Hospital","town":"Madison","county":"New Haven","address":"1260 Durham Road","phone":"(203) 421-3300","type":"General practice"},{"name":"Pieper Veterinary Madison","town":"Madison","county":"New Haven","address":"51 Boston Post Road","phone":"(203) 245-8511","type":"Urgent care"},{"name":"Meriden Animal Hospital","town":"Meriden","county":"New Haven","address":"607 East Main Street","phone":"(203) 235-1131","type":"General practice"},{"name":"Embrace Animal Hospital","town":"Middlebury","county":"New Haven","address":"1556 Straits Turnpike","phone":"(203) 528-3933","type":"General practice"},{"name":"Middlebury Animal Hospital","town":"Middlebury","county":"New Haven","address":"52 Turnpike Drive","phone":"(203) 758-1708","type":"General practice"},{"name":"Animal Clinic of Milford","town":"Milford","county":"New Haven","address":"100 Gulf Street","phone":"(203) 882-8311","type":"General practice"},{"name":"Companion Animal Hospital of Milford","town":"Milford","county":"New Haven","address":"100 Lansdale Avenue","phone":"(203) 882-1100","type":"General practice"},{"name":"Milford Animal Hospital","town":"Milford","county":"New Haven","address":"256 Cherry Street","phone":"(203) 878-7471","type":"General practice"},{"name":"Mobile Veterinary Clinic of Milford","town":"Milford","county":"New Haven","address":"525 Boston Post Road","phone":"(203) 874-1000","type":"General practice"},{"name":"Pond Point Animal Hospital","town":"Milford","county":"New Haven","address":"632 New Haven Avenue","phone":"(203) 878-4646","type":"General practice"},{"name":"Silver Sands Veterinary Center","town":"Milford","county":"New Haven","address":"17 Seemans Lane","phone":"(203) 877-3221","type":"General practice"},{"name":"Snowflake Pet Center","town":"Milford","county":"New Haven","address":"1 Rowe Avenue","phone":"(203) 878-3117","type":"General practice"},{"name":"Beacon Valley Animal Hospital","town":"Naugatuck","county":"New Haven","address":"772 Prospect Street","phone":"(203) 723-5005","type":"General practice"},{"name":"Naugatuck Veterinary Hospital (Pet Partners of Naugatuck)","town":"Naugatuck","county":"New Haven","address":"562B Rubber Avenue","phone":"(203) 723-7187","type":"General practice"},{"name":"Elm City Vet (Pieper Veterinary)","town":"New Haven","county":"New Haven","address":"","phone":"","type":"General practice"},{"name":"Veterinary Associates of Westville","town":"New Haven","county":"New Haven","address":"1292 Whalley Avenue","phone":"(203) 387-6648","type":"General practice"},{"name":"Veterinary Wellness Center of New Haven","town":"New Haven","county":"New Haven","address":"686 State Street","phone":"(203) 867-5181","type":"General practice"},{"name":"Pet Shield Veterinary Hospital","town":"North Branford","county":"New Haven","address":"2033 Foxon Road","phone":"(203) 481-1492","type":"General practice"},{"name":"Veterinary Associates of North Branford","town":"North Branford","county":"New Haven","address":"2364 Route 80","phone":"(203) 481-4238","type":"General practice"},{"name":"Banfield Pet Hospital - North Haven","town":"North Haven","county":"New Haven","address":"419 Universal Drive North","phone":"","type":"General practice"},{"name":"Central Hospital for Veterinary Medicine","town":"North Haven","county":"New Haven","address":"4 Devine Street","phone":"(203) 865-0878","type":"Emergency/24-hr"},{"name":"Montowese Veterinary Clinic","town":"North Haven","county":"New Haven","address":"101 Quinnipiac Avenue","phone":"(203) 562-9896","type":"General practice"},{"name":"North Haven Animal Hospital","town":"North Haven","county":"New Haven","address":"386 Washington Avenue","phone":"(203) 239-5365","type":"General practice"},{"name":"Ridgehill Animal Hospital","town":"North Haven","county":"New Haven","address":"430 State Street","phone":"(203) 288-3307","type":"General practice"},{"name":"Orange Veterinary Hospital","town":"Orange","county":"New Haven","address":"356 Boston Post Road","phone":"(203) 795-6091","type":"General practice"},{"name":"Post Road Veterinary Clinic","town":"Orange","county":"New Haven","address":"321 Dogburn Lane","phone":"(203) 795-1241","type":"General practice"},{"name":"Cat's Corner Veterinary Hospital","town":"Oxford","county":"New Haven","address":"","phone":"","type":"General practice"},{"name":"Evergreen Veterinary Clinic","town":"Oxford","county":"New Haven","address":"","phone":"","type":"General practice"},{"name":"Oxford Veterinary Hospital","town":"Oxford","county":"New Haven","address":"","phone":"","type":"General practice"},{"name":"Prospect Veterinary Hospital","town":"Prospect","county":"New Haven","address":"93 Waterbury Road","phone":"","type":"General practice"},{"name":"Ansonia Animal Hospital, PC","town":"Seymour","county":"New Haven","address":"","phone":"","type":"General practice"},{"name":"Ansonia Seymour Veterinary Hospital","town":"Seymour","county":"New Haven","address":"876 South Main Street","phone":"(203) 735-9915","type":"General practice"},{"name":"Southbury Veterinary Hospital","town":"Southbury","county":"New Haven","address":"","phone":"","type":"General practice"},{"name":"VCA Maple Ridge Animal Hospital","town":"Southbury","county":"New Haven","address":"","phone":"","type":"General practice"},{"name":"Heritage Animal Hospital","town":"Wallingford","county":"New Haven","address":"71 North Turnpike Road","phone":"(203) 269-8862","type":"General practice"},{"name":"Wallingford Veterinary Hospital","town":"Wallingford","county":"New Haven","address":"60 Church Street, Unit 1A","phone":"","type":"General practice"},{"name":"Yalesville Veterinary Hospital","town":"Wallingford","county":"New Haven","address":"322 Church Street","phone":"(203) 265-1646","type":"General practice"},{"name":"At Home Veterinary Care","town":"Waterbury","county":"New Haven","address":"","phone":"","type":"General practice"},{"name":"Mattatuck Animal Hospital","town":"Waterbury","county":"New Haven","address":"1095 Chase Parkway","phone":"(203) 754-2105","type":"General practice"},{"name":"Waterbury Veterinary Hospital","town":"Waterbury","county":"New Haven","address":"515 Wolcott Street","phone":"","type":"General practice"},{"name":"Angel Animal Hospital","town":"West Haven","county":"New Haven","address":"333 Elm Street","phone":"(203) 934-3536","type":"General practice"},{"name":"Elm Veterinary Clinic","town":"West Haven","county":"New Haven","address":"93 Bull Hill Road","phone":"(203) 934-5295","type":"General practice"},{"name":"Veterinary Care Everywhere","town":"West Haven","county":"New Haven","address":"109 Skyline Drive","phone":"(800) 533-1898","type":"General practice"},{"name":"West Haven Animal Clinic","town":"West Haven","county":"New Haven","address":"959 Campbell Avenue","phone":"(203) 934-3528","type":"General practice"},{"name":"Wolcott Veterinary Clinic","town":"Wolcott","county":"New Haven","address":"400 Center Street","phone":"(203) 879-4641","type":"General practice"},{"name":"Woodbridge Veterinary Hospital","town":"Woodbridge","county":"New Haven","address":"1746 Litchfield Turnpike","phone":"(203) 387-0113","type":"General practice"},{"name":"Norwich Veterinary Hospital","town":"Bozrah","county":"New London","address":"439 Salem Turnpike","phone":"(860) 889-1387","type":"General practice"},{"name":"Colchester Veterinary Hospital","town":"Colchester","county":"New London","address":"364 Old Hartford Road","phone":"(860) 537-3435","type":"General practice"},{"name":"Goodfriends Veterinary Clinic","town":"East Lyme","county":"New London","address":"339 Flanders Road, Suite 104","phone":"(860) 739-4637","type":"General practice"},{"name":"Niantic Animal Hospital","town":"East Lyme (Niantic)","county":"New London","address":"9 Lake Avenue","phone":"(860) 691-0667","type":"General practice"},{"name":"Twin Pines Equine Veterinary Services","town":"Griswold","county":"New London","address":"1 Colonel Brown Road","phone":"(860) 376-4373","type":"Equine/large animal"},{"name":"Companion Animal Hospital","town":"Groton","county":"New London","address":"801 Poquonnock Road","phone":"(860) 449-9800","type":"General practice"},{"name":"Noank-Mystic Veterinary Hospital","town":"Groton (Noank)","county":"New London","address":"2 Elm Street","phone":"(860) 536-6656","type":"General practice"},{"name":"Lebanon Veterinary Hospital (Pieper Veterinary)","town":"Lebanon","county":"New London","address":"920 Trumbull Highway","phone":"(860) 642-7936","type":"Mixed (GP + urgent care)"},{"name":"Meadow Hill Veterinary Shoppe","town":"Lebanon","county":"New London","address":"159 Exeter Road","phone":"(860) 642-3450","type":"General practice"},{"name":"Groton-Ledyard Veterinary Hospital","town":"Ledyard","county":"New London","address":"5 Lorenz Industrial Parkway","phone":"(860) 464-1045","type":"General practice"},{"name":"Lisbon Veterinary Clinic","town":"Lisbon (Jewett City)","county":"New London","address":"91 River Road","phone":"(860) 376-4050","type":"General practice"},{"name":"Montville Animal Hospital","town":"Montville (Uncasville)","county":"New London","address":"907-B Route 32","phone":"(860) 848-1277","type":"General practice"},{"name":"Four Paws Veterinary Services","town":"Mystic","county":"New London","address":"151 Cow Hill Road","phone":"(860) 536-4204","type":"General practice"},{"name":"Northeastern Veterinary Care Center","town":"Mystic","county":"New London","address":"144 Whitehall Avenue","phone":"(860) 980-3047","type":"General practice"},{"name":"North Stonington Veterinary Clinic","town":"North Stonington","county":"New London","address":"71 New London Turnpike","phone":"(860) 535-3666","type":"General practice"},{"name":"All Friends Animal Hospital","town":"Norwich","county":"New London","address":"420 New London Turnpike","phone":"(860) 317-0998","type":"General practice"},{"name":"Norwichtown Veterinary Hospital (Pieper Veterinary)","town":"Norwich","county":"New London","address":"177 Otrobando Avenue","phone":"(860) 886-0188","type":"General practice"},{"name":"Clark Veterinary Hospital","town":"Old Lyme","county":"New London","address":"445 Shore Road","phone":"(860) 434-1763","type":"General practice"},{"name":"Old Lyme Veterinary Hospital","town":"Old Lyme","county":"New London","address":"1 Davis Road West","phone":"(860) 434-8387","type":"General practice"},{"name":"Preston Animal Hospital","town":"Preston","county":"New London","address":"38 Doolittle Road","phone":"(860) 889-4736","type":"General practice"},{"name":"Salem Valley Veterinary Clinic","town":"Salem","county":"New London","address":"12 Centre Street","phone":"(860) 859-1649","type":"General practice"},{"name":"Stonington Veterinary Hospital","town":"Stonington","county":"New London","address":"785 Stonington Road","phone":"(860) 535-3011","type":"General practice"},{"name":"Pawcatuck Veterinary Clinic","town":"Stonington (Pawcatuck)","county":"New London","address":"37 South Broad Street","phone":"(860) 535-5813","type":"General practice"},{"name":"VCA New London Animal Hospital","town":"Waterford","county":"New London","address":"122 Cross Road","phone":"(860) 442-0611","type":"General practice"},{"name":"Waterford Animal Hospital","town":"Waterford","county":"New London","address":"14 Miner Lane","phone":"(860) 443-1893","type":"General practice"},{"name":"Bolton Veterinary Hospital","town":"Bolton","county":"Tolland","address":"222 Boston Turnpike","phone":"(860) 646-6134","type":"Mixed (GP + emergency)"},{"name":"Companion Animal Dental Services","town":"Bolton","county":"Tolland","address":"","phone":"","type":"Specialty/referral"},{"name":"East of the River Veterinary Emergency Clinic","town":"Bolton","county":"Tolland","address":"222 Boston Turnpike","phone":"(860) 646-6134","type":"Emergency/24-hr"},{"name":"Connecticut Equine Clinic","town":"Coventry","county":"Tolland","address":"","phone":"","type":"Equine/large animal"},{"name":"Ellington Center Animal Clinic","town":"Ellington","county":"Tolland","address":"66 Main St","phone":"","type":"General practice"},{"name":"Hebron Veterinary Hospital","town":"Hebron","county":"Tolland","address":"43 W Main St","phone":"(860) 228-4324","type":"General practice"},{"name":"East Brook Animal Hospital","town":"Mansfield Center","county":"Tolland","address":"143 Storrs Road","phone":"(860) 456-1759","type":"General practice"},{"name":"Kirby Veterinary Hospital","town":"Mansfield Center","county":"Tolland","address":"266 Stafford Rd","phone":"(860) 450-0505","type":"General practice"},{"name":"Four Town Veterinary Hospital","town":"Somers","county":"Tolland","address":"495 South Rd","phone":"","type":"General practice"},{"name":"Somers Veterinary Hospital","town":"Somers","county":"Tolland","address":"63 South Rd","phone":"","type":"General practice"},{"name":"Stafford Veterinary Center","town":"Stafford Springs","county":"Tolland","address":"27 Buckley Highway","phone":"(860) 684-5868","type":"General practice"},{"name":"Fenton River Veterinary Hospital","town":"Tolland","county":"Tolland","address":"9 Fieldstone Commons","phone":"(860) 870-8701","type":"General practice"},{"name":"Tolland Veterinary Hospital","town":"Tolland","county":"Tolland","address":"70 Hartford Turnpike","phone":"(860) 875-5748","type":"General practice"},{"name":"Town and Country Veterinary Associates","town":"Vernon","county":"Tolland","address":"27 Hartford Turnpike","phone":"(860) 645-1700","type":"General practice"},{"name":"VCA Animal Hospital of Vernon","town":"Vernon","county":"Tolland","address":"155 Talcottville Road","phone":"(860) 872-7351","type":"General practice"},{"name":"River Road Veterinary Center","town":"Willington","county":"Tolland","address":"451 River Road","phone":"(860) 429-5683","type":"General practice"},{"name":"Willington Veterinary Center","town":"Willington","county":"Tolland","address":"195 River Road","phone":"(860) 487-4817","type":"General practice"},{"name":"Fenton River North Veterinary Clinic","town":"Ashford","county":"Windham","address":"118 Ashford Center Road","phone":"(860) 487-0479","type":"General practice"},{"name":"Brooklyn Veterinary Hospital","town":"Brooklyn","county":"Windham","address":"150 Hartford Road","phone":"(860) 779-0608","type":"General practice"},{"name":"Cat Hospital of Canterbury","town":"Canterbury","county":"Windham","address":"37 South Canterbury Road","phone":"(860) 546-6811","type":"General practice"},{"name":"Eastford Veterinary Clinic","town":"Eastford","county":"Windham","address":"17 Pomfret Road","phone":"(860) 974-2638","type":"General practice"},{"name":"Quinebaug Valley Veterinary Hospital","town":"Killingly (Danielson)","county":"Windham","address":"616 Wauregan Road","phone":"(860) 774-7650","type":"General practice"},{"name":"Companion Veterinary Health Center","town":"Killingly (Dayville)","county":"Windham","address":"729 Hartford Pike","phone":"(860) 779-6070","type":"General practice"},{"name":"VCA Plainfield Animal Hospital","town":"Plainfield","county":"Windham","address":"1100 Norwich Road","phone":"(860) 564-7177","type":"General practice"},{"name":"Animal Hospital of Putnam","town":"Putnam","county":"Windham","address":"1 Kennedy Drive","phone":"(860) 928-1931","type":"General practice"},{"name":"Animal Care Experts (ACE)","town":"Thompson","county":"Windham","address":"1387 Thompson Road","phone":"(860) 935-0304","type":"General practice"},{"name":"North Windham Animal Hospital","town":"Windham (North Windham)","county":"Windham","address":"99 Boston Post Road","phone":"(860) 456-4701","type":"General practice"},{"name":"Windham Spay/Neuter Clinic","town":"Windham (North Windham)","county":"Windham","address":"148 Club Road","phone":"(860) 942-9676","type":"General practice"},{"name":"Dr. Gwenn Mobile Vet","town":"Woodstock","county":"Windham","address":"272 Barlow Cemetery Road","phone":"(860) 428-4271","type":"General practice"},{"name":"Eggleston Equine","town":"Woodstock","county":"Windham","address":"483 Center Road","phone":"","type":"Equine/large animal"},{"name":"Peake Brook Veterinary Center","town":"Woodstock","county":"Windham","address":"168 Route 171","phone":"(860) 315-5955","type":"General practice"},{"name":"Woodstock Veterinary Clinic","town":"Woodstock","county":"Windham","address":"290 Route 171","phone":"(860) 974-1802","type":"General practice"}];
const HospitalAutocomplete = (function(){
const _instances = [];
const TYPE_PILL = {
'General practice':['GENERAL','gp'],
'Emergency/24-hr':['EMERGENCY','er'],
'Specialty/referral':['SPECIALTY','spec'],
'Urgent care':['URGENT CARE','uc'],
'Equine/large animal':['EQUINE','eq'],
'Mixed (GP + emergency)':['GP + ER','mix'],
'Mixed (GP + urgent care)':['GP + URGENT','mix']
};
const norm = s => String(s||'').toLowerCase();
const digits = s => String(s||'').replace(/\D/g,'');
function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }
function hlText(text,q){ const t=norm(text); const i=q?t.indexOf(q):-1; if(i<0) return esc(text);
return esc(text.slice(0,i))+'<span class="bc-hl">'+esc(text.slice(i,i+q.length))+'</span>'+esc(text.slice(i+q.length)); }
function shortAddr(a){ return String(a||'').split(',')[0]; }
function score(h,q,qd){
const n=norm(h.name), t=norm(h.town), c=norm(h.county), a=norm(h.address);
if(n.startsWith(q)) return 0;
if(n.split(/[^a-z0-9]+/).some(w=>w.startsWith(q))) return 1;
if(n.includes(q)) return 2;
if(t.startsWith(q)) return 3;
if(t.includes(q)) return 4;
if(c.includes(q)) return 5;
if(a.includes(q)) return 6;
if(qd && qd.length>=3 && digits(h.phone).includes(qd)) return 7;
return -1;
}
function search(raw){
const q=norm(String(raw).trim());
if(!q) return CT_VET_HOSPITALS.slice().sort((a,b)=>a.name.localeCompare(b.name)).slice(0,60);
const qd=digits(q);
return CT_VET_HOSPITALS.map(h=>({h,s:score(h,q,qd)})).filter(x=>x.s>=0)
.sort((a,b)=> a.s-b.s || a.h.name.localeCompare(b.h.name)).slice(0,50).map(x=>x.h);
}
function attach(input, panel, opts){
opts=opts||{};
for(let i=_instances.length-1;i>=0;i--){ if(!document.contains(_instances[i].wrap)) _instances.splice(i,1); }
const wrap = input.closest('.bc-wrap') || panel.parentElement;
let results=[], hl=-1, open=false;
function close(){ open=false; hl=-1; panel.classList.remove('open'); input.setAttribute('aria-expanded','false'); }
function marks(){ const els=panel.querySelectorAll('.bc-opt'); els.forEach((o,i)=>o.classList.toggle('hl',i===hl)); if(els[hl]) els[hl].scrollIntoView({block:'nearest'}); }
function refresh(){
const q=norm(input.value.trim());
results=search(input.value);
if(hl>=results.length) hl=results.length-1;
if(!results.length){
panel.innerHTML='<div class="bc-empty">No matching hospitals — “'+esc(input.value.trim())+'” will be used as entered.</div>';
} else {
panel.innerHTML='<div class="bc-list hv-list">'+results.map(function(h,i){
const pill=TYPE_PILL[h.type]||[String(h.type||'').toUpperCase(),'gp'];
return'<div class="bc-opt hv-opt'+(i===hl?' hl':'')+'" role="option" data-i="'+i+'">'
+'<div class="hv-main"><div class="hv-name">'+hlText(h.name,q)+'</div>'
+'<div class="hv-sub">'+esc(h.town)+', CT · '+esc(shortAddr(h.address))+'</div></div>'
+'<span class="hv-pill hv-'+pill[1]+'">'+esc(pill[0])+'</span></div>';
}).join('')+'</div>';
panel.querySelectorAll('.bc-opt').forEach(function(o){
o.onmousedown=function(e){ e.preventDefault(); choose(+o.dataset.i); };
o.onmouseenter=function(){ hl=+o.dataset.i; marks(); };
});
}
open=true; panel.classList.add('open'); input.setAttribute('aria-expanded','true');
}
function choose(i){ const h=results[i]; if(!h) return; input.value=h.name; if(opts.onSelect) opts.onSelect(h); close(); try{input.focus();}catch(e){} }
input.addEventListener('input', function(){ if(opts.onInput) opts.onInput(input.value); hl=-1; refresh(); });
input.addEventListener('focus', function(){ hl=-1; refresh(); });
input.addEventListener('keydown', function(e){
if(!open){ if(e.key==='ArrowDown'){ hl=-1; refresh(); } return; }
const n=results.length;
if(e.key==='ArrowDown'){ e.preventDefault(); if(n){ hl=(hl+1)%n; marks(); } }
else if(e.key==='ArrowUp'){ e.preventDefault(); if(n){ hl=(hl-1+n)%n; marks(); } }
else if(e.key==='Enter'){ if(hl>=0 && results[hl]){ e.preventDefault(); choose(hl); } else close(); }
else if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); close(); }
else if(e.key==='Tab'){ close(); }
});
input.setAttribute('role','combobox'); input.setAttribute('aria-autocomplete','list'); input.setAttribute('aria-expanded','false');
const inst={ close:close, wrap:wrap };
_instances.push(inst);
return inst;
}
if(typeof document!=='undefined'){
document.addEventListener('mousedown', function(e){
_instances.forEach(function(inst){ if(inst.wrap && !inst.wrap.contains(e.target)) inst.close(); });
});
}
return { attach:attach, search:search, data:CT_VET_HOSPITALS };
})();

 
let apRefHospObj=null, _apRefCtrl=null;
/* n333: Flow only */
function rhClose(){ if(_apRefCtrl) _apRefCtrl.close(); }

 
const SEX_OPTIONS=["Male (Neutered)","Female (Spayed)","Male (Intact)","Female (Intact)","Unknown"];
let sxResults=[], sxHl=-1, sxOpen=false;
const sxPanel=()=>document.getElementById('apSexPanel');
const sxInput=()=>document.getElementById('apSex');
function sxCompute(q){
q=(q||'').trim().toLowerCase();
const list = q ? SEX_OPTIONS.filter(o=>o.toLowerCase().includes(q)) : SEX_OPTIONS.slice();
return list.map(name=>{
let html;
if(q){ const i=name.toLowerCase().indexOf(q);
html = bcEsc(name.slice(0,i))+'<span class="bc-hl">'+bcEsc(name.slice(i,i+q.length))+'</span>'+bcEsc(name.slice(i+q.length)); }
else html=bcEsc(name);
return {name, html};
});
}
function sxHls(){ const opts=sxPanel().querySelectorAll('.bc-opt'); opts.forEach((o,i)=>o.classList.toggle('hl',i===sxHl)); const el=opts[sxHl]; if(el) el.scrollIntoView({block:'nearest'}); }
function sxRefresh(){
const p=sxPanel(); if(!p) return;
const list=sxCompute(sxInput().value);
sxResults=list; if(sxHl>=list.length) sxHl=list.length-1;
if(!list.length){ p.innerHTML='<div class="bc-empty">No matching option</div>'; }
else {
p.innerHTML='<div class="bc-list">'+list.map((r,i)=>'<div class="bc-opt'+(i===sxHl?' hl':'')+'" data-i="'+i+'"><span class="bc-name">'+r.html+'</span></div>').join('')+'</div>';
p.querySelectorAll('.bc-opt').forEach(o=>{ o.onmousedown=e=>{ e.preventDefault(); sxSelect(sxResults[+o.dataset.i].name); }; o.onmouseenter=()=>{ sxHl=+o.dataset.i; sxHls(); }; });
}
p.classList.add('open'); sxOpen=true;
}
function sxSelect(name){ const el=sxInput(); el.value=name; sxClose(); el.focus(); }
function sxClose(){ const p=sxPanel(); if(p) p.classList.remove('open'); sxOpen=false; sxHl=-1;
const el=sxInput(); if(el && el.value && SEX_OPTIONS.indexOf(el.value)<0) el.value=''; }
function sxKey(e){
if(!sxOpen){ if(e.key==='ArrowDown'){ sxHl=-1; sxRefresh(); } return; }
const n=sxResults.length;
if(e.key==='ArrowDown'){ e.preventDefault(); if(n){ sxHl=(sxHl+1)%n; sxHls(); } }
else if(e.key==='ArrowUp'){ e.preventDefault(); if(n){ sxHl=(sxHl-1+n)%n; sxHls(); } }
else if(e.key==='Enter'){ if(sxHl>=0 && sxResults[sxHl]){ e.preventDefault(); sxSelect(sxResults[sxHl].name); } else { sxClose(); } }
else if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); sxClose(); }
else if(e.key==='Tab'){ sxClose(); }
}



/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */



/* n333: Flow only */
const ALERT_TYPES = {
normal:    { label:"Normal Operations",        color:"neutral", dot:"var(--s-admitted)", desc:"Clears any active alert and restores the normal Client Display.", headline:"", message:""},
limited:   { label:"Limited Emergency Intake", color:"amber",   dot:"var(--amber)", desc:"High volume; new arrivals may be redirected after assessment.", headline:"Limited Emergency Intake", message:"We are currently experiencing exceptionally high patient volume. New arrivals may be redirected after medical assessment. Please speak with our Client Service team."},
diversion: { label:"Emergency Service Diversion", color:"red",  dot:"var(--priority-p1)", desc:"Not accepting additional emergency patients.", headline:"Emergency Service Diversion", message:"We are currently unable to accept additional emergency patients. Please contact the front desk for assistance locating another emergency hospital."},
custom:    { label:"Custom Announcement",      color:"neutral", dot:"var(--accent)", desc:"Your own headline and message.", headline:"", message:""}
};
let currentAlert = null;
let alertDraftType ="diversion";
let alertModalMode ="new";
function _alertColorClass(type){ const c=(ALERT_TYPES[type]||{}).color; return c==="amber"?"amber":(c==="red"?"red":"neutral"); }
/* n333: Flow only */
function fmtAlertWhen(v){ if(!v) return""; try{ const d=new Date(v); return d.toLocaleDateString("en-US",{month:"short",day:"numeric"})+" · "+fmtTime(d); }catch(e){ return""; } }
function toLocalInput(v){ try{ const d=new Date(v); const p=n=>String(n).padStart(2,"0"); return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate())+"T"+p(d.getHours())+":"+p(d.getMinutes()); }catch(e){ return""; } }

 


/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */

/* n333: Flow only */
/* n333: Flow only */
function renderAlertModal(){
const body=document.getElementById("alertBody"), foot=document.getElementById("alertFoot");
foot.classList.toggle("drawer-confirm-actions", alertModalMode!=="view");
if(alertModalMode==="view"&& currentAlert){
const t = ALERT_TYPES[currentAlert.type] || ALERT_TYPES.custom;
body.innerHTML ='<div class="alert-active-card '+_alertColorClass(currentAlert.type)+'">'
+'<div class="aac-t">'+bcEsc(t.label)+'</div>'
+'<div class="aac-m">'+bcEsc(currentAlert.message || t.message ||"")+'</div>'
+'<div class="aac-meta">Active since '+fmtAlertWhen(currentAlert.effective_at || currentAlert.created_at)
+ (currentAlert.review_at ?'  ·  Review by '+fmtAlertWhen(currentAlert.review_at) :'')
+ (currentAlert.internal_note ?'<br>Note: '+bcEsc(currentAlert.internal_note) :'') +'</div></div>';
foot.innerHTML ='<button class="btn ghost" id="alertEditBtn">Edit alert</button><button class="btn danger" id="alertEndBtn">End alert</button>';
document.getElementById("alertEditBtn").onclick = function(){ alertModalMode="edit"; alertDraftType=currentAlert.type; renderAlertModal(); };
document.getElementById("alertEndBtn").onclick = function(){ confirmAlert("end"); };
return;
}
const cards = Object.keys(ALERT_TYPES).map(function(k){ const t=ALERT_TYPES[k];
return'<button type="button" class="alert-type'+(alertDraftType===k?" sel":"")+'" data-atype="'+k+'"><span class="at-dot" style="background:'+t.dot+'"></span><span><span class="at-t">'+t.label+'</span><span class="at-s">'+t.desc+'</span></span></button>';
}).join("");
const pre = (currentAlert && currentAlert.type===alertDraftType) ? currentAlert : null;
const t = ALERT_TYPES[alertDraftType];
let form="";
if(alertDraftType==="normal"){
form ='<div class="alert-field" style="color:var(--ink-400);font-size:0.8125rem;line-height:1.45">Selecting Normal Operations clears any active alert and restores the normal Client Display and staff pages.</div>';
} else {
form ='<div class="alert-field"><label>Public headline</label><input type="text" id="alertHeadline" value="'+bcEsc((pre&&pre.headline)||t.headline||"")+'" /></div>'
+'<div class="alert-field"><label>Public message</label><textarea id="alertMessage">'+bcEsc((pre&&pre.message)||t.message||"")+'</textarea></div>'
+'<div class="alert-field"><label>Internal staff note (never shown publicly)</label><textarea id="alertNote">'+bcEsc((pre&&pre.internal_note)||"")+'</textarea></div>'
+'<div class="alert-field"><label>Expected review time (optional)</label><input type="datetime-local" id="alertReview" value="'+((pre&&pre.review_at)?toLocalInput(pre.review_at):"")+'" /></div>'
+'<div class="alert-toggles"><label class="alert-toggle"><input type="checkbox" id="alertShowClient" '+((!pre||pre.show_client!==false)?"checked":"")+' /> Show on Client Display</label>'
+'<label class="alert-toggle"><input type="checkbox" id="alertShowStaff" '+((!pre||pre.show_staff!==false)?"checked":"")+' /> Show on staff pages</label></div>';
}
body.innerHTML ='<div class="alert-types">'+cards+'</div>'+form;
body.querySelectorAll(".alert-type").forEach(function(el){ el.onclick=function(){ alertDraftType=el.dataset.atype; renderAlertModal(); }; });
const label = alertDraftType==="normal"?"Restore normal":"Activate alert";
foot.innerHTML ='<button type="button" class="cf-btn cancel" id="alertCancelBtn">Cancel</button><button type="button" class="cf-btn go" id="alertActivateBtn">'+label+'</button>';
document.getElementById("alertCancelBtn").onclick = closeAlertModal;
document.getElementById("alertActivateBtn").onclick = function(){
if(alertDraftType==="diversion") confirmAlert("activate");
else if(alertDraftType==="normal") endAlert(false);
else activateAlert();
};
}
/* n333: Flow only */
function _alertVal(id){ const el=document.getElementById(id); return el?el.value.trim():""; }
function _alertChecked(id){ const el=document.getElementById(id); return el?el.checked:true; }
async function activateAlert(){
const type = alertDraftType;
const by = (typeof CURRENT_USER!=="undefined"&&CURRENT_USER) ? CURRENT_USER : "Unknown";   /* PVX-N149: the person, not the shared address */
const t = ALERT_TYPES[type] || ALERT_TYPES.custom;
const payload = {
tenant_id: TENANT_ID, type: type,
headline: _alertVal("alertHeadline") || t.headline || t.label,
message: _alertVal("alertMessage") || t.message ||"",
internal_note: _alertVal("alertNote") || null,
show_client: _alertChecked("alertShowClient"),
show_staff: _alertChecked("alertShowStaff"),
review_at: _alertVal("alertReview") || null,
effective_at: new Date().toISOString(),
active: true, created_by: by
};
if(DB && Backend.mode==="staff"){
try{
await DB.collection("alerts").doc(TENANT_ID).set(payload);
currentAlert = payload;
}catch(e){ toast("Could not activate alert — check connection"); return; }
} else { currentAlert = payload; }
renderAlert();
closeAlertModal();
notify("Hospital alert activated", t.label, { icon:"info", color: type==="diversion"?"var(--priority-p1)":(type==="limited"?"var(--amber)":"var(--accent)") });
}
async function endAlert(silent){
const by = (typeof CURRENT_USER!=="undefined"&&CURRENT_USER) ? CURRENT_USER : "Unknown";   /* PVX-N149: the person, not the shared address */
if(DB && Backend.mode==="staff"){
try{ await DB.collection("alerts").doc(TENANT_ID).set({ active:false, ended_at:new Date().toISOString(), ended_by:by }, { merge:true }); }catch(e){}
currentAlert = null;
} else { currentAlert = null; }
renderAlert(); closeAlertModal();
if(!silent) notify("Alert ended","Normal operations restored", { icon:"check", color:"var(--s-admitted)"});
}



function enterFullscreen(){
const el=document.documentElement;
const req=el.requestFullscreen||el.webkitRequestFullscreen||el.msRequestFullscreen;
if(req){ try{ const p=req.call(el); if(p&&p.catch) p.catch(function(){}); }catch(e){} }
else { document.body.classList.add('fs-mode'); ensureFsExit(); fsPokeExit(); }
}
function exitFullscreen(){
try{ if(document.exitFullscreen) document.exitFullscreen(); else if(document.webkitExitFullscreen) document.webkitExitFullscreen(); }catch(e){}
document.body.classList.remove('fs-mode');
}
function ensureFsExit(){
if(document.getElementById('fsExit')) return;
const b=document.createElement('button'); b.id='fsExit'; b.type='button';
b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V5a1 1 0 0 1 1-1h4M20 9V5a1 1 0 0 0-1-1h-4M4 15v4a1 1 0 0 0 1 1h4M20 15v4a1 1 0 0 1-1 1h-4"/></svg>Exit Full screen';
b.onclick=exitFullscreen; document.body.appendChild(b);
}
let _fsHideTimer=null;
function fsPokeExit(){
if(!document.body.classList.contains('fs-mode')) return;
const b=document.getElementById('fsExit'); if(!b) return;
b.classList.add('show'); clearTimeout(_fsHideTimer);
_fsHideTimer=setTimeout(function(){ b.classList.remove('show'); }, 3000);
}
function _fsActive(){ return !!(document.fullscreenElement||document.webkitFullscreenElement); }
function showFsHint(){ if(document.getElementById('fsHint')||_fsActive()) return; const h=document.createElement('div'); h.id='fsHint'; h.textContent='Tap anywhere to enter full screen'; document.body.appendChild(h); }
function removeFsHint(){ const h=document.getElementById('fsHint'); if(h) h.remove(); }


function lobbyArmFullscreen(){
if(!document.body.classList.contains('tv-mode')) return;
try{ enterFullscreen(); }catch(e){}
setTimeout(function(){ if(!_fsActive()) showFsHint(); }, 700);
const go=function(){ enterFullscreen(); removeFsHint(); teardown(); };
const teardown=function(){ ['click','keydown','touchstart'].forEach(function(ev){ document.removeEventListener(ev, go, true); }); };
['click','keydown','touchstart'].forEach(function(ev){ document.addEventListener(ev, go, true); });
}
function _onFsChange(){
const fs=!!(document.fullscreenElement||document.webkitFullscreenElement);
document.body.classList.toggle('fs-mode', fs&&(document.body.classList.contains('tv-mode')||document.body.classList.contains('client-mode')));   /* PVX-N194 */
if(fs){ ensureFsExit(); fsPokeExit(); removeFsHint(); }
else { const b=document.getElementById('fsExit'); if(b) b.classList.remove('show'); }
}
try{if(typeof document!=='undefined'&& document.addEventListener){
['fullscreenchange','webkitfullscreenchange'].forEach(function(ev){ document.addEventListener(ev,_onFsChange); });
document.addEventListener('mousemove', function(){ if(document.body.classList.contains('fs-mode')) fsPokeExit(); });
document.addEventListener('keydown', function(e){ if(e.key==='f'&& document.body.classList.contains('client-mode') && !/input|textarea/i.test((e.target&&e.target.tagName)||'')){ } });
}
}catch(__e){window.__n333Skip&&__n333Skip(__e,12791)}



const _unreadMsgs = new Set();
let _commOpen = false;
function updateCommMeta(p, count){
const m=document.getElementById('commMeta'); if(!m) return;
if(_unreadMsgs.has(p.id)){ m.className='comm-meta unread'; m.innerHTML='<span class="comm-dot"></span>New'; }
else if(typeof count==='number'&& count>0){ m.className='comm-meta'; m.textContent=count+(count===1?' message':' messages'); }
else { m.className='comm-meta'; m.textContent=''; }
}
/* n333: Flow only */
function makeQR(text){ try{ const qr=qrcode(0,'M'); qr.addData(text); qr.make(); return qr.createSvgTag({cellSize:4,margin:0,scalable:true}); }catch(e){ return''; } }
function trackUrlFor(p){ return'https://shoreline.pravix.app/track.html?t='+ (p.publicToken||''); }

function renderMessages(p){
const mount=document.getElementById('messagesMount'); if(!mount) return;
const url=trackUrlFor(p);
mount.innerHTML =
'<div class="msg-sect">'
+'<button class="comm-head" id="commHead" aria-expanded="'+(_commOpen?'true':'false')+'"><span class="comm-headwrap"><span class="sect-title">Messages</span><span class="comm-meta" id="commMeta"></span></span>'
+'<svg class="comm-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg></button>'
+'<div class="comm-body'+(_commOpen?'':' collapsed')+'" id="commBody">'
+'<div class="msg-track"><div class="mqr">'+(p.publicToken?makeQR(url):'')+'</div>'
+'<div class="mt-main"><div class="mt-code">Check-in code<b>'+bcEsc(p.trackCode||'—')+'</b></div>'
+'<button class="mt-copy" id="msgCopyLink">Copy tracker link</button></div></div>'
+'<div class="msg-thread" id="msgThread"><div class="msg-empty">Loading…</div></div>'
+'<div class="msg-compose"><textarea id="msgBox" rows="1" placeholder="Message"></textarea>'
+'<button class="msg-send" id="msgSendBtn" disabled aria-label="Send"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="6 11 12 5 18 11"/></svg></button></div>'
+'</div></div>';
const commHead=document.getElementById('commHead'), commBody=document.getElementById('commBody');
commHead.onclick=function(){
_commOpen=!_commOpen;
commHead.setAttribute('aria-expanded', _commOpen?'true':'false');
commBody.classList.toggle('collapsed', !_commOpen);
if(_commOpen && _unreadMsgs.has(p.id)){ _unreadMsgs.delete(p.id); updateCommMeta(p); try{ renderTable(); renderBoard(); }catch(e){} }
};
updateCommMeta(p);
const copyBtn=document.getElementById('msgCopyLink');
copyBtn.onclick=function(){ try{ navigator.clipboard.writeText(url); toast('Tracker link copied'); }catch(e){ toast('Link: '+url); } };
const box=document.getElementById('msgBox'), sbtn=document.getElementById('msgSendBtn');
box.addEventListener('input',function(){ box.style.height='auto'; box.style.height=Math.min(box.scrollHeight,110)+'px'; sbtn.disabled=!box.value.trim(); });
box.addEventListener('keydown',function(e){ if(e.key==='Enter'&& !e.shiftKey){ e.preventDefault(); if(box.value.trim()) sendStaffMsg(p, box.value.trim()); } });
sbtn.onclick=function(){ if(box.value.trim()) sendStaffMsg(p, box.value.trim()); };
loadThread(p);
}
async function loadThread(p){
const el=document.getElementById('msgThread'); if(!el || !DB) return;
if(!p.publicToken){ updateCommMeta(p, 0); el.innerHTML='<div class="msg-empty">No messages yet. Share the tracker link or QR above, or send the family a note.</div>'; return; }
let msgs=[];
try{
const q=await DB.collection('messages').doc(p.publicToken).collection('items').orderBy('created_at','asc').get();
msgs=q.docs.map(function(d){ const m=d.data(); return { sender:m.sender, body:m.body, staff_name:m.staff_name||null }; });
}catch(e){ el.innerHTML='<div class="msg-empty">Could not load messages.</div>'; return; }
updateCommMeta(p, msgs.length);
if(!msgs.length){ el.innerHTML='<div class="msg-empty">No messages yet. Share the tracker link or QR above, or send the family a note.</div>'; return; }
el.innerHTML=msgs.map(function(m){ const staff=m.sender==='staff';
return'<div class="msg-row '+(staff?'staff':'client')+'"><div class="msg-b">'+bcEsc(m.body)+'</div></div>'; }).join('');
el.scrollTop=el.scrollHeight;
}
async function sendStaffMsg(p, body){
if(!body) return;
const box=document.getElementById('msgBox'); if(box){ box.value=''; box.style.height='auto'; }
const sbtn=document.getElementById('msgSendBtn'); if(sbtn) sbtn.disabled=true;
if(DB && Backend.mode==='staff'){
if(!p.publicToken){ p.publicToken=genToken(); if(!p.trackCode) p.trackCode=genTrackCode(); persist(); }
try{
await DB.collection('messages').doc(p.publicToken).collection('items').add({ tenant_id:TENANT_ID, visit_id:String(p.id), sender:'staff', body:body, staff_name:CURRENT_USER, created_at:new Date().toISOString() });
}catch(e){ toast('Could not send message'); if(sbtn) sbtn.disabled=false; return; }
}
loadThread(p);
}

/* n333: Flow only */






const SHIFTS = (window.Pravix && Pravix.getShifts) ? Pravix.getShifts() : [
{key:'morning',   label:'Morning ER',  color:'#283f7a'},
{key:'critical',  label:'Criticalist', color:'#a05c9e'},
{key:'swing',     label:'Swing',       color:'#e17355'},
{key:'overnight', label:'Overnight',   color:'#68c1e0'}
];
const shiftColor = key => (SHIFTS.find(s=>s.key===key)||{}).color;
let shiftAssign = {morning:null, critical:null, swing:null, overnight:null};
let shiftDraft = null, shiftDDs = {};
let _shiftModalOpen = false;
const RELIEF = {id:'relief', name:'Relief Doctor', initials:'RD', color:'#7A9BB5'};
/* n333: Flow only */


function shiftOfDoctor(id){ for(const s of SHIFTS){ if(shiftAssign[s.key]===id) return s.key; } return null; }

function applyShiftColors(){
DOCTORS.forEach(d=>{ d.color=d.baseColor; });
SHIFTS.forEach(s=>{ const did=shiftAssign[s.key]; if(did && did!=='unassigned'&& did!=='relief'){ const d=DOCTORS.find(x=>x.id===did); if(d) d.color=s.color; } });
}
/* n333: Flow only */
function closeShiftSetup(){
_shiftModalOpen = false;
document.getElementById('shiftScrim').classList.remove('open');
document.getElementById('shiftModal').classList.remove('open');
}
async function saveShiftSetup(){
const draft = Object.assign({}, shiftDraft);
const btn = document.getElementById('shiftSave');
if(btn) btn.disabled = true;

if(DB && Backend.mode==='staff'){
try{
await DB.collection('shifts').doc(TENANT_ID).set(
{ tenant_id: TENANT_ID, assignments: draft, updated_at: new Date().toISOString() }, { merge:true });
}catch(e){ if(btn) btn.disabled=false; toast('Could not save shift assignments — check connection'); return; }
}
shiftAssign = draft;
applyShiftColors();
if(btn) btn.disabled = false;
closeShiftSetup();
renderAll();
const n=SHIFTS.filter(s=>shiftAssign[s.key]).length;
notify('Shift assignments saved', n+' of '+SHIFTS.length+' shifts staffed · synced to all devices', {icon:'doctor', color:'var(--accent)'});
}



let pvTimer=null, pvHide=null, pvPid=null, pvShown=false;
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
try{window.addEventListener('scroll',()=>{ if(pvShown) hidePreview(); }, true);
}catch(__e){window.__n333Skip&&__n333Skip(__e,13013)}
/* n93 — the hover card never gets stuck. Live updates redraw the table under the cursor, and Safari then skips the mouseout,
   so the card stayed up. Now: it only opens if the pointer is still on that patient when the 0.5 s delay ends, and any pointer
   move that is not over the card or that patient's row closes it; so does a click, Esc, switching view, or leaving the window. */
/* n333: Flow only */


/* n333: Flow only */
/* n333: Flow only */ /* n333: Flow only */
var _rsl=document.getElementById('rdSearchLuna'); try{if(_rsl) _rsl.onclick=()=>{var r=document.getElementById('rdSearch'); if(r) r.focus();};
}catch(__e){window.__n333Skip&&__n333Skip(__e,13038)}


try{(function(){
function attachCaret(si){
var bar=si?si.closest('.search-bar'):null; if(!si||!bar) return;
function updCaret(){
var active = si.matches(':focus') && si.value.length===0;
bar.classList.toggle('caret-active',active);
si.classList.toggle('custom-caret-active',active);
}
si.addEventListener('focus',updCaret);
si.addEventListener('blur',updCaret);
si.addEventListener('input',updCaret);
}
document.querySelectorAll('.search .search-input').forEach(attachCaret);
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,13041)}

/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
try{document.getElementById('shiftClose').onclick=closeShiftSetup;
}catch(__e){window.__n333Skip&&__n333Skip(__e,13059)}
try{document.getElementById('shiftScrim').onclick=closeShiftSetup;
}catch(__e){window.__n333Skip&&__n333Skip(__e,13060)}
try{document.getElementById('shiftCancel').onclick=closeShiftSetup;
}catch(__e){window.__n333Skip&&__n333Skip(__e,13061)}
try{document.getElementById('shiftSave').onclick=saveShiftSetup;
}catch(__e){window.__n333Skip&&__n333Skip(__e,13062)}
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */


try{FlowIntakeStore.onChange(function(){ try{ renderClientQueue(); renderAttention(); }catch(e){} });
}catch(__e){window.__n333Skip&&__n333Skip(__e,13072)}
/* n333: Flow only */
/* n333: Flow only */


try{[['apName',fmtTitleCase],['apOwner',fmtTitleCase],['apPhone',fmtPhone],['apAge',fmtAge]].forEach(([id,fn])=>{
const el=document.getElementById(id); if(!el) return;
el.addEventListener('blur',()=>{ if(!(id==='apAge'&&/^\d+$/.test(el.value.trim()))) el.value=fn(el.value); });
el.addEventListener('keydown',e=>{ if(e.key==='Enter'&&!(id==='apAge'&&/^\d+$/.test(el.value.trim()))) el.value=fn(el.value); });
});
}catch(__e){window.__n333Skip&&__n333Skip(__e,13077)}

try{(function(){
const el=document.getElementById('apWeight'), hint=document.getElementById('apWeightHint');
if(!el) return;
function normalize(){
const bareW=/^\d+(?:\.\d+)?$/.test(el.value.trim()), uW=document.querySelector('[data-unit-for="apWeight"] [aria-checked=true]');   /* PVX-N193 */
const res=parseWeightInput(bareW?el.value.trim()+' '+(uW?uW.getAttribute('data-u'):'kg'):el.value);
if(res.valid){ if(!bareW) el.value=res.display; apWeightKg=res.kg; if(hint) hint.classList.remove('show'); }
else if(res.empty){ apWeightKg=null; if(hint) hint.classList.remove('show'); }
else { apWeightKg=null; if(hint) hint.classList.add('show'); }
}
el.addEventListener('input',()=>{ if(hint && hint.classList.contains('show') && parseWeightInput(el.value).valid) hint.classList.remove('show'); });
el.addEventListener('blur', normalize);
el.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key==='Tab') normalize(); });
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,13083)}

/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
try{document.addEventListener('mousedown',e=>{ if(bcOpen && !e.target.closest('.bc-wrap')) breedClose(); });
}catch(__e){window.__n333Skip&&__n333Skip(__e,13111)}



/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
try{document.addEventListener('mousedown',e=>{ if(sxOpen && !e.target.closest('.bc-wrap')) sxClose(); });
}catch(__e){window.__n333Skip&&__n333Skip(__e,13118)}
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
try{(function(){var db=document.getElementById('dischargeBtn'); if(!db) return;
db.addEventListener('pointermove',function(e){ var r=db.getBoundingClientRect(); db.style.setProperty('--mx',(e.clientX-r.left)+'px'); db.style.setProperty('--my',(e.clientY-r.top)+'px'); });
db.addEventListener('pointerleave',function(){ db.style.setProperty('--mx','50%'); db.style.setProperty('--my','50%'); });
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,13140)}
try{(function(){var lb=document.getElementById('logoutBtn'); if(!lb) return;
lb.addEventListener('pointermove',function(e){ var r=lb.getBoundingClientRect(); lb.style.setProperty('--mx',((e.clientX-r.left)/r.width*100)+'%'); lb.style.setProperty('--my',((e.clientY-r.top)/r.height*100)+'%'); });
lb.addEventListener('pointerleave',function(){ lb.style.setProperty('--mx','50%'); lb.style.setProperty('--my','50%'); });
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,13144)}


let _dispBusy=false, _dispUndoTimer=null;
const DISP_ICON={
admit:'<path d="M14 21V4a1 1 0 0 0-1-1H6a1 1 0 0 0-1 1v17"/><path d="M3 21h16"/><circle cx="11" cy="12" r="1"/>',
discharge:'<path d="M3 8v10"/><path d="M3 12h15a3 3 0 0 1 3 3v3"/><path d="M3 18h18"/><circle cx="8" cy="9.5" r="1.6"/>',
euth:'<path d="M12 21s-7-4.35-7-10a7 7 0 0 1 14 0c0 5.65-7 10-7 10z"/>'
};
function dispFirstName(p){ return (p&&p.name)?String(p.name).split(' ')[0]:'Patient'; }
function captureDispSnap(p){ return {status:p.status,completed:p.completed,active:p.active,completedAt:p.completedAt,dischargedAt:p.dischargedAt,admittedAt:p.admittedAt,euthanizedAt:p.euthanizedAt,totalMin:p.totalMin,totalTimeInHospital:p.totalTimeInHospital,room:p.room,roomSince:p.roomSince,tlLen:(p.timeline?p.timeline.length:0)}; }
function restoreDispSnap(p,s){ p.status=s.status;p.completed=s.completed;p.active=s.active;p.completedAt=s.completedAt;p.dischargedAt=s.dischargedAt;p.admittedAt=s.admittedAt;p.euthanizedAt=s.euthanizedAt;p.totalMin=s.totalMin;p.totalTimeInHospital=s.totalTimeInHospital;p.room=s.room;p.roomSince=s.roomSince;if(p.timeline&&typeof s.tlLen==='number')p.timeline.length=s.tlLen; }
function renderDisposition(p){
const acts=document.getElementById('dispActions'), conf=document.getElementById('dispConfirm');
if(!acts||!conf) return;
if(conf){ conf.className='disp-confirm'; conf.innerHTML=''; }
acts.classList.remove('mutation-locked');
acts.querySelectorAll('.disposition-card').forEach(c=>c.classList.remove('processing','compress','errored'));
if(isCompleted(p)){
const map={ Admitted:['Admitted','Inpatient care active',DISP_ICON.admit],
Discharged:['Discharged','Visit completed',DISP_ICON.discharge],
Euthanized:['Visit closed','Recorded in Completed Today',DISP_ICON.euth],
Deceased:['Visit closed','Recorded in Completed Today',DISP_ICON.euth] };
const m=map[p.status]||map.Discharged;
acts.style.display='none';
conf.className='disp-confirm mounted';
conf.innerHTML='<div class="disp-terminal"><span class="dc-ic" aria-hidden="true"><svg viewBox="0 0 24 24">'+m[2]+'</svg></span><span class="dc-body"><span class="dc-title">'+m[0]+'</span><span class="dc-desc">'+m[1]+'</span></span></div>';
return;
}
acts.style.display='';
}
function openDispConfirm(kind){
const p=PATIENTS.find(x=>x.id===activePatient);
if(!p||_dispBusy||isCompleted(p)) return;
const acts=document.getElementById('dispActions'), conf=document.getElementById('dispConfirm');
acts.querySelectorAll('.disposition-card').forEach(c=>c.classList.add('compress'));
const isAdmit=kind==='admit', nm=dispFirstName(p);
const q=isAdmit?('Admit '+nm+'?'):('Discharge '+nm+'?');
const sub=isAdmit?('Move '+nm+' into inpatient care.'):('Complete '+nm+'’s active visit.');
const go=isAdmit?'Admit':'Discharge';
conf.className='disp-confirm mounted';
conf.innerHTML='<div class="confirmation '+(isAdmit?'from-admit':'from-discharge')+'" role="group" aria-label="'+q+'">'
+'<div class="cf-q">'+q+'</div><div class="cf-sub">'+sub+'</div>'
+'<div class="cf-row"><button type="button" class="cf-btn cancel" data-cf="cancel">Cancel</button>'
+'<button type="button" class="cf-btn go" data-cf="go" data-kind="'+kind+'">'+go+'</button></div></div>';
const surface=conf.querySelector('.confirmation'); if(surface) requestAnimationFrame(()=>surface.classList.add('open'));
const goBtn=conf.querySelector('.cf-btn.go'); if(goBtn) goBtn.focus();
}
function closeDispConfirm(){
const acts=document.getElementById('dispActions'), conf=document.getElementById('dispConfirm');
if(acts) acts.querySelectorAll('.disposition-card').forEach(c=>c.classList.remove('compress'));
if(conf){ conf.className='disp-confirm'; conf.innerHTML=''; }
}
function submitDisp(kind){
let p=PATIENTS.find(x=>x.id===activePatient);
if(!p||_dispBusy) return;
if(isCompleted(p)){ showDispConflict(p); return; }
const pid=p.id;
_dispBusy=true;
const acts=document.getElementById('dispActions'), conf=document.getElementById('dispConfirm');
acts.classList.add('mutation-locked');
const card=acts.querySelector('.disposition-card.'+kind); if(card) card.classList.add('processing');
conf.className='disp-confirm mounted';
conf.innerHTML='<div class="disp-terminal" aria-live="polite"><span class="dc-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/></svg></span><span class="dc-body"><span class="dc-title">'+(kind==='admit'?'Admitting…':'Discharging…')+'</span><span class="dc-desc">Saving to record</span></span></div>';
setTimeout(function(){
p=PATIENTS.find(x=>x.id===pid)||p;   /* n252: the board may have refreshed during "Admitting…" */
if(isCompleted(p)){ _dispBusy=false; showDispConflict(p); return; }
const snap=captureDispSnap(p);
let failed=false;
try{
completePatient(p, kind==='admit'?'Admitted':'Discharged');
if(p.timeline&&p.timeline.length){ const ev=p.timeline[p.timeline.length-1]; ev.meta=(ev.meta?ev.meta+' · ':'')+CURRENT_USER; }
}catch(e){ failed=true; }
setTimeout(function(){
_dispBusy=false;
p=PATIENTS.find(x=>x.id===pid)||p;   /* n252 */
const connBad=(typeof Backend!=='undefined'&&Backend&&Backend.conn==='error');
if(failed||connBad){ restoreDispSnap(p,snap); try{renderAll();}catch(_){}
if(activePatient===p.id) fillDrawer(p); showDispError(p,kind); return; }
if(activePatient===p.id) fillDrawer(p);
showUndo(p, kind, snap);
}, 360);
}, 430);
}
function showDispError(p,kind){
const acts=document.getElementById('dispActions'), conf=document.getElementById('dispConfirm');
if(acts){ acts.classList.remove('mutation-locked'); acts.style.display='';
acts.querySelectorAll('.disposition-card').forEach(c=>c.classList.remove('processing','compress'));
const card=acts.querySelector('.disposition-card.'+kind); if(card) card.classList.add('errored'); }
if(conf){ conf.className='disp-confirm mounted';
conf.innerHTML='<div class="disp-terminal" style="grid-template-columns:1fr" role="alert"><span class="dc-body"><span class="dc-title" style="color:rgba(232,152,146,.96)">'+(kind==='admit'?'Couldn’t admit · Try again':'Couldn’t discharge · Try again')+'</span><span class="dc-desc">No patient state was changed</span></span></div>'; }
}
function showDispConflict(p){
const acts=document.getElementById('dispActions'), conf=document.getElementById('dispConfirm');
if(acts){ acts.style.display='none'; acts.classList.remove('mutation-locked'); }
if(conf){ conf.className='disp-confirm mounted';
conf.innerHTML='<div class="disp-conflict" role="alert"><div class="cfl-t">Patient status changed</div><div class="cfl-s">This patient’s disposition was updated on another workstation.</div><button type="button" class="cf-btn go" data-cf="refresh">Refresh state</button></div>'; }
}
function showUndo(p, kind, snap){
const t=document.getElementById('undoToast'); if(!t) return;
clearTimeout(_dispUndoTimer);
const nm=dispFirstName(p), verb=(kind==='admit'?'admitted':kind==='euthanasia'?'· euthanasia recorded':kind==='died'?'· death recorded':'discharged');
t.innerHTML='<span class="ut-msg">'+nm+' '+verb+'</span><button type="button" class="ut-undo">Undo</button><span class="undo-progress" aria-hidden="true"></span>';
t.classList.remove('open'); void t.offsetWidth; t.classList.add('open');
const undoBtn=t.querySelector('.ut-undo');
if(undoBtn) undoBtn.onclick=function(){
clearTimeout(_dispUndoTimer); hideUndo();
p=(window.fvCurPatient?fvCurPatient(p):p);   /* n252 */
restoreDispSnap(p, snap);
try{ if(typeof rdOnFlowUndo==='function') rdOnFlowUndo(p); }catch(_){}
try{ renderAll(); }catch(_){}
if(activePatient===p.id) fillDrawer(p);
notify('Reverted', nm+' · disposition undone', {icon:'move', color:'var(--accent)'});
};
_dispUndoTimer=setTimeout(function(){ hideUndo(); }, 5000);
}
function hideUndo(){ const t=document.getElementById('undoToast'); if(!t) return; t.classList.remove('open');
setTimeout(function(){ if(!t.classList.contains('open')) t.innerHTML=''; }, 240); }
try{(function initDisposition(){
document.addEventListener('click', function(e){
if(!e.target||!e.target.closest) return;
const cf=e.target.closest('[data-cf]');
if(cf){ const a=cf.dataset.cf;
if(a==='cancel') closeDispConfirm();
else if(a==='go') submitDisp(cf.dataset.kind);
else if(a==='refresh'){ const p=PATIENTS.find(x=>x.id===activePatient); if(p) fillDrawer(p); }
return; }
const card=e.target.closest('.disposition-card');
if(card && card.closest('#dispActions') && !card.hasAttribute('disabled')){ openDispConfirm(card.dataset.disp); }
});
document.addEventListener('keydown', function(e){
if(e.key==='Escape'){ const conf=document.getElementById('dispConfirm');
if(conf && conf.querySelector('.confirmation')){ e.stopPropagation(); closeDispConfirm(); } }
}, true);
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,13265)}

 
function toggleDark(){document.body.classList.toggle('dark');


try{ if(window.__pvxPaintCanvas) window.__pvxPaintCanvas(document.body.classList.contains('dark')?'dark':'light'); }catch(e){}
try{ document.cookie ='pvx_theme='+(document.body.classList.contains('dark')?'dark':'light')+';domain=.pravix.app;path=/;max-age=31536000;SameSite=Lax'; }catch(e){}
if(!document.body.classList.contains('dark')){const m=document.getElementById('mesh');if(m)m.style.transform='none';}}
/* Clear only per-user clinical UI mirrors; keep theme/accessibility settings.
   The server remains authoritative for all medical records and handoff queues. */
function pvxClearPrivateLocalState(){
  try{
    var remove = ['pravix_client_intakes','pravix_intake_analytics','pvx:flow:where','pvx:kpi:v1','wd_trend_v1'];
    remove.forEach(function(k){localStorage.removeItem(k)});
    for(var i=localStorage.length-1;i>=0;i--){
      var k=localStorage.key(i);
      if(k && /^pravix:[^:]+:(?:rounds:(?:tomorrow|actor)|usdocstatus):/.test(k))
        localStorage.removeItem(k);
    }
  }catch(e){console.warn('[privacy] local cleanup unavailable');}
}
function logout(){
try{ ['unsubVisits','unsubPub','unsubShifts','unsubAlert','unsubMsgs','unsubPubLobby'].forEach(function(k){ if(Backend[k]){ try{ Backend[k](); }catch(e){} Backend[k]=null; } }); }catch(e){}
try{ if(AUTH) AUTH.signOut(); }catch(e){}
pvxClearPrivateLocalState();
PATIENTS=[]; try{ if(typeof renderAll==='function') renderAll(); }catch(e){}
try{ showLogin(); }catch(e){} toast('Signed out');
}

 
/* n333: Flow only */
let searchHl=-1, searchFlat=[];
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */
 
var activeSearchWrap=null;
try{document.querySelectorAll('.search .search-input').forEach(function(inp){ inp.addEventListener('focus',function(){ activeSearchWrap=inp.closest('.search-wrap'); }); });
}catch(__e){window.__n333Skip&&__n333Skip(__e,13370)}
/* n333: Flow only */
/* n333: Flow only */ /* n333: Flow only */


try{(function(){
var r=document.getElementById('rdSearch'); if(!r) return;   /* PVX-N212: Rounds' search filters the census only; Return opens the first match */
r.addEventListener('keydown',function(e){
if(e.key==='Enter'&&!e.isComposing){ var row=[].slice.call(document.querySelectorAll('.rd-row[data-pid]')).filter(function(x){ return x.offsetParent!==null; })[0];
  if(row){ e.preventDefault(); var pid=row.getAttribute('data-pid'); if(typeof rdExpanded==='undefined'||rdExpanded!==pid) rdHandleAct('toggle',row.querySelector('.rd-rowmain')||row); else row.scrollIntoView({block:'nearest'}); } }
});
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,13375)}
/* n333: Flow only */

 
try{(function initAmbient(){
const stage=document.getElementById('stage'), mesh=document.getElementById('mesh');
if(stage&&mesh) stage.addEventListener('scroll',()=>{
mesh.style.transform = document.body.classList.contains('dark') ?`translateY(${stage.scrollTop*-0.03}px)`:'none';
}, {passive:true});
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,13388)}


let _lastMin=-1;
try{setInterval(()=>{
now.setTime(Date.now());   /* flow-fixes-oct6: the real time, so a missed tick is never lost */
if(currentApp==='flow'&&currentView==='dashboard'){renderKPIs();}
if(currentApp==='flow'&&currentView==='client'){ updateClientClock(); }
const mins=Math.floor(now.getTime()/60000);
if(mins!==_lastMin){
_lastMin=mins;
try{ updateDashDate(); }catch(e){}
if(currentApp==='flow'&&currentView==='dashboard') renderOps();
if(currentView==='rooms') renderRooms();
if(currentApp==='ultrasound') renderUltrasound();
if(currentApp==='rounds') renderRounds();
if(currentApp==='flow'&&currentView==='client') renderClient();
}
},1000);
}catch(__e){window.__n333Skip&&__n333Skip(__e,13397)}


function updateDashDate(){ const el=document.getElementById('dashDate'); if(!el) return; const d=new Date();
el.innerHTML=(d.toLocaleDateString('en-US',{weekday:'long'}) +', ').toUpperCase()
+'<span class="dd-md" style="font-weight:var(--weight-bold)">'+ d.toLocaleDateString('en-US',{month:'long',day:'numeric'}).toUpperCase() +'</span>'
+' • HOSPITAL OPERATIONS'; }
try{updateDashDate();
}catch(__e){window.__n333Skip&&__n333Skip(__e,13418)}









 


const RD_SERVICES=[
{key:'ecc',    label:'Emergency & Critical Care'},
{key:'im',     label:'Internal Medicine'},
{key:'neuro',  label:'Neurology'},
{key:'onco',   label:'Oncology'},
{key:'surgery',label:'Surgery'}
];
function rdSvc(key){ return RD_SERVICES.find(s=>s.key===key) || RD_SERVICES[0]; }



const RD_LOCATIONS=['ICU','Wards','Isolation'];

const RD_ACUITY={
critical: {label:'Critical',        color:'var(--priority-p1)'},
attention:{label:'Attention',       color:'var(--amber)'},
stable:   {label:'Stable',          color:'#4F9AD6'},
discharge:{label:'Discharge ready', color:'var(--s-admitted)'}
};


 
const RD_ADMIT_TYPES={clinical:'Clinical',medboard:'Med board',boarding:'Boarding',shelter:'Shelter / ACO'};


const RD_SERIES_META={pcv:{label:'PCV/TS',pair:true},na:{label:'Na'},k:{label:'K'},bg:{label:'BG'},bp:{label:'BP'},o2:{label:'O₂',unit:'%'},lac:{label:'Lac'},temp:{label:'Temp'},hr:{label:'HR'},rr:{label:'RR'}};
 



 





 
function rdId(){ return'r'+Date.now().toString(36)+Math.random().toString(36).slice(2,6); }
function rdIso(d){ return (d instanceof Date? d : new Date(d)).toISOString(); }
function rdDate(v){ return v ? (v instanceof Date? v : new Date(v)) : null; }
/* PVX-N143-RD (RD-04): hospital-time clock, the day when it isn't today, the zone when this device is elsewhere */
function rdTZ(){ try{ return HOSP_TZ||'America/New_York'; }catch(e){ return 'America/New_York'; } }
const _rdF={}; function rdFmt(k,o){ const z=rdTZ(), key=k+'|'+z; return _rdF[key]||(_rdF[key]=new Intl.DateTimeFormat('en-US',Object.assign({timeZone:z},o))); }
function rdClock(d){ try{ return rdFmt('clock',{hour:'numeric',minute:'2-digit'}).format(d).replace(/\u202f/g,' '); }catch(e){ return fmtTime(d); } }
let _rdLocalTz=null; function rdTzTag(d){ try{ if(_rdLocalTz==null) _rdLocalTz=Intl.DateTimeFormat().resolvedOptions().timeZone; if(_rdLocalTz===rdTZ()) return ''; const p=rdFmt('zone',{timeZoneName:'short'}).formatToParts(d).find(x=>x.type==='timeZoneName'); return p?' '+p.value.replace(/^E[DS]T$/,'ET'):''; }catch(e){ return ''; } }
function rdDaysAgo(d){ try{ return Math.round((Date.parse(_hospDayKey(new Date()))-Date.parse(_hospDayKey(d)))/864e5); }catch(e){ return 0; } }
function rdDayWord(d){ const n=rdDaysAgo(d); if(n===0) return 'today'; if(n===1) return 'yesterday'; if(n===-1) return 'tomorrow';
  return rdFmt('md',{month:'short',day:'numeric'}).format(d); }
function rdT(v){ const d=rdDate(v); if(!d) return '—'; const n=rdDaysAgo(d); return rdClock(d)+rdTzTag(d)+(n===0?'':' '+rdDayWord(d)); }

 


function rdDayKey(v){ return _hospDayKey(rdDate(v)||new Date()); }
function rdEsc(s){ return String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])); }

function rdDayNum(p){ const r=p.rounds; if(!r||!r.admittedAt) return 1;
const a=new Date(rdDayKey(r.admittedAt)+'T00:00:00'), b=new Date(rdDayKey(new Date())+'T00:00:00');
return Math.max(1, Math.round((b-a)/86400000)+1); }
function rdCap(s){ s=String(s||'').trim(); return s? s.charAt(0).toUpperCase()+s.slice(1) : s; }
function rdFullName(p){ return (p.name+' '+(p.last||'')).trim(); }




const RD_ACTOR_KEY='pravix:'+TENANT_ID+':rounds:actor:v1';
let rdActorId=null; 
function rdAllDoctors(){
const seen={}, out=[];
DOCTORS.concat(IM_DOCTORS).forEach(d=>{ if(!seen[d.id]){ seen[d.id]=1; out.push(d); } });
return out;
}
function rdActor(){ return rdAllDoctors().find(d=>d.id===rdActorId)||null; }
function rdActorName(){ const d=rdActor(); return d? drName(d.name) : CURRENT_USER; }



const RD_QUEUE_KEY='pravix:'+TENANT_ID+':rounds:tomorrow:v1';

let rdQueues={recheck:[],dropoff:[],opus:[]};

function rdSaveQueues(){ try{ localStorage.setItem(RD_QUEUE_KEY,JSON.stringify(rdQueues)); }catch(e){} }


 
function rdShiftAuto(d){ const h=(d||new Date()).getHours(); return (h>=5&&h<13)?'morning':(h>=13&&h<21)?'evening':'overnight'; }
let rdShift=rdShiftAuto(), rdShiftSeen=rdShift;
/* Oct 2026 — the rounds day starts at 5 AM, so the overnight shift's reviews, done tasks and "ended today" stay put at midnight.
   The shift follows the clock: a shift picked by hand holds until the next shift starts. */
function rdRoundsDay(v){ const d=rdDate(v)||new Date(); return _hospDayKey(new Date(d.getTime()-5*3600000)); }
function rdReviewKey(){ return rdRoundsDay(new Date())+':'+rdShift; }

function rdReviewed(p){ const r=p.rounds; return (r&&r.review&&r.review[rdReviewKey()])||null; }

 
function rdAudit(p,what){
const r=p.rounds; if(!r) return;
r.audit=(r.audit||[]).concat([{at:rdIso(new Date()),by:rdActorName(),what:what}]).slice(-200);
}

function rdTouch(p,what,skipSnapshot){
if(p&&what) rdAudit(p,what);
if(p&&p.rounds&&!skipSnapshot) rdSnapshotToday(p);
window.__rdWaitSince=Date.now(); if(typeof rdSaveState==='function') rdSaveState('saving');   /* PVX-N148: "Saved" waits for the server (see pvx:persist) */
renderAll();
}

 
function rdNorm(r){
if(!r) return null;
const iso=v=>{ if(!v) return null; try{ return (v instanceof Date)? v.toISOString() : String(v); }catch(e){ return null; } };
return {
admittedAt:iso(r.admittedAt), admittedBy:r.admittedBy||null, admittedById:r.admittedById||null,
enrolledBy:r.enrolledBy||null, admittingService:r.admittingService||null,
service:r.service||'ecc', location:r.location||null, locSheet:r.locSheet||null,
acuity:r.acuity||'stable', newAdmit:!!r.newAdmit, rank:(typeof r.rank==='number'&&isFinite(r.rank))?r.rank:null, rankSec:(typeof r.rankSec==='string'&&r.rankSec)?r.rankSec:null,
admitType:RD_ADMIT_TYPES[r.admitType]?r.admitType:'clinical',
assessment:r.assessment||'',
clientId:r.clientId?String(r.clientId):null, petId:(r.petId||r.employeeId)?String(r.petId||r.employeeId):null,


care:(r.care||[]).map(c=>({id:c.id||rdId(),docId:c.docId||null,name:c.name||'',at:iso(c.at),by:c.by||null})),


next:r.next&&r.next.docId?{docId:r.next.docId,name:r.next.name||null,at:iso(r.next.at),by:r.next.by||null}:null,
problems:(r.problems||[]).map(x=>({id:x.id||rdId(),label:x.label||'',active:x.active!==false,resolvedAt:iso(x.resolvedAt)})),
events:(r.events||[]).map(x=>({id:x.id||rdId(),at:iso(x.at),text:x.text||'',by:x.by||null,kind:x.kind||'clinical'})),
diagnostics:(r.diagnostics||[]).map(x=>({id:x.id||rdId(),name:x.name||'',result:x.result||'',status:x.status||'pending',at:iso(x.at),due:x.due||null,discussed:!!x.discussed,createdAt:iso(x.createdAt)})),
treatments:(r.treatments||[]).map(x=>Object.assign({id:x.id||rdId(),name:x.name||'',detail:x.detail||''},x.oid?{oid:String(x.oid)}:{},x.g?{g:String(x.g),main:x.main||'',kg:x.kg||'',sub:x.sub||''}:{})),   /* oid: the sheet order it mirrors (n116) */
tasks:(r.tasks||[]).map(x=>({id:x.id||rdId(),label:x.label||'',due:x.due||null,assignee:x.assignee||null,status:x.status||'pending',doneAt:iso(x.doneAt),doneBy:x.doneBy||null,urgent:!!x.urgent,createdAt:iso(x.createdAt)})),
contingencies:(r.contingencies||[]).map(c=>({id:c.id||rdId(),trigger:c.trigger||'',action:c.action||'',active:c.active!==false,by:c.by||null,at:iso(c.at)})),
flags:(r.flags||[]).map(f=>({id:f.id||rdId(),label:f.label||'',kind:f.kind||'safety'})),
series:(function(){ const src=r.series||{}, out={}; Object.keys(src).forEach(k=>{ if(!RD_SERIES_META[k]) return;
out[k]=(src[k]||[]).map(pt=>({at:iso(pt.at),v:(pt.v==null?null:+pt.v),v2:(pt.v2==null?null:+pt.v2)})); }); return out; })(),
auth:r.auth?{
hours:(r.auth.hours||[]).map(x=>({h:(+x.h||0),at:iso(x.at),by:x.by||null})),
estimate:(r.auth.estimate==null?null:+r.auth.estimate), estimateLow:(r.auth.estimateLow==null?null:+r.auth.estimateLow), deposited:(r.auth.deposited==null?null:+r.auth.deposited), bill:(r.auth.bill==null?null:+r.auth.bill),
cubexDob:!!r.auth.cubexDob,
payers:(r.auth.payers||[]).map(String),
approvals:(r.auth.approvals||[]).map(a=>({id:a.id||rdId(),amount:(a.amount==null?null:+a.amount),scope:a.scope||'',method:a.method||'verbal',by:a.by||null,at:iso(a.at)}))
}:null,
usSyncedAt:r.usSyncedAt?String(r.usSyncedAt):null,
comms:r.comms?{lastAt:iso(r.comms.lastAt),lastBy:r.comms.lastBy||null,next:r.comms.next||null,intervalH:(typeof r.comms.intervalH==='number'?r.comms.intervalH:12),
window:r.comms.window||null,channel:r.comms.channel||null,translator:r.comms.translator||null}:{lastAt:null,lastBy:null,next:null,intervalH:12,window:null,channel:null,translator:null},
discharge:r.discharge?{likely:r.discharge.likely||'not_today',checklist:Array.isArray(r.discharge.checklist)?r.discharge.checklist.map(c=>({id:c.id||rdId(),label:c.label||'',done:!!c.done})):null}:{likely:'not_today',checklist:null},
summary:r.summary?{text:r.summary.text||'',generatedAt:iso(r.summary.generatedAt),edited:!!r.summary.edited,accepted:!!r.summary.accepted}:null,
review:r.review||{},
lastReviewSnapshot:r.lastReviewSnapshot||null,
snapshots:r.snapshots||{},
handoff:r.handoff?{note:r.handoff.note||'',preparedAt:iso(r.handoff.preparedAt),preparedBy:r.handoff.preparedBy||null,reviewedBy:r.handoff.reviewedBy||null,reviewedAt:iso(r.handoff.reviewedAt)}:null,
financial:r.financial?{estimate:(r.financial.estimate==null?null:r.financial.estimate),deposited:(r.financial.deposited==null?null:r.financial.deposited),bill:(r.financial.bill==null?null:r.financial.bill)}:null,
outcome:r.outcome?{type:r.outcome.type,at:iso(r.outcome.at),by:r.outcome.by||null}:null,
audit:(r.audit||[]).slice(-200).map(a=>({at:iso(a.at),by:a.by||'',what:a.what||''}))
};
}
function rdToDb(r){ return rdNorm(r); }
function rdToApp(r){ return rdNorm(r); }



function rdActive(){
return PATIENTS.filter(p=>(p.status==='Admitted'||p.status==='Hospitalized')&& p.rounds && !p.rounds.outcome)
.sort((a,b)=>rdDate(b.rounds.admittedAt)-rdDate(a.rounds.admittedAt));
}
function rdCensus(){ return rdActive().filter(p=>(p.rounds.admitType||'clinical')==='clinical'); }


function rdPendingItems(p){
const r=p.rounds, out=[];
(r.diagnostics||[]).forEach(d=>{ if(d.status==='pending') out.push({kind:'diag',id:d.id,label:d.name,due:d.due||'Pending result'}); });
(r.tasks||[]).forEach(t=>{ if(t.status!=='done') out.push({kind:'task',id:t.id,label:t.label,due:t.due||'',urgent:t.urgent,assignee:t.assignee}); });
return out;
}
function rdOwnerDue(p){
const c=p.rounds.comms||{}; const hrs=(typeof c.intervalH==='number'?c.intervalH:12);
const ref=rdDate(c.lastAt)||rdDate(p.rounds.admittedAt); if(!ref) return null;
const over=(Date.now()-ref.getTime())/3600000 - hrs;
return over>0 ? fmtWait(Math.round(over*60)) : null;
}
function rdLikely(p){ const d=p.rounds.discharge||{}; return d.likely==='likely'||d.likely==='possible'; }





function rdDoc(id){ if(!id||id==='unassigned') return null; return rdAllDoctors().find(d=>d.id===id)||null; }
function rdDocShort(id){ const d=rdDoc(id); return d?drName(d.name):null; }
function rdCareList(p){ return (p.rounds&&p.rounds.care)||[]; }
function rdCareCurrent(p){ const c=rdCareList(p); return c.length?c[c.length-1]:null; }

function rdCareName(entry){ if(!entry) return null;
if(entry.docId){ const n=rdDocShort(entry.docId); if(n) return n; }
return entry.name||null; }



 



function rdCurrentDocId(p){
if(p.doctor&&p.doctor!=='unassigned') return p.doctor;
const c=rdCareCurrent(p); return c?c.docId:null;
}
function rdCurrentDocName(p){
const id=rdCurrentDocId(p); if(id) return rdDocShort(id);
const c=rdCareCurrent(p); return c?rdCareName(c):null;
}
 
function rdNextDocId(p){ const n=p.rounds&&p.rounds.next; return n?n.docId:null; }
function rdNextDocName(p){ const id=rdNextDocId(p); if(!id) return null;
return rdDocShort(id)||((p.rounds.next||{}).name||null); }










function rdAuth(p){
const r=p.rounds;
if(!r.auth){
r.auth={hours:[],
estimate:(r.financial&&r.financial.estimate!=null)?r.financial.estimate:null,
deposited:(r.financial&&r.financial.deposited!=null)?r.financial.deposited:null,
bill:null,cubexDob:false,payers:[],approvals:[]};
}
return r.auth;
}


function rdAuthRead(p){ return (p&&p.rounds&&p.rounds.auth)||null; }
function rdAuthHours(p){ const a=rdAuthRead(p); return a?(a.hours||[]).reduce((s,x)=>s+(+x.h||0),0):0; }







var RD_AUTH_SOON_H=12;   /* flow-round2-oct6: one "expiring" cutoff for the panel, the chips, the summary and the handoff */

function rdAuthState(p){
const total=rdAuthHours(p); if(!total) return null;
const elapsed=(Date.now()-rdDate(p.rounds.admittedAt).getTime())/3600000;
const remaining=total-elapsed;
return {total:total,elapsed:elapsed,remaining:remaining,status:remaining<0?'over':(remaining<=RD_AUTH_SOON_H?'expiring':'ok')};
}






 
function rdSeriesAdd(p,key,v,v2){
const r=p.rounds; r.series=r.series||{};
(r.series[key]=r.series[key]||[]).push({at:rdIso(new Date()),v:(v==null?null:+v),v2:(v2==null?null:+v2)});
if(r.series[key].length>40) r.series[key]=r.series[key].slice(-40);
}




function rdDefaultService(p){
if(p.doctor && p.doctor!=='unassigned'&& IM_DOCTORS.some(d=>d.id===p.doctor)) return'im';
return'ecc';
}
function rdNormLoc(raw){


const t=String(raw||'').trim();
if(/^iso/i.test(t)) return'Isolation';
if(/^ward/i.test(t)) return'Wards';
if(/^icu/i.test(t)) return'ICU';
return RD_LOCATIONS.indexOf(t)>=0 ? t :'';
}
function rdDefaultLocation(p){
return rdNormLoc((p.rounds&&p.rounds.location)||p.room||'');
}
function rdSeedProblems(p){
const seen={};
return (p.reasonProblems||[]).filter(pr=>pr&&pr.label).map(pr=>{
const label=rdCap(pr.label); if(seen[label.toLowerCase()]) return null; seen[label.toLowerCase()]=1;
return {id:rdId(),label:label,active:true,resolvedAt:null};
}).filter(Boolean);
}
function rdSeedDiagnostics(p){
const out=[];
const u=p.ultrasound;
if(u&&u.status){
if(u.requestStatus==='completed'||u.completedAt){
out.push({id:rdId(),name:u.study||'Abdominal Ultrasound',result:u.preliminaryFindings||'Completed',status:'completed',at:rdIso(u.completedAt||new Date()),due:null});
}else if(u.status==='requested'||u.requestStatus){
out.push({id:rdId(),name:u.study||'Abdominal Ultrasound',result:'',status:'pending',at:null,due:'Requested in Flow'});
}
}
return out;
}
function rdEnroll(p){
const at=new Date();
if(p.rounds && !p.rounds.outcome){
 
p.rounds.location=rdDefaultLocation(p);
rdAudit(p,'Reconnected to active admission');
return;
}
const svc=rdDefaultService(p);
const admitDoc=(p.doctor&&p.doctor!=='unassigned')?rdDocShort(p.doctor):null;
p.rounds=rdNorm({
admittedAt:rdIso(at),
admittedBy:admitDoc, admittedById:(p.doctor&&p.doctor!=='unassigned')?p.doctor:null,
enrolledBy:CURRENT_USER,
admittingService:svc, service:svc,
location:rdDefaultLocation(p),
acuity:p.prio===1?'critical':(p.prio===2?'attention':'stable'),
newAdmit:true,
problems:rdSeedProblems(p),
events:[], diagnostics:rdSeedDiagnostics(p), treatments:[], tasks:[],
comms:{lastAt:null,lastBy:null,next:null,intervalH:12},
discharge:{likely:'not_today',checklist:null},
summary:null, review:{}, lastReviewSnapshot:null, snapshots:{},
handoff:null, financial:null, outcome:null,
care:(p.doctor&&p.doctor!=='unassigned')?[{id:rdId(),docId:p.doctor,name:rdDocShort(p.doctor),at:rdIso(at),by:CURRENT_USER}]:[],
audit:[{at:rdIso(at),by:CURRENT_USER,what:'Enrolled in Rounds from Flow'}]
});
try{ if(typeof fvRoundsPrefill==='function') fvRoundsPrefill(p,at); }catch(e){ console.warn('[rounds prefill]',e); }
p.timeline.push({label:'Enrolled in Rounds', at:at, meta:rdSvc(svc).label});
try{ notify('Added to Rounds', rdEsc(rdFullName(p))+' · New Admit · '+rdSvc(svc).label, {icon:'info', color:'var(--accent)'}); }catch(e){}
}
function rdOnFlowComplete(p, finalStatus){
if(finalStatus==='Admitted'){ rdEnroll(p); return; }
if(p.rounds && !p.rounds.outcome){
 
const type=(finalStatus==='Euthanized'||finalStatus==='Deceased')?finalStatus:'Discharged';
p.rounds.outcome={type:type,at:rdIso(new Date()),by:CURRENT_USER};
rdSnapshotToday(p);
rdAudit(p,'Admission closed from Flow · '+type);
}
}
function rdSetOutcome(p,type){
showConfirm('Mark '+rdFullName(p)+' as '+type.toLowerCase()+'?','Mark '+type.toLowerCase(), ()=>{
p.rounds.outcome={type:type,at:rdIso(new Date()),by:rdActorName()};
p.timeline.push({label:type, at:new Date(), meta:'Rounds · '+rdActorName()});
rdSnapshotToday(p);
rdExpanded=null;
rdTouch(p,'Admission ended · '+type);
if(p.status==='Hospitalized'&&!p.completed){ try{ completePatient(p, (type==='Euthanized'||type==='Deceased')?type:'Discharged'); }catch(e){} }   /* a direct admit leaves Flow too */
}, {sub:'The admission closes and moves to the Rounds archive. The full record is preserved.'});
}


function rdSetAcuity(p,a){
if(p.rounds.acuity===a) return;
p.rounds.acuity=a;
rdTouch(p,'Acuity → '+RD_ACUITY[a].label);
}

 
function rdSnapState(p){
const r=p.rounds;
return {
at:rdIso(new Date()),
day:rdDayNum(p),
service:r.service, location:r.location, acuity:r.acuity,
problems:(r.problems||[]).filter(x=>x.active!==false).map(x=>x.label),
diag:(r.diagnostics||[]).reduce((m,d)=>{ m[d.name]=(d.status||'pending')+(d.result?(' | '+d.result):''); return m; },{}),
tx:(r.treatments||[]).map(t=>t.name+(t.detail?(' — '+t.detail):'')),
tasksOpen:(r.tasks||[]).filter(t=>t.status!=='done').map(t=>t.label),
tasksDone:(r.tasks||[]).filter(t=>t.status==='done').map(t=>t.id),
eventCount:(r.events||[]).length,
commLastAt:(r.comms&&r.comms.lastAt)||null,
summary:(r.summary&&r.summary.text)||'',
admitType:r.admitType||'clinical',
flags:(r.flags||[]).map(f=>f.label),
careIds:(r.care||[]).map(c=>c.id),
nextDocId:(r.next&&r.next.docId)||null,
contIds:(r.contingencies||[]).map(c=>c.id),
authTotal:rdAuthHours(p),
seriesLast:(function(){ const out={}; const s=r.series||{}; Object.keys(s).forEach(k=>{ const a=s[k]; if(a&&a.length) out[k]=a[a.length-1].at; }); return out; })()
};
}
function rdSnapshotToday(p){
const r=p.rounds; if(!r) return;
r.snapshots=r.snapshots||{};
r.snapshots[rdDayKey(new Date())]=rdSnapState(p);
}


 


 



 
function rdParseTime(text){
let at=null, rest=text;
let m=rest.match(/\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
if(!m) m=rest.match(/\b(?:at\s+)(\d{1,2})(?::(\d{2}))?\b/);
if(m){
let h=parseInt(m[1],10)%12; const min=m[2]?parseInt(m[2],10):0;
const ap=(m[3]||'').toLowerCase();
if(ap==='pm') h+=12;
if(!ap && parseInt(m[1],10)>=13) h=parseInt(m[1],10);
const d=new Date(); d.setHours(h,min,0,0);
if(d.getTime()>Date.now()+5*60000) d.setDate(d.getDate()-1); 
at=d; rest=(rest.slice(0,m.index)+rest.slice(m.index+m[0].length)).replace(/\s{2,}/g,' ').trim();
}
return {at:at, rest:rest, dueText:m? m[0].replace(/^at\s+/i,'').toUpperCase().replace(/\s+/g,' ') : null};
}
function rdParseQuick(p, raw){
const text=String(raw||'').trim(); if(!text) return null;
const low=text.toLowerCase();
 
let cm=text.match(/^if\s+(.+)$/i);
if(cm){
const parts=cm[1].split(/\s*(?:→|->|—>|,?\s*then\s+|:)\s*/);
if(parts.length>=2&&parts[1].trim()){
const trig=rdCap(parts[0].trim()), act=rdCap(parts.slice(1).join(' — ').trim());
return {kind:'cont',title:'Contingency',preview:'IF '+trig+' → '+act,
apply:function(){ p.rounds.contingencies.push({id:rdId(),trigger:trig,action:act,active:true,by:rdActorName(),at:rdIso(new Date())}); rdTouch(p,'Contingency · if '+trig); }};
}
}
 
cm=low.match(/^flag[:\s]+(.+)$/);
if(cm){ const label=rdCap(cm[1]);
return {kind:'flag',title:'Safety Flag',preview:label,
apply:function(){ p.rounds.flags.push({id:rdId(),label:label,kind:'safety'}); rdTouch(p,'Flag added · '+label); }}; }
 
cm=text.match(/^incident[:\s]+(.+)$/i);
if(cm){ const t=rdCap(cm[1]);
return {kind:'incident',title:'Incident',preview:t,
apply:function(){ p.rounds.events.push({id:rdId(),at:rdIso(new Date()),text:t,by:rdActorName(),kind:'incident'});
p.rounds.tasks.push({id:rdId(),label:'Disclose incident to owner',due:null,assignee:null,status:'pending',doneAt:null,urgent:true,createdAt:rdIso(new Date())});
rdTouch(p,'Incident recorded'); }}; }
 
cm=low.match(/^(pcv\/?ts|pcv|na|k|bg|glu|bp|o2|lac|temp|hr|rr)\s*[:\s]\s*([\d.]+)(?:\s*\/\s*([\d.]+))?\s*%?$/);
if(cm){
let key=cm[1].replace('/','').replace('pcvts','pcv'); if(key==='glu') key='bg';
if(RD_SERIES_META[key]){
const v=parseFloat(cm[2]), v2=cm[3]!=null?parseFloat(cm[3]):null;
const m=RD_SERIES_META[key];
return {kind:'series',title:'Trend',preview:m.label+' '+(v2!=null?(v+'/'+v2):v)+(m.unit||''),
apply:function(){ rdSeriesAdd(p,key,v,v2); rdTouch(p,'Trend · '+m.label); }};
}
}
 
if(/^owner\b/.test(low)||/\bowner (update|call)\b/.test(low)){
const next=rdCap(text.replace(/^owner\s*(update|call)?\s*/i,'').trim())||'Update owner';
return {kind:'comm',title:'Communication',preview:'Owner update · '+next,
apply:function(){ p.rounds.comms.next=next; rdTouch(p,'Owner plan · '+next); }};
}
 
let m=low.match(/^(?:add\s+)?problem[:\s]+(.+)$/);
if(m){ const label=rdCap(m[1]);
return {kind:'problem',title:'Active Problem',preview:label,
apply:function(){ p.rounds.problems.push({id:rdId(),label:label,active:true,resolvedAt:null}); rdTouch(p,'Problem added · '+label); }}; }
 
m=low.match(/^(?:tx|treatment|start)[:\s]+(.+)$/);
if(m){ const t=rdCap(m[1]);
return {kind:'tx',title:'Treatment',preview:t,
apply:function(){ const parts=t.split(/\s[-–—]\s|,\s*/); p.rounds.treatments.push({id:rdId(),name:parts[0],detail:parts.slice(1).join(', ')}); rdTouch(p,'Treatment added · '+parts[0]); }}; }
 
if(/^(repeat|recheck|check|give|transition|call|schedule|walk|feed|d\/c|discontinue|remove|pull|start)\b/.test(low)){
const pt=rdParseTime(text);
const label=rdCap(pt.rest);
const due=pt.at? fmtTime(pt.at) : (pt.dueText||null);
return {kind:'task',title:'Task',preview:label+(due?(' · '+due):''),
apply:function(){ p.rounds.tasks.push({id:rdId(),label:label,due:due,assignee:null,status:'pending',doneAt:null,urgent:false}); rdTouch(p,'Task added · '+label); }}; }
 
m=low.match(/^(?:dx|diagnostic|order)[:\s]+(.+)$/);
if(m){ const nm=rdCap(m[1]);
return {kind:'diag',title:'Diagnostic',preview:nm+' · Pending',
apply:function(){ p.rounds.diagnostics.push({id:rdId(),name:nm,result:'',status:'pending',at:null,due:null}); rdTouch(p,'Diagnostic ordered · '+nm); }}; }
 
const pt=rdParseTime(text);
const evText=rdCap(pt.rest);
const at=pt.at||new Date();
return {kind:'event',title:'Event',preview:evText+' · '+fmtTime(at),
apply:function(){ p.rounds.events.push({id:rdId(),at:rdIso(at),text:evText,by:rdActorName(),kind:'clinical'}); rdTouch(p,'Event · '+evText); }};
}

 
function rdMarkReviewed(p){
const r=p.rounds;
r.review=r.review||{};
r.review[rdReviewKey()]={by:rdActorName(),at:rdIso(new Date())};
r.lastReviewSnapshot=rdSnapState(p);
if(r.newAdmit){ r.newAdmit=false; }
rdSnapshotToday(p);
rdTouch(p,'Rounds reviewed · '+rdShift,true);
}



 
let rdKpiFilter=null; 
let rdSvcFilter='all'; 
let rdQuery='';

let rdModeOpen=false, rdModeIdx=0, rdModeDetail=false;


 






 
function rdMatchesQuery(p,q){
if(!q) return true;
const r=p.rounds;
const hay=[rdFullName(p),p.owner,p.hid,p.id,p.species,p.breed,r.location,rdSvc(r.service).label,
rdCurrentDocName(p)||'', rdNextDocName(p)||'',
(r.problems||[]).map(x=>x.label).join(' '),(r.assessment||'')].join(' ').toLowerCase();
return hay.indexOf(q)>=0;
}
function rdFiltered(){
const q=rdQuery.trim().toLowerCase();
return rdCensus().filter(p=>{
if(!rdMatchesQuery(p,q)) return false;
if(rdSvcFilter==='new'&&!p.rounds.newAdmit) return false;
if(rdSvcFilter!=='all'&&rdSvcFilter!=='new'&&p.rounds.service!==rdSvcFilter) return false;
if(rdKpiFilter==='critical'&&p.rounds.acuity!=='critical') return false;
if(rdKpiFilter==='new'&&!p.rounds.newAdmit) return false;
if(rdKpiFilter==='pending'&&!rdPendingItems(p).length) return false;
if(rdKpiFilter==='discharge'&&!rdLikely(p)) return false;
if(rdKpiFilter==='owner'&&!rdOwnerDue(p)) return false;
if(rdKpiFilter==='review'&&rdReviewed(p)) return false;
if(rdKpiFilter==='auth'){ const a=rdAuthState(p); if(!a||a.status==='ok') return false; }
return true;
});
}

 


 





 


 


 












 


 
/* n117 — Rounds treatments: the sheet's orders as a plan (fluids & CRIs → meds → care), the dose you'd say first, mg/kg light on the right */


/* RD-01 n133: section add-fields are named by their action and patient, not by the example text */




 


 


 




 

/* ═════════ ROUNDS ORDER — drag patients into the order you round on them (Oct 2026) ═════════
   Each section (New Admits, then each department) lists its patients in p.rounds.rank order — the team's order, saved for
   everyone, with the section it was set in (p.rounds.rankSec): a rank from another section doesn't count. Patients not placed
   yet come first, newest first (a transfer into a section is seen, then placed). The grip at a
   row's left edge drags it within its section (mouse, pen or touch); arrow keys on the grip move it one place; Esc cancels.
   Start Rounds walks the same order. Off while searching or filtering by a count (that would order a subset). */
function rdRankOf(p,sec){ const r=p.rounds; return (r.rank!=null&&r.rankSec===sec)?r.rank:null; }   /* a rank only counts in the section it was set in */
function rdRankCmp(a,b,sec){ const x=rdRankOf(a,sec), y=rdRankOf(b,sec); if(x==null&&y==null) return 0; if(x==null) return -1; if(y==null) return 1; return x-y; }
function rdGroupsOf(list){
const groups=[];
const newAdmits=list.filter(p=>p.rounds.newAdmit);
if(rdSvcFilter==='all'&&!rdKpiFilter&&newAdmits.length) groups.push({key:'new',label:'New Admits',list:newAdmits,cls:'sec-new'});
RD_SERVICES.forEach(s=>{
const l=list.filter(p=>p.rounds.service===s.key&&!(groups.length&&groups[0].key==='new'&&p.rounds.newAdmit));
if(l.length) groups.push({key:s.key,label:s.label,list:l});
});
groups.forEach(g=>{ g.list=g.list.slice().sort((a,b)=>rdRankCmp(a,b,g.key)); });   /* stable: the unplaced keep newest-first */
return groups;
}








   /* a save that arrived during a press shows now (after the click) */
/* start: the grip (keyboard users, or anyone who finds it) lifts at once; the row itself lifts once a mouse or pen moves it
   10 px up or down (a shaky click stays a click), or — on touch, so a swipe still scrolls — after a 350 ms press-and-hold */




   /* a lifted row, not the page, follows the finger */



   /* the click that ends a drag doesn't also open the row (unless a mouse let go back in the row's own slot) */







/* ═════════ ROUNDS GAPS (Oct 2026) — CPR/DNR · tasks · archive reads older visits on demand ═════════ */



/* the archive also shows admissions older than what Flow keeps loaded (read once, when the archive opens) */



/* n273: Rounds is loading until Flow's first real answer (no "No patients", no 0s); the loader is n273.js */




 




 
function rdFind(pid){ return PATIENTS.find(p=>p.id===pid)||null; }




function rdHandleInput(inp){
const kind=inp.dataset.input, pid=inp.dataset.pid, id=inp.dataset.id;
 
if(kind==='queue'){ const v0=inp.value.trim(); if(!v0) return; const qk=inp.dataset.key;
const qx={id:rdId(),text:rdCap(v0),done:false,doneAt:null,at:rdIso(new Date())}; rdQueues[qk].push(qx);
rdSaveQueues(); rdQAdd(qk,qx); renderRdCensus(true); return; }   /* PVX-N148 */
const p=rdFind(pid); if(!p) return;
const r=p.rounds, v=inp.value.trim();
switch(kind){
case'quick':{ const parsed=rdParseQuick(p,v); if(parsed){ parsed.apply(); } break; }
case'prob': if(v){ r.problems.push({id:rdId(),label:rdCap(v),active:true,resolvedAt:null}); rdTouch(p,'Problem added · '+rdCap(v)); } break;
case'event':{ if(!v) break; const pt=rdParseTime(v); const at=pt.at||new Date();
r.events.push({id:rdId(),at:rdIso(at),text:rdCap(pt.rest||v),by:rdActorName(),kind:'clinical'}); rdTouch(p,'Event · '+rdCap(pt.rest||v)); break; }
case'diag':{ if(!v) break; const parts=v.split(/\s+[-—–]\s+|\s+·\s+/);
const done=parts.length>1;
r.diagnostics.push({id:rdId(),name:rdCap(parts[0]),result:done?parts.slice(1).join(' — '):'',status:done?'completed':'pending',at:done?rdIso(new Date()):null,due:null});
rdTouch(p,'Diagnostic added · '+rdCap(parts[0])); break; }
case'tx':{ if(!v) break; const parts=v.split(/\s+[-—–]\s+/);
r.treatments.push({id:rdId(),name:rdCap(parts[0]),detail:parts.slice(1).join(' — ')}); rdTouch(p,'Treatment added · '+rdCap(parts[0])); break; }
case'task':{ if(!v) break; const pt=rdParseTime(v);
r.tasks.push({id:rdId(),label:rdCap(pt.rest||v),due:pt.at?fmtTime(pt.at):null,assignee:null,status:'pending',doneAt:null,urgent:false}); rdTouch(p,'Task added · '+rdCap(pt.rest||v)); break; }
case'dis': if(v){ r.discharge.checklist=(r.discharge.checklist||[]).concat([{id:rdId(),label:rdCap(v),done:false}]); rdTouch(p,'Discharge item added'); } break;
case'client-id': if((r.clientId||'')!==v){ r.clientId=v; rdTouch(p,'Client ID updated'); } break;
case'pet-id': if((r.petId||'')!==v){ r.petId=v; rdTouch(p,'Pet ID updated'); } break;
case'assess': if((r.assessment||'')!==v){ r.assessment=v; rdTouch(p,'Assessment updated'); } break;
case'comm-next': if((r.comms.next||'')!==v){ r.comms.next=v||null; rdTouch(p,'Owner plan updated'); } break;
case'diag-res':{ const d=r.diagnostics.find(x=>x.id===id); if(d&&(d.result||'')!==v){ d.result=v; if(v&&d.status!=='completed'){ d.status='completed'; d.at=rdIso(new Date()); } rdTouch(p,d.name+' result updated'); } break; }
case'tx-edit':{ const t=r.treatments.find(x=>x.id===id); if(!t) break; const parts=v.split(/\s+[-—–]\s+/);
if(t.name!==parts[0]||(t.detail||'')!==parts.slice(1).join(' — ')){ t.name=parts[0]; t.detail=parts.slice(1).join(' — '); rdTouch(p,'Treatment updated · '+t.name); } break; }
case'auth-num':{ const kk=inp.dataset.key, a=rdAuth(p);
const num=v===''?null:parseFloat(v.replace(/[^0-9.]/g,''));
if(a[kk]!==num){ a[kk]=(num==null||isNaN(num))?null:num; rdTouch(p,'Authorization '+kk+' updated'); } break; }
case'appr':{ if(!v) break;
const m=v.match(/^\$?\s*([\d,]+(?:\.\d+)?)\s*(.*)$/);
const amount=m?parseFloat(m[1].replace(/,/g,'')):null;
let rest=m?m[2]:v, method='verbal';
['signed','text','phone','verbal','in person'].forEach(w=>{ const re=new RegExp('\\b'+w+'\\b','i'); if(re.test(rest)){ method=(w==='phone'?'verbal (phone)':w); rest=rest.replace(re,'').trim(); } });
rest=rest.replace(/^[-–—:\s]+/,'').trim();
rdAuth(p).approvals.push({id:rdId(),amount:amount,scope:rdCap(rest),method:method,by:rdActorName(),at:rdIso(new Date())});
p.timeline.push({label:'Owner approval'+(amount!=null?(' · $'+amount.toLocaleString()):''), at:new Date(), meta:rdCap(rest)||method});
rdTouch(p,'Owner approval recorded'); break; }
case'cont':{ if(!v) break;
const parsed=rdParseQuick(p,/^if\s/i.test(v)?v:('if '+v));
if(parsed&&parsed.kind==='cont'){ parsed.apply(); }
else { rdTouch(p,null); } break; }
case'series':{ if(!v) break;
const parsed=rdParseQuick(p,v);
if(parsed&&parsed.kind==='series'){ parsed.apply(); } break; }
case'comm-window': if((r.comms.window||'')!==v){ r.comms.window=v||null; rdTouch(p,'Owner constraints updated'); } break;
}
}
function rdWireOnce(){
const census=document.getElementById('view-rd-census');
const archive=document.getElementById('view-rd-archive');
[census,archive].forEach(root=>{
if(!root) return;
root.addEventListener('click',e=>{
const el=e.target.closest('[data-act]'); if(!el) return;
if(e.target.closest('input,textarea')) return;
e.preventDefault(); rdHandleAct(el.dataset.act,el);
});
root.addEventListener('dblclick',e=>{
const value=e.target.closest('[data-fin-key]'); if(!value) return;
e.preventDefault(); e.stopPropagation();
const pid=value.dataset.pid, key=value.dataset.finKey, p=rdFind(pid); if(!p) return;
if(!['estimateLow','estimate','deposited'].includes(key)) return;
const a=rdAuth(p);
let cur=a[key];
if(key==='estimateLow'&& cur==null && a.estimate!=null) cur=Math.round((+a.estimate)*.8);
const input=document.createElement('input');
input.className='rd-fin-inline'; input.type='text'; input.inputMode='decimal';
input.value=cur==null?'':Number(cur).toLocaleString('en-US',{maximumFractionDigits:2});
let done=false;
const commit=()=>{ if(done) return; done=true; const raw=input.value.trim().replace(/[$,]/g,''); const num=raw===''?null:parseFloat(raw); a[key]=(num==null||isNaN(num))?null:num; rdTouch(p,({estimateLow:'Low end',estimate:'High end',deposited:'Deposit'}[key]||'Financial value')+' updated'); };
input.addEventListener('keydown',ev=>{ if(ev.key==='Enter'){ev.preventDefault();commit();} else if(ev.key==='Escape'){done=true;renderRdCensus(true);} });
input.addEventListener('blur',commit,{once:true});
value.replaceWith(input); input.focus(); input.select();
});
root.addEventListener('keydown',e=>{
const inp=e.target.closest('input[data-input],textarea[data-input]');
if(!inp) return;
if(e.key==='Escape'){ inp.blur(); renderRdCensus(true); return; }
if(e.key!=='Enter'||inp.tagName==='TEXTAREA') return;
e.preventDefault();
const kind=inp.dataset.input, keep=(kind==='quick'), pid=inp.dataset.pid;
inp.dataset.committed='1';
rdHandleInput(inp);
renderRdCensus(true);
if(keep){ const again=document.querySelector('input[data-input="quick"][data-pid="'+pid+'"]'); if(again){ again.value=''; again.focus(); } }
});
 
root.addEventListener('input',e=>{
const inp=e.target.closest('input[data-input="quick"]'); if(!inp) return;
const hint=document.getElementById('rdQuickHint-'+inp.dataset.pid); if(!hint) return;
const p=rdFind(inp.dataset.pid); const parsed=p?rdParseQuick(p,inp.value):null;
hint.textContent=parsed&&inp.value.trim()? (parsed.title+' — '+parsed.preview+'  ⏎') :'';
});


root.addEventListener('focusout',e=>{
const inp=e.target.closest('input[data-input]'); if(!inp) return;
const kind=inp.dataset.input;
if(inp.dataset.committed) return;
if(['assess','comm-next','comm-window','diag-res','tx-edit','auth-num'].indexOf(kind)>=0) setTimeout(()=>rdHandleInput(inp),140);
});
});
 
document.querySelectorAll('#switcherRd .seg').forEach(s=>s.addEventListener('click',()=>switchRdView(s.dataset.rdview)));
const q=document.getElementById('rdSearch');
if(q){ q.addEventListener('input',()=>{ rdQuery=q.value; renderRdCensus(true); });
q.addEventListener('keydown',e=>{ if(e.key==='Escape'){ q.value=''; rdQuery=''; q.blur(); renderRdCensus(true); } }); }
document.querySelectorAll('#rdShiftSeg button').forEach(b=>b.addEventListener('click',()=>{ rdShift=b.dataset.shift; renderRdCensus(true); }));
const sb=document.getElementById('rdStartBtn'); if(sb) sb.addEventListener('click',rdStartMode);
const db=document.getElementById('rdDisplayBtn'); if(db) db.addEventListener('click',rdToggleDisplay);
const actor=document.getElementById('rdActor');
if(actor){ actor.addEventListener('click',()=>{
rdMenu(actor,[{value:'',label:'Care Team',on:!rdActorId}].concat(rdAllDoctors().map(d=>({value:d.id,label:drName(d.name),on:rdActorId===d.id}))),v=>{
rdActorId=v||null; try{ v?localStorage.setItem(RD_ACTOR_KEY,v):localStorage.removeItem(RD_ACTOR_KEY); }catch(e){}
rdActorLabel(); }); }); }
rdActorLabel();
 
document.addEventListener('keydown',e=>{
if(typeof currentApp==='undefined'||currentApp!=='rounds') return;
const typing=/input|textarea/i.test((document.activeElement&&document.activeElement.tagName)||'');
if(rdModeOpen){
if(e.key==='Escape'){ e.preventDefault(); rdExitMode(); }
else if(e.key==='ArrowRight'){ e.preventDefault(); rdModeNav(1); }
else if(e.key==='ArrowLeft'){ e.preventDefault(); rdModeNav(-1); }
else if((e.key==='r'||e.key==='R')&&!typing){ e.preventDefault(); rdModeReview(); }
else if(e.key==='Enter'&&!typing){ e.preventDefault(); rdModeDetail=!rdModeDetail; rdModeRender(); }
return;
}
if(e.key==='/'&&!typing){ e.preventDefault(); const s=document.getElementById('rdSearch'); if(s) s.focus(); }
if(e.key==='Escape'&&!typing&&rdExpanded){ rdExpanded=null; renderRdCensus(true); }
});
}
function rdActorLabel(){ const el=document.getElementById('rdActor'); if(el) el.innerHTML='Rounding as <b>'+rdEsc(rdActorName())+'</b>'; }

 
function rdModeList(){ return rdGroupsOf(rdFiltered()).reduce((a,g)=>a.concat(g.list),[]); }
function rdSetStartBtn(on){ const b=document.getElementById('rdStartBtn'); if(b){ b.classList.toggle('is-running', !!on); b.setAttribute('aria-pressed', on?'true':'false'); } }
function rdStartMode(){
if(!rdCensus().length) return;
rdModeOpen=true; rdModeIdx=0; rdModeDetail=false; rdSetStartBtn(true);
let ov=document.getElementById('rdMode');
if(!ov){ ov=document.createElement('div'); ov.id='rdMode'; document.body.appendChild(ov); }
document.body.classList.add('rd-mode-open');
rdModeRender();
}
function rdExitMode(){
rdModeOpen=false; rdSetStartBtn(false);
const ov=document.getElementById('rdMode'); if(ov) ov.remove();
document.body.classList.remove('rd-mode-open');
renderRdCensus(true);
}
function rdModeNav(d){
const n=rdModeList().length; if(!n) return rdExitMode();
rdModeIdx=Math.min(n-1,Math.max(0,rdModeIdx+d)); rdModeDetail=false; rdModeRender();
}
function rdModeReview(){
const p=rdModeList()[rdModeIdx]; if(!p) return;
rdMarkReviewed(p);
const btn=document.querySelector('#rdMode .rdm-rev'); if(btn){ btn.classList.add('did'); }
setTimeout(()=>{ if(rdModeOpen){ if(rdModeIdx<rdModeList().length-1) rdModeNav(1); else rdModeRender(); } },380);
}


 









 
try{try{ rdWireOnce(); }catch(e){}
}catch(__e){window.__n333Skip&&__n333Skip(__e,14273)}

try{loadState();
}catch(__e){window.__n333Skip&&__n333Skip(__e,14275)}
/* n333: Flow only */
/* n333: Flow only */
/* n333: Flow only */



try{(function(){
return; 
const ROUTE_VIEW={'/':'dashboard','/command':'dashboard','/patients':'list','/flow':'flow','/rooms':'rooms','/client-display':'client'};
const VIEW_ROUTE={dashboard:'/command',list:'/patients',flow:'/flow',rooms:'/rooms',client:'/client-display'};
const US_ROUTES={today:'/ultrasound',queue:'/ultrasound/queue',completed:'/ultrasound/completed'};
const RD_ROUTES={census:'/rounds',archive:'/rounds/archive'};
const rdSubR=p=>{ const s=(p.split('/')[2]||'census'); return RD_ROUTES[s]?s:'census'; };
const curPath=()=>(location.pathname||'/').replace(/index\.html$/,'').replace(/\/+$/,'')||'/';
const usSub=p=>{ const s=(p.split('/')[2]||'today'); return US_ROUTES[s]?s:'today'; };
if(curPath().indexOf('/ultrasound')===0){ const s=usSub(curPath()); currentUsView=s; switchApp('ultrasound'); }
else if(curPath().indexOf('/rounds')===0){ const s=rdSubR(curPath()); currentRdView=s; switchApp('rounds'); }
else { const v=ROUTE_VIEW[curPath()]; if(v && v!=='dashboard') switchView(v); }
const _sv=switchView, _su=switchUsView;
switchView=function(view){ _sv(view); try{ if(currentApp==='flow'){ const r=VIEW_ROUTE[view]; if(r) history.replaceState(null,'',r); } }catch(e){} };
switchUsView=function(view){ _su(view); try{ const r=US_ROUTES[currentUsView]; if(r) history.replaceState(null,'',r); }catch(e){} };
const _sr=switchRdView;
switchRdView=function(view){ _sr(view); try{ const r=RD_ROUTES[currentRdView]; if(r) history.replaceState(null,'',r); }catch(e){} };
window.addEventListener('popstate',()=>{
const p=curPath();
if(p.indexOf('/ultrasound')===0){ const s=usSub(p); if(currentApp!=='ultrasound'){ currentUsView=s; switchApp('ultrasound'); } else _su(s); }
else if(p.indexOf('/rounds')===0){ const s=rdSubR(p); if(currentApp!=='rounds'){ currentRdView=s; switchApp('rounds'); } else _sr(s); }
else { const vv=ROUTE_VIEW[p]; if(vv) _sv(vv); }
});
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,14282)}

/* script */
try{window.PV3={"tenant":"shoreline","roster":[{"id":1,"staffId":"shoreline-staff-1","name":"Heather Galano","title":"Medical Director","dept":"Administration","initials":"HG","active":true,"flowIds":["heather-galano"]},{"id":2,"staffId":"shoreline-staff-2","name":"Daniel Giordano","title":"Graduate Veterinarian Program Coordinator","dept":"Administration","initials":"DG","active":true,"flowIds":["daniel-giordano"]},{"id":3,"staffId":"shoreline-staff-3","name":"Alexa Marucci","title":"Client Service Supervisor","dept":"Administration","initials":"AM","active":true,"flowIds":["alexa-marucci"]},{"id":4,"staffId":"shoreline-staff-4","name":"Alexandra Rimkus","title":"Liaison","dept":"Emergency Medicine","initials":"AR","active":true,"flowIds":["alexandra-rimkus"]},{"id":5,"staffId":"shoreline-staff-5","name":"Alexis Distasio","title":"Technician","dept":"Intensive Care Unit","initials":"AD","active":true,"flowIds":["alexis-distasio"]},{"id":6,"staffId":"shoreline-staff-6","name":"Allie Rodriguez","title":"Technician","dept":"Intensive Care Unit","initials":"AR","active":true,"flowIds":["allie-rodriguez"]},{"id":7,"staffId":"shoreline-staff-7","name":"Ally Tewksbury","title":"CVT, Technician","dept":"Oncology","initials":"AT","active":true,"flowIds":["ally-tewksbury"]},{"id":8,"staffId":"shoreline-staff-8","name":"Amanda Inzitari","title":"CVT, Technician","dept":"Oncology","initials":"AI","active":true,"flowIds":["amanda-inzitari"]},{"id":9,"staffId":"shoreline-staff-9","name":"Amanda Van Kuren","title":"Technician","dept":"Intensive Care Unit","initials":"AK","active":true,"flowIds":["amanda-van-kuren"]},{"id":10,"staffId":"shoreline-staff-10","name":"Amber Horvath","title":"CVT, Technician","dept":"Intensive Care Unit","initials":"AH","active":true,"flowIds":["amber-horvath"]},{"id":11,"staffId":"shoreline-staff-11","name":"Amber Koch","title":"Emergency Veterinarian","dept":"Emergency Medicine","initials":"AK","active":true,"flowIds":["amber-koch"]},{"id":12,"staffId":"shoreline-staff-12","name":"Angela Bulkley","title":"Liaison","dept":"Surgery","initials":"AB","active":true,"flowIds":["angela-bulkley"]},{"id":13,"staffId":"shoreline-staff-13","name":"Ann LeStrange","title":"Surgery Prep Assistant","dept":"Surgery","initials":"AL","active":true,"flowIds":["ann-lestrange"]},{"id":14,"staffId":"shoreline-staff-14","name":"Annie Downes","title":"Urgent Care Veterinarian","dept":"Urgent Care","initials":"AD","active":true,"flowIds":["annie-downes"]},{"id":15,"staffId":"shoreline-staff-15","name":"Anthony Roccisano","title":"Relief Veterinarian","dept":"Emergency Medicine","initials":"AR","active":true,"flowIds":["anthony-roccisano"]},{"id":16,"staffId":"shoreline-staff-16","name":"Ariana Phommarath","title":"Client Service Representative","dept":"Client Services","initials":"AP","active":true,"flowIds":["ariana-phommarath"]},{"id":17,"staffId":"shoreline-staff-17","name":"Bethany Oczkowski","title":"Triage Technician","dept":"Emergency Medicine","initials":"BO","active":true,"flowIds":["bethany-oczkowski"]},{"id":18,"staffId":"shoreline-staff-18","name":"Brandy Fellin","title":"Technician Supervisor","dept":"Administration","initials":"BF","active":true,"flowIds":["brandy-fellin"]},{"id":100,"staffId":"shoreline-staff-100","name":"Brian Reynoso","title":"Liaison","dept":"Emergency Medicine","initials":"BR","active":true,"flowIds":["brian-reynoso"]},{"id":19,"staffId":"shoreline-staff-19","name":"Carly Kudola","title":"CVT, Technician","dept":"Neurology","initials":"CK","active":true,"flowIds":["carly-kudola"]},{"id":20,"staffId":"shoreline-staff-20","name":"Cassandra Battaglino","title":"Client Service Representative","dept":"Client Services","initials":"CB","active":true,"flowIds":["cassandra-battaglino"]},{"id":21,"staffId":"shoreline-staff-21","name":"Catherine Fappiano","title":"Technician","dept":"Neurology","initials":"CF","active":true,"flowIds":["catherine-fappiano"]},{"id":22,"staffId":"shoreline-staff-22","name":"Chelsea Marko","title":"Relief Veterinarian","dept":"Emergency Medicine","initials":"CM","active":true,"flowIds":["chelsea-marko"]},{"id":23,"staffId":"shoreline-staff-23","name":"Chris Densky","title":"CVT, Technician","dept":"Internal Medicine","initials":"CD","active":true,"flowIds":["chris-densky"]},{"id":24,"staffId":"shoreline-staff-24","name":"Christina Rodriguez","title":"Technician Assistant","dept":"Emergency Medicine","initials":"CR","active":true,"flowIds":["christina-rodriguez"]},{"id":25,"staffId":"shoreline-staff-25","name":"Christine Fitzgerald","title":"Liaison","dept":"Surgery","initials":"CF","active":true,"flowIds":["christine-fitzgerald"]},{"id":26,"staffId":"shoreline-staff-26","name":"Courtney Thieke","title":"Technician","dept":"Intensive Care Unit","initials":"CT","active":true,"flowIds":["courtney-thieke"]},{"id":27,"staffId":"shoreline-staff-27","name":"Danelle Provost","title":"Relief Veterinarian","dept":"Emergency Medicine","initials":"DP","active":true,"flowIds":["danelle-provost"]},{"id":28,"staffId":"shoreline-staff-28","name":"Danielle Infante","title":"Hospital Assistant","dept":"Client Services","initials":"DI","active":true,"flowIds":["danielle-infante"]},{"id":29,"staffId":"shoreline-staff-29","name":"Danielle Kiley","title":"Technician","dept":"Internal Medicine","initials":"DK","active":true,"flowIds":["danielle-kiley"]},{"id":30,"staffId":"shoreline-staff-30","name":"Danielle Splawski","title":"Relief Veterinarian","dept":"Emergency Medicine","initials":"DS","active":true,"flowIds":["danielle-splawski"]},{"id":31,"staffId":"shoreline-staff-31","name":"Dawn Anderson","title":"Client Service Representative","dept":"Client Services","initials":"DA","active":true,"flowIds":["dawn-anderson"]},{"id":32,"staffId":"shoreline-staff-32","name":"Dawn Nolte","title":"Surgeon","dept":"Surgery","initials":"DN","active":true,"flowIds":["dawn-nolte"]},{"id":33,"staffId":"shoreline-staff-33","name":"Delahla Rosario","title":"Technician","dept":"Emergency Medicine","initials":"DR","active":true,"flowIds":["delahla-rosario"]},{"id":34,"staffId":"shoreline-staff-34","name":"Dharianna Villa","title":"Technician Assistant","dept":"Emergency Medicine","initials":"DV","active":true,"flowIds":["dharianna-villa"]},{"id":35,"staffId":"shoreline-staff-35","name":"Dianne Kittrell","title":"Internist","dept":"Internal Medicine","initials":"DK","active":true,"flowIds":["dianne-kittrell"]},{"id":36,"staffId":"shoreline-staff-36","name":"Elizabeth DeLauri","title":"Client Service Manager","dept":"Administration","initials":"ED","active":true,"flowIds":["elizabeth-delauri"]},{"id":37,"staffId":"shoreline-staff-37","name":"Erin Cummings","title":"Technician Assistant","dept":"Emergency Medicine","initials":"EC","active":true,"flowIds":["erin-cummings"]},{"id":38,"staffId":"shoreline-staff-38","name":"Felisha Barnes","title":"CVT, Technician","dept":"Intensive Care Unit","initials":"FB","active":true,"flowIds":["felisha-barnes"]},{"id":39,"staffId":"shoreline-staff-39","name":"Gabriella Palumbo","title":"Technician","dept":"Emergency Medicine","initials":"GP","active":true,"flowIds":["gabriella-palumbo"]},{"id":40,"staffId":"shoreline-staff-40","name":"Gabrielle Lungarini","title":"Technician","dept":"Neurology","initials":"GL","active":true,"flowIds":["gabrielle-lungarini"]},{"id":41,"staffId":"shoreline-staff-41","name":"Genesis Veloz","title":"Client Service Representative","dept":"Client Services","initials":"GV","active":true,"flowIds":["genesis-veloz"]},{"id":42,"staffId":"shoreline-staff-42","name":"Gregory Lalka","title":"Hospital Director","dept":"Administration","initials":"GL","active":true,"flowIds":["gregory-lalka"]},{"id":43,"staffId":"shoreline-staff-43","name":"Jamie Pinto","title":"Liaison","dept":"Internal Medicine","initials":"JP","active":true,"flowIds":["jamie-pinto"]},{"id":44,"staffId":"shoreline-staff-44","name":"Janitza Lopez","title":"Technician","dept":"Intensive Care Unit","initials":"JL","active":true,"flowIds":["janitza-lopez"]},{"id":45,"staffId":"shoreline-staff-45","name":"Jeffrey Sorraco","title":"Regional Referral Manager","dept":"Administration","initials":"JS","active":true,"flowIds":["jeffrey-sorraco"]},{"id":46,"staffId":"shoreline-staff-46","name":"Jessica Giannetto","title":"Surgeon","dept":"Surgery","initials":"JG","active":true,"flowIds":["jessica-giannetto"]},{"id":47,"staffId":"shoreline-staff-47","name":"Jordain Williams","title":"Technician","dept":"Emergency Medicine","initials":"JW","active":true,"flowIds":["jordain-williams"]},{"id":48,"staffId":"shoreline-staff-48","name":"Julie Humiston","title":"Office Manager","dept":"Administration","initials":"JH","active":true,"flowIds":["julie-humiston"]},{"id":49,"staffId":"shoreline-staff-49","name":"Kate Taikowski","title":"Oncologist","dept":"Oncology","initials":"KT","active":true,"flowIds":["kate-taikowski"]},{"id":50,"staffId":"shoreline-staff-50","name":"Kate Walsh","title":"Relief Veterinarian","dept":"Emergency Medicine","initials":"KW","active":true,"flowIds":["kate-walsh"]},{"id":51,"staffId":"shoreline-staff-51","name":"Kelley Harpin","title":"Emergency Veterinarian","dept":"Administration","initials":"KH2","active":true,"flowIds":["kelley-harpin"]},{"id":52,"staffId":"shoreline-staff-52","name":"Kimberly Hulme","title":"Technician Supervisor","dept":"Administration","initials":"KH","active":true,"flowIds":["kimberly-hulme"]},{"id":53,"staffId":"shoreline-staff-53","name":"Klaudia Polak","title":"Relief Veterinarian","dept":"Emergency Medicine","initials":"KP","active":true,"flowIds":["klaudia-polak"]},{"id":54,"staffId":"shoreline-staff-54","name":"Kristina Staff","title":"Hospital Manager","dept":"Administration","initials":"KS","active":true,"flowIds":["kristina-staff"]},{"id":55,"staffId":"shoreline-staff-55","name":"Larry Berkwitt","title":"Internist","dept":"Internal Medicine","initials":"LB","active":true,"flowIds":["larry-berkwitt"]},{"id":56,"staffId":"shoreline-staff-56","name":"Lauren Francione","title":"Technician","dept":"Intensive Care Unit","initials":"LF","active":true,"flowIds":["lauren-francione"]},{"id":57,"staffId":"shoreline-staff-57","name":"Lauren Whitney","title":"Triage Technician","dept":"Emergency Medicine","initials":"LW","active":true,"flowIds":["lauren-whitney"]},{"id":58,"staffId":"shoreline-staff-58","name":"Leah Bamford","title":"Liaison","dept":"Emergency Medicine","initials":"LB","active":true,"flowIds":["leah-bamford"]},{"id":59,"staffId":"shoreline-staff-59","name":"Leza Miller","title":"Client Service Representative","dept":"Client Services","initials":"LM","active":true,"flowIds":["leza-miller"]},{"id":60,"staffId":"shoreline-staff-60","name":"Lindsay Martin","title":"CVT, Technician","dept":"Administration","initials":"LM","active":true,"flowIds":["lindsay-martin"]},{"id":61,"staffId":"shoreline-staff-61","name":"Lizzy Dixon","title":"CVT, Technician","dept":"Intensive Care Unit","initials":"LD","active":true,"flowIds":["lizzy-dixon"]},{"id":62,"staffId":"shoreline-staff-62","name":"Louise Zona","title":"Client Service Representative","dept":"Client Services","initials":"LZ","active":true,"flowIds":["louise-zona"]},{"id":63,"staffId":"shoreline-staff-63","name":"Madison Roche","title":"Relief Veterinarian","dept":"Emergency Medicine","initials":"MR","active":true,"flowIds":["madison-roche"]},{"id":64,"staffId":"shoreline-staff-64","name":"Malachi Quinones","title":"Technician Assistant","dept":"Emergency Medicine","initials":"MQ","active":true,"flowIds":["malachi-quinones"]},{"id":65,"staffId":"shoreline-staff-65","name":"Malyssa Kubik","title":"Triage Technician","dept":"Emergency Medicine","initials":"MK","active":true,"flowIds":["malyssa-kubik"]},{"id":66,"staffId":"shoreline-staff-66","name":"Mara Kraenzlin","title":"Criticalist","dept":"Emergency Medicine","initials":"MK","active":true,"flowIds":["mara-kraenzlin"]},{"id":67,"staffId":"shoreline-staff-67","name":"Marissa Marinaccio","title":"Emergency Veterinarian","dept":"Emergency Medicine","initials":"MM2","active":true,"flowIds":["marissa-marinaccio"]},{"id":68,"staffId":"shoreline-staff-68","name":"Mary Dunn","title":"Client Service Representative","dept":"Client Services","initials":"MD","active":true,"flowIds":["mary-dunn"]},{"id":69,"staffId":"shoreline-staff-69","name":"Melissa Hamilton","title":"Liaison","dept":"Emergency Medicine","initials":"MH","active":true,"flowIds":["melissa-hamilton"]},{"id":70,"staffId":"shoreline-staff-70","name":"Michael McCann","title":"Emergency Veterinarian","dept":"Emergency Medicine","initials":"MM","active":true,"flowIds":["michael-mccann"]},{"id":71,"staffId":"shoreline-staff-71","name":"Miranda Stone","title":"Relief Veterinarian","dept":"Emergency Medicine","initials":"MS","active":true,"flowIds":["miranda-stone"]},{"id":72,"staffId":"shoreline-staff-72","name":"Morgan Vrana","title":"Relief Veterinarian","dept":"Emergency Medicine","initials":"MV","active":true,"flowIds":["morgan-vrana"]},{"id":73,"staffId":"shoreline-staff-73","name":"Myranda May","title":"Technician","dept":"Surgery","initials":"MM","active":true,"flowIds":["myranda-may"]},{"id":74,"staffId":"shoreline-staff-74","name":"Nelson Diaz","title":"Hospital Assistant","dept":"Client Services","initials":"ND","active":true,"flowIds":["nelson-diaz"]},{"id":75,"staffId":"shoreline-staff-75","name":"Nyla Chase","title":"Liaison","dept":"Oncology","initials":"NC","active":true,"flowIds":["nyla-chase"]},{"id":76,"staffId":"shoreline-staff-76","name":"Paola Velazquez","title":"Technician","dept":"Intensive Care Unit","initials":"PV","active":true,"flowIds":["paola-velazquez"]},{"id":77,"staffId":"shoreline-staff-77","name":"Rachel Pieger","title":"Assistant Technician Supervisor","dept":"Administration","initials":"RP","active":true,"flowIds":["rachel-pieger"]},{"id":78,"staffId":"shoreline-staff-78","name":"Rhiannon Cappannelli","title":"Liaison","dept":"Surgery","initials":"RC","active":true,"flowIds":["rhiannon-cappannelli"]},{"id":79,"staffId":"shoreline-staff-79","name":"Sam Mitchell","title":"Technician","dept":"Intensive Care Unit","initials":"SM","active":true,"flowIds":["sam-mitchell"]},{"id":80,"staffId":"shoreline-staff-80","name":"Samantha Corrado","title":"Relief Veterinarian","dept":"Emergency Medicine","initials":"SC","active":true,"flowIds":["samantha-corrado"]},{"id":81,"staffId":"shoreline-staff-81","name":"Sara Devitto","title":"Liaison","dept":"Emergency Medicine","initials":"SD","active":true,"flowIds":["sara-devitto"]},{"id":82,"staffId":"shoreline-staff-82","name":"Sarah Schiff","title":"Emergency Veterinarian","dept":"Emergency Medicine","initials":"SS","active":true,"flowIds":["sarah-schiff"]},{"id":83,"staffId":"shoreline-staff-83","name":"Shaylan Meyer","title":"Criticalist","dept":"Emergency Medicine","initials":"SM","active":true,"flowIds":["shaylan-meyer"]},{"id":84,"staffId":"shoreline-staff-84","name":"Shelsey Vega","title":"Technician","dept":"Emergency Medicine","initials":"SV","active":true,"flowIds":["shelsey-vega"]},{"id":85,"staffId":"shoreline-staff-85","name":"Stacey Smith","title":"Technician","dept":"Emergency Medicine","initials":"SS","active":true,"flowIds":["stacey-smith"]},{"id":86,"staffId":"shoreline-staff-86","name":"Stephanie Bamford","title":"Liaison","dept":"Emergency Medicine","initials":"SB","active":true,"flowIds":["stephanie-bamford"]},{"id":87,"staffId":"shoreline-staff-87","name":"Stephanie Cseh","title":"Head Purchaser","dept":"Administration","initials":"SC","active":true,"flowIds":["stephanie-cseh"]},{"id":88,"staffId":"shoreline-staff-88","name":"Tammy Guinto","title":"Liaison","dept":"Neurology","initials":"TG","active":true,"flowIds":["tammy-guinto"]},{"id":89,"staffId":"shoreline-staff-89","name":"Tanneil Buchanan","title":"Technician","dept":"Emergency Medicine","initials":"TB","active":true,"flowIds":["tanneil-buchanan"]},{"id":90,"staffId":"shoreline-staff-90","name":"Tara Fowler","title":"Relief Veterinarian","dept":"Emergency Medicine","initials":"TF","active":true,"flowIds":["tara-fowler"]},{"id":91,"staffId":"shoreline-staff-91","name":"Vanessa Ruiz","title":"Technician","dept":"Intensive Care Unit","initials":"VR","active":true,"flowIds":["vanessa-ruiz"]},{"id":92,"staffId":"shoreline-staff-92","name":"Viviana Fonseca","title":"Technician","dept":"Intensive Care Unit","initials":"VF","active":true,"flowIds":["viviana-fonseca"]},{"id":93,"staffId":"shoreline-staff-93","name":"Jordan Hanson","title":"Graduate Veterinarian Intern","dept":"Interns","initials":"JH2","active":true,"flowIds":["jordan-hanson"]},{"id":94,"staffId":"shoreline-staff-94","name":"Alexa Vander Ploeg","title":"Graduate Veterinarian Intern","dept":"Interns","initials":"AV","active":true,"flowIds":["alexa-vander-ploeg"]},{"id":95,"staffId":"shoreline-staff-95","name":"Rachel Eberle","title":"Graduate Veterinarian Intern","dept":"Interns","initials":"RE","active":true,"flowIds":["rachel-eberle"]},{"id":96,"staffId":"shoreline-staff-96","name":"Marissa Peck","title":"Graduate Veterinarian Intern","dept":"Interns","initials":"MP","active":true,"flowIds":["marissa-peck"]},{"id":97,"staffId":"shoreline-staff-97","name":"Benjamin Kerns","title":"Graduate Veterinarian Intern","dept":"Interns","initials":"BK","active":true,"flowIds":["benjamin-kerns"]},{"id":98,"staffId":"shoreline-staff-98","name":"Kristi Wenger","title":"Graduate Veterinarian Intern","dept":"Interns","initials":"KW","active":true,"flowIds":["kristen-wenger"]},{"id":99,"staffId":"shoreline-staff-99","name":"Sarah Herron","title":"Graduate Veterinarian Intern","dept":"Interns","initials":"SH","active":true,"flowIds":["sarah-herron"]}],"firebase":{"apiKey":"AIzaSyCf8iXW_wWRLvHi1G4YnYRH-iLpaDufZQE","authDomain":"shoreline-flow.firebaseapp.com","projectId":"shoreline-flow","storageBucket":"shoreline-flow.firebasestorage.app","messagingSenderId":"237404385636","appId":"1:237404385636:web:1ee3ba27f22c946f748a71"}};
}catch(__e){window.__n333Skip&&__n333Skip(__e,14307)}
/* script */
 
try{(function(root){
const zone='America/New_York';
function day(v){const d=new Date(v);if(!Number.isFinite(+d))return null;return new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(d);}
function add(k,n){return new Date(Date.parse(k+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);}
function bounds(period,now=new Date()){const today=day(now);if(period==='today')return [today,add(today,1)];if(period==='week'){const dow=new Date(today+'T12:00:00Z').getUTCDay();return [add(today,-((dow+6)%7)),add(today,1)];}if(period==='month')return [today.slice(0,7)+'-01',add(today,1)];return [null,null];}
function aliases(staff){return new Set([staff.staffId,...(staff.flowIds||[])].filter(Boolean));}
function assignments(v){return (v.care_team?.assignments||[]).map(a=>({...a,staff_id:a.staff_id?.replace(/^manual:/,'')}));}
function positionRole(staff){const t=staff.title||'';if(/liaison/i.test(t))return'liaison';if(/technician|\btech\b|\bCVT\b|\bLVT\b|\bRVT\b/i.test(t))return'technician';if(!/coordinator|manager|administrat|assistant/i.test(t)&&(/veterinarian|surgeon|internist|neurologist|oncologist|criticalist|\bDVM\b|\bVMD\b/i.test(t)||staff.dept==='Interns'))return'veterinarian';return''; }
function roleMatches(a,role){if(!role)return true;if(role==='liaison')return a.role==='liaison'||a.staff_kind==='liaison';if(role==='technician')return a.role==='technician'&&a.staff_kind!=='liaison';if(role==='veterinarian')return ['veterinarian','primary','intern','supervising','consulting','covering'].includes(a.role)&&a.staff_kind!=='liaison';return a.role===role;}
function match(v,staff,period='active',role='',now=new Date()){
if(v._demo||v.tenant_id&&v.tenant_id!=='shoreline')return false;
const ids=aliases(staff),[from,to]=bounds(period,now);
return assignments(v).some(a=>{
if(!ids.has(a.staff_id)||!roleMatches(a,role))return false;
if(!['current','ended'].includes(a.status)||a.end_reason==='declined'||a.end_reason==='confirmed-into-primary')return false;
if(period==='active')return v.is_active===true&&a.status==='current'&&(!a.start_at||+new Date(a.start_at)<=+now)&&(!a.end_at||+new Date(a.end_at)>+now);
if(period==='all')return !a.start_at||+new Date(a.start_at)<=+now;
if(!a.start_at||+new Date(a.start_at)>+now)return false;
const start=day(a.start_at),end=a.end_at?day(a.end_at):(v.discharged_at?day(v.discharged_at):day(now));
return start&&end&&start<to&&end>=from;
});
}
function rows(visits,staff,period,role,now){const unique=new Map();visits.forEach(v=>{if(match(v,staff,period,role,now))unique.set(String(v.id),v);});return [...unique.values()];}
function summary(visits,staff,now){return Object.fromEntries(['active','today','week','month','all'].map(p=>[p,rows(visits,staff,p,'',now).length]));}
root.PravixActivity={day,bounds,match,rows,summary,aliases,positionRole};
if(typeof module!=='undefined')module.exports=root.PravixActivity;
})(typeof window==='undefined'?globalThis:window);
}catch(__e){window.__n333Skip&&__n333Skip(__e,14308)}

/* script */
try{(function(){
const X=window.PV3,A=PravixActivity;let roster=X.roster,rosterStatus='Bundled Directory snapshot — shared updates not connected',stopRoster=null,stopHistory=null,sharedHistory=[],historyLive=false;
const q=new URLSearchParams(location.search);let staffFilter=q.get('staff')||'',period=q.get('period')||'active',roleFilter=q.get('role')||'';
if(!['active','today','week','month','all'].includes(period))period='active';
CT_ROLES.splice(2,0,{id:'intern',label:'Intern',missing:'No intern assigned'});CT_KIND_LABEL.directory='Directory staff';CT_KIND_LABEL.intern='Intern';
CARE_TEAM_CONFIG.directoryUrl=new URL('Directory.integrated.html',location.href).href;
const oldRoster=ctRoster;
ctRoster=function(){const out=oldRoster();roster.filter(e=>e.active!==false).forEach(e=>{if(!out.some(x=>x.id===e.staffId))out.push({id:e.staffId,name:e.name,kind:e.dept==='Interns'?'intern':'directory',initials:e.initials||docInitials(e.name),color:'var(--accent)'});});return out;};
function currentStaff(p,r){return ctCurrent(p,r)[0]?.staffId||'';}
function canAssign(p){return (typeof Backend!=='undefined'&&Backend.mode==='staff')||(q.get('fixtures')==='1'&&p?._demo===true);}
function isSupervisor(e){const title=e.title||'';return e.dept!=='Interns'&&!/coordinator|technician|liaison|assistant|manager|administrat|client/i.test(title)&&/veterinarian|surgeon|internist|neurologist|oncologist|criticalist|\bDVM\b|\bVMD\b/i.test(title);}
function options(p,r){const chosen=currentStaff(p,r);const entries=roster.filter(e=>e.active!==false&&(r==='intern'?e.dept==='Interns':isSupervisor(e)));return'<option value="">'+(r==='intern'?'No intern assigned':'No supervising doctor assigned')+'</option>'+entries.map(e=>`<option value="${ctEsc(e.staffId)}" ${chosen===e.staffId?'selected':''}>${ctEsc(e.name)} · ${ctEsc(e.dept)}</option>`).join('')+(chosen&&!entries.some(e=>e.staffId===chosen)?`<option value="${ctEsc(chosen)}" selected>Current: ${ctEsc(ctCurrent(p,r)[0].staffName)} (not in active roster)</option>`:'');}
function mount(p){let el=document.getElementById('pv-intern');if(!el){el=document.createElement('section');el.id='pv-intern';el.className='pv-assignment';document.getElementById('careTeamMount')?.before(el);}const disabled=!canAssign(p);el.innerHTML=`<label for="pv-intern-select">Intern</label><select class="pv-input" id="pv-intern-select" ${disabled?'disabled':''}>${options(p,'intern')}</select><label for="pv-supervisor-select">Supervising doctor</label><select class="pv-input" id="pv-supervisor-select" ${disabled?'disabled':''}>${options(p,'supervising')}</select><p class="pv-note">${ctEsc(rosterStatus)}. Supervisor is assigned explicitly, not inferred from manager or shift.</p>${currentStaff(p,'intern')&&!currentStaff(p,'supervising')?'<p role="status">Supervisor assignment needed for this intern’s case.</p>':''}<button class="pv-btn" type="button" id="pv-history">View assignment history / propose handoff</button>`;el.querySelector('#pv-intern-select').onchange=e=>assign(p,'intern',e.target.value);el.querySelector('#pv-supervisor-select').onchange=e=>assign(p,'supervising',e.target.value);el.querySelector('#pv-history').onclick=()=>openCareTeam(p.id);}
function assign(p,r,id){if(!canAssign(p))return;if(id===currentStaff(p,r))return;if(!id){ctCurrent(p,r).slice().forEach(a=>ctEnd(p,a.id));mount(p);return;}const e=roster.find(e=>e.staffId===id&&e.active!==false);if(!e)return;if(r==='intern'&&e.dept!=='Interns')return;if(r==='supervising'&&!isSupervisor(e))return;ctAssign(p,r,ctStaff(id),{});}
const oldFill=fillDrawer;fillDrawer=function(p){oldFill(p);mount(p);};

const oldTouch=ctTouch;ctTouch=function(a){oldTouch(a);if(typeof AUTH!=='undefined'&&AUTH?.currentUser)a.actorUid=AUTH.currentUser.uid;};
const oldAssign=ctAssign;ctAssign=function(p,r,s,o){if(r==='intern'&&!roster.some(e=>e.staffId===s.id&&e.dept==='Interns'&&e.active!==false)){toast('Choose an active intern from Directory.');return null;}const a=oldAssign(p,r,s,o);if(a&&AUTH?.currentUser){a.actorUid=AUTH.currentUser.uid;renderAll();}return a;};

const oldForm=ctFormHTML;ctFormHTML=function(p,r){let html=oldForm(p,r);if(r==='intern'){html=html.replace(/<select id="ctFormWho"[^>]*>[\s\S]*?<\/select>/,`<select id="ctFormWho">${roster.filter(e=>e.dept==='Interns'&&e.active!==false).map(e=>`<option value="${ctEsc(e.staffId)}">${ctEsc(e.name)}</option>`).join('')}</select>`);}return html;};
function asVisit(p){return {...mapToDb(p),_demo:!!p._demo};}
function selected(){return roster.find(e=>e.staffId===staffFilter||(e.flowIds||[]).includes(staffFilter));}
const oldFiltered=filtered;filtered=function(){const all=oldFiltered();if(!staffFilter)return all;const e=selected();if(!e)return [];return all.filter(p=>A.match(asVisit(p),e,period,roleFilter));};
const banner=document.createElement('section');banner.className='pv-connect';banner.id='pv-flow-filter';banner.hidden=!staffFilter;(document.querySelector('.subnav')||document.querySelector('.topnav'))?.after(banner);
function drawFilter(){banner.hidden=!staffFilter;if(!staffFilter)return;const e=selected();const history=e&&historyLive?A.rows(sharedHistory,e,period,roleFilter):[];banner.innerHTML=`<strong>${e?ctEsc(e.name):'Unknown staff profile'} · ${ctEsc(period)} assignments ${roleFilter?'· '+ctEsc(roleFilter):''}</strong><p class="pv-note">Active board filtered by explicit assignment. ${historyLive?'Retained encounter history loaded.':'Historical log unavailable until connected.'} Counts describe assignments, not care intensity.</p><button class="pv-btn" id="pv-clear">Clear staff filter</button><div class="pv-log">${history.map(v=>`<button class="pv-btn" data-visit="${ctEsc(v.id)}">${ctEsc(v.patient_name||'Patient')} · ${ctEsc(v.visit_code||v.id)}</button>`).join('')}</div>`;banner.querySelector('#pv-clear').onclick=()=>{staffFilter='';const u=new URL(location.href);['staff','period','role','patient'].forEach(k=>u.searchParams.delete(k));window.history.replaceState({},'',u);banner.hidden=true;renderAll();};banner.querySelectorAll('[data-visit]').forEach(b=>b.onclick=()=>openEncounter(b.dataset.visit));}
function openEncounter(id){const existing=PATIENTS.find(p=>String(p.id)===String(id));if(existing){openDrawer(existing.id);return;}const v=sharedHistory.find(v=>String(v.id)===String(id));if(!v)return;let log=document.getElementById('pv-history-detail');if(!log){log=document.createElement('details');log.id='pv-history-detail';log.className='pv-assignment';banner.appendChild(log);}log.open=true;log.innerHTML=`<summary>${ctEsc(v.patient_name||'Patient')} · Historical assignment log</summary><p class="pv-note">Read-only retained encounter. Not added to the active census.</p>`+(v.care_team?.assignments||[]).map(a=>`<p>${ctEsc(a.staff_name)} · ${ctEsc(a.role)} · ${ctEsc(a.status)}<br><small>${ctEsc(a.start_at||'Start unknown')} → ${ctEsc(a.end_at||'No end recorded')} · ${ctEsc(a.updated_by||'Actor unknown')}</small></p>`).join('');}
if(AUTH)AUTH.onAuthStateChanged(async user=>{if(stopRoster)stopRoster();if(stopHistory)stopHistory();sharedHistory=[];historyLive=false;roster=X.roster;rosterStatus='Bundled Directory snapshot — shared updates not connected';drawFilter();if(!user)return;try{const token=await user.getIdTokenResult();if(AUTH.currentUser?.uid!==user.uid)return;if(token.claims.tenant_id!=='shoreline'){rosterStatus='Shared roster requires Shoreline access';return;}}catch(e){return;}stopRoster=DB.doc('tenants/shoreline/directory/roster').onSnapshot({includeMetadataChanges:true},s=>{if(s.exists){roster=s.data().records;rosterStatus=s.metadata.fromCache?'Cached shared roster — may be stale':'Shared Directory roster connected';}else rosterStatus='Shared roster not initialized; using bundled Directory snapshot';drawFilter();renderAll();if(activePatient){const p=PATIENTS.find(p=>p.id===activePatient);if(p)mount(p);}},()=>{rosterStatus='Shared roster permission/configuration required; using bundled snapshot';if(activePatient){const p=PATIENTS.find(p=>p.id===activePatient);if(p)mount(p);}});if(staffFilter)stopHistory=DB.collection('visits').where('tenant_id','==','shoreline').onSnapshot({includeMetadataChanges:true},s=>{sharedHistory=s.docs.map(d=>({...d.data(),id:d.id}));historyLive=!s.metadata.fromCache;drawFilter();if(q.get('patient'))openEncounter(q.get('patient'));},()=>{historyLive=false;drawFilter();});});
drawFilter();window.PVFlow={getRoster:()=>roster,mount,assign,openEncounter};
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,14335)}

/* luna-alert-bundled */

/* n333: Flow only */


/* script */

/* Critical Patient alert. One banner, one sound. Shows on every staff screen while an
   active P1 patient has no doctor and nobody has taken the case. Take Case picks a doctor
   from Today's Shift Assignments. Never shown or heard on the client display. */
try{(function(){
var lastTry=0, BOOT=Date.now(), announced=new Set(), shownIds=[], localTaken=new Set(), audioCtx=null, tickT=null;
var doneMsg=null, doneT=null, lastSig='', pickFor=null, showAll=false, phase='hidden', token=0, firstSeen=new Map(), reminded=new Set(), lastTake=null;
var REDUCE=false; try{ REDUCE=window.matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){}
var PILL_W=132, PILL_H=36;
var ECG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h4l2.5-6 4 12 2.5-6h5"/></svg>';
var CHECK='<svg class="ci-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';

function box(){var n=document.getElementById('critIsland');if(!n){n=document.createElement('div');n.id='critIsland';n.setAttribute('role','alert');n.setAttribute('aria-live','assertive');n.innerHTML='<span class="ci-seed" aria-hidden="true"></span><div class="ci-inner"></div>';document.body.appendChild(n);}return n;}
function inner(){return box().querySelector('.ci-inner');}
function esc(v){return String(v==null?'':v).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function pts(){try{return PATIENTS||[];}catch(e){return [];}}
function byId(id){return pts().find(function(x){return x.id===id;});}
function onTV(){try{ if(document.body.classList.contains('client-mode')) return true; return (typeof currentView!=='undefined' && currentView==='client'); }catch(e){return false;}}
function takenEntry(p){var t=p&&p.timeline;if(!t||!t.length)return null;for(var i=t.length-1;i>=0;i--){if(!t[i])continue;if(t[i].label==='Critical take undone')return null;if(t[i].label==='Critical case taken')return t[i];}return null;}
function docName(id){try{var d=DOCTORS.find(function(x){return x.id===id;});return d?d.name:'';}catch(e){return '';}}
function takenBy(p){if(p.critTakenBy)return p.critTakenBy;var e=takenEntry(p);if(e)return e.meta||'Staff';return (p.doctor&&p.doctor!=='unassigned')?docName(p.doctor):'';}
function untaken(p){try{return !!p && isActive(p) && Number(p.prio)===1 && !p.critTakenAt && !takenEntry(p) && (!p.doctor||p.doctor==='unassigned');}catch(e){return false;}}
function list(){return pts().filter(untaken).sort(function(a,b){return (new Date(a.arrival||0))-(new Date(b.arrival||0));});}
function me(){try{return CURRENT_USER||'Staff';}catch(e){return 'Staff';}}

/* sound */
function soundOn(){return !!(audioCtx&&audioCtx.state==='running');}
function wasActive(){try{return !!(navigator.userActivation&&navigator.userActivation.hasBeenActive);}catch(e){return false;}}
function unlock(){
  /* Browsers allow sound only after someone interacts with the page. Any click or key re-arms it,
     and a context the browser left suspended is replaced with a fresh one. */
  try{ var AC=window.AudioContext||window.webkitAudioContext; if(!AC) return;
    if(audioCtx&&audioCtx.state==='running') return;
    if(audioCtx){ try{ audioCtx.onstatechange=null; audioCtx.close(); }catch(e){} }
    audioCtx=new AC();
    audioCtx.onstatechange=function(){ lastSig=''; try{ window.renderCritAlert(); }catch(e){} };
    if(audioCtx.state!=='running'){ var pr=audioCtx.resume(); if(pr&&pr.then) pr.then(function(){ lastSig=''; window.renderCritAlert(); }).catch(function(){}); }
    lastSig='';
  }catch(e){}
}
['pointerdown','mousedown','click','keydown','touchstart'].forEach(function(t){document.addEventListener(t,function(){ unlock(); try{ window.renderCritAlert(); }catch(e){} },true);});
function chime(){
  if(!soundOn()&&wasActive()) unlock();
  if(!soundOn()) return;
  try{ var t0=audioCtx.currentTime+.03;
    [[659.25,0],[880,.17],[659.25,.55],[880,.72]].forEach(function(n){
      var o=audioCtx.createOscillator(), g=audioCtx.createGain(), t=t0+n[1];
      o.type='sine'; o.frequency.value=n[0];
      g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(.22,t+.02); g.gain.exponentialRampToValueAtTime(.0001,t+.16);
      o.connect(g); g.connect(audioCtx.destination); o.start(t); o.stop(t+.18);
    });
  }catch(e){}
}

function softChime(){
  try{ if(localStorage.getItem('pvx:sound:reminder')==='off') return; }catch(e){}   /* PVX-N197: Operations > Reminder chime */
  if(!soundOn()&&wasActive()) unlock();
  if(!soundOn()) return;
  try{ var t0=audioCtx.currentTime+.03;
    [[587.33,0],[783.99,.2]].forEach(function(n){
      var o=audioCtx.createOscillator(), g=audioCtx.createGain(), t=t0+n[1];
      o.type='sine'; o.frequency.value=n[0];
      g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(.12,t+.03); g.gain.exponentialRampToValueAtTime(.0001,t+.3);
      o.connect(g); g.connect(audioCtx.destination); o.start(t); o.stop(t+.32);
    });
  }catch(e){}
}

/* today's shift doctors */
function shiftDoctors(){
  var out=[];
  try{ SHIFTS.forEach(function(s){ var id=shiftAssign[s.key]; if(!id||id==='unassigned'||id==='relief') return;
      var d=DOCTORS.find(function(x){return x.id===id;}); if(!d) return;
      var hit=out.find(function(o){return o.d.id===id;});
      if(hit) hit.shifts.push(s); else out.push({d:d,shifts:[s]}); }); }catch(e){}
  return out;
}
function patientCount(id){var n=0;try{n=activeCountForDoctor(id);}catch(e){} return n===0?'No patients':(n===1?'1 patient':n+' patients');}
function initials(n){return String(n||'').split(/\s+/).map(function(w){return w[0]||'';}).join('').slice(0,2).toUpperCase();}
function docBtn(d,shifts,dl){
  var col=shifts&&shifts.length?shifts[0].color:(d.baseColor||d.color||'#5C5E62');
  var sub=(shifts&&shifts.length?shifts.map(function(s){return s.label;}).join(' + ')+' · ':'')+patientCount(d.id);
  return '<button class="ci-doc ci-s" style="--d:'+dl+'s" type="button" data-doc="'+esc(d.id)+'"><span class="ci-av" style="background:'+esc(col)+'">'+esc(initials(d.name))+'</span><span><b>'+esc(d.name)+'</b><small>'+esc(sub)+'</small></span></button>';
}

/* view html */
function dur(ms){var s=Math.max(0,Math.round(ms/1000));if(s>=3600){var h=Math.floor(s/3600),m=Math.floor((s%3600)/60);return h+'h '+String(m).padStart(2,'0')+'m';}return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
function mmss(ms){var s=Math.max(0,Math.floor(ms/1000));if(s>=3600)return Math.floor(s/3600)+':'+String(Math.floor(s%3600/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');return Math.floor(s/60)+':'+String(s%60).padStart(2,'0');}
function arrMs(p){var t=new Date(p.arrival).getTime();return isFinite(t)?t:null;}
function sig(p){var sp='';try{sp=(typeof speciesEnglish==='function'?speciesEnglish(p.species):p.species)||'';}catch(e){sp=p.species||'';} var age='';try{age=formatPatientAge(p)||'';}catch(e){} return [sp,age].filter(Boolean).join(' ');}
function resus(p){try{return normalizeResusPref(p.resusPref);}catch(e){return '';}}
function alertHTML(p,more){
  var loc=(p.room&&p.room!=='Lobby')?p.room:'Lobby', a=arrMs(p), r=resus(p), g=sig(p);
  var h='<div class="ci-row"><div class="ci-ic ci-s" style="--d:.02s">'+ECG+'</div>'
   +'<button class="ci-main ci-s" style="--d:.07s" type="button" data-open="'+esc(p.id)+'" aria-label="Open '+esc(p.name)+'">'
   +'<span class="ci-kicker">Critical Patient · '+esc(loc)+'</span>'
   +'<span class="ci-name">'+esc(p.name||'Unnamed patient')+(g?' <span class="ci-sig">'+esc(g)+'</span>':'')+'</span>'
   +'<span class="ci-meta">'+(a?'<span class="ci-wait" data-arr="'+a+'">Waiting '+mmss(Date.now()-a)+'</span>':'Just arrived')+(p.reason?', '+esc(p.reason):'')+'</span></button>'
   +(r?'<span class="ci-tag ci-s" style="--d:.11s">'.replace('ci-tag','ci-tag '+(r==='DNR'?'dnr':'cpr'))+r+'</span>':'')
   +(more>0?'<span class="ci-more ci-s" style="--d:.12s">+'+more+' more</span>':'')
   +(pickFor===p.id?'':'<button class="ci-take ci-s" style="--d:.14s" type="button" data-take="'+esc(p.id)+'">Take Case</button>')+'</div>';
  if(pickFor===p.id){
    var on=shiftDoctors(), rest;
    try{ rest=DOCTORS.filter(function(d){return !on.some(function(o){return o.d.id===d.id;});}); }catch(e){ rest=[]; }
    h+='<div class="ci-pick">'+(on.length?'':'<div class="ci-pick-h ci-s" style="--d:.05s"><span>Shifts haven\'t been set today. Choose the doctor taking '+esc(p.name)+'.</span></div>');
    var grid=on.length?on:rest.map(function(d){return {d:d,shifts:[]};});
    h+='<div class="ci-docs">'+grid.map(function(o,i){return docBtn(o.d,o.shifts,(.08+i*.035).toFixed(3));}).join('')+'</div>';
    if(on.length&&rest.length&&showAll){ h+='<div class="ci-all"><div class="ci-docs">'+rest.map(function(d,i){return docBtn(d,[],(.03+i*.02).toFixed(3));}).join('')+'</div></div>'; }
    h+='<div class="ci-foot ci-s" style="--d:.16s">'+(on.length&&rest.length?'<button class="ci-link" type="button" data-all="1">'+(showAll?'Hide other doctors':'Another doctor')+'</button>':'<span></span>')+(on.length?'<span class="ci-keys">'+(on.length>1?'Press 1 to '+Math.min(9,on.length):'Press 1')+'</span>':'')+'<button class="ci-link" type="button" data-cancel="1">Cancel</button></div></div>';
  } else if(!soundOn()){
    h+='<div class="ci-hint ci-s" style="--d:.18s">Sound is off on this screen. '+(matchMedia('(pointer:coarse)').matches?'Tap':'Click')+' anywhere in Flow to turn it on.</div>';
  }
  return h;
}
function takenHTML(){
  return '<div class="ci-row"><div class="ci-ic ci-s" style="--d:0s">'+CHECK+'</div><div class="ci-main ci-s" style="--d:.06s;cursor:default">'
   +'<span class="ci-kicker">Case Taken</span><span class="ci-name">'+esc(doneMsg.name)+' · '+esc(doneMsg.doc)+'</span>'
   +'<span class="ci-meta">'+(doneMsg.took!=null?'Taken in '+dur(doneMsg.took):'Just now')+(doneMsg.by?' · by '+esc(doneMsg.by):'')+'</span></div>'
   +'<button class="ci-link ci-undo ci-s" style="--d:.12s" type="button" data-undo="1">Undo</button></div>';
}

/* island motion: pill -> expand -> content in; content out -> pill -> gone */
function targetW(){return Math.max(PILL_W,Math.min(660,(window.innerWidth||800)-24));}
function measure(){var b=box();b.style.setProperty('--ci-w',targetW()+'px');return Math.max(PILL_H,inner().offsetHeight);}
function size(w,h){var b=box();b.style.width=w+'px';b.style.height=h+'px';}
function later(ms,fn){var t=token;setTimeout(function(){ if(t===token) fn(); }, REDUCE?0:ms);}
function show(html,taken){
  var b=box(); token++;
  b.classList.toggle('taken',!!taken);
  if(phase==='hidden'||phase==='closing'){
    phase='opening';
    inner().innerHTML=html; wire();
    b.classList.remove('content'); b.classList.add('pill');
    size(PILL_W,PILL_H); void b.offsetWidth; b.classList.add('on');
    later(180,function(){ b.classList.remove('pill'); size(targetW(),measure());
      later(250,function(){ b.classList.add('content'); phase='open'; }); });
    return;
  }
  b.classList.remove('content');
  later(130,function(){ inner().innerHTML=html; wire(); b.classList.remove('pill'); b.classList.add('on'); size(targetW(),measure()); later(60,function(){ b.classList.add('content'); phase='open'; }); });
}
function hide(){
  if(phase==='hidden'||phase==='closing') return;
  var b=box(); token++; phase='closing';
  b.classList.remove('content');
  later(140,function(){ b.classList.add('pill'); size(PILL_W,PILL_H);
    later(420,function(){ b.classList.remove('on'); later(220,function(){ b.classList.remove('pill','taken'); inner().innerHTML=''; phase='hidden'; }); }); });
}
function wire(){
  var b=box();
  b.querySelectorAll('[data-take]').forEach(function(x){ x.onclick=function(){ pickFor=x.getAttribute('data-take'); showAll=false; lastSig=''; window.renderCritAlert(); }; });
  b.querySelectorAll('[data-open]').forEach(function(x){ x.onclick=function(){ window.critOpenPatient(x.getAttribute('data-open')); }; });
  b.querySelectorAll('[data-doc]').forEach(function(x){ x.onclick=function(){ window.critTakeCase(pickFor, x.getAttribute('data-doc')); }; });
  b.querySelectorAll('[data-all]').forEach(function(x){ x.onclick=function(){ showAll=!showAll; lastSig=''; window.renderCritAlert(); }; });
  b.querySelectorAll('[data-cancel]').forEach(function(x){ x.onclick=function(){ pickFor=null; lastSig=''; window.renderCritAlert(); }; });
  b.querySelectorAll('[data-undo]').forEach(function(x){ x.onclick=function(){ window.critUndoTake(); }; });
  if(pickFor){ var f=b.querySelector('.ci-pick>.ci-docs [data-doc]'); if(f) setTimeout(function(){ try{ f.focus({preventScroll:true}); }catch(e){} },REDUCE?0:420); }
}
document.addEventListener('keydown',function(e){
  if(e.key==='Escape'&&pickFor){ pickFor=null; lastSig=''; window.renderCritAlert(); return; }
  if(!pickFor||!/^[1-9]$/.test(e.key)||e.metaKey||e.ctrlKey||e.altKey) return;
  var t=e.target, tag=t&&t.tagName; if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||(t&&t.isContentEditable)) return;
  var btns=box().querySelectorAll('.ci-pick>.ci-docs [data-doc]'); var btn=btns[Number(e.key)-1];
  if(btn){ e.preventDefault(); btn.click(); }
});
window.addEventListener('resize',function(){ if(phase==='open'){ size(targetW(),measure()); } });
function tickStart(){ if(tickT) return; tickT=setInterval(function(){ var w=document.querySelector('#critIsland .ci-wait'); if(w) w.textContent='Waiting '+mmss(Date.now()-Number(w.dataset.arr)); },1000); }
function tickStop(){ clearInterval(tickT); tickT=null; }

/* actions */
window.critTakeCase=function(id,doctorId){
  var p=byId(id);
  if(!p||!untaken(p)){ pickFor=null; lastSig=''; window.renderCritAlert(); return; }
  var d=null; try{ d=DOCTORS.find(function(x){return x.id===doctorId;})||null; }catch(e){}
  if(!d){ return; }
  var at=new Date(), by=me();
  p.critTakenAt=at; p.critTakenBy=d.name;
  try{ if(AUTH&&AUTH.currentUser) p.critTakenUid=AUTH.currentUser.uid; }catch(e){}
  (p.timeline=p.timeline||[]).push({label:'Critical case taken', at:at, meta:d.name+(by&&by!==d.name?' · by '+by:'')});
  try{ assignDoctor(p,d.id); }catch(e){ p.doctor=d.id; }
  localTaken.add(p.id); pickFor=null; showAll=false;
  var arr=new Date(p.arrival).getTime();
  doneMsg={id:p.id, name:p.name||'Patient', doc:d.name, docId:d.id, by:(by&&by!==d.name)?by:'', took:isFinite(arr)?(at.getTime()-arr):null};
  lastTake={id:doneMsg.id, doc:d.name, docId:d.id, until:Date.now()+9000};
  clearTimeout(doneT); doneT=setTimeout(function(){ doneMsg=null; lastSig=''; window.renderCritAlert(); },6000);
  try{ if(typeof scheduleRender==='function') scheduleRender(); else renderAll(); }catch(e){}
  lastSig=''; window.renderCritAlert();
};
window.critUndoTake=function(){
  var m=lastTake; if(!m||Date.now()>m.until) return;
  var p=byId(m.id); lastTake=null; doneMsg=null; clearTimeout(doneT);
  if(p&&p.critTakenAt){
    if(p.doctor===m.docId){ p.doctor='unassigned'; try{ ctSyncPrimary(p); }catch(e){} }
    p.critTakenAt=null; p.critTakenBy=null; p.critTakenUid=null;
    (p.timeline=p.timeline||[]).push({label:'Critical take undone', at:new Date(), meta:m.doc+' · by '+me()});
    localTaken.delete(p.id);
    try{ if(typeof scheduleRender==='function') scheduleRender(); else renderAll(); }catch(e){}
  }
  lastSig=''; window.renderCritAlert();
};
window.critOpenPatient=function(id){
  try{ if(typeof currentApp!=='undefined'&&currentApp!=='flow') switchView(currentView==='client'?'dashboard':currentView); }catch(e){}
  try{ openDrawer(id); }catch(e){}
};

window.renderCritAlert=function(){
  var tv=onTV(), L=tv?[]:list(), ids=L.map(function(p){return p.id;});
  shownIds.forEach(function(id){
    if(ids.indexOf(id)>-1||localTaken.has(id)||tv) return;
    var p=byId(id); var by=p?takenBy(p):'';
    if(by){ try{ notify('Critical case taken', esc(p.name)+' · '+esc(by), {icon:'doctor', color:'var(--priority-p1)'}); }catch(e){} }
  });
  shownIds=ids;
  if(pickFor&&ids.indexOf(pickFor)<0){ pickFor=null; showAll=false; }
  var fresh=L.filter(function(p){return !announced.has(p.id);});
  fresh.forEach(function(p){announced.add(p.id);});
  if(fresh.length && Date.now()-BOOT>8000){ chime(); try{ if(window.pvxSay) pvxSay('Critical case waiting: '+fresh.map(function(p){ return p.name; }).join(', ')); }catch(e){} }   /* PVX-N197 */
  var nowT=Date.now();
  L.forEach(function(p){ if(!firstSeen.has(p.id)) firstSeen.set(p.id,nowT); });
  var due=L.filter(function(p){ return !reminded.has(p.id) && nowT-firstSeen.get(p.id)>=120000; });
  if(due.length){ due.forEach(function(p){ reminded.add(p.id); }); softChime(); }
  if(L.length&&!soundOn()&&wasActive()&&Date.now()-lastTry>10000){ lastTry=Date.now(); unlock(); }
  document.body.classList.toggle('crit-active', L.length>0 && !doneMsg);
  var p=L[0];
  var onDocs=''; try{ onDocs=JSON.stringify(shiftAssign); }catch(e){}
  var key=tv+'|'+soundOn()+'|'+(doneMsg?doneMsg.name+doneMsg.doc:'')+'|'+pickFor+'|'+showAll+'|'+ids.join(',')+'|'+(pickFor?onDocs:'')+'|'+(p?[p.name,p.room,p.reason,p.resusPref,p.species,p.arrival&&new Date(p.arrival).getTime()].join('~'):'');
  if(key===lastSig) return;
  lastSig=key;
  if(tv||(!L.length&&!doneMsg)){ tickStop(); hide(); return; }
  if(doneMsg){ tickStop(); show(takenHTML(),true); return; }
  show(alertHTML(p,L.length-1),false);
  tickStart();
};
setInterval(function(){ try{ window.renderCritAlert(); }catch(e){} },2000);
try{ window.renderCritAlert(); }catch(e){}
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,14521)}

/* Today's Shift Assignments reset: Morning ER, Criticalist and Swing clear at midnight (hospital
   time); Overnight clears at 7:00 AM so the overnight doctor carries through the night. Assignments
   older than their reset are ignored on load, and at each reset one open screen saves the cleared list. */
try{(function(){
var OVERNIGHT_KEY='overnight', OVERNIGHT_RESET_H=7;
function dayKey(d){ try{ return _hospDayKey(d); }catch(e){ return new Date(d).toDateString(); } }
function cycKey(d){ return dayKey(new Date(new Date(d).getTime()-OVERNIGHT_RESET_H*3600e3)); }
function keys(a){ var k={}; try{ Object.keys(shiftAssign).forEach(function(x){ k[x]=1; }); }catch(e){} Object.keys(a||{}).forEach(function(x){ k[x]=1; }); return Object.keys(k); }
function filtered(data){
  var a=(data&&data.assignments)||{}, up=data&&data.updated_at, now=new Date(), out={}, dropped=false;
  keys(a).forEach(function(k){
    var v=a[k]||null, ok=!!up && (k===OVERNIGHT_KEY ? cycKey(up)===cycKey(now) : dayKey(up)===dayKey(now));
    out[k]=ok?v:null; if(v&&!ok) dropped=true;
  });
  return {out:out, dropped:dropped};
}
window._shiftsForToday=function(data){
  if(!data||!data.assignments) return data?data.assignments:null;
  var f=filtered(data); if(f.dropped) window.__shiftsStale=true; return f.out;
};
function applyLocal(a){
  try{ if(typeof _shiftModalOpen!=='undefined'&&_shiftModalOpen) return;
    Object.keys(shiftAssign).forEach(function(k){ shiftAssign[k]=null; }); Object.assign(shiftAssign,a||{});
    applyShiftColors(); renderAll(); }catch(e){}
}
async function rollover(){
  try{
    if(typeof DB==='undefined'||!DB){ var b={}; Object.keys(shiftAssign).forEach(function(k){ b[k]=(k===OVERNIGHT_KEY&&cycKey(new Date())===lastCyc)?shiftAssign[k]:null; }); applyLocal(b); return; }
    var ref=DB.collection('shifts').doc(TENANT_ID);
    var snap=await ref.get(); var data=snap.exists?snap.data():null;
    if(!data||!data.assignments) return;
    var f=filtered(data); applyLocal(f.out);
    if(f.dropped&&typeof Backend!=='undefined'&&Backend.mode==='staff'){
      await DB.runTransaction(async function(tx){
        var s=await tx.get(ref), d=s.exists?s.data():null; if(!d||!d.assignments) return;
        var g=filtered(d); if(!g.dropped) return;
        tx.set(ref,{tenant_id:TENANT_ID, assignments:g.out, updated_at:new Date().toISOString(), reset_reason:'scheduled'},{merge:true});
      });
    }
  }catch(e){}
}
var lastDay=dayKey(new Date()), lastCyc=cycKey(new Date());
setInterval(function(){ var d=dayKey(new Date()), c=cycKey(new Date()); if(d!==lastDay||c!==lastCyc){ lastDay=d; lastCyc=c; rollover(); } },30000);
setTimeout(function(){ if(window.__shiftsStale) rollover(); },12000);
window.__shiftReset={filtered:filtered, dayKey:dayKey, cycKey:cycKey};
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,14757)}

/* script */

/* Offline support and automatic updates.
   - Registers the service worker so Flow opens and shows the last board with no connection.
   - A small capsule appears only when something needs attention: offline, syncing, just synced,
     or an update ready. It stays hidden while everything is live.
   - New versions of Flow are detected in the background and applied when the screen is idle,
     online, and has nothing waiting to sync, so nobody loses what they are doing. */
try{(function(){
var LOBBY=/[?&](display|tv|lobby)=?/.test(location.search);
var CHECK_EVERY=120000, IDLE_MS=45000, RELOAD_GUARD_MS=5*60000;
var state={online:navigator.onLine, fromCache:false, cacheSince:0, pending:0, offlineSince:navigator.onLine?0:Date.now(), wasOffline:!navigator.onLine, synced:0, update:false};
var lastInput=Date.now(), loadedTag=null, el=null, lastHTML='';

/* service worker */
if('serviceWorker' in navigator && location.protocol==='https:'){
  window.addEventListener('load',function(){ navigator.serviceWorker.register('/sw.js',{scope:'/'}).catch(function(){}); });
}

/* capsule */
function capsule(){ if(!el){ el=document.createElement('div'); el.id='flowNet'; el.setAttribute('role','status'); el.setAttribute('aria-live','polite'); document.body.appendChild(el); } return el; }
function clock(t){ try{ return new Date(t).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'}); }catch(e){ return ''; } }
function onTV(){ try{ return document.body.classList.contains('client-mode')||LOBBY; }catch(e){ return false; } }
var ICON={
  off:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3l18 18"/><path d="M8.5 16.5a5 5 0 0 1 7 0"/><path d="M5 12.9a10 10 0 0 1 5.2-2.8"/><path d="M14.7 10.2A10 10 0 0 1 19 12.9"/><path d="M2 8.8a15 15 0 0 1 4.2-2.7"/><path d="M10.7 5A15 15 0 0 1 22 8.8"/><path d="M12 20h.01"/></svg>',
  sync:'<svg class="fn-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 4v5h-5"/></svg>',
  ok:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
  up:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5"/><path d="M5 12l7-7 7 7"/></svg>'
};
function feedDown(){ try{ return typeof Backend!=='undefined'&&Backend.mode==='staff'&&(Backend.conn==='reconnecting'||Backend.conn==='error')&&Backend._connSince&&Date.now()-Backend._connSince>6000; }catch(e){ return false; } }
function offline(){ return !state.online || (state.fromCache && state.cacheSince && Date.now()-state.cacheSince>8000) || feedDown(); }
function waiting(n){ return n===1?'1 change waiting':n+' changes waiting'; }
function render(){
  var c=capsule(), off=offline(), html='', cls='';
  if(off){
    if(!state.offlineSince) state.offlineSince=Date.now();
    state.wasOffline=true;
    cls='off'; html=ICON.off+'<span><b>'+(state.online?'Reconnecting':'Offline')+'</b> since '+clock(state.offlineSince)+' · '+(state.pending?waiting(state.pending):(state.online?'showing the last saved board':'Flow keeps working'))+'</span>';
  } else if(state.pending>0 && state.pendingSince && Date.now()-state.pendingSince>15000){
    cls='sync'; html=ICON.sync+'<span><b>Not saved yet</b> · '+(state.pending===1?'1 change':state.pending+' changes')+' still saving — keep this screen open</span>';
  } else if(state.pending>0 && state.wasOffline){
    cls='sync'; html=ICON.sync+'<span>Syncing '+(state.pending===1?'1 change':state.pending+' changes')+'</span>';
  } else if(state.wasOffline){
    state.wasOffline=false; state.offlineSince=0; state.synced=Date.now();
    cls='ok'; html=ICON.ok+'<span>Back online · all changes saved</span>';
  } else if(state.synced && Date.now()-state.synced<2600){
    cls='ok'; html=ICON.ok+'<span>Back online · all changes saved</span>';
  } else if(state.update){
    cls='up'; html=ICON.up+'<span>Update ready</span><button type="button" data-fn-refresh>Refresh</button>';
  }
  if(onTV()) { cls=''; html=''; }
  var key=cls+'|'+html;
  if(key===lastHTML) return;
  lastHTML=key;
  if(!cls){ c.className=''; return; }
  c.innerHTML=html; c.className='show '+cls;
  var b=c.querySelector('[data-fn-refresh]'); if(b) b.onclick=function(){ applyUpdate(true); };
}
setInterval(render,1000);
window.addEventListener('online',function(){ state.online=true; render(); checkUpdate(); });
window.addEventListener('offline',function(){ state.online=false; state.offlineSince=Date.now(); render(); });

/* pending writes and cache state, from Firestore itself */
function watch(){
  try{
    if(LOBBY||typeof DB==='undefined'||!DB||typeof TENANT_ID==='undefined') return;
    fvVisitsListen(function(docs,meta){   /* the same queries as the main list: Firestore shares them, nothing is read twice */
      state.pending=docs.filter(function(d){ return d.metadata.hasPendingWrites; }).length; if(state.pending&&!state.pendingSince) state.pendingSince=Date.now(); if(!state.pending) state.pendingSince=0;
      var fc=!!(meta&&meta.fromCache);
      if(fc&&!state.fromCache) state.cacheSince=Date.now();
      state.fromCache=fc; if(!fc) state.cacheSince=0;
      render();
    },function(){ setTimeout(watch,5000); },{includeMetadataChanges:true});   /* n92: restart after an error */
  }catch(e){}
}
try{ if(typeof AUTH!=='undefined'&&AUTH&&AUTH.onAuthStateChanged){ var started=false; AUTH.onAuthStateChanged(function(u){ if(u&&!started){ started=true; watch(); } }); } }catch(e){}

/* updates */
['pointerdown','keydown','wheel','touchstart'].forEach(function(t){ document.addEventListener(t,function(){ lastInput=Date.now(); },{capture:true,passive:true}); });
function myBuild(){ var m=document.querySelector('meta[name="flow-build"]'); return m?m.getAttribute('content'):null; }
async function liveBuild(){
  /* Reads only the first 2 KB of the live page, where the build stamp sits. */
  try{ var r=await fetch('/',{headers:{Range:'bytes=0-2047'},cache:'no-store'}); if(!(r.status===206||r.ok)) return null;
    var t=await r.text(); var m=t.match(/<meta name="flow-build" content="([^"]+)"/); return m?m[1]:null; }catch(e){ return null; }
}
function busy(){
  var a=document.activeElement, tag=a&&a.tagName;
  if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||(a&&a.isContentEditable)) return true;
  if(document.querySelector('#critIsland .ci-pick, #critIsland.taken')) return true;
  var open=document.querySelectorAll('.open');
  for(var i=0;i<open.length;i++){ var cn=(typeof open[i].className==='string')?open[i].className:''; var s=(open[i].id||'')+' '+cn; if(/modal|drawer|scrim|sheet|menu|popover|panel/i.test(s)) return true; }
  return false;
}
function canReload(){
  if(offline()||state.pending>0) return false;
  if(!onTV()&&(Date.now()-lastInput<IDLE_MS||busy())) return false;
  var last=0; try{ last=Number(sessionStorage.getItem('flowUpdateAt')||0); }catch(e){}
  return Date.now()-last>RELOAD_GUARD_MS;
}
function applyUpdate(now){
  if(!now&&!canReload()) return;
  if(offline()) return;
  try{ sessionStorage.setItem('flowUpdateAt',String(Date.now())); }catch(e){}
  location.reload();
}
async function checkUpdate(){
  if(!loadedTag||offline()) return;
  var cur=await liveBuild();
  if(cur&&cur!==loadedTag){ state.update=true; render(); applyUpdate(false); }
}
loadedTag=myBuild();
setInterval(checkUpdate,CHECK_EVERY);
setInterval(function(){ if(state.update) applyUpdate(false); },15000);
document.addEventListener('visibilitychange',function(){ if(document.visibilityState==='visible') checkUpdate(); });
window.__flowNet={state:state, checkUpdate:checkUpdate, loadedTag:function(){ return loadedTag; }};
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,14809)}

/* script */

/* Voice commands. On for every workstation (approved by VCA IT). Click the mic in the search bar
   (stops after a pause), or hold Space when not typing, speak, release. Flow shows what it understood;
   safe changes happen at once with Undo, everything else waits for Confirm. Uses the browser's speech
   recognition (audio is processed by Google in Chrome). Never admits or discharges.
   A single screen can opt out with ?voice=off and back in with ?voice=on.
   Typed commands in the search bar always work, with or without the mic. */
/* n333: Flow only */

/* script */

/* Flow operations layer
   1. Safer saving: only the fields that changed are written, so two screens never erase each other's work.
   2. Stale-patient sweep: anyone on the board over 12 hours gets a Discharge / Admit / Keep prompt.
   3. Milestones: roomed and doctor-assigned times are recorded quietly for analytics.
   4. Least-busy doctor: doctor pickers show on-shift doctors first, lightest load on top.
   5. Live presence: who else has a patient open, and "Kristi just moved Bella to Exam".
   Everything here is additive; if any part fails, Flow keeps working as before. */
try{(function(){
var LOBBY=/[?&](display|tv|lobby)=?/.test(location.search);
function esc(v){return String(v==null?'':v).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function ms(v){ if(!v) return 0; if(v instanceof Date) return v.getTime(); if(v.toDate) return v.toDate().getTime(); if(typeof v==='number') return v; var n=new Date(v).getTime(); return isNaN(n)?0:n; }
function me(){ var u=null; try{ u=AUTH&&AUTH.currentUser; }catch(e){} var n=''; try{ n=(typeof CURRENT_USER!=='undefined'&&CURRENT_USER)?String(CURRENT_USER):''; }catch(e){} return {uid:(u&&u.uid)||'', name:n||(u&&u.email)||''}; }
function first(n){ return String(n||'').trim().split(/\s+/)[0]||'Someone'; }
function inits(n){ var w=String(n||'').trim().split(/\s+/); return ((w[0]||'')[0]||'').toUpperCase()+((w.length>1?w[w.length-1][0]:'')||'').toUpperCase(); }
function pn(p){ return ((p.name||'')+' '+(p.last||'')).trim(); }
function onTV(){ try{ return LOBBY||document.body.classList.contains('client-mode')||document.body.classList.contains('tv-mode'); }catch(e){ return false; } }

/* ---------- 1. safer saving ---------- */
window.fvSaveVisit=function(batch,p,prev){
  var ref=DB.collection('visits').doc(String(p.id)), row=mapToDb(p), who=me();
  var stamp={last_by:who.name||null, last_by_uid:who.uid||null, last_at:new Date().toISOString()};
  var old=null; try{ old=prev[row.id]?JSON.parse(prev[row.id]):null; }catch(e){ old=null; }
  if(!old){ batch.set(ref, Object.assign({}, row, stamp), {merge:true}); return; }
  var d={}, n=0;
  Object.keys(row).forEach(function(k){ if(row[k]===undefined) return; if(JSON.stringify(row[k])!==JSON.stringify(old[k])){ d[k]=row[k]; n++; } });
  if(!n) return;
  batch.update(ref, Object.assign(d, stamp));
};
/* Unsafe whole-record merge fallback disabled. An operator must reconcile
   conflicts against the latest server version before retrying. */
window.fvSaveFallback=async function(){ throw new Error('Whole-record fallback is disabled to protect concurrent edits.'); };

/* ---------- 3. milestones ---------- */
try{ if(typeof moveRoom==='function'){ var _mr=moveRoom; moveRoom=function(p,r){ var was=p&&p.room; var out=_mr.apply(this,arguments);
  try{ if(p&&!p.msRoomedAt&&(!was||was==='Lobby')&&p.room&&p.room!=='Lobby') p.msRoomedAt=new Date(); }catch(e){} return out; }; } }catch(e){}
try{ if(typeof assignDoctor==='function'){ var _ad=assignDoctor; assignDoctor=function(p,id){ var out=_ad.apply(this,arguments);
  try{ if(p&&!p.msDoctorAt&&id&&id!=='unassigned'&&p.doctor===id) p.msDoctorAt=new Date(); }catch(e){} return out; }; } }catch(e){}

/* ---------- 4. least-busy doctor ---------- */
function onShift(){ var on={}; try{ Object.keys(shiftAssign||{}).forEach(function(k){ if(shiftAssign[k]) on[shiftAssign[k]]=k; }); }catch(e){} return on; }
function load(id){ try{ return activeCountForDoctor(id); }catch(e){ return 0; } }
function ranked(){ var on=onShift();
  return DOCTORS.filter(function(d){ return d&&d.id&&d.id!=='unassigned'; }).map(function(d){ return {d:d,n:load(d.id),on:!!on[d.id]}; })
    .sort(function(a,b){ return (b.on-a.on)||(a.n-b.n)||String(a.d.name).localeCompare(String(b.d.name)); }); }
window.fvLeastBusy=function(){ var b=ranked().find(function(x){ return x.on; }); return b?b.d:null; };
window.fvDoctorItems=function(){ var r=ranked(), best=r.find(function(x){ return x.on; });
  return r.map(function(x){ var tag=x.n===0?'Free':(x.n+' active');
    var label=x===best?'Suggested':(x.on?'On shift · '+tag:tag);
    return Object.assign({}, x.d, {name:esc(x.d.name)+'<span class="fv-load'+(x===best?' best':'')+(x.on?'':' off')+'" title="'+(x.on?'On shift':'Off shift')+' · '+tag+'">'+label+'</span>'}); }); };

if(LOBBY) return;

/* ---------- 2. stale-patient sweep ---------- */
var STALE_H=12, sheet=null, pill=null, AUTO_KEY='fvStaleAuto';
function staleList(){ var now=Date.now(); try{ return PATIENTS.filter(function(p){ return isActive(p)&&!p._demo&&p.status!=='Hospitalized'&&ms(p.arrival)&&(now-ms(p.arrival))>STALE_H*3600000&&!(p.staleKeepUntil&&ms(p.staleKeepUntil)>now); })
  .sort(function(a,b){ return ms(a.arrival)-ms(b.arrival); }); }catch(e){ return []; } }
function hrs(p){ var h=Math.round((Date.now()-ms(p.arrival))/3600000); return h>=48?Math.round(h/24)+' days':h+' h'; }
function when(p){ try{ return new Date(ms(p.arrival)).toLocaleString([], {month:'short', day:'numeric', hour:'numeric', minute:'2-digit'}); }catch(e){ return ''; } }
function buildStale(){
  pill=document.createElement('button'); pill.id='fvStalePill'; pill.type='button'; document.body.appendChild(pill);
  pill.onclick=function(){ openSheet(); };
  sheet=document.createElement('div'); sheet.id='fvStale'; sheet.setAttribute('role','dialog'); sheet.setAttribute('aria-modal','true'); sheet.setAttribute('aria-label','Patients on the board over 12 hours');
  sheet.innerHTML='<div class="fs-scrim"></div><div class="fs-card"><div class="fs-head"><div><b>Still here?</b><span>These patients have been on the board over 12 hours. Clearing them keeps wait times and alerts accurate.</span></div><button class="fs-x" type="button" aria-label="Close">'+PVX_GI.xmark+'</button></div><div class="fs-list"></div><div class="fs-foot"><button class="fs-done" type="button">Done</button></div></div>';
  document.body.appendChild(sheet);
  sheet.querySelector('.fs-scrim').onclick=closeSheet; sheet.querySelector('.fs-x').onclick=closeSheet; sheet.querySelector('.fs-done').onclick=closeSheet;
  document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&sheet.classList.contains('show')){ e.stopPropagation(); closeSheet(); } },true);
  sheet.querySelector('.fs-list').addEventListener('click',function(e){ var b=e.target.closest('button[data-act]'); if(!b) return;
    var p=PATIENTS.find(function(x){ return String(x.id)===b.getAttribute('data-id'); }); if(!p) return; var act=b.getAttribute('data-act');
    if(act==='keep'){ p.staleKeepUntil=new Date(Date.now()+STALE_H*3600000); (p.timeline=p.timeline||[]).push({label:'Kept on board (12-hour review)', at:new Date(), meta:me().name}); try{ scheduleRender(); }catch(_){ try{ renderAll(); }catch(__){} } rowDone(b,'Kept'); return; }
    if(act==='admit'&&window.pvxCanAdmit&&!pvxCanAdmit()){ pvxAdmitDenied(); return; }   /* n253 */
    /* Discharge / Admit need a second tap */
    if(!b.classList.contains('arm')){ sheet.querySelectorAll('button.arm').forEach(function(x){ x.classList.remove('arm'); x.textContent=x.getAttribute('data-label'); });
      b.classList.add('arm'); b.textContent='Confirm'; clearTimeout(b._t); b._t=setTimeout(function(){ b.classList.remove('arm'); b.textContent=b.getAttribute('data-label'); },4000); return; }
    try{ completePatient(p, act==='admit'?'Admitted':'Discharged'); }catch(err){ return; }
    rowDone(b, act==='admit'?'Admitted':'Discharged'); });
}
function rowDone(b,label){ var r=b.closest('.fs-row'); if(!r) return; r.classList.add('done'); r.querySelector('.fs-act').innerHTML='<span class="fs-ok">'+esc(label)+'</span>';
  setTimeout(function(){ r.remove(); if(!sheet.querySelector('.fs-row')) closeSheet(); updatePill(); },900); }
function renderSheet(){ var L=staleList(), list=sheet.querySelector('.fs-list');
  list.innerHTML=L.map(function(p){ var c='#6FD3E6'; try{ c=STATUSES[p.status].color; }catch(e){}
    return '<div class="fs-row"><span class="fs-med" style="--c:'+c+'">'+esc((p.name||'?')[0])+'</span><div class="fs-t"><b>'+esc(pn(p))+'</b><small>'+esc(hrs(p))+' · arrived '+esc(when(p))+' · '+esc(p.status)+' · '+esc(p.room||'Lobby')+'</small></div>'
      +'<div class="fs-act"><button type="button" data-act="discharge" data-label="Discharge" data-id="'+esc(p.id)+'">Discharge</button><button type="button" data-act="admit" data-label="Admit" data-id="'+esc(p.id)+'">Admit</button><button type="button" class="ghost" data-act="keep" data-label="Keep" data-id="'+esc(p.id)+'">Keep</button></div></div>'; }).join('')
    ||'<div class="fs-empty">All clear.</div>'; }
function openSheet(){ if(!sheet) return; renderSheet(); sheet.classList.add('show'); try{ localStorage.setItem(AUTO_KEY,String(Date.now())); }catch(e){} }
function closeSheet(){ if(sheet) sheet.classList.remove('show'); updatePill(); }
function updatePill(){ if(!pill) return; var n=staleList().length, show=n>0&&!onTV()&&!!me().uid;
  pill.classList.toggle('show',show); if(show) pill.innerHTML='<i></i>'+n+(n===1?' patient':' patients')+' over 12 hours<span>Review</span>'; }
function busy(){ var a=document.activeElement, t=a&&a.tagName; if(t==='INPUT'||t==='TEXTAREA'||t==='SELECT') return true;
  try{ if(document.getElementById('drawer').classList.contains('open')) return true; }catch(e){} return !!document.querySelector('#critIsland .ci-pick, .modal.open, .sheet.open'); }
function hospHour(){ try{ return Number(new Date().toLocaleString('en-US',{timeZone:'America/New_York',hour:'numeric',hour12:false}))%24; }catch(e){ return new Date().getHours(); } }
/* End-of-shift sweep at 7 AM / 7 PM, and at least once every 12 hours per screen */
function autoSweep(){ if(!sheet||onTV()||!me().uid||sheet.classList.contains('show')||busy()) return; if(!staleList().length) return;
  var last=0; try{ last=Number(localStorage.getItem(AUTO_KEY)||0); }catch(e){}
  var h=hospHour(), m=new Date().getMinutes(), shiftEdge=(h===7||h===19)&&m<30;
  if((shiftEdge&&Date.now()-last>45*60000)||Date.now()-last>12*3600000) openSheet(); }

/* ---------- 5. live presence ---------- */
var presId=null, presT=null, STALE_VIEW=150000;
function presWrite(id,on){ var u=me(); if(!u.uid||!DB||!id) return; var o={};
  try{ o['viewing.'+u.uid]=on?{name:u.name, at:Date.now()}:firebase.firestore.FieldValue.delete(); DB.collection('visits').doc(String(id)).update(o).catch(function(){}); }catch(e){} }
function presOpen(id){ if(presId&&presId!==id) presWrite(presId,false); presId=id; presWrite(id,true); clearInterval(presT);
  presT=setInterval(function(){ if(presId&&document.visibilityState==='visible') presWrite(presId,true); },60000); }
function presClose(){ if(presId) presWrite(presId,false); presId=null; clearInterval(presT); }
function viewers(p){ var v=p&&p.viewing, u=me(), out=[]; if(!v) return out; Object.keys(v).forEach(function(k){ var x=v[k]; if(k!==u.uid&&x&&Date.now()-ms(x.at)<STALE_VIEW) out.push(x.name||'Someone'); }); return out; }
window.fvPresenceChip=function(p){ var vs=viewers(p); if(!vs.length) return '';
  return '<div class="fv-pres" title="'+esc(vs.join(', '))+' viewing">'+vs.slice(0,3).map(function(n){ return '<span class="av">'+esc(inits(n))+'</span>'; }).join('')+'<span>'+esc(first(vs[0]))+(vs.length>1?' +'+(vs.length-1):'')+' viewing</span></div>'; };
try{ if(typeof openDrawer==='function'){ var _od=openDrawer; openDrawer=function(pid){ var out=_od.apply(this,arguments); try{ var p=PATIENTS.find(function(x){ return x.id===pid; }); if(p&&!p._demo) presOpen(pid); }catch(e){} tick(); return out; }; } }catch(e){}
try{ if(typeof closeDrawer==='function'){ var _cd=closeDrawer; closeDrawer=function(){ var out=_cd.apply(this,arguments); presClose(); return out; }; } }catch(e){}
window.addEventListener('pagehide',presClose);

var bar=null, seen={}, warm=false, flashT=null, flashMsg='';
function sig(p){ return [p.status,p.room,p.doctor,p.prio,(p.waitingOn&&p.waitingOn.text)||''].join('|'); }
function describe(p,old){ var o=(old||'').split('|'), who=first(p.lastBy), n=p.name||'the patient';
  if(o[0]!==p.status) return who+' just moved '+n+' to '+p.status;
  if(o[1]!==p.room) return who+' just moved '+n+' to '+(p.room||'Lobby');
  if(o[2]!==p.doctor){ var d=''; try{ d=doc(p.doctor).name; }catch(e){} return who+' just assigned '+n+(d&&p.doctor!=='unassigned'?' to '+d:''); }
  if(o[3]!==String(p.prio)) return who+' just set '+n+' to P'+p.prio;
  return who+' just updated '+n; }
function tick(){
  try{
    var u=me(), dr=document.getElementById('drawer'), open=dr&&dr.classList.contains('open')&&typeof activePatient!=='undefined'&&activePatient;
    if(dr&&!bar){ bar=document.createElement('div'); bar.id='fvPresBar'; var head=dr.querySelector('.drawer-head'); (head||dr).appendChild(bar); }
    PATIENTS.forEach(function(p){ if(!isActive(p)) return; var s=sig(p), old=seen[p.id]; seen[p.id]=s;
      if(!warm||old===undefined||old===s) return;
      if(!p.lastByUid||p.lastByUid===u.uid||Date.now()-ms(p.lastAt)>20000) return;
      var msg=describe(p,old);
      var card=document.querySelector('.card[data-pid="'+p.id+'"]'); if(card){ card.classList.remove('fv-remote'); void card.offsetWidth; card.classList.add('fv-remote'); }
      if(open&&activePatient===p.id){ flashMsg=msg; clearTimeout(flashT); flashT=setTimeout(function(){ flashMsg=''; tick(); },8000); try{ notify(esc(msg),'',{icon:'info', color:'var(--accent)'}); }catch(e){} } });
    warm=true;
    if(bar){ var p=open?PATIENTS.find(function(x){ return x.id===activePatient; }):null, vs=p?viewers(p):[], html='';
      if(flashMsg) html='<span class="dot live"></span>'+esc(flashMsg);
      else if(vs.length) html=vs.slice(0,3).map(function(n){ return '<span class="av">'+esc(inits(n))+'</span>'; }).join('')+esc(vs.length===1?first(vs[0])+' is also viewing '+(p.name||''):first(vs[0])+' and '+(vs.length-1)+' more are viewing');
      if(bar._h!==html){ bar._h=html; bar.innerHTML=html; bar.classList.toggle('show',!!html); } }
    updatePill();
  }catch(e){}
}

function boot(){ buildStale(); setInterval(tick,1500); setInterval(autoSweep,60000); setTimeout(autoSweep,8000); tick(); }
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',boot); else boot();
window.__fvOps={staleList:staleList, openSheet:openSheet, ranked:ranked, viewers:viewers, tick:tick};
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,15423)}

/* script */

/* ═════════ patient-flags-oct7 ═════════
   Staff-only patient flags (Safety · Handling · Medical · Isolation · Owner). Stored on visits/{id}.flags
   [{id,k,t,scope:'always'|'visit',by,at,from}]. "Always" flags carry to the pet's next visit at check-in;
   "This visit" flags stay with the visit. Never written to pub/ or lobby/ (those projections list their fields). */
try{(function(){
var FK={safe:'Safety',hand:'Handling',med:'Medical',iso:'Isolation',own:'Owner'}, ORDER=['safe','hand','med','iso','own'];
var CAT={safe:['Bites','Muzzle','Dog aggressive','Scratches'],hand:['Fear Free','Hard stick','Sedate','E-collar'],
  med:['MDR1','No hydromorphone','Diabetic','Seizures'],iso:['Parvo','Ringworm','Kennel cough'],own:['Call first','Spanish','Approve estimate']};
var G={
 safe:'<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M7.13 1.9a1 1 0 0 1 1.74 0l6.02 10.6A1 1 0 0 1 14.02 14H1.98a1 1 0 0 1-.87-1.5zM8 5.2a.85.85 0 0 0-.85.9l.2 3.6a.65.65 0 0 0 1.3 0l.2-3.6A.85.85 0 0 0 8 5.2zm0 6.1a.85.85 0 1 0 0 1.7.85.85 0 0 0 0-1.7z"/></svg>',
 hand:'<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M7.4 1.3c.55 0 1 .45 1 1v4.3h.5V3c0-.55.45-1 1-1s1 .45 1 1v4.3h.4V4.4c0-.5.4-.9.9-.9s.9.4.9.9v5.1c0 3-2.2 5.2-5 5.2-1.9 0-3.1-.8-4.2-2.3L2 9.4c-.4-.5-.3-1.1.2-1.4.45-.3 1-.2 1.4.2l1.3 1.4V3c0-.55.45-1 1-1s1 .45 1 1v3.6h.5V2.3c0-.55.45-1 1-1z" transform="translate(-.6 0)"/></svg>',
 med:'<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M6.9 1.6h2.2v4.1l3.55-2.05 1.1 1.9L10.2 7.6l3.55 2.05-1.1 1.9L9.1 9.5v4.1H6.9V9.5l-3.55 2.05-1.1-1.9L5.8 7.6 2.25 5.55l1.1-1.9L6.9 5.7z"/></svg>',
 iso:'<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M8 1.2l5.4 2v4.3c0 3.3-2.3 5.8-5.4 6.9C4.9 13.3 2.6 10.8 2.6 7.5V3.2z"/></svg>',
 own:'<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4.2 1.6c.5-.1 1 .2 1.2.7l.9 2.3c.2.45 0 1-.4 1.25l-1 .65a8.6 8.6 0 0 0 4.6 4.6l.65-1c.25-.4.8-.6 1.25-.4l2.3.9c.5.2.8.7.7 1.2l-.3 1.6c-.1.6-.7 1-1.3 1C6.6 14.3 1.7 9.4 1.6 3.2c0-.6.4-1.2 1-1.3z"/></svg>'};
var MINUS='<svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="11" fill="var(--fg-red)"/><rect x="5.5" y="10" width="11" height="2" rx="1" fill="#fff"/></svg>';
var PLUS='<svg viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="11" fill="var(--fg-green)"/><rect x="5.5" y="10" width="11" height="2" rx="1" fill="#fff"/><rect x="10" y="5.5" width="2" height="11" rx="1" fill="#fff"/></svg>';
var MAG='<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="7" cy="7" r="4.6"/><path d="m10.4 10.4 3.4 3.4"/></svg>';
var CK='<svg class="fg-ck" viewBox="0 0 16 16" fill="none" stroke="var(--fg-blue)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>';
var APP='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4h7.2a5.2 5.2 0 0 1 0 10.4H9.6V20H6zm3.6 3.3v3.8h3.4a1.9 1.9 0 0 0 0-3.8z"/></svg>';
function E(s){ return (typeof bcEsc==='function')?bcEsc(s):String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function C(s){ return (typeof fxClean==='function')?fxClean(s):s; }
function uid(){ return 'f'+Date.now().toString(36)+Math.random().toString(36).slice(2,7); }
function iso(d){ try{ return d?new Date(d).toISOString():null; }catch(e){ return null; } }
function who(){ try{ return (typeof CURRENT_USER==='string'&&CURRENT_USER)?CURRENT_USER:'Staff'; }catch(e){ return 'Staff'; } }
function L(p){ return (p&&Array.isArray(p.flags))?p.flags:[]; }
function S(p){ return L(p).slice().sort(function(a,b){ return ORDER.indexOf(a.k)-ORDER.indexOf(b.k); }); }
function reduce(){ try{ return matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){ return false; } }

/* Firestore ↔ app */
window.fgToDb=function(a){ return Array.isArray(a)?a.filter(function(f){ return f&&f.t; }).slice(0,30).map(function(f){
  return {id:String(f.id||uid()),k:FK[f.k]?f.k:'own',t:String(f.t).slice(0,40),scope:f.scope==='visit'?'visit':'always',by:f.by||null,at:iso(f.at),from:f.from||null}; }):[]; };
window.fgToApp=function(a){ return Array.isArray(a)?a.filter(function(f){ return f&&f.t; }).map(function(f){
  return {id:String(f.id||uid()),k:FK[f.k]?f.k:'own',t:C(String(f.t)),scope:f.scope==='visit'?'visit':'always',by:f.by?C(String(f.by)):null,at:f.at?new Date(f.at):null,from:f.from||null}; }):[]; };

/* atoms */
function tile(k,cls){ return '<i class="fg-t fg-k-'+k+(cls?' '+cls:'')+'">'+G[k]+'</i>'; }
function cap(t,cls){ return '<i class="fg-cap'+(cls?' '+cls:'')+'">'+G.safe+'<i>'+E(t)+'</i></i>'; }
var SEEN={}, PULSE=null;
function recent(d){ return d&&(Date.now()-new Date(d).getTime())<120000; }
function isNew(p,f){ var key=p.id+'|'+f.id; if(SEEN[key]) return false; SEEN[key]=1; return recent(f.at)||recent(p.arrival)||(f.from&&recent(p.arrival)); }

/* board card */
window.fgCard=function(p){ var a=S(p); if(!a.length) return ''; var s=a.filter(function(f){ return f.k==='safe'; }), o=a.filter(function(f){ return f.k!=='safe'; });
  return '<div class="fg-fl" aria-label="Flags: '+E(a.map(function(f){ return f.t; }).join(', '))+'">'
   +s.map(function(f){ var n=isNew(p,f); return cap(f.t,n?'fg-new fg-pulse':''); }).join('')
   +(o.length?'<span class="fg-stk">'+o.map(function(f,i){ return '<span class="fg-si'+(isNew(p,f)?' fg-new':'')+'" style="--i:'+i+'" title="'+E(f.t)+'">'+tile(f.k)+'<em>'+E(f.t)+'</em></span>'; }).join('')+'</span>':'')+'</div>'; };
/* patients table (inline after the name) and rooms */
function compact(p,small){ var a=S(p); if(!a.length) return ''; var s=a.filter(function(f){ return f.k==='safe'; }), o=a.filter(function(f){ return f.k!=='safe'; });
  return s.map(function(f){ return cap(f.t,small?'s':''); }).join('')+o.map(function(f){ return '<i class="fg-w" title="'+E(FK[f.k]+': '+f.t)+'">'+tile(f.k,small?'s':'')+'</i>'; }).join(''); }
window.fgInline=function(p){ var h=compact(p,true); return h?'<span class="fg-inl">'+h+'</span>':''; };
window.fgRoom=function(p){ var h=compact(p,false); return h?'<div class="fg-room">'+h+'</div>':''; };

/* mutations */
function save(p){ try{ renderAll(); }catch(e){} }
function add(p,k,t,scope){ t=C(String(t||'')).trim().slice(0,40); if(!t) return;
  if(L(p).some(function(f){ return f.t.toLowerCase()===t.toLowerCase(); })) return;
  p.flags=L(p).concat([{id:uid(),k:FK[k]?k:'own',t:t,scope:scope==='visit'?'visit':'always',by:who(),at:new Date(),from:null}]);
  try{ p.timeline.push({label:'Flag added',at:new Date(),meta:t}); }catch(e){}
  save(p); }
function remove(p,id){ var f=L(p).find(function(x){ return x.id===id; }); if(!f) return;
  p.flags=L(p).filter(function(x){ return x.id!==id; });
  try{ p.timeline.push({label:'Flag removed',at:new Date(),meta:f.t}); }catch(e){}
  save(p); }
window.fgAdd=add; window.fgRemove=remove;

/* drawer section */
var ST={pid:null,edit:false,sheet:false,scope:'always',touched:false,q:''};
function when(d){ if(!d) return ''; var x=new Date(d), t=new Date(); try{
  if(x.toDateString()===t.toDateString()) return x.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
  return x.toLocaleDateString([], {month:'short',day:'numeric'}); }catch(e){ return ''; } }
function sectionHTML(p){ var a=S(p), pulse=PULSE===p.id; PULSE=null;
  var h='<div class="fg-sec'+(ST.edit?' edit':'')+'" id="fgSec"><div class="fg-hd"><p class="sect-title">Flags</p>'
   +(a.length?'<button type="button" class="fg-link" data-fg="edit">'+(ST.edit?'Done':'Edit')+'</button>':'')+'</div><div class="fg-group">';
  h+=a.map(function(f){ var meta=[f.scope==='visit'?'This visit':'Always', f.by?E(f.by):'', when(f.at)].filter(Boolean).join(' · ');
    return '<div class="fg-row" data-id="'+E(f.id)+'"><button type="button" class="fg-min" data-fg="arm" aria-label="Remove '+E(f.t)+'">'+MINUS+'</button>'
     +tile(f.k,'l'+(pulse&&f.k==='safe'?' fg-pulse':''))+'<div class="fg-tx"><b'+(f.k==='safe'?' style="color:var(--fg-red)"':'')+'>'+E(f.t)+'</b><small>'+E(FK[f.k])+' · '+meta+'</small></div>'
     +'<button type="button" class="fg-del" data-fg="del">Remove</button></div>'; }).join('');
  h+='<button type="button" class="fg-add" data-fg="add" aria-expanded="'+ST.sheet+'">'+PLUS+'<span>Add flag</span></button></div>';
  if(ST.sheet) h+=sheetHTML(p);
  return h+'</div>'; }
function sheetHTML(p){ var have={}; L(p).forEach(function(f){ have[f.t.toLowerCase()]=1; }); var q=ST.q.trim().toLowerCase(), any=false;
  var opts=ORDER.map(function(k){ var items=CAT[k].filter(function(t){ return !q||t.toLowerCase().indexOf(q)>-1; }); if(!items.length) return ''; any=true;
    return '<div class="fg-sh">'+FK[k]+'</div>'+items.map(function(t){ return '<button type="button" class="fg-opt'+(have[t.toLowerCase()]?' on':'')+'" data-fg="opt" data-k="'+k+'" data-t="'+E(t)+'">'+tile(k)+'<span class="fg-lb">'+E(t)+'</span>'+CK+'</button>'; }).join(''); }).join('');
  var custom=q&&!CAT.safe.concat(CAT.hand,CAT.med,CAT.iso,CAT.own).some(function(t){ return t.toLowerCase()===q; });
  return '<div class="fg-sheet" role="dialog" aria-label="Add flag"><label class="fg-search">'+MAG+'<input id="fgQ" placeholder="Search or new flag" value="'+E(ST.q)+'" autocomplete="off" aria-label="Search or new flag"></label>'
   +'<div class="fg-seg" role="group" aria-label="Keep the flag"><button type="button" data-fg="scope" data-s="always" class="'+(ST.scope==='always'?'on':'')+'">Always</button><button type="button" data-fg="scope" data-s="visit" class="'+(ST.scope==='visit'?'on':'')+'">This visit</button></div>'
   +'<div class="fg-opts">'+opts+(custom?'<div class="fg-new-as">Add “'+E(ST.q.trim())+'” as'+ORDER.map(function(k){ return '<button type="button" data-fg="new" data-k="'+k+'">'+tile(k,'s')+FK[k]+'</button>'; }).join('')+'</div>':'')
   +(!any&&!custom?'<div class="fg-new-as">No matches</div>':'')+'</div>'
   +'<div class="fg-sheet-ft"><button type="button" class="fg-pill g" data-fg="close">Done</button></div></div>'; }
function mountFor(p){ var m=document.getElementById('flagsMount'); if(!m||!p) return; if(ST.pid!==p.id){ ST={pid:p.id,edit:false,sheet:false,scope:'always',touched:false,q:''}; }
  var hadFocus=document.activeElement&&document.activeElement.id==='fgQ', pos=hadFocus?document.activeElement.selectionStart:null, sc=m.querySelector('.fg-opts'), top=sc?sc.scrollTop:0;
  m.innerHTML=sectionHTML(p);
  var ns=m.querySelector('.fg-opts'); if(ns) ns.scrollTop=top;
  var qi=m.querySelector('#fgQ'); if(qi){ qi.oninput=function(){ ST.q=qi.value; mountFor(p); };
    qi.onkeydown=function(e){ if(e.key==='Escape'){ ST.sheet=false; ST.q=''; mountFor(p); m.querySelector('[data-fg="add"]').focus(); }
      if(e.key==='Enter'&&ST.q.trim()){ var first=m.querySelector('.fg-opt:not(.on)'); if(first) first.click(); else { var nb=m.querySelector('[data-fg="new"][data-k="own"]'); if(nb) nb.click(); } } };
    if(hadFocus){ qi.focus(); try{ qi.setSelectionRange(pos,pos); }catch(e){} } } }
window.fgMount=function(p){ try{ mountFor(p); }catch(e){} };
document.addEventListener('click',function(e){ var b=e.target.closest&&e.target.closest('#flagsMount [data-fg]'); if(!b) return;
  var p=PATIENTS.find(function(x){ return x.id===ST.pid; }); if(!p) return; var act=b.dataset.fg, row=b.closest('.fg-row');
  if(act==='edit'){ ST.edit=!ST.edit; if(!ST.edit) document.querySelectorAll('#flagsMount .fg-row.arm').forEach(function(r){ r.classList.remove('arm'); }); var sec=document.getElementById('fgSec'); sec.classList.toggle('edit',ST.edit); b.textContent=ST.edit?'Done':'Edit'; return; }
  if(act==='arm'){ var was=row.classList.contains('arm'); document.querySelectorAll('#flagsMount .fg-row.arm').forEach(function(r){ r.classList.remove('arm'); }); if(!was) row.classList.add('arm'); return; }
  if(act==='del'){ var id=row.dataset.id; row.style.maxHeight=row.offsetHeight+'px'; void row.offsetWidth; row.classList.add('gone');
    setTimeout(function(){ remove(p,id); if(!L(p).length) ST.edit=false; mountFor(p); }, reduce()?160:340); return; }
  if(act==='add'){ ST.sheet=!ST.sheet; ST.q=''; ST.touched=false; ST.scope='always'; mountFor(p); if(ST.sheet){ var qi=document.getElementById('fgQ'); if(qi) qi.focus(); } return; }
  if(act==='close'){ ST.sheet=false; ST.q=''; mountFor(p); return; }
  if(act==='scope'){ ST.scope=b.dataset.s; ST.touched=true; b.parentNode.querySelectorAll('button').forEach(function(x){ x.classList.toggle('on',x===b); }); return; }
  if(act==='opt'){ var t=b.dataset.t, k=b.dataset.k, ex=L(p).find(function(f){ return f.t.toLowerCase()===t.toLowerCase(); });
    if(ex){ remove(p,ex.id); b.classList.remove('on'); }
    else { add(p,k,t,ST.touched?ST.scope:(k==='iso'?'visit':ST.scope)); b.classList.add('on'); }
    setTimeout(function(){ mountFor(p); }, 380); return; }
  if(act==='new'){ add(p,b.dataset.k,ST.q,ST.touched?ST.scope:(b.dataset.k==='iso'?'visit':ST.scope)); ST.q=''; mountFor(p); var qi2=document.getElementById('fgQ'); if(qi2) qi2.focus(); return; }
});

/* check-in: "Always" flags from the pet's last visit come forward */
function key(v){ return String(v==null?'':v).toLowerCase().replace(/\s+/g,' ').trim(); }
function digits(v){ return String(v==null?'':v).replace(/\D/g,'').slice(-10); }
function priorFlags(p,pool){ var nm=key((p.name||'')+' '+(p.last||'')); if(!nm) return null; var ow=key(p.owner), ph=digits(p.ownerPhone);
  var prev=(pool||PATIENTS).filter(function(x){ return x!==p&&x.id!==p.id&&L(x).length&&key((x.name||'')+' '+(x.last||''))===nm&&((ow&&key(x.owner)===ow)||(ph.length>=7&&digits(x.ownerPhone)===ph)); })
    .sort(function(a,b){ return new Date(b.arrival||0)-new Date(a.arrival||0); });
  for(var i=0;i<prev.length;i++){ var al=L(prev[i]).filter(function(f){ return f.scope!=='visit'; }); if(al.length) return {from:prev[i],flags:al}; }
  return null; }
function carry(p){ if(L(p).length) return; var pr=priorFlags(p); if(!pr){ older(p); return; } carryFrom(p,pr); }
/* not in the last 30 days Flow keeps loaded: look up this pet's older visits by name (one small read) */
function older(p){ if(typeof fvVisitsByName!=='function'||typeof Backend==='undefined'||Backend._visitsMode!=='recent') return;
  fvVisitsByName((p.name||'')+' '+(p.last||'')).then(function(list){ var cur=PATIENTS.find(function(x){ return x.id===p.id; })||p; if(L(cur).length) return;
    var pr=priorFlags(cur,list); if(pr) carryFrom(cur,pr); }).catch(function(e){ console.warn('[flags] older visits',e); }); }
function carryFrom(p,pr){
  p.flags=pr.flags.map(function(f){ return {id:uid(),k:f.k,t:f.t,scope:'always',by:f.by||null,at:f.at||null,from:String(pr.from.id)}; });
  try{ p.timeline.push({label:'Flags from last visit',at:new Date(),meta:p.flags.map(function(f){ return f.t; }).join(', ')}); }catch(e){}
  save(p); notifyCheckin(p); }
window.fgCarry=carry;
if(typeof commitPatient==='function'){ var _commit=commitPatient;
  window.commitPatient=function(){ var before={}; PATIENTS.forEach(function(x){ before[x.id]=1; }); var r=_commit.apply(this,arguments);
    try{ PATIENTS.filter(function(x){ return !before[x.id]; }).forEach(carry); }catch(e){} return r; }; }

function notifyCheckin(p){ var old=document.querySelector('.fg-ntf'); if(old) old.remove();
  var a=S(p), s=a.filter(function(f){ return f.k==='safe'; }), n=a.length, nm=((p.name||'')+' '+(p.last||'')).trim();
  var lead=s.length?s[0].t:a[0].t, rest=n-1;
  var el=document.createElement('div'); el.className='fg-ntf'; el.setAttribute('role','status');
  el.innerHTML='<span class="fg-app">'+APP+'</span><div class="fg-bd"><div class="fg-nh"><span>FLOW · CHECK-IN</span><span>now</span></div><b>'+E(nm)+' is here</b>'
   +'<p>'+E(lead)+(rest?' and '+rest+' more flag'+(rest>1?'s':''):'')+' from the last visit.</p><div class="fg-rw">'+compact(p,false)+'</div>'
   +'<div class="fg-acts"><button type="button" class="fg-pill p" data-n="keep">Keep Flags</button><button type="button" class="fg-pill g" data-n="review">Review</button></div></div>';
  var wrap=document.getElementById('notes'); (wrap||document.body).appendChild(el); requestAnimationFrame(function(){ requestAnimationFrame(function(){ el.classList.add('show'); }); });
  var gone=false, timer=setTimeout(function(){ close(); }, 20000);
  function close(){ if(gone) return; gone=true; clearTimeout(timer); el.classList.add('out'); setTimeout(function(){ el.remove(); }, 450); }
  el.querySelector('[data-n="review"]').onclick=function(){ close(); try{ ST={pid:p.id,edit:true,sheet:false,scope:'always',touched:false,q:''}; openDrawer(p.id); }catch(e){} };
  el.querySelector('[data-n="keep"]').onclick=function(){ var to=document.querySelector('.card[data-pid="'+(window.CSS&&CSS.escape?CSS.escape(p.id):p.id)+'"] .fg-fl'), from=el.querySelectorAll('.fg-rw>*');
    var r=to&&to.getBoundingClientRect(), vis=r&&r.width&&r.top<innerHeight&&r.bottom>0;
    if(!vis||reduce()||!Element.prototype.animate){ close(); return; }
    var targets=to.querySelectorAll('.fg-cap,.fg-si'), done=0;
    [].forEach.call(from,function(src,i){ var a=src.getBoundingClientRect(), t=targets[i]||to, b=t.getBoundingClientRect(), c=src.cloneNode(true);
      c.classList.add('fg-fly'); c.style.left=a.left+'px'; c.style.top=a.top+'px'; document.body.appendChild(c); src.style.opacity=0;
      var dx=b.left-a.left, dy=b.top-a.top;
      var an=c.animate([{transform:'translate(0,0) scale(1)'},{transform:'translate('+dx*.5+'px,'+(dy*.5-30)+'px) scale(1.12)',offset:.5},{transform:'translate('+dx+'px,'+dy+'px) scale(1)'}],{duration:640,delay:i*45,easing:'cubic-bezier(.32,.72,0,1)',fill:'forwards'});
      an.onfinish=function(){ c.remove(); if(++done===from.length){ var card=to.closest('.card'); if(card){ card.classList.remove('just-added'); void card.offsetWidth; card.classList.add('just-added'); setTimeout(function(){ card.classList.remove('just-added'); },750); } } }; });
    setTimeout(close,140); };
}
window.fgNotifyCheckin=notifyCheckin;

/* drawer hooks: section on every fill, Safety pulses once when the patient is opened */
if(typeof fillDrawer==='function'){ var _fill=fillDrawer; window.fillDrawer=function(p){ var r=_fill.apply(this,arguments); try{ mountFor(p); }catch(e){} return r; }; }
if(typeof openDrawer==='function'){ var _open=openDrawer; window.openDrawer=function(pid){ PULSE=pid; return _open.apply(this,arguments); }; }
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,15563)}

/* script */

/* ═════════ FLOW — Diagnostics → treatment sheet · Admit · Rounds pre-fill · lb→kg as you type (Oct 2026) ═════════
   · A patient moved to Diagnostics gets an outpatient treatment sheet; from an exam room (Room 1–7, Comfort Room) they also move to Treatment.
   · Once a visit has an outpatient sheet, its board card shows Admit: the sheet becomes inpatient and the patient joins Rounds, filled in
     from the visit (reason, triage, intake, flags, ultrasound, and the treatments already on the sheet).
   · Weight typed in pounds shows its kg as you type, and is stored in kg. */
try{(function(){
  function esc(v){ return String(v==null?'':v).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function cur(p){ return (p&&PATIENTS.find(function(x){ return x.id===p.id; }))||p; }
  function active(p){ try{ return isActive(p); }catch(e){ return p&&!p.completed; } }
  function inRoom(p){ var r=String(p&&p.room||''); return r!=='Lobby'&&r!=='Treatment'&&/room/i.test(r); }

  /* the module (Flow → Treatment Sheets) reports what each sheet is now */
  window.fvSheetSeen=function(p,res,board){ var q=cur(p); if(!q) return;
    var b=(res==='closed'||res==='undone')?null:(res==='promoted'||res==='reopened')?'IP':(res==='demoted')?'OP':(board||null);
    if(!b&&!q.tsSheet) return; if(q.tsSheet&&q.tsSheet.board===b) return;
    q.tsSheet=b?{board:b,at:new Date().toISOString()}:null; try{ scheduleRender(function(){ if(activePatient===q.id) fillDrawer(q); }); }catch(e){} };
  function hasOP(p){ return !!(p&&p.tsSheet&&p.tsSheet.board==='OP'&&active(p)&&p.status!=='Hospitalized'); }

  /* Diagnostics: make the outpatient sheet; from a room, go to Treatment (the Treatment move makes the sheet itself) */
  if(typeof moveStatus==='function'){ var _ms=moveStatus;
    window.moveStatus=moveStatus=function(p,newStatus){ var was=p&&p.status, r=_ms.apply(this,arguments);
      try{ if(p&&newStatus==='Diagnostics'&&was!=='Diagnostics'&&p.status==='Diagnostics'&&active(p)){
        if(p.room!=='Treatment'&&typeof moveRoom==='function') moveRoom(p,'Treatment');   /* a sheet means Treatment (n91: from the Lobby too); the move makes the sheet */
        else if(!p._demo&&window.fvAdmitSheet&&fvAdmitSheet.ensure) fvAdmitSheet.ensure(p,'OP'); } }catch(e){ console.warn('[flow diagnostics]',e); }
      return r; }; }

  /* drawer: the Admit card says what it will do; a visit from before this change is checked once */
  var looked={};
  if(typeof fillDrawer==='function'){ var _fd=fillDrawer;
    window.fillDrawer=fillDrawer=function(p){ var r=_fd.apply(this,arguments);
      try{ var n=document.getElementById('dAdmitNote'); if(n) n.hidden=!hasOP(p);
        if(p&&!p._demo&&!p.tsSheet&&!looked[p.id]&&active(p)&&typeof DB!=='undefined'&&DB&&window.fvAdmitSheet&&fvAdmitSheet.id){ looked[p.id]=1;
          DB.collection('sheets').doc(fvAdmitSheet.id(p)).get().then(function(s){ var d=s.exists&&s.data(); if(d&&d.status==='active') fvSheetSeen(p,'exists',d.board||'IP'); }).catch(function(){}); } }catch(e){}
      return r; }; }

  /* Rounds pre-fill (called by rdEnroll) */
  function triAt(p,t){ var base=p.arrival?new Date(p.arrival):new Date(), m=String(t&&t.at||'').match(/(\d{1,2}):(\d{2})\s*([AP]M)?/i); if(!m) return base;
    var h=+m[1]%12; if(m[3]&&/p/i.test(m[3])) h+=12; var d=new Date(base); d.setHours(h,+m[2],0,0); if(p.arrival&&d<new Date(p.arrival)-60000) d.setDate(d.getDate()+1); if(d>new Date()) d=new Date(); return d; }
  function num(v){ var m=String(v==null?'':v).match(/-?\d+(\.\d+)?/); return m?parseFloat(m[0]):null; }
  window.fvRoundsPrefill=function(p,at){ var r=p.rounds; if(!r) return; var t=p.triage||{}, v=t.vitals||{}, a=t.assess||{}, k=p.intake||{}, cap=(typeof rdCap==='function')?rdCap:function(x){ return x; };
    /* working assessment: reason for visit (+ how long) */
    if(!r.assessment){ var why=[p.reason||k.complaint||'', k.duration?('× '+k.duration):''].filter(Boolean).join(' '); if(why) r.assessment=cap(why); }
    /* problems: intake complaint + triage chief complaints */
    var have={}; (r.problems||[]).forEach(function(x){ have[String(x.label).toLowerCase()]=1; });
    [].concat(String(k.complaint||'').split(/\s*,\s*/),t.chief||[]).map(function(x){ return String(x||'').trim(); }).filter(Boolean).forEach(function(x){ var l=cap(x); if(have[l.toLowerCase()]) return; have[l.toLowerCase()]=1; r.problems.push({id:rdId(),label:l,active:true,resolvedAt:null}); });
    /* triage: one event + trend points at the triage time */
    var ta=triAt(p,t), parts=[];
    [['temp','T'],['hr','HR'],['rr','RR'],['weight','']].forEach(function(x){ if(v[x[0]]) parts.push((x[1]?x[1]+' ':'')+v[x[0]]); });
    [['mentation','Mentation'],['mm','MM'],['crt','CRT']].forEach(function(x){ if(a[x[0]]) parts.push(x[1]+' '+a[x[0]]); });
    if(parts.length) r.events.push({id:rdId(),at:rdIso(ta),text:'Triage — '+parts.join(' · ')+(t.by?' ('+t.by+')':''),by:t.by||null,kind:'clinical'});
    r.series=r.series||{}; ['temp','hr','rr'].forEach(function(key){ var n=num(v[key]); if(n==null) return; (r.series[key]=r.series[key]||[]).push({at:rdIso(ta),v:n,v2:null}); });
    /* intake: owner history, meds, allergies, what was abnormal */
    var bits=[]; if(k.history) bits.push(String(k.history).trim());
    try{ (TRIAGE_Q||[]).forEach(function(q){ var ans=k.q&&k.q[q.key]; if(ans&&ans!==q.normal){ var base=q.label.replace(/\?$/,''), lab=ans==='no'?'Not '+base.toLowerCase():((typeof TRIAGE_SHORT!=='undefined'&&TRIAGE_SHORT[q.key])||base); bits.push(lab+(k.qnotes&&k.qnotes[q.key]?' ('+k.qnotes[q.key]+')':'')); } }); }catch(e){}
    if(k.medications) bits.push('Meds: '+k.medications); if(k.allergies) bits.push('Allergies: '+k.allergies); if(k.conditions) bits.push('History: '+k.conditions);
    if(bits.length) r.events.push({id:rdId(),at:rdIso(p.arrival?new Date(p.arrival):at),text:'Intake — '+bits.join(' · '),by:null,kind:'clinical'});
    /* safety / handling flags from Flow */
    var fl={}; (r.flags||[]).forEach(function(f){ fl[f.label]=1; });
    (Array.isArray(p.flags)?p.flags:[]).forEach(function(f){ if(f&&(f.k==='safe'||f.k==='hand')&&f.t&&!fl[f.t]){ fl[f.t]=1; r.flags.push({id:rdId(),label:f.t,kind:'safety'}); } });
    r.events.sort(function(x,y){ return new Date(x.at)-new Date(y.at); });
    /* treatments already on the treatment sheet arrive once the sheet is inpatient */
    if(!r.treatments.length) setTimeout(function(){ fvRoundsTreatments(p); },1800); };
  /* n250: triage saved after the patient is on Rounds: write or replace the triage line and its trend points */
  function triParts(t){ var v=t.vitals||{}, a=t.assess||{}, parts=[];
    [['temp','T'],['hr','HR'],['rr','RR'],['weight','']].forEach(function(x){ if(v[x[0]]) parts.push((x[1]?x[1]+' ':'')+v[x[0]]); });
    [['mentation','Mentation'],['mm','MM'],['crt','CRT']].forEach(function(x){ if(a[x[0]]) parts.push(x[1]+' '+a[x[0]]); });
    return parts; }
  window.fvRoundsTriage=function(p0){ var p=cur(p0)||p0, r=p&&p.rounds; if(!r||r.outcome) return false;
    var t=p.triage||{}, v=t.vitals||{}, parts=triParts(t); if(!parts.length) return false;
    var text='Triage — '+parts.join(' · ')+(t.by?' ('+t.by+')':''), at=rdIso(triAt(p,t));
    r.events=r.events||[]; r.series=r.series||{};
    var old=null; r.events.forEach(function(e){ if(!old&&e&&e.kind==='clinical'&&/^Triage — /.test(e.text||'')) old=e; });
    var oldAt=old?old.at:null, sig=function(){ return JSON.stringify([old&&[old.text,old.at,old.by],['temp','hr','rr'].map(function(k){ return r.series[k]||[]; })]); }, before=sig();
    if(old){ old.text=text; old.at=at; old.by=t.by||null; }
    else { old={id:rdId(),at:at,text:text,by:t.by||null,kind:'clinical'}; r.events.push(old); }
    ['temp','hr','rr'].forEach(function(k){ var L=(r.series[k]||[]).filter(function(pt){ return !oldAt||pt.at!==oldAt; }), n=num(v[k]);
      if(n!=null) L.push({at:at,v:n,v2:null});
      L.sort(function(x,y){ return new Date(x.at)-new Date(y.at); });
      if(L.length||r.series[k]) r.series[k]=L; });
    if(sig()===before) return false;
    r.events.sort(function(x,y){ return new Date(x.at)-new Date(y.at); });
    try{ rdTouch(p,'Triage vitals from Flow'); }catch(e){ try{ renderAll(); }catch(_){} }
    return true; };
  function rxLine(o){ var bits=[]; if(o.dose!=null&&o.dose!=='') bits.push(o.dose+(o.unit?' '+o.unit:'')); if(o.rate) bits.push(o.rate+(o.rate_u?' '+o.rate_u:' mL/hr')); if(o.route) bits.push(o.route); if(o.freq&&o.freq!=='CRI') bits.push(o.freq); return bits.join(' · '); }
  window.fvRoundsTreatments=function(p){ try{ if(typeof DB==='undefined'||!DB||!window.fvAdmitSheet) return;
    DB.collection('sheets').doc(fvAdmitSheet.id(p)).get().then(function(s){ var d=s.exists&&s.data(); if(!d) return; var q=cur(p); if(!q.rounds||q.rounds.outcome||q.rounds.treatments.length) return;
      var O=d.orders||{}, L=Object.keys(O).map(function(id){ return O[id]; }).filter(function(o){ return o&&!o.dc&&!o.draft&&(o.type==='med'||o.cont||o.type==='fluid'||o.kind)&&!/^d\d+$/.test(String(o.id||'')); });
      if(!L.length) return; L.forEach(function(o){ q.rounds.treatments.push({id:rdId(),name:o.name||'Treatment',detail:rxLine(o)}); });
      rdTouch(q,'Treatments from the treatment sheet · '+L.length); }).catch(function(e){ console.warn('[rounds treatments]',e); }); }catch(e){} };

  /* weight in pounds: its kg as you type */
  function kgHint(el){ var h=el.parentNode&&el.parentNode.querySelector('.fv-kg'); var r=(typeof parseWeightInput==='function')?parseWeightInput(el.value):null;
    var show=!!(r&&r.valid&&(r.lb||/lb|pound|#/i.test(el.value)));
    if(!show){ if(h) h.remove(); return; } if(!h){ h=document.createElement('div'); h.className='fv-kg'; h.setAttribute('aria-live','polite'); el.insertAdjacentElement('afterend',h); }
    h.textContent='= '+r.display; }
  document.addEventListener('input',function(e){ var el=e.target; if(el&&el.matches&&el.matches('#apWeight, #triEditBody [data-vk="weight"]')) kgHint(el); },true);
  document.addEventListener('blur',function(e){ var el=e.target; if(el&&el.matches&&el.matches('#apWeight, #triEditBody [data-vk="weight"]')) setTimeout(function(){ var h=el.parentNode&&el.parentNode.querySelector('.fv-kg'); if(h&&/kg\s*$/i.test(el.value)) h.remove(); },0); },true);
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,15731)}

/* script */

/* ═════════ FLOW — admits sent from an outpatient treatment sheet (Oct 2026) ═════════
   Treatment Sheets' Admit moves the sheet to the IP Board and leaves visits/{id}.admit_request. The first staff Flow screen that sees it
   claims it in a transaction (only one screen admits), admits the visit here — which adds the patient to Rounds, filled in — and clears it. */
try{(function(){
  var LOBBY=/[?&](display|tv|lobby)=?/.test(location.search), busy={};
  function me(){ var u=null; try{ u=AUTH&&AUTH.currentUser; }catch(e){} return u; }
  function clear(id){ try{ var o={}; o.admit_request=firebase.firestore.FieldValue.delete(); DB.collection('visits').doc(String(id)).update(o).catch(function(){}); }catch(e){} }
  window.fvAdmitRequests=function(){ var u=me(); if(LOBBY||!u||typeof DB==='undefined'||!DB||typeof PATIENTS==='undefined') return;
    try{ if(document.body.classList.contains('client-mode')||document.body.classList.contains('tv-mode')) return; }catch(e){}
    PATIENTS.forEach(function(p){ var q=p&&p.admitRequest; if(!q||p._demo||busy[p.id]) return;
      if(p.completed||(typeof isActive==='function'&&!isActive(p))){ busy[p.id]=1; clear(p.id); return; }   /* already admitted / discharged: nothing to do */
      busy[p.id]=1; var ref=DB.collection('visits').doc(String(p.id));
      DB.runTransaction(function(t){ return t.get(ref).then(function(snap){ var d=snap.exists&&snap.data(), r=d&&d.admit_request;
        if(!r||r.claimed) return false; t.update(ref,{'admit_request.claimed':u.uid,'admit_request.claimed_at':new Date().toISOString()}); return true; }); })
      .then(function(mine){ if(!mine) return; var cur=PATIENTS.find(function(x){ return x.id===p.id; })||p; if(cur.completed) { clear(p.id); return; }
        completePatient(cur,'Admitted');
        try{ var ev=(cur.timeline||[]).slice().reverse().find(function(e){ return /admit/i.test(e&&e.label||''); }); if(ev) ev.meta=(ev.meta?ev.meta+' · ':'')+'from Treatment Sheets'+(q.by?' · '+q.by:''); }catch(e){}
        setTimeout(function(){ clear(p.id); },1500); })
      .catch(function(e){ console.warn('[admit from sheet]',e); delete busy[p.id]; }); }); };
  setInterval(function(){ try{ fvAdmitRequests(); }catch(e){} },3000);
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,15829)}

/* script */
/* n114 Grid link: only for accounts Grid lets in (keep in step with grid/index.html ALLOWED) */try{(function(){var a=document.getElementById("navGrid");if(!a)return;var OK=["daniel.giordano@pravix.app"];function set(u){var e=u&&u.email?String(u.email).toLowerCase():"";a.style.display=OK.indexOf(e)>-1?"":"none";}try{if(typeof AUTH!=="undefined"&&AUTH&&AUTH.onAuthStateChanged){set(AUTH.currentUser);AUTH.onAuthStateChanged(set);}}catch(e){}})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,15848)}
/* script */
/* ═════════ n116 — Rounds follows the treatment sheet ═════════
   One listener per Rounds patient with a sheet. Current treatment = the sheet's active meds, fluids and CRIs (tagged oid);
   untagged entries (typed in Rounds) are never touched. Location is shared both ways through rounds.locSheet. */
try{(function(){
  if(typeof rdTouch!=='function'||typeof rdId!=='function'||typeof rdNormLoc!=='function') return;
  var LOBBY=/[?&](display|tv|lobby)=?/.test(location.search), subs={}, AT={};
  function ok(){ var u=null; try{ u=AUTH&&AUTH.currentUser; }catch(e){}
    return !!u&&!LOBBY&&typeof DB!=='undefined'&&DB&&window.fvAdmitSheet&&!document.body.classList.contains('client-mode')&&!document.body.classList.contains('tv-mode'); }
  /* n117 — Rounds treatments: the dose you'd say at rounds (total mg / pump rate) first, the per-kg alongside */
  function line0(o){ var b=[];   /* n116's wording: still matches the one-time copy made at admit */
    if(o.cont||o.type==='fluid'||o.kind){ if(o.rate_v!=null) b.push(o.rate_v+' '+(o.rate_u||'mL/hr')); if(o.additive) b.push('+ '+o.additive); if(o.conc_label) b.push(o.conc_label); b.push(o.route||'IV'); return b.join(' · '); }
    if(o.dose!=null&&o.dose!=='') b.push(o.dose+(o.unit?' '+o.unit:'')); if(o.route) b.push(o.route); if(o.freq) b.push(o.freq); return b.join(' · '); }
  var UMG={mcg:0.001,mg:1,g:1000}, FEED=/\b(feed|food|diet|meal|rer|npo|water|nutrition)\b/i;
  function num(n){ n=Number(n); return !isFinite(n)?'':n>=100?String(Math.round(n)):n>=10?String(Math.round(n*10)/10):String(Math.round(n*100)/100); }
  function ab(u){ return String(u||'').replace(/\/day$/,'/d'); }
  function fq(f){ f=String(f||''); return /^once$/i.test(f)?'once':f; }
  function perHr(v,u,kg){ var t=Number(v)||0; if(/\/kg/.test(u)) t*=kg; if(/\/min$/.test(u)) t*=60; else if(/\/day$/.test(u)) t/=24; return t; }
  function mlhr(o,kg){ var u=String(o.rate_u||''); if(/\/kg/.test(u)&&!kg) return null; if(/^mL\//.test(u)) return perHr(o.rate_v,u,kg);   /* same math as the sheet's pump rate */
    var c=Number(o.conc)||0; if(!c) return null; var b=u.split('/')[0], cu=o.conc_u||String(((o.rates&&o.rates[0])||{}).u||u).split('/')[0]||b, x=perHr(o.rate_v,u,kg);
    if(b!==cu){ if(!(UMG[b]&&UMG[cu])) return null; x*=UMG[b]/UMG[cu]; } return x/c; }
  function bsa(kg,sp){ return (/cat|feline/i.test(String(sp||''))?10:10.1)*Math.pow(kg,2/3)/100; }
  function fmt(o,kg,sp){ var g,main,k='',sub='';
    if(o.type==='obs'||o.type==='care'||o.type==='diag'){ g=FEED.test(o.name||'')?'feed':'care'; main=fq(o.freq); if(g==='feed') sub=String(o.notes||'').trim(); }
    else if(o.cont||o.type==='fluid'||o.kind){ var u=String(o.rate_u||'mL/hr'), m=mlhr(o,kg), rt=o.route||'IV'; g='fl';
      if(Number(o.rate_v)===0) main='Paused';
      else if(o.kind==='cri'){ main=m!=null?num(m)+' mL/hr '+rt:o.rate_v+' '+ab(u)+' '+rt; if(m!=null) k=o.rate_v+' '+ab(u);
        var cl=o.conc_label||(o.conc?num(o.conc)+' '+(o.conc_u||u.split('/')[0])+'/mL':''); sub='CRI'+(cl?' · '+cl:''); }
      else { main=(m!=null?num(m)+' mL/hr':o.rate_v+' '+ab(u))+' '+rt; if(/^mL\/kg/.test(u)) k=o.rate_v+' '+ab(u); else if(m!=null&&kg) k=Math.round(m*24/kg)+' mL/kg/d'; }
      if(o.additive) sub=(sub?sub+' · ':'')+'+ '+o.additive; }
    else { var un=String(o.unit||''), per=un.split('/')[1]||'', base=un.split('/')[0], tot=null, w=[];
      if(per&&kg) tot=per==='kg'?o.dose*kg:per==='lb'?o.dose*kg*2.20462:per==='m²'?o.dose*bsa(kg,sp):null;
      w.push(tot!=null?num(tot)+' '+base:(o.dose!=null&&o.dose!==''?o.dose+(un?' '+un:''):'')); if(o.route) w.push(o.route); if(o.freq) w.push(fq(o.freq));
      main=w.filter(Boolean).join(' '); if(tot!=null) k=o.dose+' '+un; g='med'; }
    return {g:g,main:main||'',kg:k,sub:sub,detail:[sub,main,k].filter(Boolean).join(' · ')}; }
  function line(o,kg,sp){ return fmt(o,kg,sp).detail; }
  function isTx(o){ return !!o&&!o.draft&&(o.type==='med'||o.cont||o.type==='fluid'||!!o.kind||o.type==='obs'||o.type==='care'||o.type==='diag')&&!/^d\d+$/.test(String(o.id||'')); }
  function live(o){ return isTx(o)&&!o.dc&&!o.stopped&&!(/^once$/i.test(String(o.freq||''))&&o.once_done); }
  function me(){ var u=null; try{ u=AUTH.currentUser; }catch(e){} var n=(typeof CURRENT_USER==='string'&&CURRENT_USER)||(u&&(u.displayName||u.email))||'Flow';
    return {name:n,uid:u?u.uid:null,initials:n.split(/\s+/).map(function(w){ return w[0]||''; }).join('').slice(0,2).toUpperCase()}; }
  function oat(o){ return new Date(o.ordered_at||o.started_at||0).getTime()||0; }
  function apply(id,ref,d){ var p=(typeof PATIENTS!=='undefined')&&PATIENTS.find(function(x){ return String(x.id)===id; }); if(!p||!p.rounds||p.rounds.outcome||!d) return;
    var r=p.rounds, T=r.treatments=r.treatments||[], O=d.orders||{}, all=Object.keys(O).map(function(k){ return O[k]; }).filter(isTx).sort(function(a,b){ return oat(a)-oat(b); }), want=all.filter(live), msgs=[];
    var pt=d.patient||{}, kg=Number(pt.weight)||Number(p.weightKg)||0, sp=pt.species||p.species||'';
    var tagged={}; T.forEach(function(t){ if(t.oid) tagged[t.oid]=t; });
    all.forEach(function(o){ if(tagged[o.id]) return; var nm=o.name||'Treatment', a0=line0(o), a1=line(o,kg,sp);
      var m=T.find(function(t){ return !t.oid&&t.name===nm&&(t.detail===a0||t.detail===a1); }); if(m){ m.oid=o.id; tagged[o.id]=m; } });   /* the one-time copy at admit */
    var keep={}, quiet=0; want.forEach(function(o){ keep[o.id]=1; var nm=o.name||'Treatment', f=fmt(o,kg,sp), t=tagged[o.id];
      if(!t){ T.push({id:rdId(),name:nm,detail:f.detail,oid:o.id,g:f.g,main:f.main,kg:f.kg,sub:f.sub}); msgs.push('+'+nm); }
      else if(t.name!==nm||t.detail!==f.detail||t.g!==f.g||t.main!==f.main||(t.kg||'')!==f.kg||(t.sub||'')!==f.sub){ var old=!t.g&&t.name===nm;
        t.name=nm; t.detail=f.detail; t.g=f.g; t.main=f.main; t.kg=f.kg; t.sub=f.sub; if(old) quiet++; else msgs.push('~'+nm); } });
    for(var i=T.length-1;i>=0;i--){ var t=T[i]; if(t.oid&&!keep[t.oid]){ msgs.push('−'+t.name); T.splice(i,1); } }
    if(quiet&&!msgs.length) msgs.push('fmt');   /* n116 entries rewritten in the new layout: saved, nothing to announce */
    /* location: whichever side changed since the last sync wins */
    var sl=rdNormLoc(d.patient&&d.patient.location)||null, rl=rdNormLoc(r.location)||null;
    if(sl!==(r.locSheet||null)){ if(sl&&sl!==rl){ r.location=sl; msgs.push('Location '+sl); } r.locSheet=sl; if(!sl) r.locSheet=null; if(!msgs.length) msgs.push('loc'); }
    else if(rl&&rl!==sl){ var w=me(), at=new Date().toISOString();
      ref.update({'patient.location':rl, updated_at:at, updated_by:w.initials, audit:firebase.firestore.FieldValue.arrayUnion({at:at,type:'care',desc:'Location → <b>'+rl+'</b> (from Rounds)',who:w.initials,uid:w.uid})})
        .catch(function(e){ console.warn('[rounds → sheet location]',e); });
      r.locSheet=rl; msgs.push('loc'); }
    if(!msgs.length) return;
    var said=msgs.filter(function(x){ return x!=='loc'&&x!=='fmt'; }), tx=said.filter(function(x){ return /^[+~−]/.test(x); });
    rdTouch(p, tx.length?('Treatment sheet · '+tx.join(' ')).slice(0,180):(said[0]||(msgs.indexOf('fmt')>=0?'Treatments from the treatment sheet':'Location from the treatment sheet')), true); }
  function watch(){ if(!ok()||typeof PATIENTS==='undefined') return; var need={};
    PATIENTS.forEach(function(p){ if(!p||p._demo||!p.rounds||p.rounds.outcome) return; if(!(p.tsSheet||p.status==='Admitted'||p.status==='Hospitalized')) return;
      var id=String(p.id); need[id]=1; if(subs[id]) return;
      var ref=DB.collection('sheets').doc(fvAdmitSheet.id(p));
      subs[id]=ref.onSnapshot(function(s){ try{ if(s.exists){ AT[id]=Date.now(); apply(id,ref,s.data()); } }catch(e){ console.warn('[rounds ← sheet]',e); } },function(e){ console.warn('[rounds ← sheet listen]',e); delete subs[id]; }); });
    Object.keys(subs).forEach(function(id){ if(!need[id]){ try{ subs[id](); }catch(e){} delete subs[id]; } }); }
  setInterval(watch,10000); setTimeout(watch,2500);
  window.fvRoundsSheetSync={watch:watch,apply:apply,line:line,fmt:fmt,at:AT,isLive:function(id){ return !!subs[String(id)]; }};
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,15860)}

/* script */

/* ═════════ ROUNDS n118 — two people on one patient's rounds, and undo for removals (Oct 2026) ═════════
   1. Saving rounds merges instead of replacing. Before, a patient's whole `rounds` was one field: when two people changed different
      parts at the same time (a doctor writing the plan, a tech ticking a task), the later save wrote back its own copy and the other
      change was lost. Now each rounds save is a short transaction: read what the database has, lay this screen's changes (what it
      changed since it last heard from the database) on top, write the result. Problems, events, diagnostics, treatments, tasks,
      contingencies, flags and the care team merge item by item (by id); lists without ids (the audit, trend values) merge by value;
      single values take the change, and if both people changed the very same value the later save wins, as before.
      Saves for one patient go one after another, so a screen never merges against its own earlier save. Offline (a transaction needs
      the server) it falls back to the plain save it always did. While a save is on its way, a copy arriving from another screen does
      not undo what is on this screen.
   2. Removing a problem, event, diagnostic, treatment, task, contingency or flag shows "… removed · Undo" for 8 seconds; Undo puts it
      back where it was (and says so in the audit). */
try{(function(){
if(typeof window.fvSaveVisit!=='function'||typeof rdHandleAct!=='function') return;
var RDM_TAKE={snapshots:1,lastReviewSnapshot:1,summary:1};   /* derived from the rest: the newer save's copy, not merged piece by piece */
function J(x){ return JSON.stringify(x===undefined?null:x); }
function eq(a,b){ return J(a)===J(b); }
function isObj(x){ return x&&typeof x==='object'&&!Array.isArray(x); }
function idList(a){ return Array.isArray(a)&&a.every(function(x){ return isObj(x)&&x.id!=null; }); }
/* three-way merge: b = what this screen last heard from the database, m = this screen now, t = the database now */
function merge(b,m,t,key){
  if(eq(m,b)) return t;            /* this screen didn't touch it */
  if(eq(t,b)||eq(m,t)) return m;   /* nobody else did */
  if(key&&RDM_TAKE[key]) return m;
  if(Array.isArray(m)||Array.isArray(t)) return mergeArr(b,m,t);
  if(isObj(m)&&isObj(t)){ var out={}, B=isObj(b)?b:{}, keys={};
    [B,m,t].forEach(function(o){ Object.keys(o).forEach(function(k){ keys[k]=1; }); });
    Object.keys(keys).forEach(function(k){ var v=merge(B[k],m[k],t[k],key?null:k); if(v!==undefined) out[k]=v; });
    return out; }
  return m;                        /* both changed the same value: the later save wins */
}
function mergeArr(b,m,t){ b=Array.isArray(b)?b:[]; m=Array.isArray(m)?m:[]; t=Array.isArray(t)?t:[];
  if(idList(b)&&idList(m)&&idList(t)){
    var B={}, M={}, T={}; b.forEach(function(x){ B[x.id]=x; }); m.forEach(function(x){ M[x.id]=x; }); t.forEach(function(x){ T[x.id]=x; });
    var out=[];
    t.forEach(function(x){ var id=x.id;
      if(B[id]&&!M[id]) return;                                      /* removed here */
      out.push(B[id]&&M[id]&&!eq(B[id],M[id])?merge(B[id],M[id],x):x); });
    m.forEach(function(x){ var id=x.id; if(T[id]) return;
      if(!B[id]) out.push(x);                                         /* added here */
      else if(!eq(B[id],x)) out.push(x); });                          /* changed here, removed there: keep the change */
    /* this screen reordered (Rounds drag / ↑): its order for the items both have */
    var bo=b.map(function(x){ return x.id; }).filter(function(id){ return M[id]; }), mo=m.map(function(x){ return x.id; }).filter(function(id){ return B[id]; });
    if(!eq(bo,mo)){ var pos={}; m.forEach(function(x,i){ pos[x.id]=i; });
      out=out.map(function(x,i){ return [x,i]; }).sort(function(p,q){ var a=pos[p[0].id], c=pos[q[0].id]; if(a==null&&c==null) return p[1]-q[1]; if(a==null) return 1; if(c==null) return -1; return a-c; }).map(function(p){ return p[0]; }); }
    return out; }
  /* no ids (audit lines, trend points, payers): theirs, plus what was added here, minus what was removed here */
  var bs={}, ms={}; b.forEach(function(x){ bs[J(x)]=(bs[J(x)]||0)+1; }); m.forEach(function(x){ ms[J(x)]=1; });
  var res=t.filter(function(x){ var k=J(x); return !(bs[k]&&!ms[k]); }), have={}; res.forEach(function(x){ have[J(x)]=1; });
  m.forEach(function(x){ var k=J(x); if(!bs[k]&&!have[k]){ res.push(x); have[k]=1; } });
  return res; }
window.rdmMerge=merge;   /* tests */

/* ---------- saving: rounds by transaction, one after another per patient ---------- */
var chain={}, pending={};
function who(){ var u=null; try{ u=AUTH&&AUTH.currentUser; }catch(e){} var n=''; try{ n=(typeof CURRENT_USER!=='undefined'&&CURRENT_USER)?String(CURRENT_USER):''; }catch(e){} return {uid:(u&&u.uid)||'',name:n||(u&&u.email)||''}; }
function saveRounds(id,base,mine){ var P=pending[id]=pending[id]||[]; var job={base:base,mine:mine}; P.push(job);
  var ref=DB.collection('visits').doc(String(id)), w=who(), stamp={last_by:w.name||null,last_by_uid:w.uid||null,last_at:new Date().toISOString()};
  chain[id]=(chain[id]||Promise.resolve()).then(function(){
    return DB.runTransaction(function(t){ return t.get(ref).then(function(s){ var cur=s&&s.exists?((s.data()||{}).rounds||null):null;
      var merged=cur?merge(job.base,job.mine,cur):job.mine; job.merged=merged; t.update(ref,Object.assign({rounds:merged},stamp)); }); })
    .catch(function(err){ console.warn('[rounds] merge save failed — saving this screen’s copy',(err&&err.message)||err);
      return ref.update(Object.assign({rounds:job.mine},stamp)).catch(function(e){ console.warn('[rounds] save',e); }); }); })
  .then(function(){ var i=P.indexOf(job); if(i>-1) P.splice(i,1); }); }
var saveBase=window.fvSaveVisit;
window.fvSaveVisit=function(batch,p,prev){
  var row=mapToDb(p), old=null; try{ old=prev[row.id]?JSON.parse(prev[row.id]):null; }catch(e){ old=null; }
  if(old&&old.rounds&&row.rounds&&!eq(old.rounds,row.rounds)){
    saveRounds(row.id,JSON.parse(J(old.rounds)),JSON.parse(J(row.rounds)));
    var p2=Object.assign({},prev); p2[row.id]=J(Object.assign({},old,{rounds:row.rounds}));   /* everything else as before, without rounds */
    return saveBase(batch,p,p2); }
  return saveBase(batch,p,prev); };
/* a copy from another screen arriving while this screen's rounds save is on its way: keep this screen's changes on top */
var resusBase=Backend._mergeResus;
Backend._mergeResus=function(){ var r=resusBase.apply(this,arguments);
  try{ Object.keys(pending).forEach(function(id){ var P=pending[id]; if(!P||!P.length) return; var p=PATIENTS.find(function(x){ return String(x.id)===String(id); }); if(!p||!p.rounds) return;
    var cur=JSON.parse(J(rdToDb(p.rounds))); P.forEach(function(job){ cur=merge(job.base,job.mine,cur); }); p.rounds=rdNorm(cur); }); }catch(e){ console.warn('[rounds] keep',e); }
  return r; };

/* ---------- undo for removals ---------- */
var DEL={'prob-del':['problems','Problem'],'ev-del':['events','Event'],'diag-del':['diagnostics','Diagnostic'],'tx-del':['treatments','Treatment'],
  'task-del':['tasks','Task'],'cont-del':['contingencies','Contingency'],'flag-del':['flags','Flag']};
var actBase=rdHandleAct, undoT=null;
function nameOf(x){ return (x&&(x.label||x.name||x.text||(x.trigger?'if '+x.trigger:'')))||''; }
function toastEl(){ var t=document.getElementById('rdUndo'); if(!t){ t=document.createElement('div'); t.id='rdUndo'; t.className='rd-undo'; t.setAttribute('role','status'); t.setAttribute('aria-live','polite'); document.body.appendChild(t); } return t; }
function hide(){ var t=document.getElementById('rdUndo'); if(t) t.classList.remove('open'); clearTimeout(undoT); }
var last=null, undoLeft=0, undoAt=0, MAC=/Mac|iP(hone|ad|od)/.test(navigator.platform||navigator.userAgent||'');
/* n304: a removal goes into the suite's one undo history (PVX-N202), so ⌘Z / Ctrl+Z brings it back even after the bar has gone */
function put(L){ hide(); if(last===L) last=null; var p=rdFind(L.pid), r=p&&p.rounds; if(!r) return false; r[L.arr]=r[L.arr]||[];
  if(!r[L.arr].some(function(x){ return x.id===L.item.id; })) r[L.arr].splice(Math.min(L.idx,r[L.arr].length),0,L.item);
  rdTouch(p,L.word+' restored'+(L.nm?' · '+L.nm:'')); return true; }
/* n304 (HIG Accessibility, time-boxed elements): pointing at the bar or moving focus into it stops the clock; leaving gives back the time it had, at least 4 s */
function pause(){ var t=document.getElementById('rdUndo'); if(!t||!t.classList.contains('open')||t.dataset.paused) return; clearTimeout(undoT); undoLeft=Math.max(0,undoLeft-(Date.now()-undoAt)); t.dataset.paused='1'; }
function resume(){ var t=document.getElementById('rdUndo'); if(!t||!t.dataset.paused) return; if(t.matches(':hover')||t.contains(document.activeElement)) return; delete t.dataset.paused; undoAt=Date.now(); undoLeft=Math.max(undoLeft,4000); clearTimeout(undoT); undoT=setTimeout(hide,undoLeft); }
function offer(pid,arr,word,item,idx){ var t=toastEl(), nm=nameOf(item), L={pid:pid,arr:arr,word:word,item:item,idx:idx,nm:nm};
  last=L; L.entry=window.pvxUndo?pvxUndo.push({label:word+' removed',undo:function(){ return put(L); }}):null;
  t.innerHTML='<span class="ru-msg"></span><button type="button" class="ru-undo" aria-keyshortcuts="'+(MAC?'Meta+Z':'Control+Z')+'">Undo<kbd class="ru-key" aria-hidden="true">'+(MAC?'⌘Z':'Ctrl+Z')+'</kbd></button><span class="ru-bar" aria-hidden="true"></span>';
  t.querySelector('.ru-msg').textContent=word+' removed'+(nm?' · '+(nm.length>40?nm.slice(0,40)+'…':nm):'');
  delete t.dataset.paused; t.classList.remove('open'); void t.offsetWidth; t.classList.add('open');
  if(!t.dataset.n304){ t.dataset.n304='1'; t.addEventListener('mouseenter',pause); t.addEventListener('focusin',pause); t.addEventListener('mouseleave',function(){ setTimeout(resume,0); }); t.addEventListener('focusout',function(){ setTimeout(resume,0); }); }
  t.querySelector('.ru-undo').onclick=function(){ if(L.entry&&window.pvxUndo&&pvxUndo.undoEntry(L.entry)) return; put(L); };
  undoLeft=8000; undoAt=Date.now(); clearTimeout(undoT); undoT=setTimeout(hide,8000); }
rdHandleAct=function(act,el){ var d=DEL[act]; if(!d||!el||!el.dataset) return actBase.apply(this,arguments);
  var pid=el.dataset.pid, id=el.dataset.id, p=pid?rdFind(pid):null, L=(p&&p.rounds&&p.rounds[d[0]])||[], idx=L.findIndex(function(x){ return x.id===id; }), item=idx>-1?JSON.parse(J(L[idx])):null;
  var out=actBase.apply(this,arguments);
  if(item&&p&&!(p.rounds[d[0]]||[]).some(function(x){ return x.id===id; })) offer(pid,d[0],d[1],item,idx);
  return out; };
window.rdmUndoHide=hide;
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,15942)}

/* script */

/* ===== TRACKER CODES n118 — a check-in code opens the family tracker only with the pet's name, and only while the visit is open =====
   Flow used to write codes/{CODE} = {public_token}, readable by anyone forever: every code ever given out could be guessed.
   Now it writes codes/{CODE}-{petkey} (one per way the family might type the name: the whole name and each word),
   with is_active (open visit; admitted and hospitalized pets count as open) and expires_at (30 days after check-in at most).
   The rules (Oct 12) refuse anything else. The ?t= link and QR are unchanged; the waiting room is not touched.
   Written in its own small batch, never in the visit's save, so a code write can't hold up or fail a save. */
try{(function(){
  if(typeof window==='undefined') return;
  var SIG={}, KEYS={}, CAP=30*864e5;
  function words(s){ return String(s||'').normalize('NFKD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(' ').filter(Boolean); }
  function keys(name){ var w=words(name), out=[]; function add(k){ if(k&&out.indexOf(k)<0&&out.length<4) out.push(k); }
    add(w.join('')); w.forEach(function(x){ if(x.length>=2) add(x); }); return out; }
  function isOpen(p){
    try{ if(fxVisitEnd(p)) return false; }catch(e){}
    if(p.status==='Discharged'||p.status==='Euthanized'||p.status==='Deceased') return false;
    if(!p.completed) return true;
    return p.status==='Admitted'||p.status==='Hospitalized';   /* the front-desk visit closed, the pet is still with us */
  }
  function expires(p){ var a=null; try{ a=_fromTS(p.arrival); }catch(e){} if(!a||isNaN(a)) a=new Date(); return new Date(+a+CAP); }
  function staff(){ try{ return !!DB && typeof Backend!=='undefined' && Backend.mode==='staff'; }catch(e){ return false; } }
  /* write what changed for these visits; closedToo=false skips closed visits this screen never wrote (the backfill) */
  window.fxCodesSync=function(list,closedToo){
    if(!staff()) return Promise.resolve(0);
    var ops=[], done=[];
    (list||[]).forEach(function(p){
      if(!p||p._demo||!p.trackCode||!p.publicToken) return;
      var id=String(p.id), code=String(p.trackCode).toUpperCase(), on=isOpen(p), exp=expires(p);
      var ids=keys(p.name).map(function(k){ return code+'-'+k; });
      var sig=JSON.stringify([ids,p.publicToken,on,+exp]);
      if(SIG[id]===sig) return;
      if(SIG[id]===undefined&&!on&&!closedToo) return;
      var old=(KEYS[id]||[]).filter(function(d){ return ids.indexOf(d)<0; });   /* a renamed pet: the old name stops working */
      ids.forEach(function(d){ ops.push([d,{ v:2, public_token:p.publicToken, tenant_id:TENANT_ID, is_active:on, expires_at:exp },false]); });
      old.forEach(function(d){ ops.push([d,{ is_active:false },true]); });
      done.push([id,sig,ids,SIG[id]]); SIG[id]=sig;
    });
    if(!ops.length) return Promise.resolve(0);
    var chunks=[]; for(var i=0;i<ops.length;i+=400) chunks.push(ops.slice(i,i+400));
    return Promise.all(chunks.map(function(c){ var b=DB.batch();
      c.forEach(function(o){ b.set(DB.collection('codes').doc(o[0]),o[1],o[2]?{merge:true}:undefined); }); return b.commit(); }))
      .then(function(){ done.forEach(function(d){ KEYS[d[0]]=d[2]; }); return ops.length; })
      .catch(function(){ done.forEach(function(d){ if(SIG[d[0]]===d[1]){ if(d[3]===undefined) delete SIG[d[0]]; else SIG[d[0]]=d[3]; } }); return 0; });
  };
  /* after every board update: open visits get their codes (the first load writes today's visits once), and a visit
     that closed in the last two days is closed again in case it was closed on a screen that didn't have this yet */
  var t=null;
  function backfill(){ clearTimeout(t); t=setTimeout(function(){ try{
    var now=Date.now(), list=(PATIENTS||[]).filter(function(p){ return p&&!p._demo; });
    window.fxCodesSync(list.filter(isOpen),false);
    window.fxCodesSync(list.filter(function(p){ var c=null; try{ c=_fromTS(p.completedAt); }catch(e){} return !isOpen(p)&&c&&now-c<2*864e5; }),true);
  }catch(e){} },1500); }
  try{ var _mr=Backend._mergeResus; Backend._mergeResus=function(){ var out=_mr.apply(this,arguments); backfill(); return out; }; }catch(e){}
  window.__fxCodes={ keys:keys, isOpen:isOpen, sig:SIG, written:KEYS };
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,16062)}

/* script */

/* ===== FLOYD LEFTOVERS n118 (Flow + Rounds) — what the Oct 11 end-to-end test found =====
   1. Rounds lists a problem once: the triage / intake complaint that check-in already turned into a problem
      ("Painful abdomen" → "Acute Pain") is not added a second time.
   2. Triage starts with the check-in weight filled in (marked "from check-in"; change it if the scale says otherwise).
   3. Names: capital letters are only fixed when a word is typed all lower case or all capitals
      (McDonald, DeLuca stay; "(floyd)" → "(Floyd)").
   4. The family name on the treatment sheet is the owner's surname only ("Test Owner (floyd)" → "Owner";
      "Mary Ann Smith" → "Smith"; "Smith, John" → "Smith").
   The Rounds surgery detail and the department name are string patches in patch_floyd_n118.py. */
try{(function(){
  if(typeof window==='undefined') return;
  var lc=function(x){ return String(x==null?'':x).trim().toLowerCase(); };
  /* ---- 1. one problem, once ---- */
  function keysOf(x){ var k=[lc(x)];
    try{ var m=parseModifiers(x); if(m&&m.remaining&&m.remaining.trim()) k.push(lc(m.remaining)); }catch(e){}
    try{ var pr=parseProblem(x); if(pr&&pr.label) k.push(lc(pr.label)); }catch(e){}
    return k.filter(Boolean); }
  function dedupe(p,before){
    var r=p&&p.rounds; if(!r||!Array.isArray(r.problems)) return;
    var seen={}; function mark(x){ keysOf(x).forEach(function(k){ seen[k]=1; }); }
    (before||[]).forEach(function(x){ if(x&&x.label) mark(x.label); });
    (p.reasonProblems||[]).forEach(function(pr){ if(!pr) return; if(pr.label) mark(pr.label); if(pr.originalInput) mark(pr.originalInput); });
    var keep=(before||[]).map(function(x){ return x&&x.id; });
    r.problems=r.problems.filter(function(x){
      if(!x||keep.indexOf(x.id)>-1) return true;          /* what was there before stays exactly as it was */
      var ks=keysOf(x.label); if(ks.some(function(k){ return seen[k]; })) return false;
      ks.forEach(function(k){ seen[k]=1; }); return true; }); }
  if(typeof window.fvRoundsPrefill==='function'){ var _pf=window.fvRoundsPrefill;
    window.fvRoundsPrefill=function(p,at){ var before=(p&&p.rounds&&Array.isArray(p.rounds.problems))?p.rounds.problems.slice():[];
      var out=_pf.apply(this,arguments); try{ dedupe(p,before); }catch(e){} return out; }; }
  window.fvDedupeProblems=dedupe;

  /* ---- 2. triage: the check-in weight is the starting value ---- */
  try{ if(typeof openTriageEdit==='function'){ var _ote=openTriageEdit;
    openTriageEdit=function(p){ var out=_ote.apply(this,arguments);
      try{ var t=getTriage(p), v=(t&&t.vitals)||{}; var el=document.querySelector('#triEditBody [data-vk="weight"]');
        if(el&&!String(el.value||'').trim()&&!(v.weight&&String(v.weight).trim())){
          var w=(typeof p.weightKg==='number'&&p.weightKg>0)?(p.weightKg+' kg'):String(p.weight||'').trim();
          if(w&&w!=='—'){ el.value=(typeof fmtWeight==='function')?fmtWeight(w):w;
            var lab=el.parentNode&&el.parentNode.querySelector('label');
            if(lab&&!lab.querySelector('.fv-from')){ var s=document.createElement('span'); s.className='fv-from'; s.textContent='from check-in'; lab.appendChild(s); }
            el.addEventListener('input',function rm(){ var f=lab&&lab.querySelector('.fv-from'); if(f) f.remove(); el.removeEventListener('input',rm); }); } } }catch(e){}
      return out; }; } }catch(e){}

  /* ---- 3. names keep the capitals people type ---- */
  function nameCase(s){ if(!s||!String(s).trim()) return s;
    return String(s).trim().replace(/\s+/g,' ').split(' ').map(function(w){
      var letters=w.replace(/[^A-Za-zÀ-ÖØ-öø-ÿ]/g,'');
      var mixed=letters&&letters!==letters.toLowerCase()&&letters!==letters.toUpperCase();
      if(mixed) return w.replace(/^([^A-Za-zÀ-ÖØ-öø-ÿ]*)([a-zà-öø-ÿ])/,function(m,a,c){ return a+c.toUpperCase(); });
      return w.toLowerCase().replace(/(^|['’.\-(])([a-zà-öø-ÿ])/g,function(m,a,c){ return a+c.toUpperCase(); }); }).join(' '); }
  try{ if(typeof fmtTitleCase==='function') fmtTitleCase=nameCase; }catch(e){}
  window.fvNameCase=nameCase;

  /* ---- 4. the owner's surname ---- */
  window.fvOwnerSurname=function(own){ own=String(own||'').trim(); if(!own||own==='—') return '';
    if(own.indexOf(',')>-1){ var a=own.split(',')[0].replace(/\([^)]*\)/g,' ').trim(); return a; }
    var w=own.replace(/\([^)]*\)|\[[^\]]*\]|"[^"]*"/g,' ').split(/\s+/).map(function(x){ return x.replace(/^[^A-Za-zÀ-ÿ']+|[^A-Za-zÀ-ÿ']+$/g,''); })
      .filter(function(x){ return /[A-Za-zÀ-ÿ]{2,}/.test(x)&&!/^(jr|sr|ii|iii|iv|dvm|md|phd)$/i.test(x); });
    return w.length>1?w[w.length-1]:''; };
  var st=document.createElement('style'); st.textContent='#triEditBody .fv-from{margin-left:6px;font-size:0.6875rem;font-weight:600;color:var(--accent,#38BDD2);text-transform:none;letter-spacing:0}';
  (document.head||document.documentElement).appendChild(st);
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,16122)}

/* script */

/* ===== ENDINGS n120 (Oct 12 2026) — euthanasia and died, from the patient drawer =====
   Daniel's choices: a quiet "Other ending…" under Admit / Discharge; Died as well as Euthanasia; record aftercare,
   owner consent (euthanasia, required) and keepsakes. Then (Oct 12, "Do all of those"), Apple-style:
   · The ending opens in its own sheet, "Rosie's ending" (centered on a desk, a bottom sheet on iPad / phone), with grouped
     sections like iOS Settings: How (the drawer cards) · Consent & aftercare form · Consent · Aftercare · Keepsake.
   · What isn't actionable isn't shown: while the family's form is out, only its progress line (Sent → With the family → Signed)
     and "Cancel form" show; "Enter them here instead" opens the paper path.
   · p.ending = {type:'euthanasia'|'died', consent:{at,by,via}|null, aftercare, keepsakes:[], urn, form, at, by, edits:[]} on the visit.
     Staff only: the family tracker sees just the gentle ending (visit_end 'loss'); the waiting-room screen drops the visit as before.
   · Died is the final status "Deceased" (Rounds' word): Completed Today, Rounds (Deceased), the OP sheet closes ("deceased").
   · Dragging a card onto Completed Today › Euthanized opens this sheet instead of a plain confirm.
   · A patient with an inpatient treatment sheet ends on the sheet (it has Euthanasia and Died), so nobody ends it in two places.
   · Ended visits show the details in the drawer; aftercare and keepsakes can be changed later ("Edit details"). */
try{(function(){
  if(typeof completePatient!=='function'||typeof renderDisposition!=='function') return;
  /* the hospital's own choices (VCA Shoreline × Final Gift form, Oct 12): care of body + the clay paw print */
  var AFTER=[['private','Private cremation'],['communal','Communal cremation'],['release','Release remains'],['hold','Hold for instructions']];
  var KEEP=[['clay','Clay paw print']];
  var KIND={
    euthanasia:{status:'Euthanized',title:'Euthanasia',sub:'Owner’s consent',done:'Euthanized',go:'Record euthanasia',undo:'euthanasia recorded',
      ic:'<path d="M12 20.2 5.95 14.3C4.1 12.5 4.05 9.7 5.78 7.98c1.68-1.67 4.4-1.64 6.06.08l.16.17.16-.17c1.66-1.72 4.38-1.75 6.06-.08 1.73 1.72 1.68 4.52-.17 6.32L12 20.2Z"/>'},
    died:{status:'Deceased',title:'Died',sub:'During the visit',done:'Died',go:'Record death',undo:'death recorded',
      ic:'<path d="M19.5 14.6A8 8 0 1 1 9.4 4.5a6.4 6.4 0 0 0 10.1 10.1Z"/>'}
  };
  var CHEV='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  /* Flow's drawer card (Admit / Discharge) for every "pick one next step" button (Daniel, Oct 12: "use the same buttons we have
     for the drawer cards"). Same element and classes as #dispActions. Go cards carry an arrow (out ↗, in ↘, next →, back ←);
     choice cards carry a ring that fills when chosen (is-on). Text is passed already escaped. */
  var DC_ARROW={out:'<path d="M7 17L17 7"/><path d="M11 7h6v6"/>',in:'<path d="M7 7L17 17"/><path d="M17 11v6h-6"/>',next:'<path d="M5 12h14"/><path d="M13 6l6 6-6 6"/>',back:'<path d="M19 12H5"/><path d="M11 6l-6 6 6 6"/>'};
  function dcard(o){
    var choice=typeof o.sel==='boolean';
    var mark=choice?'<span class="dc-mark'+(o.box?' sq':'')+'" aria-hidden="true"></span>':(o.arrow?'<span class="dc-arrow dc-'+o.arrow+'" aria-hidden="true"><svg viewBox="0 0 24 24">'+DC_ARROW[o.arrow]+'</svg></span>':'<span></span>');
    return '<button type="button" class="disposition-card fv-dc'+(o.cls?' '+o.cls:'')+(o.sel?' is-on':'')+(o.wrap?' dc-wrap':'')+'"'
      +(choice?' role="'+(o.box?'checkbox':'radio')+'" aria-checked="'+o.sel+'"':'')+(o.label?' aria-label="'+o.label+'"':'')+' '+(o.attrs||'')+'>'
      +'<span class="dc-ic" aria-hidden="true"><svg viewBox="0 0 24 24">'+o.ic+'</svg></span>'
      +'<span class="dc-body"><span class="dc-title">'+o.title+(o.aside?'<span class="dc-aside">'+o.aside+'</span>':'')+'</span>'+(o.desc?'<span class="dc-desc">'+o.desc+'</span>':'')+'</span>'+mark+'</button>'; }
  var IC={form:'<path d="M9 4h6l1 2h3v15H5V6h3z"/><path d="M9 12l2 2 4-4"/>',use:'<path d="M4 6h10M4 12h10M4 18h7"/><path d="M15 17l2 2 4-4"/>'};
  window.fvDCard=dcard; window.fvDCardIcons=IC;
  var draft=null;   /* the open sheet: {pid, type, fee, consent, aftercare, keepsakes, edit, manual, used} */

  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function label(list,k){ var x=list.filter(function(a){ return a[0]===k; })[0]; return x?x[1]:''; }
  function who(){ try{ return (typeof CURRENT_USER!=='undefined'&&CURRENT_USER)?String(CURRENT_USER):'Flow'; }catch(e){ return 'Flow'; } }
  function cur(){ try{ return PATIENTS.find(function(x){ return x.id===activePatient; })||null; }catch(e){ return null; } }
  function byId(id){ try{ return PATIENTS.find(function(x){ return String(x.id)===String(id); })||null; }catch(e){ return null; } }
  function kindOf(p){ return p&&p.ending&&KIND[p.ending.type]?p.ending.type:(p&&p.status==='Deceased'?'died':(p&&p.status==='Euthanized'?'euthanasia':null)); }
  function ipSheet(p){ return !!(p&&p.tsSheet&&p.tsSheet.board==='IP'); }
  function sheetHref(p){ var id=''; try{ id=window.fvAdmitSheet?fvAdmitSheet.id(p):''; }catch(e){} return '/treatment/'+(id?'#sheet='+encodeURIComponent(id)+'&discharge=1':''); }
  function fmtT(iso){ try{ return fmtTime(new Date(iso)); }catch(e){ return ''; } }
  function formOf(p){ var F=p&&p.consentForm; return (F&&F.status!=='cancelled')?F:null; }
  function formOpen(p){ var F=formOf(p); return !!F&&(F.status==='requested'||F.status==='family'); }
  function signedForm(p){ var F=formOf(p); return (F&&F.status==='signed')?F:null; }
  /* what the details say, in one line */
  function summary(e,withConsent){ if(!e) return '';
    var bits=[label(AFTER,e.aftercare)||'Aftercare not recorded'];
    if(e.aftercare==='hold') bits[0]='Held for instructions (up to 7 days)';
    if(e.urn) bits.push(e.urn+' urn');
    var k=(e.keepsakes||[]).map(function(x){ return label(KEEP,x); }).filter(Boolean); if(k.length) bits.push(k.join(', '));
    if(withConsent&&e.consent) bits.push(e.consent.via==='phone'?'Consent by phone':'Consent signed');
    return bits.join(' · '); }

  /* the consent line under an ended visit */
  function consentLine(c){ if(!c) return '';
    if(c.via==='phone'){ var w=(c.witnesses||[]).filter(Boolean); return 'Consent by phone'+(c.spoke_with?' from '+c.spoke_with:'')+(w.length?' · witnessed by '+w.join(' and '):''); }
    return 'Consent signed'+(c.via==='form'?' on the iPad':'')+(c.by?' · '+c.by:''); }
  /* names for the witness fields: the doctors, techs and liaisons Flow already knows */
  function staffNames(){ var a=[]; try{ a=a.concat(DOCTOR_NAMES||[]); }catch(e){} try{ a=a.concat(window.FV_TECHS||[]); }catch(e){} try{ if(window.Pravix&&Pravix.getLiaisons) a=a.concat(Pravix.getLiaisons()||[]); }catch(e){}
    var seen={}; return a.map(function(x){ return String(x&&x.name||x||'').trim(); }).filter(function(x){ var k=x.toLowerCase(); if(!x||seen[k]) return false; seen[k]=1; return true; }).sort(); }
  function sameName(a,b){ return String(a||'').trim().toLowerCase()===String(b||'').trim().toLowerCase(); }

  /* ---------- saved on the visit ---------- */
  window.fvEndingToDb=function(e){ if(!e||!KIND[e.type]) return null;
    return {type:e.type,consent:e.consent?{at:e.consent.at||null,by:e.consent.by||null,via:e.consent.via||null,form:e.consent.form||null,spoke_with:e.consent.spoke_with?String(e.consent.spoke_with).slice(0,80):null,witnesses:(e.consent.witnesses||[]).slice(0,2).map(function(w){ return String(w||'').slice(0,80); })}:null,aftercare:e.aftercare||null,
      keepsakes:(e.keepsakes||[]).filter(function(k){ return !!label(KEEP,k); }),urn:e.urn||null,form:e.form||null,at:e.at||null,by:e.by||null,
      edits:(e.edits||[]).slice(-20).map(function(x){ return {at:x.at||null,by:x.by||null,what:String(x.what||'').slice(0,200)}; })}; };

  /* ---------- the new final status: Deceased ---------- */
  try{ STATUSES.Deceased={color:'#8A82A8',bg:'rgba(138,130,168,.16)'}; }catch(e){}
  try{ COMPLETION.Deceased={tlLabel:'Patient died',title:'Patient died',icon:'info',color:'#8A82A8',stampKey:'deceasedAt'}; }catch(e){}
  if(typeof captureDispSnap==='function'&&typeof restoreDispSnap==='function'){
    var capBase=captureDispSnap, resBase=restoreDispSnap;
    captureDispSnap=function(p){ var s=capBase.apply(this,arguments); s.deceasedAt=p.deceasedAt; s.ending=p.ending?JSON.parse(JSON.stringify(p.ending)):null; return s; };
    restoreDispSnap=function(p,s){ resBase.apply(this,arguments); p.deceasedAt=s.deceasedAt; p.ending=s.ending||null; };
  }

  /* ---------- the drawer: "Other ending…" ---------- */
  function link(){ var el=document.getElementById('dispOther'); if(el) return el;
    var acts=document.getElementById('dispActions'); if(!acts) return null;
    el=document.createElement('button'); el.type='button'; el.id='dispOther'; el.className='disp-other';
    el.setAttribute('aria-label','Other ending — euthanasia or died'); el.setAttribute('aria-haspopup','dialog');
    el.innerHTML='<span>Other ending…</span>'+CHEV;
    acts.insertAdjacentElement('afterend',el); return el; }
  function showLink(on){ var el=link(); if(!el) return; el.hidden=!on; var p=cur(), F=formOf(p), sp=el.querySelector('span');
    var t=(F&&F.status==='requested')?'Other ending · form waiting for reception':(F&&F.status==='family')?'Other ending · form with the family':(F&&F.status==='signed'&&!isCompleted(p))?'Other ending · form signed — record it':'Other ending…';
    if(sp&&sp.textContent!==t) sp.textContent=t; el.classList.toggle('has-form',t!=='Other ending…'); }

  var rdBase=renderDisposition;
  renderDisposition=function(p){
    var r=rdBase.apply(this,arguments);
    try{ showLink(!!p&&!isCompleted(p)); var k=kindOf(p); if(p&&isCompleted(p)&&k) terminal(p,k);
      if(draft&&p&&draft.pid===p.id) paintSheet();   /* a live update: keep the sheet and what's in it */
    }catch(e){ console.warn('[endings]',e); }
    return r; };
  function terminal(p,k){
    var conf=document.getElementById('dispConfirm'); if(!conf) return; var K=KIND[k], e=p.ending;
    var when=''; try{ when=p.completedAt?fmtTime(p.completedAt):''; }catch(_){}
    var desc=e?summary(e,false):'Recorded in Completed Today';
    conf.className='disp-confirm mounted';
    conf.innerHTML='<div class="disp-terminal end-terminal"><span class="dc-ic" aria-hidden="true"><svg viewBox="0 0 24 24">'+K.ic+'</svg></span>'
      +'<span class="dc-body"><span class="dc-title">'+esc(K.done)+(when?' <span class="end-when">'+esc(when)+'</span>':'')+'</span><span class="dc-desc">'+esc(desc)+'</span>'
      +(e&&e.consent?'<span class="dc-desc end-consent-line">'+esc(consentLine(e.consent))+'</span>':'')+'</span>'
      +'<span class="end-acts">'+(e&&e.aftercare?'<button type="button" class="end-edit" data-end="tag">Print tag</button>':'')+'<button type="button" class="end-edit" data-end="edit">Edit details</button></span></div>'; }

  /* ---------- the sheet ---------- */
  var lastFocus=null;
  function sheetEl(){ var s=document.getElementById('endSheet'); if(!s){ s=document.createElement('div'); s.id='endSheet'; s.className='end-sheet'; document.body.appendChild(s); } return s; }
  function openSheet(p,type,opts){
    opts=opts||{}; if(!p||(typeof _dispBusy!=='undefined'&&_dispBusy)) return;
    var edit=!!opts.edit; if(!edit&&isCompleted(p)) return;
    var e=edit?(p.ending||{type:kindOf(p)}):null;
    draft={pid:p.id,fee:'outpatient',type:edit?(e.type||kindOf(p)):(type||null),consent:edit?((e&&e.consent&&(e.consent.via||'paper'))||false):false,ph:{who:'',w1:'',w2:'',read:false,lang:'en'},aftercare:edit?(e.aftercare||null):null,
      keepsakes:edit?(e.keepsakes||[]).slice():[],edit:edit,manual:!!opts.manual,used:false};
    if(opts.useForm) useForm(p);
    lastFocus=document.activeElement; paintSheet(true);
    var s=sheetEl(); requestAnimationFrame(function(){ s.classList.add('shown'); });
    var f=s.querySelector(opts.useForm?'[data-end="go"]':draft.type?'[data-end-kind="'+draft.type+'"]':'[data-end-kind]'); if(f) f.focus({preventScroll:true});
  }
  function focusKey(){ var a=document.activeElement, s=document.getElementById('endSheet'); if(!a||!s||!s.contains(a)) return null;
    var n=['endPh','endKind','endAfter','endKeep','endConsent','endFee','endRl','end']; for(var i=0;i<n.length;i++){ var v=a.dataset&&a.dataset[n[i]]; if(v!=null) return '[data-'+n[i].replace(/[A-Z]/g,function(m){ return '-'+m.toLowerCase(); })+'="'+v+'"]'; } return null; }
  function row(o){   /* an inset-grouped row: label, optional detail, and a check (radio), a switch, or a chevron */
    var tail=o.kind==='radio'?'<span class="es-check" aria-hidden="true"></span>':o.kind==='switch'?'<span class="es-switch" aria-hidden="true"><span></span></span>':o.kind==='link'?'<span class="es-chev" aria-hidden="true">'+CHEV+'</span>':'';
    var role=o.kind==='radio'?' role="radio" aria-checked="'+!!o.on+'"':o.kind==='switch'?' role="switch" aria-checked="'+!!o.on+'"':'';
    return '<button type="button" class="es-row'+(o.on?' on':'')+(o.cls?' '+o.cls:'')+'"'+role+' '+(o.attrs||'')+'><span class="es-rl">'+o.t+(o.d?'<span class="es-rd">'+o.d+'</span>':'')+'</span>'+tail+'</button>'; }
  function field(k,lab,val,ph,list){ return '<label class="es-row es-field"><span class="es-fl">'+lab+'</span><input type="text" data-end-ph="'+k+'" value="'+esc(val)+'" placeholder="'+esc(ph)+'" autocomplete="off" autocapitalize="words" spellcheck="false"'+(list?' list="'+list+'"':'')+'></label>'; }
  function paintSheet(first){
    var p=draft&&byId(draft.pid), s=sheetEl(); if(!p||!draft){ closeSheet(true); return; }
    var fk=first?null:focusKey(), scroll=(s.querySelector('.es-body')||{}).scrollTop||0, ae=document.activeElement, caret=(ae&&ae.tagName==='INPUT'&&s.contains(ae))?[ae.selectionStart,ae.selectionEnd]:null;
    var d=draft, nm=dispFirstName(p), K=d.type?KIND[d.type]:null, F=formOf(p), SF=signedForm(p), FO=formOpen(p);
    var fields=d.edit||d.manual||d.used||!window.fvConsent;
    var h='<div class="es-scrim" data-end="scrim"></div><div class="es-panel" role="dialog" aria-modal="true" aria-labelledby="endSheetT">'
      +'<header class="es-bar"><button type="button" class="es-cancel" data-end="cancel">Cancel</button><h2 id="endSheetT">'+esc(d.edit?nm+' · ending details':nm+'’s ending')+'</h2><span class="es-bar-r"></span></header><div class="es-body">';
    var foot='';
    if(!d.edit&&ipSheet(p)){
      h+='<div class="es-sec"><div class="es-group es-text"><b>'+esc(nm)+' has an inpatient treatment sheet.</b><br>Record the ending on the sheet — it has Euthanasia and Died — so it’s written once. Flow and Rounds follow.</div></div>';
      foot='<a class="es-primary" href="'+esc(sheetHref(p))+'" target="_blank" rel="noopener" data-end="sheet">Open the treatment sheet</a>';
    }else{
      if(!d.edit){ h+='<div class="es-sec"><div class="es-h" id="endKindH">How did '+esc(nm)+'’s visit end?</div><div class="end-kinds" role="radiogroup" aria-labelledby="endKindH">';
        ['euthanasia','died'].forEach(function(k){ var on=d.type===k, X=KIND[k]; h+=dcard({ic:X.ic,title:X.title,sel:on,label:X.title+' — '+X.sub,cls:'end-kind'+(on?' on':''),attrs:'data-end-kind="'+k+'"'}); });
        h+='</div></div>'; }
      if(K&&!d.edit&&window.fvConsent){
        h+='<div class="es-sec"><div class="es-h">'+(d.type==='died'?'Aftercare form':'Consent &amp; aftercare form')+'</div>';
        if(!F&&d.manual){
          h+='<div class="es-group">'+row({t:'Send the form to reception instead',d:'The family chooses and signs on the iPad',kind:'link',attrs:'data-end="unmanual"'})+'</div>';
        }else if(!F){
          h+='<div class="es-group">'+(d.type==='euthanasia'?'<div class="es-row es-static"><span class="es-rl">Fee</span><span class="es-seg" role="radiogroup" aria-label="Euthanasia fee">'
            +[['outpatient','Outpatient'],['consult','With consult']].map(function(x){ var on=(d.fee||'outpatient')===x[0]; return '<button type="button" class="'+(on?'on':'')+'" role="radio" aria-checked="'+on+'" data-end-fee="'+x[0]+'">'+x[1]+'</button>'; }).join('')+'</span></div>':'')
            +'<div class="es-cardrow">'+dcard({ic:IC.form,title:'Send form to reception',desc:'Shows up in Consent forms',arrow:'out',cls:'end-send',attrs:'data-end="send"'})+'</div></div>'
            +'<div class="es-foot-note">Reception takes the iPad into the room and goes over '+esc(nm)+'’s aftercare'+(d.type==='died'?'':' and the consent')+' with the family.</div>';
          if(!d.manual) h+='<div class="es-group">'+row({t:'Record it here instead',d:'From a paper form, or with the family beside you',kind:'link',attrs:'data-end="manual"'})+'</div>';
        }else if(FO||SF){
          h+='<div class="es-group es-text">'+fvConsent.progress(F)+'</div>';
          if(SF){ h+='<div class="es-foot-note">'+esc((SF.owner_sig&&SF.owner_sig.name)||'The owner')+' chose '+esc(fvConsent.summary(SF))+'.</div>';
            if(!d.used) h+='<div class="es-group"><div class="es-cardrow">'+dcard({ic:IC.use,title:'Use the family’s choices',desc:'Fills in the ending for you',arrow:'in',cls:'end-use',attrs:'data-end="use-form"'})+'</div></div>';
            h+='<div class="es-group">'+row({t:'Print the form',kind:'link',attrs:'data-end="print-form"'})+'</div>';
          }else{
            h+='<div class="es-foot-note">Consent and aftercare will come from the family’s form. You’ll get a notice when it’s signed.</div>'
              +'<div class="es-group">'+row({t:'Cancel form',cls:'danger',attrs:'data-end="cancel-form"'})+(d.manual?'':row({t:'Enter them here instead',d:'If the family signed the paper form',kind:'link',attrs:'data-end="manual"'}))+'</div>';
          }
        }
        h+='</div>';
      }
      if(K&&fields){
        if(d.type==='euthanasia'){ h+='<div class="es-sec"><div class="es-h">Consent</div><div class="es-group">';
          var ec=d.edit&&byId(d.pid)&&byId(d.pid).ending&&byId(d.pid).ending.consent;
          if(d.edit||SF) h+='<div class="es-row es-static on"><span class="es-rl">'+(SF?'Signed on the iPad · '+esc(fmtT(SF.signed_at)):ec?esc(ec.via==='phone'?consentLine(ec):ec.via==='form'?'Signed on the iPad':'Signed the paper form'):'Euthanasia consent signed by the owner')+'</span><span class="es-check" aria-hidden="true"></span></div></div>';
          else{ h=h.replace(/<div class="es-group">$/,'<div class="es-group" role="radiogroup" aria-label="How the owner consented">');
            h+=row({t:'Signed the paper form',kind:'radio',on:d.consent==='paper',attrs:'data-end-consent="paper"'})
              +row({t:'By phone',d:'Two staff witness the owner’s consent on the call',kind:'radio',on:d.consent==='phone',attrs:'data-end-consent="phone"'})+'</div>';
            if(d.consent==='phone'){ var P=d.ph;
              h+='<div class="es-group es-phone">'
                +field('who','Spoke with',P.who,'Owner or authorized agent','')
                +field('w1','Witness',P.w1,'Staff name','endStaff')
                +field('w2','Second witness',P.w2,'Another staff member','endStaff')
                +row({t:P.read?'Hide the consent wording':'Consent wording to read',d:P.read?'':'Read it to the owner, word for word',kind:'link',attrs:'data-end="read"'})
                +(P.read&&window.fvConsent&&fvConsent.consentText?'<div class="es-text es-read"><span class="es-seg es-rl-seg" role="radiogroup" aria-label="Language">'+[['en','English'],['es','Español']].map(function(x){ var on=P.lang===x[0]; return '<button type="button" class="'+(on?'on':'')+'" role="radio" aria-checked="'+on+'" data-end-rl="'+x[0]+'">'+x[1]+'</button>'; }).join('')+'</span><p>'+esc(fvConsent.consentText(P.lang))+'</p></div>':'')
                +'</div><datalist id="endStaff">'+staffNames().map(function(n){ return '<option value="'+esc(n)+'"></option>'; }).join('')+'</datalist>'
                +'<div class="es-foot-note">Both witnesses hear the owner give consent. The time is recorded when you tap Record.</div>'; }
            }
          h+='</div>'; }
        h+='<div class="es-sec"><div class="es-h" id="endAfterH">Aftercare</div><div class="es-group" role="radiogroup" aria-labelledby="endAfterH">';
        AFTER.forEach(function(a){ h+=row({t:a[1],kind:'radio',on:d.aftercare===a[0],attrs:'data-end-after="'+a[0]+'"'}); });
        h+='</div>'+(d.aftercare==='hold'?'<div class="es-foot-note">The family has up to 7 days to decide; after that a communal cremation is charged.</div>':'')+'</div>';
        h+='<div class="es-sec"><div class="es-h">Keepsake</div><div class="es-group">'+row({t:'Clay paw print',kind:'switch',on:d.keepsakes.indexOf('clay')>-1,attrs:'data-end-keep="clay"'})+'</div>'
          +(d.aftercare==='private'?'<div class="es-foot-note">Included with private cremation.</div>':'')+'</div>';
      }
      if(K) foot=(fields?'<button type="button" class="es-primary" data-end="go">'+esc(d.edit?'Save':K.go)+'</button>':(FO?'<button type="button" class="es-primary quiet" data-end="cancel">Done</button>':''));
    }
    h+='</div><footer class="es-foot"><div class="end-hint" id="endHint" role="alert" hidden></div>'+foot+'</footer></div>';
    s.className='end-sheet open'+(s.classList.contains('shown')?' shown':''); s.innerHTML=h;
    var b=s.querySelector('.es-body'); if(b) b.scrollTop=scroll;
    if(fk){ var f=s.querySelector(fk); if(f){ f.focus({preventScroll:true}); if(caret&&f.setSelectionRange) try{ f.setSelectionRange(caret[0],caret[1]); }catch(_){} } }
  }
  function closeSheet(silent){ var s=document.getElementById('endSheet'); draft=null; if(s){ s.className='end-sheet'; s.innerHTML=''; }
    var p=cur(); if(p) showLink(!isCompleted(p)); if(!silent){ var lf=(lastFocus&&lastFocus!==document.body&&document.contains(lastFocus)&&lastFocus.offsetParent!==null)?lastFocus:document.getElementById('dispOther'); if(lf&&lf.focus&&!lf.hidden) try{ lf.focus({preventScroll:true}); }catch(e){} } }
  function hint(msg,sel){ var h=document.getElementById('endHint'); if(h){ h.textContent=msg; h.hidden=false; }
    var f=sel&&document.querySelector('#endSheet '+sel); if(f){ f.focus(); f.classList.remove('end-nudge'); void f.offsetWidth; f.classList.add('end-nudge'); } }
  function useForm(p){ var sf=signedForm(p); if(!sf||!draft) return; draft.type=draft.type||sf.kind; draft.aftercare=sf.care; draft.keepsakes=(sf.clay||sf.care==='private')?['clay']:[]; draft.used=true; }

  function record(p){
    var d=draft; if(!d||!d.type) return;
    var SF=signedForm(p);
    if(d.type==='euthanasia'&&!d.consent&&!SF&&!d.edit){ hint('Choose how the owner consented — the paper form or by phone — or send the form to reception.','[data-end-consent]'); return; }
    if(d.type==='euthanasia'&&d.consent==='phone'&&!SF&&!d.edit){ var P=d.ph; P.who=String(P.who||'').trim(); P.w1=String(P.w1||'').trim(); P.w2=String(P.w2||'').trim();
      if(!P.who){ hint('Add who gave consent on the phone.','[data-end-ph="who"]'); return; }
      if(!P.w1){ hint('Add the first witness.','[data-end-ph="w1"]'); return; }
      if(!P.w2){ hint('Add the second witness.','[data-end-ph="w2"]'); return; }
      if(sameName(P.w1,P.w2)){ hint('The two witnesses need to be different people.','[data-end-ph="w2"]'); return; } }
    if(!d.aftercare){ hint('Choose the aftercare — “Hold for instructions” is fine.','[data-end-after]'); return; }
    if(d.edit) return saveEdit(p,d);
    if(_dispBusy) return; if(isCompleted(p)){ closeSheet(true); showDispConflict(p); return; }
    var K=KIND[d.type], now=new Date(), by=who(), conf=document.getElementById('dispConfirm'), acts=document.getElementById('dispActions');
    closeSheet(true); _dispBusy=true; if(acts) acts.classList.add('mutation-locked');
    conf.className='disp-confirm mounted';
    conf.innerHTML='<div class="disp-terminal end-terminal" aria-live="polite"><span class="dc-ic" aria-hidden="true"><svg viewBox="0 0 24 24">'+K.ic+'</svg></span><span class="dc-body"><span class="dc-title">Recording…</span><span class="dc-desc">Saving to record</span></span></div>';
    var snap=captureDispSnap(p), end={type:d.type,consent:d.type==='euthanasia'?(SF?{at:SF.signed_at,by:(SF.witness&&SF.witness.name)||by,via:'form',form:SF.id}:(d.consent==='phone'?{at:now.toISOString(),by:by,via:'phone',spoke_with:d.ph.who,witnesses:[d.ph.w1,d.ph.w2]}:{at:now.toISOString(),by:by,via:'paper'})):null,aftercare:d.aftercare,keepsakes:d.keepsakes.slice(),urn:(SF&&SF.care==='private'&&d.aftercare==='private'&&window.fvConsent)?fvConsent.urnLabel(SF.urn):null,form:SF?SF.id:null,at:now.toISOString(),by:by,edits:[]};
    setTimeout(function(){
      var failed=false;
      try{ p.ending=end; completePatient(p,K.status);
        var ev=p.timeline&&p.timeline[p.timeline.length-1];
        if(ev) ev.meta=[ev.meta,summary(end,true),by].filter(Boolean).join(' · ');   /* meta stays staff-only: the tracker gets the label and time */
      }catch(e){ failed=true; console.warn('[endings]',e); }
      setTimeout(function(){
        _dispBusy=false;
        var bad=(typeof Backend!=='undefined'&&Backend&&Backend.conn==='error');
        if(failed||bad){ restoreDispSnap(p,snap); try{ renderAll(); }catch(_){} if(activePatient===p.id) fillDrawer(p);
          if(acts){ acts.classList.remove('mutation-locked'); acts.querySelectorAll('.disposition-card').forEach(function(c){ c.classList.remove('compress'); }); }
          conf.className='disp-confirm mounted';
          conf.innerHTML='<div class="disp-terminal" style="grid-template-columns:1fr" role="alert"><span class="dc-body"><span class="dc-title" style="color:rgba(232,152,146,.96)">Couldn’t record · Try again</span><span class="dc-desc">No patient state was changed</span></span></div>';
          return; }
        if(activePatient===p.id) fillDrawer(p);
        showUndo(p,d.type,snap);
      },360);
    },430);
  }
  function saveEdit(p,d){
    var e=p.ending||{type:d.type,consent:null,at:null,by:null,edits:[]};
    var before=summary(e,false); e.aftercare=d.aftercare; e.keepsakes=d.keepsakes.slice(); e.type=e.type||d.type;
    var after=summary(e,false); closeSheet();
    if(after!==before){ e.edits=(e.edits||[]); e.edits.push({at:new Date().toISOString(),by:who(),what:before+' → '+after}); }
    p.ending=e;
    try{ renderAll(); }catch(_){}
    if(activePatient===p.id) fillDrawer(p);
    if(after!==before) try{ if(window.fvNotifyAct) fvNotifyAct('Ending details saved',esc(dispFirstName(p))+' · '+esc(after),'Print new tag',function(){ printTag(byId(p.id)); });
      else notify('Ending details saved',esc(dispFirstName(p))+' · '+esc(after),{icon:'info',color:'#8A82A8'}); }catch(_){}
  }
  function dirty(){ var d=draft; return !!d&&!d.edit&&!!(d.consent||d.aftercare||d.keepsakes.length||d.ph.who||d.ph.w2); }

  /* ---------- the body tag (4 × 6 in): who, and what happens to them, impossible to misread ---------- */
  var BAND={private:{cls:'solid',t:'Private cremation',s:'Ashes come back to VCA Shoreline'},communal:{cls:'outline',t:'Communal cremation',s:'Ashes are not returned'},
    release:{cls:'double',t:'Release to owner',s:'Do not send to Final Gift'},hold:{cls:'dashed',t:'Hold',s:''}};
  function tagDay(d){ try{ return d.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'}); }catch(e){ return ''; } }
  function tagHtml(p){ var e=p&&p.ending; if(!e||!e.aftercare||!KIND[e.type]) return '';
    var K=KIND[e.type], at=e.at?new Date(e.at):(p.completedAt?new Date(p.completedAt):new Date()), B=Object.assign({},BAND[e.aftercare]||{cls:'outline',t:label(AFTER,e.aftercare),s:''});
    if(e.aftercare==='hold'){ var until=new Date(at.getTime()+7*864e5); B.t='Hold until '+tagDay(until); B.s='Then communal cremation, unless the family decides'; }
    var full=[p.name,p.last].filter(Boolean).join(' ')||'Patient', pet=[p.species,p.breed,p.sex,p.weight?(String(p.weight)+(/[a-z]/i.test(String(p.weight))?'':' kg')):''].filter(Boolean).join(' · ');
    var doc=(p.doctor&&p.doctor!=='unassigned')?p.doctor:'', time='';
    try{ time=fmtTime(at); }catch(_){ time=''; }
    var keep=(e.keepsakes||[]).map(function(k){ return label(KEEP,k); }).filter(Boolean);
    var line=function(l,v){ return v?'<tr><td>'+l+'</td><td>'+esc(v)+'</td></tr>':''; };
    return '<div class="et"><div class="et-top"><span>VCA Shoreline</span><b>'+esc(p.hid||'')+'</b></div>'
      +'<div class="et-name">'+esc(full)+'</div><div class="et-pet">'+esc(pet)+'</div>'
      +'<div class="et-band et-'+B.cls+'"><b>'+esc(B.t)+'</b>'+(B.s?'<span>'+esc(B.s)+'</span>':'')+'</div>'
      +'<table class="et-t">'+line('Owner',p.owner)+line('Urn',e.urn||'')+line(K.done,(tagDay(at)+' · '+time).replace(/ · $/,''))+line('Doctor',doc)+line('Consent',e.type==='euthanasia'?consentLine(e.consent).replace(/^Consent (\w)/,function(_,c){ return c.toUpperCase(); }):'')+'</table>'
      +(keep.length?'<div class="et-keep">'+keep.map(function(k){ return '<span><i></i>'+esc(k)+' made</span>'; }).join('')+'</div>':'')
      +'<div class="et-sign"><span>Tagged by</span><span>Picked up by Final Gift · date</span></div>'
      +'<div class="et-foot">Recorded by '+esc(e.by||'')+' · Pravix Flow</div></div>'; }
  function printTag(p){ var h=tagHtml(p); if(!h) return false;
    var w=document.getElementById('endTag'); if(!w){ w=document.createElement('div'); w.id='endTag'; document.body.appendChild(w); }
    w.innerHTML=h; document.body.classList.add('end-tagging');
    var done=function(){ document.body.classList.remove('end-tagging'); window.removeEventListener('afterprint',done); };
    window.addEventListener('afterprint',done); setTimeout(function(){ try{ window.print(); }catch(e){} setTimeout(done,1500); },120); return true; }

  /* ---------- clicks and keys ---------- */
  document.addEventListener('click',function(ev){
    var t=ev.target; if(!t||!t.closest) return;
    if(t.closest('#dispOther')){ openSheet(cur(),null); return; }
    if(t.closest('#dispConfirm [data-end="tag"]')){ var pt=cur(); if(pt) printTag(pt); return; }
    if(t.closest('#dispConfirm [data-end="edit"]')){ var pe=cur(); if(pe) openSheet(pe,null,{edit:true}); return; }
    var s=t.closest('#endSheet'); if(!s||!draft) return;
    var p=byId(draft.pid); if(!p) return;
    var a=t.closest('[data-end]'); if(a){ var w=a.dataset.end;
      if(w==='cancel') closeSheet();
      else if(w==='scrim'){ if(dirty()){ var pn=s.querySelector('.es-panel'); if(pn){ pn.classList.remove('end-nudge'); void pn.offsetWidth; pn.classList.add('end-nudge'); } } else closeSheet(); }
      else if(w==='go') record(p);
      else if(w==='read'){ draft.ph.read=!draft.ph.read; paintSheet(); var rd=s.querySelector('[data-end="read"]'); if(rd) rd.focus(); }
      else if(w==='unmanual'){ draft.manual=false; draft.consent=false; paintSheet(); var sf=s.querySelector('[data-end="send"]'); if(sf) sf.focus(); }
      else if(w==='manual'){ draft.manual=true; paintSheet(); var f=s.querySelector('[data-end-consent],[data-end-after]'); if(f) f.focus(); }
      else if(w==='send'&&window.fvConsent){ fvConsent.send(p,draft.type,draft.fee); paintSheet(); }
      else if(w==='cancel-form'&&window.fvConsent){ fvConsent.cancel(p); setTimeout(paintSheet,0); }
      else if(w==='print-form'&&window.fvConsent) fvConsent.print(p);
      else if(w==='use-form'){ useForm(p); paintSheet(); var g=document.querySelector('#endSheet [data-end="go"]'); if(g) g.focus(); }
      return; }
    var fe=t.closest('[data-end-fee]'); if(fe){ draft.fee=fe.dataset.endFee; paintSheet(); var fq=s.querySelector('[data-end-fee="'+draft.fee+'"]'); if(fq) fq.focus(); return; }
    var k=t.closest('[data-end-kind]'); if(k){ draft.type=k.dataset.endKind; paintSheet(); var kf=s.querySelector('[data-end-kind="'+draft.type+'"]'); if(kf) kf.focus(); return; }
    if(t.closest('[data-end-ph]')) return;
    var rl=t.closest('[data-end-rl]'); if(rl){ draft.ph.lang=rl.dataset.endRl; paintSheet(); var rq=s.querySelector('[data-end-rl="'+draft.ph.lang+'"]'); if(rq) rq.focus(); return; }
    var cn=t.closest('[data-end-consent]'); if(cn){ var cv=cn.dataset.endConsent==='phone'?'phone':'paper'; draft.consent=cv;
      if(cv==='phone'){ if(!draft.ph.who) draft.ph.who=String(p.owner||'').trim(); if(!draft.ph.w1&&who()!=='Flow') draft.ph.w1=who(); }
      paintSheet(); var nx=cv==='phone'?(s.querySelector('[data-end-ph="who"]:placeholder-shown')||s.querySelector('[data-end-ph="w1"]:placeholder-shown')||s.querySelector('[data-end-ph="w2"]:placeholder-shown')):null;
      (nx||s.querySelector('[data-end-consent="'+cv+'"]')).focus(); return; }
    var af=t.closest('[data-end-after]'); if(af){ draft.aftercare=af.dataset.endAfter; paintSheet(); var x=s.querySelector('[data-end-after="'+draft.aftercare+'"]'); if(x) x.focus(); return; }
    var kp=t.closest('[data-end-keep]'); if(kp){ var v=kp.dataset.endKeep, i=draft.keepsakes.indexOf(v); if(i>-1) draft.keepsakes.splice(i,1); else draft.keepsakes.push(v); paintSheet(); var y=s.querySelector('[data-end-keep="'+v+'"]'); if(y) y.focus(); return; }
  });
  document.addEventListener('input',function(e){ var t=e.target; if(!draft||!t||!t.matches||!t.matches('#endSheet [data-end-ph]')) return; draft.ph[t.dataset.endPh]=t.value;
    var h=document.getElementById('endHint'); if(h&&!h.hidden) h.hidden=true; });
  document.addEventListener('keydown',function(e){ var t=e.target; if(!draft||e.key!=='Enter'||!t||!t.matches||!t.matches('#endSheet [data-end-ph]')) return; e.preventDefault();
    var all=[].slice.call(document.querySelectorAll('#endSheet [data-end-ph]')), i=all.indexOf(t); if(i<all.length-1) all[i+1].focus(); else { var g=document.querySelector('#endSheet [data-end-after]'); if(g) g.focus(); } });
  document.addEventListener('keydown',function(e){ if(!draft||!document.querySelector('#endSheet.open')) return;
    if(e.key==='Escape'){ e.stopPropagation(); e.preventDefault(); closeSheet(); return; }
    if(e.key==='Tab'){ var f=[].slice.call(document.querySelectorAll('#endSheet .es-panel button, #endSheet .es-panel a[href], #endSheet .es-panel input')).filter(function(x){ return x.offsetParent!==null; }); if(!f.length) return;
      var i=f.indexOf(document.activeElement); if(e.shiftKey&&i<=0){ e.preventDefault(); f[f.length-1].focus(); } else if(!e.shiftKey&&i===f.length-1){ e.preventDefault(); f[0].focus(); } } },true);
  /* closing the drawer closes its sheet */
  if(typeof closeDrawer==='function'){ var cdrBase=closeDrawer; closeDrawer=function(){ if(draft) closeSheet(true); return cdrBase.apply(this,arguments); }; }
  if(typeof openDispConfirm==='function'){ var odBase=openDispConfirm; openDispConfirm=function(){ if(draft) closeSheet(true); var r=odBase.apply(this,arguments); var c=document.getElementById('dispConfirm'); if(c&&c.querySelector('.confirmation')) showLink(false); return r; }; }
  if(typeof closeDispConfirm==='function'){ var cdBase=closeDispConfirm; closeDispConfirm=function(){ var r=cdBase.apply(this,arguments); var p=cur(); if(p) showLink(!isCompleted(p)); return r; }; }

  /* ---------- Completed Today › Euthanized: the same sheet, not a plain confirm ---------- */
  document.addEventListener('drop',function(ev){
    var z=ev.target&&ev.target.closest&&ev.target.closest('#czEuthanized'); if(!z) return;
    var id=(typeof dragId!=='undefined')?dragId:null; if(!id) return;
    ev.preventDefault(); ev.stopPropagation();
    z.classList.remove('cz-over'); var bd=document.getElementById('board'); if(bd) bd.classList.remove('board-dim');
    var p=PATIENTS.find(function(x){ return x.id===id; }); if(!p||isCompleted(p)) return;
    try{ openDrawer(p.id); }catch(e){}
    setTimeout(function(){ var q=cur(); if(q&&q.id===p.id) openSheet(q,'euthanasia'); },260);
  },true);

  /* ---------- Completed Today: the aftercare under the name ---------- */
  if(typeof renderComplete==='function'){ var rcBase=renderComplete;
    renderComplete=function(){ var r=rcBase.apply(this,arguments);
      try{ var tEl=document.getElementById('czTotal'); if(tEl) tEl.textContent=String((+tEl.textContent||0)+completedTodayCount('Deceased'));
        document.querySelectorAll('#czList .cz-item').forEach(function(n){ var p=PATIENTS.find(function(x){ return x.id===n.dataset.pid; });
          if(!p||!p.ending) return; var s=n.querySelector('.cz-sub'); if(!s||s.querySelector('.cz-end')) return;
          var a=p.ending.aftercare==='hold'?'Held for instructions':label(AFTER,p.ending.aftercare); if(a) s.insertAdjacentHTML('beforeend','<span class="cz-end"> · '+esc(a)+'</span>'); });
      }catch(e){}
      return r; }; }

  try{ link(); }catch(e){}
  window.fvEndings={open:function(p,t,o){ openSheet(p||cur(),t||null,o); },
    /* from the "Form signed" notice: the drawer, then this sheet with the family's choices in, focused on Record */
    openSigned:function(p){ if(!p) return; try{ if(activePatient!==p.id) openDrawer(p.id); }catch(e){}
      setTimeout(function(){ var q=cur(); if(q&&q.id===p.id&&!isCompleted(q)){ var sf=signedForm(q); openSheet(q,sf?sf.kind:null,{useForm:!!sf}); } },260); },
    summary:summary,consentLine:consentLine,tagHtml:tagHtml,printTag:function(p){ return printTag(p||cur()); },staffNames:staffNames,AFTER:AFTER,KEEP:KEEP,state:function(){ return draft; },close:function(){ closeSheet(); },
    repaint:function(){ var p=cur(); if(draft) paintSheet(); else if(p) showLink(!isCompleted(p)); }};
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,16192)}

/* script */

/* ===== AFTERCARE FORMS n120 (Oct 12 2026) — the euthanasia / aftercare form on the reception iPad =====
   Daniel: "clicking on Euthanasia adds them to a queue where reception goes in with an iPad to fill our version of this form"
   (VCA Shoreline × Final Gift "Pet aftercare services and memorial center" + euthanasia consent). Choices: a Flow tab + family
   mode; drawn signatures + a printable copy; prices shown (kept in ts_settings/aftercare_prices, never in this public code);
   when signed, Flow tells the doctor. Then (Oct 12, "Do all of those"), Apple-style:
   · Family mode: a navigation bar (‹ Back · progress dots · English | Español · Staff), one filled primary button pinned at the
     bottom, "For Rosie" as the first title, a soft slide between screens (none under Reduce Motion).
       1 About you · 2 Care of Rosie (choices = Flow's drawer cards; the urn is a photo carousel) · 3 Review (each line with
       Change) · 4 Consent and signature (a pad with a baseline and ×, finger or Apple Pencil, the line follows the hand)
       → "Thank you" → the staff member in the room signs as witness → saved.
   · Español: every family-facing line, the care descriptions and the consent wording; the signed language is kept and the
     printed copy shows the consent as signed (plus the English wording for the record).
   · Flow › Consent forms: longest wait first, the wait shown on each card, the progress line (Sent → With the family → Signed),
     Cancel with Undo. Staff always go into the room with the iPad (Daniel, Oct 12), so there's no Guided Access tip.
   · Signed: every staff Flow screen gets a notice with "Record euthanasia" (opens the ending with the family's choices in).
   · Staff only: consent_form lives on the visit (staff rules); never in pub (tracker), lobby or Grid's field masks.
   · Urn pictures: placeholders until Daniel adds the photos (URN_IMG below, e.g. assets/img/urns/trail.jpg). */
try{(function(){
  if(typeof switchView!=='function'||typeof completePatient!=='function') return;
  var LOBBY=/[?&](display|tv|lobby)=?/.test(location.search);
  var VER='vca-shoreline-finalgift-2026-10';
  var URNS=[['scatter','Blue scattering tube with paw prints'],['carved','Carved wood'],['cedar','Cedar memorial'],['serenity','Serenity photo'],['tin','Paw print tin'],['pouch','Satin pouch'],['trail','Trail to Heaven']];
  var URN_IMG={};   /* key → image path, filled in when the photos arrive; until then a quiet placeholder */
  var PRICE_KEYS=[['euth_outpatient','Euthanasia · outpatient'],['euth_consult','Euthanasia · with consult'],['communal','Communal cremation'],
    ['communal_clay','Communal cremation with clay paw print'],['private_clay','Private cremation with clay paw print'],['clay_only','Clay paw print only']];
  var CONSENT={en:'I, the undersigned, certify that I am the owner or the duly authorized agent of the pet described above, that I am 18 years of age or older, and I give VCA Shoreline, its agents, servants and representatives full and complete authority to humanely euthanize the said pet, and release the veterinary facility and its employees from any and all liability for so euthanizing the said pet. I also certify that, to the best of my knowledge, the said pet has not bitten any person or animal during the last 15 days and has not been exposed to rabies.',
    es:'Yo, la persona que firma, certifico que soy el dueño o el representante debidamente autorizado de la mascota descrita arriba, que tengo 18 años de edad o más, y otorgo a VCA Shoreline, a sus agentes, empleados y representantes plena y total autoridad para practicar la eutanasia de forma humanitaria a dicha mascota, y libero al centro veterinario y a sus empleados de toda responsabilidad por dicha eutanasia. También certifico que, a mi leal saber, dicha mascota no ha mordido a ninguna persona ni animal durante los últimos 15 días y no ha estado expuesta a la rabia.'};
  /* family-facing words: English and Spanish ({pet} and {date} are filled in) */
  var T={
    org2:['Pet aftercare with Final Gift','Cuidado posterior de mascotas con Final Gift'],
    back:['Back','Atrás'], staff:['Staff','Personal'],
    s1:['About you','Sus datos'], s2:['Care of {pet}','Cuidado de {pet}'], s3:['Review','Revisión'], s4c:['Consent','Consentimiento'], s4d:['Sign','Firma'],
    for:['For {pet}','Para {pet}'],
    lead1:['We’re so sorry. This tells us how you’d like us to care for {pet}. Take all the time you need, and ask us anything.','Lo sentimos mucho. Aquí nos indica cómo desea que cuidemos de {pet}. Tómese todo el tiempo que necesite y pregúntenos lo que quiera.'],
    name:['Your full name','Su nombre completo'], addr:['Street address','Dirección'], city:['City','Ciudad'], state:['State','Estado'], zip:['ZIP','Código postal'],
    petname:['Pet’s name','Nombre de la mascota'], dogcat:['Dog or cat','Perro o gato'], Dog:['Dog','Perro'], Cat:['Cat','Gato'], Other:['Other','Otro'],
    care:['Care of {pet}’s body','El cuidado del cuerpo de {pet}'], one:['Choose one.','Elija una opción.'],
    private_t:['Private cremation','Cremación privada'], private_d:['{pet} is cremated individually. The ashes come back to the hospital in the urn you choose, with a clay paw print, to be reunited with you and your family.','{pet} se crema de forma individual. Las cenizas regresan al hospital en la urna que usted elija, con una huella de su patita en arcilla, para volver con usted y su familia.'],
    communal_t:['Communal cremation','Cremación comunitaria'], communal_d:['{pet} is cremated together with other pets, with care and dignity. The ashes are not returned.','{pet} se crema junto con otras mascotas, con cuidado y dignidad. Las cenizas no se devuelven.'],
    release_t:['Take {pet} home','Llevar a {pet} a casa'], release_d:['We release {pet} to you for burial or other arrangements. Local laws apply.','Le entregamos a {pet} para el entierro u otros arreglos. Se aplican las leyes locales.'],
    hold_t:['Decide later','Decidir más tarde'], hold_d:['We can care for {pet} while you decide, for up to 7 days.','Podemos cuidar de {pet} mientras decide, hasta por 7 días.'],
    hold_n:['If we haven’t heard from you by {date}, {pet} will be communally cremated and you’ll be charged for it.','Si no sabemos de usted antes del {date}, se hará una cremación comunitaria de {pet} y se le cobrará.'],
    urn:['Choose an urn','Elija una urna'], urn1:['one is included','una está incluida'], incl:['Includes a clay paw print.','Incluye una huella de la patita en arcilla.'], photo:['Photo soon','Foto pronto'],
    clay:['Add a clay paw print','Añadir una huella de la patita en arcilla'], clay_d:['A keepsake of {pet}’s paw','Un recuerdo de la patita de {pet}'],
    review:['Please review','Revise sus opciones'], review_l:['Make sure everything is right. You can change anything.','Asegúrese de que todo esté bien. Puede cambiar lo que quiera.'],
    r_you:['You','Usted'], r_pet:['Pet','Mascota'], r_care:['Care','Cuidado'], r_urn:['Urn','Urna'], r_keep:['Keepsake','Recuerdo'], r_clay:['Clay paw print','Huella de la patita en arcilla'], r_none:['None','Ninguno'],
    change:['Change','Cambiar'], fees:['Fees','Costos'], totalw:['Total','Total'],
    hold_fee:['Communal cremation is charged if we haven’t heard from you within 7 days.','Si no sabemos de usted en 7 días, se cobrará la cremación comunitaria.'],
    consent_t:['Euthanasia consent','Consentimiento para la eutanasia'], sign_t:['Please sign','Por favor, firme'],
    sign_l:['Signing confirms {pet}’s care as you chose it.','Al firmar, confirma el cuidado de {pet} tal como lo eligió.'],
    signhere:['Sign with your finger or Apple Pencil','Firme con el dedo o con el Apple Pencil'], clear:['Clear','Borrar'],
    thanks:['Thank you','Gracias'], handback:['We’ll take good care of {pet}.','Cuidaremos muy bien de {pet}.'],
    cont:['Continue','Continuar'], toreview:['Review','Revisar'], tosign:['Continue to sign','Continuar para firmar'], signbtn:['Sign','Firmar'],
    e_name:['Please add your full name.','Por favor, escriba su nombre completo.'], e_addr:['Please add your address, so we can reach you about {pet}.','Por favor, escriba su dirección para poder comunicarnos con usted sobre {pet}.'],
    e_one:['Please choose one option.','Por favor, elija una opción.'], e_urn:['Please choose an urn.','Por favor, elija una urna.'], e_sname:['Please type your full name.','Por favor, escriba su nombre completo.'], e_sig:['Please sign in the box.','Por favor, firme en el recuadro.'],
    euth_outpatient:['Euthanasia · outpatient','Eutanasia · ambulatoria'], euth_consult:['Euthanasia · with consult','Eutanasia · con consulta'], communal:['Communal cremation','Cremación comunitaria'],
    communal_clay:['Communal cremation with clay paw print','Cremación comunitaria con huella en arcilla'], private_clay:['Private cremation with clay paw print','Cremación privada con huella en arcilla'], clay_only:['Clay paw print only','Solo huella en arcilla']
  };
  var PRICES=null, open=null, lang='en';
  function L(k,v){ var r=(T[k]||[k,k])[lang==='es'?1:0]; v=v||{}; return r.replace(/\{(\w+)\}/g,function(_,n){ return v[n]!=null?v[n]:''; }); }
  /* the drawer card (endings_n120 fvDCard) for every next-step choice here; a plain button if that module isn't there */
  function DC(o){ if(window.fvDCard) return fvDCard(o); return '<button type="button" class="cf-btn go '+(o.cls||'')+'" '+(o.attrs||'')+'>'+o.title+'</button>'; }
  var IC={ipad:'<rect x="6" y="3" width="12" height="18" rx="2.5"/><path d="M11 18h2"/>',print:'<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="8" rx="2"/><path d="M7 14h10v6H7z"/>',
    private:'<path d="M9 3h6M10 3v3c-2.5 1-4 3.4-4 6.5C6 17 8.5 21 12 21s6-4 6-8.5c0-3.1-1.5-5.5-4-6.5V3"/>',communal:'<circle cx="9" cy="12" r="4.5"/><circle cx="15" cy="12" r="4.5"/>',
    release:'<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',hold:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    paw:'<circle cx="7.5" cy="10" r="1.7"/><circle cx="10.8" cy="6.6" r="1.7"/><circle cx="14.8" cy="6.9" r="1.7"/><circle cx="17.8" cy="10.6" r="1.7"/><path d="M8.6 17.4c0-2.8 2-5 4.3-5s4.2 2.2 4.2 4.6c0 1.6-1.3 2.4-2.6 2-1-.3-1.6-.4-2-.4s-1.2.1-2 .4c-1.2.4-1.9-.3-1.9-1.6z"/>'};
  var CHEVL='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';

  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function who(){ try{ return (typeof CURRENT_USER!=='undefined'&&CURRENT_USER)?String(CURRENT_USER):'Staff'; }catch(e){ return 'Staff'; } }
  function uid(){ try{ return (AUTH&&AUTH.currentUser&&AUTH.currentUser.uid)||null; }catch(e){ return null; } }
  function email(){ try{ return (AUTH&&AUTH.currentUser&&AUTH.currentUser.email)||''; }catch(e){ return ''; } }
  function isAdmin(){ var e=email().toLowerCase(); try{ if(typeof isAdminUser==='function'&&isAdminUser(e)) return true; }catch(_){} return e==='daniel.giordano@pravix.app'; }
  function pet(p){ return (p&&p.name)?String(p.name).split(' ')[0]:'your pet'; }
  function byId(id){ try{ return PATIENTS.find(function(x){ return String(x.id)===String(id); })||null; }catch(e){ return null; } }
  function money(n){ return (typeof n==='number'&&isFinite(n))?'$'+n.toFixed(2):''; }
  function hm(iso){ try{ return fmtTime(new Date(iso)); }catch(e){ return ''; } }
  function mins(iso){ return Math.max(0,Math.round((Date.now()-new Date(iso))/60000)); }
  function dur(m){ return m<1?'just now':m<60?m+' min':Math.floor(m/60)+' h '+(m%60?(m%60)+' min':''); }
  function day(d,l){ try{ return d.toLocaleDateString(l==='es'?'es-US':'en-US',{weekday:'long',month:'long',day:'numeric'}); }catch(e){ return ''; } }
  function today(iso){ try{ return isTodayHosp(new Date(iso)); }catch(e){ return new Date(iso).toDateString()===new Date().toDateString(); } }
  function species(p){ var s=String(p&&p.species||'').toLowerCase(); return /canine|dog/.test(s)?'Dog':/feline|cat/.test(s)?'Cat':(p&&p.species)||''; }
  function careLabel(k){ return ({private:'Private cremation',communal:'Communal cremation',release:'Release remains (take home)',hold:'Hold for further instructions'})[k]||''; }
  function urnLabel(k){ var u=URNS.filter(function(x){ return x[0]===k; })[0]; return u?u[1]:''; }
  function price(k){ var it=PRICES&&PRICES.items&&PRICES.items[k]; return it&&typeof it.amount==='number'?it:null; }
  /* the fee lines for a form: [{k,label,code,amount}] (labels in English for the staff copy) */
  function lines(f){ var L2=[], add=function(k){ var it=price(k), lab=(PRICE_KEYS.filter(function(x){ return x[0]===k; })[0]||[])[1]; L2.push({k:k,label:lab||k,code:it?it.code||'':'',amount:it?it.amount:null}); };
    if(f.kind==='euthanasia') add(f.fee==='consult'?'euth_consult':'euth_outpatient');
    if(f.care==='private') add('private_clay');
    else if(f.care==='communal') add(f.clay?'communal_clay':'communal');
    else if(f.care==='release'&&f.clay) add('clay_only');
    return L2; }
  function total(L2){ var t=0, ok=true; L2.forEach(function(l){ if(typeof l.amount==='number') t+=l.amount; else ok=false; }); return ok?Math.round(t*100)/100:null; }
  function summary(f){ if(!f) return ''; var b=[careLabel(f.care)]; if(f.care==='private'&&f.urn) b.push(urnLabel(f.urn)+' urn'); if(f.clay||f.care==='private') b.push('clay paw print'); return b.filter(Boolean).join(' · '); }
  function active(f){ return !!f&&(f.status==='requested'||f.status==='family'); }
  /* the progress line, for the drawer's sheet and the queue */
  function progress(f){ if(!f) return ''; var st=f.status, S=[['Sent',f.requested&&f.requested.at],['With the family',f.family_at],['Signed',f.signed_at]], at=st==='requested'?0:st==='family'?1:st==='signed'?2:-1;
    return '<ol class="cf-prog" aria-label="Form progress">'+S.map(function(x,i){ var c=i<at||(i===at&&st==='signed')?'done':i===at?'now':''; if(i===0&&at>0) c='done';
      return '<li class="'+c+'"'+(i===at?' aria-current="step"':'')+'>'+x[0]+(x[1]&&(c==='done'||c==='now')?'<small>'+esc(hm(x[1]))+'</small>':'')+'</li>'; }).join('')+'</ol>'; }

  /* ---------- prices: ts_settings/aftercare_prices (staff read, admin write — no rules change) ---------- */
  function loadPrices(){ try{ if(typeof DB==='undefined'||!DB) return; var ref=DB.collection('ts_settings').doc('aftercare_prices');
    ref.get().then(function(s){ if(s&&s.exists) { PRICES=s.data()||null; repaint(); } }).catch(function(){});
    if(ref.onSnapshot) ref.onSnapshot(function(s){ if(s&&s.exists){ PRICES=s.data()||null; repaint(); } },function(){}); }catch(e){} }

  /* ---------- saving: one transaction on the visit, never through the visit's own save ---------- */
  function write(p,f,force){
    p.consentForm=f; repaint();
    if(p._demo||typeof DB==='undefined'||!DB) return Promise.resolve(true);
    var ref=DB.collection('visits').doc(String(p.id));
    return DB.runTransaction(function(t){ return t.get(ref).then(function(s){
      var cur=(s&&s.exists&&(s.data()||{}).consent_form)||null;
      if(!force&&cur&&cur.id===f.id&&cur.status==='signed'&&f.status!=='signed') return 'signed-elsewhere';
      if(!force&&cur&&cur.id!==f.id&&active(cur)&&f.status==='requested') return 'other-open';
      t.update(ref,{consent_form:f,last_by:who(),last_at:new Date().toISOString()}); return true; }); })
      .then(function(r){ if(r!==true){ try{ notify('Not saved','The form changed on another screen',{icon:'info',color:'var(--accent)'}); }catch(_){} } return r===true; })
      .catch(function(e){ console.warn('[aftercare] save',e); try{ notify('Couldn’t save the form','Check the connection and try again',{icon:'info',color:'#C85A50'}); }catch(_){} return false; });
  }
  /* a notice with one action, like an iOS notification with a button */
  function notifyAct(title,sub,act,fn,opts){ try{ notify(title,sub,Object.assign({icon:'info',color:'#8A82A8',dur:12000},opts||{})); var w=document.getElementById('notes'), n=w&&w.lastElementChild; if(!n||!act) return;
    var b=document.createElement('button'); b.type='button'; b.className='n-act'; b.textContent=act;
    b.onclick=function(){ try{ fn(); }catch(e){} n.classList.add('hide'); setTimeout(function(){ n.remove(); },480); };
    var body=n.querySelector('.n-body')||n; body.appendChild(b); }catch(e){} }

  /* ---------- the doctor: send the form (from the ending sheet) ---------- */
  function send(p,kind,fee){
    if(!p) return; if(active(p.consentForm)) return;
    var f={id:'cf_'+Date.now().toString(36),v:VER,kind:kind==='died'?'died':'euthanasia',fee:kind==='died'?null:(fee==='consult'?'consult':'outpatient'),status:'requested',
      requested:{at:new Date().toISOString(),by:who(),uid:uid()},pet:{name:pet(p),species:species(p)},owner:{name:p.owner||''}};
    write(p,f).then(function(ok){ if(ok) try{ notify('Form sent to reception',esc(pet(p))+' · '+(f.kind==='died'?'Aftercare form':'Euthanasia & aftercare form'),{icon:'info',color:'#8A82A8'}); }catch(_){} });
  }
  /* cancel straight away, with Undo (no "are you sure") */
  function cancel(p){ var f=p&&p.consentForm; if(!active(f)) return; var before=JSON.parse(JSON.stringify(f));
    var g=Object.assign({},f,{status:'cancelled',cancelled:{at:new Date().toISOString(),by:who()}}); write(p,g);
    notifyAct('Form cancelled',esc(pet(p))+'’s '+(f.kind==='died'?'aftercare':'consent')+' form','Undo',function(){ var q=byId(p.id); if(q&&q.consentForm&&q.consentForm.id===before.id&&q.consentForm.status==='cancelled') write(q,before,true); },{dur:8000}); }

  /* ---------- Flow › Consent forms ---------- */
  function seg(){ var sw=document.getElementById('switcher'); if(!sw||document.querySelector('#switcher .seg[data-view="consent"]')) return;
    var b=document.createElement('button'); b.className='seg'; b.dataset.view='consent';
    b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6l1 2h3v15H5V6h3z"/><path d="M9 12l2 2 4-4"/></svg>Consent forms<span class="cf-badge" id="cfBadge" hidden></span>';
    var cl=sw.querySelector('.seg[data-view="client"]'); sw.insertBefore(b,cl||null); }
  function section(){ var el=document.getElementById('view-consent'); if(el) return el; var cl=document.getElementById('view-client'); if(!cl) return null;
    el=document.createElement('section'); el.className='view hidden'; el.id='view-consent'; cl.parentNode.insertBefore(el,cl); return el; }
  var svBase=switchView;
  switchView=function(v){ var r=svBase.apply(this,arguments); var el=section(); if(el){ el.classList.toggle('hidden',v!=='consent'); if(v==='consent'){ el.classList.remove('view'); void el.offsetWidth; el.classList.add('view'); renderQueue(); } } return r; };
  if(typeof switchApp==='function'){ var saBase=switchApp; switchApp=function(app){ var r=saBase.apply(this,arguments); if(app!=='flow'){ var el=document.getElementById('view-consent'); if(el) el.classList.add('hidden'); } return r; }; }
  /* waiting forms first, the longest wait at the top; then today's signed forms, newest first */
  function queue(){ return (PATIENTS||[]).filter(function(p){ var f=p&&p.consentForm; return f&&(active(f)||(f.status==='signed'&&today(f.signed_at||f.requested.at))); })
    .sort(function(a,b){ var A=a.consentForm,B=b.consentForm, ra=active(A)?0:1, rb=active(B)?0:1; if(ra!==rb) return ra-rb;
      return ra===0?(new Date(A.requested.at)-new Date(B.requested.at)):(new Date(B.signed_at)-new Date(A.signed_at)); }); }
  function badge(){ var n=(PATIENTS||[]).filter(function(p){ return p&&active(p.consentForm); }).length+((window.fvDocs&&fvDocs.queue)?fvDocs.queue().length:0), b=document.getElementById('cfBadge'); if(b){ b.textContent=n; b.hidden=!n; } }
  function renderQueue(){ var el=section(); if(!el) return; badge(); if(el.classList.contains('hidden')) return;
    var Q=queue();
    var h='<div class="cfq-wrap"><div class="cfq-head"><div><h2 class="cfq-title">Consent forms</h2><div class="cfq-sub">Forms sent by the doctors. Take the iPad into the room, tap <b>Start with the family</b>, and go through it together.</div></div>'
      +'<button type="button" class="cfq-prices" data-cfa="prices">'+(isAdmin()?'Prices':'Price list')+'</button></div>';
    if(!PRICES) h+='<div class="cfq-note">Prices aren’t set yet, so the family form shows the choices without prices.'+(isAdmin()?' Open <b>Prices</b> to add them.':'')+'</div>';
    var G=[]; try{ if(window.fvDocs&&fvDocs.queue) G=fvDocs.queue(); }catch(e){}
    if(!Q.length&&!G.length) h+='<div class="cfq-empty"><b>No forms waiting</b><span>When a doctor sends a euthanasia or aftercare form, it appears here.</span></div>';
    Q.forEach(function(p){ var f=p.consentForm, st=f.status, m=mins(f.requested.at);
      var doc=''; try{ doc=(p.doctor&&p.doctor!=='unassigned')?docShort(p.doctor):''; }catch(e){}
      var wait=st==='signed'?'<div class="cfq-wait done"><b>Signed</b><span>'+esc(hm(f.signed_at))+'</span></div>'
        :'<div class="cfq-wait'+(m>=15?' long':'')+'"><b>'+esc(dur(m))+'</b><span>'+(st==='family'?'with the family':'waiting')+'</span></div>';
      h+='<div class="cfq-card" data-pid="'+esc(p.id)+'">'+wait
        +'<div class="cfq-main"><div class="cfq-name">'+esc(((p.name||'')+' '+(p.last||'')).trim())+'</div>'
        +'<div class="cfq-meta">'+esc([f.kind==='died'?'Aftercare form':'Euthanasia & aftercare',p.room&&p.room!=='Lobby'?p.room:'',doc,'sent by '+(f.requested.by||'')].filter(Boolean).join(' · '))+'</div>'
        +'<div class="cfq-prog">'+progress(f)+'</div>'
        +(st==='signed'?'<div class="cfq-meta strong">'+esc(summary(f))+(f.witness?' · witnessed by '+esc(f.witness.name||''):'')+'</div>':'')+'</div>'
        +'<div class="cfq-acts">'+(st==='signed'?DC({ic:IC.print,title:'Print · PDF',desc:'The signed form',arrow:'out',attrs:'data-cfa="print"'})
          :'<button type="button" class="cfq-btn quiet" data-cfa="cancel">Cancel</button>'+DC({ic:IC.ipad,title:st==='family'?'Resume':'Start with the family',desc:st==='family'?'Back to where they were':'Opens the family form',arrow:'out',attrs:'data-cfa="family"'}))+'</div></div>'; });
    try{ if(G.length) h+=fvDocs.queueCards(G); }catch(e){}
    el.innerHTML=h+'</div>'; }
  function repaint(){ try{ renderQueue(); }catch(e){} try{ if(open) paintFamily(); }catch(e){} try{ if(window.fvEndings&&fvEndings.repaint) fvEndings.repaint(); }catch(e){} }

  /* ---------- prices editor ---------- */
  function pricesSheet(){ var adm=isAdmin(), it=(PRICES&&PRICES.items)||{};
    var h='<div class="cfp-box" role="dialog" aria-modal="true" aria-label="Aftercare prices"><div class="cfp-t">Aftercare prices</div><div class="cfp-s">'+(adm?'Applies to this hospital.':'Only an admin can change these.')+'</div><div class="cfp-rows">';
    PRICE_KEYS.forEach(function(k){ var x=it[k[0]]||{}; h+='<label class="cfp-row"><span class="cfp-l">'+esc(k[1])+'</span>'
      +'<input class="cfp-code" data-pk="'+k[0]+'" data-pf="code" placeholder="Code" aria-label="'+esc(k[1])+' — code" value="'+esc(x.code||'')+'"'+(adm?'':' disabled')+'>'
      +'<span class="cfp-dollar">$</span><input class="cfp-amt" data-pk="'+k[0]+'" data-pf="amount" inputmode="decimal" placeholder="0.00" aria-label="'+esc(k[1])+' — amount, dollars" value="'+(typeof x.amount==='number'?x.amount.toFixed(2):'')+'"'+(adm?'':' disabled')+'></label>'; });
    h+='</div><div class="cfp-foot">'+(PRICES&&PRICES.updated_by?'<span class="cfp-by">Last changed by '+esc(PRICES.updated_by)+'</span>':'<span></span>')
      +'<span><button type="button" class="cf-btn cancel" data-cfa="prices-close">'+(adm?'Cancel':'Close')+'</button>'+(adm?' <button type="button" class="cf-btn go" data-cfa="prices-save">Save</button>':'')+'</span></div></div>';
    var w=document.getElementById('cfPrices'); if(!w){ w=document.createElement('div'); w.id='cfPrices'; w.className='cfp-scrim open'; document.body.appendChild(w); }
    w.className='cfp-scrim open'; w.innerHTML=h; var f=w.querySelector('input:not([disabled])'); if(f) f.focus(); }
  function savePrices(){ var w=document.getElementById('cfPrices'); if(!w) return; var items={}, bad=null;
    PRICE_KEYS.forEach(function(k){ var a=w.querySelector('[data-pk="'+k[0]+'"][data-pf="amount"]'), c=w.querySelector('[data-pk="'+k[0]+'"][data-pf="code"]');
      var v=String(a.value||'').replace(/[$,\s]/g,''); if(v===''){ return; } var n=Number(v); if(!isFinite(n)||n<0){ bad=bad||a; return; }
      items[k[0]]={amount:Math.round(n*100)/100,code:String(c.value||'').trim().slice(0,20)}; });
    if(bad){ bad.focus(); bad.classList.add('cfp-bad'); return; }
    var doc={items:items,updated_at:new Date().toISOString(),updated_by:who()};
    PRICES=doc; w.className='cfp-scrim'; w.innerHTML=''; repaint();
    try{ if(typeof DB!=='undefined'&&DB) DB.runTransaction(function(t){ var ref=DB.collection('ts_settings').doc('aftercare_prices'); return t.get(ref).then(function(){ t.set(ref,doc); }); })
      .catch(function(e){ console.warn('[aftercare] prices',e); try{ notify('Prices not saved','Only an admin can change them',{icon:'info',color:'#C85A50'}); }catch(_){} }); }catch(e){} }

  /* ---------- family mode ---------- */
  var STEPS=4;   /* 1 about · 2 care · 3 review · 4 sign | 5 thank you · 6 witness (staff) */
  function startFamily(p){ if(!p||!p.consentForm) return; var f=JSON.parse(JSON.stringify(p.consentForm));
    f.owner=f.owner||{}; if(!f.owner.name) f.owner.name=p.owner||''; f.owner.state=f.owner.state||'CT'; f.pet=f.pet||{name:pet(p),species:species(p)};
    lang=f.lang||'en'; open={pid:p.id,step:1,f:f,err:'',dir:0};
    if(f.status==='requested'){ var g=Object.assign({},p.consentForm,{status:'family',family_at:new Date().toISOString(),family_by:who()}); write(p,g); open.f.status='family'; open.f.family_at=g.family_at; }
    document.body.classList.add('cf-family-on'); paintFamily(); var b=document.getElementById('cfFamily'); if(b) b.scrollTop=0; }
  function el(){ var w=document.getElementById('cfFamily'); if(!w){ w=document.createElement('div'); w.id='cfFamily'; w.setAttribute('role','dialog'); w.setAttribute('aria-modal','true'); document.body.appendChild(w); } return w; }
  function field(id,label,val,attrs){ return '<label class="cff-field"><span>'+label+'</span><input id="'+id+'" value="'+esc(val||'')+'" '+(attrs||'')+'></label>'; }
  function careOpts(nm){ var v={pet:esc(nm)}; return [
    {k:'private',t:L('private_t',v),d:L('private_d',v),urn:true,clay:'included'},
    {k:'communal',t:L('communal_t',v),d:L('communal_d',v),clay:'option'},
    {k:'release',t:L('release_t',v),d:L('release_d',v),clay:'option'},
    {k:'hold',t:L('hold_t',v),d:L('hold_d',v),clay:null}]; }
  function careName(k,nm){ return L(k+'_t',{pet:esc(nm)}); }
  function paintFamily(){ if(!open) return; var p=byId(open.pid), w=el(), f=open.f; if(!p){ closeFamily(); return; }
    if(w.querySelector('.cff')) readFields();   /* a live update repaints the form: keep what the family has typed */
    var nm=f.pet&&f.pet.name||pet(p), v={pet:esc(nm)}, step=open.step, fam=step<=STEPS;
    var h='<div class="cff" lang="'+lang+'"><header class="cff-nav">'
      +'<div class="cff-nav-l">'+(step>1&&step<=STEPS?'<button type="button" class="cff-back" data-cfh="back">'+CHEVL+'<span>'+L('back')+'</span></button>':'<img class="cff-logo" src="assets/img/logo-light.png" alt="VCA Shoreline">')+'</div>'
      +'<div class="cff-dots" aria-hidden="'+(!fam)+'">'+(fam?Array.from({length:STEPS},function(_,i){ return '<span class="'+(i+1===step?'on':i+1<step?'done':'')+'"></span>'; }).join('')+'<em class="cff-sr">'+(lang==='es'?'Paso ':'Step ')+step+(lang==='es'?' de ':' of ')+STEPS+'</em>':'')+'</div>'
      +'<div class="cff-nav-r">'+(fam?window.fvTextSize(lang)+'<div class="cff-lang" role="group" aria-label="Language / Idioma"><button type="button" lang="en" aria-pressed="'+(lang==='en')+'" data-cfl="en">English</button><button type="button" lang="es" aria-pressed="'+(lang==='es')+'" data-cfl="es">Español</button></div>'
        +'<button type="button" class="cff-staff" data-cfh="hold" aria-label="Staff: press and hold to leave the form">'+L('staff')+'</button>':'')+'</div></header>';
    var anim=open.dir>0?' enter-fwd':open.dir<0?' enter-back':''; open.dir=0;
    h+='<main class="cff-card'+anim+'">';
    var primary='';
    if(step===1){
      h+='<h1 class="cff-big">'+L('for',v)+'</h1><p class="cff-lead">'+L('lead1',v)+'</p>'
        +'<div class="cff-grid">'+field('cffOwner',L('name'),f.owner.name,'autocomplete="name"')+field('cffAddr',L('addr'),f.owner.address,'autocomplete="street-address"')
        +field('cffCity',L('city'),f.owner.city,'autocomplete="address-level2"')+'<div class="cff-two">'+field('cffState',L('state'),f.owner.state,'autocomplete="address-level1" maxlength="2"')+field('cffZip',L('zip'),f.owner.zip,'inputmode="numeric" autocomplete="postal-code" maxlength="10"')+'</div>'
        +field('cffPet',L('petname'),f.pet.name,'')+'<div class="cff-field"><span>'+L('dogcat')+'</span><div class="cff-seg" role="radiogroup" aria-label="'+esc(L('dogcat'))+'">'
        +['Dog','Cat','Other'].map(function(s){ var on=(f.pet.species||'')===s||(s==='Other'&&f.pet.species&&f.pet.species!=='Dog'&&f.pet.species!=='Cat'); return '<button type="button" role="radio" aria-checked="'+on+'" class="'+(on?'on':'')+'" data-cfs="'+s+'">'+L(s)+'</button>'; }).join('')+'</div></div></div>';
      primary='<button type="button" class="cff-primary" data-cfh="next">'+L('cont')+'</button>';
    }else if(step===2){
      h+='<h1>'+L('care',v)+'</h1><p class="cff-lead">'+L('one')+'</p><div class="cff-care" role="radiogroup" aria-label="'+esc(L('care',v))+'">';
      careOpts(nm).forEach(function(o){ var on=f.care===o.k, pr=o.k==='private'?price('private_clay'):o.k==='communal'?price('communal'):null;
        var dd=o.d+(o.k==='hold'?'<span class="cff-note">'+L('hold_n',{pet:esc(nm),date:esc(day(new Date(Date.now()+7*864e5),lang))})+'</span>':'');
        h+=DC({ic:IC[o.k],title:o.t,aside:pr?money(pr.amount):'',desc:dd,sel:on,wrap:true,cls:'cff-opt'+(on?' on':''),attrs:'data-cfc="'+o.k+'"'});
        if(on&&o.urn){ h+='<div class="cff-sub"><div class="cff-subt">'+L('urn')+' <span>'+L('urn1')+'</span></div><div class="cff-urns" role="radiogroup" aria-label="'+esc(L('urn'))+'">';
          URNS.forEach(function(u){ var uo=f.urn===u[0]; h+='<button type="button" class="cff-urn'+(uo?' on':'')+'" role="radio" aria-checked="'+uo+'" data-cfu="'+u[0]+'">'
            +(URN_IMG[u[0]]?'<img src="'+esc(URN_IMG[u[0]])+'" alt="">':'<span class="cff-urn-ph" aria-hidden="true"><svg viewBox="0 0 24 24">'+IC.private+'</svg><em>'+L('photo')+'</em></span>')
            +'<span class="cff-urn-t">'+esc(u[1])+'</span><span class="cff-urn-ok" aria-hidden="true"></span></button>'; });
          h+='</div><div class="cff-incl">'+L('incl')+'</div></div>'; }
        if(on&&o.clay==='option'){ var cp=price('clay_only'), cc=price('communal_clay'), cm=price('communal'), add=(o.k==='communal'&&cc&&cm)?Math.round((cc.amount-cm.amount)*100)/100:(cp?cp.amount:null);
          h+='<div class="cff-sub">'+DC({ic:IC.paw,title:L('clay'),aside:add!=null?'+'+money(add):'',desc:L('clay_d',v),sel:!!f.clay,box:true,cls:'cff-check'+(f.clay?' on':''),attrs:'data-cfk="clay"'})+'</div>'; } });
      h+='</div>';
      primary='<button type="button" class="cff-primary" data-cfh="next">'+L('toreview')+'</button>';
    }else if(step===3){
      var L2=lines(f), Tt=total(L2), o=f.owner||{};
      var rowr=function(lbl,val,goStep,id){ return '<div class="cff-rrow"><span class="cff-rl">'+lbl+'</span><span class="cff-rv">'+val+'</span>'+(goStep?'<button type="button" class="cff-edit" data-cfe="'+goStep+'" aria-label="'+esc(L('change')+' · '+lbl)+'">'+L('change')+'</button>':'<span></span>')+'</div>'; };
      h+='<h1>'+L('review')+'</h1><p class="cff-lead">'+L('review_l')+'</p><div class="cff-review">'
        +rowr(L('r_you'),esc(o.name||'')+'<small>'+esc([o.address,o.city,((o.state||'')+' '+(o.zip||'')).trim()].filter(Boolean).join(', '))+'</small>',1)
        +rowr(L('r_pet'),esc(nm)+(f.pet&&f.pet.species?' · '+esc(L(f.pet.species)||f.pet.species):''),1)
        +rowr(L('r_care'),careName(f.care,nm),2)
        +(f.care==='private'?rowr(L('r_urn'),esc(urnLabel(f.urn)),2):'')
        +(f.care!=='hold'?rowr(L('r_keep'),(f.clay||f.care==='private')?L('r_clay'):L('r_none'),2):'')
        +'</div>';
      if(L2.length&&PRICES) h+='<div class="cff-sum"><div class="cff-sumt">'+L('fees')+'</div><table class="cff-fees">'+L2.map(function(l){ return '<tr><td>'+esc(L(l.k))+'</td><td>'+(l.amount!=null?money(l.amount):'—')+'</td></tr>'; }).join('')+(Tt!=null?'<tr class="t"><td>'+L('totalw')+'</td><td>'+money(Tt)+'</td></tr>':'')+'</table></div>';
      if(f.care==='hold') h+='<div class="cff-note">'+L('hold_fee')+'</div>';
      primary='<button type="button" class="cff-primary" data-cfh="next">'+L('tosign')+'</button>';
    }else if(step===4){
      h+='<h1>'+(f.kind==='died'?L('sign_t'):L('consent_t'))+'</h1>';
      if(f.kind!=='died') h+='<p class="cff-consent">'+esc(CONSENT[lang])+'</p>'; else h+='<p class="cff-lead">'+L('sign_l',v)+'</p>';
      h+=field('cffSignName',L('name'),f.owner.sign_name!=null?f.owner.sign_name:f.owner.name,'autocomplete="name"')
        +'<div class="cff-sigwrap"><div class="cff-sigl">'+L('signhere')+' <button type="button" class="cff-clear" data-cfh="clear-owner">'+L('clear')+'</button></div><div class="cff-sigbox"><canvas class="cff-sig" id="cffSigOwner" aria-label="'+esc(L('signhere'))+'"></canvas><span class="cff-x" aria-hidden="true">×</span></div><div class="cff-sigd">'+esc(day(new Date(),lang))+'</div></div>';
      primary='<button type="button" class="cff-primary" data-cfh="sign">'+L('signbtn')+'</button>';
    }else if(step===5){
      h+='<div class="cff-thanks"><h1 class="cff-big">'+L('thanks')+'</h1><p class="cff-lead">'+L('handback',{pet:esc(nm)})+'</p></div>';
      primary='<button type="button" class="cff-primary" data-cfh="staff">Staff: witness the signature</button>';
    }else if(step===6){
      h+='<h1>Witness</h1><p class="cff-lead">'+esc(f.owner_sig&&f.owner_sig.name||f.owner.name||'The owner')+' signed for '+esc(nm)+(f.lang==='es'?' (in Spanish)':'')+'. Sign as the witness to the owner’s consent.</p>'
        +'<div class="cff-sum"><div class="cff-sumt">'+esc(summary(f))+'</div></div>'
        +'<div class="cff-sigwrap"><div class="cff-sigl">'+esc(who())+' <button type="button" class="cff-clear" data-cfh="clear-witness">Clear</button></div><div class="cff-sigbox"><canvas class="cff-sig" id="cffSigWitness" aria-label="Witness signature pad"></canvas><span class="cff-x" aria-hidden="true">×</span></div><div class="cff-sigd">'+esc(day(new Date()))+'</div></div>';
      primary='<button type="button" class="cff-primary" data-cfh="witness">Save the signed form</button>';
    }
    if(open.err) h+='<div class="cff-err" role="alert">'+esc(typeof open.err==='object'?L(open.err.k,open.err.v):open.err)+'</div>';
    h+='</main><footer class="cff-bar">'+primary+'</footer></div>';
    var keep=document.activeElement&&w.contains(document.activeElement)&&document.activeElement.id;
    w.className='cf-family-sheet open'; w.innerHTML=h;
    if(keep){ var k=document.getElementById(keep); if(k&&k.focus) k.focus({preventScroll:true}); }
    pad('cffSigOwner','sigOwner'); pad('cffSigWitness','sigWitness');
  }
  function readFields(){ var f=open.f, v=function(id){ var e=document.getElementById(id); return e?String(e.value||'').trim():null; };
    if(document.getElementById('cffOwner')){ f.owner.name=v('cffOwner'); f.owner.address=v('cffAddr'); f.owner.city=v('cffCity'); f.owner.state=(v('cffState')||'').toUpperCase(); f.owner.zip=v('cffZip'); f.pet.name=v('cffPet')||f.pet.name; }
    if(document.getElementById('cffSignName')) f.owner.sign_name=v('cffSignName'); }
  function E(k,v){ return {k:k,v:v}; }
  function go(step,dir){ open.err=''; open.step=step; open.dir=dir; paintFamily(); var b=document.getElementById('cfFamily'); if(b) b.scrollTop=0; }
  /* signature pads: smooth strokes whose width follows the hand (Apple Pencil pressure, or slower = thicker for a finger) */
  function pad(id,key,store){ var c=document.getElementById(id); if(!c) return; var r=c.getBoundingClientRect(), dpr=Math.max(1,window.devicePixelRatio||1);
    c.width=Math.round(r.width*dpr); c.height=Math.round(r.height*dpr); var x=c.getContext('2d'); x.scale(dpr,dpr);
    var H=store||open, S=H[key]=H[key]||[]; draw(x,S,r.width,r.height,1); var cur=null, last=null;
    function at(e){ var b=c.getBoundingClientRect(), px=Math.round((e.clientX-b.left)*10)/10, py=Math.round((e.clientY-b.top)*10)/10, now=performance.now(), w;
      if(e.pointerType==='pen'&&e.pressure>0) w=1.1+e.pressure*3.2;
      else { var sp=last?Math.hypot(px-last[0],py-last[1])/Math.max(1,now-last[3]):0; w=Math.max(1.5,Math.min(3.6,3.6-sp*1.4)); if(last) w=last[2]*0.6+w*0.4; }
      var pt=[px,py,Math.round(w*100)/100,now]; last=pt; return pt; }
    c.onpointerdown=function(e){ e.preventDefault(); if(open&&open.err&&open.err.k==='e_sig'){ open.err=''; var er=document.querySelector('#cfFamily .cff-err'); if(er) er.remove(); } try{ c.setPointerCapture(e.pointerId); }catch(_){} last=null; cur=[at(e)]; S.push(cur); draw(x,S,r.width,r.height,1); };
    c.onpointermove=function(e){ if(!cur) return; e.preventDefault(); var ev=e.getCoalescedEvents?e.getCoalescedEvents():[e]; (ev.length?ev:[e]).forEach(function(q){ cur.push(at(q)); }); draw(x,S,r.width,r.height,1); };
    c.onpointerup=c.onpointercancel=function(){ cur=null; };
    c.dataset.w=r.width; c.dataset.h=r.height; }
  function draw(x,S,w,h,k){ x.clearRect(0,0,w,h); x.lineCap='round'; x.lineJoin='round'; x.strokeStyle='#14181F';
    S.forEach(function(s){ if(s.length===1){ x.beginPath(); x.arc(s[0][0],s[0][1],(s[0][2]||2.4)/2,0,Math.PI*2); x.fillStyle='#14181F'; x.fill(); return; }
      for(var i=1;i<s.length;i++){ var a=s[i-1], b=s[i], m0=i>1?[(s[i-2][0]+a[0])/2,(s[i-2][1]+a[1])/2]:[a[0],a[1]], m1=[(a[0]+b[0])/2,(a[1]+b[1])/2];
        x.beginPath(); x.lineWidth=((a[2]||2.4)+(b[2]||2.4))/2; x.moveTo(m0[0],m0[1]); x.quadraticCurveTo(a[0],a[1],m1[0],m1[1]); x.stroke(); }
      var e=s[s.length-1], pv=s[s.length-2]; x.beginPath(); x.lineWidth=e[2]||2.4; x.moveTo((pv[0]+e[0])/2,(pv[1]+e[1])/2); x.lineTo(e[0],e[1]); x.stroke(); }); }
  function inked(key,store){ var H=store||open, S=H&&H[key]||[], n=0; S.forEach(function(s){ n+=s.length; }); return n>=8; }
  function png(key,id,store){ var c=document.getElementById(id); var S=(store||open)[key]||[]; var w=+(c&&c.dataset.w)||600, h=+(c&&c.dataset.h)||180;
    var o=document.createElement('canvas'), k=Math.min(1,640/w); o.width=Math.round(w*k); o.height=Math.round(h*k); var x=o.getContext('2d'); x.scale(k,k); draw(x,S,w,h,k);
    return o.toDataURL('image/png'); }
  function next(){ var f=open.f; readFields(); open.err='';
    if(open.step===1){ if(!f.owner.name){ open.err=E('e_name'); paintFamily(); focus('cffOwner'); return; }
      if(!f.owner.address||!f.owner.city||!f.owner.zip){ open.err=E('e_addr',{pet:f.pet.name||pet(byId(open.pid))}); paintFamily(); focus(!f.owner.address?'cffAddr':!f.owner.city?'cffCity':'cffZip'); return; } }
    if(open.step===2){ if(!f.care){ open.err=E('e_one'); paintFamily(); return; } if(f.care==='private'&&!f.urn){ open.err=E('e_urn'); paintFamily(); var u=document.querySelector('[data-cfu]'); if(u) u.focus(); return; } }
    go(open.step+1,1); }
  function focus(id){ var e=document.getElementById(id); if(e) e.focus(); }
  function signOwner(){ var f=open.f; readFields(); open.err='';
    if(!f.owner.sign_name){ open.err=E('e_sname'); paintFamily(); focus('cffSignName'); return; }
    if(!inked('sigOwner')){ open.err=E('e_sig'); paintFamily(); return; }
    f.owner_sig={name:f.owner.sign_name,at:new Date().toISOString(),png:png('sigOwner','cffSigOwner')};
    f.lang=lang; f.lines=lines(f); f.total=total(f.lines); f.consent_text=f.kind==='died'?null:CONSENT[lang]; f.consent_text_en=f.kind==='died'?null:CONSENT.en; go(5,1); }
  function signWitness(){ var p=byId(open.pid), f=open.f; open.err='';
    if(!inked('sigWitness')){ open.err='Please sign as the witness.'; paintFamily(); return; }
    f.witness={name:who(),uid:uid(),at:new Date().toISOString(),png:png('sigWitness','cffSigWitness')};
    f.status='signed'; f.signed_at=f.witness.at; delete f.owner.sign_name;
    var done=JSON.parse(JSON.stringify(f));
    write(p,done).then(function(ok){ if(!ok){ open.err='Couldn’t save. Check the connection and tap Save again.'; open.f.status='family'; paintFamily(); return; }
      seen[p.id]=done.id+':signed'; try{ if(window.fvDocs&&fvDocs.fileEnding) fvDocs.fileEnding(p,done); }catch(e){ console.warn('[aftercare] pdf',e); } closeFamily(); try{ notify('Form signed',esc(done.pet&&done.pet.name||pet(p))+' · '+esc(summary(done)),{icon:'info',color:'#8A82A8'}); }catch(_){} }); }
  /* n125 · Aa text size for the family (Standard / Large / Extra large); resets when the family form closes */
  window.fvTextSize=function(lg){ var cur=window.__cffTS||'s', es=lg==='es', L3=es?['Normal','Grande','Muy grande']:['Standard','Large','Extra large'];
    return '<div class="cff-ts" role="group" aria-label="'+(es?'Tamaño del texto':'Text size')+'">'+['s','l','xl'].map(function(k,i){ return '<button type="button" data-cfts="'+k+'" aria-pressed="'+(cur===k)+'" aria-label="'+L3[i]+'">A</button>'; }).join('')+'</div>'; };
  window.fvApplyTS=function(){ var w=document.getElementById('cfFamily'); if(!w) return; var k=window.__cffTS||'s'; if(k==='s') w.removeAttribute('data-ts'); else w.setAttribute('data-ts',k);
    [].forEach.call(w.querySelectorAll('[data-cfts]'),function(b){ b.setAttribute('aria-pressed',String(b.dataset.cfts===k)); }); };
  document.addEventListener('click',function(e){ var b=e.target&&e.target.closest&&e.target.closest('#cfFamily [data-cfts]'); if(!b) return; window.__cffTS=b.dataset.cfts; window.fvApplyTS(); },true);
  function closeFamily(){ open=null; lang='en'; window.__cffTS='s'; var tw=document.getElementById('cfFamily'); if(tw) tw.removeAttribute('data-ts'); document.body.classList.remove('cf-family-on'); var w=document.getElementById('cfFamily'); if(w){ w.className='cf-family-sheet'; w.innerHTML=''; } renderQueue(); }

  /* staff leave: press and hold "Staff" for 1.2 s (the family can't leave by a stray tap); answers stay on this iPad for Resume */
  var holdT=null, drafts={};
  document.addEventListener('pointerdown',function(e){ var b=e.target&&e.target.closest&&e.target.closest('[data-cfh="hold"]'); if(!b) return; b.classList.add('holding');
    holdT=setTimeout(function(){ if(open){ readFields(); drafts[open.pid]={f:open.f,step:Math.min(open.step,STEPS),lang:lang}; } closeFamily(); },1200); },true);
  ['pointerup','pointercancel','pointerleave'].forEach(function(t){ document.addEventListener(t,function(){ clearTimeout(holdT); var b=document.querySelector('[data-cfh="hold"].holding'); if(b) b.classList.remove('holding'); },true); });

  /* ---------- printable copy (Print · PDF): laid out like the paper form ---------- */
  function printCopy(p,html){ var f=p&&p.consentForm; if(!f||f.status!=='signed') return;
    if(!html&&window.fvDocs&&fvDocs.docForForm){ var d=fvDocs.docForForm(p,f.id); if(d){ fvDocs.view(p,d); return; } } var L2=f.lines||lines(f), Tt=f.total!=null?f.total:total(L2), o=f.owner||{};
    function box(on){ return '<span class="cpb">'+(on?'✓':'')+'</span>'; }
    var h='<div class="cp"><div class="cp-head"><img src="assets/img/logo-light.png" alt=""><div><b>VCA Shoreline Veterinary Referral &amp; Emergency Center</b><br>895 Bridgeport Ave, Shelton, CT 06484 · 203-929-8600</div></div>'
      +'<h1>Pet aftercare'+(f.kind==='died'?'':' and euthanasia consent')+'</h1><div class="cp-sub">Pet aftercare services and memorial center · Final Gift · Visit '+esc(p.hid||'')+(f.lang==='es'?' · Signed in Spanish':'')+'</div>'
      +'<table class="cp-t"><tr><td>Owner</td><td>'+esc(o.name||'')+'</td></tr><tr><td>Address</td><td>'+esc([o.address,o.city,(o.state||'')+' '+(o.zip||'')].filter(function(x){ return String(x||'').trim(); }).join(', '))+'</td></tr>'
      +'<tr><td>Pet</td><td>'+esc(f.pet&&f.pet.name||'')+' · '+esc(f.pet&&f.pet.species||'')+'</td></tr></table>'
      +'<h2>Care of body</h2><div class="cp-care">'+['private','communal','release','hold'].map(function(k){ return '<div>'+box(f.care===k)+careLabel(k)+(k==='private'&&f.care==='private'&&f.urn?' — urn: '+esc(urnLabel(f.urn)):'')+'</div>'; }).join('')
      +'<div>'+box(f.clay||f.care==='private')+'Clay paw print'+(f.care==='private'?' (included)':'')+'</div></div>'
      +(f.care==='hold'?'<p class="cp-note">We will hold the pet for 7 days from this date. If VCA Shoreline is not told of a decision within 7 days, a communal cremation is charged and the remains are released to Final Gift.</p>':'')
      +(f.consent_text?'<h2>Euthanasia</h2><p class="cp-consent">'+esc(f.consent_text)+'</p>'+(f.lang==='es'&&f.consent_text_en?'<p class="cp-consent en"><b>English wording (for the record):</b> '+esc(f.consent_text_en)+'</p>':''):'')
      +'<div class="cp-sigs"><div><img src="'+esc(f.owner_sig&&f.owner_sig.png||'')+'" alt="Owner signature"><div class="cp-line">Signature · '+esc(f.owner_sig&&f.owner_sig.name||'')+' · '+esc(new Date(f.owner_sig&&f.owner_sig.at||f.signed_at).toLocaleString('en-US'))+'</div></div>'
      +'<div><img src="'+esc(f.witness&&f.witness.png||'')+'" alt="Witness signature"><div class="cp-line">Witness to pet owner’s consent · '+esc(f.witness&&f.witness.name||'')+' · '+esc(new Date(f.signed_at).toLocaleString('en-US'))+'</div></div></div>'
      +(L2.length?'<h2>Fees (staff copy)</h2><table class="cp-fees">'+L2.map(function(l){ return '<tr><td>'+esc(l.label)+'</td><td>'+esc(l.code?'Code #'+l.code:'')+'</td><td>'+(l.amount!=null?money(l.amount):'—')+'</td></tr>'; }).join('')+(Tt!=null?'<tr class="t"><td>Total</td><td></td><td>'+money(Tt)+'</td></tr>':'')+'</table>':'')
      +'<div class="cp-foot">Sent by '+esc(f.requested&&f.requested.by||'')+' · '+esc(new Date(f.requested&&f.requested.at).toLocaleString('en-US'))+' · Pravix Flow</div></div>';
    var w=document.getElementById('cfPrint'); if(!w){ w=document.createElement('div'); w.id='cfPrint'; document.body.appendChild(w); }
    w.innerHTML=h; document.body.classList.add('cf-printing');
    var done=function(){ document.body.classList.remove('cf-printing'); window.removeEventListener('afterprint',done); };
    window.addEventListener('afterprint',done); setTimeout(function(){ try{ window.print(); }catch(e){} setTimeout(done,1500); },120); }

  /* ---------- clicks ---------- */
  document.addEventListener('click',function(e){ var t=e.target; if(!t||!t.closest) return;
    var a=t.closest('[data-cfa]'); if(a){ var c=a.closest('.cfq-card'), p=c?byId(c.dataset.pid):null, w=a.dataset.cfa;
      if(w==='family'&&p){ var d=drafts[p.id]; if(d&&p.consentForm&&d.f.id===p.consentForm.id){ lang=d.lang||'en'; open={pid:p.id,step:d.step,f:d.f,err:'',dir:0}; document.body.classList.add('cf-family-on'); paintFamily(); } else startFamily(p); }
      else if(w==='cancel'&&p) cancel(p);
      else if(w==='print'&&p) printCopy(p);
      else if(w==='prices') pricesSheet();
      else if(w==='prices-close'){ var s=document.getElementById('cfPrices'); if(s){ s.className='cfp-scrim'; s.innerHTML=''; } }
      else if(w==='prices-save') savePrices();
      return; }
    if(!open) return; var f=open.f;
    var lg=t.closest('[data-cfl]'); if(lg){ readFields(); lang=lg.dataset.cfl; paintFamily(); var q0=document.querySelector('[data-cfl="'+lang+'"]'); if(q0) q0.focus(); return; }
    var ed=t.closest('[data-cfe]'); if(ed){ go(+ed.dataset.cfe,-1); return; }
    var h=t.closest('[data-cfh]'); if(h){ var x=h.dataset.cfh;
      if(x==='next') next(); else if(x==='back'){ readFields(); go(Math.max(1,open.step-1),-1); }
      else if(x==='sign') signOwner(); else if(x==='staff') go(6,1); else if(x==='witness') signWitness();
      else if(x==='clear-owner'){ open.sigOwner=[]; paintFamily(); } else if(x==='clear-witness'){ open.sigWitness=[]; paintFamily(); }
      return; }
    var s=t.closest('[data-cfs]'); if(s){ readFields(); f.pet.species=s.dataset.cfs; paintFamily(); return; }
    var cc=t.closest('[data-cfc]'); if(cc){ f.care=cc.dataset.cfc; if(f.care==='private'||f.care==='hold') f.clay=false; if(f.care!=='private') f.urn=null; open.err=''; paintFamily(); var q=document.querySelector('[data-cfc="'+f.care+'"]'); if(q) q.focus({preventScroll:true}); return; }
    var u=t.closest('[data-cfu]'); if(u){ f.urn=u.dataset.cfu; open.err=''; var sx=(document.querySelector('.cff-urns')||{}).scrollLeft||0; paintFamily(); var ur=document.querySelector('.cff-urns'); if(ur) ur.scrollLeft=sx; var q2=document.querySelector('[data-cfu="'+f.urn+'"]'); if(q2) q2.focus({preventScroll:true}); return; }
    var k=t.closest('[data-cfk]'); if(k){ f.clay=!f.clay; paintFamily(); var q3=document.querySelector('[data-cfk]'); if(q3) q3.focus({preventScroll:true}); return; }
  });

  /* ---------- the doctor hears about it: requests and signatures, on every staff screen ---------- */
  var seen={}, seeded=false;
  setInterval(function(){ if(LOBBY||typeof PATIENTS==='undefined') return; try{
    (PATIENTS||[]).forEach(function(p){ var f=p&&p.consentForm; if(!f) return; var k=f.id+':'+f.status, was=seen[p.id]; seen[p.id]=k; if(!seeded||was===k) return;
      if(f.status==='signed'){ var ended=(typeof isCompleted==='function')&&isCompleted(p);
        notifyAct('Form signed',esc(f.pet&&f.pet.name||pet(p))+' · '+esc(summary(f)),ended?null:(f.kind==='died'?'Record death':'Record euthanasia'),function(){ if(window.fvEndings&&fvEndings.openSigned) fvEndings.openSigned(byId(p.id)); },{dur:15000}); }
      else if(f.status==='requested'&&(!f.requested||f.requested.uid!==uid())) notifyAct('Form for reception',esc(pet(p))+' · sent by '+esc(f.requested&&f.requested.by||''),'Open',function(){ switchView('consent'); },{dur:9000}); });
    seeded=true; badge(); var v=document.getElementById('view-consent'); if(v&&!v.classList.contains('hidden')&&!open) renderQueue(); }catch(e){} },2000);

  seg(); section(); badge(); loadPrices();
  window.fvNotifyAct=notifyAct;
  window.fvSigPad={pad:function(id,key,store){ pad(id,key,store); },png:function(key,id,store){ return png(key,id,store); },inked:function(key,store){ return inked(key,store); },draw:draw};
  window.fvConsentRepaint=function(){ repaint(); badge(); };
  window.fvConsent={consentText:function(l){ return CONSENT[l]||CONSENT.en; },send:send,cancel:cancel,active:active,summary:summary,careLabel:careLabel,urnLabel:urnLabel,lines:lines,total:total,progress:progress,
    setPrices:function(d){ PRICES=d; repaint(); },open:function(p){ startFamily(p); },print:printCopy,URN_IMG:URN_IMG,state:function(){ return open; },lang:function(){ return lang; }};
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,16731)}

/* script */

/* ===== DOCUMENTS n122 (Oct 13 2026) — Pravix Forms inside Flow =====
   Daniel: "Build it" (the Pravix Forms prototype). Staff always go into the room with the iPad.
   · The patient drawer gets a Documents section: signed PDFs saved on the visit, the body tag, forms out with reception,
     and "Send a form" for any form the hospital has mapped in Pravix Forms (shoreline.pravix.app/forms).
   · Reception's Consent forms tab lists those forms too; "Start with the family" opens the family's iPad screens:
     read the form (already filled from the visit), answer what it asks, sign; the staff member in the room witnesses.
   · The signed copy is the hospital's own PDF, filled and locked, re-opened to check it, fingerprinted (SHA-256) and saved in
     visit_docs (staff only; never in the tracker or the waiting room). The euthanasia & aftercare form does the same when a
     mapped "Other ending" template exists; without one it keeps today's printable copy.
   · Viewer (with the fingerprint check), Print, Download, and Make a packet: documents in order, one bookmark each,
     contact details or fees blacked out by redrawing those pages (the text is removed, not covered).
   · The PDF work runs in this browser (forms/lib/pvx-pdf.js: pdf-lib + pdf.js today, PdfCraft's engine later). */
try{(function(){
  if(typeof fillDrawer!=='function'||typeof renderDisposition!=='function') return;
  var LIB='/forms/lib/', LV='20261013n';   /* n126: verify codes on signed copies */
  function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function who(){ try{ return (typeof CURRENT_USER!=='undefined'&&CURRENT_USER)?String(CURRENT_USER):'Staff'; }catch(e){ return 'Staff'; } }
  function uid(){ try{ return (AUTH&&AUTH.currentUser&&AUTH.currentUser.uid)||null; }catch(e){ return null; } }
  function T(){ try{ return TENANT_ID||'shoreline'; }catch(e){ return 'shoreline'; } }
  function db(){ try{ return (typeof DB!=='undefined'&&DB)?DB:null; }catch(e){ return null; } }
  function byId(id){ try{ return PATIENTS.find(function(x){ return String(x.id)===String(id); })||null; }catch(e){ return null; } }
  function cur(){ try{ return PATIENTS.find(function(x){ return x.id===activePatient; })||null; }catch(e){ return null; } }
  function pet(p){ try{ return dispFirstName(p); }catch(e){ return p&&p.name||'the pet'; } }
  function hm(iso){ try{ return fmtTime(new Date(iso)); }catch(e){ return ''; } }
  function note(t,s,o){ try{ notify(t,s,Object.assign({icon:'info',color:'#3E8FA5'},o||{})); }catch(e){} }
  function noteAct(t,s,a,fn,o){ if(window.fvNotifyAct) fvNotifyAct(t,s,a,fn,Object.assign({color:'#3E8FA5'},o||{})); else note(t,s,o); }
  var IC={doc:'<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M10 13h6M10 17h6"/>',tag:'<path d="M3 12l9-9h9v9l-9 9z"/><circle cx="16" cy="8" r="1.6"/>',send:'<path d="M9 4h6l1 2h3v15H5V6h3z"/><path d="M9 12l2 2 4-4"/>',plus:'<path d="M12 5v14M5 12h14"/>',chev:'<path d="M9 6l6 6-6 6"/>',up:'<path d="M6 15l6-6 6 6"/>',down:'<path d="M6 9l6 6 6-6"/>',shield:'<path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/>',warn:'<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17h.01"/>',ipad:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M11 18h2"/>',dl:'<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/>'};
  function svg(n){ return '<svg viewBox="0 0 24 24" aria-hidden="true">'+IC[n]+'</svg>'; }

  /* ---------- the PDF libraries, loaded the first time they're needed ---------- */
  var libP=null;
  function load(src){ return new Promise(function(ok,bad){ var s=document.createElement('script'); s.src=src; s.onload=ok; s.onerror=function(){ bad(new Error('Could not load '+src)); }; document.head.appendChild(s); }); }
  function lib(){ if(libP) return libP; libP=(window.PvxPdf?Promise.resolve():load(LIB+'pvx-pdf.js?v='+LV)).then(function(){ return window.PvxForms?null:load(LIB+'pvx-forms.js?v='+LV); }).then(function(){ return PvxPdf.ready(); });
    libP.catch(function(){ libP=null; }); return libP; }

  /* ---------- templates (Pravix Forms) ---------- */
  var TPL={list:null,at:0,p:null};
  function templates(force){ if(!force&&TPL.list&&Date.now()-TPL.at<5*60000) return Promise.resolve(TPL.list); if(TPL.p&&!force) return TPL.p; var D=db(); if(!D) return Promise.resolve([]);
    TPL.p=D.collection('form_templates').where('tenant_id','==',T()).get().then(function(s){ TPL.list=s.docs.map(function(d){ return Object.assign({id:d.id},d.data()); }).filter(function(t){ return t.status==='ready'; })
      .sort(function(a,b){ return String(b.updated_at||'').localeCompare(String(a.updated_at||'')); }); TPL.at=Date.now(); TPL.p=null; return TPL.list; })
      .catch(function(e){ console.warn('[docs] templates',e); TPL.p=null; return TPL.list||[]; });
    return TPL.p; }
  function endingTemplate(kind){ return templates().then(function(L){ return L.filter(function(t){ return t.purpose==='ending'&&(t.kind||'euthanasia')===(kind==='died'?'died':'euthanasia'); })[0]||null; }); }

  /* ---------- documents on a visit ---------- */
  var DOCS={};
  function loadDocs(p,force){ var k=String(p.id), c=DOCS[k]; if(c&&!force&&(c.list||c.p)) return c.p||Promise.resolve(c.list); var D=db(); if(!D) return Promise.resolve([]);
    c=DOCS[k]=c||{list:null}; c.p=D.collection('visit_docs').where('visit_id','==',k).where('tenant_id','==',T()).get().then(function(s){
      c.list=s.docs.map(function(d){ return Object.assign({id:d.id},d.data()); }).filter(function(m){ return !m.tenant_id||m.tenant_id===T(); }).sort(function(a,b){ return String(b.created_at||'').localeCompare(String(a.created_at||'')); });
      c.p=null; return c.list; }).catch(function(e){ console.warn('[docs] list',e); c.p=null; c.err=true; return c.list||[]; });
    return c.p; }
  function docsOf(p){ var c=p&&DOCS[String(p.id)]; return (c&&c.list)||[]; }
  function docForForm(p,formId){ return docsOf(p).filter(function(d){ return d.form_id&&d.form_id===formId; })[0]||null; }

  /* ---------- forms out with reception (form_requests) ---------- */
  var REQ=[], reqUnsub=null, reqSeen={};
  function listen(){ var D=db(); if(!D||reqUnsub) return;
    try{ reqUnsub=D.collection('form_requests').where('tenant_id','==',T()).where('status','in',['requested','family']).onSnapshot(function(s){
      var before=REQ.map(function(r){ return r.id; }); REQ=s.docs.map(function(d){ return Object.assign({id:d.id},d.data()); });
      REQ.forEach(function(r){ if(before.indexOf(r.id)<0&&!reqSeen[r.id]&&r.status==='requested'&&r.requested&&r.requested.uid!==uid()&&(Date.now()-new Date(r.requested.at))<10*60000){ reqSeen[r.id]=1;
        var p=byId(r.visit_id); noteAct('Form for reception',esc(p?pet(p):'A patient')+' · '+esc(r.template_name||'Form'),'Open',function(){ try{ switchView('consent'); }catch(e){} }); } });
      repaintAll(); },function(e){ console.warn('[docs] requests',e); reqUnsub=null; }); }catch(e){ console.warn('[docs] listen',e); } }
  var tries=0; (function wait(){ if(db()) return listen(); if(++tries<60) setTimeout(wait,500); })();
  function reqsOf(p){ return REQ.filter(function(r){ return String(r.visit_id)===String(p.id); }); }
  function queue(){ return REQ.filter(function(r){ return !!byId(r.visit_id); }).sort(function(a,b){ return new Date(a.requested.at)-new Date(b.requested.at); }); }
  function mins(iso){ return Math.max(0,Math.round((Date.now()-new Date(iso))/60000)); }
  function dur(m){ return m<1?'just now':m<60?m+' min':Math.floor(m/60)+' h '+(m%60)+' min'; }
  function queueCards(G){ var DC=window.fvDCard; return G.map(function(r){ var p=byId(r.visit_id), m=mins(r.requested.at), st=r.status;
      return '<div class="cfq-card fvq-card" data-rid="'+esc(r.id)+'"><div class="cfq-wait'+(m>=15?' long':'')+'"><b>'+esc(dur(m))+'</b><span>'+(st==='family'?'with the family':'waiting')+'</span></div>'
        +'<div class="cfq-main"><div class="cfq-name">'+esc(((p.name||'')+' '+(p.last||'')).trim())+'</div><div class="cfq-meta">'+esc([r.template_name||'Form',p.room&&p.room!=='Lobby'?p.room:'','sent by '+(r.requested.by||'')].filter(Boolean).join(' · '))+'</div></div>'
        +'<div class="cfq-acts"><button type="button" class="cfq-btn quiet" data-fvq="cancel" data-rid="'+esc(r.id)+'">Cancel</button>'
        +(DC?DC({ic:IC.ipad,title:st==='family'?'Resume':'Start with the family',desc:'Opens the family form',arrow:'out',attrs:'data-fvq="family" data-rid="'+esc(r.id)+'"'}):'<button type="button" class="cfq-btn" data-fvq="family" data-rid="'+esc(r.id)+'">Start with the family</button>')+'</div></div>'; }).join(''); }
  function setReq(r,patch){ var D=db(); if(!D) return Promise.reject(new Error('offline')); Object.assign(r,patch); return D.collection('form_requests').doc(r.id).set(patch,{merge:true}); }
  function repaintAll(){ try{ if(window.fvConsentRepaint) fvConsentRepaint(); }catch(e){} var p=cur(); if(p) try{ paintDocs(p); }catch(e){} }

  /* ---------- the drawer: Documents ---------- */
  function mount(){ var m=document.getElementById('docsMount'); if(m) return m; var after=document.getElementById('intakeCardMount')||document.getElementById('recordsMount'); if(!after) return null;
    m=document.createElement('div'); m.id='docsMount'; after.insertAdjacentElement('afterend',m); return m; }
  var fdBase=fillDrawer;
  fillDrawer=function(p){ var r=fdBase.apply(this,arguments); try{ if(p){ paintDocs(p); var k=String(p.id); if(!DOCS[k]||!DOCS[k].list||Date.now()-(DOCS[k].at||0)>60000){ (DOCS[k]=DOCS[k]||{}).at=Date.now(); loadDocs(p,true).then(function(){ var c=cur(); if(c&&c.id===p.id) paintDocs(c); }); } } }catch(e){ console.warn('[docs]',e); } return r; };
  function paintDocs(p){ var m=mount(); if(!m) return; var D=docsOf(p), R=reqsOf(p), F=p.consentForm, e=p.ending, rows=[];
    D.forEach(function(d){ rows.push('<button type="button" class="fvd-item" data-fvd="view" data-doc="'+esc(d.id)+'"><span class="fvd-thumb" aria-hidden="true">'+svg('doc')+'</span><span class="fvd-b"><span class="fvd-t">'+esc(d.title||'Signed form')+'</span><span class="fvd-s">Signed '+esc(hm(d.signed_at||d.created_at))+(d.signed_by?' · '+esc(d.signed_by):'')+(d.witness?' · witnessed':'')+'</span><span class="fvd-ok">'+(d.pages||1)+' page'+((d.pages||1)===1?'':'s')+' · PDF</span></span><span class="fvd-chev" aria-hidden="true">'+svg('chev')+'</span></button>'); });
    if(F&&F.status==='signed'&&!docForForm(p,F.id)) rows.push('<button type="button" class="fvd-item" data-fvd="print-consent"><span class="fvd-thumb" aria-hidden="true">'+svg('doc')+'</span><span class="fvd-b"><span class="fvd-t">'+(F.kind==='died'?'Aftercare form':'Euthanasia &amp; aftercare consent')+'</span><span class="fvd-s">Signed '+esc(hm(F.signed_at))+' · printable copy</span></span><span class="fvd-chev" aria-hidden="true">'+svg('chev')+'</span></button>');
    if(e&&e.aftercare) rows.push('<div class="fvd-item static"><span class="fvd-thumb" aria-hidden="true">'+svg('tag')+'</span><span class="fvd-b"><span class="fvd-t">Body tag · 4 × 6 in</span><span class="fvd-s">'+esc((window.fvEndings&&fvEndings.summary)?fvEndings.summary(e,false):'')+'</span></span><button type="button" class="fvd-mini" data-fvd="tag">Print</button></div>');
    R.forEach(function(r){ rows.push('<div class="fvd-item static pending"><span class="fvd-thumb" aria-hidden="true">'+svg('send')+'</span><span class="fvd-b"><span class="fvd-t">'+esc(r.template_name||'Form')+'</span><span class="fvd-s">'+(r.status==='family'?'With the family':'With reception')+' · sent '+esc(hm(r.requested.at))+'</span></span><button type="button" class="fvd-mini" data-fvd="cancel-req" data-rid="'+esc(r.id)+'">Cancel</button></div>'); });
    var loading=DOCS[String(p.id)]&&DOCS[String(p.id)].p&&!D.length;
    var h='<div class="fvd"><div class="fvd-head"><p class="sect-title">Documents'+(rows.length?' · '+rows.length:'')+'</p>'+((D.length||(e&&e.aftercare))?'<button type="button" class="fvd-link" data-fvd="packet">Make a packet…</button>':'')+'</div>'
      +(rows.length?'<div class="fvd-list">'+rows.join('')+'</div>':(loading?'<div class="fvd-empty">Loading…</div>':''))
      +(isCompleted(p)?'':'<button type="button" class="fvd-send" data-fvd="send">'+svg('plus')+'Send a form…</button>')+'</div>';
    if(m.innerHTML!==h) m.innerHTML=h; }

  /* ---------- sheets (the same sheet as the ending: centered on a computer, from the bottom on a phone) ---------- */
  var sheet=null;
  var backPend=null;   /* PVX-N211: on iPhone the drawer steps aside for this sheet and comes back after it */
  function openSheet(html,cls,label){ var bk=(sheet&&sheet.back)||backPend; if(sheet) sheet.back=null; closeSheet(); backPend=null; if(!bk&&window.pvxSheetBack) bk=pvxSheetBack(); var s=document.createElement('div'); s.id='fvdSheet'; s.className='end-sheet open';
    s.innerHTML='<div class="es-scrim" data-fvd="close"></div><div class="es-panel '+(cls||'')+'" role="dialog" aria-modal="true" aria-label="'+esc(label||'')+'">'+html+'</div>';
    document.body.appendChild(s); sheet={el:s,last:document.activeElement,back:bk}; requestAnimationFrame(function(){ s.classList.add('shown'); var f=s.querySelector('[data-autofocus]')||s.querySelector('.es-panel button:not([data-fvd="close"])'); if(f) f.focus({preventScroll:true}); }); return s; }
  function closeSheet(){ if(!sheet) return; var s=sheet.el, l=sheet.last, bk=sheet.back; sheet=null; s.remove();
    if(bk){ backPend=bk; setTimeout(function(){ if(backPend===bk&&!sheet){ backPend=null; if(window.pvxSheetReturn) pvxSheetReturn(bk); } },0); return; }
    try{ if(l&&document.contains(l)) l.focus({preventScroll:true}); }catch(e){} }
  function bar(title,right){ return '<header class="es-bar"><button type="button" class="es-cancel" data-fvd="close">'+(right?'Cancel':'Close')+'</button><h2>'+esc(title)+'</h2><span class="es-bar-r"></span></header>'; }
  document.addEventListener('keydown',function(e){ if(sheet&&e.key==='Escape'){ e.stopPropagation(); e.preventDefault(); closeSheet(); } },true);

  /* Send a form */
  var send=null;
  function openSend(p){ send={pid:p.id,tid:null,ans:{}};
    openSheet(bar('Send a form for '+pet(p),true)+'<div class="es-body"><div class="es-sec"><div class="es-text">Loading hospital forms…</div></div></div>','','Send a form');
    templates(true).then(function(){ paintSend(); }); }
  function paintSend(){ if(!send||!sheet) return; var p=byId(send.pid); if(!p){ closeSheet(); return; }
    var L=(TPL.list||[]).filter(function(t){ return t.purpose!=='ending'; }), out=reqsOf(p).map(function(r){ return r.template_id; }), done=docsOf(p).map(function(d){ return d.template_id; });
    var h=bar('Send a form for '+pet(p),true)+'<div class="es-body">';
    if(!L.length) h+='<div class="es-sec"><div class="es-group es-text"><b>No forms are ready yet.</b><br>Map your hospital’s PDFs in Pravix Forms, then publish them to Flow.</div></div>';
    else{ h+='<div class="es-sec"><div class="es-h" id="fvdFormsH">Hospital forms</div><div class="es-group" role="radiogroup" aria-labelledby="fvdFormsH">';
      L.forEach(function(t){ var on=send.tid===t.id, isOut=out.indexOf(t.id)>-1, isDone=done.indexOf(t.id)>-1, pages=(t.file&&t.file.pages||[]).length;
        h+='<button type="button" class="es-row fvd-pickrow'+(on?' on':'')+'" role="radio" aria-checked="'+on+'" data-fvd="pick" data-tid="'+esc(t.id)+'"'+(isOut?' disabled':'')+'><span class="fvd-th" data-fvd-th="'+esc(t.id)+'" aria-hidden="true"></span><span class="es-rl">'+esc(t.name||'Form')+'<span class="es-rd">'+(isOut?'Already with reception':isDone?'Signed earlier today · send again':pages+' page'+(pages===1?'':'s'))+'</span></span><span class="es-check" aria-hidden="true"></span></button>'; });
      h+='</div></div>';
      var t=L.filter(function(x){ return x.id===send.tid; })[0];
      if(t){ var staffQ=(t.boxes||[]).filter(function(b){ return b.src==='staff.text'; });
        if(staffQ.length){ h+='<div class="es-sec"><div class="es-h">Before you send it</div><div class="es-group">'+staffQ.map(function(b){ return '<label class="es-row es-field"><span class="es-fl">'+esc(b.label&&b.label.en||'Staff answer')+'</span><input type="text" data-fvd-staff="'+esc(b.id)+'" value="'+esc(send.ans[b.id]||'')+'" autocomplete="off"></label>'; }).join('')+'</div></div>'; }
        h+='<div class="es-sec fvd-filled"><div>Filled from '+esc(pet(p))+'’s visit: <b>'+esc([p.owner,p.hid].filter(Boolean).join(' · '))+'</b></div><div class="fvd-sub">Reception takes the iPad into the room with the family.</div></div>'; } }
    h+='</div><footer class="es-foot"><div class="end-hint" id="fvdHint" role="alert" hidden></div><button type="button" class="es-primary fvd-solid" data-fvd="do-send"'+(send.tid?'':' disabled')+'>Send to reception</button></footer>';
    var panel=sheet.el.querySelector('.es-panel'), fk=document.activeElement&&document.activeElement.dataset&&document.activeElement.dataset.tid; panel.innerHTML=h;
    if(fk){ var f=panel.querySelector('[data-tid="'+fk+'"]'); if(f) f.focus(); }
    L.forEach(function(t){ tplThumb(t); }); }
  /* a small picture of each form's first page, so staff pick by sight */
  var THUMB={};
  function tplThumb(t){ var put=function(u){ var e=document.querySelector('#fvdSheet [data-fvd-th="'+t.id+'"]'); if(e&&!e.firstChild){ var i=new Image(); i.src=u; i.alt=''; e.appendChild(i); } };
    var k=t.id+':'+(t.file&&t.file.sha256); if(THUMB[k]){ if(THUMB[k]!==1) put(THUMB[k]); return; } THUMB[k]=1;
    lib().then(function(){ return PvxForms.templateBytes(db(),t); }).then(function(b){ return PvxPdf.renderPage(b,0,0.25); }).then(function(c){ THUMB[k]=c.toDataURL('image/png'); put(THUMB[k]); }).catch(function(){ delete THUMB[k]; }); }
  function doSend(){ var p=byId(send.pid), t=(TPL.list||[]).filter(function(x){ return x.id===send.tid; })[0], D=db(); if(!p||!t||!D||send.busy) return;
    send.busy=true; var btn=document.querySelector('#fvdSheet [data-fvd="do-send"]'); if(btn){ btn.disabled=true; btn.innerHTML='<span class="fvd-spin" aria-hidden="true"></span>Sending…'; }
    var id='fr_'+Date.now().toString(36)+Math.random().toString(36).slice(2,6), r={tenant_id:T(),visit_id:String(p.id),template_id:t.id,template_name:t.name||'Form',status:'requested',
      requested:{at:new Date().toISOString(),by:who(),uid:uid()},pet:{name:pet(p)},owner:{name:p.owner||''},staff_answers:send.ans||{}};
    reqSeen[id]=1; D.collection('form_requests').doc(id).set(r).then(function(){ r.id=id; if(!REQ.some(function(x){ return x.id===id; })) REQ.push(r); closeSheet(); note('Form sent to reception',esc(pet(p))+' · '+esc(r.template_name)); repaintAll(); })
      .catch(function(e){ console.warn('[docs] send',e); send.busy=false; var b2=document.querySelector('#fvdSheet [data-fvd="do-send"]'); if(b2){ b2.disabled=false; b2.textContent='Send to reception'; } var h=document.getElementById('fvdHint'); if(h){ h.textContent='Couldn’t send it. Check the connection and try again.'; h.hidden=false; } }); }
  function cancelReq(id){ var r=REQ.filter(function(x){ return x.id===id; })[0]; if(!r) return; var before={status:r.status};
    setReq(r,{status:'cancelled',cancelled:{at:new Date().toISOString(),by:who()}}).then(function(){ REQ=REQ.filter(function(x){ return x.id!==id; }); repaintAll();
      noteAct('Form cancelled',esc(r.template_name||'Form'),'Undo',function(){ setReq(r,{status:before.status,cancelled:null}).then(function(){ if(!REQ.some(function(x){ return x.id===id; })) REQ.push(r); repaintAll(); }); },{dur:8000}); })
      .catch(function(e){ console.warn('[docs] cancel',e); }); }

  /* ---------- the family's iPad screens for a mapped form ---------- */
  var L2={read:['Please read','Por favor, lea'],read_l:['This is the form you’re signing. Your details are already filled in.','Este es el formulario que va a firmar. Sus datos ya están completados.'],
    ask:['Your answers','Sus respuestas'],ask_l:['Check these and fill in anything missing.','Revíselos y complete lo que falte.'],sign:['Please sign','Por favor, firme'],
    sign_l:['By signing, you agree to the form you just read.','Al firmar, acepta el formulario que acaba de leer.'],name:['Your full name','Su nombre completo'],
    signhere:['Sign with your finger or Apple Pencil','Firme con el dedo o con el Apple Pencil'],clear:['Clear','Borrar'],cont:['Continue','Continuar'],signbtn:['Sign','Firmar'],
    back:['Back','Atrás'],staff:['Staff','Personal'],thanks:['Thank you','Gracias'],care:['We’ll take good care of {pet}.','Cuidaremos muy bien de {pet}.'],
    req:['Please answer this to continue.','Por favor, responda para continuar.'],e_name:['Please type your full name.','Por favor, escriba su nombre completo.'],e_sig:['Please sign in the box.','Por favor, firme en el recuadro.'],
    yes:['Yes','Sí'],loading:['Preparing the form…','Preparando el formulario…'],choose:['Choose one.','Elija una opción.'],
    page:['Page {n} of {t}','Página {n} de {t}'],zin:['Make it bigger','Ampliar'],zout:['Make it smaller','Reducir'],ztip:['Double-tap a page to zoom.','Toque dos veces una página para ampliarla.']};
  var FAM=null;
  function t2(k,v){ var r=(L2[k]||[k,k])[FAM&&FAM.lang==='es'?1:0]; return r.replace(/\{(\w+)\}/g,function(_,n){ return v&&v[n]!=null?v[n]:''; }); }
  function qTitle(q){ var t=q.title||{}; return (FAM.lang==='es'&&t.es)?t.es:(t.en||''); }
  function startFamily(rid){ var r=REQ.filter(function(x){ return x.id===rid; })[0]; if(!r) return; var p=byId(r.visit_id); if(!p) return;
    var aw=document.getElementById('cfFamily'); if(aw&&aw.classList.contains('open')) return;   /* the euthanasia form is open */
    var kept=famDrafts[rid]||null; delete famDrafts[rid];
    FAM=kept||{rid:rid,pid:p.id,step:'read',lang:'en',ans:{},err:'',pages:null,tpl:null,sig:{}};
    if(r.status==='requested') setReq(r,{status:'family',family_at:new Date().toISOString(),family_by:who()}).catch(function(){});
    document.body.classList.add('cf-family-on'); paintFamily();
    lib().then(function(){ return templates(); }).then(function(L){ var tpl=L.filter(function(t){ return t.id===r.template_id; })[0]; if(!tpl) throw new Error('This form is no longer published.');
      FAM.tpl=tpl; var a=FAM.ans; PvxForms.questions(tpl).forEach(function(q){ if(a[q.key]!=null) return;
        if(q.src==='owner.name') a[q.key]=p.owner||''; else if(q.src==='owner.phone') a[q.key]=p.ownerPhone||''; else if(q.src==='family.state') a[q.key]='CT'; });
      Object.keys(r.staff_answers||{}).forEach(function(k){ a[k]=r.staff_answers[k]; });
      return preview(); }).catch(function(e){ console.warn('[docs] family',e); if(FAM){ FAM.err=String(e.message||e); paintFamily(); } }); }
  function preview(){ var p=byId(FAM.pid); return PvxForms.templateBytes(db(),FAM.tpl).then(function(src){ FAM.src=src; return PvxPdf.fill(src,FAM.tpl.boxes,PvxForms.resolve(FAM.tpl,{p:p,answers:FAM.ans,hospital:'VCA Shoreline'}),{}); })
    .then(function(b){ var n=FAM.tpl.file.pages.length, out=[], ch=Promise.resolve(); for(var i=0;i<n;i++)(function(i){ ch=ch.then(function(){ return PvxPdf.renderPage(b,i,1.6); }).then(function(c){ out.push(c.toDataURL('image/jpeg',0.86)); }); })(i);
      return ch.then(function(){ if(!FAM) return; FAM.pages=out; paintFamily(); }); }); }
  function famEl(){ var w=document.getElementById('cfFamily'); if(!w){ w=document.createElement('div'); w.id='cfFamily'; w.setAttribute('role','dialog'); w.setAttribute('aria-modal','true'); document.body.appendChild(w); } return w; }
  function steps(){ var Q=FAM.tpl?PvxForms.questions(FAM.tpl):[]; return Q.length?['read','ask','sign']:['read','sign']; }
  function paintFamily(){ if(!FAM) return; var p=byId(FAM.pid); if(!p){ closeFamily(); return; } readAnswers();
    var w=famEl(), S=steps(), idx=S.indexOf(FAM.step), fam=idx>-1, nm=pet(p), tpl=FAM.tpl, h='<div class="cff" lang="'+FAM.lang+'"><header class="cff-nav"><div class="cff-nav-l">'
      +(fam&&idx>0?'<button type="button" class="cff-back" data-fvd="fback"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg><span>'+t2('back')+'</span></button>':'<img class="cff-logo" src="assets/img/logo-light.png" alt="VCA Shoreline">')+'</div>'
      +'<div class="cff-dots" aria-hidden="'+(!fam)+'">'+(fam?S.map(function(s,i){ return '<span class="'+(i===idx?'on':i<idx?'done':'')+'"></span>'; }).join(''):'')+'</div>'
      +'<div class="cff-nav-r">'+(fam?(window.fvTextSize?fvTextSize(FAM.lang):'')+'<div class="cff-lang" role="group" aria-label="Language / Idioma"><button type="button" lang="en" aria-pressed="'+(FAM.lang==='en')+'" data-fvl="en">English</button><button type="button" lang="es" aria-pressed="'+(FAM.lang==='es')+'" data-fvl="es">Español</button></div><button type="button" class="cff-staff" data-fvd="hold" aria-label="Staff: press and hold to leave the form">'+t2('staff')+'</button>':'')+'</div></header><main class="cff-card">';
    var primary='';
    if(!tpl&&!FAM.err) h+='<h1>'+t2('loading')+'</h1>';
    else if(FAM.step==='read'){ var NP=FAM.pages?FAM.pages.length:0;
      h+='<h1>'+t2('read')+'</h1><p class="cff-lead">'+t2('read_l')+'</p>'+(NP?'<div class="fvf-zoombar"><span>'+t2('ztip')+'</span><button type="button" class="fvf-zbtn" data-fvd="fzoom" aria-pressed="'+!!FAM.zoom+'">'+t2(FAM.zoom?'zout':'zin')+'</button></div>':'')
        +'<div class="fvf-pages'+(FAM.zoom?' zoomed':'')+'">'+(NP?FAM.pages.map(function(u,i){ return '<figure class="fvf-pg">'+(NP>1?'<figcaption>'+t2('page',{n:i+1,t:NP})+'</figcaption>':'')+'<div class="fvf-pz"><img src="'+u+'" alt="'+esc((tpl&&tpl.name||'Form')+' · page '+(i+1))+'" data-fvd-pz="1"></div></figure>'; }).join(''):'<div class="fvf-wait">'+t2('loading')+'</div>')+'</div>';
      primary='<button type="button" class="cff-primary" data-fvd="fnext"'+(FAM.pages?'':' disabled')+'>'+t2('cont')+'</button>'; }
    else if(FAM.step==='ask'){ h+='<h1>'+t2('ask')+'</h1><p class="cff-lead">'+t2('ask_l')+'</p><div class="cff-grid">';
      PvxForms.questions(tpl).forEach(function(q){ var v=FAM.ans[q.key];
        if(q.kind==='text') h+='<label class="cff-field"><span>'+esc(qTitle(q))+(q.required?'':'')+'</span><input data-fvq-k="'+esc(q.key)+'" value="'+esc(v||'')+'"'+(q.src==='family.zip'?' inputmode="numeric"':'')+'></label>';
        else if(q.kind==='check') h+=(window.fvDCard?fvDCard({ic:'',title:esc(qTitle(q)),sel:!!v,box:true,wrap:true,cls:'fvf-noic cff-check'+(v?' on':''),attrs:'data-fvq-c="'+esc(q.key)+'"'}):'');
        else if(q.kind==='choice'){ h+='<div class="cff-field"><span>'+esc(qTitle(q))+'</span><div class="cff-care" role="radiogroup" aria-label="'+esc(qTitle(q))+'">'+q.options.map(function(o){ var on=v===o.id, lab=(FAM.lang==='es'&&o.label.es)?o.label.es:o.label.en; return window.fvDCard?fvDCard({ic:'',title:esc(lab||'—'),sel:on,wrap:true,cls:'fvf-noic cff-opt'+(on?' on':''),attrs:'data-fvq-o="'+esc(q.key)+'" data-opt="'+esc(o.id)+'"'}):''; }).join('')+'</div></div>'; } });
      h+='</div>'; primary='<button type="button" class="cff-primary" data-fvd="fnext">'+t2('cont')+'</button>'; }
    else if(FAM.step==='sign'){ h+='<h1>'+t2('sign')+'</h1><p class="cff-lead">'+t2('sign_l')+'</p><label class="cff-field"><span>'+t2('name')+'</span><input id="fvdSignName" value="'+esc(FAM.signName!=null?FAM.signName:(FAM.ans['owner.name']||p.owner||''))+'" autocomplete="name"></label>'
        +'<div class="cff-sigwrap"><div class="cff-sigl">'+t2('signhere')+' <button type="button" class="cff-clear" data-fvd="fclear">'+t2('clear')+'</button></div><div class="cff-sigbox"><canvas class="cff-sig" id="fvdSigOwner" aria-label="'+esc(t2('signhere'))+'"></canvas><span class="cff-x" aria-hidden="true">×</span></div></div>';
      primary='<button type="button" class="cff-primary" data-fvd="fsign">'+t2('signbtn')+'</button>'; }
    else if(FAM.step==='thanks'){ h+='<div class="cff-thanks"><h1 class="cff-big">'+t2('thanks')+'</h1><p class="cff-lead">'+t2('care',{pet:esc(nm)})+'</p></div>';
      primary='<button type="button" class="cff-primary" data-fvd="'+(needsWitness()?'fwit':'fsave')+'">'+(needsWitness()?'Staff: witness the signature':'Staff: save the signed form')+'</button>'; }
    else if(FAM.step==='witness'){ h+='<h1>Witness</h1><p class="cff-lead">'+esc(FAM.sign.owner.name)+' signed '+esc(tpl.name||'the form')+' for '+esc(nm)+'. Sign as the witness.</p>'
        +'<div class="cff-sigwrap"><div class="cff-sigl">'+esc(who())+' <button type="button" class="cff-clear" data-fvd="fclearw">Clear</button></div><div class="cff-sigbox"><canvas class="cff-sig" id="fvdSigWitness" aria-label="Witness signature pad"></canvas><span class="cff-x" aria-hidden="true">×</span></div></div>';
      primary='<button type="button" class="cff-primary" data-fvd="fsave">Save the signed form</button>'; }
    else if(FAM.step==='saving'){ h+='<div class="cff-thanks"><h1>Saving…</h1><p class="cff-lead">Making the signed PDF and checking it.</p></div>'; }
    if(FAM.err) h+='<div class="cff-err" role="alert">'+esc(FAM.err)+'</div>';
    h+='</main><footer class="cff-bar">'+primary+'</footer></div>';
    var keep=document.activeElement&&w.contains(document.activeElement)&&(document.activeElement.id||document.activeElement.dataset.fvqK);
    w.className='cf-family-sheet open'; w.innerHTML=h;
    if(keep){ var k=document.getElementById(keep)||w.querySelector('[data-fvq-k="'+keep+'"]'); if(k&&k.focus) k.focus({preventScroll:true}); }
    if(window.fvSigPad){ fvSigPad.pad('fvdSigOwner','owner',FAM.sig); fvSigPad.pad('fvdSigWitness','witness',FAM.sig); } }
  function needsWitness(){ return !!(FAM&&FAM.tpl&&(FAM.tpl.boxes||[]).some(function(b){ return b.src==='sign.witness'; })); }
  function readAnswers(){ if(!FAM) return; [].forEach.call(document.querySelectorAll('#cfFamily [data-fvq-k]'),function(i){ FAM.ans[i.dataset.fvqK]=String(i.value||'').trim(); });
    var n=document.getElementById('fvdSignName'); if(n) FAM.signName=String(n.value||'').trim(); }
  function fgo(step){ FAM.err=''; FAM.step=step; paintFamily(); var b=document.getElementById('cfFamily'); if(b) b.scrollTop=0; }
  function fnext(){ readAnswers(); var S=steps(), i=S.indexOf(FAM.step);
    if(FAM.step==='ask'){ var miss=PvxForms.questions(FAM.tpl).filter(function(q){ var v=FAM.ans[q.key]; return q.required&&(v==null||v===''||v===false); })[0];
      if(miss){ FAM.err=t2('req'); paintFamily(); var f=document.querySelector('#cfFamily [data-fvq-k="'+miss.key+'"],#cfFamily [data-fvq-c="'+miss.key+'"],#cfFamily [data-fvq-o="'+miss.key+'"]'); if(f) f.focus(); return; } }
    if(i>-1&&i<S.length-1) fgo(S[i+1]); }
  function fsign(){ readAnswers(); if(!FAM.signName){ FAM.err=t2('e_name'); paintFamily(); var n=document.getElementById('fvdSignName'); if(n) n.focus(); return; }
    if(!window.fvSigPad||!fvSigPad.inked('owner',FAM.sig)){ FAM.err=t2('e_sig'); paintFamily(); return; }
    FAM.sign={owner:{name:FAM.signName,at:new Date().toISOString(),png:fvSigPad.png('owner','fvdSigOwner',FAM.sig)}}; if(FAM.ans['owner.name']==null) FAM.ans['owner.name']=FAM.signName; fgo('thanks'); }
  function fsave(){ var p=byId(FAM.pid), r=REQ.filter(function(x){ return x.id===FAM.rid; })[0];
    if(FAM.step==='witness'){ if(!fvSigPad.inked('witness',FAM.sig)){ FAM.err='Please sign as the witness.'; paintFamily(); return; } FAM.sign.witness={name:who(),uid:uid(),at:new Date().toISOString(),png:fvSigPad.png('witness','fvdSigWitness',FAM.sig)}; }
    var F0=FAM; F0.step='saving'; paintFamily();
    PvxForms.fileSigned(db(),{tpl:F0.tpl,p:p,answers:F0.ans,sign:F0.sign,lang:F0.lang,title:F0.tpl.name,by:who(),tenant:T(),hospital:'VCA Shoreline',request_id:F0.rid}).then(function(meta){
      var k=String(p.id); (DOCS[k]=DOCS[k]||{list:[]}).list=[meta].concat((DOCS[k].list||[]).filter(function(d){ return d.id!==meta.id; }));
      return (r?setReq(r,{status:'signed',signed_at:meta.signed_at,doc_id:meta.id,sha256:meta.sha256}):Promise.resolve()).then(function(){ REQ=REQ.filter(function(x){ return x.id!==F0.rid; });
        FAM=null; closeFamily(); note('Form signed',esc(pet(p))+' · '+esc(meta.title)+' · saved as a PDF on the visit'); repaintAll(); }); })
    .catch(function(e){ console.warn('[docs] save',e); if(FAM===F0){ F0.step=F0.sign&&F0.sign.witness?'witness':'thanks'; F0.err='Couldn’t save the signed PDF. Check the connection, then tap Save again. Nothing has been lost.'; paintFamily(); } }); }
  function closeFamily(){ FAM=null; window.__cffTS='s'; var tw=document.getElementById('cfFamily'); if(tw) tw.removeAttribute('data-ts'); document.body.classList.remove('cf-family-on'); var w=document.getElementById('cfFamily'); if(w){ w.className='cf-family-sheet'; w.innerHTML=''; } repaintAll(); }
  var holdT=null, famDrafts={};
  document.addEventListener('pointerdown',function(e){ var b=e.target&&e.target.closest&&e.target.closest('[data-fvd="hold"]'); if(!b) return; b.classList.add('holding');
    holdT=setTimeout(function(){ if(FAM){ readAnswers(); famDrafts[FAM.rid]=FAM; } FAM=null; closeFamily(); },1200); },true);
  ['pointerup','pointercancel','pointerleave'].forEach(function(t){ document.addEventListener(t,function(){ clearTimeout(holdT); var b=document.querySelector('[data-fvd="hold"].holding'); if(b) b.classList.remove('holding'); },true); });

  /* ---------- euthanasia & aftercare: file the hospital's PDF when the form is signed ---------- */
  function fileEnding(p,f){ if(!p||!f||f.status!=='signed') return Promise.resolve(null);
    return lib().then(function(){ return endingTemplate(f.kind); }).then(function(tpl){ if(!tpl) return null;
      if(docForForm(p,f.id)) return docForForm(p,f.id);
      var o=f.owner||{}, urn=''; try{ urn=window.fvConsent&&f.urn?fvConsent.urnLabel(f.urn):''; }catch(e){}
      return PvxForms.fileSigned(db(),{tpl:tpl,p:p,answers:{'owner.name':o.name||p.owner||'','family.address':o.address||'','family.city':o.city||'','family.state':o.state||'','family.zip':o.zip||'','owner.phone':p.ownerPhone||''},
        aftercare:{care:f.care,urn:urn,clay:!!f.clay,total:f.total},sign:{owner:f.owner_sig,witness:f.witness},lang:f.lang||'en',title:tpl.name||(f.kind==='died'?'Aftercare form':'Euthanasia & aftercare consent'),
        kind:f.kind,by:who(),tenant:T(),hospital:'VCA Shoreline',form_id:f.id}).then(function(meta){ var k=String(p.id); (DOCS[k]=DOCS[k]||{list:[]}).list=[meta].concat(DOCS[k].list||[]); repaintAll(); return meta; }); })
      .catch(function(e){ console.warn('[docs] ending pdf',e); noteAct('PDF not saved',esc(pet(p))+'’s signed form is safe; the PDF copy wasn’t made','Try again',function(){ fileEnding(byId(p.id)||p,f); },{color:'#C85A50'}); return null; }); }

  /* ---------- viewer ---------- */
  var VIEW=null;
  function view(p,meta){ VIEW={pid:p.id,meta:meta,state:'loading'}; paintView(); lib().then(function(){ return PvxForms.docBytes(db(),meta); }).then(function(r){ if(!VIEW||VIEW.meta.id!==meta.id) return; VIEW.bytes=r.bytes; VIEW.intact=r.intact;
      var ch=Promise.resolve(), out=[]; for(var i=0;i<(meta.pages||1);i++)(function(i){ ch=ch.then(function(){ return PvxPdf.renderPage(r.bytes,i,1.5); }).then(function(c){ out.push(c.toDataURL('image/jpeg',0.88)); }); })(i);
      return ch.then(function(){ if(!VIEW) return; VIEW.pages=out; VIEW.state='ready'; paintView(); }); }).catch(function(e){ console.warn('[docs] view',e); if(VIEW){ VIEW.state='error'; VIEW.err=String(e.message||e); paintView(); } }); }
  function paintView(){ var V=VIEW, p=byId(V.pid)||{}, m=V.meta, NP=(V.pages||[]).length;
    var h='<header class="es-bar"><button type="button" class="es-cancel es-x" data-fvd="close" aria-label="Close" title="Close">'+PVX_GI.xmark+'</button><h2>'+esc(m.title||'Signed form')+'</h2><span class="es-bar-r"><button type="button" class="fvv-icon" data-fvd="v-dl" aria-label="Download the PDF" title="Download"'+(V.bytes?'':' disabled')+'>'+svg('dl')+'</button></span></header>';
    var who2=esc([m.signed_by?'Signed by '+m.signed_by:'',hm(m.signed_at)?hm(m.signed_at):''].filter(Boolean).join(' · '));
    if(V.state==='ready') h+='<div class="fvv-status"><div class="fvv-check '+(V.intact?'ok':'bad')+'">'+svg(V.intact?'shield':'warn')+'<b>'+(V.intact?'Unchanged since signing':'This copy doesn’t match its fingerprint — don’t rely on it; ask an admin.')+'</b>'
      +'<button type="button" class="fvv-more" data-fvd="v-details" aria-expanded="'+!!V.details+'">'+(V.details?'Hide details':'Details')+'</button></div><span class="fvv-who">'+who2+'</span></div>';
    else h+='<div class="fvv-status"><span class="fvv-who">'+who2+'</span></div>';
    if(V.details) h+='<div class="fvv-meta">'+esc([m.witness?'Witness '+m.witness:'',m.lang==='es'?'Filled in Spanish':'',(m.pages||NP||1)+' page'+((m.pages||NP||1)===1?'':'s')].filter(Boolean).join(' · '))+'<span>Fingerprint <code>'+esc(String(m.sha256||'').slice(0,16).replace(/(.{4})/g,'$1 ').trim())+'</code></span>'+(m.verify_id?'<span>Verify code <code>'+esc(String(m.verify_id).replace(/(.{4})(?=.)/g,'$1 '))+'</code> · on every page</span>':'')+'</div>';
    h+='<div class="es-body fvv-body">';
    if(V.state==='loading') h+='<div class="es-text">Opening the PDF…</div>';
    if(V.state==='error') h+='<div class="es-text">Couldn’t open this PDF. Try again in a moment; if it keeps happening, ask an admin.</div>';
    if(NP>1) h+='<span class="fvv-pno" aria-live="polite">1 of '+NP+'</span>';
    (V.pages||[]).forEach(function(u,i){ h+='<img class="fvv-page" src="'+u+'" alt="Page '+(i+1)+'" data-pno="'+(i+1)+'">'; });
    h+='</div><footer class="es-foot fvv-foot"><button type="button" class="fvd-mini fvd-mid" data-fvd="v-packet">Make a packet…</button><span class="fvv-sp"></span><button type="button" class="es-primary fvd-solid" data-fvd="v-print"'+(V.bytes?'':' disabled')+'>Print</button></footer>';
    var keep=V.details!=null&&document.activeElement&&document.activeElement.dataset&&document.activeElement.dataset.fvd==='v-details';
    if(sheet&&sheet.el.querySelector('.fvv')) sheet.el.querySelector('.es-panel').innerHTML=h; else openSheet(h,'fvv fvd-wide',m.title||'Signed form');
    if(keep){ var d=document.querySelector('#fvdSheet [data-fvd="v-details"]'); if(d) d.focus(); }
    var body=document.querySelector('#fvdSheet .fvv-body'); if(body&&NP>1) body.addEventListener('scroll',function(){ var pn=body.querySelector('.fvv-pno'), best=1, bd=1e9, mid=body.getBoundingClientRect().top+body.clientHeight/2;
      [].forEach.call(body.querySelectorAll('.fvv-page'),function(im){ var r=im.getBoundingClientRect(), dd=Math.abs((r.top+r.bottom)/2-mid); if(dd<bd){ bd=dd; best=+im.dataset.pno; } }); if(pn) pn.textContent=best+' of '+NP; },{passive:true}); }
  function blobUrl(bytes){ return URL.createObjectURL(new Blob([bytes],{type:'application/pdf'})); }
  function fileName(p,title){ return (String((p&&((p.name||'')+' '+(p.last||'')))||'').trim()+' - '+(title||'document')+'.pdf').replace(/[\\/:*?"<>|]+/g,'-'); }
  function download(bytes,name){ var a=document.createElement('a'); a.href=blobUrl(bytes); a.download=name; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); },4000); }
  function printBytes(bytes,win){ var u=blobUrl(bytes); if(win&&!win.closed){ win.location.href=u; } else { var w=window.open(u,'_blank'); if(!w) download(bytes,'print.pdf'); } }

  /* ---------- the body tag as a PDF (for the packet) ---------- */
  function tagPdf(p){ var e=p.ending; if(!e||!e.aftercare) return Promise.resolve(null);
    return lib().then(function(){ var PL=window.PDFLib; return PL.PDFDocument.create().then(function(doc){ return Promise.all([doc.embedFont(PL.StandardFonts.Helvetica),doc.embedFont(PL.StandardFonts.HelveticaBold)]).then(function(f){
      var H=f[0], B=f[1], pg=doc.addPage([288,432]), ink=PL.rgb(0,0,0), x=13, w=262, y=410, clean=PvxPdf.clean;
      var at=e.at?new Date(e.at):new Date(), when=at.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})+' · '+at.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
      pg.drawText('VCA SHORELINE',{x:x,y:y,size:8,font:H,color:ink}); var hid=clean(p.hid||''); pg.drawText(hid,{x:x+w-B.widthOfTextAtSize(hid,11),y:y,size:11,font:B,color:ink});
      pg.drawLine({start:{x:x,y:y-5},end:{x:x+w,y:y-5},thickness:1.4,color:ink}); y-=36;
      var nm=clean(((p.name||'')+' '+(p.last||'')).trim()||'Patient'), sz=28; while(sz>14&&B.widthOfTextAtSize(nm,sz)>w) sz-=1; pg.drawText(nm,{x:x,y:y,size:sz,font:B,color:ink}); y-=16;
      pg.drawText(clean([p.species,p.breed,p.sex].filter(Boolean).join(' · ')),{x:x,y:y,size:10,font:H,color:ink}); y-=16;
      var band={private:['PRIVATE CREMATION','Ashes come back to VCA Shoreline'],communal:['COMMUNAL CREMATION','Ashes are not returned'],release:['RELEASE TO OWNER','Do not send to Final Gift'],hold:['HOLD','Then communal cremation, unless the family decides']}[e.aftercare]||[String(e.aftercare).toUpperCase(),''];
      if(e.aftercare==='hold'){ var u=new Date(at.getTime()+7*864e5); band[0]='HOLD UNTIL '+u.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'}).toUpperCase(); }
      var bh=46; if(e.aftercare==='private') pg.drawRectangle({x:x,y:y-bh,width:w,height:bh,color:ink}); else pg.drawRectangle({x:x+1.5,y:y-bh+1.5,width:w-3,height:bh-3,borderColor:ink,borderWidth:e.aftercare==='release'?4:3,borderDashArray:e.aftercare==='hold'?[6,4]:undefined});
      var bc=e.aftercare==='private'?PL.rgb(1,1,1):ink, bs=15; while(bs>9&&B.widthOfTextAtSize(band[0],bs)>w-20) bs-=0.5;
      pg.drawText(band[0],{x:x+10,y:y-22,size:bs,font:B,color:bc}); if(band[1]) pg.drawText(band[1],{x:x+10,y:y-37,size:8.5,font:H,color:bc}); y-=bh+18;
      var line=function(l,v){ if(!v) return; pg.drawText(l.toUpperCase(),{x:x,y:y,size:7,font:H,color:PL.rgb(0.25,0.25,0.25)}); pg.drawText(clean(v).slice(0,60),{x:x+66,y:y,size:9.5,font:H,color:ink}); pg.drawLine({start:{x:x,y:y-5},end:{x:x+w,y:y-5},thickness:0.4,color:PL.rgb(0.7,0.7,0.7)}); y-=18; };
      line('Owner',p.owner); line('Urn',e.urn||''); line(e.type==='died'?'Died':'Euthanized',when); line('Doctor',(p.doctor&&p.doctor!=='unassigned')?p.doctor:'');
      if(e.type==='euthanasia'&&e.consent&&window.fvEndings&&fvEndings.consentLine) line('Consent',fvEndings.consentLine(e.consent).replace(/^Consent /,''));
      (e.keepsakes||[]).forEach(function(k){ pg.drawRectangle({x:x,y:y-2,width:9,height:9,borderColor:ink,borderWidth:1}); pg.drawText(k==='clay'?'Clay paw print made':String(k),{x:x+15,y:y,size:9.5,font:H,color:ink}); y-=16; });
      y=46; pg.drawLine({start:{x:x,y:y},end:{x:x+120,y:y},thickness:0.7,color:ink}); pg.drawLine({start:{x:x+142,y:y},end:{x:x+w,y:y},thickness:0.7,color:ink});
      pg.drawText('Tagged by',{x:x,y:y-10,size:7,font:H,color:ink}); pg.drawText('Picked up by Final Gift · date',{x:x+142,y:y-10,size:7,font:H,color:ink});
      pg.drawText(clean('Recorded by '+(e.by||'')+' · Pravix Flow'),{x:x,y:14,size:6.5,font:H,color:PL.rgb(0.35,0.35,0.35)});
      doc.setCreationDate(new Date(0)); doc.setModificationDate(new Date(0)); doc.setProducer('Pravix Forms'); return doc.save({useObjectStreams:false}); }); }); }); }

  /* ---------- packet ---------- */
  var PK=null;
  var AUD={family:{t:'The family',contact:false,fees:false},rdvm:{t:'Referring vet',contact:true,fees:true},crem:{t:'Final Gift',contact:true,fees:true}};
  function openPacket(p){ var items=docsOf(p).map(function(d){ return {key:'d:'+d.id,t:d.title||'Signed form',s:'Signed '+hm(d.signed_at||d.created_at)+' · '+(d.pages||1)+' page'+((d.pages||1)===1?'':'s'),on:true,meta:d}; });
    if(p.ending&&p.ending.aftercare) items.push({key:'tag',t:'Body tag',s:'4 × 6 in · 1 page',on:true});
    PK={pid:p.id,aud:'rdvm',items:items,contact:true,fees:true,state:'edit',out:null}; paintPacket(); }
  function paintPacket(){ var P=PK, p=byId(P.pid)||{}, hasC=P.items.some(function(i){ return i.meta&&i.meta.regions&&i.meta.regions.contact&&i.meta.regions.contact.length; }), hasF=P.items.some(function(i){ return i.meta&&i.meta.regions&&i.meta.regions.fees&&i.meta.regions.fees.length; });
    var h=bar('Packet · '+pet(p),true)+'<div class="es-body"><div class="es-sec"><div class="es-h">Who it’s for</div><span class="es-seg fvp-aud" role="radiogroup" aria-label="Who it’s for">'+Object.keys(AUD).map(function(k){ var on=P.aud===k; return '<button type="button" class="'+(on?'on':'')+'" role="radio" aria-checked="'+on+'" data-fvd="aud" data-aud="'+k+'">'+AUD[k].t+'</button>'; }).join('')+'</span></div>'
      +'<div class="es-sec"><div class="es-h">Documents, in order</div><div class="es-group">'+(P.items.length?P.items.map(function(it,i){ return '<div class="es-row fvp-row"><label class="fvp-l"><input type="checkbox" data-fvd-on="'+i+'"'+(it.on?' checked':'')+'><span class="es-rl">'+esc(it.t)+'<span class="es-rd">'+esc(it.s)+'</span></span></label><span class="fvp-ord"><button type="button" aria-label="Move up" data-fvd="up" data-i="'+i+'"'+(i===0?' disabled':'')+'>'+svg('up')+'</button><button type="button" aria-label="Move down" data-fvd="dn" data-i="'+i+'"'+(i===P.items.length-1?' disabled':'')+'>'+svg('down')+'</button></span></div>'; }).join(''):'<div class="es-text">No PDFs on this visit yet.</div>')+'</div></div>'
      +'<div class="es-sec"><div class="es-h">Before it leaves the hospital</div><div class="es-group">'
      +'<label class="es-row fvp-l"><span class="es-rl">Black out the owner’s contact details<span class="es-rd">'+(hasC?'Phone, address and email boxes · removed from the file, not just covered':'None mapped on these forms')+'</span></span><input type="checkbox" data-fvd-opt="contact"'+(P.contact&&hasC?' checked':'')+(hasC?'':' disabled')+'></label>'
      +'<label class="es-row fvp-l"><span class="es-rl">Leave out the fees<span class="es-rd">'+(hasF?'The fee boxes are blacked out':'No fee boxes on these forms')+'</span></span><input type="checkbox" data-fvd-opt="fees"'+(P.fees&&hasF?' checked':'')+(hasF?'':' disabled')+'></label></div>'
      +'<div class="es-foot-note">The packet is made in this browser. Nothing is saved or sent until you download or print it.</div></div>';
    if(P.state==='done') h+='<div class="es-sec"><div class="es-group es-text"><b>'+esc(P.outName)+'</b><br>'+P.outPages+' pages · one bookmark per document'+(P.redacted?' · '+P.redacted+' page'+(P.redacted===1?'':'s')+' redrawn with details removed':'')+'</div></div>';
    if(P.state==='error') h+='<div class="es-sec"><div class="es-group es-text">'+(/fingerprint/.test(P.err||'')?esc(P.err)+'. Leave it out of the packet and ask an admin.':'Couldn’t make the packet. Try again in a moment.')+'</div></div>';
    h+='</div><footer class="es-foot">'+(P.state==='done'?'<div class="fvv-foot"><button type="button" class="fvd-mini" data-fvd="p-dl">Download</button><button type="button" class="es-primary fvd-solid" data-fvd="p-print">Print</button></div>'
      :'<button type="button" class="es-primary fvd-solid" data-fvd="p-make"'+(P.items.some(function(i){ return i.on; })&&P.state!=='working'?'':' disabled')+'>'+(P.state==='working'?'Making the PDF…':'Make the packet')+'</button>')+'</footer>';
    if(sheet&&sheet.el.querySelector('.fvp')) sheet.el.querySelector('.es-panel').innerHTML=h; else openSheet(h,'fvp','Packet'); }
  function makePacket(){ var P=PK, p=byId(P.pid); P.state='working'; paintPacket();
    lib().then(function(){ var sel=P.items.filter(function(i){ return i.on; });
      return Promise.all(sel.map(function(it){ return it.key==='tag'?tagPdf(p).then(function(b){ return {it:it,bytes:b}; }):PvxForms.docBytes(db(),it.meta).then(function(r){ if(!r.intact) throw new Error(it.t+' doesn’t match its fingerprint'); return {it:it,bytes:r.bytes}; }); })); })
    .then(function(parts){ parts=parts.filter(function(x){ return x.bytes; }); var regions=[], at=0;
      parts.forEach(function(x){ var m=x.it.meta, rg=m&&m.regions||{}; if(P.contact) (rg.contact||[]).forEach(function(r){ regions.push({page:at+(r.page|0),rect:r.rect}); }); if(P.fees) (rg.fees||[]).forEach(function(r){ regions.push({page:at+(r.page|0),rect:r.rect}); }); at+=(m&&m.pages)||1; });
      return PvxPdf.merge(parts.map(function(x){ return {bytes:x.bytes,title:x.it.t}; })).then(function(m){ return regions.length?PvxPdf.redact(m,regions,{dpi:150}):m; })
        .then(function(out){ return PvxPdf.check(out).then(function(c){ if(!c.ok) throw new Error(c.error||'the PDF did not open'); var pages={}; regions.forEach(function(r){ pages[r.page]=1; });
          P.out=out; P.outPages=c.pages; P.redacted=Object.keys(pages).length; P.outName=fileName(p,AUD[P.aud].t==='The family'?'packet':'packet for '+AUD[P.aud].t.toLowerCase()); P.state='done'; paintPacket(); }); }); })
    .catch(function(e){ console.warn('[docs] packet',e); P.state='error'; P.err=String(e&&e.message||e); paintPacket(); }); }

  /* ---------- clicks ---------- */
  document.addEventListener('click',function(ev){ var t=ev.target; if(!t||!t.closest) return;
    var q=t.closest('[data-fvq]'); if(q&&q.closest('#view-consent')){ var w0=q.dataset.fvq, rid=q.dataset.rid; if(w0==='family') startFamily(rid); else if(w0==='cancel') cancelReq(rid); return; }
    var fl=t.closest('#cfFamily [data-fvl]'); if(fl&&FAM){ readAnswers(); FAM.lang=fl.dataset.fvl; FAM.err=''; paintFamily(); return; }
    if(FAM&&t.closest('#cfFamily')){ var c=t.closest('[data-fvq-c]'); if(c){ readAnswers(); FAM.ans[c.dataset.fvqC]=!FAM.ans[c.dataset.fvqC]; FAM.err=''; paintFamily(); return; }
      var o=t.closest('[data-fvq-o]'); if(o){ readAnswers(); FAM.ans[o.dataset.fvqO]=o.dataset.opt; FAM.err=''; paintFamily(); return; } }
    var a=t.closest('[data-fvd]'); if(!a) return; var w=a.dataset.fvd, p=cur();
    if(w==='close'){ closeSheet(); VIEW=null; PK=null; send=null; return; }
    if(w==='send'&&p){ openSend(p); return; }
    if(w==='pick'&&send){ send.tid=a.dataset.tid; paintSend(); return; }
    if(w==='do-send'&&send){ [].forEach.call(document.querySelectorAll('#fvdSheet [data-fvd-staff]'),function(i){ send.ans[i.dataset.fvdStaff]=String(i.value||'').trim(); }); doSend(); return; }
    if(w==='cancel-req'){ cancelReq(a.dataset.rid); return; }
    if(w==='view'&&p){ var m=docsOf(p).filter(function(d){ return d.id===a.dataset.doc; })[0]; if(m) view(p,m); return; }
    if(w==='print-consent'&&p&&window.fvConsent){ fvConsent.print(p); return; }
    if(w==='tag'&&p&&window.fvEndings&&fvEndings.printTag){ fvEndings.printTag(p); return; }
    if(w==='packet'&&p){ openPacket(p); return; }
    if(w==='v-packet'&&VIEW){ var vp=byId(VIEW.pid); closeSheet(); VIEW=null; if(vp) openPacket(vp); return; }
    if(w==='v-details'&&VIEW){ VIEW.details=!VIEW.details; paintView(); return; }
    if(w==='v-dl'&&VIEW&&VIEW.bytes){ download(VIEW.bytes,fileName(byId(VIEW.pid),VIEW.meta.title)); return; }
    if(w==='v-print'&&VIEW&&VIEW.bytes){ printBytes(VIEW.bytes); try{ var D=db(); if(D) D.collection('visit_docs').doc(VIEW.meta.id).set({printed_at:new Date().toISOString(),printed_by:who()},{merge:true}).catch(function(){}); }catch(e){} return; }
    if(w==='aud'&&PK){ PK.aud=a.dataset.aud; PK.contact=AUD[PK.aud].contact; PK.fees=AUD[PK.aud].fees; PK.state='edit'; paintPacket(); return; }
    if((w==='up'||w==='dn')&&PK){ var i=+a.dataset.i, j=w==='up'?i-1:i+1; if(j<0||j>=PK.items.length) return; var x=PK.items[i]; PK.items[i]=PK.items[j]; PK.items[j]=x; PK.state='edit'; paintPacket(); var f=document.querySelector('#fvdSheet [data-fvd="'+w+'"][data-i="'+j+'"]'); if(f&&!f.disabled) f.focus(); return; }
    if(w==='p-make'&&PK){ makePacket(); return; }
    if(w==='p-dl'&&PK&&PK.out){ download(PK.out,PK.outName); return; }
    if(w==='p-print'&&PK&&PK.out){ printBytes(PK.out); return; }
    if(!FAM) return;
    if(w==='fback'){ readAnswers(); var S=steps(), k=S.indexOf(FAM.step); if(k>0) fgo(S[k-1]); return; }
    if(w==='fnext'){ fnext(); return; }
    if(w==='fsign'){ fsign(); return; }
    if(w==='fwit'){ fgo('witness'); return; }
    if(w==='fsave'){ fsave(); return; }
    if(w==='fclear'){ FAM.sig.owner=[]; paintFamily(); return; }
    if(w==='fclearw'){ FAM.sig.witness=[]; paintFamily(); return; }
    if(w==='fzoom'){ FAM.zoom=!FAM.zoom; paintFamily(); var zb=document.querySelector('#cfFamily [data-fvd="fzoom"]'); if(zb) zb.focus({preventScroll:true}); return; }
  });
  /* double-tap (or double-click) a page on the family's screen to zoom in and out */
  document.addEventListener('dblclick',function(ev){ var im=ev.target&&ev.target.closest&&ev.target.closest('#cfFamily [data-fvd-pz]'); if(!im||!FAM) return; ev.preventDefault(); FAM.zoom=!FAM.zoom; paintFamily(); });
  document.addEventListener('change',function(ev){ var t=ev.target; if(!PK||!t||!t.closest||!t.closest('#fvdSheet')) return;
    if(t.dataset.fvdOn!=null){ PK.items[+t.dataset.fvdOn].on=t.checked; PK.state='edit'; paintPacket(); }
    if(t.dataset.fvdOpt){ PK[t.dataset.fvdOpt]=t.checked; PK.state='edit'; paintPacket(); } });

  /* n125 · Return presses the sheet's main button (not while typing in a multi-line field, not on another button) */
  document.addEventListener('keydown',function(e){ if(e.key!=='Enter'||e.shiftKey||e.metaKey||e.ctrlKey||e.altKey) return; var sh=document.getElementById('fvdSheet'); if(!sh) return;
    var a=document.activeElement, tag=a&&a.tagName||''; if(/TEXTAREA|BUTTON|A|SELECT/.test(tag)) return; var b=sh.querySelector('.es-foot .es-primary:not([disabled])'); if(b){ e.preventDefault(); b.click(); } });
  /* n125 · a bottom sheet (iPad and phone) can be pulled down by its grabber or title bar to close it; it follows the sheet's own
     close rule (the scrim), so a half-filled ending sheet nudges instead of closing */
  (function(){ var D=null;
    document.addEventListener('pointerdown',function(e){ var bar=e.target&&e.target.closest&&e.target.closest('.end-sheet .es-bar'); if(!bar||e.target.closest('button,a,input,select,textarea')) return;
      if(!window.matchMedia('(max-width:820px)').matches) return; var panel=bar.closest('.es-panel'); if(!panel) return;
      D={p:panel,y0:e.clientY,dy:0,id:e.pointerId}; panel.style.transition='none'; try{ bar.setPointerCapture(e.pointerId); }catch(_){} },true);
    document.addEventListener('pointermove',function(e){ if(!D||e.pointerId!==D.id) return; D.dy=Math.max(0,e.clientY-D.y0); D.p.style.transform='translateY('+D.dy+'px)'; },true);
    function end(e){ if(!D||(e&&e.pointerId!==D.id)) return; var d=D; D=null; d.p.style.transition=''; d.p.style.transform='';
      if(d.dy>110){ var sc=d.p.parentNode&&d.p.parentNode.querySelector('.es-scrim'); if(sc) sc.click(); } }
    document.addEventListener('pointerup',end,true); document.addEventListener('pointercancel',end,true); })();
  window.fvDocs={lib:lib,templates:templates,loadDocs:loadDocs,docsOf:docsOf,docForForm:docForForm,fileEnding:fileEnding,view:view,openPacket:openPacket,openSend:openSend,
    queue:queue,queueCards:queueCards,startFamily:startFamily,tagPdf:tagPdf,state:function(){ return {REQ:REQ,FAM:FAM,PK:PK,VIEW:VIEW,DOCS:DOCS,TPL:TPL,send:send}; },close:closeSheet,listen:listen};
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,17287)}

/* script */
/* n122 Forms link: only for accounts Forms lets in (keep in step with forms/index.html ALLOWED) */try{(function(){var a=document.getElementById("navForms");if(!a)return;var OK=["daniel.giordano@pravix.app"];function set(u){var e=u&&u.email?String(u.email).toLowerCase():"";a.style.display=OK.indexOf(e)>-1?"":"none";}try{if(typeof AUTH!=="undefined"&&AUTH&&AUTH.onAuthStateChanged){set(AUTH.currentUser);AUTH.onAuthStateChanged(set);}}catch(e){}})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,17739)}
/* script */

/* ═══ INCOMING n127 — "On the way" (Oct 13 2026) ═══
   A family calls: "we're coming in". Reception adds the patient as On the way from Add patient: pet, owner, the town
   or ZIP they're driving from, and whether they're leaving now, in 10 or in 20 minutes. Flow asks Google Maps for the
   drive time with live traffic (the same ETA as the Google Maps app), shows a countdown on the Command Center, refreshes
   it every 5 minutes, and says when they're late. Nothing for the family to tap.
   · incoming/{id} (staff only): the call, until they arrive. On arrival the town, phone and owner are cleared.
   · eta_log/{id}: how long arrivals really took vs the estimate (town, hour, minutes — no patient), so Flow learns.
   · ts_settings/maps {browser_key}: the Google Maps key Daniel adds (admin only). Without it, reception types the
     minutes the family gives, and Flow still learns from arrivals.
   Only the town (or ZIP) goes to Google, never a name, phone or address. The board, the waiting-room screen and the
   family tracker don't show patients who are on the way. */
/* n333: Flow only */

/* script */
try{window.FV_TECHS=["Felisha Barnes", "Tanneil Buchanan", "Stephanie Cseh", "Erin Cummings", "Chris Densky", "Nelson Diaz", "Alexis Distasio", "Lizzy Dixon", "Catherine Fappiano", "Brandy Fellin", "Viviana Fonseca", "Lauren Francione", "Amber Horvath", "Kimberly Hulme", "Danielle Infante", "Amanda Inzitari", "Danielle Kiley", "Malyssa Kubik", "Carly Kudola", "Amanda Van Kuren", "Ann LeStrange", "Janitza Lopez", "Gabrielle Lungarini", "Lindsay Martin", "Myranda May", "Sam Mitchell", "Bethany Oczkowski", "Gabriella Palumbo", "Rachel Pieger", "Malachi Quinones", "Allie Rodriguez", "Christina Rodriguez", "Delahla Rosario", "Vanessa Ruiz", "Stacey Smith", "Ally Tewksbury", "Courtney Thieke", "Shelsey Vega", "Paola Velazquez", "Dharianna Villa", "Lauren Whitney", "Jordain Williams"];
}catch(__e){window.__n333Skip&&__n333Skip(__e,18063)}
/* script */

/* ═══ FLOW → TREATMENT SHEETS ═══
   One sheet per visit in the shared `sheets` collection (doc id v_<visitId>), on one of two boards:
     • Moved into the Treatment area  → OP sheet (OP Board)
     • Admitted                        → IP sheet (IP Board). An OP sheet is promoted in place, so charting carries over.
     • Discharged / euthanized in Flow → an OP sheet closes (IP sheets are discharged from Treatment Sheets).
   All writes are transactions: two screens can never create two sheets or overwrite charting. */
try{(function(){
  if(typeof completePatient!=='function') return;
  var COL='sheets';
  /* Mirrors Treatment Sheets' DEFAULT_ORDERS. OP sheets start with the first 8 (vitals, pain, weight); admission adds the rest. */
  var DEFAULTS=[
    ['Temperature','obs','Basic Observation','q4h','°F'],['Heart Rate','obs','Basic Observation','q4h','bpm'],['Respiratory Rate','obs','Basic Observation','q4h','rpm'],
    ['CRT','obs','Basic Observation','q4h'],['Mucous Membrane','obs','Basic Observation','q4h'],['Mentation','obs','Basic Observation','q4h'],['Pain Score','obs','Basic Observation','q4h'],
    ['Weight','obs','Basic Observation','q24h','kg',8],['Food','obs','Basic Observation','q8h'],['Water','obs','Basic Observation','q8h'],
    ['Urination','obs','Basic Observation','q8h',null,2],['Defecation','obs','Basic Observation','q8h',null,2],
    ['Check IV catheter','care','Patient Care','q4h'],['Walk','care','Patient Care','q6h',null,2],['Cage cleaned','care','Patient Care','q8h',null,4]];
  var OP_COUNT=8;   /* vitals, pain and weight */
  function defaultOrders(h,board){ var out={}; DEFAULTS.forEach(function(r,i){ if(board==='OP'&&i>=OP_COUNT) return; var id='d'+(i+1);
    out[id]={id:id,name:r[0],type:r[1],section:r[2],freq:r[3],start:r[5]!=null?r[5]:((h||0)+1)%4}; if(r[4]) out[id].unit=r[4]; }); return out; }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function sheetId(p){ if(p&&p.tsSheetId) return String(p.tsSheetId); return 'v_'+String(p.id||p.hid||'').replace(/[\/\s.#$\[\]]/g,'_'); }
  function ready(){ return typeof DB!=='undefined'&&DB&&!(typeof LOBBY!=='undefined'&&LOBBY); }
  function me(){ var u=null; try{ u=(typeof AUTH!=='undefined'&&AUTH&&AUTH.currentUser)||null; }catch(e){}
    var name=(typeof CURRENT_USER==='string'&&CURRENT_USER)||(u&&(u.displayName||u.email))||'Flow';
    return {name:name,uid:u?u.uid:null,initials:name.split(/\s+/).map(function(w){ return w[0]||''; }).join('').slice(0,2).toUpperCase()}; }
  function doctorName(id){ try{ var L=(typeof rdAllDoctors==='function')?rdAllDoctors():(DOCTORS||[]); var d=L.find(function(x){ return x.id===id; }); return d?d.name:''; }catch(e){ return ''; } }
  /* Triage weight (measured) always wins over the weight typed at check-in. */
  function triageKg(p){ var v=p&&p.triage&&p.triage.vitals&&p.triage.vitals.weight; if(v==null||String(v).trim()==='') return null;
    try{ if(typeof parseWeightInput==='function'){ var r=parseWeightInput(v); if(r&&r.valid) return r.kg; } }catch(e){}
    var n=String(v).match(/\d+(\.\d+)?/); return n?parseFloat(n[0]):null; }
  function weightFix(p,d,into){ var tw=triageKg(p); if(tw&&(!d.patient||d.patient.weight!==tw)) into['patient.weight']=tw; return into; }
  /* charting lives in sheets/{id}/days/{YYYYMMDD}; Treatment Sheets rebuilds the board summary when digest_dirty is set */
  function dayRefOf(id,dk){ return DB.collection(COL).doc(id).collection('days').doc(dk); }
  function byDay(tm){ var g={}; Object.keys(tm).forEach(function(f){ if(f.indexOf('marks.')!==0) return; var k=f.slice(6), dk=k.slice(0,8); (g[dk]=g[dk]||{})[k]=tm[f]; }); return g; }
  function writeDays(t,id,g,nowIso){ Object.keys(g).forEach(function(dk){ t.set(dayRefOf(id,dk),{dk:dk,marks:g[dk],updated_at:nowIso},{merge:true}); }); return Object.keys(g).length; }
  function hasCharting(d){ var g=d.digest||{}, k1=Object.keys(g.done||{}).some(function(k){ return !/_triage$/.test(k); }), k2=Object.keys(d.marks||{}).some(function(k){ return !/_triage$/.test(k); }); return k1||k2||(d.notes||[]).length>0; }
  function patientFor(p){
    var wt=triageKg(p)||((typeof p.weightKg==='number'&&p.weightKg>0)?p.weightKg:(parseFloat(p.weight)||null));
    var sex=''; try{ sex=(typeof normalizeSexValue==='function'?normalizeSexValue(p.sex):'')||p.sex||''; }catch(e){ sex=p.sex||''; }
    var code=p.resusPref==='DNR'?'DNR':(p.resusPref==='CPR'?'CPR':'—');
    var cond={1:'Critical',2:'Watch'}[p.prio]||'Stable';
    var own=String(p.owner||'').trim(), oLast=(typeof fvOwnerSurname==='function')?fvOwnerSurname(own):(own.indexOf(',')>-1?own.split(',')[0].trim():(own.split(/\s+/).length>1?own.split(/\s+/).slice(1).join(' '):''));
    return {name:p.name||'Patient',last:p.last||oLast||'',owner:p.owner||'',phone:p.ownerPhone||'',species:p.species||'Dog',breed:p.breed||'',sex:sex,
      age:p.ageDisplay||p.age||'',weight:wt,reason:p.reason||'',doctor:doctorName(p.doctor),location:'',code:code,condition:cond,
      alerts:code==='DNR'?['DNR']:[],tech:(techNow(p)||{}).staffName||null,tech_at:techAt(p)||null,flags:flagsFor(p),problems:Array.isArray(p.reasonProblems)?p.reasonProblems.map(function(x){ return x.label; }).filter(Boolean):[]};
  }
  /* ---- triage → sheet: each triage reading becomes a completed entry at the triage time ---- */
  var TRI_MAP={temp:'Temperature',hr:'Heart Rate',rr:'Respiratory Rate',weight:'Weight',mentation:'Mentation',mm:'Mucous Membrane',crt:'CRT'};
  var NUMERIC={temp:1,hr:1,rr:1,weight:1};
  function pad(n){ return (n<10?'0':'')+n; }
  function dayKeyOf(d){ return d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate()); }
  function triageTime(p,t){
    var base=p.arrival?new Date(p.arrival):new Date(), m=String(t.at||'').match(/(\d{1,2}):(\d{2})\s*([AP]M)?/i);
    if(!m) return new Date();
    var h=+m[1]%12; if(m[3]&&/p/i.test(m[3])) h+=12; if(!m[3]&&+m[1]===12) h=12;
    var d=new Date(base); d.setHours(h,+m[2],0,0);
    if(p.arrival&&d<new Date(p.arrival)-60000) d.setDate(d.getDate()+1);   /* triage after midnight */
    if(d>new Date()) d=new Date();
    return d;
  }
  function triInitials(name,who){ var w=String(name||'').trim().split(/\s+/).filter(Boolean); return w.length?w.map(function(x){ return x[0]; }).join('').slice(0,2).toUpperCase():who.initials; }
  /* -> { 'marks.<key>': mark } for every triage value whose order is on the sheet */
  function triageMarks(p,orders,who){
    var t=p&&p.triage; if(!t) return {};
    var vals={}; [t.vitals||{},t.assess||{}].forEach(function(src){ Object.keys(src).forEach(function(k){ if(TRI_MAP[k]&&src[k]!=null&&String(src[k]).trim()!=='') vals[k]=String(src[k]).trim(); }); });
    if(!Object.keys(vals).length) return {};
    var at=triageTime(p,t), dk=dayKeyOf(at), min=at.getHours()*60+at.getMinutes(), by=triInitials(t.by,who), out={};
    Object.keys(vals).forEach(function(k){
      var oid=null; Object.keys(orders||{}).forEach(function(id){ var o=orders[id]; if(o&&!o.dc&&o.name===TRI_MAP[k]&&!oid) oid=o.id||id; });
      if(!oid) return;
      var v=vals[k]; if(NUMERIC[k]){ var n=String(v).match(/-?\d+(\.\d+)?/); if(!n) return; v=n[0]; }
      out['marks.'+dk+'_'+oid+'_triage']={status:'completed',by:by,min:min,value:v,notes:'From triage',orderId:oid,sched:min,at:at.toISOString(),src:'triage'};
    });
    return out;
  }
  function audit(desc,who,now){ return {at:now.toISOString(),type:'doctor',desc:desc,who:who.initials,uid:who.uid}; }
  function openLink(id){ return '/treatment/#sheet='+encodeURIComponent(id); }
  function announce(p,id,res,board){
    var t={created:board==='OP'?'Treatment sheet ready · OP':'Treatment sheet ready',promoted:'Sheet moved to IP Board',reopened:'Treatment sheet reopened'}[res];
    if(!t) return;
    try{ notify(t, esc(p.name||'Patient')+' · <a href="'+openLink(id)+'" target="_blank" rel="noopener" style="color:var(--accent);font-weight:700;text-decoration:none">Open sheet ›</a>',
      {icon:'info',color:'var(--s-admitted)',dur:9000}); }catch(e){}
  }
  function fail(p,e){ console.warn('[flow→sheet]',e);
    try{ notify('Couldn’t open a treatment sheet',esc(p.name||'')+' · start one from Treatment Sheets',{icon:'info',color:'var(--priority-p1)',dur:7000}); }catch(_){} }

  /* Create the sheet on `board`, or promote OP → IP. createOnly: never reopen a closed sheet (used by background sweeps). */
  function ensureSheet(p,board,opts){
    opts=opts||{};
    if(!ready()||!p) return Promise.resolve(null);
    var id=sheetId(p); if(id==='v_') return Promise.resolve(null);
    var ref=DB.collection(COL).doc(id), who=me(), now=new Date(), FV=firebase.firestore.FieldValue, pt=patientFor(p), nm=esc((pt.name+' '+pt.last).trim()), outB=board;
    return DB.runTransaction(function(t){ return t.get(ref).then(function(snap){
      if(snap.exists){
        var d=snap.data()||{}, cur=d.board||'IP'; outB=cur;
        if(d.status==='active'){
          var promote=(board==='IP'&&cur==='OP'), upd={}, have=d.orders||{}, std=defaultOrders(now.getHours(),promote?'IP':cur);
          Object.keys(std).forEach(function(k){ if(!have[k]) upd['orders.'+k]=std[k]; });   /* sheets made before a standard order existed / admission adds the rest */
          var tm=triageMarks(p,Object.assign({},std,have),who), g=byDay(tm), dks=Object.keys(g), inbox=d.marks||{};
          return Promise.all(dks.map(function(dk){ return t.get(dayRefOf(id,dk)); })).then(function(snaps){
            snaps.forEach(function(ds,i){ var have3=(ds.exists&&ds.data().marks)||{}, dk=dks[i];
              Object.keys(g[dk]).forEach(function(k){ if(have3[k]||inbox[k]) delete g[dk][k]; }); if(!Object.keys(g[dk]).length) delete g[dk]; });
            weightFix(p,d,upd);
            if(promote){ upd.board='IP'; upd.ip_at=now.toISOString(); upd.updated_by=who.initials; upd.audit=FV.arrayUnion(audit('Admitted from Flow — moved to IP Board',who,now)); }
            if(writeDays(t,id,g,now.toISOString())) upd.digest_dirty=true;
            if(Object.keys(upd).length){ upd.updated_at=now.toISOString(); t.update(ref,upd); }
            if(promote) outB='IP'; return promote?'promoted':'exists'; });
        }
        if(opts.createOnly||board!=='IP') return 'closed';
        t.update(ref,{status:'active',board:'IP',ip_at:now.toISOString(),closed_at:FV.delete(),closed_reason:FV.delete(),updated_at:now.toISOString(),updated_by:who.initials,
          audit:FV.arrayUnion(audit('Re-admitted from Flow',who,now))});
        return 'reopened';
      }
      var doc={tenant_id:(typeof TENANT_ID==='string'&&TENANT_ID)||'shoreline',status:'active',board:board,visit_id:String(p.id||''),visit_code:p.hid||null,
        source:board==='OP'?'flow-treatment':'flow',created_at:now.toISOString(),
        admitted_at:(board==='IP'&&p.admittedAt?new Date(p.admittedAt):now).toISOString(),created_by:who.name,created_uid:who.uid,patient:pt,
        orders:defaultOrders(now.getHours(),board),notes:[],digest_dirty:true,
        audit:[audit((board==='OP'?'Moved to Treatment in Flow — <b>':'Admitted from Flow — <b>')+nm+'</b>'+(pt.doctor?' · '+esc(pt.doctor):''),who,now)],
        updated_at:now.toISOString(),updated_by:who.initials};
      if(board==='OP') doc.op_at=now.toISOString(); else doc.ip_at=now.toISOString();
      writeDays(t,id,byDay(triageMarks(p,doc.orders,who)),now.toISOString());
      var re0=roundsEst(p); if(re0) doc.estimate={low:re0.low,high:re0.high,current:re0.current||0,deposit:re0.deposit,approved_by:'Client — in person',approved_at:null,initials:'',plan:'',updated_at:now.toISOString(),updated_by:who.initials,updated_by_name:who.name,source:'rounds'};
      t.set(ref,doc); return 'created';
    }); }).then(function(res){ if(!opts.quiet) announce(p,id,res,board);
      /* n91: a new outpatient sheet puts the patient in the Treatment room (frees the exam room) */
      try{ if(res==='created'&&outB==='OP'&&p.room!=='Treatment'&&!p._demo&&(typeof isActive!=='function'||isActive(p))&&typeof moveRoom==='function') moveRoom(p,'Treatment'); }catch(e){ console.warn('[sheet → Treatment room]',e); }
      try{ if(window.fvSheetSeen&&res&&res!=='error'&&res!=='closed') fvSheetSeen(p,res,outB); }catch(e){}   /* the visit remembers its sheet (Admit on OP cards) */
      return res; })
      .catch(function(e){ if(!opts.quiet) fail(p,e); return 'error'; });
  }

  /* Discharged / euthanized from Flow: close an OP sheet. IP sheets are left alone. */
  function closeOP(p,why){
    if(!ready()||!p) return;
    var ref=DB.collection(COL).doc(sheetId(p)), who=me(), now=new Date();
    DB.runTransaction(function(t){ return t.get(ref).then(function(snap){
      if(!snap.exists) return; var d=snap.data()||{};
      if(d.status!=='active'||(d.board||'IP')!=='OP') return;
      t.update(ref,{status:'closed',closed_at:now.toISOString(),closed_reason:String(why||'discharged').toLowerCase(),updated_at:now.toISOString(),updated_by:who.initials,
        audit:firebase.firestore.FieldValue.arrayUnion(audit(why+' in Flow — sheet closed',who,now))});
      return 'closed';
    }); }).then(function(r){ try{ if(r==='closed'&&window.fvSheetSeen) fvSheetSeen(p,'closed'); }catch(e){} }).catch(function(e){ console.warn('[flow→sheet close]',e); });
  }

  /* Undo of an Admit: an OP sheet that was promoted goes back to the OP Board; a sheet made by the admit closes
     (unless someone already charted on it). */
  function undoSheet(p){
    if(!ready()||!p||p.status==='Admitted') return;
    var ref=DB.collection(COL).doc(sheetId(p)), who=me(), now=new Date(), FV=firebase.firestore.FieldValue;
    DB.runTransaction(function(t){ return t.get(ref).then(function(snap){
      if(!snap.exists) return 'none'; var d=snap.data()||{};
      if(d.status!=='active'||(d.board||'IP')!=='IP') return 'skip';
      if(d.op_at){ t.update(ref,{board:'OP',ip_at:FV.delete(),updated_at:now.toISOString(),updated_by:who.initials,
        audit:FV.arrayUnion(audit('Admission undone in Flow — back to OP Board',who,now))}); return 'demoted'; }
      if(hasCharting(d)) return 'kept';
      t.update(ref,{status:'closed',closed_at:now.toISOString(),closed_reason:'Admission undone',updated_at:now.toISOString(),updated_by:who.initials,
        audit:FV.arrayUnion(audit('Admission undone in Flow — sheet closed',who,now))});
      return 'undone';
    }); }).then(function(r){ try{ if((r==='demoted'||r==='undone')&&window.fvSheetSeen) fvSheetSeen(p,r,r==='demoted'?'OP':null); }catch(e){} if(r==='kept'){ try{ notify('Treatment sheet kept',esc(p.name||'')+' · it already has charting',{icon:'info',color:'var(--accent)'}); }catch(e){} } })
      .catch(function(e){ console.warn('[flow→sheet undo]',e); });
  }

  /* ---- hooks ---- */
  var origComplete=completePatient;
  window.completePatient=completePatient=function(p,finalStatus){
    var r=origComplete.apply(this,arguments);
    if(p&&!p._demo){ try{
      if(finalStatus==='Admitted') ensureSheet(p,'IP').then(function(){ setTimeout(function(){ pullEstimate(p); pushEstimate(p); },400); });
      else if(finalStatus==='Discharged'||finalStatus==='Euthanized'||finalStatus==='Deceased') closeOP(p,finalStatus);
    }catch(e){ console.warn(e); } }
    return r;
  };
  if(typeof moveRoom==='function'){
    var origMove=moveRoom;
    window.moveRoom=moveRoom=function(p,newRoom){
      var was=p&&p.room, r=origMove.apply(this,arguments);
      if(p&&!p._demo&&newRoom==='Treatment'&&was!=='Treatment'&&p.room==='Treatment'){ try{
        var active=(typeof isActive==='function')?isActive(p):!p.completed;
        if(active){ ensured[p.id]=1; ensureSheet(p,p.status==='Hospitalized'?'IP':'OP'); }
      }catch(e){ console.warn(e); } }
      return r;
    };
  }
  /* Triage edited after the sheet exists: refresh the triage entries on an open sheet. */
  function syncTriage(p){
    if(!ready()||!p||p._demo) return;
    var ref=DB.collection(COL).doc(sheetId(p)), who=me(), now=new Date();
    DB.runTransaction(function(t){ return t.get(ref).then(function(snap){
      if(!snap.exists) return; var d=snap.data()||{}; if(d.status!=='active') return;
      var tm=triageMarks(p,d.orders||{},who), upd=weightFix(p,d,{}), id=sheetId(p);
      if(writeDays(t,id,byDay(tm),now.toISOString())) upd.digest_dirty=true;
      if(!Object.keys(upd).length) return;
      upd.updated_at=now.toISOString(); upd.updated_by=who.initials; t.update(ref,upd);
    }); }).catch(function(e){ console.warn('[flow→sheet triage]',e); });
  }
  /* n250: called by saveTriageEdit itself (wrapping it missed the Save button, which holds the original) */
  window.fvAfterTriage=function(p){ if(!p||p._demo) return; setTimeout(function(){
    try{ syncTriage(p); }catch(e){ console.warn('[flow→sheet triage]',e); }
    try{ if(typeof window.fvRoundsTriage==='function') window.fvRoundsTriage(p); }catch(e){ console.warn('[triage → Rounds]',e); } },300); };
  var prevUndo=window.rdOnFlowUndo;
  window.rdOnFlowUndo=function(p){ var r; if(typeof prevUndo==='function'){ try{ r=prevUndo.apply(this,arguments); }catch(e){} } try{ undoSheet(p); }catch(e){} return r; };

  /* ---- background sweeps (cover every other path: drawer room picker, voice, new hospitalized arrivals, other screens, offline) ---- */
  var ensured={};
  function sweepTreatment(){
    try{ (PATIENTS||[]).forEach(function(p,i){
      if(!p||p._demo||ensured[p.id]||p.room!=='Treatment') return;
      if(typeof isActive==='function'&&!isActive(p)) return;
      ensured[p.id]=1;
      setTimeout(function(){ ensureSheet(p,p.status==='Hospitalized'?'IP':'OP',{createOnly:true,quiet:true})
        .then(function(r){ if(r==='created') announce(p,sheetId(p),'created',p.status==='Hospitalized'?'IP':'OP'); }); },i*150);
    }); }catch(e){ console.warn(e); }
  }
  function catchUpAdmitted(){
    try{ (PATIENTS||[]).filter(function(p){ return p&&p.status==='Admitted'&&!p._demo&&p.completedAt&&(typeof isTodayHosp!=='function'||isTodayHosp(p.completedAt)); })
      .forEach(function(p,i){ setTimeout(function(){ ensureSheet(p,'IP',{createOnly:true,quiet:true}).then(function(r){ if(r==='created'||r==='promoted') announce(p,sheetId(p),r,'IP'); }); },i*250); });
    }catch(e){ console.warn(e); }
  }
  var caught=false;
  setInterval(function(){
    var u=null; try{ u=AUTH&&AUTH.currentUser; }catch(e){}
    if(!u||typeof PATIENTS==='undefined'||!PATIENTS.length) return;
    if(!caught){ caught=true; catchUpAdmitted(); }
    sweepTreatment();
  },8000);

  /* ---- estimate sync: Rounds (low end, high end, bill) <-> treatment sheet (low, high, current charges) ----
     Rounds → sheet: any Rounds save whose numbers differ from the sheet's pushes them over.
     Sheet → Rounds: Treatment Sheets writes visits/{id}.rounds.auth directly; Flow picks it up from its normal listener. */
  function roundsEst(p){ var a=(typeof rdAuthRead==='function')?rdAuthRead(p):(p&&p.rounds&&p.rounds.auth); if(!a||a.estimate==null) return null;
    var hi=+a.estimate, lo=(a.estimateLow!=null?+a.estimateLow:Math.round(hi*.8)), cur=(a.bill!=null?+a.bill:null);
    return {low:lo,high:hi,current:cur,deposit:(a.deposited!=null?+a.deposited:null)}; }
  function sameEst(e,r){ return !!e&&+e.low===r.low&&+e.high===r.high&&(r.current==null||+e.current===r.current)&&((e.deposit==null?null:+e.deposit)===r.deposit); }
  function money0(n){ return '$'+Math.round(n).toLocaleString('en-US'); }
  var lastEstSig={};
  function pushEstimate(p,why){
    if(!ready()||!p||p._demo) return; var r=roundsEst(p); if(!r) return;
    var sig=r.low+'|'+r.high+'|'+r.current+'|'+r.deposit; if(lastEstSig[p.id]===sig) return; lastEstSig[p.id]=sig;
    var ref=DB.collection(COL).doc(sheetId(p)), who=me(), now=new Date(), FV=firebase.firestore.FieldValue;
    DB.runTransaction(function(t){ return t.get(ref).then(function(snap){
      if(!snap.exists) return; var d=snap.data()||{}; if(d.status!=='active') return;
      var e=(d.estimate&&typeof d.estimate==='object')?d.estimate:null; if(sameEst(e,r)) return;
      var est=Object.assign({approved_by:'Client — in person',approved_at:null,initials:'',plan:''},e||{},
        {low:r.low,high:r.high,current:(r.current!=null?r.current:(e&&e.current!=null?+e.current:0)),deposit:r.deposit,updated_at:now.toISOString(),updated_by:who.initials,updated_by_name:who.name,source:'rounds'});
      t.update(ref,{estimate:est,updated_at:now.toISOString(),updated_by:who.initials,
        audit:FV.arrayUnion(audit('Estimate updated in Rounds — <b>'+money0(r.low)+' – '+money0(r.high)+'</b>'+(r.current!=null?' · charges '+money0(r.current):'')+(r.deposit!=null?' · deposit '+money0(r.deposit):''),who,now))});
    }); }).catch(function(e){ lastEstSig[p.id]=null; console.warn('[rounds→sheet estimate]',e); });
  }
  /* sheet has an estimate but Rounds doesn't yet (e.g. estimate set on an OP sheet, then admitted): fill Rounds in */
  function pullEstimate(p){
    if(!ready()||!p||!p.rounds||roundsEst(p)) return;
    DB.collection(COL).doc(sheetId(p)).get().then(function(snap){
      var e=snap.exists&&snap.data().estimate; if(!e||!(+e.high>0)||roundsEst(p)) return;
      var a=rdAuth(p); a.estimate=+e.high; a.estimateLow=+e.low; if(e.current!=null) a.bill=+e.current; if(e.deposit!=null) a.deposited=+e.deposit;
      lastEstSig[p.id]=a.estimateLow+'|'+a.estimate+'|'+(a.bill!=null?a.bill:null)+'|'+(a.deposited!=null?a.deposited:null);
      try{ rdTouch(p,'Estimate from treatment sheet'); }catch(err){ try{ renderAll(); }catch(_){} }
    }).catch(function(){});
  }
  if(typeof rdTouch==='function'){
    var origTouch=rdTouch;
    window.rdTouch=rdTouch=function(p,what){ var r=origTouch.apply(this,arguments); try{ if(p) pushEstimate(p,what); }catch(e){} return r; };
  }
  /* ---- code status: Flow's CPR / DNR (staff or client via Care Connect) → the sheet ----
     DNR always wins. CPR keeps a more specific ALS / BLS the team set on the sheet. */
  var lastCode={};
  function syncCode(p){
    if(!ready()||!p||p._demo) return; var pref=p.resusPref; if(pref!=='CPR'&&pref!=='DNR') return;
    if(lastCode[p.id]===pref) return; lastCode[p.id]=pref;
    var ref=DB.collection(COL).doc(sheetId(p)), who=me(), now=new Date(), FV=firebase.firestore.FieldValue;
    DB.runTransaction(function(t){ return t.get(ref).then(function(snap){
      if(!snap.exists){ delete lastCode[p.id]; return; }
      var d=snap.data()||{}; if(d.status==='discharged'||d.status==='closed') return;
      var pt=d.patient||{}, cur=pt.code||'—';
      var next=pref==='DNR'?'DNR':((cur==='ALS'||cur==='BLS')?cur:'CPR');
      var al=Array.isArray(pt.alerts)?pt.alerts.slice():[], hasD=al.indexOf('DNR')>=0;
      if(next==='DNR'&&!hasD) al.unshift('DNR'); if(next!=='DNR'&&hasD) al=al.filter(function(x){ return x!=='DNR'; });
      if(next===cur&&hasD===(next==='DNR')) return;
      var src=p.resusSource==='staff_flow'?'in Flow':'by the client';
      t.update(ref,{'patient.code':next,'patient.alerts':al,updated_at:now.toISOString(),updated_by:who.initials,
        audit:FV.arrayUnion(audit('Code status set '+src+' — <b>'+next+'</b>',who,now))});
    }); }).catch(function(e){ delete lastCode[p.id]; console.warn('[flow→sheet code]',e); });
  }
  /* ---- patient flags (staff-only) follow the patient onto the sheet, like the code status (Oct 2026) ---- */
  var FLAG_K={safe:1,hand:1,med:1,iso:1,own:1}, lastFlags={};
  function flagsFor(p){ return (Array.isArray(p&&p.flags)?p.flags:[]).filter(function(f){ return f&&f.t&&FLAG_K[f.k]; }).slice(0,30).map(function(f){ return {k:f.k,t:String(f.t).slice(0,40),scope:f.scope==='visit'?'visit':'always'}; }); }
  function syncFlags(p){
    if(!ready()||!p||p._demo) return; var L=flagsFor(p), sig=JSON.stringify(L); if(lastFlags[p.id]===sig) return; lastFlags[p.id]=sig;
    var ref=DB.collection(COL).doc(sheetId(p)), who=me(), now=new Date(), FV=firebase.firestore.FieldValue;
    DB.runTransaction(function(t){ return t.get(ref).then(function(snap){
      if(!snap.exists){ delete lastFlags[p.id]; return; }
      var d=snap.data()||{}; if(d.status==='discharged'||d.status==='closed') return;
      var had=JSON.stringify((d.patient&&d.patient.flags)||[]); if(had===sig) return;
      t.update(ref,{'patient.flags':L,updated_at:now.toISOString(),updated_by:who.initials,
        audit:FV.arrayUnion(audit('Flags from Flow — '+(L.length?L.map(function(f){ return '<b>'+esc(f.t)+'</b>'; }).join(', '):'none'),who,now))});
    }); }).catch(function(e){ delete lastFlags[p.id]; console.warn('[flow→sheet flags]',e); });
  }
  function sweepCodes(){ try{ (PATIENTS||[]).forEach(function(p){ if(!p) return; var on=p.room==='Treatment'||p.status==='Hospitalized'||p.status==='Admitted'||ensured[p.id]||(p.tsSheet&&p.tsSheet.board);
      if(on){ syncCode(p); syncFlags(p); } }); }catch(e){} }
  setInterval(function(){ var u=null; try{ u=AUTH&&AUTH.currentUser; }catch(e){} if(u&&typeof PATIENTS!=='undefined') sweepCodes(); },8000);
  if(typeof setResusPref==='function'){
    var origResus=setResusPref;
    window.setResusPref=setResusPref=function(p,pref){ var r=origResus.apply(this,arguments); try{ if(p){ delete lastCode[p.id]; syncCode(p); } }catch(e){} return r; };
  }
  /* ---- Technician: replaces the Care Team card in the drawer; the tech follows the patient onto the treatment sheet (and My Board) ---- */
  var TECH_COLOR='#38BDD2';
  function techSlug(n){ return 'tech:'+String(n||'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''); }
  function techItem(n){ return {id:techSlug(n),name:n,initials:String(n).split(/\s+/).map(function(w){ return w[0]||''; }).join('').slice(0,2).toUpperCase(),color:TECH_COLOR}; }
  var NO_TECH={id:'none',name:'No technician',initials:'',color:'#7A9BB5'};
  function techNow(p){ var a=(typeof ctCurrent==='function')?ctCurrent(p,'technician'):[]; return a.length?a[a.length-1]:null; }
  function techAt(p){ var L=(typeof ctList==='function')?ctList(p).filter(function(a){ return a.role==='technician'; }):[]; return L.reduce(function(m,a){ var t=String(a.updatedAt||''); return t>m?t:m; },''); }
  function setTech(p,id){
    var cur=techNow(p); if(id==='none'?!cur:(cur&&cur.staffId===id)) return;
    ctCurrent(p,'technician').slice().forEach(function(a){ ctEndAssignment(p,a,id==='none'?'unassigned':'replaced'); });
    if(id==='none'){ p.timeline.push({label:'Technician unassigned',at:new Date(),meta:CURRENT_USER}); notify('Technician removed',esc(p.name||''),{icon:'doctor',color:'var(--accent)'}); renderAll(); if(activePatient===p.id) fillDrawer(p); }
    else { var it=(window.FV_TECHS||[]).map(techItem).find(function(x){ return x.id===id; })||(cur&&cur.staffId===id?techItem(cur.staffName):null); if(!it) return;
      ctAssign(p,'technician',{id:it.id,name:it.name,kind:'manual'}); }
    delete lastTech[p.id]; setTimeout(function(){ syncTech(p); },300);
  }
  /* Flow → sheet: the newest change wins (a tech set on the sheet itself is newer until someone changes it here) */
  var lastTech={};
  function syncTech(p){
    if(!ready()||!p||p._demo||typeof ctList!=='function') return; var at=techAt(p); if(!at) return;
    var cur=techNow(p), name=cur?(cur.staffName||null):null, sig=(name||'')+'|'+at; if(lastTech[p.id]===sig) return; lastTech[p.id]=sig;
    var ref=DB.collection(COL).doc(sheetId(p)), who=me(), now=new Date(), FV=firebase.firestore.FieldValue;
    DB.runTransaction(function(t){ return t.get(ref).then(function(snap){
      if(!snap.exists) return; var d=snap.data()||{}, pt=d.patient||{}; if(d.status==='closed') return;
      if((pt.tech||null)===name) return; if(String(pt.tech_at||'')>at) return;
      t.update(ref,{'patient.tech':name,'patient.tech_at':at,updated_at:now.toISOString(),updated_by:who.initials,
        audit:FV.arrayUnion(audit(name?'Technician assigned in Flow — <b>'+esc(name)+'</b>':'Technician unassigned in Flow',who,now))});
    }); }).catch(function(e){ delete lastTech[p.id]; console.warn('[flow→sheet tech]',e); });
  }
  /* Flow → sheet: the current doctor (Flow's doctor / Rounds' Current) and Rounds' Next doctor — a handoff in either app shows in both */
  var lastDoc={};
  function syncDoctor(p){
    if(!ready()||!p||p._demo) return; var cur=(p.doctor&&p.doctor!=='unassigned')?doctorName(p.doctor):'';
    var inRounds=!!(p.rounds&&typeof p.rounds==='object'), nx=inRounds&&p.rounds.next, nxName=nx&&nx.docId?doctorName(nx.docId):'';
    var sig=cur+'|'+(inRounds?nxName:'~'); if(lastDoc[p.id]===sig) return; lastDoc[p.id]=sig;
    var ref=DB.collection(COL).doc(sheetId(p)), who=me(), now=new Date(), FV=firebase.firestore.FieldValue;
    DB.runTransaction(function(t){ return t.get(ref).then(function(snap){
      if(!snap.exists) return; var d=snap.data()||{}, pt=d.patient||{}, upd={}, msg=[]; if(d.status==='closed') return;
      if(cur&&pt.doctor!==cur){ upd['patient.doctor']=cur; upd['patient.doctor_at']=now.toISOString(); msg.push('Doctor in Flow — <b>'+esc(cur)+'</b>'); }
      if(inRounds){ var have=(pt.doctor_next&&pt.doctor_next.name)||''; if(have!==nxName&&!(nxName&&nxName===(upd['patient.doctor']||pt.doctor))){
        upd['patient.doctor_next']=nxName?{name:nxName,at:nx.at||now.toISOString(),by:nx.by||'Rounds'}:null; msg.push(nxName?'Next doctor in Rounds — <b>'+esc(nxName)+'</b>':'Next doctor cleared in Rounds'); } }
      if(!msg.length) return;
      upd.updated_at=now.toISOString(); upd.updated_by=who.initials; upd.audit=FV.arrayUnion(audit(msg.join(' · '),who,now)); t.update(ref,upd);
    }); }).catch(function(e){ delete lastDoc[p.id]; console.warn('[flow→sheet doctor]',e); });
  }
  setInterval(function(){ var u=null; try{ u=AUTH&&AUTH.currentUser; }catch(e){} if(!u||typeof PATIENTS==='undefined') return;
    try{ PATIENTS.forEach(function(p){ if(p&&(p.room==='Treatment'||p.status==='Hospitalized'||p.status==='Admitted'||ensured[p.id])){ syncTech(p); syncDoctor(p); } }); }catch(e){} },8000);
  window.fvAdmitSheet={syncTech:syncTech,syncDoctor:syncDoctor,syncCode:syncCode,sweepCodes:sweepCodes,ensure:ensureSheet,create:function(p,o){ return ensureSheet(p,'IP',o); },closeOP:closeOP,id:sheetId,undo:undoSheet,pushEstimate:pushEstimate,pullEstimate:pullEstimate,sweep:sweepTreatment,triageMarks:triageMarks,syncTriage:syncTriage};
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,18071)}

/* script */

/* ═════════ FLOW ⇄ OR (Oct 2026) ═════════
   A surgical case lives on the patient's treatment sheet (sheets/{id}.surgery) — the record Flow, Treatment Sheets and Pravix OR share.
     · Book surgery (drawer → Surgery): starts the outpatient sheet if there isn't one yet (as moving to Treatment does), then puts the case
       on it. Pravix OR shows it straight away, with readiness filled in from the visit and the sheet.
     · Pravix OR sends every step back to the visit (visits/{id}.or_status): the board card says "OR 2 · 2:30" → "In surgery · OR 2" →
       "Recovery", and the drawer's Surgery card follows along.
     · OR's hand-off to ICU / Ward / Treatment admits an outpatient (visits/{id}.admit_request → fvAdmitRequests); once the case is done,
       Rounds gets a Surgery line (procedure, surgeon, room, times, destination) — once per case.
   Staff-only: never shown on the family tracker or the waiting-room screen. */
try{(function(){
  if(typeof completePatient!=='function') return;
  var LOBBY=/[?&](display|tv|lobby)=?/.test(location.search);
  var OR_URL='https://shoreline.pravix.app/or/';
  var ROOMS=[{id:'or1',name:'OR 1',service:'Orthopedics / Neurology'},{id:'or2',name:'OR 2',service:'Soft Tissue / Emergency'}];
  var SURGEONS=[{id:'galano',name:'Dr. Galano'},{id:'nolte',name:'Dr. Nolte'},{id:'giannetto',name:'Dr. Giannetto'}];   /* = Pravix OR */
  var PROC={'TPLO':'Orthopedics','Fracture Repair':'Orthopedics','Arthroscopy':'Orthopedics','Hemilaminectomy':'Neurology','GDV Surgery':'Emergency',
    'Splenectomy':'Soft Tissue','Exploratory Laparotomy':'Soft Tissue','Foreign Body Removal':'Soft Tissue','Cystotomy':'Soft Tissue','Mass Removal':'Soft Tissue',
    'Thoracotomy':'Soft Tissue','Total Ear Canal Ablation':'Soft Tissue','Liver Lobectomy':'Soft Tissue','Perineal Urethrostomy':'Soft Tissue'};
  var LIVE_ST=['in_room','anesthesia_started','procedure_started','closing','procedure_finished'], REC_ST=['out_of_room','recovery'], DONE_ST=['recovery_complete','out_of_recovery','complete'];
  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function pad(n){ return (n<10?'0':'')+n; }
  function isoDay(d){ return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()); }
  function clock(iso){ if(!iso) return ''; var d=new Date(iso); if(isNaN(d)) return ''; var h=d.getHours(), m=d.getMinutes(); return (h%12||12)+':'+pad(m)+' '+(h<12?'AM':'PM'); }
  function minClock(m){ var h=Math.floor(m/60)%24, mm=Math.round(m%60); return (h%12||12)+':'+pad(mm)+' '+(h<12?'AM':'PM'); }
  function me(){ var u=null; try{ u=(typeof AUTH!=='undefined'&&AUTH&&AUTH.currentUser)||null; }catch(e){}
    var name=(typeof CURRENT_USER==='string'&&CURRENT_USER)||(u&&(u.displayName||u.email))||'Flow';
    return {name:name,uid:u?u.uid:null,initials:name.split(/\s+/).map(function(w){ return w[0]||''; }).join('').slice(0,2).toUpperCase()}; }
  function ok(){ return !LOBBY&&typeof DB!=='undefined'&&DB&&window.fvAdmitSheet&&!document.body.classList.contains('client-mode')&&!document.body.classList.contains('tv-mode'); }
  function curP(p){ return (p&&typeof PATIENTS!=='undefined'&&PATIENTS.find(function(x){ return x.id===p.id; }))||p; }
  function today(s){ return !!s&&String(s.date||'')===isoDay(new Date()); }
  function open(s){ return !!s&&s.status!=='cancelled'&&DONE_ST.indexOf(s.status)<0; }
  function caseLink(id){ return OR_URL+'#case='+encodeURIComponent(id||''); }

  /* ---------- the board card ---------- */
  window.fvOrChip=function(p){ var s=p&&p.orStatus; if(!s||!open(s)||(!today(s)&&LIVE_ST.indexOf(s.status)<0&&REC_ST.indexOf(s.status)<0)) return '';
    var live=LIVE_ST.indexOf(s.status)>-1, rec=REC_ST.indexOf(s.status)>-1;
    var t=live?'In surgery · '+esc(s.room):rec?'Recovery':esc(s.room)+' · '+clock(s.sched).replace(' ',' ');
    return '<div class="fv-or-chip'+(live?' live':rec?' rec':'')+'" title="'+esc((s.proc||'Surgery')+' · '+(s.surgeon||'')+' · '+(s.label||''))+'"><i></i>'+t+'</div>'; };

  /* ---------- the drawer: Surgery ---------- */
  var SG_IC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4.5l5 5L9 20H4v-5z"/><path d="M12.5 6.5l5 5"/></svg>';
  function card(p){ var s=p.orStatus, booked=s&&s.case&&s.status!=='cancelled';
    var head='<div class="rec-ic">'+SG_IC+'</div><div class="rec-title">Surgery</div>';
    if(!booked||(!open(s)&&!today(s))) return '<div class="rec-card fv-or-card"><div class="rec-head">'+head+'<button class="rec-req" type="button" data-fvor="book">Book surgery</button></div></div>';
    var st=LIVE_ST.indexOf(s.status)>-1?'live':REC_ST.indexOf(s.status)>-1?'rec':DONE_ST.indexOf(s.status)>-1?'done':'sched';
    var chip='<span class="rec-chip fv-or-st '+st+'">'+esc(st==='done'?(s.dest?'Done · '+s.dest:'Done'):s.label||'Scheduled')+'</span>';
    var when=(today(s)?'':String(s.date||'').slice(5).replace('-','/')+' ')+clock(s.sched);
    var line=[s.proc,s.room,st==='sched'?when:st==='live'?'in '+clock(s.in):st==='rec'?'out '+clock(s.out):'',s.surgeon].filter(Boolean).map(esc).join(' · ');
    return '<div class="rec-card fv-or-card"><div class="rec-head">'+head+chip+'<a class="rec-link" href="'+caseLink(s.case)+'" target="_blank" rel="noopener">Open in OR</a></div><div class="rec-summary">'+line+'</div></div>'; }
  function mount(p){ var m=document.getElementById('fvOrMount');
    if(!m){ var r=document.getElementById('recordsMount'); if(!r) return; m=document.createElement('div'); m.id='fvOrMount'; r.insertAdjacentElement('afterend',m); }
    if(!p||p._demo&&!window.FV_OR_DEMO){ m.innerHTML=''; return; } m.innerHTML=card(p); m.setAttribute('data-pid',p.id); }
  if(typeof fillDrawer==='function'){ var _fd=fillDrawer;
    window.fillDrawer=fillDrawer=function(p){ var r=_fd.apply(this,arguments); try{ if(ok()||window.FV_OR_DEMO) mount(p); }catch(e){ console.warn('[flow OR card]',e); } return r; }; }
  document.addEventListener('click',function(e){ var b=e.target&&e.target.closest&&e.target.closest('[data-fvor="book"]'); if(!b) return; e.preventDefault();
    var m=document.getElementById('fvOrMount'), id=m&&m.getAttribute('data-pid'), p=id&&PATIENTS.find(function(x){ return String(x.id)===id; }); if(p) bookOpen(p); });

  /* ---------- Book surgery ---------- */
  var BK=null;
  function seg(name,opts,val){ return '<div class="ap-seg fv-or-seg" data-seg="'+name+'" style="grid-template-columns:repeat('+opts.length+',1fr)">'+opts.map(function(o){ return '<button type="button" class="ap-seg-btn'+(o[0]===val?' active':'')+'" data-v="'+esc(o[0])+'">'+esc(o[1])+'</button>'; }).join('')+'</div>'; }
  function segVal(name){ var b=document.querySelector('#fvOrModal [data-seg="'+name+'"] .active'); return b?b.getAttribute('data-v'):''; }
  function ensureModal(){ if(document.getElementById('fvOrModal')) return;
    var sc=document.createElement('div'); sc.className='addpt-scrim'; sc.id='fvOrScrim'; sc.onclick=bookClose;
    var md=document.createElement('div'); md.className='addpt-modal fv-or-modal'; md.id='fvOrModal'; md.setAttribute('role','dialog'); md.setAttribute('aria-modal','true'); md.setAttribute('aria-labelledby','fvOrTitle');
    md.innerHTML='<div class="addpt-head"><div class="aph-title"><span class="aph-ic">'+SG_IC+'</span><div><div class="aph-t" id="fvOrTitle">Book surgery</div><div class="aph-sub" id="fvOrSub"></div></div></div>'
      +'<button class="close" type="button" aria-label="Close" data-fvor-x><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button></div>'
      +'<div class="addpt-body" id="fvOrBody"></div><div class="addpt-foot" id="fvOrFoot"></div>';
    document.body.appendChild(sc); document.body.appendChild(md);
    md.addEventListener('click',function(e){ var x=e.target.closest('[data-fvor-x]'); if(x){ bookClose(); return; } var b=e.target.closest('.fv-or-seg .ap-seg-btn'); if(!b) return;
      b.parentNode.querySelectorAll('.ap-seg-btn').forEach(function(y){ y.classList.toggle('active',y===b); }); if(b.parentNode.getAttribute('data-seg')==='type'&&b.getAttribute('data-v')==='emergency') pickRoomFor('GDV Surgery'); });
    md.addEventListener('keydown',function(e){ if(e.key==='Escape'){ e.stopPropagation(); bookClose(); } }); }
  function pickRoomFor(proc){ var sv=PROC[proc]||'Soft Tissue', r=/Orthopedics|Neurology/.test(sv)?'or1':'or2';
    document.querySelectorAll('#fvOrModal [data-seg="room"] .ap-seg-btn').forEach(function(y){ y.classList.toggle('active',y.getAttribute('data-v')===r); }); }
  function bookOpen(p){ ensureModal(); BK={p:p}; var d=new Date(), nowM=d.getHours()*60+d.getMinutes(), def=Math.min(21*60,Math.ceil((nowM+60)/15)*15), times=[];
    for(var m=7*60;m<=22*60;m+=15) times.push(m);
    var days=[[isoDay(d),'Today']]; for(var i=1;i<=7;i++){ var x=new Date(d); x.setDate(d.getDate()+i); days.push([isoDay(x),i===1?'Tomorrow':x.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})]); }
    document.getElementById('fvOrSub').textContent=((p.name||'')+' '+(p.last||'')).trim();
    document.getElementById('fvOrBody').innerHTML=
      '<div class="ap-sect"><h4>Procedure</h4><div class="ap-grid c2"><div class="ap-field"><label for="fvOrProc">Procedure</label><input class="ap-input" id="fvOrProc" list="fvOrProcs" placeholder="e.g. Foreign Body Removal" autocomplete="off" value="'+esc(/foreign body/i.test(p.reason||'')?'Foreign Body Removal':'')+'"><datalist id="fvOrProcs">'+Object.keys(PROC).map(function(k){ return '<option value="'+esc(k)+'">'; }).join('')+'</datalist></div>'
      +'<div class="ap-field"><label>Side</label>'+seg('lat',[['','None'],['Left','Left'],['Right','Right'],['Bilateral','Both']],'')+'</div></div></div>'
      +'<div class="ap-sect"><h4>Team &amp; room</h4><div class="ap-grid c2"><div class="ap-field"><label>Surgeon</label>'+seg('surgeon',SURGEONS.map(function(s){ return [s.id,s.name]; }),'')+'</div>'
      +'<div class="ap-field"><label>Room</label>'+seg('room',ROOMS.map(function(r){ return [r.id,r.name]; }),'or2')+'</div></div></div>'
      +'<div class="ap-sect"><h4>When</h4><div class="ap-grid c3"><div class="ap-field"><label for="fvOrDate">Day</label><select class="ap-input ap-select" id="fvOrDate">'+days.map(function(x){ return '<option value="'+x[0]+'">'+esc(x[1])+'</option>'; }).join('')+'</select></div>'
      +'<div class="ap-field"><label for="fvOrTime">Time</label><select class="ap-input ap-select" id="fvOrTime">'+times.map(function(m){ return '<option value="'+m+'"'+(m===def?' selected':'')+'>'+minClock(m)+'</option>'; }).join('')+'</select></div>'
      +'<div class="ap-field"><label for="fvOrDur">About</label><select class="ap-input ap-select" id="fvOrDur">'+[30,45,60,75,90,120,150,180,240].map(function(m){ return '<option value="'+m+'"'+(m===90?' selected':'')+'>'+(m<60?m+' min':(m%60?Math.floor(m/60)+' h '+m%60+' min':m/60+' h'))+'</option>'; }).join('')+'</select></div></div>'
      +'<div class="ap-field" style="margin-top:13px"><label>Type</label>'+seg('type',[['scheduled','Scheduled'],['addon','Add-on'],['emergency','Emergency']],'addon')+'</div></div>'
      +'<div class="ap-sect"><h4>Note <span style="text-transform:none;letter-spacing:0;font-weight:500">· optional</span></h4><input class="ap-input" id="fvOrNote" placeholder="Anything the OR team should know"></div>'
      +'<div class="fv-or-err" id="fvOrErr" role="alert"></div>';
    document.getElementById('fvOrFoot').innerHTML='<button class="btn" type="button" data-fvor-x>Cancel</button><button class="btn primary" type="button" id="fvOrGo">Book surgery</button>';
    document.getElementById('fvOrGo').onclick=bookSave;
    var pr=document.getElementById('fvOrProc'); pr.addEventListener('change',function(){ if(PROC[pr.value]) pickRoomFor(pr.value); }); if(pr.value) pickRoomFor(pr.value);
    document.getElementById('fvOrScrim').classList.add('open'); document.getElementById('fvOrModal').classList.add('open'); setTimeout(function(){ pr.focus(); },60); }
  function bookClose(){ var a=document.getElementById('fvOrScrim'), b=document.getElementById('fvOrModal'); if(a) a.classList.remove('open'); if(b) b.classList.remove('open'); BK=null; }
  function err(t){ var e=document.getElementById('fvOrErr'); if(e) e.textContent=t||''; }
  function bookSave(){ if(!BK) return; var p=curP(BK.p), proc=(document.getElementById('fvOrProc').value||'').trim(), sg=segVal('surgeon');
    if(!proc){ err('Enter the procedure.'); document.getElementById('fvOrProc').focus(); return; }
    if(!sg){ err('Choose the surgeon.'); return; }
    var lat=segVal('lat')||null, type=segVal('type')||'scheduled', room=segVal('room')||'or2', date=document.getElementById('fvOrDate').value, sched=+document.getElementById('fvOrTime').value, dur=+document.getElementById('fvOrDur').value, note=(document.getElementById('fvOrNote').value||'').trim();
    var who=me(), at=new Date(), nm=at.getHours()*60+at.getMinutes(), id='c'+at.getTime().toString(36);
    var s={id:id, procedure:proc, laterality:lat, service:PROC[proc]||'Soft Tissue', surgeonId:sg, anesthesiaId:null, techId:null, assistantIds:[], roomId:room, date:date, sched:sched, dur:dur,
      type:type, priority:type==='emergency'?'emergency':type==='addon'?'urgent':'routine', asa:null, status:'scheduled', events:[{status:'scheduled',t:date===isoDay(at)?nm:0}],
      readiness:{}, rman:{}, readinessNotes:{}, delay:null, timeout:{done:false,t:null,checks:{}}, intraop:[], implants:[], specimens:[], kura:[], drugs:[], anesthesia:null, recovery:{}, record:null, prefCardId:null,
      notes:note, src:'flow', bookedBy:who.name, bookedUid:who.uid, bookedAt:at.toISOString()};
    var go=document.getElementById('fvOrGo'); go.disabled=true; go.textContent='Booking…'; err('');
    if(window.FV_OR_DEMO){ p.orStatus=statusOf(s); bookClose(); done(p,s); return; }
    var board=(p.status==='Hospitalized'||p.status==='Admitted'||(p.tsSheet&&p.tsSheet.board==='IP'))?'IP':'OP';
    Promise.resolve(fvAdmitSheet.ensure(p,board,{quiet:true})).then(function(res){ if(res==='error'||res==='closed'||res==null) throw new Error('sheet:'+res);
      var ref=DB.collection('sheets').doc(fvAdmitSheet.id(p)), FV=firebase.firestore.FieldValue;
      return DB.runTransaction(function(t){ return t.get(ref).then(function(snap){ var d=snap.exists&&snap.data(); if(!d) throw new Error('no sheet');
        var old=d.surgery; if(old&&open(old)&&old.id) throw new Error('booked:'+(old.procedure||''));
        var upd={surgery:s, updated_at:at.toISOString(), updated_by:who.initials,
          audit:FV.arrayUnion({at:at.toISOString(),type:'doctor',desc:'Surgery booked in Flow — <b>'+esc(proc+(lat?' — '+lat:''))+'</b> · '+esc((ROOMS.find(function(r){ return r.id===room; })||{}).name||'OR')+' · '+minClock(sched)+' · '+esc((SURGEONS.find(function(x){ return x.id===sg; })||{}).name||''),who:who.initials,uid:who.uid})};
        if(old&&old.id) upd.surgery_past=FV.arrayUnion(old);
        var al=p.intake&&p.intake.allergies; if(al&&String(al).trim()) upd['patient.allergies']=String(al).trim().slice(0,200);
        t.update(ref,upd); }); }); })
    .then(function(){ var os=statusOf(s); p.orStatus=os; DB.collection('visits').doc(String(p.id)).update({or_status:Object.assign({},os,{at:at.toISOString(),by:who.name})}).catch(function(e){ console.warn('[flow → OR status]',e); });
      bookClose(); done(p,s); })
    .catch(function(e){ console.warn('[book surgery]',e); go.disabled=false; go.textContent='Book surgery'; var m=String(e&&e.message||'');
      err(m.indexOf('booked:')===0?'There’s already a surgery booked for '+(p.name||'this patient')+' ('+m.slice(7)+'). Change it in the OR.':'Couldn’t book it — check the connection and try again.'); }); }
  function statusOf(s){ var r=ROOMS.find(function(x){ return x.id===s.roomId; })||ROOMS[1], sg=SURGEONS.find(function(x){ return x.id===s.surgeonId; });
    var d=new Date(s.date+'T00:00:00'); d.setMinutes(s.sched);
    return {case:s.id,status:'scheduled',label:'Scheduled',stage:'scheduled',room:r.name,proc:s.procedure+(s.laterality?' — '+s.laterality:''),surgeon:sg?sg.name:'',date:s.date,sched:d.toISOString(),in:null,out:null,dest:null,sent:false}; }
  function done(p,s){ try{ p.timeline=p.timeline||[]; p.timeline.push({label:'Surgery booked',at:new Date(),meta:s.procedure+' · '+(statusOf(s).room)+' · '+minClock(s.sched)}); }catch(e){}
    try{ notify('Surgery booked', esc(p.name||'Patient')+' · '+esc(s.procedure)+' · <a href="'+caseLink(s.id)+'" target="_blank" rel="noopener" style="color:var(--accent);font-weight:700;text-decoration:none">Open in OR ›</a>',{icon:'info',color:'var(--accent)',dur:8000}); }catch(e){}
    try{ if(typeof renderAll==='function') renderAll(); }catch(e){} try{ if(typeof fillDrawer==='function'&&typeof activePatient!=='undefined'&&activePatient===p.id) fillDrawer(p); else mount(p); }catch(e){} }
  window.fvBookSurgery=bookOpen;

  /* ---------- Rounds: the surgery, once per case ---------- */
  function roundsLine(p){ var s=p.orStatus, r=p.rounds; if(!s||!s.case||!r||r.outcome||!Array.isArray(r.events)||DONE_ST.indexOf(s.status)<0) return;
    var eid='or_'+s.case, added=false;   /* n118: the surgery line, then each intra-op event and the recovery, once each */
    function put(id,at,text,by){ if(r.events.some(function(e){ return e&&e.id===id; })) return; r.events.push({id:id,at:at,text:text,by:by||null,kind:'clinical'}); added=true; }
    var bits=[s.proc,s.surgeon,s.room].filter(Boolean), tm=[s.in?'in '+clock(s.in):'',s.out?'out '+clock(s.out):''].filter(Boolean).join(', ');
    put(eid,(s.out||s.at||new Date().toISOString()),'Surgery — '+bits.join(' · ')+(tm?' · '+tm:'')+(s.dest?' → '+s.dest:''),s.surgeon);
    (Array.isArray(s.notes)?s.notes:[]).slice(0,8).forEach(function(n,i){ if(n&&n.text) put(eid+'_i'+i,(n.at||s.out||s.at||new Date().toISOString()),'Intra-op — '+String(n.text),s.surgeon); });
    var c=s.rec; if(c){ var rb=[c.ext?'extubated '+clock(c.ext):'',c.temp?'T '+c.temp:'',c.pain?'pain '+c.pain:'',c.o2?'O₂ '+c.o2:'',c.incision?'incision '+String(c.incision).toLowerCase():'',
        c.meds?'meds: '+c.meds:'',c.complications&&!/^none\.?$/i.test(String(c.complications).trim())?'complications: '+c.complications:''].filter(Boolean);
      if(rb.length) put(eid+'_rec',(c.at||s.out||s.at||new Date().toISOString()),'Recovery — '+rb.join(' · '),null); }
    if(!added) return;
    r.events.sort(function(x,y){ return new Date(x.at)-new Date(y.at); });
    try{ if(typeof rdTouch==='function') rdTouch(p,'Surgery from OR'); }catch(e){} }
  setInterval(function(){ if(!ok()||typeof PATIENTS==='undefined') return; try{ PATIENTS.forEach(function(p){ if(p&&!p._demo&&p.orStatus) roundsLine(p); }); }catch(e){} },4000);
  window.fvOrRoundsLine=roundsLine;
  /* the portal nav in Treatment Sheets and OR links to Ultrasound and Rounds as Flow#app=ultrasound / #app=rounds */
  /* Flow hides its views while it opens straight into Rounds / Ultrasound (html.pvx-app-boot, set at the top of <body>), so the Flow
     board never flashes first: switch now, again once Flow's own start-up has run, then show the page */
  function bootDone(){ document.documentElement.classList.remove('pvx-app-boot'); }
  function appFromHash(keep){ var m=String(location.hash||'').match(/app=(rounds|ultrasound|flow)/); if(!m||typeof switchApp!=='function'){ if(keep!==true) bootDone(); return; }
    try{ switchApp(m[1]); if(keep!==true) history.replaceState(null,'',location.pathname+location.search); }catch(e){ console.warn('[nav]',e); }
    if(keep!==true) requestAnimationFrame(function(){ requestAnimationFrame(bootDone); }); }
  appFromHash(true);
  setTimeout(appFromHash,250); setTimeout(bootDone,2500); window.addEventListener('hashchange',appFromHash);
  /* Logout from any other Pravix page (Directory, SGVP, Scheduling…) lands on Flow at #logout: sign out here too, then Flow's sign-in */
  function logoutFromHash(){ if(!/(^#|&)logout\b/.test(String(location.hash||''))) return; try{ history.replaceState(null,'',location.pathname+location.search); }catch(e){}
    try{ if(typeof logout==='function') logout(); else if(typeof AUTH!=='undefined'&&AUTH) AUTH.signOut(); }catch(e){ console.warn('[logout]',e); } }
  setTimeout(logoutFromHash,600); window.addEventListener('hashchange',logoutFromHash);
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,18427)}

/* script */

/* ═════════ ROUNDS ⇄ TREATMENT SHEET — discharge (Oct 2026) ═════════
   The doctor plans the discharge in Rounds; whoever is with the patient discharges on the treatment sheet. One Discharge button.
     · Rounds → sheet: Discharge Readiness "Likely today" / "Possible today" and its checklist travel to the sheet
       (sheets/{id}.patient.discharge_plan). The sheet shows it in the header with the Discharge button, the IP Board row gets a chip,
       and the Rounds row says GOING HOME TODAY.
     · Sheet → everything else: when the sheet closes (charge check, then how the stay ended), the admission ends in Rounds
       (rounds.outcome → the Rounds archive), the board card goes, and the family tracker gets its ending (visit_end, from the outcome).
     · Rounds' "End admission…" sends an admitted patient with an open sheet to the sheet, so nobody discharges in two places.
   Staff-only: none of this is on the family tracker or the waiting-room screen (the tracker only sees the ending). */
try{(function(){
  if(typeof completePatient!=='function') return;
  var LOBBY=/[?&](display|tv|lobby)=?/.test(location.search);
  var TS_URL='/treatment/';
  /* how the stay ended on the sheet → the Rounds outcome (RD_OUTCOMES; 'Admitted in error' is its own ending) */
  var OUT={home:'Discharged',ama:'Discharged',transfer:'Transferred',euth:'Euthanized',died:'Deceased',error:'Admitted in error'};
  var LEGACY={discharged:'Discharged',transferred:'Transferred',deceased:'Deceased',cancelled:'Admitted in error'};
  var LIKELY={likely:'Likely today',possible:'Possible today'};
  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]; }); }
  function pad(n){ return (n<10?'0':'')+n; }
  function dk(d){ return d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate()); }
  function me(){ var u=null; try{ u=(typeof AUTH!=='undefined'&&AUTH&&AUTH.currentUser)||null; }catch(e){}
    var name=(typeof CURRENT_USER==='string'&&CURRENT_USER)||(u&&(u.displayName||u.email))||'Flow';
    return {name:name,uid:u?u.uid:null,initials:name.split(/\s+/).map(function(w){ return w[0]||''; }).join('').slice(0,2).toUpperCase()}; }
  function ok(){ return !LOBBY&&typeof DB!=='undefined'&&DB&&window.fvAdmitSheet&&!document.body.classList.contains('client-mode')&&!document.body.classList.contains('tv-mode'); }
  function signedIn(){ try{ return !!(AUTH&&AUTH.currentUser); }catch(e){ return false; } }
  function sid(p){ return fvAdmitSheet.id(p); }
  function inRounds(p){ return !!(p&&p.rounds&&typeof p.rounds==='object'&&!p.rounds.outcome); }
  function sheetLink(id,go){ return TS_URL+'#sheet='+encodeURIComponent(id)+(go?'&discharge=1':''); }

  /* ---------- Rounds → sheet: the plan ---------- */
  function planFor(p){ var r=p.rounds, d=r&&r.discharge; if(!d||!LIKELY[d.likely]) return null;
    var a=(r.audit||[]).slice().reverse().find(function(x){ return x&&/^Discharge · (likely|possible)/i.test(x.what||''); })||{};
    var list=(Array.isArray(d.checklist)?d.checklist:[]).filter(function(c){ return c&&c.label; }).slice(0,12).map(function(c){ return {t:String(c.label).slice(0,60),done:!!c.done}; });
    return {k:d.likely,label:LIKELY[d.likely],at:a.at||null,by:a.by||null,list:list}; }
  var lastPlan={};
  function syncPlan(p){
    if(!ok()||!p||p._demo||!inRounds(p)) return; var pl=planFor(p), sig=JSON.stringify(pl); if(lastPlan[p.id]===sig) return; lastPlan[p.id]=sig;
    var ref=DB.collection('sheets').doc(sid(p)), who=me(), now=new Date(), FV=firebase.firestore.FieldValue;
    DB.runTransaction(function(t){ return t.get(ref).then(function(snap){
      if(!snap.exists){ delete lastPlan[p.id]; return; }
      var d=snap.data()||{}, had=(d.patient&&d.patient.discharge_plan)||null; if(d.status==='closed') return;
      if(JSON.stringify(had)===sig) return;
      var upd={'patient.discharge_plan':pl,updated_at:now.toISOString(),updated_by:who.initials};
      if((had&&had.k)!==(pl&&pl.k)) upd.audit=FV.arrayUnion({at:now.toISOString(),type:'doctor',desc:pl?'Discharge planned in Rounds — <b>'+esc(pl.label)+'</b>':'Discharge plan cleared in Rounds',who:who.initials,uid:who.uid});
      t.update(ref,upd);
    }); }).catch(function(e){ delete lastPlan[p.id]; console.warn('[rounds→sheet discharge]',e); });
  }
  setInterval(function(){ if(!signedIn()||typeof PATIENTS==='undefined') return; try{ PATIENTS.forEach(function(p){ if(p&&p.rounds) syncPlan(p); }); }catch(e){} },8000);

  /* ---------- sheet → Rounds, board, tracker: the sheet closed ---------- */
  function outcomeOf(d){ var k=d&&d.outcome&&d.outcome.k; return OUT[k]||LEGACY[String(d&&d.closed_reason||'').toLowerCase()]||null; }
  function endAdmission(p,d){
    var type=outcomeOf(d); if(!type||!inRounds(p)) return false;
    var by=d.closed_by||(d.outcome&&d.outcome.by)||'Treatment sheet', at=d.closed_at||new Date().toISOString(), lab=(d.outcome&&d.outcome.label)||type;
    p.rounds.outcome={type:type,at:at,by:by};
    p.timeline=p.timeline||[]; p.timeline.push({label:type,at:new Date(at),meta:'Treatment sheet · '+by});
    try{ if(typeof rdExpanded!=='undefined'&&rdExpanded===p.id) rdExpanded=null; }catch(e){}
    try{ rdTouch(p,'Admission ended on the treatment sheet · '+lab); }catch(e){ try{ renderAll(); }catch(_){} }
    if(p.status==='Hospitalized'&&!p.completed){ try{ completePatient(p,(type==='Euthanized'||type==='Deceased')?type:'Discharged'); }catch(e){} }   /* a direct admit leaves the board too */
    try{ if(window.fvSheetSeen) fvSheetSeen(p,'closed'); }catch(e){}
    try{ notify(type==='Discharged'?'Went home':type,esc(((p.name||'')+' '+(p.last||'')).trim())+' · '+esc(lab)+' on the treatment sheet',{icon:'info',color:'var(--s-admitted)',dur:7000}); }catch(e){}
    return true; }
  var claimed={};
  /* one screen ends it: claim the closed sheet first (rounds_ended_at), so two Flow screens never write the ending twice */
  function onClosed(id,d){ if(claimed[id]||!d||d.status!=='closed'||d.rounds_ended_at) return;
    var p=(PATIENTS||[]).find(function(x){ return x&&!x._demo&&sid(x)===id; }); if(!p||!inRounds(p)||!outcomeOf(d)) return;
    claimed[id]=1; var ref=DB.collection('sheets').doc(id), now=new Date().toISOString();
    DB.runTransaction(function(t){ return t.get(ref).then(function(s){ var x=s.exists&&s.data(); if(!x||x.status!=='closed'||x.rounds_ended_at) return null;
        t.update(ref,{rounds_ended_at:now,rounds_ended_by:me().initials}); return x; }); })
      .then(function(x){ if(x) endAdmission(p,x); else delete claimed[id]; })
      .catch(function(e){ delete claimed[id]; console.warn('[sheet→rounds discharge]',e); }); }
  /* sheets closed today or yesterday (closed_on, written by the sheet) — a handful of documents, not the whole collection */
  var unsub=null, onDay=null;
  function listen(){ if(!ok()||!signedIn()) return; var now=new Date(), y=new Date(now.getTime()-86400000), key=dk(now); if(onDay===key&&unsub) return;
    if(unsub){ try{ unsub(); }catch(e){} unsub=null; } onDay=key;
    try{ unsub=DB.collection('sheets').where('tenant_id','==',(typeof TENANT_ID==='string'&&TENANT_ID)||'shoreline').where('closed_on','in',[key,dk(y)]).onSnapshot(function(q){ q.forEach(function(s){ onClosed(s.id,s.data()); }); },function(e){ console.warn('[sheet→rounds listen]',e); unsub=null; onDay=null; }); }catch(e){ unsub=null; onDay=null; } }
  setInterval(listen,15000); setTimeout(listen,2500);

  /* ---------- Rounds' End admission… → the sheet, when the patient has one open ---------- */
  if(typeof rdSetOutcome==='function'){
    var origOutcome=rdSetOutcome;
    window.rdSetOutcome=rdSetOutcome=function(p,type){
      if(!ok()||!p||p._demo) return origOutcome.apply(this,arguments);
      var self=this, args=arguments, id=sid(p);
      DB.collection('sheets').doc(id).get().then(function(s){ var d=s.exists&&s.data();
        if(!d||d.status!=='active') return origOutcome.apply(self,args);
        var nm=((p.name||'')+' '+(p.last||'')).trim();
        showConfirm('Discharge '+nm+' on the treatment sheet?','Open sheet',function(){ window.open(sheetLink(id,true),'_blank','noopener'); },
          {sub:'The sheet runs the charge check; Rounds and the board update by themselves.'});   /* PVX-N198 */
      }).catch(function(){ origOutcome.apply(self,args); });
    };
  }

  /* ---------- the Rounds row chip (admitted patients are on Rounds, not on the Flow board) ---------- */
  window.fvDisRowChip=function(p){ var r=p&&p.rounds, d=r&&r.discharge; if(!r||r.outcome||!d||d.likely!=='likely') return '';
    var L=Array.isArray(d.checklist)?d.checklist:[], n=L.filter(function(c){ return c&&c.done; }).length;
    return '<span class="rd-chip home" title="Discharge planned · discharged on the treatment sheet">GOING HOME TODAY'+(L.length?' · '+n+'/'+L.length:'')+'</span>'; };
  window.fvDischarge={syncPlan:syncPlan,planFor:planFor,onClosed:onClosed,endAdmission:endAdmission,outcomeOf:outcomeOf,listen:listen};
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,18609)}

/* script */

/* ═══ Pravix shared overlay primitive · n132 ═══
   One behaviour for every modal, drawer, popover and scrim in the suite (audit FL-01, FL-06, DTA-S02, DTA-A05, DTA-C05, DTA-M01, CL-T05, CL-O11):
   · CLOSED means closed: once an overlay's exit transition has finished it gets `inert` + visibility:hidden (class .pvx-closed), so its
     controls leave the Tab order and the accessibility tree. Opacity, transform and pointer-events alone never hide anything from a keyboard.
   · OPEN means active: a modal overlay gets role=dialog + aria-modal, a name, an initial focus inside it, Tab/Shift+Tab kept inside,
     Escape → its own Cancel/Close control (so the app's own cancel logic decides about unsaved edits), and focus back to the opener on close.
   · The app keeps its own open/close code and classes; this watches the class and reacts. Nothing here reads or writes app data.
   Registry entries: {sel, open:'open'|['open','show'], modal:true, dialog:'.inner-card' (where the dialog semantics go), close:'.close,.btn.ghost',
     label:'…', labelFrom:'h2', initial:'input', escape:true, delay:450}
   A registered element is only ever marked closed when it is also visually invisible (opacity 0, display none, or outside the viewport),
   so a mis-registered element that is really on screen is never hidden by mistake. */
try{(function(){
  if(window.pvxOverlay) return;
  var REG=[], timers=new WeakMap(), st=new WeakMap(), last=new WeakMap(), known=new WeakMap(), stack=[];
  function closestRegistered(n){ while(n&&n.nodeType===1){ if(cfgFor(n)) return n; n=n.parentElement; } return null; }
  function cfgFor(el){ for(var i=REG.length-1;i>=0;i--){ try{ if(el.matches(REG[i].sel)) return REG[i]; }catch(e){} } return null; }
  function isOpen(el,r){ if(r.openWhen) return !!r.openWhen(el); var o=r.open||'open'; return (Array.isArray(o)?o:[o]).some(function(c){ return el.classList.contains(c); }); }
  function invisible(el){ var s=getComputedStyle(el); if(s.display==='none'||s.visibility==='hidden'||+s.opacity===0) return true;
    var b=el.getBoundingClientRect(); return b.width===0||b.height===0||b.right<=0||b.left>=innerWidth||b.bottom<=0||b.top>=innerHeight; }
  function visibleEl(el){ if(!el||!el.isConnected) return false; var n=el; while(n&&n.nodeType===1){ var s=getComputedStyle(n); if(s.display==='none'||s.visibility==='hidden'||+s.opacity===0) return false; n=n.parentElement; }
    var b=el.getBoundingClientRect(); return b.width>0&&b.height>0; }
  function focusables(el){ return [].slice.call(el.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex],[contenteditable=true]')).filter(function(f){
    if(f.disabled||f.getAttribute('tabindex')==='-1'||f.getAttribute('aria-hidden')==='true') return false; if(f.closest('.pvx-closed,[inert],[hidden]')) return false; return visibleEl(f); }); }
  function hideNow(el,r){ if(isOpen(el,r)||!invisible(el)) return false; el.classList.add('pvx-closed'); el.setAttribute('inert',''); el.setAttribute('data-pvx-closed','1'); return true; }
  /* wait for the exit transition, then hide; if it is still moving, keep checking for a while (a .5 s slide must not leave it exposed) */
  function settle(el,r){ clearTimeout(timers.get(el)); var tries=0, step=function(){ if(isOpen(el,r)) return; if(!hideNow(el,r)&&tries++<16) timers.set(el,setTimeout(step,150)); };
    timers.set(el,setTimeout(step,r.delay!=null?r.delay:300)); }
  function reveal(el){ clearTimeout(timers.get(el)); el.classList.remove('pvx-closed'); el.removeAttribute('inert'); el.removeAttribute('data-pvx-closed'); }
  function name(el,r){ if(el.getAttribute('aria-label')||el.getAttribute('aria-labelledby')) return;
    var h=r.labelFrom?el.querySelector(r.labelFrom):el.querySelector('h1,h2,h3,.drawer-head h2,.modal-title,.sheet-title');
    if(h&&h.textContent.trim()){ if(!h.id) h.id='pvxlbl_'+Math.random().toString(36).slice(2,8); el.setAttribute('aria-labelledby',h.id); }
    else if(r.label) el.setAttribute('aria-label',r.label); }
  function dialogEl(el,r){ return (r.dialog&&el.querySelector(r.dialog))||el; }
  function semantics(el,r){ if(r.modal===false) return; var d=dialogEl(el,r); if(!d.getAttribute('role')) d.setAttribute('role','dialog'); d.setAttribute('aria-modal','true'); name(d,r); }
  function onOpen(el,r){ reveal(el); semantics(el,r);
    var opener=document.activeElement; if(opener===document.body||opener===document.documentElement) opener=null;
    /* n133: the opener may already have been re-rendered away by the time this runs (a list that redraws when a row is picked) — fall back to what held focus a moment ago */
    if(!opener&&lastFocus.el&&Date.now()-lastFocus.at<1500&&!el.contains(lastFocus.el)) opener=lastFocus.el;
    if(opener&&el.contains(opener)) opener=(st.get(el)||{}).opener||null;
    /* opened from inside another overlay (a menu item, say): remember that overlay's own opener as the fallback return point */
    var host=opener&&opener.closest?closestRegistered(opener.parentElement):null, opener2=host?(last.get(host)||{}).opener||null:null;
    st.set(el,{opener:opener,opener2:opener2,key:openerKey(opener),at:Date.now()}); last.set(el,{opener:opener,opener2:opener2,key:openerKey(opener)}); if(stack.indexOf(el)<0) stack.push(el);
    if(r.modal===false&&!r.focus) return;
    setTimeout(function(){ if(!isOpen(el,r)||!el.isConnected) return; var a=document.activeElement; if(a&&el.contains(a)) return;   /* the app already placed focus: keep it */
      var f=focusables(el), t=r.initial===':self'?el:(r.initial?el.querySelector(r.initial):null);
      if(t===el&&!el.hasAttribute('tabindex')) el.setAttribute('tabindex','-1');
      if(t&&!visibleEl(t)) t=null;
      t=t||f.filter(function(x){ return /^(INPUT|SELECT|TEXTAREA)$/.test(x.tagName)&&!/^(checkbox|radio|file)$/.test(x.type); })[0]||f.filter(function(x){ return !/close|cancel|dismiss/i.test((x.getAttribute('aria-label')||'')+' '+x.className+' '+x.textContent); })[0]||f[0];
      if(!t){ if(!el.hasAttribute('tabindex')) el.setAttribute('tabindex','-1'); t=el; }
      try{ t.focus({preventScroll:true}); }catch(e){} },r.focusDelay!=null?r.focusDelay:80); }
  /* n133: a selector that finds the opener again after the list it sits in re-renders (same id, or same data-pid/data-loc/data-id with the same classes) */
  function openerKey(o){ if(!o||!o.getAttribute) return null; if(o.id) return '#'+CSS.escape(o.id); var ks=['data-pid','data-loc','data-id','data-key'];
    for(var i=0;i<ks.length;i++){ var v=o.getAttribute(ks[i]); if(v){ var cls=(o.className&&typeof o.className==='string')?o.className.trim().split(/\s+/).map(function(c){ return '.'+CSS.escape(c); }).join(''):''; return o.tagName.toLowerCase()+cls+'['+ks[i]+'="'+v.replace(/"/g,'\\"')+'"]'; } } return null; }
  /* n133: the list the opener sits in may redraw right after the overlay closes (the app clears its selection) — if that drops focus, find the opener again by its key */
  function keepOn(key){ if(!key) return; [120,320,650].forEach(function(ms){ setTimeout(function(){ var a=document.activeElement; if(a&&a!==document.body&&a!==document.documentElement) return; if(topModal()) return;
      try{ var o=document.querySelector(key); if(o&&visibleEl(o)) o.focus({preventScroll:true}); }catch(e){} },ms); }); }
  var lastFocus={el:null,at:0}; document.addEventListener('focusin',function(e){ var x=e.target; if(x&&x!==document.body&&x!==document.documentElement) lastFocus={el:x,at:Date.now()}; },true);
  function onClose(el,r){ var s=st.get(el)||{}; st.delete(el); var i=stack.indexOf(el); if(i>-1) stack.splice(i,1); settle(el,r);
    var a=document.activeElement; if(a&&a!==document.body&&!el.contains(a)) return;   /* the app moved focus somewhere sensible already */
    var cands=[s.opener,s.opener2]; if(s.key){ try{ var again=document.querySelector(s.key); if(again) cands.splice(1,0,again); }catch(e){} }
    for(var k=0;k<cands.length;k++){ var o=cands[k]; if(o&&o.isConnected&&visibleEl(o)&&!o.closest('.pvx-closed,[inert]')){ try{ o.focus({preventScroll:true}); keepOn(s.key); return; }catch(e){} } }
    var top=topModal(); if(top){ var f=focusables(top)[0]||top; try{ f.focus({preventScroll:true}); }catch(e){} return; }
    var m=document.querySelector('main,[role=main]')||document.body; if(m!==document.body&&!m.hasAttribute('tabindex')) m.setAttribute('tabindex','-1'); try{ m.focus({preventScroll:true}); }catch(e){} }
  function sync(el){ var r=cfgFor(el); if(!r||!el.isConnected) return; var o=isOpen(el,r), was=known.get(el);
    if(was===undefined){ known.set(el,o); if(o){ reveal(el); semantics(el,r); if(stack.indexOf(el)<0) stack.push(el); } else settle(el,r); return; }
    if(o===was) return; known.set(el,o); if(o) onOpen(el,r); else onClose(el,r); }
  function otherDialogOpen(top){ var own=dialogEl(top,cfgFor(top)||{}); return [].slice.call(document.querySelectorAll('[role=dialog],[aria-modal=true]')).some(function(d){ return d!==top&&d!==own&&!d.contains(top)&&!d.closest('.pvx-closed,[inert]')&&visibleEl(d); }); }   /* a dialog nested inside the top one (an end-of-visit sheet in a drawer) counts too */
  function topModal(){ for(var i=stack.length-1;i>=0;i--){ var el=stack[i], r=cfgFor(el); if(el.isConnected&&r&&r.modal!==false&&isOpen(el,r)&&!invisible(el)) return el; } return null; }
  /* n133: when an open modal re-renders the element that held focus, the browser drops focus to <body> silently (no blur event); bring it back to the modal container */
  var refocusT; function refocus(){ clearTimeout(refocusT); refocusT=setTimeout(function(){ var top=topModal(); if(!top) return; var a=document.activeElement; if(a&&a!==document.body&&a!==document.documentElement) return;
    if(!top.hasAttribute('tabindex')) top.setAttribute('tabindex','-1'); try{ top.focus({preventScroll:true}); }catch(x){} },60); }
  var mo=new MutationObserver(function(ms){ var lost=false; ms.forEach(function(m){ if(m.type==='childList'&&m.removedNodes.length) lost=true; if(m.type==='attributes'){ sync(m.target); }
    else m.addedNodes.forEach(function(n){ if(n.nodeType!==1) return; if(cfgFor(n)) { observe(n); sync(n); } n.querySelectorAll&&REG.forEach(function(r){ n.querySelectorAll(r.sel).forEach(function(x){ observe(x); sync(x); }); }); }); }); if(lost) refocus(); });
  function observe(el){ if(el.__pvxObs) return; el.__pvxObs=1; mo.observe(el,{attributes:true,attributeFilter:['class','style','hidden','aria-hidden']}); }
  function scan(){ REG.forEach(function(r){ document.querySelectorAll(r.sel).forEach(function(el){ observe(el); sync(el); }); }); }
  /* on window, capture phase: runs before the app's own document listeners whatever the event's target */
  window.addEventListener('keydown',function(e){
    if(e.defaultPrevented) return; var top=topModal(); if(!top) return; var r=cfgFor(top);
    if(e.key==='Escape'){ var ae=document.activeElement; if(ae&&ae.getAttribute&&((ae.getAttribute('role')==='combobox'&&ae.getAttribute('aria-expanded')==='true')||ae.hasAttribute('data-pvx-esc'))) return; }   /* PVX-N214: an open list (or a selected token) takes Esc first */
    /* another dialog is open above this one (one the app mounts on demand and manages itself): leave the keys to the app */
    if(otherDialogOpen(top)) return;
    if(e.key==='Tab'){ var f=focusables(top); if(!f.length){ e.preventDefault(); try{ top.focus(); }catch(x){} return; }
      var a=document.activeElement, i=f.indexOf(a);
      if(i<0||!top.contains(a)){ e.preventDefault(); f[e.shiftKey?f.length-1:0].focus(); return; }
      if(!e.shiftKey&&i===f.length-1){ e.preventDefault(); f[0].focus(); } else if(e.shiftKey&&i===0){ e.preventDefault(); f[f.length-1].focus(); } }
    else if(e.key==='Escape'&&r.escape!==false){ var c=null; (r.close||'.close,[data-close],.btn.ghost,[aria-label^="Close"],[aria-label^="Cancel"]').split(',').some(function(s){ var cands=[].slice.call(top.querySelectorAll(s.trim())).filter(visibleEl); if(cands.length){ c=cands[0]; return true; } return false; });
      if(typeof r.onEscape==='function'){ e.preventDefault(); r.onEscape(top); } else if(c){ e.preventDefault(); c.click(); } }
  },true);
  /* a focus that lands in a closed overlay anyway (programmatic focus from the app) is sent back to the page */
  document.addEventListener('focusin',function(e){ var el=e.target&&e.target.closest&&e.target.closest('.pvx-closed'); if(!el) return; var top=topModal(); var f=top?(focusables(top)[0]||top):(document.querySelector('main,[role=main]')||document.body); try{ f.focus({preventScroll:true}); }catch(x){} },true);
  window.pvxOverlay={register:function(list){ (list||[]).forEach(function(r){ if(r&&r.sel) REG.push(r); }); if(document.body){ scan(); mo.observe(document.body,{childList:true,subtree:true}); } else document.addEventListener('DOMContentLoaded',function(){ scan(); mo.observe(document.body,{childList:true,subtree:true}); });
    window.addEventListener('load',scan); },
    scan:scan, top:topModal, focusables:focusables, _reg:REG, _state:function(el){ return st.get(el)||null; }, version:'n133'};
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,18721)}

try{pvxOverlay.register([{"sel": ".addpt-modal,.intake-modal,.us-modal", "open": "open", "modal": true, "close": ".close,.btn.ghost,[data-fvor-x]"}, {"sel": ".confirm", "open": "open", "modal": true, "close": "#confirmCancel,.btn.ghost", "label": "Confirm"}, {"sel": "aside.drawer,#drawer,#locDrawer", "open": "open", "modal": true, "close": ".drawer-head .close,.close", "initial": ":self"}, {"sel": ".scrim,.confirm-scrim,.ops-scrim,.us-scrim,.intake-scrim,.addpt-scrim", "open": "open", "modal": false}, {"sel": ".ops-menu", "open": "open", "modal": false, "escape": false}, {"sel": "#fvPanel", "open": "show", "modal": false, "escape": false}, {"sel": ".dd-panel", "open": "open", "modal": false, "escape": false}]);
}catch(__e){window.__n333Skip&&__n333Skip(__e,18805)}

/* pvx-app-links-js */
/* n132: Grid and Forms links show only for the accounts those apps let in (keep in step with grid/index.html and forms/index.html ALLOWED) */
try{(function(){var OK={navGrid:["daniel.giordano@pravix.app"],navForms:["daniel.giordano@pravix.app"]};
function show(e){e=String(e||"").toLowerCase();Object.keys(OK).forEach(function(id){var a=document.getElementById(id);if(a)a.style.display=OK[id].indexOf(e)>-1?"":"none"})}
function fromStore(){try{if(!window.indexedDB||!indexedDB.databases)return;indexedDB.databases().then(function(l){if(!l.some(function(d){return d.name==="firebaseLocalStorageDb"}))return;var r=indexedDB.open("firebaseLocalStorageDb");r.onsuccess=function(){var db=r.result;try{if(!db.objectStoreNames.contains("firebaseLocalStorage")){db.close();return}var q=db.transaction("firebaseLocalStorage","readonly").objectStore("firebaseLocalStorage").getAll();q.onsuccess=function(){var e="";(q.result||[]).forEach(function(x){if(x&&String(x.fbase_key||"").indexOf("firebase:authUser:")===0&&x.value&&x.value.email)e=x.value.email});show(e);db.close()};q.onerror=function(){db.close()}}catch(_){try{db.close()}catch(__){}}}}).catch(function(){})}catch(_){}}
var hooked=false;function live(){if(hooked)return;try{if(window.firebase&&firebase.apps&&firebase.apps.length&&firebase.auth){hooked=true;firebase.auth().onAuthStateChanged(function(u){if(u)show(u.email);else fromStore()})}}catch(_){}}
fromStore();live();window.addEventListener("load",function(){live();setTimeout(live,1500)})})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,18831)}
/* script */

/* ═══ Pravix shared top bar · n132 (audit RX-01, FL-07, DTA-S01, CL-X02, US-04) ═══
   The same nav.topnav lives in every app. This block makes it fit any width without collisions:
   · the brand and the Logout/theme group keep their real width (grid: max-content · 1fr · max-content) — nothing can slide under them;
   · the app links get the middle; the ones that do not fit move into a "More" menu (a real button with a menu of the same links),
     instead of being clipped inside a scroller with its scrollbar hidden. The active app always stays visible;
   · the More menu is keyboard-operable (Enter/Space, arrows, Escape, focus return) and closed state is display:none;
   · aria-current="page" follows the active link (apps that switch in place call pvxTopbar.setActive(id)). */
try{(function(){
  if(window.pvxTopbar) return;
  var nav=document.querySelector('nav.topnav'); if(!nav) return;
  var center=nav.querySelector('.nav-center'); if(!center) return;
  var more=document.createElement('div'); more.className='pvx-more'; more.hidden=true;
  more.innerHTML='<button type="button" class="nav-item pvx-more-btn" aria-haspopup="true" aria-expanded="false" aria-label="More apps" title="More apps">'
    +'<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>More</button>'
    +'<div class="pvx-more-menu" role="menu" aria-label="More apps" hidden></div>';
  center.appendChild(more); var btn=more.querySelector('button'), menu=more.querySelector('.pvx-more-menu');
  function items(){ return [].slice.call(center.querySelectorAll('.nav-item')).filter(function(a){ return a!==btn&&!a.classList.contains('pvx-more-btn'); }); }
  function shown(a){ return a.style.display!=='none'&&!a.hidden; }   /* account-gated links (Grid, Forms) are display:none until allowed */
  var gap=0, busy=false;
  function layout(){ if(busy) return; busy=true;
    try{ var ORD=['navDirectory','navAssets','navCurriculum','navSchedule','navFlow','navUltrasound','navTreatment','navRounds','navOR','navAnesia','navYakuri','navGrid','navForms'], all=items(), k=function(a){ var i=ORD.indexOf(a.id); return i<0?1000+all.indexOf(a):i; }; all=all.slice().sort(function(x,y){ return k(x)-k(y); });   /* n281: the apps keep the suite's order wherever they sit (the bar, More), whichever was current before */
      all.forEach(function(a){ center.insertBefore(a,more); a.removeAttribute('role'); });
      var vis=all.filter(shown); var PIN=['navGrid','navDirectory','navAssets','navUltrasound','navAnesia'];   /* PVX-N150: Grid always in More (unless it is the current app) · n281: Directory, Assets, Ultrasound and Anesia too (Daniel) */
      var pin=vis.filter(function(a){ return PIN.indexOf(a.id)>-1&&(a.id==='navUltrasound'||!(a.classList.contains('active')||a.getAttribute('aria-current'))); }); vis=vis.filter(function(a){ return pin.indexOf(a)<0; });
      if(!vis.length&&!pin.length){ more.hidden=true; return; }
      gap=parseFloat(getComputedStyle(center).columnGap||getComputedStyle(center).gap)||0;
      more.hidden=true; var avail=center.clientWidth, w=vis.map(function(a){ return a.getBoundingClientRect().width; }), total=w.reduce(function(s,x){ return s+x; },0)+gap*(vis.length-1);
      if(!pin.length&&total<=avail+0.5){ menu.innerHTML=''; return; }
      more.hidden=false; var mw=more.getBoundingClientRect().width+gap, keep=0, used=0;
      for(var i=0;i<vis.length;i++){ if(used+w[i]+(i?gap:0)+mw<=avail){ used+=w[i]+(i?gap:0); keep++; } else break; }
      var active=vis.findIndex(function(a){ return a.classList.contains('active')||a.getAttribute('aria-current'); });
      if(active>=keep&&keep>0){ var a=vis.splice(active,1)[0]; vis.splice(keep-1,0,a); center.insertBefore(a,vis[keep]||more); }
      var hidden=vis.slice(keep).concat(pin); hidden.sort(function(x,y){ return all.indexOf(x)-all.indexOf(y); }); hidden.forEach(function(a){ menu.appendChild(a); a.setAttribute('role','menuitem'); });
      if(!hidden.length) more.hidden=true;
      var cur=hidden.some(function(a){ return a.classList.contains('active')||a.getAttribute('aria-current'); }); btn.classList.toggle('active',cur); btn.classList.toggle('pvx-more-current',cur); if(cur) btn.setAttribute('aria-label','More apps, current app Ultrasound'); else btn.setAttribute('aria-label','More apps'); }
    finally{ busy=false; } }
  function open(o){ var isOpen=!menu.hidden; if(o===undefined) o=!isOpen; if(o===isOpen) return; menu.hidden=!o; btn.setAttribute('aria-expanded',o?'true':'false');
    if(o){ var f=menu.querySelector('.nav-item'); if(f) f.focus(); } }
  btn.addEventListener('click',function(){ open(); });
  menu.addEventListener('keydown',function(e){ var f=[].slice.call(menu.querySelectorAll('.nav-item')), i=f.indexOf(document.activeElement);
    if(e.key==='ArrowDown'){ e.preventDefault(); (f[i+1]||f[0]).focus(); } else if(e.key==='ArrowUp'){ e.preventDefault(); (f[i-1]||f[f.length-1]).focus(); }
    else if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); open(false); btn.focus(); } else if(e.key==='Tab'){ open(false); } });
  btn.addEventListener('keydown',function(e){ if(e.key==='ArrowDown'){ e.preventDefault(); open(true); } else if(e.key==='Escape'&&!menu.hidden){ e.preventDefault(); open(false); } });
  document.addEventListener('click',function(e){ if(!menu.hidden&&!more.contains(e.target)) open(false); },true);
  document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&!menu.hidden&&!more.contains(document.activeElement)) open(false); });
  function setActive(id){ items().forEach(function(a){ var on=a.id===id; a.classList.toggle('active',on); if(on) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); }); layout(); }
  /* keep aria-current in step with the visual active class, for apps that switch in place */
  items().forEach(function(a){ if(a.classList.contains('active')) a.setAttribute('aria-current','page'); else if(a.getAttribute('aria-current')==='page'&&!a.classList.contains('active')) a.removeAttribute('aria-current'); });
  var t; function soon(){ clearTimeout(t); t=setTimeout(layout,60); }
  if(window.ResizeObserver){ new ResizeObserver(soon).observe(nav); } window.addEventListener('resize',soon);
  new MutationObserver(function(ms){ if(ms.some(function(m){ return !more.contains(m.target); })) soon(); }).observe(center,{attributes:true,subtree:true,attributeFilter:['style','class','hidden']});
  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(soon); window.addEventListener('load',soon); layout();
  window.pvxTopbar={layout:layout,setActive:setActive,version:'n132'};
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,18844)}

/* script */

var PVX_MOVE_ICON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>';
try{(function(){
  /* FL-05 — a <label> without for= names the one control in its field container */
  function assoc(root){ (root||document).querySelectorAll('.ap-field label:not([for]),.field label:not([for]),.fv-field label:not([for]),.rd-field label:not([for]),.ct-field label:not([for]),.intake-field label:not([for])').forEach(function(l){
      if(l.querySelector('input,select,textarea')) return; var box=l.parentElement; if(!box) return;
      var ctl=box.querySelectorAll('input:not([type=hidden]):not([type=button]):not([type=submit]),select,textarea'); if(ctl.length!==1) return;
      var c=ctl[0]; if(!c.id) c.id='pvxf_'+Math.random().toString(36).slice(2,8); l.htmlFor=c.id; }); }
  /* FL-06 — icon-only close buttons say what they are */
  function closes(root){ (root||document).querySelectorAll('button.close:not([aria-label]),button.drawer-close:not([aria-label])').forEach(function(b){ if(!b.textContent.trim()) b.setAttribute('aria-label','Close'); }); }
  function run(){ try{ assoc(); closes(); }catch(e){} }
  var t; new MutationObserver(function(){ clearTimeout(t); t=setTimeout(run,120); }).observe(document.documentElement,{childList:true,subtree:true});
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',run); else run(); window.addEventListener('load',run);
  /* FL-02 — Open: the name buttons bubble to the row/card handlers the app already has; Enter/Space on the button is a click */
  /* FL-02 — Move…: the same moves a drop would make, with the same confirmations (moveStatus / canDropRoom + moveRoom) */
  var menu=null, opener=null;
  function closeMenu(){ if(menu){ menu.remove(); menu=null; } document.removeEventListener('click',onDoc,true); if(opener) opener.setAttribute('aria-expanded','false'); if(opener&&opener.isConnected){ try{ opener.focus(); }catch(e){} } opener=null; }
  function onDoc(e){ if(menu&&!menu.contains(e.target)&&e.target!==opener) closeMenu(); }
  function openMenu(btn){ closeMenu(); var pid=btn.getAttribute('data-pid'), kind=btn.getAttribute('data-kind'); var p=(typeof PATIENTS!=='undefined'?PATIENTS:[]).find(function(x){ return x.id===pid; }); if(!p) return;
    var items=[], title='';
    if(kind==='stage'){ title='Move '+p.name+' to'; (typeof STAGE_ORDER!=='undefined'?STAGE_ORDER:[]).forEach(function(st){ if(st===p.status) return; items.push({label:st,act:function(){ moveStatus(p,st); }}); }); }
    else { title='Move '+p.name+' to'; var rooms=(typeof ROOMS!=='undefined'?ROOMS:[]).concat(['Treatment']); rooms.forEach(function(rm){ if(rm===p.room) return; var ok=canDropRoom(p,rm); items.push({label:rm+(ok?'':' · occupied'),disabled:!ok,act:function(){ if(rm==='Comfort Room') showConfirm('Move patient to Comfort Room?','Move patient',function(){ moveRoom(p,rm); }); else moveRoom(p,rm); }}); }); }
    menu=document.createElement('div'); menu.className='pvx-menu'; menu.setAttribute('role','menu'); menu.setAttribute('aria-label',title);
    menu.innerHTML='<div class="pvx-mt">'+title.replace(/[&<>]/g,function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;'}[c]; })+'</div>';
    items.forEach(function(it){ var b=document.createElement('button'); b.type='button'; b.setAttribute('role','menuitem'); b.textContent=it.label; if(it.disabled) b.disabled=true; b.addEventListener('click',function(ev){ ev.stopPropagation(); var o=opener; closeMenu(); it.act(); }); menu.appendChild(b); });
    menu.addEventListener('keydown',function(ev){ var f=[].slice.call(menu.querySelectorAll('button:not([disabled])')), i=f.indexOf(document.activeElement);
      if(ev.key==='ArrowDown'){ ev.preventDefault(); (f[i+1]||f[0]).focus(); } else if(ev.key==='ArrowUp'){ ev.preventDefault(); (f[i-1]||f[f.length-1]).focus(); } else if(ev.key==='Escape'){ ev.preventDefault(); ev.stopPropagation(); closeMenu(); } else if(ev.key==='Tab'){ closeMenu(); } });
    document.body.appendChild(menu); opener=btn; btn.setAttribute('aria-expanded','true');   /* PVX-N206 */ var r=btn.getBoundingClientRect(); menu.style.left=Math.max(8,Math.min(r.left,innerWidth-menu.offsetWidth-8))+'px'; var top=r.bottom+6; if(top+menu.offsetHeight>innerHeight-8) top=Math.max(8,r.top-6-menu.offsetHeight); menu.style.top=top+'px';
    var first=menu.querySelector('button:not([disabled])'); if(first) first.focus(); setTimeout(function(){ document.addEventListener('click',onDoc,true); },0); }
  document.addEventListener('click',function(e){ var mv=e.target.closest&&e.target.closest('.pvx-move'); if(mv){ e.preventDefault(); e.stopPropagation(); openMenu(mv); return; } var op=e.target.closest&&e.target.closest('.pvx-open[data-loc]'); if(op){ e.stopPropagation(); if(typeof openLocDrawer==='function') openLocDrawer(op.getAttribute('data-loc')); } },true);
  /* the buttons sit inside draggable cards: a press-and-move still drags (the browser only clicks when the pointer stays put), so no drag guard is needed */
  window.pvxN133={openMenu:openMenu,closeMenu:closeMenu,assoc:assoc};
})();
}catch(__e){window.__n333Skip&&__n333Skip(__e,18913)}
