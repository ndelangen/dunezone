"""Six seats on the compiled starter, with a small synthetic catalogue."""

import json
import re
from importlib import import_module

from compiled_table import fresh_save
from smoke_table import click_control, pick_factions, start_draft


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


def flip(table, tag):
    table.flip(table.eval(f"find('{tag}').getGUID()"))
    table.run("flush()")


def draft(table, edition):
    if table.engine != "sim":
        raise ValueError("This scenario uses simulated players. Run it with --engine sim.")
    replies = catalogue(edition)

    def setup(lua):
        lua.globals().fetch = lambda key: json.dumps(replies[key])
        # Deal in a known order. This fixture covers card counts and ownership.
        lua.execute(import_module("test-opening-cards").CARDS)
        lua.execute("""
            local players = {}
            for i, color in ipairs({"White", "Red", "Orange", "Green", "Blue", "Purple"}) do
                local player = Player[color]
                player.seated, player.steam_id = true, "player-" .. i
                hands[color] = {}
                player.getHandCount = function() return 1 end
                player.getHandObjects = function() return hands[color] end
                players[i] = player
            end
            Player.getPlayers = function() return players end
            function handSizes()
                local counts = {}
                for i, player in ipairs(players) do counts[i] = #player.getHandObjects() end
                table.sort(counts)
                return counts
            end
        """)

    table.step("Open the six-player " + edition + " draft")
    table.setup = setup
    table.load(table.save or fresh_save())
    g = table.lua.globals()
    g.flush()
    flip(table, edition)
    table.expect("JSON.decode(onSave()).stage", "draft")
    table.expect("#Hands.getHands()", 6)
    return g


def begin_play(table, edition):
    g = draft(table, edition)
    table.step("Pick six factions and mark all seats ready")
    pick_factions(g, 6)
    start_draft(g)
    table.expect("JSON.decode(onSave()).stage", "swap")
    for seat in range(1, 7):
        flip(table, f"dz:swap:crest:{seat}")
    table.expect("#JSON.decode(onSave()).order", 6)
    table.screenshot("traitor-deal")

    table.step("Deal four traitors per player")
    click_control(g, "dz:opening:deal")
    table.expect("handSizes()", [4] * 6, label="Traitors in each hand")
    if edition == "GF9":
        table.step("Deal two additional skills per player")
        click_control(g, "dz:opening:skills")
        table.expect("handSizes()", [6] * 6, label="Hands after the skills deal")

    table.step("Deal seven treachery cards and complete troop placement")
    flip(table, "dz:setup:coin")
    click_control(g, "dz:opening:treachery")
    table.expect("JSON.decode(onSave()).opening.index", 2)
    count = 7 if edition == "GF9" else 5
    table.expect("handSizes()", [count] * 5 + [count + 1], label="Hands after the treachery deal")
    flip(table, "dz:setup:coin")
    for seat in range(1, 7):
        flip(table, f"dz:order:{seat}")
    flip(table, "dz:setup:coin")

    table.step("Confirm both storm choices to start the first turn")
    answers = re.findall(r'id="(storm_\d+_(\w+)_confirm)"', g.stormXml)
    assert len(answers) == 2, answers
    for button, color in answers:
        g.chooseStormNumber(g.Player[color], "", button)
    g.flush()
    table.expect("JSON.decode(onSave()).phaseStep", 1)
    table.screenshot("first-turn")
    return g
