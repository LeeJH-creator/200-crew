'use strict';
const $=id=>document.getElementById(id);
// Upgrade old cached entry pages without changing the member-link fragment.
if(!$('weeklyGrowth')||!document.querySelector('script[src^="unlock-v11.js"]')){
 const u=new URL(location.href);
 if(u.searchParams.get('v')!=='11'){u.searchParams.set('v','11');location.replace(u.href)}
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=x=>x===null||x===undefined?'—':Number(x).toLocaleString('ko-KR',{maximumFractionDigits:1,minimumFractionDigits:1});
const km=x=>x===null||x===undefined?'—':num(x)+' km';
const goalPercentFor=x=>Math.floor(x/2);
const pct=x=>x===null||x===undefined?'—':num(x*100)+'%';
const signed=x=>x===null||x===undefined?'—':(x>0?'+':'')+num(x);
const stat=(label,value,sub='')=>'<div class="stat"><span>'+esc(label)+'</span><b>'+esc(value)+'</b><small>'+esc(sub)+'</small></div>';
const nameButton=x=>'<button class="member" data-member="'+esc(x.id)+'">'+esc(x.name)+'</button>';
const blank=(n,msg)=>'<tr><td colspan="'+n+'" class="empty">'+esc(msg)+'</td></tr>';
let data=Crew.validate(structuredClone(window.CREW_DATA)), dirty=false;
let selectedMonth=data.months.map(m=>m.month).sort().at(-1)||'2026-12', selectedYear=selectedMonth.slice(0,4), selectedPerson=localStorageSafePin();
function localStorageSafePin(){try{return localStorage.getItem('crew200.pinnedMember.v1')||null}catch{return null}}
function rememberPerson(id){try{localStorage.setItem('crew200.lastMember.v1',id)}catch{}}
const sortState={monthly:{key:'rank',dir:'asc'},annual:{key:'rank',dir:'asc'}};
function populateSelect(el,items,value){el.innerHTML=items.map(x=>'<option value="'+esc(x[0])+'">'+esc(x[1])+'</option>').join('');if(items.some(x=>x[0]===value))el.value=value}
function years(){return [...new Set(data.months.map(m=>m.month.slice(0,4)))].sort().reverse()}
function updateSelectors(){
 let ys=years(); if(!ys.length)ys=[selectedYear];
 populateSelect($('yearSelect'),ys.map(y=>[y,y+'년']),selectedYear);
 if($('achievementYear'))populateSelect($('achievementYear'),ys.map(y=>[y,y+'년']),selectedYear);
 populateSelect($('personalYear'),ys.map(y=>[y,y+'년']),selectedYear);
 let persons=Crew.members(data);if(!persons.some(x=>x.id===selectedPerson))selectedPerson=null;
 populateSelect($('personSelect'),[['','회원 선택'],...persons.map(x=>[x.id,x.name])],selectedPerson||'');
 let yr=selectedMonth.slice(0,4), months=Array.from({length:12},(_,i)=>yr+'-'+String(i+1).padStart(2,'0'));
 populateSelect($('monthSelect'),months.map(m=>[m,m.slice(5)+'월']),selectedMonth);
 $('monthYearButtons').innerHTML=ys.map(y=>'<button class="'+(yr===y?'active':'')+'" data-year="'+esc(y)+'">'+esc(y)+'년</button>').join('');
 $('monthButtons').innerHTML=months.map(m=>'<button class="'+(m===selectedMonth?'active':data.months.some(x=>x.month===m)?'':'unavailable')+'" data-month="'+esc(m)+'">'+Number(m.slice(5))+'월</button>').join('');
 $('mode').textContent=data.demo?'테스트 데이터':'회원 전용';
 $('mode').classList.toggle('warn',data.demo||dirty);
 $('footerStatus').textContent=data.demo?'가상 회원·거리로 테스트 중':'200 CREW · 회원 전용 기록 · 자료 기준일은 월별 표시';
}
function sortHead(view,cols){
 const st=sortState[view];
 return '<tr>'+cols.map(([key,label])=>'<th scope="col" aria-sort="'+(st.key===key?(st.dir==='asc'?'ascending':'descending'):'none')+'"><button type="button" class="sort-head" data-sort-view="'+view+'" data-sort-key="'+esc(key)+'">'+esc(label)+'<span aria-hidden="true" class="sort-arrow">'+(st.key===key?(st.dir==='asc'?' ▲':' ▼'):' ↕')+'</span></button></th>').join('')+'</tr>'
}
function deltaCell(value,formatter=signed){return '<td class="'+(value>0?'positive':value<0?'negative':'')+'">'+formatter(value)+'</td>'}

/* Separate local personal pin, view mode and temporary filters; no member data sent. */
function localRead(key){try{return localStorage.getItem(key)}catch{return null}}
function localSave(key,value){try{localStorage.setItem(key,value)}catch{}}
let pinnedId=localRead('crew200.pinnedMember.v1')||null;
let monthLayout=localRead('crew200.monthLayout.v1')==='cards'?'cards':'table',monthFilter='all',monthFilterMonth=null,monthDetailed=false;
function monthStatus(r,provisional){return r.achieved?'달성':r.near?'달성 코앞':provisional?'진행':'미달성'}
function progressMarkup(r){
 const percent=goalPercentFor(r.km),width=Math.min(100,Math.max(0,percent));
 return '<span class="row-progress '+(r.achieved?'hit':r.near?'near':'')+'" role="progressbar" aria-label="월 200 km 목표" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+width+'" title="목표 '+percent+'%"><span style="width:'+width+'%"></span></span>';
}
function filterDefinitions(provisional){
 return [['all','전체',()=>true],['achieved','달성',r=>r.achieved],['near','달성 코앞',r=>r.near],['progress',provisional?'진행':'미달성',r=>!r.achieved&&!r.near],['improved',provisional?'전월 대비 상승 예상':'전월 대비 상승',r=>(provisional?r.estimatedDelta:r.delta)>0]].filter(d=>provisional||d[0]!=='near');
}
function renderMonthTools(x,provisional){
 if(!$('monthFilters')||!$('monthlyCards')||!$('layoutTable')||!$('layoutCards')||!$('cardSortWrap')||!$('cardSort')||!$('monthlyScrollTip'))return ()=>true;
 if(monthFilterMonth!==selectedMonth){monthFilterMonth=selectedMonth;monthFilter='all'}
 const defs=filterDefinitions(provisional);
 if(!defs.some(d=>d[0]===monthFilter))monthFilter='all';
 const rows=x?.rows||[];
 $('monthFilters').innerHTML=defs.map(([key,label,fn])=>'<button type="button" class="filter-chip" data-month-filter="'+key+'" aria-pressed="'+String(monthFilter===key)+'"'+(key==='improved'&&provisional?' title="월말 예상과 전월 확정 실적 비교"':'')+'>'+label+' <span>'+rows.filter(fn).length+'</span>'+'</button>').join('');
 const cards=monthLayout==='cards',pane=document.querySelector('.monthly-scroll');
 const detail=$('monthDetailToggle'),wrap=$('monthDetailOption');if(detail){detail.checked=monthDetailed;detail.disabled=cards}if(wrap)wrap.hidden=cards;
 if(pane)pane.hidden=cards;
 $('monthlyScrollTip').hidden=cards;$('monthlyCards').hidden=!cards;$('cardSortWrap').hidden=!cards;
 $('layoutTable').setAttribute('aria-pressed',String(!cards));$('layoutCards').setAttribute('aria-pressed',String(cards));
 const st=sortState.monthly;
 $('cardSort').value=st.key==='estimatedDelta'||st.key==='delta'?'improvement':['rank','km','remaining'].includes(st.key)?st.key:'rank';
 return defs.find(d=>d[0]===monthFilter)?.[2]||(()=>true);
}
/* Display-only improvements: existing source data and 200 km award rules are unchanged. */
function remainingTimeLabel(t){
 if(!t.hasTime)return t.remaining===0?'마감일':'약 '+t.remaining+'일';
 if(t.remaining<=0)return '마감';
 const hours=t.remaining*24;
 if(hours<1)return '약 '+Math.max(1,Math.round(hours*60))+'분';
 if(hours<72)return '약 '+Math.round(hours)+'시간';
 return '약 '+Math.round(t.remaining)+'일';
}
function milestoneCounts(rows){return [100,150,200].map(goal=>({goal,count:rows.filter(r=>r.km>=goal).length}))}
function renderMilestones(x){
 const el=$('monthMilestones');if(!el)return;el.hidden=!x;
 if(!x){el.innerHTML='';return}
 const items=milestoneCounts(x.rows),state=x.m.final?'월말 확정':'현재 집계 · 잠정';
 el.innerHTML='<div class="crew-growth-heading"><h3>함께 쌓아가는 작은 성취</h3><span>'+state+'</span></div><div class="milestone-grid">'+items.filter(({goal})=>goal!==200).map(({goal,count})=>'<div class="milestone-tile"><span>'+goal+' km 이상</span><strong>'+count+'<small>명</small></strong><div class="milestone-meter" aria-hidden="true"><i style="width:'+(x.rows.length?100*count/x.rows.length:0)+'%"></i></div></div>').join('')+'</div><p class="crew-growth-note">100·150 km는 중간 성취입니다. 각 기준을 넘은 인원은 중복 집계됩니다. 200 km 달성 인원은 상단에 표시합니다.</p>';
}
function personalMilestoneProgress(d,id,m,amount){
 const goals=[100,150,200],next=goals.find(g=>amount<g);
 const title=next?(m.final?'이번 달 쌓은 기록':'다음 목표까지 · '+num(Crew.round(next-amount))+' km'):'200 km 목표 달성!';
 const current=Crew.monthly(d,m.month)?.rows.find(x=>x.id===id),last=current?.last;
 let growth='';if(last!==null&&last!==undefined){
  const delta=Crew.round(amount-last);
  if(m.final)growth=delta>0?'전월 확정 대비 '+num(delta)+' km 성장했어요.':delta===0?'전월과 같은 꾸준한 거리예요.':'전월 '+num(last)+' km · 이번 달 '+num(amount)+' km';
  else growth=delta>0?'전월 확정 거리를 '+num(delta)+' km 넘어섰어요 (현재 잠정).':'전월 확정 '+num(last)+' km · 이번 달 현재 '+num(amount)+' km (잠정)';
 }else growth='전월의 확정 참가 기록이 없어 비교하지 않습니다.';
 return '<div class="personal-milestones"><div class="personal-milestone-heading"><strong>'+esc(title)+'</strong><span>'+esc(m.month)+'</span></div><div class="personal-milestone-list">'+goals.map(g=>'<span class="'+(amount>=g?'reached':'not-reached')+'">'+(amount>=g?'<span aria-label="달성">✓</span> ':'')+g+' km</span>').join('')+'</div><p class="crew-growth-note">'+esc(growth)+'</p></div>';
}
function annualTrendData(d,year){
 return Array.from({length:12},(_,i)=>{const month=year+'-'+String(i+1).padStart(2,'0'),x=Crew.monthly(d,month);
 return x?{month,total:x.total,average:x.average,count:x.rows.length,final:x.m.final,asOf:x.m.asOf}:{month,total:null,average:null,count:null,final:null,asOf:null}});
}
let trendMonth=null;
function trendDetail(r){
 const mon=Number(r.month.slice(5))+'월';
 if(r.total===null)return mon+' · 미등록';
 return mon+' · 총 '+km(r.total)+' · 참가자 평균 '+km(r.average)+' · '+r.count+'명 · '+(r.final?'확정':'잠정 ('+r.asOf+' 기준)');
}
function selectTrendMonth(month){
 if(!month.startsWith(selectedYear+'-'))return;const row=annualTrendData(data,selectedYear).find(x=>x.month===month);
 if(!row)return;trendMonth=month;
 const detail=$('annualTrendDetail');if(detail)detail.textContent=trendDetail(row);
 document.querySelectorAll('button[data-trend-month]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.trendMonth===month)));
}
// Two equal intervals, rounded up to a readable domain; no data changes.
function trendAxisMax(values){
 const target=Math.max(1,...values.map(v=>v??0))*1.08/2;
 const unit=10**Math.floor(Math.log10(Math.max(1,target)));
 const step=([1,1.5,2,2.5,3,4,5,6,8,10].find(n=>n*unit>=target)||10)*unit;
 return 2*step;
}
function renderAnnualTrend(){
 const box=$('annualTrend');if(!box)return;
 const rows=annualTrendData(data,selectedYear);
 if(!trendMonth?.startsWith(selectedYear+'-'))trendMonth=(rows.filter(r=>r.total!==null).at(-1)||rows[0]).month;
 function chart(key,title){
  const max=trendAxisMax(rows.map(r=>r[key]));
  const axis='<div class="crew-trend-axis" aria-hidden="true">'+[max,max/2,0].map((v,i)=>'<span style="top:'+(i*50)+'%">'+v.toLocaleString('ko-KR',{maximumFractionDigits:1})+'</span>').join('')+'</div>';
  return '<div class="crew-trend-chart"><div class="crew-trend-title"><strong>'+title+'</strong><small>km</small></div><div class="crew-trend-plot">'+axis+'<div class="crew-trend-bars">'+rows.map(r=>{const value=r[key],mon=Number(r.month.slice(5));const label=mon+'월 '+title+' '+(value===null?'미등록':km(value)+(r.final?' · 확정':' · 잠정'));
   const height=value===null?0:value/max*100;
   return '<button type="button" class="crew-trend-col" data-trend-month="'+r.month+'" aria-pressed="'+String(trendMonth===r.month)+'" aria-label="'+esc(label)+'" title="'+esc(label)+'"><span class="crew-trend-track"><i class="'+(value===null?'missing':(r.final?'final':'provisional')+(value===0?' zero':'') )+'" style="height:'+height+'%"></i>'+(value===null?'<small>—</small>':'')+'</span><span>'+mon+'</span></button>';
  }).join('')+'</div></div></div>';
 }
 box.innerHTML='<div class="crew-growth-heading"><h3>월별 거리 추이</h3><span>'+esc(selectedYear)+'년</span></div><p class="crew-growth-note">참가자 평균은 해당 월 등록 인원으로 나눈 값입니다. 잠정 월은 빗금, 미등록 월은 —로 표시됩니다.</p><div class="crew-trend-pair">'+chart('total','전체 거리')+chart('average','참가자 평균')+'</div><p id="annualTrendDetail" class="crew-trend-detail" aria-live="polite">'+esc(trendDetail(rows.find(r=>r.month===trendMonth)||rows[0]))+'</p><p class="crew-growth-note">막대 또는 월을 누르면 실제 거리와 참가 인원을 확인할 수 있어요.</p>';
}

function renderMonthHighlights(x,provisional){
 const pin=$('pinnedMonth'),near=$('nearEncourage');if(!pin||!near)return;
 pin.hidden=!pinnedId;near.hidden=true;near.innerHTML='';
 if(pinnedId){
 const person=Crew.members(data).find(m=>m.id===pinnedId),r=x?.rows.find(m=>m.id===pinnedId);
 if(!person){pin.hidden=true}
 else pin.innerHTML='<div class="pin-head"><strong>내 기록 · '+nameButton(person)+'</strong><span>'+esc(selectedMonth)+'</span></div>'+(r?'<div class="pin-summary"><b>'+km(r.km)+'</b><span>'+r.rank+'위 · '+(r.achieved?'200 km 달성':km(r.remaining)+' 남음')+'</span></div>'+progressMarkup(r):'<p class="hint">조회 월에 등록된 기록이 없습니다.</p>');
 }
 const nearRows=(provisional?x?.rows.filter(r=>r.near):[])||[];
 if(nearRows.length){
 near.hidden=false;
 let rem=remainingTimeLabel(x.timing);
 near.innerHTML='<strong class="near-strip-label">200 km 코앞</strong><span class="near-strip-names">'+nearRows.map(r=>'<span class="near-strip-person">'+nameButton(r)+' <small title="200 km까지 남은 거리">'+num(r.remaining)+' km</small></span>').join(' <span class="near-strip-dot" aria-hidden="true">·</span> ')+'</span><span class="near-strip-time" title="집계 시점 기준">남은 '+esc(rem)+'</span>';
 }
}
function dailyNeed(r){return r.achieved?'달성 완료':r.perDay===null?'—':r.perDay>30?'—':km(Math.ceil(r.perDay*10)/10)}
function shownRate(r,estimated){return r.last>=50?(estimated?r.estimatedRate:r.rate):null}
function renderMonthlyCards(rows,provisional){
 if(!$('monthlyCards'))return;$('monthlyCards').innerHTML=rows.length?rows.map(r=>'<article class="month-card"><div class="month-card-head"><span class="rank">#'+r.rank+'</span>'+nameButton(r)+'<span class="status '+(r.near?'near':!r.achieved?'wait':'')+'">'+monthStatus(r,provisional)+'</span></div><div class="month-card-distance"><strong>'+km(r.km)+'</strong><span>'+goalPercentFor(r.km)+'%</span></div>'+progressMarkup(r)+'<div class="month-card-details"><span>'+(r.achieved?'목표 달성':km(r.remaining)+' 남음')+'</span>'+(provisional&&!r.achieved&&r.perDay!==null?'<span>하루 필요 '+dailyNeed(r)+'</span>':'')+'</div></article>').join(''):'<p class="hint">해당 회원이 없습니다.</p>';
}
function refreshPinButton(p){
 const b=$('pinMember'),on=!!p&&p.id===pinnedId;if(!b)return;b.disabled=!p;b.setAttribute('aria-pressed',String(on));b.textContent=on?'내 기록 고정 해제':'내 기록으로 고정';
}


/* Shared season totals calculated from registered records only, never hardcoded. */
const EARTH_CIRCUMFERENCE_KM=40075;
function seasonSummary(d,year){
 const a=Crew.annual(d,year);
 const total=Crew.round(a.rows.reduce((s,r)=>s+r.total,0));
 return {year,total,laps:total/EARTH_CIRCUMFERENCE_KM,registered:a.coverage,finalized:a.finalCount,participants:a.rows.length,provisional:a.months.some(m=>!m.final)};
}
function historySummary(d){
 const years=[...new Set(d.months.map(m=>m.month.slice(0,4)))].sort();
 const rows=years.map(year=>{
  const months=d.months.filter(m=>m.month.startsWith(year+'-'));
  const total=Crew.round(months.reduce((s,m)=>s+m.members.reduce((t,r)=>t+r.km,0),0));
  const confirmed=Crew.round(months.filter(m=>m.final).reduce((s,m)=>s+m.members.reduce((t,r)=>t+r.km,0),0));
  const participants=new Set(months.flatMap(m=>m.members.map(r=>r.id))).size;
  const achievements=months.filter(m=>m.final).reduce((s,m)=>s+m.members.filter(r=>r.km>=200).length,0);
  const participationCount=months.reduce((s,m)=>s+m.members.length,0);
  const confirmedCount=months.filter(m=>m.final).reduce((s,m)=>s+m.members.length,0);
  return {year,total,confirmed,participants,achievements,registered:months.length,finalized:months.filter(m=>m.final).length,averagePeople:months.length?participationCount/months.length:null,confirmedRate:confirmedCount?achievements/confirmedCount:null};
 });
 const total=Crew.round(rows.reduce((s,r)=>s+r.total,0));
 return {rows,total,laps:total/EARTH_CIRCUMFERENCE_KM,months:d.months.length,achievements:rows.reduce((s,r)=>s+r.achievements,0),pending:rows.filter(r=>r.finalized<r.registered)};
}
function renderHistory(){
 const box=$('seasonAnnual');if(!box)return;const h=historySummary(data),rows=h.rows;
 box.hidden=!rows.length;if(!rows.length){box.innerHTML='';return}
 const max=Math.max(10000,Math.ceil(Math.max(...rows.map(r=>r.total))/10000)*10000);
 const first=rows[0].year,last=rows.at(-1).year,n=rows.length;
 const heading='함께 달린 '+n+'년',span=first===last?first+'년':first+' – '+last;
 box.innerHTML='<div class="history-heading"><h3>'+heading+'</h3><p>'+span+' · '+h.months+'개월 기록</p></div><div class="history-hero"><div class="history-total"><span>'+n+'년 누적거리</span><strong>'+num(h.total)+' <small>km</small></strong></div><div class="history-summary"><strong>지구 약 '+h.laps.toFixed(2)+'바퀴</strong><b>200 km 달성 '+h.achievements.toLocaleString('ko-KR')+'회 (확정)</b></div></div><div class="history-chart-heading"><h4>연도별 비교</h4><span>막대 상한 '+max.toLocaleString('ko-KR')+' km</span></div><div class="history-col-head" aria-hidden="true"><span>연도</span><span>누적거리 (km)</span><span>참가 인원</span><span>200 km 달성</span></div><div class="history-rows">'+rows.map(r=>{
  const pending=r.finalized<r.registered,confirmed=r.confirmed/max*100,provisional=Math.max(0,(r.total-r.confirmed)/max*100);
  return '<article class="history-row"><div class="history-year"><strong>'+r.year+'</strong>'+(pending?'<small>잠정 포함</small>':'')+'</div><div class="history-distance"><strong>'+num(r.total)+' <small>km</small></strong><div class="history-track" role="img" aria-label="'+esc(r.year+'년 확정 '+km(r.confirmed)+(pending?' · 잠정 '+km(Crew.round(r.total-r.confirmed)):''))+'"><i style="width:'+confirmed+'%"></i>'+(pending?'<i class="history-provisional" style="width:'+provisional+'%"></i>':'')+'</div></div><div class="history-people"><span>참가 인원</span><strong>'+r.participants+'명</strong><div class="history-secondary">월평균 <b>'+num(r.averagePeople)+'명</b></div></div><div class="history-achievements"><span>200 km 달성</span><strong>'+r.achievements+'회</strong><div class="history-secondary">달성률 <b>'+pct(r.confirmedRate)+'</b></div>'+(pending?'<small>'+r.finalized+'개월 확정</small>':'')+'</div></article>';
 }).join('')+'</div><p class="history-note">'+(h.pending.length?'빗금은 진행 중인 월의 잠정 거리입니다. ':'')+'월평균 참가 인원은 등록 월 기준, 달성률·횟수는 월말 확정 참가 건 기준입니다.</p>';
}
const HEAT_LABELS={hit:'달성(확정)',miss:'미달성(확정)',pending:'잠정 기록',absent:'등록 기록 없음',undated:'월 미등록'};
function heatmapEntry(m,id){
 if(!m)return {kind:'undated',km:null,label:'월 미등록'};
 const r=m.members.find(x=>x.id===id);
 if(!r)return {kind:'absent',km:null,label:m.final?'확정 월 등록 기록 없음':'잠정 월 등록 기록 없음'};
 if(!m.final)return {kind:'pending',km:r.km,label:'잠정 기록 · '+(r.km>=200?'현재 목표 달성':'현재 목표 미달성')};
 return {kind:r.km>=200?'hit':'miss',km:r.km,label:r.km>=200?'달성(확정)':'미달성(확정)'};
}
function heatmapData(d,year){
 const a=Crew.annual(d,year),byMonth=new Map(a.months.map(m=>[m.month,m]));
 const months=Array.from({length:12},(_,i)=>year+'-'+String(i+1).padStart(2,'0'));
 let rows=a.rows.map(r=>({...r,cells:months.map(k=>heatmapEntry(byMonth.get(k),r.id))}));
 rows=rows.map(r=>({...r,hits:r.cells.filter(c=>c.kind==='hit').length})).sort((a,b)=>b.hits-a.hits||a.name.localeCompare(b.name,'ko'));
 return {months,rows};
}
function renderHeatmap(){
 const box=$('achievementHeatmap'),legend=$('heatmapLegend'),head=$('heatmapHead'),body=$('heatmapRows'),detail=$('heatmapDetail');
 if(!box||!legend||!head||!body||!detail)return;
 const h=heatmapData(data,selectedYear);
 legend.innerHTML=Object.entries(HEAT_LABELS).map(([kind,label])=>'<span><i class="heat-cell '+kind+'" aria-hidden="true"></i>'+esc(label)+'</span>').join('');
 head.innerHTML='<tr><th scope="col">회원</th>'+h.months.map(m=>'<th scope="col">'+Number(m.slice(5))+'월</th>').join('')+'</tr>';
 body.innerHTML=h.rows.length?h.rows.map(r=>'<tr><td>'+nameButton(r)+'</td>'+r.cells.map((c,i)=>{
 const info=r.name+' · '+(i+1)+'월 · '+(c.km===null?'':km(c.km)+' · ')+c.label;
 return '<td><button type="button" class="heat-cell '+c.kind+'" data-heat-detail="'+esc(info)+'" aria-label="'+esc(info)+'" title="'+esc(info)+'"></button></td>'
 }).join('')+'</tr>').join(''):blank(13,'해당 연도 등록 회원이 없습니다.');
 detail.textContent=selectedYear+'년 · '+h.rows.length+'명 · 잠정·미등록은 확정 달성 횟수에 포함하지 않습니다.';
}

function monthlyView(){
 const x=Crew.monthly(data,selectedMonth),provisional=!!x&&!x.m.final;
 const cols=[['rank','순위'],['name','회원'],['km','누적거리'],['achieved','상태'],['remaining','목표 부족']];
 if(provisional){cols.push(['perDay','하루 필요']);if(monthDetailed)cols.push(['estimate','월말 예상'],['delta','현재−전월'],['estimatedDelta','예상−전월'],['estimatedRate','예상 향상률']);}
 else{cols.push(['delta','전월 차이']);if(monthDetailed)cols.push(['rate','향상률']);}
 const st=sortState.monthly;if(!cols.some(c=>c[0]===st.key)&&!(monthLayout==='cards'&&st.key==='estimatedDelta')){st.key='rank';st.dir='asc'}
 $('monthHead').innerHTML=sortHead('monthly',cols);const table=document.querySelector('.monthly-table');table?.classList.toggle('provisional',provisional);table?.classList.toggle('detailed',monthDetailed);
 const activeFilter=renderMonthTools(x,provisional);renderMonthHighlights(x,provisional);renderMilestones(x);
 if(!x){$('monthInfo').textContent=selectedMonth+' · 등록된 자료 없음';$('monthTiming').textContent='';$('monthStats').innerHTML='';$('monthRows').innerHTML=blank(cols.length,'아직 자료가 등록되지 않았습니다.');if($('monthlyCards'))$('monthlyCards').innerHTML='<p class="hint">아직 자료가 등록되지 않았습니다.</p>';if($('monthFilterInfo'))$('monthFilterInfo').textContent='';return}
 const t=x.timing;
 $('monthInfo').textContent=x.m.asOf+(t.hasTime?' '+x.m.asOfTime+' KST':'')+' 기준 · '+(x.m.final?'월말 확정':('잠정 · 경과 '+num(t.elapsed)+'/'+t.total+'일 · 남은 '+remainingTimeLabel(t)));
 $('monthTiming').textContent=x.m.final?'전월 확정 실적과 비교합니다. 전월 50 km 미만은 향상률을 표시하지 않습니다.':'월말 예상 = 현재 일평균 × 월 전체 일수. 하루 필요 30 km 초과 및 전월 50 km 미만의 예상 향상률은 —로 표시합니다.'+(t.hasTime?' 집계 시각 기준.':' 기준일 포함 경과일 계산.');
 $('monthStats').innerHTML=stat('참가자',x.rows.length+'명','등록 인원')+stat('200 km 달성',x.achieved+'명',x.rows.length?'달성률 '+pct(x.achieved/x.rows.length):'—')+(provisional?stat('월말 예상 달성',x.projected+'명','현재 페이스 유지 가정'):stat('전체 거리',km(x.total),'월말 확정'))+stat('평균 거리',km(x.average),provisional?'전체 '+km(x.total):'참가자 평균');
 const q=$('query').value.trim().toLowerCase(),rows=Crew.sortedRows(x.rows.filter(r=>r.name.toLowerCase().includes(q)&&activeFilter(r)),st.key,st.dir,(r,k)=>k==='achieved'?Number(r.achieved):k==='estimatedRate'?shownRate(r,true):k==='rate'?shownRate(r,false):k==='perDay'?(r.perDay>30?null:r.perDay):r[k]);
 if($('monthFilterInfo'))$('monthFilterInfo').textContent=rows.length+'명 표시 · 전체 '+x.rows.length+'명';renderMonthlyCards(rows,provisional);
 const cells={rank:r=>'<td class="rank '+(r.rank<=3?'top':'')+'">'+r.rank+'</td>',name:r=>'<td>'+nameButton(r)+'</td>',km:r=>'<td><strong>'+km(r.km)+'</strong>'+progressMarkup(r)+'</td>',achieved:r=>'<td><span class="status '+(r.near?'near':!r.achieved?'wait':'')+'">'+monthStatus(r,provisional)+'</span></td>',remaining:r=>'<td>'+km(r.remaining)+'</td>',perDay:r=>'<td>'+dailyNeed(r)+'</td>',estimate:r=>'<td>'+km(r.estimate)+'</td>',delta:r=>deltaCell(r.delta),estimatedDelta:r=>deltaCell(r.estimatedDelta),estimatedRate:r=>deltaCell(shownRate(r,true),pct),rate:r=>deltaCell(shownRate(r,false),pct)};
 $('monthRows').innerHTML=rows.length?rows.map(r=>'<tr'+(r.near?' class="near-row"':'')+'>'+cols.map(([key])=>cells[key](r)).join('')+'</tr>').join(''):blank(cols.length,'해당 회원이 없습니다.');
}
function annualView(){
 renderHistory();renderAnnualTrend();
 let a=Crew.annual(data,selectedYear), finals=Crew.annual({...data,months:data.months.filter(m=>m.final)},selectedYear), byFinal=new Map(finals.rows.map(r=>[r.id,r]));
 let interim=new Set(a.months.filter(m=>!m.final).map(m=>m.month));$('annualInfo').textContent=selectedYear+'년 · '+a.coverage+'/12개월 등록 · '+a.finalCount+'개월 확정 (미등록 월 제외)';
 let sum=a.rows.reduce((s,x)=>s+x.total,0), count=finals.rows.reduce((s,x)=>s+x.participated,0), ach=finals.rows.reduce((s,x)=>s+x.achieved,0);
 $('yearStats').innerHTML=stat('누적 참가 회원',a.rows.length+'명')+stat('누적거리',km(sum),interim.size?'잠정 월 포함':'등록된 모든 월 합계')+stat('200 km 달성',ach+'회','월말 확정 기록만')+stat('전체 달성률',count?pct(ach/count):'—',count+' 확정 참가 건 기준');
 const months=Array.from({length:12},(_,i)=>selectedYear+'-'+String(i+1).padStart(2,'0'));
 const cols=[['rank','순위'],['name','회원'],['total','누적 km'],['participated','참가'],['achieved','달성'],['rate','달성률'],['average','평균 km'],...months.map((m,i)=>['m'+i,Number(m.slice(5))+'월'+(interim.has(m)?' (잠정)':'')])];
 const st=sortState.annual;
 $('annualHead').innerHTML=sortHead('annual',cols);
 const ranked=a.rows.map((r,i)=>({...r,rank:i+1,achieved:byFinal.get(r.id)?.achieved??0,rate:byFinal.get(r.id)?.rate??null}));
 const rows=Crew.sortedRows(ranked,st.key,st.dir,(r,k)=>/^m\d+$/.test(k)?r.monthly[months[Number(k.slice(1))]]:r[k]);
 $('annualRows').innerHTML=rows.length?rows.map(r=>'<tr><td class="rank '+(r.rank<=3?'top':'')+'">'+r.rank+'</td><td>'+nameButton(r)+'</td><td><strong>'+num(r.total)+'</strong></td><td>'+r.participated+'회</td><td>'+r.achieved+'회</td><td>'+pct(r.rate)+'</td><td>'+num(r.average)+'</td>'+months.map(m=>'<td class="'+(r.monthly[m]>=200?'positive':'')+'">'+num(r.monthly[m])+'</td>').join('')+'</tr>').join(''):blank(19,'해당 연도의 자료가 없습니다.');
}
// All badges and streaks use only completed months; an absent/missed calendar month breaks a streak.
function recognitionData(d,id,year){
 const all=d.months.slice().sort((a,b)=>a.month.localeCompare(b.month));
 const finals=all.filter(m=>m.final), selected=all.filter(m=>m.month.startsWith(year+'-'));
 let longest=0,current=0,lastHit=null;
 const index=m=>Number(m.slice(0,4))*12+Number(m.slice(5));
 for(const m of finals){
  const x=m.members.find(r=>r.id===id);
  if(x&&x.km>=200){const i=index(m.month);current=lastHit===i-1?current+1:1;lastHit=i;longest=Math.max(longest,current)}
  else{current=0;lastHit=null}
 }
 const yrRows=selected.map(m=>({m,x:m.members.find(r=>r.id===id)})).filter(r=>r.x);
 const yrFinal=yrRows.filter(r=>r.m.final);
 const highest=yrFinal.length?yrFinal.slice().sort((a,b)=>b.x.km-a.x.km||a.m.month.localeCompare(b.m.month))[0]:null;
 const activeMonths=yrFinal.filter(r=>r.x.km>0).length;
 const badges=[
  {id:'streak3',icon:'◆',name:'3개월 연속',detail:'200 km 3개월 연속',earned:longest>=3},
  {id:'streak6',icon:'✦',name:'6개월 연속',detail:'200 km 6개월 연속',earned:longest>=6},
  {id:'streak12',icon:'★',name:'12개월 연속',detail:'200 km 12개월 연속',earned:longest>=12},
  {id:'active12',icon:'✓',name:'12개월 개근',detail:year+'년 매월 0 km 초과 러닝',earned:activeMonths===12}
 ].filter(b=>b.earned);
 const highestStreak=badges.filter(b=>b.id.startsWith('streak')).at(-1);
 for(const b of badges)if(b.id.startsWith('streak'))b.name=b===highestStreak?'최장 '+longest+'개월':b.name.replace(' 연속',' 이상');
 return {longest,current,confirmedAchievements:yrFinal.filter(r=>r.x.km>=200).length,confirmedParticipation:yrFinal.length,
  activeMonths,total:Math.round(yrRows.reduce((s,r)=>s+r.x.km,0)*100)/100,
  highest:highest?{km:highest.x.km,month:highest.m.month}:null,provisional:yrRows.some(r=>!r.m.final),
  asOf:selected.at(-1)?.asOf??null,latestFinal:finals.at(-1)?.month??null,badges,hasRecords:yrRows.length>0};
}
function badgeIcon(id){const paths={streak3:'<path d="M12 2 22 12 12 22 2 12Z"/>',streak6:'<path d="M12 1 14.8 9.2 23 12 14.8 14.8 12 23 9.2 14.8 1 12 9.2 9.2Z"/>',streak12:'<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.9-6.2-3.3-6.2 3.3L7 14.2 2 9.3l6.9-1Z"/>',active12:'<path d="m4.5 12 4.5 4.5L19.5 6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'};return '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">'+(paths[id]||paths.streak3)+'</svg>'}
function recognitionBadgeMarkup(b){return '<span class="recognition-chip '+esc(b.id)+'" title="'+esc(b.detail)+'">'+badgeIcon(b.id)+' '+esc(b.name)+'</span>'}
function badgeBoard(){
 const el=$('recognitionBadges');if(!el)return;
 const badges=[['streak3','◆','3개월 연속','200 km 연속 3개월'],['streak6','✦','6개월 연속','200 km 연속 6개월'],['streak12','★','12개월 연속','200 km 연속 12개월'],['active12','✓','12개월 개근',selectedYear+'년 매월 러닝']];
 const people=Crew.members(data).map(m=>({...m,r:recognitionData(data,m.id,selectedYear)}));
 el.innerHTML=badges.map(([id,icon,name,detail])=>{
  let hits=people.filter(x=>x.r.badges.some(b=>b.id===id));
  return '<article class="badge-board-item '+id+'"><span class="badge-board-icon">'+badgeIcon(id)+'</span><div><strong>'+esc(name)+'</strong><small>'+esc(detail)+'</small></div><b>'+hits.length+'명</b><div class="badge-board-names">'+(hits.length?hits.map(nameButton).join(' '):'<small>아직 달성한 회원 없음</small>')+'</div></article>'
 }).join('');
}
let selectedCardBlob=null,cardRenderVersion=0,cardFileName='';
function cardText(ctx,text,x,y,size,color,weight='700',maxWidth=940){
 ctx.font=weight+' '+size+'px "Noto Sans CJK KR", "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
 ctx.fillStyle=color;ctx.fillText(String(text),x,y,maxWidth);
}
function rounded(ctx,x,y,w,h,r,fill,stroke){
 ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.quadraticCurveTo(x+w,y,x+w,y+r);ctx.lineTo(x+w,y+h-r);ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);ctx.lineTo(x+r,y+h);ctx.quadraticCurveTo(x,y+h,x,y+h-r);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.stroke()}
}
const cardThemeKey='crew200.recordCardTheme.v1';
let cardTheme=localRead(cardThemeKey)==='cream'?'cream':'black';
let cardFontsPromise;
function cardFontsReady(){
 return cardFontsPromise??=(document.fonts?.load?Promise.all([
  document.fonts.load('700 246px "Crew Condensed"','2,468.6'),
  document.fonts.load('italic 700 76px "Crew Condensed"','200 CREW')
 ]).catch(()=>{}):Promise.resolve());
}
function updateCardThemeControls(){
 $('cardThemeBlack')?.setAttribute('aria-pressed',String(cardTheme==='black'));
 $('cardThemeCream')?.setAttribute('aria-pressed',String(cardTheme==='cream'));
}
function setCardTheme(theme){
 if(!['black','cream'].includes(theme))return;
 cardTheme=theme;localSave(cardThemeKey,theme);updateCardThemeControls();
 personalRecognition(Crew.members(data).find(x=>x.id===selectedPerson));
}
function drawRecordCard(canvas,p,r,year,theme=cardTheme){
 canvas.width=1080;canvas.height=1350;
 const ctx=canvas.getContext('2d');if(!ctx)return;
 const dark=theme!=='cream',P=dark?{
  top:'#161818',bottom:'#1d1d1c',ink:'#F7F1E9',muted:'#BDBAB4',accent:'#FA734A',rule:'#42413E',track:'#393B3A',trackAccent:'#684034',footer:'#161818',badgeBg:'#2C2623',badgeLine:'#7B5145',badgeText:'#F9B49B'
 }:{
  top:'#FAF7F0',bottom:'#F4EDE1',ink:'#242825',muted:'#62675E',accent:'#AF4528',rule:'#CFC9BB',track:'#E0C9B8',trackAccent:'#CE9278',footer:'#F0E7D9',badgeBg:'#F7EDE2',badgeLine:'#D3AE9A',badgeText:'#943D25'
 };
 const KR='"Noto Sans CJK KR","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif',LAT='"Crew Condensed","Barlow Condensed","Arial Narrow",sans-serif',SANS=KR;
 function tx(text,x,y,size,color,weight=700,family=KR,maxWidth=940,italic=false,align='left'){
  ctx.font=(italic?'italic ':'')+weight+' '+size+'px '+family;ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='alphabetic';ctx.fillText(String(text),x,y,maxWidth);
  const w=Math.min(maxWidth,ctx.measureText(String(text)).width);ctx.textAlign='left';return w;
 }
 function tracked(text,x,y,color,size=22,gap=3){
  ctx.font='700 '+size+'px '+SANS;ctx.fillStyle=color;ctx.textAlign='left';
  for(const c of text){ctx.fillText(c,x,y);x+=ctx.measureText(c).width+gap}
 }
 function rule(y,color=P.rule,width=2){ctx.beginPath();ctx.moveTo(72,y);ctx.lineTo(1008,y);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
 function oval(cx,cy,half,rad,color){
  ctx.beginPath();ctx.moveTo(cx-half,cy-rad);ctx.lineTo(cx+half,cy-rad);
  ctx.arc(cx+half,cy,rad,-Math.PI/2,Math.PI/2);ctx.lineTo(cx-half,cy+rad);
  ctx.arc(cx-half,cy,rad,Math.PI/2,Math.PI*1.5);ctx.closePath();ctx.strokeStyle=color;ctx.lineWidth=3;ctx.stroke();
 }
 const g=ctx.createLinearGradient(0,0,0,1350);g.addColorStop(0,P.top);g.addColorStop(1,P.bottom);ctx.fillStyle=g;ctx.fillRect(0,0,1080,1350);
 for(let n=0;n<6;n++)oval(1018,dark?826:861,dark?168:145,(dark?124:97)+n*26,n===(dark?2:3)?P.trackAccent:P.track);
 if(dark){ctx.fillStyle=P.accent;ctx.fillRect(70,68,10,77)}
 tx('200 CREW',dark?104:72,140,76,P.ink,700,LAT,690,true);
 tx('복사골 마라톤클럽',dark?105:75,185,28,P.muted,400,KR);
 tracked('SEASON',843,97,P.muted,20,3);tx(year,1008,161,54,P.accent,700,LAT,200,false,'right');
 rule(228,dark?P.rule:P.ink,dark?2:3);tx(p.name,72,340,65,P.ink,700,KR,936);
 tracked('ANNUAL DISTANCE',74,412,P.accent,23,4);tx('연간 누적거리'+(r.provisional?' · 잠정 포함':''),72,465,31,P.muted,400,KR);
 const amount=r.hasRecords?num(r.total):'—',amountColor=dark?P.ink:P.accent;
 let size=246;ctx.font='700 '+size+'px '+LAT;
 if(ctx.measureText(amount).width>800)size=Math.floor(size*800/ctx.measureText(amount).width);
 const w=tx(amount,54,714,size,amountColor,700,LAT,800);
 if(r.hasRecords)tx('km',54+w+24,710,64,P.accent,700,SANS,125);
 rule(795);tx('200 km 달성',72,875,31,P.muted,700,KR);
 const count=r.confirmedParticipation>0?String(r.confirmedAchievements):'—',cc=dark?P.accent:P.ink;
 const cw=tx(count,68,1041,150,cc,700,LAT,440);
 if(r.confirmedParticipation>0)tx('회',68+cw+14,1036,50,cc,700,KR);
 tx(r.confirmedParticipation>0?'월말 확정 기록 기준':'확정 참가 기록 없음',72,1103,26,P.muted,400,KR);
 ctx.fillStyle=P.footer;ctx.fillRect(0,1129,1080,221);
 if(r.badges.length){
  const n=r.badges.length,gap=12,bw=Math.min(276,(936-gap*(n-1))/n);
  r.badges.forEach((b,i)=>{
   const x=72+i*(bw+gap),y=1151;
   rounded(ctx,x,y,bw,65,32,P.badgeBg,P.badgeLine);
   ctx.beginPath();ctx.arc(x+33,y+32,16,0,Math.PI*2);ctx.strokeStyle=P.badgeText;ctx.lineWidth=2;ctx.stroke();
   ctx.beginPath();ctx.moveTo(x+24,y+32);ctx.lineTo(x+31,y+39);ctx.lineTo(x+42,y+24);ctx.lineWidth=3;ctx.stroke();
   tx(b.name,x+58,y+41,25,P.badgeText,700,KR,bw-68);
  });
 }
 rule(1245);tx(r.asOf?r.asOf.replace(/-/g,'.')+' 기준':'자료 미등록',72,1305,25,P.muted,400,KR);
 tracked('RUNNING CLUB',748,1302,P.muted,20,2);
}
function personalRecognition(p){
 const section=$('personalRecognition'),canvas=$('recordCanvas');if(!section||!canvas)return;
 const box=$('personalBadgeList'),st=$('streakSummary'),dl=$('downloadCard'),sh=$('shareCard'),info=$('cardMessage');
 selectedCardBlob=null;dl.disabled=true;if(sh)sh.hidden=true;if(info)info.textContent='';
 const v=++cardRenderVersion;
 if(!p){section.hidden=true;return}
 section.hidden=false;
 const r=recognitionData(data,p.id,selectedYear);
 box.innerHTML=r.badges.length?r.badges.map(recognitionBadgeMarkup).join(''):'<span class="hint">아직 배지 없음 · 한 걸음씩 도전해 보세요.</span>';
 st.textContent='최장 연속 '+r.longest+'개월 · 최근 연속 '+r.current+'개월 · '+selectedYear+'년 실제 러닝 '+r.activeMonths+'개월 (월말 확정 기준)';
 canvas.setAttribute('aria-label',p.name+' '+selectedYear+'년 러닝 기록 카드');
 updateCardThemeControls();
 const theme=cardTheme,year=selectedYear;
 cardFileName='200CREW_'+p.name.replace(/[^\p{L}\p{N}_-]/gu,'_')+'_'+year+'_'+theme+'.png';
 const render=()=>{
  if(v!==cardRenderVersion)return;
  drawRecordCard(canvas,p,r,year,theme);
  if(canvas.toBlob)canvas.toBlob(blob=>{
   if(v!==cardRenderVersion||!blob)return;
   selectedCardBlob=blob;dl.disabled=false;
   if(sh&&navigator.canShare&&navigator.share){
    try{sh.hidden=!navigator.canShare({files:[new File([blob],cardFileName,{type:'image/png'})]})}catch{sh.hidden=true}
   }
  },'image/png');
 };
 drawRecordCard(canvas,p,r,year,theme);
 cardFontsReady().then(render);
}
function downloadCard(){
 if(!selectedCardBlob)return;
 const url=URL.createObjectURL(selectedCardBlob),a=document.createElement('a');a.href=url;a.download=cardFileName;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
 const msg=$('cardMessage');if(msg)msg.textContent='이미지 저장이 시작되었습니다. 공유는 본인 동의를 받아 진행해 주세요.';
}
async function shareCard(){
 if(!selectedCardBlob||!navigator.share)return;
 try{await navigator.share({files:[new File([selectedCardBlob],cardFileName,{type:'image/png'})],title:'200 CREW 나의 기록'});if($('cardMessage'))$('cardMessage').textContent='공유를 완료했습니다.'}
 catch(e){if(e.name!=='AbortError'&&$('cardMessage'))$('cardMessage').textContent='공유 기능을 사용할 수 없습니다. 이미지 저장 버튼을 이용해 주세요.'}
}
function achievementView(){
 if(!$('achievements')||!Crew.achievementSummary)return;
 const a=Crew.achievementSummary(data,selectedYear);
 $('achievementInfo').textContent=selectedYear+'년 · 월말 확정 '+a.completed+'개월 기준';
 $('achievementStats').innerHTML=stat('200 km 달성 회원',a.achievers+'명','1회 이상 달성')+stat('전체 달성',a.achievements+'회','월별 달성 합산')+stat('매월 달성',a.completed?a.perfect+'명':'—',a.completed?a.completed+'개월 모두 달성':'확정 월 없음')+stat('달성 경험률',a.participants?pct(a.achievers/a.participants):'—','확정 월 기준 '+a.participants+'명 중');
 $('achievementRows').innerHTML=a.tiers.length?a.tiers.map((t,i)=>'<tr class="'+(t.count===a.completed?'perfect-tier':'')+'"><td><span class="achievement-count">'+(t.count===a.completed?'🏆 ':i===0?'🥇 ':'')+t.count+'회</span></td><td><strong>'+Math.round(t.rate*100)+'%</strong></td><td>'+t.members.length+'명</td><td><div class="achievement-names">'+t.members.map(nameButton).join('')+'</div></td></tr>').join(''):blank(4,'아직 확정된 달성 기록이 없습니다.');
 $('achievementFoot').innerHTML='<tr><th colspan="2">합계</th><th>'+a.achievers+'명</th><td>총 '+a.achievements+'회 달성</td></tr>';
 $('achievementCards').innerHTML=a.tiers.length?a.tiers.map((t,i)=>'<article class="achievement-card '+(t.count===a.completed?'perfect-tier':'')+'"><div class="tier-card-heading"><strong>'+ (t.count===a.completed?'🏆 ':i===0?'🥇 ':'')+t.count+'회 달성</strong><span>'+Math.round(t.rate*100)+'% · '+t.members.length+'명</span></div><div class="achievement-names">'+t.members.map(nameButton).join('')+'</div></article>').join('')+'<div class="achievement-card-total">합계 <strong>'+a.achievers+'명 · '+a.achievements+'회</strong></div>':'<p class="hint">아직 확정된 달성 기록이 없습니다.</p>';

 $('achievementHint').textContent='달성률 = 달성 횟수 ÷ '+a.completed+'개 월말 확정 월. 위 달성 횟수별 명단에는 1회 이상 확정 달성 회원만 표시합니다. 진행 중이거나 미등록된 월은 달성 횟수에서 제외합니다.';renderHeatmap();badgeBoard();
}
// Use distance-order ranking, not the display table's current sort order.
function neighborRanks(d,id,year){
 const m=d.months.filter(m=>m.month.startsWith(year+'-')).slice().sort((a,b)=>a.month.localeCompare(b.month)).at(-1);
 if(!m)return null;
 const rows=Crew.monthly(d,m.month).rows,i=rows.findIndex(r=>r.id===id);
 if(i<0)return {m,self:null,ahead:null,behind:null};
 const self=rows[i],ahead=rows[i-1]??null,behind=rows[i+1]??null;
 return {m,self,ahead,behind,leadGap:ahead?Crew.round(ahead.km-self.km):null,trailGap:behind?Crew.round(self.km-behind.km):null}
}
function personalNeighbors(p){
 const box=$('rankNeighbors');if(!box)return;
 const x=p?neighborRanks(data,p.id,selectedYear):null;
 if(!x){box.innerHTML='<h3>👟 내 앞뒤 순위</h3><p class="hint">등록된 월간 기록이 없습니다.</p>';return}
 const label=esc(x.m.month+' · '+x.m.asOf+(x.m.asOfTime?' '+x.m.asOfTime+' KST':'')+' 기준 · '+(x.m.final?'확정':'잠정'));
 const heading='<div class="neighbor-heading"><h3>👟 내 앞뒤 순위</h3><span>'+label+'</span></div>';
 if(!x.self){box.innerHTML=heading+'<p class="hint">선택 연도의 최신 월에 이 회원의 기록이 없습니다.</p>';return}
 const a=x.ahead,b=x.behind,rank=x.self.rank;
 const ahead=a?'<span class="neighbor-side"><span class="neighbor-label">앞</span> <strong>'+a.rank+'위 '+esc(a.name)+'님</strong>'+(x.leadGap===0?' 동률':'까지 <b>+'+num(x.leadGap)+' km</b>')+'</span>':'<span class="neighbor-side"><span class="neighbor-label">앞</span> '+(rank===1?'1위입니다!':'앞 순위 없음')+'</span>';
 const behind=b?'<span class="neighbor-side"><span class="neighbor-label">뒤</span> <strong>'+b.rank+'위 '+esc(b.name)+'님</strong>과 '+(x.trailGap===0?'동률':'<b>'+num(x.trailGap)+' km</b> 차')+'</span>':'<span class="neighbor-side"><span class="neighbor-label">뒤</span> 다음 순위 없음</span>';
 box.innerHTML=heading+'<div class="neighbor-self">현재 <strong>'+rank+'위</strong> · '+km(x.self.km)+'</div><div class="neighbor-comparison">'+ahead+behind+'</div><p class="neighbor-caption">선택 연도의 최신 등록 월 누적거리 기준 · 같은 거리는 공동 순위 · 앞 회원과의 차이는 현재 동률까지의 거리입니다.</p>';
}
function personalWeekly(p){
 const box=$('weeklyGrowth');if(!box)return;
 const x=p?CrewWeekly.summary(data,p.id,selectedYear):null;
 const head='<div class="weekly-title"><h3>🌱 주간 성장 카드</h3><span>순위보다 꾸준함</span></div>';
 if(!x||x.monthKm===null){box.innerHTML=head+'<p class="hint">선택 연도의 최신 월에 등록된 기록이 없습니다.</p>';return}
 const goalPercent=goalPercentFor(x.monthKm),remaining=Math.max(0,Crew.round(200-x.monthKm));
 let progress='<div class="weekly-goal"><span>'+Number(x.month.month.slice(5))+'월 200 km 목표 · '+(x.month.final?'확정':'잠정')+'</span><strong>'+km(x.monthKm)+' / 200 km</strong></div><div class="weekly-progress" role="progressbar" aria-label="월 200 km 목표" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.min(100,goalPercent)+'"><span style="width:'+Math.min(100,goalPercent)+'%"></span></div><div class="weekly-goal-end"><b>'+goalPercent+'%</b><span>'+ (remaining===0?'목표 달성!':km(remaining)+' 남았어요')+'</span></div>';
 progress+=personalMilestoneProgress(data,p.id,x.month,x.monthKm);
 if(!x.latest){box.innerHTML=head+progress+'<p class="hint">이 기간에는 주간 비교용 집계 자료가 없습니다.</p>';return}
 const lab=s=>s?.asOf+(s?.asOfTime?' '+s.asOfTime.slice(0,5):'');
 const first=(data.snapshots??[]).filter(s=>s.members.some(m=>m.id===p.id)).slice().sort((a,b)=>a.asOf.localeCompare(b.asOf))[0];
 const expected1=first?CrewWeekly.shift(first.asOf,7):null,expected2=first?CrewWeekly.shift(first.asOf,14):null;
 const msg=(g,expected)=>g?.reason==='corrected'?'기록 정정 확인 필요':g?.reason==='unfinalized'?'전월 확정 후 비교 가능':g?.reason==='member'?'회원별 비교 자료 부족':expected&&x.latest.asOf<expected?Number(expected.slice(5,7))+'/'+Number(expected.slice(8))+'부터 표시 예정':'비교일 집계 자료 부족';
 const a=x.recent?.km,b=x.previous?.km;
 const fmt=(g)=>g?.km!==null&&g?.km!==undefined?km(g.km):'—';
 const delta=x.delta===null?'—':signed(x.delta)+' km';
 box.innerHTML=head+progress+'<div class="weekly-grid">'+stat('최근 7일 증가',fmt(x.recent),a===null?msg(x.recent,expected1):x.priorDay.slice(5)+' → '+x.latest.asOf.slice(5))+stat('직전 7일 증가',fmt(x.previous),b===null?msg(x.previous,expected2):x.earlierDay.slice(5)+' → '+x.priorDay.slice(5))+stat('주간 변화',delta,x.delta===null?'두 구간 비교 자료 필요':'최근 7일 − 직전 7일')+'</div><p class="weekly-caption">집계 기준 '+esc(lab(x.latest))+' KST · 같은 날짜 간격의 누적거리 차이입니다. 실제 달리기 날짜나 횟수와 다를 수 있으며, 누락 자료는 추정하지 않습니다. 주간 수치는 비교일 자료가 정상 갱신된 경우 표시됩니다.</p>';
}
function personalView(){
 let a=Crew.annual(data,selectedYear), r=a.rows.find(x=>x.id===selectedPerson), p=Crew.members(data).find(x=>x.id===selectedPerson);
 let confirmed=Crew.annual({...data,months:data.months.filter(m=>m.final)},selectedYear).rows.find(x=>x.id===selectedPerson);
 $('personalName').textContent=p?p.name+' 개인 기록':'개인별 누적 기록';refreshPinButton(p);
 $('personalEmpty').hidden=!!p;$('personalContent').hidden=!p;
 if(!p){$('personalInfo').textContent='회원 선택 후 기록을 확인하세요.';personalRecognition(null);return}
 personalNeighbors(p);
 personalWeekly(p);
 $('personalInfo').textContent=selectedYear+'년 · 누적은 잠정 포함 · 달성 횟수는 확정 월 기준';
 let life=data.months.flatMap(m=>m.members).filter(x=>x.id===selectedPerson),lifeSum=life.reduce((s,x)=>s+x.km,0);
 $('personStats').innerHTML=stat('선택 연도 누적',r?km(r.total):'—')+stat('전체 기간 누적',life.length?km(lifeSum):'—')+stat('200 km 달성',r?(confirmed?.achieved??0)+'회':'—',confirmed?'확정 달성률 '+pct(confirmed.rate):'확정 기록 없음')+stat('참가월 평균',r?km(r.average):'—',r?r.participated+'개월 참가':'');
 let months=Array.from({length:12},(_,i)=>selectedYear+'-'+String(i+1).padStart(2,'0')),max=Math.max(200,...Object.values(r?.monthly||{}))*1.12, line=200/max*100, cumul=0;
 $('chartDetail').textContent='막대를 누르면 해당 월의 거리를 확인할 수 있습니다.';
 $('personChart').innerHTML=months.map(m=>{let d=r?.monthly[m],month=Number(m.slice(5)),title=month+'월 · '+km(d);return '<button type="button" class="bar-col chart-month" data-chart-month="'+month+'" data-chart-detail="'+esc(title)+'" aria-label="'+esc(title)+'" title="'+esc(title)+'"><b class="chart-value">'+(d===undefined?'—':num(d))+'</b><span class="bar-track"><span class="goal-line" style="bottom:'+line+'%"></span><span class="bar '+(d>=200?'hit':'')+'" style="height:'+((d||0)/max*100)+'%"></span></span><span class="chart-month-label">'+month+'<span class="chart-month-unit">월</span></span></button>'}).join('');
 $('personRows').innerHTML=months.map(m=>{let d=r?.monthly[m],src=data.months.find(x=>x.month===m);if(d!==undefined)cumul+=d;const status=d===undefined?'—':src?.final?(d>=200?'달성':'미달성'):(d>=200?'달성 (잠정)':'진행 중');const distance=v=>v===undefined?'—':num(v)+'<span class="distance-unit"> km</span>';const date=src?'<span class="date-full">'+esc(src.asOf)+'</span><span class="date-short">'+esc(src.asOf.slice(5))+'</span>'+(!src.final?'<small class="date-provisional">잠정</small>':''):'—';return '<tr><td>'+Number(m.slice(5))+'월</td><td>'+distance(d)+'</td><td>'+(d===undefined?'—':distance(cumul))+'</td><td>'+status+'</td><td>'+date+'</td></tr>'}).join('');
 personalRecognition(p);
}
function refresh(){updateSelectors();monthlyView();annualView();achievementView();personalView();const hint=document.querySelector('#annual .hint');if(hint)hint.textContent='월별 — 표시는 미참가 또는 미등록. 실제 0 km는 0.0으로 표시. 누적거리·참가·평균은 잠정 월 포함; 달성률과 횟수는 월말 확정 참가 기록만 집계합니다.'}
function show(view){document.querySelectorAll('.panel').forEach(p=>p.hidden=p.id!==view);document.querySelectorAll('.tab').forEach(t=>{t.classList.toggle('active',t.dataset.view===view);t.setAttribute('aria-selected',String(t.dataset.view===view));});}
document.addEventListener('click',e=>{let b=e.target.closest('button');if(!b)return;if(b.dataset.trendMonth){selectTrendMonth(b.dataset.trendMonth);return}if(b.dataset.heatDetail){if($('heatmapDetail'))$('heatmapDetail').textContent=b.dataset.heatDetail;return}if(b.dataset.monthFilter){monthFilter=b.dataset.monthFilter;monthlyView();Array.from(document.querySelectorAll('button[data-month-filter]')).find(el=>el.dataset.monthFilter===monthFilter)?.focus();return}if(b.dataset.monthLayout){monthLayout=b.dataset.monthLayout==='cards'?'cards':'table';localSave('crew200.monthLayout.v1',monthLayout);monthlyView();return}if(b.dataset.chartDetail){$('chartDetail').textContent=b.dataset.chartDetail;return}if(b.dataset.sortView){const v=b.dataset.sortView,st=sortState[v],k=b.dataset.sortKey;if(st.key===k)st.dir=st.dir==='asc'?'desc':'asc';else{st.key=k;st.dir=['rank','name','remaining','perDay'].includes(k)?'asc':'desc'};(v==='monthly'?monthlyView:annualView)();const next=Array.from(document.querySelectorAll('button[data-sort-view][data-sort-key]')).find(el=>el.dataset.sortView===v&&el.dataset.sortKey===k);next?.focus();return}if(b.dataset.view)show(b.dataset.view);if(b.dataset.month){selectedMonth=b.dataset.month;selectedYear=selectedMonth.slice(0,4);refresh()}if(b.dataset.year){let ms=data.months.filter(x=>x.month.startsWith(b.dataset.year+'-')).map(x=>x.month).sort();selectedMonth=ms.at(-1)||b.dataset.year+'-01';selectedYear=b.dataset.year;refresh()}if(b.dataset.member){selectedPerson=b.dataset.member;rememberPerson(selectedPerson);refresh();show('personal')}});
$('query').addEventListener('input',monthlyView);
$('monthDetailToggle')?.addEventListener('change',e=>{monthDetailed=e.target.checked;monthlyView()});
$('cardSort')?.addEventListener('change',e=>{const key=e.target.value;sortState.monthly={key:key==='improvement'?(Crew.monthly(data,selectedMonth)?.m.final?'delta':'estimatedDelta'):key,dir:['rank','remaining'].includes(key)?'asc':'desc'};monthlyView()});
$('pinMember')?.addEventListener('click',()=>{if(!selectedPerson)return;pinnedId=pinnedId===selectedPerson?null:selectedPerson;localSave('crew200.pinnedMember.v1',pinnedId||'');refreshPinButton(Crew.members(data).find(m=>m.id===selectedPerson));monthlyView()});
$('monthSelect').addEventListener('change',e=>{selectedMonth=e.target.value;selectedYear=selectedMonth.slice(0,4);refresh()});
$('yearSelect').addEventListener('change',e=>{selectedYear=e.target.value;refresh()});
$('achievementYear')?.addEventListener('change',e=>{selectedYear=e.target.value;refresh()});
$('personalYear').addEventListener('change',e=>{selectedYear=e.target.value;refresh()});
$('personSelect').addEventListener('change',e=>{selectedPerson=e.target.value||null;rememberPerson(selectedPerson||'');personalView()});
$('cardThemeBlack')?.addEventListener('click',()=>setCardTheme('black'));
$('cardThemeCream')?.addEventListener('click',()=>setCardTheme('cream'));
$('downloadCard')?.addEventListener('click',downloadCard);
$('shareCard')?.addEventListener('click',shareCard);
refresh();
$('lock').addEventListener('click',()=>{history.replaceState(null,'',location.pathname+location.search);location.reload()});

window.CREW_READY=true;
