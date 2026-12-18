// V4.3: Three.js r160 is vendored in static/vendor (no CDN needed).
import * as THREE from './vendor/three.module.min.js';
import { CameraDirector } from './camera-director.js';
import { OrbitControls } from './vendor/OrbitControls.js';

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
Object.assign(controls,{enableDamping:true,dampingFactor:.08,enablePan:false,minDistance:7,maxDistance:26,
  minPolarAngle:.35,maxPolarAngle:1.28,minAzimuthAngle:-1.05,maxAzimuthAngle:1.05,rotateSpeed:.6,zoomSpeed:.8});
controls.target.set(0,0,1);

// V4.0 lighting: bright, soft, warm 2–3 p.m. kitchen light.
const hemiLight = new THREE.HemisphereLight('#fff1d8', '#a9795a', 1.25);
scene.add(hemiLight);
const HEMI_SKY = new THREE.Color('#fff1d8'), HEMI_ALARM = new THREE.Color('#ffb0a6');
const keyLight = new THREE.DirectionalLight('#ffdcae', 2.4);   // afternoon sun from the window (left / back)
keyLight.position.set(-9, 13, -3);
keyLight.shadow.bias = -0.0006; keyLight.shadow.normalBias = 0.02; keyLight.shadow.radius = 4;
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.left = -14; keyLight.shadow.camera.right = 14;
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
// V4.3 door + ramp layout (door at the spec's (-6, 0, -6) area; floor is below the prep table)
const DOOR_X=-6.2, FLOOR_Y=-1.875;
const RAMP_TOP=new THREE.Vector3(-5.3,.11,-4.05);            // where the ramp meets the table top
function addRoom() {
  // Warm tiled kitchen walls and floor.
  box(scene,[34,.35,30],[0,-2.05,-2],mat('#d8b99c'),false,true);
  box(scene,[34,12,.35],[0,3.8,-10],mat('#f0d4b7'),false,false);
  for(let x=-15;x<=15;x+=2) box(scene,[.035,8,.03],[x,3.8,-9.79],mat('#e4c3a4'),false,false);
  // Back kitchen worktops, fridge, oven and stove.
  // (V4.3: the big fridge moved to the right of the oven so the kitchen door can sit at the spec's (-6, 0, -6))
  box(scene,[3.1,5.2,1.45],[9.6,.65,-7.7],cream);
  box(scene,[2.9,.18,1.3],[9.6,3.3,-7.7],steel);
  box(scene,[.12,4.2,.12],[8.45,.7,-7.0],steel);
  box(scene,[.12,4.2,.12],[10.75,.7,-7.0],steel);
  const fridgeLabel=roundedLabel('FRESH  •  今日甜點', '#eaf5ef','#557565'); fridgeLabel.position.set(9.6,2.7,-6.93); fridgeLabel.scale.set(2.3,.48,1); scene.add(fridgeLabel);
  box(scene,[2.9,2.7,1.4],[5.2,-.1,-7.7],dark);
  box(scene,[2.65,1.65,.12],[5.2,.0,-6.97],mat('#7d8989',.3,.3));
  box(scene,[2.9,.16,1.4],[5.2,1.35,-7.7],steel);
  for(let x=4.35;x<=6.05;x+=.85) cylinder(scene,.09,.09,.13,[x,1.47,-7.35],dark,16);
  box(scene,[3.1,2.2,1.1],[0,-.45,-8.1],mat('#d2a27c'));
  box(scene,[3.2,.15,1.2],[0,.72,-8.1],woodLight);
  for(let x=-1;x<=1;x+=1) sphere(scene,.13,[x,.83,-7.75],mat('#eee2ce'));
  // V4.2 kitchen door on a hinge (opens for the cats' entrance/exit and the manager's charge).
  const frameMat=mat('#9c6a47');
  const DX=DOOR_X;
  box(scene,[.22,4.9,.36],[DX-1.32,.38,-7.0],frameMat); box(scene,[.22,4.9,.36],[DX+1.32,.38,-7.0],frameMat); box(scene,[2.86,.26,.36],[DX,2.84,-7.0],frameMat);
  box(scene,[9.3,5.2,.3],[DX-1.43-4.65,.55,-7.05],mat('#efd2b4'),false,true);   // partition wall left of the door
  const glow=new THREE.Mesh(new THREE.PlaneGeometry(2.4,4.55),new THREE.MeshBasicMaterial({color:'#ffdcaa'})); glow.position.set(DX,.4,-7.16); scene.add(glow); // warm café light beyond
  // wooden ramp from the doorway up to the prep table (cats & manager walk up it instead of floating)
  { const a=new THREE.Vector3(DX,FLOOR_Y,-6.6), b=RAMP_TOP.clone(); b.y=0; const mid=a.clone().add(b).multiplyScalar(.5);
    const horiz=Math.hypot(b.x-a.x,b.z-a.z), len=Math.hypot(horiz,b.y-a.y);
    const ramp=new THREE.Group(); ramp.rotation.order='YXZ'; ramp.position.copy(mid); ramp.rotation.y=Math.atan2(b.x-a.x,b.z-a.z); ramp.rotation.x=-Math.atan2(b.y-a.y,horiz); scene.add(ramp);
    box(ramp,[1.25,.09,len],[0,-.05,0],mat('#c79464'));
    for(let k=0;k<6;k++) box(ramp,[1.2,.05,.07],[0,.02,-len/2+.35+k*(len-.7)/5],mat('#a9774d'));
    for(const sx of [-1,1]) box(ramp,[.07,.16,len],[sx*.62,0,0],mat('#9c6a47')); }
  doorPivot=new THREE.Group(); doorPivot.position.set(DX-1.22,0,-6.95); scene.add(doorPivot);
  box(doorPivot,[2.44,4.55,.16],[1.22,.4,0],wood);
  box(doorPivot,[2.1,4.1,.06],[1.22,.4,.1],woodLight);
  const doorSign=roundedLabel('店長專用', '#f8dfbd','#80543d'); doorSign.position.set(1.22,2.1,.16); doorSign.scale.set(1.25,.32,1); doorPivot.add(doorSign);
  sphere(doorPivot,.09,[2.1,.35,.16],mat('#d6a14e'));
  // Wall shelves and jars.
  box(scene,[5.2,.18,.62],[1.5,3.3,-9.2],wood);
  for(let i=0;i<5;i++) { const jar=cylinder(scene,.22,.25,.62,[-.35+i*.9,3.72,-9.2],mat(['#f3d4a2','#d7e4d2','#e8c4b6'][i%3],.3)); sphere(scene,.23,[-.35+i*.9,4.05,-9.2],mat('#fff0d4')); }
  // V4.0 afternoon window with soft sun shaft.
  box(scene,[4.2,2.6,.16],[-3.2,4.6,-9.74],mat('#fff6e4'),false,false);
  const glass=new THREE.Mesh(new THREE.PlaneGeometry(3.8,2.25),new THREE.MeshBasicMaterial({color:'#ffe6b8'}));
  glass.position.set(-3.2,4.6,-9.64); scene.add(glass);
  box(scene,[.1,2.3,.06],[-3.2,4.6,-9.6],mat('#f3e2c8'),false,false);
  box(scene,[3.85,.1,.06],[-3.2,4.6,-9.6],mat('#f3e2c8'),false,false);
  const shaft=new THREE.Mesh(new THREE.PlaneGeometry(3.6,11),new THREE.MeshBasicMaterial({color:'#fff0c8',transparent:true,opacity:.04,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));
  shaft.position.set(-2.2,2.6,-5.6); shaft.rotation.set(-1.05,0,.18); scene.add(shaft);
  // ---- V4.2 dessert-shop panorama around the prep table ----
  const FLOOR=-1.875;
  box(scene,[.35,12,30],[-17,3.8,-2],mat('#f3dcc2'),false,true);
  box(scene,[.35,12,30],[17,3.8,-2],mat('#f3dcc2'),false,true);
  for(let z=-9;z<=11;z+=2) box(scene,[34,.02,.03],[0,FLOOR+.01,z],mat('#caa384'),false,false); // floor planks
  // wainscot along the back wall
  box(scene,[34,1.6,.12],[0,FLOOR+.8,-9.8],mat('#d9b08b'),false,true);
  // Right: glass dessert display case with cakes
  box(scene,[5.2,2.1,1.8],[11.2,FLOOR+1.05,-3.2],wood);
  box(scene,[5.0,.08,1.6],[11.2,FLOOR+2.14,-3.2],woodLight);
  const caseGlass=new THREE.Mesh(new THREE.BoxGeometry(5.0,1.5,1.6),new THREE.MeshStandardMaterial({color:'#e8f4f4',transparent:true,opacity:.22,roughness:.05,metalness:.1}));
  caseGlass.position.set(11.2,FLOOR+2.93,-3.2); scene.add(caseGlass);
  box(scene,[5.0,.06,1.6],[11.2,FLOOR+3.68,-3.2],woodLight);
  const cakeColors=['#f6c2c8','#fff0d0','#7a4a36','#f3d27a','#d9eac0'];
  for(let i=0;i<5;i++){ const x=9.3+i*.95;
    cylinder(scene,.34,.34,.42,[x,FLOOR+2.4,-3.2],mat(cakeColors[i],.6),24);
    cylinder(scene,.36,.36,.08,[x,FLOOR+2.64,-3.2],mat('#fffaf0',.5),24);
    sphere(scene,.08,[x,FLOOR+2.73,-3.2],mat('#d94b52',.4));
    cylinder(scene,.42,.42,.04,[x,FLOOR+2.18,-3.2],mat('#ffffff',.3),24); }
  const caseSign=roundedLabel('今日甜點 SWEETS','#fff3df','#8a5a3e'); caseSign.position.set(11.2,FLOOR+4.2,-3.2); caseSign.scale.set(2.6,.55,1); scene.add(caseSign);
  // Right front: café table and two chairs
  const cafeTable=(x,z)=>{ cylinder(scene,.9,.9,.08,[x,FLOOR+1.55,z],woodLight,28); cylinder(scene,.08,.1,1.5,[x,FLOOR+.78,z],dark,12); cylinder(scene,.5,.5,.06,[x,FLOOR+.03,z],dark,20);
    sphere(scene,.22,[x-.2,FLOOR+1.72,z],mat('#fff1dc',.4),[1,.35,1]); cylinder(scene,.12,.1,.22,[x+.3,FLOOR+1.72,z+.1],mat('#ffffff',.3),16);
    for(const d of [-1,1]){ const cx=x+d*1.35; box(scene,[.9,.1,.9],[cx,FLOOR+.95,z],wood); box(scene,[.1,1.1,.9],[cx+d*.42,FLOOR+1.5,z],wood);
      for(const a of [-.35,.35]) for(const b of [-.35,.35]) box(scene,[.07,.95,.07],[cx+a,FLOOR+.47,z+b],dark); } };
  cafeTable(11.6,3.6);
  cafeTable(-12.6,3.4);
  // Left: potted plants and flour sacks
  const plant=(x,z,s=1)=>{ cylinder(scene,.45*s,.36*s,.8*s,[x,FLOOR+.4*s,z],mat('#c9744f'),20); for(let i=0;i<6;i++){ const a=i/6*Math.PI*2; sphere(scene,.42*s,[x+Math.cos(a)*.28*s,FLOOR+1.15*s+(i%2)*.25*s,z+Math.sin(a)*.28*s],mat(i%2?'#7fa86a':'#93ba78'),[1,1.2,1],12);} };
  plant(-15.6,-8.6,1.2); plant(15.6,-8.6,1.2); plant(15.4,8.0,1.1); plant(-15.4,8.0,1.1);
  for(let i=0;i<3;i++) sphere(scene,.55,[-14.6+i*.9,FLOOR+.45+(i===1?.55:0),-4.6],mat('#efe3cc'),[1,.8,.75],16);
  // Pendant lamps over the back counter (warm glow, kept out of the overview's line of sight)
  for(const x of [-5,0,5]){
    box(scene,[.02,2.2,.02],[x,8.1,-6.2],dark,false,false);
    const shade=new THREE.Mesh(new THREE.ConeGeometry(.62,.55,24,1,true),new THREE.MeshStandardMaterial({color:'#e9a66e',side:THREE.DoubleSide,roughness:.6})); shade.position.set(x,6.85,-6.2); scene.add(shade);
    const bulb=new THREE.Mesh(new THREE.SphereGeometry(.18,16,12),new THREE.MeshBasicMaterial({color:'#fff1c8'})); bulb.position.set(x,6.6,-6.2); scene.add(bulb);
  }
  const lampLight=new THREE.PointLight('#ffd9a8',16,18); lampLight.position.set(0,6.4,-6.2); scene.add(lampLight);
  // Chalk menu board on the right wall
  box(scene,[.1,2.4,3.4],[16.8,4.2,-1.5],mat('#3f4a44'),false,false);
  const menu=roundedLabel('鯛魚燒 · 巧克力 · 小魚乾','#3f4a44','#f4eedc'); menu.position.set(16.7,4.2,-1.5); menu.scale.set(3,.75,1); menu.material.rotation=0; scene.add(menu);
  // A few kitchen details.
  const clock=cylinder(scene,.48,.48,.12,[8.1,4.2,-9.72],cream,32); clock.rotation.x=Math.PI/2;
  const clockHand=box(scene,[.04,.34,.04],[8.1,4.2,-9.62],dark,false,false); clockHand.rotation.z=.5;
}
addRoom();

// Main prep table: the top surface is y = 0, with a 5 x 3 serpentine route.
box(scene,[13.6,.55,8.25],[0,-.36,0],wood);
box(scene,[13.25,.16,7.9],[0,-.02,0],woodLight);
for(const x of [-5.8,5.8]) for(const z of [-3.2,3.2]) box(scene,[.42,1.65,.42],[x,-1.35,z],wood);
box(scene,[12.4,.055,7.1],[0,.075,0],mat('#e9c79e'));

const tilePositions = {};
for(let pos=1;pos<=15;pos++) {
  const row=Math.floor((pos-1)/5), col=(pos-1)%5;
  const actualCol=row%2===0?col:4-col;
  tilePositions[pos]=new THREE.Vector3(-4.95+actualCol*2.48,.19,2.25-row*2.15);
}
const tileGroups=[];
const tileTypes={1:'start',2:'dessert',3:'dessert',4:'dessert',5:'box',6:'alarm',7:'dessert',8:'dessert',9:'dessert',10:'alarm',11:'dessert',12:'dessert',13:'dessert',14:'box',15:'finish'};
const tileNames={1:'起點',2:'小魚乾',3:'小魚乾',4:'巧克力',5:'破紙箱',6:'警報',7:'鯛魚燒',8:'小魚乾',9:'鯛魚燒',10:'警報',11:'鯛魚燒',12:'小魚乾',13:'巧克力',14:'破紙箱',15:'終點'};

// V4.3 desserts: ONE model per dessert, reused on the board, on the plates and in the "steal" animation,
// and drawn the same way in 2D by window.DessertArt (static/cat-art.js). Built with the bottom at y = 0.
function makeDessertModel(name){
  const g=new THREE.Group();
  if(name==='鯛魚燒'){                                     // taiyaki: golden fish-shaped cake, scale pattern, tail fan
    const gold=mat('#dd9b45',.7), crust=mat('#b8742c',.8), scale=mat('#c98436',.7);
    sphere(g,.3,[0,.07,0],crust,[1.3,.22,.88],28);
    sphere(g,.3,[0,.1,0],gold,[1.25,.3,.82],28);
    const tail=new THREE.Mesh(new THREE.ConeGeometry(.22,.34,3),gold); tail.rotation.z=Math.PI/2; tail.position.set(-.46,.1,0); tail.scale.set(1,1,.35); tail.castShadow=true; g.add(tail);
    for(let r=0;r<2;r++) for(let k=0;k<3;k++) sphere(g,.06,[-.14+k*.13,.18,-.08+r*.16],scale,[1,.35,1],10);
    sphere(g,.045,[.25,.17,.1],dark,[1,.6,1],10); sphere(g,.06,[.25,.16,-.06],scale,[1,.3,1],8);
  } else if(name==='巧克力'){                               // chocolate bar with grid and gold foil end
    box(g,[.56,.1,.36],[0,.05,0],mat('#5a3426',.55));
    for(let x=0;x<3;x++) for(let z=0;z<2;z++) box(g,[.14,.04,.13],[-.16+x*.16,.12,-.08+z*.16],mat('#6f4433',.5));
    box(g,[.2,.13,.38],[.22,.06,0],mat('#e2b04a',.25,.6));
    box(g,[.06,.135,.385],[.13,.06,0],mat('#c9473d',.6));
  } else {                                                  // 小魚乾: three slim dried sardines fanned out
    const body=mat('#a99a86',.6), back=mat('#6f6456',.7);
    for(let k=0;k<3;k++){ const f=new THREE.Group(); f.position.set(0,.03+k*.02,-.16+k*.16); f.rotation.y=(k-1)*.18; g.add(f);
      sphere(f,.2,[0,.03,0],body,[1.6,.22,.36],18); sphere(f,.2,[0,.055,-.01],back,[1.45,.12,.2],14);
      const tail=new THREE.Mesh(new THREE.ConeGeometry(.09,.16,3),body); tail.rotation.z=Math.PI/2; tail.position.set(-.38,.03,0); tail.scale.set(1,1,.35); f.add(tail);
      sphere(f,.025,[.24,.06,.05],dark,[1,1,1],8); }
  }
  return g;
}
function makeChocolate(parent){ const m=makeDessertModel('巧克力'); m.position.y=.3; parent.add(m); }
function makeFish(parent, dried=false){ const m=makeDessertModel(dried?'小魚乾':'鯛魚燒'); m.position.y=.3; parent.add(m); }
function makeTileProp(parent,pos) {
  if(pos===4||pos===13) makeChocolate(parent);
  else if([7,9,11].includes(pos)) makeFish(parent,false);
  else if([2,3,8,12].includes(pos)) makeFish(parent,true);
  else if([5,14].includes(pos)) {
    const carton=box(parent,[.62,.36,.52],[0,.38,0],mat('#ad815b')); carton.rotation.y=.12;
    const flap=box(parent,[.68,.07,.3],[0,.62,-.2],mat('#d0a47a')); flap.rotation.x=-.35;
    const hole=sphere(parent,.13,[.05,.59,.18],dark,[1,.25,.8]);
  } else if([6,10].includes(pos)) {
    cylinder(parent,.17,.17,.13,[0,.38,0],mat('#c94c43'));
    const bulb=sphere(parent,.16,[0,.58,0],mat('#ff6658',.25),[1,.7,1]);
  } else if(pos===1) {
    const matDoor=mat('#7eac80'); box(parent,[.52,.55,.1],[0,.48,0],matDoor);
    const knob=sphere(parent,.04,[.18,.47,.07],mat('#e9c16d'));
  } else if(pos===15) {
    const flag=box(parent,[.08,.68,.08],[0,.7,0],steel); box(parent,[.5,.3,.05],[.26,.86,0],mat('#e9a36f'));
  }
}
for(let pos=1;pos<=15;pos++) {
  const group=new THREE.Group(); group.position.copy(tilePositions[pos]); scene.add(group); tileGroups[pos]=group;
  const base=new THREE.Mesh(new THREE.BoxGeometry(2.24,.18,1.82),tileMats[tileTypes[pos]]);
  base.position.y=0; base.castShadow=true; base.receiveShadow=true; group.add(base);
  const edge=new THREE.Mesh(new THREE.BoxGeometry(2.28,.08,1.86),mat('#a87957'));
  edge.position.y=-.12; group.add(edge);
  makeTileProp(group,pos);
  const label=roundedLabel(`${String(pos).padStart(2,'0')}  ${tileNames[pos]}`, '#fff7e9','#76513c');
  label.position.set(0,.94,.62); label.scale.set(1.35,.31,1); group.add(label);
  if([6,10].includes(pos)) { const stripe=box(group,[2.12,.025,.13],[0,.11,-.77],mat('#d95f55')); stripe.rotation.y=.0; }
}

// Three small ceramic plates, each with two physical dessert spots.
const plateGroups=[];
const MAX_CATS=4;
const plateLayout=(count)=>({1:[0],2:[-2.6,2.6],3:[-4.15,0,4.15]})[count]||[-4.95,-1.65,1.65,4.95];
for(let i=0;i<MAX_CATS;i++) {
  const pg=new THREE.Group(); pg.position.set([-4.15,0,4.15,8.3][i],.2,4.0); scene.add(pg); plateGroups.push(pg);
  const dish=cylinder(pg,.92,.86,.12,[0,0,0],mat('#fff5e8',.3));
  const rim=cylinder(pg,.94,.92,.055,[0,.07,0],mat('#e8c9aa',.3));
  for(let j=0;j<2;j++) {
    const slot=new THREE.Group(); slot.position.set(j===0?-.38:.38,.13,0); pg.add(slot);
    const dessert=sphere(slot,.2,[0,.08,0],mat('#d6b99a'),[1,.25,.8]); dessert.visible=false;
    slot.userData.dessert=dessert; slot.userData.item=null;
  }
  const tag=roundedLabel(['橘貓點心盤','虎斑點心盤','三花點心盤','奶油點心盤'][i]); tag.position.set(0,.55,.8); tag.scale.set(1.4,.28,1); pg.add(tag); pg.userData.tag=tag;
}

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
function createCat(kind, name, manager=false) { return manager?createUprightCat(kind,name,true):createQuadCat(kind,name); }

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
const managerCat=createCat('manager','海盜店長',true); managerCat.position.set(DOOR_X,FLOOR_Y,-8.4); managerCat.visible=false; managerCat.scale.set(.86,.86,.86); scene.add(managerCat);   // V4.3: off-stage (behind the door) until an alarm
const alarmLight=new THREE.PointLight('#ff3e36',0,13,2); alarmLight.position.set(0,3.1,-2.1); scene.add(alarmLight);
const sirenGroup=new THREE.Group(); sirenGroup.position.set(0,1.9,-2.1); scene.add(sirenGroup);
cylinder(sirenGroup,.27,.27,.13,[0,0,0],mat('#b83e36'),24);
const sirenBulb=sphere(sirenGroup,.2,[0,.2,0],mat('#ff554b',.2),[1,.8,1]);
const defaultNames=['橘橘','灰灰','花花','奶奶'];
for(let i=0;i<MAX_CATS;i++) { const cat=createCat(['orange','tabby','calico','cream'][i],defaultNames[i]); cat.visible=i<3; scene.add(cat); playerCats.push(cat); }
let activeCount=3;
const activeCats=()=>playerCats.slice(0,activeCount);

// Independent tile-slot placement keeps multiple cats from occupying the same exact point.
function getTileSlotPosition(tileIndex, playerIndex, players) {
  const base=tilePositions[tileIndex] || tilePositions[1];
  const group=players.filter(p=>p.pos===tileIndex).sort((a,b)=>a.id-b.id);
  const slot=Math.max(0,group.findIndex(p=>p.id===playerIndex));
  const offsets=group.length<=3?[[-.48,.02],[.48,.02],[0,-.42]]:[[-.5,.12],[.5,.12],[-.3,-.42],[.3,-.42]];
  const offset=offsets[slot%offsets.length];
  return new THREE.Vector3(base.x+offset[0],.11,base.z+offset[1]);
}

const activeTileMat=mat('#ffe4a9');
function dessertColor(name) { return name==='巧克力'?'#5b382d':name==='鯛魚燒'?'#d99a45':'#b58a59'; }
function updatePlates(players) {
  players.forEach((p,i)=>{
    const pg=plateGroups[i];
    pg.children.filter(c=>c.userData && c.userData.slotIndex!==undefined).forEach(c=>{pg.remove(c);c.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});});
    for(let slot=0;slot<2;slot++) {
      const dessert=p.desserts[slot]; if(!dessert) continue;
      const foodGroup=new THREE.Group(); foodGroup.position.set(slot===0?-.38:.38,.14,0); pg.add(foodGroup);
      const model=makeDessertModel(dessert.name); model.scale.setScalar(.62); model.position.y=.02; foodGroup.add(model);
      const earned=p.desserts.reduce((sum,item)=>sum+Number(item.score||0),0);
      const retained=earned>0?Math.max(.35,Math.min(1,Number(p.score||0)/earned)):1;
      foodGroup.scale.setScalar(retained);
      foodGroup.userData.slotIndex=slot;
    }
  });
}
function updateState(state) {
  if(!state || !state.players) return;
  state.players.forEach((p,i)=>{
    // V4.3: the player picked a cat on the setup screen → rebuild that seat with the chosen breed
    if(p.color && playerCats[i] && playerCats[i].userData.kind!==p.color && ['orange','tabby','calico','cream'].includes(p.color)) {
      const old=playerCats[i]; const fresh=createCat(p.color,p.name);
      fresh.position.copy(old.position); fresh.rotation.copy(old.rotation); fresh.visible=old.visible;
      scene.remove(old); scene.add(fresh); playerCats[i]=fresh;
      if(updateEffects.nextBlink) updateEffects.nextBlink.delete(old);
    }
    const cat=playerCats[i];
    const pg=plateGroups[i], plateTag=pg?.userData.tag, plateText=`${p.name} 的點心盤`;
    if(plateTag && pg.userData.label!==plateText){ plateTag.material.map.dispose(); const r=roundedLabel(plateText); plateTag.material.map=r.material.map; r.material.dispose(); pg.userData.label=plateText; }
    const tag=cat.userData.nameSprite;
    if(tag?.material?.map && cat.userData.displayName!==p.name) {
      tag.material.map.dispose();
      const replacement=roundedLabel(p.name);
      tag.material.map=replacement.material.map;
      replacement.material.dispose();
      cat.userData.displayName=p.name;
    }
    if(!cat.userData.performing) cat.position.copy(getTileSlotPosition(p.pos,i,state.players));
    cat.visible=true;
  });
  // V4.0: 2–4 players (cream cat + 4th plate), unused cats/plates hidden.
  activeCount=Math.min(MAX_CATS,state.players.length);
  playerCats.forEach((cat,i)=>{ if(i>=activeCount) cat.visible=false; });
  const xs=plateLayout(activeCount);
  plateGroups.forEach((pg,i)=>{ pg.visible=i<activeCount; if(i<activeCount) pg.position.x=xs[i]; });
  state.board?.slice(1).forEach(tile=>{
    const group=tileGroups[tile.pos]; if(!group) return;
    group.children[0].material=tile.pos===state.current_player?.pos?activeTileMat:tileMats[tile.type];
  });
  updatePlates(state.players);
  const active=state.current_index ?? 0;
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
    const off=[[-.48,.02],[.48,.02],[0,-.42],[.3,-.42]][playerIndex%4];
    pos.x=tilePositions[tileIndex].x+off[0]; pos.z=tilePositions[tileIndex].z+off[1];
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
function tween(ms, step){ return new Promise(resolve=>{const began=performance.now();const tick=now=>{const t=clamp01((now-began)/ms);step(t);if(t<1)requestAnimationFrame(tick);else resolve();};requestAnimationFrame(tick);}); }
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
async function hopTo(cat, dest){                       // 1 step: soft little hop on all fours
  const u=cat.userData, rig=u.rig, fp=u.frontPaws||[], bl=u.backLegs||[];
  await tween(150,t=>{rig.scale.set(1+.06*t,1-.16*t,1+.06*t);rig.position.y=-.08*t;});
  const origin=cat.position.clone();
  await tween(470,t=>{const e=easeInOut(t);cat.position.lerpVectors(origin,dest,e);cat.position.y=origin.y+(dest.y-origin.y)*e+Math.sin(t*Math.PI)*.5;
    const st=Math.sin(t*Math.PI); rig.position.y=-.08*(1-t); rig.scale.set(1-.04*st,1+.08*st,1+.06*st); rig.rotation.x=-.18*Math.cos(t*Math.PI);
    fp.forEach(p=>p.rotation.x=-.6*st); bl.forEach(p=>p.rotation.x=.55*st);});
  await tween(160,t=>{const k=Math.sin(t*Math.PI);rig.scale.set(1+.08*k,1-.14*k,1+.05*k);rig.rotation.x=0;fp.forEach(p=>p.rotation.x=0);bl.forEach(p=>p.rotation.x=0);});
  rig.scale.set(1,1,1); rig.position.y=0;
}
async function strideTo(cat, dest){                    // 2 steps: a big four-legged walking stride per tile
  const u=cat.userData, rig=u.rig;
  const origin=cat.position.clone();
  await tween(640,t=>{cat.position.lerpVectors(origin,dest,t);const w=Math.sin(t*Math.PI*2);
    cat.position.y=origin.y+(dest.y-origin.y)*t+Math.abs(w)*.08;
    gait(u,w,.75); rig.rotation.z=.05*w; rig.rotation.x=.04;
    if(u.head) u.head.rotation.x=.06*Math.abs(w);
    if(u.tailPivot) u.tailPivot.rotation.z=.3*w;});
}
async function pounceTo(cat, dest){                    // 3 steps: crouch + butt wiggle → leap with paws forward → land
  const u=cat.userData, rig=u.rig, fp=u.frontPaws||[], bl=u.backLegs||[];
  await tween(380,t=>{const e=easeInOut(Math.min(1,t*1.6));rig.position.y=-.14*e;rig.rotation.x=.16*e;rig.rotation.z=Math.sin(t*Math.PI*8)*.07*e;
    fp.forEach(p=>p.rotation.x=-.35*e); bl.forEach(p=>p.rotation.x=.25*e);
    if(u.tailPivot) u.tailPivot.rotation.z=Math.sin(t*Math.PI*8)*.4;});
  const origin=cat.position.clone();
  await tween(720,t=>{const e=easeInOut(t);cat.position.lerpVectors(origin,dest,e);cat.position.y=origin.y+(dest.y-origin.y)*e+Math.sin(t*Math.PI)*1.5;
    const air=Math.sin(t*Math.PI);
    rig.position.y=-.14*(1-Math.min(1,t*4)); rig.rotation.z=0;
    rig.scale.set(1-.05*air,1-.08*air,1+.25*air);                 // stretch long in the air
    rig.rotation.x=-.38+.7*t;                                      // nose up at take-off → nose down at landing
    fp.forEach(p=>p.rotation.x=-1.35*Math.min(1,t*3));             // both front paws reach forward
    bl.forEach(p=>p.rotation.x=1.2*air);});                        // back legs stretch out behind
  await tween(240,t=>{const k=Math.sin(t*Math.PI);rig.scale.set(1+.12*k,1-.22*k,1+.06*k);rig.rotation.x=.32*(1-t);fp.forEach(p=>p.rotation.x=-1.35*(1-t));bl.forEach(p=>p.rotation.x=0);});
}
async function animateCatMove(cat, from, to, steps, playerIndex, players) {
  from=Number(from); to=Number(to);
  if(!(to>from) || !tilePositions[to]) return;
  const targetFor=(pos)=>tileSlot(pos,playerIndex,players);
  const face=(dest)=>turnTo(cat,Math.atan2(dest.x-cat.position.x,dest.z-cat.position.z),200);
  if(!cat.userData.rig){ cat.position.copy(targetFor(to)); return; }
  if(steps===3){ const d=targetFor(to); await face(d); await pounceTo(cat,d); setMood(cat,'happy'); }
  else if(steps===2){ for(let pos=from+1;pos<=to;pos++){ const d=targetFor(pos); await face(d); await strideTo(cat,d); } }
  else { for(let pos=from+1;pos<=to;pos++){ const d=targetFor(pos); await face(d); await hopTo(cat,d); } }
  poseReset(cat); cat.position.copy(targetFor(to));
  await turnTo(cat,0,220);                               // turn back to face the camera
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
async function scripted(fn){ scriptDepth++; try { return await fn(); } finally { scriptDepth--; } }
/** Action Follow on a cat. live=true tracks every hop; otherwise the anchor is frozen (no shaking camera). */
function followCat(cat, live=false) {
  if(live) return director.follow(()=>[cat.position.x,cat.position.z]);
  const x=cat.position.x, z=cat.position.z; return director.follow(()=>[x,z]);
}
function animateFor(ms, step) {
  return new Promise(resolve=>{const began=performance.now();const tick=now=>{const t=clamp01((now-began)/ms);step(t,now);if(t<1)requestAnimationFrame(tick);else resolve();};requestAnimationFrame(tick);});
}
function disposeTree(obj){ obj.traverse(o=>{ if(o.geometry)o.geometry.dispose(); if(o.material&&!o.material.userData?.shared)o.material.dispose(); }); }

async function playBoxSearch(playerIndex, state) {
  const player=state.players[playerIndex], cat=playerCats[playerIndex], tile=tilePositions[player.pos];
  if(!cat||!tile)return;
  return scripted(async()=>{
  await followCat(cat);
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
  await animateFor(1350,(t)=>{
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
  await animateFor(520,(t)=>{
    carton.position.set(from.x+1.6*t, from.y+Math.sin(t*Math.PI)*1.1-.4*t*t, from.z-1.1*t);
    carton.rotation.set(t*4,t*2.5,t*3); carton.scale.setScalar(1-.55*t);
    cloud.position.y=.08*Math.sin(t*8)+.2*t;
  });
  scene.remove(carton,cloud,mouse); disposeTree(carton); disposeTree(cloud); disposeTree(mouse);
  await sleep(150);
  setMood(cat,'hungry');
  });
}
async function playHide(playerIndex) {
  const cat=playerCats[playerIndex]; if(!cat)return;
  return scripted(async()=>{
    await followCat(cat);
    const recs=await hideIntoBoxes([cat]);
    await sleep(500);
    await popOutOfBoxes(recs,'hungry');
  });
}
// V4.3 route: behind the door (floor) → threshold (floor) → ramp top (table) → table
const MANAGER_BEHIND_DOOR=new THREE.Vector3(DOOR_X,FLOOR_Y,-8.4);
const MANAGER_THRESHOLD=new THREE.Vector3(DOOR_X,FLOOR_Y,-6.7);
const MANAGER_RAMP_TOP=new THREE.Vector3(RAMP_TOP.x,0,RAMP_TOP.z);
const MANAGER_STAND=new THREE.Vector3(-4.5,0,-3.4);
const MANAGER_HOME=MANAGER_STAND, MANAGER_DOOR=MANAGER_THRESHOLD;
/** Walk an object along straight segments at `speed` units/s, facing each segment and pitching on slopes. */
async function walkPath(obj, pts, speed=3, perFrame){
  for(let k=1;k<pts.length;k++){
    const a=pts[k-1], b=pts[k], horiz=Math.hypot(b.x-a.x,b.z-a.z), d=a.distanceTo(b); if(d<1e-3) continue;
    if(horiz>1e-3) obj.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);
    obj.rotation.x=-Math.atan2(b.y-a.y,Math.max(horiz,1e-3))*(horiz>1e-3?1:0);
    await tween(Math.max(140,d/speed*1000),t=>{obj.position.lerpVectors(a,b,t);if(perFrame)perFrame(t,k);});
  }
  obj.rotation.x=0;
}
const catFloor=(x,z)=>new THREE.Vector3(x,FLOOR_Y+.04,z);
const ARM_REST=-.35, ARM_UP=-1.25, ARM_HIT=1.55;
/** Swing the rolling pin `hits` times (wind-up behind the head, smack forward/down). onHit fires at each impact. */
function setDoor(open, ms=450){
  if(!doorPivot) return Promise.resolve();
  const from=doorPivot.rotation.y, to=open?-1.45:0;
  return tween(ms,t=>{doorPivot.rotation.y=from+(to-from)*easeInOut(t);});
}
async function swingPin(ms, hits=2, onHit=()=>{}) {
  const arm=managerCat.userData.pin; if(!arm) return sleep(ms);
  let fired=0;
  await animateFor(ms,(t)=>{
    const phase=(t*hits)%1, k=Math.min(hits-1,Math.floor(t*hits));
    arm.rotation.x=phase<.55?ARM_REST+(ARM_UP-ARM_REST)*easeInOut(phase/.55):ARM_UP+(ARM_HIT-ARM_UP)*Math.min(1,(phase-.55)/.25);
    if(phase>=.8 && fired<=k){ fired=k+1; onHit(k); }
  });
  arm.rotation.x=ARM_REST;
}
function makeWhack(at){
  const tag=roundedLabel('啪！','#ffe27a','#b8452f'); tag.material.depthTest=false; tag.position.copy(at); tag.scale.set(.9,.36,1); scene.add(tag);
  const began=performance.now();
  activeFx.add({update(now){const t=clamp01((now-began)/450);tag.scale.set(.9*(1+.5*t),.36*(1+.5*t),1);tag.material.opacity=1-t;tag.position.y=at.y+.4*t;if(t>=1){scene.remove(tag);tag.material.map.dispose();tag.material.dispose();return false;}return true;}});
}
/** Manager chases the cat and spanks it with the rolling pin; shows the penalty label. */
async function spankCat(playerIndex, lost) {
  const cat=playerCats[playerIndex]; if(!cat) return;
  if(!managerCat.visible){ managerCat.position.copy(MANAGER_STAND); managerCat.visible=true; }
  await followCat(cat);
  setMood(cat,'scared'); setMood(managerCat,'angry');
  const start=managerCat.position.clone();
  const target=new THREE.Vector3(cat.position.x-.15,0,cat.position.z-(cat.userData.quad?1.75:1.0)); // right behind the cat's bottom
  const chaseFace=Math.atan2(target.x-start.x,target.z-start.z);
  await animateFor(560,(t)=>{managerCat.position.lerpVectors(start,target,easeInOut(t));managerCat.position.y=Math.abs(Math.sin(t*Math.PI*5))*.1;managerCat.rotation.y=chaseFace*(1-t);
    cat.position.x+=Math.sin(t*60)*.004; });
  managerCat.rotation.y=0;
  const catStart=cat.position.clone();
  setMood(cat,'crying');
  await Promise.all([
    swingPin(900,2,()=>{ makeWhack(new THREE.Vector3(cat.position.x,1.15,cat.position.z-(cat.userData.quad?.75:.35))); }),
    animateFor(900,(t)=>{const bump=Math.abs(Math.sin(t*Math.PI*2));cat.position.y=catStart.y+bump*.28;cat.position.z=catStart.z+bump*.12;cat.rotation.x=-bump*.25;}),
  ]);
  cat.position.copy(catStart);cat.rotation.set(0,0,0);
  if(Number(lost)>0){makePenaltySprite(cat,lost);makePlateSmoke(playerIndex);}
  setMood(cat,'sad');
  await sleep(700); // let the tear-face and the 1.2 s penalty label read on camera
}
/** V4.3: after the alarm the manager walks back down the ramp, out through the kitchen door, and disappears. */
async function managerGoHome(){
  setMood(managerCat,'idle');
  const opening=setDoor(true,400);
  await walkPath(managerCat,[managerCat.position.clone(),MANAGER_RAMP_TOP,MANAGER_THRESHOLD],3.6,(t)=>{managerCat.position.y+=Math.abs(Math.sin(t*Math.PI*4))*.05;});
  await opening;
  await walkPath(managerCat,[MANAGER_THRESHOLD,MANAGER_BEHIND_DOOR],3.2);
  managerCat.visible=false; managerCat.rotation.set(0,0,0);
  await setDoor(false,450);
}
async function playManagerAttack(playerIndex, lost, state) {
  const cat=playerCats[playerIndex]; if(!cat)return;
  return scripted(async()=>{ await spankCat(playerIndex,lost); await managerGoHome(); setMood(cat,'hungry'); });
}
async function playAlarmIntro() {
  return scripted(async()=>{
  host.closest('.kitchen-scene')?.classList.add('alarm-active');
  alarmPulseUntil=performance.now()+3200;
  managerCat.position.copy(MANAGER_BEHIND_DOOR); managerCat.rotation.set(0,0,0); managerCat.visible=true;
  await director.door();                               // Door Event: watch the manager burst in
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
// manager spanks every exposed cat in player order (0.8 s apart).
// ---------------------------------------------------------------------------
async function playAlarmSiren(state) {
  return scripted(async()=>{
    host.closest('.kitchen-scene')?.classList.add('alarm-active');
    alarmPulseUntil=performance.now()+1600;
    if(director.mode!=='overview') await director.overview();
    (state?.players||[]).forEach((p,i)=>{ if(playerCats[i]) setMood(playerCats[i], p.pos<=8?'surprised':'smug'); });
    await sleep(1200);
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
  const recs=cats.map(cat=>({cat,box:makeHideBox(cat),home:cat.position.clone(),scale:cat.scale.clone()}));
  recs.forEach(r=>setMood(r.cat,'scared'));
  // box pops in while the cat trembles
  recs.forEach(r=>{r.s=r.cat.userData.baseScale||1;});
  await tween(320,t=>{recs.forEach(r=>{r.box.scale.setScalar(Math.max(.01,easeInOut(t)*r.s));r.cat.position.x=r.home.x+Math.sin(t*70)*.03;});});
  // hop up over the rim, then drop all the way inside
  await tween(300,t=>{recs.forEach(r=>{r.cat.position.set(r.home.x,r.home.y+Math.sin(t*Math.PI*.5)*1.35*r.s,r.home.z);r.cat.scale.copy(r.scale).multiplyScalar(1-.12*t);});});
  await tween(380,t=>{recs.forEach(r=>{r.cat.position.y=r.home.y+1.35-(1.35+2.25)*easeInOut(t);});});
  recs.forEach(r=>{r.cat.visible=false;});                 // fully inside: nothing of the cat shows
  await tween(300,t=>{recs.forEach(r=>r.box.userData.flaps.forEach(f=>{f.rotation.z=f.userData.side*2.4*(1-easeInOut(t));}));});
  await tween(650,t=>{recs.forEach(r=>{r.box.rotation.z=Math.sin(t*Math.PI*14)*.04*(1-t*.3);r.box.position.x=r.home.x+Math.sin(t*Math.PI*18)*.02;});});
  recs.forEach(r=>{r.box.rotation.z=0;r.box.position.x=r.home.x;});
  return recs;
}
async function popOutOfBoxes(recs, mood='happy'){
  if(!recs.length) return;
  await tween(260,t=>{recs.forEach(r=>r.box.userData.flaps.forEach(f=>{f.rotation.z=f.userData.side*2.4*easeInOut(t);}));});
  recs.forEach(r=>{r.cat.visible=true;r.cat.scale.copy(r.scale);setMood(r.cat,mood);});
  await tween(480,t=>{recs.forEach(r=>{r.cat.position.set(r.home.x,r.home.y-2.25+(2.25)*easeInOut(Math.min(1,t*1.4))+Math.sin(t*Math.PI)*.6,r.home.z);});});
  await tween(260,t=>{recs.forEach(r=>{r.box.scale.setScalar(Math.max(.01,(1-t)*(r.s||1)));});});
  recs.forEach(r=>{r.cat.position.copy(r.home);scene.remove(r.box);disposeTree(r.box);});
}
async function playAlarmResolution(batch, state, maybeState) {
  // game.js 呼叫方式為 (hiders[], victims[], state)；game-v41.js 為 ({hides, penalties}, state)
  if(Array.isArray(batch)) { batch={hides:batch,penalties:Array.isArray(state)?state:[]}; state=maybeState; }
  const hides=[...new Set(batch?.hides||[])].filter(i=>playerCats[i]).sort((a,b)=>a-b);
  const penalties=[...(batch?.penalties||[])].filter(p=>playerCats[p.playerIndex]).sort((a,b)=>a.playerIndex-b.playerIndex);
  return scripted(async()=>{
    host.closest('.kitchen-scene')?.classList.add('alarm-active');
    alarmPulseUntil=performance.now()+2600+penalties.length*2600;
    // 1) Door Event: manager bursts in with the rolling pin and looks around.
    managerCat.position.copy(MANAGER_BEHIND_DOOR); managerCat.rotation.set(0,0,0); managerCat.visible=true;
    await director.door();
    setMood(managerCat,'angry');
    await setDoor(true,220);                                   // door bursts open — he was not in the kitchen before
    await Promise.all([swingPin(1100,2),walkPath(managerCat,[MANAGER_BEHIND_DOOR,MANAGER_THRESHOLD,MANAGER_RAMP_TOP,MANAGER_STAND],5.2,(t)=>{managerCat.position.y+=Math.abs(Math.sin(t*Math.PI*3))*.08;})]);
    managerCat.rotation.y=0;
    for(let i=0;i<2;i++){managerCat.rotation.y=.55;await sleep(150);managerCat.rotation.y=-.55;await sleep(150);}
    managerCat.rotation.y=0;
    // 2) Everyone who used a hide card ducks into a box at the same time (shaking with fear).
    let boxes=[];
    if(hides.length){
      await director.overview();
      boxes=await hideIntoBoxes(hides.map(i=>playerCats[i]));
    }
    // 3) Spank every exposed cat in player order, 0.8 s between cats.
    for(let k=0;k<penalties.length;k++){
      await spankCat(penalties[k].playerIndex,penalties[k].lost);
      if(k<penalties.length-1) await sleep(800);
    }
    if(!penalties.length){ setMood(managerCat,'idle'); await sleep(400); }
    // 4) Manager leaves; hiders pop out relieved.
    await Promise.all([managerGoHome(), director.overview()]);   // watch him leave through the door
    if(boxes.length){ await popOutOfBoxes(boxes,'happy'); await sleep(300); }
    activeCats().forEach(c=>setMood(c,'hungry'));
    host.closest('.kitchen-scene')?.classList.remove('alarm-active');
    alarmPulseUntil=0;
  });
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
  await animateFor(850,(t)=>{const e=easeInOut(t);die.rotation.set(spinX*e,(1-e)*2.4,spinZ*e);die.position.y=2.9+Math.sin(t*Math.PI)*.8;});
  die.rotation.set(0,0,0);
  await animateFor(260,(t)=>{die.scale.setScalar(1+.25*Math.sin(t*Math.PI));});
  await sleep(380);
  scene.remove(die); die.geometry.dispose(); faces.forEach(m=>m.dispose());
}

async function playTake(playerIndex) {
  const cat=playerCats[playerIndex]; if(!cat)return;
  const before=window.treatHeistState;   // still the pre-take state while game.js awaits this
  const name=before?.pending_dessert?.name||before?.board?.[before.players?.[playerIndex]?.pos]?.name||'小魚乾';
  const slot=Math.min(1,before?.players?.[playerIndex]?.desserts?.length||0);
  return scripted(async()=>{
  if(director.mode!=='follow') await followCat(cat);
  setMood(cat,'smug'); const origin=cat.position.clone();
  const treat=new THREE.Group(); const tm=makeDessertModel(name); tm.scale.setScalar(.8); tm.position.y=-.08; treat.add(tm);
  treat.position.set(origin.x,origin.y+1.2,origin.z+.45); scene.add(treat);
  await animateFor(520,(t)=>{cat.position.y=origin.y+Math.sin(t*Math.PI)*.48;cat.rotation.z=Math.sin(t*Math.PI*2)*.12;treat.position.y=cat.position.y+1.2;treat.rotation.y=t*6;});
  cat.position.copy(origin);cat.rotation.set(0,0,0);
  makeConfetti(cat.position.clone().add(new THREE.Vector3(0,1.5,0)),22);
  // Smugly carries the treat to its own plate while the camera pulls back to Overview.
  const plate=plateGroups[playerIndex];
  const dest=plate.localToWorld(new THREE.Vector3(slot===0?-.38:.38,.3,0));
  const start=treat.position.clone();
  await Promise.all([director.overview(),animateFor(760,(t)=>{const e=easeInOut(t);treat.position.lerpVectors(start,dest,e);treat.position.y+=Math.sin(t*Math.PI)*2.2;treat.rotation.y=6+t*8;})]);
  scene.remove(treat); disposeTree(treat);
  makeConfetti(dest.clone(),14);
  setMood(cat,'happy'); await sleep(350); setMood(cat,'hungry');
  });
}
async function playPenaltyBatch(penalties, state) {
  for(let i=0;i<penalties.length;i++) {
    const item=penalties[i];
    await playManagerAttack(item.playerIndex,item.lost,state);
    if(i<penalties.length-1) await sleep(800);
  }
}
async function playStart(state) {
  return scripted(async()=>{
  const cats=activeCats();
  cats.forEach((cat,i)=>{poseReset(cat);cat.position.copy(catFloor(DOOR_X+(i-1.5)*.35,-8.6));cat.visible=false;cat.rotation.set(0,0,0);});
  await director.door();                               // Door Event: the door creaks open …
  await setDoor(true,700);
  // … and the cats sneak in one after another, low and on tiptoe, up the ramp onto the prep table
  const tops=cats.map((_,i)=>new THREE.Vector3(-4.7+i*.55,.11,-3.55+(i%2)*.3));
  await Promise.all(cats.map(async(cat,i)=>{
    await sleep(i*420); const u=cat.userData; cat.visible=true; setMood(cat,'scared');
    if(u.rig){u.rig.position.y=-.08;u.rig.scale.set(1.03,.9,1.03);}
    await walkPath(cat,[cat.position.clone(),catFloor(DOOR_X,-6.7),RAMP_TOP,tops[i]],1.9,(t)=>gait(u,Math.sin(performance.now()*.018),.42));
    poseReset(cat);
  }));
  setDoor(false,600);                                  // close the door quietly behind them
  // pull back to Overview while they creep to the start tile
  const origins=cats.map(c=>c.position.clone()), dests=cats.map((_,i)=>tileSlot(1,i,state.players));
  cats.forEach((c,i)=>{c.rotation.y=Math.atan2(dests[i].x-origins[i].x,dests[i].z-origins[i].z);});
  await Promise.all([director.overview(),animateFor(1000,(t)=>{cats.forEach((cat,i)=>{cat.position.lerpVectors(origins[i],dests[i],easeInOut(t));if(cat.userData.rig)cat.userData.rig.position.y=-.06;gait(cat.userData,Math.sin(t*Math.PI*6),.4);});})]);
  for(const cat of cats){ poseReset(cat); }
  await Promise.all(cats.map(c=>turnTo(c,0,220)));
  cats.forEach((cat,i)=>{cat.position.copy(dests[i]);setMood(cat,'hungry');});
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
  // 1) waddle off the board towards the door
  let origins=cats.map(c=>c.position.clone());
  let mids=cats.map((_,i)=>new THREE.Vector3(-4.6+i*.55,.11,-3.4+(i%2)*.3));
  await animateFor(1000,(t)=>{cats.forEach((cat,i)=>{cat.position.lerpVectors(origins[i],mids[i],easeInOut(t));cat.position.y+=Math.abs(Math.sin(t*Math.PI*5))*.1;cat.rotation.y=Math.atan2(mids[i].x-origins[i].x,mids[i].z-origins[i].z);cat.rotation.z=Math.sin(t*Math.PI*7)*.07;rub(cat,t);});});
  // 2) Door Event: the door opens and the full, round-bellied cats waddle down the ramp and out
  await director.door();
  await setDoor(true,600);
  await Promise.all(cats.map(async(cat,i)=>{
    await sleep(i*380);
    await walkPath(cat,[cat.position.clone(),RAMP_TOP,catFloor(DOOR_X,-6.7),catFloor(DOOR_X,-8.6)],1.8,(t)=>rub(cat,performance.now()/900));
    cat.visible=false;
  }));
  await setDoor(false,600);
  cats.forEach(cat=>{cat.rotation.set(0,0,0);poseReset(cat);if(cat.userData.belly)cat.userData.belly.scale.set(.66,.5,1.05);setMood(cat,'hungry');});
  });
}

let alarmMix=0;
function updateEffects(now) {
  for(const fx of [...activeFx]) if(!fx.update(now)) activeFx.delete(fx);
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
    await followCat(cat,true);                     // zoom in on the active cat …
    setMood(cat,'excited');
    await playDiceRoll(playerIndex,steps);          // V4.1: die lands on the real roll
    setMood(cat,'hungry');
    await animateCatMove(cat,from,to,steps,playerIndex,state.players); // … and keep tracking every hop
  });
}
window.TreatHeist3D={updateState,getTileSlotPosition,playStart,
  playMove:(playerIndex,from,to,steps,state)=>playMove(playerIndex,from,to,steps,state),
  playTake,playHide,playManagerAttack,playPenaltyBatch,playAlarmIntro,playBoxSearch,playFinish,
  playAlarmSiren,playAlarmResolution,playDiceRoll,setMood:(i,m)=>playerCats[i]&&setMood(playerCats[i],m),
  cameraOverview:()=>director.overview(),          // game.js render() awaits this between turns
  camera:{ overview:()=>director.overview(), door:()=>director.door(), followPlayer:(i)=>playerCats[i]&&followCat(playerCats[i]), isMoving:()=>director.moving, get mode(){return director.mode;} },
  debug:{ get manager(){ return managerCat; }, get cats(){ return playerCats; } },
  version:'4.3'};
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
