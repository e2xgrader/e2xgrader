// Runtime configuration (docs/dev/frontend.md §4). The service's HTML shell
// sets window.__APP_CONFIG__; the app has no build-time knowledge of its URLs.
export interface AppConfig {
  baseUrl: string; // router basename, e.g. "/user/<name>/e2xgrader/teacher"
  apiUrl: string; // API root, e.g. "/user/<name>/e2xgrader/api/v1"
}

declare global {
  interface Window {
    __APP_CONFIG__?: AppConfig;
  }
}

export function getConfig(): AppConfig {
  if (window.__APP_CONFIG__) return window.__APP_CONFIG__;
  console.warn('Using development config fallback');
  return {
    baseUrl: import.meta.env.VITE_BASE_URL || '',
    apiUrl: import.meta.env.VITE_API_URL || '/api'
  };
}

export const config = getConfig();
