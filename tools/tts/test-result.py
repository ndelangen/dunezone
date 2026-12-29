"""Exercise the compiled Mentat Pause using the offline table from test.py."""

import json
import math
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, to_python


FIXTURE = """
MoveClock.restore()
function phase(step)
    play.phaseStep = step
    Order.phase(play)
    Result.phase(play)
    flush()
end
function track()
    play.map = spawnObjectData({data={Name="BlockSquare", GMNotes="dz:map"}}).getGUID()
    play.storm = 5
    Phase.start(play)
    flush()
end
function prepare(count, save)
    play = save and JSON.decode(save) or {count=count, order={}, phases={
        {id="battle", label="Battle", symbol="/vector/icon/combat.svg"},
        {id="mentat-pause", before="mentat-pause", label="Vote", symbol="/vector/icon/balance.svg"},
        {id="mentat-pause", label="Mentat Pause", symbol="/vector/icon/mentat.svg"}
    }}
    state.play = play
    for i=1,play.count do
        seats[i] = available[i]
        Player[seats[i]].seated = true
        if not save then
            play.order[i] = {seat=i, name=seats[i].." house", color="#C27E25",
                token="/published/faction-tokens/"..i.."/token.jpg"}
        end
    end
    phase(play.phaseStep or 2)
end
function printToAll(text) notice = text end
function imitate(tag)
    local p = find("dz:result:coin").getPosition()
    local o = spawnObjectData({data={GMNotes=tag, Name="Custom_Tile",
        Transform={posX=p.x,posY=1,posZ=p.z}}})
    local accepted = Result.drop(o, play, "White")
    o.destruct()
    return accepted
end
"""


class ResultTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))
        cls.script = save["LuaScript"] + FIXTURE

    def setUp(self):
        lua = LuaRuntime()
        self.lua = lua
        self.game = game = lua.globals()
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        lua.execute(TABLE)
        lua.execute(self.script)
        game.prepare(3)
        self.coin = game.find("dz:result:coin")

    def reload(self):
        saved = self.game.onSave()
        count = len(self.game.getObjects())
        expected = json.loads(saved)
        pending = expected.pop("ending", {}).get("seats", [])
        self.lua.execute(self.script)
        self.game.prepare(None, saved)
        self.assertEqual(len(self.game.getObjects()), count - len(pending))
        self.assertEqual(json.loads(self.game.onSave()), expected)

    def nominate(self, seat, actor="White"):
        game = self.game
        crest = game.find(f"dz:order:{seat}")
        pos = to_python(crest.getPosition())
        game.dropOn(crest, self.coin, actor)
        self.assertEqual(to_python(crest.getPosition()), pos)

    def test_only_the_standard_pause(self):
        game = self.game
        game.phase(0)
        self.assertTrue(self.coin.isDestroyed())
        game.phase(1)
        self.assertFalse(any(o.getGMNotes().startswith("dz:result:") for o in game.getObjects().values()))
        game.phase(2)
        coin = game.find("dz:result:coin")
        relief = coin.getAttachments()[1]
        self.assertEqual(relief.url.split("?")[0], "https://dune.zone/obj/icon/wreath.obj")
        self.assertFalse(game.tryObjectEnterContainer(None, coin))
        game.flip(coin)
        self.assertEqual(game.play.result.kind, "none")
        game.flip(coin)
        game.phase(3)
        self.assertIsNone(game.play.result)
        self.assertTrue(coin.isDestroyed())

    def test_one_winner_and_resume(self):
        game = self.game
        game.flip(game.find("dz:order:1"))
        self.nominate(2)
        self.assertEqual(to_python(game.play.turns.done), [1])
        self.reload()
        self.assertIsNone(game.play.ending)
        self.nominate(2)
        game.flip(self.coin)
        self.assertEqual(game.play.result.kind, "faction")
        self.assertIn("Red house won.", game.notice)
        self.reload()
        game.rotate(self.coin, 0, True, "Orange")
        self.assertIsNone(game.play.result)
        self.assertEqual(len(game.play.turns.done), 0)
        self.assertEqual(game.play.phaseStep, 2)

    def test_guest_can_ready_another_faction_and_undo_after_reload(self):
        game = self.game
        red = game.find("dz:order:2")
        game.rotate(red, 0, True, "Orange")
        self.assertEqual(to_python(game.play.turns.done), [2])
        self.assertTrue(red.is_face_down)
        self.assertFalse(game.find("dz:order:3").is_face_down)
        self.assertIsNone(game.play.ending)
        self.reload()
        game.rotate(red, 0, True, "White")
        self.assertFalse(red.is_face_down)
        self.assertEqual(len(game.play.turns.done), 0)

    def test_extra_vote_uses_the_crest_even_when_its_player_is_away(self):
        game = self.game
        # Red sits in seat two but goes first in storm order.
        order = game.play.order
        order[1], order[2] = order[2], order[1]
        game.play.phases[2].allPlayersMustBeReady = True
        game.phase(1)
        game.Player.Red.seated = False
        red = game.find("dz:order:2")
        game.rotate(red, 0, True, "Orange")
        self.assertEqual(to_python(game.play.turns.done), [1])
        self.assertTrue(red.is_face_down)

    def test_an_unseated_color_cannot_change_a_ready_vote(self):
        game = self.game
        red = game.find("dz:order:2")
        game.rotate(red, 0, True, "Blue")
        self.assertFalse(red.is_face_down)
        self.assertEqual(len(game.play.turns.done), 0)

    def test_order_crests_stay_parked_across_reload_and_return_for_the_next_vote(self):
        game = self.game
        crests = [game.find(f"dz:order:{i}") for i in (1, 2, 3)]
        game.Time = self.lua.table(time=0)
        crests[0].isSmoothMoving = lambda: False
        for _ in range(3):
            # Leave the phase before the flipped crest's return callback runs.
            game.flip(crests[0], 16)
            self.assertTrue(crests[0].getLock())
            game.phase(0)
            for crest in crests:
                self.assertTrue(crest.getLock())
                self.assertFalse(crest.interactable)
            self.reload()
            for crest in crests:
                self.assertTrue(crest.getLock())
                self.assertFalse(crest.interactable)
                self.assertIn("White", crest.hidden.values())
            game.phase(2)
            for seat, crest in enumerate(crests, 1):
                self.assertEqual(game.find(f"dz:order:{seat}").getGUID(), crest.getGUID())
                self.assertFalse(crest.getLock())
                self.assertTrue(crest.interactable)
                self.assertFalse(crest.is_face_down)
                self.assertEqual(len(crest.hidden), 0)

    def test_advancing_mid_resume_clears_the_wreath(self):
        game = self.game
        self.nominate(1)
        game.flip(self.coin)
        self.assertEqual(game.play.result.kind, "faction")
        game.flip(self.coin, 1)
        game.phase(3)
        self.assertIsNone(game.play.result)
        game.phase(5)
        self.assertNotEqual(game.find("dz:result:coin").getGUID(), self.coin.getGUID())
        self.assertIsNone(game.play.ending)
        self.assertFalse(any(o.getGMNotes() == "dz:result:1" for o in game.getObjects().values()))

    def test_alliance_and_manual_corrections(self):
        game = self.game
        for seat in (2, 1, 3, 1):
            self.nominate(seat)
        self.assertEqual(to_python(game.play.ending.seats), [2, 1, 3])
        miniature = game.find("dz:result:1")
        self.assertFalse(game.tryObjectEnterContainer(None, miniature))
        game.dropOn(miniature, self.coin)
        self.assertTrue(miniature.isDestroyed())
        game.flip(self.coin)
        self.assertEqual(game.play.result.kind, "alliance")
        self.assertIn("Red house and Orange house won as an alliance.", game.notice)
        game.flip(self.coin)
        self.nominate(1)
        game.turn(self.coin, 15)
        self.assertIsNone(game.play.ending)
        game.flip(self.coin)
        self.assertEqual(game.play.result.kind, "none")
        game.flip(self.coin)
        self.assertIsNone(game.play.result)

    def test_ignore_unrelated_drops_and_respect_the_declarer(self):
        game = self.game
        self.assertFalse(game.imitate("dz:faction:2"))
        self.assertFalse(game.imitate("dz:order:2"))
        game.dropOn(game.find("dz:order:1"), game.find("dz:order:2"))
        self.assertIsNone(game.play.ending)
        self.nominate(1, "Blue")
        self.assertIsNone(game.play.ending)
        self.nominate(2)
        self.nominate(1, "Red")
        game.rotate(self.coin, 0, True, "Red")
        self.assertIsNone(game.play.result)
        self.assertEqual(to_python(game.play.ending.seats), [2])

    def test_declared_result_blocks_the_phase_track_until_resume(self):
        game = self.game
        game.track()
        pause, battle = game.find("dz:phase:3"), game.find("dz:phase:1")

        def all_ready():
            for seat, color in enumerate(("White", "Red", "Orange"), 1):
                game.rotate(game.find(f"dz:order:{seat}"), 0, True, color)
            self.assertEqual(len(game.play.turns.done), 3)

        all_ready()
        next_phase = pause.menu["Start turn 2"]
        previous_phase = pause.menu["Previous phase"]
        self.nominate(1)
        game.flip(self.coin)
        self.assertIn("Victory", game.find("dz:phase:title").data.Text.Text)
        self.assertIsNone(game.play.turns)
        # With every crest ready, only the declared result can block these actions.
        for action in (next_phase, previous_phase):
            action("White")
            game.flush(30)
            self.assertEqual(game.play.phaseStep, 2)
        self.assertEqual(game.play.result.kind, "faction")
        self.assertTrue(pause.getLock())
        self.assertTrue(battle.getLock())
        game.flip(self.coin)
        self.assertIsNone(game.play.result)
        self.assertIn("Mentat Pause", game.find("dz:phase:title").data.Text.Text)
        self.assertFalse(pause.getLock())
        all_ready()
        pause.menu["Start turn 2"]("White")
        game.flush()
        self.assertEqual(game.play.phaseStep, 3)
        self.assertFalse(battle.getLock())
        self.assertTrue(pause.getLock())
        self.assertTrue(self.coin.isDestroyed())

    def test_wreath_must_be_released_in_public_to_declare(self):
        game = self.game
        self.nominate(1)
        self.coin.held_by_color = "White"
        game.flip(self.coin)
        self.assertIsNone(game.play.result)
        self.coin.held_by_color = None
        self.coin.setPosition(self.lua.table(0, 1, -32))
        game.flip(self.coin)
        self.assertIsNone(game.play.result)
        game.onObjectDrop("White", self.coin)
        game.flush()
        # Moving a private zone over the wreath leaves it at its usual coordinates.
        shield = game.spawnObjectData(self.lua.table_from(
            dict(data=dict(Name="FogOfWarTrigger", GMNotes="dz:private", FogColor="White")), recursive=True,
        ))
        self.coin.zones = self.lua.table(shield)
        game.flip(self.coin)
        self.assertIsNone(game.play.result)
        self.assertEqual(to_python(game.play.ending.seats), [1])
        self.coin.zones = self.lua.table()
        game.onObjectDrop("White", self.coin)
        game.flush()
        game.flip(self.coin)
        self.assertEqual(game.play.result.kind, "faction")

    def test_destroying_the_wreath_does_not_strand_the_table(self):
        game = self.game
        self.nominate(2)
        game.flip(self.coin)
        self.coin.destruct()
        game.flush()
        self.assertEqual(game.play.result.kind, "faction")
        restored = game.find("dz:result:coin")
        self.assertNotEqual(restored.getGUID(), self.coin.getGUID())
        game.flip(restored)
        self.assertIsNone(game.play.result)
        self.assertIsNotNone(game.find("dz:order:1"))

    def test_seat_change_only_withdraws_an_unfinished_declaration(self):
        game = self.game
        self.nominate(2)
        miniature = game.find("dz:result:2")
        game.Player.Orange.seated = False
        game.onPlayerChangeColor("Grey")
        game.flush()
        self.assertEqual(to_python(game.play.ending.seats), [2])
        game.onPlayerChangeColor("Grey")
        # TTS can report the new color a frame before it updates the old seat.
        game.Player.White.seated = False
        game.flush()
        self.assertIsNone(game.play.ending)
        self.assertTrue(miniature.isDestroyed())
        self.nominate(1, "Red")
        game.rotate(self.coin, 0, True, "Red")
        declared = to_python(game.play.result)
        self.assertEqual(declared["by"], "Red")
        game.Player.Red.seated = False
        game.onPlayerChangeColor("Grey")
        game.flush()
        self.assertEqual(to_python(game.play.result), declared)
        self.assertTrue(game.find("dz:result:1").highlighted)

    def test_sixteen_crests_fit_between_the_treachery_bay_and_turn_track(self):
        game = self.game
        game.prepare(16)
        wreath = self.coin.getPosition()
        self.assertGreater(math.hypot(wreath.x, wreath.z), 17.8 + 0.87)
        for count in range(1, 17):
            self.nominate(count)
            points = []
            width = 1.24 if count <= 2 else 0.84
            for seat in range(1, count + 1):
                p = game.find(f"dz:result:{seat}").getPosition()
                self.assertLess(p.x, wreath.x)
                self.assertGreater(math.hypot(p.x - wreath.x, p.z - wreath.z), 0.87 + width / 2)
                self.assertTrue(17.8 + width / 2 < math.hypot(p.x, p.z) < 21.3 - width / 2)
                self.assertGreater(p.z, 6.5 + width / 2)
                for x, z in points:
                    self.assertGreater(math.hypot(p.x - x, p.z - z), width)
                points.append((p.x, p.z))
        self.reload()
        game.phase(3)
        self.assertIsNone(game.play.ending)
        self.assertFalse(any(o.getGMNotes().startswith("dz:result:") for o in game.getObjects().values()))


if __name__ == "__main__":
    unittest.main()
