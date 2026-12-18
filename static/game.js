const $ = (selector) => document.querySelector(selector);
let gameState = null;
let busy = false;
const CAT_EMOJI = {orange: "🐈", tabby: "🐈‍⬛", calico: "🐱", cream: "😺"};
const CAT_LABEL = {orange:"橘貓",tabby:"虎斑貓",calico:"三花貓",cream:"奶油貓"};
const CAT_ORDER = ["orange","tabby","calico","cream"];
const CAT_COLOR = {orange: "#e99a60", tabby: "#89909a", calico: "#d6a36d", cream:"#d9bd8c"};
const CAT_BG = {orange: "#fff0df", tabby: "#edf0f2", calico: "#fff1e8", cream:"#fff5dc"};
const DESSERT_EMOJI = {"小魚乾":"🐟", "鯛魚燒":"🥮", "巧克力":"🍫"};
const TILE_DESSERT_EMOJI = DESSERT_EMOJI;
const TILE_EMOJI = {start:"🚪", dessert:"🍰", alarm:"🚨", box:"📦", finish:"🏁"};

async function api(path, payload={}) {
  const response = await fetch(path, {method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify(payload)});
  const data = await response.json();
  if (!response.ok || !data.ok) throw new Error(data.error || "發生未知錯誤");
  return data;
}
function setBusy(value) { busy = value; $("#roll-btn").disabled = value || !gameState || gameState.phase !== "ready" || gameState.game_over; }
function showToast(message) { const el=$("#toast"); el.textContent=message; el.classList.remove("hidden"); setTimeout(()=>el.classList.add("hidden"),2300); }
function showModal({stamp="🍰", eyebrow="A SWEET CHOICE", title, text, actions}) {
  $("#modal-stamp").textContent=stamp; $("#modal-eyebrow").textContent=eyebrow; $("#modal-title").textContent=title; $("#modal-text").textContent=text;
  const holder=$("#modal-actions"); holder.innerHTML="";
  actions.forEach(action=>{const button=document.createElement("button");button.className=action.primary?"primary-btn":"secondary-btn";button.textContent=action.label;button.disabled=busy;button.addEventListener("click",action.onClick);holder.appendChild(button);});
  $("#modal").classList.remove("hidden");
}
function hideModal(){ $("#modal").classList.add("hidden"); }
function renderBoard() {
  const board=$("#board"); board.innerHTML="";
  const positions={}; gameState.players.forEach(p=>{(positions[p.pos] ||= []).push(p);});
  gameState.board.slice(1).forEach(tile=>{
    const cell=document.createElement("div");cell.className=`tile ${tile.type}`;
    if(positions[tile.pos])cell.classList.add("active-tile");
    const number=document.createElement("span");number.className="tile-num";number.textContent=String(tile.pos).padStart(2,"0");
    const emoji=document.createElement("span");emoji.className="tile-emoji";emoji.textContent=tile.type==="dessert"?TILE_DESSERT_EMOJI[tile.name]:TILE_EMOJI[tile.type];
    const name=document.createElement("span");name.className="tile-name";name.textContent=tile.type==="dessert"?`${tile.name} ${tile.score}分`:tile.name;
    const pawns=document.createElement("div");pawns.className="cat-pawns";(positions[tile.pos]||[]).forEach(p=>{const pawn=document.createElement("span");pawn.className="pawn";pawn.textContent=CAT_EMOJI[p.color];pawn.title=p.name;pawns.appendChild(pawn);});
    cell.append(number,emoji,name,pawns);board.appendChild(cell);
  });
}
function renderPlayers() {
  const holder=$("#player-cards");holder.innerHTML="";
  gameState.players.forEach((p,i)=>{
    const card=document.createElement("article");card.className=`player-card ${i===gameState.current_index&&!gameState.game_over?"current":""} ${p.finished?"finished":""}`;
    card.style.setProperty("--cat-color",CAT_COLOR[p.color]);card.style.setProperty("--cat-bg",CAT_BG[p.color]);
    const head=document.createElement("div");head.className="player-head";
    head.innerHTML=`<div class="cat-avatar">${CAT_EMOJI[p.color]}</div><div><strong></strong><small>${p.finished?"已通過終點":`第 ${p.pos} 格 · ${p.cat}`}</small></div><div class="score">${Number(p.score).toFixed(1)}<small> 分</small></div>`;
    head.querySelector("strong").textContent=p.name;
    const stats=document.createElement("div");stats.className="stat-line";stats.innerHTML=`<span>🎴 拿取卡 <b>${p.take_cards}</b> 張</span><span>🛡️ 躲藏卡 <b>${p.hide_cards}</b> 張</span>`;
    const slots=document.createElement("div");slots.className="dessert-slots";
    for(let n=0;n<2;n++){const slot=document.createElement("div");slot.className="dessert-slot";const dessert=p.desserts[n];slot.textContent=dessert?DESSERT_EMOJI[dessert.name]:"＋";slot.title=dessert?`${dessert.name} ${dessert.score}分`:"尚未偷取";slots.appendChild(slot);}
    card.append(head,stats,slots);holder.appendChild(card);
  });
}
function renderPlates(){
  const holder=$("#plates-area");holder.innerHTML="";
  gameState.players.forEach(p=>{const plate=document.createElement("div");plate.className="plate";const label=document.createElement("span");label.className="plate-label";label.textContent=p.name+" 的點心盤";plate.appendChild(label);if(!p.desserts.length){const empty=document.createElement("span");empty.className="plate-empty";empty.textContent="等待甜點上桌…";plate.appendChild(empty);}else p.desserts.forEach(d=>{const food=document.createElement("span");food.className="plate-food";food.textContent=DESSERT_EMOJI[d.name];food.title=`${d.name} ${d.score}分`;plate.appendChild(food);});holder.appendChild(plate);});
}
let alarmPlan=null;
async function render() {
  if(!gameState)return;
  $("#round-number").textContent=gameState.round;
  $("#last-event").textContent=gameState.last_event;
  const current=gameState.current_player;
  if(current){$("#turn-name").textContent=current.name;$("#turn-cat").textContent=CAT_EMOJI[current.color];$("#turn-hint").textContent=current.finished?"已抵達終點":"準備好偷點心了嗎？";}else{$("#turn-name").textContent="任務完成";$("#turn-hint").textContent="所有貓咪都回家了！";}
  $("#dice-face").innerHTML=gameState.last_roll?`<span>${gameState.last_roll}</span>`:"<span>?</span>";
  renderBoard();renderPlayers();renderPlates();
  window.treatHeistState=gameState;
  if(window.TreatHeist3D) window.TreatHeist3D.updateState(gameState);
  // 一個行動全部結束、輪到下一位貓咪時，鏡頭平滑縮小回俯視總覽；轉場期間按鈕保持鎖定
  if(window.TreatHeist3D && typeof window.TreatHeist3D.cameraOverview==="function" && gameState.phase==="ready" && !gameState.game_over){ setBusy(true); try{ await window.TreatHeist3D.cameraOverview(); }catch(_e){} }
  setBusy(false);
  if(gameState.phase==="dessert_choice")promptDessert();
  if(gameState.phase==="alarm_choice")promptAlarm();
  if(gameState.game_over)showFinish();
}
function promptDessert(){
  const d=gameState.pending_dessert;const p=gameState.current_player;if(!d||!p)return;
  showModal({stamp:DESSERT_EMOJI[d.name],eyebrow:"A TEMPTING DESSERT",title:`發現${d.name}！`,text:`${p.name}，你還有 ${p.take_cards} 張拿取卡。要使用 1 張拿取卡，偷走這份價值 ${d.score} 分的甜點嗎？`,actions:[
    {label:"偷！放進我的盤子",primary:true,onClick:()=>submitDessert(true)},
    {label:"忍住，先不拿",onClick:()=>submitDessert(false)}
  ]});
}
async function submitDessert(take){
  const playerIndex=gameState?.current_index ?? 0;
  hideModal();setBusy(true);
  try{
    const data=await api("/api/dessert",{take});gameState=data.state;
    if(take && window.TreatHeist3D) await window.TreatHeist3D.playTake(playerIndex);
    render();
  }catch(e){setBusy(false);showToast(e.message);}
}
function promptAlarm(){
  const pending=gameState.pending_alarm;if(!pending||!pending.length)return;
  const target=pending[0];const p=gameState.players[target.player_id];
  showModal({stamp:"🚨",eyebrow:"MANAGER ALERT",title:`${p.name}，店長正在巡查！`,text:`你目前在第 ${p.pos} 格，位於警戒區（1～8格）。要使用唯一的躲藏卡，躲進破紙箱嗎？不使用就會被抓包，甜點分數減半。`,actions:[
    {label:"🛡️ 使用躲藏卡",primary:true,onClick:()=>submitAlarm(true)},
    {label:"😿 不使用，接受風險",onClick:()=>submitAlarm(false)}
  ]});
}
async function submitAlarm(useHide){
  const pending=gameState?.pending_alarm?.[0];
  const playerIndex=pending?.player_id ?? 0;
  const oldScore=gameState?.players?.[playerIndex]?.score ?? 0;
  hideModal();setBusy(true);
  try{
    const data=await api("/api/alarm/decision",{use_hide:useHide});gameState=data.state;
    alarmPlan ||= {hiders:[],victims:[]};
    if(useHide) alarmPlan.hiders.push(playerIndex);
    else alarmPlan.victims.push({playerIndex,lost:Math.max(0,oldScore-(gameState.players[playerIndex]?.score ?? oldScore))});
    // 全部詢問完才一次演出：躲藏 → 店長衝進來 → 依玩家順序追打
    if(gameState.phase!=="alarm_choice") await resolveAlarm();
    await render();
  }catch(e){setBusy(false);showToast(e.message);}
}
async function resolveAlarm(){
  const plan=alarmPlan||{hiders:[],victims:[]};alarmPlan=null;
  if(!window.TreatHeist3D) return;
  await window.TreatHeist3D.playAlarmResolution(plan.hiders,plan.victims,gameState);
}
function showFinish(){
  $("#modal").classList.add("hidden");const winners=gameState.winners;
  $("#winner-text").textContent=winners.length>1?`恭喜 ${winners.join("、")} 並列冠軍！`:`恭喜 ${winners[0]} 成為偷點心大王！`;
  const ranking=$("#final-ranking");ranking.innerHTML="";
  [...gameState.players].sort((a,b)=>b.score-a.score).forEach((p,i)=>{const row=document.createElement("div");row.className="rank-row"+(winners.includes(p.name)?" winner":"");row.innerHTML=`<span>${["🥇","🥈","🥉","4️⃣"][i]} ${escapeHtml(p.name)}</span><strong>${Number(p.score).toFixed(1)} 分</strong>`;ranking.appendChild(row);});
  $("#finish-screen").classList.remove("hidden");$("#roll-btn").disabled=true;
}
function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
let introController = null;

async function startGame(){
  const startButton = $("#start-btn");
  const skipButton = $("#skip-intro-btn");
  const count=Number($("#player-count").value);
  const names=Array.from({length:count},(_,i)=>$(`#name-${i}`).value.trim());
  startButton.disabled = true;
  setBusy(true);
  let intro;
  try{
    const data=await api("/api/new-game",{names});gameState=data.state;
    $("#setup-screen").classList.add("hidden");$("#game-screen").classList.remove("hidden");$("#finish-screen").classList.add("hidden");
    const scene = window.TreatHeist3D;
    if (scene) {
      intro = new AbortController();
      introController = intro;
      skipButton.classList.remove("hidden");
      await scene.playStart(gameState, intro.signal);
      if (introController !== intro) return;
    }
    const moveFocus = document.activeElement === skipButton;
    skipButton.classList.add("hidden");
    await render();
    if (moveFocus) $("#roll-btn").focus({ preventScroll: true });
  } catch (error) {
    if (gameState) await render();
    else setBusy(false);
    showToast(error.message);
  } finally {
    if (introController === intro) introController = null;
    skipButton.classList.add("hidden");
    startButton.disabled = false;
  }
}
async function roll(){
  if(busy||!gameState||gameState.phase!=="ready")return;
  const before=gameState;
  const playerIndex=before.current_index;
  const oldPos=before.players[playerIndex].pos;
  const oldScores=before.players.map(p=>Number(p.score));
  $("#three-scene").scrollIntoView({block:"center",behavior:"smooth"});   // 讓鏡頭演出完整出現在視窗內
  setBusy(true);const dice=$("#dice-face");dice.classList.remove("rolling");void dice.offsetWidth;dice.classList.add("rolling");
  try{
    const data=await api("/api/roll");gameState=data.state;
    const moved=gameState.players[playerIndex];
    const landed=gameState.board[moved.pos];
    if(window.TreatHeist3D){
      await window.TreatHeist3D.playMove(playerIndex,oldPos,moved.pos,gameState.last_roll,gameState);
      if(landed?.type==="alarm"){
        await window.TreatHeist3D.playAlarmIntro();
        const penalties=gameState.players.map((p,i)=>({playerIndex:i,lost:Math.max(0,oldScores[i]-Number(p.score))}))
          .filter(item=>item.lost>0 || (before.players[item.playerIndex].hide_cards===0 && gameState.players[item.playerIndex].pos<=8 && gameState.players[item.playerIndex].score===0));
        alarmPlan={hiders:[],victims:penalties};
        if(gameState.phase!=="alarm_choice") await resolveAlarm();   // 沒有人需要被詢問，直接進入店長演出
      }
      if(landed?.type==="box") await window.TreatHeist3D.playBoxSearch(playerIndex,gameState);
      if(gameState.game_over) await window.TreatHeist3D.playFinish();
    }
    render();
  }catch(e){if(gameState)render();setBusy(false);showToast(e.message);}
}
function resetToSetup(){
  introController?.abort();
  introController = null;
  gameState=null;alarmPlan=null;$("#finish-screen").classList.add("hidden");$("#game-screen").classList.add("hidden");$("#setup-screen").classList.remove("hidden");
}
function renderNameFields(){
  const count=Number($("#player-count").value), holder=$("#name-fields");
  const defaults=["橘橘","灰灰","花花","奶油"];
  const previous=Array.from(holder.querySelectorAll("input"),el=>el.value);
  holder.innerHTML="";
  CAT_ORDER.slice(0,count).forEach((color,i)=>{
    const label=document.createElement("label");label.className=`setup-player ${color}`;
    const avatar=document.createElement("span");avatar.className="setup-cat-avatar";avatar.textContent=CAT_EMOJI[color];
    const caption=document.createElement("span");caption.textContent=`玩家 ${i+1}・${CAT_LABEL[color]}`;
    const input=document.createElement("input");input.id=`name-${i}`;input.maxLength=12;input.value=previous[i]||defaults[i];input.setAttribute("aria-label",`${CAT_LABEL[color]}玩家名稱`);
    label.append(avatar,caption,input);holder.appendChild(label);
  });
}
$("#player-count").addEventListener("change",renderNameFields);
renderNameFields();
$("#start-btn").addEventListener("click",startGame);
$("#skip-intro-btn").addEventListener("click", () => introController?.abort());
$("#roll-btn").addEventListener("click",roll);
$("#replay-btn").addEventListener("click",resetToSetup);
$("#exit-btn").addEventListener("click",async()=>{try{await fetch("/api/quit",{method:"POST"});}finally{resetToSetup();}});
(async()=>{try{const response=await fetch("/api/state");const data=await response.json();if(data.started){gameState=data.state;$("#setup-screen").classList.add("hidden");$("#game-screen").classList.remove("hidden");render();}}catch(_e){/* Initial page can still start a new game. */}})();
