import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  mergeCollection,
  recordsToPush,
  withTombstone,
  TOMBSTONE_RETENTION_MS,
  type Collection,
  type SyncRecord,
} from '../src/utils/syncMerge.ts';

interface Item {
  id: string;
  createdAt: string;
  updatedAt: string;
  title: string;
}

const NOW = Date.parse('2026-06-01T00:00:00Z');
const iso = (offsetMs: number) => new Date(NOW + offsetMs).toISOString();
const item = (id: string, updatedOffset: number, title = id, createdOffset = -1000): Item => ({
  id,
  title,
  createdAt: iso(createdOffset),
  updatedAt: iso(updatedOffset),
});
const live = (i: Item): SyncRecord<Item> => ({ kind: 'live', item: i });
const dead = (id: string, offset: number): SyncRecord<Item> => ({
  kind: 'dead',
  tombstone: { id, deletedAt: iso(offset) },
});
const col = (
  items: Item[] = [],
  tombstones: { id: string; deletedAt: string }[] = []
): Collection<Item> => ({ items, tombstones });

test('remote-only record is added', () => {
  const r = mergeCollection(col(), [live(item('a', -10))], NOW);
  assert.equal(r.changed, true);
  assert.deepEqual(r.collection.items.map((i) => i.id), ['a']);
});

test('newer remote version replaces local; older is ignored', () => {
  const newer = mergeCollection(col([item('a', -20, 'old')]), [live(item('a', -10, 'new'))], NOW);
  assert.equal(newer.collection.items[0].title, 'new');
  const older = mergeCollection(col([item('a', -10, 'mine')]), [live(item('a', -20, 'stale'))], NOW);
  assert.equal(older.collection.items[0].title, 'mine');
  assert.equal(older.changed, false);
});

test('remote tombstone newer than local item deletes it (deletion propagates)', () => {
  const r = mergeCollection(col([item('a', -20)]), [dead('a', -10)], NOW);
  assert.equal(r.collection.items.length, 0);
  assert.deepEqual(r.collection.tombstones.map((t) => t.id), ['a']);
  assert.equal(r.changed, true);
});

test('local item edited after remote deletion wins and clears the tombstone', () => {
  const r = mergeCollection(col([item('a', -5)]), [dead('a', -10)], NOW);
  assert.equal(r.collection.items.length, 1);
  assert.equal(r.collection.tombstones.length, 0);
});

test('local tombstone beats stale remote live record (no resurrection)', () => {
  const r = mergeCollection(col([], [{ id: 'a', deletedAt: iso(-5) }]), [live(item('a', -20))], NOW);
  assert.equal(r.collection.items.length, 0);
  assert.equal(r.collection.tombstones.length, 1);
  assert.equal(r.changed, false);
});

test('exact tie: deletion wins over live', () => {
  const r = mergeCollection(col([item('a', -10)]), [dead('a', -10)], NOW);
  assert.equal(r.collection.items.length, 0);
});

test('identical live versions are not a change', () => {
  const r = mergeCollection(col([item('a', -10, 'same')]), [live(item('a', -10, 'same'))], NOW);
  assert.equal(r.changed, false);
});

test('exact-time live conflict resolves the same way on every device', () => {
  const x = item('a', -10, 'x');
  const y = item('a', -10, 'y');
  const onDevice1 = mergeCollection(col([x]), [live(y)], NOW).collection.items[0].title;
  const onDevice2 = mergeCollection(col([y]), [live(x)], NOW).collection.items[0].title;
  assert.equal(onDevice1, onDevice2);
});

test('key order does not affect conflict resolution', () => {
  const a = item('a', -10, 'same');
  const reordered = JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(a).reverse()))) as Item;
  const r = mergeCollection(col([a]), [live(reordered)], NOW);
  assert.equal(r.changed, false);
  assert.equal(recordsToPush(col([a]), new Map([['a', live(reordered)]]), NOW).length, 0);
});

test('expired tombstones are dropped from local and ignored from remote', () => {
  const old = -(TOMBSTONE_RETENTION_MS + 1000);
  const r = mergeCollection(col([], [{ id: 'x', deletedAt: iso(old) }]), [dead('y', old)], NOW);
  assert.equal(r.collection.tombstones.length, 0);
  assert.equal(r.changed, true);
  // second pass converges: nothing left to change
  assert.equal(mergeCollection(r.collection, [dead('y', old)], NOW).changed, false);
});

test('merge is idempotent', () => {
  const a = col([item('a', -10), item('b', -30)], [{ id: 'c', deletedAt: iso(-5) }]);
  const remote = [live(item('b', -20)), live(item('c', -50)), live(item('d', -1))];
  const once = mergeCollection(a, remote, NOW);
  const twice = mergeCollection(once.collection, remote, NOW);
  assert.equal(twice.changed, false);
  const ids = (c: Collection<Item>) => c.items.map((i) => `${i.id}:${i.updatedAt}`).sort();
  assert.deepEqual(ids(once.collection), ids(twice.collection));
});

test('two devices converge to the same state regardless of merge order', () => {
  const d1 = col([item('a', -10), item('b', -40)], [{ id: 'c', deletedAt: iso(-5) }]);
  const d2 = col([item('a', -20), item('c', -50)], [{ id: 'b', deletedAt: iso(-30) }]);
  const toRecords = (c: Collection<Item>): SyncRecord<Item>[] => [
    ...c.items.map(live),
    ...c.tombstones.map((t) => ({ kind: 'dead' as const, tombstone: t })),
  ];
  const view = (c: Collection<Item>) =>
    [...c.items.map((i) => `L${i.id}${i.updatedAt}`), ...c.tombstones.map((t) => `D${t.id}${t.deletedAt}`)].sort();
  const m1 = mergeCollection(d1, toRecords(d2), NOW).collection;
  const m2 = mergeCollection(d2, toRecords(d1), NOW).collection;
  assert.deepEqual(view(m1), view(m2));
});

test('items are ordered newest-created first', () => {
  const r = mergeCollection(
    col([item('old', -10, 'old', -5000)]),
    [live(item('new', -10, 'new', -100))],
    NOW
  );
  assert.deepEqual(r.collection.items.map((i) => i.id), ['new', 'old']);
});

test('recordsToPush: only records newer than the known remote state', () => {
  const remote = new Map<string, SyncRecord<Item>>([
    ['same', live(item('same', -10))],
    ['stale', live(item('stale', -50))],
    ['gone', live(item('gone', -50))],
  ]);
  const local = col(
    [item('same', -10), item('stale', -10), item('fresh', -1)],
    [{ id: 'gone', deletedAt: iso(-5) }]
  );
  const ids = recordsToPush(local, remote, NOW).map((r) => (r.kind === 'live' ? r.item.id : r.tombstone.id));
  assert.deepEqual(ids.sort(), ['fresh', 'gone', 'stale']);
});

test('recordsToPush skips expired tombstones', () => {
  const local = col([], [{ id: 'x', deletedAt: iso(-(TOMBSTONE_RETENTION_MS + 1)) }]);
  assert.equal(recordsToPush(local, new Map(), NOW).length, 0);
});

test('withTombstone replaces an existing tombstone for the same id', () => {
  const t = withTombstone([{ id: 'a', deletedAt: 'x' }, { id: 'b', deletedAt: 'y' }], 'a', 'z');
  assert.deepEqual(t, [{ id: 'b', deletedAt: 'y' }, { id: 'a', deletedAt: 'z' }]);
});
