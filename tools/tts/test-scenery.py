"""Check which pieces players can use after a deal or a saved game."""

import json
import unittest

from lupa.lua52 import LuaRuntime

from compiled_table import fresh_save, static_url
from test import TABLE, pick_factions, responses, start_draft, start_trade, to_python


TANK_HEIGHTS = {
    "dz:tanks:rim": -0.5, "dz:tanks:1": -0.5, "dz:tanks:2": -0.5,
    "dz:revival:coin": 0.516,
}
PLANNER_TAGS = ("dz:wheel:", "dz:mount:", "dz:dial:")
PLANNERS = [
    f"dz:{role}:{owner}:{key}" for owner in ("White", "Red")
    for role, key in (("wheel", "advanced"), ("mount", 1), ("dial", 0), ("dial", 1))
]
FIXED_SCENERY = (
    "dz:map", "dz:terrain:1", "dz:terrain:2", "dz:letters:1", "dz:storm",
    "dz:phase:title", "dz:phase:rail", *TANK_HEIGHTS,
)
SCENERY_COUNTS = {
    "dz:hand": 2, "dz:private": 2, "dz:inlay:": 3, "dz:table:": 1, "dz:bay:tray:": 12,
}


def matching_pieces(pieces, prefix):
    return [piece for piece in pieces if piece.getGMNotes().startswith(prefix)]


def hidden_colors(piece):
    return set(piece.hidden.values()) if piece.hidden else set()


def force_steps(opening):
    return [step for step in opening["steps"] if step["kind"] == "forces"]


class SceneryTable(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.save = fresh_save()

    def setUp(self):
        lua = self.lua = LuaRuntime()
        game = self.game = lua.globals()
        fixtures = self.fixtures = responses()
        for row in fixtures["rulesets/r"]["factions"][:2]:
            fixtures["factions/" + row["id"]]["emblemObj"] = "/obj/emblem/atreides.obj"
        game.fetch = lambda key: json.dumps(fixtures[key])
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        lua.execute(TABLE + """
            function enableClock()
                Time = setmetatable({}, {__index = function() return now/60 end})
            end
        """)
        for data in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from(dict(data=data), recursive=True))
        lua.execute(self.save["LuaScript"])
        game.onLoad(json.dumps(dict(stage="draft", count=2, rule="kiss")))
        game.flush()
        pick_factions(game)
        start_draft(game)
        game.flip(game.find("dz:swap:crest:1"))
        game.flip(game.find("dz:swap:crest:2"), 0)
        start_trade(game, duration=0)

    def reload(self, saved=None):
        game = self.game
        saved = saved or game.onSave()
        game.discardCallbacks()
        # TTS saves the lock but resets the script-only interaction flag.
        for piece in game.getObjects().values():
            piece.interactable = True
        self.lua.execute(self.save["LuaScript"])
        game.onLoad(saved)
        game.flush()

    def show_map(self):
        tile = self.game.find("dz:setup:coin")
        self.game.turn(tile, 15)
        self.assertIn("Place troops", tile.data.Nickname)

    def reveal_covered_map(self, legacy=False):
        self.check_covered(legacy)
        self.show_map()

    def check_covered(self, legacy=False):
        g = self.game
        self.check_stations(False, legacy)
        self.assertLess(g.find("dz:map").getPosition().y, 0)
        self.assertEqual(len(g.find("dz:map").getVectorLines()), 0)
        hidden = set(g.find("dz:map").hidden.values())
        self.assertLessEqual({"White", "Red", "Grey", "Black"}, hidden)
        pieces = list(g.getObjects().values())
        tags = {piece.getGMNotes() for piece in pieces}
        required = {"dz:terrain:1", "dz:terrain:2", "dz:troop:1:1", "dz:troop:2:1",
                    "dz:tanks:rim", "dz:letters:1"}
        self.assertFalse(required - tags)
        self.check_parked_pieces(pieces, hidden, 0 if legacy else -3)
        self.assertGreater(g.find("dz:setup:coin").getPosition().y, 0)
        self.assertNotIn("dz:storm", tags)
        self.assertNotIn("stormGuid", json.loads(g.onSave()))

    def check_parked_pieces(self, pieces, hidden, ceiling):
        waiting = ("dz:terrain:", "dz:troop:", "dz:reserve:", "dz:planet:", "dz:reserves:",
                   "dz:tanks:", "dz:revival:", "dz:letters:", "dz:preload:bay:")
        for piece in matching_pieces(pieces, waiting):
            tag = piece.getGMNotes()
            self.assertLess(piece.getPosition().y, ceiling, tag)
            self.assertEqual(hidden_colors(piece), hidden, tag)
            self.assertTrue(piece.getLock(), tag)
            self.assertFalse(piece.interactable, tag)

    def check_planners(self, visible):
        pieces = matching_pieces(self.game.getObjects().values(), PLANNER_TAGS)
        if visible:
            self.assertCountEqual([piece.getGMNotes() for piece in pieces], PLANNERS)
        for piece in pieces:
            self.check_planner_piece(piece, visible)

    def check_planner_piece(self, piece, visible):
        tag = piece.getGMNotes()
        _, role, owner, _ = tag.split(":")
        hidden = hidden_colors(piece)
        interactable = visible and role != "mount"
        self.assertEqual(piece.getPosition().y > 0, visible, tag)
        self.assertEqual(owner not in hidden, visible, tag)
        self.assertEqual(piece.getLock(), not visible or role != "dial", tag)
        self.assertEqual(piece.interactable, interactable, tag)
        if not interactable:
            self.assertLessEqual({"Grey", "Black", "White", "Red"} - {owner}, hidden, tag)

    def check_station_pieces(self, by_tag, seat, visible, legacy):
        self.assertNotIn(f"dz:receive:{seat}", by_tag)
        for role in ("alliance", "offerLabel", "bribes"):
            tag = f"dz:{role}:{seat}"
            if not visible and not legacy:
                self.assertNotIn(tag, by_tag)
                continue
            piece = by_tag[tag]
            movable = visible and role == "alliance"
            self.assertEqual(piece.getPosition().y > 0, visible, role)
            self.assertEqual(bool(len(piece.hidden or [])), not visible, role)
            self.assertEqual(piece.interactable, movable, role)
            self.assertEqual(piece.getLock(), not movable, role)

    def check_stations(self, visible, legacy=False):
        g = self.game
        self.check_planners(visible)
        for key in ("dz:bank", "dz:purse:1", "dz:faction:1"):
            self.assertGreater(g.find(key).getPosition().y, 0, key)
        by_tag = {piece.getGMNotes(): piece for piece in g.getObjects().values()}
        for seat in (1, 2):
            self.check_station_pieces(by_tag, seat, visible, legacy)
        if visible:
            self.check_station_layout()

    def check_station_layout(self):
        g = self.game
        crest, well = g.find("dz:faction:1"), g.find("dz:bribes:1")
        self.assertEqual(well.data.ChildObjects[2].CustomMesh.MeshURL, static_url("/obj/icon/spice.obj"))
        self.assertAlmostEqual(well.getRotation().y, 0)
        self.assertAlmostEqual(g.find("dz:bribes:2").getRotation().y, 180)
        fallback = g.find("dz:alliance:1")
        self.assertEqual(fallback.data.Name, "Custom_Tile")
        self.assertAlmostEqual(fallback.getPosition().x, -5.4)
        self.assertAlmostEqual(well.getPosition().x, 5.4)
        self.assertAlmostEqual(g.find("dz:offerLabel:1").getRotation().y, 180)
        g.turn(crest, 15)
        self.assertEqual(g.find("dz:bribes:1").getGUID(), well.getGUID())
        self.assertIs(well.interactable, False)
        g.turn(crest, -15)

    def check_table(self, legacy=False):
        self.check_stations(False, legacy)
        pieces = list(self.game.getObjects().values())
        self.check_removed_pieces(pieces)
        self.check_fixed_scenery(pieces)
        self.check_placement_controls()

    def check_removed_pieces(self, pieces):
        tags = {piece.getGMNotes() for piece in pieces}
        for removed in ("dz:tanks:label", "dz:bay:count", "dz:bay:auction"):
            self.assertNotIn(removed, tags)
        self.assertFalse(matching_pieces(pieces, ("dz:bidder:", "dz:auction:")))

    def check_fixed_scenery(self, pieces):
        scenery = [self.game.find(tag) for tag in FIXED_SCENERY]
        for prefix, count in SCENERY_COUNTS.items():
            found = matching_pieces(pieces, prefix)
            self.assertEqual(len(found), count, prefix)
            scenery.extend(found)
        for piece in scenery:
            self.assertTrue(piece.getLock(), piece.getGMNotes())
            self.assertIs(piece.interactable, False, piece.getGMNotes())

    def check_placement_controls(self):
        game = self.game
        self.assertTrue(game.find("dz:phase:1").getLock())
        for name in ("Storm", "dz:setup:coin", "dz:bank",
                     "dz:purse:1", "dz:shield:1",
                     "dz:faction:1", "dz:items:1", "dz:reserve:1:1"):
            self.assertIsNot(game.find(name).interactable, False, name)


class SceneryTest(SceneryTable):
    def test_setup_track_spawns_in_its_loading_state(self):
        self.lua.execute("""
            local spawn = spawnObjectData
            function spawnObjectData(params)
                local data = params.data
                if data.GMNotes == "dz:phase:rail" then railAlpha = data.ColorDiffuse.a end
                if data.GMNotes == "dz:phase:title" then firstTitle = data.Text.Text end
                if data.GMNotes == "dz:phase:1" then firstDiscY = data.Transform.posY end
                return spawn(params)
            end
        """)
        g = self.game
        g.flush()
        self.assertEqual(g.railAlpha, 0)
        self.assertEqual(g.firstTitle, "Setting out pieces")
        self.assertLess(g.firstDiscY, 0)
        coin = g.find("dz:phase:1")
        self.assertIn("Grey", coin.hidden.values())
        self.show_map()
        self.assertGreater(coin.getPosition().y, 0)
        self.assertFalse(len(coin.hidden))

    def test_map_waits_for_troops_across_the_before_forces_step_and_reload(self):
        g = self.game
        g.flush()
        self.assertIn("Forecast", g.find("dz:setup:coin").data.Nickname)
        self.check_covered()
        self.reload()
        self.check_covered()
        self.assertLess(g.find("dz:revival:coin").getPosition().y, -3)
        self.show_map()
        self.check_table()
        for key in ("dz:map", "dz:terrain:1", "dz:terrain:2"):
            self.assertFalse(len(g.find(key).hidden))
        self.assertAlmostEqual(g.find("dz:map").getPosition().y, 0.51)
        self.assertAlmostEqual(g.find("dz:terrain:1").getPosition().y, 0.604)
        g.turn(g.find("dz:setup:coin"), 15)
        self.reload()
        self.assertAlmostEqual(g.find("dz:terrain:1").getPosition().y, 0.604)
        self.assertEqual(len(g.find("dz:map").getVectorLines()), 1)

    def test_troops_and_planets_wait_through_treachery_then_return_to_their_own_spots(self):
        g = self.game
        kit = self.fixtures["factions/" + "a" * 32]["data"]
        kit["planets"] = [dict(name="Home", image="/image/planet/08.png", description="Home")]
        g.flush()
        saved = json.loads(g.onSave())
        forces = force_steps(saved["opening"])[0]
        saved["opening"]["steps"] = [
            dict(kind="treachery", title="Deal treachery", text="Trade", symbol="/vector/icon/treachery.svg"),
            forces
        ]
        saved["opening"]["index"] = 1
        self.reload(json.dumps(saved))
        self.reveal_covered_map()
        for seat in (1, 2):
            troop = g.find(f"dz:troop:{seat}:1")
            self.assertAlmostEqual(troop.getPosition().y, 0.65)
            self.assertFalse(troop.getLock())
            self.assertTrue(troop.interactable)
            self.assertEqual(len(troop.hidden), 0)
            self.assertEqual(troop.getQuantity(), 4)
        pieces = list(g.getObjects().values())
        worlds = matching_pieces(pieces, "dz:planet:")
        wells = matching_pieces(pieces, "dz:reserve:")
        self.assertEqual((len(worlds), len(wells)), (1, 1))
        for piece in worlds + wells:
            self.assertTrue(piece.getLock())
            self.assertAlmostEqual(piece.getPosition().y, 0.51)
            self.assertEqual(len(piece.hidden), 0)
        self.assertFalse(worlds[0].interactable)
        self.assertTrue(wells[0].interactable)

    def start_placement_animation(self):
        g = self.game
        g.rotate(g.find("dz:setup:coin"), 15, False, "White", 0)
        self.wait_for_rise("dz:tanks:rim", -1, 240)

    def wait_for_rise(self, tag, height, frames):
        for _ in range(frames):
            self.game.flush(1)
            if self.game.find(tag).getPosition().y > height:
                return
        self.fail(f"{tag} did not rise above {height} in {frames} frames")

    def tank_positions(self):
        return {tag: self.game.find(tag).getPosition() for tag in TANK_HEIGHTS}

    def test_tanks_rise_in_place_and_settle_within_the_first_69_frames(self):
        g = self.game
        g.enableClock()
        g.flush()
        self.start_placement_animation()
        start = self.tank_positions()
        g.flush(32)
        midway = self.tank_positions()
        for tag, height in TANK_HEIGHTS.items():
            piece = g.find(tag)
            self.assertTrue(piece.getLock(), tag)
            self.assertFalse(piece.interactable, tag)
            self.assertLess(start[tag].y, piece.getPosition().y, tag)
            self.assertLess(piece.getPosition().y, height, tag)
        self.assertGreater(g.find("dz:tanks:1").getPosition().y, g.find("dz:tanks:2").getPosition().y)
        g.flush(35)
        for tag, height in TANK_HEIGHTS.items():
            p = g.find(tag).getPosition()
            self.assertEqual((p.x, p.z), (midway[tag].x, midway[tag].z), tag)
            self.assertAlmostEqual(p.y, height, msg=tag)

    def test_save_during_tank_arrival_settles_without_a_second_flight(self):
        g = self.game
        g.enableClock()
        g.flush()
        self.check_covered()
        tile = g.find("dz:setup:coin")
        self.start_placement_animation()
        g.flush(20)
        first, last = g.find("dz:terrain:1"), g.find("dz:terrain:2")
        self.assertLess(first.getPosition().y, 0)
        self.assertLess(last.getPosition().y, 0)
        g.rotate(tile, 15, False, "White", 12)
        rising = {tag: g.find(tag) for tag in TANK_HEIGHTS}
        for tag, piece in rising.items():
            self.assertLess(piece.getPosition().y, TANK_HEIGHTS[tag], tag)
        staged = json.loads(g.onSave())
        self.assertEqual(staged["opening"]["steps"][staged["opening"]["index"] - 1]["kind"], "forces")
        self.assertLess(g.find("dz:letters:1").getPosition().y, -3)
        self.reload()
        for tag, piece in rising.items():
            self.assertEqual(g.find(tag).getGUID(), piece.getGUID(), tag)
            self.assertAlmostEqual(piece.getPosition().y, TANK_HEIGHTS[tag], msg=tag)
            self.assertTrue(piece.getLock(), tag)
            self.assertFalse(piece.interactable, tag)
        self.assertEqual(first.getPosition().y, 0.604)
        self.assertEqual(last.getPosition().y, 0.600)
        self.assertTrue(g.find("dz:letters:1"))
        self.assertEqual(g.find("dz:troop:1:1").getQuantity(), 4)
        self.assertFalse(g.find("dz:troop:1:1").getLock())

    def test_reload_during_the_placement_batch_keeps_spawned_tiles_and_finishes_the_queue(self):
        # A previous build deferred the entire batch to the placement step.
        g = self.game
        g.flush()
        saved = json.loads(g.onSave())
        saved["opening"]["index"] += 1
        saved["assembling"] = True
        first = g.find("dz:terrain:1")
        first_tag, first_guid = first.getGMNotes(), first.getGUID()
        last = g.find("dz:terrain:2")
        saved["queue"] = [to_python(last.getData())]
        last.destruct()
        self.reload(json.dumps(saved))
        self.check_table()
        tags = [piece.getGMNotes() for piece in g.getObjects().values()]
        for tag in ("dz:terrain:1", "dz:terrain:2", "dz:troop:1:1", "dz:troop:2:1"):
            self.assertEqual(tags.count(tag), 1, tag)
        self.assertEqual(g.find(first_tag).getGUID(), first_guid)
        resumed = json.loads(g.onSave())
        self.assertNotIn("queue", resumed)
        self.assertNotIn("assembling", resumed)
        self.assertTrue(resumed["later"])

    def test_names_appear_after_the_last_territory_and_early_tiles_stop_moving(self):
        g = self.game
        g.enableClock()
        g.flush()
        moving = ("dz:letters:", "dz:terrain:", "dz:tanks:", "dz:troop:")
        before = {o.getGMNotes(): o.getGUID() for o in matching_pieces(g.getObjects().values(), moving)}
        self.start_placement_animation()
        self.wait_for_rise("dz:terrain:1", 0.7, 200)
        g.flush(310)
        self.assertLess(g.find("dz:map").getPosition().y, 0)
        self.assertIn("Grey", g.find("dz:map").hidden.values())
        first, last = g.find("dz:terrain:1"), g.find("dz:terrain:2")
        self.assertEqual(first.getPosition().y, 0.604)
        self.assertGreater(last.getPosition().y, 0.7)
        self.assertLess(g.find("dz:letters:1").getPosition().y, -3)
        g.flush(70)
        self.assertEqual(first.getPosition().y, 0.604)
        self.assertEqual(last.getPosition().y, 0.600)
        name = g.find("dz:letters:1")
        self.assertTrue(name.getLock())
        self.assertGreater(name.getPosition().y, -0.5)
        g.flush(50)
        self.assertAlmostEqual(name.getPosition().y, -0.5)
        for tag, guid in before.items():
            self.assertEqual(g.find(tag).getGUID(), guid)
            self.assertFalse(len(g.find(tag).hidden), tag)
        self.assertEqual(last.getPosition().y, 0.600)

    def test_old_save_at_traitor_choice_parks_the_exposed_map_and_its_overlays(self):
        g = self.game
        g.flush()
        self.show_map()
        before = json.loads(g.onSave())
        for data in before.pop("later"):
            g.spawnObjectData(self.lua.table_from({"data": data}, recursive=True))
        original = {tag: g.find(tag).getGUID() for tag in TANK_HEIGHTS}
        choices = [dict(kind=kind, title=kind, text="Choose", ready=True,
                        symbol="/vector/icon/traitor.svg") for kind in ("traitors", "returns")]
        before["opening"]["steps"] = choices + force_steps(before["opening"])
        before["opening"]["index"] = 1
        before["opening"].pop("shown", None)
        self.reload(json.dumps(before))
        self.check_covered(legacy=True)
        g.turn(g.find("dz:setup:coin"), 15)
        self.check_covered(legacy=True)
        self.reload()
        self.reveal_covered_map(legacy=True)
        for tag, guid in original.items():
            piece = g.find(tag)
            self.assertEqual(piece.getGUID(), guid, tag)
            self.assertFalse(len(piece.hidden), tag)
            self.assertFalse(piece.interactable, tag)
        self.assertLess(g.find("dz:revival:coin").getPosition().x, 0)
        self.assertGreater(g.find("dz:revival:coin").getPosition().y, 0.5)
        self.assertEqual(len(g.find("dz:terrain:1").getVectorLines()), 1)
        self.assertAlmostEqual(g.find("dz:terrain:1").getPosition().y, 0.604)
        self.assertEqual(len(g.find("dz:map").getVectorLines()), 1)
        self.assertTrue(g.find("Storm"))


if __name__ == "__main__":
    unittest.main()
