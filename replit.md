# Taskflow

A full-stack project management app with kanban boards, task tracking, members, labels, and an activity feed — built for focused teams.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, Tailwind CSS v4, shadcn/ui, wouter, TanStack Query
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/project-manager/` — React+Vite frontend (@workspace/project-manager), preview at `/`
- `artifacts/api-server/` — Express API server (@workspace/api-server), at `/api`
- `lib/api-spec/` — OpenAPI spec (source of truth for all endpoints)
- `lib/api-client-react/src/generated/api.ts` — generated React Query hooks
- `lib/api-zod/src/generated/api.ts` — generated Zod schemas
- `lib/db/src/schema/` — Drizzle ORM schema (projects, members, labels, tasks, task_labels, comments, activity)
- `artifacts/project-manager/src/components/ui/` — shadcn/ui components + custom (task-detail-drawer, create-task-modal, create-project-modal)

## Architecture decisions

- **Contract-first API**: OpenAPI spec lives in `lib/api-spec`, Orval generates typed hooks and Zod schemas from it. Never write fetch calls by hand.
- **All mutations invalidate via query keys**: mutations call `queryClient.invalidateQueries` with the exact generated query key to keep UI in sync.
- **Dark-only theme**: The app is dark-forward only. No light mode toggle.
- **No placeholder images**: Avatars use initials + deterministic color from name hash.
- **Flat routing with wouter**: Routes registered in `App.tsx`, all under the monorepo base URL.

## Product

- **Dashboard**: Stats (active projects, total tasks, completion %, overdue), activity feed, task breakdown by status
- **Projects**: Grid of project cards with progress bars; create project modal with color picker
- **Project detail**: Kanban board (Todo / In Progress / In Review / Done); add task per column; click task to open detail drawer
- **All Tasks**: Filterable table (by project, status, priority, assignee); click row to open task drawer; create task modal
- **Members**: Team grid with role badges; invite member modal; delete confirmation
- **Settings**: Label manager with color picker (create/delete); workspace info

## User preferences

- Dark-forward cockpit aesthetic (dense, precise — like Linear/Figma)
- No emojis in the UI
- Initials-based avatar fallback, no placeholder image services

## Gotchas

- Run `pnpm --filter @workspace/api-spec run codegen` after any OpenAPI spec change before editing frontend code.
- API server binds to `PORT` env var (workflow provides 8080). Do not hard-code.
- `pnpm --filter @workspace/db run push` applies schema; run a seed script separately after fresh pushes.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
