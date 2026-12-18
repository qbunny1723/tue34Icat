"""瀏覽器端整局測試（Chromium + Playwright）。
用法：python tests/e2e_playwright.py [玩家人數=2] [最多回合=80]
會自行啟動 Flask（PORT=5057），自動玩完整局（含甜點選擇、警報躲藏選擇），並檢查：
  * 全程沒有 console error / pageerror（忽略外部字型因離線造成的 ERR_NAME_NOT_RESOLVED）
  * 鏡頭轉場耗時 0.6~0.8 秒（實測）
  * 動畫／演出期間擲骰按鈕保持鎖定
  * 結算畫面出現，並可按「再玩一次」
截圖輸出到 tests/shots/。"""
import asyncio, os, subprocess, sys, time, json
from playwright.async_api import async_playwright

N = int(sys.argv[1]) if len(sys.argv) > 1 else 2
MAX_TURNS = int(sys.argv[2]) if len(sys.argv) > 2 else 80
PORT = 5057
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, 'tests', 'shots'); os.makedirs(SHOTS, exist_ok=True)

PROBE = """()=>{const q=s=>document.querySelector(s);const host=q('#three-scene');
 return {alarm:host.classList.contains('alarm-on'),boss:!!q('.manager-3d.on'),popup:!!q('.score-popup'),rain:!!q('.rain-cloud'),
 confetti:!!q('.confetti'),hide:!!q('.cat-3d.hiding'),move:!!q('.cat-3d.moving'),mouse:!!q('.mouse-run'),
 rollDisabled:q('#roll-btn').disabled,modal:!q('#modal').classList.contains('hidden'),finish:!q('#finish-screen').classList.contains('hidden'),
 badge:q('#cam-badge').textContent,zoom:q('.css3d-world').dataset.zoom,spank:!!q('.manager-3d.spank'),plateHit:!!q('.plate.hit')}}"""

async def main():
    server = subprocess.Popen([sys.executable, 'app.py'], cwd=ROOT, env={**os.environ, 'PORT': str(PORT)}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(2)
    report = {'players': N, 'errors': [], 'camera': [], 'seen': {}, 'lock_violations': [], 'turns': 0}
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch()
            pg = await b.new_page(viewport={'width': 1280, 'height': 900})
            pg.on('console', lambda m: report['errors'].append(m.text) if m.type == 'error' and 'ERR_NAME_NOT_RESOLVED' not in m.text else None)
            pg.on('pageerror', lambda e: report['errors'].append('pageerror: ' + str(e)))
            await pg.goto(f'http://127.0.0.1:{PORT}', wait_until='domcontentloaded')
            await pg.select_option('#player-count', str(N))
            await pg.click('#start-btn')
            await pg.wait_for_function("window.TreatHeist3D && window.TreatHeist3D.camera", timeout=15000)
            await pg.evaluate("""()=>{const d=TreatHeist3D.camera;window.__cam=[];const orig=d.moveTo.bind(d);
              d.moveTo=(name,pose,sec)=>{const t0=performance.now();const p=orig(name,pose,sec);p.then(()=>window.__cam.push({name,ms:performance.now()-t0,pos:pose.position,target:pose.target}));return p;};}""")
            scene = await pg.query_selector('#three-scene')

            async def probe_and_shoot():
                s = await pg.evaluate(PROBE)
                for k in ('alarm', 'boss', 'popup', 'rain', 'confetti', 'hide', 'move', 'mouse', 'spank', 'plateHit'):
                    if s[k] and k not in report['seen']:
                        report['seen'][k] = True
                        if k in ('alarm', 'boss', 'popup', 'rain', 'confetti', 'hide', 'spank'):
                            await scene.screenshot(path=os.path.join(SHOTS, f'effect_{k}_{N}p.png'))
                busy_fx = s['alarm'] or s['boss'] or s['popup'] or s['rain'] or s['hide'] or s['move'] or s['mouse']   # 彩帶只是裝飾粒子，不列入鎖定判斷
                if busy_fx and not s['rollDisabled'] and not s['modal']:
                    report['lock_violations'].append(s)
                return s

            for turn in range(MAX_TURNS):
                deadline = time.time() + 40
                while time.time() < deadline:
                    s = await probe_and_shoot()
                    if s['finish']: break
                    if s['modal']:
                        title = await pg.inner_text('#modal-title')
                        btns = await pg.query_selector_all('#modal-actions button')
                        if '發現' in title:
                            if 'dessert_closeup' not in report['seen']:
                                report['seen']['dessert_closeup'] = True
                                await pg.screenshot(path=os.path.join(SHOTS, f'dessert_modal_closeup_{N}p.png'))
                            await btns[0 if turn % 3 else 1].click()
                        else:
                            await btns[turn % 2].click()                # 交錯選擇躲藏／不躲藏
                        await asyncio.sleep(0.3); continue
                    if not s['rollDisabled'] and not s['alarm']: break
                    await asyncio.sleep(0.12)
                s = await pg.evaluate(PROBE)
                if s['finish']: break
                if s['rollDisabled']: report['errors'].append('擲骰按鈕長時間未解鎖'); break
                await pg.click('#roll-btn'); report['turns'] += 1
                await asyncio.sleep(0.15)
                s = await pg.evaluate(PROBE)
                if not s['rollDisabled']: report['lock_violations'].append({'after_click': s})
            # 等待結算
            for _ in range(250):
                s = await probe_and_shoot()
                if s['finish']: break
                if s['modal']:
                    btns = await pg.query_selector_all('#modal-actions button'); await btns[0].click()
                await asyncio.sleep(0.2)
            report['finished'] = s['finish']
            if s['finish']:
                await pg.screenshot(path=os.path.join(SHOTS, f'finish_{N}p.png'))
                report['ranking'] = await pg.inner_text('#final-ranking'); report['winner'] = await pg.inner_text('#winner-text')
                await pg.click('#replay-btn'); await asyncio.sleep(0.4)
                report['replay_setup_visible'] = await pg.evaluate("!document.querySelector('#setup-screen').classList.contains('hidden')")
            report['camera'] = await pg.evaluate("window.__cam")
            await b.close()
    finally:
        server.terminate()
    cam = report['camera']
    bad = [c for c in cam if not (590 <= c['ms'] <= 900)]
    names = {}
    for c in cam: names[c['name']] = names.get(c['name'], 0) + 1
    print(json.dumps({k: report[k] for k in ('players', 'turns', 'finished', 'seen', 'errors') if k in report}, ensure_ascii=False))
    print('camera moves:', len(cam), names, 'out-of-range(0.6~0.8s,+timer slack):', len(bad), [round(c['ms']) for c in bad][:8])
    if cam: print('duration min/max ms:', round(min(c['ms'] for c in cam)), round(max(c['ms'] for c in cam)))
    print('lock violations:', len(report['lock_violations']), report['lock_violations'][:2])
    print('ranking:', report.get('ranking', '').replace('\n', ' | '), '| winner:', report.get('winner'), '| replay->setup:', report.get('replay_setup_visible'))

asyncio.run(main())
