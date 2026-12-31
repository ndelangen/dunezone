import { bidHint } from './bidPanel';
import type { Station as BidStation } from './bidRound';
import type { BidKind, createBidType } from './bidType';

export type BidRow = { seat: number; name: string };
export type CountPlay = { count: number; storm: number; tanks?: BidRow[] };
type Token = Pick<GObject, 'getData'>;
export type Station = BidStation<Token>;
export type Stations = Record<string, Station>;
export type Faces = Partial<Record<number, string>>;
export type Display = Pick<GObject, 'isDestroyed'> & { UI: Pick<GObject['UI'], 'setXml'> };
type Services = {
  api: string;
  type: ReturnType<typeof createBidType>;
  pieces: {
    tileFront: (this: void, data: GObjectData) => string | undefined;
    jpgPath: (this: void, url: string) => LuaMultiReturn<[string, string]>;
    rounded: (this: void, url: string) => string;
  };
  inOrder: (this: void, play: CountPlay) => BidRow[];
};

const letters = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

function tokenPath(path: string, root: string) {
  if (!path.startsWith(root) || !path.endsWith('/token.jpg')) {
    return false;
  }
  const id = path.slice(root.length, -'/token.jpg'.length);
  for (let i = 0; i < id.length; i++) {
    if (!letters.includes(id[i]) && id[i] !== '_' && id[i] !== '-') {
      return false;
    }
  }
  return id !== '';
}

function initials(name: string) {
  let text = '';
  for (let i = 0; i < name.length && text.length < 2; i++) {
    if (letters.includes(name[i])) {
      text += name[i];
    }
  }
  return text.toUpperCase();
}

/* The reserve tray owns this XML. The hand counts fit in the card space to its right. */
const centre = 233;
function grid(count: number) {
  let columns = 1;
  let diameter = 0;
  for (let n = 1; n <= count; n++) {
    const fit = Math.min(184 / n / 1.8, (212 / Math.ceil(count / n)) * 0.86);
    if (fit > diameter) {
      columns = n;
      diameter = fit;
    }
  }
  const lines = Math.ceil(count / columns);
  return { columns, lines, diameter: Math.floor(diameter), pitch: Math.min(212 / lines, diameter * 1.4) };
}

function tooltip(row: BidRow, station: Station & { held: number }) {
  const count = station.limit !== undefined ? `${station.held}/${station.limit}` : String(station.held);
  const status = station.full ? '   Full' : station.down ? '   Sitting out' : '';
  return `raycastTarget="true" tooltip="${bidHint(row.name)}   ${count}${status}" tooltipPosition="Above" tooltipBorderColor="#B99157" tooltipBackgroundColor="#211C18" tooltipTextColor="#FFE1A8"`;
}

type Catalogue = [CustomAsset[], Faces, string];

export function createBidCounts({ api, pieces, type, inOrder }: Services) {
  let crests: Partial<Record<string, { token: Token; url?: string }>> = {};
  let previous: Display | undefined;
  let catalogue: string | undefined;
  let markup: string | undefined;

  /* TTS serializes the whole token for getData. A replacement can keep the same seat and GUID. */
  function front(seat: string, token?: Token) {
    if (!token) {
      delete crests[seat];
      return;
    }
    let entry = crests[seat];
    if (entry?.token !== token) {
      const url = pieces.tileFront(token.getData());
      entry = { token };
      if (url) {
        const [path] = pieces.jpgPath(url);
        if (tokenPath(path, `${api}images/faction-tokens/`)) {
          entry.url = pieces.rounded(url);
        }
      }
      crests[seat] = entry;
    }
    return entry.url;
  }

  /* Even when a player sits out, the dial and hand counts show the front. */
  function assets(stations: Stations): LuaMultiReturn<Catalogue> {
    const images: CustomAsset[] = [];
    const faces: Faces = {};
    for (const [seat, station] of Object.entries(stations)) {
      const url = front(seat, station.faction);
      if (url) {
        const name = `bidCrest${seat}`;
        images.push({ name, url });
        faces[Number(seat)] = name;
      }
    }
    images.sort((a, b) => (a.name < b.name ? -1 : 1));
    const key = images.map(({ name, url }) => `${name}=${url}`).join('\n');
    return $multi(images, faces, key);
  }

  function render(play: CountPlay, stations: Stations, faces: Faces) {
    const rows = inOrder(play);
    const { columns, lines, diameter, pitch } = grid(rows.length);
    const xml = [
      `<Image image="bidCounts" position="${centre} 0 -105" width="224" height="310" color="#E5D9CC" raycastTarget="false"/>`,
    ];

    function text(
      id: string,
      value: string,
      x: number,
      y: number,
      width: number,
      height: number,
      size: number,
      color: string,
      action: string,
      kind?: BidKind
    ) {
      const ink = kind && type.print(xml, x, y, width, size, color, value, kind, -110) ? color + '00' : color;
      xml.push(
        `<Text id="${id}" position="${x.toFixed(2)} ${y.toFixed(2)} -109" width="${width}" height="${height}" fontSize="${Math.floor(size)}" fontStyle="Bold" alignment="MiddleCenter" color="${ink}" ${action}>${value}</Text>`
      );
    }

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const station = stations[String(row.seat)];
      if (station?.held === undefined) {
        return '';
      }
      const dim = station.down || station.full;
      const line = Math.floor(i / columns);
      const cells = Math.min(columns, rows.length - line * columns);
      const x = centre + ((i % columns) - (cells - 1) / 2) * diameter * 1.8;
      const y = 27 + ((lines - 1) / 2 - line) * pitch;
      const crest = x - diameter * 0.31;
      const number = x + diameter * 0.54;
      const ink = dim ? '#B5A68C' : '#FFF3D5';
      const face = faces[row.seat];
      const hint = tooltip(row, station);
      if (face) {
        xml.push(
          `<Image image="${face}" position="${crest.toFixed(2)} ${y.toFixed(2)} -109" width="${diameter}" height="${diameter}" color="${dim ? '#B0B0B0AA' : '#FFFFFF'}" ${hint}/>`
        );
      } else {
        text(`bidMark${row.seat}`, initials(row.name), crest, y, diameter, diameter, diameter * 0.48, ink, hint);
      }
      text(
        `bidHeld${row.seat}`,
        String(station.held),
        number,
        y,
        Math.floor(diameter * 0.59),
        diameter,
        diameter * 0.86,
        ink,
        hint,
        'price'
      );
      if (station.full) {
        xml.push(
          `<Panel id="bidFull${row.seat}" position="${number.toFixed(2)} ${(y - diameter * 0.45).toFixed(2)} -109" width="${Math.floor(diameter * 0.54)}" height="${Math.floor(Math.max(2, diameter * 0.065))}" color="#DBA965" raycastTarget="false"/>`
        );
      }
    }
    text(
      'bidHistoryOpen',
      'History',
      centre,
      -113,
      184,
      52,
      29,
      '#FFD285',
      'raycastTarget="true" onClick="Global/bidHistory"',
      'action'
    );
    return xml.join('');
  }

  function update(
    anchor: Display,
    play: CountPlay,
    stations: Stations | false | undefined,
    hideCounts: boolean,
    images?: CustomAsset[],
    faces?: Faces,
    key?: string
  ) {
    if (anchor !== previous) {
      previous = anchor;
      catalogue = undefined;
      markup = undefined;
    }
    if (!stations || !play.tanks || play.tanks.length === 0 || hideCounts || !images || !faces) {
      if (markup !== '') {
        anchor.UI.setXml('');
      }
      markup = '';
      return;
    }
    const xml = render(play, stations, faces);
    if (catalogue !== key) {
      anchor.UI.setXml(xml, type.tray(images));
    } else if (xml !== markup) {
      anchor.UI.setXml(xml);
    }
    catalogue = key;
    markup = xml;
  }

  function show(
    anchor: Display | undefined,
    play: CountPlay,
    stations?: Stations | false,
    hideCounts = false
  ): LuaMultiReturn<Catalogue | [undefined, undefined, undefined]> {
    if (!stations) {
      crests = {};
      if (anchor && !anchor.isDestroyed()) {
        update(anchor, play, stations, hideCounts);
      }
      return $multi(undefined, undefined, undefined);
    }
    const [images, faces, key] = assets(stations);
    if (anchor && !anchor.isDestroyed()) {
      update(anchor, play, stations, hideCounts, images, faces, key);
    }
    return $multi(images, faces, key);
  }

  return { inOrder, assets, show };
}
