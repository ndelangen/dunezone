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

    def deal(self, count, leaders):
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

    def test_first_seal_clears_the_second_prediction(self):
        for count, leaders in ((2, 5), (6, 6), (16, 8)):
            with self.subTest(count=count, leaders=leaders):
                game = self.deal(count, leaders)
                owner = json.loads(game.onSave())["seats"][-1]
                coin = game.find("dz:setup:coin")
                game.rotate(game.find("dz:prediction:1:turn"), 0, True, owner)
                seal = game.find("dz:prediction:1:seal")
                game.flip(coin)
                # The host skips dealing and collecting the traitor cards.
                game.turn(coin, 15)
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
                deck = game.find("dz:traitors")
                self.assertGreater(offset(deck.getPosition())[1], half.z + 1.75 * deck.getScale().z)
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
