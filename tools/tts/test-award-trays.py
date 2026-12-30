"""Check the card trays through setup, reload and migration from earlier saves."""

import unittest
from importlib import import_module

from compiled_table import static_url
from test import to_python

award = import_module("test-award")


class AwardTrayTest(award.AwardTest):
    def test_reload_removes_legacy_bidding_objects_and_keeps_cards_and_count(self):
        self.execute("""
            oldControls = {}
            for _, tag in ipairs({"dz:bidder:coin", "dz:bidder:turn", "dz:bidder:high", "dz:bidder:hint",
                "dz:bay:auction", "dz:bay:count", "dz:preload:bay:auction", "dz:preload:bay:count"}) do
                oldControls[#oldControls+1] = spawnObjectData({data={Name="BlockSquare", GMNotes=tag}})
            end
            play.auction.count = 1
        """)
        for _ in range(2):
            self.reload()
            self.execute("""
                for _, object in ipairs(oldControls) do assert(object.isDestroyed(), object.getGMNotes()) end
                assert(bidButton("Pass") and play.auction.count == 1)
                assert(lot.getGUID() == play.auction.current and play.bidder.lot == play.auction.current)
            """)

    def test_tray_emblems_and_card_drops_share_the_same_wells(self):
        game = self.game
        game.lot.destruct()
        game.play.phases[1].id = "storm"
        card = game.card(0)
        occupied = []
        for key, icon, x, z in (
            ("treachery", "projectile", -19.03, 3.34), ("spent", "flip", -21.36, 3.34),
            ("waiting", "bidding_standalone", -21.36, 0), ("current", "hammer", -19.03, 0),
            ("reserve", "hand-receiving", -21.36, -3.34), ("spice", "spice-blow_standalone", 19.03, 6.68),
            ("peekA", "eye", 19.03, 3.34), ("peekB", "eye", 21.36, 3.34),
            ("first", "spice", 19.03, 0), ("second", "spice", 21.36, 0),
            ("storm", "storrm_standalone", 19.03, -3.34), ("used", "storrm_standalone", 21.36, -3.34),
        ):
            well = game.find("dz:bay:tray:" + key)
            self.assertTrue(well.getLock())
            self.assertFalse(well.interactable)
            tray, emblem = to_python(well.data.ChildObjects)
            self.assertEqual(emblem["CustomMesh"]["MeshURL"], static_url(f"/obj/icon/{icon}.obj"))
            for piece in (tray, emblem):
                self.assertEqual(piece["CustomMesh"]["ColliderURL"], static_url("/obj/copperplate/collider.obj"))
            mesh = tray["CustomMesh"]
            self.assertEqual(mesh["MeshURL"], static_url("/obj/wells/tray.obj"))
            texture = "lot" if key == "current" else "tray"
            self.assertEqual(mesh["DiffuseURL"], static_url(f"/obj/wells/{texture}.png"))
            origin, offset = well.getPosition(), tray["Transform"]
            self.assertAlmostEqual(origin.x + offset["posX"], x)
            self.assertAlmostEqual(origin.y + offset["posY"], 0.5)
            self.assertAlmostEqual(origin.z + offset["posZ"], z)
            for px, pz in occupied:
                self.assertTrue(abs(x - px) >= 2.24 or abs(z - pz) >= 3.10, key)
            occupied.append((x, z))
            for down in (True, False):
                card.is_face_down = down
                card.setPosition({1: x + 0.3, 2: 0.58, 3: z - 0.5})
                game.Decks.drop(card, game.play, "White")
                self.assertEqual(to_python(card.getPosition()), {"x": x, "y": 0.58, "z": z})
                self.assertEqual(card.is_face_down, down)

    def preload(self):
        self.execute("""
            for _, o in ipairs(getObjects()) do
                if o.getGMNotes():match("^dz:bay:") then o.destruct() end
            end
            local spawn = spawnObjectData
            function spawnObjectData(params)
                if (params.data.GMNotes or ""):match("^dz:preload:bay:") then
                    local t = params.data.Transform
                    assert(t.posY < -4 and t.posX > 40 and t.posZ > 40 and params.data.Locked)
                end
                return spawn(params)
            end
            play.opening = {index = 1, steps = {{kind="traitors"}, {kind="treachery"}, {kind="forces"}}}
            for role, z in pairs({spice=6.68,storm=-3.34}) do
                spawnObjectData({data={Name="Deck", GMNotes="dz:supply:"..role,
                    Transform={posX=19.03,posY=1.15,posZ=z,rotZ=180}}})
            end
            Decks.start(play)
        """)
        parked = {o.getGMNotes().removeprefix("dz:preload:bay:"): o for o in self.game.getObjects().values()
                  if o.getGMNotes().startswith("dz:preload:bay:")}
        self.assertEqual(len(parked), 12)
        return parked

    def check_hidden_trays(self, parked):
        game = self.game
        for key, piece in parked.items():
            self.assertEqual(game.find("dz:preload:bay:" + key).getGUID(), piece.getGUID())
            self.assertIn("Grey", piece.hidden.values())
            self.assertIn("Red", piece.hidden.values())
            self.assertTrue(piece.getLock() and not piece.interactable)

    def check_stock_slide(self):
        game = self.game
        stock = [game.find("dz:supply:" + role) for role in ("spice", "storm")]
        for deck in stock:
            self.assertTrue(deck.getPosition().y < 0 and deck.getLock())
            self.assertLessEqual(max(deck.getScale().values()), 0.001)
        game.flush(32)
        self.assertTrue(all(o.getPosition().y > 1.15 and o.getLock() for o in stock))
        self.assertTrue(all(o.getScale().x == 1 for o in stock))
        return stock

    def check_visible_trays(self, parked, stock):
        game = self.game
        for key, piece in parked.items():
            self.assertEqual(game.find("dz:bay:" + key).getGUID(), piece.getGUID())
            self.assertEqual((piece.getLock(), piece.interactable), (True, False))
            self.assertFalse(len(piece.hidden))
        self.assertEqual(parked["tray:used"].getPosition().x, 21.36)
        for deck in stock:
            self.assertAlmostEqual(deck.getPosition().y, 1.15)
            self.assertTrue(deck.is_face_down and not deck.getLock())

    def test_opening_reuses_hidden_slots_and_waits_for_the_last_slide(self):
        parked = self.preload()
        self.reload()
        game = self.game
        game.enableClock()
        self.execute("""
            completions = 0
            function advanceTo(step)
                play.opening.index = step
                Decks.setup(play, false, function() completions = completions + 1 end)
            end
        """)
        game.advanceTo(2)
        self.assertEqual(game.completions, 1)
        self.check_hidden_trays(parked)
        last = parked["tray:used"]
        last.loading_custom = True
        game.advanceTo(3)
        game.flush(90)
        self.assertEqual(game.completions, 1)
        self.assertTrue(all(o.getPosition().y < -4 for o in parked.values()))
        last.loading_custom = False
        game.flush(14)
        self.assertGreater(parked["tray:spice"].getPosition().y, -1)
        self.assertLess(last.getPosition().y, -4)
        stock = self.check_stock_slide()
        self.assertGreater(last.getPosition().y, -1)
        self.assertLess(last.getPosition().x, 21.36)
        self.assertEqual(game.completions, 1)
        game.flush()
        self.assertEqual(game.completions, 2)
        self.check_visible_trays(parked, stock)
        game.advanceTo(3)
        self.assertEqual(game.completions, 3)

    def test_missing_tray_art_does_not_block_setup(self):
        parked = self.preload()
        game = self.game
        game.enableClock()
        parked["tray:used"].loading_custom = True
        self.execute("""
            play.opening.index = 3
            completions = 0
            Decks.setup(play, false, function() completions = completions + 1 end)
        """)
        game.flush(61 * 60)
        self.assertEqual(game.completions, 1)
        self.assertEqual(parked["tray:current"].getPosition().x, -19.03)
        self.assertTrue(parked["tray:current"].getLock())

    def test_reloading_before_a_slide_starts_settles_the_existing_slots(self):
        parked = self.preload()
        game = self.game
        game.enableClock()
        game.play.opening.index = 3
        game.Decks.setup(game.play)
        game.flush(6)
        self.assertLess(parked["tray:current"].getPosition().y, -4)
        self.reload()
        for key, piece in parked.items():
            self.assertEqual(game.find("dz:bay:" + key).getGUID(), piece.getGUID())
            self.assertGreaterEqual(piece.getPosition().y, -0.5)
            self.assertEqual((piece.getLock(), piece.interactable), (True, False))
            self.assertFalse(len(piece.hidden))

    def test_saved_stations_keep_the_lot_when_replacing_old_outlines(self):
        game = self.game

        def pieces():
            return sorted(o.getGUID() for o in game.getObjects().values() if o.getGMNotes().startswith("dz:bay:"))

        before = pieces()
        self.assertEqual(len(before), 12)
        self.reload()
        self.assertEqual(pieces(), before)
        game.find("dz:bay:tray:current").destruct()
        self.execute("""
            spawnObjectData({data={Name="3DText", GMNotes="dz:bay:current"}})
            spawnObjectData({data={Name="BlockSquare", GMNotes="dz:bay:lines"}})
        """)
        self.reload()
        self.assertEqual(len(pieces()), 12)
        self.assertEqual(len(set(before).intersection(pieces())), 11)
        self.assertTrue(game.find("dz:bay:tray:current").getLock())
        self.assertTrue(game.bidButton("Pass"))
        self.assertEqual(game.play.auction.current, game.lot.getGUID())

    def test_lettered_trays_and_legacy_labels_move_their_piles_once(self):
        self.execute("""
            win("White")
            play.auction.payment = {lot=lot.getGUID(), step=0}
            auction = spawnObjectData({data={Name="BlockSquare", GMNotes="dz:bay:auction"}})
            auction.setPosition({-17.52, .67, -4.5})
            count = spawnObjectData({data={Name="3DText", GMNotes="dz:bay:count"}})
            count.setPosition({-17.52, .54, -5.55})
            extras = spawnObjectData({data={Name="Custom_Model_Bag", GMNotes="dz:case"}})
            extras.setPosition({-19.92, .91, -4.5})
            old = {
                current={-17.52,0,lot}, waiting={-19.92,0,pair()},
                treachery={-17.52,4.5}, spent={-19.92,4.5},
                spice={17.52,4.5}, first={17.52,0}, second={17.52,-4.5},
                storm={19.92,0}, used={19.92,-4.5}
            }
            old.waiting[3].data.ContainedObjects[1].GUID = "top"
            for key, slot in pairs(old) do
                local label = find("dz:bay:tray:" .. key)
                if key == "current" then label.setGMNotes("dz:bay:current") end
                label.setPosition({slot[1], -.59, slot[2] - 1.95})
                local piece = slot[3] or card(0)
                piece.setPosition({slot[1] + .01, 1.18, slot[2]})
                piece.setRotation({0, 173, slot[3] and 180 or 0})
                slot.guid, slot.down = piece.getGUID(), piece.is_face_down
            end
            play.weather = {step=0, second=true}
        """)
        for _ in range(2):
            self.reload()
            self.execute("""
                for key, slot in pairs(old) do
                    local well = find("dz:bay:tray:" .. key).getPosition()
                    local piece = getObjectFromGUID(slot.guid)
                    local p = piece.getPosition()
                    assert(p.x == well.x and p.z == well.z and p.y == 1.18, key)
                    assert(piece.getRotation().y == 173 and piece.is_face_down == slot.down)
                end
                assert(old.waiting[3].data.ContainedObjects[1].GUID == "top")
                assert(play.auction.current == lot.getGUID() and play.bidder.high == 1)
                assert(play.bidder.amount == 3 and not play.bidder.turn and play.weather.second)
                assert(play.auction.payment.winner == 1 and play.auction.payment.amount == 3)
                assert(auction.isDestroyed() and count.isDestroyed())
                assert(extras.getPosition().x == -19.03 and extras.getPosition().z == 6.68)
            """)

    def test_old_coordinates_without_matching_furniture_do_not_move_cards(self):
        self.execute("""
            spare = card(-17.52)
            spare.setPosition({-17.52, .66, 4.5})
            other = card(17.52)
            other.setPosition({17.52, .66, 4.7})
            find("dz:bay:tray:spice").setPosition({17.52, -.59, 4.5 - 1.95})
        """)
        self.reload()
        self.execute("""
            assert(spare.getPosition().x == -17.52 and spare.getPosition().z == 4.5)
            assert(other.getPosition().x == 17.52 and other.getPosition().z == 4.7)
        """)


if __name__ == "__main__":
    unittest.main()
