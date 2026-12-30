"""Exercise the two battle wheels during readiness, reveal and resolution."""

import unittest
from importlib import import_module


wheels = import_module("test-wheel")


class WheelPairTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        wheels.WheelTest.setUpClass()

    def setUp(self):
        self.table = wheels.WheelTest()
        self.table.setUp(public=False)
        self.run_lua = self.table.run_lua
        self.place_stations()
        self.prepare_plans()

    def place_stations(self):
        self.run_lua("""
            play.battle = {id=31, sides={left={seat=1}, right={seat=2}}}
            play.phases, play.phaseStep = {{id="battle"}}, 0
            left, right = {x=-2.6, y=0.93, z=6.2}, {x=2.6, y=0.93, z=6.2}
            local function station(wheel, owner, seat, yaw)
                local center = seatPoint(seat, 0, 0)
                local home = seatPoint(seat, 4.6, -1.6)
                local zone = shields[owner]
                zone.data.Name = "FogOfWarTrigger"
                zone.setPosition({center.x, 5.75, center.z})
                zone.setScale({16, 10.48, 11.4})
                zone.setRotation({0, yaw, 0})
                local move = wheel.setPosition
                wheel.setPosition = function(p)
                    move(p)
                    wheel.zones = (center.x-p[1])^2 + (center.z-p[3])^2 < 5.7^2 and {zone} or {}
                end
                wheel.setPositionSmooth = wheel.setPosition
                wheel.setLock(true)
                wheel.setPosition({home.x, 0.75, home.z})
                wheel.setRotation({0, yaw, 0})
                return home
            end
            whiteHome = station(w, "White", 1, 0)
            redHome = station(r, "Red", 2, 270)
        """)

    def prepare_plans(self):
        self.run_lua("""
            function placePlans()
                for _, owner in ipairs({"White","Red"}) do
                    local wheel = owner == "White" and w or r
                    for _, item in ipairs(owner == "White" and {wl,wc} or {rl,rc}) do
                        item.zones = wheel.zones
                        dropOn(item, wheel, owner)
                    end
                    assert(#play.plans[owner] == 2)
                end
            end
            placePlans()
            function released()
                for _, item in ipairs({wc,rc,wl,rl}) do
                    assert(editable(item) and item.getScale().x < 1)
                end
            end
            function disclosed()
                for _, item in ipairs({wc,rc,wl,rl}) do
                    assert(getObjectFromGUID(item.getGUID()) and not item.isDestroyed())
                    assert(item.getPosition().z > 0 and item.getPosition().z < 15)
                end
                assert(not play.plans.White and not play.plans.Red)
            end
            function ready()
                assert(Wheel.ready(play, "White", true) and Wheel.ready(play, "Red", true))
            end
            function launch()
                return Wheel.launch(play, "White", "Red", left, right)
            end
            function stations()
                assert(w.getPosition().z == whiteHome.z and r.getPosition().x == redHome.x)
                assert(w.getRotation().y == 0 and r.getRotation().y == 270)
                assert(w.getLock() and r.getLock() and not w.interactable and not r.interactable)
                assert(table.concat(w.hidden, ","):find("Red") and not table.concat(w.hidden, ","):find("White"))
                assert(table.concat(r.hidden, ","):find("White") and not table.concat(r.hidden, ","):find("Red"))
                return find("dz:reveal:White:advanced"), find("dz:reveal:Red:kiss")
            end
            function intact()
                assert(#play.plans.White == 2 and #play.plans.Red == 2)
                assert(wc.getPosition().z < -25 and rc.getPosition().x > 25)
                assert(wc.getScale().x < 1 and rc.getScale().x < 1)
                assert(not play.wheels.White.revealed and not play.wheels.Red.revealed)
            end
        """)

    def test_pickup_restores_original_size_and_removes_only_that_card_after_reload(self):
        self.run_lua("""
            assert(not pcall(find, "dz:plan:White:advanced"))
            assert(editable(wc) and editable(wl))
            assert(wc.getScale().x < 1 and wl.getScale().x < 1)
            assert(math.abs(wc.getPosition().x - whiteHome.x) < 2.25)
            assert(math.abs(wc.getPosition().z - whiteHome.z) < 3)
            assert(not w.xml:find("White card") and not w.xml:find("dz:leader:1"))
        """)
        self.table.reload()
        self.run_lua("""
            intact()
            wc.held_by_color = "White"
            onObjectPickUp("White", wc)
            assert(wc.getScale().x == 1 and wc.getScale().z == 1)
            assert(#play.plans.White == 1 and play.plans.White[1].guid == wl.getGUID())
            assert(wl.getScale().x < 1 and #play.plans.Red == 2)
            wc.held_by_color = ""
            dropOn(wc, w, "White")
            assert(play.plans.White[2].guid == wc.getGUID())
            ready()
            assert(frozenPiece(wc) and frozenPiece(wl))
        """)

    def test_locked_objects_lose_native_zone_membership(self):
        self.run_lua("""
            ready()
            local zone = shields.White
            for _, item in ipairs({w,r,wc,rc,wl,rl}) do item.zones = {} end
            local center = zone.getPosition()
            zone.setPosition({18,5.75,center.z})
            assert(not launch())
            zone.setPosition({0,5.75,center.z})
            assert(launch())
            flush()
            assert(play.wheels.White.revealed and play.wheels.Red.revealed)
        """)

    def test_editability_and_cancellation_survive_reload(self):
        self.run_lua("""
            assert(Wheel.ready(play, "White", true))
            assert(not Wheel.ready(play, "White", true))
            assert(not launch())
            w.interactable, wc.interactable = true, true
            w.setLock(false)
        """)
        self.table.reload()
        self.run_lua("""
            local dial = play.wheels.White
            assert(dial.pledge.wheel == w.getGUID() and dial.pledge.z == whiteHome.z)
            assert(w.getLock() and not w.interactable and frozenPiece(wc) and frozenPiece(wl))
            number(w, "White", 9)
            number(troops, "White", 5)
            assert(not request(w, "White") and not Wheel.tryRotate(w, 0, 0, play, "White", 15, 0))
            assert(dial.value == 6 and not dial.counts)
            intact()
            assert(Wheel.ready(play, "White", false))
            assert(w.interactable and w.getLock() and editable(wc) and editable(wl))
            assert(#w.hidden == 0)
            assert(not dial.pledge)
            number(w, "White", 8)
            assert(dial.value == 8)
        """)

    def test_wheel_and_pieces_must_share_their_private_station(self):
        self.run_lua("""
            for _, item in ipairs({wc, wl, w}) do
                local zones = item.zones
                item.held_by_color = "White"
                assert(not Wheel.ready(play, "White", true))
                item.held_by_color = ""
                item.zones = rc.zones
                assert(not Wheel.ready(play, "White", true))
                item.zones = {shields.White, shields.Red}
                assert(not Wheel.ready(play, "White", true))
                item.zones = {}
                assert(not Wheel.ready(play, "White", true))
                item.zones = zones
            end
            wc.zones[1].data.FogReverseHiding = true
            assert(not Wheel.ready(play, "White", true))
            wc.zones[1].data.FogReverseHiding = false
            local original = wc.getPosition()
            wc.setPosition({0, 0.9, 0})
            assert(not Wheel.ready(play, "White", true))
            wc.setPosition({original.x, original.y, original.z})
            wc.zones[1].setPosition({0, 5.75, 0})
            assert(not Wheel.ready(play, "White", true))
            wc.zones[1].setPosition({0, 5.75, seatPoint(1, 0, 0).z})
            w.setLock(false)
            assert(not Wheel.ready(play, "White", true))
            w.setLock(true)
            wc.setLock(true)
            assert(not Wheel.ready(play, "White", true))
            wc.setLock(false)
            ready()
            assert(not Wheel.launch(play, "White", "White", left, right))
            assert(not Wheel.launch(play, "Red", "White", left, right))
            assert(not Wheel.launch(play, "White", "Red", left, left))
            assert(not Wheel.launch(play, "White", "Red", left, {x=5, y=1, z=30}))
            rl.setPosition({0,1,0})
            assert(not launch())
            assert(w.getPosition().z == whiteHome.z and r.getPosition().x == redHome.x)
            assert(Wheel.ready(play, "White", false) and Wheel.ready(play, "Red", false))
            intact()
        """)

    def test_missing_piece_or_wheel_never_starts_an_opening(self):
        self.run_lua("""
            play.plans.White[2].guid = "lost"
            r.destruct()
            assert(not Wheel.ready(play, "White", true))
            assert(not Wheel.ready(play, "Red", true))
            assert(not launch())
            assert(not play.wheels.White.opening and not play.wheels.Red.opening)
        """)

    def test_empty_native_zone_lists_require_one_live_shield_over_each_piece(self):
        self.run_lua("""
            ready()
            w.zones, wc.zones, wl.zones = {}, {}, {}
            local second = spawnObjectData({data={
                Name="FogOfWarTrigger", GMNotes="dz:private", FogColor="Blue",
                Transform={posX=whiteHome.x,posY=5.75,posZ=whiteHome.z,rotY=25,scaleX=2,scaleY=10.48,scaleZ=2}
            }})
            assert(not launch())
            local card = wc.getPosition()
            second.setPosition({card.x, 5.75, card.z})
            assert(not launch())
            intact()
            second.setPosition({seatPoint(4, 0, 0).x, 5.75, 0})
            assert(launch())
            flush()
            assert(play.wheels.White.revealed and play.wheels.Red.revealed)
        """)

    def test_cancelled_battle_cannot_leave_locks_in_a_save(self):
        self.run_lua("""
            ready()
            play.battle = nil
        """)
        self.table.reload()
        self.run_lua("""
            intact()
            assert(w.getLock() and r.getLock())
            assert(w.interactable and r.interactable)
            released()
            assert(not play.wheels.White.pledge and not play.wheels.Red.pledge)
        """)

    def test_disappearing_wheel_before_disclosure_stops_both_plans(self):
        self.run_lua("""
            ready()
            Time = {time=0}
            assert(launch())
            r.destruct()
            Time.time = 1
            flush()
            intact()
            assert(not play.wheels.White.opening and not play.wheels.Red.opening)
            assert(w.getPosition().z == whiteHome.z and w.getLock())
            released()
        """)

    def test_reload_without_wheels_unlocks_both_plans(self):
        self.run_lua("""
            ready()
            assert(launch())
            w.destruct()
            r.destruct()
        """)
        self.table.reload()
        self.run_lua("""
            flush()
            intact()
            assert(not play.wheels.White.opening and not play.wheels.Red.opening)
            released()
        """)

    def test_in_place_flip_reload_and_resolution(self):
        self.run_lua("""
            local function coin() return {Name="Custom_Tile", GMNotes="dz:spice", Transform={}} end
            local bag = spawnObjectData({data={Name="Custom_Model_Bag", GMNotes="dz:purse:1",
                Transform={}, ContainedObjects={coin(),coin()}}})
            spawnObjectData({data={Name="Custom_Model_Infinite_Bag", GMNotes="dz:bank",
                Transform={}, ContainedObjects={coin()}}})
            number(troops, "White", 3)
            play.wheels.White.spice = 2
            ready()
            assert(bag.getQuantity() == 0)
            Time = {time=0}
            assert(launch() and not launch())
            assert(not Wheel.ready(play, "White", false))
            assert(w.xml:find("SEALED") and r.xml:find("SEALED"))
            assert(not w.xml:find("visibility") and not r.xml:find("visibility"))
            flush(8)
            assert(w.getPosition().z == whiteHome.z and r.getPosition().x == redHome.x)
            assert(not w.interactable and not r.interactable)
            intact()
        """)
        self.table.reload()
        self.run_lua("""
            flush(8)
            intact()
            flush()
            local a, b = stations()
            assert(a.getPosition().x == left.x and b.getPosition().x == right.x)
            assert(a.getRotation().y == 0 and b.getRotation().y == 0)
            assert(play.wheels.White.revealed and play.wheels.Red.revealed)
            assert(play.wheels.White.payment.status == "paid" and find("dz:bank").deposits == 2)
            assert(play.wheels.White.payment.wheel == a.getGUID())
            assert(not play.wheels.White.opening and not play.wheels.Red.opening)
            assert(a.getLock() and b.getLock() and a.interactable and b.interactable)
            disclosed()
            assert(find("White card").getPosition().x < 0 and find("Red card").getPosition().x > 0)
            assert(not flipWheel(w, "White") and not flipWheel(r, "Red"))
        """)
        self.table.reload()
        self.run_lua("""
            assert(not flipWheel(w, "White"))
            local a, b = stations()
            assert(not flipWheel(a, "White") and not flipWheel(b, "Red"))
            Time = nil
            Wheel.settleBattle(play)
            assert(a.isDestroyed() and b.isDestroyed())
            assert(w.interactable and r.interactable and w.getLock() and r.getLock())
            assert(#w.hidden == 0 and #r.hidden == 0)
            assert(not play.wheels.White and not play.wheels.Red and editable(wc) and editable(rc))
            assert(find("dz:leader:1") and find("dz:leader:2"))
            placePlans()
            ready()
        """)

    def test_wait_for_both_faces_before_drawing_either_plan(self):
        self.run_lua("""
            ready()
            assert(launch())
            local a, b = stations()
            a.loading_custom = true
            flush(40)
            intact()
            assert(a.getPosition().y < 0 and b.getPosition().y < 0)
            a.loading_custom = false
            flush()
            assert(a.getPosition().x == left.x and b.getPosition().x == right.x)
            disclosed()
        """)

    def test_lost_display_cancels_both_plans(self):
        self.run_lua("""
            ready()
            assert(launch())
            local a, b = stations()
            b.destruct()
            flush()
            intact()
            assert(a.isDestroyed() and w.interactable and r.interactable)
            ready()
        """)

    def test_the_two_plans_flip_in_place_on_one_clock(self):
        self.run_lua("""
            left.y, right.y = 1.76, 1.76
            ready()
            Time = {time=0}
            local back = 0
            assert(Wheel.launch(play, "White", "Red", left, right, function(t) back=t end))
            flush(8)
            intact()
            assert(w.getPosition().z == whiteHome.z and r.getPosition().x == redHome.x)
            flush(3)
            local a, b = stations()
            assert(a.getPosition().y < 0 and b.getPosition().y < 0)
            Time.time = .08
            flush(1)
            assert(back > 0 and back < 1)
            for _, t in ipairs({.16, .23, .36, .51}) do
                Time.time = t
                flush(1)
                assert(back == 1)
                stations()
                assert(a.getPosition().x == left.x and b.getPosition().x == right.x)
                assert(a.getPosition().z == left.z and b.getPosition().z == right.z)
                assert(a.getRotation().z >= 90 and a.getRotation().z < 180)
                assert(a.getRotation().z == b.getRotation().z)
                assert(a.getLock() and b.getLock() and not a.interactable and not b.interactable)
            end
        """)
        self.table.reload()
        self.run_lua("""
            flush()
            assert(not play.wheels.White.turn and not play.wheels.Red.turn)
            local a, b = stations()
            assert(a.getRotation().z == 180 and b.getRotation().z == 180)
            assert(a.interactable and b.interactable)
            disclosed()
            assert(find("White card") and find("Red card"))
            assert(find("dz:leader:1") and find("dz:leader:2"))
        """)

    def test_moved_leader_keeps_both_plans_private(self):
        self.run_lua("""
            ready()
            assert(launch())
            local original = rl.getPosition()
            rl.setPosition({0,1,0})
            flush()
            intact()
            assert(not play.wheels.White.opening and not play.wheels.Red.opening)
            assert(w.interactable and r.interactable)
            released()
            assert(not pcall(find, "dz:reveal:White:advanced") and not pcall(find, "dz:reveal:Red:kiss"))
            assert(w.getPosition().z == whiteHome.z and r.getPosition().x == redHome.x)
            assert(w.xml:find('visibility="White"') and r.xml:find('visibility="Red"'))
            rl.setPosition({original.x,original.y,original.z})
            ready()
        """)

    def test_claim_blocks_manual_reveal_until_cleared(self):
        self.run_lua("""
            w.setPosition({left.x,1,left.z})
            assert(not request(w, "White"))
            r.setPosition({right.x,1,right.z})
            assert(not request(w, "White"))
            play.battle = nil
            assert(flipWheel(w, "White") and flipWheel(r, "Red"))
            flush()
            assert(play.wheels.White.revealed and play.wheels.Red.revealed)
        """)


if __name__ == "__main__":
    unittest.main()
