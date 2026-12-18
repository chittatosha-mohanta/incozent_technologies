const el=id=>document.getElementById(id);

function make(tag,text){const n=document.createElement(tag);n.textContent=text;return n}
function action(text,fn){const n=make('button',text);n.type='button';n.onclick=fn;return n}
function render(form,name,keys,email){
 form.replaceChildren();
 const count=Math.min(25,Math.max(1,Number(data[name+' count'])||1));
 for(let i=0;i<count;i++){
 const box=document.createElement('div');
 form.append(box);
 const prefix=name+'/'+i+'/';
 const inputs={};
 for(const raw of keys){
 const key=raw.replace(/^\?/,''),id=prefix+key;
 const label=make('label',key);
 const options=domains.includes(key)?['No preference','Interested','Less interested']:key==='Availability to start'?['','Immediately','After 1 week','After 2 weeks','Custom']:key==='Timezone'?['','UTC',...Intl.supportedValuesOf('timeZone')]:null;
 const input=document.createElement(options?'select':/Summary|Description/.test(key)?'textarea':'input');
 inputs[key]=input;
 if(options)options.forEach(v=>input.add(new Option(v||'Select an option',v)));
 else if(raw.startsWith('?'))input.type='checkbox';
 else if(key==='Resume'||key==='Avatar')input.type='file';
 else if(key.endsWith('URL'))input.type='url';
 else if(key==='Phone number')input.type='tel';
 else if(/date|birth/i.test(key))input.type='date';
 else if(/time$| (start|end)$/.test(key))input.type='time';
 else if(/year|USD|commitment/.test(key)){input.type='number';input.min=0;if(key.includes('commitment'))input.max=168}
 if(key==='Preferred time commitment')input.placeholder='Hours per week';
 if(key==='Skills'||key==='Languages')input.placeholder='Separate entries with commas';
 if(['Full legal name','Phone number','LinkedIn URL','Availability to start','Preferred time commitment','Timezone'].includes(key)){label.append(' *');input.required=true}
 if(input.type==='checkbox'){input.checked=!!data[id];label.prepend(input)}
 else label.append(input);
 box.append(label);
 if(input.type==='file'){
 const avatar=key==='Avatar';
 input.accept=avatar?'image/png,image/jpeg,image/gif':'application/pdf';
 const note=make('small',avatar?'JPG, PNG or GIF up to 2 MB':'PDF up to 5 MB');
 label.append(note);
 if(data[id])label.append(make('p',data[id].name),action('Remove',()=>{delete data[id];render(form,name,keys,email)}));
 input.onchange=()=>{
 const file=input.files[0];if(!file)return;
 if(file.size>(avatar?2:5)*1000000||!input.accept.split(',').includes(file.type)){input.value='';note.textContent='Invalid file type or size.';return}
 const reader=new FileReader();
 const draft=data;
 reader.onload=()=>{if(data!==draft)return;draft[id]={name:file.name,content:reader.result};note.textContent='Ready to save'};
 reader.readAsDataURL(file);
 };
 continue;
 }
 if(key==='Email'&&input.type!=='checkbox'){input.value=email;input.readOnly=true;continue}
 if(input.type!=='checkbox')input.value=data[id]||'';
 input.oninput=()=>{
 data[id]=input.type==='checkbox'?input.checked:input.value;
 el('message').textContent='Unsaved changes';
 sync();
 };
 }
 function sync(){
 function disable(k,off){if(inputs[k])inputs[k].disabled=off}
 disable('LinkedIn URL',inputs['I don’t have a LinkedIn']?.checked);
 disable('End year',inputs.Present?.checked);
 disable('Custom start date',inputs['Availability to start']?.value!=='Custom');
 if(name==='Physical working location')address.forEach(k=>disable(k,inputs['Same as my location of residence'].checked));
 days.forEach(d=>{disable(d+' start',!inputs[d]?.checked);disable(d+' end',!inputs[d]?.checked)});
 }
 sync();
 if(i>0&&i===count-1)box.append(action('Remove entry',()=>{keys.forEach(k=>delete data[prefix+k.replace(/^\?/,'')]);data[name+' count']=count-1;render(form,name,keys,email)}));
 }
 if(repeat.includes(name)&&count<25)form.append(action('+ Add another entry',()=>{data[name+' count']=count+1;render(form,name,keys,email)}));
 if(name==='Personal info')form.append(make('small','LinkedIn verification is unavailable in this preview.'));
 if(name==='Account')form.append(action(usesFirebase?'Delete saved profile':'Delete account',async()=>{
  if(!confirm(usesFirebase?'Permanently delete your saved profile, applications and documents?':'Permanently delete this account and profile?'))return;
  try {
   if(usesFirebase){
    await profileRequest('DELETE');
    await firebaseAuth.signOut();
   }else await api('delete');
   location.reload();
  }catch(error){report(error)}
 }));
 const save=make('button','Save profile');save.className='btn';form.append(save);
}
let signup=false, data={};
let firebaseAuth=null, firebaseUser=null;
const localCareers=location.origin==='http://localhost:8210';
let profileRevision=null;
const usesFirebase=localCareers||!['localhost','127.0.0.1','[::1]'].includes(location.hostname);
let backendOrigin;
async function careersUrl(path){
 if(localCareers)return path;
 if(!backendOrigin){
  const response=await fetch('/api/careers-origin',{cache:'no-store',redirect:'error'});
  if(!response.ok)throw Error('The Careers backend is offline. Please try again later.');
  const {origin}=await response.json();
  const target=new URL(origin);
  if(target.protocol!=='https:' || target.origin!==origin)throw Error('Careers backend configuration is invalid.');
  backendOrigin=origin;
 }
 return backendOrigin+path;
}
async function profileRequest(method, profile){
 const user=firebaseAuth?.currentUser;
 if(!user)throw Error('Please sign in again.');
 const token=await user.getIdToken();
 const response=await fetch(await careersUrl('/api/candidate-profile'),{
  redirect:'error',credentials:'omit',
  method,cache:'no-store',
  headers:{...(!localCareers && {'ngrok-skip-browser-warning':'1'}),...(method!=='GET'?{'X-Profile-Revision':profileRevision||''}:{}),Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:profile===undefined?undefined:JSON.stringify(profile)
 });
 if(!response.ok){
  const result=await response.json().catch(()=>({}));
  throw Error(result.error || 'Your request could not be completed. Please sign in and retry.');
 }
 return response.status===204?null:response.json();
}
function clearCandidate(){
 firebaseUser=null;data={};profileRevision=null;
 for(const id of ['profile','dashboard','logout'])el(id).hidden=true;
 for(const id of ['dashboard','fields','identity','message'])el(id).replaceChildren();
 document.querySelector('#profile nav').replaceChildren();
 document.querySelector('#profile aside').replaceChildren();
 el('auth').reset();el('auth').hidden=false;
}
async function api(path,body={}){
 const response=await fetch('/candidate/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 if(!response.headers.get('content-type')?.includes('application/json'))throw Error('Candidate service unavailable.');
 const result=await response.json();
 if(!response.ok)throw Error(result.error);
 return result;
}
function report(error){el('message').textContent=error.message}
el('switcher').onclick=()=>{
 signup=!signup;
 el('auth').querySelector('h1').textContent=signup?'Create your profile':'Candidate login';
 el('auth').querySelector('p').textContent=signup?'Use a test email and a unique preview password.':'Log in to manage your profile and explore open roles.';
 el('password').autocomplete=signup?'new-password':'current-password';
 el('enter').textContent=signup?'Create account':'Log in';
 el('switcher').textContent=signup?'Already registered? Log in':'New here? Create an account';
 el('message').textContent='';
};
el('auth').onsubmit=async event=>{
 event.preventDefault();
 try{
  const email=el('email').value;
  const password=el('password').value;
  if(usesFirebase){
   if(signup)await firebaseAuth.createUserWithEmailAndPassword(email,password);
   else await firebaseAuth.signInWithEmailAndPassword(email,password);
  }else{
   openProfile(await api(signup?'register':'login',{email,password}));
  }
 }catch(error){
  if(error?.code==='auth/operation-not-allowed'){
   report(Error('Email/password sign-in is not enabled yet. Use Sign in through Google.'));
  }else if(error?.code==='auth/email-already-in-use'){
   report(Error('That email already has a profile. Switch to Log in.'));
  }else if(error?.code==='auth/invalid-credential' || error?.code==='auth/wrong-password'){
   report(Error('The email or password is incorrect.'));
  }else{
   report(error);
  }
 }
};
el('logout').onclick=async()=>{try{if(usesFirebase)await firebaseAuth.signOut();else await api('logout');location.reload()}catch(error){report(error)}};
function menu(parent,items,select){
 parent.replaceChildren();
 for(const name of Object.keys(items)){
  const b=document.createElement('button');
  b.textContent=name;
  b.onclick=()=>{
   for(const item of parent.children)item.classList.toggle('chosen',b===item);
   el('message').textContent='';
   select(name);
  };
  parent.append(b);
 }
 parent.firstChild.click();
}
function showOpportunities(area){
 let roles=usesFirebase?[]:[
  ['Computer Vision Annotator','Project-based','Vision','Review object boundaries and label street scenes.'],
  ['Speech Data Reviewer','Project-based','Audio','Review recordings for clarity and transcription accuracy.'],
  ['Robotics Video Reviewer','Project-based','Video','Identify actions in first-person robotics footage.'],
  ['Field Image Contributor','One-time','Vision','Capture a set of images under specified lighting conditions.'],
  ['Voice Sample Contributor','One-time','Audio','Record a short set of prompts in your language.']
 ];
 const board=make('section','');
 board.className='opportunities';
 area.replaceChildren(board);
 const title=make('h2','Explore opportunities');
 const tools=make('div',''),grid=make('div','');
 tools.className='opportunity-tools';grid.className='opportunity-grid';
 const search=document.createElement('input');search.type='search';search.placeholder='Search opportunities';
 search.setAttribute('aria-label','Search opportunities');
 const filter=document.createElement('select');filter.setAttribute('aria-label','Specialty');
 for(const value of ['All specialties','Vision','Audio','Video'])filter.add(new Option(value,value));
 let type='Project-based';
 const switches=make('div','');
 for(const value of ['Project-based','One-time']){
  switches.append(action(value,()=>{type=value;draw()}));
 }
 function draw(){
  grid.replaceChildren();
  for(const button of switches.children)button.setAttribute('aria-pressed',String(button.textContent===type));
  for(const [name,kind,domain,description,role] of roles){
   if(kind!==type || (filter.selectedIndex>0 && domain!==filter.value) ||
    !(name+' '+description).toLowerCase().includes(search.value.trim().toLowerCase()))continue;
   const card=make('article','');
   card.append(make('small',domain),make('h3',name),make('p',description));grid.append(card);
   if(role){
    const applyButton=action(role.applied?'Applied':'Apply with my profile',async()=>{
     applyButton.disabled=true;
     try{
      await requestRoles({action:'apply',role:role.id});
      role.applied=true;
      draw();
      status.textContent='Application submitted.';
     }catch(error){applyButton.disabled=false;status.textContent=error.message}
    });
    applyButton.disabled=Boolean(role.applied);card.append(applyButton);
    if(isAdmin){
     const list=make('ul','');
     card.append(action('View applicants',async()=>{
      try{
       const applicants=await requestRoles(null,'?applicants='+encodeURIComponent(role.id));
       list.replaceChildren(...applicants.map(person=>make('li',person.email)));
       if(!applicants.length)list.append(make('li','No applications yet.'));
      }catch(error){status.textContent=error.message}
     }),list);
    }
   }
  }
  if(!grid.children.length && (!usesFirebase || loaded))grid.append(make('p',roles.length?'No matches. Try another search or specialty.':'No opportunities published yet.'));
 }
 search.oninput=filter.onchange=draw;
 tools.append(search,filter);
 const status=make('p',usesFirebase?'Loading opportunities…':'Sample opportunities · Applications are closed');
 status.setAttribute('role','status');
 const adminArea=make('div','');
 board.append(title,adminArea,status,switches,tools,grid);
 let loaded=false,isAdmin=false;
 const owner=firebaseAuth?.currentUser;
 async function requestRoles(body,query=''){
  if(!owner || firebaseAuth.currentUser!==owner)throw Error('Sign in again.');
  const response=await fetch(await careersUrl('/api/opportunities'+query),{
   redirect:'error',credentials:'omit',
   method:body?'POST':'GET',cache:'no-store',
   headers:{...(!localCareers && {'ngrok-skip-browser-warning':'1'}),Authorization:'Bearer '+await owner.getIdToken(),'Content-Type':'application/json'},
   body:body?JSON.stringify(body):undefined
  });
  if(!response.ok){
   const problem=await response.json().catch(()=>({}));
   throw Error(problem.error||'Opportunities could not be loaded. Refresh to retry.');
  }
  return response.json();
 }
 function publishForm(){
  const details=document.createElement('details'),form=document.createElement('form');
  details.append(make('summary','Publish an opportunity'),form);
  for(const [key,label,limit] of [['title','Role title',120],['specialty','Specialty',80],['kind','Role type'],['description','Role description',4000]]){
   const field=document.createElement(key==='kind'?'select':key==='description'?'textarea':'input');
   if(key==='kind')for(const item of ['Project-based','One-time'])field.add(new Option(item,item));
   if(limit)field.maxLength=limit;
   field.name=key;field.required=true;
   const wrapper=make('label',label);wrapper.append(field);form.append(wrapper);
  }
  const submit=make('button','Publish role');submit.className='btn';form.append(submit);
  form.onsubmit=async event=>{
   event.preventDefault();submit.disabled=true;
   const role=Object.fromEntries(new FormData(form));
   try{
    const {id}=await requestRoles({...role,action:'publish'});
    roles.unshift([role.title,role.kind,role.specialty,role.description,{id,applied:false}]);
    type=role.kind;search.value='';setSpecialties();draw();form.reset();details.open=false;
    status.textContent='Role published.';
   }catch(error){status.textContent=error.message}finally{submit.disabled=false}
  };
  adminArea.append(details);
 }
 function setSpecialties(){
  filter.replaceChildren(new Option('All specialties',''));
  for(const value of [...new Set(roles.map(role=>role[2]))].sort())filter.add(new Option(value,value));
 }
 if(usesFirebase)requestRoles().then(result=>{
  roles=result.roles.map(role=>[role.title,role.kind,role.specialty,role.description,role]);
  loaded=true;isAdmin=result.admin;status.textContent='';
  if(isAdmin)publishForm();
  setSpecialties();draw();
 }).catch(error=>{status.textContent=error.message});

 const shell=make('div',''),rail=make('div','');
 shell.className='opportunity-shell';rail.className='opportunity-rail';
 rail.setAttribute('role','navigation');rail.setAttribute('aria-label','Candidate navigation');
 const panel=make('section','');panel.className='opportunity-panel';panel.hidden=true;
 area.replaceChildren(shell);shell.append(rail,board,panel);
 const messages={Home:'Welcome to Incozent Careers.',Referrals:'No referral activity to display.',Learn:'Learning resources will appear here.',Earnings:'No earnings to display.',Notifications:'No notifications.',Profile:'Your candidate profile is available after sign-in.'};
 const items=[['Explore','⌕'],['Home','⌂'],['Referrals','♧'],['Learn','▤'],['Earnings','₹'],['Profile','◎'],['Notifications','♢'],['Account','◉']];
 function selectPage(name){
  const target={Profile:'Resume',Account:'Account'}[name];
  el('profile').hidden=!target;
  board.hidden=name!=='Explore';
  panel.hidden=Boolean(target)||!board.hidden;
  for(const button of rail.children)button.setAttribute('aria-current',button.dataset.name===name?'page':'false');
  if(target){
   const tabs=Array.from(document.querySelectorAll('#profile nav button'));
   const tab=tabs.find(b=>b.textContent===target)||tabs.find(b=>b.textContent==='Profile');
   if(tab)tab.click();
   return;
  }
  board.hidden=name!=='Explore';panel.hidden=!board.hidden;
  panel.replaceChildren(make('h2',name),make('p',messages[name]||'Sign in to manage your account.'));
  if(name==='Home')panel.append(action('Explore opportunities',()=>selectPage('Explore')));
  for(const button of rail.children)button.setAttribute('aria-current',button.dataset.name===name?'page':'false');
 }
 for(const [name,symbol] of items){
  const button=action('',()=>selectPage(name));button.dataset.name=name;
  const icon=make('span',symbol);icon.setAttribute('aria-hidden','true');
  button.append(icon,make('span',name));rail.append(button);
 }
 selectPage('Explore');
 draw();
}
function openDashboard(user){
 el('auth').reset();
 el('auth').hidden=true;
 el('logout').hidden=false;
 el('identity').textContent=user.email;
 if(el('dashboard').hidden){
  el('dashboard').hidden=false;
  showOpportunities(el('dashboard'));
 }
}
function openProfile(user){
 data=user.profile;
 openDashboard(user);
 menu(document.querySelector('nav'),groups,group=>{
  menu(document.querySelector('aside'),groups[group],name=>{
   const area=el('fields');
   area.replaceChildren();
   const title=document.createElement('h2');title.textContent=name;area.append(title);
   const form=document.createElement('form');
   render(form,name,groups[group][name],user.email);
   area.append(form);
   form.onsubmit=async e=>{
    e.preventDefault();const save=form.querySelector(".btn");save.disabled=true;
    const payload=JSON.stringify(data);
    try {
     if(usesFirebase){
      const profile=data;
      const owner=firebaseAuth.currentUser?.uid;
      const result=await profileRequest('PUT',profile);
      if(firebaseAuth.currentUser?.uid!==owner)return;
      profileRevision=result.revision;
      el('message').textContent='Profile saved.';
     } else {
      await api('save',data);
      if(payload===JSON.stringify(data))el('message').textContent='Profile saved in the local preview.';
     }
    } catch(error){report(error)} finally {save.disabled=false}
   };
   if(name==='Personal info'){
    const resumeForm=document.createElement('form');
    render(resumeForm,'Resume',groups.Resume.Resume,user.email);
    resumeForm.onsubmit=form.onsubmit;
    area.append(make('h2','Résumé and summary'),resumeForm);
   }
  });
 });
 if(document.querySelector('#dashboard [aria-current="page"]')?.dataset.name==='Account'){
  Array.from(document.querySelectorAll('#profile nav button')).find(button=>button.textContent==='Account')?.click();
 }
}
function setupGoogle(){
 const button=document.querySelector('#googleLogin button');
 if(!button)return;
 button.disabled=false;
 button.onclick=async()=>{
  try{await firebaseAuth.signInWithPopup(new firebase.auth.GoogleAuthProvider())}
  catch(error){report(error)}
 };
 el('googleNote').textContent='Sign in securely with your Google account.';
}
async function openFirebaseProfile(user){
 firebaseUser=user;
 const uid=user.uid;
 openDashboard(user);
 el('fields').textContent='Loading your profile…';
 let profile={};
 try{
  const result=await profileRequest('GET');
  if(firebaseAuth.currentUser?.uid!==uid)return;
  profile=result.profile;profileRevision=result.revision;
 }catch(error){
  if(firebaseAuth.currentUser?.uid===uid)el('fields').textContent='Your profile could not be loaded. Reload to retry.';
  return;
 }
 if(firebaseAuth.currentUser?.uid!==uid)return;
 openProfile({email:user.email,profile});
}
function startAuthentication(){
 if(usesFirebase){
  if(!window.firebase || !window.incozentFirebaseConfig){
   el('enter').disabled=true;
   report(Error('Sign-in is temporarily unavailable.'));
   return;
  }
  firebase.initializeApp(window.incozentFirebaseConfig);
  firebaseAuth=firebase.auth();
  firebaseAuth.onAuthStateChanged(user=>{
   clearCandidate();
   if(user)openFirebaseProfile(user);
  });
  setupGoogle();
  return;
 }
 api('me').then(user=>{
  if(user.email)openProfile(user);
  else if(user.googleClientId)setupGoogle(user.googleClientId);
 }).catch(report);
}
startAuthentication();
