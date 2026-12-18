import unittest
from unittest.mock import patch

try:
    import app as flask_app
    HAS_FLASK = True
except ModuleNotFoundError:
    flask_app = None
    HAS_FLASK = False

from game_logic import (
    apply_alarm_penalty, all_players_finished, find_winners,
    init_board, init_players, move_player, new_game, roll_steps,
)


class GameRulesTests(unittest.TestCase):
    def test_board_has_correct_special_tiles(self):
        board = init_board()
        self.assertEqual(len(board), 16)
        self.assertEqual(board[5]["type"], "box")
        self.assertEqual(board[14]["type"], "box")
        self.assertEqual(board[6]["type"], "alarm")
        self.assertEqual(board[10]["type"], "alarm")
        self.assertEqual(board[4]["score"], 3)
        self.assertEqual(board[7]["score"], 2)

    def test_players_support_two_to_four_distinct_cats(self):
        for names in (["橘橘", "灰灰"], ["橘橘", "灰灰", "花花"], ["橘橘", "灰灰", "花花", "奶油"]):
            players = init_players(list(names))
            self.assertEqual(len(players), len(names))
            self.assertEqual(len({p["color"] for p in players}), len(names))
            for player in players:
                self.assertEqual(player["pos"], 1)
                self.assertEqual(player["take_cards"], 2)
                self.assertEqual(player["hide_cards"], 1)
                self.assertEqual(player["score"], 0.0)

    def test_players_start_with_expected_cards(self):
        players = init_players(["橘橘", "灰灰", "花花"])
        self.assertEqual(len(players), 3)
        for player in players:
            self.assertEqual(player["pos"], 1)
            self.assertEqual(player["take_cards"], 2)
            self.assertEqual(player["hide_cards"], 1)
            self.assertEqual(player["score"], 0.0)

    def test_custom_die_has_only_one_to_three(self):
        with patch("game_logic.random.choice", side_effect=[1, 2, 3, 1, 2, 3]):
            self.assertEqual([roll_steps() for _ in range(6)], [1, 2, 3, 1, 2, 3])

    def test_move_stops_at_finish(self):
        player = {"pos": 14, "finished": False}
        old_pos, new_pos = move_player(player, 3)
        self.assertEqual((old_pos, new_pos), (14, 15))
        self.assertTrue(player["finished"])

    def test_alarm_halves_score_and_returns_lost_amount(self):
        player = {"score": 3.0}
        lost = apply_alarm_penalty(player)
        self.assertEqual(player["score"], 1.5)
        self.assertEqual(lost, 1.5)

    def test_all_players_must_finish(self):
        state = new_game(["A", "B", "C"])
        state["players"][0]["pos"] = 15
        state["players"][1]["pos"] = 15
        self.assertFalse(all_players_finished(state))
        state["players"][2]["pos"] = 15
        self.assertTrue(all_players_finished(state))

    def test_tie_winners(self):
        players = [{"name": "A", "score": 2}, {"name": "B", "score": 3}, {"name": "C", "score": 3}]
        self.assertEqual(find_winners(players), ["B", "C"])


@unittest.skipUnless(HAS_FLASK, "Flask 未安裝；安裝 requirements.txt 後可執行 API 測試")
class ApiTests(unittest.TestCase):
    def setUp(self):
        flask_app.app.config.update(TESTING=True, SECRET_KEY="test-secret")
        self.client = flask_app.app.test_client()

    def test_new_game_and_state(self):
        response = self.client.post("/api/new-game", json={"names": ["橘橘", "灰灰", "花花"]})
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.json["ok"])
        state = self.client.get("/api/state").json
        self.assertTrue(state["started"])
        self.assertEqual(len(state["state"]["players"]), 3)

    def test_reject_wrong_player_count_and_duplicate_names(self):
        self.assertEqual(self.client.post("/api/new-game", json={"names": ["A"]}).status_code, 400)
        self.assertEqual(self.client.post("/api/new-game", json={"names": ["A", "B", "C", "D", "E"]}).status_code, 400)
        self.assertEqual(self.client.post("/api/new-game", json={"names": ["A", "A", "C"]}).status_code, 400)

    def test_new_game_accepts_two_and_four_players(self):
        for names in (["A", "B"], ["A", "B", "C", "D"]):
            response = self.client.post("/api/new-game", json={"names": names})
            self.assertEqual(response.status_code, 200)
            self.assertEqual(len(response.json["state"]["players"]), len(names))

    def test_roll_rejects_when_game_not_started(self):
        self.assertEqual(self.client.post("/api/roll", json={}).status_code, 409)

    def test_dessert_choice_api(self):
        self.client.post("/api/new-game", json={"names": ["A", "B", "C"]})
        with patch("app.roll_steps", return_value=3):
            result = self.client.post("/api/roll", json={}).json
        self.assertEqual(result["state"]["phase"], "dessert_choice")
        result = self.client.post("/api/dessert", json={"take": True}).json
        self.assertEqual(result["state"]["players"][0]["score"], 3.0)
        self.assertEqual(result["state"]["players"][0]["take_cards"], 1)
        self.assertEqual(result["state"]["current_player"]["name"], "B")

    def test_alarm_choice_api(self):
        self.client.post("/api/new-game", json={"names": ["A", "B", "C"]})
        # Put A one space before the alarm; B is also in the alert zone, C is safe.
        with self.client.session_transaction() as sess:
            state = sess["game_state"]
            state["players"][0]["pos"] = 5
            state["players"][0]["score"] = 3.0
            state["players"][1]["pos"] = 4
            state["players"][1]["score"] = 2.0
            state["players"][2]["pos"] = 9
            sess["game_state"] = state
        with patch("app.roll_steps", return_value=1):
            result = self.client.post("/api/roll", json={}).json
        self.assertEqual(result["state"]["phase"], "alarm_choice")
        self.assertEqual(len(result["state"]["pending_alarm"]), 2)
        # A declines: 3 points become 1.5. B uses hide card and keeps score.
        result = self.client.post("/api/alarm/decision", json={"use_hide": False}).json
        self.assertEqual(result["state"]["players"][0]["score"], 1.5)
        self.assertEqual(result["state"]["phase"], "alarm_choice")
        result = self.client.post("/api/alarm/decision", json={"use_hide": True}).json
        self.assertEqual(result["state"]["players"][1]["score"], 2.0)
        self.assertEqual(result["state"]["players"][1]["hide_cards"], 0)
        self.assertEqual(result["state"]["players"][2]["score"], 0.0)
        self.assertEqual(result["state"]["phase"], "ready")


    def _force_state(self, mutate):
        with self.client.session_transaction() as sess:
            state = sess["game_state"]
            mutate(state)
            sess["game_state"] = state

    def test_tie_for_first_is_reported_as_joint_champions(self):
        """V4.0：最後同分最高 → API 回傳多位 winners，且訊息為「並列冠軍」。"""
        self.client.post("/api/new-game", json={"names": ["A", "B", "C"]})
        def setup(state):
            for i, score in ((0, 3.0), (1, 3.0)):
                state["players"][i].update(pos=15, finished=True, score=score)
            state["players"][2].update(pos=14, score=1.0)
            state["current_index"] = 2
        self._force_state(setup)
        with patch("app.roll_steps", return_value=1):
            result = self.client.post("/api/roll", json={}).json
        st = result["state"]
        self.assertTrue(st["game_over"])
        self.assertEqual(st["phase"], "finished")
        self.assertEqual(sorted(st["winners"]), ["A", "B"])
        self.assertIn("並列冠軍", st["last_event"])

    def test_single_winner_is_not_reported_as_tie(self):
        self.client.post("/api/new-game", json={"names": ["A", "B"]})
        def setup(state):
            state["players"][0].update(pos=15, finished=True, score=4.0)
            state["players"][1].update(pos=14, score=1.0)
            state["current_index"] = 1
        self._force_state(setup)
        with patch("app.roll_steps", return_value=2):
            st = self.client.post("/api/roll", json={}).json["state"]
        self.assertEqual(st["winners"], ["A"])
        self.assertNotIn("並列", st["last_event"])

    def test_no_action_after_game_over(self):
        """遊戲結束後不可再擲骰、不可再回應甜點／警報。"""
        self.client.post("/api/new-game", json={"names": ["A", "B"]})
        def setup(state):
            state["players"][0].update(pos=15, finished=True, score=2.0)
            state["players"][1].update(pos=14, score=1.0)
            state["current_index"] = 1
        self._force_state(setup)
        with patch("app.roll_steps", return_value=1):
            self.client.post("/api/roll", json={})
        self.assertEqual(self.client.post("/api/roll", json={}).status_code, 409)
        self.assertEqual(self.client.post("/api/dessert", json={"take": True}).status_code, 409)
        self.assertEqual(self.client.post("/api/alarm/decision", json={"use_hide": True}).status_code, 409)

    def test_finished_player_is_skipped_and_cannot_act(self):
        self.client.post("/api/new-game", json={"names": ["A", "B", "C"]})
        def setup(state):
            state["players"][1].update(pos=15, finished=True)
            state["players"][0].update(pos=11)  # 第 11 格、鯛魚燒；之後換 C，跳過已到終點的 B
        self._force_state(setup)
        with patch("app.roll_steps", return_value=1):
            self.client.post("/api/roll", json={})            # A 走到第 12 格（小魚乾）
        st = self.client.post("/api/dessert", json={"take": False}).json["state"]
        self.assertEqual(st["current_player"]["name"], "C")

    def test_hide_card_in_back_half_is_not_asked_and_back_half_unaffected(self):
        self.client.post("/api/new-game", json={"names": ["A", "B"]})
        def setup(state):
            state["players"][0].update(pos=5, score=3.0)
            state["players"][1].update(pos=9, score=4.0)      # 後半段：不受警報影響、也不會被詢問
        self._force_state(setup)
        with patch("app.roll_steps", return_value=1):
            st = self.client.post("/api/roll", json={}).json["state"]
        self.assertEqual([p["player_id"] for p in st["pending_alarm"]], [0])
        st = self.client.post("/api/alarm/decision", json={"use_hide": False}).json["state"]
        self.assertEqual(st["players"][0]["score"], 1.5)
        self.assertEqual(st["players"][1]["score"], 4.0)


if __name__ == "__main__":
    unittest.main()
