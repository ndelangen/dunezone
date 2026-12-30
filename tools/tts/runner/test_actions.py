"""Player actions against saved Global and object scripts."""

import unittest

from lupa.lua52 import LuaError

from runner.simulation import Simulation, xml_nodes


class ActionsTest(unittest.TestCase):
    def setUp(self):
        self.sim = Simulation()
        self.addCleanup(self.sim.close)
        self.sim.roster = [{"color": "White"}, {"color": "Blue"}]

    def load(self, script="", piece=""):
        self.sim.load({
            "LuaScript": script,
            "ObjectStates": [
                {"GUID": "aaa111", "Name": "Card", "LuaScript": piece},
                {"GUID": "bbb222", "Name": "BlockSquare"},
            ],
        })

    def test_hands_visible_on_pickup_and_independent_drops(self):
        self.load("""
            function onLoad() getObjectFromGUID("aaa111").deal(1, "White") end
            function onObjectPickUp(color, obj)
                if obj.type == "Card" then assert(Player[color].getHandObjects()[1] == obj) end
            end
            function onObjectDrop(color, obj) last = {color, obj.getGUID()} end
        """, """
            function onPickUp(color)
                assert(self.held_by_color == color and Player[color].getHandObjects()[1] == self)
            end
            function onDrop(color)
                assert(not self.held_by_color)
                self.setName(color)
            end
        """)
        self.assertTrue(self.sim.perform("White", "pick_up", "aaa111"))
        self.assertEqual(self.sim.run("return #Player.White.getHandObjects()"), 0)
        with self.assertRaisesRegex(LuaError, "already held"):
            self.sim.perform("Blue", "pick_up", "aaa111")
        self.assertTrue(self.sim.perform("Blue", "pick_up", "bbb222"))
        with self.assertRaisesRegex(LuaError, "Blue is not holding aaa111"):
            self.sim.perform("Blue", "drop", "aaa111", [8, 9, 10])
        self.sim.perform("Blue", "drop", None, [2, 3, 4])
        self.assertEqual(self.sim.run("return last"), ["Blue", "bbb222"])
        self.sim.perform("White", "drop", None, "bbb222")
        self.assertEqual(self.sim.run("return last"), ["White", "aaa111"])
        self.assertEqual(self.sim.snapshot()[0], {"guid": "aaa111", "name": "White", "x": 2, "y": 4, "z": 4})

    def test_intercepted_click_and_deleted_pickup_never_drop(self):
        self.load("""
            function onObjectPickUp(_, obj) obj.destruct() end
            function onObjectDrop() error("Unexpected drop") end
        """, """
            function onPlayerAction(player, action, targets)
                if targets[1] == self and action == Player.Action.PickUp then
                    self.setName(player.color)
                    return false
                end
            end
        """)
        self.sim.perform("Blue", "click", "aaa111")
        self.assertEqual(self.sim.snapshot()[0]["name"], "Blue")
        self.assertFalse(self.sim.perform("Blue", "pick_up", "bbb222"))
        self.assertEqual(self.sim.run("return #Player.Blue.getHoldingObjects()"), 0)

    def test_unavailable_pieces_block_physical_events_before_scripts_run(self):
        self.load("""
            function onLoad() card = getObjectFromGUID("aaa111") end
            function onPlayerAction(player) actions = player.color end
            function onObjectNumberTyped() error("Unexpected number") end
        """)
        for setup, reason in [
            ("card.setLock(true)", "locked"),
            ("card.setLock(false) card.interactable = false", "not interactable"),
            ('card.interactable = true card.held_by_color = "White"', "already held"),
        ]:
            self.sim.run(setup)
            for gesture in ["pick_up", "click", "flip", "rotate", "number"]:
                value = 5 if gesture in ("rotate", "number") else None
                with self.subTest(reason=reason, gesture=gesture), self.assertRaisesRegex(LuaError, reason):
                    self.sim.perform("Blue", gesture, "aaa111", value)
        self.assertIsNone(self.sim.run("return actions"))
        self.sim.perform("White", "flip", "aaa111")
        self.assertEqual(self.sim.run("return actions, card.is_face_down"), ["White", True])

    def test_rotation_direction_veto_and_number_reach_both_scripts(self):
        self.load("""
            function onPlayerAction(player, action, targets)
                assert(player == Player.Blue)
                return action ~= Player.Action.RotateIncrementalRight
            end
            function onObjectRotate(piece, ...) turn = {piece.getGUID(), ...} end
            function onObjectNumberTyped(piece, ...) typed = {piece.getGUID(), ...} end
        """, """
            function onRotate(...) self.setVar("turn", {...}) end
            function onNumberTyped(...) self.setVar("typed", {...}) end
        """)
        self.sim.perform("Blue", "rotate", "aaa111", -15)
        self.sim.perform("Blue", "rotate", "aaa111", 30)
        self.sim.perform("Blue", "number", "aaa111", 2)
        for field, event in [("turn", [345, 0, "Blue", 0, 0]), ("typed", ["Blue", 2, False])]:
            self.assertEqual(self.sim.run("return " + field), ["aaa111", *event])
            self.assertEqual(self.sim.run(f"return getObjectFromGUID('aaa111').getVar('{field}')"), event)

    def test_only_global_and_the_target_can_veto_rotation(self):
        self.load("""
            function tryObjectRotate(_, spin) return spin ~= 20 end
        """, """
            function tryObjectRotate() error("Global only") end
            function tryRotate(spin) return spin ~= 30 end
        """)
        for delta in [10, 10, 20]:
            self.sim.perform("Blue", "rotate", "aaa111", delta)
        self.assertEqual(self.sim.run("return getObjectFromGUID('aaa111').getRotation().y"), 10)

    def test_dropping_during_pickup_keeps_the_card_inside_its_hand(self):
        self.sim.load({
            "LuaScript": "function onObjectPickUp(_, card) card.drop() end",
            "ObjectStates": [
                {"GUID": "aaa111", "Name": "Card"},
                {"GUID": "ccc333", "Name": "HandTrigger", "FogColor": "White",
                 "Transform": {"scaleX": 6, "scaleY": 4, "scaleZ": 6}},
            ],
        })
        self.assertFalse(self.sim.perform("White", "pick_up", "aaa111"))
        self.sim.run("""
            assert(#Player.White.getHoldingObjects() == 0)
            assert(Player.White.getHandObjects()[1].getGUID() == "aaa111")
        """)

    def test_pickup_callback_can_deal_the_card_to_another_hand(self):
        self.load("""
            function onLoad() getObjectFromGUID("aaa111").deal(1, "White") end
            function onObjectPickUp(_, card) card.deal(1, "Blue") end
        """)
        self.assertFalse(self.sim.perform("White", "pick_up", "aaa111"))
        self.sim.run("""
            assert(#Player.White.getHoldingObjects() == 0 and #Player.White.getHandObjects() == 0)
            assert(Player.Blue.getHandObjects()[1].getGUID() == "aaa111")
        """)

    def test_number_draws_only_when_no_handler_consumes_the_key(self):
        self.sim.load({
            "LuaScript": "function onObjectNumberTyped(_, _, n) return n == 1 end",
            "ObjectStates": [{
                "Name": "Deck", "GUID": "dec001",
                "LuaScript": "function onNumberTyped(_, n) return n == 3 end",
                "DeckIDs": [100, 101, 102, 103],
                "ContainedObjects": [
                    {"GUID": f"abc00{i}", "Name": "CardCustom", "CardID": 100 + i} for i in range(4)
                ],
            }],
        })
        for number, expected in [(1, 0), (3, 0), (2, 2)]:
            self.sim.perform("Blue", "number", "dec001", number)
            self.assertEqual(self.sim.run("return #Player.Blue.getHandObjects()"), expected)
        self.assertEqual(self.sim.run("return #Player.White.getHandObjects()"), 0)

    def test_classic_buttons_invoke_the_declared_owner(self):
        self.load("""
            function globalButton(piece, color, alt) last = {piece.getGUID(), color, alt} end
        """, """
            function onLoad()
                self.setLock(true)
                self.createButton({function_owner=self, click_function="press", label="Choose"})
                self.createButton({function_owner=Global, click_function="globalButton", label=""})
            end
            function press(piece, color, alt)
                assert(self == piece and alt == false)
                self.setName(color)
            end
        """)
        self.sim.perform("White", "click", "aaa111", "Choose")
        self.assertEqual(self.sim.snapshot()[0]["name"], "White")
        self.sim.perform("Blue", "click", "aaa111")
        self.assertEqual(self.sim.run("return last"), ["aaa111", "Blue", False])

    def test_global_ui_respects_every_parent_and_live_attribute_updates(self):
        self.load("""
            function onLoad()
                UI.setXml([[
                    <Panel id="outer" visibility="White">
                        <Panel visibility="Blue|Host" raycastTarget="false">
                            <Button id="next" onClick="pressed">Next</Button>
                        </Panel>
                    </Panel>
                ]])
            end
            function pressed(player) last = player.color end
        """)
        with self.assertRaisesRegex(LuaError, "No clickable UI element next for Blue"):
            self.sim.perform("Blue", "ui", None, "next")
        self.assertIsNone(self.sim.run("return last"))
        self.sim.perform("White", "ui", None, "next")
        self.assertEqual(self.sim.run("return last"), "White")
        self.sim.run('UI.setAttribute("outer", "visibility", "Red|Blue")')
        self.sim.perform("Blue", "ui", None, "next")
        self.assertEqual(self.sim.run("return last"), "Blue")
        for target in ["outer", "next"]:
            for key in ["active", "interactable"]:
                self.sim.run(f'UI.setAttribute("{target}", "{key}", false)')
                with self.assertRaisesRegex(LuaError, "No clickable UI element"):
                    self.sim.perform("Blue", "ui", None, "next")
                self.sim.run(f'UI.setAttribute("{target}", "{key}", "true")')

    def test_object_ui_only_matches_accessible_ids_and_labels_on_locked_pieces(self):
        self.load("", """
            function onLoad()
                self.setLock(true)
                UI.setXml([[
                    <Panel visibility="White">
                        <Text id="secret" onClick="pressed">Secret</Text>
                        <Text id="private" onClick="pressed">Choose</Text>
                    </Panel>
                    <Panel active="false"><Button id="off" onClick="pressed">Choose</Button></Panel>
                    <Text id="pass" raycastTarget="false" onClick="pressed">Choose</Text>
                    <Button id="disabled" interactable="false" onClick="pressed">Choose</Button>
                    <Button id="public" visibility="Blue" onClick="pressed">Choose</Button>
                ]])
            end
            function pressed(player, button, id) self.setName(id) end
        """)
        for label in ["secret", "Secret", "off", "pass", "disabled"]:
            with self.assertRaisesRegex(LuaError, "No clickable UI element"):
                self.sim.perform("Blue", "click", "aaa111", label)
        self.sim.perform("Blue", "click", "aaa111", "Choose")
        self.assertEqual(self.sim.snapshot()[0]["name"], "public")
        self.sim.perform("White", "click", "aaa111", "Choose")
        self.assertEqual(self.sim.snapshot()[0]["name"], "private")

    def test_live_xml_changes_do_not_replace_saved_layout(self):
        original = '<Panel><Text id="id">Original</Text></Panel>'
        self.sim.load({"XmlUI": original})
        self.sim.run("""
            UI.setXml('<Panel><Text id="id">Replaced</Text><Text>  +1  </Text></Panel>')
            UI.setAttribute("id", "visibility", "Red|Blue")
            UI.setValue("id", "Me & you")
        """)
        text, other = xml_nodes(self.sim.run("return UI.getXml()"))[0]["children"]
        self.assertEqual(text["attributes"]["visibility"], "Red|Blue")
        self.assertEqual(text["value"], "Me & you")
        self.assertEqual(other["value"], "  +1  ")
        self.assertEqual(self.sim.run("return UI.getValue('id')"), "Me & you")
        self.sim.load(self.sim.capture())
        self.assertEqual(self.sim.run("return UI.getValue('id')"), "Original")

    def test_ui_uses_player_identity_and_rejects_ambiguous_text(self):
        self.load("""
            function onLoad()
                UI.setXml('<Panel><Button id="next" onClick="pressed">Next</Button></Panel>')
            end
            function pressed(player, button, id) last = {player == Player.Blue, button, id} end
        """, """
            function onLoad()
                UI.setXml([[
                    <Panel>
                        <Text id="left" onClick="Global/pressed">Pay</Text>
                        <Text id="right" onClick="Global/pressed">Pay</Text>
                        <Text id="cancel" onClick="Global/pressed">Cancel</Text>
                    </Panel>
                ]])
            end
        """)
        self.sim.perform("Blue", "ui", None, "next")
        self.assertEqual(self.sim.run("return last"), [True, "-1", "next"])
        with self.assertRaisesRegex(LuaError, "Multiple controls"):
            self.sim.perform("Blue", "click", "aaa111", "Pay")
        self.sim.perform("Blue", "click", "aaa111", "right")
        self.assertEqual(self.sim.run("return last"), [True, "-1", "right"])
        self.sim.perform("White", "click", "aaa111", "Cancel")
        self.assertEqual(self.sim.run("return last"), [False, "-1", "cancel"])
