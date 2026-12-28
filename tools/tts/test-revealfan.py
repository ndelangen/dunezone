"""Check the real pieces that turn together on each public battle wheel."""

import json
import math
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, to_python


MODULE = Path(__file__).with_name("revealfan.lua").read_text()

PIECES = """
local spawn = spawnObjectData
function spawnObjectData(params)
    local piece = spawn(params)
    local t = piece.data.Transform
    piece.memo = piece.data.Memo
    piece.use_gravity = true
    piece.setRotation = function(v) t.rotX, t.rotY, t.rotZ = v[1], v[2], v[3] end
    piece.setPositionSmooth = function() error("Unexpected flight") end
    piece.replaceCollider = function()
        local collider = {isTrigger=false}
        collider.set = function(key, value) collider[key] = value end
        piece.collider = collider
    end
    piece.replaceCollider()
    piece.getComponentsInChildren = function(kind)
        assert(kind == "Collider")
        return {piece.collider}
    end
    local move = piece.setPosition
    piece.setPosition = function(pos)
        if pos[2] >= 0 then
            assert(not piece.spawning and not piece.loading_custom, "Exposed a loading piece")
            assert(piece.collider.isTrigger, "Raised a solid collider")
        end
        move(pos)
    end
    local take = piece.takeObject
    piece.takeObject = function(args)
        assert(args.smooth == false)
        local drawn = take(args)
        if delayGUID then
            local guid = drawn.getGUID
            drawn.getGUID = function() return "" end
            Wait.frames(function() drawn.getGUID = guid end, .5)
        end
        return drawn
    end
    return piece
end
"""


def axes(piece):
    """Unity rotates each local axis around Z, X and then Y."""
    t = piece.data.Transform
    a, b, c = map(math.radians, (t.rotX, t.rotY, t.rotZ))
    for x, y, z in ((1, 0, 0), (0, 1, 0), (0, 0, 1)):
        x, y = x*math.cos(c) - y*math.sin(c), x*math.sin(c) + y*math.cos(c)
        y, z = y*math.cos(a) - z*math.sin(a), y*math.sin(a) + z*math.cos(a)
        yield x*math.cos(b) + z*math.sin(b), y, z*math.cos(b) - x*math.sin(b)


class RevealFanTest(unittest.TestCase):
    def setUp(self):
        self.lua = LuaRuntime()
        self.game = game = self.lua.globals()
        game.decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        self.lua.execute(TABLE + PIECES)
        self.fan = self.lua.execute(MODULE)
        self.spot = self.lua.table_from(dict(
            x=-3.312, y=1.76, z=-6, sx=.907, lift=.907*2.25,
            cards=[dict(x=-5+i*2.12, z=1, yaw=0) for i in range(3)],
        ), recursive=True)
        self.case = game.spawnObjectData(self.lua.table_from(dict(data=dict(
            Name="Bag", Transform=dict(posX=30, posY=.5, posZ=30), ContainedObjects=[],
        )), recursive=True))

    def take(self, kind="card", count=1, memo=""):
        result = []
        for i in range(1, count+1):
            name = f"{kind} {i}"
            self.case.data.ContainedObjects[1] = self.lua.table_from(dict(
                Name="CardCustom" if kind == "card" else "Custom_Tile", Nickname=name, Memo=memo,
                Transform=dict(scaleX=.9, scaleY=1, scaleZ=.9),
            ), recursive=True)
            self.fan.take(self.case, self.case.getObjects()[1].guid, self.spot, kind, i, count)
            result.append(self.game.find(name))
        self.assertEqual(self.case.getQuantity(), 0)
        return result

    def assert_loose(self, piece):
        self.assertIs(piece.use_gravity, True)
        self.assertIs(piece.collider.isTrigger, False)
        self.assertIs(piece.interactable, True)
        self.assertFalse(piece.getLock())
        self.assertEqual(to_python(piece.getScale()), dict(x=.9, y=1, z=.9))

    def assert_hover(self, card):
        self.assertIs(card.use_gravity, False)
        self.assertIs(card.collider.isTrigger, True)
        self.assertIs(card.interactable, True)
        self.assertFalse(card.getLock())
        self.assertTrue(card.memo.startswith("dz:fan:"))

    def assert_hidden(self, piece):
        self.assertLess(piece.getPosition().y, 0)
        self.assertTrue(piece.getLock())
        self.assertFalse(piece.interactable)
        self.assertTrue(piece.collider.isTrigger)

    def test_whole_group_turns_around_the_wheel_axis_in_place(self):
        pieces = self.take(count=3) + self.take("leader", 2)
        for piece in pieces:
            self.assert_hidden(piece)
        self.game.flush(10)
        for piece in pieces:
            self.assertLess(piece.getPosition().y, 0)
        poses = []
        for angle in (90, 119, 135, 174, 180):
            lift = self.spot.lift * math.sin(math.radians(angle))
            self.fan.pose(self.spot, angle, lift)
            snapshot = []
            for piece in pieces:
                self.assertTrue(piece.getLock())
                self.assertIs(piece.interactable, False)
                self.assertTrue(piece.collider.isTrigger)
                p = piece.getPosition()
                snapshot.append((p.x-self.spot.x, p.y-self.spot.y-lift, p.z-self.spot.z))
                snapshot.extend(axes(piece))
            poses.append((angle, snapshot))
            self.game.flush(1)
        for angle, snapshot in poses[:-1]:
            a = math.radians(angle-180)
            for vector, (x, y, z) in zip(snapshot, poses[-1][1]):
                expected = (x*math.cos(a)-y*math.sin(a), x*math.sin(a)+y*math.cos(a), z)
                self.assertLess(math.dist(vector, expected), 1e-6)
        self.fan.finish(self.spot)
        for i, leader in enumerate(pieces[-2:]):
            self.assert_loose(leader)
            p = leader.getPosition()
            self.assertAlmostEqual(p.x, self.spot.x + .79968 + .36*(i-1/3))
            self.assertAlmostEqual(p.z, self.spot.z - .576)
            self.assertAlmostEqual(p.y, self.spot.y + .21 + (1-i)*.112)

    def test_bottom_pivots_and_face_size_match_one_two_or_three_cards(self):
        for count, ratio in ((1, 1), (2, .8), (3, 1)):
            self.spot.sx = .907*ratio
            cards = self.take(count=count)
            self.fan.finish(self.spot)
            self.game.flush()
            for i, card in enumerate(cards):
                self.assert_hover(card)
                p = card.getPosition()
                k = i - (count-1)/2
                a = math.radians(14*k)
                self.assertAlmostEqual(card.data.Transform.rotY, 180+14*k)
                self.assertAlmostEqual(p.x - .96*ratio*math.sin(a), self.spot.x + .768*ratio*k)
                self.assertAlmostEqual(p.z - .96*ratio*math.cos(a), self.spot.z + 1.608*ratio)
                self.assertAlmostEqual(p.y, self.spot.y - .16 - .034*(count-1-i))
                self.assertAlmostEqual(card.getScale().z*2.75623/.9, 1.92*ratio)
                self.assertAlmostEqual(card.getScale().x*1.9641/.9, 1.368*ratio, places=3)
                card.destruct()

    def test_reload_during_turn_and_after_reveal_then_pick_up(self):
        card, = self.take()
        self.fan.pose(self.spot, 112, 1.1)
        self.game.discardCallbacks()
        self.fan = self.lua.execute(MODULE)
        self.fan.finish(self.game.decode(self.game.encode(self.spot)))
        self.assert_hover(card)
        self.assertAlmostEqual(card.getPosition().y, 1.6)
        self.game.discardCallbacks()
        self.fan = self.lua.execute(MODULE)
        card.use_gravity, card.collider.isTrigger = True, False
        card.loading_custom = True
        self.fan.restore(card)
        self.assert_hidden(card)
        self.game.flush(3)
        card.loading_custom, card.collider.isTrigger = False, False
        self.game.flush()
        self.assert_hover(card)
        self.assertAlmostEqual(card.getPosition().y, 1.6)
        self.fan.pick(card)
        self.assert_loose(card)
        self.assertEqual(card.memo, "")
        self.fan.clear()
        self.assertAlmostEqual(card.getPosition().y, 1.6)

    def test_late_guid_and_callbacks_cannot_recapture_a_picked_card(self):
        self.game.delayGUID = True
        card, = self.take()
        self.game.flush(1)
        self.assertIn(card.getGUID(), self.spot.fan)
        leader, = self.take("leader")
        self.fan.finish(self.spot)
        self.fan.pick(card)
        self.game.flush()
        self.assert_loose(leader)
        self.assert_loose(card)

    def test_reload_before_bag_callback_recovers_both_new_guids_and_memos(self):
        self.game.delayGUID = True
        card, = self.take(memo="original card")
        leader, = self.take("leader", memo="original leader")
        saved = self.game.encode(self.spot)
        self.game.flush(.5)
        self.game.discardCallbacks()
        self.assertNotIn(card.getGUID(), self.spot.fan)
        self.assertNotIn(leader.getGUID(), self.spot.fan)
        self.fan = self.lua.execute(MODULE)
        self.fan.finish(self.game.decode(saved))
        self.game.flush()
        self.assert_hover(card)
        self.assertAlmostEqual(card.getPosition().y, 1.6)
        self.assert_loose(leader)
        self.assertAlmostEqual(leader.getPosition().y, 1.97)
        self.assertEqual(leader.memo, "original leader")
        self.fan.pick(card)
        self.assertEqual(card.memo, "original card")
        self.assert_loose(card)
        self.assertEqual(len(self.game.getObjects()), 3)

    def test_replacement_collider_is_a_trigger_before_first_pose(self):
        card, = self.take()
        self.game.flush(1)
        card.loading_custom = True
        self.assertTrue(self.fan.loading(self.spot))
        self.fan.pose(self.spot, 90, 2)
        self.assert_hidden(card)
        card.replaceCollider()
        card.loading_custom = False
        self.assertFalse(self.fan.loading(self.spot))
        self.fan.pose(self.spot, 120, 1)
        self.assertGreater(card.getPosition().y, 0)
        self.assertTrue(card.collider.isTrigger)
        self.assertTrue(card.getLock())

    def test_import_survives_reload_mid_flip_and_again_after_turn_finishes(self):
        card, = self.take(memo="card")
        leader, = self.take("leader", memo="leader")
        self.game.flush(1)
        self.fan.pose(self.spot, 121, 1)
        self.fan = self.lua.execute(MODULE)
        card.spawning = leader.loading_custom = True
        for piece in (card, leader):
            piece.replaceCollider()
        spot = self.game.decode(self.game.encode(self.spot))
        self.fan.pose(spot, 180, 0)
        self.fan.finish(spot)
        self.assertIsNone(spot.fan)
        for piece in (card, leader):
            self.fan.restore(piece)
            self.assert_hidden(piece)
        self.game.flush(4)
        self.game.discardCallbacks()
        self.fan = self.lua.execute(MODULE)
        for piece in (card, leader):
            self.fan.restore(piece)
            self.assert_hidden(piece)
        card.replaceCollider()
        card.spawning = False
        self.game.flush(4)
        self.assert_hover(card)
        self.assertAlmostEqual(card.getPosition().y, 1.6)
        self.assert_hidden(leader)
        leader.replaceCollider()
        leader.loading_custom = False
        self.game.flush()
        self.assert_loose(leader)
        self.assertAlmostEqual(leader.getPosition().y, 1.97)
        self.assertEqual(leader.memo, "leader")
        self.fan.pick(card)
        self.assert_loose(card)
        self.assertEqual(card.memo, "card")

    def test_clear_only_drops_onto_unoccupied_reserved_slots(self):
        first, second, third = self.take(count=3)
        self.fan.finish(self.spot)
        self.game.flush()
        target = self.spot.cards[1]
        blocker = self.game.spawnObjectData(self.lua.table_from(dict(data=dict(
            Name="Custom_Tile", Transform=dict(posX=target.x, posY=.8, posZ=target.z),
        )), recursive=True))
        second.held_by_color = "White"
        self.fan.clear()
        self.assert_hover(first)
        self.assert_hover(second)
        self.assert_loose(third)
        self.assertEqual(to_python(third.getPosition()), dict(x=self.spot.cards[3].x, y=2, z=1))
        self.assertEqual(to_python(blocker.getPosition()), dict(x=target.x, y=.8, z=1))
        blocker.destruct()
        second.held_by_color = ""
        self.fan.clear()
        self.assert_loose(first)
        self.assert_loose(second)
        self.assertEqual(len(self.game.getObjects()), 4)

    def test_battle_closes_while_cards_are_importing_and_one_slot_fills_later(self):
        first, second = self.take(count=2, memo="prior card memo")
        first.loading_custom = second.loading_custom = True
        self.fan.finish(self.spot)
        self.fan.clear()
        self.game.flush(5)
        for piece in (first, second):
            self.assert_hidden(piece)
        self.game.discardCallbacks()
        self.fan = self.lua.execute(MODULE)
        target = self.spot.cards[2]
        self.game.spawnObjectData(self.lua.table_from(dict(data=dict(
            Name="Custom_Tile", Transform=dict(posX=target.x, posY=.8, posZ=target.z),
        )), recursive=True))
        for piece in (first, second):
            self.fan.restore(piece)
            piece.replaceCollider()
            piece.loading_custom = False
        self.game.flush()
        self.assert_loose(first)
        self.assertEqual(first.memo, "prior card memo")
        self.assertEqual(to_python(first.getPosition()), dict(x=self.spot.cards[1].x, y=2, z=1))
        self.assert_hover(second)
        self.assertAlmostEqual(second.getPosition().y, 1.6)


if __name__ == "__main__":
    unittest.main()
