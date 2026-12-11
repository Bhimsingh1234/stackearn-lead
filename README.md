# StackEarn Lead Finder V4.2 — Rajasthan Edition

V3 upgrades the supplied V2 codebase with a larger responsive dashboard, Rajasthan city selection, server-side lead pagination, discovery-date tracking, multi-page Places discovery campaigns, saved profiles, approval-queue email drafts, and a Chrome Extension that can manually capture the active tab.

## Important implementation boundaries

- A campaign target of 100/200/500 is a target, not a guarantee. Google Places Text Search has per-query page/result limits. The discovery service paginates up to three pages for each selected city and runs a small set of related query variants, deduplicating by Place ID. Actual unique results depend on category coverage, selected cities, API limits and billing.
- This V3 currently integrates Google Places API (New). The discovery architecture is service-based and can be extended with additional providers, but no second commercial data provider is activated by default. Add only providers whose terms, licensing, and contact-data rights have been reviewed.
- `firstDiscoveredAt` and `lastDiscoveredAt` are dates recorded by StackEarn. They are not Google listing-created dates.
- Google Places does not generally expose the original date a place listing was created. `googleListingDate` remains null and the dashboard displays “Not provided by Google”. Do not infer or invent this date.
- `websiteStatus=not_found` means Places did not return a website; it does not prove the business has no website.
- Email draft creation and approval are implemented. Actual sending is deliberately not enabled. Configure an approved email provider, verified sender identity, suppression/unsubscribe handling, rate limits, bounce/reply webhooks and compliance checks before adding a send action. Never send to guessed or unverified email addresses.
- The extension is a user-triggered research helper. It captures the active tab title and URL after the user clicks Capture, then submits it to the local API. It does not scrape pages in the background.
- Existing Google Places data is subject to Google Maps Platform terms, attribution, storage and caching requirements. Review current policies and adapt retention/display before production. The current V2-derived CRM model still stores provider-returned details; this requires a Google policy review before production deployment.
- Authentication, role-based access control, production TLS, cloud deployment, backups, monitoring and provider-specific email sending are not production-complete. Do not expose the development API publicly as-is.

## Requirements

- Node.js 20+ recommended
- npm
- MongoDB Atlas or local MongoDB
- Google Cloud project with Places API (New) enabled and billing configured

## Setup

1. Extract the ZIP.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Create a private root `.env`:

   ```bash
   cp .env.example .env
   ```

4. Set `MONGODB_URI` and `GOOGLE_PLACES_API_KEY`. Do not commit or share `.env`.
5. Start the API:

   ```bash
   npm run dev:api
   ```

6. In another terminal start the dashboard:

   ```bash
   npm run dev:dashboard
   ```

7. Open `http://localhost:5173`. API health: `http://localhost:5001/api/v1/health`.

## Chrome Extension

1. Build it:

   ```bash
   npm run build:extension
   ```

2. Open `chrome://extensions`.
3. Enable Developer mode.
4. Choose Load unpacked.
5. Select `apps/extension/dist`.

The extension requires the local API on port 5001 for manual capture. It also opens the dashboard at `http://localhost:5173`.

## Discovery

- Choose industry and category.
- Select one or more Rajasthan cities.
- Choose a target count (20, 40, 50, 100, 200 or 500).
- Start a campaign.
- The API paginates supported Places pages, runs category query variants and deduplicates results by Place ID.
- The dashboard uses server-side pagination: 20, 40, 50 or 100 rows per page.
- Search Profiles can be saved and run manually or daily.

For broad statewide discovery, select multiple cities. A large statewide campaign can use substantial API quota and incur Google Maps Platform charges. Start with a small pilot and monitor usage.

## Daily scheduler

In `.env`:

```env
DAILY_DISCOVERY_ENABLED=true
DAILY_DISCOVERY_TIME=09:00
APP_TIMEZONE=Asia/Kolkata
```

Create profiles and leave Daily schedule enabled. The API process must stay online at the scheduled time. On a local Mac, the machine must remain awake and connected. For dependable automation deploy the API/worker to an always-on server and supervise it with PM2 or an equivalent process manager.

## Email workflow

- Use a lead row’s Draft email action only when a verified email is present in the CRM.
- Save the draft.
- Review it in Email Outreach.
- Approve or reject it.
- Approval does not send the email. Provider integration is intentionally not active in this build.

## Main API endpoints

- `GET /api/v1/health`
- `GET /api/v1/options`
- `GET /api/v1/leads?limit=20&page=1`
- `GET /api/v1/leads/stats/summary`
- `GET /api/v1/leads/:id`
- `PATCH /api/v1/leads/:id/status`
- `POST /api/v1/discovery/search`
- `GET/POST /api/v1/profiles`
- `PATCH/DELETE /api/v1/profiles/:id`
- `POST /api/v1/profiles/:id/run`
- `POST /api/v1/leads/manual`
- `GET/POST /api/v1/outreach/drafts`
- `PATCH /api/v1/outreach/drafts/:id/decision`
- `GET /api/v1/activity`

## Environment variables

See `.env.example`. The API loads the root `.env` explicitly. `PORT` defaults to 5001.
\n\n## Phase 2 (V4)\n\nSee [README-PHASE2.md](./README-PHASE2.md) for AWS SES setup, Marketing Panel workflow, WhatsApp prerequisites and production limitations.\n
## V4.1 UI and follow-up update

- Dashboard tables use compact single-line cells with ellipsis; address remains multi-line.
- Business Leads retains server-side pagination (20/40/50/100 rows per page).
- Added Follow-ups module with linked lead, due date/time, notes, complete/reopen actions.
- Marketing Panel retains SES campaign creation and explicit send action.
- WhatsApp sending remains disabled until Meta WhatsApp Business Platform credentials, approved templates and opt-in are configured.

### Follow-up API
- `GET /api/v1/followups`
- `POST /api/v1/followups`
- `PATCH /api/v1/followups/:id`

### Validation
Run `npm run build` from the project root. This runs API syntax checks and frontend/extension production builds. Real AWS SES delivery still requires your own verified sender, correct SES region, IAM permission, HTTPS `PUBLIC_API_URL`, MongoDB and valid recipient permission.

## V4.2 CRM workflow update

- Replaced the native multi-select city control with a searchable-feeling checkbox grid, Select all and Clear controls.
- Marketing prospect list now uses server-side pagination, search, email-status filters and row numbering across pages.
- Added direct Call and WhatsApp click-to-chat actions on lead rows; these log a contact activity and set the lead to CONTACTED.
- Added a clear manual email verification form with source and operator confirmation.
- Added one-recipient SES send action for manual outreach, with verified-email and marketing-permission checks.
- Bulk email campaigns remain draft-first and require explicit Review & Send confirmation.
- Campaign history, follow-ups, saved profiles, email drafts and activity feed have visible list pagination.
- WhatsApp Business API bulk campaigns remain disabled because Meta/WABA credentials, templates, webhook and WhatsApp-specific opt-in are not configured.

## Contact and email workflow

1. Discover businesses using Google Places.
2. In Marketing Panel, add the business email and record the official source checked by an operator.
3. Record marketing permission only where a genuine permission basis exists. Google Places discovery is not marketing consent.
4. For one-to-one outreach, choose **Send email** on that lead. For a batch, select eligible leads and create a campaign draft, then use **Review & Send**.
5. For phone contact, choose **Call**. For manual WhatsApp, choose **WhatsApp** to open a one-to-one WhatsApp chat. Bulk WhatsApp sending is not enabled.
6. Log next actions in Follow-ups.

## Release validation and go-live boundaries

- Backend JavaScript syntax checks and dashboard JSX transpilation are performed for this package.
- Run `npm install` and `npm run build` on the deployment machine before release.
- End-to-end checks require the user's own MongoDB, Google Places API key, AWS IAM credentials, verified SES identity in the selected India region, and public HTTPS API URL.
- This package does not claim production security certification: authentication/roles, rate limiting, campaign worker queue, SES SNS delivery/bounce webhooks, monitoring, backups and formal Google Maps Platform data-retention/policy review are still required before exposing it publicly.
- WhatsApp API is not active until Meta configuration and template/opt-in requirements are completed.

Google Places generally does not provide business email addresses. Email fields are populated only when an operator adds and manually verifies an address from a trusted source or when a separately licensed enrichment provider is integrated. The app does not guess or fabricate emails.

## V4.2 API additions
- `GET /api/v1/marketing/leads?page=1&limit=20&q=...` — paginated/filterable marketing list.
- `POST /api/v1/leads/:id/contact` — records a user-initiated CALL or WHATSAPP contact action.
- `POST /api/v1/leads/:id/send-email` — sends one SES email after verified email and marketing-permission checks.
- `POST /api/v1/marketing/campaigns` and `POST /api/v1/marketing/campaigns/:id/send` — create a bulk draft and explicitly send after review.

## V4.3 secure deployment (Vercel + Render)

This release adds invite-only login, bcrypt password hashes, signed 8-hour HttpOnly sessions, CSRF header validation, strict origin allow-list CORS, Helmet headers, MongoDB query sanitization, global API throttling, login and email-send throttling, active-user checks, admin/staff authorization, an administrator console, and admin-only single/bulk lead deletion with MongoDB transaction-based cleanup of linked follow-ups, outreach drafts, campaign recipient references and attributable activity records.

### 1. Create the first administrator (one time)

1. Copy `.env.example` to root `.env` locally, set `MONGODB_URI`, and generate `JWT_SECRET` using `openssl rand -hex 64` for local API runs.
2. Run from the repository root:

```bash
export ADMIN_EMAIL='owner@example.com'
export ADMIN_NAME='StackEarn Owner'
read -s ADMIN_PASSWORD
export ADMIN_PASSWORD
npm install
npm run admin:create
unset ADMIN_PASSWORD ADMIN_EMAIL ADMIN_NAME
```

The command refuses to create an account if any user already exists. Add your local IP temporarily to the Atlas network allow-list for this one-time seed if needed, then remove it. At least one active admin is always required. There is no public registration endpoint. Create later staff accounts from Admin Panel after signing in.

### 2. Deploy API to Render

- Create a Web Service from this repository, root directory `.`.
- Build command: `npm install && npm run build -w apps/api`
- Start command: `npm run start -w apps/api`
- Health check: `/api/v1/health`
- Add environment variables: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET` (generate with `openssl rand -hex 64`), `DASHBOARD_ORIGIN=https://dashboard.stackearn.com`, `COOKIE_SAME_SITE=strict`, `GOOGLE_PLACES_API_KEY`, `GOOGLE_PLACES_DAILY_MAX_SEARCHES=30`, `DAILY_DISCOVERY_ENABLED=false`.
- Attach the custom API domain `api.stackearn.com` and configure its HTTPS certificate.
- Keep all secrets in Render environment settings, never in Git.

### 3. Deploy dashboard to Vercel

- Import the same repository, root directory `.`.
- Build command: `npm install && npm run build:dashboard`
- Output directory: `apps/dashboard/dist`
- Add build environment variable `VITE_API_URL=https://api.stackearn.com/api/v1`.
- Attach `dashboard.stackearn.com` and redeploy after setting the variable.

Use custom subdomains under the same parent domain so the HttpOnly cookie can use `SameSite=Strict` while API CORS remains exact-origin. If you use unrelated default Vercel/Render hostnames, set `COOKIE_SAME_SITE=none` and ensure HTTPS; browser third-party-cookie restrictions can still interfere, so custom domains are strongly recommended.

### 4. Database and email provider

- In MongoDB Atlas, allow the Render service's outbound IPs where available; avoid opening the database to the entire internet. Use a dedicated least-privilege database user and backups.
- SES sending requires an AWS account with SES production access and IAM credentials. Render has no EC2 instance role; if SES is still used, add `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` as Render secrets. If no AWS account/credentials are available, email sending remains unavailable until another provider is integrated.
- The Vercel dashboard never receives MongoDB, Google Places or AWS secrets. Only `VITE_API_URL` is public.

### Security limitations

No application can be guaranteed 100% breach-proof. This release is a security baseline, not a third-party penetration-test certificate. Before handling real customer data, test login/session expiry, role restrictions, CSRF, deletion transactions, CORS, rate limits, backup/restore, and dependency vulnerabilities. Keep dependencies patched and enable MFA on Vercel, Render and MongoDB accounts. The Chrome extension is not yet wired to this cookie-session login flow; use the web dashboard for authenticated CRM access until extension authentication is implemented.

Application-level MFA is not implemented in this release. Use strong unique passwords and enable MFA on the Vercel, Render and MongoDB Atlas owner accounts. For a high-risk production environment, add application MFA and an independent penetration test before launch.
