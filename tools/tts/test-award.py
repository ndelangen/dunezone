"""Exercise the central bidder and native hand transfers in the offline table."""

import json
import unittest

from lupa.lua52 import LuaRuntime

from compiled_table import fixture_script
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


class AuctionTable:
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
        self.game.Decks, self.game.play, self.game.Ring = self.execute(
            self.script + "\nreturn Decks, game.session.state.play, Ring"
        )
        self.game.Decks.start(self.game.play)
        self.game.flush()

    def reload(self):
        self.game.saved = self.game.onSave()
        self.game.discardCallbacks()
        self.start()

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


class AwardTest(AuctionTable, unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.script = fixture_script() + """
            game.session.seats = {"White", "Red"}
            game.session.state.play = saved and JSON.decode(saved) or {
                count=2, storm=5, phaseStep=0, phases={{id="bidding"}},
                tanks={{seat=1,name="Amber"},{seat=2,name="Blue"}},
                auction={limits={White=2,Red=3}}
            }
        """

    def setUp(self):
        self.new_table()


class AwardDeliveryTest(AwardTest):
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
