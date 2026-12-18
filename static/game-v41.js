/* 偷點心大作戰 V4.1 修正層：請在 game.js「之後」以一般 <script> 載入。
 *
 * game.js 是一般 script，它最外層的 let/const/function（gameState、busy、api、render、setBusy、
 * showModal、hideModal、showToast、promptDessert、promptAlarm、submitAlarm…）在整個頁面共用，
 * 所以這裡可以直接沿用並替換流程，不需要重寫 game.js：
 *   1/5. 初始頁、遊玩頁、回合卡、棋盤小棋子、結尾畫面的 emoji 換成與 3D 版同款的貓咪頭像（CatArt）
 *   2.   保證有 2～4 人選擇（若 index.html 沒有，就自動補上）
 *   3.   骰子：介面骰面依序滾動並停在伺服器實際擲出的點數，顯示「誰擲出幾點」，3D 骰子落在同一點數
 *   4.   移動交給 3D 的 1 步輕跳／2 步大步／3 步飛撲
 *   7.   警報：先逐一詢問所有玩家，全部回答完才統一播放「店長進門 → 一起躲 → 依序打屁股」
 */
(function () {
  'use strict';
  if (typeof gameState === 'undefined' || typeof api !== 'function') {
    console.warn('[V4.1] game.js 尚未載入，修正層未啟用。請把 game-v41.js 放在 game.js 之後。');
    return;
  }
  const S = () => window.TreatHeist3D;
  const art = () => window.CatArt;
  const KIND_ORDER = ['orange', 'tabby', 'calico', 'cream'];
  const KIND_LABEL = { orange: '橘貓', tabby: '虎斑貓', calico: '三花貓', cream: '奶油貓' };
  const DEFAULT_NAMES = ['橘橘', '灰灰', '花花', '奶奶'];
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let alarmBatch = null;          // { hides: [playerIndex], penalties: [{playerIndex, lost}] }

  /* ---------- 1 / 5：與 3D 相同的貓咪頭像 ---------- */
  function portraitImg(kind, mood, size, extraClass) {
    const img = document.createElement('img');
    img.src = art().portraitURL(kind, mood, 128);
    img.alt = KIND_LABEL[kind] || '貓咪';
    img.className = 'cat-portrait ' + (extraClass || '');
    img.width = img.height = size;
    img.draggable = false;
    return img;
  }
  function setPortrait(el, kind, mood, size) {
    if (!el || !art() || !kind) return;
    const key = kind + '|' + mood + '|' + size;
    if (el.dataset.portrait === key && el.querySelector('img.cat-portrait')) return;
    el.dataset.portrait = key;
    el.textContent = '';
    el.appendChild(portraitImg(kind, mood, size));
  }
  function moodFor(p) {
    if (!p) return 'hungry';
    if (gameState && gameState.game_over) return (gameState.winners || []).includes(p.name) ? 'happy' : 'smug';
    if (p.finished) return 'happy';
    if (gameState && gameState.phase === 'alarm_choice' && p.pos <= 8) return 'scared';
    if (p.desserts && p.desserts.length) return 'smug';
    return 'hungry';
  }
  function decorateGame() {
    if (!gameState || !art()) return;
    const players = gameState.players || [];
    document.querySelectorAll('#player-cards .player-card').forEach((card, i) => {
      const p = players[i]; if (!p) return;
      setPortrait(card.querySelector('.cat-avatar'), p.color, moodFor(p), 44);
    });
    const cur = gameState.current_player;
    const turn = document.querySelector('#turn-cat');
    if (turn) {
      if (cur) setPortrait(turn, cur.color, 'hungry', 48);
      else if ((gameState.winners || []).length) {
        const w = players.find((p) => p.name === gameState.winners[0]); if (w) setPortrait(turn, w.color, 'happy', 48);
      }
    }
    document.querySelectorAll('.pawn, .pawn-3d').forEach((el) => {
      const kind = art().kindFromText(el.textContent) || el.dataset.kind; if (kind) { el.dataset.kind = kind; setPortrait(el, kind, 'hungry', 22); }
    });
    const finishCat = document.querySelector('.finish-cat');
    if (finishCat && !gameState.game_over && finishCat.dataset.portrait) { delete finishCat.dataset.portrait; finishCat.textContent = '😽'; }
    if (finishCat && gameState.game_over && !finishCat.dataset.portrait) {
      finishCat.dataset.portrait = 'winners'; finishCat.textContent = '';
      players.filter((p) => (gameState.winners || []).includes(p.name)).forEach((p) => finishCat.appendChild(portraitImg(p.color, 'happy', 96)));
    }
  }
  function decorateSetup() {
    if (!art()) return;
    document.querySelectorAll('.setup-player').forEach((row, i) => {
      const kind = chosenKinds[i] || KIND_ORDER[i];
      let avatar = row.querySelector('.setup-cat-avatar');
      if (!avatar) { avatar = document.createElement('span'); avatar.className = 'setup-cat-avatar'; row.prepend(avatar); }
      setPortrait(avatar, kind, 'hungry', 36);
    });
    // 初始頁左側大插圖：改成與 3D 相同的四隻貓
    const big = document.querySelector('.setup-art .big-dessert');
    if (big && !big.dataset.portrait) {
      big.dataset.portrait = 'cats'; big.textContent = '';
      const n = Number(document.querySelector('#player-count')?.value || 3);
      chosenKinds.slice(0, Math.max(2, Math.min(4, n))).forEach((k, i) => big.appendChild(portraitImg(k, i % 2 ? 'smug' : 'hungry', 92, 'setup-hero')));
    }
    if (!decorateSetup.busy) { decorateSetup.busy = true; try { buildPickers(); } finally { decorateSetup.busy = false; } }
  }
  function refreshHero() {
    const big = document.querySelector('.setup-art .big-dessert'); if (big) { delete big.dataset.portrait; } decorateSetup();
  }

  /* ---------- V4.3 選貓咪：每位玩家選一隻（不可重複），開局後前端把狀態中的 color/cat 換成所選 ---------- */
  const NAME_BY_KIND = { orange: '橘橘', tabby: '灰灰', calico: '花花', cream: '奶油' };   // 與 game.js 預設名相同
  const ALL_DEFAULT_NAMES = ['橘橘', '灰灰', '花花', '奶油', '奶奶'];
  let chosenKinds = ['orange', 'tabby', 'calico', 'cream'];
  let assignment = null;                         // 開局時鎖定：[kind of player 0, kind of player 1, ...]
  try { assignment = JSON.parse(sessionStorage.getItem('treatHeistKinds') || 'null'); } catch (_) { assignment = null; }
  function remapState(state) {
    if (!assignment || !state || !Array.isArray(state.players)) return state;
    state.players.forEach((p, i) => {
      const k = assignment[p.id ?? i]; if (!k) return;
      p.color = k; p.cat = KIND_LABEL[k];
    });
    if (state.current_player) { const k = assignment[state.current_player.id]; if (k) { state.current_player.color = k; state.current_player.cat = KIND_LABEL[k]; } }
    return state;
  }
  // 包住 fetch：/api/new-game 時鎖定所選貓咪；所有 /api/* 回傳的 state 都換成所選貓咪
  const realFetch = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    if (!/\/api\//.test(url)) return realFetch(input, init);
    if (/\/api\/new-game/.test(url)) {
      try {
        const body = JSON.parse((init && init.body) || '{}');
        const n = (body.names || []).length || Number(document.querySelector('#player-count')?.value || 3);
        assignment = chosenKinds.slice(0, n);
        sessionStorage.setItem('treatHeistKinds', JSON.stringify(assignment));
      } catch (_) {}
    }
    if (/\/api\/quit/.test(url)) { assignment = null; try { sessionStorage.removeItem('treatHeistKinds'); } catch (_) {} }
    const res = await realFetch(input, init);
    if (!assignment) return res;
    try {
      const data = await res.clone().json();
      if (data && data.state) remapState(data.state);
      return new Response(JSON.stringify(data), { status: res.status, statusText: res.statusText, headers: { 'Content-Type': 'application/json' } });
    } catch (_) { return res; }
  };
  function pickKind(slot, kind) {
    const prev = chosenKinds[slot];
    if (prev === kind) return;
    const other = chosenKinds.indexOf(kind);
    if (other >= 0) chosenKinds[other] = prev;                 // 被選走的貓咪互換給對方
    chosenKinds[slot] = kind;
    [slot, other].filter((i) => i >= 0).forEach((i) => {        // 名字若還是預設名，就跟著換
      const input = document.querySelector('#name-' + i);
      if (input && ALL_DEFAULT_NAMES.includes(input.value.trim())) input.value = NAME_BY_KIND[chosenKinds[i]];
    });
    decorateSetup(); refreshHero();
  }
  function buildPickers() {
    document.querySelectorAll('#name-fields .setup-player, .name-fields .setup-player').forEach((row, i) => {
      const kind = chosenKinds[i];
      KIND_ORDER.forEach((k) => row.classList.toggle(k, k === kind));
      const label = row.querySelector('.setup-label'); if (label && label.textContent !== KIND_LABEL[kind]) label.textContent = KIND_LABEL[kind];   // 只在不同時寫入，避免監看迴圈
      // game.js 產生的說明文字是「玩家 1・橘貓」：只替換「・」後的貓咪名稱
      row.querySelectorAll(':scope > span:not(.setup-cat-avatar):not(.setup-label)').forEach((cap) => {
        const m = cap.textContent.match(/^(.*・)(.*)$/); if (m && m[2] !== KIND_LABEL[kind]) cap.textContent = m[1] + KIND_LABEL[kind];
      });
      const input = row.querySelector('input'); if (input) input.setAttribute('aria-label', KIND_LABEL[kind] + '玩家名稱');
      let picker = row.querySelector('.cat-picker');
      if (!picker) {
        picker = document.createElement('div'); picker.className = 'cat-picker'; picker.setAttribute('role', 'radiogroup'); picker.setAttribute('aria-label', '選擇貓咪');
        KIND_ORDER.forEach((k) => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'cat-pick'; b.dataset.kind = k; b.title = KIND_LABEL[k];
          b.appendChild(portraitImg(k, 'hungry', 28));
          b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); pickKind(i, k); });
          picker.appendChild(b);
        });
        row.appendChild(picker);
      }
      picker.querySelectorAll('.cat-pick').forEach((b) => {
        const k = b.dataset.kind; const owner = chosenKinds.indexOf(k);
        b.classList.toggle('selected', k === kind);
        b.classList.toggle('taken', k !== kind && owner > -1 && owner < visibleRows());
        b.setAttribute('aria-pressed', String(k === kind));
      });
    });
  }
  function visibleRows() { return Number(document.querySelector('#player-count')?.value || 3); }

  /* ---------- V4.3 甜點圖示：emoji 換成與 3D 同款的圖 ---------- */
  const DESSERT_SELECTORS = '.dessert-slot, .plate-food, .tile-emoji, #modal-stamp, .tile-3d strong, .dessert-props span';
  function decorateDesserts(root = document) {
    const D = window.DessertArt; if (!D) return;
    root.querySelectorAll(DESSERT_SELECTORS).forEach((el) => {
      const name = D.fromText(el.textContent); if (!name) return;
      const size = el.id === 'modal-stamp' ? 64 : el.classList.contains('dessert-slot') ? 26 : 30;
      el.textContent = '';
      const img = document.createElement('img'); img.src = D.url(name, 128); img.alt = name; img.className = 'dessert-icon'; img.width = img.height = size;
      el.appendChild(img);
    });
  }
  let dessertQueued = false;
  new MutationObserver(() => { if (dessertQueued) return; dessertQueued = true; requestAnimationFrame(() => { dessertQueued = false; decorateDesserts(); }); })
    .observe(document.documentElement, { childList: true, subtree: true, characterData: true });

  /* ---------- 2：2～4 人選擇（若頁面沒有就補上） ---------- */
  function watchSetup() {
    // index.html 已有人數選單、名字欄由 game.js 動態產生：不動欄位，只在 game.js 重繪後換上頭像
    const fields = document.querySelector('#name-fields');
    if (fields && !fields.dataset.v41) {
      fields.dataset.v41 = '1';
      new MutationObserver(() => { decorateSetup(); }).observe(fields, { childList: true, subtree: true });
    }
    const select = document.querySelector('#player-count');
    if (select && !select.dataset.v41hero) { select.dataset.v41hero = '1'; select.addEventListener('change', () => setTimeout(refreshHero, 0)); }
  }
  /** 名字欄若沒被 game.js 產生（例如網站上的 game.js 是舊版），由這裡依人數產生 #name-0…#name-(n-1)。 */
  function renderNameFieldsIfMissing() {
    const fields = document.querySelector('#name-fields'); const select = document.querySelector('#player-count');
    if (!fields || !select) return;
    const n = Math.max(2, Math.min(4, Number(select.value) || 3));
    const inputs = fields.querySelectorAll('input');
    if (fields.dataset.v41owner !== '1' && inputs.length) return;          // game.js 有產生 → 不插手
    if (fields.dataset.v41owner === '1' && inputs.length === n) return;
    const old = [...inputs].map((i) => i.value);
    fields.dataset.v41owner = '1';
    fields.innerHTML = '';
    for (let i = 0; i < n; i++) {
      const k = chosenKinds[i];
      const row = document.createElement('label'); row.className = 'setup-player ' + k; row.htmlFor = 'name-' + i;
      row.innerHTML = `<span class="setup-cat-avatar"></span><span class="setup-label">${KIND_LABEL[k]}</span><input id="name-${i}" maxlength="10" autocomplete="off">`;
      row.querySelector('input').value = old[i] || NAME_BY_KIND[k] || DEFAULT_NAMES[i];
      fields.appendChild(row);
    }
    decorateSetup();
  }
  function ensurePlayerCount() {
    if (document.querySelector('#player-count')) {                           // 原生人數選單：優先交給 game.js
      watchSetup();
      setTimeout(renderNameFieldsIfMissing, 0);
      const select = document.querySelector('#player-count');
      if (!select.dataset.v41fields) { select.dataset.v41fields = '1'; select.addEventListener('change', () => setTimeout(renderNameFieldsIfMissing, 0)); }
      return;
    }
    let select = document.querySelector('#player-count');
    const firstInput = document.querySelector('#name-0');
    if (!firstInput) return;
    const fields = firstInput.closest('.name-fields') || firstInput.parentElement?.parentElement;
    if (!select && fields) {
      const wrap = document.createElement('label'); wrap.className = 'player-count-picker';
      wrap.innerHTML = '遊玩人數 <select id="player-count"><option value="2">2 人</option><option value="3" selected>3 人</option><option value="4">4 人</option></select>';
      fields.parentElement.insertBefore(wrap, fields); select = wrap.querySelector('select');
    }
    if (!select || !fields) return;
    // 補齊 name-0 … name-3 欄位
    for (let i = 0; i < 4; i++) {
      if (document.querySelector('#name-' + i)) continue;
      const row = document.createElement('label'); row.className = 'setup-player ' + KIND_ORDER[i];
      row.innerHTML = `<span class="setup-cat-avatar"></span>${KIND_LABEL[KIND_ORDER[i]]}<input id="name-${i}" maxlength="10">`;
      row.querySelector('input').value = DEFAULT_NAMES[i];
      fields.appendChild(row);
    }
    const sync = () => {
      const n = Number(select.value);
      for (let i = 0; i < 4; i++) {
        const input = document.querySelector('#name-' + i);
        const row = input && (input.closest('.setup-player') || input.closest('label') || input.parentElement);
        if (row) row.style.display = i < n ? '' : 'none';
      }
      refreshHero();
    };
    if (!select.dataset.v41) { select.dataset.v41 = '1'; select.addEventListener('change', sync); }
    sync();
  }

  /* ---------- 3：骰子與實際擲出點數一致 ---------- */
  const PIPS = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[25, 25], [50, 50], [75, 75]] };
  function diceHTML(n) {
    if (!PIPS[n]) return '<span>?</span>';
    return `<svg viewBox="0 0 100 100" width="40" height="40" aria-label="${n} 點">${PIPS[n].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="10" fill="#c97848"/>`).join('')}</svg>`;
  }
  function ensureDiceCaption() {
    let cap = document.querySelector('#dice-caption');
    const panel = document.querySelector('#dice-face')?.parentElement;
    if (!cap && panel) { cap = document.createElement('small'); cap.id = 'dice-caption'; cap.className = 'dice-caption'; panel.appendChild(cap); }
    return cap;
  }
  function showDice(n, who) {
    const face = document.querySelector('#dice-face'); if (!face) return;
    face.innerHTML = diceHTML(n); face.dataset.value = n || '';
    const cap = ensureDiceCaption();
    if (cap && who !== null) cap.textContent = who && n ? `${who} 擲出 ${n} 點` : '';
    if (cap && !n) cap.textContent = '';
  }
  async function spinDice(finalValue, who) {
    const face = document.querySelector('#dice-face'); if (!face) return;
    face.classList.remove('rolling'); void face.offsetWidth; face.classList.add('rolling');
    const seq = [1, 3, 2];   // 只會出現 1～3（六面各兩次）
    for (const n of seq) { showDice(n, ''); await wait(70); }
    showDice(finalValue, who);
    face.classList.remove('rolling');
  }

  /* ---------- 擲骰流程（取代 game.js 的 roll） ---------- */
  async function rollV41() {
    if (busy || !gameState || gameState.phase !== 'ready' || gameState.game_over) return;
    if (S()?.camera?.isMoving?.()) return;
    const before = gameState;
    const playerIndex = before.current_index;
    const roller = before.players[playerIndex];
    const oldPos = roller.pos;
    const oldScores = before.players.map((p) => Number(p.score));
    setBusy(true);
    try {
      const data = await api('/api/roll');
      gameState = data.state;
      const steps = Number(gameState.last_roll);
      const moved = gameState.players[playerIndex];
      const landed = gameState.board[moved.pos];
      await Promise.all([
        spinDice(steps, roller.name),
        S()?.playMove(playerIndex, oldPos, moved.pos, steps, gameState),
      ]);
      if (S() && landed?.type === 'box') await S().playBoxSearch(playerIndex, gameState);
      if (landed?.type === 'alarm') {
        // 已無躲藏卡、被直接扣分的貓也先記下來，等全部問完才一起演
        const auto = gameState.players
          .map((p, i) => ({ playerIndex: i, lost: Math.max(0, Math.round((oldScores[i] - Number(p.score)) * 100) / 100), pos: p.pos }))
          .filter((x) => x.pos >= 1 && x.pos <= 8 && x.lost > 0);
        alarmBatch = { hides: [], penalties: auto };
        // 沒分數可扣、但人在 1～8 格又沒躲藏卡的貓，也要被追打（扣 0 分）
        gameState.players.forEach((p, i) => {
          const asked = (gameState.pending_alarm || []).some((x) => x.player_id === i);
          if (p.pos >= 1 && p.pos <= 8 && !asked && Number(p.hide_cards) <= 0 && !alarmBatch.penalties.some((x) => x.playerIndex === i)) alarmBatch.penalties.push({ playerIndex: i, lost: 0 });
        });
        if (S()?.playAlarmSiren) await S().playAlarmSiren(gameState);   // 旋轉警示燈 + 驚訝表情，然後才詢問
        if (!(gameState.pending_alarm || []).length) await flushAlarm();
      }
      if (gameState.game_over && S()?.playFinish) await S().playFinish();
      render();
    } catch (e) { setBusy(false); showToast(e.message); }
  }

  /* ---------- 7：先問完所有人，再統一演出 ---------- */
  async function flushAlarm() {
    const batch = alarmBatch; alarmBatch = null;
    if (!batch) return;
    const s3 = S();
    if (s3?.playAlarmResolution) { await s3.playAlarmResolution(batch, gameState); return; }
    // 舊版場景（CSS 3D 備援）沒有統一演出：依序播放
    if (s3?.playAlarmIntro) await s3.playAlarmIntro();
    for (const i of batch.hides) if (s3?.playHide) await s3.playHide(i);
    if (s3?.playPenaltyBatch && batch.penalties.length) await s3.playPenaltyBatch(batch.penalties, gameState);
  }
  async function submitAlarmV41(useHide) {
    const pending = gameState?.pending_alarm?.[0];
    if (!pending) return;
    const playerIndex = pending.player_id;
    const oldScore = Number(gameState.players[playerIndex]?.score ?? 0);
    hideModal(); setBusy(true);
    try {
      const data = await api('/api/alarm/decision', { use_hide: useHide });
      gameState = data.state;
      alarmBatch = alarmBatch || { hides: [], penalties: [] };
      if (useHide) alarmBatch.hides.push(playerIndex);
      else alarmBatch.penalties.push({ playerIndex, lost: Math.max(0, Math.round((oldScore - Number(gameState.players[playerIndex].score)) * 100) / 100) });
      if (S()?.setMood) S().setMood(playerIndex, useHide ? 'scared' : 'sad');
      if (!(gameState.pending_alarm || []).length) await flushAlarm();   // 最後一位回答完才演
      render();                                                           // 還有人沒回答 → render 會跳出下一位的詢問
    } catch (e) { setBusy(false); showToast(e.message); }
  }
  function promptAlarmV41() {
    const pending = gameState.pending_alarm; if (!pending || !pending.length) return;
    const target = pending[0]; const p = gameState.players[target.player_id];
    showModal({
      stamp: '🚨', eyebrow: pending.length > 1 ? `MANAGER ALERT · 還有 ${pending.length} 位要回答` : 'MANAGER ALERT · 最後一位',
      title: `${p.name}，店長要來巡查了！`,
      text: `你在第 ${p.pos} 格（警戒區 1～8 格）。\n目前分數：${fmt(p.score)} 分　·　躲藏卡：${p.hide_cards} 張\n不躲的話會被店長用擀麵杖打屁股，分數減半變成 ${fmt(Number(p.score) / 2)} 分。\n全體分數：${gameState.players.map((q) => `${q.name} ${fmt(q.score)}`).join('、')}\n所有貓咪回答完後，店長才會衝進來。`,
      actions: [
        { label: '🛡️ 使用躲藏卡', primary: true, onClick: () => submitAlarm(true) },
        { label: '😿 不使用，接受風險', onClick: () => submitAlarm(false) },
      ],
    });
  }

  function fmt(n) { return String(Math.round(Number(n) * 100) / 100); }

  /* ---------- 甜點：沒有拿取卡時顯示對應訊息 ---------- */
  const originalPromptDessert = window.promptDessert;
  function promptDessertV41() {
    const d = gameState.pending_dessert; const p = gameState.current_player; if (!d || !p) return;
    if (Number(p.take_cards) > 0) return originalPromptDessert();
    showModal({
      stamp: ({ '小魚乾': '🐟', '鯛魚燒': '🥮', '巧克力': '🍫' })[d.name] || '🙀', eyebrow: 'NO TAKE CARD', title: `發現${d.name}！`,
      text: `${p.name}，你已沒有拿取卡，不能拿取甜點。`,
      actions: [{ label: '好吧…', primary: true, onClick: () => submitDessert(false) }],
    });
  }

  /* ---------- V4.3 結算：同分同名次、同獎牌（1、1、3 排名法） ---------- */
  const MEDALS = ['🥇', '🥈', '🥉', '4️⃣'];
  function rankOf(p, players) { return 1 + players.filter((q) => Number(q.score) > Number(p.score)).length; }
  const originalShowFinish = window.showFinish;
  function showFinishV41() {
    if (typeof originalShowFinish === 'function') originalShowFinish();
    const ranking = document.querySelector('#final-ranking'); if (!ranking || !gameState) return;
    const players = [...gameState.players].sort((a, b) => Number(b.score) - Number(a.score));
    const winners = gameState.winners || [];
    ranking.innerHTML = '';
    players.forEach((p) => {
      const rank = rankOf(p, players);
      const tied = players.filter((q) => Number(q.score) === Number(p.score)).length > 1;
      const row = document.createElement('div');
      row.className = 'rank-row' + (winners.includes(p.name) ? ' winner' : '');
      const left = document.createElement('span');
      left.textContent = `${MEDALS[rank - 1] || rank + '.'} ${p.name}${tied ? '（並列第 ' + rank + ' 名）' : ''}`;
      const right = document.createElement('strong'); right.textContent = `${Number(p.score).toFixed(1)} 分`;
      row.append(left, right); ranking.appendChild(row);
    });
    decorateGame();
  }

  /* ---------- 掛上：取代全域函式（render 以名稱呼叫，所以會用到新版） ---------- */
  window.showFinish = showFinishV41;
  const originalRender = window.render;
  window.render = async function renderV41() {
    const pending = originalRender();                     // game.js 的 render 可能是 async
    if (gameState) showDice(gameState.last_roll, null);   // 保留「誰擲出幾點」字樣
    decorateGame();
    try { await pending; } finally { if (gameState) showDice(gameState.last_roll, null); decorateGame(); }
  };
  window.roll = rollV41;
  window.submitAlarm = submitAlarmV41;
  window.promptAlarm = promptAlarmV41;
  window.promptDessert = promptDessertV41;
  // game.js 的擲骰按鈕在載入時已綁定舊的 roll；用 capture 攔下並改呼叫新版
  window.addEventListener('click', (event) => {
    const btn = event.target.closest && event.target.closest('#roll-btn');
    if (!btn) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (!btn.disabled) rollV41();
  }, true);

  const style = document.createElement('style');
  style.textContent = `
    .cat-portrait{display:block;width:100%;height:100%;object-fit:contain;image-rendering:auto}
    .cat-avatar,.turn-cat,.setup-cat-avatar{overflow:hidden;padding:2px}
    .pawn .cat-portrait,.pawn-3d .cat-portrait{width:22px;height:22px;display:inline-block}
    .setup-art .big-dessert{display:flex;gap:6px;align-items:flex-end;justify-content:center;font-size:0}
    .setup-art .big-dessert .cat-portrait{width:92px;height:92px;filter:drop-shadow(0 12px 8px #9a563b33)}
    .finish-cat{display:flex;gap:8px;justify-content:center;font-size:0}.finish-cat .cat-portrait{width:96px;height:96px}
    .player-count-picker{display:flex;align-items:center;gap:12px;margin:24px 0 12px;color:#947660;font-size:12px;font-weight:900}
    .player-count-picker label{font-size:12px}
    .player-count-picker select{border:1px solid #ecd9c8;background:#fff;border-radius:11px;padding:9px 14px;color:#684d3b;font:inherit;font-size:13px}
    #name-fields.name-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:12px 0 20px}
    #name-fields .setup-player{display:grid;grid-template-columns:38px 1fr;align-items:center;column-gap:9px;padding:10px;background:#fff9f1;border:1px solid #f0dfce;border-radius:14px;font-size:10px;color:#947660;font-weight:700}
    #name-fields .setup-cat-avatar{grid-row:span 2;width:36px;height:36px;border-radius:12px;display:grid;place-items:center;background:#fff0df}
    #name-fields .setup-player input{grid-column:2;margin-top:4px;padding:9px 10px;font:inherit;font-size:12px;border:1px solid #ecd9c8;border-radius:10px;background:#fff;color:#49372e;width:100%;box-sizing:border-box}
    #modal-text{white-space:pre-line}
    .cat-picker{grid-column:1/-1;display:flex;gap:6px;margin-top:8px}
    .cat-pick{width:38px;height:38px;padding:3px;border-radius:12px;border:2px solid #f0dfce;background:#fff;cursor:pointer;transition:.15s}
    .cat-pick:hover{transform:translateY(-2px);border-color:#e9b48c}
    .cat-pick.selected{border-color:#e98b52;background:#fff1e3;box-shadow:0 3px 8px #e98b5233}
    .cat-pick.taken{opacity:.45}
    .cat-pick .cat-portrait{width:28px;height:28px}
    .dessert-icon{display:block;object-fit:contain;filter:drop-shadow(0 2px 2px #76533b33)}
    .dessert-slot .dessert-icon{width:26px;height:26px}.plate-food .dessert-icon{width:30px;height:30px}
    #modal-stamp .dessert-icon{width:64px;height:64px;margin:0 auto}
    .dice svg{display:block}.dice-caption{display:block;font-size:10px;color:#a0775b;min-width:72px;text-align:center}
  `;
  document.head.appendChild(style);

  // 出錯時在畫面上提示（方便截圖回報），不再「按了沒反應」
  window.addEventListener('error', (e) => { try { showToast('程式錯誤：' + (e.message || e.error)); } catch (_) {} });
  window.addEventListener('unhandledrejection', (e) => { try { showToast('程式錯誤：' + (e.reason?.message || e.reason)); } catch (_) {} });
  const init = () => { ensurePlayerCount(); decorateSetup(); decorateDesserts(); if (gameState) { remapState(gameState); decorateGame(); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.TreatHeistV41 = { get chosenKinds() { return chosenKinds.slice(); }, pickKind, get assignment() { return assignment; },
    flushAlarm, get alarmBatch() { return alarmBatch; }, showDice, decorateGame, decorateSetup, version: '4.1' };
})();
