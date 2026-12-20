QUICKOPS PWA – WINDOWS + IPHONE
UPDATED BUILD – EXPORT SIZE TARGET + MOBILE CAMERA FLASH

WHAT THIS IS
A mobile-first Progressive Web App starter. It stores project data and photos locally in the browser using IndexedDB. No user account or cloud sync is included.

IMPORTANT SINGLE-DEVICE BEHAVIOUR
The Windows browser and iPhone Safari have separate local storage. They do NOT automatically sync. If you want to move records between them, use Backup & Restore in the app. A backup contains project records and original image data.

FEATURES
- Create, reopen, edit and delete projects (deleting a project also deletes its snags after confirmation)
- Edit and delete individual snags; serial numbers remain unchanged when editing
- Sequential snag numbering per project
- Three-digit serial numbers (001, 002, 003...) per project
- Asset details, asset location, floor, description, date, trade and priority
- Category options: HVAC, ELECTRICAL, PLUMBING, CIVIL, MECHANICAL, FLS, CBES, OTHERS, SPECIALIST and FACADE
- Original and closed photo capture / image selection
- Local browser storage and offline shell after first load
- Excel XLSX export with export-only adaptive JPEG compression, allocated to target approximately 1 MB per 50 snags; original photos in the app are not modified. The target depends on photo content and workbook overhead.
- Mobile camera preview with Flash ON/OFF when the browser exposes torch control; otherwise use “Use device camera” to open the phone's native camera controls.
- Full JSON backup and restore

RUN LOCALLY ON WINDOWS
1. Extract the ZIP.
2. Install Python 3 from https://www.python.org/downloads/ if it is not already installed.
3. Open the extracted folder in File Explorer.
4. Click the address bar, type cmd, press Enter.
5. Run: py -m http.server 8000
6. On that same PC, open http://localhost:8000
7. For PWA install testing, use a supported browser such as Chrome or Edge and choose the install icon / Install app from the browser menu. Service workers work on localhost.

GET IT ON IPHONE
To install as a Home Screen web app, the files must be hosted on an HTTPS website. This ZIP does not itself publish the app. You can deploy the folder to a static HTTPS host such as GitHub Pages or Netlify. Then:
1. Open the HTTPS app URL in Safari on iPhone.
2. Tap Share.
3. Choose Add to Home Screen.
4. Enable Open as Web App if that option appears, then Add.

PHOTO / DATA NOTES
- Photos are stored locally in the browser's IndexedDB. Avoid clearing Safari/Chrome website data or uninstalling/resetting the browser without first downloading a QuickOps backup.
- iPhone and Windows each maintain their own independent database. Use Backup & Restore to transfer a JSON backup manually.
- The XLSX export places the original snag photo in the Picture column. Export copies are resized/compressed to a per-project size budget; source photos stored in QuickOps remain unchanged. A target of about 1 MB per 50 snags is approximate and may vary with photo detail and workbook overhead.
- For privacy, do not use a shared/public computer for confidential project records.

CURRENT LIMITATIONS
- No automatic cloud sync or multi-user collaboration.
- No user login / encryption layer.
- ExcelJS is loaded from jsDelivr CDN on first load; internet access is needed if that library is not cached.
- Camera preview requires HTTPS (or localhost) and camera permission. Flash ON/OFF is available only on devices/browsers that expose the torch API. On iPhone Safari, torch control may not be exposed; choose “Use device camera” to use the native camera's flash controls. The photo picker can also select from the gallery.
- This is a working starter for testing, not an audited enterprise or App Store release.
