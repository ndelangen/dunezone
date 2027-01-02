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
DRAFT_OPTIONS = DRAFT_PREFIX + "options"
WELCOME_OPTIONS = "dz:welcome:options"
WEATHER_DECKS = ("dz:supply:storm", "dz:supply:spice")
BOARD_FRONT = "/published/boards/b/board.jpg?v=one"
CUSTOM_SKIN = "x/skin.png?v=one"
FINGERPRINT = "a" * 64
PLAY_OPTIONS = "dz:phase:info"


def setup_responses():
    pending = responses()
    rule = {"id": "m", "slug": "mapless", "name": "Mapless", "ready": False}
    pending["catalogue"]["rulesets"].append(rule)
    pending["rulesets/m"] = {"ruleset": rule, "slots": [], "factions": pending["rulesets/r"]["factions"]}
    pending["boards/plain"]["front"] = BOARD_FRONT
    pending["boards/plain"]["skinFingerprint"] = FINGERPRINT
    pending["rulesets/r"]["board"]["skinFingerprint"] = FINGERPRINT
    pending["rulesets/r"]["board"]["skins"][0]["name"] = "Café & dunes"
    return pending


def _options(game):
    root = ElementTree.fromstring(f"<root>{game.stormXml or ''}</root>")
    for node in root.iterfind('.//*[@id]'):
        key = node.get("id")
        if game.uiValues[key] is not None:
            node.text = game.uiValues[key]
        changes = game.uiAttributes[key]
        if changes:
            node.attrib.update(changes.items())
    return root.find('.//Panel[@id="setupOptions"]')


def _option_buttons(game):
    panel = _options(game)
    assert panel is not None
    assert panel.get("visibility") is None
    buttons = {}
    generations = set()
    for button in panel.iter("Button"):
        key = button.get("id")
        prefix, action, generation = key.split("_")
        assert prefix == "setupOption" and generation.isdecimal(), key
        assert action != "custom", key
        assert button.get("onClick") == "setupOption", key
        generations.add(generation)
        if button.get("active") != "false" and button.get("interactable") != "false":
            assert action not in buttons, key
            buttons[action] = key
    assert len(generations) == 1
    return buttons


def _choose_option(game, action, color="White", frames=None):
    before = json.loads(game.onSave())
    hands = len(game.Hands.getHands())
    game.setupOption(game.Player[color], "-1", _option_buttons(game)[action])
    game.flush(frames)
    after = json.loads(game.onSave())
    if action != "confirm":
        assert after == before, action
        assert len(game.Hands.getHands()) == hands, action
    return after


def _stage(game, action, field, value, color="White", frames=None):
    _choose_option(game, action, color, frames)
    panel = _options(game)
    actual = panel.findtext(f'.//Text[@id="setup{field}"]')
    assert actual == str(value), (action, field, value, actual)
    if field == "Skin":
        link = panel.find('.//InputField[@onValueChanged="setupSkinInput"]')
        assert (link is not None) == (value == "Custom")
        assert ("load" in _option_buttons(game)) == (value == "Custom")


def _check_stale_click(game, old_button):
    current = _option_buttons(game)
    assert old_button not in current.values()
    saved = json.loads(game.onSave())
    game.setupOption(game.Player.White, "-1", old_button)
    game.flush()
    assert _option_buttons(game) == current
    assert json.loads(game.onSave()) == saved


def _check_controls(game, tag):
    removed = {
        WELCOME_OPTIONS: ("scope", "sheets", "done"),
        DRAFT_OPTIONS: (
            "settings", "rule", "ruleValue", "count", "countValue", "supply", "supplyValue",
            "skin", "skinValue", "storedMap",
        ),
    }
    prefix = tag.removesuffix("options")
    tags = [o.getGMNotes() for o in game.getObjects().values()]
    assert tags.count(tag) == 1
    assert not {prefix + key for key in removed[tag]}.intersection(tags)
    tile = game.find(tag).data
    assert tile.CustomMesh.MeshURL == static_url("/obj/battle/choice.obj")
    rgb = (tile.ColorDiffuse.r, tile.ColorDiffuse.g, tile.ColorDiffuse.b)
    assert max(rgb) - min(rgb) < 0.15


def _check_no_skins(game):
    assert not {"skinPrev", "skinNext"}.intersection(_option_buttons(game))


def _preview(game, skin=None, front=BOARD_FRONT):
    panel = _options(game)
    board, = panel.findall('.//Image[@id="setupMap"]')
    assert board.get("active") != "false"
    assert board.get("image") == "setupMapBase"
    assets = {asset.name: asset.url for asset in game.uiAssets.values()}
    assert assets["setupMapBase"] == "https://dune.zone" + front
    mask, = panel.findall('.//Image[@image="setupMapMask"]')
    assert assets["setupMapMask"] == static_url("/obj/table/map-mask.png")
    for key in ("position", "width", "height"):
        assert mask.get(key) == board.get(key)
    textures = panel.findall('.//Image[@id="setupMapTexture"]')
    if skin is None:
        assert not textures
        assert "setupMapFinish" not in assets
    else:
        texture, = textures
        assert texture.get("active") != "false"
        assert texture.get("image") == "setupMapFinish"
        assert float(texture.get("width")) > 0 and float(texture.get("height")) > 0
        assert assets["setupMapFinish"].endswith("/images/custom-board-skins/" + skin)
    return int(board.get("width"))


def _borrow_map(game):
    game.flip(game.find("Mapless"))
    assert json.loads(game.onSave())["rule"] == "mapless"
    assert _options(game) is None
    _check_controls(game, DRAFT_OPTIONS)
    click_control(game, DRAFT_OPTIONS)
    _check_no_skins(game)

    # The first response is incomplete. Retry must fetch the same source again.
    original = game.fetch
    replies = {"rulesets/r": {}}
    game.fetch = lambda key: json.dumps(replies.pop(key))
    _stage(game, "sourceNext", "Source", "KISS")
    assert "rulesets/r" in replies
    assert not _choose_option(game, "confirm").get("extra")
    assert not replies
    assert _options(game) is not None
    valid = setup_responses()
    # This board was republished after the skin list. Only Classic still fits.
    valid["boards/plain"]["skinFingerprint"] = "b" * 64
    borrowed = {key: valid[key] for key in ("rulesets/r", "boards/plain")}
    replies.update(borrowed)
    _choose_option(game, "retry")
    assert "rulesets/r" in replies
    assert _choose_option(game, "confirm")["extra"] == "kiss"
    assert not replies
    game.onUpdate()
    _preview(game)
    _check_no_skins(game)
    assert _options(game).find('.//Text[@id="setupSource"]').text == "KISS"
    _stage(game, "sourcePrev", "Source", "None")
    assert not _choose_option(game, "confirm").get("extra")
    assert _options(game).find('.//Image[@id="setupMap"]') is None

    # A compatible board can offer Custom even if its ruleset lists no skins.
    borrowed["boards/plain"]["skinFingerprint"] = FINGERPRINT
    borrowed["rulesets/r"]["board"]["skins"] = []
    for front in (BOARD_FRONT, None, "https://example.invalid/board.jpg"):
        borrowed["boards/plain"]["front"] = front
        replies.update(borrowed)
        _stage(game, "sourceNext", "Source", "KISS")
        assert _choose_option(game, "confirm")["extra"] == "kiss"
        assert not replies
        game.onUpdate()
        if front == BOARD_FRONT:
            _preview(game)
            _stage(game, "skinNext", "Skin", "Custom")
            _stage(game, "skinNext", "Skin", "Classic")
        else:
            # A missing or invalid front must not reuse the previous map or its zoom target.
            assert _options(game).find('.//Image[@id="setupMap"]') is None
            assert "zoom" not in _option_buttons(game)
            assert not len(game.uiAssets)
        _stage(game, "sourcePrev", "Source", "None")
        assert not _choose_option(game, "confirm").get("extra")
    game.fetch = original
    _choose_option(game, "rulesets")
    assert _choose_option(game, "confirm")["stage"] == "welcome"
    assert _options(game) is None


def _welcome_options(game):
    assert len(game.views) == 1
    assert not any(o.getName() == "Mapless" for o in game.getObjects().values())
    click_control(game, WELCOME_OPTIONS, "Red")
    assert _options(game) is None
    click_control(game, WELCOME_OPTIONS)
    _check_no_skins(game)
    assert _options(game).find('.//Image[@id="setupMap"]') is None
    _stage(game, "sheets", "Sheets", "On", "Red")
    _stage(game, "sheets", "Sheets", "Off")
    _stage(game, "scope", "Scope", "On")
    assert not any(o.getName() == "Mapless" for o in game.getObjects().values())
    _check_controls(game, WELCOME_OPTIONS)
    count = len(game.Hands.getHands())
    _stage(game, "more", "SeatCount", count + 1)
    saved = _choose_option(game, "confirm")
    assert saved["allRulesets"] and not saved["showFactionSheets"]
    assert saved["count"] == count + 1
    assert len(game.Hands.getHands()) == count + 1
    assert _options(game) is None
    _borrow_map(game)
    assert len(game.views) == 3
    assert game.views[1] == game.views[3] < game.views[2]
    click_control(game, WELCOME_OPTIONS)
    _stage(game, "scope", "Scope", "Off")
    _stage(game, "fewer", "SeatCount", count)
    assert game.find("Mapless")
    saved = _choose_option(game, "confirm")
    assert not saved.get("allRulesets") and not saved["showFactionSheets"]
    assert saved["count"] == len(game.Hands.getHands()) == count
    assert not any(o.getName() == "Mapless" for o in game.getObjects().values())


def _choose_ruleset(game, check_relief):
    before = len(game.views)
    token = game.find("KISS")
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
    assert len(game.views) == before + 1
    assert game.views[before + 1] > game.views[before]
    draft = json.loads(game.onSave())
    assert token.isDestroyed()
    assert draft["stage"] == "draft"
    assert draft["rule"] == "kiss"
    assert [row["enabled"] for row in draft["draft"]] == [False, False, False]
    for key in ("prev", "next"):
        check_relief(DRAFT_PREFIX + key, "generic/arrowhead-triangle")
    _check_controls(game, DRAFT_OPTIONS)
    return draft


def _try_map_skins(game, draft):
    assert draft["skin"] == "custom"
    click_control(game, DRAFT_OPTIONS)
    # The compiled XML must preserve UTF-8 names and escape the ampersand.
    assert _options(game).findtext('.//Text[@id="setupSkin"]') == "Café & dunes"
    width = _preview(game, CUSTOM_SKIN)
    zoom = _option_buttons(game)["zoom"]
    assert _choose_option(game, "zoom") == draft
    _check_stale_click(game, zoom)
    assert _preview(game, CUSTOM_SKIN) > width
    assert _choose_option(game, "zoom") == draft
    assert _preview(game, CUSTOM_SKIN) == width
    _stage(game, "skinPrev", "Skin", "Café & dunes", "Red")
    _stage(game, "skinPrev", "Skin", "Classic")
    _preview(game)
    _stage(game, "skinNext", "Skin", "Café & dunes")
    _preview(game, CUSTOM_SKIN)

    # The second skin returns 404 once. Reselecting it starts a fresh request.
    _stage(game, "skinNext", "Skin", "Other")
    assert game.retry
    game.onUpdate()
    _preview(game)
    _stage(game, "skinNext", "Skin", "Custom")
    _stage(game, "skinPrev", "Skin", "Other", frames=0)
    _preview(game)
    cancel = _option_buttons(game)["cancel"]
    game.UI.loading = True
    game.flush()
    game.onUpdate()
    _preview(game)
    game.UI.loading = False
    game.onUpdate()
    _preview(game, "y/skin.png")
    _check_stale_click(game, cancel)
    _stage(game, "skinNext", "Skin", "Custom")
    _stage(game, "skinNext", "Skin", "Classic")
    assert not _choose_option(game, "confirm").get("skin")
    assert _options(game) is None
    _check_controls(game, DRAFT_OPTIONS)


def _custom_skin(game):
    digest = "b" * 64
    skin = {"id": "m" * 32, "name": "Moonrise", "front": f"/published/custom-board-skins/{digest}/skin.jpg"}
    image = "/published/files/" + "c" * 64 + ".png"
    files = {f"/api/tts/v1/images/custom-board-skins/{digest}/skin.png": image}
    lookup = "custom-skins/plain/moonrise"
    replies = {lookup: {"skinFingerprint": FINGERPRINT, "skin": skin, "files": files}}
    original = game.fetch
    game.fetch = lambda key: json.dumps(replies.pop(key))
    click_control(game, DRAFT_OPTIONS)
    _stage(game, "skinPrev", "Skin", "Custom")
    field, = _options(game).findall('.//InputField[@onValueChanged="setupSkinInput"]')
    game.setupSkinInput(game.Player.White, "https://dune.zone/assets/skin/moonrise?from=draft", field.get("id"))
    assert lookup in replies
    _stage(game, "load", "Skin", skin["name"])
    assert not replies
    game.fetch = original
    # A loaded link follows Custom until the player confirms it.
    _stage(game, "skinPrev", "Skin", "Custom")
    _stage(game, "skinNext", "Skin", skin["name"])
    _stage(game, "skinNext", "Skin", "Classic")
    _stage(game, "skinPrev", "Skin", skin["name"])
    assert any(asset.url == "https://dune.zone" + image for asset in game.uiAssets.values())
    saved = _choose_option(game, "confirm")
    assert saved["skin"] == skin["id"] and saved["files"] == files
    click_control(game, DRAFT_OPTIONS)
    # Now Moonrise sits with the linked skins, with no second copy after Custom.
    _stage(game, "skinPrev", "Skin", "Other")
    _stage(game, "skinNext", "Skin", skin["name"])
    _stage(game, "skinNext", "Skin", "Custom")
    _stage(game, "skinNext", "Skin", "Classic")
    assert not _choose_option(game, "confirm").get("skin")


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


def _draft_options(game):
    assert game.onObjectNumberTyped(game.find(DRAFT_OPTIONS), "White", 16)
    game.flush()
    assert len(game.Hands.getHands()) == 16
    game.turn(game.find(DRAFT_OPTIONS), 15)
    assert len(game.Hands.getHands()) == 2
    game.turn(game.find(DRAFT_OPTIONS), -15)
    assert len(game.Hands.getHands()) == 16
    game.flip(game.find(DRAFT_OPTIONS))
    assert len(game.Hands.getHands()) == 16
    _stage(game, "fewer", "SeatCount", 15)
    _stage(game, "sheets", "Sheets", "On")
    _stage(game, "skinNext", "Skin", "Café & dunes")
    _preview(game, CUSTOM_SKIN)
    confirm = _option_buttons(game)["confirm"]
    _choose_option(game, "cancel")
    assert _options(game) is None
    game.setupOption(game.Player.White, "-1", confirm)
    game.flush()
    assert len(game.Hands.getHands()) == 16
    click_control(game, DRAFT_OPTIONS)
    panel = _options(game)
    assert panel.findtext('.//Text[@id="setupSeatCount"]') == "16"
    assert panel.findtext('.//Text[@id="setupSheets"]') == "Off"
    assert panel.findtext('.//Text[@id="setupSkin"]') == "Classic"
    _stage(game, "fewer", "SeatCount", 15)
    _stage(game, "sheets", "Sheets", "On")
    _check_stale_click(game, confirm)
    saved = _choose_option(game, "confirm")
    assert saved["showFactionSheets"] and not saved.get("skin")
    assert saved["count"] == len(game.Hands.getHands()) == 15
    assert _options(game) is None
    assert game.onObjectNumberTyped(game.find(DRAFT_OPTIONS), "White", 2)
    game.flush()
    assert len(game.Hands.getHands()) == 2


def offer_trade(game, check_relief):
    _welcome_options(game)
    draft = _choose_ruleset(game, check_relief)
    before = len(game.views)
    _try_map_skins(game, draft)
    _custom_skin(game)
    _filter_draft(game)
    _draft_options(game)
    game.flip(game.find(AMBER_GOLD))
    start_draft(game)
    assert json.loads(game.onSave())["stage"] == "draft"
    game.flip(game.find(AMBER_GOLD))
    start_draft(game)
    swap = json.loads(game.onSave())
    assert swap["stage"] == "swap"
    assert len(game.views) == before + 1
    assert game.views[before + 1] > game.views[before]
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


def _play_skin(game):
    original = game.find("dz:terrain:1")
    position = to_python(original.getPosition())
    assert original.data.CustomMesh.MeshURL.endswith("boards/b/0.obj")
    for action in ("cancel", "confirm"):
        click_control(game, PLAY_OPTIONS)
        assert not {"more", "fewer", "rulesets"}.intersection(_option_buttons(game))
        # This save predates fingerprints. Classic wraps straight to the last linked skin.
        _stage(game, "skinPrev", "Skin", "Other")
        _stage(game, "skinNext", "Skin", "Classic")
        _stage(game, "skinNext", "Skin", "Test")
        # Refresh the loaded texture without advancing the turn clock.
        game.Time = {"time": 0, "delta_time": 0}
        game.onUpdate()
        game.Time = None
        _preview(game, CUSTOM_SKIN, "/published/boards/b/board.jpg")
        assert not original.isDestroyed()
        saved = _choose_option(game, action)
        assert _options(game) is None
        if action == "cancel":
            assert not original.isDestroyed() and not saved.get("skin")
        else:
            assert original.isDestroyed() and saved["skin"]["id"] == "custom"
    painted = game.find("dz:terrain:1")
    assert to_python(painted.getPosition()) == position
    assert painted.data.CustomMesh.MeshURL.endswith("boards/b/0-skin.obj")
    assert painted.data.CustomMesh.DiffuseURL.endswith("/" + CUSTOM_SKIN)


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
    _play_skin(game)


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
