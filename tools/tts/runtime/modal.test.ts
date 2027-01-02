import { DOMParser } from 'linkedom';
import { expect, test } from 'vite-plus/test';

import { modal, modalFrame, modalHeader } from './modal';

function parse(xml: string) {
  return new DOMParser().parseFromString(xml, 'text/xml').documentElement;
}

test('the brass frame and corner diamonds let clicks through to the controls', () => {
  const frame = parse(modalFrame(400, 236, '<Button id="confirm">Confirm</Button>'));
  expect(frame.getAttribute('color')).toBe('#191716');
  expect(frame.getAttribute('raycastTarget')).toBe('true');
  expect(frame.querySelector('#confirm')).not.toBeNull();
  expect(frame.querySelector('Panel[color="#C6A16B"]')).not.toBeNull();
  expect(frame.querySelector('Panel[color="#F2CE91"][rotation="0 0 45"]')).not.toBeNull();
  for (const ornament of frame.querySelectorAll('Panel')) {
    expect(ornament.getAttribute('raycastTarget')).toBe('false');
  }
});

test('the gold heading and its hint keep their IDs for live updates', () => {
  const title = { id: 'name', text: 'Options' };
  const hint = { id: 'note', text: 'Confirm to apply changes.' };
  const header = parse(`<Panel>${modalHeader(516, 313, title, hint)}</Panel>`);
  const heading = header.querySelector('#name')!;
  expect(heading.getAttribute('fontStyle')).toBe('Bold');
  expect(heading.getAttribute('color')).toBe(modal.gold);
  expect(header.querySelector('#note')?.textContent).toBe(hint.text);
  for (const element of header.querySelectorAll('*')) {
    expect(element.getAttribute('raycastTarget')).toBe('false');
  }
});

test('title rules leave room for the controls beside the narrow history heading', () => {
  const full = parse(`<Panel>${modalHeader(516, 242, 'Bidding options')}</Panel>`);
  const narrow = parse(`<Panel>${modalHeader(210, 242, 'Bid history')}</Panel>`);
  expect(full.querySelector('Panel[height="1"]')).not.toBeNull();
  expect(narrow.querySelector('Panel[height="1"]')).toBeNull();
});

test.each(['The southern reaches of the deep desert', '沙丘の地図'])(
  'the map title %s can use the entire heading row',
  (name) => {
    const header = parse(`<Panel>${modalHeader(516, 313, name)}</Panel>`);
    const heading = header.querySelector('Text')!;
    expect(heading.textContent).toBe(name);
    expect(heading.getAttribute('width')).toBe('516');
    expect(header.querySelector('Panel')).toBeNull();
  }
);
