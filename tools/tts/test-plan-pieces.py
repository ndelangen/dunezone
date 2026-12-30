"""Move real cards and leaders onto and off the private battle wheel."""

import unittest
from importlib import import_module
from unittest.mock import patch


plans = import_module("test-plan")


class PlanPiecesTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        plans.PlanTest.setUpClass()

    def start(self, mode="advanced"):
        plan = plans.PlanTest()
        self.game = plan.start(mode)
        self.table, self.wheel, self.red, self.lua = plan.table, plan.wheel, plan.red, plan.lua
        self.leader = self.game.find("First")
        self.deck = self.game.find("dz:supply:treachery")
        self.public = []
        self.game.printToAll = lambda text, *args: self.public.append(text)

    def entries(self, color="White"):
        return (self.table.state().get("plans") or {}).get(color) or []

    def ids(self, color="White"):
        return [entry["guid"] for entry in self.entries(color)]

    def place(self, piece, *, color="White", wheel=None, duration=None):
        target = wheel or self.wheel
        piece.zones = target.zones
        self.game.dropOn(piece, target, color, duration)

    def pick(self, piece, color="White"):
        piece.held_by_color = color
        self.game.onObjectPickUp(color, piece)
        self.game.flush()
        piece.held_by_color = None
        self.assertNotIn(piece.getGUID(), self.ids(color))
        self.assertFalse(piece.getLock())

    def assert_draggable_original(self, piece, original):
        guid, scale, tag = original
        self.assertFalse(piece.isDestroyed())
        self.assertIsNotNone(self.game.getObjectFromGUID(guid))
        self.assertFalse(piece.getLock())
        self.assertIsNot(piece.interactable, False)
        if piece.type == "Card":
            self.assertLess(piece.getScale().x, scale["x"])
        self.assertFalse(piece.use_gravity)
        self.pick(piece)
        self.assertTrue(piece.use_gravity)
        self.assertEqual(piece.getGUID(), guid)
        self.assertEqual(dict(piece.getScale()), scale)
        self.assertEqual(piece.getGMNotes(), tag)

    def check_dial_artwork(self):
        self.assertFalse(any(o.getGMNotes().startswith("dz:plan:") for o in self.game.getObjects().values()))
        card = self.deck.takeObject()
        pieces = (self.leader, card)
        originals = [(o.getGUID(), dict(o.getScale()), o.getGMNotes()) for o in pieces]
        before = dict(self.wheel.getPosition())
        for piece in pieces:
            self.place(piece)
        self.assertEqual(self.ids(), [o.getGUID() for o in pieces])
        self.assertEqual([entry["kind"] for entry in self.entries()], ["leader", "card"])
        self.game.onObjectNumberTyped(self.wheel, "White", 6)
        self.assertIn(">6<", self.wheel.xml)
        for piece, original in zip(pieces, originals):
            self.assert_draggable_original(piece, original)
        self.assertFalse(self.entries())
        self.assertFalse(self.public)
        self.assertEqual(dict(self.wheel.getPosition()), before)

    def test_artwork_is_the_original_draggable_piece_in_each_dialing_mode(self):
        for mode in ("advanced", "basic", "gf92", "kiss"):
            with self.subTest(mode=mode):
                self.start(mode)
                self.check_dial_artwork()

    def test_identical_cards_can_be_removed_individually_and_the_fan_recentres(self):
        self.start()
        first, second = self.deck.takeObject(), self.deck.takeObject()
        second.data.CardID, second.data.CustomDeck = first.data.CardID, first.data.CustomDeck
        scale = dict(first.getScale())
        self.place(first)
        centered = dict(first.getPosition())
        self.place(self.leader)
        self.place(second)
        self.assertNotEqual(first.getPosition().x, second.getPosition().x)
        self.pick(first)
        self.assertEqual(dict(first.getScale()), scale)
        self.assertCountEqual(self.ids(), [second.getGUID(), self.leader.getGUID()])
        self.assertAlmostEqual(second.getPosition().x, centered["x"])
        self.assertAlmostEqual(second.getPosition().z, centered["z"])
        self.pick(second)
        self.assertEqual(self.ids(), [self.leader.getGUID()])

    def fan(self, cards):
        return [(dict(card.getPosition()), dict(card.getRotation()), dict(card.getScale())) for card in cards]

    def four_card_plan(self):
        self.start()
        cards = [self.deck.takeObject() for _ in range(4)]
        scales = {card.getGUID(): dict(card.getScale()) for card in cards}
        for card in cards[:3]:
            self.place(card)
        self.assertEqual(len(self.ids()), 3)
        three = self.fan([self.game.getObjectFromGUID(guid) for guid in self.ids()])
        self.place(cards[3])
        self.assertEqual(len(self.ids()), 4)
        return [self.game.getObjectFromGUID(guid) for guid in self.ids()], scales, three

    def move_to_hand(self, card):
        hand = next(o for o in self.game.Hands.getHands().values() if o.data.FogColor == "White")
        hand.cards = self.lua.table(card)
        pos = hand.getPosition()
        card.setPosition(self.lua.table(pos.x, pos.y, pos.z))
        card.zones = self.lua.table(hand, self.table.private)
        return hand

    def assert_in_hand(self, card, hand, scale):
        self.assertEqual(dict(card.getPosition()), dict(hand.getPosition()))
        self.assertEqual(dict(card.getScale()), scale)
        self.assertTrue(card.use_gravity)
        self.assertIsNone(card.hiders["dz:battle-plan"])
        hidden = set(card.hiders["dz:hand:" + hand.getGUID()].values())
        self.assertIn("Red", hidden)
        self.assertNotIn("White", hidden)

    def test_drawing_any_card_straight_to_hand_recentres_the_fan(self):
        for slot in range(4):
            with self.subTest(slot=slot):
                cards, scales, three = self.four_card_plan()
                card = cards.pop(slot)
                hand = self.move_to_hand(card)
                hand.type = "Hand"
                # Native Draw can skip both pickup and drop.
                self.game.onObjectEnterZone(hand, card)
                self.game.flush()
                self.assertEqual(self.ids(), [o.getGUID() for o in cards])
                self.assertEqual(self.fan(cards), three)
                self.assert_in_hand(card, hand, scales[card.getGUID()])

    def test_reload_recentres_the_fan_when_a_card_is_missing_or_already_in_hand(self):
        for in_hand in (False, True):
            with self.subTest(in_hand=in_hand):
                cards, scales, three = self.four_card_plan()
                saved = self.table.state()
                card = cards.pop(1)
                if in_hand:
                    hand = self.move_to_hand(card)
                else:
                    self.game.onObjectDestroy = None
                    card.destruct()
                self.game.discardCallbacks()
                self.table.load(saved)
                self.assertEqual(self.ids(), [o.getGUID() for o in cards])
                self.assertEqual(self.fan(cards), three)
                if in_hand:
                    self.assert_in_hand(card, hand, scales[card.getGUID()])

    def test_an_opponents_hand_cannot_remove_a_card_from_the_plan(self):
        self.start()
        card = self.deck.takeObject()
        self.place(card)
        hand = next(o for o in self.game.Hands.getHands().values() if o.data.FogColor == "Red")
        self.game.onObjectEnterZone(hand, card)
        self.game.flush()
        self.assertEqual(self.ids(), [card.getGUID()])
        self.assertIn("Red", card.hiders["dz:battle-plan"].values())

    def test_a_hand_event_cannot_release_a_pledged_card(self):
        stage = import_module("test-battle-stage").BattleStageTest()
        stage.setUp()
        stage.claim()
        card = stage.add_card()
        stage.flip("left")
        hand = next(o for o in stage.game.Hands.getHands().values() if o.data.FogColor == "White")
        stage.game.onObjectEnterZone(hand, card)
        stage.game.flush()
        self.assertTrue(stage.sides()["left"]["ready"])
        self.assertTrue(card.getLock())
        stage.assert_private_card()

    def assert_reachable(self, cards, leaders):
        self.assertEqual(len({o.getPosition().x for o in cards}), 4)
        self.assertEqual(len({o.getPosition().x for o in leaders}), 3)
        self.assertEqual(len({o.getRotation().y for o in cards}), 4)
        zone = self.table.private
        for piece in cards + leaders:
            pos, half = piece.getPosition(), piece.getScale().x
            self.assertLess(abs(pos.x - zone.getPosition().x) + half, zone.getScale().x / 2)
            self.assertLess(abs(pos.z - zone.getPosition().z) + half, zone.getScale().z / 2)
            self.assertFalse(piece.getLock())
            self.assertIsNot(piece.interactable, False)

    def test_four_cards_and_three_leaders_are_individually_reachable(self):
        self.start()
        cards = [self.deck.takeObject() for _ in range(4)]
        leaders = self.leader_stack()
        before = {o.getGUID(): dict(o.getScale()) for o in cards + leaders}
        for piece in cards + leaders:
            self.place(piece)
        self.assertCountEqual(self.ids(), before)
        self.assert_reachable(cards, leaders)
        self.table.load(self.table.state())
        self.assertCountEqual(self.ids(), before)
        for piece in (cards[1], leaders[0], cards[0], leaders[1], cards[3], cards[2], leaders[2]):
            self.pick(piece)
            self.assertEqual(dict(piece.getScale()), before.pop(piece.getGUID()))
            self.assertCountEqual(self.ids(), before)
        self.assertFalse(self.public)

    def leader_stack(self):
        return [self.game.find(name) for name in ("First", "Second", "Reserve")]

    def test_middle_leader_carries_only_the_leader_above_it_back_to_their_slots(self):
        self.start()
        top, middle, bottom = self.leader_stack()
        card = self.deck.takeObject()
        homes = self.fan([top, middle])
        for piece in (top, card, middle, bottom):
            self.place(piece)
        self.assertGreater(top.getPosition().y, middle.getPosition().y)
        middle.held_by_color = "White"
        self.game.onObjectPickUp("White", middle)
        for x in (-2, -3.2):
            middle.setPosition(self.lua.table(x, 2, self.wheel.getPosition().z))
            self.game.flush(2)
            self.assertEqual(self.ids(), [card.getGUID(), bottom.getGUID()])
            self.assertAlmostEqual(top.getPosition().x, x)
            self.assertGreater(top.getPosition().y, middle.getPosition().y)
            self.assertTrue(top.getLock())
            self.assertFalse(top.interactable)
        middle.held_by_color = ""
        top.zones = self.lua.table()
        self.game.onObjectDrop("White", middle)
        top.zones = self.wheel.zones
        self.game.flush()
        for piece, (pos, _, scale) in zip((top, middle), homes):
            self.assertAlmostEqual(piece.getPosition().x, pos["x"])
            self.assertAlmostEqual(piece.getPosition().z, pos["z"])
            self.assertEqual(dict(piece.getScale()), scale)
            self.assertFalse(piece.getLock())
            self.assertTrue(piece.interactable)
            self.assertIsNone(piece.hiders["dz:battle-plan"])

    def return_stack_to_wheel(self, leaders):
        bottom = leaders[-1]
        bottom.held_by_color = "White"
        self.game.onObjectPickUp("White", bottom)
        bottom.held_by_color = ""
        self.place(bottom)
        self.assertEqual(self.ids(), [o.getGUID() for o in leaders])

    def test_bottom_leader_returns_the_stack_in_order_or_drops_it_on_the_board(self):
        self.start()
        leaders = self.leader_stack()
        original = [dict(o.getScale()) for o in leaders]
        for piece in leaders:
            self.place(piece)
        bottom = leaders[-1]
        self.return_stack_to_wheel(leaders)
        bottom.held_by_color = "White"
        self.game.onObjectPickUp("White", bottom)
        bottom.setPosition(self.lua.table(4, 2, 5))
        for piece in leaders:
            piece.zones = self.lua.table()
        self.game.flush(3)
        self.assertFalse(self.ids())
        self.assertEqual(len({o.getPosition().y for o in leaders}), 3)
        bottom.held_by_color = ""
        self.game.onObjectDrop("White", bottom)
        self.game.flush()
        for piece, scale in zip(leaders, original):
            self.assertEqual(dict(piece.getScale()), scale)
            self.assertFalse(piece.getLock())
            self.assertTrue(piece.use_gravity)
            self.assertAlmostEqual(piece.getPosition().x, 4)
            self.assertAlmostEqual(piece.getPosition().z, 5)
        bottom.setPosition(self.lua.table(10, 2, 5))
        self.game.flush()
        self.assertAlmostEqual(leaders[0].getPosition().x, 4)

    def test_reload_during_lift_releases_carried_leaders(self):
        self.start()
        lower = self.game.find("Second")
        self.place(self.leader)
        self.place(lower)
        self.game.onObjectPickUp("Red", lower)
        self.assertEqual(len(self.entries()), 2)
        lower.held_by_color = "White"
        self.game.onObjectPickUp("White", lower)
        self.assertTrue(self.leader.getLock())
        saved = self.table.state()
        self.game.discardCallbacks()
        lower.held_by_color = ""
        self.table.load(saved)
        self.assertFalse(self.entries())
        self.assertFalse(self.table.state().get("leaderLifts"))
        self.assertFalse(self.leader.getLock())
        self.assertTrue(self.leader.interactable)
        self.assertTrue(self.leader.use_gravity)
        self.assertIsNone(self.leader.hiders["dz:battle-plan"])

    def test_sealed_leaders_cannot_be_lifted_even_by_the_owner(self):
        stage = import_module("test-battle-stage").BattleStageTest()
        with patch.object(plans.payment, "responses", return_value=plans.fixtures()):
            stage.setUp()
        stage.claim()
        top, lower = [stage.game.find(name) for name in ("First", "Second")]
        for piece in (top, lower):
            piece.zones = stage.white.zones
            stage.game.dropOn(piece, stage.white)
        stage.table.plan(2)
        stage.flip("left")
        before = stage.state()["plans"]["White"]
        self.assertEqual(len(before), 2)
        stage.game.onObjectPickUp("White", lower)
        self.assertEqual(stage.state()["plans"]["White"], before)
        self.assertTrue(top.getLock())
        self.assertTrue(lower.getLock())
        self.assertFalse(stage.state().get("leaderLifts"))

    def test_roles_sort_stably_and_a_fifth_card_cannot_change_the_preview(self):
        self.start()
        other, first, weapon, second = [self.deck.takeObject() for _ in range(4)]
        extra = self.game.spawnObjectData(self.lua.table(data=self.game.decode(self.game.encode(weapon.getData()))))
        weapon.memo = "dz:battle:1"
        first.memo = second.memo = "dz:battle:2"
        extra.memo = "dz:battle:1"
        for piece in (other, first, self.leader, weapon, second):
            self.place(piece)
        order = [weapon, first, second, other]

        def check():
            self.assertEqual([it["guid"] for it in self.entries() if it["kind"] == "card"],
                             [o.getGUID() for o in order])
            self.assertEqual(order, sorted(order, key=lambda o: o.getPosition().x))

        check()
        self.place(extra)
        self.assertNotIn(extra.getGUID(), self.ids())
        check()
        self.pick(first)
        order.remove(first)
        check()
        self.place(extra)
        order.insert(1, extra)
        check()

    def test_reload_resets_the_fan_after_native_collisions_before_lua_starts(self):
        self.start()
        card = self.deck.takeObject()
        self.place(card)
        self.place(self.deck.takeObject())
        position, yaw = dict(card.getPosition()), card.getRotation().y
        saved = self.table.state()
        card.setPosition(self.lua.table(0, -2, 0))
        card.setRotation(self.lua.table(14, 56, 22))
        moves = []
        card.setVelocity = lambda v: moves.append(tuple(v.values()))
        card.setAngularVelocity = card.setVelocity
        lookup = self.game.getObjectFromGUID
        self.game.getObjectFromGUID = lambda guid: None if guid == card.getGUID() else lookup(guid)
        self.table.load(saved)
        self.assertIn(card.getGUID(), self.ids())
        self.assertEqual(dict(card.getPosition()), position)
        self.assertAlmostEqual(card.getRotation().y, yaw)
        self.assertIn((0, 0, 0), moves)
        self.assertFalse(self.game.tryObjectRotate(card, yaw+30, 0, "White", yaw, 0))
        self.assertFalse(self.game.tryObjectRotate(card, yaw, 180, "White", yaw, 0))

    def test_drop_the_same_piece_again_never_shrinks_it_twice(self):
        self.start()
        card = self.deck.takeObject()
        original = dict(card.getScale())
        self.place(card)
        reduced = dict(card.getScale())
        for _ in range(3):
            self.pick(card)
            self.assertEqual(dict(card.getScale()), original)
            self.place(card)
            self.assertEqual(dict(card.getScale()), reduced)
            self.assertEqual(self.ids(), [card.getGUID()])
        self.pick(card)
        self.assertEqual(dict(card.getScale()), original)

    def test_pickup_before_the_drop_settles_cancels_the_pending_pose(self):
        self.start()
        card = self.deck.takeObject()
        original = dict(card.getScale())
        self.place(card, duration=0)
        card.held_by_color = "White"
        self.game.onObjectPickUp("White", card)
        card.setPosition(self.lua.table(-3, 1, -32))
        self.game.flush()
        self.assertFalse(self.entries())
        self.assertEqual(dict(card.getScale()), original)
        self.assertEqual(card.getPosition().x, -3)

    def test_second_drop_cannot_pull_a_card_out_of_a_players_grip(self):
        self.start()
        held, fresh = self.deck.takeObject(), self.deck.takeObject()
        self.place(held)
        original = dict(fresh.getScale())
        held.held_by_color = "White"
        held.setPosition(self.lua.table(-3, 1, -32))
        # TTS has reported the second drop before the first pickup callback.
        self.place(fresh)
        self.assertEqual(held.getPosition().x, -3)
        self.assertEqual(dict(fresh.getScale()), original)
        self.assertNotIn(fresh.getGUID(), self.ids())
        self.pick(held)
        self.place(fresh)
        self.assertEqual(self.ids(), [fresh.getGUID()])

    def test_card_returns_to_hand_and_leader_to_its_own_slot(self):
        self.start()
        card = self.deck.takeObject()
        position = dict(self.leader.getPosition())
        for piece in (self.leader, card):
            self.place(piece)
            self.pick(piece)
        hand = next(o for o in self.game.Hands.getHands().values() if o.data.FogColor == "White")
        card.zones = self.lua.table(hand, self.table.private)
        self.game.dropOn(card, hand)
        self.game.onObjectEnterZone(hand, card)
        self.leader.setPosition(self.lua.table(-3.2, 1, self.wheel.getPosition().z))
        self.game.onObjectDrop("White", self.leader)
        self.game.flush()
        self.assertFalse(self.entries())
        self.assertFalse(card.isDestroyed())
        self.assertAlmostEqual(self.leader.getPosition().x, position["x"])
        self.assertAlmostEqual(self.leader.getPosition().z, position["z"])

    def test_reload_preserves_identity_and_the_scale_to_restore_on_pickup(self):
        self.start()
        piece = self.deck.takeObject()
        piece.setScale(self.lua.table(.95, .72, .96))
        original = dict(piece.getScale())
        self.place(piece)
        self.place(self.leader)
        before = self.ids()
        small = dict(piece.getScale())
        for _ in range(2):
            self.game.discardCallbacks()
            self.table.load(self.table.state())
            self.assertEqual(self.ids(), before)
            self.assertEqual(dict(piece.getScale()), small)
            self.assertFalse(piece.getLock())
        self.pick(piece)
        self.assertEqual(dict(piece.getScale()), original)
        self.assertEqual(self.ids(), [self.leader.getGUID()])

    def test_redirecting_an_opponents_piece_cannot_change_a_plan(self):
        self.start()
        card = self.deck.takeObject()
        self.place(card, color="Red")
        self.place(self.leader, color="Red", wheel=self.red)
        self.assertFalse(self.entries())
        self.assertFalse(self.entries("Red"))
        self.place(card, color="Red", wheel=self.red)
        self.assertEqual(self.ids("Red"), [card.getGUID()])
        self.assertFalse(self.entries())
        self.pick(card, "Red")
        self.assertFalse(self.public)

    def test_owner_only_pickup_and_visibility_survive_reload_and_countdown(self):
        stage = import_module("test-battle-stage").BattleStageTest()
        stage.setUp()
        game, lua = stage.game, stage.table.lua
        game.Player.Action = lua.table_from({"PickUp": 8})
        stage.prepare()
        card = stage.card

        def permits(color, *pieces):
            return game.onPlayerAction(game.Player[color], 8, lua.table(*pieces))

        def private():
            hidden = set(card.hiders["dz:battle-plan"].values())
            self.assertTrue({"Grey", "Black", "Red"}.issubset(hidden))
            self.assertNotIn("White", hidden)
            self.assertFalse(permits("Red", card))
            self.assertFalse(permits("Red", game.find("dz:faction:2"), card))

        private()
        self.assertFalse(permits("White", card))
        game.discardCallbacks()
        card.hiders = lua.table()
        stage.table.load(stage.state())
        private()
        self.assertTrue(permits("White", card))
        drops = []
        card.drop = lambda: drops.append(card.getGUID())
        before = dict(card.getPosition())
        card.setPosition(lua.table(1, 1, 1))
        game.onObjectPickUp("Red", card)
        self.assertEqual(dict(card.getPosition()), before)
        self.assertEqual(drops, [card.getGUID()])
        stage.assert_private_card()
        game.onObjectPickUp("White", card)
        self.assertIsNone(card.hiders["dz:battle-plan"])
        self.assertEqual(dict(card.getScale()), stage.original_scale)

    def test_missing_ambiguous_or_reversed_fog_rejects_the_drop(self):
        self.start()
        card = self.deck.takeObject()
        original = dict(card.getScale())
        white, red = self.table.private, self.red.zones[1]
        for zones in ((), (red,), (white, red)):
            self.wheel.zones = self.lua.table(*zones)
            self.place(card)
            self.assertFalse(self.entries())
            self.assertEqual(dict(card.getScale()), original)
        self.wheel.zones = self.lua.table(white)
        white.data.FogReverseHiding = True
        self.place(card)
        self.assertFalse(self.entries())
        self.assertFalse(self.public)

    def test_basic_plan_ignores_spice_and_a_deck(self):
        self.start("basic")
        for piece in (self.table.purse.takeObject(), self.deck):
            original = dict(piece.getScale())
            self.place(piece)
            self.assertFalse(self.entries())
            self.assertEqual(dict(piece.getScale()), original)

    def test_lost_piece_on_reload_cannot_claim_an_identical_card(self):
        self.start()
        first, other = self.deck.takeObject(), self.deck.takeObject()
        other.data.CardID, other.data.CustomDeck = first.data.CardID, first.data.CustomDeck
        original = dict(other.getScale())
        self.place(first)
        self.place(self.leader)
        saved = self.table.state()
        first.destruct()
        self.game.discardCallbacks()
        self.table.load(saved)
        self.assertEqual(self.ids(), [self.leader.getGUID()])
        self.assertEqual(dict(other.getScale()), original)


if __name__ == "__main__":
    unittest.main()
