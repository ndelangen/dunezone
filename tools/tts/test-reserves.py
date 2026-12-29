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
            function reloadTanks(covered) Tanks.start(state.play, covered) flush() end
            function revealTanks() Tanks.reveal(state.play) flush() end
            function tankBounds() return Vats.inner, Vats.outer, Vats.halfAngle end
            function casualty(tag, count)
                local data = Pieces.tile("Fallen", "/published/token-discs/t/test.jpg", nil, 1, true)
                data.GMNotes = tag
                data.Transform.posZ = -19
                if count > 1 then data.Name, data.Number = "Custom_Tile_Stack", count end
                local o = spawnObjectData({data=data})
                o.isSmoothMoving = function() return false end
                return o
            end
            function manualTanks(value)
                state.play.manualTanks = value
                reloadTanks()
            end
            function freeRevival(amount)
                return Tanks.free(state.play, 1, amount, function(n)
                    revived = n
                    callbacks = (callbacks or 0) + 1
                end, "White")
            end
            function nextPhase()
                state.play.phases = {{id="battle"}}
                Tanks.phase(state.play)
            end
            function watchTanks()
                exits, changes = {}, 0
                Tanks.onManual = function(_, seat) exits[#exits+1] = seat end
                Tanks.onChanged = function() changes = changes + 1 end
            end
            function occupied() return Tanks.casualties(state.play) end
            function resumeTanks()
                local pending = Motion.save()
                discardCallbacks()
                for _, object in ipairs(getObjects()) do Motion.cancel(object) end
                Motion.restore(pending)
                reloadTanks()
            end
            function saveReturn() return state.play, Motion.save() end
            function restoreReturn(play, moves) state.play=play Motion.restore(moves) end
            function revival()
                state.play.phases = {{id="revival"}}
                state.play.phaseStep = 0
                state.play.order = state.play.order or state.play.tanks
                reloadTanks()
                Order.phase(state.play)
                Revival.phase(state.play)
                flush()
                return find("dz:tanks:1")
            end
            function reviveOne(duration)
                find("dz:revival:coin").menu["Revive one troop"]("White")
                flush(duration)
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
                        or tag:match("^dz:planet:") or tag:match("^dz:bribes:") or tag:match("^dz:alliancePlate:")
                        or tag:match("^dz:alliance:") or tag:match("^dz:offerLabel:") then
                        spawnObjectData({data=data})
                    end
                end
                return Tabletop.station(count, seat, -3.44, 6.74)
            end
            function point(x, depth)
                return Tabletop.station(state.play.count, state.play.tanks[1].seat, x, depth or 6.74)
            end
            function spiceSpot(index)
                return SpiceSpot.position(state.play, state.play.tanks[1].seat, index)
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
                find("dz:bribes:" .. row.seat).destruct()
                find("dz:alliancePlate:" .. row.seat).destruct()
                find("dz:alliance:" .. row.seat).destruct()
                find("dz:offerLabel:" .. row.seat).destruct()
                for i, troop in ipairs(row.troops) do
                    local key = row.seat .. ":" .. i
                    local p = point(-6.1+(i-1)*2.9, 7.6)
                    troop.home = {p.x, 1, p.z}
                    find("dz:reserve:"..key).setPosition({p.x, 0.51, p.z})
                    find("dz:troop:"..key).setPosition(troop.home)
                end
                SpiceSpot.restore(state.play)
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

    def test_spice_uses_the_troop_well_with_a_spice_relief_on_every_table(self):
        g = self.g
        for seats in range(2, 17):
            with self.subTest(seats=seats):
                g.plates(seats, seats, 1, 3)
                troop = g.find(f"dz:reserve:{seats}:1")
                well = g.find(f"dz:bribes:{seats}")
                self.assertEqual(well.data.CustomMesh.MeshURL, troop.data.CustomMesh.MeshURL)
                self.assertEqual(well.getScale().x, troop.getScale().x)
                self.assertEqual(well.getRotation().y, troop.getRotation().y)
                self.assertEqual(len(well.data.ChildObjects), 2)
                trim, symbol = well.data.ChildObjects[1], well.data.ChildObjects[2]
                self.assertIn("/obj/medal/reserve-inlay.obj", trim.CustomMesh.MeshURL)
                self.assertIn("/obj/icon/spice.obj", symbol.CustomMesh.MeshURL)
                self.assertFalse(well.data.Tooltip or well.data.DragSelectable)
                p = well.getPosition()
                self.assertAlmostEqual(g.spiceSpot(1).x, p.x)
                self.assertAlmostEqual(g.spiceSpot(1).z, p.z)
                for index in range(2, 8):
                    q = g.spiceSpot(index)
                    self.assertGreater(math.hypot(q.x - p.x, q.z - p.z), well.getScale().x + 0.4)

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
        g.Player.Red.seated = True
        self.assertTrue(g.onObjectNumberTyped(pile, "Red", 5))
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
        g.dropOn(shipment[0], g.find("dz:faction:1"), "Red")
        self.assertEqual(pile.getQuantity(), 17)
        self.assertEqual(g.find("dz:troop:1:2").getQuantity(), 17)

    def test_public_plate_cannot_draw_a_private_stack(self):
        g = self.g
        g.Player.Red.seated = True
        for kind in ("Shield", "Hand", "FogOfWar"):
            with self.subTest(zone=kind):
                g.plates(6, 1, 1, 8)
                pile = g.find("dz:troop:1:1")
                tag = "dz:private" if kind == "Shield" else ""
                pile.zones = self.lua.table(self.lua.table(type=kind, getGMNotes=lambda: tag))
                for piece in (pile, g.find("dz:reserve:1:1")):
                    self.assertTrue(g.onObjectNumberTyped(piece, "Red", 3))
                    self.assertEqual(pile.getQuantity(), 8)

    def test_only_the_home_stack_faces_the_seat(self):
        g = self.g
        for planet in (False, True):
            with self.subTest(planet=planet):
                g.plates(6, 3, 1, 10, None, None, planet)
                pile = g.find("dz:troop:3:1")
                self.assertEqual(pile.getRotation().y, 60)
                g.onObjectNumberTyped(pile, g.color, 1)
                g.flush()
                loose, = [o for o in g.getObjects().values() if o.getGMNotes() == pile.getGMNotes()
                          and o.getGUID() != pile.getGUID()]
                self.assertEqual(loose.getRotation().y, 180)
                for x, z, expected in ((2, 3, 180), (pile.getPosition().x, pile.getPosition().z, 60)):
                    loose.setPosition(self.lua.table(x, 1, z))
                    loose.setRotation(self.lua.table(0, 37, 180))
                    g.onObjectDrop(g.color, loose)
                    g.flush()
                    self.assertEqual(loose.getRotation().y, expected)
                    self.assertTrue(loose.is_face_down)

    def test_centered_shipments_fill_four_gaps_in_order_then_stop(self):
        g = self.g
        for seats in range(2, 17):
            with self.subTest(seats=seats):
                g.plates(seats, seats, 1, 8, None, None, True)
                pile = g.find(f"dz:troop:{seats}:1")
                for tag, x in (("planet", 0), ("alliance", -5.4), ("alliancePlate", -5.4), ("bribes", 5.4)):
                    p = g.find(f"dz:{tag}:{seats}" + (":1" if tag == "planet" else "")).getPosition()
                    expected = g.point(x, 7.91)
                    self.assertAlmostEqual(p.x, expected.x)
                    self.assertAlmostEqual(p.z, expected.z)
                for x in (-3.44, -4.75, -6.06, -7.37):
                    p = g.point(x, 9.27)
                    g.spawnObjectData(self.lua.table_from(dict(data=dict(
                        Name="Custom_Tile", GMNotes="dz:pact:offer:1", Transform=dict(posX=p.x, posY=0.6, posZ=p.z)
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
        well, expected = g.find("dz:bribes:3"), g.point(2.28, 7.6)
        self.assertAlmostEqual(well.getPosition().x, expected.x)
        self.assertAlmostEqual(well.getPosition().z, expected.z)
        self.assertEqual(well.getRotation().y, 270)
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
        g.reviveOne()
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
        g.reviveOne()
        self.assertEqual(fallen.getQuantity(), 2)
        self.assertIn("unlock", g.notice)
        g.notice = None
        reserve.setLock(False)
        g.reviveOne(0)
        self.assertEqual(fallen.getQuantity(), -1)
        reserve.setLock(True)
        g.flush()
        self.assertEqual(fallen.getQuantity(), 2)
        self.assertIn("unlock", g.notice)
        reserve.setLock(False)
        g.reviveOne()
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
                    inner, outer, half_angle = self.g.tankBounds()
                    self.assertGreater(inner, 16.5 + 1.3)
                    self.assertLess(outer, nearest)
                    discs = []
                    for o in self.g.getObjects().values():
                        if o.type != "Custom_Tile":
                            continue
                        p, radius = o.getPosition(), o.getScale().x
                        distance = math.hypot(p.x, p.z)
                        self.assertGreater(distance - radius, inner + 0.12)
                        self.assertLess(distance + radius, outer - 0.12)
                        self.assertLess(abs(math.atan2(p.x, -p.z)) + math.asin(radius / distance), half_angle)
                        for x, z, other in discs:
                            self.assertGreater(math.hypot(x - p.x, z - p.z), radius + other)
                        discs.append((p.x, p.z, radius))
                    self.assertEqual(len(discs), count * (troops + leaders))

    def test_reload_moves_old_front_row_once(self):
        g = self.g
        for covered in (False, True):
            g.fillTanks(6, 1, 1)
            label = self.lua.execute('return spawnObjectData({data={Name="BlockSquare", GMNotes="dz:tanks:label"}})')
            label.setPosition(self.lua.table(0, 0.55, -20.40))
            troop = g.find("dz:troop:1:1")
            troop.setPosition(self.lua.table(0, 0.6, -17.9))
            g.reloadTanks(covered)
            if covered:
                g.reloadTanks(True)
                self.assertLess(label.getPosition().y, -3)
                self.assertEqual(troop.getPosition().z, -17.9)
                g.revealTanks()
            self.assertTrue(label.isDestroyed())
            p = troop.getPosition()
            self.assertGreater(math.hypot(p.x, p.z) - troop.getScale().x, 18)
            troop.setPosition(self.lua.table(0, 0.6, -17.9))
            g.reloadTanks()
            self.assertEqual(troop.getPosition().z, -17.9)

    def test_leaders_wrap_at_three_and_keep_a_common_size_through_six(self):
        g = self.g
        for seats in (2, 6, 16):
            radii = set()
            for n in range(1, 9):
                g.fillTanks(seats, 1, n)
                leaders = [o for o in g.getObjects().values() if o.getGMNotes() == "dz:leader:1"]
                rows, arc_rows = {}, {}
                for leader in leaders:
                    p = leader.getPosition()
                    r = round(math.hypot(p.x, p.z), 5)
                    z = round(-p.z, 5)
                    rows[z] = rows.get(z, 0) + 1
                    arc_rows[r] = arc_rows.get(r, 0) + 1
                    if n <= 6:
                        radii.add(round(leader.getScale().x, 5))
                expected = [min(3, n - i) for i in range(0, n, 3)]
                self.assertIn(expected, [[layout[k] for k in sorted(layout)] for layout in (rows, arc_rows)])
            self.assertEqual(len(radii), 1)

    def test_troops_center_on_the_symbol_with_leaders_directly_below(self):
        g = self.g
        for seats in (2, 6, 16):
            g.fillTanks(seats, 1, 0)
            for seat in range(1, seats + 1):
                mark = g.find(f"dz:tanks:{seat}").getPosition()
                troop = g.find(f"dz:troop:{seat}:1").getPosition()
                self.assertAlmostEqual(troop.x, mark.x)
                self.assertAlmostEqual(troop.z, mark.z)
        g.fillTanks(6, 1, 3)
        for seat in range(1, 7):
            mark = g.find(f"dz:tanks:{seat}").getPosition()
            troop = g.find(f"dz:troop:{seat}:1").getPosition()
            portraits = [o.getPosition() for o in g.getObjects().values() if o.getGMNotes() == f"dz:leader:{seat}"]
            self.assertAlmostEqual(troop.x, mark.x)
            self.assertAlmostEqual(sum(p.x for p in portraits) / 3, mark.x)
            self.assertTrue(all(p.z < mark.z < troop.z for p in portraits))

    def test_reloaded_tanks_align_both_faces_to_board_north(self):
        g = self.g
        g.fillTanks(6, 1, 1)
        troop = g.find("dz:troop:2:1")
        leader = g.find("dz:leader:3")
        marker = g.find("dz:tanks:2")
        old_yaw = marker.getRotation().y
        troop.setRotation(self.lua.table(0, 45, 0))
        leader.setRotation(self.lua.table(0, 315, 180))
        g.reloadTanks()
        self.assertEqual((troop.getRotation().y, leader.getRotation().y), (180, 180))
        self.assertTrue(leader.is_face_down)
        self.assertFalse(troop.is_face_down)
        self.assertEqual(marker.getRotation().y, old_yaw)

    def test_tanks_merge_matching_faces_after_reload_mid_sort(self):
        g = self.g
        g.fillTanks(16, 0, 0)
        marker = g.find("dz:tanks:7")
        g.Time = self.lua.table(time=1)
        casualties = [g.casualty("dz:troop:1:1", n) for n in (3, 1, 2, 4)]
        casualties[-1].setRotation(self.lua.table(0, 0, 180))
        other = g.casualty("dz:troop:2:1", 2)
        for piece in [*casualties, other]:
            g.dropOn(piece, marker, "White", 0)
        g.flush(2)
        self.assertTrue(all(o.getLock() for o in casualties))
        g.resumeTanks()

        def quantities():
            return sorted(o.getQuantity() for o in g.getObjects().values() if o.getGMNotes() == "dz:troop:1:1")

        self.assertEqual(quantities(), [4, 6])
        self.assertEqual(other.getQuantity(), 2)
        g.flip(casualties[-1])
        self.assertEqual(quantities(), [10])
        self.assertFalse(g.find("dz:troop:1:1").getLock())

    def test_native_flip_resorts_only_after_the_face_settles(self):
        g = self.g
        g.fillTanks(6, 0, 0)
        first, second = g.casualty("dz:troop:1:1", 3), g.casualty("dz:troop:1:1", 4)
        second.setRotation(self.lua.table(0, 0, 180))
        g.reloadTanks()
        second.resting = False
        g.onObjectRotate(second, 0, 0, "White", 0, 180)
        g.flush(4)
        second.setRotation(self.lua.table(0, 0, 0))
        g.flush(20)
        self.assertEqual((first.getQuantity(), second.getQuantity()), (3, 4))
        second.resting = True
        g.flush()
        self.assertEqual(g.find("dz:troop:1:1").getQuantity(), 7)

    def test_drop_during_a_flip_does_not_merge_with_the_old_face(self):
        g = self.g
        g.fillTanks(6, 0, 0)
        first, second = g.casualty("dz:troop:1:1", 3), g.casualty("dz:troop:1:1", 4)
        g.onObjectRotate(second, 0, 180, "White", 0, 0)
        g.dropOn(first, g.find("dz:tanks:1"), "White", 8)
        self.assertFalse(first.isDestroyed())
        second.setRotation(self.lua.table(0, 0, 180))
        g.flush()
        self.assertEqual((first.getQuantity(), second.getQuantity()), (3, 4))
        self.assertNotEqual(first.getPosition().x, second.getPosition().x)

    def test_sorting_by_hand_and_legacy_untyped_casualties(self):
        g = self.g
        g.fillTanks(6, 0, 0)
        g.manualTanks(True)
        first = g.casualty("dz:troop:3", 3)
        second = g.casualty("dz:troop:3", 2)
        g.dropOn(second, g.find("dz:tanks:4"))
        self.assertEqual(first.getPosition().z, -19)
        self.assertEqual((first.getQuantity(), second.getQuantity()), (3, 2))
        g.manualTanks(False)
        self.assertEqual(g.find("dz:troop:3").getQuantity(), 5)

    def test_drag_tracks_the_public_origin_until_the_leader_lands(self):
        g = self.g
        g.fillTanks(2, 0, 1)
        marker = g.revival()
        g.watchTanks()
        leader = g.find("dz:leader:2")
        for destination in (marker, g.reserve("outside")):
            leader.held_by_color = "White"
            g.onObjectPickUp("White", leader)
            leader.setPosition(self.lua.table(2, 3, 21))
            g.flush()
            self.assertTrue(g.occupied()[2])
            self.assertEqual(len(g.exits), 0)
            leader.held_by_color = None
            if destination.getGMNotes() == "outside":
                leader.zones = self.lua.table(g.reserve("dz:private"))
            g.dropOn(leader, destination)
        self.assertEqual(list(g.exits.values()), [2])
        self.assertFalse(g.occupied()[2])
        self.assertTrue(g.occupied()[1])
        self.assertGreater(g.changes, 0)

    def test_container_destination_and_source_control_the_claim(self):
        g = self.g
        g.fillTanks(2, 0, 0)
        g.manualTanks(True)
        a, b = [g.casualty("dz:troop:2:1", n) for n in (3, 4)]
        private, mixed = [g.casualty("dz:troop:1:1", 2) for _ in range(2)]
        private.zones = self.lua.table(g.reserve("dz:private"))
        mixed.data.ContainedObjects = self.lua.table(self.lua.table(GMNotes="dz:troop:2:1"))
        g.revival()
        g.watchTanks()
        self.assertFalse(g.occupied()[1])
        g.onObjectEnterContainer(a, b)
        a.putObject(b)
        g.flush()
        self.assertEqual(a.getQuantity(), 7)
        self.assertEqual(len(g.exits), 0)
        bag = g.reserve("outside")
        for item in (private, mixed, a):
            g.onObjectPickUp("White", item)
            g.onObjectEnterContainer(bag, item)
            bag.putObject(item)
            g.flush()
        self.assertEqual(list(g.exits.values()), [2])
        self.assertFalse(g.occupied()[2])

    def test_native_split_counts_the_detached_tile_only_after_it_leaves(self):
        for event in ("drop", "spawn", "leave"):
            with self.subTest(event=event):
                g = self.g
                g.fillTanks(2, 0, 0)
                pile = g.casualty("dz:troop:2:1", 4)
                g.revival()
                g.watchTanks()
                pile.held_by_color = "White"
                g.onObjectPickUp("White", pile)
                pile.setPosition(self.lua.table(2, 1, 21))
                g.flush()
                self.assertTrue(g.occupied()[2])
                loose = pile.takeObject()
                if event == "drop":
                    g.onObjectDrop("White", loose)
                elif event == "spawn":
                    g.onObjectSpawn(loose)
                else:
                    loose.held_by_color = "White"
                    g.onObjectLeaveContainer(pile, loose)
                    g.flush()
                    self.assertEqual(len(g.exits), 0)
                    loose.held_by_color = None
                    g.onObjectDrop("White", loose)
                g.flush()
                self.assertTrue(g.occupied()[2])
                self.assertEqual(list(g.exits.values()), [2])
                pile.held_by_color = None
                g.dropOn(pile, g.find("dz:tanks:2"))
                self.assertEqual(list(g.exits.values()), [2])

    def test_simultaneous_reserve_split_cannot_claim_a_tank_rearrangement(self):
        for spawn_first in (True, False):
            with self.subTest(spawn_first=spawn_first):
                g = self.g
                g.plates(2, 1, 1, 17)
                reserve = g.find("dz:troop:1:1")
                pile = g.casualty("dz:troop:1:1", 6)
                marker = g.revival()
                g.watchTanks()
                # The player holds the tank pile over its reserve. Position
                # and count alone cannot distinguish the two new tiles.
                pile.held_by_color = "White"
                g.onObjectPickUp("White", pile)
                home = reserve.getPosition()
                pile.setPosition(self.lua.table(home.x, 3, home.z))
                casualty = pile.takeObject()
                casualty.setPosition(self.lua.table(0, 1, -19))
                unit = reserve.takeObject()
                if spawn_first:
                    g.onObjectSpawn(unit)
                g.onObjectLeaveContainer(reserve, unit)
                if not spawn_first:
                    g.onObjectSpawn(unit)
                g.onObjectDrop("White", unit)
                g.onObjectLeaveContainer(pile, casualty)
                g.flush()
                pile.held_by_color = None
                g.dropOn(pile, marker)
                self.assertEqual(len(g.exits), 0)
                self.assertEqual(pile.getQuantity(), 6)

    def test_unrelated_spawn_far_from_a_split_does_not_spend_a_revival(self):
        g = self.g
        g.plates(2, 1, 1, 17)
        reserve = g.find("dz:troop:1:1")
        pile = g.casualty("dz:troop:1:1", 6)
        g.revival()
        g.watchTanks()
        casualty = pile.takeObject()
        unit = reserve.takeObject()
        g.onObjectSpawn(unit)
        g.onObjectDrop("White", casualty)
        g.flush()
        self.assertEqual(len(g.exits), 0)
        self.assertEqual(pile.getQuantity(), 6)

    def test_revival_end_and_reload_discard_unconfirmed_splits(self):
        for restart in (False, True):
            g = self.g
            g.fillTanks(2, 0, 0)
            pile = g.casualty("dz:troop:1:1", 2)
            g.revival()
            g.watchTanks()
            loose = pile.takeObject()
            loose.setPosition(self.lua.table(2, 1, 21))
            g.onObjectLeaveContainer(pile, loose)
            if restart:
                g.reloadTanks()
            else:
                g.nextPhase()
            g.flush()
            self.assertEqual(len(g.exits), 0)

    def test_smooth_removal_keeps_last_casualty_pending_until_it_lands(self):
        g = self.g
        g.fillTanks(2, 0, 0)
        pile = g.casualty("dz:troop:1:1", 3)
        g.revival()
        g.watchTanks()
        g.onObjectPickUp("White", pile)
        pile.isSmoothMoving = lambda: True
        pile.setPosition(self.lua.table(2, 1, 21))
        g.onObjectDrop("White", pile)
        g.flush(8)
        self.assertTrue(g.occupied()[1])
        self.assertEqual(len(g.exits), 0)
        pile.isSmoothMoving = lambda: False
        g.flush()
        self.assertFalse(g.occupied()[1])
        self.assertEqual(list(g.exits.values()), [1])

    def test_scripted_bag_puts_never_report_a_second_manual_revival(self):
        g = self.g
        g.fillTanks(2, 0, 0)
        g.casualty("dz:troop:1:1", 4)
        g.revival()
        g.watchTanks()
        self.lua.execute("""
            bag = reserve("dz:reserve:1:1")
            local put = bag.putObject
            bag.putObject = function(piece)
                onObjectEnterContainer(bag, piece)
                return put(piece)
            end
        """)
        self.assertTrue(g.freeRevival(4))
        g.flush()
        self.assertEqual((g.revived, g.bag.getQuantity()), (4, 4))
        self.assertEqual(len(g.exits), 0)

    def test_native_stack_replacement_stops_after_the_last_merge(self):
        g = self.g
        g.fillTanks(6, 0, 0)
        # TTS can replace both handles when it stacks two loose tiles.
        self.lua.execute("""
            local function spawnPile(n)
                local pile = casualty("dz:troop:3:1", n)
                onObjectSpawn(pile)
                pile.putObject = function(other)
                    local total = n + math.max(1, other.getQuantity())
                    local position = pile.getPosition()
                    pile.destruct()
                    other.destruct()
                    local merged = spawnPile(total)
                    merged.setPosition({position.x, position.y, position.z})
                    merges = merges + 1
                    return merged
                end
                return pile
            end
            merges = 0
            for i = 1, 5 do spawnPile(i) end
            local scan = getObjects
            scans = 0
            getObjects = function()
                scans = scans + 1
                assert(scans < 20, "tank layout is still running")
                return scan()
            end
        """)
        g.flush()
        self.assertEqual(g.merges, 4)
        self.assertEqual(g.find("dz:troop:3:1").getQuantity(), 15)

    def test_blocked_position_does_not_repeat_the_sort_forever(self):
        g = self.g
        g.fillTanks(6, 0, 0)
        self.lua.execute("""
            local piece = casualty("dz:troop:3:1", 1)
            local place = piece.setPosition
            attempts = 0
            piece.setPosition = function(p)
                attempts = attempts + 1
                assert(attempts <= 3, "The sort should pause until the obstruction clears")
                place({0, p[2], -19})
            end
            onObjectSpawn(piece)
            flush()
            piece.setPosition = place
            onObjectDrop("White", piece)
            flush()
        """)
        self.assertNotEqual(g.find("dz:troop:3:1").getPosition().x, 0)

    def test_tanks_ignore_held_locked_private_unknown_and_mixed_pieces(self):
        g = self.g
        g.plates(6, 1, 1, 17)
        marker = g.revival()
        held, locked, private, card, mixed = [g.casualty("dz:troop:1:1", 2) for _ in range(5)]
        held.held_by_color = "White"
        locked.setLock(True)
        private.zones = self.lua.table(g.reserve("dz:private"))
        card.type = "Card"
        mixed.data.ContainedObjects = self.lua.table(self.lua.table(GMNotes="dz:troop:1:2"))
        pieces = [held, locked, private, card, mixed, g.casualty("dz:troop:1:9", 1),
                  g.casualty("dz:troop:2:1", 1), g.casualty("dz:spice", 1)]
        for piece in pieces:
            g.dropOn(piece, marker, "White", 0)
        g.flush()
        self.assertIn("no troops", g.freeRevival(2)[1])
        for piece in pieces:
            self.assertFalse(piece.isDestroyed())
            self.assertEqual(piece.getPosition().z, marker.getPosition().z)
            self.assertEqual(piece.getScale().x, 0.5)

    def test_pick_up_restores_the_original_portrait_and_closes_the_gap(self):
        g = self.g
        g.fillTanks(16, 1, 2)
        g.reloadTanks()
        a, b = [o for o in g.getObjects().values() if o.getGMNotes() == "dz:leader:3"]
        width, x = b.getScale().x, b.getPosition().x
        a.held_by_color = "White"
        g.onObjectPickUp("White", a)
        g.flush()
        self.assertAlmostEqual(a.getScale().x, 0.9)
        self.assertEqual(b.getScale().x, width)
        self.assertNotEqual(b.getPosition().x, x)
        g.onObjectPickUp("White", b)
        self.assertAlmostEqual(b.getScale().x, 0.9)

    def test_removing_a_leader_without_a_pickup_closes_the_gap(self):
        g = self.g
        for mode in ("destroy", "container"):
            g.fillTanks(16, 1, 2)
            a, b = [o for o in g.getObjects().values() if o.getGMNotes() == "dz:leader:3"]
            width, x = b.getScale().x, b.getPosition().x
            if mode == "destroy":
                a.destruct()
            else:
                bag = g.reserve("leaders")
                g.onObjectEnterContainer(bag, a)
                bag.putObject(a)
            g.flush()
            self.assertEqual(b.getScale().x, width)
            self.assertNotEqual(b.getPosition().x, x)

    def test_revival_from_another_players_stack_goes_to_that_players_bag_once(self):
        g = self.g
        g.fillTanks(2, 0, 0)
        g.revival()
        g.Player.Red.seated = True
        bag = g.reserve("dz:reserve:2:1")
        marker = g.find("dz:tanks:2")
        pile = g.casualty("dz:troop:2:1", 3)
        g.dropOn(pile, marker)
        self.assertTrue(g.onObjectNumberTyped(pile, "White", 1))
        g.flush()
        self.assertEqual(bag.getQuantity(), 1)
        self.assertTrue(g.onObjectNumberTyped(pile, "Red", 1))
        g.flush()
        self.assertEqual(bag.getQuantity(), 1)

    def test_free_revival_uses_only_the_selected_type_and_real_tiles(self):
        g = self.g
        g.plates(6, 1, 2, 17)
        marker = g.revival()
        regular, elite = g.find("dz:troop:1:1"), g.find("dz:troop:1:2")
        for pile in (regular, elite):
            for _ in range(5):
                g.dropOn(pile.takeObject(), marker, "White", 0)
        g.flush()
        g.turn(g.find("dz:revival:coin"), 15)
        self.assertTrue(g.freeRevival(3))
        self.assertIn("current revival", g.freeRevival(1)[1])
        g.flush()
        self.assertEqual((regular.getQuantity(), elite.getQuantity()), (12, 15))
        self.assertEqual((g.revived, g.callbacks), (3, 1))
        self.assertTrue(g.freeRevival(5))
        g.flush()
        self.assertEqual((regular.getQuantity(), elite.getQuantity()), (12, 17))
        self.assertEqual((g.revived, g.callbacks), (2, 2))
        g.nextPhase()
        self.assertIn("revival phase", g.freeRevival(1)[1])

    def test_held_selection_does_not_spend_a_different_type(self):
        g = self.g
        g.plates(6, 1, 2, 17)
        marker = g.revival()
        regular, elite = g.find("dz:troop:1:1"), g.find("dz:troop:1:2")
        held = regular.takeObject()
        g.dropOn(held, marker)
        g.dropOn(elite.takeObject(), marker)
        held.held_by_color = "White"
        g.onObjectPickUp("White", held)
        g.flush()
        self.assertIn("available troop type", g.freeRevival(1)[1])
        g.flush()
        self.assertEqual((regular.getQuantity(), elite.getQuantity()), (16, 16))

    def test_split_revival_stays_in_tanks_if_phase_or_destination_changes(self):
        for phase_change in (True, False):
            g = self.g
            g.plates(6, 1, 1, 17)
            marker = g.revival()
            reserve = g.find("dz:troop:1:1")
            for _ in range(4):
                g.dropOn(reserve.takeObject(), marker, "White", 0)
            g.flush()
            self.assertTrue(g.freeRevival(3))
            if phase_change:
                g.nextPhase()
            else:
                reserve.setLock(True)
            g.flush()
            self.assertEqual(g.revived, 0)
            self.assertEqual(reserve.getQuantity(), 13)
            fallen = [o for o in g.getObjects().values() if o.getGMNotes() == "dz:troop:1:1" and not g.atHome(o)]
            self.assertEqual([o.getQuantity() for o in fallen], [4])

    def test_failed_automatic_split_does_not_hide_a_manual_exit(self):
        for tag in ("dz:leader:1", "dz:troop:1:2"):
            g = self.g
            g.plates(2, 1, 2, 17)
            reserve = g.find("dz:troop:1:1")
            g.casualty("dz:troop:1:1", 4)
            manual = g.casualty(tag, 1)
            g.revival()
            g.watchTanks()
            self.assertTrue(g.freeRevival(2))
            g.onObjectPickUp("White", manual)
            g.dropOn(manual, g.reserve("outside"), "White", 0)
            reserve.setLock(True)
            g.flush()
            self.assertEqual(g.revived, 0)
            self.assertEqual(list(g.exits.values()), [1])

    def test_unbagged_singleton_returns_to_its_own_spot(self):
        g = self.g
        scout = g.stack("dz:troop:1:3", 1)
        g.dropOn(scout, g.crest)
        self.assertFalse(scout.is_face_down)
        self.assertEqual((scout.getPosition().x, scout.getPosition().z), (7, -23))

    def test_return_troops_to_another_faction_even_when_the_seat_is_empty(self):
        g = self.g
        g.Player.Red.seated = True
        troop = g.stack("dz:troop:2:1", 2)
        g.dropOn(troop, g.other, "White")
        self.assertEqual(g.enemy.getQuantity(), 2)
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

    def test_returns_wait_for_a_public_troop_crest_and_bag(self):
        g = self.g
        g.Player.Red.seated = True
        for piece in (g.guard, g.crest, g.guards):
            for kind in ("Hand", "FogOfWarTrigger"):
                with self.subTest(piece=piece.getGMNotes(), zone=kind):
                    piece.zones = self.lua.table(self.lua.table(type=kind, getGMNotes=lambda: ""))
                    g.dropOn(g.guard, g.crest, "Red")
                    self.assertEqual(g.guards.getQuantity(), 0)
                    piece.zones = self.lua.table()
        g.dropOn(g.guard, g.crest)
        self.assertEqual(g.guards.getQuantity(), 1)

    def test_hidden_bag_stops_delayed_deposits_including_the_last_tile(self):
        g = self.g
        g.Player.Red.seated = True
        g.dropOn(g.stack("dz:troop:1:1", 3), g.crest, "Red", 0)
        g.guards.zones = self.lua.table(self.lua.table(type="Hand", getGMNotes=lambda: ""))
        g.flush()
        self.assertEqual(g.guards.getQuantity(), 0)
        loose = [o for o in g.getObjects().values() if o.getGMNotes() == "dz:troop:1:1"]
        self.assertEqual(len(loose), 4)  # The three returned tiles and the original guard.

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

    def test_case_draw_requires_a_public_bag_and_sample(self):
        g = self.g
        bag, _, _ = g.station(6, 1, 8, True)
        g.Player.Red.seated = True
        for piece in (bag, g.guard):
            for kind in ("HandTrigger", "FogOfWarZone"):
                with self.subTest(piece=piece.getGMNotes(), zone=kind):
                    piece.zones = self.lua.table(self.lua.table(type=kind, getGMNotes=lambda: ""))
                    self.assertTrue(g.onObjectNumberTyped(bag, "Red", 3))
                    self.assertEqual((len(g.draws), bag.getQuantity()), (0, 8))
                    self.assertTrue(g.guard.is_face_down)
                    piece.zones = self.lua.table()
        self.assertTrue(g.onObjectNumberTyped(bag, "White", 3))
        self.assertEqual((len(g.draws), bag.getQuantity()), (2, 6))

    def test_sixteen_seats_two_digits_without_a_sample(self):
        g = self.g
        bag, spot, row = g.station(16, 16, 14, False)
        row.troops[1].home = None  # Case taken from a larger homebrew bag.
        g.Player.Red.seated = True
        self.assertTrue(g.onObjectNumberTyped(bag, "Red", 12))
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

    def test_suppress_native_draw_if_blocked_or_unseated(self):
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
