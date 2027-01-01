"""Measure reloads and timer drawing in one compiled starter without opening TTS."""

import json
from contextlib import contextmanager
from statistics import median

from lupa.lua52 import LuaRuntime

from compiled_table import compiled_modules


@contextmanager
def observe_load(game, saved, totals):
    if not saved or not json.loads(saved).get("map"):
        yield
        return
    scan = game.getObjects

    def auction():
        return {
            piece.getGUID() for piece in scan().values()
            if piece.getGMNotes().startswith("dz:auction:")
        }

    def counted():
        objects = scan()
        totals.update(scans=1, references=len(objects))
        return objects

    before = auction()
    game.getObjects = counted
    try:
        yield
    finally:
        game.getObjects = scan
        after = auction()
        totals.update(loads=1, removed=len(before - after), created=len(after - before))
        if before and after:
            totals.update(auction_loads=1, retained=len(before & after))


# Warm the cache first. Stop collection for one three-minute turn at five redraws a second.
DRAW = """
local art = (...).dialArtwork({radius=18.375, top=0.25, tint=function(hex) return hex end})
local function turn()
    local points = 0
    for i=0,900 do
        points = points + #art.countdown(i/5, false, false).points
    end
    return points
end
turn()
return function()
    collectgarbage("collect")
    collectgarbage("stop")
    local initial = collectgarbage("count")
    local start = os.clock()
    local points = turn()
    local ms = (os.clock() - start) * 1000
    local kb = collectgarbage("count") - initial
    collectgarbage("restart")
    return points, ms, kb
end
"""


def countdown(table):
    lua = LuaRuntime()
    require = compiled_modules(lua, table)
    draw = lua.execute(DRAW, require("tools.tts.runtime.moveDial"))
    if not callable(draw):
        raise TypeError("Expected the Lua countdown probe to return a function")
    points, ms, kb = zip(*(draw() for _ in range(7)))
    return {"points": median(points), "median_ms": round(median(ms), 2), "median_KiB": round(median(kb), 1)}


if __name__ == "__main__":
    from test import TABLE, test_save

    print(json.dumps({"reloads": test_save(), "countdown": countdown(TABLE)}, indent=2))
