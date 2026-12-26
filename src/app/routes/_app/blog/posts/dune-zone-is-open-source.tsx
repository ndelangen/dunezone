import { Anchor, Code } from '@mantine/core';
import { Section } from '@ui/block/Section';

import { Figure, Lead, Paragraph, PostLink, WideFigure } from '../postContent';
import { ComponentStates } from './openSource/ComponentStates';
import { DecemberShipments } from './openSource/DecemberShipments';
import { PullRequestPipeline } from './openSource/PullRequestPipeline';
import { RealGames } from './openSource/RealGames';
import { ThreeWidths } from './openSource/ThreeWidths';
import { VisualReview } from './openSource/VisualReview';

const REPOSITORY = 'https://github.com/ndelangen/dunezone';
const LICENSE = 'https://github.com/ndelangen/dunezone/blob/main/LICENSE';

const FOLDER = '/web/blog/dune-zone-is-open-source';

export default function Post() {
  return (
    <>
      <Lead>
        All of Dune Zone&rsquo;s code is public. You can read it, copy it, change it and run your own copy of the site,
        and you don&rsquo;t have to ask first.
      </Lead>
      <Paragraph>
        This post covers what the licence allows, what it leaves out, and how a change gets from someone&rsquo;s laptop
        to dune.zone.
      </Paragraph>
      <Figure
        imageKey={`${FOLDER}/print-and-play.jpg`}
        alt="A print and play sheet of real Dune Zone pieces: the Atreides shield, leader tokens, treachery cards and troops, with one leader cut out and lying beside a code editor that shows the code that draws it"
        aspect={1280 / 2048}
        caption="Dune Zone's own pieces as a print and play sheet, next to the code that draws a leader token."
      />
      <LicenceSection />
      <ArtSection />
      <RunSection />
      <ChangeSection />
      <TrainSection />
      <WhatsNewSection />
    </>
  );
}

function LicenceSection() {
  return (
    <Section title="The licence">
      <Paragraph>
        The code is <Anchor href={REPOSITORY}>on GitHub</Anchor>: the game table, the faction sheets, the rulebook
        reader, the board editor and this blog. You don&rsquo;t need an account to read it.
      </Paragraph>
      <Paragraph>
        The licence is the <Anchor href={LICENSE}>GNU Affero General Public License</Anchor>, version 3. You may run the
        code, study it, change it and share it, for free and for any purpose.
      </Paragraph>
      <Paragraph>
        In return, if you run a changed copy as a website for other people, you have to offer them your changes too.
        Anyone can build on Dune Zone, but nobody can turn a copy of it into a closed site.
      </Paragraph>
    </Section>
  );
}

function ArtSection() {
  return (
    <Section title="What the licence doesn't cover">
      <Paragraph>
        The licence covers the code and the pieces we made ourselves. It doesn&rsquo;t cover Dune. The names, the world
        and the board game&rsquo;s art belong to the Herbert family, Herbert Properties and Gale Force Nine, and fan
        projects like this one exist because they allow them.
      </Paragraph>
      <Paragraph>
        Community art stays under the terms its artist chose, and the media pages say who made each image, as far as we
        know. There&rsquo;s more on that in{' '}
        <PostLink to="/blog/$postSlug" params={{ postSlug: 'dune-homebrew-art-ai-and-credits' }}>
          Making Dune homebrew look like it belongs
        </PostLink>
        .
      </Paragraph>
    </Section>
  );
}

function RunSection() {
  return (
    <Section title="Running Dune Zone yourself">
      <Paragraph>
        Start with the <PostLink to="/contributing">Contributing</PostLink> page. It lists the tools the site is built
        with, where each part of the code lives and what the names in it mean.
      </Paragraph>
      <Paragraph>
        After the setup that page describes, one command starts a copy, <Code>bun run app:dev --local</Code>, with
        Docker for the backend. Add <Code>--data=snapshot</Code> and your copy starts with an anonymised copy of the
        published factions and rule sets instead of sample data; downloading that snapshot needs a GitHub CLI sign-in.
        Storybook, which you open with <Code>bun run storybook</Code>, shows every component and page on its own.
      </Paragraph>
      <Figure
        imageKey={`${FOLDER}/contributing.jpg`}
        alt="The dune.zone Contributing page, with the tools the site is built with and a map of the repository"
        aspect={900 / 1440}
        caption="The Contributing page."
      />
    </Section>
  );
}

function ChangeSection() {
  return (
    <Section title="How a change gets made">
      <Paragraph>
        Every change, from a new feature to a fixed typo, starts on its own branch and becomes a pull request. Before it
        can join the main line of the code, the pull request has to pass every check.
      </Paragraph>
      <Paragraph>
        The code is linted and type checked, and the unit tests run. Storybook renders every component in each case its
        stories describe, so a piece that breaks in one situation shows up before anyone plays with it.
      </Paragraph>
      <WideFigure caption="The battle wheel in each of the nine cases its story file covers. Every pull request renders all nine in Storybook.">
        <ComponentStates />
      </WideFigure>
      <Paragraph>
        Every page is also checked at phone, tablet and laptop width. A page may rearrange itself to fit, but it may
        never run wider than the screen.
      </Paragraph>
      <WideFigure caption="The Tools page, drawn live in a phone, a tablet and a laptop window. The tools stand one, two and five to a row, and the page never runs wider than its window.">
        <ThreeWidths />
      </WideFigure>
      <Paragraph>
        Then the checks start a full game server, seat players in separate browsers at a fresh table and play: decks,
        private spice and game results. After each move they read every screen and check that the players agree on
        what&rsquo;s public, and that nobody sees what&rsquo;s private to someone else.
      </Paragraph>
      <WideFigure caption="One step of a check that plays a real game: after Player A collects 7 spice, each player's screen shows only their own reserve, and all three show the same public record.">
        <RealGames />
      </WideFigure>
      <Paragraph>
        A visual review also takes pictures of two key screens, the faction page and the battle plan, and puts them next
        to the main line&rsquo;s, so the reviewer sees exactly what moved.
      </Paragraph>
      <WideFigure caption="What the visual review showed for pull request #3162, which added the starting Treachery cards to the header of a faction page.">
        <VisualReview />
      </WideFigure>
      <Paragraph>Here is how all of that played out for one real fix, with the real times from GitHub.</Paragraph>
      <WideFigure caption="The fix of December 23, from pull request to dune.zone, with the real check times in UTC.">
        <PullRequestPipeline />
      </WideFigure>
      <Paragraph>
        When every check passes, the pull request merges. That doesn&rsquo;t put the change on the site yet.
      </Paragraph>
    </Section>
  );
}

function TrainSection() {
  return (
    <Section title="The release train">
      <Paragraph>
        Until the middle of December, every merge went straight to the live site. On a busy day that meant a new version
        of Dune Zone every hour or so: on December 7, fourteen changes merged and the site was released nine times.
        Anyone in the middle of a game could get pulled onto a new version and have to reload.
      </Paragraph>
      <Paragraph>
        Now the site ships on a train, at most once a day. Every hour a check looks at the main line. Between 01:00 and
        12:00 UTC, the quietest hours for open tables, the first check that finds something new sends it out, with
        everything that merged since the last release. A change that merges in the afternoon leaves the next morning. If
        nothing merged, there&rsquo;s no release.
      </Paragraph>
      <WideFigure caption="Every release of December 2026, with one troop for each change it carried. The daily release started on December 18.">
        <DecemberShipments />
      </WideFigure>
      <Paragraph>
        Only a fix for something broken on the live site skips the wait. On December 23 the table crashed on older
        versions of Safari. The fix merged at 09:47 UTC and went live on its own at 09:51. It still had to pass every
        check first.
      </Paragraph>
    </Section>
  );
}

function WhatsNewSection() {
  return (
    <Section title="What's new">
      <Paragraph>
        Changes players will notice get a line on the <PostLink to="/changelog">What&rsquo;s new</PostLink> page:
        what&rsquo;s new, what got better and what got fixed. Lines are grouped by the day the changes merged, so after
        a release you can see what arrived.
      </Paragraph>
      <Paragraph>
        If you&rsquo;d like to help, there&rsquo;s room for more than code: artwork, rules, and explaining how the parts
        fit together. You can also report a bug straight from the game table.
      </Paragraph>
      <Figure
        imageKey={`${FOLDER}/whats-new.jpg`}
        alt="The dune.zone What's new page, listing the changes of each release by day"
        aspect={900 / 1440}
        caption="The What's new page, with the changes of each release by day."
      />
    </Section>
  );
}
