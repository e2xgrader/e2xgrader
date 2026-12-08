# Frontend Guide

How we build web frontends: the stack, the architecture and the visual style.
The reference implementation is `course-service-ui/` in the e2x-course-hub
repository. Use this guide to start a new frontend that looks and is built the
same way.

The guide is prescriptive. It describes the intended way of working, not every
detail of the reference repo. Where that repo still deviates, the last section
says so.

**For AI agents:** treat the rules in this document as project conventions.
Where it says _must_, do not deviate without asking. Copy the snippets rather
than reinventing them.

---

## 1. Stack at a glance

| Concern       | Choice                                          | Why                                                                                   |
| ------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------- |
| Language      | TypeScript, `strict`                            | Backend shape changes surface as compile errors.                                      |
| UI            | React 19, function components only              |                                                                                       |
| Build         | Vite                                            | Fast dev server; outputs a plain static bundle that any backend can serve.            |
| Routing       | React Router 7 (declarative `<Routes>`)         | URL-addressable tabs and pages, bookmarkable.                                         |
| Server state  | TanStack Query 5                                | Caching, refetching and invalidation; no hand-rolled loading state.                   |
| Client state  | `useState` in components, small custom hooks    | No global store. Server state lives in the Query cache, everything else is local.     |
| Styling       | Tailwind CSS 4 (CSS-first, `@tailwindcss/vite`) | Utility classes in JSX; theme tokens in CSS.                                          |
| Icons         | `lucide-react`                                  |                                                                                       |
| API types     | `openapi-typescript`, generated from the backend | One source of truth for request/response shapes.                                     |
| HTTP          | Native `fetch` in a thin wrapper                | No axios; the wrapper handles CSRF, credentials and error parsing.                    |
| Lint / format | ESLint 9 flat config + Prettier (defaults)      |                                                                                       |
| Node          | 24 in CI                                        |                                                                                       |

What we deliberately do **not** use: a component library, a global state store
(Redux, Zustand), CSS-in-JS, axios, or TypeScript `enum`s.

The reference repo is on React 19.2, Vite 7, TypeScript 5.9, ESLint 9,
React Router 7, TanStack Query 5 and Tailwind 4.1. Newer major versions have
since been released (Vite 8, TypeScript 7, ESLint 10, lucide-react 1.x,
`@vitejs/plugin-react` 6). A new project should install the current versions
(`npm install <pkg>@latest`) and read the migration notes for any major that
differs from the list above. Never copy version numbers from this document into
a `package.json`.

### Dependencies

```text
dependencies:     react react-dom react-router-dom @tanstack/react-query
                  lucide-react tailwindcss @tailwindcss/vite
devDependencies:  typescript vite @vitejs/plugin-react
                  @types/react @types/react-dom @types/node
                  eslint @eslint/js typescript-eslint globals
                  eslint-plugin-react-hooks eslint-plugin-react-refresh
                  prettier openapi-typescript
```

Do not add `postcss`, `autoprefixer` or `@tailwindcss/postcss`. The Vite plugin
does the whole Tailwind build. Add a dependency only when code imports it.

In React Router 7, `react-router-dom` only re-exports `react-router`. The
reference repo imports from `react-router-dom`. A new project may import from
`react-router` directly. Pick one and stay with it.

---

## 2. Project layout

```text
<ui-package>/
├── .env.development          # dev-only fallback config (VITE_*)
├── .prettierignore           # excludes the generated schema
├── eslint.config.js
├── package.json
├── tsconfig.json             # references app + node configs, repeats `paths`
├── tsconfig.app.json         # src/ settings
├── tsconfig.node.json        # vite.config.ts settings
├── vite.config.ts
├── public/                   # favicon etc., copied verbatim
└── src/
    ├── main.tsx              # providers: StrictMode → BrowserRouter → QueryClientProvider
    ├── App.tsx               # top-level <Routes>
    ├── config.ts             # runtime config (window.__APP_CONFIG__)
    ├── queryClient.ts        # the single QueryClient
    ├── index.css             # Tailwind import, @theme tokens, base layer
    ├── api/                  # HTTP only: no React
    │   ├── schema.d.ts       #   GENERATED, never edit
    │   ├── types.ts          #   aliases over schema.d.ts
    │   ├── client.ts         #   fetch wrappers, error type
    │   ├── http.ts           #   getCookie, urlJoin
    │   ├── <resource>.ts     #   one module per backend resource
    │   └── index.ts          #   barrel
    ├── hooks/                # React Query hooks and UI hooks
    │   ├── <resource>/
    │   │   ├── keys.ts       #   query key factory
    │   │   ├── queries.ts    #   useX() read hooks
    │   │   ├── mutations.ts  #   useUpdateX() write hooks
    │   │   └── index.ts      #   barrel
    │   └── ui/               #   useBodyScrollLock, useSelection, …
    ├── domain/               # pure TS: vocabulary, labels, UI texts, no React/HTTP
    ├── lib/                  # pure helpers (error messages, default builders, …)
    └── components/
        ├── ui/               # generic primitives: Button, Card, Modal, DataTable, …
        ├── <page>/           # one folder per routed page
        │   ├── <Page>Page.tsx
        │   └── tabs/         #   one component per URL tab
        ├── dialogs/          # feature dialogs shared across pages
        └── <feature>/        # feature components shared across pages
```

### Dependency direction

```text
components  →  hooks  →  api
     ↘           ↘        ↑
      domain, lib  ────────┘ (types only)
```

- `api/` never imports React, hooks or components.
- `hooks/` is the only layer that talks to `api/` at runtime. Components never
  call `courseAPI.*` directly. They use a hook.
- `domain/` and `lib/` are pure. They may import _types_ from `@api/types`.
- `components/ui/` knows nothing about the domain. It takes labels and callbacks
  as props.

### Path aliases

Configure the same aliases in `vite.config.ts` (`resolve.alias`) and in both
`tsconfig.json` and `tsconfig.app.json` (`paths`):

| Alias           | Target            |
| --------------- | ----------------- |
| `@/*`           | `src/*`           |
| `@api`, `@api/*` | `src/api`        |
| `@hooks/*`      | `src/hooks/*`     |
| `@domain/*`     | `src/domain/*`    |
| `@components/*` | `src/components/*` |

Use aliases for imports across layers and relative imports within a folder
(`./keys`, `./tabs/CourseOverviewTab`).

---

## 3. Tooling configuration

### `vite.config.ts`

The bundle is written straight into the backend's static directory with
**fixed, unhashed file names**, so the server-side HTML template can reference
`main.js` and `assets/main.css` without a manifest.

```ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

export default defineConfig(() => ({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@api": path.resolve(__dirname, "src/api"),
      "@domain": path.resolve(__dirname, "src/domain"),
      "@hooks": path.resolve(__dirname, "src/hooks"),
      "@components": path.resolve(__dirname, "src/components"),
    },
  },
  build: {
    sourcemap: true,
    outDir: path.resolve(__dirname, "../share/<package>/static/<ui-package>"),
    emptyOutDir: true,
    rollupOptions: {
      input: path.resolve(__dirname, "src/main.tsx"),
      output: {
        entryFileNames: "main.js",
        chunkFileNames: "chunks/[name].js",
        assetFileNames: "assets/[name].[ext]",
      },
    },
  },
  server: { port: 5174 },
}));
```

Unhashed names mean browsers can cache an old bundle. The backend should serve
the static files with revalidation, or add a version query string in the
template.

### `tsconfig.app.json`

These flags are required:

```jsonc
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "types": ["vite/client"],
    "jsx": "react-jsx",
    "noEmit": true,
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true, // forces `import type` for type-only imports
    "moduleDetection": "force",
    "skipLibCheck": true,

    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "erasableSyntaxOnly": true, // no enums, namespaces or parameter properties
    "noFallthroughCasesInSwitch": true,
    "noUncheckedSideEffectImports": true,

    "paths": {
      /* see aliases above */
    },
  },
  "include": ["src"],
}
```

`verbatimModuleSyntax` means every type-only import must be written as
`import type { … }` or `import { type X }`. `erasableSyntaxOnly` is why the
domain layer uses `as const` objects instead of `enum` (see §7).

### `eslint.config.js`

```js
import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";
import { defineConfig, globalIgnores } from "eslint/config";

export default defineConfig([
  globalIgnores(["dist"]),
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: { ecmaVersion: 2020, globals: globals.browser },
  },
]);
```

### Prettier

Use the default configuration with no `.prettierrc`. `.prettierignore` must list
the generated schema:

```text
# Generated from the service's OpenAPI document by `npm run generate:api-types`.
# Never edit or reformat by hand — regenerate instead.
src/api/schema.d.ts
```

### npm scripts

```jsonc
{
  "dev": "vite",
  "build": "tsc -b && vite build", // typecheck is part of the build
  "export:openapi": "<command that writes ../openapi.json>",
  "generate:api-types": "npm run export:openapi && openapi-typescript ../openapi.json -o src/api/schema.d.ts",
  "check:api-types": "npm run generate:api-types && git diff --exit-code -- ../openapi.json src/api/schema.d.ts",
  "lint": "eslint .",
  "format": "prettier --write .",
  "preview": "vite preview",
}
```

### CI (required steps)

1. `npm ci`
2. `npm run check:api-types`: fails if the committed schema is out of date
3. `npm run lint`
4. `npx prettier --check src`
5. `npm run build`: typecheck and bundle

---

## 4. Runtime configuration

The frontend has no build-time knowledge of where it is mounted. The server
renders an HTML shell that injects the configuration, and the app reads it at
start-up.

```ts
// src/config.ts
export interface AppConfig {
  baseUrl: string; // router basename, e.g. "/services/course/app"
  apiUrl: string; // API root, e.g. "/services/course/api"
}

declare global {
  interface Window {
    __APP_CONFIG__?: AppConfig;
  }
}

export function getConfig(): AppConfig {
  if (window.__APP_CONFIG__) return window.__APP_CONFIG__;
  console.warn("Using development config fallback");
  return {
    baseUrl: import.meta.env.VITE_BASE_URL || "",
    apiUrl: import.meta.env.VITE_API_URL || "/api",
  };
}

export const config = getConfig();
```

```text
# .env.development
VITE_BASE_URL=http://localhost:8000
VITE_API_URL=http://localhost:8000/api
```

```tsx
// src/main.tsx
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter basename={config.baseUrl}>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </BrowserRouter>
  </StrictMode>,
);
```

Add new runtime settings to `AppConfig` and the server template. Never hard-code
URLs or prefixes.

---

## 5. The API layer

### 5.1 Generated types are the only source of shapes

`src/api/schema.d.ts` is generated from the backend's OpenAPI document by
`openapi-typescript`. It is committed, excluded from Prettier, and never edited
by hand.

`src/api/types.ts` gives the UI stable names for the schema types:

```ts
import type { components } from "./schema";
type Schemas = components["schemas"];

export type CourseMetadata = Schemas["CourseMetadata"];
export type CourseActions = Schemas["CourseActions"];
// The backend calls these `*Options`; the UI calls them catalogs.
export type ImageCatalog = Schemas["ImageFamilyOptions"];
```

Rules:

- **Never** declare a free-standing `interface` for backend data. Every API
  type is an alias of, or derived from, a `Schemas[...]` type. A hand-written
  shape can drift from the backend without the compiler noticing.
- Use `Omit<…> & { … }` only to **narrow** what the generator widened. For
  example, `openapi-typescript` drops `propertyNames`, so a
  `dict[Role, T]` comes out as `{ [key: string]: T }`. Re-narrow it to
  `Record<Role, T>`, where the key union still comes from the schema.
- Group the aliases by resource under `// ── Section ───` comment rules.
- Regenerate (`npm run generate:api-types`) whenever a backend route or model
  changes, and commit `openapi.json` and `schema.d.ts` together with the backend
  change.

### 5.2 `client.ts`: thin fetch wrappers

```ts
export interface ApiError extends Error {
  response?: {
    status: number;
    type?: string;
    title?: string;
    detail?: string;
    extra?: Record<string, unknown>;
  };
}

const baseSettings: RequestInit = {
  credentials: "same-origin",
  headers: { "X-CSRFToken": getCookie("_xsrf") || "" },
};
```

- `requests.get/post/put/patch/delete` are generic in the response type
  (`requests.get<CourseDetailResponse>(url)`). Responses are not validated at
  runtime. The safety comes from the generated types.
- Bodies are JSON. `get` takes an optional `params` record that becomes a query
  string.
- A 204 response or a non-JSON success returns `null`, so type those endpoints
  as `void`.
- Failures throw an `ApiError`. The message is taken from the **RFC 9457
  problem details** in the body (`detail`, then `title`, then `HTTP <status>`),
  and the whole problem object is attached as `error.response`.

### 5.3 One module per resource

```ts
// src/api/courses.ts
const courses_url = urlJoin(config.apiUrl, "courses");

export const courseAPI = {
  fetchCourses: async (): Promise<CourseCollectionResponse> =>
    requests.get<CourseCollectionResponse>(courses_url),
  fetchCourse: async (courseId: string): Promise<CourseDetailResponse> =>
    requests.get<CourseDetailResponse>(urlJoin(courses_url, courseId)),
  deleteCourse: async (courseId: string): Promise<void> =>
    requests.delete(urlJoin(courses_url, courseId)),
};
```

- Export a plain object named `<resource>API`. Name the methods
  `fetchX`, `createX`, `updateX` and `deleteX`.
- Build URLs with `urlJoin(...)` from `http.ts`, never with string
  concatenation.
- Nest sub-objects when a resource has scopes (`membershipAPI.lms.*`,
  `membershipAPI.course.*`, `membershipAPI.term.*`).
- Re-export every module from `api/index.ts`.

### 5.4 Showing errors

```ts
// src/lib/errorMessage.ts
export function getErrorMessage(error: unknown, fallback = "Something went wrong. Please try again."): string;
export function isPermissionError(error: unknown): boolean; // status === 403
```

Always pass a request error through `getErrorMessage` before showing it.

---

## 6. Server state with TanStack Query

One `QueryClient`, created with default options in `src/queryClient.ts`.

### 6.1 Query key factories

Each resource has a `keys.ts` with hierarchical keys, so a whole subtree can be
invalidated at once:

```ts
export const courseKeys = {
  all: ["courses"] as const,
  detail: (courseId: string) => ["course", courseId] as const,
  terms: {
    all: (courseId: string) => ["course", courseId, "terms"] as const,
    detail: (courseId: string, termId: string) =>
      ["course", courseId, "terms", termId] as const,
  },
};
```

Never write a key inline in a component.

### 6.2 Queries

Define `queryOptions` once and derive the hooks from it. Use `select` to expose
a slice of a resource without a second request or a second cache entry:

```ts
const courseQuery = (courseId: string) =>
  queryOptions({
    queryKey: courseKeys.detail(courseId),
    queryFn: () => courseAPI.fetchCourse(courseId),
    enabled: !!courseId,
  });

export function useCourse(courseId: string) {
  return useQuery(courseQuery(courseId));
}

export function useCourseMetadata(courseId: string) {
  return useQuery({ ...courseQuery(courseId), select: (c) => c.metadata });
}
```

Set `enabled: !!id` for every query that takes a route parameter.

### 6.3 Mutations

```ts
export function useUpdateCourseMetadata(courseId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (update: CourseMetadataUpdate) =>
      courseAPI.updateCourseMetadata(courseId, update),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: courseKeys.detail(courseId) }),
        queryClient.invalidateQueries({ queryKey: courseKeys.all }),
      ]),
  });
}
```

- The hook captures the resource ids. `mutate()` takes only the payload.
- `onSuccess` **invalidates** every query whose data changed. Return the
  promise so `isPending` stays true until the refetch lands.
- After a **delete**, call `removeQueries` for the deleted resource and
  `invalidateQueries` for its parent list. Invalidating a deleted resource would
  refetch a URL that now answers 404 and flash an error.
- No optimistic updates unless there is a concrete reason for them.
- Put UI reactions (closing a dialog, navigating, clearing a selection) in the
  per-call `mutate(vars, { onSuccess, onError })` in the component, not in the
  hook.

---

## 7. The domain layer

`src/domain/` holds the app's vocabulary as plain TypeScript.

### 7.1 Enumerations are `as const` objects

`erasableSyntaxOnly` forbids `enum`. Use a const object and a type with the same
name:

```ts
export const MembershipRole = {
  Admin: "lms-admin",
  Instructor: "instructor",
  Student: "student",
} as const;

export type MembershipRole = (typeof MembershipRole)[keyof typeof MembershipRole];
```

### 7.2 Labels and texts are exhaustive maps

User-facing names live in the domain, typed with `satisfies` so that a missing
key is a compile error:

```ts
export const memberLabels = {
  [MembershipRole.Admin]: { singular: "LMS Admin", plural: "LMS Admins" },
  // …
} satisfies Record<MembershipRole, MemberLabels>;
```

Use the names the backend and the docs already use for a concept. Do not invent
synonyms in the UI.

### 7.3 Permissions come from the server as an action tree

The backend returns an `actions` object with every resource. It is a nested
tree of booleans describing what the current user may do:

```jsonc
"actions": {
  "view": true,
  "remove": false,
  "metadata": { "view": true, "edit": false },
  "members": { "courseOwners": { "list": true, "add": false, "remove": false } }
}
```

The frontend **never computes permissions from roles**. It reads the tree:

```tsx
const canEdit = course?.actions.metadata.edit ?? false;
{canEdit && <Button …>Save Changes</Button>}
```

For every action tree there is a matching text tree in `domain/actions/`, typed
against the generated action type:

```ts
export interface ActionText { label: string; description: string; short?: string }

export type ActionTextMap<T> = {
  [K in keyof T]-?: T[K] extends boolean ? ActionText : ActionGroupText<T[K]>;
};
export type ActionGroupText<T> = ActionTextMap<T> & { title: string };

export const courseActionText = {
  view: { label: "View course", description: "Open the course and see its semesters." },
  remove: { label: "Delete course", description: "Permanently delete the course …" },
  metadata: { title: "Course Settings", view: { … }, edit: { … } },
  // …
} satisfies ActionTextMap<CourseActions>;
```

When the backend adds an action, the regenerated schema breaks this `satisfies`
until the action has a text. The same texts are used for button labels,
tooltips (`title={text.description}`) and the generic "Your access" overview
(`ActionList`). Write every UI text for an action once, here.

---

## 8. Routing and page structure

### 8.1 Routes

```tsx
// App.tsx
<div className="min-h-screen flex flex-col bg-[#f5f7fb]">
  <Routes>
    <Route path="/*" element={<CoursesPage />} />
    <Route path="/course/:courseId/*" element={<CoursePage />} />
    <Route path="/course/:courseId/term/:termId/*" element={<TermPage />} />
  </Routes>
</div>
```

- Top-level routes end in `/*`, and each page declares its own nested
  `<Routes>` for its tabs.
- Each page's nested `<Routes>` ends with `<Route path="*" element={<Navigate to={base} replace />} />`.
- Read route parameters with `useParams<{ courseId: string }>()` in the page,
  and pass them down to tabs as props.

### 8.2 Page anatomy

Every routed page has the same three parts:

```tsx
<div>
  <header className="bg-white border-b border-gray-200 px-10 py-8 flex items-start justify-between gap-4">
    <div>
      {/* breadcrumb */}
      <div className="text-sm text-gray-400 mb-1">
        <Link to="/" className="hover:text-hbrs-dark-blue hover:underline">Courses</Link>
        {" / "}
        <span className="text-gray-700 font-medium">{courseId}</span>
      </div>
      <h1 className="text-3xl font-bold text-gray-900 m-0">{title}</h1>
      <p className="mt-1 text-gray-500">{subtitle}</p>
    </div>
    {/* right: page-level actions, e.g. "Your access" */}
  </header>

  <TabBar tabs={tabs} />

  <div className="px-10 py-8">   {/* or max-w-5xl mx-auto for list pages */}
    <Routes>…one route per tab…</Routes>
  </div>
</div>
```

### 8.3 Tabs and permissions

- Show a tab only when the user can use it (`show: actions?.x.list ?? false`,
  then `.filter((t) => t.show)`).
- Keep the **route** mounted regardless, so a bookmarked URL still works. Each
  tab does its own permission check and, when the user may not see it, renders
  a short sentence such as "You are not allowed to change the settings of this
  course." It does not render a 404 or a blank page.
- `TabBar` is for tabs that change the URL (`NavLink`). `Tabs` is for tabs
  switched by local state inside a card or modal.

---

## 9. Visual style

### 9.1 Theme

Tailwind 4 is configured in CSS only. There is no `tailwind.config.js`.

```css
@import "tailwindcss";

@theme {
  /* Brand: Hochschule Bonn-Rhein-Sieg */
  --color-hbrs-dark-blue: #005d92;
  --color-hbrs-medium-blue: #079dde;
  --color-hbrs-light-blue: #d8f3ff;

  /* Semantic tokens: components use these */
  --color-primary: var(--color-hbrs-dark-blue);
  --color-primary-hover: var(--color-hbrs-medium-blue);
  --color-primary-subtle: var(--color-hbrs-light-blue);
  --color-primary-foreground: #fff;
  --color-danger: var(--color-red-600);
  --color-danger-hover: var(--color-red-700);
  --color-page: #f5f7fb;
}

@layer base {
  button:not(:disabled),
  [role="button"]:not(:disabled) {
    cursor: pointer;
  }
  * {
    border-color: var(--color-gray-200, #e5e7eb);
  }
}
```

Components use the semantic tokens (`bg-primary`, `hover:bg-primary-hover`,
`text-primary`, `bg-primary-subtle`, `bg-danger`, `bg-page`). Brand colours
are only referenced from the token definitions, so a project with a different
brand changes one block. Neutrals come from Tailwind's `gray-*` scale, and
status colours from `green`, `amber`, `red` and `sky`.

There is no dark mode. Do not add `dark:` classes unless a project decides to
support dark mode everywhere.

### 9.2 Visual language

| Element             | Classes                                                                                  |
| ------------------- | ---------------------------------------------------------------------------------------- |
| Page background     | `bg-page` (`#f5f7fb`), `min-h-screen`                                                    |
| Page header         | `bg-white border-b border-gray-200 px-10 py-8`; title `text-3xl font-bold text-gray-900` |
| Card                | `bg-white border border-gray-200 rounded-xl p-6 mb-6`; title `text-xl font-semibold mb-5` |
| Button              | `rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50`     |
| Compact button      | add `px-3 py-2 text-xs` (toolbar) or `px-3 py-1.5 text-xs` (pagination)                  |
| Text input          | `w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary` |
| Field label         | `block text-sm font-semibold mb-2`                                                       |
| Help / muted text   | `text-sm text-gray-500`                                                                  |
| Inline field error  | `text-xs text-red-600 mt-1`                                                              |
| Modal               | overlay `fixed inset-0 z-50 bg-black/50`; panel `bg-white rounded-2xl shadow-xl max-w-lg` |
| Table header        | `bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500`                     |
| Table cell          | `border-t border-gray-200 px-3 py-2.5 text-sm`; row `hover:bg-gray-50`, selected `bg-blue-50` |
| Pill / badge        | `px-3 py-1 rounded-full text-xs font-semibold`                                           |
| Active tab          | `border-b-[3px] border-primary text-primary font-semibold`; inactive `text-gray-500`     |
| Settings layout     | `grid grid-cols-[2fr_1fr] gap-6`: main form on the left, "Danger Zone" card on the right |

Rounding increases with size: inputs and buttons `rounded-lg`, cards
`rounded-xl`, modals `rounded-2xl`, pills `rounded-full`.

### 9.3 UI primitives (`components/ui/`)

Build these by hand with Tailwind. Do not use a component library.

| Component       | Purpose                                                                                        |
| --------------- | ---------------------------------------------------------------------------------------------- |
| `Button`        | `variant: "primary" \| "secondary" \| "danger"`; forwards all `<button>` props and `className` |
| `Card`, `CardTitle` | White content panel                                                                        |
| `Alert`         | `variant: "error" \| "warning" \| "info"`, optional `title`; always `role="alert"`             |
| `Badge`         | Status pill                                                                                    |
| `Modal`         | `open`, `onClose`, `title`, `description?`, `footer?`, `fixedHeight?`; backdrop click closes   |
| `ConfirmDialog` | Confirm/cancel, `variant: "destructive"`, `requireConfirmationText`, `isConfirming`            |
| `DataTable<T>`  | Client-side filter, sort, pagination (page size saved in `localStorage`), selection, bulk bar  |
| `TabBar`        | URL tabs (`NavLink`)                                                                           |
| `Tabs<T>`       | Local-state tabs with an optional count badge                                                  |
| `Switch`        | `role="switch"` toggle with a label                                                            |
| `SelectionBox`  | Shows the current choice with a "Change" button that opens a picker dialog                     |

How to write them:

- Put variants in a `Record<Variant, string>` map and default the variant prop:

  ```tsx
  const variantClasses: Record<NonNullable<ButtonProps["variant"]>, string> = {
    primary: "bg-primary text-primary-foreground border border-primary hover:bg-primary-hover hover:border-primary-hover",
    secondary: "bg-white text-primary border border-primary hover:bg-primary-subtle",
    danger: "bg-danger text-white border border-danger hover:bg-danger-hover",
  };
  ```

- Accept `className` and append it last. Compose classes with template strings.
  Add `clsx` or `tailwind-merge` only once conflicting overrides become a real
  problem.
- Every modal calls `useBodyScrollLock(open)` and returns `null` when closed.
- Close buttons are icon-only `<X className="size-5" />` with `aria-label="Close"`.
- Icons come from `lucide-react` and are sized with `size-*`.
- Do not use animation classes (`animate-in`, `fade-in`, …) unless
  `tw-animate-css` is installed and imported in `index.css`.

### 9.4 Accessibility

- An error that appears after an action is an `Alert` with `role="alert"`, so
  screen readers announce it.
- Icon-only buttons have an `aria-label`. Checkboxes in tables have one too
  (`Select row …`, `Select all visible rows`).
- Custom controls set their ARIA role and state: `role="switch"` with
  `aria-checked`, `role="tablist"`, and `role="tab"` with `aria-selected`.
- Connect every `<label>` to its input (`htmlFor`/`id`, or by wrapping it).
- Every `<button>` that does not submit a form has `type="button"`.

---

## 10. Interaction patterns

### Loading, empty and denied states

- While loading, show `<p className="text-gray-500">Loading…</p>`, or pass
  `isLoading` to `DataTable`.
- When the user is not allowed, show one plain sentence that says what they
  cannot do.
- When there is nothing to show, show a specific empty message such as "No
  semesters yet.", not a blank area. A filter that matches nothing gets its own
  message ("No matching semesters.").

### Forms that edit server data

```tsx
// null = untouched, follow the server value. "" is a real edit.
const [name, setName] = useState<string | null>(null);
const currentName = name ?? metadata?.course_name ?? "";
const isDirty = name !== null;

const handleSave = () =>
  update.mutate({ course_name: currentName }, { onSuccess: () => setName(null) });
```

- After a successful save, reset the local state to `null` so the form follows
  the server again. A rejected save then visibly reverts.
- Disable the inputs and the submit button while `isPending`. Disable the submit
  button when nothing has changed or the input is invalid.
- Show validation inline under the field, while typing.
- While pending, the button label becomes a progressive verb with an ellipsis:
  "Save Changes" → "Saving…", "Create Semester" → "Creating…".
- Show mutation errors in an `Alert` at the top of the card:
  `title="Could not save the changes"`, body `getErrorMessage(error)`.

### Dialogs

- The dialog owns its input state. The parent owns `open` and the mutation, and
  passes `isSubmitting`/`isConfirming` down.
- The dialog cannot be dismissed (backdrop, ✕ or Cancel) while a request is
  in flight.
- Reset the input state when the dialog closes.
- Pressing Enter in a single-field dialog submits it.

### Destructive actions

- Put them in a "Danger Zone" card with a `danger` button.
- Confirm through `ConfirmDialog variant="destructive"`. For anything
  irreversible, set `requireConfirmationText` to the resource id, so the user
  has to type it.
- On success, close the dialog and `navigate()` away from the deleted resource.

### Selection

Use `useSelection()` (a `Set<string>` with stable `toggle`, `toggleRows`,
`remove` and `clear`) for table row selection. Clear the selection or remove
the affected ids in the mutation's `onSuccess`.

---

## 11. Code style

- **Named exports** everywhere (`export function CoursePage()`). The only
  default export is `App`.
- Components are `function` declarations. Name the props interface `Props`
  in feature components and `<Component>Props` in `ui/` primitives.
- File names: components `PascalCase.tsx`; everything else `camelCase.ts`.
  Hook folders follow `keys.ts`, `queries.ts`, `mutations.ts`, `index.ts`.
- Use `import type` for type-only imports.
- **Comments explain why, not what**: the reason for a guard, the bug a
  workaround prevents, or why the obvious approach is wrong. Document props with
  JSDoc `/** … */` when their meaning is not obvious. Put a short block comment
  at the top of a module that encodes a non-obvious rule (e.g. `types.ts`).
- UI text is plain English and sentence-length. Use the typographic ellipsis
  `…` and the en dash `–` in ranges ("Showing 1–25 of 80").
- Do not cast with `as` to silence the compiler, except at the untyped
  `fetch` boundary in `client.ts` and in recursive generic renderers.
- Do not use `console.log`. `console.error` in a mutation's `onError` is
  acceptable for debugging, but the user-facing error is always an `Alert`.

---

## 12. Backend contract

The frontend does not depend on a particular backend framework. The reference
backend is FastAPI, but a Tornado service (for example a JupyterHub service that
cannot move to FastAPI) works just as well if it meets this contract:

1. **HTML shell**: every URL under `baseUrl` returns the same page, which sets
   `window.__APP_CONFIG__`, loads `assets/main.css` and `main.js`
   (`type="module"`), and contains `<div id="root"></div>`:

   ```html
   <script>
     window.__APP_CONFIG__ = {
       baseUrl: "{{ service_prefix }}/app",
       apiUrl: "{{ api_url }}",
     };
   </script>
   <link rel="stylesheet" href="{{ service_prefix }}/static/<ui-package>/assets/main.css" />
   <script type="module" src="{{ service_prefix }}/static/<ui-package>/main.js"></script>
   ```

   The catch-all is what makes deep links and reloads work with
   `BrowserRouter`.

2. **Static files**: the Vite `outDir` is served under
   `{{ service_prefix }}/static/<ui-package>/`.

3. **Authentication by cookie**: requests are same-origin with
   `credentials: "same-origin"`. The frontend handles no tokens.

4. **CSRF**: the server sets an `_xsrf` cookie and accepts it back in the
   `X-CSRFToken` header. This is Tornado's native XSRF convention, so a Tornado
   backend supports it out of the box. A FastAPI backend has to check the header
   itself.

5. **JSON API with RFC 9457 errors**: failures answer with
   `application/problem+json` (`type`, `title`, `status`, `detail`, plus any
   extra fields). `detail` must be a sentence a user can read, because the UI
   shows it verbatim.

6. **An OpenAPI document**: the frontend's types are generated from it.
   FastAPI generates it. Tornado does not, so a Tornado backend needs another
   source (a hand-written spec, or a generator such as a Pydantic/apispec
   export). Whatever produces it must be runnable from the `export:openapi`
   npm script without a running deployment. The reference repo builds a
   throwaway app from the routers to do this.

7. **Permission trees**: every resource response includes an `actions` object
   with the current user's allowed operations (§7.3). All authorisation is
   enforced on the server. The tree only drives what the UI shows.

### Packaging into a Python wheel

When the UI ships inside a Python package, build it through
`hatch-jupyter-builder` so that `pip install .` runs `npm` automatically:

```toml
[tool.hatch.build]
artifacts = ["share/<package>/static/<ui-package>/*"]

[tool.hatch.build.hooks.jupyter-builder]
dependencies = ["hatch-jupyter-builder"]
build-function = "hatch_jupyter_builder.npm_builder"

[tool.hatch.build.hooks.jupyter-builder.build-kwargs]
path = "<ui-package>"
```

Keep `package.json`'s `version` in sync with the Python version. The reference
repo does this with `tbump`. CI must install Node before `pip install .`,
because the build hook calls `npm`.

---

## 13. Checklist for a new frontend

1. `npm create vite@latest <ui-package> -- --template react-ts`, then remove
   the demo files.
2. Install the dependencies from §1 at their current versions.
3. Replace `vite.config.ts`, the `tsconfig` files and `eslint.config.js` with
   the versions in §3. Add `.prettierignore`.
4. Write `index.css` with the theme from §9.1.
5. Add `config.ts`, `queryClient.ts` and `main.tsx` from §4, and
   `.env.development`.
6. Add `api/http.ts`, `api/client.ts` and `lib/errorMessage.ts` (§5).
7. Wire up `export:openapi` and `generate:api-types`, generate
   `schema.d.ts`, and write `types.ts` aliases.
8. Copy the `components/ui/` primitives and `hooks/ui/` from the reference
   repo, switching them to the semantic tokens.
9. For each backend resource: `api/<resource>.ts` →
   `hooks/<resource>/{keys,queries,mutations,index}.ts` →
   `domain/actions/<resource>.ts` → pages and tabs.
10. Add the CI steps from §3.

---

## 14. Where the reference repo deviates

`course-service-ui/` does not yet follow this guide in these places. Do not
copy these into a new project:

- `package.json` lists `@radix-ui/*`, `class-variance-authority`, `clsx`,
  `tailwind-merge`, `@tanstack/react-table`, `tailwindcss-animate`,
  `@tailwindcss/postcss`, `postcss` and `autoprefixer`, none of which the
  code uses.
- `index.css` defines `primary`, `secondary` and `destructive` tokens that no
  component uses. Components reference `hbrs-*` and `red-600` directly.
- `ConfirmDialog` uses `animate-in fade-in zoom-in-95` without an animation
  plugin, so those classes do nothing.
- `index.css` gives `thead` a `sky-100` background that `DataTable` overrides
  with `bg-gray-50`.
- `Row` contains a stray `dark:` class.
- `tsconfig` declares an `@types` alias for a `src/types` folder that does not
  exist.
- Some inputs have a `<label>` with no `htmlFor`.
- The membership mutation hooks repeat the same body for every role, and do not
  return the invalidation promise.
