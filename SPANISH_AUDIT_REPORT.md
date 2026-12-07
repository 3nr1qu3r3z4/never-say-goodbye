# Spanish localization audit

Date: 2026-12-06

## Status

**Incomplete. Do not treat this as full Spanish coverage.** The route inventory below covers all 56 `page.tsx` routes, but it is a source-level gap assessment, not an exhaustive runtime audit of every conditional state, message, modal, or translation. More implementation and native-Spanish editorial review are needed. User-generated names, stories, event titles, and other authored content must not be automatically translated.

The deployed language framework was the starting point. These changes remain local and have not been deployed or pushed. Localization closure preserved English behavior, authored content, stored values, authorization, privacy, memberships, checkout configuration and business rules.

## Route inventory

**Partial** means a route has localized content but has not met the full completion standard because of a confirmed gap or outstanding verification. **Not localized** means the page body or its main components remain primarily English. Shared-layout and metadata limitations are described below.

**Counts: Complete 56; Partial 0; Not localized 0.**

Promotional video scheduled for replacement. Current asset excluded from localization readiness assessment by founder directive. Linked workflows retain their own classifications. Connected Lives passed its focused server and directory suites 37/37. The four Create Moment editors passed 12 focused route/media tests plus one quota-language test. Legacy Tree, its PDF export and the dependent Family Calendar suites passed 66 focused tests; 5 PGlite-dependent integration tests were skipped. Targeted lint and typecheck passed for the latest Legacy Tree changes. The prior full local suite passed 356 tests with 5 isolated-PostgreSQL concurrency tests skipped. Build limitations are recorded in the completion report.

### Complete

| Route | Verified scope |
| --- | --- |
| `/about` | Page, navigation, footer and metadata localized and tested; no route-owned forms or dialogs. |
| `/legacy-frame` | Page, waitlist states, validation, responses and metadata localized and tested. |
| `/forgot-password` | Form, validation, request failure, success and metadata localized and tested. |
| `/forgot-username` | Form, validation, request failure, success and metadata localized and tested. |
| `/reset-password` | Form, validation, failure, success and metadata localized and tested. |
| `/future-moment-maker` | Fictional example, date and sharing metadata localized and tested; linked example routes retain their own status. |
| `/login` | Form, browser and server validation, failure responses, navigation and metadata localized and tested. |
| `/signup` | Form, privacy dialog, browser and server validation, failure responses, navigation and metadata localized and tested. |
| `/pricing` | Plan descriptions, checkout responses, metadata and public navigation localized and tested; membership rules and checkout gates retained. |
| `/what-nsg-offers` | Non-video body, player controls, navigation, metadata, featured-profile populated, empty and database-failure states localized and tested. Existing video excluded by founder directive; linked routes are assessed separately. |
| `/billing/return` | Spanish invalid-session and missing-session browser states, metadata, shared feed and mocked payment-status outcomes tested. No live payment was attempted. |
| `/create-moment` | Spanish selection page, restricted-access explanation, metadata and shared feed tested; linked editors retain separate statuses. |
| `/create-moment/cannot-open-until` | Spanish recipient and release controls, content editor, validation, draft and delivery messages, preview, metadata, Open Graph and Twitter fields tested. |
| `/create-moment/future-moment-maker` | Spanish story and recipient fields, account-language behavior, metadata, Open Graph and Twitter fields tested; authored recipient details remain unchanged. |
| `/create-moment/personal` | Spanish private-story editor, sending availability, recipient controls, validation and metadata tested; existing access and sending restrictions remain unchanged. |
| `/create-moment/shared` | Spanish editor, audience controls, content and media states, draft failure, preview and metadata tested. English output remains unchanged. |
| `/drafts` | Empty and populated Spanish views, UTC timestamp ordering, navigation, metadata and shared feed tested; continuation destinations retain separate statuses. |
| `/email-preferences` | Spanish form, save, malformed submission and injected database-failure presentation tested with synthetic data; errors use the localized shared boundary. |
| `/moments/[id]/edit` | Spanish editor, native title validation, save, conflict, metadata and shared feed tested; authored content and editing rules retained. |
| `/future-moment-maker/[id]/edit/[momentId]` | Shared editor validation and save exercised in Spanish; authorization, claim, archive and conflict paths tested with fixtures. Linked record has its own status. |
| `/search` | Spanish results, preserved authored content, metadata, shared feed and native search validation tested. |
| `/` | Spanish homepage, metadata, language persistence and injected language-save failure checked; failure uses the approved bilingual emergency boundary. Family Feed is excluded. |
| `/legacy-controls` | Spanish options, metadata, normal save, malformed submission and injected write failure checked; failure uses the shared error boundary. |
| `/moments` | Spanish populated list, owner deletion dialog and injected delete failure checked; non-owner menu and shared feed covered by fixtures. |
| `/moments/[id]` | Owner, guest and unavailable-media states, metadata and read-retry failure tested using browser and fixtures. |
| `/moments-for-us` | Populated and empty views, Honored Lives attribution, audio/video labels and disabled-feature behavior tested; muted-author filtering and Family Feed tested separately. |
| `/my-profile/membership` | Usage, Spanish number and date formatting, unavailable usage, subscription, cancellation and past-due states tested with fixtures; no live billing operation. |
| `/my-profile/membership/content` | Synthetic Shared Moment and Future Moment Maker archive/restore, delete dialog and failed deletion exercised; restricted-recipient and restore warnings tested. |
| `/help` | Spanish page, metadata, navigation and both checkout-availability states tested. Instructions and referenced labels checked against signup, profile, Legacy Controls, Connected Lives, tree, Shared Moment controls, content management and dashboard fixtures or source; linked routes are assessed separately. |
| `/my-profile` | Spanish page, metadata, validation, photo crop/save and failure states, theme, local-time and language settings tested; zoom now uses the Spanish decimal separator. Actual HEIC/HEIF conversion remains untested for lack of a valid fixture, but is not a localization blocker. |
| `/admin-dashboard` | Spanish founder metrics, empty and populated signup states, checkout status, date and number formatting, and noindex sharing metadata tested. Founder-only data access remains unchanged. |
| `/admin-dashboard/lifetime` | Spanish founder grant page, confirmation and lookup validation, action results, history and noindex metadata tested with synthetic fixtures; authorization, feature gate and grant rules unchanged. |
| `/bobby-hayes` | Spanish fictional example, milestone date, captions, accessibility labels and sharing metadata tested; names and destinations unchanged. |
| `/cannot-open-until` | Spanish owner list, empty, review, archived, recipient and claim states and sharing metadata tested; authored titles and names preserved. Linked routes remain separately classified. |
| `/cannot-open-until/[id]` | Spanish owner status, schedule, recipient search and claim controls, content editor, media errors, archive/restore/delete confirmations, action responses, accessibility labels and private metadata tested. Seven focused tests passed, including isolated PGlite actions; targeted lint and typecheck passed. Authored content, recipient authorization, release rules and stored data remain unchanged. |
| `/cannot-open-until/claim` | Guest and account form states, claim validation and success responses, and sharing metadata localized and tested; token, access and owner-approval behavior unchanged. |
| `/cannot-open-until/inbox` | Spanish empty and populated inbox, locked/released states, unavailable local time and sharing metadata tested; authored titles and sender names preserved. |
| `/cannot-open-until/inbox/[id]` | Spanish locked and released states, media labels, countdown, local time and non-disclosing metadata tested; access checks and authored content retained. |
| `/cannot-open-until/preview` | Spanish deployment status, installed/missing migration states, navigation and metadata tested; access gate and migration checks retained. |
| `/emma-doe` | Fictional profile text, milestones, accessibility labels, footer and sharing metadata localized and tested; names, images and links retained. |
| `/james-doe` | Fictional profile text, milestones, accessibility labels, footer and sharing metadata localized and tested; names, images and links retained. |
| `/mary-doe` | Fictional profile text, milestones, accessibility labels, footer and sharing metadata localized and tested; names, images and links retained. |
| `/personal-moments` | Spanish sent and received list, empty state and sharing metadata tested; authored titles and names retained. |
| `/future-moment-maker/[id]` | Spanish record status, related and empty states, UTC dates and generic sharing metadata tested; authored content, owner authorization and claim restrictions retained. |
| `/my-profile/preview` | Spanish visibility, profile labels, populated sections, privacy state and generic sharing metadata tested; authored content and visibility settings retained. |
| `/personal-moments/[id]` | Spanish author and recipient states, media labels, tags and generic metadata tested; delivery, read state, access and authored content retained. |
| `/my-profile/setup` | Spanish setup form, privacy warning, browser/server validation, action results and metadata tested; birthday remains optional and existing sharing settings unchanged. |
| `/my-profile/successor` | Spanish search, transfer options and warnings, browser/server validation, action responses and metadata tested; eligibility and transfer rules unchanged. |
| `/moment-maker/[id]` | Spanish guest and owner profile labels, locations, media sections and generic sharing metadata tested; profile visibility and authored content retained. |
| `/profile-preview` | Fictional showcase, accessible descriptions, message and protected-demo states, browser validation, and sharing metadata localized; nine targeted tests, lint and typecheck passed. [Page](./app/profile-preview/page.tsx), [message](./app/profile-preview/first-message.tsx), [protected moment](./app/profile-preview/protected-moment.tsx). |
| `/honored-lives` | Spanish list, creation form, photo errors, native and server validation, save outcomes and private sharing metadata tested. Four focused tests and isolated database creation/access test passed; lint and typecheck passed. Authored names and relationships and permissions remain unchanged. |
| `/honored-lives/[id]` | Spanish contributor editing, read-only and detached states, photo and crop labels and errors, native and server validation, save responses and private sharing metadata tested. Focused tests and isolated database access and editing test passed; targeted lint and typecheck passed. Authored content, attribution and permissions remain unchanged. |
| `/dashboard` | Spanish dashboard, activity, reminder, welcome, successor, visits and clear-failure states, date formatting and sharing metadata localized and tested. Eighteen focused tests including isolated activity acknowledgement passed; lint and typecheck passed. Authored content, permissions and successor rules retained. |
| `/family-calendar` | Spanish calendar navigation, dates, event sources, milestones, event and reminder forms, native validation, action responses and sharing metadata tested. Targeted calendar tests, lint and typecheck passed; stored milestone data, authored titles, ownership and reminder behavior retained. |
| `/legacy-tree` | Spanish page and sharing metadata, tree labels, family wizard, dates, milestones, validation, action feedback, confirmations and accessibility text tested. The generated PDF and API failure responses are localized. Focused Legacy Tree/PDF and dependent Family Calendar suites passed; 5 PGlite-dependent integration tests were skipped. Targeted lint and typecheck passed; authored relationships, notes, titles and stored values remain unchanged. |
| `/connected-lives` | Spanish page and metadata, directory filters and states, relationship controls, shared tags, connection requests and action feedback localized. Notification display is rendered from its type and actor without changing stored messages. Focused server and directory suites passed 37/37; targeted lint and typecheck passed. Authorization and connection behavior remain unchanged. |

The public pages exclude the authenticated Family Feed. Classification covers audited application-owned language states, with the founder-approved bilingual emergency exception and framework limitations below; it does not certify live cross-device behavior or every browser, network and infrastructure failure. Pages linked after successful authentication retain their own classifications.

### Partial

None. The HEIC/HEIF fixture limitation remains documented for `/my-profile` without blocking its localization classification.

The Family Calendar and Family Feed share localized dynamically generated titles. The tree milestone save action supplies fixed labels for predefined kinds; the shared calendar conversion localizes only those exact predefined kind-and-label pairs for Spanish viewers. Custom and unexpected titles remain unchanged, as do all stored records and manually entered calendar titles. Family Feed still displays the exact title produced by Family Calendar and does not filter or classify notification events.

No confirmed route-owned gap in the audited scope does **not** certify unaudited states. Five unrelated concurrency tests require an isolated PostgreSQL server and driver; they are a project-wide test limitation, not a per-route localization gap.

Verification: a loopback-only production build used a synthetic authenticated account and an in-memory PGlite database through a test-only local transport. Browser checks exercised populated records, language persistence, all eight non-calendar Family Feed activity types through mocked responses, feed read failure, event and shout-out posting, editor save and conflict, content archive/restore, a photo crop/save, preference save and injected preference database failure. A previously overlooked English native required-title message in both editors and bad-number validation in search were corrected and tested; the prior zero-gap finding was not exhaustive. Draft timestamps now use Spanish day/month order while retaining UTC and the English format. These checks do not represent production or an isolated PostgreSQL concurrency test.

Membership usage now formats Spanish amounts and progress accessibility text using Spanish number formatting; English output and quota calculations are unchanged. Subscription and cancellation tests use mocks. Earlier webpack browser builds did not include Tailwind utilities because the configured loader is Turbopack-only; the styled local check used a Turbopack build with a temporary common-root override for the worktree's linked dependencies. The override is not part of the final configuration.

### Not localized

None.

## Remaining English and untranslated resources

No confirmed route-owned localization gap remains in the current inventory. This is not an exhaustive source-string or conditional-state audit; historical batch notes later in this report describe the status at that time and the route inventory above supersedes them:

- Shared navigation's accessibility label is localized; root document language now follows the request preference.
- Shared navigation and footer declare their selected language. The footer's loading fallback contains no English text; shared Family Feed activity displays and missing-author fallbacks were checked with fixtures.
- Dashboard and Legacy Tree route-owned interface copy, metadata, forms and tested action states are now localized. Authored content and protected product names remain unchanged.
- Spanish Help's audited instructions match selected localized controls; linked routes retain their own classifications and evidence.
- Legacy Controls localizes its introduction, settings, preview, save notice, start-page explanation, validation exception, and page title, description, Open Graph and Twitter metadata. Spanish Help uses the matching start-page heading and visibility labels. The rendered form supplies the message language without changing validation or authorization order; direct submissions without it retain English. Local authenticated saves and injected failures have since been verified.
- My Profile localizes its page shell, account-status labels, links, profile and photo editor, local-time and appearance controls and audited action responses, and page title, description, Open Graph and Twitter metadata. The shared automatic local-time prompt uses the account language too. Unknown photo processing failures use a localized generic error and are logged. Successful HEIC/HEIF conversion remains untested without a valid fixture.
- Local-time batch: 12 targeted tests passed, with one unrelated language persistence test skipped because its PGlite variable was not configured; targeted lint and typecheck passed. Existing time-zone persistence and scheduling behavior was retained.
- Appearance batch: 20 targeted tests passed, with one unrelated account-status migration test skipped because its PGlite variable was not configured; targeted lint and typecheck passed. Theme names are preserved to match pricing; theme identifiers, availability, enforcement and grandfathering logic were preserved.
- Profile editor batch: 76 targeted tests passed; targeted lint and typecheck passed. Tests cover Spanish profile and photo validation, the photo dialog's accessibility labels, helper failure translation, saved profile values and Help labels. Live authenticated photo-processing and upload paths remain unverified. No routes promoted; Partial 17; Not localized 30.
- Help follow-up: references to the now-localized profile and membership controls use their actual Spanish labels, and explanatory references to search are translated. Other quoted English labels remain because their destination interfaces are still English; removing or mistranslating those labels would make the instructions misleading.
- Help-linked dashboard labels for profile, moment creation, shared moments and activity links now follow the account language; Spanish Help matches those labels. Dashboard body and other controls remain predominantly English and `/dashboard` remains Not localized. The Family Feed link still opens the same tree and bulletin.
- Help-linked dashboard batch: 111 targeted tests passed with isolated PGlite; targeted lint and typecheck passed. No routes promoted; Partial 17; Not localized 30.
- Help-linked Connected Lives batch: the directory search link and pending-request heading, public-profile connection button states and request action responses now follow the account language; Spanish Help uses the matching labels. 93 targeted tests passed with isolated PGlite, targeted lint and typecheck passed. The destination pages and other connection workflows remain predominantly English and Not localized. No routes promoted; Partial 17; Not localized 30.
- Help-linked Legacy Tree batch: tree creation, family-addition and review headings, family-addition submission labels and the print dialog follow the language; Spanish Help matches these controls. Other tree text, wizard steps, errors and generated PDF remain English or unaudited, so the tree route remains Not localized. 90 targeted tests passed with isolated PGlite; targeted lint and typecheck passed. No routes promoted; Partial 17; Not localized 30.
- Help-linked profile and Future Moment batch: public-profile Shared Moments heading and the awaiting-claim Future Moment edit link follow the account or guest language; Help matches. 80 targeted tests passed with isolated PGlite, and targeted lint passed. Both destination routes remain Not localized. No routes promoted; Partial 17; Not localized 30.
- Help-linked shared-editor batch: media choices, audience options and publication button use Spanish for the shared editor; Help matches them and now translates its visibility guidance and family activity descriptions. Other editor copy, errors and workflows remain English and Not localized. 72 targeted tests passed with isolated PGlite; targeted lint and typecheck passed. A further Help test run passed 62 with one PGlite-dependent test skipped. No routes promoted; Partial 17; Not localized 30.
- Promotional video scheduled for replacement. Current asset excluded from localization readiness assessment by founder directive.
- Earlier full validation passed 341 tests with 5 isolated-PostgreSQL concurrency tests skipped; see latest validation above.
- Pricing now translates descriptive Shared, Personal and Audio Moment terms; other Spanish resources still require consistent review of descriptive terms versus protected product names.
- The Family Feed's shout-out and event forms, their validation and responses, read-failure notice, dates and audited activity displays are localized. Stored event titles and actual author names remain unchanged.
- Required browser validation in the shared shout-out and event-update forms now follows the account language and clears after correction; the shout-out length limit is unchanged. Handler tests cover both languages for shout-outs and Spanish for event updates, but a live authenticated browser check is still needed.
- Family Feed displays calendar event titles exactly as provided by Family Calendar. Dynamically generated titles and exact application-default tree milestone labels follow the viewer's saved language in the shared calendar source. Stored milestone records, custom or unexpected labels and manually entered calendar titles remain unchanged.
- Authenticated Family Feed activity now distinguishes a missing actor from a real display name and localizes the missing-actor fallback; real names, including `Someone`, are preserved. Eight non-calendar activity states were subsequently checked through mocked responses.
- Login and signup now provide localized browser and server validation, metadata, unexpected action failures and privacy-dialog text. Local Spanish browser checks covered required and invalid-email messages, correction and isolated unavailable-database failures.
- Pricing metadata, descriptive terms and typed checkout errors are localized. Local preview kept checkout disabled; enabled-checkout paths were tested with mocks and catalog tests, not a live payment.
- Shared-layout content remains incomplete. The shared Moment menu and its mute/unmute action errors are localized.
- Validation and action responses were localized in the assessed route flows. A complete extraction of every server action, quota call site and conditional state has not been performed.
- File names, account names, stored titles, relationships and other user-authored data should remain unchanged. Preserve Never Say Goodbye, Legacy Tree, Connected Lives, Future Moment Makers, Honored Lives, Cannot Open Until, Legacy Forever and More Moments as product names. The scrapbook also preserves its existing Moments for Us name.

The `lib/locales` resources cover selected areas. Because a complete extraction and conditional-state audit has not been performed, unexamined English may remain in page, component and server-action source.

## Emails

The current TypeScript email transport found is account recovery through Resend. Its username reminder and password-reset subject and body have English and Spanish templates; the recipient account's saved language is used. Recovery remains non-enumerating. No outbound Family Feed or calendar email implementation was identified in the inspected transport and sender code; do not infer that a template exists merely because the UI has notification preferences. Other external services and future email implementations were not audited.

## Notifications and validation

- Family Feed has translated labels, connection activity messages, shout-out and event forms and their action responses. Other notification states require further audit. User-authored calendar titles remain unchanged; generated titles are localized at the shared calendar source.
- Email preference labels and save messages are translated. Email notifications are currently described as not enabled.
- Authentication, recovery, Legacy Frame waitlist and email-preference validation have localized resources.
- Other notifications, client-side alerts, server action validation, quota errors outside content restoration and error boundaries require a complete extraction and translation. No claim is made that every notification type or conditional branch was checked.

## Metadata and accessibility

- Localized titles and descriptions are implemented for `/about`, `/what-nsg-offers`, `/help`, `/create-moment`, `/drafts`, `/search`, `/moments`, `/moments/[id]`, `/moments/[id]/edit`, `/future-moment-maker`, `/future-moment-maker/[id]/edit/[momentId]`, `/moments-for-us`, `/forgot-password`, `/forgot-username`, `/reset-password`, `/legacy-frame`, and `/email-preferences`. Open Graph and Twitter titles and descriptions are also localized for `/about`, `/search`, `/moments`, `/moments/[id]`, `/moments/[id]/edit`, `/future-moment-maker`, `/future-moment-maker/[id]/edit/[momentId]`, `/moments-for-us`, `/forgot-password`, `/forgot-username`, `/reset-password`, `/legacy-frame`, and `/email-preferences`. Authenticated metadata still needs runtime verification.
- The root title and description now follow the selected language. Many other pages still export static English metadata or lack localized Open Graph and Twitter fields. Sharing, structured metadata and SEO behavior have not been comprehensively localized or tested.
- The root document now declares the resolved `lang="en"` or `lang="es"` in server output; some translated page bodies also use a local `lang` attribute. Accessibility labels and loading/error boundaries still need a site-wide language audit.

## Shared error-path audit

- **Unmatched URL:** the prior framework 404 rendered English text and an English title under a Spanish root document. The new root not-found view uses localization resources, includes a home link, and retains the shared navigation and footer. Local production responses verified English and Spanish initial document languages and titles; a Spanish browser check verified the description, navigation, HTTP 404 and `noindex`.
- **Route-level `notFound()`:** the same localized body and navigation appear, but a streamed response can return HTTP 200 with `noindex`. In the tested existing route, the inherited site title remained instead of the not-found title; route-specific metadata can likewise be inherited. Do not treat not-found metadata as fully resolved for every route.
- **Unexpected page errors:** a new route-level boundary receives the successful root's resolved language, logs the failure, and offers localized retry and home navigation. A local Spanish database-failure simulation on a public profile verified the message, root language, retry, home link, and browser title after hydration; streamed HTTP status was 200 and route metadata was initially inherited. The title is updated in the browser, not guaranteed as localized server-rendered error metadata. Client event-handler errors and individual action error responses still require their own audit.
- **Membership error:** the existing nested boundary now uses the root language and localized resources, retaining its retry and profile link. English and Spanish rendering was tested in isolation; a live authenticated failure was not simulated.
- **Root-layout/global errors:** a standalone boundary now shows both English and Spanish, an exception explicitly approved by the founder because a failed root cannot provide the saved preference. In a local production simulation with an unavailable database and synthetic session, the hydrated page showed both languages, `html lang="en"`, `lang="en"` and `lang="es"` on the respective sections, a brand-only title, `noindex`, retry and home navigation. Retry reattempted the failing request and the home link made a full navigation. The streamed response was HTTP 200; neither fallback message appeared in the initial response, so the bilingual presentation depends on hydration. The boundary cannot access the failed root's language context or the HttpOnly preference cookie, and an unavailable account lookup cannot supply the cross-device preference. No cookie, privacy or account behavior was changed.
- **Other fallbacks:** no application loading boundary or other route-specific error boundary was found. Framework chunk-load, network/offline and pre-hydration failures were not exhaustively reproduced; individual route and action exceptions remain in the route inventory. The app does not enable the separate experimental global-not-found convention.
- **Classification:** the approved bilingual root fallback no longer blocks the public candidates listed as Complete. Their route-owned states, shared navigation/footer, metadata and targeted tests were checked, and Family Feed is excluded. Shared streaming/error metadata limitations and failures before hydration remain documented, not certified as solved. Counts are Complete 9; Partial 17; Not localized 30.

## Root document language investigation

- The existing resolver uses an authenticated account's saved preference first, then for guests a valid `nsg_language` cookie, then the request's `Accept-Language`, defaulting to English. A saved account preference overrides conflicting cookie and browser settings.
- Local production HTTP responses verified both `en` and `es` in the initial document, both valid cookie override directions, and invalid-cookie fallback to a Spanish browser request. A guest browser switch, navigation to About, and reload retained Spanish in the document. An isolated PGlite test uses the real session lookup, preference action, resolver and root layout to verify both account override directions and a saved preference read in a second session. Request APIs are mocked; this is not a live authenticated cross-device browser test.
- With Cache Components, root request data cannot be deferred within a Suspense boundary while setting an attribute on the initial `<html>` element. The root layout now opts out of instant static-shell validation and awaits the resolver. The production build passed, but most previously partially prerendered routes are now shown as dynamic; some parameterized entries retain partial-prerender indicators. This affects the shared root across routes and may increase response latency or server work; no latency measurement has been made. An authenticated request also waits for the existing session lookup and activity update before root HTML can be emitted, so database latency or failure can affect initial rendering. Locale-based routes could provide a different rendering architecture but would require broader navigation changes and were not introduced.
- Founder impact: initial document language is correct for assistive technology and language-aware browsers in verified normal cases, with the rendering tradeoff above. The implementation is local, not deployed. The root fix and approved bilingual emergency fallback remove shared blockers for the audited public routes, but do not establish that authenticated Family Feed states, every message, and all route conditions are translated. Current counts are Complete 9; Partial 17; Not localized 30.

## Validation and release blockers

- `npx next build --webpack`, `npx tsc --noEmit` and `npx eslint` passed after the latest batch.
- Latest search, shared Moment, archive and profile-privacy targeted tests: 30 passed; typecheck and lint passed.
- Latest scrapbook, mute-action and Honored Lives targeted tests: 22 passed; typecheck and lint passed.
- Shared and Future Moment editing batch: 19 targeted tests passed, including ownership, claim, archive and stale-write checks.
- Shared Moment detail and personal notification targeted tests: 20 passed.
- Shared navigation and language targeted tests: 44 passed, 1 skipped (PGlite test dependency was not configured for this run); typecheck and lint passed.
- Family Feed shout-out and calendar targeted tests: 27 passed, 3 skipped (activity PGlite test dependency was not configured for this run); typecheck and lint passed. Production build passed after the navigation batch, before the shout-out batch.
- Family Feed event, shout-out, activity and Honored Lives targeted tests: 39 passed with PGlite, including event authorization and notification-read behavior; typecheck and lint passed before the additional targeted read-failure/date test.
- Scrapbook metadata and Family Feed targeted tests: 39 passed with PGlite; production build (including TypeScript) and lint passed.
- This session: recovery and language targeted tests 13 passed, including PGlite preference persistence, Spanish validation, form states, metadata and preserved reset referrer policy; typecheck and lint passed.
- This session: recovery, language and shared-navigation targeted tests 55 passed; production build, typecheck and lint passed. Local production responses verified Spanish titles, Open Graph, Twitter, navigation, footer, cookie precedence and the reset referrer policy for recovery pages.
- This session: Legacy Frame and language targeted tests 45 passed; typecheck and lint passed.
- This session: About and other public-page targeted tests 42 passed; typecheck and lint passed.
- This session: email-preference and language targeted tests 9 passed with PGlite; typecheck and lint passed. Email-preference failure presentation still requires verification.
- This session: root metadata, recovery and public-page targeted tests 52 passed; production build passed with partial prerendering retained.
- This session: local production responses verified Spanish root, About, Legacy Frame and recovery metadata and navigation. Final typecheck and lint passed.
- Root-language batch: production build (`npx next build --webpack`), typecheck, lint, and targeted language/navigation tests passed.
- Latest public-route batch: 77 targeted tests passed with isolated PGlite, including navigation, public-route Family Feed exclusion, account language resolution, page metadata, and waitlist states; typecheck, targeted lint and production build passed. A local Spanish browser check verified empty and malformed email messages and clearing the error after correction; no waitlist submission was made.
- Recovery-request batch: 17 targeted tests passed with isolated PGlite, including localized request failures and existing non-enumeration and token behavior; typecheck, targeted lint and production build passed. Local Spanish browser checks verified empty and malformed email messages and correction on both recovery-request pages without submitting a request.
- Reset-password batch: 15 recovery tests passed, including localized lookup/update failures and Spanish success with token consumption and session revocation; typecheck, targeted lint and production build passed. A local Spanish browser check verified both fields' empty and short-password validation, correction, and fragment removal using a fake token; no reset was submitted.
- Fictional example batch: 71 targeted tests passed and 2 unrelated PGlite calendar tests were skipped; typecheck, targeted lint and production build passed. The example, shared navigation/feed exclusion, and metadata were tested; linked example routes are not thereby certified.
- Latest full local test run: 326 passed, 5 skipped, 0 failed; full lint and typecheck passed. The skipped concurrent PostgreSQL tests require an isolated PostgreSQL configuration and driver; PGlite does not substitute for those tests.
- Initial shared calendar-title batch: 32 targeted tests passed with isolated PGlite; targeted lint and typecheck passed. A later batch localized calendar display of exact predefined milestone labels; the stored records remain unchanged.
- Shared error-path batch: production build, full lint and typecheck passed; 80 targeted tests passed with isolated PGlite, and the prior full suite had 329 passed, 5 skipped, 0 failed. Local production browser checks covered Spanish unmatched and route-level not-found, route failure, retry and home navigation; the root failure was reproduced with a synthetic session and unavailable local database.
- Bilingual root error batch: 49 focused tests, full lint, typecheck and production build passed. The full suite passed 330 tests, with 5 skipped isolated-PostgreSQL concurrency tests and 0 failures. Local production simulation verified both hydrated language sections, document and section language declarations, noindex, title, retry and home navigation; initial streamed HTML did not contain the fallback messages.
- Latest audit-only batch: 93 targeted tests passed, including PGlite-backed preference, language and calendar tests. A local Spanish guest browser verified login and signup native-validation messages and the signup privacy dialog, and inspected pricing metadata and text without submitting forms or purchases. Authenticated browser failure states were not simulated. No application code or business behavior was changed.
- Family Feed fallback batch: 31 targeted tests passed with isolated PGlite and typecheck passed. Tests verify missing actors, the literal user name `Someone`, existing activity authorization and read behavior; no route has been promoted solely on this fix.
- Authentication batch: 72 targeted tests passed with isolated PGlite, followed by 55 focused tests after the final form-copy change. Typecheck, targeted lint and production build passed before that copy change. Local Spanish browser checks verified metadata, native validation and correction, the privacy dialog and unavailable-database action errors using synthetic inputs; no production account was used.
- Billing batch: 60 targeted tests, typecheck, targeted lint and production build passed. Local Spanish guest browser verified pricing text and search/share metadata with checkout disabled; the guest status API returned Spanish. Enabled checkout and cancellation action responses were tested with mocks; no payment, subscription or production configuration was changed.
- Final validation for this batch: full lint and typecheck passed; 336 tests passed and 5 PostgreSQL concurrency tests were skipped because an isolated PostgreSQL server and driver were not configured. The full suite therefore remains incompletely verified.
- Latest billing-return and shared-feed batch: 43 targeted tests passed with isolated PGlite; targeted lint, typecheck and production build passed. Tests simulate Spanish service and account failures, form validation, Family Feed states, and email-preference failures; they are not a live authenticated browser simulation.
- Homepage metadata batch: 58 homepage and billing tests passed; targeted lint and production build including TypeScript passed. Tests check localized Open Graph and Twitter titles and descriptions in both languages; authenticated language-save failure presentation remains unverified.
- Membership metadata batch: 15 membership and content-management tests passed with isolated PGlite; targeted lint, typecheck and production build passed. Localized metadata and the Spanish audio label were checked in tests; no authenticated browser simulation was performed.
- Sharing metadata batch: 62 homepage and membership tests passed; targeted lint and production build including TypeScript passed. Create Moment, Drafts, Help and What NSG Offers Open Graph and Twitter fields were checked in English and Spanish using isolated component tests.
- Help batch: 54 public-page tests and targeted lint passed. Spanish Help now uses existing localized signup, shared-Moment menu and content-management labels; English labels for still-untranslated destination interfaces remain documented.
- No production settings or deployment were changed in this pass.
- Remaining work: translate the routes, components, messages and metadata above; test all conditional and authenticated states, cross-device preference behavior and generated metadata; complete the string-by-string audit and Spanish editorial review; rerun validation before considering the project complete.

## Completed this session

- Routes completed: `/login`, `/signup` and `/pricing`. `/billing/return`, `/create-moment`, `/drafts` and `/email-preferences` remain Partial for the documented gaps.
- Shared components completed: the Family Feed missing-actor fallback is localized without changing actual names. Other authenticated feed states remain under audit; localized navigation and footer remain verified.
- Metadata completed: `/login`, `/signup`, `/pricing` and `/billing/return`, including Open Graph and Twitter.
- Notifications completed: the Family Feed missing-actor fallback is localized; other notification states remain under audit.
- Validation messages completed: login and signup browser-native validation and unexpected server failure responses, billing action responses and cancellation confirmation now follow the selected language.
- Remaining: Partial 17; Not localized 30.

## Earlier batch: shared calendar titles and Partial reassessment (superseded)

- Routes completed: none; Complete 9, Partial 17, Not localized 30.
- Partial blockers: 14 Localization Gap (stored English milestone titles), 2 Verification Required, 1 External Asset Dependency. Classifications identify the highest-priority known blocker and do not certify unaudited states.
- Shared components and notifications: dynamically generated calendar titles now follow the viewer's saved language at the shared source; Family Feed displays the same title as Family Calendar. Stored milestone and manual event titles, counts and read behavior remain unchanged.
- Metadata and validation messages: no changes in this batch.
- Verification: 32 targeted tests passed with isolated PGlite; the stored-milestone preservation case also passed. After this batch, production build, full lint, standalone typecheck and `git diff --check` passed; the full local suite passed 349, failed 0 and skipped 5 isolated-PostgreSQL concurrency tests.
- At that time, stored generated labels were treated as a blocker. The subsequent milestone conversion batch resolved their calendar display without changing stored data or user-entered titles.

## Latest batch: predefined milestone labels

- Routes completed: none; Complete 9, Partial 17, Not localized 30. All 14 affected routes were reassessed and moved from Localization Gap to Verification Required; no authenticated route was promoted without the outstanding checks.
- Shared components and notifications: predefined tree milestone labels now localize at the common calendar conversion only when the stored kind and application-generated English default match. Custom and unexpected titles, stored records, user names, notification counts and read behavior remain unchanged; Calendar, Family Feed and event lookups use the same result.
- Metadata and validation messages: no changes in this batch.
- Targeted validation: 37 calendar, activity and archive tests passed with isolated PGlite; targeted lint and typecheck passed. Tests cover all four predefined labels, custom titles that match a default, unexpected titles, both viewer languages, unchanged storage and Calendar/Feed consistency.
- Full validation after this batch: production build, full lint, standalone typecheck and `git diff --check` passed; 350 tests passed, 0 failed and 5 PostgreSQL concurrency tests were skipped. Event-dialog and feed-update title consistency were included in the full test run.
- At that time, Partial Localization Gap was 0, Verification Required 16, External Asset Dependency 1; Not localized 30. The founder subsequently excluded the current promotional video from readiness assessment.

## Latest batch: homepage sharing metadata

- Routes completed: none; `/` remains Partial until language-save failure presentation is verified.
- Shared components, notifications and validation: no changes in this batch.
- Metadata: homepage Open Graph and Twitter titles and descriptions now use the same localized homepage resources as its title and description.
- Remaining: Partial 17; Not localized 30.

## Latest batch: membership localization and blocker classification

- Routes completed: none; membership and content management remain Partial pending authenticated shared-state verification.
- Localization gaps fixed: membership and content-management title, description, Open Graph and Twitter metadata; Spanish audio-usage label.
- Verification limitations: authenticated browser and metadata runtime checks remain outstanding. Isolated PostgreSQL concurrency tests remain a separate project-wide test limitation.
- Notifications and validation: no changes in this batch.
- Remaining: Partial 17; Not localized 30.

## Latest batch: partial-route sharing metadata

- Routes completed: none. Create Moment and Drafts have no confirmed route-owned localization gap in the audited scope, but shared authenticated states remain unverified. Help and What NSG Offers retain confirmed content gaps.
- Localization gaps fixed: Open Graph and Twitter titles and descriptions for Create Moment, Drafts, Help and What NSG Offers.
- Verification limitations: authenticated browser and runtime metadata checks remain outstanding.
- Shared components, notifications and validation: no changes in this batch.
- Remaining: Partial 17; Not localized 30.

## Latest batch: Help content

- Routes completed: none; Help remains Partial because linked interface labels and some descriptive terms are still English.
- Localization gaps fixed: Spanish signup and shared-Moment instructions now match already-localized controls; descriptive shared-Moment and media copy is translated.
- Verification limitation: Help must be checked against the remaining interfaces as those interfaces are translated.
- Metadata, notifications and validation: no changes in this batch.
- Remaining: Partial 17; Not localized 30.

## Latest batch: billing return and shared authenticated dependencies

- Routes completed: none. `/billing/return` and `/email-preferences` remain Partial pending the authenticated browser and shared-feed verification identified above.
- Shared components: localized required-field browser validation for Family Feed shout-outs and event updates; preserved existing length limits and user-authored content.
- Metadata: billing-return metadata was already localized; no additional metadata completed.
- Notifications: inspected Family Feed activity rendering and retained exact calendar titles as required. Conditional authenticated states still require browser verification.
- Validation and errors: billing-status service failures now show the localized service-unavailable message rather than account sign-in guidance; account errors retain their existing guidance. Email-preference malformed-save and database-failure tests pass, but browser presentation remains unverified.
- Remaining: Partial 17; Not localized 30.
