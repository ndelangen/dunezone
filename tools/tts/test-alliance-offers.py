"""Check how offers work across seats, alliances and saved games."""

import json
import unittest
from importlib import import_module


alliances = import_module("test-alliances")


class AllianceOfferTest(alliances.AllianceTable):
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
        self.expect()
        self.offer(2, 3, actor=1)
        self.expect(offers=[(2, 3, 1)])
        self.offer(2, 3, actor=4)
        self.offer(2, 3)
        self.expect(offers=[(2, 3, 1)])
        self.offer(3, 2, actor=4)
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
        current = old_card(4)
        current_face = next(iter(current.data.CustomDeck.values()))
        self.assertTrue(current_face.FaceURL.endswith("/alliance-cards/4/card.jpg"))
        current_face.FaceURL += "?v=one"
        self.lua.execute(self.script)
        self.g.dealAlliances(6, json.dumps(saved))
        self.assertEqual(card.getGMNotes(), "dz:alliance:2")
        self.assertEqual(other.getGMNotes(), "")
        self.assertEqual(current.getGMNotes(), "dz:alliance:4")
        self.offer(2, 1)
        self.expect(offers=[(2, 1, 1)])

    def test_a_guest_can_help_an_empty_and_an_occupied_seat(self):
        self.table()
        self.g.Player.Red.seated = False
        self.offer(2, 3, actor=4)
        self.expect(offers=[(2, 3, 1)])
        self.drop_stand(2, "dz:alliancePlate:3", 4)
        self.expect(pairs=[(2, 3, 1)])
        self.assert_docked(2, 3)
        self.assert_docked(3, 2)
        self.g.Player.Red.seated = True
        self.drop_stand(3, "dz:map", 4)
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


if __name__ == "__main__":
    unittest.main()
