import preview from '@sb/preview';
import { LabeledAction } from '@ui/control/LabeledAction';
import { ArrowRight, Video } from 'lucide-react';

import { Invitation } from './Invitation';

const meta = preview.meta({
  title: 'Invitation',
  component: Invitation,
  parameters: { layout: 'padded' },
  globals: { backgrounds: { value: 'dark', grid: false } },
});

/** What to do next, under a page's own content. */
export const Default = meta.story({
  args: {
    label: 'Suggest a video',
    icon: <Video />,
    title: 'Know a video that belongs here?',
    children: 'Paste its YouTube or Twitch link and it shows here right away.',
    action: (
      <LabeledAction emphasis="strong" icon={<ArrowRight size={17} />}>
        Post a video
      </LabeledAction>
    ),
  },
});
