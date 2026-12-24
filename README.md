# CRELUNE

> **Create. Organise. Bring ideas to life.**

CRELUNE (*kreh-LOON*) is a personal **church birthday, events, and flyer management system** designed to help an individual organise church member records, birthdays, automated reminders, church events and programmes, flyer jobs, and finished flyer deliverables across Web and Mobile.

---

## 1. Product Overview

CRELUNE focuses on practical day-to-day church media operations:
- Managing church member profiles, birthdays (date-only, optional birth year, leap-day policy), and private member photos.
- Generating and tracking birthday reminders and in-app/push notifications.
- Planning church events and programmes (Sunday services, prayer meetings, conferences, youth programmes, outreach) with material checklists linked directly to flyer jobs.
- Tracking flyer/design jobs from brief to review, approval, export, and explicit publication.
- Uploading, previewing, and approving finished **PNG, JPEG, and PDF** flyer files privately on Web and Mobile.

You design your flyers in whichever tool you prefer (Affinity, Canva, Photoshop, etc.), then upload and manage the finished deliverables inside CRELUNE. *(Affinity 3.3, PSD template automation, the Windows Creative Agent, and the Asset Library placeholder were intentionally retired — see ADR 017 in [`docs/TECHNICAL_DECISIONS.md`](./docs/TECHNICAL_DECISIONS.md).)*

---

## 2. Architecture

- **Single-Owner Scope**: Built for one owner/operator. No public registration, invitations, or multi-tenant SaaS complexity.
- **Two Connected Apps**:
  - **CRELUNE Web (`apps/web`)**: Next.js 15 App Router, React 19, TypeScript, Tailwind CSS — central management workspace and backend REST APIs.
  - **CRELUNE Mobile (`apps/mobile`)**: React Native, Expo SDK 58, Expo Router, TypeScript — native iOS/Android companion app (zero WebViews).
- **Shared Packages**:
  - **`@crelune/shared`**: Domain rules, Zod validation schemas, route definitions, and DTOs.
  - **`@crelune/ui`**: Shared design tokens (`#6541A5` primary palette) and accessible React web components.
  - **`@crelune/database`**: Prisma ORM schema and client targeting Neon Lakebase Postgres (dual pooled/direct URLs).
- **Private Object Storage**: S3-compatible Neon Object Storage with two isolated private buckets:
  - `crelune-dev-member-photos` — private church member photographs (EXIF stripped, bounded authenticated streaming).
  - `crelune-dev-creative` — private finished flyer deliverables (`PNG`, `JPEG`, `PDF`) uploaded via short-lived presigned PUT URLs with SHA-256 and magic-byte verification.

---

## 3. Active Modules

| Module | Capabilities | Web | Mobile |
| :--- | :--- | :--- | :--- |
| **Authentication & Security** | Single-owner login, HMAC-SHA256 web sessions, rotating mobile Bearer/refresh tokens, login throttling, audit log, device revocation | `/login`, `/settings` | `/(auth)/login`, `/settings/devices` |
| **Members & Photos** | Directory, duplicate warning, archive/restore, private member photo upload & streaming | `/members`, `/members/[id]` | `/(tabs)/members`, `/members/[id]` |
| **Birthdays & Reminders** | Date-only birthdays, leap-day policy (`FEB_28` / `MAR_1`), monthly calendar, prep status tracking, lead-time reminders, cron endpoint | `/birthdays`, `/notifications`, `/settings` | `/(tabs)/calendar`, `/notifications`, `/settings/birthdays` |
| **Flyer / Design Management** | Brief creation, category/priority/due date tracking, status pipeline (`DRAFT` → `PUBLISHED`), finished PNG/JPEG/PDF upload, private preview & publish approval | `/designs`, `/designs/[id]` | `/(tabs)/designs`, `/designs/[id]` |
| **Events & Programmes** | Church calendar, event statuses, required flyer/slide checklists linked directly to Design Jobs, event reminders | `/events`, `/events/[id]` | `/events`, `/events/[id]` |

---

## 4. Specialist AI Skill System

Development is governed by 8 specialized skills in [`.agents/skills/`](./.agents/skills/):
- `crelune-product-architect`
- `crelune-ui-ux`
- `crelune-frontend`
- `crelune-backend`
- `crelune-database`
- `crelune-mobile`
- `crelune-security`
- `crelune-qa`

Master operating instructions live in [`.agents/AGENTS.md`](./.agents/AGENTS.md).

---

## 5. Documentation

- [`docs/PRODUCT_MASTER_SPECIFICATION.md`](./docs/PRODUCT_MASTER_SPECIFICATION.md)
- [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md)
- [`docs/DATABASE_DESIGN.md`](./docs/DATABASE_DESIGN.md)
- [`docs/DESIGN_SYSTEM.md`](./docs/DESIGN_SYSTEM.md)
- [`docs/SECURITY.md`](./docs/SECURITY.md)
- [`docs/DEVELOPMENT_ROADMAP.md`](./docs/DEVELOPMENT_ROADMAP.md)
- [`docs/TECHNICAL_DECISIONS.md`](./docs/TECHNICAL_DECISIONS.md)
- [`docs/STORAGE_CREATIVE_BUCKET.md`](./docs/STORAGE_CREATIVE_BUCKET.md)
- [`docs/TESTING_STRATEGY.md`](./docs/TESTING_STRATEGY.md)
- [`docs/CHANGELOG.md`](./docs/CHANGELOG.md)

---

## 6. Getting Started

### Prerequisites
- Node.js `>= 20.0.0`
- npm `>= 10.0.0`
- Neon Lakebase Postgres branch & Neon Object Storage buckets configured in `.env.local`

### Commands
```bash
# Install dependencies
npm install

# Run type checks across all workspaces
npm run type-check

# Run linting across all workspaces
npm run lint

# Run unit and component tests across all workspaces
npm test

# Build monorepo
npm run build

# Start local web dev server
npm run dev

# Provision or verify the single owner account via CLI
npm run owner:create
```
