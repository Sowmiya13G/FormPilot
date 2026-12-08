# FormPilot — Event/Registration Management Platform Audit Report

**Date:** 2026-12-07  
**Scope:** Read-only codebase audit (no source files modified).  
**Repo:** `/Userdisk/PROJECT/FormPilot` (git, branch `main`, clean working tree aside from local `.env.local` which is untracked/ignored).  
**Constraint:** No secrets, API keys, tokens, passwords, or credential values are reported.

---

## 1. Executive Summary

- **Overall project condition:** Working early-stage MVP/admin console ("FormPilot — The Registration Hub") with real Next.js App Router routes, MongoDB/Mongoose models, Auth.js wiring, Google Workspace integrations, and a standalone HTML export path. Functional for single-tenant/internal use; **not production-ready for a multi-tenant SaaS**.
- **Current architecture maturity:** Low-to-mid. Feature-shaped folders exist (`features/`, `components/form-builder/`, `lib/*`), but boundaries are inconsistent (DB access in page components, mixed responsibilities in large client components, duplicated types, auth bypass).
- **Major strengths:**
  - Clear domain model and Mongoose schemas (`src/models/*.ts`, `src/types/index.ts`).
  - Real public registration pipeline with Zod validation, idempotency, rate limiting, CORS, and server-side ticket recalculation (`src/app/api/public/registrations/route.ts`, `src/lib/validations/registration.ts`, `src/lib/rate-limit/index.ts`, `src/lib/security/cors.ts`).
  - Reusable form-builder/dynamic-renderer/conditional engine (`src/components/form-builder/*`, `src/components/dynamic-form/*`).
  - Standalone single-file HTML export path (`src/lib/html-export/*`) with unit coverage.
  - Google Drive/Sheets/Gmail integration modules with token encryption at rest (`src/lib/google/*`, `src/lib/crypto/encryption.ts`).
  - Dev-friendly local JSON data mode (`USE_LOCAL_DATA`) with Mongoose-proxy (`src/lib/db/{config,local-store,model-proxy,mongoose}.ts`).
  - Vitest unit/integration tests present (`tests/unit/*`, `tests/integration/public-registration-api.test.ts`).
- **Major risks:**
  - **Auth/RBAC effectively bypassed (code-evidenced):** `src/lib/auth/permissions.ts` returns a dev admin when `AUTH_SECRET` is missing or on auth errors, and returns dev admin on forbidden role checks. `src/middleware.ts` does not protect routes (only redirects `/` -> `/dashboard`).
  - **No multi-tenancy:** no Organization/Tenant/Membership model and no `orgId` scoping on any entity/query.
  - **Config/security posture:** `.env.local` exists locally (untracked; values not reported) with placeholders for Google OAuth; no runtime env validation/fail-closed boot. Auth secret is required by Auth.js but app logic masks missing-auth cases.
  - **Missing App Router resilience boundaries:** no `error.tsx`, `global-error.tsx`, `not-found.tsx`, or `loading.tsx` files under `src/app`.
  - **Type/schema duplication & drift risk:** domain interfaces duplicated in `src/types/index.ts` and `src/models/*.ts`.
  - **Dependency/platform risk:** Next 16.4.5 + React 19 + NextAuth v5 beta + `next.config.ts` experimental `cacheComponents`/Turbopack CSS rule; conventions should be verified against installed Next docs.
- **Top five priorities:**
  1. Enforce real authentication/authorization (middleware + server guards) and remove fail-open dev-admin bypass.
  2. Add fail-closed environment validation (required secrets/config) and production-safe auth config.
  3. Design multi-tenant domain model (`Organization`, `Membership`, `orgId` scoping) before adding SaaS features.
  4. Add global error/loading/not-found boundaries and standardize API error/auth handling.
  5. Consolidate types/source-of-truth, reduce `any`/duplication, and add CI (`lint`, `tsc`, `test`, `build`).

---

## 2. Existing Project Inventory

### 2.1 Framework, Runtime, and Dependencies (verified)

| Area | Evidence (file) | Finding |
|---|---|---|
| Package manager / scripts | `package.json` | Scripts: `dev` (next dev), `build`, `start`, `lint` (eslint), `test`/`test:unit` (vitest run), `seed:admins`, `seed:wonderla`, `db:push`. |
| Next.js | `package.json`, `next.config.ts` | `next@16.4.5` (App Router). `next.config.ts`: `experimental.agentFeedback: true`, `cacheComponents: true`, `partialPrefetching: true`, turbopack rule for `*.css` via `@tailwindcss/turbopack`. |
| React | `package.json` | `react@19.3.0`, `react-dom@19.3.0`. |
| TypeScript | `package.json`, `tsconfig.json` | `typescript@^5`; `strict: true`, `noEmit: true`, `moduleResolution: bundler`, `paths: {"@/*": ["./src/*", "./*"]}`. |
| Styling | `package.json`, `src/app/globals.css` | Tailwind CSS v4 (`tailwindcss@^4`, `@tailwindcss/turbopack@^4`); `globals.css` uses `@import "tailwindcss"` and `@theme inline` tokens. No `tailwind.config.*`. |
| Auth | `package.json`, `src/lib/auth/index.ts`, `src/auth.config.ts` | `next-auth@^5.0.0-beta.32` (Auth.js v5 style). Google provider; JWT session strategy. |
| Database | `package.json`, `src/lib/db/*` | `mongoose@^9.12.0`; local JSON mode via `USE_LOCAL_DATA`; no Prisma/Postgres packages or usage found. |
| Validation | `package.json`, `src/lib/validations/*` | `zod@^4.6.7`. |
| Integrations | `package.json`, `src/lib/google/*`, `src/lib/email/*` | `googleapis@^189.0.0` (Drive/Sheets/Gmail). |
| Testing | `package.json`, `vitest.config.mts`, `tests/*` | `vitest@^5.1.0`, `@vitejs/plugin-react`, `vite`. Unit + integration tests present. |
| Linting | `eslint.config.mjs` | ESLint 9 + `eslint-config-next` core-web-vitals + TypeScript. |

### 2.2 Routes, Layouts, and Pages

**App Router structure (verified):** `src/app/` with route groups `(admin)`, `(auth)`, `(public)`.

| Route / File | Purpose | Rendering notes |
|---|---|---|
| `src/app/layout.tsx` | Root layout, metadata, global providers | Wraps with `SessionProvider` + `ToastProvider`; imports `globals.css`. |
| `src/app/page.tsx` | Root redirect | Redirects to `/dashboard`. |
| `src/app/(auth)/login/page.tsx` | Google sign-in page | Client component; uses `signIn('google')`; shows auth error reason from query. |
| `src/app/(auth)/unauthorized/page.tsx` | Access denied page | Client component. |
| `src/app/(admin)/layout.tsx` | Admin shell | Sidebar + header + content container; `Suspense` fallback for sidebar. |
| `src/app/(admin)/dashboard/page.tsx` | Dashboard overview | Server component (async) with hardcoded KPI placeholders. |
| `src/app/(admin)/registration-templates/page.tsx` | Template list loader | Server; loads templates; renders `RegistrationTemplateListClient`. |
| `src/app/(admin)/registration-templates/new/page.tsx` | New template builder | Renders builder flow (client-heavy). |
| `src/app/(admin)/registration-templates/[templateId]/page.tsx` | Edit template | Template editor by id. |
| `src/app/(admin)/components/page.tsx` | Component catalog | Server loader + `ComponentCatalogClient`. |
| `src/app/(admin)/components/new/page.tsx` | New component | Component creation. |
| `src/app/(admin)/components/[componentId]/page.tsx` | Edit component | Component edit. |
| `src/app/(admin)/registrations/page.tsx` | Registrations list | Server loader + `RegistrationsClient`. |
| `src/app/(admin)/registrations/[registrationId]/page.tsx` | Registration detail | Detail view. |
| `src/app/(admin)/send-email/page.tsx` | Email campaign composer | Server/client composition. |
| `src/app/(admin)/users/page.tsx` | User management | Server loader + `UserListClient`; calls `requireAdmin()`. |
| `src/app/(admin)/settings/page.tsx` | Settings/integrations | Server/client composition. |
| `src/app/(public)/register/[slug]/page.tsx` | Public published registration form | Server loads published template + active components; renders `DynamicFormRenderer`. |

**Missing route-boundary files (verified absent):** `error.tsx`, `global-error.tsx`, `not-found.tsx`, `loading.tsx` (no matches under `src/app`).

### 2.3 API Routes

| API route | File | Purpose (observed) |
|---|---|---|
| Auth (NextAuth) | `src/app/api/auth/[...nextauth]/route.ts` | Exposes Auth.js GET/POST handlers. |
| Public registration submit | `src/app/api/public/registrations/route.ts` | Public ingestion; CORS, rate-limit, idempotency, validation, Drive/Sheets sync side effects. |
| Public template fetch | `src/app/api/public/templates/[slug]/route.ts` | Public template read (published template data). |
| Users | `src/app/api/users/route.ts`, `src/app/api/users/[userId]/route.ts` | User list/create/update (admin flows). |
| Templates | `src/app/api/templates/route.ts`, `src/app/api/templates/[templateId]/route.ts` (+ `export/publish/unpublish`) | Template CRUD/publish/export. |
| Components | `src/app/api/components/route.ts`, `src/app/api/components/[componentId]/route.ts` | Component catalog CRUD. |
| Registrations | `src/app/api/registrations/route.ts`, `src/app/api/registrations/[registrationId]/route.ts` (+ `sync-sheets`, `files/[fileId]`) | Admin registration management, sync, secure file proxy. |
| Settings | `src/app/api/settings/route.ts` | System settings read/update. |
| Audit logs | `src/app/api/audit-logs/route.ts` | Audit log access. |
| Email | `src/app/api/email/campaigns/route.ts`, `.../[campaignId]/send/route.ts`, `.../test/route.ts` | Campaign create/send/test. |
| Google integrations | `src/app/api/integrations/google/*` | OAuth connect/callback/test, Drive/Sheets helpers. |
| Health | `src/app/api/health/route.ts` | DB connectivity/uptime health response. |

### 2.4 Components, Hooks, Utilities, and Modules

**Shared UI components**
- `src/components/ui/Button.tsx` — reusable button with variants/sizes/loading.
- `src/components/ui/Card.tsx` — card primitives.
- `src/components/ui/Badge.tsx` — badge variants.

**Layout/components**
- `src/components/layout/AdminSidebar.tsx` — collapsible/mobile sidebar nav.
- `src/components/layout/AdminHeader.tsx` — header/title/user/session sign-out.
- `src/components/layout/SessionProvider.tsx` — NextAuth session provider wrapper.

**Form builder**
- `src/components/form-builder/FormBuilder.tsx` — main builder orchestrator.
- `ComponentPalette.tsx`, `ComponentEditor.tsx`, `ComponentCard.tsx`, `FieldConfigModal.tsx`, `FieldPreview.tsx`, `ConditionalRulesBuilder.tsx`, `ValidationConfigForm.tsx`, `ThemeConfigurator.tsx`, `IntegrationSettingsTab.tsx`, `StandalonePreviewModal.tsx`.

**Dynamic form runtime (app-side preview/public render)**
- `src/components/dynamic-form/DynamicFormRenderer.tsx` — renders template fields, evaluates visibility, computes ticket summary, submits.
- `src/components/dynamic-form/FieldRenderer.tsx` — field rendering.
- `src/components/dynamic-form/evaluateCondition.ts` — conditional rule evaluation.

**User/admin client components**
- `src/components/users/InviteUserModal.tsx`, `EditUserRoleModal.tsx`.
- `src/app/(admin)/components/ComponentCatalogClient.tsx`, `registrations/RegistrationsClient.tsx`, `registration-templates/RegistrationTemplateListClient.tsx`, `send-email/EmailComposerClient.tsx`, `settings/SettingsClient.tsx`, `users/UserListClient.tsx`.

**Contexts / hooks**
- `src/context/SidebarContext.tsx` (`useSidebar`), `src/context/ToastContext.tsx` (`useToast`). No `src/hooks/` directory.

**Lib / services / utilities**
- Auth: `src/lib/auth/index.ts`, `src/lib/auth/permissions.ts`.
- DB: `src/lib/db/config.ts`, `mongoose.ts`, `local-store.ts`, `model-proxy.ts`.
- Validation: `src/lib/validations/{template,registration,component,user}.ts`.
- Security: `src/lib/security/{cors,sanitize-sheet}.ts`, `src/lib/rate-limit/index.ts`, `src/lib/crypto/encryption.ts`.
- Google/email: `src/lib/google/{auth,drive,sheets}.ts`, `src/lib/email/{gmail,template-builder}.ts`.
- Export: `src/lib/html-export/{generate-standalone-html,generate-wonderla-html,embedded-css,embedded-runtime-js}.ts`.
- Audit: `src/lib/audit/index.ts`.
- Feature domain: `src/features/templates/{ticketCalculator,wonderla-template.definition}.ts`.

**Models (Mongoose)**
- `src/models/{User,Component,RegistrationTemplate,Registration,Integration,SystemSetting,AuditLog,EmailCampaign}.ts`.

**Types**
- `src/types/index.ts` (domain interfaces/enums/API response).

**Config / ops**
- `next.config.ts`, `tsconfig.json`, `eslint.config.mjs`, `vitest.config.mts`, `.env.example`, `.gitignore`, `package.json`, `README.md`, `SECURITY.md`.
- No `components.json` (shadcn) and no `tailwind.config.*` found.

**Scripts / tests**
- Scripts: `scripts/seed-admins.ts`, `scripts/seed-wonderla-template.ts`, `scripts/migrate-local-to-db.ts`.
- Tests: `tests/unit/conditional-engine.test.ts`, `local-store.test.ts`, `mobile-regex.test.ts`, `sanitize-sheet.test.ts`, `standalone-wonderla-export.test.ts`, `ticket-calculator.test.ts`, `toast.test.ts`; `tests/integration/public-registration-api.test.ts`.

---

## 3. Task-by-Task Audit

Status definitions used: **Complete** = implemented and suitable; **Partial** = exists but needs improvement; **Missing** = not implemented; **Blocked** = cannot be verified.

| Task ID | Task | Status | Findings | Recommended Action |
|---|---|---|---|---|
| 1.1 | Audit Existing Next.js Frontend | Partial | Next 16.4.5 App Router, React 19, TS strict, Tailwind v4, Mongoose, NextAuth v5 beta, Zod. Entry/layouts/routes/API routes present. State is local React state + 2 contexts. `next.config.ts` enables `cacheComponents`/turbopack CSS rule. `middleware.ts` only redirects `/` and does not protect routes. | Verify Next 16.4.5 middleware/cacheComponents conventions against installed docs; add real route protection; document server/client boundaries. |
| 1.2 | Identify Existing Pages and Components | Complete | Pages/layouts/components/hooks/utils/API routes inventoried with paths in §2. Important modules: `FormBuilder.tsx` (builder orchestration), `DynamicFormRenderer.tsx` (runtime form), `public/registrations/route.ts` (ingestion), `google/*.ts` (integrations). | Use this inventory as the baseline for feature ownership/refactor planning. |
| 1.3 | Identify Incomplete and Duplicate Components | Partial | Duplicated domain types (models vs `src/types/index.ts`). Auth bypass placeholders (`src/lib/auth/permissions.ts`). Unused imports in `src/components/layout/AdminHeader.tsx`. Hardcoded dashboard KPIs (`src/app/(admin)/dashboard/page.tsx`). No `error/loading/not-found` boundaries. Some `confirm/alert` and console-only handling. No evidence of dead tracked env files. | Consolidate types; remove dead imports/components only after usage checks; replace hardcoded KPIs; add boundaries; standardize UX error handling. |
| 1.4 | Finalize Application Architecture | Partial | Current shape is a small modular monolith (App Router + route handlers + Mongoose + Zod). Not SaaS-ready: no tenant/org boundary, no service layer, no enforced auth boundary, mixed data-access in UI. | Adopt feature-modular monolith: thin `app/` routing, `features/<domain>` services/schemas/ui, shared infra in `lib/`. Add tenant/auth boundaries first. |
| 1.5 | Organize Feature-Based Folder Structure | Partial | Some feature grouping exists (`src/features/templates`, `src/components/form-builder`). Domain logic still spread across `app/(admin)/*Client.tsx`, `lib/`, and `models/`. | Gradually move domain logic into `src/features/<domain>/{components,server,schemas,types}`; keep route files thin. |
| 1.6 | Configure TypeScript Strict Mode | Partial | `strict: true` is enabled. Risks remain: duplicated interfaces, `any`/casts (`JSON.parse(JSON.stringify)`, local-store `any`, broad records), some implicit return/weak typing patterns. | Keep strict mode; add lint rules for `any`; centralize types; consider `noUncheckedIndexedAccess` after remediation plan. |
| 1.7 | Configure Tailwind CSS | Partial | Tailwind v4 is configured and used. Design tokens exist in `globals.css` but usage mixes token colors and ad-hoc `slate/blue/purple` utility choices; no Tailwind config file (acceptable for v4). | Standardize token usage and component variants; document Tailwind v4 setup; avoid one-off styling drift. |
| 1.8 | Configure shadcn/ui | Missing | No `components.json`, no shadcn/ui/Radix-based component set. Custom `ui/Button|Card|Badge` exist. | Either keep custom primitives and formalize them, or adopt shadcn/ui incrementally (do not install during audit). |
| 1.9 | Reusable UI Components | Partial | Reusable: `Button`, `Card`, `Badge`. Missing shared primitives: Input, Select, Textarea, Checkbox, Radio, Dialog/Modal, Table, Tabs, Tooltip, Toast primitive (toast exists as context only). A11y/variants inconsistent across admin screens. | Build/standardize `components/ui` primitives with a11y, variants, and tests; replace repeated form controls. |
| 1.10 | Common Page Layouts | Partial | Root and Admin layouts exist; auth/public pages are standalone. No dedicated auth layout component; breadcrumbs are title-mapped only; no reusable page header/empty container pattern. | Add auth layout, reusable page header/breadcrumb/empty-state containers, keep admin shell. |
| 1.11 | Global Error Handling | Missing | No `error.tsx`/`global-error.tsx`/`not-found.tsx`. API errors are ad-hoc; `handleAuthError` exists (`src/lib/auth/permissions.ts`) but not consistently used. Some client flows use `alert/confirm`. | Add route error/not-found boundaries; centralize API error envelope and logging; use UI dialogs/toasts. |
| 1.12 | Loading and Empty States | Partial | Some Suspense fallbacks exist (admin layout, users/templates/registrations/public register). No route `loading.tsx` files, no shared skeleton/empty-state system. | Add `loading.tsx` for major segments and shared skeleton/empty-state components. |
| 1.13 | Environment Variables | Partial | `.env.example` present and comprehensive. `.env.local` exists locally (untracked, ignored). `.env.example` is tracked; no other `.env` tracked. Code has env fallbacks; no runtime env schema. Missing-auth behavior is fail-open in permissions. | Add env schema validation; fail closed for auth/crypto secrets; document required vs optional envs. |
| 1.14 | Git Repository and Branching Strategy | Partial | Git initialized on `main`; `.gitignore` correctly ignores `.env*` and `.next`; recent small commit history. No CI workflow found. | Use trunk + short-lived feature branches, PR review, protected `main`, required CI checks. |
| 1.15 | Development and Production Environments | Partial | Dev/build/start/test/seed scripts exist. No deployment config, no formal env separation, no observability/monitoring config. `health` endpoint exists (`src/app/api/health/route.ts`) but local-mode behavior may be semantically ambiguous. | Define dev/stage/prod env contract, add CI/CD, config validation, structured logging/monitoring, and production auth hardening. |

---

## 4. Duplicate and Incomplete Components

| Path | Finding | Severity | Recommended Action |
|---|---|---|---|
| `src/types/index.ts` + `src/models/{User,Component,RegistrationTemplate,Registration,EmailCampaign,AuditLog,Integration,SystemSetting}.ts` | Duplicated/parallel domain type definitions (enums/interfaces) create drift risk. | High | Consolidate to a single source of truth (shared schema-derived types or canonical type module). |
| `src/lib/auth/permissions.ts` | Dev-admin bypass: returns `DEV_ADMIN` when `AUTH_SECRET` missing, when session absent/errors, and when role is forbidden. | Critical | Remove fail-open behavior; enforce 401/403; allow explicit dev bypass only behind non-production guard. |
| `src/middleware.ts` | No authentication/authorization enforcement; only redirects `/` to `/dashboard`. | Critical | Protect admin routes and APIs via supported Next 16 auth/middleware pattern; redirect unauthenticated users to `/login`. |
| `src/lib/auth/index.ts` + `src/auth.config.ts` | Auth config supports env-based secrets/providers but depends on deployment env correctness; no boot-time validation. | High | Add env schema validation and startup checks; fail closed on missing required auth config. |
| `src/app/(admin)/dashboard/page.tsx` | Hardcoded KPI values and static "quick links" rather than real metrics. | Medium | Replace with real aggregate queries/service calls and loading/empty/error states. |
| `src/components/layout/AdminHeader.tsx` | Unused imports/values (`PanelLeftClose`, `PanelLeftOpen`, `isCollapsed`, `toggleCollapse`). | Low | Remove dead code after confirming no intended UI behavior. |
| `src/components/form-builder/ComponentCard.tsx`, `ComponentEditor.tsx`, `FieldPreview.tsx`, `ValidationConfigForm.tsx` | Potentially overlapping/underused builder surfaces relative to `FormBuilder.tsx`/`FieldConfigModal.tsx`/`ComponentPalette.tsx`. | Medium | Verify imports/usages; consolidate into one editor flow to reduce maintenance. |
| `src/app/(admin)/*/*Client.tsx` | Large client components mix fetching, mutation, state, and presentation. | Medium | Extract feature hooks/services and presentational components. |
| `src/lib/db/local-store.ts` | Partial Mongoose-like API emulation (good for dev) can diverge from real Mongoose behavior. | Medium | Keep dev/test-only; document supported query surface; add parity tests for used operators. |
| `src/app/*` (all segments) | Missing `error.tsx`/`global-error.tsx`/`not-found.tsx`/`loading.tsx`. | High | Add segment-level boundaries and shared fallback UI. |
| `src/components/ui/*` | Only Button/Card/Badge exist; form/table/dialog primitives missing. | Medium | Add shared primitives (or adopt shadcn/ui) to remove repeated markup and improve a11y. |

*No component was marked unused without considering import risk; builder subcomponents listed as "potential overlap" require usage verification before removal.*

---

## 5. Architecture Recommendation

### Recommended architecture (best fit for current project)

**Modular monolith on Next.js App Router (App Router remains).**

- **`app/` (routing shell only):** layouts, pages, route handlers, metadata, loading/error boundaries. Minimal logic.
- **`features/<domain>/` (business modules):** `components/`, `server/` (services/actions), `schemas/`, `types/`, `utils/` per domain.
- **`lib/` (cross-cutting infra):** db connection, auth, env, crypto, rate-limit, google clients, logging.
- **`models/` (persistence):** Mongoose schemas/models only.
- **`components/ui/` (design system primitives):** reusable accessible primitives.

### Why this fits

- Matches existing codebase (already App Router + `features/templates` + `lib/*` + `models/*`).
- Avoids a risky rewrite while creating clear seams for multi-tenancy.
- Supports server-first reads (RSC) with client islands for builder/forms.
- Keeps standalone export/public ingestion isolated from admin UI.

### Target domain modules

`auth`, `organizations`, `users`, `events/templates`, `components` (field catalog), `registrations`, `tickets`, `notifications` (email/WhatsApp), `analytics`, `settings/integrations`, `audit`.

### Multi-tenant readiness (required for stated SaaS goal)

Current state: **not multi-tenant**. Recommended minimum model:
- `Organization` (tenant)
- `Membership` (`userId`, `orgId`, `role`, status)
- `orgId` on tenant-owned records (templates, components, registrations, campaigns, integrations, settings, audit logs where applicable)
- Tenant scoping enforced in every service/query and in authz checks.

### API/service/state strategy

- Route handlers validate input with Zod -> call server service -> return typed `ApiResponse`.
- Centralize authz (`requireUser`, `requireOrgRole`) and error mapping.
- Use server components for reads where practical; client state only for interactive flows.
- Introduce a small API client/fetch wrapper for client components (typed errors/loading).

---

## 6. Recommended Folder Structure

### Current structure (observed)

```text
src/
  app/
    (admin)/...
    (auth)/...
    (public)/register/[slug]/...
    api/...
    globals.css
    layout.tsx
    page.tsx
  auth.config.ts
  middleware.ts
  components/
    dynamic-form/
    form-builder/
    layout/
    ui/
    users/
  context/
  features/
    templates/
  lib/
    audit/ auth/ crypto/ db/ email/ google/ html-export/ rate-limit/ security/ validations/
  models/
  types/
scripts/
tests/
```

### Recommended structure (proposed additions clearly marked)

```text
src/
  app/                         # EXISTING - thin routing only
    (admin)/
      dashboard/
        page.tsx               # EXISTING
        loading.tsx            # PROPOSED
        error.tsx              # PROPOSED
      ... (other admin routes)
    (auth)/
      login/page.tsx           # EXISTING
      unauthorized/page.tsx    # EXISTING
      layout.tsx               # PROPOSED
    (public)/...
    api/...                    # EXISTING handlers (thin)
    error.tsx                  # PROPOSED
    global-error.tsx           # PROPOSED
    not-found.tsx              # PROPOSED
  components/
    ui/                        # EXISTING + PROPOSED primitives
      Button.tsx               # EXISTING
      Card.tsx                 # EXISTING
      Badge.tsx                # EXISTING
      Input.tsx                # PROPOSED
      Select.tsx               # PROPOSED
      Textarea.tsx             # PROPOSED
      Dialog.tsx               # PROPOSED
      Table.tsx                # PROPOSED
      Skeleton.tsx             # PROPOSED
      EmptyState.tsx           # PROPOSED
    layout/                    # EXISTING
    form-builder/              # EXISTING (consolidate after usage check)
    dynamic-form/              # EXISTING
  features/                    # EXISTING - expand by domain
    templates/                 # EXISTING
    auth/                      # PROPOSED
    organizations/             # PROPOSED
    users/                     # PROPOSED
    registrations/             # PROPOSED
    components/                # PROPOSED (field catalog domain)
    notifications/             # PROPOSED
    analytics/                 # PROPOSED
    settings/                  # PROPOSED
    audit/                     # PROPOSED
  lib/
    db/ auth/ google/ email/ html-export/ security/ validations/  # EXISTING
    env.ts                     # PROPOSED (Zod env schema)
    api/                       # PROPOSED (response/error helpers)
  models/                      # EXISTING (+ Organization/Membership PROPOSED)
  types/                       # EXISTING (shrink to shared/API types)
  hooks/                       # PROPOSED
  config/                      # PROPOSED
```

### Move / consolidate / remove (plan only)

- **Remain:** all current routes, form builder, dynamic renderer, export, Google/email libs, models, tests, scripts.
- **Move later:** admin `*Client.tsx` domain logic into `features/*`; auth guards to shared server helpers.
- **Consolidate:** duplicate model/type interfaces; overlapping form-builder subcomponents after confirmed usage.
- **Remove later (after verification):** unused imports (e.g. `AdminHeader.tsx`), dev-admin fail-open path, hardcoded dashboard placeholders.

---

## 7. Security and Technical Risks

| Risk | Severity | Evidence | Notes |
|---|---|---|---|
| Auth bypass / fail-open admin | Critical | `src/lib/auth/permissions.ts` (`DEV_ADMIN` fallback; returns dev admin on missing auth/forbidden/error). | Grants admin context instead of denying access. Must be removed/fenced. |
| No route protection in middleware | Critical | `src/middleware.ts` only redirects `/` to `/dashboard`; no session/role checks. | Admin UI/API rely on inconsistent downstream checks. |
| No multi-tenant isolation | Critical | No org/tenant/membership model; no `orgId` in schemas (`src/models/*`, `src/types/index.ts`). | Cross-tenant data isolation impossible in current design. |
| Secrets/config handling gaps | High | `.env.local` exists locally (untracked; values not reported). No runtime env validation. `.env.example` includes secret-bearing keys. | Fail-closed config needed for AUTH_SECRET/ENCRYPTION_SECRET/Google creds. |
| Public API attack surface controls partial | Medium | `src/app/api/public/registrations/route.ts` has rate limit + CORS + idempotency + Zod validation (good). | Still needs consistent logging/monitoring and review of all other public/admin endpoints. |
| Missing error boundaries / not-found | High | No `error.tsx`/`global-error.tsx`/`not-found.tsx` under `src/app`. | Unhandled render errors degrade UX and leak framework defaults. |
| Type drift / unsafe casts | Medium | Duplicated types (`src/types/index.ts` vs models), `any` in local-store/proxies, JSON stringify/parse cloning. | Increases regression risk during refactors. |
| Dependency/platform churn | Medium | `next@16.4.5`, `react@19.3.0`, `next-auth@5.0.0-beta.32`, `next.config.ts` `cacheComponents` experimental. | Verify against installed Next 16 docs; pin/upgrade deliberately. |
| Local JSON store parity limits | Medium | `src/lib/db/local-store.ts` implements subset of Mongoose query API. | Acceptable for dev; can diverge from production Mongo behavior. |
| Operational readiness gaps | Medium | No CI workflow, no deployment config, no structured monitoring/tracing. | Increases release and regression risk. |

**Not claimed as vulnerabilities (without further evidence):** SQL/NoSQL injection, XSS, SSRF, or secret exfiltration. Findings above are code-evidenced design/config risks.

---

## 8. Implementation Backlog

| Task ID | Description | Priority | Dependencies | Files involved | Required skills | Effort | Acceptance criteria |
|---|---|---|---|---|---|---|---|
| B-001 | Enforce real auth for admin pages/APIs (supported Next 16 pattern) | Critical | None | `src/middleware.ts` (or proxy equivalent), `src/lib/auth/*`, `src/app/(admin)/**`, `src/app/api/**` | Next.js 16, Auth.js | M | Unauthenticated users redirected to `/login`; protected APIs return 401/403; no anonymous admin access. |
| B-002 | Remove DEV_ADMIN fail-open bypass | Critical | B-001 | `src/lib/auth/permissions.ts`, `.env.example`, docs | Auth/security | S | Missing session/role never returns admin; any dev bypass is explicit, non-prod only, default off. |
| B-003 | Add runtime env validation (fail closed) | High | B-002 | `src/config/env.ts` (new), `src/lib/auth/*`, `src/lib/db/*`, `src/lib/google/*` | Zod, Node config | S | App fails with clear non-secret error when required env missing; required/prod envs documented. |
| B-004 | Add `error.tsx`/`global-error.tsx`/`not-found.tsx` | High | None | `src/app/error.tsx`, `src/app/global-error.tsx`, `src/app/not-found.tsx`, segment error files | Next App Router | S | Render/runtime errors and 404s show safe branded fallbacks. |
| B-005 | Add loading skeletons/empty states | Medium | B-004 | `src/app/(admin)/*/loading.tsx`, `src/components/ui/Skeleton.tsx`, `EmptyState.tsx` | React/Tailwind | S | Major admin routes show consistent loading/empty UX. |
| B-006 | Standardize API response/auth/error helpers | High | B-001 | `src/lib/api/*` (new), `src/app/api/**` | TS/API design | M | APIs use shared auth guard + error mapping + `ApiResponse` shape. |
| B-007 | Introduce Organization + Membership models | Critical | B-001 | `src/models/Organization.ts`, `src/models/Membership.ts`, `src/types/index.ts`, seeds | Mongoose, domain modeling | M | Tenant and membership records can be created/queried; roles defined per org. |
| B-008 | Add `orgId` scoping across tenant data | Critical | B-007 | `src/models/*`, `src/app/api/*`, services | Mongoose/security | L | All tenant-owned reads/writes require org context; cross-tenant access tests pass. |
| B-009 | Consolidate duplicated domain types | High | B-007 | `src/types/index.ts`, `src/models/*.ts`, feature schemas | TypeScript | M | Single canonical type source; no duplicated interface definitions. |
| B-010 | Build shared UI form primitives | Medium | None | `src/components/ui/{Input,Select,Textarea,Dialog,Table,Tabs,Tooltip}.tsx` | React/a11y/Tailwind | M | Admin screens reuse primitives; labels/focus/keyboard basics work. |
| B-011 | Refactor admin clients into feature modules | Medium | B-006,B-009 | `src/app/(admin)/*Client.tsx`, `src/features/*` | Next/React architecture | L | Route files thin; domain logic in services/hooks; behavior unchanged. |
| B-012 | Replace hardcoded dashboard KPIs with real data | Medium | B-006 | `src/app/(admin)/dashboard/page.tsx`, data services | Mongoose/Next RSC | S | KPIs show real counts; failures render safe fallback. |
| B-013 | Add CI quality gates | High | None | `.github/workflows/ci.yml` (new), `package.json` | CI/GitHub Actions | S | CI runs lint, typecheck, test, build on PRs. |
| B-014 | Harden Google integration config/token lifecycle | High | B-003 | `src/lib/google/*`, `src/lib/crypto/encryption.ts`, `src/models/Integration.ts` | OAuth/Google APIs/security | M | Missing config fails clearly; token refresh/store errors handled; no secret leakage in logs/responses. |
| B-015 | Confirm Next 16 config conventions (`middleware`, `cacheComponents`) | Medium | None | `next.config.ts`, `src/middleware.ts`, docs check | Next.js 16 | S | Config follows installed Next 16 guidance; no deprecated/unsafe auth pattern. |

---

## 9. Recommended Implementation Sequence

1. **B-015 → B-001 → B-002 → B-003** (security/foundation): confirm Next 16 conventions, enforce auth, remove bypass, fail-closed env.
2. **B-006 → B-004 → B-005** (platform reliability): standardize API/errors, add error/not-found/loading boundaries.
3. **B-007 → B-008 → B-009** (SaaS readiness): tenant model, org scoping, canonical types.
4. **B-010 → B-011 → B-012** (maintainability/UI): shared primitives, feature extraction, real dashboard data.
5. **B-013 → B-014** (release hardening): CI gates and Google integration production hardening.

**Dependencies note:** No multi-tenant feature work should start before B-007/B-008 design is approved; no public rollout before B-001/B-002/B-003.

---

## 10. Final Readiness Assessment

1. **Is the current frontend foundation suitable for this SaaS?**  
   **Partially.** It is a usable single-tenant MVP/prototype. It is not yet suitable for a multi-tenant Event Management SaaS because authentication is fail-open, routes are not protected, and there is no tenant isolation model.

2. **What must be fixed before building additional features?**  
   Real auth/RBAC enforcement, removal of DEV_ADMIN bypass, fail-closed env validation, tenant/org data model + query scoping, and standardized error/API boundaries.

3. **What can be reused?**  
   App Router structure, Mongoose models, Zod validations, form builder, dynamic form renderer/conditional engine, ticket calculator, standalone HTML export, Google Drive/Sheets/Gmail modules, public registration ingestion flow, existing tests/scripts.

4. **What should be consolidated?**  
   Duplicated type definitions, overlapping form-builder subcomponents (after usage verification), repeated admin form/table patterns into shared UI primitives, and scattered data-access/mutation logic into feature services.

5. **What should not be changed?**  
   The working public registration contract (validation/idempotency/rate-limit/CORS), standalone export runtime approach, Google Sheets header-mapping/sanitization behavior, and existing URL/route semantics until a migration plan is approved.

6. **What are the next five implementation tasks?**  
   1) B-015 Confirm Next 16 auth/middleware + config conventions.  
   2) B-001 Enforce real route/API protection.  
   3) B-002 Remove DEV_ADMIN fail-open behavior.  
   4) B-003 Add env schema validation (fail closed).  
   5) B-007 Design/implement Organization + Membership schema.

---

## Audit Evidence Notes

- Inspected actual source files under `src/`, config files, `scripts/`, `tests/`, and git metadata.
- Did not modify, create, delete, or refactor source code; did not install packages; did not run mutating commands.
- `.env.local` exists locally but is untracked/ignored; its values were not read into this report.
- This report reflects the codebase state at audit time (including previously-applied local fixes present in the working tree).