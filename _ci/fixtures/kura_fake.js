/* TEST ONLY — an in-memory stand-in for the Firebase compat SDK (Firestore + Auth). Nothing leaves the page.
   Seed with window.__fsSeed = {'sheets/v_x': {...}, 'visits/1': {...}} and window.__fsUser = {uid, displayName, email} (add_init_script).
   window.__fs is the store, window.__fsLog every write ([op, path, data]). Supports the parts Pravix uses: collection/doc/where
   (equality), get, set (merge), update (dotted paths, FieldValue.delete / arrayUnion / increment), onSnapshot (doc and query),
   runTransaction, batch. */
(function(){
function KBlob(u){ this._u=new Uint8Array(u); } KBlob.prototype.toUint8Array=function(){ return new Uint8Array(this._u); }; KBlob.fromUint8Array=function(u){ return new KBlob(u); };
var S=window.__fs={}, LOG=window.__fsLog=[], subs=[];
function revive(x){ if(Array.isArray(x)) return x.map(revive); if(x&&typeof x==='object'){ if(typeof x.__kblob==='string'){ var b=atob(x.__kblob), u=new Uint8Array(b.length); for(var i=0;i<b.length;i++) u[i]=b.charCodeAt(i); return new KBlob(u); } var o={}; Object.keys(x).forEach(function(k){ o[k]=revive(x[k]); }); return o; } return x; }
function dump(x){ if(x instanceof KBlob){ var s=''; for(var i=0;i<x._u.length;i++) s+=String.fromCharCode(x._u[i]); return {__kblob:btoa(s)}; } if(Array.isArray(x)) return x.map(dump); if(x&&typeof x==='object'){ var o={}; Object.keys(x).forEach(function(k){ o[k]=dump(x[k]); }); return o; } return x; }
window.__fsExport=function(){ return JSON.stringify(dump(S)); };
Object.keys(window.__fsSeed||{}).forEach(function(k){ S[k]=revive(window.__fsSeed[k]); });
function clone(x){ if(x===undefined) return undefined; if(x instanceof KBlob) return x; if(Array.isArray(x)) return x.map(clone); if(x&&typeof x==='object'){ var o={}; Object.keys(x).forEach(function(k){ o[k]=clone(x[k]); }); return o; } return x; }
var DEL={__fv:'del'};
function isFV(v,k){ return v&&typeof v==='object'&&v.__fv===k; }
function applyVal(cur,last,v){
  if(isFV(v,'del')) delete cur[last];
  else if(isFV(v,'union')){ var a=Array.isArray(cur[last])?cur[last]:[]; v.v.forEach(function(x){ if(!a.some(function(y){ return JSON.stringify(y)===JSON.stringify(x); })) a.push(clone(x)); }); cur[last]=a; }
  else if(isFV(v,'inc')) cur[last]=(cur[last]||0)+v.v;
  else cur[last]=clone(resolve(v)); }
function setPath(o,path,v){ var ks=path.split('.'), cur=o; for(var i=0;i<ks.length-1;i++){ if(!cur[ks[i]]||typeof cur[ks[i]]!=='object') cur[ks[i]]={}; cur=cur[ks[i]]; } applyVal(cur,ks[ks.length-1],v); }
function resolve(v){ if(v instanceof KBlob) return v; if(Array.isArray(v)) return v.map(resolve); if(v&&typeof v==='object'&&!v.__fv){ var o={}; Object.keys(v).forEach(function(k){ if(!isFV(v[k],'del')) o[k]=resolve(v[k]); }); return o; } return v; }
function notify(){ setTimeout(function(){ subs.slice().forEach(function(s){ try{ s(); }catch(e){ console.error(e); } }); },0); }
function snapOf(path){ var d=S[path]; return {exists:!!d,id:path.split('/').pop(),ref:new D(path),data:function(){ return clone(d); },metadata:{hasPendingWrites:false,fromCache:false}}; }
function D(p){ this.path=p; this.id=p.split('/').pop(); }
D.prototype.get=function(){ return Promise.resolve(snapOf(this.path)); };
D.prototype.set=function(d,o){ var p=this.path; LOG.push(['set',p,clone(resolve(d)),!!(o&&o.merge)]);
  if(o&&o.merge){ var cur=S[p]||{}; (function mrg(t,src){ Object.keys(src).forEach(function(k){ var v=src[k]; if(v&&typeof v==='object'&&!Array.isArray(v)&&!v.__fv){ if(!t[k]||typeof t[k]!=='object') t[k]={}; mrg(t[k],v); } else applyVal(t,k,v); }); })(cur,d); S[p]=cur; notify(); return Promise.resolve(); }
  else S[p]=clone(resolve(d)); notify(); return Promise.resolve(); };
D.prototype.update=function(d){ var p=this.path; if(!S[p]) return Promise.reject({code:'not-found',message:'No document to update: '+p});
  LOG.push(['update',p,clone(d)]); Object.keys(d).forEach(function(k){ setPath(S[p],k,d[k]); }); notify(); return Promise.resolve(); };
D.prototype.delete=function(){ LOG.push(['delete',this.path]); delete S[this.path]; notify(); return Promise.resolve(); };
D.prototype.collection=function(n){ return new Q(this.path+'/'+n); };
D.prototype.onSnapshot=function(cb,c2){ if(typeof cb!=='function') cb=c2; var p=this.path, last=null; function f(){ var j=JSON.stringify(S[p]||null); if(j===last) return; last=j; cb(snapOf(p)); } subs.push(f); setTimeout(f,0); return function(){ var i=subs.indexOf(f); if(i>-1) subs.splice(i,1); }; };
function Q(n,F,O,L){ this.n=n; this.F=F||[]; this.O=O||null; this.L=L||0; }
Q.prototype.where=function(a,op,c){ return new Q(this.n,this.F.concat([[a,op,c]]),this.O,this.L); };
Q.prototype.orderBy=function(k,dir){ return new Q(this.n,this.F,[k,dir||'asc'],this.L); }; Q.prototype.limit=function(n){ return new Q(this.n,this.F,this.O,n); };
Q.prototype.doc=function(id){ return new D(this.n+'/'+(id||('auto'+Math.random().toString(36).slice(2,10)))); };
Q.prototype.add=function(d){ var r=this.doc(); return r.set(d).then(function(){ return r; }); };
function get(o,k){ return k.split('.').reduce(function(a,b){ return a==null?a:a[b]; },o); }
Q.prototype._docs=function(){ var n=this.n, F=this.F; return Object.keys(S).filter(function(p){ var i=p.lastIndexOf('/'); return p.slice(0,i)===n; }).sort()
  .filter(function(p){ return F.every(function(f){ var v=get(S[p],f[0]); return f[1]==='=='?v===f[2]:f[1]==='in'?f[2].indexOf(v)>-1:f[1]==='>='?v>=f[2]:f[1]==='<='?v<=f[2]:f[1]==='>'?v>f[2]:f[1]==='<'?v<f[2]:true; }); })
  .map(function(p){ return snapOf(p); }); };
var _d0=Q.prototype._docs; Q.prototype._docs=function(){ var d=_d0.call(this), O=this.O; if(O){ d.sort(function(a,b){ var x=get(a.data(),O[0]), y=get(b.data(),O[0]); return (x<y?-1:x>y?1:0)*(O[1]==='desc'?-1:1); }); } if(this.L) d=d.slice(0,this.L); return d; };
Q.prototype.get=function(){ var d=this._docs(); return Promise.resolve({docs:d,empty:!d.length,size:d.length,forEach:function(f){ d.forEach(f); }}); };
Q.prototype.onSnapshot=function(cb,c2){ if(typeof cb!=='function') cb=c2; var q=this, last=null, wait=window.__fsDelay>0; function f(){ if(wait) return; var d=q._docs(), j=JSON.stringify(d.map(function(x){ return [x.id,x.data()]; })); if(j===last) return; last=j;
  cb({docs:d,empty:!d.length,size:d.length,forEach:function(g){ d.forEach(g); },docChanges:function(){ return []; },metadata:{hasPendingWrites:false,fromCache:false}}); }
  subs.push(f); setTimeout(function(){ wait=false; f(); },window.__fsDelay||0); return function(){ var i=subs.indexOf(f); if(i>-1) subs.splice(i,1); }; };   /* __fsDelay: simulate a slow first load (n175 tests).
     While that first answer is pending, a write elsewhere doesn't deliver it early (n418): the tests' own seeding writes did, so the "slow" list arrived at once. */
var db={collection:function(n){ return new Q(n); },doc:function(p){ return new D(p); },
  batch:function(){ var ops=[]; return {set:function(r,d,o){ ops.push(function(){ return r.set(d,o); }); },update:function(r,d){ ops.push(function(){ return r.update(d); }); },delete:function(r){ ops.push(function(){ return r.delete(); }); },commit:function(){ ops.forEach(function(f){ f(); }); return Promise.resolve(); }}; },
  runTransaction:function(fn){ var w=[]; var tx={get:function(r){ return r.get(); },set:function(r,d,o){ w.push(function(){ return r.set(d,o); }); return tx; },update:function(r,d){ w.push(function(){ return r.update(d); }); return tx; },delete:function(r){ w.push(function(){ return r.delete(); }); return tx; }};
    return Promise.resolve(fn(tx)).then(function(res){ w.forEach(function(f){ f(); }); return res; }); },
  enablePersistence:function(){ return Promise.resolve(); }, settings:function(){}};
var fs=function(){ return db; }; fs.Blob=KBlob;
fs.FieldValue={delete:function(){ return DEL; },arrayUnion:function(){ return {__fv:'union',v:[].slice.call(arguments)}; },increment:function(n){ return {__fv:'inc',v:n}; },serverTimestamp:function(){ return new Date().toISOString(); }};
fs.Timestamp={now:function(){ return {toDate:function(){ return new Date(); }}; },fromDate:function(d){ return {toDate:function(){ return d; }}; }};
var u=window.__fsUser||null, cbs=[];
/* the user's own methods and a verified email, as Firebase gives them: main's sign-in now refreshes and re-reads the token
   (pvxActivateApprovedStaffMember, Nov 2) and asks to verify an unverified address, which blocked every page signed in as an approved account */
if(u){ if(u.emailVerified===undefined) u.emailVerified=true; if(!u.providerData) u.providerData=[{providerId:'password'}];
  u.reload=u.reload||function(){ return Promise.resolve(); }; u.getIdToken=u.getIdToken||function(){ return Promise.resolve('fake-token'); };
  u.getIdTokenResult=u.getIdTokenResult||function(){ return Promise.resolve({token:'fake-token',claims:{email:u.email,email_verified:true}}); }; }
var auth={get currentUser(){ return u; },onAuthStateChanged:function(cb){ cbs.push(cb); setTimeout(function(){ cb(u); },0); return function(){}; },signOut:function(){ u=null; cbs.forEach(function(c){ c(null); }); return Promise.resolve(); },setPersistence:function(){ return Promise.resolve(); },signInWithEmailAndPassword:function(e,p){ if(p==='right-password'){ u={uid:'u-'+e,email:e,displayName:'',emailVerified:true,providerData:[{providerId:'password'}],reload:function(){ return Promise.resolve(); },getIdToken:function(){ return Promise.resolve('fake-token'); },getIdTokenResult:function(){ return Promise.resolve({token:'fake-token',claims:{email:e,email_verified:true}}); }}; cbs.forEach(function(c){ c(u); }); return Promise.resolve({user:u}); } return Promise.reject({code:'auth/invalid-credential'}); },sendPasswordResetEmail:function(e){ (window.__fsResets=window.__fsResets||[]).push(e); return Promise.resolve(); }};
var au=function(){ return auth; }; au.Auth={Persistence:{LOCAL:'local',SESSION:'session',NONE:'none'}};
window.firebase={apps:[],initializeApp:function(){ this.apps.push({}); return {}; },firestore:fs,auth:au};
})();
