"""Exercise the compiled spice case shortcuts with finite and infinite bags."""

import json
import math
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, to_python


FIXTURE = """
local spice = {front="/published/token-discs/s/spice.jpg"}
local function bag(data, p)
    local o = spawnObjectData({data=data})
    o.setPosition({p.x, 0.6, p.z})
    o.clearContextMenu = function() o.menu={} end
    o.addContextMenuItem = function(name, callback)
        assert(not o.menu[name])
        o.menu[name] = callback
    end
    Payments.bind(o, state.play)
    return o
end
function initSpice(count, seat, balance, old)
    seats = Seating.resize(count)
    color = seats[seat]
    Player[color].seated = true
    state.play = {count=count}
    Tabletop.privacy(seats)
    local definition = {data={rules={spiceCount=balance}}}
    Payments.place(function(data, x, z)
        purse = bag(data, Tabletop.station(count, seat, x, z))
    end, seat, "Test faction", definition, spice, function() end)
    for _, o in ipairs(getObjects()) do
        if o.getGMNotes()=="dz:private" and o.getData().FogColor==color then
            zone, purse.zones[1] = o, o
        end
    end
    spot = Tabletop.station(count, seat, 6.15, 1.08)
    Decks.plan({}, {}, spice, function(_, data, x, z)
        if old then
            data.Name = "Custom_Model_Bag"
            for i=2,4 do data.ContainedObjects[i] = Pieces.spice(spice.front) end
            x, z = 19.92, 4.5
        end
        bank = bag(data, {x=x, z=z})
    end)
end
function reload() Payments.start(state.play) end
function spicePile(n)
    local data = Pieces.spice(spice.front)
    data.Number = n
    local pile = spawnObjectData({data=data})
    pile.type = "Tile"
    pile.getQuantity = function() return data.Number end
    return pile
end
function mixedPile()
    local pile = spawnObjectData({data={Name="Stack", GMNotes="dz:spice", ContainedObjects={
        Pieces.spice(spice.front), {Name="Custom_Tile", GMNotes="dz:troop:1:1"}
    }}})
    return pile
end
function printToColor(message, who) notice, recipient = message, who end
function printToAll(message) error(message) end
function charity(n)
    state.play.phases = {{id="choam-charity"}}
    local crest = spawnObjectData({data={GMNotes="dz:faction:1"}})
    onObjectNumberTyped(crest, "White", n)
    flush()
end
"""


class SpiceStackTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))
        cls.script = save["LuaScript"] + FIXTURE

    def setUp(self):
        lua = self.lua = LuaRuntime()
        self.g = lua.globals()
        self.g.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        self.g.encode = lambda value: json.dumps(to_python(value))
        lua.execute(TABLE)
        lua.execute(self.script)

    def stack(self, amount):
        tiles = [o for o in self.g.getObjects().values() if o.getGMNotes() == "dz:spice"]
        self.assertEqual(len(tiles), amount, self.g.notice)
        if tiles:
            p = tiles[0].getPosition()
            self.assertEqual({(o.getPosition().x, o.getPosition().z) for o in tiles}, {(p.x, p.z)})
            self.assertEqual(len({o.getPosition().y for o in tiles}), amount)
            for tile in tiles:
                self.assertFalse(tile.is_face_down or tile.getLock())
                self.assertAlmostEqual(tile.getScale().x, 0.4)
        return tiles

    def test_infinite_bank_and_native_menu(self):
        g = self.g
        g.initSpice(6, 1, 3)
        for n in (15, 99, -1, 1.5):
            self.assertTrue(g.onObjectNumberTyped(g.bank, "White", n))
        self.stack(0)
        self.assertEqual(g.recipient, "White")
        for n in (1, 2, 5, 10, 14, 0):
            if n in (0, 14):
                self.assertTrue(g.onObjectNumberTyped(g.bank, "White", n))
            else:
                g.bank.menu[f"Take {n} spice"]("White")
            tiles = self.stack(n or 10)
            p, b = tiles[0].getPosition(), g.bank.getPosition()
            self.assertAlmostEqual(math.hypot(p.x, p.z), math.hypot(b.x, b.z) - 1.74)
            self.assertAlmostEqual(p.x * b.z, p.z * b.x)
            for tile in tiles:
                self.assertTrue(g.tryObjectEnterContainer(g.bank, tile))
                g.bank.putObject(tile)
            g.reload()
        self.assertFalse(g.tryObjectEnterContainer(g.bank, g.purse))
        self.assertEqual(g.purse.getQuantity(), 3)
        g.charity(2)
        self.assertEqual(g.purse.getQuantity(), 5)

    def test_rotated_private_mat_and_blocked_stack(self):
        g = self.g
        g.initSpice(16, 16, 32)
        g.purse.menu["Take 2 spice"]("White")
        self.assertEqual(g.purse.getQuantity(), 32)
        self.assertTrue(g.onObjectNumberTyped(g.purse, g.color, 27))
        p = self.stack(27)[0].getPosition()
        self.assertEqual((p.x, p.z), (g.spot.x, g.spot.z))
        g.purse.menu["Take 2 spice"](g.color)
        self.assertEqual(g.purse.getQuantity(), 5)
        self.assertEqual(g.recipient, g.color)
        for tile in self.stack(27):
            g.purse.putObject(tile)
        g.purse.menu["Take 5 spice"](g.color)
        self.stack(5)
        self.assertEqual(g.purse.getQuantity(), 27)

    def test_infinite_bag_consumes_only_spice_and_never_tries_to_unpack_a_return(self):
        g = self.g
        g.initSpice(2, 1, 1)
        pile = g.mixedPile()
        for bag in (g.purse, g.bank):
            self.assertFalse(g.tryObjectEnterContainer(bag, pile))
        pile.data.ContainedObjects[2].GMNotes = "dz:spice"
        self.assertTrue(g.tryObjectEnterContainer(g.bank, pile))
        g.bank.putObject(pile)
        g.onObjectEnterContainer(g.bank, pile)
        g.flush()
        self.assertEqual(g.bank.deposits, 1)

    def test_drop_on_bank_consumes_the_whole_pile_without_a_container_event(self):
        g = self.g
        g.initSpice(6, 1, 4)
        g.bank.putObject = lambda _: self.fail("A native infinite bag takes only one tile")
        for n in (1, 7):
            pile = g.spicePile(n)
            g.dropOn(pile, g.bank)
            self.assertTrue(pile.isDestroyed())
        self.assertEqual(g.purse.getQuantity(), 4)
        g.bank.menu["Take 2 spice"]("White")
        for tile in self.stack(2):
            g.onObjectDrop("White", tile)
            self.assertFalse(tile.isDestroyed())
        mixed = g.mixedPile()
        g.dropOn(mixed, g.bank)
        self.assertFalse(mixed.isDestroyed())
        held = g.spicePile(2)
        held.held_by_color = "Red"
        g.dropOn(held, g.bank)
        self.assertFalse(held.isDestroyed())

    def test_native_stack_returns_one_coin_without_a_drop_event(self):
        g = self.g
        g.initSpice(6, 1, 4)
        g.bank.menu["Take 2 spice"]("White")
        drawn = self.stack(2)
        p = g.bank.getPosition()
        rest = g.spicePile(4)
        rest.setPosition(self.lua.table(p.x, 1.3, p.z))
        g.onObjectEnterContainer(g.bank, g.spicePile(1))
        g.flush()
        self.assertTrue(rest.isDestroyed())
        self.assertTrue(all(not piece.isDestroyed() for piece in drawn))

    def test_old_bank_takes_the_coin_back_into_stock(self):
        g = self.g
        g.initSpice(2, 1, 3, True)
        g.dropOn(g.spicePile(1), g.bank)
        self.assertEqual(g.bank.getQuantity(), 5)

    def test_no_overdraw_or_withdrawal_of_foreign_and_unsplit_pieces(self):
        g = self.g
        g.initSpice(3, 1, 12, True)
        contents = g.purse.data.ContainedObjects
        contents[2].Number, contents[4].GMNotes = 3, "dz:leader:3"
        self.assertTrue(g.onObjectNumberTyped(g.purse, "White", 11))
        self.assertTrue(g.onObjectNumberTyped(g.bank, "White", 5))
        self.stack(0)
        self.assertTrue(g.onObjectNumberTyped(g.purse, "White", 0))
        self.assertEqual((len(contents), contents[1].Number, contents[2].GMNotes), (2, 3, "dz:leader:3"))
        for tile in self.stack(10):
            g.bank.putObject(tile)
        g.bank.menu["Take 10 spice"]("White")
        self.stack(10)
        self.assertEqual(g.bank.getQuantity(), 4)

    def test_hidden_zone_covers_even_the_largest_private_stack(self):
        g = self.g
        g.initSpice(2, 2, 99)
        t = g.zone.data.Transform
        g.purse.held_by_color = "Red"
        g.onObjectNumberTyped(g.purse, "Red", 1)
        g.purse.held_by_color = ""
        t.scaleY = 3
        g.onObjectNumberTyped(g.purse, "Red", 99)
        t.scaleY, t.scaleX = 10.48, 4
        g.onObjectNumberTyped(g.purse, "Red", 1)
        t.scaleX, g.zone.data.FogColor = 16, "White"
        g.onObjectNumberTyped(g.purse, "Red", 1)
        self.stack(0)
        g.zone.data.FogColor = "Red"
        g.onObjectNumberTyped(g.purse, "Red", 99)
        self.assertEqual(g.purse.getQuantity(), 0)
        self.assertLess(max(o.getPosition().y for o in self.stack(99)), t.posY + t.scaleY / 2)


if __name__ == "__main__":
    unittest.main()
