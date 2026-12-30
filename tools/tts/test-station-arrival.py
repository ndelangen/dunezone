"""Check the arrival of private wheels and public stations after the opening storm."""

import json
import unittest
from importlib import import_module

from compiled_table import static_url


scenery = import_module("test-scenery")


class StationArrivalTest(scenery.SceneryTable):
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
            self.assertEqual(data["ChildObjects"][1]["CustomMesh"]["MeshURL"], static_url("/obj/icon/spice.obj"))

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
                    if piece.getGMNotes() in tags or piece.getGMNotes().startswith(scenery.PLANNER_TAGS)}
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


if __name__ == "__main__":
    unittest.main()
