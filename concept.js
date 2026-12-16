(() => {
const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pause = document.querySelector('#pause');
let paused = reduced;
let time = 0, mode = 0, yaw = 0, pitch = 0, mouseX = 0, mouseY = 0;
const {sin, cos, PI} = Math;
const points = [];
for (let row = 0; row < 54; row++) {
  for (let col = 0; col < 200; col++) {
    const u = col / 200 * PI * 2;
    const v = row / 54 * PI * 2;
    const twist = v + 3 * u;
    const radius = .64 + .23 * cos(twist) + .095 * sin(2*u);
    const flow = [radius*cos(u), radius*sin(u), .39*sin(3*u+.8)+.23*sin(twist)];
    const lat = (row/53-.5)*PI;
    const sphere = [.77*cos(lat)*cos(u),.77*sin(lat),.77*cos(lat)*sin(u)];
    const x = col/106-.94, z = row/38-.7;
    const wave = [x,.26*sin(5*x+3*z)+.14*cos(6*z),z];
    points.push({shapes:[flow,sphere,wave],position:flow.slice(),color:(row+col)%5});
  }
}
const colors = ['#3021ca','#5534fa','#7c36ee','#164deb','#008fe8'];
function render() {
  const width = canvas.width, height = canvas.height;
  ctx.clearRect(0,0,width,height);
  const angle = .58 + pitch + .15*sin(time*.6);
  const turn = yaw + (mode === 2 ? .12 : time*.21);
  const scale = width*.45;
  for (const point of points) {
    const target = point.shapes[mode];
    for (let axis=0; axis<3; axis++) {
      point.position[axis] += (target[axis]-point.position[axis])*(paused ? 1 : .09);
    }
    const [x,y,z] = point.position;
    const a = x*cos(turn)-z*sin(turn);
    const b = x*sin(turn)+z*cos(turn);
    const depth = y*sin(angle)+b*cos(angle);
    const screenY = y*cos(angle)-b*sin(angle);
    const size = width*(.0028+.0016*depth);
    ctx.globalAlpha = .64+.34*depth;
    ctx.fillStyle = colors[Math.min(4,Math.max(0,Math.floor(2.5+2*a+screenY)))];
    ctx.fillRect(width/2+a*scale,height/2+screenY*scale,size,size);
  }
}
let previous = 0;
function frame(now) {
  if (!paused && canvas.getBoundingClientRect().bottom > 0 && now-previous >= 30) {
    time += Math.min(50,now-previous)/1000;
    previous = now;
    yaw += (mouseX-yaw)*.08;
    pitch += (mouseY-pitch)*.08;
    render();
  }
  requestAnimationFrame(frame);
}
new ResizeObserver(() => {
  canvas.width = Math.min(1800,canvas.clientWidth*2);
  canvas.height = Math.round(canvas.width/1.07);
  render();
}).observe(canvas);
canvas.onpointermove = event => {
  mouseX = event.offsetX/canvas.clientWidth-.5;
  mouseY = event.offsetY/canvas.clientHeight-.5;
};
canvas.onpointerleave = () => { mouseX = mouseY = 0; };
const buttons = document.querySelectorAll('.modes [aria-pressed]');
buttons.forEach((button,index) => button.onclick = () => {
  mode = index;
  buttons.forEach(item => item.setAttribute('aria-pressed',item===button));
  render();
});
function updatePause() {
  pause.textContent = paused ? '▶' : 'Ⅱ';
  pause.setAttribute('aria-label',paused ? 'Play animation' : 'Pause animation');
}
pause.onclick = () => { paused = !paused; updatePause(); };
updatePause();
requestAnimationFrame(frame);

const deck = document.querySelector('.deck');
const cards = [...deck.children];
const photos = ['data_collection_field','hero_biometric_ai','qa_dashboard_tech','hero_data_pipeline'];
let current = 0;
function moveCard(direction) {
  current = (current + direction + cards.length) % cards.length;
  cards.forEach((card,index) => {
    const slot = (index - current + cards.length + 1) % cards.length - 1;
    card.hidden = slot === 2;
    card.style.setProperty('--slot',slot);
    card.classList.toggle('active',slot === 0);
    card.setAttribute('aria-hidden',slot !== 0);
  });
  document.querySelector('.deck-controls output').textContent = (current+1)+' / '+cards.length;
}
cards.forEach((card,index) => {
  const photo = new Image();
  photo.src = 'assets/'+photos[index]+'.jpg';
  photo.alt = '';
  card.prepend(photo);
  card.onclick = () => moveCard(index-current);
});
document.querySelectorAll('.deck-controls button').forEach((button,index) => {
  button.onclick = () => moveCard(index ? 1 : -1);
});
document.querySelector('#why-teams').onkeydown = event => {
  if (event.key === 'ArrowRight') moveCard(1);
  if (event.key === 'ArrowLeft') moveCard(-1);
};
let startX;
deck.ontouchstart = event => { startX = event.touches[0].clientX; };
deck.ontouchend = event => {
  const distance = startX - event.changedTouches[0].clientX;
  if (Math.abs(distance)>45) moveCard(Math.sign(distance));
};
moveCard(0);

document.addEventListener('DOMContentLoaded', () => {
  const root = document.querySelector('#capabilities-grid');
  const datasets = window.solutionsData;
  const examples = [
    ['Consent review','Collection purpose','Participant permission','Access review'],
    ['Annotation workflow','Identify objects','Draw bounding boxes','Review labels'],
    ['Image batches','Indoor','Outdoor','Low light'],
    ['Video review','Select clips','Mark key frames','Check timestamps'],
    ['First-person capture','Participant','Camera operator','Reviewer'],
    ['Robot demonstration','Reach','Grasp','Place'],
    ['Road scenes','Urban','Highway','Rural'],
    ['Activity capture','Participant','Coordinator','Annotator'],
    ['Project team','Collection lead','Annotator','Quality reviewer']
  ];
  const kinds = ['security','workflow','bars','workflow','team','workflow','bars','team','team'];
  root.className = 'dataset-explorer';
  root.innerHTML = '<div role="tablist" aria-label="Datasets" aria-orientation="vertical"></div><div class="sample-stage"><div role="tabpanel" id="dataset-panel"></div><button class="cycle"></button></div>';
  const list = root.firstElementChild;
  const panel = root.querySelector('[role=tabpanel]');
  const cycle = root.querySelector('.cycle');
  let active = 0, stopped = reduced, visible = false, elapsed = 0, last = 0;
  const tabs = datasets.map((item,i) => {
    const button = document.createElement('button');
    button.id = 'dataset-'+i;
    button.setAttribute('role','tab');
    button.setAttribute('aria-controls',panel.id);
    const icon = ['fa-solid fa-fingerprint','fa-solid fa-eye'][i] || item.icon;
    button.innerHTML = '<i aria-hidden="true" class="'+icon+'"></i>'+item.title;
    button.onclick = () => select(i);
    button.onkeydown = event => {
      const keys = {ArrowDown:i+1,ArrowUp:i-1,ArrowRight:i+1,ArrowLeft:i-1,Home:0,End:datasets.length-1};
      if (!(event.key in keys)) return;
      event.preventDefault();
      select(keys[event.key]);
      tabs[active].focus();
    };
    list.append(button);
    return button;
  });
  function select(index) {
    const direction = index >= active ? 1 : -1;
    active = (index+tabs.length)%tabs.length;
    elapsed = 0;
    root.style.setProperty('--progress',0);
    tabs.forEach((tab,i) => {
      tab.setAttribute('aria-selected',i===active);
      tab.tabIndex = i===active ? 0 : -1;
    });
    const data = datasets[active];
    const [title,...rows] = examples[active];
    const kind = kinds[active];
    const bars = [36,52,44,68,60,80,74,92].map(h=>'<b style="height:'+h+'%"></b>').join('');
    panel.setAttribute('aria-labelledby',tabs[active].id);
    panel.innerHTML = `
      <div class="mock ${kind}">
        <strong>${title}</strong>
        ${kind==='bars' ? '<div class="plot">'+bars+'</div><small>Illustrative batch sizes</small>' :
          rows.map(row=>'<div class="mock-row">'+row+'</div>').join('')}
      </div>
      <div class="dataset-info">
        <h3>${data.title}</h3>
        <p>${data.shortDesc}</p>
        <p><b>Applications</b> · ${data.applications}</p>
        <a href="solutions/${data.slug}.html">Learn more →</a>
      </div>`;
    if (!reduced) panel.animate([{opacity:0,transform:'translateY('+direction*22+'px)'},{opacity:1,transform:'none'}],{duration:360,easing:'ease-out'});
  }
  function updateCycle() {
    cycle.textContent = stopped ? '▶ Play' : 'Ⅱ Pause';
  }
  cycle.onclick = () => {
    stopped = !stopped;
    updateCycle();
  };
  select(0);
  updateCycle();
  new IntersectionObserver(entries => { visible = entries[0].intersectionRatio >= .3; },{threshold:.3}).observe(root);
  function tick(now) {
    if (visible && !stopped && !document.hidden && !root.matches(':hover') && !list.matches(':focus-within') && !panel.matches(':focus-within')) {
      elapsed += Math.min(100,now-last);
      if (elapsed>=6000) select(active+1);
      root.style.setProperty('--progress',elapsed/6000);
    }
    last = now;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
});

const programs = [
  ['facial-biometric-data','assets/hero_biometric_ai.jpg'],
  ['computer-vision-data','assets/qa_dashboard_tech.jpg'],
  ['egocentric-data','assets/data_collection_field.jpg'],
  ['robotics-physical-ai','https://images.unsplash.com/photo-1485827404703-89b55fcc595e?w=1000&q=85'],
  ['autonomous-driving','https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?w=1000&q=85']
];
const programList = document.querySelector('.program-list');
const programView = document.querySelector('.program-view');
programs.forEach(([slug,src],index) => {
  const data = window.solutionsData.find(item => item.slug === slug);
  const button = document.createElement('button');
  button.setAttribute('aria-controls','program-view');
  button.innerHTML = '<span>0'+(index+1)+'</span>'+data.title;
  const article = document.createElement('article');
  article.innerHTML = `<img alt="" src="${src}"><div><h3>${data.title}</h3>
    <p>${data.shortDesc}</p><p class="uses">${data.applications}</p>
    <a href="solutions/${slug}.html">View solution →</a></div>`;
  article.querySelector('img').onerror = event => {
    event.target.onerror = null;
    event.target.src = 'assets/hero_data_pipeline.jpg';
  };
  programList.append(button);
  programView.append(article);
  button.onclick = () => showProgram(index);
});
function showProgram(index) {
  Array.from(programList.children).forEach((button,i) => {
    button.setAttribute('aria-pressed',index===i);
    programView.children[i].inert = index!==i;
  });
}
showProgram(0);

document.addEventListener('DOMContentLoaded', () => {
  if (reduced) return;
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.animate([{opacity:0,transform:'translateY(20px)'},{opacity:1,transform:'none'}],
        {duration:500,easing:'ease-out'});
      observer.unobserve(entry.target);
    }
  });
  document.querySelectorAll('#industry-title, #industry-title + p, #industries-grid a').forEach(item => observer.observe(item));
});

const board = document.querySelector('.pinboard');
const notes = Array.from(board.querySelectorAll('article'));
const route = board.querySelector('.route');
route.innerHTML = `
  <defs>
    <mask id="thread-gap" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
      <rect width="100%" height="100%" fill="white"/>
      <circle fill="black" r="0"/>
    </mask>
  </defs>
  <path mask="url(#thread-gap)"/> `;
const thread = route.querySelector('path');
const gap = route.querySelector('circle');
const bends = [[.35,60,34],[.62,41,63],[.56,64,39],[.38,37,61]];
let anchors = [];
function connectNotes() {
  const width = notes.at(-1).offsetLeft + notes.at(-1).offsetWidth;
  route.style.width = width + 'px';
  route.setAttribute('viewBox', '0 0 ' + width + ' ' + board.clientHeight);
  anchors = notes.slice(1).map((next, index) => {
    const previous = notes[index];
    const top = index % 2 === 0;
    const edge = note => note.offsetTop + (top ? 3 : note.offsetHeight - 3);
    return {
      x:previous.offsetLeft + previous.offsetWidth / 2,
      end:next.offsetLeft + next.offsetWidth / 2,
      y:edge(previous), finish:edge(next), sign:top ? -1 : 1
    };
  });
  drawThreads(0);
}
function drawThreads(time) {
  const curves = anchors.map(({x,end,y,finish,sign},index) => {
    const [split,left,right] = bends[index];
    const span = end-x;
    const phase = time*.0014+index*2.3;
    const mid = x+span*split+6*Math.sin(phase);
    const base = sign < 0 ? Math.min(y,finish) : Math.max(y,finish);
    const a = base+sign*(left+5*Math.cos(phase));
    const b = base+sign*(right+4*Math.sin(phase));
    const join = (a+b)/2;
    return `M${x} ${y}
      C${x-span*.07} ${a} ${mid-span*.17} ${a} ${mid} ${join}
      S${end+span*.12} ${b+sign*20} ${end} ${finish}`;
  });
  thread.setAttribute('d',curves.join(' '));
}
const boardSize = new ResizeObserver(connectNotes);
[board, ...notes].forEach(element => boardSize.observe(element));
let floatTimer;
new IntersectionObserver(([entry]) => {
  clearInterval(floatTimer);
  if (entry.isIntersecting && !reduced) {
    floatTimer = setInterval(() => drawThreads(performance.now()), 40);
  }
}).observe(board);
function mend() {
  gap.setAttribute('r','0');
}
board.addEventListener('pointermove', event => {
  if (event.pointerType === 'touch' || event.target.closest('article')) return mend();
  const rect = route.getBoundingClientRect();
  gap.setAttribute('cx',event.clientX-rect.left);
  gap.setAttribute('cy',event.clientY-rect.top);
  gap.setAttribute('r','34');
});
board.addEventListener('pointerleave',mend);
board.addEventListener('scroll',mend);

})();
