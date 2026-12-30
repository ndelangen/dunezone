from dune_table import begin_play


def test_gf9_collect_two_single_spice_payments(table):
    white, red, *_ = begin_play(table, "GF9")
    table.step("White pays Red one spice twice during the spice blow")
    payer = table.piece(notes="dz:faction:1")
    recipient = table.piece(notes="dz:faction:2")
    for _ in range(2):
        white.number(payer, 1)
        white.drag(payer, recipient)
        table.settle()
    table.piece(notes="dz:purse:1").expect_quantity(1)
    table.piece(notes="dz:purse:2").expect_quantity(3)
    pile = table.piece(notes="dz:spice")
    pile.expect_count(1)
    pile.expect_quantity(2)
    table.screenshot("combined-payment")

    table.step("Red collects both payments in one move")
    red.drag(pile, recipient)
    table.settle()
    table.piece(notes="dz:purse:2").expect_quantity(5)
    pile.expect_absent()


def test_kiss_opening_bid_wins_after_five_passes(table):
    players = begin_play(table, "KISS")
    host = players[0]
    table.step("Rotate through charity and lay out the first auction")
    for phase in (2, 3):
        host.rotate(table.piece(notes=f"dz:phase:{phase}"), 30)
        table.settle()
    table.expect("JSON.decode(onSave()).phaseStep", 3)
    auction = table.piece(notes="dz:auction:face")
    host.click(auction, "Lay out cards")
    table.settle()
    host.click(auction, "Start bidding")
    table.settle()
    table.expect("JSON.decode(onSave()).auction.number", 1)
    table.expect("type(JSON.decode(onSave()).bidder.turn)", "number")
    opener = table.eval("JSON.decode(onSave()).bidder.turn")

    table.step("The opener bids one spice and each other player passes in order")
    bidder = players[opener - 1]
    bidder.click(auction, "+")
    table.settle()
    bidder.click(auction, "Confirm")
    table.settle()
    for offset in range(1, len(players)):
        seat = (opener + offset - 1) % len(players) + 1
        table.expect("JSON.decode(onSave()).bidder.turn", seat)
        players[seat - 1].click(auction, "Pass")
        table.settle()
    table.expect("JSON.decode(onSave()).bidder.turn", None)
    table.expect("JSON.decode(onSave()).auction.history[1].winner", opener)
    table.expect("JSON.decode(onSave()).auction.history[1].amount", 1)
    table.screenshot("winning-bid")

    table.step("The winner takes the card into their hand")
    before = [player.hand_size() for player in players]
    bidder.click(auction, "Take")
    table.settle()
    for player, size in zip(players, before):
        player.expect_hand(size + 1 if player == bidder else size)
