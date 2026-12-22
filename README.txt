QUICKOPS PWA – BUILD 10
BRANDING, PROJECT TRASH & SAFE DELETION
© Bisor Davidson 2027

APPROVED CHANGES

• New monochrome Liquid Glass Q logo with green tick, using the approved
  artwork; new browser, PWA and iPhone Home Screen icons.
• Liquid Glass header only, with the exact brand capitalization QuickOps,
  Helvetica Bold (Arial fallback if Helvetica is unavailable).
• Flat, minimalist interface below the header. Existing project cards,
  snag forms, priorities, categories and workflow retained. Main screen
  uses real active-project counts, project search and closed-snag progress.
• Manrope regular/bold for the interface, Space Grotesk for serial numbers
  and dashboard counts; these fonts are bundled locally for offline use.
• Updated footer: © Bisor Davidson 2027.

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
  The project record now has an optional deletedAt field and serial
  watermark. Older JSON/ZIP backups remain importable in Build 10.
• Import merges projects and snags. Existing project active/Trash state
  stays unchanged; new incoming projects retain the state in the backup.
  Duplicate matching snags are skipped and missing photos can be filled.
  Conflicting snag IDs with changed details are preserved as new snags
  with new IDs/serial numbers. Older QuickOps builds do not understand
  the Trash feature; use Build 10 or later to restore Build 10 backups.
• JSZip is bundled locally. Initial ExcelJS loading still uses its existing
  CDN and may require an internet connection. Some image formats (such as
  HEIC without a browser decoder) cannot be converted to compact JPEG; use
  the original-quality ZIP in that case. A compact backup fails explicitly
  instead of silently dropping an unsupported photo.

UPGRADE THE EXISTING GITHUB PAGES APP (RECOMMENDED)

1. FIRST make and retain an original-quality backup on each device with
   important existing projects. Verify recovery in a separate browser
   profile if possible. Do not clear website data.
2. Extract this ZIP and open the QuickOps_Updated folder.
3. Upload ALL contents of that folder to the ROOT of the same QuickOps
   GitHub repository, replacing the existing files. Include all PNG icons,
   TTF fonts, font licenses, HTML, CSS, JS, service worker and manifest.
   Do not upload the enclosing directory as a new website.
4. Commit the changes; wait for GitHub Pages to finish deploying.
5. Continue using the SAME published HTTPS address. IndexedDB database
   name, store name and schema version have not changed, so Build 10 uses
   the existing data at that origin. Browser/device storage remains local.
6. Open or refresh the existing app. If the old interface persists, close
   and reopen QuickOps and refresh again; the service worker cache has
   been bumped to v10. DO NOT clear website data.
7. Open Backup & restore and look for “Build 10 · Branding & safe deletion”.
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

VALIDATION
Build 10 passed automated JavaScript tests using a simulated IndexedDB
transaction store and UI controls, real JSZip and native image encoding:
- Project deletion cancellation/acceptance, active totals, Undo, Restore,
  permanent deletion, Empty Trash cancellation/acceptance.
- Single-level snag Undo, recovery of photo Blob and serial reservation.
- Actual compact and original-quality backup creation (three images),
  200 KiB limit, exact source bytes in original mode, import and merge
  preserving Trash status, and restoring trashed projects.
- JavaScript syntax and HTML/manifest/cache asset references checked.
A full browser executable was unavailable in the verification environment;
these are code-level tests, not an end-to-end iPhone/Safari/Windows browser
certification. The existing ExcelJS export and native camera routines
were retained but were not exercised on real devices in this build.
Before relying on Build 10, test the published version with a disposable
project and confirm photo picker, report export and backup/restore on iPhone.

THIRD-PARTY CODE & FONTS
JSZIP-LICENSES.txt — JSZip and bundled dependencies.
MANROPE-OFL.txt — Manrope, SIL Open Font License.
SPACE-GROTESK-OFL.txt — Space Grotesk, SIL Open Font License.
Helvetica is not redistributed; the device's installed Helvetica is used
when available, with Arial and generic sans-serif fallbacks.

© Bisor Davidson 2027
