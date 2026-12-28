"""Exercise the spice and storm cards in the compiled table's physical trays."""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, to_python


SPICE = "dz:supply:spice"


class WeatherTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))
        cls.script = save["LuaScript"] + """
            seats = {"White", "Red"}
            play = {phases={{id="spice-blow"}, {id="storm"}}, roster=seats}
            Decks.start(play)
            flush()
            function turnCoin() Decks.weatherTurn(play) end
            function flipCoin() Decks.weatherFlip(play) end
            function printToAll(text) notice = text end
        """

    def setUp(self):
        self.lua = LuaRuntime()
        self.game = self.lua.globals()
        self.game.decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        self.game.encode = lambda value: json.dumps(to_python(value))
        self.lua.execute(TABLE)
        self.lua.execute(self.script)

    def location(self, slot):
        return self.game.find("dz:bay:tray:" + slot).getPosition()

    def card(self, slot, note=SPICE, *, down=True, count=1):
        p = self.location(slot)
        transform = dict(posX=p.x, posY=1, posZ=p.z, rotZ=180 if down else 0)
        data = dict(Name="CardCustom", GMNotes=note, Transform=transform)
        if count > 1:
            data.update(Name="Deck", ContainedObjects=[dict(Name="CardCustom", GMNotes=note) for _ in range(count)])
        return self.game.spawnObjectData(self.lua.table_from(dict(data=data), recursive=True))

    def check_card(self, card, slot, *, down=True):
        actual, expected = card.getPosition(), self.location(slot)
        self.assertEqual((actual.x, actual.z), (expected.x, expected.z), self.game.notice)
        self.assertEqual(card.is_face_down, down)

    def flip(self):
        self.game.notice = None
        self.game.flipCoin()
        self.game.flush()

    def test_only_the_selected_eye_reveals_and_neither_refills(self):
        draw = self.card("spice", count=4)
        a, b = self.card("peekA"), self.card("peekB")
        self.game.turnCoin()
        self.flip()
        self.check_card(b, "second", down=False)
        self.check_card(a, "peekA")
        self.assertTrue(self.game.play.weather.second)
        self.game.turnCoin()
        self.flip()
        self.check_card(a, "first", down=False)
        self.check_card(b, "second", down=False)
        self.assertEqual(draw.getQuantity(), 4)
        self.check_card(draw, "spice")

    def test_other_eye_does_not_block_an_ordinary_draw(self):
        draw = self.card("spice")
        b = self.card("peekB", "dz:supply:storm", down=False)
        b.held_by_color = "White"
        other = self.card("peekB")
        self.flip()
        self.check_card(draw, "first", down=False)
        self.check_card(b, "peekB", down=False)
        self.check_card(other, "peekB")

    def test_an_invalid_eye_never_falls_through_to_the_deck(self):
        draw = self.card("spice")
        for issue in ("held", "locked", "moving", "face up", "wrong deck", "stack", "conflict"):
            with self.subTest(issue=issue):
                card = self.card("peekA", "dz:supply:storm" if issue == "wrong deck" else SPICE,
                                 down=issue != "face up", count=2 if issue == "stack" else 1)
                card.held_by_color = "White" if issue == "held" else ""
                card.resting = issue != "moving"
                card.setLock(issue == "locked")
                extra = self.card("peekA") if issue == "conflict" else None
                self.flip()
                self.assertTrue(self.game.notice)
                self.check_card(draw, "spice")
                self.check_card(card, "peekA", down=issue != "face up")
                card.destruct()
                if extra:
                    self.check_card(extra, "peekA")
                    extra.destruct()

    def test_the_discard_must_accept_the_card(self):
        staged = self.card("peekB")
        target = self.card("second", down=False)
        self.game.turnCoin()
        target.held_by_color = "Red"
        self.flip()
        self.check_card(staged, "peekB")
        target.held_by_color = ""
        conflict = self.card("second", down=False)
        self.flip()
        self.check_card(staged, "peekB")
        conflict.destruct()
        self.flip()
        self.check_card(staged, "second", down=False)
        self.assertEqual(self.game.play.weather.size, 2)

    def test_an_occupied_eye_prevents_recycling_an_empty_deck(self):
        discard = self.card("first", down=False)
        staged = self.card("peekB")
        for _ in range(2):
            self.flip()
            self.assertFalse(self.game.play.weather.recycle)
            self.check_card(discard, "first", down=False)
            self.check_card(staged, "peekB")
        self.game.turnCoin()
        self.flip()
        self.check_card(staged, "second", down=False)

    def test_either_eye_cancels_pending_recycling_without_revealing(self):
        discard = self.card("first", down=False)
        for slot in ("peekA", "peekB"):
            self.flip()
            self.assertTrue(self.game.play.weather.recycle)
            staged = self.card(slot)
            self.flip()
            self.assertFalse(self.game.play.weather.recycle)
            self.check_card(discard, "first", down=False)
            self.check_card(staged, slot)
            staged.destruct()
        self.flip()
        self.flip()
        self.check_card(discard, "spice")

    def test_a_staged_effect_still_needs_a_second_flip(self):
        self.lua.execute("""
            play.labels = {{key="hill", name="Hill", x=.5, y=.5}}
            play.details = {{width=.01, decals={}, boundaries={{{-3,-3},{3,-3},{3,3},{-3,3},{-3,-3}}}}}
            spawnObjectData({data={GMNotes="dz:terrain:1", Locked=true, Transform={posX=0,posY=.5,posZ=0}}})
            bank = spawnObjectData({data={GMNotes="dz:bank", Locked=true,
                ContainedObjects={{Name="Custom_Tile",GMNotes="dz:spice"}}}})
        """)
        staged = self.card("peekA", SPICE + '|{"effect":{"amount":1,"territories":["hill"]}}')
        self.flip()
        self.check_card(staged, "first", down=False)
        self.assertEqual(self.game.play.weather.blow.amount, 1)
        self.assertEqual(self.game.bank.getQuantity(), 1)
        self.flip()
        self.assertEqual(self.game.bank.getQuantity(), 0)
        self.assertFalse(self.game.play.weather.blow)
        self.assertTrue(self.game.play.weather.second)

    def test_storm_ignores_both_eyes(self):
        self.game.play.phaseStep = 1
        a, b = self.card("peekA"), self.card("peekB", count=2)
        storm = self.card("storm", 'dz:supply:storm|{"effect":3}')
        self.flip()
        self.check_card(storm, "used", down=False)
        self.assertEqual(self.game.play.weather.move, 3)
        self.check_card(a, "peekA")
        self.check_card(b, "peekB")


if __name__ == "__main__":
    unittest.main()
