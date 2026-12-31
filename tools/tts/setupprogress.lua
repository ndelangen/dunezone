-- Global UI is replicated by the host. A client may still be downloading
-- textures, so count host work only and never wait for client acknowledgments.
local SetupProgress = {}
local job

function SetupProgress.stage(label, completed, total, finished)
    job = job or {elapsed = 0, update = 0.3}
    job.label, job.completed, job.total, job.finished = label, completed, total, finished
end

function SetupProgress.clear()
    job = nil
    if Prompt.owns("setupProgress") then Prompt.clear() end
end

local function display()
    local elapsed = math.floor(job.elapsed)
    local clock = string.format("%d:%02d", math.floor(elapsed / 60), elapsed % 60)
    local count, width = "", 0
    if job.total and job.total > 0 then
        count = job.completed .. " / " .. job.total
        width = math.floor(324 * job.completed / job.total)
    end
    return {setupClock=clock, setupCount=count, setupStage=job.label, setupFill=tostring(width)}
end

local function panel(d)
    return string.format([[
<Panel id="setupProgress" rectAlignment="UpperCenter" offsetXY="0 -76" width="360" height="72" color="#151820F5" raycastTarget="false">
  <Text rectAlignment="UpperLeft" offsetXY="18 -9" width="200" height="18" alignment="MiddleLeft" fontSize="12" fontStyle="Bold" color="#E5BA75" raycastTarget="false">TABLE SETUP</Text>
  <Text id="setupClock" rectAlignment="UpperRight" offsetXY="-18 -9" width="80" height="18" alignment="MiddleRight" fontSize="13" color="#E5BA75" raycastTarget="false">%s</Text>
  <Text id="setupStage" rectAlignment="UpperLeft" offsetXY="18 -26" width="236" height="26" alignment="MiddleLeft" fontSize="18" color="#FFF4DC" raycastTarget="false">%s</Text>
  <Text id="setupCount" rectAlignment="UpperRight" offsetXY="-18 -26" width="88" height="26" alignment="MiddleRight" fontSize="16" color="#FFF4DC" raycastTarget="false">%s</Text>
  <Panel rectAlignment="LowerCenter" offsetXY="0 10" width="324" height="3" color="#514B41" raycastTarget="false">
    <Panel id="setupFill" rectAlignment="MiddleLeft" width="%s" height="3" color="#EDBE73" raycastTarget="false"/>
  </Panel>
</Panel>]], d.setupClock, d.setupStage, d.setupCount, d.setupFill)
end

-- Skip flashes on warm loads. Keep one XML tree through a sequence of
-- stages and send only changed fields, at most four times a second.
function SetupProgress.tick()
    if not job then return end
    if job.finished and job.finished() then return SetupProgress.clear() end
    job.elapsed = job.elapsed + Time.delta_time
    if job.elapsed < job.update or UI.loading then return end
    job.update = job.elapsed + 0.25
    local d = display()
    if not Prompt.owns("setupProgress") then
        if not Prompt.available() then return end
        Prompt.mount(panel(d))
    else
        for id, value in pairs(d) do
            if value ~= job.shown[id] then
                if id == "setupFill" then UI.setAttribute(id, "width", value)
                else UI.setValue(id, value) end
            end
        end
    end
    job.shown = d
end

return SetupProgress
