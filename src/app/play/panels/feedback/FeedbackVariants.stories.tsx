import preview from '@sb/preview';
import { fn } from 'storybook/test';

import { panelMeta } from '../PanelFrame.stories.fixture';
import { ChooseFirst, KindFirst, LineUnderneath, NoticeOnTop, TwoQuestions } from './FeedbackVariants';

/* Design round: five layouts of the "Feedback to the developer" Panel, each in the Panel's own frame. */
const meta = preview.meta({
  ...panelMeta({
    key: 'feedback',
    label: 'Feedback to the developer',
    topic: 'feedback',
    description: 'Tell the developer what you think of Play. Report anything broken with Report a bug.',
  }),
  title: 'Play/Panels/Feedback design round',
  component: NoticeOnTop,
  args: { onSend: fn(), onReportBug: fn() },
});

/** Recommended: a notice at the top sends bugs away, then one field and one button. */
export const NoticeAtTheTop = meta.story({});

/** The field first, and the bug report as a line under the button. */
export const BugLineUnderneath = meta.story({ render: (args) => <LineUnderneath {...args} /> });

/** Pick a kind first; "Something is broken" leads to the bug report. */
export const PickAKind = meta.story({ render: (args) => <KindFirst {...args} /> });

/** Two short questions under the notice. */
export const TwoShortQuestions = meta.story({ render: (args) => <TwoQuestions {...args} /> });

/** Feedback or bug as the first choice, then the field. */
export const FeedbackOrBugFirst = meta.story({ render: (args) => <ChooseFirst {...args} /> });
