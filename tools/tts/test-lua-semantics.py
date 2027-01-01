"""Check behavior that only the compiled Lua can show: array holes and UTF-8 text.

The behavior suites run the TypeScript source in Vitest (tools/tts/integration). These cases
stay here because JavaScript arrays and strings cannot reproduce them. They move to the TTS
simulator with the rest of the end-to-end tier.
"""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from compiled_table import fixture_script
from test import TABLE, to_python


MUSTER = """
local function piece(kind, tag, x, z)
    local o = spawnObjectData({data={Name=kind, GMNotes=tag,
        Transform={posX=x,posY=1,posZ=z,rotY=180,rotZ=0}}})
    o.highlightOn = function(color, duration)
        o.flashed = true
        o.duration = duration
    end
    return o
end

function muster(names, instructions)
    game.session.seats = {"White", "Red"}
    Player.Red.seated = true
    local labels, kits = {}, {}
    for i, name in ipairs(names) do
        labels[i] = {name=name}
        piece("Custom_Model", "dz:terrain:"..i, i, 3)
    end
    for seat, text in ipairs({instructions, "Start with 10 troops in Arrakeen."}) do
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
    local play = {count=2, order=Order.prepare(kits), labels=labels,
        opening={steps={{kind="forces", ready=true}}, index=1, ordered=true}}
    game.session.state.play = play
    Order.phase(play)
    return play
end
"""

NAMES = ("Basin", "Imperial Basin", "Wind Pass", "Wind Pass North", "Tueks Sietch", "Café", "Caf", "Arrakeen")


class LuaSemanticsTest(unittest.TestCase):
    def setUp(self):
        self.lua = LuaRuntime()
        self.game = self.lua.globals()
        self.game.decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        self.game.encode = lambda value: json.dumps(to_python(value))
        self.lua.execute(TABLE)

    def test_resume_reads_saved_tuples_with_a_hole(self):
        # JSON null decodes to nil, and Lua's length operator can stop at that hole.
        self.lua.execute(fixture_script() + """
            local card = spawnObjectData({data={Name="CardCustom", Transform={}}})
            card.memo = "dz:landing:[3,1,6,null,true]"
            Motion.resumeSpawn(card)
            assert(card.memo == "" and card.getLock())
            card.setScale({0.001, 0.001, 0.001})
            card.memo = 'dz:stowed:[1,false,"dz:battle:1",null,9,[2,1,2]]'
            Motion.unstow(card, true)
            assert(card.getPosition().x == 3 and card.getPosition().z == 9)
            assert(card.getScale().x == 2 and not card.getLock() and Pieces.battlePriority(card) == 1)
        """)

    def test_curly_apostrophes_and_accents_match_as_utf8_bytes(self):
        self.lua.execute(fixture_script() + MUSTER)
        self.game.muster(self.lua.table_from(NAMES), "Start in Tuek’s Sietch and Café.")
        self.game.turn(self.game.find("dz:order:1"), 15)
        flashed = [o.getGMNotes() for o in self.game.getObjects().values() if o.flashed]
        expected = ["dz:terrain:5", "dz:terrain:6", "dz:reserve:1:1", "dz:reserve:1:2"]
        self.assertCountEqual(flashed, expected)


class VoidReturnTest(unittest.TestCase):
    def test_a_function_that_returns_nothing_returns_one_nil(self):
        # TTS's Lua keeps "no value" in a local, and type() on it raised an error during setup.
        # Standard Lua shows the same difference as a count of returned values.
        root = Path(__file__).resolve().parents[2]
        fixture = root / "scripts/tts/fixtures/voidReturns.ts"
        script = subprocess.check_output(["bun", "tools/tts/compileLua.ts", str(fixture)], cwd=root, text=True)
        lua = LuaRuntime()
        lua.execute("function log(text) end")
        exports = lua.execute(script)
        count = lua.eval("function(f, arg) return select('#', f(arg)) end")
        self.assertEqual(count(exports.reveal, None), 1)
        self.assertEqual(count(exports.reveal, "shown"), 1)


if __name__ == "__main__":
    unittest.main()
