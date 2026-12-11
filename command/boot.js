/* Pravix Command Center · the page's appearance before it paints (cc1). assets/pvx-appearance.js, loaded just before
   this, has already written the signed-in person's choice to the pvx_theme cookie; someone who never chose gets the
   device's own setting. The page's content policy allows no inline script, so this is its own small file. */
(function () {
  /* Never inside another site's frame: a page that can change every app must not be something a stranger's page can lay
     a button over. Framed, it stays blank and command/app.js doesn't start. (A response header would say this better;
     this site's hosting can't send one yet.) */
  if (window.top !== window.self) { document.documentElement.hidden = true; document.documentElement.setAttribute('data-framed', ''); return; }
  var m = document.cookie.match(/(?:^|;\s*)pvx_theme=(dark|light)/);
  var light = m ? m[1] === 'light' : !!(window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches);
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
})();
