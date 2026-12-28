'use strict';
(function(root){
 const from64=s=>{
  if(typeof s!=='string'||! /^[A-Za-z0-9_-]+$/.test(s))throw Error('Invalid encoding');
  const b=atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4));
  return Uint8Array.from(b,c=>c.charCodeAt(0));
 };
 async function open(encoded,env){
  if(!/^[A-Za-z0-9_-]{43}$/.test(encoded)||env.v!==1||env.alg!=='A256GCM')throw Error('Invalid link');
  const raw=from64(encoded),iv=from64(env.iv),cipher=from64(env.ciphertext);
  if(raw.length!==32||iv.length!==12||cipher.length<16)throw Error('Invalid payload');
  const key=await crypto.subtle.importKey('raw',raw,{name:'AES-GCM'},false,['decrypt']);
  raw.fill(0);
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode('200CREW:v1')},key,cipher);
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 }
 root.CrewCrypto={open};
})(globalThis);
