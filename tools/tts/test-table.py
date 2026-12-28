"""Exercise delayed table colliders, color switches and private zones."""

import json
import math
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE


DELAY = """
local spawn = spawnObjectData
function spawnObjectData(params)
    local o = spawn(params)
    if o.type == "Custom_Model" then o.spawning = true end
    o.setScale = function(v)
        local t = o.data.Transform
        t.scaleX, t.scaleY, t.scaleZ = v[1], v[2], v[3]
    end
    return o
end
function Wait.condition(done, ready)
    local function check()
        if ready() then done() else Wait.frames(check) end
    end
    Wait.frames(check)
end
local nativeHands = Hands.getHands
function Hands.getHands()
    local result = nativeHands()
    table.sort(result, function(a, b)
        if customFirst then return a.getGMNotes() < b.getGMNotes() end
        return a.getGMNotes() > b.getGMNotes()
    end)
    return result
end
for _, player in pairs(Player) do
    if type(player) == "table" then
        local function hands()
            local result = {}
            for _, o in ipairs(nativeHands()) do
                if o.data.FogColor == player.color then table.insert(result, o) end
            end
            -- The native hand index and the enumeration order can disagree.
            table.sort(result, function(a, b) return a.getGMNotes() < b.getGMNotes() end)
            return result
        end
        player.getHandCount = function() return #hands() end
        player.getHandObjects = function(index) return hands()[index].cards or {} end
        player.setHandTransform = function(t, index)
            local o = hands()[index]
            assert(not o.cards)
            o.setPosition({t.position.x, t.position.y, t.position.z})
            o.setRotation({t.rotation.x, t.rotation.y, t.rotation.z})
            o.setScale({t.scale.x, t.scale.y, t.scale.z})
        end
    end
end
"""

SETUP = """
function setTable(count, playing)
    seats = {}
    for i = 1, count do seats[i] = available[i] end
    Tabletop.setup(seats, playing)
    return seats
end
function setColors(colors, reload)
    seats = colors
    if reload then Tabletop.setup(seats, true) else Tabletop.assignHands(seats) end
end
return Tabletop
"""


class TableSupport(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        cls.script = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))["LuaScript"]

    def setUp(self):
        self.lua = LuaRuntime()
        self.game = self.lua.globals()
        self.game.decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        self.lua.execute(TABLE + DELAY)
        self.reload()

    def reload(self):
        self.game.discardCallbacks()
        self.table = self.lua.execute(self.script + SETUP)

    def pieces(self, kind):
        return [o for o in self.game.getObjects().values() if o.type == kind]

    def supported(self, count):
        self.game.flush(2)
        model, = self.pieces("Custom_Model")
        floor, = self.pieces("BlockSquare")
        self.assertEqual(floor.getGMNotes(), "dz:table:support")
        self.assertTrue(floor.getLock())
        self.assertFalse(floor.interactable)
        p, size = floor.getPosition(), floor.getScale()
        self.assertAlmostEqual(p.y + size.y / 2, 0.5)
        for seat in range(1, count + 1):
            for x in (-8, 8):
                for z in (-5.7, 9.3):
                    corner = self.table.station(count, seat, x, z)
                    self.assertLessEqual(abs(corner.x - p.x), size.x / 2)
                    self.assertLessEqual(abs(corner.z - p.z), size.z / 2)
        return model, floor.getGUID()

    def finish(self, model):
        model.spawning, model.loading_custom = False, False
        self.game.flush(2)
        self.assertFalse(self.pieces("BlockSquare"))
        self.assertFalse(model.isDestroyed())

    def test_cold_reload_without_saved_support(self):
        self.game.setTable(6, False)
        model, _ = self.supported(6)
        self.finish(model)
        model.loading_custom = True
        self.reload()
        self.game.setTable(6, True)
        current, _ = self.supported(6)
        self.assertEqual(current.getGUID(), model.getGUID())
        self.finish(current)

    def test_reload_keeps_and_expands_saved_support(self):
        self.game.setTable(16, True)
        model, original = self.supported(16)
        model.spawning, model.loading_custom = False, True
        old = self.game.getObjectFromGUID(original)
        old.setScale(self.lua.table(37, 0.4, 37))
        old.setPosition(self.lua.table(0, 0.28, 0))
        self.reload()
        self.game.setTable(16, True)
        current, restored = self.supported(16)
        self.assertEqual(restored, original)
        self.assertEqual(current.getGUID(), model.getGUID())
        self.finish(current)

    def test_warm_reload_discards_unneeded_support(self):
        self.game.setTable(6, True)
        model, _ = self.supported(6)
        model.spawning = False
        self.reload()
        self.game.setTable(6, True)
        self.assertFalse(self.pieces("BlockSquare"))
        self.assertFalse(model.isDestroyed())

    def test_old_callback_cannot_remove_replacement_support(self):
        for count in range(2, 17):
            self.game.setTable(count, False)
            model, _ = self.supported(count)
            model.spawning, model.loading_custom = False, True
            self.supported(count)
        self.finish(model)

    def zones(self, kind="HandTrigger"):
        objects = self.pieces(kind)
        zones = {o.data.FogColor: o for o in objects}
        self.assertEqual(len(objects), len(zones), "duplicate zones of one color")
        return zones

    def custom_hand(self, color):
        return self.game.spawnObjectData(self.lua.table_from(dict(data=dict(
            Name="HandTrigger", FogColor=color, GMNotes="custom",
            Transform=dict(posX=12, posY=4, posZ=11, rotY=37, scaleX=4, scaleY=2, scaleZ=3),
        )), recursive=True))

    def check_separate(self, first, second):
        # Two rotated rectangles are separate if one of their four axes
        # has a gap between the projections.
        def axes(zone):
            angle, size = math.radians(zone.getRotation().y), zone.getScale()
            c, s = math.cos(angle), math.sin(angle)
            return [(c, -s, size.x / 2), (s, c, size.z / 2)]

        p, q = first.getPosition(), second.getPosition()
        edges = axes(first) + axes(second)
        for x, z, _ in edges:
            extent = sum(abs(x * a + z * b) * length for a, b, length in edges)
            if abs(x * (p.x - q.x) + z * (p.z - q.z)) > extent:
                return
        self.fail(f"{first.data.FogColor} overlaps {second.data.FogColor}")

    def check_chairs(self, colors, private=False):
        zones = self.zones("FogOfWarTrigger" if private else "HandTrigger")
        self.assertEqual(set(zones), set(colors))
        for i, color in enumerate(colors, 1):
            chair = self.table.station(len(colors), i, 0, 0 if private else -7.9)
            zone = zones[color]
            self.assertEqual(zone.getGMNotes(), "dz:private" if private else "dz:hand")
            self.assertAlmostEqual(zone.getPosition().x, chair.x)
            self.assertAlmostEqual(zone.getPosition().z, chair.z)
            self.assertAlmostEqual(zone.getRotation().y, (360 - (i - 1) * 360 / len(colors)) % 360)
        return {color: o.getGUID() for color, o in zones.items()}

    def test_swap_and_new_color_keep_chairs_through_reload(self):
        self.game.setTable(3, False)
        before = self.check_chairs(["White", "Red", "Orange"])
        colors = ["Red", "White", "Pine"]
        target = self.lua.table_from(colors)
        for _ in range(2):
            self.assertTrue(self.table.prepareHands(target, "Mint"))
        temporary = self.zones()
        self.assertEqual(set(temporary), {"Red", "White", "Orange", "Pine", "Mint"})
        for first in temporary.values():
            for second in temporary.values():
                if first is not second:
                    self.check_separate(first, second)
        self.game.setColors(target)
        hands = self.check_chairs(colors)
        self.assertEqual(hands["White"], before["White"])
        self.assertEqual(hands["Red"], before["Red"])
        self.assertEqual(hands["Pine"], temporary["Pine"].getGUID())
        self.assertFalse(self.pieces("FogOfWarTrigger"))
        self.table.privacy(target)
        hidden = self.check_chairs(colors, True)
        self.zones()["Pine"].cards = self.lua.table("secret")
        self.reload()
        self.game.setColors(target, True)
        self.table.privacy(target)
        self.assertEqual(self.check_chairs(colors), hands)
        self.assertEqual(self.check_chairs(colors, True), hidden)
        self.assertEqual(self.zones()["Pine"].cards[1], "secret")

    def test_switch_refuses_to_displace_cards(self):
        self.game.setTable(3, False)
        before = self.check_chairs(["White", "Red", "Orange"])
        self.zones()["Red"].cards = self.lua.table("secret")
        self.assertFalse(self.table.prepareHands(self.lua.table("Sky", "Pink", "Orange"), "Blue"))
        self.assertEqual(self.check_chairs(["White", "Red", "Orange"]), before)
        only_others = self.lua.table("Orange", "Red", "White")
        self.assertTrue(self.table.prepareHands(only_others, "Blue"))
        self.game.setColors(only_others)
        self.assertEqual(self.zones()["Red"].cards[1], "secret")
        self.check_chairs(["Orange", "Red", "White"])

    def test_partial_switch_keeps_occupied_spare_until_vacated(self):
        self.game.setTable(2, False)
        self.assertTrue(self.table.prepareHands(self.lua.table("Mint", "Sky"), "Plum"))
        self.game.Player.Plum.seated = True
        actual = self.lua.table("White", "Sky")
        self.game.setColors(actual)
        self.assertEqual(set(self.zones()), {"White", "Sky", "Plum"})
        self.table.privacy(actual)
        hands = self.zones()
        self.check_separate(hands["White"], hands["Sky"])
        for color in ("White", "Sky"):
            self.check_separate(hands["Plum"], hands[color])
            self.check_separate(hands["Plum"], self.zones("FogOfWarTrigger")[color])
        self.game.Player.Plum.seated = False
        self.game.setColors(actual)
        self.check_chairs(["White", "Sky"])

    def test_last_spare_clears_all_fifteen_occupied_chairs(self):
        colors = self.game.setTable(15, False)
        for color in colors.values():
            self.game.Player[color].seated = True
        self.assertTrue(self.table.prepareHands(colors, "Plum"))
        spare = self.zones()["Plum"]
        # Older saves left the spare on the first participating player's chair.
        first = self.zones()["White"].getPosition()
        spare.setPosition(self.lua.table(first.x, first.y, first.z))
        self.game.Player.Plum.seated = True
        self.game.setColors(colors)
        self.table.privacy(colors)
        self.assertFalse(spare.isDestroyed())
        self.assertEqual(len(self.zones()), 16)
        for kind in ("HandTrigger", "FogOfWarTrigger"):
            for color, zone in self.zones(kind).items():
                if color != "Plum":
                    self.check_separate(spare, zone)

    def test_move_tagged_hand_even_when_native_first_hand_is_custom(self):
        self.game.setTable(2, False)
        managed = self.zones()["Red"]
        custom = self.custom_hand("Red")
        custom.cards = self.lua.table("secret")
        self.game.Player.Red.seated = True
        for count, first in [(9, True), (3, False)]:
            self.game.customFirst = first
            self.game.setTable(count, False)
            self.assertEqual(self.game.Player.Red.getHandCount(), 2)
            self.assertFalse(managed.isDestroyed())
            expected = self.table.station(count, 2, 0, -7.9)
            self.assertAlmostEqual(managed.getPosition().x, expected.x)
            self.assertAlmostEqual(managed.getPosition().z, expected.z)
            self.assertAlmostEqual(managed.getRotation().y, 360 - 360 / count)
            self.assertAlmostEqual(managed.getScale().x, 15 * self.table.scale(count))
            self.assertEqual((custom.getPosition().x, custom.getPosition().z), (12, 11))
            self.assertEqual((custom.getRotation().y, custom.getScale().x), (37, 4))
            self.assertEqual(custom.cards[1], "secret")

    def test_custom_source_destination_or_spare_blocks_switch_before_spawning(self):
        self.game.setTable(2, False)
        custom = self.custom_hand("Mint")
        self.assertFalse(self.table.prepareHands(self.lua.table("Sky", "Mint")))
        self.assertFalse(self.table.prepareHands(self.lua.table("Sky", "Red"), "Mint"))
        self.assertEqual(set(self.zones()), {"White", "Red", "Mint"})
        self.custom_hand("Red")
        self.assertFalse(self.table.prepareHands(self.lua.table("White", "Sky"), "Blue"))
        self.assertEqual(len(self.pieces("HandTrigger")), 4)
        self.assertFalse(custom.isDestroyed())

    def test_all_sixteen_colors_reversed(self):
        original = self.game.setTable(16, False)
        colors = [original[i] for i in range(16, 0, -1)]
        target = self.lua.table_from(colors)
        self.assertTrue(self.table.prepareHands(target))
        self.game.setColors(target)
        self.check_chairs(colors)
        self.table.privacy(target)
        self.check_chairs(colors, True)


if __name__ == "__main__":
    unittest.main()
