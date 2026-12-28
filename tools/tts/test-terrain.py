"""Check the board sweep and saves made while the territories are still landing."""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, responses, to_python


# Keep the TTS frame counter and the animation clock in sync.
CLOCK = """
Time = setmetatable({}, {__index=function() return now/60 end})
"""


class TerrainTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))
        cls.script = save["LuaScript"] + "\nterrain = Terrain"

    def setUp(self):
        self.lua = LuaRuntime()
        self.game = game = self.lua.globals()
        game.decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        self.lua.execute(TABLE + CLOCK)
        self.lua.execute(self.script)
        board = self.lua.table_from(responses()["boards/plain"], recursive=True)
        parts = game.terrain.plan(board, None)
        self.play = self.lua.table(details=board.details, queue=parts)
        self.pieces = []
        self.spawn()

    def spawn(self):
        data = self.lua.eval("table.remove")(self.play.queue, 1)
        piece = self.game.spawnObjectData(self.lua.table(data=data))
        piece.setColorTint = lambda value: setattr(piece, "tint", value)
        self.pieces.append(piece)
        self.game.terrain.paint(piece, self.play)

    def home(self):
        for index, piece in enumerate(self.pieces, 1):
            t = piece.data.Transform
            self.assertEqual((t.posX, t.posZ, t.rotY, t.rotZ), (0 if index == 1 else 6, 0, 0, 0))
            self.assertEqual(t.posY, 0.604 if index == 1 else 0.600)
            self.assertEqual(to_python(piece.tint), to_python(piece.data.ColorDiffuse))
            self.assertIsNone(self.play.details[index].landing)
            self.assertEqual(len(piece.lines), 1)

    def test_sweep(self):
        self.spawn()
        first, last = self.pieces
        self.game.flush(15)
        self.assertGreater(first.getPosition().y, 0.7)
        self.assertLess(last.getPosition().y, 0.5)
        self.game.flush(46)
        self.assertEqual(first.getPosition().y, 0.604)
        self.assertGreater(last.getPosition().y, 0.7)
        self.game.flush(31)
        self.home()

    def test_stronghold_band_has_round_ends_and_sand_borders_cover_sector_dashes(self):
        self.spawn()
        self.game.terrain.finish(self.play)
        piece = self.pieces[1]
        # A previous save drew one wide miter through all the corners.
        path = [[-0.2227, 1.2794], [-1.2435, 0.9945], [-0.8722, -1.1112]]
        self.play.details[2].band = self.lua.table_from(
            dict(tracks=[path], color="#67371C"), recursive=True)
        piece.memo = ""
        self.game.terrain.paint(piece, self.play)
        first, second, outline = to_python(piece.lines)
        self.assertEqual(len(first["points"]), 2)
        self.assertEqual(len(second["points"]), 2)
        self.assertEqual(first["points"][1], second["points"][0])
        self.assertGreater(piece.getPosition().y + outline["points"][0][1], 0.660)
        self.game.terrain.paint(piece, self.play)
        self.assertEqual(len(piece.lines), 3)

    def test_city_uses_one_scale_for_the_outline_and_ink_across_reloads(self):
        self.game.terrain.finish(self.play)
        tile = self.pieces[0]
        self.lua.execute("""
            local add = find("dz:terrain:1").addAttachment
            mounted = {}
            find("dz:terrain:1").addAttachment = function(part)
                mounted[part.getGMNotes()] = part.getData()
                add(part)
            end
        """)
        detail = self.play.details[1]
        detail.band = self.lua.table_from(
            dict(tracks=[[[1.0437, 1.3842], [0.2356, 1.5425], [-0.2227, 1.2794], [-1.2435, 0.9945]]],
                 color="#67371C"), recursive=True)
        detail.decals = self.lua.table_from([
            dict(model="/obj/icon/city.obj", center=[0.0366, 0.8048], rotation=0, size=1.2958, outline=True)
        ], recursive=True)
        for tag in ("dz:decal:1:1:rim", "dz:decal:1:1"):
            tile.addAttachment(self.game.spawnObjectData(self.lua.table_from(
                dict(data=dict(GMNotes=tag, CustomMesh=dict(MeshURL="old"))), recursive=True)))
        self.game.terrain.paint(tile, self.play)
        self.game.flush()
        self.assertEqual(len(tile.getAttachments()), 2)
        ink = self.game.mounted["dz:decal:1:1:fit"]
        edge = self.game.mounted["dz:decal:1:1:stroke"]
        self.assertIn("/obj/outline/icon-city.obj", edge.CustomMesh.MeshURL)
        self.assertIn("/obj/icon/city.obj", ink.CustomMesh.MeshURL)
        for prop in ("scaleX", "scaleZ", "posX", "posZ", "rotY"):
            self.assertEqual(ink.Transform[prop], edge.Transform[prop])
        self.assertGreater(ink.Transform.scaleX, 0.011)
        self.assertLess(ink.Transform.scaleX, 0.0126)
        self.assertGreater(ink.Transform.posY + 10 * ink.Transform.scaleY,
                           edge.Transform.posY + 10 * edge.Transform.scaleY)
        self.game.mounted = self.lua.table()
        self.game.terrain.paint(tile, self.play)
        self.game.flush()
        self.assertEqual(list(self.game.mounted.keys()), [])
        self.assertEqual(len(tile.getAttachments()), 2)

    def test_homebrew_symbol_on_the_inset_cannot_cover_the_line(self):
        self.game.terrain.finish(self.play)
        tile = self.pieces[0]
        detail = self.play.details[1]
        detail.band = self.lua.table_from(dict(tracks=[[[-2, 0], [2, 0]]], color="#67371C"), recursive=True)
        detail.decals = self.lua.table_from([
            dict(model="/obj/icon/city.obj", center=[0, 0], rotation=60, size=1, outline=True),
            dict(model="/obj/icon/city.obj", center=[0, 1], rotation=60, size=1, outline=False)
        ], recursive=True)
        self.game.terrain.paint(tile, self.play)
        self.game.flush()
        self.assertEqual([x.gm_notes for x in tile.getAttachments().values()], ["dz:decal:1:2"])

    def test_resume(self):
        # Save once with one territory flying and one still queued, then
        # reopen the completed table. Neither load should start a new sweep.
        for frame in (15, 60):
            self.game.flush(frame)
            self.play = self.game.decode(self.game.encode(self.play))
            self.game.discardCallbacks()
            self.lua.execute(self.script)
            for piece in self.pieces:
                self.game.terrain.paint(piece, self.play)
            if self.play.queue[1]:
                self.spawn()
            self.home()

    def test_slow_download(self):
        self.game.flush(120)
        self.spawn()
        self.home()

    def test_fast_deal(self):
        self.spawn()
        self.game.flush(6)
        self.game.terrain.finish(self.play)
        self.home()
        self.game.flush(95)
        self.home()


if __name__ == "__main__":
    unittest.main()
