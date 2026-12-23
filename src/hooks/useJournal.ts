import { useSyncExternalStore } from 'react';
import type { JournalStore } from '@/lib/journalStore';

export function useJournal(store: JournalStore) {
  return useSyncExternalStore(store.subscribe, store.getSnapshot);
}
