import { Section } from '@ui/block/Section';

import { BulletList, Figure, FigureRow, Lead, Paragraph, PostLink } from '../postContent';
import { SkinStory } from './boardSkins/SkinStory';
import type { SkinStep } from './boardSkins/SkinStory';

const IMAGES = '/web/blog/custom-dune-board-skins';
/** Every table screenshot in this post is a 1440 by 900 frame of the real Play table. */
const SCREEN = 900 / 1440;
/** The close-ups of the board, cropped from the same frames. */
const CLOSE_UP = 870 / 1220;
/** The game menu capture's height over width. */
const SKIN_MENU = 1254 / 432;
/** The grid of every look's height over width. */
const ALL_LOOKS = 1636 / 1944;

/** The one game, in the order the scroll story dresses it. */
const STEPS: readonly SkinStep[] = [
  {
    imageKey: `${IMAGES}/plain.jpg`,
    name: 'No skin',
    kind: 'The board as saved',
    alt: 'The Dune Play table with the Arrakis board in its plain colours: pale sand, brown rock, stronghold shields, troops of six factions and the storm',
    body: (
      <Paragraph>
        This is a game on the Play table with no skin: Arrakis in the flat colours of the saved board. Keep an eye on
        the troops and the storm. They stay put while the map changes around them.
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
        Fancy is one of the skins built into the table: a painted relief map with dunes, cliffs and walled strongholds.
        Every player picks their own skin in the game menu, and it changes nothing for anyone else at the table.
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
        Waterworld floods the desert. Same Arrakis, same borders, but the sand becomes open sea, the rock becomes green
        islands, the strongholds become harbour towns with red roofs, and the Polar Sink freezes over.
      </Paragraph>
    ),
  },
  {
    imageKey: `${IMAGES}/battlemap.jpg`,
    name: 'Battlemap',
    kind: 'Custom skin',
    alt: 'The same game on a custom board with six-way symmetry, wearing the Battlemap skin: a star-shaped pole, a ring of olive rock with six red stronghold gates, and six curving ridges that sweep out to the rim, all printed over khaki hexagons',
    body: (
      <Paragraph>
        Now the board itself changes. This one is drawn from scratch with six-way symmetry: a ring wall of rock around
        the pole, six strongholds set into it as gates, and six ridges that curve out to the rim like the arms of a
        storm. The Battlemap skin prints it as a tactical map, with hexagons running straight across every border.
      </Paragraph>
    ),
  },
  {
    imageKey: `${IMAGES}/deep-space.jpg`,
    name: 'Deep space',
    kind: 'Custom skin',
    alt: 'The game on a star system board wearing the Deep space skin: a sun as the pole, four orbits as curved borders, two asteroid belts as rock, six worlds as strongholds (a lava world, an ocean world, a desert world, a gas giant, an ice world and a space station) and a purple and blue nebula behind it all',
    body: (
      <Paragraph>
        Deep space gets a map of its own: a star system seen from above. The sun is the pole, the orbits are the
        borders, two asteroid belts are the rock, and the six strongholds are worlds riding their orbits, from a lava
        planet to a space station.
      </Paragraph>
    ),
  },
  {
    imageKey: `${IMAGES}/knitted-quilt.jpg`,
    name: 'Knitted quilt',
    kind: 'Custom skin',
    alt: 'The game on a board that is simply a grid of squares, wearing the Knitted quilt skin: mustard knitting on the sand squares, red tartan on the rock squares, stitched denim strongholds and a white centre square',
    body: (
      <Paragraph>
        And because nothing stops you: a board that is simply a grid of squares, sewn together as a knitted quilt, with
        tartan rock and stitched denim strongholds.
      </Paragraph>
    ),
  },
];

export default function Post() {
  return (
    <>
      <Lead>
        Arrakis is a desert planet, but on dune.zone its board doesn&rsquo;t have to look like one, or even be Arrakis.
        A board skin changes how the map looks, and a board of your own changes the map itself.
      </Lead>
      <Paragraph>Here is one game in six looks, on Arrakis and on three boards drawn from scratch.</Paragraph>
      <SkinStory steps={STEPS} />
      <MoreLooksSection />
      <MakeSection />
      <BoardsSection />
      <TintsSection />
      <FactionsSection />
      <EndSection />
    </>
  );
}

function MoreLooksSection() {
  return (
    <Section title="Built in, and made by hand">
      <Paragraph>Three skins come with the table: Fancy, which you just saw, GF9 and Treachery Online.</Paragraph>
      <FigureRow
        figures={[
          {
            imageKey: `${IMAGES}/gf9.jpg`,
            alt: 'The table wearing the built-in GF9 skin, after the printed board: stone-grained parchment',
            aspect: SCREEN,
            caption: 'GF9',
          },

          {
            imageKey: `${IMAGES}/treachery.jpg`,
            alt: 'The table wearing the built-in Treachery Online skin: lit turbulence, pillowy sand and craggy rock',
            aspect: SCREEN,
            caption: 'Treachery Online',
          },
        ]}
      />
      <Paragraph>
        Every other look in this post is a custom skin. Three more of them on Arrakis, for good measure: a neon grid,
        blueprint paper, and the forges of Giedi Prime.
      </Paragraph>
      <FigureRow
        figures={[
          {
            imageKey: `${IMAGES}/synthwave.jpg`,
            alt: 'The table wearing the Synthwave skin: a glowing magenta grid on the sand, cyan contour lines on dark rock and amber strongholds',
            aspect: SCREEN,
            caption: 'Synthwave',
          },
          {
            imageKey: `${IMAGES}/blueprint.jpg`,
            alt: 'The table wearing the Blueprint skin: blueprint paper with a white grid on the sand, hatching on the rock and cross-hatching on the strongholds',
            aspect: SCREEN,
            caption: 'Blueprint',
          },
          {
            imageKey: `${IMAGES}/giedi-forge.jpg`,
            alt: 'The table wearing the Giedi forge skin: dark ash on the sand, rock split by glowing lava cracks, riveted steel strongholds and a molten Polar Sink',
            aspect: SCREEN,
            caption: 'Giedi forge',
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
        it. Each picture covers the whole board, a square of 2048 by 2048 pixels, but a terrain only shows its own
        picture inside its own territories. That is how Deep space paints a different world on each stronghold: the
        stronghold picture has each planet exactly where its stronghold sits on the star system board.
      </Paragraph>
      <Figure
        imageKey={`${IMAGES}/deep-space-pictures.jpg`}
        alt="The four pictures of the Deep space skin side by side: a nebula with stars and orbit lines for the sand, asteroid belts for the rock, six worlds for the strongholds and a sun for the pole"
        aspect={480 / 1992}
        caption="Deep space is these four pictures: sand, rock, stronghold and polar."
      />
      <Paragraph>
        A picture doesn&rsquo;t have to be that precise. A smaller picture repeats across the board, so a pattern that
        tiles, like the knitting or the hexagons, works at any size and on any board. The{' '}
        <a href="/downloads/custom-skin-kit.zip">skin kit</a> has an example of each picture to paint over, and a guide
        that shows where each terrain sits on Arrakis.
      </Paragraph>
      <Paragraph>
        Put your pictures online at an https address, then paste each address into the{' '}
        <PostLink to="/assets/$type/create" params={{ type: 'skin' }}>
          skin editor
        </PostLink>
        , which paints the board with them as you go. dune.zone keeps its own copy of each picture, so the skin keeps
        working even if the original goes away.
      </Paragraph>
      <Paragraph>
        Then add the skin to a ruleset. A ruleset can offer up to eight skins, and every game played with it lists them
        in the game menu, beside the built-in ones.
      </Paragraph>
      <FigureRow
        figures={[
          {
            imageKey: `${IMAGES}/skin-menu.jpg`,
            alt: "The game menu under This game's skins: Waterworld, Battlemap, Deep space, Synthwave, Blueprint, Giedi forge and Knitted quilt, each with its sand as a swatch, Deep space checked",
            aspect: SKIN_MENU,
            caption: "A ruleset's own skins.",
          },
          {
            imageKey: `${IMAGES}/deep-space.jpg`,
            alt: 'The Play table wearing the Deep space skin picked in that menu',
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

function BoardsSection() {
  return (
    <Section title="Draw the board, too">
      <Paragraph>
        The six-way board, the star system and the quilt grid are made in the{' '}
        <PostLink to="/blog/$postSlug" params={{ postSlug: 'dune-board-editor' }}>
          board editor
        </PostLink>
        , the same editor Arrakis is saved in. Here is how they came together.
      </Paragraph>
      <BulletList>
        <li>
          <strong>Draw the lines.</strong> A board starts as a circle, and every closed area between your lines and the
          rim becomes a territory. The six-way board is one sixth drawn with curves and repeated around the centre, the
          star system is four circles cut by short curves, and the grid is nothing but straight lines across and down.
        </li>
        <li>
          <strong>Give each territory a name and a type.</strong> Sand, rock, stronghold or polar. The type is what a
          skin paints, so rock turns to olive survey ground under Battlemap, asteroids under Deep space and tartan under
          the quilt.
        </li>
        <li>
          <strong>Use it in a ruleset.</strong> A ruleset picks the board its games are played on, next to the skins it
          offers.
        </li>
      </BulletList>
      <Paragraph>
        Symmetry is a choice, not a rule: draw the lines wherever your game needs them. If you keep the guide for the 18
        storm sectors on, every sixth of the map is three sectors wide, which makes a six-way board easy to line up.
      </Paragraph>
      <FigureRow
        figures={[
          {
            imageKey: `${IMAGES}/hexagon-board-plain.jpg`,
            alt: 'The Play table with the six-way board wearing the built-in Fancy skin: a white star-shaped pole, a ring wall of brown rock with six stronghold gates, and six curving rock ridges between wide sand ergs',
            aspect: SCREEN,
            caption: 'The six-way board, wearing Fancy.',
          },
          {
            imageKey: `${IMAGES}/star-system-board-plain.jpg`,
            alt: 'The Play table with the star system board wearing the built-in Fancy skin: a white round pole, four circular orbits cut by short curved borders, two rings of brown rock and six round strongholds on the orbits',
            aspect: SCREEN,
            caption: 'The star system, wearing Fancy.',
          },
          {
            imageKey: `${IMAGES}/grid-board-plain.jpg`,
            alt: 'The Play table with the grid board wearing the built-in Fancy skin: a checkerboard of sand and rock squares, four stronghold squares and a white centre square',
            aspect: SCREEN,
            caption: 'The grid board, wearing Fancy.',
          },
        ]}
      />
    </Section>
  );
}

function TintsSection() {
  return (
    <Section title="Tints: marking the map while you play">
      <Paragraph>
        Tints mark the map during a game. Open Territory tints in the table&rsquo;s tools, pick a colour and click
        territories to paint them. Everyone at the table sees the same tints.
      </Paragraph>
      <Figure
        imageKey={`${IMAGES}/tints-panel.jpg`}
        alt="The Territory tints panel: a Fremen deployment tint with its paintbrush on, a Shield Wall destroyed tint, the seven colours for a new tint and the two presets"
        aspect={398 / 836}
        caption="The Territory tints panel, painting Fremen deployment."
      />
      <Paragraph>
        A tint can be a see-through fill or an outline around its territories, and it can carry stickers such as a
        sietch, a city, a sandworm, a spice mine, an ornithopter, an explosion or a block. A table holds up to twelve
        tints, and you can hide one to keep it for later.
      </Paragraph>
      <Paragraph>
        Arrakis comes with two presets. Fremen deployment paints the Great Flat and every territory within two of it,
        where the Fremen may send their forces. Shield Wall destroyed darkens the Shield Wall and puts an explosion on
        it. A custom board gets them only if it has those territories.
      </Paragraph>
      <Figure
        imageKey={`${IMAGES}/tints-presets-board.jpg`}
        alt="Close-up of the Arrakis board with both presets laid: the Great Flat and its neighbours in see-through blue, and the Shield Wall darkened with an explosion sticker"
        aspect={CLOSE_UP}
        caption="Both presets on the board: Fremen deployment in blue, and the Shield Wall destroyed."
      />
    </Section>
  );
}

function FactionsSection() {
  return (
    <Section title="Tints for custom factions">
      <Paragraph>
        A tint means whatever your table says it means, and that makes tints handy for homebrew factions, whose rules
        often care about particular territories. Take{' '}
        <PostLink to="/factions/$factionId" params={{ factionId: 'smugglers' }}>
          Smugglers
        </PostLink>
        , a community faction by Argelius. Three of its rules point at the map:
      </Paragraph>
      <BulletList>
        <li>
          <strong>Start:</strong> &ldquo;5 Troops in any Rock Territory.&rdquo; An orange outline around every rock
          territory shows where they can go.
        </li>
        <li>
          <strong>Stowaways:</strong> extra troops may ship to a rock territory &ldquo;that has a Smuggler Icon.&rdquo;
          A table playing with those icons can paint them in, with an ornithopter on each.
        </li>
        <li>
          <strong>Unlicensed Harvesters:</strong> spice appears in sand territories without spice that hold Smuggler
          troops. A spice sticker marks where it goes at the end of the phase.
        </li>
      </BulletList>
      <Figure
        imageKey={`${IMAGES}/tints-smugglers.jpg`}
        alt="Close-up of the Arrakis board wearing the Waterworld skin with three tints: an orange outline around every rock territory, two rock territories filled orange with ornithopter stickers, and two sea territories in yellow with spice stickers"
        aspect={CLOSE_UP}
        caption="Smugglers' rules as tints, on the Waterworld skin."
      />
      <Paragraph>
        The same goes for any faction: its home territories, the strongholds it has put tokens in, or a territory one of
        its abilities has closed. Give each faction its own colour, and everyone can see at a glance whose marks are
        whose.
      </Paragraph>
    </Section>
  );
}

function EndSection() {
  return (
    <Section title="Your turn">
      <Paragraph>
        A board, four pictures and a few tints are all it takes to give a homebrew its own table. Here is every look
        from this post side by side.
      </Paragraph>
      <Figure
        imageKey={`${IMAGES}/all-looks.jpg`}
        alt="A grid of the same Dune game in twelve views: Arrakis with no skin, GF9, Fancy, Treachery Online and Waterworld, the six-way board wearing Battlemap, the star system wearing Deep space, Arrakis wearing Synthwave, Blueprint and Giedi forge, the grid board wearing Knitted quilt, and the six-way board wearing Fancy"
        aspect={ALL_LOOKS}
        caption="One game, eleven looks, four boards."
      />
    </Section>
  );
}
