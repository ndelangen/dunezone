"""Play from the welcome table through the opening storm."""

import json
from xml.etree import ElementTree

from compiled_table import static_url
from smoke_payments import check_auction_setup
from smoke_table import (
    FIRST_FACTION,
    SECOND_ORDER,
    choose_prediction,
    click_control,
    pick_factions,
    responses,
    start_draft,
    start_trade,
    to_python,
)


AMBER_GOLD = "Amber / Gold"
DRAFT_PREFIX = "dz:draft:"
WEATHER_DECKS = ("dz:supply:storm", "dz:supply:spice")


def _choose_ruleset(game, check_relief):
    token = game.find("KISS")
    assert all(o.getGMNotes() != "dz:welcome:scope" for o in game.getObjects().values())
    assert len(game.views) == 1
    assert token.data.Name == "Custom_Model"
    assert token.data.CustomMesh.MeshURL == static_url("/obj/ruleset/base.obj")
    assert token.data.CustomMesh.ColliderURL == static_url("/obj/ruleset/collider.obj")
    cover = token.data.ChildObjects[1].CustomMesh
    assert cover.MeshURL == static_url("/obj/ruleset/cover.obj")
    assert cover.DiffuseURL == static_url("/image/rulebook-cover/desert-citadel-large.jpg")
    game.rotate(token, 0, True, "Red")
    assert json.loads(game.onSave())["stage"] == "welcome"
    game.Player.Red.seated = True
    game.onChat("https://dune.zone/rulesets/kiss", game.Player.White)
    game.flush()
    game.Player.Red.seated = False
    assert len(game.views) == 2
    assert game.views[2] > game.views[1]
    draft = json.loads(game.onSave())
    assert token.isDestroyed()
    assert draft["stage"] == "draft"
    assert draft["rule"] == "kiss"
    assert [row["enabled"] for row in draft["draft"]] == [False, False, False]
    for key in ("prev", "next"):
        check_relief(DRAFT_PREFIX + key, "generic/arrowhead-triangle")
    tags = {o.getGMNotes() for o in game.getObjects().values()}
    assert "dz:draft:settings" not in tags
    assert "dz:draft:supply" not in tags
    assert "dz:draft:supplyValue" not in tags
    for key, symbol in (("rule", "tools"), ("count", "hand")):
        check_relief(DRAFT_PREFIX + key, "icon/" + symbol)
    return draft


def _try_map_skins(game, draft, check_relief):
    skin = "dz:draft:skin"
    first_skin = game.find(skin)
    assert draft["skin"] == "custom"
    game.turn(first_skin, -15)
    classic = game.find(skin)
    assert classic.data.ChildObjects[1].CustomMesh.MeshURL.endswith("boards/b/0.obj")
    assert len(classic.data.AttachedVectorLines) == 3  # Two territories and a sector line.
    game.rotate(classic, 15, False, "Red")
    assert not classic.isDestroyed()
    game.turn(classic, 15)
    sample = game.find(skin)
    assert sample.getGUID() == first_skin.getGUID()
    assert not sample.getLock()
    assert sample.interactable
    assert classic.getLock()
    assert not classic.interactable
    assert classic.getPosition().y < 0
    mesh = sample.data.ChildObjects[1].CustomMesh
    assert mesh.MeshURL.endswith("boards/b/0-skin.obj")
    assert mesh.DiffuseURL.endswith("images/custom-board-skins/x/skin.png?v=one")
    assert json.loads(game.onSave())["skin"] == "custom"
    game.flip(sample)
    check_relief(skin, "icon/landscape")
    game.flip(game.find(skin))
    assert game.find(skin).data.ChildObjects[1].CustomMesh.DiffuseURL is None
    game.rotate(game.find(skin), -15, False, "White", 0)
    loading = game.find(skin)
    loading.held_by_color = "White"
    game.flush()
    assert not loading.isDestroyed()
    loading.held_by_color = None
    game.dropOn(loading, game.find("dz:draft:start"))
    assert loading.getLock()
    assert not loading.interactable
    assert loading.getPosition().y < 0
    assert game.find(skin).data.ChildObjects[1].CustomMesh.DiffuseURL.endswith("/y/skin.png")
    game.flip(game.find(skin))


def _filter_draft(game):
    small = "dz:draft:pool:" + "a" * 32
    pick_factions(game)
    game.turn(game.find(AMBER_GOLD), 15)
    assert game.find("Amber / Silver")
    # Filter the shared rows without disturbing the current pool.
    click_control(game, "dz:draft:scope")
    game.searchFactions(game.find("dz:draft:search"), "White", "Jade", False)
    assert json.loads(game.onSave())["search"] == "Jade"
    blue = game.find("dz:draft:pool:" + "b" * 32)
    assert game.find(small).data.Nickname.endswith("Silver")
    game.turn(game.find(small), -15)
    assert game.find("Jade / Gold")
    assert not blue.isDestroyed()
    assert game.find(small).data.Nickname.endswith("Gold")
    game.dropOn(game.find(small), game.find("dz:draft:start"))
    assert json.loads(game.onSave())["page"] == 1
    assert game.find(AMBER_GOLD).highlighted
    assert blue.getGUID() == game.find("Blue / Gold").getGUID()
    game.flip(game.find(AMBER_GOLD))
    assert [row["enabled"] for row in json.loads(game.onSave())["draft"]] == [False, True, False]
    assert game.find("Blue / Gold")
    game.flip(game.find(AMBER_GOLD))
    assert game.find(AMBER_GOLD)


def offer_trade(game, check_relief):
    draft = _choose_ruleset(game, check_relief)
    _try_map_skins(game, draft, check_relief)
    _filter_draft(game)
    assert game.onObjectNumberTyped(game.find("dz:draft:count"), "White", 16)
    game.flush()
    assert len(game.Hands.getHands()) == 16
    game.flip(game.find("dz:draft:count"))
    assert len(game.Hands.getHands()) == 2
    game.flip(game.find(AMBER_GOLD))
    start_draft(game)
    assert json.loads(game.onSave())["stage"] == "draft"
    game.flip(game.find(AMBER_GOLD))
    start_draft(game)
    swap = json.loads(game.onSave())
    assert swap["stage"] == "swap"
    assert len(game.views) == 3
    assert game.views[3] > game.views[2]
    assert {pick["id"] for pick in swap["picks"]} == {"a" * 32, "b" * 32}

    crest1, crest2 = _crest(game, 1), _crest(game, 2)
    names = (crest1.data.Nickname, crest2.data.Nickname)
    game.dropOn(crest1, crest2)
    return names


def _crest(game, seat):
    return game.find(f"dz:swap:crest:{seat}")


def _ready(game):
    return {p["seat"] for p in json.loads(game.onSave())["picks"] if p["ready"]}


def _flip_ready(game, seat, color="Red"):
    # Leave time for a seat change before the last vote starts the deal.
    game.rotate(_crest(game, seat), 0, True, color, 20)


def _pending_map(game):
    start_trade(game, duration=0)
    for _ in range(10):
        game.flush(1)
        maps = [o for o in game.getObjects().values() if o.getGMNotes() == "dz:map"]
        if maps:
            assert len(maps) == 1
            return maps[0]
    raise AssertionError("Start did not spawn a map.")


def _replace_guest(game, restore):
    white, red = game.Player.White, game.Player.Red
    offer = game.find("dz:swap:offer:1:2")
    red.seated, red.steam_id, red.steam_name = True, "guest-one", "Private Name"
    game.onPlayerChangeColor("Red")
    assert offer.isDestroyed()

    # A replacement can precede the color event. Accepting an old offer must do nothing.
    game.dropOn(_crest(game, 2), _crest(game, 1), "Red")
    stale = game.find("dz:swap:offer:2:1")
    name = _crest(game, 1).data.Nickname
    red.steam_id = "guest-two"
    game.rotate(stale, 15, False, "White")
    assert stale.isDestroyed()
    assert _crest(game, 1).data.Nickname == name
    game.dropOn(_crest(game, 1), _crest(game, 2))
    guest_offer = game.onSave()
    assert red.steam_id not in guest_offer
    assert red.steam_name not in guest_offer
    white.steam_id = "host-id"
    restore(guest_offer)
    assert not json.loads(game.onSave())["offers"]


def _swap_host_and_guest(game, restore):
    white, red = game.Player.White, game.Player.Red
    game.flip(_crest(game, 1))
    # Only Red can ready Red's seat.
    _flip_ready(game, 2, "White")
    assert _ready(game) == {1}
    _flip_ready(game, 2)
    assert _ready(game) == {1, 2}
    game.rotate(_crest(game, 2), 0, True, "Red")
    assert _ready(game) == {1}
    _flip_ready(game, 2)
    assert _ready(game) == {1, 2}
    saved = game.onSave()
    white.steam_id, red.steam_id = red.steam_id, white.steam_id
    white.host, red.host = False, True
    game.onPlayerChangeColor("White")
    assert not _ready(game)
    white.steam_id, red.steam_id = red.steam_id, white.steam_id
    white.host, red.host = True, False
    restore(saved)
    assert _ready(game) == {1}
    _flip_ready(game, 2)
    game.onPlayerChangeColor("Grey")
    red.seated = False
    # Check before the empty seat lets setup start.
    game.flush(1)
    assert game.find("dz:swap:state:2").data.Text.Text == "Open to trade"
    restore(saved)
    assert _ready(game) == {1}


def _rejoin_solo_table(game, restore, pending):
    white, red = game.Player.White, game.Player.Red
    # A host without a seat can still prepare and reload an all-ready solo table.
    white.seated, game.Player.Grey = False, white
    game.onPlayerChangeColor("Grey")
    for seat in (1, 2):
        _flip_ready(game, seat, "Grey")
    solo = game.onSave()
    restore(solo)
    assert _ready(game) == {1, 2}
    white.seated, game.Player.Grey = True, None
    restore(solo)
    red.seated, red.steam_id = True, None
    game.onPlayerChangeColor("Red")
    assert _ready(game) == {1}
    _flip_ready(game, 2)
    game.onPlayerChangeColor("Red")  # Focus changed, but the same seat is still occupied.
    assert _ready(game) == {1, 2}
    game.onPlayerDisconnect(red)  # The roster can lag a disconnect by a frame.
    assert _ready(game) == {1}


def _interrupt_deal(game, restore):
    red = game.Player.Red
    # Restart while the old requests are in flight, then replace Red again
    # between the map spawn and its callback. Neither attempt may deal pieces.
    old_fetch, replies = game.fetch, responses()
    game.fetch = lambda key: json.dumps(replies[key])
    _flip_ready(game, 2)
    start = game.find("dz:swap:start")
    start_trade(game, duration=0)
    red.steam_id = "guest-three"
    game.onPlayerChangeColor("Red")
    game.rotate(_crest(game, 2), 0, True, "Red", 0)
    board = _pending_map(game)
    red.steam_id = "guest-four"
    game.flush()
    assert board.isDestroyed()
    assert not start.isDestroyed()
    assert _ready(game) == {1}

    # TTS saves spawned objects, but the callback that starts play won't survive a reload.
    _flip_ready(game, 2)
    board = _pending_map(game)
    before_callback = game.onSave()
    game.discardCallbacks()
    game.fetch = old_fetch
    restore(before_callback)
    assert board.isDestroyed()
    assert _ready(game) == {1}


def check_seat_changes(game, load, pending):
    def restore(saved):
        pending.update(responses())
        load(saved)

    original = game.onSave()
    _replace_guest(game, restore)
    _swap_host_and_guest(game, restore)
    _rejoin_solo_table(game, restore, pending)
    _interrupt_deal(game, restore)
    white, red = game.Player.White, game.Player.Red
    red.seated, red.steam_id, red.steam_name = False, None, None
    white.steam_id = None
    restore(original)


def start_play(game, names, pending):
    # Turning an offer accepts it.
    game.rotate(game.find("dz:swap:offer:1:2"), 15, False, "White")
    assert _crest(game, 1).data.Nickname == names[1]
    assert _crest(game, 2).data.Nickname == names[0]
    # Nobody sits at seat 2, so White's ready crest starts setup.
    game.flip(_crest(game, 1))
    assert not pending
    assert sum(o.getGMNotes() == "dz:map" for o in game.getObjects().values()) == 1


def check_prediction(game):
    row = json.loads(game.onSave())["predictions"]["rows"][0]
    owner = row["owner"]
    other = "Red" if owner == "White" else "White"
    was_seated = game.Player[owner].seated
    if not was_seated:
        game.Player[owner].seated = True
        game.onPlayerChangeColor(owner)
        game.flush()
    assert ElementTree.fromstring(game.stormXml).get("visibility") == owner
    choose_prediction(game, owner, "pick2", *(["plus"] * 5), "confirm")
    expected_turn = "turn 6"
    seal = game.find("dz:prediction:1:seal")
    assert seal.is_face_down
    assert not seal.xml
    seal.zones[1] = game.find("dz:private")
    game.rotate(seal, 0, True, other)
    assert expected_turn not in seal.data.Nickname
    game.rotate(seal, 0, True, owner)
    assert expected_turn not in seal.data.Nickname
    seal.zones[1] = None
    game.rotate(seal, 0, True, owner)
    assert seal.data.Nickname.endswith(expected_turn)
    assert 'image="mark2"' in seal.xml
    assert 'image="digit6"' in seal.xml
    assert "visibility" not in seal.xml
    game.Player[owner].seated = was_seated


def _check_hidden_pieces(game):
    waiting = [o for o in game.getObjects().values() if o.getGMNotes().startswith(
        ("dz:troop:", "dz:terrain:", *WEATHER_DECKS, "dz:letters:"))]
    assert waiting
    for piece in waiting:
        assert piece.getPosition().y < 0
        assert piece.getLock()
        assert not piece.interactable
        assert "Grey" in piece.hidden.values()
    assert not any(o.getGMNotes().startswith("dz:bay:") for o in game.getObjects().values())
    draw = game.find("dz:supply:treachery").getPosition()
    assert (draw.x, draw.z) == (0, 4)


def _check_placement(game, setup):
    check_pieces(game)
    weather = {o.getGMNotes().split("|")[0]: o for o in game.getObjects().values()
               if o.getGMNotes().startswith(WEATHER_DECKS)}
    assert set(weather) == set(WEATHER_DECKS)
    assert all(not o.getLock() and not len(o.hidden) for o in weather.values())
    game.flip(setup)
    assert setup.data.Nickname.endswith("Place troops")
    check_auction_setup(game)
    assert len(game.find("dz:terrain:1").lines) == 1
    assert game.find("dz:terrain:1").tooltip is False
    glyphs = game.find("dz:letters:1").data.ChildObjects
    assert [glyphs[i].CustomMesh.MeshURL for i in range(1, len(glyphs) + 1)] == [
        static_url(f"/obj/copperplate/{ord(ch)}.obj") for ch in "HILLVALLEY"
    ]


def _ready_for_storm(game, setup, heading):
    assert "0 of 2 ready" in heading.Text
    assert "Turn your crest" in setup.data.Description
    assert not len(game.find("dz:order:1").getVectorLines())
    game.flip(game.find("dz:order:1"))
    assert "1 of 2 ready" in heading.Text
    game.flip(game.find(SECOND_ORDER))
    assert "2 of 2 ready" in heading.Text
    assert "Flip to continue" in setup.data.Description
    game.flip(game.find(SECOND_ORDER))
    assert "1 of 2 ready" in heading.Text
    assert "Turn your crest" in setup.data.Description
    game.flip(game.find(SECOND_ORDER))


def check_opening(game):
    setup = game.find("dz:setup:coin")
    heading = game.find("dz:phase:title").data.Text
    first = game.find("dz:phase:1")
    opening = json.loads(game.onSave())["opening"]
    assert [step["kind"] for step in opening["steps"]] == ["treachery", "prediction", "forces", "storm"]
    assert first.getLock()
    assert heading.Text.startswith("Setup")
    _check_hidden_pieces(game)
    # Keep the treachery card in the supply for the auction later in this game.
    game.turn(setup, 15)
    assert setup.data.Nickname.endswith("Forecast")
    game.flip(setup)
    assert setup.data.Nickname.endswith("Forecast")
    check_prediction(game)
    game.flip(setup)
    assert setup.data.Nickname.endswith("Place troops")
    _check_placement(game, setup)
    _ready_for_storm(game, setup, heading)
    game.Player.Red.seated = True
    game.flip(setup)
    assert setup.data.Nickname.endswith("Place the storm")
    assert first.getLock()
    assert "Place the storm" in heading.Text
    game.answerStorm()
    game.flush()
    game.Player.Red.seated = False
    assert game.find("dz:dial:White:1").data.ColorDiffuse.r == 0x77 / 255
    spice = game.find("dz:bank").data.ContainedObjects[1]
    assert spice.ColorDiffuse.r == game.find("dz:dial:White:0").data.ColorDiffuse.r < 1
    assert not first.getLock()
    assert heading.Text.startswith("Turn 1")
    assert setup.isDestroyed()
    assert game.find("dz:alliance:1").data.ColorDiffuse.r == 0x77 / 255
    assert game.find("dz:offerLabel:1").data.Text.Text == "Alliance"
    assert game.find("dz:alliance:1").data.CustomImage.ImageURL == game.find(FIRST_FACTION).data.CustomImage.ImageURL


def _check_reserves(game):
    troop = game.find("dz:troop:1:1")
    assert troop.data.Nickname == "Guards"
    assert troop.data.Name == "Custom_Tile_Stack"
    assert troop.getQuantity() == 4
    assert not troop.getLock()
    plate = game.find("dz:reserve:1:1")
    assert plate.data.Name == "Custom_Model"
    assert plate.getLock()
    assert (troop.getPosition().x, troop.getPosition().z) == (plate.getPosition().x, plate.getPosition().z)
    for tag in ("dz:troop:1:1", FIRST_FACTION):
        assert game.find(tag).data.ColorDiffuse.r == 0x77 / 255


def _check_bank(game):
    bank = game.find("dz:bank")
    assert bank.type == "Infinite"
    assert bank.data.CustomMesh.TypeIndex == 7
    assert bank.data.Bag is None
    assert len(bank.data.ContainedObjects) == 1
    assert to_python(bank.getScale()) == {"x": 0.75, "y": 0.102, "z": 0.75}
    spice = bank.data.ContainedObjects[1]
    assert spice.Name == "Custom_Tile"
    assert spice.GMNotes == "dz:spice"


def _check_cases(game):
    for seat in (1, 2):
        for key, symbol, radius in (("purse", "spice", .8), ("items", "worthless", .7)):
            case = game.find(f"dz:{key}:{seat}")
            assert case.getLock()
            assert not case.data.DragSelectable
            assert not case.data.Sticky
            assert to_python(case.getScale()) == {"x": radius, "y": .1, "z": radius}
            assert case.data.CustomMesh.MeshURL == static_url(f"/obj/cases/{symbol}-symbol.obj")
            assert not case.data.CustomMesh.DiffuseURL
            assert not case.data.AttachedVectorLines
            assert abs(case.getPosition().y - .56) < .001
            assert abs(abs(case.getPosition().x) - 6.15) < .001
            assert abs(abs(case.getPosition().z) - (32.75 - 3.48)) < .001


def check_pieces(game):
    objects = list(game.getObjects().values())
    assert all(not o.getGMNotes().startswith(("dz:phase:pointer", "dz:welcome", DRAFT_PREFIX, "dz:swap:")) for o in objects)
    assert all(o.data.Name != "Bag" for o in objects)
    cases = [o.data for o in objects if o.data.Name == "Custom_Model_Bag"]
    assert sorted((case.Nickname, len(case.ContainedObjects)) for case in cases) == sorted([
        ("Spice", 3), ("Spice", 3), ("Faction items", 0), ("Faction items", 0),
    ])
    _check_reserves(game)
    assert not any(o.getGMNotes().startswith("dz:alliance:") for o in objects)
    _check_bank(game)
    _check_cases(game)
    assert game.find("dz:shield:1").data.CustomMesh.MeshURL.split("?")[0].endswith("/shield.obj")
    assert game.find("dz:shield:1").data.CustomMesh.DiffuseURL.endswith("?v=" + "d" * 64)
