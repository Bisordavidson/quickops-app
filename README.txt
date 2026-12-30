QUICKOPS PWA – BUILD 17 · VERSION 1.06
MULTI-PROJECT EDITION — SMOOTH OPENING, SNAG TRASH, COPY LAST & SELECTIVE BACKUP
© Bisor Davidson 2027

BUILD 17 — PERFORMANCE & STABILITY UPDATE

Build 16 (Version 1.05) remains locked and is the unchanged baseline.
Build 17 is provided separately for field testing and approval.

• A snag save no longer makes the whole form inert. Only entry controls
  are temporarily locked; Close, Cancel and Stop waiting remain usable.
  A 30-second save deadline includes storage and duplicate comparison.
  Pressing Close/Cancel during a pending save interrupts it and keeps the
  form open; a second deliberate close discards unsaved input as before.
  Stop waiting requests abort of the outstanding IndexedDB transaction,
  releases the UI, and retains the draft and both photos in memory.
  The same snag ID is reused for retries. If acknowledgement was lost after
  commit, retry detects the saved ID rather than creating a second snag.
  If it was already saved, open the existing entry for further edits.
  Unsaved drafts are not guaranteed to survive a browser/process restart.

• Local database open/read/write operations are bounded. Interrupted writes
  request atomic abort; a commit that already completed is not undone.
  No automated clearing of on-device data or migration to a new schema.
  The quickops-local IndexedDB name, records store, version 1 and data
  structure are identical. The project remains the atomic storage unit.
  Imports and Trash operations remain atomic. Retry any interrupted
  operation; do not clear app data.

• Opening a new entry uses the current register's small metadata snapshot
  for serial preview, floor/location suggestions and Copy last. The actual
  save still reads the latest stored project to verify duplicates and assign
  a safe serial. On confirmation it reuses the committed project for
  refresh instead of repeatedly retrieving all stored photographs.
  The register renders in batches of 60 rows, yielding to the UI between
  batches; stale renders stop on navigation. Project/snags buttons no
  longer intentionally retain complete photo-bearing project records.
  Storage still writes one complete project atomically (no risky migration).

• Closing a view or Add/Edit form releases its photo object URLs and drops
  preview/file references; replacing a photo revokes the old URL. Camera
  requests belong to the current form; closing or backgrounding stops
  tracks and ignores/releases late permission results. Camera opening and
  image capture are bounded; a native camera option is available when
  preview/permission fails, and capture canvases are cleaned promptly.
  Photo chooser callbacks cannot attach a result to a closed form. When
  returning from native UI, eligible stale form locks are released.
  Original stored photo bytes and camera capture quality are unchanged.

• The visible design remains the same, with a small status and Stop waiting
  action only while required. Header displays Version 1.06; new cache is
  quickops-shell-v17. Backups remain ZIP format 2 with appVersion 1.06.
  All Build 16 features, including five-second Snag Undo, same-origin
  local storage, Excel layout and duplicate safeguards, remain in place.

PREVIOUS BUILD 16 — FIVE-SECOND SNAG UNDO

Based on Build 15 Mobile Form Fix, including both the duplicate-save and
iPhone scrolling corrections. This is a separate release for user testing.
• The Undo last deletion bar and snag deletion notification are shown only
  in the active project's snag register and expire five seconds after the
  latest snag deletion. Reopening a project or refreshing does not restart
  the timer. No snag Undo is displayed on the home screen.
• After expiry, the complete deleted snag remains recoverable through
  Snag Trash, including its photographs and original serial number.
  No automatic permanent deletion. Project deletion Undo is unchanged.
• Version 1.05 and service-worker cache quickops-shell-v16 identify the
  new build. IndexedDB identity/schema, manifest, stored data, backups
  and Excel export remain compatible with the preceding release.
• Build 16 was approved and locked; Build 17 is the separate test release.

PREVIOUS MOBILE ENTRY FORM FIX — REVISION 2

Includes the entire previously verified duplicate-save hotfix (revision 1).
The original Build 14, Build 15, Build 15 duplicate-fix and V2.02 releases
are unchanged.

The previous Add snag overlay allowed both the modal backdrop and its
form to scroll; the underlying page was not locked. iPhone Safari also
uses intrinsic native date-control sizing and changes its visible
viewport when the on-screen keyboard is open.

Changes:
• On phones (including iPhone portrait/landscape), Add/Edit snag fills
  the screen horizontally and vertically, with safe-area padding and one
  independent vertical form scroll area. No horizontal overflow.
• The form starts at the top on every new opening, including the floating
  Add snag button. Camera/photo overlays and keyboard resize don't reset
  the form's working position.
• The underlying project register is locked while the form is open,
  including during camera use and saving. Its prior scroll offset is
  restored on closing or saving. A scoped touch-gesture fallback contains
  scroll chaining at the form edges.
• The visualViewport dimensions adapt the mobile overlay to the keyboard.
  A hidden focused field is brought into view by changing the form scroll
  only, not the background page. Inputs remain at least 16 px on phones
  to avoid iOS focus zoom. The V2.02 native date-width correction is
  adapted to this form and date filters; browser zoom is not disabled
  globally. Desktop form layout, inspection fields and photograph
  controls are maintained.
• Revision 2 uses service-worker cache quickops-shell-v15-r2 and updated
  CSS/JS query strings. The Backup & restore footer identifies
  Build 15 · Version 1.04 · Mobile form fix. Database name/store/schema,
  app identity, backup data, Excel code and duplicate-save logic have
  not changed.

Validation: simulated DOM tests passed for standard and floating Add snag,
new form scroll reset, vertical viewport/keyboard resize and focused field
visibility, background lock, cancellation and save release, original
register position restoration, camera overlay nesting and touch boundaries.
CSS/HTML assertions check mobile width, vertical-only overflow, native date
controls, 16px fields and absence of global zoom restrictions.
Prior Build 15 and duplicate-fix regression tests also passed. Real iPhone
Safari/installed-app visual and gesture testing remains necessary; the
execution environment has no working real browser/iPhone device.

DUPLICATE SAVE FIX — 29 DECEMBER 2026

Build 14 assigned a fresh ID/serial on every submit and had no in-flight
save guard. In a controlled regression test with slow rendering, one form
saved as serials 081 and 082; an additional delayed submit made 083.
These were actual stored records, so Excel correctly exported each row.
The original Build 15 prevented overlapping submits, but could still
save a stale form again after a completed transaction.

Corrected Build 15:
• A unique record ID is allocated once when a new form opens, with a
  synchronous save lock, disabled Save button and Saving… feedback.
• The transaction checks that ID in both active records and Snag Trash.
  Retries of the same committed form do not create a fresh ID or serial.
  A completed/closed form invalidates its session; late submit events,
  including an event captured from a previous form, are ignored.
• For a separately opened form containing identical entry details and
  byte-identical evidence (including the case of both photos absent),
  a warning requires explicit confirmation to save as another snag.
  Different photo bytes are not treated as an exact duplicate.
• Where potentially matching records already exist in a project, the
  register offers Review possible duplicates. This compares the saved
  fields and both photo files in bounded byte chunks. Open an item to
  inspect it and use the existing Delete snag action if it is unwanted.
  Snag Trash and Undo remain available. No old record is silently removed,
  renumbered or omitted from the report. Intentional duplicate-looking
  findings are retained. Recompressed or materially changed evidence is
  not an exact-byte match and can require manual comparison.
• Excel export stays unchanged. After the user moves an unwanted duplicate
  to Snag Trash, the active record and Excel row count automatically update.
• A separate Build 14 restore issue also produced another conflict copy
  on each import of the same changed record. Build 15 already tracks
  importedFromSnagId and matching record details; regression tests confirm
  the first conflict is preserved and subsequent identical imports skip it.
  Conflicting revisions are not automatically overwritten.

TEST RESULTS (simulated DOM/IndexedDB, real JSZip, mock ExcelJS):
- Build 14 controlled overlapping submit: 081, 082; delayed event: 083.
- Original Build 15 overlap: 081; delayed event: added 082.
- Corrected Build 15 overlap + delayed events: only 081; Excel selection
  included one row. Ten rapid clicks, ten delayed submissions, old-form
  events and an uncertain save acknowledgement/retry were also tested.
- Exact duplicate confirmation: Cancel retains form and no new record;
  explicit Save separately creates one intentional new record. Same-size
  but different photos are retained. Review does not delete records.
- Review selected duplicate through Snag Trash; user Undo restores photos.
- Repeated conflicting backup imports: one preserved conflict only.
- Passed prior Build 15 ZIP/migration, copy-last, filters, sorting, trash,
  Excel mapping and asset/cache compatibility regression tests.
- Actual iPhone/desktop browser interaction and actual ExcelJS serialization
  still require live device testing. The user's images were screenshots;
  no original project backup or historical submit-event log was available.
  Hence the reproducible code defects are confirmed, not the user's exact
  event sequence.

The original Build 14 and original Build 15 archives remain unchanged,
as does the separate locked V2.02. Build 17 carries these corrections forward.

APPROVED CHANGES

• Version 1.06 appears in small text beside the QuickOps wordmark.
• Header logo and wordmark remain static at launch and during navigation.
• Flat matte white header and a simplified navy/monochrome Q building logo
  with green check. No liquid glass, gradients, or frosted-glass effects.
• Consistent, locally bundled Inter variable font for the wordmark, titles,
  labels, entries, serial numbers and counts. Tabular numbers and a unified
  set of lightweight vector outline icons throughout.
• Flat project cards with real active-project counts, project search and
  closed-snag progress; copyright remains © Bisor Davidson 2027.
• The main workspace retains Projects, Project Trash and Backup & restore.
  Inside a project, the menu contains Snag Trash only. Use All projects
  at the top to return to the workspace.
• Smooth project-tile transition with a static header, no repeated logo
  animation and a conditional inline loading bar.
• Snag register defaults to latest-added (highest serial) first; original
  sorting and filtering controls remain available.
• Floating Add snag button appears at the lower right when existing snags
  are present and the main Add snag button has scrolled above the header.
• Copy last copies the previous active snag's entry details, EXCLUDING
  both photographs. Snag Trash retains all deleted snags.
• Choose one, several, or all projects in Backup & restore; counts and
  size estimates update according to the selection.
• All other Build 14 functionality, including the original entry fields,
  project management, original/closed photo capture and Excel format,
  remains intact. This is not the fixed-project V2.02 edition.

SEARCH & FILTERS

1. Open an active project. The Search & filters panel starts collapsed,
   so the register is visible immediately.
2. Tap Search & filters to reveal the search fields. Search by serial
   number (including 001 format), asset, description, proposed action,
   category, date, floor, location, priority or status. Multiple words
   match the same snag regardless of case.
3. Set any combination of date range (inclusive), category, floor, asset
   location, priority and status. The floor/location lists reflect
   real entries in the project, including missing values where applicable.
4. Choose serial ascending/descending or date newest/oldest. Apply filters
   to show matching rows and collapse the panel; the filter count and
   result count remain visible. Reset or Clear removes all filters and
   restores default sorting (serial high to low). A reversed date range shows a validation
   message. Reopening a project starts with an unfiltered register.
5. Top-level statistics always show the full active project's counts.

EXCEL EXPORT — ENTIRE PROJECT OR FILTERED RESULTS

1. Open a project, apply any desired search filters, then tap Export Excel
   within the project. The export dialogue shows matching and total counts
   as well as the currently applied filters (not unsubmitted changes).
2. Choose All snags or Filtered snags. When matching filters are applied,
   Filtered snags is selected initially. If no filters are applied or
   nothing matches, this choice is unavailable; All snags is still available.
3. Confirm the export. Filtered reports contain exactly the applied results,
   in their current sort order, with original serial numbers and photos.
   The filename ends in _Filtered.xlsx. Full reports contain all snags in
   serial order with the existing filename and Excel formatting.
4. Cancel or close the dialogue to leave the register unchanged. Exporting
   does not change any snag, filter, or project data.

STATIC HEADER & SMOOTH OPENING

• Header logo, green check and wordmark are static on every screen.
• Startup waits only for real work; there is no artificial minimum hold.
  A project tile uses a 340 ms subtle perspective/fade transition into
  the register, with no repeated branded loading screen. The green
  inline loading bar appears only if project retrieval takes over 420 ms.
• Excel and backup/restore processing retain their 1.2-second minimum
  visible progress overlay and actual processing progress.
• Long work keeps the progress overlay visible; errors skip the hold and
  startup errors offer Retry. Reduced-motion settings disable movement.
• ExcelJS still loads asynchronously from its existing CDN; startup does
  not wait for it.

COPY LAST ENTRY & QUICK ADD

• On a new snag form in a project that has saved, active snags, the small
  Copy last button copies the highest serial active snag in that project,
  independent of the active search filters.
• Copies reported date, floor, asset location, asset details, description,
  proposed action, category and priority. Original and closed photographs
  are NOT copied. The new snag has a new ID, next serial, Open status and
  no closure date. Add new evidence separately.
• The button disappears after it is used or any field or photograph is
  changed. It is absent in Edit snag and when there is no previous active
  entry. Reopening a fresh Add snag form makes it available again.
• Floating Add snag invokes the same form as the original Add snag
  button. It hides when returning to the top, leaving the register or
  opening a dialog.

REMEMBERED FLOOR AND ASSET LOCATION

• When you successfully save a new snag, that project's floor and asset
  location are saved as its last entry and auto-filled the next time you add
  a snag to the same project. Inputs remain editable and accept new values.
  Suggestions are populated from previous entries, where supported.
• Saving a blank value remembers that blank; canceling a new snag or editing
  an existing older snag does not change the defaults for future new snags.
  Other projects keep independent values.
• Existing projects/older backups without remembered metadata initialise
  from the snag with the highest serial number, if any. The saved defaults
  persist across reloads and are included in project ZIP backup metadata.
  Merging into a project already on the device retains its local defaults.

PROJECT RECOVERY

1. Click Delete project. A safety dialogue explains that the project, snags
   and photos will be moved to Trash. Cancel leaves everything unchanged.
2. Confirm to move to Trash; the notification offers Undo for 10 seconds.
3. Open Trash from the workspace navigation whenever you need to recover
   a deleted project. Restore brings back its project details, snags and
   photographs. Trash keeps projects until you manually delete them.
4. Delete permanently and Empty Trash both require a separate confirmation.
   Permanent deletion removes that project's stored data from this device.
   It cannot be undone. It does not alter previously downloaded backups.
5. Trashed projects do not contribute to active counts or Excel exports.

SNAG TRASH & RECOVERY

• Deleting a snag moves its full record, including photographs and
  closure details, into Snag Trash in that project. Active counts and
  Excel exports exclude deleted snags.
• Undo applies to the most recent deletion for five seconds and only
  in its project's active snag register. Undo restores that snag and
  removes it from Trash. All deleted snags not immediately undone
  remain available in the project's Snag Trash until manually restored
  or permanently deleted. Restore keeps the original serial, unless
  an imported legacy collision makes reassignment necessary.
• To permanently delete a snag, open Snag Trash and confirm Delete
  permanently. Restoring a deleted project also preserves its Snag Trash.
• The last still-recoverable Build 14 Undo record is migrated into Snag
  Trash on first successful opening. Older already-discarded deletions
  cannot be recovered by the update. Active project data is retained.
• All selected-project backups include deleted snags and photographs.

BACKUP AND RESTORE — COMPACT BACKUP FIX RETAINED

• Compact ZIP is the recommended backup. Each original or closed snag photo
  is exported as a JPEG copy: max longest edge 1920 px and max 204,800 bytes
  (200 KiB) per photo. Already-small eligible JPEGs are copied unchanged.
• Original-quality ZIP preserves exact original stored photo bytes.
  Compact backup does NOT overwrite local original photos; restoring it
  provides the smaller copies, not the original full-resolution files.
• For 50 photos: up to about 9.8 MiB compact photo data + project metadata.
  For 100 photos: up to about 19.5 MiB + metadata. Both original and closed
  photos count. Real file sizes differ depending on photo content.
• All-project backups include projects in Trash, so a full backup can
  recover their status as well as photos. Choose one or more projects, or Select all projects, using the checkbox
  dropdown, including trashed projects. The selected project/snags/photos
  counts and estimated file size update before export. The compact estimate
  is a photo-data upper bound, original estimate is stored photo bytes;
  metadata and ZIP overhead are extra. Actual ZIP size appears after export. Trash data occupies local storage and can
  increase the all-project backup size until permanently deleted.
• ZIP format stays version 2: project.json, images/, backup_info.json.
  The project record has optional deletedAt, lastSerialNumber and lastEntry
  metadata plus optional snagTrash. Older JSON/ZIP backups remain importable.
• Import merges projects and snags. Existing project active/Trash state
  stays unchanged; new incoming projects retain the state in the backup.
  Duplicate matching snags are skipped and missing photos can be filled.
  Conflicting snag IDs with changed details are preserved as new snags
  with new IDs/serial numbers. Older QuickOps builds do not understand
  Snag Trash; use Build 15 or later to restore Build 15 backups.
• JSZip is bundled locally. Initial ExcelJS loading still uses its existing
  CDN and may require an internet connection. Some image formats (such as
  HEIC without a browser decoder) cannot be converted to compact JPEG; use
  the original-quality ZIP in that case. A compact backup fails explicitly
  instead of silently dropping an unsupported photo.

UPGRADE THE EXISTING GITHUB PAGES APP (RECOMMENDED)

Build 17 is a separate release derived from locked Build 16.
Previous archives remain available; V2.02 is separately locked and unchanged.
The local IndexedDB database quickops-local, records store, schema version
1 and app manifest identity are retained. Use only the original multi-project
QuickOps repository, NOT the dedicated V2.01/V2.02 repository.

1. FIRST make and retain an original-quality backup on each device with
   important existing projects. Verify recovery in a separate browser
   profile if possible. Do not clear website data.
2. Extract this ZIP and open the QuickOps_Updated folder.
3. Upload ALL contents of that folder to the ROOT of the same QuickOps
   GitHub repository, replacing the existing files. Include all PNG icons,
   SVG icons, the Inter WOFF2 font, font license, HTML, CSS, JS, service worker and manifest.
   Do not upload the enclosing directory as a new website.
4. Commit the changes; wait for GitHub Pages to finish deploying.
5. Continue using the SAME published HTTPS address. IndexedDB database
   name, store name and schema version have not changed, so Build 17 uses
   the existing data at that origin. Browser/device storage remains local.
6. Open or refresh the existing app. If the old interface persists, close
   and reopen QuickOps and refresh again; the service worker cache has
   been bumped to v17. DO NOT clear website data.
7. Verify “Version 1.06” in the header and “Build 17 · Version 1.06” in Backup & restore.
   Try the new features using a small disposable TEST project first.
8. For a new iPhone installation: Safari > Share > Add to Home Screen.
   Existing installed icon updates may be controlled by iOS caching; the
   in-app logo is loaded directly from the new package.

RUN LOCALLY ON WINDOWS
Extract ZIP > open QuickOps_Updated in File Explorer > type cmd in the
address bar and press Enter. With Python 3 installed run:
  py -m http.server 8000
Open http://localhost:8000 in Chrome/Edge. Data at this localhost address
is separate from your live Github Pages app. To test your prior data,
import a copy of your backup; do not delete the live records.

VALIDATION — BUILD 17

• Automated simulated DOM/IndexedDB tests passed at 200, 500 and 1,000
  photo-bearing snags, with five successive adds at each size, accurate
  serials/IDs, retained photo sizes, batch rendering and a normal create
  requiring one duplicate-preflight project read plus one atomic project
  read/modify/write transaction. The simulator uses shared synthetic
  one-MiB Blob references, not a real gigabyte-scale device database.
• Injected stalled write and duplicate photo read tests passed: Close/
  Stop waiting requests transaction abort, rejects late callbacks and
  retains the current draft; retry commits one ID only. Production
  30-second deadline tested with accelerated timers. Existing late-commit
  acknowledgement and rapid/delayed duplicate-submit tests also passed.
• Tracked 17 opened photo URLs; all 17 released after modal close.
  Delayed camera permission and encoding callbacks after cancellation
  were ignored; camera tracks and canvas released; stale picker results
  rejected and valid current picker results accepted. Resume recovery
  tested using simulated browser UI.
• Original Build 16 ZIP SHA-256 checked. Previous Build 16 regression
  tests rerun, including original photo bytes on backup/restore,
  project/snag Trash, five-second Undo, copy and selective export choices.
• No physical iPhone, Safari WebKit or Windows device testing was
  performed; the observed freeze's exact device trigger is not confirmed.
  The fix prevents the reproduced application-level stalls but cannot
  guarantee recovery from an OS/browser process termination or a truly
  blocked main thread. Test with the actual 200+ snag project after backup.

PREVIOUS BUILD 16 VALIDATION

• Automated simulated DOM and storage tests passed the five-second boundary,
  late-click rejection, latest-deletion-only Undo, home/other-project
  scoping, reentry without timer renewal, and manual restoration retaining
  original photo bytes and serial. A timely Undo is honored even if storage
  completion is delayed. Separate project deletion Undo remains unchanged.
• Reran Build 15 duplicate-save, mobile-form and compatibility regressions.
  Live iPhone and desktop testing remains necessary.

PREVIOUS BUILD 15 VALIDATION

• Verified original Build 14 ZIP SHA-256 before extracting a new working copy.
  Database identity, schema, PWA manifest, icons, bundled font and JSZip
  are unchanged. The original Excel export function is identical.
• Automated JavaScript tests with simulated DOM and IndexedDB transactions
  passed: legacy Undo migration and exact photo bytes, saved serials and
  metadata; default latest-first sort; floating Add snag visibility;
  remembered fields; Copy last exact field values, no photos, new ID,
  serial, Open status; hiding copy on edits/use; multi-delete, latest-only
  Undo, individual restore and confirmed permanent delete.
• Real bundled JSZip verified multi-project original-quality packaging,
  selected-project exclusion, Trash photo references and exact bytes,
  selected-project counts and file-size estimates, merge of older backups
  without resurrecting local Snag Trash and restoration to an empty store.
  Compact ZIP packaging was tested with a simulated photo encoder.
• Simulated ExcelJS verified the original eight-column layout, active-only
  report selection and original photo embedding calls. The actual ExcelJS
  workbook serialization, iPhone Safari UI/animation, native camera,
  image encoding and installed PWA upgrade have not been live-device tested.
• JavaScript, HTML ID references, assets and service-worker cache isolation
  were checked. Verify the deployed app on a small disposable TEST project
  before relying on it. Retain original-quality backups from Build 14.

THIRD-PARTY CODE & FONTS
JSZIP-LICENSES.txt — JSZip and bundled dependencies.
INTER-OFL.txt — Inter Variable, SIL Open Font License, bundled locally.
No externally loaded font or icon library is needed. If the local font
fails to load, the app falls back to Arial or the system sans-serif.

© Bisor Davidson 2027
