// ============================================================================
// SILVERFOX LOT SCANNER — standalone on-lot VIN photo capture/batch/send tool
// ----------------------------------------------------------------------------
// A SEPARATE Apps Script project (its own web-app deployment + scopes). It does
// NOT share code with the main SilverFox app at runtime — it CONNECTS by sharing
// DATA BY ID: it reads the same dealer config + scraper inventory and writes
// submissions to a dedicated SF_LOT_SUBMISSIONS sheet + a Drive photos folder
// that the main app's "VIN Inbox" view reads. The reused helpers below are
// deliberate copies (Apps Script has no good cross-project import).
//
// SCOPE: capture / upload / batch / dealer / send ONLY. OCR is office-side —
// the main app's VIN Inbox runs it on demand (runInboxOcr, Code.gs Section 32).
// This project used to run OCR itself via a per-user time trigger
// (drainOcrQueue); that stalled in the field (batches sent to the office before
// OCR drained sat at ocr_state='queued' forever) and installed per-user
// triggers/scopes, so the trigger machinery was removed. Client-side barcode
// scanning (ZXing) still rides along per item in commitQueuedBatch — a photo
// whose barcode already decoded a VIN skips OCR entirely (ocr_state='done'
// straight away, field-proven); everything else lands ocr_state='queued', which
// is now simply the office's signal to run OCR after the batch is sent. The old
// synchronous-OCR real-time-camera path (submitVinPhoto) is retired behind a
// deprecation stub so a stale cached client fails LOUDLY instead of silently.
//
// FIRST-TIME SETUP (new environment only): run setupLotScannerResources() once
// from the editor, paste the two logged IDs into that env's ENV_IDS entry below
// (+ the sheet id into the main app's ENV_IDS). Both prod and dev are already
// provisioned — see docs/dev-environment.md.
// ============================================================================


// ── Environment resolution — the scriptId IS the environment (same idiom as
// main Code.gs Section 1). MASTER/CONFIG are shared data (read-only here);
// LOT_SUBMISSIONS + the photos folder are the scanner's only write targets.
// An unregistered scriptId (stray copy) throws at load — it can never run
// against guessed (prod) IDs. Inventory: docs/dev-environment.md.
var ENV_IDS = {
  '1ww7VJnkeFdpQj8-m06r4RRKxPFikgpNGVMwEgU9BWOgL0DWaJP-jmZJ7': { // PROD
    name: 'prod',
    MASTER_SHEET_ID:          '1G_wrlXVmcUDJ37xr3bDwDHUGUy9ULIbNufq_Xk9xVes', // SF_SYSTEM_MASTER (SCRAPERDATA)
    CONFIG_SHEET_ID:          '1csQdjcNey_mgcVqY99GOJ2PNCGRTyoZTbaUyJ3IZkJ8', // SF_DEALER_CONFIG (DEALERS)
    LOT_SUBMISSIONS_SHEET_ID: '1zs-Ycj64LTwIYJt84kC_-qY_EhsWgB1Pa5pQlsG-N1M', // SF_LOT_SUBMISSIONS
    LOT_PHOTOS_FOLDER_ID:     '1Gmw3fQ6tiPLL76tE374646huuYIVHxHf'             // "SF Lot Submissions" on the Shared Drive (org-owned files — role-based trash; all app users need Content Manager)
  },
  '1SrMalU5GszZERqAk5xmISUCwGTgqjZwuPMtybJ4nsPrDY15PBPbc25Vu': { // DEV — twins live in the Claude Sandbox Drive folder
    name: 'dev',
    MASTER_SHEET_ID:          '1-0rHSoBmQip-yi_dB_S-kz-2fjc6x7pOxlbg2S7PEjk', // DEV_SF_SYSTEM_MASTER
    CONFIG_SHEET_ID:          '1ajpIn_TD7fOZ_rZZMfK6KSdJ4niqiB4l85eC0dok5lA', // DEV_SF_DEALER_CONFIG
    LOT_SUBMISSIONS_SHEET_ID: '1mftxwQOW_Pdqka8ZNPBlczDbBIku2lS91hwWUqUwNfg', // DEV_SF_LOT_SUBMISSIONS
    LOT_PHOTOS_FOLDER_ID:     '10HB0u_IVHC6ah2OOgXraBzDbKnKUbxCF'             // DEV_LOT_PHOTOS (My Drive, Nick-only — no Shared Drive needed in dev)
  }
};
var ENV = ENV_IDS[ScriptApp.getScriptId()];
if (!ENV) throw new Error('Unknown scriptId ' + ScriptApp.getScriptId() +
  ' — add it to ENV_IDS in lot-scan/Code.gs. Refusing to run against guessed (prod) IDs.');
var MASTER_SHEET_ID          = ENV.MASTER_SHEET_ID;
var CONFIG_SHEET_ID          = ENV.CONFIG_SHEET_ID;
var LOT_SUBMISSIONS_SHEET_ID = ENV.LOT_SUBMISSIONS_SHEET_ID;
var LOT_PHOTOS_FOLDER_ID     = ENV.LOT_PHOTOS_FOLDER_ID;

var LOT_SUBMISSIONS_TAB = 'SUBMISSIONS';
// One row per photo. Flat / long / SQL-portable. KEEP IN SYNC with the main app reader.
// status = human lifecycle: draft | submitted | processed | discarded.
// ocr_state = OCR progress: queued | done | failed.
var LOT_SUBMISSION_COLS = [
  'submission_id', 'submission_ts', 'submitter_email', 'dealer_key', 'dealer_name',
  'photo_file_id', 'photo_url', 'vin_extracted', 'vin_final', 'vin_valid', 'matched',
  'year', 'make', 'model', 'type', 'stock', 'status', 'processed_ts', 'processed_by', 'notes',
  'batch_id', 'ocr_state'
];
// 0-based column map (matches LOT_SUBMISSION_COLS order).
var LOTC = {
  ID: 0, TS: 1, EMAIL: 2, DEALER_KEY: 3, DEALER_NAME: 4, PHOTO_ID: 5, PHOTO_URL: 6,
  VIN_EXTRACTED: 7, VIN_FINAL: 8, VALID: 9, MATCHED: 10, YEAR: 11, MAKE: 12, MODEL: 13,
  TYPE: 14, STOCK: 15, STATUS: 16, PROCESSED_TS: 17, PROCESSED_BY: 18, NOTES: 19,
  BATCH_ID: 20, OCR_STATE: 21
};

// DEALERS column indices (subset copied from the main app's CFG).
var CFG = { KEY: 0, NAME: 1, SCRAPER_LOCATION: 9, ACTIVE: 11 };


// ── per-execution opens (copied from the main app) ──
var _masterSS_ = null, _configSS_ = null;
function getMasterSS_() { if (!_masterSS_) _masterSS_ = SpreadsheetApp.openById(MASTER_SHEET_ID); return _masterSS_; }
function getConfigSS_() { if (!_configSS_) _configSS_ = SpreadsheetApp.openById(CONFIG_SHEET_ID); return _configSS_; }
function isTrue_(v) { return v === true || String(v).toUpperCase() === 'TRUE'; }
function getActiveEmail_() { try { return Session.getActiveUser().getEmail() || ''; } catch (e) { return ''; } }


// ============================================================================
// WEB-APP ENTRY
// ============================================================================
function include_(name) { return HtmlService.createHtmlOutputFromFile(name).getContent(); }

function doGet(e) {
  return HtmlService.createTemplateFromFile('Capture').evaluate()
    .setTitle('SilverFox Lot Scan' + (ENV.name !== 'prod' ? ' (DEV)' : ''))
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1');
}


// ============================================================================
// BOOTSTRAP — active dealers + last-used dealer
// ============================================================================
function getCaptureBootstrap() {
  // email: the identity this session's writes execute as (USER_ACCESSING) — shown in the
  // header so a wrong-account / multi-login session is visible in the field at a glance.
  // url: this deployment's own /exec (or /dev) URL — the client's session-expired Reload
  // button navigates the TOP frame here to mint a fresh page credential.
  var url = '';
  try { url = ScriptApp.getService().getUrl() || ''; } catch (e) {}
  return { dealers: getActiveDealersForScanner_(), lastDealer: getLastSelectedDealer(), email: getActiveEmail_(), url: url };
}

function getActiveDealersForScanner_() {
  var data = getConfigSS_().getSheetByName('DEALERS').getDataRange().getValues();
  var out = [];
  for (var i = 1; i < data.length; i++) {
    if (isTrue_(data[i][CFG.ACTIVE])) out.push({ key: data[i][CFG.KEY], name: data[i][CFG.NAME] });
  }
  out.sort(function(a, b) { return String(a.name).localeCompare(String(b.name)); });
  return out;
}

function getLastSelectedDealer() {
  return PropertiesService.getUserProperties().getProperty('lot_last_dealer') || '';
}

// Theme pref (per user). getThemePreference is called by the Capture template
// scriptlet pre-paint; saveThemePreference is called by Theme.apply in
// SharedUtils via google.script.run — it must exist by this exact name
// (google.script.run fails SILENTLY on missing names).
function getThemePreference() {
  var t = PropertiesService.getUserProperties().getProperty('lot_theme') || '';
  return t === 'luna' ? 'light' : t;   // Windows XP theme retired Nov 2026
}
function saveThemePreference(id) {
  PropertiesService.getUserProperties().setProperty('lot_theme', String(id || 'light'));
}
function saveLastSelectedDealer(dealerKey) {
  if (dealerKey && String(dealerKey).trim() !== '') {
    PropertiesService.getUserProperties().setProperty('lot_last_dealer', String(dealerKey).trim());
  }
}


// ============================================================================
// DEALER-SCOPED VIN MAP (copied readers; fixed 21-col read — the scanner only
// needs the base columns, so it skips the main app's dynamic-schema machinery)
// ============================================================================
function getDealerConfig_(dealerKey) {
  var data = getConfigSS_().getSheetByName('DEALERS').getDataRange().getValues();
  for (var i = 1; i < data.length; i++) if (data[i][CFG.KEY] === dealerKey) return data[i];
  return null;
}

function getDealerScraperData_(loc) {
  var sheet = getMasterSS_().getSheetByName('SCRAPERDATA');
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  var locCol = sheet.getRange(2, 20, lastRow - 1, 1).getValues();   // col T (index 19) = Location
  var first = -1, last = -1;
  for (var i = 0; i < locCol.length; i++) {
    if (String(locCol[i][0]).trim() === loc) { if (first === -1) first = i; last = i; }
  }
  if (first === -1) return [];
  var data = sheet.getRange(first + 2, 1, last - first + 1, 21).getValues();   // base 21 cols A–U
  return data.filter(function(r) { return String(r[19]).trim() === loc; });
}

function buildVinDataMap_(rows) {
  var map = {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i], vin = String(r[0] == null ? '' : r[0]).trim();
    if (vin === '' || vin === '*') continue;
    map[vin.toUpperCase()] = {
      year:  String(r[3] == null ? '' : r[3]).trim(),
      make:  String(r[4] == null ? '' : r[4]).trim(),
      model: String(r[5] == null ? '' : r[5]).trim(),
      type:  String(r[2] == null ? '' : r[2]).trim(),
      stock: String(r[1] == null ? '' : r[1]).trim(),
      status: String(r[8] == null ? '' : r[8]).trim()
    };
  }
  return map;
}

// Client-callable: dealer-scoped VIN→data map (cached client-side for instant
// match feedback). Fail-safe {} on any error.
function getDealerVinMap(dealerKey) {
  try {
    var c = getDealerConfig_(dealerKey); if (!c) return {};
    var loc = c[CFG.SCRAPER_LOCATION]; if (!loc) return {};
    return buildVinDataMap_(getDealerScraperData_(loc) || []);
  } catch (e) {
    Logger.log('getDealerVinMap ' + dealerKey + ': ' + e.message);
    return {};
  }
}


// ============================================================================
// CPO LIST — read-only. Which cars on this lot are CPOs? For dealers whose CPO
// graphics are generic (nothing on the graphic names the car).
// ============================================================================

/**
 * Pure: SCRAPERDATA rows (base 21 cols) -> CPO cars grouped by model. Groups sort
 * by label; cars sort by the LAST 2 characters of the VIN, full VIN as tiebreak
 * (same order as the main app's Stack Cleanup). A type of CPO or CPO-EL counts;
 * CPO-EL and OFFLOT cars carry a `tag`, because the crew must treat them differently.
 * The label names the make only when the lot's CPOs span more than one make.
 */
function buildCpoGroups_(rows) {
  function clean(v) { var s = String(v == null ? '' : v).trim(); return s === '*' ? '' : s; }
  var seen = {}, groups = {}, makes = {};
  (rows || []).forEach(function (r) {
    var type = clean(r[2]).toUpperCase(), vin = clean(r[0]).toUpperCase();
    if (!/^CPO(-|$)/.test(type) || !vin || seen[vin]) return;
    seen[vin] = true;
    var make = clean(r[4]), model = clean(r[5]) || '(no model)';
    var key = (make + '|' + model).toLowerCase();
    makes[make.toLowerCase()] = true;
    if (!groups[key]) groups[key] = { make: make, model: model, cars: [] };
    groups[key].cars.push({
      vin: vin, stock: clean(r[1]), year: clean(r[3]), trim: clean(r[6]), color: clean(r[7]),
      tag: [type === 'CPO' ? '' : type, clean(r[8]).toUpperCase() === 'OFFLOT' ? 'OFF LOT' : ''].filter(Boolean).join(' ')
    });
  });
  var manyMakes = Object.keys(makes).length > 1;
  return Object.keys(groups).map(function (k) {
    var g = groups[k];
    // "Mazda" + "Mazda CX-90" must not read "Mazda Mazda CX-90"
    var hasMake = g.model.toLowerCase().indexOf(g.make.toLowerCase()) === 0;
    g.cars.sort(function (a, b) {
      var ka = a.vin.slice(-2), kb = b.vin.slice(-2);
      if (ka !== kb) return ka < kb ? -1 : 1;
      return a.vin < b.vin ? -1 : a.vin > b.vin ? 1 : 0;
    });
    return { label: manyMakes && !hasMake ? (g.make + ' ' + g.model).trim() : g.model, cars: g.cars };
  }).sort(function (a, b) { return a.label.toLowerCase() < b.label.toLowerCase() ? -1 : 1; });
}

/**
 * Pure: locations in the data that no ACTIVE dealer owns -> [{key, name}] for the CPO
 * List picker. key = 'loc:' + the exact feed location (getCpoList accepts it), because a
 * location may have no DEALERS row at all. An inactive dealer lends its dealer_name.
 */
function buildExtraLocations_(dealers, locCol) {
  var names = {}, active = {}, seen = {}, out = [];
  dealers.slice(1).forEach(function (d) {
    var loc = String(d[CFG.SCRAPER_LOCATION] || '').trim();
    if (isTrue_(d[CFG.ACTIVE])) active[loc] = true;
    else names[loc] = String(d[CFG.NAME] || '').trim();
  });
  locCol.forEach(function (r) {
    var loc = String(r[0] == null ? '' : r[0]).trim();
    if (!loc || loc === '*' || active[loc] || seen[loc]) return;
    seen[loc] = true;
    out.push({ key: 'loc:' + loc, name: names[loc] || loc });
  });
  return out;
}

// Client-callable, fetched when the CPO List tab opens (not in getCaptureBootstrap: a
// full-column read there would slow down every Capture start).
function getCpoExtraLocations() {
  var sheet = getMasterSS_().getSheetByName('SCRAPERDATA'), lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  return buildExtraLocations_(getConfigSS_().getSheetByName('DEALERS').getDataRange().getValues(),
                              sheet.getRange(2, 20, lastRow - 1, 1).getValues());   // col T = Location
}

// Client-callable (CPO List tab). dealerKey = a DEALERS key, or 'loc:<feed location>' from
// getCpoExtraLocations. Fails LOUD, unlike getDealerVinMap: a silently empty list here
// would read as "this lot has no CPOs".
function getCpoList(dealerKey) {
  var loc;
  if (String(dealerKey).indexOf('loc:') === 0) {
    loc = String(dealerKey).slice(4).trim();
  } else {
    var c = getDealerConfig_(dealerKey);
    if (!c) throw new Error('Unknown dealer.');
    loc = String(c[CFG.SCRAPER_LOCATION] || '').trim();
  }
  if (!loc) throw new Error('This dealer has no inventory location set up.');
  var rows = getDealerScraperData_(loc);
  if (!rows.length) throw new Error('No vehicles for this dealer in the current data. Ask the office to run an import.');
  var importedAt = '';   // cosmetic — a missing META tab never blocks the list
  try { importedAt = getMasterSS_().getSheetByName('META').getRange('A1:B1').getDisplayValues()[0].join(' ').trim(); } catch (e) {}
  return { groups: buildCpoGroups_(rows), inventoryCount: rows.length, importedAt: importedAt };
}


// ============================================================================
// VIN VALIDATION (ISO 3779) — pure. The check digit is the reliability lever:
// it rejects almost every OCR misread, and drives the confusion-repair below.
// ============================================================================
var VIN_TRANSLIT = {
  A:1, B:2, C:3, D:4, E:5, F:6, G:7, H:8, J:1, K:2, L:3, M:4, N:5, P:7, R:9,
  S:2, T:3, U:4, V:5, W:6, X:7, Y:8, Z:9,
  '0':0, '1':1, '2':2, '3':3, '4':4, '5':5, '6':6, '7':7, '8':8, '9':9
};
var VIN_WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

function vinCheckDigit_(vin) {
  var sum = 0;
  for (var i = 0; i < 17; i++) {
    var v = VIN_TRANSLIT[vin.charAt(i)];
    if (v === undefined) return null;
    sum += v * VIN_WEIGHTS[i];
  }
  var r = sum % 11;
  return r === 10 ? 'X' : String(r);
}

function isValidVin_(vin) {
  if (typeof vin !== 'string') return false;
  vin = vin.toUpperCase();
  if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) return false;   // exactly 17, no I/O/Q
  var cd = vinCheckDigit_(vin);
  return cd !== null && vin.charAt(8) === cd;
}

// TEMP: deprecation stub — remove after scanner prod repoint (plan Phase 3).
// The synchronous-OCR real-time-camera path is retired. THROWS (not {ok:false}):
// 2 of the 3 legacy call sites never check res.ok, so a returned error object
// produced a false "Saved."/"Updated." success. Throwing routes to each caller's
// withFailureHandler — all three legacy paths register one (camera result panel,
// vpCommitEdit's "Save failed" toast, vpDraftRecheck's "Failed" toast), so every
// stale cached client gets a VISIBLE error.
function submitVinPhoto() {
  throw new Error('Old app version — pull down to refresh the page.');
}

// Delete a submission + trash its photo (a draft discard).
// deleteRow is row-number-addressed on a sheet other executions mutate, so the
// locate AND the delete happen inside the script lock (serialized against every
// other scanner-side mutation — commits lock too). An unlocked snapshot→delete
// here once let two overlapping discards shift rows under each other and erase
// the WRONG rows. Drive trash is by fileId (position-independent) and slow —
// it runs AFTER the lock is released.
function discardSubmission(submissionId) {
  try {
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(30000)) return { ok: false, error: 'busy' };
    var fileId = '';
    try {
      var sh = getOrCreateLotSubmissionsSheet_();   // opened INSIDE the lock — fresh row positions
      var last = sh.getLastRow(), rowNum = 0;
      if (last > 1) {
        var ids = sh.getRange(2, LOTC.ID + 1, last - 1, 1).getValues();
        for (var i = 0; i < ids.length; i++) {
          if (String(ids[i][0]) === String(submissionId)) { rowNum = i + 2; break; }
        }
      }
      if (!rowNum) return { ok: false, error: 'not found' };
      fileId = String(sh.getRange(rowNum, LOTC.PHOTO_ID + 1).getValue() || '');
      sh.deleteRow(rowNum);
      SpreadsheetApp.flush();
    } finally { try { lock.releaseLock(); } catch (eR) {} }
    if (fileId) { try { DriveApp.getFileById(fileId).setTrashed(true); } catch (e) {} }
    return { ok: true };
  } catch (e) {
    Logger.log('discardSubmission failed: ' + e.message);
    return { ok: false, error: e.message };
  }
}


// ============================================================================
// BATCH — fast parallel upload + serial chunked commit. No OCR here — rows
// without a barcode VIN land ocr_state='queued', which is the office's signal
// to run OCR (VIN Inbox → runInboxOcr, main Code.gs Section 32) after send.
// ============================================================================

// Batch step 1 (PARALLEL): save the photo to Drive only — NO sheet write, NO OCR.
// Independent files, so it parallelizes safely. Returns the Drive id for the commit step.
function uploadPhotoOnly(dealerKey, base64Image) {
  try {
    var config = getDealerConfig_(dealerKey);
    if (!config) return { ok: false, error: 'Unknown dealer.' };
    var dealerName = String(config[CFG.NAME] || dealerKey);
    var b64 = String(base64Image || '').replace(/^data:[^,]*,/, '');
    if (!b64) return { ok: false, error: 'No image received.' };
    var blob = Utilities.newBlob(Utilities.base64Decode(b64), 'image/jpeg',
                 'lotvin_' + dealerKey + '_' + new Date().getTime() + '.jpg');
    var saved = saveBlobToDrive_(dealerName, blob);
    if (!saved.fileId) return { ok: false, error: 'Could not save photo: ' + (saved.error || 'unknown') };
    return { ok: true, fileId: saved.fileId, url: saved.url };
  } catch (e) {
    Logger.log('uploadPhotoOnly failed: ' + e.message);
    return { ok: false, error: e.message };
  }
}

// Batch step 2 (SERIAL, chunked): write N queued draft rows in ONE execution via a single
// setValues under a brief lock. The client sends chunks one-at-a-time, so there are no
// concurrent appends — this is what makes a 50-photo batch land EVERY row (no loss).
// Sheet is opened INSIDE the lock so it reads the CURRENT last row (opening outside the
// lock cached a stale last row → concurrent appends overwrote each other → lost rows).
// Each item may carry a client-side (ZXing) barcode `vin` — when present it skips
// OCR entirely (validated + matched here, ocr_state='done' straight away); items without
// a vin keep today's behavior (blank VIN cols, ocr_state='queued' — office runs OCR later).
// IDEMPOTENT: if a commit succeeds but the response is lost, the client retries the same
// items — items whose fileId (unique per upload) already has a row are skipped, not
// re-inserted. The dedupe read happens INSIDE the lock so it can't race another commit.
function commitQueuedBatch(dealerKey, batchId, items) {
  try {
    if (!items || !items.length) return { ok: true, committed: 0, skipped: 0 };
    var config = getDealerConfig_(dealerKey);
    if (!config) return { ok: false, error: 'Unknown dealer.' };
    var dealerName = String(config[CFG.NAME] || dealerKey);
    saveLastSelectedDealer(dealerKey);
    var email = getActiveEmail_();
    var ts = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'America/Chicago', 'yyyy-MM-dd HH:mm:ss');

    var vinMap = null;   // built once (outside the lock — it's the slow part), only if needed
    var hasVin = items.some(function (it) { return it && it.vin; });
    if (hasVin) vinMap = getDealerVinMap(dealerKey);

    function buildRow(it) {
      var vin = it && it.vin ? String(it.vin).toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
      if (!vin) {
        return [
          Utilities.getUuid(), ts, email, dealerKey, dealerName,
          (it && it.fileId) || '', (it && it.url) || '', '', '', 'FALSE', 'FALSE',
          '', '', '', '', '', 'draft', '', '', '', batchId || '', 'queued'
        ];
      }
      var valid = isValidVin_(vin);
      var v = valid ? (vinMap[vin] || null) : null;
      return [
        Utilities.getUuid(), ts, email, dealerKey, dealerName,
        (it && it.fileId) || '', (it && it.url) || '', vin, vin, valid ? 'TRUE' : 'FALSE', v ? 'TRUE' : 'FALSE',
        (v && v.year) || '', (v && v.make) || '', (v && v.model) || '', (v && v.type) || '', (v && v.stock) || '',
        'draft', '', '', '', batchId || '', 'done'
      ];
    }

    var lock = LockService.getScriptLock();
    if (!lock.tryLock(45000)) return { ok: false, error: 'busy' };
    try {
      var sh = getOrCreateLotSubmissionsSheet_();   // fresh read of the last row
      // Dedupe by photo_file_id — one single-column read, not the full sheet.
      var last = sh.getLastRow();
      var existing = {};
      if (last > 1) {
        sh.getRange(2, LOTC.PHOTO_ID + 1, last - 1, 1).getValues().forEach(function (r) {
          if (r[0]) existing[String(r[0])] = true;
        });
      }
      var fresh = items.filter(function (it) { return !(it && it.fileId && existing[String(it.fileId)]); });
      var skipped = items.length - fresh.length;
      if (!fresh.length) return { ok: true, committed: 0, skipped: skipped };
      var rows = fresh.map(buildRow);
      sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
      SpreadsheetApp.flush();
      return { ok: true, committed: rows.length, skipped: skipped };
    } finally { try { lock.releaseLock(); } catch (eR) {} }
  } catch (e) {
    Logger.log('commitQueuedBatch failed: ' + e.message);
    return { ok: false, error: e.message };
  }
}

// ============================================================================
// DRAFTS — the submitter's own un-sent (status=draft) rows, grouped by batch.
// ============================================================================
function getMyDrafts() {
  try {
    var me = getActiveEmail_();
    var sh = getOrCreateLotSubmissionsSheet_();
    var data = sh.getDataRange().getValues();
    var out = [];
    for (var i = 1; i < data.length; i++) {
      var r = data[i];
      if (String(r[LOTC.EMAIL]) !== me) continue;
      if (String(r[LOTC.STATUS]) !== 'draft') continue;
      out.push({
        id: String(r[LOTC.ID]), batchId: String(r[LOTC.BATCH_ID] || ''),
        dealerKey: String(r[LOTC.DEALER_KEY] || ''), dealerName: String(r[LOTC.DEALER_NAME] || ''),
        photoUrl: String(r[LOTC.PHOTO_URL] || ''), photoFileId: String(r[LOTC.PHOTO_ID] || ''),
        vin: String(r[LOTC.VIN_FINAL] || ''), valid: isTrue_(r[LOTC.VALID]), matched: isTrue_(r[LOTC.MATCHED]),
        year: String(r[LOTC.YEAR] || ''), make: String(r[LOTC.MAKE] || ''), model: String(r[LOTC.MODEL] || ''),
        type: String(r[LOTC.TYPE] || ''), stock: String(r[LOTC.STOCK] || ''),
        ocrState: String(r[LOTC.OCR_STATE] || ''), ts: String(r[LOTC.TS] || ''),
        note: String(r[LOTC.NOTES] || '')
      });
    }
    return { ok: true, drafts: out };
  } catch (e) {
    Logger.log('getMyDrafts failed: ' + e.message);
    return { ok: false, drafts: [], error: e.message };
  }
}

// Delete a whole draft batch — remove every row (this user's drafts in that
// batch), then trash the photos. Same locking discipline as discardSubmission:
// snapshot, match, and bottom-up deleteRow all inside the script lock (the old
// unlocked version interleaved slow per-photo Drive trashes between the snapshot
// and the deletes — seconds of race window for another execution's deleteRow to
// shift rows and make this one erase someone's open draft). Photo trash (by
// fileId, position-independent) runs after the lock is released.
function discardBatch(batchId) {
  try {
    var me = getActiveEmail_();
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(30000)) return { ok: false, error: 'busy' };
    var fileIds = [], deleted = 0;
    try {
      var sh = getOrCreateLotSubmissionsSheet_();   // opened INSIDE the lock — fresh row positions
      var data = sh.getDataRange().getValues();
      for (var i = data.length - 1; i >= 1; i--) {   // bottom-up: deletes never shift rows still to visit
        if (String(data[i][LOTC.EMAIL]) !== me) continue;
        if (String(data[i][LOTC.BATCH_ID]) !== String(batchId)) continue;
        if (String(data[i][LOTC.STATUS]) !== 'draft') continue;
        var fileId = String(data[i][LOTC.PHOTO_ID] || '');
        if (fileId) fileIds.push(fileId);
        sh.deleteRow(i + 1);
        deleted++;
      }
      SpreadsheetApp.flush();
    } finally { try { lock.releaseLock(); } catch (eR) {} }
    fileIds.forEach(function (fid) { try { DriveApp.getFileById(fid).setTrashed(true); } catch (e) {} });
    return { ok: true, deleted: deleted };
  } catch (e) {
    Logger.log('discardBatch failed: ' + e.message);
    return { ok: false, error: e.message };
  }
}

// Field "Send to office" — flip this user's draft rows in a batch to submitted.
// Optional note (batch note typed during capture): stamped on every row in the
// same pass. Empty/absent note = leave the notes column untouched.
function sendDraftBatch(batchId, note) {
  try {
    var me = getActiveEmail_();
    var noteStr = String(note || '').trim().slice(0, 500);
    if (noteStr.charAt(0) === '=') noteStr = "'" + noteStr;   // never store user text as a live formula
    var sh = getOrCreateLotSubmissionsSheet_();
    var data = sh.getDataRange().getValues();
    var n = 0;
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][LOTC.EMAIL]) !== me) continue;
      if (String(data[i][LOTC.BATCH_ID]) !== String(batchId)) continue;
      if (String(data[i][LOTC.STATUS]) !== 'draft') continue;
      sh.getRange(i + 1, LOTC.STATUS + 1).setValue('submitted');
      if (noteStr) sh.getRange(i + 1, LOTC.NOTES + 1).setValue(noteStr);
      n++;
    }
    return { ok: true, sent: n };
  } catch (e) {
    Logger.log('sendDraftBatch failed: ' + e.message);
    return { ok: false, error: e.message };
  }
}

// Stamp/replace the batch note on this user's draft rows (Finish-without-send
// path — Finish & Send stamps via sendDraftBatch instead).
function setBatchNote(batchId, note) {
  try {
    var me = getActiveEmail_();
    var noteStr = String(note || '').trim().slice(0, 500);
    if (noteStr.charAt(0) === '=') noteStr = "'" + noteStr;   // never store user text as a live formula
    var sh = getOrCreateLotSubmissionsSheet_();
    var data = sh.getDataRange().getValues();
    var n = 0;
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][LOTC.EMAIL]) !== me) continue;
      if (String(data[i][LOTC.BATCH_ID]) !== String(batchId)) continue;
      if (String(data[i][LOTC.STATUS]) !== 'draft') continue;
      sh.getRange(i + 1, LOTC.NOTES + 1).setValue(noteStr);
      n++;
    }
    return { ok: true, updated: n };
  } catch (e) {
    Logger.log('setBatchNote failed: ' + e.message);
    return { ok: false, error: e.message };
  }
}


// ============================================================================
// DRIVE PHOTOS + SUBMISSIONS SHEET
// ============================================================================
function getDealerPhotoFolder_(dealerName) {
  var root = DriveApp.getFolderById(lotPhotosFolderId_());
  var safe = String(dealerName).replace(/[\/\\:*?"<>|]/g, '_').trim() || 'Unknown';
  var it = root.getFoldersByName(safe);
  if (it.hasNext()) return it.next();   // fast path — no lock once the folder exists

  // First photo for this dealer: the client uploads 5-wide, so concurrent
  // executions all see "no folder" and each create one (field-hit: one order,
  // two folders). Serialize just the create with a re-check inside the lock.
  var lock = LockService.getScriptLock();
  var locked = false;
  try { lock.waitLock(10000); locked = true; } catch (e) {}   // best-effort: an upload must never fail on lock contention
  try {
    it = root.getFoldersByName(safe);
    return it.hasNext() ? it.next() : root.createFolder(safe);
  } finally {
    if (locked) { try { lock.releaseLock(); } catch (e2) {} }
  }
}

// Save an image blob to the dealer's subfolder. Own try/catch — never blocks OCR.
function saveBlobToDrive_(dealerName, blob) {
  try {
    var file = getDealerPhotoFolder_(dealerName).createFile(blob);
    var id = file.getId();
    return { fileId: id, url: 'https://drive.google.com/file/d/' + id + '/view' };
  } catch (e) {
    Logger.log('saveBlobToDrive_ failed (non-fatal): ' + e.message);
    return { fileId: '', url: '', error: e.message };   // surface the real Drive error — the client shows it
  }
}

function lotSubmissionsSheetId_() {
  var id = LOT_SUBMISSIONS_SHEET_ID ||
           PropertiesService.getScriptProperties().getProperty('LOT_SUBMISSIONS_SHEET_ID') || '';
  if (!id) throw new Error('LOT_SUBMISSIONS_SHEET_ID not set — run setupLotScannerResources() once.');
  return id;
}
function lotPhotosFolderId_() {
  var id = LOT_PHOTOS_FOLDER_ID ||
           PropertiesService.getScriptProperties().getProperty('LOT_PHOTOS_FOLDER_ID') || '';
  if (!id) throw new Error('LOT_PHOTOS_FOLDER_ID not set — run setupLotScannerResources() once.');
  return id;
}

function getOrCreateLotSubmissionsSheet_() {
  var ss = SpreadsheetApp.openById(lotSubmissionsSheetId_());
  var sh = ss.getSheetByName(LOT_SUBMISSIONS_TAB);
  if (!sh) {
    sh = ss.insertSheet(LOT_SUBMISSIONS_TAB);
    sh.getRange(1, 1, 1, LOT_SUBMISSION_COLS.length).setValues([LOT_SUBMISSION_COLS]);
    sh.setFrozenRows(1);
  } else if (sh.getLastColumn() < LOT_SUBMISSION_COLS.length) {
    // Upgrade an older (20-col) header to include batch_id / ocr_state.
    sh.getRange(1, 1, 1, LOT_SUBMISSION_COLS.length).setValues([LOT_SUBMISSION_COLS]);
  }
  return sh;
}

// Returns a submission photo as a data URL — bytes fetched server-side, which is reliable
// in the web-app sandbox where a drive.google.com thumbnail URL often won't load.
function getPhotoDataUrl(fileId) {
  try {
    if (!fileId) return { ok: false, error: 'no id' };
    var blob = DriveApp.getFileById(fileId).getBlob();
    return { ok: true, dataUrl: 'data:' + (blob.getContentType() || 'image/jpeg') + ';base64,' + Utilities.base64Encode(blob.getBytes()) };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e) };
  }
}

// Small draft-card thumbnails: { fileId: dataUrl } for every id Drive has a generated
// thumbnail for; ids without one (fresh upload, bad id) are simply absent and the
// client retries them on its next render. getThumbnail() keeps us inside the existing
// Drive scope — a REST fetchAll would add the external_request scope and force every
// crew phone to re-authorize. Photos are immutable, so a shared ScriptCache (6h) makes
// every load after the first cache-hit fast; the client also calls this in small
// parallel chunks so cold thumbs stream in instead of waiting on one serial loop.
// ponytail: per-file getThumbnail on cache miss (~150ms each, no batch API without
// the scope change); fine for draft-sized lists at chunk size 4.
function getPhotoThumbs(fileIds) {
  try {
    var ids = (fileIds || []).map(String).filter(Boolean);
    var out = {};
    if (!ids.length) return { ok: true, thumbs: out };
    var cache = CacheService.getScriptCache();
    var hit = {};
    try { hit = cache.getAll(ids.map(function (id) { return 'lsth_' + id; })) || {}; } catch (e) {}
    var toPut = {};
    ids.forEach(function (id) {
      var c = hit['lsth_' + id];
      if (c) { out[id] = c; return; }
      try {
        var t = DriveApp.getFileById(id).getThumbnail();
        if (!t) return;
        var d = 'data:' + (t.getContentType() || 'image/jpeg') + ';base64,' + Utilities.base64Encode(t.getBytes());
        out[id] = d;
        if (d.length < 95000) toPut['lsth_' + id] = d;   // CacheService 100KB/value cap
      } catch (e) {}   // cosmetic — one bad id never blocks the rest
    });
    if (Object.keys(toPut).length) { try { cache.putAll(toPut, 21600); } catch (e) {} }
    return { ok: true, thumbs: out };
  } catch (e) {
    return { ok: false, thumbs: {}, error: String((e && e.message) || e) };
  }
}


// ============================================================================
// ONE-TIME SETUP — creates the photos folder + submissions sheet, saves their
// IDs to ScriptProperties (so this app works immediately), and logs them.
// Paste LOT_SUBMISSIONS_SHEET_ID into the MAIN app's inbox constant, then move
// both into the Claude Sandbox Drive folder and share with the lot crew.
// ============================================================================
function setupLotScannerResources() {
  var props = PropertiesService.getScriptProperties();

  var folderId = LOT_PHOTOS_FOLDER_ID || props.getProperty('LOT_PHOTOS_FOLDER_ID');
  if (!folderId) {
    folderId = DriveApp.createFolder('SF Lot Submissions').getId();
    props.setProperty('LOT_PHOTOS_FOLDER_ID', folderId);
  }

  var sheetId = LOT_SUBMISSIONS_SHEET_ID || props.getProperty('LOT_SUBMISSIONS_SHEET_ID');
  if (!sheetId) {
    var ss = SpreadsheetApp.create('SF_LOT_SUBMISSIONS');
    var sh = ss.getSheets()[0];
    sh.setName(LOT_SUBMISSIONS_TAB);
    sh.getRange(1, 1, 1, LOT_SUBMISSION_COLS.length).setValues([LOT_SUBMISSION_COLS]);
    sh.setFrozenRows(1);
    sheetId = ss.getId();
    props.setProperty('LOT_SUBMISSIONS_SHEET_ID', sheetId);
  }

  var msg = 'Lot scanner resources ready.\n\n' +
            'LOT_PHOTOS_FOLDER_ID     = ' + folderId + '\n' +
            'LOT_SUBMISSIONS_SHEET_ID = ' + sheetId + '\n\n' +
            'Paste LOT_SUBMISSIONS_SHEET_ID into the MAIN app inbox constant, move both ' +
            'into the Claude Sandbox folder, and share with the lot crew.';
  Logger.log(msg);
  return msg;
}
