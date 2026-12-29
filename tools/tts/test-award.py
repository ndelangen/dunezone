"""Exercise the central bidder and native hand transfers in the offline table."""

import json
import subprocess
import unittest
from pathlib import Path

from lupa.lua52 import LuaRuntime

from test import TABLE, bid_option_button, to_python


AMBER_BID = "Spice from Amber\nTurn 1 · Bidding · Card 1"
BLUE_BID = "Spice from Blue\nTurn 1 · Bidding · Card 1"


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
function bidButton(label)
    for _, piece in ipairs(getObjects()) do
        if piece.getGMNotes() == "dz:auction:face" then
            for attr, value in (piece.xml or ""):gmatch("<Text ([^>]*)>([^<]*)</Text>") do
                if value == label and attr:find('onClick="Global/bidChoice"', 1, true) then
                    return attr:match('id="([^"]+)"')
                end
            end
        end
    end
end

function bidClick(label, color, frames)
    local id = bidButton(label)
    if id then Decks.choose(play, color or "White", id) end
    flush(frames)
    return id ~= nil
end

function clickOpener(name, color)
    local face = find("dz:auction:face")
    for attr in face.xml:gmatch("<%a+ ([^>]+)>") do
        if attr:match('tooltip="([^"]*)"') == "Start bid at " .. name then
            local id = attr:match('id="([^"]+)"')
            if not id then return false end
            Decks.choose(play, color or "White", id)
            flush()
            return true
        end
    end
    return false
end

function payButton(label)
    local xml = stormXml or ""
    for attr in xml:gmatch("<Button ([^>]*)>") do
        if attr:match('tooltip="([^"]*)"') == label then return attr:match('id="([^"]+)"') end
    end
    for attr, value in xml:gmatch("<Button ([^>]*)>([^<]*)</Button>") do
        if value == label and attr:find('onClick="bidChoice"', 1, true) then
            return attr:match('id="([^"]+)"')
        end
    end
end

function payBid(label, color, frames)
    color = color or "White"
    if not bidClick("Pay", color, 0) then return false end
    local id = payButton(label)
    if id then Decks.choose(play, color, id) end
    flush(frames)
    return id ~= nil
end

function setBid(color, amount)
    local player = Player[color]
    local previous = player.showInputDialog
    player.showInputDialog = function(_, _, respond) respond(tostring(amount), color) end
    local bid = play.bidder
    local label = bid and bid.high and tostring(bid.amount) or "Bid"
    local clicked = bidClick(label, color, 0)
    player.showInputDialog = previous
    return clicked
end

function finishBid(color, frames)
    for _, label in ipairs({"Pass", "Confirm", "Take"}) do
        if bidButton(label) then return bidClick(label, color, frames) end
    end
    flush(frames)
    return false
end

function bidOption(label, color, frames)
    color = color or "White"
    if not bidClick("Options", color, 0) then return false end
    local id = optionButton(label, color)
    if id then Decks.choose(play, color, id) end
    flush(frames)
    return id ~= nil
end

function dealLots(frames)
    if bidButton("Lay out cards") then bidClick("Lay out cards", "White", frames) end
    if not frames and bidButton("Start bidding") then bidClick("Start bidding", "White") end
end

function win(color, amount)
    amount = amount or 3
    local other = color == "White" and "Red" or "White"
    local before = #calls
    if play.bidder.turn ~= (color == "White" and 1 or 2) then finishBid(other) end
    assert(setBid(color, amount))
    finishBid(color)
    if play.bidder.turn then finishBid(other) end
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
        self.game.optionButton = lambda label, color="White": bid_option_button(self.game.stormXml, label, color)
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

    def balances(self, white=9, red=6, bank=20, *, pending=None):
        bags = ("dz:purse:1", "dz:purse:2", "dz:bank")
        self.assertEqual(tuple(self.game.find(tag).getQuantity() for tag in bags), (white, red, bank))
        stacks = [o for o in self.game.getObjects().values() if o.getGMNotes() == "dz:spice"]
        self.assertCountEqual([(o.getName(), max(1, o.getQuantity())) for o in stacks], (pending or {}).items())
        self.assertFalse(any(o.getLock() for o in stacks))

    def test_full_hands_flip_the_crest_without_adding_station_labels(self):
        self.game.spiceCases(9)
        self.reload()
        game = self.game
        for count in range(3):
            with self.subTest(held=count):
                if count:
                    game.receive(game.card(30), "White")
                    game.flush()
                self.assertFalse(any(o.getGMNotes().startswith("dz:receive:") for o in game.getObjects().values()))
                self.assertEqual(game.find("dz:faction:1").is_face_down, count == 2)

    def test_full_winner_gets_a_private_generic_refusal(self):
        self.execute("""
            win("White")
            receive(card(30), "White")
            receive(card(30), "White")
            printToColor = function(text, color) refusal, recipient = text, color end
            finishBid("White")
            assert(#calls == 0)
        """)
        self.assertEqual(self.game.refusal, "Check the winning hand before taking the card.")
        self.assertEqual(self.game.recipient, "White")

    def test_ring_crests_skip_and_rejoin_while_pass_skips_one_turn(self):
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
            finishBid("Red", 1)
            assert(play.bidder.turn == 1 and play.bidder.passed["2"])
            assert(white.highlighted and not red.highlighted and not red.is_face_down)
            white.is_face_down = false
            flush()
            setBid("White", 4)
            assert(white.glow.r > mint.r and not play.bidder.passed["2"])
            Decks.rotate(white, 180, 0, play, 0, 0, "White")
            white.is_face_down = true
            assert(red.highlighted and not white.highlighted and play.bidder.high == 1)
            finishBid("Red")
            assert(not play.bidder.turn and play.bidder.high == 1 and play.bidder.amount == 4)
            assert(not white.highlighted and not red.highlighted)
            assert(white.getPosition().z == first.z and red.getPosition().z == second.z)
        """)

    def test_last_challenger_sitting_out_settles_without_a_pass(self):
        self.game.spiceCases(9)
        self.reload()
        self.execute("""
            local white, red = find("dz:faction:1"), find("dz:faction:2")
            setBid("White", 3)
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

    def test_opener_cannot_bid_before_the_host_starts(self):
        old_raise = self.game.bidButton("+")
        self.assertIsNotNone(old_raise)
        self.prepare_turns()
        self.execute("""
            enter(1)
            assert(bidClick("Lay out cards", "White"))
            assert(play.auction.prepared == play.phaseStep)
        """)
        game = self.game
        opener = game.play.bidder.opener
        color = "White" if opener == 1 else "Red"
        game.Decks.choose(game.play, color, old_raise)
        self.assertFalse(game.setBid(color, 7))
        self.assertFalse(game.bidClick("+", color))
        self.assertEqual((game.play.bidder.turn, game.play.bidder.amount), (opener, 0))
        self.assertTrue(game.bidClick("Start bidding", "White"))
        self.assertTrue(game.setBid(color, 7))
        self.assertEqual(game.play.bidder.amount, 7)

    def test_reentering_bidding_leaves_the_draw_until_the_host_lays_out_cards(self):
        self.prepare_turns()
        self.execute("""
            for step=1,3,2 do
                enter(step)
                assert(draw.getPosition().z == 3.34)
                dealLots()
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
            dealLots()
            assert(draw.getPosition().z == 0)
            draw.destruct()
            refill()
            enter(4)
            enter(5)
            assert(draw.getPosition().z == 3.34)
            dealLots()
            assert(draw.getPosition().z == 0)
        """)

    def test_host_can_start_an_earlier_round_after_skipping_it(self):
        self.prepare_turns()
        self.execute("""
            enter(1)
            enter(2)
            enter(3)
            assert(draw.getPosition().z == 3.34)
            dealLots()
            assert(draw.getPosition().z == 0)
            draw.destruct()
            refill()
        """)
        self.reload()
        self.execute("""
            enter(2)
            enter(1)
            assert(draw.getPosition().z == 3.34)
            dealLots()
            assert(draw.getPosition().z == 0)
        """)

    def test_legacy_round_waits_for_the_host(self):
        self.prepare_turns()
        self.game.play.auction.round = 1
        self.reload()
        self.execute("""
            enter(1)
            assert(draw.getPosition().z == 3.34)
            dealLots()
            assert(draw.getPosition().z == 0)
            draw.destruct()
            refill()
            enter(2)
            enter(3)
            assert(draw.getPosition().z == 3.34)
        """)

    def test_cards_in_the_current_well_do_not_start_or_end_a_manual_auction(self):
        self.game.spiceCases(9)
        self.reload()
        self.execute("""
            assert(bidOption("Manual", "White"))
            assert(not play.bidder and not bidButton("Start bidding"))
            waiting = card(-21.36)
            lot.setPosition({30,2,20})
            Decks.drop(lot, play, "White")
            flush()
            assert(not play.bidder and waiting.getPosition().x == -21.36)
            assert(clickOpener("Blue", "White") and play.bidder.turn == 2)
            waiting.setPosition({-19.03,1,0})
            Decks.drop(waiting, play, "Red")
            flush()
            assert(play.bidder.turn == 2 and bidButton("Pass") and not bidButton("Start bidding"))
            assert(setBid("Red", 4))
            waiting.setPosition({-19.03,1,3.34})
            Decks.drop(waiting, play, "Red")
            flush()
            assert(play.bidder.turn == 2 and play.bidder.amount == 4 and bidButton("Confirm"))
            assert(#calls == 0 and waiting.getPosition().z == 3.34)
        """)

    def test_a_manual_winner_pays_and_the_next_opener_starts_without_dealing(self):
        self.execute("""
            spiceCases(9)
            waiting = pair()
            assert(bidOption("Manual", "White"))
            assert(clickOpener("Amber", "White"))
            win("White", 3)
            assert(not bidButton("Take") and payBid("Pay Blue", "White"))
            assert(not bidButton("Pay") and not bidButton("Take"))
            assert(clickOpener("Blue", "White"))
            assert(play.bidder.turn == 2 and play.bidder.amount == 0)
            assert(#calls == 0 and #hands.White == 0 and #hands.Red == 0)
            assert(waiting.getQuantity() == 2 and waiting.getPosition().x == -21.36)
            assert(lot.getPosition().x == -19.03 and lot.getPosition().z == 0)
        """)
        self.balances(6, pending={"Spice from Amber\nTurn 1 · Bidding · Lot 2": 3})

    def test_guest_can_cancel_a_pending_offer_and_resume(self):
        self.execute("""
            waiting = card(-21.36)
            lot.setPosition({30,2,20})
            Decks.drop(lot, play, "White")
            assert(bidOption("Manual", "Red", 0))
            assert(not play.auction.current and play.auction.count == 0)
            assert(bidOption("Auto", "Red"))
            assert(not play.auction.count and waiting.getPosition().x == -21.36)
            dealLots()
            assert(waiting.getPosition().x == -19.03 and play.bidder.lot == waiting.getGUID())
        """)

    def test_manual_mode_can_be_switched_back_with_no_eligible_factions(self):
        self.game.spiceCases(9)
        self.execute("""
            find("dz:faction:1").is_face_down = true
            find("dz:faction:2").is_face_down = true
        """)
        self.reload()
        self.execute("""
            assert(not play.auction.count and not play.bidder.turn)
            assert(bidOption("Manual", "White"))
            assert(play.auction.count == 0 and not play.bidder)
            assert(bidOption("Auto", "White"))
            assert(not play.auction.count and not play.bidder.turn)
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
            dealLots()
            assert(not play.auction.current)
            untouched()
            local draw = pair()
            draw.setPosition({-19.03, 1, 3.34})
            Decks.phase(play)
            flush()
            dealLots()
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

    def test_reload_removes_legacy_bidding_objects_and_keeps_cards_and_count(self):
        self.execute("""
            oldControls = {}
            for _, tag in ipairs({"dz:bidder:coin", "dz:bidder:turn", "dz:bidder:high", "dz:bidder:hint",
                "dz:bay:auction", "dz:bay:count", "dz:preload:bay:auction", "dz:preload:bay:count"}) do
                oldControls[#oldControls+1] = spawnObjectData({data={Name="BlockSquare", GMNotes=tag}})
            end
            play.auction.count = 1
        """)
        for _ in range(2):
            self.reload()
            self.execute("""
                for _, object in ipairs(oldControls) do assert(object.isDestroyed(), object.getGMNotes()) end
                assert(bidButton("Pass") and play.auction.count == 1)
                assert(lot.getGUID() == play.auction.current and play.bidder.lot == play.auction.current)
            """)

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
        self.assertEqual(len(parked), 12)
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
        for deck in stock:
            self.assertTrue(deck.getPosition().y < 0 and deck.getLock())
            self.assertLessEqual(max(deck.getScale().values()), 0.001)
        game.flush(32)
        self.assertTrue(all(o.getPosition().y > 1.15 and o.getLock() for o in stock))
        self.assertTrue(all(o.getScale().x == 1 for o in stock))
        self.assertGreater(last.getPosition().y, -1)
        self.assertLess(last.getPosition().x, 21.36)
        self.assertEqual(game.completions, 1)
        game.flush()
        self.assertEqual(game.completions, 2)
        for key, piece in parked.items():
            self.assertEqual(game.find("dz:bay:" + key).getGUID(), piece.getGUID())
            self.assertEqual((piece.getLock(), piece.interactable), (True, False))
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
        self.assertTrue(parked["tray:current"].getLock())

    def test_reloading_before_a_slide_starts_settles_the_existing_slots(self):
        parked = self.preload()
        game = self.game
        game.enableClock()
        game.play.opening.index = 3
        game.Decks.setup(game.play)
        game.flush(6)
        self.assertLess(parked["tray:current"].getPosition().y, -4)
        self.reload()
        for key, piece in parked.items():
            self.assertEqual(game.find("dz:bay:" + key).getGUID(), piece.getGUID())
            self.assertGreaterEqual(piece.getPosition().y, -0.5)
            self.assertEqual((piece.getLock(), piece.interactable), (True, False))
            self.assertFalse(len(piece.hidden))

    def test_saved_stations_keep_the_lot_when_replacing_old_outlines(self):
        game = self.game

        def pieces():
            return sorted(o.getGUID() for o in game.getObjects().values() if o.getGMNotes().startswith("dz:bay:"))

        before = pieces()
        self.assertEqual(len(before), 12)
        self.reload()
        self.assertEqual(pieces(), before)
        game.find("dz:bay:tray:current").destruct()
        self.execute("""
            spawnObjectData({data={Name="3DText", GMNotes="dz:bay:current"}})
            spawnObjectData({data={Name="BlockSquare", GMNotes="dz:bay:lines"}})
        """)
        self.reload()
        self.assertEqual(len(pieces()), 12)
        self.assertEqual(len(set(before).intersection(pieces())), 11)
        self.assertTrue(game.find("dz:bay:tray:current").getLock())
        self.assertTrue(game.bidButton("Pass"))
        self.assertEqual(game.play.auction.current, game.lot.getGUID())

    def test_lettered_trays_and_legacy_labels_move_their_piles_once(self):
        self.execute("""
            win("White")
            play.auction.payment = {lot=lot.getGUID(), step=0}
            auction = spawnObjectData({data={Name="BlockSquare", GMNotes="dz:bay:auction"}})
            auction.setPosition({-17.52, .67, -4.5})
            count = spawnObjectData({data={Name="3DText", GMNotes="dz:bay:count"}})
            count.setPosition({-17.52, .54, -5.55})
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
                assert(auction.isDestroyed() and count.isDestroyed())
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

    def test_paid_sale_survives_manual_mode_and_reload(self):
        self.sale()
        game = self.game
        self.assertTrue(game.payBid("Pay Blue", "White"))
        self.balances(6, pending={AMBER_BID: 3})
        self.assertTrue(game.bidOption("Manual", "White"))
        self.reload()
        self.assertIsNone(game.play.bidder)
        self.assertTrue(game.bidOption("Auto", "White"))
        self.assertFalse(game.bidButton("Pay"))
        self.assertEqual((game.play.bidder.high, game.play.bidder.amount), (1, 3))
        game.finishBid("Red")
        self.assertEqual(len(game.calls), 1)
        self.assertEqual(len(game.hands.Red), 0)
        self.assertEqual(game.hands.White[1].getGUID(), game.lot.getGUID())
        self.balances(6, pending={AMBER_BID: 3})

    def test_old_receipt_without_a_winner_never_reopens_bidding(self):
        self.execute("""
            play.auction.payment = {lot=lot.getGUID(), step=0}
            play.bidder = nil
        """)
        self.reload()
        self.assertIsNone(self.game.play.bidder.turn)
        self.assertIsNone(self.game.play.bidder.high)
        self.assertIsNone(self.game.bidButton("Pay"))
        self.assertIsNone(self.game.bidButton("Take"))
        self.assertEqual(len(self.game.calls), 0)

    def test_switching_bidding_modes_during_payment_keeps_the_receipt(self):
        self.sale()
        game = self.game
        self.assertTrue(game.payBid("Pay Blue", "White", 0))
        self.assertTrue(game.bidOption("Manual", "White", 0))
        self.assertTrue(game.bidOption("Auto", "White", 0))
        self.assertEqual((game.play.bidder.high, game.play.bidder.amount), (1, 3))
        self.assertIsNone(game.bidButton("Pay"))
        game.flush()
        self.assertEqual(game.play.auction.payment.recipient, "Red")
        self.balances(6, pending={AMBER_BID: 3})

    def test_paid_recipient_cannot_be_charged_twice(self):
        self.sale()
        game = self.game
        self.assertTrue(game.bidClick("Pay", "White", 0))
        payee = game.payButton("Pay Blue")
        self.assertIsNotNone(payee)
        game.Decks.choose(game.play, "White", payee)
        game.Decks.choose(game.play, "White", payee)
        game.flush()
        self.assertEqual(game.play.auction.payment.recipient, "Red")
        self.balances(6, pending={AMBER_BID: 3})
        self.reload()
        self.assertIsNone(game.bidButton("Pay"))
        game.finishBid("White")
        self.assertEqual(game.hands.White[1].getGUID(), game.lot.getGUID())
        self.balances(6, pending={AMBER_BID: 3})

    def test_next_lot_has_its_own_price_even_for_the_same_winner(self):
        self.execute("waiting = card(-21.36)")
        self.sale()
        game = self.game
        self.assertTrue(game.payBid("Bank", "White"))
        self.balances(6, 6, 23)
        game.finishBid("White")
        game.win("White", 5)
        self.assertTrue(game.payBid("Pay Blue", "White"))
        self.balances(1, bank=23, pending={"Spice from Amber\nTurn 1 · Bidding · Card 2": 5})
        game.finishBid("White")
        self.assertEqual(game.hands.White[2].getGUID(), game.waiting.getGUID())

    def test_recipient_can_collect_two_bids_in_reverse_order(self):
        self.execute("waiting = card(-21.36)")
        self.sale()
        game = self.game
        self.assertTrue(game.payBid("Pay Blue", "White"))
        game.finishBid("White")
        game.win("White", 5)
        self.assertTrue(game.payBid("Pay Blue", "White"))
        second = "Spice from Amber\nTurn 1 · Bidding · Card 2"
        self.balances(1, pending={AMBER_BID: 3, second: 5})
        first_pos, second_pos = game.find(AMBER_BID).getPosition(), game.find(second).getPosition()
        self.assertGreater(first_pos.z, 0)
        self.assertGreater(second_pos.z, 0)
        self.assertNotEqual((first_pos.x, first_pos.z), (second_pos.x, second_pos.z))
        game.dropOn(game.find(second), self.red, "Red")
        self.balances(1, 11, pending={AMBER_BID: 3})
        game.dropOn(game.find(AMBER_BID), self.red, "Red")
        self.balances(1, 14)

    def test_reload_during_transfer_keeps_the_receipt(self):
        self.sale()
        game = self.game
        self.assertTrue(game.payBid("Pay Blue", "White", 0))
        self.reload()
        self.assertEqual(game.play.auction.payment.amount, 3)
        self.assertIsNone(game.play.auction.payment.recipient)
        self.assertIsNone(game.bidButton("Pay"))
        self.assertEqual(self.bank.getQuantity(), 20)

    def test_claiming_without_payment_moves_no_spice(self):
        self.sale()
        self.game.finishBid("White")
        self.assertEqual(self.game.hands.White[1].getGUID(), self.game.lot.getGUID())
        self.balances()

    def test_taking_the_card_invalidates_an_open_payment(self):
        self.execute("waiting = card(-21.36)")
        self.sale()
        game = self.game
        game.bidClick("Pay", "White")
        stale = game.payButton("Bank")
        self.assertIsNotNone(stale)
        game.finishBid("White")
        game.Decks.choose(game.play, "White", stale)
        game.flush()
        self.assertEqual(game.hands.White[1].getGUID(), game.lot.getGUID())
        self.balances()

    def test_other_players_cannot_pay_or_cancel_a_winners_choice(self):
        self.sale("Red")
        game = self.game
        game.bidClick("Pay", "Red")
        target = game.payButton("Bank")
        cancel = game.payButton("Cancel")
        self.assertIsNotNone(target)
        self.assertIsNotNone(cancel)
        game.Decks.choose(game.play, "White", target)
        game.Decks.choose(game.play, "White", cancel)
        game.flush()
        self.balances()
        game.Decks.choose(game.play, "Red", target)
        game.flush()
        self.balances(9, 3, 23)

    def test_a_replacement_player_must_choose_to_pay_again(self):
        self.sale("Red")
        game = self.game
        game.bidClick("Pay", "Red")
        stale = game.payButton("Bank")
        self.assertIsNotNone(stale)
        game.Player.Red.seated = False
        game.onPlayerDisconnect(game.Player.Red)
        game.Player.Red.seated = True
        game.onPlayerChangeColor("Red")
        game.Decks.choose(game.play, "Red", stale)
        game.flush()
        self.balances()
        self.assertTrue(game.payBid("Bank", "Red"))
        self.balances(9, 3, 23)

    def test_save_does_not_authorize_an_unfinished_payment(self):
        self.sale("Red")
        game = self.game
        game.bidClick("Pay", "Red")
        stale = game.payButton("Bank")
        self.assertIsNotNone(stale)
        self.reload()
        game.Decks.choose(game.play, "Red", stale)
        game.flush()
        self.balances()
        self.assertTrue(game.payBid("Pay Amber", "Red"))
        self.balances(red=3, pending={BLUE_BID: 3})

    def test_cancel_keeps_the_sale_available(self):
        self.sale()
        game = self.game
        self.assertTrue(game.payBid("Cancel", "White"))
        self.assertIsNone(game.play.auction.payment)
        self.balances()
        self.assertTrue(game.payBid("Bank", "White"))
        self.balances(6, 6, 23)

    def test_helper_gets_a_private_failure_notice_without_the_winners_balance(self):
        self.sale(funds=2)
        self.execute("""
            notices = {}
            printToColor = function(text, color) notices[color] = text end
        """)
        for payee in ("Bank", "Pay Blue"):
            with self.subTest(payee=payee):
                self.execute("notices = {}")
                self.assertTrue(self.game.payBid(payee, "Red"))
                self.assertEqual(self.game.notices.Red, "Payment failed. No spice moved.")
                self.assertEqual(self.game.notices.White, "There isn't enough loose spice in that case.")
                self.assertIsNone(self.game.play.auction.payment)
                self.balances(2)

    def test_insufficient_spice_can_be_paid_after_receiving_funds(self):
        self.sale(funds=2)
        game = self.game
        self.assertTrue(game.payBid("Bank", "White"))
        self.balances(2)
        self.assertTrue(game.onObjectNumberTyped(self.red, "Red", 1))
        game.dropOn(self.red, self.white, "Red")
        self.balances(2, 5, pending={BLUE_BID: 1})
        self.assertTrue(game.payBid("Bank", "White"))
        self.balances(2, 5, pending={BLUE_BID: 1})
        game.dropOn(game.find(BLUE_BID), self.white)
        self.balances(3, 5)
        self.assertTrue(game.payBid("Bank", "White"))
        self.balances(0, 5, 23)

    def test_disconnect_clears_an_order_from_the_previous_winner(self):
        self.sale("Red")
        game = self.game
        self.assertTrue(game.onObjectNumberTyped(self.red, "Red", 3))
        game.onPlayerDisconnect(game.Player.Red)
        game.dropOn(self.red, self.bank, "Red")
        self.balances()

    def test_split_payment_by_crest_blocks_the_full_price(self):
        self.sale()
        game = self.game
        self.assertTrue(game.onObjectNumberTyped(self.white, "White", 1))
        game.payBid("Bank", "White")
        self.balances()
        game.dropOn(self.white, self.red)
        self.balances(8, pending={AMBER_BID: 1})
        self.reload()
        self.assertEqual(game.play.auction.payment.amount, 3)
        self.assertIsNone(game.play.auction.payment.recipient)
        self.assertIsNone(game.bidButton("Pay"))
        game.finishBid("White")
        self.assertEqual(len(game.hands.White), 1)
        self.balances(8, pending={AMBER_BID: 1})

    def test_unfunded_crest_order_leaves_the_winning_price_available(self):
        self.sale()
        game = self.game
        self.assertTrue(game.onObjectNumberTyped(self.white, "White", 10))
        game.dropOn(self.white, self.red)
        self.balances()
        self.assertTrue(game.payBid("Bank", "White"))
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
                self.sale()
                game = self.game
                game.bidClick("Pay", "White")
                target = game.payButton("Bank")
                self.assertIsNotNone(target)
                self.execute(change)
                game.Decks.choose(game.play, "White", target)
                game.flush()
                self.balances()
                self.assertEqual(len(game.calls), 0)

    def test_winner_takes_one_card_at_a_time(self):
        self.execute("""
            waiting = pair()
            win("White")
            finishBid("Red", 0)
            finishBid("White", 12)
            assert(#calls == 1 and not waiting.isDestroyed() and Decks.dealing())
            flush()
            assert(hands.White[1] == lot and play.bidder.lot == second.getGUID())
            win("Red")
            finishBid("Red")
            assert(hands.Red[1] == second and play.bidder.lot == last.getGUID())
            win("White")
            finishBid("White")
            finishBid("White")
            assert(#calls == 3 and hands.White[2] == last and not play.auction.current)
        """)

    def test_reload_before_and_during_delivery(self):
        self.execute('waiting = card(-21.36) win("Red")')
        self.reload()
        self.execute("""
            assert(#calls == 0)
            Player.Red.seated = false
            finishBid("White", 16)
            assert(#calls == 1 and hands.Red[1] == lot and play.auction.award)
        """)
        self.reload()
        self.execute('assert(#calls == 1 and play.bidder.lot == waiting.getGUID() and not Decks.dealing())')

    def test_stalled_deal_never_replays_or_advances(self):
        self.execute('waiting = card(-21.36) win("White") stall = true finishBid("White", 0)')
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
            finishBid("White", 12)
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
            finishBid("White")
            assert(hands.White[1] == lot and not Decks.dealing())
            assert(waiting.getPosition().x == -21.36 and message:find("set%-aside cards"))
        """)

    def test_waiting_cards_locked_during_delivery(self):
        self.execute("""
            waiting = pair()
            win("White")
            printToAll = function(text) message = text end
            finishBid("White", 1)
            waiting.setLock(true)
            flush()
            assert(hands.White[1] == lot and not Decks.dealing())
            assert(not waiting.isDestroyed() and message:find("set%-aside cards"))
        """)

    def test_host_can_restart_a_won_lot(self):
        self.execute("""
            win("White")
            assert(bidOption("Restart this lot", "White"))
            assert(play.bidder.turn == 1 and play.bidder.amount == 0 and #calls == 0)
        """)

    def test_refusals(self):
        for setup in (
            'finishBid("White") finishBid("Red")',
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
                self.execute('finishBid("White") assert(#calls == 0 and waiting.getPosition().x == -21.36)')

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
            finishBid("Red", 1)
            nextLot.destruct()
            replacement = card(-21.36)
            flush()
            assert(#calls == 1 and hands.Red[1] == waiting and replacement.getPosition().x == -21.36)
        """)


if __name__ == "__main__":
    unittest.main()
