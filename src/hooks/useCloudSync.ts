/**
 * Keeps one backed-up collection (entries or loans) in sync with Firestore.
 *
 * Order matters: on login we first fetch + merge the cloud copy into local
 * state, and only then start pushing changes. Pushing earlier would overwrite
 * the cloud backup with an empty/stale local list (e.g. a fresh device).
 */
import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { fetchUserBackup, mergeById, pushUserBackup, type UserBackup } from '@/utils/sync';

type Syncable = { id: string; updatedAt: string };

interface Options<T extends Syncable> {
  field: keyof UserBackup;
  items: T[];
  isLoading: boolean;
  onMerged: (merged: T[]) => void;
}

export function useCloudSync<T extends Syncable>({ field, items, isLoading, onMerged }: Options<T>) {
  const { user } = useAuth();
  const uid = user?.uid ?? null;
  const [syncedUid, setSyncedUid] = useState<string | null>(null);

  // Latest values for use inside async callbacks without re-triggering effects.
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const onMergedRef = useRef(onMerged);
  onMergedRef.current = onMerged;
  const uidRef = useRef(uid);
  uidRef.current = uid;

  // Initial merge once per login, after local storage has loaded.
  useEffect(() => {
    if (!uid) {
      setSyncedUid(null);
      return;
    }
    if (isLoading || syncedUid === uid) return;

    (async () => {
      try {
        const backup = await fetchUserBackup(uid);
        if (uidRef.current !== uid) return; // signed out / switched account meanwhile
        const remote = (backup?.[field] ?? []) as unknown as T[];
        onMergedRef.current(mergeById(itemsRef.current, remote));
        setSyncedUid(uid);
      } catch (error) {
        // Leave unsynced so nothing is pushed over a backup we couldn't read.
        console.error('Cloud sync skipped, could not read backup:', error);
      }
    })();
  }, [uid, isLoading, syncedUid, field]);

  // Push local changes, but only after the initial merge for this user.
  useEffect(() => {
    if (uid && syncedUid === uid && !isLoading) {
      pushUserBackup(uid, { [field]: items });
    }
  }, [uid, syncedUid, isLoading, items, field]);
}
