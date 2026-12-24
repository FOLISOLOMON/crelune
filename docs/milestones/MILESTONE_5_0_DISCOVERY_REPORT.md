# CRELUNE — Milestone 5, Stage 5.0
# Template Management & Affinity Integration: Discovery, Capability Audit, and Architecture Proposal

**Document Status:** `INVESTIGATION & PROPOSAL ONLY — AWAITING PRODUCT OWNER APPROVAL`  
**Date:** 2026-11-12  
**Branch / Baseline Commit:** `main` @ `dd13b288a439ed80f26e6f6f53814a591e579848`  
**Target Environment Audited:** Development (`NEON_BRANCH=development`, `br-nameless-silence-bexjp44k`), Windows 11 + `Canva.Affinity_3.3.1.4940_x64__8a0j1tnjnt4a4`  
**Authoritative References:**
- `.agents/AGENTS.md` (Sections 5, 6, 12, 16, 17, 18, 22)
- `docs/PRODUCT_MASTER_SPECIFICATION.md` (Modules 4, 5, 6, 10; Sections 7.4–7.5)
- `docs/ARCHITECTURE.md`, `docs/DATABASE_DESIGN.md`, `docs/SECURITY.md`, `docs/TECHNICAL_DECISIONS.md`
- `docs/milestones/MILESTONE_1_AFFINITY_VALIDATION.md`
- `docs/affinity/CAPABILITY_MATRIX.md`

---

## 1. Baseline & Git State Verification

- **Repository Root:** `D:\Projects\Crelune`
- **Current Branch / HEAD:** `main` at `dd13b288a439ed80f26e6f6f53814a591e579848` (exact expected Milestone 4 baseline).
- **Pre-existing Unstaged Files (10 files preserved completely untouched):**
  1. `apps/web/src/components/auth/SessionRevokedNotice.tsx`
  2. `apps/web/src/lib/auth/owner-guard.ts`
  3. `docs/milestones/MILESTONE_2_1_2_RATE_LIMIT_VERIFICATION.md`
  4. `docs/milestones/MILESTONE_3_3_1_PHOTO_STORAGE_HARDENING.md`
  5. `docs/milestones/MILESTONE_3_3_2_ENVIRONMENT_PAIRING_HARDENING.md`
  6. `docs/milestones/MILESTONE_3_3_3_POSTGRES_URL_HARDENING.md`
  7. `docs/milestones/MILESTONE_3_4_1_CRON_AND_RETRY_HARDENING.md`
  8. `docs/milestones/MILESTONE_3_4_BIRTHDAY_ENGINE_AND_NOTIFICATIONS.md`
  9. `docs/milestones/MILESTONE_3_5_MEMBER_DIRECTORY_UI.md`
  10. `docs/milestones/MILESTONE_3_6_AND_4_DELIVERY.md`
- **Safety Boundaries Observed:** No application features implemented, no schema migrations run, no production branch (`br-withered-moon-be8coj8h`) touched, no member PII exposed, and no Git commits/staging/pushes performed.

---

## 2. Existing Codebase & Template Foundation Audit

Inspection of the live repository shows:

1. **Web UI Placeholders (`/templates` & Navigation):**
   - `apps/web/src/app/(dashboard)/templates/page.tsx` currently renders an `EmptyState` placeholder (`Scheduled for Milestone 5`).
   - `packages/shared/src/constants/routes.ts` defines `APP_ROUTES.TEMPLATES = '/templates'` with `NAVIGATION_ITEMS` carrying `badge: 'Milestone 5'`.
   - `apps/web/src/app/(dashboard)/page.tsx` links a `Template & Affinity Catalog` future-module card to `/templates`.
   - `apps/web/src/app/(dashboard)/settings/page.tsx` displays Owner Profile, Database Status, Birthday Preferences, and Security Status, with no Creative/Affinity/Agent section yet.

2. **Database Schema (`packages/database/prisma/schema.prisma`) vs Draft Proposal (`docs/DATABASE_DESIGN.md`):**
   - **Currently Implemented:** `Organisation`, `User`, `UserPreference` (`defaultExportFormat`), `AuthThrottle`, `Member` (`photoStorageKey`, `photoMimeType`, `photoByteSize`, `photoUpdatedAt`), `BirthdayPreparation`, `BirthdayReminder`, `Notification`, `AuditLog`, `PendingStorageCleanup`, `DesignJob` (with `preferredTemplateNote: String?`), and `DesignJobHistory`.
   - **Not Yet Migrated (Deliberately Deferred in ADR 014):** `Template`, `TemplateFieldMapping`, `ExportRecord`, `CreativeAgent`, `Asset`, `Event`.
   - **Identified Gaps Between Draft `DATABASE_DESIGN.md` and Actual Milestone 5 Requirements:**
     - Draft `Template` lacks `category` (aligning with `DesignCategory`), `description`, `tags` (`String[]`), `isFavorite`, `lastUsedAt`, `sourceChecksum` (SHA-256), `sourceByteSize`, `dimensions` / `widthPx` / `heightPx` / `dpi`, `inspectionStatus`, `inspectionError`, `previewStorageKey` (since Milestone 8 `Asset` model is not yet active!), and `archivedAt`.
     - Draft `DesignJob` comment assumes `templateId` links cleanly, alongside `preferredTemplateNote` retained for free-text fallback when no registered template fits.
     - Draft `ExportRecord` requires `assetId` linking to the Milestone 8 `Asset` table. Requiring full Milestone 8 `Asset` implementation to store Milestone 5 exports would break roadmap milestone boundaries unless `ExportRecord` stores storage metadata directly (compatible with future Milestone 8 linking via nullable `assetId`).
     - Draft `CreativeAgent` lacks pairing status/revocation (`revokedAt`, `status`, `agentVersion`, `capabilities` JSON, `machineFingerprint`) and a clear `CreativeJobDispatch` / execution run audit entity.

3. **Existing Storage & Validation Infrastructure:**
   - `apps/web/src/lib/storage/storage-config.ts` strictly validates `NEON_BRANCH`, `NEON_BRANCH_ID`, `OBJECT_STORAGE_CREDENTIAL_BRANCH_ID`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, and `OBJECT_STORAGE_BUCKET` against `APPROVED_DEV_STORAGE_TARGET` (`crelune-dev-member-photos`, `us-east-2`, `br-nameless-silence-bexjp44k`), failing closed against production contamination.
   - **Critical Constraint Discovered:** `APPROVED_DEV_STORAGE_TARGET` currently pins a **single** hardcoded bucket (`crelune-dev-member-photos`) and strict key validator `assertKeyMatchesMemberScope` (`{envPrefix}/organisations/{orgId}/members/{memberId}/photos/{uuid}.{jpg|png|webp}`). Extending Neon Object Storage for **templates**, **template previews**, and **design exports** requires deciding whether to namespace inside the existing bucket or register/provision dedicated prefixes/buckets cleanly.
   - `apps/web/src/lib/storage/bounded-multipart.ts` enforces streaming byte ceilings before multipart parsing (currently capped at 10 MB + 256 KB for photos). For **100 MB** Affinity/PSD templates, routing the upload straight through a Next.js serverless API body hits body-size and RAM buffering limits; pre-signed S3 PUT uploads (`PutObjectCommand` signed URLs) + post-upload verification are strongly preferable for large files.

4. **Middleware & Route Protection (`apps/web/src/middleware.ts`):**
   - Currently expects the HTTP-only `crelune_session` cookie on all non-whitelisted `/api/*` routes, returning `401` if absent (with explicit exact route exemptions for `POST /api/cron/birthday-reminders` and `GET /api/health`).
   - Any Milestone 5 Windows Creative Agent endpoints authenticating with per-machine Bearer tokens (`POST /api/agent/*`, `GET /api/agent/*`) must either pass explicit exact route allowances into route-level `verifyAgentBearerRequest()` handlers or be registered cleanly alongside `/api/cron/birthday-reminders` with fail-closed validation.

---

## 3. Affinity 3.3.1.4940 Live Environment & Official SDK Reassessment

Live inspection of this workstation (`C:\Program Files\WindowsApps\Canva.Affinity_3.3.1.4940_x64__8a0j1tnjnt4a4`) and `%USERPROFILE%\.affinity\` revealed concrete technical realities that refine Milestone 1 assumptions:

1. **Exact Root Cause of Dormant MCP Port `33001`:**
   - Inspection of `App\libmcp.dll` confirms binary references to port `33001`, SSE path `/sse`, tools `search_sdk` and `execute_script`, and `/javascript`.
   - Inspection of `%USERPROFILE%\.affinity\Affinity\3.0\Settings\MCPPreferences.xml` explains why port `33001` did not listen during Milestone 1: `<EnableMCPServer>False</EnableMCPServer>`, `<EnableFileSystem>False</EnableFileSystem>`, `<EnableNetwork>False</EnableNetwork>`.
   - Similarly, `ScriptingPreferences.xml` currently has `<ScriptingEnabled>False</ScriptingEnabled>`, `<DefaultAllowFileSystem>False</DefaultAllowFileSystem>`, `<DefaultAllowNetwork>False</DefaultAllowNetwork>`, `<Folders />`.
   - Furthermore, external SDK community references for newer 3.3.x builds cite `http://localhost:6767/sse`, whereas installed `3.3.1.4940` `libmcp.dll` references `33001`. Therefore, **any MCP client adapter must treat MCP as opt-in, port-configurable (`33001` / `6767`), and strictly unassumed until verified on the owner's machine.**

2. **No Headless CLI Execution:**
   - `%LOCALAPPDATA%\Microsoft\WindowsApps\Affinity.exe` exists and `AppxManifest.xml` exposes `affinity:` and `affinity-open-file:` URI handlers, enabling safe desktop launch/activation of working document files.
   - Affinity does **not** expose a headless server binary or CLI JS runner argument (`Affinity.exe run-script ...` is **UNSUPPORTED**). An interactive desktop UI session is required for Affinity V8 execution.

3. **Verified JSLib APIs (`App\Resources\JSLib`):**
   - `application.js`: `ApplicationSettings.loadPSDWithEditableText` (getter/setter), `Application.documents.load(path)`.
   - `document.js`: `Document.load(path)`, `doc.rootNode`, `doc.layers`, `doc.setText(text, selection)`, `doc.save()`, `doc.saveAs(path)`, `doc.export(path, FileExportOptions.createWithPresetName(...), FileExportArea.createForWholeDocument(), null)` returning `DocumentExportRecords`.
   - `nodes.js`: `TextNode.setText(str)`, `ImageNode` (with `imageResourceInterface`), `ShapeNode` (with `pictureFrameInterface`).
   - `commands.js` & `rasterobject.js`: `Bitmap.loadFromFile(path, RasterFormat.RGBA8)`, `DocumentCommand.createReplaceBitmap(selection, bitmap)`, `DocumentCommand.createPopulatePictureFrame(contentNode, selection)`.
   - **Gap in Milestone 1 PoC Script (`affinity_job_executor.js`):** The PoC called `targetNode.setText(field.value)` without type-guarding `targetNode.isTextNode`, did not implement image/photo replacement (`Bitmap.loadFromFile` + `createReplaceBitmap`), and relied on `descriptionInterface.userDescription`, which must be matched reliably against Affinity Layers panel names during real template testing.

4. **Format Parseability Outside Affinity:**
   - **Native Affinity files (`.afdesign`, `.afphoto`, `.afpub`, `.aftemplate`, `.af`, `.affinity`):** Verified headers (`00 FF 4B 41 ... nsrP`) are Canva/Serif proprietary binary containers. Parsing layer trees or rendering exports outside Affinity in Node.js is **UNSUPPORTED**.
   - **Photoshop PSD files (`.psd`):** Standard Adobe `8BPS` format can be parsed cleanly in TypeScript/Node.js (e.g., `@webtoon/psd` or `ag-psd` with image rendering skipped) to auto-extract document dimensions and hierarchical layer/text metadata server-side or via Agent without launching Affinity.

---

## 4. Capability Matrix Summary

Complete verified status classifications (`VERIFIED`, `DOCUMENTED`, `UNVERIFIED`, `UNSUPPORTED`) are maintained in [`docs/affinity/CAPABILITY_MATRIX.md`](file:///d:/Projects/Crelune/docs/affinity/CAPABILITY_MATRIX.md). Core operational conclusion:

- **100% Reliable Outside Affinity:** Master storage, SHA-256 integrity locks, sandboxed job workspace prep, member data/photo staging, `.psd` layer discovery (`8BPS`), `.js` helper script generation, file-open handoff (`Affinity.exe`), and verified deliverable intake/preview.
- **Requires In-App Affinity Desktop Execution:** Inspecting `.af*` native layers, converting `.psd` / `.af*` live layer edits into exported raster/PDF artwork, running JSLib scripts via Scripting Studio (manual trigger) or opt-in local MCP `execute_script` (subject to live verification once owner enables `ScriptingEnabled` / `EnableMCPServer`).

---

## 5. Architecture Options Evaluation & Recommendation

### Option A — Pure Direct Headless Server / Official External CLI Automation
- **Summary:** CRELUNE backend or worker executes Affinity headless via CLI or official remote cloud API without an interactive Windows desktop.
- **Assessment:** **REJECTED (Infeasible).** Affinity 3.3.1.4940 provides zero headless CLI script execution and no Canva cloud rendering API for third-party apps.

### Option B — Pure MCP-Driven Unattended Local Agent (`execute_script` Only)
- **Summary:** Windows Agent assumes Affinity's MCP server (`localhost:33001/sse`) is always enabled and handles all template inspection, field injection, and export automatically.
- **Assessment:** **REJECTED AS SOLE PATH (High Fragility).** Fails out of the box (`EnableMCPServer=False`), depends on the desktop app UI remaining open and responsive, faces port variance (`33001` vs `6767`), and risks blocking all of Milestone 5 if interactive modal dialogs (missing fonts, PSD import warnings, color profile mismatches) stall headless MCP calls.

### Option C — Web-Only Catalog + Manual Desktop Workflow (Zero Local Agent)
- **Summary:** Web stores templates, maps layers, generates downloadable job JSON/ZIP bundles (working copy + photo + instructions), and lets the owner manually open Affinity, edit, export, and upload deliverables back into `/designs/[id]`.
- **Assessment:** **VIABLE BASELINE FALLBACK, SUBOPTIMAL LONGEVITY.** Very safe and immediately deliverable with zero Windows daemon complexity, but forces repetitive manual downloading, renaming, copy-creation, asset gathering, and file re-uploading on every birthday flyer.

### Option D — RECOMMENDED: Web-First Authoritative Core + Pluggable Windows Creative Agent (`Hybrid Replaceable Execution Architecture`)

Decouple **Domain & Storage Truth (Web + Postgres + Neon Object Storage)** from **Desktop Execution (`CreativeExecutionAdapter`)** in two clean, progressively automated layers:

1. **Authoritative Web Core (Works 100% Standalone Without Agent Running):**
   - Template Catalog (`/templates`), private S3 master template archive with SHA-256 checksums, preview image management, PSD automatic layer extractor (`@webtoon/psd`), guided layer-mapping editor for both `.psd` and native `.af*` files (supplemented by an Affinity Scripting Studio helper script that outputs layer JSON for copy/paste or agent ingest), `DesignJob.templateId` binding, resolved **Job Prep Manifest JSON**, downloadable manual prep pack fallback, `ExportRecord` deliverable upload/preview, and explicit Owner Review/Approval/Export/Publish transitions.

2. **CRELUNE Windows Creative Agent (`apps/agent` — Local Node.js/TS Service):**
   - Connects outbound over HTTPS via per-machine Bearer API key (no inbound internet ports on the user's PC).
   - Polls/claims authorized prepared jobs -> downloads read-only cached master template (verifies SHA-256) -> materializes isolated `workspaces/jobs/<jobId>/` working copy -> downloads high-res member photo & assets -> writes tailored Affinity 3.3 JSLib helper script (`prepare_job.js`) + `manifest.json` -> supports two pluggable Affinity execution modes:
     - **Verified Immediate Mode (`ASSIST_LAUNCH`):** Launches/focuses the working copy in `Affinity.exe` (via App Execution Alias), drops the pre-built `prepare_job.js` into an owner-configured Affinity Script folder (so running it in Scripting Studio populates mapped text/photo layers automatically, or owner adjusts visually), watches `workspaces/jobs/<jobId>/exports/`, validates export magic bytes/checksum, and uploads the deliverable draft to CRELUNE Web.
     - **Opt-In Automated Mode (`MCP_BRIDGE`, feature-flagged):** If the owner explicitly enables Affinity Scripting + MCP in Affinity Preferences and passes Agent pre-flight health check (`localhost:33001/sse` or configured port), the Agent sends `execute_script` against the working copy and falls back cleanly to `ASSIST_LAUNCH` if MCP times out or rejects a node mutation.

**Why Option D Wins:**
- **Zero Single Point of Failure:** If Affinity MCP stays disabled, changes ports in an update, or a template uses complex masks/unsupported layers, Milestone 5 still delivers complete operational value immediately.
- **Preserves Founder Creative Control:** Owner reviews every design visually before `APPROVED` / `EXPORTED` / `PUBLISHED`.
- **Strict Clean Boundaries:** Follows `.agents/AGENTS.md` Section 6, ADR 002, ADR 004, and ADR 008 faithfully without building throwaway code.

---

## 6. Proposed End-to-End Template & Birthday Design Workflow (Steps 1–11)

1. **Register Master Template (`/templates`):** Owner selects studio (`VECTOR`, `PIXEL`, `LAYOUT`), format (`.afdesign`, `.aftemplate`, `.afphoto`, `.afpub`, `.psd`, `.af`, `.affinity`), category (`BIRTHDAY_FLYER`, etc.), dimensions, and optional preview PNG/JPG/WebP. Master file streams privately to Neon Object Storage via short-lived pre-signed PUT (`<= 100 MB`); server verifies object presence, file signature (`8BPS` or `00 FF 4B 41`), size, and records immutable `sourceSha256`.
2. **Inspect Template Layers:**
   - **If `.psd`:** Server/worker reads `8BPS` layer tree automatically (dimensions, text layers, bitmap/smart-object names, groups) into `TemplateDetectedLayer` metadata (`inspectionStatus = INSPECTED`).
   - **If `.af*` native:** Marked `AWAITING_LAYER_MANIFEST` until owner imports JSON exported by CRELUNE's tiny read-only Affinity inspection script (run once in Affinity Scripting Studio on the template) **or** enters layer names manually (`inspectionStatus = MANUALLY_MAPPED`).
3. **Define Field Mappings:** Map canonical CRELUNE tokens (`member.fullName`, `member.preferredName`, `member.photo`, `birthday.formattedDate`, `birthday.celebrationMonthDay`, `birthday.ageOptional`, `job.title`, `job.requiredText`, `organisation.name`) -> template layer identifiers (`TEXT`, `IMAGE_REPLACE`, `PICTURE_FRAME`) with fallback defaults and transform hints (e.g., `uppercase`, `cover_crop`).
4. **Link Template to Design Job (`/birthdays` or `/designs/[id]`):** Selecting a registered template attaches `DesignJob.templateId` (retaining `preferredTemplateNote` if custom/unregistered) and moves `requiredText` defaults cleanly while respecting Milestone 4 locking & `BirthdayPreparation` sync.
5. **Generate Versioned Job Prep Manifest:** Server resolves live member/birthday fields in the owner's configured timezone/date format (`Africa/Accra`, `DD/MM/YYYY`), never fabricates unknown birth years (`birthday.ageOptional` omitted/fallback used when `birthYear === null`), generates short-lived (`<= 15m`) download URLs for master template and member photo, and records an immutable manifest snapshot on the dispatch job.
6. **Workspace Materialization (Agent or Manual Bundle):** Windows Creative Agent creates `workspaces/jobs/<jobId>/{source,working,assets,exports,logs}/`, copies master template to `working/<slug>_working.<ext>`, verifies `sha256(master) === template.sourceSha256`, downloads photo into `assets/`, and writes `prepare_job.js` + `manifest.json`. (Without Agent, Web offers a 1-click "Download Prep Pack" ZIP with the exact same files).
7. **Affinity Execution / Creative Adjustment:**
   - Agent launches `Affinity.exe "<working_doc>"` (or user opens working copy).
   - Either Agent invokes opt-in MCP `execute_script` (if enabled & verified) or owner runs one-click `prepare_job.js` in Affinity Scripts Panel (or edits manually), adjusts typography/photo framing, and exports final PNG/JPEG/PDF into `exports/`.
   - Post-step check asserts master checksum remained untouched.
8. **Deliverable Intake (`ExportRecord`):** Agent (or Web manual upload) validates magic bytes + pixel dimensions / PDF header, hashes export file, uploads private object to Neon Object Storage, creates `ExportRecord`, and attaches preview proof.
9. **Owner Visual Review Gate:** Job moves `IN_PROGRESS -> AWAITING_REVIEW -> APPROVED` exclusively by owner action in Web UI (viewing high-res proof, history, and warnings).
10. **Verified Export State (`EXPORTED`):** Job reflects verified `ExportRecord` (`EXPORTED`), separate from publication.
11. **Explicit Owner Publication (`PUBLISHED`):** Owner manually publishes on social/church channels and explicitly clicks Mark Published (`EXPORTED -> PUBLISHED`), satisfying `.agents/AGENTS.md` Section 16 strictly (zero auto-publication).

---

## 7. Proposed Database Schema Changes (`PROPOSED — NO MIGRATION YET`)

Building non-destructively onto `packages/database/prisma/schema.prisma` (deferring Milestone 7 `Event` and Milestone 8 full `Asset` Library):

1. **New Enums:**
   - `TemplateStudioType`: `VECTOR`, `PIXEL`, `LAYOUT`
   - `TemplateFormat`: `AFDESIGN`, `AFTEMPLATE`, `AFPHOTO`, `AFPUB`, `AF`, `AFFINITY`, `PSD`
   - `TemplateInspectionStatus`: `PENDING`, `INSPECTED_AUTO`, `MANUALLY_MAPPED`, `INSPECTION_FAILED`
   - `TemplateMappingTargetType`: `TEXT`, `IMAGE_REPLACE`, `PICTURE_FRAME`
   - `CreativeAgentDispatchStatus`: `QUEUED`, `CLAIMED`, `PREPARING`, `AWAITING_AFFINITY`, `COMPLETED`, `FAILED`, `CANCELLED`

2. **New Models:**
   - **`Template`** (`templates`): `id`, `organisationId`, `name`, `description?`, `category (DesignCategory)`, `studioType`, `format`, `tags (String[])`, `isFavorite`, `isActive`, `masterStorageKey`, `sourceFileName`, `sourceByteSize`, `sourceSha256`, `previewStorageKey?`, `widthPx?`, `heightPx?`, `dpi?`, `inspectionStatus`, `detectedLayersJson?`, `lastUsedAt?`, `archivedAt?`, timestamps + org/category/active indexes.
   - **`TemplateFieldMapping`** (`template_field_mappings`): `id`, `templateId`, `fieldKey`, `layerIdentifier`, `layerTypeHint?`, `targetType`, `defaultFallback?`, `transformRule?`, `isRequired`, timestamps (`@@unique([templateId, fieldKey])`).
   - **`CreativeAgent`** (`creative_agents`): `id`, `organisationId`, `agentName`, `machineHostname`, `tokenHash` (SHA-256 unique), `tokenPrefix` (display hint), `affinityVersion?`, `agentVersion?`, `mcpSupported (Boolean @default(false))`, `mcpEndpoint?`, `lastHeartbeatAt?`, `revokedAt?`, timestamps.
   - **`CreativeJobDispatch`** (`creative_job_dispatches`): `id`, `organisationId`, `designJobId`, `templateId`, `agentId?`, `status`, `executionMode` (`ASSIST_LAUNCH` | `MCP_BRIDGE` | `MANUAL_BUNDLE`), `manifestJson`, `manifestHash`, `failureReason?`, `claimedAt?`, `completedAt?`, timestamps.
   - **`ExportRecord`** (`export_records`): `id`, `organisationId`, `designJobId`, `dispatchId?`, `storageKey`, `fileName`, `mimeType`, `fileSize`, `sha256`, `widthPx?`, `heightPx?`, `resolutionDpi?`, `format` (`PNG` | `JPEG` | `PDF`), `sourceOrigin` (`AGENT_UPLOAD` | `WEB_MANUAL_UPLOAD`), timestamps (with optional future `assetId?` added cleanly in Milestone 8).

3. **Existing Model Extensions (Additive Only):**
   - `DesignJob`: add nullable `templateId String? @map("template_id")` + relation `template Template?` + `dispatches CreativeJobDispatch[]` + `exports ExportRecord[]` (`preferredTemplateNote` retained for backward compatibility).

---

## 8. Proposed API & Shared Contract Surface (`@crelune/shared` + `apps/web/src/app/api/*`)

All DTOs, enums, Zod validators, and manifest types live in `@crelune/shared`:

- **Owner Template APIs (Cookie Auth + CSRF + `resolveAuthenticatedOwner`):**
  - `GET /api/templates`, `POST /api/templates` (metadata + presign init)
  - `POST /api/templates/[id]/upload-complete` (verifies uploaded S3 object size/magic bytes & SHA-256, triggers `.psd` inspection if PSD)
  - `GET /api/templates/[id]`, `PATCH /api/templates/[id]`, `DELETE /api/templates/[id]` (soft-archive)
  - `POST /api/templates/[id]/preview` (validated PNG/JPG/WebP preview upload) and `GET /api/templates/[id]/preview` (authenticated stream)
  - `PUT /api/templates/[id]/mappings` (atomic replace/upsert field mappings)
  - `POST /api/templates/[id]/inspect-layers` (accepts PSD inspection retry or JSON output pasted from Affinity Studio inspector)
- **Design Job Template & Export APIs (Owner Auth):**
  - `POST /api/designs/[id]/prepare-manifest` (builds deterministic manifest + optional queued `CreativeJobDispatch` or manual bundle download metadata)
  - `GET /api/designs/[id]/bundle` (generates signed manifest JSON / helper script / working-pack download for manual mode)
  - `POST /api/designs/[id]/exports` & `GET /api/designs/[id]/exports/[exportId]/file` (manual export upload + authenticated preview/download)
- **Settings & Agent Pairing APIs (Owner Auth):**
  - `GET /api/settings/creative` & `PATCH /api/settings/creative` (default export format, local workspace preferences)
  - `GET /api/agents`, `POST /api/agents` (generates single-display pairing token -> stores SHA-256 hash only), `POST /api/agents/[id]/revoke`
- **Windows Agent Machine APIs (Bearer Token Auth via `verifyAgentBearerRequest`):**
  - `POST /api/agent/heartbeat` (updates `lastHeartbeatAt`, `affinityVersion`, `mcpSupported` boolean — checks `revokedAt === null`)
  - `POST /api/agent/jobs/claim` (atomically claims oldest `QUEUED` dispatch with `FOR UPDATE SKIP LOCKED`, returns short-lived pre-signed GET URLs for master template + member photo)
  - `POST /api/agent/jobs/[dispatchId]/status` (`PREPARING`, `AWAITING_AFFINITY`, `COMPLETED`, `FAILED` with sanitized error codes)
  - `POST /api/agent/jobs/[dispatchId]/exports` (returns presigned PUT URL for verified export -> `complete` verifies magic bytes & writes `ExportRecord`, optionally moving job to `AWAITING_REVIEW` but **never** `PUBLISHED`)

---

## 9. Proposed UI & UX Architecture (`/templates`, `/designs/[id]`, `/settings`)

Strict compliance with CRELUNE tokens (`#6541A5` primary, `#A99AD1` lavender accent, `#F8F7FA` background, `#FFFFFF` surface, `#24212B` ink, `#77727F` muted ink, `#E8E5ED` hairline border — clean editorial studio clarity without heavy gradients or decorative fluff):

1. **`/templates` Catalog & Detail/Mapping Workspace:**
   - Filterable grid/list by Category, Studio (`Vector`, `Pixel`, `Layout`), Format (`PSD`, `Affinity`), Favorites, and Active/Archived.
   - Upload Wizard Modal: Drag/drop file (`<= 100 MB`) with client pre-check of extension/size -> direct progress bar upload -> automatic PSD layer detection or guided Affinity Studio JSON paste/manual mapping builder.
   - Template Detail View (`/templates/[id]`): Preview image, SHA-256 badge, immutable master metadata, interactive 2-column Layer-to-CRELUNE Field Mapper, and "Download CRELUNE Layer Inspector Script" button for `.af*` files.
2. **`/designs/[id]` Enhanced Creative Operations Panel:**
   - Structured Template Picker alongside `preferredTemplateNote`.
   - "Prepare Creative Workspace" card: shows resolved field values preview, missing member photo warnings (non-blocking), Agent online status pill, **"Dispatch to Windows Agent"** button, **"Download Manual Prep Pack"** fallback, and **Deliverables / Export Proof Gallery** (allowing direct inspection before Owner approves & exports).
3. **`/settings` Creative & Agent Card:**
   - Default export format/DPI preference + registered Windows Creative Agents table (hostname, Affinity version `3.3.1.4940`, last heartbeat, one-time pairing secret copy dialog, instant Revoke button).

---

## 10. Storage, Asset Handling & File Safety Architecture

1. **Bucket & Key Isolation:**
   - Extend `storage-config.ts` key builders with strict prefix checks and zero raw filename trust:
     - Master templates: `{envPrefix}/organisations/{orgId}/templates/{templateId}/master/{uuid}.{ext}`
     - Template previews: `{envPrefix}/organisations/{orgId}/templates/{templateId}/previews/{uuid}.{jpg|png|webp}`
     - Export outputs: `{envPrefix}/organisations/{orgId}/designs/{jobId}/exports/{uuid}.{png|jpg|pdf}`
   - **Pre-signed URL Policy:** Maximum 15-minute TTL for Agent downloads & uploads (`@aws-sdk/s3-request-presigner`); browser views continue using authenticated proxy routes or tightly scoped signed URLs without exposing raw bucket keys.
2. **File Validation Rules:**
   - Templates (`<= 100 MB`): Reject empty/oversized payloads, executable headers (`MZ`, `ELF`, `#!`), SVG/HTML/XML, and verify extension matches magic header (`8BPS` for `.psd`; `00 FF 4B 41` / Serif Affinity signature check for `.af*` — verify exact bytes across sample `.afdesign`/`.aftemplate`/`.afphoto` variants before locking).
   - Previews (`<= 10 MB`) & Raster Exports (`<= 50 MB`): Reuse existing `validateMemberPhotoBytes` / container validator (`sharp` + PNG/JPEG/WebP bounds); PDF exports (`<= 50 MB`) validate `%PDF-` header & `%%EOF` trailer cleanly.
3. **Immutability Enforcement:** Master object key is write-once per template version (replacing a file generates a new UUID key and schedules old key cleanup cleanly via `PendingStorageCleanup` pattern only if unreferenced or archived). Local Agent sets Windows `ReadOnly` attribute on cached master files and verifies SHA-256 before and after every job.

---

## 11. Windows Creative Agent Architecture & Security Model (`apps/agent`)

- **Workspace Package:** `apps/agent` (standalone Node.js 20+ / TypeScript daemon in existing npm workspaces, sharing `@crelune/shared` contracts).
- **Zero Arbitrary Execution:** Agent strictly parses structured JSON manifests validated with Zod; **never** runs shell commands, PowerShell child strings, arbitrary JS `eval`, or remote file paths outside `AGENT_WORKSPACES_ROOT`.
- **Path Traversal Defense:** Every `jobId`, `templateId`, `fileName` is regex-validated (`^[a-zA-Z0-9_-]{1,64}$`) and verified via `path.resolve(root, rel).startsWith(root + path.sep)`.
- **Credential Protection:** Pairing secret (`cln_agent_<random 32 bytes>`) is shown once on Web UI, encrypted locally on Windows using DPAPI (`ProtectedData` / OS credential vault — never plaintext JSON in repo!), and compared server-side via SHA-256 `tokenHash` + constant-time check with immediate revocation checks (`revokedAt`).
- **Affinity Launch Safety:** Uses fixed executable path `%LOCALAPPDATA%\Microsoft\WindowsApps\Affinity.exe` via `execFile` (`shell: false`) with working copy path array argument — zero shell interpolation.
- **No Sensitive Leakage in Logs:** Agent logs job IDs, durations, step states, and error codes; never logs member phone/email/notes or Bearer tokens.

---

## 12. Testing & Verification Strategy (Milestone 5)

1. **Tier 1 — Unit Tests (`Vitest`):**
   - `@crelune/shared`: Template schemas, field mapping key allowlists, manifest builder formatting (including `birthYear === null` omission, leap-day dates, timezone formatting), Agent status state validation.
   - Server/Agent libs: PSD binary parser tests on synthetic fixtures (`8BPS`), magic-byte validator (`00 FF 4B 41`, `8BPS`, `%PDF-`, spoofed EXE rejection), path-traversal containment tests, SHA-256 token hashing, master immutability verifier.
2. **Tier 2 — PostgreSQL & Storage Integration Tests (`Vitest` on Neon `development`):**
   - Atomic template creation + cleanup queueing on verification failure.
   - Agent pairing, heartbeat, revoked-token rejection (`401`/`403`), concurrent job claim (`FOR UPDATE SKIP LOCKED` preventing double-claim).
   - Export upload creating `ExportRecord` & transitioning `APPROVED -> EXPORTED`, verifying `publishedAt === null` and `status !== 'PUBLISHED'`.
3. **Tier 3 — Local Agent + Affinity Real Environment Verification (Windows 11):**
   - Controlled harness on **disposable** `.afdesign` / `.psd` copies (`docs/milestones/milestone-1-poc/template/sample_template.afdesign` or new synthetic fixtures; zero real member photos).
   - Mandatory assertion: `preSha256(master) === postSha256(master)`.
   - Honest split reporting: distinguish Node/Agent/API/DB tests (`PASS`) from manual Affinity GUI execution (`VERIFIED MANUALLY`) and opt-in MCP tests (`NOT RUN` or `PASS/FAIL` based on owner toggle).

---

## 13. Open Product Owner Decisions & External Dependencies

Before approving Stage 5.1 implementation, Product Owner input is requested on 5 focused decisions:

1. **Decision 5A — Milestone 5 Execution Pacing (Recommended: Staged 5.1→5.5):** Should we build the complete **Web Template Catalog, PSD Inspector, Manifest Generator & Manual Export Intake first (Stages 5.1–5.3)** so templates are immediately usable in `/designs`, followed immediately by **CRELUNE Windows Creative Agent (`apps/agent`) in Stages 5.4–5.5** — or do you prefer scoping Windows Agent for a later phase?
2. **Decision 5B — Neon Object Storage Bucket Topology:** Currently `APPROVED_DEV_STORAGE_TARGET` locks everything to one dev bucket (`crelune-dev-member-photos`). Should Milestone 5 store master templates and exports inside this existing dev bucket under separate strict prefixes (`development/organisations/{orgId}/templates/...` and `.../exports/...`) so no extra Neon bucket provisioning is needed right now, OR do you prefer provisioning a separate Neon bucket (e.g., `crelune-dev-creative`) before Stage 5.2?
3. **Decision 5C — Large Template Upload Transport (Up to 100 MB):** Next.js serverless routes are poorly suited to buffering 100 MB request bodies. Do you approve using **short-lived Pre-Signed S3 `PUT` URLs (`<= 5 min`)** directly from browser -> Neon Object Storage (plus strict server `HeadObject` + range magic-byte verification afterwards)? *(Note: Requires verifying CORS policy on the Neon dev bucket allows browser `PUT` from `localhost` / app origin during Stage 5.1/5.2 setup.)*
4. **Decision 5D — PSD Layer Inspection Library:** Approve adding a minimal pure-JS/TS read-only PSD parser (`@webtoon/psd`, zero native binary deps, MIT license) to `@crelune/shared` or `apps/web` for automatic `.psd` layer discovery?
5. **Decision 5E — Affinity 3.3 Opt-In Scripting / MCP Policy:** Do you want to keep Affinity Scripting/MCP **disabled by default** initially (using Assist Launch + copyable Studio helper script + manual export watch) OR enable `Scripting` / `MCP Server` inside Affinity Settings for empirical Milestone 5.5 MCP verification on port `33001`?

---

## 14. Proposed Staged Milestone 5 Implementation Plan (`PROPOSED`)

- **Stage 5.1 — Database Schema, Shared Contracts & Storage Key Extension:**
  - Non-destructive Prisma migration adding `Template`, `TemplateFieldMapping`, `CreativeAgent`, `CreativeJobDispatch`, `ExportRecord`, and `DesignJob.templateId`.
  - Shared Zod contracts, template/manifest domain logic, PSD header/layer inspector utility, storage key & magic-byte validators.
- **Stage 5.2 — Template Catalog Backend APIs & Upload Verification:**
  - Pre-signed/verified upload flow (`<= 100 MB`), preview upload/stream, soft-archive, mapping CRUD, Affinity inspector snippet endpoint, integration tests against Neon dev.
- **Stage 5.3 — Web Template Catalog UI, Design Job Template Binding & Deliverable Review:**
  - `/templates` list/filter/upload/detail/mapping UI, `/designs/[id]` template picker + manifest preview + manual prep pack download + export upload/proof gallery.
- **Stage 5.4 — Windows Creative Agent Auth, Pairing UI & Workspace Isolation (`apps/agent`):**
  - `/settings` Agent pairing & revocation UI, `middleware.ts` + `/api/agent/*` Bearer routes, `apps/agent` daemon with DPAPI credential storage, `heartbeat`, `claim`, SHA-256 master cache, isolated `workspaces/jobs/<jobId>/`, `Affinity.exe` safe launch, export watcher & verified upload.
- **Stage 5.5 — Affinity JSLib Helper Scripts, Optional MCP Probe & Full Regression Verification:**
  - Verified Affinity 3.3 JSLib `inspect_layers.js` & `prepare_job.js` tested against disposable `.afdesign` and `.psd` fixtures, optional `MCP_BRIDGE` test if enabled by PO, and full Milestone 5 QA sign-off report.

---

## 15. Acceptance Criteria & Milestone 5 Exit Gate (`PROPOSED`)

Milestone 5 will be considered complete only when ALL of the following are verified with evidence:

1. Master templates (`.afdesign`, `.aftemplate`, `.afphoto`, `.afpub`, `.psd`, `.af`, `.affinity` up to 100 MB) upload, verify cleanly against magic bytes/bounds, persist privately in Neon Object Storage, and never overwrite or mutate existing originals (`preSha256 === postSha256` asserted automatically).
2. Uploaded `.psd` files automatically extract dimension and layer candidates cleanly; `.af*` files support both Affinity script JSON import and manual field mapping without claiming native Node `.af` parsing.
3. `DesignJob` records bind cleanly to a registered `Template`, generate accurate owner-timezone manifests without inventing unknown birth years, and keep `preferredTemplateNote` intact.
4. Windows Creative Agent pairs via revocable hashed Bearer token, refuses path traversal or arbitrary shell commands, prepares isolated working copies with member assets + Affinity helper script, launches `Affinity.exe` cleanly, and uploads verified exports back as `ExportRecord` proofs.
5. `ExportRecord` intake NEVER auto-transitions a job to `PUBLISHED`; publication remains strictly manual owner sign-off.
6. All unit, PostgreSQL integration, build, type-check, and security checks pass (`0` failures, `0` skipped tests), and all Affinity tests honestly classify automated vs desktop-manual steps without modifying Neon `production`.

