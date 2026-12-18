"""Flask API server for 偷點心大作戰 V1.0."""
from __future__ import annotations
import os
from flask import Flask, jsonify, render_template, request, session
from game_logic import (
    MIN_PLAYER_COUNT, MAX_PLAYER_COUNT, advance_turn, all_players_finished, apply_alarm_penalty,
    current_player, finish_game_if_ready, move_player, new_game,
    public_state, resolve_alarm_trigger, roll_steps,
)

app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY", "dev-secret-change-me")
app.config.update(SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE="Lax")


def get_state():
    return session.get("game_state")


def save_state(state):
    session["game_state"] = state
    session.modified = True


def error(message, status=400):
    return jsonify({"ok": False, "error": message}), status


@app.get("/")
def index():
    return render_template("index.html")


@app.get("/api/state")
def api_state():
    state = get_state()
    if not state:
        return jsonify({"ok": True, "started": False})
    return jsonify({"ok": True, "started": True, "state": public_state(state)})


@app.post("/api/new-game")
def api_new_game():
    data = request.get_json(silent=True) or {}
    names = data.get("names", ["橘橘", "灰灰", "花花"])
    if not isinstance(names, list) or not MIN_PLAYER_COUNT <= len(names) <= MAX_PLAYER_COUNT:
        return error("玩家人數必須介於 2 至 4 人。")
    clean_names = [str(n).strip() for n in names]
    if any(not n for n in clean_names):
        return error("玩家名稱不可空白。")
    if len(set(clean_names)) != len(clean_names):
        return error("玩家名稱不可重複。")
    if any(len(n) > 12 for n in clean_names):
        return error("玩家名稱最多 12 個字。")
    state = new_game(clean_names)
    save_state(state)
    return jsonify({"ok": True, "state": public_state(state)})


@app.post("/api/roll")
def api_roll():
    state = get_state()
    if not state:
        return error("請先開始新遊戲。", 409)
    if state["game_over"] or state["phase"] != "ready":
        return error("目前不能擲骰，請先完成目前事件。", 409)

    player = current_player(state)
    if not player:
        return error("目前沒有可行動的玩家。", 409)

    steps = roll_steps()
    old_pos, new_pos = move_player(player, steps)
    state["last_roll"] = steps
    state["last_event"] = f"{player['name']} 擲出 {steps} 點，從第 {old_pos} 格前進到第 {new_pos} 格。"
    state["history"].append(state["last_event"])

    if new_pos == 15:
        state["last_event"] += " 已抵達終點，不能再執行其他行動。"
        state["history"].append(state["last_event"])
        finish_game_if_ready(state)
        if not state["game_over"]:
            advance_turn(state)
    else:
        tile = state["board"][new_pos]
        if tile["type"] == "dessert":
            if player["take_cards"] > 0:
                state["phase"] = "dessert_choice"
                state["pending_dessert"] = {
                    "player_id": player["id"],
                    "name": tile["name"],
                    "score": tile["score"],
                    "pos": new_pos,
                }
                state["last_event"] += f" 發現{tile['name']}！可以選擇是否使用拿取卡。"
            else:
                state["last_event"] += " 但已沒有拿取卡，不能拿取甜點。"
                state["history"].append(state["last_event"])
                advance_turn(state)
        elif tile["type"] == "alarm":
            state["phase"] = "alarm_choice"
            pending = resolve_alarm_trigger(state)
            state["pending_alarm"] = pending
            state["last_event"] += " 店長警報響起！前半段的貓咪需要決定是否使用躲藏卡。"
            if not pending:
                state["history"].append(state["last_event"])
                advance_turn(state)
        elif tile["type"] == "box":
            state["last_event"] += " 翻開破紙箱，裡面空空如也，一隻小老鼠逃走了！"
            state["history"].append(state["last_event"])
            advance_turn(state)
        else:
            advance_turn(state)

    save_state(state)
    return jsonify({"ok": True, "state": public_state(state)})


@app.post("/api/dessert")
def api_dessert():
    state = get_state()
    if not state or state["phase"] != "dessert_choice":
        return error("目前沒有待處理的甜點選擇。", 409)
    data = request.get_json(silent=True) or {}
    take = data.get("take")
    if not isinstance(take, bool):
        return error("請明確選擇是否拿取甜點。")
    player = current_player(state)
    pending = state["pending_dessert"]
    if not player or player["id"] != pending["player_id"]:
        return error("玩家回合狀態不正確。", 409)
    if take:
        if player["take_cards"] <= 0:
            return error("已沒有拿取卡。", 409)
        player["take_cards"] -= 1
        player["score"] = round(player["score"] + pending["score"], 2)
        player["desserts"].append({"name": pending["name"], "score": pending["score"]})
        state["last_event"] = f"{player['name']} 使用拿取卡，成功偷走{pending['name']}，獲得 {pending['score']} 分！"
    else:
        state["last_event"] = f"{player['name']} 放棄{pending['name']}，保留拿取卡。"
    state["history"].append(state["last_event"])
    advance_turn(state)
    save_state(state)
    return jsonify({"ok": True, "state": public_state(state)})


@app.post("/api/alarm/decision")
def api_alarm_decision():
    state = get_state()
    if not state or state["phase"] != "alarm_choice" or not state["pending_alarm"]:
        return error("目前沒有待處理的躲藏卡選擇。", 409)
    data = request.get_json(silent=True) or {}
    use_hide = data.get("use_hide")
    if not isinstance(use_hide, bool):
        return error("請明確選擇是否使用躲藏卡。")
    pending = state["pending_alarm"][0]
    player = state["players"][pending["player_id"]]
    if player["hide_cards"] <= 0:
        return error("這位玩家已沒有躲藏卡。", 409)
    if use_hide:
        player["hide_cards"] -= 1
        message = f"{player['name']} 使用躲藏卡，成功躲過店長！"
    else:
        lost = apply_alarm_penalty(player)
        message = f"{player['name']} 沒有使用躲藏卡，被店長抓包，扣除 {lost:g} 分。"
    state["history"].append(message)
    state["last_event"] = message
    state["pending_alarm"].pop(0)
    if not state["pending_alarm"]:
        state["last_event"] = "店長巡查結束！準備換下一位貓咪行動。"
        state["history"].append(state["last_event"])
        advance_turn(state)
    save_state(state)
    return jsonify({"ok": True, "state": public_state(state)})


@app.post("/api/quit")
def api_quit():
    session.pop("game_state", None)
    return jsonify({"ok": True})


@app.errorhandler(500)
def server_error(_error):
    return jsonify({"ok": False, "error": "伺服器發生錯誤，請重新整理後再試。"}), 500


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)), debug=os.environ.get("FLASK_DEBUG") == "1")
