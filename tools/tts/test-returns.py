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
        lua = LuaRuntime()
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

    def test_concurrent_returns_stack_at_the_same_crest(self):
        self.execute("""
            a, b = pile("dz:traitors",1), pile("dz:traitors",1)
            for _, item in ipairs({a,b}) do
                take(item, white, "White")
                release(item, "White")
            end
            flush()
        """)
        self.check_slot(self.g.a, 1)
        self.check_slot(self.g.b, 1)
        self.assertGreater(self.g.b.getPosition().y, self.g.a.getPosition().y)

    def test_hidden_and_central_piles_stay_put_and_manual_moves_are_respected(self):
        self.execute("""
            a,b,c = pile("dz:traitors",1),pile("dz:traitors",1),pile("dz:traitors",1)
            for _, item in ipairs({a,b,c}) do
                take(item, white, "White")
                release(item, "White")
            end
            b.zones = {red}
            flush()
            returns.pick(play, a, "White")
            a.setPosition({0,1,4})
            release(a, "White")
            c.zones = {white}
            flush()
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
