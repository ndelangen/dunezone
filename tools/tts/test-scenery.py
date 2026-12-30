"""Check which pieces players can use after a deal or a saved game."""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, pick_factions, responses, start_draft, start_trade, to_python


TANK_HEIGHTS = {
    "dz:tanks:rim": -0.5, "dz:tanks:1": -0.5, "dz:tanks:2": -0.5,
    "dz:revival:coin": 0.516,
}
PLANNER_TAGS = ("dz:wheel:", "dz:mount:", "dz:dial:")


class SceneryTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        cls.save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))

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

    def check_covered(self, legacy=False):
        g = self.game
        self.check_stations(False, legacy)
        self.assertLess(g.find("dz:map").getPosition().y, 0)
        self.assertEqual(len(g.find("dz:map").getVectorLines()), 0)
        hidden = set(g.find("dz:map").hidden.values())
        self.assertLessEqual({"White", "Red", "Grey", "Black"}, hidden)
        by_tag = {p.getGMNotes(): p for p in g.getObjects().values()}
        waiting = ("dz:terrain:", "dz:troop:", "dz:reserve:", "dz:planet:", "dz:reserves:",
                   "dz:tanks:", "dz:revival:", "dz:letters:", "dz:preload:bay:")
        for tag in ("dz:terrain:1", "dz:terrain:2", "dz:troop:1:1", "dz:troop:2:1",
                    "dz:tanks:rim", "dz:letters:1"):
            self.assertIn(tag, by_tag)
        for tag, piece in by_tag.items():
            if tag.startswith(waiting):
                self.assertLess(piece.getPosition().y, 0 if legacy else -3, tag)
                self.assertEqual(set(piece.hidden.values()), hidden, tag)
                self.assertTrue(piece.getLock(), tag)
                self.assertFalse(piece.interactable, tag)
        self.assertGreater(g.find("dz:setup:coin").getPosition().y, 0)
        tags = set(by_tag)
        self.assertNotIn("dz:storm", tags)
        self.assertNotIn("stormGuid", json.loads(g.onSave()))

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
        forces = next(step for step in saved["opening"]["steps"] if step["kind"] == "forces")
        saved["opening"]["steps"] = [
            dict(kind="treachery", title="Deal treachery", text="Trade", symbol="/vector/icon/treachery.svg"),
            forces
        ]
        saved["opening"]["index"] = 1
        self.reload(json.dumps(saved))
        self.check_covered()
        self.show_map()
        troops = [g.find(f"dz:troop:{seat}:1") for seat in (1, 2)]
        worlds = [o for o in g.getObjects().values() if o.getGMNotes().startswith("dz:planet:")]
        wells = [o for o in g.getObjects().values() if o.getGMNotes().startswith("dz:reserve:")]
        self.assertEqual((len(worlds), len(wells)), (1, 1))
        for troop in troops:
            p = troop.getPosition()
            self.assertAlmostEqual(p.y, 0.65)
            self.assertFalse(troop.getLock())
            self.assertTrue(troop.interactable)
            self.assertEqual(len(troop.hidden), 0)
            self.assertEqual(troop.getQuantity(), 4)
        for piece in worlds + wells:
            self.assertTrue(piece.getLock())
            self.assertAlmostEqual(piece.getPosition().y, 0.51)
            self.assertEqual(len(piece.hidden), 0)
        self.assertFalse(worlds[0].interactable)
        self.assertTrue(wells[0].interactable)

    def start_placement_animation(self):
        g = self.game
        g.rotate(g.find("dz:setup:coin"), 15, False, "White", 0)
        for _ in range(240):
            g.flush(1)
            if g.find("dz:tanks:rim").getPosition().y > -1:
                return
        self.fail("Troop placement did not finish loading")

    def test_tanks_rise_in_place_and_settle_within_the_first_69_frames(self):
        g = self.game
        g.enableClock()
        g.flush()
        self.start_placement_animation()
        start = {tag: g.find(tag).getPosition() for tag in TANK_HEIGHTS}
        g.flush(32)
        midway = {tag: g.find(tag).getPosition() for tag in TANK_HEIGHTS}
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
        terrain = {first.getGMNotes(): first.getGUID()}
        last = g.find("dz:terrain:2")
        saved["queue"] = [to_python(last.getData())]
        last.destruct()
        self.reload(json.dumps(saved))
        self.check_table()
        tags = [piece.getGMNotes() for piece in g.getObjects().values()]
        for tag in ("dz:terrain:1", "dz:terrain:2", "dz:troop:1:1", "dz:troop:2:1"):
            self.assertEqual(tags.count(tag), 1, tag)
        for tag, guid in terrain.items():
            self.assertEqual(g.find(tag).getGUID(), guid)
        resumed = json.loads(g.onSave())
        self.assertNotIn("queue", resumed)
        self.assertNotIn("assembling", resumed)
        self.assertTrue(resumed["later"])

    def test_names_appear_after_the_last_territory_and_early_tiles_stop_moving(self):
        g = self.game
        g.enableClock()
        g.flush()
        before = {o.getGMNotes(): o.getGUID() for o in g.getObjects().values()
                  if o.getGMNotes().startswith(("dz:letters:", "dz:terrain:", "dz:tanks:", "dz:troop:"))}
        self.start_placement_animation()
        for _ in range(200):
            g.flush(1)
            if g.find("dz:terrain:1").getPosition().y > 0.7:
                break
        else:
            self.fail("No map sweep after the case docked")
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
        before["opening"]["steps"] = [dict(kind=kind, title=kind, text="Choose", ready=True,
                                          symbol="/vector/icon/traitor.svg") for kind in ("traitors", "returns")] + [
            step for step in before["opening"]["steps"] if step["kind"] == "forces"]
        before["opening"]["index"] = 1
        before["opening"].pop("shown", None)
        self.reload(json.dumps(before))
        self.check_covered(legacy=True)
        g.turn(g.find("dz:setup:coin"), 15)
        self.check_covered(legacy=True)
        self.reload()
        self.check_covered(legacy=True)
        self.show_map()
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

    def check_planners(self, visible):
        pieces = [piece for piece in self.game.getObjects().values()
                  if piece.getGMNotes().startswith(PLANNER_TAGS)]
        if visible:
            self.assertCountEqual([piece.getGMNotes() for piece in pieces], [
                f"dz:{role}:{owner}:{key}" for owner in ("White", "Red")
                for role, key in (("wheel", "advanced"), ("mount", 1), ("dial", 0), ("dial", 1))
            ])
        for piece in pieces:
            tag = piece.getGMNotes()
            _, role, owner, _ = tag.split(":")
            hidden = set(piece.hidden.values()) if piece.hidden else set()
            self.assertEqual(piece.getPosition().y > 0, visible, tag)
            self.assertEqual(owner not in hidden, visible, tag)
            self.assertEqual(piece.getLock(), not visible or role != "dial", tag)
            self.assertEqual(piece.interactable, visible and role != "mount", tag)
            if not visible or role == "mount":
                self.assertLessEqual({"Grey", "Black", "White", "Red"} - {owner}, hidden, tag)

    def check_stations(self, visible, legacy=False):
        g = self.game
        self.check_planners(visible)
        for key in ("dz:bank", "dz:purse:1", "dz:faction:1"):
            self.assertGreater(g.find(key).getPosition().y, 0, key)
        by_tag = {piece.getGMNotes(): piece for piece in g.getObjects().values()}
        for seat in (1, 2):
            self.assertNotIn(f"dz:receive:{seat}", by_tag)
            for role in ("alliance", "offerLabel", "bribes"):
                tag = f"dz:{role}:{seat}"
                if not visible and not legacy:
                    self.assertNotIn(tag, by_tag)
                    continue
                piece = by_tag[tag]
                self.assertEqual(piece.getPosition().y > 0, visible, role)
                self.assertEqual(bool(len(piece.hidden or [])), not visible, role)
                self.assertEqual(piece.interactable, visible and role == "alliance", role)
                self.assertEqual(piece.getLock(), not (visible and role == "alliance"), role)

        if not visible:
            return
        crest, well = g.find("dz:faction:1"), g.find("dz:bribes:1")
        self.assertIn("/obj/icon/spice.obj", well.data.ChildObjects[2].CustomMesh.MeshURL)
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

    def test_battle_planners_wait_until_the_storm_stops_moving(self):
        g = self.game
        g.flush()
        g.Player.Red.seated = True
        self.check_planners(False)
        self.show_map()
        self.check_planners(False)
        g.turn(g.find("dz:setup:coin"), 15)
        g.answerStorm()
        g.flush(150)
        self.assertTrue(json.loads(g.onSave())["opening"]["spinning"])
        self.check_planners(False)
        g.flush()
        self.check_planners(True)

    def test_stations_wait_for_the_end_of_the_opening_storm_across_reload(self):
        g = self.game
        g.flush()
        self.check_stations(False)
        self.show_map()
        self.check_stations(False)
        tile = g.find("dz:setup:coin")
        g.turn(tile, 15)
        saved = json.loads(g.onSave())["opening"]
        self.assertEqual(saved["steps"][saved["index"] - 1]["kind"], "storm")
        self.check_stations(False)
        self.reload()
        self.check_stations(False)
        # A mid-spin save already has the destination. FirstStorm finishes on load.
        spinning = json.loads(g.onSave())
        spinning["opening"]["spinning"] = True
        self.reload(json.dumps(spinning))
        self.check_stations(True)
        self.reload()
        self.check_stations(True)

    def test_reload_upgrades_the_old_label_and_crest_before_and_after_the_storm(self):
        g = self.game
        g.flush()
        saved = json.loads(g.onSave())
        saved["later"] = [d for d in saved["later"] if not d.get("GMNotes", "").startswith("dz:bribes:")]
        label = dict(Name="3DText", GMNotes="dz:receive:1", Text=dict(Text="Bribes"))
        crest = dict(Name="Custom_Model", GMNotes="dz:bribes:1", CustomMesh=dict(MeshURL="/obj/emblem/atreides.obj"))
        saved["later"].extend([label, crest])
        self.reload(json.dumps(saved))
        self.check_stations(False)
        queued = json.loads(g.onSave())["later"]
        spots = [d for d in queued if d.get("GMNotes", "").startswith(("dz:bribes:", "dz:receive:"))]
        self.assertCountEqual([d["GMNotes"] for d in spots], ["dz:bribes:1", "dz:bribes:2"])
        for data in spots:
            self.assertIn("/obj/icon/spice.obj", data["ChildObjects"][1]["CustomMesh"]["MeshURL"])

        self.show_map()
        g.turn(g.find("dz:setup:coin"), 15)
        saved = json.loads(g.onSave())
        saved["opening"]["spinning"] = True
        self.reload(json.dumps(saved))
        self.check_stations(True)
        g.find("dz:bribes:1").destruct()
        for data in (crest, label):
            g.spawnObjectData(self.lua.table_from({"data": data}, recursive=True))
        other = g.find("dz:bribes:2").getGUID()
        self.reload()
        self.check_stations(True)
        self.assertEqual(g.find("dz:bribes:2").getGUID(), other)
        restored = g.find("dz:bribes:1").getGUID()
        self.reload()
        self.assertEqual(g.find("dz:bribes:1").getGUID(), restored)
        self.assertEqual(sum(o.getGMNotes() == "dz:bribes:1" for o in g.getObjects().values()), 1)

    def test_reloading_reserves_card_sheets_in_deferred_alliance_stands(self):
        g = self.game
        g.flush()
        saved = json.loads(g.onSave())
        stand = next(p for p in saved["later"] if p["GMNotes"] == "dz:alliance:1")
        # Older tables have to recover the last ID from the attached card.
        saved.pop("sheetId", None)
        stand["ChildObjects"] = [dict(Name="CardCustom", CardID=84700, CustomDeck={"847": {}})]
        self.reload(json.dumps(saved))
        recovered = json.loads(g.onSave())
        self.assertGreaterEqual(recovered["sheetId"], 847)
        stand = next(p for p in recovered["later"] if p["GMNotes"] == "dz:alliance:1")
        del stand["ChildObjects"]
        self.reload(json.dumps(recovered))
        self.assertGreaterEqual(json.loads(g.onSave())["sheetId"], 847)

    def test_reload_during_station_arrival_keeps_the_final_storm_order(self):
        g = self.game
        g.flush()
        self.show_map()
        g.turn(g.find("dz:setup:coin"), 15)
        saved = json.loads(g.onSave())
        # Two votes share a priority. The storm moves past the second crest.
        vote = saved["phases"][0]
        saved["phases"][:1] = [dict(vote, seat=i, order=i) for i in (1, 2)]
        saved["storm"] = saved["ring"][1] + 1
        saved["opening"]["spinning"] = True
        g.discardCallbacks()
        self.lua.execute(self.save["LuaScript"])
        g.onLoad(json.dumps(saved))
        for _ in range(120):
            g.flush(1)
            mid = json.loads(g.onSave())
            if "queue" in mid:
                break
        self.assertIn("queue", mid)
        self.assertGreater(mid["opening"]["index"], len(mid["opening"]["steps"]))
        self.reload(json.dumps(mid))
        self.check_stations(True)
        restored = json.loads(g.onSave())
        self.assertEqual([p["seat"] for p in restored["phases"][:2]], [2, 1])
        self.assertEqual(restored["phaseStep"], 0)

    def test_old_storm_save_hides_exposed_stations_and_restores_the_original_pieces(self):
        g = self.game
        g.flush()
        g.Player.Red.seated = True
        self.show_map()
        g.turn(g.find("dz:setup:coin"), 15)
        # Pair the old storm prompt with a table that already has its stations.
        saved = json.loads(g.onSave())
        tags = {data["GMNotes"] for data in saved.pop("later")}
        g.answerStorm()
        g.flush()
        self.check_planners(True)
        original = {piece.getGMNotes(): (piece.getGUID(), piece.getPosition().y)
                    for piece in g.getObjects().values()
                    if piece.getGMNotes() in tags or piece.getGMNotes().startswith(PLANNER_TAGS)}
        self.reload(json.dumps(saved))
        self.check_stations(False, legacy=True)
        saved = json.loads(g.onSave())
        saved["opening"]["spinning"] = True
        self.reload(json.dumps(saved))
        self.check_stations(True)
        for tag, (guid, y) in original.items():
            piece = g.find(tag)
            self.assertEqual(piece.getGUID(), guid)
            self.assertAlmostEqual(piece.getPosition().y, y)

    def check_table(self, legacy=False):
        game = self.game
        self.check_stations(False, legacy)
        pieces = list(game.getObjects().values())
        tags = [o.getGMNotes() for o in pieces]
        for removed in ("dz:tanks:label", "dz:bay:count", "dz:bay:auction"):
            self.assertNotIn(removed, tags)
        self.assertFalse(any(tag.startswith(("dz:bidder:", "dz:auction:")) for tag in tags))
        fixed = [
            "dz:map", "dz:terrain:1", "dz:terrain:2", "dz:letters:1", "dz:storm",
            "dz:phase:title", "dz:phase:rail",
            "dz:tanks:rim", "dz:revival:coin",
        ]
        for seat in (1, 2):
            fixed.append(f"dz:tanks:{seat}")
        scenery = [game.find(tag) for tag in fixed]
        for prefix, count in (("dz:hand", 2), ("dz:private", 2), ("dz:inlay:", 3),
                              ("dz:table:", 1), ("dz:bay:tray:", 12)):
            found = [o for o in pieces if o.getGMNotes().startswith(prefix)]
            self.assertEqual(len(found), count, prefix)
            scenery.extend(found)
        for piece in scenery:
            self.assertTrue(piece.getLock(), piece.getGMNotes())
            self.assertIs(piece.interactable, False, piece.getGMNotes())

        # Players can use these pieces while placing troops.
        self.assertTrue(game.find("dz:phase:1").getLock())
        for name in ("Storm", "dz:setup:coin", "dz:bank",
                     "dz:purse:1", "dz:shield:1",
                     "dz:faction:1", "dz:items:1", "dz:reserve:1:1"):
            self.assertIsNot(game.find(name).interactable, False, name)

    def test_fresh_deal_and_reload_keep_scenery_inert(self):
        self.game.flush()
        self.show_map()
        self.check_table()
        custom = self.lua.execute('return spawnObjectData({data={Name="3DText", Locked=true, GMNotes="Player note"}})')
        self.reload()
        self.check_table()
        self.assertTrue(custom.interactable)

    def test_round_board_support_keeps_the_terrain_height_and_sector_lines(self):
        self.game.flush()
        self.show_map()
        board = self.game.find("dz:map")
        self.assertEqual(board.data.Name, "Custom_Model")
        mesh = board.data.CustomMesh
        self.assertEqual(mesh.ColliderURL, mesh.MeshURL)
        self.assertTrue(mesh.MeshURL.split("?")[0].endswith("/obj/medal/collider.obj"))
        self.assertIsNone(mesh.DiffuseURL)
        self.assertIs(mesh.Convex, False)
        scale = board.getScale()
        self.assertEqual(scale.x, scale.z)
        self.assertAlmostEqual(scale.x, 15.23)
        self.assertAlmostEqual(board.getPosition().y + 0.125 * scale.y, 0.588)
        self.assertEqual(board.data.Nickname, "Plain")
        self.assertIn(json.loads(self.game.onSave())["title"], board.data.Description)
        self.assertEqual(len(board.getVectorLines()), 1)
        first = board.positionToWorld(board.getVectorLines()[1].points[1])
        self.assertAlmostEqual(first[1], -15)
        self.assertAlmostEqual(first[2], 0.66)
        self.assertAlmostEqual(first[3], 15)

    def test_reload_replaces_only_the_square_board_support_once(self):
        g = self.game
        g.flush()
        self.show_map()
        original = g.find("dz:map")
        terrain = g.find("dz:terrain:1").getGUID()
        original.data.Name = "backgammon_piece_white"
        original.data.CustomMesh = None
        original.setScale(self.lua.table(32.8, 0.68, 32.8))
        self.reload()
        self.assertTrue(original.isDestroyed())
        board = g.find("dz:map")
        self.assertEqual(board.data.Name, "Custom_Model")
        self.assertEqual(board.data.Nickname, "Plain")
        self.assertEqual(board.getGUID(), json.loads(g.onSave())["map"])
        self.assertFalse(board.interactable)
        self.assertEqual(len(board.getVectorLines()), 1)
        self.reload()
        self.assertEqual(g.find("dz:map").getGUID(), board.getGUID())
        self.assertEqual(g.find("dz:terrain:1").getGUID(), terrain)

    def test_saving_during_the_board_upgrade_reuses_the_spawning_base(self):
        g = self.game
        g.flush()
        self.show_map()
        old = g.find("dz:map")
        # TTS returns a detached copy of the object data.
        self.lua.execute("""
            local old = find("dz:map")
            old.getData = function()
                return {Name="backgammon_piece_white", GMNotes="dz:map", Locked=true,
                    Transform={posX=0,posY=0.51,posZ=0,scaleX=32.8,scaleY=0.68,scaleZ=32.8}}
            end
        """)
        saved = g.onSave()
        g.discardCallbacks()
        self.lua.execute(self.save["LuaScript"])
        g.onLoad(saved)
        pending = g.find("dz:base:" + old.getGUID())
        self.assertFalse(old.isDestroyed())
        self.assertEqual(json.loads(g.onSave())["map"], old.getGUID())
        self.lua.execute("""
            local base = find("dz:base:" .. find("dz:map").getGUID())
            local guid, check = base.getGUID, Wait.condition
            base.getGUID = function() return "" end
            Wait.condition = function(done, registered)
                assert(not registered())
                waitForRegistration = true
                Wait.condition = check
                base.getGUID = guid
                check(done, registered)
            end
        """)
        self.reload()
        self.assertTrue(g.waitForRegistration)
        self.assertTrue(old.isDestroyed())
        self.assertEqual(g.find("dz:map").getGUID(), pending.getGUID())
        self.assertEqual(len(g.find("dz:map").getVectorLines()), 1)

    def test_ring_menu_sorts_casualties_outside_revival_and_survives_reload(self):
        g = self.game
        g.flush()
        self.show_map()
        crest = g.find("dz:faction:1")
        other = g.find("dz:faction:2")
        crest.menu["Arrange the tanks by hand"]("White")
        troop = g.find("dz:troop:1:1").takeObject()
        mark = g.find("dz:tanks:2")
        g.dropOn(troop, mark)
        self.assertAlmostEqual(troop.getPosition().x, mark.getPosition().x)
        self.assertIsNotNone(other.menu["Sort the tanks by faction"])
        self.reload()
        other.menu["Sort the tanks by faction"]("White")
        g.flush()
        self.assertAlmostEqual(troop.getPosition().x, g.find("dz:tanks:1").getPosition().x)
        self.assertIsNotNone(crest.menu["Arrange the tanks by hand"])

    def test_reload_replaces_the_old_tank_token_with_one_inert_symbol(self):
        g = self.game
        g.flush()
        g.find("dz:tanks:1").destruct()
        old = self.lua.execute('return spawnObjectData({data={Name="Custom_Tile", GMNotes="dz:tanks:1"}})')
        self.reload()
        symbol = g.find("dz:tanks:1")
        self.assertEqual(set(symbol.hidden.values()), set(g.find("dz:map").hidden.values()))
        self.assertFalse(symbol.interactable)
        self.show_map()
        self.assertTrue(old.isDestroyed())
        self.reload()
        pieces = [o for o in g.getObjects().values() if o.getGMNotes() == "dz:tanks:1"]
        self.assertEqual(len(pieces), 1)
        symbol = pieces[0]
        self.assertTrue(symbol.getLock())
        self.assertFalse(symbol.interactable)
        self.assertIn("/obj/emblem/atreides.obj", symbol.data.ChildObjects[1].CustomMesh.MeshURL)

    def test_reload_during_deal_protects_existing_terrain_and_queued_station_pieces(self):
        self.game.flush()
        saved = json.loads(self.game.onSave())
        # Older queues interleaved terrain and stations in one initial deal.
        all_later = saved.pop("later")
        tile = self.game.find("dz:terrain:1")
        queued = self.game.find("dz:terrain:2")
        saved["queue"] = [to_python(queued.getData())] + all_later
        queued.destruct()
        self.reload(json.dumps(saved))
        self.assertFalse(tile.interactable)
        self.assertIsNotNone(self.game.find("dz:terrain:2"))
        self.check_covered(legacy=True)
        self.show_map()
        self.check_table(legacy=True)

    def test_old_trays_move_queued_supplies_and_a_landing_card_before_dealing(self):
        game = self.game
        game.flush()
        saved = json.loads(game.onSave())
        queue = saved["queue"] = saved.pop("later")
        for piece in list(game.getObjects().values()):
            if piece.getGMNotes().startswith("dz:supply:"):
                data = to_python(piece.getData())
                data["Transform"]["posY"] = 1.15
                data["Locked"] = False
                data.pop("Memo", None)
                queue.append(data)
                piece.destruct()
        for key, x, z in (("treachery", -17.52, 4.5), ("storm", 19.92, 0), ("spice", 17.52, 4.5)):
            game.spawnObjectData(self.lua.table_from(dict(data=dict(
                Name="BlockSquare", GMNotes="dz:bay:tray:" + key,
                Transform=dict(posX=x, posY=-0.59, posZ=z-1.95))), recursive=True))
        spice_data = next(p for p in queue if p.get("GMNotes", "").startswith("dz:supply:spice"))
        queue.remove(spice_data)
        spice = game.spawnObjectData(self.lua.table_from({"data": spice_data}, recursive=True))
        spice.setPosition({1: 17.52, 2: 2.65, 3: 4.5})
        spice.memo = "dz:landing:[17.52,1.15,4.5]"
        queued_storm = next(p for p in queue if p.get("GMNotes", "").startswith("dz:supply:storm"))
        queued_storm["Locked"] = False
        queued_storm["Transform"].update(posX=19.92, posZ=0)
        treachery = next(piece for piece in queue if piece.get("GMNotes") == "dz:supply:treachery")
        treachery["Transform"].update(posX=-17.52, posZ=4.5)
        queue.append(dict(Name="Custom_Model_Bag", GMNotes="dz:case",
                          Transform=dict(posX=-19.92, posY=1.15, posZ=-4.5)))
        self.reload(json.dumps(saved))
        for tag in ("dz:supply:treachery", queued_storm["GMNotes"], spice.getGMNotes()):
            self.assertLess(game.find(tag).getPosition().y, 0)
            self.assertTrue(game.find(tag).getLock())
        self.assertGreater(game.find("dz:case").getPosition().y, 0)
        self.assertFalse(any(o.getGMNotes().startswith("dz:bay:") for o in game.getObjects().values()))
        self.show_map()
        for tag, x, z in (("dz:supply:treachery", -19.03, 3.34), (queued_storm["GMNotes"], 19.03, -3.34),
                          (spice.getGMNotes(), 19.03, 6.68), ("dz:case", -19.03, 6.68)):
            p = game.find(tag).getPosition()
            self.assertEqual((p.x, p.y, p.z), (x, 1.15, z), tag)
        self.assertNotIn("queue", json.loads(game.onSave()))


if __name__ == "__main__":
    unittest.main()
