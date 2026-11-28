/**
 * Pure merge logic for syncing records between devices and the cloud.
 *
 * Model: every record (entry/loan) is either live or a tombstone (a deletion
 * marker). For each id the version with the latest timestamp wins
 * (last-writer-wins); on an exact tie a deletion beats a live record. Whole
 * records are the unit of conflict resolution.
 *
 * No React / Firebase imports here so it can be unit-tested in plain Node.
 */

export interface Syncable {
  id: string;
  createdAt: string;
  updatedAt: string;
}

export interface Tombstone {
  id: string;
  deletedAt: string;
}

export type SyncRecord<T extends Syncable> =
  | { kind: 'live'; item: T }
  | { kind: 'dead'; tombstone: Tombstone };

export interface Collection<T extends Syncable> {
  items: T[];
  tombstones: Tombstone[];
}

/**
 * Tombstones older than this are dropped everywhere (local and remote are
 * both ignored past it, so devices converge). A device that stays offline for
 * longer than this and still holds a deleted record could resurrect it.
 */
export const TOMBSTONE_RETENTION_MS = 180 * 24 * 60 * 60 * 1000;

function toTime(iso: string): number {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? 0 : t;
}

export function recordId<T extends Syncable>(r: SyncRecord<T>): string {
  return r.kind === 'live' ? r.item.id : r.tombstone.id;
}

export function recordTime<T extends Syncable>(r: SyncRecord<T>): number {
  return r.kind === 'live' ? toTime(r.item.updatedAt) : toTime(r.tombstone.deletedAt);
}

/** True when `a` should replace `b`: strictly later, or equal time and `a` is a deletion. */
export function beats<T extends Syncable>(a: SyncRecord<T>, b: SyncRecord<T>): boolean {
  const ta = recordTime(a);
  const tb = recordTime(b);
  if (ta !== tb) return ta > tb;
  return a.kind === 'dead' && b.kind === 'live';
}

function isExpired<T extends Syncable>(r: SyncRecord<T>, now: number): boolean {
  return r.kind === 'dead' && now - recordTime(r) > TOMBSTONE_RETENTION_MS;
}

function fingerprint<T extends Syncable>(items: T[], tombstones: Tombstone[]): string {
  const parts = [
    ...items.map((i) => `L:${i.id}:${toTime(i.updatedAt)}`),
    ...tombstones.map((t) => `D:${t.id}:${toTime(t.deletedAt)}`),
  ];
  return parts.sort().join('|');
}

export interface MergeResult<T extends Syncable> {
  collection: Collection<T>;
  changed: boolean;
}

/**
 * Merge remote records into the local collection. On equal live versions the
 * local copy is kept. Result items are ordered newest-created first.
 */
export function mergeCollection<T extends Syncable>(
  local: Collection<T>,
  remote: SyncRecord<T>[],
  now: number = Date.now()
): MergeResult<T> {
  const best = new Map<string, SyncRecord<T>>();
  const consider = (r: SyncRecord<T>) => {
    if (isExpired(r, now)) return;
    const current = best.get(recordId(r));
    if (!current || beats(r, current)) best.set(recordId(r), r);
  };

  local.items.forEach((item) => consider({ kind: 'live', item }));
  local.tombstones.forEach((tombstone) => consider({ kind: 'dead', tombstone }));
  remote.forEach(consider);

  const items: T[] = [];
  const tombstones: Tombstone[] = [];
  for (const r of best.values()) {
    if (r.kind === 'live') items.push(r.item);
    else tombstones.push(r.tombstone);
  }
  items.sort((a, b) => toTime(b.createdAt) - toTime(a.createdAt));

  return {
    collection: { items, tombstones },
    changed: fingerprint(local.items, local.tombstones) !== fingerprint(items, tombstones),
  };
}

/**
 * Local records that are newer than what the cloud is known to hold
 * (or that the cloud doesn't have), i.e. the ones that need uploading.
 */
export function recordsToPush<T extends Syncable>(
  local: Collection<T>,
  remote: Map<string, SyncRecord<T>>,
  now: number = Date.now()
): SyncRecord<T>[] {
  const candidates: SyncRecord<T>[] = [
    ...local.items.map((item): SyncRecord<T> => ({ kind: 'live', item })),
    ...local.tombstones.map((tombstone): SyncRecord<T> => ({ kind: 'dead', tombstone })),
  ];
  return candidates.filter((r) => {
    if (isExpired(r, now)) return false;
    const known = remote.get(recordId(r));
    return !known || beats(r, known);
  });
}

/** Add a tombstone for `id`, replacing any existing one. */
export function withTombstone(tombstones: Tombstone[], id: string, deletedAt: string): Tombstone[] {
  return [...tombstones.filter((t) => t.id !== id), { id, deletedAt }];
}
