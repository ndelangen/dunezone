"""Check the artwork and native stacks in the compiled faction kit."""

import json
import unittest

from lupa.lua52 import LuaRuntime

from compiled_table import fixture_script, static_url
from test import TABLE


class PlanetTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.script = fixture_script()

    def setUp(self):
        self.lua = LuaRuntime(unpack_returned_tuples=True)
        self.lua.globals().decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        self.lua.execute(TABLE)
        self.kit, self.art = self.lua.execute(self.script + "\nreturn Kit, planetArt")

    def station(self, planets, assignments):
        token = "/published/faction-tokens/t/token.jpg"
        images = [dict(name=name, image=image, description="Lore") for name, image in planets]
        troops = [dict(troopId=i, name=f"Unit {i}", count=3, planet=name)
                  for i, name in enumerate(assignments, 1)]
        art = [dict(troopId=troop["troopId"], front=token) for troop in troops]
        definition = dict(
            data=dict(planets=images, name="House", themeColor="#FF6633", troops=troops,
                      rules=dict(spiceCount=1), leaders=[]),
            troops=art, cardbacks=dict(alliance=token), alliance=token, token=token, tokenBack=token,
        )
        pieces, issues, printed = self.kit(
            self.lua.table_from(definition, recursive=True), self.lua.table(name="House", variantName="Test"),
            self.lua.table(), self.lua.table(front=token), 1,
        )
        self.assertEqual(list(issues.values()), [])
        return {piece.object.GMNotes: piece for piece in pieces.values()}, printed

    def test_published_planet_art_and_fallbacks_reach_the_kit(self):
        art = list(self.art.values())
        self.assertGreater(len(art), 0)
        for item in art:
            self.assertRegex(item.path, r"^/m/[a-f0-9]{20}\.[a-f0-9]{10}\.png$")
            self.assertGreater(item.aspect, 0)
        data, _ = self.station([("Old", None), ("Two", "/image/planet/08.png")], ["Two", "Old", "Unknown", None])
        first, second = data["dz:planet:1:1"], data["dz:planet:1:2"]
        self.assertIn("Two", data["dz:troop:1:1"].object.Description)
        for index in (2, 3, 4):
            self.assertIn("Old", data[f"dz:troop:1:{index}"].object.Description)
        self.assertFalse(any(tag.startswith("dz:reserve:") for tag in data))
        solo, _ = self.station([("Old", "https://example.org/world.png")], [None])
        self.assertEqual(solo["dz:planet:1:1"].object.CustomMesh.DiffuseURL, first.object.CustomMesh.DiffuseURL)
        self.assertEqual(second.object.CustomMesh.DiffuseURL, static_url(self.art["/image/planet/08.png"].path))
        self.assertNotIn("dz:reserve:1:1", solo)
        wide, _ = self.station([("Kaitain", "/image/planet/06.png"), ("", "/image/planet/01.png")], [])
        kaitain = wide["dz:planet:1:1"]
        shape = kaitain.object.Transform
        self.assertGreater(shape.scaleX, shape.scaleZ)
        self.assertAlmostEqual(shape.scaleX / shape.scaleZ, self.art["/image/planet/06.png"].aspect)
        self.assertGreater(kaitain.z - 50 * shape.scaleZ, 6.05)
        self.assertLess(kaitain.z + 50 * shape.scaleZ, 9.6)

    def test_native_stacks_and_wells_use_the_printed_positions_and_diameters(self):
        for worlds in ([("Home", "/image/planet/09.png")], []):
            with self.subTest(worlds=worlds):
                data, printed = self.station(worlds, ["Home" if worlds else None] * 7)
                self.assertEqual("dz:planet:1:1" in data, bool(worlds))
                self.assertNotIn("dz:planet:1:2", data)
                self.assertEqual(len(printed), 7)
                for i, group in printed.items():
                    pile = data[f"dz:troop:1:{i}"]
                    self.assertEqual((pile.object.Name, pile.object.Number), ("Custom_Tile_Stack", 3))
                    self.assertEqual((pile.x, pile.z), (group.x, group.z))
                    self.assertEqual(pile.object.Transform.scaleX, group.width / 2)
                    if not worlds:
                        plate = data[f"dz:reserve:1:{i}"]
                        self.assertEqual((plate.x, plate.z), (pile.x, pile.z))
                        self.assertEqual(plate.object.Transform.scaleX, group.plate / 2)
                        self.assertGreater(plate.z, 6.05)


if __name__ == "__main__":
    unittest.main()
