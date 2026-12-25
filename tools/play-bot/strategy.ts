/**
 * Strategy advice per faction, the way an experienced player would brief a newcomer: what the faction is good at, and how
 * to play each phase. One Markdown file per faction in `strategy/`, named after the faction ("fremen.md", "bene-gesserit.md"),
 * with a `## General` section and one `##` section per phase, titled as the table names the phase ("## Bidding").
 * The whole file goes into the opening, sent once a game; the wake repeats the section for the phase at hand, so the advice is
 * in front of the bot when it matters. PLAY_BOT_STRATEGY=off leaves it out, to compare; PLAY_BOT_STRATEGY=<folder> reads
 * another folder.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { namesFaction } from './lobby';

const DEFAULT_FOLDER = path.join(import.meta.dirname, 'strategy');

export type Strategy = { text: string; sections: Map<string, string> };

function folder() {
  const setting = process.env.PLAY_BOT_STRATEGY?.trim();
  if (setting === 'off') {
    return undefined;
  }
  return setting ? path.resolve(setting) : DEFAULT_FOLDER;
}

/** The advice for a faction, by its name as the table shows it ("House Harkonnen" reads harkonnen.md); undefined when there is none. */
export function strategyFor(factionName: string): Strategy | undefined {
  const dir = folder();
  if (!dir || !existsSync(dir)) {
    return undefined;
  }
  const file = readdirSync(dir)
    .filter((entry) => entry.endsWith('.md') && entry.toLowerCase() !== 'readme.md')
    .find((entry) => namesFaction(factionName, entry.slice(0, -3).replaceAll('-', ' ')));
  if (!file) {
    return undefined;
  }
  const text = readFileSync(path.join(dir, file), 'utf8').trim();
  const sections = new Map<string, string>();
  for (const part of text.split(/^## /mu).slice(1)) {
    const [title = '', ...body] = part.split('\n');
    sections.set(plain(title), body.join('\n').trim());
  }
  return { text, sections };
}

const plain = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/gu, ' ').trim();

/** The section for a phase or a setup step, matched by its label ("Shipment and Movement", "CHOAM Charity", "Setup"). */
export function strategySection(strategy: Strategy, label: string) {
  const wanted = plain(label);
  for (const [title, body] of strategy.sections) {
    if (title === wanted || wanted.includes(title) || title.includes(wanted)) {
      return body;
    }
  }
  return undefined;
}
