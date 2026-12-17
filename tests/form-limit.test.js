const test = require('node:test');
const assert = require('node:assert/strict');
test('distributed limiter enforces per-IP and global budgets before forwarding',async()=>{
 const store=new Map();
 const db={
  collection:()=>({doc:key=>key}),
  runTransaction:callback=>callback({
    getAll:async(...keys)=>keys.map(key=>({get:field=>store.get(key)?.[field]})),
    set:(key,record)=>store.set(key,record)
  })
 };
 const services=require('../server/firebase');
 const original=services.services, originalFetch=global.fetch;
 let forwarded=0;
 try {
  services.services=()=>({db});
  process.env.FORM_WRITER_SECRET='z'.repeat(32);
  process.env.FORM_WRITER_URL='https://script.google.com/mock';
  global.fetch=async()=>{forwarded++;return {ok:true,json:async()=>({status:'success',reference:'test-id'})}};
  const submit=require('../api/submissions');
  const request={method:'POST',headers:{'content-type':'application/json','x-vercel-forwarded-for':'192.0.2.1'},
    body:{form_type:'Contact Inquiries',full_name:'Example',email:'example@example.test',subject:'Test',message:'Sample',consent_service:true,consent_notice:true}};
  const res={setHeader(){},status(code){this.code=code;return this},json(){},end(){}};
  for(let i=0;i<10;i++)await submit(request,res);
  assert.equal(forwarded,10);
  await submit(request,res);
  assert.equal(res.code,429);
  store.get('global').count=150;
  request.headers['x-vercel-forwarded-for']='192.0.2.2';
  await submit(request,res);
  assert.equal(res.code,429);
  assert.equal(forwarded,10);
 } finally {services.services=original;global.fetch=originalFetch;}
});
