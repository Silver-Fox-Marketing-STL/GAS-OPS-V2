# SilverFox Marketing — GAS ShortCut OPS (Vehicle Graphic Production System)
### System Documentation | Last Updated: October 1, 2026

---

## System Status & Context

**Role:** Production — GAS ShortCut OPS 1.1 (1.0 released June 25, 2026; 1.1 = everything promoted through September 30, 2026)
**Platform:** Google Sheets + Google Apps Script (config-driven)
**As of:** October 1, 2026
**Development branch:** `main` is the single deployed branch (PROD = `main` = `bd27806`, promoted September 30, 2026). Feature work happens on short-lived `feat/*` / `fix/*` branches → DEV → merge → `scripts/promote.ps1`. Parked, unmerged branches on origin: `exp/ui-playground` (Order Desk rebuild), `spike/desk-api` (desk spike, tagged `parked-desk-spike-2026-09-30`), `feat/url-liveness` (on hold), `feature/vdp-batch-pilot` (dormant) — status in the brain `open-issues`.

GAS ShortCut OPS 1.0 (the system formerly versioned SilverFox V2, 1.0–2.13) is the deployed production system. It replaces the legacy V1 system's ~42 per-dealer functions and ~42 separate template spreadsheets with a single universal script, a single universal template, and a config-driven architecture. It runs on Google Sheets — no server or Python dependency required. The **Pipedrive integration** (v2.12) is deployed on `main`; it activates per dealer once its live config is filled in (ScriptProperties secrets, `PIPEDRIVE_SETTINGS` global rules, and the per-dealer `PIPEDRIVE` rows — including the product map, which is now the sole per-type output config).

**System Hierarchy:**
- **Legacy V1** — Legacy predecessor. Documented in `SilverFox_V1_Production_System.md`. Superseded by GAS ShortCut OPS.
- **GAS ShortCut OPS 1.0 (this document)** — the deployed production system.
- **V3 (future)** — Long-term Python-based replacement (FastAPI + React + PostgreSQL). Direction only — see `docs/GAS_ShortCut_OPS_Development_Plan.md` "V3 Direction"; the old Flask prototype doc is retired. Development paused until GAS ShortCut OPS warrants the rebuild.

---

## Changelog

| Date | Version | Change Summary |
|---|---|---|
| November 13, 2026 | 1.1+ | **Run Order: URL liveness check / dead-VDP detection (branch `feat/url-liveness`; built Sept 2, 2026, parked, brought current Nov 13).** New "🔗 Check URLs" button on the Run view (auto-fires after CAO pre-fill) calls `checkVehicleUrls(items)` with the VIN/URL pairs already held client-side (no sheet re-read) and gets back `{VIN: 'gone'\|'alive'\|'unknown'}`. Flags — never removes or blocks a run: `gone` rows render `row-warn` with "· ⚠ URL GONE"; a "Remove URL Gone (n)" button strips them via the existing dedupe rewrite. Fail-safe three-state classifier `classifyVdpResponse_` (pure): 404/410 → gone; other 4xx/5xx → unknown (bot wall / transient is not evidence); a same-host+path 3xx → followed once then unknown, a 3xx to a different path → gone (bounced to a listing page); a 200 counts VIN occurrences in the body — ≥2 → alive, 0 → gone, 1 → unknown (soft-404 detection; see LEARNINGS "Google Apps Script" for the redirect/soft-404 mechanics). Batched via `UrlFetchApp.fetchAll` (25/chunk, `followRedirects:false`, per-URL fallback on a thrown batch), capped at 200 VINs, never throws. **Second check** (`vdpRecheckVerdict_`): each first-pass `gone` is re-fetched from its original URL with redirects followed; VIN ≥2× on the final page → `alive`, a clear `gone` stays, anything else → `unknown`. **Site-change guard** (`vdpSiteChangeGuard_`, after the second check): > half of ≥ 6 definite answers `gone` → all withdrawn to `unknown` (a site change, not sold cars). Protocol-relative `Location` handled. Harness: "vdp liveness classifier" suite, 246/246. See **ViewRun.html** below. |
| November 13, 2026 | 1.1+ | **Windows XP (`luna`) theme removed (branch `chore/remove-luna`).** Nick retired the theme after the Home HUD verification pass found its Home column headings invisible again (ViewHome's ID-scoped `#view-home .home-hud-title` outranked App.html's class-only white override). Removed from the main app (`SharedUtils.html` token block + registry entry, ~25 `App.html` chrome/run-layout rules) **and** the Lot Scanner (`lot-scan/SharedUtils.html` token block + registry entry). The inert `arrange` axis (only Luna declared it; no consumer since July 21) left `Theme._axes`. A saved `luna` pref reads as `light`: `getThemePreference` in `Code.gs` (with the top-rail remaps) and in `lot-scan/Code.gs`. Registry is now 7 themes. |
| November 13, 2026 | 1.1+ | **Debt C17 + C18 (branch `feat/pending-overlap`).** C17: VIN Inbox no longer accepts the retired `processed` status (`LOT_SUB_STATUSES` = draft/submitted/discarded; legacy rows unchanged). C18: Field Codes' Source column uses the shared `.tag` (per-view `.badge` removed); Pipedrive Settings' org Change link uses `--radius-sm`; Luna's `--info` is teal so AND/OR chips differ. |
| November 13, 2026 | 1.1+ | **Overlap-aware uncommitted-runs warning (branch `feat/pending-overlap`; debt C19, C1).** Run Order's pre-run check (`rvPendingCommitCheck_`) calls `ledgerPendingOverlap(dealerKey, vins)` and warns only when the order shares cars with a finalized-but-uncommitted run, naming each run and its shared VINs; no overlap = no popup (the amber "N pending" tag stays). Fail-open as before. VIN Logs' `vinlogPreselectDealer` now refreshes the CustomSelect facade. Harness 237/237. |
| November 13, 2026 | 1.1+ | **Run ledger, step 4 (branch `feat/run-ledger-step4`; promoted 2026-11-13).** Every RUN_LOG reader decodes through the codec: `getRunsForDealer` moved to RunLedger.gs (`rlListRuns_`); `readRunLog_` returns decoded records (`ledgerLiveRuns_`) for the Home HUD, dealer summary and print schedule; `pendingRunCount_`, `getLatestOrderId` and `pushRunToPipedrive` read through the store. The VIN Logs list now shows manual-entry batches (`run_ref = manual`) as read-only rows, found with one TextFinder (`findVinLogRowsByRunRef`). Manual entry refuses the order number `test`. The one-time `backfillVinLogOrderDates()` repair is removed (last SF_VIN_LOGS writer outside the ledger). Harness 234/234. |
| November 13, 2026 | 1.1+ | **Run ledger, step 3 (branch `feat/run-ledger`; promoted 2026-11-13 with steps 1–2).** The ledger now owns every RUN_LOG write. `finalizeRun` writes its row via `ledgerFinalizeRun_` under the ledger lock, idempotent per output doc + billing group: a retry returns the existing row (`reused`), stats side-rows (`writeRunStats_`, was `writeRunLog_`) are written only for a new row, and a retry under a different deal is refused. `finalizeRunNewDeal` adopts an already-finalized row's numeric deal when the `pd_new_` cache is gone. `pushRunToPipedrive` writes col D via `ledgerSetDealId_` (re-verifies the row, re-attempted every pass); it refuses, before any deal is created or linked, to repoint a real deal or change a committed run's deal ID. SF_VIN_LOGS col E is now written as `@` text (it was parsing as a date, read back in the file's time zone). Harness 222/222. |
| November 12, 2026 | 1.1+ | **Run ledger, steps 1–2 (branch `feat/run-ledger`; not yet promoted).** New `RunLedger.gs` is the only writer of RUN_LOG status and SF_VIN_LOGS batches (debt C20). Pure codec for the RUN_LOG A–W / VIN-log A–E layouts; a store seam (`rlSheetStore_` real adapter + `test/ledger-fake-store.js`). Commit / rollback / delete / manual entry moved behind one script lock (`ledgerCommitRuns`, `ledgerRollbackRun`, `ledgerDeleteRun`, `ledgerManualEntry`); views send only a run reference, never VINs or dates. **SF_VIN_LOGS gains col E `run_ref`** (append-only; header written lazily) so rollback removes exactly one run's batch — replacing the old "newest batch for this deal id" match, which on the 7 live deals with 2+ committed runs would have removed the newer run's VINs. Untagged legacy batches roll back only when unambiguous, else refuse. Removed: `commitRunToVINLog`, `commitLatestRun`, `commitRunRows`, `rollbackRunFromVINLog`, `getCommittedAt`, `deleteRun`, `manualCommitToVINLog`. ADR-0001; GLOSSARY.md. Harness 203/203. |
| October 22, 2026 | 1.1+ | **Hotfix: v2 deal PATCH rejected the v1 Owner key `user_id` — PROMOTED (`/exec` @104 = `promote 6758147`).** The first PROD order after the v2 promote failed at the fields stage ("Parameter 'user_id' is not allowed for this request", deal 5326). Rules store `/dealFields` keys, and that list is v1-only, so a SYSTEM-field rule carries its v1 name. `pdDealPatchBody_` now renames v1 system keys (`PD_DEAL_V1_TO_V2_KEY`: `user_id` → `owner_id`) and coerces relation ids to `Number`; `pdFlattenDealFields_` aliases `owner_id` back to `user_id` for if_empty reads. Saved rules unchanged. Harness 158/158. Fixed in a sibling worktree off `main` (in-flight `feat/commission-tracker` untouched); DEV push skipped — `PdFake` accepts any body. Deal 5326 retry completed. `pipeline`/`label` (v2 `pipeline_id`/`label_ids`) deliberately unmapped until confirmed live. See **Pipedrive Integration → API v2 migration**. |
| October 21, 2026 | 1.1+ | **Pipedrive API v2 migration merged to `main` (`4b1cd35`, DEV @86); standalone `eom-viewer/` gets a DEV twin + the in-process Pipedrive fake, and is PROMOTED (@15).** `feat/pipedrive-api-v2` merged `--no-ff`; main-app DEV pushed + bumped (Dev OPS Deploy @86). The viewer got a second Apps Script project "DEV_SF EOM Report Viewer" (`eom-viewer/.clasp.json` = DEV default, `.clasp.prod.json` = PROD, own `.claspignore`), a scriptId-keyed `ENV_IDS` resolver (DEV → `DEV_SF_EOM_REPORTS_INDEX`, unregistered id throws, " (DEV)" title suffix), and — per Nick, no PD credentials in any dev project — the main app's `PdFake.gs` as a harness-guarded byte-copy wired in off prod (`cvSecrets_` fake settings, `cvGetJson_` → `cvFakeJson_` → `pdFakeFetch_`, deal products → `pdFakeEomProducts_`, probe skipped; zero API traffic). New harness suite `standalone eom-viewer` (viewer runs in its own vm context) → 156/156. New Nick-run `scripts/promote-eom-viewer.ps1` (promote.ps1 gates) pushed the viewer to PROD: deployment **@15 = `promote eom-viewer 1ddc69a`**; Nick confirmed the live Current pull renders — the migration's first verified live v2 reads. **Main app promoted the same day: PROD `/exec` @103 = `promote e8eb8f7`** (Code.gs / PdFake.gs / views verified byte-identical to `main` by clasp pull + blob hash; root `.clasp.json` restored to DEV). Remaining live acceptance = checklist items 1, 2 (first real New Deal / Existing pushes) and 4 (Home HUD `eomOrders`), observed on Nick's next production runs. See **Pipedrive Integration → API v2 migration** and `docs/dev-environment.md`. |
| October 9, 2026 | 1.1+ | **Pipedrive integration migrated off the out-of-support API v1 endpoints (branch `feat/pipedrive-api-v2`).** Pipedrive's Aug 1, 2026 out-of-support notice covers every v1 deals/organizations/persons/products/pipelines/stages/search endpoint; the fourteen call sites here (deal create/read/PATCH, deal products, catalog, org list/search, EOM deals/products/stages, Home HUD org counts) now hit `/api/v2`. `pdFetch_` defaults to v2; v1 survives only for field-definition lists, `/users` and `/files`. Deal custom fields travel under `custom_fields` in v2 value shapes (monetary `{value,currency}`, set `[ids]`); EOM reports resolve org/person/owner names + catalog in batched `?ids=` reads (`eomBuildContext_`) because v2 embeds neither. `PdFake.gs` fixtures and the standalone `eom-viewer/` mirrored. See **Pipedrive Integration → API v2 migration**. |
| October 1, 2026 | 1.1 | **Release 1.1 cut in `CHANGELOG.md`** — every `1.0+` row below (June 25 → September 30, 2026) is now the `[1.1] — 2026-09-30` release; `[Unreleased]` starts empty. Docs-only housekeeping in the same change: `HANDOFF.md`, `docs/ponytail-audit.md`, `docs/targeting_rules_migration.md` (archived in the brain: `04-Archives/targeting-rules-migration.md`) and the shipped scanner-batch-note superpowers spec/plan removed; `.gitignore`'s `2026-*.md` rule anchored to the repo root (it had been silently ignoring dated docs under `docs/superpowers/`); stale header dates and the dead V3 doc reference fixed here; Development Plan's June branch snapshot replaced with a pointer to the brain backlog. Live-environment audit the same day confirmed PROD = DEV HEAD = `main` and EXP = `spike/desk-api` byte-for-byte; Lot Scanner PROD was found still at the September 11 promote (`e0c0d78`); Nick ran `promote-lot-scan.ps1` the same day → scanner `/exec` @25 (`promote lot-scan e447d8a`), verified byte-identical to `main:lot-scan/` — the September 22–23 photo-loss / Safe-to-close fixes are live. |
| September 30, 2026 | 1.0+ | **Compare Lists view + Run Order prior-order hover (branches `feat/dupe-order-history`, merged `0094659`; `feat/compare-lists`).** (1) Run Order: hovering an "ALREADY PRINTED" status lists the prior orders (+ dates) the VIN/stock was logged under — `getLoggedIdentifiers` now also returns `history` (identifier → `[{order, date, dealer}]`), built by the pure `appendVinLogHistory_` (VIN-log cols A–D; date = order_date, else committed_at, as a `yyyy-MM-dd` string). (2) New sidebar view **Compare Lists** (`ViewCompare.html`, prefix `cl`), two modes. Both first call `getCompareListData(dealerKey, ids)` on every entry (split on whitespace/commas, uppercase, deduped), which resolves each against SCRAPERDATA + VIN-log history via the pure `resolveCompareIds_` (VIN-first, then stock; history merged across id/VIN/stock). The client (`clBuild`) then canonicalizes each entry to its resolved VIN (unresolved entries keep their own text), merges rows that hit the same vehicle, and groups: **Compare two lists** → A only / In both / B only (lookup-then-compare, so a VIN matches its own stock #); **Look up list** → Found / Not found (stock #s → VINs for Run Order). Dealer picker has `*ALL*` (`COMPARE_ALL_DEALERS`) = full SCRAPERDATA + every VIN-log tab, stamping dealer names. Inventory read fails LOUD; a missing log tab = no history. Copy VINs / Copy as table (TSV) per group. Read-only — never writes the VIN log. |
| September 23, 2026 | 1.0+ | **Screenshot-audit UI fixes (branch `fix/ui-audit-quick-wins`; `fb7d780`, `d863182`, `7a88a4e`, `b45711e`, `8c812b9`, `3658f3a`).** Highest-impact finding: Run Order's Inventory match table ✕ column (per-row remove + the "Remove Duplicates" control) slid off-screen once Features/editable columns pushed the table past 1440/1920 width, with no scroll hint. `th#rvXHead`/`td.rv-x-cell` are now `position: sticky; right: 0` (th `z-index: 2`) so the table scrolls UNDER the pinned column; pinned cells keep an opaque `var(--bg)` base and re-apply their row tint as a `background-image` layer (dark themes' `.row-dup`/`.row-warn`/hover tints are translucent rgba and would otherwise bleed scrolled content through); `rvUpdateScrollCue()` toggles `.rv-more-right` (left shadow) on scroll/resize/render. Follow-up: the "Remove Duplicates" button moved out of the ✕ header cell (it had capped/auto-widened that column — fine unpinned, but an opaque strip hiding a data column once pinned) into the "Inventory match" label row, right-aligned above the ✕ column. New shared `--th-bg`/`--th-fg` tokens give `.table-u th` a surface-tint header in the dark-family themes instead of the fixed inverted near-white bar (light themes unchanged; Import's snapshot-table header re-declare now reads the tokens too). New shared `.file-pick` recipe (SharedUtils) themes the native `<input type=file>` chrome — used by Import and Data Sources. Also: VIN Logs runs-table column rebalance + SPLIT badge on its own line; Home tile auto-fit; CAO caret size fix; Encarta flat-secondary bevel fix; form controls take the body font in Dealer Rules; Run Order flow-zone empty-state placeholder (CSS-only `:has()`). Harness green (134/134); verified by pixels across light/dark/gruvbox/encarta/luna at 1440 and 1920. See **Unified Component Layer** and the Run Order match-table notes below. |
| August 12, 2026 | 1.0+ | **Add Dealer wizard + FEATURES double-render fix (branch `feat/add-dealer-wizard`; merged `56b61b2`).** (1) **Add Dealer wizard** (System Settings → Add Dealer, `ViewAddDealer.html` + Code.gs **SECTION 35**) — a 3-panel flow (Basics → Review & Create → Setup Checklist) that provisions a dealer end-to-end. `getAddDealerBootstrap` returns existing keys, inactive dealers (resume strip), live scraper locations, the unconfigured-location diff, the next ORDERS column preview, and the derived QR parent in one round trip. **`createDealer` is an idempotent ensure inside ONE script lock** — ORDERS column at **max+1** (`ndNextOrdersCol_`, dealer-name header, `@` format), DEALERS row **`active=FALSE`** with the baseline `filtering_rules`, SF_VIN_LOGS tab (`ORDER_ID \| VIN \| committed_at \| order_date`; an **orphan tab is reused with its history**), and a QR folder find-or-created under the parent derived from an existing dealer's `qr_folder_id` (**never Drive root**) — so it doubles as the checklist's "Create Missing Pieces" repair action; per-artifact failures are recorded in `steps[]`, not thrown. **`getDealerChecklist`** is a sheet-reads-only completeness probe mirroring the run's real gates (blocking: `dealers_row`, `orders_col`, `vin_log`, exact-match `scraper_location` probe, `filtering_rules`, `pipedrive_org` PRIMARY row, `product_map` via `validateProductMapForRun_` over the allowed types; `qr_folder` **warn-only** per `runNeedsQR_`); **`activateDealer`** re-runs it **server-side** before flipping DEALERS col L. Pipedrive items hand off to Dealer Rules via new `rulesOpenDealer(key,name,tab)` (client-side injection of the inactive dealer into the active-only dropdown + `CustomSelect.refresh`). (2) **`importScraperData` now returns `unconfiguredLocations`** — a fail-soft diff of the review's live locations against DEALERS col J across **ALL** rows — rendered as an import-review warning banner with prefilled "Add dealer →" jumps. (3) **Fixed: `FEATURES:<header>:edit` no longer double-renders** — see **CSV Schemas → Editable columns**. Harness 125/125. See **Adding a New Dealer**. |
| July 22, 2026 | 1.0+ | **Run Order WILL-BE-FILTERED flag (branch `feat/run-filter-flag`).** The Inventory match table now flags found rows the run's filtering rules would remove (amber `row-warn` tone, "· ⚠ WILL BE FILTERED (reason)" in the status cell, "N will be filtered" in the match line) — previously such a VIN looked like a normal found row and silently vanished at runDealer step 8.5. Checking **Bypass filtering rules** clears the flags live (re-render on checkbox change). Server: `getDealerVinData` gains a `filtered` `{VIN→reason}` map via new pure `buildFilteredVinMap_` — the SAME `applyFilteringRules_` engine + `'run'` phase the run uses, so the flag cannot drift from run behavior; fail-safe `{}`. Harness 92/92. |
| July 21, 2026 | 1.0+ | **Order Drafts + Workflows-card removal (branch `feat/order-drafts`; merged `92df6b4`; deployed).** Per-user persistent drafts of in-progress Run Order work (typed VINs, per-row FEATURES text, editable-column edits, bypass checkbox) — autosaved on dealer switch, nav-away (new `VIEW_LEFT` registry), 15 s debounce, or a **Save draft** button; one draft per (user, dealer), last-write-wins in a new **`DRAFTS`** tab of SF_SYSTEM_MASTER (epochMs, never Dates). A Drafts band restores work (`runPrefillFromInbox` idiom); a successful run deletes the dealer's draft; a Home HUD "📝 N drafts" chip piggybacks `getHomeHud.draftCount`. Server `saveRunDraft`/`getMyRunDrafts`/`deleteRunDraft` all fail quiet; harness 90/90. Closes the pre-run typed-work-wiped-on-switch hole `discardPendingGuard` never covered. **Also removed** the Home Workflows launcher cards (redundant with sidebar/Start nav; grid now `status → hud`; the `arrange` theme axis stays but is now inert). See **Order Drafts** + **Home HUD**. |
| July 21, 2026 | 1.0+ | **VIN Inbox live VIN checking + card de-clutter (branch `feat/vininbox-live-check`; merged `b0ffebd`).** The card's validity/inventory tags, vehicle line, warning border, and batch "N valid" chip update as you type (one `getDealerVinData` preload per dealer + a client twin of `isValidVin_`); blur/Enter persists via `updateVinSubmissionStatus` with no full reload; the **Re-check** button, header VIN, and per-card email·timestamp are gone. |
| July 21, 2026 | 1.0+ | **Run Order dupe guard (branch `feat/run-dupe-guard`; merged `7427cf4`).** The Inventory match table flags rows whose VIN/stock already appears in the dealer's VIN log (`row-dup` danger tone, "· ALREADY PRINTED", count in the match line), with a per-row ✕ remove and a "Remove Duplicates (N)" header button. Server `getLoggedIdentifiers(dealerKey)` reads VIN-log col B, fails safe to empty; the VIN-logs-never-written-automatically invariant is untouched. |
| July 21, 2026 | 1.0+ | **Targeting operators `starts_with` / `not_starts_with` (branch `feat/starts-with-filter`; merged `b84346c`).** Case-insensitive prefix match in `conditionMatches_` + the Rules editor dropdown, same empty-value fail-safe as `contains`. First use: Weber Chevy drops stock numbers starting with "W". Harness 88/88. See **Filtering Rules → Targeting rules**. |
| July 21, 2026 | 1.0+ | **Today's Print Schedule band on the Home HUD (branch `feat/print-schedule`; merged `9db91b7`).** Each dealer's PRIMARY Pipedrive org carries a "Print Schedule" multi-select field; `getPrintSchedule` (Section 31) renders the dealers scheduled today and not-yet-run, with the System-Stats "Today" group becoming per-dealer printed cards. Field key auto-discovered then persisted; one batched v2 org list, org→days cached 6 h; RUN_LOG-derived fallback survives a Pipedrive outage. See **Home HUD → Today's Print Schedule band**. |
| July 20, 2026 | 1.0+ | **Billing CSV attach + per-schema CSV folder export (branch `feat/billing-csv-export`; merged `24bfdd5`).** The Pipedrive deal's billing artifact switched from the formatted billing **PDF** to a **CSV of the live BILLING tab** (`attachBillingCsvToDeal_`); runDealer step 14b auto-exports every CSV* tab as a real `.csv` into the output folder. The ~370-line billing-PDF machinery (`buildBillingPdfTab_` et al.) was **deleted** — any remaining billing-PDF prose is superseded. See **Pipedrive → Billing CSV attach**. |
| July 16, 2026 | 1.0+ | **FEATURES column + VersaWorks schema/header overrides + editable columns + Run Order layout rework (branch `feat/features-column`; merged `cca8232`).** `FEATURES` field code → ORDERMATCH col W (first user-typed CSV column, required per-row when the schema demands it); CSV_SCHEMAS cells gain `CODE:HEADER[:edit[N]]` syntax (`parseSchemaCell_`) so a header can print a VDP field name and a column can be made user-editable pre-run (`computeEditSeed_`/`csvCellValue_`); QR generation is now schema-gated (`runNeedsQR_`). Run Order relaid out (rail retired → top-center flow zone; deal-id fields moved to the finalize cards). New field codes `MODELTRIM` (X/24), `MV_PRICE` (Y/25) via the FIELD_CODES overlay. Harness 84. See **CSV Schemas**, **Field Codes**, **ORDERMATCH**. |
| July 10, 2026 | 1.0+ | **Themes go palette-only + VIN Inbox redesign + create-order-from-batch + Home→HUD dashboard rework (branch `feature/ui-theme-vininbox`, not yet merged — `e9d6cf5`, `3d4f7d5`, `f59ff90`, `bfe3893`, `adc4c66`).** (1) **Themes are palette-only.** "Top Rail"/"Top Rail — Dark" themes deleted (`getThemePreference` remaps a saved `top-rail`→`light`/`top-rail-dark`→`dark` at read time, no write-back); "Gruvbox Rail"→**Gruvbox** and "Slate — Icon Rail"→**Slate** demoted to pure recolors (ids kept — persistence keys); the "Auto — follow the theme" nav option is gone (a stale saved `'auto'` falls back to Sidebar via the `UI_NAV_LAYOUTS_` allow-list); **Auto-Hide Navigation removed end to end** (`ui_autohide` property, `UiPrefs.autohide`/`setAutohide` in both SharedUtils copies, the `initialAutohide` template var); new **"Icon Rail"** nav layout in UI Settings (`ui_nav_layout='icons'` → `data-nav="icons"`, formerly reachable only via the Slate theme or Auto-Hide); the orphaned `data-shell="right-rail"` CSS is deleted; **`--fs-lg: 16px`** now defined in both SharedUtils token scales (closes a July 8 known-gap). (2) **VIN Inbox restyled to the EOM-report idiom** (deliberate `eomr-*` class reuse — EOM restyles propagate here by intent); `getVinSubmissions` now returns a formatted `ts` (`"EEE MMM dd yyyy h:mm a"`) plus a numeric `tsMs` the client sorts on (was `Date.parse` of the display string); the per-row **"Processed" button/`viProcess` removed** (server `'processed'` status plumbing retained for `sweepLotPhotos`/history). (3) **"Copy valid VINs" replaced by "Create order"** (`viCreateOrder` → `navTo('view-run')` + `runPrefillFromInbox(dealerKey, vins)`, mirroring the `vinlogPreselectDealer` precedent — synchronous `change` dispatch + `CustomSelect.refresh` to sync the facade); `window.viPendingBatch` cross-fragment state; once every result card resolves with ≥1 finalized, `runNotifyBatchIfDone_()` (hooked into `onFinalizeResult_` + `markCardAbandoned`) prompts once to discard the source batch via the bulk `updateVinSubmissionStatuses`. Dealer switch / guard-cancel / all-abandoned run clears the pending link (fail-safe — batch rows stay in the inbox). (4) **Home reworked from a raw DASHBOARD-grid dump into a HUD** (Code.gs Section 34 — `getHomeHud`, `getDealerSummary`, `getInventorySnapshot`, all read-only/client-callable): status strip + workflow cards stay; below them, an **All-Time** strip, **Today**/**This Week** stat tiles, and a **Dealer Focus** card (dealer picker → inventory, run stats, latest run, EOM open-order count — each fail-soft independently). `getDashboardView` is **retired** (zero callers); the DASHBOARD sheet and `refreshDashboard_` are unchanged — `getInventorySnapshot` now slices the sheet's inventory block for a new **Inventory Snapshot** table on the **Import Data** view's right column instead. See **Theme System → UI Settings**, **VIN Inbox (office)**, and **Home HUD** below. |
| July 9, 2026 | 1.0+ | **Lot Scanner order-flow rework — capture/batch/send scanner + office-side OCR (branch `feature/scanner-order-flow`; merged to `main` July 9, 2026).** The real-time synchronous-OCR capture is replaced by an **order session**: **Start New Order** locks the dealer, then **tap-per-photo** (`<label>`+file input — `getUserMedia` is policy-blocked in the GAS iframe, and an async `.click()` on the input is silently blocked on iOS) → serial **ZXing** decode → **5-wide** parallel upload pool → an opportunistic **serial committer** writing incremental **`status=draft`** rows (idempotent by `photo_file_id`, script-locked) → **Finish / Finish & Send** (failed-photo drain guard) → **Drafts** tab. **OCR is now entirely office-side + manual:** the scanner's per-user `drainOcrQueue` time trigger (it stalled in the field) is gone and its manifest drops the Advanced Drive service; the main app's **`runInboxOcr`** (Code.gs Section 32, Drive v2) processes up to **15 queued submitted rows per click** from a **"Run OCR (N queued)"** button, **re-verifying each row's `submission_id` before each write** (the scanner `deleteRow`s on discard and `LockService` can't coordinate across the two projects). **VIN Inbox shows submitted rows only** (drafts stay field-owned until **Send to office**), **grouped by `batch_id`**; blank legacy status counts as `submitted` so the client count and server pass agree. **Photos moved to a Shared Drive** (`LOT_PHOTOS_FOLDER_ID` — org-owned → role-based trash, crew needs **Content Manager**, the fix for owner-only My-Drive trash); discard AND processed **best-effort-trash the photo** (`trashLotPhoto_`; untrashable = counted/surfaced, non-fatal; rows retained, `photo_file_id` never blanked) + a `sweepLotPhotos()` backlog utility. Dealer-subfolder creation is **double-checked-locked** (the 5-wide pool raced find-or-create → two subfolders). Drafts gains **Add more photos** (resumes a batch into capture) / **Delete batch**; a no-barcode row shows a neutral **"office reads VIN"** badge (OCR-era Re-check UI + debug/PROBE panels removed). **`submitVinPhoto` is now a throwing deprecation stub** (crew prod pinned to the old client until repoint). `SF_LOT_SUBMISSIONS` schema **unchanged** (22 cols; `LOT_SUB`/`LOTC` maps agree). See **Lot Scanner — on-lot VIN photo capture** below. |
| July 8, 2026 | 1.0+ | **Unified Component Layer — canonical buttons/pills/tags/table (branch `ui-unification`; merged to `main` July 8, 2026, `707998c`).** A per-view CSS dialect audit found 6 button-class dialects, 3 pill radii, 4 table-header recipes, and 3 focus-ring variants across the 12 views — each view had independently reinvented the same primitives because per-view `#view-xxx` scoping made the drift invisible. Fix: **one unscoped canonical class layer** in `SharedUtils.html` (SuperDesign "variant 1" spec) — `.btn-primary/-secondary/-ghost/-danger`, `.pill` (+ per-type `.active` fills), `.tag` + `.tone-success/-danger/-warning/-info/-neutral`, `.table-u` (sticky inverted header, hover row, `.row-danger`, `td.mono`) — plus a new `--font-mono` token (fixes a previously referenced-but-undefined var). All **12 views migrated**: markup renamed onto the canonical classes and the old per-view dialect CSS **deleted** (unscoped classes are lower-specificity than any surviving `#view-xxx` rule, so a rename without deletion silently no-ops); all three focus-ring literal variants and 4px pill-radius literals consolidated onto `var(--focus-ring)`/`var(--radius-sm)`; `color:#fff`/`white` on accent buttons → `var(--on-accent)`; EOM + VIN Inbox's stale mismatched `var(--token, hex)` fallbacks stripped. **Encarta's stale `#view-run #vinDataTable th` retargeted to `.table-u th`** so every unified table gets the Win95 flat-header treatment, not just Run Order — full audit of Encarta/Luna theme-override selectors against the renamed classes found no other stale couplings (a theme's `!important` block is an independent, silent coupling point that a class rename must keep in sync). **Two features bundled in the same branch:** targeting-rule visual nesting (Dealer Rules → Filtering Rules — depth-cycling rails, alternating row surface, CSS-only AND/OR chips via `:has()`) and VIN Inbox collapsible `<details>` batches + a serial "Discard batch" action. **Known open items, not addressed:** `--fs-lg` still referenced-but-undefined (ViewVinInbox, ViewEndOfMonth, `lot-scan/Capture.html`); Encarta renders the new AND/OR chip identically in navy for both states; Home's dashboard table now has sticky section headers as a side-effect of the shared table recipe. See **Unified Component Layer** below. |
| June 28, 2026 | 1.0+ | **Lot Scanner — on-lot VIN photo capture (standalone app) + VIN Inbox (`feature/lot-vin-scanner`).** A **second, standalone Apps Script web app** (`lot-scan/` — its OWN script project + deployment + scopes, not sheet-bound) for the field crew to build vehicle lists by photographing VINs on a dealer lot — a complement to CAO. It connects to the main system **by shared data IDs only** (no runtime code sharing; reused helpers are deliberate copies): reads `SF_DEALER_CONFIG` (dealers) + `SF_SYSTEM_MASTER` SCRAPERDATA (to match a VIN), and writes to a dedicated **`SF_LOT_SUBMISSIONS`** sheet + a **"SF Lot Submissions"** Drive folder (per-dealer photo subfolders), both created by **`setupLotScannerResources()`**. Files: `lot-scan/Code.gs`, `lot-scan/Capture.html`, copied `lot-scan/SharedUtils.html`, `lot-scan/appsscript.json` (web app `executeAs: USER_ACCESSING`, `access: DOMAIN`; Advanced **Drive** service v2). **Two capture paths:** **📷 Scan a VIN (camera)** = real-time/synchronous — client decodes the barcode (**ZXing**, 2D Data-Matrix/QR/PDF417 first then 1D Code 39/128) then `submitVinPhoto` (Drive save → native Drive OCR → VIN parse/validate → dealer match) writes a `status=submitted` row, and the result panel shows ✅ in inventory / ⚠️ valid VIN not in this dealer / ❌ no VIN (on the **2nd consecutive fail** also "Submit photo only"); Retake = `discardSubmission`. **⬆ Upload batch (gallery)** = asynchronous — **parallel uploads (5 at once, Drive-only `uploadPhotoOnly`) + a serial chunked committer (`commitQueuedBatch`, 10/call)** write `status=draft, ocr_state=queued` rows, then **`ensureOcrTrigger`** installs a **per-user, self-deleting 1-min time trigger** (`drainOcrQueue`, runs as that user → their OCR quota; ~8/run, rate-limit backoff) that OCRs in the background and **emails a `MailApp` summary** when the user's queue drains. **Drafts (field) + Inbox (office) — "Both":** the scanner's **Drafts** tab (`getMyDrafts`, grouped by `batch_id`, collapsible/collapsed-by-default, with `sendDraftBatch` / `discardBatch` / `getPhotoDataUrl` photo-view) and the main app's new **VIN Inbox** view (`ViewVinInbox.html` + Code.gs **Section 32**: `getVinSubmissions` / `updateVinSubmissionStatus`) — the office reviews open work (`draft`+`submitted`) grouped by dealer with a per-dealer **Copy valid VINs** to paste into Run Order. **`SF_LOT_SUBMISSIONS` = 22 cols** (`…|batch_id|ocr_state`); `status` = draft\|submitted\|processed\|discarded, `ocr_state` = queued\|done\|failed. **Setup pending before live use** (run setup, paste `LOT_SUBMISSIONS_SHEET_ID` into both projects, enable Drive API, deploy, grant the crew access). See **Lot Scanner — on-lot VIN photo capture** below. |
| June 28, 2026 | 1.0+ | **UI Settings (per-user nav layout) + mobile/responsive layer + dropdown hardening (`feature/theme-presets`, committed `a27424a`; frontend + 2 Code.gs fns).** New **UI Settings** view (`ViewUiSettings.html`, under System Settings) — per-user prefs layered **on top of** the theme: a nav-layout chooser (**Left Sidebar / Top Rail / Bottom Rail (new) / Windows Start Menu (new** — bottom taskbar + Start popup + live clock `#startClock`**)**) + an **autohide** toggle (icon rail). Persisted per Google account via **`getUiPrefs()` / `saveUiPref(key,value)`** (Code.gs, UserProperties `ui_nav_layout`/`ui_autohide`, validated against `UI_NAV_LAYOUTS_` — off-list → `auto`); injected pre-paint as `window.UI_PREFS` and applied by **`UiPrefs.applyOverrides()`** (a user pick **overrides** the theme's `data-shell`; "Auto" follows it). System Settings nav-group now **collapsed by default**. **Mobile/responsive layer:** `data-viewport="mobile"` set automatically at **≤760px** (head pre-paint + a `matchMedia` listener in SharedUtils); on mobile **every theme uses the start-menu taskbar nav** (`applyOverrides` forces `data-shell="start-menu"`), the grid-skeleton views **stack to one column**, dense tables get horizontal scroll, the **Pipedrive product table reflows to one card per type** (`<td data-label>` + CSS `::before`), VIN Logs / Normalization tables shrink-to-fit, Run Order goes full-page scroll with a min-height VIN box; linear views (Norm/Field Codes) stay non-gridified (JS-computed height). The start-menu taskbar uses a **48px-left / 28px-right inset** to clear iPhone rounded corners (the `viewport-fit=cover`/`env(safe-area-*)` approach was tried + reverted). **CustomSelect dropdown hardening:** `enhance()` survives a select's inline `onchange` firing on iOS re-parent (detach/restore the attribute during the DOM move); **grow-flex (`flex:1`) selects fill their slot** instead of collapsing to `0 0 0%`; selects **re-enhanced on view show** (`navTo`); a shared native `<select>` base; **`text-size-adjust:100%`** pinned (iOS per-container font-boosting); and the **root cause of "tiny dropdown options"** — the `.cs-*` widget sets its padding **`!important`** because 5 view scopes carry a wildcard `#view-xxx * {padding:0}` reset (specificity 1,0,0) that zeroed the injected widget's padding. **Removed** the non-functional **"Close SilverFox"** buttons (nav item + 3 view footers; `exitApp` kept for the Run Order Cancel). **Fixed** Pipedrive Settings **"(unknown domain)"** — `getPipedriveSettingsBootstrap` now returns `domain`. See **Theme System → UI Settings, Mobile layer, and Dropdown enhancer** below. |
| June 27, 2026 | 1.0+ | **Theme system: reusable structural axes + grid-area page skeletons + "Windows XP" (`feature/theme-presets`, committed `a27424a`; frontend-only).** `SharedUtils.html` + `App.html` + ViewRun/ViewHome/ViewVinLog/ViewImport/ViewPipedriveSettings. A theme is still a **single curated pick** (one `data-theme` slug, persisted unchanged via `saveThemePreference`/`isThemeSlug_`), but it now composes optional reusable **AXES** declared in its `Theme.themes` metadata. `Theme.apply()` + **`Theme.reflectAxes(id)`** write each onto `<html>` as `data-<axis>`; an axis the theme omits is **removed → its default**. Reflection runs **pre-paint** (a `reflectAxes(current())` call at the end of the `SharedUtils` `<script>`, which `App.html` includes before `#appRoot`) → no flash. Axes (`Theme._axes`): **`data-shell`** (top-rail / right-rail; App.html), **`data-density`** (compact / spacious; SharedUtils tokens), **`data-shape`** (sharp / flat; SharedUtils tokens), **`data-nav`** (icons; App.html), and **NEW `data-arrange`** (page layout). *(`data-arrange`, **not** `data-layout` — `data-layout` is already used on each `.view` root for content-width tiers.)* **Grid-area page skeletons (the big new capability):** four views' top-level layout parents became `display:grid` with named `grid-template-areas`, each section assigned a `grid-area`, the **default template reproducing today's layout exactly (no-op)** — ViewRun `.rv-body` (`"vin table rail"`), ViewHome `.home-scroll` (`"status"/"wflabel"/"cards"/"dashhead"/"dash"`), ViewVinLog `.layout` (`"main side"`), ViewImport `.import-cols` (`"left right"`); a theme rearranges a page by redefining the template under `[data-arrange="…"] #view-xxx` (reusable) or `[data-theme="id"] #view-xxx` (bespoke), **no markup/JS change, backend-safe**. ViewPipedriveSettings `.ps-scroll` stays flex-column (`order:`-able; dynamic card count); ViewNorm/ViewUtilities/ViewFieldCodes are deliberately **not** gridified (height-calc JS + linear workflow). **Element-size tokens** in base `:root` (defaulted to current literals = no-op): `--shell-header-h:46px`, `--shell-sidebar-w:210px`, `--brand-fs:17px`, `--rv-vin-w:250px`, `--rv-rail-w:280px` — now referenced by `#appHeader`/`#sidebar`/`.app-brand`/`.rv-body` so a theme can resize chrome with zero per-view CSS. **Theme set cut to 9 + Luna = 10:** kept Light, Dark, Top Rail, Top Rail — Dark, Midnight HC, Encarta, Sage, Gruvbox Rail, Slate — Icon Rail; **removed** Dark — Dense, Cyberpunk, Solarized Light, Sepia, Slate (standalone), Solarized Dark, Nord, Gruvbox (standalone), Rosé (the gruvbox/slate palette blocks stay, reused by the `-rail`/`-icons` variants; the Cyberpunk shell block + the Rajdhani Google Font removed). **New theme "Windows XP" (`luna`, `{arrange:'desktop'}`)** — the first showcase: palette/token block in SharedUtils (Luna blue `#316ac5`, beige `#ece9d8` controls, white client, Tahoma/Trebuchet system fonts — no webfont, 3px radius, `--shell-header-h:30px`); a window-frame chrome block in App.html (blue-gradient title-bar header, rounded-top white window over a blue desktop `#appRoot`, green taskbar footer, glossy grey buttons, sunken inputs); visibly **rearranges two pages** — Home → a grid of large captioned desktop icons over the blue desktop (`data-arrange="desktop"`), Run Order rail → the **left** as an Explorer task pane (one line via the grid skeleton: `grid-template-areas:"rail table vin"`). See **Theme System** below. |
| June 26, 2026 | 1.0+ | **Run Order live VIN table + Transcription page retirement (`feature/run-order-vin-table`).** New **`getDealerVinData(dealerKey)`** (backend, fail-safe `{}`) returns a dealer-scoped `{VIN: {year,make,model,type,stock,status}}` map; new **`buildVinDataMap_(rows)`** (pure helper) builds it. The Run Order view is **redesigned (Option B):** a top control bar holds all pre-run controls; the body splits into a narrowed VIN textarea + a **live inventory table** (debounced client-side lookup — hit rows show Year/Make/Model/Type/Stock/VIN/Status, miss rows show red "not in this dealer", a count strip tracks found/not-found) + a reserved right rail that holds the existing CAO report/progress bar/finalization cards flow. All existing element ids preserved; no server function signatures or run/CAO/finalize logic changed. Verified across **8 themes** (Light, Dark, Dark—Dense, Top Rail, Top Rail—Dark, Midnight HC, Cyberpunk, Encarta) using tokens-only styling; explicit Encarta coverage added for the new elements. **`ViewTranscription.html` retired** — view file, sidebar nav item, and include removed; `getTranscriptionVins()` removed from Code.gs. The TRANSCRIPTION sheet tab is unchanged. |
| June 25, 2026 | **1.0** | **GAS ShortCut OPS 1.0 — release declaration.** The bridge system (versions 1.0–2.13) is hereby the stable, deployed v1.0. The system formerly versioned **SilverFox V2** is renamed **GAS ShortCut OPS** (SilverFox Marketing's Vehicle Graphic Production System) and promoted from "Near Production (Final Bug-Hunt Testing)" to **Production**. `main` is the single deployed production baseline; the version-history rows below (2.13 down to 1.0) are retained as the historical record. No code/menu/.gs/.html change — a documentation rename + status promotion. (The live Apps Script menu label remains "SilverFox V2".) |
| June 25, 2026 | **2.13** | **Dynamic vehicle-type registry — MERGED TO `main` (deployed + active).** Vehicle **type** was a hardcoded four (`New`/`PO`/`CPO`/`CPO-EL`) baked into ~14 sites; it's now a **dynamic registry** (built-ins + user-added types) so new types can be added on the fly from the Dealer Rules screen and are recognized everywhere — Allowed-Types/CAO pills, seasoning, the Pipedrive product picker, billing, line items, and analytics. Backend Code.gs + UI `ViewRules.html`/`ViewImport.html`. With no extra types added the registry falls back to exactly the canonical four, so behavior is byte-identical to before. (1) **Storage + single source of truth:** new `CANONICAL_TYPES = ['New','PO','CPO','CPO-EL']`; extras stored as a JSON array in **`PIPEDRIVE_SETTINGS`** key **`vehicle_types`** (`PD_VEHICLE_TYPES_KEY`). **`getCanonicalVehicleTypes_()`** = de-duplicated union (built-ins **always first** + stored extras), cached per execution — **fail-safe** (built-ins present even if the stored value is missing/partial/malformed; a stored value can only ADD, never drop/reorder). `PD_TYPE_KEYS` **removed**, folded into `CANONICAL_TYPES` + **`CANONICAL_BILLING_FIELDS`** (canonical type → legacy billing-field names). Client-callable `addVehicleType(label)` (validates: non-blank, ≤40 chars, no case-insensitive dup, rejects reserved billing labels — "Total Ordered"/"Total Duplicates"/etc. and any "… Dupes"), `removeVehicleType(label)` (guarded), `getVehicleTypes()`. (2) **Backend dynamic, fixed logs untouched:** `readBillingTotals_` returns a **`byType:{<type>:{gross,dupes}}`** map AND keeps the legacy `totalNew/…/cpoElDupes` fields (derived via `CANONICAL_BILLING_FIELDS`) → **RUN_LOG cols G–N + ORDER_STATS byte-identical**; `buildLineItems_`/`bySourceToBilling_` read `byType` (qty still **GROSS**); `renderBillingSheet_` `TYPE_ORDER = getCanonicalVehicleTypes_()` ("⚠ unexpected type" now = in the data but not registered); `buildTypeRulesFromProductMap_` replaced its hardcoded `['CPO-EL','CPO','New','PO']` with **sort-by-length-descending (longest match first)** — generic substring safety for `matchRule_`. (3) **UI (`ViewRules.html`):** Allowed-Types + CAO pills + seasoning dropdown render from the registry (`renderTypePills`); **"+ Add type"** (`addNewType`) + **× on user-added pills** (`removeTypeFromPill`, guarded; built-ins protected), type read from the pill's `data-type` (apostrophe-safe). Product picker **filtered to the dealer's Allowed Types** via `pdEffectiveTypes()` (none selected = all); a hidden type's mapping is **preserved automatically** because `buildProductMap_` serializes the MODEL (`pdSelections`), not the rendered rows. (4) **Assignment is separate (register-only):** a new type is **inert until vehicles normalize to it** (a NORM_MAPS rule, or the feed already uses the label); "Add New Type" only registers the label. (5) **Remove guard scans EVERY type-reference site:** `removeVehicleType` refuses a built-in (`isCanonicalType_`) or an **in-use** type; **`dealersUsingType_`** scans every dealer's `filtering_rules` + every PIPEDRIVE row, returning blocking dealer names. `filterRulesUseType_` checks `allowed_types`, `cao_exclude_types`, `seasoning[].type`, `billing_split(field:"type")`, and `targeting_rules` conditions (`{field:"type"}` incl. nested AND/OR groups); `pdRowUsesType_` checks `product_map` + `source_product_map` keys. *(`ed0b5f8` config review caught that `targeting_rules` + `billing_split` were initially missed — live Bommarito/Pundmann/Dave Sinclair St. Peters use `{field:"type"}` targeting conditions — and fixed the gap.)* (6) **Analytics — dynamic dashboard + a new long-format tab, fixed schemas untouched:** new **`ORDER_TYPE_STATS`** tab (`timestamp \| dealer_key \| dealer_name \| order_id \| type \| produced \| dupes`) written by `writeRunLog_` from `billing.byType` (one row per type present, non-fatal, auto-created via `createOrderTypeStatsSheet_`); `computeImportReview_` tallies `locationDetail.byType`; `refreshDashboard_` INVENTORY gets a **dynamic column per registered type + "Other"** plus a new **RUNS BY TYPE** section (per-type COUNTIF/SUMIF over `ORDER_TYPE_STATS`, criterion references the type cell so a quoted label can't break it); RUNS BY DEALER stays the last spilling QUERY (its per-type sums still read fixed RUN_LOG cols G–J); ViewImport's "unexpected type" badge reads the registry. **RUN_LOG / ORDER_STATS / IMPORT_STATS keep their fixed canonical-four columns** (a new type folds into existing totals/"Other" there). Verification: `test-verifier` all gates (syntax, `PD_TYPE_KEYS` removed, no SPA cross-fragment collisions, 31/31 unit tests, byType + legacy back-compat); `config-rules-reviewer` behavior-preserved + caught/fixed the remove-guard gap. **Verified live** — after `clasp push` the user added a real custom type and ran an end-to-end test order that worked. The registry is now **active** (the live `PIPEDRIVE_SETTINGS` has a `vehicle_types` row). See **Vehicle-Type Registry** below. |
| June 24, 2026 | **2.12** | **Pipedrive Integration MERGED TO `main` (deployed).** The entire Pipedrive arc — `pipedrive-integration` plus its stacked sub-branches (`feature/pipedrive-finalize-flow`, `feature/pipedrive-install-cost`, `feature/pipedrive-followups`, `feature/pipedrive-billing-pdf`, `feature/product-driven-schema`) — landed on `main`, the single deployed branch. The detailed per-feature rows below (June 19–24, previously "branch-only / NOT shipped") are all part of this release. **What it is:** push a finalized run to Pipedrive as a deal with per-type product line items (Code.gs **Section 31** + `ViewRules.html`/`ViewRun.html`/`ViewVinLog.html`/the new global `ViewPipedriveSettings.html`) — a separate explicit step **after** in-system finalization. **Highlights:** secrets in ScriptProperties (never repo/sheet); never-throw `pdFetch_`; idempotent (Deal ID → RUN_LOG col D the instant PD returns it, numeric col D = dup guard); GLOBAL deal-field rules (`PIPEDRIVE_SETTINGS` row `deal_field_rules`) in **copy / conditional / constant** modes (the constant `if_empty` rule = the `Proof` default), with per-dealer `field_overrides`; a fail-safe org-condition engine that **mirrors** the targeting engine (which stays byte-for-byte unchanged); deactivated-product blocking (`is_linkable`); org-scoped product picker (`product_org_field`, auto-detected); bulk dealer→org linker; **gross** line-item quantities; `source_split` per-source products. **Method-first finalize** (New Deal creates the deal first / Existing links / Test) with the `pd_new_<…>` token cache. **Billing PDF** auto-attached to the deal. **Install cost + Design no-charge variation** (config-driven off the org's Program Install Cost field). **The big consolidation:** the Pipedrive **product map became the SOLE per-type config** (schema + UTM) and `type_rules` (col O) was eliminated from the run (left dormant) — the run builds synthetic type rules from the product map and BLOCKS with a prompt if a matched type has no product/schema. **Activation is per dealer once its live config is filled in** (secrets + `PIPEDRIVE_SETTINGS` rules + per-dealer `PIPEDRIVE` rows incl. the product map). See the **Pipedrive Integration** section below. |
| June 24, 2026 | 2.12 | **Pipedrive product map is now the SOLE per-type config — `type_rules` eliminated from the run (part of the 2.12 release).** **Supersedes the earlier product-driven-schema "fallback" entry from the same day** — the run-time fallback to `type_rules.csv_schema` is now **gone**. Each `product_map[type]` (and `source_product_map[group][type]`) entry now holds `{product_id, variation_id?, schema?, utm?}`, carrying both the CSV **schema** (layout/grouping) AND the QR **UTM**; the run reads both from the product map, and **`type_rules` (DEALERS col O) is no longer read by the run** (left DORMANT — migration source + historical record). Backend Code.gs; UI `ViewRules.html`. (1) **`runDealer` rework:** dropped the top-of-function `getTypeRules_`; after matching, it reads the product maps (`getCsvProductMaps_`), **validates** via **`validateProductMapForRun_(matchedTypes, mainMap)`** — a matched type missing a `product_id` OR a `schema` → the run **THROWS** ("Cannot run `<dealer>` — no product/schema set for type(s): X. Set them in Dealer Rules → Pipedrive.") via the existing try/catch → `setProgressError_` → shown in the run modal — then builds the run's rules from the product map. (2) **`buildTypeRulesFromProductMap_(productMap)`** (new, pure) — one synthetic `{match, csv_schema: entry.schema, utm: entry.utm}` per mapped type, **ordered CPO-EL before CPO** (load-bearing — `matchRule_` is substring-based), so `buildLinks_`/`buildUtmFormula_` (UTM) and `buildCSVSheet_`/`csvOutputGroups_`/`resolveRuleSchema_` (schema/grouping) work **UNCHANGED**; the synthetic `csv_schema` IS the product schema, so there's no run-time col-O fallback. (3) **`validateProductMapForRun_`** (new, pure) returns matched types missing a product or schema (UTM not required). (4) **The `*` catch-all is gone** — an unmapped/unexpected (normalization-missed) type blocks the run. (5) **`migrateTypeRulesIntoProductMap()`** (new; run once from the editor) copies each dealer's legacy per-type schema + UTM (from col O, via `matchRule_`) into its `product_map`/`source_product_map` entries — only where a product is mapped, never overwriting; idempotent. `getTypeRules_` kept for the migration only; `getDealerRulesData` still returns `typeRules` but the UI ignores it. (6) **UI:** a per-product **UTM** column added to both product pickers (round-tripped via `normalizeProductMap_`/`buildProductMap_` like `schema`); the **entire Type Rules editor panel is deleted** (`renderTypeRules`/`addTypeRule`/`saveTypeRules` + call sites; `availableSchemas` kept for the Schema column). **Risk:** the run now **REQUIRES a complete product map for every dealer — even test runs**; prerequisite = the migration + finishing the Pipedrive product config. `node --check` + 10/10 new unit tests. See **Type Rules System** + **Pipedrive Integration → PIPEDRIVE config tab** below. |
| June 23, 2026 | 2.12 | **Billing PDF auto-attached to the Pipedrive deal on every push (part of the 2.12 release; verified live).** After a deal is pushed, the system generates a **well-formatted PDF of the run's BILLING sheet and attaches it to the deal**, replacing the manual CSV-download-and-attach step (a CSV lost formatting and Pipedrive's Drive attachment view can't size columns). All new in Code.gs **Section 31** ("Billing PDF" subsection); **no UI/view-fragment changes**, and the working BILLING sheet (`renderBillingSheet_`) is **untouched** — the PDF is built fresh in a temp tab. (1) **Best-effort / non-fatal:** a new **`state.billingPdfDone`** step in **`pdApplyDealContents_`** (after `designDone`), gated by a new **`runCtx` 8th param** (`{outputDocId, group, dealerName}`) threaded from both callers (`pushRunToPipedrive`, `finalizeRunNewDeal`); a failure flags **`billingPdfPending`** (returned in the push result + appended to the success message as "(billing PDF will attach on a re-push)"), the push still succeeds, and a re-push retries. Runs on **every push — New Deal + Existing/Link**. (2) **Idempotent — one billing PDF per deal:** `pdDealHasBillingPdf_(dealId, filename)` does a `GET /files?deal_id=` and returns true if a billing PDF with the same **date-free** filename is already attached; `billingPdfFilename_(dealerName, group)` → `Billing - <dealerName>.pdf` (PRIMARY) / `Billing - <dealerName> (<GROUP>).pdf`, filesystem-sanitized and **date-free so the check matches across days**. (3) **Pipeline:** `readBillingForPdf_` parses the rendered `BILLING`/`BILLING_<group>` sheet into `{summary, byType, bySource, duplicates, dupDetail, producedVins, producedCount}` — **checking `DUPLICATES` before `BY TYPE`** because `── DUPLICATES BY TYPE ──` contains the substring `BY TYPE` (the CPO/CPO-EL substring-trap class; URL column dropped); `buildBillingPdfTab_` writes a polished banded layout into a temp tab (`_BILLING_PDF`, stale one deleted first; produced-VINs laid out by the pure helper `billingVinGrid_(vins, cols)` — column-major, filling each column to ≥15 (`MIN_PER_COL`) before wrapping, capped at 6 columns, banded-only; formatting applied as batched matrices); `exportSheetPdf_(spreadsheetId, gid)` fetches the Sheets `…/export?format=pdf&gid=…&fitw=true&portrait=true&gridlines=false…` URL with `Authorization: Bearer ScriptApp.getOAuthToken()` → PDF Blob; `generateBillingPdf_` orchestrates open → read → build → export by `getSheetId()` → **always delete the temp tab** (even on failure). (4) **Upload:** `pdAttachFileToDeal_(dealId, blob, filename)` posts to `POST /api/v1/files` with an **object payload `{deal_id, file: blob}`** so GAS auto-builds `multipart/form-data` from the Blob field (raw `UrlFetchApp.fetch` — `pdFetch_` is JSON-only); the **first file upload in the codebase**. `attachBillingPdfToDeal_` is the orchestrator (skip-if-present else generate+attach). `node --check` + 32 unit tests; **verified live** — the Sheets PDF export and the `/files` multipart upload both confirmed working (PDF generates, attaches to the deal, reads the billing data correctly). See **Pipedrive Integration → Billing PDF attachment** below. |
| June 21, 2026 | 2.12 | **Third deal-field rule mode — "Set value" (constant) (part of the 2.12 release).** The global Pipedrive deal-field rules (`deal_field_rules` in `PIPEDRIVE_SETTINGS`) gain a third **mode `constant`** alongside `copy` and `conditional`: set a deal field to a fixed value, with an optional **`if_empty`** policy. Backend Code.gs **Section 31**; UI `ViewPipedriveSettings.html` (shared rule-card editor). (1) **Rule shape** `{id, deal_field, type, mode:"constant", value, if_empty}` — constant rules apply **without** the org. (2) **`if_empty` create-vs-link semantics:** on a **New Deal** (create) the deal is treated as empty → value **always set**; on a **Linked** (existing) deal the engine reads the deal's CURRENT value and sets **only if empty** — and **skips, never overwrites, if the current value can't be read** (fail-safe). So one rule expresses "create = always; link = set-if-empty". (3) **Motivating use case — the `Proof` deal field** (single-select gating design approval): Proof = `"No Proof Required"` on every New Deal, on a Link only if empty — configured as **one** global rule, with nothing Proof-/dealer-specific in code; overridable per dealer via `field_overrides`. (4) **Backend:** `pdResolveDealFields_` now `(orgId, globalRules, overrides, currency, isNewDeal, existingDealFields)` — an org-fetch failure now returns the constant results (not `{}`); copy/conditional output is byte-identical when no constant rule is present. New helpers `pdFieldEmpty_` + `pdHasIfEmptyConstant_`; `pdApplyDealContents_` gained `isNewDeal` and (for a LINK with an `if_empty` constant) reads the deal via `pdGetDeal_` once. `isNewDeal` threaded from the create paths (`finalizeRunNewDeal`, `pushRunToPipedrive` create → true) and link paths (`finalizeRunExisting`, link → false); `pushRunToPipedrive`'s signature/gates/returns unchanged. Enum/set option ids coerce via `pdOptionId_`. 15/15 unit tests. (5) **UI:** a third **"Set value"** mode (segmented button) + a value picker (reuses `psRenderValuePicker_`) + an **"Only set if the deal's field is empty"** checkbox; per-dealer overrides inherit the mode (`ViewRules.html` untouched). See **Pipedrive Integration → Global deal-field rules** below. |
| June 21, 2026 | 2.12 | **Run-Order finalize is now METHOD-FIRST (part of the 2.12 release).** Each post-run finalization card now leads with a **push-method choice** then **one Finalize** button — **replacing** the v2.10 "type a deal ID → Finalize → separate Push to Pipedrive block" flow (a brand-new order previously had no id to finalize with except the placeholder `test`). Backend Code.gs **Section 31** (+ finalize/commit fns); UI `ViewRun.html` + `ViewVinLog.html`. (1) **New Deal — `finalizeRunNewDeal(dealerKey, entry)`** creates the Pipedrive deal **first** (real numeric id, nothing typed), finalizes the run with it (so the "no RUN_LOG row without a real deal id" invariant holds — no placeholder), then attaches products + sets fields; the deactivated-product preempt (`pdCheckInactiveProducts_`) runs **before** any deal is created. Retry-safe across the create-before-row reorder via a **`pd_new_<outputDocId|group>` token cache** (`pdNewDealCacheGet_/Set_/Merge_/Clear_`): the deal id (then `rowIndex`) is cached the instant PD returns it, so a retry **adopts** it instead of making a 2nd deal/row (the numeric-col-D dup guard isn't available pre-row); cleared on success with the `pd_push_<row>` state. (2) **Existing — `finalizeRunExisting(dealerKey, entry, existingDealId)`** validates the id via `pdGetDeal_` **first** (no row for a bad id), finalizes, links products (`pushRunToPipedrive(…,'link',id)`). (3) **Test — `finalizeRun(dealerKey, entry, 'test')`** (unchanged) never touches Pipedrive and is **now excluded from VIN-log commit** (`commitLatestRun` throws on `test`; `commitRunRows` skips it, returns `skippedTest`; UI disables Commit for test runs). (4) Card method availability from **`getRunPushModes(dealerKey, group)`** → `{test, newDeal, existing, reason}`, attached as **`pushModes`** on each `pendingRuns` entry. (5) **`pushRunToPipedrive` split into reusable helpers — NO behavior change** (`pdResolveRunContext_`/`pdResolveDealId_`/`pdCheckInactiveProducts_`/`pdApplyDealContents_`); its signature/gates/returns are unchanged, so the ViewVinLog push + link/retry paths are untouched. See the **Pipedrive Integration → Finalize-from-card** section below. |
| June 19, 2026 | 2.12 | **Pipedrive API integration (v2 model) — the base feature (part of the 2.12 release).** Pushes a **finalized** run to Pipedrive as a deal with per-type product line items, as a **separate, explicit step after** in-system finalization (never automatic; never before the RUN_LOG row + col-D Deal ID exist). Code.gs **Section 31**. (1) **Secrets in ScriptProperties** (`PD_API_TOKEN`, `PD_COMPANY_DOMAIN`, `PD_DEFAULT_PIPELINE_ID`/`_STAGE_ID`/`_CURRENCY`) — never in repo/sheet; `setupPipedriveSecrets` validates via a live `GET /users/me` before saving; `getPipedriveStatus` never returns the token. (2) **Deal-field mapping is GLOBAL, not per-dealer** — a new **`PIPEDRIVE_SETTINGS`** key/value tab holds row `deal_field_rules` (JSON array). Each rule sets one deal field in **copy** mode (`{id, deal_field, type, mode:"copy", org_field, option_map?}` — old `field_map` behavior) or **conditional** mode (`{id, deal_field, type, mode:"conditional", group, then_value, else_value}` — IF org-field conditions THEN/ELSE). `group` is the targeting-rule shape (`{match, children:[{field,op,values}|nested]}`) but `field` is a Pipedrive **org-field** key. New **org-condition engine** `pdOrgConditionMatches_`/`pdOrgGroupMatches_` (reads an org's `custom_fields` by key; **fails SAFE**) — a *parallel mirror* of the targeting engine, which is **byte-for-byte unchanged**. Server: `getPipedriveGlobalRules_`/`getPipedriveGlobalSettings`/`savePipedriveGlobalSettings` (stable `id`s), `getPipedriveSettingsBootstrap`, `getOrCreatePipedriveSettingsSheet_`. (3) **`PIPEDRIVE` tab**, one row per `(dealer_key, group)`, cols A–L (`dealer_key, group, org_id, org_name, product_map` {type:{product_id,variation_id?}}, `deal_title_template, pipeline_id, stage_id, currency, field_overrides, active, source_product_map`) — a PRIMARY row + one row per `billing_split` group, each with its own org **and** product map (how MB Creve Coeur's two orgs are handled). Col L `source_product_map` (`PDCFG.SOURCE_PRODUCT_MAP`) holds per-source products for a `source_split` dealer's secondary CSV output, pushed on the same deal. **Col J repurposed `field_map` → `field_overrides`** (`PDCFG.FIELD_OVERRIDES`): JSON keyed by global rule `id` → `{off:true}` (disable for this dealer) or a full replacement rule. Resolution `pdResolveDealFields_(orgId, globalRules, overrides, currency)` (**replaces `pdResolveFieldMap_`**) applies overrides to the global rules, evaluates against the org, returns the flat v1 top-level deal-field map. Type Rules (col O) unchanged. (4) **Product variations (v2):** `product_map` values are `{product_id, variation_id?}` (bare id tolerated); new `getProductVariations`/`pdListProductVariations_` lazily fetch `GET /api/v2/products/{id}/variations` (**v2-only**); `buildLineItems_` emits `product_variation_id` + variation prices; `pdAttachProducts_` keys idempotency by product+variation. (5) **`pushRunToPipedrive(dealerKey, runRowIndex, mode, existingDealId)`** (`mode` `create`/`link`); qty per type = **gross** (VIN-log dupes included — re-printed VINs are still billed), shared product+variation summed; a `source_split` dealer with a `source_product_map` adds the secondary output's products on the same deal (`readBillingBySource_`/`bySourceToBilling_`/`mergeLineItems_`). **Idempotent / retry-safe:** Deal ID written to **RUN_LOG col D** the instant PD returns it (numeric col D ⇒ already-created, dup guard); a `pd_push_<row>` ScriptProperties record resumes a retry; on failure → error + retry, no rollback. (6) **`pdFetch_` never throws** (`{ok,status,data,error}`; v1 default, v2 for org custom-field reads + product variations; one bounded 429 backoff; ok unless HTTP error or explicit `success:false`, so it handles both the v1 `success:true` envelope and v2's success-less envelope). Config UI populated LIVE from PD (`getPipedriveConfigBootstrap` cached ~10 min, `searchPipedriveOrganizations`). (7) **UI + nav:** new global **`ViewPipedriveSettings.html`** (connection setup + global deal-field rules builder); Dealer Rules **Pipedrive panel** (`ViewRules.html`) dropped the field-map builder/connection setup (now points to System Settings) and gained the **variation selector** + per-field **overrides** (Use-global / Off / Override…), whose inline editor **reuses a shared rule-card editor** (`psRenderRuleCard_`/`psSerializeOneRule_`/`psDeserializeOneRule_`/`psRegisterRuleCtx_`); `App.html` gained a collapsible **System Settings** sidebar group (Dealer Rules, Normalization, Data Sources, Pipedrive Settings). ViewRun **Push to Pipedrive** sub-block on finalized cards + ViewVinLog per-run push/retry retained. *(Two items here were superseded later in the 2.12 release: the ViewRun "Push to Pipedrive sub-block" → the method-first finalize cards, June 21; and "Type Rules (col O) unchanged" → col O retired from the run, June 24. See the rows above + the **Pipedrive Integration** section below.)* |
| June 17, 2026 | 2.11 | **Data Sources v2 + Targeting Rules engine deployed (branch `feature/data-sources` merged to `main`; tag `stable-post-targeting-rules`).** (1) **Targeting Rules replace the flat `conditions` array.** The "Targeting Conditions" table in the Dealer Rules editor is now an **IF (nested AND/OR conditions) THEN action** builder — new **`targeting_rules`** key in `filtering_rules` (col W): array of `{action, group}` where `group` = `{match:"all"|"any", children:[ {field,op,values} | nested group ]}` and `action` ∈ `drop_on_import` / `exclude_cao` / `exclude_order`. Engine: `evaluateCondition_` → `conditionMatches_` (leaf) + `groupMatches_` (recursive AND/OR) + `ruleMatches_`; polarity flipped from inclusion (fail-open) to **exclusion-on-match (fail-SAFE)** — misconfig → no match → vehicle kept. New ops **`gt`/`lt`** added; the `drop_on_import` **operator** removed (now an action, `TARGETING_ACTIONS`). `applyFilteringRules_` runs `exclude_order` in both phases + `exclude_cao` in CAO only; `getImportDropLocations_`/`dropRowsOnImport_` run `drop_on_import` actions via the same engine. `getDealerFilterRules_` returns `targetingRules`; `getRulesEditorBootstrap` returns `filterActions` + `gt`/`lt`. UI (`ViewRules.html`): recursive rule builder (client `targetingRulesModel`); only that section changed — Allowed Types, Exclude Status, Require flags, Price Range, Seasoning, and the **Exclude-from-CAO pills** (`cao_exclude_types`) are all unchanged. (2) **4 dealer configs migrated** (col W `conditions`→`targeting_rules`, behavior-preserving incl. missing-price/year still kept): **Pundmann Ford, Bommarito Cadillac, Dave Sinclair St. Peters, Frank Leta Honda**; Mazda untouched (`cao_exclude_types` only). Verified live with 25 behavioral-equivalence checks + UI round-trip. Record archived in the brain (`04-Archives/targeting-rules-migration.md`). (3) **Data Sources v2** (Parts A/B + testing fixes) deployed in the same push — multiple named sources per dealer, append-only schema growth (timestamp relocated to META tab), schema-driven `getFilterFieldIndex_()`, `require_url` flag. |
| June 12, 2026 | 2.10 | **Post-run finalization — deferred deal IDs + abandonable runs.** Pipedrive deals are only created once an order is known to exist, so deal IDs can no longer be demanded before the run. (1) **Deal ID fields optional at run time for all dealers** (primary + split) — they only pre-fill the finalization cards; Run gates on user + dealer + VINs. `pasteVinsAndRun` required-throws removed. (2) **RUN_LOG/ORDER_STATS written only at finalization:** `runDealer` step 17 now returns self-contained **`pendingRuns`** entries (two for a split run with group units) instead of writing rows; new **`finalizeRun(dealerKey, entry, dealId)`** writes one row per finalized entry via the unchanged `writeRunLog_`. **Invariants:** no RUN_LOG row ever has a blank deal ID (`test` marks test runs); the VIN log is never written implicitly (explicit commit only). (3) **Finalization cards in the Run Dealer modal** — per-entry label/counts, deal ID input (pre-filled), Finalize/Abandon buttons, independent per card (e.g. abandon a 0-match primary, finalize the Sprinter half); "Add to VIN Log" enables once ≥1 card is finalized (0-VIN rows excluded from commit). Discard guards (confirm) on dealer change / new run / Cancel; dialog X-close not interceptable — an X-closed run is simply never logged. (4) **`abandonRun(dealerKey, outputDocId)`**: abandoning the last live card (nothing finalized) deletes the run's artifacts after a warning — output doc + dealer `<prefix>_QR_Code_N.PNG` files moved to **Drive trash** (30-day recovery); partial abandon of a split run keeps the shared doc/QRs. (5) **Fix:** pre-run deal-ID input listeners no longer clear post-run state on every keystroke. Behavior changes: editor-direct `runDealer` returns `pendingRuns` without logging; zero-match runs are abandonable with zero residue. |
| June 12, 2026 | 2.9 | **Billing split for shared-feed dual accounts (MBCC / Sprinter).** One run, one CSV — two billing sheets and two Pipedrive deals. (1) New optional **`billing_split`** key in `filtering_rules` (col W): `{group_name, deal_label, field, op, values}` — fields `model/make/trim/type` (ORDERMATCH vehicle keys), ops `contains`/`in` (case-insensitive, OR across values). Parsed by `getBillingSplit_` — **fail-safe**: absent/malformed → identical to today. MBCC: `field: "model", values: ["Sprinter", "Metris"]`. (2) **Billing writer refactor:** the five-section layout extracted into `renderBillingSheet_(sheet, …)`; `writeBillingSheet_(outputDoc, billingSplit)` partitions matched vehicles (`isInBillingGroup_`) and renders **BILLING** (primary account; also carries not-found identifiers) + **BILLING_<group>** (created via `insertSheet` — template untouched). Sheet sums = old single-sheet totals. `readBillingTotals_(outputDoc, sheetName?)`. (3) **Two RUN_LOG rows per split run** — each with its own deal ID, per-account totals, produced VINs; notes col U = `SPLIT:PRIMARY`/`SPLIT:<group>`; same output_doc_id/dealer_key. Zero group units → second row skipped (note `split: 0 <group> units`). ORDER_STATS gets one row per account. Commit/rollback per account works unchanged (single VIN log tab; group VINs carry the group deal ID). (4) **Run Dealer modal:** second required deal ID field shown only for split dealers (`getActiveDealersForUI` returns `splitDealLabel`); `pasteVinsAndRun`/`runDealer` gain trailing `splitDealId`; post-run "Add to VIN Log" commits both rows via new `commitRunRows` (skips already-committed — retry-safe). VIN Log Updater shows `SPLIT:*` badges (`getRunsForDealer` returns `note`). (5) **Fix:** Rules Editor `collectFilteringRules()` rebuilt the JSON from managed keys only and silently dropped passthrough keys (e.g. `billing_split`) on save — now stashes and re-merges unmanaged keys. Caveat: RUN_LOG row-count queries see a split run as two rows (filter on `notes`). Split applies even under "Bypass filtering rules" (billing-time classification, not a filter). |
| June 11, 2026 | 2.8 | **Multi-file import with Replace/Merge modes + VIN conflict resolution + modal layout rework.** (1) **`importScraperData` rewritten as a two-phase protocol** — `importScraperData(mappedData, mode, resolutions, fileNames, token)`. Phase 1 normalizes, dedupes by VIN, and (if same-VIN-different-data conflicts exist) returns them with **zero mutation**; phase 2 re-sends the payload + per-VIN resolutions (`'*'` bulk fallback), verified against an optimistic-concurrency token under a `LockService` lock. All mutations now sit below the conflict gate — fixes the latent hazard where the old importer cleared SCRAPERDATA *before* processing. New helpers: `dedupeScraperRows_` (incumbent vs newest challenger; identical rows dropped silently), `cellsEqual_`/`rowsEqual_`/`diffCols_` (tolerant compare — `getValues()` returns numbers for non-`@` cols), `groupRowsByLocation_` (rows grouped by Location on every write, preserving `getDealerScraperData_`'s contiguity invariant), `readExistingScraperRows_`, `computeImportToken_`, `applyConflictResolutions_`. Stats/health/dashboard computed on the **final** dataset in both modes. (2) **ScraperImport modal**: Replace/Merge mode selector, multi-file input with per-file header mapping + preview cards (all-or-nothing gate; VIN column required per file), UTF-8 BOM strip (fixes silent VIN-unmatch), mid-file header guard, conflict-resolution panel (side-by-side diff of differing fields, per-VIN radios, bulk buttons), mode-aware review with Import Summary badges. (3) **All five modals resized to a uniform 1400×900** (`MODAL_WIDTH`/`MODAL_HEIGHT`) **with layouts reworked for the wide canvas**: Run Dealer → two columns with full-height VIN workspace; VIN Log Updater → scrolling runs table + actions sidebar; Rules Editor → tabs replaced by side-by-side Type/Filtering panels; ScraperImport → two-column form + 2-up conflict grid; NormManager unchanged (already JS-sized). (4) **Fix:** "View Run Log" menu item did nothing (`openRunLog` activated a sheet via a separate `openById()` handle); now uses `getActiveSpreadsheet()`. (5) **Capacity & Log Growth Plan** section added (limits, growth math, ~25k-row triggers, `archiveOldLogs()` design; SF_VIN_LOGS never archived). |
| June 10, 2026 | 2.7 | **Targeting rules + Dean Team Brentwood + NORM_MAPS performance fix.** (1) **`feature/health-monitoring` merged to `main`** — `main` is now the single deployed branch. (2) **New dealer: `DEAN_TEAM_BRENTWOOD`** — 43rd dealer row, ORDERS col **AQ** (ORDERS widened 42→43 cols), used-only (`require_stock`/`require_price` true), Pipedrive, CAO. System now has **43 configured dealers, 29 active**. (3) **New field code `PRICE_TAGLINE`** at ORDERMATCH col **21 (U)** — price-tier tagline (`≥15000`→"as low as $300/mo", `10000–14999`→"Below $15,000", `<10000`→"Below $10,000"); formula coerces text price via `IFERROR(IF(VALUE(H2:H)>=…),"")` (PRICE_RAW is text). Plus new **`SCP_TAGLINE`** schema (SCP + PRICE_TAGLINE). (4) **Generalized targeting rules in `filtering_rules`** — two new optional keys: **`conditions`** (array of `{field, op, values, applies_to?}`; ops `in/not_in/contains/not_contains/gte/lte`; new `FILTER_FIELD_INDEX` map + `evaluateCondition_` helper, **fail-open** on misconfig; applied in CAO + run, Bypass overrides) and **`cao_exclude_types`** (manual-only types, CAO-phase only). `applyFilteringRules_` gains a `phase` param; `getCaoVins` tallies reasons dynamically; `getRulesEditorBootstrap` returns field/op metadata; RulesEditor adds a Targeting Conditions table + Exclude-from-CAO pills; DealerSelector renders `cond:*`/`cao_excluded` reasons. Pundmann Ford configured to exclude F-250. (5) **NORM_MAPS cols E+ live `UNIQUE()` formulas removed** — at 10k+ SCRAPERDATA rows they made programmatic access to SF_DEALER_CONFIG time out (~100s `Service Spreadsheets failed`), breaking config-reading modals + imports while the browser UI stayed fine. Replaced with on-demand **`refreshNormReference()`** (menu: **Refresh Norm/Field Reference**) writing static sorted distinct values (Type/Make/Model/Trim/Status/Body Style/Fuel Type) to cols E+. (6) **Trim cleanup** — full analysis + validated auto-cleanup design captured as a deferred section (see Trim Normalization & Cleanup); implementation pending. |
| June 10, 2026 | 2.6 | **Mazda of Columbia added + live-system documentation audit.** (1) **New dealer: `MAZDA_OF_COLUMBIA`** — 42nd dealer row in DEALERS. ORDERS col AP, used-only (`allowed_types: ["PO","CPO"]`), Pipedrive deal IDs, SCP schema, `scraper_location_name` = "Mazda of Columbia", VIN log tab created. System now has **42 configured dealers, 28 active**. (2) **`PRICE_PLUS_2000` is live** — active in the GLENDALE_COMBINED schema, mapped at ORDERMATCH col 20 (T), formula: `=ARRAYFORMULA(IF(ISBLANK(A2:A),"",IF(H2:H="*","*","$"&TEXT(H2:H+2000,"#,##0"))))`. The Glendale price+$2,000 requirement is complete. (3) **CSV_SCHEMAS documentation corrected to live state** — SCP/SCP_NEW/SC layouts updated; new `SCWSB` schema (Dave Sinclair windshield-only) documented. (4) **Doc audit corrections:** Serra Honda seasoning is PO 7 days (not New); Bommarito Cadillac and CDJR of Columbia each have a third `CPO` type rule; TRANSCRIPTION gained an optional DEALER_FILTER column; template LOG tab is 2 columns; ORDERMATCH col N template header is `TYPESTOCK` (the `QRSTOCK` field code maps to it); NORM_MAPS columns E+ documented as an intentional unique-values reference area; completed housekeeping items (VIN log tab rename, Sheet1 deletion) removed from pending lists. |
| June 2026 | 2.5 | **Health monitoring + live dashboard + billing/modal additions.** (1) **Import Health Monitoring (Code.gs Section 29):** New `IMPORT_STATS` tab in SF_SYSTEM_MASTER — `writeImportStats_()` appends one row per scraper location (13 cols A–M: `timestamp, scraper_location, total, new, po, cpo, cpo_el, other_types, onlot, offlot, other_status, no_price, no_stock`) after every `importScraperData()` call. `checkImportHealth_()` reads IMPORT_STATS history, computes per-location rolling averages, and returns issue objects (`{location, severity, message}`, severity `error`/`warning`/`info`). Hard errors regardless of history: total dropped to 0 for a location with prior data; `no_stock` or `no_price` > 20% of total (`MISSING_FIELD_THRESHOLD = 0.20`). Baseline warnings (require ≥ `MIN_IMPORTS_FOR_BASELINE = 5` prior rows): total/new/po dropped > 40% below rolling average (`DROP_THRESHOLD = 0.40`); a type appearing that was always 0 before. Locations under the baseline minimum return `info` "Building baseline" instead of warnings. Issues are rendered in a new health section of the ScraperImport review panel. (2) **ORDER_STATS side-write:** `writeRunLog_()` now also appends a clean analytics row to a new `ORDER_STATS` tab (12 cols A–L: `timestamp, dealer_key, dealer_name, order_id, vins_ordered, vins_matched, vins_produced, match_rate, new, po, cpo, cpo_el`). Both stats writes are isolated in try/catch — failure never breaks an import or run. (3) **DASHBOARD auto-refresh (Code.gs Section 30):** New `DASHBOARD` tab in SF_SYSTEM_MASTER, rewritten automatically by `refreshDashboard_()` at the end of every `importScraperData()` call. Contains an alphabetical per-location inventory snapshot (10 cols), a TOTALS row, then three formula-driven sections at dynamic row positions below the table: RUN LOG SUMMARY, MOST RECENT RUN, and RUNS BY DEALER (QUERY over RUN_LOG A:W grouped by dealer). All formulas IFERROR-wrapped. Two follow-up fixes landed same day: the Run Log sections are rewritten at their correct dynamic position as the location count changes, and all formatting is applied fully dynamically with no merged cells (stale rows beyond the current location count are cleared). Non-fatal — a dashboard failure never breaks an import. (4) **Produced VINs list in BILLING:** `writeBillingSheet_()` gains a fifth section — a `── PRODUCED VINS (N) ──` header in column B below the Total Duplicates row, followed by one VIN per row listing every matched/produced vehicle (from ORDERMATCH col E, VIN-log dupes included). Lands at B20 on a clean run. (5) **VIN Log status row in Run Dealer modal:** after a dealer is selected, a status strip appears below the dealer dropdown showing "Most recent order in log: {id}" (populated via `getLatestOrderId`) with a 📋 Update VIN Log button that opens the VIN Log Updater modal. (6) **`getRunsForDealer` updated to the 23-column RUN_LOG** — reads cols A–W and sources `produced_vins` from col V and `vin_log_status` from col W (was reading only 19 columns against the pre-expansion schema). |
| June 2026 | 2.4 | **Performance optimizations added.** (1) `getConfigSS_()` cache: a module-level `_configSS_` variable holds the SF_DEALER_CONFIG Spreadsheet object for the lifetime of one script execution. All 13 calls that previously called `SpreadsheetApp.openById(CONFIG_SHEET_ID)` independently now share a single network round trip per run. (2) `buildNormLookup_()` helper: pre-builds a lowercase-keyed hash map from each norm map array once at the start of `normalizeScraperData_()`. `normalizeCell_()` now accepts a lookup object (O(1)) instead of an array (O(n) linear scan per cell). On a 300-row import with 21 columns this eliminates thousands of redundant array scans. (3) `calcRecalcDelay_()` helper: replaces the fixed `Utilities.sleep(3000)` after ORDERMATCH formula write and `Utilities.sleep(2000)` after LINKBUILDER formula write with a row-count-scaled delay. Formula: `max(minMs, min(maxMs, rowCount * msPerRow))`. ORDERMATCH: 40ms/row, 1000ms floor, 3500ms ceiling — a 10-VIN order waits ~1s instead of 3s. LINKBUILDER: 30ms/row, 700ms floor, 2000ms ceiling. (4) `applyDataTransforms_()` read/write consolidated: model (col 6) and trim (col 7) are now read in a single `getRange(2, MODEL_COL, lastRow-1, 2)` call and written back in a single `setValues()` call, replacing two separate read calls and two separate write calls. |
| June 2026 | 2.3 | **Three targeted fixes.** (1) **`PRICE_FMT` formula updated:** Cell P2 of ORDERMATCH in SF_UNIVERSAL_TEMPLATE changed from `=ARRAYFORMULA(IF(ISBLANK(A2:A),"","$"&TEXT(H2:H,"#,##0")))` to `=ARRAYFORMULA(IF(ISBLANK(A2:A),"",TEXT(H2:H,"#,##0")))`. Prices now output as `28,995` instead of `$28,995` — required because Adobe Illustrator variable libraries cannot have two variables mapped to the same field code even across different columns, and the dollar sign was causing type conflicts. (2) **`dedupFieldCodeHeaders_()` function added:** When a CSV schema references the same field code more than once (e.g. `YEARMODELSTOCK` appears twice in `GLENDALE_COMBINED` for a two-graphic template), the second occurrence is now written to the CSV header as `YEARMODELSTOCK2`, the third as `YEARMODELSTOCK3`, etc. This allows Illustrator to link each graphic's variables independently without field code collisions. Data rows are unaffected — both columns still pull from the same `FIELD_TO_COL` mapping. The schema in SF_DEALER_CONFIG does not need to change. (3) **GitHub/clasp sync restored:** The local repository was ahead of GitHub with undeployed changes. Full codebase reconciliation performed — Apps Script is now the canonical source of truth and GitHub is in sync. |
| May 2026 | 2.2 | **Multi-user QR base path implemented.** `QR_LOCAL_BASE_PATH` global constant removed. New `USER_PROFILES` tab added to `SF_DEALER_CONFIG` (columns: `user_key`, `display_name`, `qr_local_base_path`). "Running as:" dropdown added to top of Run Dealer modal — required field, gates the Run button alongside dealer + deal ID + VINs. Last-used selection persisted per Google account via `PropertiesService.getUserProperties()`. New functions in `Code.gs` Section 28: `getUserProfiles()`, `getUserProfilesForModal()` (single round-trip bootstrap returning profiles list + last-used key), `getQRBasePathForUser_()` (internal lookup), `getLastSelectedUser()`, `saveLastSelectedUser()`. `pasteVinsAndRun()` gains a `userKey` 6th parameter; path is resolved and validated before the run starts. `runDealer()` gains a `qrBasePath` 5th parameter threaded down to `writeQRPaths_()`, which now accepts `basePath` as a 4th parameter instead of using the global. `pasteVinsAndRun()` also passes the already-resolved `config` row to `runDealer()` as a 6th `preloadedConfig` parameter to avoid re-opening SF_DEALER_CONFIG. Adding a new user requires only a new row in `USER_PROFILES` — no code changes. |
| May 2026 | 2.1 | **Dealer Rules Editor modal added** (`RulesEditor.html`, 680×660px). GUI-based editor for `type_rules` (col O) and `filtering_rules` (col W) per dealer. Two-tab layout — Type Rules tab: card-based rule list with ▲▼ reorder, remove, and add-rule form (match dropdown, CSV schema dropdown loaded live from CSV_SCHEMAS tab, UTM input). Catch-all `*` rules auto-insert before any existing catch-all on add. Filtering Rules tab: toggle switches for `require_stock`/`require_price`, colored pill buttons for `allowed_types` and `exclude_status`, min/max price inputs, seasoning table with add/remove rows. Each tab has its own independent Save button. New server functions: `openRulesEditor`, `getRulesEditorBootstrap` (single round-trip: returns active dealers + live CSV schema keys), `getDealerRulesData`, `saveDealerTypeRules`, `saveDealerFilterRules`. Menu item added: **SilverFox V2 → Edit Dealer Rules...**. **Import Scraper Data converted from sidebar to modal** (`ScraperImport.html`, 620×580px). Same logic throughout — column mapping, CSV parser, `importScraperData` call, post-import review panel all unchanged. Layout updated to modal flex-column pattern (pinned header, scrollable body, fixed footer with status + Import button). Column preview redesigned from monospace scroll box into a two-column ✓ Matched / ✗ Missing grid. Row counts use `toLocaleString()`. |
| May 2026 | 2.0 | Major workflow overhaul. (1) **VIN log architecture redesigned:** SF_VIN_LOGS tabs gain a third column `committed_at` (timestamp). RUN_LOG gains two new columns: `produced_vins` (col V, CSV string of all VINs produced in the run) and `vin_log_status` (col W: blank = pending, `committed`, `rolled_back`). VIN log entries are no longer written automatically — the user commits a run explicitly via the new VIN Log Updater modal. (2) **Run Dealer converted from sidebar to modal** (580×600px). Added required Pipedrive Deal ID field. (3) **VIN Log Updater modal added.** (4) **CAO automation implemented.** (5) **filtering_rules system implemented.** (6) **Performance fix for large SCRAPERDATA.** (7) **Real-time progress bar.** (8) **Post-run action buttons.** (9) **Pipedrive Deal ID stored in RUN_LOG.** (10) **Produced VINs stored in RUN_LOG col V.** (11) **TRANSCRIPTION sheet converted to live ARRAYFORMULA.** (12) **ORDERS column mapping corrected.** (13) **`getDealerScraperData_` bug fix.** (14) **`require_price` filtering rule added.** |
| May 2026 | 1.4 | Multiple bug fixes from live testing. Stock number type bug fixed. `buildCSVSheet_` read range extended to 100 columns. TYPEVIN and YEARMODELSTOCK field codes added. ORDERMATCH QRSTOCK formula updated for CPO-EL/CPO/New/PO. NormManager converted from sidebar to modal. |
| May 2026 | 1.3 | Scraper data normalization system added. NORM_MAPS tab, Manage Normalization Maps modal, post-import review panel. |
| May 2026 | 1.2 | Order Types section added. |
| May 11, 2026 | 1.1 | Full audit of core spreadsheets. Multiple corrections to ORDERMATCH layout, LINKBUILDER, LOG, ORDERS column mapping, VIN log structure, RUN_LOG. |
| [date] | 1.0 | Initial V2 documentation. |

---

## Overview

This document describes the complete architecture and workflow of the GAS ShortCut OPS vehicle graphic production system. The system produces vehicle window banner graphics (Shortcuts and Shortcut Packs) for automotive dealership clients by processing inventory data, generating QR codes, and producing CSV files for Adobe Illustrator variable data printing.

**Key improvement over legacy V1:** The old system had ~42 near-identical per-dealer Apps Script functions and ~42 separate template spreadsheets. GAS ShortCut OPS replaces all of that with a single universal script, a single universal template, and a config-driven architecture where all dealer-specific settings live in one spreadsheet.

---

## System Architecture — Document Map

All V2 files live inside the **SilverFox V2 — Redesigned Production System** folder in Google Drive (inside Claude Sandbox).

### Core Spreadsheets

| File | ID | Purpose |
|---|---|---|
| `SF_SYSTEM_MASTER` | `1G_wrlXVmcUDJ37xr3bDwDHUGUy9ULIbNufq_Xk9xVes` | Central hub. Scraped inventory data, order inputs, run history. Script bound here. |
| `SF_DEALER_CONFIG` | `1csQdjcNey_mgcVqY99GOJ2PNCGRTyoZTbaUyJ3IZkJ8` | Single source of truth for all dealer configuration. One row per dealer. Contains NORM_MAPS tab. |
| `SF_UNIVERSAL_TEMPLATE` | `14Nk1FL-dfffIoWh9o8Q_EFCNlMXN3jUnlzzZ750QVTc` | Single output template (replaces ~42 per-dealer templates). Copied at runtime per order. |
| `SF_VIN_LOGS` | `12Xf6dyZXWXp4JwbytGo6lRUShwuGeN0yS3zhbco4-Lk` | Master VIN log. One tab per dealer (named by `dealer_key`). Three-column structure. |

### Per-Dealer Output Folders

Located inside the main output folder (`1iRDDlqgQPn9R67AEIUJcF8JmyiOyn8DI`). One folder per dealer, each containing a `QR Codes/` subfolder and output docs.

### Local Workstation

QR code PNGs are downloaded from the dealer's Google Drive QR folder to the user's local machine. The download path is configured per user in the `USER_PROFILES` tab of `SF_DEALER_CONFIG` and selected at order time via the "Running as:" dropdown in the Run Dealer modal. Adobe Illustrator resolves `@QR` image variables from this path.

---

## SF_SYSTEM_MASTER — Tab Structure

### SCRAPERDATA
Master raw inventory feed. All scraped vehicle data across all dealers.

**Columns A–U (21 columns):**
`VIN | Stock | Type | Year | Make | Model | Trim | Ext Color | Status | Price | Body Style | Fuel Type | MSRP | Date In Stock | Street Address | Locality | Postal Code | Region | Country | Location | Vehicle URL`

- `Location` (col T, index 19) contains the dealer name — used as the filter key when pulling dealer-specific inventory
- Scraper timestamp lives in **W1:X1** — outside the 21-column data area to avoid column conflicts
- Timestamp backup mirrored in HELPERS A1:B1; restored by `onEdit` trigger if cleared
- All data is normalized at import time — see Scraper Data Normalization section
- Blank cells replaced with `*` for Illustrator compatibility
- Rows are **grouped by Location on every write** (first-seen order) — `getDealerScraperData_`'s two-pass read assumes each location's rows are contiguous, and merge-mode imports would otherwise scatter them
- VIN (col A) and Stock (col B) stored as plain text (`@` format) to prevent QUERY mixed-type issues

### ORDERS
One column per dealer (A through AQ, 43 dealers). VINs written here by the Run Dealer modal starting at row 2.

**Current column mapping (corrected May 2026):**
A: Joe Machens Nissan | B: CDJR of Columbia | C: Joe Machens Hyundai | D: Kia of Columbia | E: Auffenberg Hyundai | F: Honda of Frontenac | G: Porsche St. Louis | H: Pappas Toyota | I: Twin City Toyota | J: Bommarito Cadillac | K: Serra Honda | L: SoCo DCJR | M: Glendale CDJR | N: Dave Sinclair Lincoln | O: Suntrup Kia South | P: Rusty Drewing Chevrolet Buick GMC | Q: Pundmann Ford | R: BMW of Columbia | S: Tom Stehouwer Auto Sales | T: Rusty Drewing Cadillac | U: Joe Machens Toyota | V: Land Rover Rancho Mirage | W: Audi Rancho Mirage | X: indiGO Auto Group | Y: Jaguar Rancho Mirage | Z: Suntrup Hyundai South | AA: Volvo Cars West County | AB: Thoroughbred Ford | AC: Dave Sinclair Lincoln St. Peters | AD: Suntrup Buick GMC | AE: Columbia Honda | AF: Suntrup Ford Westport | AG: HW Kia of West County | AH: Frank Leta Honda | AI: BMW of West St. Louis | AJ: Suntrup Ford Kirkwood | AK: Mercedes-Benz of Creve Coeur | AL: AutoLoanPRO | AM: Nissan of Jefferson City | AN: Hyundai of Jefferson City | AO: Honda of Jefferson City | AP: Mazda of Columbia | AQ: Dean Team Brentwood

### TRANSCRIPTION
`VIN_TO_CHECK` (col A) and `STATUS` (col B). Col B contains a live ARRAYFORMULA that checks each VIN in col A against SCRAPERDATA col A in real time — paste a VIN and it instantly returns "Found" or "Not Found" without running any script. Used to verify VINs before creating an order. Cols D–E hold an optional `DEALER_FILTER` input — leave blank to check against all dealers.

**Formula in B2:**
```
=ARRAYFORMULA(IF(A2:A="","",IF(COUNTIF(SCRAPERDATA!A:A,A2:A),"Found","Not Found")))
```

### HELPERS
Backup of SCRAPERDATA timestamp at A1:B1. Restored by `onEdit` trigger if SCRAPERDATA W1:X1 is accidentally cleared.

### RUN_LOG
Appended automatically after every dealer run. **23 columns (A–W):**

`run_timestamp | dealer_key | dealer_name | order_id | total_ordered | total_matched | total_new | total_po | total_cpo | total_cpo_el | new_dupes | po_dupes | cpo_dupes | cpo_el_dupes | total_dupes | total_produced | qr_codes_generated | output_doc_id | run_duration_sec | errors | notes | produced_vins | vin_log_status`

- **`order_id` (col D)** — Pipedrive Deal ID, entered (or confirmed) on the post-run **finalization card**. **Never blank** — a row cannot be finalized without one; `test` marks test runs. *(v2.10: RUN_LOG rows are written only at finalization, never during the run; abandoned runs never appear here.)*
- **`total_new` through `total_cpo_el` (cols G–J)** — Per-type gross counts (New, PO, CPO, CPO-EL) read from the BILLING sheet after the run.
- **`new_dupes` through `cpo_el_dupes` (cols K–N)** — Per-type duplicate counts from the BILLING sheet.
- **`total_dupes` (col O)** — Sum of all duplicate counts.
- **`total_produced` (col P)** — Total matched vehicles (equals `total_matched`).
- **`produced_vins` (col V)** — CSV string of all VINs produced in this run, read from ORDERMATCH col E. Used by the VIN Log Updater commit flow.
- **`vin_log_status` (col W)** — Lifecycle status. Blank = pending, `committed` = VINs written to SF_VIN_LOGS, `rolled_back` = VINs were committed then removed, `deleted` = soft-deleted from the VIN Log view (`deleteRun`; hidden from `getRunsForDealer`/`readRunLog_` (`rlLiveRuns_`), row kept so cached rowIndex values, the col-D dup guard and stats stay intact; reversible by clearing the cell).

> **Note:** The RUN_LOG was expanded from 19 → 23 columns in May 2026. The prior schema had lumped `total_used` (col H) and `used_dupes` (col J) as combined New+PO counts. The current schema has individual columns for all four vehicle types. Any historical rows written before the expansion will have blank values in the new columns. `produced_vins` moved from col R → col V and `vin_log_status` from col S → col W at the same time.

### IMPORT_STATS *(added June 2026)*
Per-location import history, appended by `writeImportStats_()` after every `importScraperData()` call — one row per scraper location per import. **13 columns (A–M):**

`timestamp | scraper_location | total | new | po | cpo | cpo_el | other_types | onlot | offlot | other_status | no_price | no_stock`

- Serves as the rolling baseline for `checkImportHealth_()` (see Code.gs Section 29)
- Write is wrapped in try/catch — a failure here never breaks an import
- If the sheet is missing, the write is skipped with a log entry (no error)

### ORDER_STATS *(added June 2026)*
Clean per-run analytics, appended by `writeRunStats_()` alongside the main RUN_LOG row (which the run ledger writes, `ledgerFinalizeRun_`); written only when finalize created a new row, so a retry never double-counts. **12 columns (A–L):**

`timestamp | dealer_key | dealer_name | order_id | vins_ordered | vins_matched | vins_produced | match_rate | new | po | cpo | cpo_el`

- `match_rate` = `vins_matched / vins_ordered` (0 when nothing ordered)
- Designed as a flat analytics table — no formulas, no formatting — so it ports directly to a Postgres table in V3
- Write is isolated in its own try/catch — failure is non-fatal and never breaks a run

### DASHBOARD *(added June 2026)*
Live operations dashboard, rewritten automatically by `refreshDashboard_()` at the end of every scraper import (Code.gs Section 30). Layout:

- **Row 1** — title banner; **Row 2** — last import timestamp; **Row 4** — INVENTORY SNAPSHOT header; **Row 5** — column headers
- **Rows 6+** — one row per scraper location, sorted alphabetically (10 columns: location, new, po, cpo, cpo_el, other, total, onlot, offlot, spare)
- **TOTALS row** immediately after the last location row
- Below the table, at **dynamic row positions** (recomputed from the current location count): **RUN LOG SUMMARY** (6 formula columns), **MOST RECENT RUN** (7 formula columns), and **RUNS BY DEALER** (9-column QUERY over `RUN_LOG!A:W` grouped by dealer, sorted by run count)
- All dashboard formulas are IFERROR-wrapped; stale rows beyond the current location count are cleared on every refresh
- All formatting is applied programmatically and dynamically — **no merged cells** (merged cells broke repositioning when the location count changed)
- Constants: `DASHBOARD_LOCATION_START_ROW = 6`, `DASHBOARD_MAX_LOCATIONS = 60`
- Non-fatal: a dashboard failure never breaks an import

---

## SF_DEALER_CONFIG — Tab Structure

### DEALERS Tab
One row per dealer (43 rows; 29 active), 23 columns (A–W).

#### Active Columns

| Col | Field | Description |
|---|---|---|
| A | `dealer_key` | Unique all-caps identifier (e.g. `AUFFENBERG_HYUNDAI`). Must match SF_VIN_LOGS tab name. |
| B | `dealer_name` | Human-readable name shown in modal dropdown. |
| C | `orders_col` | Column letter in SF_SYSTEM_MASTER ORDERS tab. |
| D | `qr_folder_id` | Drive folder ID where QR PNGs are saved. |
| E | `output_folder_id` | Per-dealer output folder override. Leave blank to use global constant. |
| F | `use_stock_not_vin` | **DORMANT** — legacy flag, was FALSE for every dealer; its code guards were removed (VIN is always the primary key, ORDERMATCH always matches col A). Column kept append-only. The planned stock→VIN fallback (substitute the VIN when an ordered identifier only matches the Stock column) is a separate feature that would be built fresh. |
| G | `linkbuilder_col` | Which LINKBUILDER column URLs are read from. `B` for most dealers, `C` for BMW of Columbia. |
| H | `utm_base_url_override` | Replaces vehicle URL entirely for QR link building. Used by Serra Honda (AutoFi format). |
| I | `data_transforms` | JSON find/replace rules applied to SCRAPERDATA after pasting. See Data Transforms section. |
| J | `scraper_location_name` | Exact value in SCRAPERDATA Location column (col T) used to filter rows for this dealer. |
| K | `qr_local_prefix` | Filename prefix for QR PNGs (e.g. `Pappas_Toyota` → `Pappas_Toyota_QR_Code_1.PNG`). |
| L | `active` | TRUE = dealer appears in modal dropdown and can be run. |
| M | `notes` | Internal notes. |
| N | `pipedrive_prefix` | `PIPEDRIVE` if dealer uses Pipedrive deal IDs as order numbers. |
| O | `type_rules` | **DORMANT** *(v2.12)* — JSON array of per-type rules. No longer read by the run (the Pipedrive product map is the sole per-type config); kept as a historical record only (the one-time col-O migration is complete and the migrator was removed after all 29 active dealers were verified migrated). See Type Rules section. |
| W | `filtering_rules` | **CAO and run-time filter config.** JSON object. See Filtering Rules section. |

**Note on column indices (CFG object):** The CFG constant in Code.gs uses 0-based column indices. Key values: `KEY:0, NAME:1, ORDERS_COL:2, QR_FOLDER_ID:3, OUTPUT_FOLDER:4, LINKBUILDER_COL:6, UTM_BASE_URL:7, TRANSFORMS:8, SCRAPER_LOCATION:9, QR_PREFIX:10, ACTIVE:11, NOTES:12, PIPEDRIVE_PREFIX:13, TYPE_RULES:14, FILTER_RULES:22`. **There is no `USE_STOCK` key** — index 5 (col F `use_stock_not_vin`) is skipped entirely; the column is dormant and append-only.

Columns P–V are deprecated/unused remnants from earlier iterations. Safe to ignore.

### USER_PROFILES Tab
Per-user configuration for the "Running as:" selector in the Run Dealer modal. **Edit directly in the sheet — one row per person who runs orders.**

| Col | Field | Description |
|---|---|---|
| A | `user_key` | Short unique identifier (e.g. `nick`). Must be lowercase, no spaces. |
| B | `display_name` | Name shown in the "Running as:" dropdown (e.g. `Nick`). |
| C | `qr_local_base_path` | Full local path to the QR folder on that user's machine. Windows: `C:\Users\Name\Documents\QRS\`. Mac: `/Users/name/Desktop/QR/`. Trailing separator is added automatically if omitted. |

**To add a new user:** append a row. No code changes or script redeployment required.

### NORM_MAPS Tab
Live source of truth for all scraper data normalization rules. **Managed via SilverFox V2 → Manage Normalization Maps — do not edit directly.**

**Structure:** Three columns — `map` | `input` | `output`

**Maps:** `global` (all columns), `type` (col C), `status` (col I), `price` (col J), `trim` (col G)

**Reference columns (E onward):** a **static, on-demand** reference area — one column each of sorted unique SCRAPERDATA values for `Type, Make, Model, Trim, Status, Body Style, Fuel Type` (header shows the distinct count), plus a "Refreshed: …" timestamp. Regenerated by `refreshNormReference()` (menu: **Refresh Norm/Field Reference**), which scans SCRAPERDATA once and writes plain values — zero ongoing recalc cost. Use it to spot new raw values needing normalization rules **and** to see the exact raw values available when authoring `filtering_rules` targeting conditions. The script only reads cols A–C; E+ is inert scratch space and never affects normalization. *(These were live `UNIQUE()` formulas until June 10, 2026 — at 10k+ SCRAPERDATA rows their recalculation made programmatic access to SF_DEALER_CONFIG time out, so they were replaced with this on-demand writer. Do not reintroduce volatile full-column formulas here.)*

**Normalized output values:**
- Type: `New`, `PO`, `CPO` (CPO-EL passes through unchanged — MBCC only)
- Status: `ONLOT`, `OFFLOT`

**Matching:** Case-insensitive exact match on full trimmed cell value. Rules evaluated top-to-bottom, first match wins. For Type map, more specific strings must appear above broader ones (`Certified Used` before `Certified`).

**Fallback:** Code.gs contains hardcoded `NORMALIZATION_MAPS` constant as read-only fallback if the tab is missing. Never the live source.

---

## Type Rules System

**The per-type output config (CSV schema + QR UTM) now lives in the Pipedrive product map, not in `type_rules`** *(v2.12)*. Each type's `product_map` entry (`PIPEDRIVE` tab col E, and `source_product_map` col L for a `source_split` dealer's secondary output) carries `{product_id, variation_id?, schema?, utm?}`: the same mapping the user already picks for billing now drives billing, the CSV layout, the grouping, **and** the QR UTM. This resolves "schema ≠ template" — the *product* carries the template identity.

**`type_rules` (DEALERS col O) is DORMANT** — it is no longer read by the run. It survives only as (a) the source for the one-time `migrateTypeRulesIntoProductMap()` migration and (b) a historical record. `getTypeRules_` is kept for that migration only; the Type Rules editor tab in the Dealer Rules view is **removed**. *(Before v2.12, col O was the live per-type config; a brief intermediate step in the same release had made the product `schema` the primary source with `csv_schema` as a fallback — that fallback is now gone too.)*

### How the run builds its rules

After the ORDERMATCH match (so the matched types are known), `runDealer`:

1. reads the dealer's product maps via **`getCsvProductMaps_(dealerKey, sourceSplit)`** → `{main, secondary}` (main = product maps merged across billing groups, first-wins; secondary = a `source_split` group's `source_product_map`);
2. **validates** with **`validateProductMapForRun_(matchedTypes, mainMap)`** — any matched type whose entry is missing a `product_id` **or** a `schema` makes the run **THROW** a clear Error ("Cannot run `<dealer>` — no product/schema set for type(s): X. Set them in Dealer Rules → Pipedrive."), caught by the existing run try/catch → `setProgressError_` → surfaced in the run modal like any failure. (UTM is **not** required.)
3. builds the run's type rules with **`buildTypeRulesFromProductMap_(productMap)`** — one synthetic rule `{match: type, csv_schema: entry.schema, utm: entry.utm}` per mapped type, **ordered CPO-EL before CPO** (load-bearing — `matchRule_` is substring-based: `"CPO"` ⊂ `"CPO-EL"`, `"PO"` ⊂ `"CPO"`).

Those synthetic rules feed `buildLinks_`/`buildUtmFormula_` (QR UTM) and `buildCSVSheet_`/`csvOutputGroups_`/`resolveRuleSchema_` (CSV schema/grouping) **unchanged** — only the *source* of the rules changed (product map, not col O). Because the synthetic rule's `csv_schema` **is** the product's `schema`, there is **no run-time fallback** to col O, and the old **`*` catch-all is gone** — an unmapped or unexpected (normalization-missed) type blocks the run rather than falling through.

**Consequence:** the run now **requires a complete product map for every dealer — even test runs** (each matched type needs a product + a schema). Prerequisite: run `migrateTypeRulesIntoProductMap()` once, then finish the Pipedrive product config.

**Critical:** product-map type keys must use post-normalization type strings: `New`, `PO`, `CPO`, `CPO-EL`. Never use raw scraper values like `Used`, `Certified`, etc.

### Grouping & CSV output naming

`csvOutputGroups_` groups the synthetic rules by their **resolved schema** (`resolveRuleSchema_` → `product_map[type].schema`): types resolving to the **same** schema merge into one CSV sheet. One resolved schema → a single `CSV` sheet; multiple → one sheet per schema named `CSV_<SCHEMA>` (e.g. `CSV_SC`, `CSV_SCP`). For a `source_split` dealer the main and secondary outputs are grouped by their **own** product maps (`product_map` vs `source_product_map[group]`), so the subprime site can use a different layout. See **Pipedrive Integration → PIPEDRIVE config tab** for the per-mapping `schema`/`utm` keys.

---

## Vehicle-Type Registry *(v2.13 — merged to `main` June 25, 2026; deployed; active)*

> **Status:** **merged to `main` June 25, 2026 (v2.13), deployed, and active.** After `clasp push` the user added a real custom type and ran an end-to-end test order that worked; the live `PIPEDRIVE_SETTINGS` now carries a `vehicle_types` row. With no extra types added the registry returns exactly the canonical four and behavior is byte-identical to before, so the deploy was safe to ship dark.

The vehicle **type** — `New` / `PO` / `CPO` / `CPO-EL` — was a fixed four hardcoded in ~14 places. It is now a **dynamic registry**: the four are protected built-ins, and a user can add new types on the fly from the **Dealer Rules** screen. A registered type is recognized **everywhere** that enumerates types — the Allowed-Types and Exclude-from-CAO pills, seasoning, the Pipedrive product picker, the BILLING sheet, Pipedrive line items, and the dashboard/analytics — with **no per-type code**.

### Storage + single source of truth

- **Built-ins:** `CANONICAL_TYPES = ['New', 'PO', 'CPO', 'CPO-EL']` (Code.gs constant) — always present, never removable, and the basis for the legacy per-type RUN_LOG / ORDER_STATS billing columns.
- **User-added extras:** a JSON array in the **`PIPEDRIVE_SETTINGS`** tab (SF_DEALER_CONFIG) under key **`vehicle_types`** (constant `PD_VEHICLE_TYPES_KEY`), read/written via the generic `getPipedriveSettingValue_` / `setPipedriveSettingValue_` accessors.
- **`getCanonicalVehicleTypes_()`** is the single source of truth: the de-duplicated (case-insensitive) **union of `CANONICAL_TYPES` (always first, in order) + the stored extras**, cached per execution (`_vehicleTypes_`). **Fail-safe:** the built-ins are always present even if the stored value is missing, partial, or malformed — a stored value can only ever *add* a type, never drop or reorder the protected defaults. This is the guaranteed floor: with no `vehicle_types` row the union is exactly the canonical four, so the registry is byte-identical to the old hardcoded four until a type is actually added.
- `PD_TYPE_KEYS` (the old `[{type, gross, dupes}]` array) was **removed** and folded into `CANONICAL_TYPES` + **`CANONICAL_BILLING_FIELDS`** (canonical type → its legacy billing-totals field names, e.g. `CPO-EL → {gross:'totalCPOEL', dupes:'cpoElDupes'}`).
- Helpers: `getExtraVehicleTypes_()` (extras only), `isCanonicalType_(label)` (is it a protected built-in?).

### Client-callable registry API

| Function | Behavior |
|---|---|
| `getVehicleTypes()` | Returns the full registry (`getCanonicalVehicleTypes_()`). |
| `addVehicleType(label)` | Validates — non-blank, ≤40 chars, no case-insensitive duplicate, and **rejects reserved billing-sheet labels** ("Total Ordered" / "Total Matched in Scraper" / "Total Duplicates" / etc. and any name ending in " Dupes") that would collide with `readBillingTotals_`'s row parsing — then appends to the extras, busts the cache, and returns the updated list. **Throws** on invalid input. |
| `removeVehicleType(label)` | **Guarded** (see below). Refuses a built-in or an in-use type. Returns `{ok, types?, blockedBy?, message?}`. |

Surfaced to the editors via `getRulesEditorBootstrap` (`vehicleTypes`) and `getPipedriveDealerEditorData` (`types`).

### Assignment is a separate, deliberate step (register-only by decision)

"Add New Type" only **registers the label** — it does not touch any vehicle. A new type is **inert until vehicles normalize to it**: the user maps a raw scraper value to the new type in **Manage Normalization** (or the feed already emits the label). The Add UI shows a hint saying so. (This keeps the registry a vocabulary list, decoupled from the normalization rules that actually assign a type.)

### Remove guard — scans EVERY place a type can be referenced

`removeVehicleType` refuses to delete a type that is still in use, so a removal can never leave a dangling reference. **`dealersUsingType_(type)`** (read-only) scans **every dealer's `filtering_rules` (col W) and every `PIPEDRIVE` row** and returns the blocking dealer **names** so the UI can explain the refusal:

- **`filterRulesUseType_(fr, targetLower)`** checks `allowed_types`, `cao_exclude_types`, `seasoning[].type`, **`billing_split` when `field:"type"`** (checks its `values`), and **`targeting_rules` conditions** — a `{field:"type"}` leaf, **recursing nested AND/OR groups**.
- **`pdRowUsesType_(row, targetLower)`** checks the `product_map` and `source_product_map` keys.

> The `targeting_rules` and `billing_split(field:"type")` scans were **added in the `ed0b5f8` remove-guard fix** after a config review — live dealers **Bommarito Cadillac, Pundmann Ford, and Dave Sinclair St. Peters** use `{field:"type"}` targeting conditions, so without the fix an in-use type could have been wrongly deleted, leaving a dangling condition. (Same lesson as the inert-config landmines elsewhere: a usage guard must enumerate every reference site.)

### Backend — billing/run go dynamic, fixed log schemas untouched

- **`readBillingTotals_`** now returns a **`byType: {<type>:{gross,dupes}}`** map (registry-driven row labels) **and** keeps the legacy `totalNew` / … / `cpoElDupes` fields, derived from `byType` via `CANONICAL_BILLING_FIELDS`. So **RUN_LOG cols G–N and ORDER_STATS are byte-identical** (`writeRunLog_` is unchanged there); `byType` is the dynamic interface, the canonical fields are the back-compat shim.
- **`buildLineItems_`** iterates the mapped product-map types reading `billing.byType[type].gross` (was `PD_TYPE_KEYS` + `billing.totalNew`); **`bySourceToBilling_`** emits the `byType` shape. Quantity stays **GROSS** — a VIN-log dupe is still produced and billed.
- **`renderBillingSheet_`** `TYPE_ORDER` is now `getCanonicalVehicleTypes_()`: a registered type gets a clean fixed row; the **"⚠ unexpected type"** path now means "in the data but not registered."
- **`buildTypeRulesFromProductMap_`** replaced its hardcoded `['CPO-EL','CPO','New','PO']` order with **sort-by-length-descending (longest match first)** — the generic substring-safety rule for `matchRule_` (which is `indexOf`-based, so `CPO` must not precede `CPO-EL`). Same order for the canonical four; orders any user-added type safely.

### UI — Dealer Rules (`ViewRules.html`)

- The **Allowed Types** and **Exclude-from-CAO** pills and the **seasoning** type dropdown render from the registry (`renderTypePills`, preserving the current selection across re-renders; a saved seasoning type that's somehow no longer registered is preserved defensively).
- A **"+ Add type"** control (`addNewType` → `addVehicleType`) registers a type system-wide and auto-selects it for the current dealer (so a product can be mapped to it). A **× on user-added pills only** (`removeTypeFromPill` → `removeVehicleType`, guarded) — built-ins (the client `BUILTIN_TYPES`) never get a ×. The type is read from the pill's **`data-type`**, never interpolated into the inline `onclick` (apostrophe-safe — see the inline-handler LEARNING).
- The **Pipedrive product picker is filtered to the dealer's Allowed Types** via **`pdEffectiveTypes()`** (the active Allowed-Types selection, registry order preserved; **none selected = "all types pass" → show all**). It re-renders when Allowed Types changes (toggle / add / remove) and after the filtering panel loads (handling the dealer-change load-order race).
- **A hidden type's product mapping is preserved automatically:** `buildProductMap_` serializes the **model** (`pdSelections[group].productMap`), not the rendered rows — filtering only changes what `pdRenderProductRows_` *renders*, so a mapping for a type that's currently filtered out still round-trips on save. (Same end as the existing "preserve-already-saved" backstop, with zero extra code.)

### Analytics — dynamic dashboard + a new long-format tab

Decision: **per-type history goes in a long-format tab + a dynamic dashboard; the fixed log schemas keep their canonical-four columns** (a new type folds into existing totals / "Other" there, so RUN_LOG / ORDER_STATS / IMPORT_STATS never change shape).

- **New `ORDER_TYPE_STATS` tab** (SF_SYSTEM_MASTER): `timestamp | dealer_key | dealer_name | order_id | type | produced | dupes` — **one row per type present in a run** (gross or dupes > 0), written by `writeRunLog_` from `billing.byType` in its own non-fatal try/catch (auto-created by `createOrderTypeStatsSheet_`). Gives complete per-type history for **any** type without a schema change, and — like ORDER_STATS — is a flat, formula-free table that ports 1:1 to a V3 Postgres table.
- **`computeImportReview_`** tallies inventory per registered type into `locationDetail.byType` (the canonical `new/po/cpo/cpo_el/other_types` fields are still computed for the fixed IMPORT_STATS).
- **`refreshDashboard_`** — the INVENTORY snapshot gets a **dynamic column per registered type + "Other"** (vehicles whose type isn't registered), and a new **RUNS BY TYPE** section (per-type COUNTIF/SUMIF over `ORDER_TYPE_STATS`; the criterion references the type cell so a quoted label can't break the formula). RUNS BY DEALER stays the **last, spilling** QUERY (its per-type sums still read the fixed RUN_LOG cols G–J); the clear range was widened (rows + cols) for the added block. Because the dashboard is regenerated from scratch on every import — no readers, no history — it can go fully dynamic freely.
- **ViewImport** — the "unexpected type" review badge now reads the registry (`getVehicleTypes` → `window.importKnownTypes`) so a registered type isn't flagged (cosmetic — badge color only).

---

## Filtering Rules System

`filtering_rules` (col W in DEALERS) controls which vehicles are included in CAO pre-fills and all order runs. JSON object stored per dealer.

**Full schema:**
```json
{
  "allowed_types":  ["New", "PO", "CPO"],   // omit = all types pass
  "exclude_status": ["OFFLOT"],             // omit = no status exclusions
  "require_stock":  true,                   // omit = stock not required
  "require_price":  false,                  // omit = price not required
  "min_price":      0,                      // omit = no floor
  "max_price":      999999,                 // omit = no ceiling
  "seasoning": [
    { "type": "New", "days": 7 },
    { "type": "PO",  "days": 0 }
  ]
}
```

**Rules are dealer-wide except `seasoning`, which is per type.** All fields are optional — omitting a key applies no restriction for that dimension.

**`require_stock`:** Rejects vehicles where the stock column value is blank or `*`.

**`require_url`:** Rejects vehicles whose Vehicle URL (col U) is blank or `*` — no link to build a QR from (reason `no_url`).

**`require_price`:** Rejects vehicles where price is blank, `*`, `callforprice`, or non-positive. Currently enabled only for Glendale CDJR.

**`csv_uppercase`:** (Sep 2026) **Output formatting, not a filter.** When `true` (strict boolean), every CSV **data** cell is upper-cased at write time — `buildCSVSheet_` → `writeGroup_` folds each value through the pure `csvUppercaseCell_` AFTER `csvCellValue_`, so Run-table edits are folded too. Headers are never touched (VersaWorks/Illustrator variable names must match the template); QR file-path codes (`@QR`/`@QR2`, `CSV_UPPERCASE_SKIP_CODES`) are skipped so case-sensitive filesystems still resolve the PNGs; numbers/Dates/blanks pass through. Read fresh at the CSV step via `getDealerFilterRules_(config).csvUppercase` (the step-8.5 filter object is skipped on `bypassFilters` runs). Selection, billing, and Pipedrive are unaffected. The Rules editor's Flags card exposes it as "Uppercase CSV Output" and emits the key only when ON. Intended for a single account whose template needs all-caps text.

**`seasoning`:** Filters on SCRAPERDATA col N (Date In Stock). A vehicle passes if `today - dateInStock >= required days`. Vehicles with unparseable dates pass through.

**Rejection reasons** (shown in CAO summary and logged during runs): `no_stock`, `no_price`, `no_url`, `type`, `status`, `price_low`, `price_high`, `seasoning`, plus `cao_excluded` (from `cao_exclude_types`) and `rule:exclude_order` / `rule:exclude_cao` (from `targeting_rules`). The CAO summary renders these dynamically.

### Targeting rules & CAO exclusions *(targeting_rules — deployed June 17, 2026; replaces `conditions`)*

Two optional keys extend the flat rules above with granular, field-based targeting — fully configurable in the **Dealer Rules** view (🚀 Open SilverFox → Dealer Rules → Filtering Rules tab), no code per dealer.

**`targeting_rules`** — an array of **IF (nested AND/OR conditions) THEN action** rules. Replaces the old flat `conditions` array (and its `applies_to`). Each rule:
```json
{ "action": "exclude_order",
  "group": { "match": "all",
             "children": [ { "field": "type",  "op": "in", "values": ["PO","CPO"] },
                           { "field": "price", "op": "lt", "values": [35000] } ] } }
```
- **`action`** — what to DO when the rule's condition group matches the vehicle:
  - `drop_on_import` — at IMPORT, the row is dropped **before dedup**, scoped to the dealer's Location (`getImportDropLocations_`/`dropRowsOnImport_`); it never enters SCRAPERDATA. (Used to drop e.g. subprime cars from a dealer's direct feed. The import review reports the dropped count.)
  - `exclude_cao` — skipped during CAO auto-fill **only** (still prints when entered manually).
  - `exclude_order` — skipped during CAO **and** order runs (the "Bypass filtering rules" checkbox is the per-run override).
- **`group`** — `{ match: "all"|"any", children: [...] }`. `all` = AND (every child matches), `any` = OR (some child matches). A child is either a **condition** `{field, op, values}` or a **nested group** — so `(A AND B) OR C` is expressible. An empty group matches nothing (fail-safe).
- **condition `field`** — **any data SCHEMA column** (key), mapped to its SCRAPERDATA index by the cached, schema-driven `getFilterFieldIndex_()` (replaced the static `FILTER_FIELD_INDEX`), so a rule can target every column **including ones added via the Data Sources screen**. The Rules editor Field dropdown reads the schema via `getRulesEditorBootstrap`. *(For CAO/run filtering to read appended columns, `getDealerScraperData_` returns full width; `pasteScraperData_` slices to the base 21 for the output doc.)*
- **condition `op`** — `in`, `not_in`, `contains`, `not_contains`, `starts_with`, `not_starts_with` (string, case-insensitive; the positive string ops match **any** value — OR), or `gte`, `lte`, `gt`, `lt` (numeric; price-safe — strips `$`/`,` before compare, since prices are stored as text). *(`gt`/`lt` were added for this model; `starts_with`/`not_starts_with` added July 2026 for Weber Chevy's "drop stock numbers starting with W"; the `drop_on_import` operator was removed — it's now an action.)*
- **Fail-SAFE (note the polarity flip from the old `conditions`):** a rule fires an **exclusion** when it matches, so every predicate fails to **no-match** on misconfiguration — unknown field/op, empty values, unparseable number, or an empty group → **the rule does not fire** (the vehicle is kept). A config typo can never silently mass-exclude a dealer's inventory. *(The old `conditions` were inclusion filters and failed OPEN — kept the vehicle on misconfig — which was the correct direction for inclusion. Same end result: misconfig → vehicle kept.)*
- Engine: `conditionMatches_` (leaf predicate) → `groupMatches_` (recursive AND/OR) → `ruleMatches_`; `applyFilteringRules_` runs `exclude_order` rules in both phases and `exclude_cao` rules in CAO only. Rejection reason is `rule:exclude_order` / `rule:exclude_cao` (tallied dynamically in the CAO summary).

**`cao_exclude_types`** — array of types removed from CAO auto-fill **only** (the "manual-only type" mechanism — they still print when entered manually). **Unchanged by the targeting_rules overhaul** — these remain a separate, simple set of pills in the editor (the easy path), coexisting with the more capable `exclude_cao` action. Keep the type in `allowed_types` so manual runs aren't blocked.

**Example dealers** (post-migration — the full June 2026 before/after record is archived in the brain at `04-Archives/targeting-rules-migration.md`):
- *Bommarito Cadillac / Dave Sinclair St. Peters* — exclude used under $35k from orders: `{"action":"exclude_order","group":{"match":"all","children":[{"field":"type","op":"in","values":["PO","CPO"]},{"field":"price","op":"lt","values":[35000]}]}}`
- *Pundmann Ford* — exclude trucks (model OR trim contains an `any` list) from orders, plus used <2022 and used <$35k as two `all` rules; New-from-CAO still handled by the unchanged `cao_exclude_types:["New"]` pill.
- *Frank Leta Honda* — drop subprime on import: `{"action":"drop_on_import","group":{"match":"all","children":[{"field":"subprime","op":"contains","values":["Subprime"]}]}}`

### Billing split *(v2.9 — June 12, 2026; deployed)*

**`billing_split`** — optional object for dealers whose single scraper feed serves **two billing accounts** (MBCC cars vs Sprinter/Metris vans). One run, one CSV (one Illustrator setup); billing separated per account.

```json
"billing_split": {
  "group_name": "SPRINTER",
  "deal_label": "Sprinter Deal ID",
  "field": "model",
  "op": "contains",
  "values": ["Sprinter", "Metris"]
}
```

- `field` — `model`, `make`, `trim`, or `type`. These are **ORDERMATCH vehicle keys** (the split classifies matched vehicles at billing time), deliberately *not* `FILTER_FIELD_INDEX`.
- `op` — `contains` or `in`; case-insensitive; matches **any** value (OR).
- `deal_label` — label for the optional second deal ID field in the Run Dealer modal and the group's finalization card (defaults to `<group_name> Deal ID`).
- **Fail-safe:** absent or malformed → the run behaves exactly as a normal single-billing run (`getBillingSplit_` returns null).
- **Not a filter.** The split is billing-time classification only — it never removes vehicles, and it applies even when "Bypass filtering rules" is checked.

**Effects when active and the run contains group vehicles:** the output doc gets **BILLING** (primary account — group units excluded; carries the not-found list) plus **BILLING_<group_name>** (created on demand; identical five-section layout); the post-run panel shows **two finalization cards** (one per account, each requiring its own deal ID to finalize — see v2.10), producing up to **two RUN_LOG rows** (notes col U = `SPLIT:PRIMARY` / `SPLIT:<group>`; same output_doc_id) plus matching ORDER_STATS rows. Either card can instead be abandoned. Commit/rollback in the VIN Log Updater works per account against the dealer's **single** VIN log tab — group VINs are logged under the group's deal ID; duplicate detection is identifier-based and unaffected. Zero group units in a run → BILLING_<group> is still written (zeroed) but there is no group card (note: `split: 0 <group> units` on the primary entry). Sheet-side QUERYs that count RUN_LOG rows see a fully-finalized split run as two rows — filter on `notes` if exact run counts matter.

### Source split — dual-site dealers *(June 2026 — merged to `main`; deployed, config-gated)*

**`source_split`** — optional object for a dealer whose single Location spans **two websites** (Frank Leta's main site + the AutoLoanPro subprime site, which is a superset). One run, **one billing sheet, one Pipedrive deal**, but **two CSV outputs** split by URL domain. The inverse of `billing_split` (which splits billing and keeps one CSV).

```json
"source_split": { "group_name": "AUTOLOANPRO", "url_contains": "autoloanpro" }
```

- `url_contains` — substring matched (case-insensitive) against the Vehicle URL to identify the **secondary-site** listing.
- `group_name` — suffix for the secondary CSV sheet (`CSV` → `CSV_AUTOLOANPRO`) and the dedup scope label.
- **Fail-safe:** absent/malformed → `getSourceSplit_` returns null and the run is a normal single-CSV run.

**Two effects:**
1. **Run (`buildCSVSheet_`):** matched cars whose URL contains the marker go to **`CSV_<group>`**; the rest to the normal **`CSV`** (per type rule; same schema/UTM). Both sheets always written (secondary may be empty). QR per-row already points at each car's own URL. **The deal and RUN_LOG are unchanged — one of each** (no `billing_split` here). The single **BILLING** sheet gains a **"BY SOURCE (QTY PER SKU)"** section: per source (`Main Site`, `<group>`) × type counts plus per-source totals (`renderBillingSheet_` gains a `sourceSplit` param), so the correct quantity per SKU can be entered in the one Pipedrive deal. Labels are source-prefixed (`Main Site — PO`) so they never collide with the trimmed type labels `readBillingTotals_` reads for the RUN_LOG.

   **Pipedrive (per-source products):** the secondary output can map to its **own** Pipedrive products on this **same** deal — `PIPEDRIVE` tab col L `source_product_map`, pushed as extra line items alongside the main `product_map`. The BY SOURCE section above is what supplies the per-source quantities to the push. See *Per-source product config — `source_split` dealers* in the Pipedrive Integration section.
2. **Import (`dedupeScraperRows_`, via `getSourceSplitLocations_`):** the "main first, then secondary" waterfall is resolved at import — when the same VIN appears with a main-site URL and a marker URL **within a Location that has `source_split` configured**, the **main** listing is kept automatically (no conflict prompt), regardless of import order or whether the feeds arrive together or as separate re-run merges. **Scoped strictly by Location**, so no other dealer's dedup is touched. Net SCRAPERDATA: one row per VIN — main URL for cars on both sites, AutoLoanPro URL only for subprime-only cars.

**Activation:** configure it in the **Dealer Rules editor → Filtering tab → "Dual-Site Source Split"** (enable + group name + URL-contains), which writes the `source_split` key to `filtering_rules` (col W) — or hand-edit col W. Inert until present (and until marker URLs exist in the data — e.g. a manually-imported AutoLoanPro feed).

### Where filtering is applied

**At CAO pre-fill time** (`getCaoVins`, phase `cao`): applied to raw SCRAPERDATA rows, then VIN log dedup. `targeting_rules` (`exclude_order` + `exclude_cao` actions) and `cao_exclude_types` are all active.

**At run time, step 8.5** (`runDealer`, phase `run`): applied to the ordered VINs array before the ORDERMATCH QUERY is written. `targeting_rules` `exclude_order` actions are active; `exclude_cao` actions and `cao_exclude_types` are **not** (so manual-only types print). `drop_on_import` actions never run here — they fire at import time. If all VINs are filtered, the run aborts with a descriptive error.

**Bypass:** The Run Dealer modal has a "Bypass filtering rules" checkbox. When enabled, step 8.5 is skipped entirely — the per-run override for manual orders.

### Current filtering_rules by dealer category

Nearly all active dealers have `require_stock: true` and `exclude_status: ["OFFLOT"]` as baseline rules. Exceptions: SoCo DCJR has no `allowed_types` restriction (all types pass); BMW of West St. Louis omits `exclude_status`.

| Category | `allowed_types` | `require_price` |
|---|---|---|
| Used-only dealers (incl. Mazda of Columbia) | `["PO","CPO"]` | false |
| New-only dealers | `["New"]` | false |
| New + Used dealers | `["New","PO","CPO"]` | false |
| Mercedes-Benz of Creve Coeur | `["PO","CPO","CPO-EL"]` | false |
| Glendale CDJR | `["PO","CPO"]` | **true** |
| Serra Honda | `["New","PO","CPO"]` + **7-day PO seasoning** (`New: 0, PO: 7, CPO: 0`) | false |
| Inactive legacy dealers | minimal `{"require_price":false}` (no restrictions) | — |

---

## Pipedrive Integration *(v2.12 — merged to `main` June 24, 2026; deployed)*

Pushes a **finalized** run into Pipedrive as a deal with per-type product line items. It is a **separate, explicit step taken AFTER in-system finalization** — never automatic, and never before the run's RUN_LOG row (with its Deal ID in col D) exists. All of it lives in **Code.gs Section 31**. The code is deployed on `main`; the feature **activates per dealer once its live config is filled in** — the ScriptProperties secrets + the `PIPEDRIVE_SETTINGS` global rules + the per-dealer `PIPEDRIVE` config rows (including the product map). Until then it is inert (no global rules + no product map = a no-op push, and a dealer's run blocks if its product map is incomplete — see *PIPEDRIVE config tab* and *Type Rules System*).

### Secrets — ScriptProperties only
The API token and connection defaults live in `PropertiesService.getScriptProperties()`, **never in the repo or a sheet**: `PD_API_TOKEN`, `PD_COMPANY_DOMAIN`, `PD_DEFAULT_PIPELINE_ID`, `PD_DEFAULT_STAGE_ID`, `PD_DEFAULT_CURRENCY` (read by `pdGetSecrets_`). `setupPipedriveSecrets(token, domain, pipelineId, stageId, currency)` validates the token + domain with a live `GET /users/me` **before** persisting anything (nothing is saved on a failed validation). `getPipedriveStatus()` reports connection state to the config UI and **never returns the token**.

### Global deal-field rules — `PIPEDRIVE_SETTINGS` tab (SF_DEALER_CONFIG)
Deal-field mapping is **global** (not per-dealer). A simple **`PIPEDRIVE_SETTINGS`** key/value tab (`key | value`, auto-created by `getOrCreatePipedriveSettingsSheet_`) holds the global settings. Its primary row is key **`deal_field_rules`**, whose value is a JSON **array of rules**; a second key, **`product_org_field`**, scopes the product picker (see *Org-scoped product picker* below) and a third, **`install_cost_config`**, configures the install line item + Design no-charge variation (see *Install cost & Design no-charge variation* below). Generic `getPipedriveSettingValue_(key)` / `setPipedriveSettingValue_(key, value)` accessors read/upsert any row. Each deal-field rule sets **one** deal field, in one of three modes:

- **copy** — `{ "id", "deal_field", "type", "mode": "copy", "org_field", "option_map"? }`. Reads the org's custom field `org_field` and copies it to `deal_field` (the old per-dealer `field_map` behavior; `option_map` translates an enum/set option id; `type: "monetary"` writes the `<deal_field>_currency` companion).
- **conditional** — `{ "id", "deal_field", "type", "mode": "conditional", "group", "then_value", "else_value" }`. *IF* the org's fields match `group` *THEN* `deal_field = then_value` *ELSE* `else_value`. `group` is the **same shape as a targeting rule** — `{ "match": "all"|"any", "children": [ {field, op, values} | nested group ] }` — except each condition's `field` is a **Pipedrive org-field key** (not a SCRAPERDATA column).
- **constant** — `{ "id", "deal_field", "type", "mode": "constant", "value", "if_empty" }`. Sets `deal_field` to a fixed `value`. **Needs no org** (it applies even when the dealer/group has no org). The optional **`if_empty`** policy makes one rule express both create and link behavior: on a **New Deal** (create) the deal is treated as empty → the value is **always set**; on a **Linked** (existing) deal the engine reads the deal's CURRENT value and sets **only if it's empty** — and **skips (never overwrites) if that current value can't be read** (fail-safe — a value already there is never clobbered). *Example — the `Proof` deal field* (a single-select gating design approval): set Proof = `"No Proof Required"` on every New Deal but only on a Link if Proof is empty (a template-request deal that already requires a proof is left alone). That is **one** rule (Set value → Proof → `"No Proof Required"` → `if_empty`), with nothing Proof- or dealer-specific in code. Overridable per dealer via `field_overrides` like any rule.

```json
[
  { "id": "r1", "deal_field": "<deal-hash>", "type": "varchar", "mode": "copy", "org_field": "<org-hash>" },
  { "id": "r2", "deal_field": "<deal-hash>", "type": "enum", "mode": "conditional", "then_value": 42, "else_value": 7,
    "group": { "match": "all", "children": [ { "field": "<org-hash>", "op": "in", "values": ["Fleet"] } ] } },
  { "id": "r3", "deal_field": "<deal-hash>", "type": "enum", "mode": "constant", "value": 17, "if_empty": true }
]
```

Server: `getPipedriveGlobalRules_()` (reads the array; `[]` if absent), `getPipedriveGlobalSettings()` / `savePipedriveGlobalSettings(rules)` (the saver assigns a stable `id` — `r1`, `r2`, … — to any rule lacking one, preserving existing ids so per-dealer overrides keep pointing at the right rule), and `getPipedriveSettingsBootstrap(refresh)` (connection status + live deal/org field defs + the saved rules) for the global settings screen.

### Org-condition engine (parallel mirror of the targeting engine)
Conditional rules are evaluated by a **separate, parallel** engine that reads an organization's `custom_fields` object keyed by org-field key:
- `pdOrgConditionMatches_(orgFields, cond)` — one leaf predicate; ops `in`/`not_in`/`contains`/`not_contains` (string, case-insensitive) and `gte`/`lte`/`gt`/`lt` (numeric, `$`/`,`-stripped). Pulls a comparable scalar from a value that may be a scalar, `{id}`, or `{value}` (`pdOrgFieldValue_`).
- `pdOrgGroupMatches_(orgFields, group)` — recursive AND/OR (`match: "all"`/`"any"`; a child is a condition or a nested group).
- **Fails SAFE** in exactly the targeting engine's spirit: unknown field/op, empty values, an unparseable number, a field the org doesn't have, or an empty group all → **no match**.

**The production targeting engine (`conditionMatches_` / `groupMatches_` / `ruleMatches_`) is byte-for-byte unchanged** — this is a deliberate parallel implementation, not a refactor of the live filter engine. (Verified: the only diff reference to those names is a comment.)

### PIPEDRIVE config tab (SF_DEALER_CONFIG)
A **`PIPEDRIVE` tab**, **one row per `(dealer_key, group)`** (per-dealer org, product map, deal defaults, and overrides of the global rules). Cols A–L:

| Col | Field | Description |
|---|---|---|
| A | `dealer_key` | Matches DEALERS `dealer_key`. |
| B | `group` | `PRIMARY` or a `billing_split` group name (e.g. `SPRINTER`). |
| C | `org_id` | Pipedrive organization ID the deal is created on. |
| D | `org_name` | Cached org display name. |
| E | `product_map` | JSON `{type: {product_id, variation_id?, schema?, utm?, utm_alt?}}` — per-type Pipedrive product (`New`/`PO`/`CPO`/`CPO-EL`), optionally a specific variation, the **`schema`** (CSV-schema key — sets that product's CSV layout/grouping), the **`utm`** (QR `utm_medium`; blank = untagged link) and **`utm_alt`** (Nov 2026 — the alt QR's own `utm_medium`, only saved/used when the schema lists `@QRALT`; blank = untagged alt link, never a copy of `utm`). **This is now the SOLE per-type config — the run reads schema + UTM from here, not from `type_rules` (col O); a matched type missing a `product_id` or `schema` blocks the run.** A bare `{type: product_id}` is still tolerated. *(`schema`+`utm` added in v2.12; `buildLineItems_` ignores both. See *Type Rules System*.)* |
| F | `deal_title_template` | Optional template (`{dealer_name} {date} {group} {count}`). |
| G | `pipeline_id` | Optional override of the default pipeline. |
| H | `stage_id` | Optional override of the default stage. |
| I | `currency` | Optional override of the default currency. |
| J | `field_overrides` | JSON object keyed by **global rule `id`** → `{off:true}` (disable that global rule for this dealer/group) or a **full replacement rule** (copy\|conditional, minus `id`). `{}` (empty) = use the global rules as-is. *(This column was `field_map` in v1.)* |
| K | `active` | TRUE = this group's push is enabled. |
| L | `source_product_map` | JSON `{ "<sourceGroupName>": { type: {product_id, variation_id?, schema?, utm?} } }` — per-type products (each with an optional `schema` + `utm` like col E) for a `source_split` dealer's **secondary** CSV output (e.g. `{AUTOLOANPRO: {New:{…}, PO:{…}}}`), pushed onto the **same** deal as the main map (col E). `{}` (empty) for non-source-split dealers. *(`PDCFG.SOURCE_PRODUCT_MAP = 11`. See *Per-source product config* below.)* |

A dealer has a **PRIMARY row plus one row per `billing_split` group**, each with its own org **and** its own per-type product map. This is how **Mercedes-Benz of Creve Coeur's two Pipedrive orgs** (MB Creve Coeur for cars + Sprinter Creve Coeur for vans) are handled — the split run's two billing accounts map to two PIPEDRIVE rows, each pushing to its own org. **Type Rules (col O) are now DORMANT** *(v2.12)* — the product map is the sole per-type config; col O is read only by the `migrateTypeRulesIntoProductMap()` migration. Server: `getPipedriveDealerConfig_(dealerKey, group)`, `getPipedriveDealerEditorData(dealerKey)` (now also returns `globalRules`, so the panel can list the rules that are overridable), `savePipedriveDealerConfig(dealerKey, rows)` (replaces all of a dealer's rows); the tab is auto-created by `getOrCreatePipedriveSheet_`.

**Per-mapping `schema` + `utm` ARE the per-type config** *(v2.12)*: each `product_map` / `source_product_map` entry's `schema` sets the CSV layout (and grouping) and its `utm` the QR `utm_medium` for that product — so the product the user picks for billing also picks the template and the tracking. The run pipeline reads these maps via `getCsvProductMaps_`, **validates** them (`validateProductMapForRun_` — missing product or schema blocks the run), builds synthetic type rules (`buildTypeRulesFromProductMap_`), and groups CSV sheets by the **resolved** schema (`resolveRuleSchema_` → `product_map[type].schema`). There is **no run-time fallback to `type_rules`**. The Dealer Rules → Pipedrive product grids (main + source-split) carry **Schema** and **UTM** columns for this. See **Type Rules System**.

### Product variations (v2, lazy)
`product_map` entries can pin a specific **variation**: `{product_id, variation_id?}`. Variations are a **separate endpoint** in v2 — they are *not* embedded in the product response — so `getProductVariations(productId)` / `pdListProductVariations_(productId)` lazily `GET /api/v2/products/{id}/variations` (**v2-only**) only when needed. `pushRunToPipedrive` fetches variations only for products that actually have one chosen, and passes them to `buildLineItems_`.

### Per-source product config — `source_split` dealers (col L `source_product_map`)
A **`source_split`** dealer (one Location, two websites — Frank Leta's main site + AUTOLOANPRO; see *Source split — dual-site dealers*) produces a **second CSV output on the same deal**. That secondary output can now be mapped to its **own** Pipedrive products, separate from the main-site map.

- **Config.** The secondary products live in `PIPEDRIVE` tab **col L `source_product_map`** (`PDCFG.SOURCE_PRODUCT_MAP = 11`): JSON `{ "<sourceGroupName>": { type: {product_id, variation_id?, schema?, utm?} } }`. The main-site products stay in `product_map` (col E). Parsed as `sourceProductMap` by `pdRowToConfig_` and persisted by `savePipedriveDealerConfig`.
- **Editor (`ViewRules.html`).** `getPipedriveDealerEditorData` now also returns `sourceSplit` (from `getSourceSplit_`). Whenever the dealer has a `source_split`, each deal block renders a **secondary per-type product grid** ("Products for the `<groupName>` output") below the main grid — with its own **Schema** and **UTM** columns — driven generically off `filtering_rules`, the same way `billing_split` drives the per-deal blocks (no per-dealer code).
- **Push.** When a `source_split` **and** a secondary product map are both set, `pushRunToPipedrive` builds line items from `product_map × main-source qty` **plus** `source_product_map[group] × secondary-source qty` on the **one** deal, merged by product+variation. Per-source **gross** quantities are read from the BILLING **"BY SOURCE (QTY PER SKU)"** section via new **`readBillingBySource_`**; **`bySourceToBilling_`** converts a per-source `{type:qty}` into the billing-totals shape `buildLineItems_` reads, and **`mergeLineItems_`** sums the main + secondary lines by `product_id|variation_id`. Until a secondary product map is configured, the push is **unchanged** (main map × all vehicles), so enabling `source_split` never silently drops the secondary cars before they're mapped. The deactivated-product preemption covers secondary products too.
- **Both splits together.** `renderBillingSheet_` now also writes the BY SOURCE section on a `billing_split` **group** sheet (not just the primary), so a future dealer configured with **both** a `billing_split` and a `source_split` works. `billing_split` (separate deals, each its own org + product map — e.g. MBCC) and `source_split` (one deal, separate products per source — e.g. Frank Leta) are the two product-partition axes; the Dealer Rules → Pipedrive screen renders the right product config for either **automatically from `filtering_rules`**.

### Org-scoped product picker (`product_org_field`)
By default the per-dealer type→product dropdown offers the **entire** product catalog. It can instead be scoped to the products linked to a dealer/group's **organization** — but Pipedrive products are a **global catalog with no native product↔org link**. The link is therefore a **product custom field**: an **Organization-type** field on the product (the user's **"Customer"** field) that stores the org by id.

- **Setting (with auto-detection).** A global **`product_org_field`** row in the `PIPEDRIVE_SETTINGS` tab holds the **KEY** of that product custom field (stored by key, never by name; **blank = unscoped**, show the whole catalog). The **effective** field is resolved by **`getEffectiveProductOrgField_()`**: the explicit `product_org_field` setting if one is chosen, **else AUTO-DETECTED as the first product custom field whose `field_type` is `org`/`organization`**. So a dealer org with one "Customer" org field on products gets scoping with **zero configuration** — the explicit setting only matters to disambiguate when there are *multiple* org-type product fields. `getPipedriveProductOrgField_()` reads the explicit setting; `getEffectiveProductOrgField_()` returns explicit-or-auto-detect (this is what the catalog read and both bootstraps use); client-callable `savePipedriveProductOrgField(fieldKey)` writes the explicit key (blank clears it → falls back to auto-detect) and **busts the `pd_catalog_v2` cache** so the catalog re-enriches with the newly chosen field on the next fetch.
- **Catalog enrichment.** When a field is in effect, `pdListProducts_` fetches the catalog **via v2 — `GET /products?custom_fields=<key>`** (v2 reliably returns the custom-field value under `custom_fields[<key>]`; for an Organization field that value is the org id) — and adds **`customerOrgId`** to each product, read from that value via `pdExtractOrgId_` (normalizes a scalar id, or `{value}` / `{id}`). With **no** field in effect it is the same v2 `/products` list without the `custom_fields` parameter (no `customerOrgId`, full catalog) — *the unscoped branch was v1 until the October 2026 migration*. `pdListProductFields_` / `getPipedriveProductFields()` list product custom fields for the picker. `getPipedriveConfigBootstrap` products now carry `customerOrgId` and it returns `productOrgField` (the **effective** key); `getPipedriveSettingsBootstrap` returns `productFields` + `productOrgField`. *(The catalog cache key is `pd_catalog_v2` — bumped from `pd_catalog_v1` when products gained `customerOrgId`, so any stale pre-enrichment cache is ignored.)*
- **The filter (`ViewRules.html`).** `pdProductVisible_(prod, groupOrgId, showAll, savedProductId)`: scoping-off / no field configured / group has no org → **full catalog**; the **already-saved `product_id` is ALWAYS kept** (so a filtered-out or deactivated product can't silently drop the mapping on save); otherwise keep only products whose `customerOrgId === groupOrgId`. A saved product that's filtered out / no longer in the catalog renders as **"Product #N (saved)"** (mirrors the variation dropdown). A per-group view-only **"Show all products"** toggle (`pdSetShowAll`) bypasses the scope for that group; it is **not persisted** and doesn't mark the panel dirty.
- **Settings UI (`ViewPipedriveSettings.html`).** A **"Product → Organization field"** picker (save-on-change via `savePipedriveProductOrgField`) with a **"— none (show all products) —"** option; an unknown saved key (field removed from Pipedrive) is preserved in the dropdown rather than dropped.
- The stored mapping `{product_id, variation_id?}` is **unchanged** by all of this — only *which options are offered* changes.

### Bulk dealer → organization linker (one-time setup helper)
Each dealer's deal pushes to its Pipedrive **organization** (`PIPEDRIVE` tab col C `org_id`, per `(dealer_key, group)`). Rather than hand-search the org for each of the ~29 active dealers in the per-dealer picker, a **review-gated bulk linker** in **Pipedrive Settings** matches them all by name in one pass.

- **Read-only scan — `getDealerOrgLinkProposals()`** (client-callable). For every **active** dealer it returns its current PRIMARY-row org (if any) **and** a proposed Pipedrive org matched by name, for the user to review **before any write**: `[{dealerKey, dealerName, currentOrgId, currentOrgName, proposedOrgId, proposedOrgName, matchType}]`. It pulls all orgs via `pdListAllOrganizations_` and matches with `normalizeOrgName_` (lowercase; strip punctuation; drop filler words `of/the/inc/llc/co/group/automotive/auto`) + `matchOrg_` (exact-normalized name → token-overlap score). `matchType` ∈ **`exact`** (normalized names equal) / **`strong`** (token overlap ≥ 0.6) / **`weak`** (some shared token) / **`none`** (no shared token). **The scan writes nothing.**
- **Confirmed save — `saveDealerOrgLinks(links)`** (`links = [{dealerKey, orgId, orgName}]`). Upserts **only each dealer's PRIMARY-row org** (col C `org_id` + col D `org_name`): it **preserves `product_map` / `field_overrides`** on an existing PRIMARY row, and **creates** a PRIMARY row (empty `product_map`/`field_overrides`, `active=true`) for a dealer that has none. It **never touches a `billing_split`-group row, nor any product mapping** — org only. Returns `{ok, updated, appended}`.
- **UI (`ViewPipedriveSettings.html`).** A **"Link dealers to organizations"** card: **Scan & match dealers** renders a review table — per row an **Include** checkbox (**defaulted ON for `exact`/`strong`**, off for `weak`/`none`), the dealer, its current org, and the proposed org with a **per-row override search** (re-uses `searchPipedriveOrganizations`) and a **match badge**. **Save confirmed links** writes only the checked rows. Both this picker and the per-dealer org picker are **apostrophe-safe** — see the LEARNINGS note (stash results, pass an index).

> **Rename-safety (audited).** Every Pipedrive mapping keys on a **stable id/key, never a name** — `product_id`/`variation_id`, `org_id` (authoritative; `org_name` is a display-only cache), deal/org fields by their 40-char **key**, enum / THEN/ELSE / condition values by **option id**, deals by numeric `deal_id`. So the supported product-revision workflow — **edit the ORIGINAL product to keep its id, deactivate the duplicate** — never orphans a mapping; the preserve-already-saved dropdown behavior above is the backstop that keeps a deactivated product selected.

### Line items
`buildLineItems_(billing, productMap, products, currency, variationsByProduct)` turns the run's billing totals into deal products. **Quantity per type = gross** — every matched/produced car, **including** cars flagged as duplicates because their VIN is already in the VIN log (a re-printed VIN is still produced and billed). It reads the gross per-type totals (`totalNew`, `totalPO`, `totalCpo`, `totalCpoEl` from `readBillingTotals_`) and does **not** subtract the per-type dupe counts; this applies to **all dealers**. Types mapping to the **same product *and* variation** are **summed** into one line item, while different variations stay distinct lines. `item_price` is resolved from the chosen **variation's** `prices[]` (falling back to the product's prices) by the target currency, falling back to the first listed price. A line carrying a variation emits `product_variation_id`. *(This was net-of-dupes — `gross − dupes` — until June 2026; the dupe subtraction was removed so re-printed/re-billed VINs are counted.)*

**Line tax (June 2026 fix).** Each line also carries **`tax`** — the product's catalog **"Tax %"** — read from the catalog by `pdListProducts_` (`tax: Number(p.tax) || 0`, both the v1 and the org-scoped v2 branch; verified live that v2 `/products` returns `tax`) and threaded through `buildLineItems_` (set from the line's catalog product) and `mergeLineItems_` (preserved when collapsing source-split lines). The attach helpers **`pdAttachProducts_`** and **`pdAddDealProduct_`** then send **`tax` + `tax_method: 'exclusive'`** on `POST /deals/{id}/products`. This is required because **Pipedrive's API does not auto-copy a product's catalog tax onto a deal line — only the UI does** — so before the fix every system-pushed line billed at 0% even though the product had a rate (a manual add showed the correct tax). `tax_method` is always **exclusive** (SilverFox never includes tax in the product price). A product with a 0% catalog rate (e.g. Design, Installation) sends `tax: 0`, unchanged. **Diagnostic trap:** the v1 GET `/deals/{id}/products` **under-reports `tax` as 0** even when the line has tax — confirm applied tax via the deal *total* (Subtotal vs Total-with-tax) or the **v2** products read, not the v1 line read. **Limitation:** `pdAttachProducts_`'s dup-guard skips a product already on the deal, so a line attached at 0% by an *earlier* push is not retro-updated on a re-push — only freshly-attached lines get tax (a product-less manually-created deal attaches everything fresh, so the common case is correct). See LEARNINGS "Pipedrive does NOT auto-copy product tax."

### Deactivated products — never mappable, never pushed
Pipedrive rejects a **deactivated** product when attaching it to a deal, so the integration blocks one at two layers:
- **Catalog flag.** `pdListProducts_` adds `inactive` to each product — from the v2 product's **`is_linkable === false`** (whether it can be added to a deal). *(The v1 fallback `selectable === false || active_flag === false` went with the v1 branch in October 2026.)*
- **Picker hides them (`ViewRules.html`).** The per-dealer type→product dropdown (`pdProductSelect_`) excludes `inactive` products so a deactivated one can't be **newly** mapped — but an **already-saved** product that has since gone inactive stays visible, flagged **"(inactive — pick a new product)"**, and is **never silently dropped** (kept even under the per-group "Show all products" toggle — the same preserve-already-saved backstop as org-scoping).
- **Push preempts (`buildLineItems_` + `pushRunToPipedrive`).** `buildLineItems_` carries `inactive` onto each line item (a mapped product not found in the catalog is treated as inactive too). Before creating or linking a deal, `pushRunToPipedrive` checks: if any mapped product that would actually be pushed (qty > 0) is deactivated, it returns `{ ok:false, stage:'inactive_product', retryable:false }` with a message naming the product(s) and pointing to **Dealer Rules → Pipedrive** to update the mapping. **No orphaned deal is created.** The check is skipped once products are already attached (a field-only retry).

### The push
`pushRunToPipedrive(dealerKey, runRowIndex, mode, existingDealId)`, `mode` ∈ `create` | `link`:
- It resolves the group from the RUN_LOG note (`SPLIT:<group>` → that group, else `PRIMARY`) and reads the matching `BILLING` / `BILLING_<group>` sheet from the run's output doc.
- **`create`** makes a new deal on the group's org (title from the template, pipeline/stage/currency from the row or the defaults), attaches the per-type products, then sets deal fields.
- **`link`** attaches the run's products and sets fields on a **supplied existing deal** — it does **not** change that deal's org.
- **Col D** (the idempotency anchor) is written through the run ledger, `ledgerSetDealId_` (RunLedger.gs): under the ledger lock it re-checks that the row is still that run (dealer, output doc, group), and the write is re-attempted on every pass until col D holds the id. Refused up front, **before any deal is created or linked** (`rlDealIdChangeProblem_`): repointing a run whose col D is already a real (numeric) deal to a different id, and changing the deal id of a **committed** run (its VIN-log batch is filed under that id).

Internally `pushRunToPipedrive` is composed of reusable helpers — **`pdResolveRunContext_`** (config/org gate + currency + line items, read-only, incl. `source_split`), **`pdResolveDealId_`** (create-or-validate, persists nothing — the caller owns the col-D write), **`pdCheckInactiveProducts_`**, and **`pdApplyDealContents_`** (attach products + set fields, idempotent via the passed `state`). Its signature, gates, and return shapes are unchanged; the same helpers back the method-first finalize orchestrators below.

### Install cost & Design no-charge variation *(v2.12)*
Two extra deal-contents steps that run inside **`pdApplyDealContents_`** **after** the products + fields steps, on **every push** (`create` **and** `link`), each gated by a new `state` flag (`installDone` / `designDone`) so a retry resumes instead of repeating. Both are **generic and config-driven** off a new **`install_cost_config`** row in the `PIPEDRIVE_SETTINGS` tab (constant `PD_INSTALL_COST_KEY = 'install_cost_config'`) — nothing dealer- or id-hardcoded — and both are **inert (no-op) until configured**. Config accessors: `getInstallCostConfig_()` (`{}` if unset), client-callable `getPipedriveInstallCostConfig()` / `saveInstallCostConfig(cfg)` (via `getPipedriveSettingValue_` / `setPipedriveSettingValue_`). `pushRunToPipedrive`'s signature/gates/returns are **unchanged**.

**Config shape:** `{ org_field_key, install_product_id, options:{ <orgOptionId>:{variation_id|null, percent|null} }, design_product_id, design_no_charge_variation_id }`.

- **Install line item — `pdApplyInstallCost_(dealId, pdCfg)`.** Reads the org's **"Program Install Cost"** enum field (`pdGetOrgWithCustomFields_(pdCfg.orgId, [org_field_key])` → `pdOrgFieldValue_`), looks up the option in `options[<orgOptionId>] = {variation_id, percent}`, and **adds or updates** the configured Install product line item with that variation + price. **Idempotent** — if an Install row already exists on the deal it's updated in place (keeps its quantity), not duplicated. **Price:** `percent > 0` → `percent × (Σ item_price × quantity over the deal's OTHER current line items, EXCLUDING the design and install products)`, rounded to the cent; **else 0**. **Fail-safe no-op** until configured, or if the org's selected option isn't mapped in `options`. The three real-world behaviors are pure config: *Included* → No-Charge variation @ 0; *20%* → Professional variation @ 20% of the subtotal; *Custom Billed* → no variation @ 0.
- **Design no-charge variation — `pdApplyDesignVariation_(dealId)`.** A Pipedrive **automation** adds a "Design" line item a few seconds after deal creation, so this **polls** for that line (~8 × 2s) and then sets the configured No-Charge variation **only if the Design line's variation is currently empty** (`pdFieldEmpty_`) — a template-request deal already has its Design variation set and is **left alone** (`alreadySet`). Best-effort: if the automation hasn't fired within the poll window it returns **`designPending`** (the push still succeeds; `state.designDone` is left unset so a re-push sets it).
- **New line-item API helpers.** `pdUpdateDealProduct_(dealId, attachmentId, body)` → **`PATCH /api/v2/deals/{id}/products/{attachmentId}`** *(PUT on v1 until October 2026)* — the **first line-item UPDATE in the codebase**, keyed on the deal-product **attachment `id`** (distinct from `product_id`); `pdAddDealProduct_(dealId, item)` → POST one line item (no dedup — the caller owns idempotency). *(Verified live on v1, same field names in the v2 spec: the deal-product rows expose the attachment `id`, `product_id`, `product_variation_id`, `item_price`, `quantity`.)*
- **UI (`ViewPipedriveSettings.html`).** A new **"Install Cost"** card: pick the Program-Install-Cost org field (→ a per-option grid of variation + percent), the Install product, the Design product (lazy-loaded variations; deactivated hidden / already-saved id preserved — the Dealer Rules product-picker patterns), and the Design No-Charge variation. Save/load via `saveInstallCostConfig` / `getPipedriveInstallCostConfig`.

### Billing CSV attach *(v2.12; billing PDF replaced by a CSV — July 2026, see CHANGELOG `[Unreleased]`)*
After a deal is pushed, the system attaches a **CSV of the run's live `BILLING` / `BILLING_<group>` tab** to the deal — **byte-identical to File > Download > CSV**. *(This replaced the earlier formatted-PDF artifact: a plain export of the rendered billing sheet is simpler, needs no temp tab, and is what the billing team pulls anyway. The whole PDF-generation machinery — `buildBillingPdfTab_`, `readBillingForPdf_`, `generateBillingPdf_`, `exportSheetPdf_`, `billingPdfFilename_`, `billingVinGrid_`, `BILLING_PDF_TMP_TAB` — was deleted, ~370 lines net.)* All in **Code.gs Section 31**; there are **no UI/view-fragment changes**, and the working BILLING sheet (`renderBillingSheet_`) is **never modified** — the export reads it as-is.

It is a final step inside **`pdApplyDealContents_`**, after the products + fields + install + design steps, on **every push** (`create` **and** `link`), gated by the persisted **`state.billingPdfDone`** flag (retry-safe — **kept its legacy name for state compat; it now means "billing CSV attached"**) **and** the **`runCtx`** param (`{outputDocId, group, dealerName}`) threaded in from both callers (`pushRunToPipedrive`, `finalizeRunNewDeal`). It is **best-effort / non-fatal** — wrapped in its own try/catch, a failure (or thrown error) flags **`billingCsvPending`** (returned in the push result and appended to the success message as *"(billing CSV will attach on a re-push)"*), the push still succeeds, and a re-push retries. Same isolation discipline as the non-fatal stats/dashboard writes — it can never fail a run. **One billing CSV per deal.** `pushRunToPipedrive`'s signature/gates/returns are unchanged.

- **Idempotency — `pdDealHasBillingFile_(dealId, filename)`.** A `GET /files?deal_id=` returns true if a file with the same **date-free** filename is already attached (best-effort; false on error), so `attachBillingCsvToDeal_` skips. `billingCsvFilename_(dealerName, group)` → `Billing - <dealerName>.csv` (PRIMARY) or `Billing - <dealerName> (<GROUP>).csv` — filesystem-sanitized and deliberately **date-free so the idempotency check matches across days** (a re-push the next day still finds the existing attachment).
- **Export — `exportSheetCsv_(spreadsheetId, gid)`.** Fetches the Google Sheets export URL `…/export?format=csv&gid=<gid>` (`csvExportUrl_`) with `Authorization: Bearer ScriptApp.getOAuthToken()` → a CSV Blob (never throws; non-200 → `{ok:false, error}`). The batched sibling **`exportSheetsCsvBatch_(spreadsheetId, gids)`** fetches many tabs in **one `UrlFetchApp.fetchAll`** (index-aligned results; a bad tab never fails the rest) and backs the folder export below.
- **Upload — `pdAttachFileToDeal_(dealId, blob, filename)`.** Uploads to Pipedrive `POST /api/v1/files` with an **object payload `{deal_id, file: blob}`** so GAS auto-builds `multipart/form-data` from the Blob field (a raw `UrlFetchApp.fetch` — `pdFetch_` is JSON-only). This is the **first file upload in the codebase** to the deal-attach `/files` endpoint. In dev it short-circuits to writing the blob into `ENV.OUTPUT_FOLDER_ID` (prod-identical filename) so the CSV has a real artifact to inspect.
- **Orchestrator — `attachBillingCsvToDeal_(dealId, outputDocId, group, meta)`** = resolve the `BILLING` / `BILLING_<group>` tab → skip if already attached → `exportSheetCsv_` → `pdAttachFileToDeal_`.

*(Validated: offline harness — `billingCsvFilename_` (date-free, group suffix, sanitization), `isCsvTabName_`, and `csvExportFileName_`. **Verify live** after deploy: run any active dealer → the deal shows `Billing - <Dealer>.csv`; a `billing_split` dealer's group deal shows `Billing - <Dealer> (<group>).csv`.)*

### Finalize-from-card — method-first finalization *(v2.12)*
The push is now invoked **from** the post-run finalization card, not from a separate sub-block shown after finalizing. **This replaces the v2.10 "deal-id-optional, finalize, then push" model:** each card leads with a **push-method choice** (New Deal / Existing / Test) and a single **Finalize** button. Which methods a card offers comes from **`getRunPushModes(dealerKey, group)`** → `{test, newDeal, existing, reason}` (Test always; New/Existing require an active Pipedrive org config), attached as **`pushModes`** on each `pendingRuns` entry by `runDealer`.
- **New Deal — `finalizeRunNewDeal(dealerKey, entry)`** creates the Pipedrive deal **first** (a real numeric id — nothing is typed), then finalizes the run with that id (so the "no RUN_LOG row without a real deal id" invariant holds with no placeholder), then attaches products + sets fields. The deactivated-product preempt (`pdCheckInactiveProducts_` → `stage:'inactive_product'`) runs **before any deal is created**, so a bad mapping creates and logs nothing. Because the deal exists before the RUN_LOG row (so the numeric-col-D dup guard isn't available yet), it is made retry-safe by a **`pd_new_<outputDocId|group>` token cache** (`pdNewDealCacheGet_`/`…Set_`/`…Merge_`/`…Clear_`): the deal id — then the `rowIndex` — is cached in ScriptProperties the instant Pipedrive returns it, so a retry that failed before or after finalize **adopts** the cached id instead of creating a second deal or a second row. Cleared on success alongside the row-keyed `pd_push_<row>` state.
- **Existing — `finalizeRunExisting(dealerKey, entry, existingDealId)`** validates the id via `pdGetDeal_` **first** (no row written for a bad id), finalizes with it, then links products via `pushRunToPipedrive(…, 'link', id)`.
- **Lost-request watchdog + in-flight guard (Nov 2026).** A `google.script.run` call can be lost before it reaches the server (no execution logged; neither handler fires). The card's `finalizeCard` arms a watchdog (`RV_FINALIZE_WATCHDOG_MS` = 3 min; a normal finalize answers in 1–2 min) that returns the card to pending with a "probably lost — try again" message. Because 3 min is under the 6-min execution cap, both New Deal and Existing run through **`pdWithFinalizeGuard_(entry, fn)`**: one finalize per run token (`outputDocId|group`) at a time, via a script-cache marker (`pd_fin_<token>`, TTL 420 s so a call killed at the cap blocks retries only briefly) set under a short script lock. A retry that meets a live call gets `stage:'busy'` (no `rowIndex` → card stays pending). Per-click attempt numbers drop late answers from superseded attempts.
- **App-wide timed server calls (Nov 2026, `fix/timed-server-calls`).** The same lost-request hang existed outside finalize (2026-11-16 audit). `SharedUtils.html` `AppCall.run(fnName, args, {onSuccess, onFailure, timeoutMs, lateOk, lostMessage})` wraps `google.script.run` with a timer; no answer in time → `onFailure` gets an Error with `lost: true`, so each view's existing failure path re-enables its controls. `AppCall.READ_MS` = 90 s (reads; retry always safe), `AppCall.WRITE_MS` = 6.5 min (writes; past the 6-min cap so a retry never overlaps a live call). A late answer is dropped unless `lateOk` (only the `getAppBootstrap`/`AppData` load uses it). Timed: `getAppBootstrap`, `pasteVinsAndRun`, `pushRunToPipedrive` and `ledgerCommitRuns` (Run + VIN Logs), `ledgerManualEntry` (not idempotent — custom lost message: check the list first), both `importScraperData` calls, and the VIN Inbox `getVinSubmissions` load/refresh, `updateVinSubmissionStatus(es)` and `runInboxOcr`. New stuck-prone calls should go through `AppCall`; the harness suite "timed server calls" guards the audited spots.
- **Test — `finalizeRun(dealerKey, entry, 'test')`** (unchanged) never touches Pipedrive, and a `test` run is now **excluded from VIN-log commit** (`commitLatestRun` throws on a `test` col-D; `commitRunRows` skips it, returning `skippedTest`; the UI hides/disables Commit for test runs).

### Idempotency — failure never loses a run
The Deal ID is written to **RUN_LOG col D the instant Pipedrive returns it**; a **numeric col D is then treated as "deal already created"** (dup guard — a retry never creates a second deal). A `pd_push_<row>` ScriptProperties record tracks `productsDone` / `fieldsDone`, so a retry **resumes** mid-push instead of repeating completed steps; `pdAttachProducts_` additionally skips any **product + variation** already on the deal (idempotency keyed by `product_id|variation_id`). On any failure the function returns an error + `retryable` flag — **no rollback**; the user simply retries (from ViewRun or the VIN Log Updater).

### Never-throw fetch wrapper
`pdFetch_(method, path, payload, opts)` **never throws** — it returns `{ok, status, data, error}`. The token is passed as `?api_token=`; the **v2** base is used by default *(since the October 2026 migration — see **API v2 migration** below)* and **v1** only via an explicit `opts.version:'v1'`, reserved for the endpoints that have no v2 twin: the field-definition lists (`/dealFields`, `/productFields`, `/organizationFields` through `pdListAllV1_`), `/users` + `/users/me`, and `/files`. It does **one bounded 429 backoff** and supports `get|post|patch|put|delete` (v2 updates are **PATCH**). It treats a response as ok unless it's an HTTP error or carries an explicit `success:false`, so it handles **both** the v1 envelope (`{success, data, additional_data}`) **and** v2 (which omits `success` and signals errors via HTTP status only). Pagination helpers: `pdListAllV1_` (start/limit), `pdListAllV2_` (cursor, 500/page), `pdListByIdsV2_(path, ids)` (batched `?ids=` lookups, 100 per call → `{id: entity}`). This is the same isolation discipline as the non-fatal stats/dashboard writes — a Pipedrive API failure can never fail a run.

### API v2 migration *(October 9, 2026 — branch `feat/pipedrive-api-v2`)*
Pipedrive's changelog post *"Deprecated API v1 endpoints become out of support"* (effective **August 1, 2026**; "no additional migration period" is guaranteed before they are "changed, restricted, or removed") lists every v1 **deals / organizations / persons / products / pipelines / stages / search** endpoint. The integration used fourteen of them; all now call `/api/v2`. What changed, and the v2 shape rules each caller now depends on (confirmed against the published v2 OpenAPI spec + migration guide; live acceptance = one PROD push + one EOM pull):

| Caller | Was (v1) | Now (v2) | Shape delta handled |
|---|---|---|---|
| `pdCreateDeal_` | `POST /deals` | `POST /api/v2/deals` | same body (`title, org_id, pipeline_id, stage_id, currency`) |
| `pdGetDeal_` | `GET /deals/{id}` | `GET /api/v2/deals/{id}` | custom fields under `deal.custom_fields`; relation fields plain ids |
| `pdUpdateDeal_` | `PUT /deals/{id}` (flat keys) | **`PATCH`** with `pdDealPatchBody_` | 40-char keys → `custom_fields`, standard keys top-level; v1 system keys renamed (`user_id` → `owner_id`, Oct 22 hotfix) + relation ids → `Number` |
| `pdListDealProducts_` / `pdAttachProducts_` / `pdAddDealProduct_` | `GET/POST /deals/{id}/products` | same paths on v2 (`?limit=500`) | rows: `id` (attachment), `product_id`, `product_variation_id`, `item_price`, `quantity`, `tax`, `name`; `tax`/`tax_method` accepted on write |
| `pdUpdateDealProduct_` | `PUT …/products/{attachmentId}` | **`PATCH`** | `product_variation_id` nullable; undefined keys stripped |
| `pdListProducts_` (unscoped branch) | `GET /products` | `GET /api/v2/products` | `is_linkable` is the only inactive flag (v1 `selectable`/`active_flag` gone) |
| `pdListAllOrganizations_` | `GET /organizations` | v2 | `{id, name}` unchanged |
| `searchPipedriveOrganizations` | `GET /organizations/search` | v2 | `data.items[].item.{id,name}` unchanged |
| `eomListDeals_` | `GET /deals?status=open` (client-side pipeline filter) / `?stage_id&status=all_not_deleted` | `?status=open&pipeline_id=N` / `?stage_id=N` (**no `status`** = every not-deleted deal) + `&custom_fields=<dupKey>` | v2 has **no `all_not_deleted`**; `eomDealsListPath_` builds the path |
| `pdEomFetchProductsForDeals_` | `…/products?include_product_data=1` | `…/products?limit=500` | **no embedded `product`** → `eomBuildContext_` |
| `pdEomListStages_` / `eomPipelineName_` / `eomStageName_` | `/stages?pipeline_id=`, `/pipelines/{id}`, `/stages/{id}` | v2 | `order_nr`, `name` unchanged |
| `getEomOrgCountsCached_` | v1 `org_id` = `{name, value}` | plain id via `pdRelId_` | cache key **`eom_org_counts_v2`** |

**Deal custom-field values are v2-shaped end to end.** `pdSetDealField_` writes monetary as **`{value, currency}`** (the v1 `<key>_currency` companion is gone), enum as the option id, **set as an array of ids** (a single UI-stored id, or a `"1,2"` string, is widened), text/date as-is. Copy rules read v2 org values — enum = id, set = `[ids]` (mapped **per element** through `option_map`, unmapped ids dropped), monetary = `{value, currency}`. The if_empty read on a LINK goes through **`pdFlattenDealFields_`** (merges `custom_fields` into one flat map so `fields[rule.deal_field]` works for custom and standard keys alike) and returns **null when the deal has no `custom_fields` object** — which the resolver treats as *unreadable → skip*, so an unexpected API shape can never clobber a value a human set. `pdFieldEmpty_` already judged v2 shapes correctly (`{value:null}` empty, `[]` empty, `12` set).

**EOM name/catalog resolution — `eomBuildContext_(deals, productsByDeal)`.** A v2 deal carries only ids and a v2 deal product only the name snapshot, so the report resolves — **once per report, in batched reads, never per row** — org + person names (v2 `/organizations?ids=` / `/persons?ids=`), owner names (v1 `/users`, users have no v2 endpoint), product `code`/`description`/`tax` (v2 `/products?ids=`) and variation names (v2 `/products/{id}/variations`, only for products that appear with a variation on some line). `eomBuildRows_(deal, products, ctx)` consumes the context and still renders the **legacy v1 shapes** (`{name,value}` relations, embedded `product`, `last_edit`) so any old payload degrades gracefully; `product_last_edited` reads `update_time`. Deal/product timestamps are now **RFC 3339** (`2026-07-01T09:00:00Z`) — the renderer's `substring(0,10)` created-date still works; the flat DATA tab stores them as text. The live pull and the generator share **`eomFetchProductsAndContext_`** (products in parallel batches of 100 → one context). The standalone `eom-viewer/` carries the mirrored `cvListAllV2_` / `cvListByIdsV2_` / `cvBuildContext_` / `cvBuildRows_(deal, products, ctx)` and must be **pushed + re-versioned separately** (its own clasp project).

**DEV fake (`PdFake.gs`)** fixtures are v2-shaped (plain relation ids, `custom_fields` object merged on PATCH, RFC 3339 times, `?ids=` filters, v1 `/users` route, deal-product rows without `product`), so the dev push + EOM paths exercise the new code — but the fake **cannot** prove the live API accepts the payloads. **Live acceptance checklist (PROD, after promote):** (1) a test-dealer **New Deal** push → deal created, lines attached with tax, mapped fields visible on the deal (incl. a monetary + a single-select); (2) an **Existing** push to a deal that already has the if_empty field set → value untouched; (3) **End of Month → Current (Live)** → org/person/owner names populated, product codes present, a variation name on an install/design line; (4) Home HUD per-dealer `eomOrders` non-null for a dealer with open EOM deals.

### Org→deal field resolution (global rules + per-dealer overrides; no-op until configured)
`pdResolveDealFields_(orgId, globalRules, overrides, currency, isNewDeal, existingDealFields)` *(the last two params added with the constant-rule mode; the function **replaced `pdResolveFieldMap_`**)* is the runtime resolver. It (1) builds the **effective** rule list — each global rule is dropped if its override is `{off:true}`, replaced wholesale if the override is a replacement rule, or kept as-is otherwise; (2) applies the **constant** rules first, **without** the org (a constant `if_empty` rule is set always on a New Deal, set-only-if-empty on a Link via `existingDealFields`, and skipped — never clobbered — if that current value can't be read); (3) **only then**, if any copy/conditional rules are present, reads the org keys they reference (`pdCollectOrgKeys_` walks copy `org_field`s + conditional condition fields) and evaluates them — *copy* rules read-and-translate, *conditional* rules pick `then_value`/`else_value` via `pdOrgGroupMatches_` — writing each via `pdSetDealField_`. An **org-fetch failure now returns the constant results** (not `{}`), and the copy/conditional output is **byte-identical when no constant rule is present**. The result is a flat `{dealFieldKey: value}` map with **v2-shaped values** (monetary `{value, currency}`, enum id, set `[ids]`); `pdApplyDealContents_` passes it through **`pdDealPatchBody_`**, which files the 40-char hash keys under `custom_fields` for the v2 PATCH *(until October 2026 this was the v1 flat top-level form with a `<key>_currency` companion — see **API v2 migration**)*. New helpers `pdFieldEmpty_` (empty check across scalar / `{value}` / `{id}` / `{}`) and `pdHasIfEmptyConstant_` (does any effective rule have a constant `if_empty`?) support this; `pdApplyDealContents_` gained an `isNewDeal` param and, for a LINK with an `if_empty` constant rule, reads the deal's current fields once via `pdGetDeal_` before resolving (`isNewDeal` is threaded from the create paths → `true` and the link paths → `false`; `pushRunToPipedrive`'s signature/gates/returns are unchanged). **No global rules (or every rule overridden off) = a no-op**, so the push works before any field mapping exists.

### Config UI populated live from Pipedrive
So Pipedrive stays the single source of truth, the config editors read its catalog live: `getPipedriveConfigBootstrap(refresh)` returns products + deal/org field definitions (cached ~10 min via `CacheService`) and `searchPipedriveOrganizations(term)` powers the org picker; `getPipedriveSettingsBootstrap(refresh)` reuses that cached catalog for the global rule builder.

### UI surfaces
- **System Settings → Pipedrive Settings (`ViewPipedriveSettings.html`, new)** — the **global** screen: the **connection setup** (token + domain + defaults, validated live; moved here out of the Dealer Rules panel), the **"Product → Organization field"** picker (the `product_org_field` setting — see *Org-scoped product picker*), the **"Link dealers to organizations"** bulk linker card (scan → review → save — see *Bulk dealer → organization linker*), and the **global deal-field rules builder** (copy / conditional / **constant** rules against the live `dealFields` / `orgFields`). The rule-card editor's mode selector has a third **"Set value"** (constant) segmented button: a value picker that **reuses `psRenderValuePicker_`** (an enum/set deal field → a dropdown of its options; number/text → a plain input) plus an **"Only set if the deal's field is empty"** checkbox. Per-dealer overrides inherit the mode automatically.
- **Dealer Rules → Pipedrive panel (`ViewRules.html`)** — now **per-dealer only**: connection state is read-only (it points to System Settings when not connected); a per-group org picker; a type→product grid (**org-scoped** when `product_org_field` is set, with a per-group **"Show all products"** escape hatch and preserve-already-saved — see *Org-scoped product picker*) with a **variation selector** (lazy-loaded per product); and a **Deal-Field Overrides** section listing each global rule with **Use-global / Off / Override…**, where the inline "Override…" editor **reuses a shared, context-parameterized rule-card editor** (`psRenderRuleCard_` / `psSerializeOneRule_` / `psDeserializeOneRule_` / `psRegisterRuleCtx_`) shared with the global settings screen so there is one implementation.
- **App shell (`App.html`)** — a collapsible **"System Settings"** sidebar group (`toggleSettingsGroup`) houses Dealer Rules, Normalization, Data Sources, and the new Pipedrive Settings; navigating to any of them keeps the group expanded.
- **Run Order (`ViewRun.html`)** — each finalization card now leads with an up-front **New Deal / Existing / Test** method selector + one **Finalize** button (Existing reveals a deal-id input), driven by the card's `pushModes`. New Deal / Existing create-or-link the deal as part of finalizing (`finalizeRunNewDeal` / `finalizeRunExisting`); a finalize-ok-but-push-fail result keeps the card finalized and offers **Retry**. *(Replaces the earlier separate "Push to Pipedrive" sub-block that appeared only after a deal-id finalize.)*
- **VIN Logs (`ViewVinLog.html`)** — a per-run **Push to Pipedrive** / retry action for finalized runs; **Commit is disabled for a `test` run** (test runs never enter the VIN log).

---

## Lot Scanner — on-lot VIN photo capture *(v1.0+ — `feature/lot-vin-scanner`, order-flow rework on `feature/scanner-order-flow` July 2026; setup pending before live use)*

A **second, standalone Apps Script web app** for the field crew to build vehicle lists by photographing VINs on a dealer lot — a complement to CAO (the office-driven pre-fill) for cars that need a graphic but aren't surfaced by CAO. It is a **separate Apps Script project** with its **own deployment + scopes**, **not bound to a sheet**, and it shares **no runtime code** with the main app — the two connect purely by **shared data IDs**. All of it lives in `lot-scan/` (`Code.gs`, `Capture.html`, a copied `SharedUtils.html` for tokens / `toast` / `escHtml` / `CustomSelect` / the ≤760px mobile layer — an **older, divergent copy**, so a class emitted in lot-scan HTML must exist in lot-scan's own files, not just the main app's — and `appsscript.json`: web app `executeAs: USER_ACCESSING`, `access: DOMAIN`). The reused readers (`getDealerScraperData_`, `buildVinDataMap_`, the VIN-validation helpers) are **deliberate copies** — Apps Script has no good cross-project import. **The scanner captures, batches, and sends only** — after the order-flow rework **all OCR runs office-side** in the main app (below), so the scanner's `appsscript.json` **no longer carries the Advanced Drive service** (`uploadPhotoOnly` / `saveBlobToDrive_` use plain `DriveApp`).

### Connection model — shared data, not shared code
- **Reads** `SF_DEALER_CONFIG` (DEALERS — active dealers) and `SF_SYSTEM_MASTER` SCRAPERDATA (a fixed 21-col read scoped to the dealer's Location, to match a photographed VIN to live inventory). Same IDs the main app uses; read-only here.
- **Writes** a dedicated **`SF_LOT_SUBMISSIONS`** spreadsheet + photos into a **"SF Lot Submissions"** **Shared Drive** folder (`LOT_PHOTOS_FOLDER_ID`, one subfolder of photos per dealer). The sheet is created by **`setupLotScannerResources()`** (run once from the editor), which logs its ID.
- The main app's **VIN Inbox** view is the office side; the sheet ID is pasted into a constant in **both** projects (`LOT_SUBMISSIONS_SHEET_ID`). They are **separate script projects — `LockService` cannot coordinate across them** (see the office-OCR row re-verify note below).

### `SF_LOT_SUBMISSIONS` — store (22 columns, SUBMISSIONS tab)
One row per photo — flat / long / SQL-portable:

`submission_id | submission_ts | submitter_email | dealer_key | dealer_name | photo_file_id | photo_url | vin_extracted | vin_final | vin_valid | matched | year | make | model | type | stock | status | processed_ts | processed_by | notes | batch_id | ocr_state`

- **`status`** (human lifecycle) = **`draft` | `submitted` | `discarded`** (the office can set these — `LOT_SUB_STATUSES`). `processed` is **retired** (its button was removed 2026-07-10; the write path was removed 2026-11-13, debt C17): older rows still carry it, stay hidden from the inbox, and `sweepLotPhotos` still trashes their photos.
- **`ocr_state`** (OCR progress) = **`queued` | `done` | `failed`**.
- The OCR *outcome* is **derived**, not stored separately: matched = `matched`; needs-verify = `vin_valid && !matched`; needs-transcription = `ocr_state=failed` / no VIN.
- The 0-based column map lives in **both** projects and must stay in lock-step — `LOT_SUBMISSION_COLS` / `LOTC` (scanner) and **`LOT_SUB`** (main app Section 32): `photo_file_id` = idx **5**, `status` = **16**, `batch_id` = **20**, `ocr_state` = **21**. Append-only: an older 20-col header (pre-`batch_id`/`ocr_state`) auto-upgrades on next access (`getOrCreateLotSubmissionsSheet_`). The rework touched **no schema** — only the flow that fills it.

### Lifecycle — `draft` → `submitted` → `discarded` (legacy rows: `processed`)
- **draft** — captured, photo on Drive, row written, **field-owned**: visible only on the crew's Drafts tab, never in the office inbox.
- **submitted** — the crew hit **Send to office** (`sendDraftBatch`); the row is now office work and appears in VIN Inbox.
- **discarded** (and the retired **processed**) — the office rejected (or, before July 2026, finished) the row; the photo is best-effort-**trashed**. Rows are **retained** and `photo_file_id` is **never blanked**.

### Order-session capture (field) — the only capture path
**Start New Order** locks the dealer for the session, then it's **tap-per-photo**: **Take photo** (a `<label>` wrapping `<input type="file" accept="image/*" capture="environment">`) or **Add from gallery** (`multiple`) — **`getUserMedia` is policy-blocked inside the GAS iframe** (no live-camera stream), and a programmatic `.click()` on the input from async JS is **silently blocked on iOS**, so a label-driven native capture is the ceiling. Each shot: the client decodes the label's barcode **serially** (**ZXing** — 2D Data-Matrix / QR / PDF417 then 1D Code 39/128; CDK windshield labels encode the VIN in a 2D Data Matrix — one image in memory at a time, since mobile Safari OOMs decoding several ~12MP photos at once), then the photo rides a **5-wide parallel upload pool** (`uploadPhotoOnly` — Drive only) while an **opportunistic serial committer** writes rows incrementally as **`status=draft`** (`commitQueuedBatch`, script-locked, **idempotent by `photo_file_id`** so a retry never dupes). **Finish** / **Finish & Send** end the session — a failed-photo **drain guard** confirms before dropping any un-uploaded shot; the batch lands on the **Drafts** tab. A no-barcode row lands `ocr_state=queued`, which is simply the office's signal to OCR it.

Photos land in **dealer subfolders under a Shared Drive** folder. Shared-Drive files are **org-owned**, so trash rights are **role-based** — every app user needs **Content Manager**. This is the fix for the office being unable to trash a crew member's photo: a `USER_ACCESSING` upload to *My Drive* makes the uploader the owner, and Drive trash is **owner-only** there. Dealer-subfolder creation is **double-checked-locked** (`getDealerPhotoFolder_`): a lock-free fast path when the folder exists, else a script lock with a re-check inside it — the 5-wide pool otherwise raced find-or-create and one order created two subfolders.

### Scanner Drafts (field)
`getMyDrafts` returns the submitter's own un-sent (`status=draft`) rows, **grouped by `batch_id`**, each batch a `<details>` group (header = dealer · timestamp · count · short batch id). Per batch: **Send to office** (`sendDraftBatch` → `submitted`), **Add more photos** (resumes the batch back into capture via the shared `vpBeginShooting`; appended photos commit under the **same** batchId and fold into the same card — `vpDraftMeta` carries the dealerName so it never enters an inline `onclick`), and **Delete batch** (`discardBatch` — trashes every photo + removes every row). A no-barcode row shows a neutral **"office reads VIN"** badge; the OCR-era `processing…` / `(no VIN)` / per-row Re-check UI and the debug + PROBE dev panels were **removed**. Photos display via `getPhotoDataUrl` (server-fetched data URL — a `drive.google.com` thumbnail URL won't load in the web-app sandbox).

### CPO List (field, read-only — December 2026)
A third tab for dealers whose CPO graphics are **generic** (nothing on the graphic names the car), so the installer can tell which cars get one. **`getCpoList(dealerKey)`** reads the dealer's SCRAPERDATA rows and returns `{groups: [{label, cars}], inventoryCount, importedAt}`; the pure **`buildCpoGroups_`** keeps types `CPO` / `CPO-EL`, dedupes by VIN, groups by make + model (the label names the make only when the lot's CPOs span several makes) and sorts each group by the **last 2 VIN characters**, full VIN as tiebreak (the Stack Cleanup order). `CPO-EL` and `OFFLOT` cars carry a `tag`.

- **Fails loud**, unlike `getDealerVinMap` (fail-safe `{}`): an empty list on a failed read would say "this lot has no CPOs". A genuine zero is worded as "the data shows no CPOs", because about ten active dealers' sites never label CPOs.
- **The list is the last import, not the live site.** `importedAt` = master `META` A1:B1 (cosmetic, never blocks the list); the client flags it at 3+ days old.
- **The last two digits are a sort key, not proof**: on 2026-12-16, 127 of 584 CPOs shared model + last two with a non-CPO at the same dealer (20 with a used one); the last four cut that to 3. So each row shows the full VIN, year and color, and the find box asks for four.
- **The picker lists active dealers plus every other location in the data** (`getCpoExtraLocations` → pure `buildExtraLocations_`, fetched when the tab first opens). An extra's key is `loc:<feed location>`, which `getCpoList` accepts, so a lot with no DEALERS row works. Capture stays active-only.
- The tab owns its dealer picker (`lsCpoDealer`, preselected from Capture's dealer) and never touches `vpDealerKey` / `vpOrder`. After one load, groups and find run on the phone without signal. `vpActiveTab` drives `vpSyncLayout`; on wide screens Capture + Drafts share one tab.

### VIN Inbox (office) — `ViewVinInbox.html` + Code.gs Section 32
The office processor reviews **submitted rows only** — drafts stay field-owned until "Send to office". `getVinSubmissions` (default filter) and `runInboxOcr` both treat a **blank legacy `status` as `submitted`**, so the client **"Run OCR (N queued)"** count and the server OCR pass agree exactly. Rows **group by `batch_id`** (dealer fallback for legacy/blank-batch rows), newest-first (sorted client-side on `tsMs`, below). Per row: the photo thumbnail (a button — a camera placeholder with the thumbnail laid over it, fetched **server-side** by `getVinPhotoThumbs` for OPEN batches only, 6h ScriptCache; click opens the full photo in an in-card panel via `getVinPhotoDataUrl`, VIN input still usable — never a `drive.google.com/thumbnail` `<img>`, which fails inside the HtmlService iframe), the read VIN (editable → re-validate + re-match via `updateVinSubmissionStatus`, status allow-listed `draft|submitted|processed|discarded`), valid/matched badges, and **Discard** — there is **no per-row "Processed" action** (see below). Discard AND processed **best-effort-trash the row's Drive photo** (`trashLotPhoto_`, single + bulk paths); an untrashable file (e.g. a legacy crew-owned My-Drive photo) is **counted and surfaced in the toast, never fatal** — the row is retained and `photo_file_id` never blanked (keeps the sweep idempotent). **`sweepLotPhotos()`** (editor utility) trashes the photos of already-discarded/processed backlog rows.

**EOM-idiom redesign + readable timestamps (July 10, 2026, `3d4f7d5`).** Batch cards are a native `<details class="vi-batch">` restyled onto the **same idiom as the EOM report renderer** — caret + prominent dealer title in the summary, right-aligned `.eomr-chip` stat pills (N submissions / N read / N valid, reusing the live `.eomr-chips`/`.eomr-chip` classes directly rather than a lookalike), an indented `.vi-batch-body`. *Deliberate class reuse, not a coincidence* — an `EomReportRenderer.html` restyle is meant to propagate here too (`ponytail:` comment in the CSS documents the intent). The old `.vi-copy`/`.vi-refresh` one-off button classes were migrated onto the canonical `btn-secondary`/`btn-ghost`. **Timestamps:** `getVinSubmissions` now formats the Date cell server-side via `Utilities.formatDate(tsCell, Session.getScriptTimeZone(), 'EEE MMM dd yyyy h:mm a')` into `ts` (was a raw `Date.toString()` with GMT-offset noise) and returns a companion **numeric `tsMs`** (`tsCell.getTime()`, or `0` for a non-Date legacy string cell); the client's batch sort now reads `s.tsMs` directly instead of `Date.parse(s.ts)` — parsing the *display* string was fragile and broke once the string format changed. **"Processed" removed:** the per-row Processed button and its handler (`viProcess`) are gone — Discard is now the only per-row exit, and a full batch resolves via the create-order flow below. The server's `updateVinSubmissionStatus` status allow-list still includes `'processed'` (shared plumbing with `sweepLotPhotos`, which still recognizes historical `processed` rows) — only the UI affordance was removed.

**Create order from batch — replaces "Copy valid VINs" (July 10, 2026, `f59ff90`).** The batch action button is now **"Create order"** (`viCreateOrder`, was `viCopy`/`viClip` — the clipboard-copy path is deleted entirely, zero backend change): it stashes the batch's row ids + dealer key + label on **`window.viPendingBatch`** (a `window.*` property, not a bare var, so a Classic standalone fragment load can still `typeof`-check it safely), calls `navTo('view-run')`, then **`runPrefillFromInbox(dealerKey, vins)`** (`ViewRun.html`) — mirroring the older `vinlogPreselectDealer` cross-view-jump precedent: `sel.value = dealerKey; sel.dispatchEvent(new Event('change'))` runs the real dealer-select handler (un-finalized-run guard, textarea clear, dealer-data load), **`CustomSelect.refresh(sel)`** syncs the enhanced dropdown's facade label (a programmatic `.value` set does not repaint it — see `docs/LEARNINGS.md`), and only once `sel.value === dealerKey` (i.e. the guard didn't cancel and the key resolved to a real option) does it `appendVins(vins)`. **Batch discard prompt:** `runNotifyBatchIfDone_()` (`ViewRun.html`, hooked into both `onFinalizeResult_` and `markCardAbandoned`) fires once every result card is resolved (`!hasUnfinalizedCards()`) **and** at least one card reached `state === 'finalized'` — an all-abandoned run never prompts. It calls **`viMaybeDiscardBatch()`** (`ViewVinInbox.html`), which self-clears `window.viPendingBatch` first (so it can fire at most once) and, on confirm, issues one **`updateVinSubmissionStatuses(ids, 'discarded')`** bulk call. **Fail-safe clears** (batch rows are never silently lost): switching dealers on Run Order (`window.viPendingBatch.dealerKey !== key`) drops the link; a cancelled dealer-select guard or an unresolvable dealer key drops it inside `runPrefillFromInbox`; declining the discard confirm just leaves the batch in the inbox.

### OCR engine — native Google Drive OCR (office-side, manual)
OCR is **entirely office-side and manual**, replacing the scanner's stripped per-user `drainOcrQueue` time trigger (which stalled in the field — batches sent before OCR drained sat at `ocr_state='queued'` forever). **`runInboxOcr(limit)`** processes up to **15 queued submitted rows per click** (from the **"Run OCR (N queued)"** button) using the **Advanced Drive Service v2** on the **main app's** manifest: `extractVinFromImage_(blob)` inserts the photo via `Drive.Files.insert({title, mimeType: blob.getContentType()}, blob, {ocr:true, ocrLanguage:'en'})`, reads the resulting Google Doc's text via `DocumentApp`, and **always trashes the temp Doc** — free, no API key, never throws (degrades to manual entry). VIN parsing (`extractVinCandidates_` + ISO-3779 `isValidVin_` / `vinCheckDigit_`) forces the VIN-illegal O/I/Q to 0/1/0, prefers exact-valid 17-char tokens, and gates the noisier confusion repairs on the check digit. **Cross-project safety:** each write **re-verifies the row's `submission_id`** immediately before writing and re-locates by ID (or skips) if the row moved — the scanner project `deleteRow`s on discard and `LockService` can't coordinate across the two projects, so a crew discard mid-run would otherwise shift rows under the office's cached row numbers.

### `submitVinPhoto` retired
The old synchronous-OCR capture entry point is a **throwing deprecation stub** (`throw new Error('Old app version — pull down to refresh the page.')`) — deliberately a throw, **not** a `{ok:false}` return, because a soft-failure object reads as success in callers that don't check it. Crew production stays pinned to the old client until the deployment URL is repointed; the stub makes a stale client fail **loudly** instead of silently pretending to submit.

### Setup / rollout (one-time, before live use)
1. Run **`setupLotScannerResources()`** once from the scanner's editor (creates the sheet + folder only if their IDs aren't already set as constants; logs both).
2. Paste `LOT_SUBMISSIONS_SHEET_ID` into the scanner's constant **and** the main app's inbox constant; `LOT_PHOTOS_FOLDER_ID` points at the **Shared Drive** folder.
3. Grant the lot crew **Content Manager** on the "SF Lot Submissions" Shared Drive (role-based trash needs it) + read on config/master.
4. Enable the **Drive API** advanced service **on the main app** (office OCR guards on `typeof Drive`; the scanner no longer needs it). Deploy the scanner as a web app; grant the crew access.

---

## CSV Schemas

Defined in the `CSV_SCHEMAS` tab of SF_DEALER_CONFIG.

| Schema Key | Description | Columns |
|---|---|---|
| `SCP` | Shortcut Pack — full 10-col output (most dealers) | `NEWYEARMAKE, MODEL, TRIM, YEARMODELSTOCK, TYPEVIN, @QR, YEARMODELSTOCK, TYPEVIN, @QR2, MISC` |
| `SC` | Shortcut only — minimal 3-col output | `YEARMODELSTOCK, TYPEVIN, @QR` |
| `SCWSB` | Shortcut Windshield without the Shortcut (Dave Sinclair Lincoln) | `NEWYEARMAKE, MODEL, TRIM, YEARMODELSTOCK, TYPEVIN, @QR, MISC` |
| `GLENDALE_COMBINED` | Glendale CDJR — YEARMODEL + TRIM + price+$2,000, two graphics | `YEARMODEL, TRIM, PRICE_PLUS_2000, YEARMODELSTOCK, TYPEVIN, @QR, YEARMODELSTOCK, TYPEVIN, @QR2, MISC` |
| `SCP_TAGLINE` | Dean Team Brentwood — SCP layout + price-tier tagline appended | `NEWYEARMAKE, MODEL, TRIM, YEARMODELSTOCK, TYPEVIN, @QR, YEARMODELSTOCK, TYPEVIN, @QR2, MISC, PRICE_TAGLINE` |

Column headers in the output CSV must match Illustrator template variable names exactly. `@`-prefixed codes are image path variables.

**Duplicate field codes in schemas:** When a schema references the same field code more than once (e.g. `YEARMODELSTOCK` twice in `GLENDALE_COMBINED` for a two-graphic template), the CSV header row automatically suffixes duplicates: first occurrence is unchanged, second becomes `YEARMODELSTOCK2`, third becomes `YEARMODELSTOCK3`, etc. This is handled by `dedupFieldCodeHeaders_()` at write time — the schema itself does not need to use the suffixed names.

---

## Field Codes & FIELD_TO_COL Mapping

The `FIELD_TO_COL` constant in Code.gs maps field code names to 1-based ORDERMATCH column numbers. **The script never reads ORDERMATCH column headers at runtime.** The FIELD_CODES tab in SF_DEALER_CONFIG is documentation only.

### Current FIELD_TO_COL mapping

| Field Code | ORDERMATCH Col | Value Produced |
|---|---|---|
| `YEAR` | 1 | Year only |
| `MAKE` | 2 | Make, uppercased |
| `MODEL` | 3 | Model, uppercased |
| `TRIM` | 4 | Trim, uppercased |
| `VIN` | 5 | Full VIN |
| `STOCK` | 6 | Stock number |
| `TYPE` | 7 | Normalized type |
| `PRICE_RAW` | 8 | Raw numeric price |
| `@QR` | 10 | Local QR PNG file path |
| `@QR2` | 10 | Same as @QR (two-frame templates) — the SAME file/link as `@QR` |
| `@QRALT` | 28 | **Alt QR path** (Nov 2026) — a second, DIFFERENT QR made from the vehicle's `ALTURL`: `<prefix>_QR_Code_<n>_ALT.PNG`, where `<n>` is the car's ORDERMATCH slot (same `<n>` as its main QR). Script-written by `writeQRPaths_` into col AB. A type whose schema lists `@QRALT` **blocks the run** when a vehicle has no usable ALTURL (blank or not http). The raw ALTURL is deliberately NOT a field code. See "Alt QR (ALTURL)" below |
| `YEARMAKE` | 11 | `"2024 HONDA"` |
| `YEARMODEL` / `QRYEARMODEL` | 12 | `"2024 CR-V"` |
| `MAKE_MODEL_COMBINED` | 13 | `"HONDA CR-V"` |
| `QRSTOCK` | 14 | `"USED - 262617A"`, `"CPO - 261070L"`, etc. |
| `MISC` | 15 | `"2024 CR-V - 1HGCV... - 262617A"` |
| `PRICE_FMT` | 16 | `"28,995"` (no dollar sign — plain `#,##0` format) |
| `NEWYEARMAKE` | 17 | `"NEW 2024 HONDA"` for new, `"2024 HONDA"` for others |
| `TYPEVIN` | 18 | `"USED - 7FARW2H90NE035008"` |
| `YEARMODELSTOCK` | 19 | `"2024 CR-V - 262617A"` |
| `PRICE_PLUS_2000` | 20 | `"$30,995"` — price + $2,000 (**live**; used by GLENDALE_COMBINED) |
| `PRICE_TAGLINE` | 21 | Price-tier tagline (**live**; used by SCP_TAGLINE): `≥15000` → `"as low as $300/mo"`, `10000–14999` → `"Below $15,000"`, `<10000` → `"Below $10,000"`, non-numeric → blank |
| `PRICE_MAINLINE` | 22 | Price-ladder mainline message (**live**; template ARRAYFORMULA in col V). **Mapped only via the FIELD_CODES tab's `ordermatch_col` overlay** (not the constant). Discovered July 2026 when FEATURES nearly landed on col 22; the doc previously claimed the template ended at U |
| `FEATURES` | 23 | **Per-row manual text** (July 2026 — no-QR dealers): typed into the Run Order table's Features inputs, written by `writeFeatures_` after matching (script-written value column like col J, not a template formula). Required (client + server fail-fast) for every VIN whose type resolves to a schema listing `FEATURES`; blank for all other rows |
| `MODELTRIM` | 24 | `"CAMRY XSE"` — MODEL + TRIM uppercased, space-joined (July 2026, VersaWorks dealers; template ARRAYFORMULA col X, mapped via the FIELD_CODES overlay only) |
| `MV_PRICE` | 25 | `"Market Value Price: $30,995"` — PRICE_PLUS_2000 with prefix (July 2026, Bommarito West County; template ARRAYFORMULA col Y, FIELD_CODES overlay only; blank/`*` prices stay `*`) |

**Header overrides (July 2026, VersaWorks VDP):** a CSV_SCHEMAS cell may be `CODE:HEADER` (e.g. `YEAR:VDP_A`). `parseSchemaCell_` splits on the first colon: the **code** drives the ORDERMATCH column lookup, the **header** prints in the CSV header row — required because VersaWorks Variable Data Printing matches CSV headers to the VDP field names saved in the job file, which vary per template. Plain cells keep header = code (legacy behavior, byte-identical). `dedupFieldCodeHeaders_` suffixing applies to the final headers; `schemaCodesHaveFeatures_`/`schemaCodesHaveQR_` (Features gating + QR skip) see through overrides.

**Editable columns (July 2026, VersaWorks text-fit):** a third cell segment `edit`/`edit<N>` (`MODELTRIM:VDP_B:edit`) marks the column user-editable in the Run Order match table BEFORE the run — VersaWorks auto-shrinks over-long text, so users shorten strings up front (e.g. `MAZDA CX-50 2.5 S PREM PLUS PKG AWD` → `CX-50 2.5 S`). Mechanism: `editableCodesForDealer_` → per-type `{code,max}` lists; `getDealerVinData` ships them plus per-VIN **advisory seeds** (`computeEditSeed_` — JS twins of the template ARRAYFORMULAs, computed from SCRAPERDATA); ViewRun renders one dynamic column per code (inputs only on types whose schema flags it; `edit<N>` turns the input red past N chars); `runSelected` sends ONLY user-CHANGED values (`editsMap` `{VIN→{code→text}}`) through `pasteVinsAndRun`/`runDealer` to `buildCSVSheet_`, where `csvCellValue_` overrides per cell at CSV-write time. **Template formulas stay authoritative for unedited rows** — a seed/formula drift can never corrupt output. A non-`edit[N]` third segment folds into the header (fail-safe). **Keep the `computeEditSeed_` twins in sync when a template ARRAYFORMULA changes.**

**`FEATURES` is excluded from the `edit` mechanism (August 12, 2026, `f518f14`/`c724227`).** It already owns the dedicated always-editable Features input (`featuresTypesForDealer_`, which matches on the CODE and ignores the flag), so a `FEATURES:<header>:edit` cell qualified for **both** column systems and rendered **two** features fields per row (seen live on Mini of St. Louis and Spirit Lexus) — the second one half-wired: it bypassed the `collectMissingFeatures_` run gate yet still overrode the CSV value via `csvCellValue_`. `editableCodesForDealer_` now skips code `FEATURES` outright (exact match, at the single chokepoint — all callers fixed at once; other `edit` codes unchanged), and the CSV Schemas editor refuses to SAVE the flag on FEATURES (`buildCsvSchemaCells_` throws), so config and engine can't disagree. Existing flagged cells stay inert until cleaned up.

**A schema row = ONE template/job file (July 2026 convention):** the CSV output split is by resolved schema (`csvOutputGroups_`), so template identity is expressed as schema identity. Two templates that happen to share a column layout still get **two schema rows** (e.g. `BOMM_WC_A`/`BOMM_WC_B` — PO and CPO print from different VersaWorks job files with identical fields) — that's what makes each template its own `CSV_<SCHEMA>` output. Do NOT "deduplicate" same-layout schema rows: merging them merges the CSVs. The two split axes are: **schema/template split** (per vehicle TYPE, via `product_map[type].schema`) and **`source_split`** (per vehicle ATTRIBUTE — URL — for one type spanning two sites, e.g. Frank Leta). They compose; neither replaces the other.

`buildCSVSheet_` reads 100 columns from ORDERMATCH — new field codes can be added through column CV without changing the read range.

---

## SF_UNIVERSAL_TEMPLATE — Tab Structure

Copied at runtime for each dealer order. The copy becomes the output document.

### ORDERMATCH — Full Column Layout

| Col | Index | Header | Source |
|---|---|---|---|
| A | 1 | YEAR | QUERY spill |
| B | 2 | MAKE | QUERY spill |
| C | 3 | MODEL | QUERY spill |
| D | 4 | TRIM | QUERY spill |
| E | 5 | VIN | QUERY spill |
| F | 6 | STOCK | QUERY spill |
| G | 7 | TYPE | QUERY spill — normalized: `New`, `PO`, `CPO` |
| H | 8 | PRICE_RAW | QUERY spill |
| I | 9 | URL | QUERY spill |
| J | 10 | QR_PATH | Script-written after QR generation |
| K | 11 | YEARMAKE | `=ARRAYFORMULA(IF(ISBLANK(A2:A),"",UPPER(A2:A&" "&B2:B)))` |
| L | 12 | YEARMODEL | `=ARRAYFORMULA(IF(ISBLANK(A2:A),"",UPPER(A2:A&" "&C2:C)))` |
| M | 13 | MAKE_MODEL_COMBINED | `=ARRAYFORMULA(IF(ISBLANK(A2:A),"",UPPER(B2:B&" "&C2:C)))` |
| N | 14 | TYPESTOCK *(the `QRSTOCK` field code maps here)* | `=ARRAYFORMULA(IF(ISBLANK(A2:A),"",IF(UPPER(TRIM(G2:G))="CPO-EL","CPO-EL - ",IF(UPPER(TRIM(G2:G))="CPO","CPO - ",IF(UPPER(TRIM(G2:G))="NEW","NEW - ",IF(UPPER(TRIM(G2:G))="PO","USED - ",UPPER(TRIM(G2:G))&" - "))))&UPPER(F2:F)))` *(exact-match cascade: `New`→NEW, `PO`→USED, `CPO`/`CPO-EL` literal, **any other registered/custom type → its own uppercased name** (not USED). Updated June 2026 for the dynamic vehicle-type registry — behavior-identical for the canonical four; replaces the substring `SEARCH` cascade, which both defaulted custom types to USED and could misclassify a custom name containing `po`/`cpo`/`new`.)* |
| O | 15 | MISC | `=ARRAYFORMULA(IF(ISBLANK(A2:A),"",A2:A&" "&C2:C&" - "&E2:E&" - "&F2:F))` |
| P | 16 | PRICE_FMT | `=ARRAYFORMULA(IF(ISBLANK(A2:A),"",TEXT(H2:H,"#,##0")))` *(no dollar sign — updated June 2026)* |
| Q | 17 | NEWYEARMAKE | `=ARRAYFORMULA(IF(ISBLANK(A2:A),"",IF(ISNUMBER(SEARCH("New",G2:G)),"NEW "&UPPER(A2:A&" "&B2:B),UPPER(A2:A&" "&B2:B))))` |
| R | 18 | TYPEVIN | `=ARRAYFORMULA(IF(ISBLANK(A2:A),"",IF(UPPER(TRIM(G2:G))="CPO-EL","CPO-EL - ",IF(UPPER(TRIM(G2:G))="CPO","CPO - ",IF(UPPER(TRIM(G2:G))="NEW","NEW - ",IF(UPPER(TRIM(G2:G))="PO","USED - ",UPPER(TRIM(G2:G))&" - "))))&UPPER(E2:E)))` *(same exact-match cascade as TYPESTOCK — custom types print their own uppercased name; updated June 2026 for the type registry.)* |
| S | 19 | YEARMODELSTOCK | `=ARRAYFORMULA(IF(ISBLANK(A2:A),"",UPPER(A2:A&" "&C2:C&" - "&F2:F)))` |
| T | 20 | PRICE_PLUS_2000 | `=ARRAYFORMULA(IF(ISBLANK(A2:A),"",IF(H2:H="*","*","$"&TEXT(H2:H+2000,"#,##0"))))` |
| U | 21 | PRICE_TAGLINE | `=ARRAYFORMULA(IF(ISBLANK(A2:A),"",IFERROR(IF(VALUE(H2:H)<15000,"Smart Buy!","Budget Friendly!"),"")))` *(live formula read July 2026 — the doc previously recorded an older price-tier cascade; PRICE_RAW is text, `VALUE()` coerces, `IFERROR` blanks non-numeric)* |
| V | 22 | PRICE_MAINLINE | `=ARRAYFORMULA(IF(ISBLANK(A2:A),"",IFERROR(VLOOKUP(VALUE(H2:H),{0,"Under $10,000!";10000,"Under $15,000!";15000,"ONLY $248/mo!";…;30000,"LOW PAYMENT!"},2,TRUE),"")))` *(price-ladder mainline; mapped to CSVs via FIELD_CODES `ordermatch_col`=22, not the constant. Was entirely undocumented until July 2026)* |
| W | 23 | FEATURES | Script-written by `writeFeatures_` (July 2026) — per-row manual text typed in the Run Order table, VIN-aligned to the QUERY spill. **No formula; W2:W must stay empty in the template.** Blank unless the run supplied a `featuresMap` |
| X | 24 | MODELTRIM | `=ARRAYFORMULA(IF(ISBLANK(A2:A),"",UPPER(C2:C&" "&D2:D)))` *(July 2026, VersaWorks dealers)* |
| Y | 25 | MV_PRICE | `=ARRAYFORMULA(IF(ISBLANK(A2:A),"",IF(H2:H="*","*","Market Value Price: $"&TEXT(H2:H+2000,"#,##0"))))` *(July 2026, Bommarito West County)* |
| Z | 26 | VINHALF | `=ARRAYFORMULA(IF(ISBLANK(A2:A),"",RIGHT(E2:E,8)))` *(FIELD_CODES overlay only)* |
| AA | 27 | NEWCPOYEARMAKE | `=ARRAYFORMULA(IF(ISBLANK(A2:A),"",IFS(ISNUMBER(SEARCH("New",G2:G)),"NEW ",ISNUMBER(SEARCH("CPO",G2:G)),"CERTIFIED ",TRUE,"")&UPPER(A2:A&" "&B2:B)))` *(FIELD_CODES overlay only)* |
| AB | 28 | @QRALT path | Script-written by `writeQRPaths_` (Nov 2026) — `<basePath><prefix>_QR_Code_<n>_ALT.PNG`, blank for rows with no alt link. **AB2:AB must stay empty in the template.** Not present in the DEV template (stops at Z) — `ensureSheetCols_` widens the order copy |

**Cols A–I are the QUERY spill zone.** Nothing should be written there in the template. Cols J (QR paths), W (Features) and AB (alt QR paths) are the script-written value columns. Cols K–V, X–AA are ARRAYFORMULAs that auto-expand with QUERY output.

**Row-addressed writers use `readOrderMatchSlots_`** (Nov 2026): every QUERY spill row in sheet order, slot i ↔ row i+2, ended by the first blank VIN. `readOrderMatchResults_` drops blank-YEAR rows, so its index must never address a row (`writeFeatures_` used it until Nov 2026 — one blank year shifted every later car's Features text).

### Alt QR (ALTURL) — Nov 2026

A product whose template carries a second QR with a DIFFERENT link per car (unlike `@QR2`, which repeats `@QR`).

- **Data:** the default import schema has an appended column, field_key `alturl` (SCHEMA tab row 26, SCRAPERDATA col Y). Its `header_label` must be the feed's real header — **`Alt Link 1`** — because the import matches files by label; a label of `ALTURL` silently ignored the feed's column and left every value `*` (DEV test, Nov 2026). Code finds the column by key (`getSchemaIndex_('alturl')`), never by index or label. One alt link per car today; an "Alt Link 2" would need its own SCHEMA row and code. The output doc's SCRAPERDATA stays base-21; the run reads ALTURL from the master rows it already holds.
- **Gate:** `altQrTypesForDealer_` = types whose resolved schema lists `@QRALT` (exact product-map keys, like Features). `pasteVinsAndRun` blocks BEFORE any write when an ordered VIN of such a type has no usable ALTURL (`buildAltUrlMap_` keeps http(s) values only), and `runDealer` re-checks the matched rows (covers manual editor runs; its catch trashes the artifacts). A missing `alturl` SCHEMA column gives its own message.
- **Links:** LINKBUILDER col D = the row's raw ALTURL, written as a value by `writeLinkBuilderFormulas_` (no ORDERMATCH column, no raw-URL field code — nothing prints it), col E = D + the type's OWN alt tag `product_map[type].utm_alt` (same formula builder as col B; blank = plain alt link; the `utm_base_url` override is main-link only). The Pipedrive product grid (Dealer Rules) shows an **Alt QR UTM** input under the UTM input only for types whose schema is in the bootstrap's `altQrSchemas` list.
- **Slot alignment (also fixes the main QR):** `buildLinks_` returns `{main, alt}` with one entry per spill row, `''` for no link. `generateQRCodesParallel_` names each PNG by its slot (`qrFileName_`) and skips blanks WITHOUT renumbering; `writeQRPaths_` writes `''` on rows with no link. Before Nov 2026 blanks were filtered out and files numbered 1..N, so one car with no URL shifted every later car's QR onto the wrong row.
- **Files:** main `<prefix>_QR_Code_<n>.PNG` unchanged; alt `<prefix>_QR_Code_<n>_ALT.PNG`. Both go into `qrFileIds` (abandon/failed-run cleanup); the legacy name-pattern fallback matches both.
- **Cost:** alt-QR dealers get a second parallel download+upload round; every other dealer skips all alt work (`altUrls` null).

### Other Tabs

**ORDER** — VINs/stock numbers for current order. Col A from row 2. Header: `STOCK_OR_VIN`.

**SCRAPERDATA** — Full dealer inventory (21 cols A–U). Written by script.

**LINKBUILDER** — Col A: source URL, Col B: UTM-tagged URL, Col C: alt URL column (BMW of Columbia — `linkbuilder_col` C; unrelated to ALTURL). Cols D–E (Nov 2026, alt-QR runs only): D = the row's raw ALTURL (script-written value), E = D + UTM tag.

**CSV / CSV_`<SCHEMA>` / etc.** — Final export sheets built from ORDERMATCH, grouped by the schema resolved from the Pipedrive product map (one schema → `CSV`, else `CSV_<SCHEMA>`). Headers are auto-suffixed when a schema contains duplicate field codes (`YEARMODELSTOCK`, `YEARMODELSTOCK2`, etc.).

**LOG** — Dealer's VIN log history copied from SF_VIN_LOGS at run time. **Two columns only**: `ORDER_ID | VIN_OR_STOCK` — `copyVINLogToOutput_` copies cols A–B; `committed_at` stays in SF_VIN_LOGS.

**BILLING** — Written by script after each run. Five sections: Order Summary, By Type (gross), Duplicates by Type, Duplicate Detail table, and Produced VINs list. The Produced VINs section is a `── PRODUCED VINS (N) ──` header in column B below the Total Duplicates row, followed by one VIN per row — every matched/produced vehicle from ORDERMATCH col E, VIN-log dupes included (header lands at B20 on a clean run). All four canonical vehicle types (New, PO, CPO, CPO-EL) always appear as fixed rows even when count is 0 — layout is consistent across all runs. Duplicate detail table is written to the right starting at column F, row 1 (not below the summary) to keep the summary block fixed-width.

**_CONFIG_CACHE** — Written by script at runtime. Records dealer config used for debugging.

---

## SF_VIN_LOGS — Structure

One tab per dealer, named exactly by `dealer_key`. **Three-column structure:**

| Col | Header | Description |
|---|---|---|
| A | `ORDER_ID` | Pipedrive Deal ID |
| B | `VIN` | Vehicle VIN (or stock number for stock-based dealers) |
| C | `committed_at` | Timestamp written at commit time (format: `yyyy-MM-dd HH:mm:ss`) |

The `committed_at` column enables rollback by providing an unambiguous key (deal ID + committed timestamp) that survives multiple commit/rollback cycles.

### VIN Log Lifecycle

VIN log entries are **never written automatically — not by a run, and not by finalizing one.** The workflow is:

1. Run completes → results shown as finalization card(s) in the modal (nothing logged yet)
2. User reviews results, creates the Pipedrive deal(s), and **finalizes** each card with its deal ID → RUN_LOG row written with produced VINs in col V, status = pending (or **abandons** the card — never logged)
3. Commit either via **✓ Add to VIN Log** in the modal (commits all finalized entries), or later via **SilverFox V2 → Update VIN Log...**
4. In the Updater: select dealer → see pending/committed runs → **Commit to VIN Log** → entries appended with `committed_at` timestamp
5. If a run was committed in error → click **Rollback** → entries removed by deal ID + `committed_at` key

### No-Print List *(Dec 2026)*

The VIN log's mirror image: the VIN log hides cars that **were** printed; the
no-print list hides cars that **never will be** (e.g. a motorcycle — the feed
has no field that says so; a person sees it only on review).

- **Storage:** tab `NO_PRINT` in SF_DEALER_CONFIG, long format, one row per
  dealer + VIN: `dealer_key | vin | reason | added_at | added_by` (A–E; VIN col
  is `@` text). Created by `getNoPrintSheet_(true)` on the first add. Never put
  it in SF_VIN_LOGS — every tab there is read as a dealer's VIN log.
- **Add:** Run Order table ⊘ button (in-inventory rows only; the row map is
  keyed by VIN) → `appPrompt` for an optional reason → `addNoPrintVin`
  (script lock; idempotent per dealer + VIN) → the row leaves the order after
  the save succeeds.
- **Read:** `getCaoVins` only — after `applyFilteringRules_(…, 'cao')`,
  `splitNoPrint_` drops listed VINs and counts them as filter reason
  `no_print`. `getNoPrintVinSet_` fails open (`{}`): an unreadable list just
  lets the car reappear in CAO. A hand-typed VIN is still produced (the Order
  Types core principle below).
- **Flag:** the Run view loads the list per dealer (`getNoPrintList`, parallel to
  the VIN-log identifiers) and `rvNoPrintFlag` marks a listed VIN **⊘ NEVER
  PRINT (reason)** in the Status cell (red row; ⊘ button hidden). Warning only —
  nothing is removed and the run is not blocked. A failed load shows a toast.
- **Review / remove:** VIN Logs view, dealer mode → **⊘ No-print list** panel
  (`getNoPrintList`, `removeNoPrintVin`).
- Untouched: RUN_LOG, SF_VIN_LOGS, billing, Pipedrive (`RunLedger.gs` is not
  involved — this is not a run record).

### Legacy Tabs
Prefixed `_`: `_WEBER`, `_BOMM_WCPO`, `_MINI_ST_LOUIS`, `_SPIRIT_LEXUS` — not referenced by script. (`JOE_MACHENS_CDJR` → `CDJR_OF_COLUMBIA` rename and blank `Sheet1` deletion: both complete.)

---

## Order Types

The system is designed for four order types. Currently the Run Dealer modal accepts a plain VIN list (manually entered or CAO pre-filled). The two-stream order types (Maintenance, Hybrid) are designed and documented but not yet implemented in the modal.

| Order Type | CAO Stream | Manual Stream | VIN Log on Manual | Type Override |
|---|---|---|---|---|
| **CAO** | ✓ Normal | — | — | — |
| **LIST** | — | ✓ All valid VINs | Flag only | Optional |
| **Maintenance** | ✓ Normal | ✓ All valid VINs | Flag only | — |
| **Hybrid** | ✓ Normal | ✓ All valid VINs | Flag only | Optional |

**Core principle:** VIN log is never a gate for manually entered VINs. A manually entered VIN always means a graphic is needed. VIN log is checked on manual streams only to flag duplicates in billing.

---

## Scraper Data Normalization

Runs automatically in `importScraperData()` before writing to SCRAPERDATA. Also runs in `pasteScraperData_()` when copying to the output doc.

**Three passes in order:**
1. Global pass — all columns (`&amp;` → `&`, `undefined` → `*`, `N/A` → `*`)
2. Column-specific pass — Type (col C), Trim (col G), Status (col I), Price (col J)
3. Blank fill — empty cells → `*`

**Performance note:** `normalizeScraperData_()` builds a hash map (`buildNormLookup_()`) from each norm map array once before iterating rows. Lookups are O(1) per cell rather than O(n) linear scans.

**Managing rules:** Use **SilverFox V2 → Manage Normalization Maps** modal. Changes write directly to NORM_MAPS sheet — no save step.

**Post-import review panel:** Shows total count, type breakdown (unexpected values flagged red), status breakdown, Location × Type table.

---

## Trim Normalization & Cleanup — Analysis & Deferred Design *(June 2026)*

**Status:** Analysis complete; **implementation deferred** by request. This section is the complete spec to implement later — no further investigation needed.

### The problem
Vehicle **Trim** strings from the scraper are often too long or carry extraneous labels (bed lengths, wheelbase measurements, body-style words, encoding artifacts), so they overflow the Illustrator print template and require manual editing before a graphic can be produced. Goal: auto-clean trims to minimize that manual work.

### How trim is processed today
- Normalization is **exact full-string match only**. `normalizeScraperData_()` applies a global exact-match lookup then a per-column exact-match lookup; `normalizeCell_(value, lookup)` returns the mapped value or the original. Trim is **column index 6** (`NORM_COL.TRIM`). There is **no substring/regex/token-stripping** in this path.
- Cleaning a trim today therefore requires **one hand-authored exact rule per raw string** in the NORM_MAPS `trim` map (e.g. `"4WD Crew Cab 143.5\" SLE" → "Crew Cab SLE"`). ~120 such rules exist.
- There **are 1,319 distinct raw trim values** across active inventory — so exact rules do not scale. Snapshot the current distinct values anytime via **Refresh Norm/Field Reference** (`refreshNormReference()`) → NORM_MAPS **col H**.
- A separate, **per-dealer** literal substring `remove` exists in `applyDataTransforms_()` (Glendale only), but it runs on the *output doc* (1-based `TRIM_COL = 7`), single-occurrence `String.replace(s,'')`, and is not global.
- Downstream: trim → ORDERMATCH col D (`TRIM`, uppercased) → CSV schemas (e.g. SCP col_3). Blank trims become `*`.

### Analysis — what can be removed

**Safe to auto-strip globally** (structural junk, universally unwanted on a graphic):

| Category | Examples in the data | Notes |
|---|---|---|
| Encoding artifacts | `&quot;`→`"`, `%2F`→`/`, mojibake `â` | Decode **first**, before measurement matching. Do *not* blanket-strip a bare `â` (locale-fragile) — target the specific mojibake sequences. |
| Bed / box length | `5.5' Box`, `5'7" Box`, `6'4 BOX`, `8' Box`, `5' Bed`, `64 Box`, `57 Box` | Very common on trucks. |
| Wheelbase / cab / inch dims | `143.5"`, `147"`, `128.3"`, `193" WB 108" CA`, `60' CA`, `159' WB` | |
| National-spec marker | `(Natl)` | |
| Brand/legal symbols | `®`, `™` (`Platinum®`, `C 300 4MATIC®`, `PRO-4X®`) | |
| Body-style words (narrow set) | `4dr`, `2dr`, `5dr`, `Sdn`, `Sedan`, `Wgn` | Anchor with `\b`. **Drop `HB`** from the auto set (high false-positive risk). |
| BMW noise | `Sports Activity Vehicle` / `Sports Activity` | |

**Context-dependent — do NOT blanket-strip** (often the meaningful differentiator; leave to exact-map rules or keep):

| Category | Examples | Why keep |
|---|---|---|
| Drivetrain | `AWD`, `FWD`, `4WD`, `4x4`, `quattro`, `xDrive`, `4MOTION` | Meaningful; existing rules keep these. |
| Engine specs | `3.6L V6`, `2.5 Turbo`, `EcoBoost`, `5.7L V8` | Sometimes the trim essence (Mazda "2.5 Turbo", Audi "45 TFSI"). |
| Spelled door counts | `4-DOOR RUBICON`, `2-DOOR SPORT` | Door count is part of Jeep Wrangler / Bronco trims — do **not** remove the spelled `4-DOOR`/`2-DOOR`. |
| Coupe/convertible body words | `Coupe`, `Convertible`, `Cabriolet`, `Fastback`, `Hardtop` | Meaningful (e.g. Porsche `Carrera GTS Cabriolet`, BMW `430i Convertible`). |
| Package/option codes | `w/1LT`, `w/2LT`, `w/1FL`, `(2FL)`, `w/Knapheide…` | Mixed; per-string. |
| Abbreviations | `Premium`→`Prem`, `Package`→`Pkg`, `w/Technology`→`w/Tech` | Replacement, not removal; per-string. |
| Truck descriptors | `GVWR`, `Med Rf`/`Roof`, `CARGO VAN`, `9070 GVWR` | Per-string exact rules. |
| Pure-noise singletons | `+`, `.`, `WB`, `2` | Map to `*`. But `S`/`L`/`M`/`T` are real trims — never auto-blank. |

### Approach options (decision pending)
- **A — Full auto-cleanup now:** implement the complete regex cleanup pass (all safe categories) + exact-map adds, behind a feature flag + dry-run. Most reduction; one round.
- **B — Phased (recommended):** ship the zero-false-positive fixes first (decode `&quot;`/`%2F`, strip `(Natl)`, `®`/`™`), validate via dry-run, then enable the measurement/bed-length/body-word stripping in a second round. Safest path to the same end state.
- **C — Exact-match rules only:** no code change; just keep adding raw→clean rules to the `trim` map. Zero behavior surprise, but does not scale to 1,300+ values.

### Recommended design (validated; for when implemented)
Add a **global `cleanTrim_(str)` regex pass** applied to the trim column inside `normalizeScraperData_()`, **after** the exact-match `trim` map (so existing exact rules fire first on the raw full string; `cleanTrim_` only cleans the unmapped long tail and is harmless/idempotent on already-clean values). Integration seam:

```
val = normalizeCell_(rows[r][c], globalLookup);
if (colLookups[c]) val = normalizeCell_(val, colLookups[c]);
if (c === NORM_COL.TRIM) val = cleanTrim_(val);   // <-- new
rows[r][c] = (val === '') ? '*' : val;
```

**Ordered patterns** (case-insensitive, ES5-safe — no lookbehind): (1) decode artifacts → (2) bed/box → (3) wheelbase/inch/`WB`/`CA` dims → (4) `(Natl)` → (5) `®`/`™` → (6) narrow body words (anchored `\b`, no `HB`) → (7) `Sports Activity [Vehicle]` → (8) collapse whitespace + trim edge punctuation. **Decode (1) must precede measurement matching (2,3).**

**Required guards (non-negotiable):**
- **Never-empty:** if cleaning yields `""`, return the **original** pre-clean string (not `*`).
- **Never-bare-residue:** if the result is just a measurement or a lone body word (e.g. `"4D Sedan"`→`"4D"`, `"2dr Cpe"`→`"Cpe"`), revert to original.
- Anchor every body word with `\b`; drop `HB` from the auto set; do not bare-strip `â`.

**Where patterns live:** a **hardcoded `TRIM_CLEANUP_PATTERNS` constant** in `Code.gs` (near `NORMALIZATION_MAPS`). Do **not** put live regex in a NORM_MAPS sheet — unvalidated regex with global blast radius is exactly the failure mode to avoid. The exact-match `trim` map stays the config-driven, user-editable override layer.

**Rollout safety (this changes trim for ALL ~28 dealers at once):**
- **Feature flag** `ENABLE_TRIM_CLEANUP` (default **off**) gating the `cleanTrim_` call — ship dark, validate, flip on, instant rollback without a code push.
- **Dry-run harness** `dryRunCleanTrim_()` (read-only): run every current distinct trim (NORM_MAPS col H) through `cleanTrim_` in memory and write a `raw | cleaned | changed?` diff to a scratch sheet. Eyeball every changed row — hunt for results that shrank to ≤2 chars, equal a measurement, or lost a meaningful body word (Coupe/Convertible/4-DOOR/2-DOOR). Report the changed-count as a greediness sanity gate.

**Do not double-process:** `cleanTrim_` belongs only in `normalizeScraperData_()` (index 6). The Glendale `applyDataTransforms_` `remove` (output doc, col 7) is a separate stage — confirm its rules don't conflict once the global pass is on.

### Proposed exact-match `trim` rules to add (residuals the regex won't handle)
`PROMASTER 1500 TRADESMAN CARGO VAN LOW ROOF 118' W → PROMASTER 1500 TRADESMAN` · `T-250 148" Med Rf 9070 GVWR RWD → T-250` · `2500 Standard Roof V6 144" 4WD → 2500 4WD` · `Work Truck w/Knapheide Bed Conversion → Work Truck` · `4dr Sdn LT w/1LT → LT` · `XtraCab V6 Manual 4WD → XtraCab 4WD` · `SEL w/Two-Tone Roof → SEL` · `2.5 Turbo Premium Plus Package AWD → Premium Plus AWD` · `Premium Plus 45 TFSI quattro → Premium Plus quattro` · `4dr Wgn 3.5L AWD EcoBoost → AWD EcoBoost` · `85TH ANNIVERSARY EDITION 4X4 → 85TH ANNIVERSARY 4X4` · noise singletons `+`, `.`, `WB`, `2` → `*` (never auto-blank `S`/`L`/`M`/`T`). *(Authored via Manage Normalization Maps; extend as the col-H reference surfaces more.)*

### Code anchors (for the implementer)
`Code.gs`: `NORM_COL`/constants ~69; `normalizeCell_` ~791 and `normalizeScraperData_` ~797 (integration seam); `applyDataTransforms_` ~897 (double-process check); `refreshNormReference()` ~1706 / `loadNormalizationMaps_` ~1682 (reference snapshot + exact-map adds + dry-run source).

---

## Production Workflow — Step by Step

1. **Check TRANSCRIPTION** — paste VINs in col A and confirm they show "Found" in real time before creating an order.
2. **Import/verify scraper data** — SilverFox V2 → Import Scraper Data. Review post-import panel.
3. **Open Run Dealer modal** — SilverFox V2 → Run Dealer...
4. **Select "Running as:"** — choose your name from the dropdown. Your local QR path is resolved automatically. The dropdown remembers your last selection.
5. **Select dealer** from dropdown.
6. *(Optional)* **Enter Pipedrive Deal ID(s)** — pre-fills the **Existing**-deal input on the finalization card shown after the run. Leave blank to create a brand-new deal at finalize time (the **New Deal** method) or to run a `test`.
7. **Enter VINs** — either paste manually, or click **⟳ Pre-fill from CAO** to automatically pull net-new inventory filtered by `filtering_rules` and deduped against VIN log. Review the CAO summary before proceeding.
8. *(Optional)* **Check "Bypass filtering rules"** if a specific vehicle is being incorrectly filtered.
9. **Click Run Dealer.** Progress bar and step messages update in real time. Nothing is logged yet.
10. **Pick a method and finalize (or abandon) each result card.** After completion, one finalization card appears per billing account (one for normal dealers; two for a split run with group units). On each card choose a push method, then click **Finalize**: **New Deal** creates a fresh Pipedrive deal first (no deal ID to type — the real id is generated and used to finalize), **Existing** links a deal you've already created (enter its ID — it's validated before anything is written), or **Test** logs the run with `test` (never touches Pipedrive and is excluded from the VIN log). Finalizing writes the RUN_LOG/ORDER_STATS row and (for New Deal / Existing) attaches the per-type products + sets deal fields; if the deal step fails after the row is written, the card stays finalized and offers **Retry**. Or click **Abandon**: the entry is never logged, and if nothing in the run was finalized, the output doc and QR codes are moved to Drive trash (warning popup explains this).
11. **Open Output Folder** to access the output doc and QR codes. Review the output doc and the Pipedrive entry.
12. **Download QR codes** from Drive to your configured local QR folder (set in USER_PROFILES tab).
13. **Grab the CSV files** — the run auto-exports every CSV* tab as a real `.csv` file into the dealer's output folder (`<output doc name> - <TAB>.csv`), so no manual File > Download is needed; import them into Adobe Illustrator for variable data printing. (Falling back to File > Download from the output doc's CSV tabs still works if an export hiccup skipped a file.)
14. **Commit to VIN Log** — either click **✓ Add to VIN Log** in the modal (enabled once at least one card is finalized; commits all finalized entries), or use SilverFox V2 → Update VIN Log... later. The VIN log is **never** written automatically — finalizing a run does not commit it.

---

## Apps Script — Function Reference

Bound to SF_SYSTEM_MASTER.

### Code.gs — Key Functions

| Function | Signature | Description |
|---|---|---|
| `onOpen` | `()` | Installs the menu: **🚀 Open SilverFox** (`openApp`) + "Classic menu (deprecated)" submenu with the per-view items. |
| `openApp` | `()` | Opens the SilverFox App — `App.html` evaluated as an HtmlService template (1400×900; `MODAL_WIDTH`/`MODAL_HEIGHT`); views stitched in via `include_()`. |
| `include_` | `(name)` | Template include helper — returns a fragment file's raw content for `<?!= include_('ViewXxx') ?>` scriptlets. |
| `openViewStandalone_` | `(fragmentName, title)` | Serves one converted view fragment inside `Classic.html` as a standalone dialog — powers the Classic fallback menu with zero duplication. |
| `getAppBootstrap` | `()` | Single round-trip App bootstrap: `{dealers, users}` (active dealers incl. `splitDealLabel` + user profiles/lastUser). Prefetched once per App session into the shared client-side `AppData` latch (SharedUtils) — Run Order and VIN Logs populate from it instead of firing separate executions. |
| `getAppHomeStatus` | `()` | Home status strip: `{lastImportDate, lastImportTime}` from SCRAPERDATA W1:X1 display values. *(As of July 10, 2026: consumed by `getHomeHud()` as its `lastImport`, and still used by the Classic standalone path — no longer superseded, load-bearing.)* |
| ~~`getDashboardView`~~ | ~~`()`~~ | **Retired July 10, 2026** (zero callers) — was: returns the DASHBOARD tab as `{rows}`, a 2D array of display strings, for the old Home renderer. Superseded by the Section 34 endpoints below (`getHomeHud`, `getDealerSummary`, `getInventorySnapshot`). The DASHBOARD sheet and `refreshDashboard_` are unaffected. |
| `readRunLog_` | `()` | *(private)* Section 34. Decoded run records (`ledgerLiveRuns_`, RunLedger.gs — one RUN_LOG read, soft-deleted rows dropped) minus `test` runs, append order. Feeds `getHomeHud`, `getDealerSummary` and `getPrintSchedule`, which read named fields (`totalProduced`, `billing.totalDupes`, `status`…), never row indexes. |
| `getHomeHud` | `()` | Section 34. Client-callable. `{lastImport, today, week, allTime}` run stats from one `readRunLog_()` read — today/this-week (Monday-start, `America/Chicago`) plus all-time totals incl. VIN-log status breakdown (committed/pending/rolled back). See **Home HUD** above. |
| `getDealerSummary` | `(dealerKey)` | Section 34. Client-callable. Per-dealer Home drill-in: inventory (newest IMPORT_STATS row via `CFG.SCRAPER_LOCATION` join, `null` if the location is absent from the latest import), run stats + latest run from RUN_LOG, and an EOM open-order count (`null` on any Pipedrive failure). See **Home HUD** above. |
| `getEomOrgCountsCached_` | `()` | *(private)* Section 34. `{orgId: dealCount}` for the default EOM stage via a products-free `eomListDeals_` GET (v2; `org_id` is a plain id via `pdRelId_`), cached 600s in `CacheService.getScriptCache()` (`eom_org_counts_v2`). `null` on any failure/unconfigured Pipedrive — never throws. |
| `getInventorySnapshot` | `()` | Section 34. Client-callable. `{headers, rows, totals, error?}` — slices the DASHBOARD sheet's INVENTORY SNAPSHOT block by scanning for the banner row. Fail-soft empty result on a missing sheet/section. Feeds the Import Data view's right-column snapshot table. |
| `getDealerVinData` | `(dealerKey)` | Returns `{ vinData: { "<VIN-UPPER>": {year, make, model, type, stock, status, url} }, featuresTypes: {type: true} }` scoped to the selected dealer (return shape changed July 2026 — was the bare map). `featuresTypes` (via `featuresTypesForDealer_`, cheap config-sheet reads) tells the Run table which rows get an editable Features input. Fetched once on dealer select; **fail-safe empty shapes** on any error. Built by the pure helper `buildVinDataMap_(rows)`. |
| `buildVinDataMap_` | `(rows)` | **(pure helper)** Converts a 2D SCRAPERDATA row array into the `{VIN: {year,make,model,type,stock,status}}` keyed map consumed by `getDealerVinData`. |
| `checkVehicleUrls` | `(items)` | *(Sept 2026, `feat/url-liveness`)* Client-callable. `items = [{vin,url}]` from the Run view's own VIN-data map (no sheet re-read). Returns `{statuses: {VIN_UPPER: 'gone'\|'alive'\|'unknown'}, siteChange, goneCount, answered}` (passed through `vdpSiteChangeGuard_`). **Never throws**; a non-http URL or anything past the 200-item cap stays `'unknown'`. Fetches in chunks of 25 via `vdpFetchSlice_` (`UrlFetchApp.fetchAll`, `followRedirects:false`); a `'follow'` classification (same-host+path redirect) is re-fetched once more, then left `'unknown'`. Then every `'gone'` gets a **second check**: re-fetched from its original URL with `followRedirects:true` (`vdpFetchSlice_(slice, true)`) and re-judged by `vdpRecheckVerdict_` — only a second clear `'gone'` keeps the flag. |
| `vdpRecheckVerdict_` | `(code, body, vin)` | **(pure)** Verdict of the second check on the final page after redirects: the `classifyVdpResponse_` rules with no `Location` (VIN ≥2× → `'alive'`, 0× or 404/410 → `'gone'`, else `'unknown'`; a leftover 3xx → `'unknown'`). Catches a live car whose page moved to a new address (the first pass sees an off-path redirect). |
| `classifyVdpResponse_` | `(code, location, body, vin, url)` | **(pure)** Classifies one VDP HTTP response. `404`/`410` → `'gone'`; other `4xx`/`5xx` → `'unknown'` (bot wall / transient is not evidence a vehicle is gone); `3xx` to the **same** host+path (via `vdpPathKey_`; covers http→https, trailing slash, `www`, query string) → `'follow'`, to a **different** path → `'gone'` (dead VDP bounced to a listing page); `200` → counts case-insensitive VIN occurrences in the body: `≥ VDP_ALIVE_MIN_VIN_HITS` (2) → `'alive'`, `0` → `'gone'`, `1` → `'unknown'` (soft-404 template pages echo the VIN 0–1×; a live VDP echoes it many times via JSON-LD/data attributes). |
| `vdpPathKey_` / `vdpResolveUrl_` | `(url, base)` | **(pure)** `vdpPathKey_` — lower-cased `host+path` with no scheme/`www`/query/hash/trailing slash, for same-vs-different-path redirect comparison. `vdpResolveUrl_` — resolves a `Location` header to an absolute URL (relative values resolve against the request's origin; GAS's `HTTPResponse` exposes no final URL, so this is the only way to see where a redirect went). Both accept a protocol-relative `//host/path` (it keeps its own host; `vdpResolveUrl_` gives it the base's scheme). |
| `vdpSiteChangeGuard_` | `(statuses)` | **(pure)** Site-change guard over a `{VIN: state}` map → `{statuses, siteChange, goneCount, answered}`. When `answered` (gone + alive) ≥ `VDP_SITE_CHANGE_MIN_ANSWERS` (6) and gone > half of it, every `'gone'` becomes `'unknown'` and `siteChange` is true — a redesign / new URL scheme / JS-rendered VIN reads as "every car gone", and one Remove click would strip a good order. The normal rate is ~1 in 6. |
| `vdpFetchSlice_` | `(slice)` | *(private)* One parallel `UrlFetchApp.fetchAll` batch, index-aligned with `slice` (`null` = that fetch failed). A thrown `fetchAll` falls back to per-URL `UrlFetchApp.fetch` so one bad host can't blank the whole slice. |
| ~~`getTranscriptionVins`~~ | ~~`()`~~ | **Removed** — the Transcription view (`ViewTranscription.html`) was retired; the dealer-scoped live table in Run Order subsumes Found/Not-Found. The TRANSCRIPTION *sheet tab* is retained. |
| `appEraseAllQRFolders` / `appCleanUpOutputDocs` / `appRefreshNormReference` / `appOpenRunLog` | `()` | App wrappers returning `{message}` for in-app toasts (`ui.alert` fails when invoked via `google.script.run`); the classic menu functions keep their alerts and share the `*Core_` implementations. |
| `promptRunDealer` | `()` | Classic fallback: opens the ViewRun fragment standalone via `openViewStandalone_`. |
| `openScraperImport` | `()` | Classic fallback: opens the ViewImport fragment standalone. |
| `openNormManager` | `()` | Classic fallback: opens the ViewNorm fragment standalone. |
| `openVINLogUpdater` | `()` | Classic fallback: opens the ViewVinLog fragment standalone. |
| `openRulesEditor` | `()` | Classic fallback: opens the ViewRules fragment standalone. |
| `getRulesEditorBootstrap` | `()` | Single round-trip bootstrap for Rules Editor. Returns `{dealers, schemas}` — active dealers and all CSV schema keys from CSV_SCHEMAS tab. |
| `getDealerRulesData` | `(dealerKey)` | Returns `{dealerName, typeRules, filteringRules}` — parsed objects for both rule sets. Safe defaults on parse failure. *(`typeRules` is now ignored by the UI — the Type Rules editor tab was removed.)* |
| `saveDealerFilterRules` | `(dealerKey, filteringRulesJson)` | Validates JSON and writes to DEALERS col W (FILTER_RULES). |
| `buildTypeRulesFromProductMap_` | `(productMap)` | **(new, pure)** Builds the run's synthetic type rules from the Pipedrive product map — one `{match, csv_schema: entry.schema, utm: entry.utm}` per mapped type, **ordered CPO-EL before CPO** (substring safety). Replaced the legacy col-O parser in the run path so `buildLinks_`/`buildCSVSheet_` were unchanged. |
| `validateProductMapForRun_` | `(matchedTypes, productMap)` | **(new, pure)** Returns the matched types whose product-map entry is missing a `product_id` or a `schema`. Non-empty → `runDealer` throws ("set them in Dealer Rules → Pipedrive"). UTM not required. |
| `getCsvProductMaps_` | `(dealerKey, sourceSplit)` | Reads the dealer's Pipedrive product maps via `getPipedriveDealerRows_` → `{main, secondary}` (main merged across billing groups, first-wins; secondary = the `source_split` group's `source_product_map`). `{}` when Pipedrive is unset. |
| `pasteVinsAndRun` | `(dealerKey, vins, dealId, runId, bypassFilters, userKey, splitDealId, featuresMap)` | Resolves QR base path for `userKey` from USER_PROFILES, persists selection, **fail-fast validates Features** (every VIN whose type resolves to a schema listing `FEATURES` must have text in `featuresMap` — throws BEFORE the ORDERS write and template copy, so a validation failure creates zero artifacts), writes VINs to ORDERS (visible record only), calls `runDealer` passing preloaded config **and the deduped VIN array** — the run never re-reads ORDERS, so a concurrent same-dealer run can't swap the list between write and read. Both deal IDs are **optional** — they only pre-fill the finalization cards. Returns result object. |
| `runDealer` | `(dealerKey, dealId, runId, bypassFilters, qrBasePath, preloadedConfig, splitDealId, presetVins, featuresMap)` | Main entry point. `presetVins` (from `pasteVinsAndRun`) skips the ORDERS re-read; manual editor runs omit it and read the sheet (and omit `featuresMap` — col V stays blank; type directly in the sheet). Step 9c writes `featuresMap` to ORDERMATCH col V (`writeFeatures_`); steps 11–12 (LINKBUILDER + QR + col-J paths) run **only when `runNeedsQR_` is true** — a no-QR dealer skips the whole block and its blank QR config is never touched. A throw after the output doc exists best-effort-trashes the doc (+ this run's QR ids when generated) in the catch. Produces the output doc / QR codes / CSV / billing sheet(s) but **writes no log rows** — returns `{outputFolderUrl, pendingRuns, dealerName, producedVinCount}` where `pendingRuns` holds one self-contained prospective log entry per billing account, finalized or abandoned in the modal. |
| `schemaCodesHaveFeatures_` / `schemaCodesHaveQR_` | `(codes)` | **(pure)** Does a schema's field-code list include `FEATURES` / any QR code (`@QR`, `@QR2`, `QRYEARMODEL`, `QRSTOCK`)? Null-safe false. |
| `featuresTypesForDealer_` | `(typeRules, productMap)` | **(pure)** `{type: true}` for types whose RESOLVED schema (`resolveRuleSchema_` + `getCsvSchema_`) lists `FEATURES`. Keys are product-map keys = canonical types, so client/server gating is exact-match consistent (no CPO-EL substring concern). |
| `runNeedsQR_` | `(typeRules, productMap)` | **(pure)** True when ANY resolved schema emits a QR column — the gate for the whole QR block. Fail-safe false on unknown schema keys (a misconfigured schema skips QR work rather than throwing on a blank QR folder). ponytail: scans the main map only. |
| `collectMissingFeatures_` | `(orderedVins, vinTypeMap, featuresTypes, featuresMap)` | **(pure)** Ordered VINs that need Features text (found in inventory AND type in `featuresTypes`) but have blank/missing text. Case-insensitive VIN keys; reports original input casing. Shared logic behind the client mirror check and the server fail-fast. |
| `writeFeatures_` | `(outputDoc, matchedRows, featuresMap)` | Writes Features text into ORDERMATCH col W (`FIELD_TO_COL.FEATURES` = 23), one batched write, VIN keyed off col E; `matchedRows[i]` ↔ sheet row `i+2` (contiguous QUERY spill). No-op without a map. |
| `finalizeRun` | `(dealerKey, entry, dealId)` | Writes the RUN_LOG row for one finalized pending-run entry through the run ledger (`ledgerFinalizeRun_`, under its lock), then the ORDER_STATS / ORDER_TYPE_STATS side-rows (`writeRunStats_`) **only if the row is new**. **Idempotent per output doc + billing group**: a retry returns the existing row (`reused: true`); a retry under a different deal ID throws (delete the row on VIN Logs to finalize again); a deleted row doesn't block. Throws on blank deal ID (**invariant: no RUN_LOG row without a deal ID**; `test` marks test runs). Never touches the VIN log. Returns `{rowIndex, vinCount, reused}`. Called directly for a **Test** finalize, and internally by `finalizeRunNewDeal` / `finalizeRunExisting` (with the real/created deal id). |
| `finalizeRunNewDeal` | `(dealerKey, entry)` | **New Deal** finalize. Resolves the run context, preempts deactivated products, creates a fresh Pipedrive deal (real numeric id), finalizes the run with it via `finalizeRun`, then attaches products + sets fields (`pdApplyDealContents_`). Retry-safe via the `pd_new_<outputDocId|group>` token cache (caches the deal id, then `rowIndex`, the instant PD returns it — a retry adopts, never re-creates), **and** via the run log itself: with no cached id, an already-finalized row for the doc + group (`ledgerFinalizedRunFor_`) with a numeric deal is adopted; one under a placeholder is refused. Returns the push result `{ok, dealId, rowIndex, vinCount, …}`. |
| `finalizeRunExisting` | `(dealerKey, entry, existingDealId)` | **Existing** finalize. Validates the supplied deal id via `pdGetDeal_` **first** (no row written for a bad id), finalizes with it, then links products via `pushRunToPipedrive(…, 'link', id)`. Returns the push result with `rowIndex` attached. |
| `getRunPushModes` | `(dealerKey, group)` | Which finalize methods a run card offers: `{test, newDeal, existing, reason}`. Test always true; New/Existing require a connected Pipedrive **and** an active org config for the dealer/group. Attached as `pushModes` on each `pendingRuns` entry. |
| `pdResolveRunContext_` / `pdResolveDealId_` / `pdCheckInactiveProducts_` / `pdApplyDealContents_` | (various) | Reusable push helpers extracted from `pushRunToPipedrive` (no behavior change). `pdResolveRunContext_` = read-only config/org gate + currency + line items (incl. `source_split`); `pdResolveDealId_` = create-or-validate a deal, persisting nothing; `pdCheckInactiveProducts_` = the `inactive_product` preempt; `pdApplyDealContents_` = attach products + set fields, idempotent via the passed `state`. Composed by both `pushRunToPipedrive` and the finalize orchestrators. |
| `abandonRun` | `(dealerKey, outputDocId)` | Full-abandonment cleanup: moves the output doc and the dealer's `<prefix>_QR_Code_N.PNG` files to Drive trash (30-day recovery). Called when no card of the run was finalized and none remain pending, and best-effort from `runDealer`'s catch (failed runs clean up their own artifacts). Returns `{trashedDoc, trashedQrs}`. |
| `getBillingSplit_` | `(config)` | Parses/validates the optional `billing_split` key from `filtering_rules` (col W). Returns `{groupName, dealLabel, field, op, values}` or **null** on absence/misconfig (fail-safe — run behaves as unsplit). |
| `isInBillingGroup_` | `(vehicle, split)` | Tests one parsed ORDERMATCH vehicle object against a billing split (case-insensitive `contains`/`in`, OR across values). |
| `getCaoVins` | `(dealerKey)` | Pulls current inventory, applies filtering_rules, deduplicates against VIN log. Returns `{vins, summary}`. Called by Run Dealer modal. |
| `getDealerFilterRules_` | `(config)` | Parses `filtering_rules` JSON from dealer config row. Returns structured object with safe defaults (incl. `targetingRules`, `caoExcludeTypes`). |
| `applyFilteringRules_` | `(vehicles, filterRules, phase)` | Filters SCRAPERDATA-format rows. `phase` ('cao'/'run', default 'run') gates `cao_exclude_types` + `exclude_cao` rules (CAO only); `exclude_order` rules apply in both. Returns `{passed, rejected}` with per-vehicle rejection reasons (incl. `rule:exclude_order`, `rule:exclude_cao`, `cao_excluded`). |
| `conditionMatches_` | `(row, cond)` | Evaluates one targeting condition leaf (`{field, op, values}`) against a SCRAPERDATA row via `getFilterFieldIndex_()`. Returns **bool**. Ops `in/not_in/contains/not_contains/starts_with/not_starts_with/gte/lte/gt/lt`, price-safe numeric coercion. **Fails SAFE** (no match) on unknown field/op, empty values, or unparseable number — so an exclusion can't fire on a typo. |
| `groupMatches_` | `(row, group)` | Recursive AND/OR evaluator: `match:"all"` = every child matches, `"any"` = some child matches; a child is a condition or a nested group; empty group → false (fail-safe). |
| `ruleMatches_` | `(row, rule)` | True when `rule.group` matches the row. Drives both the import drop pass and `applyFilteringRules_`. |
| `getConfigSS_` | `()` | Returns the SF_DEALER_CONFIG Spreadsheet object, opening it only on the first call per script execution. All config reads use this instead of direct `openById` calls. |
| `getDealerConfig_` | `(dealerKey)` | Reads dealer row from SF_DEALER_CONFIG DEALERS tab via `getConfigSS_()`. |
| `matchRule_` | `(vehicleType, rules)` | Returns first matching type rule for a vehicle type string. |
| `buildUtmFormula_` | `(linkRef, typeRef, rules)` | Generates nested IF formula for multi-rule UTM in LINKBUILDER. Each branch is `utmTaggedExpr_(linkRef, utm)`: `link&"?utm_source=SilverFox&utm_medium=<utm>"`, or the **plain link when the type's `utm` is blank** (Nov 2026 — it used to append the prefix with an empty medium). |
| `getCsvSchema_` | `(schemaKey)` | Reads field code array from CSV_SCHEMAS tab via `getConfigSS_()`. |
| `getOrderVINs_` | `(colLetter)` | Reads VINs from ORDERS sheet. Uses `getActiveSpreadsheet()`. |
| `getDealerScraperData_` | `(locationName)` | Two-pass read: col T only first, then contiguous range of matching rows. Avoids 120k+ cell reads. |
| `writeOrderMatchFormula_` | `(outputDoc, vins)` | Writes QUERY formula to ORDERMATCH A2 (always matches on VIN, col A). |
| `buildLinks_` | `(outputDoc, config, typeRules, slots, altUrls)` | Writes LINKBUILDER formulas for the `slots` spill rows (cols A–B, plus D–E when `altUrls` is set), polls via `calcRecalcDelay_`, returns SLOT-ALIGNED `{main, alt}` link lists (`''` = no http link). |
| `calcRecalcDelay_` | `(rowCount, msPerRow, minMs, maxMs)` | Returns scaled sleep duration in ms. Used after ORDERMATCH and LINKBUILDER formula writes to replace fixed sleeps. |
| `generateQRCodesParallel_` | `(links, qrFolder, qrPrefix)` | Parallel QR generation via `UrlFetchApp.fetchAll()`. One batch call regardless of count. |
| `writeQRPaths_` | `(outputDoc, qrPrefix, links, basePath, col, suffix)` | Writes one local QR path per slot-aligned link into ORDERMATCH `col` (J for `@QR`, AB for `@QRALT`) using the per-user `basePath`; `''` on rows with no link (`buildQrPaths_` is the pure core, `qrFileName_` the name). |
| `readOrderMatchSlots_` / `trimToSpill_` | `(outputDoc)` / `(rows)` | Every QUERY spill row in sheet order (slot i ↔ row i+2), ended by the first blank VIN — the row index for Features/ALTURL/QR writers. |
| `altQrTypesForDealer_` / `buildAltUrlMap_` / `altUrlsForRows_` | — | **(pure)** Alt-QR gate pieces: types needing `@QRALT`; `{VIN→http alt URL}`; per-slot alt URLs + missing VINs. |
| `buildCSVSheet_` | `(outputDoc, typeRules)` | Builds CSV output sheet(s) from ORDERMATCH. Calls `dedupFieldCodeHeaders_()` to auto-suffix duplicate field code names in the header row. |
| `dedupFieldCodeHeaders_` | `(fieldCodes)` | Takes a field code array and returns a header-safe version where duplicate codes are suffixed: first occurrence unchanged, subsequent occurrences get `2`, `3`, etc. Data rows are unaffected. |
| `copyVINLogToOutput_` | `(outputDoc, dealerKey)` | Copies dealer's SF_VIN_LOGS tab into output doc LOG sheet. |
| `writeRunStats_` | `(config, timestamp, dealId, totalOrdered, totalMatched, billing, producedVins)` | (Was `writeRunLog_`, minus the RUN_LOG append.) Side-writes the 12-column ORDER_STATS row and the per-type ORDER_TYPE_STATS rows for a newly finalized run, keyed by the RUN_LOG row's `timestamp`. Each in an isolated non-fatal try/catch. **Called only by `finalizeRun`, and only when the ledger created the row.** |
| `ledgerFinalizeRun_` | `(dealerKey, dealerName, dealId, entry)` | **RunLedger.gs**, server-only. Appends the 23-column RUN_LOG row (`rlRecordFromEntry_` → `rlEncodeRecord_`; col W blank = pending) under the ledger lock, or returns the existing non-deleted row for the same output doc + group (`rlFindFinalized_`). Returns `{rowIndex, timestamp, created}`. |
| `ledgerSetDealId_` | `(ref, dealId)` | **RunLedger.gs**, server-only. Writes RUN_LOG col D for `ref = {rowIndex, dealerKey, outputDocId, note}` under the lock after re-verifying the row; same id = no-op; refuses what `rlDealIdChangeProblem_` forbids. Returns `{rowIndex, changed}`. |
| `writeBillingSheet_` | `(outputDoc, billingSplit)` | Reads ORDER/ORDERMATCH/LOG, partitions matched vehicles when `billingSplit` is active, and renders BILLING (+ BILLING_<group>, created on demand) via `renderBillingSheet_`. Returns `{primary: {matchedCount, producedVins}, group: …\|null}` or null if sheets missing. |
| `exportCsvTabsToFolder_` | `(outputDoc, outputFolderId)` | **Run step 14b (July 2026):** after BILLING renders, exports every CSV* tab (`isCsvTabName_`: `CSV`, `CSV_<TYPE>`, `CSV_<TYPE>_<group>`) as a real `.csv` file into the dealer's output folder, named `<output doc name> - <TAB>.csv` (`csvExportFileName_`), via ONE batched `exportSheetsCsvBatch_` (`UrlFetchApp.fetchAll`). Best-effort/non-fatal — a failed tab is logged and skipped; the tabs stay in the doc as the manual fallback. Returns the count written. |
| `renderBillingSheet_` | `(sheet, omRows, totalOrdered, notFoundList, logMap)` | Renders one billing sheet from scratch (five sections). All four vehicle types always get a row (zero if absent). Duplicate detail table at col F row 1. Produced VINs list in col B below the summary. Layout matches `readBillingTotals_`'s label map. |
| `readBillingTotals_` | `(outputDoc, sheetName?)` | Reads a billing sheet by label (not cell address) and returns a structured totals object used to populate the RUN_LOG. `sheetName` defaults to `BILLING`; pass `BILLING_<group>` for a split sheet. |
| `getRunsForDealer` | `(dealerKey)` | **RunLedger.gs** (`rlListRuns_` → `rlRunsView_`). The VIN Logs list: the dealer's (blank = every dealer's) non-deleted runs newest first, each `{rowIndex, dealerKey, dealerName, timestamp, dealId, vinCount, status, note, producedVins}` (`note` surfaces the `SPLIT:*` badge). Manual-entry batches (VIN-log rows with `run_ref = manual`, grouped by order id + `committed_at`) are merged in by time as read-only rows: `status:'manual'`, `manual:true`, `rowIndex:null`. A failed manual lookup is logged and skipped. |
| `ledgerCommitRuns` | `(refs[])` | **RunLedger.gs** (Nov 2026). Commits runs to their dealers' SF_VIN_LOGS tabs inside one script lock. A ref is either a **fingerprint** `{rowIndex, dealerKey, timestamp, dealId}` (VIN Logs view — the row must still carry it, else "reload and try again") or an **output ref** `{dealerKey, outputDocId, note}` (Run view — the one non-deleted row for that output doc + billing group). VINs, deal id and order date are read from the RUN_LOG row, never the client. Writes `ORDER_ID \| VIN \| committed_at \| order_date \| run_ref` (run_ref = run time, `\|<GROUP>` on split halves), then col W = committed. Skips `test` and already-committed runs; a half-finished commit (tagged batch present, status not) only finishes the status. Returns `{committed, skippedCommitted, skippedTest}`. |
| `ledgerRollbackRun` | `(ref)` | **RunLedger.gs.** Removes exactly this run's batch (deal id + run_ref), deleting rows in contiguous blocks, then col W = rolled_back. **Legacy (untagged) batches:** rolled back only when unambiguous — one untagged batch under the deal and no other committed run on it whose batch is untagged; otherwise **refused** (roll back by hand). Returns `{removed}`. |
| `ledgerDeleteRun` | `(ref)` | **RunLedger.gs.** Soft-delete: re-verifies the fingerprint, rolls back a committed run first (a refused rollback refuses the delete), then col W = `deleted`. Never deletes the row. |
| `rlSheetStore_` | `()` | **RunLedger.gs** store seam, real adapter: RUN_LOG (`getActiveSpreadsheet`) + SF_VIN_LOGS (`getVinLogsSS_`), 10 s script lock + `flush()`, every write refused outside `withLock`, cols A–B and E (`run_ref`) written `@`, `run_ref` header added lazily. `test/ledger-fake-store.js` is the in-memory adapter the harness uses. See ADR-0001. |
| `setProgress_` | `(runId, message, percent)` | Writes `{message, percent, done, error}` to ScriptProperties. No-op if runId is falsy. |
| `getRunProgress` | `(runId)` | Returns current progress state. Polled by modal every 1.5 seconds. |
| `clearRunProgress` | `(runId)` | Deletes progress property after run completes. |
| `importScraperData` | `(mappedData, mode, resolutions, fileNames, token)` | Two-phase import. Normalizes incoming rows, builds the working set (`mode`: `'replace'` default = clear-and-write; `'merge'` = combine with existing SCRAPERDATA), runs the VIN dedup engine. Conflicts found + no `resolutions` → returns `{needsResolution, conflicts, token, …}` with **zero mutation**; otherwise (or on the phase-2 call with `resolutions` `{VIN:'existing'\|'new'}` + `'*'` bulk fallback, verified against `token`) groups rows by Location and writes under a `LockService` script lock. Stats/health/dashboard computed on the **final** dataset. Returns review stats + `{mode, duplicatesRemoved, conflictsResolved, blankVinCount, fileCount}`. |
| `dedupeScraperRows_` | `(baseRows, newRows, fileNames)` | VIN-keyed dedup/conflict engine. Order: existing rows → files in selection order. First-seen row per VIN = incumbent; identical later rows (tolerant compare) dropped silently; differing rows become/replace the "challenger" (latest distinct wins, `variantCount` tracked) → 2-way conflict. Blank/`*` VINs pass through unkeyed. |
| `cellsEqual_` / `rowsEqual_` / `diffCols_` | `(a, b)` | Tolerant comparison: trim-string equal, else both-numeric equal (`getValues()` returns numbers for non-`@` columns like Year/MSRP while incoming rows are strings — naive compare would false-conflict every merged row). |
| `applyConflictResolutions_` | `(d, resolutions)` | Applies per-VIN choices; `'new'` substitutes the challenger in the incumbent's position; `resolutions['*']` is the bulk fallback for VINs without an explicit choice. |
| `groupRowsByLocation_` | `(rows)` | Buckets rows by exact Location string (col T) in first-seen order and concatenates — restores the contiguity invariant `getDealerScraperData_` relies on. |
| `readExistingScraperRows_` / `computeImportToken_` | `(sheet)` | Merge-mode base read (A2:U) and the optimistic-concurrency token (`lastRow \| W1 X1 timestamp`) verified between the two phases. |
| `writeImportStats_` | `(ss, timestamp, locationDetail)` | Section 29. Appends one 13-column row per scraper location to IMPORT_STATS after every import. Non-fatal try/catch; skips silently if the sheet is missing. |
| `checkImportHealth_` | `(ss, currentTs, locationDetail)` | Section 29. Reads IMPORT_STATS history (excluding the current import's rows), builds per-location rolling baselines, and returns `[{location, severity, message}]`. Hard errors: total dropped to 0 with prior data; `no_stock`/`no_price` > 20% (`MISSING_FIELD_THRESHOLD`). Baseline warnings (≥ 5 prior rows, `MIN_IMPORTS_FOR_BASELINE`): total/new/po > 40% below rolling average (`DROP_THRESHOLD`); unexpected type appeared. Under-baseline locations return `info` "Building baseline". |
| `refreshDashboard_` | `(ss, importTimestamp, locationDetail)` | Section 30. Rewrites the DASHBOARD tab: timestamp, alphabetical per-location inventory table, TOTALS row, then RUN LOG SUMMARY / MOST RECENT RUN / RUNS BY DEALER sections at dynamic row positions. Clears stale rows; fully dynamic formatting, no merged cells; IFERROR-wrapped formulas. Called at the end of every `importScraperData()`. Non-fatal. |
| `buildNormLookup_` | `(map)` | Converts a norm map array into a lowercase-keyed hash object for O(1) lookups. Called once per map at the start of `normalizeScraperData_()`. |
| `normalizeCell_` | `(value, lookup)` | Normalizes a single cell value against a pre-built lookup object (O(1)). |
| `normalizeScraperData_` | `(rows)` | Builds lookup objects via `buildNormLookup_()`, then runs global + column-specific normalization passes in-place. Fills blanks with `*`. |
| `loadNormalizationMaps_` | `()` | Reads from NORM_MAPS sheet via `getConfigSS_()`. Falls back to hardcoded constant. |
| `refreshNormReference` | `()` | Menu action. Scans SCRAPERDATA once and writes a static sorted distinct-values reference (Type/Make/Model/Trim/Status/Body Style/Fuel Type) to NORM_MAPS cols E+, with per-column counts and a timestamp. On-demand replacement for the removed live `UNIQUE()` reference formulas — zero recalc cost. |
| `getNormEntries` | `(mapName)` | Returns entries for a normalization map with sheet row numbers. |
| `addNormEntry` | `(mapName, rawVal, normVal)` | Inserts new normalization entry after last entry for that map. |
| `updateNormEntry` | `(sheetRow, newInput, newOutput)` | Updates normalization entry in-place. |
| `deleteNormEntry` | `(sheetRow)` | Deletes normalization entry. |
| `moveNormEntry` | `(sheetRow, direction)` | Swaps normalization entry with neighbor ('up'/'down'). |
| `fillScraperDateTime` | `()` | Updates scraper timestamp in W1:X1 and HELPERS A1:B1. |
| `eraseAllQRFolders` | `()` | Clears QR PNG folders for all active dealers. Uses `getConfigSS_()`. |
| `cleanUpOutputDocs` | `(daysOld)` | Trashes output docs older than N days (default 30). |
| `auditConfigPlaceholders` | `()` | Flags active dealers missing required config values including `filtering_rules`. Uses `getConfigSS_()`. *(No trigger yet — earmarked for the scheduled-config-audit backlog item.)* |
| `getUserProfiles` | `()` | Returns all rows from USER_PROFILES tab as `[{key, name}]`. Uses `getConfigSS_()`. |
| `getUserProfilesForModal` | `()` | Single round-trip bootstrap for Run Dealer modal: returns `{profiles, lastUser}`. |
| `getQRBasePathForUser_` | `(userKey)` | Internal. Looks up `qr_local_base_path` for a user key from USER_PROFILES via `getConfigSS_()`. Validates path exists and normalizes trailing separator. |
| `getLastSelectedUser` | `()` | Returns last-used `user_key` from `PropertiesService.getUserProperties()`. Empty string if none. |
| `saveLastSelectedUser` | `(userKey)` | Persists `user_key` to UserProperties for the current Google account. |
| `getLatestOrderId` | `(dealerKey)` | Reads the dealer's SF_VIN_LOGS tab through the ledger store (`readVinLog`) and returns the most recent `ORDER_ID` by order_date (`latestOrderIdFrom_`, `VL_COL` indices), plus `pendingCount` (`pendingRunCount_`, decoded records). Returns `{latestOrderId: string\|null, pendingCount}`. Used by VINLogUpdater manual entry panel to pre-populate the Order Number field. |
| `ledgerPendingOverlap` | `(dealerKey, vins[])` | **RunLedger.gs**, client-callable, read-only (`rlPendingOverlap_` over `rlLiveRuns_`). Which of an order's VINs are already in this dealer's pending runs (blank col W, not `test`), case-insensitive. Returns `{pendingCount, overlapCount, runs:[{rowIndex, dealId, timestamp, note, vins}]}` — `runs` only those sharing a VIN, newest first. Run Order's pre-run warning fires only when `runs` is non-empty. |
| `ledgerManualEntry` | `(dealerKey, orderId, vins[])` | **RunLedger.gs** (replaces `manualCommitToVINLog`). Appends VINs to a dealer's SF_VIN_LOGS tab under the run-ledger lock, without a RUN_LOG row. Upper-cases + deduplicates input. Writes `ORDER_ID \| VIN \| committed_at \| order_date \| run_ref` rows with run_ref `manual` (no in-app undo). Returns `{committed: number}`. Used by the VINLogUpdater manual entry panel for LIST orders and other manually-entered runs with no corresponding run record. |

### Key Constants

```javascript
MASTER_SHEET_ID   = '1G_wrlXVmcUDJ37xr3bDwDHUGUy9ULIbNufq_Xk9xVes'
CONFIG_SHEET_ID   = '1csQdjcNey_mgcVqY99GOJ2PNCGRTyoZTbaUyJ3IZkJ8'
TEMPLATE_ID       = '14Nk1FL-dfffIoWh9o8Q_EFCNlMXN3jUnlzzZ750QVTc'
VIN_LOGS_ID       = '12Xf6dyZXWXp4JwbytGo6lRUShwuGeN0yS3zhbco4-Lk'
OUTPUT_FOLDER_ID  = '1iRDDlqgQPn9R67AEIUJcF8JmyiOyn8DI'
USER_PROFILES_TAB = 'USER_PROFILES'   // tab in SF_DEALER_CONFIG; per-user QR base paths
NORM_MAPS_TAB     = 'NORM_MAPS'
NORM_COL          = { TYPE: 2, TRIM: 6, STATUS: 8, PRICE: 9 }  // 0-indexed SCRAPERDATA cols

// Module-level cache — not a declared constant, but functionally global within a run:
// var _configSS_ = null;  // holds SF_DEALER_CONFIG Spreadsheet object; reset per execution
```

### HTML Files

> **The SilverFox App (June 2026, `feature/app-shell`).** The five standalone modals were converted into **view fragments** inside a single-modal SPA. The menu has one primary item — **🚀 Open SilverFox** (`openApp`) — opening `App.html` (1400×900): a persistent left **sidebar** (Home, Run Order, Import Data, VIN Logs, Dealer Rules, Normalization, Utilities, Close), a header with the section title, and a content area where views are stitched in via `<?!= include_('ViewXxx') ?>` (HtmlService templating). Navigation is instant client-side show/hide (`navTo`) — **hidden views retain full DOM + JS state** (live progress polling, pending finalization cards, dirty flags all survive switching views). Views lazy-initialize on first visit via the `VIEW_INITS` registry (`VIEW_SHOWN` re-runs per visit, e.g. table sizing). Supporting files: `ViewHome.html` (workflow launcher cards + a **HUD dashboard** — All-Time/Today/This-Week stat tiles + a per-dealer Dealer Focus card, via the Section 34 endpoints below — reloaded on every Home visit through `VIEW_SHOWN` + a Refresh button; superseded the old raw DASHBOARD-grid render, see **Home HUD** below), `ViewUtilities.html` (the five maintenance buttons — Update Timestamp, Refresh Norm Reference, View Run Log, Clear QR Folders, Clean Up Output Docs — moved off Home onto their own 🔧 Utilities sidebar page; in-app toasts via the `runUtility`/`confirmUtility` helpers), `SharedUtils.html` (shared `escHtml`, `toast`, `AppGuards` close-guards, `AppBusy` mutual-exclusion flags — included **before** the fragments so parse-time registrations work), and `Classic.html` + `openViewStandalone_` (serves any single fragment standalone — powers the **"Classic menu (deprecated)"** submenu fallback during validation with zero code duplication; remove at sign-off). New invariants: `.view[hidden]{display:none !important}` (author display rules would defeat `[hidden]`); imports and runs are mutually exclusive via `AppBusy`; exits run all registered guards through `exitApp()`. *(Note: `ViewTranscription.html` was removed — see below.)*
>
> File renames: `DealerSelector.html`→`ViewRun.html`, `ScraperImport.html`→`ViewImport.html`, `VINLogUpdater.html`→`ViewVinLog.html`, `RulesEditor.html`→`ViewRules.html`, `NormManager.html`→`ViewNorm.html`. The per-view descriptions below still apply (CSS is scoped per view; the formerly-colliding `status`/`dealerSelect`/`vinCount` ids and `setStatus`/`updateVinCount` helpers are view-prefixed). In the App, ViewRun's "Update VIN Log" button jumps to the VIN Logs view with the dealer preselected — pending finalization cards survive the jump.

**ViewRun.html** *(formerly DealerSelector.html)* — Run Order view (was the Run Dealer modal). **Layout (Option B, current):** a **top control bar** houses all pre-run controls (Running As · Dealer · Log Note · Deal ID · Split Deal ID · Bypass · Pre-fill CAO · Run); the view body below is three columns — a narrowed **VIN textarea** (left), a **live inventory table** (center), and a **reserved right rail** (right) that holds all run-flow elements (CAO report → progress → finalization cards / Add-to-VIN-Log). All element ids from the previous layout are preserved; no server function signatures or run/CAO/finalize logic changed.

**Top control bar:** "Running as:" user dropdown (required — gates Run button; pre-selects last-used per Google account), dealer dropdown, VIN Log status row (appears after dealer select: "Most recent order in log: {id}" via `getLatestOrderId`, plus a 📋 Update VIN Log button), **optional** Pipedrive Deal ID field (+ optional second deal ID for billing-split dealers — both only pre-fill finalization cards), bypass filters checkbox, CAO pre-fill button, and Run Dealer button.

**Live inventory table** (`#vinDataTable`, `#vinDataBody`): populated via a debounced client-side lookup against the dealer-scoped VIN map fetched once on dealer select by **`getDealerVinData(dealerKey)`**. Each line in the VIN textarea resolves to a table row showing **Year · Make · Model · Type · Stock · VIN · Status** (hit) or a red **"not in this dealer"** row (miss). A **count strip** (`#vinMatchCount`) shows "N VINs · X found · Y not found" and updates with every keystroke. No per-keystroke round-trips — the full dealer map (`{ "<VIN-UPPER>": {year,make,model,type,stock,status} }`) is fetched once and held client-side.

**URL liveness check (`#rvUrlCheckBtn`, "🔗 Check URLs"; Sept 2026, branch `feat/url-liveness`).** Dead-VDP detection for the once-a-day scrape: a vehicle can be pulled from the dealer's site before the order prints, and SCRAPERDATA has no signal for that. The button (enabled once a dealer + VINs are present; auto-fires after **Pre-fill from CAO**) sends the table's current `{vin,url}` pairs to `checkVehicleUrls` and gets back a three-state `{VIN: 'gone'|'alive'|'unknown'}` map (`rvUrlStatus`, keyed to `dealerKey`, cleared on dealer change with a stale-response guard). Rows classified `gone` render `row-warn` (dupe still wins the tone) with "· ⚠ URL GONE" in the status cell, the footer count strip adds "n URL gone", and a "Remove URL Gone (n)" button (`#rvGoneBtn`, on the Inventory match label row beside Remove Duplicates) strips them via the same `rvRewriteVins_` used by the dupe-remove flow. Flag-only — nothing is removed automatically and a run is never blocked. **Second check:** each `gone` is fetched again from its original URL with redirects followed, and keeps its flag only if the final page is clearly gone too (a moved page that still shows the VIN becomes `alive`). **Site-change guard:** when more than half of at least 6 definite answers come back `gone`, the server withdraws every `gone` to `unknown` and the view shows "N of M pages came back gone … looks like a change to the dealer's website" instead of flagging rows. **Calibration (2026-09-03 live probes: 67 then 256 URLs, all 34 active dealers, 3 live + up to 4 sold vehicles each):** every dealer that answered classified correctly on both sides — live VDPs echo the VIN 2× (Dean Team) to ~2100× (Porsche); dead pages are a 410 "Oops!" (Dealer.com sites: Auffenberg, BMW Columbia, Glendale, Hyundai JC, Mercedes CC/Chesterfield, MINI), a true 404 (DealerOn sites: Bommarito ×2, Columbia Honda, Dave Sinclair ×2, Porsche, Thoroughbred), a 301 to `/used-vehicles/`, `/pre-owned/`, the homepage or the site's own not-found slug like `/7/` (Dealer Inspire sites: BMW West STL, CDJR Columbia, Pappas, Pundmann, Serra, Frank Leta, Spirit Lexus, Weber, Suntrup, Honda/Nissan JC, Joe Machens Nissan), a 301 to `?vehicleStatus=unavailable` (the `viewdetails` sites: SoCo, Frontenac, HW Kia, Kia of Columbia, Volvo WC), or a 302 to the listing (Dean Team). Feeds that store `http://` URLs (Honda JC, Nissan JC, Joe Machens Nissan) hit the same-path `follow` hop first and classify correctly on hop 2. **Two dealers can never be checked** and always report unchecked: Joe Machens Toyota (Cloudflare JS challenge, 403 "Just a moment") and Mazda of Columbia (Akamai 403 "Access Denied") — Apps Script cannot override its User-Agent or run a challenge. The probe also found roughly 1 in 6 same-morning feed rows already unavailable across five dealers, confirming the failure mode is routine. See **Apps Script — Function Reference** (`checkVehicleUrls`) and LEARNINGS "Google Apps Script" for the redirect/soft-404 detection mechanics.

**Right rail** (reserved): CAO pre-fill rejection summary, progress bar with step messages and elapsed timer, and the **Post-run finalization panel (method-first, v2.12)** — one card per prospective RUN_LOG entry (label, unit/ordered counts, per-card status), each leading with a **New Deal / Existing / Test** method selector + one **Finalize** button (the controls shown come from the entry's `pushModes`; Existing reveals a deal-id input). **New Deal** calls `finalizeRunNewDeal` (creates the deal, finalizes with the real id, attaches products/fields); **Existing** calls `finalizeRunExisting` (validates the id, finalizes, links); **Test** calls `finalizeRun(…, 'test')` (logs only, never touches Pipedrive). A finalize-ok-but-push-fail keeps the card finalized and offers **Retry**. Abandon is per-card — abandoning the last live card with nothing finalized warns and calls `abandonRun` (output doc + QR PNGs → Drive trash). "✓ Add to VIN Log" enables once ≥1 card is finalized and commits all finalized, uncommitted, non-zero-VIN rows via `commitRunRows` (`test` rows are skipped). Confirm-dialog guards protect un-finalized results on dealer change, new run, and Cancel/Close (the dialog X cannot be intercepted — an X-closed run is never logged).

**ViewImport.html** *(formerly ScraperImport.html)* — Import Data view. The right column shows an **Inventory Snapshot** table (`.table-u`, TOTALS row, scroll cap) while no files are staged — a server-side slice of the DASHBOARD sheet's inventory block via `getInventorySnapshot()` (see **Home HUD** below); it yields to the file cards once files are selected and refetches after every import (`VIEW_SHOWN` now chains `loadImportSchema_` + the snapshot load via `shownImportView_`). **Multi-file import with two modes** (June 2026): a segmented mode selector chooses **Main Import (Replace)** (clears SCRAPERDATA, imports the selected file(s)) or **Merge with Existing** (combines the selected file(s) with the current data). The file input accepts multiple CSVs; each file is parsed independently with its own header mapping (files may have different column orders/sets), rendered as a per-file card (name, row count, matched/missing/ignored columns); a file without a VIN column is rejected and blocks the import (all-or-nothing). A UTF-8 BOM is stripped per file, and stray header rows hiding mid-file (VIN cell = literal "VIN") are dropped. Calls `importScraperData(rows, mode, resolutions, fileNames, token)` — when the server detects VIN conflicts (same VIN, differing data) it returns them without writing, and a **conflict resolution panel** appears: per-VIN side-by-side diff cards (only differing fields shown, sources labeled by filename or "Existing data"; cards are full-width with a `table-layout: fixed` Field/Existing/New table so both occurrences always render — a 2-col grid from the 1400×900 rework had clipped the New column, fixed June 2026), per-VIN keep-existing/keep-new radios, bulk "Keep All Existing"/"Keep All New" buttons (the `'*'` fallback choice covers conflicts beyond the rendered cap of 200), Cancel (safe — nothing written) and Apply & Import. Identical duplicate VINs are removed silently. The review panel shows mode-aware totals plus an Import Summary badge row (files, mode, duplicates removed, conflicts resolved, rows without VIN), the type/status breakdowns, Location × Type table, and the `checkImportHealth_()` health section.

**ViewNorm.html** *(formerly NormManager.html)* — Normalization view. Stacked layout: add form on top, scrollable entries table below. All five maps support inline edit, delete, ▲▼ reorder.

~~**ViewTranscription.html**~~ — **Retired.** The Transcription page (global SCRAPERDATA Found/Not-Found VIN check via `getTranscriptionVins`) was removed; the **live inventory table in the Run Order view** (`getDealerVinData`) subsumes it at the point of need, scoped to the selected dealer. The **TRANSCRIPTION sheet tab** in SF_SYSTEM_MASTER is unchanged.

**ViewVinLog.html** *(formerly VINLogUpdater.html)* — VIN Logs view. Dealer dropdown, runs table with timestamp/deal ID/VIN count/status badges, Commit and Rollback action buttons (**Commit is disabled for a `test` run** — test runs never enter the VIN log). After a dealer is selected, a collapsible **"＋ Manually add VINs to log"** panel appears below the runs table. The panel contains an Order Number input (pre-populated with the most recent order ID from the dealer's VIN log tab via `getLatestOrderId`), a VIN textarea (one VIN or stock number per line, with live count), and a Submit button. On submit, calls `ledgerManualEntry` (RunLedger.gs) — which deduplicates the input list (case-insensitive), appends `ORDER_ID | VIN | committed_at | order_date | run_ref=manual` rows to SF_VIN_LOGS under the ledger lock, and returns the committed count. Commit / Rollback / Delete call `ledgerCommitRuns` / `ledgerRollbackRun` / `ledgerDeleteRun` with the run's fingerprint only (never its VINs or dates). Does **not** touch the RUN_LOG. Manual entries tagged `run_ref = manual` appear in the runs table as read-only rows (blue MANUAL badge, no ✕, Commit/Rollback disabled, no push panel); the table reloads after a manual submit.

**ViewRules.html** *(formerly RulesEditor.html)* — Dealer Rules view. **The Type Rules tab was removed** *(v2.12)* — per-type schema + UTM now live in the Pipedrive panel's product pickers (each product picker grid carries **Schema** and **UTM** columns). The view is organized as **two top-level tabs — `Filtering Rules | Pipedrive`** — only one shown at a time (via the `[hidden]` attribute), each carrying its own per-tab **"unsaved" dot** (wired into the existing `updateFilterDirty`/`updatePipedriveDirty` choke points); switching tabs **preserves each panel's DOM + JS state** so edits are never discarded. The **Filtering Rules** tab holds `require_stock`/`require_price` toggle switches, `allowed_types` and `exclude_status` pill buttons, min/max price inputs, the per-type seasoning table, the targeting-rules builder, and a **collapsible `<details>` "Dual-Site Source Split"** (collapsed by default, auto-expands when the loaded dealer has `source_split` configured). The **Pipedrive** tab holds the per-group org picker + product pickers; the former separate "Deal-Field Overrides" and "Overrides (optional)" blocks are now **one unified collapsible "Per Dealer Overrides"** disclosure (auto-expands when the dealer has any field override or deal-default set; the per-group **Active** toggle stays outside it). Dense per-section hints are tucked behind small **ⓘ info-toggles**. `availableSchemas` (CSV schema keys from CSV_SCHEMAS) is still loaded to feed the product picker's Schema column.

### Home HUD — `ViewHome.html` + Code.gs Section 34 *(July 10, 2026, branch `feature/ui-theme-vininbox`, not yet merged — `bfe3893`, `adc4c66`)*

Home's raw DASHBOARD-grid dump — the generic `renderDashboardRows_`/`.dash-*` renderer and the on-screen Run Log Summary / Most Recent Run / Runs By Dealer / raw Inventory Snapshot tables — is replaced by a HUD. The status strip is unchanged; below it (the Workflows launcher cards were **removed July 21, 2026** — see the note at the end of this section): an **All-Time** strip, **Today**/**This Week** stat-tile rows (runs, VINs, dealers, dupes), and a **Dealer Focus** card. Server `getDashboardView` is **retired** (zero callers) — the **DASHBOARD sheet and `refreshDashboard_` are untouched** and still human-viewable directly in Sheets; `getInventorySnapshot` (below) now slices its inventory block for the Import view instead.

Three read-only, client-invoked endpoints (Code.gs Section 34). `getHomeHud`/`getDealerSummary` share one helper, **`readRunLog_()`** — decoded run records from one RUN_LOG read through the ledger (`ledgerLiveRuns_`), filtered to exclude `test` and soft-deleted runs:

- **`getHomeHud()`** → `{lastImport:{date,time}, today:{runs,vins,dealers,dupes}, week:{...}, allTime:{runs,vins,avgVinsPerRun,committed,pending,rolledBack}}`. Today/this-week are bucketed by string-prefix-comparing the RUN_LOG timestamp (col A) against an `America/Chicago` `yyyy-MM-dd`; the week is **Monday-start** (`ponytail:` the day-offset subtracts `N*86400000` ms, which can drift an hour across a DST boundary — only wrong within an hour of midnight, only for the week bucket, acceptable for a HUD). Rows with a malformed/blank timestamp count in `allTime` only. `allTime.committed/pending/rolledBack` come from RUN_LOG col W (`vin_log_status`; blank = pending). `lastImport` is `getAppHomeStatus()`'s `{lastImportDate, lastImportTime}` passed straight through — **`getAppHomeStatus` is no longer superseded; it's load-bearing** here (see the fn-table correction below).
- **`getDealerSummary(dealerKey)`** → `{dealerName, inventory, runStats, lastRun, eomOrders}` (or `{error:'Unknown dealer'}`). `inventory` is the dealer's row — joined via `CFG.SCRAPER_LOCATION` — in the **newest** IMPORT_STATS import (a constant-time tail read, same `TAIL=2000` window as `checkImportHealth_`); **`null`** when the dealer's scraper location isn't present in the newest import (fail-soft, not an error — e.g. a dealer whose location dropped out of a partial re-import). `runStats` (run count, VINs ordered/produced, avg match %, per-type gross) and `lastRun` (timestamp, order id, ordered/produced, duration, VIN-log status) come from `readRunLog_()` filtered to the dealer, append order → last row = newest. `eomOrders` sums `getEomOrgCountsCached_()` over the dealer's **deduped** org ids (`getPipedriveDealerRows_`, numeric-id dedup guards the string-vs-number id trap) — **`null`** on any Pipedrive failure or when unconfigured (fail-soft, same `pdFetch_` philosophy: an EOM/Pipedrive problem can never break Home).
- **`getEomOrgCountsCached_()`** *(private)* → `{orgId: dealCount}` for the configured default EOM stage, via a **products-free** `eomListDeals_('stage', eomGetDefaultStageId_())` v2 GET list (`org_id` is a plain id — `pdRelId_`), cached in `CacheService.getScriptCache()` under key **`eom_org_counts_v2`** for **600s (10 min)**. Returns `null` on any failure (Pipedrive unconfigured, fetch error) — never throws.
- **`getInventorySnapshot()`** → `{headers, rows, totals, error?}` — a display-string slice of the **DASHBOARD** sheet's `INVENTORY SNAPSHOT` block, located by scanning for the single-filled-cell "INVENTORY SNAPSHOT" banner row (not a fixed row number, so it tracks `refreshDashboard_`'s dynamic layout): banner → header row → per-location rows → `TOTALS` row. Fail-soft (`{headers:[], rows:[], totals:null, error:'…'}`) on a missing sheet/section or any exception — never throws. Consumed by the **Import Data** view's right column (see above).

`ViewHome.html`: the grid-area skeleton drops `dashhead`/`dash` for a single **`hud`** area (originally `grid-template-areas: "status" "wflabel" "cards" "hud"`; **now `"status" "hud"`** after the Workflows cards were removed July 21, 2026 — see the theme grid-skeleton table below). Stat tiles (`.home-tile`: a large numeral over a small uppercase label; `.zero` mutes a zero count) render `today`/`week`/`allTime`. The **Dealer Focus** card (`select#homeDealerSelect`, populated from the `AppData` dealer list) calls `getDealerSummary` on pick and renders inventory totals + as-of, run stats + per-type breakdown, the most recent run with its VIN-log status tag, and the EOM open-order count — each section independently handles its own loading/empty/null state. A **stale-response sequence guard** (`homeSummarySeq`) discards a `getDealerSummary` response that lands after the user has already switched to a different dealer. `loadHomeHud()` re-runs on every Home visit (`VIEW_SHOWN`) and via the Refresh button, reloading the currently-picked dealer's summary alongside the HUD stats.

**Workflows launcher cards removed (`635f3e4`, July 21, 2026).** The five Home launcher cards (Run Order / Import / VIN Logs / Dealer Rules / Normalization) and their `Workflows` section label were deleted — redundant with the sidebar/Start nav and eating vertical space above the HUD. Gone with them: the `.home-card`/`.home-cards`/`.home-section-label` CSS, the `wflabel`/`cards` grid areas (the Home grid is now just `"status" "hud"`), the Encarta `.home-card` group-box override, and the entire **`[data-arrange="desktop"] #view-home .home-card` icon-grid block** in `App.html` (which turned the cards into captioned desktop icons under Luna). The **`arrange` theme axis itself stays** on the registry (Luna still declares `arrange:'desktop'`) but is now a **no-op** — no view responds to it anymore.

#### Today's Print Schedule band *(July 21, 2026, branch `feat/print-schedule`)*

Nick's per-day print schedule lives in Pipedrive: each dealer's **PRIMARY org** carries a
**"Print Schedule" multi-select (set) custom field** of weekday options. The Home HUD's
first element — `.home-hud-band`, `grid-column: 1 / -1`, above the two HUD columns — shows
the active dealers scheduled **today** (America/Chicago) that have **not yet run today**,
as a grid of small `surface-2` cards (`.home-sched-cards`, the stat-tile idiom): dealer
name over a **Run Order** button and, when the dealer has `submitted` Lot-Scanner rows
waiting, a clickable **"N in inbox"** `tag tone-warning` (→ `navTo('view-vin-inbox')`).
Empty states: "All scheduled orders printed ✓" (something was scheduled and every one ran)
vs "Nothing scheduled today."

**Printed-today lives in the System Stats "Today" group** (the two sections are one
mechanism): when the schedule is configured, the Today group's aggregate tiles are
replaced by **per-dealer printed cards** — one card per dealer with a RUN_LOG run today
(same day-prefix bucketing as `getHomeHud`; test runs pre-excluded by `readRunLog_`),
showing `runs · VINs · dupes`, a **`✓ Scheduled`** `tag tone-success` + `--success` left
edge when the dealer was on today's schedule (the card visibly "moved over" from the
band), unscheduled runs included without the tag, and the inbox tag carried over (a manual
order arriving AFTER the morning run stays visible). Aggregate `runs · VINs · dupes`
totals render beside the "Today" sub-label (`#homeTodayTotals`). The old aggregate tiles
are the **fallback** when the schedule is unconfigured — client-side, `renderHomeToday_()`
arbitrates: both `getHomeHud` and `getPrintSchedule` cache their responses
(`homeHudData`/`homeSchedData`) and either arrival re-renders, so response order never
matters (`el.className` toggles `home-sched-cards` ↔ `home-tiles`).

> **Grid trap (hit on this branch, day one):** `.home-hud` was `repeat(auto-fit,
> minmax(min(440px,100%),1fr))`. auto-fit only collapses tracks **no item spans** — the
> band's `grid-column: 1 / -1` held every track that fit a wide monitor open (4+), so
> System Stats landed in one quarter-width track and its tiles stacked vertically. Fix:
> explicit `grid-template-columns: 1fr 1fr` (stats left half / Dealer Focus right half),
> mobile single column via `:root[data-viewport="mobile"]`. Never combine a `1 / -1`
> spanner with an auto-fit column list.

- **`getPrintSchedule(refresh)`** *(client-callable, Code.gs Section 31)* →
  `{ok, configured, day, upNext:[{key,name,pending}],
  ranToday:[{key,name,pending,runs,vins,dupes,scheduled}], totals:{runs,vins,dupes}}`.
  Never throws. `ranToday`/`totals` are RUN_LOG-derived (sheet-local), so they stay
  populated through a Pipedrive outage — `ok:false` empties only `upNext` (the band shows
  "Schedule unavailable."; the Today cards keep rendering, with `scheduled:false` since
  the schedule is unknown).
  - **Field key**: `pdPrintScheduleFieldKey_()` — PIPEDRIVE_SETTINGS
    `print_schedule_field_key` first; if empty, auto-discovers the org field named
    `Print Schedule` (case-insensitive) via `pdListOrganizationFields_()` and persists
    the key (stable-key invariant — the name only locates the key once; option **ids**
    do all comparing after that). No field → `configured:false` → the band stays hidden.
  - **Org→days map**: ONE batched `pdListAllV2_('/organizations?custom_fields=<key>')`
    (never per-org GETs), normalized per the `pdOrgFieldValue_` shape rules (set value =
    array of option ids; tolerates `{id}`/`{value}` members; `Number`-coerced). Cached in
    ScriptCache **`pd_print_schedule_v1`** for **21600s (6h)** together with the field's
    `options` — the payload is **day-agnostic**, so midnight rollover needs no
    invalidation; the HUD **Refresh** button passes `refresh=true` to bypass. An empty
    org list is treated as a fetch failure (`ok:false` — a configured account always has
    orgs; `pdListAllV2_` swallows errors into `[]`).
  - **Today**: `Utilities.formatDate(new Date(), 'America/Chicago', 'EEEE')` matched
    against option **labels** to find today's option **id**; dealers join via active
    DEALERS rows × active PRIMARY PIPEDRIVE-tab rows with a non-empty `org_id`, kept
    when the org's day-id set contains today's id. DEALERS sheet order preserved.
  - **Inbox pending**: `printSchedulePendingByDealer_()` reduces `getVinSubmissions()`
    (default filter = `submitted` only) to per-`dealer_key` counts — **always live,
    never cached** (orders arrive continuously); inbox unconfigured/error → all zeros,
    band otherwise normal.
- **Client** (`ViewHome.html`, `home*` prefix): `homeLoadSchedule(refresh)` runs in
  parallel from `loadHomeHud()` (Pipedrive latency never blocks the stat tiles), with a
  `homeSchedSeq` stale-response guard. Run Order buttons pass an **integer index** into
  `homeSchedDealers` (never an interpolated name — apostrophe trap); `homeSchedRun_(i)`
  mirrors `viCreateOrder`: `navTo('view-run')` then **`runPrefillFromInbox(key, [])`** —
  the existing inbox handoff already does dealer-preselect-without-VINs (`appendVins([])`
  early-returns; the synthetic `change` runs the un-finalized-run guard, which reverts
  the select on Cancel by itself). States: `configured:false` → band hidden;
  `ok:false` → one muted "Schedule unavailable." line; empty → "Nothing scheduled today."
- **Dev**: PdFake serves a fake `Print Schedule` set field (`PD_FAKE_SCHED_FIELD_KEY`,
  options ids 31–37 Mon–Sun) and per-org day sets on the `/organizations` list when
  `?custom_fields=` names the key — org **501 has all seven days** so the band renders on
  any weekday; 502 is partial (Mon/Thu). Dev setup: point an active dev dealer's PRIMARY
  `org_id` at `501` in DEV_SF_DEALER_CONFIG. Dev's discovered fake key persists into
  **DEV**_SF_DEALER_CONFIG's PIPEDRIVE_SETTINGS only (per-env config sheets — no prod
  poisoning); prod discovers the real key on first Home load.

### Order Drafts — persistent Run Order work *(July 21, 2026, branch `feat/order-drafts`, `ed8694a`; merged to `main` `92df6b4`; deployed to prod July 21, 2026)*

Before this, `discardPendingGuard()` only protected the *post-run* un-finalized cards; **pre-run typed work was silently wiped on a dealer switch** (the change handler clears `vinInput`/`rvFeatures`/`rvEdits`). Order Drafts closes that hole: in-progress Run Order state is saved per user so an accidental dealer switch, nav-away, or page reload can't lose typing.

**What a draft holds** (`rvBuildDraftPayload`, ViewRun.html): `{dealerKey, dealerName, vinText, features, edits, bypassFilters, savedAt}` — the typed VIN textarea, the per-row `FEATURES` text (`rvFeatures`, keyed by VIN), the editable-column edits (`rvEdits`, VIN→code→text), and the Bypass-filters checkbox. **One draft per `(user_email, dealer_key)`, last-write-wins.**

**Storage — `DRAFTS` tab in SF_SYSTEM_MASTER** (`user_email | dealer_key | payload_json | updated_at`). `updated_at` is **epochMs (a number, never a Date** — a Date can't cross `google.script.run`). Find-or-create via `getOrCreateDraftsSheet_` (writes the header row on first use); accessed **only** through `getMasterSS_` (the one-accessor rule). The payload is one JSON cell guarded at **45 000 chars** (`RUN_DRAFT_MAX_JSON`) against the 50 k Sheets cell cap → `{ok:false, reason:'too_large'}` (the client toast tells the user to trim the features text).

**Server (Code.gs, Section 28, right after `saveUiPref`)** — three client-callable fns (no `_` suffix) + two pure helpers:
- **`saveRunDraft(payloadJson)`** — upserts this user's draft for the payload's dealer. **ScriptLock (10 s wait) around the read-scan-write** so racing autosaves can't append a duplicate row; `SpreadsheetApp.flush()` inside the lock. Returns `{ok, reason?, savedAt?}`.
- **`getMyRunDrafts()`** — this user's drafts, newest-first; each entry carries the band summary **plus the full parsed `payload`** so Resume needs no second call. Unparseable rows are skipped, never fatal. → `{ok:true, drafts:[...]}`.
- **`deleteRunDraft(dealerKey)`** — deletes this user's draft(s) for a dealer, bottom-up (tolerates legacy dupes), under the same ScriptLock.
- **`runDraftEmail_()`** — active user's email, lowercased, `''` when unavailable (no email → no draft, silently).
- **`summarizeRunDraft_(payloadJson)`** — **pure, harness-tested**: `{dealerKey, dealerName, vinCount, featCount}`; `vinCount` mirrors the run's own trim/dedupe-upper, `featCount` = non-blank features; bad JSON → zeros.

**Everything fails quiet** (the stats-side-write philosophy: a draft hiccup can never break a run, a dealer switch, or the Home HUD). No email, no dealerKey, or any exception → a benign `{ok:false}`/empty result.

**Save triggers (ViewRun.html):**
- **Dealer switch** — the change handler snapshots BEFORE it wipes state (`if (rvVinData.dealerKey !== key && rvDirty && rvHasWork()) rvSaveDraft()`), saving what the user is *leaving*.
- **Nav-away** — the new **`VIEW_LEFT` registry** (`SharedUtils.html`, declared beside `VIEW_INITS`/`VIEW_SHOWN`): `App.html` `navTo` fires `VIEW_LEFT[leavingViewId]()` before the show/hide loop. `VIEW_LEFT['view-run']` autosaves when `rvDirty && rvHasWork()`.
- **Debounced autosave** — 15 s (`RV_AUTOSAVE_MS`) after the last edit while dirty (`rvMarkDirty` on the VIN input, features/edits, and the bypass checkbox).
- **Manual** — the **Save draft** button (`rvSaveDraft({manual:true})`, toasts the result).
- A **successful run of any method (including `test`)** deletes that dealer's draft (`deleteRunDraft(lastDealerKey)` in the run success handler).

**Client single-flight** (`rvSaveInFlight`): a save that lands while another is in flight retries in 2 s **carrying its pre-wipe payload snapshot** (`opts.payload`) — so the dealer-switch path saves what the user left even though the live state was already wiped by the time the retry runs.

**Restore — the Drafts band** (`#rvDraftsBand`, `.rv-drafts-band`, above the Run body): one item per draft (dealer name, VIN/features count tags, age) with **Resume** and delete. Buttons pass an **integer index** into `rvDraftList` (never an interpolated name — apostrophe trap); dealer names are set via **`textContent`**, never HTML-interpolated. `rvResumeDraft(i)` mirrors the `runPrefillFromInbox` idiom: select the dealer through the **normal change flow** (guard + wipe + data load), then re-seed `vinInput`/`rvFeatures`/`rvEdits`/`bypassFilters` on top and `rvRenderTable()` (programmatic `.value` sets fire no events). If the dealer-switch guard is cancelled or the dealer is no longer active, the resume aborts.

**Home HUD chip** — an "📝 N drafts" chip (`#homeDraftsChip`) piggybacks on `getHomeHud`'s **`draftCount`** field (`getMyRunDrafts().drafts.length`, wrapped in try/catch — non-fatal; a draft failure never breaks Home). Clicking it jumps to Run Order.

> **`[hidden]` vs `display` (fixed same day, `0aebf5b`):** both `.tag` (`display:inline-block`) and `.rv-drafts-band` (`display:flex`) set their own `display`, which as author rules beat the UA `[hidden]{display:none}` rule — so the "0 DRAFTS" chip and the empty Drafts band painted despite `hidden=true`. Fix: `#homeDraftsChip[hidden]` and `.rv-drafts-band[hidden]` re-pin `display:none !important` (the same trap the `.view[hidden]` guard exists for — see LEARNINGS). Any display-setting component class toggled by the `hidden` attribute owes itself this override.

**Harness:** `summarizeRunDraft_` is pinned in `test/run-tests.js` (90/90 assertions).

### Theme System *(`feature/theme-presets`, June 27–28, 2026 — 10 themes; committed `a27424a`; palette-only rework July 10, 2026 on `feature/ui-theme-vininbox`, `e9d6cf5`)*

The App is themeable from a **single curated pick** — one `data-theme` slug on `<html>`, persisted per Google account by `saveThemePreference` (validated by `isThemeSlug_`, fail-safe to Light on an unknown id). Themes are **pure presentation** (CSS `var(--…)` token overrides) — they never touch view JS or any `google.script.run` call, so a theme **cannot break a backend link**. The registry, the axis engine, and the token blocks live in **`SharedUtils.html`**; the shell-structure CSS lives in **`App.html`**.

**Themes are palette-only (since July 10, 2026).** A theme declares its color/token block and nothing else — **no theme sets `shell`, `density`, `shape`, or `nav`.** Nav layout (shell shape + icon-rail collapse) now lives **solely** in the per-user **UI Settings** pref, applied by `UiPrefs.applyOverrides()` — see below. `Theme._axes` lists four axis names (`shell`, `density`, `shape`, `nav`; the inert `arrange` axis was dropped with Luna on Nov 13, 2026 — only a theme ever set it, so no stale attribute can survive); the unused ones stay in the list on purpose so `Theme.reflectAxes(id)` keeps **clearing** any stale `data-shell`/`data-nav` attribute a *previous, now-retired* composed theme (Top Rail, Gruvbox Rail, Slate — Icon Rail) had set, before `UiPrefs.applyOverrides()` re-applies the user's actual pref on top — dropping a dead axis from `_axes` would leave that attribute stuck.

- **`data-shell`** *(App.html)* — shell layout: `top-rail` (nav as a top bar) / `bottom-rail` / `start-menu`. Set **only** by the UI Settings nav-layout pref. Default = left sidebar. *(The old `right-rail` shell CSS was orphaned — no registry theme ever declared it — and was deleted July 10, 2026.)*
- **`data-density`** *(SharedUtils token block)* — `compact` / `spacious` spacing + type scale. No theme currently declares it; default = comfortable.
- **`data-shape`** *(SharedUtils token block)* — `sharp` (0-radius) / `flat` (no drop shadows). No theme currently declares it; default = rounded.
- **`data-nav`** *(App.html)* — `icons` (collapse the rail to an icon strip that expands on hover/focus, sidebar shell only). Set **only** by the UI Settings **"Icon Rail"** nav-layout pref (formerly reachable only via the Slate theme or Auto-Hide). Default = labeled.
- **`data-arrange`** — *removed November 13, 2026 with Luna* (its only declarer; inert since its sole consumer, Luna's `#view-home` desktop-icon grid, went with the Workflows cards on July 21, 2026). Each view uses its own default `grid-template-areas`.

> **Naming note:** the shell axis is **`data-shell`, not `data-layout`**, and the page-arrange axis is **`data-arrange`, not `data-layout`** — `data-layout` was already in use on each `.view` root (the responsive content-width tier), so both structural axes were deliberately namespaced to avoid the collision.

**Grid-area page skeletons (the page-rearrangement layer).** Four views' top-level layout parents were converted from flex to **`display:grid` with named `grid-template-areas`**, each section assigned a `grid-area`, the **default template reproducing today's layout exactly (a no-op)**:

| View | Grid parent | Default `grid-template-areas` |
|---|---|---|
| ViewRun | `.rv-body` | `"vin table rail"` |
| ViewHome | `.home-scroll` | `"status" "hud"` *(was `"…" "dashhead" "dash"` before the July 10, 2026 HUD rework, then `"status" "wflabel" "cards" "hud"` until the Workflows cards were removed July 21, 2026 — see **Home HUD** above)* |
| ViewVinLog | `.layout` | `"main side"` |
| ViewImport | `.import-cols` | `"left right"` |

A theme rearranges one of these pages by redefining the template under **`[data-arrange="…"] #view-xxx`** (reusable across any future theme on that axis) or **`[data-theme="id"] #view-xxx`** (bespoke) — **no markup or JS change**, so it's backend/UX-safe by construction. **ViewPipedriveSettings `.ps-scroll`** stays flex-column (dynamic card count, cards `order:`-able). The **linear / height-calc-JS views — ViewNorm, ViewUtilities, ViewFieldCodes — are deliberately NOT gridified** (their height-measuring JS and linear workflow have nothing to rearrange).

**Element-size tokens (chrome resizing layer).** Base `:root` declares element-size tokens, **defaulted to the current literals so they are no-ops**: `--shell-header-h:46px`, `--shell-sidebar-w:210px`, `--brand-fs:17px`, `--rv-vin-w:250px`, `--rv-rail-w:280px` (the rail reuses the existing `--col-form-side`). They're now referenced by `#appHeader` / `#sidebar` / `.app-brand` / `.rv-body`, so a theme can resize chrome with zero per-view CSS (Luna sets `--shell-header-h:30px`). Some hardcoded font-sizes were swapped to the `--fs-*` scale.

**Pre-paint reflection (no FOUC).** `SharedUtils.html` ends its `<script>` with `Theme.reflectAxes(Theme.current())`, and `App.html` includes `SharedUtils` **before** `#appRoot` — so the axis attributes are set before the shell markup paints, and the chosen layout renders correctly on the first frame (no layout flash).

**Re-keyed existing structure (behavior-equivalent, then reassigned to UI Settings).** The original **Top-Rail** structural CSS — formerly keyed on `data-theme` (`[data-theme^="top-rail"]`) — was re-keyed onto the axes: Top Rail's shell rules → `[data-shell="top-rail"]` / `[data-shell="right-rail"]`. At the time (June 27–28) this made the rules reusable by any palette that declared `shell:'top-rail'` in its metadata (Gruvbox Rail did). As of **July 10, 2026** no theme sets `shell` at all — `[data-shell="top-rail"]` is driven **only** by the UI Settings nav-layout pref — and the orphaned `[data-shell="right-rail"]` block (no registry theme ever declared it, composed or otherwise) was deleted. (Dark — Dense, which formerly demonstrated the `density`/`right-rail` axes, was cut from the set even earlier — see below — but the axes it proved remain in `Theme._axes`.)

**Per-page arrangement.** Beyond the `data-arrange` axis, a theme can still rearrange any individual page via `:root[data-theme="id"] #view-xxx { … }` CSS (Encarta does this for the Run Order table/rail) — no markup or JS change.

**The 10 themes (June 27–28, 2026) → 8 themes, palette-only (as of July 10, 2026).** Original set: Light, Dark, Top Rail, Top Rail — Dark, Midnight HC, Encarta, Sage, **Gruvbox Rail** (Gruvbox palette + `shell:'top-rail'`), **Slate — Icon Rail** (Slate palette + `nav:'icons'`), and **Windows XP** (`luna`). The Gruvbox-Rail and Slate-Icon-Rail presets originally proved palette × axis reuse with no new CSS (the gruvbox/slate palette token blocks were reused only by these composed variants — their standalone `data-theme` selectors had already been dropped).

**July 10, 2026 (`e9d6cf5`) — themes went strictly palette-only.** **"Top Rail" and "Top Rail — Dark" were deleted outright** — a saved pref of `top-rail`/`top-rail-dark` remaps to `light`/`dark` at read time in `getThemePreference` (no write-back; the stored slug stays as-is, but every read since resolves it to a live theme). **"Gruvbox Rail" → label "Gruvbox"** and **"Slate — Icon Rail" → label "Slate"** — both demoted to pure recolors (their `shell`/`nav` metadata dropped from `Theme.themes`); the **ids stayed** `gruvbox-rail` / `slate-icons` because ids are persistence keys — renaming them would orphan every account's saved pref. Current registry (**7 entries since Nov 13, 2026**): Light, Dark, Midnight HC, Encarta, Sage, Gruvbox, Slate — no theme declares an axis. (Windows XP / `luna` was removed Nov 13, 2026; a saved `luna` pref remaps to `light` in `getThemePreference`, same read-time idiom as top-rail.)

Dark palettes set `--logo-fill: #d2d2d6` in their own token block (the `.app-brand .logo` mask reads `var(--logo-fill)`, default `#4a4a4d` on `:root`; the old per-theme selector allowlist in `App.html` is gone — Sep 25, 2026). **Cut from the experimental set (June 27–28):** Dark — Dense, Cyberpunk, Solarized Light, Sepia, Slate (standalone), Solarized Dark, Nord, Gruvbox (standalone), Rosé — and with Cyberpunk its `App.html` shell block + the **Rajdhani** Google Font were removed. **Adding a theme** is now: push `{id, label}` (no axis metadata — `shell`/`density`/`shape`/`nav` are not valid metadata a theme should set) to `Theme.themes` and, for a new palette, add its `:root[data-theme="<id>"]` token block.

**[Retired November 13, 2026 — removed from the main app and the Lot Scanner; kept here as history.]** **Windows XP (`luna`) — the showcase of the approach** *(metadata `{ arrange: 'desktop' }`, no shell axis)*: a palette/token block in `SharedUtils` (Luna blue `#316ac5` accent, beige `#ece9d8` controls, white client, Tahoma/Trebuchet system fonts — no CDN webfont, 3px radius, `--shell-header-h:30px`), a window-frame chrome block in `App.html` (blue-gradient title-bar header, rounded-top white window over a blue desktop `#appRoot`, Luna side panel, **green** taskbar footer, glossy grey buttons, sunken white inputs; sets `--logo-fill` for the light logo), and — since the Workflows cards were removed July 21, 2026 (`635f3e4`) — **one page rearrangement**: the Run Order rail moves to the **left** as an Explorer-style task pane in **one line** through the grid skeleton — `[data-theme="luna"] #view-run .rv-body { grid-template-areas: "rail table vin" }`. (Luna's original second rearrangement — the `[data-arrange="desktop"] #view-home` captioned-desktop-icon grid — died with the Workflows cards; its `arrange:'desktop'` metadata stays on the registry but is now inert.)

#### UI Settings — per-user nav layout *(June 28, 2026; sole owner of nav layout since July 10, 2026)*

The user picks the nav layout for their own account from the **UI Settings** view (`ViewUiSettings.html`, under **System Settings**). It is **separate from the theme** — display preferences, not a palette. As of **July 10, 2026 (`e9d6cf5`)** it is the **only** place nav layout is set — no theme declares `shell` or `nav` anymore (see Theme System above), and the **Auto-Hide Navigation** toggle is gone (removed end to end, not folded into anything):

- **Nav-layout chooser** — **Left Sidebar**, **Icon Rail** *(new — the collapsed hover-expanding sidebar, `data-nav="icons"`, formerly reachable only via the Slate theme or Auto-Hide)*, **Top Rail**, **Bottom Rail**, **Windows Start Menu** (a bottom taskbar `#startBar` with a Start button that toggles the nav as a pop-up "Start" panel via `toggleStartMenu()` (`data-start-open` on `<html>`), plus a live taskbar clock `#startClock`). **No "Auto" option** — the old "Auto — follow the theme" card is deleted (there's nothing left to follow, since themes don't set nav layout).
- **Persistence (Code.gs).** `getUiPrefs()` → `{navLayout}` and `saveUiPref(key, value)` write `ui_nav_layout` to **UserProperties** (per Google account). Fail-safe like `saveThemePreference`: the nav layout is validated against `UI_NAV_LAYOUTS_ = ['sidebar','icons','top-rail','bottom-rail','start-menu']` — an off-list value (incl. a **stale saved `'auto'`** from before this change) falls back to `'sidebar'`, and `saveUiPref` ignores anything off-shape. `ui_autohide` (the property), `UiPrefs.autohide`/`setAutohide` (both SharedUtils copies — main app **and** `lot-scan/SharedUtils.html`), and the `initialAutohide` template var (`openApp`/`doGet` + `App.html`'s `window.UI_PREFS` literal) were all removed together in the same commit — a one-sided removal of any of these 500s the app (a template var referencing an undefined property throws).
- **Application (SharedUtils).** The prefs are injected **pre-paint** as `window.UI_PREFS`; **`UiPrefs.applyOverrides()`** (run from `reflectAxes`) maps the user's nav layout onto `data-shell` via a `_SHELL` lookup (`sidebar`/`icons` → no attribute, i.e. the default sidebar shell; `top-rail`/`bottom-rail`/`start-menu` → that value) and, separately, `navLayout === 'icons'` → `data-nav="icons"`. There is no more "follow the theme" branch — every value in `UI_NAV_LAYOUTS_` is an explicit, unconditional pick.
- The **System Settings** sidebar nav-group is now **collapsed by default**.

#### Mobile / responsive layer *(June 28, 2026)*

`data-viewport="mobile"` is set on `<html>` **automatically at ≤760px** — a head pre-paint width check plus a `matchMedia` listener in `SharedUtils.html` that adds/removes it on resize. On mobile:

- **Every theme uses the Start-Menu taskbar nav** — `UiPrefs.applyOverrides()` forces `data-shell="start-menu"` whenever `data-viewport="mobile"`, regardless of theme or saved pref, reusing that layout's taskbar CSS as-is.
- **The grid-skeleton views stack to one column** (the `grid-template-areas` collapse to a single column on mobile).
- **Dense tables** get per-view treatment: generic tables **horizontal-scroll**; the **Pipedrive product table reflows to one card per type** (each `<td data-label="…">` renders its label via a CSS `::before`, `#view-rules .pd-product-table td[data-label]`); VIN Logs / Normalization tables **shrink-to-fit** instead of scrolling; Run Order switches to **full-page scroll** with a min-height VIN box.
- **Linear views (Norm, Field Codes) are deliberately NOT structurally gridified** — their table height is JS-computed, so they stay on the flex/measure path.
- **iPhone corner inset.** The Start-Menu taskbar uses a **48px-left / 28px-right** padding inset so the Start button (deepest in the bottom-left corner curve) and the right-edge clock clear an iPhone's rounded screen corners. The `viewport-fit=cover` + `env(safe-area-inset-*)` approach was tried and **reverted** in favor of the fixed insets.

#### Dropdown enhancer (CustomSelect) — mobile + cross-view hardening *(June 28, 2026)*

The app-wide `CustomSelect` enhancer (themed `<button>` + `<ul role="listbox">` over every native `<select>`) gained several robustness fixes, mostly from live mobile testing:

- **Survives an inline `onchange` firing on iOS re-parent.** Wrapping a select (insert wrapper → move the select into it) makes iOS Safari fire a `change` event mid-surgery; an inline `onchange` then ran before its view was initialized and threw → the enhancement reverted (selects stayed native on mobile). `enhance()` now **detaches the inline `onchange` attribute during the DOM move and restores it afterward**.
- **Grow-flex selects fill their slot.** A `flex:1` select's computed `flex-basis` is `0%`; copying that onto the wrapper as `0 0 0%` collapsed the control (the "smaller dropdown" / truncated "Running As"). Now a positive `flex-grow` → `1 1 <basis|0%>` (grows), a real fixed basis (e.g. `0 0 220px`) is copied verbatim, everything else fills `100%`.
- **Re-enhanced on view show** (`navTo`) so a select rendered while its view was hidden (measured 0px) is corrected once visible.
- **Shared native `<select>` base style** + **`text-size-adjust:100%`** pinned on `:root` (iOS font-boosting otherwise scaled identical-px dropdown text differently per container).
- **Root cause of "tiny dropdown options":** five view scopes carry a wildcard `#view-xxx * { padding:0 }` reset (specificity 1,0,0) that beat the widget's class rules (`.cs-btn` / `.cs-menu li`, ≤ 0,1,1) and **zeroed the injected widget's padding**. The widget now sets its button + menu-item padding **`!important`** so a host view's blanket reset can't flatten it.

#### Other UI changes *(June 28, 2026)*

- **Removed the non-functional "Close SilverFox" buttons** — the App sidebar nav item plus three view-footer instances. `exitApp` is **kept** — it still backs the Run Order **Cancel** button (runs the AppGuards, then closes).
- **Fixed Pipedrive Settings "(unknown domain)"** — `getPipedriveSettingsBootstrap` now returns `domain` (from `getPipedriveStatus`), so the "Connected to <domain>" label resolves.

### Unified Component Layer *(SuperDesign "variant 1"; branch `ui-unification`, merged to `main` July 8, 2026)*

A canonical, unscoped CSS class layer for the four UI primitives that had drifted into per-view dialects (buttons, type pills, status chips, data tables). Lives in `SharedUtils.html`, right after the native `<select>` base style (the same shared-primitive block that carries the toast, hierarchy utilities, and `CustomSelect`) — **deliberately unscoped** (no `#view-xxx` prefix), so it's a shared floor every view builds on, not an override.

| Class | Spec | Notes |
|---|---|---|
| `.btn-primary` / `.btn-secondary` / `.btn-ghost` / `.btn-danger` | 8px 16px padding, 12.5px/700 `--font-body`, `var(--radius-sm)`, no `.btn` base class (shared props live on the 4-selector list, so `class="btn-primary"` markup needs no wrapper) | primary = accent fill; secondary = outlined neutral; ghost = accent outline; danger = danger outline; all share `var(--focus-ring)` on `:focus-visible` |
| `.pill` (+ `.active`, `.type-new/-po/-cpo/-cpoel.active`) | 11px/700 `--font-head`, uppercase, `.05em` tracking, 6px/14px padding (bumped up from an initial pass per design review), 2px radius — **rectangular**, not pill-shaped despite the class name | inactive = neutral outline; `.active` = accent fill; per-type `.active` variants use the theme-independent `--type-*` tokens |
| `.tag` (+ `.tone-success/-danger/-warning/-info/-neutral`) | 10px/700 `--font-head`, uppercase, 2px 8px padding, 2px radius | weak-tint status chips (replaces `vi-badge`, `eom-status`, and ad hoc inline count pills); `tone-warning` text uses `--warning-strong`, not `--warning`, for contrast on the tint |
| `.table-u` (+ `th`, `td`, `tr.row-danger`, `td.mono`) | sticky header bar (`background:var(--th-bg); color:var(--th-fg)`), 7px/12px `th` padding, 6px/12px `td` padding, hairline `td` bottom border, hover-row `background:var(--surface)` | `td.mono` uses the new `--font-mono` token; `tr.row-danger` tints the row with `--danger-weak` |
| `.file-pick` (+ `.file-pick-btn`, `.file-pick-name`) *(Sep 23, 2026)* | `<label>` wraps a visually-hidden `<input type=file>`, a `.btn-secondary` span, and a filename/count readout the view's change handler fills | native file-input chrome ("Choose Files \| No file chosen") can't be restyled directly; `:has(input:focus-visible)`/`:has(input:disabled)` forward the focus ring / disabled look onto the visible span since the real input is hidden. Used by Import and Data Sources; every programmatic reset of the input (incl. the `cloneNode`-and-replace pattern) must also reset the readout text |

New token: **`--font-mono: ui-monospace, 'Cascadia Mono', Consolas, Menlo, monospace`** added to the base `:root` block — fixes a previously **referenced-but-undefined** var (call sites like `var(--font-mono, ui-monospace, monospace)` worked only via their own inline fallback; the var now resolves for real).

**`--th-bg`/`--th-fg` (Sep 23, 2026 screenshot audit).** The `.table-u th` header bar was a fixed inversion (`background:var(--text); color:var(--bg)`) — correct in light themes but a near-white band across a dark UI in Dark, Midnight HC, and Gruvbox. Two tokens now drive it: base `:root` keeps `--th-bg: var(--text); --th-fg: var(--bg)` (light themes pixel-identical, since these resolve through the same `--text`/`--bg` the theme block itself overrides — no per-theme redeclaration needed for the light palettes). `[data-theme="dark"]` and `[data-theme="gruvbox-rail"]` override to `--surface-2`/`--text-2` (a tint, not an inversion); `[data-theme="midnight"]` overrides to `--surface-3`/`--text` (keeps full HC contrast). Encarta's `!important` header override and Stack Cleanup's surface header are untouched; Import's inventory-snapshot header, which re-declares the `.table-u th` recipe to beat the view's own `th` dialect, now reads the tokens too.

**Specificity mechanism — why every dialect had to be DELETED, not layered under.** The shared classes are unscoped (specificity 0,1,0); a surviving `#view-xxx .some-button {…}` dialect rule (specificity ≥ 1,1,0) still wins over the shared class even after the markup is renamed onto it. So each view's migration is: rename the markup classes AND delete the old scoped CSS block in the same commit — a rename with the old block left in place silently looks migrated (markup matches) while every element still renders under the old dialect.

**Encarta class-coupling rule.** The retro theme (Encarta; also Luna until its Nov 13, 2026 removal) (`App.html`, `!important` override block) targets UI primitives **by class-name string**, independent of `SharedUtils.html`. A class rename anywhere in the shared layer or a view is invisible to that coupling — the override block keeps matching its OLD selector and silently stops firing (a theme regresses with no error, no failed build, no lint catch). **Any class rename must grep `App.html` for the old selector and update it in the same change.** Confirmed-live coupled selectors as of this pass:

- `.pill`, `.pill.active` — Encarta bevel/inset
- `button`, `button:active`, `button:focus-visible` — Encarta bevel
- `.filter-card`, `.home-card`, `.ps-card`, `.ps-group`, `.ps-rule` — Encarta card bevel
- `.home-status` — Encarta
- `.toggle-slider`, `.toggle-slider:before` — Encarta inset
- `.table-u th` — Encarta flat gray header, `position: static` (Win95 has no sticky inverted headers); **retargeted this pass** from the stale `#view-run #vinDataTable th`, so every unified table now gets Encarta treatment, not just Run Order
- `#view-run .rv-table-scroll` — Encarta inset border *(the `.rv-rail` inset was retired with the rail in the July 2026 Run Order layout rework — rail content now lives in the topbar `.rv-flow` zone; Luna's Run override became `"table vin"` at the same time)*

A full audit of every Encarta/Luna selector against the migrated view fragments and the renamed-class list (`util-btn`, `ds-btn`, `ps-btn-*`, `eom-btn-*`, `eom-status`, `vi-badge`/`vi-badges`, `btn-add-*`, `rv-notfound`) found **no stale couplings** at HEAD of this branch.

**Migration.** All 12 views (ViewRun, ViewImport, ViewNorm + ViewFieldCodes, ViewUtilities, ViewDataSources, ViewPipedriveSettings, ViewEndOfMonth, ViewVinInbox, ViewRules, ViewHome, ViewVinLog) had their per-view button/pill/badge/table dialect CSS **deleted** and markup renamed onto the canonical classes: `util-btn`→`btn-secondary`(+`-danger`), `ds-btn`→`btn-*`, `ps-btn-*`→`btn-*`, `eom-btn-*`→`btn-*`, `eom-status`→`tag tone-*`, `vi-badge`→`tag tone-*` (container `vi-badges`→`vi-tags`), `btn-add-season`/`btn-add-type`→`btn-ghost`, `btn-remove-season`→`btn-danger`, `rv-notfound`→`row-danger`, and Import's mislabeled `btn-secondary` (was actually styled as a ghost button) → `btn-ghost`. Swept in the same pass: all three legacy focus-ring literal variants → `var(--focus-ring)`; `color:#fff`/`color:white` on accent-filled buttons → `var(--on-accent)`; EOM's and VIN Inbox's stale `var(--token, hex)` fallback pattern stripped (the fallback hexes didn't match the real tokens — see the `theme.md` snapshot). `EomReportRenderer.html` was deliberately **left untouched** — it's byte-copied into the standalone `eom-viewer/` project and must keep rendering without `SharedUtils`.

**Fixes bundled into the migration:**
- Import's `.bulk-bar` buttons are now covered by the flex-shrink survivor rule (previously only `.modal-footer button` was, so bulk-action buttons could compress next to the flex:1 status label).
- VIN Inbox's view root (`#view-vin-inbox`) now declares `background: var(--bg)` — the same dark-theme white-guard trap as the EOM view incident (June/July 2026; see `docs/LEARNINGS.md`), caught this time during migration instead of after ship.
- Norm + Field Codes tables gained `padding-inline: var(--space-4)` on their `.table-wrap` (were flush against the page edge).

**F3 — targeting-rule nesting visuals (`ViewRules.html`).** Depth-cycling left rails (accent → info → `--border-2`) driven purely by DOM-nesting CSS selectors (no JS-computed depth class), alternating row surface/`--bg` per level, and an AND/OR chip on each `.tr-match` rendered via `:has(option[value="any"]:checked)` — pure CSS reacting to the live `<select>` state, no extra JS wiring. **Known gap:** Encarta (Win95) renders both AND/OR chip states in identical navy — not addressed this pass (cosmetic, single-theme contrast issue).

**F4 — VIN Inbox collapsible batches (`ViewVinInbox.html`).** Batches render as native `<details class="vi-batch">` (collapsed by default) with a submission count in the `<summary>`; a new **"Discard batch"** action (`viDeleteBatch` → `viDeleteBatchStep`, serial) discards every submission in a batch and refreshes the list — reuses the existing `updateVinSubmissionStatus` per-row call rather than adding a new bulk endpoint. *(Superseded — the scanner order-flow rework's T2.2 pass added a dedicated bulk `updateVinSubmissionStatuses`, and both Discard batch and the July 10 create-order batch-discard prompt now issue one bulk call each; see the VIN Inbox section above.)*

**Open items noted, not fixed, this pass:**
- ~~`--fs-lg` remains referenced-but-undefined~~ — **resolved July 10, 2026 (`e9d6cf5`):** `--fs-lg: 16px` (between `--fs-h3` and `--fs-body`) is now defined in the base `:root` token scale in both SharedUtils copies (main app + `lot-scan/SharedUtils.html`), same class of fix `--font-mono` got.
- Encarta's F3 AND/OR chip renders identically in navy for both states (see above).
- The Home dashboard table now gets sticky section headers as a side-effect of adopting `.table-u th` (previously Home's dashboard table had no sticky header) — a visible behavior change worth knowing about, not a regression. *(Superseded — the dashboard table itself was deleted in the July 10, 2026 HUD rework; see **Home HUD** above.)*

### Script Files to Delete
- ~~`VINLogMigration.gs` — one-time VIN log migration, complete~~ — **gone** (verified absent from PROD, DEV and EXP by `clasp pull`, October 1, 2026)
- ~~`FolderSetup.gs` — one-time folder creation, complete~~ — **gone** (same verification)

---

## Data Transforms

Dealer-specific find/replace rules in `data_transforms` column (I), applied to SCRAPERDATA in the output doc after pasting. Currently used by **Glendale CDJR** only (Wrangler Unlimited, Grand Cherokee L, Wagoneer L, Grand Wagoneer L model/trim splits + BOX trim removals). Distinct from normalization (global, at import time).

> **Known issue:** Glendale's JSON also contains a `"model_trim_split": true` key that `applyDataTransforms_` does not read — only the `replacements` array is processed. The key is currently inert; either implement it or remove it from the config.

Model and trim are now read and written in a single API call each (2-column range), reducing the number of `getRange`/`setValues` calls from 4 to 2 per transform run.

```json
{
  "replacements": [
    { "col": "model", "find": "Wrangler Unlimited", "model_replace": "Wrangler", "trim_prepend": "Unlimited" },
    { "col": "trim", "remove": ["5'7 BOX", "6'4 BOX"] }
  ]
}
```

---

## Adding a New Dealer

**Use the Add Dealer wizard** (App sidebar → **System Settings → Add Dealer**, `ViewAddDealer.html`; Code.gs **SECTION 35**), added **August 12, 2026**. It automates steps 1–5 and 7 of the manual runbook below; only the Pipedrive product map and the final activation still need a human. The manual runbook is kept as the fallback (and as the description of what the wizard writes).

### The wizard — three panels

**1. Basics.** Dealer name → auto-derived `dealer_key` (`ndKeyFromName_`, ALL_CAPS) and QR prefix (`ndPrefixFromName_`, case preserved); scraper location picked from the **live SCRAPERDATA locations** (or typed); LinkBuilder column (default `B`); notes. `getAddDealerBootstrap` supplies the existing keys, the live locations, the unconfigured-location diff, a preview of the next ORDERS column, and the dealer-folders container (the env-bound output folder) in one round trip. Inactive dealers appear as a **resume strip** so a half-built dealer is picked back up instead of re-created. Payload validation is server-side (`ndValidatePayload_` — key charset also excludes every character Sheets forbids in a tab name).

**2. Review & Create.** `createDealer(payload)` runs **every write as an idempotent ensure-step inside ONE script lock**, so it doubles as the repair action (the checklist's **"Create Missing Pieces"** sends only the key):

| Step | What it ensures |
|---|---|
| ORDERS column | Reuses the row's letter if set, else allocates **max(used)+1** (`ndNextOrdersCol_` — never reuses a gap; its own base-26 parser, because `normalizeOrderMatchCol_` caps at column 100 and a silently-ignored letter would REUSE a live column). Header row 1 = the dealer **name**; the column is `@`-formatted (QUERY mixed-type trap). |
| DEALERS row | Appended with `active=FALSE` (a half-built dealer is inert — `runDealer` hard-gates inactive dealers) and the baseline `filtering_rules` (`allowed_types: ["New","PO","CPO"]`, `exclude_status: ["OFFLOT"]`, `require_stock: true`). On an existing row it patches **only blank cells** — a manual edit always wins. |
| SF_VIN_LOGS tab | Tab named exactly `dealer_key`, headers `ORDER_ID \| VIN \| committed_at \| order_date \| run_ref` (`VL_HEADERS`), frozen header row. An **orphan tab is reused with its history intact** (a leftover tab means re-activation — never wipe committed VINs). |
| Drive folders | Structure `<output folder>/<Dealer Name>/"QR Codes"` — anchored on the **env-bound `OUTPUT_FOLDER_ID`** (`ndDealersContainerFolder_`), never derived by walking another dealer's folder parents (the original derivation placed a new QR folder inside another dealer's folder — fixed Aug 12) and **never at Drive root** (My-Drive ownership = owner-only trash). A resolvable col-D id short-circuits everything; a resolvable col-E id is reused as the dealer folder (repair path); otherwise find-or-create the dealer folder by **name** in the container, then find-or-create **"QR Codes"** inside it, writing its id to col D. Unreachable output folder = a `failed` step. |

Each step returns `{status: created \| existing \| failed, detail}`; a per-artifact failure is recorded, not thrown, and is repaired by re-running.

**3. Setup checklist.** `getDealerChecklist(dealerKey)` is a **sheet-reads-only** completeness probe (no Pipedrive API call, so it works with no PD token configured) that mirrors the run pipeline's real gates. Blocking items: `dealers_row`, `orders_col` (the column actually exists on the ORDERS sheet), `vin_log`, `scraper_location` (**exact, case-sensitive** count of matching SCRAPERDATA rows — the same comparison `getDealerScraperData_` makes; downgraded to non-blocking when no inventory is imported yet), `filtering_rules` (parses to something real), `pipedrive_org` (a **PRIMARY** row with an org id), and `product_map` (`validateProductMapForRun_` over the dealer's allowed types — the exact run gate). `qr_folder` is **warn-only**, because `runNeedsQR_` skips the whole QR block for schemas with no QR field code. The Pipedrive items carry an `action` that jumps into **Dealer Rules** on the right tab. **"Activate Dealer"** (`activateDealer`) **re-runs the checklist server-side** before flipping DEALERS col L — the disabled client button is not a trust boundary.

**Hand-off to Dealer Rules.** `ViewRules.html` gained `rulesOpenDealer(key, name, tab)`: it injects the (still inactive) dealer into the active-only dropdown client-side, calls `CustomSelect.refresh()` to sync the enhanced facade, and opens the requested tab. The server side was already active-agnostic (`getDealerRulesData` / `getPipedriveDealerEditorData` resolve via `getDealerConfig_`, which scans every row).

### Unconfigured scraper locations (Import Data)

`importScraperData` now also returns **`unconfiguredLocations`** — a fail-soft diff (`ndDiffLocations_`, trim/lowercase compare) of the review's live locations against DEALERS col J across **ALL rows** (active *and* inactive, so a dealer mid-setup never re-flags). The Import review panel renders them as a warning banner (`#reviewUnconfigured`) with a per-location **"Add dealer →"** button that opens the wizard prefilled with the location and a suggested key. It can never fail an import.

### Manual runbook (fallback)

1. Create dealer folder + QR subfolder in the output folder; note both IDs
2. Add row to SF_DEALER_CONFIG DEALERS tab with all active columns filled
3. In **Dealer Rules → Pipedrive**, map each post-normalization type (`New`, `PO`, `CPO`) to a product and set its **Schema** + **UTM** — this is the per-type output config (a matched type with no product/schema blocks the run). *(col O `type_rules` is dormant — not read by the run.)* **The wizard does not do this step.**
4. Set `filtering_rules` JSON — use `allowed_types`, `exclude_status: ["OFFLOT"]`, `require_stock: true` as a minimum baseline
5. Create tab in SF_VIN_LOGS named exactly by `dealer_key` with headers `ORDER_ID | VIN | committed_at | order_date`
6. Set `active` to TRUE *(the wizard's "Activate Dealer" button, gated on the checklist)*
7. Reload SF_SYSTEM_MASTER — dealer appears in modal immediately

## Adding a New CSV Schema

1. Add row to CSV_SCHEMAS tab with unique `schema_key`
2. Fill `col_1` through `col_N` with valid field codes
3. If the same field code appears multiple times (multi-graphic template), just list it as many times as needed — the header row will auto-suffix duplicates at write time
4. Reference the schema key in the **Schema** column of the dealer's Pipedrive product map (Dealer Rules → Pipedrive)

## Adding a New Field Code

1. Add ARRAYFORMULA column to ORDERMATCH in SF_UNIVERSAL_TEMPLATE; note 1-based column number
2. Add entry to `FIELD_TO_COL` in Code.gs
3. Add row to FIELD_CODES tab in SF_DEALER_CONFIG (documentation only)
4. Add field code to a schema in CSV_SCHEMAS
5. Reference the schema in the **Schema** column of the dealer's Pipedrive product map (Dealer Rules → Pipedrive)

## Adding or Updating Normalization Rules

Use **SilverFox V2 → Manage Normalization Maps**. Never edit Code.gs for routine rule changes.

## Editing per-type output (schema/UTM) or Filtering Rules

Open the **Dealer Rules** view inside the App (🚀 Open SilverFox → Dealer Rules — a sidebar view, no longer a standalone popup modal). Select a dealer from the dropdown — rules load immediately. The view has two top-level tabs: the **Pipedrive** tab manages the per-type output config (each product mapping's **Schema** + **UTM**, the sole per-type config); the **Filtering Rules** tab manages `filtering_rules` (col W). Each tab saves independently and keeps its edits when you switch tabs. Schema options are loaded live from the CSV_SCHEMAS tab — no hardcoded values. *(The Type Rules editor tab was removed — `type_rules` (col O) is dormant.)*

---

## Capacity & Log Growth Plan *(written June 2026, while logs were <1k rows)*

At production pace the log tabs grow without bound. This section records the limits, the growth math, the thresholds to watch, and the archive design to build **when — and only when — a threshold is hit**. Nothing needs to be built before then.

### The two limits

**Hard limit:** Google Sheets caps a spreadsheet at **10 million cells** (sum of all tabs; empty-but-allocated grid cells count). Each core file (SF_SYSTEM_MASTER, SF_DEALER_CONFIG, SF_UNIVERSAL_TEMPLATE, SF_VIN_LOGS) has its own 10M budget. The log tabs all live in **SF_SYSTEM_MASTER**, so it is the document to watch.

**Practical limit (hits first):** several functions read *entire* log tabs and scale linearly with their size:
- `checkImportHealth_` reads **all of IMPORT_STATS** on every import
- DASHBOARD's RUNS BY DEALER is a **QUERY over RUN_LOG A:W**, recalculated on refresh
- `getRunsForDealer` (and every `ledgerLiveRuns_` reader) reads the full RUN_LOG and filters in memory

The NORM_MAPS `UNIQUE()` incident (June 2026) is the canonical example of this failure pattern: cheap for years, then a size threshold turns programmatic access into ~100s timeouts. Expect sluggishness in the **~25k–50k rows-per-tab range — roughly 2–3 years** at production volume.

### Growth math (assumes ~300 orders/week, imports most days)

| Tab | Growth driver | ≈ Cells/year |
|---|---|---|
| RUN_LOG (23 cols) | 1 row per run (~15,600/yr) | ~360k |
| ORDER_STATS (12 cols) | 1 row per run | ~190k |
| IMPORT_STATS (13 cols) | ~43 locations × every import (incl. merges) | ~290k |
| SCRAPERDATA | snapshot — replaced per import, does not accumulate | ~220k standing |

Total ≈ **850k cells/year** vs a 10M ceiling → hard limit is ~8–10 years out; the practical limit arrives first. **IMPORT_STATS is the fastest-growing tab** (merge imports append a row for *every* location) — first to watch if merge imports become frequent.

### Triggers to act

Build the archiver when **any** of these occur:
1. Any log tab exceeds **~25,000 rows**.
2. Imports or DASHBOARD refresh become noticeably slow.
3. SF_SYSTEM_MASTER total cell count passes ~5M (check File → Settings or count rows×cols per tab).

### Archive design (build at trigger time; ~half-day job)

Menu-driven `archiveOldLogs()`:
- Moves rows **older than 12 months** from RUN_LOG, IMPORT_STATS, and ORDER_STATS into a separate **`SF_LOG_ARCHIVE`** spreadsheet (per-year tabs, e.g. `RUN_LOG_2026`).
- **No live function needs to reference the archive** — every runtime consumer only needs recent data: health baselines are rolling averages over recent IMPORT_STATS; commit/rollback only touches recent runs; the DASHBOARD summarizes current state.
- One semantic change: all-time counts (e.g. RUNS BY DEALER) become **trailing-12-months**. Lifetime totals live in the archive workbook (or the archiver writes a small carry-forward summary row).
- Non-fatal/isolated like the stats writes: an archive failure must never break an import or run.

### Explicitly out of scope for archiving

- **SF_VIN_LOGS — never archive.** It is the CAO dedup source of truth ("have we ever printed this VIN"), grows slowly (3 narrow columns per dealer tab), and has decades of headroom in its own document.
- **SCRAPERDATA** — a snapshot, self-limiting.

### Structural endgame

V3's PostgreSQL migration eliminates this problem class entirely — IMPORT_STATS and ORDER_STATS were deliberately designed as flat, formula-free tables so they port 1:1 to `import_stats` / `order_stats` database tables.

---

## Known Issues & Pending Work

### Active Issues
- **Trim cleanup (analyzed; deferred):** Trim strings overflow the print template and need manual editing. Full analysis + a validated auto-cleanup design (global `cleanTrim_` regex pass behind a feature flag + dry-run, plus residual exact-match rules) is captured in **Trim Normalization & Cleanup — Analysis & Deferred Design** above. Decision on approach (A full / B phased / C exact-only) pending.
- **Stock→VIN fallback (planned):** VIN is always the primary key (the legacy `use_stock_not_vin` flag and its guards were removed; DEALERS col F is dormant). Desired behavior: if an ordered identifier isn't found in the SCRAPERDATA VIN column, check the Stock column and substitute the matching row's VIN. Not yet implemented — would be built fresh.
- **`model_trim_split` config key inert:** present in Glendale's `data_transforms` but ignored by `applyDataTransforms_`. Implement or remove.
- **Dave Sinclair St. Peters targeting — price floor blocked:** the configured `exclude_order` rule (used under $35k — see the example in *Targeting rules & CAO exclusions* above) can't do its price half because used cars have **no price in the scraper feed**. With nothing to compare, the `price < 35000` predicate fails to no-match (fail-safe), the group never matches, and the intended exclusion silently does nothing — used cars pass through regardless of price. Blocked until used prices are scraped; the `cao_exclude_types:["New"]` half (New manual-only) works today.
- **Stale dealer notes:** Hyundai of Jefferson City and Nissan of Jefferson City notes still say "Scraper #N/A — inactive" but both dealers are active with live scraper feeds. Notes-column cleanup.
- **MBCC/Sprinter shared inventory — resolved (v2.9/v2.10, June 12 2026):** Option B (one run, two billing outputs) deployed and configured. MBCC's `filtering_rules` carries the `billing_split` key (`field: "model", op: "contains", values: ["Sprinter", "Metris"]`); split runs produce BILLING + BILLING_SPRINTER and two finalization cards with independent deal IDs. Live-test verification per the v2.9/v2.10 changelog entries is the remaining step.
- **Auffenberg Hybrid order:** Run Dealer modal doesn't support two-stream (CAO + manual) orders or type override on manual stream. Needs modal additions when Maintenance/Hybrid order types are implemented.
- **Maintenance and Hybrid order types:** Designed and documented but not yet in the Run Dealer modal.
- **`scraper_location_name` mismatches — audited June 18, 2026 (all 29 active dealers); BMW resolved.** **BMW of West St. Louis was the only genuine drift.** The scraper feed renamed the location to "BMW of West St. Louis" (with a period), but DEALERS col J still held "BMW of West St Louis" (no period) — an exact-match miss that made `getDealerScraperData_` pull **zero** inventory for BMW (CAO and runs broken) and threw a false import-health "missing location" warning. **Fixed by setting J6 to "BMW of West St. Louis"** (live sheet edit, not a code change). **Serra Honda O'Fallon and CDJR of Columbia are NOT drift** — their config values match the feed (CDJR's was then the legacy "Joe Machens Chrysler Dodge Jeep Ram", which the system read correctly; **as of Nov 13, 2026 both the feed and DEALERS use "CDJR of Columbia"** — live check of IMPORT_STATS + DEALERS col J). 12 dealers were "unconfirmed" only because they weren't in the latest import. *(The health "missing location" check was hardened the same day so a future feed-name rename ages out after one import instead of false-flagging forever — see the [Unreleased] CHANGELOG.)*

### Housekeeping
- Fix `#ERROR!` cells in README tabs of SF_SYSTEM_MASTER and SF_DEALER_CONFIG (cosmetic)
- ~~Delete `VINLogMigration.gs` and `FolderSetup.gs` from Apps Script~~ — done (verified absent from every live project, October 1, 2026)
- Fix legacy field names in `_CONFIG_CACHE` row 1 (cosmetic)
- ~~Resolve remaining `scraper_location_name` mismatches for BMW of West St. Louis and Serra Honda O'Fallon~~ — done (June 18, 2026 audit): BMW corrected; Serra Honda O'Fallon confirmed not drift (see Active Issues)
- ~~Delete `test-write-access.txt` from the GitHub repo root~~ — done (no longer tracked)
- Consolidate the redundant `SCP_NEW` CSV schema — now identical to `SCP` (the run treats them the same). Repoint the dealer mappings that still reference it (e.g. Bommarito Cadillac's New type) at `SCP` and retire `SCP_NEW` from `CSV_SCHEMAS`.

---

## End of Month Billing Report + Viewer *(branch `feature/eom-billing-report`)*

`Code.gs` **Section 33**. Pulls billing deals from Pipedrive **by pipeline stage**
(not date — staff move deals into *EOM Merge*, then run) over **API v2** (deals list,
deal products, stages; names/catalog resolved once per report by
`eomBuildContext_` — see **Pipedrive Integration → API v2 migration**), flattens
products to a 28-col schema (`EOM_COLUMNS`), groups via **`eomGroupForReport_(rows)`**
(`[{org, contacts:[{contact, stats, summaryRows, deals}]}]` — the single source of
truth for both spreadsheet tabs and PDFs), and writes a per-month bundle.

### Outputs (all in one month folder)
`eomWriteReport_` lands everything in `"<Month Year> EOM Reports"` (find/create via
`eomGetMonthFolder_`, nested under the auto-made *EOM Reports* folder;
`eomPutFile_` = replace-by-name):
- **Spreadsheet** — flat `DATA` audit tab + one formatted tab per org (`eomBuildOrgTabs_`).
- **One PDF per dealer** (`<Dealer> — <Month> EOM.pdf`) — merged by default (one
  continuous flow, contact on each deal card); the split-contacts option restores
  one page per contact.
- **`report.json`** — `{meta, group}` (grouped data + meta, NO flat rows) for the viewers.

Config in `PIPEDRIVE_SETTINGS`: `eom_billing_pipeline_id` (4), `eom_default_stage_id`
(44), `eom_reports_folder_id`. Run-time **stage picker** + **Report month** picker
in `ViewEndOfMonth.html` (`eomFillMonths`: 14 months back; defaults to the
PREVIOUS month on the 1st–10th, else the current month). `generateEomReport(scope, stageId, runId, monthLabel,
splitContacts)`; progress via `eom_progress_<runId>` ScriptProperty.

### Contact split — merge-at-consumption (invariant)
The per-contact split is a **toggleable option, OFF by default, everywhere**.
`report.json` keeps the SPLIT shape (`org → contacts[]`) **forever** — old and
published files stay valid, and the viewer toggle works both ways live. Merging
happens at CONSUMPTION, implemented twice deliberately:
- **Client:** `eomrMergeGroup_` inside `EomReportRenderer.html` (the fragment must
  stay self-contained for the byte-copy). `eomrRenderReport(group, meta, opts)` —
  `opts.splitContacts` (default false) picks the mode; hosts initialize their
  toggle from `meta.splitContacts` but the renderer never reads meta for mode.
- **Server:** `eomMergeContactGroups_` (Code.gs) feeds the PDF/org-tab builders in
  the same shape. **Keep the two merges in sync** — a parity test in the Node
  self-checks runs both against one fixture.

Merged shape = one pseudo-contact per org `{contact:'', merged:true}`: deals
concatenated (each carries `contact`, attributed from its section for pre-v2.14
files), stats summed, summary rows merged by `code+'|||'+vari` (qty/amt summed,
notes unioned), deals sorted by id. Consumers key off `ct.merged` / empty
`ct.contact`: PDF drops the per-contact page breaks + header and adds
`· Contact: X` to the deal band meta (labeled `Owner:`/`Created:`, truncated
~105 chars for the fixed 714px SVG band); org tabs drop the contact header row
and carry a `Contact` column on every deal row (both modes). `eomGroupForReport_`
now writes `contact` onto each deal (additive).

### Pre/post-tax display (viewer only)
`eomGroupForReport_` (BOTH copies — main Code.gs + eom-viewer/Code.gs) writes
`tax` onto each deal line: the line's actual Pipedrive Tax %
(`deal_tax_percent`), falling back to the product catalog rate
(`product_tax_percent`) for deals pushed before the line-tax fix (additive —
both were already in the flat rows). The renderer computes post-tax itself
(`eomrPostTax_`: per line `sum × (1 + tax%/100)` **rounded to cents per line**,
mirroring Pipedrive; deal pre-tax = line sums so pre + tax reconcile) and shows:
a **Monthly summary** bar at the top (orders · duplicates · pre-tax · w/ tax
grand totals), **pre-tax / w/ tax** dealer chips, and a stacked pre/post value on
each deal header. A report-wide `hasTax` flag (any line with a nonzero `tax`)
gates ALL of it — old report.json files have no `tax` on lines and keep the old
single-total display. The merge functions (`eomrMergeGroup_` /
`eomMergeContactGroups_`) are untouched: lines ride through inside deals, and
post-tax is recomputed from them at render time. PDFs and org tabs remain
pre-tax only (deferred with the PDF fine-tuning pass).

### PDF engine — invariant (do not "fix" back to CSS fills)
Rendered by the raw `Utilities.newBlob(html,'text/html').getAs('application/pdf')`
converter. **That converter paints NO background fills** behind HTML text — CSS
`background`, inline `background-color`, and the `bgcolor` attribute ALL fail
(proven by a live probe); it renders borders, text, and **images** only. So the
light-blue deal-header bands + stat pills are **baked SVG images** (`eomSvgUri_` —
band rect + title/value/meta text baked in, wrapped in the deal link); line items
stay selectable HTML. (HTML→Google-Doc→PDF was tried and rejected — boxy importer
borders.) `eomDealerPdfHtml_` is table-based (converter also drops `display:flex`).

### Report index — `SF_EOM_REPORTS` (own spreadsheet; never SF_SYSTEM_MASTER)
One-time `setupEomReportsIndex()` logs the id → paste into `EOM_INDEX_SHEET_ID`
(Code.gs) **and** `eom-viewer/Code.gs`. One row per month, upsert key `month_key`
(`yyyy-MM`, from `eomMonthKey_`). Columns: `month_key | month_label | scope |
stage_id | generated_at | json_file_id | folder_url | ss_url | org_count |
deal_count | status(generated|published) | published_at | published_by |
published_json_file_id`. **All cells `@`-formatted + `String()` writes** — Sheets
date-parses `"2026-07"`/`"July 2026"`, and `google.script.run` can't serialize the
resulting Date objects (`EOMIDX` = the 0-based column map; must match the viewer's `IDX`).

### Snapshot invariant (load-bearing)
`eomPutFile_` trashes-and-recreates (new file id). So **finalize = snapshot**:
`finalizeEomReport(monthLabel)` copies `report.json` → **`published.json`** (a
separate file) and stores that id in `published_json_file_id`, flipping `status`
to `published`. A later re-generation (incl. test-stage runs) overwrites
`report.json` and reverts `status` to `generated` via `eomIndexUpsert_` (which
writes only the generation columns) but **never touches** the published_* columns —
so what the invoice team sees changes only on a deliberate re-finalize.

### Discard (unpublished only)
`discardEomReport(monthLabel)` removes a report generated in error (e.g. run on
the 1st, before the picker defaulted to the previous month there). Under the
script lock it re-locates the month's index row, **refuses** if `status` is
`published`, `published_json_file_id` is set, or the folder holds a
`published.json`; otherwise it renames the month folder (`… EOM Reports
(discarded <ts>)` — so a later generation of that month can't find the trashed
folder by name) and trashes it (spreadsheet, PDFs, report.json; 30-day Drive
trash), then deletes the index row LAST. The folder is found as `report.json`'s
parent and trashed **only if its name is `<month_label> EOM Reports`** — never the
shared reports folder; on a mismatch or Drive error the row is still removed and
the result carries a `warning`. The in-app Reports card shows **Discard** only on
unpublished rows. The standalone viewer reads only published rows, so a discard
never changes what it shows.

### Viewers
- **Shared renderer** `EomReportRenderer.html` — pure `eomrRenderReport(group, meta,
  opts)` (`eomr*`, self-contained esc/money + `eomrMergeGroup_`): per org (merged
  default) or per contact (`opts.splitContacts`), each dealer a COLLAPSED-BY-DEFAULT
  `<details>` card (summary row = dealer name + orders/duplicates/total chips;
  expanding reveals the product summary + deals, each deal its own collapsed
  `<details>`; 15px left-side carets, hover affordance; per-dealer **Expand all /
  Collapse all** pill buttons in the Deals header). Expanded content indents
  treeview-style (card body 34px, deal meta 32px, product lines 56px) so deal
  headers read as dividers. The month is shown by the host's title, not per card. The deal title is PLAIN TEXT — the Pipedrive link is a **"Go to
  deal"** button in the expanded meta row (`Owner: … · Created: … · N duplicates
  [· Contact: …]`), rendered only when `meta.dealBaseUrl` is set. CSS is **design
  tokens with hex fallbacks** (`var(--text, #1a2733)` …) so the report follows the
  host theme in-app AND in the themed standalone viewer, yet still renders with no
  tokens defined. **Byte-copied** into `eom-viewer/` (keep identical — verify with
  `cmp`).
- **In-app** (`ViewEndOfMonth.html`, `eomv*`): a **Reports** card lists index rows
  with **View** (`getEomReportJson` → the report.json STRING → `JSON.parse` →
  `eomrRenderReport`), **Finalize & publish**, and (unpublished rows only)
  **Discard** (`discardEomReport`, above). The viewer bar has a live
  **Split by contact** toggle (re-renders from the stored payload, initialized from
  `meta.splitContacts`); opening a report adds `.eom-wide` to the wrap
  (`--measure-data`) and `eomShowPanels` restores the 760px form cap. The generate
  card has the matching default-off **split** checkbox (5th `generateEomReport`
  arg). Handlers pass a row **index**, not the label (inline-handler apostrophe
  trap). Reports card shows even when Pipedrive is disconnected (`getEomBootstrap`
  returns `reports` in both branches).
- **Standalone `eom-viewer/`** — a SEPARATE Apps Script web app (own `.clasp.json`,
  excluded from the main push via `.claspignore`; flat namespace). Deployed
  **`executeAs: USER_DEPLOYING` + `access: DOMAIN`** so the invoice team bookmarks one
  `/exec` URL with zero file access. **Security boundary:** public surface is EXACTLY
  FOUR functions — `doGet` / `getViewerBootstrap` / `getReportJson` /
  `getCurrentReport` (execute-as-owner ⇒ any domain user can call any public fn
  with the owner's authority); the archive endpoints serve **published rows +
  display fields only** (never file ids or URLs), and `getCurrentReport` is
  read-only GETs that never return the token; optional `EOM_VIEWER_ALLOWED` email
  allowlist. Connects by the `SF_EOM_REPORTS` id only.
  **Theming:** `Viewer.html` carries a **deliberate, palette-only copy** of the
  SharedUtils token blocks (light/dark/midnight/encarta/sage/slate/gruvbox —
  structural themes + axes dropped; re-sync BY HAND, NOT checksum-guarded) plus a
  trimmed `Theme` object + the App.html picker. Persistence is **localStorage**
  (`eomViewerTheme`, pre-paint head script) — deliberately NOT
  `saveThemePreference`, so the 3-function public surface is untouched. Each month
  view has its own **Split by contact** toggle.
  **Deploy (since 2026-10-21 — DEV twin):** two projects, resolved by scriptId through
  the viewer's own `ENV_IDS` (PROD → `SF_EOM_REPORTS`, DEV "DEV_SF EOM Report Viewer"
  → `DEV_SF_EOM_REPORTS_INDEX`; unregistered id throws). `eom-viewer/.clasp.json` is
  the DEV twin (default push), `eom-viewer/.clasp.prod.json` the PROD viewer
  (reached ONLY via **`scripts/promote-eom-viewer.ps1`**, Nick-run, promote.ps1
  gates; `eom-viewer/.claspignore` keeps it out of pushes). DEV: `clasp push` from
  inside `eom-viewer/`, then bump "Dev EOM Viewer Deploy"; PROD: the promote
  script pushes and bumps the invoice team's pinned `/exec` deployment (same id =
  same URL; never "New deployment"). Off prod the viewer runs the **same in-process Pipedrive fake** as
  the main app (`eom-viewer/PdFake.gs`, a harness-guarded byte-copy of the root
  file): `cvSecrets_` returns a fake settings object (no token in any dev project),
  `cvGetJson_` → `cvFakeJson_` → `pdFakeFetch_`, deal products →
  `pdFakeEomProducts_`, probe skipped — zero API traffic. Ids:
  `docs/dev-environment.md`.
  **`clasp push` alone NEVER updates the served `/exec` app** — a new version must
  be deployed to the existing deployment id (`clasp version` + `clasp deploy -i
  <deployment id> -V <n>`); and a push from the repo ROOT silently does nothing to
  the viewer (`.claspignore` excludes it) — always push from inside `eom-viewer/`.

### Standalone viewer "Current — EOM Merge" section (live pull)
A sidebar entry above the archive that pulls stage **44** (`CURRENT_STAGE_ID` in
`eom-viewer/Code.gs`) straight from Pipedrive on click and renders it exactly like
an archived month — so the invoice team can spot deals parked in *EOM Merge*
mid-month that should be billed immediately. Nothing is written anywhere (no Drive
file, no index row) — rendered and thrown away.
- **`getCurrentReport()`** (the 4th public fn): probes `/users/me` first so a
  rejected token is distinguishable from an empty stage (the `cv*` fetch layer
  never throws), and the probe's own try/catch splits a **missing OAuth grant**
  ("script not authorized for external requests — run getCurrentReport once in
  the editor") from a genuine credential rejection. An empty pull echoes the
  actual stage NAME (id 44 might stop being EOM Merge). Returns the same
  `{group, meta}` JSON string shape as report.json (`meta.current: true`).
- **Config:** `PD_API_TOKEN` + `PD_COMPANY_DOMAIN` in the VIEWER project's Script
  Properties (same values as the main app's; secrets never in repo/sheet). The
  section auto-hides until both are set (`getViewerBootstrap` returns a boolean
  `current` flag only — never the token). First `UrlFetchApp` use adds the
  external-request scope ⇒ the OWNER must re-authorize once (run any function in
  the editor) — until then failures masquerade as credential errors.
- **Pipeline-mirror invariant:** the viewer's row/group pipeline is a VERBATIM
  copy of main `Code.gs` Section 33 (`eomCleanHtml_` / `eomGroupForReport_` /
  `EOM_COLUMNS`; `cvBuildRows_` = `eomBuildRows_` with two documented deviations —
  dupKey as a parameter, pipeline/stage names blanked to save two API calls). The
  fetch layer (`cvGetJson_`/`cvListAllV1_`/`cvFetchProductsForDeals_`) mirrors the
  main app's Pipedrive helpers. **If Section 33 changes, re-sync these copies.**

Temporary `eomPdfSpike` (editor-run sample PDF) is retained until PDF layout
fine-tuning is done; `eomFillProbe` was removed once the fill mechanism was settled.

---

## Spreadsheet ID Quick Reference

| Name | ID |
|---|---|
| SF_SYSTEM_MASTER | `1G_wrlXVmcUDJ37xr3bDwDHUGUy9ULIbNufq_Xk9xVes` |
| SF_DEALER_CONFIG | `1csQdjcNey_mgcVqY99GOJ2PNCGRTyoZTbaUyJ3IZkJ8` |
| SF_UNIVERSAL_TEMPLATE | `14Nk1FL-dfffIoWh9o8Q_EFCNlMXN3jUnlzzZ750QVTc` |
| SF_VIN_LOGS | `12Xf6dyZXWXp4JwbytGo6lRUShwuGeN0yS3zhbco4-Lk` |
| Global Output Folder | `1iRDDlqgQPn9R67AEIUJcF8JmyiOyn8DI` |
| V2 Project Folder | `1fL4btBpCVao9gxp2P-RnxiuAi4OXj38_` |
