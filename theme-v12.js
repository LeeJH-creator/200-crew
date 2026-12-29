/* Remember only the viewer's appearance choice on this browser. */
(function(){
  'use strict';
  const key='crew-theme-v1';
  const root=document.documentElement;
  let dark=false;
  try{dark=localStorage.getItem(key)==='dark'}catch(e){}
  root.dataset.theme=dark?'dark':'light';
  function init(){
    const button=document.getElementById('themeToggle');
    const icon=document.getElementById('themeIcon');
    const meta=document.querySelector('meta[name="theme-color"]');
    if(!button||!icon)return;
    function apply(){
      root.dataset.theme=dark?'dark':'light';
      button.setAttribute('aria-pressed',String(dark));
      button.setAttribute('aria-label',dark?'나이트 모드 끄기':'나이트 모드 켜기');
      button.title=dark?'밝은 화면으로 전환':'나이트 모드 켜기';
      icon.textContent=dark?'☀':'☾';
      if(meta)meta.setAttribute('content',dark?'#171d27':'#173c60');
    }
    button.addEventListener('click',function(){dark=!dark;apply();try{localStorage.setItem(key,dark?'dark':'light')}catch(e){}});
    apply();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
