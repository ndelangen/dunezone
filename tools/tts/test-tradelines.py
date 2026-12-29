"""Exercise the Trade line Game Key against the compiled TTS save."""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, pick_factions, responses, start_draft, to_python


POINTERS = """
Time = setmetatable({}, {__index = function(_, key) if key == "time" then return now / 60 end end})
function addHotkey(label, callback, keyUp)
    if label == "Trade line" then assert(keyUp); trade = callback end
end
function stringColorToRGB(color) return {r=1, g=color == "White" and 1 or 0, b=0} end
for color, p in pairs(Player) do
    if type(p) == "table" then
        p.getPointerPosition = function() return p.pointer end
        p.lookAt = function() end
        p.changeColor = function(destination)
            local to = Player[destination]
            assert(p.seated and not to.seated)
            p.seated, to.seated = false, true
            p.steam_id, to.steam_id = nil, p.steam_id
            p.host, to.host = false, p.host
            onPlayerChangeColor(destination)
            return true
        end
    end
end
Player.White.steam_id = "private-host"
Player.Red.seated, Player.Red.steam_id = true, "private-guest"
"""


class TradeLines(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        cls.save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))

    def deal(self, change_colors=False, count=2, wait=True):
        lua = self.lua = LuaRuntime()
        game = self.game = lua.globals()
        fixtures = responses()
        rows = fixtures["rulesets/r"]["factions"]
        rows[2:] = []
        if change_colors:
            rows[0]["preferredColors"], rows[1]["preferredColors"] = ["Red"], ["White"]
        for i in range(2, count):
            name = chr(97 + i)
            rows.append(dict(rows[0], id=name * 32, name=name, familyId=name, slug=name))
        game.fetch = lambda key: json.dumps(fixtures[key])
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        lua.execute(TABLE + POINTERS)
        for data in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from(dict(data=data), recursive=True))
        lua.execute(self.save["LuaScript"])
        game.onLoad(json.dumps(dict(stage="draft", count=count, rule="kiss")))
        game.flush()
        self.assertIsNotNone(game.trade)
        pick_factions(game, count)
        start_draft(game, duration=None if wait else 0)
        self.before = self.picks()
        return game

    def state(self):
        saved = self.game.onSave()
        self.assertNotIn("private-", saved)
        return json.loads(saved)

    def picks(self):
        return [p["id"] for p in self.state()["picks"]]

    def piece(self, key):
        return self.game.find("dz:swap:" + key)

    def strokes(self):
        return [line for line in self.piece("lines").getVectorLines().values() if line.thickness == 0.13]

    def aim(self, color, key):
        piece = self.piece(key)
        self.game.Player[color].pointer = piece.getPosition()
        return piece

    def press(self, color, key):
        piece = self.aim(color, key)
        self.game.trade(color, piece, piece.getPosition(), False)

    def release(self, *colors):
        for color in colors:
            self.game.trade(color, None, None, True)

    def pair(self, prefix="target", seats=(1, 2)):
        names = self.state()["seats"]
        for i in seats:
            self.press(names[i-1], f"{prefix}:{i}")
        for i, j in zip(seats, reversed(seats)):
            self.aim(names[i-1], f"{prefix}:{j}")

    def test_two_visible_lines_trade_once_even_across_a_color_change(self):
        game = self.deal(change_colors=True)
        colors = self.state()["seats"]
        first = self.piece("crest:1")
        self.pair()
        game.flush(26)
        lines = self.strokes()
        self.assertEqual(len(lines), 2)
        self.assertEqual({line.color.g for line in lines}, {0, 1})
        self.assertAlmostEqual(abs(lines[0].points[1][1] - lines[1].points[2][1]), 0.2)
        self.assertEqual(self.picks(), self.before)
        game.flush(36)
        self.assertFalse(self.strokes())
        self.assertEqual(self.piece("crest:2").getGUID(), first.getGUID())
        self.assertEqual(self.state()["seats"], colors[::-1])
        self.assertEqual(game.Player[colors[1]].steam_id, "private-host")
        self.release(*colors)
        game.onPlayerChangeColor(colors[1])
        game.flush()
        self.assertEqual(self.picks(), self.before[::-1])
        self.assertFalse(self.state()["offers"])

    def test_tapping_crossing_or_moving_off_a_crest_leaves_no_offer(self):
        game = self.deal()
        self.pair()
        self.release("Red")
        game.flush(60)
        self.assertEqual(len(self.strokes()), 1)
        self.press("Red", "target:2")
        self.aim("Red", "target:1")
        game.flush(25)
        self.aim("White", "start")
        game.flush(9)
        self.aim("White", "target:2")
        game.flush(25)
        self.assertEqual(len(self.strokes()), 2)
        self.release("White", "Red")
        self.assertFalse(self.strokes())
        game.flush()
        self.assertEqual(self.picks(), self.before)
        self.assertFalse(self.state()["offers"])

    def test_helpers_can_draw_both_sides_of_a_trade_for_other_seats(self):
        game = self.deal(count=4)
        self.press("White", "target:3")
        self.press("Red", "crest:4")
        self.aim("White", "target:4")
        self.aim("Red", "target:3")
        game.flush(60)
        self.assertEqual(self.picks(), self.before[:2] + self.before[2:][::-1])
        self.assertFalse(self.strokes())

    def test_missing_pointer_cannot_complete_a_trade(self):
        game = self.deal()
        self.press("White", "target:2")
        self.press("Red", "start")
        self.press("Blue", "crest:2")
        game.flush(8)
        self.assertFalse(self.strokes())
        game.Player.Red.seated = False
        game.onPlayerChangeColor("Grey")
        self.pair()
        game.flush(60)
        self.assertEqual(len(self.strokes()), 1)
        game.flush()
        self.assertFalse(self.strokes())
        self.assertEqual(self.picks(), self.before)

    def test_replacing_a_player_or_changing_color_cancels_both_lines(self):
        game = self.deal()
        self.pair("crest")
        game.flush(30)
        game.Player.Red.steam_id = "private-replacement"
        game.flush(20)
        self.assertFalse(self.strokes())
        self.pair("crest")
        game.flush(30)
        game.onPlayerChangeColor("Red")
        self.assertFalse(self.strokes())
        game.flush()
        self.assertEqual(self.picks(), self.before)
        self.pair()
        game.flush(20)
        game.onPlayerDisconnect(game.Player.Red)
        game.flush(30)
        self.assertFalse(self.strokes())
        self.assertEqual(self.picks(), self.before)

    def test_independent_pairs_can_trade_on_the_same_table(self):
        game = self.deal(count=4)
        for color in self.state()["seats"][2:]:
            game.Player[color].seated = True
            game.onPlayerChangeColor(color)
        self.pair("target")
        self.pair("crest", (3, 4))
        game.flush(24)
        self.assertEqual(len(self.strokes()), 4)
        game.flush(36)
        self.assertFalse(self.strokes())
        self.assertEqual(self.picks(), self.before[:2][::-1] + self.before[2:][::-1])

    def test_ready_or_held_crest_cannot_be_traded(self):
        game = self.deal()
        self.pair()
        game.flush(21)
        game.rotate(self.piece("crest:2"), 0, True, "Red", 0)
        game.flush(40)
        self.assertEqual(len(self.strokes()), 1)
        self.release("White", "Red")
        game.rotate(self.piece("crest:2"), 0, True, "Red")
        self.pair()
        game.flush(27)
        self.piece("crest:1").held_by_color = "White"
        game.flush(15)
        self.assertEqual(len(self.strokes()), 1)
        self.assertEqual(self.picks(), self.before)

    def test_physically_accepted_offer_clears_the_lines(self):
        game = self.deal()
        for seat in (1, 2):
            self.assertTrue(self.piece(f"crest:{seat}").measure_movement)
        game.dropOn(self.piece("crest:1"), self.piece("target:2"))
        offer = self.piece("offer:1:2")
        self.assertTrue(offer.measure_movement)
        self.pair()
        game.flush(26)
        game.rotate(offer, 0, True, "Red")
        self.assertFalse(self.strokes())
        self.assertEqual(self.picks(), self.before[::-1])

    def test_reload_and_redraft_leave_no_pending_lines(self):
        game = self.deal()
        self.pair()
        game.flush(24)
        saved = game.onSave()
        game.discardCallbacks()
        self.lua.execute(self.save["LuaScript"])
        game.onLoad(saved)
        game.flush()
        self.assertFalse(self.strokes())
        self.assertEqual(self.picks(), self.before)
        self.pair()
        game.flush(24)
        game.flip(self.piece("redraft"), 0)
        game.flip(self.piece("redraft"), 0)
        game.flush()
        self.assertEqual(self.state()["stage"], "draft")
        self.assertFalse(any(o.getGMNotes().startswith("dz:swap:") for o in game.getObjects().values()))

    def test_full_table_waits_until_all_crests_land(self):
        game = self.deal(count=16, wait=False)
        self.pair()
        game.flush()
        self.assertEqual(self.picks(), self.before)
        self.pair("crest")
        game.flush(60)
        self.assertEqual(self.picks(), self.before[:2][::-1] + self.before[2:])


if __name__ == "__main__":
    unittest.main()
