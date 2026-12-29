"""Exercise private traitor withdrawals against the compiled setup script."""

import importlib
import json
import math
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, to_python

cards = importlib.import_module("test-opening-cards")

FIXTURE = """
begin(8)
returns = Returns
play.count, play.ring = 2, {3, 11}
white = spawnObjectData({data={Name="HandTrigger", GMNotes="dz:hand", FogColor="White"}})
red = spawnObjectData({data={Name="FogOfWarTrigger", GMNotes="dz:private", FogColor="Red"}})
function take(card, zone, color)
    card.zones = {zone}
    card.held_by_color = color
    Returns.pick(play, card, color)
    card.zones = {}
    Returns.withdraw(play, zone, card)
end
function release(card, color)
    card.held_by_color = nil
    Returns.drop(play, card, color)
end
function dealTraitors()
    play.opening.count = 4
    act("deal")
    assert(#hands.White == 4 and #hands.Red == 4)
    -- Keep native card IDs when the simulated deck takes ownership.
    for _, hand in pairs(hands) do
        for _, card in ipairs(hand) do card.data.GUID = card.getGUID() end
    end
end
function dragTraitor(color)
    local card = hands[color][1]
    card.held_by_color = color
    onObjectPickUp(color, card)
    table.remove(hands[color], 1)
    card.setPosition({3,1,5})
    card.held_by_color = nil
    onObjectDrop(color, card)
    return card.getGUID()
end
function proceed()
    OpeningCards.pack(play, function(problem)
        assert(not problem, problem)
        play.opening.index = 2
    end)
end
function packedDecks()
    return SharedCase.find().getData().ContainedObjects
end
function spot(seat)
    local p, theta = Ring.snap(play.ring[seat])
    return p[1]*12.6/ringRadius, p[3]*12.6/ringRadius, theta
end
"""


class ReturnsTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        compiled = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))
        cls.script = compiled["LuaScript"] + cards.FIXTURE + FIXTURE

    def setUp(self):
        lua = self.lua = LuaRuntime()
        self.g = lua.globals()
        self.execute = lua.execute
        self.g.encode = lambda value: json.dumps(to_python(value))
        self.g.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        self.execute(TABLE + cards.CARDS)
        self.execute(self.script)

    def check_slot(self, piece, seat):
        x, z, angle = self.g.spot(seat)
        pos = piece.getPosition()
        self.assertAlmostEqual(pos.x, x)
        self.assertAlmostEqual(pos.z, z)
        self.assertAlmostEqual(math.hypot(pos.x, pos.z), 12.6)
        self.assertEqual(piece.getRotation().y, angle)
        self.assertTrue(piece.is_face_down)

    def test_flip_returns_one_traitor_to_its_owners_sector(self):
        self.execute("""
            act("deal")
            a = hands.Red[1]
            assert(setupCards.kept().Red == 2)
            -- TTS removes the card from the native hand when it moves out.
            local move = a.setPosition
            a.setPosition = function(position)
                assert(a.is_face_down, "The traitor left the hand face up")
                move(position)
                if hands.Red[1] == a then table.remove(hands.Red, 1) end
            end
            a.setPositionSmooth = a.setPosition
            allowed = tryObjectRotate(a, 0, 180, "Green", 0, 0)
            flush()
        """)
        self.assertIs(self.g.allowed, False)
        self.check_slot(self.g.a, 2)
        self.assertEqual(self.g.play.opening.returned[self.g.a.getGUID()], 2)
        self.assertEqual(to_python(self.g.setupCards.kept()), {"White": 2, "Red": 1})
        self.assertIsNone(self.g.returns.inTransit(self.g.a))

    def test_a_face_down_traitor_returns_on_one_flip_and_stays_face_down(self):
        self.execute("""
            act("deal")
            a = hands.White[1]
            a.setRotation({0,0,180})
            assert(not tryObjectRotate(a, 0, 0, "White", 0, 180))
            flush()
        """)
        self.check_slot(self.g.a, 1)

    def test_only_a_full_flip_during_traitor_setup_returns_a_card(self):
        self.execute("""
            act("deal")
            a = hands.White[1]
            assert(tryObjectRotate(a, 15, 0, "White", 0, 0))
            assert(tryObjectRotate(a, 0, 15, "White", 0, 0))
            a.setRotation({0,0,165})
            assert(tryObjectRotate(a, 0, 180, "White", 0, 165))
            flush()
            a.setRotation({0,0,0})
            play.opening.index = 2
            assert(tryObjectRotate(a, 0, 180, "White", 0, 0))
            flush()
        """)
        self.assertEqual(self.g.a.getPosition().z, 23)
        self.assertIsNone(self.g.play.opening.returned)

    def test_flipping_a_skill_or_a_traitor_outside_the_hand_does_not_return_it(self):
        self.execute("""
            skill = pile("dz:supply:leaderSkills", 1)
            skill.setRotation({0,0,0})
            table.insert(hands.White, skill)
            deck = pile("dz:traitors", 2)
            table.insert(hands.White, deck)
            loose = pile("dz:traitors", 1)
            loose.setRotation({0,0,0})
            assert(tryObjectRotate(skill, 0, 180, "White", 0, 0))
            assert(tryObjectRotate(deck, 180, 0, "White", 180, 180))
            assert(tryObjectRotate(loose, 0, 180, "White", 0, 0))
            loose.zones = {red}
            assert(tryObjectRotate(loose, 0, 180, "Red", 0, 0))
            flush()
        """)
        for piece in (self.g.skill, self.g.deck, self.g.loose):
            self.assertEqual(piece.getPosition().x, 5)
        self.assertIsNone(self.g.play.opening.returned)

    def test_dragging_a_traitor_back_into_the_hand_keeps_it(self):
        self.execute("""
            act("deal")
            a = hands.White[1]
            a.held_by_color = "White"
            onObjectPickUp("White", a)
            -- The hand can still list a card while the pointer turns it over.
            assert(tryObjectRotate(a, 0, 180, "White", 0, 0))
            table.remove(hands.White, 1)
            flush()
            assert(returns.inTransit(a) == "White" and a.is_face_down)
            table.insert(hands.White, a)
            a.held_by_color = nil
            onObjectDrop("White", a)
            flush()
        """)
        self.assertEqual(self.g.a.getPosition().z, 23)
        self.assertIsNone(self.g.play.opening.returned)
        self.assertEqual(self.g.setupCards.kept().White, 2)

    def test_south_return_clears_the_opening_case(self):
        self.execute("""
            play.ring[1] = 4
            a = pile("dz:traitors", 3)
            take(a, white, "White")
            release(a, "White")
            flush()
        """)
        p = self.g.a.getPosition()
        self.assertAlmostEqual(p.x, 0)
        self.assertAlmostEqual(p.z, -11.2)
        self.assertTrue(self.g.a.is_face_down)

    def test_skill_withdrawal_stays_face_down_away_from_the_traitor_pile(self):
        self.execute("""
            a = pile("dz:supply:leaderSkills",1)
            a.setRotation({0,0,0})
            take(a, white, "White")
            assert(a.is_face_down)
            a.setPosition({7,1,5})
            release(a, "White")
            flush()
        """)
        self.assertTrue(self.g.a.is_face_down)
        self.assertEqual(self.g.a.getPosition().x, 7)

    def test_hand_card_remains_face_down_while_held_across_proceed(self):
        self.execute("""
            a = pile("dz:traitors",1)
            a.setRotation({0,180,0})
            a.attachHider = function(key, hidden)
                assert(key=="dz:traitor:withdrawal")
                a.masked = hidden
            end
            take(a, white, "White")
            a.zones = {white}
            proceed()
            flush()
            assert(play.opening.index == 2 and returns.inTransit(a) == "White")
            a.zones = {}
        """)
        self.assertTrue(self.g.a.masked)
        self.assertEqual(self.g.a.held_flip_index, 12)
        self.execute('release(a, "White"); flush()')
        self.assertTrue(self.g.a.is_face_down)
        self.assertFalse(self.g.a.masked)

    def test_owner_controls_the_sector_even_when_the_host_moves_cards(self):
        self.execute("""
            a = pile("dz:traitors",1)
            b = pile("dz:traitors",3)
            take(a, white, "White")
            take(b, red, "White")
            assert(a.is_face_down and b.is_face_down)
            release(a, "White")
            release(b, "White")
            flush()
        """)
        self.check_slot(self.g.a, 1)
        self.check_slot(self.g.b, 2)

    def check_return_deck(self, seat, ids):
        decks = []
        for piece in self.g.getObjects().values():
            if piece.type != "Deck":
                continue
            members = [entry.guid for entry in piece.getObjects().values()]
            if set(ids).intersection(members):
                self.assertCountEqual(members, ids)
                decks.append(piece)
        self.assertEqual(len(decks), 1)
        self.check_slot(decks[0], seat)
        for guid in ids:
            self.assertIsNone(self.g.getObjectFromGUID(guid))
            self.assertEqual(self.g.play.opening.returned[guid], seat)

    def test_three_simultaneous_drops_make_one_face_down_deck(self):
        g = self.g
        g.dealTraitors()
        ids = [g.dragTraitor("White") for _ in range(3)]
        g.flush()
        self.check_return_deck(1, ids)
        self.assertEqual(to_python(g.setupCards.kept()), {"White": 1, "Red": 4})

    def test_native_merge_of_two_returns_still_collects_the_third(self):
        g = self.g
        g.dealTraitors()
        ids = [g.dragTraitor("White") for _ in range(3)]
        g.flush(2)
        pair = [g.getObjectFromGUID(guid) for guid in ids[:2]]
        g.group(self.lua.table(*pair))
        g.flush()
        self.check_return_deck(1, ids)

    def test_reload_between_placement_and_grouping_finishes_the_stack(self):
        g = self.g
        g.dealTraitors()
        ids = [g.dragTraitor("White") for _ in range(3)]
        g.flush(2)
        g.snapshot = g.onSave()
        g.discardCallbacks()
        self.execute(self.script)
        self.g.restore()
        self.check_return_deck(1, ids)

    def test_card_moved_away_before_grouping_stays_where_the_player_put_it(self):
        g = self.g
        g.dealTraitors()
        ids = [g.dragTraitor("White") for _ in range(3)]
        g.flush(2)
        moved = g.getObjectFromGUID(ids.pop())
        self.check_slot(moved, 1)
        g.onObjectPickUp("White", moved)
        moved.setPosition(self.lua.table(0, 1, 4))
        g.onObjectDrop("White", moved)
        g.flush()
        self.check_return_deck(1, ids)
        self.assertFalse(moved.isDestroyed())
        self.assertEqual(dict(moved.getPosition()), {"x": 0, "y": 1, "z": 4})

    def test_staggered_drops_add_the_third_card_to_the_same_deck(self):
        g = self.g
        g.dealTraitors()
        ids = []
        for _ in range(3):
            ids.append(g.dragTraitor("Red"))
            g.flush()
        self.check_return_deck(2, ids)
        self.assertEqual(to_python(g.setupCards.kept()), {"White": 4, "Red": 1})

    def test_flips_and_manual_drops_share_one_deck(self):
        g = self.g
        g.dealTraitors()
        first = g.dragTraitor("White")
        g.flush()
        card = g.hands.White[1]
        second = card.getGUID()
        self.assertIs(g.tryObjectRotate(card, 0, 180, "White", 0, 0), False)
        self.execute("table.remove(hands.White, 1); flush()")
        self.check_return_deck(1, [first, second])
        third = g.dragTraitor("White")
        g.flush()
        self.check_return_deck(1, [first, second, third])

    def test_nearby_cards_and_decks_do_not_join_another_seats_returns(self):
        self.execute("""
            dealTraitors()
            foreign = getObjectFromGUID(dragTraitor("Red"))
            flush()
            stray = pile("dz:traitors", 1)
            stock = pile("dz:traitors", 3)
            skill = pile("dz:supply:leaderSkills", 1)
            local x,z = spot(1)
            for i, piece in ipairs({foreign, stray, stock, skill}) do
                piece.setPosition({x + i*0.2, 1, z})
            end
        """)
        g = self.g
        others = [g.foreign, g.stray, g.stock, g.skill]
        positions = [dict(piece.getPosition()) for piece in others]
        ids = [g.dragTraitor("White") for _ in range(2)]
        g.flush()
        self.check_return_deck(1, ids)
        for piece, position in zip(others, positions):
            self.assertFalse(piece.isDestroyed())
            self.assertEqual(dict(piece.getPosition()), position)
        self.assertEqual(g.stock.getQuantity(), 3)
        self.assertEqual(g.play.opening.returned[g.foreign.getGUID()], 2)

    def test_hidden_and_central_piles_stay_put_and_manual_moves_are_respected(self):
        self.execute("""
            a,b,c = pile("dz:traitors",1),pile("dz:traitors",1),pile("dz:traitors",1)
            for _, item in ipairs({a,b}) do
                take(item, white, "White")
                release(item, "White")
            end
            b.zones = {red}
            flush()
            returns.pick(play, a, "White")
            a.setPosition({0,1,4})
            release(a, "White")
            take(c, white, "White")
            release(c, "White")
            flush()
            assert(not a.isDestroyed() and not b.isDestroyed())
            assert(a.getPosition().x==0 and b.getPosition().x==5)
        """)
        self.assertEqual(self.g.a.getPosition().x, 0)
        self.assertEqual(self.g.b.getPosition().x, 5)
        self.check_slot(self.g.c, 1)

    def test_draw_stack_and_mixed_deck_stay_put(self):
        self.execute("""
            a,b = pile("dz:traitors",1),pile("dz:traitors",2)
            b.data.ContainedObjects[1].GMNotes = "dz:supply:treachery"
            returns.pick(play, a, "White")
            release(a, "White")
            take(b, white, "White")
            release(b, "White")
            flush()
        """)
        for piece in (self.g.a, self.g.b):
            self.assertEqual(piece.getPosition().x, 5)

    def test_pack_checks_the_destination_of_a_last_drop(self):
        self.execute("""
            a,b,c = pile("dz:traitors",1),pile("dz:traitors",1),pile("dz:traitors",1)
            for _, item in ipairs({a,b,c}) do
                take(item, white, "White")
                release(item, "White")
            end
            proceed()
            hands.White[1], b.zones = a, {red}
            flush()
            assert(play.opening.index == 2 and not play.opening.returned)
            assert(hands.White[1] == a and b.zones[1] == red)
            local contents = packedDecks()
            assert(#contents == 1 and contents[1].GMNotes == "dz:traitors")
            assert(#contents[1].ContainedObjects == 2)
            assert(contents[1].ContainedObjects[2].GMNotes == "dz:double-back")
        """)
        self.assertFalse(self.g.a.isDestroyed())
        self.assertFalse(self.g.b.isDestroyed())
        self.assertTrue(self.g.c.isDestroyed())

    def test_phase_exit_clears_stale_withdrawals_and_cancels_return_callbacks(self):
        self.execute("""
            a,b = pile("dz:traitors",1),pile("dz:traitors",1)
            a.attachHider = function(_, hidden) a.masked = hidden end
            take(a, white, "White")
            a.held_by_color = nil
            take(b, white, "White")
            release(b, "White")
            play.opening.returned = {[a.getGUID()]=1}
            returns.leave(play)
            assert(not a.masked and not returns.inTransit(a))
            assert(not play.opening.returned)
            flush()
            assert(not play.opening.returned)
        """)
        self.assertEqual(self.g.b.getPosition().x, 5)

    def test_native_merge_before_the_drop_callbacks(self):
        self.execute("""
            a,b = pile("dz:traitors",1),pile("dz:traitors",1)
            for _, item in ipairs({a,b}) do
                item.data.GUID = item.getGUID()
                take(item, white, "White")
                release(item, "White")
            end
            merged = group({a,b})[1]
            flush()
        """)
        self.check_slot(self.g.merged, 1)
        self.execute("""
            local ids = merged.getObjects()
            local returned = play.opening.returned
            assert(returned[ids[1].guid] == 1 and returned[ids[2].guid] == 1)
            proceed()
            flush()
            assert(play.opening.index == 2 and not play.opening.returned)
        """)
        self.assertTrue(self.g.merged.isDestroyed())

    def test_hand_owner_wins_when_another_shield_overlaps(self):
        self.execute("""
            a = pile("dz:traitors",1)
            hands.White[1], a.zones, a.held_by_color = a, {red}, "Red"
            onObjectPickUp("Red", a)
            hands.White[1], a.zones = nil, {}
            onObjectLeaveZone(red, a)
            release(a, "Red")
            flush()
        """)
        self.check_slot(self.g.a, 1)

    def test_automatic_draw_from_a_private_container_preserves_the_card(self):
        self.execute("""
            a = pile("dz:traitors",1)
            a.setRotation({0,0,0})
            right.zones = {red}
            onObjectLeaveContainer(right, a)
            onObjectDrop("Red", a)
            flush()
        """)
        self.assertFalse(self.g.a.is_face_down)
        self.assertEqual(self.g.a.getPosition().x, 5)

    def test_native_hooks_handle_hand_only_and_deck_extraction(self):
        self.execute("""
            a,b = pile("dz:traitors",1),pile("dz:traitors",1)
            a.setRotation({0,0,0})
            b.setRotation({0,0,0})
            hands.White[1] = a
            onObjectPickUp("White", a)
            assert(a.is_face_down)
            a.zones = {}
            hands.White[1] = nil
            onObjectDrop("White", a)
            right.zones = {red}
            b.held_by_color = "Red"
            onObjectLeaveContainer(right, b)
            assert(b.is_face_down)
            b.held_by_color = nil
            onObjectDrop("Red", b)
            flush()
        """)
        self.check_slot(self.g.a, 1)
        self.check_slot(self.g.b, 2)


if __name__ == "__main__":
    unittest.main()
