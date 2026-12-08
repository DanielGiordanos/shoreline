/* Session guard - shared hospital computers (security audit of Dec 7 2026, finding H3).
   1. Signing out removes Flow's offline copy of the board from this browser, then reloads to the sign-in card. It runs for
      every way a session ends: the Logout button, Logout on another Pravix page, another tab, or the session expiring.
      Unsaved work is never thrown away: if the last save failed or the computer is offline, the copy stays until it is sent.
   2. After PVX_IDLE_MIN minutes (15) with no click, touch or key in any Flow tab, Flow asks "Still working?" for one minute,
      then signs out. The lobby display is left alone: it shows no owner details and is meant to stay on.
   Other Flow tabs sign out with this one; activity in any of them counts for all (localStorage pvx:active:at). */
(function(){
  if(typeof AUTH==='undefined'||!AUTH||typeof DB==='undefined'||!DB) return;
  var PURGE='pvx:fs:purge', ACTIVE='pvx:active:at', NOTE='pvx:auth:note';
  var LOBBY=(typeof Backend!=='undefined'&&Backend&&Backend.mode==='lobby');
  var IDLE_MIN=(function(){ var v=Number(window.PVX_IDLE_MIN); return v>0?v:15; })(), WARN_MS=Math.min(60000,IDLE_MIN*30000);
  var had=false, unsynced=false, leaving=false;

  /* a note carried across the reload (why the session ended), shown on the sign-in card */
  try{ var kept=sessionStorage.getItem(NOTE); if(kept){ sessionStorage.removeItem(NOTE); var k=JSON.parse(kept); if(k&&k.t&&typeof pvxAuthNote==='function') pvxAuthNote(k.t,!!k.i); } }catch(e){}

  window.addEventListener('pvx:persist',function(e){ var s=e&&e.detail&&e.detail.state; if(s==='error') unsynced=true; else if(s==='saved'||s==='idle') unsynced=false; });

  function clearCopy(){
    if(leaving||!DB.terminate||!DB.clearPersistence) return;
    if(unsynced||navigator.onLine===false){ console.info('[session] the offline copy stays: changes are still waiting to be sent'); return; }
    leaving=true;
    try{ localStorage.setItem(PURGE,'1'); }catch(e){}
    try{ var e0=document.getElementById('sbErr'), n0=(e0&&e0.textContent)?{t:e0.textContent,i:e0.classList.contains('pvx-info')}:(PVX_AUTH_NOTE?{t:PVX_AUTH_NOTE,i:!!PVX_AUTH_INFO}:null);
      if(n0) sessionStorage.setItem(NOTE,JSON.stringify(n0)); }catch(e){}
    var gone=false, go=function(){ if(gone) return; gone=true; try{ location.reload(); }catch(e){} }, t=setTimeout(go,4000);
    Promise.resolve().then(function(){ return DB.terminate(); }).then(function(){ return DB.clearPersistence(); })
      .then(function(){ try{ localStorage.removeItem(PURGE); }catch(e){} },function(e){ console.warn('[session] the offline copy will be removed the next time Flow opens',e&&e.code||''); })
      .then(function(){ clearTimeout(t); go(); });
  }

  var last=Date.now(), wrote=0, asking=false;
  function seen(force){ last=Date.now(); if(force===true||last-wrote>5000){ wrote=last; try{ localStorage.setItem(ACTIVE,String(last)); }catch(e){} } }
  function lastAny(){ var o=0; try{ o=Number(localStorage.getItem(ACTIVE))||0; }catch(e){} return Math.max(last,o); }

  AUTH.onAuthStateChanged(function(u){ if(u){ had=true; seen(true); } else if(had){ had=false; clearCopy(); } });
  if(LOBBY) return;

  ['pointerdown','keydown','wheel','touchstart'].forEach(function(t){ window.addEventListener(t,seen,{capture:true,passive:true}); });
  function idleOut(){
    try{ pvxAuthNote('Signed out after '+IDLE_MIN+' minute'+(IDLE_MIN===1?'':'s')+' without activity.',true); }catch(e){}   /* the sign-in card shows it (showLogin picks it up) */
    try{ if(typeof logout==='function') logout(); else AUTH.signOut(); }catch(e){ try{ AUTH.signOut(); }catch(_){} }
  }
  function ask(){
    asking=true; var shown=Date.now(), box=null;
    var t=setTimeout(function(){ try{ var b=box&&box.querySelector(lastAny()>shown?'button[data-v="1"]':'button[data-v="0"]'); if(b) b.click(); }catch(e){} },WARN_MS);
    var p=pvxAuthAlert({title:'Still working?', msg:'To protect patient information, Pravix signs out after '+IDLE_MIN+' minute'+(IDLE_MIN===1?'':'s')+' without activity.', ok:'Keep working', cancel:'Sign out'});
    try{ var all=document.querySelectorAll('.pvx-aa'); box=all[all.length-1]; if(box) box.id='pvxIdleAsk'; }catch(e){}
    p.then(function(keep){ clearTimeout(t); asking=false; if(keep) seen(true); else if(AUTH.currentUser) idleOut(); });
  }
  setInterval(function(){
    if(!AUTH.currentUser||asking||leaving) return;
    var idle=Date.now()-lastAny(), limit=IDLE_MIN*60000;
    if(idle>=limit){ idleOut(); return; }                       /* for example the computer slept */
    if(idle>=limit-WARN_MS&&typeof pvxAuthAlert==='function') ask();
  },Math.min(5000,Math.max(250,WARN_MS/4)));
})();
