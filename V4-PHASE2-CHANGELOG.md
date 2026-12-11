# V4 Phase 2 changelog

- Added Marketing Panel navigation and prospect table with S.N., business name, email, phone, address, discovery date, website, consent and colored lead status.
- Added essential industry, city, website and lead-status filters.
- Added manual business email entry with trusted-source verification record.
- Added explicit marketing permission record with source and timestamp; campaign API rejects leads without permission and verified email.
- Added campaign draft review and explicit send confirmation.
- Added AWS SES v2 sending service using AWS SDK credential provider chain (IAM role / AWS CLI profile).
- Added campaign recipient-level accepted/failed/suppressed records and unsubscribe link endpoint.
- Added WhatsApp setup-required state; WhatsApp sending is not active because Meta API credentials and approved templates are not supplied.
- Added SES and WhatsApp setup instructions in README-PHASE2.md.

Validation: Node syntax checks passed for API routes, email service, Lead model, Campaign model and server. Full npm dependency install and Vite production build were not run in this environment; run `npm install` and `npm run build` locally before deployment.

- Corrected the Lead schema to persist/query `emailStatus` and `emailVerificationSource`, required by the V4 email verification and marketing filters.
- Clarified AWS India region selection: Mumbai (`ap-south-1`) or Hyderabad (`ap-south-2`), always matching the region where SES identity and production access are enabled.
