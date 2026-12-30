"""Offline catalogue replies for the Dune scenarios."""

import json
import sys
from importlib import import_module

from smoke_table import responses


def catalogue(edition):
    if edition == "portable":
        fixtures = responses()
        fixtures["rulesets/r"]["board"]["skins"] = []
        return fixtures
    if edition not in ("KISS", "GF9"):
        raise ValueError(f"Unknown test catalogue {edition!r}")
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


if __name__ == "__main__":
    json.dump(catalogue(sys.argv[1]), sys.stdout)
