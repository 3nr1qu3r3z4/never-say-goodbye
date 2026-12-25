# Sr. Moment Tech: Lesson 1

The bilingual lesson content, requirements, troubleshooting, links, and phrase
matching live in [moment-tech-academy.ts](./lib/moment-tech-academy.ts).
Representative English and Spanish questions are in
[sr-moment-tech.test.mjs](./tests/sr-moment-tech.test.mjs).

## Verified workflows

| Topic | Source of behavior |
| --- | --- |
| Registration and sign-in | [Signup form](./app/signup/signup-form.tsx), [login form](./app/login/login-form.tsx), [account actions](./app/actions/auth.ts) |
| Sign-out and member navigation | [Site navigation](./app/site-navigation.tsx) |
| Password recovery | [Recovery form](./app/account-recovery/recovery-form.tsx), [recovery actions](./app/actions/account-recovery.ts) |
| Dashboard and finding Moments | [My Legacy](./app/dashboard/page.tsx), [Personal Moments](./app/personal-moments/page.tsx), [drafts](./app/drafts/page.tsx) |
| Profile setup and editing | [My Profile](./app/my-profile/page.tsx), [profile editor](./app/my-profile/profile-editor.tsx), [profile setup](./app/my-profile/setup/profile-setup-form.tsx) |
| Language | [Navigation language selector](./app/language-navigation.tsx), [profile language settings](./app/language-settings.tsx) |
| Personal Moment creation | [Moment selection](./app/create-moment/page.tsx), [Personal Moment page](./app/create-moment/personal/page.tsx), [editor](./app/create-moment/moment-editor.tsx) |
| Membership and Legacy Forever | [Membership page](./app/my-profile/membership/page.tsx), [entitlements](./lib/entitlements.ts) |
| Account and email settings | [My Profile](./app/my-profile/page.tsx), [email preferences](./app/email-preferences/page.tsx) |

Registration currently creates a session without a separate signup email
verification step. The optional account-email change flow is distinct and can
require confirmation. Registration and sign-in pages redirect signed-in
members; SMT therefore explains that those workflows begin after signing out
rather than presenting a misleading link. Sign-out is a navigation button,
not a link that SMT can invoke.

SMT is available only to signed-in members when enabled. General lessons do
not require Cannot Open Until access; the existing video lesson retains its
access check. Personal Moment sending and media remain independently gated.
Context matching uses only the current route and does not read member content
or transmit questions to an external service. SMT provides instructions and
navigation only; members perform their own actions.
