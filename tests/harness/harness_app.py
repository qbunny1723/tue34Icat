"""測試專用伺服器（不是正式 app.py）：用 game_logic.py 依 README 的 API 規格重建，
加上 /api/_test/setup 以固定骰子與站位，供 Playwright 驗證 V4.1 流程。"""
import os, sys
from flask import Flask, jsonify, request, send_from_directory
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
sys.path.insert(0, ROOT)
import game_logic as gl

app = Flask(__name__, static_folder=None)
STATE = {'s': None, 'rolls': []}

def ok(): return jsonify({'ok': True, 'state': gl.public_state(STATE['s'])})

@app.get('/')
def index(): return send_from_directory(os.path.dirname(__file__), 'index.html')
@app.get('/favicon.ico')
def favicon(): return ('', 204)
@app.get('/static/<path:p>')
def static_files(p): return send_from_directory(os.path.join(ROOT, 'static'), p)
@app.get('/harness/<path:p>')
def harness_files(p): return send_from_directory(os.path.dirname(__file__), p)

@app.post('/api/new-game')
def new_game():
    names = request.json.get('names', [])
    if not (gl.MIN_PLAYER_COUNT <= len(names) <= gl.MAX_PLAYER_COUNT) or any(not n for n in names) or len(set(names)) != len(names):
        return jsonify({'ok': False, 'error': '玩家名稱需 2～4 位、不可空白或重複'}), 400
    STATE['s'] = gl.new_game(names); return ok()

@app.post('/api/_test/setup')
def setup():
    d = request.json; s = STATE['s']
    for i, p in enumerate(d.get('players', [])):
        s['players'][i].update(p)
    s['current_index'] = d.get('current_index', s['current_index'])
    STATE['rolls'] = list(d.get('rolls', [])); return ok()

@app.post('/api/roll')
def roll():
    s = STATE['s']; p = gl.current_player(s)
    steps = STATE['rolls'].pop(0) if STATE['rolls'] else gl.roll_steps()
    s['last_roll'] = steps; gl.move_player(p, steps); tile = s['board'][p['pos']]
    s['last_event'] = f"{p['name']} 擲出 {steps} 點，來到第 {p['pos']} 格。"
    if tile['type'] == 'dessert':
        s['phase'] = 'dessert_choice'; s['pending_dessert'] = {'name': tile['name'], 'score': tile['score']}
    elif tile['type'] == 'alarm':
        pending = gl.resolve_alarm_trigger(s)
        if pending: s['phase'] = 'alarm_choice'; s['pending_alarm'] = pending
        else: gl.advance_turn(s)
    else:
        gl.advance_turn(s)
    return ok()

@app.post('/api/dessert')
def dessert():
    s = STATE['s']; p = gl.current_player(s); d = s['pending_dessert']
    if request.json.get('take') and p['take_cards'] > 0:
        p['take_cards'] -= 1; p['desserts'].append(dict(d)); p['score'] = round(p['score'] + d['score'], 2)
    gl.advance_turn(s); return ok()

@app.post('/api/alarm/decision')
def alarm():
    s = STATE['s']; item = s['pending_alarm'].pop(0); p = s['players'][item['player_id']]
    if request.json.get('use_hide') and p['hide_cards'] > 0: p['hide_cards'] -= 1
    else: gl.apply_alarm_penalty(p)
    if not s['pending_alarm']: gl.advance_turn(s)
    return ok()

if __name__ == '__main__':
    app.run(port=int(os.environ.get('PORT', 5055)))
