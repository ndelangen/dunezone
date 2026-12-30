"""Exercise draft controls and recover missing boards or decks."""

from draft_catalogue import (
    DRAFT_PREFIX, HOUSE_60_DAWN, SCOPE_CONTROL, dawn_label,
)
from test import check_control, click_control, pick_factions, start_draft, to_python

BROKEN_RULESET = "rulesets/broken"
SUPPLY_CONTROL = "dz:draft:supply"


class DraftControls:
    def test_welcome_loads_the_published_cover_thumbnail(self):
        digest = "f" * 64
        self.fixtures["catalogue"]["rulesets"][0]["cover"] = f"/user-images/{digest}.jpg"
        self.load({"stage": "welcome", "page": 1})
        cover = self.game.find("KISS").data.ChildObjects[1].CustomMesh
        self.assertEqual(cover.DiffuseURL, f"https://dune.zone/api/tts/v1/covers/{digest}.jpg")

    def test_seated_nonhost_can_choose_rules_by_token_or_link(self):
        game = self.game
        for method in ("token", "link"):
            with self.subTest(method=method):
                self.load({"stage": "welcome", "page": 1})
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
        game.find(HOUSE_60_DAWN).held_by_color = "White"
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
            control = game.find(DRAFT_PREFIX + key)
            for first, last in ((control, crest), (crest, control)):
                self.assertFalse(game.press(first, "White", last))
                game.flush()
                self.assertEqual(self.state(), before)

    def test_double_click_restores_the_original_grey_after_the_flash(self):
        game = self.game
        scope = game.find(SCOPE_CONTROL)
        original = to_python(scope.getColorTint())
        click_control(game, SCOPE_CONTROL, duration=3)
        self.assertNotEqual(to_python(scope.getColorTint()), original)
        click_control(game, SCOPE_CONTROL)
        self.assertEqual(to_python(scope.getColorTint()), original)
        self.assertFalse(self.state().get("allFactions"))

    def test_turning_a_control_keeps_it_under_the_label_and_flip_still_works(self):
        game = self.game
        scope = game.find(SCOPE_CONTROL)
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
        old = [game.find(DRAFT_PREFIX + key) for key in ("scope", "random", "start")]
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
                self.load_draft()
                self.check_supply_control(label)

    def check_supply_control(self, label):
        if label is None:
            tags = {piece.getGMNotes() for piece in self.game.getObjects().values()}
            self.assertFalse({SUPPLY_CONTROL, "dz:draft:supplyValue"} & tags)
            return
        supply = self.game.find(SUPPLY_CONTROL)
        self.assertGreater(supply.getPosition().y, 0)
        self.assertEqual(supply.getName(), label)
        self.assertEqual(self.game.find("dz:draft:supplyValue").data.Text.Text, label)

    def borrow_sources(self):
        board = self.rules.pop("board")
        for slug in ("first", "broken", "last"):
            rule = {"id": slug, "name": slug.title(), "slug": slug, "ready": False}
            self.fixtures["catalogue"]["rulesets"].append(rule)
            self.fixtures["rulesets/" + slug] = {"ruleset": rule, "slots": [], "board": board}
        recovered = self.fixtures[BROKEN_RULESET]
        self.fixtures[BROKEN_RULESET] = None
        return recovered

    def test_borrow_turns_pass_a_failed_source_both_ways_and_flip_retries_it(self):
        recovered = self.borrow_sources()
        self.load_draft(extra="first")
        g = self.game
        supply = g.find(SUPPLY_CONTROL)
        for direction, current, target in ((15, "first", "last"), (-15, "last", "first")):
            g.turn(supply, direction)
            self.assertEqual(self.requests[-1], BROKEN_RULESET)
            self.assertEqual(self.state()["extra"], current)
            self.assertIn("retry", g.find("dz:draft:status").data.Text.Text)
            g.turn(supply, direction)
            self.assertEqual(self.state()["extra"], target)
        g.turn(supply, 15)
        self.fixtures[BROKEN_RULESET] = recovered
        g.flip(supply)
        self.assertEqual(self.state()["extra"], "broken")
        g.flip(supply)
        self.assertEqual(self.state()["extra"], "last")
        g.turn(supply, 15)
        self.assertNotIn("extra", self.state())

    def test_borrow_reloads_by_slug_and_can_replace_an_unavailable_saved_source(self):
        recovered = self.borrow_sources()
        self.load_draft(extra="broken", draft=self.linked_picks())
        self.assertEqual(self.state()["stage"], "draft")
        self.assertEqual(self.state()["extra"], "broken")
        self.assertEqual([row for row in self.draft_rows() if row["enabled"]], self.linked_picks())
        self.game.turn(self.game.find(SUPPLY_CONTROL), 15)
        self.assertEqual(self.state()["extra"], "last")
        saved = self.state()
        self.fixtures[BROKEN_RULESET] = recovered
        rules = self.fixtures["catalogue"]["rulesets"]
        rules.insert(1, rules.pop())
        self.load(saved)
        self.assertEqual(self.state()["extra"], "last")
        self.game.turn(self.game.find(SUPPLY_CONTROL), 15)
        self.assertEqual(self.state()["extra"], "first")

    def test_borrow_retry_restores_the_saved_skin_only_on_its_own_board(self):
        recovered = self.borrow_sources()
        saved = {"stage": "draft", "count": 2, "rule": "kiss", "extra": "broken", "skin": "custom"}
        self.load(saved)
        supply = self.game.find(SUPPLY_CONTROL)
        self.game.flip(supply)
        self.assertEqual(self.state().get("skin"), "custom")
        self.load(self.state())
        self.fixtures[BROKEN_RULESET] = recovered
        self.game.flip(self.game.find(SUPPLY_CONTROL))
        self.assertEqual(self.state()["skin"], "custom")
        self.assertEqual(self.state()["extra"], "broken")

        self.fixtures[BROKEN_RULESET] = None
        self.load(saved)
        self.game.turn(self.game.find(SUPPLY_CONTROL), 15)
        self.assertEqual(self.state()["extra"], "last")
        self.assertNotIn("skin", self.state())

    def test_draft_can_replace_a_source_missing_from_the_catalogue(self):
        self.borrow_sources()
        self.load_draft(extra="removed", draft=self.linked_picks())
        self.assertEqual(self.state()["stage"], "draft")
        self.assertIn("choose another", self.game.find("dz:draft:status").data.Text.Text)
        self.game.turn(self.game.find(SUPPLY_CONTROL), -15)
        self.assertEqual(self.state()["extra"], "last")
        self.assertEqual([row for row in self.draft_rows() if row["enabled"]], self.linked_picks())

    def test_failed_borrow_during_trade_reload_keeps_seats_for_retry(self):
        recovered = self.borrow_sources()
        picks = [{"id": row["id"], "seat": i, "ready": False} for i, row in enumerate(self.rows[:2], 1)]
        saved = {"stage": "swap", "count": 2, "rule": "kiss", "extra": "broken", "picks": picks}
        for missing in ("detail", "catalogue"):
            with self.subTest(missing=missing):
                self.check_borrow_retry(missing, recovered, saved)

    def check_borrow_retry(self, missing, recovered, saved):
        rules = self.fixtures["catalogue"]["rulesets"]
        if missing == "catalogue":
            rules.remove(recovered["ruleset"])
        self.load(saved)
        self.assertEqual(self.state(), saved)
        if missing == "catalogue":
            rules.insert(1, recovered["ruleset"])
        self.fixtures[BROKEN_RULESET] = recovered
        self.game.flip(self.game.find("dz:welcome:coin:0"))
        self.assertEqual(self.state()["stage"], "swap")
        self.assertEqual(self.state()["extra"], "broken")
        self.assertEqual({row["seat"]: row["id"] for row in self.state()["picks"]},
                         {row["seat"]: row["id"] for row in saved["picks"]})

    def test_setup_controls_and_small_skin_are_visible_without_a_gear(self):
        game = self.game
        self.rules["slots"] = []
        self.requests.clear()
        self.load_draft()
        tags = {piece.getGMNotes() for piece in game.getObjects().values()}
        self.assertFalse({"dz:draft:settings", "dz:draft:settingsTitle", "dz:rulebook:public"} & tags)
        for key in ("skin", "rule", "supply", "count"):
            piece = game.find(DRAFT_PREFIX + key)
            self.assertFalse(piece.getLock())
            self.assertIsNot(piece.interactable, False)
            self.assertGreater(piece.getPosition().y, 0)
            self.assertGreater(piece.getPosition().z, 11)
        skin = game.find("dz:draft:skin")
        for key in ("skin", "rule", "supply", "count", "eye", "prev", "next"):
            mark = game.find(DRAFT_PREFIX + key)
            self.assertEqual(mark.data.ColorDiffuse.a, 0)
            self.assertLess(mark.getScale().y, .3)
            self.assertGreater(len(mark.data.ChildObjects), 0)
        for key, title in (("random", "Add random"), ("start", "Start")):
            piece = game.find(DRAFT_PREFIX + key)
            check_control(piece, game.find(DRAFT_PREFIX + key + "Title"), title)
        self.assertLess(skin.getScale().x, 2.5)
        self.assertIn("Alt", skin.data.Description)
        self.assertEqual(to_python(skin.data.AltLookAngle), {"x": 0, "y": 180, "z": 0})
        game.turn(skin, 15)
        self.assertEqual(self.state()["skin"], "custom")
        self.assertEqual(self.requests.count("boards/plain"), 1)

    def test_click_adds_and_removes_without_a_button_covering_the_drag_target(self):
        game = self.game
        self.toggle_scope()
        original = self.draft_rows()
        for enabled in (True, False):
            tile = game.find("House 00 / Dawn")
            self.assertEqual(len(tile.getButtons()), 0)
            game.onObjectPickUp("White", tile)
            game.flush(6)
            game.dropOn(tile, tile)
            self.assertIn({"id": "0"*32, "enabled": enabled}, self.draft_rows())
        self.assertEqual(self.draft_rows(), original)
        self.assertEqual(game.find("dz:draft:empty").data.Text.Text, "Your picks appear here")

    def test_releasing_a_group_does_not_click_the_last_crest(self):
        game = self.game
        before = self.draft_rows()
        tiles = [game.find(dawn_label(i)) for i in (60, 61)]
        for tile in tiles:
            tile.held_by_color = "White"
            game.onObjectPickUp("White", tile)
        for tile in tiles:
            tile.held_by_color = None
            game.dropOn(tile, tile)
        self.assertEqual(self.draft_rows(), before)

    def test_long_hold_moving_or_rotating_cancels_the_click(self):
        game = self.game
        # Turning a single-print family leaves the edition unchanged.
        tile = game.find(HOUSE_60_DAWN)
        before = self.draft_rows()
        game.onObjectPickUp("White", tile)
        game.flush(36)
        game.dropOn(tile, tile)
        game.onObjectPickUp("White", tile)
        game.dropOn(tile, game.find("House 61 / Dawn"))
        game.onObjectPickUp("White", tile)
        game.turn(tile, 15)
        game.dropOn(tile, tile)
        self.assertEqual(self.draft_rows(), before)
