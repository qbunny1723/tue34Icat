// V4.3: Three.js r160 is vendored in static/vendor (no CDN needed).
import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { CameraDirector } from './camera-director.js';
import { OrbitControls } from './vendor/OrbitControls.js';
import { RoundedBoxGeometry } from './vendor/RoundedBoxGeometry.js';

const host = document.querySelector('#three-scene');
if (!host) throw new Error('找不到 3D 場景容器');

const scene = new THREE.Scene();
scene.background = new THREE.Color('#f2d9bd');
scene.fog = new THREE.Fog('#f2d9bd', 24, 46);
const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
// V4.0: the camera is driven by CameraDirector (Overview / Action Follow / Door Event).
const director = new CameraDirector(camera);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;   // V4.3: less washed-out
renderer.domElement.className = 'three-canvas';
renderer.domElement.setAttribute('aria-label', 'Three.js 3D 後廚場景');
host.appendChild(renderer.domElement);
// V4.3: free orbit view restored (drag to rotate, wheel to zoom) — same limits as the 11:34 version.
const controls = new OrbitControls(camera, renderer.domElement);
Object.assign(controls,{enableDamping:true,dampingFactor:.08,enablePan:false,minDistance:7,maxDistance:30,
  minPolarAngle:.35,maxPolarAngle:1.28,minAzimuthAngle:-.8,maxAzimuthAngle:.8,rotateSpeed:.6,zoomSpeed:.8});
controls.target.set(-3.4,.9,0);

// V4.0 lighting: bright, soft, warm 2–3 p.m. kitchen light.
const hemiLight = new THREE.HemisphereLight('#fff1d8', '#a9795a', 1.25);
scene.add(hemiLight);
const HEMI_SKY = new THREE.Color('#fff1d8'), HEMI_ALARM = new THREE.Color('#ffb0a6');
const keyLight = new THREE.DirectionalLight('#ffdcae', 2.4);   // afternoon sun from the window (left / back)
keyLight.position.set(9, 13, 4);      // V6.0：陽光從右邊咖啡廳的大窗戶照進來
keyLight.shadow.bias = -0.0006; keyLight.shadow.normalBias = 0.02; keyLight.shadow.radius = 4;
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.left = -17; keyLight.shadow.camera.right = 17;
keyLight.shadow.camera.top = 14; keyLight.shadow.camera.bottom = -14;
scene.add(keyLight);
const fillLight = new THREE.PointLight('#ffd2a4', 30, 28);
fillLight.position.set(5, 6, -5);
scene.add(fillLight);
const frontFill = new THREE.DirectionalLight('#ffe9cf', 0.7); // keeps cat faces readable in follow shots
frontFill.position.set(2, 6, 12); scene.add(frontFill);
const KEY_BASE = 2.4;

const mat = (color, roughness=0.82, metalness=0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const wood = mat('#bd8053');
const woodLight = mat('#e7b887');
const cream = mat('#fff1d9');
const steel = mat('#b9c5c7', 0.38, 0.48);
const dark = mat('#51443d');
const tileMats = { start: mat('#cce0b4'), dessert: mat('#fff0d5'), alarm: mat('#f2b3a5'), box: mat('#cda77d'), finish: mat('#c6dfbd') };

function box(parent, size, position, material, cast=true, receive=true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position); mesh.castShadow = cast; mesh.receiveShadow = receive; parent.add(mesh); return mesh;
}
function sphere(parent, radius, position, material, scale=[1,1,1], segments=20) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, segments, 14), material);
  mesh.position.set(...position); mesh.scale.set(...scale); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
function cylinder(parent, r1, r2, height, position, material, radial=20) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,height,radial), material);
  mesh.position.set(...position); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
function roundedLabel(text, bg='#fff5e5', fg='#6b4937') {
  const canvas=document.createElement('canvas'); canvas.width=512; canvas.height=128;
  const ctx=canvas.getContext('2d'); ctx.fillStyle=bg; ctx.beginPath(); ctx.roundRect(8,8,496,112,28); ctx.fill();
  ctx.fillStyle=fg; ctx.font='bold 48px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(text,256,66);
  const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace;
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true})); sprite.scale.set(1.65,.42,1); return sprite;
}
let doorPivot=null;
// ===========================================================================
// V6.1 場景：後廚佔畫面 3/4（L 形櫥櫃）｜隔間牆一路延伸到畫面底部，牆上一道門｜右邊 1/4 是咖啡廳（吧檯在下方、客人在窗邊）
//   全部都在同一個地板上（y=0）。小貓從門偷溜進後廚，走到左下角開始偷，最後一格在門邊，偷完直接從門溜走。
// ===========================================================================
const DOOR_X=2.5, DOOR_Z=-3.5, FLOOR_Y=0;                // 隔間牆的位置、門的中心
const DOOR_HINGE_Z=-4.6, DOOR_W=2.2, DOOR_OPEN_ANGLE=-1.45; // V6.5：鉸鏈改在門的前側，門往咖啡廳那一側打開後貼在牆後面，門口整個空出來
const BACK_Z=-6.3, LEFT_X=-13.5, RIGHT_X=11.2;
const customers=[];                                       // 會喝咖啡的客人（updateEffects 讓他們舉杯）
function addRoom() {
  const tile=mat('#e8d6c3',.7), tileLine=mat('#d4bea7',.8), plaster=mat('#f1e2cf',.9), brick=mat('#efe3d3',.85);
  // ---- 地板：後廚是方格地磚，前廳是暖色木地板 ----
  box(scene,[RIGHT_X-LEFT_X,.3,34],[(LEFT_X+RIGHT_X)/2,-.15,BACK_Z+17],tile,false,true);
  for(let x=LEFT_X+1.1;x<DOOR_X;x+=1.1) box(scene,[.03,.012,33],[x,.006,BACK_Z+16.6],tileLine,false,false);
  for(let z=BACK_Z+1.1;z<27;z+=1.1) box(scene,[DOOR_X-LEFT_X,.012,.03],[(LEFT_X+DOOR_X)/2,.006,z],tileLine,false,false);
  box(scene,[RIGHT_X-DOOR_X,.02,33],[(DOOR_X+RIGHT_X)/2,.01,BACK_Z+16.6],mat('#d9a877',.65),false,true);
  for(let x=DOOR_X+.9;x<RIGHT_X;x+=.9) box(scene,[.025,.03,33],[x,.022,BACK_Z+16.6],mat('#c48f60'),false,false);
  // ---- 牆 ----
  box(scene,[RIGHT_X-LEFT_X,7,.3],[(LEFT_X+RIGHT_X)/2,3.5,BACK_Z-.15],plaster,false,true);
  box(scene,[DOOR_X-LEFT_X,2.2,.05],[(LEFT_X+DOOR_X)/2,1.9,BACK_Z+.02],brick,false,true);     // 後廚白磚牆
  for(let y=.9;y<3.1;y+=.32) box(scene,[DOOR_X-LEFT_X,.012,.02],[(LEFT_X+DOOR_X)/2,y,BACK_Z+.05],mat('#ddcfbe'),false,false);
  // V6.2：左右牆改成只朝屋內的一面──轉鏡頭轉到牆外時不會整面擋住；外面再鋪一大片地面，畫面下方不會空掉
  const sideWall=(x,dir,m)=>{ const w=new THREE.Mesh(new THREE.PlaneGeometry(34,7),m); w.rotation.y=dir*Math.PI/2; w.position.set(x,3.5,BACK_Z+17); w.receiveShadow=true; scene.add(w); };
  sideWall(LEFT_X,1,plaster); sideWall(RIGHT_X,-1,mat('#f4e4cf',.9));
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(200,200),mat('#e6cfb5',.95)); ground.rotation.x=-Math.PI/2; ground.position.set(0,-.012,20); ground.receiveShadow=true; scene.add(ground);
  // ---- 隔間牆＋門（後廚｜吧檯）----
  const wallMat=mat('#ead7c0',.85), frameMat=mat('#9c6a47');
  const backLen=DOOR_HINGE_Z-BACK_Z, frontEnd=27, frontLen=frontEnd-(DOOR_HINGE_Z+DOOR_W);   // 牆一路延伸到畫面底部
  box(scene,[.28,3.2,backLen],[DOOR_X,1.6,BACK_Z+backLen/2],wallMat);
  box(scene,[.28,3.2,frontLen],[DOOR_X,1.6,DOOR_HINGE_Z+DOOR_W+frontLen/2],wallMat);
  box(scene,[.28,.1,DOOR_W],[DOOR_X,3.15,DOOR_HINGE_Z+DOOR_W/2],wallMat);
  box(scene,[.36,.12,frontEnd-BACK_Z],[DOOR_X,3.26,(frontEnd+BACK_Z)/2],frameMat);           // 牆頂的木條
  for(let z=-1;z<frontEnd;z+=2.2) box(scene,[.04,.8,.8],[DOOR_X-.16,1.9,z],mat(['#e9b48a','#d9c2a2','#efc7a0'][Math.abs(Math.round(z))%3]),false,false);   // 牆上的小畫框                  // 門上方的牆
  box(scene,[.4,.18,DOOR_W+.36],[DOOR_X,3.1,DOOR_HINGE_Z+DOOR_W/2],frameMat);
  for(const z of [DOOR_HINGE_Z-.09,DOOR_HINGE_Z+DOOR_W+.09]) box(scene,[.4,3.1,.18],[DOOR_X,1.55,z],frameMat);
    doorPivot=new THREE.Group(); doorPivot.position.set(DOOR_X,0,DOOR_HINGE_Z+DOOR_W); scene.add(doorPivot);   // 鉸鏈在門的前側（靠鏡頭那一邊）
  box(doorPivot,[.12,2.98,DOOR_W-.08],[0,1.5,-DOOR_W/2],wood);
  for(let r=0;r<3;r++) for(let c=0;c<2;c++) box(doorPivot,[.14,.62,.78],[0,2.38-r*.7,-(.42+c*.92)],mat('#fff0cf',.2),false,false);  // 門上的格子玻璃
  box(doorPivot,[.14,.9,1.9],[0,.55,-DOOR_W/2],woodLight);
  for(const s of [-1,1]) sphere(doorPivot,.07,[s*.1,1.4,-(DOOR_W-.25)],mat('#d6a14e',.3,.4));
  const doorSign=roundedLabel('STAFF ONLY','#f8dfbd','#80543d'); doorSign.position.set(DOOR_X+.35,3.55,DOOR_Z); doorSign.scale.set(1.3,.32,1); scene.add(doorSign);
  // ---- 後廚：牆上的層架、罐子、籃子、吊掛的廚具、垂下來的綠蘿 ----
  const shelfWood=mat('#b77d50',.7), jarGlass=new THREE.MeshStandardMaterial({color:'#f6efe2',roughness:.15,metalness:.05,transparent:true,opacity:.55});
  const jarFill=['#c98b4f','#e2b06a','#7b4a32','#d9a35b','#f0d6a0','#a4683f'];
  const jar=(x,y,z,h=.42,r=.17,k=0)=>{ cylinder(scene,r*.92,r*.92,h*.7,[x,y+h*.36,z],mat(jarFill[k%jarFill.length],.8),18);
    const g=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,20),jarGlass); g.position.set(x,y+h/2,z); scene.add(g);
    cylinder(scene,r*1.02,r*1.02,.07,[x,y+h+.035,z],mat(k%2?'#f3eee6':'#c9a57d',.5),18); };
  const tin=(x,y,z,k=0)=>{ box(scene,[.36,.42,.3],[x,y+.21,z],mat(['#f2ece2','#e6dccd','#d8cfc0'][k%3],.5)); box(scene,[.2,.1,.01],[x,y+.24,z+.155],mat('#bfcfb6'),false,false); };
  const basket=(x,y,z,w=.7)=>{ box(scene,[w,.32,.4],[x,y+.16,z],mat('#c99a5e',.9)); for(let i=0;i<5;i++) box(scene,[w+.01,.02,.41],[x,y+.05+i*.06,z],mat('#b0824b'),false,false); };
  for(const y of [3.35,4.4,5.45]) box(scene,[DOOR_X-LEFT_X-.6,.09,.5],[(LEFT_X+DOOR_X)/2+.1,y,BACK_Z+.27],shelfWood);
  for(const y of [3.35,4.4]) box(scene,[.5,.09,16],[LEFT_X+.27,y,2.2],shelfWood);
  let k=0;
  for(const y of [3.4,4.45,5.5]) for(let x=-12.4;x<DOOR_X-.9;x+=.62){ k++; const z=BACK_Z+.3;
    if(k%7===3) basket(x,y,z); else if(k%5===0) tin(x,y,z,k); else jar(x,y,z,.36+(k%3)*.08,.16,k); if(k%7===3) x+=.2; }
  for(const y of [3.4,4.45]) for(let z=-4.6;z<9.8;z+=.6){ k++; const x=LEFT_X+.3; if(k%6===2) tin(x,y,z,k); else jar(x,y,z,.36+(k%3)*.08,.16,k); }
  // 吊掛的廚具（湯勺、鍋鏟、打蛋器）
  box(scene,[3.2,.05,.05],[-6.5,2.95,BACK_Z+.12],steel);
  for(let i=0;i<7;i++){ const x=-7.9+i*.46; box(scene,[.03,.55,.03],[x,2.62,BACK_Z+.14],mat('#d8a96a',.4,.4)); sphere(scene,.07,[x,2.3,BACK_Z+.14],mat(i%2?'#cfd6d6':'#d8a96a',.35,.5),[1,1.2,.5],10); }
  // 綠蘿從層架垂下來
  const leaf=mat('#8db86a',.7), leaf2=mat('#a7c97a',.7);
  const vine=(x,y,z,n=7)=>{ cylinder(scene,.22,.17,.26,[x,y+.13,z],mat('#e0b48a'),16); for(let i=0;i<n;i++){ sphere(scene,.12,[x+Math.sin(i*1.7)*.18,y+.2-i*.22,z+.12+Math.cos(i)*.06],i%2?leaf:leaf2,[1.2,.5,1],8); } };
  vine(-11.6,5.54,BACK_Z+.3,9); vine(-4.2,4.49,BACK_Z+.3,6); vine(LEFT_X+.3,4.49,2.8,8); vine(-8.2,5.54,BACK_Z+.3,7); vine(.6,5.54,BACK_Z+.3,7); vine(LEFT_X+.3,3.44,-2.2,6);
  // V6.3：左下角補滿──不再排櫃子（會像第 1 格前面又多了格子），改放麵粉袋、木箱、小板凳、拖把桶和盆栽
  const sack=(x,z,r=.42,yaw=0)=>{ const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=yaw; scene.add(g);
    sphere(g,r,[0,r*.78,0],mat('#efe3cc',.95),[1,.8,.82],16); sphere(g,r*.45,[0,r*1.45,0],mat('#e6d6ba',.95),[1,.6,1],10);
    box(g,[r*1.1,.02,r*.6],[0,r*.85,r*.69],mat('#c9774f'),false,false); };
  sack(-12.6,6.6); sack(-12.0,7.4,.38,.6); sack(-12.7,7.6,.36,-.4); sack(-12.3,7.05,.3,.2);
  const crate=(x,z,yaw=0,fruit='#e5533c')=>{ const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=yaw; scene.add(g);
    box(g,[.95,.55,.7],[0,.275,0],mat('#c99a5e',.85)); for(let k=0;k<3;k++) box(g,[.97,.05,.72],[0,.1+k*.18,0],mat('#ad7f48'),false,false);
    for(let i=0;i<5;i++) sphere(g,.13,[-.3+i*.15,.6,(i%2)*.15-.07],mat(i%2?'#f0a23b':fruit,.5),[1,1,1],10); };
  crate(-12.5,9.0,.2); crate(-11.4,9.4,-.3,'#9cc06b');
  { const st=new THREE.Group(); st.position.set(-10.2,0,8.4); scene.add(st);                          // 小木凳
    cylinder(st,.36,.36,.08,[0,.62,0],mat('#c48f60',.6),20); for(const [a,b] of [[-.2,-.2],[.2,-.2],[-.2,.2],[.2,.2]]){ const l=cylinder(st,.035,.04,.62,[a,.31,b],mat('#a8693f'),8); l.rotation.z=a*.3; }
    sphere(st,.22,[0,.82,0],mat('#e9b98f',.9),[1,.45,1],14); }
  { const mb=new THREE.Group(); mb.position.set(-11.4,0,10.6); scene.add(mb);                          // 拖把桶
    cylinder(mb,.32,.27,.5,[0,.25,0],mat('#7fa3c9',.5),20); cylinder(mb,.025,.025,2.1,[.08,1.05,-.05],mat('#c48f60'),8).rotation.z=.12; sphere(mb,.2,[.0,.45,-.02],mat('#f1ead8',.95),[1.2,.5,1.2],10); }
  // 後廚角落的高櫃
  box(scene,[1.15,3.6,1.3],[-12.9,1.8,-5.6],mat('#d8b08a',.7)); box(scene,[1.0,.05,.02],[-12.9,1.8,-4.94],mat('#a87451'));
  // 吊燈
  for(const [x,z] of [[-9.5,-1.2],[-5.2,-1.2],[-.9,-1.2],[-6.8,3.2],[8.2,-1.5],[8.2,3.5]]){
    box(scene,[.02,1.6,.02],[x,6.2,z],dark,false,false);
    const shade=new THREE.Mesh(new THREE.ConeGeometry(.45,.45,24,1,true),new THREE.MeshStandardMaterial({color:'#c98a4f',side:THREE.DoubleSide,roughness:.4,metalness:.3})); shade.position.set(x,5.25,z); scene.add(shade);
    const bulb=new THREE.Mesh(new THREE.SphereGeometry(.15,16,12),new THREE.MeshBasicMaterial({color:'#fff1c8'})); bulb.position.set(x,5.05,z); scene.add(bulb);
  }
  // ---- 吧檯（咖啡廳那一側，往畫面下方移，門口留空給小貓溜進去）----
  const BAR_X=6.3, BZ0=-.6, BZ1=4.0;
  const barWood=mat('#a8693f',.6), barTop=mat('#e2b07a',.35);
  box(scene,[1.1,1.18,BZ1-BZ0],[BAR_X,.59,(BZ0+BZ1)/2],barWood);
  for(let z=BZ0+.2;z<BZ1;z+=.38) box(scene,[.02,1.0,.06],[BAR_X+.56,.55,z],mat('#8e5733'),false,false);
  box(scene,[1.45,.1,BZ1-BZ0+.3],[BAR_X,1.23,(BZ0+BZ1)/2],barTop);
  // 吧檯前端的甜點玻璃櫃
  box(scene,[1.1,.95,1.7],[BAR_X,.48,BZ1+.85],barWood);
  const caseGlass=new THREE.Mesh(new THREE.BoxGeometry(1.1,.95,1.7),new THREE.MeshStandardMaterial({color:'#eaf6f6',transparent:true,opacity:.22,roughness:.05}));
  caseGlass.position.set(BAR_X,1.42,BZ1+.85); scene.add(caseGlass);
  box(scene,[1.15,.06,1.75],[BAR_X,1.92,BZ1+.85],barTop);
  const cakeColors=['#f6c2c8','#fff0d0','#7a4a36','#f3d27a'];
  for(let i=0;i<3;i++){ const z=BZ1+.3+i*.55; cylinder(scene,.18,.18,.24,[BAR_X,1.08,z],mat(cakeColors[i],.6),20); cylinder(scene,.19,.19,.05,[BAR_X,1.22,z],mat('#fffaf0',.5),20); sphere(scene,.05,[BAR_X,1.28,z],mat('#d94b52',.4)); }
  // 吧檯上的咖啡機、磨豆機、杯子、花瓶
  const machine=mat('#d9d4cb',.35,.5);
  box(scene,[.85,.75,1.2],[BAR_X-.1,1.66,.4],machine);
  box(scene,[.9,.12,1.25],[BAR_X-.1,2.09,.4],steel);
  for(const z of [.1,.7]){ cylinder(scene,.05,.05,.25,[BAR_X+.35,1.48,z],dark,10); cylinder(scene,.08,.07,.12,[BAR_X+.42,1.34,z],mat('#ffffff',.3),14); }
  cylinder(scene,.18,.22,.6,[BAR_X-.1,1.6,-.35],mat('#3d3330',.4,.3)); cylinder(scene,.2,.12,.32,[BAR_X-.1,2.06,-.35],mat('#6b4a36',.3),16);
  for(let i=0;i<4;i++){ cylinder(scene,.09,.07,.12,[BAR_X+.2,1.34,1.5+i*.3],mat('#fffaf2',.3),14); }
  cylinder(scene,.1,.14,.36,[BAR_X+.1,1.46,3.4],mat('#e8f2f2',.1),14);
  for(let i=0;i<5;i++) sphere(scene,.08,[BAR_X+.1+Math.cos(i*1.3)*.08,1.72+(i%2)*.05,3.4+Math.sin(i*1.3)*.08],mat(i%2?'#fff8ee':'#f7d36a'),[1,1,1],8);
  // 咖啡廳後牆：咖啡豆罐層架、黑板菜單
  box(scene,[2.6,.08,.4],[7.4,2.6,BACK_Z+.22],shelfWood);
  for(let i=0;i<5;i++) jar(6.5+i*.45,2.64,BACK_Z+.24,.4,.15,i+2);
  box(scene,[2.3,1.5,.08],[7.4,4.0,BACK_Z+.06],mat('#3f4a44'),false,false);
  const menu=roundedLabel('Café  ☕  今日咖啡','#3f4a44','#f4eedc'); menu.position.set(7.4,4.05,BACK_Z+.14); menu.scale.set(2.1,.5,1); scene.add(menu);
  // ---- 咖啡廳前廳：落地窗、桌椅、喝咖啡的客人 ----
  const winFrame=mat('#fff4e2',.6);
  for(const z of [-3.4,.8,5.0]){
    box(scene,[.12,3.6,2.8],[RIGHT_X-.02,2.6,z],winFrame,false,false);
    const g=new THREE.Mesh(new THREE.PlaneGeometry(2.5,3.3),new THREE.MeshBasicMaterial({color:'#fff1cf'})); g.rotation.y=-Math.PI/2; g.position.set(RIGHT_X-.1,2.6,z); scene.add(g);
    box(scene,[.14,3.3,.08],[RIGHT_X-.12,2.6,z],winFrame,false,false); box(scene,[.14,.08,2.5],[RIGHT_X-.12,2.9,z],winFrame,false,false); }
  const shaft=new THREE.Mesh(new THREE.PlaneGeometry(4,12),new THREE.MeshBasicMaterial({color:'#fff0c8',transparent:true,opacity:.05,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));
  shaft.position.set(9.4,2.5,1); shaft.rotation.set(-1.1,0,-.5); scene.add(shaft);
  const chairMat=mat('#9b6a45',.6);
  const chair=(x,z,yaw)=>{ const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=yaw; scene.add(g);
    cylinder(g,.34,.34,.07,[0,.72,0],chairMat,20); for(const [a,b] of [[-.22,-.22],[.22,-.22],[-.22,.22],[.22,.22]]) cylinder(g,.025,.03,.72,[a,.36,b],chairMat,8);
    box(g,[.6,.5,.05],[0,1.2,-.3],chairMat); for(let i=-2;i<=2;i++) box(g,[.03,.5,.04],[i*.12,.98,-.3],chairMat); return g; };
  const table=(x,z)=>{ cylinder(scene,.62,.62,.06,[x,1.12,z],mat('#e4bd8c',.4),28); cylinder(scene,.05,.06,1.1,[x,.56,z],dark,12); cylinder(scene,.32,.36,.04,[x,.02,z],dark,20);
    cylinder(scene,.08,.1,.2,[x+.15,1.25,z-.1],mat('#f2f4f2',.2),12); for(let i=0;i<3;i++) sphere(scene,.06,[x+.15+Math.cos(i*2)*.05,1.42,z-.1+Math.sin(i*2)*.05],mat(['#f7d36a','#f2a6a6','#fff8ee'][i]),[1,1,1],8); };
  const SKIN=['#f5d2b6','#e9bb94','#f2cfae','#d9a57e'], SHIRT=['#7fa3c9','#e59a7a','#c9a2d1','#f0c96a'], HAIR=['#4a332b','#2f2724','#8a5a3b','#5b4034'];
  const customer=(x,z,yaw,i)=>{                                      // 坐著喝咖啡的客人
    chair(x,z,yaw);
    const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=yaw; scene.add(g);
    const shirt=mat(SHIRT[i%4],.8), skin=mat(SKIN[i%4],.7), hair=mat(HAIR[i%4],.8), pants=mat('#5d5a66',.8);
    const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.24,.42,6,16),shirt); torso.position.set(0,1.18,-.06); torso.castShadow=true; g.add(torso);
    for(const s of [-1,1]){ const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.1,.38,4,10),pants); leg.rotation.x=Math.PI/2; leg.position.set(s*.11,.8,.18); leg.castShadow=true; g.add(leg);
      const shin=new THREE.Mesh(new THREE.CapsuleGeometry(.09,.4,4,10),pants); shin.position.set(s*.11,.4,.4); g.add(shin); }
    sphere(g,.26,[0,1.78,-.04],skin,[1,1.02,1],24);
    const hairCap=new THREE.Mesh(new THREE.SphereGeometry(.275,24,14,0,Math.PI*2,0,Math.PI*.55),hair); hairCap.position.set(0,1.8,-.07); hairCap.rotation.x=-.25; g.add(hairCap);
    if(i%2) sphere(g,.13,[0,1.93,-.28],hair,[1,1,1],12);
    for(const s of [-1,1]) sphere(g,.03,[s*.09,1.8,.21],dark,[1,1.3,.6],8);
    sphere(g,.045,[-.15,1.72,.2],mat('#f3a9a0',.8),[1.4,.7,.5],8); sphere(g,.045,[.15,1.72,.2],mat('#f3a9a0',.8),[1.4,.7,.5],8);
    const armL=new THREE.Group(); armL.position.set(-.3,1.38,-.02); g.add(armL);
    const aL=new THREE.Mesh(new THREE.CapsuleGeometry(.075,.36,4,10),shirt); aL.position.set(0,-.2,.08); aL.rotation.x=.5; armL.add(aL);
    const armR=new THREE.Group(); armR.position.set(.3,1.38,-.02); g.add(armR);
    const aR=new THREE.Mesh(new THREE.CapsuleGeometry(.075,.36,4,10),shirt); aR.position.set(0,-.2,.12); aR.rotation.x=.7; armR.add(aR);
    const cup=new THREE.Group(); cup.position.set(-.02,-.36,.34); armR.add(cup);
    cylinder(cup,.07,.06,.13,[0,0,0],mat('#ffffff',.3),14); cylinder(cup,.062,.062,.01,[0,.06,0],mat('#6b4330',.4),14);
    customers.push({armR,phase:i*1.7});
  };
  // 客人坐在窗邊（吧檯的右邊）
  table(9.6,-3.0); customer(9.6,-2.15,Math.PI,0); customer(8.75,-3.0,Math.PI/2,1);
  table(9.7,1.4); customer(8.85,1.4,Math.PI/2,2); chair(9.7,2.25,Math.PI);
  table(9.5,5.6); customer(8.65,5.6,Math.PI/2,3); customer(9.5,4.75,0,0);
  // 盆栽
  const plant=(x,z,s=1)=>{ cylinder(scene,.42*s,.32*s,.7*s,[x,.35*s,z],mat('#c9744f'),20); for(let i=0;i<7;i++){ const a=i/7*Math.PI*2; sphere(scene,.38*s,[x+Math.cos(a)*.25*s,1.0*s+(i%2)*.25*s,z+Math.sin(a)*.25*s],i%2?leaf:leaf2,[1,1.25,1],10);} };
  plant(10.4,-5.5,1.1); plant(1.6,6.4,.9); plant(-12.8,11.6,1.0);
}
addRoom();

// ===========================================================================
// V6.1 棋盤：15 個高低不同的櫥櫃排成 L 形。小貓進門後先走到畫面左下角：
//   左牆 1–7（從前往後）→ 轉角 → 後牆 8–15（往右排到門邊）。最後一格在門邊，偷完直接從門溜走。
//   每個櫃子只有一層的門可以打開。
// ===========================================================================

const TIER_H=.82, CAB_D=.92;
// 每格：幾層、哪一層可以打開（0=最下層）、櫃子顏色
const CAB_SPEC={
  // V6.2：全部改成一樣高（兩層），只有開門的那一層上下交錯
  1:[2,0,'#e9c08f'], 2:[2,1,'#e7b98a'], 3:[2,0,'#f0c99b'], 4:[2,1,'#e4b383'],
  5:[2,0,'#d9a678'], 6:[2,1,'#e9bd8c'], 7:[2,0,'#f0ca9c'], 8:[2,1,'#e7b98a'], 9:[2,0,'#e2b080'], 10:[2,1,'#ecc293'], 11:[2,0,'#e5b687'],
  12:[2,1,'#e9bf8f'], 13:[2,0,'#f0c99b'], 14:[2,1,'#e2b080'], 15:[2,0,'#e9c08f'],
};
const tilePositions={};      // 貓咪站的位置（櫃子正前方）
const tileFrames={};         // 每格的方向：along = 路線前進方向，out = 從櫃子指向中間
const tileGroups=[];
const tileTypes={1:'start',2:'dessert',3:'dessert',4:'dessert',5:'box',6:'alarm',7:'dessert',8:'dessert',9:'dessert',10:'alarm',11:'dessert',12:'dessert',13:'dessert',14:'box',15:'finish'};
const tileNames={1:'起點',2:'小魚乾',3:'小魚乾',4:'巧克力',5:'破紙箱',6:'警報',7:'鯛魚燒',8:'小魚乾',9:'鯛魚燒',10:'警報',11:'鯛魚燒',12:'小魚乾',13:'巧克力',14:'破紙箱',15:'終點'};
function cabinetLayout(pos){
  if(pos<=7){ const z=4.8-(pos-1)*1.4; return {c:[-13.0,z], yaw:Math.PI/2, w:1.36, stand:[-11.75,z], along:[0,-1], out:[1,0]}; }   // 左牆：從左下往後走
  const x=-10.6+(pos-8)*1.6; return {c:[x,-5.8], yaw:0, w:1.5, stand:[x,-4.55], along:[1,0], out:[0,1]};                           // 後牆：往右走到門邊
}

// ---- V5.0 甜點造型（棋盤、貓窩的碗、偷走時飛過去的那份共用同一個模型；底部在 y=0）----
function fishShape(len, h, tail){
  const s=new THREE.Shape(), L=len/2;
  s.moveTo(L,0);
  s.bezierCurveTo(L,h*.75,L*.25,h,-L*.25,h*.82);
  s.bezierCurveTo(-L*.6,h*.7,-L*.72,h*.32,-L*.82,h*.18);
  s.lineTo(-L-tail*.9,h*.62); s.quadraticCurveTo(-L-tail*.6,0,-L-tail*.9,-h*.62); s.lineTo(-L*.82,-h*.18);
  s.bezierCurveTo(-L*.72,-h*.32,-L*.6,-h*.7,-L*.25,-h*.82);
  s.bezierCurveTo(L*.25,-h,L,-h*.75,L,0);
  return s;
}
function extrudeFlat(shape, depth, bevel, material, seg=6){
  const g=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel*.9,bevelSegments:seg,curveSegments:24});
  g.translate(0,0,-depth/2); g.rotateX(-Math.PI/2);                   // 平躺：形狀在 XZ 平面，厚度朝上
  const m=new THREE.Mesh(g,material); m.castShadow=true; m.receiveShadow=true; return m;
}
function makeDessertModel(name){
  const g=new THREE.Group();
  if(name==='鯛魚燒'){                                     // 金黃色魚形烤餅：鼓鼓的餅身、烤焦的薄邊、魚鱗、尾鰭紋路、眼睛
    const gold=mat('#dc9440',.55), edge=mat('#a9622a',.7), deep=mat('#b8702f',.6);
    const body=extrudeFlat(fishShape(.74,.28,.2),.1,.085,gold,8); body.position.y=.1; g.add(body);
    const rim=extrudeFlat(fishShape(.86,.34,.24),.03,.012,edge,2); rim.position.y=.07; g.add(rim);  // 烤模壓出來的薄邊
    const TOP=.27;
    for(let r=0;r<3;r++) for(let k=0;k<4-r%2;k++){ const sc=sphere(g,.042,[-.14+k*.1+(r%2)*.05,TOP-.02,-.1+r*.1],deep,[1.25,.35,1],10); sc.castShadow=false; }
    for(let k=0;k<4;k++){ const ln=box(g,[.12,.014,.016],[-.47,TOP-.07,-.11+k*.075],deep,false,false); ln.rotation.y=(k-1.5)*.22; }
    sphere(g,.045,[.24,TOP-.01,.08],mat('#fff4dc',.5),[1,.4,1],12); sphere(g,.026,[.245,TOP+.005,.08],dark,[1,.5,1],10);
    const gill=box(g,[.016,.014,.13],[.13,TOP-.02,0],deep,false,false); gill.rotation.y=.15;
  } else if(name==='巧克力'){                               // 片狀巧克力：一半拆開的金色錫箔＋紅色紙套，露出圓角格子
    const choco=mat('#5b3426',.45), chocoTop=mat('#74462f',.4), foil=mat('#e8bd5a',.22,.75), wrap=mat('#c8453c',.55);
    box(g,[.66,.08,.42],[0,.04,0],choco);
    for(let x=0;x<3;x++) for(let z=0;z<2;z++){ const c=new THREE.Mesh(new RoundedBoxGeometry(.13,.06,.15,3,.025),chocoTop); c.position.set(-.27+x*.155,.1,-.085+z*.17); c.castShadow=true; g.add(c); }
    const f=new THREE.Mesh(new RoundedBoxGeometry(.3,.13,.46,3,.03),foil); f.position.set(.2,.065,0); f.castShadow=true; g.add(f);
    const pe=box(g,[.06,.06,.42],[.07,.12,0],foil); pe.rotation.z=-.5;                          // 掀起來的錫箔邊
    const w=new THREE.Mesh(new RoundedBoxGeometry(.2,.15,.48,3,.03),wrap); w.position.set(.28,.075,0); w.castShadow=true; g.add(w);
    box(g,[.21,.02,.1],[.28,.155,0],mat('#ffe8b0',.5),false,false);
  } else {                                                  // 小魚乾：三條銀灰色細長小魚，背部深色、肚子亮、乾乾彎彎的
    const belly=mat('#b4a993',.38,.35), back=mat('#5d5649',.5,.2);
    for(let k=0;k<3;k++){ const f=new THREE.Group(); f.position.set((k-1)*.04,.02+k*.035,-.15+k*.15); f.rotation.y=(k-1)*.28; g.add(f);
      const b=extrudeFlat(fishShape(.62,.075,.12),.02,.025,belly,3); b.position.y=.02; f.add(b);
      const d=extrudeFlat(fishShape(.5,.035,.02),.012,.012,back,2); d.position.set(.02,.06,-.03); f.add(d);
      sphere(f,.022,[.27,.05,.035],dark,[1,1,1],8);
      f.rotation.z=.12*(k%2?1:-1); }
  }
  return g;
}

// ---- 每格的內容物（放在開門那一層的格子裡）----
function makeCompartmentProp(parent,pos){
  const type=tileTypes[pos], name=tileNames[pos];
  if(type==='dessert'){                                     // 拿不完：櫃子裡永遠放著一小堆
    const pile=[[-.18,0,.05,.25],[.18,0,-.04,-.35],[0,.07,0,.1]];
    pile.forEach(([x,y,z,r],k)=>{ const m=makeDessertModel(name); m.scale.setScalar(.62); m.position.set(x,y+(name==='巧克力'?k*.02:0),z); m.rotation.y=r; parent.add(m); });
  } else if(type==='box'){
    const carton=box(parent,[.62,.42,.5],[0,.21,0],mat('#ad815b')); carton.rotation.y=.12;
    const flap=box(parent,[.64,.05,.28],[0,.46,-.16],mat('#d0a47a')); flap.rotation.x=-.4;
    sphere(parent,.11,[.06,.43,.12],dark,[1,.3,.8]);
  } else if(type==='alarm'){                                // 店長裝的警報器：紅燈＋金屬底座＋一條線
    cylinder(parent,.2,.22,.12,[0,.06,0],steel,24);
    const bulb=sphere(parent,.17,[0,.2,0],mat('#ff5a4d',.25),[1,.8,1]); bulb.material=bulb.material.clone(); parent.userData.bulb=bulb;
    box(parent,[.05,.05,.4],[.22,.03,-.1],mat('#3c3c3c'));
  } else if(type==='start'){
    const mat1=cylinder(parent,.3,.3,.04,[0,.02,0],mat('#8fbf86'),24);
    sphere(parent,.09,[0,.12,0],mat('#fff4dc'),[1,.6,1]);
  } else if(type==='finish'){
    box(parent,[.05,.62,.05],[-.1,.31,0],steel); const flag=box(parent,[.36,.22,.03],[.09,.5,0],mat('#e9a36f'));
    for(let i=0;i<3;i++) box(parent,[.08,.07,.035],[-.03+i*.12,.53-(i%2)*.07,0],mat('#fff4e2'),false,false);
  }
}

const doorPanelMat=(c)=>mat(c,.7);
/** 起點：貓抓柱＋小貓門墊和「START 起點」立牌；終點：格子旗拱門＋裝滿點心的籃子 */
function buildStartFinish(group,pos,w){
  if(tileTypes[pos]==='start'){
    // 貓抓柱（麻繩柱、兩層平台、垂下來的小球）
    cylinder(group,.42,.48,.12,[0,.06,-.05],mat('#c9a57d',.8),28);
    const rope=mat('#d8bd8e',.95); cylinder(group,.12,.12,1.6,[0,.9,-.05],rope,18);
    for(let k=0;k<9;k++) box(group,[.26,.02,.26],[0,.2+k*.17,-.05],mat('#c4a272',.9),false,false);
    cylinder(group,.38,.38,.08,[0,1.72,-.05],mat('#f2c79a',.9),26); sphere(group,.3,[0,1.86,-.05],mat('#f6d8b0',.95),[1,.35,1],18);
    cylinder(group,.3,.3,.07,[0,1.05,-.05],mat('#f2c79a',.9),24);
    box(group,[.015,.45,.015],[.26,.8,-.05],mat('#9b6a45'),false,false); sphere(group,.07,[.26,.56,-.05],mat('#ef6f6f',.5),[1,1,1],12);
    // 立牌
    const post=box(group,[.07,1.25,.07],[-.5,.63,.15],mat('#a8693f'));
    const sign=roundedLabel('START 起點','#fff1d6','#a4532f'); sign.position.set(-.5,1.45,.2); sign.scale.set(1.05,.3,1); sign.material.depthTest=true; group.add(sign);
  } else {
    // 格子旗拱門（靠牆，不擋走道）＋旁邊裝滿點心的籃子
    for(const x of [-w/2+.12,w/2-.12]) cylinder(group,.06,.07,2.3,[x,1.15,-.25],mat('#a8693f'),12);
    const flagTex=(()=>{ const cv=document.createElement('canvas'); cv.width=256; cv.height=64; const c=cv.getContext('2d'); for(let i=0;i<16;i++) for(let j=0;j<4;j++){ c.fillStyle=(i+j)%2?'#3b3330':'#fff6e8'; c.fillRect(i*16,j*16,16,16);} const t=new THREE.CanvasTexture(cv); t.colorSpace=THREE.SRGBColorSpace; return t; })();
    const banner=new THREE.Mesh(new THREE.PlaneGeometry(w-.1,.32),new THREE.MeshStandardMaterial({map:flagTex,side:THREE.DoubleSide,roughness:.8})); banner.position.set(0,2.15,-.24); group.add(banner);
    const goal=roundedLabel('GOAL 終點','#ffe3c4','#a4532f'); goal.position.set(0,2.6,-.2); goal.scale.set(1.15,.32,1); goal.material.depthTest=true; group.add(goal);
    for(let k=0;k<6;k++) sphere(group,.07,[-w/2+.2+k*(w-.4)/5,1.92-Math.sin(k/5*Math.PI)*.12,-.22],mat(['#f0a36f','#f6d36a','#ef8f8f'][k%3],.5),[1,1,1],8);   // 小彩球
    const bk=new THREE.Group(); bk.position.set(.15,0,-.15); group.add(bk);
    cylinder(bk,.42,.34,.38,[0,.19,0],mat('#c99a5e',.9),24); for(let k=0;k<3;k++) cylinder(bk,.43-k*.02,.43-k*.02,.03,[0,.08+k*.12,0],mat('#b0824b'),24);
    ['鯛魚燒','巧克力','小魚乾'].forEach((n,k)=>{ const m=makeDessertModel(n); m.scale.setScalar(.5); m.position.set(-.15+k*.15,.36,(k%2)*.12-.06); m.rotation.y=k; bk.add(m); });
  }
  const label=roundedLabel(`${String(pos).padStart(2,'0')}  ${tileNames[pos]}`,'#fff7e9','#76513c');
  label.position.set(0,tileTypes[pos]==='finish'?3.0:2.3,0); label.scale.set(1.25,.29,1); group.add(label);
  Object.assign(group.userData,{doorPivot:null,compartment:null,label,doorOpen:0,doorTarget:0});
}
for(let pos=1;pos<=15;pos++){
  const L=cabinetLayout(pos), [tiers,openTier,color]=CAB_SPEC[pos];
  const group=new THREE.Group(); group.position.set(L.c[0],0,L.c[1]); group.rotation.y=L.yaw; scene.add(group); tileGroups[pos]=group;
  if(tileTypes[pos]==='start'||tileTypes[pos]==='finish'){                  // V6.6：起點、終點不是櫃子
    buildStartFinish(group,pos,L.w);
    tilePositions[pos]=new THREE.Vector3(L.stand[0],.19,L.stand[1]);
    tileFrames[pos]={along:new THREE.Vector3(L.along[0],0,L.along[1]),out:new THREE.Vector3(L.out[0],0,L.out[1])};
    continue;
  }
  const W=L.w-.06, H=tiers*TIER_H, body=mat(color,.75), trim=mat('#a87451',.7), inside=mat('#7a5238',.9);
  box(group,[W,.1,CAB_D],[0,.05,0],trim);                                   // 踢腳板
  box(group,[.07,H,CAB_D],[-W/2+.035,.1+H/2,0],body); box(group,[.07,H,CAB_D],[W/2-.035,.1+H/2,0],body);
  box(group,[W,H,.06],[0,.1+H/2,-CAB_D/2+.03],body);                       // 背板
  const top=new THREE.Mesh(new RoundedBoxGeometry(W+.08,.09,CAB_D+.08,3,.03),mat('#f3e2c6',.5)); top.position.set(0,.1+H+.045,0); top.castShadow=top.receiveShadow=true; group.add(top);
  let doorPivot=null, compartment=null;
  for(let t=0;t<tiers;t++){
    const y0=.1+t*TIER_H;
    box(group,[W-.1,.05,CAB_D-.06],[0,y0+.025,0],t===openTier?inside:body);  // 層板
    if(t===openTier){
      compartment=new THREE.Group(); compartment.position.set(0,y0+.05,-.03); group.add(compartment);
      box(compartment,[W-.14,TIER_H-.08,.02],[0,(TIER_H-.08)/2,-CAB_D/2+.07],inside,false,true);   // 深色內壁
      makeCompartmentProp(compartment,pos);
      // 會打開的那扇門：鉸鏈在左邊，門上有號碼牌和把手，邊框是貓爪色
      doorPivot=new THREE.Group(); doorPivot.position.set(-W/2+.07,y0+TIER_H/2,CAB_D/2); group.add(doorPivot);
      const dw=W-.14, door=new THREE.Mesh(new RoundedBoxGeometry(dw,TIER_H-.1,.06,3,.025),doorPanelMat('#fff3df')); door.position.set(dw/2,0,.03); door.castShadow=true; doorPivot.add(door);
      const frame=new THREE.Mesh(new THREE.TorusGeometry(.26,.025,8,32),mat('#d88d5c',.5)); frame.position.set(dw/2,.03,.07); doorPivot.add(frame);
      sphere(doorPivot,.045,[dw-.12,-.02,.08],mat('#d6a14e',.3,.4));
      const num=roundedLabel(String(pos).padStart(2,'0'),'#fff7ea','#8a5a3e'); num.position.set(dw/2,.03,.1); num.scale.set(.5,.17,1); doorPivot.add(num);
      group.userData.doorMat=door.material;
    } else {
      // 打不開的門：兩片關著的門板＋把手（只是裝飾）
      for(const s of [-1,1]){ const p=new THREE.Mesh(new RoundedBoxGeometry((W-.18)/2,TIER_H-.12,.05,2,.02),doorPanelMat(color)); p.position.set(s*(W-.14)/4,y0+TIER_H/2,CAB_D/2+.02); p.castShadow=true; group.add(p);
        sphere(group,.035,[s*.07,y0+TIER_H/2,CAB_D/2+.06],mat('#b98a5b',.4,.3)); }
    }
  }
  // 櫃頂的名牌（看得出這格是什麼）
  const label=roundedLabel(`${String(pos).padStart(2,'0')}  ${tileNames[pos]}`,'#fff7e9','#76513c');
  label.position.set(0,.1+H+.45,0); label.scale.set(1.25,.29,1); group.add(label);
  if(tileTypes[pos]==='alarm'){ const stripe=box(group,[W,.05,.04],[0,.1+H+.02,CAB_D/2+.02],mat('#d95f55')); }
  Object.assign(group.userData,{doorPivot,compartment,openTier,tiers,doorOpen:0,doorTarget:0,label});
  tilePositions[pos]=new THREE.Vector3(L.stand[0],.19,L.stand[1]);
  tileFrames[pos]={along:new THREE.Vector3(L.along[0],0,L.along[1]),out:new THREE.Vector3(L.out[0],0,L.out[1])};
}
/** 開門那一層裡面的世界座標（偷甜點時食物從這裡飛出來） */
function compartmentWorld(pos){ const g=tileGroups[pos]?.userData.compartment; return g?g.localToWorld(new THREE.Vector3(0,.25,.1)):tilePositions[pos].clone().setY(.8); }
/** 開門／關門：updateEffects 每格慢慢轉到 doorTarget（有貓站著的櫃子會打開） */
function setCabinetDoor(pos,open){ const g=tileGroups[pos]; if(g) g.userData.doorTarget=open?1:0; }
function updateCabinetDoors(){
  for(let pos=1;pos<=15;pos++){ const u=tileGroups[pos].userData; if(!u.doorPivot) continue;
    u.doorOpen+=(u.doorTarget-u.doorOpen)*.12; u.doorPivot.rotation.y=-2.7*u.doorOpen; }   // 門幾乎貼平到旁邊，不擋到貓
}

// ---- 貓窩：每隻貓一個圓形小窩，窩前面一個食物碗、一個水碗 ----
const plateGroups=[];
const MAX_CATS=4;
const NEST_Z=3.0;      // V6.1：貓窩放在後廚前方偏右的空地（不擋小貓從門走到左下角的路）
const plateLayout=(count)=>({1:[-1.8],2:[-2.7,-.9],3:[-3.6,-1.8,0]})[count]||[-4.4,-2.7,-1.0,.7];
const NEST_COLORS=['#f2a46c','#9aa3ad','#e9c6a0','#f3dcae'];
for(let i=0;i<MAX_CATS;i++){
  const pg=new THREE.Group(); pg.position.set(plateLayout(4)[i],.1,NEST_Z); scene.add(pg); plateGroups.push(pg);
  const c=NEST_COLORS[i];
  const bed=new THREE.Mesh(new THREE.TorusGeometry(.6,.2,16,40),mat(c,.95)); bed.rotation.x=-Math.PI/2; bed.position.y=.2; bed.scale.set(1,1,1.4); bed.castShadow=bed.receiveShadow=true; pg.add(bed);
  cylinder(pg,.66,.7,.16,[0,.08,0],mat(c,.95),36);
  const pillow=sphere(pg,.5,[0,.18,0],mat('#fff6e8',.95),[1,.22,1],28); pillow.receiveShadow=true;
  const hood=new THREE.Mesh(new THREE.SphereGeometry(.82,32,16,0,Math.PI*2,0,Math.PI*.42),mat(c,.95)); hood.material.side=THREE.DoubleSide;
  hood.position.set(0,.05,-.25); hood.scale.set(1,1.05,.9); hood.rotation.x=-.55; hood.castShadow=true; pg.add(hood);   // 窩的後面拱起來
  // 食物碗（裝偷回來的點心）＋水碗
  const bowl=new THREE.Group(); bowl.position.set(-.38,0,1.08); pg.add(bowl);
  const bowlMat=mat(['#e9875a','#7f8fa3','#d98a6a','#e7b55a'][i],.4);
  const outer=new THREE.Mesh(new THREE.CylinderGeometry(.38,.3,.18,32,1,true),bowlMat); outer.position.y=.09; outer.material.side=THREE.DoubleSide; outer.castShadow=true; bowl.add(outer);
  cylinder(bowl,.3,.3,.02,[0,.01,0],bowlMat,32);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(.38,.025,8,32),mat('#fff4e6',.4)); rim.rotation.x=Math.PI/2; rim.position.y=.18; bowl.add(rim);
  const water=new THREE.Group(); water.position.set(.48,0,1.08); pg.add(water);
  const wOuter=new THREE.Mesh(new THREE.CylinderGeometry(.27,.22,.16,28,1,true),mat('#dfe7ea',.3)); wOuter.material.side=THREE.DoubleSide; wOuter.position.y=.08; water.add(wOuter);
  cylinder(water,.25,.25,.11,[0,.06,0],new THREE.MeshStandardMaterial({color:'#8fd0ea',roughness:.08,metalness:.1,transparent:true,opacity:.85}),28);
  const wRim=new THREE.Mesh(new THREE.TorusGeometry(.27,.02,8,28),mat('#ffffff',.3)); wRim.rotation.x=Math.PI/2; wRim.position.y=.16; water.add(wRim);
  for(let j=0;j<2;j++){ const slot=new THREE.Group(); slot.position.set(j===0?-.11:.13,.1,j===0?-.04:.06); bowl.add(slot); slot.userData.item=null; }
  pg.userData.bowl=bowl;
  const tag=roundedLabel(['橘貓的窩','虎斑的窩','三花的窩','奶油的窩'][i]); tag.position.set(0,1.15,0); tag.scale.set(1.3,.28,1); pg.add(tag); pg.userData.tag=tag;
}
/** 食物碗裡第 slot 份點心的世界座標 */
function bowlSlotWorld(playerIndex,slot){ const b=plateGroups[playerIndex]?.userData.bowl; return b?b.localToWorld(new THREE.Vector3(slot===0?-.11:.13,.18,slot===0?-.04:.06)):new THREE.Vector3(); }

function legacyFaceTexture(kind, manager=false, mood='hungry') {
  const canvas=document.createElement('canvas'); canvas.width=512; canvas.height=512;
  const c=canvas.getContext('2d');
  c.clearRect(0,0,512,512);
  c.fillStyle=manager?'#7f858b':({orange:'#efb27a',tabby:'#858b91',calico:'#f5eee4',cream:'#f6dcae'}[kind]||'#e9b78d');
  c.beginPath(); c.ellipse(256,260,208,202,0,0,Math.PI*2); c.fill();
  if(kind==='tabby'&&!manager) { c.strokeStyle='#343b43'; c.lineWidth=22; for(let x of [150,205,307,362]) { c.beginPath(); c.moveTo(x,92); c.quadraticCurveTo(x-35,175,x,215); c.stroke(); } }
  if(kind==='calico'&&!manager) { c.fillStyle='#d9824e'; c.beginPath(); c.ellipse(160,120,72,48,-.4,0,Math.PI*2); c.fill(); c.fillStyle='#34343a'; c.beginPath(); c.ellipse(345,115,68,50,.4,0,Math.PI*2); c.fill(); }
  // Expressions are redrawn on the 2D face texture whenever the game state changes.
  c.fillStyle='#49352d';
  if(mood==='hungry') {
    for(const x of [184,328]) { c.beginPath(); c.ellipse(x,250,19,25,0,0,Math.PI*2); c.fill(); }
    c.fillStyle='#fff'; for(const x of [178,322]) { c.beginPath(); c.arc(x,239,7,0,Math.PI*2); c.fill(); }
    c.fillStyle='#d98d8a'; c.beginPath(); c.ellipse(256,320,24,31,0,0,Math.PI*2); c.fill();
    c.fillStyle='#78c9ec'; c.beginPath(); c.arc(288,342,8,0,Math.PI*2); c.fill();
  } else if(mood==='scared') {
    for(const x of [184,328]) { c.beginPath(); c.arc(x,245,31,0,Math.PI*2); c.fill(); }
    c.fillStyle='#fff'; for(const x of [184,328]) { c.beginPath(); c.arc(x,238,12,0,Math.PI*2); c.fill(); }
    c.strokeStyle='#49352d'; c.lineWidth=9; c.beginPath(); c.moveTo(224,300); c.quadraticCurveTo(256,350,288,300); c.stroke();
  } else if(mood==='sad') {
    for(const x of [184,328]) { c.beginPath(); c.ellipse(x,250,23,17,0,0,Math.PI*2); c.fill(); }
    c.fillStyle='#78c9ec'; for(const x of [180,332]) { c.beginPath(); c.ellipse(x,292,13,24,.15,0,Math.PI*2); c.fill(); }
    c.strokeStyle='#49352d'; c.lineWidth=8; c.beginPath(); c.moveTo(222,335); c.quadraticCurveTo(256,300,290,335); c.stroke();
  } else if(mood==='smug') {
    c.lineWidth=10; c.beginPath(); c.moveTo(150,242); c.lineTo(213,225); c.moveTo(300,225); c.lineTo(363,242); c.stroke();
    c.beginPath(); c.moveTo(235,318); c.quadraticCurveTo(282,350,320,300); c.stroke();
  } else if(mood==='angry') {
    c.lineWidth=13; c.beginPath(); c.moveTo(145,208); c.lineTo(218,238); c.moveTo(294,238); c.lineTo(367,208); c.stroke();
    c.beginPath(); c.ellipse(184,252,22,30,0,0,Math.PI*2); c.ellipse(328,252,22,30,0,0,Math.PI*2); c.fill();
    c.beginPath(); c.ellipse(256,330,43,32,0,0,Math.PI*2); c.fill();
  } else {
    for(const x of [184,328]) { c.beginPath(); c.ellipse(x,245,20,30,0,0,Math.PI*2); c.fill(); }
    c.fillStyle='#fff'; for(const x of [178,322]) { c.beginPath(); c.arc(x,235,7,0,Math.PI*2); c.fill(); }
    c.fillStyle='#d98d8a'; c.beginPath(); c.moveTo(244,290); c.quadraticCurveTo(256,278,268,290); c.quadraticCurveTo(256,307,244,290); c.fill();
    c.strokeStyle='#49352d'; c.lineWidth=7; c.lineCap='round'; c.beginPath(); c.moveTo(256,302); c.quadraticCurveTo(230,335,211,315); c.moveTo(256,302); c.quadraticCurveTo(282,335,301,315); c.stroke();
  }
  c.strokeStyle='#6c5142'; c.lineWidth=4;
  for(const side of [-1,1]) for(let k=0;k<2;k++) { c.beginPath(); c.moveTo(side*310,300+k*22,); c.lineTo(side*420,285+k*35); c.stroke(); }
  if(manager) {
    c.fillStyle='#25272b'; c.beginPath(); c.ellipse(328,240,84,72,-.2,0,Math.PI*2); c.fill();
    c.strokeStyle='#8e4039'; c.lineWidth=9; c.beginPath(); c.moveTo(120,170); c.lineTo(215,225); c.stroke();
    c.fillStyle='#fff'; c.font='bold 30px sans-serif'; c.fillText('!',245,390);
  }
  const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace; texture.needsUpdate=true; return texture;
}

// V4.1: faces come from the shared CatArt painter (same art as the web-page portraits), cached per mood.
const faceCache=new Map();
function createFaceTexture(kind, manager=false, mood='hungry') {
  const key=`${manager?'manager':kind}|${mood}`;
  if(faceCache.has(key)) return faceCache.get(key);
  let texture;
  if(window.CatArt) {
    const canvas=document.createElement('canvas'); canvas.width=512; canvas.height=512;
    window.CatArt.drawFace(canvas.getContext('2d'),kind,manager,mood);
    texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace; texture.needsUpdate=true;
  } else texture=legacyFaceTexture(kind,manager,mood);
  texture.userData={shared:true}; faceCache.set(key,texture); return texture;
}

// V4.2 cat model: one soft, chubby silhouette. A chest ruff + cheek fluff join head and body,
// the face is a lit decal wrapped on the head sphere (no flat plane), and every limb is a pivot.
function faceDecalTexture(kind, manager, mood) {
  const key=`decal|${manager?'manager':kind}|${mood}`;
  if(faceCache.has(key)) return faceCache.get(key);
  const canvas=document.createElement('canvas'); canvas.width=512; canvas.height=512;
  if(window.CatArt) window.CatArt.drawFace(canvas.getContext('2d'),kind,manager,mood,{decal:true});
  const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace; texture.anisotropy=4;
  texture.userData={shared:true}; faceCache.set(key,texture); return texture;
}
function createUprightCat(kind, name, manager=false) {
  const root=new THREE.Group(); root.rotation.order='YXZ';
  const rig=new THREE.Group(); root.add(rig);               // squash / lean / pitch happen on the rig
  const colors={orange:'#e99a60',tabby:'#8a9199',calico:'#f4ece2',cream:'#f1d7a6',manager:'#858b91'};
  const lights={orange:'#f8d6b2',tabby:'#c9ccd0',calico:'#fffaf2',cream:'#fff4dc',manager:'#c4c7cb'};
  const key=manager?'manager':kind;
  const fur=new THREE.MeshStandardMaterial({color:colors[key],roughness:.92});
  const lightFur=new THREE.MeshStandardMaterial({color:lights[key],roughness:.95});
  const pink=mat('#e59c98',.7);
  // body (pear shape) + belly + chest ruff that bridges into the head
  sphere(rig,.6,[0,.78,0],fur,[.95,.98,1.08],28);
  sphere(rig,.42,[0,.72,.36],lightFur,[.88,.95,.55],24);
  sphere(rig,.36,[0,1.2,.26],lightFur,[1.15,.62,.75],24);
  // head with cheek fluff
  const headY=1.66;
  const head=new THREE.Group(); head.position.set(0,headY,.1); rig.add(head);
  const skull=sphere(head,.5,[0,0,0],fur,[1.1,.95,.95],32);
  for(const x of [-1,1]) sphere(head,.2,[x*.4,-.16,.16],fur,[1.05,.78,.8],18);
  // face decal: a slightly larger sphere patch covering the front of the head, lit like the fur
  const initialMood=manager?'idle':'hungry';
  const faceMaterial=new THREE.MeshStandardMaterial({map:faceDecalTexture(kind,manager,initialMood),transparent:true,alphaTest:.04,roughness:.85,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  const decal=new THREE.Mesh(new THREE.SphereGeometry(.5*1.015,40,32,Math.PI/2-1.05,2.1,Math.PI/2-1.0,2.0),faceMaterial);
  decal.scale.set(1.1,.95,.95); decal.renderOrder=2; head.add(decal);
  // ears (rounded cones, pink inside) — parented to the head so they move with it
  const ears=[];
  for(const x of [-1,1]) {
    const ear=new THREE.Group(); ear.position.set(x*.3,.36,-.02); ear.rotation.z=-x*.32; head.add(ear);
    const outer=new THREE.Mesh(new THREE.ConeGeometry(.19,.4,20),fur); outer.position.y=.12; outer.castShadow=true; ear.add(outer);
    const inner=new THREE.Mesh(new THREE.ConeGeometry(.11,.26,16),pink); inner.position.set(0,.08,.07); inner.scale.z=.45; ear.add(inner);
    ears.push(ear);
  }
  // back legs (hip pivots) and front legs (shoulder pivots)
  const backLegs=[];
  for(const x of [-1,1]) {
    const hip=new THREE.Group(); hip.position.set(x*.32,.52,-.18); rig.add(hip);
    sphere(hip,.27,[0,-.08,0],fur,[.78,1,1.12],18);
    sphere(hip,.16,[0,-.4,.13],lightFur,[1,.6,1.3],16);
    backLegs.push(hip);
  }
  const frontPaws=[];
  for(const x of [-1,1]) {
    const shoulder=new THREE.Group(); shoulder.position.set(x*.27,.92,.32); rig.add(shoulder);
    cylinder(shoulder,.11,.12,.58,[0,-.3,0],fur,16);
    sphere(shoulder,.14,[0,-.6,.05],lightFur,[1,.62,1.2],16);
    frontPaws.push(shoulder);
  }
  // tail on its own pivot so it can sway
  const tailPivot=new THREE.Group(); tailPivot.position.set(0,.5,-.52); rig.add(tailPivot);
  const points=[new THREE.Vector3(0,0,0),new THREE.Vector3(.25,.05,-.28),new THREE.Vector3(.45,.45,-.4),new THREE.Vector3(.35,.85,-.38)];
  const tail=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),28,.1,10,false),fur); tail.castShadow=true; tailPivot.add(tail);
  sphere(tailPivot,.1,[.35,.85,-.38],kind==='calico'&&!manager?mat('#34343a'):fur,[1,1,1],12);
  // coat patterns
  if(kind==='tabby'&&!manager) {
    const stripe=mat('#3d434b',.9);
    for(let i=0;i<4;i++){ const st=sphere(rig,.6*1.01,[0,.78,0],stripe,[.95,.98,1.08],24); st.geometry.dispose(); st.geometry=new THREE.SphereGeometry(.6*1.012,24,6,Math.PI*1.18,Math.PI*.64,.55+i*.28,.07); }
    for(const x of [-1,1]) { const st=sphere(hip0(backLegs,x),.27,[0,-.08,0],stripe,[.8,1,1.14],12); st.geometry.dispose(); st.geometry=new THREE.SphereGeometry(.275,12,4,x<0?Math.PI:0,Math.PI,.7,.12); }
  }
  if(kind==='calico'&&!manager) {
    sphere(rig,.3,[-.28,1.0,-.3],mat('#d77e4e',.9),[1,.75,.8],18);
    sphere(rig,.26,[.3,.86,-.36],mat('#34343a',.9),[1,.75,.8],18);
  }
  if(manager) {
    const apron=box(rig,[.74,.7,.06],[0,.72,.6],mat('#efe8d8')); apron.rotation.x=-.12;
    box(rig,[.8,.05,.05],[0,1.06,.56],mat('#efe8d8'));
    const apronTag=roundedLabel('CHEF','#fff4df','#72523e'); apronTag.position.set(0,.78,.67); apronTag.scale.set(.55,.16,1); rig.add(apronTag);
    // chef cap
    cylinder(head,.3,.27,.22,[0,.46,-.02],mat('#fbf7ef'),24); sphere(head,.32,[0,.6,-.02],mat('#fbf7ef'),[1,.55,1],20);
    // right arm on a shoulder pivot, holding the rolling pin (swings down for a spanking)
    const arm=new THREE.Group(); arm.position.set(.5,1.15,.12); arm.rotation.x=-.35; rig.add(arm);
    cylinder(arm,.11,.12,.5,[0,.22,0],fur,14); sphere(arm,.14,[0,.48,0],lightFur,[1,.8,1]);
    const pin=cylinder(arm,.075,.075,1.05,[0,.62,.25],mat('#c99566'),18); pin.rotation.x=Math.PI/2;
    for(const z of [-.32,.82]) { const h=cylinder(arm,.042,.042,.24,[0,.62,z],mat('#8b5a35'),12); h.rotation.x=Math.PI/2; }
    root.userData.pin=arm;
  }
  const nameTag=roundedLabel(name, '#fff8e9','#654632'); nameTag.position.set(0,2.62,.1); nameTag.scale.set(1.15,.29,1); root.add(nameTag);
  Object.assign(root.userData,{kind,name,manager,nameSprite:nameTag,faceMaterial,mood:initialMood,frontPaws,backLegs,rig,head,ears,tailPivot,decal:true});
  return root;
}
function hip0(legs,x){ return legs[x<0?0:1]; }
function createCat(kind, name, manager=false) {
  const cat=manager?createUprightCat(kind,name,true):createQuadCat(kind,name);
  if(catModels) applyCatModel(cat, manager?'manager':kind);
  return cat;
}

// ---------------------------------------------------------------------------
// V4.5：Blender 建模的小貓（static/models/cats.glb；原始檔 cats.blend；腳本 tools/build_cats_v45.py）
// 玩家貓是四腳站立的模型，軸心和 createQuadCat() 完全一樣（前腳、後腳、頭、尾巴），所以步態、
// 撲跳、躲箱、吃飽肚子鼓起等動畫都不用改。店長是站立模型，保留原本會揮的擀麵杖手臂（userData.pin）。
// 模型載入失敗時，保留上面用球體拼的貓。
// ---------------------------------------------------------------------------
let catModels=null;
const BELLY_BASE=[.66,.5,1.05];   // 原本 belly 的縮放；結尾吃飽時會設成 (.9,.75,1.2)
function applyCatModel(cat, kind) {
  const tpl=catModels?.getObjectByName(`Cat_${kind}`); if(!tpl) return;
  const src=tpl.clone(true), u=cat.userData, rig=u.rig;
  const keep=new Set([u.pin].filter(Boolean));
  [...rig.children].forEach(ch=>{ if(!keep.has(ch)) rig.remove(ch); });
  const get=(n)=>src.getObjectByName(`${kind}_${n}`);
  const parts={}; ['Body','Belly','Head','Face','Tail','EarL','EarR','FrontL','FrontR','BackL','BackR'].forEach(n=>parts[n]=get(n));
  src.traverse(o=>{ if(o.isMesh){ o.castShadow=true; o.receiveShadow=true; } });
  [...src.children].forEach(ch=>rig.add(ch));
  parts.Face.material=u.faceMaterial; parts.Face.renderOrder=2; parts.Face.castShadow=false;
  let belly=u.belly;
  if(parts.Belly) {                    // 包一層：外層沿用原本的 belly 縮放數值，內層抵銷回模型原本大小
    belly=new THREE.Group(); belly.position.copy(parts.Belly.position); parts.Belly.parent.add(belly);
    belly.add(parts.Belly); parts.Belly.position.set(0,0,0); parts.Belly.scale.set(1/BELLY_BASE[0],1/BELLY_BASE[1],1/BELLY_BASE[2]);
    belly.scale.set(...BELLY_BASE);
  }
  if(kind==='manager' && u.pin) rig.add(u.pin);
  Object.assign(u,{ modelLoaded:true, head:parts.Head, ears:[parts.EarL,parts.EarR],
    frontPaws:[parts.FrontL,parts.FrontR], backLegs:[parts.BackL,parts.BackR], tailPivot:parts.Tail, belly,
    headTop:u.quad?1.36+.42:u.headTop });
}
new GLTFLoader().load(new URL('./models/cats.glb', import.meta.url).href, (gltf)=>{
  catModels=gltf.scene;
  playerCats.forEach(cat=>applyCatModel(cat, cat.userData.kind));
  applyCatModel(managerCat,'manager');
  document.body.dataset.catModels='glb';
}, undefined, (err)=>{ console.warn('cats.glb 載入失敗，保留內建小貓：', err); document.body.dataset.catModels='fallback'; });

// V4.3 player cats stand and walk on all four legs (head in front, facing +z).
const CAT_SIZE=.7;   // four-legged cats fit 2–4 per tile
function createQuadCat(kind, name) {
  const root=new THREE.Group(); root.rotation.order='YXZ';
  const rig=new THREE.Group(); root.add(rig);
  const colors={orange:'#e99a60',tabby:'#8a9199',calico:'#f4ece2',cream:'#f1d7a6'};
  const lights={orange:'#f8d6b2',tabby:'#c9ccd0',calico:'#fffaf2',cream:'#fff4dc'};
  const fur=new THREE.MeshStandardMaterial({color:colors[kind]||colors.orange,roughness:.92});
  const lightFur=new THREE.MeshStandardMaterial({color:lights[kind]||lights.orange,roughness:.95});
  const pink=mat('#e59c98',.7);
  const BODY_SCALE=[.8,.74,1.3];
  // torso (long, horizontal) + belly + chest + neck bridging into the head
  sphere(rig,.5,[0,.82,0],fur,BODY_SCALE,30);
  const belly=sphere(rig,.4,[0,.68,.06],lightFur,[.66,.5,1.05],24);
  sphere(rig,.3,[0,.9,.5],lightFur,[.95,1.05,.7],20);
  sphere(rig,.3,[0,1.1,.56],fur,[1,1.1,1],20);
  // head (front, slightly raised)
  const headR=.44, headY=1.36, headZ=.8;
  const head=new THREE.Group(); head.position.set(0,headY,headZ); rig.add(head);
  sphere(head,headR,[0,0,0],fur,[1.1,.95,.95],32);
  for(const x of [-1,1]) sphere(head,.18,[x*.36,-.14,.13],fur,[1.05,.78,.8],18);
  const faceMaterial=new THREE.MeshStandardMaterial({map:faceDecalTexture(kind,false,'hungry'),transparent:true,alphaTest:.04,roughness:.85,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
  const decal=new THREE.Mesh(new THREE.SphereGeometry(headR*1.015,40,32,Math.PI/2-.93,1.86,Math.PI/2-1.0,1.84),faceMaterial);   // features sit a bit higher and larger
  decal.scale.set(1.1,.95,.95); decal.renderOrder=2; head.add(decal);
  const ears=[];
  for(const x of [-1,1]) {
    const ear=new THREE.Group(); ear.position.set(x*.27,.31,-.04); ear.rotation.z=-x*.3; head.add(ear);
    const outer=new THREE.Mesh(new THREE.ConeGeometry(.17,.36,20),fur); outer.position.y=.11; outer.castShadow=true; ear.add(outer);
    const inner=new THREE.Mesh(new THREE.ConeGeometry(.1,.23,16),pink); inner.position.set(0,.07,.06); inner.scale.z=.45; ear.add(inner);
    ears.push(ear);
  }
  // four legs on pivots: [front-left, front-right] and [back-left, back-right]; paws touch the table
  const leg=(x,y,z,back)=>{ const piv=new THREE.Group(); piv.position.set(x,y,z); rig.add(piv);
    if(back) sphere(piv,.24,[0,-.04,-.02],fur,[.78,1.05,1.1],18);
    cylinder(piv,back?.13:.12,.1,.56,[0,-.32,0],fur,16); sphere(piv,back?.15:.13,[0,-.08,0],fur,[1,1.2,1],14);
    sphere(piv,.13,[0,-.62,.05],lightFur,[1,.6,1.25],16); return piv; };
  const frontPaws=[leg(-.24,.76,.5,false),leg(.24,.76,.5,false)];
  const backLegs=[leg(-.26,.78,-.44,true),leg(.26,.78,-.44,true)];
  // tail rises from the rump
  const tailPivot=new THREE.Group(); tailPivot.position.set(0,.98,-.6); rig.add(tailPivot);
  const pts=[new THREE.Vector3(0,0,0),new THREE.Vector3(0,.12,-.3),new THREE.Vector3(.05,.5,-.48),new THREE.Vector3(0,.88,-.4)];
  const tail=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),28,.09,10,false),fur); tail.castShadow=true; tailPivot.add(tail);
  sphere(tailPivot,.09,[0,.88,-.4],kind==='calico'?mat('#34343a'):fur,[1,1,1],12);
  // coat patterns
  if(kind==='tabby') {
    const stripe=mat('#3d434b',.9); const holder=new THREE.Group(); holder.position.set(0,.82,0); holder.scale.set(...BODY_SCALE); rig.add(holder);
    for(let i=0;i<5;i++){ const band=new THREE.Mesh(new THREE.SphereGeometry(.5*1.012,24,2,Math.PI*1.12,Math.PI*.76,.75+i*.38,.1),stripe); band.rotation.x=Math.PI/2; holder.add(band); }
    for(const p of backLegs){ const band=new THREE.Mesh(new THREE.TorusGeometry(.105,.025,6,16),stripe); band.position.y=-.3; band.rotation.x=Math.PI/2; p.add(band); }
    for(const x of [-1,1]) { const st=new THREE.Mesh(new THREE.TorusGeometry(.1,.022,6,16),stripe); st.position.set(x*.24-.0,.48,.5); st.rotation.x=Math.PI/2; rig.add(st); }
  }
  if(kind==='calico') {
    sphere(rig,.28,[-.2,1.02,-.22],mat('#d77e4e',.9),[1,.5,1.1],18);
    sphere(rig,.24,[.22,1.0,.18],mat('#34343a',.9),[1,.5,1.1],18);
    sphere(head,.16,[-.2,.26,-.08],mat('#d77e4e',.9),[1,.5,1],14);
  }
  const nameTag=roundedLabel(name,'#fff8e9','#654632'); nameTag.position.set(0,2.35,.35); nameTag.scale.set(1.15,.29,1); root.add(nameTag);
  root.userData.baseScale=CAT_SIZE; root.scale.setScalar(CAT_SIZE);
  Object.assign(root.userData,{kind,name,manager:false,nameSprite:nameTag,faceMaterial,mood:'hungry',frontPaws,backLegs,rig,head,ears,tailPivot,belly,decal:true,quad:true,headTop:headY+headR*.95});
  return root;
}


const playerCats=[];
const BAR_FACE=1.05;   // V6.0：店長平常站在吧檯後面，面向前廳的客人
const managerCat=createCat('manager','海盜店長',true); managerCat.position.set(5.2,0,1.4); managerCat.rotation.y=BAR_FACE; managerCat.visible=true; managerCat.scale.set(.86,.86,.86); scene.add(managerCat);   // V4.3: off-stage (behind the door) until an alarm
const alarmLight=new THREE.PointLight('#ff3e36',0,16,2); alarmLight.position.set(-3,4.2,-2.6); scene.add(alarmLight);
const sirenGroup=new THREE.Group(); sirenGroup.position.set(DOOR_X-.32,3.32,DOOR_Z); scene.add(sirenGroup);   // V6.0：警報燈裝在門上方（後廚那一側）
cylinder(sirenGroup,.27,.27,.13,[0,0,0],mat('#b83e36'),24);
const sirenBulb=sphere(sirenGroup,.2,[0,.2,0],mat('#ff554b',.2),[1,.8,1]);
const defaultNames=['橘橘','灰灰','花花','奶奶'];
for(let i=0;i<MAX_CATS;i++) { const cat=createCat(['orange','tabby','calico','cream'][i],defaultNames[i]); cat.visible=i<3; scene.add(cat); playerCats.push(cat); }
let activeCount=3;
const activeCats=()=>playerCats.slice(0,activeCount);

// Independent tile-slot placement keeps multiple cats from occupying the same exact point.
// V5.0：offset = [沿著路線, 往中間]，所以左右兩排的貓也會排在櫃子前面，不會撞進櫃子
function slotOffset(tileIndex, off){
  const base=tilePositions[tileIndex]||tilePositions[1], f=tileFrames[tileIndex]||tileFrames[1];
  return new THREE.Vector3(base.x+f.along.x*off[0]+f.out.x*off[1],.11,base.z+f.along.z*off[0]+f.out.z*off[1]);
}
// ---------------------------------------------------------------------------
// V6.3：小貓平常待在自己的窩裡，輪到牠才出現在自己的櫃子前；偷到的點心叼回窩、放進碗裡再休息。
//   這樣同一時間只有一隻貓在櫃子前走動，不會穿過別的貓。
// ---------------------------------------------------------------------------
function nestSpot(i){ const pg=plateGroups[i]; return pg?new THREE.Vector3(pg.position.x,.24,pg.position.z-.05):new THREE.Vector3(-2,.11,3); }
function nestApproach(i){ const n=nestSpot(i); return new THREE.Vector3(n.x,.11,n.z-1.75); }   // 窩後面的空地（在貓窩那一排的後面）
function frameAt(cat){ if(!cat.userData.onBoard) return {along:new THREE.Vector3(1,0,0),out:new THREE.Vector3(0,0,1)}; return tileFrames[nearestTile(cat.position)]||tileFrames[1]; }
/** 鏡頭正對著小貓面前的櫃子（左牆的櫃子就從右邊看過去） */
function followShotFor(x,z,out){ return {position:[x+out.x*5.4,4.4,z+out.z*5.4], target:[x-out.x*.7,1.0,z-out.z*.7]}; }
function sitInNest(cat,i){ cat.position.copy(nestSpot(i)); cat.rotation.set(0,0,0); poseReset(cat); cat.userData.onBoard=false; }
/** 出現在櫃子前：一團小煙霧，貓咪從煙裡蹦出來 */
async function popAtTile(cat,i,tile,players){
  const at=tileSlot(tile,i,players); cat.userData.onBoard=true; cat.userData.performing=true;
  const puff=new THREE.Group(); puff.position.copy(at); scene.add(puff);
  for(let k=0;k<7;k++) sphere(puff,.22,[Math.cos(k)*.35,.35+(k%3)*.15,Math.sin(k)*.3],new THREE.MeshStandardMaterial({color:'#f6ecdf',transparent:true,opacity:.85,roughness:1}),[1,.8,1],10);
  cat.position.copy(at); cat.rotation.set(0,0,0); const s0=cat.userData.baseScale||1;
  await animateFor(220,(t)=>{ cat.scale.setScalar(s0*(.2+.8*easeInOut(t))); puff.children.forEach(p=>{p.scale.setScalar(1+t);p.material.opacity=.85*(1-t);}); });
  cat.scale.setScalar(s0); scene.remove(puff); disposeTree(puff);
}
/** 走回自己的窩（可選擇嘴裡叼著點心，到窩後放進碗裡） */
async function walkHome(i, carry=null, slot=0){
  const cat=playerCats[i]; if(!cat) return;
  const u=cat.userData; u.performing=true;
  const pts=[cat.position.clone(), nestApproach(i), nestSpot(i).setY(.11)];
  await walkPath(cat,pts,10,()=>{ if(u.rig) u.rig.position.y=-.03; gait(u,Math.sin(performance.now()*.02),.45); });
  poseReset(cat);
  if(carry){ const dest=bowlSlotWorld(i,slot); const from=carry.getWorldPosition(new THREE.Vector3()); scene.attach(carry);
    await animateFor(220,(t)=>{ carry.position.lerpVectors(from,dest,easeInOut(t)); carry.position.y+=Math.sin(t*Math.PI)*.4; });
    scene.remove(carry); disposeTree(carry); makeConfetti(dest.clone(),12); }
  sitInNest(cat,i); u.performing=false; u.sitting=true; u.wander={mode:'sit',until:performance.now()+2500+Math.random()*2500,path:[]};   // V6.4：放好點心先坐一下，再出去散步
  setMood(cat,'happy'); setTimeout(()=>setMood(cat,'hungry'),600);
}
// ---------------------------------------------------------------------------
// V6.4 小貓在後廚裡到處走走：沒輪到的貓會散步、聞聞地板、回窩坐一下；輪到牠時自己走回
// 自己那格櫃子前面的數字地墊上擲骰子。所有走動都經過「避讓」：
//   - 貓和貓、貓和店長之間至少保持一段距離（正在演出的貓、店長優先，散步的貓讓路）
//   - 貓窩（含食物碗、水碗）是障礙物，散步時繞過去，只有自己回窩時可以走進去
//   - 散步範圍限制在後廚中間的地板，不會走進櫃子或穿牆
// ---------------------------------------------------------------------------
const ROAM_MIN={x:-9.7,z:-2.8}, ROAM_MAX={x:1.4,z:6.0};          // 散步範圍（櫃子前的走道留給輪到的貓）
const WALK_MIN={x:-11.95,z:-4.75}, WALK_MAX={x:1.95,z:6.4};       // 回到櫃子前時可以走到的範圍
const CAT_GAP=1.05, MANAGER_GAP=1.35;
let crowdState=null, roamDuringScript=false, crowdLast=0;
function nestObstacles(){ return plateGroups.map((pg,i)=>({i,x:pg.position.x,z:pg.position.z+.45,r:1.15,on:pg.visible})).filter(o=>o.on); }
function segHitsCircle(ax,az,bx,bz,o,pad=0){
  const dx=bx-ax, dz=bz-az, L=dx*dx+dz*dz||1e-6, t=Math.max(0,Math.min(1,((o.x-ax)*dx+(o.z-az)*dz)/L));
  const px=ax+dx*t, pz=az+dz*t; return Math.hypot(px-o.x,pz-o.z)<o.r+pad;
}
/** 規劃一條繞過貓窩的路（最多加一個轉折點） */
function planAround(from,to,ignoreNest=-1){
  const obs=nestObstacles().filter(o=>o.i!==ignoreNest);
  const hit=obs.find(o=>segHitsCircle(from.x,from.z,to.x,to.z,o,.25));
  if(!hit) return [to.clone()];
  // 從貓窩那一排的後面繞（z 比較小的一側是空地）
  const behind=new THREE.Vector3(Math.max(ROAM_MIN.x,Math.min(ROAM_MAX.x,hit.x)), to.y, hit.z-hit.r-.75);
  return [behind,to.clone()];
}
function randomRoamPoint(cat){
  const obs=nestObstacles();
  for(let k=0;k<14;k++){
    const p=new THREE.Vector3(ROAM_MIN.x+Math.random()*(ROAM_MAX.x-ROAM_MIN.x),.11,ROAM_MIN.z+Math.random()*(ROAM_MAX.z-ROAM_MIN.z));
    if(obs.some(o=>Math.hypot(p.x-o.x,p.z-o.z)<o.r+.45)) continue;
    if(obs.some(o=>Math.abs(p.x-o.x)<1.2 && p.z>o.z-3.0 && p.z<o.z)) continue;   // 窩後面那條是回窩的路，不在那裡逗留
    if(p.x>.6 && p.z>-2.8 && p.z<1.9) continue;                                   // 門邊是到終點的貓排隊的地方
    if(cat.position.distanceTo(p)<2) continue;
    return p;
  }
  return new THREE.Vector3(-5,.11,-.5);
}
function releaseToRoam(cat,delay=500){ const u=cat.userData; u.onBoard=false; u.wander={mode:'idle',until:performance.now()+delay+Math.random()*900,path:[]}; }
// ---- V6.7：到終點的貓乖乖坐在門邊排隊等；全部到齊後，照到達終點的順序一隻一隻出門 ----
const finishOrder=[];
function waitSpot(k){ return new THREE.Vector3(1.55,.11,-2.0+k*.95); }      // 門邊沿著隔間牆排隊，第一個到的最靠近門
function sendToWait(i){
  const cat=playerCats[i]; if(!cat) return; const u=cat.userData;
  if(!finishOrder.includes(i)) finishOrder.push(i);
  const dest=waitSpot(finishOrder.indexOf(i));
  if((u.wander?.mode==='toWait'||u.wander?.mode==='doneSit') && u.wander.dest?.distanceTo(dest)<.05) return;
  u.onBoard=false; u.sitting=false; poseReset(cat);
  u.wander={mode:'toWait',dest,path:planAround(cat.position,dest,-1),since:performance.now()};
}
function sitAtDoor(cat){ const u=cat.userData; poseReset(cat); cat.rotation.set(0,-Math.PI/2,0); if(u.rig){ u.rig.rotation.x=-.22; u.rig.position.y=-.05; } u.wander.mode='doneSit'; }
/** V6.6：下一隻貓先走到自己那格旁邊（離賽道一步）等著，輪到時只要一步就站上地墊 */
function readySpot(tile){ const base=tilePositions[tile]||tilePositions[1], f=tileFrames[tile]||tileFrames[1]; return new THREE.Vector3(base.x+f.out.x*1.55+f.along.x*.35,.11,base.z+f.out.z*1.55+f.along.z*.35); }
function callToReady(i){
  const cat=playerCats[i], st=crowdState; if(!cat||!st) return;
  const u=cat.userData; if(u.onBoard||u.performing) return;
  const p=st.players?.[i]; if(!p||p.finished) return;
  const dest=readySpot(p.pos);
  if((u.wander?.mode==='ready'||u.wander?.mode==='waiting') && u.wander.dest?.distanceTo(dest)<.05) return;
  if(u.wander?.mode==='return') return;
  u.wander={mode:'ready',dest,path:planAround(cat.position,dest,-1),since:performance.now()};
  if(u.sitting){ u.sitting=false; poseReset(cat); }
}
function nextPlayerAfter(st,cur){ const n=Math.min(activeCount,st.players.length); for(let k=1;k<=n;k++){ const j=(cur+k)%n; if(!st.players[j]?.finished && j!==cur) return j; } return -1; }
/** 輪到這隻貓：牠自己走回目前那格櫃子前的數字地墊 */
function callToTile(i){
  const cat=playerCats[i], st=crowdState; if(!cat||!st) return;
  const u=cat.userData; if(u.onBoard||u.performing) return;
  const p=st.players?.[i]; if(!p||p.finished) return;
  const dest=tileSlot(p.pos,i,st.players);
  if(u.wander?.mode==='return' && u.wander.dest?.distanceTo(dest)<.05) return;
  u.wander={mode:'return',dest,path:planAround(cat.position,dest,-1),since:performance.now()};
  if(u.sitting){ u.sitting=false; poseReset(cat); }
}
/** Give the approaching cat a moment to arrive, then bring it onto its tile in a puff. */
async function ensureAtTile(cat,i,tile,players){
  const u=cat.userData; if(u.onBoard) return;
  if(u.wander?.mode!=='return') callToTile(i);
  const t0=performance.now();
  while(!u.onBoard && performance.now()-t0<300) await sleep(50);
  if(!u.onBoard){ await popAtTile(cat,i,tile,players); arriveAtTile(cat,tile); }
}
function arriveAtTile(cat,tile){
  const u=cat.userData; u.onBoard=true; u.wander={mode:'tile',path:[]}; poseReset(cat);
  const fr=tileFrames[tile]; cat.rotation.set(0,fr?Math.atan2(fr.out.x,fr.out.z):0,0);
}
function priority(cat){ const u=cat.userData; if(u.manager||u.performing||u.onBoard) return 3; if(['return','ready','waiting','toWait','doneSit'].includes(u.wander?.mode)) return 2; return 1; }
function updateCrowd(now){
  const dt=Math.min(.05,(now-(crowdLast||now))/1000); crowdLast=now;
  const cats=playerCats.slice(0,activeCount).filter(c=>c.visible);
  // V6.6：別的貓在演出（擲骰、叼食物）時大家照樣散步；店長進後廚（或警報響）時，所有貓原地發抖
  const scared=sirenWaiting || now<alarmPulseUntil || (managerCat.visible && managerCat.position.x<DOOR_X+.4);
  const frozen=scared;
  cats.forEach(cat=>{ const u=cat.userData; if(u.performing) return;
    if(scared){ if(!u.trembling){ u.trembling=true; u.moodBeforeScare=u.mood; setMood(cat,'scared'); poseReset(cat); }
      if(u.rig){ u.rig.rotation.z=Math.sin(now*.07+cat.id)*.06; u.rig.position.x=Math.sin(now*.11+cat.id)*.025; u.rig.scale.set(1.04,.92,1.04); } }
    else if(u.trembling){ u.trembling=false; if(u.rig){ u.rig.rotation.z=0; u.rig.position.x=0; u.rig.scale.set(1,1,1); } setMood(cat,u.moodBeforeScare==='scared'?'hungry':(u.moodBeforeScare||'hungry')); } });
  const obs=nestObstacles();
  cats.forEach((cat,i)=>{
    const u=cat.userData, w=u.wander; if(!w || u.performing) return;
    if(u.onBoard && !crowdState?.players?.[playerCats.indexOf(cat)]?.finished) return;
    if(frozen) return;
    const idx=playerCats.indexOf(cat);
    if(crowdState?.players?.[idx]?.finished && w.mode!=='toWait' && w.mode!=='doneSit' && scriptDepth===0){ sendToWait(idx); return; }   // 到終點了 → 去門邊排隊
    if(w.mode==='waiting'||w.mode==='doneSit') return;
    if(w.mode==='idle'||w.mode==='sit'){
      if(now<w.until) return;
      if(u.sitting){ u.sitting=false; poseReset(cat); }
      const goNest=Math.random()<.45;                                  // V6.7：比較常回窩坐一下，畫面不會太亂
      const dest=goNest?nestSpot(idx).setY(.11):randomRoamPoint(cat);
      Object.assign(w,{mode:goNest?'nest':'walk',dest,path:planAround(cat.position,dest,goNest?idx:-1),since:now,best:1e9});
    }
    if(!w.path?.length) return;
    const tgt=w.path[0], dx=tgt.x-cat.position.x, dz=tgt.z-cat.position.z, d=Math.hypot(dx,dz);
    const speed=w.mode==='return'?2.3:(w.mode==='ready'||w.mode==='toWait')?1.9:.85;
    if(d<.12){ w.path.shift(); if(w.path.length) return;
      poseReset(cat);
      if(w.mode==='return'){ const p=crowdState?.players?.[idx]; arriveAtTile(cat,p?.pos||1); return; }
      if(w.mode==='toWait'){ sitAtDoor(cat); return; }
      if(w.mode==='ready'){ const p=crowdState?.players?.[idx], f=tileFrames[p?.pos]||tileFrames[1]; w.mode='waiting'; cat.rotation.y=Math.atan2(-f.out.x,-f.out.z); return; }   // 面向賽道等著
      if(w.mode==='nest'){ sitInNest(cat,idx); u.sitting=true; w.mode='sit'; w.until=now+6000+Math.random()*6000; return; }
      w.mode='idle'; w.until=now+2600+Math.random()*3400; return; }
    // 往目標走，同時避開附近的貓、店長和別人的貓窩
    let vx=dx/d, vz=dz/d;
    for(const o of cats.concat(managerCat.visible?[managerCat]:[])){ if(o===cat) continue;
      const ox=cat.position.x-o.position.x, oz=cat.position.z-o.position.z, od=Math.hypot(ox,oz);
      if(od<2.2 && od>1e-3){ const k=(2.2-od)/2.2*1.6; vx+=ox/od*k; vz+=oz/od*k; } }
    for(const o of obs){ if(o.i===idx && w.mode==='nest') continue;
      const ox=cat.position.x-o.x, oz=cat.position.z-o.z, od=Math.hypot(ox,oz), lim=o.r+.9;
      if(od<lim && od>1e-3){ const k=(lim-od)/lim*1.8; vx+=ox/od*k; vz+=oz/od*k; } }
    const vl=Math.hypot(vx,vz)||1; vx/=vl; vz/=vl;
    const step=Math.min(d,speed*dt);
    cat.position.x+=vx*step; cat.position.z+=vz*step; cat.position.y=.11;
    const want=Math.atan2(vx,vz); let diff=want-cat.rotation.y; diff=Math.atan2(Math.sin(diff),Math.cos(diff)); cat.rotation.y+=diff*Math.min(1,dt*8);
    gait(u,Math.sin(now*(w.mode==='return'?.02:.013)+idx),.38);
    // 卡住太久就換一個地方去（回格子的貓不換，靠別的貓讓路）
    if(w.best===undefined) w.best=1e9;
    if(w.mode==='toWait'){ if(d<w.best-.05){w.best=d;w.since=now;} else if(now-w.since>4000){ cat.position.copy(w.dest); w.path=[]; sitAtDoor(cat); } }   // 到終點的貓一定要走到門邊
    else if(w.mode!=='return'){ if(d<w.best-.05){w.best=d;w.since=now;} else if(now-w.since>2600){ poseReset(cat); w.mode='idle'; w.until=now+300; } }
  });
  // 硬性分開：任何兩隻貓（和店長）之間都不能重疊；優先權低的讓開。
  // 讓開之後再檢查不能被擠進貓窩或擠出地板，反覆做幾次直到都排開。
  const bodies=cats.concat(managerCat.visible?[managerCat]:[]);
  const keepOut=(cat)=>{ const u=cat.userData; if(priority(cat)===3) return; const idx=playerCats.indexOf(cat);
    for(const o of obs){ if(o.i===idx && (u.wander?.mode==='nest'||u.wander?.mode==='sit')) continue;
      const ox=cat.position.x-o.x, oz=cat.position.z-o.z, od=Math.hypot(ox,oz), lim=o.r+.2;
      if(od<lim){ const nx=od>1e-4?ox/od:0, nz=od>1e-4?oz/od:-1; cat.position.x=o.x+nx*lim; cat.position.z=o.z+nz*lim; } }
    const lo=WALK_MIN, hi=WALK_MAX;   // 被擠的時候可以退到櫃子前的走道，但不會撞進櫃子
    cat.position.x=Math.max(lo.x,Math.min(hi.x,cat.position.x)); cat.position.z=Math.max(lo.z,Math.min(hi.z,cat.position.z)); };
  for(let pass=0;pass<5;pass++){
    for(let a=0;a<bodies.length;a++) for(let b=a+1;b<bodies.length;b++){
      const A=bodies[a], B=bodies[b], gap=(A===managerCat||B===managerCat)?MANAGER_GAP:CAT_GAP;
      const dx=B.position.x-A.position.x, dz=B.position.z-A.position.z, d=Math.hypot(dx,dz);
      if(d>=gap) continue;
      const pa=priority(A), pb=priority(B); if(pa===3&&pb===3) continue;   // 兩個都在演出就交給演出自己處理
      let nx=d>1e-4?dx/d:1, nz=d>1e-4?dz/d:0;
      if(pass>=2){ nx+=-nz*.6*(a%2?1:-1); nz+=nx*.6*(a%2?1:-1); const l=Math.hypot(nx,nz)||1; nx/=l; nz/=l; }   // 卡住時往旁邊滑開
      const push=gap-d, moveA=pa<pb?1:pa>pb?0:.5, moveB=1-moveA;
      A.position.x-=nx*push*moveA; A.position.z-=nz*push*moveA;
      B.position.x+=nx*push*moveB; B.position.z+=nz*push*moveB;
    }
    cats.forEach(keepOut);
  }
  // 被擠到的散步貓換個方向走（不要一直往人家身上鑽）
  cats.forEach(cat=>{ const w=cat.userData.wander; if(!w||priority(cat)!==1||w.mode!=='walk') return;
    const near=bodies.some(o=>o!==cat&&priority(o)===3&&Math.hypot(o.position.x-cat.position.x,o.position.z-cat.position.z)<1.6);
    if(near){ w.path=[randomRoamPoint(cat)]; w.since=now; w.best=1e9; } });
}

// ---- V6.7 位置標記：每隻貓的代表色＋頭像，放在牠目前那一格的數字地墊前面（貓去散步也看得出牠在第幾格）----
const CAT_COLORS={orange:'#f08a4b',tabby:'#7d8794',calico:'#e39a62',cream:'#e6bf7a'};
const posTokens=[];
function tokenTexture(kind){
  const cv=document.createElement('canvas'); cv.width=cv.height=256; const c=cv.getContext('2d');
  c.fillStyle=CAT_COLORS[kind]||'#f08a4b'; c.beginPath(); c.arc(128,128,124,0,Math.PI*2); c.fill();
  c.fillStyle='#fffaf2'; c.beginPath(); c.arc(128,128,100,0,Math.PI*2); c.fill();
  if(window.CatArt){ const f=document.createElement('canvas'); f.width=f.height=512; window.CatArt.drawFace(f.getContext('2d'),kind,false,'happy'); c.drawImage(f,36,36,184,184); }
  const t=new THREE.CanvasTexture(cv); t.colorSpace=THREE.SRGBColorSpace; return t;
}
function ensureToken(i){
  const kind=playerCats[i]?.userData.kind||'orange'; let tk=posTokens[i];
  if(tk && tk.userData.kind===kind) return tk;
  if(tk){ scene.remove(tk); disposeTree(tk); }
  tk=new THREE.Group(); tk.userData.kind=kind;
  const base=new THREE.Mesh(new THREE.CylinderGeometry(.3,.32,.07,32),mat(CAT_COLORS[kind]||'#f08a4b',.6)); base.position.y=.035; base.castShadow=true; base.receiveShadow=true; tk.add(base);
  const top=new THREE.Mesh(new THREE.CircleGeometry(.29,40),new THREE.MeshStandardMaterial({map:tokenTexture(kind),roughness:.7})); top.rotation.x=-Math.PI/2; top.position.y=.072; tk.add(top);
  tk.visible=false; scene.add(tk); posTokens[i]=tk; return tk;
}
function updateTokens(state){
  const n=Math.min(activeCount,state.players.length);
  for(let i=0;i<MAX_CATS;i++){ const tk=i<n?ensureToken(i):posTokens[i]; if(!tk) continue; if(i>=n){ tk.visible=false; continue; }
    const p=state.players[i], same=state.players.slice(0,n).map((q,j)=>j).filter(j=>state.players[j].pos===p.pos), k=same.indexOf(i);
    const base=tilePositions[p.pos]||tilePositions[1], f=tileFrames[p.pos]||tileFrames[1], off=(k-(same.length-1)/2)*.66;
    tk.userData.target=new THREE.Vector3(base.x+f.out.x*.88+f.along.x*off,0,base.z+f.out.z*.88+f.along.z*off);
    if(!tk.visible){ tk.position.copy(tk.userData.target); tk.visible=true; } }
}
function animateTokens(now){ posTokens.forEach((tk,i)=>{ if(!tk?.visible||!tk.userData.target) return; tk.position.lerp(tk.userData.target,.12);
  const cur=crowdState && (crowdState.current_index??0)===i && !crowdState.game_over; tk.position.y=cur?.04+Math.abs(Math.sin(now*.005))*.08:0; tk.scale.setScalar(cur?1.12:1); }); }

// ---- 櫃子前地板上的數字地墊（輪到的那格會亮）----
const floorMats=[];
for(let pos=1;pos<=15;pos++){
  const type=tileTypes[pos], col={start:'#f3c98b',finish:'#f0a36f',alarm:'#f0a3a0',box:'#d9c3a6',dessert:'#f6e1c2'}[type]||'#f6e1c2';
  const tex=(()=>{ const c=document.createElement('canvas'); c.width=256; c.height=256; const g=c.getContext('2d');
    g.fillStyle=col; g.beginPath(); g.roundRect(10,10,236,236,46); g.fill();
    g.strokeStyle='#fff8ec'; g.lineWidth=10; g.beginPath(); g.roundRect(24,24,208,208,36); g.stroke();
    g.fillStyle='#7a4e36'; g.font='bold 118px "Noto Sans TC", sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(String(pos),128,112);
    g.font='bold 40px "Noto Sans TC", sans-serif'; g.fillStyle='#9b6748'; g.fillText(tileNames[pos],128,196);
    const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t; })();
  const m=new THREE.Mesh(new THREE.PlaneGeometry(1.05,1.05),new THREE.MeshStandardMaterial({map:tex,roughness:.85,transparent:true,polygonOffset:true,polygonOffsetFactor:-2}));
  m.rotation.x=-Math.PI/2; m.position.copy(tilePositions[pos]).setY(.016); m.receiveShadow=true; scene.add(m); floorMats[pos]=m;
}

function getTileSlotPosition(tileIndex, playerIndex, players) {
  const base=tilePositions[tileIndex] || tilePositions[1];
  const group=players.filter(p=>p.pos===tileIndex && (p.id===playerIndex || playerCats[p.id]?.userData.onBoard)).sort((a,b)=>a.id-b.id);   // V6.3：只算站在櫃子前的貓
  if(group.length<=1) return slotOffset(tileIndex,[0,.15]);
  const slot=Math.max(0,group.findIndex(p=>p.id===playerIndex));
  const offsets=group.length<=3?[[-.48,.02],[.48,.02],[0,.42]]:[[-.5,-.05],[.5,-.05],[-.3,.45],[.3,.45]];
  return slotOffset(tileIndex,offsets[slot%offsets.length]);
}

const activeTileMat=mat('#ffe4a9');
function dessertColor(name) { return name==='巧克力'?'#5b382d':name==='鯛魚燒'?'#d99a45':'#b58a59'; }
function updatePlates(players) {
  players.forEach((p,i)=>{
    const pg=plateGroups[i];
    pg.children.filter(c=>c.userData && c.userData.slotIndex!==undefined).forEach(c=>{pg.remove(c);c.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});});
    const bowl=pg.userData.bowl;
    bowl.children.filter(c=>c.userData && c.userData.slotIndex!==undefined).forEach(c=>{bowl.remove(c);disposeTree(c);});
    for(let slot=0;slot<2;slot++) {
      const dessert=p.desserts[slot]; if(!dessert) continue;
      const foodGroup=new THREE.Group(); foodGroup.position.set(slot===0?-.11:.13,.1,slot===0?-.04:.06); foodGroup.rotation.y=slot?-.6:.4; bowl.add(foodGroup);   // V5.0：放進窩前的食物碗
      const model=makeDessertModel(dessert.name); model.scale.setScalar(.48); model.position.y=.02; foodGroup.add(model);
      const earned=p.desserts.reduce((sum,item)=>sum+Number(item.score||0),0);
      const retained=earned>0?Math.max(.35,Math.min(1,Number(p.score||0)/earned)):1;
      foodGroup.scale.setScalar(retained);
      foodGroup.userData.slotIndex=slot;
    }
  });
}
function updateState(state) {
  if(!state || !state.players) return;
  if(!state.players.some(p=>p.finished)) finishOrder.length=0;   // 新的一局
  crowdState=state;   // V6.4
  state.players.forEach((p,i)=>{ if(p.finished && !finishOrder.includes(i)) finishOrder.push(i); });   // V6.7：記下到終點的順序
  state.players.forEach((p,i)=>{
    // V4.3: the player picked a cat on the setup screen → rebuild that seat with the chosen breed
    if(p.color && playerCats[i] && playerCats[i].userData.kind!==p.color && ['orange','tabby','calico','cream'].includes(p.color)) {
      const old=playerCats[i]; const fresh=createCat(p.color,p.name);
      fresh.position.copy(old.position); fresh.rotation.copy(old.rotation); fresh.visible=old.visible;
      scene.remove(old); scene.add(fresh); playerCats[i]=fresh;
      if(updateEffects.nextBlink) updateEffects.nextBlink.delete(old);
    }
    const cat=playerCats[i];
    const pg=plateGroups[i], plateTag=pg?.userData.tag, plateText=`${p.name} 的窩`;
    if(plateTag && pg.userData.label!==plateText){ plateTag.material.map.dispose(); const r=roundedLabel(plateText); plateTag.material.map=r.material.map; r.material.dispose(); pg.userData.label=plateText; }
    const tag=cat.userData.nameSprite;
    if(tag?.material?.map && cat.userData.displayName!==p.name) {
      tag.material.map.dispose();
      const replacement=roundedLabel(p.name);
      tag.material.map=replacement.material.map;
      replacement.material.dispose();
      cat.userData.displayName=p.name;
    }
    if(!cat.userData.performing){
      const u=cat.userData;
      if(!u.wander && !u.onBoard){ cat.position.copy(nestSpot(i)); u.sitting=true; u.wander={mode:'sit',until:performance.now()+1500+i*700,path:[]}; }
      if(p.finished && !u.performing && u.wander?.mode!=='toWait' && u.wander?.mode!=='doneSit' && scriptDepth===0) sendToWait(i);   // V6.7：到終點 → 去門邊排隊
      else if(u.onBoard && scriptDepth===0 && (state.current_index!==i || state.game_over) && state.phase!=='alarm_choice' && state.phase!=='dessert_choice') releaseToRoam(cat);   // V6.4：回合結束 → 去散步
      else if(u.onBoard) cat.position.copy(getTileSlotPosition(p.pos,i,state.players));
    }
    cat.visible=true;
  });
  // V4.0: 2–4 players (cream cat + 4th plate), unused cats/plates hidden.
  activeCount=Math.min(MAX_CATS,state.players.length);
  playerCats.forEach((cat,i)=>{ if(i>=activeCount) cat.visible=false; });
  const xs=plateLayout(activeCount);
  plateGroups.forEach((pg,i)=>{ pg.visible=i<activeCount; if(i<activeCount) pg.position.x=xs[i]; });
  // V5.0：有貓站著的櫃子會打開那一層的門；輪到的那格，門會亮起來
  const occupied=new Set(state.players.slice(0,activeCount).map(p=>p.pos));
  for(let pos=1;pos<=15;pos++){ const g=tileGroups[pos]; if(!g) continue;
    setCabinetDoor(pos,occupied.has(pos));
    const active=pos===state.current_player?.pos && !state.game_over;
    if(g.userData.doorMat){ g.userData.doorMat.emissive.set(active?'#ffb35c':'#000000'); g.userData.doorMat.emissiveIntensity=active?.35:0; }
    g.userData.label.scale.set(active?1.5:1.25,active?.35:.29,1); }
  updatePlates(state.players);
  const active=state.current_index ?? 0;
  // V6.4：輪到的貓自己走回櫃子前的數字地墊；地墊亮起來
  if(state.phase==='ready' && !state.game_over && scriptDepth===0 && !playerCats[active]?.userData.performing) callToTile(active);
  if(!state.game_over){ const nx=nextPlayerAfter(state,active); if(nx>=0) callToReady(nx); }   // V6.6：下一隻先到賽道旁準備
  updateTokens(state);   // V6.7：地上的位置標記
  const curPos=state.players[active]?.pos;
  floorMats.forEach((m,pos)=>{ if(!m) return; const on=pos===curPos && !state.game_over; m.material.emissive.set(on?'#ffb35c':'#000000'); m.material.emissiveIntensity=on?.45:0; m.scale.setScalar(on?1.08:1); });
  playerCats.forEach((cat,i)=>{ cat.scale.setScalar((cat.userData.baseScale||1)*(i===active&&!state.game_over?1.06:1)); });
  // Siren keeps spinning while players are being asked about hide cards.
  sirenWaiting=state.phase==='alarm_choice';
  // Back to the sky view between turns (unless a scripted shot is running).
  if(scriptDepth===0 && !state.game_over && (state.phase==='ready'||state.phase==='alarm_choice') && director.mode!=='overview') director.overview();
  host.closest('.kitchen-scene')?.classList.add('webgl-ready');
  const loading=document.querySelector('#three-loading'); if(loading) loading.remove();
}


// ---------------------------------------------------------------------------
// V3.0 character and event performances. Camera work is intentionally left
// unchanged for V4.0. All animations are procedural and use the existing rigs.
// ---------------------------------------------------------------------------
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeInOut = (t) => t < .5 ? 4*t*t*t : 1-Math.pow(-2*t+2,3)/2;
const activeFx = new Set();
let alarmPulseUntil = 0;

function faceTextureFor(cat,mood){ return cat.userData.decal?faceDecalTexture(cat.userData.kind,cat.userData.manager,mood):createFaceTexture(cat.userData.kind,cat.userData.manager,mood); }
function setMood(cat, mood) {
  if(!cat?.userData?.faceMaterial) return;
  if(cat.userData.mood===mood) return;
  const old=cat.userData.faceMaterial.map;
  const texture=faceTextureFor(cat,mood);
  cat.userData.faceMaterial.map=texture; cat.userData.faceMaterial.needsUpdate=true;
  cat.userData.mood=mood;
  if(old && !old.userData?.shared) old.dispose();
}
function tileSlot(tileIndex, playerIndex, players) {
  const pos=getTileSlotPosition(tileIndex,playerIndex,players||[]);
  if(players && !players.some(p=>p.pos===tileIndex && p.id===playerIndex)) {
    const off=[[-.48,.02],[.48,.02],[0,.42],[.3,.45]][playerIndex%4];
    pos.copy(slotOffset(tileIndex,off));
  }
  return pos;
}
// V4.2 movement: 1 = one gentle hop, 2 = two big strides, 3 = crouch-and-pounce straight onto the 3rd tile.
function poseReset(cat){
  const u=cat.userData, rig=u.rig;
  if(rig){ rig.position.set(0,0,0); rig.rotation.set(0,0,0); rig.scale.set(1,1,1); }
  if(u.head) u.head.rotation.set(0,0,0);
  (u.frontPaws||[]).forEach(p=>p.rotation.set(0,0,0)); (u.backLegs||[]).forEach(p=>p.rotation.set(0,0,0));
}
function tween(ms, step, signal) {
  if (signal?.aborted) return Promise.resolve();
  return new Promise(resolve => {
    const began = performance.now();
    let frame = requestAnimationFrame(tick);
    function finish() {
      signal?.removeEventListener('abort', cancel);
      resolve();
    }
    function cancel() {
      cancelAnimationFrame(frame);
      finish();
    }
    function tick(now) {
      const t = clamp01((now - began) / ms);
      step(t);
      if (t < 1) frame = requestAnimationFrame(tick);
      else finish();
    }
    signal?.addEventListener('abort', cancel, { once: true });
  });
}
function turnTo(cat, yaw, ms=180){
  const from=cat.rotation.y; let d=yaw-from; d=Math.atan2(Math.sin(d),Math.cos(d));
  return tween(ms,t=>{cat.rotation.y=from+d*easeInOut(t);});
}
// Four-legged diagonal gait: front-left + back-right swing together, then front-right + back-left.
function gait(u, w, amp=.6){
  const fp=u.frontPaws||[], bl=u.backLegs||[];
  if(fp[0]) { fp[0].rotation.x= w*amp; fp[1].rotation.x=-w*amp; }
  if(bl[0]) { bl[1].rotation.x= w*amp; bl[0].rotation.x=-w*amp; }
}
async function hopTo(cat, dest) {
  const u=cat.userData, rig=u.rig, origin=cat.position.clone();
  await tween(340,t=>{
    const h=Math.sin(t*Math.PI), e=easeInOut(t);
    cat.position.lerpVectors(origin,dest,e);
    cat.position.y+=h*.5;
    rig.rotation.x=-.22*Math.sin(t*Math.PI*2);
    rig.scale.y=1+.10*h-.12*Math.max(0,1-t*5);
    (u.frontPaws||[]).forEach(p=>{p.rotation.x=-.6*h;});
    (u.backLegs||[]).forEach(p=>{p.rotation.x=.55*h;});
  });
}
async function strideTo(cat, dest) {
  const u=cat.userData, rig=u.rig, origin=cat.position.clone();
  await tween(290,t=>{
    const w=Math.sin(t*Math.PI*2);
    cat.position.lerpVectors(origin,dest,t);
    cat.position.y+=Math.abs(w)*.08;
    gait(u,w,.75);
    rig.rotation.z=.05*w;
  });
}
async function pounceTo(cat, dest) {
  const u=cat.userData, rig=u.rig, origin=cat.position.clone();
  await tween(600,t=>{
    const launch=clamp01((t-.24)/.76), air=Math.sin(launch*Math.PI);
    const crouch=clamp01(t/.24)*(1-clamp01(launch*3));
    cat.position.lerpVectors(origin,dest,easeInOut(launch));
    cat.position.y+=air*1.5;
    rig.position.y=-.14*crouch;
    rig.rotation.x=.16*crouch-.25*Math.sin(launch*Math.PI*2);
    rig.rotation.z=Math.sin(t*Math.PI*18)*.07*crouch;
    rig.scale.z=1+.25*air;
    (u.frontPaws||[]).forEach(p=>{p.rotation.x=-1.25*air;});
    (u.backLegs||[]).forEach(p=>{p.rotation.x=1.2*air;});
  });
}
async function animateCatMove(cat, from, to, steps, playerIndex, players) {
  if(!(to>from) || !tilePositions[to]) return;
  const landing=tileSlot(to,playerIndex,players);
  if(cat.userData.rig){
    const first=steps===3?to:from+1;
    const move=steps===3?pounceTo:steps===2?strideTo:hopTo;
    for(let pos=first;pos<=to;pos++){
      const dest=pos===to?landing:tileSlot(pos,playerIndex,players);
      cat.rotation.y=Math.atan2(dest.x-cat.position.x,dest.z-cat.position.z);
      await move(cat,dest);
    }
    if(steps===3) setMood(cat,'happy');
  }
  cat.position.copy(landing);
  arriveAtTile(cat,to);
}
function makeConfetti(at, amount=18) {
  const group=new THREE.Group(); group.position.copy(at); scene.add(group);
  const colors=['#f4a261','#f6d365','#e76f51','#8abf9d','#8bb7df','#d69ac7'];
  for(let i=0;i<amount;i++) {
    const piece=new THREE.Mesh(new THREE.BoxGeometry(.07,.12,.025),mat(colors[i%colors.length],.55));
    piece.position.set((Math.random()-.5)*1.2,.35+Math.random()*.6,(Math.random()-.5)*.8);
    piece.rotation.set(Math.random()*3,Math.random()*3,Math.random()*3); piece.userData.velocity=new THREE.Vector3((Math.random()-.5)*1.8,1+Math.random()*1.6,(Math.random()-.5)*1.8); group.add(piece);
  }
  // V4.0: curly paper streamers (彩帶) alongside the confetti.
  for(let i=0;i<8;i++) {
    const ribbon=new THREE.Mesh(new THREE.PlaneGeometry(.06,.55,1,6),new THREE.MeshStandardMaterial({color:colors[(i+2)%colors.length],side:THREE.DoubleSide,roughness:.6}));
    const pos=ribbon.geometry.attributes.position; for(let k=0;k<pos.count;k++){const y=pos.getY(k);pos.setX(k,pos.getX(k)+Math.sin(y*14)*.06);} pos.needsUpdate=true;
    ribbon.position.set((Math.random()-.5)*.6,.4,(Math.random()-.5)*.5); ribbon.rotation.set(Math.random()*3,Math.random()*3,Math.random()*3);
    const a=(i/8)*Math.PI*2; ribbon.userData.velocity=new THREE.Vector3(Math.cos(a)*1.4,2.2+Math.random(),Math.sin(a)*1.1); group.add(ribbon);
  }
  const began=performance.now(); activeFx.add({update(now){const t=(now-began)/1150;group.children.forEach(p=>{p.position.addScaledVector(p.userData.velocity,.016);p.userData.velocity.y-=.035;p.rotation.x+=.09;p.rotation.y+=.12;});if(t>=1){scene.remove(group);group.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});return false;}return true;}});
}
const CAT_HEAD_TOP=1.66+.5*.95;
function makePenaltySprite(cat, lost) {
  const canvas=document.createElement('canvas'); canvas.width=512; canvas.height=160;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#d94343'; ctx.beginPath(); ctx.roundRect(8,8,496,144,34); ctx.fill();
  ctx.strokeStyle='#fff0e8'; ctx.lineWidth=8; ctx.stroke();
  ctx.fillStyle='#fff'; ctx.font='bold 76px sans-serif'; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillText(`-${Number(lost).toFixed(2).replace(/\.?0+$/,'')} 分！`,256,82);
  const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace;
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:false}));
  // Spec: spawn at catHeadY + 0.8 (catHeadY = top of the head, 2.11 units above the paws).
  const catHeadY=()=>cat.position.y+(cat.userData.headTop||CAT_HEAD_TOP)*cat.scale.y;
  sprite.position.set(cat.position.x,catHeadY()+.8,cat.position.z); sprite.scale.set(.775,.24,1); scene.add(sprite);
  const began=performance.now();
  activeFx.add({update(now){const t=clamp01((now-began)/1200);const pop=clamp01((now-began)/200);const scale=pop<.5?.5+1.2*pop:1.1-.2*(pop-.5);sprite.scale.set(1.55*scale,.48*scale,1);sprite.position.y=catHeadY()+.8+1.5*t;if(t>.667)sprite.material.opacity=1-(t-.667)/.333;if(t>=1){scene.remove(sprite);texture.dispose();sprite.material.dispose();return false;}return true;}});
}
function makePlateSmoke(playerIndex) {
  const plate=plateGroups[playerIndex]; if(!plate)return;
  const smoke=new THREE.Group(); smoke.position.copy(plate.position); smoke.position.y+=.35; scene.add(smoke);
  const puffs=[];
  for(let i=0;i<6;i++) {
    const material=new THREE.MeshStandardMaterial({color:'#b9aaa0',transparent:true,opacity:.48,roughness:1});
    const puff=new THREE.Mesh(new THREE.SphereGeometry(.11+Math.random()*.06,10,8),material);
    puff.position.set((Math.random()-.5)*.8,.1+Math.random()*.15,(Math.random()-.5)*.35); smoke.add(puff); puffs.push(puff);
  }
  const began=performance.now();
  activeFx.add({update(now){const t=clamp01((now-began)/1000);puffs.forEach((p,i)=>{p.position.y+=.012+(i%3)*.003;p.scale.multiplyScalar(1.006);p.material.opacity=.48*(1-t);});if(t>=1){scene.remove(smoke);smoke.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});return false;}return true;}});
}

function makeMouse(origin) {
  const mouse=new THREE.Group();
  const fur=mat('#8c7770'); sphere(mouse,.13,[0,.12,0],fur,[1.35,.75,.8],14);
  sphere(mouse,.085,[.13,.2,.01],fur,[1,.9,.8],12);
  for(const x of [-.02,.22]) sphere(mouse,.055,[x,.29,.0],mat('#b98d91'),[1,.65,1],10);
  sphere(mouse,.025,[.2,.22,.08],dark,[1,1,1],8);
  const tail=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-.14,.12,0),new THREE.Vector3(-.28,.18,0),new THREE.Vector3(-.4,.12,.02)]),10,.018,6,false),mat('#bd8d8a')); mouse.add(tail);
  mouse.position.copy(origin); scene.add(mouse); return mouse;
}
// ---------------------------------------------------------------------------
// V4.0 camera choreography. Every performance runs inside scripted() so the
// state-sync code does not pull the camera back to Overview mid-performance.
// ---------------------------------------------------------------------------
let scriptDepth=0;
let sirenWaiting=false;
async function scripted(fn, freezeShadows=false){
  scriptDepth++;
  const updateShadows=renderer.shadowMap.autoUpdate;
  if(freezeShadows) renderer.shadowMap.autoUpdate=false;
  try { return await fn(); }
  finally {
    if(freezeShadows) renderer.shadowMap.autoUpdate=updateShadows;
    scriptDepth--;
  }
}
/** Action Follow on a cat. live=true tracks every hop; otherwise the anchor is frozen (no shaking camera). */
function followCat(cat, live=false, frame=null) {
  const out=(frame||frameAt(cat)).out.clone();
  if(live) return director.goTo('follow',()=>followShotFor(cat.position.x,cat.position.z,out));
  const x=cat.position.x, z=cat.position.z; return director.goTo('follow',()=>followShotFor(x,z,out));
}
function animateFor(ms, step) {
  return new Promise(resolve=>{const began=performance.now();const tick=now=>{const t=clamp01((now-began)/ms);step(t,now);if(t<1)requestAnimationFrame(tick);else resolve();};requestAnimationFrame(tick);});
}
function disposeTree(obj){ obj.traverse(o=>{ if(o.geometry)o.geometry.dispose(); if(o.material&&!o.material.userData?.shared)o.material.dispose(); }); }

async function playBoxSearch(playerIndex, state) {
  const player=state.players[playerIndex], cat=playerCats[playerIndex], tile=tilePositions[player.pos];
  if(!cat||!tile)return;
  return scripted(async()=>{
  setMood(cat,'excited');
  const carton=new THREE.Group(); carton.position.set(tile.x,.22,tile.z);
  const cardboard=mat('#b98b62');
  box(carton,[.82,.62,.08],[0,.31,-.25],cardboard);
  box(carton,[.08,.62,.55],[-.37,.31,0],cardboard);
  box(carton,[.08,.62,.55],[.37,.31,0],cardboard);
  sphere(carton,.13,[.1,.12,-.2],dark,[1,.25,.8]); // the hole in the bottom
  const flap=box(carton,[.9,.06,.42],[0,.65,.22],mat('#d2a77c')); scene.add(carton);
  const cloud=new THREE.Group(); cloud.position.set(tile.x,.0,tile.z-.15); scene.add(cloud);
  for(let i=0;i<5;i++) sphere(cloud,.2,[ (i-2)*.17,1.45+(i%2)*.06,0],mat('#9ea3a9'),[1.2,.7,.8],12);
  const rain=[];
  for(let i=0;i<6;i++){const drop=sphere(cloud,.04,[(i-2.5)*.15,1.05,(i%2)*.08],mat('#8fc6df'),[.65,1.7,.65],10);rain.push(drop);}
  cloud.visible=false;
  const mouse=makeMouse(new THREE.Vector3(tile.x,tile.y+.1,tile.z+.3)); mouse.visible=false;
  await animateFor(680,(t)=>{
    cat.position.y=.11+Math.sin(t*Math.PI*5)*.07; cat.rotation.z=Math.sin(t*Math.PI*8)*.05;
    flap.rotation.x=-.35-Math.sin(t*Math.PI)*.45;
    if(t>.35){ mouse.visible=true; if(t<.55) setMood(cat,'surprised'); }
    if(t>.55) { cloud.visible=true; setMood(cat,'disappointed'); }
    cloud.position.y=.08*Math.sin(t*8);
    rain.forEach((drop,i)=>{drop.position.y=1.05-((t*2.8+i*.19)%1)*.65;});
    mouse.position.x=tile.x+(.1+1.8*easeInOut(clamp01((t-.35)/.55))); mouse.position.z=tile.z+.3+Math.sin(t*12)*.12; mouse.rotation.y=t*9;
  });
  cat.position.y=.11; cat.rotation.set(0,0,0);
  // Disappointed cat tosses the empty box off the table.
  const from=carton.position.clone();
  await animateFor(240,(t)=>{
    carton.position.set(from.x+1.6*t, from.y+Math.sin(t*Math.PI)*1.1-.4*t*t, from.z-1.1*t);
    carton.rotation.set(t*4,t*2.5,t*3); carton.scale.setScalar(1-.55*t);
    cloud.position.y=.08*Math.sin(t*8)+.2*t;
  });
  scene.remove(carton,cloud,mouse); disposeTree(carton); disposeTree(cloud); disposeTree(mouse);
  setMood(cat,'hungry');
  }, true);
}
async function playHide(playerIndex) {
  const cat=playerCats[playerIndex]; if(!cat)return;
  return scripted(async()=>{
    await followCat(cat);
    const recs=await hideIntoBoxes([cat]);
    await popOutOfBoxes(recs);
    setMood(cat,'hungry');
  });
}
// V4.3 route: behind the door (floor) → threshold (floor) → ramp top (table) → table
// V6.0 店長路線：吧檯後面 → 吧檯通道 → 門外（吧檯側）→ 門口 → 進後廚
const MANAGER_BAR=new THREE.Vector3(5.2,0,1.4);
const MANAGER_AISLE=new THREE.Vector3(5.15,0,-1.4);
const MANAGER_AISLE2=new THREE.Vector3(5.15,0,-3.5);             // V6.5：繞過打開的門板（門板貼在門口前側的咖啡廳那邊）
const MANAGER_BEHIND_DOOR=new THREE.Vector3(3.5,0,DOOR_Z);
const MANAGER_THRESHOLD=new THREE.Vector3(DOOR_X,0,DOOR_Z);
const MANAGER_RAMP_TOP=new THREE.Vector3(1.2,0,DOOR_Z+.3);      // 剛進門（名稱沿用舊版）
const MANAGER_STAND=new THREE.Vector3(0,0,-2.6);
const KITCHEN_MIN=new THREE.Vector3(-11.3,0,-4.3), KITCHEN_MAX=new THREE.Vector3(1.9,0,6.2);   // 後廚可以走的範圍
/** 店長從吧檯穿過門進到後廚（單獨處罰時用） */
async function managerEnterKitchen(){
  await managerLeaveBar();
  await setDoor(true,260);
  await walkPath(managerCat,[MANAGER_BEHIND_DOOR,MANAGER_THRESHOLD,MANAGER_RAMP_TOP],4.6);
}
/** 店長從吧檯走到門外（還沒進後廚） */
async function managerLeaveBar(speed=4.2){
  if(managerCat.position.distanceTo(MANAGER_BEHIND_DOOR)<.3) return;
  managerCat.visible=true; setMood(managerCat,'angry');
  await walkPath(managerCat,[managerCat.position.clone().setY(0),MANAGER_AISLE,MANAGER_AISLE2,MANAGER_BEHIND_DOOR],speed,(t)=>{managerCat.position.y+=Math.abs(Math.sin(t*Math.PI*3))*.06;});
}
/** Walk an object along straight segments at `speed` units/s, facing each segment and pitching on slopes. */
async function walkPath(obj, pts, speed=3, perFrame){
  let duration=0;
  const segments=[];
  for(let k=1;k<pts.length;k++){
    const a=pts[k-1], b=pts[k], distance=a.distanceTo(b);
    if(distance<1e-3) continue;
    const ms=Math.max(140,distance/speed*1000);
    segments.push({a,b,k,start:duration,ms});
    duration+=ms;
  }
  if(segments.length) await tween(duration,t=>{
    const elapsed=t*duration;
    const {a,b,k,start,ms}=segments.find(segment=>elapsed<segment.start+segment.ms) || segments.at(-1);
    const horiz=Math.hypot(b.x-a.x,b.z-a.z);
    if(horiz>1e-3) obj.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);
    obj.rotation.x=horiz>1e-3?-Math.atan2(b.y-a.y,horiz):0;
    const progress=clamp01((elapsed-start)/ms);
    obj.position.lerpVectors(a,b,progress);
    perFrame?.(progress,k);
  });
  obj.rotation.x=0;
}
const catFloor=(x,z)=>new THREE.Vector3(x,FLOOR_Y+.11,z);
const ARM_REST=-.35, ARM_UP=-1.25, ARM_HIT=1.55;
/** Swing the rolling pin `hits` times (wind-up behind the head, smack forward/down). onHit fires at each impact. */
function setDoor(open, ms=450){
  if(!doorPivot) return Promise.resolve();
  const from=doorPivot.rotation.y, to=open?DOOR_OPEN_ANGLE:0;
  return tween(ms,t=>{doorPivot.rotation.y=from+(to-from)*easeInOut(t);});
}
async function swingPin(ms, hits=2, onHit=()=>{}) {
  const arm=managerCat.userData.pin; if(!arm) return sleep(ms);
  let fired=0;
  await animateFor(ms,(t)=>{
    const phase=(t*hits)%1;
    arm.rotation.x=phase<.55?ARM_REST+(ARM_UP-ARM_REST)*easeInOut(phase/.55):ARM_UP+(ARM_HIT-ARM_UP)*Math.min(1,(phase-.55)/.25);
    const impacts=Math.min(hits,Math.floor(t*hits+.2));
    while(fired<impacts) onHit(fired++);
  });
  arm.rotation.x=ARM_REST;
}
function makeWhack(at){
  const tag=roundedLabel('啪！','#ffe27a','#b8452f'); tag.material.depthTest=false; tag.position.copy(at); tag.scale.set(.9,.36,1); scene.add(tag);
  const began=performance.now();
  activeFx.add({update(now){const t=clamp01((now-began)/450);tag.scale.set(.9*(1+.5*t),.36*(1+.5*t),1);tag.material.opacity=1-t;tag.position.y=at.y+.4*t;if(t>=1){scene.remove(tag);tag.material.map.dispose();tag.material.dispose();return false;}return true;}});
}
/** Manager chases the cat and spanks it with the rolling pin; shows the penalty label. */
async function spankCat(playerIndex, lost, keepOverview=false) {
  const cat=playerCats[playerIndex]; if(!cat) return;
  const wasPerforming=cat.userData.performing; cat.userData.performing=true;   // V6.7：被打的貓鎖在原地（不然店長走過去時避讓系統會把牠推開，變成打空氣）
  try {
  if(managerCat.position.x>DOOR_X-.3) await managerEnterKitchen();     // V6.0：店長還在吧檯那邊，先開門進後廚
  if(!keepOverview || !catOnScreen(cat)) await followCat(cat);   // V6.8：小貓不在畫面內就把鏡頭帶過去
  setMood(cat,'scared'); setMood(managerCat,'angry');
  // V5.0：小貓背後是櫃子，所以店長沿著路線從後面追上來；小貓轉成側身（屁股朝店長），鏡頭看得到
  const tileIdx=(window.treatHeistState?.players?.[playerIndex]?.pos)||nearestTile(cat.position);
  let along=cat.userData.onBoard?(tileFrames[tileIdx]||tileFrames[1]).along.clone():new THREE.Vector3(0,0,1);   // V6.3：在窩裡的貓，店長從窩後面過來
  const behind=cat.userData.quad?1.75:1.0;
  { const t=cat.position.clone().addScaledVector(along,-behind);          // 店長站的位置不能掉出桌子或撞進櫃子
    if(t.x<KITCHEN_MIN.x||t.x>KITCHEN_MAX.x||t.z<KITCHEN_MIN.z||t.z>KITCHEN_MAX.z) along.negate(); }
  const start=managerCat.position.clone();
  let target=cat.position.clone().addScaledVector(along,-behind).setY(0);
  if(nestObstacles().some(o=>Math.hypot(target.x-o.x,target.z-o.z)<o.r+.4)){ along.set(-1,0,0); target=cat.position.clone().addScaledVector(along,-behind).setY(0); }   // 不站進貓窩
  // 店長走過去：如果直線會穿過小貓，就先繞到旁邊再到小貓後面
  const route=[start.clone()];
  { const dx=target.x-start.x, dz=target.z-start.z, L=dx*dx+dz*dz||1e-6, t=Math.max(0,Math.min(1,((cat.position.x-start.x)*dx+(cat.position.z-start.z)*dz)/L));
    if(Math.hypot(start.x+dx*t-cat.position.x,start.z+dz*t-cat.position.z)<1.5){
      const px=-along.z, pz=along.x, sgn=((start.x-cat.position.x)*px+(start.z-cat.position.z)*pz)>=0?1:-1;
      route.push(new THREE.Vector3(cat.position.x+px*sgn*1.7-along.x*.6,0,cat.position.z+pz*sgn*1.7-along.z*.6)); } }
  route.push(target);
  await Promise.all([
    turnTo(cat,Math.atan2(along.x,along.z),120),
    walkPath(managerCat,route,7,(t)=>{managerCat.position.y=Math.abs(Math.sin(t*Math.PI*5))*.1;}),
  ]);
  managerCat.rotation.y=Math.atan2(along.x,along.z);
  const catStart=cat.position.clone();
  setMood(cat,'crying');
  await Promise.all([
    swingPin(720,2,()=>{ makeWhack(cat.position.clone().addScaledVector(along,-(cat.userData.quad?.75:.35)).setY(1.15)); }),
    animateFor(720,(t)=>{const bump=Math.abs(Math.sin(t*Math.PI*2));cat.position.y=catStart.y+bump*.28;cat.position.x=catStart.x+along.x*bump*.12;cat.position.z=catStart.z+along.z*bump*.12;cat.rotation.x=-bump*.25;}),
  ]);
  cat.position.copy(catStart);cat.rotation.x=0;cat.rotation.z=0;
  turnTo(cat,0,120);
  if(Number(lost)>0){makePenaltySprite(cat,lost);makePlateSmoke(playerIndex);}
  setMood(cat,'sad');
  } finally { cat.userData.performing=wasPerforming; }
}
/** 小貓（頭部高度）是否在目前鏡頭畫面內（留一點邊）。 */
function catOnScreen(cat){
  camera.updateMatrixWorld();
  const v=cat.position.clone().setY(cat.position.y+1).project(camera);
  return v.z<1 && Math.abs(v.x)<.9 && Math.abs(v.y)<.9;
}
function nearestTile(p){ let best=1,d=1e9; for(let i=1;i<=15;i++){ const q=tilePositions[i].distanceTo(p); if(q<d){d=q;best=i;} } return best; }
/** V4.3: after the alarm the manager walks back down the ramp, out through the kitchen door, and disappears. */
async function managerGoHome(speed=3.6){
  setMood(managerCat,'idle');
  const opening=setDoor(true,200);
  await walkPath(managerCat,[managerCat.position.clone(),MANAGER_RAMP_TOP,MANAGER_THRESHOLD,MANAGER_BEHIND_DOOR],speed,(t)=>{managerCat.position.y+=Math.abs(Math.sin(t*Math.PI*4))*.05;});
  await opening;
  await Promise.all([
    setDoor(false,220),
    walkPath(managerCat,[MANAGER_BEHIND_DOOR,MANAGER_AISLE2,MANAGER_AISLE,MANAGER_BAR],speed),
  ]);
  managerCat.rotation.y=BAR_FACE;
}
async function playManagerAttack(playerIndex, lost, state) {
  const cat=playerCats[playerIndex]; if(!cat)return;
  return scripted(async()=>{ await spankCat(playerIndex,lost); await managerGoHome(); setMood(cat,'hungry'); });
}
async function playAlarmIntro() {
  return scripted(async()=>{
  host.closest('.kitchen-scene')?.classList.add('alarm-active');
  alarmPulseUntil=performance.now()+3200;
  await director.door();                               // Door Event: watch the manager burst in
  await managerLeaveBar();
  setMood(managerCat,'angry');
  await setDoor(true,220);
  await Promise.all([swingPin(900,1),walkPath(managerCat,[MANAGER_BEHIND_DOOR,MANAGER_THRESHOLD,MANAGER_RAMP_TOP,MANAGER_STAND],5.2)]);
  managerCat.rotation.y=0;
  for(let i=0;i<3;i++){managerCat.rotation.y=.5;await sleep(140);managerCat.rotation.y=-.5;await sleep(140);} // looks left and right
  managerCat.rotation.y=0;
  await sleep(160);
  host.closest('.kitchen-scene')?.classList.remove('alarm-active');
  });
}
// ---------------------------------------------------------------------------
// V4.1 alarm flow: (1) siren + questions, (2) after ALL answers, one combined
// performance: manager bursts in, hiders duck into boxes together, then the
// manager goes from one nearby exposed cat to the next.
// ---------------------------------------------------------------------------
async function playAlarmSiren(state) {
  return scripted(async()=>{
    host.closest('.kitchen-scene')?.classList.add('alarm-active');
    alarmPulseUntil=performance.now()+500;
    if(director.mode!=='overview') director.overview();
    (state?.players||[]).forEach((p,i)=>{ if(playerCats[i]) setMood(playerCats[i], p.pos<=8?'surprised':'smug'); });
  });
}
// V4.2 hiding: a big cardboard box appears, the cat hops in and sinks completely below the rim,
// both top flaps fold shut and the closed box trembles. popOutOfBoxes() reverses it.
const BOX_W=1.32, BOX_H=1.15, BOX_D=1.95;   // long enough for a four-legged cat
function makeHideBox(cat){
  const g=new THREE.Group(); const cb=mat('#c4966b',.95), cbDark=mat('#a97a52',.95);
  box(g,[BOX_W,.05,BOX_D],[0,.025,0],cbDark);
  box(g,[BOX_W,BOX_H,.05],[0,BOX_H/2,BOX_D/2],cb); box(g,[BOX_W,BOX_H,.05],[0,BOX_H/2,-BOX_D/2],cb);
  box(g,[.05,BOX_H,BOX_D],[BOX_W/2,BOX_H/2,0],cbDark); box(g,[.05,BOX_H,BOX_D],[-BOX_W/2,BOX_H/2,0],cbDark);
  box(g,[.5,.04,.02],[0,BOX_H*.55,BOX_D/2+.03],mat('#8a5f3c'));             // "handle" slot
  const flaps=[];
  for(const side of [-1,1]){ const piv=new THREE.Group(); piv.position.set(side*BOX_W/2,BOX_H,0); g.add(piv);
    box(piv,[BOX_W/2,.04,BOX_D],[-side*BOX_W/4,0,0],mat('#d6aa7e',.95)); piv.rotation.z=side*2.4; piv.userData.side=side; flaps.push(piv); }
  g.position.set(cat.position.x,.1,cat.position.z); g.scale.setScalar(.01); scene.add(g);
  g.userData.flaps=flaps; return g;
}
async function hideIntoBoxes(cats){
  const boxes=cats.map(cat=>({
    cat, box:makeHideBox(cat), home:cat.position.clone(), scale:cat.scale.clone(),
    size:cat.userData.baseScale||1,
  }));
  boxes.forEach(({cat})=>setMood(cat,'scared'));
  await tween(620,t=>{
    for(const {cat,box,home,size} of boxes){
      box.scale.setScalar(Math.max(.01,clamp01(t/.25)*size));
      const hop=clamp01((t-.18)/.55);
      cat.position.y=home.y+Math.sin(hop*Math.PI)*1.1;
      cat.visible=t<.68;
      box.userData.flaps.forEach(f=>{ f.rotation.z=f.userData.side*2.4*(1-clamp01((t-.68)/.32)); });
    }
  });
  return boxes;
}
async function popOutOfBoxes(boxes){
  if(!boxes.length) return;
  await tween(340,t=>{
    for(const {cat,box,home,size} of boxes){
      const opening=clamp01(t/.45);
      box.userData.flaps.forEach(f=>{ f.rotation.z=f.userData.side*2.4*opening; });
      cat.visible=t>=.32;
      cat.position.y=home.y+Math.sin(clamp01((t-.32)/.68)*Math.PI)*.55;
      box.scale.setScalar(Math.max(.01,(1-clamp01((t-.48)/.52))*size));
    }
  });
  boxes.forEach(({cat,box,home,scale})=>{cat.position.copy(home);cat.scale.copy(scale);scene.remove(box);disposeTree(box);});
}
async function playAlarmResolution(batch, state) {
  // Both the original caller and V4.1 supply decisions already resolved by the server.
  if(Array.isArray(batch)) batch={hides:batch,penalties:Array.isArray(state)?state:[]};
  const hides=[...new Set(batch?.hides||[])].map(i=>playerCats[i]).filter(Boolean);
  const penalties=(batch?.penalties||[]).filter(item=>playerCats[item.playerIndex]);
  return scripted(async()=>{
    const kitchen=host.closest('.kitchen-scene');
    kitchen?.classList.add('alarm-active');
    alarmPulseUntil=Infinity;
    let boxes=[];
    try {
      const doorShot=director.door();
      const hiding=hides.length?hideIntoBoxes(hides):Promise.resolve([]);
      await Promise.all([doorShot,managerLeaveBar(15)]);
      setMood(managerCat,'angry');
      await Promise.all([
        setDoor(true,180),
        walkPath(managerCat,[MANAGER_BEHIND_DOOR,MANAGER_THRESHOLD,MANAGER_RAMP_TOP,MANAGER_STAND],8.5,
          t=>{managerCat.position.y=Math.abs(Math.sin(t*Math.PI*3))*.08;}),
        swingPin(380,1),
      ]);
      boxes=await hiding;
      await director.overview();   // V6.8：等鏡頭完全拉回俯視再開始打，否則前幾隻在畫面外被打，看起來像被跳過
      const distance=entry=>managerCat.position.distanceToSquared(playerCats[entry.playerIndex].position);
      while(penalties.length){
        let closest=0;
        for(let i=1;i<penalties.length;i++){
          if(distance(penalties[i])<distance(penalties[closest])) closest=i;
        }
        const [{playerIndex,lost}]=penalties.splice(closest,1);
        await spankCat(playerIndex,lost,true);
        if(penalties.length) await sleep(350);   // 每隻之間停一下，才分得出是哪一隻
      }
      await Promise.all([director.mode==='overview'?null:director.overview(),managerGoHome(16)]);
      await popOutOfBoxes(boxes);
    } finally {
      activeCats().forEach(cat=>setMood(cat,'hungry'));
      kitchen?.classList.remove('alarm-active');
      alarmPulseUntil=0;
    }
  }, true);
}

// V4.1 3-sided die (1,1,2,2,3,3) that tumbles above the active cat and lands on the real roll.
const dieFaceTextures={};
function dieFace(n){
  if(dieFaceTextures[n]) return dieFaceTextures[n];
  const cv=document.createElement('canvas'); cv.width=cv.height=128; const c=cv.getContext('2d');
  c.fillStyle='#fffaf1'; c.beginPath(); c.roundRect(4,4,120,120,22); c.fill(); c.strokeStyle='#e8cbb0'; c.lineWidth=6; c.stroke();
  c.fillStyle='#c97848'; ({1:[[64,64]],2:[[38,38],[90,90]],3:[[34,34],[64,64],[94,94]]})[n].forEach(([x,y])=>{c.beginPath();c.arc(x,y,13,0,Math.PI*2);c.fill();});
  const tx=new THREE.CanvasTexture(cv); tx.colorSpace=THREE.SRGBColorSpace; tx.userData={shared:true}; return dieFaceTextures[n]=tx;
}
async function playDiceRoll(playerIndex, value) {
  const cat=playerCats[playerIndex]; if(!cat) return;
  const v=[1,2,3].includes(Number(value))?Number(value):1;
  // BoxGeometry face order: +x,-x,+y(top),-y,+z(front),-z. Top and front both show the real value.
  const faces=[1,2,v,3,v,2].map(n=>new THREE.MeshStandardMaterial({map:dieFace(n),roughness:.45}));
  const die=new THREE.Mesh(new THREE.BoxGeometry(.5,.5,.5),faces); die.castShadow=true;
  const base=cat.position.clone(); die.position.set(base.x,2.9,base.z+.2); scene.add(die);
  const spinX=Math.PI*2*(2+Math.floor(Math.random()*2)), spinZ=Math.PI*2*(1+Math.floor(Math.random()*2));
  await animateFor(360,(t)=>{const e=easeInOut(t);die.rotation.set(spinX*e,(1-e)*2.4,spinZ*e);die.position.y=2.9+Math.sin(t*Math.PI)*.8;});
  die.rotation.set(0,0,0);
  await animateFor(140,(t)=>{die.scale.setScalar(1+.25*Math.sin(t*Math.PI));});
  scene.remove(die); die.geometry.dispose(); faces.forEach(m=>m.dispose());
}

async function playTake(playerIndex) {
  const cat=playerCats[playerIndex]; if(!cat)return;
  const before=window.treatHeistState;   // still the pre-take state while game.js awaits this
  const name=before?.pending_dessert?.name||before?.board?.[before.players?.[playerIndex]?.pos]?.name||'小魚乾';
  const slot=Math.min(1,before?.players?.[playerIndex]?.desserts?.length||0);
  return scripted(async()=>{
  if(director.mode!=='follow') await followCat(cat);
  setMood(cat,'smug'); const origin=cat.position.clone(); cat.userData.performing=true;
  // V6.3：小貓轉身面對櫃子，食物從打開的那一層飛出來，被小貓叼在嘴裡
  const pos=before?.players?.[playerIndex]?.pos, from=compartmentWorld(pos);
  const treat=new THREE.Group(); const tm=makeDessertModel(name); tm.scale.setScalar(.55); treat.add(tm);
  treat.position.copy(from); scene.add(treat);
  const head=cat.userData.head, mouthLocal=new THREE.Vector3(0,-.32,.42);
  const mouth=()=>head?head.localToWorld(mouthLocal.clone()):cat.position.clone().add(new THREE.Vector3(0,1.0,.6));
  await Promise.all([
    turnTo(cat,Math.atan2(from.x-cat.position.x,from.z-cat.position.z),100),
    animateFor(320,(t)=>{const e=easeInOut(t);treat.position.lerpVectors(from,mouth(),e);treat.position.y+=Math.sin(t*Math.PI)*.5;treat.rotation.y=t*5;
      cat.position.y=origin.y+Math.sin(clamp01(t*1.4)*Math.PI)*.3;}),
  ]);
  cat.position.copy(origin);
  if(head){ head.attach(treat); treat.position.copy(mouthLocal); treat.rotation.set(0,Math.PI/2,0); }
  makeConfetti(cat.position.clone().add(new THREE.Vector3(0,1.5,0)),18);
  // 叼著點心走回自己的窩，放進食物碗（鏡頭拉回俯視）
  await Promise.all([director.overview(),walkHome(playerIndex,treat,slot)]);
  }, true);
}
async function playPenaltyBatch(penalties) {
  return playAlarmResolution({penalties});
}
async function playStart(state, signal) {
  return scripted(async () => {
    updateState(state);
    const cats = activeCats();
    const formation = cats.map((cat, i) => {
      const lane = i % 2 === 0 ? -.44 : .44;
      const row = Math.floor(i / 2);
      const from = catFloor(DOOR_X + 1.1 + row * 1.3, DOOR_Z + lane);
      const to = catFloor(-.8 + row * 1.3, DOOR_Z + lane * 1.6);
      poseReset(cat);
      Object.assign(cat.userData, { performing: true, onBoard: false, sitting: false, wander: null });
      cat.position.copy(from);
      cat.rotation.set(0, -Math.PI / 2, 0);
      setMood(cat, 'scared');
      return { cat, i, from, to };
    });

    const showOverview = () => director.snapTo('overview');
    const updateShadows = renderer.shadowMap.autoUpdate;
    // Keep the short cutscene moving even on slower graphics hardware.
    renderer.shadowMap.autoUpdate = false;
    signal?.addEventListener('abort', showOverview, { once: true });
    let returnToOverview;
    try {
      if (!signal?.aborted) director.door();
      await tween(2750, t => {
        const opening = easeInOut(clamp01((t - .14) / .14));
        const closing = easeInOut(clamp01((t - .87) / .13));
        if (doorPivot) doorPivot.rotation.y = DOOR_OPEN_ANGLE * (opening - closing);
        for (const { cat, i, from, to } of formation) {
          const stride = clamp01((t - .23) / .62);
          cat.position.lerpVectors(from, to, stride);
          gait(cat.userData, Math.sin(stride * Math.PI * 13 + i) * Math.sin(stride * Math.PI), .52);
        }
        if (t >= .85 && !returnToOverview) returnToOverview = director.overview();
      }, signal);
    } finally {
      if (doorPivot) doorPivot.rotation.y = 0;
      for (const { cat, i, to } of formation) {
        poseReset(cat);
        cat.userData.performing = false;
        setMood(cat, 'hungry');
        if (i === state.current_index) {
          const tile = state.players[i].pos;
          cat.position.copy(tileSlot(tile, i, state.players));
          arriveAtTile(cat, tile);
        } else {
          cat.position.copy(to);
          releaseToRoam(cat);
        }
      }
      try {
        if (signal?.aborted) showOverview();
        else await (returnToOverview ?? director.overview());
      } finally {
        signal?.removeEventListener('abort', showOverview);
        renderer.shadowMap.autoUpdate = updateShadows;
      }
    }
  });
}
async function playFinish() {
  return scripted(async()=>{
  const cats=activeCats();
  if(director.mode!=='overview') await director.overview();
  cats.forEach(cat=>setMood(cat,'happy'));
  // Full, round bellies: waddle on all fours with the belly puffed out and a happy sway.
  cats.forEach(cat=>{ if(cat.userData.belly) cat.userData.belly.scale.set(.9,.75,1.2); });
  const rub=(cat,t)=>{ gait(cat.userData,Math.sin(t*Math.PI*8),.45); if(cat.userData.rig) cat.userData.rig.rotation.z=Math.sin(t*Math.PI*4)*.1; };
  await director.door();
  await setDoor(true,600);
  roamDuringScript=true;                               // V6.4：一隻一隻走到門口出去，其他貓在旁邊讓路
  const order=[...finishOrder.filter(i=>i<cats.length), ...cats.map((_,i)=>i).filter(i=>!finishOrder.includes(i))];   // V6.7：照到達終點的順序出門
  try{
    for(const i of order){
      const cat=cats[i], u=cat.userData; u.performing=true; if(u.sitting){u.sitting=false;} poseReset(cat);
      const entry=catFloor(.6,DOOR_Z+.2);
      const pts=[cat.position.clone().setY(.11),...planAround(cat.position,entry,-1),catFloor(DOOR_X,DOOR_Z),catFloor(3.4,DOOR_Z),catFloor(3.4,-5.5)];
      await walkPath(cat,pts,2.6,()=>{cat.rotation.z=Math.sin(performance.now()*.012)*.07;rub(cat,performance.now()/800);});
      cat.visible=false; u.performing=false; u.onBoard=false; u.wander=null;
      await sleep(250);
    }
  } finally { roamDuringScript=false; finishOrder.length=0; }
  await setDoor(false,600);
  cats.forEach((cat,i)=>{cat.rotation.set(0,0,0);poseReset(cat);if(cat.userData.belly)cat.userData.belly.scale.set(.66,.5,1.05);setMood(cat,'hungry');});
  });
}

let alarmMix=0;
function updateEffects(now) {
  for(const fx of [...activeFx]) if(!fx.update(now)) activeFx.delete(fx);
  updateCabinetDoors();
  updateCrowd(now);   // V6.4：散步＋互相讓路
  animateTokens(now);
  // V6.0：前廳的客人慢慢舉杯喝咖啡；店長在吧檯後面時輕輕點頭招呼客人
  customers.forEach(c=>{ const t=(now*.0007+c.phase)%(Math.PI*2); const sip=Math.max(0,Math.sin(t))**4; c.armR.rotation.x=-1.15*sip; });
  if(scriptDepth===0 && managerCat.position.distanceTo(MANAGER_BAR)<.2){ managerCat.rotation.y=BAR_FACE+Math.sin(now*.0009)*.35; if(managerCat.userData.head) managerCat.userData.head.rotation.x=Math.max(0,Math.sin(now*.002))*.15; }
  // V4.2 idle life: tails sway and ears twitch while nobody is performing.
  if(scriptDepth===0) playerCats.concat([managerCat]).forEach((cat,i)=>{
    const u=cat.userData; if(!cat.visible) return;
    if(u.tailPivot) u.tailPivot.rotation.z=Math.sin(now*.003+i*1.7)*.22;
    if(u.ears) u.ears.forEach((e,k)=>{ const tw=Math.sin(now*.0011+i*2+k)>0.985?.25:0; e.rotation.x=-tw; });
  });
  // V4.1 idle life: random blinks (texture swap only, mood unchanged).
  if(!updateEffects.nextBlink) updateEffects.nextBlink=new Map();
  playerCats.concat([managerCat]).forEach(cat=>{
    if(!cat.visible) return;
    const nb=updateEffects.nextBlink; const at=nb.get(cat)??(now+1500+Math.random()*3000);
    const mood=cat.userData.mood;
    if(!['hungry','idle','smug'].includes(mood)) { nb.set(cat,at); return; }
    if(now>=at && !cat.userData.blinking){ cat.userData.blinking=true; cat.userData.faceMaterial.map=faceTextureFor(cat,'blink'); nb.set(cat,now+140); }
    else if(now>=at && cat.userData.blinking){ cat.userData.blinking=false; cat.userData.faceMaterial.map=faceTextureFor(cat,cat.userData.mood); nb.set(cat,now+2200+Math.random()*3500); }
    else nb.set(cat,at);
  });
  const alarmOn=now<alarmPulseUntil||sirenWaiting;
  [6,10].forEach(p=>{ const b=tileGroups[p]?.userData.compartment?.userData.bulb; if(b){ b.material.emissive.set('#ff2929'); b.material.emissiveIntensity=alarmOn?.6+.6*Math.sin(now*.018):.08; } });
  if(alarmOn) { const pulse=.5+.5*Math.sin(now*.018);alarmLight.intensity=14*pulse;sirenGroup.rotation.y+=.08;sirenBulb.material.emissive.set('#ff2929');sirenBulb.material.emissiveIntensity=.7+pulse; }
  else {alarmLight.intensity=0;sirenGroup.rotation.y+=.008;sirenBulb.material.emissiveIntensity=0;}
  // Warm afternoon light shifts towards red during an alarm, then eases back.
  alarmMix+=((alarmOn?1:0)-alarmMix)*.08;
  hemiLight.color.copy(HEMI_SKY).lerp(HEMI_ALARM,alarmMix*.55);
  keyLight.intensity=KEY_BASE*(1-.35*alarmMix);
}

function resize() {
  const width=host.clientWidth || 900, height=host.clientHeight || 430;
  director.setAspect(width/height); renderer.setSize(width,height,false);
}
const resizeObserver=new ResizeObserver(resize); resizeObserver.observe(host); resize();
window.addEventListener('resize',resize);
const orbitAllowed=()=>scriptDepth===0 && !director.moving && (director.mode==='overview'||director.mode==='user');
controls.addEventListener('start',()=>{ if(orbitAllowed()) director.release(); });
function animate(now=0) {
  requestAnimationFrame(animate); updateEffects(now);
  controls.enabled=orbitAllowed();
  if(director.mode==='user' && !director.moving){ controls.update(); director.syncTarget(controls.target.x,controls.target.y,controls.target.z); }
  else { director.update(now); controls.target.set(director.target.x,director.target.y,director.target.z); }
  renderer.render(scene,camera);
}
animate();
// V4.0: lock the roll button (and every other game button) while the camera is moving.
// Capture-phase listener runs before game.js handlers, so clicks/Enter are swallowed.
(()=>{ const style=document.createElement('style'); style.dataset.v4='camera-lock';
  style.textContent='body[data-camera-moving] #roll-btn,body[data-camera-moving] .modal-actions button{pointer-events:none;opacity:.55;filter:saturate(.7)}'
    // V4.2: the WebGL dessert shop fills the screen instead of a small framed box
    +'body:has(.webgl-ready) .app-shell{max-width:1800px;padding-left:16px;padding-right:16px}'
    +'.webgl-ready.kitchen-scene{padding:0;border:0;background:none;box-shadow:none}'
    +'.webgl-ready .three-scene{height:calc(100vh - 150px);min-height:560px;max-height:1000px;border-radius:22px;border:0}'
    +'.webgl-ready .plates-area{display:none}'
    +'@media(max-width:700px){.webgl-ready .three-scene{height:72vh;min-height:420px}}';
  document.head?.appendChild(style); })();
director.onMovingChange((moving)=>{ document.body.toggleAttribute('data-camera-moving',moving); });
window.addEventListener('click',(event)=>{
  if(!director.moving) return;
  const button=event.target.closest?.('#roll-btn,.modal-actions button');
  if(button){ event.preventDefault(); event.stopImmediatePropagation(); }
},true);
async function playMove(playerIndex,from,to,steps,state){
  const cat=playerCats[playerIndex]; if(!cat) return;
  return scripted(async()=>{
    if(!cat.userData.onBoard){ const tmp=state.players.map(p=>p.id===playerIndex?{...p,pos:Number(from)}:p); await ensureAtTile(cat,playerIndex,Number(from)||1,tmp); }   // V6.4：走回自己的地墊才擲骰
    cat.userData.performing=true;
    setMood(cat,'excited');
    await Promise.all([followCat(cat,true,tileFrames[Number(to)]||null), playDiceRoll(playerIndex,steps)]);
    setMood(cat,'hungry');
    await animateCatMove(cat,from,to,steps,playerIndex,state.players); // … and keep tracking every hop
    cat.userData.performing=false;
  }, true);
}
window.TreatHeist3D={updateState,getTileSlotPosition,playStart,
  playMove:(playerIndex,from,to,steps,state)=>playMove(playerIndex,from,to,steps,state),
  playTake,playHide,playManagerAttack,playPenaltyBatch,playAlarmIntro,playBoxSearch,playFinish,
  playAlarmSiren,playAlarmResolution,playDiceRoll,setMood:(i,m)=>playerCats[i]&&setMood(playerCats[i],m),
  cameraOverview:()=>director.overview(),          // game.js render() awaits this between turns
  camera:{ overview:()=>director.overview(), door:()=>director.door(), followPlayer:(i)=>playerCats[i]&&followCat(playerCats[i]), isMoving:()=>director.moving, get mode(){return director.mode;} },
  debug:{ get manager(){ return managerCat; }, get cats(){ return playerCats; }, get finishOrder(){ return finishOrder.slice(); } },
  version:'6.7'};
host.closest('.kitchen-scene')?.classList.add('webgl-ready');
document.querySelector('#three-loading')?.remove();
// "back to overview" button (shown while the player is free-looking)
{ const btn=document.createElement('button'); btn.type='button'; btn.className='view-reset-btn'; btn.textContent='↺ 回到俯視';
  btn.title='拖曳可旋轉視角、滾輪可縮放；按這裡回到俯視總覽';
  btn.addEventListener('click',()=>{ if(orbitAllowed()) director.overview(); });
  host.appendChild(btn);
  const hint=document.createElement('div'); hint.className='view-hint'; hint.textContent='🖱️ 拖曳旋轉 · 滾輪縮放'; host.appendChild(hint);
  const css=document.createElement('style'); css.textContent='.view-reset-btn{position:absolute;right:14px;bottom:14px;z-index:11;border:1px solid #fff;border-radius:99px;padding:8px 14px;background:#fffaf2e6;color:#7a5440;font:inherit;font-size:12px;font-weight:900;cursor:pointer;box-shadow:0 4px 12px #76533b22}.view-reset-btn:hover{background:#fff}.view-hint{position:absolute;left:14px;bottom:14px;z-index:11;padding:6px 11px;border-radius:99px;background:#fff9;color:#8a6a55;font-size:11px;font-weight:700;pointer-events:none}.three-canvas{cursor:grab}.three-canvas:active{cursor:grabbing}';
  document.head.appendChild(css); }
if(window.treatHeistState) updateState(window.treatHeistState);
