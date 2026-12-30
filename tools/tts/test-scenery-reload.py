"""Check scenery and saved positions while the board loads."""

import json
import unittest
from importlib import import_module

from compiled_table import static_url
from test import to_python


scenery = import_module("test-scenery")


class SceneryReloadTest(scenery.SceneryTable):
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
        self.assertEqual(mesh.MeshURL, static_url("/obj/medal/collider.obj"))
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
        self.assertEqual(symbol.data.ChildObjects[1].CustomMesh.MeshURL, static_url("/obj/emblem/atreides.obj"))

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
        self.reveal_covered_map(legacy=True)
        self.check_table(legacy=True)

    def queue_legacy_supplies(self):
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
        return saved

    def place_legacy_trays(self, queue):
        game = self.game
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
        return queued_storm["GMNotes"], spice.getGMNotes()

    def test_old_trays_move_queued_supplies_and_a_landing_card_before_dealing(self):
        game = self.game
        saved = self.queue_legacy_supplies()
        storm, spice = self.place_legacy_trays(saved["queue"])
        self.reload(json.dumps(saved))
        for tag in ("dz:supply:treachery", storm, spice):
            self.assertLess(game.find(tag).getPosition().y, 0)
            self.assertTrue(game.find(tag).getLock())
        self.assertGreater(game.find("dz:case").getPosition().y, 0)
        self.assertFalse(any(o.getGMNotes().startswith("dz:bay:") for o in game.getObjects().values()))
        self.show_map()
        for tag, x, z in (("dz:supply:treachery", -19.03, 3.34), (storm, 19.03, -3.34),
                          (spice, 19.03, 6.68), ("dz:case", -19.03, 6.68)):
            p = game.find(tag).getPosition()
            self.assertEqual((p.x, p.y, p.z), (x, 1.15, z), tag)
        self.assertNotIn("queue", json.loads(game.onSave()))


if __name__ == "__main__":
    unittest.main()
