import { Section } from '@ui/block/Section';

import { BulletList, Figure, FigureRow, Lead, Paragraph, PostLink } from '../postContent';
import { SkinStory } from './boardSkins/SkinStory';
import type { SkinStep } from './boardSkins/SkinStory';

const IMAGES = '/web/blog/custom-dune-board-skins';
/** Every table screenshot in this post is a 1440 by 900 capture of the real Play table. */
const SCREEN = 900 / 1440;

/** The one game, in the order the scroll story dresses it. */
const STEPS: readonly SkinStep[] = [
  {
    imageKey: `${IMAGES}/plain.jpg`,
    name: 'No skin',
    kind: 'The board as saved',
    alt: 'The Dune Play table with the Arrakis board in its plain colours: pale sand, brown rock, stronghold shields, troops of six factions and the storm',
    body: (
      <Paragraph>
        This is a game on the Play table with no skin at all: Arrakis in the flat colours of the saved board. Keep an
        eye on the troops, the storm and the borders. None of them move while the board changes around them.
      </Paragraph>
    ),
  },
  {
    imageKey: `${IMAGES}/fancy.jpg`,
    name: 'Fancy',
    kind: 'Built in',
    alt: 'The same table wearing the built-in Fancy skin: a painted relief map with dune ripples, lit cliffs and walled strongholds',
    body: (
      <Paragraph>
        Fancy is one of three skins built into the table, a painted relief map with dunes, cliffs and walled cities. GF9
        and Treachery Online are the other two. Every player picks their own skin in the game menu, and it changes
        nothing for anyone else at the table.
      </Paragraph>
    ),
  },
  {
    imageKey: `${IMAGES}/waterworld.jpg`,
    name: 'Waterworld',
    kind: 'Custom skin',
    alt: 'The same table wearing the Waterworld skin: the sand is a blue sea with waves, the rock is green islands, the strongholds are red-roofed towns and the Polar Sink is pack ice',
    body: (
      <Paragraph>
        From here on, every skin is a custom one. Waterworld floods the desert. The sand becomes open sea, the rock
        becomes green islands, the strongholds become harbour towns with red roofs, and the Polar Sink freezes over.
      </Paragraph>
    ),
  },
  {
    imageKey: `${IMAGES}/battlemap.jpg`,
    name: 'Battlemap',
    kind: 'Custom skin',
    alt: 'The same table wearing the Battlemap skin: a tactical map of hexagons, khaki on the sand, olive with contour lines on the rock and hatched red on the strongholds',
    body: (
      <Paragraph>
        A tactical battlemap. All four of its pictures share one grid of hexagons, so the hexes run straight across
        every border, and the rock keeps the contour lines of a survey map.
      </Paragraph>
    ),
  },
  {
    imageKey: `${IMAGES}/deep-space.jpg`,
    name: 'Deep space',
    kind: 'Custom skin',
    alt: 'The same table wearing the Deep space skin: purple and blue nebulas full of stars, banded gas giants for the rock, glowing suns for the strongholds and a spiral galaxy in the Polar Sink',
    body: (
      <Paragraph>
        Arrakis in space. Nebulas and stars where the sand was, banded gas giants for the rock, suns for the five
        strongholds and a spiral galaxy in the Polar Sink.
      </Paragraph>
    ),
  },
  {
    imageKey: `${IMAGES}/synthwave.jpg`,
    name: 'Synthwave',
    kind: 'Custom skin',
    alt: 'The same table wearing the Synthwave skin: a glowing magenta grid on the sand, cyan contour lines on dark rock and amber strongholds',
    body: <Paragraph>A neon grid for the sand and glowing contour lines for the rock.</Paragraph>,
  },
  {
    imageKey: `${IMAGES}/blueprint.jpg`,
    name: 'Blueprint',
    kind: 'Custom skin',
    alt: 'The same table wearing the Blueprint skin: blueprint paper with a white grid on the sand, diagonal hatching on the rock and cross-hatching on the strongholds',
    body: (
      <Paragraph>
        Blueprint paper: a fine grid for the sand, hatching for the rock, cross-hatching for the strongholds.
      </Paragraph>
    ),
  },
  {
    imageKey: `${IMAGES}/giedi-forge.jpg`,
    name: 'Giedi forge',
    kind: 'Custom skin',
    alt: 'The same table wearing the Giedi forge skin: dark ash on the sand, rock split by glowing lava cracks, riveted steel strongholds and a molten Polar Sink',
    body: <Paragraph>Ash, lava cracks and riveted steel, with a molten core where the Polar Sink was.</Paragraph>,
  },
  {
    imageKey: `${IMAGES}/knitted-quilt.jpg`,
    name: 'Knitted quilt',
    kind: 'Custom skin',
    alt: 'The same table wearing the Knitted quilt skin: mustard knitting on the sand, red tartan on the rock and stitched denim strongholds',
    body: (
      <Paragraph>
        And because nothing stops you: a knitted quilt, with tartan rock and stitched denim strongholds.
      </Paragraph>
    ),
  },
];

export default function Post() {
  return (
    <>
      <Lead>
        Arrakis is a desert planet, but on dune.zone its board doesn&rsquo;t have to look like one. A board skin changes
        how the map looks and nothing else: the territories, the storm, the troops and the spice all stay where they
        are.
      </Lead>
      <Paragraph>
        Below is one game, dressed in nine different looks. Three of them are part of the table, and the rest are custom
        skins, made with the same tools anyone on the site can use.
      </Paragraph>
      <SkinStory steps={STEPS} />
      <BoardsSection />
      <MakeSection />
      <TintsSection />
      <FactionsSection />
    </>
  );
}

function BoardsSection() {
  return (
    <Section title="A board of your own">
      <Paragraph>
        The board under the skin can change too. Since the{' '}
        <PostLink to="/blog/$postSlug" params={{ postSlug: 'dune-board-editor' }}>
          board editor
        </PostLink>{' '}
        arrived, Arrakis is a saved board like any other, and a ruleset can play on a board of its own.
      </Paragraph>
      <Paragraph>
        Here is an archipelago: six sea lanes around a frozen pole, an island in each lane, and three small harbours as
        strongholds. A skin covers whatever board it is put on, so the Waterworld skin turns those sea lanes into actual
        sea.
      </Paragraph>
      <FigureRow
        figures={[
          {
            imageKey: `${IMAGES}/archipelago-plain.jpg`,
            alt: 'The Play table with a custom archipelago board in plain colours: six sand sea lanes around a white pole, a brown island in each lane and three small round strongholds',
            aspect: SCREEN,
            caption: 'The archipelago board as saved.',
          },
          {
            imageKey: `${IMAGES}/archipelago-waterworld.jpg`,
            alt: 'The same archipelago board wearing the Waterworld skin: blue sea lanes, green islands, red-roofed harbour towns and an icy pole',
            aspect: SCREEN,
            caption: 'The same board wearing Waterworld.',
          },
        ]}
      />
    </Section>
  );
}

function MakeSection() {
  return (
    <Section title="Make your own skin">
      <Paragraph>
        A custom skin is four pictures: one each for sand, rock and strongholds, and one for the Polar Sink if you want
        it. Each picture is 2048 by 2048 pixels, the board&rsquo;s own square. A terrain shows its picture only inside
        its own territories, so a picture can be anything: a photo, a painting or a pattern.
      </Paragraph>
      <FigureRow
        figures={[
          {
            imageKey: `${IMAGES}/space-sand.jpg`,
            alt: 'The Deep space skin’s sand picture: purple and blue nebulas full of stars',
            aspect: 1,
            caption: 'Sand',
          },
          {
            imageKey: `${IMAGES}/space-rock.jpg`,
            alt: 'The Deep space skin’s rock picture: the bands of a gas giant',
            aspect: 1,
            caption: 'Rock',
          },
          {
            imageKey: `${IMAGES}/space-stronghold.jpg`,
            alt: 'The Deep space skin’s stronghold picture: the glowing cells of a sun’s surface',
            aspect: 1,
            caption: 'Stronghold',
          },
          {
            imageKey: `${IMAGES}/space-polar.jpg`,
            alt: 'The Deep space skin’s polar picture: a spiral galaxy',
            aspect: 1,
            caption: 'Polar',
          },
        ]}
      />
      <Paragraph>
        The easiest start is the <a href="/downloads/custom-skin-kit.zip">skin kit</a>. It has an example of each
        picture, ready to paint over, and a guide that shows where each terrain sits on Arrakis. Paste the address of
        each picture into the skin editor, and dune.zone keeps its own copy, so the skin keeps working even if the
        original goes away. The editor paints the board with your pictures as you go.
      </Paragraph>
      <Figure
        imageKey={`${IMAGES}/skin-editor.jpg`}
        alt="The dune.zone skin editor on its Textures chapter: the skin kit's four example pictures with a Download the skin kit button, an address field for sand, rock, stronghold and polar, and beside them the Arrakis board painted with the Deep space pictures"
        aspect={870 / 1680}
        caption="The skin editor, with the Deep space pictures filled in."
      />
      <Paragraph>
        Then add the skin to a ruleset. A ruleset can offer up to eight skins, and every game played with it lists them
        in the game menu, each with the name of whoever made it, beside the built-in ones.
      </Paragraph>
      <FigureRow
        figures={[
          {
            imageKey: `${IMAGES}/skin-menu.jpg`,
            alt: "The game menu's Board skin list: None, GF9, Fancy and Treachery Online, then under This game's skins the seven custom skins from this post, each with its sand as a swatch and by Central419 under its name, Deep space checked",
            aspect: SKIN_MENU,
            caption: 'The game menu.',
          },
          {
            imageKey: `${IMAGES}/deep-space.jpg`,
            alt: 'The Play table wearing the Deep space skin chosen in that menu: nebulas, gas giants and suns under the troops',
            aspect: SCREEN,
            caption: 'Deep space picked, at the table.',
          },
        ]}
      />
      <Paragraph>
        A skin only paints the ground. The borders, the storm, the troops, the spice and the cards are all drawn on top
        of it, so a game stays readable whatever the board wears. The one thing to watch is contrast: the borders are
        dark, so a very dark picture, like the Giedi forge, makes them harder to follow.
      </Paragraph>
    </Section>
  );
}

function TintsSection() {
  return (
    <Section title="Tints: marking the map while you play">
      <Paragraph>
        Skins are for looks. Tints are for marking the map during a game. Open Territory tints in the table&rsquo;s
        tools, pick a colour and click territories to paint them. Everyone at the table sees the same tints.
      </Paragraph>
      <Paragraph>
        A tint can be a see-through fill or an outline around its territories, and it can carry stickers: a sietch, a
        city, a sandworm, a spice mine, an ornithopter, an explosion or a block. A table holds up to twelve tints, and
        you can hide one to keep it for later. Two presets come built in. Fremen deployment paints the Great Flat and
        every territory within two of it, where the Fremen may send their forces, and Shield Wall destroyed paints the
        Shield Wall black with an explosion on it.
      </Paragraph>
      <Figure
        imageKey={`${IMAGES}/tints-presets.jpg`}
        alt="The Play table with the Territory tints panel open: a blue Fremen deployment tint covers the Great Flat and the territories near it, and a black Shield Wall destroyed tint sits below it in the list, with the colour choices and both presets at the bottom"
        aspect={SCREEN}
        caption="Both presets laid, with the paintbrush on for Fremen deployment."
      />
    </Section>
  );
}

function FactionsSection() {
  return (
    <Section title="Tints for custom factions">
      <Paragraph>
        No rule checks what a tint marks, and that is what makes tints useful for homebrew factions. A faction&rsquo;s
        rules can say what its tints mean, and the table can show it today, without any new code. A few ways a custom
        faction could use them:
      </Paragraph>
      <BulletList>
        <li>
          <strong>Home ground.</strong> A faction that starts in, or gets something from, a set of territories marks
          them in its own colour, with a sietch on each.
        </li>
        <li>
          <strong>Tokens on the map.</strong> A faction that places terror or control tokens in strongholds outlines
          those strongholds, with an explosion sticker.
        </li>
        <li>
          <strong>Things it built.</strong> Spice mines or outposts get the spice mine sticker.
        </li>
        <li>
          <strong>Closed ground.</strong> A treaty or an ability that closes a territory gets the block sticker.
        </li>
      </BulletList>
      <Paragraph>Give each faction its own colour, and everyone can see at a glance whose marks are whose.</Paragraph>
      <Figure
        imageKey={`${IMAGES}/tints-homebrew.jpg`}
        alt="The Play table with four homebrew tints in the Territory tints panel: a purple Hive territory with sietch stickers, a red Terror token outline on three strongholds, yellow Spice mines and a white Closed by treaty tint on the Minor Erg"
        aspect={SCREEN}
        caption="Four tints a homebrew faction might use: home ground, terror tokens, spice mines and a closed territory."
      />
      <Paragraph>
        A skin takes four pictures and an evening. I can&rsquo;t wait to see what Arrakis looks like at your table.
      </Paragraph>
      <Figure
        imageKey={`${IMAGES}/deep-space-planet.jpg`}
        alt="The Play table wearing the Deep space skin with planet shading on: nebulas, gas giants and suns under the troops and the storm"
        aspect={SCREEN}
        caption="Deep space with planet shading turned on."
      />
    </Section>
  );
}

/** The game menu capture's height over width. */
const SKIN_MENU = 1254 / 432;
