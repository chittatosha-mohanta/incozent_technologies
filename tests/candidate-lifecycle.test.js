const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
function response(){
 return {setHeader(){},status(code){this.code=code;return this},json(body){this.body=body;return this},end(){}};
}
test('deletion requires fresh authentication and erases the profile before the login',async()=>{
 const serviceModule=require('../server/firebase');
 const calls=[];
 let authTime=0;
 const auth={verifyIdToken:async()=>({uid:'test-user',auth_time:authTime}),deleteUser:async uid=>calls.push(['deleteUser',uid])};
 const db={collection:name=>({doc:uid=>name+'/'+uid}),batch:()=>({
  set:ref=>calls.push(['guard',ref]),delete:ref=>calls.push(['delete',ref]),commit:async()=>calls.push(['commit'])
 })};
 const original=serviceModule.services;
 try {
  serviceModule.services=()=>({auth,db});
  const route=require('../api/candidate-profile');
  const request={method:'DELETE',headers:{authorization:'Bearer synthetic'}};
  let res=response();await route(request,res);
  assert.equal(res.code,403);assert.deepEqual(calls,[]);
  authTime=Date.now()/1000;
  res=response();await route(request,res);
  assert.equal(res.code,204);
  assert.deepEqual(calls,[['guard','_candidateDeletions/test-user'],['delete','candidateProfiles/test-user'],['commit'],['deleteUser','test-user']]);
 } finally {serviceModule.services=original;}
});
test('Firebase signed-out event scrubs visible and in-memory candidate data',()=>{
 const elements=new Map();
 function element(id){
  if(!elements.has(id))elements.set(id,{hidden:false,textContent:'sample',replaceChildren(){this.textContent=''},reset(){this.value=''}});
  return elements.get(id);
 }
 let changed;
 const firebase={initializeApp(){},auth:()=>({onAuthStateChanged(cb){changed=cb}})};
 const ctx=vm.createContext({document:{getElementById:element,querySelector:element},location:{hostname:'example.test'},window:{firebase,incozentFirebaseConfig:{}},firebase});
 vm.runInContext(fs.readFileSync('js/profile-schema.js','utf8'),ctx);
 vm.runInContext(fs.readFileSync('js/candidate.js','utf8'),ctx);
 vm.runInContext("data={name:'sample'}",ctx);
 changed(null);
 for(const id of ['fields','identity','dashboard'])assert.equal(element(id).textContent,'');
 assert.equal(element('profile').hidden,true);
 assert.equal(element('auth').hidden,false);
 assert.equal(vm.runInContext('Object.keys(data).length',ctx),0);
});
