"""Exercise successive predictions on the same faction mat in the compiled save."""

import json
import math
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, responses, to_python


class PredictionTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        cls.save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))

    def deal(self, count, leaders, paired=False):
        fixtures = responses()
        rows = fixtures["rulesets/r"]["factions"]
        rows[2:] = []
        for letter in "efghijklmnopqr"[:count-2]:
            row = dict(rows[1], id=letter * 32, name=letter, slug=letter, familyId=letter)
            rows.append(row)
            fixtures["factions/" + row["id"]] = fixtures["factions/" + rows[1]["id"]]
        # Rotate the predicting chair as well as changing the size of the table.
        rows[0], rows[-1] = rows[-1], rows[0]
        faction = fixtures["factions/" + rows[-1]["id"]]
        faction["prediction"] = "/published/cards/test/prediction.jpg"
        back = "/published/cards/test/back.jpg"
        faction["cardbacks"] = dict(prediction=back, traitor=back)
        names = [str(i) for i in range(leaders)]
        faction["data"]["leaders"] = [dict(memberId=name, name=name) for name in names]
        for kind in ("leaders", "traitors"):
            faction[kind] = [dict(memberId=name, front=f"/published/{kind}/test/{name}.jpg") for name in names]
        forecast = faction["data"]["extraPhases"][0]
        faction["data"]["extraPhases"] = [dict(forecast, id="first", before="traitors"), forecast]
        if paired:
            faction["emblemObj"] = "/obj/emblem/bene-gesserit.obj"
            other = fixtures["factions/" + rows[0]["id"]]
            other["emblemObj"] = "/obj/emblem/atreides.obj"
            other["prediction"], other["cardbacks"] = faction["prediction"], faction["cardbacks"]
            other["data"]["extraPhases"] = [dict(forecast, id="first", before="traitors"),
                                            dict(forecast, id="manual", type="instruction")]

        lua = LuaRuntime()
        game = lua.globals()
        game.fetch = lambda key: json.dumps(fixtures[key])
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        lua.execute(TABLE)
        for data in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from(dict(data=data), recursive=True))
        lua.execute(self.save["LuaScript"])
        picks = [dict(id=row["id"], seat=i, ready=True) for i, row in enumerate(rows, 1)]
        game.onLoad(json.dumps(dict(stage="swap", count=count, rule="kiss", picks=picks)))
        game.flush()
        game.flip(game.find("dz:swap:start"))
        return game

    def test_prediction_medallions_follow_the_declaring_seat_after_reload(self):
        game = self.deal(2, 5, paired=True)
        emblems = {1: "/obj/emblem/atreides.obj", 2: "/obj/emblem/bene-gesserit.obj"}
        saved = json.loads(game.onSave())
        steps = saved["opening"]["steps"]
        self.assertEqual([s.get("id") for s in steps[:2]], ["first", "first"])
        def face(tag):
            attachments = game.find(tag).getAttachments()
            self.assertEqual(len(attachments), 1)
            return attachments[1].gm_notes
        for i, step in enumerate(steps, 1):
            if step["kind"] == "prediction":
                self.assertEqual(face(f"dz:phase:{i}"), emblems[step["seat"]])
                step["symbol"] = "/vector/icon/mentat.svg"
            if step["kind"] == "instruction":
                self.assertEqual(face(f"dz:phase:{i}"), "/obj/icon/mentat.obj")
        self.assertEqual(face("dz:setup:coin"), emblems[steps[0]["seat"]])
        saved["inlays"].reverse()
        game.onLoad(json.dumps(saved))
        game.flush()
        for i, step in enumerate(steps[:2]):
            self.assertEqual(face("dz:setup:coin"), emblems[step["seat"]])
            self.assertEqual(face(f"dz:phase:{i+1}"), emblems[step["seat"]])
            game.turn(game.find("dz:setup:coin"), 15)

    def test_slow_mesh_cannot_cover_the_next_predictor(self):
        lua = LuaRuntime()
        lua.globals().decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        lua.execute(TABLE)
        lua.execute(self.save["LuaScript"] + """
            local coin = spawnObjectData({data={Name="backgammon_piece_white",Transform={posX=0,posY=1,posZ=1}}})
            Phase.style(coin, {symbol="/obj/emblem/atreides.obj", before="traitors"})
            Phase.style(coin, {symbol="/obj/emblem/bene-gesserit.obj", before="traitors"})
            flush()
            local faces = coin.getAttachments()
            assert(#faces == 1 and faces[1].gm_notes == "/obj/emblem/bene-gesserit.obj")
        """)

    def test_first_seal_clears_the_second_prediction(self):
        for count, leaders in ((2, 5), (6, 6), (16, 8)):
            with self.subTest(count=count, leaders=leaders):
                game = self.deal(count, leaders)
                owner = json.loads(game.onSave())["seats"][-1]
                coin = game.find("dz:setup:coin")
                game.rotate(game.find("dz:prediction:1:turn"), 0, True, owner)
                seal = game.find("dz:prediction:1:seal")
                game.flip(coin)
                # Skip the combined traitor step. This fixture has no treachery deal.
                game.turn(coin, 15)
                turn = game.find("dz:prediction:2:turn")
                zone = next(o for o in game.getObjects().values()
                            if o.getGMNotes() == "dz:private" and o.data.FogColor == owner)
                center, p = zone.getPosition(), seal.getPosition()
                angle = math.radians(zone.getRotation().y)

                def offset(origin):
                    dx, dz = p.x - origin.x, p.z - origin.z
                    return (abs(dx * math.cos(angle) - dz * math.sin(angle)),
                            abs(dx * math.sin(angle) + dz * math.cos(angle)))

                half = seal.getScale()
                x, z = offset(center)
                self.assertLess(x + half.x, zone.getScale().x / 2)
                self.assertLess(z + half.z, zone.getScale().z / 2)
                case = game.find("More decks and tokens")
                self.assertTrue(any(deck.GMNotes == "dz:traitors" for deck in case.data.ContainedObjects.values()))
                self.assertFalse(any(piece.getGMNotes() == "dz:traitors" for piece in game.getObjects().values()))
                # The seal is a rectangle. Check the nearest edge or corner against each disc.
                for piece in (turn, game.find("dz:prediction:2:faction"), game.find(f"dz:rulebook:{count}"),
                              game.find(f"dz:dial:{owner}:0")):
                    x, z = offset(piece.getPosition())
                    clearance = math.hypot(max(0, x - half.x), max(0, z - half.z))
                    self.assertGreater(clearance, piece.getScale().x, piece.getGMNotes())
                game.onObjectNumberTyped(turn, owner, 9)
                game.rotate(turn, 0, True, owner)
                self.assertFalse(seal.isDestroyed())
                self.assertTrue(game.find("dz:prediction:2:seal"))
                rows = json.loads(game.onSave())["predictions"]["rows"]
                self.assertEqual([row["turn"] for row in rows if row["sealed"]], [1, 9])


if __name__ == "__main__":
    unittest.main()
