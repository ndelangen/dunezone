import { DOMParser } from 'linkedom';
import { expect, test } from 'vite-plus/test';

import { frame } from './bidPanel';
import { modal, modalHeader } from './modal';

test('a centered payment panel catches clicks and shows the winning faction to its helper', () => {
  const title = modalHeader(444, 109, '[A]&B pays 3 spice');
  const xml = frame('bidPayment', 'Red', 500, 218, title);
  const payment = new DOMParser().parseFromString(xml, 'text/xml').querySelector('#bidPayment')!;
  expect(payment.getAttribute('visibility')).toBe('Red');
  expect(payment.getAttribute('width')).toBe('100%');
  expect(payment.getAttribute('height')).toBe('100%');
  expect(payment.getAttribute('rectAlignment')).toBe('MiddleCenter');
  expect(payment.getAttribute('raycastTarget')).toBe('true');
  expect(payment.getAttribute('color')).toBe(modal.backdrop);
  expect(payment.querySelector('Text')!.getAttribute('color')).toBe(modal.gold);
  expect(xml).toContain('>A&amp;B pays 3 spice</Text>');
});

test('the history panel uses the same frame but leaves the dial free for bidding', () => {
  const xml = frame('bidJournal_White', 'White', 459, 485, '', true);
  const history = new DOMParser().parseFromString(xml, 'text/xml').querySelector('#bidJournal_White')!;
  expect(history.getAttribute('visibility')).toBe('White');
  expect(history.getAttribute('rectAlignment')).toBe('MiddleRight');
  expect(history.getAttribute('offsetXY')).toBe('-18 0');
  expect(history.getAttribute('width')).toBe('459');
  expect(history.getAttribute('height')).toBe('485');
  expect(history.querySelector('Panel')!.getAttribute('color')).toBe(modal.background);
  expect(history.querySelector('[rectAlignment="UpperCenter"]')!.getAttribute('color')).toBe(modal.gold);
});
