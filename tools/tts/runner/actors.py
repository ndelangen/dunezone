"""Player gestures share one simulated table and one clock."""

from dataclasses import dataclass

from .locator import Piece, literal


COLORS = "White Brown Red Orange Yellow Green Teal Blue Purple Pink Navy Pine Mint Tan Sky Plum".split()


def colors_for(count):
    if count < 1:
        raise ValueError("Seat at least one player.")
    return [COLORS[i] if i < len(COLORS) else f"Seat{i + 1}" for i in range(count)]


def check_seat(players, color, current=None):
    literal(color)
    if not color.strip():
        raise ValueError("Player colors cannot be blank.")
    if color != "Grey" and any(p.color == color and p.id != current for p in players):
        raise ValueError(f"The {color} seat is occupied.")


def participant(table, players, player_id, name, color):
    literal(player_id)
    literal(name)
    if not player_id.strip() or not name.strip():
        raise ValueError("Player names and IDs cannot be blank.")
    if any(p.id == player_id for p in players):
        raise ValueError(f"Player {player_id!r} is already connected.")
    if any(p.name == name for p in players):
        raise ValueError(f"Player name {name!r} is already in use.")
    check_seat(players, color)
    return Actor(table, color, name, player_id, not players)


def arrange(table, colors, named):
    if len(colors) == 1 and type(colors[0]) is int:
        colors = colors_for(colors[0])
    seats = [(color, color) for color in colors] + list(named.items())
    if not seats:
        raise ValueError("Pass a count, colors, or named seats.")
    players = []
    for i, (color, name) in enumerate(seats, 1):
        players.append(participant(table, players, f"player-{i}", name, color))
    return tuple(players)


def destination(target):
    if isinstance(target, Piece):
        return target.guid
    if isinstance(target, (list, tuple)) and len(target) == 3:
        return list(target)
    raise ValueError("Drop onto a piece or an (x, y, z) position.")


@dataclass(frozen=True)
class Actor:
    table: object
    color: str
    name: str
    id: str
    host: bool

    def row(self):
        return {"color": self.color, "name": self.name, "id": self.id, "host": self.host}

    def _act(self, gesture, guid=None, value=None):
        return self.table.perform(self, gesture, guid, value)

    def flip(self, piece):
        self._act("flip", piece.guid)

    def rotate(self, piece, degrees):
        self._act("rotate", piece.guid, degrees)

    def click(self, piece, label=None):
        self._act("click", piece.guid, label)

    def click_ui(self, element_id):
        self._act("ui", value=element_id)

    def number(self, piece, number):
        self._act("number", piece.guid, number)

    def pick_up(self, piece):
        return self._act("pick_up", piece.guid)

    def drop(self, target=None):
        self._act("drop", value=destination(target) if target is not None else None)

    def drag(self, piece, target):
        if self.table.engine == "tts":
            raise RuntimeError("The desktop adapter only supports dropping a piece in place.")
        guid, value = piece.guid, destination(target)
        if self._act("pick_up", guid):
            self._act("drop", guid, value)

    def _hand(self):
        return f"Player[{literal(self.color)}].getHandObjects()"

    def hand_size(self):
        return self.table.eval("#" + self._hand())

    def expect_hand(self, count, frames=0):
        self.table.expect("#" + self._hand(), count, frames, label=f"Cards in {self.name}'s hand")

    def hand(self):
        ids = self.table.eval(f"""(function()
            local result = {{}}
            for i, card in ipairs({self._hand()}) do result[i] = card.getGUID() end
            return result
        end)()""")
        return [self.table.piece(guid=guid) for guid in ids]
