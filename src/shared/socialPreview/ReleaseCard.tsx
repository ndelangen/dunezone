import type { Change, ChangeKind, Release } from '../changelog/releases';
import {
  at,
  Brand,
  CARD_HEIGHT,
  CARD_WIDTH,
  CardGround,
  GOLD,
  GROUND_DEEP,
  INK,
  InsetFrame,
  MUTED,
  titleText,
} from './cardKit';
import type { CardBackdrop } from './cardKit';

/*
 * The changelog page's link preview: the newest release, drawn per release by the publisher worker with Satori,
 * so it keeps to what cardKit.tsx allows. Five looks for review; the one Norbert picks stays.
 */

const URL = 'dune.zone/changelog';
const KIND_LABEL: Record<ChangeKind, string> = { new: 'New', improved: 'Improved', fixed: 'Fixed' };
const KIND_ORDER: ChangeKind[] = ['new', 'improved', 'fixed'];

/** "Dec 9, 2026", in the page's own date style. */
export function releaseDate(date: string) {
  return new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`)
  );
}

/** The lines a card has room for: new things first, then improvements, then fixes, each in the order the release lists them. */
export function headlineChanges(release: Release, count: number): Change[] {
  return KIND_ORDER.flatMap((kind) => release.changes.filter((change) => change.kind === kind)).slice(0, count);
}

function kindCounts(release: Release) {
  return KIND_ORDER.map((kind) => ({
    kind,
    count: release.changes.filter((change) => change.kind === kind).length,
  })).filter(({ count }) => count > 0);
}

function moreLine(release: Release, shown: number) {
  const more = release.changes.length - shown;
  return more > 0 ? `+ ${more} more` : '';
}

/** A release headline steps down in size as it grows, as a game's name does on an invite. */
function headlineSize(title: string, [small, medium, large]: readonly [number, number, number]) {
  if (title.length > 36) {
    return small;
  }
  return title.length > 24 ? medium : large;
}

/* New is the brand's gold; improved and fixed recede in two steps, so the eye lands on what is new. */
function KindPill({ kind, onPaper = false }: { kind: ChangeKind; onPaper?: boolean }) {
  const ink = onPaper ? GROUND_DEEP : INK;
  const filled = kind === 'new';
  let color = filled ? GROUND_DEEP : ink;
  if (kind === 'fixed') {
    color = onPaper ? '#172e30b3' : MUTED;
  }
  return (
    <div
      style={{
        display: 'flex',
        flexShrink: 0,
        justifyContent: 'center',
        width: 132,
        padding: '4px 0',
        borderRadius: 18,
        border: `2px solid ${filled ? GOLD : color}`,
        backgroundColor: filled ? GOLD : 'transparent',
        color,
        fontSize: 19,
        letterSpacing: 2,
      }}
    >
      {KIND_LABEL[kind].toUpperCase()}
    </div>
  );
}

function ChangeLines({
  changes,
  width,
  fontSize = 25,
  onPaper = false,
}: {
  changes: Change[];
  width: number;
  fontSize?: number;
  onPaper?: boolean;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, width }}>
      {changes.map((change) => (
        <div key={change.text} style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>
          <KindPill kind={change.kind} onPaper={onPaper} />
          <div style={{ display: 'flex', flex: 1, fontSize, lineHeight: 1.3 }}>{change.text}</div>
        </div>
      ))}
    </div>
  );
}

function UrlMark({ top = 44 }: { top?: number }) {
  return (
    <div style={{ ...at(0, top), width: CARD_WIDTH - 60, justifyContent: 'flex-end', fontSize: 24, color: GOLD }}>
      {URL}
    </div>
  );
}

function label(release: Release, look: string) {
  return `What's new card for ${release.title}, ${look} style`;
}

type CardProps = { release: Release; backdrop?: CardBackdrop | undefined };

/** A: release notes on the desert. Kicker with the date, the headline, then the three biggest changes with their kind. */
export function NotesReleaseCard({ release, backdrop }: CardProps) {
  const lines = headlineChanges(release, 3);
  return (
    <CardGround label={label(release, 'release notes')} backdrop={backdrop}>
      <Brand top={44} />
      <UrlMark />
      <div style={{ ...at(60, 118), width: 1080, flexDirection: 'column' }}>
        <div style={{ color: GOLD, fontSize: 22, letterSpacing: 4 }}>
          {`WHAT'S NEW  ·  ${releaseDate(release.date).toUpperCase()}`}
        </div>
        <div style={{ ...titleText, fontSize: headlineSize(release.title, [52, 60, 68]), marginTop: 12 }}>
          {release.title}
        </div>
        <div style={{ display: 'flex', marginTop: 34 }}>
          <ChangeLines changes={lines} width={1000} />
        </div>
        <div style={{ display: 'flex', marginTop: 22, color: GOLD, fontSize: 23 }}>
          {moreLine(release, lines.length)}
        </div>
      </div>
    </CardGround>
  );
}

/** B: the tally. The headline large, and how many things are new, improved and fixed as three big numbers. */
export function TallyReleaseCard({ release, backdrop }: CardProps) {
  const counts = kindCounts(release);
  return (
    <CardGround label={label(release, 'tally')} backdrop={backdrop}>
      <Brand top={44} />
      <UrlMark />
      <div style={{ ...at(60, 140), width: 1080, flexDirection: 'column' }}>
        <div style={{ color: GOLD, fontSize: 22, letterSpacing: 4 }}>
          {`WHAT'S NEW  ·  ${releaseDate(release.date).toUpperCase()}`}
        </div>
        <div style={{ ...titleText, fontSize: headlineSize(release.title, [62, 70, 80]), marginTop: 14, width: 1000 }}>
          {release.title}
        </div>
      </div>
      <div style={{ ...at(60, 420), gap: 28 }}>
        {counts.map(({ kind, count }) => (
          <div
            key={kind}
            style={{
              display: 'flex',
              alignItems: 'baseline',
              gap: 16,
              padding: '18px 32px',
              borderRadius: 18,
              border: `2px solid ${kind === 'new' ? GOLD : '#d6c89155'}`,
              backgroundColor: `${GROUND_DEEP}cc`,
            }}
          >
            <div style={{ ...titleText, fontSize: 64, color: kind === 'new' ? GOLD : INK, lineHeight: 1 }}>
              {String(count)}
            </div>
            <div style={{ fontSize: 28, color: kind === 'fixed' ? MUTED : INK }}>{KIND_LABEL[kind].toLowerCase()}</div>
          </div>
        ))}
      </div>
    </CardGround>
  );
}

/** C: a sheet of the app's paper held over the desert, the release written on it like a note. */
export function SheetReleaseCard({ release, backdrop }: CardProps) {
  const lines = headlineChanges(release, 3);
  return (
    <CardGround label={label(release, 'sheet')} backdrop={backdrop}>
      <Brand top={40} />
      <UrlMark top={38} />
      <div
        style={{
          ...at(60, 104),
          width: 1080,
          height: 470,
          flexDirection: 'column',
          padding: '34px 44px',
          borderRadius: 26,
          backgroundColor: INK,
          color: GROUND_DEEP,
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            color: '#172e30b3',
            fontSize: 21,
            letterSpacing: 4,
          }}
        >
          <div style={{ display: 'flex' }}>WHAT'S NEW</div>
          <div style={{ display: 'flex' }}>{releaseDate(release.date).toUpperCase()}</div>
        </div>
        <div style={{ ...titleText, fontSize: headlineSize(release.title, [46, 52, 58]), marginTop: 10 }}>
          {release.title}
        </div>
        <div style={{ display: 'flex', marginTop: 24, paddingTop: 24, borderTop: '2px solid #172e30b3' }}>
          <ChangeLines changes={lines} width={990} fontSize={24} onPaper />
        </div>
      </div>
    </CardGround>
  );
}

/** D: the catalogue card's plain ground and gold frame, no artwork; the headline and three changes, with the tally beneath. */
export function FramedReleaseCard({ release }: CardProps) {
  const lines = headlineChanges(release, 3);
  const tally = kindCounts(release)
    .map(({ kind, count }) => `${count} ${KIND_LABEL[kind].toLowerCase()}`)
    .join('  ·  ');
  return (
    <CardGround label={label(release, 'framed')}>
      <InsetFrame />
      <Brand top={52} />
      <UrlMark top={52} />
      <div style={{ ...at(60, 120), width: 1080, flexDirection: 'column' }}>
        <div style={{ color: GOLD, fontSize: 22, letterSpacing: 4 }}>
          {`WHAT'S NEW  ·  ${releaseDate(release.date).toUpperCase()}`}
        </div>
        <div style={{ ...titleText, fontSize: headlineSize(release.title, [50, 56, 64]), marginTop: 12 }}>
          {release.title}
        </div>
        <div style={{ display: 'flex', marginTop: 30 }}>
          <ChangeLines changes={lines} width={1000} fontSize={24} />
        </div>
      </div>
      <div style={{ ...at(60, CARD_HEIGHT - 84), color: MUTED, fontSize: 23 }}>{tally}</div>
    </CardGround>
  );
}

/** E: a date stamp. A large gold disc with the release day on the right, the headline and tally on the left. */
export function StampReleaseCard({ release, backdrop }: CardProps) {
  const [month, day] = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${release.date}T00:00:00Z`))
    .split(' ');
  const lines = headlineChanges(release, 2);
  return (
    <CardGround label={label(release, 'date stamp')} backdrop={backdrop}>
      <Brand top={44} />
      <div style={{ ...at(60, 130), width: 720, flexDirection: 'column' }}>
        <div style={{ color: GOLD, fontSize: 22, letterSpacing: 4 }}>WHAT'S NEW ON DUNE ZONE</div>
        <div style={{ ...titleText, fontSize: headlineSize(release.title, [50, 58, 66]), marginTop: 12 }}>
          {release.title}
        </div>
        <div style={{ display: 'flex', marginTop: 32 }}>
          <ChangeLines changes={lines} width={700} fontSize={24} />
        </div>
        <div style={{ display: 'flex', marginTop: 22, color: GOLD, fontSize: 23 }}>
          {moreLine(release, lines.length)}
        </div>
      </div>
      <div
        style={{
          ...at(830, 150),
          width: 310,
          height: 310,
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 155,
          border: `4px solid ${GOLD}`,
          backgroundColor: `${GROUND_DEEP}e6`,
          boxShadow: '0 8px 24px #00000066',
        }}
      >
        <div style={{ ...titleText, color: GOLD, fontSize: 40, letterSpacing: 6 }}>{month!.toUpperCase()}</div>
        <div style={{ ...titleText, fontSize: 130, lineHeight: 1 }}>{day}</div>
        <div style={{ color: MUTED, fontSize: 22, letterSpacing: 3, marginTop: 6 }}>{release.date.slice(0, 4)}</div>
      </div>
      <div style={{ ...at(830, 500), width: 310, justifyContent: 'center', fontSize: 24, color: GOLD }}>{URL}</div>
    </CardGround>
  );
}
