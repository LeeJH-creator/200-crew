'use strict';
const $=id=>document.getElementById(id);
// Existing shared links may temporarily load an older cached HTML document.
// Do not attempt to render missing elements; navigate to the current HTML.
if(!$('achievements')){
 const u=new URL(location.href);
 if(u.searchParams.get('v')!=='3'){u.searchParams.set('v','3');location.replace(u.href)}
}

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=x=>x===null||x===undefined?'—':Number(x).toLocaleString('ko-KR',{maximumFractionDigits:1,minimumFractionDigits:0});
const km=x=>x===null||x===undefined?'—':num(x)+' km';
const pct=x=>x===null||x===undefined?'—':num(x*100)+'%';
const signed=x=>x===null||x===undefined?'—':(x>0?'+':'')+num(x);
const stat=(label,value,sub='')=>'<div class="stat"><span>'+esc(label)+'</span><b>'+esc(value)+'</b><small>'+esc(sub)+'</small></div>';
const nameButton=x=>'<button class="member" data-member="'+esc(x.id)+'">'+esc(x.name)+'</button>';
const blank=(n,msg)=>'<tr><td colspan="'+n+'" class="empty">'+esc(msg)+'</td></tr>';
let data=Crew.validate(structuredClone(window.CREW_DATA)), dirty=false;
let selectedMonth=data.months.map(m=>m.month).sort().at(-1)||'2026-12', selectedYear=selectedMonth.slice(0,4), selectedPerson=Crew.members(data)[0]?.id;
function populateSelect(el,items,value){el.innerHTML=items.map(x=>'<option value="'+esc(x[0])+'">'+esc(x[1])+'</option>').join('');if(items.some(x=>x[0]===value))el.value=value}
function years(){return [...new Set(data.months.map(m=>m.month.slice(0,4)))].sort().reverse()}
function updateSelectors(){
 let ys=years(); if(!ys.length)ys=[selectedYear];
 populateSelect($('yearSelect'),ys.map(y=>[y,y+'년']),selectedYear);
 if($('achievementYear'))populateSelect($('achievementYear'),ys.map(y=>[y,y+'년']),selectedYear);
 populateSelect($('personalYear'),ys.map(y=>[y,y+'년']),selectedYear);
 let persons=Crew.members(data);if(!persons.some(x=>x.id===selectedPerson))selectedPerson=persons[0]?.id;
 populateSelect($('personSelect'),persons.map(x=>[x.id,x.name]),selectedPerson);
 let yr=selectedMonth.slice(0,4), months=Array.from({length:12},(_,i)=>yr+'-'+String(i+1).padStart(2,'0'));
 populateSelect($('monthSelect'),months.map(m=>[m,m.slice(5)+'월']),selectedMonth);
 $('monthYearButtons').innerHTML=ys.map(y=>'<button class="'+(yr===y?'active':'')+'" data-year="'+esc(y)+'">'+esc(y)+'년</button>').join('');
 $('monthButtons').innerHTML=months.map(m=>'<button class="'+(m===selectedMonth?'active':data.months.some(x=>x.month===m)?'':'unavailable')+'" data-month="'+esc(m)+'">'+Number(m.slice(5))+'월</button>').join('');
 $('mode').textContent=data.demo?'테스트 데이터':'회원 전용';
 $('mode').classList.toggle('warn',data.demo||dirty);
 $('footerStatus').textContent=data.demo?'가상 회원·거리로 테스트 중':'200 CREW · 회원 전용 기록 · 자료 기준일은 월별 표시';
}
function monthlyView(){
 let x=Crew.monthly(data,selectedMonth);
 if(!x){$('monthInfo').textContent=selectedMonth+' · 등록된 자료 없음';$('monthStats').innerHTML='';$('monthRows').innerHTML=blank(8,'아직 자료가 등록되지 않았습니다.');return}
 $('monthInfo').textContent= x.month+' · '+x.m.asOf+' 기준 · '+(x.m.final?'월말 확정':'진행 중 (월말 미확정)');
 $('monthStats').innerHTML=stat('참가자',x.rows.length+'명','등록된 순위표 인원')+stat('200km 달성',x.achieved+'명',x.rows.length?'달성률 '+pct(x.achieved/x.rows.length):'—')+stat('월말 예상 달성',x.projected+'명',x.m.final?'최종':'현재 거리 ÷ 경과일 × 월 일수')+stat('평균 거리',km(x.average),'전체 '+km(x.total));
 const q=$('query').value.trim().toLowerCase(),rows=x.rows.filter(r=>r.name.toLowerCase().includes(q));
 $('monthRows').innerHTML=rows.length?rows.map(r=>'<tr><td class="rank '+(r.rank<=3?'top':'')+'">'+r.rank+'</td><td>'+nameButton(r)+'</td><td><strong>'+km(r.km)+'</strong></td><td><span class="status '+(!r.achieved?'wait':'')+'">'+(r.achieved?'달성':'진행')+'</span></td><td>'+km(r.remaining)+'</td><td>'+km(r.estimate)+'</td><td class="'+(r.delta>0?'positive':r.delta<0?'negative':'')+'">'+signed(r.delta)+'</td><td class="'+(r.rate>0?'positive':r.rate<0?'negative':'')+'">'+pct(r.rate)+'</td></tr>').join(''):blank(8,'해당 회원이 없습니다.');
}
function annualView(){
 let a=Crew.annual(data,selectedYear), finals=Crew.annual({...data,months:data.months.filter(m=>m.final)},selectedYear), byFinal=new Map(finals.rows.map(r=>[r.id,r]));
 let interim=new Set(a.months.filter(m=>!m.final).map(m=>m.month));$('annualInfo').textContent=selectedYear+'년 · '+a.coverage+'/12개월 등록 · '+a.finalCount+'개월 확정 (미등록 월 제외)';
 let sum=a.rows.reduce((s,x)=>s+x.total,0), count=finals.rows.reduce((s,x)=>s+x.participated,0), ach=finals.rows.reduce((s,x)=>s+x.achieved,0);
 $('yearStats').innerHTML=stat('누적 참가 회원',a.rows.length+'명')+stat('누적거리',km(sum),interim.size?'잠정 월 포함':'등록된 모든 월 합계')+stat('200km 달성',ach+'회','월말 확정 기록만')+stat('전체 달성률',count?pct(ach/count):'—',count+' 확정 참가 건 기준');
 const months=Array.from({length:12},(_,i)=>selectedYear+'-'+String(i+1).padStart(2,'0'));
 $('annualHead').innerHTML='<tr><th>순위</th><th>회원</th><th>누적 km</th><th>참가</th><th>달성</th><th>달성률</th><th>평균 km</th>'+months.map(m=>'<th>'+Number(m.slice(5))+'월'+(interim.has(m)?' (잠정)':'')+'</th>').join('')+'</tr>';
 $('annualRows').innerHTML=a.rows.length?a.rows.map((r,i)=>'<tr><td class="rank '+(i<3?'top':'')+'">'+(i+1)+'</td><td>'+nameButton(r)+'</td><td><strong>'+num(r.total)+'</strong></td><td>'+r.participated+'회</td><td>'+(byFinal.get(r.id)?.achieved??0)+'회</td><td>'+pct(byFinal.get(r.id)?.rate??null)+'</td><td>'+num(r.average)+'</td>'+months.map(m=>'<td class="'+(r.monthly[m]>=200?'positive':'')+'">'+num(r.monthly[m])+'</td>').join('')+'</tr>').join(''):blank(19,'해당 연도의 자료가 없습니다.');
}
function achievementView(){
 if(!$('achievements')||!Crew.achievementSummary)return;
 const a=Crew.achievementSummary(data,selectedYear);
 $('achievementInfo').textContent=selectedYear+'년 · 월말 확정 '+a.completed+'개월 기준';
 $('achievementStats').innerHTML=stat('200km 달성 회원',a.achievers+'명','1회 이상 달성')+stat('전체 달성',a.achievements+'회','월별 달성 합산')+stat('매월 달성',a.completed?a.perfect+'명':'—',a.completed?a.completed+'개월 모두 달성':'확정 월 없음')+stat('달성 경험률',a.participants?pct(a.achievers/a.participants):'—',a.participants+'명 중');
 $('achievementRows').innerHTML=a.tiers.length?a.tiers.map((t,i)=>'<tr class="'+(t.count===a.completed?'perfect-tier':'')+'"><td><span class="achievement-count">'+(t.count===a.completed?'🏆 ':i===0?'🥇 ':'')+t.count+'회</span></td><td><strong>'+Math.round(t.rate*100)+'%</strong></td><td>'+t.members.length+'명</td><td><div class="achievement-names">'+t.members.map(nameButton).join('')+'</div></td></tr>').join(''):blank(4,'아직 확정된 달성 기록이 없습니다.');
 $('achievementFoot').innerHTML='<tr><th colspan="2">합계</th><th>'+a.achievers+'명</th><td>총 '+a.achievements+'회 달성</td></tr>';
 $('achievementHint').textContent='달성률 = 달성 횟수 ÷ '+a.completed+'개 월말 확정 월. 200km 미만 회원명은 표시하지 않으며, 진행 중이거나 미등록된 월은 제외합니다.';
}
function personalView(){
 let a=Crew.annual(data,selectedYear), r=a.rows.find(x=>x.id===selectedPerson), p=Crew.members(data).find(x=>x.id===selectedPerson);
 let confirmed=Crew.annual({...data,months:data.months.filter(m=>m.final)},selectedYear).rows.find(x=>x.id===selectedPerson);
 $('personalName').textContent=p?p.name+' 개인 기록':'개인별 누적 기록';
 $('personalInfo').textContent=selectedYear+'년 · 누적은 잠정 포함 · 달성 횟수는 확정 월 기준';
 let life=data.months.flatMap(m=>m.members).filter(x=>x.id===selectedPerson),lifeSum=life.reduce((s,x)=>s+x.km,0);
 $('personStats').innerHTML=stat('선택 연도 누적',r?km(r.total):'—')+stat('전체 기간 누적',life.length?km(lifeSum):'—')+stat('200km 달성',r?(confirmed?.achieved??0)+'회':'—',confirmed?'확정 달성률 '+pct(confirmed.rate):'확정 기록 없음')+stat('참가월 평균',r?km(r.average):'—',r?r.participated+'개월 참가':'');
 let months=Array.from({length:12},(_,i)=>selectedYear+'-'+String(i+1).padStart(2,'0')),max=Math.max(200,...Object.values(r?.monthly||{}))*1.12, line=200/max*100, cumul=0;
 $('personChart').innerHTML=months.map(m=>{let d=r?.monthly[m];return '<div class="bar-col"><b>'+(d===undefined?'—':num(d))+'</b><div class="bar-track"><span class="goal-line" style="bottom:'+line+'%"></span><div class="bar '+(d>=200?'hit':'')+'" style="height:'+((d||0)/max*100)+'%"></div></div><span>'+Number(m.slice(5))+'월</span></div>'}).join('');
 $('personRows').innerHTML=months.map(m=>{let d=r?.monthly[m],src=data.months.find(x=>x.month===m);if(d!==undefined)cumul+=d;return '<tr><td>'+Number(m.slice(5))+'월</td><td>'+km(d)+'</td><td>'+(d===undefined?'—':km(cumul))+'</td><td>'+(d===undefined?'—':src?.final?(d>=200?'달성':'미달성'):(d>=200?'달성 (잠정)':'진행 중'))+'</td><td>'+esc(src?src.asOf+(src.final?'':' (진행 중)'):'—')+'</td></tr>'}).join('');
}
function refresh(){updateSelectors();monthlyView();annualView();achievementView();personalView();const hint=document.querySelector('#annual .hint');if(hint)hint.textContent='월별 — 표시는 미참가 또는 미등록. 실제 0km는 0으로 표시. 누적거리·참가·평균은 잠정 월 포함; 달성률과 횟수는 월말 확정 참가 기록만 집계합니다.'}
function show(view){document.querySelectorAll('.panel').forEach(p=>p.hidden=p.id!==view);document.querySelectorAll('.tab').forEach(t=>{t.classList.toggle('active',t.dataset.view===view);t.setAttribute('aria-selected',String(t.dataset.view===view));});}
document.addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;if(b.dataset.view)show(b.dataset.view);if(b.dataset.month){selectedMonth=b.dataset.month;selectedYear=selectedMonth.slice(0,4);refresh()}if(b.dataset.year){let ms=data.months.filter(x=>x.month.startsWith(b.dataset.year+'-')).map(x=>x.month).sort();selectedMonth=ms.at(-1)||b.dataset.year+'-01';selectedYear=b.dataset.year;refresh()}if(b.dataset.member){selectedPerson=b.dataset.member;refresh();show('personal')}});
$('query').addEventListener('input',monthlyView);
$('monthSelect').addEventListener('change',e=>{selectedMonth=e.target.value;selectedYear=selectedMonth.slice(0,4);refresh()});
$('yearSelect').addEventListener('change',e=>{selectedYear=e.target.value;refresh()});
$('achievementYear')?.addEventListener('change',e=>{selectedYear=e.target.value;refresh()});
$('personalYear').addEventListener('change',e=>{selectedYear=e.target.value;refresh()});
$('personSelect').addEventListener('change',e=>{selectedPerson=e.target.value;personalView()});
refresh();
$('lock').addEventListener('click',()=>{history.replaceState(null,'',location.pathname+location.search);location.reload()});

window.CREW_READY=true;
