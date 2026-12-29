"""Offer, accept and break alliances with the compiled table's physical cards and crests."""

import json
import math
import subprocess
import unittest
from itertools import combinations
from pathlib import Path

from lupa.lua52 import LuaRuntime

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
    setSeats(count, true)
    if not saved then
        spawnObjectData({data={Name="Custom_Model", GMNotes="dz:map", Locked=true,
            Transform={posX=0,posY=0.6,posZ=0}}})
        for seat=1,count do
            Player[seats[seat]].seated = true
            rows[seat] = station(seat, count, troopCount or 1+(seat-1)%3, planets)
        end
    end
    state.play = saved and JSON.decode(saved) or {count=count, order=rows, tanks=rows}
    Alliance.start(state.play)
    Layout.stations(state.play)
    flush()
end
function seatColor(seat) return seats[seat] end
function publicRadius() return Tabletop.publicRadius(#seats) end
function dimensions() return Tabletop.radius(#seats), Tabletop.scale(#seats) end
function spiceSpot(index, seat) return SpiceSpot.position(state.play, seat or 1, index) end
function publicSpots()
    local zones = {}
    for _, piece in ipairs(getObjects()) do
        if Tabletop.isHandOrHidden(piece) then zones[#zones+1] = piece end
    end
    for seat=1,#seats do
        local radius = find("dz:bribes:" .. seat).getScale().x
        local slots = state.play.tanks[seat].centered and 7 or 6
        for i=1,slots do
            local p = SpiceSpot.position(state.play, seat, i)
            for _, zone in ipairs(zones) do
                if Plan.covers(zone, p, -radius) then return false end
            end
        end
    end
    return #zones == 2 * #seats
end
function startRing() Ring.start(state.play) flush() end
"""


class AllianceTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))
        cls.script = save["LuaScript"] + FIXTURE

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
        self.assertIn("/obj/icon/alliance.obj", plate.data.ChildObjects[2].CustomMesh.MeshURL)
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

    def test_returning_a_stand_to_the_map_its_crest_or_its_occupied_plate_ends_the_alliance(self):
        for owner, partner in ((1, 2), (2, 1)):
            for target in ("dz:map", f"dz:faction:{owner}", f"dz:alliancePlate:{owner}"):
                with self.subTest(owner=owner, target=target):
                    self.table()
                    self.g.startRing()
                    self.touch(1, 2, 1)
                    self.drop_stand(owner, target, 3, duration=60)
                    self.expect(pairs=[(1, 2, 1)])
                    self.assert_docked(owner, partner)
                    self.assert_docked(partner, owner)
                    self.drop_stand(owner, target, partner, duration=60)
                    self.expect()
                    self.assert_docked(1, 1)
                    self.assert_docked(2, 2)

    def test_returning_an_offer_withdraws_it_and_centers_the_remaining_offer(self):
        for target in ("dz:map", "dz:faction:1", "dz:alliancePlate:1"):
            with self.subTest(target=target):
                self.table()
                self.g.startRing()
                self.offer(1, 2)
                self.offer(3, 2)
                self.drop_stand(1, target, 4, duration=60)
                self.expect(offers=[(1, 2, 1), (3, 2, 2)])
                self.drop_stand(1, target, 1, duration=60)
                self.expect(offers=[(3, 2, 2)])
                self.assert_docked(1, 1)
                self.assert_hovering(3, 2)

    def test_return_to_own_crest_leaves_an_incoming_offer_above_it_unanswered(self):
        for allied in (False, True):
            with self.subTest(allied=allied):
                self.table()
                self.g.startRing()
                self.offer(1, 2)
                if allied:
                    self.touch(2, 1, 2)
                self.offer(3, 1)
                self.drop_stand(1, "dz:faction:1", 1, duration=60)
                self.expect(offers=[(3, 1, 2)])
                self.assert_docked(1, 1)
                if allied:
                    self.assert_docked(2, 2)
                self.assert_hovering(3, 1)
                self.touch(1, 3, 1)
                self.expect(pairs=[(3, 1, 2)])

    def test_returning_a_stand_to_its_partner_does_not_create_a_new_offer(self):
        self.table()
        self.touch(1, 2, 1)
        self.offer(1, 2)
        self.expect(pairs=[(1, 2, 1)])
        self.assert_docked(1, 2)
        self.assert_docked(2, 1)

    def test_recipient_can_accept_while_their_stand_hovers_over_another_crest(self):
        self.table(16)
        self.offer(2, 3)
        self.offer(1, 2)
        self.assert_hovering(2, 3)
        self.assert_hovering(1, 2)
        self.touch(1, 2, 2)
        self.expect(pairs=[(1, 2, 2)])
        self.assert_docked(1, 2)
        self.assert_docked(2, 1)

    def test_drop_on_a_hovering_stand_is_distinct_from_an_offer_on_the_crest_below(self):
        for source, target in ((1, 3), (3, 1)):
            with self.subTest(source=source):
                self.table()
                self.offer(1, 2)
                self.touch(source, target, source)
                self.expect(pairs=[(source, target, 2)])
                self.assert_docked(1, 3)
                self.assert_docked(3, 1)
        self.table()
        self.offer(1, 2)
        self.offer(3, 2)
        self.expect(offers=[(1, 2, 1), (3, 2, 2)])
        self.assert_hovering(1, 2, centered=False)
        self.assert_hovering(3, 2, centered=False)
        self.drop_stand(3, "dz:map", 2)
        self.assert_hovering(1, 2)
        self.assert_docked(3, 3)

    def test_only_a_fresh_drop_can_turn_a_collision_into_an_alliance(self):
        self.table()
        g = self.g
        stand = g.find("dz:alliance:1")
        contact = self.lua.table(collision_object=g.find("dz:alliance:2"))
        stand.registerCollisions = lambda stay: setattr(stand, "registered", True)
        stand.unregisterCollisions = lambda: setattr(stand, "registered", False)
        g.dropOn(stand, g.find("dz:map"), "White", 61)
        self.assertFalse(stand.registered)
        g.onObjectCollisionEnter(stand, contact)
        self.expect()
        g.dropOn(stand, g.find("dz:map"), "White", 1)
        self.assertTrue(stand.registered)
        g.onObjectCollisionEnter(stand, contact)
        self.assertFalse(stand.registered)
        g.onObjectCollisionEnter(stand, self.lua.table(collision_object=g.find("dz:alliance:3")))
        g.flush(610)
        self.expect(pairs=[(1, 2, 1)])
        self.assert_docked(1, 2)
        self.assert_docked(2, 1)

    def test_direct_contact_swaps_stands_and_changes_their_return_destination(self):
        self.table()
        g = self.g
        self.touch(1, 2, 1)
        self.expect(pairs=[(1, 2, 1)])
        self.assert_docked(1, 2)
        self.assert_docked(2, 1)
        saved = g.onSave()
        self.lua.execute(self.script)
        g.dealAlliances(6, saved)
        self.assert_docked(1, 2)
        self.assert_docked(2, 1)
        stand = g.find("dz:alliance:1")
        stand.setPosition(self.lua.table(19, 1, 6))
        g.onObjectDrop(g.seatColor(2), stand)
        g.flush(599)
        self.assertEqual(stand.getPosition().x, 19)
        g.flush(1)
        self.assert_docked(1, 2)
        self.touch(3, 1, 3)
        self.expect(pairs=[(3, 1, 2)])
        self.assert_docked(1, 3)
        self.assert_docked(3, 1)
        self.assert_docked(2, 2)

    def test_offer_follows_its_recipient_when_two_crests_swap(self):
        self.table()
        g = self.g
        g.startRing()
        self.offer(1, 2)
        self.assert_hovering(1, 2)
        red, orange = g.find("dz:faction:2"), g.find("dz:faction:3")
        original = to_python(red.getPosition())
        g.dropOn(orange, red, "Orange")
        self.assertEqual(to_python(orange.getPosition()), original)
        self.assert_hovering(1, 2)
        self.expect(offers=[(1, 2, 1)])

    def test_only_the_matching_stand_snaps_to_each_plate_after_reloading(self):
        self.table()
        g = self.g
        for reloading in (False, True):
            if reloading:
                saved = g.onSave()
                self.lua.execute(self.script)
                g.dealAlliances(6, saved)
            for seat in range(1, 7):
                stand = g.find(f"dz:alliance:{seat}")
                plate = g.find(f"dz:alliancePlate:{seat}")
                tag = f"dz:snap:alliance:{seat}"
                self.assertTrue(stand.use_snap_points)
                self.assertTrue(stand.hasTag(tag))
                self.assertFalse(g.find(f"dz:alliance:{seat % 6 + 1}").hasTag(tag))
                point, = plate.getSnapPoints().values()
                self.assertEqual(to_python(point.tags), [tag])
                self.assertEqual(to_python(point.position), [0, 0.125, 0])
                self.assertTrue(point.rotation_snap)
                self.assertEqual(to_python(point.rotation), [0, 0, 0])

    def test_an_ordinary_drop_returns_the_stand_facing_its_seat_after_ten_seconds(self):
        self.table()
        g = self.g
        stand = g.find("dz:alliance:3")
        plate = g.find("dz:alliancePlate:3")
        stand.setRotation(self.lua.table(0, 45, 0))
        g.dropOn(stand, g.find("dz:map"), g.seatColor(3), 599)
        self.assertEqual(stand.getPosition().x, 0)
        self.assertEqual(stand.getRotation().y, 45)
        g.flush(1)
        self.assertAlmostEqual(stand.getPosition().x, plate.getPosition().x)
        self.assertAlmostEqual(stand.getPosition().z, plate.getPosition().z)
        self.assertAlmostEqual(stand.getRotation().y % 360, plate.getRotation().y % 360)
        self.assertFalse(stand.getLock())
        self.expect()

    def test_picking_up_a_stand_cancels_the_pending_return(self):
        self.table()
        g = self.g
        stand = g.find("dz:alliance:1")
        g.dropOn(stand, g.find("dz:map"), "White", 300)
        stand.held_by_color = "White"
        g.onObjectPickUp("White", stand)
        stand.held_by_color = None
        g.flush(300)
        self.assertEqual(stand.getPosition().x, 0)

    def test_reload_restarts_the_return_for_a_stand_that_was_dropped(self):
        self.table()
        g = self.g
        stand = g.find("dz:alliance:1")
        g.dropOn(stand, g.find("dz:map"), "White", 300)
        saved = g.onSave()
        g.onObjectPickUp("White", stand)  # Cancel the old VM's queued callback.
        self.lua.execute(self.script)
        g.dealAlliances(6, saved)
        self.assertAlmostEqual(stand.getPosition().x, g.find("dz:alliancePlate:1").getPosition().x)
        self.assertFalse(self.state()["returning"])

    def test_a_flipped_stand_on_its_plate_returns_upright(self):
        self.table()
        g = self.g
        stand = g.find("dz:alliance:1")
        stand.setRotation(self.lua.table(0, 0, 180))
        g.onObjectDrop("White", stand)
        g.flush(600)
        self.assertAlmostEqual(stand.getRotation().z, 0)

    def test_a_second_drop_restarts_the_ten_seconds(self):
        self.table()
        g = self.g
        stand = g.find("dz:alliance:1")
        g.dropOn(stand, g.find("dz:map"), "White", 300)
        stand.setPosition(self.lua.table(2, 1, 3))
        g.onObjectDrop("White", stand)
        g.flush(599)
        self.assertEqual(stand.getPosition().x, 2)
        g.flush(1)
        self.assertAlmostEqual(stand.getPosition().x, g.find("dz:alliancePlate:1").getPosition().x)

    def test_a_scheduled_return_leaves_held_and_locked_stands_alone(self):
        self.table()
        g = self.g
        held, locked = g.find("dz:alliance:1"), g.find("dz:alliance:2")
        g.dropOn(held, g.find("dz:map"), g.seatColor(1), 0)
        held.held_by_color = g.seatColor(1)
        g.dropOn(locked, g.find("dz:map"), g.seatColor(2), 0)
        locked.setLock(True)
        g.flush(600)
        self.assertEqual(held.getPosition().x, 0)
        self.assertEqual(locked.getPosition().x, 0)
        self.assertTrue(locked.getLock())

    def test_ringed_planet_and_second_world_share_the_stand_and_spice_axis(self):
        self.table(16, 2, [
            dict(name="A", image="/image/planet/06.png"),
            dict(name="B", image="/image/planet/01.png"),
        ])
        stand = self.g.find("dz:alliancePlate:1").getPosition()
        well = self.g.find("dz:bribes:1").getPosition()
        for i in (1, 2):
            world = self.g.find(f"dz:planet:1:{i}")
            self.assertAlmostEqual(world.getPosition().z, stand.z)
            self.assertAlmostEqual(world.getPosition().z, well.z)
            self.assertLess(abs(world.getPosition().x) + world.getScale().x * 50, well.x)

    def test_reload_aligns_old_stands_only_at_their_default_position(self):
        self.table()
        g = self.g
        radius, _ = g.dimensions()
        old, moved = g.find("dz:alliance:1"), g.find("dz:alliance:2")
        old.setPosition(self.lua.table(-5.4, 0.58, 6.75 - radius))
        moved.setPosition(self.lua.table(7, 0.58, 3))
        g.find("dz:alliancePlate:1").destruct()
        g.find("dz:alliancePlate:2").destruct()
        saved = g.onSave()
        for _ in range(2):
            self.lua.execute(self.script)
            g.dealAlliances(6, saved)
            plates = [o for o in g.getObjects().values() if o.getGMNotes().startswith("dz:alliancePlate:")]
            self.assertEqual(len(plates), 6)
            self.assertAlmostEqual(old.getPosition().z + radius, 7.91)
            self.assertEqual(old.getPosition().z, g.find("dz:alliancePlate:1").getPosition().z)
            self.assertEqual((moved.getPosition().x, moved.getPosition().z), (7, 3))

    def test_reload_keeps_a_shipment_in_the_old_lane_clear_of_the_stand(self):
        self.table()
        g = self.g
        radius, _ = g.dimensions()
        stand = g.find("dz:alliance:1")
        stand.setPosition(self.lua.table(-5.4, 0.58, 6.75 - radius))
        g.find("dz:alliancePlate:1").destruct()
        shipment = g.find("dz:troop:1:1")
        shipment.setPosition(self.lua.table(-4.75, 0.65, 7.91 - radius))
        saved = g.onSave()
        self.lua.execute(self.script)
        g.dealAlliances(6, saved)
        self.assertAlmostEqual(stand.getPosition().z + radius, 6.75)
        self.assertAlmostEqual(shipment.getPosition().x, -4.75)
        self.assertNotIn("dz:alliancePlate:1", [o.getGMNotes() for o in g.getObjects().values()])

    def test_stand_can_offer_on_a_moved_crest_and_typed_payments_still_pay(self):
        self.table()
        g = self.g
        sender, target = g.find("dz:faction:2"), g.find("dz:faction:3")
        target.setPosition(self.lua.table(11, 0.74, 12))
        g.dropOn(sender, target, "White")
        g.Player.Red.seated = False
        g.dropOn(sender, target, "White")
        g.Player.Red.seated = True
        self.expect()
        self.assertTrue(g.onObjectNumberTyped(sender, "Red", 1))
        g.dropOn(sender, target, "Red")
        self.expect()
        self.assertNotEqual(sender.getPosition().x, target.getPosition().x)
        self.assertEqual((g.find("dz:purse:2").getQuantity(), g.find("dz:purse:3").getQuantity()), (1, 2))
        payment, = [o for o in g.getObjects().values() if o.getGMNotes() == "dz:spice"]
        well = g.find("dz:bribes:3").getPosition()
        self.assertAlmostEqual(payment.getPosition().x, well.x)
        self.assertAlmostEqual(payment.getPosition().z, well.z)
        self.offer(2, 3)
        self.expect(offers=[(2, 3, 1)])
        self.assert_hovering(2, 3)
        self.offer(3, 2)
        self.expect(pairs=[(2, 3, 1)])

    def test_crest_offer_requires_one_public_unheld_target(self):
        self.table()
        g = self.g
        sender, target = g.find("dz:alliance:1"), g.find("dz:faction:2")
        target.held_by_color = "Red"
        g.dropOn(sender, target)
        target.held_by_color = None
        target.zones[1] = g.find("dz:private")
        g.dropOn(sender, target)
        target.zones[1] = None
        p = target.getPosition()
        g.find("dz:faction:3").setPosition(self.lua.table(p.x, p.y, p.z))
        g.dropOn(sender, target)
        self.expect()

    def test_reply_on_the_senders_crest_accepts_the_existing_offer(self):
        self.table()
        card = self.g.find("dz:alliance:2")
        self.offer(2, 2)
        self.offer(2, 3, actor=1)
        self.offer(2, 3, actor=4)
        self.expect()
        self.offer(2, 3)
        self.offer(2, 3)
        self.expect(offers=[(2, 3, 1)])
        self.offer(3, 2)
        self.expect(pairs=[(2, 3, 1)])
        self.assertEqual(self.g.find("dz:alliance:2").getGUID(), card.getGUID())
        self.assert_docked(2, 3)
        self.assert_docked(3, 2)

    def test_redirecting_a_stand_replaces_its_offer_and_recenters_the_previous_group(self):
        self.table()
        self.offer(1, 2)
        self.offer(3, 2)
        self.offer(1, 4)
        self.expect(offers=[(3, 2, 2), (1, 4, 3)])
        self.assert_hovering(3, 2)
        self.assert_hovering(1, 4)
        self.drop_stand(1, "dz:map", 2)
        self.expect(offers=[(3, 2, 2), (1, 4, 3)])
        self.drop_stand(1, "dz:map", 4)
        self.expect(offers=[(3, 2, 2)])
        self.assert_docked(1, 1)
        self.drop_stand(3, "dz:map", 3)
        self.expect()
        self.assertEqual(self.state()["serial"], 3)

    def test_two_senders_can_offer_to_the_same_crest_after_one_offered_to_the_other(self):
        self.table()
        self.g.startRing()
        self.offer(1, 2)
        self.offer(2, 3)
        self.offer(1, 3)
        self.expect(offers=[(2, 3, 2), (1, 3, 3)])
        self.assert_incoming_stands({3: (1, 2)})

    def test_reciprocal_offer_uses_the_crest_below_another_spinning_stand(self):
        self.table()
        self.g.startRing()
        self.offer(1, 2)
        self.offer(2, 3)
        self.offer(3, 1)
        self.offer(2, 1)
        self.expect(offers=[(3, 1, 3)], pairs=[(1, 2, 1)])
        self.assert_docked(1, 2)
        self.assert_docked(2, 1)
        self.assert_hovering(3, 1)

    def test_private_faction_crest_cannot_receive_an_offer(self):
        self.table()
        crest = self.g.find("dz:faction:2")
        crest.zones[1] = self.g.find("dz:private")
        self.offer(1, 2)
        self.expect()
        crest.zones[1] = None
        self.offer(1, 2)
        self.expect(offers=[(1, 2, 1)])

    def test_private_stand_cannot_accept_an_offer(self):
        self.table()
        self.offer(1, 2)
        stand = self.g.find("dz:alliance:1")
        stand.zones[1] = self.g.find("dz:private")
        self.touch(2, 1, 2)
        self.expect(offers=[(1, 2, 1)])
        stand.zones[1] = None
        self.touch(2, 1, 2)
        self.expect(pairs=[(1, 2, 1)])

    def test_container_rejects_stands_at_home_hovering_or_exchanged(self):
        self.table()
        case = self.g.spawnObjectData(self.lua.table(data=self.lua.table(Name="Bag")))
        stand = self.g.find("dz:alliance:1")
        self.assertIs(self.g.tryObjectEnterContainer(case, stand), False)
        self.offer(1, 2)
        self.assertIs(self.g.tryObjectEnterContainer(case, stand), False)
        self.touch(2, 1, 2)
        self.assertIs(self.g.tryObjectEnterContainer(case, stand), False)

    def test_legacy_save_recovers_the_original_card_from_its_faction_art(self):
        self.table()
        saved = json.loads(self.g.onSave())
        del saved["alliances"]
        faction = "k17fybprvb614pr3r0bpy410q58a086q"
        saved["order"][1]["token"] = f"/published/faction-tokens/{faction}/token.jpg"
        def old_card(seat):
            stand = self.g.find(f"dz:alliance:{seat}")
            data = stand.data.ChildObjects[1]
            data.Transform = stand.data.Transform
            stand.destruct()
            return self.g.spawnObjectData(self.lua.table(data=data))

        card = old_card(2)
        card.setPosition(self.lua.table(0, 1, -32))
        face = next(iter(card.data.CustomDeck.values()))
        face.FaceURL = f"https://dune.zone/published/alliance-cards/{faction}/card.png"
        other = old_card(3)
        next(iter(other.data.CustomDeck.values())).FaceURL = "https://dune.zone/published/cards/test/traitor.png"
        self.lua.execute(self.script)
        self.g.dealAlliances(6, json.dumps(saved))
        self.assertEqual(card.getGMNotes(), "dz:alliance:2")
        self.assertEqual(other.getGMNotes(), "")
        self.offer(2, 1)
        self.expect(offers=[(2, 1, 1)])

    def test_host_can_substitute_only_for_vacant_seats(self):
        self.table()
        self.g.Player.Red.seated = False
        self.offer(2, 3, actor=1)
        self.offer(3, 2, actor=1)
        self.expect(offers=[(2, 3, 1)])
        self.g.Player.Orange.seated = False
        self.offer(3, 2, actor=1)
        self.expect(pairs=[(2, 3, 1)])
        self.g.Player.Red.seated = True
        self.g.Player.Orange.seated = True
        self.drop_stand(2, "dz:map", 1)
        self.expect(pairs=[(2, 3, 1)])
        self.g.Player.Orange.seated = False
        self.drop_stand(3, "dz:map", 1)
        self.expect()

    def test_an_offer_ends_only_the_senders_alliance_until_the_recipient_accepts(self):
        self.table()
        self.touch(1, 2, 1)
        self.touch(3, 4, 3)
        self.offer(2, 3)
        self.expect(offers=[(2, 3, 3)], pairs=[(3, 4, 2)])
        self.assert_docked(1, 1)
        self.assert_hovering(2, 3)
        self.assert_docked(3, 4)
        self.assert_docked(4, 3)
        self.offer(5, 3)
        self.drop_stand(2, "dz:alliancePlate:3", 3)
        self.expect(offers=[(5, 3, 4)], pairs=[(2, 3, 3)])
        self.assert_docked(1, 1)
        self.assert_docked(2, 3)
        self.assert_docked(3, 2)
        self.assert_docked(4, 4)
        self.assert_hovering(5, 3)

    def test_declining_a_new_offer_does_not_restore_the_previous_alliance(self):
        self.table()
        self.touch(1, 2, 1)
        self.offer(1, 3)
        self.drop_stand(1, "dz:map", 3)
        self.expect()
        self.assert_docked(1, 1)
        self.assert_docked(2, 2)

    def test_reload_preserves_offer_identity_and_cards(self):
        self.table()
        self.offer(1, 2)
        self.touch(2, 1, 2)
        self.offer(3, 2)
        saved = self.g.onSave()
        for _ in range(2):
            self.lua.execute(self.script)
            self.g.dealAlliances(6, saved)
            self.expect(offers=[(3, 2, 2)], pairs=[(1, 2, 1)])
        self.drop_stand(3, "dz:alliancePlate:2", 2)
        self.offer(1, 4)
        self.expect(offers=[(1, 4, 3)], pairs=[(3, 2, 2)])
        cards = [o.getGMNotes() for o in self.g.getObjects().values()
                 if o.data.ChildObjects and o.data.ChildObjects[1].Name == "CardCustom"]
        self.assertCountEqual(cards, [f"dz:alliance:{i}" for i in range(1, 7)])

    def test_reload_removes_old_offer_and_ally_markers_and_captions(self):
        self.table()
        g = self.g
        self.touch(1, 2, 1)
        self.offer(3, 2)
        for tag in ("dz:pact:ally:1:1", "dz:pact:ally:1:2", "dz:pact:offer:2"):
            for kind, notes in (("Custom_Tile", tag), ("3DText", f"dz:relation:{tag}")):
                g.spawnObjectData(self.lua.table(data=self.lua.table(Name=kind, GMNotes=notes)))
        saved = g.onSave()
        self.lua.execute(self.script)
        g.dealAlliances(6, saved)
        self.expect(offers=[(3, 2, 2)], pairs=[(1, 2, 1)])
        self.assert_docked(1, 2)
        self.assert_docked(2, 1)
        self.assert_hovering(3, 2)
        self.drop_stand(3, "dz:alliancePlate:2", 2)
        self.expect(pairs=[(3, 2, 2)])

    def test_reload_prefers_an_old_hovering_offer_over_the_senders_stale_alliance(self):
        self.table()
        self.touch(1, 2, 1)
        saved = json.loads(self.g.onSave())
        saved["alliances"] = {
            "serial": 4,
            "pairs": [{"from": 1, "to": 2, "id": 1}],
            "offers": [
                {"from": 1, "to": 4, "id": 2, "hover": True},
                {"from": 1, "to": 3, "id": 3},
                {"from": 5, "to": 4, "id": 4, "hover": True},
            ],
        }
        self.lua.execute(self.script)
        self.g.dealAlliances(6, json.dumps(saved))
        self.expect(offers=[(1, 4, 2), (5, 4, 4)])
        self.assert_incoming_stands({4: (1, 5)})
        self.assert_docked(2, 2)
        self.offer(1, 6)
        self.expect(offers=[(5, 4, 4), (1, 6, 5)])

    def test_reload_of_a_pre_hover_save_keeps_the_last_offer_per_unpaired_sender(self):
        self.table()
        saved = json.loads(self.g.onSave())
        saved["alliances"] = {
            "serial": 5,
            "pairs": [{"from": 1, "to": 2, "id": 1}],
            "offers": [
                {"from": 3, "to": 4, "id": 2},
                {"from": 1, "to": 4, "id": 3},
                {"from": 5, "to": 2, "id": 4},
                {"from": 3, "to": 6, "id": 5},
            ],
        }
        self.lua.execute(self.script)
        self.g.dealAlliances(6, json.dumps(saved))
        self.expect(offers=[(5, 2, 4), (3, 6, 5)], pairs=[(1, 2, 1)])
        self.assert_docked(1, 2)
        self.assert_docked(2, 1)
        self.assert_hovering(5, 2)
        self.assert_hovering(3, 6)

    def test_accepting_one_of_fifteen_offers_leaves_the_rest_hovering(self):
        for troops in (1, 2, 3):
            with self.subTest(troops=troops):
                self.table(16, troops)
                self.g.startRing()
                for sender in range(1, 16):
                    self.offer(sender, 16)
                self.expect(offers=[(i, 16, i) for i in range(1, 16)])
                self.drop_stand(11, "dz:alliancePlate:16", 16)
                remaining = [i for i in range(1, 16) if i != 11]
                self.expect(offers=[(i, 16, i) for i in remaining], pairs=[(11, 16, 11)])
                self.assert_incoming_stands({16: remaining})
                self.assert_docked(11, 16)
                self.assert_docked(16, 11)

    def assert_spice_wells(self, slots):
        radius, scale = self.g.dimensions()
        well_radius = self.g.find("dz:bribes:1").getScale().x
        self.assertAlmostEqual(well_radius, 0.67 * scale)
        spots = [self.g.spiceSpot(i) for i in range(1, slots + 1)]
        self.assertIsNone(self.g.spiceSpot(slots + 1))
        self.assertTrue(self.g.publicSpots())
        for a, b in combinations(spots, 2):
            self.assertGreater(math.hypot(a.x - b.x, a.z - b.z), max(0.95, 2 * well_radius))
        for point in spots:
            self.assertGreater(point.z + radius - well_radius, 6.05 * scale)  # Shield and hidden zone
            self.assertGreater(math.hypot(point.x, point.z) - well_radius, 23.01)  # Shared card wells
        return spots, well_radius

    def test_all_table_sizes_leave_room_for_four_shipments_and_seven_spice_wells(self):
        shipments = (-3.44, -4.75, -6.06, -7.37)
        for count in range(2, 17):
            with self.subTest(count=count):
                self.table(count)
                radius, scale = self.g.dimensions()
                spots, well_radius = self.assert_spice_wells(7)
                adjacent = [self.g.spiceSpot(i, count) for i in range(1, 8)]
                for point in spots:
                    self.assertGreater(point.x - well_radius, 2.6 * scale)  # Planets and troop wells
                for point in adjacent:
                    for shipment in shipments:
                        distance = math.hypot(point.x - shipment * scale, point.z + radius - 6.74 * scale)
                        self.assertGreater(distance, well_radius + 0.55 * scale)
                plate = self.g.find("dz:alliancePlate:1")
                stand = plate.getPosition()
                for shipment in shipments:
                    distance = math.hypot(stand.x - shipment * scale, stand.z + radius - 6.74 * scale)
                    self.assertGreater(distance, plate.getScale().x + 0.55 * scale)
                self.g.startRing()
                for sender in range(2, count + 1):
                    self.offer(sender, 1)
                self.expect(offers=[(i, 1, i - 1) for i in range(2, count + 1)])
                self.assert_incoming_stands({1: range(2, count + 1)})

    def test_legacy_saves_keep_six_spice_wells_beside_the_left_hand_plates(self):
        for count in range(2, 17):
            with self.subTest(count=count):
                self.table(count, 3)
                self.offer(2, 1)
                saved = json.loads(self.g.onSave())
                del saved["tanks"][0]["centered"]
                self.lua.execute(self.script)
                self.g.dealAlliances(count, json.dumps(saved))
                self.expect(offers=[(2, 1, 1)])
                self.assert_hovering(2, 1)
                _, scale = self.g.dimensions()
                self.assertAlmostEqual(self.g.spiceSpot(1).x, 2.28 * scale)
                spots, well_radius = self.assert_spice_wells(6)
                for spot in spots:
                    self.assertGreater(spot.x - well_radius, 1.46 * scale)  # Legacy offer strip
                    self.assertLess(spot.x + well_radius, 6 * scale)  # Flat alliance card

    def assert_incoming_stands(self, groups):
        points = [self.assert_hovering(sender, target, centered=len(senders) == 1)
                  for target, senders in groups.items() for sender in senders]
        _, scale = self.g.dimensions()
        for p, q in combinations(points, 2):
            self.assertGreaterEqual(math.hypot(p.x - q.x, p.z - q.z), 2.16 * scale - 1e-6)
        return [(p.x, p.z) for p in points]

    def test_six_spinning_offers_clear_each_other_on_neighboring_crest_sectors(self):
        self.table(8)
        g = self.g
        g.startRing()
        groups = {1: (3, 4, 5), 2: (6, 7, 8)}
        for target, senders in groups.items():
            for sender in senders:
                self.offer(sender, target)
        angle = math.radians(20)
        crest = g.find("dz:faction:2")
        x, z = 16.5 * math.sin(angle), -16.5 * math.cos(angle)
        crest.setPosition(self.lua.table(x, 1, z))
        g.onObjectDrop(g.seatColor(2), crest)
        g.flush()
        self.assertAlmostEqual(crest.getPosition().x, x)
        self.assertAlmostEqual(crest.getPosition().z, z)
        self.assert_incoming_stands(groups)

    def test_incoming_stands_reflow_follow_the_crest_and_survive_reload(self):
        self.table(16, 3)
        self.g.startRing()
        self.offer(1, 16)
        first = self.g.find("dz:alliance:1").getGUID()
        for sender in range(2, 16):
            self.offer(sender, 16)
            self.assert_incoming_stands({16: range(1, sender + 1)})
        all_offers = {16: range(1, 16)}
        old = self.assert_incoming_stands(all_offers)
        self.g.dropOn(self.g.find("dz:faction:8"), self.g.find("dz:faction:16"), self.g.seatColor(8))
        moved = self.assert_incoming_stands(all_offers)
        for before, after in zip(old, moved):
            self.assertGreater(math.dist(before, after), 10)
        saved = self.g.onSave()
        self.lua.execute(self.script)
        self.g.dealAlliances(16, saved)
        self.assertEqual(self.g.find("dz:alliance:1").getGUID(), first)
        self.assertEqual(self.assert_incoming_stands(all_offers), moved)
        for sender in range(15, 1, -1):
            self.drop_stand(sender, "dz:map", 16)
            self.assert_docked(sender, sender)
            self.assert_incoming_stands({16: range(1, sender)})
        self.expect(offers=[(1, 16, 1)])
        self.assertEqual(self.g.find("dz:alliance:1").getGUID(), first)

    def test_hovering_stands_clear_reserve_plates_and_all_private_zones(self):
        for kinds in (3, 7):
            with self.subTest(kinds=kinds):
                self.check_clearance(kinds)

    def check_clearance(self, kinds):
        self.table(16, kinds)
        self.g.startRing()
        objects = list(self.g.getObjects().values())
        zones = [o for o in objects if o.getGMNotes() in ("dz:hand", "dz:private")]
        self.assertEqual(len(zones), 32)
        # A hand or privacy zone faces the centre, so its closest edge is half its depth inwards.
        edge = min(math.hypot(o.getPosition().x, o.getPosition().z) - o.getScale().z / 2 for o in zones)
        pieces = [o for o in objects if o.getGMNotes().startswith(("dz:reserve:", "dz:troop:"))]
        self.assertEqual(len(pieces), 16 * kinds * 2)
        _, scale = self.g.dimensions()
        radius = 1.08 * scale  # A spinning card extends beyond its foot.
        edge = min(edge, self.g.publicRadius())
        for sender in range(1, 16):
            self.offer(sender, 16)
            for i in range(1, sender + 1):
                stand = self.g.find(f"dz:alliance:{i}")
                p = stand.getPosition()
                self.assertLess(math.hypot(p.x, p.z) + radius, edge)
                for piece in pieces:
                    q = piece.getPosition()
                    self.assertGreater(
                        math.hypot(p.x - q.x, p.z - q.z), radius + piece.getScale().x,
                        (stand.getGMNotes(), piece.getGMNotes()),
                    )


if __name__ == "__main__":
    unittest.main()
