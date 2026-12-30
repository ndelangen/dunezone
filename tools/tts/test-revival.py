"""Use the compiled checklist and real tank splits against the offline TTS table."""

import json
import math
import re
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, to_python


INPUT = """
Player.Action = {PickUp=8, FlipOver=5}
Player.Grey = {color="Grey", seated=false}
local spawn = spawnObjectData
function spawnObjectData(params)
    local o = spawn(params)
    if o.interactable == nil then o.interactable = true end
    o.createButton = function(button) o.button = button end
    o.clearButtons = function() o.button = nil end
    o.click = function(color) return onPlayerAction(Player[color], Player.Action.PickUp, {o}) end
    return o
end
"""

FIXTURE = """
local icon = "/vector/icon/revival_standalone.svg"
local token = "/published/faction-tokens/t/token.jpg"
function tanksArc() return Vats.inner, Vats.outer, Vats.halfAngle end
function dockSharedCase()
    local case = SharedCase.ensure()
    SharedCase.dock(false, false)
    return case
end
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

    def init_table(self, before="", after=""):
        self.lua = LuaRuntime()
        self.g = self.lua.globals()
        self.g.decode = lambda raw: self.lua.table_from(json.loads(raw), recursive=True)
        self.g.encode = lambda value: json.dumps(to_python(value))
        self.lua.execute(TABLE + INPUT + before)
        self.lua.execute(self.script + after)

    def start(self, rule="2 forces", multiple=False, count=2):
        self.init_table()
        self.g.prepare(count, rule, multiple)
        return self.g

    def reload(self):
        saved = self.g.onSave()
        count = self.g.play.count
        self.g.discardCallbacks()
        self.lua.execute(self.script)
        self.g.prepare(count, None, False, saved)

    def assert_status(self, expected, seat=1):
        visible = [piece for piece in self.g.getObjects().values() if piece.getGMNotes() == f"dz:order:{seat}"]
        claim = self.g.play.revival.claims[str(seat)]
        if expected in ("Pending", "Moving", "Check"):
            self.assertEqual(len(visible), 1)
            crest = visible[0]
            self.assertTrue(crest.getLock())
            self.assertTrue(crest.interactable)
            self.assertNotIn("Pending", crest.data.Nickname)
            if expected == "Pending":
                self.assertIsNone(claim)
                self.assertEqual(set(crest.menu.keys()), {"Pass", "Mark as revived"})
            else:
                self.assertTrue(claim.pending)
                self.assertIn("land" if expected == "Moving" else "reserves", crest.data.Description)
        else:
            self.assertFalse(visible)
            if expected == "Clear":
                self.assertIsNone(claim)
            elif expected == "Passed":
                self.assertTrue(claim.passed)
            else:
                self.assertEqual(expected, "Taken")
                self.assertTrue(claim.manual or claim.count or claim.taken)

    def assert_progress(self, expected):
        coin = self.g.find("dz:revival:coin")
        hint = coin.data.Description
        self.assertEqual(re.findall(r"\b\d+ of \d+ done\b", hint), [expected])
        self.assertIn("Right-click to revive one troop. Pay its cost by hand.", hint)

    def take(self, color="White"):
        self.g.find("dz:revival:coin").click(color)
        self.g.flush()

    def quantity(self, seat=1, kind=1):
        return self.g.stock(seat, kind).getQuantity()

    def test_tanks_wait_for_slow_art_then_finish_after_the_revival_tile(self):
        self.init_table(before="""
            Time = setmetatable({}, {__index = function() return now/60 end})
            local spawn = spawnObjectData
            function spawnObjectData(params)
                local pos = params.data.Transform
                assert(pos.posX > 40 and pos.posY < -3 and pos.posZ > 40 and params.data.Locked)
                return spawn(params)
            end
            Wait.condition = function(action, ready)
                local function check()
                    if ready() then action() else Wait.frames(check, 1) end
                end
                check()
            end
        """, after="""
            seats = {"White", "Red"}
            play = {count=2, tanks={{seat=1}, {seat=2}}, inlays={
                {seat=1, color="#AA1200", emblemObj="/obj/emblem/atreides.obj"}
            }}
            completed = 0
            function raiseTanks()
                Tanks.reveal(play, function() completed = completed + 1 end)
            end
            Tanks.start(play, true)
            Revival.phase(play)
        """)
        g = self.g
        tags = ("dz:tanks:rim", "dz:tanks:1", "dz:tanks:2", "dz:revival:coin")
        ids = {tag: g.find(tag).getGUID() for tag in tags}
        plate = g.find("dz:revival:coin")
        plate.loading_custom = True
        g.raiseTanks()
        g.flush(120)
        self.assertEqual(g.completed, 0)
        for tag in tags:
            piece = g.find(tag)
            self.assertLess(piece.getPosition().y, -3, tag)
            self.assertLessEqual({"White", "Red", "Grey", "Black"}, set(piece.hidden.values()), tag)
            self.assertTrue(piece.getLock() and not piece.interactable, tag)
        plate.loading_custom = False
        g.flush(10)
        self.assertFalse(len(g.find("dz:tanks:rim").hidden))
        self.assertIn("Grey", plate.hidden.values())
        g.flush(52)
        self.assertEqual(g.completed, 0)
        self.assertLess(plate.getPosition().y, 0.516)
        g.flush()
        self.assertEqual(g.completed, 1)
        for tag, guid in ids.items():
            piece = g.find(tag)
            self.assertEqual(piece.getGUID(), guid, tag)
            self.assertAlmostEqual(piece.getPosition().y, 0.516 if tag == "dz:revival:coin" else -0.5)
            self.assertFalse(len(piece.hidden), tag)
            self.assertTrue(piece.getLock() and not piece.interactable, tag)
        g.raiseTanks()
        self.assertEqual(g.completed, 2)

    def test_same_medal_locks_and_disables_between_revivals(self):
        g = self.start()
        medal = g.find("dz:revival:coin")
        guid = medal.getGUID()
        click, single = medal.click, medal.menu["Revive one troop"]
        g.step(2)
        for _ in range(2):
            self.assertEqual(g.find("dz:revival:coin").getGUID(), guid)
            self.assertTrue(medal.getLock())
            self.assertFalse(medal.interactable)
            self.assertFalse(medal.tooltip)
            self.assertFalse(list(medal.menu.keys()))
            self.assertIsNone(medal.button)
            self.assertEqual(medal.data.ColorDiffuse.r, 1)
            click("White")
            single("White")
            g.onObjectNumberTyped(medal, "White", 1)
            g.flush()
            self.assertEqual(self.quantity(), 2)
            self.reload()
        g.step(1)
        self.assertEqual(g.find("dz:revival:coin").getGUID(), guid)
        self.assertFalse(medal.getLock())
        self.assertTrue(medal.interactable)
        self.assertTrue(medal.tooltip)
        self.assertEqual(medal.data.ColorDiffuse.r, 1)
        self.assertIsNotNone(medal.menu["Revive one troop"])
        self.take()
        self.assertEqual(self.quantity(), 4)
        self.assert_status("Taken")
        g.step(2)
        self.assertTrue(medal.getLock())
        self.assertIsNone(medal.button)

    def test_locked_medal_and_wide_case_share_a_level_rail_and_restore_the_tray_colour_on_reload(self):
        g = self.start()
        g.step(2)
        left, right = g.find("dz:revival:coin"), g.dockSharedCase()
        self.assertAlmostEqual(left.getPosition().y, right.getPosition().y)
        for piece, radius in ((left, 19.65), (right, 18.795)):
            p = piece.getPosition()
            self.assertAlmostEqual(math.hypot(p.x, p.z), radius)
            self.assertAlmostEqual(piece.getRotation().y, -math.degrees(math.atan2(p.x, -p.z)))
        self.assertGreater(right.getPosition().x, -left.getPosition().x)
        self.assertFalse(left.interactable)
        self.assertTrue(right.interactable)
        self.assertEqual(right.data.Name, "Custom_Model_Bag")
        self.assertEqual(right.data.CustomMesh.TypeIndex, 6)
        self.assertIn("/obj/vats/decks.obj", right.data.CustomMesh.MeshURL)
        self.assertIn("/obj/vats/decks-collider.obj", right.data.CustomMesh.ColliderURL)
        for key in ("DiffuseURL", "MaterialIndex", "CustomShader"):
            self.assertEqual(to_python(left.data.CustomMesh[key]), to_python(right.data.CustomMesh[key]), key)
        left_mark, right_mark = left.data.ChildObjects[1], right.data.ChildObjects[1]
        self.assertIn("/obj/icon/revival_standalone.obj", left_mark.CustomMesh.MeshURL)
        self.assertIn("/obj/decal/tarot-deck.obj", right_mark.CustomMesh.MeshURL)
        self.assertEqual(to_python(left_mark.ColorDiffuse), to_python(right_mark.ColorDiffuse))
        for key in ("ColliderURL", "TypeIndex", "MaterialIndex", "CustomShader", "CastShadows"):
            self.assertEqual(to_python(left_mark.CustomMesh[key]), to_python(right_mark.CustomMesh[key]), key)
        for key in ("posY", "scaleY"):
            self.assertEqual(left_mark.Transform[key], right_mark.Transform[key], key)
        white = dict(r=1, g=1, b=1, a=1)
        self.assertEqual(to_python(left.data.ColorDiffuse), white)
        self.assertEqual(to_python(right.data.ColorDiffuse), white)
        left.setColorTint(self.lua.table(r=120/255, g=134/255, b=135/255, a=1))
        self.reload()
        self.assertEqual(left.getGUID(), g.find("dz:revival:coin").getGUID())
        self.assertEqual(to_python(left.data.ColorDiffuse), white)

    def test_tile_vetoes_drags_and_only_single_picks_revive_the_acting_player(self):
        g = self.start()
        tile, troop = g.find("dz:revival:coin"), g.stock(1, 1)
        for group in ((tile, troop), (troop, tile)):
            self.assertFalse(g.onPlayerAction(g.Player.Red, g.Player.Action.PickUp, self.lua.table(*group)))
        self.assertTrue(g.onPlayerAction(g.Player.Red, g.Player.Action.FlipOver, self.lua.table(tile)))
        self.assertTrue(g.onPlayerAction(g.Player.White, g.Player.Action.PickUp, self.lua.table(troop)))
        drops = []
        tile.held_by_color = "Red"
        tile.drop = lambda: drops.append(tile.getGUID())
        g.onObjectPickUp("Red", tile)
        self.assertEqual(drops, [tile.getGUID()])
        tile.held_by_color = None
        self.assert_status("Pending", 2)
        self.assertFalse(tile.click("Red"))
        g.flush()
        self.assert_status("Taken", 2)
        self.assert_status("Pending", 1)
        self.assertEqual((self.quantity(1), self.quantity(2)), (2, 4))

    def test_instant_and_delayed_inputs_take_one_allowance_per_turn(self):
        g = self.start()
        medal = g.find("dz:revival:coin")
        self.assertEqual(medal.data.Nickname, "Take my free revival")
        self.assertIsNone(medal.button)
        self.assertFalse(medal.click("White"))
        medal.click("White")
        g.flip(medal)
        self.assertEqual(self.quantity(), 4)
        self.assert_status("Taken")
        self.assert_status("Pending", 2)
        self.assert_progress("1 of 2 done")
        self.assertIsNone(medal.menu["Undo revival mark (White)"])
        self.reload()
        self.take()
        self.assertEqual(self.quantity(), 4)
        g.step(2)
        g.step(1)
        self.take()
        self.assertEqual(self.quantity(), 4)
        g.step(4)
        self.assert_status("Pending")
        g.flip(g.find("dz:revival:coin"))
        self.assertEqual(self.quantity(), 6)

    def test_unknown_text_does_not_authorize_an_automatic_count(self):
        for rule in (None, "", "N/A", "3 forces, or 1 if on a Jihad", "You may revive unit 00 for free", "2.5"):
            with self.subTest(rule=rule):
                g = self.start(rule)
                self.take()
                self.assertEqual(self.quantity(), 2)
                self.assert_status("Pending")
                self.assertTrue(g.onObjectNumberTyped(g.find("dz:revival:coin"), "White", 3))
                g.flush()
                self.assertEqual(self.quantity(), 5)
                self.assert_status("Taken")

    def test_flat_allowances_are_bounded_by_available_troops(self):
        for rule, expected in (("2", 2), ("1 force/round", 1), ("1 free revival", 1),
                               ("  2 Troops free to revive. ", 2), ("3 free revives", 3),
                               ("1 force free; normal total limit 3", 1), ("8 troops", 6)):
            with self.subTest(rule=rule):
                self.start(rule)
                self.take()
                self.assertEqual(self.quantity(), 2 + expected)
                self.assert_status("Taken")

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
            self.assertTrue(g.onObjectNumberTyped(medal, "White", n))
            g.flush()
            self.assertEqual(self.quantity(1, 2), 4 if n == 2 else 2)
        self.assertEqual(self.quantity(), 2)

    def test_typed_stack_chooses_its_actual_type_and_uses_the_same_claim(self):
        g = self.start(multiple=True)
        pile = next(o for o in g.getObjects().values()
                    if o.getGMNotes() == "dz:troop:1:2" and o.getQuantity() == 6)
        self.assertEqual(g.play.tanks[1].selected, "1")
        for color, number in (("Grey", 1), ("White", 3)):
            self.assertTrue(g.onObjectNumberTyped(pile, color, number))
            g.flush()
            self.assert_status("Pending")
        self.assertTrue(g.onObjectNumberTyped(pile, "Red", 2))
        self.assertTrue(g.onObjectNumberTyped(g.find("dz:revival:coin"), "White", 1))
        g.flush()
        self.assertEqual(g.play.tanks[1].selected, "2")
        self.assertEqual((self.quantity(), self.quantity(1, 2)), (2, 4))
        self.assertEqual((self.quantity(2), self.quantity(2, 2)), (2, 2))
        self.assert_status("Pending", 2)
        self.assert_status("Taken")
        self.assertTrue(g.onObjectNumberTyped(pile, "White", 1))
        g.flush()
        self.assertEqual(self.quantity(1, 2), 4)

    def test_replacing_the_helper_during_a_split_returns_the_troops(self):
        g = self.start()
        pile = next(o for o in g.getObjects().values()
                    if o.getGMNotes() == "dz:troop:1:1" and o.getQuantity() == 6)
        self.assertTrue(g.onObjectNumberTyped(pile, "Red", 2))
        g.Player.Red.steam_id = "new-player"
        g.flush()
        self.assertEqual(pile.getQuantity(), 6)
        self.assertEqual((self.quantity(1), self.quantity(2)), (2, 2))
        self.assert_status("Pending")
        self.assert_status("Pending", 2)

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
                self.assert_status("Pending")
                g.turn(medal, direction)
                self.assertEqual(g.play.tanks[1].selected, "1")
                self.assertTrue(g.onObjectNumberTyped(medal, "White", 2))
                g.flush()
                self.assertEqual((self.quantity(), self.quantity(1, 2)), (4, 2))
                self.assert_status("Taken")

    def test_direct_count_cannot_borrow_from_the_other_face(self):
        g = self.start()
        front = next(o for o in g.getObjects().values()
                     if o.getGMNotes() == "dz:troop:1:1" and o.getQuantity() == 6)
        back = front.takeObject()
        back.setRotation(self.lua.table(0, 180, 180))
        g.dropOn(back, g.find("dz:tanks:1"))
        self.assertTrue(g.onObjectNumberTyped(back, "White", 2))
        g.flush()
        self.assert_status("Pending")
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
        self.assert_status("Taken")
        self.assert_status("Pending", 2)
        g.step(2)
        one("White")
        g.flush()
        self.assertEqual(self.quantity(1, 2), 4)

    def test_manual_single_revival_prevents_another_automatic_draw(self):
        g = self.start()
        g.find("dz:order:1").menu["Pass"]("White")
        self.assert_status("Passed")
        undo = g.find("dz:revival:coin").menu["Undo pass (White)"]
        g.find("dz:revival:coin").menu["Revive one troop"]("White")
        g.flush()
        self.assertEqual(self.quantity(), 3)
        self.assert_status("Taken")
        undo("White")
        self.assertIsNone(g.find("dz:revival:coin").menu["Undo pass (White)"])
        self.take()
        self.assertEqual(self.quantity(), 3)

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

    def test_blocked_reserve_leaves_claim_available(self):
        g = self.start()
        g.stock(1, 1).setLock(True)
        self.take()
        self.assert_status("Pending")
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
        self.assert_status("Taken")
        g.stock(1, 1).setLock(False)
        count = self.quantity()
        self.take()
        self.assertEqual(self.quantity(), count)

    def test_load_mid_split_requires_manual_verification(self):
        g = self.start()
        g.find("dz:revival:coin").click("White")
        self.assert_status("Moving")
        crest = g.find("dz:order:1")
        for label in ("Pass", "Mark as revived"):
            if crest.menu[label]:
                crest.menu[label]("White")
        self.assert_status("Moving")
        self.reload()
        self.assert_status("Check")
        g.find("dz:revival:coin").menu["Revive one troop"]("White")
        self.take()
        self.assertEqual(self.quantity(), 2)
        crest = g.find("dz:order:1")
        if crest.menu["Pass"]:
            crest.menu["Pass"]("White")
        self.assert_status("Check")
        crest.menu["Mark as revived"]("White")
        self.assert_status("Taken")
        self.take()
        self.assertEqual(self.quantity(), 2)

    def test_hidden_bag_blocks_revival_before_and_during_a_split(self):
        for kind in ("Hand", "FogOfWar"):
            with self.subTest(zone=kind):
                g = self.start()
                bag = g.legacyBag()
                pile = next(o for o in g.getObjects().values() if o.getGMNotes() == "dz:troop:1:1")
                hidden = self.lua.table(self.lua.table(type=kind, getGMNotes=lambda: ""))
                bag.zones = hidden
                self.assertTrue(g.onObjectNumberTyped(pile, "Red", 2))
                self.assertEqual(pile.getQuantity(), 6)
                bag.zones = self.lua.table()
                self.assertTrue(g.onObjectNumberTyped(pile, "Red", 2))
                self.assertEqual(pile.getQuantity(), 4)
                bag.zones = hidden
                g.flush()
                self.assertEqual((pile.getQuantity(), bag.getQuantity()), (6, 0))
                self.assert_status("Pending")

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
                self.assert_status("Taken" if complete else "Moving")
                self.reload()
                self.assert_status("Taken" if complete else "Check")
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
        g.find("dz:order:2").destruct()
        g.flush()
        self.assert_status("Pending", 2)
        self.assert_status("Taken")

    def clear_tanks(self, *seats):
        tags = {f"dz:troop:{seat}:1" for seat in seats}
        for piece in list(self.g.getObjects().values()):
            if piece.getGMNotes() in tags and piece.getQuantity() == 6:
                piece.destruct()
        self.g.flush()

    def test_empty_bays_count_without_spending_an_allowance(self):
        g = self.start()
        self.assert_progress("0 of 2 done")
        self.clear_tanks(1)
        self.assert_status("Clear")
        self.assertEqual(g.pendingSeats(), "2")
        self.assertEqual(g.find("dz:phase:title").data.Text.Text, "Turn 1 / Revival (1 not ready)")
        self.assert_progress("1 of 2 done")
        self.reload()
        self.assert_status("Clear")
        g.casualty(1, "troop")
        self.assert_status("Pending")
        self.assertEqual(g.pendingSeats(), "1,2")
        self.assertEqual(g.find("dz:phase:title").data.Text.Text, "Turn 1 / Revival (2 not ready)")
        self.assert_progress("0 of 2 done")
        self.take()
        self.assert_status("Taken")
        self.assertEqual(self.quantity(), 3)
        self.clear_tanks(2)
        self.assertEqual(g.pendingSeats(), "")
        self.assertEqual(g.find("dz:phase:title").data.Text.Text, "Turn 1 / Revival (all ready)")
        self.assert_progress("2 of 2 done")
        g.find("dz:phase:2").menu["Next phase"]("White")
        g.flush()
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
            self.assert_status(status, 2)
        self.assertEqual(g.pendingSeats(), "")
        self.reload()
        self.assert_status("Clear")
        self.assert_status("Taken", 2)

    def test_drawing_a_stack_by_hand_credits_its_faction_once(self):
        g = self.start(multiple=True)
        pile = next(o for o in g.getObjects().values()
                    if o.getGMNotes() == "dz:troop:1:2" and o.getQuantity() == 6)
        g.onObjectPickUp("White", pile)
        pile.setPosition(self.lua.table(6, 1, -6))
        g.onObjectDrop("White", pile)
        g.flush()
        self.assert_status("Taken")
        self.assertEqual(g.pendingSeats(), "2")
        g.onObjectNumberTyped(g.find("dz:revival:coin"), "White", 2)
        g.flush()
        self.assertEqual(self.quantity(), 2)
        self.assertEqual(self.quantity(1, 2), 2)

    def test_only_the_standard_phase_shows_the_optional_checklist(self):
        g = self.start(count=16)
        for seat in range(1, 17):
            self.assert_status("Pending", seat)
        self.assertFalse(any(o.type == "3DText" and o.getGMNotes().startswith("dz:revival:")
                             for o in g.getObjects().values()))
        g.find("dz:phase:2").menu["Next phase"]("White")
        g.flush(30)
        self.assertEqual(g.play.phaseStep, 1)
        g.find("dz:phase:2").menu["Next phase"]("White")
        g.flush()
        self.assertEqual(g.play.phaseStep, 2)
        for index in (2, 0):
            g.step(index)
            self.assertTrue(g.find("dz:revival:coin").getLock())
            self.assertFalse(any(o.getGMNotes().startswith("dz:order:") for o in g.getObjects().values()))


if __name__ == "__main__":
    unittest.main()
