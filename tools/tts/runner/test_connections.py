"""Play through the TypeScript protocol with real Lua event handlers."""

from types import SimpleNamespace
import unittest

from runner.session import Table
from runner.simulation import Simulation
from runner.typescript import dispatch


CARD = {"guid": "abc001"}
SAVE = {
    "ObjectStates": [{"GUID": CARD["guid"], "Name": "Card"}],
    "LuaScript": """
        function onLoad() initial = #Player.getPlayers() end
        function onPlayerConnect(player) joined = player.steam_id end
        function onPlayerChangeColor(color) changed = color end
        function onPlayerDisconnect(player) gone = player.steam_id end
        function onPlayerAction(player) acting = {player.steam_id, player.color} end
    """,
}


class ConnectionsTest(unittest.TestCase):
    def setUp(self):
        self.trace = []
        sim = Simulation()
        self.addCleanup(sim.close)
        run = SimpleNamespace(engine="sim", directory=None, save=SAVE)
        self.table = Table(sim, run, lambda event, **fields: self.trace.append((event, fields)))

    def send(self, *args):
        return dispatch(self.table, *args)

    def test_connections_before_load_and_after_reload(self):
        self.send("join", "alice", "Alice", "Grey")
        self.send("join", "bob", "Bob", "Blue")
        self.send("change_color", "alice", "White")
        self.send("disconnect", "bob")
        self.send("load", None, None)
        self.assertEqual(self.send("eval", "initial"), 1)
        self.assertTrue(self.send("eval", "Player.White.host"))
        self.assertIsNone(self.send("eval", "joined or gone or changed"))

        self.send("join", "bob", "Bob", "Grey")
        self.send("join", "eve", "Eve", "Grey")
        self.assertEqual(self.send("eval", "#Player.getSpectators()"), 2)
        self.assertEqual(self.send("eval", "joined"), "eve")
        self.send("change_color", "eve", "Red")
        self.assertEqual(self.send("eval", "changed"), "Red")
        self.send("disconnect", "eve")
        self.assertEqual(self.send("eval", "{gone, changed}"), ["eve", "Grey"])
        self.send("reload")
        self.assertIsNone(self.send("eval", "joined or gone or changed"))
        self.assertEqual(self.send("eval", "Player.getSpectators()[1].steam_id"), "bob")
        self.send("change_color", "bob", "Red")
        self.send("player", "bob", "flip", CARD)
        self.assertEqual(self.send("eval", "acting"), ["bob", "Red"])
        self.assertEqual([event for event, _ in self.trace[:4]], ["join", "join", "change_color", "disconnect"])
        self.assertEqual(self.trace[0][1]["color"], "Grey")
        self.assertEqual(self.trace[2][1]["previous"], "Grey")
        self.assertEqual([row["id"] for event, row in self.trace if event == "action"], ["bob"])

    def test_bulk_player_cannot_act_as_the_new_occupant_of_their_old_seat(self):
        rows = self.send("seat", ["White", "Red"], {})
        self.assertEqual([row["id"] for row in rows], ["player-1", "player-2"])
        self.send("load", None, None)
        self.send("disconnect", "player-2")
        self.send("join", "eve", "Eve", "Red")
        with self.assertRaisesRegex(ValueError, "not connected"):
            self.send("player", "player-2", "flip", CARD)
        self.send("join", "player-2", "Red", "Grey")
        self.assertEqual(self.send("color", "player-2"), "Grey")
        self.send("player", "eve", "pick_up", CARD)
        self.send("piece", CARD, "expect_held_by", "eve", 0)
        with self.assertRaisesRegex(ValueError, "spectator"):
            self.send("player", "player-2", "flip", CARD)
        with self.assertRaisesRegex(ValueError, "spectator"):
            self.send("player", "player-2", "hand")
        with self.assertRaisesRegex(ValueError, "spectator"):
            self.send("piece", CARD, "expect_held_by", "player-2", 0)
        self.assertEqual(self.send("eval", "acting"), ["eve", "Red"])

    def test_unconfigured_save_cannot_gain_a_host_retroactively(self):
        self.send("load", None, None)
        self.assertEqual(self.send("players"), [])
        self.assertEqual(self.send("color", "White"), "White")
        with self.assertRaisesRegex(RuntimeError, "host before"):
            self.send("join", "host", "Alice", "White")

    def test_host_can_spectate_but_cannot_disconnect(self):
        self.send("join", "host", "Alice", "White")
        self.send("load", None, None)
        self.send("join", "guest", "Bob", "Green")
        self.assertTrue(self.send("eval", "Player.White.host"))
        with self.assertRaisesRegex(ValueError, "occupied"):
            self.send("change_color", "guest", "White")
        self.send("change_color", "host", "Grey")
        self.send("change_color", "guest", "White")
        with self.assertRaisesRegex(RuntimeError, "Host migration"):
            self.send("disconnect", "host")
        self.assertEqual(self.send("local_player")["id"], "host")
        self.assertFalse(self.send("eval", "Player.White.host"))

    def test_lua_seat_change_follows_the_same_player_id(self):
        self.send("seat", ["White", "Red"], {})
        self.send("load", None, None)
        self.send("run", 'assert(Player.Red.changeColor("Green"))')
        self.assertEqual(self.send("color", "player-2"), "Green")
        self.assertEqual([row["color"] for row in self.send("players")], ["White", "Green"])
        self.send("load", None, None)
        self.assertEqual(self.send("color", "player-2"), "Green")
        self.send("join", "eve", "Eve", "Red")
        self.send("reload")
        self.send("player", "player-2", "flip", CARD)
        self.assertEqual(self.send("eval", "acting"), ["player-2", "Green"])

    def test_duplicate_ids_and_names_are_released_on_disconnect(self):
        self.send("join", "host", "Alice", "White")
        self.send("join", "guest", "Bob", "Grey")
        with self.assertRaisesRegex(ValueError, "already connected"):
            self.send("join", "guest", "Evie", "Grey")
        with self.assertRaisesRegex(ValueError, "already in use"):
            self.send("join", "another", "Bob", "Grey")
        self.send("disconnect", "guest")
        self.send("join", "another", "Bob", "Blue")
        self.assertEqual(self.table.player("another").name, "Bob")
