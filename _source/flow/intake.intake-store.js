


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
function warn(error){ console.warn('[intake-sync] write failed',error&&error.code||'connection'); try{window.dispatchEvent(new CustomEvent('pvx:intake-sync-error',{detail:{source:'write',id:id}}))}catch(_){} try{if(typeof toast==='function')toast('Couldn’t save the check-in — check the connection and try again')}catch(_){} return false; }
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
