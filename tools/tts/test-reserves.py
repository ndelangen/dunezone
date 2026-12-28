"""Drop single troops and native tile stacks onto the compiled table's public crests."""

import json
import math
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE


FIXTURE = """
local function tile(tag, x, z)
    local o = spawnObjectData({data={Name="Custom_Tile", GMNotes=tag,
        Transform={posX=x,posY=1,posZ=z,rotY=135,rotZ=180,scaleX=0.5}}})
    o.type = "Tile"
    return o
end
function reserve(tag)
    return spawnObjectData({data={Name="Custom_Model_Bag", GMNotes=tag, ContainedObjects={},
        Transform={posX=3,posY=1,posZ=23}}})
end
-- A tile stack has a shared face and a count. TTS replaces the last tile
-- while keeping its GUID. No simulated bag members are involved.
function stack(tag, n)
    local pile = tile(tag, 0, 0)
    pile.data.Number = n
    pile.getQuantity = function() return pile.data.Number end
    pile.takeObject = function(params)
        local loose = tile(tag, 0, 0)
        loose.setPosition(params.position)
        Wait.frames(function() params.callback_function(loose) end, 1)
        pile.data.Number = pile.data.Number - 1
        if pile.data.Number == 1 then
            local id = pile.getGUID()
            local last = tile(tag, 0, 0)
            world[last.getGUID()] = nil
            last.getGUID = function() return id end
            last.isDestroyed = function() return world[id] ~= last end
            world[id] = last
        end
        return loose
    end
    return pile
end
crest = tile("dz:faction:1", 5, -23)
other = tile("dz:faction:2", -5, 23)
tank = tile("dz:tanks:1", 0, -18.55)
guards = reserve("dz:reserve:1:1")
elites = reserve("dz:reserve:1:2")
enemy = reserve("dz:reserve:2:1")
guard = tile("dz:troop:1:1", 0, 0)
function printToColor(message, color) notice = message end

-- Fresh entries have no usable GUID. Deliberately return the entries in
-- reverse order, so only a draw using their actual indices can pass.
function fill(bag, seat, count, scale)
    local entries = bag.data.ContainedObjects
    for i=1,count do
        entries[i] = {GMNotes="dz:troop:"..seat..":1", Name="Custom_Tile",
            Transform={scaleX=scale/2, scaleZ=scale/2, rotY=99, rotZ=180}}
    end
    bag.getObjects = function()
        local list = {}
        for i=#entries,1,-1 do
            list[#list+1] = {guid="", index=i-1, gm_notes=entries[i].GMNotes}
        end
        return list
    end
    draws = {}
    bag.takeObject = function(params)
        assert(not params.smooth and params.index and not params.guid)
        local last = draws[#draws]
        assert(not last or last.index > params.index)
        local unit = spawnObjectData({data=table.remove(entries, params.index+1)})
        unit.setPosition(params.position)
        unit.setRotation(params.rotation)
        draws[#draws+1] = {index=params.index, unit=unit}
        return unit
    end
end
"""


class ReserveTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))
        cls.script = save["LuaScript"] + """
            seats = {"White", "Red"}
            state.play = {count=2, tanks={
                {seat=1, troops={{name="Guard"},{name="Elite"},{name="Scout",home={7,1,-23}}}},
                {seat=2, troops={{name="Guard"}}}
            }}
            function station(count, seat, amount, sample)
                state.play.count, seats[seat] = count, available[seat]
                local a, scale = (seat-1)*math.pi*2/count, Tabletop.scale(count)
                local z = 7.6*scale - Tabletop.radius(count)
                local function point(x)
                    return {x*scale*math.cos(a)-z*math.sin(a),1,z*math.cos(a)+x*scale*math.sin(a)}
                end
                local spot = point(-7.5)
                local row = {seat=seat, troops={{name="Guard",home=spot}}}
                state.play.tanks = {row}
                local bag = reserve("dz:reserve:"..seat..":1")
                bag.setPosition(point(-6.1))
                fill(bag, seat, amount, scale)
                if sample then guard.setPosition(spot) end
                return bag,spot,row
            end
            function fillTanks(count, troops, leaders)
                for _, object in ipairs(getObjects()) do object.destruct() end
                local token = "/published/token-discs/t/test.jpg"
                state.play = {count=count, tanks={}}
                for i=1,count do
                    state.play.tanks[i] = {seat=i, name=available[i], token=token}
                    for j=1,troops+leaders do
                        local data = Pieces.tile("Casualty", token, nil, j<=troops and 1 or 1.8, false)
                        data.GMNotes = j<=troops and "dz:troop:"..i..":"..j or "dz:leader:"..i
                        data.Transform.posZ = -19
                        spawnObjectData({data=data})
                    end
                end
                Tanks.start(state.play)
                flush()
                return Tabletop.radius(count) - 9.27 * Tabletop.scale(count)
            end
            function reloadTanks() Tanks.start(state.play) flush() end
        """

    def setUp(self):
        self.lua = LuaRuntime()
        self.g = self.lua.globals()
        self.g.decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        self.lua.execute(TABLE + FIXTURE)
        self.lua.execute(self.script)

    def test_return_count_type_and_orientation(self):
        g = self.g
        g.dropOn(g.guard, g.crest)
        self.assertEqual(g.guards.getQuantity(), 1)
        for n in (2, 3, 17):
            g.dropOn(g.stack("dz:troop:1:2", n), g.crest)
        self.assertEqual(g.elites.getQuantity(), 22)
        for unit in g.elites.data.ContainedObjects.values():
            self.assertEqual(unit.GMNotes, "dz:troop:1:2")
            self.assertEqual(unit.Transform.rotZ, 0)
            self.assertEqual(unit.Transform.rotY, 180)
            self.assertIsNone(unit.Number)

    def test_tanks_fit_between_board_crests_and_player_stations(self):
        for count in range(2, 17):
            for troops, leaders in ((1, 0), (2, 5), (5, 8)):
                with self.subTest(count=count, troops=troops, leaders=leaders):
                    nearest = self.g.fillTanks(count, troops, leaders)
                    rim = self.g.find("dz:tanks:rim").getVectorLines()
                    inner, outer = (math.hypot(line.points[1][1], line.points[1][3]) for line in (rim[1], rim[2]))
                    self.assertGreater(inner - rim[1].thickness / 2, 16.5 + 1.3)
                    self.assertLess(outer + rim[2].thickness / 2, nearest)
                    discs = []
                    for o in self.g.getObjects().values():
                        if o.type != "Custom_Tile":
                            continue
                        p, radius = o.getPosition(), o.getScale().x
                        distance = math.hypot(p.x, p.z)
                        self.assertGreater(distance - radius, inner)
                        self.assertLess(distance + radius, outer - 0.61)
                        for x, z, other in discs:
                            self.assertGreater(math.hypot(x - p.x, z - p.z), radius + other)
                        discs.append((p.x, p.z, radius))
                    self.assertEqual(len(discs), count * (troops + leaders + 1))

    def test_reload_moves_old_front_row_once(self):
        g = self.g
        g.fillTanks(6, 1, 1)
        g.find("dz:tanks:label").setPosition(self.lua.table(0, 0.55, -20.40))
        troop = g.find("dz:troop:1:1")
        troop.setPosition(self.lua.table(0, 0.6, -17.9))
        g.reloadTanks()
        p = troop.getPosition()
        self.assertGreater(math.hypot(p.x, p.z) - troop.getScale().x, 18)
        troop.setPosition(self.lua.table(0, 0.6, -17.9))
        g.reloadTanks()
        self.assertEqual(troop.getPosition().z, -17.9)

    def test_unbagged_singleton_returns_to_its_own_spot(self):
        g = self.g
        scout = g.stack("dz:troop:1:3", 1)
        g.dropOn(scout, g.crest)
        self.assertFalse(scout.is_face_down)
        self.assertEqual((scout.getPosition().x, scout.getPosition().z), (7, -23))

    def test_empty_seat_can_be_managed_by_host(self):
        g = self.g
        g.Player.Red.seated = True
        troop = g.stack("dz:troop:2:1", 2)
        g.dropOn(troop, g.other, "White")
        self.assertEqual(g.enemy.getQuantity(), 0)
        g.dropOn(troop, g.other, "Red")
        g.Player.Red.seated = False
        g.dropOn(g.stack("dz:troop:2:1", 3), g.other, "White")
        self.assertEqual(g.enemy.getQuantity(), 5)

    def test_wrong_crest_and_unrelated_pieces_stay_put(self):
        g = self.g
        g.dropOn(g.guard, g.other)
        g.dropOn(g.guard, g.crest, "Red")
        g.dropOn(g.stack("dz:leader:1", 1), g.crest)
        g.dropOn(g.elites, g.crest)
        self.lua.execute("""
            local pile = stack("dz:troop:1:1", 2)
            pile.data.ContainedObjects = {{GMNotes="dz:troop:1:1"},{GMNotes="dz:troop:1:2"}}
            dropOn(pile, crest)
            pile.type = "Stack"
            dropOn(pile, crest)
        """)
        self.assertEqual(g.guards.getQuantity() + g.enemy.getQuantity() + g.elites.getQuantity(), 0)
        self.assertTrue(g.guard.is_face_down)

    def test_only_the_dropped_troops_move(self):
        g = self.g
        g.crest.zones = self.lua.table(g.reserve("dz:private"))
        g.dropOn(g.guard, g.crest)
        self.assertEqual(g.guards.getQuantity(), 0)
        g.crest.zones = self.lua.table()
        g.dropOn(g.guard, g.guards)
        self.assertTrue(g.guard.is_face_down)
        g.dropOn(g.stack("dz:troop:1:1", 3), g.crest)
        self.assertEqual(g.guards.getQuantity(), 3)
        self.assertFalse(g.guard.isDestroyed())
        self.assertEqual(g.guard.getPosition().x, g.guards.getPosition().x)

    def test_no_return_for_held_locked_or_fallen_troops(self):
        g = self.g
        for held in (g.guard, g.crest, g.guards):
            held.held_by_color = "White"
            g.dropOn(g.guard, g.crest)
            held.held_by_color = None
        g.guard.setLock(True)
        g.dropOn(g.guard, g.crest)
        g.guard.setLock(False)
        g.dropOn(g.guard, g.tank)
        g.onObjectPickUp("White", g.guard)
        g.dropOn(g.guard, g.crest)
        self.assertEqual(g.guards.getQuantity(), 0)
        g.onObjectPickUp("White", g.guard)
        g.dropOn(g.guard, g.crest)
        self.assertEqual(g.guards.getQuantity(), 1)

    def test_six_includes_the_sample_and_is_face_up(self):
        g = self.g
        bag, spot, _ = g.station(6, 1, 13, True)
        self.assertTrue(g.onObjectNumberTyped(bag, "White", 6))
        self.assertEqual((len(g.draws), bag.getQuantity()), (5, 8))
        self.assertFalse(g.guard.is_face_down)
        for i, draw in g.draws.items():
            p = draw.unit.getPosition()
            self.assertEqual((p.x, p.z), (spot[1], spot[3]))
            self.assertAlmostEqual(p.y, 0.65 + 0.13*i)
            self.assertFalse(draw.unit.is_face_down)
            self.assertEqual(draw.unit.getRotation().y, 180)

    def test_sixteen_seats_two_digits_without_a_sample(self):
        g = self.g
        bag, spot, row = g.station(16, 16, 14, False)
        row.troops[1].home = None  # Case taken from a larger homebrew bag.
        self.assertTrue(g.onObjectNumberTyped(bag, "Plum", 12))
        self.assertEqual((len(g.draws), bag.getQuantity()), (12, 2))
        for draw in g.draws.values():
            p = draw.unit.getPosition()
            self.assertAlmostEqual(p.x, spot[1])
            self.assertAlmostEqual(p.z, spot[3])
            self.assertAlmostEqual(draw.unit.getRotation().y, 202.5)

    def test_ignore_wrong_kinds_and_bagged_stacks_before_any_draw(self):
        g = self.g
        bag, _, _ = g.station(6, 1, 7, True)
        bag.data.ContainedObjects[2].GMNotes = "dz:troop:1:2"
        bag.data.ContainedObjects[4].Number = 3
        g.onObjectNumberTyped(bag, "White", 7)
        self.assertIn("enough", g.notice)
        self.assertTrue(g.guard.is_face_down)
        self.assertEqual(bag.getQuantity(), 7)
        g.onObjectNumberTyped(bag, "White", 6)
        self.assertEqual([d.index for d in g.draws.values()], [6, 5, 4, 2, 0])
        self.assertEqual(bag.getQuantity(), 2)

    def test_suppress_native_draw_if_blocked_or_not_owner(self):
        g = self.g
        bag, spot, _ = g.station(6, 1, 8, False)
        self.assertTrue(g.onObjectNumberTyped(bag, "Red", 3))
        self.assertTrue(g.onObjectNumberTyped(bag, "White", 0))
        g.crest.setPosition(spot)
        self.assertTrue(g.onObjectNumberTyped(bag, "White", 4))
        self.assertIn("Clear", g.notice)
        self.assertEqual((len(g.draws), bag.getQuantity()), (0, 8))
        self.assertFalse(g.onObjectNumberTyped(g.guard, "White", 3))


if __name__ == "__main__":
    unittest.main()
