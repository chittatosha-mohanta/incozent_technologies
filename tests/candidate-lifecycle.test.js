const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
function response(){
 return {setHeader(){},status(code){this.code=code;return this},json(body){this.body=body;return this},end(){}};
}
test('legacy clients cannot write candidate records to cloud storage',async()=>{
 const route=require('../api/candidate-profile');
 const res=response();
 await route({method:'PUT',headers:{authorization:'Bearer synthetic'}},res);
 assert.equal(res.code,410);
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
