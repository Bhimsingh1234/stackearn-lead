# V3 change log

- Reworked dashboard with larger typography, responsive sidebar/cards/forms/tables.
- Added Rajasthan city list and multi-city campaign selector.
- Added discovery campaign target selector: 20, 40, 50, 100, 200, 500.
- Added bounded multi-page Places search and related query variants with Place ID deduplication.
- Added firstDiscoveredAt and lastDiscoveredAt tracking.
- Added server-side lead pagination (20/40/50/100), date filters, and current-page CSV export.
- Added Google listing date field but correctly displays unavailable unless independently verified.
- Added approval queue for email drafts; sending remains disabled until provider and compliance controls are implemented.
- Upgraded Chrome Extension to user-triggered active-tab capture and dashboard launch.
- Added root .env loading in API and updated API port default to 5001.
- Excluded the uploaded .env, backend logs, node_modules and generated dist files from this release.
