import { expect, test } from 'vite-plus/test';

import { catalogueSlug, searchTerm } from './sessionSetupEvents';

test('!find clears a search or trims the edges of a faction name', () => {
  expect(searchTerm('!find')).toBe('');
  expect(searchTerm('!find \r\n\v\f')).toBe('');
  expect(searchTerm('!find\t  Béné  Gesserit \n')).toBe('Béné  Gesserit');
  for (const text of ['!finder', '!find:A', '!find\u00a0Atreides', ' !find', '!Find']) {
    expect(searchTerm(text)).toBeUndefined();
  }
});

test('chat selects a faction or ruleset by its complete Dune Zone link', () => {
  expect(catalogueSlug('https://dune.zone/factions/House-42/', 'factions')).toBe('House-42');
  expect(catalogueSlug('https://dune.zone/rulesets/original', 'rulesets')).toBe('original');
  for (const text of [
    'https://dune.zone/factions/original',
    'https://dune.zone/rulesets/',
    'https://dune.zone/rulesets/house_42',
    'https://dune.zone/rulesets/house//',
    'https://dune.zone/rulesets/original?draft=1',
    'https://dune.zone/rulesets/../original',
    'https://dune.zone/rulesets/original ',
    'https://dune.zone.example/rulesets/original',
  ]) {
    expect(catalogueSlug(text, 'rulesets')).toBeUndefined();
  }
});
