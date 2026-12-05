# Nudge SMS

A responsive SMS and contact-management interface wired to the SMSOnlineGH gateway already configured in the Hump Credit Supabase project.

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

The local `.env.local` contains only the Supabase project URL and public publishable key. It is intentionally git-ignored. Never put the service-role key, `SMS_API_KEY`, or `SMS_SENDER_ID` in frontend code or Vite environment variables.

## Gateway integration

- The app signs in with an existing Hump Credit email/password account. Supabase signup is disabled; the app does not create accounts.
- Immediate sends invoke the separately deployed `nudge-sms-send` Supabase Edge Function.
- The function verifies the user JWT and checks the caller's Hump Credit `hump.uid_role()` against the same dispatch roles as the existing Hump Credit dispatcher (`Super Admin`, `IT Staff`, `Branch Manager`, `Loan Officer`, `Cashier / CSO`). It validates E.164 phone numbers and limits a request to 100 recipients.
- It reads `SMS_API_KEY` and `SMS_SENDER_ID` from Supabase function secrets and sends via the existing SMSOnlineGH route (`https://api.smsonlinegh.com/v5/message/sms/send`). Secrets and sender identity never reach the browser.
- The existing Hump Credit `send-sms` function was left untouched. The new function has JWT verification enabled and does not write to or alter Hump Credit SMS logs.
- The UI asks for confirmation before sending. Gateway acceptance is shown as **Submitted**, not Delivered; delivery receipts and live pricing are not connected.

## Current limitations

- Scheduled items are saved in this browser as reminders only. They are **not** automatically sent; server-side scheduling/queueing is not implemented.
- Contacts and local message history are browser-local, not synced across devices. Add only your own intended recipients; there are no preloaded sample phone numbers.
- CSV import, native phonebook access, cross-device contact sync, delivery receipts, and provider balance/price lookup are not connected.
- The active sender is fixed to the sender ID stored by Hump Credit in Supabase; arbitrary names and anonymous spoofing are not supported.
- Live send permission requires an existing Hump Credit account with a role allowed by the dispatcher. A non-authorized account will be denied by the Edge Function.

The app and Edge Function source are in `src/` and `supabase/functions/nudge-sms-send/` respectively. See `PRODUCT_BRIEF.md` for the product recommendations and feasibility study.
