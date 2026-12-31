"""Offer, accept and break alliances with the compiled table's physical cards and crests."""

import json
import math
import unittest
from itertools import combinations

from lupa.lua52 import LuaRuntime

from compiled_table import fixture_script, static_url
from test import TABLE, to_python


FIXTURE = """
local function station(seat, count, kinds, planets)
    local token = "/published/faction-tokens/"..seat.."/token.jpg"
    local name, color = "Faction "..seat, "#AA4400"
    local troops = {}
    for i=1,kinds do troops[i] = {name="Troop "..i, troopId=i, count=3, front=token} end
    local pieces, warnings = Kit({
        data={name=name, themeColor=color, troops=troops, rules={spiceCount=2}, leaders={}, planets=planets},
        troops=troops, token=token, tokenBack=token, cardbacks={alliance=token},
        alliance="/published/alliance-cards/"..seat.."/card.jpg"
    }, {name=name, variantName="Test"}, {}, {front=token}, seat)
    assert(#warnings == 0, warnings[1])
    local scale = Tabletop.scale(count)
    for _, piece in ipairs(pieces) do
        local t = piece.object.Transform
        local p = Tabletop.station(count, seat, piece.x, piece.z)
        t.posX, t.posY, t.posZ = p.x, 0.65, p.z
        t.scaleX, t.scaleY, t.scaleZ = t.scaleX*scale, t.scaleY*scale, t.scaleZ*scale
        t.rotY = t.rotY - (seat-1)*360/count
        local object = spawnObjectData({data=piece.object})
        if object.type == "Custom_Tile" then object.type="Tile" end
    end
    return {seat=seat, name=name, color=color, troops=troops, token=token, centered=true}
end

function dealAlliances(count, saved, troopCount, planets)
    local rows = {}
    game.setup.setSeats(count, true)
    if not saved then
        spawnObjectData({data={Name="Custom_Model", GMNotes="dz:map", Locked=true,
            Transform={posX=0,posY=0.6,posZ=0}}})
        for seat=1,count do
            Player[game.session.seats[seat]].seated = true
            rows[seat] = station(seat, count, troopCount or 1+(seat-1)%3, planets)
        end
    end
    local play = saved and JSON.decode(saved) or {count=count, order=rows, tanks=rows}
    game.session.state.play = play
    Alliance.start(play)
    Layout.stations(play)
    flush()
end
function seatColor(seat) return game.session.seats[seat] end
function publicRadius() return Tabletop.publicRadius(#game.session.seats) end
function dimensions() return Tabletop.radius(#game.session.seats), Tabletop.scale(#game.session.seats) end
function spiceSpot(index, seat) return SpiceSpot.position(game.session.state.play, seat or 1, index) end
function publicSpots()
    local zones = {}
    for _, piece in ipairs(getObjects()) do
        if Tabletop.isHandOrHidden(piece) then zones[#zones+1] = piece end
    end
    local play = game.session.state.play
    for seat=1,#game.session.seats do
        local radius = find("dz:bribes:" .. seat).getScale().x
        local slots = play.tanks[seat].centered and 7 or 6
        for i=1,slots do
            local p = SpiceSpot.position(play, seat, i)
            for _, zone in ipairs(zones) do
                if Plan.covers(zone, p, -radius) then return false end
            end
        end
    end
    return #zones == 2 * #game.session.seats
end
function startRing() Ring.start(game.session.state.play) flush() end
"""


class AllianceTable(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.script = fixture_script() + FIXTURE

    def table(self, count=6, troop_count=None, planets=None):
        self.lua = LuaRuntime()
        self.g = self.lua.globals()
        self.g.decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        self.g.encode = lambda value: json.dumps(to_python(value))
        self.lua.execute(TABLE)
        self.lua.execute(self.script)
        worlds = self.lua.table_from(planets, recursive=True) if planets else None
        self.g.dealAlliances(count, None, troop_count, worlds)

    def state(self):
        return json.loads(self.g.onSave())["alliances"]

    def expect(self, offers=(), pairs=()):
        saved = self.state()
        for field, expected in (("offers", offers), ("pairs", pairs)):
            self.assertCountEqual(((p["from"], p["to"], p["id"]) for p in saved[field]), expected)
        for offer in saved["offers"]:
            self.assertNotIn("hover", offer)
        for pair in saved["pairs"]:
            self.assertNotIn("remaining", pair)
        for obj in self.g.getObjects().values():
            notes = obj.getGMNotes()
            self.assertFalse(notes.startswith(("dz:pact:", "dz:relation:dz:pact:")), notes)
            if notes.startswith("dz:alliance:"):
                self.assertFalse(list(obj.menu.keys()), notes)
            if notes.startswith("dz:faction:"):
                self.assertNotIn("Offer alliance", obj.menu)

    def offer(self, sender, target, actor=None):
        self.drop_stand(sender, f"dz:faction:{target}", actor or sender)

    def drop_stand(self, source, target, actor, duration=None):
        g = self.g
        stand = g.find(f"dz:alliance:{source}")
        stand.held_by_color = color = g.seatColor(actor)
        g.onObjectPickUp(color, stand)
        stand.held_by_color = None
        g.dropOn(stand, g.find(target), color, duration)

    def touch(self, source, target, actor):
        self.drop_stand(source, f"dz:alliance:{target}", actor)

    def advance(self, seconds):
        self.g.Time = self.lua.table(delta_time=seconds)
        self.g.onUpdate()
        self.g.flush()

    def assert_hovering(self, sender, target, centered=True):
        stand = self.g.find(f"dz:alliance:{sender}")
        p = stand.getPosition()
        q = self.g.find(f"dz:faction:{target}").getPosition()
        if centered:
            self.assertAlmostEqual(p.x, q.x)
            self.assertAlmostEqual(p.z, q.z)
        self.assertGreater(p.y, q.y)
        self.assertIs(stand.use_gravity, False)
        self.assertFalse(stand.getLock())
        self.assertIsNot(stand.interactable, False)
        return p

    def assert_incoming_stands(self, groups):
        points = [self.assert_hovering(sender, target, centered=len(senders) == 1)
                  for target, senders in groups.items() for sender in senders]
        _, scale = self.g.dimensions()
        for p, q in combinations(points, 2):
            self.assertGreaterEqual(math.hypot(p.x - q.x, p.z - q.z), 2.16 * scale - 1e-6)
        return [(p.x, p.z) for p in points]

    def assert_docked(self, sender, seat):
        stand = self.g.find(f"dz:alliance:{sender}")
        plate = self.g.find(f"dz:alliancePlate:{seat}")
        self.assertAlmostEqual(stand.getPosition().x, plate.getPosition().x)
        self.assertAlmostEqual(stand.getPosition().z, plate.getPosition().z)
        self.assertAlmostEqual(stand.getPosition().y, 0.51 + 0.125 * (plate.getScale().y + stand.getScale().y))
        self.assertAlmostEqual(stand.getRotation().y % 360, plate.getRotation().y % 360)
        self.assertEqual(stand.getRotation().z, 0)
        self.assertIsNot(stand.use_gravity, False)
        self.assertFalse(stand.getLock())
        self.assertIsNot(stand.interactable, False)
        tag = f"dz:snap:alliance:{sender}"
        self.assertTrue(stand.hasTag(tag))
        point, = plate.getSnapPoints().values()
        self.assertEqual(to_python(point.tags), [tag])
        self.assertTrue(point.rotation_snap)


class AllianceTest(AllianceTable):
    def test_face_the_shield_with_a_spice_well_on_the_left_and_a_movable_stand_on_the_right(self):
        self.table()
        g = self.g
        radius, _ = g.dimensions()
        stand = g.find("dz:alliance:1")
        base = stand.data
        self.assertFalse(stand.getLock())
        self.assertFalse(base.Hands)
        self.assertEqual(base.CustomMesh.DiffuseURL, g.find("dz:faction:1").data.CustomImage.ImageURL)
        self.assertAlmostEqual(stand.getPosition().x, -5.4)
        self.assertAlmostEqual(stand.getPosition().z + radius, 7.91)
        self.assertEqual(stand.getRotation().y, 0)
        face = base.ChildObjects[1]
        self.assertEqual(face.Name, "CardCustom")
        self.assertEqual(face.Transform.rotX, 90)
        self.assertAlmostEqual(face.Transform.scaleY, 0.082)
        self.assertAlmostEqual(face.Transform.scaleX * base.Transform.scaleX, 0.9)
        deck = next(iter(face.CustomDeck.values()))
        self.assertIn("/alliance-cards/1/", deck.FaceURL)
        self.assertIn("/faction-tokens/1/", deck.BackURL)
        well = g.find("dz:bribes:1")
        plate = g.find("dz:alliancePlate:1")
        self.assertTrue(plate.getLock())
        self.assertFalse(plate.data.DragSelectable)
        self.assertEqual(plate.data.ChildObjects[2].CustomMesh.MeshURL, static_url("/obj/icon/alliance.obj"))
        self.assertEqual(plate.getScale().x, well.getScale().x)
        self.assertEqual(plate.getPosition().x, stand.getPosition().x)
        self.assertEqual(plate.getPosition().z, stand.getPosition().z)
        self.assertEqual(plate.getPosition().z, well.getPosition().z)
        self.assertEqual(plate.getPosition().z, g.find("dz:reserve:1:1").getPosition().z)
        self.assertAlmostEqual(well.getPosition().x, 5.4)
        self.assertAlmostEqual(well.getPosition().z + radius, 7.91)
        self.assertFalse(any(o.getGMNotes().startswith("dz:receive:") for o in g.getObjects().values()))
        stand.setRotation(self.lua.table(0, 45, 0))
        g.dropOn(stand, g.find("dz:faction:2"), g.seatColor(1), 0)
        self.expect(offers=[(1, 2, 1)])
        self.assert_hovering(1, 2)
        g.flush(601)
        self.assert_hovering(1, 2)
        saved = g.onSave()
        self.lua.execute(self.script)
        g.dealAlliances(6, saved)
        self.assert_hovering(1, 2)
        self.drop_stand(1, "dz:map", 2)
        self.assert_docked(1, 1)

    def test_recipient_can_pick_up_either_stand_to_accept(self):
        for source, target in ((1, 2), (2, 1)):
            with self.subTest(source=source):
                self.table()
                self.offer(1, 2)
                self.touch(source, target, 2)
                self.expect(pairs=[(1, 2, 1)])
                self.assert_docked(1, 2)
                self.assert_docked(2, 1)

    def test_either_stand_can_accept_at_the_other_factions_plate(self):
        for source, target in ((1, 2), (2, 1)):
            with self.subTest(source=source):
                self.table()
                self.offer(1, 2)
                self.offer(3, 2)
                self.drop_stand(source, f"dz:alliancePlate:{target}", 2)
                self.expect(offers=[(3, 2, 2)], pairs=[(1, 2, 1)])
                self.assert_docked(1, 2)
                self.assert_docked(2, 1)
                self.assert_hovering(3, 2)

    def test_accept_at_a_plate_occupied_by_the_previous_partner(self):
        self.table()
        self.touch(2, 3, 2)
        self.offer(1, 2)
        self.assert_docked(3, 2)
        self.drop_stand(1, "dz:alliancePlate:2", 2)
        self.expect(pairs=[(1, 2, 2)])
        self.assert_docked(1, 2)
        self.assert_docked(2, 1)
        self.assert_docked(3, 3)

    def test_a_low_drop_targets_the_plate_owner_and_a_high_drop_targets_the_visiting_stand(self):
        for target, former in ((2, 3), (3, 2)):
            with self.subTest(target=target):
                self.table()
                self.touch(2, 3, 2)
                self.assert_docked(3, 2)
                if target == 2:
                    g = self.g
                    p = g.find("dz:alliancePlate:2").getPosition()
                    stand = g.find("dz:alliance:1")
                    stand.setPosition(self.lua.table(p.x, p.y + 0.4, p.z))
                    g.onObjectDrop(g.seatColor(1), stand)
                    g.flush()
                else:
                    self.touch(1, 3, 1)
                self.expect(pairs=[(1, target, 2)])
                self.assert_docked(1, target)
                self.assert_docked(target, 1)
                self.assert_docked(former, former)

    def test_empty_plate_can_pair_directly_when_its_stand_is_away(self):
        self.table()
        self.offer(2, 3)
        self.drop_stand(1, "dz:alliancePlate:2", 1)
        self.expect(pairs=[(1, 2, 2)])
        self.assert_docked(1, 2)
        self.assert_docked(2, 1)

    def test_a_missing_stand_cannot_be_exchanged_at_its_plate_or_offered_to(self):
        self.table()
        self.g.find("dz:alliance:2").destruct()
        for target in ("dz:alliancePlate:2", "dz:faction:2"):
            self.drop_stand(1, target, 1)
            self.expect()
            self.assert_docked(1, 1)

    def test_only_hovering_stands_rotate_twelve_degrees_per_second(self):
        self.table()
        g = self.g
        self.offer(1, 2)
        stand = g.find("dz:alliance:1")
        g.Time = self.lua.table(delta_time=1 / 60)

        def rotation_in_one_second():
            before = stand.getRotation().y
            for _ in range(60):
                g.onUpdate()
            return (stand.getRotation().y - before) % 360

        self.assertAlmostEqual(rotation_in_one_second(), 12)
        stand.held_by_color = g.seatColor(1)
        g.onObjectPickUp(stand.held_by_color, stand)
        self.assertEqual(rotation_in_one_second(), 0)
        stand.held_by_color = None
        self.offer(1, 2)
        self.assertAlmostEqual(rotation_in_one_second(), 12)
        self.touch(2, 1, 2)
        self.assertEqual(rotation_in_one_second(), 0)
        self.assert_docked(1, 2)

    def test_each_offer_expires_after_its_own_minute_despite_group_reflow(self):
        self.table()
        self.g.startRing()
        self.offer(1, 2)
        self.advance(25)
        self.offer(3, 2)
        self.advance(34)
        self.expect(offers=[(1, 2, 1), (3, 2, 2)])
        self.g.dropOn(self.g.find("dz:faction:4"), self.g.find("dz:faction:2"), self.g.seatColor(4))
        self.advance(1)
        self.expect(offers=[(3, 2, 2)])
        self.assert_docked(1, 1)
        self.assert_hovering(3, 2)
        self.advance(24)
        self.expect(offers=[(3, 2, 2)])
        self.advance(1)
        self.expect()
        self.assert_docked(3, 3)

    def test_simultaneous_expiry_returns_every_due_stand_and_centers_the_newer_offer(self):
        self.table()
        self.offer(1, 2)
        self.offer(3, 2)
        self.offer(4, 5)
        self.advance(10)
        self.offer(6, 2)
        self.advance(50)
        self.expect(offers=[(6, 2, 4)])
        self.assert_hovering(6, 2)
        for seat in (1, 3, 4):
            self.assert_docked(seat, seat)

    def test_destroying_an_offer_recenters_the_other_stand_without_extending_its_minute(self):
        self.table()
        self.offer(1, 2)
        self.advance(20)
        self.offer(3, 2)
        self.advance(39)
        self.g.find("dz:alliance:3").destruct()
        self.expect(offers=[(1, 2, 1)])
        self.g.flush()
        self.assert_hovering(1, 2)
        self.advance(1)
        self.expect()
        self.assert_docked(1, 1)

    def test_destroying_a_held_or_flying_offer_removes_it_before_the_next_tick(self):
        for held in (True, False):
            with self.subTest(held=held):
                self.table()
                g = self.g
                stand = g.find("dz:alliance:1")
                if held:
                    self.offer(1, 2)
                    stand.held_by_color = g.seatColor(2)
                    g.onObjectPickUp(stand.held_by_color, stand)
                else:
                    g.Time = self.lua.table(time=0)
                    stand.isSmoothMoving = lambda: True
                    self.drop_stand(1, "dz:faction:2", 1, duration=0)
                    self.assertTrue(stand.getLock())
                self.expect(offers=[(1, 2, 1)])
                stand.destruct()
                self.expect()
                self.advance(61)
                self.expect()

    def test_destroying_an_exchanged_stand_returns_the_surviving_partner_home(self):
        self.table()
        self.touch(1, 2, 1)
        self.g.find("dz:alliance:1").destruct()
        self.expect()
        self.g.flush()
        self.assert_docked(2, 2)

    def test_destroying_a_stray_stand_clears_its_pending_return(self):
        self.table()
        self.drop_stand(1, "dz:map", 1, duration=0)
        self.assertIn("dz:alliance:1", self.state()["returning"])
        self.g.find("dz:alliance:1").destruct()
        self.assertFalse(self.state()["returning"])
        self.g.flush()
        self.expect()

    def test_deleting_a_copy_does_not_cancel_the_real_stands_offer(self):
        self.table()
        self.offer(1, 2)
        copy = self.lua.table(Name="Custom_Model", GMNotes="dz:alliance:1")
        self.g.spawnObjectData(self.lua.table(data=copy)).destruct()
        self.g.flush()
        self.expect(offers=[(1, 2, 1)])
        self.assert_hovering(1, 2)

    def test_holding_an_offer_stops_its_timer_and_dropping_it_back_starts_a_full_minute(self):
        self.table()
        g = self.g
        self.offer(1, 2)
        self.advance(55)
        stand = g.find("dz:alliance:1")
        stand.held_by_color = g.seatColor(1)
        g.onObjectPickUp(stand.held_by_color, stand)
        stand.setPosition(self.lua.table(3, 4, 5))
        self.advance(120)
        self.expect(offers=[(1, 2, 1)])
        self.assertEqual(stand.getPosition().x, 3)
        stand.held_by_color = None
        g.dropOn(stand, g.find("dz:faction:2"), g.seatColor(1))
        self.advance(59)
        self.assert_hovering(1, 2)
        self.advance(1)
        self.expect()
        self.assert_docked(1, 1)

    def test_accepting_an_offer_cancels_the_return_even_at_the_last_second(self):
        self.table()
        self.offer(1, 2)
        self.advance(59)
        self.touch(2, 1, 2)
        self.advance(120)
        self.expect(pairs=[(1, 2, 1)])
        self.assert_docked(1, 2)
        self.assert_docked(2, 1)

    def test_reload_preserves_the_remaining_seconds_of_an_offer(self):
        self.table()
        self.offer(1, 2)
        self.advance(39)
        saved = self.g.onSave()
        self.lua.execute(self.script)
        self.g.dealAlliances(6, saved)
        self.advance(20)
        self.assert_hovering(1, 2)
        self.advance(1)
        self.expect()
        self.assert_docked(1, 1)

    def test_a_displaced_stand_resumes_hovering_without_extending_its_offer(self):
        self.table()
        self.offer(1, 2)
        self.advance(58)
        stand = self.g.find("dz:alliance:1")
        stand.use_gravity = True
        stand.setPosition(self.lua.table(19, 1, 6))
        self.advance(1)
        self.assert_hovering(1, 2)
        self.advance(1)
        self.expect()
        self.assert_docked(1, 1)


if __name__ == "__main__":
    unittest.main()
