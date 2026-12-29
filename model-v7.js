(function(root,factory){const api=factory();if(typeof module!=='undefined')module.exports=api;else root.Crew=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
const goal=200, finite=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0, round=x=>Math.round((x+Number.EPSILON)*100)/100;
function monthOK(m){return /^\d{4}-(0[1-9]|1[0-2])$/.test(m)}
function monthDays(m){return new Date(Number(m.slice(0,4)),Number(m.slice(5)),0).getDate()}
function prevMonth(m){const d=new Date(Number(m.slice(0,4)),Number(m.slice(5))-2,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')}
function validate(d){if(!d||d.schemaVersion!==1||!Array.isArray(d.months))throw Error('데이터 형식이 올바르지 않습니다.');let dates=new Set(), ids=new Map();for(const mo of d.months){if(!monthOK(mo.month)||dates.has(mo.month))throw Error('월 중복 또는 잘못된 월');dates.add(mo.month);if(!/^\d{4}-\d{2}-\d{2}$/.test(mo.asOf)||mo.asOf.slice(0,7)!==mo.month||Number(mo.asOf.slice(8))<1||Number(mo.asOf.slice(8))>monthDays(mo.month))throw Error(mo.month+' 기준일 오류');if(!Array.isArray(mo.members)||typeof mo.final!=='boolean')throw Error('월 데이터 오류');const seen=new Set();for(const x of mo.members){if(typeof x.id!=='string'||!x.id.trim()||typeof x.name!=='string'||!x.name.trim()||!finite(x.km)||seen.has(x.id))throw Error(mo.month+' 회원 중복 또는 거리 오류');seen.add(x.id);if(ids.has(x.id)&&ids.get(x.id)!==x.name)throw Error(x.id+'의 이름이 달라졌습니다.');ids.set(x.id,x.name)}}return d}
function members(d){return [...new Map(d.months.flatMap(m=>m.members.map(x=>[x.id,x.name]))).entries()].map(([id,name])=>({id,name})).sort((a,b)=>a.name.localeCompare(b.name,'ko'))}
// Use actual KST extraction time when supplied by the verified CSV, otherwise count the reference day conservatively.
function monthTiming(m){
 const total=monthDays(m.month),day=Number(m.asOf.slice(8)),hasTime=!m.final&&/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(m.asOfTime||'');
 let elapsed=m.final?total:day;
 if(hasTime){const [h,min,s=0]=m.asOfTime.split(':').map(Number);elapsed=day-1+(h*3600+min*60+s)/86400}
 const remaining=Math.max(0,total-elapsed);
 return {total,day,hasTime,elapsed,remaining,projectionDays:Math.max(elapsed,1/24)};
}
function monthly(d,month){
 let m=d.months.find(v=>v.month===month);if(!m)return null;
 let prev=d.months.find(v=>v.month===prevMonth(month)&&v.final),pm=new Map((prev?.members||[]).map(x=>[x.id,x.km]));
 const timing=monthTiming(m),days=timing.elapsed,rem=timing.remaining;
 let rows=m.members.slice().sort((a,b)=>b.km-a.km||a.name.localeCompare(b.name,'ko')).map((x,i,a)=>{
  let last=pm.get(x.id),delta=last===undefined?null:round(x.km-last),estimate=m.final?x.km:round(x.km*timing.total/timing.projectionDays),estimatedDelta=last===undefined?null:round(estimate-last),remaining=round(Math.max(0,goal-x.km));
  return {...x,rank:i&&x.km===a[i-1].km?0:i+1,last:last??null,delta,rate:last>0?delta/last:null,remaining,estimate,estimatedDelta,estimatedRate:last>0?estimatedDelta/last:null,perDay:!m.final&&rem>0?Math.ceil(remaining/rem*100)/100:null,near:!m.final&&remaining>0&&remaining<=10,achieved:x.km>=goal}
 });
 let rank=0;rows.forEach(r=>{if(r.rank)rank=r.rank;else r.rank=rank});
 let total=round(rows.reduce((s,x)=>s+x.km,0));return {month,m,rows,total,average:rows.length?round(total/rows.length):null,achieved:rows.filter(x=>x.achieved).length,projected:rows.filter(x=>x.estimate>=goal).length,days,rem,timing}
}
function sortedRows(rows,key,dir,value){
 return rows.slice().sort((a,b)=>{let av=value(a,key),bv=value(b,key);if(av==null&&bv==null)return 0;if(av==null)return 1;if(bv==null)return -1;return (typeof av==='string'?av.localeCompare(bv,'ko'):av-bv)*(dir==='asc'?1:-1)});
}
function annual(d,year){let months=d.months.filter(m=>m.month.startsWith(year+'-')).sort((a,b)=>a.month.localeCompare(b.month)), agg=new Map();for(let m of months)for(let x of m.members){if(!agg.has(x.id))agg.set(x.id,{id:x.id,name:x.name,monthly:{},total:0,participated:0,achieved:0});let a=agg.get(x.id);a.monthly[m.month]=x.km;a.total+=x.km;a.participated++;a.achieved+=x.km>=goal?1:0}let rows=[...agg.values()].map(a=>({...a,total:round(a.total),average:round(a.total/a.participated),rate:a.achieved/a.participated})).sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name,'ko'));return {months,rows,coverage:months.length,finalCount:months.filter(m=>m.final).length}}
// Achievement board uses completed months only; missing months are not invented.
function achievementSummary(d,year){
 const completed=d.months.filter(m=>m.month.startsWith(year+'-')&&m.final);
 const active={...d,months:completed};
 const a=annual(active,year),groups=new Map();
 for(const r of a.rows){if(!r.achieved)continue;if(!groups.has(r.achieved))groups.set(r.achieved,[]);groups.get(r.achieved).push({id:r.id,name:r.name})}
 const tiers=[...groups].sort((x,y)=>y[0]-x[0]).map(([count,members])=>({count,rate:completed.length?count/completed.length:0,members:members.sort((x,y)=>x.name.localeCompare(y.name,'ko'))}));
 return {completed:completed.length,participants:a.rows.length,achievers:a.rows.filter(r=>r.achieved>0).length,achievements:a.rows.reduce((sum,r)=>sum+r.achieved,0),perfect:a.rows.filter(r=>completed.length>0&&r.achieved===completed.length).length,tiers};
}
function parseCSV(t){let lines=t.trim().split(/\r?\n/).filter(x=>x.trim());if(!lines.length)throw Error('자료가 비어 있습니다.');let delim=lines[0].includes('\t')?'\t':',';let rows=lines.map(l=>l.split(delim).map(x=>x.trim().replace(/^"|"$/g,'')));let hdr=rows.shift().map(s=>s.toLowerCase());let id=hdr.findIndex(x=>['id','회원id','회원 ID'.toLowerCase()].includes(x));let nm=hdr.findIndex(x=>['name','이름','회원명','회원'].includes(x));let km=hdr.findIndex(x=>['km','거리','거리(km)','운동거리','누적거리'].includes(x));if(nm<0||km<0)throw Error('첫 줄에 이름,km 또는 id,이름,km 헤더가 필요합니다.');let result=rows.map((r,i)=>{let name=r[nm],s=(r[km]||'').replace(/\s*km$/i,'').replace(/,/g,'').trim(),n=Number(s);if(!name||!s||!finite(n))throw Error((i+2)+'행의 이름/거리를 확인하세요.');return {id:id<0?name:(r[id]||''),name,km:round(n)}});if(new Set(result.map(x=>x.id)).size!==result.length||result.some(x=>!x.id))throw Error('중복 회원 또는 회원 ID 누락');return result}
function replaceMonth(d,m){let out={schemaVersion:1,demo:false,months:d.months.filter(x=>x.month!==m.month).concat(m).sort((a,b)=>a.month.localeCompare(b.month))};return validate(out)}
return {goal,round,monthDays,prevMonth,validate,members,monthTiming,monthly,sortedRows,annual,achievementSummary,parseCSV,replaceMonth};
});
