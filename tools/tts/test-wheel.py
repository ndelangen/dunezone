"""Exercise the compiled battle wheels offline with the table doubles from test.py."""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, to_python


FIXTURE = """
local function piece(tag, x)
    return spawnObjectData({data={GMNotes=tag, Transform={posX=x,posY=1,posZ=0}}})
end
function seat(owner, index, mode, x)
    local wheel = piece("dz:wheel:" .. owner .. ":" .. mode, x)
    local case = piece("dz:plan:" .. owner .. ":" .. mode, x)
    local zone = piece("dz:private", x)
    zone.data.FogColor = owner
    case.zones = {zone}
    case.data.ContainedObjects = {
        {GMNotes="dz:leader:" .. index, Transform={}},
        {GMNotes=owner .. " card", Transform={}},
    }
    play.dials[owner] = {
        mode=mode, faces={{name="Guard", strength=0.5, supportedStrength=1}}, spots={}
    }
    local troops = piece("dz:dial:" .. owner .. ":1", x)
    return wheel, case, troops
end
function request(wheel, color)
    local r = wheel.getRotation()
    return Wheel.tryRotate(wheel, 180-r.z, r.z, play, color, r.y, r.y)
end
function finish(wheel, color)
    local r = wheel.getRotation()
    wheel.setRotation({0,r.y,180-r.z})
    Wheel.rotate(wheel, 180-r.z, r.z, play, color)
end
function flipWheel(wheel, color)
    if not request(wheel, color) then return false end
    finish(wheel, color)
    return true
end
function number(piece, color, value)
    assert(Wheel.number(piece, color, value, play))
end
w, wc, troops = seat("White", 1, "advanced", -2.6)
r, rc, guards = seat("Red", 2, "kiss", 2.6)
Wheel.start(play)
number(w, "White", 6)
number(r, "Red", 4)
"""


class WheelTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))
        cls.script = save["LuaScript"] + """
            seats = {"White", "Red", "Blue", "Green"}
            publicRadius = Tabletop.publicRadius(#seats)
            function seatPoint(seat, x, z) return Tabletop.station(#seats, seat, x, z) end
            state.play = saved and JSON.decode(saved) or {dials={}, wheels={}}
            return Wheel, state.play
        """

    def setUp(self):
        self.lua = LuaRuntime()
        self.game = self.lua.globals()
        self.game.decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        self.game.encode = lambda value: json.dumps(to_python(value))
        self.run_lua = self.lua.execute
        self.run_lua(TABLE)
        self.game.Wheel, self.game.play = self.run_lua(self.script)
        self.run_lua(FIXTURE)

    def reload(self):
        self.game.saved = self.game.onSave()
        self.game.discardCallbacks()
        self.game.Wheel, self.game.play = self.run_lua(self.script)
        self.game.Wheel.start(self.game.play)

    def test_seal_freezes_private_plan_through_reload(self):
        self.run_lua("""
            assert(not flipWheel(w, "Red"))
            assert(flipWheel(w, "White"))
            assert(not play.wheels.Red.revealed and not play.wheels.White.revealed)
            w.xml, wc.interactable = "", true
        """)
        self.reload()
        self.run_lua("""
            assert(w.xml:find(">SEALED<") and not w.xml:find(">6<"))
            assert(not wc.interactable and wc.getLock() and not w.data.Nickname:find("6"))
            assert(not Wheel.accept(wc, find("dz:dial:White:1"), play))
            assert(not Wheel.accept(wc, {type="Card",getGMNotes=function() return "" end}, play))
            number(wc, "White", 1)
            number(w, "White", 9)
            number(troops, "White", 5)
            assert(not Wheel.tryRotate(w, 0, 0, play, "White", 15, 0))
            assert(play.wheels.White.value == 6 and not play.wheels.White.counts)
            assert(not flipWheel(r, "White"))
            number(r, "Red", 7)
            assert(flipWheel(r, "Red"))
            assert(w.xml:find(">SEALED<") and r.xml:find(">SEALED<"))
            assert(not w.interactable and not r.interactable)
            assert(not flipWheel(w, "White"))
            flush(15)
            assert(wc.getQuantity() == 2 and rc.getQuantity() == 2)
            w.setPosition({30,2,20})
            w.setRotation({0,90,180})
            w.zones = wc.zones
        """)
        self.reload()
        self.run_lua("""
            flush()
            assert(w.xml:find(">6<") and r.xml:find(">7<"))
            assert(w.interactable and r.interactable)
            assert(wc.getQuantity() == 0 and rc.getQuantity() == 0)
            local leader = find("dz:leader:1")
            assert(math.abs(leader.getPosition().x - (-2.6 + 0.88)) < 0.001)
            assert(leader.getRotation().y == 180)
            assert(math.abs(find("White card").getPosition().z - 3.97) < 0.001)
            assert(flipWheel(w, "White") and not play.wheels.White and wc.interactable)
        """)

    def test_cards_clear_both_wheels_and_the_opposing_shield(self):
        self.run_lua("""
            local edge = publicRadius - 2.25 * w.getScale().x
            local z = math.sqrt(edge^2 - 5^2) - 0.01
            w.setPosition({0,1,edge+0.01})
            r.setPosition({5,1,z})
            assert(not flipWheel(w, "White"))
            w.setPosition({0,1,z})
            r.setRotation({0,300,0})
            table.insert(rc.data.ContainedObjects, {GMNotes="Other", Transform={}})
            assert(flipWheel(w, "White") and flipWheel(r, "Red"))
            flush()
            local p = find("White card").getPosition()
            assert(math.abs(p.z - (z - 3.97)) < 0.001 and math.abs(p.x) < 0.001)
            for _, name in ipairs({"Red card", "Other"}) do
                local q = find(name).getPosition()
                assert(math.abs(q.z - p.z) < 0.001 and math.abs(q.x-5) < 1.07)
                assert(math.sqrt(q.x^2 + q.z^2) + math.sqrt(1.06^2 + 1.625^2) <= publicRadius + 0.00001)
            end
        """)

    def test_interleaved_flips_in_either_order(self):
        for order in ('w, "White", r, "Red"', 'r, "Red", w, "White"'):
            self.run_lua(f"""
                local a, ca, b, cb = {order}
                assert(request(w, "White") and request(r, "Red"))
                finish(a, ca)
                assert(play.wheels[ca].seal and not play.wheels[cb].revealed)
                finish(b, cb)
                flush()
                assert(play.wheels[ca].revealed and play.wheels[cb].revealed)
                assert(flipWheel(a, ca) and flipWheel(b, cb))
                number(w, "White", 6)
                number(r, "Red", 4)
            """)

    def test_compact_wheels_leave_room_for_full_size_cards(self):
        self.run_lua("""
            for _, wheel in ipairs({w,r}) do
                local t = wheel.data.Transform
                t.scaleX, t.scaleY, t.scaleZ = 0.79, 0.79, 0.79
            end
            w.setPosition({0,1,-1.8})
            r.setPosition({0,1,1.8})
            r.setRotation({0,300,0})
            table.insert(wc.data.ContainedObjects, {GMNotes="W2", Transform={}})
            table.insert(rc.data.ContainedObjects, {GMNotes="R2", Transform={}})
            assert(flipWheel(r, "Red") and flipWheel(w, "White"))
            flush()
            local positions = {}
            for _, card in ipairs({"White card", "Red card", "W2", "R2"}) do
                local p = find(card).getPosition()
                assert(p.x < -3.4 and p.x > -3.6)
                for _, other in ipairs(positions) do
                    assert(math.abs(other.z-p.z) >= 2.11)
                end
                table.insert(positions, p)
            end
        """)

    def test_withdrawal_and_stale_search(self):
        self.run_lua("""
            assert(flipWheel(w, "White") and flipWheel(w, "White"))
            assert(wc.interactable and w.xml:find('visibility="White"'))
            assert(flipWheel(w, "White"))
            r.setPosition({5,1,0})
            Wheel.drop(r, play, "Red")
            assert(wc.interactable and not play.wheels.White.seal and w.getRotation().z == 0)
            r.setPosition({2.6,1,0})
            assert(flipWheel(w, "White"))
            table.remove(wc.data.ContainedObjects)
            assert(not flipWheel(r, "Red"))
            assert(wc.interactable and not play.wheels.White.seal)
            assert(flipWheel(w, "White") and request(r, "Red"))
            table.remove(rc.data.ContainedObjects)
            finish(r, "Red")
            assert(play.wheels.White.seal and not play.wheels.Red.revealed)
            assert(flipWheel(w, "White") and flipWheel(r, "Red") and flipWheel(w, "White"))
            rc.data.ContainedObjects[1].GUID = "changed"
            flush()
            assert(rc.getQuantity() == 1 and rc.interactable)
            assert(wc.getQuantity() == 1 and wc.interactable)
            assert(not play.wheels.White.revealed and not play.wheels.Red.revealed)
            assert(w.xml:find('visibility="White"') and r.xml:find('visibility="Red"'))
            assert(not w.data.Nickname:find("6") and not r.data.Nickname:find("4"))
        """)

    def test_only_the_intended_opponent_can_answer(self):
        self.run_lua("""
            local blue = seat("Blue", 3, "basic", -7.8)
            assert(not flipWheel(w, "White"))
            blue.setPosition({15,1,0})
            local green = seat("Green", 4, "advanced", 20.2)
            r.held_by_color = "Red"
            assert(not flipWheel(w, "White"))
            r.held_by_color = ""
            assert(flipWheel(w, "White"))
            blue.setPosition({-7.8,1,0})
            assert(not flipWheel(blue, "Blue"))
            blue.setPosition({15,1,0})
            assert(flipWheel(blue, "Blue"))
            assert(flipWheel(r, "Red") and play.wheels.Blue.seal)
            assert(flipWheel(green, "Green"))
            flush()
            assert(play.wheels.Blue.revealed)
        """)

    def test_private_neighbors_do_not_pair(self):
        self.run_lua("""
            r.zones = rc.zones
            assert(not flipWheel(r, "Red"))
            assert(flipWheel(w, "White"))
            flush()
            assert(play.wheels.White.revealed)
            assert(wc.getQuantity() == 0 and rc.getQuantity() == 2)
        """)

    def test_adjustment_outside_troop_cap(self):
        self.run_lua("""
            number(r, "Red", 22)
            assert(play.wheels.Red.value == 20)
            number(guards, "Red", 20)
            number(r, "Red", 22)
            number(guards, "Red", 19)
            assert(play.wheels.Red.value == 21 and r.xml:find(">+2<",1,true))
            assert(r.xml:find('visibility="Red"') and r.xml:find(" 69 %-17"))
            number(troops, "White", 2)
            number(w, "White", 0)
            number(troops, "White", 1)
            assert(play.wheels.White.value == -0.5 and w.xml:find(">-1<",1,true))
        """)


if __name__ == "__main__":
    unittest.main()
