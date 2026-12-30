"""Check independently cached ruleset and board revisions in the compiled save."""

import json
import unittest

from lupa.lua52 import LuaRuntime

from compiled_table import fresh_save
from test import TABLE, pick_factions, reach_placement, responses, start_draft, to_python


OLD = "a" * 64
NEW = "b" * 64


class SkinTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.save = fresh_save()

    def start_table(self, fixtures):
        lua = LuaRuntime()
        game = lua.globals()
        self.reads, self.heads, self.messages = [], [], []

        def fetch(key):
            self.reads.append(key)
            return json.dumps(fixtures[key])

        game.fetch = fetch
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        lua.execute(TABLE)
        game.printToAll = lambda message, *args: self.messages.append(message)
        head = game.WebRequest.head

        def check(url, done):
            if "/skin.png" in url or "/skins/" in url:
                self.heads.append(url)
            head(url, done)

        game.WebRequest.head = check
        for piece in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from(dict(data=piece), recursive=True))
        lua.execute(self.save["LuaScript"])
        return game

    def hold_requests(self, game, pending):
        get = game.WebRequest.get

        def hold(url, done):
            name = url.rsplit("/", 1)[1].removesuffix("?files=1")
            if name in ("plain.json", "t.json"):
                pending[name] = lambda: get(url, done)
            else:
                get(url, done)

        game.WebRequest.get = hold

    def saved_board(self, fixtures, revisions, stage, supplement):
        rules, board = revisions
        source = fixtures["rulesets/r"]["board"]
        self.board = fixtures["boards/plain"]
        if rules:
            source["skinFingerprint"] = rules
        if board:
            self.board["skinFingerprint"] = board
        saved = dict(stage=stage, count=2, rule="kiss", skin="custom")
        if supplement:
            rule = dict(id="s", slug="more", name="More", ready=False)
            fixtures["catalogue"]["rulesets"].append(rule)
            fixtures["rulesets/r"]["board"] = None
            fixtures["rulesets/s"] = dict(ruleset=rule, slots=[], board=source)
            saved["extra"] = "more"
        if stage == "swap":
            saved["picks"] = [dict(id=prefix * 32, seat=i, ready=True) for i, prefix in enumerate(("a", "b"), 1)]
        return saved

    def restore(self, fixtures, saved, pending=None):
        game = self.start_table(fixtures)
        if pending is not None:
            self.hold_requests(game, pending)
        game.onLoad(json.dumps(saved))
        game.flush()
        return game

    def load(self, revisions, stage="draft", supplement=False):
        fixtures = responses()
        saved = self.saved_board(fixtures, revisions, stage, supplement)
        return self.restore(fixtures, saved)

    def check_classic(self, mesh):
        self.assertTrue(mesh.MeshURL.endswith("boards/b/0.obj"))
        self.assertIsNone(mesh.DiffuseURL)
        self.assertEqual(sum("Classic" in message for message in self.messages), 1)

    def test_preview_discards_the_incompatible_skin_even_if_its_head_succeeds_late(self):
        game = self.load((OLD, NEW))
        self.check_classic(game.find("dz:draft:skin").data.ChildObjects[1].CustomMesh)
        game.flip(game.find("dz:draft:skin"))
        self.assertNotIn("skin", json.loads(game.onSave()))
        self.assertEqual(self.reads.count("boards/plain"), 1)
        self.assertLessEqual(len(self.heads), 1)

    def test_board_can_change_after_a_successful_preview(self):
        game = self.load((OLD, OLD))
        mesh = game.find("dz:draft:skin").data.ChildObjects[1].CustomMesh
        self.assertTrue(mesh.MeshURL.endswith("boards/b/0-skin.obj"))
        pick_factions(game)
        start_draft(game)
        self.board["skinFingerprint"] = NEW
        for seat in (1, 2):
            game.flip(game.find(f"dz:swap:crest:{seat}"))
        reach_placement(game)
        self.check_classic(game.find("dz:terrain:1").data.CustomMesh)
        self.assertEqual(self.reads.count("boards/plain"), 2)
        self.assertEqual(len(self.heads), 1)

    def test_one_missing_fingerprint_uses_classic_without_a_skin_request(self):
        for rules, board in ((OLD, None), (None, NEW)):
            with self.subTest(rules=rules, board=board):
                game = self.load((rules, board), stage="swap")
                game.flip(game.find("dz:swap:start"))
                reach_placement(game)
                self.check_classic(game.find("dz:terrain:1").data.CustomMesh)
                self.assertEqual(self.reads.count("boards/plain"), 1)
                self.assertFalse(self.heads)

    def test_matching_supplement_and_legacy_pairs_keep_the_selected_skin(self):
        for fingerprint in (OLD, None):
            with self.subTest(fingerprint=fingerprint):
                game = self.load((fingerprint, fingerprint), stage="swap", supplement=True)
                game.flip(game.find("dz:swap:start"))
                reach_placement(game)
                mesh = game.find("dz:terrain:1").data.CustomMesh
                self.assertTrue(mesh.MeshURL.endswith("boards/b/0-skin.obj"))
                self.assertTrue(mesh.DiffuseURL.endswith("images/custom-board-skins/x/skin.png?v=one"))
                self.assertEqual(self.reads.count("boards/plain"), 1)
                self.assertEqual(len(self.heads), 1)

    def test_switch_keeps_the_skin_when_the_previous_board_preview_arrives_first(self):
        fixtures = responses()
        next_rule = dict(id="t", slug="third", name="Third", ready=False)
        next_board = dict(id="c", slug="ridge", name="Ridge")
        skins = fixtures["rulesets/r"]["board"]["skins"]
        fixtures["catalogue"]["rulesets"].append(next_rule)
        fixtures["rulesets/t"] = dict(
            ruleset=next_rule, slots=[], board=dict(asset=next_board, skinFingerprint=NEW, skins=skins)
        )
        fixtures["boards/ridge"] = {**fixtures["boards/plain"], **next_board, "skinFingerprint": NEW}
        pending = {}
        saved = self.saved_board(fixtures, (OLD, NEW), stage="draft", supplement=True)
        game = self.restore(fixtures, saved, pending)
        supply = game.find("dz:draft:supply")
        self.assertFalse(supply.getLock())
        self.assertGreater(supply.getPosition().y, 0)
        game.turn(supply, -15)
        pending["plain.json"]()
        game.flush()
        pending["t.json"]()
        game.flush()

        saved = json.loads(game.onSave())
        self.assertEqual(saved["extra"], "third")
        self.assertEqual(saved.get("skin"), "custom")
        mesh = game.find("dz:draft:skin").data.ChildObjects[1].CustomMesh
        self.assertTrue(mesh.DiffuseURL.endswith("images/custom-board-skins/x/skin.png?v=one"))


if __name__ == "__main__":
    unittest.main()
