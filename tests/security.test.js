const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {validForm} = require('../server/forms');
const {validProfile} = require('../server/profile');
const base = {full_name:'Example',email:'example@example.test',consent_notice:true,consent_service:true};
const forms = [
 {...base,form_type:'Contact Inquiries',subject:'Inquiry',message:'Example text'},
 {...base,form_type:'Pilot Requests',company:'Example',dataset_type:'Image',project_description:'Pilot'},
 {...base,form_type:'Participant Applications',country:'India',city:'Pune',age_range:'Adult'},
 {full_name:'Example',form_type:'Data Rights Requests',email:base.email,relationship:'Participant',request_type:'Access',details:'Example',consent_verification:true},
 {full_name:'Example',form_type:'Dataset Requests',company:'Example',business_email:base.email,country:'India',project_description:'Example',consent_notice:true,consent_service:true,dataset_types:['Image']}
];
test('all public form shapes are accepted, routes and staff fields are server-owned',()=>{
 for(const form of forms){
  assert.equal(validForm(form),true);
  for (const key of ['sheet_name','status','reference','unknown']) assert.equal(validForm({...form,[key]:'example'}),false);
 }
 assert.equal(validForm({...forms[0],message:'x'.repeat(5001)}),false);
 assert.equal(validForm({...forms[0],consent_service:false}),false);
});
test('candidate schema accepts repeat entries and literal field names with slashes',()=>{
 assert.ok(validProfile({'Education count':2,'Education/1/Degree':'BSc','Location of residence/0/State / Province / Region':'Example','Communication channels/0/Email':true,'Resume/0/Resume':{name:'example.pdf'}}));
 for(const value of [{role:'example'},{'Account/0/Email':'sample'},{'Education count':26},{'Resume/0/Resume':{name:'example',content:'data'}}])assert.equal(validProfile(value),false);
});
test('writer authenticates before locking, writes literal cells and issues receipt',()=>{
 const calls=[];
 const sheet={getLastColumn:()=>0};
 const context={ContentService:{MimeType:{JSON:'json'},createTextOutput:value=>({setMimeType:()=>JSON.parse(value)})},
 PropertiesService:{getScriptProperties:()=>({getProperty:key=>key==='FORM_WRITER_SECRET'?'s'.repeat(32):'test-id'})},
 Utilities:{getUuid:()=>'test-id'},LockService:{getScriptLock:()=>({tryLock:()=>true,hasLock:()=>true,releaseLock:()=>{}})},
 SpreadsheetApp:{openById:()=>({getSheetByName:()=>sheet}),flush:()=>{}},
 Sheets:{Spreadsheets:{Values:{update:(...args)=>calls.push(args),append:(...args)=>calls.push(args)}}}};
 vm.runInNewContext(fs.readFileSync('google_apps_script.js','utf8'),context);
 const submit=secret=>context.doPost({postData:{contents:JSON.stringify({secret,data:forms[0]})}});
 assert.equal(submit('invalid').status,'denied');
 assert.equal(calls.length,0);
 assert.equal(submit('s'.repeat(32)).status,'success');
 assert.equal(calls.length,2);
 assert.ok(calls.every(args=>args[3].valueInputOption==='RAW'));
});
test('candidate route rejects anonymous access before initializing Firebase',async()=>{
 const route=require('../api/candidate-profile');
 const res={setHeader(){},status(n){this.code=n;return this},end(){}};
 await route({headers:{},method:'GET'},res);
 assert.equal(res.code,401);
});
