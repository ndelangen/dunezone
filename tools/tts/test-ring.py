"""Move physical faction crests and follow their storm order in the compiled save."""

import json
import math
import unittest

from lupa.lua52 import LuaRuntime

from compiled_table import fixture_script, static_url
from test import TABLE, pick_factions, responses, start_draft, to_python


FIXTURE = """
function setTable(n)
    game.session.seats = {}
    play = {count=n, storm=5, sectors={}, roster={}}
    for seat=1,n do
        game.session.seats[seat] = available[seat]
        play.roster[seat] = available[seat]
        Player[game.session.seats[seat]].seated = true
        local p = Tabletop.station(n, seat, 4.67, 7.6)
        spawnObjectData({data={Name="Custom_Tile", GMNotes="dz:faction:"..seat,
            Transform={posX=p.x,posY=0.56,posZ=p.z,rotZ=0,scaleX=0.95,scaleY=1,scaleZ=0.95}}})
    end
    map = spawnObjectData({data={Name="backgammon_piece_white", GMNotes="dz:map",
        Transform={posX=0,posY=0.51,posZ=0,scaleX=32.8,scaleY=0.68,scaleZ=32.8}}})
    play.map = map.getGUID()
end
function begin(saved)
    if saved then play = JSON.decode(saved) end
    Ring.start(play)
    Storm.start(map, play)
    flush()
end
function drop(token, color)
    if Ring.drop(token, play, color) then Storm.refresh(play) end
    flush()
end
function canFlip(token, color)
    return Payments.tryRotate(token, color, 180, 0)
end
function setPhases(count)
    play.phases = {}
    for i=1,count do
        play.phases[i] = {id="storm", label="Storm", symbol="/vector/icon/storrm_standalone.svg"}
    end
    Phase.start(play)
    flush()
end
function block(x,z)
    return spawnObjectData({data={Name="Custom_Tile", Locked=true, GMNotes="dz:spice",
        Transform={posX=x,posY=0.6,posZ=z,scaleX=0.4,scaleZ=0.4}}})
end
return Ring, Storm
"""


def spot(index, radius=16.5):
    a = math.radians(20 * index + 10)
    return radius * math.cos(a), -radius * math.sin(a)


class CrestRing(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.script = fixture_script() + FIXTURE

    def runtime(self):
        self.lua = LuaRuntime()
        g = self.game = self.lua.globals()
        g.decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        g.encode = lambda value: json.dumps(to_python(value))
        self.lua.execute(TABLE)
        self.ring, self.storm = self.lua.execute(self.script)

    def table(self, n=6, start=True):
        self.runtime()
        self.game.setTable(n)
        if start:
            self.game.begin()

    def crest(self, seat):
        return self.game.find("dz:faction:" + str(seat))

    def move(self, sector, radius=16.5, seat=1, color="White"):
        x, z = spot(sector, radius)
        piece = self.crest(seat)
        piece.setPosition(self.lua.table(x, 1, z))
        self.game.drop(piece, color)

    def check(self, seat, sector):
        p = self.crest(seat)
        self.assertEqual(self.game.play.ring[seat], sector)
        self.assertEqual(self.storm.ring()[seat], sector)
        x, z = spot(sector)
        self.assertAlmostEqual(p.getPosition().x, x)
        self.assertAlmostEqual(p.getPosition().z, z)
        self.assertAlmostEqual(p.getRotation().y, (100 + 20 * sector) % 360)
        self.assertEqual((p.getScale().x, p.getScale().z), (1.3, 1.3))
        return p

    def check_rim(self, homes):
        frames = [p for p in self.game.getObjects().values() if p.getGMNotes() == "dz:inlay:rim"]
        self.assertEqual(len(frames), 1)
        frame = frames[0]
        self.assertTrue(frame.getLock())
        self.assertIs(frame.interactable, False)
        self.assertEqual(frame.data.ColorDiffuse.a, 0)
        sectors = {name: [] for name in (
            "plain-body", "plain-brass", "plain-bevel", "station-body", "station-brass",
            "station-bevel", "station-seat", "compass")}
        names = {static_url(f"/obj/rim/{name}.obj"): name for name in sectors}
        for part in frame.data.ChildObjects.values():
            mesh = part.CustomMesh
            self.assertIn(mesh.MeshURL, names)
            name = names[mesh.MeshURL]
            self.assertIsNone(mesh.DiffuseURL)
            self.assertIsNotNone(part.ColorDiffuse)
            collider = "rim/support" if name.endswith("-body") else "copperplate/collider"
            self.assertEqual(mesh.ColliderURL, static_url(f"/obj/{collider}.obj"))
            t = part.Transform
            angle = math.radians(t.rotY)
            # A sector's centre is 1650 model units along its local +Z.
            # The compass has its own origin at the centre of that same bed.
            r = 0 if name == "compass" else 1650 * t.scaleZ
            p = frame.positionToWorld(self.lua.table(
                t.posX + r * math.sin(angle), t.posY, t.posZ + r * math.cos(angle)))
            index = round((t.rotY - 100) / 20) % 18
            self.assertAlmostEqual(math.dist((p[1], p[3]), spot(index)), 0)
            sectors[name].append(index)
        for name, indices in sectors.items():
            self.assertCountEqual(indices, set(range(18)) - set(homes) if name.startswith("plain-") else homes)
        return frame

    def test_spacing_and_storm_clearance_at_every_table_size(self):
        for n in range(2, 17):
            self.table(n)
            assigned = sorted(to_python(self.game.play.ring))
            self.assertEqual(len(set(assigned)), n)
            self.check_rim(assigned)
            gaps = [b - a for a, b in zip(assigned, assigned[1:] + [assigned[0] + 18])]
            self.assertLessEqual(max(gaps) - min(gaps), 1)
            for seat in range(1, n + 1):
                sector = self.game.play.ring[seat]
                # The generated Play layout must retain every chair's original TTS sector.
                self.assertEqual(sector, math.floor(4.5 - 18 * (seat - 1) / n) % 18, (n, seat))
                p = self.check(seat, sector)
                self.assertGreater(16.5 - p.getScale().x, 15.16)
                self.assertLess(16.5 + p.getScale().x, 17.84)
                self.game.play.storm = sector
                self.storm.start(self.game.map, self.game.play)
                marker = self.game.find("Storm").getPosition()
                self.assertGreater(math.dist(spot(sector), (marker.x, marker.z)), p.getScale().x + 0.5)

    def test_reset_turns_a_crest_face_up_even_without_a_sector(self):
        self.table(start=False)
        crest = self.crest(1)
        crest.setRotation(self.lua.table(0, 60, 180))
        self.assertTrue(crest.is_face_down)
        self.ring.home(crest, self.game.play, 1, None, False)
        self.game.flush()
        self.assertFalse(crest.is_face_down)
        self.assertEqual(crest.getRotation().y, 60)

    def test_legacy_marker_keeps_player_attachments_and_refreshes_once(self):
        self.table()
        marker = self.game.find("Storm")
        marker.memo = ""
        icon = marker.getAttachments()[1].gm_notes
        marker.getAttachments()[2] = self.lua.table(gm_notes="Campaign", index=1)
        old_wedge = self.game.find("dz:storm")
        old_wedge.memo = ""
        self.game.begin()
        replacement = self.game.find("dz:storm").getGUID()
        self.assertNotEqual(replacement, old_wedge.getGUID())
        self.game.begin()
        self.assertEqual(self.game.find("dz:storm").getGUID(), replacement)
        self.assertEqual([a.gm_notes for a in marker.getAttachments().values()], ["Campaign", icon])

    def test_storm_shares_a_sector_and_lifts_over_crests(self):
        self.table(16)
        game = self.game
        marker = game.find("Storm")
        self.move(5.3, 17.75)
        self.check(1, 5)
        marker.held_by_color = "White"
        self.assertFalse(self.storm.place(game.play, 3))
        marker.held_by_color = None
        self.assertTrue(self.storm.place(game.play, 3))
        game.flush()
        self.assertEqual(self.ring.sectorAt(marker.getPosition()), 3)
        self.assertTrue(self.storm.advance(game.play, 18))
        self.assertFalse(self.storm.place(game.play, 5))
        crests = [spot(index) for index in to_python(game.play.ring)]
        crossed = False
        for _ in range(160):
            game.flush(1)
            p = marker.getPosition()
            if min(math.dist((p.x, p.z), q) for q in crests) < 1.3 + 0.5:
                crossed = True
                self.assertGreater(p.y - 0.13, 0.67 + 0.22)
        self.assertTrue(crossed)
        self.assertFalse(marker.getLock())
        self.assertEqual(self.ring.sectorAt(marker.getPosition()), 3)
        self.check(1, 5)

    def test_snap_swap_and_restore_keep_both_faces_and_change_storm_order(self):
        self.table()
        marker = self.game.find("Storm")
        self.assertIn("White", marker.data.Description)
        self.crest(1).setRotation(self.lua.table(0, 0, 180))
        self.move(1.3, 14)
        self.assertTrue(self.check(1, 1).is_face_down)
        self.assertFalse(self.check(2, 4).is_face_down)
        self.assertIn("Red", marker.data.Description)
        saved = self.game.encode(self.game.play)
        self.crest(1).setPosition(self.lua.table(3, 0.8, 24))
        self.game.begin(saved)
        self.assertTrue(self.check(1, 1).is_face_down)
        self.check(2, 4)
        self.move(0.1, 17)
        self.check(1, 0)
        self.check(2, 4)
        self.assertEqual(self.storm.distance(1, 0, 6, self.storm.ring()), 18)

    def deal(self):
        self.runtime()
        game = self.game
        fixtures = responses()
        game.fetch = lambda key: json.dumps(fixtures[key])
        game.onLoad(json.dumps(dict(stage="draft", count=2, rule="kiss")))
        game.flush()
        pick_factions(game)
        start_draft(game)
        for seat in (1, 2):
            game.flip(game.find(f"dz:swap:crest:{seat}"))
        return game

    def test_moving_a_crest_leaves_its_compass_at_home_across_reloads(self):
        game = self.deal()
        homes = json.loads(game.onSave())["ring"]
        frame = self.check_rim(homes)
        self.assertNotIn(0, homes)
        x, z = spot(0)
        self.crest(1).setPosition(self.lua.table(x, 1, z))
        game.onObjectDrop("White", self.crest(1))
        game.flush()
        saved = game.onSave()
        self.assertEqual(json.loads(saved)["ring"][0], 0)
        self.assertEqual(self.check_rim(homes).getGUID(), frame.getGUID())

        # A normal save keeps the frame. An older save needs it rebuilt from
        # the starting positions, even though its crests have already moved.
        for rebuild in (False, True):
            if rebuild:
                frame.destruct()
            else:
                frame.interactable = True
            game.discardCallbacks()
            self.lua.execute(self.script)
            game.onLoad(saved)
            game.flush()
            restored = self.check_rim(homes)
            self.assertEqual(restored.getGUID() != frame.getGUID(), rebuild)
            p = self.crest(1).getPosition()
            self.assertAlmostEqual(math.dist((p.x, p.z), spot(0)), 0)

    def test_brown_can_flip_whites_public_crest_during_setup(self):
        game = self.deal()
        game.Player.Brown.seated = True
        token = self.crest(1)
        messages = []
        game.printToColor = lambda message, *_: messages.append(message)
        before = json.loads(game.onSave())
        self.assertIn("opening", before)
        for down in (True, False):
            game.rotate(token, 0, True, "Brown")
            self.assertEqual(token.is_face_down, down)
            self.assertEqual(json.loads(game.onSave())["ring"], before["ring"])
        self.assertFalse(messages)

    def test_dealt_board_allows_all_sectors_and_payments_return_to_new_sector(self):
        game = self.deal()
        game.turn(game.find("dz:setup:coin"), 15)
        token = self.crest(1)
        for index in range(18):
            x, z = spot(index + 0.25)
            token.setPosition(self.lua.table(x, 1, z))
            game.onObjectDrop("White", token)
            game.flush()
            self.assertEqual(json.loads(game.onSave())["ring"][0], index)
        marker = game.find("Storm")
        game.dropOn(marker, token)
        self.assertEqual(json.loads(game.onSave())["storm"], 17)
        p = marker.getPosition()
        self.assertGreater(math.dist(spot(17), (p.x, p.z)), 1.3 + 0.5)
        game.onObjectNumberTyped(token, "White", 1)
        target = self.crest(2).getPosition()
        token.setPosition(self.lua.table(target.x + 1.25, 1, target.z))
        game.onObjectDrop("White", token)
        game.flush()
        p = token.getPosition()
        self.assertAlmostEqual(math.dist(spot(17), (p.x, p.z)), 0)
        self.assertEqual(game.find("dz:purse:2").getQuantity(), 3)
        deliveries = [o for o in game.getObjects().values() if (o.memo or "").startswith("dz:payment:2:")]
        self.assertEqual(len(deliveries), 1)
        self.assertTrue(deliveries[0].getName().startswith("Spice from "))

    def test_a_seated_player_can_reposition_a_crest_but_off_ring_drops_return_home(self):
        self.table()
        self.move(2, color="Red")
        self.check(1, 2)
        self.move(4, color="Red")
        for radius in (0, 12, 18, 19, 32):
            self.move(6, radius)
            self.check(1, 4)

    def test_any_participant_can_return_and_flip_a_crest_beside_the_storm(self):
        self.table()
        self.game.Player.White.host = False
        self.game.Player.Orange.host = True
        self.move(3)
        self.check(1, 3)
        self.move(4, color="Orange")
        self.check(1, 4)
        self.assertTrue(self.game.canFlip(self.crest(1), "Orange"))
        self.assertTrue(self.game.canFlip(self.crest(1), "Red"))
        self.assertFalse(self.game.canFlip(self.crest(1), "Brown"))

    def test_every_phase_track_leaves_the_ring_clear_unless_a_coin_moves(self):
        self.table(2)
        for count in range(1, 12):
            with self.subTest(count=count):
                self.game.setPhases(count)
                for i in range(1, count + 1):
                    coin = self.game.find(f"dz:phase:{i}")
                    p, size = coin.getPosition(), coin.getBoundsNormalized().size
                    self.assertGreater(math.hypot(p.x, p.z) - max(size.x, size.z) / 2, 17.84)
                for index in range(18):
                    self.move(index)
                    self.check(1, index)
        x, z = spot(12)
        self.game.find("dz:phase:1").setPosition(self.lua.table(x, 0.56, z))
        self.move(12)
        self.check(1, 17)

    def test_both_swap_sites_must_be_free_and_other_crest_available(self):
        self.table()
        other = self.crest(2)
        other.setLock(True)
        self.move(1.3)
        self.check(1, 4)
        other.setLock(False)
        other.held_by_color = "Red"
        other.setPosition(self.lua.table(0, 3, 0))
        self.move(1.3)
        self.check(1, 4)
        self.assertEqual(other.getPosition().y, 3)
        other.held_by_color = None
        self.ring.home(other, self.game.play, 2)
        for sector in (1, 4):
            block = self.game.block(*spot(sector))
            self.move(1.3)
            self.check(1, 4)
            self.check(2, 1)
            block.destruct()

    def test_older_save_keeps_a_crest_already_on_the_brass_ring(self):
        self.table(start=False)
        for seat, radius in enumerate((15.44, 15.76, 16.5), 1):
            x, z = spot(seat + 7, radius)
            self.crest(seat).setPosition(self.lua.table(x, 0.6, z))
            self.crest(seat).setScale(self.lua.table(0.65, 1, 0.65))
        self.game.begin()
        for seat in range(1, 4):
            self.check(seat, seat + 7)

    def test_old_rail_and_tile_depth_upgrade_only_once(self):
        game = self.deal()
        token = self.crest(1)
        self.assertAlmostEqual(token.getCustomObject().thickness, 0.22)
        self.assertIsNone(token.reloads)
        token.data.CustomImage.CustomTile.Thickness = 0.1
        frame = game.find("dz:inlay:rim")
        frame.memo = "old revision"
        for _ in range(2):
            saved = game.onSave()
            game.discardCallbacks()
            self.lua.execute(self.script)
            game.onLoad(saved)
            game.flush()
        self.assertTrue(frame.isDestroyed())
        self.assertEqual(token.reloads, 1)
        self.assertEqual(self.crest(1).getGUID(), token.getGUID())
        self.assertAlmostEqual(token.getCustomObject().thickness, 0.22)
        self.check_rim(json.loads(game.onSave())["ring"])

    def test_crests_wait_for_a_slow_rail_even_after_the_flight_deadline(self):
        self.table()
        frame = self.game.find("dz:inlay:rim")
        original = frame.getBoundsNormalized
        frame.getBoundsNormalized = self.lua.eval("function() return {center={y=-0.5},size={y=1}} end")
        self.ring.start(self.game.play)
        self.game.flush(16 * 60)
        self.assertTrue(self.crest(1).getLock())
        self.assertFalse(self.crest(1).interactable)
        frame.getBoundsNormalized = original
        self.game.flush(4)
        self.assertFalse(self.crest(1).getLock())
        self.assertTrue(self.crest(1).interactable)

    def test_a_missing_support_cannot_trap_crests_below_the_rail(self):
        self.table()
        frame = self.game.find("dz:inlay:rim")
        frame.loading_custom = True
        self.game.Time = self.lua.table(time=0)
        self.ring.start(self.game.play)
        self.game.flush(4)
        self.assertTrue(self.crest(1).getLock())
        self.game.Time.time = 61
        self.game.flush(4)
        self.assertTrue(frame.isDestroyed())
        self.assertFalse(self.crest(1).getLock())
        self.assertTrue(self.crest(1).interactable)
        self.check(1, 4)

    def sector_lines(self, sectors):
        self.table(start=False)
        game = self.game
        game.play.sectors = self.lua.table_from(sectors, recursive=True)
        game.map.setScale(self.lua.table(32.4, 0.72, 32.8))
        game.begin()
        return [[game.map.positionToWorld(p) for p in line.points.values()]
                for line in game.map.getVectorLines().values()]

    def test_eighteen_dashed_sector_lines_and_borderless_storm(self):
        angles = [math.radians(20 * i) for i in range(18)]
        radius = 242.5 / 487.06
        lines = self.sector_lines([
            [[0.5, 0.5], [0.5 + radius * math.cos(a), 0.5 + radius * math.sin(a)]] for a in angles
        ])
        self.assertEqual(len(lines), 18)
        for angle, line in zip(angles, lines):
            self.assertEqual(len(line), 35 * 3 - 1)
            for i, p in enumerate(line):
                distance = min((i // 3) * 7 + (0, 5, 6)[i % 3], 242.5) * 30 / 487.06
                self.assertAlmostEqual(p[1], distance * math.cos(angle))
                self.assertAlmostEqual(p[3], -distance * math.sin(angle))
                if i % 3 == 2:
                    self.assertLess(p[2], 0.60)
                else:
                    self.assertGreater(p[2], 0.65)
        storm = self.game.find("dz:storm")
        self.assertFalse(storm.interactable)
        self.assertEqual(len(storm.getVectorLines()), 0)
        sector, banner = storm.data.ChildObjects[1], storm.data.ChildObjects[2]
        self.assertAlmostEqual(sector.ColorDiffuse.a, .28)
        self.assertAlmostEqual(sector.Transform.posY - .5, .664)
        self.assertEqual(sector.CustomMesh.MeshURL, static_url("/obj/storm/sector.obj"))
        self.assertEqual(banner.CustomMesh.DiffuseURL, static_url("/obj/storm/marker.png"))
        for layer in (sector, banner):
            self.assertFalse(layer.CustomMesh.CastShadows)
            self.assertEqual(layer.CustomMesh.ColliderURL, static_url("/obj/copperplate/collider.obj"))
            self.assertLess(layer.Transform.posY - .5 - 254 * layer.Transform.scaleY, 0)

        storm.setVectorLines(self.lua.table_from([{"thickness": .034}], recursive=True))
        self.game.begin(self.game.encode(self.game.play))
        self.assertEqual(self.game.find("dz:storm").getGUID(), storm.getGUID())
        self.assertEqual(len(storm.getVectorLines()), 0)
        self.assertEqual(len(self.game.map.getVectorLines()), 18)

    def test_polar_cuts_clip_dashes_without_restarting_the_pattern(self):
        def segment(start, end):
            return [[0.5 + distance / 487.06, 0.5] for distance in (start, end)]

        lines = self.sector_lines([segment(2.5, 10.25), segment(13, 16.4), segment(19.5, 20), segment(22, 22)])
        self.assertEqual([[round(p[1] * 487.06 / 30, 2) for p in line] for line in lines],
                         [[2.5, 5, 6, 7, 10.25], [14, 16.4]])


if __name__ == "__main__":
    unittest.main()
