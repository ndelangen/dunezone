import type { Change, ChangeKind, Release } from '../changelog/releases';
import { at, Brand, CARD_WIDTH, CardGround, GOLD, GROUND_DEEP, INK, MUTED, titleText } from './cardKit';
import type { CardBackdrop } from './cardKit';

/*
 * The changelog page's link preview (Norbert's pick, 2026-12-12: "release notes"): the newest release on the desert,
 * drawn per release by the publisher worker with Satori, so it keeps to what cardKit.tsx allows.
 * A change to how it is drawn raises RELEASE_CARD_LAYOUT in src/shared/changelog/releases.ts, so chat apps fetch it afresh.
 */

const URL = 'dune.zone/changelog';
const KIND_LABEL: Record<ChangeKind, string> = { new: 'New', improved: 'Improved', fixed: 'Fixed' };
const KIND_ORDER: ChangeKind[] = ['new', 'improved', 'fixed'];
/* A change stops at two lines on the card: its column is 848px at 25px Candara, about 65 characters a line, less a word's slack. */
const LINE_LIMIT = 110;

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

/**
 * A release headline steps down in size as it grows, as a game's name does on an invite.
 * A headline long enough to take a third line leaves room for two changes, not three, so nothing falls off the card.
 */
function headlineFit(title: string) {
  if (title.length > 36) {
    return { size: 52, shown: 2 };
  }
  return { size: title.length > 24 ? 60 : 68, shown: 3 };
}

/** A change cut to fit, at a word, with an ellipsis after the last word rather than after its punctuation. */
function clip(text: string) {
  if (text.length <= LINE_LIMIT) {
    return text;
  }
  const head = text.slice(0, LINE_LIMIT);
  /* The head ends on a whole word when the next character is not part of a word; otherwise back up to the last break. */
  const endsOnWord = /[^\p{L}\p{N}']/u.test(text[LINE_LIMIT]!);
  const lastBreak = Math.max(...[...head.matchAll(/\s/gu)].map((match) => match.index), -1);
  let kept = head;
  if (!endsOnWord && lastBreak > 0) {
    kept = head.slice(0, lastBreak);
  }
  return `${kept.replace(/[\s,;:.!?\u2013\u2014-]+$/u, '')}…`;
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
        boxSizing: 'border-box',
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

/** A release as release notes: its date, its headline, its biggest changes with their kind (three, or two under a long headline), and how many more. */
export function ReleaseCard({ release, backdrop }: { release: Release; backdrop?: CardBackdrop | undefined }) {
  const { size, shown } = headlineFit(release.title);
  const lines = headlineChanges(release, shown);
  const more = release.changes.length - lines.length;
  return (
    <CardGround label={`What's new card for ${release.title}`} backdrop={backdrop}>
      <Brand top={44} />
      <div style={{ ...at(0, 44), width: CARD_WIDTH - 60, justifyContent: 'flex-end', fontSize: 24, color: GOLD }}>
        {URL}
      </div>
      <div style={{ ...at(60, 118), width: 1080, flexDirection: 'column' }}>
        <div style={{ color: GOLD, fontSize: 22, letterSpacing: 4, whiteSpace: 'pre' }}>
          {`WHAT'S NEW  ·  ${releaseDate(release.date).toUpperCase()}`}
        </div>
        <div style={{ ...titleText, fontSize: size, marginTop: 12 }}>{release.title}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, width: 1000, marginTop: 34 }}>
          {lines.map((change) => (
            <div key={change.text} style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>
              <KindPill kind={change.kind} />
              <div style={{ display: 'flex', flex: 1, fontSize: 25, lineHeight: 1.3 }}>{clip(change.text)}</div>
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
