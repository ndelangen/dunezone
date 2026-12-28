"""Revisit homebrew phases after the storm and the faction crests move."""

import unittest
from importlib import import_module


revival = import_module("test-revival")

FIXTURE = """
function setRing(first, second)
    play.ring = {first, second}
    Ring.start(play)
end
function councils()
    play.phases = {}
    for i, seat in ipairs({1, 2, 1}) do
        play.phases[i] = {id="council", label="Council", priority=1, before="spice-collection",
            seat=seat, order=i, instructions="Council " .. i, symbol="/vector/icon/balance.svg"}
    end
    play.phases[4] = {id="spice-collection", label="Collection", symbol="/vector/icon/collection_standalone.svg"}
    play.storm = 5
    setRing(4, 13)
    Phase.order(play.phases, play.storm, play.count)
    step(3)
end
"""


class PhaseHistoryTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        revival.RevivalTest.setUpClass()

    def setUp(self):
        self.table = revival.RevivalTest()
        self.table.script += FIXTURE
        self.game = self.table.start()
        self.game.councils()

    def turn(self, degrees, expected_step):
        game = self.game
        current = int(game.play.phaseStep % 4) + 1
        game.turn(game.find(f"dz:phase:{current}"), degrees, "White")
        self.assertEqual(game.play.phaseStep, expected_step)

    def assert_councils(self, expected):
        for i, council in enumerate(expected, 1):
            entry = self.game.play.phases[i]
            self.assertEqual(entry.order, council)
            self.assertIn(f"Council {council}", self.game.find(f"dz:phase:{i}").data.Description)

    def test_turn_keys_restore_the_order_played_before_a_crest_swap(self):
        game = self.game
        self.assert_councils([1, 3, 2])
        game.play.storm = 14
        self.turn(15, 4)
        self.assert_councils([2, 1, 3])
        game.setRing(13, 4)
        game.play.storm = 6
        self.table.reload()
        game.setRing(game.play.ring[1], game.play.ring[2])
        self.turn(-15, 3)
        self.assert_councils([1, 3, 2])
        self.turn(15, 4)
        self.assert_councils([2, 1, 3])


if __name__ == "__main__":
    unittest.main()
