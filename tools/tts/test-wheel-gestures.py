"""Drop the troop and spice discs on a private wheel in the compiled save."""

import unittest
from importlib import import_module


commitments = import_module("test-commitments")


class WheelGestureTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        commitments.CommitmentTest.setUpClass()

    def setUp(self):
        def costly_support(definition):
            definition["data"]["troops"][0]["faces"][0]["supportCost"] = 3

        self.table = commitments.CommitmentTest()
        self.table.deal("advanced", two_sided=True, configure=costly_support)
        self.game, self.lua = self.table.game, self.table.lua
        self.wheel = self.game.find("dz:wheel:White:advanced")
        self.zones = {o.data.FogColor: self.lua.table(o) for o in self.game.getObjects().values()
                      if o.getGMNotes() == "dz:private"}
        self.wheel.zones = self.zones["White"]
        self.home = self.table.state()["dials"]["White"]["spots"]

    def drop(self, index, color="White", offset=0):
        disc = self.table.discs[index]
        p = self.wheel.getPosition()
        disc.setPosition(self.lua.table(p.x + offset, p.y + 1, p.z))
        self.game.onObjectDrop(color, disc)
        self.game.flush()
        q = disc.getPosition()
        pose = [q.x, q.y, q.z, disc.getRotation().y]
        self.assertEqual(pose, self.home[disc.getGMNotes()])

    def test_count_and_advance_to_the_next_reachable_cost(self):
        self.drop(1)
        self.assertEqual(self.table.dial()["counts"], [1, 0, 0])
        self.drop(0)
        self.assertEqual(self.table.dial()["spice"], 3)
        self.drop(0)
        self.assertEqual(self.table.dial()["spice"], 3)
        self.drop(2)
        self.assertEqual(self.table.dial()["counts"], [1, 1, 0])
        self.table.number(1, 7)
        self.drop(2)
        self.assertEqual(self.table.dial()["counts"], [7, 1, 0])
        self.assertIn("Both faces", self.table.private[-1][0])
        self.assertFalse(self.table.public)

    def test_only_the_owner_can_count_on_a_private_face_up_wheel(self):
        self.table.number(1, 1)
        self.drop(1, color="Red")
        self.wheel.zones = self.lua.table()
        self.drop(1)
        self.wheel.zones = self.zones["Red"]
        self.drop(1)
        self.wheel.zones = self.zones["White"]
        self.wheel.held_by_color = "White"
        self.drop(1)
        self.wheel.held_by_color = ""
        self.wheel.setRotation(self.lua.table(0, 0, 180))
        self.drop(1)
        self.wheel.setRotation(self.lua.table(0, 0, 0))
        self.wheel.data.Transform.scaleX = 0.79
        self.drop(1, offset=1.8)
        self.assertEqual(self.table.dial()["counts"], [1, 0, 0])
        self.drop(1, offset=1.7)
        self.assertEqual(self.table.dial()["counts"], [2, 0, 0])


if __name__ == "__main__":
    unittest.main()
