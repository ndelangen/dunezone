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
        self.table.setUp()
        self.run_lua = self.table.run_lua
        self.run_lua("""
            play.battle = {id=31, sides={left={seat=1}, right={seat=2}}}
            play.phases, play.phaseStep = {{id="battle"}}, 0
            left, right = {x=-2.6, y=0.93, z=6.2}, {x=2.6, y=0.93, z=6.2}
            local function station(wheel, case, seat, yaw)
                local center = seatPoint(seat, 0, 0)
                local home = seatPoint(seat, 0, -1.07)
                local bag = seatPoint(seat, -3.12, -1.07)
                local zone = case.zones[1]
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
                wheel.setPosition({home.x, 0.75, home.z})
                wheel.setRotation({0, yaw, 0})
                case.setPosition({bag.x, 0.86, bag.z})
                case.data.ContainedObjects[1].Name = "Custom_Tile"
                case.data.ContainedObjects[2].Name = "CardCustom"
                return home
            end
            whiteHome = station(w, wc, 1, 0)
            redHome = station(r, rc, 2, 270)
            function ready()
                assert(Wheel.ready(play, "White", true) and Wheel.ready(play, "Red", true))
            end
            function launch()
                return Wheel.launch(play, "White", "Red", left, right)
            end
            function intact()
                assert(wc.getQuantity() == 2 and rc.getQuantity() == 2)
                assert(not play.wheels.White.revealed and not play.wheels.Red.revealed)
            end
        """)

    def test_locked_objects_lose_native_zone_membership(self):
        self.run_lua("""
            ready()
            local zone = wc.zones[1]
            w.zones, r.zones, wc.zones, rc.zones = {}, {}, {}, {}
            local center = zone.getPosition()
            zone.setPosition({10,5.75,center.z})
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
            assert(w.getLock() and not w.interactable and not wc.interactable)
            number(w, "White", 9)
            number(troops, "White", 5)
            number(wc, "White", 1)
            assert(not request(w, "White") and not Wheel.tryRotate(w, 0, 0, play, "White", 15, 0))
            assert(not Wheel.accept(wc, {type="Card",getGMNotes=function() return "" end}, play))
            assert(dial.value == 6 and not dial.counts)
            intact()
            assert(Wheel.ready(play, "White", false))
            assert(w.interactable and not w.getLock() and wc.interactable and wc.getLock())
            assert(not dial.pledge)
            number(w, "White", 8)
            assert(dial.value == 8)
        """)

    def test_wheel_and_case_must_share_their_private_station(self):
        self.run_lua("""
            for _, item in ipairs({wc, w}) do
                local zones = item.zones
                item.held_by_color = "White"
                assert(not Wheel.ready(play, "White", true))
                item.held_by_color = ""
                item.zones = rc.zones
                assert(not Wheel.ready(play, "White", true))
                item.zones = {}
                assert(not Wheel.ready(play, "White", true))
                item.zones = zones
            end
            wc.zones[1].data.FogReverseHiding = true
            assert(not Wheel.ready(play, "White", true))
            wc.zones[1].data.FogReverseHiding = false
            wc.setPosition({0, 0.9, 0})
            assert(not Wheel.ready(play, "White", true))
            wc.setPosition({-3.12, 0.86, whiteHome.z})
            wc.zones[1].setPosition({0, 5.75, 0})
            assert(not Wheel.ready(play, "White", true))
            wc.zones[1].setPosition({0, 5.75, seatPoint(1, 0, 0).z})
            w.setLock(true)
            assert(not Wheel.ready(play, "White", true))
            w.setLock(false)
            wc.setLock(false)
            assert(not Wheel.ready(play, "White", true))
            wc.setLock(true)
            ready()
            assert(not Wheel.launch(play, "White", "White", left, right))
            assert(not Wheel.launch(play, "Red", "White", left, right))
            assert(not Wheel.launch(play, "White", "Red", left, left))
            assert(not Wheel.launch(play, "White", "Red", left, {x=5, y=1, z=30}))
            rc.data.ContainedObjects[1].GUID = "changed"
            assert(not launch())
            assert(w.getPosition().z == whiteHome.z and r.getPosition().x == redHome.x)
            assert(Wheel.ready(play, "White", false) and Wheel.ready(play, "Red", false))
            intact()
        """)

    def test_missing_case_or_wheel_never_starts_an_opening(self):
        self.run_lua("""
            wc.destruct()
            r.destruct()
            assert(not Wheel.ready(play, "White", true))
            assert(not Wheel.ready(play, "Red", true))
            assert(not launch())
            assert(not play.wheels.White.opening and not play.wheels.Red.opening)
        """)

    def test_empty_native_zone_lists_require_one_live_shield_over_each_piece(self):
        self.run_lua("""
            ready()
            w.zones, wc.zones = {}, {}
            local second = spawnObjectData({data={
                Name="FogOfWarTrigger", GMNotes="dz:private", FogColor="Blue",
                Transform={posX=0,posY=5.75,posZ=whiteHome.z,rotY=25,scaleX=2,scaleY=10.48,scaleZ=2}
            }})
            assert(not launch())
            second.setPosition({-3.12, 5.75, whiteHome.z})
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
            assert(not w.getLock() and not r.getLock())
            assert(w.interactable and r.interactable and wc.interactable and rc.interactable)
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
            assert(w.getPosition().z == whiteHome.z and not w.getLock())
            assert(wc.interactable and rc.interactable)
        """)

    def test_reload_without_wheels_unlocks_both_cases(self):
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
            assert(wc.interactable and rc.interactable)
        """)

    def test_in_place_flip_reload_and_resolution(self):
        self.run_lua("""
            number(troops, "White", 3)
            play.wheels.White.spice = 2
            ready()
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
            assert(w.getPosition().x == left.x and r.getPosition().x == right.x)
            assert(w.getRotation().y == 0 and r.getRotation().y == 0)
            assert(play.wheels.White.revealed and play.wheels.Red.revealed)
            assert(play.wheels.White.payment.status == "open")
            assert(not play.wheels.White.opening and not play.wheels.Red.opening)
            assert(not w.getLock() and not r.getLock() and w.interactable and r.interactable)
            assert(wc.getQuantity() == 0 and rc.getQuantity() == 0)
            assert(find("White card").getPosition().x < 0 and find("Red card").getPosition().x > 0)
            assert(not flipWheel(w, "White") and not flipWheel(r, "Red"))
        """)
        self.table.reload()
        self.run_lua("""
            assert(not flipWheel(w, "White"))
            play.battle = nil
            assert(flipWheel(w, "White") and flipWheel(r, "Red"))
            assert(not play.wheels.White and not play.wheels.Red and wc.interactable and rc.interactable)
            assert(find("dz:leader:1") and find("dz:leader:2"))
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
            assert(w.getPosition().y < 0 and r.getPosition().y < 0)
            Time.time = .08
            flush(1)
            assert(back > 0 and back < 1)
            for _, t in ipairs({.16, .23, .36, .51}) do
                Time.time = t
                flush(1)
                assert(back == 1)
                assert(w.getPosition().x == left.x and r.getPosition().x == right.x)
                assert(w.getPosition().z == left.z and r.getPosition().z == right.z)
                assert(w.getRotation().z >= 90 and w.getRotation().z < 180)
                assert(w.getRotation().z == r.getRotation().z)
                assert(w.getLock() and r.getLock() and not w.interactable and not r.interactable)
            end
        """)
        self.table.reload()
        self.run_lua("""
            flush()
            assert(not play.wheels.White.turn and not play.wheels.Red.turn)
            assert(w.getRotation().z == 180 and r.getRotation().z == 180)
            assert(w.interactable and r.interactable)
            assert(wc.getQuantity() == 0 and rc.getQuantity() == 0)
            assert(find("White card") and find("Red card"))
            assert(find("dz:leader:1") and find("dz:leader:2"))
        """)

    def test_changed_case_keeps_both_plans_private(self):
        self.run_lua("""
            ready()
            assert(launch())
            rc.data.ContainedObjects[1].GUID = "changed"
            flush()
            intact()
            assert(not play.wheels.White.opening and not play.wheels.Red.opening)
            assert(w.interactable and r.interactable and wc.interactable and rc.interactable)
            assert(w.getPosition().z == whiteHome.z and r.getPosition().x == redHome.x)
            assert(w.xml:find('visibility="White"') and r.xml:find('visibility="Red"'))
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
