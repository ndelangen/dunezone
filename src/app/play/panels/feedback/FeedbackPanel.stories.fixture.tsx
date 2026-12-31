import { panelMeta } from '../PanelFrame.stories.fixture';
import { PANEL_INFO } from '../panelInfo';
import { FeedbackPanel } from './FeedbackPanel';
import { useFeedback } from './useFeedback';

/** The Panel with its own draft, as the table holds it; `sendPlayFeedback` is the stories' to mock. */
export function FeedbackStory({ onReportBug }: Readonly<{ onReportBug: () => void }>) {
  return <FeedbackPanel feedback={useFeedback()} onReportBug={onReportBug} />;
}

export const feedbackPanelMeta = panelMeta(PANEL_INFO.feedback);
