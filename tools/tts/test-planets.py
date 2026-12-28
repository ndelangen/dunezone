"""Check the real seat layout emitted by the compiled save."""

import json
import math
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE


class PlanetTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        cls.script = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))["LuaScript"]

    def setUp(self):
        self.lua = LuaRuntime(unpack_returned_tuples=True)
        self.lua.globals().decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        self.lua.execute(TABLE)
        self.build, self.art = self.lua.execute(self.script + """
            return function(planets, assignments)
                local token = "/published/faction-tokens/t/token.jpg"
                local troops = {}
                for i, name in ipairs(assignments) do
                    troops[i] = {troopId=i, name="Unit " .. i, count=3, front=token, planet=name or nil}
                end
                local pieces, issues = Kit({
                    data={planets=planets, name="House", themeColor="#FF6633", troops=troops,
                        rules={spiceCount=1}, leaders={}},
                    troops=troops, cardbacks={alliance=token}, alliance=token, token=token, tokenBack=token,
                }, {name="House", variantName="Test"}, {}, {front=token}, 1)
                assert(#issues == 0, issues[1])
                local rows = {}
                for _, item in ipairs(pieces) do rows[item.object.GMNotes] = item end
                return rows
            end, planetArt
        """)

    def station(self, planets, assignments):
        images = [dict(name=name, image=image, description="Lore") for name, image in planets]
        return self.build(self.lua.table_from(images, recursive=True), self.lua.table_from(assignments))

    def test_artwork_is_curated_and_world_order_survives_missing_art(self):
        art = list(self.art.values())
        self.assertGreater(len(art), 0)
        for item in art:
            self.assertRegex(item.path, r"^/m/[a-f0-9]{20}\.[a-f0-9]{10}\.png$")
            self.assertGreater(item.aspect, 0)
        data = self.station([("Old", None), ("Two", "/image/planet/08.png")], ["Two", "Old", "Unknown", False])
        first, second = data["dz:planet:1:1"], data["dz:planet:1:2"]
        self.assertLess(first.x, second.x)
        self.assertAlmostEqual(first.x + second.x, 0)
        self.assertEqual(data["dz:troop:1:1"].x, second.x)
        self.assertIn("Two", data["dz:troop:1:1"].object.Description)
        for index in (2, 3, 4):
            stack = data[f"dz:troop:1:{index}"]
            self.assertIn("Old", stack.object.Description)
            self.assertLess(stack.x, 0)
            self.assertIsNone(data[f"dz:reserve:1:{index}"])
        solo = self.station([("Old", "https://example.org/world.png")], [False])
        self.assertEqual(solo["dz:planet:1:1"].object.CustomMesh.DiffuseURL, first.object.CustomMesh.DiffuseURL)
        self.assertTrue(first.object.CustomMesh.DiffuseURL.startswith("https://dune.zone/m/"))
        self.assertIsNone(solo["dz:reserve:1:1"])

    def test_same_world_can_hold_several_distinct_stacks(self):
        for n in (1, 2, 3, 4, 7, 64):
            data = self.station([("Home", "/image/planet/09.png")], ["Home"] * n)
            planet = data["dz:planet:1:1"]
            self.assertEqual(planet.x, 0)
            self.assertTrue(planet.object.Locked)
            self.assertFalse(planet.object.DragSelectable)
            self.assertFalse(planet.object.Hands)
            self.assertIsNone(data["dz:planet:1:2"])
            stacks = [data[f"dz:troop:1:{i + 1}"] for i in range(n)]
            for i, stack in enumerate(stacks):
                r = stack.object.Transform.scaleX
                self.assertLess(math.hypot(stack.x, stack.z - planet.z) + r, 1.50)
                for other in stacks[:i]:
                    self.assertGreater(math.hypot(stack.x - other.x, stack.z - other.z), 2 * r)

    def test_worlds_centre_in_front_of_the_shield_even_without_troops(self):
        data = self.station([("Kaitain", "/image/planet/06.png"), ("", "/image/planet/01.png")], [])
        left, right = data["dz:planet:1:1"], data["dz:planet:1:2"]
        a, b = left.object.Transform, right.object.Transform
        self.assertGreater(a.scaleX, a.scaleZ)
        self.assertAlmostEqual(a.scaleX / a.scaleZ, self.art["/image/planet/06.png"].aspect)
        self.assertAlmostEqual(a.scaleZ, b.scaleZ)
        self.assertAlmostEqual(left.x - 50 * a.scaleX, -(right.x + 50 * b.scaleX))
        self.assertGreater(left.z - 50 * a.scaleZ, 6.05)
        self.assertLess(left.z + 50 * a.scaleZ, 9.6)
        self.assertLess(left.x + 50 * a.scaleX, right.x - 50 * b.scaleX)

    def test_no_planets_centres_the_matching_wells(self):
        for n in (1, 2, 3, 7):
            data = self.station([], [False] * n)
            self.assertIsNone(data["dz:planet:1:1"])
            for i in range(1, n + 1):
                plate, pile = data[f"dz:reserve:1:{i}"], data[f"dz:troop:1:{i}"]
                self.assertEqual((pile.x, pile.z), (plate.x, plate.z))
                self.assertAlmostEqual(plate.x, -data[f"dz:reserve:1:{n - i + 1}"].x)
                self.assertGreater(plate.z, 6.05)
                self.assertLess(abs(plate.x) + plate.object.Transform.scaleX, 2.6)


if __name__ == "__main__":
    unittest.main()
