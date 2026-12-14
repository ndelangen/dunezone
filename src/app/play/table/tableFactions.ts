import { snapshotFactionLabels } from '@shared/play/factionLabels';
import { rosterSeat, SPECTATOR_SEAT } from '@shared/play/schema';
import { GUEST_USER_ID } from '@shared/play/seatPass';

import type { TableProjection } from '../../db/tabletop/TableSession';
import { factionToken } from '../seats/FactionTokenFace';

/** Whether the viewer watches the table rather than holding a seat at it. */
export function isSpectator(table: TableProjection): boolean {
  return table.viewer.viewerSeat === SPECTATOR_SEAT;
}

/** Whether the viewer watches signed out: they read the table as any spectator does, and need an account for anything more (Norbert, 2026-12-14). */
export function isGuest(table: TableProjection): boolean {
  return table.viewer.userId === GUEST_USER_ID;
}

/** Whether the viewer is offered table actions: a seated viewer at the live table. A past table takes none, so none are offered, not even greyed. */
export function offersActions(table: TableProjection): boolean {
  return !isSpectator(table) && !table.playback;
}

/** The faction a seat carries, if it carries one. */
export function seatFaction(table: TableProjection, seat: string): string | undefined {
  return rosterSeat(table.snapshot.roster, seat)?.faction?.id;
}

/** The faction the viewer's seat carries, if it carries one. */
export function viewerFaction(table: TableProjection): string | undefined {
  return seatFaction(table, table.viewer.viewerSeat);
}

/** The faction the viewer acts for at the live table; none while a past table shows. */
export function actingFaction(table: TableProjection): string | undefined {
  return table.playback ? undefined : viewerFaction(table);
}

/** A faction's name at this table, or its id when the table has no label for it. */
export function factionName(table: TableProjection, id: string): string {
  return snapshotFactionLabels(table.snapshot)[id] ?? id;
}

/** The table's factions as select options. */
export function factionOptions(table: TableProjection) {
  const names = snapshotFactionLabels(table.snapshot);
  return Object.entries(names).map(([value, label]) => ({ value, label, token: factionToken(table, value, names) }));
}

/** Whether a stage plays like a game in play: a hosted game in play, or the fixture, which has no stage. */
export function stageInPlay(stage: string | undefined): boolean {
  return stage === undefined || stage === 'play';
}
