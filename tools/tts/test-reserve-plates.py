"""Check public reserve plates, shipments and troop returns on planets."""

import math
import unittest
from importlib import import_module

from compiled_table import static_url


reserves = import_module("test-reserves")


class ReservePlateTest(reserves.ReserveTable):
    def test_native_stack_on_matching_relief_and_plain_fallback(self):
        g = self.g
        g.plates(6, 1, 2, 17)
        first, second = g.find("dz:reserve:1:1"), g.find("dz:reserve:1:2")
        emblem = first.data.ChildObjects[2]
        self.assertEqual(emblem.CustomMesh.MeshURL, static_url("/obj/troop/atreides.obj"))
        self.assertAlmostEqual(emblem.ColorDiffuse.r, 141 / 255)
        self.assertEqual(len(second.data.ChildObjects), 1)
        for i, plate in enumerate((first, second), 1):
            pile = g.find(f"dz:troop:1:{i}")
            self.assertEqual(pile.getQuantity(), 17)
            self.assertIsNone(pile.data.ContainedObjects)
            self.assertEqual(plate.data.Name, "Custom_Model")
            self.assertTrue(plate.getLock() and not pile.getLock())
            self.assertEqual(plate.data.CustomMesh.MeshURL, static_url("/obj/medal/reserve.obj"))
            self.assertAlmostEqual(plate.data.ColorDiffuse.r, 24 / 255)
            trim = plate.data.ChildObjects[1]
            self.assertEqual(trim.CustomMesh.MeshURL, static_url("/obj/medal/reserve-inlay.obj"))
            self.assertAlmostEqual(trim.ColorDiffuse.r, 128 / 255)
            for layer in plate.data.ChildObjects.values():
                self.assertIsNone(layer.CustomMesh.DiffuseURL)
                self.assertEqual(layer.CustomMesh.ColliderURL, static_url("/obj/copperplate/collider.obj"))
                self.assertEqual(layer.CustomMesh.CustomShader.SpecularIntensity, 0)
                self.assertFalse(layer.CustomMesh.CastShadows)
            self.assertLess(plate.getPosition().y, pile.getPosition().y)
            self.assertEqual(plate.getPosition().x, pile.getPosition().x)
            self.assertNotEqual(pile.data.CustomImage.ImageURL, pile.data.CustomImage.ImageSecondaryURL)
        self.assertEqual(len(first.data.ChildObjects), 2)

    def test_spice_uses_the_troop_well_with_a_spice_relief_on_every_table(self):
        g = self.g
        for seats in range(2, 17):
            with self.subTest(seats=seats):
                g.plates(seats, seats, 1, 3)
                troop = g.find(f"dz:reserve:{seats}:1")
                well = g.find(f"dz:bribes:{seats}")
                self.assertEqual(well.data.CustomMesh.MeshURL, troop.data.CustomMesh.MeshURL)
                self.assertEqual(well.getScale().x, troop.getScale().x)
                self.assertEqual(well.getRotation().y, troop.getRotation().y)
                self.assertEqual(len(well.data.ChildObjects), 2)
                trim, symbol = well.data.ChildObjects[1], well.data.ChildObjects[2]
                self.assertEqual(trim.CustomMesh.MeshURL, static_url("/obj/medal/reserve-inlay.obj"))
                self.assertEqual(symbol.CustomMesh.MeshURL, static_url("/obj/icon/spice.obj"))
                self.assertFalse(well.data.Tooltip or well.data.DragSelectable)
                p = well.getPosition()
                self.assertAlmostEqual(g.spiceSpot(1).x, p.x)
                self.assertAlmostEqual(g.spiceSpot(1).z, p.z)
                for index in range(2, 8):
                    q = g.spiceSpot(index)
                    self.assertGreater(math.hypot(q.x - p.x, q.z - p.z), well.getScale().x + 0.4)

    def test_authored_star_keeps_its_side_hue_and_height_above_the_figure(self):
        g = self.g
        for side, hue in (("right", "#403a24"), ("left", None), ("right-red", "#b21c16")):
            path = f"/obj/troop_modifier/star-{side}.obj"
            g.plates(16, 16, 2, 3, path, hue)
            plate = g.find("dz:reserve:16:1").data
            emblem, outline, star = (plate.ChildObjects[i] for i in range(2, 5))
            self.assertEqual(star.CustomMesh.MeshURL, static_url(path))
            self.assertEqual(outline.CustomMesh.MeshURL, static_url(f"/obj/outline/troop_modifier-star-{side}.obj"))
            self.assertAlmostEqual(star.Transform.posX, -0.79)
            self.assertAlmostEqual(star.Transform.posZ, -0.79)
            self.assertAlmostEqual(emblem.Transform.scaleX / star.Transform.scaleX, 0.73)
            self.assertGreater(abs(outline.ColorDiffuse.g - star.ColorDiffuse.g), 0.5)
            for i, channel in enumerate("rgb"):
                ink = hue or "#f6f4cc"
                self.assertAlmostEqual(star.ColorDiffuse[channel], int(ink[1+2*i:3+2*i], 16) / 255)
            def height(layer):
                return (layer.Transform.posY + 10 * layer.Transform.scaleY) * plate.Transform.scaleY
            self.assertGreater(height(outline) - height(emblem), 0.006)
            self.assertGreater(height(star), height(outline))
            self.assertLess(height(star), 0.125 * plate.Transform.scaleY)
            self.assertEqual(len(g.find("dz:reserve:16:2").data.ChildObjects), 1)

    def test_stack_identified_by_its_members_returns_then_draws_from_stack_and_plate(self):
        g = self.g
        spot = g.plates(6, 1, 1, 3)
        g.find("dz:troop:1:1").destruct()
        tile = dict(Name="Custom_Tile", GMNotes="dz:troop:1:1", Transform=dict(scaleX=0.5, scaleZ=0.5))
        stack = g.spawnObjectData(self.lua.table_from(dict(data=dict(
            Name="Stack", GMNotes="", Transform=dict(scaleX=0.5, scaleZ=0.5),
            ContainedObjects=[dict(tile) for _ in range(3)],
        )), recursive=True))
        g.dropOn(stack, g.find("dz:faction:1"))
        plate = g.find("dz:reserve:1:1")
        self.assertEqual(stack.getPosition().x, plate.getPosition().x)
        for expected, source in ((2, plate), (1, stack)):
            self.assertTrue(g.onObjectNumberTyped(source, "White", 1))
            self.assertEqual(stack.getQuantity(), expected)
            tile = g.find("dz:troop:1:1")
            self.assertAlmostEqual(tile.getPosition().x, spot.x)
            tile.destruct()

    def test_number_preserves_face_and_typed_draw_returns_to_plate(self):
        g = self.g
        spot = g.plates(6, 1, 2, 17)
        pile = g.find("dz:troop:1:1")
        pile.setRotation(self.lua.table(0, 180, 180))
        self.assertTrue(g.onObjectNumberTyped(pile, "Red", 5))
        self.assertTrue(g.onObjectNumberTyped(pile, "White", 18))
        self.assertEqual(pile.getQuantity(), 17)
        g.Player.Red.seated = True
        self.assertTrue(g.onObjectNumberTyped(pile, "Red", 5))
        self.assertEqual(pile.getQuantity(), 12)
        shipment = [o for o in g.getObjects().values() if o.getGMNotes() == pile.getGMNotes()
                    and o.getGUID() != pile.getGUID()]
        self.assertEqual(len(shipment), 5)
        for tile in shipment:
            self.assertTrue(tile.is_face_down)
            self.assertAlmostEqual(tile.getPosition().x, spot.x)
            self.assertAlmostEqual(tile.getPosition().z, spot.z)
        for tile in shipment[1:]:
            shipment[0].putObject(tile)
        g.dropOn(shipment[0], g.find("dz:faction:1"), "Red")
        self.assertEqual(pile.getQuantity(), 17)
        self.assertEqual(g.find("dz:troop:1:2").getQuantity(), 17)

    def test_public_plate_cannot_draw_a_private_stack(self):
        g = self.g
        g.Player.Red.seated = True
        for kind in ("Shield", "Hand", "FogOfWar"):
            with self.subTest(zone=kind):
                g.plates(6, 1, 1, 8)
                pile = g.find("dz:troop:1:1")
                tag = "dz:private" if kind == "Shield" else ""
                pile.zones = self.lua.table(self.lua.table(type=kind, getGMNotes=lambda: tag))
                for piece in (pile, g.find("dz:reserve:1:1")):
                    self.assertTrue(g.onObjectNumberTyped(piece, "Red", 3))
                    self.assertEqual(pile.getQuantity(), 8)

    def test_only_the_home_stack_faces_the_seat(self):
        g = self.g
        for planet in (False, True):
            with self.subTest(planet=planet):
                g.plates(6, 3, 1, 10, None, None, planet)
                pile = g.find("dz:troop:3:1")
                self.assertEqual(pile.getRotation().y, 60)
                g.onObjectNumberTyped(pile, g.color, 1)
                g.flush()
                loose, = [o for o in g.getObjects().values() if o.getGMNotes() == pile.getGMNotes()
                          and o.getGUID() != pile.getGUID()]
                self.assertEqual(loose.getRotation().y, 180)
                for x, z, expected in ((2, 3, 180), (pile.getPosition().x, pile.getPosition().z, 60)):
                    loose.setPosition(self.lua.table(x, 1, z))
                    loose.setRotation(self.lua.table(0, 37, 180))
                    g.onObjectDrop(g.color, loose)
                    g.flush()
                    self.assertEqual(loose.getRotation().y, expected)
                    self.assertTrue(loose.is_face_down)

    def test_centered_shipments_fill_four_gaps_in_order_then_stop(self):
        g = self.g
        for seats in range(2, 17):
            with self.subTest(seats=seats):
                g.plates(seats, seats, 1, 8, None, None, True)
                pile = g.find(f"dz:troop:{seats}:1")
                for tag, x in (("planet", 0), ("alliance", -5.4), ("alliancePlate", -5.4), ("bribes", 5.4)):
                    p = g.find(f"dz:{tag}:{seats}" + (":1" if tag == "planet" else "")).getPosition()
                    expected = g.point(x, 7.91)
                    self.assertAlmostEqual(p.x, expected.x)
                    self.assertAlmostEqual(p.z, expected.z)
                for x in (-3.44, -4.75, -6.06, -7.37):
                    p = g.point(x, 9.27)
                    g.spawnObjectData(self.lua.table_from(dict(data=dict(
                        Name="Custom_Tile", GMNotes="dz:pact:offer:1", Transform=dict(posX=p.x, posY=0.6, posZ=p.z)
                    )), recursive=True))
                    self.assertTrue(g.onObjectNumberTyped(pile, g.color, 1))
                    spot = g.point(x)
                    hits = [o for o in g.getObjects().values() if o.getGMNotes() == pile.getGMNotes()
                            and math.hypot(o.getPosition().x - spot.x, o.getPosition().z - spot.z) < 0.01]
                    self.assertEqual(len(hits), 1, x)
                g.notice = None
                self.assertTrue(g.onObjectNumberTyped(pile, g.color, 2))
                self.assertEqual(pile.getQuantity(), 4)
                self.assertIn("Clear", g.notice)
                hits[0].destruct()
                g.onObjectNumberTyped(pile, g.color, 2)
                self.assertEqual(pile.getQuantity(), 2)

    def test_saved_off_center_reserves_keep_their_own_draw_spot(self):
        g = self.g
        g.plates(8, 3, 2, 5)
        g.oldPlates()
        well, expected = g.find("dz:bribes:3"), g.point(2.28, 7.6)
        self.assertAlmostEqual(well.getPosition().x, expected.x)
        self.assertAlmostEqual(well.getPosition().z, expected.z)
        self.assertEqual(well.getRotation().y, 270)
        pile = g.find("dz:troop:3:2")
        self.assertTrue(g.onObjectNumberTyped(pile, g.color, 5))
        p = g.point(-4.6, 7.6)
        self.assertAlmostEqual(pile.getPosition().x, p.x)
        self.assertAlmostEqual(pile.getPosition().z, p.z)

    def test_planet_accepts_returns_to_each_group_without_individual_plates(self):
        g = self.g
        for kinds in (1, 3, 7):
            with self.subTest(kinds=kinds):
                spot = g.plates(16, 16, kinds, 4, None, None, True)
                planet = g.find("dz:planet:16:1")
                self.assertFalse(g.atHome(planet))
                self.assertFalse(g.onObjectNumberTyped(planet, g.color, 2))
                self.assertFalse(any(o.getGMNotes().startswith("dz:reserve:") for o in g.getObjects().values()))
                for kind in range(1, kinds+1):
                    pile = g.find(f"dz:troop:16:{kind}")
                    home = pile.getPosition()
                    self.assertTrue(g.atHome(pile))
                    self.assertTrue(g.onObjectNumberTyped(pile, g.color, 4))
                    self.assertFalse(g.atHome(pile))
                    self.assertAlmostEqual(pile.getPosition().x, spot.x)
                    self.assertAlmostEqual(pile.getPosition().z, spot.z)
                    g.dropOn(pile, g.find("dz:faction:16"), g.color)
                    self.assertTrue(g.atHome(pile))
                    self.assertAlmostEqual(pile.getPosition().x, home.x)
                    self.assertAlmostEqual(pile.getPosition().z, home.z)
                    self.assertEqual(pile.getQuantity(), 4)

    def test_revival_to_a_planet_with_no_plate(self):
        g = self.g
        g.plates(6, 1, 1, 5, None, None, True)
        pile = g.find("dz:troop:1:1")
        marker = g.revival()
        g.dropOn(pile.takeObject(), marker)
        self.assertEqual(pile.getQuantity(), 4)
        g.reviveOne()
        self.assertEqual(pile.getQuantity(), 5)

    def test_setup_guide_finds_only_the_stack_still_on_the_planet(self):
        g = self.g
        g.plates(6, 1, 2, 4, None, None, True)
        departing = g.find("dz:troop:1:1")
        self.assertTrue(g.onObjectNumberTyped(departing, "White", 4))
        g.placementGuide()
        self.assertFalse(departing.highlighted)
        self.assertTrue(g.find("dz:troop:1:2").highlighted)
        self.assertFalse(g.find("dz:planet:1:1").highlighted)

    def returning(self, amount):
        g = self.g
        g.plates(2, 1, 1, 17)
        pile = g.find("dz:troop:1:1")
        self.assertTrue(g.onObjectNumberTyped(pile, "White", amount))
        g.Time = self.lua.table(time=1)
        for tile in list(g.getObjects().values()):
            if tile.getGMNotes() == pile.getGMNotes() and tile.getGUID() != pile.getGUID():
                tile.isSmoothMoving = lambda: False
                g.dropOn(tile, g.find("dz:faction:1"), "White", 0)
                self.assertTrue(tile.getLock())
        return pile

    def test_two_returns_while_first_stack_is_still_landing(self):
        pile = self.returning(2)
        self.assertEqual(pile.getQuantity(), 15)
        self.g.flush()
        self.assertEqual(pile.getQuantity(), 17)

    def test_return_never_chases_a_stack_moved_before_arrival(self):
        pile = self.returning(1)
        pile.setPosition(self.lua.table(0, 0.6, 0))
        self.g.flush()
        self.assertEqual(pile.getQuantity(), 16)
        self.assertTrue(self.g.onObjectNumberTyped(self.g.find("dz:reserve:1:1"), "White", 1))
        self.assertIsNone(self.g.notice)
        self.assertEqual(pile.getQuantity(), 16)

    def test_reload_during_return_draws_across_surviving_piles(self):
        g = self.g
        self.returning(1)
        play, moves = g.saveReturn()
        g.discardCallbacks()
        self.lua.execute(self.script)
        g.restoreReturn(play, moves)
        plate = g.find("dz:reserve:1:1")
        self.assertTrue(g.onObjectNumberTyped(plate, "White", 1))
        self.assertIsNone(g.notice)
        g.flush()
        def on_plate():
            return sum(max(1, o.getQuantity()) for o in g.getObjects().values()
                       if o.getGMNotes() == "dz:troop:1:1" and g.atHome(o))
        self.assertEqual(on_plate(), 16)
        for o in list(g.getObjects().values()):
            if o.getGMNotes() == "dz:troop:1:1" and not g.atHome(o):
                o.setPosition(self.lua.table(0, 1, 0))
        g.onObjectNumberTyped(plate, "White", 16)
        g.flush()
        self.assertEqual(on_plate(), 0)

    def test_revival_checks_the_plate_before_and_after_a_split(self):
        g = self.g
        g.plates(2, 1, 1, 17)
        reserve = g.find("dz:troop:1:1")
        fallen = reserve.takeObject()
        fallen.putObject(reserve.takeObject())
        marker = g.revival()
        g.dropOn(fallen, marker)
        reserve.setLock(True)
        g.reviveOne()
        self.assertEqual(fallen.getQuantity(), 2)
        self.assertIn("unlock", g.notice)
        g.notice = None
        reserve.setLock(False)
        g.reviveOne(0)
        self.assertEqual(fallen.getQuantity(), -1)
        reserve.setLock(True)
        g.flush()
        self.assertEqual(fallen.getQuantity(), 2)
        self.assertIn("unlock", g.notice)
        reserve.setLock(False)
        g.reviveOne()
        self.assertEqual(reserve.getQuantity(), 16)

    def test_whole_stack_and_singleton_share_the_rotated_homebrew_strip(self):
        g = self.g
        for n in (1, 8):
            spot = g.plates(16, 16, 7, n)
            pile, plate = g.find("dz:troop:16:7"), g.find("dz:reserve:16:7")
            self.assertTrue(g.onObjectNumberTyped(plate, g.color, n))
            g.flush()
            self.assertAlmostEqual(pile.getPosition().x, spot.x)
            self.assertAlmostEqual(pile.getPosition().z, spot.z)
            self.assertFalse(g.onObjectNumberTyped(pile, g.color, n))
            g.dropOn(pile, g.find("dz:faction:16"), g.color)
            self.assertAlmostEqual(pile.getPosition().x, plate.getPosition().x)
            self.assertAlmostEqual(pile.getPosition().z, plate.getPosition().z)
            self.assertLess(pile.getScale().x, plate.getScale().x)
            self.assertEqual(max(1, pile.getQuantity()), n)


if __name__ == "__main__":
    unittest.main()
