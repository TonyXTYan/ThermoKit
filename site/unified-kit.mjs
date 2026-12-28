/* The legacy showcase URL may land on the catalogue placeholder before
   the native controller replaces it. Scroll to the live anchor after mount. */
function revealHash(){
 const name=location.hash.slice(1);
 if(!['catalogue','catalogueLayout','catalogueTheme'].includes(name))return;
 const target=document.getElementById('catalogue');
 if(target)requestAnimationFrame(()=>target.scrollIntoView({block:'start'}));
}
addEventListener('pageshow',revealHash);
addEventListener('hashchange',revealHash);
revealHash();
