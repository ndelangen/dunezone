"""Exercise the printed troop faces on the compiled battle wheel offline."""

import unittest
from importlib import import_module
from unittest.mock import patch
from xml.etree import ElementTree

from compiled_table import static_url


payment = import_module("test-battle-payment")


def factions():
    fixtures = payment.responses()
    amber = fixtures["factions/" + "a" * 32]
    amber["data"]["leaders"] = [dict(memberId="captain", name="Captain")]
    amber["leaders"] = [dict(memberId="captain", front="/published/leaders/captain/leader.jpg?v=one")]
    guard = amber["data"]["troops"][0]
    front = guard["faces"][0]
    guard["hasBack"] = True
    guard["faces"].append(dict(front, name="Scout", side="back"))
    amber["troops"][0]["back"] = "/published/faction-troops/v/scout.jpg?v=two"
    for name in ("Ranger", "Pilot", "Warden"):
        amber["data"]["troops"].append(dict(troopId=name, name=name, count=4, faces=[dict(front, name=name)]))
        amber["troops"].append(dict(troopId=name, front=f"/published/faction-troops/v/{name}.jpg"))
    fixtures["factions/" + "b" * 32]["troops"][0]["front"] = "/published/faction-troops/b/guard.jpg"
    return fixtures


# Record spawns too. A temporary copy of a private selection would still give it away.
WATCH = """
local spawn = spawnObjectData
prints = {}
function spawnObjectData(p)
    local tag = p.data.GMNotes or ""
    if tag:match("^dz:readout:") then
        table.insert(prints, tag)
        if tag == delayed then
            local tile = spawn({data=p.data})
            Wait.frames(function() p.callback_function(tile) end, 150)
            return tile
        end
    end
    return spawn(p)
end
"""


class ReadoutTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        payment.BattlePaymentTest.setUpClass()

    def setUp(self):
        self.table = payment.BattlePaymentTest()
        with patch.object(payment, "responses", return_value=factions()):
            self.game = self.table.battle()
        self.wheel = self.table.wheel
        self.lua = self.table.lua
        # TTS exposes the saved child mesh as an attachment. The table double
        # only registers children added through addAttachment.
        rim = self.wheel.data.ChildObjects[1]
        self.rim = rim.CustomMesh.MeshURL
        self.assertEqual(self.rim, static_url("/obj/wheel/rim.obj"))
        self.wheel.addAttachment(self.game.spawnObjectData(self.lua.table(data=rim)))
        self.lua.execute(WATCH)

    def reload(self):
        saved = self.table.state()
        self.game.discardCallbacks()
        self.table.load(saved)

    def dial(self, index, count=1, owner="White"):
        disc = self.game.find(f"dz:dial:{owner}:{index}")
        self.assertTrue(self.game.onObjectNumberTyped(disc, owner, count))

    def check_faces(self, *indices, loose=()):
        expected = [("dz:wheel-rim", self.rim)]
        for i in indices:
            art = self.game.find(f"dz:dial:White:{i}").data.CustomImage.ImageURL
            expected.append((f"dz:readout:White:{i}", art))
        actual = [(a.gm_notes, a.url) for a in self.wheel.getAttachments().values()]
        self.assertCountEqual(actual, expected)
        waiting = [
            o.getGMNotes() for o in self.game.getObjects().values()
            if o.getGMNotes().startswith("dz:readout:")
        ]
        self.assertCountEqual(waiting, loose)

    def test_only_the_reveal_prints_each_players_faces(self):
        game = self.game
        other = game.find("dz:wheel:Red:advanced")
        red_home = other.getPosition()
        self.wheel.setPosition(self.lua.table(-red_home.x, red_home.y, -red_home.z))
        self.wheel.zones = self.lua.table(self.table.private)
        self.dial(2, 3)
        self.dial(4)
        self.dial(0, 2)
        self.dial(1, owner="Red")
        game.flip(self.wheel)
        self.check_faces()
        self.wheel.zones = self.lua.table()
        self.wheel.setPosition(self.lua.table(0, 0.9, 0))
        other.setPosition(self.lua.table(5, 0.9, 0))
        game.flip(self.wheel)
        self.reload()
        self.assertIn(">SEALED<", self.wheel.xml)
        self.assertNotIn("Scout", self.wheel.data.Description)
        game.rotate(other, 0, True, "Red", 1)
        self.assertEqual(len(game.prints), 0)
        self.check_faces()
        game.flush()
        self.check_faces(2, 4)
        self.assertIn("3 Scout (back)", self.wheel.data.Description)
        self.assertEqual(self.wheel.xml.count(">3<"), 1)  # Only the total strength.
        self.assertIn(">2/3<", self.wheel.xml)
        ui = ElementTree.fromstring(f"<root>{self.wheel.xml}</root>")
        label = next(node for node in ui.findall(".//Text") if node.text == "supported")
        self.assertEqual(label.get("fontSize"), "34")
        self.assertEqual(label.get("position").split()[0], "80")
        self.assertEqual(
            [(a.gm_notes, a.url) for a in other.getAttachments().values()],
            [("dz:readout:Red:1", game.find("dz:dial:Red:1").data.CustomImage.ImageURL)],
        )
        game.flip(self.wheel)
        self.check_faces()
        self.assertEqual(self.wheel.xml, "")
        self.assertNotIn("Scout", self.wheel.data.Description)
        self.assertEqual(len(other.getAttachments()), 1)

    def test_selected_leader_stays_physical_beside_the_private_troop_readout(self):
        game = self.game
        red_home = game.find("dz:wheel:Red:advanced").getPosition()
        self.wheel.setPosition(self.lua.table(-red_home.x, red_home.y, -red_home.z))
        leader = game.find("Captain")
        self.wheel.zones = leader.zones = self.lua.table(self.table.private)
        self.dial(1)
        self.dial(3)

        def faces():
            return ElementTree.fromstring(f"<root>{self.wheel.xml}</root>").findall(".//Image")

        before = [face.get("image") for face in faces()]
        self.assertEqual(len(before), 2)
        game.dropOn(leader, self.wheel, "White")
        self.assertEqual([entry["guid"] for entry in self.table.state()["plans"]["White"]], [leader.getGUID()])
        self.assertEqual([face.get("image") for face in faces()], before)
        for face in faces():
            self.assertEqual(face.get("visibility"), "White")
            self.assertEqual(face.get("raycastTarget"), "false")

    def partial_reveal(self):
        self.dial(1)
        self.dial(2)
        self.dial(3)
        self.game.delayed = "dz:readout:White:2"
        self.game.flip(self.wheel, 60)
        self.check_faces(1, 3, loose=[self.game.delayed])
        self.assertEqual(self.game.find(self.game.delayed).getPosition().y, -2)
        self.game.delayed = None

    def test_reload_rebuilds_only_the_missing_print(self):
        self.partial_reveal()
        self.reload()
        self.check_faces(1, 2, 3)
        self.assertEqual(len(self.game.prints), 4)
        self.assertEqual(self.game.prints[4], "dz:readout:White:2")
        self.reload()
        self.check_faces(1, 2, 3)
        self.assertEqual(len(self.game.prints), 4)
        self.game.flip(self.wheel)
        self.check_faces()

    def test_late_print_cannot_join_a_new_plan(self):
        self.partial_reveal()
        self.game.flip(self.wheel, 0)
        self.dial(4)
        self.game.flip(self.wheel)
        self.check_faces(4)

    def test_reset_discards_a_late_print(self):
        self.partial_reveal()
        self.game.flip(self.wheel)
        self.check_faces()
        self.reload()
        self.check_faces()

    def test_reload_during_the_flip_finishes_the_reveal_once(self):
        self.table.plan()
        self.game.flip(self.wheel, 1)
        self.assertTrue(self.table.state()["wheels"]["White"]["opening"])
        self.check_faces()
        self.reload()
        self.check_faces(1)
        self.assertEqual(len(self.game.prints), 1)

    def test_four_faces_show_separate_counts_and_support_on_the_wheel(self):
        for i, count in enumerate((2, 1, 3, 1), 1):
            self.dial(i, count)
        self.dial(0, 3)
        ui = ElementTree.fromstring(f"<root>{self.wheel.xml}</root>")
        self.assertEqual([face.get("position").split()[:2] for face in ui.findall(".//Image")],
                         [["-152", str(y)] for y in (25, -21, -67, -113)])
        self.assertEqual(self.wheel.xml.count(">supported<"), 4)
        fractions = [node for node in ui.findall(".//Text") if "/" in node.text]
        self.assertTrue(fractions)
        self.assertTrue(all(node.get("position").startswith("-80 ") for node in fractions))
        self.game.flip(self.wheel)
        self.check_faces(1, 2, 3, 4)
        self.assertNotIn(">7 troops<", self.wheel.xml)
        for name in ("2 Guard", "1 Scout (back)", "3 Ranger", "1 Pilot"):
            self.assertIn(name, self.wheel.data.Description)
        self.reload()
        self.check_faces(1, 2, 3, 4)

    def test_five_faces_keep_the_breakdown_in_the_revealed_wheel_description(self):
        for i in range(1, 6):
            self.dial(i)
        self.assertIn(">5 troops<", self.wheel.xml)
        self.assertNotIn("Warden", self.wheel.data.Description)
        self.game.flip(self.wheel)
        self.assertIn(">5 troops<", self.wheel.xml)
        self.assertIn("1 Warden", self.wheel.data.Description)
        self.check_faces()


if __name__ == "__main__":
    unittest.main()
