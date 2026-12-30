"""Verify the rotation snaps and tag filters emitted by the compiled TTS table."""

import json
import math
import subprocess
import unittest
from importlib import import_module
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, to_python


roster = import_module("test-leaders").roster

NATIVE = """
points = {
    {position={1, 2, 3}},
    {position={4, 5, 6}, rotation={0, 60, 0}, rotation_snap=true, tags={"my game"}},
    {position={0, 0, 0}, tags={"DZ:SNAP:LEADER:99:99"}}
}
Global = {
    getSnapPoints=function() return points end,
    setSnapPoints=function(list) points = list end
}
local spawn = spawnObjectData
function spawnObjectData(params)
    local piece = spawn(params)
    local tags = params.data.Tags or {}
    piece.getTags = function() return {table.unpack(tags)} end
    piece.addTag = function(tag) tags[#tags+1] = tag end
    piece.removeTag = function(tag)
        for i, current in ipairs(tags) do
            if current == tag then return table.remove(tags, i) end
        end
    end
    return piece
end
"""


class SnapTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        cls.save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))

    def load(self, play):
        self.lua.execute(self.save["LuaScript"])
        self.game.onLoad(json.dumps(play))
        self.game.flush()

    def state(self):
        return json.loads(self.game.onSave())

    def setUp(self):
        lua = self.lua = LuaRuntime()
        game = self.game = lua.globals()
        fixtures = roster(4)
        first = fixtures["factions/" + "a" * 32]
        first["data"]["planets"] = [dict(name="Home", image="/image/planet/09.png")]
        first["data"]["troops"] = first["data"]["troops"] + [dict(first["data"]["troops"][0], troopId="s")]
        first["troops"] = first["troops"] + [dict(troopId="s", front="/published/faction-troops/v/s.jpg")]
        game.fetch = lambda key: json.dumps(fixtures[key])
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        lua.execute(TABLE + NATIVE)
        self.original = to_python(game.points)[:2]
        for data in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from(dict(data=data), recursive=True))
        picks = [dict(id=letter * 32, seat=i, ready=True) for i, letter in enumerate("abcd", 1)]
        self.load(dict(stage="swap", count=4, rule="kiss", picks=picks))
        game.flip(game.find("dz:swap:start"))

    def matching(self, piece):
        tags = set(piece.getTags().values())
        return [p for p in self.game.points.values() if p.tags and tags.intersection(p.tags.values())]

    def assert_slot(self, piece, position, yaw):
        self.assertTrue(piece.use_snap_points)
        point, = self.matching(piece)
        self.assertTrue(point.rotation_snap)
        self.assertEqual(to_python(point.rotation), [0, yaw, 0])
        self.assertAlmostEqual(point.position[1], position.x)
        self.assertAlmostEqual(point.position[3], position.z)

    def test_crests_match_all_sectors_and_keep_players_points_after_reload(self):
        g = self.game
        token = g.find("dz:faction:2")
        token.addTag("personal")
        token.setRotation(self.lua.table(0, 45, 180))
        self.load(self.state())
        self.assertTrue(token.is_face_down)
        self.assertTrue(token.use_snap_points)
        self.assertIn("personal", token.getTags().values())
        points = self.matching(token)
        self.assertEqual(len(points), 18)
        radius = math.hypot(token.getPosition().x, token.getPosition().z)
        for i, p in enumerate(points):
            angle = 20 * i + 10
            self.assertTrue(p.rotation_snap)
            self.assertEqual(to_python(p.rotation), [0, (90 + angle) % 360, 0])
            self.assertAlmostEqual(p.position[1], radius * math.cos(math.radians(angle)))
            self.assertAlmostEqual(p.position[3], -radius * math.sin(math.radians(angle)))
        self.assertEqual(to_python(g.points)[:2], self.original)
        self.assertEqual(len(g.points), 2 + 18 + 3 + 5 + 6 + 8)

    def test_each_leader_has_only_its_own_private_well(self):
        g = self.game
        play = self.state()
        tiles = {o.data.CustomImage.ImageURL: o for o in g.getObjects().values()
                 if o.getGMNotes().startswith("dz:leader:")}
        for seat, owner in enumerate(play["seats"], 1):
            for i, url in enumerate(play["previews"]["leaders"][owner], 1):
                well = g.find(f"dz:leaderSlot:{seat}:{i}")
                self.assert_slot(tiles[url], well.getPosition(), well.getRotation().y)
        tile = tiles[play["previews"]["leaders"]["Red"][0]]
        zone = next(o for o in g.getObjects().values() if o.getGMNotes() == "dz:private" and o.data.FogColor == "Red")
        zone.setPosition(self.lua.table(0, 5.75, 0))
        g.onObjectPickUp("Red", tile)
        self.assertFalse(tile.use_snap_points)
        self.assertFalse(self.matching(tile))

    def test_a_new_foreign_zone_over_the_well_disables_its_native_snap_on_pickup(self):
        g = self.game
        tile = g.find("dz:leader:2")
        zone = next(o for o in g.getObjects().values() if o.getGMNotes() == "dz:private" and o.data.FogColor == "Red")
        clone = to_python(zone.getData())
        clone["FogColor"] = "White"
        overlap = g.spawnObjectData(self.lua.table_from(dict(data=clone), recursive=True))
        g.onObjectPickUp("Red", tile)
        self.assertFalse(self.matching(tile))
        self.assertFalse(tile.use_snap_points)
        overlap.destruct()
        g.onObjectPickUp("Red", tile)
        self.assertEqual(len(self.matching(tile)), 1)
        self.assertTrue(tile.use_snap_points)

    def waiting_stacks(self):
        stacks = {}
        for seat, kind in [(1, 1), (1, 2), (2, 1), (3, 1), (4, 1)]:
            tile = self.game.find(f"dz:troop:{seat}:{kind}")
            self.assertLess(tile.getPosition().y, 0)
            self.assertTrue(tile.getLock())
            self.assertFalse(tile.interactable)
            self.assertFalse(tile.use_snap_points)
            self.assertFalse(self.matching(tile))
            stacks[seat, kind] = tile.getGUID()
        return stacks

    def assert_stack_snaps(self, stacks):
        for (seat, kind), guid in stacks.items():
            tile = self.game.find(f"dz:troop:{seat}:{kind}")
            self.assertEqual(tile.getGUID(), guid)
            self.assertTrue(tile.interactable)
            self.assertFalse(tile.getLock())
            self.assert_slot(tile, tile.getPosition(), (180 - 90 * (seat - 1)) % 360)
        self.assertEqual(len(self.game.points), 2 + 18 + 3 + 5 + 6 + 8 + 5)

    def test_troops_wait_for_placement_then_match_their_own_stack_on_planets_or_wells(self):
        stacks = self.waiting_stacks()
        tags = (tag for p in to_python(self.game.points) for tag in p.get("tags", []))
        self.assertFalse(any(tag.startswith("dz:snap:troop:") for tag in tags))
        self.game.turn(self.game.find("dz:setup:coin"), 15)
        self.assert_stack_snaps(stacks)
        self.load(self.state())
        self.assert_stack_snaps(stacks)

    def test_prebuilt_troops_in_an_older_save_gain_snaps_only_at_placement(self):
        g = self.game
        saved = self.state()
        # Older tables put reserve stacks on the felt before opening setup.
        tile = g.find("dz:troop:1:1")
        # Reconstruct the legacy position from the new off-table staging record.
        _, _, _, x, z = json.loads(tile.memo.removeprefix("dz:stowed:"))
        tile.memo = ""
        tile.setPosition(self.lua.table(x, 0.65, z))
        tile.setInvisibleTo(self.lua.table())
        tile.setLock(False)
        tile.interactable = True
        self.load(saved)
        self.assertLess(tile.getPosition().y, 0)
        self.assertTrue(tile.getLock() and not tile.interactable)
        self.assertFalse(tile.use_snap_points)
        self.assertFalse(self.matching(tile))
        guid = tile.getGUID()
        g.turn(g.find("dz:setup:coin"), 15)
        self.assertEqual(g.find("dz:troop:1:1").getGUID(), guid)
        self.assert_slot(tile, tile.getPosition(), 180)

    def test_new_stacks_get_a_filter_on_pickup_but_unrelated_pieces_keep_their_tags(self):
        g = self.game
        g.turn(g.find("dz:setup:coin"), 15)
        self.lua.execute("""
            pile = spawnObjectData({data={Name="Stack", Tags={"personal"}, GMNotes=""}})
            members = {{gm_notes="dz:troop:1:2"}, {gm_notes="dz:troop:2:1"}}
            pile.getObjects = function() return members end
        """)
        g.onObjectPickUp("White", g.pile)
        self.assertIsNone(g.pile.use_snap_points)
        self.assertEqual(to_python(g.pile.getTags()), ["personal"])
        for enabled, other in [(False, "dz:troop:1:1"), (True, "dz:troop:2:1")]:
            with self.subTest(enabled=enabled, other=other):
                g.pile.use_snap_points = enabled
                g.members[2].gm_notes = "dz:troop:1:2"
                g.onObjectPickUp("White", g.pile)
                self.assert_slot(g.pile, g.find("dz:troop:1:2").getPosition(), 180)
                g.members[2].gm_notes = other
                g.onObjectPickUp("White", g.pile)
                self.assertFalse(self.matching(g.pile))
                self.assertEqual(to_python(g.pile.getTags()), ["personal"])
                self.assertIs(g.pile.use_snap_points, enabled)
        self.assertIsNone(g.find("dz:bank").use_snap_points)


if __name__ == "__main__":
    unittest.main()
