import type { Files } from './files';
import { meshGroup } from './meshPaths';
import type { createPieces } from './pieces';
import type { Draft, Faction } from './predictionState';
import * as prompt from './prompt';

// The printed face is 900 × 1263. Keep the six-pixel outline in the sprite padding.
const advances = [86, 35, 65, 79, 78, 73, 80, 68, 83, 74];

function turnImages(turn: number, scale: number) {
  const text = String(turn)
    .split('')
    .filter((digit) => digit >= '0' && digit <= '9');
  const widths = text.map((digit) => advances[Number(digit)] + 6);
  const width = widths.reduce((total, size) => total + size, 0);
  const fit = Math.min(1, 420 / width);
  const size = (170 * fit * scale).toFixed(2);
  let x = -width / 2;
  const images: string[] = [];
  for (let i = 0; i < text.length; i++) {
    const centre = ((x + widths[i] / 2) * fit * scale).toFixed(2);
    images.push(
      `<Image image="digit${text[i]}" position="${centre} ${(25 * scale).toFixed(2)} 0" width="${size}" height="${size}" raycastTarget="false"/>`
    );
    x += widths[i];
  }
  return images.join('');
}

function face(row: Draft, scale: number, printed = false) {
  const art =
    !printed && row.front
      ? `<Image image="predictionBase" width="${Math.trunc(900 * scale)}" height="${Math.trunc(1263 * scale)}" raycastTarget="false"/>`
      : '';
  if (row.choice === undefined) {
    return art;
  }
  const size = (260 * scale).toFixed(2);
  return (
    art +
    `<Image image="mark${row.choice}" position="0 ${(220 * scale).toFixed(2)} 0" width="${size}" height="${size}" raycastTarget="false"/>` +
    turnImages(row.turn, scale)
  );
}

function name(faction: Faction) {
  return faction.name
    .split(' / ')[0]
    .split('&')
    .join('&amp;')
    .split('<')
    .join('&lt;')
    .split('>')
    .join('&gt;')
    .split('"')
    .join('&quot;');
}

export function panel(roster: Faction[], row: Draft, prefix: string) {
  const cols = roster.length <= 6 ? 3 : 4;
  const rows = Math.ceil(roster.length / cols);
  const pitch = rows > 3 ? 46 : 56;
  const height = Math.max(340, 224 + rows * pitch);
  const buttons = roster.map((faction, i) => {
    const line = Math.floor(i / cols);
    const length = Math.min(cols, roster.length - line * cols);
    const x = ((i % cols) - (length - 1) / 2) * (cols === 3 ? 70 : 56);
    const y = 52 + ((rows - 1) / 2 - line) * pitch;
    const size = pitch - (row.choice === i + 1 ? 0 : 7);
    const color = row.choice !== undefined && row.choice !== i + 1 ? '#A59989' : '#FFFFFF';
    return `        <Button id="${prefix}pick${i + 1}" onClick="choosePrediction" position="${x} ${y} 0" width="${size}" height="${size}"
            image="token${i + 1}" type="Simple" colors="${color}|#FFFFFF|#DBBB87|#746B59" tooltip="${name(faction)}"/>`;
  });
  const label = row.choice === undefined ? 'Choose a faction' : name(roster[row.choice - 1]);
  return `<Panel id="predictionPad" visibility="${row.owner}" width="516" height="${height}" color="#B99157" raycastTarget="true">
    <Panel width="512" height="${height - 4}" color="#211C18">
        <Panel position="-132 0 0" width="204" height="286" raycastTarget="false">${face(row, 204 / 900)}</Panel>
        <Panel position="114 0 0" width="232" height="${height - 4}">
            <Panel position="0 ${height / 2 - 39} 0" width="232" height="1" color="#9B7849" raycastTarget="false"/>
            <Panel position="0 ${height / 2 - 39} 0" width="186" height="34" color="#211C18">
                <Text width="184" height="34" fontSize="22" fontStyle="Bold" color="#F6CF8D">Winning faction</Text>
            </Panel>
            ${buttons.join('')}
            <Text position="0 ${151 - height / 2} 0" width="232" height="30" fontSize="18" resizeTextForBestFit="true"
                resizeTextMinSize="10" resizeTextMaxSize="18" color="#FFF0C9">${label}</Text>
            <Panel position="0 ${99 - height / 2} 0" width="232" height="54" color="#161412">
                <Button id="${prefix}minus" onClick="choosePrediction" position="-89 0 0" width="44" height="44"
                    colors="#49392C|#725434|#322720|#332923" textColor="#FFE1A8" fontSize="29">−</Button>
                <Text width="136" height="52" fontSize="24" fontStyle="Bold" color="#FFF0C9">Turn ${row.turn}</Text>
                <Button id="${prefix}plus" onClick="choosePrediction" position="89 0 0" width="44" height="44"
                    colors="#49392C|#725434|#322720|#332923" textColor="#FFE1A8" fontSize="29">+</Button>
            </Panel>
            <Button id="${prefix}confirm" onClick="choosePrediction" position="0 ${46 - height / 2} 0" width="232" height="46"
                interactable="${row.choice !== undefined}" colors="#EDBF73|#FFE3A6|#C69753|#8A7562" textColor="#241A11" fontSize="21" fontStyle="Bold">Lock prediction</Button>
        </Panel>
    </Panel>
</Panel>`;
}

type Services = { files: Pick<Files, 'url'>; pieces: Pick<ReturnType<typeof createPieces>, 'rounded' | 'printUrl'> };

export function createPredictionView({ files, pieces }: Services) {
  function ink(name: string) {
    return files.url('/obj/prediction/' + name + '.png');
  }

  // Fetch every answer's artwork so a request never discloses the choice.
  function assets(roster: Faction[], row: Draft) {
    const list: CustomAsset[] = [];
    if (row.front) {
      list.push({ name: 'predictionBase', url: pieces.rounded(pieces.printUrl(row.front)) });
    }
    for (let i = 0; i < roster.length; i++) {
      const faction = roster[i];
      const url = pieces.rounded(pieces.printUrl(faction.token));
      const path = faction.emblemObj ?? '';
      const group = meshGroup(path);
      const mark =
        group === 'emblem' || group === 'generic' ? ink(group + '-' + path.slice(`/obj/${group}/`.length, -4)) : url;
      list.push({ name: 'token' + (i + 1), url }, { name: 'mark' + (i + 1), url: mark });
    }
    for (let i = 0; i <= 9; i++) {
      list.push({ name: 'digit' + i, url: ink('digit-' + i) });
    }
    return list;
  }

  // TTS projects the card UI onto opposite sides of its local Z axis.
  function peek(card: GObject, roster: Faction[], row: Draft) {
    card.UI.setXml(
      `<Panel visibility="${row.owner}" position="0 0 22" rotation="0 180 180" width="218" height="306" raycastTarget="false">
    ${face(row, 218 / 900)}
</Panel>`,
      assets(roster, row)
    );
  }

  function print(card: GObject, roster: Faction[], row: Draft) {
    card.UI.setXml(
      `<Panel position="0 0 -22" rotation="0 0 180" width="218" height="306" raycastTarget="false">${face(row, 218 / 900, true)}</Panel>`,
      assets(roster, row)
    );
  }

  function show(roster: Faction[], row: Draft, prefix: string, first: boolean) {
    prompt.mount(panel(roster, row, prefix), first && ['predictionPad'], first && assets(roster, row));
  }

  return { peek, print, show };
}
