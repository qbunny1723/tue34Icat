"""Pure game rules for 偷點心大作戰 V1.0."""
from __future__ import annotations
import random
from typing import Any

FINISH_POS = 15
MIN_PLAYER_COUNT = 2
MAX_PLAYER_COUNT = 4


def init_board() -> list[dict[str, Any] | None]:
    """Create the 15-space board. Index zero is intentionally unused."""
    board: list[dict[str, Any] | None] = [None]
    config = {
        1: ("起點", "start", 0),
        2: ("小魚乾", "dessert", 1),
        3: ("小魚乾", "dessert", 1),
        4: ("巧克力", "dessert", 3),
        5: ("破紙箱", "box", 0),
        6: ("店長警報", "alarm", 0),
        7: ("鯛魚燒", "dessert", 2),
        8: ("小魚乾", "dessert", 1),
        9: ("鯛魚燒", "dessert", 2),
        10: ("店長警報", "alarm", 0),
        11: ("鯛魚燒", "dessert", 2),
        12: ("小魚乾", "dessert", 1),
        13: ("巧克力", "dessert", 3),
        14: ("破紙箱", "box", 0),
        15: ("終點", "finish", 0),
    }
    for pos in range(1, FINISH_POS + 1):
        name, tile_type, score = config[pos]
        board.append({"pos": pos, "name": name, "type": tile_type, "score": score})
    return board


def init_players(names: list[str]) -> list[dict[str, Any]]:
    colors = ["orange", "tabby", "calico", "cream"]
    cats = ["橘貓", "虎斑貓", "三花貓", "奶油貓"]
    players = []
    for i, name in enumerate(names):
        players.append({
            "id": i,
            "name": name,
            "cat": cats[i],
            "color": colors[i],
            "pos": 1,
            "score": 0.0,
            "take_cards": 2,
            "hide_cards": 1,
            "desserts": [],
            "finished": False,
        })
    return players


def new_game(names: list[str]) -> dict[str, Any]:
    return {
        "board": init_board(),
        "players": init_players(names),
        "current_index": 0,
        "round": 1,
        "phase": "ready",
        "pending_dessert": None,
        "pending_alarm": [],
        "last_roll": None,
        "last_event": f"{len(names)} 隻貓咪偷偷溜進後廚！準備開始偷點心。",
        "game_over": False,
        "winners": [],
        "history": [],
    }


def current_player(state: dict[str, Any]) -> dict[str, Any] | None:
    if state["game_over"]:
        return None
    return state["players"][state["current_index"]]


def roll_steps() -> int:
    """A custom six-sided die: each of 1, 2 and 3 appears twice."""
    return random.choice([1, 1, 2, 2, 3, 3])


def move_player(player: dict[str, Any], steps: int) -> tuple[int, int]:
    old_pos = player["pos"]
    player["pos"] = min(FINISH_POS, old_pos + steps)
    player["finished"] = player["pos"] == FINISH_POS
    return old_pos, player["pos"]


def apply_alarm_penalty(player: dict[str, Any]) -> float:
    old_score = float(player["score"])
    player["score"] = round(old_score / 2, 2)
    return round(old_score - player["score"], 2)


def all_players_finished(state: dict[str, Any]) -> bool:
    return all(p["pos"] >= FINISH_POS for p in state["players"])


def find_winners(players: list[dict[str, Any]]) -> list[str]:
    high = max(float(p["score"]) for p in players)
    return [p["name"] for p in players if float(p["score"]) == high]


def finish_game_if_ready(state: dict[str, Any]) -> bool:
    if all_players_finished(state):
        state["game_over"] = True
        state["phase"] = "finished"
        state["winners"] = find_winners(state["players"])
        state["last_event"] = (
            f"所有貓咪都抵達終點！{ '、'.join(state['winners']) }" +
            (" 並列冠軍！" if len(state["winners"]) > 1 else " 獲得冠軍！")
        )
        return True
    return False


def advance_turn(state: dict[str, Any]) -> None:
    """Advance to the next cat that has not reached the finish."""
    if finish_game_if_ready(state):
        return
    players = state["players"]
    old_index = state["current_index"]
    next_index = old_index
    for _ in range(len(players)):
        next_index = (next_index + 1) % len(players)
        if not players[next_index]["finished"]:
            break
    if next_index <= old_index:
        state["round"] += 1
    state["current_index"] = next_index
    state["phase"] = "ready"
    state["pending_dessert"] = None
    state["pending_alarm"] = []


def resolve_alarm_trigger(state: dict[str, Any]) -> list[dict[str, Any]]:
    """Apply alarm immediately to exposed players without a hide card;
    return the ordered list of players who can choose to hide.
    """
    pending = []
    messages = []
    for player in state["players"]:
        if 1 <= player["pos"] <= 8:
            if player["hide_cards"] > 0:
                pending.append({"player_id": player["id"], "player_name": player["name"]})
            else:
                lost = apply_alarm_penalty(player)
                messages.append(f"{player['name']} 沒有躲藏卡，被抓包扣除 {lost:g} 分。")
    state["history"].extend(messages)
    return pending


def public_state(state: dict[str, Any]) -> dict[str, Any]:
    """Return JSON-safe state for the browser; hide internal-only details."""
    return {
        "board": state["board"],
        "players": state["players"],
        "current_player": current_player(state),
        "current_index": state["current_index"],
        "round": state["round"],
        "phase": state["phase"],
        "pending_dessert": state["pending_dessert"],
        "pending_alarm": state["pending_alarm"],
        "last_roll": state["last_roll"],
        "last_event": state["last_event"],
        "game_over": state["game_over"],
        "winners": state["winners"],
        "history": state["history"][-30:],
    }
