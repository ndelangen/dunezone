"""Run the starter with a slow host, delayed UI and repeated guest inputs."""

import json
import unittest
from xml.etree import ElementTree

from lupa.lua52 import LuaRuntime

from compiled_table import fixture_script, fresh_save
from test import TABLE, responses, to_python


class Starter(unittest.TestCase):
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
        self.progress, self.prompt = lua.execute(fixture_script(save) + "\nreturn SetupProgress, Prompt")


class CatalogueStartupTest(Starter):
    catalogue = "https://dune.zone/api/tts/v1/catalogue.json"
    retry = "dz:welcome:coin:0"

    def setUp(self):
        super().setUp()
        self.requests = []

        def hold(url, callback):
            request = self.lua.table(download_progress=0)
            self.requests.append((url, request, callback))
            return request

        self.game.WebRequest.get = hold

    def table_text(self):
        return " ".join(piece.data.Text.Text for piece in self.game.getObjects().values()
                        if piece.getGMNotes() == "dz:welcome:desk" and piece.data.Text).lower()

    def field(self, key):
        g = self.game
        panel = ElementTree.fromstring(g.stormXml)
        return g.changes[key] or panel.find(f".//*[@id='{key}']").text or ""

    def check_waiting(self):
        text = self.table_text()
        for word in ("host", "allow", "dune.zone", "rulesets"):
            self.assertIn(word, text)
        self.assertNotIn(self.retry, [obj.getGMNotes() for obj in self.game.getObjects().values()])

    def complete(self, code=200):
        _, request, callback = self.requests[-1]
        request.response_code, request.is_error = code, code == 0
        if code == 200:
            request.text = json.dumps(self.data["catalogue"])
        callback(request)

    def check_book(self, index):
        book = self.game.find(f"dz:welcome:book:{index}")
        self.assertIsNot(book.interactable, False)
        self.assertFalse(book.getLock())

    def test_unseated_host_sees_the_hint_before_the_first_request(self):
        g = self.game
        notices = []
        g.printToAll = notices.append
        g.Player.White.seated = False
        g.onLoad("")
        g.flush(1)
        g.tick(1)
        self.assertFalse(self.requests)
        self.assertEqual(self.field("setupHeading"), "HOST APPROVAL")
        self.assertEqual(self.field("setupStage"), "Allow dune.zone if asked")
        g.flush(1)
        self.assertEqual(len(self.requests), 1)
        self.assertEqual(notices, [])

    def test_wait_for_host_access_then_show_download_progress(self):
        g = self.game
        notices = []
        g.printToAll = lambda text: notices.append((len(self.requests), text))
        g.UI.loading = True
        g.onLoad("")
        self.check_waiting()
        self.assertFalse(self.requests)
        g.flush(2)
        g.tick(60)
        self.check_waiting()
        self.assertEqual(g.mounts, 0)
        self.assertEqual(len(notices), 1)
        self.assertEqual(notices[0][0], 0)
        self.assertIn("host must allow web requests to dune.zone", notices[0][1])
        self.assertEqual([url for url, _, _ in self.requests], [self.catalogue + "?files=1"])
        g.UI.loading = False
        g.tick(30)
        self.assertEqual(self.field("setupStage"), "Allow dune.zone if asked")
        self.assertEqual(self.field("setupCount"), "")
        self.requests[0][1].download_progress = .46
        g.tick(30)
        self.assertEqual(self.field("setupHeading"), "TABLE SETUP")
        self.assertEqual(self.field("setupStage"), "Loading rulesets")
        self.assertEqual(self.field("setupCount"), "46%")
        self.assertEqual(g.changes["setupFill.width"], "149")
        self.assertNotIn("allow", self.table_text())
        self.requests[0][1].download_progress = 1
        g.tick(30)
        self.assertEqual(self.field("setupCount"), "100%")
        self.assertEqual(g.changes["setupFill.width"], "324")
        self.complete()
        g.flush()
        g.tick(60)
        self.assertIsNone(g.Time.time)
        self.check_book(1)
        self.assertEqual(g.stormXml, "")

    def test_response_without_a_download_fraction_retires_access_instructions(self):
        g = self.game
        g.onLoad("")
        g.flush(2)
        _, request, _ = self.requests[0]
        request.download_progress = None
        g.tick(30)
        self.check_waiting()
        request.response_code = 200
        g.tick(30)
        self.assertEqual(self.field("setupStage"), "Loading rulesets")
        self.assertEqual(self.field("setupCount"), "")
        self.assertNotIn("allow", self.table_text())
        self.complete()
        g.flush()
        g.tick(60)
        self.check_book(1)
        self.assertEqual(g.stormXml, "")

    def test_fallback_tracks_the_new_request_without_repeating_the_access_hint(self):
        g = self.game
        g.onLoad("")
        g.flush(2)
        self.complete(503)
        self.assertEqual(self.requests[1][0], self.catalogue)
        g.tick(30)
        self.assertNotIn("allow", self.table_text())
        self.assertEqual(self.field("setupStage"), "Loading rulesets")
        self.requests[1][1].download_progress = .75
        g.tick(30)
        self.assertEqual(self.field("setupCount"), "75%")
        self.complete()
        g.tick(1)
        self.check_book(1)
        self.assertEqual(g.find("dz:welcome:book:1").getName(), "KISS")
        self.assertEqual(g.stormXml, "")

    def test_counts_only_books_that_have_landed_then_clears_the_panel(self):
        g = self.game
        self.data["catalogue"]["rulesets"] = [
            dict(id=str(i), slug=f"rule-{i}", name=f"Rule {i}", ready=True) for i in range(1, 9)
        ]
        g.onLoad("")
        g.flush(2)
        g.tick(30)
        g.Time.time = 0
        self.complete()
        books = [g.find(f"dz:welcome:book:{i}") for i in range(1, 9)]
        counts = []
        for frame in range(1, 75):
            g.Time.time = frame / 60
            g.flush(1)
            g.tick(1)
            if not g.stormXml or self.field("setupStage") != "Setting out rulesets":
                continue
            count = self.field("setupCount")
            if not counts or count != counts[-1]:
                self.assertEqual(count, f"{sum(not b.getLock() for b in books)} / 8")
                counts.append(count)
        self.assertGreater(len(counts), 1)
        self.assertEqual(g.stormXml, "")
        self.assertEqual(g.mounts, 2)

    def test_failed_connection_offers_one_retry_and_preserves_saved_page(self):
        g = self.game
        saved = dict(stage="welcome", count=2, page=2)
        self.data["catalogue"]["rulesets"] = [
            dict(id=str(i), slug=f"rule-{i}", name=f"Rule {i}", ready=True) for i in range(1, 10)
        ]
        g.onLoad(json.dumps(saved))
        g.flush(2)
        self.assertEqual(json.loads(g.onSave()), saved)
        self.complete(0)
        g.tick(45)
        self.assertEqual([url for url, _, _ in self.requests], [self.catalogue + "?files=1", self.catalogue])
        self.assertEqual(self.field("setupStage"), "Allow dune.zone if asked")
        self.check_waiting()
        self.complete(0)
        self.assertEqual(json.loads(g.onSave()), saved)
        self.assertEqual(g.stormXml, "")
        coin = g.find(self.retry)
        self.assertTrue(coin.interactable)
        g.flip(coin)
        g.rotate(coin, 0, True, "Red")
        self.assertEqual(len(self.requests), 3)
        self.check_waiting()
        self.complete()
        g.flush()
        g.tick(60)
        self.assertEqual(json.loads(g.onSave())["page"], 2)
        self.check_book(9)
        self.assertEqual(g.stormXml, "")


class SetupProgressTest(Starter):
    def setUp(self):
        super().setUp()
        self.game.onLoad("")
        self.game.flush()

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
