"""Take pieces back from the native battle case in the compiled save."""

import unittest
from importlib import import_module


plans = import_module("test-plan")


class ReconsiderTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        plans.PlanTest.setUpClass()

    def start(self, mode="advanced"):
        self.plan = plans.PlanTest()
        self.game = self.plan.start(mode)
        self.table = self.plan.table
        self.lua, self.zone = self.table.lua, self.table.private
        self.wheel, self.case = self.table.wheel, self.table.case
        self.home = self.lua.table(self.zone.getPosition().x, 0.9, self.case.getPosition().z)
        self.wheel.setPosition(self.home)
        self.public, self.private = [], []
        self.game.printToAll = self.public.append
        self.game.printToColor = lambda text, owner: self.private.append((text, owner))

    def press(self, color="White", number=1):
        self.assertTrue(self.game.onObjectNumberTyped(self.case, color, number))
        self.game.flush()

    def returned(self):
        zone = self.zone.getPosition()
        pieces = [o for o in self.game.getObjects().values()
                  if abs(o.getPosition().x - (zone.x + 5.8)) < 0.01 and abs(o.getPosition().z - (zone.z - 3.55)) < 0.01]
        self.assertEqual(len(pieces), 1)
        return pieces[0]

    def test_return_last_piece_and_refresh_the_preview(self):
        self.start()
        self.game.dropOn(self.game.find("First"), self.wheel)
        self.game.dropOn(self.game.find("dz:supply:treachery").takeObject(), self.wheel)
        self.game.dropOn(self.table.purse.takeObject(), self.wheel)
        self.assertEqual(self.case.getQuantity(), 3)
        self.assertEqual(len(self.plan.images()), 2)
        self.press()
        spice = self.returned()
        self.assertEqual(spice.getGMNotes(), "dz:spice")
        self.assertFalse(spice.is_face_down)
        self.press()
        self.assertEqual(self.case.getQuantity(), 2)
        spice.setPosition(self.lua.table(-2, 1, -28))
        self.press()
        card = self.returned()
        self.assertEqual(card.type, "Card")
        self.assertTrue(card.is_face_down)
        self.assertEqual(len(self.plan.images()), 1)
        card.setPosition(self.lua.table(0, 1, -28))
        self.press()
        self.assertEqual(self.returned().data.Nickname, "First")
        self.assertEqual(self.case.getQuantity(), 0)
        self.plan.check()
        self.press()
        self.assertIn("empty", self.private[-1][0])
        self.assertTrue(all(owner == "White" for _, owner in self.private))
        self.assertFalse(self.public)
        self.assertTrue(self.case.getLock())

    def test_search_menu_and_reload_use_the_current_bag(self):
        self.start("kiss")
        self.game.dropOn(self.game.find("First"), self.wheel)
        self.game.dropOn(self.game.find("Second"), self.wheel)
        menu = {}
        self.case.clearContextMenu = menu.clear
        self.case.addContextMenuItem = menu.__setitem__
        self.game.onLoad(self.game.onSave())
        self.game.flush()
        undo = menu["Take back last piece"]
        self.game.onLoad(self.game.onSave())
        self.game.flush()
        undo("White")
        self.assertEqual(self.case.getQuantity(), 2)
        removed = self.case.takeObject(self.lua.table(index=1))
        self.game.onObjectLeaveContainer(self.case, removed)
        menu["Take back last piece"]("Red")
        self.assertEqual(self.case.getQuantity(), 1)
        menu["Take back last piece"]("White")
        self.game.flush()
        self.assertEqual(self.returned().data.Nickname, "First")
        self.assertFalse(self.public)

    def test_both_pieces_must_be_private_and_the_return_spot_covered(self):
        self.start("gf92")
        self.game.dropOn(self.game.find("First"), self.wheel)
        self.press(color="Red")
        self.press(number=2)
        self.game.Player.White.seated = False
        self.press()
        self.game.Player.White.seated = True
        for item in (self.wheel, self.case):
            item.zones = self.lua.table()
            self.press()
            item.zones = self.lua.table(self.zone, self.zone)
            self.press()
            item.zones = self.lua.table(self.zone)
            item.held_by_color = "White"
            self.press()
            item.held_by_color = ""
        self.case.setLock(False)
        self.press()
        self.case.setLock(True)
        self.zone.data.FogColor = "Red"
        self.press()
        self.zone.data.FogColor = "White"
        self.zone.data.FogReverseHiding = True
        self.press()
        self.zone.data.FogReverseHiding = False
        self.zone.data.Transform.scaleX = 12
        self.press()
        self.zone.data.Transform.scaleX = 16
        self.case.data.ContainedObjects[1].Transform.scaleX = 3
        self.press()
        self.case.data.ContainedObjects[1].Transform.scaleX = 0.9
        self.wheel.setPosition(self.lua.table(0, 0.9, 0))
        self.press()
        self.wheel.setPosition(self.home)
        self.assertEqual(self.case.getQuantity(), 1)
        self.assertFalse(self.public)
        self.press()
        self.assertEqual(self.case.getQuantity(), 0)

    def test_stale_entry_and_basic_spice_stay_in_the_case(self):
        self.start("basic")
        self.game.dropOn(self.game.find("First"), self.wheel)
        original = self.case.getObjects
        stale = original()
        stale[1].guid = "outdated"
        self.case.getObjects = lambda: stale
        self.press()
        self.case.getObjects = original
        self.case.putObject(self.table.purse.takeObject())
        self.press()
        self.assertEqual(self.case.getQuantity(), 2)

    def test_legacy_card_return_requires_the_original_factory_station(self):
        self.start()
        self.wheel.setPosition(self.lua.table(0, 0.9, -32.07))
        self.case.setPosition(self.lua.table(-3.12, 0.86, -32.07))
        self.zone.setPosition(self.lua.table(0, 5.75, -31))
        self.game.dropOn(self.game.find("dz:supply:treachery").takeObject(), self.wheel)
        self.zone.setPosition(self.lua.table(0, 5.75, -31.05))
        self.press()
        self.assertEqual(self.case.getQuantity(), 1)
        self.zone.setPosition(self.lua.table(0, 5.75, -31))
        self.press()
        card = self.returned()
        self.assertTrue(card.is_face_down)
        self.assertAlmostEqual(card.getPosition().z, -34.55)

    def test_seal_and_reveal_block_both_shortcuts(self):
        self.start()
        self.game.dropOn(self.game.find("First"), self.wheel)
        menu = {}
        self.case.addContextMenuItem = menu.__setitem__
        self.game.onLoad(self.game.onSave())
        self.game.flush()
        other = self.game.find("dz:wheel:Red:advanced")
        self.wheel.zones = self.lua.table()
        self.wheel.setPosition(self.lua.table(-2.6, 1, 0))
        other.setPosition(self.lua.table(2.6, 1, 0))
        self.game.flip(self.wheel)
        self.assertFalse(self.case.interactable)
        self.wheel.zones = self.lua.table(self.zone)
        self.wheel.setRotation(self.lua.table(0, 0, 0))
        self.case.interactable = True
        self.press()
        menu["Take back last piece"]("White")
        self.assertEqual(self.case.getQuantity(), 1)
        self.wheel.zones = self.lua.table()
        self.wheel.setRotation(self.lua.table(0, 0, 180))
        self.game.rotate(other, 0, True, "Red", 0)
        self.assertIn("SEALED", other.xml)
        self.case.interactable = True
        self.assertTrue(self.game.onObjectNumberTyped(self.case, "White", 1))
        menu["Take back last piece"]("White")
        self.assertEqual(self.case.getQuantity(), 1)
        self.game.flush()
        self.assertEqual(self.case.getQuantity(), 0)
        self.case.putObject(self.game.find("First"))
        self.wheel.zones = self.lua.table(self.zone)
        self.wheel.setPosition(self.home)
        self.wheel.setRotation(self.lua.table(0, 0, 0))
        self.case.interactable = True
        self.press()
        menu["Take back last piece"]("White")
        self.assertEqual(self.case.getQuantity(), 1)

    def test_guest_at_a_compact_rotated_station(self):
        for count in (9, 15, 16):
            with self.subTest(count=count):
                self.start()
                self.game.playerCount = count
                self.compact()

    def compact(self):
        self.lua.execute(self.table.save["LuaScript"] + """
            for i = 1, playerCount do seats[i] = available[i] end
            local seat, count = 2, #seats
            local owner = seats[seat]
            Player[owner].seated = true
            local yaw = -(seat-1) * 360/count
            -- The original nine-seat save used a slightly smaller table.
            local ratio = count == 9 and 32.375 / Tabletop.radius(count) or 1
            local scale = Tabletop.scale(count) * ratio
            local function station(x, z)
                local p = Tabletop.station(count, seat, x, z)
                return {x=p.x * ratio, z=p.z * ratio}
            end
            local center = station(0, 0)
            local function findZone()
                for _, object in ipairs(getObjects()) do
                    if object.getGMNotes() == "dz:private" and object.data.FogColor == owner then return object end
                end
            end
            local zone = findZone()
            zone.setPosition({center.x, 5.75, center.z})
            zone.setScale({16*scale, 10.48, 11.4*scale})
            zone.setRotation({0, yaw, 0})
            local case = find("dz:plan:" .. owner .. ":advanced")
            local wheel = find("dz:wheel:" .. owner .. ":advanced")
            case.zones, wheel.zones = {zone}, {zone}
            local p = station(-3.12, -1.07)
            case.setPosition({p.x, 0.8, p.z})
            wheel.setPosition({center.x, 0.8, center.z})
            local function adjacent(x, z, width)
                local q = station(x, z)
                local piece = spawnObjectData({data={Name="Custom_Tile", Transform={posX=q.x,posY=0.6,posZ=q.z}}})
                piece.getBoundsNormalized = function() return {size={x=width*scale, z=width*scale}} end
            end
            adjacent(6, -0.46, 1.8)
            adjacent(3.35, -3.86, 1.16)
            case.putObject(find("dz:supply:treachery").takeObject())
            state.play = {wheels = {}}
            Wheel.start(state.play)
            assert(onObjectNumberTyped(case, "White", 1) and case.getQuantity() == 1)
            assert(onObjectNumberTyped(case, owner, 1) and case.getQuantity() == 0)
            local spot = station(5.8, -3.55)
            for _, o in ipairs(getObjects()) do
                local q = o.getPosition()
                if math.abs(q.x-spot.x) + math.abs(q.z-spot.z) < 0.01 then
                    assert(o.type == "Card" and o.is_face_down and o.getRotation().y == 180+yaw)
                    return
                end
            end
            error("Missing card")
        """)


if __name__ == "__main__":
    unittest.main()
