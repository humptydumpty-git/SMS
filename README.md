# Hump SMS

An installable, responsive SMS and contact-management app for Hump Credit staff. It uses the SMSOnlineGH gateway already configured in the Hump Credit Supabase project.

## Run locally

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
npm run preview
```

The local `.env.local` contains only the Supabase project URL and public publishable key. It is git-ignored. Never put the service-role key, `SMS_API_KEY`, or `SMS_SENDER_ID` in frontend code or Vite variables.

## Gateway and staff access

- Staff sign in with their existing Hump Credit email/password. Supabase signup is disabled; Hump SMS does not create accounts.
- The send Edge Function checks the authenticated user dynamically using Hump Credit's `hump.uid_role()` and the same dispatch role list as its existing dispatcher: `Super Admin`, `IT Staff`, `Branch Manager`, `Loan Officer`, `Cashier / CSO`.
- There is no separate Hump SMS user-ID allowlist. Newly provisioned/recreated staff accounts get send permission automatically when Hump Credit assigns the account a dispatch-enabled role.
- Immediate sends invoke `hump-sms-send` (source: `supabase/functions/hump-sms-send/`). It validates E.164 phone numbers and limits one batch to 100 recipients.
- The Edge Function reads `SMS_API_KEY` and `SMS_SENDER_ID` from Supabase function secrets and uses the configured SMSOnlineGH route. Sender identity and gateway credentials remain server-side.
- The app asks for confirmation. Gateway acceptance is shown as **Submitted**, not Delivered; delivery receipts and rate/balance lookup are not connected.

## Install the app

Hump SMS includes a web app manifest, service worker, and PNG icons. Serve it over HTTPS (the Vercel deployment does this), then use **Install app / Add to Home Screen** in the browser menu. On supported desktop browsers, use the install icon in the address bar or browser menu. Service-worker caching provides the app shell offline; sign-in and SMS sending still require a connection.

## Current limitations

- Scheduled items are saved as local reminders; they do not automatically send.
- Contacts and history are saved locally per signed-in Hump account, not synced across devices. There are no preloaded sample phone numbers.
- CSV import, native phonebook access, delivery receipts, and provider cost/balance lookup are not connected.
- The configured Hump Credit sender ID is fixed; arbitrary and anonymous sender names are not supported.
- Vercel deployment access protection is configured separately from Hump Credit sign-in. Ensure intended staff can reach the deployment URL or use an approved company domain/protection setup.

The PWA shell is in `public/`, the UI in `src/`, and the gateway function in `supabase/functions/hump-sms-send/`.
