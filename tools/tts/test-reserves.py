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
            function saveReturn() return state.play, Motion.save() end
            function restoreReturn(play, moves) state.play=play Motion.restore(moves) end
            function revival()
                state.play.phases = {{id="revival"}}
                reloadTanks()
                return find("dz:tanks:1")
            end
            function plates(count, seat, kinds, amount, star, hue, planet)
                for _, object in ipairs(getObjects()) do object.destruct() end
                seats = Seating.resize(count)
                color = seats[seat]
                Player[color].seated = true
                local token = "/published/faction-tokens/t/token.jpg"
                local troops, art = {}, {}
                for i=1,kinds do
                    troops[i] = {name="Troops", troopId=i, hasBack=true, count=amount,
                        vector=i==1 and "/obj/troop/atreides.obj" or nil, star=star, hue=hue,
                        planet=planet and "Caladan" or nil}
                    art[i] = {troopId=i, front=token, back="/published/faction-troops/t/back.jpg"}
                end
                local kits = {{seat=seat, variant={id="test", name="Test", variantName="Test"}, extras={}, definition={
                    token=token, tokenBack=token, troops=art, data={rules={spiceCount=1},
                        name="Test", themeColor="#FF6633", troops=troops, leaders={}}
                }}}
                if planet then
                    kits[1].definition.data.planets = {{name="Caladan", image="/image/planet/08.png", description="Home"}}
                end
                local plan = Layout.plan({territories={}}, kits, {}, {front=token})
                state.play = {count=count,tanks=Tanks.roster(kits, plan),order=Order.prepare(kits)}
                for _, data in ipairs(plan) do
                    local tag = data.GMNotes or ""
                    if tag:match("^dz:reserve") or tag:match("^dz:troop:") or tag:match("^dz:faction:")
                        or tag:match("^dz:planet:") then
                        spawnObjectData({data=data})
                    end
                end
                return Tabletop.station(count, seat, -3.44, 7.91)
            end
            function point(x, depth)
                return Tabletop.station(state.play.count, state.play.tanks[1].seat, x, depth or 7.91)
            end
            function atHome(piece)
                return Tanks.atHome(state.play, piece, state.play.tanks[1].seat)
            end
            function placementGuide()
                state.play.opening = {steps={{kind="forces", ready=true}}, index=1, ordered=true}
                Order.phase(state.play)
                _G.turn(find("dz:order:" .. state.play.tanks[1].seat), 15, color)
            end
            function oldPlates()
                local row = state.play.tanks[1]
                row.centered = nil
                for i, troop in ipairs(row.troops) do
                    local key = row.seat .. ":" .. i
                    local p = point(-6.1+(i-1)*2.9, 7.6)
                    troop.home = {p.x, 1, p.z}
                    find("dz:reserve:"..key).setPosition({p.x, 0.51, p.z})
                    find("dz:troop:"..key).setPosition(troop.home)
                end
            end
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

    def test_native_stack_on_matching_relief_and_plain_fallback(self):
        g = self.g
        g.plates(6, 1, 2, 17)
        first, second = g.find("dz:reserve:1:1"), g.find("dz:reserve:1:2")
        emblem = first.data.ChildObjects[2]
        self.assertIn("/obj/troop/atreides.obj", emblem.CustomMesh.MeshURL)
        self.assertAlmostEqual(emblem.ColorDiffuse.r, 141 / 255)
        self.assertEqual(len(second.data.ChildObjects), 1)
        for i, plate in enumerate((first, second), 1):
            pile = g.find(f"dz:troop:1:{i}")
            self.assertEqual(pile.getQuantity(), 17)
            self.assertIsNone(pile.data.ContainedObjects)
            self.assertEqual(plate.data.Name, "Custom_Model")
            self.assertTrue(plate.getLock() and not pile.getLock())
            self.assertIn("/obj/medal/reserve.obj", plate.data.CustomMesh.MeshURL)
            self.assertAlmostEqual(plate.data.ColorDiffuse.r, 24 / 255)
            trim = plate.data.ChildObjects[1]
            self.assertIn("/obj/medal/reserve-inlay.obj", trim.CustomMesh.MeshURL)
            self.assertAlmostEqual(trim.ColorDiffuse.r, 128 / 255)
            for layer in plate.data.ChildObjects.values():
                self.assertIsNone(layer.CustomMesh.DiffuseURL)
                self.assertIn("/obj/copperplate/collider.obj", layer.CustomMesh.ColliderURL)
                self.assertEqual(layer.CustomMesh.CustomShader.SpecularIntensity, 0)
                self.assertFalse(layer.CustomMesh.CastShadows)
            self.assertLess(plate.getPosition().y, pile.getPosition().y)
            self.assertEqual(plate.getPosition().x, pile.getPosition().x)
            self.assertNotEqual(pile.data.CustomImage.ImageURL, pile.data.CustomImage.ImageSecondaryURL)
        self.assertEqual(len(first.data.ChildObjects), 2)

    def test_authored_star_keeps_its_side_hue_and_height_above_the_figure(self):
        g = self.g
        for side, hue in (("right", "#403a24"), ("left", None), ("right-red", "#b21c16")):
            path = f"/obj/troop_modifier/star-{side}.obj"
            g.plates(16, 16, 2, 3, path, hue)
            plate = g.find("dz:reserve:16:1").data
            emblem, outline, star = (plate.ChildObjects[i] for i in range(2, 5))
            self.assertIn(path, star.CustomMesh.MeshURL)
            self.assertIn(f"/obj/outline/troop_modifier-star-{side}.obj", outline.CustomMesh.MeshURL)
            self.assertAlmostEqual(star.Transform.posX, -0.79)
            self.assertAlmostEqual(star.Transform.posZ, -0.79)
            self.assertAlmostEqual(emblem.Transform.scaleX / star.Transform.scaleX, 0.73)
            self.assertGreater(abs(outline.ColorDiffuse.g - star.ColorDiffuse.g), 0.5)
            for i, channel in enumerate("rgb"):
                ink = hue or "#f6f4cc"
                self.assertAlmostEqual(star.ColorDiffuse[channel], int(ink[1+2*i:3+2*i], 16) / 255)
            def height(layer):
                return (layer.Transform.posY + 10 * layer.Transform.scaleY) * plate.Transform.scaleY
            self.assertGreater(height(outline) - height(emblem), 0.006)
            self.assertGreater(height(star), height(outline))
            self.assertLess(height(star), 0.125 * plate.Transform.scaleY)
            self.assertEqual(len(g.find("dz:reserve:16:2").data.ChildObjects), 1)

    def test_stack_identified_by_its_members_returns_then_draws_from_stack_and_plate(self):
        g = self.g
        spot = g.plates(6, 1, 1, 3)
        g.find("dz:troop:1:1").destruct()
        tile = dict(Name="Custom_Tile", GMNotes="dz:troop:1:1", Transform=dict(scaleX=0.5, scaleZ=0.5))
        stack = g.spawnObjectData(self.lua.table_from(dict(data=dict(
            Name="Stack", GMNotes="", Transform=dict(scaleX=0.5, scaleZ=0.5),
            ContainedObjects=[dict(tile) for _ in range(3)],
        )), recursive=True))
        g.dropOn(stack, g.find("dz:faction:1"))
        plate = g.find("dz:reserve:1:1")
        self.assertEqual(stack.getPosition().x, plate.getPosition().x)
        for expected, source in ((2, plate), (1, stack)):
            self.assertTrue(g.onObjectNumberTyped(source, "White", 1))
            self.assertEqual(stack.getQuantity(), expected)
            tile = g.find("dz:troop:1:1")
            self.assertAlmostEqual(tile.getPosition().x, spot.x)
            tile.destruct()

    def test_number_preserves_face_and_typed_draw_returns_to_plate(self):
        g = self.g
        spot = g.plates(6, 1, 2, 17)
        pile = g.find("dz:troop:1:1")
        pile.setRotation(self.lua.table(0, 180, 180))
        self.assertTrue(g.onObjectNumberTyped(pile, "Red", 5))
        self.assertTrue(g.onObjectNumberTyped(pile, "White", 18))
        self.assertEqual(pile.getQuantity(), 17)
        self.assertTrue(g.onObjectNumberTyped(pile, "White", 5))
        self.assertEqual(pile.getQuantity(), 12)
        shipment = [o for o in g.getObjects().values() if o.getGMNotes() == pile.getGMNotes()
                    and o.getGUID() != pile.getGUID()]
        self.assertEqual(len(shipment), 5)
        for tile in shipment:
            self.assertTrue(tile.is_face_down)
            self.assertAlmostEqual(tile.getPosition().x, spot.x)
            self.assertAlmostEqual(tile.getPosition().z, spot.z)
        for tile in shipment[1:]:
            shipment[0].putObject(tile)
        g.dropOn(shipment[0], g.find("dz:faction:1"))
        self.assertEqual(pile.getQuantity(), 17)
        self.assertEqual(g.find("dz:troop:1:2").getQuantity(), 17)

    def test_centered_shipments_fill_four_gaps_in_order_then_stop(self):
        g = self.g
        for seats in range(2, 17):
            with self.subTest(seats=seats):
                g.plates(seats, seats, 1, 8)
                pile = g.find(f"dz:troop:{seats}:1")
                for x in (-3.44, -4.75, -6.06, -7.37):
                    for tag, depth in (("dz:bribes:1", 6.42), ("dz:pact:offer:1", 9.34)):
                        p = g.point(x, depth)
                        g.spawnObjectData(self.lua.table_from(dict(data=dict(
                            Name="Custom_Tile", GMNotes=tag, Transform=dict(posX=p.x, posY=0.6, posZ=p.z)
                        )), recursive=True))
                    self.assertTrue(g.onObjectNumberTyped(pile, g.color, 1))
                    spot = g.point(x)
                    hits = [o for o in g.getObjects().values() if o.getGMNotes() == pile.getGMNotes()
                            and math.hypot(o.getPosition().x - spot.x, o.getPosition().z - spot.z) < 0.01]
                    self.assertEqual(len(hits), 1, x)
                g.notice = None
                self.assertTrue(g.onObjectNumberTyped(pile, g.color, 2))
                self.assertEqual(pile.getQuantity(), 4)
                self.assertIn("Clear", g.notice)
                hits[0].destruct()
                g.onObjectNumberTyped(pile, g.color, 2)
                self.assertEqual(pile.getQuantity(), 2)

    def test_saved_off_center_reserves_keep_their_own_draw_spot(self):
        g = self.g
        g.plates(8, 3, 2, 5)
        g.oldPlates()
        pile = g.find("dz:troop:3:2")
        self.assertTrue(g.onObjectNumberTyped(pile, g.color, 5))
        p = g.point(-4.6, 7.6)
        self.assertAlmostEqual(pile.getPosition().x, p.x)
        self.assertAlmostEqual(pile.getPosition().z, p.z)

    def test_planet_accepts_returns_to_each_group_without_individual_plates(self):
        g = self.g
        for kinds in (1, 3, 7):
            with self.subTest(kinds=kinds):
                spot = g.plates(16, 16, kinds, 4, None, None, True)
                planet = g.find("dz:planet:16:1")
                self.assertFalse(g.atHome(planet))
                self.assertFalse(g.onObjectNumberTyped(planet, g.color, 2))
                self.assertFalse(any(o.getGMNotes().startswith("dz:reserve:") for o in g.getObjects().values()))
                for kind in range(1, kinds+1):
                    pile = g.find(f"dz:troop:16:{kind}")
                    home = pile.getPosition()
                    self.assertTrue(g.atHome(pile))
                    self.assertTrue(g.onObjectNumberTyped(pile, g.color, 4))
                    self.assertFalse(g.atHome(pile))
                    self.assertAlmostEqual(pile.getPosition().x, spot.x)
                    self.assertAlmostEqual(pile.getPosition().z, spot.z)
                    g.dropOn(pile, g.find("dz:faction:16"), g.color)
                    self.assertTrue(g.atHome(pile))
                    self.assertAlmostEqual(pile.getPosition().x, home.x)
                    self.assertAlmostEqual(pile.getPosition().z, home.z)
                    self.assertEqual(pile.getQuantity(), 4)

    def test_revival_to_a_planet_with_no_plate(self):
        g = self.g
        g.plates(6, 1, 1, 5, None, None, True)
        pile = g.find("dz:troop:1:1")
        marker = g.revival()
        g.dropOn(pile.takeObject(), marker)
        self.assertEqual(pile.getQuantity(), 4)
        g.flip(marker)
        self.assertEqual(pile.getQuantity(), 5)

    def test_setup_guide_finds_only_the_stack_still_on_the_planet(self):
        g = self.g
        g.plates(6, 1, 2, 4, None, None, True)
        departing = g.find("dz:troop:1:1")
        self.assertTrue(g.onObjectNumberTyped(departing, "White", 4))
        g.placementGuide()
        self.assertFalse(departing.highlighted)
        self.assertTrue(g.find("dz:troop:1:2").highlighted)
        self.assertFalse(g.find("dz:planet:1:1").highlighted)

    def returning(self, amount):
        g = self.g
        g.plates(2, 1, 1, 17)
        pile = g.find("dz:troop:1:1")
        self.assertTrue(g.onObjectNumberTyped(pile, "White", amount))
        g.Time = self.lua.table(time=1)
        for tile in list(g.getObjects().values()):
            if tile.getGMNotes() == pile.getGMNotes() and tile.getGUID() != pile.getGUID():
                tile.isSmoothMoving = lambda: False
                g.dropOn(tile, g.find("dz:faction:1"), "White", 0)
                self.assertTrue(tile.getLock())
        return pile

    def test_two_returns_while_first_stack_is_still_landing(self):
        pile = self.returning(2)
        self.assertEqual(pile.getQuantity(), 15)
        self.g.flush()
        self.assertEqual(pile.getQuantity(), 17)

    def test_return_never_chases_a_stack_moved_before_arrival(self):
        pile = self.returning(1)
        pile.setPosition(self.lua.table(0, 0.6, 0))
        self.g.flush()
        self.assertEqual(pile.getQuantity(), 16)
        self.assertTrue(self.g.onObjectNumberTyped(self.g.find("dz:reserve:1:1"), "White", 1))
        self.assertIsNone(self.g.notice)
        self.assertEqual(pile.getQuantity(), 16)

    def test_reload_during_return_draws_across_surviving_piles(self):
        g = self.g
        self.returning(1)
        play, moves = g.saveReturn()
        g.discardCallbacks()
        self.lua.execute(self.script)
        g.restoreReturn(play, moves)
        plate = g.find("dz:reserve:1:1")
        self.assertTrue(g.onObjectNumberTyped(plate, "White", 1))
        self.assertIsNone(g.notice)
        g.flush()
        def on_plate():
            return sum(max(1, o.getQuantity()) for o in g.getObjects().values()
                       if o.getGMNotes() == "dz:troop:1:1" and g.atHome(o))
        self.assertEqual(on_plate(), 16)
        for o in list(g.getObjects().values()):
            if o.getGMNotes() == "dz:troop:1:1" and not g.atHome(o):
                o.setPosition(self.lua.table(0, 1, 0))
        g.onObjectNumberTyped(plate, "White", 16)
        g.flush()
        self.assertEqual(on_plate(), 0)

    def test_revival_checks_the_plate_before_and_after_a_split(self):
        g = self.g
        g.plates(2, 1, 1, 17)
        reserve = g.find("dz:troop:1:1")
        fallen = reserve.takeObject()
        fallen.putObject(reserve.takeObject())
        marker = g.revival()
        g.dropOn(fallen, marker)
        reserve.setLock(True)
        g.flip(marker)
        self.assertEqual(fallen.getQuantity(), 2)
        self.assertIn("unlock", g.notice)
        g.notice = None
        reserve.setLock(False)
        g.flip(marker, 0)
        self.assertEqual(fallen.getQuantity(), -1)
        reserve.setLock(True)
        g.flush()
        self.assertEqual(fallen.getQuantity(), 2)
        self.assertIn("unlock", g.notice)
        reserve.setLock(False)
        g.flip(marker)
        self.assertEqual(reserve.getQuantity(), 16)

    def test_whole_stack_and_singleton_share_the_rotated_homebrew_strip(self):
        g = self.g
        for n in (1, 8):
            spot = g.plates(16, 16, 7, n)
            pile, plate = g.find("dz:troop:16:7"), g.find("dz:reserve:16:7")
            self.assertTrue(g.onObjectNumberTyped(plate, g.color, n))
            g.flush()
            self.assertAlmostEqual(pile.getPosition().x, spot.x)
            self.assertAlmostEqual(pile.getPosition().z, spot.z)
            self.assertFalse(g.onObjectNumberTyped(pile, g.color, n))
            g.dropOn(pile, g.find("dz:faction:16"), g.color)
            self.assertAlmostEqual(pile.getPosition().x, plate.getPosition().x)
            self.assertAlmostEqual(pile.getPosition().z, plate.getPosition().z)
            self.assertLess(pile.getScale().x, plate.getScale().x)
            self.assertEqual(max(1, pile.getQuantity()), n)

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
