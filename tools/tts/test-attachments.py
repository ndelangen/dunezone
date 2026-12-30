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

# Keep both downloads pending until reload, which discards their native callbacks.
DELAY = """
local spawn = spawnObjectData
function spawnObjectData(params)
    if delay[params.data.GMNotes] and params.callback_function then
        return spawn({data=params.data})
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
        game.flip(game.find("dz:swap:start"))
        game.Player.Red.seated = True
        tile = game.find("dz:setup:coin")
        opening = json.loads(game.onSave())["opening"]
        forces = next(i for i, step in enumerate(opening["steps"], 1) if step["kind"] == "forces")
        for index in range(opening["index"], len(opening["steps"])):
            if index < forces:
                self.assertLess(game.find(DECAL).getPosition().y, 0)
                self.assertFalse(game.find(DECAL).interactable)
                self.assertIn("Grey", game.find("dz:terrain:1").hidden.values())
            game.turn(tile, 15)
            self.assertEqual(json.loads(game.onSave())["opening"]["index"], index + 1)
        game.answerStorm()
        game.flush()
        loose = {o.getGMNotes() for o in game.getObjects().values()}
        self.assertLessEqual({DECAL, RELIEF}, loose)
        self.assertNotIn(RIM, loose)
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
                    coin = game.find(f"dz:phase:{i}")
                    self.assertEqual(len(attachments(coin)), 1)
                    if i != 1 + play["phaseStep"]:
                        self.assertTrue(coin.getLock())
            with self.subTest(reload=attempt, piece="loose models"):
                loose = [
                    o.getGUID() for o in game.getObjects().values()
                    if o.getGMNotes().startswith(("dz:decal:", "/obj/"))
                ]
                self.assertEqual(loose, [copy_id])


if __name__ == "__main__":
    unittest.main()
