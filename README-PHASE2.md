# StackEarn Lead Finder V4 — Phase 2 Marketing & SES

## Included in this package

- Marketing Panel with compact industry/city/website/lead-status filters.
- Prospect list with S.N., business name, email, phone, address, first-discovered date, website, permission and color-coded lead status.
- Manual business email entry; verified flag is only set after the operator checks a trusted source.
- Explicit marketing permission record with source and timestamp.
- Select eligible recipients and create an editable email campaign draft.
- Explicit Review & Send action; server revalidates verified email and marketing permission before sending.
- AWS SES v2 sending via AWS SDK default credential chain.
- Per-recipient accepted/failed/suppressed result saved to MongoDB.
- Unsubscribe link in every marketing email and public unsubscribe endpoint.
- WhatsApp channel visibly marked setup-required; no messages are sent until Meta credentials, opt-in and approved templates are configured.

## 1. Install and start

From the extracted project root:

```bash
npm install
cp .env.example .env
```

Keep your existing MongoDB URI and Google Places API key in `.env`. Do not replace them with placeholders.

Run the API and dashboard in separate terminals:

```bash
npm run dev:api
npm run dev:dashboard
```

Open http://localhost:5173.

## 2. AWS SES setup

You confirmed SES production access and domain DNS authentication. Still verify the sender identity in the same AWS region used below.

1. Open Amazon SES in the AWS India region where you completed verification. AWS India regions include `ap-south-1` (Mumbai) and `ap-south-2` (Hyderabad). **Do not assume Mumbai automatically:** choose the exact region in which `stackearn.com` and the sender identity are verified and production access is enabled.
2. In SES → Verified identities, confirm `stackearn.com` is Verified and DKIM status is Successful in that same region.
3. In SES → Account dashboard, confirm production access (out of sandbox) in that same region. SES verification and production status are regional.
4. Create an IAM policy limited to `ses:SendEmail` (and `ses:SendRawEmail` only if later needed) on your verified identity ARN. Do not use AdministratorAccess.
5. Attach that policy to the IAM user/role used by the API.
6. For local development, configure AWS CLI credentials with `aws configure` or an AWS SSO profile. On EC2, prefer an instance role. Do not commit AWS credentials.
7. Set these root `.env` values:

```env
# Example only: Mumbai. Change to ap-south-2 if your verified SES identity is in Hyderabad.
AWS_REGION=ap-south-1
AWS_PROFILE=default
SES_FROM_EMAIL=contact@stackearn.com
SES_CONFIGURATION_SET=stackearn-production
PUBLIC_API_URL=https://YOUR-PUBLIC-API-DOMAIN
```

`PUBLIC_API_URL` must be a public HTTPS API base URL, not localhost. It is needed for functional unsubscribe links. Configure the DNS and TLS certificate for the API before sending production campaigns.

Check identity and access (replace region if your SES identity is in Hyderabad):

```bash
aws sts get-caller-identity
aws sesv2 get-email-identity --email-identity stackearn.com --region ap-south-1
aws sesv2 get-account --region ap-south-1
```

The first command checks which AWS identity your terminal is using. The second checks the domain identity and DKIM in the chosen region. The third checks SES account sending status/quota. Also verify the exact sender address (for example `contact@stackearn.com`) is covered by the verified domain identity or separately verified. The optional configuration set must already exist in the same SES region; if you have not created it, leave `SES_CONFIGURATION_SET=` blank until it is created.

Do not run the SES identity command until the domain is verified in that region. If SES identity is in another region, set that exact region consistently.

## 3. Marketing Panel workflow

1. Open Marketing Panel.
2. Filter prospects by industry, city, website status and lead status.
3. Add/update a business email only after checking the official website or another reliable source.
4. Record marketing permission only when you have a genuine permission basis. Enter the source accurately (e.g. website enquiry form, event signup or explicit request). Do not tick this for scraped/guessed addresses.
5. Select eligible prospects. The API rejects recipients without a verified email and recorded permission.
6. Create and edit the campaign draft. `{{business_name}}` is replaced per recipient.
7. Review campaign in Campaign History and click Review & Send. Confirm the browser prompt.
8. Campaign results show SES accepted, failed and suppressed. SES acceptance is not inbox delivery. Configure SES event publishing/SNS and a verified webhook consumer before claiming delivered/opened/bounced metrics.

The API sends one recipient per SES request and saves each result. Do not send large batches without reviewing SES sending quota, reputation, bounce and complaint metrics. Start with a small internal test.

## 4. WhatsApp setup — not yet enabled

You selected that WhatsApp Business API is not configured. Therefore WhatsApp campaign sending is intentionally disabled in this build.

To enable it:
1. Create/verify Meta Business Portfolio and WhatsApp Business Account.
2. Add and verify a business phone number; obtain Phone Number ID and WABA ID.
3. Generate a system-user access token with the minimum WhatsApp messaging permissions.
4. Configure webhook callback URL and verify token; subscribe to message status and inbound message events.
5. Create and get approval for message templates in WhatsApp Manager.
6. Collect and record explicit WhatsApp opt-in separately from email marketing permission.
7. Configure the WhatsApp credentials in `.env`, then implement/test the channel sender and webhook handlers before enabling the UI send action.

Never use email consent as WhatsApp consent. Respect template/category rules, opt-outs and the 24-hour customer-service window.

## 5. Security and production limitations

This is a development package, not yet a production-secure public CRM. Authentication, role-based permissions, CSRF protections, rate limiting, campaign locking/worker queue, SES SNS event ingestion, WhatsApp sender/webhooks, automated website crawler, paid enrichment providers, backups and monitoring remain additional production work. Do not expose this API publicly until authentication, TLS, rate limiting and access controls are implemented.

Google Places content is subject to Google Maps Platform terms, attribution, storage and caching restrictions. Review those policies before retaining provider data in a production CRM. Google Places does not provide original listing creation dates. First/last discovered dates are StackEarn system timestamps, not Google's listing registration dates.
