"""Check the revival checklist, crest actions and progress across reloads."""

import json
import math
import unittest
from importlib import import_module

from test import to_python


revival = import_module("test-revival")


class RevivalChecklistTest(revival.RevivalTable):
    def test_manual_mark_and_pass_can_be_corrected_without_moving_troops(self):
        g = self.start("0 troops")
        crest = g.find("dz:order:1")
        self.take()
        crest.menu["Mark as revived"]("White")
        self.assert_status("Taken")
        undo = g.find("dz:revival:coin").menu["Undo revival mark (White)"]
        undo("Grey")
        self.assert_status("Taken")
        undo("Red")
        self.assert_status("Pending")
        crest.menu["Pass"]("White")
        self.assert_status("Passed")
        self.reload()
        self.assert_status("Passed")
        g.find("dz:revival:coin").menu["Undo pass (White)"]("White")
        self.assert_status("Pending")
        self.assertEqual(self.quantity(), 2)

    def test_any_participant_can_pass_or_mark_for_another_faction(self):
        g = self.start(count=3)
        red = g.find("dz:order:2")
        red.menu["Pass"]("Grey")
        red.menu["Mark as revived"]("Grey")
        self.assert_status("Pending", 2)
        red.menu["Pass"]("Orange")
        self.assert_status("Passed", 2)
        self.assert_status("Pending", 3)
        g.find("dz:revival:coin").menu["Undo pass (Red)"]("White")
        self.assert_status("Pending", 2)
        self.take("Grey")
        g.Player.Red.seated = False
        self.take("Red")
        self.assertEqual(self.quantity(2), 2)
        red.menu["Mark as revived"]("Red")
        self.assert_status("Pending", 2)
        red.menu["Mark as revived"]("Orange")
        self.assert_status("Taken", 2)
        self.assertEqual(self.quantity(2), 2)
        self.assertEqual(self.quantity(), 2)

    def test_locked_crest_ignores_turn_flip_and_number_inputs(self):
        g = self.start()
        crest = g.find("dz:order:1")
        initial = crest.getRotation()
        for action in (lambda: g.turn(crest, 15), lambda: g.flip(crest),
                       lambda: g.onObjectNumberTyped(crest, "White", 2)):
            action()
            g.flush()
            self.assert_status("Pending")
            self.assertEqual(self.quantity(), 2)
            self.assertEqual(len(g.play.turns.done), 0)
            self.assertEqual((crest.getRotation().y, crest.getRotation().z), (initial.y, initial.z))
        self.assertTrue(crest.data.Description)
        self.assertEqual(g.pendingSeats(), "1,2")

    def test_reload_removes_the_old_underlay_and_seats_locked_crests_on_the_felt(self):
        g = self.start()
        token = g.find("dz:order:1")
        self.assertEqual(len(token.getVectorLines()), 0)
        token.setVectorLines(self.lua.table_from([
            dict(loop=True, thickness=0.135, points=[{} for _ in range(48)]),
            dict(loop=False, thickness=0.02, points=[{}, {}]),
        ], recursive=True))
        token.setPosition(self.lua.table(0, 0.58, 20.36))
        self.reload()
        self.assertEqual(len(token.getVectorLines()), 1)
        self.assertAlmostEqual(token.getVectorLines()[1].thickness, 0.02)
        self.assertAlmostEqual(token.getPosition().y, 0.5)

    def test_old_crest_callbacks_cannot_mark_a_replacement_or_a_later_revival(self):
        g = self.start()
        crest = g.find("dz:order:1")
        mark = crest.menu["Mark as revived"]
        crest.destruct()
        g.flush()
        mark("White")
        self.assert_status("Pending")
        crest = g.find("dz:order:1")
        old_pass = crest.menu["Pass"]
        g.step(2)
        old_pass("White")
        self.assertIsNone(g.play.revival.claims["1"])
        g.step(4)
        self.assertEqual(g.find("dz:order:1").getGUID(), crest.getGUID())
        old_pass("White")
        self.assert_status("Pending")
        crest.menu["Pass"]("White")
        self.assert_status("Passed")

    def test_title_counts_factions_still_to_revive_after_undo_and_reload(self):
        g = self.start(count=5)

        def title():
            label = g.find("dz:phase:title")
            p = label.getPosition()
            self.assertEqual((p.x, p.y, p.z), (0, 0.56, 20.36))
            return label.data.Text.Text

        self.assertEqual(title(), "Turn 1 / Revival (5 not ready)")
        g.find("dz:order:1").menu["Pass"]("White")
        self.assertEqual(title(), "Turn 1 / Revival (4 not ready)")
        g.find("dz:revival:coin").menu["Undo pass (White)"]("White")
        self.assertEqual(title(), "Turn 1 / Revival (5 not ready)")
        self.take()
        g.find("dz:phase:title").setPosition(self.lua.table(0, 0.56, 21.64))
        self.reload()
        self.assertEqual(title(), "Turn 1 / Revival (4 not ready)")
        for seat in range(2, 5):
            g.find(f"dz:order:{seat}").menu["Mark as revived"](g.play.order[seat].name)
            self.assertEqual(title(), f"Turn 1 / Revival ({5 - seat} not ready)")
        g.find("dz:order:5").menu["Mark as revived"](g.play.order[5].name)
        self.assertEqual(title(), "Turn 1 / Revival (all ready)")
        self.reload()
        self.assertEqual(title(), "Turn 1 / Revival (all ready)")
        for step, name in ((2, "Battle"), (0, "Custom")):
            g.step(step)
            self.assertTrue(title().endswith(name))
            self.assertNotIn("not ready", title())

    def test_remaining_crests_recenter_and_return_to_the_normal_order(self):
        g = self.start(count=3)
        white, red, orange = [g.find(f"dz:order:{i}") for i in (1, 2, 3)]
        ring = g.spawnObjectData(self.lua.table_from(
            {"data": {"Name": "Custom_Tile", "GMNotes": "dz:faction:2",
                      "Transform": {"posX": 5, "posY": 1, "posZ": 7, "rotZ": 180}}}, recursive=True
        ))
        self.assertAlmostEqual(red.getPosition().x, 0)
        red.menu["Pass"]("Red")
        self.assertEqual(red.getGMNotes(), "dz:parked:order:2")
        self.assertLess(red.getPosition().y, 0)
        self.assertFalse(red.interactable)
        self.assertAlmostEqual(white.getPosition().x, -orange.getPosition().x)
        self.take()
        self.assertAlmostEqual(orange.getPosition().x, 0)
        self.assertEqual(ring.getPosition().x, 5)
        self.assertTrue(ring.is_face_down)
        undo = g.find("dz:revival:coin").menu["Undo pass (Red)"]
        g.Player.Red.seated = False
        undo("Orange")
        self.assert_status("Pending", 2)
        self.assertTrue(red.interactable)
        self.assertAlmostEqual(red.getPosition().x, -orange.getPosition().x)
        g.play.phases[1].allPlayersMustBeReady = True
        g.step(0)
        for seat, crest in enumerate((white, red, orange), 1):
            self.assertEqual(crest.getGMNotes(), f"dz:order:{seat}")
            self.assertIn("Waiting", crest.data.Nickname)
            self.assertTrue(crest.interactable)
            self.assertFalse(crest.getLock())
            self.assertNotIn("Pass", crest.menu)
            self.assertNotIn("Mark as revived", crest.menu)
        self.assertAlmostEqual(red.getPosition().x, 0)
        g.flip(white)
        self.assertIn("Ready", white.data.Nickname)

    def test_battle_blocks_clicks_flips_and_typed_counts(self):
        g = self.start()
        g.play.battle = self.lua.table(stage="preparing", sides=self.lua.table())
        self.take()
        for tag in ("dz:revival:coin", "dz:tanks:1", "dz:order:1"):
            part = g.find(tag)
            g.flip(part)
            g.onObjectNumberTyped(part, "White", 2)
            g.flush()
        self.assert_status("Pending")
        self.assertEqual(self.quantity(), 2)
        self.assertFalse(to_python(g.play.revival.claims))

    def test_crest_held_before_revival_parks_when_its_holder_releases_it(self):
        g = self.start()
        g.play.phases[1].allPlayersMustBeReady = True
        g.step(0)
        crest = g.find("dz:order:1")
        crest.held_by_color = "White"
        g.step(1)
        self.take()
        self.assertEqual(g.pendingSeats(), "2")
        self.assertGreater(crest.getPosition().y, 0)
        crest.held_by_color = ""
        g.onObjectDrop("White", crest)
        g.flush()
        self.assertEqual(crest.getGMNotes(), "dz:parked:order:1")
        self.assertLess(crest.getPosition().y, 0)

    def test_reload_restores_the_hidden_crest_while_another_faction_can_revive(self):
        g = self.start()
        self.take()
        crest = g.find("dz:parked:order:1")
        crest.setInvisibleTo(self.lua.table())
        crest.setLock(False)
        crest.interactable = True
        self.reload()
        self.assertTrue(crest.getLock())
        self.assertFalse(crest.interactable)
        self.assertIn("White", crest.hidden.values())
        self.assert_status("Taken")
        self.assert_status("Pending", 2)
        self.assertAlmostEqual(g.find("dz:order:2").getPosition().x, 0)

    def test_held_or_private_medal_cannot_take_a_revival(self):
        g = self.start()
        medal = g.find("dz:revival:coin")
        medal.held_by_color = "White"
        self.take()
        medal.held_by_color = ""
        medal.zones = self.lua.table(self.lua.table(getGMNotes=lambda: "dz:private"))
        self.take()
        self.assertEqual(self.quantity(), 2)
        self.assert_status("Pending")

    def test_legacy_phase_state_rebuilds_one_checklist_and_reuses_saved_crests(self):
        g = self.start(count=6)
        g.step(2)
        play = json.loads(g.onSave())
        play.pop("revival", None)
        play["phaseStep"] = 1
        play["tanks"][1]["revival"] = "0 Revivals."
        play["tanks"][1]["troops"] = []
        self.lua.execute(self.script)
        g.prepare(6, None, False, json.dumps(play))
        tags = [o.getGMNotes() for o in g.getObjects().values()]
        for seat in range(1, 7):
            tag = f"dz:parked:order:{seat}" if seat == 2 else f"dz:order:{seat}"
            self.assertEqual(tags.count(tag), 1)
            self.assertNotIn(f"dz:revival:{seat}", tags)
        self.assert_progress("1 of 6 done")
        self.take("Red")
        self.assertIn("empty", g.notice)

    def test_reload_clears_old_captions_during_and_after_revival(self):
        g = self.start()
        self.take()
        old_tags = {"dz:revival:title", "dz:revival:count", "dz:revival:1", "dz:revival:2"}
        self.assertFalse(old_tags & {piece.getGMNotes() for piece in g.getObjects().values()})
        for phase in (1, 2):
            with self.subTest(phase=phase):
                g.step(phase)
                for tag in old_tags:
                    g.spawnObjectData(self.lua.table_from({"data": {"Name": "3DText", "GMNotes": tag}}, recursive=True))
                self.reload()
                tags = {piece.getGMNotes() for piece in g.getObjects().values()}
                self.assertFalse(old_tags & tags)
                if phase == 1:
                    self.assert_status("Taken")
                    self.assert_status("Pending", 2)
                    self.assert_progress("1 of 2 done")
                else:
                    self.assertTrue(g.find("dz:revival:coin").getLock())

    def test_token_sits_clear_of_the_casualty_arc(self):
        g = self.start(count=16)
        coin = g.find("dz:revival:coin")
        mesh = coin.data.CustomMesh
        self.assertTrue(mesh.MeshURL.split("?")[0].endswith("/obj/vats/revival.obj"))
        self.assertTrue(mesh.ColliderURL.split("?")[0].endswith("/obj/vats/revival-collider.obj"))
        emblem = coin.data.ChildObjects[1].CustomMesh.MeshURL
        self.assertTrue(emblem.split("?")[0].endswith("/obj/icon/revival_standalone.obj"))
        inner, outer, half_angle = g.tanksArc()
        p = coin.getPosition()
        radius = math.hypot(p.x, p.z)
        self.assertAlmostEqual(radius, (inner + outer) / 2)
        self.assertAlmostEqual(p.y, 0.516)
        self.assertTrue(mesh.DiffuseURL.split("?")[0].endswith("/obj/wells/tray.png"))
        # The tile follows the same arc as the Tanks. The width at the
        # centre plus the clearance fixes its angle relative to the tray.
        center_gap = -p.x * math.cos(half_angle) + p.z * math.sin(half_angle)
        angle = math.radians(coin.getRotation().y) - half_angle
        self.assertAlmostEqual(center_gap, 0.89 + 0.12)
        self.assertAlmostEqual(radius * math.sin(angle), center_gap)
        coin.setPosition(self.lua.table(0, 1, -19))
        coin.setRotation(self.lua.table(0, 90, 0))
        g.onObjectDrop("White", coin)
        g.flush()
        home = coin.getPosition()
        self.assertAlmostEqual(home.x, p.x)
        self.assertAlmostEqual(home.y, p.y)
        self.assertAlmostEqual(home.z, p.z)
        self.assertAlmostEqual(math.radians(coin.getRotation().y) - half_angle, angle)


if __name__ == "__main__":
    unittest.main()
