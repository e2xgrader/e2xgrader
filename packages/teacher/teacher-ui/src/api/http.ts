// Small HTTP helpers (docs/dev/frontend.md §5.3).

// Joins URL parts with "/" and collapses doubled slashes, except after a
// scheme ("http://").
export function urlJoin(...parts: string[]): string {
  return parts.join('/').replace(/(?<!:)\/{2,}/g, '/');
}

// Returns a cookie's raw value. It is not URL-decoded: the service compares
// the X-CSRFToken header with the _xsrf cookie byte for byte.
export function getCookie(name: string): string | undefined {
  const prefix = `${name}=`;
  return document.cookie
    .split('; ')
    .find(cookie => cookie.startsWith(prefix))
    ?.slice(prefix.length);
}
