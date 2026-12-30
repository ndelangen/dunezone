"""Six seats on the compiled starter, with a small synthetic catalogue."""

import json
import re
from importlib import import_module

from compiled_table import fresh_save


def catalogue(edition):
    fixtures = import_module("test-leaders").roster(6)
    rules = fixtures["rulesets/r"]
    rules["board"]["skins"] = []
    rules["ruleset"].update(name=edition, slug=edition.lower())
    # Seven starting cards leave a complete six-card auction without a native deck cut.
    fixtures["assets/deck/treachery"]["members"][0]["count"] = 13
    for i, row in enumerate(rules["factions"]):
        faction = fixtures["factions/" + row["id"]]
        faction["traitors"] = faction["leaders"]
        faction["cardbacks"] = {"traitor": "/published/cards/test/back.jpg"}
        # The roster shares one rules dictionary. Give only one faction the extra card.
        faction["data"]["rules"] = dict(faction["data"]["rules"], treacheryCount=2 if i == 0 else 1)
    if edition == "GF9":
        skills = dict(type="deck", id="skills", slug="skills", name="Leader skills")
        rules["slots"].append(dict(slot="custom", asset=skills))
        fixtures["assets/deck/skills"] = dict(
            asset=skills, back="/published/decks/skills/cardback.jpg",
            members=[dict(count=15, asset=dict(type="card-leaderability"),
                          front="/published/leader-skill-cards/test/card.jpg")],
        )
    return fixtures


def draft(table, edition):
    if table.engine != "sim":
        raise ValueError("This scenario uses simulated players. Run it with --engine sim.")
    replies = catalogue(edition)

    def setup(lua):
        lua.globals().fetch = lambda key: json.dumps(replies[key])

    table.step("Open the six-player " + edition + " draft")
    players = table.seat("White", "Red", "Orange", "Green", "Blue", "Purple")
    table.setup = setup
    table.load(table.save or fresh_save())
    table.settle()
    players[0].flip(table.piece(name=edition))
    table.settle()
    table.expect("JSON.decode(onSave()).stage", "draft")
    table.expect("JSON.decode(onSave()).seats", [player.color for player in players])
    table.piece(notes="dz:hand").expect_count(6)
    return players


def select_factions(table, players):
    for seat, player in enumerate(players, 1):
        player.flip(table.piece(notes=f"dz:draft:crest:{seat}"))
        table.settle()
    players[0].click(table.piece(notes="dz:draft:start"))
    table.settle()


def begin_play(table, edition):
    players = draft(table, edition)
    table.step("Each player picks a faction and confirms their own seat")
    # The first faction in the draft gets the extra card, wherever it lands.
    bonus = table.eval("JSON.decode(onSave()).draft[1].id")
    select_factions(table, players)
    table.expect("JSON.decode(onSave()).stage", "swap")
    for seat, player in enumerate(players, 1):
        player.flip(table.piece(notes=f"dz:swap:crest:{seat}"))
        table.settle()
    table.expect("#JSON.decode(onSave()).order", 6)
    table.screenshot("traitor-deal")
    choose_traitors(table, players)
    deal_and_place(table, players, edition, bonus)
    set_storm(table)
    return players


def choose_traitors(table, players):
    table.step("Deal four traitors per player")
    players[0].click(table.piece(notes="dz:opening:deal"))
    table.settle()
    for player in players:
        player.expect_hand(4)

    table.step("Everyone returns three traitors by flipping them in hand")
    for player in players:
        for card in player.hand()[:3]:
            player.flip(card)
    table.settle()
    for player in players:
        player.expect_hand(1)
    table.screenshot("traitor-returns")


def deal_and_place(table, players, edition, bonus):
    host = players[0]
    if edition == "GF9":
        table.step("Deal two additional skills per player")
        host.click(table.piece(notes="dz:opening:skills"))
        table.settle()
        for player in players:
            player.expect_hand(3)

    table.step("Deal seven treachery cards and confirm placement at every seat")
    coin = table.piece(notes="dz:setup:coin")
    host.flip(coin)
    table.settle()
    host.click(table.piece(notes="dz:opening:treachery"))
    table.settle()
    count = 4 if edition == "GF9" else 2
    for faction in table.eval("JSON.decode(onSave()).order"):
        player = players[faction["seat"] - 1]
        player.expect_hand(count + int(faction["id"] == bonus))
    host.flip(coin)
    table.settle()
    for seat, player in enumerate(players, 1):
        player.flip(table.piece(notes=f"dz:order:{seat}"))
        table.settle()
    host.flip(coin)
    table.settle()


def set_storm(table):
    table.step("The two players beside the storm confirm their private choices")
    answers = [key for key in table.ui_ids() if re.fullmatch(r"storm_\d+_\w+_confirm", key)]
    assert len(answers) == 2, answers
    for button in answers:
        color = button.split("_")[2]
        table.player(color).click_ui(button)
        table.settle()
    table.expect("JSON.decode(onSave()).phaseStep", 1)
    table.screenshot("first-turn")
