import { describe, expect, it } from 'vitest';

import { withoutEnvelopeQueries, withoutRecordedQueries } from './monitoring';

describe('the replay recording', () => {
  it('cuts query strings and fragments from the addresses its breadcrumb events keep', () => {
    const crumb = {
      type: 5,
      data: { tag: 'breadcrumb', payload: { data: { from: '/play?invite=abc', to: '/play/1' }, message: 'a ? b' } },
    };
    expect(withoutRecordedQueries(crumb).data.payload).toEqual({
      data: { from: '/play', to: '/play/1' },
      message: 'a ? b',
    });
  });
  it('leaves the other recording events alone, as their text and links are masked already', () => {
    const snapshot = { type: 2, data: { href: '/play?x=1' } };
    expect(withoutRecordedQueries(snapshot)).toBe(snapshot);
  });
});

describe('the envelopes sent to Sentry', () => {
  it("cut the query string from a replay recording's page address and from replay events", () => {
    const recording =
      '{"segment_id":0}\n[{"type":4,"data":{"href":"https://dune.zone/auth/login?redirect=%2Fplay","width":1}}]';
    const envelope = [
      { event_id: 'e' },
      [
        [{ type: 'replay_event' }, { urls: ['https://dune.zone/play?invite=abc'] }],
        [{ type: 'replay_recording', length: recording.length }, recording],
      ],
    ] as never;
    const [, items] = withoutEnvelopeQueries(envelope) as unknown as [unknown, [unknown, unknown][]];
    expect(items[0]?.[1]).toEqual({ urls: ['https://dune.zone/play'] });
    expect(items[1]?.[1]).toBe(
      '{"segment_id":0}\n[{"type":4,"data":{"href":"https://dune.zone/auth/login","width":1}}]'
    );
  });
  it('cut mail link queries but leave colours alone, and declare the shortened length', () => {
    const recording = '[{"attributes":{"href":"mailto:a@dune.zone?body=secret","style":"color:#fff"},"text":"é"}]';
    const [, items] = withoutEnvelopeQueries([
      {},
      [[{ type: 'replay_recording', length: 99 }, recording]],
    ] as never) as unknown as [unknown, [{ length: number }, string][]];
    const [header, text] = items[0]!;
    expect(text).toBe('[{"attributes":{"href":"mailto:a@dune.zone","style":"color:#fff"},"text":"é"}]');
    expect(header.length).toBe(new TextEncoder().encode(text).byteLength);
  });
  it('keep a recorded style with a quoted image address valid JSON once its query is cut', () => {
    const style = 'background-image: url("https://dune.zone/image.png?secret=abc"); color: red';
    const recording = `{"segment_id":0}\n${JSON.stringify([{ type: 2, data: { node: { attributes: { style } } } }])}`;
    const [, items] = withoutEnvelopeQueries([{}, [[{ type: 'replay_recording' }, recording]]] as never) as unknown as [
      unknown,
      [unknown, string][],
    ];
    const [head, events] = items[0]![1].split('\n');
    expect(head).toBe('{"segment_id":0}');
    expect(JSON.parse(events!)).toEqual([
      {
        type: 2,
        data: { node: { attributes: { style: 'background-image: url("https://dune.zone/image.png"); color: red' } } },
      },
    ]);
  });
  it('cut the query after an address with parentheses in it', () => {
    const recording = JSON.stringify([{ attributes: { src: 'https://dune.zone/image(1).png?token=secret' } }]);
    const [, items] = withoutEnvelopeQueries([{}, [[{ type: 'replay_recording' }, recording]]] as never) as unknown as [
      unknown,
      [unknown, string][],
    ];
    expect(JSON.parse(items[0]![1])).toEqual([{ attributes: { src: 'https://dune.zone/image(1).png' } }]);
  });
  it('cut the whole query from an address attribute, whatever its path holds', () => {
    const recording = `{"segment_id":0}\n${JSON.stringify([{ type: 4, data: { href: "https://dune.zone/image'1.png?token=secret" } }])}`;
    const [, items] = withoutEnvelopeQueries([{}, [[{ type: 'replay_recording' }, recording]]] as never) as unknown as [
      unknown,
      [unknown, string][],
    ];
    expect(JSON.parse(items[0]![1].split('\n')[1]!)).toEqual([
      { type: 4, data: { href: "https://dune.zone/image'1.png" } },
    ]);
  });
});
