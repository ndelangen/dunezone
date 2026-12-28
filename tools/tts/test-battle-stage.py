"""Play named battles through the compiled save's physical marker, side crests and wheels."""

import json
import unittest
from importlib import import_module


payment = import_module("test-battle-payment")


class BattleStageTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        payment.BattlePaymentTest.setUpClass()

    def setUp(self):
        table = self.table = payment.BattlePaymentTest()
        game = self.game = table.battle()
        game.Player.White.steam_id = "private-white-identity"
        self.state = table.state
        self.step = self.state()["phaseStep"]
        self.phase = game.find(f"dz:phase:{self.step + 1}")
        self.white, self.red = table.wheel, game.find("dz:wheel:Red:advanced")
        # The payment fixture moves White's wheel to the centre. Put it back opposite Red's.
        p = self.red.getPosition()
        self.white.setPosition(table.lua.table(-p.x, p.y, -p.z))
        for zone in game.getObjects().values():
            if zone.getGMNotes() == "dz:private":
                for tag in ("dz:plan:", "dz:wheel:"):
                    game.find(tag + zone.data.FogColor + ":advanced").zones = table.lua.table(zone)

    def pieces(self, tag):
        return [o for o in self.game.getObjects().values() if o.getGMNotes() == tag]

    def mark(self, x=0, z=0, color="White"):
        beacon, = self.pieces("dz:beacon")
        self.game.onObjectPickUp(color, beacon)
        beacon.setPosition(self.table.lua.table(x, 1, z))
        self.game.onObjectDrop(color, beacon)
        self.game.flush()

    def flip(self, side, color="White", duration=None):
        self.game.rotate(self.game.find("dz:battle:" + side), 0, True, color, duration)

    def turn(self, side, degrees, color="White"):
        self.game.turn(self.game.find("dz:battle:" + side), degrees, color)

    def sides(self):
        return self.state()["battle"]["sides"]

    def claim(self):
        self.mark()
        self.flip("left")
        self.game.dropOn(self.game.find("dz:faction:2"), self.game.find("dz:battle:right"), "Red")
        self.assertEqual(self.sides()["left"]["seat"], 1)
        self.assertEqual(self.sides()["right"]["seat"], 2)

    def follow_wheel(self, wheel):
        # TTS updates zone membership as a wheel flies out from behind its shield.
        zone = wheel.zones[1]
        home, depth = zone.getPosition().z, zone.getScale().z / 2
        wheel.getZones = lambda: wheel.zones if abs(wheel.getPosition().z - home) < depth else self.table.lua.table()

    def prepare(self):
        self.claim()
        self.follow_wheel(self.white)
        self.follow_wheel(self.red)
        self.table.plan(2)
        self.game.onObjectNumberTyped(self.red, "Red", 4)
        self.game.dropOn(self.game.find("dz:supply:treachery"), self.white)
        self.assertEqual(self.table.case.getQuantity(), 1)
        self.flip("left")
        self.assertTrue(self.white.getLock())
        self.assertFalse(self.table.case.interactable)
        self.flip("right", "Red", 60)
        self.assertEqual(self.state()["battle"]["stage"], "countdown")

    def reveal(self):
        self.prepare()
        self.game.flush()
        self.assertEqual(self.state()["battle"]["stage"], "revealed")

    def result(self, outcome):
        play = self.state()
        self.assertNotIn("battle", play)
        self.assertEqual(len(play["battleResults"]), 1)
        result = play["battleResults"][0]
        self.assertEqual((result["name"], result["left"], result["right"]), ("Hill", 1, 2))
        self.assertEqual(result["outcome"], outcome)
        self.assertEqual(len(self.pieces("dz:beacon")), 1)

    def test_marker_opens_one_named_battle_and_holds_phase_changes(self):
        self.mark(22)
        self.assertNotIn("battle", self.state())
        self.mark(6, -0.5, "Red")
        battle = self.state()["battle"]
        self.assertEqual(battle["name"], "Valley")
        self.assertEqual(battle["stage"], "preparing")
        self.assertFalse(battle["sides"])
        self.assertFalse(self.pieces("dz:beacon"))
        for action in ("Next phase", "Previous phase"):
            self.phase.menu[action]("White")
            self.game.flush(30)
            self.assertEqual(self.state()["phaseStep"], self.step)
        self.table.load(self.state())
        self.assertEqual(self.state()["battle"]["point"], battle["point"])
        for key in ("left", "right", "control"):
            self.assertEqual(len(self.pieces("dz:battle:" + key)), 1)
        self.flip("control")
        self.assertNotIn("battle", self.state())
        self.assertFalse(self.state().get("battleResults"))
        self.phase.menu["Next phase"]("White")
        self.game.flush()
        self.assertEqual(self.state()["phaseStep"], self.step + 1)
        self.assertFalse(self.pieces("dz:beacon"))

    def test_labels_stay_on_the_control_faces_at_both_font_sizes(self):
        def centered(key, offset):
            base = self.game.find("dz:battle:" + key).getPosition()
            ink = self.game.find("dz:battle:" + key + "Label").getPosition()
            self.assertAlmostEqual(ink.x, base.x)
            # Measured 3DText origin relative to the visible letters in TTS.
            self.assertAlmostEqual(ink.z - base.z, offset, delta=.006)
            self.assertGreater(ink.y, base.y + .04)
            self.assertLess(ink.y, base.y + .06)

        self.mark()
        centered("control", .215)
        self.flip("left")
        centered("plan", .252)
        centered("control", .215)
        self.flip("control")
        self.reveal()
        centered("none", .215)
        centered("control", .187)
        centered("left", .252)
        centered("right", .252)

    def test_each_faction_claims_one_empty_side_and_can_leave(self):
        self.mark()
        self.flip("right")
        self.flip("left")
        self.flip("right", "Red")
        self.assertEqual(self.sides()["right"]["seat"], 1)
        self.assertFalse(self.sides()["right"]["ready"])
        self.assertNotIn("left", self.sides())
        self.turn("right", -15, "Red")
        self.assertEqual(self.sides()["right"]["seat"], 1)
        self.turn("right", -15)
        self.assertNotIn("right", self.sides())
        self.flip("right", "Red")
        self.assertEqual(self.sides()["right"]["seat"], 2)

    def test_controls_resist_drag_without_blocking_a_crest_or_its_flip(self):
        self.mark()
        game, lua = self.game, self.table.lua
        game.Player.Action = lua.table_from({"PickUp": 8, "FlipOver": 5})
        crest = self.table.crest
        def allows(*targets, action=8):
            return game.onPlayerAction(game.Player.White, action, lua.table(*targets))
        self.assertTrue(allows(crest))
        for key in ("left", "right", "control"):
            part = game.find("dz:battle:" + key)
            self.assertFalse(allows(part))
            self.assertFalse(allows(crest, part))
            self.assertTrue(allows(part, action=5))
        drops = []
        part.drop = lambda: drops.append(part.getGUID())
        game.onObjectPickUp("White", part)
        self.assertEqual(drops, [part.getGUID()])
        self.assertFalse(self.sides())
        game.dropOn(crest, game.find("dz:battle:left"), "White")
        self.assertEqual(self.sides()["left"]["seat"], 1)
        for key in ("left", "plan"):
            self.assertFalse(allows(game.find("dz:battle:" + key)))

    def test_saved_panel_is_removed_before_any_motion_or_map_loading(self):
        self.mark()
        old = [o for o in self.game.getObjects().values() if o.getGMNotes().startswith("dz:battle:")]
        self.assertTrue(old)
        saved = self.game.onSave()
        self.table.lua.execute(self.table.save["LuaScript"])
        self.game.onLoad(saved)
        self.assertTrue(all(o.isDestroyed() for o in old))
        self.game.flush()
        self.assertEqual(len(self.pieces("dz:battle:control")), 1)

    def test_bystander_cannot_cancel_or_resolve_a_claimed_battle(self):
        self.claim()
        self.game.Player.Orange.seated = True
        play = self.state()
        play.update(count=3, seats=["White", "Red", "Orange"])
        self.table.load(play)
        self.flip("control", "Orange")
        self.assertEqual(self.state()["battle"]["stage"], "preparing")
        play["battle"]["stage"] = "revealed"
        play["battle"]["sides"]["left"]["choice"] = "left"
        self.table.load(play)
        self.flip("control", "Orange")
        self.assertEqual(self.state()["battle"]["stage"], "revealed")
        self.flip("control", "Red")
        self.assertEqual(self.state()["battleResults"][0]["outcome"], "left")

    def test_plan_moves_only_the_claiming_players_camera(self):
        self.mark()
        self.flip("left")
        views = []
        self.game.Player.White.lookAt = lambda view: views.append(("White", view.position))
        self.game.Player.Red.lookAt = lambda view: views.append(("Red", view.position))
        self.flip("plan", "Red")
        self.assertFalse(views)
        self.flip("plan")
        (color, target), = views
        self.assertEqual(color, "White")
        zone = self.white.zones[1]
        for axis, index in (("x", 1), ("z", 3)):
            coordinate = target[axis] if target[axis] is not None else target[index]
            self.assertLess(abs(coordinate - zone.getPosition()[axis]), zone.getScale()[axis] / 2)
        self.assertFalse(self.sides()["left"]["ready"])
        self.assertNotIn("right", self.sides())
        self.flip("right", "Red")
        self.game.Player.Red.lookAt = lambda view: views.append(("Red", view.yaw))
        self.flip("plan", "Red")
        self.assertEqual(views[-1], ("Red", 180))

    def test_visit_resumes_only_the_owners_private_dial_after_reload(self):
        self.prepare()
        self.game.discardCallbacks()
        self.table.load(self.state())
        self.assertEqual(self.white.xml, "")
        self.assertEqual(self.red.xml, "")
        self.flip("plan")
        self.assertIn(">2.5<", self.white.xml)
        self.assertEqual(self.red.xml, "")

    def test_flip_the_private_wheel_to_return_and_pledge_only_your_plan(self):
        self.claim()
        views = []
        self.game.Player.White.lookAt = lambda view: views.append(view)
        p = self.white.getPosition()
        self.game.rotate(self.white, 0, True, "Red")
        self.assertFalse(views)
        self.assertFalse(self.sides()["left"]["ready"])
        self.game.flip(self.white)
        self.assertTrue(self.sides()["left"]["ready"])
        self.assertFalse(self.sides()["right"]["ready"])
        self.assertTrue(self.white.getLock())
        self.assertFalse(self.white.is_face_down)
        self.assertEqual(self.white.getPosition().z, p.z)
        center = self.state()["battle"]["center"]
        self.assertEqual(len(views), 1)
        self.assertEqual(views[0].position[1], center["x"])
        self.assertEqual(views[0].position[3], center["z"])
        self.flip("left")
        self.assertFalse(self.white.getLock())
        self.assertFalse(self.sides()["left"]["ready"])

    def test_return_requires_a_valid_private_wheel_and_case(self):
        self.claim()
        self.game.Player.White.lookAt = lambda view: self.fail("An incomplete plan moved the camera")
        self.table.case.zones = self.table.lua.table()
        self.game.flip(self.white)
        self.assertFalse(self.sides()["left"]["ready"])
        self.assertFalse(self.white.getLock())

    def test_move_the_battle_above_or_below_its_target_while_preparing(self):
        self.mark(0, 1)
        original = self.state()["battle"]
        self.assertLess(original["center"]["z"], 0)
        self.flip("left")
        for turn, sign in ((-15, 1), (15, -1)):
            self.turn("control", turn)
            battle = self.state()["battle"]
            self.assertEqual(battle["point"], original["point"])
            self.assertEqual(battle["stage"], "preparing")
            self.assertEqual(battle["sides"]["left"]["seat"], 1)
            self.assertGreater(sign * (battle["center"]["z"] - original["point"]["z"]), 0)
            for key in ("tray", "control", "left", "right"):
                piece, = self.pieces("dz:battle:" + key)
                self.assertGreater(sign * (piece.getPosition().z - original["point"]["z"]), 0)

    def test_control_menu_moves_the_rail_and_its_drop_targets(self):
        menu = {}
        spawn = self.game.spawnObjectData

        def capture_menu(params):
            piece = spawn(params)
            if piece.getGMNotes() == "dz:battle:control":
                piece.addContextMenuItem = menu.__setitem__
                piece.clearContextMenu = menu.clear
            return piece

        self.game.spawnObjectData = capture_menu
        self.mark()
        for action, sign in (("Below the target", -1), ("Above the target", 1)):
            menu[action]("Red")
            self.game.flush()
            left = self.game.find("dz:battle:left")
            self.assertGreater(sign * left.getPosition().z, 0)
            self.game.dropOn(self.table.crest, left)
            self.assertEqual(self.sides()["left"]["seat"], 1)
            self.turn("left", 15)

    def test_destroyed_beacon_and_rail_recover_without_duplicating_controls(self):
        self.game.find("dz:beacon").destruct()
        self.game.flush()
        self.claim()
        self.game.find("dz:battle:tray").destruct()
        self.game.find("dz:battle:control").destruct()
        self.game.find("dz:battle:left").destruct()
        self.game.flush()
        for key in ("tray", "control", "left", "right"):
            self.assertEqual(len(self.pieces("dz:battle:" + key)), 1)
        self.assertEqual(self.sides()["left"]["seat"], 1)
        self.flip("left")
        self.assertTrue(self.sides()["left"]["ready"])
        self.flip("control")
        self.assertNotIn("battle", self.state())
        self.assertFalse(self.pieces("dz:battle:control"))
        self.assertEqual(len(self.pieces("dz:beacon")), 1)

    def test_wrong_owner_and_armed_payment_cannot_claim(self):
        self.mark()
        token = self.table.crest
        left = self.game.find("dz:battle:left")
        self.game.dropOn(token, left, "Red")
        self.game.onObjectNumberTyped(token, "White", 2)
        self.game.dropOn(token, left)
        self.assertNotIn("left", self.sides())
        self.table.balances()
        self.game.dropOn(token, left)
        self.assertEqual(self.sides()["left"]["seat"], 1)

    def test_ready_needs_both_pieces_at_their_private_station(self):
        self.claim()
        private = self.white.zones
        for piece in (self.white, self.table.case):
            with self.subTest(piece=piece.getGMNotes()):
                piece.zones = self.red.zones
                self.flip("left")
                self.assertFalse(self.sides()["left"]["ready"])
                piece.zones = private
                p = piece.getPosition()
                piece.setPosition(self.table.lua.table(0, p.y, 0))
                self.flip("left")
                self.assertFalse(self.sides()["left"]["ready"])
                piece.setPosition(self.table.lua.table(p.x, p.y, p.z))
        self.flip("left")
        self.assertTrue(self.sides()["left"]["ready"])

    def test_undo_ready_stops_pending_reveal_and_preserves_hidden_cards(self):
        self.prepare()
        self.flip("left")
        self.assertEqual(self.state()["battle"]["stage"], "preparing")
        self.assertFalse(self.sides()["left"]["ready"])
        self.assertTrue(self.sides()["right"]["ready"])
        self.assertEqual(self.table.case.getQuantity(), 1)
        self.assertFalse(self.state()["wheels"]["White"].get("revealed"))
        self.assertFalse(self.white.getLock())
        self.assertTrue(self.table.case.interactable)
        self.flip("control")
        self.assertNotIn("battle", self.state())
        self.assertFalse(self.red.getLock())
        self.assertEqual(self.table.case.getQuantity(), 1)
        self.table.balances()
        self.mark(6)
        self.assertFalse(self.sides())
        self.assertEqual(self.state()["battle"]["name"], "Valley")

    def test_changed_case_stops_both_wheels_before_reveal(self):
        self.prepare()
        # A player with an old case search can change its contents during the countdown.
        self.table.case.data.ContainedObjects[1].GUID = "changed"
        self.game.flush()
        play = self.state()
        self.assertEqual(play["battle"]["stage"], "preparing")
        for color in ("White", "Red"):
            self.assertFalse(play["wheels"][color].get("revealed"))
        self.assertEqual(self.table.case.getQuantity(), 1)
        self.assertFalse(self.white.getLock())
        self.assertFalse(self.red.getLock())
        self.table.balances()

    def check_revoked(self, key, wheel):
        self.game.flush()
        play = self.state()
        self.assertEqual(play["battle"]["stage"], "preparing")
        self.assertFalse(play["battle"]["sides"].get(key, {}).get("ready"))
        self.assertFalse(wheel.getLock())
        self.assertTrue(wheel.interactable)
        self.assertFalse(any(dial.get("revealed") for dial in play.get("wheels", {}).values()))

    def test_disconnect_revokes_ready_before_countdown(self):
        self.claim()
        self.flip("left")
        self.assertTrue(self.sides()["left"]["ready"])
        self.game.onPlayerDisconnect(self.game.Player.White)
        self.game.Player.White.seated = False
        self.check_revoked("left", self.white)

    def test_changed_occupant_cannot_inherit_ready(self):
        self.claim()
        self.flip("left")
        self.assertTrue(self.sides()["left"]["ready"])
        self.game.Player.White.steam_id = "replacement"
        self.game.onPlayerChangeColor("White")
        self.check_revoked("left", self.white)

    def test_disconnect_stops_countdown(self):
        self.prepare()
        self.game.onPlayerDisconnect(self.game.Player.Red)
        self.game.Player.Red.seated = False
        self.check_revoked("right", self.red)
        self.assertEqual(self.table.case.getQuantity(), 1)

    def test_seat_replacement_stops_countdown(self):
        self.prepare()
        self.game.Player.White.steam_id = "replacement"
        self.game.onPlayerChangeColor("White")
        self.check_revoked("left", self.white)
        self.assertEqual(self.table.case.getQuantity(), 1)

    def test_reload_near_expiry_requires_fresh_readiness(self):
        self.prepare()
        self.game.flush(200)
        self.assertEqual(self.state()["battle"]["stage"], "countdown")
        for key in ("control", "plan", "none"):
            self.assertFalse(self.pieces("dz:battle:" + key))
        saved = self.game.onSave()
        self.assertNotIn(self.game.Player.White.steam_id, saved)
        self.game.discardCallbacks()
        self.table.load(json.loads(saved))
        self.check_revoked("left", self.white)
        self.check_revoked("right", self.red)
        self.assertEqual(self.table.case.getQuantity(), 1)

    def test_reveal_launches_both_private_wheels_and_agreement_settles_once(self):
        self.prepare()
        self.game.flush(210)
        self.assertEqual(self.state()["battle"]["stage"], "countdown")
        self.assertEqual(self.table.case.getQuantity(), 1)
        self.table.balances()
        self.game.flush()
        play = self.state()
        self.assertEqual(play["battle"]["stage"], "revealed")
        self.assertEqual(self.table.case.getQuantity(), 0)
        for color, wheel, strength in (("White", self.white, 2.5), ("Red", self.red, 4)):
            self.assertTrue(play["wheels"][color]["revealed"])
            self.assertIn(f">{strength}<", wheel.xml)
            self.assertLess(abs(wheel.getPosition().z), 25)
        self.assertLess(self.white.getPosition().x, self.red.getPosition().x)
        self.table.balances()
        self.game.dropOn(self.table.crest, self.white)
        self.table.balances(2)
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
        self.game.dropOn(self.table.crest, self.white)
        self.table.balances(2)

    def test_reload_during_launch_reveals_the_card_once(self):
        self.prepare()
        self.game.flush(245)
        play = self.state()
        self.assertEqual(play["battle"]["stage"], "opening")
        self.assertEqual(self.table.case.getQuantity(), 1)
        self.game.discardCallbacks()
        self.table.load(play)
        self.assertEqual(self.state()["battle"]["stage"], "revealed")
        self.assertEqual(self.table.case.getQuantity(), 0)
        self.assertEqual(len(self.pieces("dz:supply:treachery")), 1)
        self.flip("control")
        self.result("none")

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
