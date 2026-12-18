"""扣分彈窗時間軸實測：總長 1.2 秒、前 0.2 秒 0.5→1.1→1.0、上飄、最後 0.4 秒淡出、結束後移除、起點在頭頂上方。"""
import asyncio, os, subprocess, sys, time, json
from playwright.async_api import async_playwright
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT = 5058
async def main():
    srv = subprocess.Popen([sys.executable, 'app.py'], cwd=ROOT, env={**os.environ, 'PORT': str(PORT)}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(2)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1280, 'height': 900})
            await pg.goto(f'http://127.0.0.1:{PORT}', wait_until='domcontentloaded'); await pg.click('#start-btn')
            await pg.wait_for_selector('#roll-btn:not([disabled])', timeout=20000)
            res = await pg.evaluate("""async()=>{
              const host=document.getElementById('three-scene').getBoundingClientRect();
              const cat=document.querySelector('.cat-3d').getBoundingClientRect();
              const samples=[];const t0=performance.now();
              const prom=TreatHeist3D.scorePopup(0,1.5);
              await new Promise(r=>requestAnimationFrame(r));
              const img=document.querySelector('.score-popup');
              const imgInfo={w:img.naturalWidth,h:img.naturalHeight,srcPng:img.src.startsWith('data:image/png')};
              await new Promise(res=>{const tick=()=>{const el=document.querySelector('.score-popup');
                 if(!el){samples.push({t:performance.now()-t0,gone:true});res();return;}
                 const m=new DOMMatrix(getComputedStyle(el).transform);samples.push({t:performance.now()-t0,s:m.a,y:m.f,op:+getComputedStyle(el).opacity});requestAnimationFrame(tick)};tick()});
              await prom;
              return {samples,imgInfo,catTop:cat.top-host.top,catH:cat.height};}""")
            await b.close()
    finally: srv.terminate()
    S = [x for x in res['samples'] if not x.get('gone')]; gone = [x for x in res['samples'] if x.get('gone')][0]['t']
    first = S[0]; peak = max(S, key=lambda x: x['s'])
    late = [x for x in S if x['t'] > 220]; fade = [x for x in S if x['t'] > 850]
    y_start = first['y']; y_end = S[-1]['y']; unit = res['catH'] / 1.1
    print('image', res['imgInfo'])
    print('removed at ms: %.0f (expect ~1200)' % gone)
    print('start scale %.2f (expect ~0.5), peak scale %.2f at %.0f ms (expect 1.1 within 0.2s)' % (first['s'], peak['s'], peak['t']))
    print('scale after 0.2s all ==1.0:', all(abs(x['s'] - 1) < 1e-3 for x in late))
    print('rise units: %.2f (expect ~1.5 over full duration)' % ((y_start - y_end) / unit))
    print('start y above cat head: %.2f units (expect ~0.8)' % ((res['catTop'] - y_start) / unit))
    print('opacity at <800ms all 1.0:', all(abs(x['op'] - 1) < 1e-3 for x in S if x['t'] < 780), '| opacity falls to %.2f near end' % S[-1]['op'], '| monotonic fade:', all(fade[i]['op'] >= fade[i+1]['op'] for i in range(len(fade)-1)))
asyncio.run(main())
