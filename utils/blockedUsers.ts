/**
 * In-memory blocked-user set for Online Mode. Loaded from GET /api/online/blocks
 * while signed in, updated immediately on block/unblock, and cleared on sign-out.
 */

import {
  blockPlayer,
  fetchBlockedUsers,
  unblockPlayer,
  type ModerationRequestOptions,
} from "./moderation";

type Listener = () => void;

let blockedUserIds: ReadonlySet<string> = new Set();
const listeners = new Set<Listener>();

function emit(): void {
  for (const listener of listeners) listener();
}

function snapshotFrom(ids: Iterable<string>): ReadonlySet<string> {
  return new Set(
    [...ids].filter((id): id is string => typeof id === "string" && id.trim().length > 0).map((id) => id.trim()),
  );
}

export function getBlockedUserIds(): ReadonlySet<string> {
  return blockedUserIds;
}

export function subscribeBlockedUsers(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setBlockedUserIds(ids: Iterable<string>): void {
  blockedUserIds = snapshotFrom(ids);
  emit();
}

export function addBlockedUserId(userId: string): void {
  const id = userId.trim();
  if (!id || blockedUserIds.has(id)) return;
  const next = new Set(blockedUserIds);
  next.add(id);
  blockedUserIds = next;
  emit();
}

export function removeBlockedUserId(userId: string): void {
  const id = userId.trim();
  if (!id || !blockedUserIds.has(id)) return;
  const next = new Set(blockedUserIds);
  next.delete(id);
  blockedUserIds = next;
  emit();
}

export function clearBlockedUserIds(): void {
  if (blockedUserIds.size === 0) return;
  blockedUserIds = new Set();
  emit();
}

export function resetBlockedUsersForTests(): void {
  blockedUserIds = new Set();
  listeners.clear();
}

export async function loadBlockedUsers(options: ModerationRequestOptions = {}): Promise<string[]> {
  const ids = await fetchBlockedUsers(options);
  setBlockedUserIds(ids);
  return ids;
}

export async function blockUserAndRemember(
  userId: string,
  options: ModerationRequestOptions = {},
): Promise<void> {
  addBlockedUserId(userId);
  try {
    await blockPlayer(userId, options);
  } catch (error) {
    removeBlockedUserId(userId);
    throw error;
  }
}

export async function unblockUserAndRemember(
  userId: string,
  options: ModerationRequestOptions = {},
): Promise<void> {
  removeBlockedUserId(userId);
  try {
    await unblockPlayer(userId, options);
  } catch (error) {
    addBlockedUserId(userId);
    throw error;
  }
}
