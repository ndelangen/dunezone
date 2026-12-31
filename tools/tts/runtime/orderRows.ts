import { asciiWords, stripMarkup } from './label';

type Named = { name: string };
type Art = { token?: string; color?: string };
type Kit = {
  seat: number;
  variant: Named & Art & { id?: string; slug?: string; variantName?: string };
  definition: {
    token?: string;
    data: {
      themeColor?: string;
      troops?: { vector?: unknown }[];
      rules: { startText?: string };
    };
  };
};
type Families = Partial<Record<string, { family: { rows: Named[] } }>>;
export type Row = Named &
  Art & {
    seat: number;
    id?: string;
    variantName?: string;
    fremen?: boolean;
    fremenTroop?: string;
    startText?: string;
  };

function fremen(name: string) {
  const normalized = (name ?? '').trim().toLowerCase();
  return normalized === 'fremen' || normalized === 'the fremen';
}

function troopPath(path: unknown) {
  const prefix = '/obj/troop/';
  if (typeof path !== 'string' || !path.startsWith(prefix) || !path.endsWith('.obj')) {
    return;
  }
  const name = path.slice(prefix.length, -4);
  const allowed = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-';
  for (let i = 0; i < name.length; i++) {
    if (!allowed.includes(name[i])) {
      return;
    }
  }
  if (name.length > 0) {
    return path;
  }
}

export function prepare(kits: Kit[], lookup?: Families): Row[] {
  return kits.map(({ seat, variant, definition }) => {
    const { data } = definition;
    const family = variant.slug === undefined ? undefined : lookup?.[variant.slug]?.family;
    const isFremen = fremen(variant.name) || family?.rows.some((row) => fremen(row.name));
    return {
      seat,
      id: variant.id,
      name: variant.name,
      variantName: variant.variantName,
      fremen: isFremen || undefined,
      fremenTroop: isFremen ? troopPath(data.troops?.[0]?.vector) : undefined,
      color: data.themeColor ?? variant.color,
      token: definition.token ?? variant.token,
      startText: stripMarkup(data.rules.startText ?? ''),
    };
  });
}

export function revivalRows({ order = [], suddenDeath }: { order?: Row[]; suddenDeath?: boolean }) {
  /* Older saves identify the faction by name, separately from its edition. */
  return suddenDeath ? order.filter((row) => row.fremen || fremen(row.name)) : order;
}

function words(text: string) {
  const name = asciiWords(text.split('’').join('').split("'").join(''));
  return ' ' + name + ' ';
}

/* Match whole territory names. Imperial Basin claims both words before we look for Basin alone. */
export function territories(text: string, labels: Named[]) {
  let source = words(text);
  const names = labels
    .map(({ name }, i) => ({ name: words(name), index: i + 1 }))
    .filter(({ name }) => name.length > 2)
    .sort((a, b) => b.name.length - a.name.length);
  const targets: Record<string, boolean> = {};
  for (const { name, index } of names) {
    let at = source.indexOf(name);
    while (at >= 0) {
      targets['dz:terrain:' + index] = true;
      source = source.slice(0, at) + ' | ' + source.slice(at + name.length);
      at = source.indexOf(name, at + 2);
    }
  }
  return targets;
}
