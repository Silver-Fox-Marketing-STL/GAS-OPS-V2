# Changelog

All notable changes to **GAS ShortCut OPS** (SilverFox Marketing's Vehicle Graphic Production System) are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Entries are grouped under **Added**, **Changed**, **Fixed**, and **Removed**.
Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `refactor:`, `chore:`).

---

## [Unreleased]

### Added
- **Lot Scanner: the CPO List now shows every location in the current data, not
  only active dealers**, so a lot can be worked before its dealer is set up in
  OPS (first case: Land Rover St. Louis, which has no DEALERS row). New
  `getCpoExtraLocations()` adds the other locations when the tab opens, and
  `getCpoList` accepts a `loc:<feed location>` key. Capture still lists active
  dealers only.

- **Lot Scanner: CPO List tab - which cars on this lot are CPOs?** For dealers
  whose CPO graphics are generic, so nothing on the graphic names the car. Pick
  a dealer: its CPOs show grouped by model (collapsed, with counts, sticky group
  headers), each group sorted by the last two VIN characters, with year, color,
  trim, stock and full VIN per car. A find box answers the opposite question:
  type the last digits of a car's VIN and see the CPO or "Not on the CPO list".
  Server: `getCpoList(dealerKey)` (read-only) + pure `buildCpoGroups_`; it throws
  on a missing dealer, location or inventory instead of returning an empty list
  (unlike `getDealerVinMap`), and CPO-EL / OFFLOT cars carry a tag. The header
  shows the last import time (master `META` A1:B1), flagged at 3+ days old. The
  tab has its own dealer picker and never touches an open order. At 760px and
  wider the tab bar now stays visible (Capture = Capture + Drafts, CPO List).
  Harness: new `lot scanner cpo list` suite loads `lot-scan/Code.gs` in its own
  vm context.

- **No-print list: mark a vehicle "never print" so CAO stops pre-filling it.**
  For cars the feed can't flag (e.g. a motorcycle seen only on review). Run
  Order table: a ⊘ button beside each in-inventory row's ✕ asks for an
  optional reason (new shared `appPrompt`), calls `addNoPrintVin`, then drops
  the row from the order (only after the save succeeds). `getCaoVins` removes
  listed VINs after the filtering rules (`splitNoPrint_`) and reports them as
  filter reason `no_print` ("Marked no-print") in the summary's Filtered-out
  popover. VIN Logs view (dealer mode): a collapsible **No-print list** panel
  shows VIN / reason / date with ✕ to remove (`getNoPrintList`,
  `removeNoPrintVin`). Storage: new long-format tab `NO_PRINT` in
  SF_DEALER_CONFIG (`dealer_key | vin | reason | added_at | added_by`), created
  on first add; not in SF_VIN_LOGS, whose every tab is read as a dealer log.
  Only CAO skips it — a VIN typed by hand is still produced, but the Inventory
  Match table now flags it: a red row with **⊘ NEVER PRINT (reason)** in the
  Status cell and an "N NEVER PRINT" count (`rvNoPrintFlag`; warning only).
  RUN_LOG, VIN logs, billing and Pipedrive are untouched. The CAO read fails open (an unreadable list
  never breaks CAO).

- **End of Month: Discard an unpublished report.** The Reports card shows a
  **Discard** button on every unpublished (Generated) month. After a confirm,
  `discardEomReport(monthLabel)` renames and trashes that month's Drive folder
  (spreadsheet, PDFs, `report.json`; restorable from the Drive trash for 30 days)
  and deletes its SF_EOM_REPORTS index row last. A published month is refused
  (status, `published_json_file_id`, or a `published.json` in the folder), and
  the folder is trashed only when its name is `<month_label> EOM Reports`.
  Born from a November report run on Dec 1 that took the "December 2026" label.

- **Alt QR (`@QRALT`): a second, different QR per car from a new `ALTURL`
  column.** The default import schema gains an appended column, key `alturl`,
  label `Alt Link 1` = the feed's real header (SCHEMA tab row + SCRAPERDATA
  header, set by hand per environment — the label must match the feed;
  code finds it by key via `getSchemaIndex_`, never by index). A schema that
  lists the new `@QRALT` field code gets, per car, `<prefix>_QR_Code_<n>_ALT.PNG`
  beside its unchanged `<prefix>_QR_Code_<n>.PNG` — both share the car's
  ORDERMATCH slot number, and both paths sit on the car's own CSV row. Flow:
  `runDealer` writes each alt-QR row's ALTURL straight into LINKBUILDER col D
  (a value; no ORDERMATCH column and no raw-URL field code), col E builds the
  UTM-tagged alt link with the same formula builder as col B, a second
  parallel QR round makes the `_ALT` PNGs, and `writeQRPaths_` writes their
  paths into ORDERMATCH col AB (`@QRALT` = 28; AA is the overlay-only
  NEWCPOYEARMAKE).
  Alt files join `qrFileIds`, so Abandon and failed-run cleanup trash them.
  **Blocks the run** when a vehicle whose type's schema lists `@QRALT` has no
  usable ALTURL (blank or not http): `pasteVinsAndRun` checks before any write
  (reusing `collectMissingFeatures_`), `runDealer` re-checks the matched rows.
  `@QR2` is unchanged (same file as `@QR`). Dealers without `@QRALT` skip all
  alt work. `@QRALT` is in the QR gate and the CSV-uppercase skip list.
  **Per-link UTM:** each product-map type gains an optional `utm_alt` — the alt
  QR's own `utm_medium` (LINKBUILDER col E builds from it; blank = untagged alt
  link, never a copy of `utm`). Dealer Rules → Pipedrive shows an "Alt QR UTM"
  input under the UTM input only for types whose schema lists `@QRALT`
  (`getRulesEditorBootstrap` now returns `altQrSchemas`); the value is saved
  only while the schema prints the alt QR.
- **VIN Inbox: click-to-zoom on photos.** In the open photo panel, a click on the
  photo shows it at full size (at least 2× the fit size, so small photos still
  enlarge), centred on the clicked spot; a second click fits it again. While
  zoomed, drag (mouse) or scroll/swipe pans inside the panel, which stays capped
  at 70vh so the VIN input beside it stays in view. A press that moves more than
  5px counts as a drag, not a click. Client-only (`ViewVinInbox.html`:
  `.vi-zoom` box + `viZoom*_` handlers delegated on `#viBody`); no server change —
  `getVinPhotoDataUrl` already sends the full-resolution file (Lot Scanner saves
  up to 3000px). A re-render resets a zoomed photo to fit.
- **Run Order: URL liveness check (dead-VDP detection).** Scrapers run once each
  morning, so a vehicle can be pulled from the dealer's website before the order
  prints — SCRAPERDATA has no signal for this, so CAO pre-fill and pasted VIN
  lists could include a vehicle whose QR/URL is already dead. A new "🔗 Check
  URLs" button on the Run view (fires automatically after CAO pre-fill, or
  on-demand for whatever VINs are in the table) calls `checkVehicleUrls(items)`
  with the VIN/URL pairs the client already holds (no sheet re-read) and gets
  back a three-state `{VIN: 'gone'|'alive'|'unknown'}` map. Rows classified
  `gone` render amber (`row-warn`, "· ⚠ URL GONE"), the footer adds "n URL
  gone", and a "Remove URL Gone (n)" button strips those lines via the
  existing dedupe-rewrite helper — **flag-only**: nothing is removed
  automatically and a run is never blocked. The check is fail-safe: any
  ambiguous response (bot-wall 4xx, 5xx, a lone VIN mention on a 200) classifies
  as `unknown`, never `gone`; only a 404/410, a redirect off the vehicle's
  path (a dead VDP bounced to a listing page), or a 200 body with 0 mentions of
  the VIN counts as `gone`. Same-path redirects (http→https, trailing slash,
  www) are followed exactly once. Fetches run in batches of 25 via
  `UrlFetchApp.fetchAll` (`{muteHttpExceptions:true, followRedirects:false}`,
  per-URL fallback if the batch call itself throws), capped at 200 VINs per
  check; `checkVehicleUrls` never throws. New pure classifier
  `classifyVdpResponse_` + harness suite "vdp liveness classifier" (9 tests).
  **Second check** (`vdpRecheckVerdict_`, pure): every first-pass `gone` is
  re-fetched from its original URL with redirects followed to the end. A live
  car whose page moved to a new address still shows its VIN on the final page
  → `alive`; only a second clear `gone` keeps the flag, and anything ambiguous
  (failed fetch, bot wall, one VIN mention) withdraws it to `unknown`. Only
  flagged cars get the extra fetch. The site-change guard runs after it.
  **Site-change guard** (`vdpSiteChangeGuard_`, pure): when more than half of
  the definite answers (≥ 6 gone + alive) come back `gone`, the likely cause is
  the dealer's website (redesign, new URL scheme, VIN rendered by JavaScript),
  not sold cars — every `gone` is withdrawn to `unknown` and the Run view says
  so, so one click on Remove can't strip a good order. `checkVehicleUrls`
  therefore returns `{statuses, siteChange, goneCount, answered}`. A
  protocol-relative `Location` (`//host/path`) is read with its own host (it
  was misread as an off-path redirect → false `gone`). "Remove URL Gone (n)"
  sits beside "Remove Duplicates" on the Inventory match label row.
  Calibrated against all 34 active dealers (256-URL probe, 2026-09-03): every
  dealer that answers classifies correctly on both sides; Joe Machens Toyota
  (Cloudflare) and Mazda of Columbia (Akamai) block Apps Script outright and
  always report as unchecked.
- **Run Order's uncommitted-runs warning now checks for shared cars** (2026-11-13,
  `feat/pending-overlap`; debt C19). Before a run, the warning used to fire whenever the
  dealer had any finalized-but-uncommitted run. Now it asks the run ledger which of
  THIS order's VINs are already in such a run (`ledgerPendingOverlap` →
  `rlPendingOverlap_`: same dealer, blank col W, not a test run, case-insensitive) and
  warns only on a real overlap. The popup names each run (deal, run time, split group)
  with its shared cars. Pending runs with no shared cars keep only the amber "N pending"
  tag. Still fails open: if the check can't be read, the run is never blocked.
  Harness 237/237.
- **Run ledger, step 4 of 4: every RUN_LOG reader goes through the codec** (2026-11-13,
  `feat/run-ledger-step4`). Steps 1–3 are on PROD (promoted 2026-11-13).
  - `getRunsForDealer` (the VIN Logs list) moved into `RunLedger.gs` (`rlListRuns_` /
    `rlRunsView_`) and builds its rows from decoded run records.
  - `readRunLog_` now returns decoded records (`ledgerLiveRuns_`, minus test runs), and
    the Home HUD, dealer summary and print schedule read named fields (`totalProduced`,
    `billing.totalDupes`, `status`…) instead of row indexes. `pendingRunCount_` reads the
    same records; `pushRunToPipedrive` reads its row via the store (`readRun`).
  - `getLatestOrderId` reads the VIN log through the store; `latestOrderIdFrom_` uses
    `VL_COL`.
  - New read-only store method `findVinLogRowsByRunRef`: one TextFinder over the tab (or
    the whole SF_VIN_LOGS file in All-Dealers mode), then one read per tab with hits.
  - Harness 234/234 (new suite "run ledger readers", 12 tests).
- **Run ledger, step 3 of 4: finalize + the Pipedrive deal-ID write** (2026-11-13,
  `feat/run-ledger`). The ledger now owns every RUN_LOG write. After this step,
  `RunLedger.gs` is the only code that appends a run row, sets col D or sets col W.
  - **Finalize is idempotent.** `finalizeRun` (Test, and the inner step of New Deal /
    Existing) writes its row through `ledgerFinalizeRun_` under the ledger lock.
    - A retry for the same output doc and billing group returns the existing row
      (`reused: true`) instead of appending a duplicate.
    - ORDER_STATS and ORDER_TYPE_STATS rows (now `writeRunStats_`) are written only when
      the row is new.
    - A retry under a different deal ID is refused ("Delete that row on the VIN Logs
      page to finalize it again").
    - A deleted row doesn't block finalizing again.
  - **New Deal gets a second anchor.** If the `pd_new_<doc|group>` token cache is gone
    but the run log already holds the row with a numeric deal ID, `finalizeRunNewDeal`
    adopts that deal instead of creating a second one. Product attach was already
    skip-if-present.
  - **Col D through the ledger.** `pushRunToPipedrive` writes the deal ID via
    `ledgerSetDealId_`, which re-checks under the lock that the row is still that run
    (dealer, output doc and group).
    - The write is re-attempted on every pass, so a retry whose ID came from the push
      state still records it.
    - Refused, checked before any deal is created or linked: repointing a run that
      already holds a real (numeric) deal to a different one, and changing the deal ID
      of a committed run (its VIN-log batch is filed under that ID).
    - `pushRunToPipedrive` reads its row through the codec (`rlDecodeRow_`), not raw
      indices.
  - Server-only wrappers `ledgerFinalizeRun_`, `ledgerSetDealId_` and
    `ledgerFinalizedRunFor_`: the trailing `_` keeps them off `google.script.run`.
  - Harness: new suite `run ledger finalize` (19), including `pushRunToPipedrive` with
    Pipedrive stubbed. 222/222. Mutation-checked: 8 deliberate breaks, all caught.
- **Run ledger, step 2 of 4: guarded commit / rollback / delete / manual entry**
  (2026-11-12, `feat/run-ledger`). These now live in `RunLedger.gs` and run inside one
  script lock: `ledgerCommitRuns(refs)`, `ledgerRollbackRun(ref)`, `ledgerDeleteRun(ref)`
  and `ledgerManualEntry(dealerKey, orderId, vins)`.
  - **Views send only a run reference.** VIN Logs sends a fingerprint
    `{rowIndex, dealerKey, timestamp, dealId}`. Run Order's Add to VIN Log sends
    `{dealerKey, outputDocId, note}`. The server reads the VINs, deal id and order date
    from the RUN_LOG row. A row that no longer matches its fingerprint is refused with
    "reload and try again".
  - **SF_VIN_LOGS col E `run_ref`** is written on every new batch: the run time, plus
    `|<GROUP>` on split halves, or `manual` for manual entries. The header is added the
    first time a tab is written; the Add Dealer wizard now creates new tabs with all 5
    headers (`VL_HEADERS`).
  - Double commit is a no-op. Committing the same run twice in one call commits it once.
    A half-finished commit (batch written but status not) only finishes the status.
  - **Removed** from `Code.gs` (no longer callable): `commitRunToVINLog`, `commitLatestRun`,
    `commitRunRows`, `rollbackRunFromVINLog`, `getCommittedAt`, `deleteRun` and
    `manualCommitToVINLog`. VIN Logs and Run Order switched to the ledger endpoints in the
    same change. The harness checks that every `ledger*` call in those two views names an
    existing function, and that none of the old names remain.
  - Harness: new suite `run ledger operations` (26), run against the strict fake store.
    Total 203/203. The screenshot harness mocks are renamed to the new endpoints.
- **Run ledger, step 1 of 4: codec + store seam** (2026-11-12, `feat/run-ledger`). New
  `RunLedger.gs` will become the one owner of RUN_LOG rows and SF_VIN_LOGS batches
  (closes debt C20 once steps 2–3 land). This step adds only the foundation; no live path
  calls it yet, so app behavior is unchanged.
  - **Codec (pure):** `RL_COL` / `RL_WIDTH` (RUN_LOG A–W) and `VL_COL` / `VL_WIDTH` /
    `VL_HEADERS` (VIN log A–E; E = new `run_ref`, written starting in step 2).
    `rlDecodeRow_` / `rlEncodeRecord_` round-trip the exact `writeRunLog_` layout.
    Status vocabulary `RL_STATUS` (blank W = pending), `rlIsTestDealId_` (exact `test`,
    any case), `rlSplitGroup_`, `rlParseVinsCsv_`, run fingerprint
    (`rlFingerprintMatches_`: dealer + run time + deal id), and `rlRunRef_` (run time,
    `|<GROUP>` on billing-split halves).
  - **Store seam:** `rlSheetStore_()` is the real adapter (RUN_LOG via
    `getActiveSpreadsheet`, VIN logs via `getVinLogsSS_`, a 10 s `LockService` script lock,
    `flush()` before release, cols A–B written as `@` text, the `run_ref` header added
    lazily, rows deleted in contiguous blocks bottom-up). Every write refuses to run
    outside `withLock`. `test/ledger-fake-store.js` is the strict in-memory adapter.
  - **Harness:** loads `RunLedger.gs` and gains a UTC-only `Utilities.formatDate` stub.
    New suites `run ledger codec` (13) and `run ledger store seam` (6, including an
    interface-parity check between the real and fake adapters). 177/177.
  - **`GLOSSARY.md`** (new: the domain terms) and
    **`docs/adr/0001-run-identity-and-vin-log-batches.md`** (new: why runs are identified
    by row + fingerprint and VIN-log batches are tagged by run).
- **`scripts/promote-eom-viewer.ps1`** (2026-10-21) — guarded, Nick-run PROD deploy for the
  standalone viewer, modeled on `promote-lot-scan.ps1` plus the Node harness gate (the
  harness now guards the viewer directly). Gates: main / clean tree / synced with
  origin / green harness / typed `PROMOTE`. Swaps `eom-viewer/.clasp.prod.json` in,
  `clasp push -f`, bumps the invoice team's existing `/exec` deployment to a new version
  (same URL), and delete-then-restores `.clasp.json` to the DEV twin. The ONLY path to
  the prod viewer; `clasp push` from inside `eom-viewer/` always targets DEV.
  **PROD viewer promoted the same day → deployment @15 (`promote eom-viewer 1ddc69a`)**;
  Nick confirmed the live Current (EOM Merge) pull renders correctly — the first live
  API v2 reads of the migration (deals by stage, deal products, orgs/persons/users,
  products, variations, stages) are verified against real Pipedrive. The main app was
  promoted the same day (`/exec` @103 = `promote e8eb8f7`).
- **`eom-viewer/` DEV twin** (2026-10-21). A second standalone Apps Script project,
  "DEV_SF EOM Report Viewer", so the viewer can be pushed and exercised without touching
  the invoice team's production `/exec`. `eom-viewer/.clasp.json` now targets the DEV
  twin (default push); the PROD viewer moved to `eom-viewer/.clasp.prod.json` (Nick-only,
  excluded from pushes by a new `eom-viewer/.claspignore`). `eom-viewer/Code.gs` gained
  the same scriptId-keyed `ENV_IDS` resolver as the main app and lot-scan: PROD reads
  `SF_EOM_REPORTS`, DEV reads `DEV_SF_EOM_REPORTS_INDEX`, an unregistered scriptId throws
  at load; the page title carries a " (DEV)" suffix off prod. Off prod the viewer runs
  the **same in-process Pipedrive fake as the main app**: `eom-viewer/PdFake.gs` is a
  byte-copy of the root `PdFake.gs` (harness-guarded together with
  `EomReportRenderer.html`), `cvSecrets_` returns a fake settings object (no
  `PD_API_TOKEN` in any dev project), `cvGetJson_` routes to `cvFakeJson_` →
  `pdFakeFetch_`, deal products to `pdFakeEomProducts_`, and the credential probe is
  skipped — the Current section renders the canned FAKE deals with zero API traffic.
  New harness suite `standalone eom-viewer` (byte-copies, ENV resolver, the fake path
  under a throwing `UrlFetchApp` stub, prod passthrough) — the viewer runs in its own
  vm context because its helper names collide with `Code.gs`. DEV deployment "Dev EOM
  Viewer Deploy" @1 = the API v2 migration below, @2 = the fake. Ids + runbook:
  `docs/dev-environment.md`.

### Changed
- **End of Month: the Report month picker defaults to the previous month on
  the 1st–10th** (`eomFillMonths`); from the 11th on it defaults to the current
  month as before. The server fallback (`eomCurrentMonthLabel_`, used only when
  no label is sent) is unchanged — the view always sends one.
- **Pipedrive integration moved off the out-of-support API v1 endpoints** (branch
  `feat/pipedrive-api-v2`, October 9, 2026; merged to `main` `4b1cd35` and **promoted to
  PROD October 21, 2026 — `/exec` @103 = `promote e8eb8f7`**; live acceptance checklist
  items 1, 2 and 4 pending Nick's first real pushes). Pipedrive's changelog post
  "Deprecated API v1 endpoints become out of support" (effective **August 1, 2026**,
  no further migration period guaranteed) covers every v1 deals / organizations /
  persons / products / pipelines / stages / search endpoint. This system used
  fourteen of them. All now hit `/api/v2`:
  - **Fetch layer.** `pdFetch_` defaults to the **v2** base; `version:'v1'` is passed
    explicitly only for the endpoints that have no v2 twin and are NOT on the
    deprecation list — `/dealFields`, `/productFields`, `/organizationFields`
    (`pdListAllV1_`), `/users`, `/users/me`, and `/files` (billing CSV attach).
    New helpers `pdListByIdsV2_` (batched `?ids=` lookups, 100 per call) and
    `pdRelId_` (a relation id from either API shape).
  - **Deal push.** `POST /deals` (create), `GET /deals/{id}` (link check +
    if_empty read), **`PATCH /deals/{id}`** (was PUT), `GET/POST /deals/{id}/products`,
    **`PATCH /deals/{id}/products/{attachmentId}`** (was PUT). Custom deal fields
    now travel **under `custom_fields`** in v2 value shapes — `pdSetDealField_`
    writes monetary as `{value, currency}` (the v1 `<key>_currency` companion is
    gone), enum as the option id, **set as an array of ids** (a single stored id
    is widened); `pdDealPatchBody_` files 40-char hash keys under `custom_fields`
    and leaves standard keys top-level; `pdFlattenDealFields_` merges a v2 deal's
    `custom_fields` into one flat map for the if_empty read and returns **null when
    the object is missing** so the fail-safe (unreadable → never clobber) still
    holds. Copy rules read v2 org values (set = array → mapped per element via
    `option_map`, unmapped ids dropped).
  - **Catalog / orgs.** `pdListProducts_` is v2 for both branches (the unscoped
    branch was v1; `is_linkable` is now the only inactive flag). `/organizations`
    list and `/organizations/search` are v2 (same `items[].item` shape).
  - **End of Month.** `eomListDeals_` → v2 `/deals` with a **server-side
    `pipeline_id` filter** (full billing) and **no `status`** for the stage scope
    (v2 has no `all_not_deleted`; omitting status means exactly that); the
    Duplicates field is requested explicitly via `custom_fields=`
    (`eomDealsListPath_`). Deal products come from v2 (`pdEomFetchProductsForDeals_`),
    which **no longer embeds the catalog `product`** (`include_product_data` is
    gone) and returns relation fields as **plain ids** — so a new
    `eomBuildContext_` resolves, once per report in batched reads, org + person
    names (v2 `?ids=`), owner names (v1 `/users`), product code/description/tax
    (v2 `/products?ids=`) and variation names (only for products that appear with a
    variation); `eomBuildRows_(deal, products, ctx)` consumes it and still tolerates
    the old v1 shapes (archived re-generation safety net). `product_last_edited`
    reads `update_time` (v2) with a `last_edit` fallback; deal/product timestamps
    are now RFC 3339 (the renderer's `substring(0,10)` date still works). Stage list
    + pipeline/stage name lookups are v2. Both the live pull and the generator share
    `eomFetchProductsAndContext_`.
  - **Home HUD.** `getEomOrgCountsCached_` reads the plain v2 `org_id` (cache key
    bumped to `eom_org_counts_v2` so a cached v1-shaped map is never read) — this
    also closes the open "eomOrders org_id shape" live check.
  - **DEV fake (`PdFake.gs`).** Fixtures are v2-shaped: plain relation ids,
    `custom_fields` object (PATCH merges it), RFC 3339 times, `?ids=` filters on
    `/organizations` `/persons` `/products`, a v1 `/users` route, deal-product rows
    without an embedded `product` (name snapshot + `update_time`).
  - **Standalone `eom-viewer/`** (separate Apps Script project — needs its own
    `clasp push` from inside `eom-viewer/` + a new deployment version): mirrored
    migration — `cvListAllV2_` / `cvListByIdsV2_` / `cvBuildContext_`, v2 deals
    list + stage echo + deal products, `cvBuildRows_(deal, products, ctx)`.
  - **Harness.** New suite `pipedrive api v2` (10 tests) pins the v2 write shapes,
    the if_empty read of a v2 deal, the deals-list paths, the EOM row builder with
    a context (v2 and legacy shapes), and the fake's v2 fixtures.
  - **Not verifiable in DEV** (the fake never hits the API): a live PROD push
    (New Deal + Existing) and one EOM "Current" pull are the acceptance test —
    see the Bridge doc's "API v2 migration" note for the exact checklist.
- **Docs-only housekeeping after the October 1, 2026 project audit** (branch
  `chore/cleanup-2026-10`; no Apps Script source touched). Release `[1.1]` cut
  below. Removed the stale `HANDOFF.md` (July crew-handbooks handoff, long merged),
  `docs/ponytail-audit.md` (June cut-list), `docs/targeting_rules_migration.md`
  (one-time June migration — archived in the brain) and the shipped
  scanner-batch-note superpowers spec/plan. `.gitignore`'s Obsidian `2026-*.md`
  rule is now root-anchored (`/2026-*.md`) — unanchored it had silently ignored
  seven real spec/plan docs under `docs/superpowers/`. Bridge doc header dates,
  the dead V3 doc reference and the verified-gone `VINLogMigration.gs` /
  `FolderSetup.gs` / `test-write-access.txt` housekeeping lines fixed; Development
  Plan's June branch snapshot replaced with the current deploy model + a pointer
  to the brain backlog; `CLAUDE.md` line count refreshed.

### Fixed
- **Run: a car with no link can no longer shift later cars' QR codes or
  Features text onto the wrong row.** `buildLinks_` used to drop blank links
  and `generateQRCodesParallel_`/`writeQRPaths_` then numbered files and paths
  1..N down the rows, so one car without a URL gave every later car the next
  car's QR (and the last car none). Links are now SLOT-ALIGNED (one entry per
  ORDERMATCH row, `''` = no link): each PNG is named for its own row and a
  blank row gets a blank path. Row-addressed writers (`writeFeatures_`, the new
  ALTURL/QR writers) now index by `readOrderMatchSlots_` (every spill row in
  sheet order) instead of `readOrderMatchResults_`, which drops blank-YEAR rows.
- **QR links: a type with no UTM no longer gets an empty UTM tag.** The link
  formula always appended `?utm_source=SilverFox&utm_medium=` + the type's
  UTM, so a product-map type with a blank UTM (allowed since the product map
  became the per-type config) got `…&utm_medium=` with nothing after it. Now a
  blank UTM gives the plain URL (`utmTaggedExpr_`, used by the single- and
  multi-rule builders, main and alt links). Types with a UTM produce the exact
  same formula as before. In PROD this touched only Bommarito Toyota (New,
  SCP) — active, no runs in RUN_LOG yet.
- **Import: the file card's column count used a fixed 21** ("x/21 columns
  matched"), wrong since the schema grew to 24; it now uses the live SCHEMA
  column count (`ViewImport.html`).
- **App-wide: a lost server request no longer freezes a screen** (2026-11-16,
  `fix/timed-server-calls`). A `google.script.run` request lost before it reaches the
  server (e.g. an expired Google sign-in) fires neither handler, so the 2026-11-16
  audit found screens that stayed busy for good. New `AppCall.run(fnName, args, opts)`
  in `SharedUtils.html` wraps the call with a timer: no answer in time → the view's
  own failure path runs with `err.lost = true` and a plain "probably lost, try again"
  message. `READ_MS` = 90 s for reads (a retry is always safe); `WRITE_MS` = 6.5 min
  for writes (past the 6-min execution cap, so a retry can't overlap a live call). A
  late answer is dropped unless `lateOk`. Now timed: the `getAppBootstrap` load
  (`AppData._loading` no longer sticks; `lateOk`), Run `pasteVinsAndRun` (the progress
  poll and AppBusy 'run' stop on timeout), Run + VIN Logs `pushRunToPipedrive` and
  `ledgerCommitRuns`, VIN Logs `ledgerManualEntry` (the one non-idempotent write — its
  lost message says to check the list first), both Import `importScraperData` calls
  (AppBusy 'import' clears), and the VIN Inbox load/refresh (`viRefreshing`),
  discard/VIN save/batch discard (`viWritesInFlight`) and each `runInboxOcr` chunk.
  Client-only; the finalize card keeps its own 3-min watchdog. New harness suite
  "timed server calls" (8 tests: timer, late answers, `lateOk`, unknown fn, and a
  guard that each audited spot goes through `AppCall`).
- **Run view: finalize watchdog shortened to 3 min, with a server in-flight guard**
  (2026-11-16, `fix/finalize-watchdog-3min`). 6.5 min was too long to wait — a normal
  finalize answers in 1–2 min. 3 min is under the server's 6-min execution cap, so a
  retry can now meet a call that is still running; two concurrent finalizes of one run
  could both attach products. `finalizeRunNewDeal` / `finalizeRunExisting` now run
  through `pdWithFinalizeGuard_`: one finalize per run (`outputDocId|group`) at a time,
  marked in the script cache (`pd_fin_<token>`, 420 s TTL) under a short script lock. A
  retry that meets a live call gets `stage:'busy'` ("an earlier click is still working —
  wait a minute") and the card stays pending. Bodies moved to `finalizeRunNewDealCore_` /
  `finalizeRunExistingCore_`. New harness suite "finalize in-flight guard" (6 tests).
- **Run view: a lost finalize request no longer locks the card forever** (2026-11-16,
  `fix/finalize-watchdog`). A Columbia Honda "Create deal & Finalize" click sent its
  `google.script.run` call, but it never reached the server (no execution logged; the
  Google session needed a re-sign-in), so neither handler fired and the card stayed
  greyed out with no message. `finalizeCard` now starts a watchdog
  (`RV_FINALIZE_WATCHDOG_MS` = 6.5 min, just past the server's 6-min execution cap):
  if no answer has come back, the card returns to pending with a "request was probably
  lost — try again" message and the button re-enables. Waiting past the cap means no
  live execution can still be creating a deal, so a retry cannot race one into a
  duplicate; the retry itself is already idempotent (the `pd_new_` token cache + run-log
  anchor). Each click carries an attempt number — a late answer from a superseded attempt
  is ignored, while a late answer before any retry is still accepted.
- **VIN Inbox: three small fixes** (2026-11-13, `fix/vin-inbox-small`; backlog item from
  2026-07-09).
  - **OCR error mid-run now resyncs the cards.** When a "Run OCR" chunk failed (an error
    result or a timeout), the view only showed a toast; rows that earlier chunks had
    already read stayed on screen as "queued". Both error paths now run `viRefresh()`.
  - **The 1000-row list cap no longer hides the newest work or the real queued count.**
    `getVinSubmissions` scanned oldest-first and stopped at 1000, so past the cap it
    dropped the NEWEST submissions, and the "Run OCR (N queued)" count (counted from the
    capped list) under-reported what `runInboxOcr` would process. It now scans
    newest-first (the returned order is still oldest-first), and returns `queuedTotal`
    (whole sheet, same submitted + queued test as `runInboxOcr`), `total` and `truncated`.
    The button uses `queuedTotal` (kept in step with local discards); the view says
    "Showing the newest N of M open submissions" when the cap bites.
  - **A timestamp stored as text now reads like the others.** The group header's
    readable date (2026-07-10) only applied when Sheets had coerced the scanner's
    timestamp to a Date; a text cell showed raw and sorted last. New `lotSubTsMs_`
    parses the scanner's `yyyy-MM-dd HH:mm:ss` text in the script time zone.
- **Luna (Windows XP) theme: AND and OR chips looked identical** (2026-11-13; debt C18).
  Luna's `--info` was the same blue as its `--accent`, so the targeting-rule editor's
  ALL (AND) and ANY (OR) chips (and info tags vs accent) were indistinguishable. Luna's
  info is now teal (`#0e7c86` / `#d4eef0`).
- **VIN Logs dealer dropdown showed the wrong name after a jump from another view**
  (2026-11-13; debt C1). `vinlogPreselectDealer` set the select's value but never synced
  the CustomSelect facade; it now calls `CustomSelect.refresh(sel)`, like
  `runPrefillFromInbox`.
- **Manual entry accepted "test" as an order number** (2026-11-13, run ledger step 4).
  Test runs never enter the VIN log, but a manual entry under `test` did, quietly
  marking real cars as already printed. `ledgerManualEntry` now refuses it (any case;
  `test2` is still allowed, matching the test-run rule).
- **Manual VIN-log entries never showed in the VIN Logs list** (2026-11-13, run ledger
  step 4). A manual entry writes VIN-log rows but no RUN_LOG row, and the list read only
  the run log, so the entry was in the log (and in "Most recent order") but invisible.
  The list now shows each manual batch tagged `run_ref = manual` as a read-only row
  (blue MANUAL badge, no delete, no commit/rollback/push), one per order + entry time,
  merged in by time; it refreshes right after Add to VIN Log. Manual entries made before
  the 2026-11-13 promote carry no tag and stay unlisted. A failed lookup leaves them out
  and never breaks the list.
- **A finalize retry could log the same run twice** (2026-11-13, run ledger step 3). A
  second `finalizeRun` for the same output doc appended a second RUN_LOG and ORDER_STATS
  row, which happens with a double click, or a server that finished after the browser
  gave up. That second row made the Run view's Add to VIN Log refuse with "has 2 rows in
  the run log". Finalize is now keyed by output doc + billing group (see Added).
- **VIN-log `run_ref` turned into a date** (2026-11-13, run ledger step 3; found in the DEV
  click-through). Sheets parsed the run-time tag in col E as a date-time. Read back, it
  depended on the VIN-log file's time zone, so a file set to another zone would have
  made rollback find nothing. Col E is now written as `@` text. The DEV rows written
  before the fix still decode correctly.
- **Rollback could remove another run's VINs** (2026-11-12, run ledger step 2). The old
  rollback looked up the *newest* `committed_at` for a deal id, so on a deal with two
  committed runs, rolling back the older one deleted the newer run's batch and marked the
  wrong row. On 2026-11-12, 7 live deals had 2+ committed runs. Rollback now matches the
  batch by deal id + `run_ref`. An untagged (pre-change) batch is rolled back only when the
  match is unambiguous: one untagged batch under the deal, and no other committed run on
  it with an untagged batch. Otherwise it is refused with a "roll it back by hand" message.
  A refused rollback also refuses Delete.
- **VIN Logs Commit trusted the browser** (2026-11-12, run ledger step 2). The button sent
  the row number, deal id, VIN list and date. The server wrote them with no lock, no
  status check, no test check and no check that the row was still that run, so two clicks
  committed twice. Rollback was likewise assembled client-side from two round trips. All of
  this is now one locked, re-verifying server call. Manual entry also writes under the lock
  and stores ids/VINs as `@` text.
- **Run errors only flashed on screen, then vanished** (2026-10-27). `runDealer`'s catch
  trashed the failed run's artifacts and then `return null` — so `pasteVinsAndRun`
  resolved normally and the Run view's SUCCESS handler fired: it stopped polling
  (clearing the stored progress error) and painted "Complete! 100%". The error was
  visible only if a 1.5s progress poll landed in the gap. The catch now rethrows after
  cleanup, so the failure handler keeps "Error: …" in the header and a red progress bar,
  and the Executions log records the run as Failed (it showed Completed). Cleanup order
  unchanged; `pasteVinsAndRun` is the only caller. Found on a Honda of Frontenac run.
- **VIN Inbox: photo thumbnails intermittently missing, with no way to open the photo**
  (2026-10-23). Cards loaded `drive.google.com/thumbnail?id=…` straight into an `<img>`.
  Inside the HtmlService iframe that request rides on the browser's Google cookies
  (third-party context, multi-account sign-in), so it works or fails per browser/session
  with no code change. On failure, `onerror` hid the image and left an empty link, so the
  photo was unreachable. Thumbnails now come server-side (`getVinPhotoThumbs`, a twin of
  lot-scan `getPhotoThumbs`: `DriveApp.getThumbnail()` + 6h ScriptCache, open batches only,
  parallel chunks). The thumbnail is a button with an always-visible camera placeholder.
  Clicking it opens the full photo in an in-card panel (`getVinPhotoDataUrl`) next to the
  VIN input, with an "Open in Drive" link. The panel survives the 15s OCR refresh.
- **Pipedrive push: "setting deal fields failed: Parameter 'user_id' is not allowed"**
  (2026-10-22, first PROD order after the API v2 promote, deal 5326). The deal-field
  picker reads the v1-only `/dealFields`, so a rule targeting the Owner system field
  stores the v1 key `user_id`; `pdDealPatchBody_` passed it top-level into the v2
  `PATCH /deals/{id}`, which renamed it `owner_id` and rejects the old name. The patch
  body now renames v1 system keys to v2 (`user_id` → `owner_id`) and coerces relation
  ids (`owner_id`/`person_id`/`org_id`/`stage_id`/`pipeline_id`) to `Number`;
  `pdFlattenDealFields_` aliases `owner_id` back to `user_id` so an `if_empty` Owner rule
  on a linked deal reads the real value instead of "empty". Saved rules are unchanged.
  The failed push is resumable — its state is `productsDone`, so a retry only re-sends
  the fields. **Promoted to PROD the same day — `/exec` @104 = `promote 6758147`**
  (all 24 files verified byte-identical to `main` by clasp pull; root `.clasp.json`
  confirmed restored to DEV); Nick re-ran the deal 5326 push and it completed.

### Removed
- **The Windows XP (`luna`) theme, from the main app and the Lot Scanner** (2026-11-13,
  `chore/remove-luna`; Nick's call). The Home HUD verification pass found its Home column
  headings invisible again (ViewHome's ID-scoped heading rule outranked App.html's
  class-only white override), and Nick chose to retire the theme rather than fix it.
  - Main app: the token block and registry entry in `SharedUtils.html`, and every
    `[data-theme="luna"]` rule in `App.html` (window chrome, taskbar, buttons, inputs,
    Home background, the Run Order VIN-column swap, the mobile tweak).
  - The inert `arrange` axis left `Theme._axes` (Luna was its only declarer; nothing
    has responded to it since 2026-07-21).
  - Lot Scanner: the token block and registry entry in `lot-scan/SharedUtils.html`.
  - A saved `luna` choice now reads as Light: `getThemePreference` in `Code.gs` (next to
    the top-rail remaps) and in `lot-scan/Code.gs`.
  - The theme menu now lists 7 themes.
- **VIN Inbox: the dead "processed" write path** (2026-11-13; debt C17). The Processed
  button went away on 2026-07-10, but `updateVinSubmissionStatus(es)` still accepted the
  status. `LOT_SUB_STATUSES` is now the settable set `draft | submitted | discarded`;
  older rows that carry `processed` stay hidden from the inbox and `sweepLotPhotos`
  still trashes their photos. The lot-scan project's own copy is untouched.
- **Field Codes: the per-view `.badge` style** (2026-11-13; debt C18). The Source column
  uses the shared `.tag` component (built-in = neutral, custom = info, overridden =
  warning). Pipedrive Settings' org "Change" link uses `--radius-sm` instead of a 3px
  literal.
- **`backfillVinLogOrderDates()`** (2026-11-13, run ledger step 4). The one-time July 2026
  editor-run repair that filled VIN-log col D from RUN_LOG; its job is done, and it was
  the last code writing SF_VIN_LOGS outside the run ledger. Recoverable from git history.

## [1.1] — 2026-09-30

Everything promoted to PROD between 1.0 (2026-06-25) and the 2026-09-30 promote
(`main` = `bd27806`, PROD deployment @102) — roughly fifteen promotes cut as one
release. Entries are reverse-chronological within each heading; older entries
keep the per-feature titled headings they were written with.

### Added
- **Compare Lists view** (Sep 30, 2026). New sidebar screen (`ViewCompare.html`)
  with two modes. **Compare two lists:** paste List A and List B (VINs and/or
  stock #s; newline/comma/tab/space separated, case-insensitive, deduped). Every
  entry is looked up FIRST (`getCompareListData`; a stock # resolves to its
  vehicle's VIN), then the lists split on the resolved VIN into **A only / In
  both / B only** — a VIN in one list matches its stock # in the other (rows
  note "(entered S100)"). **Look up list:** paste stock #s (VINs work too) →
  **Found / Not found** with each vehicle's VIN and data; Copy VINs feeds Run
  Order. Rows show year/make/model/stock/type/status/URL from current inventory
  and prior orders from the VIN log — "ALREADY PRINTED" status with the same
  prior-orders hover as Run Order, plus a Prior orders column. Sold vehicles
  show "Not in current inventory" but keep their order history. A dealer (or All
  dealers) is required.
  Dealer picker includes **All dealers (slower)** — reads all of SCRAPERDATA and
  every VIN-log tab and adds a Dealer column. **Copy VINs** and **Copy as table**
  (tab-separated, pastes into Sheets) act on the active tab. VIN-log parsing is
  now shared via `appendVinLogHistory_`; new pure `resolveCompareIds_`; both
  covered by a new `compare lists` harness suite.
- **Prior-order hover on ALREADY PRINTED rows** (Sep 30, 2026). In the Run Order
  Inventory match table, hovering the Status cell of an "ALREADY PRINTED" row
  (dotted underline, help cursor) lists every prior order the VIN or its stock #
  was logged under, newest first, with dates — the billing sheet's "Prior
  Order #s", visible before the run. `getLoggedIdentifiers` now reads VIN-log
  cols A–D and also returns `history` (identifier → `[{order, date}]`; date =
  order_date, falling back to committed_at); `identifiers` is unchanged and the
  read still fails safe to empty. Native `title` tooltip, no new JS widget.
- **EXPERIMENTAL environment — Prod / Dev / Experimental** (Sep 25, 2026). A
  second Apps Script project bound to DEV_SF_SYSTEM_MASTER, registered in
  `ENV_IDS` as `name: 'exp'` (same DEV sheet/folder ids, same Pipedrive fake),
  with its own versioned `/exec` URL so a branch experiment (first user:
  `exp/ui-playground`) can be clicked through without stomping DEV's HEAD.
  New `scripts/push-exp.ps1` (gates: not main, committed tree, target is real /
  not PROD / registered) pushes via `clasp -P .clasp.exp.json` and bumps the
  deployment as `exp <branch> <sha>`. New committed `.clasp.exp.json` (in
  `.claspignore`). The SPA / modal badge now prints the environment name
  (`(DEV)` / `(EXP)`) instead of a hardcoded `(DEV)`. Runbook:
  `docs/dev-environment.md` "EXPERIMENTAL".
- **`csv_uppercase` dealer flag — force every CSV data cell to UPPERCASE**
  (Sep 24, 2026). New optional boolean in `filtering_rules` (DEALERS col W),
  parsed by `getDealerFilterRules_` as `csvUppercase` (strict `=== true`,
  default off). `runDealer` passes it to `buildCSVSheet_` as `csvOpts.uppercase`;
  `writeGroup_` folds each cell through the new pure `csvUppercaseCell_` AFTER
  `csvCellValue_`, so Run-table edits are uppercased too. Headers are never
  touched (they must match the template's variable names); QR path codes
  (`@QR` / `@QR2`, `CSV_UPPERCASE_SKIP_CODES`) are skipped so case-sensitive
  filesystems still resolve the PNGs; non-strings pass through. Rules editor
  (`ViewRules.html`) gets an "Uppercase CSV Output" toggle in the Flags card —
  emitted only when ON so re-saving any other dealer leaves col W unchanged.
  Not a filter: it changes no vehicle selection, billing, or Pipedrive output.
  Three harness tests cover the fold, the QR skip, and the strict parse.

### Changed
- **`--logo-fill` token replaces the dark-logo selector allowlist** (Sep 25, 2026).
  `.app-brand .logo` (App.html) now paints its mask with `var(--logo-fill)`
  (default `#4a4a4d` on `:root` in SharedUtils); `dark`, `midnight`, `encarta`,
  `gruvbox-rail` and `luna` override it to `#d2d2d6` inside their own palette
  blocks. A new dark theme carries its logo color with its other tokens — no
  App.html edit, no cross-file allowlist to forget. Salvaged from the unmerged
  `theme-acid` branch (Jul 9, 2026); the rest of that branch was obsolete.
- **Dark-family themes: table headers are a surface tint instead of an
  inverted near-white bar** (Sep 23, 2026 screenshot audit). The shared
  `.table-u th` recipe now reads two new tokens, `--th-bg` / `--th-fg`. The
  base `:root` keeps the inverted bar (`var(--text)` on `var(--bg)`) so every
  light theme is pixel-identical; Dark and Gruvbox override to `--surface-2`
  + `--text-2`, Midnight HC to `--surface-3` + `--text` (full contrast).
  Encarta's own `!important` header override and Stack Cleanup's surface
  header are untouched; Import's inventory-snapshot header, which re-declares
  the canonical recipe to beat the view's own th dialect, now reads the
  tokens too so it follows the theme like every other table.

- **Native browser controls restyled to the theme** (Sep 23, 2026 screenshot
  audit — most visible as white chips in the dark themes). New shared
  `.file-pick` recipe (SharedUtils): a label wrapping a visually-hidden
  `<input type=file>`, a `.btn-secondary` span and a filename readout the
  view fills — used by Import ("Choose CSV files…" + names / count) and Data
  Sources ("Choose CSV…" + name; disabled state and reset paths honored).
  Dealer Rules: the product-table UTM inputs (which had no rule at all), the
  targeting-tree value inputs, price / seasoning / org-search / deal-field
  inputs all get explicit `var(--bg)` / `var(--text)`; the AND/OR joiner
  select drops the native arrow (`appearance: none`) for a currentColor
  chevron that tints with its state. VIN Logs' Show VINs / ✕ row buttons
  take the shared button grammar (body font, bold, `--radius-sm`).

### Fixed
- **Run Order: the match table's ✕ column and "Remove Duplicates" cap slid
  off-screen when Features / editable columns were present** (Sep 23, 2026
  screenshot audit, highest-impact finding; overflowed at 1440 AND 1920).
  The ✕ column is now pinned to the scroll box's right edge (`position:
  sticky; right: 0`, on top of the existing sticky-top header) so the wide
  table scrolls UNDER it. The pinned cells keep an opaque `var(--bg)` base
  and re-apply their row tint as a `background-image` layer — the dark
  themes' weak tints are translucent rgba and would otherwise let scrolled
  cells bleed through. A left shadow (`.rv-more-right`, toggled by
  `rvUpdateScrollCue()` on scroll / resize / render) shows only while
  columns are hidden under the pinned edge — the horizontal-scroll cue the
  audit found missing. Input columns' floor drops from 16rem to 12rem.
  The "Remove Duplicates" button moved OUT of the ✕ header cell into the
  "Inventory match" label row (right-aligned, directly above the column):
  as an in-header "cap" it auto-widened the ✕ column to its own width,
  which, once pinned, became an opaque strip hiding a whole data column at
  rest (and in Encarta, whose headers are static, the cap scrolled away
  while the ✕ cells stayed). The header-mask CSS (negative margins +
  `overflow: hidden`) went with it; the pinned column is now ✕-wide.
- **VIN Logs: the runs table was cramped in All-Dealers mode at 1440** (Sep
  23, 2026 screenshot audit): the VINs cell showed "11 …" (the Show VINs
  button ellipsized) and the SPLIT:* note badge collapsed to "S…" inside the
  nowrap timestamp cell. Column budgets rebalanced in both modes
  (per-dealer 32/20/22/18/8, all-dealers 21/24/12/21/15/7) and the billing-
  split badge (`.vl-note-badge`, was inline styles) now sits on its own line
  under the timestamp, so it never competes with the stamp for width. The
  note text is now HTML-escaped on render.
- **Smaller screenshot-audit items** (Sep 23, 2026): Home's THIS WEEK tiles
  fill their row (4-up from ~520px; the 170px tile cap orphaned "21
  DUPLICATES" on row 2 at 1440) and ALL TIME always sits 3×2; the CAO card's
  "Filtered out (n)" caret is 13px instead of an inherited 10.5px "-";
  Encarta's `.btn-secondary` sits on the face gray so its bevel shows (on
  white the light edges vanished — the buttons read flat), and its CAO
  toggle no longer becomes a full-width sunken box; Import's inventory
  snapshot cells use 9px side padding, a two-line last header and a 170px
  location column so the table fits its box at 1440; Run Order's fixed-
  height flow zone shows a dashed outline + "Inventory stats, run progress
  and finalize cards appear here" while empty (CSS-only, via `:has()` on
  the cards' inline `display: flex`) instead of a 235px blank. Not changed:
  Encarta's "1 PENDING" tag wrapping under the recent-order label — a plain
  line wrap in the wider XP font, still readable.
- **Stack Cleanup: table header was invisible in every non-Encarta theme**
  (Sep 23, 2026 screenshot audit). `#view-stack-cleanup .table-u thead th`
  overrode the shared inverted header's background to `var(--surface-2)` but
  inherited its `color: var(--bg)` — light text on a light surface. Now also
  sets `color: var(--text-2)`.
- **CSV Schemas: the add bar and edit bar rendered at the same time**
  (Sep 23, 2026 screenshot audit). `#view-csvschemas .add-bar { display:
  flex }` out-specified the UA `[hidden]` rule, so list mode showed a stray
  empty "Schema key / Add Column / Cancel / Save" bar and the editor showed
  a stray "New schema key / + Create" bar above it. Added
  `.add-bar[hidden] { display: none }`.
- **VIN Logs: the "All Dealers" runs list was empty on first visit**
  (Sep 23, 2026 screenshot audit). `initVinlogView` registered the dealer-
  select change listener AFTER `AppData.get`'s callback — which fires
  synchronously once the App's prefetch has landed and dispatches the
  initial change event — so the listener meant to populate the table wasn't
  registered in time to catch it. Registration now happens first.
- **Windows XP (Luna) theme: primary buttons looked disabled; Home headings
  were invisible on the desktop gradient** (Sep 23, 2026 screenshot audit).
  `:root[data-theme="luna"] button`'s gradient rule (specificity 0,1,1)
  out-specified `.btn-primary` (0,1,0), so "Run Dealer," "Run anyway," "+
  Add," "Save," and "Save Settings" all rendered white text on a cream
  gradient — i.e. looked disabled. The gradient now excludes `.btn-primary`,
  which gets its own XP-blue bevel instead. Home's "System Stats" / "Dealer
  Focus" headings (`.home-hud-title`) were accent-blue on the same-hue blue
  desktop background and are now white.
- **Lot Scanner: "Upload failed: HTTP 401" is now recoverable without losing
  photos** (needs a lot-scan deploy). The 401 is `google.script.run` rejecting
  the page's own sign-in credential, so the retry chip (which re-sends through
  the same dead session) could never succeed — and a home-screen web app has no
  address bar, so the installer's only escape was force-closing the app. Now:
  (1) any HTTP 401/403 from an upload, commit, or drafts fetch flips the page
  into a *session-expired* state — uploads/commits/online-retries stop, retry
  taps explain why, and a sticky red bar counts how many unsaved photos are
  confirmed backed up on the device and offers **⟳ Reload**, which navigates
  the top frame to the deployment's own URL (`getCaptureBootstrap` now returns
  `ScriptApp.getService().getUrl()`; falls back to a frame reload, then to a
  "close and reopen" instruction). The existing localStorage/IndexedDB restore
  then re-enters the photos. (2) IndexedDB writes are acknowledged per photo
  (`item.persisted` set on transaction commit, not on the call), and a startup
  write→read→delete probe paints **Photo backup: ON/OFF** in the header — the
  silent try/catch degradation was invisible in the field. (3) **Unsent photos
  on this phone**: every cached blob now carries `dealerKey`/`dealerName`, and
  the idle screen (all widths) lists cached batches that aren't the open order
  with Resume (re-enters shooting on that batchId; blobs upload like fresh
  shots) and Discard (one IDB transaction). Covers localStorage-lost-but-IDB-
  intact, and "finish WITHOUT them" now PARKS the failed blobs instead of
  deleting them. Cache TTL 7→14 days. Handbook updated. Follow-ups from the
  first field test: the stats tiles now describe the WHOLE order — Photos/Saved
  fold in rows already committed to a resumed/restored batch (`vpPriorSaved`,
  from the drafts payload, minus this session's own commits so a mid-session
  drafts refresh can't double-count) with an "includes N saved earlier" line;
  and a permanent **⟳** header button reloads through the same path as the
  banner, confirming first if any photo isn't yet backed up on the device.
  Second field-test finding: the cache stored the camera's `File` object, and
  on iOS a capture is a temp file — Safari kept a REFERENCE, so after a reload
  the record came back unreadable (decode failed → HEIC-converter fallback →
  "heic convert failed"). The record now stores an `ArrayBuffer` read at pick
  time (`vpReadBytes`; serialized by value), rebuilt into a Blob on restore;
  legacy `blob` records are still read best-effort, and an empty cached copy
  is reported ("came back EMPTY — re-shoot") instead of being fed to the
  decoder. A temporary restart-survival marker + sandbox frame tag in the
  header answered the storage question (below) and was removed before merge.
  Field-test verdict: sandbox-frame storage IS session-scoped on the iOS
  home-screen app (force-close wipes it; in-app reload keeps it), so the
  reload path is the recovery and force-close is the one thing to avoid. A
  **"Safe to close"** line under the stats tiles now says so in real time:
  green "All saved — safe to close", amber "Keep the app open — N still
  uploading", red "Don't close — N failed (tap retry ↻ / Reload)".

### Added
- **Full-app screenshot harness**
  (`.claude/skills/ui-screenshot-repro/full-app/`, born from the Sep 23, 2026
  UI audit above). Renders the real `App.html` + every view fragment with
  `google.script.run` replaced by a fixture-backed mock, drives 40 scripted
  scenarios (`harness.js`), and screenshots every theme × scenario
  combination via puppeteer-core (`shoot.js`) — the tool that caught the
  four fixes above. See the directory's README for usage.
- **Lot Scan PWA experiment** (`lot-scan-pwa-experiment/`, static, served by
  GitHub Pages from `main`; excluded from `clasp push`). Throwaway field test
  answering two questions before any scanner rebuild: does a page on our own
  origin keep storage across an iOS force-close when installed to the home
  screen (the Apps Script sandbox frame does not), and how well does LIVE VIN
  reading work on a lot — ZXing barcode + Tesseract.js OCR run together on a
  framed strip of the viewfinder, a read accepted only when the check digit
  passes and (with a pasted inventory list) matches the list. Logs method,
  time-to-lock and a thumbnail per lock; CSV export. `.nojekyll` at the repo
  root keeps Pages from Jekyll-processing the repo's markdown.
- **Run Order: pending-commit warning.** Clicking Run Dealer also re-reads the
  dealer's finalized-but-uncommitted VIN-log run count (`getLatestOrderId` ->
  `pendingCount`, the same call behind the amber tag, which it refreshes). If
  any exist, a themed confirm explains those VINs aren't in the log yet so the
  order can't be checked against them, and offers Run anyway. Order of asks:
  stale import -> pending commits -> discard un-finalized results. Fail-open.
- **Themed confirm dialog (`appConfirm`).** Every `window.confirm()` in the
  app (23 call sites incl. Classic across the Run, VIN Log, VIN Inbox, Rules, Norm, Field
  Codes, CSV Schemas, Data Sources, End of Month, Pipedrive Settings,
  Utilities views and the shell's close guard) is replaced by one shared
  native `<dialog>` in SharedUtils, styled with the design tokens so it follows
  light/dark themes. `appConfirm(message, {title, okLabel, cancelLabel, tone})`
  returns a Promise<boolean>; Escape and a backdrop click cancel; destructive
  asks (`tone:'danger'`) focus Cancel by default. Callers continue in `.then()`.
  The Run view's dealer-change guard keeps a SYNCHRONOUS fast path (nothing
  pending) because `runPrefillFromInbox` / `rvResumeDraft` dispatch the change
  event and rely on it having run; programmatic switches go through
  `rvSwitchDealer_`, which asks first and then dispatches with the guard marked
  answered. The stale-import warning below uses the same dialog.
- **Run Order: stale-import warning.** Clicking Run Dealer now reads the
  last scraper-import timestamp (META tab via `getAppHomeStatus`) fresh on
  every click; if the import date isn't today, a confirm names the stale
  date/time and asks "Run anyway?" (Cancel aborts, OK proceeds). Reuses the
  Home view's `homeDateIsToday_` parser (shared JS scope; Classic skips the
  check). A failed timestamp read never blocks a run (fail-open).
- **VIN Log: delete button per run.** The Order Runs table gets a trailing
  ✕ column. Clicking it (after a confirm) soft-deletes the run —
  `deleteRun` writes `deleted` to RUN_LOG col W (`vin_log_status`), a fourth
  value alongside blank/pending, `committed`, `rolled_back`. A committed run
  has its VIN-log rows removed first via the existing rollback path. Rows are
  never physically deleted: that would shift other users' cached `rowIndex`
  (Commit would stamp the wrong run), drop the numeric col-D Pipedrive dup
  guard, and skew RUN_LOG-derived stats. `getRunsForDealer` and `readRunLog_`
  skip deleted rows, so the table, the pending-count tag, and Home stats all
  ignore them; reversible by clearing the cell. Row identity (dealer, deal ID,
  timestamp) is re-verified server-side before any write.
- **Run Order: pending-commit indicator.** Next to "Most recent order in log"
  the Run view now shows an amber `N pending` tag when the selected dealer has
  finalized RUN_LOG rows not yet committed or rolled back in the VIN log (test
  runs excluded). `getLatestOrderId` returns `pendingCount` alongside
  `latestOrderId` (via `pendingRunCount_` → `getRunsForDealer`); the tag
  refreshes on dealer change, after a non-test Finalize, and after Add to VIN
  Log. Hidden at zero.
- **Lot Scanner: offline resilience — an open order survives a page reload or
  connection loss** (field incident: Honda of Frontenac 2026-08-21 — an
  installer's order vanished mid-shooting; the phone's browser reloaded the
  page and the in-memory queue, including photos that had never managed to
  upload, was destroyed. `capture=` photos never reach the camera roll, so
  un-uploaded photos were unrecoverable). The order context
  (dealer/batch/note) now persists in `localStorage` and auto-resumes on the
  next load; every picked photo's raw blob is cached in IndexedDB the moment
  it's selected and deleted only when its sheet row is confirmed committed
  ('saved'), so a crash mid-pipeline re-enqueues the cached blobs on resume
  (this also makes a manual draft "Add more photos" recover photos stranded by
  a crash); failed items auto-retry on the browser `online` event. Storage
  calls are try/catch'd — a phone that blocks storage degrades to the old
  memory-only behavior. Stale cached photos (>7 days) are swept on load.
- **Stack Cleanup view** (sidebar → Stack Cleanup): per dealer, lists vehicles
  present in BOTH the VIN log and the current imported data — i.e. leftover
  graphics that are still valid. Sorted by the last 2 VIN characters (stack
  order) with those digits highlighted; rows show VIN / Stock / Year Make
  Model. Any graphic in the physical stack NOT on the list is sold and gets
  pulled. Server side fails LOUD on every read (`getStackCleanupList` throws
  on missing config/log tab/empty inventory) — a silently-empty list would
  read as "pull every graphic". Pure intersect+sort logic
  (`buildStackCleanupRows_`) covered by a new harness suite.
- **Add Dealer wizard** (System Settings → Add Dealer): guided 3-panel flow that
  provisions a new dealer end-to-end — DEALERS config row (created
  `active=FALSE` with the baseline filtering rules), next free ORDERS column
  (allocated max+1, header = dealer name, `@` format), SF_VIN_LOGS tab with
  headers, and a QR Drive folder created under the same parent as existing
  dealers' folders (never at Drive root). Every write is an idempotent
  ensure-step inside one script lock, so `createDealer` doubles as the repair
  action ("Create Missing Pieces"); an orphan VIN-log tab is reused with its
  history intact. Panel 3 is a live setup checklist (`getDealerChecklist` —
  sheet reads only) mirroring the run pipeline's real gates, incl.
  `validateProductMapForRun_` over the dealer's allowed types and the
  exact-match scraper-location probe; Pipedrive org + product map items jump
  straight into Dealer Rules with the inactive dealer injected into its
  dropdown (`rulesOpenDealer`). "Activate Dealer" re-runs the checklist
  server-side before flipping DEALERS col L. Inactive dealers appear as a
  resume strip on panel 1.
- **Import review flags unconfigured scraper locations**: `importScraperData`
  now returns `unconfiguredLocations` (live locations with no DEALERS row —
  fail-soft, never fails an import), rendered as a warning banner in the
  review panel with a per-location "Add dealer →" button that opens the wizard
  prefilled with the location and a suggested dealer key.
- **Install cost: '(not set)' mapping for an empty Program Install Cost org
  field.** The Install Cost options grid (Dealer Rules → Pipedrive settings)
  now includes a synthetic "(not set / field empty)" row (options key `''`):
  when a deal push reads an org whose Program Install Cost field is EMPTY,
  `pdApplyInstallCost_` applies that row's variation/percent — so an unset
  field can still add the Install line (e.g. $0 Included) instead of silently
  skipping it (MB of Chesterfield, Aug 2026). Leaving the row blank keeps the
  old skip behavior. Percent semantics unchanged (`percent` empty → $0).

### Fixed
- **VIN Log: "most recent order" no longer moves when an old run is committed
  late.** `commitRunToVINLog` accepts the run timestamp as `order_date` (col D)
  but the Order Runs commit button never passed it, so every commit fell back
  to `committed_at` — committing a stale Pending run made it the latest order.
  The client now sends `run.timestamp`. `backfillVinLogOrderDates` (script
  editor, run once) also re-stamps rows whose order_date equals committed_at
  from the earliest RUN_LOG run for that deal; manual entries have no RUN_LOG
  row and are left alone.
- **Lot Scanner / VIN Inbox: stale-row-number writes and deletes on the shared
  SF_LOT_SUBMISSIONS sheet.** The July `runInboxOcr` fix (re-verify the row ID
  before each write) never reached the other row-addressed mutators; orphan
  VIN-only row fragments in the prod sheet prove the class has fired. Now
  covered: the scanner's `discardSubmission`/`discardBatch` take the script
  lock and locate-and-delete inside it (two overlapping unlocked discards
  could shift rows under each other — the seconds-long per-photo Drive trash
  between snapshot and delete was the race window — and erase the wrong
  rows, i.e. someone's open draft; Drive trash now runs by fileId after the
  lock); the office's `updateVinSubmissionStatuses` bulk loop and
  `updateVinSubmissionStatus` re-verify/re-locate each row by ID immediately
  before writing, so office status stamps can't land on shifted rows while a
  scanner delete is in flight. Scanner discard/delete failures (e.g. lock
  busy) now toast instead of failing silently.
- **Add Dealer wizard: active dealers can reach the checklist / "Create
  Missing Pieces" again.** The resume strip lists only inactive dealers and the
  duplicate-key validation hard-blocked ("That key already exists — pick
  another"), so once a dealer was activated there was no wizard door back to
  its checklist or repair action. The duplicate-key hint is now a link that
  opens that dealer's setup checklist (panel 3) directly.
- **Add Dealer wizard: run outputs now land in the dealer's own folder.** The
  wizard created `<container>/<Dealer Name>/QR Codes` but only recorded the QR
  folder id (DEALERS col D) — never the dealer folder id in col E
  (`output_folder_id`), which is what `runDealer` routes the output spreadsheet
  and exported CSVs by. Blank col E → outputs fell back to the container root
  (MB of Chesterfield, Aug 2026). `createDealer` step 4 now ALWAYS ensures the
  dealer folder and writes its id to col E when blank (a resolvable col-E id —
  i.e. a manual edit — still wins), even when the QR folder already exists; so
  re-running "Create Missing Pieces" is the repair for already-created dealers.
- **Install line no longer silently dropped when the org read fails.**
  `pdApplyInstallCost_` treated an unreadable org (transient API error / rate
  limit — `pdFetch_` never throws) the same as "field not set" and returned
  silent success, so the push reported done with no Install line and no hint.
  An unreadable org now fails the push at the `install` stage as retryable,
  matching the products/fields stages. Required for the '(not set)' mapping
  too: a failed read must never be mistaken for an empty field and billed $0.
- **Add Dealer wizard: QR folder no longer created inside another dealer's
  folder.** The original parent derivation walked up from an existing dealer's
  `qr_folder_id` — but each QR folder's parent is that dealer's OWN folder, so
  the wizard offered e.g. "MERCEDES_BENZ_OF_CHESTERFIELD in Audi Rancho Mirage"
  (caught by Nick in the panel-2 preview post-promote). Folder creation is now
  anchored on the env-bound `OUTPUT_FOLDER_ID` and mirrors the real structure:
  find-or-create `<Dealer Name>` in the output folder, then "QR Codes" inside
  it (col-D short-circuit and col-E dealer-folder reuse kept for repair). The
  preview shows both folder rows; `ndQrParentFolder_` is gone.
  (seen live on Mini of St. Louis / Spirit Lexus): a `FEATURES:<header>:edit`
  CSV_SCHEMAS cell qualified for BOTH column systems — the dedicated Features
  input (`featuresTypesForDealer_` matches the code, ignores the edit flag)
  and a dynamic edit column (`editableCodesForDealer_` matched the edit flag,
  ignored the code) — producing two features fields per row. The second field
  was half-wired: its text bypassed the `collectMissingFeatures_` run gate yet
  silently overrode the CSV value at write time. `editableCodesForDealer_` now
  skips `FEATURES` outright; the dedicated column is unaffected, other `edit`
  columns (MODELTRIM etc.) unchanged. The CSV Schemas editor now also refuses
  to SAVE an Editable flag on FEATURES (`buildCsvSchemaCells_` throws), so
  config and engine can't disagree — existing flagged cells stay inert until
  cleaned up. Harness: new "features edit-flag exclusion" suite, 125/125.
- **Lot Scanner: desktop HEIC conversion handles new-iPhone photos** (needs a
  lot-scan deploy). Batch gallery uploads of HEIC shot on recent iPhones failed
  with `heic convert failed: ERR_LIBHEIF format not supported` — `heic2any@0.0.4`
  bundles a libheif frozen in 2021 that can't decode the 10-bit HDR HEIF newer
  iPhones shoot by default. Swapped the lazy-loaded CDN converter to
  `heic-to@1.5.2` (libheif 1.22.2, actively tracked upstream); same load-on-first-
  failure pattern, same call site, phones unaffected (iOS Safari decodes HEIC
  natively and never downloads the library).
- **Lot Scanner: upload failures now say WHY** (needs a lot-scan deploy). Born
  from a field incident: one crew member's uploads failed 100% while everyone
  else worked, and the phone showed only red "retry ↻" chips with no reason.
  Three visibility fixes, no behavior change: (1) `saveBlobToDrive_` returns the
  real Drive exception message instead of swallowing it — the client toast now
  reads e.g. "Upload failed: Could not save photo: Access denied…" (one toast
  per 5-wide burst, not five); (2) tapping a failed chip toasts the item's last
  error before retrying; (3) the capture header shows "Signed in as <email>"
  (`getCaptureBootstrap` now returns `getActiveEmail_()`) so a wrong-identity
  Safari multi-account session is visible at a glance. Root cause of the
  incident itself: the user had authorized the app with the Drive scope
  UNCHECKED on Google's granular consent screen (see LEARNINGS) — fixed by
  revoking the app at myaccount.google.com/connections and re-consenting.

### Changed
- **Billing sheet/CSV: "PRODUCED VINS" → "PRODUCED GRAPHICS"**: the section now
  lists each produced vehicle as `Year Model - Stock - VIN` (e.g.
  `2017 Escape - P17376 - 1FMCU9J95HUA47141`) instead of a bare VIN list.
  Flows into the Pipedrive billing CSV attachment unchanged (it exports the
  BILLING tab as-is); no reader parses this section, so totals are unaffected.
- **VIN Inbox discards are optimistic**: cards/batches vanish immediately
  (no full reload between deletes); server failure resyncs via reload.
  Single-card discard now routes through the bulk endpoint.
- **VIN Inbox OCR progress is live**: cards update after each Run OCR chunk,
  and a 15s background poll (only while the view is visible AND queued photos
  exist, and never in a hidden browser tab) picks up OCR run from other
  sessions. Refreshes keep loaded inventory maps and open batches, and skip
  while typing a VIN, in Select mode, or while an optimistic discard/VIN-save
  write hasn't answered yet (otherwise a refresh that starts after the local
  removal but before the sheet write commits resurrects the cards).
- **Dealer dropdowns sort alphabetically** (by dealer name) instead of DEALERS
  sheet order. Sorted server-side in the list builders so every consumer gets
  it: `getActiveDealersForUI` (App bootstrap — Run Order, VIN Log, Home,
  Import/Data Sources), `getRulesEditorBootstrap` (Dealer Rules), and the Lot
  Scanner's `getActiveDealersForScanner_` (needs its own lot-scan deploy).
- Run Order inventory-match table: unmatched VINs now read
  "⚠ Not In Dealer Inventory" (was "⚠ not in this dealer").

### Added
- **VIN Inbox Select mode**: checkboxes on photo cards and batch headers
  (batch box selects its cards), cross-batch "Discard selected (N)" bulk
  discard — one `updateVinSubmissionStatuses` call. Client-only.
- **Scanner batch note**: field crew can type an optional "Note to office"
  (500-char cap) on the Lot Scanner capture screen; it's stamped into the
  existing `notes` column on every row of the batch at Finish
  (`sendDraftBatch` note param / new `setBatchNote` for finish-without-send),
  pre-fills on Resume, shows read-only on the draft card, and displays on the
  VIN Inbox batch header (reader already returned `notes` — display-only
  main-app change). No schema change.
- **CSV Schemas settings page** (`ViewCsvSchemas.html`): edit/create CSV_SCHEMAS
  rows through a structured editor — field-code dropdown (effective FIELD_CODES
  registry), optional header override, `edit[N]` editable flag, reorder, used-by
  dealer counts from PIPEDRIVE product maps. Untouched columns are written back
  as their original raw cell strings (byte-identical no-op saves). Server:
  `getCsvSchemasEditorData` / `saveCsvSchema` + pure `serializeSchemaCell_`,
  `schemaCellToEditor_`, `buildCsvSchemaCells_` (harness round-trip suite).

### Fixed
- "Most recent order in log" now picks by ORDER DATE, not id heuristics. The
  VIN log gains an `order_date` column (col D, append-only widening): commits
  stamp the run's own RUN_LOG timestamp (an old run committed late keeps its
  old date), manual entries stamp now. `latestOrderIdFrom_` returns the id
  with the latest order_date (numeric-id tiebreak; the old numeric-max logic
  survives only as the fallback for logs with no dated rows). Fixes legacy
  previous-system order ids — one digit longer, so numerically bigger than
  every new Pipedrive deal id — permanently winning the "most recent" banner
  under the highest-numeric-id rule. One-time `backfillVinLogOrderDates()`
  (run from the script editor) fills col D from RUN_LOG history + writes the
  header on every tab; legacy ids have no RUN_LOG row and stay blank/excluded.
  Harness 113/113.
- "Most recent order in log" (Run Order + VIN Log Updater) now reports the
  HIGHEST numeric ORDER_ID in the dealer's VIN log, not the physically last
  row. Commits append at commit time, not run order, so committing an older
  run after a newer one (MB Creve Coeur: 4183/4193 committed after 4244/4245)
  put an old id on the bottom row and the banner reported it as "most recent".
  New pure `latestOrderIdFrom_` (falls back to last non-blank for logs with no
  numeric ids); `getLatestOrderId` unchanged otherwise. Harness 96/96.
- Finalize cards no longer scroll internally / clip at the bottom: the Run
  page's fixed-height flow zone (the "ONE height knob", `.rv-flow`) went
  190px → 235px, sized to a fully-finalized card (radios + deal input +
  Logged ✓ + Linked lines) plus the button row. The zone had been outgrown
  by the finalize card's post-link status lines. Remove Duplicates reworked
  into a header "cap" that lives INSIDE the last header cell, over the ✕
  column — the column auto-widens to fit it, so it can never cover a data
  column header (its floating-overlay predecessor sat on top of "Link"), and
  it scrolls with the table; the container's rounded-corner clip rounds its
  top corner. It fills the header row's full height flush top-to-bottom
  (XP-Start-button style — display:block kills the inline line-box gap, its
  padding defines the row height). Per-row ✕ buttons right-align under it —
  that column is now the dedicated right-edge control gutter.
- WILL BE FILTERED reasons are compact: a targeting rule shows just the
  fields it tests joined by its operator ("type AND price" — new pure
  `ruleFieldsSummary_`, carried via an additive `rule` ref on the engine's
  rejected entries), other reasons show a short label ("no price"). The full
  `describeRule_` text was overflowing the Status column. Harness 93/93.
- The "Remove Duplicates (N)" button no longer takes a row of its own above the
  Inventory match table — that extra height pushed the finalize decision box
  into a scroll, cutting off its bottom. It now overlays the top-right of the
  table's sticky header (new `.rv-table-wrap` positioning anchor; the button
  stays pinned over the header while the table scrolls). Behavior unchanged —
  same id, same show/hide and click wiring.
- Abandoning a run now also trashes its exported `.csv` files (step 14b), not
  just the output doc and QR PNGs — a stale CSV from an abandoned order could
  otherwise be confused with the replacement run's files. Same exact-ID idiom
  as `qrFileIds`: `exportCsvTabsToFolder_` returns the created Drive file IDs,
  the run carries them as `csvFileIds` on each pendingRuns entry, and
  `abandonRun` (plus the inline failed-run cleanup) batch-trashes them — never
  a name scan, which could hit a same-day sibling run's identically-named
  files. Pending entries from before this change simply skip the CSV step.
- Split-schema runs no longer leave the universal template's blank `CSV` tab in
  the output doc — split dealers write only `CSV_<SCHEMA>` tabs, so the unused
  blank tab survived and step 14b exported it as an empty `.csv` file into the
  dealer's output folder. `buildCSVSheet_` now deletes the `CSV` tab when it is
  still completely empty after all partitions are written (a written CSV tab
  always has at least a header row, so single-schema dealers are unaffected).

### Added
- `ui-screenshot-repro` project skill (`.claude/skills/`) — builds a standalone
  HTML repro from the real SharedUtils + view-fragment CSS and screenshots it
  in headless Chrome at multiple widths, so UI iteration is verified against
  pixels before any deploy. Includes the reusable `build-repro.js` and the
  PowerShell/Chrome gotcha table. Mandated in CLAUDE.md after one failed
  attempt at matching a described design (the dedupe-button saga: 4 blind
  deploys, root-caused by the first screenshot). Skill instructions verified
  by a cold-context agent run; its ambiguity findings folded back in.
- Run Order match table now flags vehicles the run's filtering rules would
  remove: an amber `row-warn` row with "⚠ WILL BE FILTERED (reason)" in the
  status cell, plus an "N will be filtered" count in the match line. Previously
  a pasted VIN that was in inventory but hit a rule (e.g. `exclude_order`)
  showed as a normal found row and silently vanished from the final order —
  confusing anyone who didn't know the rules. Flags clear live when **Bypass
  filtering rules** is checked (the intended decision loop). Server:
  `getDealerVinData` returns a `filtered` map built by new pure helper
  `buildFilteredVinMap_` (the SAME `applyFilteringRules_` engine and `'run'`
  phase as runDealer step 8.5, so the flag can't drift from run behavior;
  fail-safe `{}`). One new `.row-warn` tone in SharedUtils next to `row-dup`.
  Harness: 92/92 (mirror + fail-safe tests).
- Crew handbooks (`docs/crew/`) — first end-user documentation: role-based job
  aids for the production crew in task-recipe format, quoting on-screen labels
  verbatim. `field-crew-handbook.md` (Lot Scanner), `office-operator-handbook.md`
  (scraper import — modes, conflicts, health check — Home/print schedule, the
  four order-origination paths — CAO, VIN Inbox, combined, manual — run,
  finalize decision box, output files, VIN log, drafts, troubleshooting),
  plus a `README.md` maintenance contract (crew-visible flow changes
  update the matching recipe in the same PR; published to Drive for the crew).
  Per-dealer routine table filled in (CAO / lot scan / combo per dealer) and all
  12 screenshots captured and embedded (`docs/crew/screenshots/`). Run recipe
  updated for the amber WILL-BE-FILTERED flag (new step-2 bullet + Bypass note +
  troubleshooting row) and the Remove Duplicates button's new spot on the table
  header; `build-docs-pdf.js` now resolves relative image links against the
  source `.md`'s folder (the handbooks are the first image-bearing docs — they
  previously rendered with broken screenshots from the tmp dir).
- Order Drafts: in-progress Run Order work (typed VINs, per-row FEATURES text,
  editable-column edits, bypass checkbox) is saved per user as a draft — auto
  on dealer switch and nav-away, 15 s after typing, or via a **Save draft**
  button — so an accidental dealer switch or page reload can no longer lose
  typing. One draft per (user, dealer), last-write-wins, stored as one JSON row
  in a new `DRAFTS` tab of SF_SYSTEM_MASTER (`user_email | dealer_key |
  payload_json | updated_at`, epochMs — no Dates cross `google.script.run`).
  A Drafts strip above the Run body lists each draft (dealer, VIN/features
  counts, age) with **Resume** (re-selects the dealer through the normal change
  flow, then re-seeds the saved state — `runPrefillFromInbox` idiom) and delete;
  a successful run deletes its dealer's draft. Home HUD shows an "📝 N drafts"
  chip (piggybacked on `getHomeHud`, non-fatal). Server: `saveRunDraft` /
  `getMyRunDrafts` / `deleteRunDraft` — all fail quiet (a draft hiccup can
  never break a run, a switch, or the HUD), upserts race-guarded by ScriptLock
  + a client single-flight whose retries carry their pre-wipe snapshot. New
  `VIEW_LEFT` registry in the App shell (nav-away hook beside
  `VIEW_INITS`/`VIEW_SHOWN`). Harness: 90/90 (`summarizeRunDraft_`).

### Removed
- Home "Workflows" launcher cards (and their section label) — redundant with the
  sidebar/Start nav and taking vertical space from the HUD. The Encarta/Luna
  card overrides and the `data-arrange="desktop"` icon-grid rules went with
  them (the `arrange` theme axis itself stays); the Home grid is now
  `status → hud`.

### Changed
- VIN Inbox: VIN correction is live — the card's validity/inventory tags, vehicle
  line, warning border, and the batch "N valid" chip update as you type (ViewRun's
  preload idiom: one `getDealerVinData` call per dealer in the inbox, then pure-local
  lookups against a client twin of `isValidVin_`). Blur/Enter persists the correction
  via the existing `updateVinSubmissionStatus` with no full-inbox reload; the
  **Re-check** button is gone. Card de-clutter: the header VIN (redundant with the
  input) and the per-card email · timestamp (the batch-level stamp stays) are removed.

### Added
- Run Order dupe guard: the Inventory match table highlights rows whose VIN
  (or stock number — same identifier logic as the billing dupe flags) already
  appears in the dealer's VIN log (`row-dup` danger tone, "· ALREADY PRINTED"
  status suffix, count in the match line), every row gets a ✕ button that
  removes that vehicle from the order, and a "Remove Duplicates (N)" button
  in the table header clears all flagged rows at once. Server:
  `getLoggedIdentifiers(dealerKey)` (reads VIN-log col B, fails safe to empty —
  a log hiccup never degrades the Run screen), fetched in parallel with the
  dealer inventory. Order edits only touch the VIN textarea; the
  VIN-logs-never-written-automatically invariant is untouched.
- Targeting-rule operators `starts_with` / `not_starts_with` (case-insensitive
  prefix, any-value OR, same empty-value fail-safe as `contains`) in
  `conditionMatches_` + the Rules editor operator dropdown. First use case:
  Weber Chevy drops stock numbers starting with "W"
  (`stock starts_with ["W"]` → `drop_on_import`). Harness: 88/88.
- Today's Print Schedule band on the Home HUD: each dealer's PRIMARY Pipedrive
  org carries a "Print Schedule" multi-select field of weekday options; the band
  (full-width above the System Stats / Dealer Focus columns) shows the active
  dealers scheduled today (America/Chicago) as a grid of small surface-2 cards
  (stat-tile idiom) — dealer name over a Run Order shortcut (jumps to the Run
  view dealer-preselected via the existing `runPrefillFromInbox(key, [])`
  handoff) and a clickable "N in inbox" tag when `submitted` scanner rows are
  waiting. The `.home-hud` grid went explicit `1fr 1fr` (mobile: one column via
  `data-viewport`) — the old `auto-fit minmax(440px)` collapsed wrongly once a
  full-width `1 / -1` band spanned it (a spanned track never collapses, so a
  wide monitor held 4+ tracks open and squeezed System Stats into one narrow
  column). Printed-vs-pending: the band shows only dealers NOT yet run today
  ("All scheduled orders printed ✓" when done); the System Stats **Today**
  group becomes per-dealer printed cards — every dealer with a RUN_LOG run
  today (scheduled ones get a success left edge + "✓ Scheduled" tag,
  unscheduled runs appear too), each showing runs · VINs · dupes with the
  inbox tag carried over; aggregate totals move into the "Today" sub-label.
  `getPrintSchedule` returns `{upNext, ranToday, totals}` (RUN_LOG-derived, so
  ranToday/totals survive a Pipedrive outage); the old aggregate tiles remain
  the fallback when the schedule is unconfigured (`renderHomeToday_` arbitrates
  between the two responses, so arrival order never matters). Server: `getPrintSchedule(refresh)` — field key auto-discovered by
  name once then persisted in PIPEDRIVE_SETTINGS (`print_schedule_field_key`,
  stable-key invariant), ONE batched v2 `/organizations?custom_fields=` list
  (never per-org GETs), org→days cached 6h in ScriptCache
  (`pd_print_schedule_v1`, day-agnostic so midnight needs no invalidation; the
  HUD Refresh button bypasses), inbox counts always live. Fails quiet at every
  layer — Pipedrive down renders one muted line, unconfigured hides the band;
  Home never breaks. PdFake serves a fake Print Schedule set field (org 501 =
  all seven days) so the band renders in dev with zero API traffic.

### Changed
- Billing artifact on the Pipedrive deal is now a CSV of the live BILLING /
  BILLING_<group> tab (byte-identical to File > Download > CSV), replacing the
  formatted billing PDF. Same best-effort/idempotent attach: date-free filename
  `Billing - <Dealer>[ (<group>)].csv`, GET /files dup check
  (`pdDealHasBillingFile_`), `billingCsvPending` + re-push retry
  (`attachBillingCsvToDeal_` → `exportSheetCsv_` → `pdAttachFileToDeal_`). The
  persisted push-state key `billingPdfDone` keeps its legacy name (state compat;
  now means "billing CSV attached").

### Added
- Run step 14b: every CSV* tab (`CSV`, `CSV_<TYPE>`, `CSV_<TYPE>_<group>`)
  auto-exports as a real `.csv` file into the dealer's output folder
  (`<output doc name> - <TAB>.csv`) — one batched `UrlFetchApp.fetchAll`
  (`exportCsvTabsToFolder_`/`exportSheetsCsvBatch_`; tab-name gate
  `isCsvTabName_`, filename `csvExportFileName_`), non-fatal — the manual
  File > Download step, automated (tabs remain in the doc as fallback).

### Removed
- Billing-PDF machinery (`buildBillingPdfTab_`, `readBillingForPdf_`,
  `generateBillingPdf_`, `exportSheetPdf_`, `billingPdfFilename_`,
  `billingVinGrid_`, `BILLING_PDF_TMP_TAB`) — ~370 lines net; git history keeps it.

### Added
- `FEATURES` field code → ORDERMATCH col W (23), the first user-typed CSV column: when the selected dealer's product map resolves any schema listing `FEATURES`, the Run Order inventory-match table gains a per-row text input (only on rows whose type needs it; values keyed by VIN in `rvFeatures` so re-renders never lose typed text — one delegated `input` listener on the persistent tbody, no inline handlers). The map travels `runSelected` → `pasteVinsAndRun` → `runDealer` step 9c (`writeFeatures_`: one batched col-W write, VIN-aligned to the QUERY spill) and out through `buildCSVSheet_` like any field code. Required per-row when the schema demands it: client blocks Run listing the missing VINs, and `pasteVinsAndRun` re-validates authoritatively (`collectMissingFeatures_`) BEFORE the ORDERS write / template copy — a validation failure creates zero artifacts. Manual-editor runs omit the map (col W blank; type directly in the sheet). New pure helpers `schemaCodesHaveFeatures_`/`schemaCodesHaveQR_`/`featuresTypesForDealer_`/`collectMissingFeatures_`/`runNeedsQR_` + 11-assertion `features + qr-skip` harness suite (fake config SS now also serves a synthetic CSV_SCHEMAS grid). For the no-QR order-form dealers (Spirit Lexus, Bommarito West County, Weber, Mini of St. Louis). (Originally landed on col V — a live-template audit found the undocumented `PRICE_MAINLINE` ARRAYFORMULA already occupying V/22 via the FIELD_CODES `ordermatch_col` overlay in BOTH environments; FEATURES moved to W/23 and the stale ORDERMATCH docs were corrected)

- Pre-run editable schema columns (VersaWorks text-fit): a third schema-cell segment `edit`/`edit<N>` (e.g. `MODELTRIM:VDP_B:edit`) marks a column user-editable in the Run Order match table before the run — VersaWorks auto-shrinks over-long text and editing inside VersaWorks is painful, so users shorten strings up front. The table grows one dynamic column per edit-flagged code (per-row inputs only on types whose schema flags it), seeded with a server-computed ADVISORY preview (`computeEditSeed_` — JS twins of the template ARRAYFORMULAs; `edit<N>` adds a soft length budget that turns the input red past N chars). Only user-CHANGED values are sent (`editsMap`, VIN→code→text) and applied at CSV-write time (`csvCellValue_` in `writeGroup_`) — untouched rows keep the authoritative template-formula value, so seed drift can never corrupt output. `getDealerVinData` payload gains `editCodes`/`editSeeds` (computed only for dealers with edit-flagged schemas); `pasteVinsAndRun`/`runDealer`/`buildCSVSheet_` gain a trailing `editsMap` param. New `editable columns` harness suite (7 assertions, 84 total). Live on `MODELTRIM` for BOMM_WC_A/B and SPIRIT_LOGO1
- CSV schema header overrides for VersaWorks VDP output: a CSV_SCHEMAS cell may now be `CODE:HEADER` (e.g. `YEAR:VDP_A`) — the code drives the ORDERMATCH data lookup, the header prints in the CSV header row so it matches the VDP field names in a saved VersaWorks job file (`parseSchemaCell_`; `schemaCodesHaveFeatures_`/`schemaCodesHaveQR_` see through overrides; plain cells are byte-identical to before; dedup suffixing applies to the final headers). New `schema header overrides` harness suite (6 assertions, 77 total). First user: `BOMM_WC` (Bommarito West County). Two new config-only field codes via the FIELD_CODES `ordermatch_col` overlay (no constant entry, like PRICE_MAINLINE): `MODELTRIM` = ORDERMATCH col X (24), template ARRAYFORMULA `UPPER(model&" "&trim)`; `MV_PRICE` = col Y (25), PRICE_PLUS_2000 with a `Market Value Price: ` prefix

### Changed
- Run Order topbar goes horizontal (dev-render feedback): the action buttons (Pre-fill from CAO / Run Dealer) move from the far-right grid column to sit directly right of the Running-as/Dealer selects (`grid-template-columns: minmax(300px,360px) auto 1fr`), and the flow zone takes the entire remaining width. Flow panels now lay out horizontally instead of stacking, so a CAO fill or finished run barely pushes the VIN box/table down: the CAO summary becomes a stat strip (label-over-value columns with vertical dividers; nested rejection-breakdown rows keep their row layout), and the post-run panel becomes one band — [Open Output Folder] [finalize card(s)] [Add to VIN Log] — whose height is just the card's. The 480/720px flow-zone width caps are gone (superseding the previous visual pass's caps); mobile re-stacks the post-run band vertically. Final flow-zone design (hard rule: the table/VIN box NEVER shift for run-flow elements): the zone is a **fixed-height row** (190px ≈ the input cluster) of up to three equal-height cards filling it — [inventory stats: the compact vertical list, rows distributed evenly; the per-reason "Filtered out" breakdown collapses behind a click-to-open popover (native Popover API — top layer, light-dismiss, anchored under the toggle row by `rvPositionRejPop`; the toggle wears the app's link idiom — accent + hover underline + caret — so it reads as clickable), so any number of rejection reasons renders without touching the card's fixed footprint] [progress card, shown only while a run is live — no empty placeholder card when idle; the idle "Pre-fill from CAO or paste VINs" hint moved into the VIN textarea's placeholder]. Run status messages moved OUT of the flow zone into a fixed pill beside the app-header title (`#appHeaderStatus`, 13px, same error/success/info tones; `navTo` shows it only on Run Order; Classic standalone falls back to a toast) — the status no longer moves around the page as a run progresses, and it can't collide with the other cards in narrow windows [finalize block: card(s) with the Open-Folder/Add-to-VIN-Log buttons as a full-width row along the bottom; cards `space-evenly` their contents and scroll on overflow]. All three cards flex-grow (stats 1 / status 1.5 / finalize 2.5, width caps dropped) so they fill the band's full width. The Pipedrive push result renders as ONE line (title row + duplicate deal line dropped; error path prefixes "Pipedrive:") filling the slot the hidden Finalize/Abandon buttons vacate, so a finalized card never grows — and `max-height:100%` pins each card to the cards zone (a wrapped flex line sizes to content, so an over-tall card previously painted under the bottom button row instead of scrolling). Every card shares top/bottom gridlines (`align-items:stretch` against the fixed height); a too-narrow window scrolls the row horizontally — it never wraps taller and the cards never squish (`flex-shrink:0` + real min-widths per cell; `#finalizeCards` is nowrap so a billing-split second card widens into the scroll); mobile un-fixes the height and stacks (cards re-wrap there). Progress text wraps instead of nowrap-clipping. Fixed the finalize-card method radios sitting unlevel: the generic `#view-run label` rule gave `margin-top:14px` to every radio label except the `first-of-type` ("New Deal" sat 14px higher than Existing/Test) — `.card-method` now pins `margin:0` and a 16px line-height matching the radio. VIN-log status row upsized (label/button 11→12.5px, order tag 11.5px, bigger button padding)

### Removed
- Run Order Cancel button (+ `closeModal()`): it only relayed to `exitApp`, which told the user to close the browser tab — dead weight in the fullscreen app. The AppGuards exit warnings (live run / un-finalized cards) still fire on any real exit path

### Changed
- Finalize-card + flow-zone visual pass: progress card, status banner, and idle hint width-capped at 480px to match a single finalize card (`#postRunActions` keeps 720 so billing-split runs seat two cards abreast); card internals centered and upsized — title 14px, count 12.5px, method radios 16px with 13.5px labels (centered row), finalize/abandon buttons 10×22px padding at 13px (centered), card padding 14×16px
- Run Order polish pass on the reworked layout: the pre-run **Pipedrive Deal ID field is removed** (and the billing-split second-deal field with it, plus `updateSplitDealRow` and the field listeners) — deal ids are entered on the finalization cards via the "Existing" method, which was already the authoritative path; the client now sends empty prefills (`pasteVinsAndRun(key, vins, '', …, null, …)`; server signature unchanged, manual/editor callers unaffected). The Dealer select stacks **under** Running-as at full cluster width (no more truncated dealer names; `.rv-selects-row` wrapper deleted). Flow-zone uniformity: children centered and width-capped (`.rv-flow > *` max 720px), post-run button rows capped at 480px and centered to match a single finalize card, finalize cards center as a group, idle hint centered
- Run Order layout rework: the 280px right rail is retired — its content (CAO summary, progress bar, finalize cards, run status, hint) relocates to a new top-center **flow zone** (`.rv-flow`, between the input cluster and the action buttons), the Pipedrive Deal ID (+split-deal row and VIN-log status) tucks under the Running-as/Dealer selects in a left column cluster, and the VIN textarea column shrinks 250→200px (`--rv-vin-w`; `--rv-rail-w` deleted) — the inventory-match table gets ALL the freed width for its growing Features/editable columns. Finalize cards now lay side-by-side (`flex-wrap`, 280–480px each; billing-split runs show two abreast; the band grows and the table shifts down). Pure HTML/CSS relocation — zero JS changes (every moved element is id-addressed). Luna's flip becomes `"table vin"`, Encarta's rail border rule is dropped, mobile stacks cluster → flow → buttons → vin → table
- QR generation is now schema-gated (`runNeedsQR_`): when no resolved schema for the run carries a QR field code (`@QR`/`@QR2`/`QRYEARMODEL`/`QRSTOCK`), `runDealer` skips the entire LINKBUILDER + QR-folder-clear + PNG-generation + col-J block (LINKBUILDER's only consumer is QR — verified) — derived from existing config, no new flag; no-QR dealers can leave `qr_folder_id`/`qr_local_prefix`/`utm_base_url` blank. QR dealers are unaffected (`links`/`qrFileIds` hoist to `[]`, so pendingRuns entries and the catch-block cleanup are unchanged)
- `getDealerVinData` return shape: `{vinData, featuresTypes}` (was the bare VIN map); `pasteVinsAndRun`/`runDealer` gain a trailing `featuresMap` param
- Billing PDF now wears the Lot Sherpa brand (the SharedUtils light-theme tokens): Coquelicot title bar, Licorice section headers, warm-paper banding/subheaders (`surface`/`surface-2`), taupe subtitle, Rufous total emphasis; Poppins headings + Montserrat body, VINs in Roboto Mono (Montserrat runs ~8% wider than Arial and would re-clip the 140px VIN columns; a mono VIN measures ~130px)
- Billing PDF layout (`buildBillingPdfTab_`): two-column page — Band A pairs Order Summary ‖ By Type (+ By Source), Band B pairs Duplicates by Type ‖ Duplicate Detail (Year/Make/Model condensed to one Vehicle cell; Stock column dropped — VIN + prior orders are the table's identity, the freed width goes to Vehicle and Prior Orders) — freeing vertical space for orders with many VINs/duplicates. All VIN-bearing columns (produced-VIN grid, Duplicate Detail VIN) sized 140px — a 17-char VIN at Arial 9pt measures ~135px (field-measured from a clipped render; Sheets clips against a filled neighbor — the old uniform 108px columns were the cut-off cause). Not-found VINs list one per row instead of a wrapped cell (a wrapped row's height stretched the band and inflated the right-side table's row at the same position). Whole tab `@`-formatted before `setValues` (VIN mixed-type rule)

### Added
- Lot Scanner UI rework: responsive two-column layout (≥760px shows Capture and Drafts side by side, tabs disappear; phone keeps the tabbed single column), session stats card while shooting (Photos / Saved / Failed tiles + in-progress line + batch id, replacing the one-line count), unsent-drafts list on the idle screen (Resume / Send per batch, phone-only — the wide layout's always-visible Drafts panel covers it), and main-app theme support: the 8 live prod themes as palettes via the existing SharedUtils Theme registry (the retired rail presets are dropped — their shell/nav axes don't exist in the scanner; `slate-icons`/`gruvbox-rail` keep their ids, relabeled "Slate"/"Gruvbox"), picker in the header, per-user persistence (`lot_theme` UserProperty via new `getThemePreference`/`saveThemePreference`), OS light/dark fallback for fresh users. Polish pass from the dev render check: "Add from gallery" matches "Take photo" (accent background, `white-space: nowrap` so neither button wraps taller), VIN-less draft rows are numbered by batch position ("Photo 1/2/3…"), and the redundant "office reads VIN" badge is gone. The idle (home) screen fills the viewport — the flex chain now runs through `.ls-cols`/`#viewCapture`/`#lsIdle` (each with a `[hidden]` guard so author `display` can't defeat the attribute), with a taller dealer picker (16px facade override past `.cs-btn`'s `!important` padding), a hero-sized Start New Order button, and the unsent-drafts list growing/scrolling into the leftover height. Draft cards sit in a two-column grid per batch (min-height 120px, content vertically centered; a card with its photo open spans both columns), each with a 72px rounded thumbnail over a compact Show/hide button — thumbnails via new `getPhotoThumbs` (`DriveApp.getThumbnail()` data URLs, fail-soft; stays inside the existing Drive scope so no crew re-auth) — served fast three ways: photos shot this session reuse the capture queue's local 64px thumb (zero network), cold loads fetch in small parallel chunks that stream in as each returns, and results sit in a shared 6h ScriptCache (photos are immutable) so reopening the app skips Drive entirely, photo labels and batch dealer names bumped to 17px, and timestamps render as local date + 12-hour time (`vpFmtTs`) instead of the raw TZ-suffixed Date string
- Dev runs save the billing PDF to DEV_OUTPUT: `pdAttachFileToDeal_`'s dev short-circuit now writes the generated blob to `ENV.OUTPUT_FOLDER_ID` (prod-identical filename) instead of discarding it — gives the PDF-layout work a real artifact per run. Best-effort; a Drive failure logs and never fails the push
- "(DEV)" badge in both apps when running on a dev scriptId (`ENV.name !== 'prod'`): main app browser-tab title, modal title, and sidebar brand; Lot Scanner tab title and capture header. Renders nothing in prod — same code ships to both
- Lot Scanner dev twin — the lot-scan/ subproject now mirrors the main dev model: a standalone "DEV_SF Lot Scanner" Apps Script project, a scriptId-keyed `ENV_IDS` resolver in lot-scan/Code.gs (prod + dev entries; unregistered scriptId throws) routing dev to DEV_SF_SYSTEM_MASTER / DEV_SF_DEALER_CONFIG / DEV_SF_LOT_SUBMISSIONS / a new DEV_LOT_PHOTOS folder in the Claude Sandbox, `lot-scan/.clasp.json` → DEV (default push safe) with `.clasp.prod.json` + `lot-scan/.claspignore`, and `scripts/promote-lot-scan.ps1` (same gates as promote.ps1 minus the Node harness; pushes prod + bumps the scanner's versioned `/exec` deployment). Inventory: `docs/dev-environment.md`
- Money-path suites in the offline harness (`pipedrive line items`, `csv groups` — 60 assertions total, was 41): pins `buildLineItems_` (GROSS quantity — VIN-log dupes still billed; catalog Tax % carried per line; multi-currency price pick; variation pricing/naming; not-in-catalog → unavailable), `bySourceToBilling_`, `mergeLineItems_` (SKU merge, sticky inactive), and `resolveRuleSchema_`/`csvOutputGroups_` (product schema overrides rule `csv_schema`, `*` always falls back, same-schema types share one CSV, `CSV_<SCHEMA>` naming)
- Home dashboard endpoints (Code.gs Section 34): `getHomeHud()` (today / Monday-start-week / all-time run stats from one RUN_LOG read, test runs excluded), `getDealerSummary(dealerKey)` (inventory from IMPORT_STATS last import via scraper-location join, per-dealer run stats + latest run, EOM order count), `getInventorySnapshot()` (server-side slice of the DASHBOARD sheet's inventory block). EOM counts come from a products-free Pipedrive stage-deals list cached 10 min (ScriptCache `eom_org_counts_v1`), org ids deduped across a dealer's groups, fail-soft null — a Pipedrive failure can never break Home
- VIN Inbox "Create order" batch action (replaces "Copy valid VINs") — jumps to Run Order with the batch's dealer preselected and its valid VINs appended (`runPrefillFromInbox`, mirroring the VIN Log jump precedent, + `CustomSelect.refresh` so the styled dropdown facade updates); once every result card is resolved with at least one finalized, prompts once to discard the source batch via the bulk endpoint. Cancelling the dealer-switch guard, switching dealers, or an all-abandoned run kills the pending link (fail-safe: batch rows stay in the inbox)
- "Icon Rail" nav layout in UI Settings (`ui_nav_layout='icons'` → `data-nav="icons"`) — the collapsed hover-expanding sidebar, formerly reachable only via the Slate theme or Auto-hide
- `--fs-lg` (16px) added to the base type scale in both SharedUtils copies — referenced by VIN Inbox / End of Month / lot-scan Capture but never defined (tokens debt)
- Pipedrive fake layer `PdFake.gs` — in dev (`ENV.name !== 'prod'`) all Pipedrive traffic routes to fixture-shaped fakes at the three choke points (`pdFetch_`, `pdEomFetchProductsForDeals_`, `pdAttachFileToDeal_` multipart): deal creation returns incrementing 900000+ ids (unmistakable in RUN_LOG col D), catalog/orgs/fields/pipelines/EOM deal lists return canned live-confirmed shapes, and every `product_id` in the PIPEDRIVE tab gets a synthetic active catalog product so dev pushes aren't blocked by the inactive-product preempt. Ships to prod but is unreachable there; unmatched paths log and return the never-throw envelope. Dev script needs dummy ScriptProperties (`PD_API_TOKEN=FAKE`, `PD_COMPANY_DOMAIN=fake-dev`) to open the `configured` gates
- Offline Node assertion harness `test/run-tests.js` (plain Node, zero deps) — eval-loads the full Code.gs with minimal GAS stubs and pins the pure trap-guard logic: the ENV scriptId resolver (unknown id throws, dev id resolves dev), CPO-EL-before-CPO type-rule ordering (`buildTypeRulesFromProductMap_` + `matchRule_`), NORM_MAPS application, the fail-safe targeting engine truth table (`exclude_order` both phases / `exclude_cao` CAO-only / `drop_on_import` import-only; misconfig always keeps the vehicle), and `isTrue_`/`cellsEqual_`. 41 assertions, 6 suites, against the frozen prod sample `test/fixtures/scraper-sample.json`; exits 1 on any failure
- `scripts/promote.ps1` — guarded, Nick-run, interactive prod deploy: refuses unless on `main` with a clean tree synced to `origin/main`, shows HEAD + the top of CHANGELOG `[Unreleased]`, requires typing `PROMOTE`, then swaps in `.clasp.prod.json`, `clasp push -f`, bumps the versioned `/exec` web-app deployment to the new code (`clasp deploy --deploymentId …` — the fullscreen web app is the primary interface; the menu/modal alone runs HEAD), and ALWAYS restores the DEV clasp target (`finally`). Pure ASCII (PS 5.1 reads BOM-less scripts as ANSI). Pipeline checklist: `docs/promote-checklist.md`. Dev fullscreen use needs no deployment management — the dev script's HEAD `/dev` test URL always serves the latest push
- Contained dev environment: DEV_ copies of all six core spreadsheets + DEV_QR/DEV_OUTPUT/DEV_EOM_REPORTS Drive folders in the Claude Sandbox folder, a dev Apps Script project bound to DEV_SF_SYSTEM_MASTER (registered in `ENV_IDS`), and a neutralized dev config (all dealer QR/output folders + `eom_reports_folder_id` → dev folders; audited: the three Drive write sinks are all contained). `.clasp.json` now targets DEV — default `clasp push` is safe; `.clasp.prod.json` holds the prod target for the guarded promote script. Inventory + runbook: `docs/dev-environment.md`
- `sweepLotPhotos()` editor utility (Code.gs Section 32) trashes the Drive photos of already-discarded/processed backlog rows; logs and returns `sweepLotPhotos: scanned=N trashed=N failed=N`. Idempotent (`setTrashed` on an already-trashed file is a no-op); crew-owned files the office can't trash just log/count. Rows are still retained (T5.2)
- Office-side manual OCR runner (Code.gs Section 32: `extractVinFromImage_`, `extractVinCandidates_`, `analyzeDriveFile_`, `runInboxOcr`) + VIN Inbox "Run OCR (N queued)" button — replaces the Lot Scanner's per-user `drainOcrQueue` trigger, which stalled in the field (batches sent to the office before OCR drained sat at `ocr_state='queued'` forever). Processes submitted rows (drafts are OCR'd only after the crew sends the batch to the office). Main app gains the Drive v2 advanced service (T3.1)
- Lot Scanner Drafts — "Add more photos" resumes a draft batch into the capture flow (shared `vpBeginShooting`); appended photos commit under the same batchId and fold into the same batch card (T5.4)
- Lot Scanner Drafts: OCR progress chips + auto-refresh while OCR drains (visibility-gated), edit-safe re-renders
- `updateVinSubmissionStatuses` bulk server fn (Code.gs Section 32) — VIN Inbox's "Discard batch" now issues one bulk call instead of a serial per-row loop (T2.2)
- Unified component layer in SharedUtils (canonical buttons/pills/tags/table, --font-mono token) — SuperDesign variant 1 spec
- Visual nesting hierarchy for targeting-rule groups in Dealer Rules → Filtering Rules (rails, depth steps, AND/OR chips) — F3
- VIN Inbox: batches collapsible via native `<details>` (collapsed by default) with a submission count in the summary, plus a "Discard batch" action that serially discards every submission in a batch and refreshes the list — F4

### Changed
- CLAUDE.md deploy/rollback rule rewritten to the dev-environment model: deploy = branch → dev (`clasp push` = DEV) → merge → `promote.ps1`; rollback = redeploy a prior version in prod Manage Deployments. The old bullet's "rollback = checkout + `clasp push`" would have pushed old code to DEV while prod stayed broken. Code.gs line count corrected (~9,400)
- `scripts/promote.ps1` gained Gate 1.5: it runs the offline harness (`node test/run-tests.js`) after the git checks and refuses to promote if any assertion is red — a red `main` can no longer reach prod
- Core sheet/folder ID constants (MASTER/CONFIG/TEMPLATE/OUTPUT_FOLDER/VIN_LOGS + LOT_SUBMISSIONS/EOM_INDEX) now resolve through a `ScriptApp.getScriptId()`-keyed `ENV_IDS` map in Code.gs Section 1 — the scriptId IS the environment (prod + dev entries). An unregistered scriptId (e.g. a stray Drive copy of the master) throws at load instead of running against prod IDs. Constant names unchanged — zero call-site changes. eom-viewer keeps hardcoded prod IDs until it gets a dev twin (lot-scan got its own `ENV_IDS` twin — see Added)
- VIN Logs opens on "-- All Dealers --" showing the full run log (newest first, Dealer column added in that mode) instead of a blank page behind "-- Select a dealer --". `getRunsForDealer('')` = no filter, and every run row now carries `dealerKey`/`dealerName` so commit / rollback / Pipedrive push resolve the run's own dealer in the mixed table (the dealer select is empty in that mode). Latest-order pill + manual VIN entry still require picking a specific dealer
- Home reworked from a raw DASHBOARD-grid dump into a HUD — status strip + workflow cards stay; below them: a compact All-Time strip (runs, VINs, avg/run, committed/pending/rolled back), Today and This Week tile rows (runs, VINs produced, dealers served, duplicates), and a Dealer Focus card (dealer dropdown → inventory totals with as-of, run stats + per-type, most recent run with status tag, EOM open-order count). All states handled (loading, no inventory for location, EOM unavailable, zero runs, stale-response guard on fast dealer switching). Layout pass per design review: two-column HUD (System Stats | Dealer Focus) via container-measured auto-fit grid, Today → This Week → All Time order with a hero/standard/ambient size gradient, accent section labels + accent edges on the Today group and focus card, and a visible bg → panel → tile surface step in both themes
- Inventory Snapshot moved to the Import Data screen — renders in the right column while no files are staged (yields to file cards, reappears and refetches after an import), `.table-u` with a bold TOTALS row. Distinct from Browse Current Data (per-location totals, not raw rows). Layout pass per design review: file cards moved to the left column (mode picker → cards → file input → status/action row, replacing the far-away full-width footer); the snapshot owns the full right column, always visible, flexing to panel height; view bumped from the form-wide (1280px) to the data (1680px) measure tier so the snapshot table uses the full window instead of forcing a horizontal scroll
- VIN Inbox restyled to the EOM report idiom — batch `<details>` cards with caret + prominent dealer title, right-aligned `.eomr-chip` stat pills (N submissions / N read / N valid), indented card body; submission cards tightened (smaller thumb, denser grid, single muted `email · timestamp` meta line). Deliberate `eomr-*` class reuse (EOM restyles propagate here by intent); `.vi-copy`/`.vi-refresh` dialect migrated to canonical `btn-secondary`/`btn-ghost`
- VIN Inbox timestamps now render "Thu Jul 09 2026 1:42 PM" — `getVinSubmissions` formats Date cells via `Utilities.formatDate` (was raw `Date.toString()` with GMT offset noise) and returns a numeric `tsMs` the client now sorts on (was `Date.parse` of the display string)
- Themes are palette-only — nav layout now lives solely in UI Settings. "Top Rail" / "Top Rail — Dark" themes removed (saved prefs remap to Light/Dark at read time in `getThemePreference`, no write-back); "Gruvbox Rail" → **Gruvbox** and "Slate — Icon Rail" → **Slate**, demoted to pure recolors (ids `gruvbox-rail`/`slate-icons` kept — they're persistence keys). The "Auto — follow the theme" nav option is gone; a stale saved `'auto'` falls back to Sidebar via the `UI_NAV_LAYOUTS_` allow-list check
- Lot Scanner photos now land on a Shared Drive — `LOT_PHOTOS_FOLDER_ID` swapped to the new "SF Lot Submissions" Shared-Drive folder. Files there are org-owned, so office discard/processed photo-trash works regardless of which crew member shot the photo (My-Drive files were owner-trashable only; all app users need Content Manager). Dealer subfolders auto-recreate; old-folder photos still read fine (fileId-based) and trashing them fails soft
- VIN Inbox discard AND processed now best-effort-trash the submission's Drive photo (single `updateVinSubmissionStatus` + bulk `updateVinSubmissionStatuses` paths, via `trashLotPhoto_`), with untrashable files (e.g. crew-owned My-Drive photos the office can't trash) counted and surfaced in the toast. Rows are still retained; PHOTO_ID is not blanked (keeps the sweep idempotent) (T5.2)
- VIN Inbox now shows SENT submissions only — `getVinSubmissions` default filter and `runInboxOcr` both exclude `status='draft'` (were draft+submitted) so the client Run-OCR count and the server OCR pass agree; drafts stay field-owned until "Send to office"
- Lot Scanner is capture/upload/batch/dealer/send only — OCR (`drainOcrQueue`/`ensureOcrTrigger` + the per-user time trigger) is stripped now that the office runs it manually from VIN Inbox (T3.2). Drafts loses its OCR-drain poll (interval + visibilitychange listener) and the "N/M read" chip; a draft's rows still land `ocr_state='queued'` when no barcode matched, which is now simply the office's signal. `lot-scan/appsscript.json` drops the Drive v2 advanced service (no remaining `Drive.` call — `uploadPhotoOnly`/`saveBlobToDrive_` use plain `DriveApp`)
- Lot Scanner: order-session capture flow (tap-loop camera, background upload queue, incremental draft commits) replaces the real-time OCR flow; gallery upload folded into orders
- VIN Inbox: groups by order batch (`batchId`) instead of dealer name, with an OCR-progress "N/M read" chip while a batch is still processing; legacy/blank-batch rows still fall back to one group per dealer; groups sort newest-first (T2.1)
- Lot Scanner server: barcode VINs ride batch commits (skip OCR); correction extracted to correctSubmissionVin; synchronous-OCR capture path retired behind a deprecation stub
- Unified pills sized up (11px, 6px/14px padding) per design review
- Run Order migrated to the unified component layer (buttons, pills, table, focus ring)
- Normalization + Field Codes migrated to the unified component layer
- Utilities migrated to the unified component layer
- Import migrated to the unified component layer (btn-secondary → btn-ghost)
- Data Sources migrated to the unified component layer
- Pipedrive Settings migrated to the unified component layer
- End of Month migrated to the unified component layer (buttons, status tags, dead hex fallbacks removed)
- VIN Inbox migrated to the unified component layer (badges → tags)
- Dealer Rules migrated to the unified component layer (pills, buttons)
- Home + VIN Logs migrated to the unified component layer
- Encarta table-header override retargeted to .table-u; theme coupling audit clean

### Removed
- The inert `use_stock_not_vin` flag (`CFG.USE_STOCK` + every guard): FALSE for all 43 dealers (verified live), so `writeOrderMatchFormula_` loses its `useStock` param (ORDERMATCH always QUERY-matches VIN col A), `getCaoVins` always returns VINs, a dead `useStock_` local in `runDealer` goes, and the `_CONFIG_CACHE` snapshot shrinks to 7 columns (nothing reads that tab). DEALERS col F stays in the sheet, dormant/append-only. The planned stock→VIN *fallback* (open-issues #2) is a different behavior and would be built fresh
- Dead-code sweep, all seven grep-verified zero-reference (including `google.script.run` strings across every view fragment): `saveDealerTypeRules` (col O writer — Type Rules editor left the UI in v2.12), `getTypeRules_` + `migrateTypeRulesIntoProductMap` (the one-time col-O backfill; verified live first: all 29 active dealers carry complete product_maps, so the backfiller has no remaining purpose), `getActiveDealerKeys_`, `getPipedriveProductFields`, `openFieldCodes` (orphan classic opener, never menu-wired), `addCommittedAtHeaders` (+ the now-empty Section 24 banner). DEALERS col O data stays in the sheet (append-only, historical). Deliberately HELD per audit critique: `eomPdfSpike` (retained by the open EOM-PDF-layout task) and `auditConfigPlaceholders` (earmarked for the scheduled-config-audit backlog item)
- `docs/GAS_ShortCut_OPS_Project_Knowledge_Base.md` — the fourth "memory" doc (492 L, last verified June 25, predated the dev environment). Unique content folded into the Bridge doc first: the Dave Sinclair St. Peters price-floor blocker (used cars carry no feed price, so the `< $35k` predicate fail-safes to no-match) under Active Issues, and SCP_NEW→SCP schema consolidation under Housekeeping. Everything else was duplicate or stale ("deploy tracked by clasp push" contradicted the promote model). Also removed: `docs/superpowers/` plans+specs for the shipped Run Order VIN-table feature (607 L — git history is the record) and the root `test-write-access.txt` MCP leftover; `scripts/README.md` PDF example list updated
- Home's generic DASHBOARD-sheet renderer (`renderDashboardRows_`, `.dash-*` dialect) and the on-screen Runs by Type / Runs by Dealer / raw Inventory Snapshot tables; server `getDashboardView` retired (zero callers). The DASHBOARD sheet itself and `refreshDashboard_` remain — human-viewable in Sheets and the source `getInventorySnapshot` slices
- VIN Inbox "Processed" button + `viProcess` — no place in the workflow (batches exit via Discard; the create-order flow prompts a batch discard after the order finalizes). Server `updateVinSubmissionStatus` keeps the 'processed' status (shared plumbing, and `sweepLotPhotos` still recognizes historical rows)
- Auto-Hide Navigation — UI Settings toggle, `ui_autohide` UserProperty read/write, `UiPrefs.autohide`/`setAutohide` (both SharedUtils copies), and the `initialAutohide` template var (removed from `openApp`/`doGet` and App.html together — a one-sided removal 500s the app)
- Orphaned `data-shell="right-rail"` CSS block in App.html — no registry theme ever declared it
- Lot Scanner Drafts — OCR-era field UI (`processing…` badge, `(no VIN)` text, per-row Re-check + now-dead server `correctSubmissionVin`/`updateLotSubmissionVin_`) and the debug + live-camera PROBE dev panels (incl. `.ls-diag` CSS). A no-barcode draft row now shows a neutral "office reads VIN" badge

### Fixed
- Promote scripts' DEV-target restore could silently no-op: `Copy-Item .clasp.prod.json .clasp.json` preserves the SOURCE file's mtime, and the two lot-scan clasp jsons are the same byte size, so git's stat cache saw the swapped file as unchanged and the `finally` block's `git checkout -- .clasp.json` did nothing — the 2026-07-14 lot-scan promote left `lot-scan/.clasp.json` pointing at the PROD scanner, where the next plain `clasp push` would have shipped a feature branch to production. Both `promote.ps1` and `promote-lot-scan.ps1` now delete the file before the checkout, forcing a real rewrite (the working copy was restored to DEV the same day; nothing was mis-pushed)
- Same-dealer concurrent-run VIN crossover: `runDealer` no longer re-reads the ORDERS sheet when invoked from `pasteVinsAndRun` — the deduped VIN array rides an optional `presetVins` param (the `preloadedConfig` idiom), so a second run writing the same dealer's ORDERS column between the first run's write and read can no longer swap its VIN list. The ORDERS write stays as the visible record; manual editor runs still read the sheet. The dedup pass also `String().trim()`s each VIN server-side (review finding: the preset handoff bypasses `getOrderVINs_`'s read-back normalization, so without this a padded/non-string VIN from any future caller would silently miss the ORDERMATCH QUERY or throw in `writeOrderMatchFormula_`)
- Failed runs no longer strand artifacts: `runDealer`'s catch best-effort-trashes the run's output doc, plus its QR PNGs when generation had happened, inline via `trashFilesParallel_` with the exact captured file ids — never `abandonRun` (review finding: its leading DEALERS config read is unused on this path and a config failure there would throw before trashing anything, leaking the artifacts) and never the name-pattern folder scan, which could hit a prior run's PNGs. Drive trash = 30-day recovery, so failed docs stay inspectable
- `getInventorySnapshot` banner detection now prefix-matches — the live DASHBOARD banner reads "INVENTORY SNAPSHOT — BREAKDOWN BY LOCATION" and the exact-match check returned "No snapshot" even right after an import (the sheet-resident banner text can drift; verified against the live sheet)
- `getDealerPhotoFolder_` no longer creates duplicate dealer subfolders when a dealer's first-ever photos upload through the 5-wide parallel pool (field-hit on the fresh Shared-Drive folder: one order → two subfolders). Fast path stays lock-free; the create path takes a script lock and re-checks inside it. An upload never fails on lock contention (best-effort wait)
- `runInboxOcr` re-verifies each row's ID immediately before writing OCR results and re-locates by ID (or skips) if it moved — the scanner project `deleteRow`s on discard and LockService can't coordinate across the two scripts, so a crew discard mid-OCR-run shifted rows under the office's cached row numbers (whole-branch review finding; same corruption class as the old trigger's orphan rows)
- Lot Scanner: finish guards failed photos (no silent drop); idempotent batch commits (no dupes on retry); OCR-trigger + send failures surfaced; cancellable finish
- Targeting-rule AND/OR chip suppressed by the select enhancer (data-no-cs); danger-row tint no longer lost on hover
- Norm + Field Codes tables no longer flush against the page edge
- VIN Inbox view root now declares `background: var(--bg)` — same dark-theme white-guard trap as the EOM view (July 2026), caught this time during migration instead of after ship
- Import's `.bulk-bar` buttons now covered by the flex-shrink survivor rule (previously only `.modal-footer button` was, so bulk-action buttons could compress next to the flex:1 status label)
- UI Settings view root now declares `background: var(--bg)` — same dark-theme white-guard trap as the EOM/VIN Inbox views
- `.pill` and `.btn-primary`/`.btn-secondary`/`.btn-ghost`/`.btn-danger` padding now `!important` — Dealer Rules' type/status pills rendered with no padding because `#view-rules * { padding:0 }` (specificity 1,0,0) beat the unscoped component rule (0,1,0); same reset also silently flattened buttons in Import and Pipedrive Settings

### Fixed — EOM view white background in dark themes _(branch `feature/eom-billing-report`)_
- `#view-end-of-month` now declares `background: var(--bg)` like every other migrated view root. It only overrode `color`, so the SharedUtils **hardcoded-white `.view` readability guard** (interim rule for unmigrated views; ID-scoped roots are meant to out-specify it) kept painting the whole view canvas white in every dark theme while the tokened panels/text went dark. Root-caused via a local headless harness (computed-style dump: `#view-end-of-month = rgb(255,255,255)` with `--bg: #121214`); trap added to CLAUDE.md.

### Added — In-app EOM view: live "Current — EOM Merge" section _(branch `feature/eom-billing-report`)_
- The main app's **Reports** card gains a **Current (Live)** row — **View** pulls the EOM Merge stage straight from Pipedrive (new `getEomCurrentReport`, mirroring the standalone viewer's `getCurrentReport`: read-only GETs, writes nothing, same `{group, meta}` shape) and renders it through the shared renderer like an archived month, with a **Refresh** button in the viewer bar (shown only for the live view). Hidden until Pipedrive is connected. `eomvView`/`eomvViewCurrent` share the new `eomvOpenViewer_` shell helper.
- **Dark-mode audit:** built a local static harness (App.html + fragments assembled, `google.script.run` stubbed, headless Chrome screenshots) — the EOM view and the in-app report viewer render fully dark at HEAD; no hardcoded white backgrounds found (the only literal colors are theme-scoped encarta/luna rules and `color:#fff` on the accent button).

### Added — EOM viewer: pre/post-tax totals _(branch `feature/eom-billing-report`)_
- **Deal lines now carry the tax rate.** `eomGroupForReport_` (both copies — main `Code.gs` + `eom-viewer/Code.gs`) adds `tax` to each deal line: the line's actual Pipedrive Tax % (`deal_tax_percent`), falling back to the product catalog rate (`product_tax_percent`) for deals pushed before the June 30 line-tax fix. Both were already in the flat `EOM_COLUMNS` rows; they just weren't surfaced to the renderer.
- **Renderer shows pre- and post-tax** (shared `EomReportRenderer.html`, both byte-copies): a new **Monthly summary** bar at the top of the report (orders · duplicates · pre-tax · w/ tax grand totals), the dealer-card **total** chip splits into **pre-tax** / **w/ tax** chips, and each deal header shows `pre-tax $X` over `$Y w/ tax`. Post-tax = each line's `sum × (1 + tax%/100)` **rounded to cents per line** (mirrors Pipedrive's math); deal pre-tax comes from the line sums so pre + tax always reconcile. **Graceful degrade:** report.json files generated before this change have no `tax` on lines — the renderer detects that and falls back to the old single-total display (no fake "w/ tax" echoing the pre-tax number).
- Not touched: the per-dealer **PDFs** and org-tab spreadsheets remain pre-tax only (deferred with the PDF fine-tuning pass), and the product-summary table still shows pre-tax line-sum totals.
- `docs/LEARNINGS.md` (~14k tokens) is no longer auto-loaded into every session via `@docs/LEARNINGS.md` — same treatment the Bridge doc got. It remains the full incident record, read on demand; the brain vault carries distilled copies (`03-Resources/google-apps-script/`, `03-Resources/google-sheets/`, `03-Resources/pipedrive/integration-notes`), with the few remaining gaps backfilled in the same change (iOS text-size-adjust + on-device computed-style debugging, longest-match-first generalization, the 7-site type-removal guard, model-vs-DOM serialization, and the GitHub-workflow note).
- CLAUDE.md gains a **"Recurring traps — always in context"** section — a deliberately generous one-line-per-incident distillation of LEARNINGS.md (GAS runtime, SPA/HtmlService, Sheets values, Pipedrive API, Git/clasp/MCP) so the highest-frequency gotchas still ride along every session.
- The Pipedrive invariants block was tightened (same rules, fewer words, pointer to the Bridge + brain notes) and the stale per-machine checkout path was corrected. Net effect ≈ **80% smaller auto-loaded context** for this project.

### Added — Standalone EOM viewer: live "Current — EOM Merge" section _(branch `feature/eom-billing-report`)_
- The viewer sidebar gains a **Current** section (above a new **Published** label) with one item: **EOM Merge — live**. Clicking it pulls the EOM Merge stage (**stage 44**, `CURRENT_STAGE_ID` in `eom-viewer/Code.gs`) straight from Pipedrive and renders it through the same shared renderer as an archived month — so mid-month you can spot deals parked in EOM Merge that should be billed immediately. Toolbar shows the pull time + a **Refresh** button; an empty stage says so plainly — naming the **actual stage** it pulled (a `/stages/{id}` echo, so a wrong `CURRENT_STAGE_ID` is visible, not silent), and a `/users/me` probe surfaces rejected credentials as an error instead of a false "no deals"; a missing OAuth grant (owner never re-authorized after `UrlFetchApp` was added) gets its own distinct error. Nothing is written anywhere (no Drive file, no index row).
- **Security model change (deliberate):** the viewer's public surface grows from three to **exactly four** functions (`getCurrentReport` added) — a **read-only** Pipedrive pull (GETs only) of the same data class the published reports already expose; the token is never returned. The viewer project now needs its own `PD_API_TOKEN` + `PD_COMPANY_DOMAIN` in **Script Properties** (never repo/sheet); the Current section stays hidden until they're set (`getViewerBootstrap` returns a `current` boolean only). First `UrlFetchApp` use adds the external-request scope → re-authorize at next deploy.
- The row/group pipeline (`EOM_COLUMNS`, `eomCleanHtml_`, `eomGroupForReport_`, …) is a **verbatim copy** of the main app's Section 33 (keep in sync); the fetch layer (`cv*`) is viewer-local, never-throw, with the same batched `fetchAll` product read. Two deviations in `cvBuildRows_`: `dupKey` is a parameter, and pipeline/stage names are `''` (the renderer never reads them; saves two API calls per pull).

### Added — EOM viewer: per-dealer "Expand all" / "Collapse all" deals buttons _(branch `feature/eom-billing-report`)_
- Each dealer card's **Deals** section header gains two pill buttons — **Expand all** and **Collapse all** (shared renderer `EomReportRenderer.html`, both byte-copies) — that open/close every deal `<details>` in that card. Rendered only when the card has deals.

### Changed — EOM viewer refinements: merged-by-default contacts, themed viewers, wide layout _(branch `feature/eom-billing-report`)_
- **Per-contact split is now a toggleable option, OFF by default, everywhere.** ⚠ **Default flip:** the next generation produces **merged** PDFs (one continuous flow per dealer, no per-contact pages) and org tabs (no contact section headers) unless the new default-off **split** checkbox is ticked — tell the invoice team. The contact instead rides on every deal: `· Contact: X` in the PDF band meta, a `Contact` column on the tab's deal rows, and on each deal card in the viewers. Both interactive viewers get a **live "Split by contact" toggle** (initialized from the new `meta.splitContacts`). **Merge-at-consumption invariant:** `report.json` keeps the split shape forever (old/published files stay valid) — merging happens in the renderer (`eomrMergeGroup_`) and, for PDFs/tabs, in the new `eomMergeContactGroups_` (exact mirrors; parity-tested). `generateEomReport` gains the 5th `splitContacts` arg; `eomGroupForReport_` deals now carry `contact`.
- **Deal cards reworked** (shared renderer, both byte-copies): the deal title is no longer a hyperlink — a **"Go to deal ↗" button** sits in the expanded meta row instead, so the collapsed header is purely click-to-expand; the expand caret moved to the **left** and grew to 15px with a hover affordance; the meta fields are now **labeled** (`Owner:` — the Pipedrive deal owner; `Created:` — the deal's add date) in both the viewers and the PDF band.
- **Dealer cards are collapsible too** — each dealer (or contact, in split mode) is now a **collapsed-by-default** `<details>` card whose header shows the dealer name + the **orders / duplicates / total** chips; expanding reveals the product summary and the deals. The per-card "EOM — month" line moved out (both viewers already title the page with the month).
- **Theme system in both viewers.** The renderer's CSS switched to **design tokens with hex fallbacks**, so the in-app report now follows the app theme. The standalone `eom-viewer/` gets a **palette-only theme picker** (Light/Dark/Midnight HC/Encarta/Sage/Slate/Gruvbox — a deliberate hand-synced copy of the SharedUtils token blocks; structural themes don't port) persisted in **localStorage** with a pre-paint restore — **zero new server functions** (the 3-function public surface is a security boundary). Its navy header became themed neutral chrome.
- **Wide-window layout.** The in-app report viewer escapes the 760px form cap while open (`.eom-wide` → `--measure-data` 1680px); the standalone viewer's cap rose 1120px → 1680px; line-item description width 460px → `70ch`. `eomPdfSpike` now renders the merged default (kept for the still-deferred PDF fine-tuning pass).

### Added — EOM report viewer: in-app review + standalone published-only viewer _(branch `feature/eom-billing-report`)_
- **In-app review + publish gate.** The End of Month view gains a **Reports** archive (per month: scope/stage, counts, generated/published dates, status chip). **View** renders the report interactively — per org → per contact, product summary always visible, each deal a **collapsible** `<details>` (collapsed by default) — from a **`report.json`** (grouped data + meta, no flat rows) written to the month folder at generation. **Finalize & publish** snapshots `report.json` → **`published.json`** (a separate file) and flips the report's index row to `published`. New shared fragment **`EomReportRenderer.html`** (`eomrRenderReport`, `eomr*` prefix) renders in both the main app and the standalone viewer.
- **Standalone viewer module `eom-viewer/`.** A **separate Apps Script web app** (own `.clasp.json`, excluded from the main push via `.claspignore`) that the invoice team bookmarks at one `/exec` URL — deployed **`executeAs: USER_DEPLOYING` + `access: DOMAIN`**, so they need **zero** access to the app, sheets, or Drive files. It lists **published months only** and renders the byte-copied `EomReportRenderer`. Connected by one id (the new `SF_EOM_REPORTS` index). **Security model:** the public surface is **exactly** `doGet` / `getViewerBootstrap` / `getReportJson` (execute-as-owner means any domain user could call any public function with the owner's authority) — both data endpoints return **published rows + display fields only** (never file ids or Drive/spreadsheet URLs); optional `EOM_VIEWER_ALLOWED` email allowlist. Deploy runbook in the module header (use `/exec`, update via *edit deployment → new version* to keep the URL).
- **Index store `SF_EOM_REPORTS`** (one-time `setupEomReportsIndex()`; its own spreadsheet — SF_SYSTEM_MASTER never written): one row per month, **all-text** (`@`-format + `String()` writes) to dodge the Sheets date-parse + `google.script.run` Date-serialization traps. **Snapshot invariant:** re-generating a month (incl. test-stage runs) overwrites `report.json` and reverts the row to `generated`, but **never touches** the published snapshot — so what the invoice team sees only changes on a deliberate re-finalize. `getEomBootstrap` returns the reports list even when Pipedrive is disconnected (viewing needs no Pipedrive).
- **Removed** the temporary `eomFillProbe` (its job — settling the PDF fill mechanism — is done; `eomPdfSpike` retained until PDF layout fine-tuning). **No new OAuth scopes in the main project** (the viewer project has its own consent).

### Added — EOM report: per-dealer PDFs, readability-first _(branch `feature/eom-billing-report`)_
- Alongside the spreadsheet, each run now emits **one PDF per dealer** (each contact on its own page) into a per-month folder `"<Month Year> EOM Reports"` nested under the *EOM Reports* folder — which now holds the spreadsheet **and** the PDFs together. New **Report month** picker (defaults to the current month) names the folder, the PDF files, and each page header. Shared **`eomGroupForReport_`** feeds both the spreadsheet tabs and the PDFs; `eomPutFile_` gives **replace-by-name** so re-runs stay clean.
- **PDF engine — the hard part, settled by a live probe.** Rendered via the raw `Utilities.newBlob(html,'text/html').getAs('application/pdf')` converter (for its crisp typography), but a one-page **fill probe** proved that converter paints **no background fills** behind HTML text — CSS `background`, inline `background-color`, and the `bgcolor` attribute **all fail**; only borders, text, and **images** render. So the light-blue deal-header bands and stat pills are drawn as **baked SVG images** (`eomSvgUri_`: band rectangle + title/value/meta text baked in, wrapped in the deal's Pipedrive link); line items stay selectable HTML text. (An HTML→Google-Doc→PDF path was tried and rejected — the Docs importer imposed its own boxy table borders.) Layout = the approved "deal cards + blue header band": product-summary table + per-deal cards, long descriptions as muted wrapped text.
- **No new OAuth scopes.** _Deferred: fine-tuning the PDF layout against real data._

### Added — End of Month billing report (Pipedrive → per-org report file) _(branch `feature/eom-billing-report`)_
- **Ported the standalone "EOM / BillingDashboard" Apps Script tool into the main app** as a first-class **End of Month** view. It pulls billing deals from Pipedrive **by pipeline stage** (staff move deals into the *EOM Merge* stage, then run — not date-based), flattens each deal's products, and builds a **new dated spreadsheet** with a flat 28-col audit tab plus **one formatted tab per organization** (product summary + per-deal line-item breakdown with a Pipedrive hyperlink). New `Code.gs` **Section 33** + `ViewEndOfMonth.html` + `App.html` wiring.
  - **Reuses the Section-31 Pipedrive layer** — auth via `pdGetSecrets_` (no separate token; the standalone's hardcoded `PIPEDRIVE_API_TOKEN`/domain are dropped), deal listing + pagination via `pdListAllV1_`, and the *Duplicates* custom-field key via `pdListDealFields_`. The one net-new fetch is **`pdEomFetchProductsForDeals_`** — a **parallel `UrlFetchApp.fetchAll`** over `/deals/{id}/products` (batched 100), since sequential per-deal reads over hundreds of deals would blow the 6-min cap.
  - **Run-time stage picker.** The view lists the billing pipeline's stages (`pdEomListStages_`) and defaults to the configured EOM stage, but you can point the pull at **any stage** (e.g. *EOM Exported*) — so a report can be re-run for testing after the real deals have left *EOM Merge*. A **Full billing (all open)** scope is also available. Pipeline/stage defaults (4 / 44) are configurable in the view's **Report settings** panel (`getEomBootstrap` / `saveEomSettings`, persisted in `PIPEDRIVE_SETTINGS`).
  - **Output is a NEW dated Google Sheet per run** (created in an auto-made *EOM Reports* Drive folder, returns a shareable link) — **nothing is ever written to SF_SYSTEM_MASTER**, and the standalone's destructive "delete all other tabs" step is gone (a fresh file starts empty). Per-org tabs are built **from the in-memory rows**, not by re-reading the sheet — avoiding the `getSheets()[0]` / `openById`-vs-`getActive` cache traps.
  - **Porting hardening:** `TextCleaner`/`RowBuilder` ported verbatim (`eomCleanHtml_`, `eomBuildRows_` — a product-less deal still emits one row); per-org tabs write **one bulk `setValues` + block formatting** instead of the standalone's thousands of per-cell calls; `pdEomFetchProductsForDeals_` never lets one deal's failure abort the batch. Long runs show a live progress bar (`generateEomReport` emits progress to ScriptProperties; the view polls `getEomProgress`), and `AppBusy` blocks a report while a run/import is active.
  - **No new OAuth scopes** (`SpreadsheetApp`/`DriveApp`/`UrlFetchApp` already granted). _Deferred (per plan): the readability redesign of the per-org tabs (tall wrapped rows / large text blocks) and any charts/visuals — this pass ports the fundamentals and a usable UI._

### Fixed — Pipedrive: product **tax** now pushed onto deal line items _(branch `feature/lot-vin-scanner`)_
- Products pushed to a Pipedrive deal were attached at **0% tax** regardless of the product's catalog **Tax %**, so the deal's "Total with tax" was wrong (a manually-added product showed the correct tax; a system-pushed one didn't). Root cause: Pipedrive's API does **not** auto-copy a product's catalog tax onto a deal line — only the UI does — and the push never sent `tax`/`tax_method`. Backend `Code.gs` only; no UI/schema change.
  - **`pdListProducts_`** now captures **`tax: Number(p.tax) || 0`** from the catalog product (both the v1 branch and the org-scoped v2 branch — verified live that v2 `/products` returns `tax`).
  - **`buildLineItems_`** sets each line's `tax` from its catalog product; **`mergeLineItems_`** preserves `tax` when collapsing source-split lines.
  - **`pdAttachProducts_`** and **`pdAddDealProduct_`** now send **`tax` + `tax_method: 'exclusive'`** on `POST /deals/{id}/products` — mirroring a manual add (SilverFox never includes tax in the product price, so the method is always exclusive). Verified live: a pushed line now matches a manual one (e.g. a 9.679% product yields the correct "Total with tax"); products with a 0% catalog rate (Design, Installation) are unaffected. Applies to both **create** (New Deal) and **link** (existing/manually-created) pushes.
  - **Known limitation:** the attach dup-guard still skips a product **already on the deal**, so a line attached by a *prior* push at 0% is not retro-updated on a re-push — only newly-attached lines get tax. (A product-less manually-created deal — the common case — attaches everything fresh, so it's correct.)

### Changed — docs: prune + restructure `CLAUDE.md` against memory best-practices _(no code change)_
- Audited `CLAUDE.md` against Anthropic's Claude Code memory guidance and trimmed it **372 → 203 lines** — no invariant lost. **All 28 invariants preserved**: kept as terse, header-grouped stubs (Schemas / Types / Run pipeline / Scraper / Pipedrive); mechanism/history now points to the Bridge doc instead of being restated inline. Stripped the pervasive bold emphasis down to the few load-bearing words (it had lost all signal). The only content dropped from always-on is the one-time **bulk dealer→org linker** setup note (a tool, not a break-risk rule — detail lives in the Bridge doc).
- **Backlog moved to the brain.** The "Current to-do" section (stale "verified June 10", a `✅ DONE` item) is replaced by a pointer to the vault's `01-Projects/gas-ops-v2/open-issues.md`, which is fresher/richer (adds a Phase 1A hardening backlog). Also removed the resolved June-18 `scraper_location_name` drift-audit narrative (live rule retained; history → brain/Bridge).
- **Promoted a rule up from the brain:** added the **"Pipedrive is read-only for Claude"** working agreement (Claude writes the API scripts, Nick runs them) — an always-on safety rule after a debug probe created a scratch deal that had to be deleted by hand.
- **Accuracy fixes:** `SF_DEALER_CONFIG` tab list now includes `PIPEDRIVE`/`PIPEDRIVE_SETTINGS`; `SF_UNIVERSAL_TEMPLATE` ORDERMATCH corrected `A–T` → `A–U` (it contradicted the `PRICE_TAGLINE = col 21 (U)` invariant). Reference-docs section now lists the brain vault as a first-class tier.

### Changed — Lot Scanner v2: guided real-time capture + async batch + Drafts _(branch `feature/lot-vin-scanner`)_
- **Two capture paths.** 📷 **Scan a VIN** (camera) is now a **guided real-time flow**: each shot decodes/OCRs immediately and shows one outcome — ✅ *in inventory* (Take another), ⚠️ *valid VIN not in this dealer's stock* (verify against the photo → **Add & next** / **Retake**), or ❌ *no VIN read* (**Retake**; on the **2nd consecutive fail** also **Submit photo only** for the office to transcribe). Retake calls **`discardSubmission`** (delete the row + trash its photo). ⬆ **Upload batch** (gallery) is now fully asynchronous.
- **Asynchronous batch that survives the app closing.** **`queuePhoto`** saves each photo + a `queued` draft row **with no OCR** (fast — the crew never waits), then **`ensureOcrTrigger`** installs a **per-user time-driven trigger** (**`drainOcrQueue`**, runs as that user so OCR uses their own quota) that processes the queue in the background (~8/run, rate-limit-bounded) and, when the user's queue drains, **emails them a summary** (`MailApp`) and **self-deletes**. Closing the app mid-processing loses nothing.
- **Drafts (field) + Inbox (office) — "Both".** New **Drafts** tab in the scanner (**`getMyDrafts`**, grouped by batch; per-row correct-VIN / View-Photo / Discard + a per-batch **Send to office** → **`sendDraftBatch`**). The main-app **VIN Inbox** now shows **open** work (`draft` + `submitted`) grouped by dealer, with a **"draft — not yet sent"** badge and a **"still processing…"** state for queued rows (actions appear once OCR finishes).
- **Store:** `SF_LOT_SUBMISSIONS` gains **`batch_id`** + **`ocr_state`** (`queued`|`done`|`failed`) — append-only; an existing sheet's header auto-upgrades on next access. The `status` lifecycle is now **`draft` | `submitted` | `processed` | `discarded`** (was `pending`/`processed`/`discarded`). `getVinSubmissions()` with no filter returns open work; `updateVinSubmissionStatus` allow-list updated. Higher-res capture (3000px) + ZXing barcode-first retained; the temporary on-card **debug** panel is kept for now.
- **New OAuth scopes** (Mail + Script triggers) — the scanner re-prompts for authorization on next open.
- **Faster, loss-proof batch upload + in-app photo viewing.** Batch upload is now **parallel uploads (5 at once, Drive only via `uploadPhotoOnly`) + a serial, chunked row committer (`commitQueuedBatch`, 10/call)** — fast *and* lossless (the earlier parallel-append approach lost rows: opening the sheet outside the lock cached a stale last-row so concurrent `appendRow`s overwrote each other; rows are now written by a single execution). Photos view **in-app** — the camera result shows the local capture inline instantly (VIN + photo together); Drafts have a **📷 Show/hide photo** that fetches the bytes server-side (`getPhotoDataUrl`, reliable in the web-app sandbox where a `drive.google.com/thumbnail` URL won't load) and shows them inline; tap to enlarge in a lightbox.
- **Drafts are collapsible.** Each batch is a `<details>` group (**collapsed by default**) headed by dealer · timestamp · count · short batch id, with **Send to office** and **Delete batch** (`discardBatch` — trashes every photo + removes every row).

### Added — On-lot VIN Photo Scanner (standalone app) + VIN Inbox _(branch `feature/lot-vin-scanner`)_
- **New standalone "Lot Scanner" web app** (`lot-scan/` — a **separate** Apps Script project with its own deployment + scopes; not bound to a sheet). A second way to build vehicle lists besides CAO: on a dealer lot, the user picks a dealer, photographs a VIN (dash / Monroney / windshield tag), and the tool OCRs the VIN, validates it, matches it against that dealer's live inventory, shows **found / not-found** on the spot, and submits the photo + VIN. Mobile-first (reuses a copied `SharedUtils.html` for tokens / `toast` / `escHtml` / `CustomSelect` / the ≤760px mobile layer). Files: `lot-scan/appsscript.json` (web app `executeAs: USER_ACCESSING`, `access: DOMAIN`; Advanced **Drive** service v2), `lot-scan/Code.gs`, `lot-scan/Capture.html`, `lot-scan/SharedUtils.html`.
  - **Native Google Drive OCR** — `extractVinFromImage_(blob)` inserts the photo as a Google Doc with `{ocr:true, ocrLanguage:'en'}` (Advanced Drive Service v2), reads the OCR'd text via `DocumentApp`, and **always trashes the temp Doc**. Free, no API key, no third-party egress. Never throws → `''` on failure (degrades to manual entry).
  - **VIN validation (ISO 3779)** — pure `isValidVin_` (`^[A-HJ-NPR-Z0-9]{17}$`, no I/O/Q, **plus the check digit** at position 9) + `vinCheckDigit_`. `extractVinCandidates_` forces the VIN-illegal O/I/Q to `0/1/0`, prefers **exact-valid 17-char tokens**, and only falls back to de-spaced sliding-window + bounded single-char OCR-confusion repair (0↔O, 8↔B, 5↔S, 2↔Z, …) when no clean token matches — the check digit gates every candidate. (10-assertion Node self-check.)
  - **Dealer-scoped match** — reuses the main app's logic (copied `getDealerScraperData_` + `buildVinDataMap_`) to look the VIN up in the chosen dealer's SCRAPERDATA; server re-match is authoritative.
  - **Client-side barcode / Data-Matrix decode first** (ZXing, loaded from CDN). The CDK windshield labels carry the VIN in a barcode (a 2D Data Matrix, or a 1D Code 39/128) — `vpTryBarcode` decodes 2D formats first, then 1D, and validates each decode as a real 17-char VIN (a stock-number barcode fails the check digit → ignored), passing a hit straight to `submitVinPhoto` (server skips OCR). Far more reliable than OCR'ing small/rotated printed VINs; falls back to OCR (and the user can always correct) when nothing decodes.
  - **Client-side image downscale** (canvas, longest edge ~3000px, JPEG q0.85) before base64 — large enough for OCR to read the small printed VIN, small enough for the `google.script.run` payload. (The first cut used 1280/0.7, which shrank the VIN below OCR legibility — the cause of the initial "didn't find the VIN" misses.)
  - **Submissions store** — one row per photo to a dedicated **`SF_LOT_SUBMISSIONS`** sheet (auto-created; flat/long, SQL-portable) + photos to a per-dealer subfolder under a dedicated Drive folder. `submitVinPhoto(dealerKey, base64, correctedVin, submissionId)` orchestrates (correction path updates the existing row, no new photo). `setupLotScannerResources()` (run once) creates the sheet + folder and logs their IDs.
- **New "VIN Inbox" view in the main app** (`ViewVinInbox.html` + `App.html` wiring + Code.gs **Section 32**). The office processor reviews pending submissions **grouped by dealer**, each with the photo thumbnail, the OCR'd VIN (editable → re-validate + re-match), valid/matched badges + matched vehicle data, and **Processed / Discard** actions; a per-dealer **"Copy valid VINs"** button copies the list to paste into Run Order. Server: `getVinSubmissions(filter)` + `updateVinSubmissionStatus(id, status, correctedVin)` (status allow-listed `pending|processed|discarded`), reading the shared `SF_LOT_SUBMISSIONS` sheet.
- **Connection model:** the two apps share **no runtime code** — the scanner connects to the main system purely by **shared data IDs** (reads `SF_DEALER_CONFIG` + `SF_SYSTEM_MASTER` SCRAPERDATA; writes `SF_LOT_SUBMISSIONS` + the photos folder, which the inbox reads). Reused helpers are deliberate copies. _Setup pending before live use: run `setupLotScannerResources()`, paste `LOT_SUBMISSIONS_SHEET_ID` into both projects, enable the Drive API service, deploy the scanner web app, and grant the lot crew access._

### Added — UI Settings (per-user nav layout) + mobile/responsive layer _(branch `feature/theme-presets`)_
- **New "UI Settings" view** (`ViewUiSettings.html`, under **System Settings**) — per-user display preferences that layer **on top of** the chosen theme. A **nav-layout** chooser (cards): **Left Sidebar**, **Top Rail**, **Bottom Rail** (new), **Windows Start Menu** (new — a bottom taskbar with a Start button that pops up the nav panel, plus a live taskbar clock `#startClock`), plus an **autohide** toggle (collapses the left sidebar to an icon rail that expands on hover). Persisted per Google account by **`getUiPrefs()` / `saveUiPref(key, value)`** (Code.gs, UserProperties `ui_nav_layout` / `ui_autohide`; fail-safe — an off-list nav layout falls back to `auto`, validated against `UI_NAV_LAYOUTS_`). Injected **pre-paint** as `window.UI_PREFS` and applied by **`UiPrefs.applyOverrides()`** (SharedUtils) — a user's explicit pick **overrides** the theme's `data-shell`; **"Auto" follows the theme**. The System Settings nav-group is now **collapsed by default**.
- **Mobile / responsive layer** (`SharedUtils.html` + `App.html` + the gridified views). **`data-viewport="mobile"` is set automatically at ≤760px** (a head pre-paint check + a `matchMedia` listener in SharedUtils). On mobile **every theme uses the Start-Menu taskbar nav** (`applyOverrides` forces `data-shell="start-menu"` regardless of theme/pref); the grid-skeleton views **stack to one column**; per-view mobile rules handle dense tables — generic tables get **horizontal scroll**, the Pipedrive **product table reflows to one card per type** (each `<td data-label>` renders its label via CSS `::before`), VIN Logs / Normalization tables **shrink-to-fit** instead of scroll, and Run Order switches to **full-page scroll** with a min-height VIN box. The **linear views (Norm, Field Codes) are deliberately not structurally gridified** (their table height is JS-computed). The Start-Menu taskbar uses a **48px left / 28px right inset** to clear iPhone rounded-corner curves (the Start button sits deepest in the bottom-left curve; the clock clears at 28px) — the `viewport-fit=cover` / `env(safe-area-inset-*)` approach was tried and reverted.

### Added — Theme system: reusable structural axes + grid-area page skeletons + "Windows XP" _(branch `feature/theme-presets`)_
- **Composable structural axes** so a single curated theme can reshape *layout and elements*, not just colors — while the picker stays one-pick ("Encarta is one complete idea"). A theme declares optional axes in its `Theme.themes` metadata; `Theme.apply()`/`reflectAxes()` write each onto `<html>` as `data-<axis>` (an axis the theme omits is **removed** → its default). Reflected **pre-paint** (the `reflectAxes(current())` call sits at the end of the `SharedUtils` script, which `App.html` includes before `#appRoot`), so the chosen layout paints right the first time — no flash. Theming is still a **single curated `data-theme` pick** persisted as a slug (`saveThemePreference`/`isThemeSlug_` unchanged). Axes (`Theme._axes`):
  - **`data-shell`** (App.html) — shell structure: `top-rail` (nav as a top bar) / `right-rail` (nav on the right). Default = left sidebar. The existing Top-Rail / Dark-Dense structural CSS was re-keyed off `data-theme` onto `data-shell`, so any palette composes any layout with zero duplicated CSS.
  - **`data-density`** (SharedUtils tokens) — `compact` / `spacious` type + space scale. Default = comfortable. (Dark-Dense's dense scale moved here.)
  - **`data-shape`** (SharedUtils tokens) — `sharp` (0-radius) / `flat` (no drop shadows). Default = rounded.
  - **`data-nav`** (App.html) — `icons` (collapse the rail to an icon strip that expands on hover/focus). Default = labeled.
  - **`data-arrange`** (NEW) — page-layout axis driving the grid-area skeletons below. **Deliberately not `data-layout`** — that attribute already lives on each `.view` root for content-width tiers and must not be overloaded.
- **Grid-area page skeletons (the big new capability).** Four views' top-level layout parents became `display:grid` with named `grid-template-areas`, each section assigned a `grid-area`, the **default template reproducing today's layout exactly (a no-op)**: ViewRun `.rv-body` (`"vin table rail"`), ViewHome `.home-scroll` (`"status" "wflabel" "cards" "dashhead" "dash"`), ViewVinLog `.layout` (`"main side"`), ViewImport `.import-cols` (`"left right"`). A theme rearranges a page by redefining the template under `[data-arrange="…"] #view-xxx` (reusable) or `[data-theme="id"] #view-xxx` (bespoke) — **no markup or JS change, backend-safe** (axes/skeletons never touch view JS or a `google.script.run` call). ViewPipedriveSettings `.ps-scroll` stays flex-column (dynamic card count, `order:`-able). The linear / height-calc-JS views (ViewNorm, ViewUtilities, ViewFieldCodes) are deliberately **not** gridified.
- **Element-size tokens** in base `:root`, defaulted to the current literals (no-op), so a theme can resize chrome with zero per-view CSS: `--shell-header-h:46px`, `--shell-sidebar-w:210px`, `--brand-fs:17px`, `--rv-vin-w:250px`, `--rv-rail-w:280px` (reuses `--col-form-side`) — now referenced by `#appHeader` / `#sidebar` / `.app-brand` / `.rv-body`. Some hardcoded font-sizes swapped to `--fs-*`.
- **New theme "Windows XP" (`luna`)** — the first showcase of the approach (metadata `{ arrange: 'desktop' }`, no shell axis). Palette/token block in `SharedUtils` (Luna blue `#316ac5` accent, beige `#ece9d8` controls, white client, Tahoma/Trebuchet system fonts — no CDN webfont, 3px radius, `--shell-header-h:30px`); a window-frame chrome block in `App.html` (blue-gradient title-bar header, rounded-top white window over a blue desktop `#appRoot`, Luna side panel, **green** taskbar footer, glossy grey buttons, sunken white inputs); added to the dark-logo lightening list. It visibly **rearranges two pages**: Home becomes a grid of large captioned desktop icons over the blue desktop (theme-agnostic `data-arrange="desktop"` block, reusable by any future desktop theme), and the Run Order rail moves to the **left** as an Explorer-style task pane — one line via the grid skeleton (`grid-template-areas:"rail table vin"`).

### Changed — CustomSelect dropdown hardening (mobile + cross-view) _(branch `feature/theme-presets`)_
- **`CustomSelect.enhance()` survives a select's inline `onchange` firing on iOS re-parent** (`SharedUtils.html`). Wrapping a `<select>` (insert wrapper → move the select into it) makes iOS Safari fire a `change` event mid-surgery, so any inline `onchange` ran before its view was initialized and threw → the enhancement reverted (the select stayed native on mobile). Fix: **detach the inline `onchange` attribute during the DOM move and restore it afterward**.
- **Grow-flex selects now fill their slot.** A `flex:1` select's computed `flex-basis` resolves to `0%`; the enhancer had copied that onto the wrapper as `0 0 0%`, collapsing the control (the "smaller dropdown" / truncated "Running As" symptom). Now a positive `flex-grow` → `1 1 <basis|0%>` (grows), only a real fixed basis (e.g. `0 0 220px`, Norm's map picker) is copied as a fixed slot, everything else fills `100%`.
- **Selects are re-enhanced on view show** (`navTo`) so a select rendered while its view was hidden (measured 0px) is corrected when the view becomes visible.
- **Shared native `<select>` base style** added; **`text-size-adjust: 100%`** pinned (`:root`) to stop iOS font-boosting from scaling identical-px dropdown text differently per container.

### Fixed — dropdown option padding + Pipedrive Settings domain label _(branch `feature/theme-presets`)_
- **"Tiny dropdown options" root cause** (`SharedUtils.html`). Five view scopes carry a wildcard `#view-xxx * { padding:0 }` reset (specificity 1,0,0) that beat the injected widget's class rules (`.cs-btn` / `.cs-menu li`, specificity ≤ 0,1,1) and **zeroed the CustomSelect widget's padding** — so its options rendered cramped. The widget now sets its own padding with **`!important`** (button + menu items) so a host view's blanket reset can't flatten it.
- **Pipedrive Settings "(unknown domain)" label** — `getPipedriveSettingsBootstrap` now returns `domain` (from `getPipedriveStatus`), so the "Connected to <domain>" label resolves instead of showing "(unknown domain)".

### Removed — cut palette themes + Cyberpunk shell scaffolding + "Close SilverFox" buttons _(branch `feature/theme-presets`)_
- **9 themes from the experimental set were dropped**, leaving 9 + Luna = **10**: kept **Light, Dark, Top Rail, Top Rail — Dark, Midnight HC, Encarta, Sage, Gruvbox Rail, Slate — Icon Rail**; removed **Dark — Dense, Cyberpunk, Solarized Light, Sepia, Slate (standalone), Solarized Dark, Nord, Gruvbox (standalone), Rosé**. The Gruvbox/Slate palette token blocks **stay** (now reused only by the `-rail` / `-icons` composed variants — the standalone `data-theme` selectors were dropped). The **Cyberpunk** shell block and the **Rajdhani** Google Font were removed.
- **Non-functional "Close SilverFox" buttons removed** — the App sidebar nav item plus three view-footer instances. `exitApp` is **kept** (it still backs the Run Order **Cancel** button, which runs the AppGuards before closing).

### Added — Run Order + VIN Logs + Import Data enhancements _(branch `feature/run-order-vin-table`)_
- **Vehicle URL column in the Run Order live table** (`ViewRun.html`) — an 8th column ("Link") added to the VIN data table. Found rows with a valid URL render an anchor ("Vehicle URL") that opens the listing in a new tab; rows with a blank or `*` URL show "—"; not-found rows show "—". `buildVinDataMap_` now maps SCRAPERDATA col U (index 20) as `url` on each entry.
- **VIN list popup in VIN Logs** (`ViewVinLog.html`) — each run row now shows a **Show VINs** button in the VIN count cell (only when `producedVins` is available). Clicking it opens a fixed-position overlay popup displaying the VINs for that run in a monospace read-only textarea, with a **Copy** button (fills to "✓ Copied" then resets) and a **Close** button; clicking the backdrop also closes it. Uses integer-index handler (`showVinPopup(idx)`) for apostrophe-safe lookup. No DOM reflow — all existing run-flow elements are unaffected.
- **"Browse Current Data" button and Current Data panel** (`ViewImport.html`) — a "Browse Current Data" button added to the Import form footer opens a fourth panel (`#currentDataPanel`) showing the current SCRAPERDATA snapshot. The panel provides **Location** and **Type** filter dropdowns that re-fetch on change. Results render as a scrollable table (VIN · Stock · Type · Year · Make · Model · Trim · Status · Price · Location · Link) capped at 3000 rows with a count note when the cap is reached (SCRAPERDATA is the combined all-dealer feed, so the cap only bounds the unfiltered "All Locations" view — a single dealer is never truncated). The vehicle URL renders as a clickable "URL" link. Backed by the new **`getScraperDataPreview(locationFilter, typeFilter)`** server function (Code.gs), which reads SCRAPERDATA, applies the optional filters, and returns `{ rows, totalCount, cappedAt, locations, types }`. Non-fatal: the function wraps in try/catch and returns an empty result on any error.

### Changed — Run Order bypass-checkbox relocated; topbar restructured _(branch `feature/run-order-vin-table`)_
- **"Bypass filtering rules" checkbox moved out of the top control bar** into the VIN zone (below the textarea), so adding/removing the `splitDealRow` for billing-split dealers (e.g. Mercedes-Benz of Creve Coeur) no longer shifts the button positions. The topbar is now two flex children: `.rv-topbar-inputs` (the 4 input rows — user select, dealer, Deal ID, Split Deal ID) and `.rv-topbar-actions` (the 3 buttons — Pre-fill CAO, Run Dealer, Cancel), so the action column never moves regardless of how many input rows appear.

### Added — Run Order live VIN table + Transcription retirement _(branch `feature/run-order-vin-table`)_
- **`getDealerVinData(dealerKey)`** (new client-callable, Code.gs) — returns a `{ "<VIN-UPPER>": {year, make, model, type, stock, status} }` map scoped to the selected dealer's current SCRAPERDATA inventory. Built by the pure helper **`buildVinDataMap_(rows)`** (converts the 2D SCRAPERDATA row array into the keyed map). Reuses `getDealerConfig_` + `getDealerScraperData_`; fail-safe `{}` on any error so the Run Order screen always loads even if the inventory read fails.
- **Live inventory table in the Run Order screen** (`ViewRun.html`). After a dealer is selected, the map is fetched once and held client-side. As VINs are typed or pasted, a **debounced lookup** checks each line against the map and renders a **`Year · Make · Model · Type · Stock · VIN · Status`** table row per VIN. A VIN present in the dealer's inventory shows its data; a VIN absent from the dealer (but maybe valid elsewhere) shows a red **"not in this dealer"** row. A **count strip** ("N VINs · X found · Y not found") updates with every keystroke. No round-trip per keystroke — the full dealer map loads once on dealer select.
- **8-theme compatibility** — the table and reserved right rail use tokens-only styling (no hardcoded colors); verified to reskin across all 8 themes (Light, Dark, Dark — Dense, Top Rail, Top Rail — Dark, Midnight HC, Cyberpunk, Encarta). Explicit **Encarta** coverage added for the new elements (beveled table header, sunken cells, Explorer-selection row highlight, sharp 0-radius container).

### Changed — Run Order layout redesigned to Option B _(branch `feature/run-order-vin-table`)_
- **Top control bar + VIN box + live table + reserved right rail.** The Run Order view is reorganized: a single **top control bar** holds all controls (Running As · Dealer · Log Note · Deal ID · Split Deal ID · Bypass · Pre-fill CAO · Run); the body below splits into a **narrowed VIN textarea** (left) next to the **live inventory table** (center/left), with a **reserved right rail** (right) that houses all existing run-flow elements — CAO rejection summary, progress bar with step messages and timer, and finalization cards / Add-to-VIN-Log. All existing element ids are preserved; no server function signatures, run/CAO/finalize logic, or `filtering_rules` behavior changed — pure layout and table addition.

### Removed — Transcription page _(branch `feature/run-order-vin-table`)_
- **`ViewTranscription.html` retired** — the view file, its sidebar nav item, and its `<?!= include_() ?>` in `App.html` were removed. The live inventory table in the Run Order screen subsumes the Found/Not-Found check: the table is dealer-scoped (rather than global), answers the same question at the point of need (while composing an order), and requires no separate navigation step. The **TRANSCRIPTION sheet tab** in SF_SYSTEM_MASTER is retained (unchanged).
- **`getTranscriptionVins()`** removed from Code.gs — no longer called by any view.

### Added — Themed dropdown enhancer (custom `<select>`) _(branch `experimental-themes`)_
- **`CustomSelect`** (`SharedUtils.html` + one `start()` call in `App.html`) progressively enhances every native `<select>` app-wide into a themed button + `<ul role="listbox">` — the generalized form of the theme picker. **Why:** a native `<select>`'s open list is OS-rendered and **can't be themed in the Apps Script web-app sandbox** (the same root cause as the theme-picker bug), so native dropdowns read light-on-light in dark themes and can't take the Encarta bevels. Now the open list is real DOM under our CSS, themed in every theme.
- **Never breaks a select:** the native `<select>` stays the value source — each pick sets `select.value` + dispatches a bubbling `change`, so all existing `onchange` logic runs untouched; every enhancement is `try/catch`-wrapped and **reverts to fully-native on any error**; `data-no-cs` opt-out + a `window.CS_DISABLED` kill-switch. Auto-applies via a debounced `#appContent` MutationObserver (catches dynamically-rendered selects); per-select observers handle option repopulation; selects are looked up by id elsewhere so wrapping them is safe. Menu is `position:fixed` (escapes `overflow:auto` clipping). Themes for free via `.cs-btn`/`.cs-menu` tokens. Fixes after live testing: the menu's own internal scroll no longer closes it; the wrapper fills its container so a select enhanced while its view was hidden (measured 0px) no longer truncates ("Running As"); the open list grows to fit the longest option.

### Added — "Encarta" theme (Windows 95/98 + 90s multimedia) _(branch `experimental-themes`)_
- **The 9th theme** (`SharedUtils.html` token block + `App.html` shell + a Pixelify Sans webfont). Reframes the app as a Win95 application window: navy gradient **title-bar** header, raised gray **chrome** sidebar, sunken white **client** content area. Inverts every default the app leans on — rounded pills/cards → **sharp 3D bevels** (`outset` raised / `inset` sunken), soft shadows → hard bevels, accent-fill active states → **navy Explorer-selection bars**, smooth motion → **instant/no animation**; plus chunky beveled `::-webkit-scrollbar`s, dotted focus rectangles, Tahoma (system stand-in for MS Sans Serif) + a pixel wordmark, `color-scheme: light`. **Component overrides** (`!important`, the legitimate top layer of intent for a theme) square + bevel the cards (`.filter-card`/`.home-card`/`.ps-card`), pills (raised when off, pressed-in when active — keeps per-type colour), toggles, and all buttons. Pure presentation, fully reversible. Limits (a theme can't change markup/JS): no working min/max/close window-control widgets, no Start button/taskbar, no true TreeView nav; a few id-scoped per-view "primary" buttons keep their fill colour but still go sharp + beveled.

### Added — Config-driven field codes + a Field Codes manager screen _(branch `experimental-themes`)_
- **The field-code → ORDERMATCH-column mapping is now config-driven**, so adding a CSV field code no longer needs a `Code.gs` edit + `clasp push` (`Code.gs` + new `ViewFieldCodes.html` + `App.html`). Previously the mapping lived only in the hardcoded `FIELD_TO_COL` constant; a new field code's CSV **header** came from the schema but its **data column landed blank** because `buildCSVSheet_` reads the data via `FIELD_TO_COL[code]` — and the script never reads the ORDERMATCH headers at runtime. (This is exactly the `PRICE_MAINLINE` symptom.)
- **`getFieldToCol_()`** (new, cached per execution, **fail-safe**) clones the `FIELD_TO_COL` constant — the protected floor — then overlays the **FIELD_CODES tab's new `ordermatch_col` column** for any row with a valid 1–100 column. Wrapped so it can never throw into a run; with an empty/missing column the resolved map equals the constant **byte-identical**. `buildCSVSheet_` resolves it once and reads `fieldToCol[code]`. Mirrors the earlier `FILTER_FIELD_INDEX` → `getFilterFieldIndex_()` refactor; the `FILTER_FIELD_INDEX`-style constant stays as the documented fallback.
- **Client-callable CRUD:** `getFieldCodeMappings` (effective merged list with a built-in / custom / overridden source per code), `saveFieldCodeMapping(code, colInput, description)` (accepts a column **letter or number**; validates; auto-creates the `ordermatch_col` header), `deleteFieldCodeMapping` (removes a custom code or reverts a built-in override), `openFieldCodes` (Classic fallback). `normalizeOrderMatchCol_`/`ensureFieldCodesOrderMatchColumn_` helpers.
- **New "Field Codes" screen** (`ViewFieldCodes.html`, under **System Settings**) modeled on the Normalization manager: a table (field code · ORDERMATCH column as "V (22)" · source badge · actions) with an add form (column accepts "V" or "22"), inline edit, and a context-aware **Delete** (custom) / **Revert** (built-in) action. `data-layout="data"` + `app-measure` (matches the responsive frame), `fc*`-prefixed helpers (shared-scope safety), apostrophe-safe inline handlers (index, not value), themed via tokens. Wired into `App.html` (include + System-Settings nav item + `NAV_TITLES`/`navTo` keep-open/`markPendingViews`). Verified: `node --check`, 32 backend unit tests (fail-safe + override/add/invalid cases), `<div>` balance, no cross-fragment collisions.

### Fixed — Theme picker readable in the web app + blank views regression _(branch `experimental-themes`)_
- **Theme picker replaced with a custom dropdown** (`App.html`, `SharedUtils.html`). The native `<select>` option list is OS-rendered, and the Apps Script **web-app sandbox iframe doesn't propagate `color-scheme`** to it, so the picker rendered **light-on-light (unreadable) in dark themes in the web app** (it was fine in the modal, where the scheme is honored). The native `<select>` is now a `<button>` + a themed `<ul role="listbox">` — ordinary DOM fully under our CSS, so it renders with the theme's `--surface`/`--text`/accent tokens identically in the modal **and** the web app, in every theme. Opens upward in the vertical sidebar, downward in the Top Rail top bar; full keyboard support (Enter/Space/↓ to open, arrows/Home/End, Enter to select, Escape/outside-click to close), `aria-haspopup`/`aria-expanded`/`aria-selected`. `Theme.initPicker`/`syncPicker` drive it; the Classic wrapper (no picker) is guarded. Apostrophe-safe inline handlers (index, not value).
- **`color-scheme` declared per theme** (`SharedUtils.html`): base `:root` (Light, + Top Rail) = `light`; the dark blocks (`dark`/`top-rail-dark`, `dark-dense`, `midnight`, `cyberpunk`) = `dark`. Makes the **other** native controls (scrollbars, checkboxes, the dealer/map/user `<select>`s) render dark in dark themes, and fixes the modal's native popups deterministically. (Can't fix the web-app `<select>` popup — hence the custom dropdown above.)
- **Restored three blank views** (`ViewRules.html`). The wide-screen responsive pass accidentally turned a self-closed `<div id="rulesStatus" class="empty"></div>` into an unclosed `<div …>` when adding the `app-measure` class, leaving `#view-rules` open. The browser then nested the next three included fragments — **Normalization, Utilities, Pipedrive Settings** — *inside* the Rules view, so they inherited its `[hidden]` and rendered blank (modal and web app alike). Restored the closing tag; verified all ten views are `<div>`/`</div>`-balanced.

### Changed — Theming: binary light/dark → extensible theme registry _(branch `experimental-themes`; not yet deployed)_
- **The light/dark switcher generalized into an N-theme registry module** (`SharedUtils.html`, `App.html`, `Classic.html`, `Code.gs`). Themes stay **pure presentation** — CSS custom-property (`var(--…)`) overrides plus optional `data-theme`-scoped layout rules, all selected by the single `data-theme` attribute on `<html>` — so the `google.script.run` backend calls (which live in view JS and never read CSS) **cannot be broken by a theme**, including a structural one. `Theme` is now driven by a `themes` registry (`{id,label}`): `current()` falls back to Light for an unknown/empty id; `apply/set/initPicker/syncPicker` replace the binary `toggle()` (`cycle()` was dropped as unused). The sidebar light/dark toggle is replaced by a **native `<select>` picker wrapped in a `<label>`** (the whole row — including the glyph — focuses the control; glyph `aria-hidden`, select `aria-label`). The no-flash head bootstrap (App + Classic) now keeps **any** saved theme id, only following the OS when none is set.
- **Server theme persistence generalized** (`Code.gs`): `getThemePreference` / `saveThemePreference` validate via one `isThemeSlug_` (`/^[a-z][a-z0-9-]{0,31}$/`) instead of the hardcoded `'light'|'dark'`. Fail-safe: a well-formed but unregistered id is ignored on read → OS fallback, so rolling back the HTML alone never leaves a broken stored pref.

### Added — Experimental themes (Dark — Dense, Top Rail, Top Rail — Dark, Midnight HC)
- **"Dark — Dense"** — a dense, blue-accent dark theme; the copy-paste template for new themes (`SharedUtils.html` token block + `App.html` shell rules). Demonstrates the **structural** axis: the sidebar becomes a right-hand rail (`#appRoot` `row-reverse`, 188px, border flipped), with the active-nav accent moved to the rail's inner (right) edge so the selection cue keeps pointing at the content it selects.
- **"Top Rail"** — a structural theme (inherits the Light palette) that flips the side rail into a horizontal **top bar** (`:root[data-theme="top-rail"]` in `App.html`: `#appRoot{flex-direction:column}`, `#sidebar` row layout, active marker → bottom underline, brand divider swapped, footer hidden). The **System Settings** group — which can't stack inline in a bar — becomes a CSS-only hover flyout (`.nav-group-items` absolute, revealed on `:hover`/`:focus-within`, its `data-theme` selector out-specifying the base `.collapsed` rule so the JS toggle goes inert). _Known ceiling:_ the flyout is mouse-driven because the whole app nav is `<div onclick>` (mouse-only) in every theme — keyboard nav-activation is pre-existing app-wide debt, not introduced here; the `:focus-within` path is kept so it's keyboard-reachable for free once nav items get `tabindex`.
- **"Midnight HC"** — a token-only high-contrast near-black palette (`SharedUtils.html`): `--bg:#000`, near-black surface stack, white text, deliberately visible borders (`#5e5e5e`/`#6a6a6a`, ≥3:1 on the dark surfaces), a punchy `#ff5a2c` accent with `--on-accent:#000`, and a thicker focus ring. Logo lightens via the shared dark-logo selector.
- **"Top Rail — Dark"** — the Top Rail layout **composed** with the Dark palette, with **no duplicated rules**: the structural block's selector was widened to a prefix (`:root[data-theme^="top-rail"]`) so it serves both `top-rail` and `top-rail-dark`, and the new id was added to the Dark token block's selector so it inherits the Dark palette. Demonstrates structure × palette composition through the registry — adding the variant was one registry line + two selector widenings + a logo-selector entry.
- Adding a theme remains: push `{id,label}` to `Theme.themes` + add its `:root[data-theme="<id>"]` block(s); the picker and per-account persistence pick it up automatically. Gated by `test-verifier` (token resolution, no orphaned `data-theme`, no cross-fragment collision, flyout specificity) and a `ponytail-ux` review (Midnight contrast + the Top Rail flyout) before commit.

### Fixed — Top Rail scroll
- **Pages couldn't scroll in the Top Rail themes.** Flipping `#appRoot` to `flex-direction:column` made the main pane (`#appMain`) grow to full content height — `body{overflow:hidden}` then clipped the overflow instead of letting `#appContent` scroll. The base `#appMain` only sets `min-width:0` (what the default **row** layout needs); the column layout also needs `min-height:0`. Added `:root[data-theme^="top-rail"] #appMain{min-height:0}` (covers both Top Rail variants via the prefix), restoring the height chain `#appRoot`(100vh,column) → `#appMain`(flex:1,min-height:0) → `#appContent`(flex:1,min-height:0) → views scroll.

### Added — "Cyberpunk" super-experimental theme
- **A full neon-HUD reinvention** (token + shell + one webfont; `SharedUtils.html` + `App.html`, no Code.gs). A radical departure from the brand themes, still **pure presentation** (no markup/JS/backend change, fully rolls back). (1) **Token block** `:root[data-theme="cyberpunk"]`: deep blue-black surfaces (`#05070d`→`#1a2233`), **bright** body text (`#e6f7ff`) with neon reserved for accents/headings/borders/active (the cyberpunk readability trap, avoided), neon-cyan accent (`#00eaff` + dark `--on-accent`), neon semantics (`--danger:#ff3355` reddened so errors still read "stop", `--warning:#fde047`, `--success:#39ff14`, `--info:#b14dff`) + neon type pills with dark `--on-type`, sharp `--radius:2px`, cyan **glow** `--shadow`/`--focus-ring`, and **Rajdhani** HUD type. (2) **Shell block** (`App.html`): uppercase letter-spaced nav/brand/header, cyan `text-shadow`/`box-shadow` glow on brand/active/hover/header + neon-tube borders on `#sidebar`/`#appHeader`, and a faint cyan CRT **scanline** `#appContent::after` overlay (`pointer-events:none`). Views inherit the dark palette via their existing `#view-xxx{background:var(--bg)}` roots (so it's neon-on-dark throughout, like the other dark themes — the interim `.view{#fff}` guard is overridden by ID specificity). (3) Rajdhani added to the existing Google-Fonts `<link>` (additive — applies only when this theme sets `--font-*`). **Gated** by `test-verifier` (all static checks pass) + a `ponytail-ux` review: WCAG contrast verified (text ≥4.5:1, borders ≥3:1 on the dark surfaces — `--text-muted`/`--border`/`--border-2` were bumped to pass); review fixes applied = redder danger, nav tracking `.1em`→`.05em` (long sidebar labels), dropped the magenta aura + the unused Share Tech Mono font. (A review claim that views render white was checked against the fragments and **disproved** — all 9 carry themed `#view-xxx` roots.)

### Added — Web App entry point (full-screen browser, no modal)
- **`doGet(e)` web-app entry** (`Code.gs`) serves the **same** SilverFox App full-screen in a browser tab at the deployment's `/exec` URL — breaking free of the 1400×900 `showModalDialog`. It **reuses everything unchanged**: `App.html` + all views + every server function + `google.script.run` + the theme system (the shell is already `#appRoot{height:100vh}`, so it fills the viewport). **Additive** — the menu/modal (`openApp`) still works; this is a second door to the same app, fully reversible. (1) `doGet` mirrors `openApp`'s template setup (`initialTheme` + a new `appMode` flag) and returns the evaluated `App` with a title + responsive viewport meta. (2) `App.html` carries `data-mode="<?= appMode ?>"` on `<html>` (`modal` vs `webapp`); in `webapp` the **Close** item is hidden (`#navClose`) since a browser tab has no host dialog to close, and `exitApp` guards `google.script.host.close()` accordingly. (3) `appsscript.json` declares `webapp: { executeAs: "USER_ACCESSING", access: "DOMAIN" }` — each user runs as themselves, so per-user `getUserProperties` (theme, last-user) and the bound-spreadsheet `getActiveSpreadsheet` resolve per-person exactly as in the modal. **Deploy step is separate** (Apps Script *Deploy → Web app*, or `clasp deploy`) and is what mints the URL; first visit prompts each user to authorize the existing scopes (no new scopes added). _To verify live:_ the `getActiveSpreadsheet()` call sites (bound → SF_SYSTEM_MASTER) behave identically under the web-app context.

### Changed — Wide-screen responsive frame for full-screen web-app mode
- **The app now reads as a designed product at any width** (`SharedUtils.html` + `App.html` + all 10 view fragments). The SPA was tuned for the fixed 1400×900 modal and had **zero `@media` rules / no content max-width**, so at full-screen webapp width (1920/2560, or a resizable installed standalone window) content looked like "the modal, stretched" — fixed 440px form columns stayed small while the flexible side ballooned (a VIN textarea reached ~1440px), and number tables let columns auto-size and jump. **Pure CSS/markup; no backend, no logic, fully reversible. The locked 1400×900 modal is byte-identical** — every rule is gated behind `min-width:1500px` (the 1500 gate sits deliberately above 1400 so chrome rounding can't tip the modal into the wide rules). (1) **Mechanism:** new layout-measure tokens in base `:root` (`--measure-form` 880 / `--measure-form-wide` 1280 / `--measure-data` 1680 / `--gutter-wide` 48 / `--col-form-side: clamp(360px,32vw,440px)` — resolves to 440 at the modal). Each view root declares a `data-layout` tier and its content wrapper(s) carry an `.app-measure` marker; at ≥1500px the wrapper caps to its tier and `margin-inline:auto` centers it (extra space → calm gutters), `padding-inline` gutters at ≥2100px. The selector is `.view[data-layout] > .app-measure` (attribute only ever on a view root + marker on a direct child) so it can't leak in the shared CSS scope. **Width-gated, intentionally NOT `[data-mode]`-gated** — the installed standalone window benefits too; the modal is excluded by width alone. (2) **Tiers (Hybrid philosophy):** FORM views cap tight (Utilities 880; Run/Rules/Import/Pipedrive Settings/Data Sources/Transcription 1280); DATA views use the width but stay bounded (Home/VIN Logs/Normalization 1680). Flat multi-child views (Rules 4 rows, Norm 5 rows) tag each content row with the same measure so they stay column-aligned; Norm's `sizeNormTable()` height math is unaffected (it measures heights, not widths). (3) **Per-view internals:** Run's split column → `--col-form-side`, VIN textarea capped 1100px; VIN Logs runs table → `table-layout:fixed` + static 40/26/14/20% columns + ellipsis + `tabular-nums`; Home card grid capped `minmax(215px,260px)` + `tabular-nums` on the dashboard tables. Home's dashboard tables deliberately keep auto layout (dynamic per-section column counts — fixed columns would risk truncating real data; the `--measure-data` cap handles the stretch). _Verify:_ `clasp push`, confirm the modal first/last, then resize the `/exec` webapp narrow→1400→1920→2560 across all views under dark / top-rail / cyberpunk.

---

## [1.0] — GAS ShortCut OPS 1.0 (2026-06-25)

The system formerly versioned **SilverFox V2 (1.0–2.13)** is hereby released as **GAS ShortCut OPS 1.0** — the stable, deployed production baseline. `main` is the single deployed branch; everything below is live on it (deployed via `clasp push`). The version-history rows 1.0–2.13 that follow are retained as the historical record. Subsequent changes accumulate under `[Unreleased]` above.

### Changed — Dealer Rules + Transcription UX
- **Dealer Rules editor de-cluttered with tabs + collapsible advanced sections** (`ViewRules.html`). The two stacked full-width panels are now **top-level tabs** (`Filtering Rules | Pipedrive`) — only one shows at a time via the `[hidden]` attribute, each tab carries an "unsaved" dot wired into the existing `updateFilterDirty`/`updatePipedriveDirty` choke points, and switching keeps each panel's DOM + JS state so edits are never discarded (the app's hidden-views pattern). New `rules`-prefixed helpers `rulesTab()` / `rulesHelp()` (shared-global-scope safe per LEARNINGS). **Dual-Site Source Split** and the Pipedrive overrides are now native `<details>` **collapsed by default**, auto-expanding only when the loaded dealer actually has that config — derived from the model on every render so the state survives `pdDealerBody` rebuilds. The dense per-section hint paragraphs moved behind small **ⓘ info toggles** next to each section label. The former separate **"Deal-Field Overrides"** + **"Overrides (optional)"** blocks are **merged into one "Per Dealer Overrides"** disclosure (the per-group Active toggle stays outside it, auto-expand = any non-global field override OR any deal-default set). Tabs, help buttons, and disclosure summaries all gain `:focus-visible` rings (keyboard-accessible — closes part of the earlier UI-audit gap). **No `google.script.run` call, element id, `filtering_rules` JSON key, Pipedrive rows/productMap shape, or dirty-flag semantic changed** — pure IA/markup/CSS/JS-helper restructure of one view.
- **Transcription results now list newest-first** (`ViewTranscription.html`). Typed/pasted VINs render with the **most recently entered at the top**, so the latest Found / Not-Found result is always visible without scrolling a long list (previously appended at the bottom, hidden below the fold). Found/Not-Found counts are computed across every line as before; the 500-line render cap now keeps the **most recent** 500 ("Showing the most recent 500 of N").

### Added — Dealer Rules "Discard Changes"
- **"Discard Changes" on the Dealer Rules screen** (`ViewRules.html`): a per-panel button beside each Save button (Type Rules and Filtering Rules independently) that reverts that panel's unsaved edits back to the saved dealer config. `discardTypeRules()`/`discardFilterRules()` re-fetch `getDealerRulesData(currentDealerKey)` and re-apply ONLY their own panel (`typeRules`+`renderTypeRules()` / `applyFilteringRulesToUI()`), resetting just that panel's dirty flag — the other panel's edits are untouched. Each button is disabled unless its panel is dirty (wired via `updateTypeDirty`/`updateFilterDirty` + `disableSaveButtons`; `loadDealerRules` resets them on dealer switch), guards with `confirm()`, and re-enables on failure for retry. Reuses a tokens-only `.btn-secondary` style (themes correctly in light + dark).

### Added — Lot Sherpa visual redesign + theming
- **CSS design-token system + light/dark theming, end-to-end.** A Lot Sherpa brand restyle of the whole App. `SharedUtils.html` (include\_()-d first by both shells, so tokens reach every `#view-xxx` rule and the Classic fallback) defines the single source of truth: `:root` (Light) + `:root[data-theme="dark"]` (a neutral black→grey surface stack `#121214`→`#313137`, reserving the warm brand oranges — Coquelicot `#fd410d` accent, Coral hover, Rufous pressed — for accents only). Semantic, type-pill, type-scale, and space-scale tokens; **Poppins** (headings) + **Montserrat** (body) via Google Fonts. A new `Theme` helper (apply/toggle/current) persists the choice on UserProperties (`app_theme`) via new Code.gs `getThemePreference()` / `saveThemePreference()` (mirrors `getLastSelectedUser`); `openApp`/`openViewStandalone_` inject `initialTheme` into the template and a head FOUC script keeps the injected pref or follows the OS before first paint; `getAppBootstrap` returns `appTheme`. A sidebar sun/moon toggle calls `Theme.toggle()`. Default Light, follows OS on first run, remembers the user's choice.
- **All 9 view fragments migrated from ~506 hardcoded colors to tokens** (`ViewHome`, `ViewRun`, `ViewImport`, `ViewNorm`, `ViewRules`, `ViewVinLog`, `ViewTranscription`, `ViewUtilities`, `ViewDataSources`) — each gets a themed root (`#view-xxx { background:var(--bg); color:var(--text) }`); the Google-blue accent is replaced by Coquelicot orange throughout; Arial → Montserrat. Type pills repointed to `--type-new/po/cpo/cpoel`; Home dashboard banner/TOTALS-row inversion and VinLog SPLIT badge re-tokenized. (An interim `.view` light guard added during migration is now superseded by the per-view roots.)
- **SilverFox fox-emoji replaced by the real logo** — the supplied logo (Asset 68) rendered as an alpha silhouette and embedded as a base64 CSS `mask-image` on the sidebar brand mark, so `background-color` themes it cleanly (neutral dark-grey in light mode, light silver in dark mode; eye sockets read as negative space). The "SilverFox" wordmark text stays beside it.
- **Dealer Rules screen redesign** (`ViewRules.html`): the cramped two-column Type | Filtering split replaced with **stacked full-width panels** (whole view scrolls as one column; sticky section title bars; each panel keeps its own Save). The **Exclude-from-CAO pills moved directly under Allowed Types** (both are type pickers). The **Add Rule form redesigned** to read as a sentence ("When type is → Use CSV schema / UTM medium", orange arrow connector; fixed-width selects so it can't overflow its panel). Filtering sections laid out as a **responsive card grid** — Flags / Allowed Types / Exclude from CAO / Exclude Status as four equal-height columns (row 1), Price Range + Seasoning side-by-side and height-matched (row 2), with Targeting Rules and Dual-Site Source Split as full-width cards below.
- **Two pre-existing layout bugs fixed in passing:** Home dashboard bottom rows were clipped/unscrollable (`.home-scroll` missing `box-sizing:border-box`); a long UTM-medium string pushed a Type Rules card past its panel and shoved the Remove button out of reach (`min-width:0` on the rule field/grid so it truncates with an ellipsis).

### Fixed — import health
- **Health baseline read is now deterministic.** Added `SpreadsheetApp.flush()` between `writeImportStats_` (which appends the current import's IMPORT_STATS rows) and `checkImportHealth_` (which immediately reads history back via `getLastRow()` + a tail window). Without the flush a stale `getLastRow()` could shift the `HEALTH_TAIL_ROWS` window and make the baseline non-deterministic. The flush sits outside both functions' try/catch so their non-fatal isolation is preserved. (Hardening surfaced while investigating a "health on merge" report — not the fix for that symptom; the merge path already computes review + health on the final merged dataset.)
- **The "Location missing from this import entirely" check now compares against only the most-recent prior import, not the whole 2,000-row history tail.** When the scraper feed renames a location (e.g. "BMW of West St Louis" → "BMW of West St. Louis"), the old name lingers in the history tail and was exact-string-flagged "missing" on *every* import forever (current data only ever carries the new name, so more data could never clear it). Now `checkImportHealth_` builds a `{timestamp: {location: true}}` map of locations that carried real inventory (`total > 0`) per prior import, finds the latest timestamp `< currentTs`, and flags a location "missing" only if it was present in *that* import but is absent now. A renamed/retired feed name ages out after one import; a genuine same-name disappearance is still caught. Only the missing-location block changed (drop/zero/missing-field checks, the non-fatal try/catch, and the 13-col read untouched); unit-tested both directions.

### Fixed — UI
- **Run Order screen made readable in dark mode** (`ViewRun.html`). Two patterns the tokenization pass had missed: (1) form controls (Running-as / Dealer selects, Pipedrive + Second Deal ID inputs, the VIN textarea, finalization-card Deal ID inputs) set a border but no color/background, so they fell back to the UA near-black default that ignores `data-theme` — dark text on a dark control; added `background: var(--bg); color: var(--text)`. (2) colored-fill buttons used `color: var(--bg)`/white → dark text on the orange fill in dark mode; remapped Finalize / Run Dealer → `var(--on-accent)` and Add to VIN Log → `var(--on-success)`.

### Config (live sheet edit — not a git commit)
- **BMW of West St. Louis `scraper_location_name` corrected** in `SF_DEALER_CONFIG → DEALERS` col J (cell J6). The feed renamed the location to "BMW of West St. Louis" (with a period) but col J was "BMW of West St Louis" (no period); the exact-match miss made `getDealerScraperData_` pull zero inventory for BMW (CAO/runs broken) and triggered the false import-health warning the fix above ages out. Set J6 to "BMW of West St. Louis". A full audit of all 29 active dealers (config-rules-reviewer subagent) found BMW was the **only** definite drift — Serra Honda O'Fallon and CDJR of Columbia ("Joe Machens Chrysler Dodge Jeep Ram") config values DO match their feed names; 12 dealers were unconfirmed only because they weren't in the latest import.

### Chore
- **Project subagents added** under `.claude/agents/` — `frontend-specialist`, `backend-specialist`, `config-rules-reviewer`, `test-verifier`, `docs-curator` (+ a test-verifier note on Windows `fs.readdirSync` vs `ls`). Dev tooling only; not part of the clasp deploy.

### Added — `feature/frank-leta-dual-site` (merged to main June 2026)
- **Dual-site dealer support (Frank Leta main site + AutoLoanPro) — one order, two CSVs.** New optional **`source_split`** key in `filtering_rules` (col W): `{ "group_name": "AUTOLOANPRO", "url_contains": "autoloanpro" }`. A single Frank Leta run produces **one billing sheet and one Pipedrive deal**, but the matched cars are split into **two CSV outputs** — `CSV` (main site) + `CSV_AUTOLOANPRO` (subprime) — by whether the Vehicle URL contains the marker (`buildCSVSheet_` gains a `sourceSplit` param; QR/UTM/RUN_LOG unchanged). The single BILLING sheet gains a **"BY SOURCE (QTY PER SKU)"** section breaking the matched count down per source × type (`Main Site — PO`, `AutoLoanPro — PO`, … + per-source totals) so the correct quantity per SKU can be entered in the one Pipedrive deal. Labels are source-prefixed so they never collide with `readBillingTotals_`'s RUN_LOG type totals. **Configurable in the UI:** the Dealer Rules editor's Filtering tab gains a "Dual-Site Source Split" section (enable toggle + group name + URL-contains) that reads/writes the `source_split` key (`ViewRules.html` only — `source_split` added to `FILTER_MANAGED_KEYS`; emitted only when enabled and both fields filled; no server change). The "check main first, then AutoLoanPro" waterfall is resolved at **import**: `dedupeScraperRows_` now auto-keeps the **main-site** listing when the same VIN appears with a main URL and a marker URL **within a configured dealer's Location** (`getSourceSplit_` / `getSourceSplitLocations_`) — automatic, order-independent (works no matter which feed is imported first or in separate merges), and **scoped by Location so no other dealer's import is affected**. Fail-safe: with no `source_split` configured (or no marker URLs in the data) behavior is byte-identical to today. Activation requires adding `source_split` to Frank Leta's col W. (Built after the Data Sources feature, per plan; deferred originally for it.)

### Added — `feature/data-sources` (deployed + merged to `main` June 17, 2026 — tag `stable-post-targeting-rules`)
- **Configurable data sources — header mapping + new columns.** New **Data Sources** sidebar screen (`ViewDataSources.html`): pick a dealer + a **named source** (import format) + a sample CSV, map each file header to a canonical column (pre-filled from the saved mapping + exact-name match; VIN required), and **Save Mapping**. The normal **Import** screen resolves saved headers as aliases (global union — the scraper's canonical headers are unaffected), so a feed with different labels/order lands in the right columns automatically.
  - **Multiple sources per dealer (no clobbering):** `SOURCE_MAPPINGS` is keyed per `(dealer, source_name)` — a dealer can have several import formats (e.g. its scraper feed *and* an internal-system CSV), each mapped independently; saving/deleting one never touches another. Server: `getSourcesForDealer`, `getSourceMapping(dealer, source)`, `saveSourceMapping(dealer, source, json)`, `deleteSource`; `getHeaderAliasMap` union unchanged.
  - **Declare brand-new columns (schema growth):** a **"＋ Add new column…"** dropdown entry calls `addSchemaColumn(label)` — appends a row to a `SCHEMA` tab (seeded with today's 21) and widens SCRAPERDATA by one column (**append-only**, so every fixed index ≤ col U is untouched). New columns are **store-only** (captured/deduped/written by the import, but not in the ORDERMATCH QUERY / CSV / filters / stats until separately wired). Column count is now driven by `getSchemaColCount_()` (cached `getDataSchema_`) at every master-import site; the run path stays at the base 21. **Prerequisite:** the scraper timestamp is relocated out of `SCRAPERDATA!W1:X1` into a dedicated **`META`** tab (so columns can grow past col V without colliding) — `fillScraperDateTime`/`computeImportToken_`/`getAppHomeStatus`/`getTranscriptionVins`/`onEdit` all updated via `getTimestampMeta_` (META-first, W1:X1 fallback pre-migration).
  - **Deploy gating:** the mapping half is additive/fail-safe; the schema-growth half mutates the live SCRAPERDATA schema + the timestamp, so it ships in a maintenance window with Version-history backups and the recorded original `W1:X1`. Fully backward-compatible until a column is actually added.
  - **Testing-round follow-ups:** (a) Data Sources screen now **shows/edits a saved mapping without re-uploading a file** (`getSourceMapping` returns the ordered original-case headers) and the source picker exposes view/delete; (b) **targeting-condition Field dropdown reads the whole data schema** — `FILTER_FIELD_INDEX` replaced by a cached, schema-driven `getFilterFieldIndex_()` so conditions can target **any** column incl. newly-added ones (`getDealerScraperData_` now reads full width for filtering; `pasteScraperData_` slices back to the base 21 for the output doc); (c) new **Require URL** flag (reject vehicles with no Vehicle URL, reason `no_url`); (d) new **`drop_on_import`** condition operator + a per-dealer, Location-scoped import drop pass (`getImportDropLocations_`/`dropRowsOnImport_`, runs before dedup) — used to **drop subprime cars from a dealer's direct feed on import** (so they never pollute the dealer's data or flag conflicts); the import review reports the dropped count.

#### Changed — Targeting Rules: unified IF (nested AND/OR) THEN action engine (replaces `conditions`)
- **The "Targeting Conditions" table in the Dealer Rules editor is replaced by a nested rule builder.** Each rule is **IF** (conditions combined with nested **AND/OR** groups) **THEN** an *action*: **Drop on import**, **Exclude from CAO**, or **Exclude from orders**. This folds the shoehorned `drop_on_import` **operator** into a first-class **action** and lets a single rule target on multiple conditions at once (`(A AND B) OR C`). **Only that section changed** — Allowed Types, Exclude Status, Require flags, Price Range, Seasoning, the **Exclude-from-CAO pills** (`cao_exclude_types`), and Dual-Site Source Split are all untouched (the pills stay as the simple, ease-of-use path; the rule builder is the advanced path).
  - **Data model:** new **`targeting_rules`** key in `filtering_rules` (col W) — an array of `{ action, group }` where a `group` is `{ match: "all"|"any", children: [ {field, op, values} | nested group ] }`. Replaces the flat `conditions` array and its `applies_to` (now expressed as a `{type, in, […]}` condition AND'd into the group).
  - **Engine (Code.gs):** `evaluateCondition_` refactored into **`conditionMatches_`** (raw predicate) + **`groupMatches_`** (recursive AND/OR) + **`ruleMatches_`**. Polarity flips from *inclusion* ("keep if it matches") to *exclusion-on-match* ("if it matches, act"), so the predicate now **fails SAFE** (unknown field/op, empty values, unparseable number, empty group → **no match → no exclusion**), the opposite of the old fail-open — a config typo can no longer mass-exclude a dealer's inventory. New ops **`gt`/`lt`** added (the migration's `gte`→`lt` / `lte`→`gt` inversions need them); the `drop_on_import` **op** removed from `FILTER_OPS` (now `TARGETING_ACTIONS`). `applyFilteringRules_` applies `exclude_order` rules in both CAO + run phases and `exclude_cao` rules in CAO only (Bypass still overrides per run); `getImportDropLocations_`/`dropRowsOnImport_` now evaluate `drop_on_import` **action** rules through the same nested engine. `getDealerFilterRules_` returns `targetingRules` (drops `conditions`, keeps `caoExcludeTypes`); `getRulesEditorBootstrap` returns `filterActions` + `gt`/`lt` ops.
  - **UI (`ViewRules.html`):** recursive builder — client `targetingRulesModel` is the source of truth (mutate-on-edit, re-render on structural ops, Values input updates in place to preserve focus); per-rule Action dropdown, per-group ALL/ANY toggle, `+ Condition` / `+ Group`, nested removal. `FILTER_MANAGED_KEYS` swaps `conditions`→`targeting_rules` (and now lists `require_url`); a not-yet-migrated dealer's legacy `conditions` key is dropped on load so it can't round-trip as an inert passthrough.
  - **Migration (done June 17, 2026):** the **4 dealers** with a `conditions` key were rewritten — **Pundmann Ford, Bommarito Cadillac, Dave Sinclair St. Peters, Frank Leta Honda** — preserving exact behavior (incl. missing-price/year → still kept). Mazda of Columbia (only `cao_exclude_types`) untouched. **Verified live** after `clasp push`: full-sheet check confirmed 0 stale `conditions` keys and `drop_on_import` only as Frank Leta's action; 25 behavioral-equivalence assertions against the deployed engine; UI round-trip in the Dealer Rules editor. Exact before/after JSON + rollback steps: **`docs/targeting_rules_migration.md`**.

### Changed
- **Run Order: stackable VIN fills + automatic submit de-dup.** "Pre-fill from CAO" now **appends** instead of replacing, and a new **🔍 Fill from Transcription** button (next to it) appends the VINs entered in the Transcription view — so CAO and manual/transcribed lists can be combined into one order (press both; neither clears the box). On submit, the order VIN list is **de-duplicated** (case-insensitive, order-preserving) both client-side (with a toast noting how many duplicates were dropped) and server-side in `pasteVinsAndRun` (guarantees it regardless of entry path), so a VIN can never be ordered twice. Transcription tab moved up the sidebar to sit just under Run Order.

### Added
- **In-app Transcription tab — live "Found / Not Found" VIN check.** New **🔍 Transcription** sidebar view (`ViewTranscription.html`) mirrors the TRANSCRIPTION sheet's ARRAYFORMULA without leaving the app: paste/type VINs (one per line) and each is checked **instantly client-side** against the current inventory. New `getTranscriptionVins()` returns the deduped, normalized set of SCRAPERDATA col-A VINs (+ last-import timestamp); the view loads it once on open into a `{VIN:1}` index and re-checks on every keystroke (no per-keystroke round trip), showing a running Found/Not-Found tally and a per-line badge list. A **Refresh** button re-pulls the set after a new import.
- **Live Dashboard on the App Home page + Utilities moved to its own sidebar page.** Home now renders the DASHBOARD sheet (Inventory Snapshot + TOTALS, Run Log Summary, Most Recent Run, Runs By Dealer) below the workflow cards, via a new `getDashboardView()` server function (returns the tab's display values) and a client renderer that stacks each section as a styled table. It **reloads on every visit to Home** (`VIEW_SHOWN`) and has a manual **Refresh** button, so the user can check current numbers between order runs without closing the app — the run sections are formula-driven over RUN_LOG, so they reflect freshly finalized runs. The five **Utilities** buttons moved off Home into a new **`ViewUtilities.html`** sidebar page (🔧 Utilities); the Home status strip is now derived from the dashboard's "Last Import" row (one round-trip instead of a separate `getAppHomeStatus` call). App shell updated: include, sidebar item, `NAV_TITLES`.

### Fixed
- **Import conflict cards were hiding the "New" column.** The VIN-conflict resolution panel showed only the *Existing* side of each conflict — the *New* column was clipped out of view, so users couldn't compare the two occurrences. Cause was a CSS regression from the 1400×900 layout rework (`0c7f126`): `#conflictList` became a 2-column grid, halving each card's width, and the `overflow:hidden` card + default `table-layout:auto` table (with a fixed 130px Field column) pushed the third column past the clipped edge. Fix: `#conflictList` back to a single full-width column, and `table-layout: fixed` on `.conflict-table` so Field/Existing/New always get allocated width and long values wrap instead of clipping. Render logic, dedupe engine, and conflict count are unchanged.

### Performance — `feature/app-shell` efficiency sweep
- **One bootstrap call per App session** — new `getAppBootstrap()` returns dealers + user profiles in a single execution; the App prefetches it while the user is on Home (shared `AppData` latch in SharedUtils), so Run Order and VIN Logs first visits populate instantly instead of firing three separate cold-start executions. Merge-mode caption now notes that Merge never removes sold vehicles (run a Main Import periodically).
- **Import path trims** — DASHBOARD data-row formatting batched from ~500 per-row range ops to 7 block ops per refresh (`setBackgroundObjects` matrix for the stripes); column widths/frozen rows only set on first layout; `groupRowsByLocation_` switched from O(n²) `concat` re-copying to `push.apply` per bucket; `checkImportHealth_` reads only the last 2,000 IMPORT_STATS rows (rolling baselines need far less — keeps the read constant-time as the tab grows).
- **Early-exit recalc waits** — the fixed post-formula sleeps (ORDERMATCH up to 3.5s, LINKBUILDER up to 2s) are now 250ms polls via new `waitForRecalc_` that exit as soon as the QUERY spill / last link formula materializes; worst case unchanged. Saves ~1–4s per run.
- **Parallel QR uploads** — `generateQRCodesParallel_` now uploads all PNGs via parallel multipart requests to the Drive REST API (`UrlFetchApp.fetchAll`, 50/batch, per-file DriveApp fallback on errors) instead of one sequential `createFile` per PNG. Expected 6–24s → ~1–3s per run.
- **QR folder hygiene + batch Drive operations (the "minutes/hangs" fix).** Dealer QR folders accumulated every run's PNGs forever (duplicate filenames included); `abandonRun` then iterated the entire folder with one sequential `setTrashed()` per file (~120ms each — 60+ seconds at a few hundred files). Now: (1) the dealer's QR folder is **auto-cleared at run start** (old PNGs → Drive trash, 30-day recovery) so folders only ever hold the current run; (2) new `trashFilesParallel_` batch-trashes via the Drive REST API with `UrlFetchApp.fetchAll` (100/batch) — `clearQRFolder_` and abandons complete in ~1–2s regardless of file count; (3) `generateQRCodesParallel_` returns the created **file IDs**, carried on `pendingRuns` entries, so `abandonRun(dealerKey, outputDocId, qrFileIds)` trashes exactly this run's files by ID (legacy name-scan kept as fallback).
- **Spreadsheet-handle caches**: `getMasterSS_()` / `getVinLogsSS_()` mirror the existing `getConfigSS_()` single-open-per-execution pattern; all 14 scattered `openById(MASTER_SHEET_ID/VIN_LOGS_ID)` call sites routed through them (saves ~0.4–1s on executions touching these docs more than once; `getActiveSpreadsheet()` sites intentionally untouched per LEARNINGS).

### Added — `feature/app-shell` (the SilverFox App SPA — merged to `main`)
- **Run Order view migrated (commit 7) — all five views now live in the App.** `DealerSelector.html` → `ViewRun.html` fragment (incl. the new split-deal + post-run finalization flow): scoped CSS, run-prefixed ids/helpers, lazy `initRunView`. **Cross-view jump:** "Update VIN Log" now switches to the VIN Logs view with the dealer preselected — pending finalization cards **survive** the jump (hidden views keep their state; the old dialog swap destroyed it). Run-side `AppBusy`: a run blocks imports and vice-versa; close guards cover live runs and un-finalized cards; Cancel/Close routes through the shared guarded `exitApp()`. Classic "Run Dealer..." serves the same fragment.
- **Dealer Rules view migrated (commit 6)** — `RulesEditor.html` → `ViewRules.html` fragment: CSS scoped under `#view-rules` (root gets `position:relative` so the loading overlay covers only this view), `status`/`dealerSelect` → `rulesStatus`/`rulesDealerSelect`, `setStatus`→`setRulesStatus`, shared `escHtml`, lazy `initRulesView` (bootstrap), and a close guard for unsaved `typeDirty`/`filterDirty` edits. Classic "Edit Dealer Rules..." serves the same fragment.
- **VIN Logs view migrated (commit 5)** — `VINLogUpdater.html` → `ViewVinLog.html` fragment: CSS scoped under `#view-vinlog`, `status`/`dealerSelect`/`vinCount` → `vinlogStatus`/`vinlogDealerSelect`/`vinlogVinCount`, `setStatus`/`updateVinCount` → `setVinlogStatus`/`updateVinlogVinCount`, lazy `initVinlogView` (dealer load + listeners), Close → guarded `exitApp()`. New `vinlogPreselectDealer(key)` for the upcoming Run→VIN Logs cross-view jump (stashes the key if dealers are still loading). Classic "Update VIN Log..." serves the same fragment.
- **Import view migrated (commit 4)** — `ScraperImport.html` → `ViewImport.html` fragment: CSS scoped under `#view-import`, `status`→`importStatus`, `setStatus`→`setImportStatus`, local `escHtml` removed (SharedUtils copy), panel heights `100vh`→`100%`. New **AppBusy interlock**: importing is blocked while a dealer run is active and vice-versa (an import rewrites SCRAPERDATA mid-run — impossible when modals were exclusive); the import stays "busy" through conflict resolution until Apply/Cancel. Close guard registered (in-flight/conflict-pending import warns on exit). SharedUtils include moved to the TOP of both shells (fragments register guards at parse time). Classic "Import Scraper Data..." serves the same fragment.
- **Normalization view migrated (commit 3)** — `NormManager.html` → `ViewNorm.html` fragment (pattern-setter for the remaining views): CSS scoped under `#view-norm`, `status`→`normStatus`, `setStatus`→`setNormStatus`, `sizeTable`→`sizeNormTable` rewritten to measure the view container with view-scoped queries (window-based sizing is wrong inside the shell; global `.top-bar` queries would hit other views), `addEventListener('resize')` instead of claiming `window.onresize`, lazy `initNormView` via the view registries, Close → guarded `exitApp()`. Classic "Manage Normalization Maps..." now serves the same fragment via `openViewStandalone_`. Sidebar item enabled.
- **Home utilities live (commit 2)** — the five utility actions run from the Home page with in-app toast feedback and double-click protection; destructive ones (Clear QR Folders, Clean Up Old Output Docs) confirm first. Core/wrapper split in Code.gs because `ui.alert()` fails when invoked via `google.script.run`: `eraseAllQRFoldersCore_`/`appEraseAllQRFolders`, `cleanUpOutputDocsCore_`/`appCleanUpOutputDocs`, `refreshNormReferenceCore_`/`appRefreshNormReference` (menu wrappers keep their alerts); `fillScraperDateTime` returns `{message}` (refreshes the Home status strip); new `appOpenRunLog` activates the RUN_LOG tab behind the modal.
- **SilverFox App shell (commit 1)** — single-modal SPA foundation: new `App.html` (left sidebar nav + header + content area, Gmail-style), `ViewHome.html` (workflow launcher cards + utilities placeholder + last-import status strip via new `getAppHomeStatus()`), `SharedUtils.html` (shared `escHtml`, `toast`, `AppGuards`, `AppBusy`, view registries), `Classic.html` (standalone single-view wrapper for the fallback menu). Code.gs: `include_()` template helper (first HtmlService templating use), `openApp()`, `openViewStandalone_()`. Menu rewritten: **🚀 Open SilverFox** + "Classic menu (deprecated)" submenu with all 10 existing items (fallback during validation). The five modal views migrate into the App one commit at a time; un-migrated sidebar items are dimmed "coming soon".

### Known issues
- `CDJR_OF_COLUMBIA` `scraper_location_name` intentionally remains `"Joe Machens Chrysler Dodge Jeep Ram"` to match the live scraper feed; update when the feed reflects the new dealer name
- Dave Sinclair Lincoln: used cars have no price in the scraper feed, so a "used ≥ $35k" targeting rule cannot function until used prices are scraped

### Planned
- **Log capacity plan (documented; build at trigger)** — "Capacity & Log Growth Plan" section added to the Bridge doc: hard limit 10M cells/spreadsheet, practical limit (full-tab readers: `checkImportHealth_`, DASHBOARD QUERY, `getRunsForDealer`) at ~25k–50k rows ≈ 2–3 years at production pace. Trigger: any log tab > ~25k rows or visible slowdown → build menu-driven `archiveOldLogs()` (rows older than 12 months → `SF_LOG_ARCHIVE`, per-year tabs; no live function references the archive; never archive SF_VIN_LOGS).
- **Trim cleanup (analyzed; deferred)** — docs-only for now: full analysis + a validated auto-cleanup design (global `cleanTrim_` regex pass behind an `ENABLE_TRIM_CLEANUP` flag + `dryRunCleanTrim_` preview, plus residual exact-match rules) written into the Bridge doc ("Trim Normalization & Cleanup — Analysis & Deferred Design"). Approach decision (A full / B phased / C exact-only) pending.
- Unresolved order configurations: Auffenberg Hybrid (Courtesy Loaners NEW→USED)
- Trim cleanup approach decision (A full / B phased / C exact-only) — see Bridge doc deferred-design section
- Architecture hardening: IFERROR-wrapped ORDERMATCH formulas, self-describing field-to-column map, resumable runs (6-minute Apps Script ceiling), regression harness, scheduled config audits, extended per-run caching

---

## [2.13] - 2026-06-25 — Dynamic vehicle-type registry

Merged to `main` (the single deployed branch) on 2026-06-25 (`feature/dynamic-vehicle-types`). Backend Code.gs + UI `ViewRules.html` / `ViewImport.html`. The next minor after v2.12 Pipedrive. **Deployed and active** — after `clasp push` the user added a real custom type and ran an end-to-end test order that worked; the live `PIPEDRIVE_SETTINGS` now carries a `vehicle_types` row. With no extra types added the registry falls back to exactly the canonical four, so behavior is byte-identical to before (the deploy was safe to ship dark).

### Added
- **Vehicle type is now a dynamic registry instead of a hardcoded four.** `New` / `PO` / `CPO` / `CPO-EL` were baked into ~14 sites; they're now the protected built-ins of a registry that the user can extend on the fly from the Dealer Rules screen, and a new type is recognized everywhere — Allowed-Types / CAO pills, seasoning, the Pipedrive product picker, billing, line items, and analytics.
  - **Single source of truth + a guaranteed floor.** New constant `CANONICAL_TYPES = ['New','PO','CPO','CPO-EL']`; the extras live as a JSON array in the **`PIPEDRIVE_SETTINGS`** tab (SF_DEALER_CONFIG) under key **`vehicle_types`** (`PD_VEHICLE_TYPES_KEY`). **`getCanonicalVehicleTypes_()`** returns the de-duplicated (case-insensitive) union of `CANONICAL_TYPES` (always first, in order) + the stored extras, cached per execution. **Fail-safe:** the built-ins are always present even if the stored value is missing/partial/malformed — a stored value can only ever *add*, never drop or reorder the protected defaults. `PD_TYPE_KEYS` was **removed**, folded into `CANONICAL_TYPES` + a new **`CANONICAL_BILLING_FIELDS`** (canonical type → legacy billing-field names).
  - **Client-callable registry API.** `addVehicleType(label)` validates (non-blank, ≤40 chars, no case-insensitive duplicate, and rejects reserved billing-sheet labels — "Total Ordered" / "Total Duplicates" / etc. and any "… Dupes" name that would confuse `readBillingTotals_`'s row parsing) and returns the updated list; `removeVehicleType(label)` is guarded (see remove guard below) and returns `{ok, types?, blockedBy?, message?}`; `getVehicleTypes()` reads the list. Surfaced to the editors via `getRulesEditorBootstrap` (`vehicleTypes`) + `getPipedriveDealerEditorData` (`types`). Helpers `getExtraVehicleTypes_` / `isCanonicalType_`.
- **Backend billing/run go dynamic — RUN_LOG / ORDER_STATS stay byte-identical** (Code.gs):
  - **`readBillingTotals_`** now returns a **`byType: {<type>:{gross,dupes}}`** map (registry-driven row labels) **and keeps the legacy `totalNew`/…/`cpoElDupes` fields**, derived from `byType` via `CANONICAL_BILLING_FIELDS` — so RUN_LOG cols G–N and ORDER_STATS are unchanged (`writeRunLog_` untouched there). `byType` is the dynamic interface; the canonical fields are the back-compat shim.
  - **`buildLineItems_`** iterates the mapped product-map types reading `billing.byType[type].gross` (was `PD_TYPE_KEYS` + `billing.totalNew`); **`bySourceToBilling_`** now emits the `byType` shape. Quantity stays **GROSS** (a VIN-log dupe is still produced and billed).
  - **`renderBillingSheet_`** `TYPE_ORDER` is now `getCanonicalVehicleTypes_()` — a registered type gets a clean fixed row; "⚠ unexpected type" now means "in the data but not registered."
  - **`buildTypeRulesFromProductMap_`** replaced its hardcoded `['CPO-EL','CPO','New','PO']` order with **sort-by-length-descending (longest match first)** — the generic substring-safety rule for `matchRule_` (which is `indexOf`-based, so `CPO` must not precede `CPO-EL`); yields the same order for the canonical four and orders any user-added type safely.
- **UI — Dealer Rules (`ViewRules.html`).** Allowed-Types + CAO pills and the seasoning dropdown render from the registry (`renderTypePills`, preserving selection across re-renders). A **"+ Add type"** control (`addNewType` → `addVehicleType`, auto-selects the new type for the current dealer); a **× on user-added pills** (`removeTypeFromPill` → `removeVehicleType`, guarded) — built-ins (`BUILTIN_TYPES`) never get a ×. The type is read from the pill's `data-type`, **never interpolated into the inline handler** (apostrophe-safe, per the existing inline-handler LEARNING). The **Pipedrive product picker is filtered to the dealer's Allowed Types** via `pdEffectiveTypes()` (none selected = "all types pass" → show all), re-rendered when Allowed Types changes (toggle/add/remove) and after the filtering panel loads (handles the dealer-change load-order race). **A hidden type's product mapping is preserved automatically** because `buildProductMap_` serializes the MODEL (`pdSelections[group].productMap`), not the rendered rows — filtering only changes what `pdRenderProductRows_` renders.
- **Assignment is a separate, deliberate step (register-only by decision).** "Add New Type" only *registers* the label; a new type stays **inert until vehicles normalize to it** — the user maps a raw scraper value to it in **Manage Normalization** (or the feed already uses the label). The Add UI shows a hint saying so.
- **Remove guard scans EVERY type-reference site.** `removeVehicleType` refuses a built-in (`isCanonicalType_`) or an **in-use** type; **`dealersUsingType_`** scans every dealer's `filtering_rules` (col W) + every PIPEDRIVE row and returns the blocking dealer names so the UI can explain. `filterRulesUseType_` checks **allowed_types, cao_exclude_types, seasoning[].type, billing_split (field:"type"), and targeting_rules conditions (`{field:"type"}`, recursing nested AND/OR groups)**; `pdRowUsesType_` checks `product_map` + `source_product_map` keys. *(The `ed0b5f8` config review caught that `targeting_rules` + `billing_split` were initially missed — live dealers Bommarito / Pundmann / Dave Sinclair St. Peters use `{field:"type"}` targeting conditions, so an in-use type could have been wrongly removed leaving a dangling condition — and that gap was fixed.)*
- **Per-type analytics — dynamic dashboard + a new long-format tab (fixed log schemas untouched).** Decision: per-type history goes in a long-format tab + a dynamic dashboard; **RUN_LOG / ORDER_STATS / IMPORT_STATS keep their fixed canonical-four columns** (a new type folds into existing totals / "Other" there).
  - **New `ORDER_TYPE_STATS` tab** (SF_SYSTEM_MASTER): `timestamp | dealer_key | dealer_name | order_id | type | produced | dupes` — one row per type present in a run (gross or dupes > 0), written by `writeRunLog_` from `billing.byType` in its own non-fatal try/catch (auto-created via `createOrderTypeStatsSheet_`). Complete per-type history for **any** type with no schema change; ports 1:1 to a V3 Postgres table.
  - **`computeImportReview_`** tallies inventory per registered type into `locationDetail.byType` (the canonical `new/po/cpo/cpo_el/other_types` fields are kept for the fixed IMPORT_STATS).
  - **`refreshDashboard_`**: the INVENTORY snapshot gets a **dynamic column per registered type + "Other"** (unregistered types), and a new **RUNS BY TYPE** section (per-type COUNTIF/SUMIF over `ORDER_TYPE_STATS`; the criterion references the type cell so a quoted label can't break the formula). RUNS BY DEALER stays the last, spilling QUERY (its per-type sums still read the fixed RUN_LOG cols G–J). Clear range widened (rows + cols) for the added block.
  - **ViewImport** ("unexpected type" review badge) now reads the registry (`getVehicleTypes` → `window.importKnownTypes`) so a registered type isn't flagged (cosmetic — badge color only).
- **Template formulas updated LIVE (behavior-preserving) for custom types.** The printed field codes `TYPESTOCK` (ORDERMATCH N2) and `TYPEVIN` (R2) are ARRAYFORMULAs in SF_UNIVERSAL_TEMPLATE, not script-written; their old `IF(SEARCH("CPO-EL"…),…,"USED - ")` cascade hardcoded the four and defaulted **every** other type to "USED", so a custom type printed as USED. Reworked to an **exact type-match cascade** (`UPPER(TRIM(G))="CPO-EL"` / `="CPO"` / `="NEW"` / `="PO"→USED`) with an `UPPER(TRIM(G))&" - "` else, so a custom type prints **its own uppercased name** (canonical `New`/`PO`/`CPO`/`CPO-EL` unchanged — behavior-identical for the four). Also removes a latent substring bug (a custom name containing `po`/`cpo`/`new` could misclassify). Applied + verified live via the Sheets MCP (a "Loaner" type → "LOANER - "); no code or clasp change.

### Removed
- **`PD_TYPE_KEYS`** — the old `[{type, gross, dupes}]` array, folded into `CANONICAL_TYPES` + `CANONICAL_BILLING_FIELDS` (see Added).

### Verification
- `test-verifier` all gates pass (syntax, `PD_TYPE_KEYS` removed, no SPA cross-fragment collisions, 31/31 unit tests, byType + legacy back-compat); `config-rules-reviewer` confirmed behavior-preserved and caught/fixed the remove-guard gap above. **Verified live after `clasp push`** — a real custom type was added and an end-to-end test order ran successfully.

---

## [2.12] - 2026-06-24 — Pipedrive Integration

Merged to `main` (the single deployed branch) on 2026-06-24 — the full Pipedrive arc (`pipedrive-integration` + its stacked sub-branches `feature/pipedrive-finalize-flow`, `feature/pipedrive-install-cost`, `feature/pipedrive-followups`, `feature/pipedrive-billing-pdf`, and `feature/product-driven-schema`). All of it lives in Code.gs **Section 31** plus `ViewRules.html`, `ViewRun.html`, `ViewVinLog.html`, and the new global `ViewPipedriveSettings.html`. Realizes the long-standing Pipedrive to-do. **Live config required to activate** (the feature is inert until it's filled in): ScriptProperties secrets, the `PIPEDRIVE_SETTINGS` global rules, and the per-dealer `PIPEDRIVE` rows (incl. the product map — see "product map is now the sole per-type config" below).

### Added
- **Pipedrive API integration — push a finalized run to Pipedrive as a deal with per-type product line items.** The push is a **separate, explicit step taken AFTER in-system finalization** — never automatic, and never before the run's RUN_LOG row (with its Deal ID in col D) exists.
- **Secrets in ScriptProperties, never in the repo or a sheet.** `PD_API_TOKEN`, `PD_COMPANY_DOMAIN`, `PD_DEFAULT_PIPELINE_ID` / `_STAGE_ID` / `_CURRENCY` (read by `pdGetSecrets_`). `setupPipedriveSecrets(token, domain, pipelineId, stageId, currency)` validates the token+domain with a live `GET /users/me` **before** saving (nothing persisted on failure); `getPipedriveStatus()` returns connection state for the UI and **never echoes the token**.
- **`pdFetch_` never throws** — returns `{ok, status, data, error}` (token via `?api_token=`; v1 base by default, **v2** for org custom-field reads, product variations, and the org-scoped catalog; one bounded 429 backoff). Treats a response as ok unless it's an HTTP error or carries an explicit `success:false`, so it handles **both** the v1 envelope (`success:true`) **and** v2 (which omits `success` and signals errors via HTTP status). Same isolation discipline as the non-fatal stats/dashboard writes — an API failure can't fail a run.
- **Global deal-field rules — a new `PIPEDRIVE_SETTINGS` key/value tab** in SF_DEALER_CONFIG (auto-created by `getOrCreatePipedriveSettingsSheet_`). Row `deal_field_rules` is a JSON array of rules, each setting **one** deal field in one of **three modes**:
  - **copy** — `{id, deal_field, type, mode:"copy", org_field, option_map?}`: read the org's custom field and copy it (`option_map` translates an enum/set option id; `type:"monetary"` writes the `<deal_field>_currency` companion).
  - **conditional** — `{id, …, mode:"conditional", group, then_value, else_value}`: IF the org's fields match `group` THEN/ELSE. `group` is the targeting-rule shape (`{match:"all"|"any", children:[{field,op,values}|nested]}`) but each `field` is a **Pipedrive org-field key**.
  - **constant** — `{id, …, mode:"constant", value, if_empty}`: a fixed value, **no org needed**. `if_empty` makes one rule express create-vs-link — on a **New Deal** the value is **always set**; on a **Link** it's set **only if the deal field is empty**, and **skipped, never overwritten, if the current value can't be read** (fail-safe). *Motivating use: `Proof` = `"No Proof Required"` on every new deal, only-if-empty on a link — one global rule, nothing `Proof`/dealer-specific in code.*
  - Server: `getPipedriveGlobalRules_` / `getPipedriveGlobalSettings` / `savePipedriveGlobalSettings` (assigns stable `id`s — `r1`, `r2`, … — so per-dealer overrides keep referencing the right rule), `getPipedriveSettingsBootstrap(refresh)`. Generic key/value accessors `getPipedriveSettingValue_` / `setPipedriveSettingValue_` read/upsert any row (`product_org_field`, `install_cost_config` use them too).
- **Org-condition engine — a PARALLEL mirror of the targeting engine, on org fields.** `pdOrgConditionMatches_` (leaf) + `pdOrgGroupMatches_` (recursive AND/OR) read an org's `custom_fields` by key and **fail SAFE** (unknown field/op, empty values, unparseable number, empty group → no match). Helpers `pdOrgFieldValue_`, `pdSetDealField_` (monetary `_currency` companion), `pdCollectOrgKeys_`. **The production targeting engine (`conditionMatches_` / `groupMatches_` / `ruleMatches_`) is byte-for-byte unchanged** — a deliberate parallel implementation, not a refactor.
- **`PIPEDRIVE` config tab — one row per `(dealer_key, group)`, cols A–L (12)** (auto-created by `getOrCreatePipedriveSheet_`): `dealer_key, group, org_id, org_name, product_map` (JSON; now `{type:{product_id, variation_id?, schema?, utm?}}` — see "product map is now the sole per-type config")`, deal_title_template, pipeline_id, stage_id, currency, field_overrides` (col J, JSON keyed by global rule `id` → `{off:true}` or a full replacement rule; **was `field_map` in v1**)`, active, source_product_map` (col L, `PDCFG.SOURCE_PRODUCT_MAP = 11`). A PRIMARY row plus one row per `billing_split` group — this is how Mercedes-Benz of Creve Coeur's **two Pipedrive orgs** (MB Creve Coeur + Sprinter Creve Coeur) are handled, each group row carrying its own org **and** product map. Server: `getPipedriveDealerConfig_`, `getPipedriveDealerEditorData` (also returns `globalRules` + `sourceSplit`), `savePipedriveDealerConfig`.
- **Org→deal-field resolution — `pdResolveDealFields_(orgId, globalRules, overrides, currency, isNewDeal, existingDealFields)`** (replaced `pdResolveFieldMap_`): build the effective rule list (override `{off:true}` drops a rule, a replacement rule swaps it, else keep) → apply **constant** rules first **without** the org (`if_empty` via `isNewDeal`/`existingDealFields`) → only if copy/conditional rules exist, read the referenced org keys and evaluate. Returns a **flat top-level** `{dealFieldKey: value}` map (+ `<key>_currency`) — v1 deals take custom fields as top-level 40-char hash keys, **not** nested under `custom_fields` (that's v2-only). Helpers `pdFieldEmpty_`, `pdHasIfEmptyConstant_`, `pdOptionId_`. **No global rules / all overridden off = a no-op**, so the push works before any field mapping exists.
- **Product variations (v2, lazy).** `product_map` / `source_product_map` values can pin `{product_id, variation_id?}` (bare id tolerated). Variations are a **separate v2-only endpoint** — `getProductVariations(productId)` / `pdListProductVariations_` lazily `GET /api/v2/products/{id}/variations`, fetched only for products that actually pin one. A variation carries its own `prices[]`; line-item idempotency keys by **product + variation**.
- **`pushRunToPipedrive(dealerKey, runRowIndex, mode, existingDealId)`**, `mode` ∈ `create` | `link`. Resolves the group from the RUN_LOG note (`SPLIT:<group>` → that group, else PRIMARY) and reads the matching BILLING / BILLING_<group> sheet. `create` makes a new deal on the group's org; `link` attaches + sets fields on a supplied existing deal (doesn't change its org). Composed of reusable helpers (no behavior change): `pdResolveRunContext_` (config/org gate + currency + line items, read-only, incl. `source_split`), `pdResolveDealId_` (create-or-validate, persists nothing — the caller owns the col-D write), `pdCheckInactiveProducts_`, and `pdApplyDealContents_` (attach products + set fields + install cost + Design variation + billing PDF, idempotent via the passed `state`).
- **Method-first finalize — each post-run card leads with a New Deal / Existing / Test choice + one Finalize button.** Method availability from `getRunPushModes(dealerKey, group)` → `{test, newDeal, existing, reason}` (Test always; New/Existing require a connected Pipedrive **and** an active org config), attached as `pushModes` on each `pendingRuns` entry by `runDealer`.
  - **New Deal — `finalizeRunNewDeal(dealerKey, entry)`** creates the deal **first** (a real numeric id — nothing typed), finalizes the run with it (so the "no RUN_LOG row without a real deal id" invariant holds with no placeholder), then attaches products + sets fields. The deactivated-product preempt (`pdCheckInactiveProducts_` → `stage:'inactive_product'`) runs **before any deal is created**. Retry-safe across the create-before-row reorder via a **`pd_new_<outputDocId|group>` token cache** (`pdNewDealCacheGet_` / `…Set_` / `…Merge_` / `…Clear_`): the deal id (then `rowIndex`) is cached the instant Pipedrive returns it, so a retry **adopts** it instead of creating a 2nd deal/row; cleared on success with the row-keyed `pd_push_<row>` state.
  - **Existing — `finalizeRunExisting(dealerKey, entry, existingDealId)`** validates the id via `pdGetDeal_` **first** (no row written for a bad id), finalizes with it, then links products via `pushRunToPipedrive(…, 'link', id)`.
  - **Test — `finalizeRun(dealerKey, entry, 'test')`** never touches Pipedrive, and a `test` run is **excluded from VIN-log commit** (`commitLatestRun` throws on a `test` col-D; `commitRunRows` skips it, returning `skippedTest`; the VIN Logs UI disables Commit).
- **Idempotent — failure never loses a run.** Deal ID written to **RUN_LOG col D the instant Pipedrive returns it**; a **numeric col D = "deal already created"** (dup guard — a retry never makes a second deal). A `pd_push_<row>` ScriptProperties record tracks `productsDone` / `fieldsDone` / `installDone` / `designDone` so a retry **resumes** mid-push; `pdAttachProducts_` skips a product+variation already on the deal. On failure → error + `retryable` flag, **no rollback**.
- **Org-scoped product picker + a global `product_org_field` setting (with auto-detect).** Pipedrive products are a **global catalog with no native product↔org link**, so the per-dealer picker scopes via a product **Organization-type custom field** (the "Customer" field). `getEffectiveProductOrgField_()` = the explicit `product_org_field` setting if set, **else AUTO-DETECT** the first product custom field with `field_type` `org`/`organization` (one Customer field ⇒ zero config). When in effect, `pdListProducts_` fetches via **v2 `/products?custom_fields=<key>`** and enriches each product with `customerOrgId` (`pdExtractOrgId_`). `pdProductVisible_(prod, groupOrgId, showAll, savedProductId)` scopes by `customerOrgId === groupOrgId`, with a per-group **"Show all products"** escape hatch and **always keeps an already-saved `product_id`** (renders a filtered-out one as "Product #N (saved)" — never drops a mapping on save). `savePipedriveProductOrgField` busts the `pd_catalog_v2` cache. Config UI live from PD: `getPipedriveConfigBootstrap(refresh)` (cached ~10 min) + `searchPipedriveOrganizations(term)`.
- **Bulk dealer → organization linker (one-time, review-gated setup helper).** `getDealerOrgLinkProposals()` is **READ-ONLY** — proposes an org per active dealer by name (`pdListAllOrganizations_` + `normalizeOrgName_` / `matchOrg_`; `matchType` exact/strong/weak/none), writes nothing. `saveDealerOrgLinks(links)` upserts **only each dealer's PRIMARY-row org** (preserves `product_map` / `field_overrides`; creates a PRIMARY row if absent; never touches product maps or split-group rows). UI: a "Link dealers to organizations" card in `ViewPipedriveSettings.html` (Scan & match → review table → Save confirmed links).
- **Install-cost line item + No-Charge Design variation on every push** — config-driven off the `install_cost_config` row (`PD_INSTALL_COST_KEY`; `getInstallCostConfig_` / `getPipedriveInstallCostConfig` / `saveInstallCostConfig`), nothing dealer-/id-hardcoded; inert until set. Both run inside `pdApplyDealContents_` after products + fields, each gated by its own `state` flag (`installDone` / `designDone`).
  - **`pdApplyInstallCost_(dealId, pdCfg)`** reads the org's "Program Install Cost" enum, looks up the option, and **adds-or-updates** the Install product line (idempotent). Price = `percent × subtotal` (subtotal **excludes** the design + install products), rounded to the cent, else 0.
  - **`pdApplyDesignVariation_(dealId)`** — a PD automation adds the "Design" line a few seconds post-create, so this **polls** (~8×2s) and sets the No-Charge variation **only if the Design line's variation is empty** (`pdFieldEmpty_`); `designPending` if the automation hasn't fired (a re-push sets it).
  - New line-item API helpers: `pdUpdateDealProduct_(dealId, attachmentId, body)` → `PUT /deals/{id}/products/{attachmentId}` (**first line-item UPDATE in the codebase — keyed on the deal-product ATTACHMENT id, distinct from `product_id`**); `pdAddDealProduct_` → POST one line (no dedup).
- **Auto-generate a formatted PDF of the run's BILLING sheet and attach it to the deal on every push** (replacing the manual download-the-CSV step). Best-effort / non-fatal: a `state.billingPdfDone` step in `pdApplyDealContents_`, gated by the `runCtx` param; a failure flags `billingPdfPending` (the push still succeeds; a re-push retries). Idempotent — `pdDealHasBillingPdf_` checks for a **date-free** filename (`Billing - <dealerName>.pdf` / `Billing - <dealerName> (<GROUP>).pdf`) so it matches across days. `readBillingForPdf_` parses the rendered sheet (checks `DUPLICATES` before `BY TYPE` — substring trap), `buildBillingPdfTab_` lays it out in a temp tab (the produced-VINs grid via `billingVinGrid_`, ≥15 per column before wrapping, capped at 6 columns), `exportSheetPdf_` exports via the Sheets PDF URL, `pdAttachFileToDeal_` uploads via `POST /api/v1/files` multipart (the **first file upload in the codebase**). Orchestrated by `attachBillingPdfToDeal_`. **Verified live.**
- **UI + nav.** New global **`ViewPipedriveSettings.html`** (connection setup, the `product_org_field` picker, the bulk dealer→org linker, the Install Cost card, and the global deal-field rules builder with copy / conditional / **Set value** modes — the constant value picker reuses `psRenderValuePicker_` + an "only set if empty" checkbox). The **Dealer Rules → Pipedrive panel** (`ViewRules.html`, per-dealer) has read-only connection state, a per-group org picker, an org-scoped type→product grid with a variation selector, the secondary product grid for a `source_split` dealer, and per-field **overrides** (Use-global / Off / Override…) whose inline editor **reuses a shared, context-parameterized rule-card editor** (`psRenderRuleCard_` / `psSerializeOneRule_` / `psDeserializeOneRule_` / `psRegisterRuleCtx_`) shared with the global screen. `App.html` gained a collapsible **System Settings** sidebar group (`toggleSettingsGroup`) housing Dealer Rules, Normalization, Data Sources, and Pipedrive Settings. ViewRun finalize cards drive the push; ViewVinLog has a per-run push/retry action.
- **The Pipedrive product map is now the SOLE per-type config — `type_rules` (DEALERS col O) is no longer read by the run.** Each `product_map[type]` (and `source_product_map[group][type]`) entry now holds `{product_id, variation_id?, schema?, utm?}`, carrying both the CSV **schema** (layout/grouping) **and** the QR **UTM** — so the one mapping the user already picks for billing is the single source for billing, CSV layout, grouping, and UTM. (The product is the real-world output unit, i.e. a template; the CSV schema is not a template, so the product carries the template identity.)
  - `runDealer` dropped the top-of-function `getTypeRules_(config)`; after the ORDERMATCH match it fetches the product maps (`getCsvProductMaps_`), **validates** via `validateProductMapForRun_(matchedTypes, mainProductMap)`, then **builds the run's type rules from the product map** via `buildTypeRulesFromProductMap_` (one synthetic rule per mapped type, **ordered CPO-EL before CPO** because `matchRule_` is substring-based) and proceeds. `buildLinks_` / `buildUtmFormula_` (QR UTM) and `buildCSVSheet_` / `csvOutputGroups_` / `resolveRuleSchema_` (CSV schema/grouping) work **unchanged** — only the *source* of the type rules changed.
  - If any matched vehicle's type has **no product or no schema**, the run **throws** a clear Error ("Cannot run `<dealer>` — no product/schema set for type(s): X. Set them in Dealer Rules → Pipedrive.") — caught by the existing run try/catch and shown in the run modal. So the run now **requires a complete product map for every dealer (even test runs)**.
  - `migrateTypeRulesIntoProductMap()` (run once from the Apps Script editor) backfills each product-map / source-product-map type's `schema` + `utm` from the legacy `type_rules` (col O) via `matchRule_`, **only where a product is already mapped**, never overwriting; idempotent. `getTypeRules_` is kept **only** for that migration.
  - UI (`ViewRules.html`): a per-product **UTM** text column added to both product grids (round-tripped via `normalizeProductMap_` / `buildProductMap_` like `schema`); the **entire Type Rules editor panel is deleted** (`availableSchemas` kept for the product picker's Schema column).

### Changed
- **Pipedrive line-item quantity is GROSS, not net of dupes.** `buildLineItems_(billing, productMap, products, currency, variationsByProduct)` no longer subtracts the per-type VIN-log dupe counts — the quantity sent for each product is **every matched/produced car, including cars flagged as duplicates because their VIN is already in the VIN log** (a re-printed VIN is still produced and billed). Reads the gross `totalNew` / `totalPO` / `totalCpo` / `totalCpoEl` from `readBillingTotals_`. Applies to **all dealers**. Same product+variation summed; different variations stay distinct; `item_price` from the variation's (then product's) `prices[]` by currency.
- **Two product-partition axes, both driven generically off `filtering_rules` (no per-dealer code):** `billing_split` (separate deals, each its own org + product map — e.g. MBCC) and `source_split` (one deal, separate products per source via `source_product_map` col L — e.g. Frank Leta's secondary CSV output on the same deal). The Dealer Rules → Pipedrive screen renders the right product config for either automatically. Source-split push merges `product_map × main qty` + `source_product_map[group] × secondary qty` by product+variation (`readBillingBySource_` → `bySourceToBilling_` → `mergeLineItems_`); `renderBillingSheet_` now also writes the BY SOURCE section on a `billing_split` group sheet so a future dealer with both splits works.
- **Run-Order finalize is method-first** — replaces the v2.10 "type a deal ID → Finalize → separate Push to Pipedrive block" flow (a brand-new order previously had no id to finalize with except the `test` placeholder). The push is now invoked **from** the finalize action (see `finalizeRunNewDeal` / `finalizeRunExisting` / `getRunPushModes` under Added). `pushRunToPipedrive`'s signature, gates, and return shapes are unchanged, so the ViewVinLog push + link/retry paths are untouched.

### Fixed
- **Pipedrive requires INTEGER ids — coerce the string-stored ids on send.** Product/variation ids and enum/set option ids live as strings in the config; Pipedrive rejects them (`body/product_id must be integer`), so the first live push **created the deal but attached no products and set no fields**. `pdAttachProducts_` now `Number()`s `product_id` / `product_variation_id` / `item_price` / `quantity`; `pdSetDealField_` + `pdResolveDealFields_` coerce enum/set option ids + monetary amounts via `pdOptionId_` (`text`/`varchar` left as strings, so a numeric-looking text value isn't mangled). A retry attaches to the already-created deal (the numeric col-D dup guard adopts it — no second deal). *(org_id was already `Number()`-coerced at deal creation, which is why the deal itself created fine — the asymmetry was the tell.)*

### Removed
- **`type_rules.csv_schema` as a run-time CSV-schema fallback** — the product map's `schema` is now mandatory per matched type (a missing one blocks the run); col O `type_rules` is dormant.
- **The `*` catch-all from the run's type matching** — an unmapped or normalization-missed type now blocks the run with a prompt instead of falling through to a catch-all schema.
- **The Type Rules editor panel** in `ViewRules.html` — per-type schema + UTM are now columns on the product picker in the Pipedrive panel.

---

## [2026-06-12] — v2.10: Post-run finalization (deferred deal IDs + abandonable runs)

### Changed
- **RUN_LOG and ORDER_STATS are now written only at a post-run finalization step — never during the run.** `runDealer` step 17 builds self-contained `pendingRuns` entries (one per prospective log row; two for a billing-split run with group units) and returns them to the modal instead of writing rows. New `finalizeRun(dealerKey, entry, dealId)` writes one RUN_LOG (+ ORDER_STATS) row per finalized entry via the unchanged `writeRunLog_`.
  - **Invariant: no RUN_LOG row is ever written with a blank deal ID.** Finalizing requires one; enter `test` for test runs.
  - **Invariant: the VIN log is never written implicitly.** Finalizing only logs the run; the VIN log is touched solely by the explicit "✓ Add to VIN Log" button or the VIN Log Updater.
  - Motivating case: Pipedrive deals are only created once an order is known to exist — a zero-match CAO run (or the Sprinter half of an MBCC run with no vans) no longer demands a deal ID that would have to be cancelled.
- **Deal ID fields are now optional at run time for all dealers** (primary and split). They remain on the pre-run form purely to pre-fill the finalization cards; the Run button is gated on user + dealer + VINs only. Server-side required-throws removed from `pasteVinsAndRun`.
- **Post-run panel reworked into finalization cards** (DealerSelector.html): one card per prospective entry showing label + unit counts, a deal ID input (pre-filled when entered up-front), and **Finalize** / **Abandon** buttons. Cards act independently — e.g. abandon a 0-match primary and finalize the Sprinter half. "✓ Add to VIN Log" enables only once ≥1 card is finalized (0-VIN finalized rows are excluded from commit). Discard guards (confirm dialogs) protect un-finalized results on dealer change, on starting a new run, and on the Cancel/Close button. The dialog's X-close cannot be intercepted (GAS limitation) — an X-closed run is simply never logged; recovery is re-running or the VIN Log Updater's manual-entry panel.

### Added
- **`abandonRun(dealerKey, outputDocId)`** — when abandonment leaves no live cards (nothing finalized, nothing pending), the run's artifacts are deleted after a warning popup: the output doc and the dealer's `<prefix>_QR_Code_N.PNG` files are moved to **Drive trash** (recoverable 30 days, not a hard delete). A partially-abandoned split run (sibling card finalized or pending) keeps the shared doc/QRs and the abandon is bookkeeping-only — a distinct popup explains the difference.

### Fixed
- Typing in the pre-run deal ID fields after a run no longer clears the post-run state (the old input listeners called `hidePostRunActions()` on every keystroke, which would have silently discarded pending finalization cards).

### Behavior changes (documented)
- Running `runDealer` directly from the Apps Script editor no longer writes RUN_LOG — it returns `pendingRuns` without logging.
- An abandoned run leaves no trace in RUN_LOG/ORDER_STATS; a run discarded by closing the modal leaves its output doc in Drive (aged out by `cleanUpOutputDocs`).

---

## [2026-06-12] — v2.9: Billing split for shared-feed dual accounts (MBCC/Sprinter)

### Added
- **Billing split for shared-feed dual accounts (MBCC / Sprinter of Creve Coeur).** One run, one CSV (one Illustrator setup) — but billing separated per account. New optional `billing_split` key in `filtering_rules` (col W), no per-dealer code:
  ```json
  "billing_split": { "group_name": "SPRINTER", "deal_label": "Sprinter Deal ID",
                     "field": "model", "op": "contains", "values": ["Sprinter", "Metris"] }
  ```
  - `getBillingSplit_(config)` parses/validates (fields `model/make/trim/type` — ORDERMATCH vehicle keys, intentionally not `FILTER_FIELD_INDEX`; ops `contains`/`in`, case-insensitive, any-value OR). **Fail-safe:** absent or malformed → run behaves exactly as today.
  - `writeBillingSheet_(outputDoc, billingSplit)` partitions matched vehicles via `isInBillingGroup_`; the five-section layout is extracted into `renderBillingSheet_(sheet, …)` and rendered twice: **BILLING** (primary account, excludes group units; also carries the not-found list, which can't be classified) and **BILLING_<group>** (created on demand with `insertSheet` — the universal template is intentionally untouched). Sums across both sheets equal the old single-sheet totals. `readBillingTotals_` gains an optional `sheetName` param.
  - **Two Pipedrive deal IDs per run:** Run Dealer modal shows a second required deal ID field (label from `deal_label`) only for split dealers (`getActiveDealersForUI` now returns `splitDealLabel`); `pasteVinsAndRun`/`runDealer` gain a trailing `splitDealId` param with server-side validation.
  - **Two RUN_LOG rows per split run** (same `output_doc_id`/dealer_key; notes col U = `SPLIT:PRIMARY` / `SPLIT:<group>`): each row carries its own deal ID, per-account totals, and produced VINs, so VIN Log Updater commit/rollback works per account **unchanged** (rollback keys on deal ID + committed_at). Zero group units → second row skipped (note `split: 0 <group> units` instead). ORDER_STATS likewise gets one clean row per account. Caveat: sheet-side QUERYs counting RUN_LOG rows see a split run as two rows — filter on `notes` if needed.
  - VIN log: single dealer tab as before — group VINs commit under the group's deal ID; dedup/duplicate-flagging is identifier-based and unaffected.
  - Post-run "✓ Add to VIN Log" commits both rows via new `commitRunRows(dealerKey, rowIndexes)` (skips already-committed rows, so retry after a partial failure is safe). VIN Log Updater shows a `SPLIT:*` badge per row (`getRunsForDealer` now returns `note`).
  - Split applies even with "Bypass filtering rules" — it's billing-time classification, not a filter.

### Fixed
- **Rules Editor silently dropped unknown `filtering_rules` keys on save.** `collectFilteringRules()` rebuilt the JSON from UI-managed keys only, so any passthrough key (now: `billing_split`) was erased by the next Filtering save. The editor now stashes unmanaged keys on load and re-merges them on save.

### Config
- MBCC (`MERCEDES_CREVE_COEUR`, DEALERS row 25): `billing_split` added to `filtering_rules` (`field: model, op: contains, values: ["Sprinter", "Metris"]`); notes column updated. Resolves the long-standing "MBCC/Sprinter shared inventory" item — Option B (one run, two billing outputs).

> The "second deal ID **required** at run time" behavior described above was superseded the same day by v2.10 (deal IDs optional pre-run; entered at finalization).

---

## [2026-06-11] — v2.8: Multi-file import + modal layout rework

### Added
- **Multi-file import with Replace/Merge modes** (`ScraperImport.html` + `importScraperData` rewrite):
  - **Main Import (Replace)** — select 1+ CSVs, merged into one dataset, clears SCRAPERDATA (previous behavior, now multi-file). **Merge with Existing** — combines the selected file(s) with the current SCRAPERDATA contents.
  - **VIN dedup/conflict engine** (`dedupeScraperRows_`, server-side, post-normalization): same VIN + identical data kept once silently; differing data → 2-way conflict (incumbent vs newest challenger) resolved per-VIN in a new conflict panel (side-by-side diff of only the differing fields, sources labeled by filename, bulk Keep-All buttons via the `resolutions['*']` fallback). Tolerant comparator `cellsEqual_` (trim-string or both-numeric) prevents false conflicts from `getValues()` numeric coercion.
  - **Two-phase protocol**: phase 1 detects conflicts and returns them with **zero mutation**; phase 2 re-sends the payload + resolutions, verified against an optimistic-concurrency token under a `LockService` script lock. All mutations moved below the gate — fixes the latent hazard where the old importer cleared SCRAPERDATA *before* processing (a mid-pipeline error left the sheet empty).
  - Per-file header mapping (files may differ in column order/set), per-file preview cards, all-or-nothing validity gate (a file without a VIN column blocks the import), **UTF-8 BOM strip** per file (fixes a latent silent VIN-unmatch bug), and a **mid-file header guard** (drops stray "VIN" header rows from concatenated exports).
  - Final dataset **grouped by Location** before writing (preserves `getDealerScraperData_`'s contiguity invariant in both modes); stats/health/dashboard computed on the final dataset so IMPORT_STATS baselines stay sane in merge mode. Review panel gains mode-aware totals + Import Summary badges (files, mode, duplicates removed, conflicts resolved, rows without VIN).

### Changed
- **All five modals resized to a uniform 1400×900** (`MODAL_WIDTH`/`MODAL_HEIGHT` constants): Run Dealer, Import Scraper Data, Normalization Maps, VIN Log Updater, Dealer Rules Editor. The browser viewport is the effective cap; verify on the smallest screen used to run orders.

### Fixed
- **"View Run Log" menu item did nothing.** `openRunLog()` called `.activate()` on a sheet obtained via `openById()` — activation only moves the UI on the active-spreadsheet instance. Switched to `getActiveSpreadsheet()`; the menu item now jumps to the RUN_LOG tab as intended.

---

## [2026-06-10] — v2.7: Targeting rules + Dean Team Brentwood + NORM_MAPS performance fix

### Added
- **`refreshNormReference()` + "Refresh Norm/Field Reference" menu item** — on-demand, static replacement for the NORM_MAPS cols E+ reference. Scans SCRAPERDATA once and writes sorted distinct values per column (Type/Make/Model/Trim/Status/Body Style/Fuel Type) with counts + a timestamp; zero ongoing recalc cost. Doubles as the lookup for exact raw values when authoring targeting conditions.
- **Generalized targeting rules in `filtering_rules`** — two new optional keys, fully configurable in the Edit Dealer Rules modal (Filtering tab), no per-dealer code:
  - **`conditions`** — array of generic field criteria `{field, op, values, applies_to?}`. `field` ∈ type/year/make/model/trim/ext_color/status/price/body_style/fuel_type/msrp (mapped by new `FILTER_FIELD_INDEX` constant); `op` ∈ in/not_in/contains/not_contains (string, case-insensitive) or gte/lte (numeric, price-safe — strips `$`/`,`); `applies_to` scopes a condition to specific types. New helper `evaluateCondition_` is **fail-open** on misconfiguration (unknown field/op, empty values, NaN) so a typo can never empty a dealer. Applied in **both** CAO and run phases (Bypass checkbox overrides).
  - **`cao_exclude_types`** — types skipped during CAO auto-fill only; still print when entered manually ("manual-only type"). Applied in the CAO phase only.
  - `applyFilteringRules_` gains a `phase` param ('cao'/'run'); `getDealerFilterRules_` parses both keys (default `[]`); `getCaoVins` tallies rejection reasons dynamically; `getRulesEditorBootstrap` returns field/op metadata so the UI dropdowns derive from the engine's single source of truth. `RulesEditor.html` adds a Targeting Conditions table + "Exclude from CAO Auto-Fill" pills; `DealerSelector.html` CAO summary renders the new `cond:*` / `cao_excluded` reasons. Fully backward compatible — dealers without the keys are unchanged.
- **New dealer: Dean Team Brentwood** (`DEAN_TEAM_BRENTWOOD`) — 43rd dealer row in DEALERS. ORDERS col AQ (the ORDERS sheet was widened from 42 to 43 columns), used-only (`allowed_types: ["PO","CPO"]`, `require_stock`/`require_price` true), Pipedrive deal IDs, `scraper_location_name` = "Dean Team Brentwood", CAO order entry, VIN log tab created. Drive output + QR folders created under the global OUTPUT folder.
- **New field code `PRICE_TAGLINE`** — mapped at ORDERMATCH col 21 (U). ARRAYFORMULA renders a price-tier tagline from `PRICE_RAW` (col H): `≥ $15,000` → "as low as $300/mo"; `$10,000–$14,999` → "Below $15,000"; `< $10,000` → "Below $10,000"; non-numeric → blank. Added to `FIELD_TO_COL`.

### Changed
- **Removed the live `UNIQUE()` reference formulas from NORM_MAPS cols E+** (SF_DEALER_CONFIG). At 10k+ SCRAPERDATA rows, recalculating these volatile full-column formulas made programmatic access to SF_DEALER_CONFIG time out (~100s `Service Spreadsheets failed`), breaking every config-reading modal (Run Dealer, Rules Editor, Norm Manager) and `importScraperData`, while the browser UI stayed fine. Replaced with the on-demand `refreshNormReference()` writer (see Added). Docs/invariants updated accordingly.

### Fixed
- **`PRICE_TAGLINE` returned blank for every row.** `PRICE_RAW` (ORDERMATCH col H) is stored as text, so the original `ISNUMBER(H2:H)` guard was always FALSE. Reworked the formula to coerce with `VALUE()` inside `IFERROR` (`IFERROR(IF(VALUE(H2:H)>=15000,…),"")`). A plain text-vs-number comparison was avoided because Sheets sorts any text above any number, which would bucket every text price into the top tier. Fixed in the SF_UNIVERSAL_TEMPLATE ORDERMATCH U2 cell (no code change).
- **New CSV schema `SCP_TAGLINE`** — the SCP layout plus `PRICE_TAGLINE` appended as col_11. Used by Dean Team Brentwood; leaves the shared `SCP` schema untouched.

---

## [2026-06-09] — V2 pre-release backfill

Consolidated record of recent V2 development completed prior to changelog adoption. V2 is in final bug-hunt testing ahead of production launch.

### Added
- **Multi-user QR path system**: `USER_PROFILES` tab in SF_DEALER_CONFIG, "Running as:" dropdown in the Run Dealer modal, per-user QR path resolution via `PropertiesService`
- **Produced VINs list** in BILLING sheet column B below the order summary (`── PRODUCED VINS (N) ──` header format)
- **VIN Log status strip** in the Run Dealer modal (`DealerSelector.html`): shows latest order ID and `committed_at` timestamp with a "📋 Update VIN Log" button
- **Dealer Rules Editor modal** (`RulesEditor.html`): GUI editing of per-dealer `type_rules` and `filtering_rules` without touching raw JSON
- **Duplicate detail table** in BILLING sheet at column F row 2

### Changed
- **RUN_LOG expanded from 19 to 23 columns (A–W)**: lumped totals replaced with per-type columns — `total_po`, `total_cpo`, `total_cpo_el`, `po_dupes`, `cpo_dupes`, `cpo_el_dupes`
- **CSV output consolidated by schema**: `buildCSVSheet_` groups dealers by `csv_schema`, producing one sheet per unique schema (`CSV` for a single schema, `CSV_[SCHEMA_KEY]` when multiple)
- **BILLING sheet**: all vehicle types (New, PO, CPO, CPO-EL) now always present as fixed rows, including at zero count; duplicate detection checks both VIN and Stock

### Fixed
- BILLING sheet type column references corrected

### Removed
- `QR_LOCAL_BASE_PATH` global constant (superseded by per-user path resolution)

---

*Maintenance convention: every feature/fix commit should update the `[Unreleased]` section in the same commit. On production release, `[Unreleased]` entries roll into a new dated version section.*
