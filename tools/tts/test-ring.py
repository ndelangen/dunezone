"""Move physical faction crests and follow their storm order in the compiled save."""

import json
import math
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, responses, to_python


FIXTURE = """
function setTable(n)
    seats = {}
    play = {count=n, storm=5, sectors={}, roster={}}
    for seat=1,n do
        seats[seat] = available[seat]
        play.roster[seat] = available[seat]
        Player[seats[seat]].seated = true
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
function block(x,z)
    return spawnObjectData({data={Name="Custom_Tile", Locked=true, GMNotes="dz:spice",
        Transform={posX=x,posY=0.6,posZ=z,scaleX=0.4,scaleZ=0.4}}})
end
return Ring, Storm
"""


def spot(index, radius=15.76):
    a = math.radians(20 * index + 10)
    return radius * math.cos(a), -radius * math.sin(a)


class CrestRing(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))
        cls.script = save["LuaScript"] + FIXTURE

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

    def move(self, sector, radius=15.76, seat=1, color="White"):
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
        return p

    def test_spacing_and_storm_clearance_at_every_table_size(self):
        for n in range(2, 17):
            self.table(n)
            assigned = sorted(to_python(self.game.play.ring))
            self.assertEqual(len(set(assigned)), n)
            gaps = [b - a for a, b in zip(assigned, assigned[1:] + [assigned[0] + 18])]
            self.assertLessEqual(max(gaps) - min(gaps), 1)
            for seat in range(1, n + 1):
                sector = self.game.play.ring[seat]
                p = self.check(seat, sector)
                self.assertGreater(15.76 - p.getScale().x, 15.07)
                self.assertLess(15.76 + p.getScale().x, 16.45)
                self.game.play.storm = sector
                self.storm.start(self.game.map, self.game.play)
                marker = self.game.find("Storm").getPosition()
                self.assertGreater(math.dist(spot(sector), (marker.x, marker.z)), p.getScale().x + 0.5)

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

    def test_dealt_board_allows_all_sectors_and_payments_return_to_new_sector(self):
        self.runtime()
        game = self.game
        # Start a regular game to exercise the other drop handlers and nearby deck trays.
        fixtures = responses()
        game.fetch = lambda key: json.dumps(fixtures[key])
        game.onLoad(json.dumps(dict(stage="draft", count=2, rule="kiss")))
        game.flush()
        game.flip(game.find("dz:draft:start"))
        for seat in (1, 2):
            game.flip(game.find(f"dz:swap:crest:{seat}"))
        game.flip(game.find("dz:swap:start"))
        token = self.crest(1)
        for index in range(18):
            x, z = spot(index + 0.25)
            token.setPosition(self.lua.table(x, 1, z))
            game.onObjectDrop("White", token)
            game.flush()
            self.assertEqual(json.loads(game.onSave())["ring"][0], index)
        game.onObjectNumberTyped(token, "White", 1)
        game.dropOn(token, self.crest(2))
        p = token.getPosition()
        self.assertAlmostEqual(math.dist(spot(17), (p.x, p.z)), 0)
        self.assertEqual(game.find("dz:purse:2").getQuantity(), 4)

    def test_other_player_and_off_ring_drops_return_home(self):
        self.table()
        self.move(2, color="Red")
        self.check(1, 4)
        for radius in (0, 12, 19, 32):
            self.move(6, radius)
            self.check(1, 4)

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
        x, z = spot(8, 15.44)
        self.crest(1).setPosition(self.lua.table(x, 0.6, z))
        self.game.begin()
        self.check(1, 8)
        self.check(2, 1)


if __name__ == "__main__":
    unittest.main()
