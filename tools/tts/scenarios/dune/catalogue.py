"""Reuse the Dune starter build and offline catalogue fixtures from the Lua simulations."""

import json
import sys
from importlib import import_module

from compiled_table import fresh_save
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
        skills = {"type": "deck", "id": "skills", "slug": "skills", "name": "Leader skills"}
        rules["slots"].append({"slot": "custom", "asset": skills})
        fixtures["assets/deck/skills"] = {
            "asset": skills,
            "back": "/published/decks/skills/cardback.jpg",
            "members": [{
                "count": 15,
                "asset": {"type": "card-leaderability"},
                "front": "/published/leader-skill-cards/test/card.jpg",
            }],
        }
    return fixtures


if __name__ == "__main__":
    json.dump(fresh_save() if sys.argv[1] == "starter" else catalogue(sys.argv[1]), sys.stdout)
