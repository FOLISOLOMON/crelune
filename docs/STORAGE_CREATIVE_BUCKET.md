# CRELUNE — Finished Flyer Export Storage Specification

**Document:** Private Flyer Deliverable Bucket & Namespace Specification  
**Project:** CRELUNE  
**Status:** Refocused on finished PNG/JPEG/PDF flyer exports (ADR 017)

---

## 1. Bucket Isolation Policy

CRELUNE enforces strict storage isolation between sensitive member identity portraits and finished flyer deliverables:

| Purpose | Env Variable | Approved Neon Dev Bucket | Access Level | Notes |
|---|---|---|---|---|
| Member Photos | `OBJECT_STORAGE_BUCKET` | `crelune-dev-member-photos` | `private` | Church member profile portraits |
| Finished Flyer Exports | `OBJECT_STORAGE_CREATIVE_BUCKET` | `crelune-dev-creative` | `private` | Completed `PNG`, `JPEG`, and `PDF` flyer uploads |

- **Production Target:** Neither bucket is provisioned on Neon `production`. Both runtime loaders (`getObjectStorageConfig` and `getCreativeObjectStorageConfig`) fail closed when production is unapproved or if any dev bucket/branch value leaks into a production config.
- **Cross-Bucket Guard:** Runtime allowlists strictly pair `OBJECT_STORAGE_BUCKET` to `crelune-dev-member-photos` and `OBJECT_STORAGE_CREATIVE_BUCKET` to `crelune-dev-creative`. Cross-wiring either variable throws `StorageConfigError`.

---

## 2. Server-Controlled Key Namespace (`crelune-dev-creative`)

Original uploaded filenames are **never** used directly as object keys; keys always use validated identifiers and server-generated `objectId` tokens (UUID):

- **Finished Flyer Deliverables (Separated from Publication):**
  `<envPrefix>/organisations/<organisationId>/exports/jobs/<designJobId>/<objectId>.<png|jpg|pdf>`

The key validator (`assertKeyMatchesExportDeliverableScope`) rejects leading slashes, `..`, backslashes, `%` encoding, null bytes, mismatched org/job prefixes, and unapproved file extensions.

---

## 3. Direct-to-Storage Presigned Upload & Verification Flow

Finished flyer deliverables can reach `50 MB`. Uploads use short-lived presigned PUT URLs governed by `CreativeUploadIntent`:

1. **Intent Creation (`PENDING`):** `POST /api/designs/[id]/exports/upload-intents` validates MIME type, extension, `byteSize <= 50 MB`, SHA-256 hex digest, and `idempotencyKey`, generates a strict server-scoped `storageKey`, and sets a short expiration (`15 min`).
2. **Direct PUT Upload:** Client uploads binary bytes directly to `crelune-dev-creative` via presigned PUT URL (server credentials never leave the backend).
3. **Mandatory Completion Verification (`VERIFIED` / `REJECTED`):** `POST /api/designs/[id]/exports` downloads the object bounded to `50 MB`, verifies exact size and SHA-256 digest, validates magic bytes (`PNG`, `JPEG` decoded with `sharp`, or `%PDF-` / `%%EOF` trailer check for `PDF`), and atomically creates `ExportRecord`.
4. **Non-Inferred Publication:** Uploading or approving an export **never** marks the parent `DesignJob` as `PUBLISHED`. Explicit owner publish approval is stored via `PATCH /api/designs/[id]/exports/[exportId]/approval`.
5. **Failure / Rejection Cleanup:** Objects failing verification or cleanup are enqueued in `CreativeStorageCleanup`.
