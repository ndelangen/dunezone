"""Run python tools/tts/test-draft.py to exercise the compiled draft with a large catalogue."""

import json
import re
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from draft_catalogue import catalogue
from draft_controls import DraftControls
from draft_selection import DraftSelection
from draft_tokens import DraftTokens
from draft_variants import DraftVariants
from test import TABLE, click_control, responses, to_python


HOST = "White"
MOTION = """
Time = setmetatable({}, {__index = function(_, key) if key == "time" then return now / 60 end end})
Wait.time = function(callback, seconds) Wait.frames(callback, math.ceil(seconds * 60)) end
"""


class DraftTest(DraftSelection, DraftVariants, DraftControls, DraftTokens, unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        cls.save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))

    def setUp(self):
        lua = LuaRuntime()
        self.execute = lua.execute
        game = self.game = lua.globals()
        fixtures = self.fixtures = responses()
        self.rules = fixtures["rulesets/r"]
        self.rows = self.rules["factions"] = catalogue()
        self.requests = []

        def fetch(key):
            self.requests.append(key)
            return json.dumps(fixtures[key])

        game.fetch = fetch
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        lua.execute(TABLE + MOTION)
        for data in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from({"data": data}, recursive=True))
        self.load_draft()

    def load(self, state):
        self.game.discardCallbacks()
        self.execute(self.save["LuaScript"])
        self.game.onLoad(json.dumps(state))
        self.game.flush()

    def load_draft(self, count=2, **options):
        self.load({"stage": "draft", "count": count, "rule": "kiss", **options})

    def load_all(self, count=2, **options):
        self.load_draft(count, allFactions=True, **options)

    def linked_picks(self):
        return [{"id": row["id"], "enabled": True} for row in self.rows if row["linked"]]

    def state(self):
        return json.loads(self.game.onSave())

    def pieces(self, kind="crest"):
        return [o for o in self.game.getObjects().values() if o.getGMNotes().startswith(f"dz:draft:{kind}:")]

    def search(self, text, color=HOST, editing=False):
        field = self.game.find("dz:draft:search")
        field.input.value = text
        self.game[field.input.input_function](field, color, text, editing)
        if not editing:
            self.game.flush()

    def toggle_scope(self, color=HOST):
        click_control(self.game, "dz:draft:scope", color)

    def add_random(self, color=HOST):
        click_control(self.game, "dz:draft:random", color)

    def draft_rows(self):
        return self.state()["draft"]

    def selected_ids(self):
        return {row["id"] for row in self.draft_rows() if row["enabled"]}

    def parked(self):
        return self.pieces("parked")

    def captions(self):
        return self.pieces("caption")

    def selected_artwork(self):
        selected = {c["id"] for c in self.draft_rows()}
        expected = {}
        for row in self.rows:
            if row["id"] not in selected:
                continue
            token = row["token"].removeprefix("/published/").replace(".jpg", ".png")
            expected["https://dune.zone/api/tts/v1/images/" + token] = row
        return expected

    def check_token(self, tile, expected):
        self.assertEqual(tile.data.Name, "Custom_Tile")
        image = tile.data.CustomImage
        self.assertEqual(image.ImageURL, image.ImageSecondaryURL)
        row = expected[image.ImageURL]
        if tile.getGMNotes().startswith("dz:draft:parked:"):
            self.assertEqual(tile.getGMNotes(), "dz:draft:parked:" + row["id"])
        else:
            label = " ".join(tile.data.Nickname.split())
            self.assertTrue(label.endswith(f"{row['name']} / {row['variantName']}"))

    def token_guids(self):
        """Check the selected artwork for every family, including the hidden tiles."""
        expected = self.selected_artwork()
        tiles = self.pieces() + self.pieces("pool") + self.parked()
        for tile in tiles:
            self.check_token(tile, expected)
        self.assertCountEqual([tile.data.CustomImage.ImageURL for tile in tiles], expected.keys())
        return {tile.data.CustomImage.ImageURL: tile.getGUID() for tile in tiles}

    def positions(self):
        return {piece.data.Nickname: (piece.getPosition().x, piece.getPosition().z) for piece in self.pieces()}

    def check_pool(self, expected):
        small = self.pieces("pool")
        self.assertEqual(len(small), expected)
        # A family has one physical crest, including picks on other pages.
        names = [re.search(r"House \d+", obj.data.Nickname)[0] for obj in self.pieces() + small]
        self.assertEqual(len(names), len(set(names)))

    def check_selected_row(self, numbers):
        crests = {int(re.search(r"House (\d+)", o.data.Nickname)[1]): o for o in self.pieces() + self.pieces("pool")}
        selected = {}
        for i in numbers:
            crest = crests[i]
            p = crest.getPosition()
            self.assertAlmostEqual(p.z, 7.65, delta=0.1)
            selected[crest.getGUID()] = (p.x, p.z)
        xs = [x for x, _ in selected.values()]
        self.assertEqual(xs, sorted(xs))
        self.assertAlmostEqual(xs[0] + xs[-1], 0, delta=0.1)
        for crest in self.pieces():
            if crest.getGUID() not in selected:
                self.assertLess(crest.getPosition().z, 2.5)
        return selected


if __name__ == "__main__":
    unittest.main()
