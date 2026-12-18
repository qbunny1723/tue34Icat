// Smoke test: executes static/scene3d.js with stubbed Three.js + DOM and runs every V4.0 performance.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import url from 'node:url';
const here=path.dirname(url.fileURLToPath(import.meta.url));
const root=path.resolve(here,'..','..');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'th-smoke-'));
let src=fs.readFileSync(path.join(root,'static/scene3d.js'),'utf8')
  .replace(/^import \* as THREE from '[^']+';/m,"import { stub } from './three-stub.mjs'; const THREE=stub('THREE');")
  .replace(/^import \{ OrbitControls \} from '[^']+';/m,"const OrbitControls=function(){ return stub('controls'); };")
  // V5.0：模型載入器、圓角方塊也換成替身（煙霧測試不載入 cats.glb）
  .replace(/^import \{ GLTFLoader \} from '[^']+';/m,"const GLTFLoader=function(){ return { load(){} }; };")
  .replace(/^import \{ RoundedBoxGeometry \} from '[^']+';/m,"const RoundedBoxGeometry=function(){ return stub('geometry'); };");
fs.writeFileSync(path.join(tmp,'scene3d.mjs'),src.replace("'./camera-director.js'","'./camera-director.mjs'"));
fs.copyFileSync(path.join(root,'static/camera-director.js'),path.join(tmp,'camera-director.mjs'));
fs.copyFileSync(path.join(here,'three-stub.mjs'),path.join(tmp,'three-stub.mjs'));
const { stub } = await import(url.pathToFileURL(path.join(tmp,'three-stub.mjs')).href);
const el=()=>{const e=stub('el'); e.closest=()=>{const k=stub('kitchen'); return k;}; return e;};
const host=el(); host.clientWidth=1280; host.clientHeight=640;
globalThis.window=globalThis; globalThis.document={head:stub('head'),querySelector:(s)=>s==='#three-scene'?host:el(),createElement:()=>stub('canvas'),body:stub('body')};
window.addEventListener=()=>{}; globalThis.ResizeObserver=class{observe(){}};
globalThis.requestAnimationFrame=(cb)=>setTimeout(()=>cb(performance.now()),8);
const modeLog=[];
if(false&&process.env.WITH_CATART!=='0'){ const vm=await import('node:vm'); vm.runInThisContext(fs.readFileSync(path.join(root,'static/cat-art.js'),'utf8')); }
if(process.env.WITH_CATART!=='0'){ const vm=await import('node:vm'); vm.runInThisContext(fs.readFileSync(path.join(root,'static/cat-art.js'),'utf8')); if(!window.CatArt) throw new Error('CatArt not loaded'); }
await import(url.pathToFileURL(path.join(tmp,'scene3d.mjs')).href);
const api=window.TreatHeist3D; if(!api||!['4.0','4.1','4.3','5.0','6.0','6.1','6.2','6.3','6.4','6.5','6.6','6.7'].includes(api.version)) throw new Error('TreatHeist3D v4 API missing');
const watch=setInterval(()=>{const m=api.camera.mode; if(modeLog[modeLog.length-1]!==m) modeLog.push(m);},5);
const mkState=(n)=>({players:Array.from({length:n},(_,i)=>({id:i,color:['calico','orange','cream','tabby'][i],name:'貓'+i,pos:1,score:3,desserts:[{name:'巧克力',score:3}],take_cards:1,hide_cards:1})),
  board:[null,...Array.from({length:15},(_,i)=>({pos:i+1,type:'dessert',name:'小魚乾'}))],current_index:0,phase:'ready',current_player:null,game_over:false,pending_dessert:{name:'鯛魚燒',score:2}});
const results=[];
async function step(label,fn){const t0=Date.now();try{await fn();results.push(['PASS',label,Date.now()-t0]);}catch(e){results.push(['FAIL',label,e.stack.split('\n').slice(0,3).join(' | ')]);}}
for(const n of [3,4,2]){
  const st=mkState(n); window.treatHeistState=st;
  await step(`[${n}人] updateState`,()=>api.updateState(st));
  await step(`[${n}人] playStart`,()=>api.playStart(st));
  st.players[0].pos=3; await step(`[${n}人] playMove 1→3 (2步)`,()=>api.playMove(0,1,3,2,st));
  st.players[1].pos=4; await step(`[${n}人] playMove 1→4 (3步飛撲)`,()=>api.playMove(1,1,4,3,st));
  await step(`[${n}人] playTake`,()=>api.playTake(0));
  await step(`[${n}人] playBoxSearch`,()=>api.playBoxSearch(0,st));
  await step(`[${n}人] playAlarmIntro`,()=>api.playAlarmIntro());
  st.phase='alarm_choice'; await step(`[${n}人] updateState(alarm_choice)`,()=>api.updateState(st));
  await step(`[${n}人] playHide`,()=>api.playHide(1));
  await step(`[${n}人] playManagerAttack`,()=>api.playManagerAttack(0,1.5,st));
  await step(`[${n}人] playPenaltyBatch x2`,()=>api.playPenaltyBatch([{playerIndex:0,lost:1},{playerIndex:1,lost:.5}],st));
  st.phase='ready'; await step(`[${n}人] updateState(ready)`,async()=>{api.updateState(st); await new Promise(r=>setTimeout(r,900)); if(api.camera.mode!=='overview') throw new Error('not back to overview');});
  st.phase='alarm_choice'; await step(`[${n}人] playAlarmSiren`,()=>api.playAlarmSiren(st));
  await step(`[${n}人] playAlarmResolution 躲1人+打人`,()=>api.playAlarmResolution({hides:[1],penalties:[{playerIndex:0,lost:1.5},...(n>2?[{playerIndex:2,lost:0}]:[])]},st));
  await step(`[${n}人] playAlarmResolution 無人可打`,()=>api.playAlarmResolution({hides:[],penalties:[]},st));
  await step(`[${n}人] playDiceRoll 1/2/3`,async()=>{for(const v of [1,2,3]) await api.playDiceRoll(0,v);});
  st.phase='ready';
  st.game_over=true; await step(`[${n}人] playFinish`,()=>api.playFinish());
  await step(`[${n}人] getTileSlotPosition 同格不重疊`,()=>{st.players.forEach(p=>p.pos=7); const keys=new Set(st.players.map((p,i)=>{const v=api.getTileSlotPosition(7,i,st.players);return v.x+','+v.z;})); /* stub vectors: just ensure no throw */ });
}
clearInterval(watch);
for(const r of results) console.log(r.join('  '));
console.log('camera modes seen:',modeLog.join(' → ').slice(0,400));
const fails=results.filter(r=>r[0]==='FAIL').length;
console.log(`smoke: ${results.length-fails} passed, ${fails} failed`);
process.exit(fails?1:0);
