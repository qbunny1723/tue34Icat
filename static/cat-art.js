/* V4.1 共用貓咪繪圖：3D 臉部貼圖與網頁頭像都用同一套畫法，確保外觀一致。
 * 一般 <script> 載入（不依賴 Three.js），提供 window.CatArt。
 */
(function () {
  'use strict';
  const FUR = {            // 與 scene3d.js createCat() 的 3D 毛色一致
    orange: { body: '#e99a60', face: '#efb27a', light: '#f6c99e' },
    tabby:  { body: '#858c95', face: '#858b91', light: '#aeb3b8' },
    calico: { body: '#f2e8dc', face: '#f5eee4', light: '#fff9ef' },
    cream:  { body: '#f1d7a6', face: '#f6dcae', light: '#fff4dc' },
    manager:{ body: '#858b91', face: '#7f858b', light: '#aeb3b8' },
  };
  const INK = '#49352d', TEAR = '#78c9ec', BLUSH = 'rgba(236,128,128,.45)';
  const MOODS = ['hungry', 'smug', 'happy', 'excited', 'surprised', 'scared', 'sad', 'crying', 'disappointed', 'angry', 'idle', 'blink'];
  const KIND_BY_EMOJI = [['🐈‍⬛', 'tabby'], ['🐈', 'orange'], ['🐱', 'calico'], ['😺', 'cream']];

  function ell(c, x, y, rx, ry, rot = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); c.fill(); }
  function stroke(c, w, fn) { c.save(); c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); fn(); c.stroke(); c.restore(); }
  function blush(c, alpha = 1) { c.save(); c.globalAlpha = alpha; c.fillStyle = BLUSH; ell(c, 150, 312, 34, 20); ell(c, 362, 312, 34, 20); c.restore(); }
  function shinyEye(c, x, y, rx, ry) {
    c.fillStyle = INK; ell(c, x, y, rx, ry);
    c.fillStyle = '#fff'; ell(c, x - rx * .32, y - ry * .38, rx * .36, rx * .36); ell(c, x + rx * .3, y + ry * .3, rx * .16, rx * .16);
  }
  function closedArc(c, x, y, up = true, w = 26) {   // ^ ^ 或 ︶︶
    stroke(c, 10, () => { c.moveTo(x - w, y + (up ? 10 : -6)); c.quadraticCurveTo(x, y + (up ? -18 : 18), x + w, y + (up ? 10 : -6)); });
  }
  function star(c, x, y, r) {
    c.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    c.closePath(); c.fill();
  }
  function tear(c, x, y, len) {
    c.fillStyle = TEAR; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - 14, y + len * .7, x, y + len); c.quadraticCurveTo(x + 14, y + len * .7, x, y); c.fill();
  }
  function sweat(c, x, y, s = 1) {
    c.fillStyle = '#9fd8f0'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - 13 * s, y + 24 * s, x, y + 30 * s); c.quadraticCurveTo(x + 13 * s, y + 24 * s, x, y); c.fill();
  }
  function nose(c) { c.fillStyle = '#d98d8a'; c.beginPath(); c.moveTo(240, 286); c.quadraticCurveTo(256, 276, 272, 286); c.quadraticCurveTo(256, 304, 240, 286); c.fill(); }
  function catMouth(c) { stroke(c, 7, () => { c.moveTo(256, 300); c.quadraticCurveTo(232, 330, 212, 312); c.moveTo(256, 300); c.quadraticCurveTo(280, 330, 300, 312); }); }

  function drawExpression(c, mood, manager) {
    c.strokeStyle = INK; c.fillStyle = INK;
    switch (mood) {
      case 'hungry':   // 渴望：閃亮大眼、口水、舌頭
        shinyEye(c, 184, 248, 24, 30); shinyEye(c, 328, 248, 24, 30);
        blush(c, .8); nose(c);
        c.fillStyle = INK; ell(c, 256, 330, 22, 20);
        c.fillStyle = '#e98f95'; ell(c, 256, 340, 13, 10);
        sweat(c, 284, 336, .75); c.fillStyle = TEAR; ell(c, 288, 368, 6, 8);
        break;
      case 'smug':     // 得意：半瞇眼、挑眉、歪嘴笑
        c.fillStyle = INK; ell(c, 184, 252, 22, 14); ell(c, 328, 252, 22, 14);
        c.fillStyle = FUR_FACE_CACHE.current; c.fillRect(150, 228, 70, 22); c.fillRect(294, 228, 70, 22);
        stroke(c, 10, () => { c.moveTo(150, 236); c.lineTo(218, 238); c.moveTo(294, 238); c.lineTo(362, 236); });
        stroke(c, 8, () => { c.moveTo(150, 200); c.lineTo(210, 206); c.moveTo(300, 196); c.lineTo(360, 186); });
        nose(c); blush(c, .9);
        stroke(c, 9, () => { c.moveTo(222, 318); c.quadraticCurveTo(270, 352, 318, 304); });
        break;
      case 'happy':    // 滿足：^^ 眼、大笑、閃光
        closedArc(c, 184, 250, true); closedArc(c, 328, 250, true);
        blush(c, 1); nose(c);
        c.fillStyle = INK; c.beginPath(); c.moveTo(214, 312); c.quadraticCurveTo(256, 380, 298, 312); c.closePath(); c.fill();
        c.fillStyle = '#e98f95'; ell(c, 256, 340, 20, 11);
        c.fillStyle = '#ffd86b'; star(c, 110, 190, 20); star(c, 410, 200, 16);
        break;
      case 'excited':  // 興奮：星星眼
        c.fillStyle = '#ffcf4a'; star(c, 184, 248, 34); star(c, 328, 248, 34);
        c.strokeStyle = INK; c.lineWidth = 4; [184, 328].forEach((x) => { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 15.3 : 34; c.lineTo(x + Math.cos(a) * rr, 248 + Math.sin(a) * rr); } c.closePath(); c.stroke(); });
        blush(c, .9); nose(c);
        c.fillStyle = INK; ell(c, 256, 330, 28, 24); c.fillStyle = '#e98f95'; ell(c, 256, 342, 16, 9);
        break;
      case 'surprised': // 驚訝：圓眼、O 嘴、驚嘆
        c.fillStyle = '#fff'; ell(c, 184, 246, 32, 34); ell(c, 328, 246, 32, 34);
        c.fillStyle = INK; ell(c, 184, 248, 13, 15); ell(c, 328, 248, 13, 15);
        stroke(c, 7, () => { c.arc(184, 246, 32, 0, Math.PI * 2); }); stroke(c, 7, () => { c.arc(328, 246, 32, 0, Math.PI * 2); });
        nose(c); c.fillStyle = INK; ell(c, 256, 334, 18, 24);
        c.font = 'bold 72px sans-serif'; c.fillText('!', 410, 170);
        break;
      case 'scared':   // 害怕：小瞳孔、八字眉、波浪嘴、冷汗、額頭藍線
        c.fillStyle = '#fff'; ell(c, 184, 248, 30, 32); ell(c, 328, 248, 30, 32);
        c.fillStyle = INK; ell(c, 186, 252, 8, 9); ell(c, 326, 252, 8, 9);
        stroke(c, 6, () => { c.arc(184, 248, 30, 0, Math.PI * 2); }); stroke(c, 6, () => { c.arc(328, 248, 30, 0, Math.PI * 2); });
        stroke(c, 8, () => { c.moveTo(150, 196); c.lineTo(212, 178); c.moveTo(300, 178); c.lineTo(362, 196); });
        c.strokeStyle = 'rgba(96,140,210,.55)'; for (let i = 0; i < 4; i++) stroke(c, 6, () => { c.moveTo(196 + i * 40, 120); c.lineTo(196 + i * 40, 160); });
        c.strokeStyle = INK; stroke(c, 8, () => { c.moveTo(214, 332); for (let i = 1; i <= 6; i++) c.lineTo(214 + i * 14, 332 + (i % 2 ? -12 : 0)); });
        sweat(c, 118, 210, 1.2); sweat(c, 396, 224, .9);
        break;
      case 'sad':      // 難過：下垂眼、淚滴、顫抖嘴
        stroke(c, 8, () => { c.moveTo(150, 206); c.lineTo(212, 222); c.moveTo(300, 222); c.lineTo(362, 206); });
        c.fillStyle = INK; ell(c, 184, 254, 20, 22); ell(c, 328, 254, 20, 22);
        c.fillStyle = '#fff'; ell(c, 178, 246, 7, 7); ell(c, 322, 246, 7, 7);
        c.fillStyle = 'rgba(120,201,236,.55)'; ell(c, 184, 270, 22, 10); ell(c, 328, 270, 22, 10);
        tear(c, 168, 272, 58); tear(c, 344, 272, 48);
        nose(c);
        stroke(c, 8, () => { c.moveTo(220, 340); c.quadraticCurveTo(238, 322, 256, 334); c.quadraticCurveTo(274, 322, 292, 340); });
        break;
      case 'crying':   // 大哭：>< 眼、淚流成河、張嘴哭
        stroke(c, 11, () => { c.moveTo(156, 230); c.lineTo(206, 250); c.lineTo(156, 268); c.moveTo(356, 230); c.lineTo(306, 250); c.lineTo(356, 268); });
        c.fillStyle = 'rgba(120,201,236,.85)';
        [[176, 262], [336, 262]].forEach(([x, y]) => { c.beginPath(); c.moveTo(x - 10, y); c.quadraticCurveTo(x - 28, y + 90, x - 6, y + 150); c.lineTo(x + 18, y + 150); c.quadraticCurveTo(x + 8, y + 90, x + 14, y); c.fill(); });
        blush(c, .7); nose(c);
        c.fillStyle = INK; c.beginPath(); c.moveTo(220, 350); c.quadraticCurveTo(256, 300, 292, 350); c.quadraticCurveTo(256, 362, 220, 350); c.fill();
        break;
      case 'disappointed': // 失望：一字眼、嘟嘴、汗
        stroke(c, 10, () => { c.moveTo(158, 252); c.lineTo(210, 252); c.moveTo(302, 252); c.lineTo(354, 252); });
        stroke(c, 6, () => { c.moveTo(156, 228); c.lineTo(210, 236); c.moveTo(302, 236); c.lineTo(356, 228); });
        nose(c); stroke(c, 7, () => { c.moveTo(232, 336); c.quadraticCurveTo(256, 322, 280, 336); });
        sweat(c, 380, 196, 1.1);
        break;
      case 'angry':    // 店長生氣：倒豎眉、咬牙、青筋、紅臉
        c.fillStyle = 'rgba(214,70,60,.3)'; ell(c, 256, 300, 170, 120);
        stroke(c, 14, () => { c.moveTo(138, 200); c.lineTo(220, 236); c.moveTo(292, 236); c.lineTo(374, 200); });
        c.fillStyle = '#fff'; ell(c, 184, 256, 26, 20); c.fillStyle = '#c83c32'; ell(c, 188, 258, 10, 10);
        c.fillStyle = '#fff'; c.fillRect(204, 314, 104, 38); stroke(c, 7, () => { c.rect(204, 314, 104, 38); });
        for (let x = 224; x < 304; x += 20) stroke(c, 4, () => { c.moveTo(x, 314); c.lineTo(x, 352); });
        c.strokeStyle = '#d23a32'; stroke(c, 9, () => { c.moveTo(380, 120); c.lineTo(400, 142); c.moveTo(420, 120); c.lineTo(400, 142); c.moveTo(380, 166); c.lineTo(400, 146); c.moveTo(420, 166); c.lineTo(400, 146); });
        break;
      case 'blink':
        closedArc(c, 184, 254, false, 24); closedArc(c, 328, 254, false, 24); nose(c); catMouth(c);
        break;
      case 'idle':
      default:
        if (manager) {   // 店長平常面無表情
          c.fillStyle = INK; ell(c, 184, 250, 16, 14);
          stroke(c, 10, () => { c.moveTo(150, 226); c.lineTo(214, 230); });
          nose(c); stroke(c, 8, () => { c.moveTo(222, 330); c.lineTo(290, 330); });
        } else {
          shinyEye(c, 184, 246, 20, 28); shinyEye(c, 328, 246, 20, 28); nose(c); catMouth(c); blush(c, .5);
        }
    }
  }
  const FUR_FACE_CACHE = { current: '#efb27a' };

  /** 在 512×512 座標系畫臉（透明背景），與 3D 臉部貼圖相同。 */
  /** decal=true：只畫花紋與五官（透明底），給 3D 頭部球面貼花用，顏色由 3D 毛色提供。 */
  function drawFace(c, kind, manager = false, mood = 'hungry', opts = {}) {
    const fur = manager ? FUR.manager : (FUR[kind] || FUR.orange);
    FUR_FACE_CACHE.current = opts.decal ? fur.body : fur.face;
    c.clearRect(0, 0, 512, 512);
    if (!opts.decal) { c.fillStyle = fur.face; ell(c, 256, 260, 208, 202); }
    if (kind === 'tabby' && !manager) { c.strokeStyle = '#343b43'; c.lineWidth = 22; for (const x of [150, 205, 307, 362]) { c.beginPath(); c.moveTo(x, 92); c.quadraticCurveTo(x - 35, 175, x, 215); c.stroke(); } }
    if (kind === 'calico' && !manager) { c.fillStyle = '#d9824e'; ell(c, 160, 120, 72, 48, -.4); c.fillStyle = '#34343a'; ell(c, 345, 115, 68, 50, .4); }
    if (kind === 'cream' && !manager) { c.fillStyle = 'rgba(224,180,120,.45)'; ell(c, 256, 110, 90, 40); }
    if (opts.decal) {   // 柔邊嘴部白毛，讓臉與頭部毛色自然融合
      const g = c.createRadialGradient(256, 330, 10, 256, 330, 120);
      g.addColorStop(0, 'rgba(255,250,240,.75)'); g.addColorStop(1, 'rgba(255,250,240,0)');
      c.fillStyle = g; ell(c, 256, 330, 130, 90);
    } else { c.fillStyle = 'rgba(255,255,255,.35)'; ell(c, 256, 330, 110, 70); }   // 嘴邊白毛
    drawExpression(c, mood, manager);
    c.strokeStyle = '#6c5142'; c.lineWidth = 4;
    for (const side of [-1, 1]) for (let k = 0; k < 2; k++) { c.beginPath(); c.moveTo(256 + side * 70, 300 + k * 22); c.lineTo(256 + side * 175, 285 + k * 35); c.stroke(); }
    if (manager) {
      c.fillStyle = '#25272b'; ell(c, 328, 240, 84, 72, -.2);
      c.strokeStyle = '#25272b'; c.lineWidth = 12; c.beginPath(); c.moveTo(250, 200); c.lineTo(470, 150); c.stroke();
      c.strokeStyle = '#8e4039'; c.lineWidth = 9; c.beginPath(); c.moveTo(120, 170); c.lineTo(215, 225); c.stroke();
      c.lineWidth = 5; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(140 + i * 28, 178 + i * 16); c.lineTo(160 + i * 28, 168 + i * 16); c.stroke(); }
    }
  }

  /** 全身頭像（與 3D 角色同色、同花紋、同表情）。回傳 canvas。 */
  function drawPortrait(kind, mood = 'hungry', size = 128, manager = false) {
    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    const c = cv.getContext('2d'); const s = size / 256; c.scale(s, s);
    const fur = manager ? FUR.manager : (FUR[kind] || FUR.orange);
    // 尾巴
    c.strokeStyle = fur.body; c.lineWidth = 18; c.lineCap = 'round';
    c.beginPath(); c.moveTo(170, 210); c.bezierCurveTo(230, 210, 236, 150, 206, 128); c.stroke();
    if (kind === 'tabby' && !manager) { c.strokeStyle = '#353b43'; c.lineWidth = 18; c.setLineDash([8, 12]); c.beginPath(); c.moveTo(170, 210); c.bezierCurveTo(230, 210, 236, 150, 206, 128); c.stroke(); c.setLineDash([]); }
    // 身體
    c.fillStyle = fur.body; ell(c, 128, 196, 62, 52);
    if (kind === 'tabby' && !manager) { c.strokeStyle = '#353b43'; c.lineWidth = 9; for (const x of [96, 120, 144, 166]) { c.beginPath(); c.moveTo(x, 152); c.quadraticCurveTo(x - 10, 180, x, 200); c.stroke(); } }
    if (kind === 'calico' && !manager) { c.fillStyle = '#d77e4e'; ell(c, 92, 186, 24, 20); c.fillStyle = '#34343a'; ell(c, 166, 176, 22, 18); }
    c.fillStyle = fur.light; ell(c, 128, 210, 34, 30);                       // 肚子
    ell(c, 98, 240, 18, 11); ell(c, 158, 240, 18, 11);                       // 前腳
    if (manager) { c.fillStyle = '#e8e0cf'; c.fillRect(96, 168, 64, 74); }   // 圍裙
    // 耳朵
    for (const side of [-1, 1]) {
      c.fillStyle = fur.face; c.beginPath(); c.moveTo(128 + side * 74, 34); c.lineTo(128 + side * 30, 70); c.lineTo(128 + side * 84, 96); c.closePath(); c.fill();
      c.fillStyle = '#d88f87'; c.beginPath(); c.moveTo(128 + side * 70, 48); c.lineTo(128 + side * 42, 72); c.lineTo(128 + side * 76, 88); c.closePath(); c.fill();
    }
    if (kind === 'calico' && !manager) { c.fillStyle = '#d9824e'; c.beginPath(); c.moveTo(54, 34); c.lineTo(98, 70); c.lineTo(44, 96); c.fill(); }
    // 頭（臉部貼圖縮小貼上）
    const face = document.createElement('canvas'); face.width = face.height = 512;
    drawFace(face.getContext('2d'), kind, manager, mood);
    c.drawImage(face, 128 - 82, 30, 164, 164);
    return cv;
  }

  const portraitCache = new Map();
  function portraitURL(kind, mood = 'hungry', size = 128, manager = false) {
    const key = [kind, mood, size, manager].join('|');
    if (!portraitCache.has(key)) portraitCache.set(key, drawPortrait(kind, mood, size, manager).toDataURL('image/png'));
    return portraitCache.get(key);
  }
  function kindFromText(text) {
    const t = String(text || '').trim();
    for (const [emoji, kind] of KIND_BY_EMOJI) if (t === emoji || t.startsWith(emoji)) return kind;
    return null;
  }

  window.CatArt = { FUR, MOODS, drawFace, drawPortrait, portraitURL, kindFromText, version: '4.3' };

  /* ---------- V4.3 甜點圖示：與 3D 模型同色同造型（俯視） ---------- */
  const DESSERT_BY_EMOJI = { '🐟': '小魚乾', '🥮': '鯛魚燒', '🍫': '巧克力', '🍡': '鯛魚燒' };
  function drawDessert(name, size = 64) {
    const cv = document.createElement('canvas'); cv.width = cv.height = size;
    const c = cv.getContext('2d'); c.scale(size / 128, size / 128);
    c.lineJoin = 'round'; c.lineCap = 'round';
    if (name === '鯛魚燒') {
      c.translate(64, 66); c.rotate(-0.12);
      c.fillStyle = '#b8742c'; ell(c, 4, 4, 46, 33);                                   // crust edge
      c.fillStyle = '#dd9b45'; ell(c, 4, 0, 43, 30);                                   // golden body
      c.beginPath(); c.moveTo(-36, 0); c.lineTo(-60, -22); c.lineTo(-56, 0); c.lineTo(-60, 22); c.closePath(); c.fill();   // tail fan
      c.strokeStyle = '#b8742c'; c.lineWidth = 3; c.beginPath(); c.moveTo(-50, -12); c.lineTo(-40, 0); c.lineTo(-50, 12); c.stroke();
      c.strokeStyle = '#c27f33'; c.lineWidth = 3.5;                                    // scale pattern
      for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(-14 + k * 16, -8 + r * 16, 7, Math.PI * .15, Math.PI * .85); c.stroke(); }
      c.beginPath(); c.arc(26, -2, 14, -Math.PI * .5, Math.PI * .5); c.stroke();      // gill line
      c.fillStyle = '#3c2a22'; ell(c, 34, -9, 5, 5); c.fillStyle = '#fff'; ell(c, 33, -10, 1.6, 1.6);
      c.fillStyle = 'rgba(255,240,200,.45)'; ell(c, -4, -16, 22, 6);
    } else if (name === '巧克力') {
      c.translate(64, 64); c.rotate(-0.18);
      c.fillStyle = 'rgba(80,40,20,.18)'; c.fillRect(-44, -24, 92, 54);
      c.fillStyle = '#5a3426'; c.fillRect(-48, -30, 92, 58);
      c.fillStyle = '#6f4433'; for (let x = 0; x < 3; x++) for (let z = 0; z < 2; z++) c.fillRect(-42 + x * 21, -24 + z * 25, 17, 21);
      c.fillStyle = 'rgba(255,255,255,.12)'; for (let x = 0; x < 3; x++) for (let z = 0; z < 2; z++) c.fillRect(-42 + x * 21, -24 + z * 25, 17, 4);
      c.fillStyle = '#e2b04a'; c.fillRect(16, -32, 32, 62);                            // gold foil
      c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(20, -28, 4, 54);
      c.fillStyle = '#c9473d'; c.fillRect(12, -33, 8, 64);                             // red band
    } else {                                                                            // 小魚乾 ×3
      for (let k = 0; k < 3; k++) {
        c.save(); c.translate(62, 36 + k * 28); c.rotate((k - 1) * .18);
        c.fillStyle = '#a99a86'; ell(c, 0, 0, 40, 9);
        c.beginPath(); c.moveTo(-34, 0); c.lineTo(-50, -9); c.lineTo(-46, 0); c.lineTo(-50, 9); c.closePath(); c.fill();
        c.fillStyle = '#6f6456'; ell(c, -2, -3, 34, 3.5);
        c.fillStyle = '#e8e0d2'; ell(c, 4, 4, 26, 2.5);
        c.fillStyle = '#2b2420'; ell(c, 28, -1, 3, 3);
        c.restore();
      }
    }
    return cv;
  }
  const dessertCache = new Map();
  function dessertURL(name, size = 64) {
    const key = name + '|' + size;
    if (!dessertCache.has(key)) dessertCache.set(key, drawDessert(name, size).toDataURL('image/png'));
    return dessertCache.get(key);
  }
  function dessertFromText(text) { const t = String(text || '').trim(); return DESSERT_BY_EMOJI[t] || (['小魚乾', '鯛魚燒', '巧克力'].includes(t) ? t : null); }
  window.DessertArt = { draw: drawDessert, url: dessertURL, fromText: dessertFromText, EMOJI: DESSERT_BY_EMOJI };
})();
