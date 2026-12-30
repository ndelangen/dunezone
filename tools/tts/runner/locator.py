"""Resolve objects against the current table each time a player acts."""

from dataclasses import dataclass
import json


def literal(value):
    if not isinstance(value, str) or not value.isprintable():
        raise ValueError("Use a printable string for a piece or player selector.")
    return json.dumps(value, ensure_ascii=False)


def predicate(key, value):
    fields = {"name": "o.getName()", "guid": "o.getGUID()", "notes": "o.getGMNotes()", "type": "o.type"}
    if key == "locked" and isinstance(value, bool):
        return "o.getLock()" if value else "not o.getLock()"
    if key == "tag":
        return f"o.hasTag({literal(value)})"
    if key not in fields:
        raise ValueError("Find pieces by guid, name, notes, type, tag or locked state.")
    return f"{fields[key]} == {literal(value)}"


@dataclass(frozen=True)
class Piece:
    table: object
    label: str
    where: str

    def _query(self, result):
        return f"""(function()
            local count, piece = 0, nil
            for _, o in ipairs(getObjects()) do
                if {self.where} then count, piece = count + 1, o end
            end
            {result}
        end)()"""

    @property
    def guid(self):
        count, guid = self.table.eval(self._query('return {count, piece and piece.getGUID() or ""}'))
        if count != 1:
            raise AssertionError(f"Expected one piece matching {self.label}, found {count}.")
        return guid

    def expect_count(self, count, frames=0):
        self.table.expect(self._query("return count"), count, frames, label=f"Pieces matching {self.label}")

    def expect_present(self, frames=0):
        self.expect_count(1, frames)

    def expect_absent(self, frames=0):
        self.expect_count(0, frames)

    def _expect(self, field, value, frames):
        # A missing piece must never satisfy expect_held_by(None) or a false flag.
        query = self._query(f"if count ~= 1 then return {{matched=count}} end return {field}")
        self.table.expect(query, value, frames, label=f"{self.label} {field}")

    def expect_name(self, name, frames=0):
        self._expect("piece.getName()", name, frames)

    def expect_description(self, text, frames=0):
        self._expect("piece.getDescription()", text, frames)

    def expect_quantity(self, count, frames=0):
        self._expect("piece.getQuantity()", count, frames)

    def expect_face_down(self, value, frames=0):
        self._expect("piece.is_face_down", value, frames)

    def expect_held_by(self, player, frames=0):
        if player and not self.table.players:
            # Compare ownership using each engine's own local color. The two
            # colors may differ, so record the boolean result for comparison.
            query = self._query(f"return count == 1 and piece.held_by_color == {literal(player.color)}")
            return self.table.expect(query, True, frames, label=f"{self.label} held by local player")
        self._expect("piece.held_by_color", player.color if player else None, frames)

    def expect_position(self, xyz, frames=0, *, tolerance=0.001):
        field = "{piece.getPosition().x, piece.getPosition().y, piece.getPosition().z}"
        self._expect(field, self.table.approx(list(xyz), tolerance), frames)


def locate(table, selectors):
    if not selectors:
        raise ValueError("Provide at least one piece selector.")
    where = " and ".join(predicate(key, value) for key, value in selectors.items())
    label = ", ".join(f"{key}={value!r}" for key, value in selectors.items())
    return Piece(table, label, where)
