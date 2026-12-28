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
    for name in ("Other", "Unused"):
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
        self.case, self.wheel = table.case, table.wheel
        self.case.zones = self.wheel.zones = table.lua.table(table.private)
        self.wheel.UI.setXml = self.paint
        self.assets = {}
        self.loads = 0
        return game

    def paint(self, xml, assets=None):
        self.wheel.xml = xml
        if assets is not None:
            self.loads += 1
            self.assets = {entry.name: entry.url for entry in assets.values()}
        for node in self.images():
            self.assertEqual(node.get("visibility"), "White")
            self.assertEqual(node.get("raycastTarget"), "false")
            self.assertIn(node.get("image"), self.assets)

    def images(self):
        return ElementTree.fromstring(f"<root>{self.wheel.xml or ''}</root>").findall(".//Image")

    def check(self, *pictures):
        names = [self.assets[node.get("image")].split("/images/")[1] for node in self.images()]
        self.assertCountEqual(names, pictures)
        self.assertNotIn("First", self.wheel.data.Nickname + self.wheel.data.Description)

    def test_art_tracks_physical_pieces_without_blocking_the_wheel(self):
        for mode in ("advanced", "basic", "gf92", "kiss"):
            with self.subTest(mode=mode):
                game = self.start(mode)
                deck = game.find("dz:supply:treachery")
                cards = [deck.takeObject() for _ in range(2)]
                art = [next(iter(c.data.CustomDeck.values())).FaceURL.split("/images/")[1] for c in cards]
                count = len(game.getObjects())
                game.dropOn(game.find("First"), self.wheel)
                self.check("leaders/First/leader.png?v=one&shape=plan")
                self.assertEqual(len(self.assets), 7)
                game.dropOn(game.find("Second"), self.wheel)
                for card in cards:
                    game.dropOn(card, self.wheel)
                game.onObjectNumberTyped(self.wheel, "White", 6)
                self.check("leaders/First/leader.png?v=one&shape=plan", "leaders/Second/leader.png?v=one&shape=plan", *art)
                self.assertEqual(len({n.get("position") for n in self.images()}), 4)
                self.assertEqual(self.loads, 1)
                self.assertEqual(self.case.getQuantity(), 4)
                self.assertEqual(len(game.getObjects()), count - 4)
                self.assertFalse(self.wheel.getLock())
                self.assertIn(">6<", self.wheel.xml)

    def test_container_search_updates_the_preview(self):
        game = self.start()
        game.dropOn(game.find("First"), self.wheel)
        piece = self.case.takeObject()
        game.onObjectLeaveContainer(self.case, piece)
        game.flush()
        self.check()
        self.case.putObject(piece)
        game.onObjectEnterContainer(self.case, piece)
        game.flush()
        self.check("leaders/First/leader.png?v=one&shape=plan")
        self.assertEqual(self.loads, 1)

    def test_pickup_cancels_pending_preview_and_only_owner_can_restore_it(self):
        game = self.start()
        game.dropOn(game.find("First"), self.wheel, "White", 0)
        game.onObjectPickUp("White", self.wheel)
        game.flush()
        self.check()
        game.onObjectDrop("Red", self.wheel)
        game.flush()
        self.check()
        game.onObjectDrop("White", self.wheel)
        game.flush()
        self.check("leaders/First/leader.png?v=one&shape=plan")
        game.onObjectPickUp("White", self.wheel)
        self.check()
        self.wheel.zones = self.table.lua.table()
        game.onObjectDrop("White", self.wheel)
        game.flush()
        self.check()

    def test_seal_and_reveal_clear_art_even_before_zone_events(self):
        game = self.start()
        game.dropOn(game.find("First"), self.wheel)
        self.check("leaders/First/leader.png?v=one&shape=plan")
        other = game.find("dz:wheel:Red:advanced")
        other.setPosition(self.table.lua.table(5, 0.9, 0))
        self.wheel.zones = self.table.lua.table()
        game.flip(self.wheel)
        self.assertIn(">SEALED<", self.wheel.xml)
        self.check()
        game.rotate(other, 0, True, "Red", 1)
        self.check()
        game.flush()
        self.check()
        self.assertEqual(self.case.getQuantity(), 0)
        self.assertIsNotNone(game.find("First"))

    def test_both_pieces_must_remain_inside_the_owner_zone(self):
        game = self.start()
        game.dropOn(game.find("First"), self.wheel)
        red = next(
            o for o in game.getObjects().values()
            if o.getGMNotes() == "dz:private" and o.data.FogColor == "Red"
        )
        for piece in (self.wheel, self.case):
            game.onObjectLeaveZone(self.table.private, piece)
            self.check()
            piece.zones = self.table.lua.table(red)
            game.onObjectDrop("White", self.wheel)
            game.flush()
            self.check()
            piece.zones = self.table.lua.table(self.table.private)
            game.onObjectEnterZone(self.table.private, piece)
            game.flush()
            self.check()
            game.onObjectDrop("White", self.wheel)
            game.flush()
            self.check("leaders/First/leader.png?v=one&shape=plan")
        self.case.zones = self.table.lua.table(self.table.private, red)
        game.onObjectEnterZone(red, self.case)
        game.flush()
        self.check()

    def test_check_occupant_and_held_pieces_when_the_case_settles(self):
        game = self.start()
        game.Player.White.steam_id = "one"
        game.dropOn(game.find("First"), self.wheel, "White", 0)
        game.Player.White.steam_id = "two"
        game.flush()
        self.check()
        game.onObjectDrop("White", self.wheel)
        self.case.held_by_color = "White"
        game.flush()
        self.check()
        self.assertEqual(self.loads, 0)

    def test_pending_refresh_cannot_paint_over_a_restored_game(self):
        game = self.start()
        game.dropOn(game.find("First"), self.wheel, "White", 0)
        game.onLoad(game.onSave())
        game.flush()
        self.check()
        self.assertEqual(self.loads, 0)

    def test_change_of_seat_and_reload_require_a_new_owner_action(self):
        game = self.start()
        game.dropOn(game.find("First"), self.wheel)
        game.onPlayerChangeColor("Grey")
        game.flush()
        self.check()
        game.onObjectDrop("White", self.wheel)
        game.flush()
        self.check("leaders/First/leader.png?v=one&shape=plan")
        game.onPlayerDisconnect(game.Player.White)
        self.check()
        game.onObjectDrop("White", self.wheel)
        game.flush()
        self.check("leaders/First/leader.png?v=one&shape=plan")
        self.table.load(self.table.state())
        self.check()
        self.assertEqual(self.case.getQuantity(), 1)
        game.onObjectDrop("White", self.wheel)
        game.flush()
        self.check("leaders/First/leader.png?v=one&shape=plan")

    def test_seat_handoff_clears_dial_and_troop_prints_until_the_owner_acts(self):
        game = self.start()
        troop = game.find("dz:dial:White:1")
        game.onObjectNumberTyped(troop, "White", 3)
        game.flush()
        self.assertIn(">3<", self.wheel.xml)
        self.assertIn("/faction-troops/v/t.png?shape=plan", self.assets[self.images()[0].get("image")])
        game.Player.White.seated = False
        game.onPlayerChangeColor("Grey")
        game.flush()
        self.assertEqual(self.wheel.xml, "")
        self.assertEqual(troop.xml, "")
        game.Player.White.seated = True
        game.Player.White.steam_id = "replacement"
        game.onPlayerChangeColor("White")
        game.flush()
        self.assertEqual(self.wheel.xml, "")
        game.onObjectDrop("White", self.wheel)
        game.flush()
        self.assertIn(">3<", self.wheel.xml)
        game.onPlayerDisconnect(game.Player.White)
        self.assertEqual(self.wheel.xml, "")
        self.assertEqual(troop.xml, "")

    def test_restoring_a_countdown_never_paints_the_plan_for_a_new_occupant(self):
        stage = import_module("test-battle-stage").BattleStageTest()
        stage.setUp()
        stage.prepare()
        game = stage.game
        troops = game.find("dz:dial:White:1")
        spice = game.find("dz:dial:White:0")
        self.assertIn(">2.5<", stage.white.xml)
        self.assertTrue(troops.xml and spice.xml)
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
        self.assertEqual(stage.table.case.getQuantity(), 1)
        game.onObjectDrop("White", stage.white)
        game.flush()
        self.assertIn(">2.5<", stage.white.xml)
        self.assertIn('<Image visibility="White"', stage.white.xml)
        self.assertTrue(troops.xml and spice.xml)
        self.assertEqual(stage.red.xml, "")

    def test_restore_pauses_private_counts_until_input_even_without_preview_assets(self):
        game = self.start()
        troop = game.find("dz:dial:White:1")
        game.onObjectNumberTyped(troop, "White", 3)
        game.flush()
        saved = self.table.state()
        saved.pop("previews")
        self.table.load(saved)
        self.assertEqual((self.wheel.xml, troop.xml), ("", ""))
        game.onObjectNumberTyped(self.wheel, "White", 7)
        self.assertIn(">7<", self.wheel.xml)
        self.assertIn(">3", troop.xml)

    def test_legacy_save_keeps_physical_plan_without_loading_assets(self):
        game = self.start()
        saved = self.table.state()
        saved.pop("previews")
        self.table.load(saved)
        game.dropOn(game.find("First"), self.wheel)
        self.assertEqual(self.case.getQuantity(), 1)
        self.check()
        self.assertEqual(self.loads, 0)


if __name__ == "__main__":
    unittest.main()
