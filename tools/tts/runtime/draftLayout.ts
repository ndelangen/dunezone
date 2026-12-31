type Family = {
  enabled: boolean;
  rows: readonly { id: string }[];
  page?: number;
  slot?: number;
};

type Draft<F> = {
  families: readonly F[];
  pages: readonly (readonly F[])[];
  page: number;
  matches: number;
  search: string;
};

type Target = { x: number; z: number; diameter: number };
type Crest<F> = Target & { family: F; key: string; offPage?: boolean; name?: number };
export type Plan<F> = {
  byKey: Record<string, Crest<F>>;
  targets: Target[];
  count: number;
  shown: number;
  choices: number;
  arrowX?: number;
  arrowZ?: number;
};

const width = 31.7;
const drawZ = 7.65;
const focusZ = -4.5;
const searchZ = 2.85;
const maxOffPage = 64;

function centre(index: number, count: number, columns: number, pitch: number) {
  const line = Math.floor(index / columns);
  const length = Math.min(columns, count - line * columns);
  return { x: ((index % columns) - (length - 1) / 2) * pitch, line };
}

function place<F>(plan: Plan<F>, tile: Crest<F>) {
  plan.byKey[tile.key] = tile;
  plan.targets.push(tile);
}

/* Keep every pick on this page. Start the slice of other picks 24 places earlier when possible. */
function visiblePicks<F extends Family>(picks: readonly F[], page: number) {
  if (picks.length <= maxOffPage) {
    return picks;
  }
  let offPage = 0;
  let before = 0;
  for (const family of picks) {
    if (family.page !== page) {
      offPage++;
      if (family.page !== undefined && family.page < page) {
        before++;
      }
    }
  }

  const first = Math.max(0, Math.min(offPage - maxOffPage, before - 24));
  let hidden = 0;
  return picks.filter((family) => {
    if (family.page === page) {
      return true;
    }
    hidden++;
    return hidden > first && hidden <= first + maxOffPage;
  });
}

function draw<F extends Family>(draft: Draft<F>, plan: Plan<F>) {
  const picks = draft.families.filter((family) => family.enabled);
  plan.count = picks.length;
  const visible = visiblePicks(picks, draft.page);
  const count = visible.length;
  const rows = Math.max(1, Math.ceil(count / 16));
  const columns = Math.max(1, Math.ceil(count / rows));
  const pitch = Math.min(4.32, width / columns, 5.2 / rows);
  const diameter = Math.min(3.5, pitch * 0.86);
  for (const family of visible) {
    const here = family.page === draft.page;
    const { x, line } = centre(plan.shown, count, columns, pitch);
    const z = drawZ + ((rows - 1) / 2 - line) * pitch;
    const key = here ? `crest:${family.slot}` : `pool:${family.rows[0].id}`;
    plan.shown++;
    place(plan, { family, key, x, z, diameter, offPage: !here, name: count <= 16 ? plan.shown : undefined });
  }
}

function alternatives<F extends Family>(draft: Draft<F>, plan: Plan<F>) {
  const page = draft.pages[draft.page - 1];
  const choices = page.filter((family) => !family.enabled);
  const count = choices.length;
  plan.choices = count;
  const columns = Math.max(1, Math.min(count, Math.max(10, Math.ceil(count / 4))));
  const pitch = Math.min(count <= 8 ? 5.4 : 3.27, width / columns);
  const focus = draft.search !== '' && page.length === 1;
  const maxDiameter = count <= 8 ? 3.9 : 2.78;
  const diameter = focus ? 6.24 : Math.min(maxDiameter, pitch * 0.85);
  for (let i = 0; i < count; i++) {
    const family = choices[i];
    const { x, line } = centre(i, count, columns, pitch);
    const rowZ = count <= 8 ? -1.25 : -0.5 - line * 3.26;
    const z = focus ? focusZ : rowZ;
    place(plan, { family, key: `crest:${family.slot}`, x, z, diameter });
  }
}

function plan<F extends Family>(draft: Draft<F>) {
  const layout: Plan<F> = { byKey: {}, targets: [], count: 0, shown: 0, choices: 0 };
  draw(draft, layout);
  alternatives(draft, layout);
  const variants = draft.search !== '' && draft.matches === 1 && draft.pages[0][0].rows.length > 1;
  if (variants || draft.pages.length > 1) {
    layout.arrowX = variants ? 5 : 16.25;
    layout.arrowZ = variants ? focusZ : searchZ;
    for (const side of [-1, 1]) {
      layout.targets.push({ x: side * layout.arrowX, z: layout.arrowZ, diameter: 1.75 });
    }
  }
  return layout;
}

function clearOfResults(piece: GObject, layout: Plan<Family>) {
  const position = piece.getPosition();
  const radius = piece.getScale().x;
  for (const tile of layout.targets) {
    if ((tile.x - position.x) ** 2 + (tile.z - position.z) ** 2 < (radius + tile.diameter / 2 + 0.1) ** 2) {
      return false;
    }
  }
  return true;
}

export function createDraftLayout(tint: (this: void, hex: string) => ColorInput) {
  /* Draw the magnifying glass beneath the editable text so it stays sharp at any zoom. */
  function field(piece: GObject, search: string) {
    const ink = tint('#19202A');
    const lens: VectorTuple[] = [];
    for (let i = 0; i <= 24; i++) {
      const angle = (i * Math.PI) / 12;
      lens.push([-4 + 0.21 * Math.cos(angle), 1.205, 0.05 + 0.21 * Math.sin(angle)]);
    }
    piece.setVectorLines([
      {
        points: [
          [-4.2, 1.18, 0],
          [4.2, 1.18, 0],
        ] satisfies VectorTuple[],
        thickness: 1.2,
        color: tint('#FAF9F5'),
      },
      { points: lens, color: ink, thickness: 0.074 },
      {
        points: [
          [-3.86, 1.21, -0.09],
          [-3.66, 1.21, -0.29],
        ] satisfies VectorTuple[],
        color: ink,
        thickness: 0.084,
      },
    ]);
    piece.interactable = true;
    piece.createInput({
      input_function: 'searchFactions',
      function_owner: Global,
      label: 'Search all factions',
      value: search,
      position: [0.1, 1.22, -0.1] satisfies VectorTuple,
      rotation: [0, 180, 0] satisfies VectorTuple,
      scale: [2.15, 2.15, 2.15] satisfies VectorTuple,
      alignment: Alignment.Center,
      width: 1570,
      height: 222,
      font_size: 155,
      validation: Validation.None,
      tab: TabAction.None,
      color: [1, 1, 1, 0] satisfies ColorTuple,
      font_color: ink,
      tooltip: 'Search every faction and variant. Clear to return.',
    });
  }

  return {
    focusZ,
    searchZ,
    drawZ,
    pageSize: 52,
    sideX: 21.85,
    sideZ: -1.6,
    sheetScale: 3,
    searchX: -4.25,
    switchX: 5.15,
    controlY: 0.53,
    plan,
    clearOfResults,
    field,
  };
}
