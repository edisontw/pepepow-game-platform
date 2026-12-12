const $ = s => document.querySelector(s);
const canvas = $("canvas"), ctx = canvas.getContext("2d"), audio = $("audio");
const W = 960, H = 540, SAVE_KEY = "pepepow.hash-orbit.v1", TOTAL = 10;
let save = {};
try { save = JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch {}
save.unlocked = Math.min(TOTAL, Math.max(1, Number(save.unlocked) || 1));
save.records = Array.isArray(save.records) ? save.records : [];
function persist(){ try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch {} }

audio.volume = .32;
let started = false;
function syncMusic(){
  $("#music").textContent = save.mute ? "♫ Off" : "♫ On";
  if(save.mute || document.hidden) audio.pause();
  else if(started) audio.play().catch(() => { if(!save.mute && !document.hidden) $("#music").textContent = "♫ Play"; });
}
$("#music").onclick = () => { save.mute = started ? !audio.paused : !save.mute; started = true; syncMusic(); persist(); };
document.addEventListener("visibilitychange", syncMusic);

const levels = [
  {name:"First Light",shards:[[485,458]],planets:[[470,270,63]],exit:[865,270]},
  {name:"Moon Hop",shards:[[360,410],[700,410]],planets:[[490,270,72]],exit:[870,145],drones:[[[350,145],[570,170],19,.8]]},
  {name:"High Tide",shards:[[330,120],[660,425]],planets:[[370,300,83],[665,180,54]],exit:[875,265],drones:[[[250,235],[680,235],20,1.05]]},
  {name:"Twin Suns",shards:[[285,425],[530,105],[750,390]],planets:[[330,280,76],[665,255,75]],exit:[880,95],drones:[[[450,90],[450,450],20,1.2],[[180,160],[730,160],18,.8]]},
  {name:"Comet Pass",shards:[[240,420],[505,100],[760,405]],planets:[[340,260,84],[700,245,68]],exit:[875,105],drones:[[[210,180],[600,180],21,1.35]],comet:[[520,70],[520,470],15,1.6]},
  {name:"Crossfire",shards:[[255,110],[505,430],[750,115]],planets:[[315,300,79],[645,265,82]],exit:[875,425],drones:[[[200,230],[500,230],22,1.45],[[580,345],[850,345],20,1.2]],comet:[[440,70],[760,420],14,1.55]},
  {name:"Red Shift",shards:[[245,425],[490,105],[735,415],[765,150]],planets:[[270,265,72],[505,305,80],[730,245,68]],exit:[890,270],drones:[[[200,155],[750,155],22,1.65],[[180,380],[730,380],21,1.4]],comet:[[390,65],[720,465],15,1.8]},
  {name:"Storm Belt",shards:[[230,115],[435,430],[650,100],[790,410]],planets:[[290,285,86],[540,225,77],[745,300,73]],exit:[885,100],drones:[[[160,200],[760,200],23,1.8],[[220,380],[820,380],22,1.7],[[450,90],[450,450],20,1.2]],comet:[[220,70],[800,460],16,1.95]},
  {name:"Dark Matter",shards:[[205,425],[410,105],[625,425],[795,120]],planets:[[280,280,78],[500,190,86],[725,320,80]],exit:[890,270],drones:[[[180,140],[760,140],23,2],[[200,400],[800,400],22,1.9],[[520,70],[520,470],22,1.55]],comet:[[180,300],[800,230],17,2.1]},
  {name:"Genesis Gate",shards:[[205,115],[405,430],[625,110],[795,400]],planets:[[270,275,83],[490,185,80],[700,305,84]],exit:[890,120],drones:[[[160,190],[800,190],24,2.2],[[180,370],[810,370],23,2],[[420,80],[420,465],22,1.8],[[700,80],[700,465],22,1.55]],comet:[[160,90],[850,450],18,2.3]}
];

const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const point = ([x,y]) => ({x,y});
let index=0, level, planets=[], crystals=[], gate, drones=[], pod, target, checkpoint;
let shots=0, shields=3, flight=null, drag=null, time=0, last=0, vertical=false, sx=1, sy=1, unit=1, flash=0;
const stars=Array.from({length:155},(_,i)=>({x:i*157%W,y:i*293%H,r:.6+i%4*.35,phase:i}));
const message=text=>{$("p").textContent=text};
function objective(){return crystals.find(c=>!c.done)||gate}
function maxRange(){return Math.max(160,250-index*10)}
function hud(){
  $("#level").textContent=String(index+1).padStart(2,"0")+" / "+TOTAL;
  $("#count").textContent=crystals.filter(c=>c.done).length+" / "+crystals.length;
  $("#shots").textContent=shots;
  $("#shield").textContent="◆".repeat(shields)+"◇".repeat(3-shields);
  $("nav").replaceChildren(...levels.map((l,i)=>{
    const b=document.createElement("button");
    b.textContent=String(i+1)+(save.records[i]?" ★":""); b.title=l.name;
    b.disabled=i>=save.unlocked; b.setAttribute("aria-current",String(i===index));
    b.onclick=()=>load(i); return b;
  }));
}
function load(i){
  index=i; level=levels[i]; crystals=level.shards.map(x=>({...point(x),done:false}));
  planets=level.planets.map(([x,y,r],j)=>({x,y,r,color:["#ffa34c","#48cedb","#be79ff"][(i+j)%3]}));
  drones=(level.drones||[]).map(([a,b,r,speed],j)=>({a:point(a),b:point(b),r,speed,phase:j*1.7}));
  gate=point(level.exit); pod={x:82,y:270}; checkpoint={...pod}; target=objective();
  shots=0;shields=3;flight=null;drag=null;flash=0;
  $("section").hidden=true;$("#go").disabled=false;hud();
  message([
    "Tap the green crystal. Each launch has limited range.",
    "A red patrol drone blocks the middle. Tap a safe landing point.",
    "Drones disturb the path. Use short hops between crystals.",
    "Two patrols cross the sector. Watch their red warning rings.",
    "A comet joins the patrols. Its path changes while you aim.",
    "Crossfire ahead. Three shields restore when you collect a crystal.",
    "Four crystals, faster patrols. Break the long route into hops.",
    "Storm Belt. Three drones and a comet cross your flight path.",
    "The gravity wells pull harder. Check the full dotted flight line.",
    "Final sector. Four drones, a comet and the longest route."
  ][i]);
}
function finish(){
  save.unlocked=Math.max(save.unlocked,Math.min(TOTAL,index+2));
  save.records[index]=Math.min(save.records[index]||Infinity,shots);
  persist();hud();$("section").hidden=false;
  $("#result").textContent=index===TOTAL-1?"Galaxy secured!":level.name+" cleared!";
  const stars=Math.max(1,3-Math.max(0,shots-crystals.length-(index>=3?1:0)));
  $("#score").textContent="★".repeat(stars)+"  ·  "+shots+" flights  ·  Best "+save.records[index];
  $("#next").textContent=index===TOTAL-1?"Replay campaign":"Next sector →";
  $("#next").focus();message("All crystals collected. Exit gate open!");
}
$("#next").onclick=()=>load((index+1)%TOTAL);
$("#reset").onclick=()=>load(index);

function droneAt(d,t){
  const wave=(Math.sin(t*d.speed+d.phase)+1)/2;
  return {x:d.a.x+(d.b.x-d.a.x)*wave,y:d.a.y+(d.b.y-d.a.y)*wave};
}
function cometAt(t){
  if(!level.comet)return null;
  const [a,b,r,speed]=level.comet, wave=(Math.sin(t*speed)+1)/2;
  return {x:a[0]+(b[0]-a[0])*wave,y:a[1]+(b[1]-a[1])*wave,r};
}
function path(){
  let x=pod.x,y=pod.y;
  const full=distance(pod,target),range=Math.min(full,maxRange()),speed=330;
  const ux=(target.x-x)/Math.max(1,full),uy=(target.y-y)/Math.max(1,full);
  let vx=ux*speed,vy=uy*speed;
  const points=[{x,y}],steps=Math.max(1,Math.ceil(range/speed*120));
  let disturbed=false;
  for(let k=1;k<=steps;k++){
    const future=time+k/120;
    for(const p of planets){
      const dx=p.x-x,dy=p.y-y,d2=dx*dx+dy*dy+p.r*p.r;
      const a=(index?3200000:450000)/Math.pow(d2,1.5)/120;
      vx+=dx*a;vy+=dy*a;
    }
    for(let n=0;n<drones.length;n++){
      const d=drones[n],q=droneAt(d,future),dx=x-q.x,dy=y-q.y,dist=Math.hypot(dx,dy)||1;
      if(dist<95){
        disturbed=true;
        const pull=(95-dist)/95;
        const side=n%2?1:-1;
        vx+=(-dy/dist)*side*145*pull/120;
        vy+=( dx/dist)*side*145*pull/120;
      }
    }
    x+=vx/120;y+=vy/120;
    let hitType=null;
    if(planets.some(p=>distance(p,{x,y})<p.r+9))hitType="gravity";
    if(!hitType&&drones.some(d=>distance(droneAt(d,future),{x,y})<d.r+16))hitType="drone";
    const comet=cometAt(future);
    if(!hitType&&comet&&distance(comet,{x,y})<comet.r+16)hitType="comet";
    if(!hitType&&(x<18||x>942||y<18||y>522))hitType="edge";
    points.push({x,y,hit:Boolean(hitType),hitType,disturbed});
    if(hitType)break;
  }
  return points;
}
function launch(){
  if(flight||!$("section").hidden||distance(pod,target)<12)return;
  started=true;syncMusic();shots++;hud();
  flight={points:path(),elapsed:0,lastSafe:{...pod}};$("#go").disabled=true;
  message("Flight underway. Red rings mark patrol interference.");
}
$("#go").onclick=launch;
$("#hint").onclick=()=>{if(!flight){target=objective();message("Follow the dotted route. Red rings move with enemy patrols. Short hops are safer.")}};
function impact(type,where){
  flight=null;$("#go").disabled=false;pod={...where};target=objective();
  shields=Math.max(0,shields-1);
  if(shields===0){pod={...checkpoint};shields=2;message("Patrol jammed the pod. It returned to the last crystal. Two shields restored.");}
  else message(type==="drone"?"Enemy drone disrupted the flight. One shield lost. Wait for an opening or change your route.":type==="comet"?"Comet hit. One shield lost. The patrol is moving.":"Gravity well caught the pod. One shield lost. Try a wider arc.");
  hud();
}
function tick(dt){
  time+=dt;if(!flight)return;
  const f=flight;f.elapsed+=dt*120;
  while(f.points.length>1&&f.elapsed>=1){
    f.elapsed--;f.points.shift();const q=f.points[0];
    if(q.hit){impact(q.hitType,f.lastSafe);return;}
    f.lastSafe={x:q.x,y:q.y};
    for(const c of crystals)if(!c.done&&distance(q,c)<46){
      c.done=true;flash=time;checkpoint={x:c.x,y:c.y};shields=Math.min(3,shields+1);hud();
      message("Crystal secured. A shield restored. "+crystals.filter(c=>!c.done).length+" remaining.");
    }
    if(objective()===gate&&distance(q,gate)<46){flight=null;pod={...gate};finish();return;}
  }
  if(f.points.length===1){
    pod={...f.points[0]};flight=null;$("#go").disabled=false;target=objective();
    message(objective()===gate?"Gate open. Make the final hop.":"Tap a safe point or the next crystal to plot another hop.");
  }
}

function resize(){
  const {width,height}=canvas.getBoundingClientRect(),ratio=Math.min(2,devicePixelRatio||1);
  vertical=height>width;canvas.width=width*ratio;canvas.height=height*ratio;
  sx=(vertical?height:width)/W;sy=(vertical?width:height)/H;unit=Math.min(sx,sy);
  ctx.setTransform(ratio,0,0,ratio,0,0);if(vertical){ctx.translate(0,height);ctx.rotate(-Math.PI/2)}ctx.scale(sx,sy);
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
canvas.onpointerdown=e=>{if(flight||drag||!$("section").hidden)return;canvas.setPointerCapture(e.pointerId);drag={...position(e),id:e.pointerId};};
canvas.onpointermove=e=>{
  if(drag?.id!==e.pointerId||flight)return;
  const p=position(e);if(distance(drag,p)*unit>7)aim({x:pod.x+(drag.x-p.x)*3,y:pod.y+(drag.y-p.y)*3});
};
canvas.onpointercancel=()=>drag=null;
canvas.onpointerup=e=>{
  if(drag?.id!==e.pointerId)return;const p=position(e);
  if(distance(p,drag)*unit<=7)aim(p);else canvas.onpointermove(e);
  drag=null;launch();
};
window.onkeydown=e=>{
  if(e.key.toLowerCase()==="r"){load(index);return}
  if(!$("section").hidden||flight)return;
  if(e.key===" "&&e.target.tagName==="BUTTON"&&e.target.id!=="go")return;
  if(e.key===" "){e.preventDefault();if(!e.repeat)launch();return}
  const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!dir)return;
  e.preventDefault();const [dx,dy]=dir;
  target={x:Math.max(30,Math.min(930,target.x+24*(vertical?-dy:dx))),y:Math.max(30,Math.min(510,target.y+24*(vertical?dx:dy)))};
};
function sprite(p,draw){ctx.save();ctx.translate(p.x,p.y);ctx.scale(unit/sx,unit/sy);draw();ctx.restore();}
function circle(r,color,stroke=false){ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);if(stroke){ctx.strokeStyle=color;ctx.stroke()}else{ctx.fillStyle=color;ctx.fill()}}
function drawDrones(){
  for(const d of drones){
    const p=droneAt(d,time);
    ctx.save();ctx.globalAlpha=.34;ctx.strokeStyle="#ff526b";ctx.lineWidth=2;ctx.setLineDash([8,8]);
    ctx.beginPath();ctx.moveTo(d.a.x,d.a.y);ctx.lineTo(d.b.x,d.b.y);ctx.stroke();ctx.setLineDash([]);ctx.restore();
    sprite(p,()=>{
      ctx.shadowColor="#ff526b";ctx.shadowBlur=18;ctx.lineWidth=2;
      circle(d.r+23,"rgba(255,70,100,.09)",true);circle(d.r,"#7b203d");
      ctx.fillStyle="#ff657e";ctx.fillRect(-12,-6,24,12);
      ctx.fillStyle="#fff0c5";ctx.fillRect(-7,-3,5,4);ctx.fillRect(3,-3,5,4);
      ctx.fillStyle="#ffb24b";ctx.fillRect(-4,8,8,5);
    });
  }
}
function drawBackground(){
  const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,"#071426");g.addColorStop(.58,"#080d1b");g.addColorStop(1,"#050913");ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  for(const [x,y,col] of [[180,130,"64,52,167"],[790,300,"0,121,158"],[460,475,"72,34,140"]]){
    const halo=ctx.createRadialGradient(x,y,0,x,y,320);halo.addColorStop(0,"rgba("+col+",.36)");halo.addColorStop(1,"rgba("+col+",0)");ctx.fillStyle=halo;ctx.fillRect(0,0,W,H);
  }
  stars.forEach(s=>{const a=.25+(Math.sin(time*1.2+s.phase)+1)*.22;ctx.fillStyle="rgba(197,226,255,"+a.toFixed(2)+")";ctx.beginPath();ctx.arc(s.x,s.y,s.r,0,Math.PI*2);ctx.fill()});
  ctx.strokeStyle="rgba(93,153,193,.08)";ctx.lineWidth=1;
  for(let x=0;x<=W;x+=80){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke()}
  for(let y=0;y<=H;y+=80){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke()}
}
function drawPlanet(p){
  ctx.save();ctx.shadowColor=p.color;ctx.shadowBlur=24;ctx.strokeStyle=p.color+"66";ctx.lineWidth=1.2;
  ctx.beginPath();ctx.ellipse(p.x,p.y,p.r+20,p.r*.48+20,-.18,0,Math.PI*2);ctx.stroke();ctx.shadowBlur=0;
  const r=ctx.createRadialGradient(p.x-p.r*.35,p.y-p.r*.42,2,p.x,p.y,p.r*1.15);
  r.addColorStop(0,"#f6e3b7");r.addColorStop(.18,p.color);r.addColorStop(.72,"#28364b");r.addColorStop(1,"#080d18");
  ctx.fillStyle=r;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill();ctx.strokeStyle=p.color+"aa";
  ctx.beginPath();ctx.arc(p.x,p.y,p.r+4,0,Math.PI*2);ctx.stroke();ctx.restore();
}
function drawComet(){
  const c=cometAt(time);if(!c)return;
  sprite(c,()=>{ctx.shadowColor="#ff4938";ctx.shadowBlur=18;circle(c.r+11,"rgba(255,75,68,.12)",true);circle(c.r,"#ff593e");circle(c.r*.6,"#ffe0a1")});
}
function render(now){
  tick(Math.min(.05,(now-last)/1000));last=now;drawBackground();
  planets.forEach(p=>sprite(p,()=>drawPlanet({...p,x:0,y:0})));drawDrones();drawComet();
  const line=flight?.points||path(),danger=line.at(-1).hit;
  ctx.save();ctx.lineWidth=4;ctx.strokeStyle=danger?"#ff8a73":line.some(p=>p.disturbed)?"#ffcf5d":"#a8edff";ctx.setLineDash([6,11]);ctx.lineDashOffset=-time*32;
  ctx.beginPath();for(const q of line)ctx.lineTo(q.x,q.y);ctx.stroke();ctx.restore();
  sprite(line.at(-1),()=>{ctx.lineWidth=3;circle(15,danger?"#ff7755":"#fff",true)});
  sprite(gate,()=>{
    const open=objective()===gate;ctx.shadowColor="#37dfff";ctx.shadowBlur=open?22:0;circle(35,"#082a57");ctx.lineWidth=6;circle(34,open?"#69faff":"#507f9a",true);
    ctx.rotate(time*2);ctx.strokeStyle="#87edff";ctx.beginPath();ctx.arc(0,0,45,0,4.3);ctx.stroke();
    ctx.rotate(-time*2+(vertical?Math.PI/2:0));ctx.textAlign="center";ctx.fillStyle="#fff";ctx.font="bold 24px system-ui";ctx.fillText(open?"GO":String(crystals.filter(c=>!c.done).length),0,8);
  });
  for(const c of crystals)if(!c.done)sprite(c,()=>{
    ctx.shadowColor="#aaff2f";ctx.shadowBlur=18;ctx.lineWidth=2;circle(34+4*Math.sin(time*4),"#baff0099",true);ctx.rotate(.785);
    ctx.fillStyle="#baff00";ctx.fillRect(-17,-17,34,34);ctx.fillStyle="#f6ffca";ctx.fillRect(-14,-14,10,28);ctx.fillStyle="#608f0a";ctx.fillRect(5,-13,10,28);
  });
  sprite(flight?line[0]:pod,()=>{
    if(flash&&time-flash<.5)circle(38+(time-flash)*110,"#ceff62",true);if(!flight){ctx.lineWidth=3;circle(37,"#88dfff88",true)}
    const dest=flight?(line[1]||target):target;ctx.rotate(Math.atan2((dest.y-line[0].y)*sy,(dest.x-line[0].x)*sx));
    ctx.shadowColor="#37eaff";ctx.shadowBlur=14;ctx.fillStyle="#42e6ff";ctx.beginPath();ctx.moveTo(-12,-10);ctx.lineTo(flight?-51:-31,0);ctx.lineTo(-12,10);ctx.fill();
    ctx.fillStyle="#ffb633";ctx.fillRect(-17,-21,14,42);ctx.fillStyle="white";ctx.beginPath();ctx.ellipse(2,0,26,16,0,0,Math.PI*2);ctx.fill();
    circle(13,"#09223d");circle(9,"#9fee32");ctx.fillStyle="#091329";ctx.fillRect(1,-6,4,12);
  });
  requestAnimationFrame(render);
}
resize();load(0);syncMusic();requestAnimationFrame(render);
