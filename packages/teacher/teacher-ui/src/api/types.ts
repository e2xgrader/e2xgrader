// Stable names for the generated schema types (docs/dev/frontend.md §5.1).
// Never declare backend shapes by hand: alias or derive them from Schemas.
import type { components } from './schema';

type Schemas = components['schemas'];

// ── Problems ──────────────────────────────────────────────────────────────
export type Problem = Schemas['Problem'];
export type ValidationProblem = Schemas['ValidationProblem'];

// ── Context ───────────────────────────────────────────────────────────────
export type ContextResponse = Schemas['ContextResponse'];
export type Course = Schemas['Course'];
export type Versions = Schemas['VersionsResponse'];
