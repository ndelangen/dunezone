"""One self-contained mod to exercise Global and object scripts in both engines."""


def test_counter(table):
    table.step("Load a scripted block with its own saved state")
    table.load({
        "SaveName": "Counter test",
        "GameMode": "Counter test",
        "GameType": "Game", "Table": "Table_Square",
        "Sky": "Sky_Cathedral",
        "LuaScript": """
            function onLoad(saved)
                total = tonumber(saved)
            end
            function add(delta)
                total = total + delta.amount
                return total
            end
            function onSave() return tostring(total) end
        """,
        "LuaScriptState": "7",
        "ObjectStates": [{
            "Name": "BlockSquare", "GUID": "abc123", "Nickname": "Counter",
            "Transform": {"posX": 0, "posY": 3, "posZ": 0, "rotX": 0, "rotY": 0, "rotZ": 0,
                          "scaleX": 2, "scaleY": 2, "scaleZ": 2},
            "LuaScriptState": "5",
            "LuaScript": """
                function onLoad(saved)
                    amount = tonumber(saved)
                    Wait.frames(function() self.setName("Ready") end, 2)
                end
                function apply()
                    local result = Global.call("add", {amount=amount})
                    self.setName("Total " .. tostring(result))
                end
            """,
        }],
    })
    block = 'getObjectFromGUID("abc123")'
    table.expect(f'{block}.getName()', "Ready", frames=120)
    table.expect("onSave()", "7")
    table.step("Call the block and wait for Global to record its value")
    table.run(f'{block}.call("apply")')
    table.expect(f'{block}.getName()', "Total 12", frames=60)
    table.expect("onSave()", "12")
    table.checkpoint("Retained block ID", f"{block}.getGUID()")
    table.screenshot("Counter after adding five")
