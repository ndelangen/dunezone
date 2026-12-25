import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { strategyFor, strategySection } from './strategy';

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
