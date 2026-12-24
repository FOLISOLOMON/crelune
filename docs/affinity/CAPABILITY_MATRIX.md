# CRELUNE — Affinity 3.3 Technical Capability Matrix

**Document:** Verified Affinity 3.3 Integration & Format Capability Matrix  
**Project:** CRELUNE  
**Milestone:** Milestone 5, Stage 5.0 (Reassessment of Milestone 1 Findings)  
**Target Environment Inspected:** Windows 11 (`Canva.Affinity_3.3.1.4940_x64__8a0j1tnjnt4a4`)  
**Official Reference:** `https://sdk.affinity.studio/3.3.3/js/` & Installed `App\Resources\JSLib`  
**Status Legend:**
- **VERIFIED**: Directly observed on local filesystem, installed binaries, bundled JSLib sources, or live socket checks.
- **DOCUMENTED**: Present in installed Canva Affinity JSLib source (`App\Resources\JSLib`) or official SDK documentation, requiring in-app Affinity runtime test on disposable files.
- **UNVERIFIED**: Present structurally (e.g., DLL/config), disabled by default, or untested under live desktop runtime.
- **UNSUPPORTED**: Confirmed absent or impossible in Affinity 3.3.1.4940 / proprietary file format boundaries.

---

## 1. Installed Environment & Process Surface

| Capability | Status | Evidence / Observed Reality | Operational Implication |
|---|---|---|---|
| Installed MSIX Package | **VERIFIED** | `Canva.Affinity_3.3.1.4940_x64__8a0j1tnjnt4a4` at `C:\Program Files\WindowsApps\Canva.Affinity_3.3.1.4940_x64__8a0j1tnjnt4a4` | Standard Microsoft Store / MSIX sandboxed desktop application. |
| Sanctioned Execution Alias | **VERIFIED** | `%LOCALAPPDATA%\Microsoft\WindowsApps\Affinity.exe` exists (`Alias exists: True`) | Safe process launch / file opening without touching protected `WindowsApps` internals. |
| Custom Windows URI Protocols | **VERIFIED** | `AppxManifest.xml` registers `affinity:` and `affinity-open-file:` (`Affinity Open File Protocol`) | Can trigger file opening safely; not an automation scripting RPC channel. |
| Headless / CLI Script Runner | **UNSUPPORTED** | No headless flag or CLI JS execution argument exists on `Affinity.exe`; Affinity requires an interactive Windows GUI desktop session. | Background server/headless batch rendering cannot rely on CLI `Affinity.exe script.js`. |
| Scripting Master Toggle (`ScriptingPreferences.xml`) | **VERIFIED (Disabled by default)** | `%USERPROFILE%\.affinity\Affinity\3.0\Settings\ScriptingPreferences.xml` currently has `<ScriptingEnabled>False</ScriptingEnabled>`, `<DefaultAllowFileSystem>False</DefaultAllowFileSystem>`, `<DefaultAllowNetwork>False</DefaultAllowNetwork>`, `<AllowCodeGenerationFromStrings>False</AllowCodeGenerationFromStrings>`, `<Folders />`. | Even in-app Scripting Studio is disabled until the owner explicitly turns it on inside Affinity Settings. |
| Local MCP Listener (`MCPPreferences.xml` & `libmcp.dll`) | **VERIFIED (Inactive by default)** | `libmcp.dll` contains `33001`, `/sse`, `search_sdk`, `execute_script`, `/javascript`, `/assembly`. However, `MCPPreferences.xml` has `<EnableMCPServer>False</EnableMCPServer>` and TCP port `33001` is `NOT LISTENING`. Newer external 3.3.x articles cite port `6767`, creating cross-version port variance. | External dispatch via MCP **cannot** be assumed active by default and must never be the sole critical dependency for Milestone 5. |

---

## 2. Affinity 3.3 Embedded JavaScript SDK (`App\Resources\JSLib`)

All items below were inspected directly inside `C:\Program Files\WindowsApps\Canva.Affinity_3.3.1.4940_x64__8a0j1tnjnt4a4\App\Resources\JSLib\`. Execution requires running inside Affinity's V8 JS runtime (Scripting Studio or future active MCP `execute_script` hook), **not** plain Node.js.

| Capability | Status | Verified JSLib API / Module | Notes & Caveats |
|---|---|---|---|
| Document loading | **DOCUMENTED** | `Document.load(path)` / `DocumentPromises.load(path)` (`/document.js`), `Application.documents.load(path)` (`/application.js`) | Works inside Affinity JS host; opens `.afdesign`, `.aftemplate`, `.afphoto`, `.afpub`, `.af`, `.affinity`, `.psd`. |
| PSD editable text preference | **DOCUMENTED** | `ApplicationSettings.loadPSDWithEditableText` getter/setter (`/application.js:70-76`) | Global application setting inside Affinity; must be respected/restored cleanly if toggled. |
| Layer tree & node metadata inspection | **DOCUMENTED** | `doc.rootNode` (`DocumentNode`), `doc.layers` (`/document.js:271, 616`), `node.descriptionInterface.userDescription` / `.description` (`/descriptioninterface.js`) | Note: Milestone 1 PoC script wrote `visitNode(doc.rootNode)` using `node.descriptionInterface?.userDescription`; `doc.layers` returns flat/filtered document layers. |
| Text layer inspection & update | **DOCUMENTED** | `TextNode.prototype.setText(str)` (`/nodes.js:7952`), `doc.setText(text, selection, preview)` (`/document.js:1038`), `DocumentCommand.createSetText(selection, text)` (`/commands.js:284`), `StoryInterface` (`/storyinterface.js`) | Note: PoC script did not check `targetNode.isTextNode`; `setText` exists on `TextNode` subclasses (`ArtTextNode`, `FrameTextNode`, etc.). Needs real in-app validation for style preservation when replacing multi-styled runs vs uniform frames. |
| Bitmap / placed image replacement | **DOCUMENTED** | `Bitmap.loadFromFile(path, RasterFormat.RGBA8)` (`/rasterobject.js:117`), `DocumentCommand.createReplaceBitmap(selection, bitmap)` (`/commands.js:610`), `ImageResourceInterface` (`/imageresourceinterface.js`) | Must verify crop/aspect-ratio/DPI preservation on real sample image & picture-frame templates inside Affinity before automated use. |
| Picture Frame population | **DOCUMENTED** | `PictureFrameInterface` (`/pictureframeinterface.js`), `DocumentCommand.createPopulatePictureFrame(contentNode, selection)` (`/commands.js:1703`) | Requires target shape/picture-frame handling testing inside live Affinity runtime. |
| Saving working document | **DOCUMENTED** | `doc.save()`, `doc.saveAs(path)`, `doc.saveAsPackage(path, policy)` (`/document.js:383-393`) | Must operate strictly on sandboxed working copy, never on master template. |
| Document export (PNG/JPEG/PDF presets) | **DOCUMENTED** | `doc.export(path, FileExportOptions.createWithPresetName(...), FileExportArea.createForWholeDocument(), size)` (`/document.js:421, 2294, 2325`) & `exportAsync(...)` | Returns `DocumentExportRecords` with `.hasWarnings`, `.warningMessage`, `.errorMessage`, `.result`. |
| Script Library storage | **VERIFIED** | `%USERPROFILE%\.affinity\Common\3.0\user\scripts.propcol` | Affinity stores registered user scripts in binary `.propcol` / configured script `<Folders>` in `ScriptingPreferences.xml`. |

---

## 3. Outside-Affinity / Server & Agent File Format Capabilities

| Format | Direct Binary Inspection in Node.js (Web / Agent) | Headless Manipulation / Raster Rendering in Node.js | Evidence & Rationale |
|---|---|---|---|
| **Affinity Native (`.afdesign`, `.afphoto`, `.afpub`, `.aftemplate`, `.af`, `.affinity`)** | **UNSUPPORTED** | **UNSUPPORTED** | Verified byte headers of `TextTest.afdesign`, `CurvePathTextNodeDoc.af`, `CyanisePixel.affinity`: all use Serif/Canva proprietary binary container magic `00 FF 4B 41 ... 6E 73 72 50` (`KA` / `nsrP`). No official specification or safe open-source parser/renderer exists. Affinity itself is required for layer inspection and rendering. |
| **Adobe Photoshop (`.psd`)** | **FEASIBLE (Requires library addition)** | **UNSUPPORTED at Affinity parity** (read-only metadata reliable; font/effect parity requires Affinity/Photoshop) | Standard Adobe `8BPS` format can be parsed cleanly in pure JS/TS (`@webtoon/psd` or `ag-psd`) to extract canvas dimensions, group hierarchy, visibility, and text layer names/contents without launching Affinity. Layer editing/export fidelity (live fonts, effects, smart objects) still belongs inside Affinity. |
| **Standard Raster Exports (`.png`, `.jpg`, `.webp`)** | **VERIFIED** | **VERIFIED** | Already handled securely server-side in `apps/web/src/lib/storage/image-validator.ts` and `image-processor.ts` (`sharp`, magic-byte + trailer + decompression-bomb checks). |
| **Print / Document Exports (`.pdf`)** | **PROPOSED (Magic-byte + EOF framing)** | **NOT NEEDED (Storage + Signed download)** | Standard `%PDF-` signature validation can be added cleanly for exported deliverables. |

---

## 4. Safety & Integrity Guarantees (Verified Protocols)

| Safeguard | Status | Implementation Mechanism |
|---|---|---|
| Master template immutability on copy | **VERIFIED (Milestone 1 PoC)** | SHA-256 checksum recorded before working-copy creation and re-verified after execution; master files stay read-only in private Neon Object Storage and immutable local cache. |
| Isolated per-job scratch workspace | **VERIFIED (Milestone 1 PoC)** | Ephemeral job workspaces keyed by `jobId` (`workspaces/jobs/<jobId>/`); failed/retried jobs never alter sibling jobs or master templates. |
| Separation of Export from Publication | **VERIFIED (Milestone 4)** | `APPROVED -> EXPORTED -> PUBLISHED` are explicit server-validated transitions in `DesignJob` (`packages/shared/src/domain/design-job.ts`); no agent export can mark a job `PUBLISHED`. |

