import { db } from '@db/storybook';

export const feedbackPath = '/admin/feedback';

/** Three messages from the story viewer, one of each kind, sent a few hours to a few days ago. */
export const playerFeedback = {
  database: db((baseline) => {
    const sender = baseline.profiles[0]!.user_id;
    const hoursAgo = (hours: number) => Date.now() - hours * 3_600_000;
    baseline.play_feedback.push(
      {
        kind: 'idea',
        text: 'Let the storm marker show where it will stop if the dial is the same as last turn.',
        sent_by: sender,
        created_at: hoursAgo(3),
      },
      {
        kind: 'praise',
        text: 'The spice blow is lovely to watch.\nEverybody at the table went quiet for it.',
        sent_by: sender,
        created_at: hoursAgo(30),
        issue_url: 'https://github.com/ndelangen/dunezone/issues/1',
      },
      {
        kind: 'friction',
        text: 'I kept looking for my traitor cards in the wrong Panel.',
        sent_by: sender,
        created_at: hoursAgo(80),
      }
    );
  }),
};
