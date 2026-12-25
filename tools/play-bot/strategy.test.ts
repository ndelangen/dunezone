import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { cardAdvice, cardKind, strategyFor, strategySection } from './strategy';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('Faction strategy advice', () => {
  it('finds the file for a faction by its table name and reads its phase sections', () => {
    const harkonnen = strategyFor('House Harkonnen');
    expect(harkonnen?.text).toContain('## Bidding');
    expect(strategySection(harkonnen!, 'Bidding')).toContain('two cards');
    expect(strategySection(strategyFor('Fremen')!, 'CHOAM Charity')).toContain('3 spice');
    expect(strategySection(strategyFor('Fremen')!, 'Shipment and Movement')).toBeTruthy();
    expect(strategyFor('Bene Gesserit')?.text).toContain('prediction');
    expect(strategyFor('Spacing Guild')).toBeDefined();
  });

  it('has nothing for a faction without a file, and nothing at all when turned off', () => {
    expect(strategyFor('Ixians')).toBeUndefined();
    vi.stubEnv('PLAY_BOT_STRATEGY', 'off');
    expect(strategyFor('Fremen')).toBeUndefined();
  });
});

describe('Card advice', () => {
  it('gives a note per card held, by name or by kind, once per kind', () => {
    const notes = cardAdvice([
      { name: 'Weather Control' },
      { name: 'Crysknife', kind: cardKind('Crysknife') },
      { name: 'Stunner', kind: cardKind('Stunner') },
      { name: 'Traitor card (Piter)', kind: 'Traitor' },
      { name: 'Some homebrew card' },
    ]);
    expect(notes).toHaveLength(3);
    expect(notes[0]).toMatch(/^Weather Control: Play it in the Storm phase/u);
    expect(notes[1]).toMatch(/^Crysknife: A weapon; stopped by a Shield/u);
    expect(notes[2]).toContain('Wait for the other side to answer');
  });
});
