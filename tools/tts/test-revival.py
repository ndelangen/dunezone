"""Use the compiled checklist and real tank splits against the offline TTS table."""

import json
import math
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, to_python


BUTTONS = """
local spawn = spawnObjectData
function spawnObjectData(params)
    local o = spawn(params)
    o.createButton = function(button)
        assert(not o.button)
        o.button = button
        o.click = function(color) _G[button.click_function](o, color, false) end
    end
    return o
end
"""

FIXTURE = """
local icon = "/vector/icon/revival_standalone.svg"
local token = "/published/faction-tokens/t/token.jpg"
local function tile(tag, count, x, z)
    local data = Pieces.tile("Forces", token, nil, 1, true, "#FDFDC0")
    data.Transform.posX, data.Transform.posY, data.Transform.posZ = x, 0.6, z
    data.GMNotes = tag
    if count > 1 then data.Name, data.Number = "Custom_Tile_Stack", count end
    return spawnObjectData({data=data})
end
function step(index)
    play.phaseStep = index
    Phase.start(play)
    Tanks.phase(play)
    Order.phase(play)
    Revival.phase(play)
    flush()
end
function prepare(count, text, multiple, saved)
    seats = Seating.resize(count)
    play = saved and JSON.decode(saved) or {count=count, order={}, tanks={}, phases={
        {id="revival",label="Custom",symbol=icon,before="revival"},
        {id="revival",label="Revival",symbol=icon},
        {id="battle",label="Battle",symbol=icon}
    }, phaseStep=1, storm=0}
    state.play = play
    if not saved then
        play.map = tile("dz:map", 1, 0, 0).getGUID()
        for i, color in ipairs(seats) do
            Player[color].seated = true
            local row = {seat=i, name=color, token=token, color="#C27E25", revival=text, troops={}}
            play.order[i], play.tanks[i] = row, row
            for kind=1,(multiple and 2 or 1) do
                local p = Tabletop.station(count, i, 2 * kind - 3, 7.6)
                row.troops[kind] = {width=1, name="Forces " .. kind, home={p.x, .65, p.z}}
                local tag = "dz:troop:" .. i .. ":" .. kind
                tile(tag, 6, 0, -19)
                tile(tag, 2, p.x, p.z)
            end
        end
    end
    Tanks.start(play)
    step(play.phaseStep)
end
function casualty(seat, kind)
    local piece = tile("dz:" .. kind .. ":" .. seat .. (kind == "leader" and "" or ":1"), 1, 0, -19)
    onObjectSpawn(piece)
    flush()
    return piece
end
function pendingSeats()
    local waiting = {}
    for _, row in ipairs(Order.revivalPending(play)) do waiting[#waiting + 1] = row.seat end
    return table.concat(waiting, ",")
end
function stock(seat, kind)
    local home = play.tanks[seat].troops[kind].home
    for _, piece in ipairs(getObjects()) do
        if piece.getGMNotes() == "dz:troop:" .. seat .. ":" .. kind then
            local p = piece.getPosition()
            if (p.x-home[1])^2 + (p.z-home[3])^2 < 0.1 then return piece end
        end
    end
end
function legacyBag()
    stock(1, 1).destruct()
    play.tanks[1].troops[1].width = nil
    return spawnObjectData({data={Name="Custom_Model_Bag", GMNotes="dz:reserve:1:1",
        ContainedObjects={}, Transform={posX=3,posY=1,posZ=-23}}})
end
function printToColor(message, color) notice = message end
"""


class RevivalTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))
        cls.script = save["LuaScript"] + FIXTURE

    def start(self, rule="2 forces", multiple=False, count=2):
        self.lua = LuaRuntime()
        self.g = self.lua.globals()
        self.g.decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        self.g.encode = lambda value: json.dumps(to_python(value))
        self.lua.execute(TABLE + BUTTONS)
        self.lua.execute(self.script)
        self.g.prepare(count, rule, multiple)
        return self.g

    def reload(self):
        saved = self.g.onSave()
        self.g.discardCallbacks()
        self.lua.execute(self.script)
        self.g.prepare(2, None, False, saved)

    def status(self, seat=1):
        return self.g.find(f"dz:revival:{seat}").data.Text.Text

    def take(self, color="White"):
        self.g.find("dz:revival:coin").click(color)
        self.g.flush()

    def quantity(self, seat=1, kind=1):
        return self.g.stock(seat, kind).getQuantity()

    def test_instant_and_delayed_inputs_take_one_allowance_per_turn(self):
        g = self.start()
        medal = g.find("dz:revival:coin")
        self.assertEqual(medal.data.Nickname, "Take my free revival")
        self.assertEqual(medal.button.color[4], 0)
        medal.click("White")
        medal.click("White")
        g.flip(medal)
        self.assertEqual(self.quantity(), 4)
        self.assertEqual(self.status(), "Taken")
        self.assertEqual(self.status(2), "Pending")
        self.assertEqual(g.find("dz:revival:count").data.Text.Text, "1 of 2 done")
        g.flip(g.find("dz:order:1"))
        self.reload()
        self.take()
        self.assertEqual(self.quantity(), 4)
        g.step(2)
        g.step(1)
        self.take()
        self.assertEqual(self.quantity(), 4)
        g.step(4)
        self.assertEqual(self.status(), "Pending")
        g.flip(g.find("dz:revival:coin"))
        self.assertEqual(self.quantity(), 6)

    def test_unknown_text_does_not_authorize_an_automatic_count(self):
        for rule in (None, "", "N/A", "3 forces, or 1 if on a Jihad", "You may revive unit 00 for free", "2.5"):
            with self.subTest(rule=rule):
                g = self.start(rule)
                self.take()
                self.assertEqual(self.quantity(), 2)
                self.assertEqual(self.status(), "Pending")
                self.assertTrue(g.onObjectNumberTyped(g.find("dz:order:1"), "White", 3))
                g.flush()
                self.assertEqual(self.quantity(), 5)
                self.assertEqual(self.status(), "Taken")

    def test_flat_allowances_are_bounded_by_available_troops(self):
        for rule, expected in (("2", 2), ("1 force/round", 1), ("1 free revival", 1),
                               ("  2 Troops free to revive. ", 2), ("3 free revives", 3),
                               ("1 force free; normal total limit 3", 1), ("8 troops", 6)):
            with self.subTest(rule=rule):
                self.start(rule)
                self.take()
                self.assertEqual(self.quantity(), 2 + expected)
                self.assertEqual(self.status(), "Taken")

    def test_multiple_types_require_explicit_quantity_and_use_only_the_selection(self):
        g = self.start(multiple=True)
        self.take()
        self.assertEqual(self.quantity(), 2)
        medal = g.find("dz:revival:coin")
        g.turn(medal, 15)
        self.assertEqual(g.play.tanks[1].selected, "2")
        self.assertEqual(g.play.tanks[2].selected, "1")
        self.assertEqual(g.notice, "Forces 2")
        selected = next(o for o in g.getObjects().values()
                        if o.getGMNotes() == "dz:troop:1:2" and o.getQuantity() == 6)
        self.assertTrue(selected.highlighted)
        g.turn(medal, -15, "Red")
        self.assertEqual(g.play.tanks[2].selected, "2")
        g.turn(medal, -15)
        self.assertEqual(g.play.tanks[1].selected, "1")
        self.assertFalse(selected.highlighted)
        g.turn(medal, 15)
        for n in (0, 3, -1, 1.5, 2, 2):
            self.assertTrue(g.onObjectNumberTyped(g.find("dz:order:1"), "White", n))
            g.flush()
            self.assertEqual(self.quantity(1, 2), 4 if n == 2 else 2)
        self.assertEqual(self.quantity(), 2)

    def test_typed_stack_chooses_its_actual_type_and_uses_the_same_claim(self):
        g = self.start(multiple=True)
        pile = next(o for o in g.getObjects().values()
                    if o.getGMNotes() == "dz:troop:1:2" and o.getQuantity() == 6)
        self.assertEqual(g.play.tanks[1].selected, "1")
        for color, number in (("Red", 1), ("White", 3)):
            self.assertTrue(g.onObjectNumberTyped(pile, color, number))
            g.flush()
            self.assertEqual(self.status(), "Pending")
        self.assertTrue(g.onObjectNumberTyped(pile, "White", 2))
        self.assertTrue(g.onObjectNumberTyped(g.find("dz:order:1"), "White", 1))
        g.flush()
        self.assertEqual(g.play.tanks[1].selected, "2")
        self.assertEqual((self.quantity(), self.quantity(1, 2)), (2, 4))
        self.assertEqual(self.status(), "Taken")
        self.assertTrue(g.onObjectNumberTyped(pile, "White", 1))
        g.flush()
        self.assertEqual(self.quantity(1, 2), 4)

    def test_picking_up_the_selected_stack_preserves_the_choice_until_a_turn(self):
        for direction in (15, -15):
            with self.subTest(direction=direction):
                g = self.start(multiple=True)
                medal = g.find("dz:revival:coin")
                g.turn(medal, 15)
                elite = next(o for o in g.getObjects().values()
                             if o.getGMNotes() == "dz:troop:1:2" and o.getQuantity() == 6)
                elite.held_by_color = "Red"
                g.onObjectPickUp("Red", elite)
                g.flush()
                self.assertEqual(g.play.tanks[1].selected, "2")
                self.assertTrue(g.onObjectNumberTyped(medal, "White", 2))
                g.flush()
                self.assertEqual((self.quantity(), self.quantity(1, 2)), (2, 2))
                self.assertEqual(self.status(), "Pending")
                g.turn(medal, direction)
                self.assertEqual(g.play.tanks[1].selected, "1")
                self.assertTrue(g.onObjectNumberTyped(medal, "White", 2))
                g.flush()
                self.assertEqual((self.quantity(), self.quantity(1, 2)), (4, 2))
                self.assertEqual(self.status(), "Taken")

    def test_direct_count_cannot_borrow_from_the_other_face(self):
        g = self.start()
        front = next(o for o in g.getObjects().values()
                     if o.getGMNotes() == "dz:troop:1:1" and o.getQuantity() == 6)
        back = front.takeObject()
        back.setRotation(self.lua.table(0, 180, 180))
        g.dropOn(back, g.find("dz:tanks:1"))
        self.assertTrue(g.onObjectNumberTyped(back, "White", 2))
        g.flush()
        self.assertEqual(self.status(), "Pending")
        self.assertIn("1 troop", g.notice)
        self.assertEqual((self.quantity(), front.getQuantity()), (2, 5))
        self.assertFalse(back.isDestroyed())
        self.assertTrue(g.onObjectNumberTyped(back, "White", 1))
        g.flush()
        self.assertEqual((self.quantity(), front.getQuantity()), (3, 5))
        self.assertTrue(back.isDestroyed())

    def test_paid_singles_follow_the_medal_selection_and_allow_repeats(self):
        g = self.start(multiple=True)
        medal = g.find("dz:revival:coin")
        one = medal.menu["Revive one troop"]
        g.turn(medal, 15)
        for amount in (3, 4):
            one("White")
            g.flush()
            self.assertEqual((self.quantity(), self.quantity(1, 2)), (2, amount))
        self.assertEqual(self.status(), "Taken")
        self.assertEqual(self.status(2), "Pending")
        g.step(2)
        one("White")
        g.flush()
        self.assertEqual(self.quantity(1, 2), 4)

    def test_manual_single_revival_prevents_another_automatic_draw(self):
        g = self.start()
        g.turn(g.find("dz:order:1"), 15)
        self.assertEqual(self.status(), "Passed")
        g.find("dz:revival:coin").menu["Revive one troop"]("White")
        g.flush()
        self.assertEqual(self.quantity(), 3)
        self.assertEqual(self.status(), "Taken")
        g.turn(g.find("dz:order:1"), -15)
        self.take()
        self.assertEqual(self.quantity(), 3)

    def test_manual_mark_and_pass_can_be_corrected_without_moving_troops(self):
        g = self.start("0 troops")
        crest = g.find("dz:order:1")
        self.take()
        g.flip(crest)
        self.assertEqual(self.status(), "Taken")
        g.flip(crest)
        self.assertEqual(self.status(), "Pending")
        g.turn(crest, 15)
        self.assertEqual(self.status(), "Passed")
        self.reload()
        self.assertEqual(self.status(), "Passed")
        g.turn(g.find("dz:order:1"), -15)
        self.assertEqual(self.status(), "Pending")
        self.assertEqual(self.quantity(), 2)

    def test_owner_or_host_of_an_empty_seat_only(self):
        g = self.start()
        red = g.find("dz:order:2")
        for color in ("White", "Grey"):
            g.rotate(red, 0, True, color)
            g.onObjectNumberTyped(red, color, 1)
            g.flush()
            self.assertEqual(self.status(2), "Pending")
        self.take("Grey")
        g.Player.Red.seated = False
        self.take("Red")
        self.assertEqual(self.quantity(2), 2)
        g.onObjectNumberTyped(red, "White", 1)
        g.flush()
        self.assertEqual(self.quantity(2), 3)
        self.assertEqual(self.quantity(), 2)

    def test_battle_blocks_clicks_flips_and_typed_counts(self):
        g = self.start()
        g.play.battle = self.lua.table(stage="preparing", sides=self.lua.table())
        self.take()
        for tag in ("dz:revival:coin", "dz:tanks:1", "dz:order:1"):
            part = g.find(tag)
            g.flip(part)
            g.onObjectNumberTyped(part, "White", 2)
            g.flush()
        self.assertEqual(self.status(), "Pending")
        self.assertEqual(self.quantity(), 2)
        self.assertFalse(to_python(g.play.revival.claims))

    def test_held_or_private_medal_cannot_take_a_revival(self):
        g = self.start()
        medal = g.find("dz:revival:coin")
        medal.held_by_color = "White"
        self.take()
        medal.held_by_color = ""
        medal.zones = self.lua.table(self.lua.table(getGMNotes=lambda: "dz:private"))
        self.take()
        self.assertEqual(self.quantity(), 2)
        self.assertEqual(self.status(), "Pending")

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
            self.assertEqual(tags.count(f"dz:order:{seat}"), 1)
            self.assertEqual(tags.count(f"dz:revival:{seat}"), 1)
        self.assertEqual(g.find("dz:revival:count").data.Text.Text, "1 of 6 done")
        self.take("Red")
        self.assertIn("pass", g.notice)

    def test_blocked_reserve_leaves_claim_available(self):
        g = self.start()
        g.stock(1, 1).setLock(True)
        self.take()
        self.assertEqual(self.status(), "Pending")
        self.assertEqual(self.quantity(), 2)
        g.stock(1, 1).setLock(False)
        self.take()
        self.assertEqual(self.quantity(), 4)

    def test_manual_withdrawal_survives_a_failed_automatic_split(self):
        g = self.start()
        leader = g.casualty(1, "leader")
        g.find("dz:revival:coin").click("White")
        g.onObjectPickUp("White", leader)
        leader.setPosition(self.lua.table(5, 1, -7))
        g.onObjectDrop("White", leader)
        g.stock(1, 1).setLock(True)
        g.flush()
        self.assertEqual(self.status(), "Taken")
        g.stock(1, 1).setLock(False)
        count = self.quantity()
        self.take()
        self.assertEqual(self.quantity(), count)

    def test_load_mid_split_requires_manual_verification(self):
        g = self.start()
        g.find("dz:revival:coin").click("White")
        self.assertEqual(self.status(), "Moving")
        self.reload()
        self.assertEqual(self.status(), "Check")
        g.find("dz:revival:coin").menu["Revive one troop"]("White")
        self.take()
        self.assertEqual(self.quantity(), 2)
        g.flip(g.find("dz:order:1"))
        self.assertEqual(self.status(), "Taken")
        self.take()
        self.assertEqual(self.quantity(), 2)

    def test_whole_stack_to_legacy_bag_waits_for_the_last_tile(self):
        for frames, deposited in ((0, 0), (1, 5), (2, 6)):
            with self.subTest(frames=frames):
                g = self.start("6 troops")
                bag = g.legacyBag()
                g.find("dz:revival:coin").click("White")
                g.flush(frames)
                self.assertEqual(bag.getQuantity(), deposited)
                claim = json.loads(g.onSave())["revival"]["claims"]["1"]
                complete = deposited == 6
                self.assertEqual(claim, {"count": 6} if complete else {"pending": True})
                self.assertEqual(self.status(), "Taken" if complete else "Moving")
                self.reload()
                self.assertEqual(self.status(), "Taken" if complete else "Check")
                self.take()
                self.assertEqual(bag.getQuantity(), deposited)
                remaining = sum(max(1, o.getQuantity()) for o in g.getObjects().values()
                                if o.getGMNotes() == "dz:troop:1:1")
                self.assertEqual(remaining + deposited, 6)

    def test_repair_uses_the_same_claim_and_rejects_stale_clicks(self):
        g = self.start()
        medal = g.find("dz:revival:coin")
        g.find("dz:order:1").destruct()
        medal.destruct()
        g.flush()
        medal.click("White")
        g.flush()
        self.assertEqual(self.quantity(), 2)
        self.take()
        self.assertEqual(self.quantity(), 4)
        g.find("dz:revival:1").destruct()
        g.flush()
        self.assertEqual(self.status(), "Taken")

    def clear_tanks(self, *seats):
        tags = {f"dz:troop:{seat}:1" for seat in seats}
        for piece in list(self.g.getObjects().values()):
            if piece.getGMNotes() in tags and piece.getQuantity() == 6:
                piece.destruct()
        self.g.flush()

    def test_empty_bays_count_without_spending_an_allowance(self):
        g = self.start()
        self.clear_tanks(1)
        self.assertEqual(self.status(), "Clear")
        self.assertEqual(g.pendingSeats(), "2")
        self.assertEqual(g.find("dz:revival:count").data.Text.Text, "1 of 2 done")
        self.reload()
        self.assertEqual(self.status(), "Clear")
        g.casualty(1, "troop")
        self.assertEqual(self.status(), "Pending")
        self.assertEqual(g.pendingSeats(), "1,2")
        self.take()
        self.assertEqual(self.status(), "Taken")
        self.assertEqual(self.quantity(), 3)
        self.clear_tanks(2)
        self.assertEqual(g.pendingSeats(), "")
        g.flip(g.find("dz:phase:2"))
        self.assertEqual(g.play.phaseStep, 2)

    def test_moving_a_leader_only_counts_when_it_leaves_the_tanks(self):
        g = self.start()
        self.clear_tanks(1, 2)
        leader = g.casualty(2, "leader")
        self.assertEqual(g.pendingSeats(), "2")
        for z, status in ((-19, "Pending"), (-13, "Taken")):
            leader.held_by_color = "White"
            g.onObjectPickUp("White", leader)
            g.flush()
            self.assertEqual(g.pendingSeats(), "2")
            leader.held_by_color = ""
            leader.setPosition(self.lua.table(0, 1, z))
            g.onObjectDrop("White", leader)
            g.flush()
            self.assertEqual(self.status(2), status)
        self.assertEqual(g.pendingSeats(), "")
        self.reload()
        self.assertEqual(self.status(), "Clear")
        self.assertEqual(self.status(2), "Taken")

    def test_drawing_a_stack_by_hand_credits_its_faction_once(self):
        g = self.start(multiple=True)
        pile = next(o for o in g.getObjects().values()
                    if o.getGMNotes() == "dz:troop:1:2" and o.getQuantity() == 6)
        g.onObjectPickUp("White", pile)
        pile.setPosition(self.lua.table(6, 1, -6))
        g.onObjectDrop("White", pile)
        g.flush()
        self.assertEqual(self.status(), "Taken")
        self.assertEqual(g.pendingSeats(), "2")
        g.onObjectNumberTyped(g.find("dz:order:1"), "White", 2)
        g.flush()
        self.assertEqual(self.quantity(), 2)
        self.assertEqual(self.quantity(1, 2), 2)

    def test_only_the_standard_phase_shows_the_optional_checklist(self):
        g = self.start(count=16)
        for seat in range(1, 17):
            self.assertEqual(self.status(seat), "Pending")
            label = g.find(f"dz:revival:{seat}").getPosition()
            crest = g.find(f"dz:order:{seat}").getPosition()
            self.assertGreater(math.hypot(label.x, label.z) - math.hypot(crest.x, crest.z), 0.8)
        g.flip(g.find("dz:phase:2"), 20)
        self.assertEqual(g.play.phaseStep, 1)
        g.flip(g.find("dz:phase:2"))
        self.assertEqual(g.play.phaseStep, 2)
        for index in (2, 0):
            g.step(index)
            self.assertFalse(any(o.getGMNotes().startswith("dz:revival:") for o in g.getObjects().values()))


if __name__ == "__main__":
    unittest.main()
