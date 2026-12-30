"""Use the public battle pieces through the native pickup veto."""

import unittest
from importlib import import_module
from xml.etree import ElementTree


stage = import_module("test-battle-stage")


class BattleClickTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        stage.BattleStageTest.setUpClass()

    def setUp(self):
        self.battle = stage.BattleStageTest()
        self.battle.setUp()
        self.game = self.battle.game
        self.lua = self.battle.table.lua
        self.game.Player.Action = self.lua.table(PickUp=8, FlipOver=5)

    def control(self, key):
        return self.game.find("dz:battle:" + key)

    def press(self, *targets, color="White"):
        allowed = self.game.onPlayerAction(self.game.Player[color], 8, self.lua.table(*targets))
        self.assertFalse(allowed)
        self.game.flush()

    def click(self, key, color="White"):
        piece = self.control(key)
        self.assertTrue(piece.interactable)
        self.assertFalse(piece.data.DragSelectable)
        self.assertIn("Click", piece.data.Description)
        self.assertFalse(piece.xml)
        pose = dict(piece.getPosition()), dict(piece.getRotation())
        self.press(piece, color=color)
        if not piece.isDestroyed():
            self.assertEqual(pose, (dict(piece.getPosition()), dict(piece.getRotation())))

    def ready(self, wheel, color="White"):
        root = ElementTree.fromstring(f"<root>{wheel.xml}</root>")
        button = root.find('Text[@onClick="Global/lockBattlePlan"]')
        self.assertIsNotNone(button)
        self.assertEqual(button.text, "Ready battleplan")
        self.game.lockBattlePlan(self.game.Player[color], "-1", button.get("id"))
        self.game.flush()

    def test_from_claim_to_agreement_using_clicks_only(self):
        self.game.Player.Red.lookAt = lambda view: None
        self.battle.mark()
        self.assertNotIn("Ready battleplan", self.battle.white.xml or "")
        self.click("left")
        self.click("right", "Red")
        self.click("plan")
        self.ready(self.battle.white)
        self.assertTrue(self.battle.sides()["left"]["ready"])
        self.ready(self.battle.red, color="Red")
        self.assertEqual(self.battle.state()["battle"]["stage"], "revealed")
        self.click("right")
        self.assertEqual(self.battle.sides()["left"]["choice"], "right")
        self.click("right", "Red")
        self.battle.result("right")

    def test_cancel_before_and_after_claim(self):
        self.battle.mark()
        self.click("control")
        self.assertNotIn("battle", self.battle.state())
        self.battle.claim()
        self.click("control", "Red")
        self.assertNotIn("battle", self.battle.state())
        self.assertFalse(self.battle.state().get("battleResults"))

    def test_interrupted_reveal_restores_click_to_ready(self):
        self.battle.prepare()
        card = self.battle.card
        home = card.getPosition()
        card.setPosition(self.lua.table(0, 1, 0))
        self.game.flush()
        self.assertEqual(self.battle.state()["battle"]["stage"], "preparing")
        card.setPosition(self.lua.table(home.x, home.y, home.z))
        self.ready(self.battle.white)
        self.assertTrue(self.battle.sides()["left"]["ready"])

    def test_votes_and_resolve_use_the_acting_players_color(self):
        self.battle.reveal()
        self.click("none", "Red")
        self.assertEqual(self.battle.sides()["right"]["choice"], "none")
        self.click("left", "Red")
        self.assertEqual(self.battle.sides()["right"]["choice"], "left")
        self.assertNotIn("choice", self.battle.sides()["left"])
        self.click("control")
        self.battle.result("left")

    def test_group_drag_and_forced_pickup_cannot_choose_or_resolve(self):
        self.battle.reveal()
        crest = self.battle.table.crest
        for key in ("left", "right", "none", "control"):
            part = self.control(key)
            self.press(part, crest)
            self.press(crest, part)
            released = []
            part.drop = lambda: released.append(True)
            self.game.onObjectPickUp("White", part)
            self.assertEqual(released, [True])
            self.assertNotIn("choice", self.battle.sides()["left"])
        self.click("right")
        self.click("left", "Red")
        self.click("control", "Red")
        self.battle.result("none")

    def test_helper_can_ready_or_reopen_either_crest_without_visiting_the_private_plan(self):
        self.battle.claim()
        self.game.Player.Orange.seated = True
        self.battle.add_card()
        for color in ("White", "Red", "Orange"):
            self.game.Player[color].lookAt = lambda view: self.fail("A helper moved a camera")
        for key in ("left", "right"):
            self.click(key, "Orange")
            self.assertTrue(self.battle.sides()[key]["ready"])
            self.click(key, "Orange")
            self.assertFalse(self.battle.sides()[key]["ready"])
        self.click("plan", "Orange")
        self.battle.assert_private_card()
        self.click("control", "Orange")
        self.assertNotIn("battle", self.battle.state())

    def test_helper_can_call_and_resolve_without_casting_a_vote_for_either_side(self):
        self.battle.reveal()
        self.game.Player.Orange.seated = True
        self.click("left", "Orange")
        for side in self.battle.sides().values():
            self.assertNotIn("choice", side)
        self.assertIn("Left side won", self.control("waiting").data.Text.Text)
        self.click("control", "Orange")
        self.battle.result("left")

    def test_failed_public_ready_notifies_the_helper_who_clicked_or_flipped(self):
        self.battle.claim()
        self.battle.white.zones = self.lua.table()
        self.game.Player.Orange.seated = True
        messages = []
        self.game.printToColor = lambda text, color: messages.append((text, color))
        self.click("left", "Orange")
        self.battle.flip("left", "Red")
        self.assertEqual([color for _, color in messages], ["Orange", "Red"])
        for text, _ in messages:
            self.assertIn("wheel", text)
        self.assertFalse(self.battle.sides()["left"]["ready"])

    def test_new_combatant_call_supersedes_a_pending_table_call(self):
        self.battle.reveal()
        self.game.Player.Orange.seated = True
        self.click("none", "Orange")
        self.click("right", "Red")
        self.assertEqual(self.battle.sides()["right"]["choice"], "right")
        self.click("control", "Orange")
        self.battle.result("right")


if __name__ == "__main__":
    unittest.main()
