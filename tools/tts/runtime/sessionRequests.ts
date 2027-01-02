import { expandPath, mapBoardPaths } from '../../../src/shared/play/ttsBoardPaths';
import type { BoardPaths } from '../../../src/shared/play/ttsBoardPaths';
import type { Draft } from './draftTable';
import { api } from './files';
import type { Get, Rules, SetupSession } from './sessionCatalogue';
import type { SessionModules } from './sessionModules';
import type { BuildRequest } from './sessionSupplies';
import { validArtwork, validSetupResponse } from './setupResponse';
import type { SwapState } from './swappingOffers';

type Page = {
  files?: Record<string, string>;
  fileSnapshot?: string;
  nextFilePage?: number;
  draftReady?: boolean;
  factions?: Rules['factions'];
};
type Observe = Parameters<Get>[3];
type Delivered<T> = (this: void, value: T | undefined, code: number) => void;

function decode(text: string, board: boolean) {
  try {
    const page = JSON.decode<Page & BoardPaths>(text);
    if (page && typeof page === 'object') {
      if (board) {
        mapBoardPaths(page, expandPath);
      }
      return page;
    }
  } catch {
    /* A cached first page can still open the table if a later page failed. */
  }
  return undefined;
}

function nextPage(page?: number, more?: number) {
  if (page && typeof more === 'number' && more > page && more <= 32 && more % 1 === 0) {
    return more;
  }
  return undefined;
}

export function createPageReader(
  files: Pick<SessionModules['kit']['files'], 'include'>,
  draft: Pick<SessionModules['draft'], 'hasArtwork' | 'artworkLoaded'>,
  session: SetupSession,
  protect: (this: void, callback: (this: void) => void) => void
) {
  /*
   * The first page carries the publication.
   * Later pages add file URLs only.
   */
  function get<T>(path: string, done: Delivered<T>, mode?: Parameters<Get>[2], observe?: Observe) {
    const url = api + path + '.json';
    const owner = session.state;
    /*
     * A book lookup can follow its reader into the draft or play.
     * Setup responses belong to one table.
     */
    const book = path.startsWith('rulebooks/');
    const board = path.startsWith('boards/');
    let first: (Page & T) | undefined;
    let delivered = false;
    function finish(code: number) {
      if (!delivered) {
        delivered = true;
        protect(() => done(first, code));
      } else if (session.state === owner && owner.rules === first) {
        protect(() => draft.artworkLoaded(owner as Draft));
      }
    }
    function failedPage(page: number | undefined, code: number): void {
      if (first) {
        finish(200);
        return;
      }
      /*
       * A cold publisher can exceed the TTS timeout.
       * Retry the plain URL once.
       */
      if (page && (code < 400 || code === 408 || code >= 500)) {
        fetch();
        return;
      }
      finish(code);
    }

    function receive(request: WebRequest, page?: number, snapshot?: string): void {
      if ((!book && session.state !== owner) || (delivered && owner.rules !== first)) {
        return;
      }
      const code = request.response_code ?? 0;
      observe?.(undefined, code);
      if (request.is_error || code !== 200) {
        failedPage(page, code);
        return;
      }
      const value = decode(request.text ?? '', board);
      if (!value || !validArtwork(value) || (snapshot && value.fileSnapshot !== snapshot)) {
        finish(first ? 200 : 502);
        return;
      }
      if (!first && !validSetupResponse(path, value, mode === 'supplement')) {
        finish(502);
        return;
      }
      first ??= value as Page & T;
      /**
       * Play saves every registered file.
       * Keep a custom preview private to Options until Confirm succeeds.
       */
      if (!path.startsWith('custom-skins/')) {
        files.include(value.files);
      }
      const more = nextPage(page, value.nextFilePage);
      if (more !== undefined) {
        if (page === 1 && mode === 'draft' && value.draftReady && value.fileSnapshot && draft.hasArtwork(value)) {
          owner.fetchingCrests = true;
          finish(200);
        }
        fetch(more);
        return;
      }
      finish(200);
      return undefined;
    }

    function fetch(page?: number) {
      let target = page ? url + '?files=' + page : url;
      if (board && page) {
        target += '&paths=csv';
      }
      const snapshot = first?.fileSnapshot ?? undefined;
      if (snapshot !== undefined) {
        target += '&snapshot=' + snapshot;
      }
      let answered = false;
      const pending = WebRequest.get(target, (request) => {
        answered = true;
        receive(request, page, snapshot);
      });
      /* A synchronous reply may have already started a newer request. */
      if (!answered) {
        observe?.(pending);
      }
    }
    fetch(book ? undefined : 1);
  }
  return get;
}

export function createSessionRequests(
  { kit: { files }, draft, swapping, welcome, setupProgress }: SessionModules,
  session: SetupSession
) {
  function message(text: string) {
    switch (session.state.stage) {
      case 'welcome':
        welcome.message(text);
        return;
      case 'draft':
        draft.message(text);
        return;
      case 'swap':
        swapping.message(text);
        return;
      default:
        printToAll(text);
    }
  }

  function fail(text: string) {
    const state = session.state;
    state.busy = false;
    setupProgress.clear();
    if (state.stage === 'swap') {
      swapping.loading(false);
    }
    if (state.stage === 'welcome') {
      welcome.loading();
    }
    message(text);
  }

  function protect(callback: (this: void) => void) {
    try {
      callback();
    } catch (error_) {
      log(String(error_));
      fail('Could not read the setup. Check the game log and try again.');
    }
  }

  const get = createPageReader(files, draft, session, protect);

  function building(attempt: object) {
    const state = session.state;
    if (state.busy !== attempt) {
      return false;
    }
    swapping.check(state as SwapState);
    return session.state.busy === attempt;
  }

  function batch(requests: BuildRequest[], label: string, done: (this: void, data: Record<string, unknown>) => void) {
    const busy = session.state.busy;
    if (typeof busy !== 'object') {
      return;
    }
    const attempt = busy;
    const values: Record<string, unknown> = {};
    let remaining = requests.length;
    let next = 0;
    let stopped = false;
    swapping.preparing(label);
    setupProgress.stage(label, 0, remaining);
    function step() {
      if (stopped || next >= requests.length) {
        return;
      }
      const item = requests[next++];
      get(item.path, (value, code) => {
        if (stopped || !building(attempt)) {
          return;
        }
        if (!value && !item.fallback && !(item.allowMissing && code === 404)) {
          stopped = true;
          fail('Could not load ' + item.name + '. Try setting up again.');
          return;
        }
        values[item.path] = value;
        if (item.seat !== undefined) {
          swapping.assembled(item.seat);
        }
        if (--remaining === 0) {
          done(values);
          return;
        }
        setupProgress.stage(label, requests.length - remaining, requests.length);
        step();
      });
    }
    for (let i = 0; i < Math.min(3, requests.length); i++) {
      step();
    }
  }
  return { get, batch, building, fail, protect, message };
}
