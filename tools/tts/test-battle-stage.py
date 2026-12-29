"""Play named battles through the compiled save's physical marker, side crests and wheels."""

import json
import re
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
        table.at_stations()

    def add_card(self):
        card = self.card = self.game.find("dz:supply:treachery")
        self.card_guid = card.getGUID()
        self.original_scale = dict(card.getScale())
        card.zones = self.white.zones
        self.game.dropOn(card, self.white, "White")
        self.assert_private_card()
        return card

    def assert_private_card(self):
        entries = self.state()["plans"]["White"]
        self.assertEqual([(e["guid"], e["kind"]) for e in entries], [(self.card_guid, "card")])
        self.assertFalse(self.card.isDestroyed())
        self.assertEqual(self.card.getGUID(), self.card_guid)
        hidden = set(self.card.hiders["dz:battle-plan"].values())
        self.assertIn("Red", hidden)
        self.assertNotIn("White", hidden)
        self.assertLess(self.card.getScale().x, self.original_scale["x"])
        self.assertLess(abs(self.card.getPosition().z - self.white.getPosition().z), 4)

    def assert_public_card(self):
        self.assertFalse((self.state().get("plans") or {}).get("White"))
        self.assertFalse(self.card.isDestroyed())
        self.assertEqual(self.card.getGUID(), self.card_guid)
        self.assertIsNone(self.card.hiders["dz:battle-plan"])
        self.assertTrue(self.card.interactable)
        self.assertFalse(self.card.getLock())
        display = self.game.find("dz:reveal:White:advanced")
        self.assertLess(abs(self.card.getPosition().z - display.getPosition().z), 4)
        self.assertEqual([o.getGUID() for o in self.pieces("dz:supply:treachery")], [self.card_guid])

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

    def prepare(self):
        self.claim()
        self.table.plan(2)
        self.game.onObjectNumberTyped(self.red, "Red", 4)
        self.add_card()
        self.flip("left")
        self.assertTrue(self.white.getLock())
        self.assertTrue(self.card.getLock())
        self.assertFalse(self.card.interactable)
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
        self.assertTrue(self.sides()["right"]["ready"])
        self.assertNotIn("left", self.sides())
        self.turn("right", -15, "Red")
        self.assertEqual(self.sides()["right"]["seat"], 1)
        self.flip("right", "Red")
        self.turn("right", -15, "Red")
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
            self.assertFalse(allows(crest, part))
            self.assertFalse(allows(part, crest))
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

    def test_click_to_plan_adjust_commit_and_reopen_from_the_crest(self):
        self.mark()
        game, lua = self.game, self.table.lua
        game.Player.Action = lua.table_from({"PickUp": 8})
        views = []
        game.Player.White.lookAt = lambda view: views.append(view)
        def click(*pieces, color="White"):
            self.assertFalse(game.onPlayerAction(game.Player[color], 8, lua.table(*pieces)))
            game.flush()

        knob = game.find("dz:dial:White:1")
        click(game.find("dz:battle:left"))
        self.assertEqual(len(views), 1)
        click(self.white, knob)
        click(knob, color="Red")
        self.assertFalse(self.state().get("wheels"))
        click(knob)
        self.assertEqual(self.state()["wheels"]["White"]["counts"][0], 1)
        self.assertIn('image="planWhite', self.white.xml)
        key = re.search('id="(lock[0-9]+)"', self.white.xml)[1]
        game.lockBattlePlan(game.Player.Red, "-1", key)
        self.assertFalse(self.sides()["left"]["ready"])
        game.lockBattlePlan(game.Player.White, "-1", key)
        game.flush()
        self.assertTrue(self.sides()["left"]["ready"])
        self.assertNotIn(">Ready battleplan<", self.white.xml)
        self.assertEqual(len(views), 2)
        click(game.find("dz:battle:left"))
        self.assertFalse(self.sides()["left"]["ready"])
        self.assertEqual(len(views), 3)
        game.lockBattlePlan(game.Player.White, "-1", key)
        self.assertFalse(self.sides()["left"]["ready"])
        self.white.zones = lua.table()
        click(self.white)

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

    def test_any_player_can_cancel_or_resolve_a_claimed_battle(self):
        self.claim()
        self.game.Player.Orange.seated = True
        self.flip("control", "Orange")
        self.assertNotIn("battle", self.state())
        self.assertFalse(self.state().get("battleResults"))
        self.reveal()
        self.flip("left")
        self.flip("control", "Orange")
        self.result("left")

    def test_unassigned_player_can_mark_shift_and_cancel_without_claiming_a_faction(self):
        self.game.Player.Orange.seated = True
        self.mark(color="Orange")
        self.flip("left", "Orange")
        self.assertFalse(self.sides())
        self.turn("control", 15, "Orange")
        self.assertLess(self.state()["battle"]["center"]["z"], 0)
        self.game.find("dz:battle:control").menu["Above the target"]("Orange")
        self.game.flush()
        self.assertGreater(self.state()["battle"]["center"]["z"], 0)
        self.flip("control", "Orange")
        self.assertNotIn("battle", self.state())

    def test_helper_can_ready_a_vacant_faction_without_reassigning_the_side(self):
        self.claim()
        self.game.Player.Red.seated = False
        self.flip("right", "White")
        self.assertTrue(self.sides()["right"]["ready"])
        self.assertEqual(self.sides()["right"]["seat"], 2)
        self.flip("left", "White")
        self.assertEqual(self.state()["battle"]["stage"], "revealed")

    def test_joining_a_vacant_seat_clears_readiness_set_by_a_helper(self):
        self.claim()
        self.game.Player.Red.seated = False
        self.flip("right", "White")
        self.assertTrue(self.sides()["right"]["ready"])
        self.game.Player.Red.seated = True
        self.game.onPlayerChangeColor("Red")
        self.check_revoked("right", self.red)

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
        self.assertIn(">2½<", self.white.xml)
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
        self.assertTrue(self.white.getLock())
        self.assertFalse(self.sides()["left"]["ready"])

    def test_pick_up_a_committed_card_restore_its_size_and_drop_it_again(self):
        self.claim()
        card = self.add_card()
        self.assertFalse(any(o.getGMNotes().startswith("dz:plan:") for o in self.game.getObjects().values()))
        self.assertNotIn("recall", self.white.xml)
        card.held_by_color = "White"
        self.game.onObjectPickUp("White", card)
        self.assertFalse((self.state().get("plans") or {}).get("White"))
        self.assertEqual(dict(card.getScale()), self.original_scale)
        self.assertFalse(card.getLock())
        self.assertEqual(card.getGUID(), self.card_guid)
        card.held_by_color = ""
        self.game.dropOn(card, self.white, "White")
        self.assert_private_card()
        self.table.load(self.state())
        self.assert_private_card()

    def test_return_requires_a_valid_private_wheel(self):
        self.claim()
        self.game.Player.White.lookAt = lambda view: self.fail("An incomplete plan moved the camera")
        self.white.zones = self.table.lua.table()
        self.game.flip(self.white)
        self.assertFalse(self.sides()["left"]["ready"])
        self.assertTrue(self.white.getLock())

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

    def test_another_player_can_claim_with_a_crest_but_a_typed_payment_takes_priority(self):
        self.mark()
        token = self.table.crest
        left = self.game.find("dz:battle:left")
        self.game.dropOn(token, left, "Red")
        self.assertEqual(self.sides()["left"]["seat"], 1)
        self.turn("left", 15, "Red")
        left = self.game.find("dz:battle:left")
        self.game.onObjectNumberTyped(token, "White", 2)
        self.game.dropOn(token, left)
        self.assertNotIn("left", self.sides())
        self.table.balances()
        self.game.dropOn(token, left)
        self.assertEqual(self.sides()["left"]["seat"], 1)

    def test_ready_needs_both_pieces_at_their_private_station(self):
        self.claim()
        private = self.white.zones
        for piece in (self.white, self.add_card()):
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
        self.card.held_by_color = "White"
        self.flip("left")
        self.assertFalse(self.sides()["left"]["ready"])
        self.card.held_by_color = ""
        self.flip("left")
        self.assertTrue(self.sides()["left"]["ready"])

    def test_undo_ready_stops_pending_reveal_and_preserves_hidden_cards(self):
        self.prepare()
        self.flip("left")
        self.assertEqual(self.state()["battle"]["stage"], "preparing")
        self.assertFalse(self.sides()["left"]["ready"])
        self.assertTrue(self.sides()["right"]["ready"])
        self.assert_private_card()
        self.assertFalse(self.state()["wheels"]["White"].get("revealed"))
        self.assertTrue(self.white.getLock())
        self.assertTrue(self.card.interactable)
        self.assertFalse(self.card.getLock())
        self.table.balances(loose=2)
        self.flip("control")
        self.assertNotIn("battle", self.state())
        self.assertTrue(self.red.getLock())
        self.assert_private_card()
        self.table.balances()
        self.mark(6)
        self.assertFalse(self.sides())
        self.assertEqual(self.state()["battle"]["name"], "Valley")

    def test_leaving_a_side_returns_spice_and_retry_reserves_it_again(self):
        self.claim()
        self.table.plan(2)
        self.table.balances(loose=2)
        self.turn("left", -15)
        self.table.balances()
        self.table.load(self.state())
        self.table.balances()
        self.flip("left")
        self.flip("left")
        self.assertTrue(self.sides()["left"]["ready"])
        self.table.balances(loose=2)
        self.flip("control")
        self.table.balances()

    def prepare_both_payments(self):
        self.claim()
        self.table.plan(2)
        red = self.game.find("dz:purse:2")
        for i, count in [(1, 2), (0, 1)]:
            self.game.onObjectNumberTyped(self.game.find("dz:dial:Red:" + str(i)), "Red", count)
        self.add_card()
        self.assertEqual(red.getQuantity(), 2)
        self.assertEqual(self.table.purse.getQuantity(), 8)
        self.assertEqual(self.table.bank.deposits, 0)
        self.flip("left")
        self.flip("right", "Red", 60)
        return red

    def test_both_private_purses_pay_once_before_the_public_flip_finishes(self):
        red = self.prepare_both_payments()
        self.game.flush()
        self.assertEqual(self.state()["battle"]["stage"], "revealed")
        self.assertEqual(self.table.bank.deposits, 3)
        self.table.load(self.state())
        self.flip("control")
        self.assertEqual(self.table.bank.deposits, 3)
        self.assertEqual(red.getQuantity(), 2)
        self.assertEqual(self.table.purse.getQuantity(), 8)

    def test_holding_the_bank_cancels_both_plans_before_either_can_pay(self):
        self.prepare_both_payments()
        self.assertEqual(self.state()["battle"]["stage"], "countdown")
        self.table.bank.held_by_color = "Red"
        self.game.flush(245)
        self.check_both_refunded()
        self.table.bank.held_by_color = ""
        self.flip("left")
        self.flip("right", "Red")
        self.game.flush()
        self.assertEqual(self.state()["battle"]["stage"], "revealed")
        self.assertEqual(self.table.bank.deposits, 3)
        self.assertEqual(self.table.purse.getQuantity(), 8)
        self.assertEqual(self.game.find("dz:purse:2").getQuantity(), 2)

    def test_grabbing_the_bank_during_the_flip_keeps_both_plans_private(self):
        self.prepare_both_payments()
        self.game.flush(245)
        self.assertEqual(self.state()["battle"]["stage"], "opening")
        self.table.bank.held_by_color = "White"
        self.game.flush()
        self.check_both_refunded()

    def test_manual_and_free_plans_can_reveal_while_the_bank_is_held(self):
        self.claim()
        self.table.plan(1)
        coin = self.table.purse.takeObject()
        coin.zones = self.white.zones
        self.game.dropOn(coin, self.white)
        self.table.balances(loose=1)
        self.table.bank.held_by_color = "Red"
        self.flip("left")
        self.flip("right", "Red")
        self.game.flush()
        self.assertEqual(self.state()["battle"]["stage"], "revealed")
        self.assertFalse(coin.isDestroyed())
        self.table.balances(loose=1)

    def test_loose_spice_cannot_replace_the_payment_on_a_frozen_private_plan(self):
        self.prepare_both_payments()
        self.game.flush(245)
        self.assertEqual(self.state()["battle"]["stage"], "opening")
        coin = self.table.bank.takeObject()
        coin.zones = self.white.zones
        self.game.dropOn(coin, self.white, "White", 0)
        self.assert_private_card()
        self.assertEqual(self.table.purse.getQuantity(), 8)
        self.assertEqual(self.table.bank.deposits, 0)
        self.game.flush()
        self.assertEqual(self.state()["battle"]["stage"], "revealed")
        self.assertEqual(self.table.bank.deposits, 3)
        self.assertFalse(coin.isDestroyed())

    def check_both_refunded(self):
        self.assertEqual(self.state()["battle"]["stage"], "preparing")
        self.table.balances()
        self.assert_private_card()
        for side, color in [("left", "White"), ("right", "Red")]:
            self.assertFalse(self.sides()[side]["ready"])
            self.assertFalse(self.state()["wheels"][color].get("revealed"))
            self.assertFalse(self.pieces(f"dz:reveal:{color}:advanced"))
            self.assertFalse(self.pieces(f"dz:battle-spice:{color}"))

    def test_moved_card_stops_both_wheels_before_reveal(self):
        self.prepare()
        self.card.setPosition(self.table.lua.table(0, 1, 0))
        self.game.flush()
        play = self.state()
        self.assertEqual(play["battle"]["stage"], "preparing")
        for color in ("White", "Red"):
            self.assertFalse(play["wheels"][color].get("revealed"))
        self.assertFalse(self.card.isDestroyed())
        self.assertEqual(self.card.getGUID(), self.card_guid)
        self.assertTrue(self.white.getLock())
        self.assertTrue(self.red.getLock())
        self.table.balances()

    def check_revoked(self, key, wheel):
        self.game.flush()
        play = self.state()
        self.assertEqual(play["battle"]["stage"], "preparing")
        self.assertFalse(play["battle"]["sides"].get(key, {}).get("ready"))
        self.assertTrue(wheel.getLock())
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
        self.assert_private_card()

    def test_seat_replacement_stops_countdown(self):
        self.prepare()
        self.game.Player.White.steam_id = "replacement"
        self.game.onPlayerChangeColor("White")
        self.check_revoked("left", self.white)
        self.assert_private_card()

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
        self.assert_private_card()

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

    def test_four_real_cards_and_three_leaders_follow_the_same_public_wheel(self):
        self.claim()
        game, lua = self.game, self.table.lua
        card = game.find("dz:supply:treachery")
        card_data = payment.to_python(card.getData())
        cards = [card] + [game.spawnObjectData(lua.table_from({"data": card_data}, recursive=True))
                          for _ in range(3)]
        leaders = []
        for i in range(3):
            data = dict(Name="Custom_Tile", Nickname=f"Leader {i}", GMNotes="dz:leader:1",
                        CustomImage=dict(ImageURL=f"https://dune.zone/leader-{i}.jpg"),
                        Transform=dict(posX=0, posY=1, posZ=0, scaleX=.9, scaleY=1, scaleZ=.9))
            leaders.append(game.spawnObjectData(lua.table_from({"data": data}, recursive=True)))
        groups = {"card": cards, "leader": leaders}
        for pieces in groups.values():
            for piece in pieces:
                piece.zones = self.white.zones
                game.dropOn(piece, self.white, "White")

        def ids(kind):
            return {piece.getGUID() for piece in groups[kind]}

        saved = self.state()
        for kind in groups:
            self.assertEqual({e["guid"] for e in saved["plans"]["White"] if e["kind"] == kind}, ids(kind))
        self.table.load(saved)
        self.flip("left")
        self.flip("right", "Red")
        self.assertEqual(self.state()["battle"]["stage"], "revealed")
        face = game.find("dz:reveal:White:advanced")
        for kind, pieces in groups.items():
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
        self.assertTrue(white[1].CustomMesh.MeshURL.startswith(root + "crest.obj"))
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
