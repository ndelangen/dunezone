// @vitest-environment jsdom

import { beforeEach, describe, expect, test, vi } from 'vite-plus/test';

const mocks = vi.hoisted(() => ({
  useQuery: vi.fn(),
  useAuth: vi.fn(),
}));

vi.mock('convex/react', () => ({
  useConvexAuth: mocks.useAuth,
  useConvex: () => undefined,
  useQuery: mocks.useQuery,
  useMutation: vi.fn(),
}));

import { renderHook } from '@testing-library/react';

import { useAccountBanState } from './accountBan';
import { storedAuthTokenKey } from './playTables';

const profile = {
  _id: 'profile-1',
  _creationTime: 1,
  user_id: 'user-1',
  username: 'Chani',
  slug: 'chani',
  created_at: '2026-08-05T00:00:00.000Z',
  updated_at: '2026-08-05T00:00:00.000Z',
};

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  mocks.useAuth.mockReturnValue({ isAuthenticated: true, isLoading: false });
});

describe('account access state', () => {
  test('reports pending until the signed-in account answers', () => {
    mocks.useQuery.mockReturnValue(undefined);
    const { result } = renderHook(() => useAccountBanState());
    expect(result.current).toEqual({ pending: true, banned: false });
  });

  test('waits while Convex Auth reads a stored token', () => {
    localStorage.setItem(storedAuthTokenKey(), 'stored-jwt');
    mocks.useAuth.mockReturnValue({ isAuthenticated: false, isLoading: true });
    mocks.useQuery.mockReturnValue(undefined);
    const { result } = renderHook(() => useAccountBanState());
    expect(result.current).toEqual({ pending: true, banned: false });
  });

  test('a browser without a stored token keeps the page while Convex Auth loads', () => {
    mocks.useAuth.mockReturnValue({ isAuthenticated: false, isLoading: true });
    mocks.useQuery.mockReturnValue(undefined);
    const { result } = renderHook(() => useAccountBanState());
    expect(result.current).toEqual({ pending: false, banned: false });
  });

  test('a live ban tells the root to replace the page', () => {
    mocks.useQuery.mockReturnValue({ userId: 'user-1', profile, isAdmin: false, isBanned: false });
    const { result, rerender } = renderHook(() => useAccountBanState());
    expect(result.current).toEqual({ pending: false, banned: false });
    mocks.useQuery.mockReturnValue({ userId: null, profile: null, isAdmin: false, isBanned: true });
    rerender();
    expect(result.current).toEqual({ pending: false, banned: true });
  });

  test('an anonymous browser does not wait for a profile query', () => {
    mocks.useAuth.mockReturnValue({ isAuthenticated: false, isLoading: false });
    mocks.useQuery.mockReturnValue(undefined);
    const { result } = renderHook(() => useAccountBanState());
    expect(result.current).toEqual({ pending: false, banned: false });
  });
});
