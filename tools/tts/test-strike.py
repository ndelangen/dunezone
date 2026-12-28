"""Reconstruct the two halves of the public battle pointer in the compiled TTS save."""

import json
import math
import subprocess
import unittest
from itertools import permutations, product
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, to_python


# The shared table models flat tokens. A pointer also pitches and rolls, and
# its imported colliders must be off before it leaves the loading area.
POINTER = """
Time = setmetatable({}, {__index = function() return now/60 end})
local spawn = spawnObjectData
function spawnObjectData(params)
    local o = spawn(params)
    if o.getGMNotes() ~= "dz:battle:pointer" then return o end
    local t = o.data.Transform
    assert(t.posY < 0, "pointer spawned above the table")
    local function collider()
        local c = {enabled=true}
        c.set = function(key, value)
            if key == "enabled" and value == false and c.enabled then
                assert(t.posY < 0, "pointer was already above the table when collisions were disabled")
            end
            c[key] = value
        end
        return c
    end
    o.colliders = {collider(), collider()}
    o.getComponentsInChildren = function(kind)
        assert(kind == "Collider")
        return o.colliders
    end
    o.setPosition = function(v)
        if v[2] >= 0 then
            assert(not o.loading_custom and not o.spawning, "pointer moved before its mesh loaded")
            for _, c in ipairs(o.colliders) do assert(not c.enabled, "pointer moved with a live collider") end
        end
        t.posX, t.posY, t.posZ = v[1], v[2], v[3]
    end
    o.setRotation = function(v) t.rotX, t.rotY, t.rotZ = v[1], v[2], v[3] end
    o.getRotation = function() return {x=t.rotX, y=t.rotY, z=t.rotZ} end
    o.setPositionSmooth, o.setRotationSmooth = o.setPosition, o.setRotation
    return o
end
"""


def world_vertices(piece, side):
    """After TTS mirrors OBJ X, Unity scales, rotates about Z, X, Y, then translates."""
    t = piece.data.Transform
    rx, ry, rz = map(math.radians, (t.rotX, t.rotY, t.rotZ))
    vertices = []
    for x, y, z in ((0, 0, 0), (0, 0, 1), (side, 0, 0)):
        x, y, z = x * t.scaleX, y * t.scaleY, z * t.scaleZ
        x, y = x * math.cos(rz) - y * math.sin(rz), x * math.sin(rz) + y * math.cos(rz)
        y, z = y * math.cos(rx) - z * math.sin(rx), y * math.sin(rx) + z * math.cos(rx)
        x, z = x * math.cos(ry) + z * math.sin(ry), z * math.cos(ry) - x * math.sin(ry)
        vertices.append((x + t.posX, y + t.posY, z + t.posZ))
    return vertices


class StrikeTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))
        cls.script = save["LuaScript"] + "\nreturn Strike"

    def setUp(self):
        self.lua = LuaRuntime()
        self.game = game = self.lua.globals()
        game.decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        self.lua.execute(TABLE + POINTER)
        self.strike = self.lua.execute(self.script)

    def battle(self, x, z, above):
        return self.lua.table(
            point=self.lua.table(x=x, y=.679, z=z),
            center=self.lua.table(x=2.3, y=.93, z=6.2 if above else -6.2),
            above=above, stage="preparing",
        )

    def pieces(self):
        parts = [o for o in self.game.getObjects().values() if o.getGMNotes() == "dz:battle:pointer"]
        self.assertEqual(len(parts), 2)
        parts.sort(key=lambda piece: piece.data.CustomMesh.MeshURL)
        for obj, side in zip(parts, ("left", "right")):
            self.assertRegex(obj.data.CustomMesh.MeshURL, rf"/obj/battle/pointer-{side}\.obj\?v=\w+$")
            self.assertTrue(obj.getLock())
            self.assertIs(obj.interactable, False)
            self.assertIs(obj.data.DragSelectable, False)
            self.assertIs(obj.data.Hands, False)
        return parts

    def ids(self):
        return [o.getGUID() for o in self.pieces()]

    def corners(self):
        left, right = self.pieces()
        for obj in (left, right):
            for collider in obj.colliders.values():
                self.assertIs(collider.enabled, False)
        foot, *a = world_vertices(left, -1)
        other, *b = world_vertices(right, 1)
        self.assertLess(math.dist(foot, other), 1e-6)
        i, j = min(product(range(2), repeat=2), key=lambda pair: math.dist(a[pair[0]], b[pair[1]]))
        apex, start, end = a[i], a[1-i], b[1-j]
        self.assertLess(math.dist(apex, b[j]), 1e-6)
        # Both right angles lie at the same point on the longest side.
        length = math.dist(start, end)
        self.assertGreaterEqual(length + 1e-6, max(math.dist(start, apex), math.dist(end, apex)))
        self.assertAlmostEqual(math.dist(start, foot) + math.dist(foot, end), length, places=6)
        dot = sum((x-h) * (v-u) for x, h, u, v in zip(apex, foot, start, end))
        self.assertAlmostEqual(dot, 0, places=6)
        return start, end, apex

    def assert_shape(self, battle, reach=1):
        cx = battle.center.x
        cz = battle.center.z + (-3.576 if battle.above else 2.688)
        p = battle.point
        expected = [(cx-.96, 1.55, cz), (cx+.96, 1.55, cz),
                    (cx+(p.x-cx)*reach, 1.55-.84*reach, cz+(p.z-cz)*reach)]
        actual = self.corners()
        mismatch = min(max(math.dist(v, w) for v, w in zip(order, expected)) for order in permutations(actual))
        self.assertLess(mismatch, 1e-6, (actual, expected))

    def test_exact_corners_and_altitude_for_either_side_and_off_axis_targets(self):
        for above in (True, False):
            for x in (-10, 2.3, 10):
                b = self.battle(x, -8 if above else 8, above)
                self.strike.show(b)
                self.game.flush()
                self.assert_shape(b)

    def test_short_pointer_splits_the_capsule_edge(self):
        for delta in (-.9, 0, .9):
            b = self.battle(2.3 + delta, 6.2 - 3.576 - .02, True)
            self.strike.show(b)
            self.game.flush()
            self.assert_shape(b)

    def test_delayed_extension_and_same_meshes_through_reveal(self):
        b = self.battle(2.3, 0, True)
        self.strike.show(b)
        # At 60 fps the 140 ms delay ends at frame 8.4. The next 12 frames
        # extend the tip, with the cubic ease-out 7/8 of the way there at six.
        self.game.flush(8)
        self.assertTrue(all(o.getPosition().y < 0 for o in self.pieces()))
        self.game.flush(7)
        self.assert_shape(b, 7/8)
        self.game.flush(6)
        self.assert_shape(b)
        ids = self.ids()
        for stage in ("countdown", "opening", "revealed"):
            b.stage = stage
            self.strike.show(b)
            self.assertEqual(self.ids(), ids)
            self.assert_shape(b)

    def test_reposition_keeps_tip_fixed_and_pivots_through_the_drop(self):
        b = self.battle(-2, .5, False)
        self.strike.show(b)
        self.game.flush()
        ids = self.ids()
        for above in (True, False):
            b.above = above
            b.center = self.lua.table(x=-5.4 if above else 2.3, z=6.2 if above else -6.2)
            self.strike.show(b)
            for frame in range(1, 14):
                self.game.flush(1)
                self.assertEqual(self.ids(), ids)
                tip, a, c = sorted(self.corners(), key=lambda v: v[1])
                self.assertLess(math.dist(tip, (b.point.x, .71, b.point.z)), 1e-6)
                self.assertAlmostEqual(a[1], 1.55)
                self.assertAlmostEqual(c[1], 1.55)
                self.assertAlmostEqual(a[2], c[2])
                self.assertAlmostEqual(abs(a[0] - c[0]), 1.92)
                if frame == 6:
                    self.assertAlmostEqual((a[0] + c[0])/2, b.point.x)
                    self.assertAlmostEqual(a[2], b.point.z)
            self.assert_shape(b)

    def test_uncached_import_stays_below_the_board_until_colliders_can_be_disabled(self):
        b = self.battle(1, 7, False)
        self.strike.show(b)
        delayed = self.pieces()[1]
        delayed.loading_custom = True
        self.game.flush(30)
        self.assertTrue(all(o.getPosition().y < 0 for o in self.pieces()))
        delayed.loading_custom = False
        self.game.flush()
        self.assert_shape(b)

    def test_move_before_spawn_finishes_uses_the_most_recent_placement(self):
        b = self.battle(2, 0, False)
        self.strike.show(b)
        ids = self.ids()
        delayed = self.pieces()[0]
        delayed.spawning = True
        self.game.flush(15)
        b.above = True
        b.center = self.lua.table(x=2.3, z=6.2)
        self.strike.show(b)
        self.game.flush(15)
        self.assertTrue(all(o.getPosition().y < 0 for o in self.pieces()))
        delayed.spawning = False
        self.game.flush()
        self.assertEqual(self.ids(), ids)
        self.assert_shape(b)

    def test_reload_and_cancel_mid_animation_leave_no_duplicates(self):
        rail = self.lua.execute('return spawnObjectData({data={GMNotes="dz:battle:tray"}})')
        b = self.battle(3, .1, False)
        self.strike.show(b)
        self.game.flush(10)
        self.game.discardCallbacks()
        self.strike = self.lua.execute(self.script)
        self.strike.show(b)
        self.game.flush()
        self.assert_shape(b)
        self.strike.show(self.battle(2, 0, True))
        self.strike.clear()
        self.game.flush()
        self.assertEqual(len(self.game.getObjects()), 1)
        self.assertFalse(rail.isDestroyed())


if __name__ == "__main__":
    unittest.main()
