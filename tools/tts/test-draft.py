"""Run python tools/tts/test-draft.py to exercise the compiled draft with a large catalogue."""

import json
import math
import re
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, responses, to_python


MOTION = """
Time = setmetatable({}, {__index = function(_, key) if key == "time" then return now / 60 end end})
Wait.time = function(callback, seconds) Wait.frames(callback, math.ceil(seconds * 60)) end
"""


def catalogue(count=72):
    # Linked families sort last by name. One has a second, unlinked variant.
    rows = [
        dict(
            id=f"{i:032d}", slug=f"fleet-{i:02d}", familyId=f"house-{i}", name=f"House {i:02d}",
            variantName="Dawn", linked=60 <= i < 72, published=True, color="#395457",
            token=f"/published/faction-tokens/{i:032d}/token.jpg?v=dawn", emblemObj="/obj/generic/choam.obj",
        )
        for i in range(count)
    ]
    rows.append(dict(rows[71], id="a" * 32, slug="silver-thread", linked=False, variantName="Drift Moon",
                     token=f"/published/faction-tokens/{'a' * 32}/token.jpg?v=silver"))
    return rows


class DraftTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        cls.save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))

    def setUp(self):
        lua = LuaRuntime()
        self.execute = lua.execute
        game = self.game = lua.globals()
        fixtures = responses()
        self.rows = fixtures["rulesets/r"]["factions"] = catalogue()
        self.requests = []

        def fetch(key):
            self.requests.append(key)
            return json.dumps(fixtures[key])

        game.fetch = fetch
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        lua.execute(TABLE + MOTION)
        for data in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from(dict(data=data), recursive=True))
        self.load(dict(stage="draft", count=2, rule="kiss"))

    def load(self, state):
        self.game.discardCallbacks()
        self.execute(self.save["LuaScript"])
        self.game.onLoad(json.dumps(state))
        self.game.flush()

    def state(self):
        return json.loads(self.game.onSave())

    def pieces(self, kind="crest"):
        return [o for o in self.game.getObjects().values() if o.getGMNotes().startswith(f"dz:draft:{kind}:")]

    def search(self, text, color="White", editing=False):
        field = self.game.find("dz:draft:search")
        field.input.value = text
        self.game[field.input.input_function](field, color, text, editing)
        if not editing:
            self.game.flush()

    def token_guids(self):
        """Check the selected artwork for every family, including the hidden tiles."""
        selected = {c["id"] for c in self.state()["draft"]}
        expected = {}
        for row in self.rows:
            if row["id"] in selected:
                token = row["token"].removeprefix("/published/").replace(".jpg", ".png")
                expected["https://dune.zone/api/tts/v1/images/" + token] = row
        tiles = self.pieces() + self.pieces("pool") + self.pieces("parked")
        for tile in tiles:
            self.assertEqual(tile.data.Name, "Custom_Tile")
            image = tile.data.CustomImage
            self.assertEqual(image.ImageURL, image.ImageSecondaryURL)
            row = expected[image.ImageURL]
            if tile.getGMNotes().startswith("dz:draft:parked:"):
                self.assertEqual(tile.getGMNotes(), "dz:draft:parked:" + row["id"])
            else:
                label = " ".join(tile.data.Nickname.split())
                self.assertTrue(label.endswith(f"{row['name']} / {row['variantName']}"))
        self.assertCountEqual([tile.data.CustomImage.ImageURL for tile in tiles], expected.keys())
        return {tile.data.CustomImage.ImageURL: tile.getGUID() for tile in tiles}

    def positions(self):
        return {piece.data.Nickname: (piece.getPosition().x, piece.getPosition().z) for piece in self.pieces()}

    def check_pool(self, expected):
        small = self.pieces("pool")
        self.assertEqual(len(small), expected)
        # A family has one physical crest, either on the ring or in the off-page selection.
        names = [re.search(r"House \d+", obj.data.Nickname)[0] for obj in self.pieces() + small]
        self.assertEqual(len(names), len(set(names)))

    def test_one_crest_per_family_across_both_rings_and_pages(self):
        seen = []
        for inside, outside, small in ((12, 40, 0), (12, 8, 12)):
            positions = self.positions()
            self.assertEqual(len(self.pieces()), inside + outside)
            self.check_pool(small)
            inner = {name for name, pos in positions.items() if math.hypot(*pos) < 10}
            self.assertEqual(len(inner), inside)
            if not seen:
                self.assertEqual(inner, {f"House {i} / Dawn" for i in range(60, 72)})
            seen.extend(positions)
            self.game.flip(self.game.find("dz:draft:next"))
        self.assertCountEqual(seen, [f"House {i:02d} / Dawn" for i in range(72)])
        self.assertEqual(self.state()["page"], 1)
        self.check_pool(0)

    def test_six_linked_families_get_the_first_inner_ring_to_themselves(self):
        for row in self.rows[:66]:
            row["linked"] = False
        self.load(dict(stage="draft", count=2, rule="kiss"))
        positions = self.positions()
        self.assertEqual(len(positions), 46)
        self.assertEqual(
            {name for name, pos in positions.items() if math.hypot(*pos) < 10},
            {f"House {i} / Dawn" for i in range(66, 72)},
        )
        self.game.flip(self.game.find("dz:draft:next"))
        self.assertEqual(len(self.pieces()), 26)
        self.check_pool(6)
        self.assertTrue(self.game.find("House 42 / Dawn"))

    def test_search_includes_unselected_variants_without_choosing_them(self):
        game = self.game
        start = self.state()
        for text in ("House 71", "FLEET-71", "Drift Moon", "silver_thread"):
            self.search(text)
            self.assertEqual(list(self.positions()), ["House 71 / Dawn"])
            self.check_pool(11)
            self.assertEqual(self.state()["draft"], start["draft"])
        self.search("absent")
        self.assertFalse(self.pieces())
        self.assertFalse(any(c.getPosition().y > 0 and c.data.Text.Text for c in self.pieces("caption")))
        self.assertIn("No matches", game.find("dz:draft:page").data.Text.Text)
        self.check_pool(12)
        self.assertIs(game.onChat("!find   House 04  ", game.Player.White), False)
        game.flush()
        self.assertEqual(list(self.positions()), ["House 04 / Dawn"])
        self.assertEqual(game.find("dz:draft:search").input.value, "House 04")
        self.assertIs(game.onChat("!find", game.Player.White), False)
        game.flush()
        self.assertEqual(self.state(), start)

    def test_accented_search_and_multibyte_title_boundary(self):
        self.rows[0].update(name="Élysée " + "界" * 16, slug="elysee")
        self.rows[1].update(name="Élysée " + "界" * 17, slug="elysee-long")
        self.load(dict(stage="draft", count=2, rule="kiss"))
        for query in ("élysée", "ELYSEE"):
            self.search(query)
            self.assertEqual(len(self.pieces()), 2)
        self.search(self.rows[0]["name"] + " Dawn")
        self.assertEqual(self.game.find("dz:draft:title").data.Text.Text, self.rows[0]["name"])
        self.search("elysee-long")
        self.assertEqual(self.game.find("dz:draft:title").data.Text.Text, "Élysée " + "界" * 15 + "…")
        self.search("界" * 22)
        self.assertEqual(self.state()["search"], "界" * 21)

    def test_search_matching_every_family_toggles_captions_and_hides_the_heading(self):
        self.rows[:] = self.rows[:3]
        self.load(dict(stage="draft", count=2, rule="kiss"))
        tiles = self.token_guids()
        heading = self.game.find("dz:draft:ruleHeading")
        for text, count in (("House", 3), ("House 00", 0), ("House", 3), ("", 0)):
            self.search(text, editing=True)
            self.assertEqual(len(self.pieces("caption")), count)
            self.assertEqual(self.token_guids(), tiles)
            if text == "House 00":
                self.assertLess(heading.getPosition().y, -4)
                self.assertTrue(len(heading.hidden))
            else:
                self.assertAlmostEqual(heading.getPosition().y, -0.59)

    def test_exact_edition_hint_and_first_turn_leave_subsequent_turns_free(self):
        game = self.game
        self.rows[71]["variantName"] = "Dawn 2.0"
        self.rows.append(dict(self.rows[71], id="b" * 32, slug="sunrise", variantName="Dawn", linked=False))
        self.load(dict(stage="draft", count=2, rule="kiss"))
        start, requests = self.state()["draft"], list(self.requests)
        for text in ("House 71 Dawn", "sunrise", "House 71 Dawn"):
            self.search(text, editing=True)
            self.assertIn("Turn for Dawn", game.find("dz:draft:gesture").data.Text.Text)
            self.assertIn("State 3", game.find("dz:draft:gesture").data.Text.Text)
            self.assertEqual(self.state()["draft"], start)
        self.assertEqual(self.requests, requests)
        game.turn(self.pieces()[0], 15)
        self.assertEqual(self.pieces()[0].getStateId(), 3)
        self.assertIn({"id": "b" * 32, "enabled": True}, self.state()["draft"])
        self.assertNotIn("Turn for Dawn", game.find("dz:draft:gesture").data.Text.Text)
        game.turn(self.pieces()[0], -15)
        self.assertEqual(self.pieces()[0].getStateId(), 2)
        game.turn(self.pieces()[0], -15)
        self.assertEqual(self.pieces()[0].getStateId(), 1)
        self.search("Drift Moon")
        self.pieces()[0].setState(3)
        game.flush()
        self.assertEqual(self.pieces()[0].getStateId(), 3)
        self.search("Drift")
        game.turn(game.find("dz:draft:next"), 15)
        self.assertEqual(self.pieces()[0].getStateId(), 2)

    def test_filter_changes_the_hint_even_when_the_same_tokens_stay_on_the_table(self):
        self.rows.append(dict(self.rows[70], id="c" * 32, slug="silver-second", linked=False, variantName="Drift Fog"))
        self.load(dict(stage="draft", count=2, rule="kiss"))
        self.search("House 7")
        self.assertEqual(len(self.pieces()), 2)
        initial = [o.getGUID() for o in self.pieces()]
        self.search("Drift", editing=True)
        self.assertEqual([o.getGUID() for o in self.pieces()], initial)
        self.assertCountEqual([c.data.Text.Text for c in self.pieces("caption")],
                              ["House 70\nTurn for Drift Fog", "House 71\nTurn for Drift Moon"])
        self.search("House 7", editing=True)
        self.assertTrue(all(c.data.Text.Text.endswith("Dawn") for c in self.pieces("caption")))

    def test_only_seated_players_or_the_host_can_turn_a_page(self):
        game = self.game
        game.turn(game.find("dz:draft:next"), 15, "Red")
        self.assertEqual(self.state()["page"], 1)
        game.Player.Red.seated = True
        game.turn(game.find("dz:draft:next"), 15, "Red")
        self.assertEqual(self.state()["page"], 2)

    def test_live_search_moves_preloaded_tokens_before_the_next_frame(self):
        game = self.game
        initial = self.token_guids()
        self.assertEqual(len(initial), 72)
        self.execute("""
            local spawn, get, head = spawnObjectData, WebRequest.get, WebRequest.head
            local field = find("dz:draft:search")
            local edit = field.editInput
            models, requests, edits = 0, 0, 0
            function spawnObjectData(p)
                if p.data.Name ~= "3DText" then models = models + 1 end
                return spawn(p)
            end
            function WebRequest.get(...) requests = requests + 1; return get(...) end
            function WebRequest.head(...) requests = requests + 1; return head(...) end
            function field.editInput(p) edits = edits + 1; edit(p) end
        """)
        # Type, backspace and clear without advancing the simulated clock.
        for text, count in (("fleet-", 52), ("fleet-5", 10), ("fleet-51", 1), ("fleet-5", 10),
                            ("House 7", 2), ("House 71", 1), ("absent", 0), ("", 52)):
            self.search(text, editing=True)
            self.assertEqual(self.state()["search"], text)
            self.assertEqual(len(self.pieces()), count)
            self.assertEqual(self.token_guids(), initial)
            for tile in self.pieces():
                self.assertGreater(tile.getPosition().y, 0)
                self.assertTrue(tile.interactable)
                self.assertFalse(tile.getLock())
            if count == 1:
                self.assertEqual(self.pieces()[0].data.Nickname, f"House {text[-2:]} / Dawn")
            if count == 2:
                captions = [c.data.Text.Text for c in self.pieces("caption") if c.getPosition().y > 0]
                self.assertCountEqual(captions, ["House 70\nDawn", "House 71\nDawn"])
        self.assertEqual(game.edits, 0, "Typing must not move the cursor by rewriting the field")
        game.flush()
        self.assertEqual((game.models, game.requests), (0, 0))
        self.assertEqual(self.token_guids(), initial)

    def test_hidden_pool_variant_returns_to_the_full_ring(self):
        game = self.game
        initial = self.positions()
        old = game.find("House 60 / Dawn")
        choices = self.state()["draft"]
        pool = "dz:draft:pool:" + f"{71:032d}"
        self.search("House 6")
        self.check_pool(2)
        self.assertEqual(old.getGUID(), game.find("House 60 / Dawn").getGUID())
        self.assertEqual(self.state()["draft"], choices)
        parked = self.pieces("parked")[0]
        game.onObjectRotate(parked, 0, 180, "White", 0, 0)
        self.assertEqual(self.state()["draft"], choices)
        game.turn(game.find(pool), 15)
        self.assertTrue(game.find(pool).data.Nickname.endswith("Drift Moon"))
        self.assertEqual(len(self.pieces()), 10)
        choices = self.state()["draft"]
        game.dropOn(game.find(pool), game.find("dz:draft:start"))
        self.check_pool(0)
        self.assertEqual(self.state()["search"], "")
        self.assertEqual(self.state()["draft"], choices)
        self.assertTrue(game.find("House 71 / Drift Moon").highlighted)
        initial["House 71 / Drift Moon"] = initial.pop("House 71 / Dawn")
        self.assertEqual(self.positions(), initial)

    def test_reload_restores_the_filtered_page_and_all_choices(self):
        game = self.game
        game.turn(game.find("House 71 / Dawn"), 15)
        self.search("fleet")
        game.flip(game.find("dz:draft:next"))
        game.flip(game.find("House 42 / Dawn"))
        before, positions = self.state(), self.positions()
        self.assertEqual(before["page"], 2)
        self.load(before)
        self.check_pool(12)
        self.assertEqual(len(self.token_guids()), 72)
        self.assertEqual(self.state(), before)
        self.assertEqual(self.positions(), positions)
        self.assertEqual(game.find("dz:draft:search").input.value, "fleet")
        self.search("")
        self.assertEqual(self.state()["draft"], before["draft"])
        self.assertTrue(game.find("House 71 / Drift Moon"))
        self.check_pool(1)
        self.assertTrue(game.find("dz:draft:pool:" + f"{42:032d}"))

    def test_large_pool_follows_the_page_without_dropping_choices(self):
        game = self.game
        self.rows[:] = catalogue(160)
        choices = [dict(id=row["id"], enabled=True) for row in self.rows[:160]]
        self.load(dict(stage="draft", count=2, rule="kiss", draft=choices))
        for size in (52, 52, 52, 4):
            self.assertEqual(len(self.pieces()), size)
            self.check_pool(64)
            game.flip(game.find("dz:draft:next"))
        off_page = self.pieces("pool")[0]
        family = re.search(r"House \d+", off_page.data.Nickname)[0]
        game.dropOn(off_page, game.find("dz:draft:start"))
        self.assertEqual(off_page.getGUID(), game.find(f"{family} / Dawn").getGUID())
        self.assertTrue(game.find(f"{family} / Dawn").highlighted)
        self.check_pool(64)
        self.assertCountEqual(self.state()["draft"], choices)

    def test_aliases_share_a_crest_but_matching_artwork_keeps_distinct_factions(self):
        game = self.game
        variants = [
            ("Atreides", "Classic", "atreides-classic", "atreides"),
            ("Atreides", "Silver", "atreides-silver", "atreides"),
            ("House Atreides", "Original", "house-atreides-original", "atreides"),
            ("Ixians", "Classic", "ixians-classic", "ixian"),
            ("Ixians (In Progress)", "Original", "ixians-in-progress", "ixian"),
            ("Thaydean-Ixians", "Original", "thaydean-ixians", "ixian"),
            ("Amber", "Original", "amber", "ixian"),
        ]
        self.rows[:] = [
            dict(self.rows[i], name=name, variantName=variant, slug=slug, linked=True,
                 emblemObj=f"/obj/emblem/{emblem}.obj")
            for i, (name, variant, slug, emblem) in enumerate(variants)
        ]
        # Older saves can have one enabled choice for every separate ID.
        legacy = [dict(id=row["id"], enabled=True) for row in self.rows]
        self.load(dict(stage="draft", count=3, rule="kiss", draft=legacy))
        self.assertEqual(len(self.pieces()), 3)
        self.assertFalse(self.pieces("pool"))
        for query, rows in (("Atreides", self.rows[:3]), ("Ixians", self.rows[3:6]), ("Amber", self.rows[6:])):
            expected = {row["id"] for row in rows}
            reached = set()
            self.search(query)
            for _ in rows:
                self.assertEqual(len(self.pieces()), 1)
                self.assertEqual(len(self.pieces("pool")), 2)
                active = {choice["id"] for choice in self.state()["draft"] if choice["enabled"]}
                self.assertEqual(len(expected & active), 1)
                reached.update(expected & active)
                game.turn(self.pieces()[0], 15)
            self.assertEqual(reached, expected)
        self.search("thaydean")
        self.assertEqual(len(self.pieces()), 1)
        saved = self.state()
        self.load(saved)
        self.assertEqual(self.state(), saved)
        self.assertEqual(len(self.pieces()), 1)
        self.assertEqual(len(self.pieces("pool")), 2)
        self.search("")
        self.assertEqual(len(self.pieces()), 3)
        self.assertFalse(self.pieces("pool"))
        game.flip(game.find("dz:draft:start"))
        self.assertCountEqual([row["id"] for row in self.state()["picks"]], [row["id"] for row in saved["draft"]])

    def test_old_swap_with_two_copies_returns_to_a_single_enabled_pick(self):
        first, second = self.rows[:2]
        first.update(name="Atreides", variantName="Classic", linked=True)
        second.update(name="Atreides", variantName="Silver")
        self.rows[:] = [first, second]
        choices = [dict(id=first["id"], enabled=False), dict(id=second["id"], enabled=True)]
        picks = [dict(id=row["id"], seat=i, ready=True) for i, row in enumerate(self.rows, 1)]
        self.load(dict(stage="swap", count=2, rule="kiss", draft=choices, picks=picks))
        self.assertEqual(self.state()["stage"], "draft")
        self.assertEqual(self.state()["draft"], [choices[1]])
        self.assertEqual(list(self.positions()), ["Atreides / Silver"])
        self.assertFalse(self.pieces("pool"))

    def test_faction_link_can_select_a_hidden_variant(self):
        game = self.game
        game.flip(game.find("House 71 / Dawn"))
        self.search("absent")
        game.onChat("https://dune.zone/factions/silver-thread", game.Player.White)
        self.assertEqual(game.find("dz:draft:search").input.value, "")
        self.assertTrue(game.find("House 71 / Drift Moon").highlighted)
        self.assertIn({"id": "a" * 32, "enabled": True}, self.state()["draft"])

    def test_seated_nonhost_can_choose_rules_by_token_or_link(self):
        game = self.game
        for method in ("token", "link"):
            with self.subTest(method=method):
                self.load(dict(stage="welcome", page=1))
                game.Player.Red.seated = True
                self.assertFalse(game.Player.Red.host)
                if method == "token":
                    game.rotate(game.find("KISS"), 0, True, "Red")
                else:
                    game.onChat("https://dune.zone/rulesets/kiss", game.Player.Red)
                    game.flush()
                self.assertEqual(self.state()["stage"], "draft")

    def test_seated_nonhost_can_resize_the_table(self):
        game = self.game
        game.Player.Red.seated = True
        game.turn(game.find("dz:draft:settings"), 15, "Red")
        game.onObjectNumberTyped(game.find("dz:draft:count"), "Red", 3)
        game.flush()
        self.assertEqual(self.state()["count"], 3)

    def test_seated_nonhost_can_deal_with_the_sun(self):
        game = self.game
        game.Player.Red.seated = True
        game.rotate(game.find("dz:draft:start"), 0, True, "Red")
        self.assertEqual(len(self.state()["picks"]), 2)

    def test_seated_players_can_reveal_setup_and_its_board(self):
        game = self.game
        setup = game.find("dz:draft:settings")
        lamp = game.find("Rules token")
        self.assertEqual(setup.getPosition().x, -lamp.getPosition().x)
        self.assertEqual(setup.getPosition().z, lamp.getPosition().z)
        self.assertEqual(setup.getScale().x, lamp.getScale().x)
        self.assertIn("/obj/generic/gear.obj", setup.data.ChildObjects[1].CustomMesh.MeshURL)
        start = self.state()
        game.turn(setup, 15, "Red")
        game.rotate(setup, 0, True, "Red")
        controls = ("rule", "supply", "count")
        for key in controls:
            game.onObjectRotate(game.find("dz:draft:" + key), 15, 0, "White", 0, 0)
        game.onObjectNumberTyped(game.find("dz:draft:count"), "White", 3)
        game.flush()
        self.assertEqual(self.state(), start)
        self.assertNotIn("boards/plain", self.requests)
        self.assertFalse(any(o.getGMNotes() in ("dz:draft:skin", "dz:draft:storedMap")
                             for o in game.getObjects().values()))
        labels = [key + suffix for key in (*controls, "skin") for suffix in ("Title", "Value")] + ["board"]
        items = {key: game.find("dz:draft:" + key) for key in (*controls, *labels)}

        def check_parked():
            for key, piece in items.items():
                self.assertLess(piece.getPosition().y, -4, key)
                self.assertTrue(piece.getLock() and not piece.interactable, key)
                self.assertEqual(len(piece.hidden), 18, key)

        check_parked()
        game.Player.Red.seated = True
        game.turn(setup, 15, "Red")
        items["skin"] = game.find("dz:draft:skin")
        for key, piece in items.items():
            self.assertGreater(piece.getPosition().y, -1, key)
            self.assertEqual(piece.getLock(), key in labels, key)
            self.assertEqual(piece.interactable is False, key in labels, key)
        game.flip(setup)
        check_parked()
        game.flip(setup)
        for key, piece in items.items():
            self.assertEqual(piece.getGUID(), game.find("dz:draft:" + key).getGUID())
            self.assertGreater(piece.getPosition().y, -1, key)
        self.load(self.state())
        self.assertLess(game.find("dz:draft:count").getPosition().y, -4)
        self.assertEqual(self.requests.count("boards/plain"), 1)

    def test_closing_setup_cancels_the_landing_and_delays_a_pending_preview(self):
        self.load(dict(stage="draft", count=2, rule="kiss", skin="custom"))
        game = self.game
        setup = game.find("dz:draft:settings")
        count = game.find("dz:draft:count")
        self.execute('find("dz:draft:count").isSmoothMoving = function() return false end')
        game.flip(setup, 0)
        self.assertTrue(count.getLock() and not count.interactable)
        game.onObjectNumberTyped(count, "White", 3)
        self.assertEqual(self.state()["count"], 2)
        loading = game.find("dz:draft:skin")
        game.flip(setup)
        self.assertTrue(count.getLock() and not count.interactable)
        self.assertLess(count.getPosition().y, -4)
        self.assertLess(loading.getPosition().y, -4)
        self.assertEqual(game.find("dz:draft:skin").getGUID(), loading.getGUID())
        game.flip(setup)
        self.assertFalse(count.getLock())
        self.assertTrue(count.interactable)
        preview = game.find("dz:draft:skin")
        self.assertTrue(preview.data.ChildObjects[1].CustomMesh.MeshURL.endswith("boards/b/0-skin.obj"))
        self.assertEqual(self.requests.count("boards/plain"), 1)

    def test_full_rings_clear_each_other_and_the_draw(self):
        crests = self.pieces()
        neighbours = crests + [self.game.find("dz:draft:" + key) for key in ("prev", "next", "start")]
        for i, crest in enumerate(crests):
            p = crest.getPosition()
            for other in neighbours[i + 1:]:
                q = other.getPosition()
                gap = math.hypot(p.x - q.x, p.z - q.z) - crest.getScale().x - other.getScale().x
                self.assertGreater(gap, 0.4)

    def test_wings_leave_room_for_the_tray_and_disappear_on_search(self):
        self.rows[:] = catalogue(116)
        choices = [dict(id=row["id"], enabled=True) for row in self.rows[:116]]
        self.load(dict(stage="draft", count=6, rule="kiss", draft=choices))
        wing = [p for p in self.pieces() if math.hypot(p.getPosition().x, p.getPosition().z) > 14]
        self.assertEqual(len(wing), 20)
        self.check_pool(64)
        for token in wing:
            p = token.getPosition()
            for other in self.pieces("pool") + [self.game.find("dz:draft:settings")]:
                q = other.getPosition()
                gap = math.hypot(p.x - q.x, p.z - q.z) - token.getScale().x - other.getScale().x
                self.assertGreater(gap, 0.4)
        self.search("house 71")
        self.assertEqual(len(self.pieces()), 1)
        focused = self.pieces()[0]
        arrow = self.game.find("dz:draft:next")
        self.assertEqual(arrow.data.Nickname, "Next variant")
        self.assertEqual(arrow.getPosition().z, focused.getPosition().z)
        self.assertGreater(focused.getScale().x, 3)
        self.assertGreater(arrow.getPosition().x - arrow.getScale().x - focused.getScale().x, 0.4)
        self.search("house 70")
        for key in ("prev", "next"):
            arrow = self.game.find("dz:draft:" + key)
            self.assertFalse(arrow.interactable)
            self.assertLess(arrow.getPosition().y, 0)
        self.search("")
        self.assertEqual(self.game.find("dz:draft:next").data.Nickname, "Next page")
        self.assertEqual(arrow.getPosition().z, 0)
        self.assertEqual(len(self.pieces()), 52)

    def test_outer_arc_takes_the_lamp_and_an_off_page_pick(self):
        game = self.game
        self.rows[:] = catalogue(116)
        choices = [dict(id=row["id"], enabled=True) for row in self.rows[:116]]
        self.load(dict(stage="draft", count=6, rule="kiss", draft=choices))
        arc = game.find("dz:draft:crest:52")
        small = self.pieces("pool")[0]
        game.dropOn(small, small)
        self.assertEqual(self.state()["page"], 1)
        game.dropOn(game.find("dz:rulebook:public"), arc)
        self.assertEqual(game.find("dz:reader:public").data.CustomPDF.PDFPage, 0)
        game.dropOn(small, arc)
        self.assertNotEqual(self.state()["page"], 1)
        self.assertTrue(small.highlighted)

    def test_resize_preserves_the_field_but_reload_invalidates_it(self):
        game = self.game
        old = game.find("dz:draft:search")
        game.flip(game.find("dz:draft:settings"))
        game.onObjectNumberTyped(game.find("dz:draft:count"), "White", 3)
        game.flush()
        self.assertEqual(old.getGUID(), game.find("dz:draft:search").getGUID())
        self.assertEqual(self.state()["count"], 3)
        self.load(self.state())
        self.assertTrue(old.isDestroyed())
        game.searchFactions(old, "White", "fleet-01", False)
        self.assertEqual(self.state()["search"], "")
        self.assertEqual(len(self.pieces()), 52)

    def test_search_during_page_turn_cancels_the_old_entrance(self):
        game = self.game
        game.flip(game.find("dz:draft:next"), 1)
        old = self.pieces()
        self.assertEqual(len(old), 20)
        self.assertTrue(all(crest.getLock() and not crest.interactable for crest in old))
        self.search("fleet-01")
        for crest in old:
            self.assertFalse(crest.isDestroyed())
            self.assertTrue(crest.getLock() and not crest.interactable)
            self.assertTrue(crest.getGMNotes().startswith("dz:draft:parked:"))
            self.assertLess(crest.getPosition().y, 0)
            self.assertGreater(math.hypot(crest.getPosition().x, crest.getPosition().z), 49)
            self.assertFalse(crest.data.Hands)
            self.assertEqual(len(crest.hidden), 18)
        self.assertEqual(list(self.positions()), ["House 01 / Dawn"])
        crest = self.pieces()[0]
        self.assertFalse(crest.getLock())
        self.assertGreater(crest.getPosition().y, 0)

    def test_pages_search_and_selection_keep_the_same_physical_tokens(self):
        game = self.game
        initial = {o.data.Nickname: o.getGUID() for o in self.pieces()}
        for _ in range(2):
            game.flip(game.find("dz:draft:next"))
        for term in ("house 71", "absent", "fleet-04", ""):
            self.search(term)
        after = {o.data.Nickname: o.getGUID() for o in self.pieces()}
        self.assertEqual(initial, after)
        for o in self.pieces():
            self.assertFalse(o.getLock())
            self.assertTrue(o.interactable)
            self.assertFalse(o.hidden and len(o.hidden))
        crest = game.find("House 60 / Dawn")
        for expected in [0, 1]:
            game.flip(crest)
            self.assertEqual(len(crest.lines), expected)
            self.assertEqual(crest.getGUID(), initial["House 60 / Dawn"])
        self.assertEqual(len(self.pieces("parked")), 20)
        self.assertFalse("parked" in game.onSave())
        self.load(self.state())
        self.assertEqual(len(self.pieces("parked")), 20)
        self.assertEqual(len(self.token_guids()), 72)

    def test_variant_arrows_reuse_both_faces_and_png_selection_rim(self):
        self.rows[71].pop("emblemObj")
        self.load(dict(stage="draft", count=2, rule="kiss"))
        self.search("house 71")
        crest = self.pieces()[0]
        self.assertEqual(crest.data.Name, "Custom_Tile")
        self.assertEqual(len(crest.lines), 1)
        self.game.flip(crest)
        self.assertEqual(len(crest.lines), 0)
        self.game.turn(self.game.find("dz:draft:next"), 15)
        self.assertEqual(self.pieces()[0].data.Nickname, "House 71 / Drift Moon")
        self.game.turn(self.game.find("dz:draft:prev"), 15)
        self.assertEqual(self.pieces()[0].getGUID(), crest.getGUID())
        self.assertTrue(crest.isDestroyed())
        crest = self.pieces()[0]
        self.game.flip(crest)
        self.assertEqual(len(crest.lines), 1)
        self.assertGreater(crest.lines[1].points[1].y, 0.125)

    def test_large_catalogue_bounds_parked_models(self):
        self.rows[:] = catalogue(225)
        self.load(dict(stage="draft", count=2, rule="kiss"))
        initial = self.token_guids()
        self.assertEqual(len(initial), 225)
        for _ in range(9):
            self.game.flip(self.game.find("dz:draft:next"))
            self.assertLessEqual(len(self.pieces("parked")), 225)
            self.assertEqual(self.token_guids(), initial)

    def test_eighty_variant_turns_keep_one_physical_token_per_family(self):
        for families in (1, 72):
            with self.subTest(families=families):
                self.rows[:] = catalogue()[:families]
                for i in range(80):
                    key = f"{i + 100:032d}"
                    self.rows.append(dict(self.rows[0], id=key, slug=f"alternate-{i}", variantName=f"Edition {i}",
                                          token=f"/published/faction-tokens/{key}/token.jpg"))
                self.load(dict(stage="draft", count=2, rule="kiss", search="House 00"))
                for _ in range(80):
                    self.game.turn(self.pieces()[0], 15)
                self.assertEqual(len(self.pieces()[0].getStates()), 80)
                self.assertEqual(len(self.pieces("parked")) + len(self.pieces("pool")) + len(self.pieces()), families)

    def test_state_menu_rebinds_the_same_family_through_search_and_reload(self):
        game = self.game
        self.search("house 71")
        search = game.find("dz:draft:search").getGUID()
        original = self.pieces()[0]
        self.assertEqual(original.getStateId(), 1)
        self.assertEqual(original.getStates()[1].nickname, "House 71 / Drift Moon")
        selected = original.setState(2)
        game.flush()
        self.assertTrue(original.isDestroyed())
        self.assertEqual(self.pieces()[0].getGUID(), selected.getGUID())
        self.assertTrue(selected.interactable and not selected.getLock())
        self.assertEqual(len(selected.lines), 1)
        self.assertEqual(search, game.find("dz:draft:search").getGUID())
        self.assertIn({"id": "a" * 32, "enabled": True}, self.state()["draft"])
        self.search("house 02")
        small = game.find("dz:draft:pool:" + self.rows[71]["id"])
        self.assertEqual(small.getStateId(), 2)
        restored = small.setState(1)
        game.flush()
        self.assertEqual(restored.getGUID(), original.getGUID())
        self.assertAlmostEqual(restored.getScale().x, 0.86)
        self.assertTrue(restored.data.Nickname.endswith("Dawn"))
        self.search("house 71")
        game.turn(self.pieces()[0], 15)
        self.load(self.state())
        self.assertEqual(self.pieces()[0].getStateId(), 2)
        self.assertEqual(len(self.pieces()[0].getStates()), 1)
        self.assertEqual(self.pieces()[0].data.Nickname, "House 71 / Drift Moon")

    def test_native_state_is_locked_in_on_deal(self):
        game = self.game
        self.load(dict(stage="draft", count=2, rule="kiss", draft=[
            dict(id=self.rows[i]["id"], enabled=True) for i in [60,71]]))
        game.find("House 71 / Dawn").setState(2)
        game.flush()
        game.flip(game.find("dz:draft:start"))
        for stage in range(2):
            snapshot = self.state()
            self.assertEqual(snapshot["stage"], "swap")
            self.assertEqual({pick["id"] for pick in snapshot["picks"]}, {self.rows[60]["id"], "a" * 32})
            for o in game.getObjects().values():
                self.assertEqual(o.getStateId(), -1)
            game.onChat("https://dune.zone/factions/fleet-71", game.Player.White)
            self.load(snapshot)

    def test_same_emblem_with_different_printed_tokens_reuses_each_variant_tile(self):
        self.search("house 71")
        original = self.pieces()[0]
        self.game.turn(original, 15)
        silver = self.pieces()[0]
        self.assertNotEqual(silver.getGUID(), original.getGUID())
        self.assertEqual(silver.data.Name, "Custom_Tile")
        self.assertTrue(silver.data.CustomImage.ImageURL.endswith(f"/{'a' * 32}/token.png?v=silver"))
        self.assertEqual(silver.data.Nickname, "House 71 / Drift Moon")
        self.assertIn("silver-thread", silver.data.Description)
        self.game.turn(silver, 15)
        self.assertEqual(self.pieces()[0].getGUID(), original.getGUID())
        self.assertTrue(original.data.CustomImage.ImageURL.endswith(f"/{71:032d}/token.png?v=dawn"))
        self.game.turn(self.pieces()[0], 15)
        self.assertEqual(self.pieces()[0].getGUID(), silver.getGUID())

    def test_crest_reclaimed_after_tts_assigns_its_guid(self):
        game = self.game
        self.execute("""
            waiting = find("House 04 / Dawn")
            assigned = waiting.getGUID
            waiting.getGUID = function() return "" end
        """)
        game.onChat("!find absent", game.Player.White)
        self.assertTrue(game.waiting.getLock())
        self.execute("waiting.getGUID = assigned")
        game.onChat("!find", game.Player.White)
        game.flush()
        self.assertEqual(game.find("House 04 / Dawn").getGUID(), game.assigned())
        self.assertGreater(game.waiting.getPosition().y, 0)
        self.assertFalse(game.waiting.getLock())

    def test_only_host_or_seated_players_can_submit_with_all_crests_down(self):
        game = self.game
        self.search("fleet-01", "Red")
        game.onChat("!find fleet-02", game.Player.Red)
        self.assertEqual(game.find("dz:draft:search").input.value, "")
        game.Player.Red.seated = True
        self.search("fleet-03", "Red")
        self.assertEqual(list(self.positions()), ["House 03 / Dawn"])
        crest = self.pieces()[0]
        crest.held_by_color = "Red"
        self.search("fleet-04")
        game.onChat("!find fleet-05", game.Player.White)
        self.assertEqual(game.find("dz:draft:search").input.value, "fleet-03")
        self.assertFalse(crest.isDestroyed())
        crest.held_by_color = None
        game.onChat("!find fleet-06", game.Player.Red)
        game.flush()
        self.assertEqual(list(self.positions()), ["House 06 / Dawn"])


if __name__ == "__main__":
    unittest.main()
