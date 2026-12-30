"""Exercise the spice bank, transfers and bidding on the compiled table."""

import json
from xml.etree import ElementTree

from smoke_table import FIRST_FACTION, FIRST_PURSE, SECOND_FACTION


AUCTION_FACE = "dz:auction:face"


def check_payments(game):
    token = game.find(FIRST_FACTION)
    assert all(o.getGMNotes() != "dz:receive:1" for o in game.getObjects().values())
    purse = game.find(FIRST_PURSE).data.ContainedObjects
    coin = game.find("Spice bank").takeObject()
    game.dropOn(coin, token)
    assert coin.isDestroyed()
    assert len(purse) == 4
    game.turn(token, 15, "Red")
    game.turn(token, 15)
    game.flip(token)
    assert token.is_face_down
    game.flip(token)
    assert not token.is_face_down

    return token


def _withdraw_alliance_offer(game, token, other):
    stand = game.find("dz:alliance:1")
    game.dropOn(stand, other)
    assert len(json.loads(game.onSave())["alliances"]["offers"]) == 1
    game.dropOn(stand, token)
    assert not json.loads(game.onSave())["alliances"]["offers"]


def _cancel_payments(game, token, pay, load):
    assert not game.onObjectNumberTyped(token, "Red", 1)
    pay(2)
    game.turn(token, 15, "Red")
    assert "Pay 2" in token.xml
    game.flip(token)
    assert not token.is_face_down
    assert not token.xml
    pay(3)
    game.onPlayerChangeColor("White")
    assert not token.xml
    pay(3)
    load(game.onSave())
    assert not token.xml
    pay(3)
    game.dropOn(token, game.find("dz:tanks:1"))
    assert not token.xml


def check_transfers(game, load):
    token, other = game.find(FIRST_FACTION), game.find(SECOND_FACTION)
    _withdraw_alliance_offer(game, token, other)
    purse, recipient = game.find(FIRST_PURSE), game.find("dz:purse:2")
    bank = game.find("dz:bank")
    a, b, deposits = purse.getQuantity(), recipient.getQuantity(), bank.deposits

    def balances(left, right, paid=0):
        assert (purse.getQuantity(), recipient.getQuantity(), bank.deposits) == (left, right, deposits + paid)

    def pay(n):
        assert game.onObjectNumberTyped(token, "White", n)
        assert f"Pay {n}</Text>" in token.xml
        assert 'visibility="White"' in token.xml

    assert not game.tryObjectEnterContainer(bank, token)
    _cancel_payments(game, token, pay, load)
    pay(3)
    game.dropOn(token, other, "Red")
    pay(a + 1)
    game.dropOn(token, other)
    purse.data.ContainedObjects[1].Number = 3
    pay(a)
    game.dropOn(token, other)
    purse.data.ContainedObjects[1].Number = None
    balances(a, b)

    # Turning a crest doesn't start a new payment. Collect both sends at once.
    def stacks():
        return [o for o in game.getObjects().values() if o.getGMNotes() == "dz:spice"]

    pay(2)
    balances(a, b)
    game.dropOn(token, other)
    balances(a - 2, b)
    game.turn(other, 15, "Red")
    pay(2)
    game.turn(token, 15)
    assert "Pay 2" in token.xml
    game.dropOn(token, other)
    balances(a - 4, b)
    [first] = stacks()
    assert first.getQuantity() == 4
    game.Player.Red.seated = True
    game.dropOn(first, other, "Red")
    balances(a - 4, b + 4)
    pay(1)
    game.dropOn(token, bank)
    balances(a - 5, b + 4, paid=1)
    recipient.destruct()
    pay(2)
    game.dropOn(token, other)
    assert purse.getQuantity() == a - 5
    assert not stacks()


def check_charity(game):
    token = game.find(FIRST_FACTION)
    bank, purse = game.find("dz:bank"), game.find(FIRST_PURSE)
    before = purse.getQuantity()
    assert not game.onObjectNumberTyped(token, "Red", 2)
    assert game.onObjectNumberTyped(token, "White", 0)
    game.flush()
    assert purse.getQuantity() == before
    game.flip(token)
    assert not token.is_face_down
    assert game.onObjectNumberTyped(token, "White", 2)
    game.flush()
    assert purse.getQuantity() == before + 3
    # TTS reports 99 for an infinite bag even when the next draw exceeds that.
    assert game.onObjectNumberTyped(token, "White", 100)
    game.flush()
    assert purse.getQuantity() == before + 103
    assert len(bank.data.ContainedObjects) == 1


def check_auction_setup(game):
    supply = game.find("dz:supply:treachery")
    assert supply.getPosition().z == game.find("dz:bay:tray:treachery").getPosition().z
    assert not json.loads(game.onSave())["auction"].get("current")
    tags = [o.getGMNotes() for o in game.getObjects().values()]
    assert not any(tag.startswith(("dz:bidder:", "dz:auction:")) for tag in tags)
    assert not {"dz:bay:auction", "dz:bay:count"}.intersection(tags)


def bid_option_button(xml, label, color="White"):
    root = ElementTree.fromstring(f"<root>{xml or ''}</root>")
    panel = root.find(f'.//Panel[@id="bidOptions_{color}"][@visibility="{color}"]')
    if panel is None:
        return None
    for button in panel.iterfind('.//Button[@onClick="bidChoice"]'):
        if button.text != label:
            continue
        key = button.get("id", "")
        if key.startswith("bidOption"):
            return key
    return None


def _bid(game):
    return json.loads(game.onSave())["bidder"]


def _click(game, label, color="White", frames=None):
    face = game.find(AUCTION_FACE)
    root = ElementTree.fromstring(f"<root>{face.xml}</root>")
    controls = [node for node in root.iter() if node.get("onClick") == "Global/bidChoice"]
    matches = [node for node in controls if node.text == label or node.get("tooltip") == label]
    assert len(matches) == 1, (label, [node.text for node in controls])
    game.bidChoice(game.Player[color], "-1", matches[0].get("id"))
    game.flush(frames)


def _choose_auto(game):
    _click(game, "Options")
    button = bid_option_button(game.stormXml, "Auto")
    assert button
    game.bidChoice(game.Player.White, "-1", button)
    game.flush()


def _set_lot_count(game, crest, lot):
    game.flip(crest)
    assert ">1</Text>" in game.find(AUCTION_FACE).xml
    game.flip(crest)
    assert ">2</Text>" in game.find(AUCTION_FACE).xml
    game.Player.Red.seated = True
    game.flip(game.find(SECOND_FACTION))
    assert game.find(SECOND_FACTION).is_face_down
    game.flip(game.find(SECOND_FACTION))
    assert not game.find(SECOND_FACTION).is_face_down
    game.Player.Red.seated = False
    _click(game, "+", "Red")
    _click(game, "Lay out cards", "Red")
    assert lot.getPosition().z == game.find("dz:bay:tray:treachery").getPosition().z
    assert "count" not in json.loads(game.onSave())["auction"]
    _click(game, "+")
    assert json.loads(game.onSave())["auction"]["count"] == 3
    _click(game, "Options", "Red")
    assert json.loads(game.onSave())["auction"]["count"] == 3
    _choose_auto(game)
    assert "count" not in json.loads(game.onSave())["auction"]


def _prepare_lot(game, phase, lot, load):
    _click(game, "Lay out cards", frames=1)
    game.turn(phase, 30)
    assert not phase.getLock()
    assert lot.is_face_down
    assert _bid(game)["lot"] == lot.getGUID()
    _click(game, "Start bidding", "Red")
    prepared = json.loads(game.onSave())
    assert prepared["auction"]["prepared"] == prepared["phaseStep"]
    load(game.onSave())
    # The draft can seat either faction at White. The dial should face seat one.
    opener = next(row["name"] for row in prepared["order"] if row["seat"] == 1)
    _click(game, f"Start bid at {opener}")
    assert game.find(AUCTION_FACE).getRotation().y == 0
    _click(game, "Start bidding")
    assert "prepared" not in json.loads(game.onSave())["auction"]
    assert _bid(game)["turn"] == 1
    assert _bid(game)["seconds"] == 30


def _check_winning_bid(game):
    bid = _bid(game)
    assert "turn" not in bid
    assert bid["high"] == 1
    assert bid["amount"] == 3


def check_auction(game, load, phase):
    lot = game.find("dz:supply:treachery")
    crest = game.find(FIRST_FACTION)
    _set_lot_count(game, crest, lot)
    _prepare_lot(game, phase, lot, load)
    _click(game, "+", "Red")
    assert _bid(game)["amount"] == 0
    game.Player.White.showInputDialog = lambda _, default, respond: respond("4", "White")
    _click(game, "Bid")
    game.Player.White.showInputDialog = None
    game.rotate(crest, 0, True, "Red")
    assert not crest.is_face_down
    assert _bid(game)["turn"] == 1
    assert _bid(game)["amount"] == 4
    _click(game, "-")
    _click(game, "Confirm")
    assert _bid(game)["turn"] == 2
    assert _bid(game)["amount"] == 3
    assert game.find(AUCTION_FACE).getRotation().y == 180
    # White can pass for Red even while inspecting the lot.
    lot.held_by_color = "White"
    _click(game, "Pass")
    lot.held_by_color = None
    game.onObjectDrop("White", lot)
    game.flush()
    _check_winning_bid(game)
    load(game.onSave())
    _check_winning_bid(game)
