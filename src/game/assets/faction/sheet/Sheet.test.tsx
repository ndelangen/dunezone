// @vitest-environment jsdom

import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vite-plus/test';

vi.mock('../leader/Leader', () => ({
  LeaderToken: () => <div data-test-leader-token />,
}));
vi.mock('../token/Token', () => ({
  Token: () => <div data-test-faction-token />,
}));
vi.mock('../troop/Troop', () => ({
  TroopToken: () => <div data-test-troop-token />,
}));

import { assetPublishingFaction } from '@shared/factions/fixtures/assetPublishingFaction';
import { FactionRender } from '@shared/factions/schema';

import { FactionSheetPage1, FactionSheetPage2 } from './Sheet';

function factionSheetProps() {
  return FactionRender.sheet.parse(structuredClone(assetPublishingFaction));
}

describe('FactionSheet', () => {
  it.each([
    [undefined, 'Faction Special Karama'],
    ['karama', 'Faction Special Karama'],
    ['fate', 'Fate'],
  ] as const)('renders section label %s without changing the authored ability', (label, expected) => {
    const props = factionSheetProps();
    props.rules.fate = { ...props.rules.fate, label };

    const { container } = render(<FactionSheetPage1 {...props} />);

    expect(container.textContent).toContain(expected);
    expect(container.textContent).toContain(props.rules.fate.title);
    expect(container.textContent).toContain(props.rules.fate.text);
  });

  it.each([1])('renders starting spice %i as structured At start information', (spiceCount) => {
    const props = factionSheetProps();
    props.rules.spiceCount = spiceCount;
    props.rules.startText = 'Keep this authored instruction separate.';
    props.rules.advantages = [];

    const { container } = render(<FactionSheetPage1 {...props} />);
    const startingSpice = container.querySelector('[data-faction-starting-spice]');
    const instructions = container.querySelector('[data-faction-start-instructions]');

    expect(startingSpice?.textContent).toBe(`Starting spice: ${spiceCount}`);
    expect(instructions?.textContent).toBe('Keep this authored instruction separate.');
  });

  it.each([
    [undefined, null],
    [1, null],
    [2, 'Treachery cards: 2'],
  ] as const)(
    'names starting Treachery cards %s only when they differ from the standard one',
    (treacheryCount, expected) => {
      const props = factionSheetProps();
      props.rules.treacheryCount = treacheryCount;

      const { container } = render(<FactionSheetPage1 {...props} />);

      expect(container.querySelector('[data-faction-starting-treachery]')?.textContent ?? null).toBe(expected);
    }
  );

  it.each([
    [undefined, null],
    [4, null],
    [8, 'Hand limit: 8'],
  ] as const)('names the hand limit %s only when it differs from the standard 4', (handLimit, expected) => {
    const props = factionSheetProps();
    props.rules.handLimit = handLimit;

    const { container } = render(<FactionSheetPage1 {...props} />);

    expect(container.querySelector('[data-faction-hand-limit]')?.textContent ?? null).toBe(expected);
  });

  it('keeps setup and revival in flow while rendering their marks', () => {
    const props = factionSheetProps();
    props.rules.startText = 'Keep the first line\nflowing on the second with *bold words*.';
    props.rules.revivalText = '1 *free* revival.';

    const { container } = render(<FactionSheetPage1 {...props} />);
    const start = container.querySelector('[data-faction-start-instructions]');
    const revival = container.querySelector('[data-faction-revival]');

    expect(start?.textContent).toBe('Keep the first line flowing on the second with bold words.');
    expect(start?.querySelectorAll('p, ul, br')).toHaveLength(0);
    expect(start?.querySelector('strong')?.textContent).toBe('bold words');
    expect(revival?.textContent).toBe('Revival: 1 free revival.');
    expect(revival?.querySelectorAll('p, ul, br')).toHaveLength(0);
    expect(Array.from(revival?.querySelectorAll('strong') ?? []).map((node) => node.textContent)).toContain('free');
  });

  it('renders one compact physical-supply count for each ordinary troop type', () => {
    const props = factionSheetProps();
    props.troops = [
      {
        ...props.troops[0],
        name: 'Regular troop',
        count: 20,
      },
      {
        ...props.troops[0],
        name: 'A deliberately long ceremonial household guard troop name',
        count: 5,
      },
    ];

    const { container } = render(<FactionSheetPage2 {...props} />);
    const supplies = [...container.querySelectorAll('[data-faction-troop-supply]')];

    expect(supplies.map((supply) => supply.textContent)).toEqual(['×20', '×5']);
  });

  it('renders a reversible troop supply once for its shared physical token', () => {
    const props = factionSheetProps();
    props.troops = [
      {
        ...props.troops[0],
        name: 'Front face',
        count: 7,
        back: {
          image: props.troops[0].image,
          name: 'Back face',
          description: 'The reverse side of the same seven tokens.',
        },
      },
    ];

    const { container } = render(<FactionSheetPage2 {...props} />);
    const supplies = [...container.querySelectorAll('[data-faction-troop-supply]')];

    expect(container.textContent).toContain('Front face');
    expect(container.textContent).toContain('Back face');
    expect(supplies).toHaveLength(1);
    expect(supplies[0]?.textContent).toBe('×7');
  });
});
