// Thin fetch wrappers (docs/dev/frontend.md §5.2). Responses are not
// validated at runtime: the generated types are the contract.
import { getCookie } from './http';
import type { Problem } from './types';

const PROBLEM_MEDIA_TYPE = 'application/problem+json';
const STANDARD_MEMBERS = ['type', 'title', 'status', 'detail', 'instance'];

export interface ApiErrorResponse {
  status: number;
  type?: string;
  title?: string;
  detail?: string;
  extra?: Record<string, unknown>;
}

// A failed request. `response` holds the RFC 9457 problem from the body.
export class ApiError extends Error {
  readonly response: ApiErrorResponse;

  constructor(response: ApiErrorResponse) {
    super(response.detail || response.title || `HTTP ${response.status}`);
    this.name = 'ApiError';
    this.response = response;
  }
}

// The Jupyter login has expired (docs/design/teacher-m3b-api-foundation.md
// §3.4). Only logging in again helps.
export class SessionExpiredError extends Error {
  constructor() {
    super('Your session has expired. Please log in again.');
    this.name = 'SessionExpiredError';
  }
}

function isProblem(response: Response): boolean {
  const contentType = response.headers.get('Content-Type') ?? '';
  return contentType.startsWith(PROBLEM_MEDIA_TYPE);
}

// Jupyter answers an expired login itself, never with a problem: a GET is
// redirected to the login page (an opaqueredirect, since redirects are not
// followed), other methods get a 401/403 HTML page. The service's own
// 401/403 responses are problems and stay ApiErrors.
function isSessionExpired(response: Response): boolean {
  if (response.type === 'opaqueredirect') return true;
  const denied = response.status === 401 || response.status === 403;
  return denied && !isProblem(response);
}

async function toApiError(response: Response): Promise<ApiError> {
  let problem: Partial<Problem> = {};
  if (isProblem(response)) {
    try {
      problem = await response.json();
    } catch {
      // An unreadable body leaves the status as the only information.
    }
  }
  const extra = Object.fromEntries(
    Object.entries(problem).filter(([key]) => !STANDARD_MEMBERS.includes(key))
  );
  return new ApiError({
    status: response.status,
    type: problem.type,
    title: problem.title,
    detail: problem.detail,
    extra
  });
}

async function request<T>(
  method: string,
  url: string,
  body?: unknown
): Promise<T> {
  const headers = new Headers();
  const xsrfToken = getCookie('_xsrf');
  if (xsrfToken) headers.set('X-CSRFToken', xsrfToken);
  if (body !== undefined) headers.set('Content-Type', 'application/json');

  const response = await fetch(url, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'same-origin',
    redirect: 'manual'
  });

  if (isSessionExpired(response)) throw new SessionExpiredError();
  if (!response.ok) throw await toApiError(response);

  // A 204 or a non-JSON success returns null: type those endpoints as void.
  const contentType = response.headers.get('Content-Type') ?? '';
  if (response.status === 204 || !contentType.includes('json')) {
    return null as T;
  }
  return (await response.json()) as T;
}

export const requests = {
  get: <T>(url: string) => request<T>('GET', url),
  post: <T>(url: string, body?: unknown) => request<T>('POST', url, body),
  put: <T>(url: string, body?: unknown) => request<T>('PUT', url, body),
  patch: <T>(url: string, body?: unknown) => request<T>('PATCH', url, body),
  delete: <T = void>(url: string) => request<T>('DELETE', url)
};
