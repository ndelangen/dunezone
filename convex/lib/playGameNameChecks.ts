/*
 * Match whole words in names, so lore and ordinary words such as assassin, Scunthorpe and cockatoo stay usable.
 * Ambiguous words such as Dick, ass, cock, prick and bastard require the provider's context judgment.
 * Generated suffixes have no wording to preserve, so their check also rejects embedded matches and ambiguous words.
 */
const PROFANE_WORDS = [
  'fuck',
  'fucks',
  'fucked',
  'fucking',
  'fucker',
  'fuckers',
  'fuckhead',
  'motherfucker',
  'motherfuckers',
  'motherfucking',
  'shit',
  'shits',
  'shitty',
  'shitting',
  'shithead',
  'shitheads',
  'bullshit',
  'bitch',
  'bitches',
  'bitching',
  'asshole',
  'assholes',
  'arse',
  'arsehole',
  'arseholes',
  'dumbass',
  'jackass',
  'dipshit',
  'cunt',
  'cunts',
  'dickhead',
  'dickheads',
  'wank',
  'wanker',
  'wankers',
  'wanking',
  'bollocks',
  'twat',
  'twats',
  'douchebag',
  'douchebags',
  'crap',
  'crappy',
  'piss',
  'pissed',
  'pissing',
  'damn',
  'damned',
] as const;

const LETTER_FORMS: Readonly<Record<string, string>> = {
  a: 'a4@*',
  b: 'b8',
  e: 'e3*',
  i: 'i1!*',
  o: 'o0*',
  s: 's5$',
  t: 't7+',
  u: 'u*',
};
/*
 * Classify Unicode punctuation and symbols once per name instead of compiling their ranges between every pair of letters (#3236).
 * Map each separator to one space except for symbols that can also spell a letter.
 * Those still count as separators, including on either side of a digit.
 */
const LETTER_SYMBOLS = new Set(
  Object.values(LETTER_FORMS)
    .join('')
    .replace(/[a-z0-9]/gu, '')
);
const SEPARATORS = ` ${[...LETTER_SYMBOLS].join('')}`;
function foldSeparators(value: string) {
  return value.replace(/[\s\p{P}\p{S}]/gu, (symbol) => (LETTER_SYMBOLS.has(symbol) ? symbol : ' '));
}

/* A digit counts as a letter unless it stands alone between separators, so "Top 5 hits" and its address top-5-hits spell nothing while "5h1t" still does. */
function letterForm(letter: string) {
  const form = LETTER_FORMS[letter];
  if (!form) {
    return letter;
  }
  const digits = form.replace(/\D/g, '');
  if (!digits) {
    return `[${form}]`;
  }
  const others = form.replace(/\d/g, '');
  const joined = `[^${SEPARATORS}]`;
  const alone = `(?<!${joined})[${digits}](?!${joined})`;
  return `(?:[${others}]|(?!${alone})[${digits}])`;
}
/*
 * Try three, two, one or no separators, in that order.
 * A capture per gap made production reject both patterns at module load.
 * With these alternatives the first generated name and address check took 18 ms in Node 26.
 */
const SEPARATOR = `[${SEPARATORS}]`;
const GAP = `(?:${SEPARATOR.repeat(3)}|${SEPARATOR.repeat(2)}|${SEPARATOR})?`;
const WORD_PATTERNS = PROFANE_WORDS.map((word) => Array.from(word).map(letterForm).join(GAP)).join('|');
const WHOLE_WORD = new RegExp(`(?<![\\p{L}\\p{N}])(?:${WORD_PATTERNS})(?![\\p{L}\\p{N}])`, 'u');
const SUFFIX_WORD = new RegExp(`${WORD_PATTERNS}|bastard|ass|cock|dick|prick`, 'u');
/* Matching the base character includes presentation selectors and skin-tone variants. */
const OFFENSIVE_GESTURE = /\u{1F595}/u;

/** A local positive is definitive even when the provider is unavailable. */
export function hasLocalPlayGameProfanity(value: string): boolean {
  const folded = value.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '');
  return OFFENSIVE_GESTURE.test(value) || WHOLE_WORD.test(foldSeparators(folded));
}

/** Every allocated address is checked, including the newly generated collision suffix. */
export function acceptsPlayGameAddress(base: string, candidate: string): boolean {
  if (hasLocalPlayGameProfanity(candidate)) {
    return false;
  }
  const suffix = candidate.startsWith(`${base}-`) ? candidate.slice(base.length + 1) : '';
  /* The first choice has no suffix, so it need not compile the second pattern on first use. */
  return !suffix || !SUFFIX_WORD.test(foldSeparators(suffix));
}
