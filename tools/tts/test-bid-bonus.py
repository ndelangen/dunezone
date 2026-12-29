"""Verify an optional Harkonnen bonus against the ordered physical piles."""

import unittest
from importlib import import_module
from xml.etree import ElementTree


auction = import_module("test-auction-order")


class BidBonusTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        auction.AuctionOrderTest.setUpClass()

    def open(self, size=7, count=3, fresh=False, hand_limit=8):
        self.board = auction.AuctionOrderTest()
        self.board.open(size, count, fresh=fresh)
        self.game = self.board.game
        self.table = self.board.table
        self.execute = self.table.execute
        self.game.play.auction.limits.White = hand_limit
        self.execute("""
            play.auction.powers = Decks.prepare({{
                seat=1, variant={name="House Harkonnen"}, definition={data={rules={handLimit=8}}}
            }}).powers
            local lot, draw = at("current"), at("treachery")
            lot.deal = function(n, owner)
                assert(n==1 and owner=="White")
                lot.setPosition({30,2,20})
                receive(lot,owner)
            end
            bonusDeals = 0
            if draw then draw.deal = function(n, owner)
                assert(n==1 and owner=="White")
                bonusDeals = bonusDeals+1
                local piece = draw.type == "Card" and draw or draw.takeObject({index=wrongCard and 1 or 0})
                piece.setPosition({30,2,20})
                if stacked then
                    local data = piece.getData()
                    piece.destruct()
                    piece = spawnObjectData({data={Name="Deck", Transform={posX=30,posY=2,posZ=20},
                        ContainedObjects={{Name="CardCustom", GMNotes="dz:traitor"}, data}}})
                end
                if not lost then receive(piece, misdirect and "Red" or owner) end
            end end
            win("White", 3)
        """)

    def click(self, text="Take + bonus", frames=None):
        face = self.game.find("dz:auction:face")
        nodes = ElementTree.fromstring(f"<root>{face.xml}</root>")
        button = next(node for node in nodes.iter("Text") if node.text == text)
        self.game.bidChoice(self.game.Player.White, "-1", button.get("id"))
        self.game.flush(frames)

    def test_bonus_and_options_have_separate_click_targets(self):
        self.open()
        face = self.game.find("dz:auction:face")
        nodes = ElementTree.fromstring(f"<root>{face.xml}</root>")
        buttons = {node.text: node for node in nodes.findall("Text[@onClick]")}
        def edge(label, direction):
            node = buttons[label]
            return int(node.get("position").split()[1]) + direction * int(node.get("height")) / 2
        self.assertGreater(edge("Take + bonus", -1), edge("Options", 1))

    def test_exact_top_card_and_no_sale_return_at_every_deck_boundary(self):
        for size in (4, 5, 7):
            for fresh in (True, False):
                with self.subTest(size=size, fresh=fresh):
                    self.open(size=size, fresh=fresh)
                    self.click()
                    cards = self.board.cards
                    self.assertEqual(self.game.bonusDeals, 1)
                    hand = self.game.hands.White
                    self.assertEqual(len(hand), 2)
                    actual = [str(c.data.CardID) if fresh else c.getGUID() for c in hand.values()]
                    self.assertEqual(actual, [cards[0], cards[3]])
                    self.assertEqual(self.board.order("current"), cards[1:2])
                    self.assertEqual(self.board.order("waiting"), cards[2:3])
                    self.assertEqual(self.board.order("treachery"), cards[4:])
                    self.execute("passBid() passBid()")
                    self.assertEqual(self.board.order("treachery"), cards[1:3] + cards[4:])
                    self.assertEqual(self.game.play.auction.closed, self.game.play.phaseStep)

    def test_ordinary_take_preserves_draw_pile(self):
        self.open()
        self.click("Take")
        self.assertEqual(self.game.bonusDeals, 0)
        self.board.assert_offer(1, 3)

    def test_receipt_in_a_mixed_native_hand_deck(self):
        for fresh in (True, False):
            with self.subTest(fresh=fresh):
                self.open(fresh=fresh)
                self.execute("stacked = true")
                self.click()
                self.assertEqual(self.game.bonusDeals, 1)
                self.assertEqual(self.game.hands.White[2].type, "Deck")
                self.assertEqual(self.board.order("current"), self.board.cards[1:2])
                self.assertEqual(self.board.order("treachery"), self.board.cards[4:])

    def test_native_deck_can_deal_even_when_it_cannot_itself_enter_a_hand(self):
        self.open()
        self.execute('at("treachery").use_hands = false')
        self.click()
        self.assertEqual(self.game.bonusDeals, 1)
        self.assertEqual(len(self.game.hands.White), 2)
        self.assertEqual(self.board.order("current"), self.board.cards[1:2])
        self.assertEqual(self.board.order("treachery"), self.board.cards[4:])

    def test_single_card_with_hands_disabled_is_not_dealt_as_a_bonus(self):
        self.open(size=4, count=3)
        self.execute('at("treachery").use_hands = false')
        self.click()
        self.assertEqual(self.game.bonusDeals, 0)
        self.assertEqual(len(self.game.hands.White), 0)

    def test_existing_copy_in_hand_does_not_confirm_a_lost_fresh_draw(self):
        self.open(fresh=True)
        self.execute("""
            local old = card(30)
            old.getData().CardID = 100004
            receive(old,"White")
            lost = true
        """)
        self.click()
        self.assertEqual(self.game.bonusDeals, 1)
        self.assertEqual(self.board.order("waiting"), self.board.cards[1:3])
        self.assertFalse(self.game.play.auction.current)

    def test_a_replacement_draw_pile_during_delivery_never_supplies_a_bonus(self):
        self.open()
        self.click(frames=1)
        self.execute("""
            at("treachery").setPosition({32,2,12})
            pack("treachery",4,300000)
            flush()
        """)
        self.assertEqual(self.game.bonusDeals, 0)
        self.assertEqual(len(self.game.hands.White), 1)
        self.assertEqual(self.board.order("waiting"), self.board.cards[1:3])
        self.assertEqual(self.board.order("treachery"), ["300001", "300002", "300003", "300004"])

    def test_no_bonus_with_one_slot_left_or_an_empty_draw_pile(self):
        for size, limit in [(5, 1), (3, 8)]:
            with self.subTest(size=size, limit=limit):
                self.open(size=size, hand_limit=limit)
                self.assertNotIn("Take + bonus", self.game.find("dz:auction:face").xml)
                self.click("Take")
                self.assertEqual(self.game.bonusDeals, 0)
                self.board.assert_offer(1, 3)

    def test_last_slot_fills_while_the_won_card_travels(self):
        self.open(hand_limit=2)
        self.click(frames=1)
        self.execute('receive(card(30),"White") flush()')
        self.assertEqual(self.game.bonusDeals, 0)
        self.board.assert_offer(1, 3)

    def test_reloading_before_or_after_dispatch_never_charges_a_second_draw(self):
        for frames in (2, 8):
            with self.subTest(frames=frames):
                self.open()
                self.click(frames=frames)
                self.table.reload()
                self.assertEqual(self.game.bonusDeals, 1)
                self.assertEqual(len(self.game.hands.White), 2)
                self.assertEqual(self.board.order("current"), self.board.cards[1:2])

    def test_bad_delivery_keeps_the_waiting_pile_undisturbed(self):
        for error in ("wrongCard", "misdirect", "lost"):
            with self.subTest(error=error):
                self.open()
                self.execute(error + " = true")
                self.click()
                self.assertEqual(self.game.bonusDeals, 1)
                self.assertEqual(self.board.order("waiting"), self.board.cards[1:3])
                self.assertFalse(self.game.Decks.dealing())
                self.assertFalse(self.game.play.auction.current)

    def test_reordered_draw_pile_rejects_bonus_before_any_card_moves(self):
        self.open()
        self.execute("""
            local cards = at("treachery").getData().ContainedObjects
            cards[1],cards[2] = cards[2],cards[1]
        """)
        self.click()
        self.assertEqual(len(self.game.hands.White), 0)
        self.assertEqual(self.board.order("current"), self.board.cards[:1])


if __name__ == "__main__":
    unittest.main()
