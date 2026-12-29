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
local function station(seat, count, kinds)
    local token = "/published/faction-tokens/"..seat.."/token.jpg"
    local name, color = "Faction "..seat, "#AA4400"
    local troops = {}
    for i=1,kinds do troops[i] = {name="Troop "..i, troopId=i, count=3, front=token} end
    local pieces, warnings = Kit({
        data={name=name, themeColor=color, troops=troops, rules={spiceCount=2}, leaders={}},
        troops=troops, token=token, tokenBack=token, cardbacks={alliance=token},
        alliance="/published/alliance-cards/"..seat.."/card.jpg"
    }, {name=name, variantName="Test"}, {}, {front=token}, seat)
    assert(#warnings == 0, warnings[1])
    local scale = Tabletop.scale(count)
    for _, piece in ipairs(pieces) do
        local t = piece.object.Transform
        local p = Tabletop.station(count, seat, piece.x, piece.z)
        t.posX, t.posY, t.posZ = p.x, 0.65, p.z
        t.scaleX, t.scaleZ = t.scaleX*scale, t.scaleZ*scale
        t.rotY = t.rotY - (seat-1)*360/count
        local object = spawnObjectData({data=piece.object})
        if object.type == "Custom_Tile" then object.type="Tile" end
    end
    return {seat=seat, name=name, color=color, troops=troops, token=token, centered=true}
end

function dealAlliances(count, saved, troopCount)
    local rows = {}
    setSeats(count, true)
    if not saved then
        spawnObjectData({data={Name="Custom_Model", GMNotes="dz:map", Locked=true,
            Transform={posX=0,posY=0.6,posZ=0}}})
        for seat=1,count do
            Player[seats[seat]].seated = true
            rows[seat] = station(seat, count, troopCount or 1+(seat-1)%3)
        end
    end
    state.play = saved and JSON.decode(saved) or {count=count, order=rows, tanks=rows}
    Alliance.start(state.play)
    flush()
end
function seatColor(seat) return seats[seat] end
function publicRadius() return Tabletop.publicRadius(#seats) end
function dimensions() return Tabletop.radius(#seats), Tabletop.scale(#seats) end
function spiceSpot(index) return SpiceSpot.position(state.play, 1, index) end
function publicSpots()
    local zones = {}
    for _, piece in ipairs(getObjects()) do
        if Tabletop.isHandOrHidden(piece) then zones[#zones+1] = piece end
    end
    for seat=1,#seats do
        local well = find("dz:bribes:" .. seat)
        for i=1,7 do
            local p = SpiceSpot.position(state.play, seat, i)
            local radius = i == 1 and well.getScale().x or 0.4
            for _, zone in ipairs(zones) do
                if Plan.covers(zone, p, -radius) then return false end
            end
        end
    end
    return #zones == 2 * #seats
end
function contextOffer(from, to, color) return Alliance.offer(state.play, from, to, color) end
"""


class AllianceTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))
        cls.script = save["LuaScript"] + FIXTURE

    def table(self, count=6, troop_count=None):
        self.lua = LuaRuntime()
        self.g = self.lua.globals()
        self.g.decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        self.g.encode = lambda value: json.dumps(to_python(value))
        self.lua.execute(TABLE)
        self.lua.execute(self.script)
        self.g.dealAlliances(count, None, troop_count)

    def state(self):
        return json.loads(self.g.onSave())["alliances"]

    def expect(self, offers=(), pairs=()):
        saved = self.state()
        for field, expected in (("offers", offers), ("pairs", pairs)):
            self.assertCountEqual(((p["from"], p["to"], p["id"]) for p in saved[field]), expected)
        tags = [f"dz:pact:offer:{serial}" for _, _, serial in offers]
        tags.extend(f"dz:pact:ally:{serial}:{seat}" for a, b, serial in pairs for seat in (a, b))
        self.assertCountEqual((o.getGMNotes() for o in self.markers()), tags)

    def markers(self):
        return [o for o in self.g.getObjects().values() if o.getGMNotes().startswith("dz:pact:")]

    def offer(self, sender, target, actor=None):
        g = self.g
        g.dropOn(g.find(f"dz:alliance:{sender}"), g.find(f"dz:faction:{target}"), g.seatColor(actor or sender))

    def answer(self, serial, actor, accept=True):
        marker = self.g.find(f"dz:pact:offer:{serial}")
        self.g.rotate(marker, 0 if accept else 15, accept, self.g.seatColor(actor))

    def break_pair(self, marker, actor):
        self.g.dropOn(marker, self.g.find("dz:map"), self.g.seatColor(actor))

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
        self.assertAlmostEqual(stand.getPosition().z + radius, 6.75)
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
        self.assertAlmostEqual(well.getPosition().x, 5.4)
        self.assertAlmostEqual(well.getPosition().z + radius, 7.91)
        self.assertFalse(any(o.getGMNotes().startswith("dz:receive:") for o in g.getObjects().values()))
        self.offer(1, 2)
        self.expect(offers=[(1, 2, 1)])
        self.assertAlmostEqual(stand.getPosition().x, -5.4)
        self.assertAlmostEqual(stand.getPosition().z + radius, 6.75)
        self.assertFalse(stand.getLock())

    def test_owner_can_offer_on_a_moved_crest_and_typed_payments_still_pay(self):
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
        home = to_python(sender.getPosition())
        self.assertNotEqual(home["x"], target.getPosition().x)
        g.dropOn(sender, target, "Red")
        self.expect(offers=[(2, 3, 1)])
        self.assertEqual(to_python(sender.getPosition()), home)
        self.assertEqual((g.find("dz:purse:2").getQuantity(), g.find("dz:purse:3").getQuantity()), (1, 2))
        payment, = [o for o in g.getObjects().values() if o.getGMNotes() == "dz:spice"]
        well = g.find("dz:bribes:3").getPosition()
        self.assertAlmostEqual(payment.getPosition().x, well.x)
        self.assertAlmostEqual(payment.getPosition().z, well.z)
        self.offer(2, 3)
        self.assertFalse(g.contextOffer(3, 2, "Orange"))
        self.answer(1, 3)
        self.expect(pairs=[(2, 3, 1)])

    def test_crest_offer_requires_one_public_unheld_target(self):
        self.table()
        g = self.g
        sender, target = g.find("dz:faction:1"), g.find("dz:faction:2")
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

    def test_context_action_checks_sender_and_shares_offers_with_cards(self):
        self.table()
        g = self.g
        self.assertFalse(g.contextOffer(2, 3, "White"))
        self.assertFalse(g.contextOffer(2, 2, "Red"))
        self.assertTrue(g.contextOffer(2, 3, "Red"))
        self.offer(3, 2)
        self.expect(offers=[(2, 3, 1)])

    def test_only_the_recipient_can_accept(self):
        self.table()
        card = self.g.find("dz:alliance:2")
        self.offer(2, 2)
        self.offer(2, 3, actor=1)
        self.offer(2, 3, actor=4)
        self.expect()
        self.offer(2, 3)
        self.offer(2, 3)
        self.offer(3, 2)
        for actor in (1, 2, 4):
            self.answer(1, actor)
        self.expect(offers=[(2, 3, 1)])
        self.answer(1, 3)
        self.offer(3, 2)
        self.expect(pairs=[(2, 3, 1)])
        self.assertEqual(self.g.find("dz:alliance:2").getGUID(), card.getGUID())
        self.assertIn("/faction-tokens/3/", self.g.find("dz:pact:ally:1:2").data.CustomImage.ImageURL)
        self.assertIn("/faction-tokens/2/", self.g.find("dz:pact:ally:1:3").data.CustomImage.ImageURL)

    def test_decline_withdraw_and_late_answer(self):
        self.table()
        self.offer(1, 2)
        old = self.g.find("dz:pact:offer:1")
        self.answer(1, 3, False)
        self.expect(offers=[(1, 2, 1)])
        self.answer(1, 2, False)
        self.expect()
        self.offer(1, 2)
        self.g.rotate(old, 0, True, "Red")
        self.g.rotate(old, -15, False, "White")
        self.expect(offers=[(1, 2, 2)])
        self.answer(2, 1, False)
        self.expect()
        self.assertEqual(self.state()["serial"], 2)

    def test_private_faction_crest_cannot_receive_an_offer(self):
        self.table()
        crest = self.g.find("dz:faction:2")
        crest.zones[1] = self.g.find("dz:private")
        self.offer(1, 2)
        self.expect()
        crest.zones[1] = None
        self.offer(1, 2)
        self.expect(offers=[(1, 2, 1)])

    def test_recipient_must_flip_the_offer_in_public(self):
        self.table()
        self.offer(1, 2)
        marker = self.g.find("dz:pact:offer:1")
        marker.zones[1] = self.g.find("dz:private")
        self.answer(1, 2)
        self.expect(offers=[(1, 2, 1)])
        marker.zones[1] = None
        self.answer(1, 2)
        self.expect(pairs=[(1, 2, 1)])

    def test_container_rejects_alliance_card_and_markers(self):
        self.table()
        case = self.g.spawnObjectData(self.lua.table(data=self.lua.table(Name="Bag")))
        self.assertIs(self.g.tryObjectEnterContainer(case, self.g.find("dz:alliance:1")), False)
        self.offer(1, 2)
        self.assertIs(self.g.tryObjectEnterContainer(case, self.g.find("dz:pact:offer:1")), False)
        self.answer(1, 2)
        self.assertIs(self.g.tryObjectEnterContainer(case, self.g.find("dz:pact:ally:1:2")), False)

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
        self.answer(1, 1)
        self.expect(offers=[(2, 3, 1)])
        self.g.Player.Orange.seated = False
        self.answer(1, 1)
        self.expect(pairs=[(2, 3, 1)])
        self.g.Player.Red.seated = True
        self.break_pair(self.g.find("dz:pact:ally:1:2"), 1)
        self.expect(pairs=[(2, 3, 1)])
        self.break_pair(self.g.find("dz:pact:ally:1:3"), 1)
        self.expect()

    def test_acceptance_replaces_both_pairs_and_keeps_unrelated_offers(self):
        self.table()
        for i, (a, b) in enumerate(((1, 2), (3, 4)), 1):
            self.offer(a, b)
            self.answer(i, b)
        self.offer(2, 3)
        self.offer(5, 3)
        self.offer(2, 6)
        other = [(5, 3, 4), (2, 6, 5)]
        self.expect(offers=[(2, 3, 3), *other], pairs=[(1, 2, 1), (3, 4, 2)])
        self.answer(3, 3)
        self.expect(offers=other, pairs=[(2, 3, 3)])
        old = self.g.find("dz:pact:ally:3:2")
        self.break_pair(old, 2)
        self.expect(offers=other)
        self.offer(2, 3)
        self.answer(6, 3)
        self.break_pair(old, 2)
        self.expect(offers=other, pairs=[(2, 3, 6)])

    def test_reload_preserves_offer_identity_and_cards(self):
        self.table()
        self.offer(1, 2)
        self.answer(1, 2)
        self.offer(3, 2)
        saved = self.g.onSave()
        for _ in range(2):
            self.lua.execute(self.script)
            self.g.dealAlliances(6, saved)
            self.expect(offers=[(3, 2, 2)], pairs=[(1, 2, 1)])
        self.answer(2, 2)
        self.offer(1, 4)
        self.expect(offers=[(1, 4, 3)], pairs=[(3, 2, 2)])
        cards = [o.getGMNotes() for o in self.g.getObjects().values()
                 if o.data.ChildObjects and o.data.ChildObjects[1].Name == "CardCustom"]
        self.assertCountEqual(cards, [f"dz:alliance:{i}" for i in range(1, 7)])

    def test_deleting_a_marker_does_not_make_an_alliance_invisible(self):
        self.table()
        self.offer(1, 2)
        self.g.find("dz:pact:offer:1").destruct()
        self.g.flush()
        self.expect(offers=[(1, 2, 1)])
        self.answer(1, 2)
        self.g.find("dz:pact:ally:1:2").destruct()
        self.g.flush()
        self.expect(pairs=[(1, 2, 1)])
        self.break_pair(self.g.find("dz:pact:ally:1:2"), 2)
        self.expect()

    def assert_clear(self):
        markers = self.markers()
        for marker in markers:
            p = marker.getPosition()
            self.assertLess(math.hypot(p.x, p.z) + marker.getScale().x, self.g.publicRadius())
        for a, b in combinations(markers, 2):
            p, q = a.getPosition(), b.getPosition()
            self.assertGreaterEqual(
                math.hypot(p.x - q.x, p.z - q.z), a.getScale().x + b.getScale().x,
                (a.getGMNotes(), b.getGMNotes()),
            )

    def test_fifteen_incoming_offers_fit_the_public_strip(self):
        for troops in (1, 2, 3):
            with self.subTest(troops=troops):
                self.table(16, troops)
                for sender in range(1, 16):
                    self.offer(sender, 16)
                self.expect(offers=[(i, 16, i) for i in range(1, 16)])
                self.assert_clear()
                self.answer(11, 16)
                self.expect(offers=[(i, 16, i) for i in range(1, 16) if i != 11], pairs=[(11, 16, 11)])
                self.assert_clear()

    def test_all_table_sizes_leave_room_for_four_shipments_and_seven_spice_stacks(self):
        for count in range(2, 17):
            with self.subTest(count=count):
                self.table(count)
                radius, scale = self.g.dimensions()
                self.assertTrue(self.g.publicSpots())
                well_radius = self.g.find("dz:bribes:1").getScale().x
                spots = [self.g.spiceSpot(i) for i in range(1, 8)]
                self.assertIsNone(self.g.spiceSpot(8))
                for a, b in combinations(spots, 2):
                    self.assertGreater(math.hypot(a.x - b.x, a.z - b.z), 0.95)
                for point in spots:
                    self.assertGreater(point.x - 0.4, 2.6 * scale)  # Planets and troop wells
                    self.assertGreater(point.z + radius - 0.4, 6.05 * scale)  # Shield and hidden zone
                    self.assertGreater(math.hypot(point.x, point.z) - 0.4, 23.01)
                for sender in range(2, count + 1):
                    self.offer(sender, 1)
                    self.assert_clear()
                    self.assertEqual(len(self.markers()), sender - 1)
                    for marker in self.markers():
                        p = marker.getPosition()
                        x, z = p.x / scale, (p.z + radius) / scale
                        r = marker.getScale().x / scale
                        self.assertGreater(abs(x) - r, 2.6)
                        self.assertGreater(math.hypot(x + 5.4, z - 6.75), r + 0.67)
                        for i, point in enumerate(spots):
                            clearance = r * scale + (well_radius if i == 0 else 0.4)
                            self.assertGreater(math.hypot(point.x - p.x, point.z - p.z), clearance)
                        # The outer corner of a shared card well reaches this radius.
                        self.assertGreater(math.hypot(p.x, p.z) - r * scale, 23.01)
                        for shipment in (-3.44, -4.75, -6.06, -7.37):
                            self.assertGreater(math.hypot(x - shipment, z - 7.91), max(1.05, r + 0.55))

    def test_legacy_saves_keep_the_old_slot_beside_the_left_hand_plates(self):
        self.table(6, 3)
        self.offer(2, 1)
        saved = json.loads(self.g.onSave())
        del saved["tanks"][0]["centered"]
        self.lua.execute(self.script)
        self.g.dealAlliances(6, json.dumps(saved))
        p = self.g.find("dz:pact:offer:1").getPosition()
        radius, scale = self.g.dimensions()
        self.assertAlmostEqual(p.x, 0.97 * scale)
        self.assertAlmostEqual(p.z, 7.6 * scale - radius)
        self.assertAlmostEqual(self.g.spiceSpot(1).x, 2.28 * scale)
        for i in range(1, 7):
            spot = self.g.spiceSpot(i)
            self.assertGreater(spot.x - 0.4, 1.46 * scale)  # Legacy offer strip
            self.assertLess(spot.x + 0.4, 6 * scale)  # Flat alliance card
        self.assertIsNone(self.g.spiceSpot(7))

    def test_reflow_and_reload_keep_the_same_offer_crest(self):
        self.table(16, 3)
        self.offer(1, 16)
        tag = "dz:pact:offer:1"
        marker = self.g.find(tag)
        size = marker.getScale().x
        for sender in range(2, 16):
            self.offer(sender, 16)
            self.assertEqual(self.g.find(tag).getGUID(), marker.getGUID())
            self.assert_clear()
        self.assertLess(marker.getScale().x, size)
        saved = self.g.onSave()
        self.lua.execute(self.script)
        self.g.dealAlliances(16, saved)
        self.assertEqual(self.g.find(tag).getGUID(), marker.getGUID())
        for sender in range(15, 1, -1):
            self.answer(sender, 16, False)
            self.assertEqual(self.g.find(tag).getGUID(), marker.getGUID())
            self.assert_clear()
        self.assertAlmostEqual(marker.getScale().x, size)
        self.assertFalse(marker.getLock())
        self.assertIsNot(marker.interactable, False)

    def test_crests_clear_reserve_plates_and_all_private_zones(self):
        for kinds in (3, 7):
            with self.subTest(kinds=kinds):
                self.check_clearance(kinds)

    def check_clearance(self, kinds):
        self.table(16, kinds)
        objects = list(self.g.getObjects().values())
        zones = [o for o in objects if o.getGMNotes() in ("dz:hand", "dz:private")]
        self.assertEqual(len(zones), 32)
        # A hand or privacy zone faces the centre, so its closest edge is half its depth inwards.
        edge = min(math.hypot(o.getPosition().x, o.getPosition().z) - o.getScale().z / 2 for o in zones)
        pieces = [o for o in objects if o.getGMNotes().startswith(("dz:reserve:", "dz:troop:"))]
        self.assertEqual(len(pieces), 16 * kinds * 2)
        for sender in range(1, 16):
            self.offer(sender, 16)
            for marker in self.markers():
                p, radius = marker.getPosition(), marker.getScale().x
                self.assertLess(math.hypot(p.x, p.z) + radius, edge)
                for piece in pieces:
                    q = piece.getPosition()
                    self.assertGreater(
                        math.hypot(p.x - q.x, p.z - q.z), radius + piece.getScale().x,
                        (marker.getGMNotes(), piece.getGMNotes()),
                    )


if __name__ == "__main__":
    unittest.main()
