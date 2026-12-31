"""Play the faction deal and trades in the compiled save with a simulated frame clock."""

import json
import math
import unittest

from lupa.lua52 import LuaRuntime

from compiled_table import fresh_save, static_url
from test import TABLE, check_control, click_control, pick_factions, responses, start_draft, start_trade, to_python


CLOCK = """
Time = setmetatable({delta_time=1/fps}, {__index = function(_, key)
    if key == "time" then return now / fps end
end})
function Wait.time(f, delay) Wait.frames(f, math.ceil(delay * fps)) end
local spawn = spawnObjectData
function spawnObjectData(params)
    local piece = spawn(params)
    local move, landing = piece.setPositionSmooth, 0
    piece.setPositionSmooth = function(...)
        landing = now + 8
        move(...)
    end
    piece.isSmoothMoving = function() return now < landing end
    return piece
end
"""


class DealTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.save = fresh_save()

    def deal(self, count=6, fps=60):
        lua = self.lua = LuaRuntime()
        game = self.game = lua.globals()
        fixtures = responses()
        variants = fixtures["rulesets/r"]["factions"]
        for letter in "efghijklmnopqr"[:count-2]:
            variants.append(dict(variants[0], id=letter * 32, name=letter, slug=letter, familyId=letter))
        self.tokens = {}
        for i, variant in enumerate(variants):
            emblem = "atreides" if i % 2 else "harkonnen"
            token = variant["token"].removeprefix("/published/")
            self.tokens[variant["id"]] = "https://dune.zone/api/tts/v1/images/" + token
            variant["emblemObj"] = f"/obj/emblem/{emblem}.obj"
        game.fetch = lambda key: json.dumps(fixtures[key])
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        game.fps = fps
        lua.execute(TABLE + CLOCK)
        for data in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from(dict(data=data), recursive=True))
        lua.execute(self.save["LuaScript"])
        game.onLoad(json.dumps(dict(stage="draft", count=count, rule="kiss")))
        game.flush()
        pick_factions(game, count)
        names = {f'{v["name"]} / {v["variantName"]}': v["id"] for v in variants}
        self.drafts = {
            names[o.data.Nickname]: (o.getGUID(), o.getScale().x, len(o.getVectorLines()))
            for o in game.getObjects().values() if o.getGMNotes().startswith("dz:draft:crest:")
        }
        self.origins = {
            names[o.data.Nickname]: (o.getPosition().x, o.getPosition().z)
            for o in game.getObjects().values() if o.getGMNotes().startswith("dz:draft:crest:")
        }
        start_draft(game, duration=0)
        self.assignments = self.picks()
        self.assertEqual(len(self.assignments), count)
        return game

    def picks(self):
        return {p["seat"]: p["id"] for p in json.loads(self.game.onSave())["picks"]}

    def offers(self):
        return [(o["origin"], o["target"]) for o in json.loads(self.game.onSave())["offers"]]

    def piece(self, key):
        return self.game.find("dz:swap:" + key)

    def paths(self):
        return list(self.piece("lines").getVectorLines().values())

    def assert_locked(self, *pieces):
        for piece in pieces:
            self.assertTrue(piece.getLock())
            self.assertFalse(piece.interactable)

    def check_landing(self):
        game = self.game
        self.assertEqual(self.picks(), self.assignments)
        self.assertFalse(any(o.getGMNotes().startswith(("dz:swap:seal:", "dz:swap:retiring"))
                             for o in game.getObjects().values()))
        check_control(self.piece("start"), self.piece("startTitle"), "Start")
        check_control(self.piece("redraft"), self.piece("back"), "Redraft")
        self.assertFalse(any(o.getGMNotes() == "dz:swap:guide" for o in game.getObjects().values()))
        for i, faction in self.assignments.items():
            crest, base = self.piece(f"crest:{i}"), self.piece(f"base:{i}")
            self.assertTrue(crest.interactable and not crest.getLock())
            for medal in (crest, self.piece(f"target:{i}")):
                self.assertEqual(medal.data.Name, "Custom_Tile")
                self.assertEqual(medal.data.CustomImage.ImageURL, self.tokens[faction])
                self.assertEqual(medal.data.CustomImage.ImageURL, medal.data.CustomImage.ImageSecondaryURL)
            self.assertTrue(self.piece(f"name:{i}").data.Text.Text)
            self.assertAlmostEqual(crest.getRotation().z, 0)
            self.assertAlmostEqual(crest.getPosition().x, base.getPosition().x)
            self.assertAlmostEqual(crest.getPosition().z, base.getPosition().z)

    def test_sunbursts_flip_in_sequence_then_crests_travel(self):
        game = self.deal()
        self.assertFalse(self.paths())
        self.assert_locked(self.piece("start"), self.piece("redraft"), self.piece("crest:1"),
                           self.piece("seal:1"), self.piece("target:1"))
        for key in ("start", "startTitle", "redraft", "back"):
            self.assertLess(self.piece(key).getPosition().y, 0)
        status = self.piece("status").data.Text.Text
        game.press(self.piece("start"), "White")
        self.assertEqual(self.piece("status").data.Text.Text, status)
        for i, faction in self.assignments.items():
            face = self.piece(f"target:{i}")
            pos = face.getPosition()
            actual = pos.x, pos.z
            self.assertEqual(actual, self.origins[faction])
            self.assertFalse(self.piece(f"seat:{i}").data.Text.Text)
            self.assert_locked(face)
        game.flush(50)
        heights = []
        for i in self.assignments:
            seal = self.piece(f"seal:{i}")
            self.assert_locked(seal)
            self.assertLess(math.hypot(seal.getPosition().x, seal.getPosition().z), 0.001)
            heights.append(seal.getPosition().y)
            self.assertLess(self.piece(f"target:{i}").getPosition().y, 0)
        self.assertTrue(all(a - b > 0.25 for a, b in zip(heights, heights[1:])))
        self.assertEqual(self.picks(), self.assignments)
        game.flush(43)
        seal = self.piece("seal:1")
        self.assertEqual(seal.data.ChildObjects[1].CustomMesh.MeshURL, static_url("/obj/generic/sun.obj"))
        self.assertGreater(seal.getPosition().y, 1.1)
        self.assertGreater(seal.getRotation().z, 0)
        game.Player.Red.seated = True
        game.onPlayerChangeColor("Red")
        self.assertFalse(self.piece("start").interactable)
        game.flush(15)
        self.assertTrue(seal.isDestroyed())
        self.assertTrue(self.piece("targetName:1").data.Text.Text)
        self.assertEqual(len(self.paths()), 2)
        self.assertFalse(self.piece("targetName:2").data.Text.Text)
        self.assertFalse(self.piece("crest:2").data.Nickname)
        self.assertLess(self.piece("target:2").getPosition().y, 0)
        crest = self.piece("crest:1")
        game.onObjectRotate(crest, 180, 180, "White", 180, 0)
        self.assertFalse(any(p["ready"] for p in json.loads(game.onSave())["picks"]))
        game.flush(30)
        p = crest.getPosition()
        self.assertTrue(11.55 < math.hypot(p.x, p.z) < 31 and p.y > 2)
        self.assert_locked(crest, self.piece("target:1"))
        game.flush(160)
        self.check_landing()
        self.assertEqual(len(self.paths()), 12)
        second = self.piece("crest:2")
        name = second.data.Nickname
        game.dropOn(crest, second)
        game.rotate(self.piece("offer:1:2"), 0, True, "Red")
        self.assertEqual(self.piece("crest:1").data.Nickname, name)

    def test_bad_drop_locks_until_the_crest_is_home(self):
        game = self.deal()
        game.flush()
        crest = self.piece("crest:1")
        game.dropOn(crest, self.piece("start"), "White", 0)
        self.assert_locked(crest)
        game.flush(3)
        self.assert_locked(crest)
        game.onObjectRotate(crest, 180, 180, "White", 180, 0)
        self.assertFalse(any(p["ready"] for p in json.loads(game.onSave())["picks"]))
        game.flush()
        self.check_landing()

    def test_offer_approach_and_trade_lock_the_original_pieces(self):
        game = self.deal()
        game.flush()
        first, second = self.piece("crest:1"), self.piece("crest:2")
        target1, target2 = self.piece("target:1"), self.piece("target:2")
        game.dropOn(first, second, "White", 0)
        offer = self.piece("offer:1:2")
        self.assert_locked(offer, first)
        game.flush(3)
        self.assert_locked(offer, first)
        game.onObjectRotate(offer, 180, 180, "White", 180, 0)
        self.assertEqual(self.picks(), self.assignments)
        game.flush()
        self.assertTrue(offer.interactable and not offer.getLock())
        game.flip(offer, 0)
        self.assert_locked(first, second, target1, target2)
        self.assertTrue(offer.isDestroyed())
        game.flush()
        self.assert_locked(target1, target2)
        for key, medal in (("crest:1", second), ("crest:2", first), ("target:1", target2), ("target:2", target1)):
            self.assertEqual(self.piece(key).getGUID(), medal.getGUID())
        self.assignments[1], self.assignments[2] = self.assignments[2], self.assignments[1]
        self.check_landing()

    def test_reciprocal_drop_moves_each_crest_to_the_other_seat(self):
        game = self.deal()
        game.flush()
        first, second = self.piece("crest:1"), self.piece("crest:2")
        game.dropOn(first, second)
        game.dropOn(second, first, "White", 0)
        self.assert_locked(first, second)
        game.flush()
        self.assertEqual(self.piece("crest:1").getGUID(), second.getGUID())
        self.assignments[1], self.assignments[2] = self.assignments[2], self.assignments[1]
        self.check_landing()

    def test_recipient_can_drop_their_crest_on_the_incoming_offer(self):
        game = self.deal()
        game.flush()
        recipient, sender = self.piece("crest:1"), self.piece("crest:2")
        game.dropOn(sender, recipient)
        self.assertEqual(self.offers(), [(2, 1)])
        self.assertEqual(self.picks(), self.assignments)
        game.dropOn(recipient, self.piece("offer:2:1"))
        self.assertFalse(self.offers())
        self.assertEqual(self.piece("crest:2").getGUID(), recipient.getGUID())
        self.assignments[1], self.assignments[2] = self.assignments[2], self.assignments[1]
        self.check_landing()

    def test_another_player_can_accept_the_middle_offer_without_disturbing_other_trades(self):
        game = self.deal()
        game.flush()
        game.Player.Purple.seated = True
        game.onPlayerChangeColor("Purple")
        pending = [(2, 1), (3, 1), (4, 1), (3, 5), (5, 6)]
        for origin, target in pending:
            game.dropOn(self.piece(f"crest:{origin}"), self.piece(f"crest:{target}"))
        self.assertCountEqual(self.offers(), pending)
        unrelated = self.piece("offer:5:6")
        game.dropOn(self.piece("crest:1"), self.piece("offer:3:1"), "Purple")
        self.assertEqual(self.offers(), [(5, 6)])
        self.assertFalse(unrelated.isDestroyed())
        self.assignments[1], self.assignments[3] = self.assignments[3], self.assignments[1]
        self.check_landing()

    def test_another_player_can_complete_a_reciprocal_crest_drop(self):
        game = self.deal()
        game.flush()
        for color in ("Red", "Orange"):
            game.Player[color].seated = True
            game.onPlayerChangeColor(color)
        first, second = self.piece("crest:1"), self.piece("crest:2")
        game.dropOn(first, second, "White")
        self.assertEqual(self.offers(), [(1, 2)])
        game.dropOn(second, first, "Orange")
        self.assertFalse(self.offers())
        self.assignments[1], self.assignments[2] = self.assignments[2], self.assignments[1]
        self.check_landing()

    def test_overlapping_offers_do_not_pick_a_trade_by_arrival_order(self):
        game = self.deal()
        game.flush()
        recipient = self.piece("crest:1")
        for seat in (2, 3):
            game.dropOn(self.piece(f"crest:{seat}"), recipient)
        first, second = self.piece("offer:2:1"), self.piece("offer:3:1")
        p = second.getPosition()
        first.setPosition(self.lua.table(p.x, p.y + 0.3, p.z))
        game.dropOn(recipient, second)
        self.assertEqual(self.offers(), [(2, 1), (3, 1)])
        self.assertEqual(self.picks(), self.assignments)

        # A crest is an explicit choice even if a different offer covers it.
        sender = self.piece("crest:3")
        p = sender.getPosition()
        first.setPosition(self.lua.table(p.x, p.y + 0.3, p.z))
        game.dropOn(recipient, sender)
        self.assertFalse(self.offers())
        self.assignments[1], self.assignments[3] = self.assignments[3], self.assignments[1]
        self.check_landing()

    def test_ready_during_an_offer_cancels_the_flight(self):
        game = self.deal()
        game.flush()
        target = self.piece("crest:2")
        game.dropOn(self.piece("crest:1"), target, "White", 3)
        offer = self.piece("offer:1:2")
        self.assert_locked(offer)
        game.flip(target, 16)
        self.assertTrue(offer.isDestroyed())
        self.assert_locked(target)
        game.flush()
        self.assertFalse(json.loads(game.onSave())["offers"])
        self.check_landing()

    def test_second_offer_retargets_the_first_midflight(self):
        game = self.deal()
        game.flush()
        target = self.piece("crest:3")
        game.dropOn(self.piece("crest:1"), target, "White", 3)
        first = self.piece("offer:1:3")
        game.dropOn(self.piece("crest:2"), target, "White", 3)
        second = self.piece("offer:2:3")
        self.assert_locked(first, second)
        game.flush(3)
        self.assert_locked(first, second)
        game.flush()
        for piece in (first, second):
            self.assertTrue(piece.interactable and not piece.getLock())
        p, q = first.getPosition(), second.getPosition()
        self.assertAlmostEqual(math.hypot(p.x - q.x, p.z - q.z), 3.48)
        self.assertAlmostEqual(first.getScale().x, 1.54)
        self.assertEqual(len(self.paths()), 15)  # Only three seats have live offers.
        game.dropOn(self.piece("crest:4"), target)
        self.assertFalse(first.isDestroyed())
        self.assertLess(first.getScale().x, 1.54)
        game.turn(self.piece("offer:4:3"), 15)
        self.assertAlmostEqual(first.getScale().x, 1.54)
        game.flip(target)
        self.assertEqual(len(self.paths()), 12)

    def trade_tokens(self, game):
        tokens = []
        for piece in game.getObjects().values():
            tag = piece.getGMNotes()
            if tag.startswith(("dz:swap:offer:", "dz:swap:target:", "dz:swap:crest:")):
                p = piece.getPosition()
                tokens.append((p.x, p.z, piece.getScale().x, tag))
        return tokens

    def assert_path_clear(self, line, tokens):
        a, b = line.points[1], line.points[2]
        dx, dz = b[1] - a[1], b[3] - a[3]
        length = math.hypot(dx, dz)
        self.assertGreater(length, 4)
        for x, z, radius, tag in tokens:
            t = ((x - a[1]) * dx + (z - a[3]) * dz) / length**2
            t = max(0, min(1, t))
            gap = math.hypot(x - a[1] - t*dx, z - a[3] - t*dz) - radius
            self.assertGreater(gap, line.thickness / 2, tag)

    def test_paths_clear_all_crests_and_offers_for_every_table_size(self):
        for count in range(2, 17):
            with self.subTest(count=count):
                game = self.deal(count)
                game.flush()
                target = self.piece(f"crest:{count}")
                for seat in range(1, count):
                    game.dropOn(self.piece(f"crest:{seat}"), target)
                paths = self.paths()
                self.assertEqual(len(paths), 3 * count)
                tokens = self.trade_tokens(game)
                self.assertEqual(len(tokens), 3 * count - 1)
                for line in paths:
                    self.assert_path_clear(line, tokens)

    def test_redraft_requires_two_clicks_and_removes_the_trade_paths(self):
        game = self.deal()
        game.flush()
        lines = self.piece("lines")
        self.assertFalse(game.press(self.piece("redraft"), "White", self.piece("crest:1")))
        click_control(game, "dz:swap:redraft")
        self.assertEqual(self.picks(), self.assignments)
        self.assertIn("Redraft again", self.piece("status").data.Text.Text)
        click_control(game, "dz:swap:redraft")
        self.assertTrue(lines.isDestroyed())
        self.assertEqual(json.loads(game.onSave())["stage"], "draft")

    def test_last_ready_flip_auto_starts_unless_a_crest_reopens_trading(self):
        game = self.deal(2)
        game.flush()
        game.flip(self.piece("crest:1"))
        game.flip(self.piece("crest:2"), 30)
        self.assertEqual(json.loads(game.onSave())["stage"], "swap")
        game.flip(self.piece("crest:1"))
        self.assertEqual(json.loads(game.onSave())["stage"], "swap")
        game.flip(self.piece("crest:1"))
        game.find("dz:map")

    def test_setup_hides_trade_controls_until_a_seat_change_cancels_the_build(self):
        game = self.deal(2)
        game.flush()
        game.flip(self.piece("crest:1"))
        game.flip(self.piece("crest:2"), 15)
        self.assertIn("reopen", self.piece("help").data.Text.Text)
        get, requests = game.WebRequest.get, []
        game.WebRequest.get = lambda url, callback: requests.append((url, callback))
        start_trade(game, duration=12)
        self.assertTrue(requests)

        def check_paused():
            self.assertIs(self.piece("crest:1").tooltip, False)
            for key in ("start", "startTitle", "redraft", "back"):
                self.assert_locked(self.piece(key))
                self.assertLess(self.piece(key).getPosition().y, 0)
            for key in ("how", "reply", "help", "status"):
                self.assertFalse(self.piece(key).data.Text.Text)

        check_paused()
        self.piece("start").destruct()
        game.flush(4)
        check_paused()
        game.Player.Red.seated = True
        game.onPlayerChangeColor("Red")
        for url, callback in requests:
            get(url, callback)
        game.flush()
        self.check_landing()
        self.assertTrue(self.piece("crest:1").tooltip)
        self.assertIn("1 of 2 ready", self.piece("help").data.Text.Text)
        self.assertIn("Red", self.piece("status").data.Text.Text)

    def test_ready_survives_a_repaired_control_or_an_early_click_with_a_crest_held(self):
        for action in ("repair", "holding"):
            with self.subTest(action=action):
                game = self.deal(2)
                game.flush()
                game.flip(self.piece("crest:1"))
                game.flip(self.piece("crest:2"), 15)
                if action == "repair":
                    self.piece("start").destruct()
                else:
                    crest = self.piece("crest:1")
                    crest.held_by_color = "White"
                    start_trade(game, duration=80)
                    self.assertEqual(json.loads(game.onSave())["stage"], "swap")
                    crest.held_by_color = None
                game.flush()
                game.find("dz:map")

    def test_start_play_removes_trade_paths_and_keeps_seat_inlays(self):
        game = self.deal(2)
        game.flush()
        lines = self.piece("lines")
        game.flip(self.piece("crest:1"))
        game.flip(self.piece("crest:2"), 20)
        self.assertFalse(self.piece("reply").data.Text.Text)
        start_trade(game)
        self.assertTrue(lines.isDestroyed())
        self.assertEqual(sum(o.getGMNotes().startswith("dz:inlay:") and o.getGMNotes() != "dz:inlay:rim"
                             for o in game.getObjects().values()), 2)

    def test_sixteen_seats_finish_within_five_seconds_at_thirty_fps(self):
        game = self.deal(16, 30)
        game.flush(150)
        self.check_landing()

    def test_deal_reuses_single_face_medals_and_locks_in_multi_state_variants(self):
        game = self.deal(16)
        game.flush()
        for seat, faction in self.assignments.items():
            guid, radius, lines = self.drafts[faction]
            self.assertGreater(lines, 0)
            crest = self.piece(f"crest:{seat}")
            if faction == "a" * 32:
                self.assertNotEqual(crest.getGUID(), guid)
            else:
                self.assertEqual(crest.getGUID(), guid)
            self.assertEqual(crest.getStateId(), -1)
            self.assertEqual(len(crest.getVectorLines()), 0)
            scale = crest.getScale()
            self.assertGreater(scale.x, radius)
            self.assertAlmostEqual(scale.x, 2.05)
            self.assertEqual(scale.z, scale.x)
            self.assertEqual(scale.y, 1)

    def test_loading_during_the_deal_skips_the_reveal(self):
        game = self.deal()
        game.flush(81)
        saved = game.onSave()
        game.discardCallbacks()
        self.lua.execute(self.save["LuaScript"])
        game.onLoad(saved)
        game.flush(8)
        self.check_landing()

    def test_missing_tile_cancels_the_old_callbacks(self):
        game = self.deal()
        game.flush(76)
        self.piece("crest:1").destruct()
        game.flush(3)
        self.check_landing()
        game.flush()
        self.check_landing()


if __name__ == "__main__":
    unittest.main()
