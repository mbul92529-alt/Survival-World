(async () => {
'use strict';
let THREE;
const threeSources=[
  'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js',
  'https://unpkg.com/three@0.170.0/build/three.module.js',
  'https://esm.sh/three@0.170.0'
];
let threeLoadError=null;
for(const source of threeSources){
  try{THREE=await import(source);break}
  catch(err){threeLoadError=err;console.warn('Three.js CDN gagal:',source,err)}
}
if(!THREE){
  const label=document.getElementById('loadingLabel');
  if(label){label.textContent='GAGAL MEMUAT ENGINE 3D. Periksa koneksi internet.';label.classList.remove('hidden')}
  throw threeLoadError||new Error('Three.js tidak tersedia');
}
const $ = (id) => document.getElementById(id);
const canvasHost = $('gameCanvas');
const loadingLabel = $('loadingLabel');

let renderer, scene, camera, clock;
let gameStarted = false, paused = false, storyOpen = false, gameOver = false, completed = false;
let player, lila, playerRig, lilaRig;
let zombies = [], zombieMeshes = [], pickups = [], obstacles = [];
let keys = Object.create(null), pointerLocked = false, firing = false;
let yaw = 0, pitch = 0.12, stamina = 100, medkits = 1, missionIndex = 0;
let weaponIndex = 0, lastShot = 0, reloading = false, reloadTimer = 0;
let toastTimer = 0, daySeconds = 0, interactTarget = null;
let audioCtx = null;
const raycaster = new THREE.Raycaster();
const aimPoint = new THREE.Vector2(0, 0);
const tempV = new THREE.Vector3();
const WORLD = 150;
const weapons = [
  {name:'M9 SERVICE PISTOL',mag:12,ammo:12,reserve:48,damage:38,rate:.34,reload:1.15,range:48},
  {name:'TACTICAL SHOTGUN',mag:6,ammo:6,reserve:24,damage:17,rate:.85,reload:1.55,range:23},
  {name:'M4 ASSAULT RIFLE',mag:30,ammo:30,reserve:90,damage:23,rate:.105,reload:1.65,range:68}
];
const missions = [
  {name:'POS RADIO DARURAT',hint:'Temukan pos radio di pesisir barat dan kirim sinyal SOS.',pos:new THREE.Vector3(-49,0,-42),chapter:0},
  {name:'DESA AKAR',hint:'Masuki desa dan cari jurnal penelitian yang tertinggal.',pos:new THREE.Vector3(-12,0,-10),chapter:1},
  {name:'LABORATORIUM RAWA',hint:'Temukan fasilitas penelitian di balik rawa. Waspadai mutasi.',pos:new THREE.Vector3(43,0,-31),chapter:2},
  {name:'PANGKALAN GARUDA',hint:'Aktifkan pemancar militer di pangkalan timur.',pos:new THREE.Vector3(47,0,30),chapter:3},
  {name:'MERCUSUAR TANJUNG',hint:'Nyalakan mercusuar untuk memberi tanda pada kapal evakuasi.',pos:new THREE.Vector3(-2,0,49),chapter:4},
  {name:'DERMAGA EVAKUASI',hint:'Bertahan hidup dan capai dermaga di pesisir selatan.',pos:new THREE.Vector3(-49,0,43),chapter:5}
];
const chapters = [
 {title:'PROLOG · MALAM KETIKA SEMUANYA BERUBAH',lines:[['MBUL','Lila! Bangun! Sirene itu... ada yang menyerang kota!'],['LILA','Apa yang terjadi? Kenapa semua orang berlari?'],['MBUL','Kita harus keluar dari pulau ini. Tetap dekat denganku. Jangan sampai terpisah.'],['LILA','Aku ikut. Kita cari radio atau siapa pun yang masih hidup.']]},
 {title:'BAB 1 · SINYAL DARI PESISIR BARAT',lines:[['LILA','Radio ini masih menyala, tapi sinyalnya lemah.'],['MBUL','Ada suara seseorang. Katanya desa di tengah pulau menyimpan catatan awal wabah.'],['LILA','Kalau begitu kita ke sana. Tapi Mbul... mereka bukan orang sakit biasa.']]},
 {title:'BAB 2 · DESA YANG TERKUNCI',lines:[['MBUL','Pintu-pintunya dikunci dari luar. Sepertinya warga mencoba menahan sesuatu di dalam.'],['LILA','Aku menemukan jurnal. Mereka menyebut fasilitas penelitian di rawa.'],['MBUL','Kita cari laboratorium itu. Mungkin ada jawaban dan obatnya.']]},
 {title:'BAB 3 · RAHASIA LABORATORIUM',lines:[['LILA','Sampel ini bisa jadi kunci antivirus. Tapi mereka melakukan eksperimen pada manusia...'],['MBUL','Kita tidak bisa mengubah masa lalu. Kita hanya bisa menghentikan wabah ini.'],['LILA','Ada sesuatu yang besar bergerak di lorong. Mbul, bersiaplah!']]},
 {title:'BAB 4 · PANGGILAN TERAKHIR',lines:[['MBUL','Pangkalan ini kosong. Pesan terakhir menyebut evakuasi dipindahkan ke mercusuar.'],['LILA','Mereka meninggalkan persediaan. Ambil yang kita perlukan.'],['MBUL','Kita sudah sejauh ini. Aku tidak akan meninggalkanmu, Lila.']]},
 {title:'BAB 5 · CAHAYA DI TENGAH KABUT',lines:[['LILA','Mercusuar menyala! Kalau ada kapal, mereka akan melihat sinyal kita.'],['MBUL','Gerombolan itu menuju ke sini. Kita harus membuka jalan ke dermaga.'],['LILA','Aku di belakangmu. Jangan berhenti!']]},
 {title:'EPILOG · KITA SELAMAT BERSAMA',lines:[['MBUL','Kapal itu melihat sinyal kita. Kita berhasil, Lila.'],['LILA','Kita kehilangan banyak hal... tapi kita masih bersama.'],['MBUL','Selama kita bersama, kita masih punya harapan.'],['NARATOR','Mbul dan Lila meninggalkan pulau terinfeksi. Namun di kejauhan, lampu kota lain mulai padam...'] ]}
];
let storyChapter = 0, storyLine = 0;

function rand(a,b){return a + Math.random()*(b-a)}
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
function distXZ(a,b){return Math.hypot(a.position.x-b.position.x,a.position.z-b.position.z)}
function mat(color,roughness=.85,metalness=0){return new THREE.MeshStandardMaterial({color,roughness,metalness})}
function mesh(geometry,material,parent,x=0,y=0,z=0){const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m}

function makeGroundTexture(){
  const c=document.createElement('canvas');c.width=512;c.height=512;const g=c.getContext('2d');
  g.fillStyle='#354537';g.fillRect(0,0,512,512);
  for(let i=0;i<9000;i++){const x=Math.random()*512,y=Math.random()*512,r=Math.random()*2+0.3;g.fillStyle=Math.random()>.5?'rgba(155,164,112,.12)':'rgba(5,18,10,.16)';g.fillRect(x,y,r,r)}
  for(let i=0;i<120;i++){g.strokeStyle='rgba(16,27,17,.13)';g.lineWidth=1;g.beginPath();g.arc(rand(0,512),rand(0,512),rand(3,20),0,Math.PI*2);g.stroke()}
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(5,5);t.colorSpace=THREE.SRGBColorSpace;return t;
}
function createHumanoid(kind='mbul'){
  const root=new THREE.Group();
  const isLila=kind==='lila',isZombie=kind.startsWith('zombie');
  const skin=mat(isZombie?0x777968:(isLila?0xb98770:0xc08f73));
  const jacket=mat(isZombie?0x49483e:(isLila?0x5e4655:0x435443));
  const pants=mat(isZombie?0x343630:0x303a35);
  const boots=mat(0x171c19,.95);
  const hair=mat(isLila?0x241e20:0x211d19);
  const cloth=mat(isZombie?0x514b40:(isLila?0x887080:0x64734e));
  const torso=mesh(new THREE.CapsuleGeometry(.34,.55,4,8),jacket,root,0,1.27,0);torso.scale.set(1,1,0.72);
  const pelvis=mesh(new THREE.BoxGeometry(.43,.25,.32),pants,root,0,.83,0);
  const head=mesh(new THREE.SphereGeometry(.22,12,10),skin,root,0,1.92,0);head.scale.set(.86,1.08,.9);
  mesh(new THREE.BoxGeometry(.23,.08,.24),hair,root,0,2.09,-.015);
  if(isLila){mesh(new THREE.BoxGeometry(.075,.35,.12),hair,root,-.19,1.91,-.015);mesh(new THREE.BoxGeometry(.075,.35,.12),hair,root,.19,1.91,-.015)}
  else if(!isZombie){mesh(new THREE.BoxGeometry(.35,.09,.26),mat(0x252c25),root,0,2.12,0)}
  // face details
  const eyeMat=mat(isZombie?0x9e3029:0x201b18,.4);
  mesh(new THREE.SphereGeometry(.025,6,6),eyeMat,root,-.075,1.96,.19);mesh(new THREE.SphereGeometry(.025,6,6),eyeMat,root,.075,1.96,.19);
  // backpack
  if(!isZombie){mesh(new THREE.BoxGeometry(.43,.52,.22),mat(isLila?0x4d3945:0x55513a),root,0,1.32,-.27)}
  // shoulder and arm pivots
  const armL=new THREE.Group();armL.position.set(-.39,1.52,0);root.add(armL);mesh(new THREE.CapsuleGeometry(.105,.42,3,7),jacket,armL,0,-.27,0);mesh(new THREE.SphereGeometry(.105,8,7),skin,armL,0,-.55,.01);
  const armR=new THREE.Group();armR.position.set(.39,1.52,0);root.add(armR);mesh(new THREE.CapsuleGeometry(.105,.42,3,7),jacket,armR,0,-.27,0);mesh(new THREE.SphereGeometry(.105,8,7),skin,armR,0,-.55,.01);
  // legs with pivots
  const legL=new THREE.Group();legL.position.set(-.16,.79,0);root.add(legL);mesh(new THREE.CapsuleGeometry(.13,.42,3,7),pants,legL,0,-.27,0);mesh(new THREE.BoxGeometry(.24,.12,.38),boots,legL,0,-.56,.08);
  const legR=new THREE.Group();legR.position.set(.16,.79,0);root.add(legR);mesh(new THREE.CapsuleGeometry(.13,.42,3,7),pants,legR,0,-.27,0);mesh(new THREE.BoxGeometry(.24,.12,.38),boots,legR,0,-.56,.08);
  // held firearm
  const gun=new THREE.Group();gun.position.set(.37,1.34,.3);root.add(gun);mesh(new THREE.BoxGeometry(.12,.13,.46),mat(0x202724,.4,.65),gun,0,0,.06);mesh(new THREE.CylinderGeometry(.025,.025,.33,8),mat(0x111614,.35,.7),gun,0,.02,.35).rotation.x=Math.PI/2;mesh(new THREE.BoxGeometry(.09,.2,.11),mat(0x252a27),gun,0,-.13,.03);
  armR.rotation.x=-.9;armR.rotation.y=-.1;armL.rotation.x=-.6;
  return {root,parts:{torso,pelvis,head,armL,armR,legL,legR,gun},walk:0,kind};
}

function createZombie(type='walker',x=0,z=0){
  const rig=createHumanoid('zombie');const root=rig.root;root.position.set(x,0,z);root.rotation.y=rand(-Math.PI,Math.PI);
  const cfg=type==='brute'?{hp:260,speed:1.25,damage:24,scale:1.28}:(type==='runner'?{hp:75,speed:3.25,damage:12,scale:.91}:{hp:125,speed:1.8,damage:15,scale:1});
  root.scale.setScalar(cfg.scale);
  // weathered wounds, torn cloth and infected patches
  const woundMat=mat(0x542a26,.95);mesh(new THREE.SphereGeometry(.09,7,6),woundMat,root,-.22,1.42,.12).scale.set(1.3,.6,.35);mesh(new THREE.SphereGeometry(.065,7,6),woundMat,root,.17,1.85,.13);
  const eye=mat(0xb83d31,.3,0);mesh(new THREE.SphereGeometry(.032,6,6),eye,root,-.075,1.97,.18);mesh(new THREE.SphereGeometry(.032,6,6),eye,root,.075,1.97,.18);
  if(type==='brute'){const growth=mat(0x4b5543);mesh(new THREE.DodecahedronGeometry(.32,0),growth,root,.36,1.45,-.02);mesh(new THREE.DodecahedronGeometry(.22,0),growth,root,-.35,1.12,.05)}
  const z={type,rig,root,hp:cfg.hp,maxHp:cfg.hp,speed:cfg.speed,damage:cfg.damage,attackCD:rand(.2,.8),hitFlash:0,dead:false,phase:rand(0,6),aggro:false};root.userData.zombie=z;
  root.traverse(o=>{if(o.isMesh){o.userData.zombie=z;zombieMeshes.push(o)}});
  scene.add(root);zombies.push(z);return z;
}

function createTree(x,z,scale=1){const g=new THREE.Group();g.position.set(x,0,z);const trunk=mesh(new THREE.CylinderGeometry(.18*scale,.28*scale,2.4*scale,7),mat(0x4a4030),g,0,1.2*scale,0);trunk.castShadow=true;const foliage=mat(0x263d2c);for(let i=0;i<3;i++){const c=mesh(new THREE.ConeGeometry((1.15-i*.18)*scale,2.1*scale,7),foliage,g,0,(2.35+i*.65)*scale,0);c.rotation.y=i*.6}scene.add(g);obstacles.push({x,z,r:1.0*scale,tree:true});}
function createRock(x,z,scale=1){const g=new THREE.Group();g.position.set(x,0,z);const r=mesh(new THREE.DodecahedronGeometry(.8*scale,0),mat(0x53584c),g,0,.48*scale,0);r.scale.set(1.2,.7,.9);scene.add(g);obstacles.push({x,z,r:1*scale,tree:false});}
function createBuilding(x,z,w,d,color=0x4a4c43){const g=new THREE.Group();g.position.set(x,0,z);const wall=mat(color),roof=mat(0x242923),glass=mat(0x182521,.25,.3);mesh(new THREE.BoxGeometry(w,3.5,d),wall,g,0,1.75,0);mesh(new THREE.BoxGeometry(w+0.5,.35,d+0.5),roof,g,0,3.55,0);for(let side of [-1,1]){mesh(new THREE.BoxGeometry(.8,1.15,.06),glass,g,side*w*.27,2.15,d/2+.035);mesh(new THREE.BoxGeometry(.8,1.15,.06),glass,g,side*w*.27,2.15,-d/2-.035)}mesh(new THREE.BoxGeometry(1.15,2.15,.1),mat(0x272c26),g,0,1.08,d/2+.06);scene.add(g);return g;}
function createSupply(x,z,type='ammo'){const g=new THREE.Group();g.position.set(x,0,z);mesh(new THREE.BoxGeometry(.85,.55,.65),mat(0x62634a),g,0,.35,0);mesh(new THREE.BoxGeometry(.9,.08,.7),mat(0x292f27),g,0,.66,0);mesh(new THREE.BoxGeometry(.12,.12,.72),mat(0xb9b878),g,0,.68,0);scene.add(g);const light=new THREE.PointLight(0xc5d17b,1.2,4);light.position.y=1.1;g.add(light);pickups.push({group:g,x,z,type,taken:false});}
function buildWorld(){
  scene=new THREE.Scene();scene.background=new THREE.Color(0x8a9888);scene.fog=new THREE.FogExp2(0x758477,.0125);
  const hemi=new THREE.HemisphereLight(0xc5d2cb,0x273328,1.45);scene.add(hemi);
  const sun=new THREE.DirectionalLight(0xffe4bc,2.3);sun.position.set(-35,65,-25);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-85;sun.shadow.camera.right=85;sun.shadow.camera.top=85;sun.shadow.camera.bottom=-85;sun.shadow.bias=-.0003;scene.add(sun);
  const ground=mesh(new THREE.PlaneGeometry(WORLD,WORLD),new THREE.MeshStandardMaterial({map:makeGroundTexture(),roughness:1}),scene,0,-.08,0);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;
  // Road ribbon and worn paths
  const roadMat=mat(0x4a4a3c,1);const road1=mesh(new THREE.PlaneGeometry(16,130),roadMat,scene,-22,.005,0);road1.rotation.x=-Math.PI/2;road1.rotation.z=.16;
  const road2=mesh(new THREE.PlaneGeometry(120,12),roadMat,scene,5,.006,13);road2.rotation.x=-Math.PI/2;road2.rotation.z=-.12;
  // puddles / wet patches
  for(let i=0;i<28;i++){const p=mesh(new THREE.CircleGeometry(rand(1,3),16),new THREE.MeshStandardMaterial({color:0x273b37,roughness:.2,metalness:.25,transparent:true,opacity:.55}),scene,rand(-68,68),.008,rand(-68,68));p.rotation.x=-Math.PI/2}
  // central abandoned village and landmarks
  createBuilding(-12,-10,10,8,0x55564b);createBuilding(-1,-15,8,7,0x464c43);createBuilding(-18,-1,7,8,0x4b5046);
  createBuilding(43,-31,13,10,0x4b514b);createBuilding(48,30,13,10,0x55564a);createBuilding(-2,49,8,7,0x5b5141);createBuilding(-49,43,11,8,0x55564b);
  // radio mast
  const mast=new THREE.Group();mast.position.set(-49,0,-42);for(let i=0;i<3;i++){const pole=mesh(new THREE.CylinderGeometry(.07,.1,9,7),mat(0x343c36),mast,(i-1)*1.2,4.5,0);pole.rotation.z=(i-1)*.14}mesh(new THREE.BoxGeometry(5,.18,.18),mat(0x404b43),mast,0,7,0);const red=new THREE.PointLight(0xd15c4d,2,12);red.position.set(0,8,0);mast.add(red);scene.add(mast);
  // military barricades
  for(let i=0;i<5;i++){const b=mesh(new THREE.BoxGeometry(3,.85,.65),mat(0x77715a),scene,43+i*2,0.42,28);b.rotation.y=.2*i}
  // lighthouse
  const tower=mesh(new THREE.CylinderGeometry(1.8,2.5,13,10),mat(0x8c8976),scene,-2,6.5,49);mesh(new THREE.CylinderGeometry(2.1,2.1,.8,10),mat(0x343b35),scene,-2,13.2,49);const lamp=new THREE.PointLight(0xe7d99b,3,32);lamp.position.set(-2,13.8,49);scene.add(lamp);
  // dock piers
  for(let i=0;i<6;i++){mesh(new THREE.BoxGeometry(1.2,.8,7),mat(0x574a38),scene,-49,0.3,40+i*2)}
  // forests: sparse near player start, dense around island perimeter
  for(let i=0;i<170;i++){let x=rand(-72,72),z=rand(-72,72);if(Math.hypot(x+49,z+42)<12||Math.hypot(x+12,z+10)<10||Math.hypot(x-43,z+31)<14||Math.hypot(x-47,z-30)<13||Math.hypot(x+2,z-49)<12||Math.hypot(x+49,z-43)<12)continue;createTree(x,z,rand(.7,1.35))}
  for(let i=0;i<30;i++)createRock(rand(-68,68),rand(-68,68),rand(.6,1.5));
  // objective markers
  missions.forEach((m,i)=>{const marker=new THREE.Group();marker.visible=i===0;marker.position.copy(m.pos);const ring=mesh(new THREE.TorusGeometry(1.8,.075,8,36),new THREE.MeshBasicMaterial({color:0xe0d47d}),marker,0,.1,0);ring.rotation.x=Math.PI/2;const beam=mesh(new THREE.CylinderGeometry(.06,.5,4,12,1,true),new THREE.MeshBasicMaterial({color:0xd8cf82,transparent:true,opacity:.18,side:THREE.DoubleSide}),marker,0,2,0);const glow=new THREE.PointLight(0xd8d080,1.2,10);glow.position.y=1.5;marker.add(glow);scene.add(marker);m.marker=marker;});
  createSupply(-44,-37,'ammo');createSupply(-9,-7,'medkit');createSupply(39,-25,'ammo');createSupply(44,34,'ammo');createSupply(-5,44,'medkit');createSupply(-44,39,'ammo');
  // zombie populations in encounter zones
  for(let i=0;i<20;i++){let x=rand(-38,38),z=rand(-35,35);if(Math.hypot(x+12,z+10)<8)continue;createZombie(i%8===0?'runner':'walker',x,z)}
  createZombie('brute',39,-25);createZombie('runner',45,-34);createZombie('walker',-7,-4);createZombie('walker',-16,-5);createZombie('runner',46,25);createZombie('walker',-6,43);
}
function initRenderer(){
  const touchDevice = matchMedia('(pointer: coarse)').matches || innerWidth < 800;
  renderer=new THREE.WebGLRenderer({antialias:!touchDevice,alpha:false,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,touchDevice?1.15:1.7));
  renderer.setSize(innerWidth,innerHeight);
  renderer.shadowMap.enabled=!touchDevice;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;canvasHost.appendChild(renderer.domElement);
  camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.1,220);clock=new THREE.Clock();
  scene=new THREE.Scene();
  buildWorld();
  player={position:new THREE.Vector3(-58,0,-53),hp:100,maxHp:100,invuln:0,angle:0,walk:0,down:false};
  playerRig=createHumanoid('mbul');scene.add(playerRig.root);playerRig.root.position.copy(player.position);
  lila={position:new THREE.Vector3(-61,0,-56),hp:100,maxHp:100,invuln:0,walk:0,fireCD:0,down:false};
  lilaRig=createHumanoid('lila');scene.add(lilaRig.root);lilaRig.root.position.copy(lila.position);
  resize();updateCamera(1);loadingLabel.classList.add('hidden');
}
function resize(){
  if(!renderer)return;
  const touchDevice=matchMedia('(pointer: coarse)').matches||innerWidth<800;
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,touchDevice?1:1.25));
  renderer.setSize(innerWidth,innerHeight);
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
}
function updateCamera(dt){
  const forward=new THREE.Vector3(Math.sin(yaw),0,-Math.cos(yaw));
  const target=player.position.clone().add(new THREE.Vector3(0,1.35,0)).add(forward.clone().multiplyScalar(1.4));
  const cameraHeight=3.0+pitch*5.2;
  const cameraBack=6.6-Math.max(0,pitch)*1.5;
  const desired=player.position.clone().add(new THREE.Vector3(0,cameraHeight,0)).add(forward.clone().multiplyScalar(-cameraBack));
  camera.position.lerp(desired,1-Math.pow(.001,dt));camera.lookAt(target);camera.rotation.z=0;
}
function updateHud(){const w=weapons[weaponIndex];$('healthBar').style.width=player.hp+'%';$('healthNum').textContent=Math.ceil(player.hp);$('lilaHealthBar').style.width=Math.max(0,lila.hp)+'%';$('lilaHealthNum').textContent=Math.ceil(Math.max(0,lila.hp));$('staminaBar').style.width=stamina+'%';$('staminaNum').textContent=Math.ceil(stamina);$('weaponName').textContent=w.name;$('ammoNow').textContent=w.ammo;$('ammoReserve').textContent=w.reserve;$('medkitCount').textContent=medkits;$('missionText').textContent=missionIndex>=missions.length?'EVAKUASI TERCAPAI':missions[missionIndex].name;$('objectiveHint').textContent=missionIndex>=missions.length?'Mbul dan Lila telah mencapai titik evakuasi.':missions[missionIndex].hint;document.querySelectorAll('.weapon-slot[data-weapon]').forEach(b=>b.classList.toggle('active',Number(b.dataset.weapon)===weaponIndex));}
function toast(message){const el=$('toast');el.textContent=message;el.classList.add('show');toastTimer=2.1}
function tone(freq=180,duration=.1,type='sawtooth',volume=.035){try{audioCtx=audioCtx||new(window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(volume,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+duration)}catch(e){}}
function showStory(index){storyChapter=clamp(index,0,chapters.length-1);storyLine=0;storyOpen=true;renderStory();}
function renderStory(){const c=chapters[storyChapter],line=c.lines[storyLine];$('storyChapter').textContent=c.title;$('storySpeaker').textContent=line[0];$('storyText').textContent=line[1];$('storyNext').innerHTML=(storyLine===c.lines.length-1?'LANJUTKAN <b>→</b>':'LANJUT <b>→</b>');$('storyPanel').classList.remove('hidden')}
function advanceStory(){const c=chapters[storyChapter];if(storyLine<c.lines.length-1){storyLine++;renderStory();return}$('storyPanel').classList.add('hidden');storyOpen=false;if(storyChapter===6){completed=true;$('completePanel').classList.remove('hidden');return}if(storyChapter>0)toast('MISI BARU TERSEDIA · IKUTI PENANDA KUNING')}
function setWeapon(i){if(i<0||i>=weapons.length)return;weaponIndex=i;reloading=false;updateHud();tone(360,.05,'triangle',.025)}
function reload(){const w=weapons[weaponIndex];if(reloading||w.ammo===w.mag||w.reserve<=0){toast('MAGAZEN PENUH / AMUNISI HABIS');return}reloading=true;reloadTimer=w.reload;toast('RELOADING...');tone(130,.1,'square',.025)}
function useMedkit(){if(medkits<=0||player.hp>=100){toast('MEDKIT TIDAK TERSEDIA');return}medkits--;player.hp=Math.min(100,player.hp+42);updateHud();toast('FIRST AID +42');tone(520,.18,'sine',.025)}
function shoot(){if(!gameStarted||paused||storyOpen||gameOver||completed||reloading)return;const now=performance.now()/1000,w=weapons[weaponIndex];if(now-lastShot<w.rate)return;if(w.ammo<=0){toast('KOSONG · TEKAN R UNTUK RELOAD');tone(100,.06,'square',.02);return}lastShot=now;w.ammo--;updateHud();tone(weaponIndex===1?72:weaponIndex===2?125:155,.09,'sawtooth',weaponIndex===1?.09:.05);
  raycaster.setFromCamera(aimPoint,camera);const hits=raycaster.intersectObjects(zombieMeshes,false);let hitZombie=null;for(const h of hits){if(h.distance>w.range)continue;const z=h.object.userData.zombie;if(z&&!z.dead){hitZombie=z;break}}
  if(hitZombie){const pellets=weaponIndex===1?6:1;hitZombie.hp-=w.damage*(weaponIndex===1?rand(.65,1.15):rand(.88,1.12))*pellets;hitZombie.hitFlash=.12;hitZombie.aggro=true;toast(hitZombie.hp<=0?'INFECTED ELIMINATED':'TARGET HIT');if(hitZombie.hp<=0)killZombie(hitZombie);}
  // short muzzle flash on the player weapon
  const gun=playerRig.parts.gun;const flash=new THREE.PointLight(0xffc77b,3,4);flash.position.set(.35,1.45,.75);playerRig.root.add(flash);setTimeout(()=>playerRig.root.remove(flash),65);
}
function killZombie(z){if(z.dead)return;z.dead=true;z.root.rotation.z=rand(-.9,.9);z.root.position.y=.08;toast(z.type==='brute'?'MUTANT ELIMINATED':'ZOMBIE ELIMINATED');if(Math.random()<.22)createSupply(z.root.position.x,z.root.position.z,'ammo')}
function takeDamage(target,amount){if(target.invuln>0||target.down)return;target.hp=Math.max(0,target.hp-amount);target.invuln=.75;if(target===player){tone(65,.15,'sawtooth',.05);if(player.hp<=0){gameOver=true;$('gameOverPanel').classList.remove('hidden')}}else{tone(90,.1,'triangle',.035);if(lila.hp<=0){lila.down=true;toast('LILA TUMBANG · DEKATI DAN TEKAN E UNTUK MENOLONG')}}updateHud()}
function nearestZombie(from,maxDist=24){let best=null,bestD=maxDist;for(const z of zombies){if(z.dead)continue;const d=Math.hypot(z.root.position.x-from.x,z.root.position.z-from.z);if(d<bestD){best=z;bestD=d}}return best}
function interact(){if(!gameStarted||paused||storyOpen)return;if(lila.down&&distXZ(playerRig.root,lilaRig.root)<3.3){lila.hp=42;lila.down=false;lilaRig.root.rotation.z=0;lilaRig.root.position.y=0;lilaRig.root.visible=true;updateHud();toast('LILA BERHASIL DITOLONG');return}let near=null,nd=3.1;for(const p of pickups){if(p.taken)continue;const d=Math.hypot(player.position.x-p.x,player.position.z-p.z);if(d<nd){nd=d;near=p}}if(near){near.taken=true;near.group.visible=false;if(near.type==='ammo'){weapons[0].reserve+=12;weapons[1].reserve+=4;weapons[2].reserve+=24;toast('AMMUNITION +');}else{medkits++;toast('MEDKIT +1')}updateHud();return}if(interactTarget==='mission'){completeMission()}}
function completeMission(){if(missionIndex>=missions.length)return;const m=missions[missionIndex];toast('OBJECTIVE COMPLETE · '+m.name);missionIndex++;updateHud();showStory(Math.min(missionIndex,6));if(missionIndex>=missions.length){setTimeout(()=>{completed=true;$('completePanel').classList.remove('hidden')},1200)}}
function updatePlayer(dt){const forward=new THREE.Vector3(Math.sin(yaw),0,-Math.cos(yaw));const right=new THREE.Vector3(Math.cos(yaw),0,Math.sin(yaw));let mx=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0);let mz=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0);let move=forward.multiplyScalar(mz).add(right.multiplyScalar(mx));if(move.lengthSq()>1)move.normalize();const moving=move.lengthSq()>.01;const sprint=(keys.ShiftLeft||keys.ShiftRight)&&stamina>0&&moving;const speed=sprint?7.2:4.1;if(sprint)stamina=Math.max(0,stamina-24*dt);else stamina=Math.min(100,stamina+13*dt);player.position.addScaledVector(move,speed*dt);player.position.x=clamp(player.position.x,-72,72);player.position.z=clamp(player.position.z,-72,72);
  // gentle collision push against trunks and rocks
  for(const o of obstacles){const dx=player.position.x-o.x,dz=player.position.z-o.z,d=Math.hypot(dx,dz),min=o.r+.48;if(d<min&&d>.001){player.position.x=o.x+dx/d*min;player.position.z=o.z+dz/d*min}}
  if(moving){player.walk+=dt*(sprint?13:8);playerRig.root.rotation.y=Math.atan2(move.x,move.z);playerRig.parts.legL.rotation.x=Math.sin(player.walk)*.65;playerRig.parts.legR.rotation.x=-Math.sin(player.walk)*.65;playerRig.parts.armL.rotation.x=-.55+Math.sin(player.walk)*.12;playerRig.parts.armR.rotation.x=-.9-Math.sin(player.walk)*.12}else{playerRig.parts.legL.rotation.x*=.75;playerRig.parts.legR.rotation.x*=.75}
  playerRig.root.position.copy(player.position);playerRig.root.visible=true;
  if(player.invuln>0)player.invuln-=dt;
  if(reloading){reloadTimer-=dt;if(reloadTimer<=0){const w=weapons[weaponIndex],n=Math.min(w.mag-w.ammo,w.reserve);w.ammo+=n;w.reserve-=n;reloading=false;updateHud();toast('RELOAD COMPLETE')}}
}
function updateLila(dt){if(lila.down){lilaRig.root.rotation.z=-1.15;lilaRig.root.position.y=.12;return}const f=new THREE.Vector3(Math.sin(yaw),0,-Math.cos(yaw));const desired=player.position.clone().add(f.clone().multiplyScalar(-2.1)).add(new THREE.Vector3(-f.z,0,f.x).multiplyScalar(-1.25));const d=lila.position.distanceTo(desired);if(d>1.1){const dir=desired.sub(lila.position).normalize();lila.position.addScaledVector(dir,Math.min(d,4.65*dt));lilaRig.root.rotation.y=Math.atan2(dir.x,dir.z);lila.walk+=dt*8;lilaRig.parts.legL.rotation.x=Math.sin(lila.walk)*.6;lilaRig.parts.legR.rotation.x=-Math.sin(lila.walk)*.6}else{lilaRig.parts.legL.rotation.x*=.7;lilaRig.parts.legR.rotation.x*=.7}
  lilaRig.root.position.copy(lila.position);if(lila.invuln>0)lila.invuln-=dt;
  lila.fireCD-=dt;const z=nearestZombie(lila.position,20);if(z&&lila.fireCD<=0){const target=z.root.position.clone().sub(lila.position);const angle=Math.atan2(target.x,target.z);lilaRig.root.rotation.y=angle;lila.fireCD=1.35;z.hp-=11;z.aggro=true;z.hitFlash=.1;if(z.hp<=0)killZombie(z);}
}
function updateZombies(dt){for(const z of zombies){if(z.dead)continue;const root=z.root;const pDist=Math.hypot(player.position.x-root.position.x,player.position.z-root.position.z);const lDist=lila.down?999:Math.hypot(lila.position.x-root.position.x,lila.position.z-root.position.z);const target=lDist<pDist?lila:player;const d=Math.min(pDist,lDist);if(d<27)z.aggro=true;if(z.aggro&&d>.95){const dir=target.position.clone().sub(root.position);dir.y=0;dir.normalize();const sp=z.speed*(z.type==='runner'&&d>6?1.12:1);root.position.addScaledVector(dir,sp*dt);root.rotation.y=Math.atan2(dir.x,dir.z);z.rig.walk+=dt*(z.type==='runner'?15:8);z.rig.parts.legL.rotation.x=Math.sin(z.rig.walk)*.7;z.rig.parts.legR.rotation.x=-Math.sin(z.rig.walk)*.7;z.rig.parts.armL.rotation.x=-1.1+Math.sin(z.rig.walk)*.2;z.rig.parts.armR.rotation.x=-1.1-Math.sin(z.rig.walk)*.2;}else{z.rig.walk+=dt*.7;root.rotation.y+=Math.sin(z.rig.walk)*dt*.12}
  z.attackCD-=dt;if(d<1.65&&z.attackCD<=0){z.attackCD=z.type==='runner'?.9:1.25;takeDamage(target,z.damage)}if(z.hitFlash>0){z.hitFlash-=dt;z.rig.parts.torso.material.emissive.setHex(0x55201a);z.rig.parts.torso.material.emissiveIntensity=.7}else{z.rig.parts.torso.material.emissiveIntensity=0}}
}
function updateMissions(){if(missionIndex>=missions.length){$('interactPrompt').classList.add('hidden');return}missions.forEach((item,i)=>{item.marker.visible=i===missionIndex});const m=missions[missionIndex];m.marker.rotation.y+=.5/60;m.marker.position.y=.1+Math.sin(performance.now()*.002)*.12;const d=Math.hypot(player.position.x-m.pos.x,player.position.z-m.pos.z);interactTarget=d<3.4?'mission':null;const canRevive=lila.down&&distXZ(playerRig.root,lilaRig.root)<3.3;const nearPickup=pickups.some(p=>!p.taken&&Math.hypot(player.position.x-p.x,player.position.z-p.z)<3.1);const prompt=$('interactPrompt');prompt.classList.toggle('hidden',!(interactTarget||canRevive||nearPickup));if(interactTarget)prompt.innerHTML='[ E ] <span>AKTIFKAN OBJEKTIF</span>';else if(canRevive)prompt.innerHTML='[ E ] <span>TOLONG LILA</span>';else if(nearPickup)prompt.innerHTML='[ E ] <span>AMBIL PERLENGKAPAN</span>'}
function updateClock(dt){daySeconds+=dt;const mins=(17+Math.floor(daySeconds*2))%60;const hours=(6+Math.floor((17+daySeconds*2)/60))%12||12;$('clock').textContent=String(hours).padStart(2,'0')+':'+String(mins).padStart(2,'0')+' AM'}
function drawMinimap(){const c=$('minimap'),ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);ctx.fillStyle='#24352a';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#51513f';ctx.fillRect(20,15,150,115);ctx.strokeStyle='#74745b';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(18,18);ctx.lineTo(80,55);ctx.lineTo(140,70);ctx.lineTo(170,120);ctx.stroke();for(const z of zombies){if(z.dead)continue;const x=(z.root.position.x+75)/150*c.width,y=(z.root.position.z+75)/150*c.height;ctx.fillStyle='#c56b58';ctx.fillRect(x-1.5,y-1.5,3,3)}for(const p of pickups){if(p.taken)continue;ctx.fillStyle='#c1c77a';ctx.fillRect((p.x+75)/150*c.width-1,(p.z+75)/150*c.height-1,3,3)}if(missionIndex<missions.length){const m=missions[missionIndex];ctx.fillStyle='#e6d981';ctx.beginPath();ctx.arc((m.pos.x+75)/150*c.width,(m.pos.z+75)/150*c.height,4,0,Math.PI*2);ctx.fill()}ctx.fillStyle='#f2ead7';ctx.beginPath();ctx.arc((player.position.x+75)/150*c.width,(player.position.z+75)/150*c.height,3.5,0,Math.PI*2);ctx.fill();ctx.fillStyle='#dca4c0';ctx.beginPath();ctx.arc((lila.position.x+75)/150*c.width,(lila.position.z+75)/150*c.height,3,0,Math.PI*2);ctx.fill()}
function update(dt){if(!gameStarted||paused||storyOpen||gameOver||completed)return;if(firing)shoot();updateClock(dt);updatePlayer(dt);updateLila(dt);updateZombies(dt);updateCamera(dt);updateMissions();drawMinimap();if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('toast').classList.remove('show')}updateHud()}
function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05);if(gameStarted&&!paused&&!storyOpen&&!gameOver&&!completed)update(dt);renderer.render(scene,camera)}
function resetGame(){location.reload()}
function bindStartControls(){
  const beginJourney=(e)=>{
    if(e){e.preventDefault();e.stopPropagation()}
    if(gameStarted)return;
    gameStarted=true;
    $('startScreen').classList.add('hidden');
    $('loadingLabel').classList.add('hidden');
    showStory(0);
    tone(440,.12,'sine',.025);
  };
  // A classic script queues the start request before this ES module finishes loading.
  window.addEventListener('sw:start-request',beginJourney);
  if(window.__SW_START_PENDING){window.__SW_START_PENDING=false;beginJourney()}
  const start=$('startBtn');
  // Start immediately on pointerdown so desktop and touch input do not depend on click synthesis.
  start.addEventListener('pointerdown',beginJourney);
  start.addEventListener('click',beginJourney);
  start.addEventListener('pointerup',e=>{if(e.pointerType==='touch')beginJourney(e)});
  window.addEventListener('keydown',e=>{
    if(!gameStarted&&(e.code==='Enter'||e.code==='Space'))beginJourney(e);
    else if(storyOpen&&(e.code==='Enter'||e.code==='Space')){e.preventDefault();advanceStory()}
  });
}
function bindEvents(){
  $('storyNext').addEventListener('click',advanceStory);
  $('resumeBtn').addEventListener('click',(e)=>{e.preventDefault();paused=false;$('pausePanel').classList.add('hidden')});
  $('restartBtn').addEventListener('click',resetGame);$('retryBtn').addEventListener('click',resetGame);$('playAgainBtn').addEventListener('click',resetGame);
  $('medkitBtn').addEventListener('click',useMedkit);
  document.querySelectorAll('.weapon-slot[data-weapon]').forEach(b=>b.addEventListener('click',()=>setWeapon(Number(b.dataset.weapon))));
  window.addEventListener('keydown',e=>{
    if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
    // Start and story navigation are handled once by bindStartControls().
    // Keep this handler focused on gameplay input to avoid calling a
    // function that is local to bindStartControls().
    if((e.code==='Enter'||e.code==='Space')&&( !gameStarted || storyOpen ))return;
    keys[e.code]=true;
    if(e.code==='Digit1')setWeapon(0);
    if(e.code==='Digit2')setWeapon(1);
    if(e.code==='Digit3')setWeapon(2);
    if(e.code==='KeyR')reload();
    if(e.code==='KeyH')useMedkit();
    if(e.code==='KeyE')interact();
    if(e.code==='Escape'&&gameStarted&&!storyOpen&&!gameOver&&!completed){paused=!paused;$('pausePanel').classList.toggle('hidden',!paused)}
  });
  window.addEventListener('keyup',e=>keys[e.code]=false);
  window.addEventListener('blur',()=>{Object.keys(keys).forEach(k=>keys[k]=false);firing=false;mouseLook=null});
  // Desktop mouse: left click fires; hold right mouse and drag to look around.
  let mouseLook=null;
  renderer.domElement.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='mouse')return;
    if(!gameStarted||paused||storyOpen||gameOver||completed)return;
    if(e.button===0){shoot();return}
    if(e.button===2){
      mouseLook={id:e.pointerId,x:e.clientX,y:e.clientY};
      try{renderer.domElement.setPointerCapture(e.pointerId)}catch(_){}
    }
  });
  renderer.domElement.addEventListener('pointermove',e=>{
    if(!mouseLook||e.pointerId!==mouseLook.id)return;
    const dx=e.clientX-mouseLook.x,dy=e.clientY-mouseLook.y;
    mouseLook.x=e.clientX;mouseLook.y=e.clientY;
    yaw-=dx*.0042;pitch=clamp(pitch+dy*.0028,-.08,.42);
  });
  const endMouseLook=e=>{if(mouseLook&&e.pointerId===mouseLook.id)mouseLook=null};
  renderer.domElement.addEventListener('pointerup',endMouseLook);
  renderer.domElement.addEventListener('pointercancel',endMouseLook);
  renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
  renderer.domElement.addEventListener('wheel',e=>{
    if(!gameStarted||paused||storyOpen||gameOver||completed)return;
    setWeapon((weaponIndex+(e.deltaY>0?1:weapons.length-1))%weapons.length);
  },{passive:true});

  // Touch joystick: maps the stick direction to the existing movement system.
  const pad=$('movePad'),stick=$('moveStick');let padPointer=null;
  function movePad(e){
    const r=pad.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
    let dx=e.clientX-cx,dy=e.clientY-cy;const max=r.width*.34,d=Math.hypot(dx,dy);
    if(d>max){dx=dx/d*max;dy=dy/d*max}
    stick.style.transform='translate('+dx+'px,'+dy+'px)';
    const nx=dx/max,ny=dy/max;
    keys.KeyD=nx>.22;keys.KeyA=nx<-.22;keys.KeyW=ny<-.22;keys.KeyS=ny>.22;
  }
  function releasePad(){padPointer=null;stick.style.transform='';keys.KeyW=keys.KeyA=keys.KeyS=keys.KeyD=false}
  pad.addEventListener('pointerdown',e=>{e.preventDefault();padPointer=e.pointerId;pad.setPointerCapture(e.pointerId);movePad(e)});
  pad.addEventListener('pointermove',e=>{if(e.pointerId===padPointer){e.preventDefault();movePad(e)}});
  pad.addEventListener('pointerup',releasePad);pad.addEventListener('pointercancel',releasePad);
  const bindHold=(id,down,up)=>{const el=$(id);el.addEventListener('pointerdown',e=>{e.preventDefault();try{el.setPointerCapture(e.pointerId)}catch(_){}el.classList.add('pressed');down()});const stop=e=>{e.preventDefault();el.classList.remove('pressed');up&&up()};el.addEventListener('pointerup',stop);el.addEventListener('pointercancel',stop);el.addEventListener('lostpointercapture',()=>{el.classList.remove('pressed');up&&up()})};
  bindHold('touchFire',()=>{firing=true;shoot()},()=>{firing=false});
  bindHold('touchSprint',()=>{keys.ShiftLeft=true},()=>{keys.ShiftLeft=false});
  $('touchReload').addEventListener('click',reload);
  $('touchInteract').addEventListener('click',interact);
  $('touchPause').addEventListener('click',()=>{
    if(!gameStarted||storyOpen||gameOver||completed)return;
    paused=!paused;
    $('pausePanel').classList.toggle('hidden',!paused);
  });
  $('touchMed').addEventListener('click',useMedkit);
  $('touchSwitch').addEventListener('click',()=>setWeapon((weaponIndex+1)%weapons.length));

  // Drag on the 3D view to rotate the third-person camera.
  let lookPointer=null,lastTouchX=0,lastTouchY=0;
  renderer.domElement.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch'||e.target.closest('#movePad,.mobile-actions'))return;lookPointer=e.pointerId;lastTouchX=e.clientX;lastTouchY=e.clientY;});
  renderer.domElement.addEventListener('pointermove',e=>{if(e.pointerId!==lookPointer)return;const dx=e.clientX-lastTouchX,dy=e.clientY-lastTouchY;lastTouchX=e.clientX;lastTouchY=e.clientY;yaw-=dx*.006;pitch=clamp(pitch+dy*.003,-.08,.42);});
  const endLook=e=>{if(e.pointerId===lookPointer)lookPointer=null};
  renderer.domElement.addEventListener('pointerup',endLook);renderer.domElement.addEventListener('pointercancel',endLook);
  window.addEventListener('resize',resize);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&gameStarted&&!storyOpen&&!gameOver&&!completed){
      paused=true;
      $('pausePanel').classList.remove('hidden');
    }
  });
}

try{
  bindStartControls();
  loadingLabel.textContent='MEMBANGUN PULAU HARAPAN...';
  initRenderer();bindEvents();updateHud();animate();
}catch(err){
  console.error('SURVIVAL WORLD INIT ERROR:',err);
  loadingLabel.textContent='GAGAL MEMUAT GAME: '+(err&&err.message?err.message:'Periksa koneksi internet dan WebGL');
  loadingLabel.classList.remove('hidden');
}
})();
