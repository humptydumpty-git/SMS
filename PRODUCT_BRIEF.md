# Product concept brief: one-way SMS and reminders

**Prepared for:** Elorm Kofi Amelordzi  
**Product name:** Hump SMS
**Document purpose:** Concept definition, feasibility assessment, and recommendations only. This is not an application build or a technical implementation specification.

## 1. Executive summary

A cross-device messaging tool that lets its owner compose and send SMS to one person, selected contacts, or saved groups; schedule one-off or recurring reminders; and review delivery status and spending. The same account should work on mobile, tablet, and desktop.

**Overall feasibility: feasible, with important conditions.** The Hump Credit Supabase project has now been inspected and contains an active `send-sms` Edge Function using SMSOnlineGH, plus `SMS_API_KEY` and `SMS_SENDER_ID` function secrets. A separate `hump-sms-send` Edge Function is deployed for this app. It verifies Supabase JWTs, checks the caller's `hump.uid_role()` against Hump Credit's existing dispatcher role list, validates numbers, limits batches to 100, and calls the configured SMSOnlineGH route. Supabase itself is backend infrastructure, not the SMS carrier. Supabase's documented built-in SMS provider setup is for authentication messages. [Supabase phone-login documentation](https://supabase.com/docs/guides/auth/phone-login)

**Implementation boundary:** immediate messages can be submitted to SMSOnlineGH by an authenticated Hump Credit staff account whose role is allowed by Hump Credit's dispatcher. This does not yet provide delivery receipts, pricing/balance lookup, shared contact storage, or server-side scheduled delivery.

The app must not promise arbitrary or anonymous sender names. A sender ID should be an identity the gateway and mobile networks permit and approve. Using an alpha sender ID commonly makes a message one-way, but exact reply behavior varies by route and network. An anonymous or misleading identity risks rejection, blocking, and abuse. Marketing must still have a compliant opt-out path even if the displayed sender cannot receive replies.

## 2. Product vision

Give an individual or small organization a simple, dependable way to send a text now or later—especially reminders to oneself, family, clients, or a selected group—without having to keep the app open at send time.

### Main user jobs

- Send a one-off SMS to a manually entered number.
- Pick a person or multiple people from an address book where the platform permits it.
- Create and reuse contact groups, such as family, staff, customers, or a project team.
- Schedule a message for a chosen date/time, or set a recurring reminder.
- Send a bulk message with personalized fields where appropriate.
- Choose an approved sender identity and understand whether recipients can reply.
- See queued, sent, delivered, failed, and cancelled outcomes, plus estimated/actual cost.
- Manage consent, opt-outs, duplicates, and mistakes before messages go out.

## 3. Proposed scope and modules

### A. Account and access

- Owner sign-in, password reset, optional multi-factor authentication.
- Later, optional staff accounts and role-based permissions (owner, operator, viewer).
- Account activity log and device/session management.

### B. Contacts and groups

- Add/edit contacts manually; normalize numbers to international format (E.164).
- Create, edit, search, and select multiple groups.
- Import/export CSV with preview, validation, duplicate detection, and clear consent/source fields.
- Native mobile contact picker with explicit permission and user selection.
- On web/desktop, provide manual entry and CSV import; browser contact access is not consistently supported. The web Contact Picker API is experimental/limited availability and requires the user to pick contacts, so it cannot be the only contact workflow. [MDN Contact Picker API](https://developer.mozilla.org/en-US/docs/Web/API/Contact_Picker_API)
- Store only the contact details needed for messaging; allow edits, deletion, and export.

### C. Message composer and campaign review

- Compose plain text first; show character count, segment count, destination count, and estimated cost.
- Select recipients by individual, multiple contacts, or groups; deduplicate before sending.
- Preview the sender identity, exact message, time zone, recipient count, and total estimate.
- Require an explicit final confirmation before a bulk send; support a test send to the owner.
- Optional approved templates and basic personalization (for example, first name), with safe fallback when a field is missing.
- Warn when a message may be split into multiple SMS segments or contains characters that change encoding/cost.

### D. Sender identity and reply expectations

- Show only sender IDs available to the account and approved by the SMS provider/network.
- Do not allow arbitrary impersonation or a misleading “anonymous” setting. If a legitimate provider offers a permitted sender alias, it must be reviewed and provisioned first.
- Clearly label a sender as one-way or reply-capable based on provider configuration.
- If replies are not supported on a route, explain that before sending. For promotional messaging, include whatever compliant opt-out route the provider and local rules require; do not treat “recipients cannot reply” as permission to remove opt-out.

### E. Scheduling and reminders

- Schedule one-off or recurring messages with time zone, end date, and a review/edit/cancel option.
- Save schedules on the server, not only on the phone. The backend must send at the due time even if the user's device is off or the app is closed.
- Provide a pre-send queue and retry handling for temporary provider errors, with idempotency protection to prevent duplicate sends.
- Add quiet-hour and local-rule checks, particularly for promotional content.
- Support a reminder to the owner as a separate notification preference (in-app/email/push) so the owner can choose whether the reminder should merely prompt them or automatically send the SMS.

### F. Sending, delivery, and account controls

- Server-side gateway adapter for the confirmed provider; keep API credentials out of the client and source control.
- Per-recipient status, delivery receipts where available, failure reason, and message history.
- Rate limits, spend limits, campaign size caps, pause/cancel controls, and abuse monitoring.
- Balance/credit view only if the provider exposes a reliable balance API; otherwise show usage estimates and provider billing references.
- Suppression/opt-out list checked immediately before every send.

### G. Privacy, safety, and compliance

- Capture how/when marketing consent was obtained; classify messages as personal, transactional, or promotional where needed.
- Record opt-outs centrally and prevent future promotional sends to suppressed numbers.
- Use encrypted transport, strong database access controls, row-level security, audit logs, retention/deletion rules, and backups.
- Avoid uploading a phone's entire address book without clear consent and need. Request permissions only when the user invokes contact selection.
- Confirm Ghana Data Protection Commission obligations and current NCA/provider rules with qualified local advice before launch. Cross-border sending adds destination-country requirements.

## 4. Feasibility assessment

| Area | Feasibility | Main condition / limitation |
|---|---|---|
| Responsive desktop/tablet/mobile interface | High | A responsive web app can cover PCs, laptops, tablets, and mobile browsers. |
| Native mobile contact access | High | Requires iOS/Android permission flows and a native app or a suitable cross-platform wrapper. |
| Contact access from desktop web | Limited | Browser support varies; manual entry and CSV import are dependable fallbacks. |
| Immediate one-to-one SMS | High, conditional | Requires an active gateway account, API credentials, available funds/credit, and destination coverage. |
| Bulk SMS | High, conditional | Provider throughput, anti-spam rules, campaign limits, unit/segment cost, and delivery quality must be confirmed. |
| Scheduled/recurring sends | High | Needs a reliable server-side scheduler/worker, queue, monitoring, and duplicate prevention. Device-only alarms are insufficient. |
| Custom sender name | Conditional | Provider and network approval may be required; sender IDs are not arbitrary display-name fields. |
| Fully anonymous sending | Not recommended / generally not a legitimate product promise | Sender identity and routing are controlled by gateway and carrier rules; anonymity can be abused and messages may be blocked. |
| “Cannot call or text back” | Partly feasible | A one-way alphanumeric sender can often prevent a direct reply, but exact behavior is route-dependent. A separate compliant opt-out mechanism may still be required. |
| Any number, worldwide | Not guaranteed | Coverage, sender-ID rules, sender type, rate, and deliverability differ by country and operator. Start with Ghana and explicitly supported destinations. |
| Using the SMS service associated with Hump Credit | Confirmed for immediate sends | The connected Supabase project has an active SMSOnlineGH route and sender/API secrets. App access is restricted to authenticated Hump Credit administrators; no real-message smoke test was performed to avoid sending/charging without user confirmation. |

## 5. Key decision: product form

**Recommended end state:** a responsive web application for desktop and general access, plus a native or cross-platform mobile app for reliable phonebook integration and push notifications. Keep sending and scheduling in a shared backend.

**Lower-cost validation path:** start with a responsive web experience that works on mobile browsers, using manual number entry and CSV import. Add native contact selection after validating demand and provider access. A Progressive Web App can be convenient to install, but should not be presented as having universal native phonebook access.

## 6. Suggested technical building blocks (not implementation work)

- **Client:** responsive web UI; later a mobile app using Flutter or React Native if one shared mobile codebase is preferred.
- **Backend/data:** Supabase Auth, Postgres, Row Level Security, and Edge Functions for authenticated server-side operations.
- **Scheduling:** durable message queue plus scheduled worker/cron process; persist each job and status, and make sends idempotent. Supabase scheduled functions/cron may be considered, subject to scale and operational testing.
- **SMS delivery:** the actual gateway used by Hump Credit only if its owner authorizes reuse and provides supported API documentation; otherwise evaluate Ghana-capable gateways based on coverage, sender-ID onboarding, delivery receipts, pricing, support, and compliance.
- **Operations:** provider webhooks for delivery reports, structured logs, alerting, usage limits, backups, and an admin screen for failed/queued jobs.
- **Security:** server-side secrets, least-privilege access, row-level security tests, rate limiting, audit trail, and restricted export.

## 7. What to include, defer, or remove

### Include in the first viable release

1. One owner account.
2. Manual recipient entry and CSV import.
3. Contacts, labels/groups, and deduplication.
4. Single and small bulk sends with cost/segment preview and a hard confirmation step.
5. Approved sender identity selection only.
6. One-time scheduling, message queue, delivery/failure history, and cancellation before send.
7. Spend limits, opt-out suppression, and clear consent/compliance controls.

### Defer until validated

- Native phonebook syncing (use selected-contact import, not silent full address-book sync).
- Recurring automated campaigns and advanced personalization.
- Team accounts, approval workflows, multiple sender identities, analytics, and international expansion.
- Two-way conversations, inbound SMS, and replies (they add provider, routing, and support complexity).
- Payment integrations beyond whatever the confirmed gateway already supports.

### Remove or reframe

- **Remove “anonymous sender” as an unrestricted feature.** Reframe as “choose an approved sender identity,” and only offer aliases authorized by the provider/network.
- **Reframe “send to any number”** as “send to valid numbers in supported destinations, subject to provider coverage and rules.”
- **Do not rely on device calendar alarms for actual delivery.** The backend must own scheduled sends. A calendar integration can be a later convenience, not the scheduling engine.
- **Do not assume Supabase is the SMS transport.** Treat Supabase as backend infrastructure and confirm the separate gateway.

## 8. Key risks and mitigations

- **Gateway access or reuse rights are unavailable:** confirm account ownership, API terms, test credentials, and authorization before product planning depends on it; retain a provider-neutral adapter concept.
- **Sender ID rejected or altered:** provision the identity with the provider before launch; test delivery across Ghana's major networks; do not promise identical display everywhere.
- **Unexpected costs or duplicate sends:** show cost estimates, set per-campaign/account caps, use idempotency keys, and require bulk confirmation.
- **Spam or unlawful targeting:** require consent records for marketing, enforce suppression, add sending limits, and provide clear sender identity/opt-out paths.
- **Contact privacy breach:** minimize data collection, apply owner-only policies, audit access, define deletion/retention, and avoid unnecessary full address-book upload.
- **Schedule fails when user is offline:** send from server-side queue, monitor jobs, and notify the owner about failures.
- **Cross-border message restrictions:** limit launch to confirmed destinations and review each country's rules and provider routes before expansion.

## 9. Validation checklist before estimating/building

1. Identify the exact SMS service used by Hump Credit and who owns the account.
2. Obtain its API docs, sandbox/test credentials, permitted use case, price sheet, countries/networks covered, throughput limits, delivery receipt support, and refund/failure policy.
3. Confirm whether the API supports scheduled sends, sender IDs, message status callbacks, campaign labels, balance checks, and opt-out handling—or whether the app must implement these around it.
4. Ask how approved sender IDs are obtained in Ghana, which networks accept them, and whether “anonymous” or generic aliases are allowed. Do not assume they are.
5. Confirm what the user means by a reminder: a prompt to review/send later, or automatic sending without further confirmation.
6. Decide launch audience and purpose: personal reminders only, or messages to customers/marketing. Marketing materially increases consent and compliance requirements.
7. Confirm Data Protection Commission registration/obligations and current NCA/provider requirements with qualified local advice.
8. Test the proposed one-way sender behavior and any required opt-out process with real provider guidance before promising that recipients cannot reply.

## 10. Recommendation

**Current recommendation:** the gateway integration has been set up for authenticated immediate sends. Before live use, test with a single number you control, confirm the displayed sender and account charges, and obtain current compliance guidance. The next technical milestones are server-side scheduled delivery, delivery receipt processing, real provider pricing/balance data, and cross-device contact storage. Keep anonymous identity out of scope and treat native contact access as a mobile-specific enhancement.

### Reference links

- [Supabase: Phone Login and SMS providers](https://supabase.com/docs/guides/auth/phone-login)
- [MDN: Contact Picker API support and limitations](https://developer.mozilla.org/en-US/docs/Web/API/Contact_Picker_API)
- [Twilio: Ghana SMS guidelines and sender-ID notes](https://www.twilio.com/en-us/guidelines/gh/sms)
- [Ghana National Communications Authority](https://nca.org.gh/)
- [Ghana Data Protection Commission](https://dataprotection.org.gh/)

*This brief is product-planning guidance, not legal advice or confirmation that a particular provider account/API is available.*
