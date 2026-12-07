(()=>{
'use strict';
const canvas=document.querySelector('#game'),ctx=canvas.getContext('2d');
const mini=document.querySelector('#minimap'),mctx=mini.getContext('2d'),mapCanvas=document.querySelector('#mapcanvas'),mapctx=mapCanvas.getContext('2d');
let W=0,H=0,dpr=1;
function resize(){const r=canvas.getBoundingClientRect();W=r.width;H=r.height;dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.max(1,W*dpr);canvas.height=Math.max(1,H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
addEventListener('resize',resize);resize();
const world={w:6200,h:4600};
const player={x:520,y:2350,r:14,hp:100,hunger:100,thirst:100,wood:0,stone:0,food:3,water:3,dir:0,attack:0};
let keys={},joy={x:0,y:0},resources=[],zombies=[],pickups=[],buildings=[],particles=[],time=0,day=1,toastTimer=0,gameOver=false,won=false;
const rand=(a,b)=>a+Math.random()*(b-a),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const regions=[
 {name:'Pesisir Barat',x:0,y:1750,w:1500,h:1450,color:'#315342'},
 {name:'Hutan Pinus',x:0,y:0,w:2600,h:1700,color:'#24452f'},
 {name:'Dataran Reruntuhan',x:1500,y:0,w:2600,h:1800,color:'#596047'},
 {name:'Rawa Berkabut',x:4000,y:0,w:2200,h:1900,color:'#294c4c'},
 {name:'Hutan Timur',x:4100,y:1900,w:2100,h:1500,color:'#315039'},
 {name:'Pegunungan Selatan',x:2200,y:3000,w:2500,h:1600,color:'#5b5c52'},
 {name:'Teluk Selatan',x:0,y:3200,w:2200,h:1400,color:'#315b6a'},
 {name:'Lembah Tengah',x:1500,y:1800,w:2800,h:1500,color:'#3e5938'}
];
const missions=[
 {name:'1. Sinyal dari Pesisir',desc:'Temukan pos darurat di pantai barat laut. Cari tahu siapa yang mengirim sinyal.',x:650,y:1050,place:'Pos Darurat Barat'},
 {name:'2. Desa yang Hilang',desc:'Pergi ke desa tua di utara. Periksa radio di menara desa.',x:2700,y:420,place:'Desa Akar'},
 {name:'3. Laboratorium Rawa',desc:'Seberangi rawa di timur laut dan cari sampel obat di laboratorium.',x:5480,y:900,place:'Laboratorium Rawa'},
 {name:'4. Menara Militer',desc:'Jelajahi pangkalan tenggara. Aktifkan pemancar untuk menghubungi kapal penyelamat.',x:5550,y:3200,place:'Pangkalan Garuda'},
 {name:'5. Mercusuar Selatan',desc:'Pergi ke mercusuar. Nyalakan lampu sebagai tanda lokasi aman.',x:3050,y:4100,place:'Mercusuar Tanjung'},
 {name:'6. Evakuasi Pulau',desc:'Ikuti garis pantai menuju dermaga barat daya. Bertahan sampai tim penyelamat tiba.',x:520,y:3900,place:'Dermaga Evakuasi'}
];
let missionIndex=0;
const landmarks=[
 {x:650,y:1050,name:'POS DARURAT',type:'camp'},
 {x:2700,y:420,name:'DESA AKAR',type:'village'},
 {x:5480,y:900,name:'LAB Rawa',type:'lab'},
 {x:5550,y:3200,name:'PANGKALAN GARUDA',type:'base'},
 {x:3050,y:4100,name:'MERCUSUAR',type:'lighthouse'},
 {x:520,y:3900,name:'DERMAGA EVAKUASI',type:'dock'}
];
function say(s){const t=document.querySelector('#toast');t.textContent=s;t.style.opacity=1;toastTimer=3}
function updateUI(){
 document.querySelector('#hp').textContent='❤ '+Math.ceil(player.hp);
 document.querySelector('#food').textContent='🍖 '+Math.ceil(player.hunger);
 document.querySelector('#water').textContent='💧 '+Math.ceil(player.thirst);
 document.querySelector('#day').textContent='☀ DAY '+day;
 document.querySelector('#bag').textContent='🪵 '+player.wood+' · 🪨 '+player.stone+' · 🍎 '+player.food+' · 💧 '+player.water;
 const q=missions[missionIndex];
 document.querySelector('#mission-title').textContent=won?'MISI SELESAI':q.name;
 document.querySelector('#mission-text').textContent=won?'Kamu berhasil mengelilingi pulau dan mencapai titik evakuasi.':q.desc;
 document.querySelector('#mission-distance').textContent=won?'SURVIVOR RESCUED':`Jarak tujuan: ${Math.round(dist(player,q))} m`;
}
function regionAt(x,y){return regions.find(r=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h)||regions[7]}
function nearest(list,max){let best=null,bd=max;for(const o of list){const d=dist(player,o);if(d<bd){bd=d;best=o}}return best}
function generateWorld(){
 // Dense but navigable resource placement; keep landmarks clear.
 for(let i=0;i<560;i++){let x=rand(90,world.w-90),y=rand(90,world.h-90);if(landmarks.some(p=>Math.hypot(p.x-x,p.y-y)<180))continue;const type=Math.random()<.62?'tree':'rock';resources.push({x,y,type,hp:type==='tree'?3:2})}
 for(let i=0;i<130;i++){let x=rand(80,world.w-80),y=rand(80,world.h-80);if(landmarks.some(p=>Math.hypot(p.x-x,p.y-y)<100))continue;pickups.push({x,y,type:Math.random()<.5?'food':'water'})}
 for(let i=0;i<48;i++){let x=rand(100,world.w-100),y=rand(100,world.h-100);if(Math.hypot(x-player.x,y-player.y)<500)continue;zombies.push({x,y,hp:3,attack:rand(0,1),speed:rand(35,53)})}
}
generateWorld();
function interact(){
 const q=missions[missionIndex];if(!q||won)return;
 if(dist(player,q)>125){const r=nearest(resources,58);if(r){if(r.type==='tree')player.wood++;else player.stone++;r.hp--;if(r.hp<=0)resources.splice(resources.indexOf(r),1);say(r.type==='tree'?'Kayu dikumpulkan +1':'Batu dikumpulkan +1');updateUI();return}
 const p=nearest(pickups,55);if(p){player[p.type]++;pickups.splice(pickups.indexOf(p),1);say(p.type==='food'?'Makanan ditemukan +1':'Air ditemukan +1');updateUI();return}
 say('Tujuan misi masih '+Math.round(dist(player,q))+' meter. Ikuti penanda ◆ di peta.');return}
 const completed=missions[missionIndex];say('LOKASI DITEMUKAN: '+completed.place+' — '+storyText(missionIndex));
 missionIndex++;
 if(missionIndex>=missions.length){won=true;say('EVAKUASI BERHASIL! Kamu telah mengelilingi seluruh pulau.');}
 updateUI();
}
function storyText(i){return [
 'Catatan penyintas: kapal penelitian karam. Sinyal radio meminta bantuan dari sisi lain pulau.',
 'Radio desa menyebut wabah bermula dari fasilitas riset di rawa timur.',
 'Sampel obat ditemukan. Catatan lab menyebut pemancar militer masih dapat digunakan.',
 'Pemancar aktif! Kapal penyelamat menerima koordinat, tetapi membutuhkan tanda cahaya dari selatan.',
 'Mercusuar menyala. Tim penyelamat mengirim pesan: menuju dermaga di pantai barat daya.',
 'Kapal penyelamat tiba. Kamu berhasil bertahan hidup dan menyelesaikan ekspedisi.'
][i]}
function attack(){if(player.attack>0||gameOver||won)return;player.attack=.34;let target=null,bd=67;for(const z of zombies){let d=dist(player,z);if(d<bd){bd=d;target=z}}if(target){target.hp--;particles.push({x:target.x,y:target.y,life:.45,text:'-1'});if(target.hp<=0){zombies.splice(zombies.indexOf(target),1);say('Zombie dikalahkan')}else say('Serangan mengenai zombie')}else say('Tidak ada zombie dalam jangkauan')}
function eat(){if(player.food<=0){say('Makanan habis. Cari persediaan.');return}player.food--;player.hunger=Math.min(100,player.hunger+35);updateUI()}
function drink(){if(player.water<=0){say('Air habis. Cari persediaan.');return}player.water--;player.thirst=Math.min(100,player.thirst+40);updateUI()}
function craft(){if(player.wood<4||player.stone<2){say('Api unggun membutuhkan 4 kayu + 2 batu.');return}player.wood-=4;player.stone-=2;buildings.push({x:player.x+Math.cos(player.dir)*38,y:player.y+Math.sin(player.dir)*38,type:'fire'});say('Api unggun dibuat.');updateUI()}
function build(){if(player.wood<8||player.stone<2){say('Shelter membutuhkan 8 kayu + 2 batu.');return}player.wood-=8;player.stone-=2;buildings.push({x:player.x+Math.cos(player.dir)*55,y:player.y+Math.sin(player.dir)*55,type:'shelter'});say('Shelter berhasil dibangun.');updateUI()}
function toggleMap(){document.querySelector('#worldmap').classList.toggle('open');drawWorldMap()}
addEventListener('keydown',e=>{const k=e.key.toLowerCase();keys[k]=true;if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();if(e.repeat)return;if(k==='e')interact();if(k==='f')eat();if(k==='g')drink();if(k==='c')craft();if(k==='b')build();if(k===' ')attack();if(k==='m')toggleMap()});
addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
canvas.addEventListener('mousemove',e=>{const r=canvas.getBoundingClientRect();player.dir=Math.atan2(e.clientY-r.top-H/2,e.clientX-r.left-W/2)});
canvas.addEventListener('click',attack);
document.querySelector('#collect').onclick=interact;document.querySelector('#attack').onclick=attack;document.querySelector('#eat').onclick=eat;document.querySelector('#drink').onclick=drink;document.querySelector('#craft').onclick=craft;document.querySelector('#build').onclick=build;document.querySelector('#mapbutton').onclick=toggleMap;document.querySelector('#closemap').onclick=toggleMap;
let stick=document.querySelector('#stick'),nub=document.querySelector('#nub');
stick.addEventListener('pointerdown',e=>{stick.setPointerCapture(e.pointerId);moveJoy(e)});
stick.addEventListener('pointermove',e=>{if(e.buttons)moveJoy(e)});
stick.addEventListener('pointerup',()=>{joy={x:0,y:0};nub.style.transform='translate(0,0)'});
function moveJoy(e){const r=stick.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),len=Math.hypot(dx,dy),m=Math.min(38,len),a=Math.atan2(dy,dx);joy={x:Math.cos(a)*m/38,y:Math.sin(a)*m/38};nub.style.transform=`translate(${joy.x*38}px,${joy.y*38}px)`}
document.querySelector('#look').addEventListener('pointermove',e=>{if(e.buttons){const r=canvas.getBoundingClientRect();player.dir=Math.atan2(e.clientY-r.top-H/2,e.clientX-r.left-W/2)}});
function camera(){return{x:clamp(player.x-W/2,0,world.w-W),y:clamp(player.y-H/2,0,world.h-H)}}
function circle(c,x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
function drawTerrain(c,offsetX,offsetY,scale,viewW,viewH){
 c.fillStyle='#29432e';c.fillRect(0,0,viewW,viewH);
 for(const r of regions){c.fillStyle=r.color;c.fillRect((r.x-offsetX)*scale,(r.y-offsetY)*scale,r.w*scale,r.h*scale)}
 // coastline lakes and winding river
 c.fillStyle='#285c72';c.beginPath();c.ellipse((5000-offsetX)*scale,(2300-offsetY)*scale,470*scale,310*scale,.25,0,Math.PI*2);c.fill();
 c.strokeStyle='#39718a';c.lineWidth=95*scale;c.beginPath();c.moveTo((1100-offsetX)*scale,(1700-offsetY)*scale);c.bezierCurveTo((1700-offsetX)*scale,(2100-offsetY)*scale,(1900-offsetX)*scale,(2700-offsetY)*scale,(2800-offsetX)*scale,(2900-offsetY)*scale);c.bezierCurveTo((3500-offsetX)*scale,(3100-offsetY)*scale,(3700-offsetX)*scale,(3600-offsetY)*scale,(4300-offsetX)*scale,(3900-offsetY)*scale);c.stroke();
 // trails connecting the expedition checkpoints
 c.strokeStyle='#b9a77a';c.lineWidth=Math.max(2,17*scale);c.setLineDash([24*scale,18*scale]);c.beginPath();c.moveTo((520-offsetX)*scale,(2350-offsetY)*scale);for(const p of missions)c.lineTo((p.x-offsetX)*scale,(p.y-offsetY)*scale);c.stroke();c.setLineDash([]);
}
function drawLandmark(c,p,scale,ox,oy){const x=(p.x-ox)*scale,y=(p.y-oy)*scale;c.save();c.translate(x,y);c.fillStyle='#17241b';c.strokeStyle='#d4d6b0';c.lineWidth=Math.max(1,2*scale);
 if(p.type==='camp'){c.fillStyle='#a16d3f';c.fillRect(-22*scale,-13*scale,44*scale,26*scale);c.beginPath();c.moveTo(-27*scale,-13*scale);c.lineTo(0,-35*scale);c.lineTo(27*scale,-13*scale);c.fill()}
 else if(p.type==='village'){c.fillStyle='#a98b58';for(let i=0;i<3;i++){c.fillRect((-28+i*22)*scale,-14*scale,17*scale,28*scale)}}
 else if(p.type==='lab'){c.fillStyle='#93b6a2';c.fillRect(-27*scale,-22*scale,54*scale,44*scale);c.fillStyle='#b9e5e8';c.fillRect(-16*scale,-12*scale,12*scale,12*scale)}
 else if(p.type==='base'){c.fillStyle='#78858a';c.fillRect(-28*scale,-20*scale,56*scale,40*scale);c.fillStyle='#c2b17c';c.fillRect(-5*scale,-35*scale,10*scale,15*scale)}
 else if(p.type==='lighthouse'){c.fillStyle='#e4e2c8';c.fillRect(-10*scale,-34*scale,20*scale,68*scale);c.fillStyle='#d25e43';c.fillRect(-12*scale,-36*scale,24*scale,10*scale)}
 else {c.fillStyle='#8b6843';c.fillRect(-35*scale,-8*scale,70*scale,16*scale);c.fillRect(-25*scale,-25*scale,8*scale,42*scale);c.fillRect(17*scale,-25*scale,8*scale,42*scale)}
 c.restore();
}
function drawWorldMap(){
 const c=mapctx,s=Math.min(mapCanvas.width/world.w,mapCanvas.height/world.h),ox=(mapCanvas.width-world.w*s)/2,oy=(mapCanvas.height-world.h*s)/2;
 c.clearRect(0,0,mapCanvas.width,mapCanvas.height);c.save();c.translate(ox,oy);drawTerrain(c,0,0,s,world.w*s,world.h*s);
 for(const p of landmarks)drawLandmark(c,p,s,0,0);
 c.strokeStyle='#d6d8a0';c.lineWidth=5;c.setLineDash([12,9]);c.beginPath();c.moveTo(520,2350);for(const p of missions)c.lineTo(p.x,p.y);c.stroke();c.setLineDash([]);
 const q=missions[missionIndex];if(q){circle(c,q.x,q.y,23,'#ffe26c');circle(c,q.x,q.y,11,'#d64f3f')}
 circle(c,player.x,player.y,22,'#f6f6e9');circle(c,player.x,player.y,12,'#5d9b68');
 c.restore();
}
function drawMini(){
 const s=Math.min(mini.width/world.w,mini.height/world.h),ox=(mini.width-world.w*s)/2,oy=(mini.height-world.h*s)/2;
 mctx.clearRect(0,0,mini.width,mini.height);mctx.save();mctx.translate(ox,oy);drawTerrain(mctx,0,0,s,world.w*s,world.h*s);
 for(const p of landmarks)circle(mctx,p.x*s,p.y*s,3.5,'#d4d2a7');
 const q=missions[missionIndex];if(q)circle(mctx,q.x*s,q.y*s,6,'#ffd84e');
 circle(mctx,player.x*s,player.y*s,5,'#fff');mctx.restore();
}
function draw(){
 const cam=camera();ctx.clearRect(0,0,W,H);ctx.save();ctx.translate(-cam.x,-cam.y);
 drawTerrain(ctx,0,0,1,world.w,world.h);
 // biome decorations
 for(let i=0;i<regions.length;i++){const r=regions[i];ctx.fillStyle='#e6edcf';ctx.font='bold 34px system-ui';ctx.fillText(r.name,r.x+70,r.y+100)}
 // water shore / terrain decoration
 for(let i=0;i<resources.length;i++){const r=resources[i];if(r.x<cam.x-40||r.x>cam.x+W+40||r.y<cam.y-40||r.y>cam.y+H+40)continue;
  if(r.type==='tree'){circle(ctx,r.x,r.y+7,10,'#563d25');circle(ctx,r.x,r.y,20,'#173e27');circle(ctx,r.x-8,r.y-8,10,'#32613b')}
  else{circle(ctx,r.x,r.y,14,'#68756d');circle(ctx,r.x-4,r.y-5,7,'#87918a')}
 }
 for(const p of pickups){if(Math.abs(p.x-player.x)>W+200||Math.abs(p.y-player.y)>H+200)continue;circle(ctx,p.x,p.y,9,p.type==='food'?'#d97735':'#42a6dc');circle(ctx,p.x-2,p.y-2,3,'#fff6d9')}
 for(const p of landmarks){drawLandmark(ctx,p,1,0,0);ctx.fillStyle='#f1f0d5';ctx.font='bold 12px system-ui';ctx.fillText(p.name,p.x-45,p.y+52)}
 for(const b of buildings){if(b.type==='fire'){circle(ctx,b.x,b.y,13,'#6d4525');circle(ctx,b.x,b.y-5,8,'#ff8c24');circle(ctx,b.x,b.y-8,4,'#ffe27a')}else{ctx.fillStyle='#76502f';ctx.fillRect(b.x-22,b.y-16,44,32);ctx.fillStyle='#3d2c20';ctx.beginPath();ctx.moveTo(b.x-28,b.y-16);ctx.lineTo(b.x,b.y-38);ctx.lineTo(b.x+28,b.y-16);ctx.fill()}}
 for(const z of zombies){if(Math.abs(z.x-player.x)>W+100||Math.abs(z.y-player.y)>H+100)continue;circle(ctx,z.x,z.y,13,'#a34c42');circle(ctx,z.x-4,z.y-3,2,'#f7dfc1');circle(ctx,z.x+4,z.y-3,2,'#f7dfc1')}
 const q=missions[missionIndex];if(q){ctx.strokeStyle='#ffe26c';ctx.lineWidth=3;ctx.setLineDash([10,8]);ctx.beginPath();ctx.arc(q.x,q.y,48,0,Math.PI*2);ctx.stroke();ctx.setLineDash([])}
 circle(ctx,player.x,player.y,14,'#d2d7c0');circle(ctx,player.x,player.y,8,'#536e4c');ctx.strokeStyle='#f2f3d8';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(player.x,player.y);ctx.lineTo(player.x+Math.cos(player.dir)*25,player.y+Math.sin(player.dir)*25);ctx.stroke();
 if(player.attack>0){ctx.strokeStyle='#ffe8a6';ctx.lineWidth=4;ctx.beginPath();ctx.arc(player.x,player.y,43,player.dir-.65,player.dir+.65);ctx.stroke()}
 for(const p of particles){ctx.fillStyle='#fff';ctx.font='bold 14px sans-serif';ctx.fillText(p.text,p.x,p.y-p.life*40)}
 ctx.restore();
 const night=(Math.sin(time*.045)+1)/2;ctx.fillStyle='rgba(8,16,28,'+(night*.2)+')';ctx.fillRect(0,0,W,H);
 ctx.fillStyle='#dce9cb';ctx.font='11px system-ui';ctx.fillText(regionAt(player.x,player.y).name+'  /  '+Math.floor(player.x)+', '+Math.floor(player.y),12,H-12);
 drawMini();
}
let last=performance.now(),uiClock=0;
function loop(now){const dt=Math.min((now-last)/1000,.04);last=now;if(!gameOver&&!won){
 time+=dt;let vx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0)+joy.x,vy=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0)+joy.y;const len=Math.hypot(vx,vy)||1;
 player.x=clamp(player.x+vx/len*205*dt,24,world.w-24);player.y=clamp(player.y+vy/len*205*dt,24,world.h-24);
 player.hunger=Math.max(0,player.hunger-dt*.19);player.thirst=Math.max(0,player.thirst-dt*.29);if(player.hunger===0||player.thirst===0)player.hp=Math.max(0,player.hp-dt*2.5);player.attack=Math.max(0,player.attack-dt);
 for(const z of zombies){const d=dist(player,z);if(d<440){const a=Math.atan2(player.y-z.y,player.x-z.x);if(d>25){z.x+=Math.cos(a)*z.speed*dt;z.y+=Math.sin(a)*z.speed*dt}else{z.attack-=dt;if(z.attack<=0){player.hp=Math.max(0,player.hp-7);z.attack=1.15}}}}
 for(const p of particles)p.life-=dt;particles=particles.filter(p=>p.life>0);
 if(time>0&&Math.floor(time/100)+1>day){day=Math.floor(time/100)+1;say('Hari baru dimulai. Tetap bertahan!')}
 if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)document.querySelector('#toast').style.opacity=0}
 if(player.hp<=0){gameOver=true;say('KAMU TUMBANG — muat ulang halaman untuk mencoba lagi')}
 uiClock+=dt;if(uiClock>.25){updateUI();uiClock=0}
 }
 draw();requestAnimationFrame(loop)
}
updateUI();requestAnimationFrame(loop);
})();