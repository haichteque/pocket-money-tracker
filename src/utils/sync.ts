/**
 * Merge + Firestore backup helpers for syncing entries/loans to the cloud.
 */
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '@/utils/firebase';
import type { Entry, Loan } from '@/types';

export interface UserBackup {
  entries?: Entry[];
  loans?: Loan[];
}

/**
 * Union two arrays by id, keeping whichever side has the newer `updatedAt`.
 * Ties keep the local item. Does not propagate deletions (no tombstones) —
 * an item removed on another device can reappear via merge; accepted
 * limitation of the simple whole-array backup model.
 */
export function mergeById<T extends { id: string; updatedAt: string }>(
  local: T[],
  remote: T[]
): T[] {
  const byId = new Map<string, T>();
  for (const item of local) byId.set(item.id, item);
  for (const item of remote) {
    const existing = byId.get(item.id);
    if (!existing || new Date(item.updatedAt).getTime() > new Date(existing.updatedAt).getTime()) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values());
}

/**
 * Returns null when there is no backup yet. Throws if the backup could not be
 * read, so callers never mistake a failed fetch for an empty backup.
 */
export async function fetchUserBackup(uid: string): Promise<UserBackup | null> {
  if (!db) return null;
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) return null;
  const data = snap.data();
  return { entries: data.entries ?? [], loans: data.loans ?? [] };
}

export async function pushUserBackup(uid: string, partial: UserBackup): Promise<void> {
  if (!db) return;
  try {
    await setDoc(doc(db, 'users', uid), partial, { merge: true });
  } catch (error) {
    console.error('Failed to push cloud backup:', error);
  }
}
