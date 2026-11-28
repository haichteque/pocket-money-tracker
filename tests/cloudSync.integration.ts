/**
 * Live check of the sync transport against YOUR Firebase project.
 * Needs .env filled in and the rules from firestore.rules published.
 * Creates two throwaway accounts and deletes everything it creates.
 *
 *   node tests/cloudSync.integration.ts
 */
import { readFileSync } from 'node:fs';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  deleteUser,
  type User,
} from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc, deleteDoc, type Firestore } from 'firebase/firestore';
import { pushRecord, subscribeRecords } from '../src/utils/cloudSync.ts';
import { mergeCollection, type SyncRecord } from '../src/utils/syncMerge.ts';

interface Item {
  id: string;
  createdAt: string;
  updatedAt: string;
  title: string;
}

const env: Record<string, string> = {};
for (const line of readFileSync(new URL('../.env', import.meta.url), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([^#=]+)=(.*)$/);
  if (m) env[m[1]] = m[2];
}
const config = {
  apiKey: env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  appId: env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

let failures = 0;
const check = (name: string, ok: boolean, extra = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${extra ? ` - ${extra}` : ''}`);
};
const denied = async (fn: () => Promise<unknown>) => {
  try {
    await fn();
    return false;
  } catch (e) {
    return (e as { code?: string }).code === 'permission-denied';
  }
};
// Fixed base so timestamps stay ordered however long the network steps take.
const BASE = Date.now();
const at = (ms: number) => new Date(BASE + ms).toISOString();
const item = (id: string, updatedMs: number, title: string): Item => ({
  id,
  title,
  createdAt: at(-60_000),
  updatedAt: at(updatedMs),
});
const live = (i: Item): SyncRecord<Item> => ({ kind: 'live', item: i });
const dead = (id: string, ms: number): SyncRecord<Item> => ({
  kind: 'dead',
  tombstone: { id, deletedAt: at(ms) },
});

/** Resolve with the first snapshot of records satisfying `until`. */
function waitFor(
  db: Firestore,
  uid: string,
  until: (records: SyncRecord<Item>[]) => boolean
): Promise<SyncRecord<Item>[]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timed out waiting for snapshot')), 15_000);
    const unsub = subscribeRecords<Item>(
      db,
      uid,
      'entries',
      (records) => {
        if (until(records)) {
          clearTimeout(timer);
          unsub();
          resolve(records);
        }
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      }
    );
  });
}

const makeClient = (name: string) => {
  const app = initializeApp(config, name);
  return { auth: getAuth(app), db: getFirestore(app) };
};

async function main() {
  const d1 = makeClient('device1');
  const d2 = makeClient('device2');
  const other = makeClient('other');
  const pw = `Tmp-${Math.random().toString(36).slice(2)}!1`;
  const stamp = Date.now();
  const users: User[] = [];
  let uid = '';

  try {
    const a = (await createUserWithEmailAndPassword(d1.auth, `sync-a-${stamp}@example.com`, pw)).user;
    users.push(a);
    uid = a.uid;
    const b = (await createUserWithEmailAndPassword(other.auth, `sync-b-${stamp}@example.com`, pw)).user;
    users.push(b);
    await import('firebase/auth').then(({ signInWithEmailAndPassword }) =>
      signInWithEmailAndPassword(d2.auth, `sync-a-${stamp}@example.com`, pw)
    );

    // 1. Upload from device 1, receive on device 2.
    const first = item('e1', -1000, 'first');
    check('push new record', (await pushRecord(d1.db, uid, 'entries', live(first))) === 'written');
    const seen = await waitFor(d2.db, uid, (r) => r.length === 1);
    check('device 2 receives the record', seen[0].kind === 'live');

    // 2. Edit on device 1 propagates and merges.
    await pushRecord(d1.db, uid, 'entries', live(item('e1', 0, 'edited')));
    const edited = await waitFor(d2.db, uid, (r) => r[0]?.kind === 'live' && r[0].item.title === 'edited');
    const merged1 = mergeCollection({ items: [first], tombstones: [] }, edited);
    check('edit merges into device 2 local state', merged1.collection.items[0].title === 'edited');

    // 3. Deletion propagates and deletes locally.
    check('push tombstone', (await pushRecord(d1.db, uid, 'entries', dead('e1', 1000))) === 'written');
    const afterDelete = await waitFor(d2.db, uid, (r) => r[0]?.kind === 'dead');
    const merged2 = mergeCollection({ items: merged1.collection.items, tombstones: [] }, afterDelete);
    check('deletion removes the record on device 2', merged2.collection.items.length === 0);

    // 4. A stale device cannot resurrect the deleted record.
    const stale = await pushRecord(d2.db, uid, 'entries', live(item('e1', -500, 'stale copy')));
    check('stale upload is rejected (no resurrection)', stale === 'superseded');
    const still = await getDoc(doc(d1.db, 'users', uid, 'entries', 'e1'));
    check('cloud still holds the tombstone', still.data()?.deleted === true);

    // 5. Security rules.
    const target = doc(other.db, 'users', uid, 'entries', 'e1');
    check('other user cannot read', await denied(() => getDoc(target)));
    check('other user cannot write', await denied(() => setDoc(target, { id: 'e1' })));
    check('other user cannot delete', await denied(() => deleteDoc(target)));
    check(
      'unknown collection denied',
      await denied(() => setDoc(doc(d1.db, 'users', uid, 'secrets', 'x'), { id: 'x' }))
    );
    check(
      'mismatched id in document denied',
      await denied(() => setDoc(doc(d1.db, 'users', uid, 'entries', 'e2'), { id: 'other' }))
    );
  } catch (e) {
    failures++;
    console.log('FAIL unexpected error:', (e as { code?: string; message?: string }).code ?? e);
  } finally {
    if (uid) {
      for (const id of ['e1', 'e2']) {
        await deleteDoc(doc(d1.db, 'users', uid, 'entries', id)).catch(() => {});
      }
    }
    for (const u of users) await deleteUser(u).catch(() => console.log('cleanup failed for a test user'));
    console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
    process.exit(failures ? 1 : 0);
  }
}

main();
