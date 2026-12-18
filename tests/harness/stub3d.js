// 3D 替身：記錄呼叫順序（本環境無法載入 Three.js CDN）
window.__calls=[];
const rec=(name)=>async(...a)=>{window.__calls.push({name,args:JSON.parse(JSON.stringify(a.map(x=>x&&x.players?'state':x)))});await new Promise(r=>setTimeout(r,40));};
window.TreatHeist3D={updateState(){},playStart:rec('playStart'),playMove:rec('playMove'),playTake:rec('playTake'),playHide:rec('playHide'),
 playManagerAttack:rec('playManagerAttack'),playPenaltyBatch:rec('playPenaltyBatch'),playAlarmIntro:rec('playAlarmIntro'),playBoxSearch:rec('playBoxSearch'),
 playFinish:rec('playFinish'),playAlarmSiren:rec('playAlarmSiren'),playAlarmResolution:rec('playAlarmResolution'),setMood(i,m){window.__calls.push({name:'setMood',args:[i,m]});},
 camera:{isMoving:()=>false}};
