"""Play past turn ten and return to it with the phase coin's E and Q controls."""

import unittest
from importlib import import_module


revival = import_module("test-revival")
FINAL_STEP = 109  # Ten turns of nine standard phases and two faction phases.
SUDDEN_PHASES = ["revival", "shipment-and-movement", "battle"]

FIXTURE = """
function lastMentatPause()
    play.phases = {}
    local function phase(id, label, before, order)
        play.phases[#play.phases+1] = {
            id=id, label=label, symbol="/vector/icon/balance.svg", before=before,
            order=order, seat=before and 1, priority=before and 1
        }
    end
    phase("storm", "Storm")
    phase("spice-blow", "Spice blow")
    phase("choam-charity", "CHOAM charity")
    phase("bidding", "Bidding")
    phase("revival", "Homeworld revival", "revival", 1)
    phase("revival", "Revival")
    phase("shipment-and-movement", "Shipment and movement")
    phase("battle", "Battle")
    phase("harvest", "Harvest", "spice-collection", 2)
    phase("spice-collection", "Spice collection")
    phase("mentat-pause", "Mentat pause")
    for seat in ipairs(play.order) do tile("dz:faction:" .. seat, 1, 0, 0) end
    Ring.start(play)
    step(10 * #play.phases - 1)
end
"""


class SuddenDeathTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        revival.RevivalTest.setUpClass()

    def setUp(self):
        self.table = revival.RevivalTest()
        self.table.script += FIXTURE
        self.game = self.table.start()
        self.game.lastMentatPause()
        self.original = self.phases()

    def phases(self):
        phases = self.game.play.phases
        return [(phases[i].id, phases[i].label, phases[i].before, phases[i].order)
                for i in range(1, len(phases) + 1)]

    def turn(self, degrees):
        play = self.game.play
        coin = 1 + play.phaseStep % len(play.phases)
        self.game.rotate(self.game.find(f"dz:phase:{coin}"), degrees, False, "White", 30)

    def ready(self):
        game = self.game
        turns = game.play.turns
        crest = "faction" if turns.movement else "order"
        done = set(turns.done.values())
        for index in turns.sequence.values():
            if index not in done:
                row = game.play.order[index]
                game.rotate(game.find(f"dz:{crest}:{row.seat}"), 0, True, row.name, 30)

    def enter(self):
        self.assertEqual(self.game.play.phaseStep, FINAL_STEP)
        self.ready()
        self.turn(30)
        self.assert_sudden(30)

    def assert_sudden(self, step):
        game = self.game
        self.assertTrue(game.play.suddenDeath)
        self.assertEqual(game.play.phaseStep, step)
        phases = self.phases()
        self.assertEqual([p[0] for p in phases], SUDDEN_PHASES)
        self.assertEqual(phases[0][1].lower(), "fremen revival")
        self.assertEqual(game.find("dz:phase:1").getAttachments()[1].gm_notes, "/obj/troop/fremen.obj")
        self.assertTrue(all(p[2] is None for p in phases))
        tags = [o.getGMNotes() for o in game.getObjects().values()]
        coins = [tag for tag in tags if tag.startswith("dz:phase:") and tag.split(":")[-1].isdigit()]
        self.assertCountEqual(coins, ["dz:phase:1", "dz:phase:2", "dz:phase:3"])
        active = game.find(f"dz:phase:{1 + step % 3}")
        self.assertFalse(active.getLock())
        for label in (active.data.Nickname, game.find("dz:phase:title").data.Text.Text):
            self.assertNotRegex(label.lower(), r"\bturn\s+\d+")
            self.assertIn(phases[step % 3][1].lower(), label.lower())

    def pass_revival(self):
        for seat in self.game.pendingSeats().split(","):
            if seat:
                color = self.game.play.order[int(seat)].name
                self.game.find("dz:order:" + seat).menu["Pass"](color)

    def test_vote_then_cycle_and_resume_after_saving(self):
        game = self.game
        self.turn(30)
        self.assertEqual(game.play.phaseStep, FINAL_STEP)
        self.assertFalse(game.play.suddenDeath)
        self.enter()
        self.pass_revival()
        self.turn(30)
        self.assert_sudden(31)
        self.ready()
        self.turn(30)
        self.assert_sudden(32)
        self.table.reload()
        self.assert_sudden(32)
        self.turn(30)
        self.assert_sudden(33)
        self.pass_revival()
        self.turn(30)
        self.assert_sudden(34)
        self.ready()
        self.turn(-30)
        self.assert_sudden(33)

    def test_variant_troop_art_survives_reload(self):
        game = self.game
        path = "/obj/troop/blade-dancer.obj"
        game.play.order[2].fremen = True
        game.play.order[2].fremenTroop = path
        self.ready()
        self.turn(30)
        self.assertEqual(game.find("dz:phase:1").getAttachments()[1].gm_notes, path)
        self.table.reload()
        self.assertEqual(game.find("dz:phase:1").getAttachments()[1].gm_notes, path)

    def test_q_restores_the_original_turn_ten_track_after_reload(self):
        self.enter()
        self.table.reload()
        self.assert_sudden(30)
        self.pass_revival()
        self.turn(-30)
        game = self.game
        self.assertFalse(game.play.suddenDeath)
        self.assertEqual(game.play.phaseStep, FINAL_STEP)
        self.assertEqual(self.phases(), self.original)
        self.assertIn("turn 10", game.find("dz:phase:title").data.Text.Text.lower())
        self.assertFalse(game.find("dz:phase:11").getLock())
        self.enter()


if __name__ == "__main__":
    unittest.main()
