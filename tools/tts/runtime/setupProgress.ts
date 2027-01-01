import * as tablePrompt from './prompt';

type Prompt = Pick<typeof tablePrompt, 'available' | 'owns' | 'mount' | 'clear'>;

type Pending = Partial<Pick<WebRequest, 'download_progress' | 'response_code'>>;
type Connection = {
  started?: (this: void) => void;
  request?: Pending;
  responded?: boolean;
};

/* Draft reports whether the crests landed. Welcome also counts the books. */
type Finished = (this: void) => LuaMultiReturn<[boolean, number?, number?]>;
type Job = {
  label: string;
  elapsed: number;
  update: number;
  completed?: number;
  total?: number;
  finished?: Finished;
  connection?: Connection;
  shown?: Fields;
};

const barWidth = 324;

/* TTS reports no approval event. A response or partial download confirms access. */
function downloadProgress(job: Job, connection: Connection) {
  const fraction = connection.request?.download_progress ?? 0;
  const status = connection.request?.response_code ?? 0;
  const confirmed = connection.responded || fraction > 0 || status > 0;
  if (connection.started && confirmed) {
    connection.started();
    connection.started = undefined;
    job.label = 'Loading rulesets';
  }
  return fraction;
}

function meter(job: Job) {
  const { connection, completed, total = 0 } = job;
  if (connection) {
    const fraction = downloadProgress(job, connection);
    if (fraction > 0 && fraction <= 1) {
      return { count: `${Math.floor(fraction * 100)}%`, width: Math.floor(barWidth * fraction) };
    }
  } else if (completed !== undefined && total > 0) {
    return { count: `${completed} / ${total}`, width: Math.floor((barWidth * completed) / total) };
  }
  return { count: '', width: 0 };
}

function display(job: Job) {
  const elapsed = Math.floor(job.elapsed);
  const seconds = elapsed % 60;
  const { connection } = job;
  const { count, width } = meter(job);
  return {
    setupHeading: connection?.started ? 'HOST APPROVAL' : 'TABLE SETUP',
    setupClock: `${Math.floor(elapsed / 60)}:${seconds < 10 ? '0' : ''}${seconds}`,
    setupStage: job.label,
    setupCount: count,
    setupFill: String(width),
  };
}

/* Show host instructions immediately. Skip brief loads and throttle later updates. */
function refreshDue(job: Job) {
  if (UI.loading) {
    return false;
  }
  const firstHint = job.connection && !job.shown;
  return firstHint || job.elapsed >= job.update;
}

type Fields = ReturnType<typeof display>;

function panel(d: Fields) {
  return `<Panel id="setupProgress" rectAlignment="UpperCenter" offsetXY="0 -76" width="360" height="72" color="#151820F5" raycastTarget="false">
  <Text id="setupHeading" rectAlignment="UpperLeft" offsetXY="18 -9" width="200" height="18" alignment="MiddleLeft" fontSize="12" fontStyle="Bold" color="#E5BA75" raycastTarget="false">${d.setupHeading}</Text>
  <Text id="setupClock" rectAlignment="UpperRight" offsetXY="-18 -9" width="80" height="18" alignment="MiddleRight" fontSize="13" color="#E5BA75" raycastTarget="false">${d.setupClock}</Text>
  <Text id="setupStage" rectAlignment="UpperLeft" offsetXY="18 -26" width="236" height="26" alignment="MiddleLeft" fontSize="18" color="#FFF4DC" raycastTarget="false">${d.setupStage}</Text>
  <Text id="setupCount" rectAlignment="UpperRight" offsetXY="-18 -26" width="88" height="26" alignment="MiddleRight" fontSize="16" color="#FFF4DC" raycastTarget="false">${d.setupCount}</Text>
  <Panel rectAlignment="LowerCenter" offsetXY="0 10" width="${barWidth}" height="3" color="#514B41" raycastTarget="false">
    <Panel id="setupFill" rectAlignment="MiddleLeft" width="${d.setupFill}" height="3" color="#EDBE73" raycastTarget="false"/>
  </Panel>
</Panel>`;
}

function update(fields: Fields, shown?: Fields) {
  for (const id of ['setupHeading', 'setupClock', 'setupStage', 'setupCount'] as const) {
    if (fields[id] !== shown?.[id]) {
      UI.setValue(id, fields[id]);
    }
  }
  if (fields.setupFill !== shown?.setupFill) {
    UI.setAttribute('setupFill', 'width', fields.setupFill);
  }
}

/* The host replicates one panel to the table. Guests may still be downloading textures. */
export function createSetupProgress(prompt: Prompt = tablePrompt) {
  let job: Job | undefined;

  function begin(label: string, connection?: Connection) {
    job = {
      label,
      connection,
      elapsed: job?.elapsed ?? 0,
      update: job?.connection && job.shown ? job.elapsed : (job?.update ?? 0.3),
      shown: job?.shown,
    };
    return job;
  }

  function stage(label: string, completed?: number, total?: number, finished?: Finished) {
    const next = begin(label);
    next.completed = completed;
    next.total = total;
    next.finished = finished;
  }

  function connect(started: (this: void) => void) {
    const connection: Connection = { started };
    begin('Allow dune.zone if asked', connection);
    return (pending?: Pending, code = 0) => {
      connection.request = pending;
      if (code > 0) {
        connection.responded = true;
      }
    };
  }

  function clear() {
    job = undefined;
    if (prompt.owns('setupProgress')) {
      prompt.clear();
    }
  }

  function show(fields: Fields, shown?: Fields) {
    if (prompt.owns('setupProgress')) {
      update(fields, shown);
      return true;
    }
    if (!prompt.available()) {
      return false;
    }
    prompt.mount(panel(fields));
    return true;
  }

  function tick() {
    if (!job) {
      return;
    }
    if (job.finished) {
      const [finished, ready, total] = job.finished();
      if (finished) {
        clear();
        return;
      }
      job.completed = ready;
      job.total = total;
    }
    job.elapsed += Time.delta_time;
    if (!refreshDue(job)) {
      return;
    }
    job.update = job.elapsed + 0.25;
    const fields = display(job);
    if (show(fields, job.shown)) {
      job.shown = fields;
    }
  }

  return { stage, connect, clear, tick };
}
