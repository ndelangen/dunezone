import { PDFDocument } from 'pdf-lib';
import { expect, test } from 'vite-plus/test';

import { TABLE_PHASES } from '../../src/shared/play/phases';
import { tableGuide } from './guide';
import { guidePages } from './guide-pages';

test('players can look up each physical control and every standard Play phase in order', () => {
  expect(guidePages.map(({ id }) => id)).toEqual([
    'draft',
    'swap',
    'setup',
    'payments',
    'dialing',
    ...TABLE_PHASES.map(({ id }) => id),
  ]);
});

test('the guide points players to payments and the bidding controls on the table', () => {
  const steps = (id: 'payments' | 'bidding') =>
    guidePages
      .find((page) => page.id === id)!
      .steps.map((step) => step.body)
      .join(' ');
  const payments = steps('payments');
  expect(payments).toContain('in front of your shield');
  expect(payments).toContain('your crest or spice case');
  expect(payments).toContain('Collect spice');
  expect(payments).not.toMatch(/bribe/i);
  expect(steps('bidding')).toMatch(/hand counts and History.*reserve slot/i);
});

test('each chapter fits one square page in the native TTS reader', { timeout: 30_000 }, async () => {
  const book = await PDFDocument.load(await tableGuide());
  expect(book.getPageCount()).toBe(guidePages.length);
  for (const page of book.getPages()) {
    expect(page.getWidth()).toBe(page.getHeight());
  }
});
