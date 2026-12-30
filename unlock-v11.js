'use strict';
window.addEventListener('hashchange',()=>location.reload());
(async()=>{
 const gate=document.getElementById('gate'), msg=document.getElementById('gateMessage');
 const key=new URLSearchParams(location.hash.slice(1)).get('key');
 if(!key)return;
 msg.textContent='전용 링크 확인 중…';
 try{
  if(!/^[A-Za-z0-9_-]{43}$/.test(key))throw Error('Invalid link');
  const response=await fetch('records.enc.json',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'});
  if(!response.ok)throw Error('Unavailable');
  window.CREW_DATA=Crew.validate(await CrewCrypto.open(key,await response.json()));
  const script=document.createElement('script');script.src='app-v11.js?v=34';
  script.onload=()=>{if(!window.CREW_READY){msg.textContent='화면을 불러오지 못했습니다. 잠시 후 다시 열어 주세요.';return}gate.hidden=true;document.querySelector('main').hidden=false;document.querySelector('footer').hidden=false};
  script.onerror=()=>{msg.textContent='화면을 불러오지 못했습니다. 잠시 후 다시 열어 주세요.'};
  document.body.append(script);
 }catch{msg.textContent='유효하지 않거나 변경된 전용 링크입니다. 운영자에게 최신 링크를 요청해 주세요.'}
})();
