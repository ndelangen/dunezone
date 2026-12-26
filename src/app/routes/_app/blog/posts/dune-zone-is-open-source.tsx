import { Anchor, Code } from '@mantine/core';
import { Section } from '@ui/block/Section';

import { Figure, Lead, Paragraph, PostLink, WideFigure } from '../postContent';
import { ChangeStory } from './openSource/ChangeStory';
import type { ChangeStep } from './openSource/ChangeStory';
import { DecemberShipments } from './openSource/DecemberShipments';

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

/*
 * How a change gets made, as the story of one change. Each step is a card of text; the figure beside it follows pull request #3168 through the same step.
 * The story is told as it happens, in the present tense, and the times in the text are the ones the figure shows.
 */
const CHANGE_STEPS: readonly ChangeStep[] = [
  {
    title: 'A change opens',
    body: (
      <>
        <Paragraph>
          Every change, from a new feature to a fixed typo, starts on its own branch and becomes a pull request. This is
          the story of one of them. On December 23 the game table crashes for some players: on older versions of Safari,
          and on very large screens. Pull request 3168 fixes both.
        </Paragraph>
        <Paragraph>
          It changes nine files: the fix, tests for it, a pinned library, and an entry for the What&rsquo;s new page.
          Between it and the main line of the code stand nine checks, and so far none has run.
        </Paragraph>
      </>
    ),
  },
  {
    title: 'Every line is read',
    body: (
      <>
        <Paragraph>
          The first check never opens the site. Lint reads the code line by line and holds each line to a list of rules:
          nothing named and left unused, numbers and comments written one way, no sum that can only come to nothing.
        </Paragraph>
        <Paragraph>
          This is one of the files the fix adds. The same reading goes over 3,668 files with 221 rules, and finds
          nothing to complain about.
        </Paragraph>
        <Paragraph>
          All the checks start together, each on a machine of its own at GitHub. This story takes them one at a time.
        </Paragraph>
      </>
    ),
  },
  {
    title: 'The site is built',
    body: (
      <>
        <Paragraph>
          Then the whole site is put together from its source, the nine changed files and everything else. The build
          folds 6,437 modules into the site a browser loads, and weighs the result: the code a visitor loads first may
          come to 1.25 MB, and it comes to 1.15.
        </Paragraph>
        <Paragraph>
          It also draws sixty pages ahead of time, so they open at once. A build that breaks, or one that grows too
          heavy, stops the change here.
        </Paragraph>
      </>
    ),
  },
  {
    title: 'The fix is tested',
    body: (
      <>
        <Paragraph>
          A unit test runs one small part of the code and knows what should come out. The fix comes with tests of its
          own. These four are about the crash on very large screens: a window asked the graphics card for a canvas 8,196
          pixels wide, four more than every card accepts.
        </Paragraph>
        <Paragraph>
          The tests try windows that are ordinary, very wide, very tall, and wider than the limit itself. No canvas
          comes out larger than 8,192 pixels. All four pass, and so do the site&rsquo;s other 6,739 unit tests.
        </Paragraph>
      </>
    ),
  },
  {
    title: 'Every piece is drawn in every case',
    body: (
      <>
        <Paragraph>
          Next, Storybook draws every component in each case its stories describe. A piece that breaks in one situation
          shows up here, before anyone plays with it.
        </Paragraph>
        <Paragraph>
          This is the battle wheel in its nine cases: empty, with a leader, with cards, still hidden. All nine draw, and
          so do the other 880 stories in the job.
        </Paragraph>
      </>
    ),
  },
  {
    title: 'Every page has to fit',
    body: (
      <>
        <Paragraph>
          Then come whole pages. Each one opens in a phone, a tablet and a laptop window. A page may rearrange itself to
          fit, but it may never run wider than the screen.
        </Paragraph>
        <Paragraph>
          The Tools page stands its tools one, two and five to a row. It fits all three windows, and so do the other
          pages.
        </Paragraph>
      </>
    ),
  },
  {
    title: 'A real game is played',
    body: (
      <>
        <Paragraph>
          Now the checks start a full game server, seat players in separate browsers at a fresh table, and play. After
          each move they read every screen. The players have to agree on what&rsquo;s public, and nobody may see
          what&rsquo;s private to someone else.
        </Paragraph>
        <Paragraph>
          This is one of six games the job plays. Player A collects 7 spice. Only Player A&rsquo;s screen shows the
          reserve go from 10 to 17, and all three screens show the same public record.
        </Paragraph>
        <Paragraph>
          A seventh game runs on a machine with a real graphics card, to check that the table and its pieces draw. With
          that, every job has passed, and the check that sums them up turns green.
        </Paragraph>
      </>
    ),
  },
  {
    title: 'A person looks',
    body: (
      <>
        <Paragraph>
          A test can&rsquo;t tell whether a page looks right. So a visual review takes pictures of two key screens, the
          faction page and the battle plan, on the branch and on the main line. It lays one over the other and paints
          what differs in pink, so a person sees exactly what moved.
        </Paragraph>
        <Paragraph>
          For this fix the review found both screens unchanged. The pictures here are from a change of the day before,
          which added a count to the header of the faction page: 227 pixels.
        </Paragraph>
      </>
    ),
  },
  {
    title: 'Everything checks out',
    body: (
      <>
        <Paragraph>
          Every check on the list has passed: 6,743 unit tests, 2,074 stories, 39 end-to-end tests and seven games. Only
          now may the branch join the main line, and at 09:47 UTC the pull request merges.
        </Paragraph>
        <Paragraph>That doesn&rsquo;t put the change on the site yet.</Paragraph>
      </>
    ),
  },
  {
    title: 'Then it ships',
    body: (
      <>
        <Paragraph>
          A merged change waits for the daily release, and that day&rsquo;s has already left, at 02:52. This one would
          reach players the next morning.
        </Paragraph>
        <Paragraph>
          A fix for something broken on the live site doesn&rsquo;t have to wait. The release is started by hand, and at
          09:51 the fix is live on dune.zone, four minutes after the merge. It has still passed every check first.
        </Paragraph>
      </>
    ),
  },
];

function ChangeSection() {
  return (
    <Section title="How a change gets made">
      <ChangeStory steps={CHANGE_STEPS} />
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
      <WideFigure caption="Every release of December 2026, with one troop for each change it carried. The daily release started on December 18. The troop with a red star is the fix of December 23.">
        <DecemberShipments />
      </WideFigure>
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
