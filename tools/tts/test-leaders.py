"""Deal real leader tiles in the compiled save and return them to their private wells."""

import json
import math
import unittest
from string import ascii_lowercase

from lupa.lua52 import LuaRuntime

from compiled_table import fixture_script, fresh_save, static_url
from test import TABLE, finish_setup, responses, to_python


SIZES = (3, 5, 6, 8)


def roster(count):
    fixtures = responses()
    rules = fixtures["rulesets/r"]
    base = rules["factions"][1]
    faction = fixtures["factions/" + base["id"]]
    rules["factions"] = []
    for seat, letter in enumerate(ascii_lowercase[:count], 1):
        variant = dict(base, id=letter * 32, name=letter, familyId=letter, slug=letter)
        rules["factions"].append(variant)
        size = SIZES[(seat - 1) % len(SIZES)]
        values = ("2", "X", "5", "0", "7", "5", "E", "10")
        members = [dict(memberId=str(i), name=f"Leader {i}", strength=values[i-1]) for i in range(1, size + 1)]
        portraits = [dict(memberId=m["memberId"], front=f"/published/leaders/{letter}/{m['memberId']}.jpg?v=one")
                     for m in members]
        fixtures["factions/" + variant["id"]] = dict(
            faction, leaders=portraits, data=dict(faction["data"], leaders=members))
    return fixtures


def point(piece):
    p = piece.getPosition()
    return p.x, p.z


class LeaderTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.save = fresh_save()

    def load(self, state):
        self.table = self.lua.execute(fixture_script(self.save) + "\nreturn Tabletop")
        self.game.onLoad(json.dumps(state))
        self.game.flush()

    def deal(self, count=4, *, pause_at_wells=False):
        lua = self.lua = LuaRuntime()
        game = self.game = lua.globals()
        fixtures = roster(count)
        game.fetch = lambda key: json.dumps(fixtures[key])
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        lua.execute(TABLE)
        for data in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from(dict(data=data), recursive=True))
        picks = [dict(id=letter * 32, seat=i, ready=True) for i, letter in enumerate(ascii_lowercase[:count], 1)]
        self.load(dict(stage="swap", count=count, rule="kiss", picks=picks))
        game.flip(game.find("dz:swap:start"), 0)
        if pause_at_wells:
            for _ in range(600):
                game.flush(1)
                if self.wells():
                    break
        else:
            game.flush()
        play = json.loads(game.onSave())
        self.assertNotIn("queue", play)
        self.colors = play["seats"]
        self.zones = {p.data.FogColor: p for p in game.getObjects().values() if p.getGMNotes() == "dz:private"}
        self.tiles = {p.data.CustomImage.ImageURL: p for p in game.getObjects().values()
                      if p.getGMNotes().startswith("dz:leader:")}
        self.faces = play["previews"]["leaders"]
        return game

    def well(self, seat, index):
        return self.game.find(f"dz:leaderSlot:{seat}:{index}")

    def check_private(self, well, owner):
        self.assertTrue(well.getLock())
        self.assertIs(well.interactable, False)
        hidden = set(well.hidden.values())
        self.assertNotIn(owner, hidden)
        self.assertLessEqual((set(self.colors) | {"Grey", "Black"}) - {owner}, hidden)

    def wells(self):
        return [p for p in self.game.getObjects().values() if p.getGMNotes().startswith("dz:leaderSlot:")]

    def check_blank_row(self, seat, owner):
        zone = self.zones[owner]
        scale = self.table.scale(len(self.colors))
        yaw = zone.getRotation().y
        portraits = self.faces[owner]
        size = SIZES[(seat - 1) % len(SIZES)]
        self.assertEqual(len(portraits), size)
        pitch = min(2, 10 / size)
        for i, face in enumerate(portraits, 1):
            tile, well = self.tiles[face], self.well(seat, i)
            self.check_private(well, owner)
            self.assertEqual(tile.getGMNotes(), f"dz:leader:{seat}")
            self.assertFalse(well.data.CustomMesh.DiffuseURL)
            self.assertFalse(well.data.Tooltip)
            self.assertEqual(well.data.CustomMesh.ColliderURL, static_url("/obj/copperplate/collider.obj"))
            self.assertAlmostEqual(tile.getScale().x, 0.45 * pitch * scale)
            self.assertLess(tile.getScale().x, well.getScale().x)
            self.assertLess(well.getScale().x * 2, pitch * scale)
            x = (i - (size + 1) / 2) * pitch
            target = zone.positionToWorld(self.lua.table(
                x * scale / zone.getScale().x, 0, 0.5 - (5.7 - 3.48) * scale / zone.getScale().z))
            for part in (tile, well):
                self.assertAlmostEqual(math.dist(point(part), (target[1], target[3])), 0)
                self.assertAlmostEqual(part.getRotation().y % 360, (180 + yaw) % 360)

    def test_blank_wells_at_every_chair_with_short_and_long_rosters(self):
        for count in range(2, 17):
            with self.subTest(count=count):
                self.deal(count)
                self.assertEqual(len(self.wells()), len(self.tiles))
                for seat, owner in enumerate(self.colors, 1):
                    self.check_blank_row(seat, owner)

    def test_leaders_snap_and_reload_between_batches_of_wells(self):
        game = self.deal(6, pause_at_wells=True)
        self.assertEqual(len(self.wells()), 4)
        owner = self.colors[-1]
        tile = self.tiles[self.faces[owner][-1]]
        home = point(tile)
        tile.zones = self.lua.table(self.zones[owner])
        game.dropOn(tile, self.zones[owner], owner, 0)
        self.assertAlmostEqual(math.dist(point(tile), home), 0)
        game.flush(1)
        existing = {well.getGUID() for well in self.wells()}
        self.assertEqual(len(existing), 8)

        play = json.loads(game.onSave())
        game.discardCallbacks()
        self.load(play)
        self.assertEqual(len(self.wells()), len(self.tiles))
        self.assertLessEqual(existing, {well.getGUID() for well in self.wells()})
        self.check_private(self.well(6, 5), owner)

    def test_casualties_read_strongest_first_across_rows_and_after_reload(self):
        game = self.deal(7)
        setup = json.loads(game.onSave())["opening"]
        for step in setup["steps"]:
            if step["kind"] == "forces":
                break
            game.turn(game.find("dz:setup:coin"), 15)
        owner = self.colors[3]
        tiles = [self.tiles[url] for url in self.faces[owner]]
        for i in (0, 6, 5, 1, 7, 2, 4, 3):
            game.dropOn(tiles[i], game.find("dz:tanks:4"), owner)

        def verify(expected):
            ordered = sorted(expected, key=lambda i: (-round(point(tiles[i])[1], 3), point(tiles[i])[0]))
            self.assertEqual(ordered, expected)

        verify([7, 4, 2, 5, 0, 3, 1, 6])
        self.load(json.loads(game.onSave()))
        verify([7, 4, 2, 5, 0, 3, 1, 6])
        game.onObjectPickUp(owner, tiles[4])
        tiles[4].zones = self.lua.table(self.zones[owner])
        game.dropOn(tiles[4], self.well(4, 1), owner)
        verify([7, 2, 5, 0, 3, 1, 6])
        self.assertAlmostEqual(math.dist(point(tiles[4]), point(self.well(4, 5))), 0)

    def test_drop_on_another_slot_returns_to_own_well_without_turning_over(self):
        game = self.deal(16)
        for seat in (2, 7, 16):
            owner = self.colors[seat - 1]
            tile = self.tiles[self.faces[owner][-1]]
            tile.zones = self.lua.table(self.zones[owner])
            radius = tile.getScale().x
            tile.setScale(self.lua.table(0.25, 1, 0.25))
            for flip in (0, 180):
                tile.setRotation(self.lua.table(0, 71, flip))
                game.dropOn(tile, self.well(seat, 1), owner)
                own = self.well(seat, len(self.faces[owner]))
                self.assertAlmostEqual(math.dist(point(tile), point(own)), 0)
                self.assertEqual(tile.is_face_down, flip == 180)
                self.assertAlmostEqual(tile.getRotation().y % 360, own.getRotation().y % 360)
                self.assertAlmostEqual(tile.getScale().x, radius)
                self.assertFalse(tile.getLock())

    def test_public_drop_faces_north_without_moving(self):
        game = self.deal()
        tile = self.tiles[self.faces["Red"][0]]
        for flip in (0, 180):
            tile.setPosition(self.lua.table(4, 1, 8))
            tile.setRotation(self.lua.table(0, 74, flip))
            game.onObjectDrop("Red", tile)
            game.flush()
            self.assertEqual(point(tile), (4, 8))
            self.assertEqual(tile.getRotation().y, 180)
            self.assertEqual(tile.is_face_down, flip == 180)

    def test_turn_and_flip_use_the_seat_angle_only_in_the_correct_well(self):
        game = self.deal()
        tile = self.tiles[self.faces["Red"][0]]
        for target, yaw in ((self.well(2, 1), 90), (self.well(2, 2), 180)):
            spot = point(target)
            tile.setPosition(self.lua.table(spot[0], 0.6, spot[1]))
            before = tile.is_face_down
            game.rotate(tile, 45, True, "Red")
            self.assertEqual(tile.getRotation().y, yaw)
            self.assertNotEqual(tile.is_face_down, before)
            self.assertEqual(point(tile), spot)

    def test_drop_requires_matching_zone_and_artwork(self):
        game = self.deal()
        zone, foreign = self.zones["Red"], self.zones["White"]
        tile = self.tiles[self.faces["Red"][0]]

        def stays_put(*zones):
            tile.zones = self.lua.table(*zones)
            tile.setPosition(zone.positionToWorld(self.lua.table(0.35, -0.45, 0)))
            before = point(tile)
            game.onObjectDrop("Red", tile)
            game.flush()
            self.assertEqual(point(tile), before)

        stays_put()
        stays_put(foreign)
        stays_put(zone, foreign)
        original_position, original_size = foreign.getPosition(), foreign.getScale()
        destination = self.well(2, 1).getPosition()
        foreign.setPosition(self.lua.table(destination.x, original_position.y, destination.z))
        foreign.setScale(self.lua.table(2, original_size.y, 2))
        stays_put(zone)
        foreign.setPosition(self.lua.table(original_position.x, original_position.y, original_position.z))
        foreign.setScale(self.lua.table(original_size.x, original_size.y, original_size.z))
        for key, invalid in (("Name", "ScriptingTrigger"), ("FogReverseHiding", True), ("FogColor", "White")):
            original = zone.data[key]
            zone.data[key] = invalid
            stays_put(zone)
            zone.data[key] = original
        # The tile is inside, but the well or the return flight would be exposed.
        original = zone.getScale()
        zone.setScale(self.lua.table(original.x, original.y, 4))
        stays_put(zone)
        zone.setScale(self.lua.table(original.x, 6, original.z))
        stays_put(zone)
        zone.setScale(self.lua.table(original.x, original.y, original.z))
        tile.held_by_color = "Red"
        stays_put(zone)
        tile.held_by_color = ""
        tile.setLock(True)
        stays_put(zone)
        tile.setLock(False)
        tile.data.CustomImage.ImageURL = self.faces["White"][0]
        stays_put(zone)

    def place_old_roster(self):
        owner = self.colors[2]
        zone = self.zones[owner]
        row = [self.tiles[face] for face in self.faces[owner]]
        wells = [self.well(3, i) for i in range(1, 7)]
        targets = [point(well) for well in wells]
        for well in wells:
            well.destruct()
        scale = self.table.scale(len(self.colors))
        for tile, x, z in zip(row, [-4, -2, 0, 2, 4, 4], [3.48] * 5 + [-0.46]):
            tile.zones = self.lua.table(zone)
            tile.setPosition(zone.positionToWorld(self.lua.table(
                x * scale / zone.getScale().x, -0.45, 0.5 - (5.7 - z) * scale / zone.getScale().z)))
            tile.setScale(self.lua.table(0.9, 1, 0.9))
        row[1].setPosition(self.lua.table(7, 1, 12))
        row[1].zones = self.lua.table()
        row[2].setPosition(zone.positionToWorld(self.lua.table(-0.2, -0.45, 0)))
        targets[1:3] = [point(row[1]), point(row[2])]
        return row, targets

    def test_upgrade_moves_only_leaders_still_in_the_old_layout(self):
        game = self.deal()
        row, targets = self.place_old_roster()
        self.load(json.loads(game.onSave()))
        for i, tile in enumerate(row):
            self.assertAlmostEqual(math.dist(point(tile), targets[i]), 0)
            if i not in (1, 2):
                self.assertAlmostEqual(tile.getScale().x, 0.75)
                self.assertAlmostEqual(tile.getRotation().y, 0)

    def reload_with_damaged_wells(self):
        self.well(1, 2).destruct()
        for well in self.wells():
            well.hidden, well.interactable = None, True
        self.load(json.loads(self.game.onSave()))
        self.assertEqual(len(self.wells()), len(self.tiles))
        for seat, owner in enumerate(self.colors, 1):
            for i in range(1, len(self.faces[owner]) + 1):
                well = self.well(seat, i)
                self.check_private(well, owner)
                self.assertFalse(well.data.CustomMesh.DiffuseURL)

    def planned_guids(self):
        plan = json.loads(self.game.onSave()).get("plans", {}).get("White", [])
        return [entry["guid"] for entry in plan]

    def test_wheel_holds_the_original_leader_across_reload_until_the_owner_picks_it_up(self):
        game = self.deal()
        finish_setup(game)
        wheel = game.find("dz:wheel:White:advanced")
        tile = self.tiles[self.faces["White"][1]]
        wheel.zones = tile.zones = self.lua.table(self.zones["White"])
        guid, full_size = tile.getGUID(), tile.getScale().x
        game.dropOn(tile, wheel, "White")

        self.assertEqual(self.planned_guids(), [guid])
        self.assertLess(tile.getScale().x, full_size)
        self.assertGreater(tile.getPosition().y, wheel.getPosition().y)
        self.assertGreater(math.dist(point(tile), point(self.well(1, 2))), 0.1)
        position = point(tile)

        self.reload_with_damaged_wells()
        self.assertEqual(self.planned_guids(), [guid])
        self.assertAlmostEqual(math.dist(point(tile), position), 0)
        game.onObjectPickUp("Red", tile)
        game.flush()
        self.assertEqual(self.planned_guids(), [guid])
        self.assertAlmostEqual(math.dist(point(tile), position), 0)
        tile.held_by_color = "White"
        game.onObjectPickUp("White", tile)
        self.assertFalse(self.planned_guids())
        self.assertFalse(tile.getLock())
        self.assertAlmostEqual(tile.getScale().x, full_size)
        tile.held_by_color = None
        game.dropOn(tile, self.well(1, 2), "White")
        self.assertAlmostEqual(math.dist(point(tile), point(self.well(1, 2))), 0)


if __name__ == "__main__":
    unittest.main()
