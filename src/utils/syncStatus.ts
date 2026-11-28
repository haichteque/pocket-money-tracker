/**
 * Tiny observable store for cloud sync health, so the UI can show whether
 * backup is working instead of failing silently.
 */
import { useSyncExternalStore } from 'react';

export type SyncState = 'off' | 'connecting' | 'synced' | 'error';

export interface SyncStatus {
  state: SyncState;
  /** Human-readable message when state is 'error'. */
  error: string | null;
}

const OFF: SyncStatus = { state: 'off', error: null };

const perCollection = new Map<string, SyncStatus>();
const listeners = new Set<() => void>();
let snapshot: SyncStatus = OFF;

function aggregate(): SyncStatus {
  const all = [...perCollection.values()];
  const failed = all.find((s) => s.state === 'error');
  if (failed) return failed;
  if (all.some((s) => s.state === 'connecting')) return { state: 'connecting', error: null };
  if (all.length > 0 && all.every((s) => s.state === 'synced')) return { state: 'synced', error: null };
  return OFF;
}

export function setSyncStatus(collection: string, status: SyncStatus): void {
  perCollection.set(collection, status);
  const next = aggregate();
  if (next.state === snapshot.state && next.error === snapshot.error) return;
  snapshot = next;
  listeners.forEach((l) => l());
}

export function describeSyncError(error: unknown): string {
  const code = (error as { code?: string } | null)?.code;
  if (code === 'permission-denied') {
    return 'Cloud backup is not allowed by your Firebase security rules. Update them as described in FIREBASE_SETUP.md.';
  }
  if (code === 'unavailable') return 'Cannot reach the cloud right now. Will retry.';
  return 'Cloud sync hit a problem. Will retry.';
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(subscribe, () => snapshot, () => OFF);
}
