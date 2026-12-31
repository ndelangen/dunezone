import { createAlliance } from './alliance';
import { createBattleSpice } from './battleSpice';
import type { BankSettings } from './paymentCases';
import { createPayments } from './payments';
import { createPlan } from './plan';
import { createPlanPieces } from './planPieces';
import { createReadout } from './readout';
import { createRevealFan } from './revealFan';
import { createRevealSpace } from './revealSpace';
import { createStations } from './tableKit';
import type { createTableKit } from './tableKit';
import { createTanks } from './tanks';
import { createWheel } from './wheel';

export function createTableStations(
  kit: ReturnType<typeof createTableKit>,
  options: BankSettings & { ringTop: number; crestTurnSeconds: number }
) {
  const {
    pieces,
    table,
    seats,
    forces,
    files,
    seating: { occupant },
    vats,
  } = kit;
  const payments = createPayments(kit, options);
  const alliance = createAlliance(kit, options.ringTop);
  const readout = createReadout(forces);
  const plan = createPlan(kit);
  const equipment = createStations(kit, plan, alliance, payments);
  const { leaders } = equipment;
  const space = createRevealSpace(() => table.publicRadius(seats().length));
  const fan = createRevealFan({ tint: pieces.tint, seats });
  const planPieces = createPlanPieces({ pieces, table, plan, leaders, fan });
  const spice = createBattleSpice(kit, planPieces);
  const wheel = createWheel({
    pieces,
    table,
    seats,
    files,
    forces,
    occupant,
    plan,
    planPieces,
    readout,
    spice,
    payments,
    fan,
    space,
    crestTurnSeconds: options.crestTurnSeconds,
  });
  const tanks = createTanks({ seats, table, pieces, vats, leaders, occupant, planPieces });
  return { payments, alliance, readout, plan, equipment, space, fan, planPieces, spice, wheel, tanks };
}
