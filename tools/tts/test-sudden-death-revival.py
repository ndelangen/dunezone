"""Use the Revival tile and Tanks during Fremen-only Sudden Death rounds."""

import unittest
from importlib import import_module


revival = import_module("test-revival")

FIXTURE = """
function setFamilies()
    local kits = {}
    for seat, name in ipairs({"Fremen Hunters", "Sietch Tabr"}) do
        local row = play.order[seat]
        kits[seat] = {seat=seat, variant={name=name, slug="house" .. seat, variantName="Fremen",
            id="id" .. seat, token=row.token, color=row.color}, definition={data={rules={}}}}
    end
    local lookup = {
        house1={family={rows={kits[1].variant}}},
        house2={family={rows={kits[2].variant, {name="Fremen"}}}}
    }
    kits[1].definition.data.troops = {{vector="/obj/troop/atreides.obj"}}
    kits[2].definition.data.troops = {{vector="/obj/troop/blade-dancer.obj"}}
    play.order = Order.prepare(kits, lookup)
end
function sudden()
    play.suddenDeath = true
    local icon = "/vector/icon/revival_standalone.svg"
    play.phases = {
        {id="revival",label="Fremen revival",symbol=icon},
        {id="shipment-and-movement",label="Shipment and Movement",symbol=icon},
        {id="battle",label="Battle",symbol=icon}
    }
    step(30)
end
"""


class SuddenDeathRevivalTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        revival.RevivalTest.setUpClass()

    def setUp(self):
        self.table = revival.RevivalTest()
        self.table.script += FIXTURE
        self.game = self.table.start()
        self.game.setFamilies()

    def test_only_the_fremen_family_can_take_or_mark_revival(self):
        game, table = self.game, self.table
        self.assertIsNone(game.play.order[1].fremenTroop)
        self.assertEqual(game.play.order[2].fremenTroop, "/obj/troop/blade-dancer.obj")
        old_pass = game.find("dz:order:1").menu["Pass"]
        game.sudden()
        table.reload()
        self.assertEqual(game.pendingSeats(), "2")
        table.assert_progress("0 of 1 done")
        table.assert_status("Clear", 1)
        old_pass("White")
        tile = game.find("dz:revival:coin")
        tile.click("White")
        tile.menu["Revive one troop"]("White")
        pile = next(o for o in game.getObjects().values()
                    if o.getGMNotes() == "dz:troop:1:1" and o.getQuantity() == 6)
        game.onObjectNumberTyped(pile, "White", 2)
        leader = game.casualty(1, "leader")
        game.onObjectPickUp("White", leader)
        leader.setPosition(table.lua.table(5, 1, -7))
        game.onObjectDrop("White", leader)
        game.flush()
        self.assertEqual(table.quantity(1), 2)
        table.assert_status("Clear", 1)

        messages = []
        game.printToColor = lambda text, color, *_: messages.append((color, text))
        game.find("dz:phase:1").menu["Next phase"]("White")
        game.flush(30)
        self.assertEqual([color for color, text in messages if "Your revival" in text], ["Red"])
        table.take("Red")
        table.assert_status("Taken", 2)
        table.assert_progress("1 of 1 done")
        game.step(33)
        table.assert_status("Pending", 2)
        game.step(30)
        table.take("Red")
        self.assertEqual(table.quantity(2), 4)

    def test_legacy_faction_name_and_a_game_without_fremen(self):
        game, table = self.game, self.table
        game.play.order[2].fremen = None
        game.sudden()
        self.assertEqual(game.pendingSeats(), "")
        self.assertIsNone(game.play.turns)
        tile = game.find("dz:revival:coin")
        self.assertTrue(tile.getLock())
        self.assertFalse(tile.interactable)
        game.play.order[1].name = "The Fremen"
        table.reload()
        self.assertEqual(game.pendingSeats(), "1")
        game.find("dz:order:1").menu["Pass"]("White")
        table.assert_status("Passed", 1)
        table.assert_progress("1 of 1 done")


if __name__ == "__main__":
    unittest.main()
