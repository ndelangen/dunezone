"""Run python tools/tts/test-draft.py to exercise the compiled draft with a large catalogue."""

import json
import math
import re
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, check_control, click_control, pick_factions, responses, start_draft, to_python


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
            game.spawnObjectData(lua.table_from(dict(data=data), recursive=True))
        self.load(dict(stage="draft", count=2, rule="kiss"))

    def load(self, state):
        self.game.discardCallbacks()
        self.execute(self.save["LuaScript"])
        self.game.onLoad(json.dumps(state))
        self.game.flush()

    def load_all(self, count=2, **options):
        self.load(dict(stage="draft", count=count, rule="kiss", allFactions=True, **options))

    def linked_picks(self):
        return [dict(id=row["id"], enabled=True) for row in self.rows if row["linked"]]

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

    def toggle_scope(self, color="White"):
        click_control(self.game, "dz:draft:scope", color)

    def add_random(self, color="White"):
        click_control(self.game, "dz:draft:random", color)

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

    def test_fresh_draft_starts_empty_and_deals_only_the_chosen_families(self):
        game = self.game
        self.load(dict(stage="welcome", count=2))
        game.flip(game.find("KISS"))
        self.assertFalse(any(row["enabled"] for row in self.state()["draft"]))
        self.assertEqual(set(self.positions()), {f"House {i} / Dawn" for i in range(60, 72)})
        self.check_pool(0)
        for crest in self.pieces():
            self.assertLess(crest.getPosition().z, 2.5)
            self.assertGreater(crest.getPosition().y, 0)
            self.assertEqual(len(crest.lines), 0)
        empty = game.find("dz:draft:empty")
        self.assertEqual(empty.data.Text.Text, "Your picks appear here")
        self.assertAlmostEqual(empty.getPosition().z, 7.65, delta=0.1)
        status = game.find("dz:draft:status")
        self.assertIn("0 in the draw", status.data.Text.Text)
        start_draft(game)
        self.assertEqual(self.state()["stage"], "draft")
        self.assertIn("Add random", status.data.Text.Text)
        game.dropOn(game.find("House 61 / Dawn"), empty)
        self.check_selected_row([61])
        self.assertFalse(empty.data.Text.Text)
        start_draft(game)
        self.assertEqual(self.state()["stage"], "draft")
        game.dropOn(game.find("House 70 / Dawn"), game.find("dz:draft:start"))
        self.check_selected_row([61, 70])
        self.assertIn("2 in the draw", status.data.Text.Text)
        start_draft(game)
        self.assertEqual(self.state()["stage"], "swap")
        self.assertCountEqual([row["id"] for row in self.state()["picks"]], [self.rows[i]["id"] for i in (61, 70)])

    def test_linked_families_open_first_and_toggling_preserves_the_draw(self):
        game = self.game
        game.flip(game.find("House 60 / Dawn"))
        initial = self.state()
        self.assertFalse(initial.get("allFactions"))
        self.assertEqual(set(self.positions()), {f"House {i} / Dawn" for i in range(60, 72)})
        field = game.find("dz:draft:search")
        self.assertTrue(field.interactable and field.getLock())
        toggle = game.find("dz:draft:toggle")
        scope = game.find("dz:draft:scope")
        check_control(scope, toggle, "Show all factions")
        self.assertAlmostEqual(scope.getPosition().z, field.getPosition().z)
        self.assertGreater(scope.getPosition().x, field.getPosition().x + 8)
        self.assertEqual(len(field.lines), 3)
        self.assertEqual(len(field.getButtons()), 0)
        self.assertFalse(game.find("dz:draft:next").interactable)
        self.toggle_scope("Red")
        self.assertEqual(self.state(), initial)
        game.Player.Red.seated = True
        self.toggle_scope("Red")
        self.assertEqual(toggle.data.Text.Text, "Show linked only")
        self.assertEqual(len(self.pieces()), 52)
        self.assertEqual(self.state()["draft"], initial["draft"])
        game.flip(game.find("dz:draft:next"))
        before = self.state()
        self.assertTrue(before["allFactions"])
        self.assertEqual(before["page"], 2)
        self.load(before)
        self.assertEqual(self.state(), before)
        self.assertEqual(len(self.pieces()), 20)
        self.toggle_scope()
        self.assertEqual(self.state(), initial)
        self.assertEqual(len(self.pieces()), 12)

    def test_search_reaches_every_family_and_returns_to_the_prior_scope(self):
        game = self.game
        for all_factions, size in ((False, 12), (True, 52)):
            self.search("fleet-04")
            self.assertEqual(list(self.positions()), ["House 04 / Dawn"])
            self.load(self.state())
            self.assertEqual(list(self.positions()), ["House 04 / Dawn"])
            self.search("")
            self.assertEqual(len(self.pieces()), size)
            self.assertEqual(bool(self.state().get("allFactions")), all_factions)
            self.search("fleet-04")
            self.toggle_scope()
            self.assertTrue(self.state()["allFactions"])
            self.assertEqual(self.state()["search"], "")
            self.assertEqual(game.find("dz:draft:search").input.value, "")
            self.assertEqual(len(self.pieces()), 52)

    def test_no_linked_factions_still_allows_search_and_browsing(self):
        self.rows[:] = self.rows[:3]
        self.load(dict(stage="draft", count=2, rule="kiss"))
        self.assertFalse(self.pieces())
        self.assertIn("No linked factions", self.game.find("dz:draft:page").data.Text.Text)
        self.search("fleet-01")
        self.assertEqual(list(self.positions()), ["House 01 / Dawn"])
        self.search("")
        self.assertFalse(self.pieces())
        self.toggle_scope()
        self.assertEqual(len(self.pieces()), 3)
        self.assertFalse(any(row["enabled"] for row in self.state()["draft"]))

    def test_clearing_search_returns_to_the_catalogue_page_even_after_reload(self):
        self.rows[:] = catalogue(125)
        self.load_all(page=3)
        initial = self.state()
        self.search("fleet", editing=True)
        self.game.flip(self.game.find("dz:draft:next"))
        results = self.state()
        self.assertEqual(results["page"], 2)
        self.load(results)
        self.assertEqual(self.state(), results)
        self.search("fleet-01", editing=True)
        self.assertEqual(self.state()["page"], 1)
        self.search("")
        self.assertEqual(self.state(), initial)
        self.search("absent")
        self.toggle_scope()
        self.assertEqual(self.state(), initial)

    def test_revealing_a_pick_replaces_the_page_to_return_to(self):
        self.load_all(page=2)
        game = self.game
        self.search("absent")
        game.onChat("https://dune.zone/factions/fleet-01", game.Player.White)
        game.flush()
        self.assertEqual(self.state()["page"], 1)
        self.search("fleet-48")
        game.onChat("!find", game.Player.White)
        game.flush()
        self.assertEqual(self.state()["page"], 1)
        self.assertTrue(game.find("House 01 / Dawn"))

    def test_unlinked_pick_on_shelf_opens_its_catalogue_page(self):
        game = self.game
        self.search("fleet-48")
        crest = self.pieces()[0]
        game.flip(crest)
        draw = self.state()["draft"]
        self.search("")
        self.assertEqual(len(self.pieces()), 12)
        self.check_pool(1)
        small = self.pieces("pool")[0]
        self.assertEqual(small.getGUID(), crest.getGUID())
        game.dropOn(small, game.find("dz:draft:start"))
        self.assertTrue(self.state()["allFactions"])
        self.assertEqual(self.state()["page"], 2)
        self.assertEqual(self.state()["draft"], draw)
        self.assertTrue(game.find("House 48 / Dawn").highlighted)

    def test_add_random_prefers_the_linked_factions_in_the_default_view(self):
        for _ in range(3):
            self.add_random()
        picks = [row for row in self.state()["draft"] if row["enabled"]]
        self.assertEqual(len(picks), 3)
        self.assertTrue(all(row in self.linked_picks() for row in picks))
        self.assertFalse(self.state().get("allFactions"))

    def test_random_faction_opens_the_page_with_the_new_pick(self):
        g = self.game
        self.load(dict(stage="draft", count=2, rule="kiss", draft=self.linked_picks()))
        before = {row["id"] for row in self.state()["draft"] if row["enabled"]}
        self.add_random()
        after = {row["id"] for row in self.state()["draft"] if row["enabled"]}
        added, = after - before
        self.assertLessEqual(before, after)
        self.assertTrue(self.state()["allFactions"])
        row = next(row for row in self.rows if row["id"] == added)
        self.assertTrue(g.find(f"{row['name']} / {row['variantName']}").highlighted)

    def test_pasted_faction_link_opens_the_page_with_an_unlinked_pick(self):
        game = self.game
        self.search("absent")
        game.onChat("https://dune.zone/factions/fleet-48", game.Player.White)
        game.flush()
        self.assertEqual(self.state()["search"], "")
        self.assertTrue(self.state()["allFactions"])
        self.assertEqual(self.state()["page"], 2)
        self.assertTrue(game.find("House 48 / Dawn").highlighted)
        self.assertIn({"id": self.rows[48]["id"], "enabled": True}, self.state()["draft"])

    def test_selected_row_keeps_its_order_and_position_across_pages_and_search(self):
        self.load_all(draft=self.linked_picks())
        selected = self.check_selected_row(range(60, 72))
        seen = []
        for count, small in ((52, 0), (20, 12)):
            self.assertEqual(len(self.pieces()), count)
            self.check_pool(small)
            self.assertEqual(self.check_selected_row(range(60, 72)), selected)
            seen.extend(self.positions())
            self.game.flip(self.game.find("dz:draft:next"))
        self.assertCountEqual(seen, [f"House {i:02d} / Dawn" for i in range(72)])
        self.assertEqual(self.state()["page"], 1)
        self.check_pool(0)
        for term, small in (("fleet-04", 12), ("house 71", 11), ("absent", 12), ("", 0)):
            self.search(term)
            self.check_pool(small)
            self.assertEqual(self.check_selected_row(range(60, 72)), selected)

    def test_six_linked_families_leave_room_for_forty_other_results(self):
        for row in self.rows[:66]:
            row["linked"] = False
        self.load_all(draft=self.linked_picks())
        self.assertEqual(len(self.pieces()), 46)
        selected = self.check_selected_row(range(66, 72))
        self.game.flip(self.game.find("dz:draft:next"))
        self.assertEqual(len(self.pieces()), 26)
        self.check_pool(6)
        self.assertEqual(self.check_selected_row(range(66, 72)), selected)
        self.assertTrue(self.game.find("House 42 / Dawn"))

    def test_dragging_between_the_row_and_results_adds_and_removes_a_pick(self):
        self.load_all()
        game = self.game
        game.flip(game.find("House 60 / Dawn"))
        initial = self.state()["draft"]
        crest = game.find("House 04 / Dawn")
        self.assertLess(crest.getPosition().z, 2.5)
        game.dropOn(crest, game.find("House 60 / Dawn"))
        self.assertIn({"id": self.rows[4]["id"], "enabled": True}, self.state()["draft"])
        self.assertAlmostEqual(crest.getPosition().z, 7.65, delta=0.1)
        game.dropOn(crest, game.find("House 05 / Dawn"))
        self.assertEqual(self.state()["draft"], initial)
        self.assertLess(crest.getPosition().z, 2.5)

    def test_search_includes_unselected_variants_without_choosing_them(self):
        game = self.game
        self.load(dict(stage="draft", count=2, rule="kiss", draft=self.linked_picks()))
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
        self.search("界" * 65)
        self.assertEqual(self.state()["search"], "界" * 64)

    def test_search_matching_every_family_toggles_captions_and_hides_the_heading(self):
        self.rows[:] = self.rows[:3]
        self.load_all()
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
        game.flip(game.find("House 71 / Dawn 2.0"))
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

    def test_exact_slug_beats_a_matching_label_in_the_same_family(self):
        self.rows[71].update(slug="old-print", variantName="Gold")
        self.rows[-1].update(slug="house-71-gold", variantName="Gold")
        self.rows.append(dict(self.rows[-1], id="b" * 32, slug="copper", variantName="Copper"))
        self.load(dict(stage="draft", count=2, rule="kiss"))
        before = self.state()["draft"]
        self.search("house-71-gold")
        self.assertEqual(self.state()["draft"], before)
        self.assertIn("State 3", self.game.find("dz:draft:gesture").data.Text.Text)
        self.game.turn(self.pieces()[0], 15)
        self.assertIn("factions/house-71-gold", self.pieces()[0].data.Description)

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
        self.load_all()
        game = self.game
        game.turn(game.find("dz:draft:next"), 15, "Red")
        self.assertEqual(self.state()["page"], 1)
        game.Player.Red.seated = True
        game.turn(game.find("dz:draft:next"), 15, "Red")
        self.assertEqual(self.state()["page"], 2)

    def test_turns_follow_the_key_and_flips_follow_the_arrow_for_pages_and_variants(self):
        # Two choices would hide a reversed direction because either turn wraps to the other.
        self.rows[:] = catalogue(125)
        self.rows.append(dict(self.rows[71], id="b" * 32, slug="sunrise", variantName="Sunrise", linked=False))
        self.load_all()
        for search in ("", "House 71"):
            self.search(search)
            for key, spin, expected in (("prev", -15, 3), ("prev", 15, 1), ("next", -15, 3),
                                        ("next", 15, 1), ("prev", 0, 3), ("next", 0, 1)):
                with self.subTest(search=search, key=key, spin=spin):
                    arrow = self.game.find("dz:draft:" + key)
                    self.game.rotate(arrow, spin, spin == 0, "White")
                    actual = self.pieces()[0].getStateId() if search else self.state()["page"]
                    self.assertEqual(actual, expected)
        self.search("Drift Moon")
        self.game.flip(self.game.find("dz:draft:prev"))
        self.assertEqual(self.pieces()[0].getStateId(), 3)

    def test_live_search_moves_preloaded_tokens_before_the_next_frame(self):
        self.load_all()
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

    def test_hidden_pool_variant_returns_to_the_selected_row(self):
        game = self.game
        self.load(dict(stage="draft", count=2, rule="kiss", draft=self.linked_picks()))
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
        self.load_all(draft=self.linked_picks())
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
        self.load_all(draft=choices)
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
        start_draft(game)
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
        game.onObjectNumberTyped(game.find("dz:draft:count"), "Red", 3)
        game.flush()
        self.assertEqual(self.state()["count"], 3)

    def test_random_and_deal_require_a_seat_or_host(self):
        game = self.game
        initial = self.state()
        self.add_random("Red")
        self.assertEqual(self.state(), initial)
        game.Player.Red.seated = True
        self.add_random("Red")
        self.add_random("Red")
        chosen = self.state()
        self.assertEqual(sum(row["enabled"] for row in chosen["draft"]), 2)
        game.Player.Red.seated = False
        start_draft(game, "Red")
        self.assertEqual(self.state(), chosen)
        game.Player.Red.seated = True
        start_draft(game, "Red")
        self.assertEqual(len(self.state()["picks"]), 2)

    def test_draft_controls_ignore_clicks_while_a_crest_is_held(self):
        game = self.game
        pick_factions(game)
        before = self.state()
        game.find("House 60 / Dawn").held_by_color = "White"
        self.add_random()
        self.assertEqual(self.state(), before)
        start_draft(game)
        self.assertEqual(self.state(), before)

    def test_group_drag_never_clicks_a_control(self):
        game = self.game
        pick_factions(game)
        before = self.state()
        crest = self.pieces()[0]
        self.assertTrue(game.press(crest, "White"))
        for key in ("scope", "random", "start"):
            control = game.find("dz:draft:" + key)
            for first, last in ((control, crest), (crest, control)):
                self.assertFalse(game.press(first, "White", last))
                game.flush()
                self.assertEqual(self.state(), before)

    def test_double_click_restores_the_original_grey_after_the_flash(self):
        game = self.game
        scope = game.find("dz:draft:scope")
        original = to_python(scope.getColorTint())
        click_control(game, "dz:draft:scope", duration=3)
        self.assertNotEqual(to_python(scope.getColorTint()), original)
        click_control(game, "dz:draft:scope")
        self.assertEqual(to_python(scope.getColorTint()), original)
        self.assertFalse(self.state().get("allFactions"))

    def test_turning_a_control_keeps_it_under_the_label_and_flip_still_works(self):
        game = self.game
        scope = game.find("dz:draft:scope")
        rotation = to_python(scope.getRotation())
        game.turn(scope, 15)
        self.assertFalse(self.state().get("allFactions"))
        self.assertEqual(to_python(scope.getRotation()), rotation)
        game.flip(scope)
        self.assertTrue(self.state()["allFactions"])
        self.assertEqual(to_python(scope.getRotation()), rotation)

    def test_reloaded_draft_ignores_clicks_from_old_controls(self):
        game = self.game
        pick_factions(game)
        old = [game.find("dz:draft:" + key) for key in ("scope", "random", "start")]
        before = self.state()
        self.load(before)
        for piece in old:
            self.assertTrue(piece.isDestroyed())
            game.press(piece, "White")
            game.flush()
            self.assertEqual(self.state(), before)

    def test_missing_pieces_control_depends_on_board_spice_and_treachery(self):
        slots, board = self.rules["slots"], self.rules["board"]
        for missing, label in (
            ({"storm"}, None),
            ({"spice"}, "Borrow Spice deck"),
            ({"treachery"}, "Borrow Treachery deck"),
            ({"spice", "treachery"}, "Borrow decks"),
            ({"board"}, "Borrow a map"),
            ({"board", "spice", "treachery"}, "Borrow map and decks"),
        ):
            with self.subTest(missing=missing):
                self.rules["slots"] = [slot for slot in slots if slot["slot"] not in missing]
                self.rules["board"] = None if "board" in missing else board
                self.load(dict(stage="draft", count=2, rule="kiss"))
                if label is None:
                    tags = {piece.getGMNotes() for piece in self.game.getObjects().values()}
                    self.assertFalse({"dz:draft:supply", "dz:draft:supplyValue"} & tags)
                    continue
                supply = self.game.find("dz:draft:supply")
                self.assertGreater(supply.getPosition().y, 0)
                self.assertEqual(supply.getName(), label)
                self.assertEqual(self.game.find("dz:draft:supplyValue").data.Text.Text, label)

    def borrow_sources(self):
        board = self.rules.pop("board")
        for slug in ("first", "broken", "last"):
            rule = dict(id=slug, name=slug.title(), slug=slug, ready=False)
            self.fixtures["catalogue"]["rulesets"].append(rule)
            self.fixtures["rulesets/" + slug] = dict(ruleset=rule, slots=[], board=board)
        recovered = self.fixtures["rulesets/broken"]
        self.fixtures["rulesets/broken"] = None
        return recovered

    def test_borrow_turns_pass_a_failed_source_both_ways_and_flip_retries_it(self):
        recovered = self.borrow_sources()
        self.load(dict(stage="draft", count=2, rule="kiss", extra="first"))
        g = self.game
        supply = g.find("dz:draft:supply")
        for direction, current, target in ((15, "first", "last"), (-15, "last", "first")):
            g.turn(supply, direction)
            self.assertEqual(self.requests[-1], "rulesets/broken")
            self.assertEqual(self.state()["extra"], current)
            self.assertIn("retry", g.find("dz:draft:status").data.Text.Text)
            g.turn(supply, direction)
            self.assertEqual(self.state()["extra"], target)
        g.turn(supply, 15)
        self.fixtures["rulesets/broken"] = recovered
        g.flip(supply)
        self.assertEqual(self.state()["extra"], "broken")
        g.flip(supply)
        self.assertEqual(self.state()["extra"], "last")
        g.turn(supply, 15)
        self.assertNotIn("extra", self.state())

    def test_borrow_reloads_by_slug_and_can_replace_an_unavailable_saved_source(self):
        recovered = self.borrow_sources()
        self.load(dict(stage="draft", count=2, rule="kiss", extra="broken", draft=self.linked_picks()))
        self.assertEqual(self.state()["stage"], "draft")
        self.assertEqual(self.state()["extra"], "broken")
        self.assertEqual([row for row in self.state()["draft"] if row["enabled"]], self.linked_picks())
        self.game.turn(self.game.find("dz:draft:supply"), 15)
        self.assertEqual(self.state()["extra"], "last")
        saved = self.state()
        self.fixtures["rulesets/broken"] = recovered
        rules = self.fixtures["catalogue"]["rulesets"]
        rules.insert(1, rules.pop())
        self.load(saved)
        self.assertEqual(self.state()["extra"], "last")
        self.game.turn(self.game.find("dz:draft:supply"), 15)
        self.assertEqual(self.state()["extra"], "first")

    def test_borrow_retry_restores_the_saved_skin_only_on_its_own_board(self):
        recovered = self.borrow_sources()
        saved = dict(stage="draft", count=2, rule="kiss", extra="broken", skin="custom")
        self.load(saved)
        supply = self.game.find("dz:draft:supply")
        self.game.flip(supply)
        self.assertEqual(self.state().get("skin"), "custom")
        self.load(self.state())
        self.fixtures["rulesets/broken"] = recovered
        self.game.flip(self.game.find("dz:draft:supply"))
        self.assertEqual(self.state()["skin"], "custom")
        self.assertEqual(self.state()["extra"], "broken")

        self.fixtures["rulesets/broken"] = None
        self.load(saved)
        self.game.turn(self.game.find("dz:draft:supply"), 15)
        self.assertEqual(self.state()["extra"], "last")
        self.assertNotIn("skin", self.state())

    def test_draft_can_replace_a_source_missing_from_the_catalogue(self):
        self.borrow_sources()
        self.load(dict(stage="draft", count=2, rule="kiss", extra="removed", draft=self.linked_picks()))
        self.assertEqual(self.state()["stage"], "draft")
        self.assertIn("choose another", self.game.find("dz:draft:status").data.Text.Text)
        self.game.turn(self.game.find("dz:draft:supply"), -15)
        self.assertEqual(self.state()["extra"], "last")
        self.assertEqual([row for row in self.state()["draft"] if row["enabled"]], self.linked_picks())

    def test_failed_borrow_during_trade_reload_keeps_seats_for_retry(self):
        recovered = self.borrow_sources()
        picks = [dict(id=row["id"], seat=i, ready=False) for i, row in enumerate(self.rows[:2], 1)]
        saved = dict(stage="swap", count=2, rule="kiss", extra="broken", picks=picks)
        rules = self.fixtures["catalogue"]["rulesets"]
        for missing in ("detail", "catalogue"):
            with self.subTest(missing=missing):
                if missing == "catalogue":
                    rules.remove(recovered["ruleset"])
                self.load(saved)
                self.assertEqual(self.state(), saved)
                if missing == "catalogue":
                    rules.insert(1, recovered["ruleset"])
                self.fixtures["rulesets/broken"] = recovered
                self.game.flip(self.game.find("dz:welcome:coin:0"))
                self.assertEqual(self.state()["stage"], "swap")
                self.assertEqual(self.state()["extra"], "broken")
                self.assertEqual({row["seat"]: row["id"] for row in self.state()["picks"]},
                                 {row["seat"]: row["id"] for row in picks})

    def test_setup_controls_and_small_skin_are_visible_without_a_gear(self):
        game = self.game
        self.rules["slots"] = []
        self.requests.clear()
        self.load(dict(stage="draft", count=2, rule="kiss"))
        tags = {piece.getGMNotes() for piece in game.getObjects().values()}
        self.assertFalse({"dz:draft:settings", "dz:draft:settingsTitle", "dz:rulebook:public"} & tags)
        for key in ("skin", "rule", "supply", "count"):
            piece = game.find("dz:draft:" + key)
            self.assertFalse(piece.getLock())
            self.assertIsNot(piece.interactable, False)
            self.assertGreater(piece.getPosition().y, 0)
            self.assertGreater(piece.getPosition().z, 11)
        skin = game.find("dz:draft:skin")
        for key in ("skin", "rule", "supply", "count", "eye", "prev", "next"):
            mark = game.find("dz:draft:" + key)
            self.assertEqual(mark.data.ColorDiffuse.a, 0)
            self.assertLess(mark.getScale().y, .3)
            self.assertGreater(len(mark.data.ChildObjects), 0)
        for key, title in (("random", "Add random"), ("start", "Start")):
            piece = game.find("dz:draft:" + key)
            check_control(piece, game.find("dz:draft:" + key + "Title"), title)
        self.assertLess(skin.getScale().x, 2.5)
        self.assertIn("Alt", skin.data.Description)
        self.assertEqual(to_python(skin.data.AltLookAngle), dict(x=0, y=180, z=0))
        game.turn(skin, 15)
        self.assertEqual(self.state()["skin"], "custom")
        self.assertEqual(self.requests.count("boards/plain"), 1)

    def test_click_adds_and_removes_without_a_button_covering_the_drag_target(self):
        game = self.game
        self.toggle_scope()
        original = self.state()["draft"]
        for enabled in (True, False):
            tile = game.find("House 00 / Dawn")
            self.assertEqual(len(tile.getButtons()), 0)
            game.onObjectPickUp("White", tile)
            game.flush(6)
            game.dropOn(tile, tile)
            self.assertIn({"id": "0"*32, "enabled": enabled}, self.state()["draft"])
        self.assertEqual(self.state()["draft"], original)
        self.assertEqual(game.find("dz:draft:empty").data.Text.Text, "Your picks appear here")

    def test_releasing_a_group_does_not_click_the_last_crest(self):
        game = self.game
        before = self.state()["draft"]
        tiles = [game.find(f"House {i} / Dawn") for i in (60, 61)]
        for tile in tiles:
            tile.held_by_color = "White"
            game.onObjectPickUp("White", tile)
        for tile in tiles:
            tile.held_by_color = None
            game.dropOn(tile, tile)
        self.assertEqual(self.state()["draft"], before)

    def test_long_hold_moving_or_rotating_cancels_the_click(self):
        game = self.game
        # Turning a single-print family leaves the edition unchanged.
        tile = game.find("House 60 / Dawn")
        before = self.state()["draft"]
        game.onObjectPickUp("White", tile)
        game.flush(36)
        game.dropOn(tile, tile)
        game.onObjectPickUp("White", tile)
        game.dropOn(tile, game.find("House 61 / Dawn"))
        game.onObjectPickUp("White", tile)
        game.turn(tile, 15)
        game.dropOn(tile, tile)
        self.assertEqual(self.state()["draft"], before)

    def check_spacing(self):
        crests = self.pieces() + self.pieces("pool")
        keys = ("prev", "next", "start", "random", "count", "skin", "rule", "eye")
        neighbours = crests + [self.game.find("dz:draft:" + key) for key in keys]
        for i, crest in enumerate(crests):
            p = crest.getPosition()
            for other in neighbours[i + 1:]:
                q = other.getPosition()
                if q.y < 0:
                    continue
                gap = math.hypot(p.x - q.x, p.z - q.z) - crest.getScale().x - other.getScale().x
                self.assertGreater(gap, 0, (crest.data.Nickname, other.data.Nickname))

    def test_full_page_clears_the_selected_row_and_controls(self):
        self.load_all()
        self.assertEqual(len(self.pieces()), 52)
        self.check_spacing()
        self.load_all(draft=self.linked_picks())
        self.check_spacing()

    def test_large_selections_use_multiple_rows_without_overlap(self):
        self.rows[:] = catalogue(116)
        choices = [dict(id=row["id"], enabled=True) for row in self.rows[:116]]
        self.load_all(count=6, draft=choices)
        self.assertEqual(len(self.pieces()), 52)
        self.check_pool(64)
        self.assertGreater(len({p.getPosition().z for p in self.pieces() + self.pieces("pool")}), 1)
        self.check_spacing()

    def test_single_variant_match_keeps_its_arrows_when_selected(self):
        self.load_all(draft=self.linked_picks())
        game = self.game
        selected = self.check_selected_row(range(60, 72))
        self.search("house 71")
        self.assertEqual(len(self.pieces()), 1)
        self.assertEqual(self.check_selected_row(range(60, 72)), selected)
        for key in ("prev", "next"):
            self.assertTrue(game.find("dz:draft:" + key).interactable)
        game.flip(self.pieces()[0])
        focused = self.pieces()[0]
        self.assertAlmostEqual(focused.getPosition().x, 0)
        self.assertAlmostEqual(focused.getPosition().z, -4.5)
        self.assertAlmostEqual(focused.getScale().x, 3.12)
        for key, x in (("prev", -5), ("next", 5)):
            arrow = game.find("dz:draft:" + key)
            self.assertTrue(arrow.interactable)
            self.assertAlmostEqual(arrow.getPosition().x, x)
            self.assertAlmostEqual(arrow.getPosition().z, -4.5)
        self.assertEqual(game.find("dz:draft:next").data.Nickname, "Next variant")
        self.check_spacing()
        self.search("house 70")
        for key in ("prev", "next"):
            arrow = self.game.find("dz:draft:" + key)
            self.assertFalse(arrow.interactable)
            self.assertLess(arrow.getPosition().y, 0)
        self.search("")
        self.assertEqual(self.game.find("dz:draft:next").data.Nickname, "Next page")
        self.assertEqual(len(self.pieces()), 52)

    def test_dropping_an_off_page_pick_on_a_lower_result_removes_it(self):
        game = self.game
        self.load_all(count=6, draft=self.linked_picks())
        game.flip(game.find("dz:draft:next"))
        result = game.find("House 48 / Dawn")
        small = self.pieces("pool")[0]
        chosen = small.getGMNotes().split(":")[-1]
        game.dropOn(small, small)
        self.assertEqual(self.state()["page"], 2)
        self.check_pool(12)
        game.dropOn(small, result)
        self.assertEqual(self.state()["page"], 2)
        self.check_pool(11)
        self.assertIn({"id": chosen, "enabled": False}, self.state()["draft"])

    def test_resize_preserves_the_field_but_reload_invalidates_it(self):
        self.load_all()
        game = self.game
        old = game.find("dz:draft:search")
        game.onObjectNumberTyped(game.find("dz:draft:count"), "White", 3)
        game.flush()
        self.assertEqual(old.getGUID(), game.find("dz:draft:search").getGUID())
        self.assertEqual(self.state()["count"], 3)
        self.load(self.state())
        self.assertTrue(old.isDestroyed())
        game.searchFactions(old, "White", "fleet-01", False)
        self.assertEqual(self.state()["search"], "")
        self.assertEqual(len(self.pieces()), 52)

    def test_page_turn_retires_old_crests_in_order_and_can_reverse_mid_flight(self):
        self.load_all()
        game = self.game
        initial = self.token_guids()
        # The next page occupies the first two rows. Only the last two can fade out.
        covered = game.find("dz:draft:crest:13")
        first, last = game.find("dz:draft:crest:33"), game.find("dz:draft:crest:52")
        r1, r2 = first.getScale().x, last.getScale().x
        game.flip(game.find("dz:draft:next"), 10)
        self.assertLess(covered.getPosition().y, 0)
        self.assertTrue(first.getLock() and not first.interactable)
        self.assertGreater(first.getPosition().y, 0)
        self.assertLess(first.getScale().x, r1)
        self.assertEqual(last.getScale().x, r2)
        self.assertEqual(self.token_guids(), initial)
        game.flip(game.find("dz:draft:prev"))
        self.assertEqual(self.token_guids(), initial)
        self.assertEqual((first.getScale().x, last.getScale().x), (r1, r2))
        for crest in self.pieces():
            self.assertGreater(crest.getPosition().y, 0)
            self.assertTrue(crest.interactable and not crest.getLock())

    def test_selecting_the_first_arrival_repositions_the_rest_of_the_page(self):
        game = self.game
        self.toggle_scope()
        game.flip(game.find("dz:draft:next"), 42)
        first = game.find("dz:draft:crest:1")
        self.assertTrue(first.interactable)
        self.assertFalse(game.find("dz:draft:crest:20").interactable)
        game.flip(first)
        self.assertGreater(first.getPosition().z, 2.85)
        self.assertTrue(all(o.interactable and not o.getLock() for o in self.pieces()))
        # A reload lays out the same picks without the previous page's flights.
        settled = self.positions()
        self.load(self.state())
        self.assertEqual(self.positions(), settled)

    def test_show_all_releases_a_crest_still_moving_between_rows(self):
        game = self.game
        first = game.find("House 60 / Dawn")
        other = game.find("House 61 / Dawn")
        self.execute('find("House 61 / Dawn").isSmoothMoving = function() return true end')
        game.flip(first, 1)
        self.assertTrue(other.getLock() and not other.interactable)
        self.toggle_scope()
        self.assertTrue(other.interactable and not other.getLock())
        game.flip(other)
        self.assertIn({"id": self.rows[61]["id"], "enabled": True}, self.state()["draft"])

    def test_narrowing_a_live_search_keeps_the_single_match_at_full_size(self):
        self.search("fleet-0", editing=True)
        self.search("fleet-00", editing=True)
        self.game.flush()
        [match] = self.pieces()
        self.assertEqual(match.data.Nickname, "House 00 / Dawn")
        self.assertAlmostEqual(match.getScale().x, 3.12)
        self.assertTrue(match.interactable and not match.getLock())

    def test_live_filter_keeps_the_match_clear_and_cancels_stale_exits(self):
        self.load_all()
        game = self.game
        initial = self.positions()
        radius = game.find("dz:draft:crest:52").getScale().x
        self.search("fleet-01", editing=True)
        match = self.pieces()[0]
        self.assertTrue(match.interactable)
        self.assertEqual(match.getScale().x, 3.12)
        game.flush(5)
        fading = [o for o in self.pieces("parked") if o.getPosition().y > 0]
        self.assertTrue(fading)
        for obj in fading:
            p, q = obj.getPosition(), match.getPosition()
            self.assertGreater(math.hypot(p.x - q.x, p.z - q.z), match.getScale().x + obj.getScale().x)
        self.search("", editing=True)
        last = game.find("dz:draft:crest:52")
        self.assertTrue(last.interactable)
        self.assertLess(last.getScale().x, radius)
        game.flush()
        self.assertEqual(last.getScale().x, radius)
        self.assertEqual(self.positions(), initial)
        self.assertTrue(all(o.getPosition().y < 0 for o in self.pieces("parked")))

    def test_search_clears_displaced_crests_from_the_match_and_variant_arrows_immediately(self):
        game = self.game
        self.load_all()
        self.search("house 71")
        targets = [game.find("dz:draft:" + key).getPosition() for key in ("prev", "crest:1", "next")]
        self.search("")
        displaced = [game.find(f"House {i:02d} / Dawn") for i in range(3)]
        for crest, pos in zip(displaced, targets):
            crest.setPosition({1: pos.x, 2: pos.y, 3: pos.z})
        self.search("house 71", editing=True)
        for crest in displaced:
            self.assertLess(crest.getPosition().y, 0)
        for key in ("prev", "crest:1", "next"):
            self.assertTrue(game.find("dz:draft:" + key).interactable)

    def test_search_during_page_turn_cancels_the_old_entrance(self):
        self.load_all()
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
        self.load_all()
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
        for expected in [1, 0]:
            game.flip(crest)
            self.assertEqual(len(crest.lines), expected)
            self.assertEqual(crest.getGUID(), initial["House 60 / Dawn"])
        self.assertEqual(len(self.pieces("parked")), 20)
        self.assertNotIn("parked", game.onSave())
        self.load(self.state())
        self.assertEqual(len(self.pieces("parked")), 20)
        self.assertEqual(len(self.token_guids()), 72)

    def test_variant_arrows_reuse_both_faces_and_png_selection_rim(self):
        self.rows[71].pop("emblemObj")
        self.load(dict(stage="draft", count=2, rule="kiss"))
        self.search("house 71")
        crest = self.pieces()[0]
        self.assertEqual(crest.data.Name, "Custom_Tile")
        self.game.flip(crest)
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
        self.load_all()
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
        game.flip(game.find("House 71 / Dawn"))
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
        radius = small.getScale().x
        restored = small.setState(1)
        game.flush()
        self.assertEqual(restored.getGUID(), original.getGUID())
        self.assertAlmostEqual(restored.getScale().x, radius)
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
        start_draft(game)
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
        self.load_all()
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
        self.toggle_scope()
        game.onChat("!find fleet-05", game.Player.White)
        self.assertEqual(game.find("dz:draft:search").input.value, "fleet-03")
        self.assertFalse(crest.isDestroyed())
        crest.held_by_color = None
        game.onChat("!find fleet-06", game.Player.Red)
        game.flush()
        self.assertEqual(list(self.positions()), ["House 06 / Dawn"])


if __name__ == "__main__":
    unittest.main()
