(() => {
"use strict";
const canvas=document.getElementById("game"),ctx=canvas.getContext("2d");
const mini=document.getElementById("minimap"),mctx=mini.getContext("2d");
const mapCanvas=document.getElementById("worldMap"),mapCtx=mapCanvas.getContext("2d");
const W=6200,H=4600,TILE=100;
let vw=innerWidth,vh=innerHeight,dpr=Math.min(devicePixelRatio||1,2);
function resize(){vw=innerWidth;vh=innerHeight;canvas.width=Math.floor(vw*dpr);canvas.height=Math.floor(vh*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
addEventListener("resize",resize);resize();
const world={w:W,h:H};
const player={x:440,y:420,r:17,hp:100,stamina:100,angle:0,speed:2.6,medkits:1,invuln:0,walk:0};
const partner={name:"LILA",x:390,y:465,r:16,hp:100,angle:0,speed:2.35,invuln:0,walk:0,fireCooldown:0,down:false};
const weapons=[
 {name:"PISTOL M9",mag:12,ammo:12,reserve:48,damage:34,rate:260,reload:1100,spread:.045,pellets:1},
 {name:"SHOTGUN",mag:6,ammo:6,reserve:24,damage:22,rate:700,reload:1500,spread:.28,pellets:7},
 {name:"RIFLE M4",mag:30,ammo:30,reserve:90,damage:24,rate:105,reload:1700,spread:.065,pellets:1}
];
let weaponIndex=0,lastShot=0,reloading=false,reloadTimer=0,gameStarted=false,soundOn=true,audio=null;
let keys={},mouse={x:vw/2,y:vh/2,down:false},joy={x:0,y:0},camera={x:0,y:0};
let zombies=[],pickups=[],bullets=[],particles=[],missionIndex=0,dayTime=0,toastTimer=0,worldMapOpen=false,storyOpen=false,storyChapter=0,storyLine=0,gameComplete=false;
const missions=[
 {name:"Pos Darurat Barat",x:1050,y:720,desc:"Cari radio darurat di pesisir barat."},
 {name:"Desa Akar",x:3050,y:500,desc:"Periksa rumah-rumah dan cari catatan warga."},
 {name:"Laboratorium Rawa",x:5500,y:1250,desc:"Temukan sampel antivirus di laboratorium."},
 {name:"Pangkalan Garuda",x:5500,y:3600,desc:"Aktifkan pemancar militer."},
 {name:"Mercusuar Tanjung",x:3100,y:4200,desc:"Nyalakan mercusuar untuk memberi sinyal."},
 {name:"Dermaga Evakuasi",x:450,y:3600,desc:"Bertahan dan capai dermaga evakuasi."}
];
const regions=[
 {x:0,y:0,w:1800,h:1100,c:"#344b38",name:"PESISIR BARAT"},
 {x:1800,y:0,w:2600,h:1100,c:"#263e2d",name:"HUTAN PINUS"},
 {x:4400,y:0,w:1800,h:1500,c:"#394535",name:"RAWA BERKABUT"},
 {x:0,y:1100,w:2100,h:1900,c:"#30432f",name:"DATARAN RERUNTUHAN"},
 {x:2100,y:1100,w:2200,h:1900,c:"#3a4b35",name:"LEMBAH TENGAH"},
 {x:4300,y:1500,w:1900,h:1600,c:"#2b4432",name:"HUTAN TIMUR"},
 {x:0,y:3000,w:1900,h:1600,c:"#344637",name:"TELUK SELATAN"},
 {x:1900,y:3000,w:4300,h:1600,c:"#354536",name:"PEGUNUNGAN SELATAN"}
];
let obstacles=[],decor=[];
function rand(a,b){return a+Math.random()*(b-a)}
function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
function initWorld(){
 for(let i=0;i<260;i++){let x=rand(120,W-120),y=rand(120,H-120);decor.push({x,y,r:rand(8,23),type:Math.random()<.75?"tree":"rock"})}
 for(let i=0;i<75;i++){let x=rand(160,W-160),y=rand(160,H-160);obstacles.push({x,y,r:rand(25,48),type:Math.random()<.7?"tree":"wreck"})}
 for(let i=0;i<38;i++){let x=rand(180,W-180),y=rand(180,H-180);zombies.push(makeZombie(x,y))}
 for(let i=0;i<65;i++){let x=rand(150,W-150),y=rand(150,H-150);let r=Math.random();pickups.push({x,y,type:r<.35?"ammo":r<.57?"food":r<.78?"water":r<.9?"medkit":"scrap",taken:false})}
}
function makeZombie(x,y){
 const roll=Math.random(),type=roll<.16?"runner":roll<.29?"brute":"walker";
 return{x,y,r:type==="brute"?21:type==="runner"?13:16,hp:type==="brute"?150:type==="runner"?48:82,speed:type==="brute"?rand(.38,.55):type==="runner"?rand(1.25,1.65):rand(.58,.9),attack:0,stun:0,dead:false,phase:rand(0,6),walk:rand(0,6),type,skin:["#78806a","#92917a","#626d5c","#a18b76"][Math.floor(Math.random()*4)],shirt:["#4d5143","#5b3e3b","#394b46","#6b5548"][Math.floor(Math.random()*4)],pants:["#333a32","#4a4038","#3b4140"][Math.floor(Math.random()*3)],blood:rand(.2,1)}
}
initWorld();
function initAudio(){if(!soundOn)return;try{audio=audio||new (window.AudioContext||window.webkitAudioContext)();if(audio.state==="suspended")audio.resume()}catch(e){}}
function tone(freq,duration,type="sine",volume=.04,slide=0){if(!soundOn)return;initAudio();if(!audio)return;let o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(freq,audio.currentTime);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,freq+slide),audio.currentTime+duration);g.gain.setValueAtTime(volume,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+duration)}
function noise(duration=.12,volume=.05,filter=900){if(!soundOn)return;initAudio();if(!audio)return;let n=Math.floor(audio.sampleRate*duration),buf=audio.createBuffer(1,n,audio.sampleRate),data=buf.getChannelData(0);for(let i=0;i<n;i++)data[i]=(Math.random()*2-1)*(1-i/n);let src=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain();src.buffer=buf;f.type="lowpass";f.frequency.value=filter;g.gain.value=volume;src.connect(f);f.connect(g);g.connect(audio.destination);src.start()}
function soundShot(){let w=weaponIndex;if(w===0){noise(.09,.13,1700);tone(105,.12,"sawtooth",.06,-55)}else if(w===1){noise(.22,.22,1000);tone(75,.2,"sawtooth",.09,-45)}else{noise(.07,.12,2100);tone(135,.08,"square",.035,-70)}}
function showToast(msg){let el=document.getElementById("toast");el.textContent=msg;el.classList.add("show");toastTimer=150}
function currentWeapon(){return weapons[weaponIndex]}
function setWeapon(i){if(i<0||i>=weapons.length)return;weaponIndex=i;reloading=false;updateHud();document.querySelectorAll(".slot[data-weapon]").forEach(b=>b.classList.toggle("active",+b.dataset.weapon===i));tone(420,.06,"sine",.025)}
function reload(){let w=currentWeapon();if(reloading||w.ammo===w.mag||w.reserve<=0)return showToast("AMUNISI TIDAK CUKUP / MAGAZEN PENUH");reloading=true;reloadTimer=w.reload;showToast("MENGISI ULANG...");tone(250,.08,"triangle",.04)}
function shoot(){let now=performance.now(),w=currentWeapon();if(reloading||now-lastShot<w.rate)return;if(w.ammo<=0){tone(180,.05,"square",.025);showToast("KOSONG! TEKAN R");return}lastShot=now;w.ammo--;soundShot();let base=Math.atan2(mouse.y-vh/2,mouse.x-vw/2);player.angle=base;
 for(let i=0;i<w.pellets;i++){let a=base+rand(-w.spread,w.spread),range=weaponIndex===1?360:weaponIndex===2?850:600;bullets.push({x:player.x+Math.cos(a)*22,y:player.y+Math.sin(a)*22,vx:Math.cos(a)*13,vy:Math.sin(a)*13,life:range/13,damage:w.damage,hit:[]})}
 for(let i=0;i<5;i++)particles.push({x:player.x+Math.cos(base)*25,y:player.y+Math.sin(base)*25,vx:rand(-2,2)+Math.cos(base)*2,vy:rand(-2,2)+Math.sin(base)*2,life:12,color:"#f3d68a",size:rand(2,5)});
 updateHud()
}
function useMedkit(){if(player.medkits<=0||player.hp>=100)return showToast("MEDKIT TIDAK TERSEDIA");player.medkits--;player.hp=Math.min(100,player.hp+45);tone(620,.2,"sine",.04,180);showToast("PERTOLONGAN PERTAMA +45");updateHud()}
function collect(){
 if(partner.down&&dist(player,partner)<85){partner.hp=45;partner.down=false;showToast("MBUL MENOLONG LILA! LILA KEMBALI");tone(520,.2,"sine",.05);updateHud();return}
 let near=pickups.find(p=>!p.taken&&dist(player,p)<55);if(!near){showToast("TIDAK ADA ITEM DI DEKATMU");return}near.taken=true;
 if(near.type==="ammo"){weapons[0].reserve+=12;weapons[1].reserve+=4;weapons[2].reserve+=30;showToast("AMUNISI DITEMUKAN")}
 if(near.type==="food"){player.stamina=Math.min(100,player.stamina+30);showToast("MAKANAN + STAMINA")}
 if(near.type==="water"){player.stamina=Math.min(100,player.stamina+20);showToast("AIR BERSIH DITEMUKAN")}
 if(near.type==="medkit"){player.medkits++;showToast("MEDKIT +1")}
 if(near.type==="scrap"){weapons[2].reserve+=8;showToast("KOMPONEN DAN PELURU DITEMUKAN")}
 tone(760,.08,"sine",.035);updateHud()
}
function updateHud(){let w=currentWeapon(),activeMission=missions[Math.min(missionIndex,missions.length-1)];document.getElementById("healthBar").style.width=player.hp+"%";document.getElementById("healthNum").textContent=Math.ceil(player.hp);document.getElementById("staminaBar").style.width=player.stamina+"%";document.getElementById("staminaNum").textContent=Math.ceil(player.stamina);document.getElementById("weaponName").textContent=w.name;document.getElementById("ammoNow").textContent=w.ammo;document.getElementById("ammoReserve").textContent=w.reserve;document.getElementById("medkitCount").textContent=player.medkits;document.getElementById("missionText").textContent=missionIndex>=missions.length?"EVAKUASI SELESAI":activeMission.name;document.getElementById("objectiveText").textContent=missionIndex>=missions.length?"Mbul dan Lila berhasil menyelesaikan perjalanan.":activeMission.desc;
 const lp=document.getElementById("lilaHealthBar"),ln=document.getElementById("lilaHealthNum");
 if(lp)lp.style.width=Math.max(0,partner.hp)+"%";if(ln)ln.textContent=Math.ceil(Math.max(0,partner.hp));
}
function update(dt){
 if(storyOpen||gameComplete)return;
 dayTime+=dt*.000035;document.getElementById("clock").textContent=String(6+Math.floor(dayTime*24)%24).padStart(2,"0")+":"+String(Math.floor(dayTime*1440)%60).padStart(2,"0");
 let dx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0)+joy.x,dy=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0)+joy.y;let mag=Math.hypot(dx,dy)||1;dx/=mag;dy/=mag;
 let sprint=keys.shift&&player.stamina>0;if(sprint){player.stamina=Math.max(0,player.stamina-.045*dt); }else player.stamina=Math.min(100,player.stamina+.018*dt);
 let speed=player.speed*(sprint?1.55:1);player.x=Math.max(25,Math.min(W-25,player.x+dx*speed*dt/16.67));player.y=Math.max(25,Math.min(H-25,player.y+dy*speed*dt/16.67));
 if(Math.hypot(dx,dy)>.05)player.walk+=dt*.012;
 camera.x=Math.max(0,Math.min(W-vw,player.x-vw/2));camera.y=Math.max(0,Math.min(H-vh,player.y-vh/2));
 player.angle=Math.atan2(mouse.y-vh/2,mouse.x-vw/2);
 if(reloading){reloadTimer-=dt;if(reloadTimer<=0){let w=currentWeapon(),need=w.mag-w.ammo,take=Math.min(need,w.reserve);w.ammo+=take;w.reserve-=take;reloading=false;tone(520,.07,"triangle",.04);showToast("ISI ULANG SELESAI");updateHud()}}
 if(player.invuln>0)player.invuln-=dt;
 // Lila mengikuti Mbul dengan jarak aman dan mencari posisi di sisi belakang.
 let followX=player.x-Math.cos(player.angle)*62+Math.cos(player.angle+Math.PI/2)*24;
 let followY=player.y-Math.sin(player.angle)*62+Math.sin(player.angle+Math.PI/2)*24;
 if(!partner.down){
   let pd=Math.hypot(followX-partner.x,followY-partner.y);
   if(pd>10){let a=Math.atan2(followY-partner.y,followX-partner.x),v=Math.min(partner.speed*(pd>180?1.8:1),pd/Math.max(1,dt/16.67));partner.x+=Math.cos(a)*v*dt/16.67;partner.y+=Math.sin(a)*v*dt/16.67;partner.walk+=dt*.012}
   partner.x=Math.max(25,Math.min(W-25,partner.x));partner.y=Math.max(25,Math.min(H-25,partner.y));
 }
 for(let z of zombies){if(z.dead)continue;
   z.walk+=dt*.009;
   if(z.stun>0){z.stun-=dt;continue;}
   let dp=dist(z,player),dl=partner.down?999:dist(z,partner),target=dl<dp?partner:player,d=Math.min(dp,dl);
   if(d<650){let a=Math.atan2(target.y-z.y,target.x-z.x);z.x+=Math.cos(a)*z.speed*dt/16.67;z.y+=Math.sin(a)*z.speed*dt/16.67;
     if(d<38&&z.attack<=0&&target.invuln<=0){target.hp=Math.max(0,target.hp-9);target.invuln=850;z.attack=900;tone(65,.18,"sawtooth",.08,-30);noise(.12,.08,500);
       if(target===player)showToast("MBUL DISERANG! LILA MELINDUNGI!");else{showToast("LILA TERLUKA! DEKATI DAN TEKAN E UNTUK MENOLONG");if(partner.hp<=0){partner.down=true;showToast("LILA TUMBANG! TEKAN E DI DEKATNYA");}}
       updateHud();
     }
   }else{z.phase+=dt*.001;z.x+=Math.sin(z.phase)*.2;z.y+=Math.cos(z.phase)*.2}
   if(z.attack>0)z.attack-=dt
 }
 // Lila menembak zombie terdekat secara otomatis.
 if(!partner.down){
   partner.fireCooldown-=dt;
   let target=zombies.filter(z=>!z.dead&&dist(z,partner)<430).sort((a,b)=>dist(a,partner)-dist(b,partner))[0];
   if(target){partner.angle=Math.atan2(target.y-partner.y,target.x-partner.x);
     if(partner.fireCooldown<=0){target.hp-=15;target.stun=120;partner.fireCooldown=850;noise(.045,.035,1400);
       particles.push({x:partner.x+Math.cos(partner.angle)*22,y:partner.y+Math.sin(partner.angle)*22,vx:rand(-1,1),vy:rand(-1,1),life:8,color:"#f2d68b",size:3});
       if(target.hp<=0){target.dead=true;for(let i=0;i<5;i++)particles.push({x:target.x,y:target.y,vx:rand(-2,2),vy:rand(-2,2),life:22,color:"#813f35",size:rand(2,5)})}
     }
   }
 }
 if(player.invuln>0)player.invuln-=dt;if(partner.invuln>0)partner.invuln-=dt;
 for(let b of bullets){b.x+=b.vx*dt/16.67;b.y+=b.vy*dt/16.67;b.life-=dt/16.67;for(let z of zombies){if(z.dead||b.hit.includes(z))continue;if(Math.hypot(z.x-b.x,z.y-b.y)<z.r+4){z.hp-=b.damage;b.hit.push(z);z.stun=100;if(z.hp<=0){z.dead=true;tone(90,.16,"sawtooth",.04,-40);for(let i=0;i<7;i++)particles.push({x:z.x,y:z.y,vx:rand(-2,2),vy:rand(-2,2),life:24,color:"#813f35",size:rand(2,5)})}break}}}
 bullets=bullets.filter(b=>b.life>0);for(let p of particles){p.x+=p.vx;p.y+=p.vy;p.life--}particles=particles.filter(p=>p.life>0);
 if(missionIndex<missions.length&&dist(player,missions[missionIndex])<85){
   const completed=missionIndex;missionIndex++;
   showStory(completed+1);
   updateHud();
 }
 if(toastTimer>0&&--toastTimer===0)document.getElementById("toast").classList.remove("show");
 if(player.hp<=0){player.hp=0;document.getElementById("startScreen").style.display="grid";document.querySelector(".start-card h1").innerHTML="YOU ARE<br><span>INFECTED</span>";document.querySelector(".intro").textContent="Kamu telah tumbang. Muat ulang halaman untuk mencoba lagi.";document.getElementById("startBtn").textContent="MUAT ULANG";gameStarted=false}
}
function drawWorld(){
 ctx.clearRect(0,0,vw,vh);ctx.save();ctx.translate(-camera.x,-camera.y);
 for(let r of regions){ctx.fillStyle=r.c;ctx.fillRect(r.x,r.y,r.w,r.h);ctx.fillStyle="#d2d4a008";for(let i=0;i<100;i++){let x=r.x+(i*137%r.w),y=r.y+(i*239%r.h);ctx.fillRect(x,y,2,2)}}
 // winding roads
 ctx.strokeStyle="#9b9a7855";ctx.lineWidth=42;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(450,420);ctx.bezierCurveTo(1500,900,1700,250,3050,500);ctx.bezierCurveTo(4200,650,4400,950,5500,1250);ctx.bezierCurveTo(5900,2300,5100,2800,5500,3600);ctx.bezierCurveTo(4300,4100,4000,4300,3100,4200);ctx.bezierCurveTo(1800,3900,1400,3700,450,3600);ctx.stroke();
 ctx.strokeStyle="#3a4032";ctx.lineWidth=3;ctx.stroke();
 // shoreline and structures
 for(let d of decor){if(d.x<camera.x-50||d.x>camera.x+vw+50||d.y<camera.y-50||d.y>camera.y+vh+50)continue;drawTree(d)}
 for(let o of obstacles){if(o.x<camera.x-70||o.x>camera.x+vw+70||o.y<camera.y-70||o.y>camera.y+vh+70)continue;ctx.fillStyle=o.type==="tree"?"#18291d":"#4a5145";ctx.beginPath();ctx.arc(o.x,o.y,o.r,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#81906b55";ctx.stroke()}
 // mission marker
 if(missionIndex<missions.length){let m=missions[missionIndex];ctx.strokeStyle="#e4d779";ctx.lineWidth=3;ctx.beginPath();ctx.arc(m.x,m.y,27+Math.sin(performance.now()/250)*5,0,Math.PI*2);ctx.stroke();ctx.fillStyle="#f0df82";ctx.font="bold 13px Arial";ctx.fillText("TUJUAN",m.x-27,m.y-40);}
 for(let p of pickups){if(p.taken||p.x<camera.x-30||p.x>camera.x+vw+30||p.y<camera.y-30||p.y>camera.y+vh+30)continue;let colors={ammo:"#d4c66c",food:"#83b96f",water:"#73b7d0",medkit:"#d76d61",scrap:"#b0a68a"};ctx.fillStyle=colors[p.type];ctx.fillRect(p.x-7,p.y-7,14,14);ctx.strokeStyle="#111";ctx.strokeRect(p.x-7,p.y-7,14,14)}
 for(let b of bullets){ctx.fillStyle="#f4df9a";ctx.beginPath();ctx.arc(b.x,b.y,3,0,7);ctx.fill()}
 for(let z of zombies){if(z.dead||z.x<camera.x-40||z.x>camera.x+vw+40||z.y<camera.y-40||z.y>camera.y+vh+40)continue;drawZombie(z)}
 for(let p of particles){ctx.globalAlpha=Math.max(0,p.life/24);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,p.size,0,7);ctx.fill();ctx.globalAlpha=1}
 drawCharacter(partner,"LILA");drawCharacter(player,"MBUL");ctx.restore();
 // dark horror tint, brighter around player
 let darkness=ctx.createRadialGradient(vw/2,vh/2,100,vw/2,vh/2,Math.max(vw,vh)*.75);darkness.addColorStop(0,"#06100a00");darkness.addColorStop(1,"#030805b8");ctx.fillStyle=darkness;ctx.fillRect(0,0,vw,vh);
 let night=(Math.sin(dayTime*Math.PI*2)-.15)*.10;if(night>0){ctx.fillStyle=`rgba(4,10,20,${night})`;ctx.fillRect(0,0,vw,vh)}
}
function drawTree(d){ctx.fillStyle="#18271d";ctx.beginPath();ctx.arc(d.x+4,d.y+7,d.r,0,7);ctx.fill();ctx.fillStyle=d.type==="tree"?"#496047":"#68705d";ctx.beginPath();ctx.arc(d.x,d.y,d.r*.8,0,7);ctx.fill();ctx.fillStyle="#87906a55";ctx.beginPath();ctx.arc(d.x-d.r*.25,d.y-d.r*.3,d.r*.25,0,7);ctx.fill()}
function drawZombie(z){
 ctx.save();ctx.translate(z.x,z.y);ctx.rotate(Math.atan2(player.y-z.y,player.x-z.x));
 const swing=Math.sin(z.walk)*(z.type==="runner"?5:2.5),scale=z.type==="brute"?1.22:z.type==="runner"?.88:1;
 ctx.scale(scale,scale);
 // Ground shadow and dragging legs
 ctx.fillStyle="#080b08a8";ctx.beginPath();ctx.ellipse(1,9,18,22,0,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle=z.pants;ctx.lineWidth=7;ctx.lineCap="round";ctx.beginPath();ctx.moveTo(-6,8);ctx.lineTo(-9+swing,22);ctx.moveTo(6,8);ctx.lineTo(9-swing,22);ctx.stroke();
 ctx.strokeStyle="#25251f";ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-9+swing,21);ctx.lineTo(-14+swing,24);ctx.moveTo(9-swing,21);ctx.lineTo(14-swing,24);ctx.stroke();
 // Torn human torso, jacket and exposed wounds
 ctx.fillStyle=z.shirt;ctx.beginPath();ctx.ellipse(0,2,12,17,.08,0,Math.PI*2);ctx.fill();
 ctx.fillStyle="#22251e";ctx.fillRect(-9,-2,5,11);ctx.fillRect(5,3,5,9);
 ctx.fillStyle="#6f2925";ctx.beginPath();ctx.ellipse(-5,2,3,5,-.3,0,Math.PI*2);ctx.fill();ctx.beginPath();ctx.arc(5,8,2.5,0,Math.PI*2);ctx.fill();
 // Reaching, uneven arms
 ctx.strokeStyle=z.skin;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-9,-7);ctx.lineTo(-17,-12+swing);ctx.lineTo(-22,-7+swing);ctx.moveTo(9,-7);ctx.lineTo(17,-15-swing);ctx.lineTo(22,-11-swing);ctx.stroke();
 ctx.strokeStyle="#3c3029";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-22,-7+swing);ctx.lineTo(-25,-4+swing);ctx.moveTo(22,-11-swing);ctx.lineTo(25,-8-swing);ctx.stroke();
 // Neck and decomposed face
 ctx.fillStyle=z.skin;ctx.fillRect(-4,-15,8,8);ctx.beginPath();ctx.ellipse(0,-20,9,10,.1,0,Math.PI*2);ctx.fill();
 ctx.fillStyle="#29241e";ctx.beginPath();ctx.arc(-3,-22,2,0,Math.PI*2);ctx.arc(4,-22,2,0,Math.PI*2);ctx.fill();
 ctx.fillStyle="#c94d3f";ctx.beginPath();ctx.arc(-3,-22,1,0,Math.PI*2);ctx.arc(4,-22,1,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle="#351b19";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-3,-15);ctx.lineTo(3,-14);ctx.stroke();
 ctx.fillStyle="#292820";ctx.beginPath();ctx.arc(-1,-27,8,Math.PI,Math.PI*2);ctx.fill();ctx.fillRect(-8,-25,4,7);
 if(z.type==="runner"){ctx.strokeStyle="#a94a3d";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-7,-10);ctx.lineTo(-13,-14);ctx.stroke()}
 if(z.type==="brute"){ctx.fillStyle="#5d342d";ctx.fillRect(-12,-4,5,10);ctx.fillRect(7,-10,5,13)}
 ctx.restore();
}
function drawCharacter(ch,name){
 if(name==="LILA"&&ch.down){
   ctx.save();ctx.translate(ch.x,ch.y);ctx.rotate(-.45);ctx.fillStyle="#29352c";ctx.beginPath();ctx.ellipse(0,5,20,11,0,0,Math.PI*2);ctx.fill();
   ctx.fillStyle="#c7a58c";ctx.beginPath();ctx.arc(13,-2,8,0,Math.PI*2);ctx.fill();ctx.restore();return;
 }
 ctx.save();ctx.translate(ch.x,ch.y);ctx.rotate(ch.angle);
 const moving=Math.sin(ch.walk)*3.2;
 // shadow and legs
 ctx.fillStyle="#080d0a99";ctx.beginPath();ctx.ellipse(0,8,19,14,0,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle=name==="MBUL"?"#252d27":"#29242a";ctx.lineWidth=6;ctx.lineCap="round";
 ctx.beginPath();ctx.moveTo(-6,7);ctx.lineTo(-8+moving,18);ctx.moveTo(6,7);ctx.lineTo(8-moving,18);ctx.stroke();
 // boots
 ctx.strokeStyle="#111713";ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(-8+moving,18);ctx.lineTo(-12+moving,21);ctx.moveTo(8-moving,18);ctx.lineTo(12-moving,21);ctx.stroke();
 // backpack
 ctx.fillStyle=name==="MBUL"?"#665b3d":"#57465a";ctx.beginPath();ctx.roundRect(-13,-5,9,17,3);ctx.fill();
 // torso / jacket
 ctx.fillStyle=name==="MBUL"?"#53684b":"#76566a";ctx.beginPath();ctx.roundRect(-10,-9,20,23,6);ctx.fill();
 ctx.fillStyle=name==="MBUL"?"#83906a":"#a27a91";ctx.fillRect(-2,-7,4,17);
 // arms
 ctx.strokeStyle=name==="MBUL"?"#53684b":"#76566a";ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-8,-5);ctx.lineTo(-14,4);ctx.moveTo(8,-5);ctx.lineTo(14,3);ctx.stroke();
 // neck and human face
 ctx.fillStyle="#bd9275";ctx.fillRect(-3,-14,6,7);
 ctx.fillStyle="#d5ad8d";ctx.beginPath();ctx.arc(0,-19,8,0,Math.PI*2);ctx.fill();
 // hair
 ctx.fillStyle=name==="MBUL"?"#29231f":"#29202a";ctx.beginPath();ctx.arc(0,-21,8,Math.PI,Math.PI*2);ctx.fill();ctx.fillRect(-8,-22,4,7);
 if(name==="LILA"){ctx.fillRect(-9,-21,3,15);ctx.fillRect(6,-21,3,15)}
 // weapon held forward
 ctx.fillStyle="#252b27";ctx.fillRect(8,-5,18,5);ctx.fillStyle="#9da18a";ctx.fillRect(23,-4,8,2);
 ctx.restore();
 // nameplate and partner health bar
 ctx.save();ctx.font="bold 10px Arial";ctx.textAlign="center";ctx.fillStyle=name==="MBUL"?"#e6e8d4":"#e8b9d3";ctx.fillText(name,ch.x,ch.y-34);
 if(name==="LILA"){ctx.fillStyle="#271b20";ctx.fillRect(ch.x-17,ch.y-29,34,4);ctx.fillStyle="#d77b9f";ctx.fillRect(ch.x-17,ch.y-29,34*Math.max(0,ch.hp)/100,4)}
 if(ch.invuln>0){ctx.strokeStyle="#e18b86";ctx.lineWidth=2;ctx.beginPath();ctx.arc(ch.x,ch.y,26,0,Math.PI*2);ctx.stroke()}
 ctx.restore();
}
function drawMini(){mctx.clearRect(0,0,180,132);mctx.fillStyle="#263b2c";mctx.fillRect(0,0,180,132);for(let r of regions){mctx.fillStyle=r.c;mctx.fillRect(r.x/W*180,r.y/H*132,r.w/W*180,r.h/H*132)}for(let z of zombies){if(!z.dead){mctx.fillStyle="#d46a55";mctx.fillRect(z.x/W*180-1,z.y/H*132-1,3,3)}}if(missionIndex<missions.length){let m=missions[missionIndex];mctx.fillStyle="#f3df7c";mctx.beginPath();mctx.arc(m.x/W*180,m.y/H*132,4,0,7);mctx.fill();}mctx.fillStyle="#f3f3e8";mctx.beginPath();mctx.arc(player.x/W*180,player.y/H*132,3,0,7);mctx.fill();mctx.fillStyle="#e6a9c7";mctx.beginPath();mctx.arc(partner.x/W*180,partner.y/H*132,3,0,7);mctx.fill();mctx.strokeStyle="#b7c18a";mctx.strokeRect(camera.x/W*180,camera.y/H*132,vw/W*180,vh/H*132)}
function drawFullMap(){mapCtx.fillStyle="#17271d";mapCtx.fillRect(0,0,900,620);for(let r of regions){mapCtx.fillStyle=r.c;mapCtx.fillRect(r.x/W*900,r.y/H*620,r.w/W*900,r.h/H*620);mapCtx.fillStyle="#d5d5a0";mapCtx.font="bold 12px Arial";mapCtx.fillText(r.name,r.x/W*900+15,r.y/H*620+24)}mapCtx.strokeStyle="#a5a080";mapCtx.lineWidth=8;mapCtx.beginPath();mapCtx.moveTo(450/W*900,420/H*620);mapCtx.bezierCurveTo(1500/W*900,900/H*620,1700/W*900,250/H*620,3050/W*900,500/H*620);mapCtx.bezierCurveTo(4200/W*900,650/H*620,4400/W*900,950/H*620,5500/W*900,1250/H*620);mapCtx.bezierCurveTo(5900/W*900,2300/H*620,5100/W*900,2800/H*620,5500/W*900,3600/H*620);mapCtx.bezierCurveTo(4300/W*900,4100/H*620,4000/W*900,4300/H*620,3100/W*900,4200/H*620);mapCtx.bezierCurveTo(1800/W*900,3900/H*620,1400/W*900,3700/H*620,450/W*900,3600/H*620);mapCtx.stroke();missions.forEach((m,i)=>{mapCtx.fillStyle=i===missionIndex?"#f6e27d":"#d0d4bd";mapCtx.beginPath();mapCtx.arc(m.x/W*900,m.y/H*620,i===missionIndex?9:6,0,7);mapCtx.fill();mapCtx.fillStyle="#fff";mapCtx.font="11px Arial";mapCtx.fillText((i+1)+". "+m.name,m.x/W*900+10,m.y/H*620-10)});mapCtx.fillStyle="#fff";mapCtx.beginPath();mapCtx.arc(player.x/W*900,player.y/H*620,6,0,7);mapCtx.fill();
 mapCtx.fillStyle="#e7a8c6";mapCtx.beginPath();mapCtx.arc(partner.x/W*900,partner.y/H*620,5,0,7);mapCtx.fill()}
const storyChapters=[
 {title:"PROLOG — MALAM KETIKA SEMUANYA BERUBAH",lines:[
  ["MBUL","Lila! Bangun! Sirene itu... ada yang menyerang kota!"],["LILA","Apa yang terjadi? Kenapa semua orang berlari?"],["MBUL","Kita harus keluar dari pulau ini. Tetap dekat denganku, jangan sampai terpisah."],["LILA","Aku ikut. Kita cari radio atau siapa pun yang masih hidup."]]},
 {title:"BAB 1 — SINYAL DARI PESISIR BARAT",lines:[
  ["LILA","Radio ini masih menyala, tapi sinyalnya lemah."],["MBUL","Ada suara seseorang. Katanya, desa di utara punya catatan tentang awal wabah."],["LILA","Kalau begitu kita ke sana. Tapi lihat... mereka bukan orang sakit biasa."]]},
 {title:"BAB 2 — DESA YANG TERKUNCI",lines:[
  ["MBUL","Pintu-pintunya dikunci dari luar. Sepertinya warga mencoba menahan sesuatu di dalam."],["LILA","Aku menemukan jurnal. Mereka menyebut fasilitas penelitian di rawa."],["MBUL","Kita cari laboratorium itu. Mungkin ada jawaban dan obatnya."]]},
 {title:"BAB 3 — RAHASIA LABORATORIUM",lines:[
  ["LILA","Sampel ini bisa jadi kunci antivirus. Tapi mereka melakukan eksperimen pada manusia..."],["MBUL","Kita tidak bisa mengubah masa lalu. Kita hanya bisa menghentikan wabah ini."],["LILA","Aku dengar suara dari lorong. Mbul, bersiaplah!"]]},
 {title:"BAB 4 — PANGGILAN TERAKHIR",lines:[
  ["MBUL","Pangkalan ini kosong. Hanya ada pesan bahwa evakuasi dipindahkan ke mercusuar."],["LILA","Mereka meninggalkan kendaraan dan persediaan. Ambil yang kita perlukan."],["MBUL","Kita sudah sejauh ini. Aku tidak akan meninggalkanmu, Lila."]]},
 {title:"BAB 5 — CAHAYA DI TENGAH KABUT",lines:[
  ["LILA","Mercusuar menyala! Kalau ada kapal, mereka akan melihat sinyal kita."],["MBUL","Tapi gerombolan itu menuju ke sini. Kita harus membuka jalan ke dermaga."],["LILA","Aku di belakangmu. Jangan berhenti!"]]},
 {title:"EPILOG — KITA SELAMAT BERSAMA",lines:[
  ["MBUL","Kapal itu melihat sinyal kita. Kita berhasil, Lila."],["LILA","Kita kehilangan banyak hal... tapi kita masih bersama."],["MBUL","Perjalanan ini belum tentu berakhir. Selama kita bersama, kita masih punya harapan."],["NARATOR","Mbul dan Lila meninggalkan pulau terinfeksi. Di kejauhan, lampu kota lain mulai padam..."]]} 
];
function showStory(chapter){storyChapter=Math.max(0,Math.min(chapter,storyChapters.length-1));storyLine=0;storyOpen=true;renderStory()}
function renderStory(){const chapter=storyChapters[storyChapter],line=chapter.lines[storyLine];document.getElementById("storyChapter").textContent=chapter.title;document.getElementById("storySpeaker").textContent=line[0];document.getElementById("storyText").textContent=line[1];document.getElementById("storyNext").textContent=storyLine===chapter.lines.length-1?(storyChapter===storyChapters.length-1?"TAMAT":"LANJUTKAN PERJALANAN"):"LANJUT";document.getElementById("storyPanel").classList.remove("hidden")}
function advanceStory(){const chapter=storyChapters[storyChapter];if(storyLine<chapter.lines.length-1){storyLine++;renderStory();return}document.getElementById("storyPanel").classList.add("hidden");storyOpen=false;if(storyChapter===storyChapters.length-1){gameComplete=true;document.getElementById("startScreen").style.display="grid";document.querySelector(".start-card h1").innerHTML="SURVIVAL<br><span>COMPLETE</span>";document.querySelector(".intro").textContent="Mbul dan Lila berhasil keluar dari pulau. Terima kasih sudah memainkan perjalanan mereka.";document.getElementById("startBtn").textContent="MAIN LAGI";gameStarted=false;return}if(storyChapter===0)showToast("BAB 1 DIMULAI — CARI SINYAL RADIO");else showToast("TUJUAN BARU TERSEDIA — IKUTI PENANDA KUNING")}
let last=performance.now();function loop(now){let dt=Math.min(40,now-last);last=now;if(gameStarted){update(dt);drawWorld();drawMini();if(worldMapOpen)drawFullMap()}requestAnimationFrame(loop)}requestAnimationFrame(loop);
function start(){initAudio();document.getElementById("startScreen").style.display="none";gameStarted=true;showToast("BERTAHAN HIDUP. LINDUNGI LILA.");updateHud();if(missionIndex===0&&dayTime===0)showStory(0)}
document.getElementById("startBtn").addEventListener("click",()=>{if(gameComplete||(!gameStarted&&player.hp<=0))location.reload();start()});
document.getElementById("storyNext").addEventListener("click",advanceStory);
document.getElementById("soundBtn").addEventListener("click",e=>{soundOn=!soundOn;e.target.textContent="SUARA: "+(soundOn?"AKTIF":"NONAKTIF");if(soundOn)initAudio()});
addEventListener("keydown",e=>{let k=e.key.toLowerCase();keys[k]=true;if(k>="1"&&k<="3")setWeapon(+k-1);if(k==="r")reload();if(k==="e")collect();if(k==="h")useMedkit();if(k==="m"){worldMapOpen=!worldMapOpen;document.getElementById("bigMap").classList.toggle("hidden",!worldMapOpen)}if(k===" "){e.preventDefault();shoot()}});
addEventListener("keyup",e=>keys[e.key.toLowerCase()]=false);
canvas.addEventListener("mousemove",e=>{mouse.x=e.clientX;mouse.y=e.clientY});
canvas.addEventListener("mousedown",e=>{if(e.button===0){mouse.down=true;shoot()}});
addEventListener("mouseup",()=>mouse.down=false);
canvas.addEventListener("touchstart",e=>{let t=e.touches[0];mouse.x=t.clientX;mouse.y=t.clientY},{passive:true});
document.querySelectorAll(".slot[data-weapon]").forEach(b=>b.addEventListener("click",()=>setWeapon(+b.dataset.weapon)));
document.getElementById("medkitBtn").addEventListener("click",useMedkit);
document.getElementById("closeMap").addEventListener("click",()=>{worldMapOpen=false;document.getElementById("bigMap").classList.add("hidden")});
document.getElementById("mobileFire").addEventListener("touchstart",e=>{e.preventDefault();shoot()},{passive:false});
document.getElementById("mobileReload").addEventListener("click",reload);
document.getElementById("mobileUse").addEventListener("click",collect);
const stick=document.getElementById("stick"),knob=document.getElementById("stickKnob");let stickOn=false;
function stickMove(e){let r=stick.getBoundingClientRect(),t=e.touches?e.touches[0]:e,x=t.clientX-(r.left+r.width/2),y=t.clientY-(r.top+r.height/2),len=Math.hypot(x,y),max=35;if(len>max){x=x/len*max;y=y/len*max}joy.x=x/max;joy.y=y/max;knob.style.transform=`translate(${x}px,${y}px)`}
stick.addEventListener("touchstart",e=>{stickOn=true;stickMove(e);e.preventDefault()},{passive:false});stick.addEventListener("touchmove",e=>{if(stickOn)stickMove(e);e.preventDefault()},{passive:false});stick.addEventListener("touchend",()=>{stickOn=false;joy.x=joy.y=0;knob.style.transform="translate(0,0)"});
updateHud();
})();