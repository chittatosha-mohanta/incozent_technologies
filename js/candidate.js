const el=id=>document.getElementById(id);
const address=['Country','State / Province / Region','City','Postal code'];
const domains='Software engineering|Other engineering|Medicine|Law|Data analysis|Finance|Business operations|Life, Physical, and Social Science|Arts & Design|Language and Audio|Humanities|Miscellaneous'.split('|');
const days='Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ');
const groups={
 Resume:{'Personal info':['Full legal name','Email','Phone number','LinkedIn URL','?I don’t have a LinkedIn'],Resume:['Resume','Summary'],Education:['School','Degree','Start year','End year','Major','GPA'],'Work experience':['Company','Role','Start year','End year','?Present','Country','City','Description'],Projects:['Project Name','Description','Project URL'],Publications:['Publication','Publication URL'],Certifications:['Certification'],Awards:['Award'],Links:['LeetCode','GitHub','CodeChef','Codeforces','Portfolio URL','Other links'],Skills:['Skills','Languages',...'Football (American)|Basketball|Soccer|Cricket|Volleyball|Hockey|Golf|Shopping/Fashion'.split('|').map(x=>'?'+x),'Other hobbies']},
 'Location & work authorization':{'Location of residence':address,'Physical working location':['?Same as my location of residence',...address],'Legal attestation':['Date of birth','?I am legally authorized to work in the stated country','?I confirm my physical working location and will report changes']},
 Availability:{Availability:['Availability to start','Custom start date','Preferred time commitment','Timezone'],'Working hours':days.flatMap(d=>['?'+d,d+' start',d+' end']),'Date-specific hours':['Exception date','?Unavailable','Start time','End time']},
 'Work preferences':{'Domain interests':[...domains,'Other interests'],'Minimum expected compensation':['?Full-time','Minimum annual salary (USD)','?Part-time','Minimum hourly rate (USD)']},
 Communications:{'Communication channels':['?Looking for work','?Email','?Text message (SMS)'],'Opportunity types':['?Full-time opportunities','?Part-time opportunities','?Referral opportunities'],Marketing:['?Academy','?Newsletter','?Announcements','?Other'],General:['?Job opportunities','?Work-related updates','?Unsubscribe from all']},
 Account:{Account:['Avatar','Email']},'Open roles':{'Open roles':[]}
};
const repeat=['Education','Work experience','Projects','Publications','Certifications','Awards','Links','Date-specific hours'];
function make(tag,text){const n=document.createElement(tag);n.textContent=text;return n}
function action(text,fn){const n=make('button',text);n.type='button';n.onclick=fn;return n}
function render(form,name,keys,email){
 form.replaceChildren();
 const count=data[name+' count']||1;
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
 reader.onload=()=>{data[id]={name:file.name,content:reader.result};note.textContent='Ready to save'};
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
 if(repeat.includes(name))form.append(action('+ Add another entry',()=>{data[name+' count']=count+1;render(form,name,keys,email)}));
 if(name==='Personal info')form.append(make('small','LinkedIn verification is unavailable in this preview.'));
if(name==='Account')form.append(make('p','Payout preferences, email changes and passkeys are unavailable in this preview.'),action('Delete account',async()=>{if(confirm('Delete this profile and all its files?')){if(usesFirebase&&firebaseUser)await firebaseUser.delete();else await api('delete');location.reload()}}));
 const save=make('button','Save profile');save.className='btn';form.append(save);
}
let signup=false, data={};
let firebaseAuth=null, firebaseDb=null, firebaseUser=null;
const usesFirebase=Boolean(window.incozentFirebaseConfig && window.firebase && !['localhost','127.0.0.1'].includes(location.hostname));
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
 const roles=[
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
  for(const [name,kind,domain,description] of roles){
   if(kind!==type || (filter.selectedIndex>0 && domain!==filter.value) ||
    !(name+' '+description).toLowerCase().includes(search.value.trim().toLowerCase()))continue;
   const card=make('article','');
   card.append(make('small',domain),make('h3',name),make('p',description));grid.append(card);
  }
  if(!grid.children.length)grid.append(make('p','No matches. Try another search or specialty.'));
 }
 search.oninput=filter.onchange=draw;
 tools.append(search,filter);
 board.append(title,make('p','Sample opportunities · Applications are closed'),switches,tools,grid);
 const shell=make('div',''),rail=make('div','');
 shell.className='opportunity-shell';rail.className='opportunity-rail';
 rail.setAttribute('role','navigation');rail.setAttribute('aria-label','Candidate navigation');
 const panel=make('section','');panel.className='opportunity-panel';panel.hidden=true;
 area.replaceChildren(shell);shell.append(rail,board,panel);
 const messages={Home:'Welcome to Incozent Careers.',Referrals:'No referral activity to display.',Learn:'Learning resources will appear here.',Earnings:'No earnings to display.',Notifications:'No notifications.',Profile:'Your candidate profile is available after sign-in.'};
 const items=[['Explore','⌕'],['Home','⌂'],['Referrals','♧'],['Learn','▤'],['Earnings','₹'],['Profile','◎'],['Notifications','♢'],['Account','◉']];
 function selectPage(name){
  const target={Profile:'Resume',Account:'Account'}[name];
  if(target){
   const tabs=Array.from(document.querySelectorAll('#profile nav button'));
   const tab=tabs.find(b=>b.textContent===target)||tabs.find(b=>b.textContent==='Profile');
   if(tab){tab.click();return}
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
function openProfile(user){
 data=user.profile;
 el('auth').reset();el('auth').hidden=true;el('profile').hidden=el('logout').hidden=false;
 el('identity').textContent=user.email;
 menu(document.querySelector('nav'),groups,group=>{
  menu(document.querySelector('aside'),groups[group],name=>{
   const area=el('fields');
   area.replaceChildren();
   const title=document.createElement('h2');title.textContent=name;area.append(title);
   if(name==='Open roles'){showOpportunities(area);return}
   const form=document.createElement('form');
   render(form,name,groups[group][name],user.email);
   area.append(form);
   form.onsubmit=async e=>{
    e.preventDefault();const save=form.querySelector(".btn");save.disabled=true;
    const payload=JSON.stringify(data);
    try {
     if(usesFirebase && firebaseDb && firebaseUser){
      const profile=JSON.parse(JSON.stringify(data,(key,value)=>key==='content'?undefined:value));
      await firebaseDb.collection('candidateProfiles').doc(firebaseUser.uid).set({email:firebaseUser.email,profile,updatedAt:firebase.firestore.FieldValue.serverTimestamp()},{merge:true});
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
 el('auth').reset();
 el('auth').hidden=true;
 el('profile').hidden=false;
 el('logout').hidden=false;
 el('identity').textContent=user.email;
 menu(document.querySelector('nav'),{'Open roles':[],Profile:[]},name=>{
  document.querySelector('aside').replaceChildren();
  if(name==='Open roles')showOpportunities(el('fields'));
  else el('fields').textContent='Loading your profile…';
 });
 let viewingRoles=true;
 const nav=document.querySelector('nav');
 nav.onclick=()=>{viewingRoles=nav.firstChild.classList.contains('chosen')};
 let profile={};
 try{
  const snapshot=await firebaseDb.collection('candidateProfiles').doc(user.uid).get();
  if(snapshot.exists)profile=snapshot.data().profile||{};
 }catch(error){
  el('message').textContent='Your profile could not be loaded. Reload to retry.';
  return;
 }
 if(firebaseAuth.currentUser?.uid!==uid)return;
 nav.onclick=null;
 openProfile({email:user.email,profile});
 if(viewingRoles)Array.from(nav.children).find(button=>button.textContent==='Open roles')?.click();
}
function startAuthentication(){
 if(usesFirebase){
  firebase.initializeApp(window.incozentFirebaseConfig);
  firebaseAuth=firebase.auth();
  firebaseDb=firebase.firestore();
  firebaseAuth.onAuthStateChanged(user=>user?openFirebaseProfile(user):null);
  setupGoogle();
  return;
 }
 api('me').then(user=>{
  if(user.email)openProfile(user);
  else if(user.googleClientId)setupGoogle(user.googleClientId);
 }).catch(report);
}
startAuthentication();
