import type { TablePiece } from '@shared/play/model';
import { publicPieceLabel } from '@shared/play/peeking';
import { item, piece } from '@shared/play/setupSupply';
import { discoveryPiles, hideableBoxTokens } from '@shared/play/tokenDraw';
import type { HideableShelf } from '@shared/play/tokenDraw';
import type { Decorator } from '@storybook/tanstack-react';
import { DarkSchemeIsland, darkSchemeIslandAttributes } from '@ui/surface/DarkSchemeIsland';
import type { CSSProperties } from 'react';
import { fn } from 'storybook/test';

import { cardBack, factions } from '../../../routes/_app/play/product.stories.fixture';
import compass from '../../compass/CompassControls.module.css';
import { PanelFrame } from '../../compass/PanelFrame';
import '../../table/dune-play.css';
import type { CompassPanel } from '../../compass/panels';
import { PANEL_INFO } from '../panelInfo';
import { discoveryTokenPieces } from './discoveryTokens.stories.fixture';
import { AddToBox } from './InventoryParts';
import { inventoryRows } from './inventoryRows';
import { dreamrulesTechTokenPieces } from './techTokens.stories.fixture';
import { discoveryDrawHelp, discoveryDrawLabel, drawHelp, shelfHide } from './useSharedInventory';
import type { SharedInventoryViewProps } from './useSharedInventory';

const href = (path: string) => new URL(path, location.origin).href;

/* A Treachery deck someone added from the catalogue, face down, made of the production Treachery faces. */
function treacheryDeck(): TablePiece {
  return {
    ...piece('shared-treachery', 'Treachery deck', 'shared', '#3f3a35', 'card', 'deck:treachery'),
    inventory: 'shared',
    items: ['snooper', 'crysknife', 'chaumas', 'shield', 'cheap-hero'].map((file, index) =>
      item(
        `shared-treachery-${index}`,
        file,
        href(`/play-fixtures/dreamrules/${file}.jpg`),
        cardBack(),
        'card-treachery',
        false,
        'Treachery'
      )
    ),
  };
}

/* Three faction tokens of each of the last three captured factions, as the catalogue adds them. */
function factionTokens(): TablePiece[] {
  return factions.slice(3).map(({ slug, data, token }) => {
    const face = href(token);
    return {
      ...piece(`shared-${slug}`, `${data.name} tokens`, 'shared', data.themeColor, 'force', `token:${slug}`),
      inventory: 'shared',
      items: [0, 1, 2].map((index) =>
        item(`shared-${slug}-${index}`, `${data.name} token`, face, face, 'token-disc', true)
      ),
    };
  });
}

/** The spy every shelf's Hide calls, with the shelf and whether it hides. */
export const hideShelf = fn();

/**
 * What the panel is shown: a Treachery deck, faction tokens and the seven Dreamrules tech tokens in the game box, with the catalogue closed.
 * Every action is a spy.
 */
export function inventoryArgs(): SharedInventoryViewProps {
  const pieces = [treacheryDeck(), ...factionTokens(), ...dreamrulesTechTokenPieces()];
  return {
    inventory: {
      rows: inventoryRows(pieces),
      observing: false,
      movable: () => true,
      carry: fn(),
      draw: { left: 7, enabled: true, help: drawHelp(7), run: fn() },
      discoveryDraws: [],
      hide: (row) => shelfHide(row, true, hideShelf),
      traitors: null,
      catalogue: {
        enabled: true,
        shelf: null,
        toggleShelf: fn(),
        picker: { shelf: null, types: [], selection: null, requestId: null },
        select: fn(),
      },
    },
    picker: null,
  };
}

/** The game box with its traitor deck actions, spied; a reason greys out the deal. */
export function traitorArgs(dealBlocked?: string): SharedInventoryViewProps {
  const args = inventoryArgs();
  return {
    ...args,
    inventory: {
      ...args.inventory,
      traitors: { gather: { run: fn() }, collect: { run: fn() }, deal: { run: fn(), disabledReason: dealBlocked } },
    },
  };
}

/* A token turned face down, named as the room names it to every player. */
function turnedOver(token: TablePiece): TablePiece {
  const faceDown = { ...token, items: token.items.map((entry) => ({ ...entry, faceUp: false })) };
  return { ...faceDown, label: publicPieceLabel(faceDown) };
}

/**
 * The same game box with the ruleset's Discovery tokens: their own shelf draws one at random from each pile.
 * Each draw is a spy.
 */
export function discoveryArgs(faceDown: readonly string[] = []): SharedInventoryViewProps {
  const args = inventoryArgs();
  /* A token returned face down keeps its face hidden: it goes by the label every player sees, as the room shows it. */
  const discovery = discoveryTokenPieces().map((token) => (faceDown.includes(token.id) ? turnedOver(token) : token));
  const pieces = [...args.inventory.rows.flatMap((row) => row.pieces), ...discovery];
  const groups = discoveryPiles(pieces);
  return {
    ...args,
    inventory: {
      ...args.inventory,
      rows: inventoryRows(pieces),
      discoveryDraws: groups.map(({ back, count }, index) => ({
        back,
        label: discoveryDrawLabel(index, groups.length),
        enabled: true,
        help: discoveryDrawHelp(count),
        run: fn(),
      })),
    },
  };
}

/**
 * The game box after a shelf's Hide, as the room shows it to every player: the tech tokens, or the Discovery tokens, face down, each alone, named by no face.
 * The tokens' faces are left out, as the room leaves them out of a face-down token.
 */
export function hiddenArgs(type: HideableShelf): SharedInventoryViewProps {
  const args = discoveryArgs();
  const pieces = args.inventory.rows.flatMap((row) => row.pieces);
  /* What the room's Hide covers. */
  const covered = new Set(hideableBoxTokens(pieces, type));
  const shown = pieces.map((token, index) => {
    if (!covered.has(token)) {
      return token;
    }
    const hidden = {
      ...token,
      id: `boxed-${index}`,
      items: token.items.map((entry) => {
        const { back, size, type: assetType, discovery } = entry.artwork!;
        return {
          ...entry,
          faceUp: false,
          artwork: { back, type: assetType!, ...(size ? { size } : {}), ...(discovery ? { discovery } : {}) },
        };
      }),
    };
    return { ...hidden, label: publicPieceLabel(hidden) };
  });
  return { ...args, inventory: { ...args.inventory, rows: inventoryRows(shown) } };
}

/** The spy the direct load story's Add calls. */
export const addToBox = fn();

/**
 * The game box with the Disc tokens shelf's catalogue open and an asset the table has checked: its Add is on, and adds at once.
 * The catalogue's own search is left out, since it reads the catalogue;
 * the page story Catalogue shows it.
 */
export function directLoadArgs(): SharedInventoryViewProps {
  const args = inventoryArgs();
  const shelf = 'token-disc';
  return {
    inventory: {
      ...args.inventory,
      catalogue: {
        ...args.inventory.catalogue!,
        shelf,
        picker: {
          shelf,
          types: ['token-disc'],
          selection: { type: 'token-disc', slug: 'recovery' },
          requestId: 'story',
        },
      },
    },
    picker: <AddToBox status="Recovery token: 1 item ready to add" onAdd={addToBox} />,
  };
}

/**
 * The game box with the Discovery tokens shelf's catalogue open on the bundles, and a Discovery bundle the table has checked: its Add puts the bundle's disc tokens on the shelf as Discovery tokens.
 */
export function discoveryLoadArgs(): SharedInventoryViewProps {
  const args = inventoryArgs();
  const shelf = 'discovery';
  return {
    inventory: {
      ...args.inventory,
      catalogue: {
        ...args.inventory.catalogue!,
        shelf,
        picker: {
          shelf,
          types: ['bundle'],
          selection: { type: 'bundle', slug: 'discovery-tokens' },
          requestId: 'story',
        },
      },
    },
    picker: <AddToBox status="Discovery tokens: 12 items ready to add" onAdd={addToBox} />,
  };
}

/* The panel as HostedTable lists it, with its title and (?). */
const INVENTORY_PANEL: Omit<CompassPanel, 'content'> = { ...PANEL_INFO.inventory, group: 'Table', layout: 'stack' };

/*
 * The panel alone, in its panel's real frame, title and (?), as a pinned slot shows it:
 * inside the play shell and the compass, whose styles give the panel its glass, edge and corners and the pieces their sand.
 * The shell's ground is left out, so only the panel sits on the canvas.
 */
export const inPanel: Decorator = (Story) => (
  <DarkSchemeIsland>
    <div
      className="dune-play-shell"
      {...darkSchemeIslandAttributes}
      style={{ width: '46rem', height: '52rem', background: 'transparent' }}
    >
      <div className={compass.root} style={{ '--slot-width': '44rem' } as CSSProperties}>
        <PanelFrame
          entry={{ ...INVENTORY_PANEL, content: <Story /> }}
          where="left"
          inert={false}
          style={{ height: '50rem' }}
          onSeat={() => undefined}
          onFaction={() => undefined}
          actions={null}
        />
      </div>
    </div>
  </DarkSchemeIsland>
);
