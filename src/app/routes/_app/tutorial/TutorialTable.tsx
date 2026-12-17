import { useContext, useState } from 'react';
import type { ReactNode } from 'react';

import { sceneTableLens } from '@app/widgets/tutorial-guide/tableLens';
import { TutorialGuide } from '@app/widgets/tutorial-guide/TutorialGuide';

import type { TutorialChapter } from './chapters';
import type { ChapterScript, TablePlayers } from './chapterScripts/chapterScript';
import { seatTutorialPlayers, TutorialPlayersContext, useTutorialPlayers } from './players';
import type { TutorialViewer } from './players';
import { PracticeTable, useTutorialTable } from './practiceTable';
import setup from './setup/setup.json';
import { startAt } from './setup/tutorialSetup';
import type { TutorialSetup } from './setup/tutorialSetup';

/**
 * A built chapter as a player meets it: the rail with one task at a time beside the live table, and the table itself.
 * The camera returns to the whole table on Reset, tilted and backed all the way out, as the controls start afresh (GameTable).
 */
export default function ChapterPlay({
  chapter,
  script,
  notes,
  firstTask = 0,
  chaptersLink,
  nextLink,
  exit,
  viewer,
  tableOnly = false,
}: Readonly<{
  chapter: TutorialChapter;
  script: ChapterScript;
  notes: ReactNode;
  /** The task the chapter opens at, counted from 0. */
  firstTask?: number;
  chaptersLink: (props: object) => ReactNode;
  nextLink?: ((props: object) => ReactNode) | undefined;
  exit: ReactNode;
  viewer: TutorialViewer;
  /** The table alone, without the rail and its tasks, as the chapter's opening leaves it. */
  tableOnly?: boolean;
}>) {
  /* Reset starts the controls afresh as well, so a pinned panel from the last run cannot do a task for the player. */
  const [controlsEpoch, setControlsEpoch] = useState(0);
  const people = useTutorialPlayers(viewer);
  const fixedPlayers = useContext(TutorialPlayersContext);
  const [seated] = useState(() => seatTutorialPlayers(setup as unknown as TutorialSetup, people, script));
  /* Only the first opening starts at the linked task; Reset puts the rail back on task 1, so the rebuilt table opens from there too. */
  const [opening] = useState(() => {
    let next = firstTask;
    return (
      script.opening &&
      ((players: TablePlayers) => {
        script.opening?.(players, next);
        next = 0;
      })
    );
  });
  const { runtime, control } = useTutorialTable(
    seated,
    () => startAt(seated, script.checkpoint, window.location.origin, script),
    opening
  );
  const [tasks] = useState(() => script.tasks(control.snapshot, control.players, fixedPlayers ? () => 0 : Math.random));
  const identity = { rulesetName: 'Dreamrules', address: 'tutorial', page: `/tutorial/${chapter.slug}?step=1` };
  if (tableOnly) {
    /* With no rail to lead the eye, the table opens on the whole map, as Reset leaves it. */
    return (
      <PracticeTable
        runtime={runtime}
        title={chapter.title}
        exit={exit}
        identity={identity}
        onReady={() => document.querySelector<HTMLButtonElement>('[aria-label^="Focus on map"]')?.click()}
      />
    );
  }
  return (
    <TutorialGuide
      number={chapter.number}
      title={chapter.title}
      tasks={tasks}
      table={sceneTableLens}
      firstTask={firstTask}
      learned={script.learned}
      notes={notes}
      onReset={() => {
        control.reset();
        setControlsEpoch((epoch) => epoch + 1);
      }}
      chaptersLink={chaptersLink}
      nextLink={nextLink}
    >
      <PracticeTable
        runtime={runtime}
        title={chapter.title}
        exit={exit}
        controlsEpoch={controlsEpoch}
        identity={identity}
      />
    </TutorialGuide>
  );
}
