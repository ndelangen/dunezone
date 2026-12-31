"""Weather and first storm controls, including saved games from earlier releases."""

import json
import re

from compiled_table import fixture_script
from setup_fixtures import SETUP_COIN, position_xyz
from test import to_python


SHOW_PROMPTS = "Show storm prompts"
PLACE_STORM = "Place the storm"
STORM_MARKER = "dz:storm"


STORM_PROMPTS = """
    function canAdvance() return Opening.canAdvance(game.session.state.play, "White") end
    function target() return Phase.setupSpot(game.session.state.play) end
    local begin = game.events.beginPlay
    function FirstStorm.start(play, medal, done)
        assert(medal.getLock())
        assert(play.opening.steps[play.opening.index].kind == "storm")
        local pos, spot = medal.getPosition(), Phase.setupSpot(play)
        assert(pos.x == spot[1] and pos.z == spot[3])
        prompts = (prompts or 0) + 1
        complete = function()
            medal.setLock(false)
            done()
        end
    end
    function FirstStorm.again(play, color)
        requested = color
    end
    function game.events.beginPlay(play)
        starts = (starts or 0) + 1
        return begin(play)
    end
"""


class SetupStorm:
    def test_weather_coin_matches_the_phase_disc_and_returns_to_the_weather_station(self):
        self.check_deal()
        g = self.game
        saved = json.loads(g.onSave())
        saved["opening"]["index"] = len(saved["opening"]["steps"]) + 1
        saved["phaseStep"] = next(i for i, phase in enumerate(saved["phases"]) if phase["id"] == "spice-blow")
        g.interrupt()
        self.load(json.dumps(saved))
        g.flush()
        control = g.find(SETUP_COIN)
        disc = g.find(f'dz:phase:{saved["phaseStep"] + 1}')
        self.assertEqual(control.data.Name, "backgammon_piece_white")
        self.assertEqual(to_python(control.getScale()), to_python(disc.getScale()))
        self.assertEqual(to_python(control.data.ColorDiffuse), to_python(disc.data.ColorDiffuse))
        self.assertEqual(control.getAttachments()[1].gm_notes, disc.getAttachments()[1].gm_notes)
        self.assertEqual(control.getRotation().y, -45)
        home = to_python(control.getPosition())
        g.turn(control, 15)
        self.assertTrue(json.loads(g.onSave())["weather"]["second"])
        self.assertEqual(to_python(control.getPosition()), home)
        self.assertEqual(control.getRotation().y, -45)
        control.destruct()
        g.flush()
        self.assertEqual(to_python(g.find(SETUP_COIN).getPosition()), home)
        self.assertTrue(json.loads(g.onSave())["weather"]["second"])
        g.turn(disc, 15)
        self.assertFalse(any(o.getGMNotes() == SETUP_COIN for o in g.getObjects().values()))

    def test_reload_replaces_legacy_relief_and_captions_with_one_medallion(self):
        self.check_deal()
        g = self.game
        g.find(SETUP_COIN).destruct()
        self.execute("""
            oldCoin = spawnObjectData({data={Name="backgammon_piece_white", GMNotes="dz:setup:coin"}})
            oldCoin.addAttachment(spawnObjectData({data={
                Name="Custom_Model", GMNotes="/obj/icon/traitor.obj",
                CustomMesh={MeshURL="https://dune.zone/obj/icon/traitor.obj"},
                Transform={scaleX=0.0117,scaleZ=0.0117}
            }}))
            legacy = spawnObjectData({data={Name="Custom_Model", GMNotes="dz:setup:coin"}})
            oldTitle = spawnObjectData({data={Name="3DText", GMNotes="dz:setup:title"}})
            oldHint = spawnObjectData({data={Name="3DText", GMNotes="dz:setup:hint"}})
        """)
        first = None
        for _ in range(2):
            saved = g.onSave()
            g.interrupt()
            self.load(saved)
            g.flush()
            self.assertTrue(g.oldCoin.isDestroyed())
            self.assertTrue(g.oldTitle.isDestroyed())
            self.assertTrue(g.oldHint.isDestroyed())
            controls = [o for o in g.getObjects().values() if o.getGMNotes() == SETUP_COIN]
            self.assertEqual(len(controls), 1)
            if first is not None:
                self.assertEqual(controls[0].getGUID(), first)
            first = controls[0].getGUID()
            self.assertTrue(g.legacy.isDestroyed())
            self.assertEqual(controls[0].data.Name, "backgammon_piece_white")
            self.assertEqual(to_python(controls[0].getScale()), to_python(g.find("dz:phase:1").getScale()))
            self.assertEqual(len(controls[0].getAttachments()), 1)
            self.assertEqual(controls[0].getAttachments()[1].gm_notes, "/obj/icon/traitor.obj")
            self.assertIn("Deal 4 traitors", controls[0].data.Nickname)
            self.assertIsNotNone(controls[0].menu["Flip to continue"])

    def test_missing_storm_controls_keep_the_choices_and_finish_one_spin(self):
        self.check_deal()
        g = self.game
        g.Player.Red.seated = True
        saved = json.loads(g.onSave())
        last = len(saved["opening"]["steps"])
        saved["opening"]["index"] = last
        g.interrupt()
        self.load(json.dumps(saved))
        g.flush()

        def confirm(color):
            button = re.search(rf'id="(storm_\d+_{color}_confirm)"', g.stormXml).group(1)
            g.chooseStormNumber(g.Player[color], "", button)

        confirm("White")
        pending = g.stormXml
        g.find(SETUP_COIN).destruct()
        g.flush(5)
        self.assertEqual(g.stormXml, pending)
        self.assertIn(SHOW_PROMPTS, g.find(SETUP_COIN).menu.keys())
        g.find("Storm").destruct()
        confirm("Red")
        g.flush(30)
        self.assertTrue(json.loads(g.onSave())["opening"]["spinning"])
        self.assertTrue(g.find("Storm").getLock())
        g.find(SETUP_COIN).destruct()
        g.find(STORM_MARKER).destruct()
        g.find("Storm").destruct()
        g.flush(6)
        self.assertTrue(json.loads(g.onSave())["opening"]["spinning"])
        self.assertTrue(g.find("Storm").getLock())
        angle = g.find(STORM_MARKER).getRotation().y
        g.flush(1)
        self.assertLess(g.find(STORM_MARKER).getRotation().y, angle)
        g.flush(400)
        result = json.loads(g.onSave())
        self.assertEqual(result["opening"]["index"], last + 1)
        self.assertEqual(result["storm"], (saved["storm"] - 20) % 18)
        self.assertEqual(g.find(STORM_MARKER).getRotation().y, result["storm"] * 20)
        self.assertFalse(g.find("Storm").getLock())
        self.assertFalse(any(o.getGMNotes() == SETUP_COIN for o in g.getObjects().values()))

    def restore_storm(self, snapshot):
        g = self.game
        g.interrupt()
        self.execute(fixture_script(self.save) + STORM_PROMPTS)
        g.onLoad(json.dumps(snapshot))
        g.flush()

    def check_storm_prompts(self):
        g = self.game
        self.assertIsNone(g.prompts)
        tile = g.find(SETUP_COIN)
        skip = tile.menu["Skip this step"]
        g.turn(tile, 15)
        self.assertEqual(g.prompts, 1)
        self.assertIn(PLACE_STORM, tile.data.Nickname)
        self.assertIn(PLACE_STORM, g.find("dz:phase:title").data.Text.Text)
        self.assertIn("0 to 20", tile.data.Description)
        self.assertIn("private", tile.data.Description)
        self.assertNotIn("skip", tile.data.Description)
        self.assertEqual(list(tile.menu.keys()), [SHOW_PROMPTS])
        self.assertTrue(tile.getLock())
        self.assertIsNone(g.starts)
        self.assertFalse(g.canAdvance())
        skip("White")
        g.flush()
        self.assertIsNone(g.requested)
        tile.menu[SHOW_PROMPTS]("Red")
        self.assertEqual(g.requested, "Red")
        for gesture in (g.flip, lambda piece: g.turn(piece, 15)):
            g.requested = None
            gesture(tile)
            self.assertEqual(g.requested, "White")
            self.assertEqual(g.prompts, 1)
            self.assertIsNone(g.starts)

    def test_only_the_two_private_storm_choices_can_finish_setup(self):
        self.check_deal()
        g = self.game
        saved = json.loads(g.onSave())
        opening = saved["opening"]
        opening["index"] = len(opening["steps"]) - 1
        final = opening["steps"][-1]
        self.assertEqual(final["kind"], "storm")
        final.update(title="Random storm", text="Flip for a random sector. Turn to skip.")
        saved["phaseStep"] = next(i for i, phase in enumerate(saved["phases"]) if phase["id"] == "bidding")
        self.restore_storm(saved)
        self.check_storm_prompts()
        pending = json.loads(g.onSave())
        self.assertEqual(pending["storm"], saved["storm"])
        self.assertEqual(pending["opening"]["index"], len(opening["steps"]))
        self.assertEqual(pending["opening"]["steps"][-1]["title"], PLACE_STORM)
        self.restore_storm(pending)
        self.assertEqual(g.prompts, 2)
        self.assertFalse(g.canAdvance())
        tile = g.find(SETUP_COIN)
        tile.setPosition({1: -9, 2: 2, 3: 1})
        g.onObjectDrop("White", tile)
        self.assertEqual(position_xyz(tile), to_python(g.target()))
        self.assertEqual(tile.getRotation().y, 0)
        again = tile.menu[SHOW_PROMPTS]
        g.complete()
        g.complete()
        g.flush()
        self.assertEqual(g.starts, 1)
        self.assertTrue(g.canAdvance())
        g.requested = None
        again("White")
        self.assertIsNone(g.requested)
        active = json.loads(g.onSave())
        self.assertEqual(active["opening"]["index"], len(opening["steps"]) + 1)
        self.assertIsNone(g.target())
        self.restore_storm(active)
        self.assertEqual(g.starts, 1)
        self.assertEqual(g.prompts, 2)
        self.assertEqual(json.loads(g.onSave())["phaseStep"], active["phaseStep"])
