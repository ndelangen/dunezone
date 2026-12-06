/// <reference types="vite/client" />
/* @vitest-environment edge-runtime */

import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';

import { HOMEPAGE_LEASE_MS, HOMEPAGE_TICKET_TTL_MS } from '../src/shared/homepage/protocol';
import { api } from './_generated/api';
import { playPerson, playTest } from './play.test.fixture';
import { transactionNow } from './testClock.test.fixture';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

async function visitor() {
  const t = playTest();
  const person = await t.run((ctx) => playPerson(ctx, 'Visitor'));
  return { t, person, member: t.withIdentity({ subject: person.subject }) };
}

test('only a live signed-in visitor can issue a single-use homepage ticket', async () => {
  const { t, person, member } = await visitor();
  expect(await t.mutation(api.homepageAdmission.issueTicket, {})).toBeNull();
  const issued = await member.mutation(api.homepageAdmission.issueTicket, {});
  expect(issued).not.toBeNull();
  const admission = await t.mutation(api.homepageAdmission.redeemTicket, issued!);
  expect(admission).toEqual({
    allowed: true,
    avatarUrl: null,
    userKey: person.userId,
    leaseUntil: transactionNow(HOMEPAGE_LEASE_MS),
    issuedAt: transactionNow(),
  });
  expect(await t.mutation(api.homepageAdmission.redeemTicket, issued!)).toEqual({ allowed: false });
  expect(await t.run((ctx) => ctx.db.query('homepage_tickets').collect())).toEqual([]);
});

test('logout between issue and redemption cancels the editing grant', async () => {
  const { t, person, member } = await visitor();
  const issued = await member.mutation(api.homepageAdmission.issueTicket, {});
  await t.run((ctx) => ctx.db.delete(person.sessionId));
  expect(await t.mutation(api.homepageAdmission.redeemTicket, issued!)).toEqual({ allowed: false });
});

test('expired tickets cannot grant a fresh lease', async () => {
  const { t, member } = await visitor();
  const issued = await member.mutation(api.homepageAdmission.issueTicket, {});
  vi.advanceTimersByTime(HOMEPAGE_TICKET_TTL_MS + 1);
  expect(await t.mutation(api.homepageAdmission.redeemTicket, issued!)).toEqual({ allowed: false });
});

test('the editing lease cannot outlast the auth session', async () => {
  const { t, person, member } = await visitor();
  const expiry = Date.now() + 5000;
  await t.run((ctx) => ctx.db.patch(person.sessionId, { expirationTime: expiry }));
  const issued = await member.mutation(api.homepageAdmission.issueTicket, {});
  expect(await t.mutation(api.homepageAdmission.redeemTicket, issued!)).toEqual({
    allowed: true,
    userKey: person.userId,
    avatarUrl: null,
    leaseUntil: expiry,
    issuedAt: transactionNow(),
  });
});

test('invalid ticket traffic cannot spend a valid visitor renewal budget', async () => {
  const { t, member } = await visitor();
  for (let n = 0; n < 60; n++) {
    expect(await t.mutation(api.homepageAdmission.redeemTicket, { ticket: n.toString(16).padStart(64, '0') })).toEqual({
      allowed: false,
    });
  }
  const issued = await member.mutation(api.homepageAdmission.issueTicket, {});
  expect(await t.mutation(api.homepageAdmission.redeemTicket, issued!)).toMatchObject({ allowed: true });
});

test('the shared hand avatar comes from the authenticated profile', async () => {
  const { t, person, member } = await visitor();
  const avatarUrl = 'https://dune.zone/avatar/visitor.webp';
  await t.run(async (ctx) => {
    const profile = await ctx.db
      .query('profiles')
      .withIndex('by_user_id', (q) => q.eq('user_id', person.userId))
      .unique();
    await ctx.db.patch(profile!._id, { avatar: { source_url: avatarUrl } });
  });
  const issued = await member.mutation(api.homepageAdmission.issueTicket, {});
  expect(await t.mutation(api.homepageAdmission.redeemTicket, issued!)).toMatchObject({ allowed: true, avatarUrl });
});
