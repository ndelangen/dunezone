"""Run python tools/tts/test-setup.py to exercise the compiled deal with late TTS callbacks."""

import json
import re
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, responses, to_python


SEATS = ("White", "Red")
LEADERS = ("One", "Two", "Three")
PLANNERS = {f"{role}:{color}:{key}" for color in SEATS
            for role, key in (("wheel", "advanced"), ("mount", 1), ("dial", 0), ("dial", 1))}


def position_xyz(piece):
    pos = piece.getPosition()
    return [pos.x, pos.y, pos.z]


def position_xz(piece):
    pos = piece.getPosition()
    return pos.x, pos.z


def setup_data():
    fixtures = responses()
    fixtures["factions/" + "a" * 32]["data"]["extras"] = [fixtures["rulesets/r"]["slots"][0]["asset"]]
    fixtures["factions/" + "a" * 32]["data"]["rules"]["treacheryCount"] = 1
    for prefix in ("a", "b"):
        faction = fixtures["factions/" + prefix * 32]
        faction["data"]["leaders"] = [dict(memberId=name, name=name) for name in LEADERS]
        faction["cardbacks"] = dict(traitor="/published/cards/test/back.jpg")
        for kind in ("leaders", "traitors"):
            faction[kind] = [dict(memberId=name, front=f"/published/{kind}/{prefix}/{name}.jpg") for name in LEADERS]
    return fixtures


def inventory():
    pieces = {"map", "bank", "traitors", "setup:coin"}
    for i, color in enumerate(SEATS, 1):
        pieces.update({
            f"private:{color}", f"shield:{i}",
            f"purse:{i}", f"items:{i}", f"faction:{i}",
        })
        pieces.update(f"leader:{i}:{name}" for name in LEADERS)
    return pieces


# TTS returns the object before its model finishes loading. Delay alternate callbacks
# so the next piece can finish first. Reload keeps physical objects but loses callbacks.
DELAY = """
function enableClock()
    Time = setmetatable({}, {__index = function() return now/60 end})
end
local spawn = spawnObjectData
started, finished, pending = {}, {}, {}
function identity(data)
    local key = (data.GMNotes or ""):match("^dz:([^|]+)")
    if key == "private" then return key..":"..data.FogColor end
    if key == "case" and data.Memo == "dz:shared" then return "case:shared" end
    if key == "traitors" and math.abs(data.Transform.posZ or 0) > 10 then
        return key..(data.Transform.posZ < 0 and ":1" or ":2")
    end
    if key and key:match("^leader:") then return key..":"..data.Nickname end
    return key
end
function spawnObjectData(params)
    local key = identity(params.data)
    if not expected[key] then return spawn(params) end
    table.insert(started, key)
    if key == "setup:coin" then
        local _, unfinished = next(pending)
        if unfinished then premature = identity(unfinished.data) end
    end
    local callback = params.callback_function
    if key == "map" or not callback then return spawn(params) end
    local object = spawn({data=params.data})
    object.getName = function() return object.data.Nickname end
    local id = object.getGUID()
    pending[id] = object
    object.spawning = true
    if key == stalled then return object end
    local ordinal = #started
    Wait.frames(function()
        object.spawning, pending[id] = false, nil
        table.insert(finished, ordinal)
        callback(object)
    end, ordinal % 2 == 0 and 41 or 2)
    return object
end
function interrupt()
    discardCallbacks()
    for _, object in pairs(pending) do object.spawning = false end
    pending = {}
end
function dealHands()
    hands, calls = {White={}, Red={}}, 0
    for color, cards in pairs(hands) do
        Player[color].getHandCount = function() return 1 end
        Player[color].getHandObjects = function() return cards end
    end
    for _, piece in ipairs(getObjects()) do
        if piece.type == "Deck" or piece.type == "Card" then
            piece.deal = function(count, color)
                assert(piece.is_face_down and not piece.isDestroyed())
                calls = calls + 1
                for i = 1, count do
                    local card = piece.type == "Card" and piece or piece.takeObject()
                    card.setPosition({0, 1, color == "White" and -28 or 28})
                    table.insert(hands[color], card)
                end
            end
        end
    end
end
"""


class SetupTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        cls.save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))

    def setUp(self):
        self.new_table(setup_data())

    def new_table(self, fixtures):
        lua = LuaRuntime()
        self.execute = lua.execute
        game = self.game = lua.globals()
        game.fetch = lambda key: json.dumps(fixtures.pop(key))
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        game.expected = lua.table_from(dict.fromkeys(inventory() | PLANNERS, True))
        lua.execute(TABLE + DELAY)
        for data in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from(dict(data=data), recursive=True))
        picks = [dict(id=prefix * 32, seat=i, ready=True) for i, prefix in enumerate(("a", "b"), 1)]
        self.load(json.dumps(dict(stage="swap", count=2, rule="kiss", picks=picks)))
        game.flush()
        game.flip(game.find("dz:swap:start"), 0)

    def load(self, saved):
        self.execute(self.save["LuaScript"])
        self.game.onLoad(saved)

    def assert_parked(self, piece):
        self.assertLess(piece.getPosition().y, 0)
        self.assertTrue(piece.getLock())
        self.assertFalse(piece.interactable)
        colors = set(self.game.Player.keys()) - {"getPlayers"}
        self.assertEqual(set(piece.hidden.values()), colors | {"Grey", "Black"})

    def check_deal(self, with_skills=False):
        game = self.game
        game.flush(2000)
        saved = json.loads(game.onSave())
        self.assertNotIn("queue", saved)
        later = [data["GMNotes"].removeprefix("dz:") for data in saved["later"]]
        self.assertCountEqual([key for key in later if key in PLANNERS], PLANNERS)
        self.assertFalse(list(game.pending.keys()))
        self.assertIsNone(game.premature, f"Setup began while {game.premature} was still loading")
        started = list(game.started.values())
        self.assertCountEqual(started, inventory())
        self.assertEqual(started[-1], "setup:coin")
        objects = list(game.getObjects().values())
        present = [game.identity(obj.data) for obj in objects]
        self.assertCountEqual((key for key in present if key in game.expected), inventory())
        deck, = [o for o in objects if o.getGMNotes() == "dz:traitors"]
        self.assertTrue(deck.is_face_down)
        self.assertEqual((deck.getPosition().x, deck.getPosition().z), (-1.38 if with_skills else 0, 4))
        self.assertEqual(deck.getQuantity(), len(LEADERS) * len(SEATS))
        self.assertEqual(deck.shuffles, 1)
        self.assertTrue({"setup:slot", "setup:label"}.isdisjoint(present))
        zones = [obj.data.FogColor for obj in objects if obj.data.Name == "FogOfWarTrigger"]
        self.assertCountEqual(zones, SEATS)
        self.assertFalse(any(o.getGMNotes().startswith("dz:plan:") for o in objects))
        for i, color in enumerate(SEATS, 1):
            privacy = started.index(f"private:{color}")
            shield = started.index(f"shield:{i}")
            self.assertLess(max(privacy, shield), started.index("traitors"))
            for name in LEADERS:
                self.assertLess(max(privacy, shield), started.index(f"leader:{i}:{name}"))

    def deal(self, key, color="White", x=0):
        g = self.game
        control = g.find("dz:opening:" + key)
        self.assertEqual((control.getPosition().x, control.getPosition().z), (x, -4.8))
        # A completed deal leaves only a noninteractive status caption.
        self.assertEqual(g.press(control, color), not control.interactable)
        g.flush()

    def check_packed(self, remaining, role="dz:traitors"):
        bag = self.game.find("More decks and tokens")
        piles = [data for data in bag.data.ContainedObjects.values()
                 if any(c.GMNotes == role for c in (data.ContainedObjects or {}).values())]
        pile, = piles
        self.assertEqual(pile.Name, "Deck")
        self.assertEqual([c.GMNotes for c in pile.ContainedObjects.values()],
                         [role] * remaining + ["dz:double-back"])
        self.assertEqual(len(pile.DeckIDs), remaining + 1)
        cover = next(iter(pile.ContainedObjects[remaining + 1].CustomDeck.values()))
        last = next(iter(pile.ContainedObjects[remaining].CustomDeck.values()))
        self.assertEqual(cover.FaceURL, cover.BackURL)
        self.assertEqual(cover.BackURL, last.BackURL)
        return pile

    def test_out_of_order_callbacks(self):
        self.check_deal()
        completed = list(self.game.finished.values())
        self.assertNotEqual(completed, sorted(completed), "The test did not reorder any callbacks")

    def test_setup_track_orders_faction_instructions_even_without_a_traitor_deck(self):
        g = self.game
        fixtures = setup_data()
        for prefix, priority in (("a", 9), ("b", 1)):
            faction = fixtures["factions/" + prefix * 32]
            faction["data"]["leaders"] = []
            faction["leaders"], faction["traitors"] = [], []
            faction["data"]["extraPhases"] = [
                dict(id="briefing", before="traitors", priority=priority, label="Briefing " + prefix,
                     symbol="/vector/icon/traitor.svg", instructions="Read your briefing."),
                dict(id="scout", before="forces", priority=0, label="Scout " + prefix,
                     symbol="/vector/icon/traitor.svg", instructions="Check your starting position.")
            ]
        g.fetch = lambda key: json.dumps(fixtures.pop(key))
        g.flush(2000)
        opening = json.loads(g.onSave())["opening"]
        steps = opening["steps"]
        self.assertTrue(opening["ordered"])
        self.assertEqual(opening["traitors"], 0)
        self.assertEqual([step["title"] for step in steps[:2]], ["Briefing b", "Briefing a"])
        self.assertEqual(steps[2]["kind"], "treachery")
        self.assertCountEqual([step["title"] for step in steps[3:5]], ["Scout a", "Scout b"])
        self.assertEqual(steps[5]["kind"], "forces")
        self.assertNotIn("emptyTraitors", [step["kind"] for step in steps])
        self.assertIn("Briefing b", g.find("dz:setup:coin").data.Nickname)
        self.assertEqual(g.find("dz:phase:1").data.Nickname, "Briefing b")
        self.assertEqual(g.find("dz:phase:2").data.Nickname, "Briefing a")
        self.assertEqual(g.find(f"dz:phase:{len(steps)}").data.Nickname, "Place the storm")
        g.Player.Red.seated = True
        tile = g.find("dz:setup:coin")
        g.turn(tile, 15, "Red")
        g.rotate(tile, 0, True, "Red")
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 3)

    def test_active_medallion_shares_the_track_style_and_keeps_the_deal_controls(self):
        self.check_deal()
        g = self.game
        tile = g.find("dz:setup:coin")
        title = g.find("dz:phase:title").data.Text
        phase = g.find("dz:phase:1")
        self.assertEqual(tile.data.Name, "backgammon_piece_white")
        self.assertEqual(tile.data.Name, phase.data.Name)
        self.assertEqual(to_python(tile.getScale()), to_python(phase.getScale()))
        self.assertEqual(len(tile.getVectorLines()), len(phase.getVectorLines()))
        self.assertEqual(tile.data.ColorDiffuse.r, title.colorstate.r)
        self.assertEqual(tile.data.ColorDiffuse.g, title.colorstate.g)
        self.assertEqual(tile.data.ColorDiffuse.b, title.colorstate.b)
        self.assertEqual(tile.getAttachments()[1].gm_notes, "/obj/icon/traitor.obj")
        self.assertFalse(tile.getLock())
        self.assertIn("Deal 4 traitors", title.Text)
        self.assertIn("Flip (F) or rotate right (E)", tile.data.Description)
        self.assertIn("number", tile.data.Description)
        controls = [o.getGMNotes() for o in g.getObjects().values() if o.getGMNotes().startswith("dz:opening:")]
        self.assertFalse(any(key in tag for key in ("collect", "delete", "proceed") for tag in controls))
        self.assertIn("dz:opening:reset", controls)
        self.assertIsNotNone(tile.menu["Reset traitor deck"])
        self.assertFalse(any(piece.getGMNotes() in ("dz:setup:title", "dz:setup:hint")
                             for piece in g.getObjects().values()))
        g.onObjectNumberTyped(tile, "Red", 1)
        self.assertIn("Deal 4 traitors", title.Text)
        g.Player.Red.seated = True
        g.onObjectNumberTyped(tile, "Red", 1)
        g.flush()
        self.assertIn("Deal 1 traitor", title.Text)
        self.assertIn("Deal 1 traitor", tile.data.Nickname)
        advance = tile.menu["Turn to continue"]
        advance("Green")
        g.flush()
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 1)
        advance("Red")
        g.flush()
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 2)
        self.assertEqual(tile.getAttachments()[1].gm_notes, "/obj/icon/treachery.obj")
        self.check_packed(6)
        advance("White")
        g.flush()
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 2)

    def test_deal_button_deals_once_then_flip_packs_returned_and_undealt_traitors(self):
        self.check_deal()
        g = self.game
        tile = g.find("dz:setup:coin")
        original = to_python(g.find("dz:traitors").data.DeckIDs)
        g.dealHands()
        g.onObjectNumberTyped(tile, "White", 2)
        self.deal("deal", "Red")
        self.assertEqual(g.calls, 2)
        self.assertEqual([len(g.hands[color]) for color in SEATS], [2, 2])
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 1)
        self.deal("deal")
        self.assertEqual(g.calls, 2)
        self.execute("""
            for _, hand in pairs(hands) do
                local returned = table.remove(hand)
                returned.setPosition({1,1,1})
                returned.setRotation({0,180,180})
            end
        """)
        g.flip(tile)
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 2)
        self.assertEqual([len(g.hands[color]) for color in SEATS], [1, 1])
        packed = self.check_packed(4)
        kept = [g.hands[color][1].data.CardID for color in SEATS]
        self.assertCountEqual(to_python(packed.DeckIDs)[:-1] + kept, original)

    def test_one_unclaimed_traitor_loses_only_its_cover_when_drawn_from_the_case(self):
        self.check_deal()
        g = self.game
        g.dealHands()
        g.onObjectNumberTyped(g.find("dz:setup:coin"), "White", 2)
        self.deal("deal")
        self.execute("""
            for _, pile in ipairs(getObjects()) do
                if pile.type == "Deck" and pile.getGMNotes() == "dz:traitors" then
                    shielded = pile.takeObject({guid=pile.getObjects()[1].guid})
                    remaining = pile.remainder
                    shielded.zones[1] = find("dz:private")
                    break
                end
            end
        """)
        last_id = g.remaining.data.CardID
        g.turn(g.find("dz:setup:coin"), 15)
        self.assertFalse(g.shielded.isDestroyed())
        self.assertEqual(self.check_packed(1).DeckIDs[1], last_id)
        bag = g.find("More decks and tokens")
        retrieved = bag.takeObject()
        g.onObjectLeaveContainer(bag, retrieved)
        g.flush()
        self.assertTrue(retrieved.isDestroyed())
        self.assertEqual(retrieved.remainder.data.CardID, last_id)
        self.assertTrue(retrieved.remainder.is_face_down)
        self.assertFalse(any(o.getGMNotes() == "dz:double-back" for o in g.getObjects().values()))

    def test_a_held_pile_delays_advancement_and_retry_packs_it_once(self):
        self.check_deal()
        g = self.game
        deck = g.find("dz:traitors")
        deck.held_by_color = "Red"
        g.flip(g.find("dz:setup:coin"))
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 1)
        self.assertFalse(deck.isDestroyed())
        self.assertEqual(g.find("More decks and tokens").getQuantity(), 0)
        deck.held_by_color = None
        g.flip(g.find("dz:setup:coin"))
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 2)
        self.check_packed(6)

    def test_skills_beside_traitors_deal_two_per_seat_and_pack_separately(self):
        fixtures = setup_data()
        asset = dict(type="deck", id="skills", name="Skills", slug="skills")
        fixtures["rulesets/r"]["slots"].append(dict(slot="custom", asset=asset))
        fixtures["assets/deck/skills"] = dict(
            asset=asset, back="/published/decks/skills/cardback.jpg",
            members=[dict(count=1, asset=dict(type="card-leaderability", id=str(i)),
                          front=f"/published/leader-skill-cards/{i}/card.jpg") for i in range(6)],
        )
        self.new_table(fixtures)
        self.check_deal(with_skills=True)
        g = self.game
        skills = g.find("dz:supply:leaderSkills")
        self.assertEqual((skills.getPosition().x, skills.getPosition().z), (1.38, 4))
        g.dealHands()
        self.deal("skills", x=4.55)
        self.assertEqual([len(g.hands[color]) for color in SEATS], [2, 2])
        g.onObjectNumberTyped(g.find("dz:setup:coin"), "White", 1)
        self.deal("deal", x=-4.55)
        self.assertEqual([len(g.hands[color]) for color in SEATS], [3, 3])
        g.flip(g.find("dz:setup:coin"))
        self.assertEqual(g.find("More decks and tokens").getQuantity(), 2)
        self.check_packed(4)
        self.check_packed(2, "dz:supply:leaderSkills")

    def test_fate_is_optional_and_independent_of_the_starting_hand(self):
        fixtures = setup_data()
        asset = dict(type="deck", id="fate", name="Indicators", slug="signs")
        # A legacy duplicate link must not create another copy.
        for slot in ("fate", "custom"):
            fixtures["rulesets/r"]["slots"].append(dict(slot=slot, asset=asset))
        fixtures["assets/deck/signs"] = dict(
            asset=asset, back="/published/decks/signs/cardback.jpg",
            members=[dict(count=1, asset=dict(type="card-custom", id=str(i)),
                          front=f"/published/custom-cards/{i}/card.jpg") for i in range(4)],
        )
        self.new_table(fixtures)
        self.check_deal()
        g = self.game
        self.assertEqual(g.find("More decks and tokens").getQuantity(), 1)
        self.assertFalse(any(o.getGMNotes() == "dz:opening:fate" for o in g.getObjects().values()))
        g.turn(g.find("dz:setup:coin"), 15)
        self.assertFalse(any(o.getGMNotes().startswith("dz:bay:") for o in g.getObjects().values()))
        for key, x in (("treachery", -1.38), ("fate", 1.38)):
            deck = g.find("dz:supply:" + key)
            self.assertEqual((deck.getPosition().x, deck.getPosition().z), (x, 4))
            self.assertTrue(deck.is_face_down)
            self.assertFalse(deck.getLock())
        self.assertEqual(g.find("dz:opening:fate").data.Nickname, "Deal 1 Fate each")
        g.dealHands()
        self.deal("fate", "Red", x=4.55)
        self.assertEqual(g.calls, 2)
        self.assertEqual([len(g.hands[color]) for color in SEATS], [1, 1])
        self.assertEqual([o.getQuantity() for o in g.getObjects().values()
                          if o.type == "Deck" and o.getGMNotes() == "dz:supply:fate"], [2])
        saved = g.onSave()
        g.interrupt()
        self.load(saved)
        g.flush()
        self.deal("fate", x=4.55)
        self.deal("treachery", x=-4.55)
        self.assertEqual([len(g.hands[color]) for color in SEATS], [2, 1])
        self.assertEqual(g.calls, 3)
        g.turn(g.find("dz:setup:coin"), 15)
        self.assertFalse(any(o.getGMNotes() == "dz:opening:fate" for o in g.getObjects().values()))
        self.check_packed(2, "dz:supply:fate")
        for color in SEATS:
            self.assertEqual(g.hands[color][1].getGMNotes(), "dz:supply:fate")
            self.assertFalse(g.hands[color][1].isDestroyed())

    def test_dealing_stays_on_treachery_and_readiness_starts_at_forces(self):
        self.check_deal()
        g = self.game
        tile = g.find("dz:setup:coin")
        start = tile.getPosition()
        steps = json.loads(g.onSave())["opening"]["steps"]
        self.assertEqual([step["kind"] for step in steps], ["traitors", "treachery", "prediction", "forces", "storm"])
        advance = g.find("dz:opening:advance")
        self.assertIn("flip (F) or rotate right (E)", advance.data.Text.Text)
        guide = g.find("dz:opening:guide")
        self.assertIn("crest", guide.data.Text.Text)
        traitor_piles = [o for o in g.getObjects().values() if o.getGMNotes() == "dz:traitors"]
        self.assertTrue(traitor_piles)
        self.assertFalse(any(o.getGMNotes().startswith("dz:alliance:") for o in g.getObjects().values()))
        for key in ("dz:troop:1:1", "dz:terrain:1", "dz:tanks:rim"):
            self.assert_parked(g.find(key))
        g.turn(tile, 15, "Red")
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 1)
        g.Player.Red.seated = True
        g.turn(tile, 15, "Red")
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 2)
        self.assertNotEqual(tile.getPosition().x, start.x)
        self.assertEqual(tile.getRotation().y, 0)
        self.assertTrue(all(pile.isDestroyed() for pile in traitor_piles))
        self.assertIn("flip (F) or rotate right (E)", advance.data.Text.Text)
        self.check_packed(6)
        self.assertNotIn("turns", json.loads(g.onSave()))
        g.dealHands()
        self.deal("treachery", "Red")
        self.assertEqual([len(g.hands[color]) for color in SEATS], [1, 0])
        self.assertIn("secret", guide.data.Text.Text)
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 2)
        self.deal("treachery")
        self.assertEqual(g.calls, 1)
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 2)
        g.rotate(tile, 0, True, "Red")
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 3)
        guide = g.find("dz:opening:guide")
        advance = g.find("dz:opening:advance")
        self.assertIn("in private", guide.data.Text.Text)
        self.assertIn("prediction", advance.data.Text.Text)
        g.turn(tile, 15, "Red")
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 4)
        self.assertTrue(advance.isDestroyed())
        self.assertTrue(guide.isDestroyed())
        self.assertFalse(any(o.getGMNotes() == "dz:opening:guide" for o in g.getObjects().values()))
        self.assertIn("0 of 2 ready", g.find("dz:phase:title").data.Text.Text)
        reserve = g.find("dz:troop:1:1")
        self.assertFalse(reserve.getLock())
        self.assertFalse(list(reserve.hidden.values()))
        g.rotate(tile, 0, True, "Red")
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 4)
        g.flip(g.find("dz:order:1"))
        g.rotate(g.find("dz:order:2"), 0, True, "Red")
        self.assertFalse(any(o.getGMNotes() == "dz:opening:guide" for o in g.getObjects().values()))
        self.assertEqual(len(json.loads(g.onSave())["turns"]["done"]), 2)
        g.rotate(tile, 0, True, "Red")
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 5)
        self.assertIn("moves the storm", g.find("dz:opening:guide").data.Text.Text)

    def test_replacing_the_setup_coin_keeps_the_deal_and_advances_once(self):
        self.check_deal()
        g = self.game
        g.dealHands()
        g.onObjectNumberTyped(g.find("dz:setup:coin"), "White", 2)
        self.deal("deal")
        opening = json.loads(g.onSave())["opening"]
        g.find("dz:setup:coin").destruct()
        g.flush()
        coin, = [o for o in g.getObjects().values() if o.getGMNotes() == "dz:setup:coin"]
        self.assertEqual(json.loads(g.onSave())["opening"], opening)
        self.assertEqual(g.calls, 2)
        self.assertIn("Deal 2 traitors", coin.data.Nickname)
        g.flip(coin)
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 2)

    def test_weather_coin_matches_the_phase_disc_and_returns_to_the_weather_station(self):
        self.check_deal()
        g = self.game
        saved = json.loads(g.onSave())
        saved["opening"]["index"] = len(saved["opening"]["steps"]) + 1
        saved["phaseStep"] = next(i for i, phase in enumerate(saved["phases"]) if phase["id"] == "spice-blow")
        g.interrupt()
        self.load(json.dumps(saved))
        g.flush()
        control = g.find("dz:setup:coin")
        disc = g.find(f'dz:phase:{saved["phaseStep"] + 1}')
        self.assertEqual(control.data.Name, "backgammon_piece_white")
        self.assertEqual(to_python(control.getScale()), to_python(disc.getScale()))
        self.assertEqual(to_python(control.data.ColorDiffuse), to_python(disc.data.ColorDiffuse))
        self.assertEqual(control.getAttachments()[1].gm_notes, disc.getAttachments()[1].gm_notes)
        self.assertEqual(control.getRotation().y, -45)
        home = to_python(control.getPosition())
        g.turn(control, 15)
        self.assertTrue(json.loads(g.onSave())["weather"]["second"])
        self.assertEqual(to_python(control.getPosition()), home)
        self.assertEqual(control.getRotation().y, -45)
        control.destruct()
        g.flush()
        self.assertEqual(to_python(g.find("dz:setup:coin").getPosition()), home)
        self.assertTrue(json.loads(g.onSave())["weather"]["second"])
        g.turn(disc, 15)
        self.assertFalse(any(o.getGMNotes() == "dz:setup:coin" for o in g.getObjects().values()))

    def test_reload_replaces_legacy_relief_and_captions_with_one_medallion(self):
        self.check_deal()
        g = self.game
        g.find("dz:setup:coin").destruct()
        self.execute("""
            oldCoin = spawnObjectData({data={Name="backgammon_piece_white", GMNotes="dz:setup:coin"}})
            oldCoin.addAttachment(spawnObjectData({data={
                Name="Custom_Model", GMNotes="/obj/icon/traitor.obj",
                CustomMesh={MeshURL="https://dune.zone/obj/icon/traitor.obj"},
                Transform={scaleX=0.0117,scaleZ=0.0117}
            }}))
            legacy = spawnObjectData({data={Name="Custom_Model", GMNotes="dz:setup:coin"}})
            oldTitle = spawnObjectData({data={Name="3DText", GMNotes="dz:setup:title"}})
            oldHint = spawnObjectData({data={Name="3DText", GMNotes="dz:setup:hint"}})
        """)
        first = None
        for _ in range(2):
            saved = g.onSave()
            g.interrupt()
            self.load(saved)
            g.flush()
            self.assertTrue(g.oldCoin.isDestroyed() and g.oldTitle.isDestroyed() and g.oldHint.isDestroyed())
            controls = [o for o in g.getObjects().values() if o.getGMNotes() == "dz:setup:coin"]
            self.assertEqual(len(controls), 1)
            if first is not None:
                self.assertEqual(controls[0].getGUID(), first)
            first = controls[0].getGUID()
            self.assertTrue(g.legacy.isDestroyed())
            self.assertEqual(controls[0].data.Name, "backgammon_piece_white")
            self.assertEqual(to_python(controls[0].getScale()), to_python(g.find("dz:phase:1").getScale()))
            self.assertEqual(len(controls[0].getAttachments()), 1)
            self.assertEqual(controls[0].getAttachments()[1].gm_notes, "/obj/icon/traitor.obj")
            self.assertIn("Deal 4 traitors", controls[0].data.Nickname)
            self.assertIsNotNone(controls[0].menu["Flip to continue"])

    def test_missing_storm_controls_keep_the_choices_and_finish_one_spin(self):
        self.check_deal()
        g = self.game
        g.Player.Red.seated = True
        saved = json.loads(g.onSave())
        last = len(saved["opening"]["steps"])
        saved["opening"]["index"] = last
        g.interrupt()
        self.load(json.dumps(saved))
        g.flush()

        def confirm(color):
            button = re.search(rf'id="(storm_\d+_{color}_confirm)"', g.stormXml).group(1)
            g.chooseStormNumber(g.Player[color], "", button)

        confirm("White")
        pending = g.stormXml
        g.find("dz:setup:coin").destruct()
        g.flush(5)
        self.assertEqual(g.stormXml, pending)
        self.assertIn("Show storm prompts", g.find("dz:setup:coin").menu.keys())
        g.find("Storm").destruct()
        confirm("Red")
        g.flush(30)
        self.assertTrue(json.loads(g.onSave())["opening"]["spinning"])
        self.assertTrue(g.find("Storm").getLock())
        g.find("dz:setup:coin").destruct()
        g.find("dz:storm").destruct()
        g.find("Storm").destruct()
        g.flush(6)
        self.assertTrue(json.loads(g.onSave())["opening"]["spinning"])
        self.assertTrue(g.find("Storm").getLock())
        angle = g.find("dz:storm").getRotation().y
        g.flush(1)
        self.assertLess(g.find("dz:storm").getRotation().y, angle)
        g.flush(400)
        result = json.loads(g.onSave())
        self.assertEqual(result["opening"]["index"], last + 1)
        self.assertEqual(result["storm"], (saved["storm"] - 20) % 18)
        self.assertEqual(g.find("dz:storm").getRotation().y, result["storm"] * 20)
        self.assertFalse(g.find("Storm").getLock())
        self.assertFalse(any(o.getGMNotes() == "dz:setup:coin" for o in g.getObjects().values()))

    def test_only_the_two_private_storm_choices_can_finish_setup(self):
        self.check_deal()
        g = self.game
        saved = json.loads(g.onSave())
        opening = saved["opening"]
        opening["index"] = len(opening["steps"]) - 1
        final = opening["steps"][-1]
        self.assertEqual(final["kind"], "storm")
        final.update(title="Random storm", text="Flip for a random sector. Turn to skip.")
        saved["phaseStep"] = next(i for i, phase in enumerate(saved["phases"]) if phase["id"] == "bidding")
        script = self.save["LuaScript"] + """
            function canAdvance() return Opening.canAdvance(state.play, "White") end
            function target() return Phase.setupSpot(state.play) end
            local begin = Phase.beginPlay
            function FirstStorm.start(play, medal, done)
                assert(medal.getLock())
                assert(play.opening.steps[play.opening.index].kind == "storm")
                local pos, spot = medal.getPosition(), Phase.setupSpot(play)
                assert(pos.x == spot[1] and pos.z == spot[3])
                prompts = (prompts or 0) + 1
                complete = function()
                    medal.setLock(false)
                    done()
                end
            end
            function FirstStorm.again(play, color)
                requested = color
            end
            function Phase.beginPlay(play)
                starts = (starts or 0) + 1
                return begin(play)
            end
        """

        def restore(snapshot):
            g.interrupt()
            self.execute(script)
            g.onLoad(json.dumps(snapshot))
            g.flush()

        restore(saved)
        self.assertIsNone(g.prompts)
        tile = g.find("dz:setup:coin")
        skip = tile.menu["Skip this step"]
        g.turn(tile, 15)
        self.assertEqual(g.prompts, 1)
        self.assertIn("Place the storm", tile.data.Nickname)
        self.assertIn("Place the storm", g.find("dz:phase:title").data.Text.Text)
        self.assertIn("0 to 20", tile.data.Description)
        self.assertIn("private", tile.data.Description)
        self.assertNotIn("skip", tile.data.Description)
        self.assertEqual(list(tile.menu.keys()), ["Show storm prompts"])
        self.assertTrue(tile.getLock())
        self.assertIsNone(g.starts)
        self.assertFalse(g.canAdvance())
        skip("White")
        g.flush()
        self.assertIsNone(g.requested)
        tile.menu["Show storm prompts"]("Red")
        self.assertEqual(g.requested, "Red")
        for gesture in (g.flip, lambda piece: g.turn(piece, 15)):
            g.requested = None
            gesture(tile)
            self.assertEqual(g.requested, "White")
            self.assertEqual(g.prompts, 1)
            self.assertIsNone(g.starts)
        pending = json.loads(g.onSave())
        self.assertEqual(pending["storm"], saved["storm"])
        self.assertEqual(pending["opening"]["index"], len(opening["steps"]))
        self.assertEqual(pending["opening"]["steps"][-1]["title"], "Place the storm")
        restore(pending)
        self.assertEqual(g.prompts, 2)
        self.assertFalse(g.canAdvance())
        tile = g.find("dz:setup:coin")
        tile.setPosition({1: -9, 2: 2, 3: 1})
        g.onObjectDrop("White", tile)
        self.assertEqual(position_xyz(tile), to_python(g.target()))
        self.assertEqual(tile.getRotation().y, 0)
        again = tile.menu["Show storm prompts"]
        g.complete()
        g.complete()
        g.flush()
        self.assertEqual(g.starts, 1)
        self.assertTrue(g.canAdvance())
        g.requested = None
        again("White")
        self.assertIsNone(g.requested)
        active = json.loads(g.onSave())
        self.assertEqual(active["opening"]["index"], len(opening["steps"]) + 1)
        self.assertIsNone(g.target())
        restore(active)
        self.assertEqual(g.starts, 1)
        self.assertEqual(g.prompts, 2)
        self.assertEqual(json.loads(g.onSave())["phaseStep"], active["phaseStep"])

    def test_setup_decks_wait_for_their_steps_and_keep_the_same_cards_after_reload(self):
        self.check_deal()
        g = self.game
        packs, slots = {}, {}
        full = {"treachery", "spice", "storm"}
        reserve = g.find("dz:troop:1:1")
        hill = g.find("dz:terrain:1")

        def check(visible, trays):
            decks = [o for o in g.getObjects().values() if o.getGMNotes().startswith("dz:supply:")]
            self.assertCountEqual([o.getGMNotes().split("|")[0].split(":")[-1] for o in decks], full)
            tags = [o.getGMNotes() for o in g.getObjects().values()]
            self.assertEqual(sum(tag.startswith("dz:bay:tray:") for tag in tags), trays)
            self.assertEqual(sum(tag.startswith("dz:preload:bay:tray:") for tag in tags), 12 - trays)
            for prefix in ("dz:bay:", "dz:preload:bay:"):
                self.assertNotIn(prefix + "count", tags)
                self.assertNotIn(prefix + "auction", tags)
            self.assertFalse(any(tag.startswith(("dz:bidder:", "dz:auction:")) for tag in tags))
            for piece in g.getObjects().values():
                tag = piece.getGMNotes()
                if tag.startswith(("dz:bay:", "dz:preload:bay:")):
                    slot = tag.split("bay:")[1]
                    self.assertEqual(slots.setdefault(slot, piece.getGUID()), piece.getGUID())
                    if not trays:
                        self.assert_parked(piece)
            self.assertEqual(len(slots), 12)
            for deck in decks:
                role = deck.getGMNotes().split("|")[0].split(":")[-1]
                self.assertEqual(packs.setdefault(role, deck.getGUID()), deck.getGUID())
                if role not in visible:
                    self.assert_parked(deck)
                    self.check_hidden_pile(deck)
                    continue
                self.assertEqual(to_python(deck.getScale()), dict(x=0.9, y=0.9, z=0.9))
                self.assertTrue(deck.is_face_down and deck.interactable)
                self.assertFalse(deck.getLock())
                self.assertNotIn("Grey", deck.hidden.values())
                self.assertGreater(deck.getPosition().y, 0)
                if role == "treachery":
                    target = (-19.03, 3.34) if trays else (0, 4)
                    self.assertEqual(position_xz(deck), target)
            for key in ("dz:case", "dz:bank"):
                self.assertGreater(g.find(key).getPosition().y, 0)

        check(set(), 0)
        g.turn(g.find("dz:setup:coin"), 15)
        check({"treachery"}, 0)
        saved = g.onSave()
        g.interrupt()
        self.load(saved)
        g.flush()
        check({"treachery"}, 0)
        g.turn(g.find("dz:setup:coin"), 15)
        check(full, 12)  # Forecast can still precede troop placement.
        for piece in (reserve, hill):
            self.assert_parked(piece)
        self.assertIsNone(g.find("dz:supply:treachery").shuffles)  # Last card, no deck.
        g.turn(g.find("dz:setup:coin"), 15)
        check(full, 12)
        for piece in (reserve, hill):
            self.assertEqual(g.find(piece.getGMNotes()).getGUID(), piece.getGUID())
            self.assertFalse(list(piece.hidden.values()))
            self.assertGreater(piece.getPosition().y, 0)

    def check_hidden_pile(self, deck):
        # A Hotseat switch can drop the visibility mask. The pile must
        # still fit inside the table, clear of the felt and the rim.
        p = deck.getPosition()
        self.assertLess(p.x**2 + p.z**2, 27**2)
        self.assertTrue(-2 < p.y < 0)
        self.assertLessEqual(max(deck.getScale().values()), 0.001)

    def test_reload_moves_old_off_table_decks_inside_without_losing_their_scale(self):
        fixtures = setup_data()
        wells = {"treachery": (-19.03, 3.34), "storm": (19.03, -3.34), "spice": (19.03, 6.68)}
        for role in wells:
            fixtures["assets/deck/" + role]["members"][0]["count"] = 4
        self.new_table(fixtures)
        self.check_deal()
        g = self.game
        decks = {d.getGMNotes().split("|")[0].split(":")[-1]: d for d in g.getObjects().values()
                 if d.getGMNotes().startswith("dz:supply:")}
        self.assertCountEqual(decks, wells)
        for role, deck in decks.items():
            self.check_hidden_pile(deck)
            deck.memo = "dz:stowed:" + json.dumps([1.15, False, "", *wells[role]])
            deck.setPosition({1: 42, 2: -5, 3: 42})
            deck.setScale({1: 0.8, 2: 0.9, 3: 1.0})

        for _ in range(2):
            saved = g.onSave()
            g.interrupt()
            for deck in decks.values():
                deck.setInvisibleTo({})
                deck.interactable = True
            self.load(saved)
            g.flush()
            for deck in decks.values():
                self.assert_parked(deck)
                deck.setInvisibleTo({})
                self.check_hidden_pile(deck)

        g.turn(g.find("dz:setup:coin"), 15)
        draw = decks["treachery"]
        self.assertEqual(to_python(draw.getScale()), dict(x=0.8, y=0.9, z=1.0))
        self.assertEqual((draw.getPosition().x, draw.getPosition().z), (0, 4))
        for role in ("storm", "spice"):
            self.check_hidden_pile(decks[role])
        g.turn(g.find("dz:setup:coin"), 15)
        for role, deck in decks.items():
            self.assertFalse(deck.isDestroyed() or deck.getLock())
            self.assertTrue(deck.interactable and deck.is_face_down)
            self.assertEqual(deck.getQuantity(), 4)
            self.assertEqual(to_python(deck.getScale()), dict(x=0.8, y=0.9, z=1.0))
            self.assertEqual(position_xz(deck), wells[role])

    def start_draw_flight(self, *, draws=False):
        fixtures = setup_data()
        if draws:
            for name in ("customs", "hiereg", "smuggler"):
                tech = name == "customs"
                kind = "token-tech" if tech else "token-disc"
                asset = dict(type=kind, slug=name, name=name, id=name)
                fixtures["rulesets/r"]["slots"].append(dict(slot="techToken" if tech else "discovery", asset=asset))
                family = "gear-tokens" if tech else "round-tokens"
                art = f"/published/{family}/{name}/token.jpg"
                fixtures[f"assets/{kind}/{name}"] = dict(asset=asset, front=art, back=art, backMode="same")
        fixtures["assets/deck/treachery"]["members"][0]["count"] = 8
        self.new_table(fixtures)
        self.check_deal()
        g = self.game
        cases = [o for o in g.getObjects().values() if o.getGMNotes().startswith("dz:draw:")]
        for case in cases:
            self.assert_parked(case)
        g.turn(g.find("dz:setup:coin"), 15)
        for case in cases:
            self.assert_parked(case)
        g.dealHands()
        self.deal("treachery")
        deck, = [piece for piece in g.getObjects().values()
                 if piece.getGMNotes() == "dz:supply:treachery" and piece.type == "Deck"]
        case = g.find("More decks and tokens")
        self.assertEqual((deck.getQuantity(), case.getPosition().x), (7, 0))
        before = deck.shuffles or 0
        g.enableClock()
        g.rotate(g.find("dz:setup:coin"), 15, False, "White", 40)
        self.assertEqual(json.loads(g.onSave())["opening"]["shuffleOnArrival"], deck.getGUID())
        self.assertLess(-19.03, deck.getPosition().x)
        self.assertLess(deck.getPosition().x, 0)
        self.assertEqual(case.getPosition().x, 0)
        self.assertAlmostEqual(case.getPosition().z, -18.795 * (14.58 / 19.59))
        self.assert_parked(g.find("dz:tanks:rim"))
        tray = g.find("dz:bay:tray:treachery")
        self.assertGreater(tray.getPosition().x, -19.03)
        for piece in (deck, tray):
            self.assertTrue(piece.getLock())
            self.assertFalse(piece.interactable)
        self.assertEqual(deck.shuffles or 0, before)
        return deck, case, tray, before

    def check_arrival(self, deck, case, tray, before):
        g = self.game
        self.assertNotIn("shuffleOnArrival", json.loads(g.onSave())["opening"])
        self.assertEqual(deck.shuffles, before + 1)
        self.assertFalse(deck.getLock())
        self.assertTrue(deck.is_face_down and deck.interactable)
        self.assertEqual(deck.getQuantity(), 7)
        self.assertEqual(len(g.hands.White), 1)
        self.assertGreater(case.getPosition().x, 10)
        self.assertLess(case.getPosition().z, -10)
        self.assertEqual((case.getScale().x, case.getScale().y, case.getScale().z), (1, 1, 1))
        self.assertTrue(case.interactable and case.getLock())
        self.assertTrue(tray.getLock() and not tray.interactable)
        for piece in (deck, tray):
            self.assertEqual((piece.getPosition().x, piece.getPosition().z), (-19.03, 3.34))

    def test_trays_land_before_the_tanks_then_the_case_moves_and_the_draw_shuffles_once(self):
        flight = self.start_draw_flight()
        deck, case, tray, before = flight
        g = self.game
        rim, symbol = g.find("dz:tanks:rim"), g.find("dz:tanks:1")
        for _ in range(120):
            g.flush(1)
            if rim.getPosition().y > -5:
                break
        self.assertGreater(rim.getPosition().y, -5)
        self.assertLess(rim.getPosition().y, -0.5)
        self.assertEqual(tray.getPosition().x, -19.03)
        self.assertEqual(deck.shuffles, before + 1)
        self.assertFalse(deck.getLock())
        self.assertTrue(all(o.getPosition().y == -0.5 for o in g.getObjects().values()
                            if o.getGMNotes().startswith("dz:bay:tray:")))
        for _ in range(120):
            self.assertEqual(case.getPosition().x, 0)
            self.assertAlmostEqual(case.getPosition().z, -18.795 * (14.58 / 19.59))
            g.flush(1)
            if case.getPosition().x > 0:
                break
        self.assertTrue(0 < case.getPosition().x < 10)
        self.assertTrue(14.58 / 19.59 < case.getScale().x < 1)
        self.assertEqual(case.getScale().x, case.getScale().z)
        self.assertTrue(case.getLock() and not case.interactable)
        for piece in (rim, symbol):
            self.assertEqual(piece.getPosition().y, -0.5)
        self.assertEqual(deck.shuffles, before + 1)
        self.assert_parked(g.find("dz:terrain:1"))
        g.flush()
        self.check_arrival(*flight)
        g.turn(g.find("dz:setup:coin"), 15)
        self.check_arrival(*flight)

    def test_reload_during_the_draw_flight_finishes_one_shuffle(self):
        flight = self.start_draw_flight()
        g = self.game
        for _ in range(2):
            saved = g.onSave()
            g.interrupt()
            self.load(saved)
            g.flush()
            self.check_arrival(*flight)

    def test_discovery_and_tech_cases_rise_together_when_the_deck_case_docks(self):
        _, case, _, _ = self.start_draw_flight(draws=True)
        g = self.game
        draws = [g.find(tag) for tag in ("dz:draw:tech", "dz:draw:discovery:1", "dz:draw:discovery:2")]
        for _ in range(300):
            if case.getPosition().x > 10 and case.interactable:
                break
            for draw in draws:
                self.assert_parked(draw)
            g.flush(1)
        self.assertGreater(case.getPosition().x, 10)
        self.assertTrue(case.interactable)
        for draw in draws:
            self.assertFalse(list(draw.hidden.values()))
            self.assertAlmostEqual(draw.getPosition().y, case.getPosition().y - 0.08)
        g.flush(10)
        self.assertLess(draws[0].getPosition().y, case.getPosition().y)
        for draw in draws:
            self.assertAlmostEqual(draw.getPosition().y, draws[0].getPosition().y)
        saved = g.onSave()
        g.interrupt()
        self.load(saved)
        g.flush()
        for draw in draws:
            self.assertEqual(g.find(draw.getGMNotes()).getGUID(), draw.getGUID())
            self.assertTrue(draw.interactable and draw.getLock())
            p, center = draw.getPosition(), case.getPosition()
            self.assertGreater(p.x**2 + p.z**2, center.x**2 + center.z**2)
            self.assertAlmostEqual(p.y, center.y)

    def test_reload_before_new_trays_and_existing_draw_register_their_guids(self):
        flight = self.start_draw_flight()
        deck, _, tray, _ = flight
        g = self.game
        waiting = g.find("dz:bay:tray:waiting")
        saved = json.loads(g.onSave())
        for piece in (tray, waiting):
            saved["moving"].pop(piece.getGUID(), None)
        g.interrupt()
        self.execute("""
            local get = getObjectFromGUID
            function getObjectFromGUID(id) if id ~= delayed then return get(id) end end
        """)
        g.delayed = deck.getGUID()
        self.load(json.dumps(saved))
        g.delayed = None
        g.flush()
        self.check_arrival(*flight)
        self.assertEqual((waiting.getPosition().x, waiting.getPosition().z), (-21.36, 0))
        self.assertTrue(waiting.getLock() and not waiting.interactable)

    def test_fast_skip_waits_for_the_draw_to_finish_coming_to_center(self):
        self.check_deal()
        g = self.game
        g.enableClock()
        self.execute('find("dz:supply:treachery").isSmoothMoving = function() return true end')
        g.rotate(g.find("dz:setup:coin"), 15, False, "White", 100)
        deck = g.find("dz:supply:treachery")
        self.assertTrue(deck.getLock())
        g.rotate(g.find("dz:setup:coin"), 15, False, "White", 40)
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 2)
        g.flush()
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 3)
        self.assertEqual(deck.getPosition().x, -19.03)
        self.assertFalse(deck.getLock())

    def test_treachery_appears_above_the_deal_spot_before_it_descends(self):
        self.check_deal()
        g = self.game
        g.enableClock()
        deck = g.find("dz:supply:treachery")
        self.assert_parked(deck)
        # Native smooth moves need several frames. Check the first public
        # frame, before the draw could have crossed from its future slot.
        self.execute("""
            local deck = find("dz:supply:treachery")
            deck.setPositionSmooth = function(target)
                deck.isSmoothMoving = function() return true end
                Wait.frames(function()
                    deck.setPosition(target)
                    deck.isSmoothMoving = function() return false end
                end, 8)
            end
        """)
        g.rotate(g.find("dz:setup:coin"), 15, False, "White", 0)
        for _ in range(300):
            g.flush(1)
            if not list(deck.hidden.values()):
                break
        self.assertFalse(list(deck.hidden.values()))
        p = deck.getPosition()
        self.assertEqual((p.x, p.z), (0, 4))
        self.assertTrue(deck.getLock() and not deck.interactable)
        g.flush()
        self.assertGreater(p.y, deck.getPosition().y)
        self.assertEqual(g.find("dz:supply:treachery").getGUID(), deck.getGUID())
        self.assertTrue(deck.interactable and not deck.getLock())

    def test_placement_without_a_prediction_waits_for_the_case_then_reveals_the_map_once(self):
        fixtures = setup_data()
        fixtures["factions/" + "a" * 32]["data"]["extraPhases"] = []
        self.new_table(fixtures)
        g = self.game
        g.enableClock()
        self.check_deal()
        case = g.find("More decks and tokens")
        parts = [g.find(tag) for tag in ("dz:terrain:1", "dz:terrain:2", "dz:map", "dz:letters:1")]
        g.turn(g.find("dz:setup:coin"), 15)
        for piece in parts:
            self.assert_parked(piece)
        g.rotate(g.find("dz:setup:coin"), 15, False, "White", 0)
        first = {}
        for frame in range(720):
            g.flush(1)
            if case.getPosition().x > 10 and case.interactable:
                first.setdefault("docked", frame)
            for piece in parts:
                tag = piece.getGMNotes()
                if list(piece.hidden.values()):
                    self.assertNotIn(tag, first, "A visible part vanished during placement")
                else:
                    first.setdefault(tag, frame)
        for piece in parts:
            self.assertEqual(g.find(piece.getGMNotes()).getGUID(), piece.getGUID())
        self.assertLessEqual(first["docked"], first["dz:terrain:1"])
        self.assertLess(first["dz:terrain:1"], first["dz:terrain:2"])
        self.assertLess(first["dz:terrain:2"], first["dz:map"])
        self.assertLessEqual(first["dz:map"], first["dz:letters:1"])

    def test_skip_respects_a_private_or_ambiguous_draw(self):
        for mode in ("Fog", "Hand", "overlap"):
            with self.subTest(mode=mode):
                self.new_table(setup_data())
                self.check_deal()
                g = self.game
                g.turn(g.find("dz:setup:coin"), 15)
                deck = g.find("dz:supply:treachery")
                if mode == "overlap":
                    self.execute("""
                        second = spawnObjectData({data={Name="CardCustom", GMNotes="dz:supply:treachery",
                            Transform={posX=0,posY=1.6,posZ=4,rotZ=180}}})
                    """)
                else:
                    deck.zones[1] = self.execute(f'return {{type="{mode}"}}')
                g.turn(g.find("dz:setup:coin"), 15)
                self.assertEqual(deck.getPosition().x, 0)
                if mode == "overlap":
                    self.assertEqual(g.second.getPosition().x, 0)

    def test_old_forces_first_opening_keeps_both_sides_out_during_treachery(self):
        self.check_deal()
        g = self.game
        saved = json.loads(g.onSave())
        setup = saved["opening"]
        saved["queue"] = saved.pop("later")
        setup.pop("cardsFirst", None)
        phases = {step["kind"]: step for step in setup["steps"]}
        setup["steps"] = [phases[key] for key in ("forces", "treachery", "storm")]
        setup["index"] = 1
        g.interrupt()
        self.load(json.dumps(saved))
        g.flush()
        tray = g.find("dz:bay:tray:storm")
        deck = g.find("dz:supply:treachery")
        self.assertGreater(deck.getPosition().y, 0)
        g.turn(g.find("dz:setup:coin"), 15)
        self.assertEqual(json.loads(g.onSave())["opening"]["index"], 2)
        self.assertEqual(tray.getGUID(), g.find("dz:bay:tray:storm").getGUID())
        self.assertFalse(deck.getLock())

    def test_completed_setup_removes_only_the_old_traitor_outline_and_caption(self):
        self.check_deal()
        game = self.game
        self.execute("""
            outline = spawnObjectData({data={Name="BlockSquare", GMNotes="dz:setup:slot"}})
            label = spawnObjectData({data={Name="3DText", GMNotes="dz:setup:label"}})
            note = spawnObjectData({data={Name="3DText", Nickname="Traitors"}})
        """)
        deck = game.find("dz:traitors")
        deck.setPosition({1: 13.95, 2: 1.15, 3: 13.95})
        position = to_python(deck.getPosition())
        saved = json.loads(game.onSave())
        saved["opening"]["index"] = len(saved["opening"]["steps"]) + 1
        saved["phaseStep"] = next(i for i, phase in enumerate(saved["phases"]) if phase["id"] == "bidding")
        game.interrupt()
        self.load(json.dumps(saved))
        game.flush()
        self.assertTrue(game.outline.isDestroyed() and game.label.isDestroyed())
        self.assertFalse(game.note.isDestroyed() or deck.isDestroyed())
        self.assertEqual(to_python(deck.getPosition()), position)
        self.assertEqual(deck.getQuantity(), len(LEADERS) * len(SEATS))

    def start_planner_deal(self):
        self.check_deal()
        g = self.game
        g.Player.Red.seated = True
        tile = g.find("dz:setup:coin")
        for _ in json.loads(g.onSave())["opening"]["steps"][:-1]:
            g.turn(tile, 15)
        self.assertTrue(PLANNERS.isdisjoint(g.started.values()))
        g.answerStorm()

    def test_reload_during_planner_arrival_releases_the_temporary_cover(self):
        self.start_planner_deal()
        g = self.game
        for _ in range(600):
            g.flush(1)
            waiting = [piece for piece in g.pending.values() if piece.getGMNotes().startswith("dz:wheel:")]
            if waiting:
                break
        else:
            self.fail("No wheel awaiting its spawn callback")
        for wheel in waiting:
            self.assertLess(wheel.getPosition().y, 0)
            self.assertIn("Grey", wheel.hiders["dz:landing"].values())
        saved = g.onSave()
        g.interrupt()
        self.load(saved)
        g.flush(2000)
        self.assertCountEqual([key for key in g.started.values() if key in PLANNERS], PLANNERS)
        for wheel in waiting:
            self.assertFalse(wheel.isDestroyed())
            self.assertGreater(wheel.getPosition().y, 0)
            self.assertTrue(wheel.getLock())
            self.assertTrue(wheel.interactable)
            self.assertIsNone(wheel.hiders["dz:landing"])

    def test_private_models_load_below_the_table_and_land_under_owner_cover(self):
        self.execute("""
            enableClock()
            local spawn = spawnObjectData
            function spawnObjectData(params)
                local tag = params.data.GMNotes or ""
                local object = spawn(params)
                if tag:match("^dz:wheel:") or tag:match("^dz:dial:") or tag:match("^dz:leader:") then
                    object.initialY = params.data.Transform.posY
                    local movingUntil = 0
                    object.isSmoothMoving = function() return Time.time < movingUntil end
                    local position = object.setPosition
                    object.setPosition = function(p)
                        if p[2] > 0 and not object.firstLanding then
                            object.firstLanding = object.hiders and object.hiders["dz:landing"] or false
                            movingUntil = Time.time + 0.2
                            Wait.frames(function()
                                object.inFlight = object.hiders and object.hiders["dz:landing"]
                            end, 8)
                        end
                        position(p)
                    end
                end
                return object
            end
        """)
        self.start_planner_deal()
        g = self.game
        g.flush(2000)
        self.assertCountEqual(g.started.values(), inventory() | PLANNERS)
        self.assertFalse(list(g.pending.keys()))
        for i, color in enumerate(SEATS, 1):
            for tag in (f"wheel:{color}:advanced", f"dial:{color}:0", f"dial:{color}:1", f"leader:{i}"):
                piece = self.game.find("dz:" + tag)
                self.assertLess(piece.initialY, 0)
                for hidden in [piece.firstLanding, piece.inFlight]:
                    self.assertEqual(set(SEATS) - set(hidden.values()), {color})
                    self.assertIn("Grey", hidden.values())
                self.assertIsNone(piece.hiders["dz:landing"])
                self.assertEqual(piece.getLock(), tag.startswith("wheel:"))

    def test_shields_stay_offscreen_when_the_texture_starts_loading_after_spawn(self):
        game = self.game
        self.execute("""
            function Wait.condition(done, ready)
                if ready() then return done() end
                Wait.frames(function() Wait.condition(done, ready) end, 1)
            end
            local spawn = spawnObjectData
            function spawnObjectData(params)
                if params.data.GMNotes == "dz:shield:1" then
                    local callback = params.callback_function
                    params.callback_function = function(piece)
                        callback(piece)
                        Wait.frames(function() piece.loading_custom = true end, 1)
                    end
                end
                return spawn(params)
            end
        """)
        game.flush(300)
        shield = game.find("dz:shield:1")
        self.assertTrue(shield.loading_custom)
        self.assert_parked(shield)
        self.assertGreater(abs(shield.getPosition().x), 35)
        shield.loading_custom = False
        self.check_deal()
        self.assertGreater(shield.getPosition().y, 0)
        self.assertFalse(len(shield.hidden))

    def test_crests_wait_offscreen_and_land_in_their_sockets_after_the_rim_loads(self):
        game = self.game
        self.execute("""
            enableClock()
            local spawn = spawnObjectData
            function spawnObjectData(params)
                local object = spawn(params)
                if params.data.GMNotes == "dz:inlay:rim" then object.loading_custom = true end
                if (params.data.GMNotes or ""):match("^dz:faction:%d+$") then
                    object.initialY = params.data.Transform.posY
                end
                return object
            end
        """)
        game.flush(300)
        starts = {}
        for i in [1, 2]:
            crest = game.find(f"dz:faction:{i}")
            self.assertLess(crest.initialY, 0)
            self.assertLess(crest.getPosition().y, 0)
            self.assertTrue(crest.getLock() and not crest.interactable)
            self.assertTrue(set(SEATS).issubset(crest.hidden.values()))
            self.assertGreater(abs(crest.getPosition().x), 35)
            target = json.loads(crest.memo.removeprefix("dz:stowed:"))
            starts[i] = (crest.getGUID(), target[3], target[4])
        game.find("dz:inlay:rim").loading_custom = False
        self.check_deal()
        for i, (guid, x, z) in starts.items():
            crest = game.find(f"dz:faction:{i}")
            self.assertEqual(crest.getGUID(), guid)
            self.assertAlmostEqual(crest.getPosition().x, x)
            self.assertAlmostEqual(crest.getPosition().z, z)
            self.assertGreater(crest.getPosition().y, 0)
            self.assertTrue(not crest.getLock() and crest.interactable)
            self.assertFalse(list(crest.hidden.values()))

    def test_reload_restores_in_flight_positions_and_locks(self):
        game = self.game
        self.execute("""
            Time = {time=1}
            local spawn = spawnObjectData
            function spawnObjectData(params)
                local piece = spawn(params)
                piece.isSmoothMoving = function() return true end
                return piece
            end
        """)
        for _ in range(500):
            game.flush(1)
            saved = game.onSave()
            moves = json.loads(saved).get("moving")
            if moves and any(not move["locked"] for move in moves.values()):
                break
        else:
            self.fail("No in-flight piece found")
        moving = [(game.getObjectFromGUID(guid), move) for guid, move in moves.items()]
        for piece, move in moving:
            self.assertTrue(piece.getLock())
            self.assertFalse(piece.interactable)
        game.interrupt()
        self.execute("Time=nil")
        self.load(saved)
        for piece, move in moving:
            self.assertEqual(piece.getLock(), move["locked"])
            self.assertEqual(piece.interactable, move["interactive"])
            self.assertEqual(position_xyz(piece), move["position"])
        self.check_deal()
        self.assertNotIn("moving", json.loads(game.onSave()))

    def test_reload_during_deal(self):
        game = self.game
        halfway = len(inventory()) // 2
        for _ in range(1000):
            game.flush(1)
            if len(game.started) >= halfway and list(game.pending.keys()) and game.finished[1]:
                break
        else:
            self.fail("No in-flight piece midway through the deal")
        saved = game.onSave()
        self.assertTrue(json.loads(saved)["queue"], "The deal must still have unspawned pieces")
        self.assertNotIn("setup:coin", game.started.values())
        game.interrupt()
        self.load(saved)
        self.check_deal()

    def test_reload_while_a_staged_piece_still_has_no_guid(self):
        game = self.game
        self.execute("""
            local spawn = spawnObjectData
            function spawnObjectData(params)
                local piece = spawn(params)
                local guid = piece.getGUID
                piece.getGUID = function()
                    if piece.spawning then return "" end
                    return guid()
                end
                return piece
            end
        """)
        for _ in range(500):
            game.flush(1)
            held = [p for p in game.pending.values() if p.memo and p.memo.startswith("dz:landing:")]
            if held:
                break
        else:
            self.fail("No staged model awaiting a GUID")
        piece = held[0]
        self.assertEqual(piece.getGUID(), "")
        self.assertTrue(piece.getLock())
        position = json.loads(piece.memo.removeprefix("dz:landing:"))
        saved = game.onSave()
        game.interrupt()
        self.load(saved)
        self.assertNotEqual(piece.getGUID(), "")
        self.assertEqual(piece.memo, "")
        self.assertEqual(piece.getLock(), piece.getGMNotes().startswith("dz:wheel:"))
        self.assertTrue(piece.interactable)
        self.assertEqual(position_xyz(piece), position[:3])
        self.check_deal()

    def test_reload_after_last_spawn(self):
        game = self.game
        game.stalled = "shield:1"
        game.flush(300)
        saved = game.onSave()
        self.assertFalse(json.loads(saved)["queue"], "Every piece should already be on the table")
        first = game.find("dz:shield:1")
        second = game.find("dz:items:1")
        self.assertTrue(first.spawning)
        game.discardCallbacks()
        # A faction's extras case can still be fetching its mesh after spawning.
        second.loading_custom = True
        self.load(saved)
        game.flush(120)
        self.assertNotIn("setup:coin", game.started.values())
        first.spawning = False
        game.pending[first.getGUID()] = None
        game.flush(120)
        self.assertNotIn("setup:coin", game.started.values())
        second.loading_custom = False
        self.check_deal()

    def test_missing_callback_warns_without_opening(self):
        game = self.game
        game.stalled = "shield:1"
        messages = []
        game.printToAll = lambda text, *args: messages.append(text)
        game.flush(1799)
        shield = game.find("dz:shield:1")
        self.assertTrue(shield.spawning)
        self.assertNotIn("reload", " ".join(messages).lower())
        messages.clear()
        game.flush(300)
        warning = " ".join(messages)
        self.assertIn(shield.getName(), warning)
        self.assertIn("save", warning.lower())
        self.assertIn("reload", warning.lower())
        self.assertNotIn("setup:coin", game.started.values())


if __name__ == "__main__":
    unittest.main()
