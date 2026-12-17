import { lazy } from 'react';
import type { ReactNode } from 'react';

import { ArrakisBoardSeedProvider, useArrakisBoard } from '@db/arrakis';
import { useCurrentProfile } from '@db/profiles';

import type { TutorialChapter } from './chapters';
import { CHAPTER_SCRIPTS } from './chapterScripts/scripts';

const ChapterPlay = lazy(() => import('./TutorialTable'));
const LobbyPlay = lazy(() => import('./LobbyChapter'));

/** Only a practice session needs the viewer, the current Arrakis board and the chapter's tasks. */
export default function ChapterPractice({
  loading,
  tableOnly,
  ...props
}: Readonly<{
  chapter: TutorialChapter;
  firstTask: number;
  tableOnly: boolean;
  notes: ReactNode;
  exit: ReactNode;
  chaptersLink: (props: object) => ReactNode;
  nextLink: ((props: object) => ReactNode) | undefined;
  loading: ReactNode;
}>) {
  const { data: viewer } = useCurrentProfile();
  const arrakis = useArrakisBoard();
  const script = CHAPTER_SCRIPTS[props.chapter.slug]!;
  if (viewer === undefined || arrakis === undefined) {
    return loading;
  }
  const key = viewer?.slug ?? 'guest';
  /* The practice table applies its opening moves on mount. Give it the territories on its first render. */
  return (
    <ArrakisBoardSeedProvider seed={arrakis}>
      {'page' in script ? (
        <LobbyPlay key={key} {...props} viewer={viewer} script={script} />
      ) : (
        <ChapterPlay key={key} {...props} viewer={viewer} script={script} tableOnly={tableOnly} />
      )}
    </ArrakisBoardSeedProvider>
  );
}
