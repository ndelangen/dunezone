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

test('each chapter fits one square page in the native TTS reader', async () => {
  const book = await PDFDocument.load(await tableGuide());
  expect(book.getPageCount()).toBe(guidePages.length);
  for (const page of book.getPages()) {
    expect(page.getWidth()).toBe(page.getHeight());
  }
});
