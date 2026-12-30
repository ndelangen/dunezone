"""Portable save and scheduler checks for the Linux simulation backend."""

import unittest

from lupa.lua52 import LuaError

from runner.simulation import Simulation


class SimulationTest(unittest.TestCase):
    def setUp(self):
        self.sim = Simulation()
        self.addCleanup(self.sim.close)

    def test_script_state_survives_fresh_load_with_saved_guids(self):
        counter = """
            function onLoad(saved)
                assert(self == getObjectFromGUID(self.getGUID()))
                assert(private == nil)
                total = tonumber(saved)
            end
            function add(delta)
                total = total + delta
                Global.call("record", total)
                return total
            end
            function onSave() return tostring(total) end
        """
        save = {
            "LuaScript": """
                private = 1
                function onLoad(saved) status = saved end
                function record(value) status = "turn " .. value end
                function onSave() return status end
            """,
            "LuaScriptState": "opening",
            "ObjectStates": [
                {"Name": "BlockSquare", "GUID": key, "LuaScript": counter, "LuaScriptState": "3"}
                for key in ["abc123", "abc456"]
            ],
        }
        self.sim.load(save)
        self.assertEqual(self.sim.run("return Global.getVar('status')"), "opening")
        self.assertEqual(self.sim.run("return getObjectFromGUID('abc123').call('add', 2)"), 5)
        self.sim.run("Wait.frames(function() error('stale callback') end, 2)")
        self.sim.load(self.sim.capture())
        self.sim.advance(3)
        self.assertEqual(self.sim.run("return status"), "turn 5")
        self.assertEqual(self.sim.run("return getObjectFromGUID('abc123').getVar('total')"), 5)
        self.assertEqual(self.sim.run("return getObjectFromGUID('abc456').getVar('total')"), 3)
        self.assertEqual(save["LuaScriptState"], "opening")

    def test_clock_callbacks_conditions_timeout_and_cancellation(self):
        self.sim.load({"LuaScript": """
            order = ""
            function add(x) order = order .. x end
            function onLoad()
                Wait.frames(function() add("a") end, 2)
                Wait.frames(function() add("b") end, 2)
                Wait.condition(function() add("c") end, function() return order == "ab" end)
                Wait.condition(function() error("too early") end, function() return false end,
                    0.1, function() add("d") end)
                local id = Wait.frames(function() error("cancelled") end)
                Wait.stop(id)
                Wait.time(function() add("e") end, 0.25, 2)
            end
        """})
        self.sim.advance(1)
        self.assertEqual(self.sim.run("return order"), "")
        self.sim.advance(5)
        self.assertEqual(self.sim.run("return order"), "abcd")
        self.sim.advance(24)
        self.assertEqual(self.sim.run("return order, Time.time"), ["abcdee", 0.5])
        self.sim.run("Wait.time(function() error('cancelled') end, 1, -1) Wait.stopAll()")
        self.sim.advance(90)
        self.assertEqual(self.sim.run("return order"), "abcdee")

    def test_spawn_update_destroy_and_snapshot(self):
        self.sim.load({"LuaScript": """
            function onObjectSpawn(o) o.setName("spawned") end
            function onObjectDestroy(o) destroyed = o.getGUID() end
            function onLoad()
                cube = spawnObjectData({data={
                    Name="BlockSquare", GUID="c0ffee", LuaScript=[[
                    local updates = 0
                    function onUpdate()
                        updates = updates + 1
                        self.setDescription(tostring(updates))
                    end
                    ]]}, position={x=2,y=3,z=4}})
            end
        """})
        self.sim.advance(3)
        self.assertEqual(self.sim.snapshot(), [{"guid": "c0ffee", "name": "spawned", "x": 2, "y": 3, "z": 4}])
        self.assertEqual(self.sim.run("return cube.getDescription()"), "3")
        self.sim.run("destroyObject(cube)")
        self.sim.advance(1)
        self.assertEqual(self.sim.snapshot(), [])
        self.assertEqual(self.sim.run("return destroyed, cube.getDescription()"), ["c0ffee", "3"])
        self.assertEqual(self.sim.capture()["ObjectStates"], [])

    def test_upright_piece_stays_upright_on_both_flip_paths(self):
        self.sim.load({"ObjectStates": [{"GUID": "faced0", "Name": "Card", "Transform": {"rotZ": 90}}]})
        self.sim.flip("faced0")
        self.assertEqual(self.sim.run("return getObjectFromGUID('faced0').getRotation().z"), 90)
        self.sim.run("getObjectFromGUID('faced0').flip()")
        self.assertEqual(self.sim.run("return getObjectFromGUID('faced0').getRotation().z"), 90)

    def test_face_down_uses_wrapped_roll_for_flips_and_attachments(self):
        self.sim.load({"ObjectStates": [
            {"GUID": "faced0", "Name": "Card", "Transform": {"rotZ": 179.99999}},
            {"GUID": "faced1", "Name": "BlockSquare", "Transform": {"posX": 1, "posY": 2}},
        ]})
        self.sim.run("""
            card = getObjectFromGUID("faced0")
            assert(card.is_face_down)
            card.addAttachment(getObjectFromGUID("faced1"))
            assert(card.getData().ChildObjects[1].Transform.posX == -1)
            card.setRotation({x=0, y=0, z=540})
            assert(card.is_face_down and card.positionToWorld({1, 2, 0})[2] == -2)
            assert(card.removeAttachment(0).getPosition().x == 1)
            card.setRotationSmooth({0, 0, -0.00001})
            assert(not card.is_face_down)
        """)
        self.sim.flip("faced0")
        self.assertTrue(self.sim.run("return card.is_face_down"))
        self.assertFalse(self.sim.run("card.flip() return card.is_face_down"))

    def test_state_change_reaches_global_observers_and_new_state_once(self):
        self.sim.load({
            "LuaScript": """
                seen = {}
                function record(event) table.insert(seen, event) end
                function onObjectStateChange(o, previous)
                    record(previous .. "->" .. o.getGUID())
                end
            """,
            "ObjectStates": [
                {"GUID": "aaaaaa", "States": {"2": {"GUID": "bbbbbb", "LuaScript": """
                    function onObjectStateChange(o, old) Global.call("record", o == self) end
                    function onStateChange(old) Global.call("record", old) end
                """}}},
                {"GUID": "cccccc", "LuaScript": """
                    function onObjectStateChange(o, old) Global.call("record", o.getGUID()) end
                """},
            ],
        })
        self.sim.run("getObjectFromGUID('aaaaaa').setState(2)")
        self.assertEqual(self.sim.run("return seen"), ["aaaaaa->bbbbbb", "bbbbbb", True, "aaaaaa"])

    def test_vector_lines_use_saved_points3_and_script_points(self):
        self.sim.load({"ObjectStates": [{"GUID": "aaaaaa", "Name": "BlockSquare"}]})
        self.sim.run("""
            local lines = {{points={{1,2,3}, {x=4,y=5,z=6}}, thickness=0.25, loop=true}}
            getObjectFromGUID("aaaaaa").setVectorLines(lines)
            Global.setVectorLines(lines)
            lines[1].points[1][1] = 9
        """)
        save = self.sim.capture()
        line = save["ObjectStates"][0]["AttachedVectorLines"][0]
        self.assertEqual(line, save["VectorLines"][0])
        self.assertNotIn("points", line)
        self.assertEqual(line["points3"][0], {"x": 1, "y": 2, "z": 3})
        self.sim.load(save)
        self.sim.run("""
            local obj = getObjectFromGUID("aaaaaa")
            local line = obj.getVectorLines()[1]
            assert(line.loop and line.thickness == 0.25 and line.points3 == nil)
            assert(line.points[2].z == 6 and Global.getVectorLines()[1].points[1].x == 1)
            line.points[1].x = 9
            assert(obj.getVectorLines()[1].points[1].x == 1)
            obj.setVectorLines({})
        """)
        self.sim.load(self.sim.capture())
        self.assertEqual(self.sim.run("return #getObjectFromGUID('aaaaaa').getVectorLines()"), 0)

    def test_flip_respects_both_vetoes_and_reports_result(self):
        self.sim.load({
            "LuaScript": """
                function tryObjectRotate(_, _, _, color) return color ~= "Red" end
                function onObjectRotate(o, _, z, color, _, old)
                    last = {o.getGUID(), z, color, old}
                end
            """,
            "ObjectStates": [{"Name": "BlockSquare", "GUID": "ba5e00", "LuaScript": """
                function tryRotate(_, _, color) return color ~= "Blue" end
                function onRotate() self.setName("rotated") end
            """}],
        })
        self.sim.flip("ba5e00", "Blue")
        self.sim.flip("ba5e00", "Red")
        self.assertIsNone(self.sim.run("return last"))
        self.sim.flip("ba5e00")
        self.assertEqual(self.sim.run("return last"), ["ba5e00", 180, "White", 0])
        self.assertEqual(self.sim.snapshot()[0]["name"], "rotated")

    def test_errors_include_script_and_callback(self):
        with self.assertRaisesRegex(LuaError, "abc123.lua"):
            self.sim.load({"ObjectStates": [{"GUID": "abc123", "LuaScript": "function onLoad()"}]})
        self.sim.load({"LuaScript": "Wait.frames(function() error('bad draw') end, 2)"})
        self.sim.advance(1)
        with self.assertRaisesRegex(LuaError, "Global.lua:1: bad draw"):
            self.sim.advance(1)

    def test_duplicate_guids_fail_at_load(self):
        with self.assertRaisesRegex(LuaError, "Duplicate saved GUID"):
            self.sim.load({"ObjectStates": [{"GUID": "abc123"}, {"GUID": "abc123"}]})

    def test_spawn_reserves_nested_piece_attachment_and_state_guids(self):
        piece = {
            "GUID": "000001", "Name": "BlockSquare",
            "ChildObjects": [{"GUID": "000002", "Name": "BlockSquare"}],
            "States": {"2": {"GUID": "000003", "Name": "BlockSquare"}},
        }
        self.sim.load({"ObjectStates": [
            {"Name": "BlockSquare"},
            {"GUID": "ba9000", "Name": "Bag", "ContainedObjects": [piece]},
        ]})
        self.sim.run("""
            local fresh = spawnObject({type="BlockSquare"})
            local piece = getObjectFromGUID("ba9000").takeObject({guid="000001"})
            assert(piece.getGUID() == "000001")
            assert(piece.removeAttachment(0).getGUID() == "000002")
            assert(piece.setState(2).getGUID() == "000003")
            assert(getObjectFromGUID(fresh.getGUID()) == fresh)
        """)
        self.assertEqual(len(self.sim.snapshot()), 5)

    def test_attachments_survive_capture_and_detach_in_world_space(self):
        self.sim.load({"ObjectStates": [
            {"GUID": "aaaaaa", "Name": "BlockSquare", "Transform": {"posX": 5, "rotY": 90, "scaleZ": 2}},
            {"GUID": "bbbbbb", "Name": "BlockSquare", "Nickname": "marker", "GMNotes": "icon",
             "Transform": {"posX": 9, "rotY": 120},
             "LuaScript": "function onSave() return 'attached' end"},
        ]})
        self.sim.run("""
            local base = getObjectFromGUID("aaaaaa")
            base.addAttachment(getObjectFromGUID("bbbbbb"))
            assert(not getObjectFromGUID("bbbbbb"))
            assert(base.getData().ChildObjects[1].GUID == "bbbbbb")
        """)
        saved = self.sim.capture()
        self.assertEqual(len(saved["ObjectStates"]), 1)
        pose = saved["ObjectStates"][0]["ChildObjects"][0]["Transform"]
        self.assertAlmostEqual(pose["posZ"], 2)
        self.assertEqual(pose["rotY"], 30)
        self.sim.load(saved)
        self.sim.run("""
            local base = getObjectFromGUID("aaaaaa")
            local part = base.getAttachments()[1]
            assert(part.guid == "bbbbbb" and part.name == "marker" and part.gm_notes == "icon")
            base.setPosition({8, 0, 0})
            local obj = base.removeAttachment(part.index)
            assert(obj.script_state == "attached" and obj.getRotation().y == 120)
            assert(#base.getAttachments() == 0)
        """)
        self.assertAlmostEqual(self.sim.run("return getObjectFromGUID('bbbbbb').getPosition().x"), 12)

    def test_script_random_uses_a_portable_seeded_sequence(self):
        self.sim.load({})
        draw = "return math.random(), math.random(1000), math.random(-1000, 1000)"
        expected = [(42 * 48271 - 1) / 2147483646, 572, -487]
        self.assertEqual(self.sim.run(draw), expected)
        self.assertEqual(self.sim.run("math.randomseed(42) " + draw), expected)

    def test_spawn_and_get_data_detach_nested_values(self):
        self.sim.load({"ObjectStates": [{
            "GUID": "aaaaaa", "Name": "BlockSquare", "Nickname": "source", "Transform": {"posX": 1},
        }]})
        self.sim.run("""
            local source = getObjectFromGUID("aaaaaa")
            local data = source.getData()
            data.Transform.posX = 2
            assert(source.getPosition().x == 1)
            local clone = spawnObjectData({data=data})
            assert(clone.getPosition().x == 2 and clone.getGUID() ~= data.GUID)
            clone.setName("clone")
            clone.setPosition({3, 0, 0})
            assert(data.Nickname == "source" and data.Transform.posX == 2)
        """)
        self.sim.load(self.sim.capture())
        self.assertEqual(self.sim.run("return getObjectFromGUID('aaaaaa').getName()"), "source")
        self.assertEqual({o["name"]: o["x"] for o in self.sim.snapshot()}, {"source": 1, "clone": 3})

    def test_destroy_notifies_all_scripts_before_owner_cleanup(self):
        self.sim.load({
            "LuaScript": """
                seen = ""
                function record(event) seen = seen .. event end
                function onObjectDestroy(o) record("global ") end
            """,
            "ObjectStates": [
                {"GUID": "aaaaaa", "LuaScript": """
                    function onDestroy()
                        assert(self == getObjectFromGUID(self.getGUID()))
                        Global.call("record", "owner")
                        self.destruct()
                    end
                """},
                {"GUID": "bbbbbb", "LuaScript": """
                    function onObjectDestroy(o) Global.call("record", o.getGUID() .. " ") end
                """},
            ],
        })
        self.sim.run("local o = getObjectFromGUID('aaaaaa') destroyObject(o) o.destruct()")
        self.assertEqual(self.sim.run("return seen"), "global aaaaaa owner")
        self.assertEqual([o["guid"] for o in self.sim.snapshot()], ["bbbbbb"])

    def test_destroy_can_be_retried_after_a_callback_error(self):
        self.sim.load({"ObjectStates": [{"GUID": "c0ffee"}]})
        with self.assertRaisesRegex(LuaError, "callback failed"):
            self.sim.run("""
                function onObjectDestroy() error("callback failed") end
                destroyObject(getObjectFromGUID("c0ffee"))
            """)
        self.sim.run('onObjectDestroy = nil; getObjectFromGUID("c0ffee").destruct()')
        self.assertEqual(self.sim.snapshot(), [])

    def test_attached_snap_points_survive_capture(self):
        self.sim.load({
            "ObjectStates": [{"GUID": "aaaaaa", "Name": "BlockSquare"}],
            "SnapPoints": [{"Position": {"x": 1, "y": 2, "z": 3}, "Tags": ["marker"]}],
        })
        self.sim.run("""
            local point = Global.getSnapPoints()[1]
            assert(point.tags[1] == "marker" and not point.rotation_snap)
            local o = getObjectFromGUID("aaaaaa")
            local points = {{position={1,2,3}, rotation={0,90,0}, rotation_snap=true, tags={"spice"}}}
            o.setSnapPoints(points)
            points[1].tags[1] = "changed"
            o.getSnapPoints()[1].rotation.y = 45
        """)
        saved = self.sim.capture()
        points = saved["ObjectStates"][0]["AttachedSnapPoints"]
        self.assertEqual(points[0]["Tags"], ["spice"])
        self.assertEqual(points[0]["Rotation"], {"x": 0, "y": 90, "z": 0})
        self.sim.load(saved)
        point = self.sim.run("return getObjectFromGUID('aaaaaa').getSnapPoints()[1]")
        self.assertEqual(point["position"], {"x": 1, "y": 2, "z": 3})
        self.assertTrue(point["rotation_snap"])
        self.assertEqual(point["rotation"]["y"], 90)
        self.assertEqual(point["tags"], ["spice"])

    def test_shuffle_reorders_cards_and_deck_ids_reproducibly(self):
        ids = list(range(100, 110))
        deck = {
            "GUID": "dec001", "Name": "Deck", "DeckIDs": ids,
            "ContainedObjects": [{"Name": "Card", "CardID": i} for i in ids],
        }

        def shuffle():
            self.sim.load({"ObjectStates": [deck]})
            self.sim.run("getObjectFromGUID('dec001').shuffle()")
            result = self.sim.capture()["ObjectStates"][0]
            self.assertEqual(result["DeckIDs"], [c["CardID"] for c in result["ContainedObjects"]])
            return result["DeckIDs"]

        shuffled = shuffle()
        self.assertCountEqual(shuffled, ids)
        self.assertNotEqual(shuffled, ids)
        self.assertEqual(shuffle(), shuffled)

    def test_drop_on_saved_target_dispatches_both_scripts(self):
        self.sim.load({
            "LuaScript": "function onObjectDrop(color, piece) dropped = piece.getName() end",
            "ObjectStates": [
                {"Name": "BlockSquare", "Tags": ["piece"], "LuaScript": """
                    function onPickUp(color) self.setName(color) end
                    function onDrop(color) self.setName("dropped") end
                """},
                {"Name": "BlockSquare", "GUID": "000001", "Transform": {"posY": 6}},
            ],
        })
        self.sim.run("dropOn(getObjectsWithTag('piece')[1], getObjectFromGUID('000001'), 'Red')")
        self.assertEqual(self.sim.run("return dropped"), "Red")
        self.assertEqual(self.sim.snapshot()[1]["name"], "dropped")
        self.assertEqual(self.sim.snapshot()[1]["y"], 7)

    def test_log_error_tag_and_missing_network_fixture_fail(self):
        self.sim.load({})
        self.sim.run("print = function() end log('opened', 'step', 'debug')")
        with self.assertRaisesRegex(LuaError, "shuffle failed"):
            self.sim.run("log('shuffle failed', 'deck', 'error deck')")
        with self.assertRaisesRegex(LuaError, "Missing GET fixture"):
            self.sim.run("WebRequest.get('https://invalid.example/', function() end)")

    def test_returning_an_object_reports_how_to_inspect_it(self):
        self.sim.load({"ObjectStates": [{"GUID": "abc123", "Name": "BlockSquare"}]})
        with self.assertRaisesRegex(ValueError, "GUID or property"):
            self.sim.run("return getObjectFromGUID('abc123')")
