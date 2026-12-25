QUICKOPS PWA – BUILD 14 · VERSION 1.03
STATIC VERSIONED HEADER, FILTERED EXCEL EXPORT & TIMED LOADING SCREENS
© Bisor Davidson 2027

APPROVED CHANGES

• Version 1.03 appears in small text beside the QuickOps wordmark.
• Header logo and wordmark remain static at launch and during navigation.
• Flat matte white header and a simplified navy/monochrome Q building logo
  with green check. No liquid glass, gradients, or frosted-glass effects.
• Consistent, locally bundled Inter variable font for the wordmark, titles,
  labels, entries, serial numbers and counts. Tabular numbers and a unified
  set of lightweight vector outline icons throughout.
• Flat project cards with real active-project counts, project search and
  closed-snag progress; copyright remains © Bisor Davidson 2027.
• The header backup shortcut has been removed; Backup & restore stays
  available from the bottom navigation.
• The existing project, snag, original/closed photo, edit and close-out
  workflows and report export format are retained.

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
   restores default sorting. A reversed date range shows a validation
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

STATIC HEADER & LOADING

• The header logo, green check and wordmark are static on every screen.
  The separate loading overlay retains its approved animation and timing.
• The loading overlay now shows for at least the approved minimum:
    First successful launch of Build 14 on this browser/device: 1.5 sec
    Subsequent fresh launches/reloads:                            1.2 sec
    Opening a project:                                           0.6 sec
    Excel export (all or filtered):                               1.2 sec
    Compact or original ZIP export and ZIP/JSON import:           1.2 sec
    Fade-out:                                                    0.25 sec
  Timing starts when the overlay becomes visible. If real processing takes
  longer, the overlay remains visible until the operation completes; the
  minimum is not an additional delay. The completion status is honest:
  100% is displayed during any remaining hold only after work is done.
  The first-launch preference is stored locally, separately from inspection
  data. Returning to an already open app does not add another launch delay.
• Actual progress is shown for measurable phases; otherwise an animated
  indicator remains visible. Routine navigation, snag forms and the export
  options dialog still avoid showing a loader for fast operations.
• Errors skip the minimum hold and release the interface; startup errors
  offer a Retry button. Reduced-motion settings remove the fade animation.
• The existing ExcelJS CDN dependency loads asynchronously, so first
  launch does not wait for it. Excel export waits for it when necessary.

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

SNAG RECOVERY

Individual snag deletion takes effect immediately, without a confirmation
or dedicated Trash. A notification and an Undo last deletion control let
you restore the most recently deleted snag, including its photographs.
One last deleted snag is retained on this device (also across reloads)
until you undo it or delete another snag. The previous one is then no
longer recoverable through Undo. The next serial number is reserved to
avoid collisions if you add a snag before undoing.
If the snag's project is in Trash, restore the project first. Permanently
deleting its project also deletes that project's pending snag recovery.
The pending snag is not included in exported backups; undo it before
backing up if you want to keep it in the backup.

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
  recover their status as well as photos. A single project can be selected,
  including a trashed project. Trash data occupies local storage and can
  increase the all-project backup size until permanently deleted.
• ZIP format stays version 2: project.json, images/, backup_info.json.
  The project record has optional deletedAt, lastSerialNumber and lastEntry
  metadata. Older JSON/ZIP backups remain importable in Build 14.
• Import merges projects and snags. Existing project active/Trash state
  stays unchanged; new incoming projects retain the state in the backup.
  Duplicate matching snags are skipped and missing photos can be filled.
  Conflicting snag IDs with changed details are preserved as new snags
  with new IDs/serial numbers. Older QuickOps builds do not understand
  the Trash feature; use Build 14 to restore Build 13 or 14 backups and retain remembered values.
• JSZip is bundled locally. Initial ExcelJS loading still uses its existing
  CDN and may require an internet connection. Some image formats (such as
  HEIC without a browser decoder) cannot be converted to compact JPEG; use
  the original-quality ZIP in that case. A compact backup fails explicitly
  instead of silently dropping an unsupported photo.

UPGRADE THE EXISTING GITHUB PAGES APP (RECOMMENDED)

Build 14 is a separate release. Locked Build 12 and Build 13 ZIPs are unchanged. The local
IndexedDB database quickops-local and schema version 1 are retained.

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
   name, store name and schema version have not changed, so Build 14 uses
   the existing data at that origin. Browser/device storage remains local.
6. Open or refresh the existing app. If the old interface persists, close
   and reopen QuickOps and refresh again; the service worker cache has
   been bumped to v14. DO NOT clear website data.
7. Verify “Version 1.03” in the header and “Build 14 · Version 1.03” in Backup & restore.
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

VALIDATION — INHERITED BUILD 13 BASELINE
Build 13 passed automated JavaScript tests using simulated UI controls and
an IndexedDB transaction store, real JSZip and native image encoding:
- Full/filtered Excel export selection, original serials, row order, image
  embedding API calls and filenames, unavailable filtered option, cancel,
  and dependency-error recovery, using a simulated ExcelJS workbook.
- Startup, first/subsequent launch timing and operation minimum durations,
  long-work behaviour, fade/release, progress, error recovery, and logo
  animation re-entry logic.
- Search panel initially collapsed, open/close on toggle and Apply;
  serial, date range, category, floor, asset location, priority and
  status combined filtering; text search, case-insensitive locations,
  missing location, invalid date range, reset, clear, sort, and counts.
- Remembered floor/location across new saves, edit/cancel isolation,
  project isolation, blank values, older record fallback and ZIP metadata.
- Project deletion confirmation cancellation/acceptance, project Undo,
  Trash restore, permanent deletion, Empty Trash, active totals.
- Single-level snag Undo, photograph Blob preservation and serial reservation.
- Actual compact and original-quality backup creation (three images),
  200 KiB limit, exact source bytes in original mode, import and merge
  preserving Trash status and restoring projects.
- JavaScript syntax, HTML IDs, form/SVG/font/manifest/service-worker
  resource references checked.
For Build 13, a full browser executable was unavailable; these were code-level tests, not
real-device iPhone/Safari/Windows browser certification. Native camera and actual ExcelJS workbook serialization were not exercised;
Excel selection, rows and photo embedding calls were tested with a mock.
Test the deployed app on a small disposable project before relying on it.

VALIDATION — BUILD 14
JavaScript syntax, scoped source changes, static header class removal,
version label, HTML IDs, manifest and service-worker asset references
were checked. Simulated loading tests confirmed first/subsequent launch,
all approved operation delays, long-operation and failure handling.
IndexedDB name, store, schema and all inspection/report/backup logic
remain unchanged. A working browser executable was unavailable, so
real-device visual, PWA installation, camera and Excel export tests
were not performed for Build 14.

THIRD-PARTY CODE & FONTS
JSZIP-LICENSES.txt — JSZip and bundled dependencies.
INTER-OFL.txt — Inter Variable, SIL Open Font License, bundled locally.
No externally loaded font or icon library is needed. If the local font
fails to load, the app falls back to Arial or the system sans-serif.

© Bisor Davidson 2027
