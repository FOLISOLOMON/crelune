# CRELUNE — Stage 6.3–6.7 Visual & UX Audit Report
## Product Owner Review — Read-Only Mobile Design Systems, UX, QA & Accessibility Audit

**Document:** `docs/milestones/CRELUNE_VISUAL_UX_AUDIT_REPORT.md`  
**Project:** CRELUNE (`FOLISOLOMON/crelune`)  
**Workspace:** `D:\Projects\Crelune` (`apps/mobile`)  
**Branch:** `preview/stage-6-2-mobile-api`  
**Baseline Commit (`HEAD`):** `1cc1e987a8b170032ad33f893c013743d9020b3c`  
**Audit Scope:** Stages 6.3–6.7 Complete Mobile Application (19 Expo Router screens, 21 shared UI components, 13 feature modules, theme tokens, and 10 RNTL test suites)  
**Audit Mode:** Strictly Read-Only (Zero code edits, zero package installations, zero native builds)  
**Final Recommendation:** **Ready for Polish** (**6.81 / 10** overall visual & UX maturity)

---

## 1. Executive Summary

The CRELUNE mobile application (Stages 6.3–6.7) has a **strong, dependable engineering and functional foundation**: its authentication lifecycle, civil birthday engine (`leap_day_policy = FEB_28`), non-negotiable `EXPORTED !== PUBLISHED` safety gates, two-step member creation with photo recovery, `409` duplicate confirmation flow, memory-only Bearer-authenticated image loader (`AuthenticatedImage`), unsaved-changes guards, and 82 automated React Native Testing Library (RNTL) tests are thoroughly implemented and passing.

Visually and experientially, however, CRELUNE Mobile currently sits at **6.81 / 10** — halfway between a **clean, well-structured administrative utility** and the **calm, editorial creative-studio operations platform** defined in [`docs/DESIGN_SYSTEM.md`](file:///d:/Projects/Crelune/docs/DESIGN_SYSTEM.md). While it successfully avoids generic AI-dashboard clichés (no neon gradients, no glassmorphism, no heavy drop shadows, no dark-mode drift), several structural layout choices, design-token deviations, and one critical workflow gap prevent it from feeling like an effortless studio companion on a mobile viewport:

1. **One P0 Creative Workflow Gap (`ISS-01`):** Users can browse registered studio templates in [`app/templates/index.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/templates/index.tsx) and view pinned template bindings on [`app/designs/[id]/index.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/designs/%5Bid%5D/index.tsx), and the shared contract (`@crelune/shared` `createDesignJobSchema` / `updateDesignJobSchema`) supports `templateId` and `templateVersionId`. Yet [`DesignJobForm.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/DesignJobForm.tsx) omits any registered Template Picker (`templateId`), exposing only a free-text `preferredTemplateNote` field, and template cards have no `"Use Template"` action.
2. **Inverted Creative Proofing Hierarchy (`ISS-02`):** On [`app/designs/[id]/index.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/designs/%5Bid%5D/index.tsx), exported artwork deliverables and the `"Approve for Publish"` gate inside [`DesignExportsSection.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/DesignExportsSection.tsx) are buried roughly **750dp below the fold** — beneath 18 metadata fields and beneath [`DesignTransitionSection.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/DesignTransitionSection.tsx) (which renders `"Mark Published"` *above* the artwork the user is instructed to inspect first).
3. **Viewport-Crushing Fixed Headers & Deep Above-the-Fold Scroll Stacks (`ISS-03`, `ISS-04`, `ISS-05`):**
   - The 5 primary tabs use **three incompatible top header architectures** (scrolling `#F8F7FA` `26px` display headers on `Home`/`More`, fixed `#FFFFFF` `21px` `ScreenHeader` on `Calendar`, and fixed `#F8F7FA` `26px` display headers with stacked search + dual filter rails on `Designs`/`Members`).
   - On `Members` (`~235dp` fixed header), `Designs` (`~235dp` fixed header), and `Templates` (`~292dp` fixed header), pinning the title, search input, and dual filter bars outside `FlatList` leaves only **`20dp–50dp` of visible list height** when the ~280dp soft keyboard opens on a `640dp–680dp` phone.
   - On `Calendar` ([`app/(tabs)/calendar.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/calendar.tsx)), stacking `ScreenHeader` + `quickActionsRow` + `MonthCalendarGrid` (`~420dp–475dp`) + `SectionHeader` + 2 `FilterChipBar` rows pushes the very first upcoming birthday card **`~630dp–685dp` below the fold**.
4. **Editorial Design-System Drift & "Card Stack Fatigue":**
   - [`apps/mobile/src/theme/tokens.ts`](file:///d:/Projects/Crelune/apps/mobile/src/theme/tokens.ts) inflates corner radii (`sm: 8`, `md: 10`, `lg: 12`, `xl: 16` vs [`docs/DESIGN_SYSTEM.md`](file:///d:/Projects/Crelune/docs/DESIGN_SYSTEM.md) `4px / 6px / 8px`), uses `'700'` bold headings instead of `'600'` semibold, sets `cardTitle` (`15px`) equal to `body` (`15px`), and omits `typography.tag` and shadow/elevation tokens.
   - Every UI block wraps in the identical `#FFFFFF` `1px` `#E8E5ED` [`SurfaceCard.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/SurfaceCard.tsx) (up to 3 levels of nested bordered boxes on Design Detail).
   - Primary violet (`#6541A5`) is overused on every static decorative icon square and metadata text label, while the canonical secondary accent **Muted Lavender (`#A99AD1`) is used `0` times** across all 21 UI components.
5. **Targeted Accessibility, Small-Screen (`320dp–360dp`) & Android Keyboard Gaps (`ISS-09`, `ISS-10`, `ISS-11`):**
   - `colors.text.muted` (`#9B96A4`, **`2.57:1–2.86:1`** contrast) is used for interactive date/member picker trigger labels (`"Month"`, `"Day"`, `"Select YYYY-MM-DD (optional)"`, `"Choose member (required)"`), failing WCAG 2.2 AA (`4.5:1`).
   - [`BirthdayDateSelector.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/BirthdayDateSelector.tsx) squeezes Month, Day, and Year into a non-wrapping 3-column horizontal row that clips `"September"` / `"November"` and `"Year (opt.)"` on `320dp–360dp` screens and at `1.35x+` font scale.
   - [`ConfirmDialog.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/ConfirmDialog.tsx) and [`PrepStatusSheet.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/calendar/PrepStatusSheet.tsx) pass `behavior={undefined}` to `KeyboardAvoidingView` on Android inside `statusBarTranslucent` modals, leaving text inputs covered by the soft keyboard.

All findings are cataloged in Section 11 (`ISS-01` through `ISS-31`) with exact file/line references and a sequenced **Consolidated Polish Implementation Plan** in Section 13.

---

## 2. Audit Methodology

This audit was conducted under strict read-only constraints using a multi-layered inspection methodology:

1. **Repository & Environment Baseline Inspection:**
   - Verified `git status --porcelain=v1 -uall` and `git rev-parse HEAD` (`1cc1e987a8b170032ad33f893c013743d9020b3c` on `preview/stage-6-2-mobile-api`).
   - Checked physical/emulator device availability via `adb devices -l` and inspected existing static image and APK artifacts in `apps/mobile/assets/images/` and `apps/mobile/dist/`.
2. **Parallel Multi-Agent Specialist Audit (`5` Read-Only Sub-Agents):**
   - Dispatched five domain-specialized `crelune-mobile-auditor` sub-agents (`EnableWriteTools: false`) in parallel to inspect 100% of the mobile source tree (`apps/mobile/app/**`, `apps/mobile/src/**`, `packages/ui/src/**`, `packages/shared/src/**`) against [`docs/DESIGN_SYSTEM.md`](file:///d:/Projects/Crelune/docs/DESIGN_SYSTEM.md), [`docs/PRODUCT_MASTER_SPECIFICATION.md`](file:///d:/Projects/Crelune/docs/PRODUCT_MASTER_SPECIFICATION.md), and [`.agents/skills/crelune-ui-ux/SKILL.md`](file:///d:/Projects/Crelune/.agents/skills/crelune-ui-ux/SKILL.md).
3. **Deterministic Layout Geometry & Viewport Budget Math:**
   - Calculated exact vertical and horizontal layout budgets (`dp`) across reference mobile viewports:
     - **Compact Android (`320dp × 568dp` / `360dp × 640dp`)**
     - **Standard Android / iPhone (`390dp × 844dp` / `412dp × 892dp`)**
     - **Soft-Keyboard Active Viewport (`360dp × 640dp` minus `~280dp` IME = `~360dp` usable vertical window)**
     - **Accessibility Font-Scale Multipliers (`1.0x`, `1.35x`, `1.5x`, `2.0x`)**
4. **WCAG 2.2 AA Relative Luminance & Contrast Verification:**
   - Computed exact relative luminance $L = 0.2126 R + 0.7152 G + 0.0722 B$ and contrast ratios $CR = \frac{L_1 + 0.05}{L_2 + 0.05}$ for every foreground/background pair in [`packages/ui/src/tokens/colors.ts`](file:///d:/Projects/Crelune/packages/ui/src/tokens/colors.ts) and [`apps/mobile/src/theme/status-tones.ts`](file:///d:/Projects/Crelune/apps/mobile/src/theme/status-tones.ts) against WCAG 2.2 AA thresholds (`4.5:1` normal text, `3.0:1` large text $\ge 18\text{pt}$ or $\ge 14\text{pt}$ bold and non-text UI components/states).
5. **RNTL Component Tree & Interaction State Verification:**
   - Cross-referenced every screen's loading, empty, error, offline, validation, optimistic update, and confirmation state against the 10 automated RNTL test suites (`apps/mobile/src/__tests__/*.test.tsx`, `82/82` passing tests).

> [!IMPORTANT]
> **Honest Disclosure on Live Visual Rendering vs. Code-Based Inspection (Section 7 Compliance):**  
> As documented in Section 5 and Section 15, `adb devices -l` returned `0` attached devices/emulators, local Windows Android emulator launch is blocked on this workstation by missing Windows Hypervisor / AEHD driver (`emulator-check.exe accel` returns `accel: 6`), local Android Gradle compilation is blocked by missing JDK 17 (`react-native@0.88.1` requires Java 17 while the host has JDK `21.0.13.9`), `react-native-web` is not installed, and the existing APK in `apps/mobile/dist/crelune-android-preview-standalone.apk` is the Stage 6.2 build (which predates Stages 6.3–6.7).  
> Accordingly, **zero live Stage 6.3–6.7 device screenshots were fabricated or claimed**. Every conclusion in this report is explicitly classified as **Inferred from source code, StyleSheet layout geometry, WCAG luminance math, and RNTL render trees**.

---

## 3. Actual Sub-Agent Execution Report

Five real read-only `crelune-mobile-auditor` sub-agents were invoked in parallel during this audit and returned independent specialist reports to the Lead Coordinator:

| Agent Role | Conversation ID | Assigned Scope | Files Inspected | Completion Status & Output Summary |
|---|---|---|---|---|
| **Lead Coordinator — Mobile UI/UX & QA Lead** | Parent session (`f1a7fd99-6d52-4bd5-94f9-53535d1da7cd`) | Baseline verification, `adb` & artifact check, sub-agent orchestration, cross-cutting synthesis, persona journeys, scoring, and consolidated report authorship | Workspace git state, [`docs/DESIGN_SYSTEM.md`](file:///d:/Projects/Crelune/docs/DESIGN_SYSTEM.md), all 5 sub-agent transcripts | **COMPLETED** — Verified read-only baseline, consolidated 31 prioritized issues (`1 P0`, `12 P1`, `12 P2`, `6 P3`), verified repository integrity. |
| **Agent 1 — Design System Auditor** | [`f61ef26d-d17b-4058-9bdf-39dab67afe59`](conversation://f61ef26d-d17b-4058-9bdf-39dab67afe59) | Typography, color tokens, spacing, border radii, elevation/shadows, iconography, status tones, and shared UI primitives | [`packages/ui/src/tokens/colors.ts`](file:///d:/Projects/Crelune/packages/ui/src/tokens/colors.ts), [`apps/mobile/src/theme/tokens.ts`](file:///d:/Projects/Crelune/apps/mobile/src/theme/tokens.ts), [`apps/mobile/src/theme/status-tones.ts`](file:///d:/Projects/Crelune/apps/mobile/src/theme/status-tones.ts), all 21 components in `apps/mobile/src/components/**` | **COMPLETED** — Identified token drift vs `DESIGN_SYSTEM.md`, `cardTitle` == `body` (`15px`) hierarchy collapse, missing `typography.tag` & elevation tokens, `+50%–100%` radius inflation, `#6541A5` overuse vs `0` uses of `#A99AD1`, and `AuthenticatedImage` `#F2EDFA` letterboxing. |
| **Agent 2 — Core Navigation & Dashboard Auditor** | [`ee20aa94-db26-4888-9910-3981cc63c2f6`](conversation://ee20aa94-db26-4888-9910-3981cc63c2f6) | Root navigation, auth gate, login screen, 5 bottom tabs, top header consistency, Home dashboard density, More hub, and 404 fallback | [`app/_layout.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/_layout.tsx), [`app/(auth)/login.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28auth%29/login.tsx), [`app/(tabs)/_layout.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/_layout.tsx), [`app/(tabs)/index.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/index.tsx), [`app/(tabs)/more.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/more.tsx), [`app/+not-found.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/+not-found.tsx), [`src/navigation/safe-back.ts`](file:///d:/Projects/Crelune/apps/mobile/src/navigation/safe-back.ts) | **COMPLETED** — Identified 3 competing tab header styles, raw ISO date (`2026-11-26`) on Home birthdays, unused `recentNotifications` + raw DB ping (`12ms`) on Home, `48% + 12dp` metric grid overflow on `320dp`, missing unread badge on bottom tab bar, and missing focus borders on `LoginScreen`. |
| **Agent 3 — Members & Calendar UX Auditor** | [`4f4903d1-d5a0-4230-a87e-b40226e11478`](conversation://4f4903d1-d5a0-4230-a87e-b40226e11478) | Members directory, Add/Edit Member forms, Member Profile, photo picker/upload flow, monthly birthday calendar, prep sheet, and birthday preferences | [`app/(tabs)/members.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/members.tsx), [`app/members/**`](file:///d:/Projects/Crelune/apps/mobile/app/members/new.tsx), [`src/features/members/**`](file:///d:/Projects/Crelune/apps/mobile/src/features/members/MemberForm.tsx), [`app/(tabs)/calendar.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/calendar.tsx), [`src/features/calendar/**`](file:///d:/Projects/Crelune/apps/mobile/src/features/calendar/MonthCalendarGrid.tsx), [`app/settings/birthdays.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/settings/birthdays.tsx) | **COMPLETED** — Identified `~630dp–685dp` scroll depth before first birthday card on `Calendar`, `~235dp` fixed header on `Members`, misleading enabled `"Take Photo (Camera)"` button, 3-column `BirthdayDateSelector` truncation on `320dp–360dp`, and `PrepStatusSheet` Android keyboard overlap. |
| **Agent 4 — Designs & Creative Workflow Auditor** | [`aa4ecfad-7d39-42b9-9b59-ef526a5b734c`](conversation://aa4ecfad-7d39-42b9-9b59-ef526a5b734c) | Design queue, New/Edit Design Job forms, Design Detail, status transitions, export previews, approval gate, and Templates catalog | [`app/(tabs)/designs.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/designs.tsx), [`app/designs/**`](file:///d:/Projects/Crelune/apps/mobile/app/designs/new.tsx), [`src/features/designs/**`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/DesignJobForm.tsx), [`app/templates/index.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/templates/index.tsx), [`packages/shared/src/designs/schemas.ts`](file:///d:/Projects/Crelune/packages/shared/src/designs/schemas.ts) | **COMPLETED** — Identified P0 missing registered Template Picker (`templateId`) in `DesignJobForm` + passive Template cards, `~750dp` burial of exported artwork below metadata/transition buttons on Design Detail, 13-field monolithic `DesignJobForm`, priority/status badge collisions, and `contentFit="cover"` cropping on portrait templates. |
| **Agent 5 — Notifications, Settings & Accessibility Auditor** | [`5f94ff29-f6b3-49f3-b474-721ec3a29d9e`](conversation://5f94ff29-f6b3-49f3-b474-721ec3a29d9e) | Notifications inbox, Notification settings, Registered Devices, About & Help, WCAG 2.2 AA contrast math, touch targets, font scaling (`1.35x–2.0x`), reduced motion, and small-screen layout | [`app/notifications.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/notifications.tsx), [`app/settings/notifications.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/settings/notifications.tsx), [`app/settings/devices.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/settings/devices.tsx), [`app/settings/about.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/settings/about.tsx), [`src/features/more/DeviceCard.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/more/DeviceCard.tsx), all shared UI components | **COMPLETED** — Computed full WCAG luminance matrix (identifying `#9B96A4` `2.57:1–2.86:1` and neutral chip `4.20:1` failures), audited touch targets (`SectionHeader` `37dp`, `StatusBanner` `42dp`), verified `ConfirmDialog` Android keyboard overlap, and audited `NotificationsInbox` / `NotificationPreferences` hierarchy. |

---

## 4. Screens Inspected

All **19 routes** and **12 supporting visual/interaction states** in `apps/mobile` were inspected in full:

### 4.1 Route Inventory (`apps/mobile/app/**`)

| Group | Screen Name | Route File | Primary Feature Components | Verification Type |
|---|---|---|---|---|
| **Root & Auth** | Root Stack & Auth Gate | [`app/_layout.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/_layout.tsx) | `AuthNavigationGate`, `OfflineBanner`, `BrandMark` | Source code + StyleSheet + RNTL (`auth-session.test.tsx`) |
| **Root & Auth** | Sign In (`LoginScreen`) | [`app/(auth)/login.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28auth%29/login.tsx) | `BrandMark`, `AppButton`, `StatusBanner` | Source code + StyleSheet + RNTL (`auth-session.test.tsx`) |
| **Main Tabs** | Tab Navigator Shell | [`app/(tabs)/_layout.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/_layout.tsx) | `Tabs` (Home, Calendar, Designs, Members, More) | Source code + StyleSheet |
| **Main Tabs** | Home (`HomeScreen`) | [`app/(tabs)/index.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/index.tsx) | `SurfaceCard`, `SectionHeader`, `StatusChip`, `ListSkeleton`, `EmptyState` | Source code + StyleSheet |
| **Main Tabs** | Calendar (`CalendarTabScreen`) | [`app/(tabs)/calendar.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/calendar.tsx) | [`MonthCalendarGrid.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/calendar/MonthCalendarGrid.tsx), [`BirthdayMemberCard.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/calendar/BirthdayMemberCard.tsx), [`PrepStatusSheet.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/calendar/PrepStatusSheet.tsx) | Source code + StyleSheet + RNTL (`calendar-flow.test.tsx`) |
| **Main Tabs** | Designs (`DesignsTabScreen`) | [`app/(tabs)/designs.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/designs.tsx) | `SearchInput`, `FilterChipBar`, `SurfaceCard`, `StatusChip` | Source code + StyleSheet + RNTL (`designs-flow.test.tsx`) |
| **Main Tabs** | Members (`MembersTabScreen`) | [`app/(tabs)/members.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/members.tsx) | `SearchInput`, `FilterChipBar`, `AuthenticatedImage`, `StatusChip` | Source code + StyleSheet + RNTL (`members-flow.test.tsx`) |
| **Main Tabs** | More (`MoreScreen`) | [`app/(tabs)/more.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/more.tsx) | `ListRow`, `StatusChip`, `RoadmapNoticeCard`, `AppButton` | Source code + StyleSheet + RNTL (`notifications-more-flow.test.tsx`) |
| **Member Management** | Add Member (`NewMemberScreen`) | [`app/members/new.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/members/new.tsx) | [`MemberForm.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/members/MemberForm.tsx), [`BirthdayDateSelector.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/BirthdayDateSelector.tsx), `ConfirmDialog` | Source code + StyleSheet + RNTL (`members-flow.test.tsx`) |
| **Member Management** | Member Profile (`MemberProfileScreen`) | [`app/members/[id]/index.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/members/%5Bid%5D/index.tsx) | [`MemberPhotoSection.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/members/MemberPhotoSection.tsx), `AuthenticatedImage`, `ConfirmDialog` | Source code + StyleSheet + RNTL (`members-flow.test.tsx`, `photo-picker.test.ts`) |
| **Member Management** | Edit Member (`EditMemberScreen`) | [`app/members/[id]/edit.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/members/%5Bid%5D/edit.tsx) | [`MemberForm.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/members/MemberForm.tsx), `useUnsavedChangesGuard` | Source code + StyleSheet + RNTL (`members-flow.test.tsx`) |
| **Creative Design Workflow** | New Design Job (`NewDesignJobScreen`) | [`app/designs/new.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/designs/new.tsx) | [`DesignJobForm.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/DesignJobForm.tsx), [`CivilDateSelector.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/CivilDateSelector.tsx) | Source code + StyleSheet + RNTL (`designs-flow.test.tsx`) |
| **Creative Design Workflow** | Design Job Detail (`DesignJobDetailScreen`) | [`app/designs/[id]/index.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/designs/%5Bid%5D/index.tsx) | [`DesignTransitionSection.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/DesignTransitionSection.tsx), [`DesignExportsSection.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/DesignExportsSection.tsx) | Source code + StyleSheet + RNTL (`designs-flow.test.tsx`) |
| **Creative Design Workflow** | Edit Design Job (`EditDesignJobScreen`) | [`app/designs/[id]/edit.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/designs/%5Bid%5D/edit.tsx) | [`DesignJobForm.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/DesignJobForm.tsx), `useUnsavedChangesGuard` | Source code + StyleSheet + RNTL (`designs-flow.test.tsx`) |
| **Creative Design Workflow** | Templates Catalog (`TemplatesCatalogScreen`) | [`app/templates/index.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/templates/index.tsx) | `SearchInput`, `FilterChipBar`, `AuthenticatedImage`, `StatusChip` | Source code + StyleSheet + RNTL (`designs-flow.test.tsx`) |
| **Notifications & Settings** | Notifications Inbox (`NotificationsInboxScreen`) | [`app/notifications.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/notifications.tsx) | `FilterChipBar`, `SurfaceCard`, `StatusChip`, `AppButton` | Source code + StyleSheet + RNTL (`notifications-more-flow.test.tsx`) |
| **Notifications & Settings** | Birthday Preferences (`BirthdayPreferencesScreen`) | [`app/settings/birthdays.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/settings/birthdays.tsx) | `Switch`, `FormField`, `ConfirmDialog`, `useUnsavedChangesGuard` | Source code + StyleSheet + RNTL (`calendar-flow.test.tsx`) |
| **Notifications & Settings** | Notification Settings (`NotificationPreferencesScreen`) | [`app/settings/notifications.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/settings/notifications.tsx) | `Switch`, `StatusBanner`, `SurfaceCard`, `ConfirmDialog` | Source code + StyleSheet + RNTL (`notifications-more-flow.test.tsx`) |
| **Notifications & Settings** | Registered Devices (`RegisteredDevicesScreen`) | [`app/settings/devices.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/settings/devices.tsx) | [`DeviceCard.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/more/DeviceCard.tsx), `ConfirmDialog`, `StatusBanner` | Source code + StyleSheet + RNTL (`notifications-more-flow.test.tsx`) |
| **Notifications & Settings** | About & Help (`AboutAndHelpScreen`) | [`app/settings/about.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/settings/about.tsx) | `BrandMark`, `SurfaceCard`, `StatusChip` | Source code + StyleSheet + RNTL (`notifications-more-flow.test.tsx`) |
| **Fallback** | 404 Not Found (`NotFoundScreen`) | [`app/+not-found.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/+not-found.tsx) | `BrandMark`, `AppButton` | Source code + StyleSheet |

### 4.2 Supporting Visual & Interaction States Inspected
- **Loading States:** [`SkeletonBlock.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/SkeletonBlock.tsx) (`SkeletonBlock`, `ListSkeleton`), auth restoration splash gate ([`app/_layout.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/_layout.tsx#L100-L120)), pull-to-refresh (`RefreshControl`), pagination footer spinners, and `AppButton` loading indicators.
- **Empty States:** [`EmptyState.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/EmptyState.tsx) across unfiltered empty records vs search/filter zero-match states with `"Clear Filters"` CTA.
- **Error & Validation States:** [`StatusBanner.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/StatusBanner.tsx) (`tone="error"`), [`FormField.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/FormField.tsx) inline error announcements (`accessibilityLiveRegion="polite"`), two-step member creation + photo upload failure recovery ([`app/members/new.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/members/new.tsx#L86-L133)).
- **Offline State:** [`OfflineBanner.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/OfflineBanner.tsx) (`useConnectivity` probing `/api/health`).
- **Success & Confirmation States:** [`ConfirmDialog.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/ConfirmDialog.tsx) (destructive delete/revoke, `409` duplicate member confirmation, unsaved-changes discard guard, and export approval confirmation).

---

## 5. Screenshot Evidence Inventory and Locations

Per Section 7 of the audit specification, existing visual artifacts and device/emulator capabilities were inspected first:

### 5.1 Existing Static Visual & Build Artifacts in the Repository

| Artifact Path | Size (Bytes) | Stage / Origin | Visual Scope |
|---|---|---|---|
| [`apps/mobile/assets/images/icon.png`](file:///d:/Projects/Crelune/apps/mobile/assets/images/icon.png) | `22,272` | Stage 6.1 / 6.2 | App launcher icon (`#6541A5` primary violet brand mark) |
| [`apps/mobile/assets/images/adaptive-icon.png`](file:///d:/Projects/Crelune/apps/mobile/assets/images/adaptive-icon.png) | `17,226` | Stage 6.1 / 6.2 | Android adaptive launcher foreground icon |
| [`apps/mobile/assets/images/splash-icon.png`](file:///d:/Projects/Crelune/apps/mobile/assets/images/splash-icon.png) | `17,226` | Stage 6.1 / 6.2 | Native splash screen centered emblem on `#F8F7FA` |
| [`apps/mobile/assets/images/favicon.png`](file:///d:/Projects/Crelune/apps/mobile/assets/images/favicon.png) | `1,445` | Stage 6.1 / 6.2 | Favicon asset |
| [`apps/mobile/dist/crelune-android-preview-standalone.apk`](file:///d:/Projects/Crelune/apps/mobile/dist/crelune-android-preview-standalone.apk) | `34,257,967` | Stage 6.2 (`2026-04-18`) | Standalone Android preview APK containing **Stage 6.2 only** (predates Stages 6.3–6.7 features) |

### 5.2 Live Runtime Screenshot Availability Disclosure

- **`adb devices -l` Result:** `0` attached physical Android devices or running emulators.
- **Host Android Emulator Capability:** Blocked on this Windows 11 workstation (`emulator-check.exe accel` returns exit code `6`: *"WHPX (10.0.26200) is installed and usable, but Windows Hypervisor Platform is disabled in BIOS/Windows Features or AEHD driver is not installed"* — recorded in [`docs/milestones/MILESTONE_6_2_MOBILE_FOUNDATION_REPORT.md`](file:///d:/Projects/Crelune/docs/milestones/MILESTONE_6_2_MOBILE_FOUNDATION_REPORT.md)).
- **Existing APK Status:** The APK at `apps/mobile/dist/crelune-android-preview-standalone.apk` is the Stage 6.2 baseline build and does not contain the Stage 6.3–6.7 implementation. Under Section 2 restrictions (*"You MUST NOT: Build an APK, AAB or IPA; Install Expo or any other package"*), no new APK or web renderer was built or installed.
- **Evidence Classification:** **0 live Stage 6.3–6.7 device screenshots exist.** All 31 issues in Section 11 are explicitly labeled as **`Inferred from source code & StyleSheet geometry`**.

---

## 6. Design-System Evaluation

### 6.1 Typography & Hierarchy Audit ([`apps/mobile/src/theme/tokens.ts`](file:///d:/Projects/Crelune/apps/mobile/src/theme/tokens.ts) vs [`docs/DESIGN_SYSTEM.md`](file:///d:/Projects/Crelune/docs/DESIGN_SYSTEM.md) §4)

| Token Role | `DESIGN_SYSTEM.md` §4 Target | Mobile [`tokens.ts`](file:///d:/Projects/Crelune/apps/mobile/src/theme/tokens.ts#L37-L102) Actual | Audit Finding |
|---|---|---|---|
| **Display (`text-display`)** | `28px` / `34px`, Weight `600` (Semibold), `-0.02em` | `26px` / `32px`, Weight `'700'` (Bold), `letterSpacing: -0.4` | **Weight inflation (`700` vs `600`):** Bold `700` feels heavier and more utilitarian than editorial semibold `600`. |
| **Page Title (`text-title`)** | `22px` / `28px`, Weight `600` (Semibold), `-0.015em` | `21px` / `27px`, Weight `'700'` (Bold), `letterSpacing: -0.3` | **Weight inflation (`700` vs `600`):** Used in `ScreenHeader`, causing `21px` bold titles to truncate when `rightAction` buttons are present. |
| **Section Heading (`text-section`)** | `18px` / `24px`, Weight `600` (Semibold), `-0.01em` | `17px` / `23px`, Weight `'600'`, `letterSpacing: -0.2` | Aligned in weight; slightly smaller (`17px` vs `18px`). |
| **Card Title (`text-card-title`)** | `15px` / `20px`, Weight `600` (Semibold) | `15px` / `20px`, Weight `'600'` | **Collides with `body` size (`15px` == `15px`):** Because `body` was inflated from `14px` to `15px`, card titles and body copy share the exact same font size. |
| **Body Primary (`text-body`)** | `14px` / `20px`, Weight `400` (Regular) | `15px` / `22px`, Weight `'400'` | **`+1px` size inflation:** Eliminates size separation between `cardTitle` (`15px`) and `body` (`15px`). |
| **Body Medium (`bodyMedium`)** | `14px` / `20px`, Weight `500` (Medium) | `15px` / `22px`, Weight `'500'` | Used for `ListRow` titles and buttons; only weight (`500` vs `600`) separates it from `cardTitle`. |
| **Caption / Meta (`text-caption`)** | `12px` / `16px`, Weight `500`, `+0.01em`, `tabular-nums` | `12px` / `16px`, Weight `'500'` (missing `letterSpacing` & `tabular-nums`) | Consumers must manually merge `numeric` or `letterSpacing`, leading to omissions on date strings. |
| **Badge / Status Tag (`text-tag`)** | `11px` / `14px`, Weight `600` (Semibold), `+0.02em` | **MISSING from `tokens.ts`** | [`StatusChip.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/StatusChip.tsx#L63-L67), [`RoadmapNoticeCard.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/RoadmapNoticeCard.tsx#L60-L66), and [`FilterChipBar.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/FilterChipBar.tsx#L139-L143) hardcode inconsistent `11px` styles (`StatusChip` omits `lineHeight: 14`). |

### 6.2 Color System & WCAG 2.2 AA Contrast Matrix

| Foreground Token (Hex) | Background Token (Hex) | Where Used in Mobile App | Exact Contrast Ratio | WCAG 2.2 AA Verdict |
|---|---|---|---|---|
| `text.primary` (`#24212B`) | `surface.DEFAULT` (`#FFFFFF`) | Primary card titles, inputs, headings | **15.56 : 1** | **PASS (AAA)** |
| `text.primary` (`#24212B`) | `background.DEFAULT` (`#F8F7FA`) | Top screen titles on canvas | **14.64 : 1** | **PASS (AAA)** |
| `primary.DEFAULT` (`#6541A5`) | `surface.DEFAULT` (`#FFFFFF`) | Ghost button labels, active links, icons | **7.10 : 1** | **PASS (AAA)** |
| `primary.DEFAULT` (`#6541A5`) | `primary.light` (`#F2EDFA`) | Selected filter chips, `primary` `StatusChip`, icon badges | **6.22 : 1** | **PASS (AA)** |
| `text.secondary` (`#77727F`) | `surface.DEFAULT` (`#FFFFFF`) | Card subtitles, metadata, inactive tab labels | **4.67 : 1** | **PASS (AA)** |
| `text.secondary` (`#77727F`) | `surface.subtle` (`#FBFBFC`) | Subtitles on nested/read-only cards | **4.53 : 1** | **PASS (AA — 0.03 margin)** |
| `text.secondary` (`#77727F`) | `background.DEFAULT` (`#F8F7FA`) | Screen subtitles, `SectionHeader` uppercase titles | **4.40 : 1** | **BORDERLINE FAIL** (`< 4.5:1` for `12px–13px` text) |
| `text.secondary` (`#77727F`) | `surface.muted` (`#F3F2F6`) | **`STATUS_TONE_PALETTE.neutral` text** ([`status-tones.ts:36-41`](file:///d:/Projects/Crelune/apps/mobile/src/theme/status-tones.ts#L36-L41)) & unselected `FilterChipBar` pills (`13px`) | **4.20 : 1** | **FAIL (AA)** (`< 4.5:1` for `11px–13px` normal text) |
| `text.muted` (`#9B96A4`) | `surface.DEFAULT` (`#FFFFFF`) | **`BirthdayDateSelector` & `CivilDateSelector` unselected `"Month"` / `"Day"` / `"Select YYYY-MM-DD"` button text**, `DesignJobForm` member selector placeholder, metadata icons | **2.86 : 1** | **FAIL (AA)** (`< 4.5:1` text & `< 3.0:1` UI component) |
| `text.muted` (`#9B96A4`) | `surface.subtle` (`#FBFBFC`) | `TextInput` placeholders, `ListRow` chevrons on subtle rows | **2.78 : 1** | **FAIL (AA)** (`< 4.5:1` text & `< 3.0:1` non-text) |
| `text.muted` (`#9B96A4`) | `background.DEFAULT` (`#F8F7FA`) | `SearchInput` icon & placeholder, `Calendar` legend labels | **2.70 : 1** | **FAIL (AA)** |
| `text.muted` (`#9B96A4`) | `surface.muted` (`#F3F2F6`) | `STATUS_TONE_PALETTE.neutral` status dot (`6×6dp`) | **2.57 : 1** | **FAIL (AA)** (`< 3.0:1` non-text indicator) |
| `text.secondary` @ `opacity: 0.7` | `surface.DEFAULT` (`#FFFFFF`) | `switchRowMuted` description text in [`app/settings/notifications.tsx:464-466`](file:///d:/Projects/Crelune/apps/mobile/app/settings/notifications.tsx#L464-L466) (effective `#A09CA6`) | **2.72 : 1** | **FAIL (AA)** (`< 4.5:1` normal text) |
| `status.success.text` (`#16A34A`) | `status.success.bg` (`#F0FDF4`) | `StatusChip` (`APPROVED`, `PUBLISHED`, `READY`, `ACTIVE`) | **4.27 : 1** | **FAIL (AA)** (`< 4.5:1` for `11px` chip label) |
| `status.warning.text` (`#D97706`) | `status.warning.bg` (`#FFFBEB`) | `StatusChip` (`PENDING`, `AWAITING_REVIEW`, `HIGH`) | **3.08 : 1** | **FAIL (AA)** (`< 4.5:1` for `11px` chip label) |

#### Color Usage & Studio Identity Observations
1. **Overuse of Primary Violet (`#6541A5`) & Zero Use of Muted Lavender (`#A99AD1`):**
   - [`packages/ui/src/tokens/colors.ts:20-23`](file:///d:/Projects/Crelune/packages/ui/src/tokens/colors.ts#L20-L23) defines `lavender: { DEFAULT: '#A99AD1', subtle: '#EFEBF8' }`. A codebase-wide search confirms **`colors.lavender` is referenced `0` times** in `apps/mobile/src/` and `apps/mobile/app/`.
   - Instead, `colors.primary.DEFAULT` (`#6541A5`) + `colors.primary.light` (`#F2EDFA`) is used for every decorative icon square on `Home`, `More`, `EmptyState`, and `RoadmapNoticeCard`, as well as non-interactive category and date text (`Home` birthday dates, `Designs` category text, `Design Detail` export dimensions). When everything is primary violet, primary CTAs lose visual hierarchy.
2. **Semantic Status Palette Drift vs. `DESIGN_SYSTEM.md` §3.1:**
   - [`docs/DESIGN_SYSTEM.md`](file:///d:/Projects/Crelune/docs/DESIGN_SYSTEM.md) §3.1 specifies restrained studio semantic colors (`#2E7D32` Forest Green, `#ED6C02` Amber Ochre, `#D32F2F` Crimson Rust, `#0288D1` Slate Blue).
   - [`packages/ui/src/tokens/colors.ts:53-78`](file:///d:/Projects/Crelune/packages/ui/src/tokens/colors.ts#L53-L78) uses brighter Tailwind `600` foregrounds (`#16A34A` green, `#D97706` amber), which drops `warning` (`#D97706` on `#FFFBEB`) to **`3.08:1`** and `success` (`#16A34A` on `#F0FDF4`) to **`4.27:1`** on `11px` `StatusChip` labels.

### 6.3 Spacing, Border Radii & Elevation Audit

1. **Corner Radius Inflation (`+50%` to `+100%` over Spec):**
   - [`docs/DESIGN_SYSTEM.md`](file:///d:/Projects/Crelune/docs/DESIGN_SYSTEM.md) §2 & §5.2 explicitly mandates restrained architectural geometry: `radius-sm: 4px`, `radius-md: 6px`, `radius-lg: 8px`, warning against *"Overly rounded container geometry (`24px+` radii)"*.
   - [`apps/mobile/src/theme/tokens.ts:24-30`](file:///d:/Projects/Crelune/apps/mobile/src/theme/tokens.ts#L24-L30) defines `sm: 8`, `md: 10`, `lg: 12`, `xl: 16`, `pill: 9999`. Every `SurfaceCard` (`radii.lg = 12dp`), `AppButton` (`radii.md = 10dp`), and modal (`radii.xl = 16dp`) uses softer consumer-app rounding than the crisp editorial studio spec.
2. **Complete Absence of Shadow / Elevation Tokens & "Card Stack Fatigue":**
   - `DESIGN_SYSTEM.md` §5.3 defines `shadow-xs`, `shadow-sm` (hover/interactive cards), and `shadow-md` (modals/popovers).
   - `tokens.ts` defines **zero shadow or elevation tokens**. Both [`SurfaceCard.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/SurfaceCard.tsx) and overlay modals ([`ConfirmDialog.tsx:115-122`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/ConfirmDialog.tsx#L115-L122)) render with `elevation: 0` / no `shadowOpacity`, relying exclusively on `1px` `#E8E5ED` borders.
   - Because `SurfaceCard` is used indiscriminately for interactive cards, static detail wrappers, empty states, and nested metadata callouts, screens like [`app/designs/[id]/index.tsx:281-489`](file:///d:/Projects/Crelune/apps/mobile/app/designs/%5Bid%5D/index.tsx#L281-L489) render **three levels of nested bordered boxes** (`SurfaceCard` -> `templateBindingBox` -> `StatusChip` + `StatusBanner`).

---

## 7. Screen-by-Screen Review

Each screen below was evaluated across **A. Layout & Visual Hierarchy**, **B. Typography**, **C. Color & Component Quality**, **D. Navigation & Flow**, **E. Interaction Quality**, and **F. Responsive Behaviour (`320dp–412dp+`, `1.35x–2.0x` font scale)**.

### 7.1 Root Navigation, Auth Gate & Sign In ([`app/_layout.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/_layout.tsx), [`app/(auth)/login.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28auth%29/login.tsx))
- **Strengths:** Clean `AuthNavigationGate` with centered `BrandMark` splash during SecureStore hydration; `LoginScreen` preserves typed email on failed sign-in, displays structured `StatusBanner` errors, disables inputs during in-flight auth, and uses `KeyboardAvoidingView` + `keyboardShouldPersistTaps="handled"`.
- **Weaknesses:**
  - **Missing Input Focus State (`ISS-21`):** `emailInput` and `passwordInput` in [`app/(auth)/login.tsx:137-180`](file:///d:/Projects/Crelune/apps/mobile/app/%28auth%29/login.tsx#L137-L180) keep static `colors.border.DEFAULT` (`#E8E5ED`) when focused instead of `colors.border.focus` (`#6541A5`).
  - **Flat Auth Card:** `formCard` (`borderRadius: 12`, `1px` border, zero elevation) lacks subtle studio depth on `#F8F7FA`.

### 7.2 Bottom Tab Shell & Top Header Consistency ([`app/(tabs)/_layout.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/_layout.tsx))
- **Strengths:** Clean 5-tab structure (`Home`, `Calendar`, `Designs`, `Members`, `More`), no nested drawers or secondary bottom bars, safe-area bottom inset padding (`Math.max(insets.bottom, 8)`).
- **Weaknesses:**
  - **Three Competing Top Header Styles Across the 5 Root Tabs (`ISS-03`):**
    1. `Home` & `More`: Scrolling `26px` `typography.display` title on `#F8F7FA` (`paddingHorizontal: 16`, no bottom border).
    2. `Calendar`: Fixed `<ScreenHeader showBack={false} />` on `#FFFFFF` with `21px` `typography.title` (`paddingHorizontal: 12`, `1px` `#E8E5ED` bottom border).
    3. `Designs` & `Members`: Fixed `#F8F7FA` `26px` `typography.display` title + search + dual filter rails (`paddingHorizontal: 16`, `1px` `#ECE9F2` bottom border).
  - **Missing Unread Badge & Color-Only Active Tab State (`ISS-14`):** `More` (or `Home`) renders no `tabBarBadge` when unread notifications exist, and active vs inactive tabs differ only by color (`#6541A5` vs `#77727F`) with identical `strokeWidth={2}`.

### 7.3 Home Dashboard ([`app/(tabs)/index.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/index.tsx))
- **Strengths:** Calm workspace greeting (`getTimeOfDayGreeting()`), quick-action strip (`+ Design Job`, `+ Member`, `Calendar`), tappable 2×2 metric cards, upcoming birthday preview, and active design queue preview.
- **Weaknesses:**
  - **Raw Unformatted ISO Date on Upcoming Birthdays (`ISS-06`):** Line 392 renders `{item.celebratedDateIso}` (`2026-11-26 · In 2 days`) in `#6541A5` violet instead of `formatBirthdayHeadlineDate(item)` (`26 Nov`).
  - **Ignored `recentNotifications` & Raw DB Ping Latency (`ISS-06`):** `data.recentNotifications` from `GET /api/dashboard` is completely unused; instead, `home-notifications-card` (L234–237) displays `Workspace: Connected (12ms)` (`dbHealth.latencyMs`).
  - **Home Design Queue Strips Member Context & Due Date (`ISS-15`):** Unlike `DesignsTabScreen`, `HomeScreen` design rows (L413–465) omit `job.member` avatar/name and `job.dueDate`.
  - **2×2 Metric Grid Breaks on `320dp` Screens (`ISS-15`):** `metricCard` uses `width: '48%'` inside `metricsGrid` (`gap: 12`). On a `320dp` screen (`288dp` content width), `0.48 × 288 + 0.48 × 288 + 12 = 288.48dp > 288dp`, forcing all 4 cards to stack vertically in a single column.
  - **Icon Mismatch (`ISS-15`):** `home-templates-card` (L331) uses `<CheckCircle2>` instead of `<LayoutTemplate>`.

### 7.4 Members Directory, Member Profile & Add/Edit Member Forms ([`app/(tabs)/members.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/members.tsx), [`app/members/[id]/index.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/members/%5Bid%5D/index.tsx), [`app/members/new.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/members/new.tsx), [`app/members/[id]/edit.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/members/%5Bid%5D/edit.tsx))
- **Strengths:** High-craft member cards with authenticated circular portraits (or initial fallback), birthday month/day chip, role/department metadata, debounced search (`250ms`), two-step member creation with photo upload failure recovery, and `409` duplicate member confirmation dialog.
- **Weaknesses:**
  - **Fixed `~235dp` `headerShell` Crushes List Viewport With Keyboard Open (`ISS-04`):** Pinning title + subtitle + `SearchInput` + Status `FilterChipBar` + Sort `FilterChipBar` outside `FlatList` leaves `<50dp` of visible list height when typing in `SearchInput`.
  - **Misleading Active `"Take Photo (Camera)"` Button (`ISS-07`):** Both [`MemberPhotoSection.tsx:450-460`](file:///d:/Projects/Crelune/apps/mobile/src/features/members/MemberPhotoSection.tsx#L450-L460) and [`MemberForm.tsx:591-601`](file:///d:/Projects/Crelune/apps/mobile/src/features/members/MemberForm.tsx#L591-L601) render an active primary ghost button `"Take Photo (Camera)"` even though `photoPicker.getCapabilities().canCaptureCamera` is `false`, only revealing unavailability in an error banner *after* the user taps it.
  - **`BirthdayDateSelector` 3-Column Cramped Row (`ISS-11`):** Non-wrapping horizontal row (`flex: 1.5 / 0.85 / 1.1`) clips `"September"` / `"November"` and `"Year (opt.)"` on `320dp–360dp` devices and at `1.35x+` font scaling, lacks `errorBorder` styling, and does not auto-advance from Month to Day.
  - **Manual-Only `"Load more"` Pagination (`ISS-24`):** `MembersTabScreen` (`FlatList`) lacks `onEndReached` auto-pagination, requiring a manual button tap every 25 members.
  - **Developer Security Jargon in `MemberPhotoSection` (`ISS-26`):** Displays `"Private Portrait Stored / Served securely with Bearer authentication"` instead of studio-friendly copy.
  - **Redundant Status & Over-Prominent Empty Contact Rows on Profile (`ISS-29`):** `MemberProfileScreen` duplicates `"Active member"` in both `ScreenHeader` and identity card, and renders `"No phone number"` / `"No email address"` in primary dark text (`#24212B`).

### 7.5 Monthly Birthday Calendar, Preparation Sheet & Birthday Preferences ([`app/(tabs)/calendar.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/calendar.tsx), [`src/features/calendar/MonthCalendarGrid.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/calendar/MonthCalendarGrid.tsx), [`src/features/calendar/BirthdayMemberCard.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/calendar/BirthdayMemberCard.tsx), [`src/features/calendar/PrepStatusSheet.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/calendar/PrepStatusSheet.tsx), [`app/settings/birthdays.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/settings/birthdays.tsx))
- **Strengths:** Explicit leap-day handling (`Feb 29 -> Celebrated Feb 28` amber badge on non-leap years), month-boundary day selection (`onSelectDay`), one-tap `"Create Birthday Flyer"` pre-filling `NewDesignJobScreen`, and robust `BirthdayPreferencesScreen` (`leadDays`, `sendTimeUtc`, `timezone`, unsaved-changes guard).
- **Weaknesses:**
  - **Extreme Above-the-Fold Scroll Depth (`~630dp–685dp`) Before First Upcoming Birthday Card (`ISS-05`):** Users opening `Calendar` see zero upcoming birthday cards on screen without scrolling past `ScreenHeader` + `quickActionsRow` + `MonthCalendarGrid` (`~420dp–475dp`) + `SectionHeader` + 2 `FilterChipBar` rows.
  - **`BirthdayMemberCard` Vertical Bloat (`~230dp–260dp` Per Card) (`ISS-19`):** Stacks 4 internal rows including a nested bordered `designPill` box and two `48dp` buttons (`Update Prep`, `Create Flyer`), allowing only ~2 cards per screen scroll.
  - **`PrepStatusSheet` Android Soft Keyboard Overlap (`ISS-09`):** `KeyboardAvoidingView` uses `behavior={Platform.OS === 'ios' ? 'padding' : undefined}` inside a `statusBarTranslucent` `Modal`, so focusing `prep-notes-input` on Android covers the notes field and `Save Status` button.
  - **Fragile `paddingTop: 22` Alignment Hack in `BirthdayPreferencesScreen` (`ISS-27`):** `addLeadButtonWrap` (`app/settings/birthdays.tsx:812-819`) uses a hardcoded `paddingTop: 22` offset that misaligns under font scaling.

### 7.6 Designs Queue, New/Edit Design Job, Design Detail & Templates Catalog ([`app/(tabs)/designs.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/designs.tsx), [`app/designs/new.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/designs/new.tsx), [`app/designs/[id]/index.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/designs/%5Bid%5D/index.tsx), [`app/designs/[id]/edit.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/designs/%5Bid%5D/edit.tsx), [`app/templates/index.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/templates/index.tsx))
- **Strengths:** Strict adherence to `EXPORTED !== PUBLISHED` safety rules, authenticated deliverable previews with fullscreen zoom modal (`DesignExportsSection`), member selector modal with search, and deep-link pre-population from Member Profile and Birthday Calendar.
- **Weaknesses:**
  - **P0 Missing Registered Template Picker (`templateId` / `templateVersionId`) in `DesignJobForm` & Passive Template Catalog Cards (`ISS-01`):** Users cannot select a registered studio template when creating or editing a design job on mobile, nor can they tap `"Use Template"` from `TemplatesCatalogScreen`.
  - **Exported Artwork & `"Approve for Publish"` Buried `~750dp` Below Metadata & Status Transition Controls (`ISS-02`):** On `DesignJobDetailScreen`, `overviewCard` (18 metadata fields + 3 nested boxes) and `DesignTransitionSection` (including `"Mark Published"`) sit above `DesignExportsSection`.
  - **13-Field Monolithic `DesignJobForm` (`~1,850dp` Tall) With 7-Pill Category Wall & No Preset Chips (`ISS-12`):** Category chips wrap across 4–5 rows (`~220dp`), priority chips wrap unevenly, and `Target Platform` / `Dimensions` require manual typing without quick studio presets (`1080×1350`, `1080×1920`, `WhatsApp Status`, `Instagram`).
  - **"Badge Confetti" & Priority/Status Tone Collisions on Design Cards (`ISS-13`):** Every card renders two bordered pills (`Priority` + `Status`); `NORMAL` priority (`info` blue) collides with `EXPORTED` (`info` blue); `HIGH` priority (`warning` amber) collides with `PENDING` / `AWAITING_REVIEW` (`warning` amber); and `getCreativeDispatchStatusMeta('EXPORTED')` ([`status-tones.ts:152-153`](file:///d:/Projects/Crelune/apps/mobile/src/theme/status-tones.ts#L152-L153)) erroneously returns `tone: 'success'` (green).
  - **Cropped Portrait Template Previews (`height={176}`, `contentFit="cover"`) & Lavender `#F2EDFA` Rectangular Letterboxing (`ISS-18`):** `TemplatesCatalogScreen` crops ~55% of portrait `4:5` / `9:16` flyers in a landscape `16:9` box, while `AuthenticatedImage` surrounds rectangular artwork in primary lavender `#F2EDFA` instead of neutral studio gray.
  - **Always-Open Transition Note Input & Stacked Full-Width Buttons (`ISS-23`):** `DesignTransitionSection` renders an always-expanded multiline `TextInput` and up to 4 full-width `48dp` buttons (including solid-red `"Cancel Job"`).

### 7.7 More Hub, Notifications Inbox, Notification Settings, Registered Devices & About/Help ([`app/(tabs)/more.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/more.tsx), [`app/notifications.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/notifications.tsx), [`app/settings/notifications.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/settings/notifications.tsx), [`app/settings/devices.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/settings/devices.tsx), [`app/settings/about.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/settings/about.tsx))
- **Strengths:** Clean `More` hub with unread badge pill, optimistic mark-read / mark-all-read in `NotificationsInboxScreen`, thorough `RegisteredDevicesScreen` with current-device detection (`This Device`) and self-revoke session cleanup, and truthful push capability reporting.
- **Weaknesses:**
  - **`NotificationPreferencesScreen` Buries Account Switches Below a `~340dp` Engineering Release-Notes Warning Block (`ISS-08`):** Leads with a yellow warning banner + `"Delivery Readiness"` card full of infrastructure jargon (`PostgreSQL`, `expo-notifications`, `PushDelivery worker`, `FCM v1`, `APNs (.p8)`) above the user's preference switches.
  - **`ConfirmDialog` Fails to Avoid Soft Keyboard on Android (`ISS-09`):** When revoking a device in `RegisteredDevicesScreen`, focusing `"Revocation reason"` in `ConfirmDialog` on Android leaves the input covered by the keyboard.
  - **Over-Chromed 7-Layer Unread Notification Cards & Off-Screen Transient Feedback Banner (`ISS-20`):** Every unread notification card in `app/notifications.tsx` renders an uppercase category label, timestamp, `"Unread"` `StatusChip`, bold title, body, `"Tap to open..."` hint, and a bordered `"Mark read"` button (`~210dp` per card), while transient feedback banners inside `ListHeaderComponent` scroll off-screen.
  - **`RoadmapNoticeCard` Looks Identical to Active Interactive Menu Cards (`ISS-28`):** Uses the same `#F2EDFA`/`#6541A5` icon badge and `#FBFBFC` fill as active rows.

---

## 8. User-Persona Journey Reviews

### 8.1 User A — Church Media Administrator
> **Goal:** Open the app, check upcoming birthdays, review member status, inspect design progress, and verify notifications.

- **What works well:**
  - Opening `Home` immediately surfaces the 4 core operational counts (`Active Members`, `Birthdays (30d)`, `Open Designs`, `Active Templates`), the next 5 upcoming birthdays, and the top 5 active design jobs.
  - Tapping a birthday row or design row navigates directly to the member profile or design job detail.
  - `NotificationsInboxScreen` supports one-tap deep linking to the target member or design job while automatically marking the notification read.
- **What feels confusing:**
  - On `Home`, the `Notifications` metric card subtitle says `Workspace: Connected (12ms)` instead of showing the latest notification summary, and upcoming birthday dates render as raw ISO strings (`2026-11-26 · In 2 days`).
  - There is no unread badge dot or count on the bottom tab bar (`More` or `Home`), so if the administrator switches to `Calendar` or `Designs`, unread notifications are invisible until returning to `Home` or `More`.
- **What takes too many steps:**
  - Switching to the `Calendar` tab to check who needs birthday preparation this week requires scrolling **`~630dp–685dp` past the full month grid and two filter bars** before seeing the first upcoming birthday card.
  - Browsing more than 25 members in `Members` requires manually tapping `"Load more (25 of N)"` at the bottom of each page instead of smooth auto-pagination.
- **What feels visually uncomfortable:**
  - Switching across `Home` -> `Calendar` -> `Designs` shifts the top header background (`#F8F7FA` -> `#FFFFFF` -> `#F8F7FA`), title font size (`26px` -> `21px` -> `26px`), and horizontal padding (`16dp` -> `12dp` -> `16dp`).
- **What could be improved:**
  - Format Home birthday dates (`26 Nov`), show the latest notification headline in the Home Notifications card, add an unread badge to the bottom tab bar, and add a compact/collapsible month grid mode on `Calendar`.

### 8.2 User B — Graphic Designer
> **Goal:** Review assigned/active design jobs, inspect design details and templates, preview exported deliverables, and approve or update status.

- **What works well:**
  - `DesignExportsSection` clearly distinguishes `EXPORTED` (Affinity deliverable rendered) from `PUBLISHED` (final distribution complete) and provides a clean fullscreen dark-canvas (`rgba(18, 16, 24, 0.94)`) zoom modal for inspecting exported artwork.
  - Pinned template version drift (`Update Available` vs `Pinned Version Current`) is surfaced clearly on `DesignJobDetailScreen`.
- **What feels confusing:**
  - **Cannot bind a registered template on mobile (`ISS-01`):** After inspecting templates in `Templates Catalog`, the designer taps `+ New` (or `Edit`) on a design job and finds **no Template Picker** — only a free-text `"Preferred Template Note"` input. Meanwhile, cards in `Templates Catalog` are completely non-interactive (`0` tap actions).
  - On `DesignsTabScreen`, `NORMAL` priority jobs have a blue pill (`info`) that looks identical in color to the `EXPORTED` workflow status pill (`info`), and `getCreativeDispatchStatusMeta('EXPORTED')` uses green (`success`).
- **What takes too many steps:**
  - When a design job reaches `AWAITING_REVIEW` or `EXPORTED`, opening `DesignJobDetailScreen` requires scrolling past **18 metadata rows, 3 brief note blocks, an always-open transition note input, and up to 4 full-width status transition buttons (`~750dp`)** just to see the exported artwork preview and tap `"Approve for Publish"`.
- **What feels visually uncomfortable:**
  - In `Templates Catalog`, portrait birthday flyer templates (`1080×1350` or `1080×1920`) are force-cropped into a `176dp`-tall landscape box (`contentFit="cover"`), cutting off the top and bottom 55% of the flyer layout.
  - In `DesignExportsSection`, rectangular artwork thumbnails (`contentFit="contain"`) are letterboxed inside a tinted lavender `#F2EDFA` box (`AuthenticatedImage`), clashing with the artwork's actual colors.
- **What could be improved:**
  - Add a registered Template Picker (`templateId`) to `DesignJobForm` + `"Use Template"` CTA on `Templates Catalog`, elevate `DesignExportsSection` directly below a compact Hero card on `DesignJobDetailScreen` whenever exports exist, use neutral `#F3F2F6` behind rectangular artwork, and quiet-render `NORMAL`/`LOW` priority badges.

### 8.3 User C — Church Media Team Member
> **Goal:** Add or update a member, upload a member photo, check a birthday, and create a birthday design request.

- **What works well:**
  - From either `MemberProfileScreen` (`"+ Birthday Flyer"`) or `CalendarTabScreen` (`"Create Flyer"`), one tap opens `NewDesignJobScreen` with the member, category (`BIRTHDAY`), title (`"<Name> — Birthday Flyer"`), and due date automatically pre-filled.
  - If a member creation succeeds on the server but the photo upload fails mid-flight, `NewMemberScreen` preserves the newly created member ID and switches to `"Retry Photo Upload"` / `"Skip Photo & Open Profile"` without creating duplicate members.
- **What feels confusing:**
  - On both `Add Member` and `Member Profile`, `"Take Photo (Camera)"` looks like an active, enabled primary violet button. Tapping it immediately fails with a red error banner saying camera capture is unavailable in the Stage 6.2 native runtime.
- **What takes too many steps:**
  - Selecting a member's birthday in `BirthdayDateSelector` requires opening the Month modal, selecting a month, closing, manually tapping the Day button, selecting a day, and then typing in the cramped Year box.
  - Creating a custom design request in `DesignJobForm` requires scrolling through a `~1,850dp` form with 7 multi-row category pills and manually typing common studio values like `"WhatsApp Status"` or `"1080x1350"`.
- **What feels visually uncomfortable:**
  - On a `360dp` Android phone, searching for a member in `Members` opens the soft keyboard under a `~235dp` fixed header, leaving almost no visible room to see the filtered member cards while typing.
  - In `BirthdayDateSelector`, longer month names (`"September"`, `"November"`) and `"Year (opt.)"` truncate inside the narrow 3-column horizontal row.
- **What could be improved:**
  - Disable/mute `"Take Photo (Camera)"` upfront via `photoPicker.getCapabilities()`, redesign `BirthdayDateSelector` into a roomy layout with Month -> Day auto-advance, add quick-preset chips for `Target Platform` and `Dimensions` in `DesignJobForm`, and allow filter bars in `Members` / `Designs` to scroll with the list when searching.

---

## 9. Accessibility and Responsive Review

### 9.1 Screen-Width Responsiveness (`320dp`, `360dp`, `412dp+`)

| Viewport Class | Observed Layout Behaviour & Issues |
|---|---|
| **Compact (`320dp × 568dp`)** | 1. **Home 2×2 Metrics Grid Collapse (`ISS-15`):** `width: '48%'` + `gap: 12` inside `288dp` content width equals `288.48dp`, causing all 4 metric cards to wrap into a single 1-column stack.<br>2. **`BirthdayDateSelector` Severe Clipping (`ISS-11`):** Inner column widths shrink to `~60dp` (Month), `~38dp` (Day), and `~52dp` (Year), clipping month names and `"Year (opt.)"`.<br>3. **`ScreenHeader` Title Compression (`ISS-22`):** On `MemberProfileScreen` (`rightAction` = `"Edit"` + `"+ Birthday Flyer"` = `~164dp`), the `21px` bold title has only `~80dp` before truncating (`"Pastor Em..."`). |
| **Standard Small Android (`360dp × 640dp`)** | 1. **Keyboard + Fixed Header Crush (`ISS-04`):** `Members` (`~235dp` fixed header), `Designs` (`~235dp` fixed header), and `Templates` (`~292dp` fixed header) leave only `20dp–50dp` for `FlatList` when the `~280dp` soft keyboard opens.<br>2. **`BirthdayDateSelector` Truncation (`ISS-11`):** `"September"` (`~82dp` at `15px` + chevron) truncates inside `~78dp` inner width.<br>3. **`Calendar` Above-the-Fold Overflow (`ISS-05`):** The `~630dp–685dp` header + action + month grid + dual filter stack exceeds the entire `640dp` screen height before the first birthday card. |
| **Standard / Large (`390dp–412dp+`)** | Layouts breathe comfortably; `MonthCalendarGrid` cells (`~49dp × 48dp`) and 2-column action rows align cleanly. |

### 9.2 Font Scaling (`1.0x`, `1.35x`, `1.5x`, `2.0x`)
- **Positive Foundation:** Zero components hardcode `allowFontScaling={false}`. Buttons and chips use `minHeight` (`48dp`, `38dp`, `24dp`) rather than fixed `height`, allowing vertical growth.
- **Font-Scaling Breakpoints Identified:**
  1. [`ListRow.tsx:35`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/ListRow.tsx#L35) hardcodes `numberOfLines={1}` on `title` (`ISS-25`), truncating email addresses on `MemberProfileScreen` and setting titles on `MoreScreen` at `1.35x+`.
  2. [`ScreenHeader.tsx:66-70`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/ScreenHeader.tsx#L66-L70) hardcodes `numberOfLines={1}` on both `title` and `subtitle` (`ISS-22`), clipping helper subtitles at `1.35x`.
  3. [`BirthdayDateSelector.tsx:140`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/BirthdayDateSelector.tsx#L140) omits `numberOfLines={1}` on `"Day"`, wrapping `"Day"` onto two lines at `1.5x` inside the narrow middle column (`ISS-11`).
  4. [`app/settings/birthdays.tsx:812-819`](file:///d:/Projects/Crelune/apps/mobile/app/settings/birthdays.tsx#L812-L819) uses a static `paddingTop: 22` offset (`ISS-27`) that misaligns when the adjacent label scales to `1.35x+`.

### 9.3 Touch Target Audit (`48×48dp` Minimum Standard)
- **Passing (`>= 48×48dp`):** `AppButton` (`md: 48dp`, `lg: 52dp`, `sm: 40dp` + `hitSlop: 4` = `48dp`), `ScreenHeader` back button (`44dp` + `hitSlop: 6` = `56dp`), `SearchInput` clear button (`36dp` + `hitSlop: 8` = `52dp`), `ListRow` (`minHeight: 56dp`), `MonthCalendarGrid` day cells (`minHeight: 48dp`).
- **Sub-48dp Touch Targets Identified (`ISS-16`, `ISS-22`):**
  1. [`SectionHeader.tsx:25-34`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/SectionHeader.tsx#L25-L34): Action link (`"View all"`, `"Manage"`) has `17dp` line height + `hitSlop: 10` = **`37dp` effective vertical tap target** (`11dp` short of `48dp`).
  2. [`StatusBanner.tsx:98-110`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/StatusBanner.tsx#L98-L110): Inline `actionLabel` button (`"Retry"`) has `minHeight: 34` + `hitSlop: 4` = **`42dp` effective vertical tap target** (`6dp` short of `48dp`).
  3. [`FilterChipBar.tsx:78,108-114`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/FilterChipBar.tsx#L78): Chips have `minHeight: 38` + `hitSlop: 6` (`50dp` isolated), but when two `FilterChipBar` rails stack with `marginTop: 8` (`Designs`, `Members`, `Calendar`), the `6dp` vertical `hitSlop` zones overlap, reducing the effective non-overlapping target to **`42dp`**.

### 9.4 Screen Reader Semantics, Focus Order & Reduced Motion
- **Screen Reader Semantics:** Thorough `accessibilityRole`, `accessibilityLabel`, `accessibilityHint`, `accessibilityState={{ disabled, busy, selected }}`, and `accessibilityLiveRegion="polite"` coverage across all custom controls (`Switch`, `FilterChipBar`, `MonthCalendarGrid`, `FormField`, `StatusBanner`, `OfflineBanner`).
- **Reduced Motion (`ISS-17`):** [`SkeletonBlock.tsx:31-67`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/SkeletonBlock.tsx#L31-L67) checks `AccessibilityInfo.isReduceMotionEnabled()`, but runs an independent async query inside every `SkeletonBlock` instance (`12` separate async bridge calls per `ListSkeleton`) rather than caching at module/hook level.

---

## 10. Scoring Table

| Category | Score (1–10) | Evidence-Based Explanation |
|---|---|---|
| **Overall visual identity** | **6.8 / 10** | Respects the canonical violet/warm-alabaster palette and avoids flashy AI gradients/glassmorphism, but uniform flat `#FFFFFF` `SurfaceCard` boxes, overused `#6541A5` decorative icon squares, zero use of `#A99AD1` lavender, and inflated `10–12dp` radii make it feel closer to a clean admin utility than an editorial studio platform. |
| **Typography** | **7.0 / 10** | Strong `tabular-nums` discipline on counters and dates, but `'700'` bold headings (vs spec `'600'`), `cardTitle` (`15px`) == `body` (`15px`) size collision, missing `typography.tag`, and raw ISO date `2026-11-26` on Home hold back editorial refinement. |
| **Color usage** | **6.5 / 10** | `#6541A5` is overused on static metadata and every icon badge; `#A99AD1` (`colors.lavender`) is unused (`0` references); `#9B96A4` (`colors.text.muted`) fails WCAG AA (`2.57:1–2.86:1`) on interactive picker triggers; `NORMAL` priority blue collides with `EXPORTED` blue; `getCreativeDispatchStatusMeta('EXPORTED')` erroneously uses green (`success`). |
| **Layout and spacing** | **6.2 / 10** | Fixed top filter headers in `Members` (`~235dp`), `Designs` (`~235dp`), and `Templates` (`~292dp`) crush the scroll viewport; `Calendar` pushes upcoming birthdays `~630dp–685dp` below the fold; `DesignJobDetailScreen` buries exported artwork `~750dp` below metadata and transition buttons. |
| **Component consistency** | **7.2 / 10** | Well-structured shared UI kit (`21` primitives), but top headers split across 3 incompatible styles on the 5 tabs, `SearchInput`/`LoginScreen` lack focus states, `FilterChipBar` clips horizontally at `16dp`, and `AuthenticatedImage` uses lavender `#F2EDFA` behind rectangular exports. |
| **Navigation** | **7.8 / 10** | `AuthNavigationGate`, `useSafeBack`, `useUnsavedChangesGuard`, and deep-link sanitization are rock-solid; loses points for 3 competing tab header styles, missing unread badge on the bottom tab bar, and color-only active tab indicators. |
| **Forms and interactions** | **6.8 / 10** | Strong Zod validation, `409` duplicate confirmation dialog, two-step member+photo recovery, and input preservation on error; loses points for misleading active `"Take Photo (Camera)"` button, 13-field uncompressed `DesignJobForm`, missing Android keyboard avoidance in `ConfirmDialog`/`PrepStatusSheet`, and cramped 3-column `BirthdayDateSelector`. |
| **Creative workflow UX** | **6.0 / 10** | Strong `EXPORTED !== PUBLISHED` safety and fullscreen export zoom modal, but missing registered Template Picker (`templateId`) in `DesignJobForm` (`ISS-01`), passive template cards, cropped portrait template thumbnails (`contentFit="cover"`), and buried export deliverables prevent it from feeling like a creative production studio. |
| **Accessibility** | **7.4 / 10** | Comprehensive screen-reader labels/roles/live regions, `>=48dp` primary targets, `allowFontScaling` preserved, and reduced-motion support; loses points for `#9B96A4` contrast failures (`2.57:1–2.86:1`), `37dp–42dp` targets on `SectionHeader`/`StatusBanner` actions, and single-line truncation at `1.35x+` font scale. |
| **Small-screen responsiveness** | **6.4 / 10** | Safe-area top/bottom coordination works well, but on `320dp–360dp` screens `BirthdayDateSelector` clips month/year text, Home's `48% + 12dp` metric grid collapses to 1 column on `320dp`, pinned `235dp–292dp` headers leave `<50dp` for lists when the keyboard opens, and Android modals lack keyboard avoidance. |
| **Composite Average** | **6.81 / 10** | **Verdict: Ready for Polish** — Functional architecture is complete; targeted visual & UX polish sprint required before building the next standalone APK. |

---

## 11. Prioritized Issue Register (`P0` – `P3`)

Every issue below includes all 8 required audit fields. Because no live Stage 6.3–6.7 emulator/device rendering was available in this environment (Section 5), every issue is truthfully marked **`Inferred from source code & StyleSheet geometry`**.

---

### `P0` — Critical Workflow & Contract Issues (1 Issue)

#### `ISS-01` — Missing Registered Template Picker (`templateId` / `templateVersionId`) in Mobile Design Creation & Editing, and Passive Template Catalog Cards
- **Priority:** `P0`
- **Screen Name:** `New Design Job`, `Edit Design Job`, and `Templates Catalog`
- **Exact Component or Location:**
  - [`apps/mobile/src/features/designs/DesignJobForm.tsx:602-612`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/DesignJobForm.tsx#L602-L612)
  - [`apps/mobile/src/features/designs/design-helpers.ts:36-50, 100-157, 243-257, 296-364`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/design-helpers.ts#L36-L50)
  - [`apps/mobile/app/templates/index.tsx:101-178`](file:///d:/Projects/Crelune/apps/mobile/app/templates/index.tsx#L101-L178)
- **Problem Observed:** `@crelune/shared` (`createDesignJobSchema` in [`packages/shared/src/designs/schemas.ts:119-120`](file:///d:/Projects/Crelune/packages/shared/src/designs/schemas.ts#L119-L120) and `updateDesignJobSchema` L201–202) and `mobileApiClient.fetchTemplates()` ([`apps/mobile/src/api/client.ts:756-770`](file:///d:/Projects/Crelune/apps/mobile/src/api/client.ts#L756-L770)) support binding a registered `templateId` and `templateVersionId` to a design job, and `DesignJobDetailScreen` ([`app/designs/[id]/index.tsx:423-464`](file:///d:/Projects/Crelune/apps/mobile/app/designs/%5Bid%5D/index.tsx#L423-L464)) renders the pinned template binding. However, `DesignJobFormValues` omits `templateId` and `templateVersionId` completely (exposing only a free-text `preferredTemplateNote` `TextInput`), and template cards in `app/templates/index.tsx` have zero interactive actions (`"Use Template"` is absent).
- **Why It Matters:** Breaks the core creative operations loop between **Templates** and **Designs** on mobile. Users can browse registered studio templates on mobile, but cannot select one when creating or editing a design job.
- **Recommended Correction:**
  1. Add `templateId: string | null` (and optional `templateVersionId: string | null`) to `DesignJobFormValues`, `createInitialFormValuesFromParams` (supporting `?templateId=` route param), `createFormValuesFromJob`, `buildCreateDesignPayload`, and `buildUpdateDesignPayload`.
  2. Add a **Registered Template Picker** modal in `DesignJobForm.tsx` (querying active templates via `mobileApiClient.fetchTemplates({ status: 'ACTIVE', limit: 50 })`, pre-filtered or sorted by the selected `category`) with a clear option to leave unbound (`"No registered template — use custom note"`).
  3. Add a `"Use Template"` action on active template cards in `app/templates/index.tsx` that navigates to `router.push({ pathname: '/designs/new', params: { templateId: item.id, category: item.category } })`.
- **Source-File Evidence:** [`DesignJobForm.tsx:602-612`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/DesignJobForm.tsx#L602-L612), [`design-helpers.ts:36-50`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/design-helpers.ts#L36-L50), [`app/templates/index.tsx:101-178`](file:///d:/Projects/Crelune/apps/mobile/app/templates/index.tsx#L101-L178), [`packages/shared/src/designs/schemas.ts:119-120`](file:///d:/Projects/Crelune/packages/shared/src/designs/schemas.ts#L119-L120).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

---

### `P1` — Major Usability, Hierarchy, Accessibility & Viewport Issues (12 Issues)

#### `ISS-02` — Exported Artwork Deliverables & `"Approve for Publish"` Controls Buried `~750dp` Below Metadata and Status Transition Forms on Design Detail
- **Priority:** `P1`
- **Screen Name:** `Design Job Detail`
- **Exact Component or Location:**
  - [`apps/mobile/app/designs/[id]/index.tsx:281-530`](file:///d:/Projects/Crelune/apps/mobile/app/designs/%5Bid%5D/index.tsx#L281-L530)
  - [`apps/mobile/src/features/designs/DesignTransitionSection.tsx:90-190`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/DesignTransitionSection.tsx#L90-L190)
  - [`apps/mobile/src/features/designs/DesignExportsSection.tsx:174-415`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/DesignExportsSection.tsx#L174-L415)
- **Problem Observed:** `DesignJobDetailScreen` always renders the monolithic `overviewCard` (status chips, title, 5 timestamps, linked member row, 4 specification rows, pinned template box, and 3 multi-line brief blocks = `~450dp–550dp`) followed by `DesignTransitionSection` (stage chip, info banner saying *"Inspect your exported deliverables below..."*, always-open multiline note input, and up to 4 full-width transition buttons including `"Mark Published"` = `~250dp–320dp`) **above** `DesignExportsSection`.
- **Why It Matters:** When a design job is in `AWAITING_REVIEW`, `APPROVED`, `EXPORTED`, or `PUBLISHED`, the actual artwork preview and `"Approve for Publish"` button are pushed `~750dp` below the fold, and `"Mark Published"` appears above the exported artwork the user is instructed to review first.
- **Recommended Correction:** Split `overviewCard` into (1) a compact top **Hero Summary Card** (status, title, linked member, due date, category/platform) and (2) a lower **Creative Brief & Technical Metadata Card**. Render `DesignExportsSection` **immediately below the Hero Summary Card** whenever `preparation?.exports?.length > 0` or `job.status` is `AWAITING_REVIEW`, `APPROVED`, `EXPORTED`, or `PUBLISHED`.
- **Source-File Evidence:** [`app/designs/[id]/index.tsx:281-530`](file:///d:/Projects/Crelune/apps/mobile/app/designs/%5Bid%5D/index.tsx#L281-L530).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-03` — Three Competing Top-Level Header Architectures Across the 5 Primary Tabs
- **Priority:** `P1`
- **Screen Name:** `Home`, `Calendar`, `Designs`, `Members`, `More`
- **Exact Component or Location:**
  - [`apps/mobile/app/(tabs)/index.tsx:134-147`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/index.tsx#L134-L147)
  - [`apps/mobile/app/(tabs)/calendar.tsx:337-342`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/calendar.tsx#L337-L342) ([`ScreenHeader.tsx:30-104`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/ScreenHeader.tsx#L30-L104))
  - [`apps/mobile/app/(tabs)/designs.tsx:324-387`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/designs.tsx#L324-L387)
  - [`apps/mobile/app/(tabs)/members.tsx:365-417`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/members.tsx#L365-L417)
  - [`apps/mobile/app/(tabs)/more.tsx:79-86`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/more.tsx#L79-L86)
- **Problem Observed:** The 5 bottom tabs use 3 visually distinct top header patterns: (1) `Home` & `More` use scrolling `26px` `typography.display` titles on `#F8F7FA` (`paddingHorizontal: 16`, no border); (2) `Calendar` uses `<ScreenHeader showBack={false} />` on `#FFFFFF` with a `21px` `typography.title` (`paddingHorizontal: 12`, `1px` `#E8E5ED` border); (3) `Designs` & `Members` use fixed `#F8F7FA` `26px` `typography.display` headers with `1px` `#ECE9F2` borders.
- **Why It Matters:** Switching tabs causes the top bar color (`#F8F7FA` vs `#FFFFFF`), title scale (`26px` vs `21px`), horizontal margin (`16dp` vs `12dp`), and scroll behavior to jump inconsistently.
- **Recommended Correction:** Standardize all 5 root tabs on a unified top-level tab header layout (`paddingHorizontal: spacing.lg`, consistent title scale and background surface) and reserve `ScreenHeader` strictly for pushed stack screens (`showBack={true}`).
- **Source-File Evidence:** [`app/(tabs)/calendar.tsx:337-342`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/calendar.tsx#L337-L342), [`app/(tabs)/designs.tsx:324-354`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/designs.tsx#L324-L354), [`app/(tabs)/index.tsx:134-147`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/index.tsx#L134-L147).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-04` — Permanent Fixed `headerShell` / `headerBlock` in `Members` (`~235dp`), `Designs` (`~235dp`), and `Templates` (`~292dp`) Crushes List Viewport When Soft Keyboard Opens
- **Priority:** `P1`
- **Screen Name:** `Members Directory`, `Designs Queue`, `Templates Catalog`
- **Exact Component or Location:**
  - [`apps/mobile/app/(tabs)/members.tsx:365-417, 514-547`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/members.tsx#L365-L417)
  - [`apps/mobile/app/(tabs)/designs.tsx:324-387, 487-495`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/designs.tsx#L324-L387)
  - [`apps/mobile/app/templates/index.tsx:189-223`](file:///d:/Projects/Crelune/apps/mobile/app/templates/index.tsx#L189-L223)
- **Problem Observed:** `Members` and `Designs` pin Title + Subtitle + `SearchInput` (`48dp`) + two stacked `FilterChipBar` rows (`88dp`) permanently outside `FlatList` (`~235dp`). `Templates` pins `ScreenHeader` (`56dp`) + a 4-line `desktopNoticeBanner` (`~80dp`) + `SearchInput` (`48dp`) + two `FilterChipBar` rows (`88dp`) outside `FlatList` (`~292dp`). When the user focuses `SearchInput` on a `360dp × 640dp` phone and the `~280dp` soft keyboard opens, only **`20dp–50dp` of the `FlatList`** remains visible (`< 1` card).
- **Why It Matters:** Users cannot see live search results while typing in `Members`, `Designs`, or `Templates`.
- **Recommended Correction:** Keep only the compact header + `SearchInput` pinned (or collapse filter rails while `SearchInput` is focused), move secondary filter rails and `Templates`'s `desktopNoticeBanner` into `FlatList`'s `ListHeaderComponent` so they scroll naturally with content, and combine `Members`'s 3 status pills + 3 sort pills into a single compact row.
- **Source-File Evidence:** [`app/(tabs)/members.tsx:365-417`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/members.tsx#L365-L417), [`app/(tabs)/designs.tsx:324-387`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/designs.tsx#L324-L387), [`app/templates/index.tsx:189-223`](file:///d:/Projects/Crelune/apps/mobile/app/templates/index.tsx#L189-L223).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-05` — Calendar Tab Extreme Vertical Scroll Depth (`~630dp–685dp`) Before First Upcoming Birthday Card
- **Priority:** `P1`
- **Screen Name:** `Calendar`
- **Exact Component or Location:**
  - [`apps/mobile/app/(tabs)/calendar.tsx:337-543`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/calendar.tsx#L337-L543)
  - [`apps/mobile/src/features/calendar/MonthCalendarGrid.tsx:78-266`](file:///d:/Projects/Crelune/apps/mobile/src/features/calendar/MonthCalendarGrid.tsx#L78-L266)
- **Problem Observed:** Above the first `BirthdayMemberCard`, `CalendarTabScreen` stacks `ScreenHeader` (`56dp`) + `quickActionsRow` (`48dp` full-height buttons for `Reminder Preferences` and `Sync Reminders`) + `MonthCalendarGrid` (`~420dp–475dp`, containing separate `navRow`, `metaBar`, `weekdayRow`, 5–6 week rows × `48dp`, and `legendRow`) + `SectionHeader` (`22dp`) + Scope `FilterChipBar` (`44dp`) + Prep `FilterChipBar` (`44dp`). Zero upcoming birthday cards are visible above the fold on any phone screen.
- **Why It Matters:** Inverts the mobile birthday operations hierarchy where upcoming birthdays and preparation status should be immediately scannable.
- **Recommended Correction:**
  1. Move `Reminder Preferences` (settings gear icon) and `Sync Reminders` (refresh icon/compact action) into the top header right action area (saving `~64dp`).
  2. Merge `MonthCalendarGrid`'s `metaBar` (`"N birthdays in Month"` + `"Today"` chip + `"Clear day"` chip) into `navRow` / `legendRow` (saving `~56dp`).
  3. Add a compact/collapsible mode toggle on the month grid (`"Hide Grid"` / `"Compact Week & Upcoming"`) so users can view upcoming birthday cards immediately above the fold.
- **Source-File Evidence:** [`app/(tabs)/calendar.tsx:337-543`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/calendar.tsx#L337-L543), [`MonthCalendarGrid.tsx:78-266`](file:///d:/Projects/Crelune/apps/mobile/src/features/calendar/MonthCalendarGrid.tsx#L78-L266).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-06` — Raw Unformatted ISO Date (`2026-11-26`) and Unused `recentNotifications` + Raw DB Latency (`12ms`) on Home Dashboard
- **Priority:** `P1`
- **Screen Name:** `Home`
- **Exact Component or Location:** [`apps/mobile/app/(tabs)/index.tsx:207-243, 363, 391-398`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/index.tsx#L207-L243)
- **Problem Observed:**
  1. Line 392 renders raw `{item.celebratedDateIso}` (`2026-11-26 · In 2 days`) in `#6541A5` primary violet instead of formatting the date via `formatBirthdayHeadlineDate(item)` (`26 Nov`).
  2. `GET /api/dashboard` returns `recentNotifications` ([`apps/mobile/src/api/schemas.ts:613`](file:///d:/Projects/Crelune/apps/mobile/src/api/schemas.ts#L613)), which `HomeScreen` completely ignores. Instead, `home-notifications-card` (L234–237) renders `Workspace: Connected (12ms)` (`dbHealth.latencyMs`) as the subtitle of the Notifications card.
- **Why It Matters:** Raw ISO dates and database millisecond ping telemetry on the flagship Home screen feel like engineering debug output rather than an editorial creative studio briefing.
- **Recommended Correction:** Format upcoming birthday dates with `formatBirthdayHeadlineDate(item)` (or `Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })`), display the latest unread notification title (or `"All caught up"` when empty) inside `home-notifications-card`, and keep database latency confined to `About & Help`.
- **Source-File Evidence:** [`app/(tabs)/index.tsx:234-237, 391-398`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/index.tsx#L234-L237).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-07` — Misleading Enabled `"Take Photo (Camera)"` Button Only Reveals Unavailability After Tapping
- **Priority:** `P1`
- **Screen Name:** `Member Profile` and `Add Member`
- **Exact Component or Location:**
  - [`apps/mobile/src/features/members/MemberPhotoSection.tsx:109-126, 450-460`](file:///d:/Projects/Crelune/apps/mobile/src/features/members/MemberPhotoSection.tsx#L109-L126)
  - [`apps/mobile/src/features/members/MemberForm.tsx:233-245, 591-601`](file:///d:/Projects/Crelune/apps/mobile/src/features/members/MemberForm.tsx#L233-L245)
  - [`apps/mobile/src/media/photo-picker.ts:168-175`](file:///d:/Projects/Crelune/apps/mobile/src/media/photo-picker.ts#L168-L175)
- **Problem Observed:** `photoPicker.getCapabilities()` synchronously returns `{ canPickLibrary: true, canCaptureCamera: false, reason: CAMERA_UNAVAILABLE_MESSAGE }`. However, both `MemberPhotoSection` and `MemberForm` ignore `getCapabilities()` and render an active primary ghost button (`"Take Photo (Camera)"`) that fails on every tap with an error banner.
- **Why It Matters:** Presents a false interactive affordance that guarantees an error state on tap.
- **Recommended Correction:** Read `photoPicker.getCapabilities()` on render. When `!capabilities.canCaptureCamera`, render the camera option in a disabled/muted state (or replace it with a calm inline capability caption beneath `"Choose from Library"`).
- **Source-File Evidence:** [`MemberPhotoSection.tsx:450-460`](file:///d:/Projects/Crelune/apps/mobile/src/features/members/MemberPhotoSection.tsx#L450-L460), [`MemberForm.tsx:591-601`](file:///d:/Projects/Crelune/apps/mobile/src/features/members/MemberForm.tsx#L591-L601), [`photo-picker.ts:168-175`](file:///d:/Projects/Crelune/apps/mobile/src/media/photo-picker.ts#L168-L175).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-08` — `NotificationPreferencesScreen` Leads With a `~340dp` Developer-Release-Notes Warning Block Above the Preference Toggles
- **Priority:** `P1`
- **Screen Name:** `Notification Settings`
- **Exact Component or Location:**
  - [`apps/mobile/app/settings/notifications.tsx:154-207`](file:///d:/Projects/Crelune/apps/mobile/app/settings/notifications.tsx#L154-L207)
  - [`apps/mobile/src/notifications/push-adapter.ts:38-56`](file:///d:/Projects/Crelune/apps/mobile/src/notifications/push-adapter.ts#L38-L56)
- **Problem Observed:** Places a yellow `StatusBanner` (`tone="warning"`) and a `"Delivery Readiness"` card with raw technical implementation bullets (`"Account-level preferences are persisted in PostgreSQL"`, `"Native push delivery requires a rebuild with expo-notifications and a configured backend PushDelivery worker (FCM v1 / APNs)"`) at the very top of the screen above `Saved Account Preferences`, pushing the actual switches below the fold.
- **Why It Matters:** Reads like internal engineering documentation and buries the user's primary toggle controls.
- **Recommended Correction:** Move `Saved Account Preferences` (In-App Notifications switch, Email Notifications switch, Push Notifications switch, and `Save Preferences` CTA) to the top of the screen, and consolidate the push availability notice into a concise, owner-friendly `"Delivery Channels"` card below.
- **Source-File Evidence:** [`app/settings/notifications.tsx:154-207`](file:///d:/Projects/Crelune/apps/mobile/app/settings/notifications.tsx#L154-L207), [`push-adapter.ts:38-56`](file:///d:/Projects/Crelune/apps/mobile/src/notifications/push-adapter.ts#L38-L56).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-09` — `ConfirmDialog` and `PrepStatusSheet` Fail to Avoid the Soft Keyboard on Android (`behavior={undefined}`)
- **Priority:** `P1`
- **Screen Name:** `Registered Devices` (Revoke Device Modal) and `Calendar` (Birthday Preparation Sheet)
- **Exact Component or Location:**
  - [`apps/mobile/src/components/ui/ConfirmDialog.tsx:55`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/ConfirmDialog.tsx#L55)
  - [`apps/mobile/src/features/calendar/PrepStatusSheet.tsx:106`](file:///d:/Projects/Crelune/apps/mobile/src/features/calendar/PrepStatusSheet.tsx#L106)
  - [`apps/mobile/app/settings/devices.tsx:356-402`](file:///d:/Projects/Crelune/apps/mobile/app/settings/devices.tsx#L356-L402)
- **Problem Observed:** Both components render `<Modal transparent statusBarTranslucent>` containing `<KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>`. Inside an Android `statusBarTranslucent` modal, `behavior={undefined}` performs zero keyboard avoidance, so the soft keyboard covers the `"Revocation reason"` input in `ConfirmDialog` and the `"Preparation Notes"` input + `"Save Status"` button at the bottom of `PrepStatusSheet`.
- **Why It Matters:** Android users cannot see what they are typing or tap the confirm/save buttons while the keyboard is open.
- **Recommended Correction:** Set `behavior={Platform.OS === 'ios' ? 'padding' : 'height'}` on `KeyboardAvoidingView` in both `ConfirmDialog.tsx` and `PrepStatusSheet.tsx` (and wrap `PrepStatusSheet` body in a keyboard-aware `ScrollView`).
- **Source-File Evidence:** [`ConfirmDialog.tsx:55`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/ConfirmDialog.tsx#L55), [`PrepStatusSheet.tsx:106`](file:///d:/Projects/Crelune/apps/mobile/src/features/calendar/PrepStatusSheet.tsx#L106).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-10` — WCAG 2.2 AA Contrast Failures on `colors.text.muted` (`#9B96A4`, `2.57:1–2.86:1`), `STATUS_TONE_PALETTE.neutral` (`4.20:1`), and Muted Switch Rows (`2.72:1`)
- **Priority:** `P1`
- **Screen Name:** App-wide (`Add/Edit Member`, `New/Edit Design Job`, `Members`, `Designs`, `Calendar`, `Notification Settings`)
- **Exact Component or Location:**
  - [`packages/ui/src/tokens/colors.ts:41`](file:///d:/Projects/Crelune/packages/ui/src/tokens/colors.ts#L41)
  - [`apps/mobile/src/theme/status-tones.ts:36-41`](file:///d:/Projects/Crelune/apps/mobile/src/theme/status-tones.ts#L36-L41)
  - [`apps/mobile/src/components/ui/BirthdayDateSelector.tsx:115, 142, 347`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/BirthdayDateSelector.tsx#L115)
  - [`apps/mobile/src/components/ui/CivilDateSelector.tsx:137, 307`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/CivilDateSelector.tsx#L137)
  - [`apps/mobile/src/features/designs/DesignJobForm.tsx:480, 885`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/DesignJobForm.tsx#L480)
  - [`apps/mobile/app/settings/notifications.tsx:297, 337, 464-466`](file:///d:/Projects/Crelune/apps/mobile/app/settings/notifications.tsx#L464-L466)
- **Problem Observed:**
  1. `colors.text.muted` (`#9B96A4`) achieves only **`2.86:1`** on `#FFFFFF`, **`2.78:1`** on `#FBFBFC`, **`2.70:1`** on `#F8F7FA`, and **`2.57:1`** on `#F3F2F6`. It is used for unselected interactive `Pressable` trigger labels (`"Month"`, `"Day"`, `"Select YYYY-MM-DD (optional)"`, `"Choose member (required)"`), neutral `StatusChip` dots, and card icons.
  2. `STATUS_TONE_PALETTE.neutral` (`#77727F` text on `#F3F2F6` fill) achieves **`4.20:1`** (`< 4.5:1` for `11px` chip text).
  3. `switchRowMuted` (`opacity: 0.7` in `app/settings/notifications.tsx:464-466`) reduces `#77727F` instructional text to **`2.72:1`**.
- **Why It Matters:** Fails WCAG 2.2 AA 1.4.3 (`4.5:1` normal text) and 1.4.11 (`3.0:1` UI components/states), making unselected form pickers and neutral badges difficult to read in bright lighting or for low-vision users.
- **Recommended Correction:**
  1. Use `colors.text.secondary` (`#77727F`, `4.53:1–4.67:1`) for interactive picker trigger placeholders (`BirthdayDateSelector`, `CivilDateSelector`, `DesignJobForm` member trigger) and metadata icons.
  2. Update `STATUS_TONE_PALETTE.neutral` in `status-tones.ts` to use `text: colors.text.primary` (`#24212B`, `13.9:1` on `#F3F2F6`) and `dot: colors.text.secondary` (`#77727F`, `4.20:1` > `3.0:1`).
  3. Remove whole-row `opacity: 0.7` from `switchRowMuted` text in `app/settings/notifications.tsx`.
- **Source-File Evidence:** [`colors.ts:41`](file:///d:/Projects/Crelune/packages/ui/src/tokens/colors.ts#L41), [`status-tones.ts:36-41`](file:///d:/Projects/Crelune/apps/mobile/src/theme/status-tones.ts#L36-L41), [`BirthdayDateSelector.tsx:347`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/BirthdayDateSelector.tsx#L347), [`app/settings/notifications.tsx:464-466`](file:///d:/Projects/Crelune/apps/mobile/app/settings/notifications.tsx#L464-L466).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-11` — `BirthdayDateSelector` 3-Column Horizontal Row Truncates Month Names & Clips Year Input on `320dp–360dp` Screens and `1.35x+` Font Scaling
- **Priority:** `P1`
- **Screen Name:** `Add Member` and `Edit Member`
- **Exact Component or Location:** [`apps/mobile/src/components/ui/BirthdayDateSelector.tsx:93-161, 307-345`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/BirthdayDateSelector.tsx#L93-L161)
- **Problem Observed:** Inside a double-padded `SurfaceCard` (`320dp–360dp` screen -> `256dp–296dp` content width), `BirthdayDateSelector` places Month (`flex: 1.5`), Day (`flex: 0.85`), and Year (`flex: 1.1`) in a single non-wrapping row with `paddingHorizontal: 12` per cell. This leaves only `60dp–78dp` inner width for Month (truncating `"September"` / `"November"`), omits `numberOfLines={1}` on `"Day"`, and leaves only `52dp–65dp` for `"Year (opt.)"` (clipping the placeholder). It also lacks error border styling (`errorBorder`) and year input focus state, and does not auto-open the Day picker after selecting a Month.
- **Why It Matters:** The core birthday input control clips its labels on compact/standard Android phones and under accessibility font scaling.
- **Recommended Correction:** Use a responsive 2-row layout (Row 1: full Month name selector + Day selector; Row 2: optional Birth Year input with full placeholder clarity, or compact horizontal layout with `flexWrap: 'wrap'` and `"YYYY"` placeholder), apply `errorBorder` when `Boolean(error)`, add focus border styling on the year input, and auto-advance from the Month modal to the Day modal when `birthDay === null`.
- **Source-File Evidence:** [`BirthdayDateSelector.tsx:93-161, 307-345`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/BirthdayDateSelector.tsx#L93-L161).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-12` — `DesignJobForm` 13-Field Monolithic Layout (`~1,850dp` Tall) With 7-Pill Category Wall (`~220dp`) and Zero Progressive Disclosure or Studio Presets
- **Priority:** `P1`
- **Screen Name:** `New Design Job` and `Edit Design Job`
- **Exact Component or Location:** [`apps/mobile/src/features/designs/DesignJobForm.tsx:279-650`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/DesignJobForm.tsx#L279-L650)
- **Problem Observed:** `DesignJobForm` renders all 7 long category labels (`Birthday Flyer`, `Church Event / Programme`, `Social Media Graphic`, `Announcement`, `Media Operations`, `Custom Print`, `Other Creative`) as an uncompressed 4–5 row flex-wrap wall (`~220dp`), 4 priority pills that wrap unevenly (`3 + 1`), and 6 expanded specification/notes inputs (`~780dp`) with no quick-preset chips for `Target Platform` or `Dimensions` and no collapsible secondary section.
- **Why It Matters:** Creates high mobile form fatigue and forces manual typing of standard studio specifications (`WhatsApp Status`, `Instagram`, `1080×1350`, `1080×1920`).
- **Recommended Correction:**
  1. Render `Priority` (`Low`, `Normal`, `High`, `Urgent`) as a clean 1-row 4-column segmented control (`flex: 1`).
  2. Add one-tap quick-preset chips below `Target Platform` (`WhatsApp Status`, `Instagram Portrait`, `Print Flyer`, `Projection 16:9`) and `Dimensions` (`1080×1350`, `1080×1920`, `1080×1080`, `A4`).
  3. Group optional secondary text areas (`Reference Notes`, `Production Notes`, `Preferred Template Note`) under an expandable `"Additional Production Notes (Optional)"` disclosure when empty.
- **Source-File Evidence:** [`DesignJobForm.tsx:279-650`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/DesignJobForm.tsx#L279-L650).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-13` — "Badge Confetti" & Priority/Status Semantic Tone Collisions on `DesignsTabScreen` Cards
- **Priority:** `P1`
- **Screen Name:** `Designs Queue` and `Design Job Detail`
- **Exact Component or Location:**
  - [`apps/mobile/app/(tabs)/designs.tsx:210-319`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/designs.tsx#L210-L319)
  - [`apps/mobile/src/theme/status-tones.ts:95-161`](file:///d:/Projects/Crelune/apps/mobile/src/theme/status-tones.ts#L95-L161)
- **Problem Observed:**
  1. Every design card in `app/(tabs)/designs.tsx` renders two bordered `StatusChip` pills side-by-side (`Priority` + `Status`).
  2. `getDesignPriorityMeta('NORMAL')` (`status-tones.ts:102-103`) returns `tone: 'info'` (blue), colliding with `getDesignStatusMeta('EXPORTED')` (`tone: 'info'` blue); `getDesignPriorityMeta('HIGH')` (`warning` amber) collides with `PENDING` / `AWAITING_REVIEW` (`warning` amber).
  3. `getCreativeDispatchStatusMeta('EXPORTED')` (`status-tones.ts:152-153`) returns `tone: 'success'` (green), violating the rule that `EXPORTED` is blue (`info`) and only `PUBLISHED` / `APPROVED` is green (`success`).
- **Why It Matters:** Directly violates [`docs/DESIGN_SYSTEM.md`](file:///d:/Projects/Crelune/docs/DESIGN_SYSTEM.md) §2 (*"Never do: Badge Confetti — more than two colored pills within a single list row"*) and blurs priority vs workflow state.
- **Recommended Correction:**
  1. On `DesignsTabScreen` cards, render the primary bordered `StatusChip` for **workflow status only**; omit the priority pill when `priority === 'NORMAL'` or `'LOW'` (or render priority as a quiet inline text/dot indicator) and only badge `HIGH` / `URGENT`.
  2. Map `NORMAL` priority to `tone: 'neutral'` in `getDesignPriorityMeta`.
  3. Change `getCreativeDispatchStatusMeta('EXPORTED')` in `status-tones.ts:152-153` from `tone: 'success'` to `tone: 'info'`.
- **Source-File Evidence:** [`app/(tabs)/designs.tsx:217-223`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/designs.tsx#L217-L223), [`status-tones.ts:95-161`](file:///d:/Projects/Crelune/apps/mobile/src/theme/status-tones.ts#L95-L161).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

---

### `P2` — Moderate Visual, Component & Ergonomic Issues (12 Issues)

#### `ISS-14` — Missing Unread Notification Badge & Color-Only Active State on Bottom Tab Bar
- **Priority:** `P2`
- **Screen Name:** Bottom Tab Navigator (`Home`, `Calendar`, `Designs`, `Members`, `More`)
- **Exact Component or Location:** [`apps/mobile/app/(tabs)/_layout.tsx:20-86`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/_layout.tsx#L20-L86)
- **Problem Observed:** The bottom tab bar displays no `tabBarBadge` on `More` (or `Home`) when unread notifications exist, and active vs inactive tabs differ only by color tint (`#6541A5` vs `#77727F`) with identical `strokeWidth={2}` and no active pill indicator.
- **Why It Matters:** Unread notifications are invisible while working in `Calendar`, `Designs`, or `Members`, and active tab recognition relies solely on color perception.
- **Recommended Correction:** Read unread count from the shared notifications/dashboard React Query cache to populate `tabBarBadge` on `More`, and differentiate active tab icons with `strokeWidth={focused ? 2.4 : 1.9}` + a subtle `#F2EDFA` pill backdrop.
- **Source-File Evidence:** [`app/(tabs)/_layout.tsx:20-86`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/_layout.tsx#L20-L86).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-15` — Home Design Queue Strips Linked Member & Due Date, 2×2 Metric Grid Overflows `320dp` Screens, and Templates Card Uses `<CheckCircle2>` Icon
- **Priority:** `P2`
- **Screen Name:** `Home`
- **Exact Component or Location:** [`apps/mobile/app/(tabs)/index.tsx:246-339, 413-466, 530-551`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/index.tsx#L246-L339)
- **Problem Observed:** (1) `HomeScreen` design rows omit `job.member` and `job.dueDate`. (2) `metricCard` uses `width: '48%'` with `gap: 12`, which exceeds `100%` on `320dp` viewports (`288.48dp > 288dp`) and forces all 4 cards into a single column. (3) `home-templates-card` uses `<CheckCircle2>` instead of `<LayoutTemplate>`.
- **Why It Matters:** Reduces visual richness and scannability on the Home dashboard and breaks the 2×2 grid on compact `320dp` devices.
- **Recommended Correction:** Include linked member name/avatar and due date on Home design rows, use `flexBasis: '46%', flexGrow: 1` for `metricCard`, and replace `<CheckCircle2>` on Templates with `<LayoutTemplate>`.
- **Source-File Evidence:** [`app/(tabs)/index.tsx:331, 413-466, 530-551`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/index.tsx#L331).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-16` — `FilterChipBar` Horizontal Scroll Clips at `16dp` Parent Padding & Stacks Overlapping Hit Zones
- **Priority:** `P2`
- **Screen Name:** `Designs`, `Members`, `Calendar`, `Templates`, `Notifications Inbox`
- **Exact Component or Location:** [`apps/mobile/src/components/ui/FilterChipBar.tsx:27-114`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/FilterChipBar.tsx#L27-L114)
- **Problem Observed:** `FilterChipBar` renders inside containers with `paddingHorizontal: 16` without negative horizontal margin bleed, causing scrolling pills to clip abruptly `16dp` before the screen edges. Additionally, stacking two `FilterChipBar` rows with `marginTop: 8` overlaps their `hitSlop: 6` vertical zones (`42dp` effective target).
- **Why It Matters:** Clipped horizontal rails look boxed-in on narrow screens and stacked rails crowd vertical touch targets.
- **Recommended Correction:** Apply `marginHorizontal: -spacing.lg` and `contentContainerStyle={{ paddingHorizontal: spacing.lg }}` on `FilterChipBar`'s `ScrollView`, and increase vertical row spacing or `minHeight` to `40dp`.
- **Source-File Evidence:** [`FilterChipBar.tsx:46-52, 95-114`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/FilterChipBar.tsx#L46-L52).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-17` — `SkeletonBlock` Fires 12+ Unsynchronized Async `AccessibilityInfo` Calls & `HomeScreen` Uses `ListSkeleton` for a 2×2 Grid
- **Priority:** `P2`
- **Screen Name:** App-wide Loading States & `Home`
- **Exact Component or Location:**
  - [`apps/mobile/src/components/ui/SkeletonBlock.tsx:27-97`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/SkeletonBlock.tsx#L27-L97)
  - [`apps/mobile/app/(tabs)/index.tsx:171`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/index.tsx#L171)
- **Problem Observed:** Every `SkeletonBlock` mounts its own `AccessibilityInfo.isReduceMotionEnabled()` promise (`12` separate async native bridge calls for a 4-row `ListSkeleton`), and `HomeScreen` renders `<ListSkeleton rows={4} />` (1-column list rows) before snapping into a 2×2 metrics grid.
- **Why It Matters:** Unnecessary native bridge traffic on initial load and layout jump from 1-column skeleton to 2×2 grid on `Home`.
- **Recommended Correction:** Cache `isReduceMotionEnabled` in a shared singleton hook so all `SkeletonBlock` instances share one native query and pulse in sync, and add a `DashboardSkeleton` matching Home's 2×2 metric grid + section cards.
- **Source-File Evidence:** [`SkeletonBlock.tsx:31-67`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/SkeletonBlock.tsx#L31-L67), [`app/(tabs)/index.tsx:171`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/index.tsx#L171).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-18` — `Template` Previews (`height={176}`, `contentFit="cover"`) Crop 55% of Portrait Flyers, and `AuthenticatedImage` Letterboxes Rectangular Artwork in Lavender `#F2EDFA`
- **Priority:** `P2`
- **Screen Name:** `Templates Catalog` and `Design Job Detail` (`DesignExportsSection`)
- **Exact Component or Location:**
  - [`apps/mobile/app/templates/index.tsx:110-118`](file:///d:/Projects/Crelune/apps/mobile/app/templates/index.tsx#L110-L118)
  - [`apps/mobile/src/features/designs/DesignExportsSection.tsx:280-289, 600-613`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/DesignExportsSection.tsx#L280-L289)
  - [`apps/mobile/src/components/ui/AuthenticatedImage.tsx:179-196`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/AuthenticatedImage.tsx#L179-L196)
- **Problem Observed:**
  1. `TemplatesCatalogScreen` renders template previews at fixed `height={176}` (`~16:9` landscape) with `contentFit="cover"`, cropping the top and bottom ~55% of portrait `4:5` (`1080×1350`) and `9:16` (`1080×1920`) birthday flyers.
  2. `AuthenticatedImage` sets `backgroundColor: colors.primary.light` (`#F2EDFA` lavender) on `container` for both `shape="circle"` avatars and `shape="rect"` artwork. When `DesignExportsSection` renders rectangular exports with `contentFit="contain"`, the artwork is framed by lavender `#F2EDFA` letterbox bars.
- **Why It Matters:** A creative studio platform must display flyer proportions accurately without cropping headlines/footers or tinting artwork margins lavender.
- **Recommended Correction:** In `AuthenticatedImage.tsx`, use neutral `colors.surface.muted` (`#F3F2F6`) when `shape === 'rect'` (reserving `#F2EDFA` for circular avatar initials), and in `app/templates/index.tsx` use `contentFit="contain"` (or aspect-ratio-aware height from `item.widthPx / item.heightPx`, e.g. `height={220}`).
- **Source-File Evidence:** [`app/templates/index.tsx:110-118`](file:///d:/Projects/Crelune/apps/mobile/app/templates/index.tsx#L110-L118), [`AuthenticatedImage.tsx:179-196`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/AuthenticatedImage.tsx#L179-L196).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-19` — `BirthdayMemberCard` Vertical Bloat (`~230dp–260dp` Per Card) & Nested Boxes
- **Priority:** `P2`
- **Screen Name:** `Calendar`
- **Exact Component or Location:** [`apps/mobile/src/features/calendar/BirthdayMemberCard.tsx:55-211, 216-321`](file:///d:/Projects/Crelune/apps/mobile/src/features/calendar/BirthdayMemberCard.tsx#L55-L211)
- **Problem Observed:** Each `BirthdayMemberCard` stacks 4 internal blocks (`topRow` with avatar + date chip, `statusRow` with `StatusChip` + leap-day chip + notes, a nested bordered `designPill` box, and an `actionsRow` with two `48dp` `md` buttons), consuming `~230dp–260dp` per member.
- **Why It Matters:** Only ~2 birthday cards fit on a full screen scroll.
- **Recommended Correction:** Place the `prepStatus` `StatusChip` in the top header row alongside the countdown badge, condense `designPill` into a compact single-line link row, and use `size="sm"` (`40dp` visual + `hitSlop: 4` = `48dp` target) for `Update Prep` and `Create Flyer`.
- **Source-File Evidence:** [`BirthdayMemberCard.tsx:55-211`](file:///d:/Projects/Crelune/apps/mobile/src/features/calendar/BirthdayMemberCard.tsx#L55-L211).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-20` — `NotificationsInboxScreen` 7-Layer Unread Card Chrome & Off-Screen `ListHeaderComponent` Transient Feedback Banner
- **Priority:** `P2`
- **Screen Name:** `Notifications Inbox`
- **Exact Component or Location:** [`apps/mobile/app/notifications.tsx:208-329, 390`](file:///d:/Projects/Crelune/apps/mobile/app/notifications.tsx#L208-L329)
- **Problem Observed:** (1) Every unread notification card renders 7 visual elements (left violet stripe + tinted card background + uppercase type label + timestamp + `"Unread"` `StatusChip` + bold title + 3-line body + `"Tap to open..."` hint + full bordered `"Mark read"` button = `~210dp` per card). (2) The transient `feedback` `StatusBanner` is rendered inside `FlatList`'s `ListHeaderComponent` (L286), so marking an item read while scrolled down renders the confirmation banner off-screen at the top of the list.
- **Why It Matters:** Over-chromed notification cards reduce inbox scan density, and off-screen feedback banners fail to confirm actions to scrolled users.
- **Recommended Correction:** Remove the redundant `"Unread"` `StatusChip` (keeping the left accent stripe + small violet dot), combine `"Open member profile >"` and a compact ghost `"Mark read"` action onto a single footer row, and render the `feedback` `StatusBanner` in the fixed header above `FlatList`.
- **Source-File Evidence:** [`app/notifications.tsx:208-329`](file:///d:/Projects/Crelune/apps/mobile/app/notifications.tsx#L208-L329).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-21` — `SearchInput`, `LoginScreen` TextInputs, and `BirthdayDateSelector` Year Input Lack Focus Border Highlights
- **Priority:** `P2`
- **Screen Name:** `Sign In`, `Members`, `Designs`, `Templates`, `Add/Edit Member`
- **Exact Component or Location:**
  - [`apps/mobile/src/components/ui/SearchInput.tsx:20-76`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/SearchInput.tsx#L20-L76)
  - [`apps/mobile/app/(auth)/login.tsx:137-180`](file:///d:/Projects/Crelune/apps/mobile/app/%28auth%29/login.tsx#L137-L180)
  - [`apps/mobile/src/components/ui/BirthdayDateSelector.tsx:149-160`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/BirthdayDateSelector.tsx#L149-L160)
- **Problem Observed:** While `MemberForm` and `DesignJobForm` track `focusedField` to apply `colors.border.focus` (`#6541A5`), `SearchInput`, `LoginScreen`, and `BirthdayDateSelector`'s year input keep static `colors.border.DEFAULT` (`#E8E5ED`) when focused.
- **Why It Matters:** Inconsistent interactive focus feedback across text inputs (`DESIGN_SYSTEM.md` §3.1 specifies `border-focus: #6541A5`).
- **Recommended Correction:** Add `isFocused` state (`onFocus` / `onBlur`) to `SearchInput`, `LoginScreen` inputs, and `BirthdayDateSelector` year input to apply `borderColor: colors.border.focus` and `backgroundColor: colors.surface.DEFAULT`.
- **Source-File Evidence:** [`SearchInput.tsx:20-76`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/SearchInput.tsx#L20-L76), [`app/(auth)/login.tsx:137-180`](file:///d:/Projects/Crelune/apps/mobile/app/%28auth%29/login.tsx#L137-L180).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-22` — `ScreenHeader` Horizontal Squeeze (`12dp` Padding vs `16dp` Body Grid, `21px` Title Truncation Next to `rightAction`) & Sub-48dp Targets on `SectionHeader` / `StatusBanner`
- **Priority:** `P2`
- **Screen Name:** All Pushed Stack Screens, `Home`, and Error Banners
- **Exact Component or Location:**
  - [`apps/mobile/src/components/ui/ScreenHeader.tsx:47-104`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/ScreenHeader.tsx#L47-L104)
  - [`apps/mobile/src/components/ui/SectionHeader.tsx:25-34`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/SectionHeader.tsx#L25-L34)
  - [`apps/mobile/src/components/ui/StatusBanner.tsx:98-110`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/StatusBanner.tsx#L98-L110)
- **Problem Observed:**
  1. `ScreenHeader` uses `paddingHorizontal: spacing.md` (`12dp`) while all screen bodies use `spacing.lg` (`16dp`), creating a `4dp` left/right misalignment. Its `21px` bold title (`numberOfLines={1}`) truncates severely when `rightAction` contains dual buttons (`MemberProfileScreen`).
  2. `SectionHeader` action link has a `37dp` effective vertical hit target (`17dp` + `hitSlop: 10`), and `StatusBanner` action button has a `42dp` effective vertical hit target (`34dp` + `hitSlop: 4`).
- **Why It Matters:** Misaligned header margins, clipped member/design names in stack headers, and sub-`48dp` secondary action targets.
- **Recommended Correction:** Set `ScreenHeader` `paddingHorizontal: spacing.lg` (`16dp`), use `18px` semibold for stack titles (`numberOfLines={1}`) and `numberOfLines={2}` for subtitles, and expand `SectionHeader` (`minHeight: 32` + `hitSlop: 10`) and `StatusBanner` (`minHeight: 40` + `hitSlop: 6`) action targets to `>= 48dp`.
- **Source-File Evidence:** [`ScreenHeader.tsx:81-104`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/ScreenHeader.tsx#L81-L104), [`SectionHeader.tsx:25-34`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/SectionHeader.tsx#L25-L34), [`StatusBanner.tsx:98-110`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/StatusBanner.tsx#L98-L110).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-23` — `DesignTransitionSection` Displays Always-Open Multiline Note Input + Up to 4 Full-Width Stacked Buttons (Including Solid-Red `"Cancel Job"`)
- **Priority:** `P2`
- **Screen Name:** `Design Job Detail`
- **Exact Component or Location:** [`apps/mobile/src/features/designs/DesignTransitionSection.tsx:149-188`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/DesignTransitionSection.tsx#L149-L188)
- **Problem Observed:** Renders an always-expanded `76dp` multiline `"Transition Note (Optional)"` `TextInput` and up to 4 full-width `48dp` stacked buttons (`~216dp` of buttons alone when `status === 'IN_PROGRESS'`), with `"Cancel Job"` styled as a solid crimson `variant="danger"` button (`#DC2626`) of equal visual weight to the primary forward transition.
- **Why It Matters:** Dominates the viewport and gives destructive cancellation equal visual prominence to forward studio progress.
- **Recommended Correction:** Collapse `"Add transition note (optional)"` behind a compact toggle link until tapped, render only the primary forward transition as a full-width primary button, group secondary backward transitions in a compact 2-column row, and style `"Cancel Job"` as a quiet outline/ghost danger action.
- **Source-File Evidence:** [`DesignTransitionSection.tsx:149-188`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/DesignTransitionSection.tsx#L149-L188).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-24` — `Members` Directory Requires Manual `"Load more"` Button Tap Without `onEndReached` Auto-Pagination
- **Priority:** `P2`
- **Screen Name:** `Members Directory`
- **Exact Component or Location:** [`apps/mobile/app/(tabs)/members.tsx:322-360, 447-503`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/members.tsx#L322-L360)
- **Problem Observed:** `FlatList` in `MembersTabScreen` omits `onEndReached`, forcing users to stop scrolling and manually tap `"Load more (25 of N)"` at the bottom of every page.
- **Why It Matters:** Interrupts natural mobile directory browsing for churches/studios with 50–200+ members.
- **Recommended Correction:** Wire `onEndReached` (`onEndReachedThreshold={0.4}`) on `FlatList` when `hasNextPage && !isFetchingNextPage && !isFetchNextPageError`, keeping the footer button/retry banner as an accessible fallback.
- **Source-File Evidence:** [`app/(tabs)/members.tsx:447-503`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/members.tsx#L447-L503).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-25` — `ListRow` Hardcodes `numberOfLines={1}` on Title & `AboutAndHelpScreen` Places Raw Build Telemetry Above Studio Workflow Guidance
- **Priority:** `P2`
- **Screen Name:** `More`, `Member Profile`, `Registered Devices`, `About & Help`
- **Exact Component or Location:**
  - [`apps/mobile/src/components/ui/ListRow.tsx:35`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/ListRow.tsx#L35)
  - [`apps/mobile/src/features/more/DeviceCard.tsx:109-148`](file:///d:/Projects/Crelune/apps/mobile/src/features/more/DeviceCard.tsx#L109-L148)
  - [`apps/mobile/app/settings/about.tsx:107-237, 256-273`](file:///d:/Projects/Crelune/apps/mobile/app/settings/about.tsx#L107-L237)
- **Problem Observed:**
  1. `ListRow.tsx:35` hardcodes `numberOfLines={1}` on `title`, clipping member email addresses on `MemberProfileScreen` and row titles at `1.35x+` font scaling.
  2. `DeviceCard.tsx:136` renders `"Revoke This Device & Sign Out"` as a solid red `variant="danger"` button on the user's active device card.
  3. `AboutAndHelpScreen` places raw build/API URL telemetry (`detailRow` with `flexShrink: 1` right-aligned text that wraps awkwardly on long Vercel URLs) above `"How CRELUNE Mobile Works"`.
- **Why It Matters:** Truncates contact emails on Member Profile, over-emphasizes self-revocation on `Registered Devices`, and leads `About & Help` with developer diagnostics.
- **Recommended Correction:** Allow `numberOfLines={2}` on `ListRow` `title`, use `variant="secondary"` for the self-revoke trigger on `This Device` (reserving `variant="danger"` for the confirmation modal), and reorder `AboutAndHelpScreen` so `"How CRELUNE Mobile Works"` precedes `"Technical & Build Diagnostics"`.
- **Source-File Evidence:** [`ListRow.tsx:35`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/ListRow.tsx#L35), [`DeviceCard.tsx:136`](file:///d:/Projects/Crelune/apps/mobile/src/features/more/DeviceCard.tsx#L136), [`app/settings/about.tsx:107-237`](file:///d:/Projects/Crelune/apps/mobile/app/settings/about.tsx#L107-L237).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

---

### `P3` — Minor Visual Polish & Copy Refinements (6 Issues)

#### `ISS-26` — `MemberPhotoSection` Displays Technical Security Jargon (`"Served securely with Bearer authentication"`)
- **Priority:** `P3`
- **Screen Name:** `Member Profile`
- **Exact Component or Location:** [`apps/mobile/src/features/members/MemberPhotoSection.tsx:300-308`](file:///d:/Projects/Crelune/apps/mobile/src/features/members/MemberPhotoSection.tsx#L300-L308)
- **Problem Observed:** Displays `"Private Portrait Stored / Served securely with Bearer authentication"` next to the member's portrait.
- **Why It Matters:** Exposes HTTP authentication transport jargon in a creative studio profile view.
- **Recommended Correction:** Replace with studio-oriented copy (`"Member Portrait / Ready for birthday flyers and directory cards"`).
- **Source-File Evidence:** [`MemberPhotoSection.tsx:300-308`](file:///d:/Projects/Crelune/apps/mobile/src/features/members/MemberPhotoSection.tsx#L300-L308).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-27` — `BirthdayPreferencesScreen` Uses Fragile `paddingTop: 22` Magic Number to Align Custom Lead-Day `"Add"` Button
- **Priority:** `P3`
- **Screen Name:** `Birthday Preferences`
- **Exact Component or Location:** [`apps/mobile/app/settings/birthdays.tsx:490-516, 812-819`](file:///d:/Projects/Crelune/apps/mobile/app/settings/birthdays.tsx#L490-L516)
- **Problem Observed:** `addLeadButtonWrap` uses `paddingTop: 22` to visually guess the height of the adjacent `<FormField label="Add Custom Lead Day">` label.
- **Why It Matters:** Misaligns the `TextInput` and `"Add"` button when accessibility font scaling (`1.35x+`) increases the label height.
- **Recommended Correction:** Render a single `<FormField>` wrapper around a horizontal `flexDirection: 'row', alignItems: 'center'` container holding both the `TextInput` and the `"Add"` `AppButton`.
- **Source-File Evidence:** [`app/settings/birthdays.tsx:490-516, 812-819`](file:///d:/Projects/Crelune/apps/mobile/app/settings/birthdays.tsx#L490-L516).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-28` — `RoadmapNoticeCard` Uses the Exact Same `#F2EDFA`/`#6541A5` Icon Badge and `#FBFBFC` Surface as Active Menu Cards
- **Priority:** `P3`
- **Screen Name:** `More`
- **Exact Component or Location:** [`apps/mobile/src/components/ui/RoadmapNoticeCard.tsx:17-67`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/RoadmapNoticeCard.tsx#L17-L67)
- **Problem Observed:** `RoadmapNoticeCard` (for Milestone 7 `Events & Programmes` and Milestone 8 `Asset Library`) uses the exact same `colors.primary.light` (`#F2EDFA`) icon square and `colors.primary.DEFAULT` (`#6541A5`) icon as active navigation rows.
- **Why It Matters:** Users attempt to tap the Milestone 7 and Milestone 8 preview cards expecting navigation.
- **Recommended Correction:** Style `RoadmapNoticeCard` with `colors.lavender.subtle` (`#EFEBF8`) + `colors.lavender.DEFAULT` (`#A99AD1`) and a subtle dashed/muted border so future roadmap previews are visually distinct from active modules.
- **Source-File Evidence:** [`RoadmapNoticeCard.tsx:48-55`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/RoadmapNoticeCard.tsx#L48-L55).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-29` — `MemberProfileScreen` Duplicates `"Active member"` in Header & Card, and Renders Empty Contact Fields in Primary Dark Text
- **Priority:** `P3`
- **Screen Name:** `Member Profile`
- **Exact Component or Location:** [`apps/mobile/app/members/[id]/index.tsx:157-163, 266-270, 342-385`](file:///d:/Projects/Crelune/apps/mobile/app/members/%5Bid%5D/index.tsx#L157-L163)
- **Problem Observed:** `"Active member"` is repeated in `ScreenHeader` `subtitle` and the hero card's `StatusChip`, and `"No phone number"` / `"No email address"` render in `colors.text.primary` (`#24212B`).
- **Why It Matters:** Visual redundancy in the top 150dp and over-prominent empty states in the contact card.
- **Recommended Correction:** Show member department/role in the `ScreenHeader` subtitle and style empty contact placeholders with `colors.text.secondary` (`#77727F`).
- **Source-File Evidence:** [`app/members/[id]/index.tsx:157-163, 342-385`](file:///d:/Projects/Crelune/apps/mobile/app/members/%5Bid%5D/index.tsx#L157-L163).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-30` — `DesignJobDetailScreen` Duplicates Current `StatusChip` in `overviewCard` and `DesignTransitionSection`, and Repeats Workstation Info Notice
- **Priority:** `P3`
- **Screen Name:** `Design Job Detail`
- **Exact Component or Location:**
  - [`apps/mobile/app/designs/[id]/index.tsx:283-287`](file:///d:/Projects/Crelune/apps/mobile/app/designs/%5Bid%5D/index.tsx#L283-L287)
  - [`apps/mobile/src/features/designs/DesignTransitionSection.tsx:93-100`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/DesignTransitionSection.tsx#L93-L100)
  - [`apps/mobile/src/features/designs/DesignExportsSection.tsx:418-442`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/DesignExportsSection.tsx#L418-L442)
- **Problem Observed:** The current workflow status chip is rendered twice (at the top of `overviewCard` and again in `DesignTransitionSection`), and the Windows workstation preparation explanation is repeated in both the `Creative Preparation & Exports` card subtitle and an inner `StatusBanner`.
- **Why It Matters:** Adds redundant visual chrome to an already tall detail screen.
- **Recommended Correction:** Replace the duplicate status pill in `DesignTransitionSection` with a compact linear step indicator (`Step X of 7`) and consolidate the Windows workstation explanation into a single concise footnote.
- **Source-File Evidence:** [`DesignTransitionSection.tsx:93-100`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/DesignTransitionSection.tsx#L93-L100), [`DesignExportsSection.tsx:418-442`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/DesignExportsSection.tsx#L418-L442).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

#### `ISS-31` — `BrandMark` Lacks `accessible={false}` on Decorative Icon-Only SVG & `+not-found.tsx` Uses Raw Untokenized Caption Style
- **Priority:** `P3`
- **Screen Name:** App-wide (`BrandMark`) and `404 Not Found`
- **Exact Component or Location:**
  - [`apps/mobile/src/components/BrandMark.tsx:11-84`](file:///d:/Projects/Crelune/apps/mobile/src/components/BrandMark.tsx#L11-L84)
  - [`apps/mobile/app/+not-found.tsx:39-43`](file:///d:/Projects/Crelune/apps/mobile/app/+not-found.tsx#L39-L43)
- **Problem Observed:** When `BrandMark` is rendered with `showWordmark={false}` (`LoginScreen`, `AboutAndHelpScreen`, `NotFoundScreen`), the raw `<Svg>` lacks `accessibilityRole="image"` or `accessible={false}`, and `+not-found.tsx` hardcodes raw `fontSize: 12` instead of `typography.caption`.
- **Why It Matters:** Minor design-token and screen-reader tree hygiene.
- **Recommended Correction:** Add `accessible={false}` on the icon-only `<Svg>` in `BrandMark.tsx` (or `accessibilityRole="image"` with label when standalone) and apply `...typography.caption` in `+not-found.tsx`.
- **Source-File Evidence:** [`BrandMark.tsx:22-57`](file:///d:/Projects/Crelune/apps/mobile/src/components/BrandMark.tsx#L22-L57), [`app/+not-found.tsx:39-43`](file:///d:/Projects/Crelune/apps/mobile/app/+not-found.tsx#L39-L43).
- **Verification Type:** `Inferred from source code & StyleSheet geometry`

---

## 12. Recommended Visual Direction

To elevate CRELUNE Mobile from a clean administrative app (`6.81 / 10`) to a **9.0+ / 10 editorial creative operations studio** while strictly respecting [`docs/DESIGN_SYSTEM.md`](file:///d:/Projects/Crelune/docs/DESIGN_SYSTEM.md) (no gradients, no glassmorphism, no heavy shadows, no badge confetti):

1. **Re-align Mobile Tokens With `docs/DESIGN_SYSTEM.md`:**
   - **Typography:** Shift `display` (`26px`) and `title` (`20px`) from `'700'` Bold to `'600'` Semibold; restore size separation between `cardTitle` (`15px`, `'600'`) and `body` (`14px`, `'400'`); add `typography.tag` (`11px/14px`, `'600'`, `letterSpacing: 0.25`); add `fontVariant: ['tabular-nums']` to `typography.caption`.
   - **Architectural Corner Radii:** Tighten `radii` from `8 / 10 / 12 / 16` toward the editorial studio spec (`sm: 6`, `md: 8`, `lg: 10`, `xl: 12`).
   - **Subtle Elevation Hierarchy:** Introduce `shadows.xs` (`shadowOpacity: 0.03`, `elevation: 1`) for interactive `SurfaceCard` items and `shadows.md` (`shadowOpacity: 0.08`, `elevation: 4`) for modal dialogs (`ConfirmDialog`, picker sheets), while converting nested inner callout boxes (`templateBindingBox`, `designPill`, `specGrid`) into borderless `#F8F7FA` / `#F3F2F6` tonal wells (eliminating triple-nested bordered boxes).
2. **Rebalance the Violet & Lavender Palette:**
   - Reserve `colors.primary.DEFAULT` (`#6541A5`) strictly for **interactive primary CTAs, active navigation indicators, focused input borders, and primary brand badges**.
   - Introduce the unused canonical secondary accent **`colors.lavender.DEFAULT` (`#A99AD1`) and `colors.lavender.subtle` (`#EFEBF8`)** for decorative studio icon containers, roadmap preview cards (`RoadmapNoticeCard`), and subtle editorial accents.
   - Use `colors.text.primary` (`#24212B`) or `colors.text.secondary` (`#77727F`) for non-interactive dates, category labels, and export dimensions.
3. **Prioritize Artwork & Proofing Above Administrative Chrome:**
   - On `DesignJobDetailScreen`, treat **exported deliverables** as the hero visual artifact whenever exports exist.
   - In `TemplatesCatalogScreen` and `DesignExportsSection`, honor portrait flyer proportions (`4:5` and `9:16`) on a neutral `#F3F2F6` studio mat rather than cropping them into `16:9` boxes or letterboxing them in lavender `#F2EDFA`.
   - Connect `TemplatesCatalogScreen` directly to `DesignJobForm` via a registered Template Picker (`templateId`).

---

## 13. Consolidated Polish Implementation Plan

When the Product Owner authorizes the polish implementation phase, all 31 issues should be executed in **one coordinated multi-agent sprint** across four clean batches (requiring zero new npm packages):

### Batch 1 — Design Tokens, Contrast & Shared UI Primitives (`ISS-03`, `ISS-09`, `ISS-10`, `ISS-13`, `ISS-16`, `ISS-17`, `ISS-18`, `ISS-21`, `ISS-22`, `ISS-25`, `ISS-28`, `ISS-31`)
1. Update [`apps/mobile/src/theme/tokens.ts`](file:///d:/Projects/Crelune/apps/mobile/src/theme/tokens.ts) (`typography.display`/`title` weight `'600'`, `body` `14px/20px`, add `typography.tag`, tighten `radii`, add `shadows.xs` / `shadows.md`).
2. Fix WCAG AA contrast in [`apps/mobile/src/theme/status-tones.ts`](file:///d:/Projects/Crelune/apps/mobile/src/theme/status-tones.ts) (`STATUS_TONE_PALETTE.neutral` text -> `#24212B`, dot -> `#77727F`; `NORMAL` priority -> `neutral`; `getCreativeDispatchStatusMeta('EXPORTED')` -> `info`).
3. Update [`AuthenticatedImage.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/AuthenticatedImage.tsx) (`shape === 'rect'` background -> `colors.surface.muted` `#F3F2F6`), [`ConfirmDialog.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/ConfirmDialog.tsx) (Android `KeyboardAvoidingView` `behavior="height"`), [`FilterChipBar.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/FilterChipBar.tsx) (edge-to-edge scroll bleed), [`SearchInput.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/SearchInput.tsx) (focus border), [`ScreenHeader.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/ScreenHeader.tsx) (`16dp` padding, `18px` stack title), [`SectionHeader.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/SectionHeader.tsx) & [`StatusBanner.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/StatusBanner.tsx) (`>= 48dp` targets), [`SkeletonBlock.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/SkeletonBlock.tsx) (shared reduced-motion hook), [`ListRow.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/ListRow.tsx) (`numberOfLines={2}`), and [`RoadmapNoticeCard.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/RoadmapNoticeCard.tsx) (lavender `#EFEBF8`/`#A99AD1` styling).

### Batch 2 — Core Navigation & Home Dashboard Polish (`ISS-03`, `ISS-06`, `ISS-14`, `ISS-15`, `ISS-17`, `ISS-21`)
1. Unify top header presentation across `Home`, `Calendar`, `Designs`, `Members`, and `More`.
2. Add unread notification `tabBarBadge` and active icon pill indicator in [`app/(tabs)/_layout.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/_layout.tsx).
3. In [`app/(tabs)/index.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/index.tsx), replace raw `item.celebratedDateIso` with `formatBirthdayHeadlineDate(item)`, surface `data.recentNotifications` in the Notifications card instead of DB latency, add member/due-date metadata to Home design rows, fix the `320dp` 2×2 metric grid (`flexBasis: '46%', flexGrow: 1`), use `<LayoutTemplate>` for Templates, and add focus borders to [`app/(auth)/login.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28auth%29/login.tsx).

### Batch 3 — Creative Design Workflow & Templates Polish (`ISS-01`, `ISS-02`, `ISS-04`, `ISS-12`, `ISS-13`, `ISS-18`, `ISS-23`, `ISS-30`)
1. **Resolve `ISS-01` (P0):** Wire `templateId` / `templateVersionId` into `DesignJobFormValues`, `design-helpers.ts`, and `DesignJobForm.tsx` (Registered Template Picker modal), and add `"Use Template"` CTA on active cards in [`app/templates/index.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/templates/index.tsx).
2. **Resolve `ISS-02` (P1):** Reorder [`app/designs/[id]/index.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/designs/%5Bid%5D/index.tsx) so `DesignExportsSection` renders immediately below a compact Hero Identity card whenever exports exist or status is `AWAITING_REVIEW` / `APPROVED` / `EXPORTED` / `PUBLISHED`.
3. Streamline [`DesignJobForm.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/DesignJobForm.tsx) (1-row Priority segmented control, quick-preset chips for `Target Platform` and `Dimensions`, collapsible optional notes), compact [`DesignTransitionSection.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/designs/DesignTransitionSection.tsx) (collapsible transition note, quiet outline `"Cancel Job"`), quiet-render `NORMAL`/`LOW` priority on [`app/(tabs)/designs.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/designs.tsx), fix portrait template aspect ratios in [`app/templates/index.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/templates/index.tsx), and reclaim vertical viewport height when searching.

### Batch 4 — Members, Calendar, Notifications & Settings Polish (`ISS-04`, `ISS-05`, `ISS-07`, `ISS-08`, `ISS-09`, `ISS-11`, `ISS-19`, `ISS-20`, `ISS-24`, `ISS-25`, `ISS-26`, `ISS-27`, `ISS-29`)
1. Redesign [`BirthdayDateSelector.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/BirthdayDateSelector.tsx) for `320dp–360dp` and `1.35x+` font scaling with error/focus borders and Month -> Day auto-advance.
2. Read `photoPicker.getCapabilities()` in [`MemberPhotoSection.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/members/MemberPhotoSection.tsx) and [`MemberForm.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/members/MemberForm.tsx) to disable/mute `"Take Photo (Camera)"` upfront, update portrait copy, and add `onEndReached` auto-pagination + collapsible search filter header to [`app/(tabs)/members.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/members.tsx).
3. Reclaim `~120dp+` above the fold on [`app/(tabs)/calendar.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/%28tabs%29/calendar.tsx) + [`MonthCalendarGrid.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/calendar/MonthCalendarGrid.tsx) (including a collapsible grid toggle), compact [`BirthdayMemberCard.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/calendar/BirthdayMemberCard.tsx), fix Android keyboard avoidance in [`PrepStatusSheet.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/calendar/PrepStatusSheet.tsx), and fix the lead-day input row in [`app/settings/birthdays.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/settings/birthdays.tsx).
4. Reorder [`app/settings/notifications.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/settings/notifications.tsx) so account switches appear first, declutter unread cards and pin the feedback banner in [`app/notifications.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/notifications.tsx), and polish [`DeviceCard.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/features/more/DeviceCard.tsx) + [`app/settings/about.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/settings/about.tsx).

---

## 14. Features and Architecture That Must Not Be Changed

During the upcoming polish sprint, the following verified Stage 6.1–6.7 behaviours and architectural contracts **must be preserved intact**:

1. **Single-Flight Token Refresh & Session Security ([`apps/mobile/src/api/client.ts`](file:///d:/Projects/Crelune/apps/mobile/src/api/client.ts), [`apps/mobile/src/auth/token-storage.ts`](file:///d:/Projects/Crelune/apps/mobile/src/auth/token-storage.ts)):** Hardware-backed `expo-secure-store` persistence, single-flight `/api/mobile/auth/refresh` rotation, and automatic cache clearing on `401` / self-device revocation.
2. **Civil Date Engine & Leap-Day Semantics (`leap_day_policy = FEB_28`):** Date-only birthday representation (`birthMonth`, `birthDay`, nullable `birthYear` without fabricated years) and non-leap-year `Feb 29 -> Feb 28` celebration logic.
3. **Non-Negotiable Creative Production Safety (`EXPORTED !== PUBLISHED`):** Explicit approval gate (`POST /api/designs/:id/exports/:exportId/approve`) before `PUBLISHED` transition, and strict read-only boundary around Windows Creative Agent / Affinity desktop execution.
4. **Two-Step Member Creation With Photo Recovery & `409` Duplicate Confirmation ([`app/members/new.tsx`](file:///d:/Projects/Crelune/apps/mobile/app/members/new.tsx)):** Preserving the created member ID when photo upload fails (`Retry Photo Upload` / `Skip Photo & Open Profile`) and handling `409 Conflict` (`confirmDuplicate: true`) without losing user input.
5. **Memory-Only Bearer-Authenticated Image Loading ([`AuthenticatedImage.tsx`](file:///d:/Projects/Crelune/apps/mobile/src/components/ui/AuthenticatedImage.tsx)):** Streaming private member photos, template previews, and design exports into in-memory data URIs with `Authorization: Bearer` headers and zero unencrypted disk cache writes.
6. **Navigation Safety Guards ([`useSafeBack.ts`](file:///d:/Projects/Crelune/apps/mobile/src/navigation/safe-back.ts), [`useUnsavedChangesGuard.ts`](file:///d:/Projects/Crelune/apps/mobile/src/navigation/use-unsaved-changes-guard.ts)):** Deterministic fallback routing when `router.canGoBack()` is false and dirty-form discard confirmation across `New/Edit Member`, `New/Edit Design Job`, and `Birthday Preferences`.
7. **Existing `testID` Contracts:** All existing `testID` attributes asserted by the 10 automated RNTL test suites (`82` tests) must remain intact.

---

## 15. Limitations and Unverified Areas

In accordance with Section 7 and Section 18 of the operating instructions, the following environmental limitations apply to this audit:

1. **No Live Stage 6.3–6.7 Device or Emulator Rendering (`BLOCKED` by Host Environment):**
   - `adb devices -l` returned `0` attached physical Android devices.
   - Local Windows Android Emulator execution is blocked on this workstation (`emulator-check.exe accel` exit code `6` — WHPX/AEHD hypervisor acceleration not active).
   - Local Android Gradle APK compilation is blocked by host JDK version (`21.0.13.9` installed vs JDK `17` required by `react-native@0.88.1` Gradle plugin), and building a new APK was prohibited by Section 2 of this read-only audit assignment.
   - Consequently, physical GPU shader rendering, native touch physics/scroll momentum, hardware camera/gallery OS picker sheets, and Android OEM system font metrics could not be visually observed on a live device during this audit.
2. **Physical iOS Runtime (`NOT RUN`):** No macOS / Xcode / iPhone device is attached to this Windows 11 workstation.
3. **Live FCM v1 / APNs Remote Push Delivery (`BLOCKED`):** Native `expo-notifications` module and cloud push credentials are not installed under the current dependency freeze.

---

## 16. Final Recommendation

### **Final Status: `Ready for Polish`**

**Justification:**
- CRELUNE Mobile (Stages 6.3–6.7) is **not** `"Not ready for review"` — all 19 routes, backend integrations, security boundaries, civil date rules, approval workflows, and 82 automated RNTL tests are complete, type-safe, and functional.
- However, it is **not yet `"Approved for APK build"`** because `ISS-01` (`P0` missing registered Template Picker in `DesignJobForm` + passive Template Catalog cards), `ISS-02` (`P1` exported artwork buried `~750dp` below metadata and transition buttons on `DesignJobDetailScreen`), `ISS-03`/`ISS-04`/`ISS-05` (`P1` inconsistent tab headers and viewport-crushing fixed filter blocks / calendar scroll depth), and `ISS-09`/`ISS-10`/`ISS-11` (`P1` Android modal keyboard overlap, `#9B96A4` WCAG AA contrast failures, and `BirthdayDateSelector` `320dp–360dp` truncation) materially affect the studio workflow and visual polish.
- Executing the **4-batch Consolidated Polish Implementation Plan (Section 13)** requires **zero new dependencies** and will bring CRELUNE Mobile to the editorial creative-studio standard required for the final Stage 6.3–6.7 standalone APK build.
