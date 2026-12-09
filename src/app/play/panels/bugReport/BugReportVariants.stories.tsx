import preview from '@sb/preview';

import { variantStory } from './BugReport.stories.fixture';
import { AttachmentPreviewForm } from './variants/AttachmentPreviewForm';
import { PickWhatHappenedForm } from './variants/PickWhatHappenedForm';
import { QuickNoteForm } from './variants/QuickNoteForm';
import { ThreeQuestionsForm } from './variants/ThreeQuestionsForm';
import { TidiedForm } from './variants/TidiedForm';

/*
 * Five designs for the Report a bug Panel, side by side for the product owner to pick one.
 * Each runs on the live form's draft and operations, with the fixture's browser, settings and logs as what gets attached.
 * None is on the live table.
 */
const meta = preview.meta({ title: 'Play/Panels/Bug reports/Variants' });

/** One field and a "Send public report" button; the disclosure is behind the (?), and what is attached opens on a press. */
export const QuickNote = meta.story({ name: 'A · Quick note', render: variantStory(QuickNoteForm) });

/** A press on a common problem fills the report's first line; words are optional. */
export const PickWhatHappened = meta.story({
  name: 'B · Pick what happened',
  render: variantStory(PickWhatHappenedForm),
});

/** Three guided questions, joined into the description, over a one-line summary of what is attached. */
export const ThreeQuestions = meta.story({ name: 'C · Three questions', render: variantStory(ThreeQuestionsForm) });

/** The words on top, then what is attached in two columns, each with a (?) saying why it helps; a short checkbox. */
export const AttachmentPreview = meta.story({
  name: 'D · Attachment preview',
  render: variantStory(AttachmentPreviewForm),
});

/** Today's form with the long disclosure cut to one line and the rest behind a (?). */
export const TodaysFormTidied = meta.story({ name: "E · Today's form, tidied", render: variantStory(TidiedForm) });
