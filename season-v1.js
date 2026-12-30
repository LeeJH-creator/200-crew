/* Decorative header only: automatic season in Korea, no persistent state or data access. */
(function(){
  'use strict';
  function seasonAt(date){
    const month=Number(new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Seoul',month:'numeric'}).format(date));
    return month>=3&&month<=5?'spring':month>=6&&month<=8?'summer':month>=9&&month<=11?'autumn':'winter';
  }
  function init(){
    const header=document.getElementById('crewHeader');
    if(!header||header.querySelector('.crew-season-decor'))return;
    const decor=document.createElement('div');
    decor.className='crew-season-decor';
    decor.dataset.season=seasonAt(new Date());
    decor.setAttribute('aria-hidden','true');
    // Deterministic, widely separated particles, concentrated near the edges.
    const positions=[5,94,12,86,23,77,2,98,16,82,29,71,8,91,19,80,26,74];
    for(let i=0;i<positions.length;i++){
      const p=document.createElement('span');
      p.className='crew-season-particle';
      p.style.setProperty('--left',positions[i]+'%');
      p.style.setProperty('--top',(12+(i*29)%77)+'%');
      p.style.setProperty('--size',(5+(i*7)%10)+'px');
      p.style.setProperty('--drift',((i%2?1:-1)*(8+(i*13)%24))+'px');
      p.style.setProperty('--angle',((i*57)%360)+'deg');
      p.style.setProperty('--duration',(3.0+(i%5)*.35)+'s');
      p.style.setProperty('--delay',((i%4)*.18)+'s');
      decor.appendChild(p);
    }
    // Preserve existing first/last paragraph selectors.
    header.insertBefore(decor,header.querySelector('h1'));
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
