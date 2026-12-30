"""Check what goes public at reveal and how the battle ends."""

import unittest
from importlib import import_module

from compiled_table import static_url
from test import to_python


stage = import_module("test-battle-stage")


class BattleStageRevealTest(stage.BattleStage):
    def test_reveal_keeps_both_private_wheels_in_place_for_the_next_battle(self):
        def unexpected_move(_):
            self.fail("A private wheel moved during the battle")

        for wheel in (self.white, self.red):
            wheel.setPosition = wheel.setPositionSmooth = unexpected_move
            wheel.setRotation = wheel.setRotationSmooth = unexpected_move
        self.reveal()
        for wheel in (self.white, self.red):
            self.assertTrue(wheel.getLock())
            self.assertFalse(wheel.interactable)
        self.flip("control")
        self.result("none")
        for color, wheel in (("White", self.white), ("Red", self.red)):
            self.assertFalse(self.pieces(f"dz:reveal:{color}:advanced"))
            self.assertFalse(wheel.isDestroyed())
            self.assertTrue(wheel.getLock())
            self.assertTrue(wheel.interactable)
            self.assertFalse(self.pieces(f"dz:plan:{color}:advanced"))
            self.assertNotIn(color, self.state().get("wheels", {}))
        self.claim()
        self.game.onObjectNumberTyped(self.white, "White", 7)
        self.flip("left")
        self.assertTrue(self.sides()["left"]["ready"])
        self.assertEqual(self.state()["wheels"]["White"]["value"], 7)

    def full_plan(self):
        game, lua = self.game, self.table.lua
        card = game.find("dz:supply:treachery")
        card_data = to_python(card.getData())
        cards = [card] + [game.spawnObjectData(lua.table_from({"data": card_data}, recursive=True))
                          for _ in range(3)]
        leaders = []
        for i in range(3):
            data = dict(Name="Custom_Tile", Nickname=f"Leader {i}", GMNotes="dz:leader:1",
                        CustomImage=dict(ImageURL=f"https://dune.zone/leader-{i}.jpg"),
                        Transform=dict(posX=0, posY=1, posZ=0, scaleX=.9, scaleY=1, scaleZ=.9))
            leaders.append(game.spawnObjectData(lua.table_from({"data": data}, recursive=True)))
        for piece in cards + leaders:
            piece.zones = self.white.zones
            game.dropOn(piece, self.white, "White")
        return {"card": cards, "leader": leaders}

    def assert_revealed_group(self, face, kind, pieces):
        positions = set()
        for piece in pieces:
            self.assertFalse(piece.isDestroyed())
            pos = piece.getPosition()
            positions.add((round(pos.x, 3), round(pos.z, 3)))
            self.assertLess(abs(pos.x - face.getPosition().x), 3)
            self.assertLess(abs(pos.z - face.getPosition().z), 4)
            if kind == "card":
                self.assertTrue(piece.memo.startswith("dz:fan:"))
            else:
                self.assertFalse(piece.getLock())
        self.assertEqual(len(positions), len(pieces))

    def test_four_real_cards_and_three_leaders_follow_the_same_public_wheel(self):
        self.claim()
        groups = self.full_plan()
        saved = self.state()
        for kind, pieces in groups.items():
            guids = {e["guid"] for e in saved["plans"]["White"] if e["kind"] == kind}
            self.assertEqual(guids, {piece.getGUID() for piece in pieces})
        self.table.load(saved)
        self.flip("left")
        self.flip("right", "Red")
        self.assertEqual(self.state()["battle"]["stage"], "revealed")
        face = self.game.find("dz:reveal:White:advanced")
        for kind, pieces in groups.items():
            self.assert_revealed_group(face, kind, pieces)

    def test_public_art_preserves_legacy_crest_and_current_layers_only(self):
        root = "https://dune.zone/obj/wheel/"
        table = self.table.lua.table
        crest = table(CustomMesh=table(MeshURL=root + "crest.obj?v=old", DiffuseURL="faction.png"),
                      LuaScript="private")
        extra = table(CustomMesh=table(MeshURL="https://example.org/crest.obj", DiffuseURL="other.png"))
        self.white.data.ChildObjects = table(crest, extra)
        self.red.data.ChildObjects[5] = extra
        self.reveal()
        white = self.game.find("dz:reveal:White:advanced").data.ChildObjects
        self.assertEqual(len(white), 1)
        self.assertEqual(white[1].CustomMesh.MeshURL, static_url("/obj/wheel/crest.obj"))
        self.assertEqual(white[1].CustomMesh.DiffuseURL, "faction.png")
        self.assertIsNone(white[1].LuaScript)
        red = self.game.find("dz:reveal:Red:advanced").data.ChildObjects
        self.assertEqual(len(red), 4)
        for i, name in enumerate(("rim", "token", "cheap-hero", "no-leader"), 1):
            source = self.red.data.ChildObjects[i]
            self.assertEqual(red[i].GMNotes, "dz:wheel-" + name)
            self.assertEqual(red[i].CustomMesh.DiffuseURL, source.CustomMesh.DiffuseURL)
            self.assertEqual(dict(red[i].ColorDiffuse or {}), dict(source.ColorDiffuse or {}))

    def test_reveal_shows_both_plans_and_agreement_settles_once(self):
        active = self.game.find("dz:battleTurn:active").data.Text.Text
        self.prepare()
        self.game.flush(210)
        self.assertEqual(self.state()["battle"]["stage"], "countdown")
        self.assert_private_card()
        self.assertFalse(self.pieces("dz:reveal:White:advanced"))
        self.assertFalse(self.pieces("dz:reveal:Red:advanced"))
        self.table.balances(loose=2)
        self.game.flush()
        play = self.state()
        self.assertEqual(play["battle"]["stage"], "revealed")
        self.assert_public_card()
        displays = {}
        for color, strength in (("White", "2½"), ("Red", 4)):
            dial = play["wheels"][color]
            self.assertTrue(dial["revealed"])
            display, = self.pieces(f"dz:reveal:{color}:advanced")
            displays[color] = display
            self.assertEqual(display.getGUID(), dial["floating"])
            self.assertTrue(display.getLock())
            self.assertIn(f">{strength}<", display.xml)
            self.assertLess(abs(display.getPosition().z), 25)
        self.assertLess(displays["White"].getPosition().x, displays["Red"].getPosition().x)
        self.table.balances(2)
        self.game.dropOn(self.table.crest, displays["White"])
        self.table.balances(2)
        self.assertIn(">Paid 2<", displays["White"].xml)
        self.flip("left", "Red")
        self.assertFalse(self.sides()["left"].get("choice"))
        self.assertEqual(self.sides()["right"]["choice"], "left")
        self.flip("right")
        self.assertEqual(self.sides()["left"]["choice"], "right")
        self.assertEqual(self.sides()["right"]["choice"], "left")
        self.flip("left")
        self.result("left")
        self.table.load(self.state())
        self.result("left")
        # A faction may fight several battles before it passes the turn.
        self.assertEqual(self.game.find("dz:battleTurn:active").data.Text.Text, active)
        self.assertFalse(self.state()["turns"]["done"])
        self.game.dropOn(self.table.crest, self.white)
        self.table.balances(2)

    def test_reload_with_a_missing_station_discards_both_public_faces_and_keeps_the_card_private(self):
        self.prepare()
        self.game.flush(245)
        saved = self.state()
        self.assertEqual(saved["battle"]["stage"], "opening")
        displays = []
        for color in ("White", "Red"):
            face, = self.pieces(f"dz:reveal:{color}:advanced")
            self.assertLess(face.getPosition().y, 0)
            displays.append(face)
        private_position = dict(self.card.getPosition())
        self.game.discardCallbacks()
        self.white.destruct()

        hide = self.card.attachInvisibleHider
        def keep_private(key, enabled, *args):
            if key == "dz:battle-plan":
                self.assertTrue(enabled, "The private card was exposed during recovery")
            return hide(key, enabled, *args)
        self.card.attachInvisibleHider = keep_private
        self.table.load(saved)

        play = self.state()
        self.assertEqual(play["battle"]["stage"], "preparing")
        for color, face in zip(("White", "Red"), displays):
            self.assertTrue(face.isDestroyed())
            self.assertFalse(self.pieces(f"dz:reveal:{color}:advanced"))
            self.assertFalse(play["wheels"][color].get("opening"))
            self.assertFalse(play["wheels"][color].get("revealed"))
        self.assertFalse(any(side.get("ready") for side in self.sides().values()))
        self.assertEqual(play["plans"]["White"][0]["guid"], self.card_guid)
        self.assertEqual([o.getGUID() for o in self.pieces("dz:supply:treachery")], [self.card_guid])
        self.assertEqual(dict(self.card.getPosition()), private_position)
        self.assertIn("Red", set(self.card.hiders["dz:battle-plan"].values()))
        self.assertFalse(self.card.getLock())
        self.assertTrue(self.card.interactable)

    def test_reload_during_launch_reveals_the_card_once(self):
        self.prepare()
        self.game.flush(245)
        play = self.state()
        self.assertEqual(play["battle"]["stage"], "opening")
        self.assert_private_card()
        display, = self.pieces("dz:reveal:White:advanced")
        self.assertLess(display.getPosition().y, 0)
        self.assertFalse(display.interactable)
        self.game.discardCallbacks()
        self.table.load(play)
        self.assertEqual(self.state()["battle"]["stage"], "revealed")
        self.assertEqual(len(self.pieces("dz:reveal:White:advanced")), 1)
        self.assertFalse(display.isDestroyed())
        self.assertGreater(display.getPosition().y, 0)
        self.assert_public_card()
        self.assertEqual(len(self.pieces("dz:supply:treachery")), 1)
        self.flip("control")
        self.result("none")

    def test_reload_during_launch_finds_the_card_before_tts_indexes_it(self):
        self.prepare()
        self.game.flush(245)
        play = self.state()
        self.assertEqual(play["battle"]["stage"], "opening")
        self.game.discardCallbacks()
        lookup = self.game.getObjectFromGUID
        self.game.getObjectFromGUID = lambda guid: None if guid == self.card_guid else lookup(guid)
        self.table.load(play)
        self.assertEqual(self.state()["battle"]["stage"], "revealed")
        self.assert_public_card()
        self.assertGreater(self.card.getPosition().y, 0)

    def test_reload_restores_the_public_strength_and_payment_on_the_same_display(self):
        self.reveal()
        display = self.game.find("dz:reveal:White:advanced")
        display.UI.setXml("")
        self.table.load(self.state())
        self.assertEqual(len(self.pieces("dz:reveal:White:advanced")), 1)
        self.assertFalse(display.isDestroyed())
        self.assertIn(">2½<", display.xml)
        self.assertTrue(self.white.getLock())
        self.assertFalse(self.white.interactable)
        self.assertEqual(len(self.pieces("dz:supply:treachery")), 1)
        self.game.dropOn(self.table.crest, display)
        self.table.balances(2)
        self.assertIn(">Paid 2<", display.xml)

    def test_both_can_call_no_winner(self):
        self.reveal()
        self.flip("none", "Red")
        self.assertEqual(self.sides()["right"]["choice"], "none")
        self.flip("none")
        self.result("none")

    def test_resolve_uses_the_only_call(self):
        self.reveal()
        self.turn("right", -15)
        self.assertEqual(self.sides()["left"]["choice"], "right")
        messages = []
        self.game.printToAll = lambda text, color=None: messages.append((text, color))
        self.flip("control", "Red")
        self.result("right")
        announcement, color = messages[-1]
        self.assertIn("Hill", announcement)
        self.assertIn("Blue", announcement)
        # Lua string.gsub also returns a count, which TTS rejects as a chat colour.
        self.assertNotIsInstance(color, (int, float))

    def test_resolve_with_conflicting_calls_has_no_winner(self):
        self.reveal()
        self.flip("right")
        self.turn("left", 15, "Red")
        self.assertEqual(self.sides()["left"]["choice"], "right")
        self.assertEqual(self.sides()["right"]["choice"], "left")
        self.flip("control")
        self.result("none")


if __name__ == "__main__":
    unittest.main()
