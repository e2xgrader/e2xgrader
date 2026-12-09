import { useSyncExternalStore } from 'react';

// Set once a request finds the Jupyter login expired
// (docs/design/teacher-m3b-api-foundation.md §3.4). Only a reload clears it,
// so there is no way to unset it. It lives outside React because the query
// client's error callbacks set it.
let expired = false;
const listeners = new Set<() => void>();

export function markSessionExpired(): void {
  if (expired) return;
  expired = true;
  listeners.forEach(listener => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSessionExpired(): boolean {
  return useSyncExternalStore(subscribe, () => expired);
}
