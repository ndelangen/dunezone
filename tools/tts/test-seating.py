"""Exercise TTS color changes against the compiled deal, trades, hands and saves."""

import json
import unittest

from lupa.lua52 import LuaRuntime

from compiled_table import fresh_save
from test import TABLE, pick_factions, responses, start_draft, start_trade, to_python


COLORS = "White Red Orange Green Blue Purple Yellow Teal Brown Pink Navy Pine Mint Tan Sky Plum".split()
RGB = "ffffff da1918 f4641d 31b32b 1f87ff a020f0 e7e52c 21b19b 713b17 f570ce 1f3a8b 036f4f b4fdc0 cdab80 4bd2ff 995380".split()
PLAYERS = """
messages, attempts, refuse, deferred, delay = {}, {}, {}, {}, 0
function printToAll(text) messages[#messages+1] = text end
function stringColorToRGB(color)
    local hex = assert(palette[color])
    return {r=tonumber(hex:sub(1,2),16)/255, g=tonumber(hex:sub(3,4),16)/255, b=tonumber(hex:sub(5,6),16)/255}
end
function hand(color)
    for _, o in ipairs(Hands.getHands()) do
        if o.data.FogColor == color then return o end
    end
end
for color in pairs(palette) do
    local p = Player[color]
    p.getHandCount = function() return hand(color) and 1 or 0 end
    p.getHandObjects = function() return hand(color).cards or {} end
    p.setHandTransform = function(t)
        hand(color).setPosition({t.position.x, t.position.y, t.position.z})
    end
    p.lookAt = function() assert(p.host) end
    p.changeColor = function(destination)
        local target = Player[destination]
        attempts[#attempts+1] = {color, destination}
        assert(p.seated and hand(color) and hand(destination) and not target.seated)
        local result = refuse[#attempts]
        if result == "error" then error("TTS denied a color switch") end
        if result == true then return false end
        local function change()
            p.seated, target.seated = false, true
            target.steam_id, p.steam_id = p.steam_id, nil
            target.host, p.host = p.host, false
            if saveDuringMove then inFlight = onSave() end
            if not silent then onPlayerChangeColor(destination) end
        end
        if result == "pending" then deferred[#attempts] = change
        elseif delay == 0 then change() else Wait.frames(change, delay) end
        return true
    end
end
Player.Grey = {seated=false, steam_id="spectator"}
Player.Black = {seated=true, steam_id="gm"}
"""


class SeatingTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.save = fresh_save()

    def set_preferences(self, rows, preferences):
        rows[2:] = []
        for i, choice in enumerate(preferences):
            if i >= len(rows):
                key = chr(ord("a") + i)
                rows.append(dict(rows[0], id=key*32, name=key, slug=key, familyId=key))
            rows[i].update(choice if isinstance(choice, dict) else dict(preferredColors=[choice]))

    def table(self, preferences, occupied=None, delay=0):
        lua = self.lua = LuaRuntime()
        game = self.game = lua.globals()
        fixtures = responses()
        rows = fixtures["rulesets/r"]["factions"]
        self.set_preferences(rows, preferences)
        game.fetch = lambda key: json.dumps(fixtures[key])
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        game.palette = lua.table_from(dict(zip(COLORS, RGB)))
        lua.execute(TABLE + PLAYERS)
        self.occupied = len(rows) if occupied is None else occupied
        for i, color in enumerate(COLORS):
            player = game.Player[color]
            player.seated = i < self.occupied
            player.steam_id = f"private-{i}" if player.seated else None
        game.delay = delay
        for data in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from(dict(data=data), recursive=True))
        return game

    def draft(self, preferences, occupied=None, delay=0):
        game = self.table(preferences, occupied, delay)
        self.load(dict(stage="draft", count=len(preferences), rule="kiss"))
        self.positions = [game.hand(color).getPosition() for color in COLORS[:len(preferences)]]
        return game

    def deal(self, preferences, occupied=None, delay=0, finish=True):
        game = self.draft(preferences, occupied, delay)
        pick_factions(game, len(self.positions))
        start_draft(game, duration=None if finish else 0)
        return game

    def deal_reversed(self, colors, occupied):
        # Draw from the end so a player must switch even if the random
        # deal would have matched each faction to its preferred color.
        game = self.draft(colors, occupied)
        pick_factions(game, len(colors))
        random = game.math.random
        game.math.random = lambda count: count
        start_draft(game, duration=0)
        game.math.random = random
        return game

    def load(self, saved=None):
        self.game.discardCallbacks()
        self.lua.execute(self.save["LuaScript"])
        self.game.onLoad(json.dumps(saved) if saved is not None else "")
        self.game.flush()

    def state(self):
        saved = self.game.onSave()
        self.assertNotIn("private-", saved)
        return json.loads(saved)

    def check_players(self):
        game = self.game
        colors = self.state()["seats"]
        self.assertEqual(len(set(colors)), len(self.positions))
        self.assertEqual(len(game.Hands.getHands()), len(colors))
        for i, color in enumerate(colors):
            expected = f"private-{i}" if i < self.occupied else None
            self.assertEqual(game.Player[color].steam_id, expected)
            self.assertEqual(game.Player[color].host, i == 0 and self.occupied > 0)
            position = game.hand(color).getPosition()
            self.assertAlmostEqual(position.x, self.positions[i].x)
            self.assertAlmostEqual(position.z, self.positions[i].z)
        self.assertEqual(game.Player.Grey.steam_id, "spectator")
        self.assertEqual(game.Player.Black.steam_id, "gm")
        return colors

    def by_faction(self):
        colors = self.check_players()
        return {p["id"][0]: colors[p["seat"]-1] for p in self.state()["picks"]}

    def trade(self, finish=True):
        game = self.game
        source, recipient = self.state()["seats"][:2]
        game.dropOn(game.find("dz:swap:crest:1"), game.find("dz:swap:crest:2"), source)
        offer = game.find("dz:swap:offer:1:2")
        game.rotate(offer, 0, True, recipient, None if finish else 0)
        self.assertTrue(offer.isDestroyed())

    def test_fresh_load_seats_green_and_teal_before_the_first_resize(self):
        game = self.table([{}, {}], occupied=0)
        game.Player.White.host = False
        game.Player.Green.host = True
        game.Player.Green.seated = game.Player.Teal.seated = True
        self.load()
        self.assertEqual(self.state()["seats"], COLORS[:5] + ["Teal"])
        self.assertEqual(len(game.Hands.getHands()), 6)
        hands = {color: game.hand(color).getGUID() for color in ("Green", "Teal")}
        game.rotate(game.find("KISS"), 0, True, "Green")
        game.onObjectNumberTyped(game.find("dz:draft:count"), "Teal", 2)
        game.flush()
        self.assertEqual(self.state()["seats"], ["Green", "Teal"])
        for color, guid in hands.items():
            self.assertEqual(game.hand(color).getGUID(), guid)
        self.assertEqual(len(game.attempts), 0)

    def test_fresh_load_grows_for_players_but_skips_spectators_and_the_game_master(self):
        game = self.table([{}, {}], occupied=0)
        seated = COLORS[8:]
        for color in seated + ["Grey", "Black"]:
            game.Player[color].seated = True
        self.load()
        self.assertEqual(self.state()["seats"], seated)
        self.assertCountEqual([hand.data.FogColor for hand in game.Hands.getHands().values()], seated)

    def test_saved_seats_keep_their_order_even_if_other_colors_are_occupied(self):
        self.table([{}, {}], occupied=3)
        self.load(dict(stage="draft", rule="kiss", count=2, seats=["Teal", "Green"]))
        self.assertEqual(self.state()["seats"], ["Teal", "Green"])
        self.load(dict(stage="draft", rule="kiss", count=2))
        self.assertEqual(self.state()["seats"], COLORS[:2])

    def five_seats_with_green_and_blue(self):
        game = self.draft([{} for _ in range(5)], occupied=0)
        game.Player.White.host = False
        game.Player.Green.host = True
        game.Player.Green.seated = game.Player.Blue.seated = True
        return game

    def test_turning_or_typing_two_keeps_green_and_blue_and_their_hands(self):
        for action in ("Q", "type"):
            with self.subTest(action=action):
                game = self.five_seats_with_green_and_blue()
                hands = {color: game.hand(color).getGUID() for color in ("Green", "Blue")}
                if action == "Q":
                    for count in (4, 3, 2):
                        game.turn(game.find("dz:draft:count"), -15, "Blue")
                        self.assertEqual(self.state()["count"], count)
                else:
                    game.onObjectNumberTyped(game.find("dz:draft:count"), "Green", 2)
                    game.flush()
                self.assertEqual(self.state()["seats"], ["Green", "Blue"])
                self.assertEqual(len(game.Hands.getHands()), 2)
                for color, guid in hands.items():
                    self.assertTrue(game.Player[color].seated)
                    self.assertEqual(game.hand(color).getGUID(), guid)

                game.turn(game.find("dz:draft:count"), 15, "Blue")
                seats = self.state()["seats"]
                self.assertEqual(seats[:2], ["Green", "Blue"])
                self.assertEqual(len(set(seats)), 3)
                self.assertEqual(len(game.Hands.getHands()), 3)
                self.assertEqual(len(game.attempts), 0)

    def test_too_few_seats_for_players_and_cards_leaves_the_draft_intact(self):
        game = self.five_seats_with_green_and_blue()
        data = self.lua.table(Name="CardCustom", Transform=self.lua.table())
        card = game.spawnObjectData(self.lua.table(data=data))
        game.hand("Orange").cards = self.lua.table_from([card])
        before = self.state()
        game.onObjectNumberTyped(game.find("dz:draft:count"), "Blue", 2)
        game.flush()
        self.assertEqual(self.state(), before)
        self.assertEqual(len(game.Hands.getHands()), 5)
        game.onObjectNumberTyped(game.find("dz:draft:count"), "Blue", 3)
        game.flush()
        self.assertEqual(self.state()["seats"], ["Orange", "Green", "Blue"])
        self.assertEqual(game.hand("Orange").cards[1].getGUID(), card.getGUID())

    def test_flip_accepts_the_offer_regardless_of_the_active_color(self):
        for actor in ("White", "Red", "Orange"):
            with self.subTest(actor=actor):
                game = self.deal([{}, {}, {}])
                game.Turns = self.lua.table(enable=True, turn_color=actor)
                source, recipient = (game.find(f"dz:swap:crest:{i}") for i in (1, 2))
                game.dropOn(source, recipient, "White")
                offer = game.find("dz:swap:offer:1:2")
                game.rotate(offer, 0, True, actor)
                self.assertTrue(offer.isDestroyed())
                self.assertFalse(self.state()["offers"])
                self.assertEqual(game.find("dz:swap:crest:2").getGUID(), source.getGUID())
                self.assertEqual(game.find("dz:swap:crest:1").getGUID(), recipient.getGUID())
                self.assertEqual(game.Turns.turn_color, actor)
                self.check_players()

    def test_one_player_can_ready_both_occupied_crests_and_either_can_start(self):
        for helper, starter in (("White", "Red"), ("Red", "White")):
            with self.subTest(helper=helper, starter=starter):
                game = self.deal([{}, {}])
                game.Turns = self.lua.table(enable=True, turn_color=helper)
                for seat in (1, 2):
                    game.rotate(game.find(f"dz:swap:crest:{seat}"), 0, True, helper, 24)
                self.assertTrue(all(p["ready"] for p in self.state()["picks"]))
                start_trade(game, starter)
                self.assertIn("map", self.state())
                self.assertEqual(sum(o.getGMNotes() == "dz:map" for o in game.getObjects().values()), 1)

    def test_start_names_the_last_unready_seat_and_keeps_the_count(self):
        game = self.deal([{}, {}])
        game.flip(game.find("dz:swap:crest:1"))
        start_trade(game, "Red")
        self.assertEqual(self.state()["stage"], "swap")
        self.assertIn("Red", game.find("dz:swap:status").data.Text.Text)
        self.assertIn("1 of 2 ready", game.find("dz:swap:help").data.Text.Text)

    def test_hotseat_focus_preserves_anonymous_occupants_ready_crests(self):
        game = self.deal([{}, {}])
        for seat, color in enumerate(("White", "Red"), 1):
            game.Player[color].steam_id = None
            game.onPlayerChangeColor(color)
            game.rotate(game.find(f"dz:swap:crest:{seat}"), 0, True, color, 24)
            game.onPlayerChangeColor(color)
            game.flush(12)
        self.assertTrue(all(p["ready"] for p in self.state()["picks"]))
        game.Player.Red.seated = False
        game.onPlayerChangeColor("Grey")
        game.flush()
        self.assertEqual({p["seat"] for p in self.state()["picks"] if p["ready"]}, {1})

    def test_another_player_can_offer_or_cancel_for_two_occupied_seats(self):
        game = self.deal([{}, {}, {}])
        game.dropOn(game.find("dz:swap:crest:1"), game.find("dz:swap:crest:2"), "Orange")
        self.assertEqual(len(self.state()["offers"]), 1)
        game.turn(game.find("dz:swap:offer:1:2"), 15, "Orange")
        self.assertFalse(self.state()["offers"])

    def test_contested_first_choice_uses_authored_alternative(self):
        self.deal([dict(preferredColors=["Green", "Teal"], color="#da1918"), "Green", "Navy"])
        self.assertEqual(self.by_faction(), {"a": "Teal", "b": "Green", "c": "Navy"})

    def test_homebrew_theme_uses_nearest_free_color(self):
        self.deal([dict(preferredColors=["Black", "Grey"], color="#10886A"), "Pine", dict(color="#4cd2ff")])
        self.assertEqual(self.by_faction(), {"a": "Teal", "b": "Pine", "c": "Sky"})

    def test_legacy_rows_keep_current_colors(self):
        game = self.deal([{}, {}])
        self.assertEqual(self.check_players(), COLORS[:2])
        self.assertEqual(len(game.attempts), 0)

    def test_deal_and_trade_keep_players_in_their_chairs(self):
        game = self.deal(["Plum", "Sky", "Tan"], delay=2)
        before = self.check_players()
        game.rotate(game.find("dz:swap:crest:3"), 0, True, before[2])
        self.trade()
        self.assertEqual(self.check_players(), [before[1], before[0], before[2]])
        self.assertEqual({p["seat"] for p in self.state()["picks"] if p["ready"]}, {3})
        self.assertEqual(self.by_faction(), {"a": "Plum", "b": "Sky", "c": "Tan"})
        self.assertEqual(len(game.attempts), 6)

    def test_slow_roster_updates_keep_the_deal_and_trade_in_sync(self):
        for silent in (False, True):
            with self.subTest(silent=silent):
                game = self.deal(["Plum", "Sky"], delay=90, finish=False)
                game.silent = silent
                game.flush(50)
                self.assertEqual(len(game.attempts), 1)
                self.assertIsNotNone(game.hand(game.attempts[1][2]))
                self.assertTrue(game.find("dz:swap:crest:1").getLock())
                game.flush()
                before = self.check_players()
                self.assertEqual(self.by_faction(), {"a": "Plum", "b": "Sky"})
                self.trade(finish=False)
                game.flush(50)
                self.assertFalse(game.find("dz:swap:help").data.Text.Text)
                for key in ("start", "redraft"):
                    self.assertFalse(game.find(f"dz:swap:{key}").interactable, key)
                game.flush()
                for key in ("start", "redraft"):
                    self.assertTrue(game.find(f"dz:swap:{key}").interactable, key)
                self.assertEqual(self.check_players(), before[::-1])
                self.assertEqual(len(game.attempts), 5)
                self.assertFalse(len(game.messages))

    def test_late_arrival_after_timeout_reclaims_only_the_original_chair(self):
        game = self.deal(["Plum", "Sky"], finish=False)
        game.refuse[1] = "pending"
        game.flush()
        self.assertEqual(self.check_players(), COLORS[:2])
        self.assertFalse(game.find("dz:swap:crest:1").getLock())
        self.assertIn("switch", game.messages[len(game.messages)])
        destination = game.attempts[1][2]
        game.deferred[1]()
        game.flush()
        self.assertEqual(self.check_players(), [destination, "Red"])
        self.assertEqual(game.find("dz:swap:seat:1").data.Text.Text, destination)
        self.assertEqual(len(game.attempts), 1)
        game.rotate(game.find("dz:swap:crest:1"), 0, True, destination)
        self.assertEqual({p["seat"] for p in self.state()["picks"] if p["ready"]}, {1})

    def test_late_arrival_cancels_setup_with_old_colors_and_allows_restart(self):
        game = self.deal(["Plum", "Sky"], finish=False)
        game.refuse[1] = "pending"
        game.flush()
        for i, color in enumerate(self.check_players(), 1):
            game.rotate(game.find(f"dz:swap:crest:{i}"), 0, True, color)
        # Automatic setup stops at the pending color change.
        self.assertEqual(self.state()["stage"], "swap")
        start_trade(game, duration=0)
        for _ in range(10):
            game.flush(1)
            maps = [o for o in game.getObjects().values() if o.getGMNotes() == "dz:map"]
            if maps:
                break
        self.assertEqual(len(maps), 1)
        game.deferred[1]()
        game.flush()
        self.assertTrue(maps[0].isDestroyed())
        self.assertEqual(self.state()["stage"], "swap")
        colors = self.check_players()
        start_trade(game, colors[0])
        self.assertIn("map", self.state())
        private = {o.data.FogColor for o in game.getObjects().values() if o.getGMNotes() == "dz:private"}
        self.assertEqual(private, set(colors))

    def test_manual_start_waits_for_guest_or_explicit_confirmation(self):
        for arrives in (False, True):
            with self.subTest(arrives=arrives):
                game = self.deal(["Plum", "Sky"], finish=False)
                game.refuse[2] = "pending"
                game.flush()
                colors = self.check_players()
                destination = game.attempts[2][2]
                for i, color in enumerate(colors, 1):
                    game.rotate(game.find(f"dz:swap:crest:{i}"), 0, True, color, 24)
                start_trade(game, colors[0], 24)
                self.assertIn("Red", game.find("dz:swap:help").data.Text.Text)
                self.assertIn(destination, game.find("dz:swap:help").data.Text.Text)
                start_trade(game, colors[0])
                self.assertEqual(self.state()["stage"], "swap")
                self.assertIn("keep Red", game.find("dz:swap:status").data.Text.Text)
                if arrives:
                    game.deferred[2]()
                    game.flush()
                    colors[1] = destination
                    self.assertEqual(self.check_players(), colors)
                    self.assertNotIn("keep Red", game.find("dz:swap:status").data.Text.Text)
                start_trade(game, colors[1])
                self.assertIn("map", self.state())
                private = {o.data.FogColor for o in game.getObjects().values() if o.getGMNotes() == "dz:private"}
                self.assertEqual(private, set(colors))

    def test_trade_keeps_the_pending_color_guard_until_arrival_or_override(self):
        for arrives, repair in ((False, False), (True, False), (True, True)):
            with self.subTest(arrives=arrives, repair=repair):
                game = self.deal(["Plum", "Sky"], finish=False)
                game.refuse[1], game.refuse[2] = "pending", True
                game.flush()
                before = self.by_faction()
                self.trade()
                if repair:
                    game.find("dz:swap:crest:1").destruct()
                    game.flush()
                traded = self.by_faction()
                self.assertEqual(traded, {"a": before["b"], "b": before["a"]})
                colors = self.check_players()
                self.assertEqual(colors, COLORS[:2])
                for i, color in enumerate(colors, 1):
                    game.rotate(game.find(f"dz:swap:crest:{i}"), 0, True, color)
                self.assertEqual(self.state()["stage"], "swap")
                self.assertIn("keep White", game.find("dz:swap:status").data.Text.Text)
                self.assertFalse(any(o.getGMNotes() == "dz:private" for o in game.getObjects().values()))
                self.assertEqual(len(game.attempts), 1)
                if arrives:
                    game.deferred[1]()
                    game.flush()
                    colors[0] = game.attempts[1][2]
                    self.assertEqual(self.check_players(), colors)
                    self.assertNotIn("keep White", game.find("dz:swap:status").data.Text.Text)
                start_trade(game, colors[0])
                self.assertIn("map", self.state())
                private = {o.data.FogColor for o in game.getObjects().values() if o.getGMNotes() == "dz:private"}
                self.assertEqual(private, set(colors))

    def test_redraft_keeps_the_pending_color_guard_for_the_next_deal(self):
        game = self.deal(["Plum", "Sky"], finish=False)
        game.refuse[1] = "pending"
        game.flush()
        destination = game.attempts[1][2]
        for _ in range(2):
            game.flip(game.find("dz:swap:redraft"))
        self.assertEqual(self.state()["stage"], "draft")
        start_draft(game)
        self.assertEqual(len(game.attempts), 1)
        for i, color in enumerate(self.check_players(), 1):
            game.rotate(game.find(f"dz:swap:crest:{i}"), 0, True, color)
        self.assertEqual(self.state()["stage"], "swap")
        self.assertIn("keep White", game.find("dz:swap:status").data.Text.Text)
        game.deferred[1]()
        game.flush()
        self.assertEqual(self.check_players(), [destination, "Red"])
        start_trade(game, destination)
        self.assertIn("map", self.state())
        private = {o.data.FogColor for o in game.getObjects().values() if o.getGMNotes() == "dz:private"}
        self.assertEqual(private, {destination, "Red"})

    def test_seat_changes_during_repair_clear_consent_before_refresh(self):
        for part in ("rim", "base", "state"):
            with self.subTest(part=part):
                game = self.deal([{}, {}])
                game.flip(game.find("dz:swap:crest:1"))
                game.find(f"dz:swap:{part}:1").destruct()
                game.Player.White.seated = False
                game.onPlayerChangeColor("Grey")
                game.flush()
                self.assertFalse(any(p["ready"] for p in self.state()["picks"]))
                self.assertEqual(game.find("dz:swap:seat:1").data.Text.Text, "White")
                self.assertTrue(game.find(f"dz:swap:{part}:1"))

    def test_late_color_cannot_claim_a_replacement_or_anonymous_guest(self):
        for player_id in ("new-guest", None):
            with self.subTest(player_id=player_id):
                game = self.deal(["Plum", "Sky"], finish=False)
                game.refuse[2] = "pending"
                if player_id is None:
                    game.Player.Red.steam_id = None
                game.flush()
                before = self.state()["seats"]
                game.Player.Red.steam_id = player_id
                game.deferred[2]()
                game.flush()
                self.assertEqual(self.state()["seats"], before)
                self.assertEqual(len(game.attempts), 2)

    def test_delayed_second_leg_does_not_race_a_rollback(self):
        game = self.deal(["Plum", "Sky"])
        before = self.check_players()
        game.refuse[4] = "pending"
        self.trade()
        self.assertEqual(len(game.attempts), 4)
        self.check_players()
        game.deferred[4]()
        game.flush()
        colors = self.check_players()
        self.assertEqual(colors[1], before[0])
        self.assertEqual(len(game.attempts), 4)

    def test_stale_color_handle_does_not_move_its_new_holder(self):
        game = self.deal(["Plum", "Sky"], finish=False)
        game.Player.White.color = "Red"
        game.flush()
        self.assertEqual(len(game.attempts), 0)
        self.assertEqual(self.check_players(), COLORS[:2])

    def test_refused_cycle_rolls_back_without_undoing_the_trade(self):
        game = self.deal(["Plum", "Sky"])
        before = self.check_players()
        original = self.by_faction()
        game.refuse[len(game.attempts)+2] = True
        self.trade()
        self.assertEqual(self.check_players(), before)
        self.assertNotEqual(self.by_faction(), original)
        self.assertIn("switch", game.messages[len(game.messages)])

    def test_exception_after_a_slow_move_reverses_the_verified_move_only(self):
        game = self.deal(["Plum", "Sky"])
        before = self.check_players()
        game.delay = 45
        game.refuse[4] = "error"
        self.trade()
        self.assertEqual(self.check_players(), before)
        self.assertEqual(len(game.attempts), 5)

    def test_refused_rollback_retains_control_of_original_chairs(self):
        game = self.deal(["Plum", "Sky"])
        count = len(game.attempts)
        game.refuse[count+2] = game.refuse[count+3] = True
        self.trade()
        self.check_players()
        self.assertEqual(len(game.attempts), count+3)

    def test_full_table_never_uses_spectator_or_game_master_as_a_spare(self):
        game = self.deal_reversed(COLORS, occupied=16)
        game.flush()
        self.assertEqual(self.check_players(), COLORS)
        self.assertEqual(len(game.attempts), 0)
        self.assertIn("16", game.messages[len(game.messages)])

    def test_vacant_chair_can_break_cycles_at_sixteen_seats(self):
        self.deal_reversed(COLORS, occupied=15).flush()
        self.assertEqual(self.by_faction(), dict(zip("abcdefghijklmnop", COLORS)))

    def test_existing_hand_contents_block_a_color_change(self):
        game = self.deal(["Plum", "Sky"], finish=False)
        game.hand("White").cards = self.lua.table_from(["card"])
        game.flush()
        self.assertEqual(self.check_players(), COLORS[:2])
        self.assertIn("hands", game.messages[len(game.messages)])

    def test_cards_added_during_a_move_stay_at_their_chair(self):
        for late in (False, True):
            with self.subTest(late=late):
                game = self.deal_reversed(["White", "Red"], occupied=1)
                game.refuse[1] = "pending"
                game.flush(None if late else 10)
                self.assertEqual(game.attempts[1][2], "Red")
                hand = game.hand("Red")
                hand.cards = self.lua.table_from(["card"])
                game.deferred[1]()
                game.flush()
                self.assertEqual(self.state()["seats"], COLORS[:2])
                self.assertEqual(game.hand("Red").getGUID(), hand.getGUID())
                self.assertAlmostEqual(hand.getPosition().z, self.positions[1].z)

    def test_late_notification_before_departure_waits_for_the_roster(self):
        for late in (False, True):
            with self.subTest(late=late):
                game = self.deal(["Plum", "Sky"], finish=False)
                game.refuse[1] = "pending"
                game.flush(None if late else 10)
                destination = game.attempts[1][2]
                target = game.Player[destination]
                target.steam_id = game.Player.White.steam_id
                target.seated, target.host = True, True
                game.onPlayerChangeColor(destination)
                if not late:
                    game.flush()
                self.assertEqual(self.state()["seats"], COLORS[:2])
                game.silent = True
                game.deferred[1]()
                game.flush()
                self.assertEqual(self.check_players(), [destination, "Red"])

    def test_departure_before_arrival_keeps_the_pending_chair(self):
        for late in (False, True):
            with self.subTest(late=late):
                game = self.deal(["Plum", "Sky"], finish=False)
                game.refuse[1] = "pending"
                game.flush(None if late else 10)
                destination = game.attempts[1][2]
                game.Player.White.seated = False
                game.onPlayerChangeColor(destination)
                if not late:
                    game.flush()
                self.assertEqual(self.state()["seats"], COLORS[:2])
                game.silent = True
                game.deferred[1]()
                game.flush()
                self.assertEqual(self.check_players(), [destination, "Red"])
                self.assertEqual(game.find("dz:swap:seat:1").data.Text.Text, destination)

    def test_conflicting_occupant_during_vacancy_retires_the_move(self):
        for at_destination in (False, True):
            with self.subTest(at_destination=at_destination):
                game = self.deal(["Plum", "Sky"], finish=False)
                game.refuse[1] = "pending"
                game.flush()
                destination = game.attempts[1][2]
                guest_color = destination if at_destination else "White"
                game.Player.White.seated = False
                game.onPlayerChangeColor("Grey")
                guest = game.Player[guest_color]
                guest.seated, guest.steam_id = True, "other-guest"
                game.onPlayerChangeColor(guest_color)
                guest.seated, guest.steam_id = False, None
                game.Player.White.steam_id = "private-0"
                game.deferred[1]()
                game.flush()
                self.assertEqual(self.state()["seats"], COLORS[:2])

    def test_late_join_between_hand_creation_and_color_move_is_left_in_place(self):
        game = self.deal(["Plum", "Sky"], occupied=1, finish=False)
        game.flush(2)
        game.Player.Red.seated, game.Player.Red.steam_id = True, "private-1"
        self.occupied = 2
        game.onPlayerChangeColor("Red")
        game.flush()
        self.assertEqual(self.check_players(), COLORS[:2])
        self.assertEqual(len(game.attempts), 0)

    def test_anonymous_guest_replacement_during_trade_clears_consent(self):
        game = self.deal(["Plum", "Sky", "Tan"])
        third = self.state()["seats"][2]
        game.Player[third].steam_id = None
        game.onPlayerChangeColor(third)
        game.rotate(game.find("dz:swap:crest:3"), 0, True, third)
        self.assertTrue(any(p["ready"] for p in self.state()["picks"]))
        self.trade(finish=False)
        game.onPlayerDisconnect(game.Player[third])
        game.onPlayerChangeColor(third)
        game.flush()
        self.assertFalse(any(p["ready"] for p in self.state()["picks"]))

    def test_unseated_host_keeps_proxy_rights_without_being_moved(self):
        game = self.deal(["Plum", "Sky"], occupied=0, finish=False)
        game.Player.White.host, game.Player.Grey.host = False, True
        game.onPlayerChangeColor("Grey")
        game.flush()
        self.assertCountEqual(self.check_players(), ["Plum", "Sky"])
        game.rotate(game.find("dz:swap:crest:1"), 0, True, "Grey")
        self.assertEqual({p["seat"] for p in self.state()["picks"] if p["ready"]}, {1})
        self.assertEqual(len(game.attempts), 0)

    def test_save_before_the_first_color_event_preserves_physical_chairs(self):
        game = self.deal(["Plum", "Sky"], delay=1)
        game.saveDuringMove = True
        self.trade(finish=False)
        game.flush(3)
        self.assertNotIn("private-", game.inFlight)
        self.load(json.loads(game.inFlight))
        self.check_players()

    def test_vacant_prediction_seat_does_not_interrupt_setup(self):
        game = self.deal(["Blue", "Red"], occupied=0)
        game.Player.Grey.host = True
        game.printToColor = lambda *args: self.fail("Sent a private message to an empty seat")
        for i in (1, 2):
            game.rotate(game.find(f"dz:swap:crest:{i}"), 0, True, "Grey", 24)
        start_trade(game, "Grey")
        opening = self.state()["opening"]
        self.assertEqual(opening["steps"][opening["index"] - 1]["kind"], "prediction")
        self.assertEqual(opening["shown"], opening["index"])
        self.assertIn("Forecast", game.find("dz:setup:coin").data.Nickname)

    def test_colors_survive_trade_reload_and_play_reload(self):
        game = self.deal(["Plum", "Sky"])
        self.trade()
        colors = self.check_players()
        self.load(self.state())
        self.assertEqual(self.check_players(), colors)
        for i, color in enumerate(colors, 1):
            game.rotate(game.find(f"dz:swap:crest:{i}"), 0, True, color)
        self.assertIn("map", self.state())
        self.load(self.state())
        self.assertEqual(self.check_players(), colors)
        private = {o.data.FogColor for o in game.getObjects().values() if o.getGMNotes() == "dz:private"}
        self.assertEqual(private, set(colors))


if __name__ == "__main__":
    unittest.main()
