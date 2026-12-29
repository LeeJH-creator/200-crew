(function(root,factory){const api=factory();if(typeof module!=='undefined')module.exports=api;else root.CrewWeekly=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
const validTime=t=>/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(t||'');
const shift=(d,n)=>{let x=new Date(d+'T00:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const monthAfter=m=>{const x=new Date(m+'-01T00:00:00Z');x.setUTCMonth(x.getUTCMonth()+1);return x.toISOString().slice(0,7)};
function validateSnapshots(a,months){
 if(!Array.isArray(a))throw Error('Invalid snapshot list');
 const seen=new Set(),validIds=new Set(months.flatMap(m=>m.members.map(x=>x.id)));
 for(const s of a){
  if(!validDate(s.asOf)||s.month!==s.asOf.slice(0,7)||seen.has(s.asOf)||!Array.isArray(s.members)||(s.asOfTime!==undefined&&!validTime(s.asOfTime)))throw Error('Invalid snapshot date/time');
  seen.add(s.asOf);const ids=new Set();
  for(const x of s.members){if(typeof x.id!=='string'||!validIds.has(x.id)||ids.has(x.id)||typeof x.km!=='number'||!Number.isFinite(x.km)||x.km<0)throw Error('Invalid snapshot member');ids.add(x.id)}
 }
 return a;
}
function withSnapshots(months,previous=[]){
 // Preserve observed daily provisional totals only; no synthetic end-of-month or missing snapshots.
 const map=new Map(validateSnapshots(previous,months).map(s=>[s.asOf,s]));
 for(const m of months.filter(m=>!m.final)){
  const s={month:m.month,asOf:m.asOf,...(validTime(m.asOfTime)?{asOfTime:m.asOfTime}:{}),members:m.members.map(x=>({id:x.id,km:x.km}))};
  const old=map.get(s.asOf);
  if(!old||!old.asOfTime||s.asOfTime&&s.asOfTime>=old.asOfTime)map.set(s.asOf,s);
 }
 const arr=[...map.values()].sort((a,b)=>a.asOf.localeCompare(b.asOf));
 if(!arr.length)return [];
 return validateSnapshots(arr.filter(s=>s.asOf>=shift(arr.at(-1).asOf,-35)),months);
}
const value=(s,id)=>s?.members.find(x=>x.id===id)?.km;
function gain(d,id,start,end){
 if(!start||!end)return {km:null,reason:'missing'};
 const a=value(start,id),b=value(end,id);
 if(a===undefined||b===undefined)return {km:null,reason:'member'};
 let total=b-a;
 if(start.month!==end.month){
  for(let m=start.month;m<end.month;m=monthAfter(m)){
   const closed=d.months.find(x=>x.month===m&&x.final);
   const amount=value(closed,id);
   if(amount===undefined)return {km:null,reason:'unfinalized'};
   if(m===start.month&&amount<a)return {km:null,reason:'corrected'};
   total+=amount;
  }
 }
 if(total<-.00001)return {km:null,reason:'corrected'};
 return {km:round(Math.max(0,total)),reason:null};
}
function summary(d,id,year){
 const month=d.months.filter(m=>m.month.startsWith(year+'-')).slice().sort((a,b)=>a.month.localeCompare(b.month)).at(-1);
 if(!month)return null;
 const monthKm=value(month,id);
 const list=validateSnapshots(d.snapshots??[],d.months);
 const latest=list.filter(s=>s.month===month.month&&s.asOf<=month.asOf).sort((a,b)=>a.asOf.localeCompare(b.asOf)).at(-1);
 if(monthKm===undefined)return {month,monthKm:null,latest:null,recent:null,previous:null,delta:null};
 if(!latest)return {month,monthKm,latest:null,recent:null,previous:null,delta:null};
 const lookup=day=>list.find(s=>s.asOf===day);
 const priorDay=shift(latest.asOf,-7),earlierDay=shift(latest.asOf,-14);
 const prior=lookup(priorDay),earlier=lookup(earlierDay);
 const recent=gain(d,id,prior,latest),previous=gain(d,id,earlier,prior);
 return {month,monthKm,latest,priorDay,earlierDay,prior,earlier,recent,previous,delta:recent.km!==null&&previous.km!==null?round(recent.km-previous.km):null};
}
return {validDate,validTime,shift,validateSnapshots,withSnapshots,gain,summary};
});
