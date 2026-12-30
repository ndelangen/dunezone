import { expect, test } from 'vite-plus/test';

import { markerDetails } from './spiceMarkers';

test('a custom marker retains its size when its old symbol is unavailable', () => {
  expect(markerDetails({ front: { image: 'removed' }, physicalSize: 1.2 })).toEqual({ physicalSize: 1.2 });
});

test('marker artwork survives a missing or invalid size', () => {
  const image = '/vector/icon/spice-mine.svg';
  expect(markerDetails({ front: { image }, physicalSize: -1 })).toEqual({ symbol: image });
  expect(markerDetails({ front: { image } })).toEqual({ symbol: image });
  expect(markerDetails({ front: { image }, physicalSize: 0.6 })).toEqual({ symbol: image, physicalSize: 0.6 });
});
