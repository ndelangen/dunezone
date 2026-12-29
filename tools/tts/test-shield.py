"""Exercise shield menus, private readers and save restoration in a two-player game."""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, responses, to_python


MENUS = """
local spawn = spawnObjectData
function spawnObjectData(params)
    local o = spawn(params)
    o.menu = {}
    o.clearContextMenu = function() o.menu = {} end
    o.addContextMenuItem = function(name, callback)
        assert(not o.menu[name])
        o.menu[name] = callback
    end
    return o
end
"""


class ShieldTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        cls.save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))

    def setUp(self):
        lua = self.lua = LuaRuntime()
        game = self.game = lua.globals()
        fixtures = responses()
        game.fetch = lambda key: json.dumps(fixtures[key])
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        lua.execute(TABLE + MENUS)
        for obj in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from(dict(data=obj), recursive=True))
        picks = [dict(id=letter * 32, seat=i, ready=False) for i, letter in enumerate("ab", 1)]
        self.load(dict(stage="swap", count=2, rule="kiss", picks=picks))
        game.Player.Red.seated = True
        game.Player.Red.steam_id = "guest"
        game.onPlayerChangeColor("Red")
        game.flip(game.find("dz:swap:crest:1"))
        game.rotate(game.find("dz:swap:crest:2"), 0, True, "Red")
        game.flip(game.find("dz:swap:start"))
        self.case = game.find("dz:items:1")
        self.shield = game.find("dz:shield:1")
        self.other = game.find("dz:shield:2")

    def load(self, state):
        self.decks = self.lua.execute(self.save["LuaScript"] + "\nreturn Decks")
        self.game.onLoad(json.dumps(state))
        self.game.flush()

    def test_either_player_can_open_the_bidder_from_any_current_case(self):
        opened = []
        self.decks.openBidder = lambda play, color: opened.append((play.count, color))
        white = self.case.menu["Open bidder"]
        red = self.game.find("dz:items:2").menu["Open bidder"]
        white("Red")
        red("White")
        self.assertEqual(opened, [(2, "Red"), (2, "White")])
        opened.clear()
        white("White")
        red("Red")
        self.assertEqual(opened, [(2, "White"), (2, "Red")])

        self.game.onLoad(self.game.onSave())
        self.game.flush()
        opened.clear()
        white("White")
        self.assertEqual(opened, [])
        self.case.menu["Open bidder"]("White")
        self.assertEqual(opened, [(2, "White")])

    def test_old_shield_stops_casting_shadows_once_and_keeps_its_menu(self):
        self.lua.execute("""
            local screen = find("dz:shield:1")
            local mesh = screen.data.CustomMesh
            mesh.CastShadows = true
            screen.getCustomObject = function() return {cast_shadows=mesh.CastShadows} end
            screen.setCustomObject = function(options) mesh.CastShadows=options.cast_shadows end
        """)
        for _ in range(2):
            self.load(json.loads(self.game.onSave()))
            self.assertFalse(self.shield.data.CustomMesh.CastShadows)
            self.assertEqual(self.shield.reloads, 1)
        self.shield.menu["Hide this shield"]("White")
        self.assertLess(self.shield.getPosition().y, 0)

    def test_old_shield_keeps_faction_details_and_points_to_the_case(self):
        self.shield.setDescription(
            "Drop your faction token here for your sheet or your lamp for this step.\n"
            "Right-click your lamp to hide or show shields.\nLeader\nStart here."
        )
        self.load(json.loads(self.game.onSave()))
        description = self.shield.data.Description
        self.assertNotIn("lamp", description)
        self.assertIn("Worthless", description)
        self.assertTrue(description.endswith("Leader\nStart here."))

    def test_either_player_can_lower_an_occupied_seats_shield(self):
        mesh = self.shield.data.CustomMesh
        self.assertFalse(mesh.CastShadows)
        self.assertIn("/shield.obj?v=", mesh.MeshURL)
        self.assertEqual(mesh.ColliderURL, mesh.MeshURL.replace("/shield.obj", "/shield-foot.obj"))
        self.case.menu["Lower this shield"]("Red")
        self.assertLess(self.shield.getPosition().y, 0)
        self.assertAlmostEqual(self.other.getPosition().y, 0.51)
        self.other.menu["Hide this shield"]("White")
        self.assertLess(self.other.getPosition().y, 0)
        self.case.menu["Raise this shield"]("Red")
        self.assertAlmostEqual(self.shield.getPosition().y, 0.51)
        self.assertLess(self.other.getPosition().y, 0)

    def test_case_restores_shield_after_reload(self):
        original = to_python(self.shield.getPosition())
        self.shield.menu["Hide this shield"]("White")
        state = json.loads(self.game.onSave())
        self.assertTrue(state["hiddenShields"]["1"])
        self.assertTrue(self.shield.getLock())
        self.assertFalse(self.shield.interactable)
        self.assertEqual(len(self.shield.hidden), 18)
        self.case.clearContextMenu()
        self.shield.setPosition(self.lua.table(original["x"], 0.51, original["z"]))
        self.load(state)
        self.assertLess(self.shield.getPosition().y, 0)
        self.case.menu["Raise this shield"]("White")
        self.assertEqual(to_python(self.shield.getPosition()), original)
        self.assertTrue(self.shield.getLock())
        self.assertTrue(self.shield.interactable)
        self.assertEqual(len(self.shield.hidden), 0)

    def test_private_view_respects_lowered_shields(self):
        self.case.menu["Toggle shields for me"]("White")
        self.assertEqual(list(self.shield.hidden.values()), ["White"])
        self.assertEqual(list(self.other.hidden.values()), ["White"])
        self.other.menu["Hide this shield"]("Red")
        self.load(json.loads(self.game.onSave()))
        self.assertEqual(list(self.shield.hidden.values()), ["White"])
        self.case.menu["Toggle shields for me"]("White")
        self.assertEqual(len(self.shield.hidden), 0)
        self.assertLess(self.other.getPosition().y, 0)
        self.assertEqual(len(self.other.hidden), 18)

    def test_territory_names_follow_the_player_who_clicked_the_case(self):
        toggle = "Toggle territory names for me"
        self.case.menu[toggle]("Red")
        self.assertEqual(json.loads(self.game.onSave())["hiddenNameViews"], {"Red": True})
        self.game.find("dz:items:2").menu[toggle]("Red")
        self.assertFalse(json.loads(self.game.onSave()).get("hiddenNameViews"))

    def test_any_case_toggles_only_the_clickers_view_and_keeps_the_book_menu(self):
        case = self.case
        toggle = "Toggle shields for me"
        case.menu[toggle]("Red")
        for shield in (self.shield, self.other):
            self.assertEqual(list(shield.hidden.values()), ["Red"])
            self.assertGreater(shield.getPosition().y, 0)
        actions = {"Open bidder", "Toggle rulebooks", "Toggle table guide", "Lower this shield", toggle}
        self.assertTrue(actions.issubset(case.menu))
        case.clearContextMenu()
        self.load(json.loads(self.game.onSave()))
        self.assertEqual(list(self.other.hidden.values()), ["Red"])
        self.assertTrue(actions.issubset(case.menu))
        self.game.find("dz:items:2").menu[toggle]("Red")
        for shield in (self.shield, self.other):
            self.assertEqual(len(shield.hidden), 0)

    def test_lowering_keeps_readers_and_private_zones(self):
        game = self.game
        def zones():
            return {o.getGUID(): to_python(o.data.Transform) for o in game.getObjects().values()
                    if o.getGMNotes() == "dz:private"}
        before = zones()
        self.assertEqual(len(before), 2)
        at = self.shield.getPosition()
        self.case.menu["Lower this shield"]("White")
        token = game.find("dz:faction:1")
        token.setPosition(self.lua.table(at.x, 1, at.z))
        game.onObjectDrop("White", token)
        self.case.menu["Toggle table guide"]("White")
        game.flush()
        sheet, guide = game.find("dz:sheet:shield:1"), game.find("dz:reader:1")
        self.case.menu["Raise this shield"]("White")
        self.assertEqual(before, zones())
        for page in (sheet, guide):
            self.assertFalse(page.isDestroyed())
            self.assertIn("Red", page.hidden.values())
            self.assertNotIn("White", page.hidden.values())


if __name__ == "__main__":
    unittest.main()
