"""Exercise delayed table colliders, color switches and private zones."""

import json
import math
import unittest

from lupa.lua52 import LuaRuntime

from compiled_table import fixture_script, static_url
from test import TABLE


DELAY = """
local spawn = spawnObjectData
function spawnObjectData(params)
    if params.data.GMNotes == "dz:table:support" then supportSpawnAlpha = params.data.ColorDiffuse.a end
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
    game.session.seats = {}
    for i = 1, count do game.session.seats[i] = available[i] end
    Tabletop.setup(game.session.seats, playing)
    return game.session.seats
end
function setColors(colors, reload)
    game.session.seats = colors
    if reload then Tabletop.setup(game.session.seats, true) else Tabletop.assignHands(game.session.seats) end
end
return Tabletop
"""


class TableSupport(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.script = fixture_script()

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
        mesh = model.data.CustomMesh
        self.assertEqual(mesh.MeshURL, static_url(f"/obj/table/{count}.obj"))
        self.assertEqual(mesh.ColliderURL, static_url(f"/obj/table/{count}-collider.obj"))
        self.assertEqual(mesh.DiffuseURL, static_url("/obj/table/rail.png"))
        floor, = self.pieces("BlockSquare")
        self.assertEqual(floor.getGMNotes(), "dz:table:support")
        self.assertTrue(floor.getLock())
        self.assertFalse(floor.interactable)
        self.assertEqual(self.game.supportSpawnAlpha, 0)
        self.assertLessEqual({"White", "Red", "Grey", "Black"}, set(floor.hidden.values()))
        p, size = floor.getPosition(), floor.getScale()
        self.assertAlmostEqual(p.y + size.y / 2, 0.5)
        for seat in range(1, count + 1):
            half = self.table.privateWidth(count) / 2
            for x in (-half, half):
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
        old.setInvisibleTo(self.lua.table())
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
            zone = zones[color]
            shift = zone.getScale().z / (2 * self.table.scale(len(colors))) - 5.7 if private else 6.65
            chair = self.table.station(len(colors), i, 0, -shift)
            self.assertEqual(zone.getGMNotes(), "dz:private" if private else "dz:hand")
            self.assertAlmostEqual(zone.getPosition().x, chair.x)
            self.assertAlmostEqual(zone.getPosition().z, chair.z)
            self.assertAlmostEqual(zone.getRotation().y, (360 - (i - 1) * 360 / len(colors)) % 360)
        return {color: o.getGUID() for color, o in zones.items()}

    def check_screen_width(self, count):
        model, = self.pieces("Custom_Model")
        width = self.table.privateWidth(count)
        self.assertGreater(width, 17)
        if count <= 7:
            self.assertAlmostEqual(width, 20.3)
        for side, line in zip((-1, 1), model.getVectorLines().values()):
            self.assertAlmostEqual(line.points[1][1], side * (width / 2 - .58) * self.table.scale(count))
        return width

    def check_hand_overlap(self, count, hand, zone, width):
        self.assertEqual(hand.getRotation().y, zone.getRotation().y)
        size, span = hand.getScale(), zone.getScale()
        center, pos = zone.getPosition(), hand.getPosition()
        dx, dz = pos.x - center.x, pos.z - center.z
        angle = math.radians(zone.getRotation().y)
        side = dx * math.cos(angle) - dz * math.sin(angle)
        depth = dx * math.sin(angle) + dz * math.cos(angle)
        self.assertLess(abs(side) + size.x / 2, span.x / 2)
        self.assertLess(abs(pos.y - center.y) + size.y / 2, span.y / 2)
        scale = self.table.scale(count)
        self.assertAlmostEqual(side, 0)
        self.assertAlmostEqual(span.x, width * scale)
        self.assertAlmostEqual(size.x, max(15, width - 2.9) * scale)
        self.assertLess(pos.y - size.y / 2, .513)
        self.assertLess(pos.y + size.y / 2, 1.8)
        # The centred spread overlaps this player's hidden zone at its rear rail.
        self.assertGreater((span.z + size.z) / 2 - abs(depth), .5 * scale)
        self.assertGreater(span.z, 11.4 * scale)
        if count <= 8:
            self.assertAlmostEqual(span.z, 12.6 * scale)
        self.assertAlmostEqual(math.hypot(center.x, center.z) - span.z / 2,
                               self.table.publicRadius(count))

    def check_neighboring_hands(self, color, hands, zones):
        for other, neighbor in zones.items():
            if other != color:
                self.check_separate(zones[color], neighbor)
                self.check_separate(hands[color], neighbor)
                self.check_separate(hands[color], hands[other])

    def test_each_hand_overlaps_only_its_own_screen(self):
        for count in range(2, 17):
            with self.subTest(count=count):
                colors = self.game.setTable(count, False)
                self.table.privacy(colors)
                hands, zones = self.zones(), self.zones("FogOfWarTrigger")
                width = self.check_screen_width(count)
                for color, zone in zones.items():
                    hand = hands[color]
                    self.check_hand_overlap(count, hand, zone, width)
                    self.check_neighboring_hands(color, hands, zones)

    def card(self):
        return self.game.spawnObjectData(self.lua.table_from(
            dict(data=dict(Name="CardCustom", Transform={})), recursive=True))

    def test_extend_the_stock_fog_without_moving_the_shield_or_an_occupied_hand(self):
        colors = self.game.setTable(6, False)
        self.table.privacy(colors)
        fog = self.zones("FogOfWarTrigger")
        hand, zone = self.zones()["Red"], fog["Red"]
        old = self.table.station(6, 2, 0, 0)
        zone.setPosition(self.lua.table(old.x, 5.75, old.z))
        zone.setScale(self.lua.table(16, 10.48, 11.4))
        original = zone.getGUID()
        centre = self.table.station(6, 2, 0, -6.35)
        hand.setPosition(self.lua.table(centre.x, 5.25, centre.z))
        hand.setScale(self.lua.table(15, 7, 1.8))
        item = self.card()
        hand.cards = self.lua.table(item)
        for _ in range(2):
            self.reload()
            self.game.setColors(colors, True)
            self.table.privacy(colors)
            self.game.flush(4)
            self.assertEqual(self.zones("FogOfWarTrigger")["Red"].getGUID(), original)
            self.assertAlmostEqual(zone.getScale().x, 20.3)
            self.assertAlmostEqual(zone.getScale().z, 12.6)
            p = zone.getPosition()
            self.assertAlmostEqual(math.hypot(p.x, p.z) - zone.getScale().z / 2, self.table.publicRadius(6))
            self.assertEqual(hand.getPosition().y, 5.25)
            self.assertEqual(hand.cards[1].getGUID(), item.getGUID())
        hand.cards = self.lua.table()
        self.game.onObjectLeaveZone(hand, item)
        self.game.flush(4)
        self.check_chairs(list(colors.values()))
        self.assertAlmostEqual(hand.getPosition().y, 1.12)

    def test_loaded_stock_hand_reaches_resting_cards_without_moving(self):
        colors = self.game.setTable(6, False)
        hands = self.zones()
        red, white = hands["Red"], hands["White"]
        red.setScale(self.lua.table(17.4, 1.17, 2.4))
        white.setScale(self.lua.table(16.7, 1.17, 2.4))
        shifted = [hand for color, hand in hands.items() if color not in ("Red", "White")][:2]
        for hand, height in zip(shifted, (1.11, 1.13)):
            p = hand.getPosition()
            hand.setPosition(self.lua.table(p.x, height, p.z))
            hand.setScale(self.lua.table(17.4, 1.17, 2.4))
            hand.cards = self.lua.table(self.card())
        item = self.card()
        red.cards = self.lua.table(item)
        origin = red.getPosition()
        for _ in range(2):
            self.reload()
            self.game.setColors(colors, True)
            self.game.flush(4)
            hand = self.zones()["Red"]
            self.assertEqual(hand.getGUID(), red.getGUID())
            self.assertEqual(hand.cards[1].getGUID(), item.getGUID())
            self.assertNotIn("Red", item.hiders["dz:hand:" + hand.getGUID()].values())
            pos = hand.getPosition()
            self.assertEqual((pos.x, pos.y, pos.z), (origin.x, origin.y, origin.z))
            floor = pos.y - hand.getScale().y / 2
            self.assertGreater(floor, .510)
            self.assertLess(floor, .513)
            self.assertAlmostEqual(white.getScale().y, 1.17)
            for other in shifted:
                self.assertAlmostEqual(other.getScale().y, 1.17)

    def test_widen_stock_zones_in_place_after_the_last_card_leaves(self):
        colors = self.game.setTable(6, False)
        self.table.privacy(colors)
        fog, hands = self.zones("FogOfWarTrigger"), self.zones()
        for color in ("Red", "White"):
            fog[color].setScale(self.lua.table(16, 10.48, 12.6))
            hands[color].setScale(self.lua.table(15, 1.17, 2.4))
        red = hands["Red"]
        item = self.card()
        red.cards = self.lua.table(item)
        self.reload()
        self.game.setColors(colors, True)
        self.table.privacy(colors)
        self.game.flush(4)
        for color in ("Red", "White"):
            self.assertAlmostEqual(fog[color].getScale().x, 20.3)
        self.assertAlmostEqual(hands["White"].getScale().x, 17.4)
        self.assertAlmostEqual(red.getScale().x, 15)
        self.assertEqual(red.cards[1].getGUID(), item.getGUID())
        red.cards = self.lua.table()
        self.game.onObjectLeaveZone(red, item)
        self.game.flush(4)
        self.assertAlmostEqual(red.getScale().x, 17.4)
        self.check_chairs(list(colors.values()))

    def test_leave_host_adjusted_fog_and_hand_untouched(self):
        colors = self.game.setTable(6, False)
        self.table.privacy(colors)
        zone, hand = self.zones("FogOfWarTrigger")["White"], self.zones()["White"]
        radius = self.table.radius(6)
        zone.setPosition(self.lua.table(0, 5.75, -radius))
        zone.setScale(self.lua.table(15, 10.48, 11.4))
        old_table, = self.pieces("Custom_Model")
        old_table.setGMNotes("dz:table:3:6?v=previous")
        hand.setPosition(self.lua.table(.5, 5.25, -radius - 6.35))
        hand.setScale(self.lua.table(15, 7, 1.8))
        self.reload()
        self.game.setColors(colors, True)
        self.table.privacy(colors)
        self.game.flush(4)
        self.assertTrue(old_table.isDestroyed())
        self.assertEqual(zone.getPosition().z, -radius)
        self.assertEqual(zone.getScale().x, 15)
        self.assertEqual(hand.getPosition().x, .5)
        self.assertEqual(hand.getPosition().y, 5.25)

    def test_old_occupied_hand_stays_put_and_hides_its_contents_on_reload(self):
        colors = self.game.setTable(9, False)
        self.table.privacy(colors)
        hand, zone = self.zones()["Red"], self.zones("FogOfWarTrigger")["Red"]
        original = (hand.getGUID(), zone.getGUID())
        card = self.card()
        hand.cards = self.lua.table(card)
        old = self.table.station(9, 2, 0, -7.9)
        hand.setPosition(self.lua.table(old.x, 5.25, old.z))
        scale = self.table.scale(9)
        hand.setScale(self.lua.table(15 * scale, 7, scale))
        for _ in range(2):
            self.reload()
            self.game.setColors(colors, True)
            self.table.privacy(colors)
            self.game.flush(4)
            hand, zone = self.zones()["Red"], self.zones("FogOfWarTrigger")["Red"]
            current = hand.getGUID(), zone.getGUID()
            self.assertEqual(current, original)
            self.assertEqual(hand.cards[1].getGUID(), card.getGUID())
            self.assertEqual((hand.getPosition().x, hand.getPosition().z), (old.x, old.z))
            self.assertGreater(zone.getScale().z, 11.4 * self.table.scale(9))
            hidden = set(card.hiders["dz:hand:" + hand.getGUID()].values())
            self.assertNotIn("Red", hidden)
            self.assertEqual(len(hidden), 17)
            self.assertLessEqual({"Grey", "Black", "White", "Blue"}, hidden)
        hand.cards = self.lua.table()
        self.game.onObjectLeaveZone(hand, card)
        self.game.flush(4)
        self.assertEqual(list(card.hiders.keys()), [])
        self.check_chairs(list(colors.values()))

    def test_late_hand_registration_does_not_hide_a_played_card(self):
        colors = self.game.setTable(3, False)
        hand = self.zones()["White"]
        card = self.card()
        self.game.setColors(colors, True)
        hand.cards = self.lua.table(card)
        registered = hand.getGUID
        hand.getGUID = lambda: ""
        self.game.onObjectEnterZone(hand, card)
        hand.getGUID = registered
        self.game.flush(4)
        self.assertIn("Red", card.hiders["dz:hand:" + registered()].values())
        hand.cards = self.lua.table()
        self.game.onObjectLeaveZone(hand, card)
        self.assertEqual(list(card.hiders.keys()), [])

    def test_card_transfer_and_play_release_only_the_source_hands_privacy(self):
        self.game.setTable(3, False)
        card, hands = self.card(), self.zones()
        card.attachInvisibleHider("other", True, self.lua.table("White"))
        for color in ("White", "Red"):
            self.game.onObjectEnterZone(hands[color], card)
        self.game.onObjectLeaveZone(hands["White"], card)
        self.assertIsNone(card.hiders["dz:hand:" + hands["White"].getGUID()])
        hidden = set(card.hiders["dz:hand:" + hands["Red"].getGUID()].values())
        self.assertNotIn("Red", hidden)
        self.assertIn("White", hidden)
        self.game.onObjectLeaveZone(hands["Red"], card)
        self.assertEqual(list(card.hiders.keys()), ["other"])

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
        self.zones()["Pine"].cards = self.lua.table(self.card())
        self.reload()
        self.game.setColors(target, True)
        self.table.privacy(target)
        self.assertEqual(self.check_chairs(colors), hands)
        self.assertEqual(self.check_chairs(colors, True), hidden)
        self.assertEqual(self.zones()["Pine"].cards[1].type, "Card")

    def test_switch_refuses_to_displace_cards(self):
        self.game.setTable(3, False)
        before = self.check_chairs(["White", "Red", "Orange"])
        self.zones()["Red"].cards = self.lua.table(self.card())
        self.assertFalse(self.table.prepareHands(self.lua.table("Sky", "Pink", "Orange"), "Blue"))
        self.assertEqual(self.check_chairs(["White", "Red", "Orange"]), before)
        only_others = self.lua.table("Orange", "Red", "White")
        self.assertTrue(self.table.prepareHands(only_others, "Blue"))
        self.game.setColors(only_others)
        self.assertEqual(self.zones()["Red"].cards[1].type, "Card")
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
        custom.cards = self.lua.table(self.card())
        self.game.Player.Red.seated = True
        for count, first in [(9, True), (3, False)]:
            self.game.customFirst = first
            self.game.setTable(count, False)
            self.assertEqual(self.game.Player.Red.getHandCount(), 2)
            self.assertFalse(managed.isDestroyed())
            expected = self.table.station(count, 2, 0, -6.65)
            self.assertAlmostEqual(managed.getPosition().x, expected.x)
            self.assertAlmostEqual(managed.getPosition().z, expected.z)
            self.assertAlmostEqual(managed.getRotation().y, 360 - 360 / count)
            width = max(15, self.table.privateWidth(count) - 2.9)
            self.assertAlmostEqual(managed.getScale().x, width * self.table.scale(count))
            self.assertEqual((custom.getPosition().x, custom.getPosition().z), (12, 11))
            self.assertEqual((custom.getRotation().y, custom.getScale().x), (37, 4))
            self.assertEqual(custom.cards[1].type, "Card")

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
