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
            UI.getXml = function() return stormXml end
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

    def panels(self):
        root = ElementTree.fromstring(f"<root>{self.game.stormXml or ''}</root>")
        return {panel.get("id"): panel for panel in root.findall("Panel")}

    def button(self, text):
        if text in ("Bank", "Cancel") or text.startswith("Pay "):
            modal = self.panels()["bidPayment"]
            button = next(node for node in modal.iter("Button") if node.text == text or node.get("tooltip") == text)
            self.assertEqual(button.get("onClick"), "bidChoice")
            return button.get("id")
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
        self.assertIn("Pay Blue", self.game.stormXml)
        self.assertNotIn("Pay Amber", self.game.stormXml)
        self.click("Bank")
        self.table.balances(white=6, bank=23)
        self.assertIn(">Paid</Text>", self.markup())

    def test_modal_is_private_and_preserves_history_and_the_shared_opener(self):
        self.execute("""
            find("dz:faction:2").data.CustomImage = {
                ImageURL="https://dune.zone/api/tts/v1/images/faction-tokens/blue/token.png"
            }
            waiting = card(-21.36)
            win("White")
            bidHistory(Player.Red, "-1", "bidHistoryOpen")
            bidHistory(Player.White, "-1", "bidHistoryOpen")
        """)
        shared = self.markup()
        self.click("Pay")
        self.assertEqual(self.markup(), shared)
        self.assertIn("Start bid at", shared)
        self.assertNotIn("Pay Blue", shared)
        modal = self.panels()["bidPayment"]
        self.assertEqual(modal.get("visibility"), "White")
        self.assertEqual(modal.get("rectAlignment"), "MiddleCenter")
        self.assertEqual([node.text for node in modal.iter("Text")], ["Pay 3 spice", "Blue"])
        self.assertEqual(modal.find(".//Image").get("image"), "bidCrest2")
        self.assertIn("bidCrest2", [asset.name for asset in self.game.uiAssets.values()])
        target = self.button("Pay Blue")
        self.game.bidHistory(self.game.Player.Red, "-1", "journal_Red_close")
        self.assertEqual(set(self.panels()), {"bidPayment", "bidJournal_White"})
        self.send(target)
        self.assertEqual(set(self.panels()), {"bidJournal_White"})
        self.table.balances(6, pending={award.AMBER_BID: 3})

    def test_helper_pays_once_from_the_winners_reserve_and_delivers_to_the_winner(self):
        self.game.win("White")
        self.click("Pay", "Red")
        modal = self.panels()["bidPayment"]
        self.assertEqual(modal.get("visibility"), "Red")
        self.assertEqual([node.text for node in modal.iter("Text")], ["Amber pays 3 spice", "Blue"])
        self.assertNotIn("Pay Amber", self.game.stormXml)
        target = self.button("Pay Blue")
        self.send(target)
        self.click("Bank")
        self.table.balances()
        self.send(target, "Red")
        self.send(target, "Red")
        self.table.balances(6, pending={award.AMBER_BID: 3})
        self.table.reload()
        self.assertNotIn(">Pay</Text>", self.markup())
        self.click("Take", "Red")
        self.assertEqual(self.game.hands.White[1].getGUID(), self.game.lot.getGUID())
        self.assertEqual(len(self.game.hands.Red), 0)
        self.table.balances(6, pending={award.AMBER_BID: 3})

    def test_dial_shows_payment_progress_until_delivery(self):
        self.game.win("White")
        self.click("Pay")
        self.game.bidChoice(self.game.Player.White, "-1", self.button("Pay Blue"))
        self.game.flush(1)
        self.assertNotIn("bidPayment", self.panels())
        self.assertIn(">Paying</Text>", self.markup())
        self.game.flush()
        self.assertIn(">Paid</Text>", self.markup())
        self.table.balances(6, pending={award.AMBER_BID: 3})

    def test_phase_exit_leaves_the_next_prompt_alone(self):
        self.game.win("White")
        self.click("Pay")
        stale = self.button("Pay Blue")
        self.execute("""
            play.phases[1].id = "prediction"
            UI.setXml('<Panel id="predictionPad"/>')
            Decks.phase(play)
        """)
        self.send(stale)
        self.assertEqual(self.game.stormXml, '<Panel id="predictionPad"/>')
        self.table.balances()

    def test_cancel_does_not_change_the_opener_or_authorize_a_late_click(self):
        self.execute('waiting = card(-21.36) win("White")')
        self.click("Start bid at Amber")
        self.click("Pay")
        target = self.button("Pay Blue")
        self.click("Cancel")
        self.assertNotIn("bidPayment", self.panels())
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
        self.table.balances(6, pending={award.AMBER_BID: 3})

    def test_overlapping_bank_and_faction_still_pay_only_the_chosen_recipient(self):
        self.game.win("White")
        self.click("Pay")
        self.execute("""
            local p = find("dz:bank").getPosition()
            find("dz:faction:2").setPosition({p.x, p.y, p.z})
        """)
        self.click("Pay Blue")
        self.table.balances(6, pending={award.AMBER_BID: 3})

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

    def test_held_or_missing_recipient_case_blocks_payment(self):
        self.game.win("White")
        case = self.game.find("dz:purse:2")
        case.held_by_color = "Red"
        self.click("Pay")
        self.click("Pay Blue")
        self.assertIsNone(self.game.play.auction.payment)
        self.table.balances()
        case.held_by_color = None
        case.setGMNotes("")
        self.click("Pay")
        self.click("Pay Blue")
        self.assertIsNone(self.game.play.auction.payment)
        case.setGMNotes("dz:purse:2")
        self.table.balances()

    def test_failed_third_withdrawal_leaves_only_two_spice_and_blocks_a_second_charge(self):
        self.game.win("White")
        source = self.game.find("dz:purse:1")
        take = source.takeObject
        source.takeObject = lambda request: take(request) if source.getQuantity() > 7 else None
        self.click("Pay")
        target = self.button("Pay Blue")
        self.send(target)
        self.assertIn(">Check payment</Text>", self.markup())
        self.assertIsNone(self.game.play.auction.payment.recipient)
        self.table.balances(7, pending={award.AMBER_BID: 2})
        source.takeObject = take
        self.send(target)
        self.table.balances(7, pending={award.AMBER_BID: 2})

    def test_duplicate_bank_blocks_bank_payments_but_not_faction_payments(self):
        self.game.win("White")
        bank = self.game.find("dz:bank")
        copy = self.clone_case("dz:bank")
        self.click("Pay")
        self.click("Bank")
        self.assertIsNone(self.game.play.auction.payment)
        self.assertEqual((bank.getQuantity(), copy.getQuantity()), (20, 20))
        self.table.balances()
        self.click("Pay")
        self.click("Pay Blue")
        self.table.balances(6, pending={award.AMBER_BID: 3})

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
        self.assertNotIn("bidPayment", self.panels())
        self.table.balances()

    def test_reopening_payment_rejects_the_previous_recipient_buttons(self):
        self.game.win("White")
        self.click("Pay")
        old = self.button("Bank")
        self.click("Cancel")
        self.click("Pay")
        self.send(old)
        self.table.balances()
        self.click("Pay Blue")
        self.table.balances(6, pending={award.AMBER_BID: 3})

    def test_cancelled_host_options_leave_the_winners_payment_open(self):
        self.game.win("Red")
        self.click("Pay", "Red")
        target = self.button("Pay Amber")
        self.execute("""
            assert(bidClick("Options", "White"))
            local stale = assert(optionButton("Restart this lot"))
            Decks.choose(play, "White", assert(optionButton("Close")))
            Decks.choose(play, "White", stale)
            flush()
        """)
        self.assertEqual(self.panels()["bidPayment"].get("visibility"), "Red")
        self.assertIsNone(self.game.play.auction.payment)
        self.table.balances()
        self.send(target, "Red")
        self.table.balances(red=3, pending={award.BLUE_BID: 3})

    def test_host_restart_rejects_a_late_payment_for_the_same_card(self):
        self.game.win("Red")
        self.click("Pay", "Red")
        target = self.button("Pay Amber")
        self.assertTrue(self.game.bidOption("Restart this lot", "White"))
        self.assertNotIn("bidPayment", self.panels())
        self.game.win("Red")
        self.click("Pay", "Red")
        self.send(target, "Red")
        self.assertIsNone(self.game.play.auction.payment)
        self.table.balances()
        self.click("Bank", "Red")
        self.table.balances(red=3, bank=23)

    def test_disconnect_closes_the_picker_before_the_seat_is_reused(self):
        self.game.win("White")
        self.click("Pay")
        stale = self.button("Bank")
        self.game.Player.White.seated = False
        self.game.onPlayerDisconnect(self.game.Player.White)
        self.game.flush()
        self.assertNotIn("bidPayment", self.panels())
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
        self.assertIn(">Check payment</Text>", self.markup())
        self.assertNotIn("bidPayment", self.panels())
        self.send(stale)
        self.table.balances(8, pending={award.AMBER_BID: 1})

    def test_only_the_player_who_typed_an_amount_must_cancel_it_before_paying(self):
        self.game.win("White")
        crest = self.game.find("dz:faction:1")
        self.assertTrue(self.game.onObjectNumberTyped(crest, "Red", 1))
        self.click("Pay", "Red")
        self.click("Bank", "Red")
        self.table.balances()
        self.assertEqual(self.game.notices[len(self.game.notices)].color, "Red")
        self.click("Pay", "White")
        self.click("Bank", "White")
        self.table.balances(6, bank=23)
        self.assertIn("Pay 1", crest.xml)
        self.assertIn('visibility="Red"', crest.xml)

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
        self.game.finishBid("Red")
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
