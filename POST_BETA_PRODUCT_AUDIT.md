# Post-beta product audit

Date: 2026-12-08. Scope: English and Spanish application-owned customer copy.

## Release boundary

This implementation is for founder review in Preview only. Production remains
at the previously approved Dashboard/pricing release, `60370a1`. No Production
database migrations, environment changes, payment activation, membership
reassignment, notification activation, or changes to Moment authorization are
part of this work.

The founder separately approved moving operational diagnostics behind the
existing founder-admin authorization. The old allowlisted diagnostics URL
preserves its allowlist and redirects non-admin users to Moment management.

During verification, the Preview database was found to lack migrations 058 and
059. The founder separately approved applying the existing migration files only
to the controlled Preview project and branch. Both markers and the billing
tables are now verified present; billing orders and webhook events remain empty.
Membership & Usage now loads successfully. No migration file was changed and
checkout was not activated.

## Audit method and result

Reviewed customer UI, account settings, membership/pricing, Connected Lives,
onboarding, Moment creation, help/marketing pages, email templates, notification
preferences, empty states, tooltips, errors and warning banners. Searches included
beta, grandfathering, approved-account access, enforcement, switches, rollout,
early access, testing, preview-only copy, temporary access, future releases,
coming-soon placeholders, and equivalent Spanish wording.

The tables below enumerate every identified customer-copy occurrence by source
key or rendered location. A row covers its English/Spanish pair where both exist.
Repeated renderings of the same locale entry are identified by their shared source.
Historical documentation, migrations, fixtures and user-authored content are not
customer application copy. No user-authored titles, stories, tags or messages were
rewritten. Legitimate connection/claim approvals and illustrative sample-profile
disclaimers are not beta access and remain intact.

After implementation, no application-owned customer message identified by this
audit describes beta access, grandfathered beta, approved-account rollout,
enforcement switches, or a future deployment. Remaining matching references are
classified explicitly below rather than hidden by renaming backend identifiers.

## Beta and approved-account references

| Source / occurrence before cleanup | Recommended action implemented |
| --- | --- |
| [Membership locale](./lib/locales/membership.ts), `grandfathered`: "Grandfathered Beta Access" / "Acceso beta adquirido"; [usage component](./app/my-profile/membership/usage-summary.tsx) membership badge | Remove the badge and unused bilingual field. Preserve actual access and unlimited usage presentation. |
| Membership locale, `betaLimits`: "Your beta access has no plan-based limits..." and Spanish equivalent | Remove. Usage introduction now explains published, draft and archived content, without describing account review status. |
| Membership locale, `betaReference`: "No plan limits are enforced during beta" and Spanish equivalent | Remove. No copy branch depends on the operational enforcement switch. Existing quota values and progress rules remain unchanged. |
| [Appearance locale](./lib/locales/appearance.ts), `beta`: "All themes are available during beta; plan labels show future availability" and Spanish equivalent | Replace with choosing a theme available for the account and preserving the currently selected theme. |
| Appearance locale, `afterBeta`: lock icon plus "After beta: Available with..." / "Después de la versión beta..." | Remove. [Theme selection](./app/my-profile/appearance.tsx) says "Included with your account" for selectable themes, and shows the existing membership requirement only for unavailable themes. |
| [Content management locale](./lib/locales/content-management.ts), `intro`: "No limits are enforced during beta" and Spanish equivalent | Remove. Explain whole-Moment archiving and restoration subject to available account allowances; do not promise above-limit restoration. |
| [Signup locale](./lib/locales/signup.ts), `grandfathered`: "Existing grandfathered beta access is unchanged" and Spanish equivalent; [signup form](./app/signup/signup-form.tsx) membership paragraph | Remove entirely. New-account signup has no need to explain historical access assignments. |
| [Help locale](./lib/locales/help.ts), `beta`: "Plan limits are not enforced during beta by default" and Spanish equivalent; [Help Center](./app/help/page.tsx) membership paragraph | Remove entirely. Keep membership comparison, prices and current purchase availability. |
| [About locale](./lib/locales/about.ts), English Cannot Open Until feature description: "Access is currently limited to approved accounts" | Remove only the access-rollout sentence. The existing Spanish description already describes the benefit without this notice. |
| [Offers locale](./lib/locales/offers.ts), `restricted`: Cannot Open Until description plus approved-account notice, both languages | Keep the scheduled-Moment benefit; remove approved-account rollout wording. Preserve the destination link. |
| [Moment start locale](./lib/locales/moment-start.ts), `capsuleRestricted`: "Timed opening and recipient access are currently limited to approved accounts" and Spanish equivalent | Replace with "Scheduled delivery is not available for this account." Keep the ability to save a future-date Moment and the existing capability gate. |
| [Moment editor](./app/create-moment/moment-editor.tsx), Cannot Open Until subtitle; matching [translation entry](./lib/locales/moment-editor.ts) | Describe saving a message with a future date or milestone. Remove operational access qualification from the description. |
| Moment editor and translation entry, "(Available to approved accounts)" | Replace with "(Not available for this account)" where the existing disabled capability is displayed. |
| Moment editor and translation entry, "(Shared Moments and approved Cannot Open Until accounts only)" | Replace with "(Available for Shared Moments only)" in that existing restricted branch. Enabled Cannot Open Until controls remain enabled. |
| [Cannot Open Until owner locale](./lib/locales/cannot-open-until-owner.ts), `restricted`, both languages | Replace with "Cannot Open Until is not available for this account." Preserve the denial and its visibility. |
| [Cannot Open Until locale](./lib/locales/cannot-open-until.ts), `restricted`, both languages; owner/claim actions using this entry | Same account-specific availability wording; preserve sign-in, invalid-claim and access-denial distinctions. |
| [Moment actions](./lib/moment-actions.ts), `getTimeCapsuleRecipients` disabled-access error; matching Moment editor translation | Same account-specific availability wording. No change to the capability predicate or recipient list. |
| [English help guide](./lib/locales/help-en.ts) and [Spanish help guide](./lib/locales/help-es.ts), "Can all Moment types be opened and shared?" answer | Remove approved-account qualification. Retain the actual limitations on protected unlocking and standalone Future Moment Maker recipient access, without "not yet" promises. |
| [Metadata locale](./lib/locales/metadata.ts), English pricing description: "approved pricing" | Replace with membership options, pricing and benefits. Spanish metadata already contains no approval-program language. |

## Rollout, temporary-access and testing notices

| Source / occurrence before cleanup | Recommended action implemented |
| --- | --- |
| Signup locale, `checkoutDisabled`: "Paid purchases are temporarily unavailable" and Spanish equivalent | Replace the introductory paragraph with starting to preserve a story using Free Legacy. Keep unavailable purchase labels and all disabled purchase behavior. |
| Signup locale, `unavailable`: "Purchases temporarily unavailable" and Spanish equivalent; reused by signup and pricing video-capacity copy | Use "Purchases unavailable", with no implied activation date. |
| [Authentication locale](./lib/locales/auth.ts), membership validation: new accounts can only use Free Legacy "right now" / "Por ahora" | Give the actionable instruction "Create your account with Free Legacy." Preserve validation. |
| Help locale, `paidDisabled` | State that paid purchases are unavailable and the current membership can still be used. Do not imply checkout is live. |
| Help locale, `purchasesUnavailable` | Plain purchase-unavailability label; remove temporary rollout wording. |
| Membership locale, `paidUnavailable`; membership/video options | State actual purchase unavailability and continued access to the current membership. |
| [Pricing locale](./lib/locales/pricing.ts), `purchasesUnavailable` | Same production-minded purchase status and current-membership reassurance. |
| Pricing locale, `comingSoon`; [pricing page](./app/pricing/page.tsx) unavailable-plan and planned-feature labels | Rename the field to `unavailable` and display "Unavailable" / "No disponible". Do not promise delivery dates or make a planned capability purchasable. |
| Pricing locale, `preserved`: "When limits are enforced..." and Spanish equivalent | Explain preservation of existing content and adding content subject to available account allowances. |
| [Billing service](./lib/billing.ts), disabled checkout error | State that paid purchases are unavailable and current membership remains usable. The checkout switch remains unchanged. |
| Billing service, purchase-start failure: "This purchase is temporarily unavailable" | Give an explicit failure and retry instruction: "This purchase could not be started. Please try again." Existing Stripe failure logging remains. |
| [Billing error locale](./lib/locales/billing.ts), `priceNotConfigured`, `priceMismatch`, `checkoutUrlMissing` | Show a localized purchase/checkout failure and support or retry instruction, not Stripe configuration details. [Billing actions](./app/actions/billing.ts) retain details in server logs. |
| Billing configuration errors, `notConfigured`, `invalidReturnUrl`, `insecureReturnUrl`, `webhookNotConfigured`, `invalidKeyMode`, both languages | Show localized payment/checkout unavailability and support instructions. Preserve typed failures, logging and unexpected-error propagation. No success-shaped fallback. |
| Help Center's seven screenshot placeholder boxes; Help locale `screenshot`: "Screenshot Coming Soon" / "Captura de pantalla proximamente" | Remove all seven boxes and the unused prefix field. Keep working help guides and links. |
| [Example-profile locale](./lib/locales/john-example.ts), `photoSoon`: "Photo coming soon" / "Foto proximamente" | Use "Photo unavailable" / "Foto no disponible" for the existing missing-photo placeholder. Keep fictional-example disclaimers. |
| [Legacy Controls locale](./lib/locales/legacy-controls.ts), `startUnavailable`: "not available yet; until it is available..." | Explain the actual unavailable start-page choice and My Legacy fallback, without a rollout promise. |
| Legacy Controls `mergeHeading`, `mergeDescription`, `mergeButton`; [page](./app/legacy-controls/page.tsx) nonfunctional merge panel | Remove the entire future-feature panel and button. No existing merge action or saved setting is removed. |
| [Family Calendar locale](./lib/locales/family-calendar.ts), `reminderIntro`: preferences saved for future reminders; notifications "not sent yet" | Describe reminder preferences and actual reminder-notification unavailability. Preserve preferences and calendar events. |
| Family Calendar locale, `remindersSaved`: notifications "not available yet" | Confirm preferences were saved and reminder notifications are unavailable. Do not imply email delivery. |
| [Email preferences locale](./lib/locales/email-preferences.ts), `disabled`: activation "in a future release" | State that **activity notification emails** are unavailable and preferences can be saved. Do not incorrectly imply invitation or recovery emails are disabled. |
| English/Spanish help guide, Family Feed shout-out emails "not sent yet" | State that shout-out emails are not sent. Preserve in-app Family Feed activity and sharing. |
| Moment editor and translation entry, Personal Moment sending "is being prepared" | Explain account-specific sending unavailability and the ability to save drafts. |
| Moment actions and translation entries, Personal Moment sending unavailable "yet": recipient lookup and publish failure | Remove timeline wording. Preserve denial and draft-save guidance. |
| Moment actions and translation entry, Personal Moment media sending unavailable "yet" | State account-specific media-sending unavailability and unchanged draft preservation. |
| Moment editor and translation entry, "(Not available for sending yet)" | Use "(Not available for sending)". |
| Moment editor and translation entry, personal photos/audio/video "not available ... yet" | Explain the current account limitation, preserved media drafts and removing media before sending. |
| Moment editor and translation entry, access-code draft "cannot be sent yet" | Remove "yet"; retain the access-code restriction and protection-preservation message. |
| Moment actions and translation entries, protected-to-unprotected conversion "yet"; access-code/placeholder sending "yet"; saved access-code draft sending "yet" | Remove timeline wording from all three errors. Keep all protection, recipient and unchanged-draft guards. |
| [Tree PDF response](./app/api/legacy-tree/[id]/pdf/route.ts) and [translation](./lib/locales/legacy-tree.ts), characters "not yet supported" | State the actual unsupported-character limitation without promising future support. HTTP status and authorization remain unchanged. |
| Cannot Open Until locale, `countdownExplanation`: "Access is checked by the server" and Spanish equivalent | Explain that the scheduled release time determines when the Moment can be opened. Keep the device-clock warning and server-side authorization. |

## Operational details moved to admin tooling

All of the following were formerly in the shared Cannot Open Until locale and
allowlisted diagnostics page. They now live in the dedicated
[admin locale](./lib/locales/cannot-open-until-admin.ts) and
[founder-only page](./app/admin-dashboard/cannot-open-until/page.tsx).
The [Admin Dashboard](./app/admin-dashboard/page.tsx) has a localized link.

| Remaining internal reference | Recommended action implemented |
| --- | --- |
| Deployment-status title and metadata description, both languages | Keep internally; metadata marks the diagnostic page noindex/nofollow. |
| "This environment uses real accounts and saves real Moments", both languages | Keep internally. Not included in the ordinary customer locale. |
| "Public rollout", enabled/disabled status, both languages | Keep internally for operational verification. |
| Recipient/claimant approved-account rollout explanation, both languages | Keep internally, rewritten accurately as allowlist access while public access is disabled. No IDs are displayed. |
| Database migration heading, Installed/Missing labels and migration explanation | Keep internally. Founder authorization occurs before any migration query. |
| Missing-migration installation warning | Keep internally; do not hide a real readiness failure or replace it with customer success. |
| Diagnostics create/manage/inbox navigation | Keep internally only when required migration markers are present, as before. |
| Former `/cannot-open-until/preview` URL | Keep as an authenticated allowlist-preserving redirect. Founders go to diagnostics; other allowed users go to ordinary Moment management. |

## Remaining matches deliberately retained

These are not customer beta or deployment notices. Removing them would either
change preserved access, misrepresent a failure, or remove a useful privacy policy.

| Reference / source | Recommended action and reason |
| --- | --- |
| `BetaAccess`, `betaAccess`, grandfathered/not-grandfathered/unreviewed statuses, `futureThemes`, `eligibleAfterBeta`, `beta_access_reviews` query in [entitlements](./lib/entitlements.ts) | Retain internal types and calculations. These determine preserved historical access, not customer-facing wording. Renaming them is a separate migration/refactor, not a copy audit. |
| Beta-related identifier occurrences in entitlements: lines 8, 30, 38, 39, 40, 44, 48, 49, 54, 58, 59, 65, 67, 71, 75, 114, 122, 125, 127, 129, 131, 133, 135, 195, 200, 212, 217, 219, 220, 221, 222, 223, 234, 235, 239 | Retain every occurrence as part of the same internal mechanism; no beta label is rendered from these names. |
| [Signup action](./app/actions/auth.ts):154,155,156,158,159 and [theme action](./app/actions/appearance.ts):23,29,30,41 | Retain enrollment and grandfathering checks. No account is reclassified. |
| Membership/theme operational predicates in [profile page](./app/my-profile/page.tsx):43, [usage component](./app/my-profile/membership/usage-summary.tsx):71 and [entitlements](./lib/entitlements.ts):50,55 | Retain available-theme and unlimited-access decisions. Customer descriptions no longer disclose their switches or review statuses. |
| Quota predicates in [Moment actions](./lib/moment-actions.ts):479,491; [video actions](./lib/moment-video-actions.ts):24; [publish actions](./app/actions/moments.ts):66,133; [Cannot Open Until actions](./app/actions/cannot-open-until.ts):256; [archive actions](./app/actions/content-archive.ts):27; [tree actions](./app/actions/family-tree.ts):191 | Retain authorization/quota behavior. Feature and enforcement switches were not activated or removed. |
| [Analytics](./lib/site-analytics.ts):6,7, `nsg_beta_visitor` and `nsg_beta_visit` cookie names | Retain internal compatibility names. They are not UI copy; changing them would disrupt existing visitor/session continuity. |
| Beta review table/status names in [schema](./db/schema.sql), [migrations](./db/migrations/), [scripts](./scripts/), tests, and internal README procedures | Retain internal historical references. Never run reassignment or migration work as part of this audit. |
| "Photo is temporarily unavailable": [Moment photo API](./app/api/moments/[id]/photo/route.ts):18 and [Honored Lives photo API](./app/api/honored-lives/[id]/photo/route.ts):14 | Retain genuine transient media failure responses. These do not describe temporary account access. |
| "Video/Audio playback is temporarily unavailable": [media stream](./lib/moment-media-stream.ts):33 | Retain the genuine upstream playback failure; preserve failure status and private cache headers. |
| "Featured profiles are temporarily unavailable" and Spanish equivalent: [offers locale](./lib/locales/offers.ts):51,91 | Retain explicit transient directory failure rather than misrepresenting it as an empty list. |
| "Checkout is being prepared. Please try again in a moment": [billing](./lib/billing.ts):81; Spanish `checkoutPreparing` | Retain actual in-progress checkout coordination, not product rollout. |
| Device local time "not available yet": Moment editor and translation | Retain genuine loading/retry guidance. This is device-time detection, not feature availability. |
| "This person does not have an account yet": Moment editor and translation | Retain the real recipient/account state, including people whose accounts do not exist. |
| Media "could not be removed yet" and automatic retry: content management `cleanupPending` | Retain the real deferred-cleanup result. Do not claim all media was removed when it was not. |
| "approved connections", "Approved Contributors", approved tree milestones, owner-approved recipient claims | Retain privacy/ownership policy throughout signup, settings, profile visibility, tree contributions and Moment delivery. These are user approvals, not approved beta accounts. |
| Profile/theme/story preview buttons, media previews, PDF sample preview and fictional example/profile disclaimers | Retain real preview capabilities and accurate sample-data explanations. None is a Preview-environment rollout notice. |
| Stripe webhook and authenticated cron configuration responses, internal exceptions and server logs | Retain internal integration diagnostics. Customer billing actions now translate operational errors into safe localized failures. |

## What remains unavailable

Copy cleanup does not activate paid checkout, activity-notification emails, calendar
reminder notifications, unsupported protected-draft operations, or gated
Cannot Open Until/Personal Moment capabilities. Customers see factual availability
and useful alternatives, not promises of future activation.

## Verification and founder review

Focused tests cover bilingual rendering, preserved quota/progress behavior,
theme selection/disabled states, purchase/cancellation restrictions, typed billing
failures and logging, Moment protection/recipient restrictions, and founder-only
diagnostics plus the old route's redirect boundary. Optional PostgreSQL suites
require their existing isolated test-package configuration; no Production data
is used to replace those tests.

Local validation passed: 171 focused tests passed, 14 optional PostgreSQL tests
skipped, and no failures. TypeScript, targeted ESLint and whitespace checks passed.

The Git-associated Preview build is Ready. Browser checks passed at desktop
1440px and mobile 390px widths:

- Signed-in Spanish Membership & Usage, Appearance, Pricing, Help, Legacy
  Controls, Email Preferences, Moment-type selection, Connected Lives, Family
  Calendar, and Shared/Personal/Cannot Open Until editors.
- Guest Pricing, Help and Signup in both English and Spanish; all 25 Help
  answers were also expanded and checked in each language.
- No audited operational-copy matches or horizontal overflow were found.
  Pricing retains four membership cards, and signup retains its disabled paid
  choices. No accounts, Moments, invitations or payments were created.
- The shared non-founder account cannot view admin diagnostics; the old
  diagnostics URL also denies that non-allowlisted account. Authorized founder
  rendering and allowlisted redirects are covered by automated tests, not a
  live founder-session check.

An internal Next.js current-time prerendering diagnostic recurred on background
POST requests even after the membership page loaded successfully. It is retained
for a separate framework-feedback review, not presented to customers or claimed
to be resolved by the Preview migrations.

Review the implementation in the existing branch Preview:

- [Membership & Usage](https://never-say-goodbye-v2-git-language-support-never-say-goddbye.vercel.app/my-profile/membership)
- [Appearance](https://never-say-goodbye-v2-git-language-support-never-say-goddbye.vercel.app/my-profile#appearance)
- [Pricing](https://never-say-goodbye-v2-git-language-support-never-say-goddbye.vercel.app/pricing)
- [Help Center](https://never-say-goodbye-v2-git-language-support-never-say-goddbye.vercel.app/help)
- [Signup](https://never-say-goodbye-v2-git-language-support-never-say-goddbye.vercel.app/signup)
- [Legacy Controls](https://never-say-goodbye-v2-git-language-support-never-say-goddbye.vercel.app/legacy-controls)
- [Email Preferences](https://never-say-goodbye-v2-git-language-support-never-say-goddbye.vercel.app/email-preferences)
- [Create a Moment](https://never-say-goodbye-v2-git-language-support-never-say-goddbye.vercel.app/create-moment)
- [Founder diagnostics](https://never-say-goodbye-v2-git-language-support-never-say-goddbye.vercel.app/admin-dashboard/cannot-open-until) (founder authorization required)

Production deployment requires separate founder approval after this Preview review.
