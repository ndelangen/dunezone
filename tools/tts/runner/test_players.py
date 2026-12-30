"""Roster identities and hand transfers in the offline simulator."""

import unittest

from lupa.lua52 import LuaError

from runner.simulation import Simulation


def deck():
    return {
        "GUID": "dec001", "Name": "Deck", "Transform": {"rotZ": 180},
        "DeckIDs": [100, 101, 102, 103],
        "ContainedObjects": [
            {"GUID": f"abc00{i}", "Name": "CardCustom", "CardID": 100 + i} for i in range(4)
        ],
    }


class PlayersTest(unittest.TestCase):
    def setUp(self):
        self.sim = Simulation()
        self.addCleanup(self.sim.close)
        self.sim.roster = [
            {"color": "Red", "name": "Ada", "id": "abc"},
            {"color": "Cobalt", "name": "Sam", "id": "xyz"},
        ]

    def test_roster_available_to_fixtures_and_both_script_scopes(self):
        def verify(lua):
            self.assertEqual(lua.eval("Player.Red.steam_id"), "abc")

        self.sim.setup = verify
        self.sim.load({
            "LuaScript": "function onLoad() names = getSeatedPlayers() end",
            "ObjectStates": [{"GUID": "dec001", "LuaScript": """
                function onLoad() self.setName(Player.getPlayers()[2].steam_name) end
            """}],
        })
        self.assertEqual(self.sim.run("return names"), ["Red", "Cobalt"])
        self.assertEqual(self.sim.run("return Player.Red.host, Player.White.seated"), [True, False])
        self.assertCountEqual(self.sim.run("return Player.getAvailableColors()"), ["Red", "Cobalt"])
        self.assertEqual(self.sim.snapshot()[0]["name"], "Sam")
        self.sim.close()
        self.sim.roster[1]["id"] = "abc"
        with self.assertRaisesRegex(LuaError, "Duplicate player ID"):
            self.sim.load({})

    def test_occupied_colors_stay_available_in_native_order(self):
        self.sim.roster = [{"color": "Green"}, {"color": "Yellow"}]
        self.sim.load({})
        self.assertEqual(self.sim.run("return Player.getAvailableColors()"), ["Yellow", "Green"])
        self.assertEqual(self.sim.run("return Player.getColors()")[-2:], ["Grey", "Black"])

    def test_missing_hand_zone_is_unchanged(self):
        self.sim.load({"ObjectStates": [{"GUID": "abc001", "Name": "HandTrigger", "FogColor": "Red"}]})
        self.sim.run("""
            local pose = {position={1, 2, 3}}
            assert(Player.Red.setHandTransform(pose))
            assert(Player.Red.setHandTransform(pose, 2) == false)
            assert(Player.White.setHandTransform(pose) == false)
            getObjectFromGUID("abc001").destruct()
            assert(Player.Red.setHandTransform(pose) == false)
        """)

    def test_removed_hand_stays_absent_after_reload(self):
        self.sim.load({"ObjectStates": [
            {"GUID": "aaaaaa", "Name": "HandTrigger", "FogColor": "Red"},
            deck(),
        ]})
        self.sim.run("getObjectFromGUID('aaaaaa').destruct()")
        self.assertEqual(self.sim.run("return Player.Red.getHandCount()"), 0)
        self.sim.load(self.sim.capture())
        self.assertEqual(self.sim.run("return Player.Red.getHandCount()"), 0)
        self.assertEqual(self.sim.run("return Player.getAvailableColors()"), ["Cobalt"])
        self.assertFalse(self.sim.run("return getObjectFromGUID('dec001').deal(1, 'Red')"))
        self.assertTrue(self.sim.run("return getObjectFromGUID('dec001').deal(1, 'Cobalt')"))

    def test_roster_has_no_fixed_seat_limit(self):
        self.sim.roster = [{"color": f"Seat{i}"} for i in range(25)]
        self.sim.load({})
        self.assertEqual(self.sim.run("return #Player.getPlayers(), #getSeatedPlayers()"), [25, 25])
        self.assertTrue(self.sim.run("return Player.Seat0.steam_id ~= Player.Seat1.steam_id"))

    def test_deal_round_robin_and_resume_with_same_cards(self):
        self.sim.load({"ObjectStates": [deck()], "LuaScript": """
            function hand(color)
                local ids = {}
                for i, card in ipairs(Player[color].getHandObjects()) do ids[i] = card.getGUID() end
                return ids
            end
            function onLoad() atLoad = hand("Red") end
        """})
        self.sim.run("assert(getObjectFromGUID('dec001').deal(2))")
        self.assertEqual(self.sim.run("return hand('Red')"), ["abc000", "abc002"])
        self.assertEqual(self.sim.run("return hand('Cobalt')"), ["abc001", "abc003"])
        self.assertEqual(len(self.sim.snapshot()), 4)
        self.sim.load(self.sim.capture())
        self.assertEqual(self.sim.run("return atLoad"), ["abc000", "abc002"])
        self.assertEqual(self.sim.run("return hand('Cobalt')"), ["abc001", "abc003"])
        self.sim.run("assert(getObjectFromGUID('abc000').deal(1, 'Cobalt'))")
        self.assertEqual(self.sim.run("return hand('Red')"), ["abc002"])
        self.assertEqual(self.sim.run("return hand('Cobalt')"), ["abc001", "abc003", "abc000"])
        self.sim.run("getObjectFromGUID('abc000').destruct()")
        self.assertEqual(self.sim.run("return hand('Red')"), ["abc002"])
        self.assertEqual(self.sim.run("return hand('Cobalt')"), ["abc001", "abc003"])

    def test_script_can_move_a_card_out_of_a_rotated_hand(self):
        self.sim.load({"ObjectStates": [
            {"GUID": "aaaaaa", "Name": "HandTrigger", "FogColor": "Red",
             "Transform": {"posX": 5, "rotY": 90, "scaleX": 12, "scaleZ": 2}},
            deck(),
        ]})
        self.sim.run("""
            assert(getObjectFromGUID("dec001").deal(1, "Red"))
            card = Player.Red.getHandObjects()[1]
            card.setPosition({5, 0, 4})
        """)
        self.assertEqual(self.sim.run("return #Player.Red.getHandObjects()"), 1)
        self.sim.run("card.setPositionSmooth({0, 0, 4})")
        self.assertEqual(self.sim.run("return #Player.Red.getHandObjects(), #card.getZones()"), [0, 0])
        self.sim.run("card.setPosition({5, 0, 3})")
        self.assertEqual(self.sim.run("return #Player.Red.getHandObjects(), card.getPosition().z"), [1, 3])

    def test_native_save_coordinate_drop_and_scripted_transfer(self):
        self.sim.roster[1]["color"] = "Blue"
        self.sim.load({
            "LuaScript": """
                events = {}
                function onLoad() initial = #Player.Red.getHandObjects() end
                function onObjectEnterZone(z, o) table.insert(events, "+" .. z.getData().FogColor) end
                function onObjectLeaveZone(z, o) table.insert(events, "-" .. z.getData().FogColor) end
            """,
            "ObjectStates": [
                {"GUID": "abc001", "Name": "Card", "Transform": {"posX": -4}},
                {"Name": "HandTrigger", "FogColor": "Red", "Transform": {"posX": -4}},
                {"Name": "HandTrigger", "FogColor": "Blue",
                 "Transform": {"posX": 4, "scaleX": 5, "scaleY": 5, "scaleZ": 5}},
            ],
        })
        self.assertEqual(self.sim.run("return initial, #events"), [1, 0])
        self.sim.perform("Red", "pick_up", "abc001")
        self.sim.perform("Red", "drop", "abc001", [4, 0, 0])
        self.assertEqual(self.sim.run("return #Player.Red.getHandObjects(), #Player.Blue.getHandObjects()"), [0, 1])
        self.sim.run("""
            local card = Player.Blue.getHandObjects()[1]
            card.setPosition({5, 0, 0})
            card.setPositionSmooth({-4, 0, 0})
            assert(Player.Red.getHandObjects()[1] == card and #card.getZones() == 1)
        """)
        self.assertEqual(self.sim.run("return events"), ["-Red", "+Blue", "-Blue", "+Red"])

    def test_overlapping_hands_require_an_explicit_destination(self):
        self.sim.load({"ObjectStates": [
            {"GUID": "abc001", "Name": "CardCustom"},
            {"GUID": "aaaaaa", "Name": "HandTrigger", "FogColor": "Red"},
            {"GUID": "bbbbbb", "Name": "HandTrigger", "FogColor": "Cobalt"},
        ]})
        self.assertEqual(self.sim.run("return #getObjectFromGUID('abc001').getZones()"), 0)
        self.sim.perform("Red", "pick_up", "abc001")
        self.sim.perform("Red", "drop", "abc001", "bbbbbb")
        self.assertEqual(self.sim.run("return #Player.Red.getHandObjects(), #Player.Cobalt.getHandObjects()"), [0, 1])
        self.assertEqual(self.sim.run("return getObjectFromGUID('abc001').getPosition().y"), 0)

    def test_bag_deposit_removes_card_from_hand_before_reload(self):
        self.sim.load({"ObjectStates": [
            {"GUID": "abc001", "Name": "Card"},
            {"GUID": "ba9000", "Name": "Bag"},
            {"GUID": "aaaaaa", "Name": "HandTrigger", "FogColor": "Red"},
        ]})
        self.sim.run("""
            local bag = getObjectFromGUID("ba9000")
            assert(bag.putObject(Player.Red.getHandObjects()[1]) == bag)
            assert(#getObjectFromGUID("aaaaaa").getObjects() == 0)
        """)
        check = "return #Player.Red.getHandObjects(), getObjectFromGUID('ba9000').getQuantity()"
        self.assertEqual(self.sim.run(check), [0, 1])
        self.sim.load(self.sim.capture())
        self.assertEqual(self.sim.run(check), [0, 1])

    def test_hand_zone_order_pickup_and_cleanup(self):
        self.sim.load({
            "LuaScript": """
                function onObjectEnterZone(zone, obj) entered = zone.getGUID() end
                function onObjectLeaveZone(zone, obj) left = obj.getGUID() end
            """,
            "ObjectStates": [
                {"GUID": "cccccc", "Name": "HandTrigger", "FogColor": "Red"},
                {"GUID": "aaaaaa", "Name": "HandTrigger", "FogColor": "Red", "Transform": {"posX": 5}},
                deck(),
            ],
        })
        self.sim.run("assert(getObjectFromGUID('dec001').deal(1, 'Red', 2, true))")
        self.assertEqual(self.sim.run("return entered, Player.Red.getHandCount()"), ["aaaaaa", 2])
        self.sim.load(self.sim.capture())
        self.assertIsNone(self.sim.run("return entered"))
        self.sim.run("""
            local card = Player.Red.getHandObjects(2)[1]
            assert(card == getObjectFromGUID("abc003") and card.getPosition().x == 5)
            assert(card.getZones()[1] == getObjectFromGUID("aaaaaa"))
            assert(card.getZones()[1].getObjects()[1] == card)
        """)
        self.sim.perform("Red", "pick_up", "abc003")
        self.assertEqual(self.sim.run("return left, #Player.Red.getHandObjects(2)"), ["abc003", 0])
        self.assertEqual(self.sim.run("return Player.Red.getHoldingObjects()[1].getGUID()"), "abc003")
        self.assertEqual(self.sim.run("return #getObjectFromGUID('aaaaaa').getObjects()"), 0)
        self.assertEqual(self.sim.run("return #getObjectFromGUID('abc003').getZones()"), 0)
