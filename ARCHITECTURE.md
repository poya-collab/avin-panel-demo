# ARCHITECTURE — Avin Pharma Group Portal (گروه دارویی اوین)

This document describes the architecture, data abstraction boundary, and Phase 2 security readiness checklist for the **Avin Pharma Group** enterprise web portal covering its three subsidiaries:

1. **اوین دارو (Avin Darou)**
2. **دارو درمان پارس (Darou Darman Pars)**
3. **دنیادارو سپهر (Donya Darou Sepehr)**

---

## 1. Tech Stack & Hosting Strategy

- **Framework:** React 19 + TypeScript (strict mode) + Vite 6
- **Styling:** Tailwind CSS v4 + `Vazirmatn` Persian typography (`tabular-nums` for KPIs & numbers)
- **Direction:** Full RTL (`<html lang="fa" dir="rtl">`)
- **Validation:** `zod` runtime schemas for every form and CRUD payload
- **Linting & Formatting:** ESLint 9 (`@typescript-eslint`, security-friendly rules: `no-eval`, `no-implied-eval`, `no-new-func`, `no-script-url`, no `any`) + Prettier
- **Static Deployment Ready:**
  - `vite.config.ts` sets `base: './'` for relative asset paths.
  - Hash-based routing (`#/dashboard`, `#/org-chart`, etc.) guarantees zero 404s on GitHub Pages and Cloudflare Pages.
  - Initials-based avatars and CSS/SVG event banners ensure zero external broken image dependencies and strict CSP compatibility.

---

## 2. Folder Structure

```text
src/
├── types/          # Domain TypeScript interfaces (Company, Department, Employee, Course, SopDocument, Candidate, ...)
├── data/           # 100% synthetic Persian mock data seed (no real credentials or company records)
├── utils/
│   ├── permissions.ts  # Client-side RBAC helper matrix (UI/UX flow ONLY — Phase 2 enforces server-side)
│   ├── schemas.ts      # Zod validation schemas for all forms and CRUD actions
│   ├── persian.ts      # Persian digit formatting, duration/currency helpers, safe mailto: sanitization
│   └── storage.ts      # Safe JSON localStorage wrapper
├── services/       # Backend-swappable Data Access Layer
│   ├── dataStore.ts        # Reactive in-memory + localStorage store with resetDemoData()
│   ├── authService.ts      # Demo session management & role switcher
│   ├── orgService.ts       # Multi-company org chart, departments & single-record employee CRUD
│   ├── academyService.ts   # Courses (seen/completed), SOPs (versioned), Resume Bank CRUD
│   ├── dashboardService.ts # News/events CRUD, polls voting, CSR challenge check-ins & comments
│   └── chatService.ts      # Direct & group internal messaging + mock attachment metadata
├── components/
│   ├── layout/     # AppShell (desktop sidebar, mobile drawer, bottom nav), BrandLogo
│   ├── ui/         # Reusable Badge, Avatar, Modal, EmptyState
│   ├── chat/       # Slide-over ChatDrawer
│   └── profile/    # LinkedIn-style EmployeeProfileModal
├── pages/          # LoginPage, DashboardPage, NewsEventsPage, OrgChartPage, AcademyPage, MessagesPage, AiHubPage, ProfilePage
├── App.tsx         # Auth gate, hash router, drawer/modal wiring
├── main.tsx        # Entry point
└── index.css       # Tailwind v4 theme, Vazirmatn, tabular-nums, lightweight CSS transitions
```

---

## 3. How `src/services/` Isolates Mock Data from the UI

The UI layer (`src/pages/` and `src/components/`) **never** mutates `src/data/` or `localStorage` directly:

1. On startup, `dataStore` hydrates state from `localStorage` (falling back to `createSeedDatabase()` from `src/data/seed.ts`).
2. `App.tsx` subscribes to `dataStore.subscribe(setDb)`.
3. Every user action (Add/Edit/Delete department, employee, event, course, SOP, resume status, poll vote, challenge check-in, message send, profile edit) invokes a typed method in `src/services/*Service.ts`.
4. Each service method validates payloads with `zod` (`src/utils/schemas.ts`) before updating state.
5. **Phase 2 Migration Path:** Replace the body of each method in `src/services/*Service.ts` with `fetch()` / API client calls against the REST/PostgreSQL backend. UI components and pages require **zero rewrites**.

### Single-Record Multi-Company Rule

Employees who operate across multiple subsidiaries (e.g., QA or HR leaders working across Avin Darou and Darou Darman Pars) are stored **once** in `employees[]` and tagged with `memberships: CompanyMembership[]` reflecting **actual activity**. No duplicate employee records exist.

---

## 4. Phase 2 Security Checklist (Mandatory Before Production)

- [ ] **Server-Side RBAC:** Enforce every permission in `src/utils/permissions.ts` inside backend API middleware. Never trust client-side role state (`admin`, `manager`, `hr`, `employee`).
- [ ] **Authentication & Session Security:** Replace demo login with strong password hashing (Argon2id / bcrypt) or corporate SSO (OIDC/SAML). Issue short-lived `HttpOnly`, `Secure`, `SameSite=Strict` cookies or rotated JWT access/refresh tokens.
- [ ] **Audit Logging (SOPs & Resume Bank):** Write immutable server-side audit logs recording user ID, role, IP, timestamp, before/after diff, and action type for every read/create/update/delete on:
  - Controlled QA documents (`SOP` versions, approvals, pins)
  - Restricted Resume Bank candidates (status transitions & interview notes)
  - Org chart & role assignments
- [ ] **File Upload Security:** Replace mock attachment metadata with virus-scanned, MIME-validated, size-limited object storage uploads (signed download URLs, `Content-Disposition: attachment`).
- [ ] **HTTPS / TLS & Security Headers:** Enforce HSTS, strict Content-Security-Policy (remove `'unsafe-inline'` styles if moved to nonce), `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`.
- [ ] **Data Privacy & AI Hub Isolation:** Keep all AI assistants strictly behind authenticated backend proxy routes with rate limiting, PII/patient-data redaction warnings, and no direct browser API keys.
- [ ] **Input Validation & Output Encoding:** Re-validate every payload server-side with shared Zod/OpenAPI schemas and parameterized SQL queries. Maintain zero use of `dangerouslySetInnerHTML`, `eval()`, or raw HTML interpolation.
- [ ] **Dockerized PostgreSQL Deployment:** Run API, PostgreSQL, and reverse proxy inside isolated Docker networks with least-privilege DB roles, encrypted automated backups, secret management (never commit `.env`), and regular `npm audit` / container scanning.
- [ ] **Repository Hygiene:** Keep legacy/real office files (`*.xlsx`, `*.docx`, `*.pdf`) and `.env` strictly excluded via `.gitignore`.
