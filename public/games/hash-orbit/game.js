"use strict";
const $ = s => document.querySelector(s);
const canvas=$("canvas"), ctx=canvas.getContext("2d"), audio=$("audio");
const W=960,H=540, key="pepepow.hash-orbit.v1";
let save={};
try {save=JSON.parse(localStorage.getItem(key))||{}} catch {}
save.unlocked=Math.min(6,Math.max(1,Number(save.unlocked)||1));
save.records=Array.isArray(save.records)?save.records:[];
function persist(){try{localStorage.setItem(key,JSON.stringify(save))}catch{}}
audio.volume=.32;
let started=false;
function sound(){
  $("#music").textContent=save.mute?"♫ Off":"♫ On";
  if(save.mute||document.hidden) audio.pause();
  else if(started) audio.play().catch(()=>{if(!audio.paused||document.hidden||save.mute)return;$("#music").textContent="♫ Play"});
}
$("#music").onclick=()=>{save.mute=started?(!audio.paused):!save.mute;started=true;sound();persist()};
document.addEventListener("visibilitychange",sound);
sound();
const levels=[
  ["First light",[[470,270]],[[485,458,63]],[865,270]],
  ["Moon hop",[[330,158],[645,158]],[[490,330,85]],[860,270]],
  ["High tide",[[270,390],[660,370]],[[455,208,95]],[870,185]],
  ["Twin suns",[[270,125],[485,275],[710,415]],[[265,340,74],[690,185,75]],[865,270]],
  ["Comet pass",[[245,398],[505,335],[735,140]],[[370,185,82],[728,370,63]],[875,250]],
  ["Genesis",[[295,145],[482,370],[720,230]],[[315,360,75],[560,145,65],[745,413,59]],[877,125]]
];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const point=([x,y])=>({x,y});
let index,planets,crystals,gate,pod,target,shots,flight,drag,time=0,last=0,vertical,sx,sy,unit,flash=0;
const stars=Array.from({length:155},(_,i)=>({x:i*157%W,y:i*293%H,r:.6+i%4*.35,phase:i}));
const message=t=>$("p").textContent=t;
function objective(){return crystals.find(c=>!c.done)||gate}
function hud(){
  $("#level").textContent="0"+(index+1)+" / 6";
  $("#count").textContent=crystals.filter(c=>c.done).length+" / "+crystals.length;
  $("#shots").textContent=shots;
  $("nav").replaceChildren(...levels.map(([name],i)=>{
    const b=document.createElement("button");
    b.textContent=(i+1)+(save.records[i]?" ★":"");
    b.title=name;b.disabled=i>=save.unlocked;
    b.setAttribute("aria-current",String(i===index));
    b.onclick=()=>load(i);return b;
  }));
}
function load(i){
  index=i;
  const [name,items,bodies,end]=levels[i];
  crystals=items.map(point);gate=point(end);
  planets=bodies.map(([x,y,r],j)=>({x,y,r,color:["#ffa34c","#48cedb","#be79ff"][(i+j)%3]}));
  pod={x:88,y:270};target=objective();shots=0;flight=drag=null;flash=0;
  $("section").hidden=true;$("#go").disabled=false;
  message([ "Tap the green crystal to fly.", "Tap a crystal or pull back to aim.", "Fly around the planet. Tap empty space to stop there.", "Try collecting all three in fewer flights.", "Watch the comet. Launch when the path is clear.", "Chart your own path to the last gate." ][i]);
  hud();
}
function finish(){
  save.unlocked=Math.max(save.unlocked,Math.min(6,index+2));
  save.best=Math.max(save.best||0,index+1);
  save.records[index]=Math.min(save.records[index]||Infinity,shots);
  persist();hud();
  $("section").hidden=false;
  $("#result").textContent=index===5?"Galaxy complete!":levels[index][0]+" clear!";
  $("#score").textContent="★".repeat(Math.max(1,3-Math.max(0,shots-crystals.length-(index>=2?1:0))))+"  ·  "+shots+" flights  ·  Best "+save.records[index];
  $("#next").textContent=index===5?"Play again":"Next sector →";
  $("#next").focus();message(shots<=crystals.length+(index>=2?1:0)?"Perfect route!":"Try a shortcut. Fly through a crystal!");
}
$("#next").onclick=()=>load((index+1)%6);
$("#reset").onclick=()=>load(index);
function comet(t){return {x:index===4?595:410,y:270+180*Math.sin(t*1.45)}}
// Integrate the same launch for preview and playback, braking at the selected range.
function path(){
  let x=pod.x,y=pod.y;
  const d=Math.max(1,distance(pod,target)),speed=345;
  let vx=(target.x-x)*speed/d,vy=(target.y-y)*speed/d;
  const points=[{x,y}];
  for(let k=0;k<Math.ceil(d/speed*120);k++){
    for(const p of planets){
      const dx=p.x-x,dy=p.y-y;
      const a=(index?3200000:450000)/Math.pow(dx*dx+dy*dy+p.r*p.r,1.5)/120;
      vx+=dx*a;vy+=dy*a;
    }
    x+=vx/120;y+=vy/120;
    const hit=planets.some(p=>distance(p,{x,y})<p.r+4)||x<20||x>940||y<20||y>520;
    points.push({x,y,hit});
    if(hit)break;
  }
  return points;
}
function launch(){
  if(flight||!$("section").hidden||distance(pod,target)<12)return;
  started=true;sound();shots++;hud();
  flight={points:path(),elapsed:0};$("#go").disabled=true;
  message("In flight…");
}
$("#go").onclick=launch;
$("#hint").onclick=()=>{if(!flight){
    target=objective();
    if(path().at(-1).hit){
      const goal=target;
      outer:for(const y of [90,450,270,180,360])for(const x of [goal.x,pod.x,(goal.x+pod.x)/2]){
        target={x,y};
        if(distance(target,pod)>50&&!path().at(-1).hit)break outer;
      }
    }
    message("Follow the dotted line. Tap Launch to fly.");
  }};
function tick(dt){
  time+=dt;
  if(!flight)return;
  const f=flight;
  f.elapsed+=dt*120;
  while(f.points.length>1&&f.elapsed>=1){
    f.elapsed--;f.points.shift();
    const q=f.points[0];
    if(q.hit||(index>=4&&distance(q,comet(time))<28)){
      flight=null;target=objective();$("#go").disabled=false;
      message(q.hit?"Try a shorter hop around the planet.":"Comet! Wait a moment and try again.");return;
    }
    for(const c of crystals)if(!c.done&&distance(q,c)<49){c.done=true;flash=time;hud()}
    if(objective()===gate&&distance(q,gate)<50){flight=null;pod=gate;finish();return}
  }
  if(f.points.length===1){
    pod=f.points[0];flight=null;$("#go").disabled=false;
    const landed=crystals.find(c=>c.done&&distance(pod,c)<55);
    if(landed)pod=landed;
    target=objective();
    message(target===gate?"Gate open! Tap the blue portal.":"Tap the next crystal or aim a shorter hop.");
  }
}

function resize(){
  const {width,height}=canvas.getBoundingClientRect();
  vertical=height>width;
  const ratio=Math.min(2,devicePixelRatio||1);
  canvas.width=width*ratio;canvas.height=height*ratio;
  sx=(vertical?height:width)/W;sy=(vertical?width:height)/H;
  unit=Math.min(sx,sy);
  ctx.setTransform(ratio,0,0,ratio,0,0);
  if(vertical){ctx.translate(0,height);ctx.rotate(-Math.PI/2)}
  ctx.scale(sx,sy);
}
new ResizeObserver(resize).observe(canvas);
function position(e){
  const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
  return vertical?{x:(r.height-y)/sx,y:x/sy}:{x:x/sx,y:y/sy};
}
function aim(p){
  const snap=[...crystals.filter(c=>!c.done),gate].find(c=>distance(c,p)<Math.max(52,25/unit));
  target=snap||{x:Math.min(924,Math.max(36,p.x)),y:Math.min(504,Math.max(36,p.y))};
}
canvas.onpointerdown=e=>{
  if(flight||drag||!$("section").hidden)return;
  canvas.setPointerCapture(e.pointerId);
  drag={...position(e),id:e.pointerId};
};
canvas.onpointermove=e=>{
  if(drag?.id!==e.pointerId||flight)return;
  const p=position(e);
  if(distance(drag,p)*unit>7)aim({x:pod.x+(drag.x-p.x)*3,y:pod.y+(drag.y-p.y)*3});
};
canvas.onpointercancel=()=>drag=null;
canvas.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return;
  const p=position(e);
  if(distance(p,drag)*unit<=7)aim(p);
  else canvas.onpointermove(e);
  drag=null;launch();
};
window.onkeydown=e=>{
  if(e.key.toLowerCase()==="r"){load(index);return}
  if(!$("section").hidden||flight)return;
  if(e.key===" "&&e.target.tagName==="BUTTON"&&e.target.id!=="go")return;
  if(e.key===" "){e.preventDefault();if(!e.repeat)launch();return}
  const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
  if(!dir)return;
  e.preventDefault();
  const [dx,dy]=dir;
  target={x:Math.max(30,Math.min(930,target.x+24*(vertical?-dy:dx))),y:Math.max(30,Math.min(510,target.y+24*(vertical?dx:dy)))};
};
function sprite(p,draw){
  ctx.save();ctx.translate(p.x,p.y);ctx.scale(unit/sx,unit/sy);draw();ctx.restore();
}
function circle(r,color,stroke=false){
  ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);
  if(stroke){ctx.strokeStyle=color;ctx.stroke()}else{ctx.fillStyle=color;ctx.fill()}
}
function render(now){
  tick(Math.min(.05,(now-last)/1000));last=now;
  drawBackground();
  planets.forEach(p=>sprite(p,()=>drawPlanet({...p,x:0,y:0})));
  const line=flight?.points||path(), danger=line.at(-1).hit;
  ctx.save();ctx.lineWidth=4;ctx.strokeStyle=danger?"#ff8a73":"#a8edff";
  ctx.setLineDash([6,11]);ctx.lineDashOffset=-time*32;ctx.beginPath();
  for(const q of line)ctx.lineTo(q.x,q.y);
  ctx.stroke();ctx.restore();
  sprite(line.at(-1),()=>{ctx.lineWidth=3;circle(15,danger?"#ff7755":"#fff",true)});
  sprite(gate,()=>{
    const open=objective()===gate;
    ctx.shadowColor="#37dfff";ctx.shadowBlur=open?22:0;
    circle(35,"#082a57");ctx.lineWidth=6;circle(34,open?"#69faff":"#507f9a",true);
    ctx.rotate(time*2);ctx.strokeStyle="#87edff";ctx.beginPath();ctx.arc(0,0,45,0,4.3);ctx.stroke();
    ctx.rotate(-time*2+(vertical?Math.PI/2:0));ctx.textAlign="center";ctx.fillStyle="#fff";ctx.font="bold 32px system-ui";ctx.fillText(open?"GO":String(crystals.filter(c=>!c.done).length),0,10);
  });
  for(const c of crystals)if(!c.done)sprite(c,()=>{
    ctx.shadowColor="#aaff2f";ctx.shadowBlur=18;ctx.lineWidth=2;
    circle(34+4*Math.sin(time*4),"#baff0099",true);
    ctx.rotate(.785);ctx.fillStyle="#baff00";ctx.fillRect(-17,-17,34,34);
    ctx.fillStyle="#f6ffca";ctx.fillRect(-14,-14,10,28);
    ctx.fillStyle="#608f0a";ctx.fillRect(5,-13,10,28);
  });
  if(index>=4)sprite(comet(time),()=>{
    ctx.shadowColor="#ff4938";ctx.shadowBlur=18;circle(22,"#ff593e");circle(13,"#ffe0a1");
  });
  sprite(flight?line[0]:pod,()=>{
    if(flash&&time-flash<.5)circle(38+(time-flash)*110,"#ceff62",true);
    if(!flight){ctx.lineWidth=3;circle(37,"#88dfff88",true)}
    const dest=flight?(line[1]||target):target;
    ctx.rotate(Math.atan2((dest.y-line[0].y)*sy,(dest.x-line[0].x)*sx));
    ctx.shadowColor="#37eaff";ctx.shadowBlur=14;
    ctx.fillStyle="#42e6ff";ctx.beginPath();ctx.moveTo(-12,-10);ctx.lineTo(flight?-51:-31,0);ctx.lineTo(-12,10);ctx.fill();
    ctx.fillStyle="#ffb633";ctx.fillRect(-17,-21,14,42);
    ctx.fillStyle="white";ctx.beginPath();ctx.ellipse(2,0,26,16,0,0,Math.PI*2);ctx.fill();
    circle(13,"#09223d");circle(9,"#9fee32");ctx.fillStyle="#091329";ctx.fillRect(1,-6,4,12);
  });
  requestAnimationFrame(render);
}
resize();load(0);requestAnimationFrame(render);
  function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, "#071426");
    gradient.addColorStop(0.58, "#080d1b");
    gradient.addColorStop(1, "#050913");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(480, 250, 20, 480, 250, 560);
    glow.addColorStop(0, "rgba(18,51,72,.28)");
    glow.addColorStop(1, "rgba(5,9,19,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    for(const [x,y,col] of [[180,130,"64,52,167"],[790,300,"0,121,158"],[460,475,"72,34,140"]]){
      const halo=ctx.createRadialGradient(x,y,0,x,y,320);
      halo.addColorStop(0,"rgba("+col+",.36)");
      halo.addColorStop(1,"rgba("+col+",0)");
      ctx.fillStyle=halo;ctx.fillRect(0,0,W,H);
    }
    stars.forEach((star) => {
      const alpha = 0.25 + (Math.sin(time * 1.2 + star.phase) + 1) * 0.22;
      ctx.fillStyle = "rgba(197,226,255," + alpha.toFixed(2) + ")";
      ctx.beginPath(); ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2); ctx.fill();
    });
    ctx.strokeStyle = "rgba(93,153,193,.08)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 80) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 80) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  }

  function drawPlanet(planet) {
    ctx.save();
    ctx.shadowColor = planet.color;
    ctx.shadowBlur = 24;
    ctx.strokeStyle = planet.color + "66";
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(planet.x, planet.y, planet.r + 20, planet.r * 0.48 + 20, -0.18, 0, Math.PI * 2); ctx.stroke();
    ctx.shadowBlur = 0;
    const radial = ctx.createRadialGradient(planet.x - planet.r * 0.35, planet.y - planet.r * 0.42, 2, planet.x, planet.y, planet.r * 1.15);
    radial.addColorStop(0, "#f6e3b7");
    radial.addColorStop(0.18, planet.color);
    radial.addColorStop(0.72, "#28364b");
    radial.addColorStop(1, "#080d18");
    ctx.fillStyle = radial;
    ctx.beginPath(); ctx.arc(planet.x, planet.y, planet.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = planet.color + "aa";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(planet.x, planet.y, planet.r + 4, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 0.32;
    ctx.strokeStyle = "#fff";
    for (let j = 0; j < 4; j++) {
      ctx.beginPath();
      ctx.ellipse(planet.x, planet.y + (j - 1.5) * planet.r * 0.26, planet.r * (0.75 + j * 0.04), planet.r * 0.11, -0.16, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

