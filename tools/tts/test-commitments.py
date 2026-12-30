"""Check physical battle dials and their private readout on the wheel."""

import json
import subprocess
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, finish_setup, responses, to_python


class CommitmentTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        cls.save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))

    def deal(self, mode, *, free_strength=None, two_sided=False, configure=None):
        fixtures = responses()
        fixtures["rulesets/r"]["battleDialing"] = mode
        definition = fixtures["factions/" + "a" * 32]
        troop = definition["data"]["troops"][0]
        art = definition["troops"][0]
        front = dict(troop["faces"][0], strength=0.5, supportCost=1)
        if free_strength is not None:
            front.update(strength=free_strength, supportCost=0)
        troop.update(count=8, faces=[front])
        if two_sided:
            troop["hasBack"] = True
            troop["faces"].append(dict(front, side="back", name="Élite\n[Guard]\t<>\x7f", strength=0.5, supportCost=1))
            art["back"] = art["front"]
            # A different group with the same name still owns a separate supply.
            definition["data"]["troops"].append(dict(troop, troopId="u", count=2, hasBack=False, faces=[front]))
            definition["troops"].append(dict(art, troopId="u"))
        if configure:
            configure(definition)

        lua = self.lua = LuaRuntime()
        game = self.game = lua.globals()
        game.fetch = lambda key: json.dumps(fixtures[key])
        game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        game.encode = lambda value: json.dumps(to_python(value))
        lua.execute(TABLE)
        for data in self.save["ObjectStates"]:
            game.spawnObjectData(lua.table_from(dict(data=data), recursive=True))
        picks = [dict(id=letter * 32, seat=i, ready=False) for i, letter in enumerate("ab", 1)]
        self.load(dict(stage="swap", count=2, rule="kiss", picks=picks))
        game.Player.Red.seated = True
        game.Player.Red.steam_id = "guest"
        game.onPlayerChangeColor("Red")
        game.flip(game.find("dz:swap:crest:1"))
        game.rotate(game.find("dz:swap:crest:2"), 0, True, "Red")
        finish_setup(game)
        self.discs = {
            int(o.getGMNotes().split(":")[-1]): o for o in game.getObjects().values()
            if o.getGMNotes().startswith("dz:dial:White:")
        }
        self.private, self.public = [], []
        game.printToColor = lambda text, color: self.private.append((text, color))
        game.printToAll = lambda text, *args: self.public.append(text)

    def load(self, saved):
        self.lua.execute(self.save["LuaScript"])
        self.game.onLoad(json.dumps(saved))
        self.game.flush()

    def state(self):
        return json.loads(self.game.onSave())

    def dial(self):
        return self.state()["wheels"]["White"]

    def number(self, index, value):
        self.assertTrue(self.game.onObjectNumberTyped(self.discs[index], "White", value))

    def check_mounts(self):
        mounts = [o for o in self.game.getObjects().values() if o.getGMNotes().startswith("dz:mount:White:")]
        dials = [self.discs[i] for i in sorted(self.discs) if i]
        if 0 in self.discs:
            dials.append(self.discs[0])
        self.assertEqual(len(mounts), (len(dials) + 2) // 3)
        for column, mount in enumerate(sorted(mounts, key=lambda o: o.getGMNotes()), 1):
            self.assertEqual(mount.getGMNotes(), f"dz:mount:White:{column}")
            self.assertTrue(mount.getLock())
            self.assertFalse(mount.interactable)
            self.assertIn("Red", mount.hidden.values())
            self.assertNotIn("White", mount.hidden.values())
            group = dials[3 * (column - 1):3 * column]
            self.assertIn(f"/mount-{len(group)}.obj", mount.data.CustomMesh.MeshURL)
            start, end = group[0].getPosition(), group[-1].getPosition()
            self.assertAlmostEqual(mount.getPosition().x, start.x)
            self.assertAlmostEqual(mount.getPosition().z, (start.z + end.z) / 2)

    def test_supply_limit_skips_a_group_but_keeps_a_later_single(self):
        def supply(definition):
            troop, art = definition["data"]["troops"][0], definition["troops"][0]
            troop["count"] = 499
            paid = dict(troop["faces"][0], strength=0.5, supportCost=1)
            definition["data"]["troops"].extend([
                dict(troop, troopId="pair", count=2, faces=[paid]),
                dict(troop, troopId="single", count=1),
            ])
            definition["troops"].extend([dict(art, troopId="pair"), dict(art, troopId="single")])

        self.deal("advanced", free_strength=1, configure=supply)
        self.assertEqual(self.game.find("dz:troop:1:1").getQuantity(), 499)
        tags = {o.getGMNotes() for o in self.game.getObjects().values()}
        self.assertNotIn("dz:troop:1:2", tags)
        self.assertIn("dz:troop:1:3", tags)
        self.assertEqual(set(self.discs), {1, 2})
        faces = self.state()["dials"]["White"]["faces"]
        self.assertEqual([(f["troop"], f["limit"]) for f in faces], [(1, 499), (3, 1)])
        self.number(2, 1)
        self.number(2, 2)
        self.assertEqual(self.dial()["counts"], [0, 1])

    def test_missing_back_and_zero_count_leave_only_a_manual_wheel(self):
        def unavailable(definition):
            del definition["troops"][0]["back"]
            definition["data"]["troops"][1]["count"] = 0

        self.deal("advanced", two_sided=True, configure=unavailable)
        self.assertFalse(self.discs)
        self.check_mounts()
        self.assertNotIn("White", self.state()["dials"])
        wheel = self.game.find("dz:wheel:White:advanced")
        self.game.onObjectNumberTyped(wheel, "White", 5)
        self.assertEqual(self.dial()["value"], 5)

    def test_faces_share_supply_after_reload(self):
        self.deal("advanced", two_sided=True)
        self.number(1, 6)
        self.number(2, 2)
        self.number(3, 2)
        self.number(0, 3)
        self.load(self.state())
        before = self.dial()
        self.assertEqual(before["counts"], [6, 2, 2])
        self.private.clear()
        self.public.clear()
        self.number(2, 3)
        self.game.turn(self.discs[1], 15)
        self.number(3, 3)
        self.assertEqual(self.dial(), before)
        self.assertFalse(self.public)
        self.assertEqual(len(self.private), 3)
        for (text, owner), limit in zip(self.private, [2, 6, 2]):
            self.assertEqual(owner, "White")
            self.assertIn(str(limit), text)
            self.assertIn("wheel", text)
        self.assertIn("Both faces", self.private[0][0])
        self.assertNotIn("Both faces", self.private[2][0])
        self.number(1, 5)
        self.number(2, 3)
        self.assertEqual(self.dial()["counts"], [5, 3, 2])
        wheel = self.game.find("dz:wheel:White:advanced")
        self.game.onObjectNumberTyped(wheel, "White", 12)
        self.assertEqual(self.dial()["value"], 12)

    def test_back_name_matches_disc_and_summary(self):
        self.deal("basic", two_sided=True)
        self.number(2, 4)
        wheel = self.game.find("dz:wheel:White:basic")
        wheel.setPosition(self.lua.table(0, 0.9, 0))
        self.game.flip(wheel)
        text = self.public[-1]
        self.assertEqual(self.discs[2].data.Nickname, "Élite Guard (back)")
        self.assertIn("4 Élite Guard (back)", text)
        self.assertNotRegex(text, r"[\x00-\x1f\x7f<>\[\]]")

    def test_free_only_gf92_keeps_the_bonus(self):
        self.deal("gf92", free_strength=1)
        self.assertNotIn(0, self.discs)
        self.number(1, 8)
        dial = self.dial()
        self.assertEqual((dial["spice"], dial["bonus"], dial["value"]), (0, 3, 11))

    def test_mixed_cost_gf92_still_has_a_spice_disc(self):
        self.deal("gf92", free_strength=0.5, two_sided=True,
                  configure=lambda item: item["data"]["rules"].update(spiceCount=4))
        self.number(2, 4)
        self.number(0, 4)
        self.assertEqual(self.dial()["value"], 6)
        self.number(2, 0)
        self.number(1, 4)
        self.assertEqual((self.dial()["value"], self.dial()["spice"]), (6, 0))

    def test_plain_free_troops_clear_on_flip(self):
        self.deal("advanced", free_strength=1)
        self.assertNotIn(0, self.discs)
        self.assertNotIn("spice", self.discs[1].data.Description)
        self.number(1, 3)
        self.game.flip(self.discs[1])
        self.assertEqual(self.dial()["counts"], [0])

    def test_free_fixed_face_clears_while_paid_back_chooses_support(self):
        self.deal("advanced", free_strength=1, two_sided=True)
        self.assertIn("Flip to clear", self.discs[1].data.Description)
        self.assertIn("Flip to support", self.discs[2].data.Description)
        self.number(1, 3)
        self.number(2, 2)
        self.game.flip(self.discs[2])
        wheel = self.game.find("dz:wheel:White:advanced")
        for value in ("3", "1/2"):
            self.assertIn(f">{value}<", wheel.xml)
        self.assertFalse(any(disc.xml for disc in self.discs.values()))
        self.game.flip(self.discs[1])
        self.assertEqual(self.dial()["counts"], [0, 2, 0])
        self.assertEqual(self.dial()["spice"], 1)
        self.number(1, 1)
        wheel.setPosition(self.lua.table(0, 0.9, 0))
        self.game.flip(wheel)
        self.assertIn("1 Guard   /   2 Élite Guard (back) (1 supported)", self.public[-1])

    def test_only_the_wheel_shows_the_private_troop_and_spice_counts(self):
        self.deal("advanced")
        self.check_mounts()
        for disc in self.discs.values():
            self.assertIn("Click or press E", disc.data.Description)
            self.assertIn("Q ", disc.data.Description)
            self.assertNotIn("Drop", disc.data.Description)
            self.assertFalse(disc.xml)
            self.assertEqual(len(disc.getVectorLines()), 0)
        self.number(1, 5)
        self.number(0, 3)
        wheel = self.game.find("dz:wheel:White:advanced")
        labels = ET.fromstring(f"<root>{wheel.xml}</root>")
        values = {label.text for label in labels.findall("Text")}
        self.assertLessEqual({"3", "3/5"}, values)
        self.assertNotIn("5", values)
        for label in labels:
            self.assertEqual(label.attrib["visibility"], "White")
            self.assertEqual(label.get("raycastTarget"), "false")
        self.assertFalse(any(disc.xml for disc in self.discs.values()))
        self.game.onPlayerDisconnect(self.game.Player.White)
        self.assertFalse(wheel.xml)

    def test_knobs_wrap_left_and_each_column_faces_its_player(self):
        self.deal("advanced", two_sided=True)
        self.check_mounts()
        station, scale, point = self.lua.execute(self.save["LuaScript"] + """
            return Tabletop.station, Tabletop.scale(2), Forces.position
        """)
        # Three troop faces fill the first column. Spice sits in the middle of the second.
        for i, x, z in [(1, 4.70, -.924), (2, 4.70, -1.8), (3, 4.70, -2.676), (0, 3.698, -1.8)]:
            p = station(2, 1, x, z)
            pos = self.discs[i].getPosition()
            self.assertAlmostEqual(pos.x, p.x)
            self.assertAlmostEqual(pos.z, p.z)
            self.assertEqual(self.discs[i].getRotation().y, 180)
            self.assertAlmostEqual(self.discs[i].getScale().x, .30 * scale)
        for n in range(1, 20):
            for i in range(1, n + 1):
                x, z, width = point(i, n, 2)
                self.assertGreater(z - width / 2, -3.85)
                self.assertLess(z + width / 2, .70)
                self.assertLess(x + .75 * width, 7.35 - 2.04)
                self.assertLessEqual(width, .60)
                if (i - 1) % 3:
                    prior_x, prior_z, _ = point(i - 1, n, 2)
                    self.assertAlmostEqual(x, prior_x)
                    self.assertAlmostEqual(prior_z - z, 1.46 * width)
                if i > 3:
                    prior_x, _, prior_width = point(i - 3, n, 2)
                    self.assertLess(x + width / 2, prior_x - prior_width / 2)
                    self.assertAlmostEqual(prior_x - x, 1.67 * width)
                    self.assertLess(x + .75 * width, prior_x - .75 * prior_width)

    def test_wheel_shows_four_groups_and_compacts_a_fifth(self):
        def extra(definition):
            for name in ("fourth", "fifth"):
                definition["data"]["troops"].append(dict(definition["data"]["troops"][1], troopId=name))
                definition["troops"].append(dict(definition["troops"][1], troopId=name))

        self.deal("advanced", two_sided=True, configure=extra)
        self.check_mounts()
        wheel = self.game.find("dz:wheel:White:advanced")
        for i, count in enumerate([2, 3, 1, 2], 1):
            self.number(i, count)
        self.game.flip(self.discs[1])
        labels = ET.fromstring(f"<root>{wheel.xml}</root>")
        self.assertEqual(len(labels.findall("Image")), 4)
        self.assertEqual([o.text for o in labels.findall("Text") if "/" in o.text],
                         ["1/2", "0/3", "0/1", "0/2"])
        self.assertTrue(all(o.get("visibility") == "White" for o in labels))
        self.assertFalse(any(disc.xml for disc in self.discs.values()))
        self.number(5, 2)
        self.assertIn(">10 troops<", wheel.xml)
        self.assertNotIn("<Image", wheel.xml)
        self.assertFalse(any(disc.xml for disc in self.discs.values()))
        self.number(5, 0)
        self.assertIn(">1/2<", wheel.xml)
        self.assertNotIn("10 troops", wheel.xml)

    def test_free_troops_can_still_choose_support(self):
        self.deal("advanced", free_strength=0.5)
        self.assertNotIn(0, self.discs)
        self.number(1, 2)
        self.assertEqual(self.dial()["supported"], [2])
        self.game.flip(self.discs[1])
        self.assertEqual(self.dial()["supported"], [0])
        self.number(1, 0)
        self.number(1, 2)
        self.assertEqual(self.dial()["supported"], [2])

    def test_old_saves_keep_their_controls(self):
        self.deal("advanced")
        saved = self.state()
        binding = saved["dials"]["White"]
        binding.pop("canSupport")
        binding.pop("spiceDisc")
        binding["faces"][0].pop("troop")
        binding["faces"][0].pop("limit")
        self.discs[0].setDescription("Drop on your wheel")
        self.discs[0].UI.setXml("<Text>3</Text>")
        self.discs[0].setVectorLines(self.lua.table(self.lua.table(), self.lua.table()))
        self.load(saved)
        self.check_mounts()
        self.assertIn("Click or press E", self.discs[0].data.Description)
        self.assertFalse(self.discs[0].xml)
        self.assertEqual(len(self.discs[0].getVectorLines()), 0)
        self.number(1, 12)
        self.game.flip(self.discs[1])
        self.assertEqual(self.dial()["supported"], [1])
        self.game.flip(self.discs[0])
        self.assertFalse(self.dial()["manual"])


if __name__ == "__main__":
    unittest.main()
