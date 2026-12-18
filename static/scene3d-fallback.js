/* Self-contained CSS-3D scene. It works even when the external Three.js CDN is blocked. */
(() => {
  const host = document.getElementById('three-scene');
  if (!host) return;
  const fallback = document.createElement('div');
  fallback.id = 'three-fallback';
  fallback.className = 'css3d-world';
  fallback.innerHTML = `
    <div class="css3d-room">
      <div class="room-wall back-wall"><div class="wall-shelf"><b>☕</b><b>🫖</b><b>🥛</b><b>🍯</b></div><div class="room-sign">CAT CAFÉ · BACK KITCHEN</div></div>
      <div class="room-floor"></div>
      <div class="kitchen-unit fridge-3d"><div class="unit-top">FRESH</div><div class="unit-door"><span>今日甜點<br>請勿偷吃！</span></div></div>
      <div class="kitchen-unit oven-3d"><div class="unit-top">BAKERY</div><div class="oven-glass">♨</div><div class="oven-controls">●　●　●</div></div>
      <div class="kitchen-door-3d"><span>店長專用</span><i></i></div>
      <div class="worktable-3d"><div class="table-top-3d"><span>偷點心作戰桌</span></div><div class="table-leg leg-a"></div><div class="table-leg leg-b"></div><div class="table-leg leg-c"></div><div class="table-leg leg-d"></div></div>
      <div class="board-3d-wrap"><div class="board-3d" id="board-3d"></div></div>
      <div class="cat-figurines" id="cat-figurines"></div>
      <div class="manager-figurine" id="manager-figurine"><div class="manager-head"><i class="ear left"></i><i class="ear right"></i><b>🐱</b><span class="patch"></span></div><div class="manager-body">店長</div></div>
      <div class="dessert-props"><span>🍩</span><span>🍫</span><span>🐟</span></div>
    </div>
    <div class="fallback-status">3D 廚房場景 · 離線相容模式</div>`;
  host.appendChild(fallback);
  host.classList.add('css3d-active');
  const loading = document.getElementById('three-loading'); if (loading) loading.remove();

  const tileInfo = [
    ['起點','🏁','start'],['小魚乾','🐟','dessert'],['小魚乾','🐟','dessert'],['巧克力','🍫','dessert'],['破紙箱','📦','box'],
    ['店長警報','🚨','alarm'],['鯛魚燒','🐟','dessert'],['小魚乾','🐟','dessert'],['鯛魚燒','🐟','dessert'],['店長警報','🚨','alarm'],
    ['鯛魚燒','🐟','dessert'],['小魚乾','🐟','dessert'],['巧克力','🍫','dessert'],['破紙箱','📦','box'],['終點','🏆','finish']
  ];
  const board = fallback.querySelector('#board-3d');
  const cats = fallback.querySelector('#cat-figurines');
  const tileEls = [];
  tileInfo.forEach((t, i) => {
    const tile = document.createElement('div'); tile.className = `tile-3d ${t[2]}`; tile.dataset.pos = String(i+1);
    const row = Math.floor(i/5), col = row%2===0 ? i%5 : 4-(i%5);
    tile.style.setProperty('--x', col); tile.style.setProperty('--z', row);
    tile.innerHTML = `<small>${String(i+1).padStart(2,'0')}</small><strong>${t[1]}</strong><span>${t[0]}</span><div class="tile-pawns"></div>`;
    board.appendChild(tile); tileEls.push(tile);
  });
  const catTypes = [ ['橘橘','orange','🐈'], ['灰灰','tabby','🐈‍⬛'], ['花花','calico','🐈'], ['奶油','cream','😺'] ];
  const catEls = catTypes.map((c,i) => {
    const el = document.createElement('div'); el.className = `cat-3d ${c[1]}`; el.dataset.player = i;
    el.innerHTML = `<div class="cat-shadow"></div><div class="cat-stand"></div><div class="cat-body"></div><div class="cat-head"><i class="cat-ear ear-l"></i><i class="cat-ear ear-r"></i><b></b><span class="cat-eyes">●　●</span><span class="cat-nose">◆</span><span class="cat-whiskers">⌁　⌁</span></div><label>${c[0]}</label>`;
    cats.appendChild(el); return el;
  });
  const tilePosition = (pos, playerIndex=0) => {
    const idx = Math.max(1,Math.min(15,Number(pos)||1))-1;
    const row = Math.floor(idx/5), col = row%2===0 ? idx%5 : 4-(idx%5);
    return {x: col*10-20 + (playerIndex-1.5)*2.4, z: 8+row*12};
  };
  let latestState = null;
  function updateState(state) {
    if (!state?.players) return; latestState = state;
    tileEls.forEach(el => el.querySelector('.tile-pawns').innerHTML='');
    catEls.forEach((el,i) => el.classList.toggle('cat-unused', i >= state.players.length));
    state.players.slice(0, catEls.length).forEach((p,i) => {
      const pos = Math.max(1,Math.min(15,p.pos||1));
      const pawn = document.createElement('i'); pawn.className = `pawn-3d ${catTypes[i][1]}`; pawn.textContent = catTypes[i][2];
      tileEls[pos-1].querySelector('.tile-pawns').appendChild(pawn);
      const point = tilePosition(pos,i); catEls[i].style.setProperty('--cat-x',`${point.x}%`); catEls[i].style.setProperty('--cat-z',`${point.z}%`);
      catEls[i].querySelector('label').textContent = p.name || catTypes[i][0];
      catEls[i].classList.toggle('is-active',i===(state.current_index||0)&&!state.game_over);
      catEls[i].classList.toggle('is-sad',Number(p.score)<0);
    });
    fallback.classList.add('scene-live');
  }
  const delay = ms => new Promise(r=>setTimeout(r,ms));
  async function bounce(i, cls='jumping', ms=600) { const el=catEls[i]; if(!el)return; el.classList.add(cls); await delay(ms); el.classList.remove(cls); }
  window.TreatHeist3D = {
    updateState,
    getTileSlotPosition: tilePosition,
    async playStart(state, signal) {
      updateState(state);
      if (signal?.aborted) return;
      const door = fallback.querySelector('.kitchen-door-3d');
      const closed = 'translateZ(20px) rotateY(4deg)';
      const open = 'translateZ(20px) rotateY(-70deg)';
      const animations = [door.animate([
        { transform: closed },
        { transform: open, offset: .22 },
        { transform: open, offset: .82 },
        { transform: closed },
      ], { duration: 1600 })];
      catEls.slice(0, state.players.length).forEach((cat, i) => {
        const x = door.offsetLeft + door.offsetWidth / 2 - cat.offsetLeft + (i - 1.5) * 10;
        const y = door.offsetTop + door.offsetHeight - cat.offsetTop;
        animations.push(cat.animate([
          { translate: `${x}px ${y}px`, opacity: 0 },
          { translate: `${x}px ${y}px`, opacity: 0, offset: .22 },
          { opacity: 1, offset: .42 },
          { translate: '0 0', opacity: 1 },
        ], { duration: 1350, easing: 'ease-in-out' }));
      });
      const cancel = () => animations.forEach(animation => animation.cancel());
      signal?.addEventListener('abort', cancel, { once: true });
      try {
        await Promise.allSettled(animations.map(animation => animation.finished));
      } finally {
        signal?.removeEventListener('abort', cancel);
      }
    },
    async playMove(i,from,to,steps,state){ const el=catEls[i]; if(!el)return; el.classList.add(steps>=3?'pouncing':'walking'); await delay(steps>=3?400:steps===2?320:240); el.classList.remove('pouncing','walking'); updateState(state); },
    async playTake(i){await bounce(i,'celebrating',340);},
    async playHide(i){catEls[i]?.classList.add('hiding');await delay(800);catEls[i]?.classList.remove('hiding');},
    async playManagerAttack(i){fallback.classList.add('alarm-flash');catEls[i]?.classList.add('caught');await delay(950);catEls[i]?.classList.remove('caught');fallback.classList.remove('alarm-flash');},
    async playPenaltyBatch(items,state){for(const item of items){await this.playManagerAttack(item.playerIndex,item.lost,state);await delay(250);}},
    async playAlarmIntro(){fallback.classList.add('alarm-flash');await delay(1100);fallback.classList.remove('alarm-flash');},
    async playAlarmResolution(batch, state){
      if(Array.isArray(batch)) batch={hides:batch,penalties:Array.isArray(state)?state:[]};
      const manager=fallback.querySelector('.manager-figurine');
      const door=fallback.querySelector('.kitchen-door-3d');
      const hiders=(batch.hides||[]).map(i=>catEls[i]).filter(Boolean);
      const exposed=(batch.penalties||[]).map(item=>catEls[item.playerIndex]).filter(Boolean);
      const atDoor={x:door.offsetLeft+door.offsetWidth/2-manager.offsetLeft,y:door.offsetTop+door.offsetHeight-manager.offsetTop};
      const point=cat=>({x:cat.offsetLeft-manager.offsetLeft,y:cat.offsetTop-manager.offsetTop});
      const translate=p=>`${p.x}px ${p.y}px`;
      let at=atDoor;
      async function rushTo(dest,ms){
        await manager.animate([{translate:translate(at)},{translate:translate(dest)}],{duration:ms}).finished;
        manager.style.translate=translate(dest);
        at=dest;
      }
      const closed='translateZ(20px) rotateY(4deg)';
      const open='translateZ(20px) rotateY(-70deg)';
      fallback.classList.add('alarm-flash');
      manager.style.translate=translate(atDoor);
      hiders.forEach(cat=>cat.classList.add('hiding'));
      const opening=door.animate([{transform:closed},{transform:open}],{duration:180,fill:'forwards'});
      try {
        await rushTo({x:atDoor.x-28,y:atDoor.y+28},350);
        while(exposed.length){
          const distance=cat=>Math.hypot(point(cat).x-at.x,point(cat).y-at.y);
          const closest=exposed.reduce((nearest,cat)=>distance(cat)<distance(nearest)?cat:nearest);
          exposed.splice(exposed.indexOf(closest),1);
          await rushTo(point(closest),240);
          await bounce(catEls.indexOf(closest),'caught',250);
        }
        await rushTo(atDoor,280);
        await door.animate([{transform:open},{transform:closed}],{duration:180}).finished;
      } finally {
        opening.cancel();
        manager.style.removeProperty('translate');
        hiders.forEach(cat=>cat.classList.remove('hiding'));
        fallback.classList.remove('alarm-flash');
      }
    },
    async playBoxSearch(i){await bounce(i,'disappointed',440);},
    async playFinish(){catEls.forEach(el=>el.classList.add('celebrating'));await delay(1000);catEls.forEach(el=>el.classList.remove('celebrating'));}
  };
  if (window.treatHeistState) updateState(window.treatHeistState);
  window.addEventListener('error', e => { if(String(e.message||'').includes('WebGL')) fallback.classList.add('webgl-warning'); });
})();
