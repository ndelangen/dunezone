from dune_table import begin_play
from smoke_payments import _click as click_bid


def test_gf9_collect_two_single_spice_payments(table):
    game = begin_play(table, "GF9")
    table.step("Pay the same faction twice during the spice blow")
    payer, recipient = game.find("dz:faction:1"), game.find("dz:faction:2")
    for _ in range(2):
        assert game.onObjectNumberTyped(payer, "White", 1)
        game.dropOn(payer, recipient)
    table.expect("find('dz:purse:1').getQuantity()", 1)
    table.expect("find('dz:purse:2').getQuantity()", 3)
    table.expect("find('dz:spice').getQuantity()", 2)
    table.screenshot("combined-payment")

    table.step("Collect the pile into the recipient's reserve")
    pile = game.find("dz:spice")
    guid = pile.getGUID()
    game.dropOn(pile, recipient, "Red")
    table.expect("find('dz:purse:2').getQuantity()", 5)
    table.expect(f"getObjectFromGUID('{guid}') == nil", True)


def test_kiss_opening_bid_wins_after_five_passes(table):
    game = begin_play(table, "KISS")
    table.step("Rotate through charity and lay out the first auction")
    game.turn(game.find("dz:phase:2"), 30)
    game.turn(game.find("dz:phase:3"), 30)
    table.expect("JSON.decode(onSave()).phaseStep", 3)
    click_bid(game, "Lay out cards")
    click_bid(game, "Start bidding")
    table.expect("JSON.decode(onSave()).bidder.lot", "1")
    table.expect("type(JSON.decode(onSave()).bidder.turn)", "number")
    opener = table.eval("JSON.decode(onSave()).bidder.turn")

    table.step("Bid one spice and pass for every other faction")
    click_bid(game, "+")
    click_bid(game, "Confirm")
    for _ in range(4):
        click_bid(game, "Pass")
    table.expect("type(JSON.decode(onSave()).bidder.turn)", "number", label="One challenger remains")
    click_bid(game, "Pass")
    table.expect("JSON.decode(onSave()).bidder.turn", None)
    table.expect("JSON.decode(onSave()).bidder.high", opener)
    table.expect("JSON.decode(onSave()).bidder.amount", 1)
    table.screenshot("winning-bid")
