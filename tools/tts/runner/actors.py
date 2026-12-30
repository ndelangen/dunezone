"""Player gestures share one simulated table and one clock."""

from dataclasses import dataclass

from .locator import Piece, literal


COLORS = "White Red Orange Green Blue Purple Yellow Teal Brown Pink Navy Pine Mint Tan Sky Plum".split()


def colors_for(count):
    if count < 1:
        raise ValueError("Seat at least one player.")
    return [COLORS[i] if i < len(COLORS) else f"Seat{i + 1}" for i in range(count)]


def validate_names(seats):
    names = set()
    for color, name in seats:
        literal(color)
        literal(name)
        if not all((color.strip(), name.strip())):
            raise ValueError("Player names and colors cannot be blank.")
        if names.intersection((color, name)):
            raise ValueError("Give each player a distinct color and name.")
        names.update((color, name))


def arrange(table, colors, named):
    if len(colors) == 1 and type(colors[0]) is int:
        colors = colors_for(colors[0])
    seats = [(color, color) for color in colors] + list(named.items())
    if not seats:
        raise ValueError("Pass a count, colors, or named seats.")
    validate_names(seats)
    return tuple(Actor(table, color, name) for color, name in seats)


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

    def _act(self, gesture, guid=None, value=None):
        counts = self.table.action_counts
        counts[self.name] = 1 + counts.get(self.name, 0)
        self.table.emit("action", player=self.name, color=self.color, gesture=gesture, guid=guid, value=value)
        return self.table._active().perform(self.color, gesture, guid, value)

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

    def drop(self, target):
        self._act("drop", value=destination(target))

    def drag(self, piece, target):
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
