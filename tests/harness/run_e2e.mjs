// V4.1 端對端測試：Chrome + 測試伺服器。驗證項目 1/2/3/5/7 與無拿取卡訊息。
import { chromium } from 'playwright';
const BASE=process.env.BASE||'http://127.0.0.1:5055', SHOTS=process.env.SHOTS||'.';
const results=[]; const check=(ok,label,detail='')=>{results.push([ok?'PASS':'FAIL',label,detail]);};
const b=await chromium.launch({args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:1280,height:900}});
const errors=[]; p.on('pageerror',e=>errors.push(e.message)); p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
await p.goto(BASE); await p.waitForTimeout(400);
// 項目 1：初始頁頭像
check(await p.locator('.setup-cat-avatar img.cat-portrait').count()===3,'初始頁(3人) 角色頭像改為 3D 同款圖');
check(await p.locator('.setup-art .big-dessert img').count()===3,'初始頁大插圖依人數(3)顯示貓咪');
// 項目 2：人數選擇
await p.selectOption('#player-count','4'); await p.waitForTimeout(150);
check(await p.locator('.setup-art .big-dessert img').count()===4 && await p.locator('#name-3').isVisible() && await p.locator('.setup-cat-avatar img.cat-portrait').count()===4,'選 4 人：game.js 重繪後 4 欄都有 3D 頭像、插圖變 4 隻');
await p.selectOption('#player-count','2'); await p.waitForTimeout(150);
check(await p.locator('#name-2').count()===0 && await p.locator('.setup-art .big-dessert img').count()===2,'選 2 人：只剩 2 欄、插圖 2 隻');
await p.selectOption('#player-count','4'); await p.waitForTimeout(150);
// V4.3 選貓咪：第 1 位改選三花貓 → 與第 3 位互換
check(await p.locator('.setup-player .cat-picker').count()===4,'每位玩家都有選貓咪按鈕列');
await p.locator('.setup-player').nth(0).locator('.cat-pick[data-kind="calico"]').click(); await p.waitForTimeout(200);
const picked=await p.evaluate(()=>({kinds:TreatHeistV41.chosenKinds,n0:document.querySelector('#name-0').value,n2:document.querySelector('#name-2').value,sel0:document.querySelector('.setup-player .cat-pick.selected')?.dataset.kind}));
check(JSON.stringify(picked.kinds.slice(0,4))==='["calico","tabby","orange","cream"]' && picked.sel0==='calico','選三花貓後與原本的三花玩家互換',JSON.stringify(picked));
check(picked.n0==='花花' && picked.n2==='橘橘','預設名字跟著所選貓咪改變',picked.n0+'/'+picked.n2);
await p.screenshot({path:SHOTS+'/setup.png'});
await p.click('#start-btn'); await p.waitForTimeout(500);
const colors=await p.evaluate(()=>gameState.players.map(q=>q.color+':'+q.cat));
check(JSON.stringify(colors)==='["calico:三花貓","tabby:虎斑貓","orange:橘貓","cream:奶油貓"]','開局後遊戲狀態使用所選貓咪',JSON.stringify(colors));
const cardImg=await p.evaluate(()=>document.querySelector('#player-cards .cat-avatar img')?.alt);
check(cardImg==='三花貓','第 1 位玩家卡頭像為所選的三花貓',cardImg);
let st=await p.evaluate(()=>gameState.players.length); check(st===4,'4 人開局成功');
// 項目 5：遊玩頁頭像
check(await p.locator('#player-cards .cat-avatar img.cat-portrait').count()===4,'遊玩頁玩家卡 4 個 3D 同款頭像');
check(await p.locator('#turn-cat img.cat-portrait').count()===1,'回合卡頭像改為 3D 同款圖');
// 佈置警報情境：P0 在 4 擲 2 → 6；P1(3,有卡)、P2(7,有卡)、P3(5,無卡,4分)
await p.evaluate(async()=>{const r=await fetch('/api/_test/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({current_index:0,rolls:[2,1],players:[{pos:4,score:3,hide_cards:1},{pos:3,score:3,hide_cards:1},{pos:7,score:2,hide_cards:1},{pos:5,score:4,hide_cards:0}]})});gameState=(await r.json()).state;render();window.__calls.length=0;});
await p.click('#roll-btn'); await p.waitForSelector('#modal:not(.hidden)',{timeout:8000}); await p.waitForTimeout(200);
// 項目 3：骰子一致
const dice=await p.evaluate(()=>({pips:document.querySelectorAll('#dice-face circle').length,cap:document.querySelector('#dice-caption')?.textContent,roll:gameState.last_roll,move:window.__calls.find(c=>c.name==='playMove')?.args}));
check(dice.pips===2 && dice.roll===2,'介面骰面點數 = 伺服器擲出點數 (2)',JSON.stringify(dice));
check(dice.cap===`${await p.evaluate(()=>gameState.players[0].name)} 擲出 2 點`,'骰子下方顯示擲骰玩家與點數',dice.cap);
check(JSON.stringify(dice.move)==='[0,4,6,2,"state"]','3D playMove 收到同一點數與格號 (0,4→6,2步)',JSON.stringify(dice.move));
let names=await p.evaluate(()=>window.__calls.map(c=>c.name).filter(n=>n!=='setMood'));
check(names.includes('playAlarmSiren')&&!names.includes('playAlarmResolution')&&!names.includes('playHide')&&!names.includes('playManagerAttack'),'警報：先亮警示燈並詢問，尚未演出打貓/躲藏',names.join(','));
await p.screenshot({path:SHOTS+'/alarm-ask.png'});
// 依序回答：P0 不躲、P1 躲、P2 不躲
const answers=[false,true,false]; const asked=[];
for(const a of answers){ asked.push(await p.textContent('#modal-title')); await p.locator('#modal-actions button').nth(a?0:1).click(); await p.waitForTimeout(350);
  const n=await p.evaluate(()=>window.__calls.filter(c=>c.name==='playAlarmResolution').length);
  if(asked.length<3) check(n===0,`第 ${asked.length} 位回答後仍未演出（等所有人）`); }
const order=await p.evaluate(()=>gameState.players.slice(0,3).map(q=>q.name)); check(asked.every((t,i)=>t.startsWith(order[i])),'依玩家順序逐一詢問',asked.join(' / '));
const res=await p.evaluate(()=>window.__calls.filter(c=>c.name==='playAlarmResolution').map(c=>c.args[0]));
check(res.length===1,'全部回答後只統一演出一次',JSON.stringify(res));
const batch=res[0]||{};
check(JSON.stringify(batch.hides)==='[1]','統一演出中躲藏名單 = [灰灰]',JSON.stringify(batch.hides));
check(JSON.stringify((batch.penalties||[]).map(x=>[x.playerIndex,x.lost]).sort((a,b)=>a[0]-b[0]))==='[[0,1.5],[2,1],[3,2]]','被打名單含自動扣分者、扣分正確 (橘橘-1.5、花花-1、奶奶-2)',JSON.stringify(batch.penalties));
const scores=await p.evaluate(()=>gameState.players.map(p=>p.score)); check(JSON.stringify(scores)==='[1.5,3,1,2]','後端分數減半正確',JSON.stringify(scores));
check(await p.evaluate(()=>gameState.phase)==='ready','警報結束回到 ready');
// 無拿取卡：P1 在 1、0 張拿取卡，擲 1 → 第 2 格小魚乾
await p.evaluate(async()=>{const r=await fetch('/api/_test/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({current_index:1,rolls:[1],players:[{},{pos:1,take_cards:0}]})});gameState=(await r.json()).state;render();});
await p.click('#roll-btn'); await p.waitForSelector('#modal:not(.hidden)',{timeout:8000});
const txt=await p.textContent('#modal-text'); check(txt.includes('你已沒有拿取卡，不能拿取甜點'),'沒有拿取卡時顯示「你已沒有拿取卡，不能拿取甜點」',txt);
const pips1=await p.evaluate(()=>document.querySelectorAll('#dice-face circle').length); check(pips1===1,'第二次擲骰骰面 = 1 點');
check(await p.locator('#modal-stamp img.dessert-icon[alt="小魚乾"]').count()===1,'甜點詢問視窗使用與 3D 相同的小魚乾圖示');
await p.locator('#modal-actions button').first().click(); await p.waitForTimeout(400);
// 偷鯛魚燒：花花(index 2) 在第 6 格擲 1 → 第 7 格鯛魚燒
await p.evaluate(async()=>{const r=await fetch('/api/_test/setup',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({current_index:2,rolls:[1],players:[{},{},{pos:6,take_cards:2}]})});gameState=(await r.json()).state;render();});
await p.click('#roll-btn'); await p.waitForSelector('#modal:not(.hidden)',{timeout:8000}); await p.waitForTimeout(150);
check(await p.locator('#modal-stamp img.dessert-icon[alt="鯛魚燒"]').count()===1,'鯛魚燒詢問視窗顯示鯛魚燒圖示（不再是月餅 emoji）');
await p.locator('#modal-actions button').first().click(); await p.waitForTimeout(500);
check(await p.locator('#player-cards .player-card').nth(2).locator('.dessert-slot img.dessert-icon[alt="鯛魚燒"]').count()===1,'玩家卡甜點欄顯示鯛魚燒圖示');
await p.screenshot({path:SHOTS+'/game.png'});
check(!errors.length,'頁面無 JavaScript 錯誤',errors.join(' | '));
for(const r of results) console.log(r.join('  '));
console.log(`e2e: ${results.filter(r=>r[0]==='PASS').length} passed, ${results.filter(r=>r[0]==='FAIL').length} failed`);
await b.close(); process.exit(results.some(r=>r[0]==='FAIL')?1:0);
