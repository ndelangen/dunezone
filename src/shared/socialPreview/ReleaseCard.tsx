import type { Change, ChangeKind, Release } from '../changelog/releases';
import { at, Brand, CARD_WIDTH, CardGround, GOLD, GROUND_DEEP, INK, MUTED, titleText } from './cardKit';
import type { CardBackdrop } from './cardKit';

/*
 * The changelog page's link preview (Norbert's pick, 2026-12-12: "release notes"): the newest release on the desert,
 * drawn per release by the publisher worker with Satori, so it keeps to what cardKit.tsx allows.
 */

const URL = 'dune.zone/changelog';
const KIND_LABEL: Record<ChangeKind, string> = { new: 'New', improved: 'Improved', fixed: 'Fixed' };
const KIND_ORDER: ChangeKind[] = ['new', 'improved', 'fixed'];
const SHOWN = 3;

/** "Dec 9, 2026", in the page's own date style. */
function releaseDate(date: string) {
  return new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`)
  );
}

/** The lines a card has room for: new things first, then improvements, then fixes, each in the order the release lists them. */
function headlineChanges(release: Release, count: number): Change[] {
  return KIND_ORDER.flatMap((kind) => release.changes.filter((change) => change.kind === kind)).slice(0, count);
}

/** A release headline steps down in size as it grows, as a game's name does on an invite. */
function headlineSize(title: string) {
  if (title.length > 36) {
    return 52;
  }
  return title.length > 24 ? 60 : 68;
}

/* New is the brand's gold; improved and fixed recede in two steps, so the eye lands on what is new. */
function KindPill({ kind }: { kind: ChangeKind }) {
  const filled = kind === 'new';
  let color = INK;
  if (filled) {
    color = GROUND_DEEP;
  } else if (kind === 'fixed') {
    color = MUTED;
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

/** The newest release as release notes: its date, its headline, its three biggest changes with their kind, and how many more. */
export function ReleaseCard({ release, backdrop }: { release: Release; backdrop?: CardBackdrop | undefined }) {
  const lines = headlineChanges(release, SHOWN);
  const more = release.changes.length - lines.length;
  return (
    <CardGround label={`What's new card for ${release.title}`} backdrop={backdrop}>
      <Brand top={44} />
      <div style={{ ...at(0, 44), width: CARD_WIDTH - 60, justifyContent: 'flex-end', fontSize: 24, color: GOLD }}>
        {URL}
      </div>
      <div style={{ ...at(60, 118), width: 1080, flexDirection: 'column' }}>
        <div style={{ color: GOLD, fontSize: 22, letterSpacing: 4 }}>
          {`WHAT'S NEW  ·  ${releaseDate(release.date).toUpperCase()}`}
        </div>
        <div style={{ ...titleText, fontSize: headlineSize(release.title), marginTop: 12 }}>{release.title}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, width: 1000, marginTop: 34 }}>
          {lines.map((change) => (
            <div key={change.text} style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>
              <KindPill kind={change.kind} />
              <div style={{ display: 'flex', flex: 1, fontSize: 25, lineHeight: 1.3 }}>{change.text}</div>
            </div>
          ))}
        </div>
        {more > 0 && (
          <div style={{ display: 'flex', marginTop: 22, color: GOLD, fontSize: 23 }}>{`+ ${more} more`}</div>
        )}
      </div>
    </CardGround>
  );
}
