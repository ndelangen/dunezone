"""Exercise the compiled hammer and native hand transfers in the offline table."""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, to_python


FIXTURE = """
local role = "dz:supply:treachery"
calls, hands = {}, {White={}, Red={}}
for color, hand in pairs(hands) do
    Player[color].seated = true
    Player[color].getHandCount = function() return 1 end
    Player[color].getHandObjects = function() return hand end
end
function receive(object, color)
    table.insert(hands[color], object)
    Decks.handChange({type="Hand"}, object, play)
end
function card(x, tag)
    local o = spawnObjectData({data={Name="CardCustom", GMNotes=tag or role,
        Transform={posX=x,posY=1,posZ=0,rotZ=180}}})
    o.deal = function(n, color)
        assert(n == 1 and o.is_face_down)
        table.insert(calls, {object=o, color=color})
        if stall then return end
        o.setPosition({30,2,20})
        Decks.drop(o, play, color)
        Wait.frames(function() receive(o, color) end, 16)
    end
    return o
end
function pair()
    local deck = spawnObjectData({data={Name="Deck", ContainedObjects={{GMNotes=role},{GMNotes=role}},
        Transform={posX=-21.36,posY=1,posZ=0,rotZ=180}}})
    deck.takeObject = function(opts)
        deck.destruct()
        second, last = card(opts.position[1]), card(-21.36)
        Wait.frames(function() opts.callback_function(second) end, 3)
    end
    return deck
end
function hammer(color, frames)
    Decks.rotate(find("dz:bidder:coin"), 180, 0, play, 0, 0, color)
    flush(frames)
end
function win(color, amount)
    amount = amount or 3
    local other = color == "White" and "Red" or "White"
    local before = #calls
    if play.bidder.turn ~= (color == "White" and 1 or 2) then hammer(other) end
    Decks.number(find("dz:bidder:coin"), color, amount, play)
    hammer(color)
    if play.bidder.turn then hammer(other) end
    assert(not play.bidder.turn and play.bidder.amount == amount and #calls == before)
end
function spiceCases(whiteCount)
    local function case(tag, count, x, z)
        local coins = {}
        for i = 1, count do coins[i] = {Name="Custom_Tile", GMNotes="dz:spice"} end
        spawnObjectData({data={Name="Custom_Model_Bag", GMNotes=tag, ContainedObjects=coins,
            Transform={posX=x,posY=1,posZ=z}}})
    end
    for seat, side in ipairs({1, -1}) do
        spawnObjectData({data={Name="Custom_Tile", GMNotes="dz:faction:"..seat,
            Transform={posX=4.67*side,posY=0.74,posZ=-23.4*side}}})
        case("dz:purse:"..seat, seat == 1 and whiteCount or 6, 6.15*side, -28.4*side)
    end
    case("dz:bank", 20, 19.92, 4.5)
end
lot = card(-19.03)
"""


class AwardTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        root = Path(__file__).resolve().parents[2]
        save = json.loads(subprocess.check_output(["bun", "tools/tts/build.ts"], cwd=root))
        cls.script = save["LuaScript"] + """
            seats = {"White", "Red"}
            state.play = saved and JSON.decode(saved) or {
                count=2, storm=5, phaseStep=0, phases={{id="bidding"}},
                tanks={{seat=1,name="Amber"},{seat=2,name="Blue"}},
                auction={limits={White=2,Red=3}}
            }
            return Decks, state.play, Ring
        """

    def setUp(self):
        self.new_table()

    def new_table(self):
        lua = LuaRuntime()
        self.game = lua.globals()
        self.game.decode = lambda raw: lua.table_from(json.loads(raw), recursive=True)
        self.game.encode = lambda value: json.dumps(to_python(value))
        self.execute = lua.execute
        self.execute(TABLE + """
            function enableClock()
                Time = setmetatable({}, {__index = function() return now/60 end})
                function Wait.condition(action, ready, seconds, timeout)
                    local deadline = now + seconds * 60
                    local function check()
                        if ready() then action()
                        elseif now >= deadline then timeout()
                        else Wait.frames(check, 1) end
                    end
                    check()
                end
            end
        """)
        self.execute(FIXTURE)
        self.start()

    def start(self):
        self.game.Decks, self.game.play, self.game.Ring = self.execute(self.script)
        self.game.Decks.start(self.game.play)
        self.game.flush()

    def reload(self):
        self.game.saved = self.game.onSave()
        self.game.discardCallbacks()
        self.start()

    def sale(self, winner="White", funds=9):
        game = self.game
        game.spiceCases(funds)
        game.win(winner)
        self.white = game.find("dz:faction:1")
        self.red = game.find("dz:faction:2")
        self.bank = game.find("dz:bank")
        return game.find("dz:bidder:coin")

    def balances(self, white=9, red=6, bank=20):
        bags = ("dz:purse:1", "dz:purse:2", "dz:bank")
        self.assertEqual(tuple(self.game.find(tag).getQuantity() for tag in bags), (white, red, bank))

    def test_station_labels_keep_hand_sizes_private_while_auto_skips_full_hands(self):
        self.execute("""
            spiceCases(9)
            play.payments = {["dz:faction:2"] = true}
            for seat = 1, 2 do
                spawnObjectData({data={Name="3DText", GMNotes="dz:receive:" .. seat,
                    Text={Text="Bribes   0/4"}, Transform={posX=0,posY=1,posZ=0}}})
            end
        """)
        self.reload()
        game = self.game
        for count in range(3):
            with self.subTest(held=count):
                if count:
                    game.receive(game.card(30), "White")
                    game.flush()
                self.assertEqual(game.find("dz:receive:1").data.Text.Text, "Bribes")
                self.assertEqual(game.find("dz:receive:2").data.Text.Text, "Bribes")
                self.assertEqual(game.find("dz:bay:count").data.Text.Text, "Auto 1" if count == 2 else "Auto 2")

    def test_full_winner_gets_a_private_generic_refusal(self):
        self.execute("""
            win("White")
            receive(card(30), "White")
            receive(card(30), "White")
            printToColor = function(text, color) refusal, recipient = text, color end
            hammer("White")
            assert(#calls == 0)
        """)
        self.assertEqual(self.game.refusal, "Check the winning hand before taking the card.")
        self.assertEqual(self.game.recipient, "White")

    def test_ring_crests_skip_and_rejoin_while_the_hammer_passes_one_turn(self):
        self.execute("""
            spiceCases(9)
            white, red = find("dz:faction:1"), find("dz:faction:2")
            white.highlightOn = function(color) white.highlighted = true white.glow = color end
        """)
        self.reload()
        self.execute("""
            Ring.start(play)
            flush()
            local first, second = white.getPosition(), red.getPosition()
            assert(white.highlighted and not red.highlighted)
            local mint = white.glow
            -- The rotation event arrives before the physical face changes.
            Decks.rotate(white, 180, 0, play, 0, 0, "White")
            assert(play.bidder.turn == 2 and not play.bidder.passed["1"])
            assert(red.highlighted and not white.highlighted)
            white.is_face_down = true
            Decks.rotate(white, 0, 180, play, 0, 0, "White")
            hammer("Red", 1)
            assert(play.bidder.turn == 1 and play.bidder.passed["2"])
            assert(white.highlighted and not red.highlighted and not red.is_face_down)
            white.is_face_down = false
            flush()
            Decks.number(find("dz:bidder:coin"), "White", 4, play)
            assert(white.glow.r > mint.r and not play.bidder.passed["2"])
            Decks.rotate(white, 180, 0, play, 0, 0, "White")
            white.is_face_down = true
            assert(red.highlighted and not white.highlighted and play.bidder.high == 1)
            hammer("Red")
            assert(not play.bidder.turn and play.bidder.high == 1 and play.bidder.amount == 4)
            assert(not white.highlighted and not red.highlighted)
            assert(white.getPosition().z == first.z and red.getPosition().z == second.z)
        """)

    def test_last_challenger_sitting_out_settles_without_a_pass(self):
        self.game.spiceCases(9)
        self.reload()
        self.execute("""
            local white, red = find("dz:faction:1"), find("dz:faction:2")
            Decks.number(find("dz:bidder:coin"), "White", 3, play)
            Decks.rotate(red, 180, 0, play, 0, 0, "Red")
            assert(not play.bidder.turn and play.bidder.high == 1 and not play.bidder.passed["2"])
            assert(not white.highlighted and not red.highlighted and #calls == 0)
        """)

    def test_leaving_bidding_extinguishes_the_active_crest(self):
        self.game.spiceCases(9)
        self.reload()
        self.execute("""
            local white = find("dz:faction:1")
            assert(white.highlighted)
            play.phases[1].id = "storm"
            Decks.phase(play)
            assert(not white.highlighted and not play.bidder)
        """)

    def prepare_turns(self):
        self.execute("""
            lot.destruct()
            play.phases = {{id="storm"}, {id="bidding"}}
            play.auction.count = 1
            function enter(step)
                play.phaseStep = step
                Decks.phase(play)
                flush()
            end
            function refill()
                draw = card(-19.03)
                draw.setPosition({-19.03, 1, 3.34})
            end
            refill()
        """)

    def test_returning_to_either_turn_keeps_empty_lots_empty_until_the_host_flips(self):
        self.prepare_turns()
        self.execute("""
            for step=1,3,2 do
                enter(step)
                assert(draw.getPosition().z == 0)
                draw.destruct()
                refill()
                enter(step + 1)
            end
        """)
        self.reload()
        self.execute("""
            for _, step in ipairs({3, 2, 1, 2, 3}) do
                enter(step)
                assert(draw.getPosition().z == 3.34)
            end
            flip(find("dz:bay:auction"))
            assert(draw.getPosition().z == 0)
            draw.destruct()
            refill()
            enter(4)
            enter(5)
            assert(draw.getPosition().z == 0)
        """)

    def test_a_skipped_auction_can_still_start_after_a_later_turn(self):
        self.prepare_turns()
        self.execute("""
            play.auction.count = 0
            enter(1)
            assert(draw.getPosition().z == 3.34)
            enter(2)
            play.auction.count = 1
            enter(3)
            assert(draw.getPosition().z == 0)
            draw.destruct()
            refill()
        """)
        self.reload()
        self.execute("""
            enter(2)
            enter(1)
            assert(draw.getPosition().z == 0)
        """)

    def test_legacy_save_needs_host_confirmation_for_unrecorded_earlier_auctions(self):
        self.prepare_turns()
        self.game.play.auction.round = 1
        self.reload()
        self.execute("""
            enter(1)
            assert(draw.getPosition().z == 3.34)
            flip(find("dz:bay:auction"))
            assert(draw.getPosition().z == 0)
            draw.destruct()
            refill()
            enter(2)
            enter(3)
            assert(draw.getPosition().z == 3.34)
        """)

    def test_turning_to_manual_keeps_the_trays_but_stops_the_auction(self):
        self.game.spiceCases(9)
        self.reload()
        self.execute("""
            local hammer, white = find("dz:bidder:coin"), find("dz:faction:1")
            local dial = find("dz:bay:auction")
            assert(white.highlighted)
            turn(dial, -15)
            assert(play.auction.count == 1)
            turn(dial, -15)
            assert(dial.data.Nickname:find("Manual") and play.auction.count == 0)
            assert(hammer.isDestroyed() and not white.highlighted and not play.bidder)
            waiting = card(-21.36)
            lot.setPosition({30,2,20})
            Decks.drop(lot, play, "White")
            receive(lot, "White")
            flip(dial)
            assert(waiting.getPosition().x == -21.36 and not play.auction.current)
        """)
        self.reload()
        self.execute("""
            assert(play.auction.count == 0 and not play.bidder)
            waiting.setPosition({-19.31,1,0.2})
            Decks.drop(waiting, play, "Red")
            flush()
            local p = waiting.getPosition()
            assert(p.x == -19.03 and p.z == 0 and waiting.is_face_down)
            assert(not play.bidder and not play.auction.current)
            waiting.setPosition({-19.03,1,3.34})
            Decks.phase(play)
            flush()
            assert(waiting.getPosition().z == 3.34 and #calls == 0)
        """)

    def install_bidding_menu(self):
        self.execute("""
            dial = find("dz:bay:auction")
            dial.clearContextMenu = function() menu = {} end
            dial.addContextMenuItem = function(label, callback) menu[label] = callback end
        """)
        self.reload()

    def test_host_can_cancel_a_pending_offer_and_resume_by_flipping(self):
        self.install_bidding_menu()
        self.execute("""
            menu["Bid by hand"]("Red")
            assert(play.bidder and not play.auction.count)
            waiting = card(-21.36)
            lot.setPosition({30,2,20})
            Decks.drop(lot, play, "White")
            menu["Bid by hand"]("White")
            menu["Use Auto bidding"]("Red")
            assert(not play.bidder and play.auction.count == 0)
            menu["Use Auto bidding"]("White")
            flush()
            assert(not play.auction.count and waiting.getPosition().x == -21.36)
            flip(dial)
            assert(waiting.getPosition().x == -19.03 and play.bidder.lot == waiting.getGUID())
        """)

    def test_auto_zero_is_distinct_from_manual(self):
        self.game.spiceCases(9)
        self.execute("""
            find("dz:faction:1").is_face_down = true
            find("dz:faction:2").is_face_down = true
        """)
        self.reload()
        self.execute("""
            local dial = find("dz:bay:auction")
            assert(dial.data.Nickname:find("Auto 0"))
            turn(dial, -15)
            assert(dial.data.Nickname:find("Manual") and not play.bidder)
            turn(dial, 15)
            assert(dial.data.Nickname:find("Auto 0") and not play.auction.count)
        """)

    def test_auto_deals_leave_the_faction_reserve_alone(self):
        self.execute("""
            lot.destruct()
            local reserve = pair()
            reserve.setPosition({-21.51, 1, -3.49})
            Decks.drop(reserve, play, "Red")
            local function untouched()
                local p = reserve.getPosition()
                assert(not reserve.isDestroyed() and reserve.getQuantity() == 2)
                assert(p.x == -21.36 and p.z == -3.34 and reserve.is_face_down)
            end
            Decks.phase(play)
            flip(find("dz:bay:auction"))
            assert(not play.auction.current)
            untouched()
            local draw = pair()
            draw.setPosition({-19.03, 1, 3.34})
            Decks.phase(play)
            flush()
            assert(draw.isDestroyed() and play.auction.current == second.getGUID())
            for _, card in ipairs({second, last}) do
                assert(play.auction.current == card.getGUID())
                card.setPosition({30,2,20})
                Decks.drop(card, play, "White")
                flush()
            end
            assert(not play.auction.current)
            untouched()
        """)

    def test_saved_hammer_and_captions_clear_the_crests_and_tanks(self):
        self.execute("""
            function checkHammer()
                for _, key in ipairs({"coin", "turn", "high", "hint"}) do
                    local piece = find("dz:bidder:" .. key)
                    local p = piece.getPosition()
                    local r = math.sqrt(p.x ^ 2 + p.z ^ 2)
                    assert(r > 18.3 and r < 21.3)
                    assert(-p.x * math.cos(.61) + p.z * math.sin(.61) > 3)
                    piece.setPosition({-13, p.y, -13.16})
                end
            end
            checkHammer()
        """)
        self.reload()
        self.game.checkHammer()

    def test_tray_emblems_and_card_drops_share_the_same_wells(self):
        game = self.game
        game.lot.destruct()
        game.play.phases[1].id = "storm"
        card = game.card(0)
        occupied = []
        for key, icon, x, z in (
            ("treachery", "projectile", -19.03, 3.34), ("spent", "flip", -21.36, 3.34),
            ("waiting", "bidding_standalone", -21.36, 0), ("current", "hammer", -19.03, 0),
            ("reserve", "hand-receiving", -21.36, -3.34), ("spice", "spice-blow_standalone", 19.03, 6.68),
            ("peekA", "eye", 19.03, 3.34), ("peekB", "eye", 21.36, 3.34),
            ("first", "spice", 19.03, 0), ("second", "spice", 21.36, 0),
            ("storm", "storrm_standalone", 19.03, -3.34), ("used", "storrm_standalone", 21.36, -3.34),
        ):
            well = game.find("dz:bay:tray:" + key)
            self.assertTrue(well.getLock())
            self.assertFalse(well.interactable)
            tray, emblem = to_python(well.data.ChildObjects)
            self.assertIn(f"/icon/{icon}.obj?", emblem["CustomMesh"]["MeshURL"])
            for piece in (tray, emblem):
                self.assertIn("/copperplate/collider.obj?", piece["CustomMesh"]["ColliderURL"])
            mesh = tray["CustomMesh"]
            self.assertIn("/wells/tray.obj?", mesh["MeshURL"])
            self.assertIn("/wells/lot.png?" if key == "current" else "/wells/tray.png?", mesh["DiffuseURL"])
            origin, offset = well.getPosition(), tray["Transform"]
            self.assertAlmostEqual(origin.x + offset["posX"], x)
            self.assertAlmostEqual(origin.y + offset["posY"], 0.5)
            self.assertAlmostEqual(origin.z + offset["posZ"], z)
            for px, pz in occupied:
                self.assertTrue(abs(x - px) >= 2.24 or abs(z - pz) >= 3.10, key)
            occupied.append((x, z))
            for down in (True, False):
                card.is_face_down = down
                card.setPosition({1: x + 0.3, 2: 0.58, 3: z - 0.5})
                game.Decks.drop(card, game.play, "White")
                self.assertEqual(to_python(card.getPosition()), {"x": x, "y": 0.58, "z": z})
                self.assertEqual(card.is_face_down, down)

    def preload(self):
        self.execute("""
            for _, o in ipairs(getObjects()) do
                if o.getGMNotes():match("^dz:bay:") then o.destruct() end
            end
            local spawn = spawnObjectData
            function spawnObjectData(params)
                if (params.data.GMNotes or ""):match("^dz:preload:bay:") then
                    local t = params.data.Transform
                    assert(t.posY < -4 and t.posX > 40 and t.posZ > 40 and params.data.Locked)
                end
                return spawn(params)
            end
            play.opening = {index = 1, steps = {{kind="traitors"}, {kind="treachery"}, {kind="forces"}}}
            for role, z in pairs({spice=6.68,storm=-3.34}) do
                spawnObjectData({data={Name="Deck", GMNotes="dz:supply:"..role,
                    Transform={posX=19.03,posY=1.15,posZ=z,rotZ=180}}})
            end
            Decks.start(play)
        """)
        parked = {o.getGMNotes().removeprefix("dz:preload:bay:"): o for o in self.game.getObjects().values()
                  if o.getGMNotes().startswith("dz:preload:bay:")}
        self.assertEqual(len(parked), 14)
        return parked

    def test_opening_reuses_hidden_slots_and_waits_for_the_last_slide(self):
        parked = self.preload()
        self.reload()
        game = self.game
        game.enableClock()
        self.execute("""
            completions = 0
            function advanceTo(step)
                play.opening.index = step
                Decks.setup(play, false, function() completions = completions + 1 end)
            end
        """)
        game.advanceTo(2)
        self.assertEqual(game.completions, 1)
        for key, piece in parked.items():
            self.assertEqual(game.find("dz:preload:bay:" + key).getGUID(), piece.getGUID())
            self.assertIn("Grey", piece.hidden.values())
            self.assertIn("Red", piece.hidden.values())
            self.assertTrue(piece.getLock() and not piece.interactable)
        last = parked["tray:used"]
        last.loading_custom = True
        game.advanceTo(3)
        game.flush(90)
        self.assertEqual(game.completions, 1)
        self.assertTrue(all(o.getPosition().y < -4 for o in parked.values()))
        last.loading_custom = False
        game.flush(14)
        self.assertGreater(parked["tray:spice"].getPosition().y, -1)
        self.assertLess(last.getPosition().y, -4)
        stock = [game.find("dz:supply:" + role) for role in ("spice", "storm")]
        self.assertTrue(all(o.getPosition().y < -3 and o.getLock() for o in stock))
        game.flush(32)
        self.assertTrue(all(o.getPosition().y > 1.15 and o.getLock() for o in stock))
        self.assertGreater(last.getPosition().y, -1)
        self.assertLess(last.getPosition().x, 21.36)
        self.assertEqual(game.completions, 1)
        game.flush()
        self.assertEqual(game.completions, 2)
        for key, piece in parked.items():
            self.assertEqual(game.find("dz:bay:" + key).getGUID(), piece.getGUID())
            self.assertEqual((piece.getLock(), piece.interactable), (key != "auction", key == "auction"))
            self.assertFalse(len(piece.hidden))
        self.assertEqual(last.getPosition().x, 21.36)
        for deck in stock:
            self.assertAlmostEqual(deck.getPosition().y, 1.15)
            self.assertTrue(deck.is_face_down and not deck.getLock())
        game.advanceTo(3)
        self.assertEqual(game.completions, 3)

    def test_missing_tray_art_does_not_block_setup(self):
        parked = self.preload()
        game = self.game
        game.enableClock()
        parked["tray:used"].loading_custom = True
        self.execute("""
            play.opening.index = 3
            completions = 0
            Decks.setup(play, false, function() completions = completions + 1 end)
        """)
        game.flush(61 * 60)
        self.assertEqual(game.completions, 1)
        self.assertEqual(parked["tray:current"].getPosition().x, -19.03)
        self.assertFalse(parked["auction"].getLock())

    def test_reloading_before_a_slide_starts_settles_the_existing_slots(self):
        parked = self.preload()
        game = self.game
        game.enableClock()
        game.play.opening.index = 3
        game.Decks.setup(game.play)
        game.flush(6)
        self.assertLess(parked["auction"].getPosition().y, -4)
        self.reload()
        for key, piece in parked.items():
            self.assertEqual(game.find("dz:bay:" + key).getGUID(), piece.getGUID())
            self.assertGreaterEqual(piece.getPosition().y, -0.5)
            self.assertEqual((piece.getLock(), piece.interactable), (key != "auction", key == "auction"))
            self.assertFalse(len(piece.hidden))

    def test_saved_stations_keep_the_lot_and_dial_when_replacing_old_outlines(self):
        game = self.game

        def pieces():
            return sorted(o.getGUID() for o in game.getObjects().values() if o.getGMNotes().startswith("dz:bay:"))

        before = pieces()
        self.assertEqual(len(before), 14)
        self.reload()
        self.assertEqual(pieces(), before)
        game.find("dz:bay:tray:current").destruct()
        self.execute("""
            spawnObjectData({data={Name="3DText", GMNotes="dz:bay:current"}})
            spawnObjectData({data={Name="BlockSquare", GMNotes="dz:bay:lines"}})
        """)
        self.reload()
        self.assertEqual(len(pieces()), 14)
        self.assertEqual(len(set(before).intersection(pieces())), 13)
        self.assertTrue(game.find("dz:bay:tray:current").getLock())
        self.assertTrue(game.find("dz:bay:auction").interactable)
        self.assertEqual(game.play.auction.current, game.lot.getGUID())

    def test_old_auction_coin_upgrades_once_and_keeps_the_count(self):
        self.execute("""
            local dial = find("dz:bay:auction")
            turn(dial, -15)
            dial.destruct()
            oldDial = spawnObjectData({data={Name="backgammon_piece_white", GMNotes="dz:bay:auction"}})
            oldCount = find("dz:bay:count")
        """)
        self.reload()
        game = self.game
        self.assertTrue(game.oldDial.isDestroyed() and game.oldCount.isDestroyed())
        dial, count = game.find("dz:bay:auction"), game.find("dz:bay:count")
        self.assertIn("/obj/medal/face.obj?", dial.data.CustomMesh.MeshURL)
        emblem, = to_python(dial.data.ChildObjects)
        self.assertIn("/obj/icon/bidding-phase.obj?", emblem["CustomMesh"]["MeshURL"])
        self.assertGreater(emblem["ColorDiffuse"]["r"], 3 * dial.data.ColorDiffuse.r)
        self.assertEqual(count.data.Text.Text, "Deal 1")
        game.turn(dial, 15)
        self.assertEqual(count.data.Text.Text, "Auto 2")
        self.reload()
        self.assertEqual(game.find("dz:bay:auction").getGUID(), dial.getGUID())

    def test_lettered_trays_and_legacy_labels_move_their_piles_once(self):
        self.execute("""
            win("White")
            play.auction.payment = {lot=lot.getGUID(), step=0}
            auction = find("dz:bay:auction")
            auction.setPosition({-17.52, .67, -4.5})
            find("dz:bay:count").setPosition({-17.52, .54, -5.55})
            extras = spawnObjectData({data={Name="Custom_Model_Bag", GMNotes="dz:case"}})
            extras.setPosition({-19.92, .91, -4.5})
            old = {
                current={-17.52,0,lot}, waiting={-19.92,0,pair()},
                treachery={-17.52,4.5}, spent={-19.92,4.5},
                spice={17.52,4.5}, first={17.52,0}, second={17.52,-4.5},
                storm={19.92,0}, used={19.92,-4.5}
            }
            old.waiting[3].data.ContainedObjects[1].GUID = "top"
            for key, slot in pairs(old) do
                local label = find("dz:bay:tray:" .. key)
                if key == "current" then label.setGMNotes("dz:bay:current") end
                label.setPosition({slot[1], -.59, slot[2] - 1.95})
                local piece = slot[3] or card(0)
                piece.setPosition({slot[1] + .01, 1.18, slot[2]})
                piece.setRotation({0, 173, slot[3] and 180 or 0})
                slot.guid, slot.down = piece.getGUID(), piece.is_face_down
            end
            play.weather = {step=0, second=true}
        """)
        for _ in range(2):
            self.reload()
            self.execute("""
                for key, slot in pairs(old) do
                    local well = find("dz:bay:tray:" .. key).getPosition()
                    local piece = getObjectFromGUID(slot.guid)
                    local p = piece.getPosition()
                    assert(p.x == well.x and p.z == well.z and p.y == 1.18, key)
                    assert(piece.getRotation().y == 173 and piece.is_face_down == slot.down)
                end
                assert(old.waiting[3].data.ContainedObjects[1].GUID == "top")
                assert(play.auction.current == lot.getGUID() and play.bidder.high == 1)
                assert(play.bidder.amount == 3 and not play.bidder.turn and play.weather.second)
                assert(play.auction.payment.winner == 1 and play.auction.payment.amount == 3)
                assert(auction.getPosition().x == -19.03 and auction.getPosition().z == -3.34)
                assert(find("dz:bay:count").getPosition().z == -4.39)
                assert(extras.getPosition().x == -19.03 and extras.getPosition().z == 6.68)
            """)

    def test_old_coordinates_without_matching_furniture_do_not_move_cards(self):
        self.execute("""
            spare = card(-17.52)
            spare.setPosition({-17.52, .66, 4.5})
            other = card(17.52)
            other.setPosition({17.52, .66, 4.7})
            find("dz:bay:tray:spice").setPosition({17.52, -.59, 4.5 - 1.95})
        """)
        self.reload()
        self.execute("""
            assert(spare.getPosition().x == -17.52 and spare.getPosition().z == 4.5)
            assert(other.getPosition().x == 17.52 and other.getPosition().z == 4.7)
        """)

    def test_manual_then_auto_preserves_the_original_sale_across_a_reload(self):
        game = self.game
        hammer = self.sale()
        game.turn(hammer, 15)
        game.dropOn(hammer, self.red)
        dial = game.find("dz:bay:auction")
        game.turn(dial, -15)
        game.turn(dial, -15)
        self.assertTrue(hammer.isDestroyed())
        self.reload()
        game.turn(dial, 15)
        game.turn(dial, 15)
        hammer = game.find("dz:bidder:coin")
        game.dropOn(hammer, self.red)
        game.Decks.number(hammer, "Red", 5, game.play)
        game.hammer("Red")
        self.assertEqual(len(game.calls), 0)
        self.assertEqual((game.play.bidder.high, game.play.bidder.amount), (1, 3))
        self.assertIn("Paid 3 to Red", hammer.data.Nickname)
        game.hammer("White")
        self.assertEqual(game.hands.White[1].getGUID(), game.lot.getGUID())
        self.balances(6, 9)

    def test_old_receipt_without_a_winner_never_reopens_bidding(self):
        self.execute("""
            play.auction.payment = {lot=lot.getGUID(), step=0}
            play.bidder = nil
        """)
        self.reload()
        self.execute("""
            local coin = find("dz:bidder:coin")
            Decks.number(coin, "Red", 5, play)
            hammer("White")
            hammer("Red")
            assert(not play.bidder.turn and not play.bidder.high and #calls == 0)
            assert(coin.data.Nickname:find("Winner unknown"))
        """)

    def test_manual_then_auto_during_payment_keeps_the_receipt_on_the_new_hammer(self):
        self.install_bidding_menu()
        game = self.game
        hammer = self.sale()
        game.turn(hammer, 15)
        game.dropOn(hammer, self.red, "White", 0)
        self.execute("""
            menu["Bid by hand"]("White")
            menu["Use Auto bidding"]("White")
            assert(not play.bidder.turn and play.bidder.high == 1)
            assert(find("dz:bidder:hint").data.Text.Text == "Moving spice")
        """)
        game.flush()
        self.assertIn("Paid 3 to Red", game.find("dz:bidder:coin").data.Nickname)
        self.balances(6, 9)

    def test_another_player_cannot_cancel_the_winners_armed_payment(self):
        game = self.game
        hammer = self.sale()
        game.turn(hammer, 15)
        game.dropOn(hammer, self.bank, "Red")
        self.balances()
        game.dropOn(hammer, self.red, "White")
        self.balances(6, 9)

    def test_pay_recipient_once_then_take_the_card(self):
        game = self.game
        hammer = self.sale()
        home = to_python(hammer.getPosition())
        game.turn(hammer, 15)
        self.balances()
        game.dropOn(hammer, self.red)
        self.balances(6, 9)
        self.assertEqual(to_python(hammer.getPosition()), home)
        self.assertEqual(len(game.calls), 0)
        game.turn(hammer, -15)
        game.dropOn(hammer, self.bank)
        self.balances(6, 9)
        self.reload()
        hammer = game.find("dz:bidder:coin")
        game.turn(hammer, 15)
        game.dropOn(hammer, self.bank)
        self.balances(6, 9)
        game.flip(hammer)
        self.assertEqual(game.hands.White[1].getGUID(), game.lot.getGUID())
        self.balances(6, 9)

    def test_next_lot_has_its_own_price_even_for_the_same_winner(self):
        game = self.game
        self.execute("waiting = card(-21.36)")
        hammer = self.sale()
        game.turn(hammer, -15)
        game.dropOn(hammer, self.bank)
        self.balances(6, 6, 23)
        game.flip(hammer)
        game.win("White", 5)
        game.turn(hammer, 15)
        game.dropOn(hammer, self.red)
        self.balances(1, 11, 23)
        game.flip(hammer)
        self.assertEqual(game.hands.White[2].getGUID(), game.waiting.getGUID())

    def test_second_drop_before_the_coins_land_cannot_pay_twice(self):
        game = self.game
        hammer = self.sale()
        game.turn(hammer, 15)
        game.dropOn(hammer, self.red, "White", 0)
        self.assertIn("3 spice", hammer.data.Nickname)
        self.assertEqual(game.find("dz:bidder:hint").data.Text.Text, "Moving spice")
        game.rotate(hammer, 15, False, "White", 0)
        game.dropOn(hammer, self.bank)
        self.balances(6, 9)
        self.assertIn("Paid 3 to Red", hammer.data.Nickname)

    def test_reload_during_transfer_prompts_a_check_without_offering_to_pay_twice(self):
        game = self.game
        hammer = self.sale()
        game.turn(hammer, 15)
        game.dropOn(hammer, self.red, "White", 0)
        self.reload()
        hammer = game.find("dz:bidder:coin")
        self.assertIn("3 spice", hammer.data.Nickname)
        self.assertIn("Check payment", game.find("dz:bidder:hint").data.Text.Text)
        game.turn(hammer, 15)
        game.dropOn(hammer, self.bank)
        self.assertEqual(self.bank.getQuantity(), 20)

    def test_claiming_without_payment_moves_no_spice(self):
        game = self.game
        hammer = self.sale()
        game.flip(hammer)
        self.assertEqual(game.hands.White[1].getGUID(), game.lot.getGUID())
        self.balances()

    def test_flip_while_armed_takes_the_card_and_cancels_payment(self):
        game = self.game
        self.execute("waiting = card(-21.36)")
        hammer = self.sale()
        game.turn(hammer, -15)
        game.flip(hammer)
        self.assertEqual(game.hands.White[1].getGUID(), game.lot.getGUID())
        self.balances()
        game.dropOn(hammer, self.bank)
        self.balances()

    def test_only_the_winner_can_arm_or_deliver_payment(self):
        game = self.game
        hammer = self.sale("Red")
        game.turn(hammer, 15)
        game.dropOn(hammer, self.bank, "Red")
        self.balances()
        for seated in (True, False):
            game.Player.Red.seated = seated
            game.turn(hammer, 15)
            game.dropOn(hammer, self.bank)
            self.balances()
        game.Player.Red.seated = True
        game.turn(hammer, 15, "Red")
        game.dropOn(hammer, self.bank, "White")
        self.balances()

    def test_other_players_cannot_cancel_or_claim_by_turning_the_hammer(self):
        game = self.game
        hammer = self.sale()
        game.turn(hammer, 15)
        game.turn(hammer, -15, "Red")
        game.rotate(hammer, 0, True, "Red")
        self.balances()
        self.assertEqual(len(game.calls), 0)
        game.dropOn(hammer, self.bank)
        self.balances(6, 6, 23)

    def test_late_events_from_a_vacated_color_cannot_arm_or_pay(self):
        for stale in ("turn", "drop"):
            with self.subTest(stale=stale):
                self.new_table()
                game = self.game
                hammer = self.sale("Red")
                game.Player.Red.seated = stale != "turn"
                game.turn(hammer, 15, "Red")
                game.Player.Red.seated = stale != "drop"
                game.dropOn(hammer, self.bank, "Red")
                self.balances()

    def test_a_replacement_player_must_choose_to_pay_again(self):
        game = self.game
        hammer = self.sale("Red")
        game.turn(hammer, -15, "Red")
        game.Player.Red.seated = False
        game.onPlayerDisconnect(game.Player.Red)
        game.Player.Red.seated = True
        game.onPlayerChangeColor("Red")
        game.dropOn(hammer, self.bank, "Red")
        self.balances()
        game.turn(hammer, 15, "Red")
        game.dropOn(hammer, self.bank, "Red")
        self.balances(9, 3, 23)

    def test_save_does_not_authorize_an_unfinished_payment(self):
        game = self.game
        game.turn(self.sale("Red"), 15, "Red")
        self.reload()
        hammer = game.find("dz:bidder:coin")
        game.dropOn(hammer, self.bank, "Red")
        self.balances()
        game.turn(hammer, -15, "Red")
        game.dropOn(hammer, self.white, "Red")
        self.balances(12, 3)

    def test_off_target_own_crest_or_second_turn_cancels(self):
        for action in ("miss", "own", "turn"):
            with self.subTest(action=action):
                self.new_table()
                game = self.game
                hammer = self.sale()
                game.turn(hammer, 15)
                if action == "turn":
                    game.turn(hammer, -15)
                else:
                    game.dropOn(hammer, self.white if action == "own" else game.find("dz:purse:1"))
                game.dropOn(hammer, self.bank)
                self.balances()
                game.turn(hammer, 15)
                game.dropOn(hammer, self.bank)
                self.balances(6, 6, 23)

    def test_insufficient_spice_can_be_paid_after_receiving_funds(self):
        game = self.game
        hammer = self.sale(funds=2)
        game.turn(hammer, 15)
        game.dropOn(hammer, self.bank)
        self.balances(2)
        self.assertTrue(game.onObjectNumberTyped(self.red, "Red", 1))
        game.dropOn(self.red, self.white, "Red")
        self.balances(3, 5)
        game.turn(hammer, 15)
        game.dropOn(hammer, self.bank)
        self.balances(0, 5, 23)

    def test_disconnect_clears_an_order_from_the_previous_winner(self):
        self.sale("Red")
        game = self.game
        self.assertTrue(game.onObjectNumberTyped(self.red, "Red", 3))
        game.onPlayerDisconnect(game.Player.Red)
        game.dropOn(self.red, self.bank, "Red")
        self.balances()

    def test_split_payment_by_crest_blocks_the_full_price(self):
        game = self.game
        hammer = self.sale()
        self.assertTrue(game.onObjectNumberTyped(self.white, "White", 1))
        game.turn(hammer, 15)
        game.dropOn(hammer, self.bank)
        self.balances()
        game.dropOn(self.white, self.red)
        self.balances(8, 7)
        self.assertIn("3 spice", hammer.data.Nickname)
        self.assertIn("Check payment", game.find("dz:bidder:hint").data.Text.Text)
        self.reload()
        hammer = game.find("dz:bidder:coin")
        game.turn(hammer, 15)
        game.dropOn(hammer, self.bank)
        self.balances(8, 7)
        self.assertIn("3 spice", hammer.data.Nickname)
        self.assertIn("Check payment", game.find("dz:bidder:hint").data.Text.Text)
        game.flip(hammer)
        self.assertEqual(len(game.hands.White), 1)

    def test_unfunded_crest_order_leaves_the_winning_price_available(self):
        game = self.game
        hammer = self.sale()
        self.assertTrue(game.onObjectNumberTyped(self.white, "White", 10))
        game.dropOn(self.white, self.red)
        self.balances()
        game.turn(hammer, 15)
        game.dropOn(hammer, self.bank)
        self.balances(6, 6, 23)

    def test_changed_or_held_lot_cannot_be_paid_for(self):
        for change in (
            'lot.destruct() card(-19.03)',
            'lot.held_by_color = "White"',
            'lot.setPosition({30,2,20})',
            'lot.is_face_down = false',
            'card(-19.03)',
        ):
            with self.subTest(change=change):
                self.new_table()
                game = self.game
                hammer = self.sale()
                game.turn(hammer, 15)
                self.execute(change)
                game.dropOn(hammer, self.bank)
                self.balances()
                self.assertEqual(len(game.calls), 0)

    def test_winner_takes_one_card_at_a_time(self):
        self.execute("""
            waiting = pair()
            win("White")
            hammer("Red")
            assert(#calls == 0)
            hammer("White", 0)
            hammer("White", 12)
            assert(#calls == 1 and not waiting.isDestroyed() and Decks.dealing())
            flush()
            assert(hands.White[1] == lot and play.bidder.lot == second.getGUID())
            win("Red")
            hammer("Red")
            assert(hands.Red[1] == second and play.bidder.lot == last.getGUID())
            win("White")
            hammer("White")
            hammer("White")
            assert(#calls == 3 and hands.White[2] == last and not play.auction.current)
        """)

    def test_reload_before_and_during_delivery(self):
        self.execute('waiting = card(-21.36) win("Red")')
        self.reload()
        self.execute("""
            hammer("White")
            assert(#calls == 0)
            Player.Red.seated = false
            hammer("White", 16)
            assert(#calls == 1 and hands.Red[1] == lot and play.auction.award)
        """)
        self.reload()
        self.execute('assert(#calls == 1 and play.bidder.lot == waiting.getGUID() and not Decks.dealing())')

    def test_stalled_deal_never_replays_or_advances(self):
        self.execute('waiting = card(-21.36) win("White") stall = true hammer("White", 0)')
        self.reload()
        self.execute('assert(#calls == 1 and waiting.getPosition().x == -21.36 and not Decks.dealing())')

    def test_hand_reports_delivery_before_card_leaves_the_well(self):
        self.execute("""
            waiting = card(-21.36)
            win("White")
            lot.deal = function(n, color)
                receive(lot, color)
                Wait.frames(function() lot.setPosition({30,2,20}) end, 16)
            end
            hammer("White", 12)
            assert(Decks.dealing() and waiting.getPosition().x == -21.36)
            flush()
            assert(play.bidder.lot == waiting.getGUID() and not Decks.dealing())
        """)

    def test_slow_departure_keeps_the_waiting_pile_and_explains_how_to_continue(self):
        self.execute("""
            waiting = card(-21.36)
            win("White")
            printToAll = function(text) message = text end
            lot.deal = function(n, color)
                receive(lot, color)
                Wait.frames(function() lot.setPosition({30,2,20}) end, 150)
            end
            hammer("White")
            assert(hands.White[1] == lot and not Decks.dealing())
            assert(waiting.getPosition().x == -21.36 and message:find("flip the bidding coin"))
        """)

    def test_waiting_cards_locked_during_delivery(self):
        self.execute("""
            waiting = pair()
            win("White")
            printToAll = function(text) message = text end
            hammer("White", 1)
            waiting.setLock(true)
            flush()
            assert(hands.White[1] == lot and not Decks.dealing())
            assert(not waiting.isDestroyed() and message:find("flip the bidding coin"))
        """)

    def test_host_can_restart_a_won_lot(self):
        self.execute("""
            win("White")
            local crest = spawnObjectData({data={GMNotes="dz:faction:2",
                Transform={posX=20,posY=1,posZ=12}}})
            local hammer = find("dz:bidder:coin")
            hammer.setPosition({20,2,12})
            Decks.drop(hammer, play, "White")
            flush()
            assert(play.bidder.turn == 2 and play.bidder.amount == 0 and #calls == 0)
        """)

    def test_refusals(self):
        for setup in (
            'hammer("White") hammer("Red")',
            'win("White") lot.destruct() card(-19.03)',
            'win("White") card(-19.03)',
            'win("White") card(-21.36)',
            'win("White") lot.is_face_down = false',
            'win("White") lot.held_by_color = "White"',
            'win("White") lot.setLock(true)',
            'win("White") waiting.data.GMNotes = "dz:traitor"',
            'win("White") Player.White.getHandCount = function() return 0 end',
            'win("White") receive(card(30), "White") receive(card(30), "White")',
        ):
            with self.subTest(setup=setup):
                self.new_table()
                self.execute('waiting = card(-21.36) ' + setup)
                self.execute('hammer("White") assert(#calls == 0 and waiting.getPosition().x == -21.36)')

    def test_manual_take_and_changed_waiting_pile(self):
        self.execute("""
            waiting = card(-21.36)
            win("White")
            lot.setPosition({30,1,20})
            Decks.drop(lot, play, "White")
            flush()
            assert(#calls == 0 and play.bidder.lot == waiting.getGUID())
            nextLot = card(-21.36)
            win("Red")
            hammer("Red", 1)
            nextLot.destruct()
            replacement = card(-21.36)
            flush()
            assert(#calls == 1 and hands.Red[1] == waiting and replacement.getPosition().x == -21.36)
        """)


if __name__ == "__main__":
    unittest.main()
