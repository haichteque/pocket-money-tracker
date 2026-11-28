/**
 * AsyncStorage utilities for persisting entries locally.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Entry, Loan } from '@/types';
import type { Tombstone } from '@/utils/syncMerge';

const STORAGE_KEY = '@pocket_money_tracker_entries';
const LOANS_STORAGE_KEY = '@pocket_money_tracker_loans';
const ENTRY_TOMBSTONES_KEY = '@pocket_money_tracker_entries_deleted';
const LOAN_TOMBSTONES_KEY = '@pocket_money_tracker_loans_deleted';
const SYNC_OWNER_PREFIX = '@pocket_money_tracker_sync_owner_';

export async function loadEntries(): Promise<Entry[]> {
  try {
    const json = await AsyncStorage.getItem(STORAGE_KEY);
    if (json) {
      return JSON.parse(json) as Entry[];
    }
    return [];
  } catch (error) {
    console.error('Failed to load entries:', error);
    return [];
  }
}

export async function saveEntries(entries: Entry[]): Promise<void> {
  try {
    const json = JSON.stringify(entries);
    await AsyncStorage.setItem(STORAGE_KEY, json);
  } catch (error) {
    console.error('Failed to save entries:', error);
  }
}

export async function addEntry(entry: Entry): Promise<Entry[]> {
  const entries = await loadEntries();
  entries.unshift(entry);
  await saveEntries(entries);
  return entries;
}

export async function updateEntry(updated: Entry): Promise<Entry[]> {
  const entries = await loadEntries();
  const index = entries.findIndex((e) => e.id === updated.id);
  if (index !== -1) {
    entries[index] = { ...updated, updatedAt: new Date().toISOString() };
  }
  await saveEntries(entries);
  return entries;
}

export async function loadLoans(): Promise<Loan[]> {
  try {
    const json = await AsyncStorage.getItem(LOANS_STORAGE_KEY);
    if (json) {
      return JSON.parse(json) as Loan[];
    }
    return [];
  } catch (error) {
    console.error('Failed to load loans:', error);
    return [];
  }
}

export async function saveLoans(loans: Loan[]): Promise<void> {
  try {
    const json = JSON.stringify(loans);
    await AsyncStorage.setItem(LOANS_STORAGE_KEY, json);
  } catch (error) {
    console.error('Failed to save loans:', error);
  }
}

export async function deleteEntry(id: string): Promise<Entry[]> {
  let entries = await loadEntries();
  entries = entries.filter((e) => e.id !== id);
  await saveEntries(entries);
  return entries;
}

async function loadJsonList<T>(key: string): Promise<T[]> {
  try {
    const json = await AsyncStorage.getItem(key);
    return json ? (JSON.parse(json) as T[]) : [];
  } catch (error) {
    console.error(`Failed to load ${key}:`, error);
    return [];
  }
}

async function saveJsonList<T>(key: string, list: T[]): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(list));
  } catch (error) {
    console.error(`Failed to save ${key}:`, error);
  }
}

export const loadEntryTombstones = () => loadJsonList<Tombstone>(ENTRY_TOMBSTONES_KEY);
export const saveEntryTombstones = (t: Tombstone[]) => saveJsonList(ENTRY_TOMBSTONES_KEY, t);
export const loadLoanTombstones = () => loadJsonList<Tombstone>(LOAN_TOMBSTONES_KEY);
export const saveLoanTombstones = (t: Tombstone[]) => saveJsonList(LOAN_TOMBSTONES_KEY, t);

/**
 * Which cloud account a collection's local data was last synced with, so a
 * different account signing in on this device doesn't inherit the old data.
 */
export async function getSyncOwner(collection: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(SYNC_OWNER_PREFIX + collection);
  } catch {
    return null;
  }
}

export async function setSyncOwner(collection: string, uid: string): Promise<void> {
  try {
    await AsyncStorage.setItem(SYNC_OWNER_PREFIX + collection, uid);
  } catch (error) {
    console.error('Failed to save sync owner:', error);
  }
}
