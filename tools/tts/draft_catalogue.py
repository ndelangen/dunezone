"""Catalogue and table labels shared across the draft scenarios."""

DRAFT_PREFIX = "dz:draft:"
FLEET_01 = "fleet-01"
FLEET_04 = "fleet-04"
HOUSE_04_DAWN = "House 04 / Dawn"
HOUSE_60_DAWN = "House 60 / Dawn"
HOUSE_71_DAWN = "House 71 / Dawn"
HOUSE_71_DRIFT_MOON = "House 71 / Drift Moon"
HOUSE_71_QUERY = "house 71"
NEXT_ARROW = "dz:draft:next"
SCOPE_CONTROL = "dz:draft:scope"
SEARCH_FIELD = "dz:draft:search"


def dawn_label(index):
    return f"House {index:02d} / Dawn"


def catalogue(count=72):
    # Linked families sort last by name. One has a second, unlinked variant.
    rows = [
        {
            "id": f"{i:032d}", "slug": f"fleet-{i:02d}", "familyId": f"house-{i}", "name": f"House {i:02d}",
            "variantName": "Dawn", "linked": 60 <= i < 72, "published": True, "color": "#395457",
            "token": f"/published/faction-tokens/{i:032d}/token.jpg?v=dawn", "emblemObj": "/obj/generic/choam.obj",
        }
        for i in range(count)
    ]
    rows.append({**rows[71], "id": "a" * 32, "slug": "silver-thread", "linked": False, "variantName": "Drift Moon",
                 "token": f"/published/faction-tokens/{'a' * 32}/token.jpg?v=silver"})
    return rows
