import type { StarterSettings } from '../starterSettings';

type Letters = StarterSettings['bidLetters'];
export type BidKind = keyof Letters;
type Marks = Letters[BidKind];
type Mark = Marks[string];
type Services = {
  letters: Letters;
  url: (this: void, path: string) => string;
};

function measure(set: Marks, value: string, kind: BidKind) {
  const run: { mark: Mark; centre: number }[] = [];
  let advance = 0;
  const labels = kind === 'action' ? [value] : value.toUpperCase().split('');
  for (const label of labels) {
    if (label === ' ' && kind !== 'action') {
      advance += 0.33;
    } else {
      const mark = set[label];
      if (!mark) {
        return undefined;
      }
      run.push({ mark, centre: advance + mark.ratio / 2 });
      advance = advance + mark.ratio + 0.08;
    }
  }
  if (run.length > 0) {
    return { run, advance: advance - 0.08 };
  }
  return undefined;
}

export function createBidType({ letters, url }: Services) {
  function assets(crests: CustomAsset[], sets = Object.values(letters)) {
    const result = crests.slice();
    for (const set of sets) {
      for (const { image } of Object.values(set)) {
        result.push({ name: `dzBid${image}`, url: url(`/obj/bidtype/${image}.png`) });
      }
    }
    return result;
  }

  function tray(crests: CustomAsset[]) {
    const result = assets(crests, [letters.price, { History: letters.action.History }]);
    result.push({ name: 'bidCounts', url: url('/obj/wells/counts.png') });
    return result;
  }

  /* Native labels handle clicks. Leave the entire label visible if one glyph is missing. */
  function print(
    xml: string[],
    x: number,
    y: number,
    width: number,
    size: number,
    color: string,
    value: string,
    kind: BidKind,
    depth = -1018
  ) {
    const set = letters[kind];
    const layout = set && measure(set, value, kind);
    if (!layout) {
      return false;
    }
    const { run, advance } = layout;
    const height = Math.min(size * (kind === 'title' ? 0.9 : 0.75), width / advance);
    for (const { mark, centre } of run) {
      const left = x + (centre - advance / 2) * height;
      xml.push(
        `<Image image="dzBid${mark.image}" position="${left.toFixed(2)} ${y.toFixed(2)} ${depth}" width="${(mark.ratio * height).toFixed(2)}" height="${height.toFixed(2)}" color="${color}" raycastTarget="false"/>`
      );
    }
    return true;
  }
  return { assets, tray, print };
}
