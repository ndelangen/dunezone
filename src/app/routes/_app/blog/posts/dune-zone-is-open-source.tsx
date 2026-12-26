import { Anchor, Code } from '@mantine/core';
import { Section } from '@ui/block/Section';

import { Figure, Lead, Paragraph, PostLink, WideFigure } from '../postContent';
import { ChangeMetro } from './openSource/ChangeMetro';
import { DecemberYard } from './openSource/DecemberYard';

const REPOSITORY = 'https://github.com/ndelangen/dunezone';
const LICENSE = 'https://github.com/ndelangen/dunezone/blob/main/LICENSE';

const FOLDER = '/web/blog/dune-zone-is-open-source';

export default function Post() {
  return (
    <>
      <Lead>
        Long before Gale Force Nine brought Dune back in 2019, players kept it alive with a print and play. Ilya
        Baranovsky redrew the whole 1979 game and shared it for free, and groups printed it, cut it out and played it
        for years.
      </Lead>
      <Paragraph>
        What made that work was that anyone could have a copy. You didn&rsquo;t need permission to print another one for
        your group, to fix a card that had a typo, or to pass the files on to a friend. The game stayed alive because it
        didn&rsquo;t depend on one person.
      </Paragraph>
      <Paragraph>
        Dune Zone works the same way, because its code is open source. Here&rsquo;s what that means, what it
        doesn&rsquo;t cover, and how a change travels from an idea to the site you play on.
      </Paragraph>
      <Figure
        imageKey="/web/blog/why-dune/avalon-hill-set.jpg"
        alt="An early Print and Play edition of Dune laid out on a table: board, shields, leader discs, battle wheels and cards"
        aspect={562 / 798}
        caption="A print and play of Ilya's art, from before GF9 published their edition."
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
    <Section title="Print and play for code">
      <Paragraph>
        All of Dune Zone is <Anchor href={REPOSITORY}>on GitHub</Anchor>: the game table, the faction sheets, the
        rulebook reader, the board editor, and this blog. Anyone can read it, without an account.
      </Paragraph>
      <Paragraph>
        Reading it is one thing; being allowed to use it is another. That&rsquo;s what a licence is for, and Dune Zone
        uses the <Anchor href={LICENSE}>GNU Affero General Public License</Anchor>, version 3. In plain words, you may
        run the code, study it, change it and share it, for free and for any purpose.
      </Paragraph>
      <Paragraph>
        It asks one thing back. If you run a changed copy as a website other people use, you have to offer those people
        your changes too. It&rsquo;s the print and play rule again: you can make your own copy and improve it, but you
        can&rsquo;t take the improvements away from the table. Nobody can turn a copy of Dune Zone into a closed site.
      </Paragraph>
      <Figure
        imageKey={`${FOLDER}/print-and-play.jpg`}
        alt="A print and play sheet of real Dune Zone pieces: the Atreides shield, leader tokens, treachery cards and troops, with one leader cut out and lying beside a code editor that shows the code that draws it"
        aspect={1280 / 2048}
        caption="Dune Zone's own pieces as a print and play sheet, next to the code that draws a leader token."
      />
    </Section>
  );
}

function ArtSection() {
  return (
    <Section title="What the licence doesn't cover">
      <Paragraph>
        The licence covers what is ours to share: the code, and the pieces we made ourselves. It can&rsquo;t cover Dune.
        The names, the world and the art of the board game belong to the Herbert family, Herbert Properties and Gale
        Force Nine, and the site exists because they let fan projects like this one exist.
      </Paragraph>
      <Paragraph>
        Community art stays under the terms its artist chose. AloeWing&rsquo;s Hivers, for example, are on the site
        because AloeWing allowed it. The media pages list who made each image, as far as we know, and where it came
        from. I wrote about that in{' '}
        <PostLink to="/blog/$postSlug" params={{ postSlug: 'dune-homebrew-art-ai-and-credits' }}>
          Making Dune homebrew look like it belongs
        </PostLink>
        .
      </Paragraph>
      <Paragraph>
        A print and play worked the same way. The files went around freely, but nobody thought the printer owned Dune.
      </Paragraph>
    </Section>
  );
}

function RunSection() {
  return (
    <Section title="Running Dune Zone yourself">
      <Paragraph>
        The <PostLink to="/contributing">Contributing</PostLink> page has the map: the tools the site is built with,
        where each part of the code lives, and what the names in it mean.
      </Paragraph>
      <Paragraph>
        Once you've done the setup that page describes, getting a copy running takes one command,{' '}
        <Code>bun run app:dev --local</Code>, with Docker for the backend. Add <Code>--data=snapshot</Code> and your
        copy starts with an anonymised copy of the published factions and rule sets instead of sample data; downloading
        that snapshot needs a GitHub CLI sign-in. Storybook, which you open with <Code>bun run storybook</Code>, shows
        every component and page on its own.
      </Paragraph>
      <Figure
        imageKey={`${FOLDER}/contributing.jpg`}
        alt="The dune.zone Contributing page, with the tools the site is built with and a map of the repository"
        aspect={900 / 1440}
        caption="The Contributing page, the place to start."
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
        There are a lot of them. The code is linted and type checked, and the unit tests run. Every component renders in
        Storybook. Then real games get played: the checks start a complete game server, sit players at fresh tables and
        play through the decks, private spice and game results, in a real browser. On top of that, a visual review puts
        pictures of the changed components next to the main line&rsquo;s, so whoever reviews the change can see exactly
        what moved.
      </Paragraph>
      <WideFigure caption="One real change on its way to the live site: the fix of December 23, from its own branch, past the checks, to dune.zone.">
        <ChangeMetro />
      </WideFigure>
      <Paragraph>
        When everything is green, the pull request merges. But a merge doesn&rsquo;t put the change on the site yet.
      </Paragraph>
    </Section>
  );
}

function TrainSection() {
  return (
    <Section title="The release train">
      <Paragraph>
        Until the middle of December, every merge went straight to the live site. On a busy day that meant a new version
        of Dune Zone every hour or so: on December 7, fourteen changes merged and the site was released nine times. A
        player in the middle of a game could be pulled onto a new version, and hit a reload, whenever one landed.
      </Paragraph>
      <Paragraph>
        So now the site ships on a train. Every hour a check looks at the main line. Between 01:00 and 12:00 UTC, the
        quietest hours for open tables, the first check that finds something new sends it out. Everything that merged
        since the last release rides along together. After that the train waits for the next day. A change that merges
        in the afternoon leaves with the next morning&rsquo;s train, and when nothing new has merged, there&rsquo;s no
        release at all.
      </Paragraph>
      <WideFigure caption="Every release of December 2026 as a train, with one car for each change it carried. The train first left on December 18.">
        <DecemberYard />
      </WideFigure>
      <Paragraph>
        Only a fix for something broken on the live site skips the wait. On December 23 the table crashed on older
        versions of Safari, so the fix went out on its own at 09:47 UTC. It still had to pass every check first.
      </Paragraph>
    </Section>
  );
}

function WhatsNewSection() {
  return (
    <Section title="What's new">
      <Paragraph>
        Each change that players notice gets a line on the <PostLink to="/changelog">What&rsquo;s new</PostLink> page:
        what&rsquo;s new, what got better and what got fixed, in plain words. The lines are grouped by the day the
        changes merged, so after a release you can see exactly what arrived.
      </Paragraph>
      <Paragraph>
        If you&rsquo;d like to help, there&rsquo;s room for more than code: artwork, rules, and explaining how the parts
        fit together. You can also report a bug straight from the game table. The files are all there, and you&rsquo;re
        welcome to print your own copy.
      </Paragraph>
      <Figure
        imageKey={`${FOLDER}/whats-new.jpg`}
        alt="The dune.zone What's new page, listing the changes of each release by day"
        aspect={900 / 1440}
        caption="The What's new page, updated with every train."
      />
    </Section>
  );
}
