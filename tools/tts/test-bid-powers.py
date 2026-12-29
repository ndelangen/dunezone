"""Exercise auction suggestions on the compiled table, including older saves."""

import unittest
from importlib import import_module
from xml.etree import ElementTree


award = import_module("test-award")


class BidPowersTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        award.AwardTest.setUpClass()

    def setUp(self):
        self.table = award.AwardTest()
        self.table.script = self.table.script.replace(
            "return Decks, state.play, Ring", "powers = BidPowers; return Decks, state.play, Ring")
        self.table.new_table()
        self.game = self.table.game
        self.execute = self.table.execute
        self.execute("""
            notices = {}
            function printToColor(message, color)
                notices[#notices+1] = {message=message, color=color}
            end
            function kit(seat, name, slug, tracker)
                return {seat=seat, variant={name=name,slug=slug},
                    definition={data={rules={treacheryTracker=tracker}}}}
            end
            function configure(...)
                play.auction.powers = Decks.prepare({...}).powers
            end
            spiceCases(9)
        """)

    def markup(self):
        return self.game.find("dz:auction:face").xml

    def button(self, text):
        nodes = ElementTree.fromstring(f"<root>{self.markup()}</root>")
        button = next(node for node in nodes if node.text == text or node.get("tooltip") == text)
        self.assertEqual(button.get("onClick"), "Global/bidChoice")
        return button.get("id")

    def send(self, button, player="White"):
        self.game.bidChoice(self.game.Player[player], "-1", button)
        self.game.flush()

    def click(self, text, player="White"):
        self.send(self.button(text), player)

    def test_neither_a_name_nor_an_old_saved_collector_selects_the_recipient(self):
        self.execute("""
            configure(kit(1, "House Atreides"), kit(2, "Corrino", "emperor-2-dreamrules"))
            assert(not play.auction.powers.emperor)
            play.auction.powers.emperor = 2
            play.auction.powers.ambiguous = true
            win("White", 3)
        """)
        self.table.reload()
        self.assertNotIn("Pay Emperor", self.markup())
        self.click("Pay")
        self.table.balances()
        self.assertIsNone(self.game.play.auction.payment)
        self.assertIn("Pay Blue", self.markup())
        self.assertNotIn("Pay Amber", self.markup())
        self.click("Bank")
        self.table.balances(white=6, bank=23)

    def test_only_the_winner_can_choose_and_pay_once(self):
        self.game.win("White")
        self.click("Pay", "Red")
        self.assertNotIn("Pay Blue", self.markup())
        self.click("Pay")
        target = self.button("Pay Blue")
        self.send(target, "Red")
        self.click("Bank", "Red")
        self.table.balances()
        self.send(target)
        self.send(target)
        self.table.balances(white=6, red=9)
        self.table.reload()
        self.assertNotIn(">Pay</Text>", self.markup())
        self.click("Take")
        self.table.balances(white=6, red=9)

    def test_back_does_not_change_the_opener_or_authorize_a_late_click(self):
        self.execute('waiting = card(-21.36) win("White")')
        self.click("Start bid at Amber")
        self.click("Pay")
        target = self.button("Pay Blue")
        self.click("Back")
        self.send(target)
        self.table.balances()
        self.assertEqual(self.game.play.auction.nextOpener.seat, 1)
        self.click("Pay")
        self.click("Pay Blue")
        self.assertEqual(self.game.play.auction.nextOpener.seat, 1)
        self.click("Take")
        self.assertEqual(self.game.play.bidder.opener, 1)

    def test_full_or_flipped_factions_can_collect_a_bid(self):
        self.game.win("White")
        self.execute('receive(card(30), "Red") receive(card(30), "Red") receive(card(30), "Red") flush()')
        self.assertTrue(self.game.find("dz:faction:2").is_face_down)
        self.click("Pay")
        self.click("Pay Blue")
        self.table.balances(white=6, red=9)

    def test_overlapping_bank_and_faction_still_pay_only_the_chosen_recipient(self):
        self.game.win("White")
        self.click("Pay")
        self.execute('find("dz:faction:2").setPosition(find("dz:bank").getPosition())')
        self.click("Pay Blue")
        self.table.balances(white=6, red=9)

    def clone_case(self, tag):
        return self.execute("""
            local data = find(...).getData()
            local copy = spawnObjectData({data=JSON.decode(JSON.encode(data))})
            copy.setPosition({30, 1, 20})
            return copy
        """, tag)

    def test_duplicate_payer_or_recipient_case_blocks_payment(self):
        self.game.win("White")
        for tag in ("dz:purse:1", "dz:purse:2"):
            with self.subTest(tag=tag):
                original = self.game.find(tag)
                copy = self.clone_case(tag)
                self.click("Pay")
                self.click("Pay Blue")
                self.assertIsNone(self.game.play.auction.payment)
                self.assertEqual(copy.getQuantity(), original.getQuantity())
                copy.destruct()
                self.table.balances()

    def test_duplicate_bank_blocks_bank_payments_but_not_faction_payments(self):
        self.game.win("White")
        bank = self.game.find("dz:bank")
        copy = self.clone_case("dz:bank")
        self.click("Pay")
        self.click("Bank")
        self.assertIsNone(self.game.play.auction.payment)
        hammer = self.game.find("dz:bidder:coin")
        self.game.turn(hammer, 15)
        self.game.dropOn(hammer, bank)
        self.assertIsNone(self.game.play.auction.payment)
        self.assertEqual((bank.getQuantity(), copy.getQuantity()), (20, 20))
        self.table.balances()
        self.click("Pay")
        self.click("Pay Blue")
        self.table.balances(white=6, red=9)

    def test_missing_held_or_duplicate_recipients_do_not_redirect_payment(self):
        self.game.win("White")
        self.click("Pay")
        self.execute('find("dz:faction:2").held_by_color = "Red"')
        self.click("Pay Blue")
        self.table.balances()
        self.assertIsNone(self.game.play.auction.payment)
        self.execute("""
            find("dz:faction:2").held_by_color = nil
            copy = spawnObjectData({data={Name="Custom_Tile",GMNotes="dz:faction:2"}})
        """)
        self.click("Pay")
        self.click("Pay Blue")
        self.table.balances()
        self.execute('copy.destruct()')
        self.click("Pay")
        self.execute('find("dz:faction:2").destruct()')
        self.click("Pay Blue")
        self.table.balances()
        self.assertIsNone(self.game.play.auction.payment)

    def test_seat_change_and_reload_cancel_an_open_payment(self):
        self.game.win("White")
        self.click("Pay")
        previous = self.button("Bank")
        self.game.Player.White.steam_id = "another"
        self.send(previous)
        self.table.balances()
        self.click("Pay")
        self.table.reload()
        self.assertIn(">Pay</Text>", self.markup())
        self.assertNotIn("Pay Blue", self.markup())
        self.table.balances()

    def test_the_hammer_and_picker_cannot_pay_the_same_sale_twice(self):
        self.game.win("White")
        self.click("Pay")
        old = self.button("Bank")
        hammer = self.game.find("dz:bidder:coin")
        self.game.turn(hammer, 15)
        self.game.dropOn(hammer, self.game.find("dz:faction:2"))
        self.send(old)
        self.table.balances(white=6, red=9)

    def test_disconnect_closes_the_picker_before_the_seat_is_reused(self):
        self.game.win("White")
        self.click("Pay")
        stale = self.button("Bank")
        self.game.Player.White.seated = False
        self.game.onPlayerDisconnect(self.game.Player.White)
        self.game.flush()
        self.assertIn(">Pay</Text>", self.markup())
        self.game.Player.White.seated = True
        self.send(stale)
        self.table.balances()

    def test_a_partial_crest_payment_closes_the_picker(self):
        self.game.win("White")
        self.click("Pay")
        stale = self.button("Bank")
        token = self.game.find("dz:faction:1")
        self.assertTrue(self.game.onObjectNumberTyped(token, "White", 1))
        self.game.dropOn(token, self.game.find("dz:faction:2"))
        self.assertNotIn(">Pay</Text>", self.markup())
        self.assertNotIn("Pay Blue", self.markup())
        self.send(stale)
        self.table.balances(white=8, red=7)

    def test_private_reminders_are_once_per_lot_and_survive_reload(self):
        self.execute("""
            configure(kit(1, "Custom tracker", nil, true), kit(2,"House Harkonnen"))
            lot.setName("Secret face")
            waiting = card(-21.36)
            powers.hint(play,play.bidder)
            powers.hint(play,play.bidder)
        """)
        self.table.reload()
        self.game.win("Red")
        self.table.reload()
        self.assertEqual(len(self.game.notices), 2)
        self.assertEqual(self.game.notices[1].color, "White")
        self.assertIn("Peek", self.game.notices[1].message)
        self.assertNotIn("Secret face", self.game.notices[1].message)
        self.assertEqual(self.game.notices[2].color, "Red")
        self.assertIn("bonus", self.game.notices[2].message)
        self.assertEqual(len(self.game.calls), 0)
        self.game.hammer("Red")
        self.assertEqual(len(self.game.calls), 1)
        self.assertEqual(len(self.game.notices), 3)
        self.assertEqual(self.game.notices[3].color, "White")

    def test_no_reminder_after_a_peek_or_for_disabled_tracker(self):
        self.execute("""
            configure(kit(1, "Atreides", "atreides", false), kit(2, "Other", nil, true))
            onObjectPeek(lot,"Red")
            powers.hint(play,play.bidder)
        """)
        self.assertEqual(len(self.game.notices), 0)


if __name__ == "__main__":
    unittest.main()
