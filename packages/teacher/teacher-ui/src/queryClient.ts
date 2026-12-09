import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { ApiError, SessionExpiredError } from '@api';
import { markSessionExpired } from '@hooks/ui/useSessionExpired';

const MAX_RETRIES = 3; // TanStack Query's default

// Retrying cannot fix an expired login or a 4xx problem.
function shouldRetry(failureCount: number, error: Error): boolean {
  if (error instanceof SessionExpiredError) return false;
  if (error instanceof ApiError && error.response.status < 500) return false;
  return failureCount < MAX_RETRIES;
}

// Cache-level callbacks see every failed query and mutation, so no hook has
// to remember to report an expired session.
function onError(error: Error): void {
  if (error instanceof SessionExpiredError) markSessionExpired();
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError }),
  mutationCache: new MutationCache({ onError }),
  defaultOptions: { queries: { retry: shouldRetry } }
});
