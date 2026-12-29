"""Check owner-only battle previews in the compiled save."""

import unittest
from importlib import import_module
from unittest.mock import patch
from xml.etree import ElementTree


payment = import_module("test-battle-payment")


def fixtures():
    data = payment.responses()
    faction = data["factions/" + "a" * 32]
    names = ("First", "Second", "Reserve")
    faction["data"]["leaders"] = [dict(memberId=name, name=name) for name in names]
    faction["leaders"] = [
        dict(memberId=name, front=f"/published/leaders/{name}/leader.jpg?v=one") for name in names
    ]
    cards = data["assets/deck/treachery"]["members"]
    for name in ("Other", "Third", "Fourth", "Spare"):
        cards.append(dict(cards[0], front=f"/published/cards/test/{name}.jpg"))
    return data


class PlanTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        payment.BattlePaymentTest.setUpClass()

    def start(self, mode="advanced"):
        table = self.table = payment.BattlePaymentTest()
        with patch.object(payment, "responses", return_value=fixtures()):
            game = self.game = table.battle(mode)
        self.lua, self.wheel = table.lua, table.wheel
        table.at_stations()
        self.red = game.find("dz:wheel:Red:" + mode)
        self.wheel.UI.setXml = self.paint
        self.assets = {}
        self.loads = 0
        return game

    def paint(self, xml, assets=None):
        self.wheel.xml = xml
        if assets is not None:
            self.loads += 1
            self.assets = {entry.name: entry.url for entry in assets.values()}
            for name, url in self.assets.items():
                self.assertTrue(name.startswith("planWhite"))
                self.assertIn("/faction-troops/", url)
        for node in self.images():
            self.assertEqual(node.get("visibility"), "White")
            self.assertIn(node.get("image"), self.assets)
            self.assertEqual(node.get("raycastTarget"), "false")
            self.assertIsNone(node.get("onClick"))

    def images(self):
        return ElementTree.fromstring(f"<root>{self.wheel.xml or ''}</root>").findall(".//Image")

    def test_plan_never_paints_cards_or_leaders_over_real_pieces(self):
        game = self.start()
        self.assertNotIn("cards", self.table.state()["previews"])
        deck = game.find("dz:supply:treachery")
        for piece in (deck.takeObject(), game.find("First"), deck.takeObject()):
            piece.zones = self.lua.table(self.table.private)
            game.dropOn(piece, self.wheel)
        self.assertEqual(len(self.table.state()["plans"]["White"]), 3)
        self.assertFalse(self.images())
        self.assertEqual(self.loads, 0)
        self.table.plan()
        self.assertEqual(len(self.images()), 1)
        self.assertEqual(len(self.assets), 1)
        self.assertEqual(self.loads, 1)
        self.assertIn(">2½<", self.wheel.xml)
        self.assertNotIn("First", self.wheel.data.Nickname + self.wheel.data.Description)
        self.assertNotIn("returnPlanPiece", self.wheel.xml)

    def test_troop_images_have_seat_specific_asset_names(self):
        game = self.start()
        red_assets = []
        self.red.UI.setXml = lambda xml, assets=None: red_assets.extend(assets.values() if assets else [])
        self.table.plan()
        game.onObjectNumberTyped(game.find("dz:dial:Red:1"), "Red", 1)
        self.assertEqual(len(red_assets), 1)
        self.assertTrue(red_assets[0].name.startswith("planRed"))
        self.assertNotIn(red_assets[0].name, self.assets)

    def test_ready_click_checks_the_current_private_zone_and_occupant(self):
        stage = import_module("test-battle-stage").BattleStageTest()
        stage.setUp()
        stage.claim()
        stage.table.plan()
        game, wheel = stage.game, stage.white
        ready = ElementTree.fromstring(f"<root>{wheel.xml}</root>").find("Text[@onClick]")
        self.assertEqual(ready.text, "Ready battleplan")
        self.assertLess(float(ready.get("position").split()[1]), -230)
        self.assertEqual(ready.get("visibility"), "White")
        key = ready.get("id")
        private = stage.table.private
        for zones in ((), (private, private), (stage.red.zones[1],)):
            wheel.zones = stage.table.lua.table(*zones)
            game.lockBattlePlan(game.Player.White, "-1", key)
            self.assertFalse(stage.sides()["left"]["ready"])
        wheel.zones = stage.table.lua.table(private)
        game.Player.White.steam_id = "replacement"
        game.lockBattlePlan(game.Player.White, "-1", key)
        self.assertFalse(stage.sides()["left"]["ready"])

    def test_only_the_text_below_the_wheel_commits_without_moving_pieces(self):
        stage = import_module("test-battle-stage").BattleStageTest()
        stage.setUp()
        game, wheel, lua = stage.game, stage.white, stage.table.lua
        game.Player.Action = lua.table_from({"PickUp": 8})
        stage.claim()
        card = stage.add_card()
        knob = game.find("dz:dial:White:1")
        before = [dict(o.getPosition()) for o in (wheel, card, knob)]

        def permits(*objects, color="White"):
            return game.onPlayerAction(game.Player[color], 8, lua.table(*objects))

        self.assertTrue(permits(card))
        self.assertFalse(permits(card, wheel))
        self.assertFalse(permits(wheel, card))
        self.assertFalse(permits(wheel, color="Red"))
        self.assertFalse(permits(knob))
        game.turn(knob, 15)
        game.turn(knob, -15)
        self.assertEqual(stage.state()["wheels"]["White"]["counts"], [1])
        self.assertFalse(stage.sides()["left"]["ready"])
        self.assertFalse(permits(wheel))
        self.assertFalse(stage.sides()["left"]["ready"])
        button = ElementTree.fromstring(f"<root>{wheel.xml}</root>").find("Text[@onClick]")
        game.lockBattlePlan(game.Player.White, "-1", button.get("id"))
        game.flush()
        self.assertTrue(stage.sides()["left"]["ready"])
        self.assertFalse(permits(card))
        self.assertTrue(wheel.getLock())
        self.assertEqual([dict(o.getPosition()) for o in (wheel, card, knob)], before)
        stage.flip("left")
        self.assertTrue(permits(card))
        game.flip(wheel)
        self.assertTrue(stage.sides()["left"]["ready"])

    def test_clicking_a_blank_restored_wheel_shows_the_plan_before_committing(self):
        stage = import_module("test-battle-stage").BattleStageTest()
        stage.setUp()
        stage.claim()
        stage.table.plan()
        game, wheel, lua = stage.game, stage.white, stage.table.lua
        game.Player.White.steam_id = "replacement"
        stage.table.load(stage.state())
        game.Player.Action = lua.table_from({"PickUp": 8})
        self.assertFalse(wheel.xml)
        self.assertFalse(game.onPlayerAction(game.Player.White, 8, lua.table(wheel)))
        self.assertIn(">2½<", wheel.xml)
        self.assertFalse(stage.sides()["left"]["ready"])
        self.assertFalse(game.onPlayerAction(game.Player.White, 8, lua.table(wheel)))
        self.assertFalse(stage.sides()["left"]["ready"])
        button = ElementTree.fromstring(f"<root>{wheel.xml}</root>").find("Text[@onClick]")
        game.lockBattlePlan(game.Player.White, "-1", button.get("id"))
        self.assertTrue(stage.sides()["left"]["ready"])

    def test_ready_click_cannot_be_reused_after_leaving_and_reclaiming(self):
        stage = import_module("test-battle-stage").BattleStageTest()
        stage.setUp()
        stage.claim()
        stage.table.plan()
        game, wheel = stage.game, stage.white
        first = ElementTree.fromstring(f"<root>{wheel.xml}</root>").find("Text[@onClick]").get("id")
        stage.turn("left", 15)
        self.assertNotIn(">Ready battleplan<", wheel.xml)
        stage.flip("left")
        stage.flip("plan")
        next_id = ElementTree.fromstring(f"<root>{wheel.xml}</root>").find("Text[@onClick]").get("id")
        self.assertNotEqual(first, next_id)
        game.lockBattlePlan(game.Player.White, "-1", first)
        self.assertFalse(stage.sides()["left"]["ready"])
        game.lockBattlePlan(game.Player.White, "-1", next_id)
        self.assertTrue(stage.sides()["left"]["ready"])

    def test_seat_handoff_hides_the_wheel_counts_until_the_owner_acts(self):
        game = self.start()
        troop = game.find("dz:dial:White:1")
        game.onObjectNumberTyped(troop, "White", 3)
        game.flush()
        self.assertIn(">0/3<", self.wheel.xml)
        self.assertFalse(troop.xml)
        self.assertIn("/faction-troops/v/t.png?shape=plan", self.assets[self.images()[0].get("image")])
        game.Player.White.seated = False
        game.onPlayerChangeColor("Grey")
        game.flush()
        self.assertEqual(self.wheel.xml, "")
        self.assertFalse(troop.xml)
        game.Player.White.seated = True
        game.Player.White.steam_id = "replacement"
        game.onPlayerChangeColor("White")
        game.flush()
        self.assertEqual(self.wheel.xml, "")
        game.onObjectDrop("White", self.wheel)
        game.flush()
        self.assertIn(">0/3<", self.wheel.xml)
        self.assertFalse(troop.xml)
        game.onPlayerDisconnect(game.Player.White)
        self.assertEqual(self.wheel.xml, "")

    def test_restoring_a_countdown_never_paints_the_plan_for_a_new_occupant(self):
        stage = import_module("test-battle-stage").BattleStageTest()
        stage.setUp()
        stage.prepare()
        game = stage.game
        troops = game.find("dz:dial:White:1")
        spice = game.find("dz:dial:White:0")
        self.assertIn(">2½<", stage.white.xml)
        self.assertIn(">2/3<", stage.white.xml)
        self.assertFalse(troops.xml or spice.xml)
        saved = stage.state()
        game.Player.White.steam_id = "replacement"
        game.discardCallbacks()
        # Inspect every write. Even one frame of private markup during
        # Wheel.start or the subsequent countdown reset reveals the dial.
        writes = []
        for obj in (stage.white, stage.red, troops, spice):
            def record(xml, *assets, draw=obj.UI.setXml):
                writes.append(xml)
                draw(xml, *assets)
            obj.UI.setXml = record
        stage.table.load(saved)
        stage.check_revoked("left", stage.white)
        game.onObjectEnterZone(stage.table.private, stage.white)
        game.onObjectDrop("Red", stage.white)
        game.flush()
        self.assertTrue(writes)
        self.assertFalse(any(writes))
        self.assertEqual(len(stage.state()["plans"]["White"]), 1)
        game.onObjectDrop("White", stage.white)
        game.flush()
        self.assertIn(">2½<", stage.white.xml)
        self.assertIn('<Image visibility="White"', stage.white.xml)
        self.assertIn(">2/3<", stage.white.xml)
        self.assertFalse(troops.xml or spice.xml)
        self.assertEqual(stage.red.xml, "")

    def test_restore_pauses_private_counts_until_input_even_without_preview_assets(self):
        game = self.start()
        troop = game.find("dz:dial:White:1")
        game.onObjectNumberTyped(troop, "White", 3)
        game.flush()
        saved = self.table.state()
        saved.pop("previews")
        self.table.load(saved)
        self.assertFalse(self.wheel.xml or troop.xml)
        game.onObjectNumberTyped(self.wheel, "White", 7)
        self.assertIn(">7<", self.wheel.xml)
        self.assertIn(">0/3<", self.wheel.xml)
        self.assertFalse(troop.xml)

    def test_legacy_save_keeps_physical_plan_without_loading_assets(self):
        game = self.start()
        saved = self.table.state()
        saved.pop("previews")
        self.table.load(saved)
        piece = game.find("First")
        piece.zones = self.lua.table(self.table.private)
        game.dropOn(piece, self.wheel)
        self.assertEqual(self.table.state()["plans"]["White"][0]["guid"], piece.getGUID())
        self.assertFalse(self.images())
        self.assertEqual(self.loads, 0)


if __name__ == "__main__":
    unittest.main()
