"""Check when the last movement or battle turn advances the phase."""

import unittest
from importlib import import_module
from xml.etree import ElementTree


battle_stage = import_module("test-battle-stage")


class PhaseCompletionTest(unittest.TestCase):
    """Run the full phase change, including the two players' wheels and combat controls."""

    @classmethod
    def setUpClass(cls):
        battle_stage.BattleStageTest.setUpClass()

    def setUp(self):
        self.stage = battle_stage.BattleStageTest()
        self.stage.setUp()
        self.game = self.stage.game
        self.crests = [self.game.find(f"dz:faction:{seat}") for seat in (1, 2)]

    def tick(self, frames=20, delta=1 / 60):
        self.game.Time = self.stage.table.lua.table(delta_time=delta)
        for _ in range(frames):
            self.game.onUpdate()
            self.game.flush(1)
        self.game.Time = None

    def start_movement(self):
        play = self.stage.state()
        play["phaseStep"] -= 1
        del play["turns"]
        red = self.crests[1]
        red.setRotation(self.stage.table.lua.table(0, red.getRotation().y, 180))
        self.stage.table.load(play)
        self.assertTrue(self.stage.state()["turns"]["faces"]["2"])

    def pass_both(self):
        self.game.flip(self.crests[0])
        self.game.rotate(self.crests[1], 0, True, "Red")

    def assert_advanced_to(self, step):
        self.tick()
        self.assertEqual(self.stage.state()["phaseStep"], step)
        self.game.flush()
        self.tick(60)
        play = self.stage.state()
        self.assertEqual(play["phaseStep"], step)
        self.assertFalse(self.game.find(f"dz:phase:{step + 1}").getLock())
        self.assertFalse(any(crest.is_face_down for crest in self.crests))
        self.assertFalse(self.stage.pieces("dz:movement:rim"))
        if step == self.stage.step:
            self.assertTrue(play["turns"]["battle"])
            self.assertFalse(play["turns"]["done"])
            self.assertEqual(len(self.stage.pieces("dz:beacon")), 1)
        else:
            self.assertNotIn("battle", play)
            self.assertFalse(self.stage.pieces("dz:beacon"))
            self.assertFalse(self.stage.pieces("dz:battleTurn:rim"))
            self.assertFalse(self.stage.pieces("dz:battleTurn:active"))

    def test_passing_all_crests_advances_each_phase_once_and_clears_old_bidding_marks(self):
        self.start_movement()
        self.pass_both()
        self.assert_advanced_to(self.stage.step)
        self.pass_both()
        self.assert_advanced_to(self.stage.step + 1)

    def test_last_movement_timeout_also_starts_battle(self):
        self.start_movement()
        self.game.flip(self.crests[0])
        self.tick(180 * 4 - 1, 0.25)
        self.assertEqual(self.stage.state()["phaseStep"], self.stage.step - 1)
        self.assertFalse(self.crests[1].is_face_down)
        self.tick(1, 0.25)
        self.assert_advanced_to(self.stage.step)

    def test_quick_undo_cancels_the_pending_phase_change(self):
        self.pass_both()
        self.tick(8)
        self.game.flip(self.crests[0])
        self.tick(60)
        self.assertEqual(self.stage.state()["phaseStep"], self.stage.step)
        self.assertEqual(self.stage.state()["turns"]["done"], [2])
        self.game.flip(self.crests[0])
        self.assert_advanced_to(self.stage.step + 1)

    def test_reset_waits_until_a_player_releases_a_held_crest(self):
        self.pass_both()
        red = self.crests[1]
        red.held_by_color = "Red"
        red.setPosition(self.stage.table.lua.table(0, 3, 0))
        self.tick(60)
        self.assertEqual(red.getPosition().y, 3)
        self.assertEqual(self.stage.state()["phaseStep"], self.stage.step)
        red.held_by_color = ""
        self.game.onObjectDrop("Red", red)
        self.game.flush()
        self.assert_advanced_to(self.stage.step + 1)

    def test_load_with_all_battle_turns_finished_advances_once(self):
        saved = self.stage.state()
        saved["turns"]["done"] = [1, 2]
        saved["turns"]["faces"]["2"] = True
        self.stage.table.load(saved)
        self.assert_advanced_to(self.stage.step + 1)

    def test_completed_turns_wait_for_the_map_to_finish_restoring(self):
        self.pass_both()
        saved = self.game.onSave()
        table = self.stage.table
        layout = table.lua.execute(table.save["LuaScript"] + "\nreturn Layout")
        pending = []
        layout.restoreBase = lambda play, ready: pending.append(ready)
        self.game.onLoad(saved)
        self.tick(60)
        self.assertEqual(self.stage.state()["phaseStep"], self.stage.step)
        self.assertTrue(all(crest.is_face_down for crest in self.crests))
        ready, = pending
        ready()
        self.game.flush()
        self.assert_advanced_to(self.stage.step + 1)

    def test_reset_waits_for_a_missing_crest_and_turns_its_replacement_face_up(self):
        self.pass_both()
        red = self.crests[1]
        red.held_by_color = "Red"
        self.tick(30)
        data = red.getData()
        red.destruct()
        self.tick(30)
        self.assertEqual(self.stage.state()["phaseStep"], self.stage.step)
        replacement = self.game.spawnObjectData(self.stage.table.lua.table(data=data))
        self.assertTrue(replacement.is_face_down)
        self.crests[1] = replacement
        replacement.loading_custom = True
        self.tick(30)
        self.assertEqual(self.stage.state()["phaseStep"], self.stage.step)
        replacement.loading_custom = False
        self.assert_advanced_to(self.stage.step + 1)

    def test_last_flip_waits_for_a_carried_beacon_and_the_battle_it_opens(self):
        self.game.flip(self.crests[0])
        beacon = self.game.find("dz:beacon")
        beacon.held_by_color = "White"
        self.game.onObjectPickUp("White", beacon)
        beacon.setPosition(self.stage.table.lua.table(0, 1, 0))
        self.game.rotate(self.crests[1], 0, True, "Red")
        self.tick(60)
        self.assertEqual(self.stage.state()["phaseStep"], self.stage.step)
        self.assertFalse(beacon.isDestroyed())
        beacon.held_by_color = ""
        self.game.onObjectDrop("White", beacon)
        self.game.flush()
        self.tick(60)
        self.assertEqual(self.stage.state()["battle"]["name"], "Hill")
        self.stage.flip("control")
        self.assert_advanced_to(self.stage.step + 1)

    def test_completed_turns_wait_for_the_standalone_bidder_to_close(self):
        self.game.find("dz:items:1").menu["Open bidder"]("White")
        self.game.flush()
        self.pass_both()
        self.tick(60)
        self.assertEqual(self.stage.state()["phaseStep"], self.stage.step)
        self.assertEqual(self.stage.state()["turns"]["done"], [1, 2])
        face = self.game.find("dz:auction:face")
        controls = ElementTree.fromstring(f"<root>{face.xml}</root>")
        close, = [node for node in controls.iter()
                  if node.text == "Close" and node.get("onClick") == "Global/bidChoice"]
        self.game.bidChoice(self.game.Player.White, "-1", close.get("id"))
        self.game.flush()
        self.assert_advanced_to(self.stage.step + 1)

    def test_finished_turns_wait_for_cancellation(self):
        self.stage.mark()
        self.pass_both()
        self.tick(60)
        self.assertEqual(self.stage.state()["phaseStep"], self.stage.step)
        self.assertEqual(self.stage.state()["battle"]["stage"], "preparing")
        self.stage.flip("control")
        self.assert_advanced_to(self.stage.step + 1)
        self.assertFalse(self.stage.state().get("battleResults"))

    def test_finished_turns_wait_for_both_votes_before_advancing(self):
        self.stage.reveal()
        self.pass_both()
        self.stage.flip("left", "Red")
        self.tick(60)
        self.assertEqual(self.stage.state()["phaseStep"], self.stage.step)
        self.assertEqual(self.stage.state()["battle"]["stage"], "revealed")
        self.stage.flip("left")
        self.assert_advanced_to(self.stage.step + 1)
        self.assertEqual([r["outcome"] for r in self.stage.state()["battleResults"]], ["left"])


if __name__ == "__main__":
    unittest.main()
