"""Run python tools/tts/test-setup.py to exercise the compiled deal with late TTS callbacks."""

import json
import unittest

from lupa.lua52 import LuaRuntime

from compiled_table import fresh_save
from setup_deals import OpeningDeals
from setup_decks import SetupDecks
from setup_fixtures import LEADERS, PLANNERS, SEATS, inventory, position_xyz, position_xz, setup_data
from setup_storm import SetupStorm
from test import TABLE, to_python


COIN_KEY = "setup:coin"
FIRST_SHIELD = "dz:shield:1"
LANDING_COVER = "dz:landing"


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


class SetupTest(OpeningDeals, SetupDecks, SetupStorm, unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.save = fresh_save()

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
            game.spawnObjectData(lua.table_from({"data": data}, recursive=True))
        picks = [{"id": prefix * 32, "seat": i, "ready": True} for i, prefix in enumerate(("a", "b"), 1)]
        self.load(json.dumps({"stage": "swap", "count": 2, "rule": "kiss", "picks": picks}))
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
        self.assertEqual(started[-1], COIN_KEY)
        objects = list(game.getObjects().values())
        present = [game.identity(obj.data) for obj in objects]
        self.assertCountEqual((key for key in present if key in game.expected), inventory())
        self.assertTrue({"setup:slot", "setup:label"}.isdisjoint(present))
        self.check_traitor_deck(objects, with_skills)
        self.check_privacy(objects, started)

    def check_traitor_deck(self, objects, with_skills):
        deck, = [o for o in objects if o.getGMNotes() == "dz:traitors"]
        self.assertTrue(deck.is_face_down)
        self.assertEqual(position_xz(deck), (-1.38 if with_skills else 0, 4))
        self.assertEqual(deck.getQuantity(), len(LEADERS) * len(SEATS))
        self.assertEqual(deck.shuffles, 1)

    def check_privacy(self, objects, started):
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
        self.assertEqual(position_xz(control), (x, -4.8))
        # A completed deal leaves only a noninteractive status caption.
        self.assertEqual(g.press(control, color), not control.interactable)
        g.flush()

    def test_out_of_order_callbacks(self):
        self.check_deal()
        completed = list(self.game.finished.values())
        self.assertNotEqual(completed, sorted(completed), "The test did not reorder any callbacks")

    def start_planner_deal(self):
        self.check_deal()
        g = self.game
        g.Player.Red.seated = True
        tile = g.find("dz:setup:coin")
        for _ in json.loads(g.onSave())["opening"]["steps"][:-1]:
            g.turn(tile, 15)
        self.assertTrue(PLANNERS.isdisjoint(g.started.values()))
        g.answerStorm()

    def wait_for_wheels(self):
        g = self.game
        for _ in range(600):
            g.flush(1)
            waiting = [piece for piece in g.pending.values() if piece.getGMNotes().startswith("dz:wheel:")]
            if waiting:
                return waiting
        self.fail("No wheel awaiting its spawn callback")

    def test_reload_during_planner_arrival_releases_the_temporary_cover(self):
        self.start_planner_deal()
        g = self.game
        waiting = self.wait_for_wheels()
        for wheel in waiting:
            self.assertLess(wheel.getPosition().y, 0)
            self.assertIn("Grey", wheel.hiders[LANDING_COVER].values())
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
            self.assertIsNone(wheel.hiders[LANDING_COVER])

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
                self.check_landing_cover(tag, color)

    def check_landing_cover(self, tag, color):
        piece = self.game.find("dz:" + tag)
        self.assertLess(piece.initialY, 0)
        for hidden in [piece.firstLanding, piece.inFlight]:
            self.assertEqual(set(SEATS) - set(hidden.values()), {color})
            self.assertIn("Grey", hidden.values())
        self.assertIsNone(piece.hiders[LANDING_COVER])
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
        shield = game.find(FIRST_SHIELD)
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
            self.assertTrue(crest.getLock())
            self.assertFalse(crest.interactable)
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
            self.assertFalse(crest.getLock())
            self.assertTrue(crest.interactable)
            self.assertFalse(list(crest.hidden.values()))

    def wait_for_moving_pieces(self):
        game = self.game
        for _ in range(500):
            game.flush(1)
            saved = game.onSave()
            moves = json.loads(saved).get("moving")
            if moves and any(not move["locked"] for move in moves.values()):
                return saved, [(game.getObjectFromGUID(guid), move) for guid, move in moves.items()]
        self.fail("No in-flight piece found")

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
        saved, moving = self.wait_for_moving_pieces()
        for piece, _ in moving:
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

    def test_save_omits_phase_step_until_the_track_starts(self):
        for has_phases in (True, False):
            with self.subTest(has_phases=has_phases):
                if not has_phases:
                    fixtures = setup_data()
                    fixtures["catalogue"]["phases"] = []
                    self.new_table(fixtures)
                for _ in range(500):
                    self.game.flush(1)
                    saved = json.loads(self.game.onSave())
                    if "map" in saved:
                        break
                else:
                    self.fail("The board never appeared in the save")
                self.assertNotIn("phaseStep", list(saved))
                self.game.flush(1)
                started = json.loads(self.game.onSave())
                self.assertNotIn("lotStep", started["auction"])
                self.assertNotIn("number", started["auction"])
                if has_phases:
                    self.assertEqual(started["phaseStep"], 0)
                else:
                    self.assertNotIn("phaseStep", list(started))

    def test_reload_during_deal(self):
        game = self.game
        halfway = len(inventory()) // 2
        for _ in range(1000):
            game.flush(1)
            if len(game.started) < halfway:
                continue
            if list(game.pending.keys()) and game.finished[1]:
                break
        else:
            self.fail("No in-flight piece midway through the deal")
        saved = game.onSave()
        self.assertTrue(json.loads(saved)["queue"], "The deal must still have unspawned pieces")
        self.assertNotIn(COIN_KEY, game.started.values())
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
        first = game.find(FIRST_SHIELD)
        second = game.find("dz:items:1")
        self.assertTrue(first.spawning)
        game.discardCallbacks()
        # A faction's extras case can still be fetching its mesh after spawning.
        second.loading_custom = True
        self.load(saved)
        game.flush(120)
        self.assertNotIn(COIN_KEY, game.started.values())
        first.spawning = False
        game.pending[first.getGUID()] = None
        game.flush(120)
        self.assertNotIn(COIN_KEY, game.started.values())
        second.loading_custom = False
        self.check_deal()

    def test_missing_callback_warns_without_opening(self):
        game = self.game
        game.stalled = "shield:1"
        messages = []
        game.printToAll = lambda text, *args: messages.append(text)
        game.flush(1799)
        shield = game.find(FIRST_SHIELD)
        self.assertTrue(shield.spawning)
        self.assertNotIn("reload", " ".join(messages).lower())
        messages.clear()
        game.flush(300)
        warning = " ".join(messages)
        self.assertIn(shield.getName(), warning)
        self.assertIn("save", warning.lower())
        self.assertIn("reload", warning.lower())
        self.assertNotIn(COIN_KEY, game.started.values())


if __name__ == "__main__":
    unittest.main()
