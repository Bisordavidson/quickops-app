QUICKOPS PWA – UPDATED BUILD
ZIP BACKUP + MOBILE PHOTO PICKER + COPYRIGHT FOOTER

WHAT IS INCLUDED
- ZIP backup with project.json, images/ and backup_info.json.
- Compact ZIP backup option: creates JPEG copies up to 1920 px, using adaptive quality. This reduces backup size while retaining the source photographs unchanged in QuickOps.
- Original-quality ZIP backup option: preserves the image files as stored in QuickOps.
- ZIP import and old QuickOps JSON import.
- Imports MERGE with existing projects; they do not clear the current database.
- Duplicate snags with matching IDs and matching non-photo fields are skipped. Conflicting snag IDs are retained as new snag entries with new serial numbers.
- Original and closed snag photographs are supported in backups.
- Photo picker no longer forces the camera. Choose photo opens the normal iPhone Photos/Files picker; the separate camera control remains available.
- Dedicated native camera fallback and in-app camera preview with Flash ON/OFF where supported.
- Selected photographs are kept in their original file form in local IndexedDB. Compact backup and Excel exports process copies only.
- Existing Excel export, project/snags editing, serial numbers, categories and priorities are retained.
- Footer: © Bisor Davidson.

IMPORTANT IMAGE QUALITY NOTE
Compact ZIP backups are smaller because each photo copy is converted to JPEG and resized to a maximum 1920 px. The live photo stored in QuickOps is not changed by creating either backup. If you need a byte-for-byte image-file backup, use “Download original-quality ZIP backup”; it may be large. Restoring a compact ZIP restores the compact JPEG copy, not the original full-resolution source. Keep your original JSON backup until you have verified the new backup and restore process.

BACKUP CONTENTS
QuickOps_Backup.zip
  project.json       Project/snags data and image references
  images/            Original or compact image files, depending on export choice
  backup_info.json   Backup format/version, image mode and image index

IMPORT BEHAVIOUR
- ZIP: reads project.json, validates every referenced image, then merges records.
- Legacy JSON: reads the existing {app:"QuickOps", records:[...]} format, including Base64 data-URI photos.
- Existing projects are never cleared by import.
- When a project ID already exists, incoming unique snags are added to that project.
- Duplicate snag IDs with matching details are skipped; conflicting entries are preserved under a new ID and serial number.
- The import summary reports projects, snags, duplicates, conflicts and photos.

RUN LOCALLY ON WINDOWS
1. Extract the ZIP.
2. Install Python 3 from https://www.python.org/downloads/ if it is not already installed.
3. Open the extracted folder in File Explorer.
4. Click the address bar, type cmd, press Enter.
5. Run: py -m http.server 8000
6. On that same PC, open http://localhost:8000
7. For PWA install testing, use Chrome or Edge and choose Install app from the browser menu.

DEPLOY TO GITHUB PAGES / IPHONE
1. Extract this ZIP.
2. Upload all files inside the QuickOps folder to the root of your existing quickops-app GitHub repository, replacing the old versions.
3. Commit the changes.
4. Open the HTTPS GitHub Pages URL in Safari on iPhone.
5. Refresh the page. If an older version remains, close the app fully and reopen it; service worker cache version has been increased to v8.
6. To install, use Safari > Share > Add to Home Screen.

IMPORTANT DATA SAFETY
- The app stores records locally in the browser's IndexedDB. Windows and iPhone storage are separate and do not automatically sync.
- Do not clear Safari/Chrome website data or uninstall/reset the browser before exporting a backup.
- Make and verify a backup before replacing the live application.
- First ZIP backup/import may require internet access to load JSZip from jsDelivr. Once cached by the service worker, it may work offline.
- Large original-quality backups can require substantial free device memory during ZIP generation/import.
- The ZIP workflow has been code-checked but must still be tested on your iPhone and Windows browser before relying on it for project records.
- The compact ZIP option is a resized JPEG backup. Use original-quality ZIP if exact source-image preservation is required.
