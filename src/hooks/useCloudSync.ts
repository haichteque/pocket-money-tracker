/**
 * Keeps one collection (entries or loans) in two-way sync with Firestore
 * while a user is signed in.
 *
 * - A live listener merges remote changes (including deletions) into local
 *   state as they happen.
 * - Local changes are uploaded per record, only after the first remote merge
 *   (so a fresh device can never overwrite the cloud with empty data), and
 *   each upload is a transaction so stale data can't beat newer data.
 * - Failed uploads are retried with backoff; local use is never blocked.
 * - If a different account signs in on this device, the previous account's
 *   local data is cleared first so it can't leak into the new account.
 */
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { db } from '@/utils/firebase';
import { pushRecord, subscribeRecords, type CollectionName } from '@/utils/cloudSync';
import { getSyncOwner, setSyncOwner } from '@/utils/storage';
import { describeSyncError, setSyncStatus } from '@/utils/syncStatus';
import {
  mergeCollection,
  recordId,
  recordsToPush,
  recordTime,
  type Collection,
  type SyncRecord,
  type Syncable,
} from '@/utils/syncMerge';

const RETRY_BASE_MS = 5_000;
const RETRY_MAX_MS = 5 * 60_000;

interface Options<T extends Syncable> {
  name: CollectionName;
  items: T[];
  tombstones: Collection<T>['tombstones'];
  isLoading: boolean;
  /** Replace local state with a merged (or reset) collection. */
  onMerged: (merged: Collection<T>) => void;
}

export function useCloudSync<T extends Syncable>({
  name,
  items,
  tombstones,
  isLoading,
  onMerged,
}: Options<T>) {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const [ready, setReady] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  // Latest values for async callbacks, without re-subscribing.
  const localRef = useRef<Collection<T>>({ items, tombstones });
  localRef.current = { items, tombstones };
  const onMergedRef = useRef(onMerged);
  onMergedRef.current = onMerged;

  const remoteRef = useRef(new Map<string, SyncRecord<T>>());
  const inFlightRef = useRef(new Set<string>());
  const failuresRef = useRef(0);

  // Subscribe to the cloud copy for the signed-in user.
  useEffect(() => {
    if (!uid || isLoading || !db) {
      setSyncStatus(name, { state: 'off', error: null });
      return;
    }
    const firestore = db;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    setSyncStatus(name, { state: 'connecting', error: null });

    (async () => {
      const owner = await getSyncOwner(name);
      if (cancelled) return;
      if (owner && owner !== uid) {
        const empty: Collection<T> = { items: [], tombstones: [] };
        localRef.current = empty;
        onMergedRef.current(empty);
      }
      await setSyncOwner(name, uid);
      if (cancelled) return;

      unsubscribe = subscribeRecords<T>(
        firestore,
        uid,
        name,
        (records) => {
          remoteRef.current = new Map(records.map((r) => [recordId(r), r]));
          const { collection, changed } = mergeCollection(localRef.current, records);
          if (changed) {
            localRef.current = collection;
            onMergedRef.current(collection);
          }
          setSyncStatus(name, { state: 'synced', error: null });
          setReady(true);
        },
        (error) => {
          console.error(`Cloud sync (${name}) listener error:`, error);
          setSyncStatus(name, { state: 'error', error: describeSyncError(error) });
        }
      );
    })();

    return () => {
      cancelled = true;
      unsubscribe?.();
      remoteRef.current = new Map();
      inFlightRef.current.clear();
      setReady(false);
      setSyncStatus(name, { state: 'off', error: null });
    };
  }, [uid, isLoading, name]);

  // Upload local records the cloud doesn't have in their latest version.
  useEffect(() => {
    if (!uid || !ready || !db) return;
    const firestore = db;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;

    const pending = recordsToPush({ items, tombstones }, remoteRef.current).filter(
      (r) => !inFlightRef.current.has(`${recordId(r)}:${recordTime(r)}`)
    );

    pending.forEach((record) => {
      const key = `${recordId(record)}:${recordTime(record)}`;
      inFlightRef.current.add(key);
      pushRecord(firestore, uid, name, record)
        .then((result) => {
          failuresRef.current = 0;
          if (result === 'written') remoteRef.current.set(recordId(record), record);
          setSyncStatus(name, { state: 'synced', error: null });
        })
        .catch((error) => {
          console.error(`Cloud sync (${name}) upload failed:`, error);
          setSyncStatus(name, { state: 'error', error: describeSyncError(error) });
          const delay = Math.min(RETRY_BASE_MS * 2 ** failuresRef.current, RETRY_MAX_MS);
          failuresRef.current += 1;
          retryTimer = setTimeout(() => setRetryTick((t) => t + 1), delay);
        })
        .finally(() => inFlightRef.current.delete(key));
    });

    return () => {
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [uid, ready, items, tombstones, name, retryTick]);
}
