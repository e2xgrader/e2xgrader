// The text to show for a request error (docs/dev/frontend.md §5.4). An
// ApiError's message is already the problem's detail or title.
export function getErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.'
): string {
  return error instanceof Error && error.message ? error.message : fallback;
}
