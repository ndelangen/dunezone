"""Run python tools/tts/test-setup.py to exercise the compiled deal with late TTS callbacks."""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, responses, to_python


SEATS = ("White", "Red")
LEADERS = ("One", "Two", "Three")


def setup_data():
    fixtures = responses()
    fixtures["factions/" + "a" * 32]["data"]["extras"] = [fixtures["rulesets/r"]["slots"][0]["asset"]]
    for prefix in ("a", "b"):
        faction = fixtures["factions/" + prefix * 32]
        faction["data"]["leaders"] = [dict(memberId=name, name=name) for name in LEADERS]
        faction["cardbacks"] = dict(traitor="/published/cards/test/back.jpg")
        for kind in ("leaders", "traitors"):
            faction[kind] = [dict(memberId=name, front=f"/published/{kind}/{prefix}/{name}.jpg") for name in LEADERS]
    return fixtures


def inventory():
    pieces = {"map", "terrain:1", "bank", "supply:treachery", "supply:storm", "supply:spice", "setup:coin", "case"}
    for i, color in enumerate(SEATS, 1):
        pieces.update({
            f"private:{color}", f"shield:{i}", f"wheel:{color}:advanced", f"plan:{color}:advanced",
            f"dial:{color}:0", f"dial:{color}:1", f"reserve:{i}:1", f"troop:{i}:1", f"traitors:{i}",
            f"alliance:{i}", f"offerLabel:{i}", f"purse:{i}", f"faction:{i}", f"receive:{i}",
        })
        pieces.update(f"leader:{i}:{name}" for name in LEADERS)
    return pieces


# TTS returns the object before its model finishes loading. Delay alternate callbacks
# so the next piece can finish first. Reload keeps physical objects but loses callbacks.
DELAY = """
local spawn = spawnObjectData
started, finished, pending = {}, {}, {}
function identity(data)
    local key = (data.GMNotes or ""):match("^dz:([^|]+)")
    if key == "private" then return key..":"..data.FogColor end
    if key == "traitors" then return key..(data.Transform.posZ < 0 and ":1" or ":2") end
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
"""


class SetupTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        cls.save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))

    def setUp(self):
        lua = LuaRuntime()
        self.execute = lua.execute
        game = self.game = lua.globals()
        fixtures = setup_data()
        game.fetch = lambda key: json.dumps(fixtures.pop(key))
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        game.expected = lua.table_from(dict.fromkeys(inventory(), True))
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

    def check_deal(self):
        game = self.game
        game.flush(2000)
        self.assertNotIn("queue", json.loads(game.onSave()))
        self.assertFalse(list(game.pending.keys()))
        self.assertIsNone(game.premature, f"Setup began while {game.premature} was still loading")
        started = list(game.started.values())
        self.assertCountEqual(started, inventory())
        self.assertEqual(started[-1], "setup:coin")
        objects = list(game.getObjects().values())
        present = [game.identity(obj.data) for obj in objects]
        self.assertCountEqual((key for key in present if key in game.expected), inventory())
        self.assertTrue({"setup:slot", "setup:label"}.isdisjoint(present))
        zones = [obj.data.FogColor for obj in objects if obj.data.Name == "FogOfWarTrigger"]
        self.assertCountEqual(zones, SEATS)
        for i, color in enumerate(SEATS, 1):
            case = game.find(f"dz:plan:{color}:advanced")
            self.assertTrue(case.getLock())
            self.assertEqual(set(SEATS) - set(case.hidden.values()), {color})
            privacy = started.index(f"private:{color}")
            shield = started.index(f"shield:{i}")
            self.assertLess(max(privacy, shield), started.index(f"plan:{color}:advanced"))
            self.assertLess(max(privacy, shield), started.index(f"traitors:{i}"))
            for name in LEADERS:
                self.assertLess(max(privacy, shield), started.index(f"leader:{i}:{name}"))

    def test_out_of_order_callbacks(self):
        self.check_deal()
        completed = list(self.game.finished.values())
        self.assertNotEqual(completed, sorted(completed), "The test did not reorder any callbacks")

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
        self.assertEqual(deck.getQuantity(), len(LEADERS))

    def test_reload_restores_a_loose_piece_in_flight_without_unlocking_a_private_case(self):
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
            pos = piece.getPosition()
            self.assertEqual([pos.x, pos.y, pos.z], move["position"])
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
        self.assertFalse(piece.getLock())
        self.assertTrue(piece.interactable)
        pos = piece.getPosition()
        self.assertEqual([pos.x, pos.y, pos.z], position)
        self.check_deal()

    def test_reload_after_last_spawn(self):
        game = self.game
        game.stalled = "shield:1"
        game.flush(300)
        saved = game.onSave()
        self.assertFalse(json.loads(saved)["queue"], "Every piece should already be on the table")
        first = game.find("dz:shield:1")
        second = game.find("Extras")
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
