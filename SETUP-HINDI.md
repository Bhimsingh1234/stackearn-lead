# StackEarn Lead Finder V4 Phase 2 — Hindi Setup Guide

## A. MacBook par project start karna

1. ZIP extract karein aur Terminal me project folder kholein:

   ```bash
   cd stackearn-lead-finder-v4
   npm install
   cp .env.example .env
   ```

2. `.env` file me apna existing `MONGODB_URI` aur `GOOGLE_PLACES_API_KEY` bharein. Apne purane V3 `.env` se values copy karein; ZIP me apni asli credentials nahi hain.
3. AWS region set karein:
   - Mumbai: `AWS_REGION=ap-south-1`
   - Hyderabad: `AWS_REGION=ap-south-2`
   - Wahi region select karein jahan SES me domain verified aur production access enabled hai. Dono regions me setup alag hota hai.
4. Sender email set karein, jaise `SES_FROM_EMAIL=contact@stackearn.com`. Sender domain/address usi region me verified hona chahiye.
5. Local Mac par AWS CLI install/configure karein aur credentials set karein:

   ```bash
   aws configure
   aws sts get-caller-identity
   aws sesv2 get-email-identity --email-identity stackearn.com --region ap-south-1
   aws sesv2 get-account --region ap-south-1
   ```

   Agar Hyderabad use kar rahe hain to commands me `ap-south-1` ko `ap-south-2` karein. `aws configure` me IAM user ka access key/secret key apne Mac ke AWS CLI profile me enter karein; ChatGPT, source code, `.env`, ya GitHub me share/commit na karein. EC2 deployment me IAM Role use karein, static keys nahi.
6. `PUBLIC_API_URL` ko public HTTPS API URL se set karein, jaise `https://api.stackearn.com`. Localhost URL production email unsubscribe ke liye kaam nahi karega. Agar abhi public API + HTTPS ready nahi hai to real campaign send na karein.
7. SES configuration set pehle se create nahi kiya hai to `SES_CONFIGURATION_SET=` blank rakhein. Agar create kiya hai to exact name `SES_CONFIGURATION_SET=stackearn-production` rakhein.
8. Do terminals kholein:

   Terminal 1:
   ```bash
   npm run dev:api
   ```

   Terminal 2:
   ```bash
   npm run dev:dashboard
   ```

9. Browser me `http://localhost:5173` kholein. API health check: `http://localhost:5001/api/v1/health`.

## B. AWS SES IAM permission

API ke AWS IAM user/role ko sirf required SES sending permission dein. Policy me `ses:SendEmail` ko apne SES verified identity ARN aur selected region tak limit karein. AdministratorAccess dene ki zaroorat nahi. SES identity ARN ka region bhi selected region ke same hona chahiye.

## C. First safe test

1. Dashboard me ek test lead manually add/import karein.
2. Email ko trusted source se verify karke save karein.
3. Marketing consent sirf tab record karein jab actual permission mili ho; scraped/guessed email par consent mark na karein.
4. Pehle apne khud ke test inbox par ek hi recipient ka draft banayein.
5. Campaign draft review karein, phir explicit `Review & Send` action se send karein.
6. API response me `accepted by SES` ka matlab SES ne request accept ki; inbox delivery confirm nahi hoti.

## D. WhatsApp

WhatsApp sending jaanbujhkar disabled hai. Meta Business verification, WhatsApp Business Account, phone number ID, access token, webhook aur approved templates/opt-in setup hone ke baad hi alag se implement/enable karein. Email consent ko WhatsApp consent na samjhein.

## E. Important deployment warning

Yeh Phase 2 development build hai, public production CRM nahi. Is build me login/authentication, role permissions, rate limiting, CSRF controls, campaign worker/queue, SES SNS bounce/delivery event ingestion, monitoring aur backups complete nahi hain. API ko public internet par expose na karein jab tak in controls ko add aur test na kar lein. Public API par TLS/HTTPS aur unsubscribe route required hai.

## F. V4.1 UI aur Follow-up

- Business Leads table me business/industry/phone/email/date/status ek line me rahenge; address hi multi-line hoga.
- Table ko horizontal scroll kar sakte hain; neeche Previous/Next pagination available hai.
- Follow-ups menu se title, lead, due date/time aur notes add karein. Complete/Reopen se status update hota hai.
- UI build check: `npm run build`
- Real SES test se pehle correct SES region, sender identity, IAM permission aur public HTTPS unsubscribe URL verify karein.

## G. V4.2 me actual contact kaise karein

### Business list
- Call: phone dialer khulega.
- WhatsApp: us business ka one-to-one WhatsApp chat khulega. India ke 10-digit number par 91 prefix add hota hai.
- Email not verified ho to Marketing Panel me Add email karein.

### Manual email (one business)
1. Marketing Panel me business ke saamne Add email / Edit email kholein.
2. Email address aur official website/contact page ka source enter karein.
3. Confirmation checkbox tabhi select karein jab aapne email manually check kiya ho.
4. Genuine marketing permission record karein.
5. Send email button se message edit karke one-recipient SES email send karein.

### Bulk email campaign
1. Verified email + permission wale leads select karein.
2. Create email campaign par click karein.
3. Subject/body edit karke Save campaign draft karein.
4. Campaign History me Review & Send dabayein aur confirmation karein.
5. SES acceptance inbox delivery confirmation nahi hai.

### Pagination
Business Leads, Marketing Panel, Campaign History, Follow-ups, Search Profiles, Email Outreach drafts aur Activity Log me pagination controls hain. Rows-per-page selector un lists me available hai jahan server/page-size control enabled hai.

### WhatsApp API
WhatsApp row action manual one-to-one chat open karta hai. Bulk WhatsApp API sending abhi enabled nahi hai. Meta WABA, phone number ID, access token, webhook, approved templates aur WhatsApp-specific opt-in ke baad separate integration chahiye.

## H. V4.3 Secure Admin + Vercel/Render Deployment

### Security features
- Public signup band hai. Pehla admin sirf one-time CLI command se banega.
- Login password bcrypt hash me store hota hai; browser me password ya JWT localStorage me store nahi hota.
- Session HttpOnly + Secure (production) cookie me, 8-hour expiry ke saath.
- Mutating API requests ke liye CSRF token header required.
- API ke protected endpoints par login required; Admin-only user management aur permanent deletion.
- Login aur general API rate limits, Helmet headers aur exact CORS allow-list.
- Admin Panel se staff/admin accounts create, enable/disable, role update aur delete.
- Business Leads me single aur bulk deletion; dialog me exact `DELETE` type karna zaroori.
- Deletion MongoDB transaction me Lead, linked Follow-ups, Outreach Drafts, Campaign recipients aur linked Activity records clean karta hai.

### First admin create (local Mac)
Root `.env` me production `MONGODB_URI` rakho aur `JWT_SECRET` ke liye `openssl rand -hex 64` generate karo. Terminal:

```bash
export ADMIN_EMAIL='owner@example.com'
export ADMIN_NAME='StackEarn Owner'
read -s ADMIN_PASSWORD
export ADMIN_PASSWORD
npm install
npm run admin:create
unset ADMIN_PASSWORD ADMIN_EMAIL ADMIN_NAME
```
Password minimum 12 characters, uppercase/lowercase, number aur symbol ke saath hona chahiye. Existing user hone par bootstrap command refuse karega.

### Render API
- Root Directory: `.`
- Build: `npm install && npm run build -w apps/api`
- Start: `npm run start -w apps/api`
- Health: `/api/v1/health`
- Env: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET` (Mac: `openssl rand -hex 64`), `DASHBOARD_ORIGIN=https://dashboard.stackearn.com`, `COOKIE_SAME_SITE=strict`, `GOOGLE_PLACES_API_KEY`, `GOOGLE_PLACES_DAILY_MAX_SEARCHES=30`, `DAILY_DISCOVERY_ENABLED=false`.
- Custom domain: `api.stackearn.com`.

### Vercel Dashboard
- Root Directory: `.`
- Build: `npm install && npm run build:dashboard`
- Output: `apps/dashboard/dist`
- Env: `VITE_API_URL=https://api.stackearn.com/api/v1`
- Custom domain: `dashboard.stackearn.com`.

Dono custom domains ek hi parent `stackearn.com` ke subdomains hain, isliye `SameSite=Strict` use karo. Default vercel.app/onrender.com domains unrelated sites hain; us case me `COOKIE_SAME_SITE=none` aur HTTPS required hai, lekin browser third-party cookie restrictions ki wajah se custom domains recommended hain.

### Important
- AWS hosting required nahi hai. Lekin existing AWS SES email sending ke liye AWS SES account aur IAM credentials ab bhi chahiye. Agar AWS account nahi hai, email sending ke liye Resend/Postmark jaise provider ka integration alag se karna padega.
- Chrome extension abhi cookie-session login se connect nahi hai; authenticated web dashboard use karo.
- Koi bhi system 100% breach-proof guarantee nahi de sakta. Production se pehle security testing, MFA on hosting/database accounts, backups aur dependency audit zaroor karo.

Application login me built-in MFA abhi included nahi hai. Vercel, Render aur MongoDB Atlas owner accounts par MFA enable karo; high-risk production ke liye app-level MFA aur independent penetration test launch se pehle karwana chahiye.
