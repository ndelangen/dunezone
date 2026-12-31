"""Exercise the compiled spice case shortcuts with finite and infinite bags."""

import json
import math
import unittest
from itertools import combinations

from lupa.lua52 import LuaRuntime

from compiled_table import fixture_script
from test import TABLE, to_python


FIXTURE = """
local spice = {front="/published/token-discs/s/spice.jpg"}
local function bag(data, p)
    local o = spawnObjectData({data=data})
    o.setPosition({p.x, 0.51 + data.Transform.scaleY/2, p.z})
    o.clearContextMenu = function() o.menu={} end
    o.addContextMenuItem = function(name, callback)
        assert(not o.menu[name])
        o.menu[name] = callback
    end
    Payments.bind(o, game.session.state.play)
    return o
end
function initSpice(count, seat, balance, old)
    game.session.seats = Seating.resize(count)
    color = game.session.seats[seat]
    Player[color].seated = true
    game.session.state.play = {count=count}
    Tabletop.privacy(game.session.seats)
    local definition = {data={rules={spiceCount=balance}}}
    Payments.place(function(data, x, z)
        purse = bag(data, Tabletop.station(count, seat, x, z))
    end, seat, "Test faction", definition, spice, function() end)
    for _, o in ipairs(getObjects()) do
        if o.getGMNotes()=="dz:private" and o.getData().FogColor==color then
            zone, purse.zones[1] = o, o
        end
    end
    spot = Tabletop.station(count, seat, 7.55, 3.48)
    Decks.plan({}, {}, spice, function(_, data, x, z)
        if old then
            data.Name = "Custom_Model_Bag"
            data.Transform.scaleX, data.Transform.scaleY, data.Transform.scaleZ = 0.96, 0.816, 0.96
            for i=2,4 do data.ContainedObjects[i] = Pieces.spice(spice.front) end
            x, z = 19.92, 4.5
        end
        bank = bag(data, {x=x, z=z})
    end)
end
function reload() Payments.start(game.session.state.play) end
function tracks(count)
    game.session.seats = Seating.resize(count)
    local play = game.session.state.play
    play.count, play.phases, play.order, play.storm = count, {}, {}, 0
    play.map = play.map or spawnObjectData({data={GMNotes="dz:map", Transform={posX=0,posY=0.5,posZ=0}}}).getGUID()
    for i, color in ipairs(game.session.seats) do
        play.order[i] = {seat=i, name=color, color="#C27E25", token="/published/faction-tokens/"..i.."/token.jpg"}
    end
    for i=1,11 do
        play.phases[i] = {id="mentat-pause", label="Mentat pause", symbol="/vector/icon/balance.svg"}
    end
    -- Keep the weather coin on the side while testing the widest play track.
    play.phases[2].id = "storm"
    play.phaseStep = 1
    play.opening = {index=1, ordered=true, steps={}}
    Phase.start(play)
    Opening.start(play)
    flush()
    play.phaseStep = 0
    Phase.refresh(play)
    Order.phase(play)
    flush()
end
function page(kind, length, index)
    local play, steps = game.session.state.play, {}
    for i=1,length do
        steps[i] = {id="battle", label="Battle", title="Place troops", kind="forces", symbol="/vector/icon/combat_disc.svg"}
    end
    play.turns, play.opening, play.suddenDeath = nil, nil, nil
    if kind == "setup" then
        play.opening = {index=index, ordered=true, steps=steps}
    else
        play.phases, play.phaseStep = steps, index-1
        if kind == "sudden" then play.suddenDeath, play.phaseStep = true, 30 end
    end
    Phase.start(play)
    Payments.start(play)
    flush()
end
function queueBank()
    game.session.state.play.queue = {bank.getData()}
    bank.destruct()
    page("setup", 4, 1)
    bank = spawnObjectData({data=game.session.state.play.queue[1]})
    game.session.state.play.queue = nil
end
function completeTurns()
    local play = game.session.state.play
    play.turns.done = play.turns.sequence
    Order.phase(play)
    flush()
end
function closeTurns()
    local play = game.session.state.play
    play.phases[1].id = "battle"
    Order.phase(play)
    flush()
end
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
    game.session.state.play.phases = {{id="choam-charity"}}
    local crest = spawnObjectData({data={GMNotes="dz:faction:1"}})
    onObjectNumberTyped(crest, "White", n)
    flush()
end
"""


class SpiceStackTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.script = fixture_script() + FIXTURE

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

    def assert_bank_draw(self, tile):
        p, b = tile.getPosition(), self.g.bank.getPosition()
        self.assertGreater(math.hypot(p.x, p.z), 17.8 + 0.4)
        self.assertAlmostEqual(math.hypot(p.x - b.x, p.z - b.z), 1.74)
        self.assertAlmostEqual(b.x * (p.x - b.x) + b.z * (p.z - b.z), 0)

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
            self.assert_bank_draw(tiles[0])
            for tile in tiles:
                self.assertTrue(g.tryObjectEnterContainer(g.bank, tile))
                g.bank.putObject(tile)
            g.reload()
        self.assertFalse(g.tryObjectEnterContainer(g.bank, g.purse))
        self.assertEqual(g.purse.getQuantity(), 3)
        g.charity(2)
        self.assertEqual(g.purse.getQuantity(), 5)

    def check_turn_crest_clearance(self, count, fixed):
        g = self.g
        crests = [g.find(f"dz:order:{i}") for i in range(1, count + 1)]
        title = g.find("dz:phase:title").getPosition()
        self.assertEqual((title.x, title.y, title.z), (0, 0.56, 20.36))
        for crest in crests:
            p = crest.getPosition()
            # The nearest edge should sit just beyond the heading, even when flipped.
            gap = p.z - title.z - crest.getScale().x
            self.assertAlmostEqual(gap, 0.28)
        pieces = fixed + [(crest, crest.getScale().x) for crest in crests]
        for piece, radius in pieces:
            p = piece.getPosition()
            self.assertGreater(math.hypot(p.x, p.z) - radius, 17.84, piece.getGMNotes())
        for (a, r), (b, s) in combinations(pieces, 2):
            p, q = a.getPosition(), b.getPosition()
            self.assertGreater(math.hypot(p.x - q.x, p.z - q.z), r + s, (a.getGMNotes(), b.getGMNotes()))
        return title

    def test_long_phase_arc_bank_draw_and_turns_clear_the_board_crests(self):
        g = self.g
        g.initSpice(2, 1, 3)
        for count in range(2, 17):
            with self.subTest(count=count):
                g.tracks(count)
                g.bank.menu["Take 1 spice"]("White")
                tile, = self.stack(1)
                fixed = [(g.bank, g.bank.getScale().x), (tile, 0.4), (g.find("dz:setup:coin"), 0.75)]
                fixed += [(g.find(f"dz:phase:{i}"), 0.75) for i in range(1, 12)]
                self.check_turn_crest_clearance(count, fixed)
                g.completeTurns()
                title = self.check_turn_crest_clearance(count, fixed)
                g.closeTurns()
                heading = g.find("dz:phase:title").getPosition()
                self.assertEqual((heading.x, heading.y, heading.z), (title.x, title.y, title.z))
                self.assertGreater(heading.z, g.find("dz:phase:6").getPosition().z + 0.75 + 0.5)
                g.bank.putObject(tile)

    def test_bank_matches_the_phase_medallions_without_resizing_the_purse(self):
        g = self.g
        g.initSpice(6, 1, 3)
        g.tracks(6)
        phase = g.find("dz:phase:1").getBoundsNormalized().size
        bank = g.bank.getScale()
        self.assertAlmostEqual(bank.x * 2, phase.x)
        self.assertAlmostEqual(bank.z * 2, phase.z)
        self.assertAlmostEqual(bank.y, phase.y)
        self.assertAlmostEqual(g.bank.getPosition().y - bank.y/2, 0.5)
        self.assertEqual(to_python(g.purse.getScale()), dict(x=0.8, y=0.1, z=0.8))

    def assert_bank_on_arc(self, count):
        g = self.g
        bank = g.bank.getPosition()
        first = g.find("dz:phase:1").getPosition()
        step = min(6.05, 53.2 / max(1, count - 1))
        self.assertAlmostEqual(math.atan2(first.x, first.z) - math.atan2(bank.x, bank.z), math.radians(step))
        self.assertAlmostEqual(math.hypot(bank.x, bank.z), 18.82)
        self.assertAlmostEqual(bank.y, 0.551)
        self.assertTrue(g.bank.getLock())

    def test_bank_follows_setup_play_and_sudden_death_without_replacing_the_bag(self):
        g = self.g
        g.initSpice(6, 1, 3)
        g.tracks(6)
        guid = g.bank.getGUID()
        g.bank.setLock(False)
        g.bank.setPosition(self.lua.table(19.92, 0.585, 4.5))
        for kind, length, index, visible in [
            ("setup", 4, 1, 4), ("play", 14, 1, 11), ("play", 14, 12, 3),
            ("play", 12, 12, 1), ("sudden", 3, 1, 3), ("play", 10, 10, 10),
        ]:
            with self.subTest(kind=kind, length=length, index=index):
                g.page(kind, length, index)
                self.assert_bank_on_arc(visible)
                self.assertEqual(g.find("dz:bank").getGUID(), guid)
                g.bank.menu["Take 1 spice"]("White")
                tile, = self.stack(1)
                self.assert_bank_draw(tile)
                g.bank.putObject(tile)

    def test_queued_finite_bank_uses_the_setup_arc_before_it_spawns(self):
        g = self.g
        g.initSpice(6, 1, 3, True)
        g.tracks(6)
        g.bank.setLock(False)
        g.bank.setScale(self.lua.table(0.96, 0.816, 0.96))
        g.queueBank()
        self.assert_bank_on_arc(4)
        self.assertEqual(to_python(g.bank.getScale()), dict(x=0.75, y=0.102, z=0.75))
        self.assertEqual(g.bank.getQuantity(), 4)

    def test_reload_without_a_track_moves_the_original_bank_but_keeps_a_players_placement(self):
        g = self.g
        g.initSpice(6, 1, 3)
        p = g.bank.getPosition()
        artwork = g.bank.data.CustomMesh.DiffuseURL
        old = 18.5 / math.hypot(p.x, p.z)
        g.bank.setScale(self.lua.table(1, 0.15, 1))
        g.bank.setPosition(self.lua.table(p.x * old, 0.585, p.z * old))
        g.reload()
        self.assertEqual(to_python(g.bank.getScale()), dict(x=0.75, y=0.102, z=0.75))
        self.assertEqual(g.bank.data.CustomMesh.DiffuseURL, artwork)
        for axis in "xyz":
            self.assertAlmostEqual(g.bank.getPosition()[axis], p[axis])
        g.bank.setPosition(self.lua.table(19.92, p.y, 4.5))
        g.reload()
        self.assertEqual(to_python(g.bank.getPosition()), to_python(p))
        g.bank.setPosition(self.lua.table(-13, p.y, -16))
        g.reload()
        self.assertEqual(to_python(g.bank.getPosition()), dict(x=-13, y=p.y, z=-16))
        g.bank.menu["Take 2 spice"]("White")
        self.stack(2)

    def test_rotated_private_mat_and_blocked_stack(self):
        g = self.g
        g.initSpice(16, 16, 32)
        g.purse.menu["Take 2 spice"]("Red")  # Unseated.
        self.assertEqual(g.purse.getQuantity(), 32)
        self.assertTrue(g.onObjectNumberTyped(g.purse, g.color, 27))
        p = self.stack(27)[0].getPosition()
        self.assertEqual((p.x, p.z), (g.spot.x, g.spot.z))
        g.purse.menu["Take 2 spice"]("White")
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
        above = g.spicePile(2)
        above.setName("Later")
        above.addTag("personal")
        above.setPosition(self.lua.table(p.x, 4, p.z))
        g.onObjectEnterContainer(g.bank, g.spicePile(1))
        g.flush()
        self.assertTrue(rest.isDestroyed())
        self.assertFalse(above.isDestroyed())
        self.assertEqual(above.getName(), "Later")
        self.assertTrue(above.hasTag("personal"))
        self.assertTrue(all(not piece.isDestroyed() for piece in drawn))

    def test_old_bank_takes_the_coin_back_into_stock(self):
        g = self.g
        g.initSpice(2, 1, 3, True)
        self.assertEqual(to_python(g.bank.getScale()), dict(x=0.75, y=0.102, z=0.75))
        self.assertAlmostEqual(g.bank.getPosition().y, 0.561)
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

    def test_helper_draws_into_the_cases_hidden_zone_without_learning_its_balance(self):
        g = self.g
        g.initSpice(3, 2, 7)
        g.Player.Orange.seated = True
        g.onObjectNumberTyped(g.purse, "Orange", 8)
        self.stack(0)
        self.assertEqual(g.recipient, "Red")
        g.onObjectNumberTyped(g.purse, "Orange", 2)
        self.assertEqual(g.purse.getQuantity(), 5)
        for tile in self.stack(2):
            self.assertAlmostEqual(tile.getPosition().x, g.spot.x)
            self.assertAlmostEqual(tile.getPosition().z, g.spot.z)
        self.assertNotEqual(g.recipient, "Orange")

    def test_host_can_draw_for_an_empty_seat_only_under_its_own_cover(self):
        g = self.g
        g.initSpice(2, 2, 3)
        g.Player.Red.seated = False
        g.zone.data.FogColor = "White"
        g.purse.menu["Take 1 spice"]("White")
        self.stack(0)
        g.zone.data.FogColor = "Red"
        g.purse.menu["Take 1 spice"]("White")
        self.assertEqual(g.purse.getQuantity(), 2)
        tile, = self.stack(1)
        self.assertAlmostEqual(tile.getPosition().x, g.spot.x)
        self.assertAlmostEqual(tile.getPosition().z, g.spot.z)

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
        t.scaleX, g.zone.data.FogColor = 20.3, "White"
        g.onObjectNumberTyped(g.purse, "Red", 1)
        self.stack(0)
        g.zone.data.FogColor = "Red"
        g.onObjectNumberTyped(g.purse, "Red", 99)
        self.assertEqual(g.purse.getQuantity(), 0)
        self.assertLess(max(o.getPosition().y for o in self.stack(99)), t.posY + t.scaleY / 2)


if __name__ == "__main__":
    unittest.main()
