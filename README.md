# Build 122 — Neutral Digital Signage Foundation (DEV preview)

Based on Build 121 stable. Do not upload over the former installation or use its endpoint. The original archive is unchanged. No original content images or sheet data are included.

## Preview
Run `python -m http.server 8000` in this folder and open `http://localhost:8000/dashboard-v3.html`, or upload the contents to a **new** DEV repository (suggested name: `universal-signage-dev`). Keep config.js's endpoint empty during initial preview. The local placeholder returns an explicit configuration error, not production data. No backend changes are made. Errors and missing telemetry are expected. Do not use save/restore operations until the new backend exists.

## Scope
Neutral dashboard/player branding, new generic logo/favicon, isolated browser storage keys, version metadata, separate configuration, no prior Apps Script URL or GitHub repository. Existing backend result message identifiers remain unchanged for compatibility. Existing screen names, tab routing, promo defaults, historical release details and business hours are intentionally retained at this stage. Build 123 will address screen identity; Build 124 business hours; Build 125 routing/profiles; Build 126 integration testing. The supplied Build 121 update archive did not include CSS; the most recent available stylesheet (Build 120 PROD) is included for preview. Verify styling against the actual Build 121 stylesheet before production. Image index starts with interface assets only; workflow can regenerate it. No claim of live functional compatibility until new Sheets and Apps Script are connected and tested.
