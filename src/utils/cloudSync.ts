/**
 * Firestore transport for synced records.
 *
 * Layout: one document per record at users/{uid}/{entries|loans}/{id}.
 * A live record is the item itself; a deleted one is a tombstone document
 * ({ id, deleted: true, deletedAt, updatedAt }). Per-record documents keep
 * conflicts record-sized, avoid Firestore's 1 MiB document limit and let
 * devices write independently without clobbering each other.
 */
import {
  collection,
  doc,
  onSnapshot,
  runTransaction,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import { beats, recordId, type SyncRecord, type Syncable } from './syncMerge.ts';

export type CollectionName = 'entries' | 'loans';

export function toDocData<T extends Syncable>(record: SyncRecord<T>): Record<string, unknown> {
  if (record.kind === 'dead') {
    const { id, deletedAt } = record.tombstone;
    return { id, deleted: true, deletedAt, updatedAt: deletedAt };
  }
  // Round-trip through JSON: Firestore rejects `undefined` field values.
  return JSON.parse(JSON.stringify(record.item)) as Record<string, unknown>;
}

/** Parse a stored document; returns null for malformed data so one bad doc can't break sync. */
export function fromDocData<T extends Syncable>(
  id: string,
  data: Record<string, unknown>
): SyncRecord<T> | null {
  if (data.deleted === true) {
    return typeof data.deletedAt === 'string'
      ? { kind: 'dead', tombstone: { id, deletedAt: data.deletedAt } }
      : null;
  }
  if (typeof data.updatedAt !== 'string' || typeof data.createdAt !== 'string') return null;
  return { kind: 'live', item: { ...data, id } as unknown as T };
}

/** Listen to every record in a collection. `onRecords` receives the full current set each time. */
export function subscribeRecords<T extends Syncable>(
  db: Firestore,
  uid: string,
  name: CollectionName,
  onRecords: (records: SyncRecord<T>[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'users', uid, name),
    (snapshot) => {
      const records: SyncRecord<T>[] = [];
      snapshot.docs.forEach((d) => {
        const record = fromDocData<T>(d.id, d.data());
        if (record) records.push(record);
      });
      onRecords(records);
    },
    onError
  );
}

/**
 * Upload one record unless the cloud already holds a version that wins.
 * Done in a transaction so a stale device can never overwrite newer data.
 */
export async function pushRecord<T extends Syncable>(
  db: Firestore,
  uid: string,
  name: CollectionName,
  record: SyncRecord<T>
): Promise<'written' | 'superseded'> {
  const ref = doc(db, 'users', uid, name, recordId(record));
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const remote = snap.exists() ? fromDocData<T>(ref.id, snap.data()) : null;
    if (remote && !beats(record, remote)) return 'superseded';
    tx.set(ref, toDocData(record));
    return 'written';
  });
}
