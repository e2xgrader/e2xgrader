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

// ── Assignments ───────────────────────────────────────────────────────────
// The backend calls an assignment with its actions `AssignmentResponse`.
export type Assignment = Schemas['AssignmentResponse'];
export type AssignmentActions = Schemas['AssignmentActions'];
export type AssignmentCollection = Schemas['AssignmentCollectionResponse'];
export type AssignmentCollectionActions =
  Schemas['AssignmentCollectionActions'];
export type AssignmentCreate = Schemas['AssignmentCreate'];
export type AssignmentUpdate = Schemas['AssignmentUpdate'];
export type AssignmentStatus = Assignment['status'];
