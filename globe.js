// Coastlines from Natural Earth via world-atlas 110m.
const globe = document.querySelector('#geo-globe');
const ctx = globe.getContext('2d');
const rings = await fetch('assets/coastlines.json').then(response => response.json());
const mask = document.createElement('canvas');
mask.width = 720;
mask.height = 360;
const ink = mask.getContext('2d');
for (const ring of rings) {
  ink.beginPath();
  for (const [lon, lat] of ring) ink.lineTo(360 + lon*2, 180 - lat*2);
  ink.fill();
}
const pixels = ink.getImageData(0,0,720,360).data;
const rad = Math.PI/180;
function vector([lon,lat]) {
  const radius = Math.cos(lat*rad);
  return [radius*Math.sin(lon*rad),Math.sin(lat*rad),radius*Math.cos(lon*rad)];
}
const coast = rings.map(ring => ring.map(vector));
const dots = [];
for (let lat=-88;lat<90;lat+=1.55) {
  for (let lon=-180;lon<180;lon+=1.55/Math.cos(lat*rad)) {
    const offset = Math.floor(180-lat*2)*720 + Math.floor(360+lon*2);
    if (pixels[offset*4+3]>100) dots.push(vector([lon,lat]));
  }
}
const cities = [[85.82,20.3],[0,51.5],[-74,40.7],[-46.6,-23.5],[18.4,-34],[103.8,1.3],[139.7,35.7],[151,-34],[-122,37.7]].map(vector);
let angle=51*rad, drag=null, last=0, frame;
const motion=matchMedia('(prefers-reduced-motion: reduce)');
ctx.translate(400,400);
function draw(now) {
  if (!motion.matches && drag===null) angle+=Math.min(60,now-last)*.000105;
  last=now;
  const c=Math.cos(angle), s=Math.sin(angle);
  function project([x,y,z]) {
    const depth=x*s+z*c;
    return [(x*c-z*s)*340,(depth*.309-y*.951)*340,y*.309+depth*.951];
  }
  ctx.clearRect(-400,-400,800,800);
  ctx.beginPath();
  ctx.arc(0,0,340,0,2*Math.PI);
  ctx.shadowColor='#a38aff';
  ctx.shadowBlur=40;
  ctx.fillStyle='#10132a';
  ctx.fill();
  ctx.shadowBlur=0;
  ctx.strokeStyle='#e3e5ff';
  ctx.lineWidth=2;
  ctx.stroke();
  ctx.fillStyle='#bdc7f5a8';
  for (const point of dots) {
    const [x,y,z]=project(point);
    if(z>0) ctx.fillRect(x-1.5,y-1.5,3,3);
  }
  ctx.beginPath();
  for (const ring of coast) {
    let connected=false;
    for (const point of ring) {
      const [x,y,z]=project(point);
      if(z>0) connected?ctx.lineTo(x,y):ctx.moveTo(x,y);
      connected=z>0;
    }
  }
  ctx.strokeStyle='#a6b6ec77';
  ctx.lineWidth=1;
  ctx.stroke();
  const pins=cities.map(project);
  ctx.strokeStyle='#bf9bff';
  ctx.lineWidth=2.5;
  ctx.setLineDash([5,6]);
  ctx.lineDashOffset=motion.matches?0:-now/45;
  for(const [i,j] of [[0,1],[0,5],[1,2],[2,3],[3,4],[5,6],[6,7],[8,2]]) {
    const [x,y,z]=pins[i], [u,v,w]=pins[j];
    if(z<=0 || w<=0) continue;
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.quadraticCurveTo((x+u)/2,(y+v)/2-Math.hypot(x-u,y-v)*.42,u,v);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for(const [x,y,z] of pins) {
    if(z<=0) continue;
    ctx.beginPath();
    ctx.arc(x,y,7,0,2*Math.PI);
    ctx.fillStyle='#a178ff';
    ctx.fill();
    ctx.strokeStyle='#151331';
    ctx.stroke();
  }
}
function animate(now) {
  if(now-last>32) draw(now);
  frame=requestAnimationFrame(animate);
}
function refresh() {
  cancelAnimationFrame(frame);
  draw(performance.now());
  if(!motion.matches && globe.getBoundingClientRect().bottom>0 && globe.getBoundingClientRect().top<innerHeight) frame=requestAnimationFrame(animate);
}
new IntersectionObserver(refresh).observe(globe);
motion.addEventListener('change',refresh);
globe.onpointerdown=e=>{
  globe.setPointerCapture(e.pointerId);
  drag=e.clientX;
};
globe.onpointermove=e=>{
  if(drag===null) return;
  angle-=(e.clientX-drag)*4/globe.clientWidth;
  drag=e.clientX;
  draw(performance.now());
};
globe.onlostpointercapture=()=>{drag=null};
