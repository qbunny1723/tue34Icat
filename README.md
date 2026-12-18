# 偷點心大作戰 V4.3

以 Flask + HTML/CSS/JavaScript + Three.js 製作的三人回合制 3D 互動網頁遊戲。V1.0 完成遊戲規則與網頁流程；V2.0 加入程序化 3D 後廚、十五格棋盤、三隻貓咪玩家、海盜店長與點心盤；V3.0 加入角色動畫、Canvas 表情及遊戲事件演出；V4.0 加入三組機位的平滑運鏡、午後暖色光影、彩帶等特效與自動化測試。

## 功能

- 三位玩家：橘貓、虎斑貓、三花貓，可自訂名稱。
- 15 格地圖：起點、甜點、破紙箱、兩個店長警報格及終點。
- 特製六面骰：1、2、3 各有兩面，等機率擲出。
- 每位玩家 2 張拿取卡、1 張躲藏卡。
- 甜點無限供應；拿取卡用完後不能再拿甜點。
- 警報觸發時，逐位詢問位於 1～8 格且仍有躲藏卡的玩家；不防禦者分數減半。第 9～15 格不受影響。
- 破紙箱不改變分數或卡牌。
- 每位玩家都抵達第 15 格才結束；已抵達者跳過後續回合。
- 最高分獲勝，同分顯示並列冠軍。
- Three.js 程序化 3D 廚房、棋盤、貓咪角色、店長與 3D 點心盤。
- 角色 1／2／3 步移動、開場潛入、偷取甜點、躲藏、紙箱翻找、警報、店長追打、扣分標籤、彩帶、煙霧及結尾離場動畫。
- Canvas 2D 臉部貼圖依角色狀態切換表情；扣分標籤由離屏 Canvas 轉為 CanvasTexture Sprite。
- 動畫播放期間鎖定擲骰操作，避免回合狀態與演出重疊。
- JSON API 與 Flask session 保存目前遊戲狀態。

## Windows 本機啟動

建議使用 Python 3.10 或更新版本。

```powershell
# 進入專案資料夾
cd treat-heist

# 建立虛擬環境
py -m venv .venv
.venv\Scripts\Activate.ps1

# 安裝依賴
python -m pip install -r requirements.txt

# 啟動伺服器
python app.py
```

瀏覽器開啟：<http://127.0.0.1:5000>

如 PowerShell 不允許啟用虛擬環境，可直接執行 `.venv\Scripts\python.exe -m pip install -r requirements.txt`，再以 `.venv\Scripts\python.exe app.py` 啟動。

## 測試

```powershell
python -m unittest discover -s tests -v
python -m py_compile app.py game_logic.py tests/test_game.py
node --check static/game.js
node --check static/camera-director.js
# scene3d.js 是 ES 模組，要用 .mjs 副檔名檢查才準確（Windows 請改用 copy）
cp static/scene3d.js /tmp/scene3d-check.mjs && node --check /tmp/scene3d-check.mjs
# V4.0 運鏡單元測試與 3D 場景煙霧測試（Node 18 以上）
node --test tests/test_camera_director.mjs
node tests/smoke/run_smoke.mjs
```

注意：API 自動化測試需要先安裝 `requirements.txt` 中的 Flask。Three.js 由瀏覽器透過 jsDelivr CDN 載入，首次開啟 3D 場景需要可連線至該 CDN，且瀏覽器需支援 WebGL。

## JSON API

| 方法 | 路徑 | 用途 |
|---|---|---|
| GET | `/api/state` | 讀取目前遊戲狀態 |
| POST | `/api/new-game` | 建立新遊戲，JSON：`{"names":["橘橘","灰灰","花花"]}` |
| POST | `/api/roll` | 擲骰並移動目前玩家 |
| POST | `/api/dessert` | 回應甜點選擇，JSON：`{"take":true}` |
| POST | `/api/alarm/decision` | 回應躲藏卡選擇，JSON：`{"use_hide":true}` |
| POST | `/api/quit` | 清除目前遊戲 session |

`/api/roll` 回傳的 `state.phase` 可能是 `ready`、`dessert_choice`、`alarm_choice` 或 `finished`。前端依 phase 顯示相應操作。

## Render 部署

1. 將專案推送至 GitHub。
2. 在 Render 建立 **Web Service** 並連結此 Repository。
3. Runtime 選 Python。
4. Build Command：`pip install -r requirements.txt`
5. Start Command：`gunicorn app:app`
6. 在 Environment 新增 `SECRET_KEY`，設定為長且隨機的字串。
7. 部署完成後使用 Render 提供的網址開啟。

本專案使用 Flask 簽章 session cookie 保存單局遊戲狀態，適合單一瀏覽器／單一遊戲房間。若未來需要多人跨裝置連線同一房間、房間代碼或持久化紀錄，建議改用 Redis 或資料庫保存房間狀態。

## 專案結構

```text
treat-heist/
├── app.py                 # Flask app 與 JSON API
├── game_logic.py          # 純遊戲規則、狀態與回合邏輯
├── requirements.txt
├── README.md
├── PROGRESS.md
├── templates/
│   └── index.html         # 遊戲頁面
├── static/
│   ├── style.css          # 暖色卡通介面、3D 視窗與動畫狀態
│   ├── game.js            # API 串接、畫面更新、互動流程與動畫呼叫
│   ├── scene3d.js         # Three.js 場景、程序化模型、角色與事件動畫
│   └── camera-director.js # V4.0 三組機位與平滑運鏡（不依賴 Three.js）
└── tests/
    ├── test_game.py       # 規則與 API 自動化測試
    ├── test_camera_director.mjs  # V4.0 運鏡單元測試
    └── smoke/             # V4.0 3D 場景煙霧測試
```

## V2.0：3D 場景及角色

- 暖色後廚空間：備料桌、牆面、冰箱、烤箱／爐台、層架及廚房門。
- 15 格蛇行 3D 棋盤，格子呈現小魚乾、鯛魚燒、巧克力、警報燈、破紙箱、起點及終點模型。
- 橘貓、灰黑虎斑貓、白底橘黑三花貓，以及戴眼罩、帶疤痕並穿圍裙的灰色海盜店長。
- 每位玩家一個 3D 點心盤，最多顯示兩份已取得的實體甜點模型。
- `getTileSlotPosition(tileIndex, playerIndex, players)` 會依同格玩家數量計算錯位座標，避免模型重疊。
- 原本 2D 棋盤保留為 WebGL 無法使用時的備援畫面。

## V3.0：動畫及互動演出

- 開場貓咪從廚房門附近躡手躡腳走到起點；結束時貓咪往廚房門方向離場。
- 1 點輕跳、2 點連續跨步、3 點飛撲，並加入前爪擺動。
- Canvas 2D 臉部貼圖切換飢餓、得意、害怕、難過流淚及店長憤怒表情。
- 偷取甜點時跳躍並噴出彩色紙片；甜點實體同步放入 3D 點心盤。
- 使用躲藏卡時發抖躲入紙箱；踩到破紙箱時翻找、老鼠逃跑並出現烏雲雨滴。
- 警報燈旋轉、紅光脈動，店長從廚房門附近衝出巡視；未防禦的玩家會被追打。
- 扣分標籤使用離屏 Canvas 與 CanvasTexture Sprite，向上漂移並淡出；盤中甜點縮小並冒煙。
- 多位玩家自動扣分時按玩家順序逐一播放追打演出，演出間隔 0.8 秒。

## V4.0：運鏡、光影、特效

- `static/camera-director.js` 提供三組機位：
  - 俯視 Overview：(0,14,12) → (0,0,1)，FOV 45°
  - 行動特寫 Action Follow：(catX,4.5,catZ+5.5) → (catX,1,catZ)
  - 門口 Door Event：(-1.5,4,1.5) → (-5.5,1.5,-5.5)
- 每次轉場 0.7 秒，緩動補間，position 與 target 同步插值。
- 開場、移動、偷甜點、紙箱、警報、躲藏、追打、結尾都有對應機位；每回合結束自動回到俯視。
- 3 點改為一次飛撲到第三格；偷到的甜點會飛到自己的盤子。
- 下午暖色窗光與光束；警報時光線偏紅；捲曲彩帶；扣分標籤生成在 `catHeadY + 0.8`。
- 鏡頭轉場期間鎖定擲骰與彈窗按鈕。
- 3D 場景支援 2～4 人（第 4 隻奶油貓與第 4 個點心盤）。

**啟用方式**：在 `templates/index.html` 的 `scene3d-fallback.js` 之後加入
`<script type="module" src="{{ url_for('static', filename='scene3d.js') }}"></script>`。
Three.js 無法載入時，會自動保留 CSS 3D 備援場景。

測試結果與尚未驗收的項目詳見 `PROGRESS.md`。

## 遊戲規則備註

- 玩家踩到甜點格時，前端詢問是否使用拿取卡；甜點為無限供應，不會被其他玩家拿光。
- 警報只對觸發當下位於第 1～8 格的玩家生效。該區玩家若有躲藏卡可選擇防禦；不使用或沒有卡就將目前分數除以二，保留小數。
- 踩到第 15 格後不再觸發該格其他事件，也不再輪到該玩家行動。
- 遊戲直到三位玩家全部抵達終點才結束。這依照本次提供的最新期中報告規則。

## 3D 場景載入說明（2026-12-08 修正）

遊戲現在會先載入本機 `static/scene3d-fallback.js`，建立不依賴外部 CDN／WebGL 的 CSS 3D 廚房與 15 格立體棋盤；接著才嘗試載入 Three.js WebGL 場景。若 jsDelivr 無法連線，遊戲仍會保留本機 3D 場景與基本動畫，不會再只顯示空白 3D 區域。若可連線，則會切換為原本的 Three.js 場景。

建議使用 Windows Chrome，透過 Flask 啟動（不要直接雙擊 HTML）：

```bash
python -m pip install -r requirements.txt
python app.py
```

開啟終端機顯示的本機網址。


## V3.2 3D 載入修正

V3.2 預設使用本機 `static/scene3d-fallback.js` 建立 CSS 3D 廚房、桌面、15 格立體棋盤與角色，不需要連線到 Three.js CDN 才能看到主要遊戲場景。舊版平面 HTML 棋盤已隱藏，避免載入失敗時只剩平面棋盤。


## 玩家人數與角色

開始遊戲時可選擇 2、3 或 4 位玩家，名稱輸入欄會依人數動態顯示。角色依序為橘貓、虎斑貓、三花貓及奶油貓，各有不同圖示與配色。地圖及點心盤圖示依甜點名稱顯示：小魚乾 🐟、鯛魚燒 🥮、巧克力 🍫。


## V4.1 修正

- 角色頭像（初始頁、玩家卡、回合卡、棋子、結尾）與 3D 角色使用同一套繪圖 `static/cat-art.js`。
- 2～4 人選擇；骰面、「誰擲出幾點」與 3D 骰子都和伺服器實際擲出的點數一致。
- 店長用擀麵杖打屁股；警報改為先問完所有玩家，再統一演出躲藏與追打。
- 12 種表情，待機時會眨眼。

**啟用方式**：在 `templates/index.html` 的 `game.js` 之後依序加入 `cat-art.js`、`game-v41.js`，並在 `scene3d-fallback.js` 之後以 `type="module"` 載入 `scene3d.js`（詳見 `PROGRESS.md`）。

```bash
# V4.1 Chrome 端對端測試（需要 Flask、Node 18+、Playwright 與 Chrome）
python tests/harness/harness_app.py      # 另開一個終端機
node tests/harness/run_e2e.mjs
```

## V4.2 修正

- 新貓咪模型：頭身相連，臉部貼在頭部球面上並受光照影響，四肢與尾巴都能擺動。
- 開場、結尾與店長進場時廚房門會打開。
- 場景擴大為甜點店全景，3D 畫面幾乎佔滿整個螢幕。
- 移動動畫：1 步輕跳、2 步大步走、3 步蹲低後飛撲。
- 躲藏時整隻貓躲進紙箱並闔上箱蓋。
- 警報詢問顯示目前分數與全體分數。

## V4.3 修正

- 玩家貓咪四腳站立，以對角步態移動（1 步輕跳、2 步大步走、3 步飛撲）。
- 店長平時不在場，觸發警報後才推門進來，處理完再走出門。
- 開局前可為每位玩家選貓咪（不可重複）。
- 甜點 2D 圖示與 3D 模型使用同一套造型（鯛魚燒、小魚乾、巧克力）。

## V4.4 修正
- 修正警報時店長沒出現的問題；恢復可拖曳旋轉、縮放的觀察視角，並新增「回到俯視」按鈕。
- 同分時獎牌相同（並列名次）。
- 門移到規格位置，並加上通往備料桌的斜坡；畫面亮度與貓咪大小調整；Three.js 改從 `static/vendor/` 本機載入。
