import { Anchor } from '@mantine/core';
import { SKIN_KIT_URL } from '@shared/boards/skins/skinKit';
import { Section } from '@ui/block/Section';

import { BulletList, Figure, FigureRow, Lead, Paragraph, PostLink } from '../postContent';
import { SkinStory } from './boardSkins/SkinStory';
import type { SkinStep } from './boardSkins/SkinStory';

const IMAGES = '/web/blog/custom-dune-board-skins';
/** Every table screenshot in this post is a 1376 by 860 crop of the real Play table, the same shape as a 1440 by 900 frame. */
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
    body: <Paragraph>Arrakis as saved, in flat colours: sand, rock, strongholds and the Polar Sink.</Paragraph>,
  },
  {
    imageKey: `${IMAGES}/fancy.jpg`,
    name: 'Fancy',
    kind: 'Built in',
    alt: 'The same table wearing the built-in Fancy skin: a painted relief map with dune ripples, lit cliffs and walled strongholds',
    body: (
      <Paragraph>
        Fancy, one of the three built-in skins. Each player picks their own skin in the game menu; nobody else&rsquo;s
        view changes.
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
        A custom skin on the same Arrakis. Sand is sea, rock is islands, strongholds are harbour towns and the Polar
        Sink is pack ice.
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
        A different board: six-way symmetric, with a rock wall around the pole, six strongholds set into the wall and
        six ridges running out to the rim. The Battlemap skin lays hexes over all of it.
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
        A board shaped like a star system. The sun is the pole, the orbits are borders, the asteroid belts are rock, and
        each stronghold is a planet or a station.
      </Paragraph>
    ),
  },
  {
    imageKey: `${IMAGES}/knitted-quilt.jpg`,
    name: 'Knitted quilt',
    kind: 'Custom skin',
    alt: 'The game on a board that is simply a grid of squares, wearing the Knitted quilt skin: mustard knitting on the sand squares, red tartan on the rock squares, stitched denim strongholds and a white centre square',
    body: <Paragraph>A board that is just a grid of squares, under a knitted quilt.</Paragraph>,
  },
];

export default function Post() {
  return (
    <>
      <Lead>
        On the dune.zone Play table, a board skin changes how the map looks, and a custom board changes the map itself.
        You can make both. Scroll through one game in six looks, then read how each part is made.
      </Lead>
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
    <Section title="More skins">
      <Paragraph>Next to Fancy, the table has two more built-in skins: GF9 and Treachery Online.</Paragraph>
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
      <Paragraph>And three more custom skins on Arrakis:</Paragraph>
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
        A skin is four pictures: sand, rock, stronghold and, optionally, polar. Each is a 2048 by 2048 square laid over
        the whole board, and every territory shows the picture for its type. If you know where the strongholds are, you
        can paint something on each one. That is how Deep space puts a planet on every stronghold.
      </Paragraph>
      <Figure
        imageKey={`${IMAGES}/deep-space-pictures.jpg`}
        alt="The four pictures of the Deep space skin side by side: a nebula with stars and orbit lines for the sand, asteroid belts for the rock, six worlds for the strongholds and a sun for the pole"
        aspect={480 / 1992}
        caption="The four pictures of Deep space: sand, rock, stronghold and polar."
      />
      <Paragraph>
        Smaller pictures repeat across the board, so a tiling pattern like the hexes or the knitting works on any board.
        The <Anchor href={SKIN_KIT_URL}>skin kit</Anchor> has a template for each picture and a guide to where each
        terrain sits on Arrakis.
      </Paragraph>
      <Paragraph>
        Upload the pictures anywhere with an https address and paste the addresses into the{' '}
        <PostLink to="/assets/$type/create" params={{ type: 'skin' }}>
          skin editor
        </PostLink>
        , which previews the board as you go. dune.zone stores its own copy of each picture.
      </Paragraph>
      <Paragraph>
        Add the skin to a ruleset, up to eight per ruleset, and it shows up in the game menu of every game played with
        that ruleset.
      </Paragraph>
      <FigureRow
        figures={[
          {
            imageKey: `${IMAGES}/skin-menu.jpg`,
            alt: "The game menu under This game's skins: Waterworld, Battlemap, Deep space, Synthwave, Blueprint, Giedi forge and Knitted quilt, each with its sand as a swatch, Deep space checked",
            aspect: SKIN_MENU,
            caption: 'The game menu.',
          },
          {
            imageKey: `${IMAGES}/deep-space.jpg`,
            alt: 'The Play table wearing the Deep space skin picked in that menu',
            aspect: SCREEN,
            caption: 'Deep space, picked from it.',
          },
        ]}
      />
      <Paragraph>
        Borders, troops, spice and cards are drawn on top of the skin. Borders are dark, so very dark pictures, like
        Giedi forge, make them harder to see.
      </Paragraph>
    </Section>
  );
}

function BoardsSection() {
  return (
    <Section title="Make your own board">
      <Paragraph>
        Boards are drawn in the{' '}
        <PostLink to="/blog/$postSlug" params={{ postSlug: 'dune-board-editor' }}>
          board editor
        </PostLink>
        , where Arrakis is saved too.
      </Paragraph>
      <BulletList>
        <li>
          <strong>Draw lines across the circle.</strong> Every closed area between your lines and the rim becomes a
          territory. The star system is four circles cut by short curves; the grid is straight lines.
        </li>
        <li>
          <strong>Give each territory a name and a type:</strong> sand, rock, stronghold or polar. Skins paint by type,
          so the same rock is asteroids under Deep space and tartan under the quilt.
        </li>
        <li>
          <strong>Pick the board in a ruleset,</strong> next to its skins.
        </li>
      </BulletList>
      <FigureRow
        figures={[
          {
            imageKey: `${IMAGES}/hexagon-board-plain.jpg`,
            alt: 'The Play table with the six-way board wearing the built-in Fancy skin: a white star-shaped pole, a ring wall of brown rock with six stronghold gates, and six curving rock ridges between wide sand ergs',
            aspect: SCREEN,
            caption: 'The six-way board in Fancy.',
          },
          {
            imageKey: `${IMAGES}/star-system-board-plain.jpg`,
            alt: 'The Play table with the star system board wearing the built-in Fancy skin: a white round pole, four circular orbits cut by short curved borders, two rings of brown rock and six round strongholds on the orbits',
            aspect: SCREEN,
            caption: 'The star system in Fancy.',
          },
          {
            imageKey: `${IMAGES}/grid-board-plain.jpg`,
            alt: 'The Play table with the grid board wearing the built-in Fancy skin: a checkerboard of sand and rock squares, four stronghold squares and a white centre square',
            aspect: SCREEN,
            caption: 'The grid in Fancy.',
          },
        ]}
      />
    </Section>
  );
}

function TintsSection() {
  return (
    <Section title="Tints">
      <Paragraph>
        Territory tints, in the table&rsquo;s tools, mark territories during a game. Pick a colour and click
        territories; everyone at the table sees the result.
      </Paragraph>
      <Figure
        imageKey={`${IMAGES}/tints-panel.jpg`}
        alt="The Territory tints panel: a Fremen deployment tint with its paintbrush on, a Shield Wall destroyed tint, the seven colours for a new tint and the two presets"
        aspect={398 / 836}
        caption="The Territory tints panel."
      />
      <Paragraph>
        A tint is a see-through fill or an outline, with optional stickers such as a sietch, a sandworm, a spice mine or
        an explosion. A table holds up to twelve tints, and hidden ones stay saved.
      </Paragraph>
      <Paragraph>
        Arrakis has two presets: Fremen deployment, which covers the Great Flat and every territory within two of it,
        and Shield Wall destroyed. A custom board only gets them if it has those territories.
      </Paragraph>
      <Figure
        imageKey={`${IMAGES}/tints-presets-board.jpg`}
        alt="Close-up of the Arrakis board with both presets laid: the Great Flat and its neighbours in see-through blue, and the Shield Wall darkened with an explosion sticker"
        aspect={CLOSE_UP}
        caption="Both presets: Fremen deployment in blue, the Shield Wall darkened."
      />
    </Section>
  );
}

function FactionsSection() {
  return (
    <Section title="Tints for custom factions">
      <Paragraph>
        Homebrew factions often have rules about particular territories, and tints can show them on the map.{' '}
        <PostLink to="/factions/$factionId" params={{ factionId: 'smugglers-original' }}>
          Smugglers
        </PostLink>
        , a community faction by Argelius, has three:
      </Paragraph>
      <BulletList>
        <li>
          <strong>Start:</strong> &ldquo;5 Troops in any Rock Territory&rdquo;. An orange outline marks every rock
          territory.
        </li>
        <li>
          <strong>Stowaways:</strong> when another player ships, one free troop may go to a rock territory &ldquo;that
          has a Smuggler Icon&rdquo;. A filled tint with an ornithopter sticker marks those.
        </li>
        <li>
          <strong>Unlicensed Harvesters:</strong> spice appears in sand territories with no spice that hold Smuggler
          troops. A spice sticker marks where it will land.
        </li>
      </BulletList>
      <Figure
        imageKey={`${IMAGES}/tints-smugglers.jpg`}
        alt="Close-up of the Arrakis board wearing the Waterworld skin with three tints: an orange outline around every rock territory, two rock territories filled orange with ornithopter stickers, and two sea territories in yellow with spice stickers"
        aspect={CLOSE_UP}
        caption="Smugglers' rules as tints, on Waterworld."
      />
    </Section>
  );
}

function EndSection() {
  return (
    <Section title="All the looks">
      <Paragraph>Every look in this post, side by side.</Paragraph>
      <Figure
        imageKey={`${IMAGES}/all-looks.jpg`}
        alt="A grid of the same Dune game in twelve views: Arrakis with no skin, GF9, Fancy, Treachery Online and Waterworld, the six-way board wearing Battlemap, the star system wearing Deep space, Arrakis wearing Synthwave, Blueprint and Giedi forge, the grid board wearing Knitted quilt, and the six-way board wearing Fancy"
        aspect={ALL_LOOKS}
        caption="Eleven looks on four boards."
      />
    </Section>
  );
}
