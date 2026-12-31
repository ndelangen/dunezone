"""Run the starter with a slow host, delayed UI and repeated guest inputs."""

import json
import unittest
from xml.etree import ElementTree

from lupa.lua52 import LuaRuntime

from compiled_table import fresh_save
from test import TABLE, responses, to_python


class SetupProgressTest(unittest.TestCase):
    def setUp(self):
        save = fresh_save()
        lua = self.lua = LuaRuntime()
        game = self.game = lua.globals()
        self.data = responses()
        game.fetch = lambda key: json.dumps(self.data[key])
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        lua.execute(TABLE + """
            Time = {delta_time=1/60}
            changes, mounts = {}, 0
            local mount = UI.setXml
            function UI.setXml(xml, assets)
                mounts = mounts + 1
                mount(xml, assets)
            end
            function UI.setValue(id, text)
                assert(not UI.loading)
                changes[id] = text
            end
            function UI.setAttribute(id, key, value)
                assert(not UI.loading)
                changes[id .. "." .. key] = value
            end
            function tick(frames)
                for i = 1,frames do onUpdate() end
            end
            Player.Red.seated = true
        """)
        for data in save["ObjectStates"]:
            game.spawnObjectData(lua.table_from({"data": data}, recursive=True))
        self.progress, self.prompt = lua.execute(save["LuaScript"] + "\nreturn SetupProgress, Prompt")
        game.onLoad("")
        game.flush()

    def test_skip_fast_loads_and_keep_private_prompts_intact(self):
        g, p = self.game, self.progress
        p.stage("Loading factions")
        g.tick(12)
        p.clear()
        g.tick(60)
        self.assertEqual(g.mounts, 0)
        private = '<Panel id="private" visibility="Red"/>'
        for replace in (False, True):
            with self.subTest(replace=replace):
                self.prompt.clear()
                if not replace:
                    self.prompt.mount(private)
                p.stage("Setting out pieces", 0, 9)
                g.tick(25)
                if replace:
                    self.prompt.mount(private)
                g.tick(60)
                p.clear()
                self.assertIn('visibility="Red"', g.stormXml)

    def test_resume_progress_after_a_private_prompt_closes(self):
        g, p = self.game, self.progress
        p.stage("Loading decks", 0, 3)
        g.tick(30)
        self.prompt.mount('<Panel id="private" visibility="Red"/>')
        p.stage("Loading decks", 2, 3)
        g.tick(30)
        self.assertIn('visibility="Red"', g.stormXml)
        self.prompt.clear()
        g.tick(30)
        self.assertIn("2 / 3", g.stormXml)

    def test_one_click_through_panel_and_coalesced_updates(self):
        g, p = self.game, self.progress
        g.UI.loading = True
        p.stage("Checking board skin")
        g.tick(60)
        self.assertEqual(g.mounts, 0)
        g.UI.loading = False
        g.tick(1)
        panel = ElementTree.fromstring(g.stormXml)
        for node in panel.iter():
            self.assertEqual(node.get("raycastTarget"), "false")
            self.assertIsNone(node.get("visibility"))
        self.assertIn("0:01", g.stormXml)
        self.assertNotIn("%", g.stormXml)
        for i in range(1, 7):
            p.stage("Loading decks", i, 8)
            g.tick(1)
        self.assertFalse(list(g.changes))
        g.UI.loading = True
        g.tick(60)
        g.UI.loading = False
        g.tick(1)
        self.assertEqual(g.changes.setupCount, "6 / 8")
        self.assertEqual(g.changes["setupFill.width"], "243")
        self.assertEqual(g.mounts, 1)
        p.clear()
        g.tick(60)
        self.assertEqual(g.stormXml, "")
        self.assertEqual(g.mounts, 2)

    def test_guest_repeats_a_choice_during_failure_and_can_retry(self):
        g = self.game
        original, pending = g.WebRequest.get, []
        g.WebRequest.get = lambda url, callback: pending.append(callback)
        book = g.find("dz:welcome:book:1")
        g.flip(book)
        g.tick(60)
        self.assertIn("Loading factions", g.stormXml)
        self.assertFalse(book.interactable)
        g.rotate(book, 0, True, "Red")
        self.assertEqual(len(pending), 1)
        pending[0](self.lua.table_from({"response_code": 404}))
        self.assertTrue(book.interactable)
        self.assertEqual(g.stormXml, "")
        g.WebRequest.get = original
        g.rotate(book, 0, True, "Red")
        g.tick(60)
        self.assertTrue(g.find("dz:draft:crest:1").interactable)
        self.assertEqual(g.stormXml, "")

    def split_ruleset(self, alias=False):
        g = self.game
        data = self.data["rulesets/r"]
        rows = data["factions"]
        rows[-1]["token"] = "/published/faction-tokens/Jade/token.jpg"
        if alias:
            rows[-1]["name"] = "Amber"
        files = {row["token"]: "/published/files/" + "a" * 64 + ".jpg" for row in rows[:-1]}
        snapshot = "b" * 64
        data.update(files=files, nextFilePage=2, fileSnapshot=snapshot, draftReady=True)
        read, pending = g.WebRequest.get, []

        def delayed(url, callback):
            if url.endswith("?files=2&snapshot=" + snapshot):
                pending.append(callback)
            else:
                read(url, callback)

        g.WebRequest.get = delayed
        g.flip(g.find("dz:welcome:book:1"))
        self.assertEqual(len(pending), 1)
        path = "/published/files/" + "c" * 64 + ".jpg"
        page = dict(fileSnapshot=snapshot, files={rows[-1]["token"]: path})
        return pending[0], self.lua.table(response_code=200, text=json.dumps(page)), "https://dune.zone" + path

    def test_guest_can_pick_before_hidden_crests_arrive_and_search_uses_their_pinned_art(self):
        g = self.game
        finish, page, url = self.split_ruleset()
        g.rotate(g.find("dz:draft:crest:1"), 0, True, "Red")
        g.onChat("!find Jade", g.Player.Red)
        self.assertIn("Loading more factions", g.find("dz:draft:status").data.Text.Text)
        finish(page)
        g.flush()
        self.assertEqual(g.find("dz:draft:crest:1").data.CustomImage.ImageURL, url)
        saved = json.loads(g.onSave())
        self.assertEqual(saved["search"], "Jade")
        self.assertEqual(sum(row["enabled"] for row in saved["draft"]), 1)

    def test_late_page_cannot_reopen_a_discarded_draft(self):
        g = self.game
        finish, page, _ = self.split_ruleset()
        g.onChat("!find Jade", g.Player.Red)
        g.flip(g.find("dz:draft:rule"))
        finish(page)
        g.flush()
        self.assertEqual(json.loads(g.onSave())["stage"], "welcome")

    def test_alias_in_a_visible_family_keeps_the_full_load_path(self):
        finish, page, _ = self.split_ruleset(alias=True)
        self.assertEqual(json.loads(self.game.onSave())["stage"], "welcome")
        finish(page)
        self.game.flush()
        self.assertEqual(json.loads(self.game.onSave())["stage"], "draft")


if __name__ == "__main__":
    unittest.main()
