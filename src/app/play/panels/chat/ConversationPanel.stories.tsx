import preview from '@sb/preview';
import { expect, within } from 'storybook/test';

import { PANEL_INFO } from '../panelInfo';
import {
  conversationPanelMeta,
  erasedChatArgs,
  pendingMessage,
  playerChatArgs,
  savedPage,
  spectatorTableChatArgs,
  tableChatArgs,
  tableChatNamingArgs,
  tableChatWhispersArgs,
} from './ConversationPanel.stories.fixture';

/*
 * A chat panel on its own, as seat 2 sees it: the conversation's saved history, the viewer's messages on their way, and the composer.
 * Each story shows one state of one conversation.
 */
const meta = preview.meta({ ...conversationPanelMeta, title: 'Play/Panels/Chat' });

/** A private chat with Central, with earlier messages still to load above the newest fifty. */
export const WithAPlayer = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Shall we keep the southern route open?')).toBeVisible();
  },
});

/** The table's chat: behind each writer's name, their faction's token and name. */
export const WithTheTable = meta.story({
  args: tableChatArgs(),
  parameters: { panelInfo: { ...PANEL_INFO.tableChat, fill: true } },
  play: async ({ canvas, canvasElement, args }) => {
    await expect(canvas.getByText('Who is bidding on this one?')).toBeVisible();
    /* Each message names its writer's faction beside the faction's token face as it lies on the table. */
    const headers = [...canvasElement.querySelectorAll<HTMLElement>('[data-message-sender]')];
    await expect(headers).toHaveLength(args.page!.entries.length);
    for (const header of headers) {
      const token = args.senders![header.dataset.messageSender!]!;
      await expect(within(header).getByText(token.name)).toBeVisible();
      await expect(header.querySelector('img')).toHaveAttribute('src', token.src);
    }
  },
});

/**
 * A game that announces private messages: between the table's messages, a quiet line says who wrote to whom, never what.
 * The same line is never written twice in a row: several notes in a row from one faction to the same other read as one line.
 */
export const WithWhisperNotices = meta.story({
  args: tableChatWhispersArgs(),
  parameters: { panelInfo: { ...PANEL_INFO.tableChat, fill: true } },
  play: async ({ canvasElement }) => {
    const lines = [...canvasElement.querySelectorAll<HTMLElement>('[data-whisper-line]')];
    await expect(lines).toHaveLength(3);
    /* The same writer to the same reader three times in a row is written once. */
    await expect(lines[1]!.textContent).not.toMatch(/×/);
  },
});

/**
 * The table's chat as a spectator reads it: every message and whisper notice the seats see, and in place of the composer a quiet line, as a spectator never writes there.
 */
export const Spectating = meta.story({
  args: spectatorTableChatArgs(),
  parameters: { panelInfo: { ...PANEL_INFO.tableChat, fill: true } },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('Who is bidding on this one?')).toBeVisible();
    await expect(canvasElement.querySelectorAll('[data-whisper-line]')).toHaveLength(3);
    await expect(canvas.getByText('You are watching. Only seated players write here.')).toBeVisible();
    await expect(canvas.queryByRole('textbox')).toBeNull();
  },
});

/** A private chat in a game that announces private messages: above the composer, a quiet line says the table sees that a message went. */
export const AnnouncedToTheTable = meta.story({
  args: { announced: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Everyone at the table sees that you wrote here, never what.')).toBeVisible();
  },
});

/** Typing @ at the table suggests every other seat: its faction, with its token and player beside it. */
export const SuggestsMentions = meta.story({
  args: tableChatArgs(),
  parameters: { panelInfo: { ...PANEL_INFO.tableChat, fill: true } },
  play: async ({ canvas, args, userEvent }) => {
    await userEvent.type(canvas.getByRole('textbox', { name: 'Message' }), '@');
    const options = await within(document.body).findAllByRole('option');
    await expect(options.map((option) => option.textContent)).toEqual(
      args.mentions!.filter((mention) => !mention.own).map((mention) => `${mention.label}${mention.detail ?? ''}`)
    );
  },
});

/** A message that names a seat after an @ underlines it; hovering it, or a writer's token, shows the seat's card (see Mention card). */
export const NamesASeat = meta.story({
  args: tableChatNamingArgs(),
  parameters: { panelInfo: { ...PANEL_INFO.tableChat, fill: true } },
  play: async ({ canvasElement }) => {
    const named = canvasElement.querySelector<HTMLElement>('[data-mention]');
    await expect(named).toBeVisible();
    await expect(named!.textContent).toMatch(/^@/);
  },
});

/** Nobody has written yet. */
export const Empty = meta.story({
  args: { page: savedPage([]) },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('No messages yet.')).toBeVisible();
  },
});

/** The viewer cleared the table's chat, so its empty history says so; everyone else still has every message. */
export const Cleared = meta.story({
  args: { ...tableChatArgs(), page: savedPage([]), cleared: true },
  parameters: { panelInfo: { ...PANEL_INFO.tableChat, fill: true } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('You cleared this chat.')).toBeVisible();
  },
});

/**
 * Central erased this private chat for both players: every earlier message went for seat 2 too, and a quiet line names the faction that erased it, with what was written since below it.
 */
export const ErasedByTheOtherSide = meta.story({
  args: erasedChatArgs('peer'),
  play: async ({ canvas, canvasElement, args }) => {
    const line = canvasElement.querySelector<HTMLElement>('[data-erase-line]');
    await expect(line).toBeVisible();
    await expect(line!.textContent).toContain(`${args.page!.entries[0]!.author} erased this chat.`);
    /* What was written since the erase still shows below the line. */
    await expect(canvas.getByText(args.page!.entries[1]!.text)).toBeVisible();
  },
});

/** Seat 2 erased this private chat itself: the same line, in its own words. */
export const ErasedByTheViewer = meta.story({
  args: erasedChatArgs('viewer'),
  play: async ({ canvas }) => {
    await expect(canvas.getByText('You erased this chat.')).toBeVisible();
  },
});

/** The history is loading for the first time. */
export const Loading = meta.story({
  args: { page: { entries: [], more: false, load: { state: 'loading', requestId: 'history-one', before: 0 } } },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Loading messages...')).toBeVisible();
  },
});

/** The history could not be loaded, and can be asked for again. */
export const HistoryFailed = meta.story({
  args: {
    page: { entries: [], more: false, load: { state: 'failed', error: 'The history could not be read.', before: 0 } },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Retry history' })).toBeVisible();
  },
});

/** The viewer's message waits to be saved. */
export const Pending = meta.story({
  args: { pending: [pendingMessage({ state: 'sent' })] },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Pending')).toBeVisible();
  },
});

/** The viewer's message could not be saved: the reason, and a way to send it again. */
export const FailedSend = meta.story({
  args: { pending: [pendingMessage({ state: 'failed', error: 'The message could not be saved.' })] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('alert')).toHaveTextContent('The message could not be saved.');
  },
});

/** The table is out of reach: what the viewer writes waits until it is back. */
export const Offline = meta.story({
  args: { ...playerChatArgs(), online: false, pending: [pendingMessage({ state: 'unsent' })] },
  play: async ({ canvas }) => {
    await expect(canvas.getByText(/^Offline\. Pending messages will send/)).toBeVisible();
  },
});
