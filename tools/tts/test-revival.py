"""Use the compiled checklist and real tank splits against the offline TTS table."""

import json
import math
import re
import unittest

from lupa.lua52 import LuaRuntime

from compiled_table import fixture_script, static_url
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
    game.session.seats = Seating.resize(count)
    play = saved and JSON.decode(saved) or {count=count, order={}, tanks={}, phases={
        {id="revival",label="Custom",symbol=icon,before="revival"},
        {id="revival",label="Revival",symbol=icon},
        {id="battle",label="Battle",symbol=icon}
    }, phaseStep=1, storm=0}
    game.session.state.play = play
    if not saved then
        play.map = tile("dz:map", 1, 0, 0).getGUID()
        for i, color in ipairs(game.session.seats) do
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


class RevivalTable(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.script = fixture_script() + FIXTURE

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

    def assert_status_after_reload(self, expected, seat=1):
        self.reload()
        self.assert_status(expected, seat)

    def assert_waiting_crest(self, expected, visible, claim):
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

    def assert_status(self, expected, seat=1):
        visible = [piece for piece in self.g.getObjects().values() if piece.getGMNotes() == f"dz:order:{seat}"]
        claim = self.g.play.revival.claims[str(seat)]
        if expected in ("Pending", "Moving", "Check"):
            return self.assert_waiting_crest(expected, visible, claim)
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


class RevivalTest(RevivalTable):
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
            game.session.seats = {"White", "Red"}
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
        self.assertEqual(right.data.CustomMesh.MeshURL, static_url("/obj/vats/decks.obj"))
        self.assertEqual(right.data.CustomMesh.ColliderURL, static_url("/obj/vats/decks-collider.obj"))
        for key in ("DiffuseURL", "MaterialIndex", "CustomShader"):
            self.assertEqual(to_python(left.data.CustomMesh[key]), to_python(right.data.CustomMesh[key]), key)
        left_mark, right_mark = left.data.ChildObjects[1], right.data.ChildObjects[1]
        self.assertEqual(left_mark.CustomMesh.MeshURL, static_url("/obj/icon/revival_standalone.obj"))
        self.assertEqual(right_mark.CustomMesh.MeshURL, static_url("/obj/decal/tarot-deck.obj"))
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
        self.assert_status_after_reload("Taken")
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

    def test_a_lone_spectating_host_can_revive_a_troop_without_a_grey_seat(self):
        g = self.start()
        self.lua.execute("""
            Player.Grey = nil
            local prior = getmetatable(Player).__index
            getmetatable(Player).__index = function(_, key)
                if key == 'Grey' then error('Grey has no seat') end
                return prior[key]
            end
            function Player.getSpectators()
                return {{color='Grey', host=true, seated=false, steam_id='host'}}
            end
        """)
        pile = next(o for o in g.getObjects().values()
                    if o.getGMNotes() == "dz:troop:1:1" and o.getQuantity() == 6)
        self.assertTrue(g.onObjectNumberTyped(pile, "Grey", 1))
        g.flush()
        self.assert_status("Taken")
        self.assertEqual(self.quantity(), 3)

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


if __name__ == "__main__":
    unittest.main()
