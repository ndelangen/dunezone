"""Two factions with matching leaders and traitors for opening setup."""

from test import responses


SETUP_COIN = "dz:setup:coin"
SEATS = ("White", "Red")
LEADERS = ("One", "Two", "Three")
PLANNERS = {f"{role}:{color}:{key}" for color in SEATS
            for role, key in (("wheel", "advanced"), ("mount", 1), ("dial", 0), ("dial", 1))}


def position_xyz(piece):
    pos = piece.getPosition()
    return [pos.x, pos.y, pos.z]


def position_xz(piece):
    pos = piece.getPosition()
    return pos.x, pos.z


def setup_data():
    fixtures = responses()
    first = fixtures["factions/" + "a" * 32]["data"]
    first["extras"] = [fixtures["rulesets/r"]["slots"][0]["asset"]]
    first["rules"]["treacheryCount"] = 1
    for prefix in ("a", "b"):
        faction = fixtures["factions/" + prefix * 32]
        faction["data"]["leaders"] = [{"memberId": name, "name": name} for name in LEADERS]
        faction["cardbacks"] = {"traitor": "/published/cards/test/back.jpg"}
        for kind in ("leaders", "traitors"):
            faction[kind] = [{"memberId": name, "front": f"/published/{kind}/{prefix}/{name}.jpg"} for name in LEADERS]
    return fixtures


def inventory():
    pieces = {"map", "bank", "traitors", "setup:coin"}
    for i, color in enumerate(SEATS, 1):
        pieces.update({
            f"private:{color}", f"shield:{i}",
            f"purse:{i}", f"items:{i}", f"faction:{i}",
        })
        pieces.update(f"leader:{i}:{name}" for name in LEADERS)
    return pieces
