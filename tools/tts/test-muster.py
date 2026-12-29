"""Turn a faction crest during setup to find the reserves and starting territories."""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, to_python


FIXTURE = """
local function piece(kind, tag, x, z)
    local o = spawnObjectData({data={Name=kind, GMNotes=tag,
        Transform={posX=x,posY=1,posZ=z,rotY=180,rotZ=0}}})
    o.highlightOn = function(color, duration)
        o.flashed = true
        o.duration = duration
    end
    return o
end

function muster(names, instructions, second)
    seats = {"White", "Red"}
    Player.Red.seated = true
    local labels, kits = {}, {}
    for i, name in ipairs(names) do
        labels[i] = {name=name}
        piece("Custom_Model", "dz:terrain:"..i, i, 3)
    end
    for seat, text in ipairs({instructions, second}) do
        kits[seat] = {seat=seat, variant={name="Faction "..seat}, definition={
            token="/published/faction-tokens/"..seat.."/token.jpg",
            data={themeColor="#AA4400", rules={startText=text}}
        }}
        for i=1,2 do
            local case = piece("Custom_Model_Bag", "dz:reserve:"..seat..":"..i, 3*i, 46*seat-69)
            local tag = "dz:troop:"..seat..":"..i
            case.data.ContainedObjects = {{Name="Custom_Tile",GMNotes=tag}}
            piece("Custom_Tile", tag, 3*i-1.4, 46*seat-69)
        end
    end
    state.play = {count=2, order=Order.prepare(kits), labels=labels,
        opening={steps={{kind="forces", ready=true}}, index=1, ordered=true}}
    Order.phase(state.play)
    return state.play
end
function refreshOrder() Order.phase(state.play) end
function paintBasin(saved)
    if saved then state.play = JSON.decode(saved) end
    Terrain.paint(find("dz:terrain:1"), state.play)
end
"""

NAMES = ("Basin", "Imperial Basin", "Wind Pass", "Wind Pass North", "Tueks Sietch", "Café", "Caf", "Arrakeen")
SECOND = "Start with 10 troops in Arrakeen."


class MusterTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))
        cls.script = save["LuaScript"] + FIXTURE

    def table(self, instructions):
        self.lua = LuaRuntime()
        self.game = self.lua.globals()
        self.game.decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        self.game.encode = lambda value: json.dumps(to_python(value))
        self.lua.execute(TABLE)
        self.lua.execute(self.script)
        self.play = self.game.muster(self.lua.table_from(NAMES), instructions, SECOND)
        self.crest = self.game.find("dz:order:1")

    def highlights(self, seat=None, names=()):
        expected = {f"dz:terrain:{NAMES.index(name) + 1}" for name in names}
        if seat:
            expected.update(f"dz:reserve:{seat}:{i}" for i in (1, 2))
        flashes = [o for o in self.game.getObjects().values() if o.flashed]
        self.assertCountEqual([o.getGMNotes() for o in flashes], expected)
        for o in flashes:
            self.assertGreater(o.duration or 0, 0)

    def troops(self):
        return {
            o.getGUID(): (o.getGMNotes(), dict(o.getPosition()), o.getQuantity())
            for o in self.game.getObjects().values()
            if o.getGMNotes().startswith(("dz:reserve:", "dz:troop:"))
        }

    def test_turn_finds_the_longest_name_at_each_location_without_moving_troops(self):
        text = "Place 2 in IMPERIAL BASIN, 3 at Wind Pass North and 5 in reserves."
        self.table(text)
        self.assertTrue(self.crest.data.Description.startswith(text))
        before = self.troops()
        self.game.turn(self.crest, -15)
        self.highlights(1, ["Imperial Basin", "Wind Pass North"])
        self.assertEqual(self.troops(), before)
        self.assertEqual(len(self.play.turns.done), 0)
        self.assertFalse(self.crest.is_face_down)

    def test_shorter_names_still_match_when_mentioned_separately(self):
        self.table("In Basin, Imperial   Basin, Wind-Pass North and Wind Pass.")
        self.game.turn(self.crest, 15)
        self.highlights(1, ["Basin", "Imperial Basin", "Wind Pass", "Wind Pass North"])

    def test_apostrophes_and_accented_names(self):
        for possessive in ("Tueks", "Tuek's", "Tuek’s"):
            with self.subTest(possessive=possessive):
                self.table(f"Start in {possessive} Sietch and Café.")
                self.game.turn(self.crest, 15)
                self.highlights(1, ["Tueks Sietch", "Café"])

    def test_unmatched_text_only_points_to_reserves(self):
        self.table("Outside Arrakeenshire and Subbasin, choose an unoccupied territory.")
        self.game.turn(self.crest, 15)
        self.highlights(1)

    def test_single_troop_without_a_case_only_lights_up_at_home(self):
        self.table("Place one troop in Basin.")
        self.game.find("dz:reserve:1:1").destruct()
        troop = self.game.find("dz:troop:1:1")
        p = troop.getPosition()
        self.play.tanks = self.lua.table_from([dict(seat=1, troops=[dict(home=[p.x, p.y, p.z])])], recursive=True)
        self.game.turn(self.crest, 15)
        self.assertTrue(troop.flashed)
        troop.flashed = False
        troop.setPosition(self.lua.table_from([1, 1, 3]))
        self.game.turn(self.crest, -15)
        self.assertFalse(troop.flashed)

    def test_renewed_border_clears_on_expiry_or_reload(self):
        self.table("Start in Basin.")
        face = dict(boundaries=[[[0, 0], [1, 0], [1, 1]]], width=0.02, decals=[])
        self.play.details = self.lua.table_from([face], recursive=True)
        self.game.paintBasin()
        basin = self.game.find("dz:terrain:1")
        original = to_python(basin.getVectorLines())
        self.game.rotate(self.crest, 15, False, "White", 120)
        guide = to_python(basin.getVectorLines())
        self.assertGreater(len(guide), len(original))
        # Check one second after the first timer and one before the second.
        self.game.rotate(self.crest, -15, False, "White", basin.duration * 60 - 60)
        self.assertEqual(to_python(basin.getVectorLines()), guide)
        self.game.flush()
        self.assertEqual(to_python(basin.getVectorLines()), original)

        self.game.rotate(self.crest, 15, False, "White", 20)
        self.assertEqual(to_python(basin.getVectorLines()), guide)
        saved = self.game.onSave()
        self.game.discardCallbacks()
        self.lua.execute(self.script)
        self.game.paintBasin(saved)
        self.assertEqual(to_python(basin.getVectorLines()), original)

    def test_turning_a_tablemates_crest_shows_their_starting_positions(self):
        self.table("Start in Basin.")
        red = self.game.find("dz:order:2")
        self.assertTrue(red.data.Description.startswith(SECOND))
        self.game.turn(red, -15, "White")
        self.highlights(2, ["Arrakeen"])
        self.assertEqual(len(self.play.turns.done), 0)

    def test_guest_can_ready_another_seat_and_undo_after_a_drop(self):
        self.table("Place 4 in Basin.")
        red = self.game.find("dz:order:2")
        self.game.rotate(self.crest, 0, True, "Red")
        self.assertEqual(list(self.play.turns.done.values()), [1])
        self.assertTrue(self.crest.is_face_down)
        self.assertFalse(red.is_face_down)
        home = dict(self.crest.getPosition())
        self.game.dropOn(self.crest, red, "Red")
        self.assertEqual(dict(self.crest.getPosition()), home)
        self.assertTrue(self.crest.is_face_down)
        self.game.rotate(self.crest, 0, True, "Red")
        self.assertFalse(self.crest.is_face_down)
        self.assertEqual(len(self.play.turns.done), 0)
        self.highlights()

    def test_flip_still_marks_ready_and_undoes_it(self):
        self.table("Place 4 in Basin.")
        self.game.flip(self.crest)
        self.assertEqual(list(self.play.turns.done.values()), [1])
        self.assertTrue(self.crest.is_face_down)
        self.game.flip(self.crest)
        self.assertEqual(len(self.play.turns.done), 0)
        self.highlights()

    def test_turn_has_no_effect_during_other_ready_steps(self):
        text = "Place 5 in Basin."
        for step in (dict(kind="instruction", before="forces"), dict(kind="returns"), None):
            with self.subTest(step=step):
                self.table(text)
                if step:
                    self.play.opening.steps[1] = self.lua.table_from(dict(step, ready=True))
                else:
                    self.play.opening = None
                    self.play.phases = self.lua.table_from([dict(id="mentat-pause")], recursive=True)
                self.game.refreshOrder()
                crest = self.game.find("dz:order:1")
                self.assertNotIn(text, crest.data.Description)
                self.game.turn(crest, 15)
                self.highlights()
                self.assertEqual(len(self.play.turns.done), 0)


if __name__ == "__main__":
    unittest.main()
