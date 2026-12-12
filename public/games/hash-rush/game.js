(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const canvas = $('#game');
  const ctx = canvas.getContext('2d', { alpha: false });
  const backgroundMusic = $('#backgroundMusic');
  backgroundMusic.volume = 0.28;
  if (!ctx.roundRect) ctx.roundRect = function(x,y,w,h,r){ const q=Math.min(r,w/2,h/2); this.moveTo(x+q,y); this.arcTo(x+w,y,x+w,y+h,q); this.arcTo(x+w,y+h,x,y+h,q); this.arcTo(x,y+h,x,y,q); this.arcTo(x,y,x+w,y,q); this.closePath(); };
  const crew=new Image(), path=new Image();
  crew.src='./assets/crew.webp'; path.src='./assets/path.webp';
  const loaded=img=>img.complete && img.naturalWidth>0;
  function clearMotion(){keys.clear();resetStick();}
  addEventListener('blur',clearMotion);
  const TAU = Math.PI * 2;
  const RUN_TIME = 600;
  const routeMarks = [0.12, 0.3, 0.5, 0.7, 0.82];
  const keys = new Set();
  let dpr = 1, width = 1280, height = 720, last = performance.now();
  let choiceTicker = 0, toastTicker = 0;
  let audioCtx = null, muted = false;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const hash = (n) => {
    const x = Math.sin(n * 91.713 + state.seed * 0.117) * 43758.5453;
    return x - Math.floor(x);
  };
  const rng = () => {
    state.rngState |= 0;
    state.rngState = state.rngState + 0x6D2B79F5 | 0;
    let t = state.rngState;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };

  const upgradePool = [
    {id:'nova',icon:'❄',name:'Frost Nova',text:'Manual cast: +20 damage, +20 range and 1s less cooldown.',rarity:'rare',build:'Frost Runner'},
    { id:'chain', icon:'⚡', name:'Chain Lightning', text:'Arc Pick jumps to extra enemies.', rarity:'rare', build:'Storm Miner' },
    { id:'explosive', icon:'✹', name:'Blast Pick', text:'Hits trigger a compact area burst.', rarity:'rare', build:'Blast Miner' },
    { id:'iceTrail', icon:'❄', name:'Frost Trail', text:'Movement leaves slowing damage zones.', rarity:'rare', build:'Frost Runner' },
    { id:'orbit', icon:'◉', name:'Orbit Drill', text:'A drill circles the miner and cuts nearby threats.', rarity:'common', build:'Drill Fighter' },
    { id:'pierce', icon:'➤', name:'Piercing Core', text:'Energy picks pass through one enemy.', rarity:'common', build:'Blast Miner' },
    { id:'critical', icon:'◆', name:'Critical Shards', text:'Raise crit chance; crits scatter shards.', rarity:'rare', build:'Blast Miner' },
    { id:'drone', icon:'⬡', name:'Mining Drones', text:'Deploy drones that shoot and collect ore.', rarity:'epic', build:'Drone Commander' },
    { id:'repairDrone', icon:'✚', name:'Repair Drone', text:'Periodically restores convoy shields.', rarity:'rare', build:'Fortress Escort' },
    { id:'wet', icon:'◌', name:'Conductive Surge', text:'Kills leave conductive fields; lightning chains farther.', rarity:'rare', build:'Storm Miner' },
    { id:'freeze', icon:'✦', name:'Deep Freeze', text:'Slowed enemies can be frozen briefly.', rarity:'epic', build:'Frost Runner' },
    { id:'shield', icon:'⬢', name:'Shield Generator', text:'Increase convoy shields and recharge rate.', rarity:'common', build:'Mobile Fortress' },
    { id:'turret', icon:'⌁', name:'Auto Turret', text:'The convoy gains an automated defense turret.', rarity:'epic', build:'Mobile Fortress' }
  ];

  const state = {
    phase: 'start', seed: Math.floor(Math.random() * 900000) + 100000, rngState: 1,
    t:0, progress:0, threat:0, threatBonus:0, spawnClock:0, shotClock:0, level:1,
    xp:0, xpNeed:11, ore:0, score:0, nextRoute:0, enemies:[], projectiles:[], particles:[], drops:[], zones:[], oreNodes:[],
    upgrades:{}, evolutions:{}, buildVotes:{}, player:null, rig:null, boss:null, bossDefeated:false, shake:0, flash:0, routeName:'Safe Transit',
    combo:0, comboTime:0, bestCombo:0, veinClock:16, objectiveClock:0, biome:'Frontier', sector:1, lastSector:1, routeMods:{enemyRate:1,loot:1},
    mobile:{x:0,y:0,active:false}, abilityCooldown:0, pausedByUser:false
  };

  function resetGame() {
    clearMotion();
    state.t = 0; state.progress = 0; state.threat = 0; state.threatBonus = 0;
    state.spawnClock = 0; state.shotClock = 0; state.level = 1; state.xp = 0; state.xpNeed = 11;
    state.ore = 0; state.score = 0; state.nextRoute = 0; state.enemies = []; state.projectiles = [];
    state.particles = []; state.drops = []; state.zones = []; state.oreNodes = []; state.upgrades = {}; state.evolutions = {}; state.buildVotes = {};
    state.boss = null; state.bossDefeated = false; state.shake = 0; state.flash = 0; state.novaCD=0; state.abilityCooldown = 0; state.routeName = 'Safe Transit';
    state.combo = 0; state.comboTime = 0; state.bestCombo = 0; state.veinClock = 14; state.objectiveClock = 0; state.biome = 'Frontier'; state.sector = 1; state.lastSector = 1; state.routeMods = {enemyRate:1,loot:1};
    state.seed = Math.floor(Math.random() * 900000) + 100000; state.rngState = state.seed;
    state.player = { x:0, y:105, r:15, hp:100, maxHp:100, down:0, angle:-Math.PI/2, invuln:0 };
    state.rig = { x:0, y:0, r:43, hp:720, maxHp:720, shield:220, maxShield:220, shieldDelay:0, turretClock:0 };
    $('#seedText').textContent = `FRONTIER-${state.seed}`;
    $('#missionCallout').style.opacity = '1';
    $('#bossBar').hidden = true;
    hideAllScreens();
    state.phase = 'playing';
    playBackgroundMusic();
    beep(220, .06, 'square', .035);
    setTimeout(() => { if (state.phase === 'playing') $('#missionCallout').style.opacity = '0'; }, 6500);
    updateHUD();
  }

  function hideAllScreens(){ document.querySelectorAll('.screen').forEach(el => el.classList.remove('visible')); }
  function showScreen(id){ hideAllScreens(); $(id).classList.add('visible'); }
  function toast(text){ const el=$('#toast'); el.textContent=text; el.classList.add('show'); clearTimeout(toastTicker); toastTicker=setTimeout(()=>el.classList.remove('show'),2200); }

  function resize(){
    const rect=canvas.getBoundingClientRect(); dpr=Math.min(devicePixelRatio||1,1.75); width=rect.width; height=rect.height;
    canvas.width=Math.floor(width*dpr); canvas.height=Math.floor(height*dpr); ctx.setTransform(dpr,0,0,dpr,0,0);
  }

  function beep(freq=320,dur=.08,type='sine',gain=.025){
    if(muted) return;
    try{
      audioCtx ||= new (window.AudioContext||window.webkitAudioContext)();
      const o=audioCtx.createOscillator(), g=audioCtx.createGain();
      o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(gain,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.0001,audioCtx.currentTime+dur);
      o.connect(g).connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+dur);
    }catch{}
  }

  function playBackgroundMusic(){
    if(muted) return;
    const playback=backgroundMusic.play();
    if(playback&&typeof playback.catch==='function') playback.catch(()=>{});
  }

  function worldToScreen(x,y){
    const scale=Math.min(width/900,height/650)*1.05;
    return {x:width/2+(x-state.rig.x)*scale,y:height*.56+(y-state.rig.y)*scale,scale};
  }

  function spawnEnemy(forceType=null, bossSpawn=false){
    if(state.enemies.length > (width<700?75:125)) return;
    const p=state.progress, r=rng(), type=forceType || (p>.55&&r>.87?'siege':p>.25&&r>.65?'mite':r>.34?'raider':'crawler');
    const angle=rng()*TAU, radius=bossSpawn?250:360+rng()*160;
    const center=rng()<.52?state.rig:state.player;
    const defs={
      crawler:{r:13,hp:26,speed:41,damage:9,color:'#a6d54c',target:'player',ore:1},
      mite:{r:9,hp:18,speed:68,damage:8,color:'#79b686',target:'rig',ore:1},
      raider:{r:15,hp:46,speed:34,damage:13,color:'#db9e45',target:'mixed',ore:2},
      siege:{r:18,hp:88,speed:23,damage:24,color:'#d95c3f',target:'rig',ore:4,range:185}
    };
    const d=defs[type], elite=rng()<state.threat*.0035, scale=elite?1.38:1, hp=d.hp*(1+p*.95)*scale;
    state.enemies.push({type,x:center.x+Math.cos(angle)*radius,y:center.y+Math.sin(angle)*radius,r:d.r*scale,hp,maxHp:hp,speed:d.speed*(1+p*.15)*(elite?1.08:1),damage:d.damage*(elite?1.35:1),color:d.color,target:d.target,ore:d.ore,range:d.range||0,attack:0,shoot:1.8+rng(),slow:0,frozen:0,elite,heading:angle+Math.PI});
  }

  function spawnBoss(){
    if(state.boss) return;
    const boss={type:'boss',x:state.rig.x,y:state.rig.y-400,r:48,hp:1450,maxHp:1450,speed:27,damage:34,color:'#ff6b3d',target:'rig',ore:80,attack:0,phase:0,burrow:0,elite:true};
    state.enemies.push(boss); state.boss=boss; $('#bossBar').hidden=false; toast('⚠ BURROW KING: subterranean threat');
    state.shake=15; beep(80,.45,'sawtooth',.08);
  }

  function fireAt(source,target,kind='player'){
    const a=Math.atan2(target.y-source.y,target.x-source.x), speed=kind==='enemy'?180:390;
    const damage=kind==='enemy'?source.damage:(22+state.level*1.7)*(1+(state.upgrades.explosive||0)*.12);
    state.projectiles.push({x:source.x,y:source.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,r:kind==='enemy'?6:5,life:kind==='enemy'?3:1.65,damage,kind,pierce:kind==='player'?(state.upgrades.pierce||0):0,hit:new Set(),chain:(state.upgrades.chain||0)+(state.evolutions.storm?2:0),explosive:(state.upgrades.explosive||0)+(state.evolutions.seismic?1:0),critical:kind==='player'&&rng()<.08+(state.upgrades.critical||0)*.08});
    if(kind==='player') { state.player.angle=a; beep(420+rng()*80,.025,'square',.008); }
  }

  function nearestEnemy(from,range=430,filter=()=>true){
    let best=null,bd=range*range;
    for(const e of state.enemies){const d=dist2(from,e);if(e.hp>0&&d<bd&&filter(e)){best=e;bd=d;}}
    return best;
  }

  function hurtRig(amount){
    if(state.rig.shield>0){const used=Math.min(state.rig.shield,amount);state.rig.shield-=used;amount-=used;}
    if(amount>0)state.rig.hp-=amount;
    state.rig.shieldDelay=4;state.shake=Math.max(state.shake,4);burst(state.rig.x,state.rig.y,'#69dfea',6);
    if(state.rig.hp<=0) endRun(false);
  }
  function hurtPlayer(amount){
    const p=state.player;if(p.invuln>0||p.down>0)return;p.hp-=amount;p.invuln=.55;state.shake=Math.max(state.shake,3);
    if(p.hp<=0){p.down=3;p.hp=0;const lost=Math.ceil(state.ore*.14);state.ore=Math.max(0,state.ore-lost);hurtRig(35);toast(`Emergency reboot: -${lost} ore`);beep(105,.25,'sawtooth',.06);}
  }

  function damageEnemy(e,amount,projectile=null){
    if(e.frozen>0)amount*=1.15;if(projectile?.critical)amount*=2;
    e.hp-=amount;burst(e.x,e.y,projectile?.critical?'#fff3a8':'#77e8df',projectile?.critical?8:3);
    if(projectile?.explosive){
      const radius=state.evolutions.seismic?105:70;
      for(const other of state.enemies)if(other!==e&&dist2(e,other)<radius**2){other.hp-=amount*.28*projectile.explosive;if(other.hp<=0)killEnemy(other,projectile);}
      ring(e.x,e.y,'#ffb43c',radius*.8);
    }
    if(e.hp<=0) killEnemy(e,projectile);
  }
  function killEnemy(e,projectile){
    if(e.dead)return;e.dead=true;e.hp=0;
    const defended=dist2(e,state.rig)<230**2;
    if(defended){state.combo=Math.min(40,state.combo+1);state.comboTime=4;state.bestCombo=Math.max(state.bestCombo,state.combo);}
    const multiplier=1+Math.min(2,state.combo*.05);
    state.score+=Math.round((e.maxHp||20)*(1+state.threat*.01)*multiplier);
    if(defended)state.abilityCooldown=Math.max(0,state.abilityCooldown-(e.elite ? .45 : .08));
    const count=e.type==='boss'?10:Math.max(1,Math.round((1+(e.elite?2:0))*state.routeMods.loot));
    for(let i=0;i<count;i++)state.drops.push({x:e.x+(rng()-.5)*24,y:e.y+(rng()-.5)*24,r:5,type:rng()<.7?'xp':'ore',value:e.type==='boss'?8:e.elite?3:1,life:14});
    if(state.upgrades.wet)state.zones.push({x:e.x,y:e.y,r:48,life:3,max:3,type:'wet'});
    if(defended&&state.combo>2)state.particles.push({x:e.x,y:e.y-12,vx:0,vy:-18,life:.7,max:.7,r:0,color:'#ffd24a',text:`×${multiplier.toFixed(1)}`});
    burst(e.x,e.y,e.color,e.type==='boss'?36:10);beep(e.type==='boss'?110:170,.08,'triangle',.018);
  }

  function burst(x,y,color,count=6){
    for(let i=0;i<count;i++){const a=rng()*TAU,s=20+rng()*90;state.particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.25+rng()*.5,max:.75,r:2+rng()*3,color});}
  }
  function ring(x,y,color,r){state.particles.push({x,y,vx:0,vy:0,life:.35,max:.35,r:8,grow:r,color,ring:true});}

  function spawnOreVein(){
    const side=rng()<.5?-1:1, richness=22+Math.floor(rng()*18);
    state.oreNodes.push({x:state.rig.x+side*(185+rng()*105),y:state.rig.y-180-rng()*170,r:24,remaining:richness,max:richness,pulse:0,side,active:false});
    toast('Off-route rich vein detected');
  }

  function updateOreNodes(dt){
    const p=state.player;
    for(const n of state.oreNodes){
      const near=dist2(p,n)<62**2&&p.down<=0;n.active=near;n.pulse-=dt;
      if(near&&n.remaining>0){
        n.remaining-=dt*3.4;state.threatBonus+=dt*.12;
        if(n.pulse<=0){n.pulse=.72;state.drops.push({x:n.x+(rng()-.5)*18,y:n.y+(rng()-.5)*18,r:6,type:'ore',value:Math.max(1,Math.round(state.routeMods.loot)),life:14});ring(n.x,n.y,'#ffd24a',38);beep(260,.05,'triangle',.012);}
        if(n.remaining<=0){n.remaining=0;state.ore+=8;toast('Vein depleted: +8 bonus ore');burst(n.x,n.y,'#ffd24a',18);}
      }
    }
    state.oreNodes=state.oreNodes.filter(n=>n.remaining>0&&n.y-state.rig.y<520);
  }

  function updateObjective(){
    const callout=$('#missionCallout'), title=callout.querySelector('b'), copy=callout.querySelector('span');
    if(state.boss){title.textContent='DEFEAT BURROW KING';copy.textContent='Its burrow charge hits the convoy. Use Frost Nova when it surfaces.';callout.style.opacity='1';return;}
    const vein=state.oreNodes.find(n=>n.remaining>0);
    if(vein){title.textContent=vein.active?'MINING RICH VEIN':'RICH VEIN DETECTED';copy.textContent=vein.active?'Stay until it runs dry; mining raises threat.':'Leave the convoy briefly for a high-value haul.';callout.style.opacity='1';return;}
    title.textContent='ESCORT THE CONVOY';copy.textContent=`${state.routeName} · Keep the convoy alive until extraction.`;callout.style.opacity=state.t<7?'1':'0';
  }

  function castNova(){
    const p=state.player, rank=state.upgrades.nova||0;
    if(state.phase!=='playing'||p.down>0||state.novaCD>0)return;
    const radius=175+20*rank;
    state.novaCD=12-rank;
    for(const e of state.enemies){
      if(e.dead||dist2(p,e)>(radius+e.r)**2)continue;
      damageEnemy(e,45+20*rank);
      e.frozen=e===state.boss?.65:1.8;
    }
    ring(p.x,p.y,'#bafaff',radius);
    for(let i=0;i<24;i++){
      const a=TAU*i/24;
      state.particles.push({x:p.x,y:p.y,vx:Math.cos(a)*radius*2,vy:Math.sin(a)*radius*2,life:.5,max:.5,r:4,color:'#9deaff'});
    }
    beep(930,.23,'triangle',.045);updateHUD();
  }
  function useAbility(){
    if(state.phase!=='playing'||state.abilityCooldown>0)return;
    state.abilityCooldown=18;state.rig.shield=Math.min(state.rig.maxShield,state.rig.shield+55);
    for(const e of state.enemies){const dx=e.x-state.rig.x,dy=e.y-state.rig.y,d=Math.hypot(dx,dy);if(d<150){e.hp-=35+state.level*2;e.x+=dx/(d||1)*70;e.y+=dy/(d||1)*70;if(e.hp<=0)killEnemy(e);}}
    state.projectiles=state.projectiles.filter(p=>p.kind!=='enemy'||dist2(p,state.rig)>190**2);
    ring(state.rig.x,state.rig.y,'#6ee7d8',170);state.shake=8;beep(145,.24,'sine',.07);toast('Overload pulse: convoy shields restored');
  }

  function pickUpgrades(count=3){
    const pool=upgradePool.filter(u=>(state.upgrades[u.id]||0)<4), picked=[];
    while(pool.length&&picked.length<count){const i=Math.floor(rng()*pool.length);picked.push(pool.splice(i,1)[0]);}
    return picked;
  }

  function chooseCards(kind='upgrade'){
    state.phase='choice';
    const cards=[];
    if(kind==='upgrade'){
      const choices=pickUpgrades(3);
      for(const u of choices){const level=(state.upgrades[u.id]||0)+1;cards.push({...u,tag:`${u.rarity.toUpperCase()} · LEVEL ${level}`,action:()=>applyUpgrade(u)});}
      $('#choiceEyebrow').textContent='LOADOUT SYNC';$('#choiceTitle').textContent='Choose an upgrade';$('#choicePrompt').textContent='Every module changes how this run fights.';
    } else if(kind==='mine'){
      cards.push(
        {icon:'➤',name:'Push Through',text:'Keep moving and lower current threat.',tag:'LOW RISK',rarity:'common',action:()=>{state.threatBonus=Math.max(0,state.threatBonus-7);state.routeMods.enemyRate=Math.max(.85,state.routeMods.enemyRate-.05);toast('Safe route maintained');}},
        {icon:'⛏',name:'Mine for 10 sec',text:'Gain 35 ore; future vein yields improve.',tag:'STANDARD PAYOUT',rarity:'rare',action:()=>{state.ore+=35;state.threatBonus+=6;state.routeMods.loot+=.12;toast('Mining complete: +35 ore');}},
        {icon:'◆',name:'Overmine',text:'Gain 80 ore and an upgrade, but enemy waves accelerate.',tag:'HIGH REWARD / RISK',rarity:'danger',action:()=>{state.ore+=80;state.threatBonus+=16;state.routeMods.enemyRate+=.18;state.routeMods.loot+=.25;toast('Overmining: enemy surge incoming');setTimeout(()=>chooseCards('upgrade'),350);}}
      );
      $('#choiceEyebrow').textContent='MINING STOP';$('#choiceTitle').textContent='Deep vein located';$('#choicePrompt').textContent='The longer the convoy stops, the denser the enemy wave.';
    } else {
      cards.push(
        {icon:'⬢',name:'Safe Transit',text:'Restore 70 shields and slow the enemy wave.',tag:'STABLE EXTRACTION',rarity:'common',action:()=>{state.rig.shield=Math.min(state.rig.maxShield,state.rig.shield+70);state.threatBonus=Math.max(0,state.threatBonus-5);state.routeMods.enemyRate=Math.max(.85,state.routeMods.enemyRate-.06);state.routeName='Safe Transit';toast('Convoy shields restored');}},
        {icon:'✦',name:'Rich Vein Branch',text:'Gain 45 ore now; later drops increase, but so do enemies.',tag:'PAYOUT +35%',rarity:'rare',action:()=>{state.ore+=45;state.threatBonus+=9;state.routeMods.enemyRate+=.12;state.routeMods.loot+=.35;state.routeName='Rich Vein Branch';toast('Rich sector: payout and threat increased');}},
        {icon:'⚠',name:'Beast Territory',text:'Gain an extra upgrade; elites and waves surge.',tag:'HIGH-INTENSITY BUILD',rarity:'danger',action:()=>{state.threatBonus+=13;state.routeMods.enemyRate+=.22;state.routeMods.loot+=.15;state.routeName='Beast Territory';toast('Danger route locked');setTimeout(()=>chooseCards('upgrade'),350);}}
      );
      $('#choiceEyebrow').textContent='ROUTE DECISION';$('#choiceTitle').textContent='A fork in the route';$('#choicePrompt').textContent='Safety, profit, or a stronger build?';
    }
    renderChoices(cards);
  }

  function renderChoices(cards){
    const holder=$('#choiceCards');holder.innerHTML='';showScreen('#choiceScreen');
    cards.forEach((c,i)=>{const b=document.createElement('button');b.className=`choice-card ${c.rarity||''}`;b.innerHTML=`<span class="icon">${c.icon}</span><h3>${i+1}. ${c.name}</h3><p>${c.text}</p><strong>${c.tag}</strong>`;b.onclick=()=>selectChoice(c);holder.appendChild(b);});
    let remain=7;$('#choiceTimer').textContent=remain;clearInterval(choiceTicker);choiceTicker=setInterval(()=>{remain--;$('#choiceTimer').textContent=remain;if(remain<=0){clearInterval(choiceTicker);selectChoice(cards[0]);}},1000);
  }
  function selectChoice(card){
    if(state.phase!=='choice')return;clearInterval(choiceTicker);hideAllScreens();state.phase='playing';card.action();beep(540,.12,'triangle',.035);
  }
  function applyUpgrade(u){
    state.upgrades[u.id]=(state.upgrades[u.id]||0)+1;state.buildVotes[u.build]=(state.buildVotes[u.build]||0)+1;
    if(u.id==='shield'){state.rig.maxShield+=70;state.rig.shield+=70;}
    toast(`${u.name} installed`);checkEvolution();updateHUD();
  }

  function checkEvolution(){
    const pairs=[
      ['chain','wet','storm','Storm Network'],['drone','repairDrone','swarm','Autonomous Swarm'],['iceTrail','freeze','permafrost','Permafrost Trail'],
      ['explosive','critical','seismic','Seismic Blaster'],['turret','shield','fortress','Mobile Fortress']
    ];
    for(const [a,b,id,name] of pairs){
      if(state.upgrades[a]&&state.upgrades[b]&&!state.evolutions[id]){
        state.evolutions[id]=true;state.buildVotes[name]=(state.buildVotes[name]||0)+3;state.rig.shield=Math.min(state.rig.maxShield,state.rig.shield+45);
        state.particles.push({x:state.player.x,y:state.player.y,vx:0,vy:-20,life:1.4,max:1.4,r:0,color:'#fff1a0',text:`EVOLUTION · ${name}`});
        ring(state.player.x,state.player.y,'#ffd24a',210);toast(`LOADOUT EVOLVED: ${name}`);beep(780,.35,'triangle',.06);
      }
    }
  }

  function update(dt){
    if(state.phase!=='playing')return;
    state.t+=dt;state.progress=clamp(state.t/RUN_TIME,0,1);state.threat=clamp(state.t/7.2+state.ore*.065+state.threatBonus,0,100);
    state.sector=Math.min(4,Math.floor(state.progress*4)+1);
    if(state.sector!==state.lastSector){state.lastSector=state.sector;state.rig.shield=Math.min(state.rig.maxShield,state.rig.shield+45);state.score+=250;toast(`SECTOR ${state.sector} ONLINE — enemy patterns intensify`);beep(560,.16,'triangle',.035);}
    state.biome=state.progress<.44?'Frontier':state.progress<.72?'Industrial Ruins':'Ember Rift';
    state.comboTime-=dt;if(state.comboTime<=0&&state.combo>0){state.combo=Math.max(0,state.combo-dt*8);}
    const p=state.player,r=state.rig;
    const travel=28*dt*(state.boss?.hp>0 ? .18 : 1);
    r.y-=travel;
    p.y-=travel;
    r.shieldDelay-=dt;if(r.shieldDelay<=0&&r.shield<r.maxShield)r.shield=Math.min(r.maxShield,r.shield+(4+(state.upgrades.shield||0)*3+(state.evolutions.fortress?5:0))*dt);
    state.novaCD=Math.max(0,state.novaCD-dt);state.abilityCooldown=Math.max(0,state.abilityCooldown-dt);p.invuln=Math.max(0,p.invuln-dt);

    if(p.down>0){p.down-=dt;if(p.down<=0){p.hp=p.maxHp*.72;p.x=r.x;p.y=r.y+70;p.invuln=2;toast('Emergency reboot complete');}}
    else{
      let dx=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0)+state.mobile.x;
      let dy=(keys.has('KeyS')||keys.has('ArrowDown')?1:0)-(keys.has('KeyW')||keys.has('ArrowUp')?1:0)+state.mobile.y;
      const m=Math.hypot(dx,dy);p.walk=m>.05;if(m>.05){dx/=Math.max(1,m);dy/=Math.max(1,m);p.x+=dx*165*dt;p.y+=dy*165*dt;p.angle=Math.atan2(dy,dx);}
      p.stride=(p.stride||0)+Math.min(m,1)*dt*12;
      p.lean=lerp(p.lean||0,dx,Math.min(1,dt*14));
      if(p.walk&&Math.floor(p.stride/Math.PI)!==p.foot){
        p.foot=Math.floor(p.stride/Math.PI);
        state.particles.push({x:p.x+(p.foot%2?9:-9),y:p.y+21,vx:-dx*35,vy:-dy*35-9,life:.28,max:.45,r:5,color:'#ffe6ac'});
      }
      const zoom=worldToScreen(0,0).scale;
      p.y=clamp(p.y,r.y-(height*.56-45)/zoom,r.y+(height*.44-38)/zoom);
      p.x=clamp(p.x,r.x-(width/2-36)/zoom,r.x+(width/2-36)/zoom);
      const fromRig=Math.hypot(p.x-r.x,p.y-r.y);if(fromRig>470){p.x=r.x+(p.x-r.x)/fromRig*470;p.y=r.y+(p.y-r.y)/fromRig*470;}
      if(state.upgrades.iceTrail&&m>.2&&Math.floor(state.t*6)!==Math.floor((state.t-dt)*6))state.zones.push({x:p.x,y:p.y,r:30,life:2.6,max:2.6,type:'ice'});
    }

    state.shotClock-=dt;if(state.shotClock<=0&&p.down<=0){const target=nearestEnemy(p,430);if(target){fireAt(p,target);state.shotClock=Math.max(.15,.62-state.level*.008-(state.evolutions.seismic?.07:0));}}
    if(state.upgrades.drone){const drones=Math.min(state.evolutions.swarm?5:3,state.upgrades.drone+(state.evolutions.swarm?2:0));for(let i=0;i<drones;i++){const a=state.t*1.8+i*TAU/drones,dr={x:p.x+Math.cos(a)*45,y:p.y+Math.sin(a)*45};if(Math.floor(state.t*2.5+i)!==Math.floor((state.t-dt)*2.5+i)){const target=nearestEnemy(dr,320);if(target)fireAt(dr,target,'drone');}}}
    if(state.upgrades.orbit){const a=state.t*3, drill={x:p.x+Math.cos(a)*58,y:p.y+Math.sin(a)*58};for(const e of state.enemies)if(dist2(drill,e)<(e.r+10)**2){e.hp-=45*dt*(state.upgrades.orbit||1);if(e.hp<=0)killEnemy(e);}}
    if(state.upgrades.repairDrone&&Math.floor(state.t/5)!==Math.floor((state.t-dt)/5))r.shield=Math.min(r.maxShield,r.shield+12*state.upgrades.repairDrone);
    if(state.upgrades.turret){r.turretClock-=dt;if(r.turretClock<=0){const target=nearestEnemy(r,360);if(target){fireAt({x:r.x,y:r.y-8},target,'turret');r.turretClock=Math.max(.18,.8-state.upgrades.turret*.12-(state.evolutions.fortress?.14:0));}}}

    state.veinClock-=dt;if(state.veinClock<=0&&state.oreNodes.length<2&&!state.boss){spawnOreVein();state.veinClock=31+rng()*12;}
    state.spawnClock-=dt;const interval=clamp((1.05-state.threat*.0085-(state.sector-1)*.06)/state.routeMods.enemyRate,.14,1.05);
    if(state.spawnClock<=0&&!state.boss){
      spawnEnemy();
      if(state.threat>45&&rng()<.24+(state.sector-1)*.05)spawnEnemy();
      if(state.sector>=3&&rng()<.12)spawnEnemy('siege');
      if(state.sector===4&&rng()<.1)spawnEnemy('raider');
      state.spawnClock=interval;
    }
    if(state.progress>.87&&!state.boss&&!state.bossDefeated)spawnBoss();

    const nearbyThreats=state.enemies.filter(e=>!e.dead&&(dist2(e,state.player)<170**2||dist2(e,state.rig)<210**2)).length;
    if(state.abilityCooldown<=0&&(nearbyThreats>=4||(state.rig.shield/state.rig.maxShield<.28&&nearbyThreats>=1)||(state.boss&&state.boss.burrow>0)))useAbility();
    updateEnemies(dt);updateProjectiles(dt);updateDrops(dt);updateZones(dt);updateOreNodes(dt);updateParticles(dt);
    state.enemies=state.enemies.filter(e=>!e.dead&&e.hp>0&&Math.hypot(e.x-r.x,e.y-r.y)<900);
    if(state.boss&&state.boss.hp<=0){state.boss=null;state.bossDefeated=true;$('#bossBar').hidden=true;toast('BURROW KING defeated — reach extraction');state.threatBonus-=12;}
    if(state.nextRoute<routeMarks.length&&state.progress>=routeMarks[state.nextRoute]){const idx=state.nextRoute++;chooseCards(idx===1||idx===3?'mine':'route');}
    if(state.progress>=1&&!state.boss)endRun(true);
    state.objectiveClock-=dt;if(state.objectiveClock<=0){state.objectiveClock=.35;updateObjective();}
    state.score+=dt*(4+state.ore*.01);state.shake=Math.max(0,state.shake-dt*28);state.flash=Math.max(0,state.flash-dt);
    updateHUD();
  }

  function updateEnemies(dt){
    const p=state.player,r=state.rig;
    for(const e of state.enemies){
      if(e.dead)continue;e.attack-=dt;e.shoot-=dt;e.slow=Math.max(0,e.slow-dt);e.frozen=Math.max(0,e.frozen-dt);
      if(e.frozen>0)continue;
      if(e.type==='boss'){
        e.phase+=dt;e.burrow-=dt;
        if(e.phase>7){e.phase=0;e.burrow=1.25;toast('BURROW KING locked onto the convoy!');}
        if(e.burrow>0){if(e.burrow<.32){e.x=lerp(e.x,r.x,.13);e.y=lerp(e.y,r.y-65,.13);}continue;}
        if(Math.floor(e.phase)===4&&Math.floor(e.phase-dt)<4){for(let i=0;i<5;i++)spawnEnemy('mite',true);}
      }
      let target=e.target==='player'?p:e.target==='mixed'&&dist2(e,p)<180**2?p:r;
      if(p.down>0)target=r;
      const dx=target.x-e.x,dy=target.y-e.y,d=Math.hypot(dx,dy)||1;e.heading=Math.atan2(dy,dx);
      if(e.type==='siege'&&d<e.range){if(e.shoot<=0){fireAt(e,r,'enemy');e.shoot=2.7;ring(e.x,e.y,'#ff6b45',28);}continue;}
      const slow=e.frozen>0?0:e.slow>0?.48:1;if(d>e.r+target.r+4){e.x+=dx/d*e.speed*slow*dt;e.y+=dy/d*e.speed*slow*dt;}
      else if(e.attack<=0){e.attack=e.type==='boss'?.65:1.0;if(target===r)hurtRig(e.damage);else hurtPlayer(e.damage);}
    }
  }

  function updateProjectiles(dt){
    for(const q of state.projectiles){q.x+=q.vx*dt;q.y+=q.vy*dt;q.life-=dt;
      if(q.kind==='enemy'){
        if(dist2(q,state.rig)<(q.r+state.rig.r)**2){hurtRig(q.damage);q.life=0;}
        else if(state.player.down<=0&&dist2(q,state.player)<(q.r+state.player.r)**2){hurtPlayer(q.damage);q.life=0;}
      } else {
        for(const e of state.enemies){if(e.dead||q.hit.has(e)||dist2(q,e)>(q.r+e.r)**2)continue;q.hit.add(e);damageEnemy(e,q.damage,q);
          if(q.chain){let cur=e;for(let n=0;n<q.chain;n++){const next=nearestEnemy(cur,115,o=>!q.hit.has(o));if(!next)break;q.hit.add(next);damageEnemy(next,q.damage*.58,q);state.particles.push({x:cur.x,y:cur.y,tx:next.x,ty:next.y,life:.12,max:.12,color:'#8ff8ff',bolt:true});cur=next;}}
          if(q.pierce>0)q.pierce--;else q.life=0;break;
        }
      }
    }
    state.projectiles=state.projectiles.filter(q=>q.life>0);
  }

  function updateDrops(dt){
    const p=state.player;for(const d of state.drops){d.life-=dt;let range=d.type==='ore'&&state.upgrades.drone?145:82;const dx=p.x-d.x,dy=p.y-d.y,m=Math.hypot(dx,dy)||1;if(m<range){d.x+=dx/m*260*dt;d.y+=dy/m*260*dt;}if(m<18){d.life=0;if(d.type==='xp'){state.xp+=d.value;beep(740,.025,'sine',.006);}else{state.ore+=d.value;beep(300,.04,'triangle',.01);} }}
    state.drops=state.drops.filter(d=>d.life>0);
    while(state.xp>=state.xpNeed&&state.phase==='playing'){state.xp-=state.xpNeed;state.level++;state.xpNeed=Math.floor(state.xpNeed*1.28+6);chooseCards('upgrade');break;}
  }
  function updateZones(dt){for(const z of state.zones){z.life-=dt;for(const e of state.enemies)if(dist2(z,e)<(z.r+e.r)**2){if(z.type==='ice'){e.slow=.25;e.hp-=(state.evolutions.permafrost?10:5)*dt*(state.upgrades.iceTrail||1);if(state.upgrades.freeze&&rng()<dt*(state.evolutions.permafrost?1.05:.5))e.frozen=state.evolutions.permafrost?.9:.5;if(e.hp<=0)killEnemy(e);} }}state.zones=state.zones.filter(z=>z.life>0);}
  function updateParticles(dt){for(const p of state.particles){p.life-=dt;p.x+=(p.vx||0)*dt;p.y+=(p.vy||0)*dt;}state.particles=state.particles.filter(p=>p.life>0);}

  function endRun(win){
    if(state.phase==='end')return;state.phase='end';
    const integrity=Math.max(0,state.rig.hp/state.rig.maxHp),final=Math.round(state.score+state.ore*18+state.progress*1200+(win?1800:0)+integrity*900);
    const build=dominantBuild();
    $('#endEyebrow').textContent=win?'MISSION COMPLETE':'CONVOY LOST';$('#endTitle').textContent=win?'Extraction complete':'Convoy destroyed';
    $('#endCopy').textContent=win?`You brought ${state.ore} ore home. Convoy integrity ${Math.round(integrity*100)}%, best escort combo ${Math.floor(state.bestCombo)}.`:`The convoy reached ${Math.round(state.progress*100)}%. Tune your loadout and try again.`;
    $('#resultOre').textContent=state.ore;$('#resultScore').textContent=final.toLocaleString();$('#resultBuild').textContent=build;
    try{localStorage.setItem('hashRushHigh',String(Math.max(final,Number(localStorage.getItem('hashRushHigh')||0))));}catch{}
    showScreen('#endScreen');beep(win?640:95,.55,win?'triangle':'sawtooth',.075);
  }
  function dominantBuild(){const entries=Object.entries(state.buildVotes).sort((a,b)=>b[1]-a[1]);return entries[0]?.[0]||'Arc Pick Miner';}

  function updateHUD(){
    if(!state.rig||!state.player)return;const r=state.rig,p=state.player;
    $('#rigBar').style.width=`${clamp(r.hp/r.maxHp*100,0,100)}%`;$('#shieldBar').style.width=`${clamp(r.shield/r.maxShield*100,0,100)}%`;$('#rigText').textContent=`${Math.ceil(clamp(r.hp/r.maxHp*100,0,100))}%`;
    $('#playerBar').style.width=`${clamp(p.hp/p.maxHp*100,0,100)}%`;$('#xpBar').style.width=`${clamp(state.xp/state.xpNeed*100,0,100)}%`;$('#levelText').textContent=state.level;$('#oreText').textContent=state.ore;$('#progressText').textContent=`${Math.floor(state.progress*100)}%`;$('#routeFill').style.width=`${state.progress*100}%`;
    $('#sectorText').textContent=`${state.sector} / 4`;
    $('#biomeText').textContent=state.biome.toUpperCase();$('#threatText').textContent=state.threat<30?'LOW':state.threat<62?'ELEVATED':'DANGER';$('#buildText').textContent=dominantBuild().toUpperCase();
    const ready=state.novaCD<=0&&p.down<=0;
    $('#abilityButton span').textContent=ready?'NOVA':Math.ceil(Math.max(p.down,state.novaCD))+'s';$('#cooldownRing').style.background=ready?'#6ee7d8':'#4c5550';$('#cooldownRing').style.boxShadow=ready?'0 0 12px #6ee7d8':'none';
    $('#cooldownText').textContent=ready?'READY':`${Math.ceil(Math.max(p.down,state.novaCD))}s`;$('#abilityButton').style.opacity=ready?'1':'.48';
    $('#comboText').textContent=`×${(1+Math.min(2,state.combo*.05)).toFixed(1)}`;$('#comboBadge').classList.toggle('show',state.combo>=3);
    if(state.boss){$('#bossBar i').style.width=`${clamp(state.boss.hp/state.boss.maxHp*100,0,100)}%`;}
  }

  function draw(){
    ctx.save();ctx.setTransform(dpr,0,0,dpr,0,0);const sx=Math.sin(state.t*173.1)*state.shake*.5,sy=Math.cos(state.t*211.7)*state.shake*.5;ctx.translate(sx,sy);
    drawTerrain();drawOreNodes();drawZones();drawDrops();const p=state.player,r=state.rig;
    if(p.y<r.y+24){
      drawPlayer();
      ctx.save();
      const edge=Math.max(Math.abs(p.x-r.x)-55,Math.abs(p.y-r.y)-52);
      ctx.globalAlpha=.32+.68*clamp(edge/32,0,1);
      drawRig();ctx.restore();
    }else{drawRig();drawPlayer();}drawEnemies();drawProjectiles();drawParticles();drawVignette();ctx.restore();
  }

  function drawTerrain(){
    if(loaded(path)){
      const w=Math.max(width,Math.min(width*1.55,1150*worldToScreen(0,0).scale)),h=Math.round(w*2/3);
      const offset=-state.rig.y*worldToScreen(0,0).scale;
      ctx.save();
      for(let i=Math.floor((offset-height-24)/h);i<=Math.ceil((offset+24)/h);i++){
        ctx.save();
        ctx.translate((width-w)/2,Math.round(offset-i*h));
        if(i%2){ctx.translate(0,-h);ctx.scale(1,-1);}
        ctx.drawImage(path,-12,0,w+24,h+1);ctx.restore();
      }
      ctx.fillStyle=state.progress<.44?'#102a2950':state.progress<.72?'#25335388':'#972a2177';
      ctx.fillRect(-15,-15,width+30,height+30);ctx.restore();return;
    }
    const biome=state.progress<.44?0:state.progress<.72?1:2;
    const palettes=[['#417b45','#2b5a36','#163625'],['#5a6558','#364a3d','#1d2c24'],['#63382b','#3d2921','#231613']][biome];
    const grad=ctx.createLinearGradient(0,0,0,height);grad.addColorStop(0,palettes[0]);grad.addColorStop(.58,palettes[1]);grad.addColorStop(1,palettes[2]);ctx.fillStyle=grad;ctx.fillRect(-20,-20,width+40,height+40);
    const scale=worldToScreen(0,0).scale, roadW=190*scale, center=worldToScreen(state.rig.x,state.rig.y).x;
    const road=ctx.createLinearGradient(center-roadW/2,0,center+roadW/2,0);road.addColorStop(0,'rgba(30,27,20,.9)');road.addColorStop(.18,'rgba(76,68,47,.95)');road.addColorStop(.5,'rgba(91,80,54,.95)');road.addColorStop(.82,'rgba(76,68,47,.95)');road.addColorStop(1,'rgba(30,27,20,.9)');ctx.fillStyle=road;ctx.fillRect(center-roadW/2,-30,roadW,height+60);
    ctx.fillStyle=biome===2?'rgba(255,107,48,.12)':'rgba(255,221,133,.08)';for(let y=-50;y<height+50;y+=54){const off=((state.rig.y*scale)%54);ctx.fillRect(center-roadW/2+18,y+off,roadW-36,2);}
    for(const side of[-1,1]){ctx.fillStyle=biome===2?'rgba(255,102,44,.18)':'rgba(255,214,100,.12)';ctx.fillRect(center+side*(roadW/2-5),0,5,height);ctx.fillStyle='rgba(0,0,0,.24)';ctx.fillRect(center+side*(roadW/2+side*5),0,7,height);}
    ctx.strokeStyle='rgba(255,225,145,.16)';ctx.lineWidth=2;ctx.setLineDash([13,19]);ctx.beginPath();ctx.moveTo(center,0);ctx.lineTo(center,height);ctx.stroke();ctx.setLineDash([]);
    const spacing=88, yOff=((state.rig.y*scale)%spacing+spacing)%spacing;
    for(let row=-2;row<Math.ceil(height/spacing)+2;row++)for(const side of [-1,1])for(let j=0;j<3;j++){
      const n=row*23+side*113+j*337+Math.floor(-state.rig.y/105)*11;const x=center+side*(roadW/2+35+hash(n)*300),y=row*spacing+yOff+hash(n+4)*46;
      drawDecor(x,y,hash(n+8),scale,biome,n);
    }
    ctx.globalAlpha=.13;ctx.fillStyle=biome===2?'#ff8b4c':'#d8ffe2';for(let i=0;i<34;i++){const n=i+Math.floor(state.t*2)*47,y=(hash(n+90)*height+state.t*(biome===2?-8:6))%height;ctx.fillRect(hash(n)*width,y,1.5,1.5);}ctx.globalAlpha=1;
  }
  function drawDecor(x,y,v,scale,biome,n){
    ctx.save();ctx.translate(x,y);ctx.fillStyle='rgba(0,0,0,.28)';ctx.beginPath();ctx.ellipse(5*scale,10*scale,(16+v*10)*scale,7*scale,0,0,TAU);ctx.fill();
    if(biome===0&&v<.73){ctx.fillStyle='#503a22';ctx.fillRect(-3*scale,-1*scale,6*scale,18*scale);ctx.fillStyle=v<.32?'#17452a':'#236039';ctx.beginPath();ctx.arc(0,-8*scale,(14+v*9)*scale,0,TAU);ctx.fill();ctx.fillStyle='#3d7b48';ctx.beginPath();ctx.arc(-7*scale,-13*scale,9*scale,0,TAU);ctx.arc(8*scale,-10*scale,8*scale,0,TAU);ctx.fill();ctx.strokeStyle='rgba(183,244,106,.13)';ctx.stroke();}
    else if(biome===1&&v<.72){ctx.rotate((v-.5)*.7);ctx.fillStyle='#2a3431';ctx.fillRect(-15*scale,-9*scale,30*scale,20*scale);ctx.strokeStyle='#8b7654';ctx.lineWidth=2;ctx.strokeRect(-15*scale,-9*scale,30*scale,20*scale);ctx.fillStyle='#c27b36';ctx.fillRect(-12*scale,-5*scale,7*scale,4*scale);ctx.fillRect(3*scale,3*scale,10*scale,3*scale);}
    else if(biome===2&&v<.76){ctx.rotate(v*4);ctx.fillStyle='#38241f';ctx.beginPath();ctx.moveTo(-14*scale,9*scale);ctx.lineTo(-6*scale,-14*scale);ctx.lineTo(13*scale,-6*scale);ctx.lineTo(10*scale,12*scale);ctx.closePath();ctx.fill();ctx.strokeStyle='rgba(255,92,39,.45)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-5*scale,-9*scale);ctx.lineTo(1*scale,1*scale);ctx.lineTo(8*scale,-3*scale);ctx.stroke();}
    else{ctx.rotate(v*5);ctx.fillStyle=biome===2?'#5a3629':'#535f50';ctx.beginPath();ctx.moveTo(-9*scale,7*scale);ctx.lineTo(-4*scale,-10*scale);ctx.lineTo(12*scale,-4*scale);ctx.lineTo(8*scale,9*scale);ctx.closePath();ctx.fill();ctx.strokeStyle=biome===2?'rgba(255,111,45,.32)':'rgba(255,210,74,.2)';ctx.stroke();}
    ctx.restore();
  }

  function drawOreNodes(){
    for(const n of state.oreNodes){
      const s=worldToScreen(n.x,n.y),z=s.scale;
      if(s.x<-60||s.x>width+60||s.y<-60||s.y>height+60){
        const dx=s.x-width/2,dy=s.y-height/2,k=Math.min((width/2-42)/Math.max(1,Math.abs(dx)),(height/2-55)/Math.max(1,Math.abs(dy))),ix=width/2+dx*k,iy=height/2+dy*k;
        ctx.save();ctx.translate(ix,iy);ctx.rotate(Math.atan2(dy,dx)+Math.PI/2);ctx.fillStyle='#ffd24a';ctx.beginPath();ctx.moveTo(0,-13);ctx.lineTo(9,8);ctx.lineTo(0,4);ctx.lineTo(-9,8);ctx.closePath();ctx.fill();ctx.restore();continue;
      }
      const pulse=.82+Math.sin(state.t*4+n.x)*.14;ctx.save();ctx.translate(s.x,s.y);ctx.fillStyle='rgba(0,0,0,.38)';ctx.beginPath();ctx.ellipse(0,13*z,32*z,12*z,0,0,TAU);ctx.fill();ctx.shadowColor='#ffd24a';ctx.shadowBlur=n.active?26:14;
      for(let i=0;i<5;i++){const a=i*TAU/5,rr=(9+(i%2)*6)*z;ctx.fillStyle=i%2?'#ffef86':'#ffc52f';ctx.beginPath();ctx.moveTo(Math.cos(a)*rr*pulse,Math.sin(a)*rr*pulse-15*z);ctx.lineTo(Math.cos(a+.38)*rr,Math.sin(a+.38)*rr+8*z);ctx.lineTo(Math.cos(a-.38)*rr,Math.sin(a-.38)*rr+8*z);ctx.closePath();ctx.fill();}
      ctx.shadowBlur=0;ctx.strokeStyle=n.active?'#fff3a6':'rgba(255,216,70,.65)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,34*z,-Math.PI/2,-Math.PI/2+TAU*(1-n.remaining/n.max));ctx.stroke();ctx.fillStyle='#fff0a0';ctx.font=`800 ${10*z}px system-ui`;ctx.textAlign='center';ctx.fillText(n.active?'MINING':'ORE',0,-34*z);ctx.restore();
    }
  }

  function drawRig(){
    const s=worldToScreen(state.rig.x,state.rig.y),z=s.scale,bob=Math.sin(state.t*5)*1.2*z;ctx.save();ctx.translate(s.x,s.y+bob);
    ctx.fillStyle='rgba(0,0,0,.42)';ctx.beginPath();ctx.ellipse(0,32*z,64*z,22*z,0,0,TAU);ctx.fill();
    if(loaded(crew)){
      ctx.save();ctx.rotate(Math.PI);ctx.drawImage(crew,660,0,565,600,-51*z,-54*z,102*z,108*z);ctx.restore();
    }else{
    for(const side of[-1,1]){ctx.fillStyle='#1b211d';ctx.beginPath();ctx.roundRect(side*34*z-15*z,-35*z,30*z,79*z,10*z);ctx.fill();ctx.strokeStyle='#72765f';ctx.lineWidth=3;ctx.stroke();for(let i=0;i<5;i++){ctx.fillStyle=i%2?'#454b3e':'#353a32';ctx.fillRect((side*34-11)*z,(-27+i*14)*z,22*z,7*z);}}
    const hull=ctx.createLinearGradient(-38*z,-36*z,38*z,36*z);hull.addColorStop(0,'#ffe052');hull.addColorStop(.52,'#e5a326');hull.addColorStop(1,'#976520');ctx.fillStyle=hull;ctx.beginPath();ctx.moveTo(-39*z,-28*z);ctx.lineTo(-28*z,-42*z);ctx.lineTo(28*z,-42*z);ctx.lineTo(42*z,-23*z);ctx.lineTo(36*z,31*z);ctx.lineTo(-36*z,31*z);ctx.closePath();ctx.fill();ctx.strokeStyle='#ffe985';ctx.lineWidth=1.5;ctx.stroke();
    ctx.fillStyle='#17261f';ctx.fillRect(-29*z,8*z,58*z,17*z);ctx.fillStyle='#f5c23f';ctx.fillRect(-24*z,12*z,48*z,3*z);ctx.fillStyle='#d8ecdb';ctx.font=`900 ${8*z}px system-ui`;ctx.textAlign='center';ctx.fillText('PEPEPOW',0,22*z);
    ctx.fillStyle='#0b1712';ctx.beginPath();ctx.arc(0,-10*z,17*z,0,TAU);ctx.fill();ctx.strokeStyle='#78ecdf';ctx.lineWidth=3;ctx.stroke();ctx.save();ctx.translate(0,-10*z);ctx.rotate(state.t*2.2);ctx.strokeStyle='#ffd24a';ctx.lineWidth=3;for(let i=0;i<4;i++){ctx.rotate(TAU/4);ctx.beginPath();ctx.moveTo(3*z,0);ctx.lineTo(0,-15*z);ctx.stroke();}ctx.restore();
    ctx.save();ctx.translate(0,-49*z);ctx.rotate(Math.sin(state.t*2)*.05);ctx.fillStyle='#bd8324';ctx.beginPath();ctx.moveTo(-10*z,7*z);ctx.lineTo(0,-14*z);ctx.lineTo(10*z,7*z);ctx.closePath();ctx.fill();ctx.strokeStyle='#ffe273';ctx.stroke();ctx.restore();
    for(const side of[-1,1]){ctx.fillStyle='rgba(80,78,58,.75)';ctx.fillRect(side*26*z-3*z,-50*z,6*z,13*z);ctx.fillStyle=`rgba(210,225,200,${.12+.08*Math.sin(state.t*3+side)})`;ctx.beginPath();ctx.arc(side*26*z,-58*z,(5+Math.sin(state.t*2+side))*z,0,TAU);ctx.fill();}
    }
    if(state.upgrades.turret){ctx.save();ctx.translate(0,-48*z);ctx.fillStyle='#304e47';ctx.beginPath();ctx.arc(0,0,9*z,0,TAU);ctx.fill();ctx.rotate(-Math.PI/2+Math.sin(state.t)*.18);ctx.fillStyle=state.evolutions.fortress?'#ffd24a':'#69dcd0';ctx.fillRect(0,-3*z,30*z,6*z);ctx.restore();}
    if(state.upgrades.repairDrone){ctx.fillStyle='#68e3d5';for(const side of[-1,1]){ctx.fillRect(side*42*z-5*z,0,10*z,16*z);ctx.strokeStyle='#bffef4';ctx.strokeRect(side*42*z-5*z,0,10*z,16*z);}}
    const shieldRatio=state.rig.shield/state.rig.maxShield;ctx.strokeStyle=`rgba(103,226,242,${.08+shieldRatio*.36+.08*Math.sin(state.t*3)})`;ctx.lineWidth=2+shieldRatio*2;ctx.beginPath();ctx.arc(0,0,(57+shieldRatio*4)*z,0,TAU);ctx.stroke();ctx.restore();
  }

  function drawPlayer(){
    const p=state.player,s=worldToScreen(p.x,p.y),z=s.scale,moving=p.walk&&p.down<=0;
    const bob=moving?-Math.abs(Math.sin(p.stride))*5*z:Math.sin(state.t*3)*.8*z;
    if(p.down>0&&Math.floor(p.down*5)%2===0)return;
    // Keep the miner's body upright while movement and weapon aim remain independent.
    ctx.save();ctx.translate(s.x,s.y+bob);
    if(p.invuln>0)ctx.globalAlpha=.55;
    ctx.fillStyle='rgba(0,0,0,.38)';ctx.beginPath();ctx.ellipse(0,19*z,22*z,8*z,0,0,TAU);ctx.fill();
    if(loaded(crew)){
      const size=Math.max(43,68*z);
      const step=moving?Math.sin(p.stride):0;
      ctx.transform(1,0,-.12*(p.lean||0),1+.045*Math.abs(step),0,0);
      ctx.rotate(step*.065);
      ctx.drawImage(crew,0,0,560,600,-size*.55,-size*.61,size*.94,size);
      ctx.restore();
    }else{
    const step=moving?Math.sin(state.t*11)*5*z:0;
    // sturdy boots and utility trousers
    ctx.strokeStyle='#14291e';ctx.lineWidth=6*z;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-6*z,10*z);ctx.lineTo(-8*z+step,20*z);ctx.moveTo(6*z,10*z);ctx.lineTo(8*z-step,20*z);ctx.stroke();
    ctx.fillStyle='#394e42';ctx.beginPath();ctx.roundRect(-14*z,3*z,28*z,17*z,5*z);ctx.fill();ctx.fillStyle='#1c2f26';ctx.fillRect(-13*z,13*z,26*z,5*z);
    // backpack with glowing power cell
    ctx.fillStyle='#1b3028';ctx.beginPath();ctx.roundRect(-18*z,-4*z,8*z,19*z,3*z);ctx.fill();ctx.fillStyle='#2e5e4c';ctx.fillRect(-17*z,-1*z,6*z,8*z);ctx.fillStyle='#8cf3d8';ctx.fillRect(-16*z,1*z,4*z,3*z);
    // jacket, reflective chest harness, and belt
    const jacket=ctx.createLinearGradient(-15*z,-5*z,15*z,18*z);jacket.addColorStop(0,'#267d57');jacket.addColorStop(1,'#16452f');ctx.fillStyle=jacket;ctx.beginPath();ctx.roundRect(-14*z,-5*z,28*z,25*z,8*z);ctx.fill();
    ctx.fillStyle='#7df0dd';ctx.fillRect(-12*z,7*z,24*z,3*z);ctx.fillStyle='#d8b342';ctx.fillRect(-12*z,14*z,24*z,3*z);ctx.fillStyle='#f3d16b';ctx.fillRect(-3*z,-2*z,6*z,18*z);
    // arms and gloves
    const swing=moving?Math.sin(state.t*11)*3*z:0;ctx.strokeStyle='#1b4a35';ctx.lineWidth=6*z;ctx.beginPath();ctx.moveTo(-11*z,-1*z);ctx.lineTo(-18*z,8*z+swing);ctx.moveTo(11*z,-1*z);ctx.lineTo(18*z,8*z-swing);ctx.stroke();ctx.fillStyle='#9bd8c0';ctx.beginPath();ctx.arc(-19*z,10*z+swing,3.5*z,0,TAU);ctx.arc(19*z,10*z-swing,3.5*z,0,TAU);ctx.fill();
    // face, helmet shell, brim, lamp, and side lamps
    ctx.fillStyle='#49ac65';ctx.beginPath();ctx.arc(0,-9*z,15*z,0,TAU);ctx.fill();
    ctx.fillStyle='#e7ad28';ctx.beginPath();ctx.arc(0,-15*z,16*z,Math.PI,TAU);ctx.fill();ctx.fillRect(-17*z,-16*z,34*z,6*z);ctx.fillStyle='#9a661b';ctx.fillRect(-13*z,-11*z,26*z,3*z);
    ctx.fillStyle='#fff0a8';ctx.shadowColor='#ffe477';ctx.shadowBlur=14;ctx.beginPath();ctx.arc(0,-22*z,4.5*z,0,TAU);ctx.fill();ctx.shadowBlur=0;
    ctx.fillStyle='rgba(198,250,214,.85)';ctx.beginPath();ctx.roundRect(-11*z,-8*z,22*z,8*z,4*z);ctx.fill();ctx.fillStyle='#153b2b';ctx.fillRect(-8*z,-6*z,16*z,3*z);
    ctx.fillStyle='#e3ffd8';ctx.beginPath();ctx.arc(-6*z,-5*z,2*z,0,TAU);ctx.arc(6*z,-5*z,2*z,0,TAU);ctx.fill();
    // animated energy pickaxe held in a clear silhouette
    const swingA=moving?Math.sin(state.t*11)*.18:Math.sin(state.t*2.2)*.05;ctx.save();ctx.translate(12*z,4*z);ctx.rotate(.5+swingA);ctx.strokeStyle='#b7f6e8';ctx.lineWidth=4*z;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(7*z,17*z);ctx.stroke();ctx.strokeStyle='#ffd24a';ctx.lineWidth=4*z;ctx.beginPath();ctx.moveTo(-7*z,14*z);ctx.lineTo(11*z,19*z);ctx.stroke();ctx.fillStyle='#fff0a0';ctx.beginPath();ctx.moveTo(-8*z,14*z);ctx.lineTo(-14*z,10*z);ctx.lineTo(-9*z,18*z);ctx.closePath();ctx.fill();ctx.restore();ctx.restore();
    }
    if(state.upgrades.drone){const drones=Math.min(state.evolutions.swarm?5:3,state.upgrades.drone+(state.evolutions.swarm?2:0));for(let i=0;i<drones;i++){const a=state.t*1.8+i*TAU/drones,d=worldToScreen(p.x+Math.cos(a)*45,p.y+Math.sin(a)*45);ctx.fillStyle=state.evolutions.swarm?'#ffd24a':'#63e1d2';ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=9;ctx.beginPath();ctx.moveTo(d.x,d.y-7*z);ctx.lineTo(d.x+8*z,d.y);ctx.lineTo(d.x,d.y+7*z);ctx.lineTo(d.x-8*z,d.y);ctx.closePath();ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle='#d9fff8';ctx.stroke();}}
    if(state.upgrades.orbit){const a=state.t*3,d=worldToScreen(p.x+Math.cos(a)*58,p.y+Math.sin(a)*58);ctx.save();ctx.translate(d.x,d.y);ctx.rotate(a);ctx.fillStyle='#ffd04a';ctx.beginPath();ctx.moveTo(12*z,0);ctx.lineTo(-8*z,-7*z);ctx.lineTo(-8*z,7*z);ctx.closePath();ctx.fill();ctx.restore();}
  }

  function drawEnemies(){
    for(const e of state.enemies){const s=worldToScreen(e.x,e.y),z=s.scale;if(s.x<-80||s.x>width+80||s.y<-80||s.y>height+80)continue;ctx.save();ctx.translate(s.x,s.y);
      if(e.type==='siege'&&e.shoot<.72){const target=worldToScreen(state.rig.x,state.rig.y);ctx.restore();ctx.save();ctx.strokeStyle=`rgba(255,86,49,${.25+(.72-e.shoot)*.75})`;ctx.lineWidth=2;ctx.setLineDash([7,6]);ctx.beginPath();ctx.moveTo(s.x,s.y);ctx.lineTo(target.x,target.y);ctx.stroke();ctx.setLineDash([]);ctx.translate(s.x,s.y);}
      ctx.fillStyle='rgba(0,0,0,.28)';ctx.beginPath();ctx.ellipse(0,e.r*z*.55,e.r*z*1.05,e.r*z*.55,0,0,TAU);ctx.fill();
      ctx.rotate((e.heading||0)+Math.PI/2);
      if(loaded(crew)&&e.type!=='siege'){
        const size=e.r*z*2.8;
        ctx.save();ctx.rotate(Math.PI);ctx.drawImage(crew,e.type==='raider'||e.type==='boss'?627:0,627,627,627,-size/2,-size/2,size,size);ctx.restore();
      }else{
      if(e.type==='mite'){ctx.strokeStyle='#446d53';ctx.lineWidth=2*z;for(const side of[-1,1])for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(side*5*z,(i-1)*7*z);ctx.lineTo(side*(e.r+7)*z,(i-1)*10*z);ctx.stroke();}ctx.fillStyle='#6fac78';ctx.beginPath();ctx.ellipse(0,0,e.r*.72*z,e.r*1.1*z,0,0,TAU);ctx.fill();ctx.fillStyle='#9bd2a1';ctx.beginPath();ctx.ellipse(0,-5*z,e.r*.45*z,e.r*.48*z,0,0,TAU);ctx.fill();}
      else if(e.type==='siege'){ctx.fillStyle='#5a2b25';ctx.beginPath();ctx.roundRect(-e.r*z,-e.r*.72*z,e.r*2*z,e.r*1.44*z,4*z);ctx.fill();ctx.strokeStyle='#bd6043';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#2b1714';ctx.beginPath();ctx.arc(0,0,e.r*.52*z,0,TAU);ctx.fill();ctx.fillStyle='#d97b4b';ctx.fillRect(-4*z,-(e.r+15)*z,8*z,23*z);ctx.fillStyle='#ff9a56';ctx.fillRect(-2*z,-(e.r+19)*z,4*z,7*z);}
      else if(e.type==='boss'){for(let i=3;i>=0;i--){ctx.fillStyle=i%2?'#733426':'#a9492e';ctx.beginPath();ctx.arc(0,(i*18-8)*z,(e.r*(1-i*.1))*z,0,TAU);ctx.fill();ctx.strokeStyle='#dc6c3c';ctx.stroke();}ctx.fillStyle='#e0723f';ctx.beginPath();ctx.moveTo(0,-e.r*1.2*z);ctx.lineTo(-e.r*.55*z,-e.r*.2*z);ctx.lineTo(e.r*.55*z,-e.r*.2*z);ctx.closePath();ctx.fill();}
      else if(e.type==='raider'){ctx.fillStyle='#6e4b28';ctx.beginPath();ctx.moveTo(0,-e.r*1.15*z);ctx.lineTo(e.r*z,e.r*.7*z);ctx.lineTo(0,e.r*z);ctx.lineTo(-e.r*z,e.r*.7*z);ctx.closePath();ctx.fill();ctx.strokeStyle='#dfaa58';ctx.lineWidth=2;ctx.stroke();ctx.fillStyle='#3c2c1b';ctx.fillRect(-e.r*.65*z,0,e.r*1.3*z,6*z);}
      else{ctx.fillStyle='#648d39';ctx.beginPath();ctx.ellipse(0,0,e.r*.85*z,e.r*1.05*z,0,0,TAU);ctx.fill();ctx.strokeStyle='#b1dd58';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,-e.r*z);ctx.lineTo(0,e.r*z);ctx.stroke();for(const side of[-1,1])for(let i=0;i<2;i++){ctx.beginPath();ctx.moveTo(side*6*z,(i*10-4)*z);ctx.lineTo(side*(e.r+5)*z,(i*13-6)*z);ctx.stroke();}}
      if(e.frozen>0){ctx.beginPath();ctx.arc(0,0,(e.r+3)*z,0,TAU);ctx.stroke();}
      ctx.fillStyle='#ffdb53';ctx.beginPath();ctx.arc(-e.r*z*.28,-e.r*.28*z,2.4*z,0,TAU);ctx.arc(e.r*z*.28,-e.r*.28*z,2.4*z,0,TAU);ctx.fill();
      }
      if(e.frozen>0){ctx.fillStyle='#77eaff80';ctx.strokeStyle='#efffff';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,(e.r+4)*z,0,TAU);ctx.fill();ctx.stroke();}
      if(e.elite){ctx.strokeStyle='#ffd24a';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,(e.r+5)*z,0,TAU);ctx.stroke();}
      ctx.rotate(-((e.heading||0)+Math.PI/2));
      if(e.hp<e.maxHp){ctx.fillStyle='rgba(0,0,0,.7)';ctx.fillRect(-e.r*z,-(e.r+9)*z,e.r*2*z,4);ctx.fillStyle=e.type==='boss'?'#ff6a42':'#9bea66';ctx.fillRect(-e.r*z,-(e.r+9)*z,e.r*2*z*clamp(e.hp/e.maxHp,0,1),4);}
      ctx.restore();
    }
  }

  function drawProjectiles(){for(const q of state.projectiles){const s=worldToScreen(q.x,q.y),z=s.scale,color=q.kind==='enemy'?'#ff6c49':q.kind==='turret'?'#ffd24a':'#79f2e4';ctx.strokeStyle=color;ctx.globalAlpha=.3;ctx.lineWidth=q.r*z*1.25;ctx.beginPath();ctx.moveTo(s.x,s.y);ctx.lineTo(s.x-q.vx*.035*z,s.y-q.vy*.035*z);ctx.stroke();ctx.globalAlpha=1;ctx.fillStyle=color;ctx.shadowColor=color;ctx.shadowBlur=14;ctx.beginPath();ctx.arc(s.x,s.y,q.r*z,0,TAU);ctx.fill();ctx.shadowBlur=0;}}
  function drawDrops(){for(const d of state.drops){const s=worldToScreen(d.x,d.y),z=s.scale;ctx.save();ctx.translate(s.x,s.y);ctx.rotate(state.t*2);ctx.fillStyle=d.type==='xp'?'#71ebdd':'#ffd24a';ctx.shadowColor=ctx.fillStyle;ctx.shadowBlur=9;ctx.fillRect(-d.r*z,-d.r*z,d.r*2*z,d.r*2*z);ctx.restore();}}
  function drawZones(){for(const z of state.zones){const s=worldToScreen(z.x,z.y),scale=s.scale,a=clamp(z.life/z.max,0,1);ctx.fillStyle=z.type==='ice'?`rgba(117,221,255,${a*.2})`:`rgba(66,170,255,${a*.18})`;ctx.beginPath();ctx.arc(s.x,s.y,z.r*scale,0,TAU);ctx.fill();ctx.strokeStyle=z.type==='ice'?`rgba(173,243,255,${a*.5})`:`rgba(84,198,255,${a*.45})`;ctx.stroke();}}
  function drawParticles(){for(const p of state.particles){const a=clamp(p.life/p.max,0,1);ctx.globalAlpha=a;ctx.strokeStyle=ctx.fillStyle=p.color;if(p.text){const s=worldToScreen(p.x,p.y);ctx.font=`900 ${p.text.startsWith('EVOLUTION')?15:11}px system-ui`;ctx.textAlign='center';ctx.shadowColor=p.color;ctx.shadowBlur=10;ctx.fillText(p.text,s.x,s.y);ctx.shadowBlur=0;}else if(p.bolt){const a1=worldToScreen(p.x,p.y),b=worldToScreen(p.tx,p.ty),j=Math.sin((p.x+p.y+state.t*31)*.37)*7;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(a1.x,a1.y);ctx.lineTo((a1.x+b.x)/2+j,(a1.y+b.y)/2-j);ctx.lineTo(b.x,b.y);ctx.stroke();}else{const s=worldToScreen(p.x,p.y);ctx.lineWidth=2;if(p.ring){ctx.beginPath();ctx.arc(s.x,s.y,(p.r+(1-a)*p.grow)*s.scale,0,TAU);ctx.stroke();}else{ctx.beginPath();ctx.arc(s.x,s.y,p.r*s.scale,0,TAU);ctx.fill();}}}ctx.globalAlpha=1;}
  function drawVignette(){const g=ctx.createRadialGradient(width/2,height*.5,Math.min(width,height)*.18,width/2,height*.52,Math.max(width,height)*.72);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,state.progress>.72?'rgba(18,4,0,.52)':'rgba(0,5,2,.46)');ctx.fillStyle=g;ctx.fillRect(0,0,width,height);if(state.threat>72){ctx.strokeStyle=`rgba(255,76,45,${.05+(state.threat-72)*.004})`;ctx.lineWidth=10;ctx.strokeRect(5,5,width-10,height-10);}}

  function loop(now){const dt=Math.min(.034,(now-last)/1000||.016);last=now;update(dt);draw();requestAnimationFrame(loop);}

  addEventListener('resize',resize);addEventListener('keydown',e=>{keys.add(e.code);if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(e.code==='Space'&&!e.repeat)castNova();if(e.code==='Escape')togglePause();if(state.phase==='choice'&&['Digit1','Digit2','Digit3'].includes(e.code)){document.querySelectorAll('.choice-card')[Number(e.code.at(-1))-1]?.click();}});addEventListener('keyup',e=>keys.delete(e.code));
  function togglePause(){if(state.phase==='playing'){state.phase='pause';state.pausedByUser=true;backgroundMusic.pause();showScreen('#pauseScreen');}else if(state.phase==='pause'){hideAllScreens();state.phase='playing';state.pausedByUser=false;playBackgroundMusic();}}
  $('#startButton').onclick=resetGame;$('#restartButton').onclick=resetGame;$('#restartPauseButton').onclick=resetGame;$('#resumeButton').onclick=togglePause;$('#pauseButton').onclick=togglePause;$('#abilityButton').onclick=castNova;$('#soundButton').onclick=()=>{muted=!muted;backgroundMusic.muted=muted;$('#soundButton').textContent=muted?'×':'♪';$('#soundButton').setAttribute('aria-label',muted?'Turn sound and music on':'Turn sound and music off');if(!muted&&state.phase==='playing')playBackgroundMusic();};

  const stick=$('#joystick'),nub=stick.querySelector('i');
  function moveStick(e){const r=stick.getBoundingClientRect(),t=e.touches?e.touches[0]:e,dx=t.clientX-(r.left+r.width/2),dy=t.clientY-(r.top+r.height/2),m=Math.hypot(dx,dy),lim=r.width*.34,k=Math.min(1,lim/(m||1));nub.style.transform=`translate(calc(-50% + ${dx*k}px),calc(-50% + ${dy*k}px))`;state.mobile.x=clamp(dx/lim,-1,1);state.mobile.y=clamp(dy/lim,-1,1);state.mobile.active=true;e.preventDefault();}
  function resetStick(){nub.style.transform='translate(-50%,-50%)';state.mobile.x=state.mobile.y=0;state.mobile.active=false;}
  let stickId=null;
  stick.addEventListener('pointerdown',e=>{
    if(state.mobile.active)return;
    stickId=e.pointerId;stick.setPointerCapture(stickId);moveStick(e);
  });
  stick.addEventListener('pointermove',e=>{if(state.mobile.active&&stickId===e.pointerId)moveStick(e);});
  for(const event of ['pointerup','pointercancel','lostpointercapture']){
    stick.addEventListener(event,e=>{if(stickId===e.pointerId){stickId=null;resetStick();}});
  }
  $('#seedText').textContent=`FRONTIER-${state.seed}`;state.rngState=state.seed;state.player={x:0,y:105,r:15,hp:100,maxHp:100,down:0,angle:-Math.PI/2,invuln:0};state.rig={x:0,y:0,r:43,hp:720,maxHp:720,shield:220,maxShield:220,shieldDelay:0,turretClock:0};resize();requestAnimationFrame(loop);
})();
