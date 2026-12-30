"""Follow each treachery card through a deal, successive offers and a no-sale return."""

import unittest
from enum import Enum, auto
from importlib import import_module


award = import_module("test-award")


PILES = """
lot.destruct()
enableClock()
local tag = "dz:supply:treachery"
local function stack(cards, slot, height)
    local point = find("dz:bay:tray:" .. slot).getPosition()
    local data = #cards == 1 and cards[1] or {Name="Deck", GMNotes=tag, ContainedObjects=cards}
    if #cards > 1 then
        data.DeckIDs = {}
        for i, card in ipairs(cards) do data.DeckIDs[i] = card.CardID end
    end
    data.Transform = {posX=point.x, posY=height or 1, posZ=point.z, rotY=180, rotZ=180}
    local pile = spawnObjectData({data=data})
    if pile.type == "Deck" then
        -- New TTS cards can have no GUID until someone draws them.
        pile.getObjects = function()
            local members = {}
            for i, card in ipairs(cards) do
                members[i] = {guid=card.GUID or "", index=i-1, gm_notes=card.GMNotes}
            end
            return members
        end
        local take = pile.takeObject
        pile.takeObject = function(opts)
            if deferSplit and opts.index == #cards - 1 then return end
            if opts.top == false and not opts.guid and not opts.index then opts.index = #cards - 1 end
            -- In TTS the rotation lands before is_face_down catches up.
            local callback = opts.callback_function
            if opts.index == 0 and callback then
                opts.callback_function = function(piece)
                    piece.is_face_down = false
                    callback(piece)
                end
            end
            return take(opts)
        end
        pile.cut = function(count)
            assert(count >= 2 and count <= #cards - 2)
            if deferSplit then return end
            local top = {}
            for i = 1, #cards - count do top[i] = table.remove(cards, 1) end
            pile.destruct()
            local lower, upper = stack(cards, slot), stack(top, slot, 1.5)
            lower.spawning, upper.spawning = true, true
            Wait.frames(function() lower.spawning, upper.spawning = false, false end, 1)
            if reverseCut then return {upper, lower} end
            return {lower, upper}
        end
    end
    return pile
end

function pack(slot, size, offset)
    local cards = {}
    for i = 1, size do
        -- Empty States makes the table double retain each member GUID on extraction.
        cards[i] = {Name="CardCustom", GMNotes=tag, CardID=offset+i, States={}, Transform={rotZ=180}}
        if not fresh then
            cards[i].GUID = tostring(offset+i)
            -- Three copies of each face share the same printed card ID.
            cards[i].CardID = offset + math.ceil(i/3) * 100
        end
    end
    return stack(cards, slot)
end

function at(slot)
    local point, found = find("dz:bay:tray:" .. slot).getPosition()
    for _, piece in ipairs(getObjects()) do
        if piece.type == "Deck" or piece.type == "Card" then
            local p = piece.getPosition()
            if math.abs(p.x-point.x) < 0.1 and math.abs(p.z-point.z) < 0.1 then
                assert(not found, "Overlapping piles at " .. slot)
                found = piece
            end
        end
    end
    return found
end

function takeLot()
    local current = at("current")
    current.setPosition({30,2,20})
    Decks.drop(current, play, "White")
    flush()
end

function passBid(frames)
    assert(play.bidder.turn)
    assert(finishBid(play.bidder.turn == 1 and "White" or "Red", frames))
end
"""


class Cut(Enum):
    NORMAL = auto()
    REVERSED = auto()
    PENDING = auto()


class AuctionOrderTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        award.AwardTest.setUpClass()

    def prepare(self, size, count, fresh=False, cut=Cut.NORMAL):
        self.table = award.AwardTest()
        self.table.new_table()
        self.table.execute(PILES)
        game = self.game = self.table.game
        game.reverseCut = cut is Cut.REVERSED
        game.fresh = fresh
        game.deferSplit = cut is Cut.PENDING
        game.pack("treachery", size, 100000)
        game.pack("reserve", 2, 200000)
        game.play.auction.count = count
        game.Decks.phase(game.play)
        self.cards = [str(100001 + i) for i in range(size)]

    def open(self, size, count, fresh=False, cut=Cut.NORMAL):
        self.prepare(size, count, fresh=fresh, cut=cut)
        self.game.dealLots(None)
        self.assert_offer(0, count or 2)

    def reload_flight(self):
        self.assertTrue(self.game.Decks.dealing())
        # The full onLoad restores a saved flight before starting the deck scripts.
        self.table.script = self.table.script.replace("return Decks,", """
            assert(state.play.moving)
            Motion.restore(state.play.moving)
            state.play.moving = nil
            return Decks,""")
        self.table.reload()

    def start_prepared(self, color="White"):
        play = self.game.play
        self.assertEqual(play.auction.prepared, play.phaseStep)
        self.assertTrue(self.game.bidClick("Start bidding", color))
        self.assertIsNone(play.auction.prepared)

    def order(self, slot):
        pile = self.game.at(slot)
        if not pile:
            return []
        self.assertTrue(pile.is_face_down)
        if self.game.fresh:
            ids = [pile.data.CardID] if pile.type == "Card" else pile.data.DeckIDs.values()
            return [str(key) for key in ids]
        if pile.type == "Card":
            return [pile.getGUID()]
        return [entry.guid for entry in pile.getObjects().values()]

    def assert_offer(self, index, count):
        self.assertFalse(self.game.Decks.dealing())
        self.assertEqual(self.order("current"), [self.cards[index]])
        self.assertEqual(self.game.play.bidder.lot, self.game.at("current").getGUID())
        self.assertEqual(self.order("waiting"), self.cards[index + 1:count])
        self.assertEqual(self.order("treachery"), self.cards[count:])
        self.assertEqual(self.order("reserve"), ["200001", "200002"])

    def assert_returned(self, index=0):
        play = self.game.play
        self.assertFalse(self.game.Decks.dealing())
        self.assertEqual(play.auction.closed, play.phaseStep)
        self.assertIsNone(play.auction.current)
        self.assertFalse(play.bidder and play.bidder.lot)
        self.assertEqual(self.order("current"), [])
        self.assertEqual(self.order("waiting"), [])
        self.assertEqual(self.order("treachery"), self.cards[index:])
        self.assertEqual(self.order("reserve"), ["200001", "200002"])

    def test_every_lot_follows_the_original_draw_order(self):
        for cut in (Cut.NORMAL, Cut.REVERSED):
            with self.subTest(cut=cut):
                self.open(8, 4, cut=cut)
                for index in range(1, 4):
                    self.game.takeLot()
                    self.assert_offer(index, 4)

    def test_prepared_cards_wait_for_a_player_to_start_even_after_reload(self):
        self.prepare(8, 4)
        self.game.dealLots(240)
        self.assertEqual(self.game.play.auction.prepared, self.game.play.phaseStep)
        self.table.reload()
        self.table.execute("""
            Decks.tick(play, 30)
            Decks.tick(play, 30)
            flush()
            assert(not bidButton("Pass") and not bidButton("Lay out cards"))
        """)
        self.assertEqual(self.order("current"), self.cards[:1])
        self.assertEqual(self.order("waiting"), self.cards[1:4])
        self.assertEqual(self.order("treachery"), self.cards[4:])
        stale = self.game.bidButton("Start bidding")
        self.start_prepared("Red")
        self.assert_offer(0, 4)
        self.assertEqual(self.game.play.bidder.seconds, 30)
        self.game.Decks.tick(self.game.play, 7)
        self.game.Decks.choose(self.game.play, "White", stale)
        self.game.flush()
        self.assertEqual(self.game.play.bidder.seconds, 23)
        self.assert_offer(0, 4)

    def test_start_rejects_a_replacement_first_card(self):
        self.prepare(8, 4)
        self.game.dealLots(240)
        self.table.execute("""
            local initial = at("current")
            initial.setPosition({30,2,20})
            local other = pack("current", 1, 400000)
            assert(bidClick("Start bidding", "White"))
            assert(play.auction.prepared == play.phaseStep)
            assert(play.bidder.lot == initial.getGUID() and not bidButton("Pass"))
            other.setPosition({33,2,20})
            initial.setPosition({-19.03,1,0})
        """)
        self.start_prepared()
        self.assert_offer(0, 4)

    def test_prepared_card_stays_bound_through_drops_and_reload(self):
        self.prepare(8, 4)
        self.game.dealLots(240)
        self.table.execute("""
            first = at("current")
            first.setPosition({30,2,20})
            Decks.drop(first, play, "White")
            flush()
            assert(not at("current") and not bidButton("Lay out cards"))
            other = pack("current", 1, 400000)
            Decks.drop(other, play, "White")
            flush()
        """)
        for reload in (False, True):
            if reload:
                self.table.reload()
            self.assertTrue(self.game.bidClick("Start bidding", "White"))
            self.assertEqual(self.game.play.auction.prepared, self.game.play.phaseStep)
            self.assertEqual(self.game.play.bidder.lot, self.cards[0])
            self.assertEqual(self.game.play.auction.order.current.guid, self.cards[0])
            self.assertEqual(self.order("waiting"), self.cards[1:4])
        self.table.execute("""
            other.setPosition({33,2,20})
            Decks.drop(other, play, "White")
            first.setPosition({-19.03,1,0})
            Decks.drop(first, play, "White")
            flush()
        """)
        self.start_prepared()
        self.table.execute("passBid() passBid()")
        self.assert_returned()

    def test_prepared_opener_follows_eligibility_without_recording_passes(self):
        self.prepare(8, 4)
        self.game.dealLots(240)
        self.table.execute("""
            spiceCases(9)
            assert(play.bidder.turn == 2)
            red, white = find("dz:faction:2"), find("dz:faction:1")
            entries = #(play.auction.history or {})
            rotate(red, 0, true, "Red")
            assert(play.bidder.turn == 1 and play.bidder.opener == 1)
            assert(find("dz:auction:face").xml:find("Start bid at"))
            flip(white)
            assert(not play.bidder.turn and not play.bidder.opener)
            assert(find("dz:auction:face").xml:find("Waiting for players"))
            assert(not bidButton("Start bidding") and not bidButton("Lay out cards"))
            assert(not play.auction.closed and not play.bidder.unsold)
            assert(#(play.auction.history or {}) == entries)
        """)
        self.table.reload()
        self.assert_offer(0, 4)
        self.table.execute("""
            assert(find("dz:auction:face").xml:find("Waiting for players"))
            rotate(red, 0, true, "Red")
            flip(white)
            assert(play.bidder.opener == 2 and play.bidder.turn == 2)
            assert(not next(play.bidder.passed))
            assert(#(play.auction.history or {}) == entries)
        """)
        self.start_prepared()
        self.table.execute("""
            local history = play.auction.history
            assert(#history == entries + 1 and history[#history].opener == play.bidder.turn)
            assert(not next(history[#history].events))
            passBid() passBid()
        """)
        self.assert_returned()

    def test_two_passes_return_the_lot_above_the_waiting_cards_and_the_draw(self):
        for size, count in ((1, 1), (2, 1), (6, 1), (2, 2), (3, 2), (6, None), (6, 3), (6, 5), (6, 6)):
            with self.subTest(size=size, count=count):
                self.open(size, count)
                self.game.passBid()
                self.assert_offer(0, count or 2)
                self.game.passBid()
                self.assert_returned()

    def test_last_challenger_fills_their_hand_during_a_raise(self):
        self.open(8, 4)
        self.table.execute("""
            if play.bidder.turn == 2 then finishBid("Red") end
            assert(setBid("White", 4))
            assert(play.bidder.high == 1 and not play.bidder.passed["2"])
            for i = 1, 3 do receive(card(30), "Red") end
            flush()
        """)
        bid = self.game.play.bidder
        self.assertIsNone(bid.turn)
        self.assertEqual((bid.high, bid.amount, bid.offers["1"]), (1, 4, 4))
        self.assertFalse(bid.passed["2"])
        self.assert_offer(0, 4)

    def test_solo_bidder_can_still_edit_their_price(self):
        self.open(8, 4)
        self.table.execute("""
            for i = 1, 3 do receive(card(30), "Red") end
            flush()
            assert(setBid("White", 4))
            Decks.tick(play, 5)
            assert(setBid("White", 6))
        """)
        bid = self.game.play.bidder
        self.assertEqual((bid.turn, bid.amount, bid.seconds), (1, 6, 25))

    def test_last_available_slot_sells_and_the_rest_return_in_draw_order(self):
        self.open(8, 4)
        self.table.execute("""
            receive(card(30), "White")
            for i = 1, 3 do receive(card(30), "Red") end
            flush()
            local lot = at("current")
            lot.deal = function(count, color)
                assert(count == 1 and color == "White")
                lot.setPosition({30,2,20})
                receive(lot, color)
            end
            win("White")
            assert(finishBid("White"))
        """)
        self.assertEqual(self.game.hands.White[2].getGUID(), self.cards[0])
        self.assert_returned(1)

    def test_voluntary_opt_out_allows_rejoining_the_next_lot(self):
        self.open(8, 4)
        self.table.execute("""
            spiceCases(9)
            win("White")
            local white, red = find("dz:faction:1"), find("dz:faction:2")
            white.is_face_down, red.is_face_down = true, true
            takeLot()
            assert(not play.bidder.turn and not play.bidder.unsold)
            Decks.rotate(red, 0, 180, play, 0, 0, "Red")
        """)
        self.assertEqual(self.game.play.bidder.turn, 2)
        self.assert_offer(1, 4)

    def test_new_cards_without_guids_keep_their_order_across_a_cut_and_return(self):
        self.open(8, 4, cut=Cut.REVERSED, fresh=True)
        self.table.execute("passBid() passBid()")
        self.assert_returned()

    def test_consumed_queue_can_still_appear_beside_the_merged_deck(self):
        self.open(45, 6, fresh=True)
        self.table.execute("""
            local draw = at("treachery")
            local put = draw.putObject
            callsToPut = 0
            draw.putObject = function(piece)
                callsToPut = callsToPut + 1
                local merged = put(piece)
                if callsToPut == 1 then
                    local lingering = pack("treachery", 5, 400000)
                    Wait.frames(function() lingering.destruct() end, 8)
                end
                return merged
            end
            passBid() passBid()
        """)
        self.assertEqual(self.game.callsToPut, 2)
        self.assert_returned()

    def test_an_earlier_lot_stays_out_of_the_deck_after_reload(self):
        self.open(8, 4)
        self.game.takeLot()
        self.table.reload()
        self.assert_offer(1, 4)
        self.table.execute("passBid() passBid()")
        self.assert_returned(1)

    def test_reload_during_the_deal_preserves_the_offer_and_return_order(self):
        for count, frames in ((4, 8), (4, 36), (2, 36), (1, 8)):
            for fresh in (False, True):
                with self.subTest(count=count, frames=frames, fresh=fresh):
                    self.prepare(9, count, fresh=fresh)
                    self.game.dealLots(frames)
                    self.reload_flight()
                    self.start_prepared()
                    self.assert_offer(0, count)
                    self.table.execute("passBid() passBid()")
                    self.assert_returned()

    def test_all_pass_during_inspection_returns_the_lot_only_after_release(self):
        self.open(9, 4)
        self.table.execute("""
            local lot = at("current")
            lot.held_by_color = "Red"
            lot.resting = false
            lot.setPosition({30,2,20})
            Decks.tick(play, 30)
            Decks.tick(play, 30)
            assert(play.bidder.unsold and not play.auction.returning)
            lot.held_by_color = nil
            lot.resting = true
            Decks.drop(lot, play, "Red")
            flush()
        """)
        self.assert_returned()

    def test_reload_before_the_cut_or_bottom_card_callback(self):
        for count in (4, 8):
            for frames in (0, 1):
                for fresh in (False, True):
                    with self.subTest(count=count, frames=frames, fresh=fresh):
                        self.prepare(9, count, cut=Cut.REVERSED, fresh=fresh)
                        self.game.dealLots(frames)
                        # TTS finishes spawning the halves even though the old Lua callbacks are gone.
                        self.table.script = self.table.script.replace("return Decks,", """
                            Wait.frames(function()
                                for _, piece in ipairs(getObjects()) do piece.spawning = false end
                            end, 2)
                            return Decks,""")
                        self.table.reload()
                        self.start_prepared()
                        self.assert_offer(0, count)
                        self.table.execute("passBid() passBid()")
                        self.assert_returned()

    def test_reload_retries_only_an_intact_original_draw(self):
        for count in (4, 8):
            for replace in (False, True):
                with self.subTest(count=count, replace=replace):
                    self.prepare(9, count, fresh=True, cut=Cut.PENDING)
                    self.game.dealLots(0)
                    self.game.deferSplit = False
                    if replace:
                        self.game.at("treachery").destruct()
                        self.game.pack("treachery", 9, 100000)
                    self.table.reload()
                    if replace:
                        self.assertEqual(self.order("current"), [])
                        self.assertEqual(self.order("waiting"), [])
                        self.assertEqual(self.order("treachery"), self.cards)
                    else:
                        self.start_prepared()
                        self.assert_offer(0, count)

    def test_reload_waits_for_a_pending_native_cut_without_repeating_it(self):
        self.prepare(9, 4, cut=Cut.PENDING)
        self.game.dealLots(0)
        self.game.deferSplit = False
        self.table.script = self.table.script.replace("return Decks,", """
            local draw = at("treachery")
            local cut = draw.cut
            draw.cut = function() error("Retried the cut while TTS was still splitting the deck") end
            Wait.frames(function() cut(5) end, 4)
            return Decks,""")
        self.table.reload()
        self.start_prepared()
        self.assert_offer(0, 4)

    def test_reload_leaves_changed_halves_in_the_draw_slot(self):
        self.prepare(9, 4)
        self.game.dealLots(1)
        top, = [piece for piece in self.game.getObjects().values()
                if piece.type == "Deck" and piece.getQuantity() == 4]
        cards = top.data.ContainedObjects
        cards[1], cards[2] = cards[2], cards[1]
        self.table.reload()
        self.assertFalse(self.game.Decks.dealing())
        self.assertIsNone(self.game.play.auction.split)
        self.assertEqual(self.order("current"), [])
        self.assertEqual(self.order("waiting"), [])
        self.assertEqual(top.getQuantity(), 4)

    def test_reload_during_a_later_offer_never_returns_the_earlier_lot(self):
        self.open(9, 4)
        self.table.execute("""
            local lot = at("current")
            lot.setPosition({30,2,20})
            Decks.drop(lot, play, "White")
            flush(16)
        """)
        self.reload_flight()
        self.assert_offer(1, 4)
        self.table.execute("passBid() passBid()")
        self.assert_returned(1)

    def test_reload_during_the_deal_leaves_a_replacement_draw_alone(self):
        for frames in (20, 36):
            with self.subTest(frames=frames):
                self.prepare(9, 4)
                self.game.dealLots(frames)
                self.game.at("treachery").destruct()
                self.game.pack("treachery", 5, 300000)
                self.reload_flight()
                self.assertFalse(self.game.Decks.dealing())
                self.assertIsNone(self.game.play.auction.order)
                self.assertEqual(self.order("current"), [] if frames == 20 else self.cards[:1])
                self.assertEqual(self.order("waiting"), self.cards[0 if frames == 20 else 1:4])
                self.assertEqual(self.order("treachery"), [str(i) for i in range(300001, 300006)])

    def test_reload_cannot_offer_a_queue_reordered_in_flight(self):
        self.prepare(9, 4)
        self.game.dealLots(8)
        queue, = [piece for piece in self.game.getObjects().values()
                  if piece.type == "Deck" and piece.getQuantity() == 4]
        self.assertTrue(queue.getLock())
        cards = queue.data.ContainedObjects
        cards[1], cards[2] = cards[2], cards[1]
        self.reload_flight()
        self.assertFalse(self.game.Decks.dealing())
        self.assertEqual(self.order("current"), [])
        self.assertEqual(self.order("waiting"), [self.cards[1], self.cards[0], *self.cards[2:4]])
        self.assertEqual(self.order("treachery"), self.cards[4:])

    def test_a_guest_can_reopen_a_closed_auction_this_round(self):
        self.open(8, 4)
        self.table.execute("passBid() passBid()")
        self.assert_returned()
        self.table.reload()
        self.table.execute("Decks.phase(play) flush()")
        self.assert_returned()
        self.assertTrue(self.game.bidClick("Lay out cards", "Red"))
        self.start_prepared("Red")
        self.assert_offer(0, 4)
        self.assertIsNone(self.game.play.auction.closed)

    def test_dropping_and_taking_a_manual_card_cannot_restart_a_closed_auction(self):
        self.open(8, 4)
        self.table.execute("""
            passBid() passBid()
            pack("waiting", 2, 300000)
            Decks.drop(pack("current", 1, 400000), play, "White")
            flush()
        """)
        self.assertIsNone(self.game.play.auction.current)
        self.game.takeLot()
        self.assertFalse(self.game.play.bidder and self.game.play.bidder.lot)
        self.assertEqual(self.order("current"), [])
        self.assertEqual(self.order("waiting"), ["300001", "300002"])
        self.assertEqual(self.order("treachery"), self.cards)

    def test_restarting_requires_a_valid_face_down_pile(self):
        for slot in ("current", "waiting"):
            with self.subTest(slot=slot):
                self.open(8, 4)
                self.table.execute("passBid() passBid()")
                card = self.game.pack(slot, 1, 300000)
                card.setLock(True)
                self.game.dealLots()
                self.assertEqual(self.game.play.auction.closed, self.game.play.phaseStep)
                self.assertIsNone(self.game.play.auction.current)
                card.setLock(False)
                self.game.dealLots()
                self.assertIsNone(self.game.play.auction.closed)
                self.assertEqual(self.game.play.bidder.lot, card.getGUID())
                self.assertEqual(self.order("treachery"), self.cards)

    def test_next_round_waits_for_players_to_lay_out_cards_after_everyone_passed(self):
        self.open(8, 4)
        self.table.execute("""
            passBid() passBid()
            play.phaseStep = play.phaseStep + #play.phases
            Decks.phase(play)
            flush()
            assert(not at("current") and not at("waiting"))
            assert(bidButton("Lay out cards"))
        """)
        self.assertEqual(self.order("treachery"), self.cards)
        self.game.dealLots()
        self.assert_offer(0, 4)

    def test_a_manual_lot_cannot_pull_an_unrelated_pile_into_the_draw(self):
        table = award.AwardTest()
        table.new_table()
        table.execute("""
            waiting = card(-21.36)
            printToAll = function(text) notice = text end
            for i = 1, 2 do assert(finishBid(play.bidder.turn == 1 and "White" or "Red")) end
            assert(not Decks.dealing() and not play.auction.closed)
            assert(not lot.isDestroyed() and lot.getPosition().x == -19.03)
            assert(not waiting.isDestroyed() and waiting.getPosition().x == -21.36)
            assert(notice and notice:find("unsold"))
        """)

    def test_reload_during_the_return_finishes_the_original_stack_once(self):
        for slot in ("waiting", "current"):
            with self.subTest(slot=slot):
                self.open(8, 4)
                source = self.game.at(slot)
                self.table.execute("passBid() passBid(0)")
                for _ in range(120):
                    if source.getLock():
                        break
                    self.game.flush(1)
                self.game.flush(4)
                self.assertTrue(source.getLock())
                self.reload_flight()
                self.assert_returned()

    def test_passes_leave_manually_changed_piles_alone(self):
        for slot in ("treachery", "waiting"):
            for change in (
                "pile.setPosition({30,1,20})",
                "pile.destruct() pack(slot, 3, 300000)",
                "local cards = pile.data.ContainedObjects cards[1], cards[2] = cards[2], cards[1]",
            ):
                with self.subTest(slot=slot, change=change):
                    self.open(7, 4)
                    self.game.slot = slot
                    self.table.execute("local pile = at(slot) " + change)
                    slots = ("current", "waiting", "treachery", "reserve")
                    before = [self.order(key) for key in slots]
                    self.table.execute("passBid() passBid()")
                    self.assertFalse(self.game.Decks.dealing())
                    self.assertEqual([self.order(key) for key in slots], before)

    def test_taking_the_lot_cannot_offer_a_replacement_queue(self):
        self.open(7, 4)
        self.table.execute('at("waiting").destruct() pack("waiting", 3, 300000) takeLot()')
        self.assertFalse(self.game.Decks.dealing())
        self.assertEqual(self.order("current"), [])
        self.assertEqual(self.order("waiting"), ["300001", "300002", "300003"])
        self.assertEqual(self.order("treachery"), self.cards[4:])

    def test_waiting_cards_turn_back_if_someone_replaces_the_draw_midflight(self):
        self.open(7, 4)
        waiting = self.game.at("waiting")
        self.table.execute("passBid() passBid(4)")
        self.assertTrue(waiting.getLock())
        self.game.at("treachery").destruct()
        replacement = self.game.pack("treachery", 3, 300000)
        self.game.flush()
        self.assertFalse(self.game.Decks.dealing())
        self.assertIsNone(self.game.play.auction.closed)
        self.assertEqual(self.order("current"), self.cards[:1])
        self.assertEqual(self.order("waiting"), self.cards[1:4])
        self.assertEqual(self.game.at("waiting").getGUID(), waiting.getGUID())
        self.assertEqual(self.order("treachery"), ["300001", "300002", "300003"])
        self.assertEqual(self.game.at("treachery").getGUID(), replacement.getGUID())

    def test_destroying_the_flying_stack_releases_the_auction(self):
        self.open(7, 4)
        waiting = self.game.at("waiting")
        self.table.execute("passBid() passBid(4)")
        self.assertTrue(waiting.getLock())
        waiting.destruct()
        self.game.flush()
        self.assertFalse(self.game.Decks.dealing())
        self.assertIsNone(self.game.play.auction.closed)
        self.assertEqual(self.order("current"), self.cards[:1])
        self.assertEqual(self.order("treachery"), self.cards[4:])

    def test_waiting_cards_stay_above_the_table_if_both_slots_fill_midflight(self):
        self.open(7, 4)
        waiting = self.game.at("waiting")
        self.table.execute("passBid() passBid(4)")
        self.assertTrue(waiting.getLock())
        self.game.at("treachery").destruct()
        draw = self.game.pack("treachery", 3, 300000)
        origin = self.game.pack("waiting", 2, 400000)
        replacements = (
            (draw, dict(draw.getPosition()), ["300001", "300002", "300003"]),
            (origin, dict(origin.getPosition()), ["400001", "400002"]),
        )
        self.game.flush()
        self.assertFalse(self.game.Decks.dealing())
        self.assertIsNone(self.game.play.auction.closed)
        self.assertFalse(waiting.isDestroyed())
        self.assertTrue(waiting.getLock())
        self.assertTrue(waiting.interactable)
        self.assertTrue(waiting.is_face_down)
        self.assertEqual([entry.guid for entry in waiting.getObjects().values()], self.cards[1:4])
        for pile, position, ids in replacements:
            self.assertFalse(pile.isDestroyed())
            self.assertFalse(pile.getLock())
            self.assertTrue(pile.is_face_down)
            self.assertEqual(dict(pile.getPosition()), position)
            self.assertEqual([entry.guid for entry in pile.getObjects().values()], ids)
            self.assertGreater(waiting.getPosition().y, position["y"] + 1)


if __name__ == "__main__":
    unittest.main()
