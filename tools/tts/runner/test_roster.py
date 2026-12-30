"""Connection changes in the simulated TTS player manager."""

import unittest

from lupa.lua52 import LuaError

from runner.simulation import Simulation


class RosterTest(unittest.TestCase):
    def setUp(self):
        self.sim = Simulation()
        self.addCleanup(self.sim.close)

    def test_spectator_identities_and_object_events_after_late_join(self):
        self.sim.roster = []
        self.sim.load({"ObjectStates": [{"GUID": "aaaaaa", "LuaScript": """
            events = {}
            function onPlayerConnect(p) table.insert(events, "+" .. p.steam_id) end
            function onPlayerChangeColor(color)
                table.insert(events, color .. "/" .. #getSeatedPlayers())
            end
            function onPlayerDisconnect(p) table.insert(events, "-" .. p.steam_id .. p.color) end
        """}]})
        self.sim.join({"color": "Grey", "name": "Ada", "id": "a"})
        self.sim.join({"color": "Grey", "name": "Sam", "id": "b"})
        self.sim.run("""
            local a, b = table.unpack(Player.getSpectators())
            assert(a.host and not b.host)
            assert(not a.seated and #getSeatedPlayers() == 0 and #Player.getPlayers() == 2)
            assert(b.changeColor("Red"))
            assert(Player.Red.steam_id == "b" and Player.Red.steam_name == "Sam")
            assert(not a.changeColor("Red") and #Player.getSpectators() == 1)
        """)
        self.assertEqual(self.sim.connections()[1]["color"], "Red")
        self.sim.disconnect("b")
        self.assertEqual(self.sim.run("return getObjectFromGUID('aaaaaa').getVar('events')"),
                         ["+a", "+b", "Red/1", "-bRed", "Grey/0"])
        self.sim.run("assert(not Player.Red.seated and not Player.Red.steam_id)")

    def test_action_callbacks_cannot_leave_a_piece_held_by_a_vacant_seat(self):
        self.sim.roster = [{"id": "one", "color": "White"}]
        self.sim.load({"LuaScript": """
            function onPlayerAction(p) assert(p.changeColor("Red")) end
        """, "ObjectStates": [{"Name": "BlockSquare", "GUID": "abcdef"}]})
        self.assertFalse(self.sim.perform("White", "pick_up", "abcdef"))
        self.sim.run("""
            assert(getObjectFromGUID("abcdef").held_by_color == nil)
            onPlayerAction = nil
            function tryObjectRotate() Player.Red.changeColor("Blue") end
        """)
        self.sim.perform("Red", "flip", "abcdef")
        self.sim.run("""
            assert(not getObjectFromGUID("abcdef").is_face_down)
            function onObjectPickUp() Player.Blue.changeColor("Grey") end
        """)
        self.assertFalse(self.sim.perform("Blue", "pick_up", "abcdef"))
        self.sim.run("assert(getObjectFromGUID('abcdef').held_by_color == nil)")

    def test_drop_callback_cannot_steal_a_seat_during_color_change(self):
        self.sim.roster = [{"id": "one", "color": "White"}, {"id": "two", "color": "Blue"}]
        self.sim.load({"LuaScript": """
            function onObjectDrop(color)
                assert(Player[color].steam_id == "one")
                assert(not Player.Blue.changeColor("Red"))
                assert(not Player.White.changeColor("Yellow"))
            end
        """, "ObjectStates": [{"Name": "BlockSquare", "GUID": "abcdef"}]})
        self.sim.perform("White", "pick_up", "abcdef")
        self.sim.change_color("one", "Red")
        self.assertEqual([p["color"] for p in self.sim.connections()], ["Red", "Blue"])
        self.sim.run("assert(Player.Red.steam_id == 'one' and Player.Blue.steam_id == 'two')")

    def test_invalid_moves_are_atomic_and_held_pieces_drop_on_departure(self):
        self.sim.roster = [{"id": "one", "color": "White"}, {"id": "two", "color": "Blue"}]
        self.sim.load({"LuaScript": """
            dropped = {}
            function onObjectDrop(color, piece)
                assert(not piece.held_by_color)
                table.insert(dropped, color)
            end
        """, "ObjectStates": [{"Name": "BlockSquare", "GUID": "abcdef"}]})
        self.sim.perform("White", "pick_up", "abcdef")
        with self.assertRaisesRegex(LuaError, "occupied"):
            self.sim.change_color("one", "Blue")
        with self.assertRaisesRegex(LuaError, "Duplicate player color"):
            self.sim.join({"id": "three", "color": "Blue"})
        self.sim.run("assert(#Player.White.getHoldingObjects() == 1 and #dropped == 0)")
        self.sim.change_color("one", "Red")
        self.sim.run("assert(not Player.White.host and Player.Red.host)")
        self.sim.perform("Red", "pick_up", "abcdef")
        self.sim.disconnect("one")
        self.assertEqual(self.sim.run("return dropped"), ["White", "Red"])
        self.sim.perform("Blue", "pick_up", "abcdef")
        self.sim.load(self.sim.capture())
        self.sim.run("assert(not Player.Blue.host and #Player.getPlayers() == 1)")

    def test_empty_seats_retain_real_and_virtual_hands_across_reload(self):
        self.sim.roster = [{"id": "a", "color": "Blue"}, {"id": "b", "color": "Sand", "host": True}]
        self.sim.load({"ObjectStates": [
            {"Name": "HandTrigger", "FogColor": "Blue", "Transform": {"posX": 5}},
            {"Name": "Card", "GUID": "111111", "Transform": {"posX": 5}},
            {"Name": "Card", "GUID": "222222"},
        ]})
        self.sim.run("""
            assert(not Player.Blue.host and Player.Sand.host)
            assert(getObjectFromGUID("222222").deal(1, "Sand"))
        """)
        self.sim.change_color("a", "Grey")
        self.sim.disconnect("a")
        self.sim.disconnect("b")
        self.sim.load(self.sim.capture())
        self.assertEqual(self.sim.connections(), [])
        self.sim.join({"id": "b", "color": "Blue"})
        self.sim.join({"id": "c", "color": "Sand"})
        self.sim.run("""
            assert(Player.Blue.getHandObjects()[1].getGUID() == "111111")
            assert(Player.Sand.getHandObjects()[1].getGUID() == "222222")
        """)
