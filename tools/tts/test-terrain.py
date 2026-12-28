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
