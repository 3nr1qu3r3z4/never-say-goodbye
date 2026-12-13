# Spanish localization completion report

Date: 2026-12-06

## Recommendation: Ready for founder review of route-level localization

All inventoried routes are classified Complete under the route-specific evidence recorded in [SPANISH_AUDIT_REPORT.md](./SPANISH_AUDIT_REPORT.md). This does not certify zero English in every conditional state or replace native-speaker editorial review. Changes remain local and have not been deployed or pushed.

## Routes audited and localized

All 56 `page.tsx` routes were inventoried in [SPANISH_AUDIT_REPORT.md](./SPANISH_AUDIT_REPORT.md). Counts: Complete 56; Partial 0; Not localized 0. The route table lists the evidence for each classification. The founder-approved bilingual emergency fallback and framework limitations below remain exceptions. Live authenticated cross-device browser behavior remains unverified.

No routes remain Partial.

Closure batch: `/admin-dashboard`, `/admin-dashboard/lifetime`, `/bobby-hayes`, `/cannot-open-until`, `/cannot-open-until/claim`, `/cannot-open-until/inbox`, `/cannot-open-until/inbox/[id]`, and `/cannot-open-until/preview` are localized and tested. Founder metrics, grant validation and action responses, the example's accessibility labels, owner list, claim, recipient inbox, locked/released detail and deployment-status states and metadata were covered; no authorization, membership or billing behavior changed. Cannot Open Until tests passed 18/18 using isolated PGlite; targeted lint and typecheck passed.

The current closure work passed full lint, standalone typecheck, and a production Turbopack build. The build used the temporary common-root override needed for linked dependencies; it was removed afterwards. Five impacted membership tests passed using isolated PGlite, with one PostgreSQL concurrency test skipped. The full suite was not rerun in this closure pass.

Connected Lives is now localized across page content and metadata, directory search and filters, relationship controls, shared tags, connection requests, action responses and displayed notifications. Stored notification messages and connection behavior were left unchanged. Its focused directory and server suites passed 37/37, and targeted ESLint and typecheck passed.

The four Create Moment routes now localize the shared editor, route metadata, Open Graph and Twitter fields, browser validation, draft and publishing feedback, media errors, date/time previews and the preview dialog. Account language is passed into every route; quota failures use the account-language message, while English output, authored content, stored values, access controls and membership rules remain unchanged. Twelve focused route, metadata, form-state and media tests passed; the quota-language test also passed. Targeted ESLint and standalone typecheck passed. No build or full-suite run was performed for this batch.

The Emma, James and Mary fictional examples were subsequently localized, including their sharing metadata, milestone dates, image and video-placeholder labels, relationships and footer. A focused bilingual test, targeted lint and standalone typecheck passed; no new build or full-suite run was requested.

The Personal Moments list now localizes sent, received and empty states and sharing metadata; focused bilingual tests, targeted lint and typecheck passed. The linked detail route is assessed separately.

The Future Moment Maker record now localizes status, related moments, UTC dates, empty states and generic metadata. Focused bilingual owner and record tests, targeted lint and typecheck passed; authorization and claim-dependent editing are unchanged.

The owner profile preview now localizes visibility, locations, section labels and generic metadata. Eleven related profile-visibility tests, targeted lint and typecheck passed; private and user-authored data remain unchanged.

The Personal Moment detail now localizes author and recipient labels, media accessibility and fallback text, tags and generic metadata. Three targeted tests, including isolated PGlite delivery, private media and revocation tests, plus targeted lint and typecheck passed.

Profile setup now localizes form, privacy warning, native and server validation, save outcomes and metadata. Ten focused profile-setup tests, targeted lint and typecheck passed. Birthday remains optional and existing sharing settings are preserved.

Successor settings now localize search, transfer warnings and options, native and server validation, action responses and metadata. Four targeted tests, lint and typecheck passed; existing eligibility, confirmation and transfer behavior remain unchanged.

The public Moment Maker profile now localizes guest and owner labels, locations, sections and generic metadata. Six targeted profile tests, lint and typecheck passed; the existing connection controls, visibility and authored content are retained.

John's fictional showcase now localizes the profile, example stories, tree, calendar, message and protected-demo controls, browser validation and sharing metadata. Nine targeted tests, lint and typecheck passed; sample code and links remain unchanged.

The Cannot Open Until owner-detail page now localizes owner controls, schedule and recipient management, content editing, media validation and upload failures, confirmations, action responses, accessibility labels and private sharing metadata. Seven focused tests passed, including isolated PGlite actions; targeted lint and typecheck passed. Authored content, recipient authorization, release rules and stored data are unchanged. External blob uploads were not invoked; expected upload responses and local validation errors are tested.

The Honored Lives list, creation form and detail now localize navigation, status, editing, read-only states, browser and server validation, photo and crop failures, save outcomes and private sharing metadata. Focused tests and an isolated PGlite creation/access/editing test passed, as did targeted lint and typecheck. Authored content, attribution and access remain unchanged.

My Legacy now localizes the dashboard, reminders, recent activity and date formatting, welcome, successor, visited profiles and clear-failure presentation, plus sharing metadata. Eighteen focused tests including isolated PGlite acknowledgement passed; targeted lint and typecheck passed. Authored content and eligibility rules remain unchanged.

The final inventory classifies all 56 routes Complete; no routes remain Partial or Not Localized. Legacy Tree was the final route closed in this pass.

Family Calendar now localizes the page, navigation, dates, source labels, generated milestone labels, event and reminder dialogs, native validation, action responses, and sharing metadata. Targeted calendar tests passed, including authored-title preservation and Spanish date labels; targeted lint and typecheck passed. Stored data, calendar ownership, event/reminder behavior, and authored titles are unchanged.

Legacy Tree now localizes the page and sharing metadata, tree labels, family wizard, dates, milestones, validation, action feedback, confirmations and accessibility text. Generated PDF headings, relationship labels, dates, footer and API failure responses are localized. Authored relationships, notes, titles and stored values are unchanged. The focused Legacy Tree/PDF and dependent Family Calendar run passed 66 of 71 tests; 5 PGlite-dependent integration tests were skipped. Targeted lint and standalone typecheck passed.

Help instructions and referenced labels were compared with the relevant UI and existing route fixtures; destination routes are classified separately. My Profile's successful browser HEIC/HEIF conversion remains untested without a valid fixture; its error mapping, photo crop, save and injected upload failure were tested. The fixture limitation is not a localization blocker. Five PostgreSQL concurrency tests remain a project-wide verification limitation.

Promotional video scheduled for replacement. Current asset excluded from localization readiness assessment by founder directive.

Current verification phase: a loopback-only production build with a synthetic authenticated account and in-memory PGlite fixtures exercised route views, all eight non-calendar Family Feed activity types through mocked responses, feed read failure, editor saves and conflict, Shared Moment and Future Moment Maker archive/restore, delete failure, profile photo crop/save and injected upload failure, settings failures and language persistence. Spanish draft-date ordering, shared-editor and search native validation, membership number formatting and profile crop zoom formatting were corrected without changing stored data or English output. Seventeen routes were promoted during this verification phase; none remain Partial.

## Remaining coverage limitations

No confirmed route-owned localization gap remains in the current inventory. The source-level assessment is not an exhaustive extraction of every conditional state or shared component, and may not identify all remaining English strings. A native-Spanish editorial review and broader conditional-state review remain useful before claiming full Spanish coverage.

Login and signup have localized metadata, browser validation, privacy-dialog text and action-failure responses. Pricing and payment return metadata, pricing descriptive terms and typed billing action errors are localized; payment-status failure states were tested with mocks, not live billing. The Family Feed's missing-actor fallback is localized without translating actual names. Homepage Open Graph/Twitter metadata and local language-save and email-preference failure presentation were verified.

Generated calendar birthday, memorial, passing, expected-birth and anniversary titles follow the viewer's saved language in the shared calendar source. For tree milestones, calendar display localizes only exact application-generated defaults for predefined kinds. Custom and unexpected titles, stored records and manual calendar titles remain unchanged, while Family Feed receives the exact calendar title. This is not a claim that the calendar is fully localized.

This work adds Spanish content-management body copy, archive and restore responses, deletion confirmation and errors, restoration quota errors, search form and result headings, the Shared Moments list and cards, the scrapbook body and accessibility labels, mute/unmute action errors, Shared and Future Moment editing forms and action responses, and Family Feed shout-out and event forms, validation and responses. Eight non-calendar Family Feed activity states were exercised using mocked responses; quota call sites outside content restoration still default to English. User-authored titles, stories, event titles, names, and other content remain unchanged.

## Intentional English

Preserve the product names Never Say Goodbye, Legacy Tree, Connected Lives, Future Moment Makers, Honored Lives, Cannot Open Until, Legacy Forever and More Moments. The audited public pages also retain the existing trademarked Legacy Frame and Family Media names; the scrapbook preserves its existing Moments for Us name. Named appearance themes remain in English to match their names on pricing. The founder approved bilingual text on the emergency root error. User-authored content and names are not automatically translated. Any other retained English needs individual review rather than being assumed intentional.

## Metadata

The root title and description are localized. Route titles and descriptions, including Open Graph and Twitter fields where applicable, have been localized and tested in the audited routes. Sharing and structured metadata have not been comprehensively localized or tested across all 56 routes. Root `html lang` follows the request language; authenticated metadata was also checked in the local synthetic environment.

## Root document language

The root now resolves the account's saved language first, otherwise the guest language cookie and browser request language. Local production responses verified English and Spanish initial HTML, cookie override in both directions and invalid-cookie fallback. Guest switching, navigation and reload were verified in a browser. An isolated database test exercised the real session lookup, save action, resolver and root layout across two sessions with conflicting cookie and browser settings; request APIs were mocked, so live authenticated cross-device browser behavior remains to be verified.

The change has an app-wide rendering tradeoff: resolving the language before `<html>` requires request-time work and opting out of instant static-shell validation. In the successful production build, most previously partially prerendered routes became dynamic; some parameterized entries retained partial-prerender indicators. Authenticated initial HTML now waits for the existing session lookup and activity update. Potential latency and database-failure impact have not been measured. No locale-route redesign was attempted. Fixing the root removes a shared blocker but does not establish complete translation of shared authenticated UI and conditional states.

## Shared error-path audit

The root not-found page, generic route-error boundary and existing membership error boundary now have English and Spanish resources. Local checks verified Spanish 404 content, navigation and noindex, and a route failure's Spanish message, retry, home link and hydrated title. English and Spanish boundary rendering was tested. The membership error was tested in isolation, not in a live authenticated browser.

In a tested route-level `notFound()` case, the localized body retained the inherited site title; streamed not-found and error responses can have HTTP 200. A route error's browser title changes after hydration, while server and sharing metadata may remain those of the original route. Root-layout failure now shows the founder-approved bilingual emergency page: local production simulation verified both language sections, `html lang="en"`, section-specific language declarations, brand-only title, `noindex`, retry and home navigation. The fallback messages were absent from the initial streamed response and depend on hydration. Its standalone client boundary cannot access the failed root's language context or the HttpOnly preference cookie, and an unavailable account lookup cannot supply the account preference. No cookie, privacy, or account behavior was changed. Broader offline, chunk-load, individual action and client-handler failures remain to be audited.

## Email

The inspected Resend account-recovery transport has English and Spanish templates for username reminders and password resets, selected using the recipient account's saved language. No outbound Family Feed or calendar email implementation was identified in the inspected sender code. Other external services and future email implementations have not been audited, so complete email coverage cannot be certified.

## Notifications

Some Family Feed and email-preference messages are localized, including feed event and shout-out dialogs, their responses and the feed read-failure notice. Notification and system-alert states outside the focused route tests were not exhaustively audited. Calendar titles and other user-generated content should remain unchanged.

## Validation and confirmations

Authentication, recovery, Legacy Frame waitlist, email-preference and Shared and Future Moment edit validation have localized resources. Content-management confirmations, errors and restoration quota messages were localized in this pass. Forms, server actions, dialogs and quota call sites outside the route-specific evidence have not been exhaustively checked; no confirmed route-level localization gap remains.

## Validation results and blockers

- Current validation: normal Turbopack production build, targeted lint and standalone typecheck passed after the profile zoom change. This worktree's linked `node_modules` required a temporary common-root override, removed after the build; the previous Turbopack build's compiled CSS included Tailwind utilities. Earlier webpack builds passed but did not apply the Turbopack-only Tailwind loader and are not styled-build evidence.
- Latest Legacy Tree closure validation: 66 of 71 focused Legacy Tree/PDF and dependent Family Calendar tests passed; 5 PGlite-dependent integration tests were skipped and none failed. Targeted ESLint and `npx tsc --noEmit` passed. No production build or full-suite rerun was performed for this closure batch.
- Create Moment closure batch: 12 focused tests passed across the four routes, shared editor, media handling and metadata; one additional quota-language test passed. Targeted lint and standalone typecheck passed. No build or full-suite rerun was performed.
- Help and profile reassessment: 141 targeted tests passed with PGlite, followed by 65 focused tests after the zoom change; existing fixtures cover the linked tree wizard, print dialog, Connected Lives, dashboard and profile states.
- Latest full local suite: 356 passed, 0 failed, 5 skipped (isolated PostgreSQL concurrency). Two subsequent focused assertions were also run successfully.
- Latest focused membership, billing and scrapbook run: 24 passed; profile run: 10 passed. Real HEIC/HEIF conversion and isolated PostgreSQL concurrency remain unverified. No live billing, deployment or push was performed.
- Historical entries below describe results and route statuses at the time of each batch; the inventory above supersedes their older counts and outstanding-work statements.
- Shared and Future Moment editor and archive targeted tests: 19 passed. Shared Moment detail and personal notification targeted tests: 20 passed.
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
- Root-language batch: production build, lint and typecheck passed; targeted language/navigation tests passed.
- Latest public-route batch: 77 targeted tests passed with isolated PGlite; production build, typecheck and targeted lint passed. A local Spanish browser check verified Legacy Frame's empty and malformed email validation and correction without submitting a waitlist entry.
- Recovery-request batch: 17 targeted tests passed with isolated PGlite; production build, typecheck and targeted lint passed. Local Spanish browser checks verified empty and malformed email validation and correction on both recovery-request pages without submitting a request.
- Reset-password batch: 15 recovery tests passed, including localized database failures and Spanish success while preserving token/session protections; production build, typecheck and targeted lint passed. A local Spanish browser check verified validation and correction for both fields and fragment removal with a fake token; no reset was submitted.
- Fictional example batch: 71 targeted tests passed, 2 unrelated PGlite calendar tests skipped; production build, typecheck and targeted lint passed. Linked example routes retain separate audit statuses.
- Latest full local test run: 326 passed, 5 skipped, 0 failed; full lint and typecheck passed. Five concurrency tests require an isolated PostgreSQL server and the PostgreSQL test driver; these are not available in the current environment. They cover Cannot Open Until, membership and successor concurrency. PGlite was used for the other database-backed tests, not as a substitute for concurrency testing.
- Initial shared calendar-title batch: 32 targeted tests passed with isolated PGlite; targeted lint and typecheck passed. A later batch localized calendar display of exact predefined milestone labels while retaining the stored records.
- Shared error-path batch: production build, full lint and typecheck passed; 80 targeted tests passed with isolated PGlite. The prior full suite had 329 passed, 5 skipped, 0 failed. Local browser checks verified not-found and route-error presentation; the root failure was reproduced with a synthetic local session and unavailable database.
- Bilingual root error batch: 49 focused tests, full lint, typecheck and production build passed. The full suite passed 330 tests, with 5 skipped isolated-PostgreSQL concurrency tests and 0 failures. A local production root-failure simulation verified both hydrated language sections, document and section language declarations, title, noindex, retry and home navigation; the initial streamed response did not contain the fallback messages.
- Latest audit-only batch: 93 targeted tests passed, including isolated PGlite preference, language and calendar tests. Local Spanish guest browser checks covered login and signup native validation, the signup privacy dialog, and pricing text and metadata; no forms or purchases were submitted. Authenticated browser failure states were not simulated.
- Family Feed fallback batch: 31 targeted tests passed with isolated PGlite and typecheck passed. Missing actor and literal `Someone` name cases, authorization and read behavior were checked; routes remain conservatively classified.
- Authentication batch: 72 targeted tests passed with isolated PGlite, followed by 55 focused tests after the final form-copy change. Typecheck, targeted lint and production build passed before that copy change. Local Spanish browser checks verified metadata, native validation and correction, privacy-dialog text and unavailable-database action errors using synthetic inputs.
- Billing batch: 60 targeted tests, typecheck, targeted lint and production build passed. Local Spanish guest browser verified pricing text and search/share metadata with checkout disabled; the guest status API returned Spanish. Enabled checkout and cancellation action responses were tested with mocks; no payment, subscription or production configuration was changed.
- Final validation for this batch: full lint and typecheck passed; 336 tests passed and 5 PostgreSQL concurrency tests were skipped because an isolated PostgreSQL server and driver were not configured. The full suite therefore remains incompletely verified.
- Latest billing-return and shared-feed batch: 43 targeted tests passed with isolated PGlite; targeted lint, typecheck and production build passed. The tests simulate failures and validation; live authenticated browser checks remain outstanding.
- Homepage metadata batch: 58 homepage and billing tests passed; targeted lint and production build including TypeScript passed. Both languages' Open Graph and Twitter metadata were checked in tests.
- Membership metadata batch: 15 membership and content-management tests passed with isolated PGlite; targeted lint, typecheck and production build passed. Authenticated browser verification remains outstanding.
- Sharing metadata batch: 62 homepage and membership tests passed; targeted lint and production build including TypeScript passed. Create Moment, Drafts, Help and What NSG Offers sharing fields were checked in both languages in component tests.
- Help batch: 54 public-page tests and targeted lint passed. Already-localized signup, shared-Moment menu and content-management labels are reflected in Spanish Help; English labels of still-untranslated destination interfaces remain.
- Legacy Controls introduction batch: 56 targeted tests passed with isolated PGlite; targeted lint and production build including TypeScript passed. The start-page explanation, save notice, introductory content and sharing metadata are localized; remaining controls and server validation still require work. Spanish Help matches the new start-page heading. Authenticated browser and failure-path verification remain outstanding.
- Legacy Controls form batch: 56 targeted tests passed with isolated PGlite; targeted lint and production build including TypeScript passed. Discoverability, public-access, contributor and preview text and the save label are localized; Help matches the new visibility labels. Existing option values, defaults and persistence were retained. Server validation remains English and authenticated failure paths remain unverified. No routes promoted; Partial 17, Not localized 30.
- Legacy Controls validation batch: 56 targeted tests passed with isolated PGlite; targeted lint and production build including TypeScript passed. The validation exception follows the rendered form's language, while missing language retains the previous English response and validation still precedes authentication. Production exception presentation and authenticated browser behavior remain unverified. No routes promoted; Partial 17, Not localized 30.
- My Profile shell batch: 12 profile and visibility tests passed with isolated PGlite; targeted lint and production build including TypeScript passed. Page copy, account-status labels and sharing metadata are localized. Profile editor, appearance, local-time controls and their responses remain English, and authenticated browser paths remain unverified. No routes promoted; Partial 17, Not localized 30.
- Latest full local validation: production build, full lint and typecheck passed; 341 tests passed and 5 PostgreSQL concurrency tests were skipped because an isolated PostgreSQL server and driver were not configured. This does not establish full-suite or localization completion.
- Local-time batch: 12 targeted tests passed and one unrelated language-persistence test was skipped because its PGlite variable was not configured; targeted lint and typecheck passed. Shared automatic and profile local-time prompts and server errors are localized without changing scheduling behavior. Profile editor and appearance remain English. Partial 17; Not localized 30.
- Appearance batch: 20 targeted tests passed and one unrelated account-status migration test was skipped because its PGlite variable was not configured; targeted lint and typecheck passed. Labels, validation and action responses are localized; named themes remain in English to match pricing, and theme identifiers, membership enforcement and grandfathered access remain unchanged. The profile editor and photo editing remained English at that point. Partial 17; Not localized 30.
- Profile editor batch: 76 targeted tests passed; targeted lint and typecheck passed. The profile editor, photo dialog, validation, action responses and Help labels are localized. Live authenticated photo-processing and upload paths remain unverified; My Profile remains Partial. Partial 17; Not localized 30.
- Help follow-up: references to localized profile and membership controls match their Spanish labels. Other English labels identify controls on still-English destination interfaces and remain documented gaps.
- Help-linked Connected Lives batch: 93 targeted tests passed with isolated PGlite; targeted lint and typecheck passed. The search link, pending-request heading, connection button states and request responses follow the account language, and Help uses their Spanish labels. Other destination content remains English; no routes were promoted. Partial 17; Not localized 30.
- Help-linked Legacy Tree batch: 90 targeted tests passed with isolated PGlite; targeted lint and typecheck passed. Selected creation and addition controls, the review heading and print dialog match Spanish Help. The remaining tree interface, wizard and generated PDF are not fully localized; no routes were promoted. Partial 17; Not localized 30.
- Help-linked profile and Future Moment batch: 80 targeted tests passed with isolated PGlite and targeted lint passed. The public-profile Shared Moments heading and awaiting-claim edit link now match Spanish Help; both destination routes remain Not localized. Partial 17; Not localized 30.
- Help-linked shared-editor batch: 72 targeted tests passed with isolated PGlite; targeted lint and typecheck passed. Media, audience and publish controls match Help, and visibility and family-activity explanations were translated. Other editor copy and errors remain English; no routes were promoted. A later Help test run passed 62 with one PGlite-dependent test skipped. Partial 17; Not localized 30.
- Promotional video scheduled for replacement. Current asset excluded from localization readiness assessment by founder directive.
- Latest full local validation: production build, full lint and typecheck passed; 345 tests passed and 5 PostgreSQL concurrency tests were skipped because an isolated PostgreSQL server and driver were not configured. Afterward, 79 targeted tests passed with 3 theme database tests skipped because their PGlite variable was not configured; targeted lint and typecheck passed following the final error-mapping change. This is not a full-suite pass.
- Help-linked dashboard batch: 111 targeted tests passed with isolated PGlite; targeted lint and typecheck passed. Spanish Help matches newly localized dashboard links for profile, moment creation and activity. The dashboard remains predominantly English and Not localized; no routes were promoted. Partial 17; Not localized 30.
- Live authenticated cross-device preference behavior, every authenticated state, all metadata and complete native-Spanish editorial quality still require verification.
- Complete the remaining translation extraction, conditional-state checks, metadata and accessibility work, then rerun all checks including the five isolated PostgreSQL tests before requesting founder review.

## Completed this session

- Routes completed: `/login`, `/signup` and `/pricing`. `/`, `/billing/return`, `/create-moment`, `/drafts` and `/email-preferences` remain Partial.
- Shared components completed: the Family Feed missing-actor fallback is localized; other authenticated feed states remain under audit.
- Metadata completed: login, signup, pricing and billing return, including Open Graph and Twitter.
- Notifications completed: the Family Feed missing-actor fallback is localized.
- Validation messages completed: login and signup browser-native validation and unexpected server failure responses; billing action responses and cancellation confirmation.
- Remaining: Partial 17; Not localized 30.

## Earlier batch: shared calendar titles and Partial reassessment (superseded)

- Routes completed: none; Complete 9, Partial 17, Not localized 30.
- Partial blockers: 14 Localization Gap (stored English milestone titles), 2 Verification Required, 1 External Asset Dependency. Unexamined states may have additional gaps.
- Shared components and notifications: dynamically generated calendar titles now follow the viewer's saved language in the common source while Family Feed and Family Calendar show identical titles. Stored milestone and manual event titles, notification counts and read behavior remain unchanged.
- Metadata and validation messages: no changes in this batch.
- Validation: 32 targeted tests passed with isolated PGlite, plus the stored-milestone preservation case. Production build, full lint, standalone typecheck and `git diff --check` passed after this batch; the full local suite passed 349, failed 0 and skipped 5 isolated-PostgreSQL concurrency tests.
- At that time, stored generated labels were treated as a blocker. The subsequent milestone conversion batch resolved their calendar display without changing stored data or user-entered titles.

## Latest batch: predefined milestone labels

- Routes completed: none; Complete 9, Partial 17, Not localized 30. All 14 affected routes were reassessed and moved from Localization Gap to Verification Required, not Complete.
- Shared components and notifications: exact predefined tree-milestone defaults now localize in the shared calendar conversion. Custom and unexpected titles, stored records, names, notification counts and read behavior remain unchanged; Calendar and Family Feed receive the same title.
- Metadata and validation messages: no changes in this batch.
- Targeted validation: 37 calendar, activity and archive tests passed with isolated PGlite; targeted lint and typecheck passed. Both viewer languages, all four predefined labels, custom and unexpected titles, unchanged storage and Calendar/Feed equality are covered.
- Full validation after this batch: production build, full lint, standalone typecheck and `git diff --check` passed; 350 tests passed, 0 failed and 5 PostgreSQL concurrency tests were skipped. Event-dialog and feed-update title consistency were also tested.
- At that time, Partial Localization Gap was 0, Verification Required 16, External Asset Dependency 1; Not localized 30. The founder subsequently excluded the current promotional video from readiness assessment.

## Latest batch: homepage sharing metadata

- Routes completed: none; homepage remains Partial pending language-save failure verification.
- Shared components, notifications and validation: no changes in this batch.
- Metadata: localized homepage Open Graph and Twitter titles and descriptions.
- Remaining: Partial 17; Not localized 30.

## Latest batch: membership localization and blocker classification

- Routes completed: none; membership and content management remain Partial pending authenticated shared-state verification.
- Localization gaps fixed: membership and content-management title, description, Open Graph and Twitter metadata; Spanish audio-usage label.
- Verification limitations: authenticated browser and generated metadata checks remain outstanding. Isolated PostgreSQL concurrency tests are a separate project-wide test limitation.
- Notifications and validation: no changes in this batch.
- Remaining: Partial 17; Not localized 30.

## Latest batch: partial-route sharing metadata

- Routes completed: none. Create Moment and Drafts have no confirmed route-owned gap in the audited scope but still need shared authenticated-state verification; Help and What NSG Offers retain confirmed content gaps.
- Localization gaps fixed: Open Graph and Twitter titles and descriptions for Create Moment, Drafts, Help and What NSG Offers.
- Verification limitations: authenticated browser and runtime metadata checks remain outstanding.
- Shared components, notifications and validation: no changes in this batch.
- Remaining: Partial 17; Not localized 30.

## Latest batch: Help content

- Routes completed: none; Help remains Partial with confirmed English labels and descriptive terms.
- Localization gaps fixed: translated descriptive shared-Moment and media copy and aligned instructions with already-localized signup and shared-Moment controls.
- Verification limitation: check Help against remaining destination interfaces as they are translated.
- Metadata, notifications and validation: no changes in this batch.
- Remaining: Partial 17; Not localized 30.

## Latest batch: billing return and shared authenticated dependencies

- Routes completed: none. Billing return and email preferences remain Partial pending shared-feed and authenticated browser verification.
- Shared components: Family Feed shout-out and event-update required-field browser validation is localized and clears on correction.
- Metadata completed: none in this batch; billing-return metadata was already localized.
- Notifications: reviewed Family Feed presentation; calendar titles remain unchanged as required. Other authenticated conditional states still need browser verification.
- Validation and errors: localized billing service-failure presentation now differs from account-error guidance. Email-preference malformed-save and database-failure tests pass, but browser presentation remains unverified.
- Remaining: Partial 17; Not localized 30.
