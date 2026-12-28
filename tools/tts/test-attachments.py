"""Run python tools/tts/test-attachments.py to check saves made while models are loading."""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, responses, to_python


DECAL = "dz:decal:1:1"
RIM = DECAL + ":stroke"
RELIEF = "/obj/icon/storm_disc.obj"

# Let the rim attach first. A save keeps the two loose models but loses their callbacks.
DELAY = """
local spawn = spawnObjectData
function spawnObjectData(params)
    if delay[params.data.GMNotes] and params.callback_function then
        local object = spawn({data=params.data})
        Wait.frames(function() params.callback_function(object) end, 1000)
        return object
    end
    return spawn(params)
end
"""


def attachments(piece):
    return [part.gm_notes for part in piece.getAttachments().values()]


class AttachmentTest(unittest.TestCase):
    def test_reload_while_attaching(self):
        root = Path(__file__).resolve().parents[2]
        save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))
        lua = LuaRuntime()
        game = lua.globals()
        fixtures = responses()
        fixtures["boards/plain"]["details"][0]["decals"] = [
            dict(model="/obj/icon/balance.obj", center=[0, 0], rotation=30, size=1, outline=True)
        ]
        game.fetch = lambda key: json.dumps(fixtures.pop(key))
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        game.delay = lua.table_from({DECAL: True, RELIEF: True})
        lua.execute(TABLE + DELAY)
        for data in save["ObjectStates"]:
            game.spawnObjectData(lua.table_from(dict(data=data), recursive=True))

        def load(saved):
            game.discardCallbacks()
            lua.execute(save["LuaScript"])
            game.onLoad(saved)
            game.flush()

        picks = [dict(id=prefix * 32, seat=i, ready=True) for i, prefix in enumerate(("a", "b"), 1)]
        load(json.dumps(dict(stage="swap", count=2, rule="kiss", picks=picks)))
        game.flip(game.find("dz:swap:start"), 0)
        for _ in range(500):
            game.flush(1)
            loose = {o.getGMNotes() for o in game.getObjects().values()}
            if {DECAL, RELIEF} <= loose and RIM not in loose:
                break
        else:
            self.fail("The save never caught the decal and storm relief waiting to attach")
        hill = game.find("dz:terrain:1")
        self.assertEqual(len(hill.getVectorLines()), 1)
        self.assertEqual(attachments(hill), [RIM])
        self.assertEqual(attachments(game.find("dz:phase:2")), [])
        play = json.loads(game.onSave())
        self.assertIn("map", play)

        # A player can have the same model on the table. Recovery must leave it alone.
        visible = to_python(game.find(RELIEF).getData())
        visible["Transform"]["posY"] = 2
        copy_id = game.spawnObjectData(lua.table_from(dict(data=visible), recursive=True)).getGUID()
        game.delay = lua.table()
        for attempt in (1, 2):
            load(game.onSave())
            with self.subTest(reload=attempt, piece="terrain"):
                hill = game.find("dz:terrain:1")
                self.assertEqual(len(hill.getVectorLines()), 1)
                self.assertCountEqual(attachments(hill), [DECAL, RIM])
            with self.subTest(reload=attempt, piece="phase"):
                self.assertEqual(attachments(game.find("dz:phase:2")), [RELIEF])
                for i in range(1, len(play["phases"]) + 1):
                    self.assertEqual(len(attachments(game.find(f"dz:phase:{i}"))), 1)
            with self.subTest(reload=attempt, piece="loose models"):
                loose = [
                    o.getGUID() for o in game.getObjects().values()
                    if o.getGMNotes().startswith(("dz:decal:", "/obj/"))
                ]
                self.assertEqual(loose, [copy_id])


if __name__ == "__main__":
    unittest.main()
