# Never Say Goodbye

Never Say Goodbye is a Moment Maker platform for preserving stories, moments,
and family connections.

Demo seeding requires `NODE_ENV=development`, `SEED_DEMO_DATA=1`, a development
`DATABASE_URL`, and a unique `DEMO_SEED_PASSWORD` of 8 to 128 characters.
Remote databases also require `DEMO_SEED_ALLOW_REMOTE=1`. Do not reuse a real
account password or use this script against production. Existing demo accounts
are not updated; rotate their passwords or remove them separately.

## Sr. Moment Tech development guide

Set `SR_MOMENT_TECH_ENABLED=true` in a local or isolated Preview environment
to show the signed-in guide. It is disabled by default and is not rendered in
Vercel Production. The initial Cannot Open Until guide uses locally matched
questions and does not use an AI provider, read member content, or transmit
questions. Video delivery guidance is shown only when the existing Cannot Open
Until entitlement is enabled. A future AI integration requires a separate
provider, privacy, and cost decision.

## Removing a Connected Life

Apply `055_remove_connected_life.sql` before deploying this feature. Either
participant can remove an accepted connection under Edit relationship. Existing
accounts, memories, trees and memorials remain intact. Delivered Personal
Moments remain accessible to their recipients, and directed Cannot Open Until
assignments remain intact. Shared Moments continue to follow their existing
audience and relationship permissions. Connection tags are removed; relationship
milestones remain stored but are no longer shown as connected-calendar events.
Rehearse the migration and removal with synthetic accounts in Preview, and
verify the target and a backup before applying it to production. Apply the
migration before the application so that the removal function is available.

## Connected Lives invitation history

Apply `062_connected_lives_invitation_history.sql` before deploying invitation
history controls. Grid/List changes only the presentation. Clear all hides the
current inviter's accepted, declined, and cancelled invitations across devices.
It retains invitation records, send history, and existing connections. Pending,
signed-up, and expired invitations remain visible and unchanged. Validate on the
isolated Preview database before any separately approved Production rollout.

## Honored Lives management

Apply migrations through `054_independent_honored_lives.sql` and the reviewed
`085_honored_life_explicit_grants.sql` before deploying
this version. The migration preserves existing memorial IDs and detaches
memorial details automatically if their placeholder or tree is removed.
Memorial identity and biographical details are owned by the memorial and do
not change when a tree entry is edited separately. Memorial edits update the
linked tree details only when those details have not diverged.
Detached memorials remain in their creator's dashboard and can be edited.
Reattaching a detached memorial to a tree is a future enhancement and is not
required for the first release.
Honored Lives lists records contributed by the signed-in user even if they no
longer belong to the associated tree. Tree members can also view each record.
The contributor can grant a named member view-only or memorial-content editing
rights, and can revoke them while the contributor's account exists. These grants
do not confer ownership, family notes, tree management, or permission to grant
rights. A grant is never inferred from a relationship or tree membership.
When the contributor is deleted, active grants and creator attribution survive
and the memorial is detached from the tree; revoked grant records retain their
status and original memorial identifier. Grant records retain the original
grantor and recipient account identifiers and display-name snapshots after
account deletion for this rights history. Tree entries created in another
person's tree remain there without a creator account when their creator is
deleted. A contributor who no longer belongs to the tree can still manage the
memorial and its visibility, but cannot view or
change its tree position, family notes, or other tree members. Tree notes are
preserved when a placeholder is removed, but remain private unless the
memorial contributor also created the placeholder. Older records with unknown
contributors remain viewable but cannot be attributed or edited through this
page. Photos are cropped into the existing record. Hiding an Honored Life from
the tree does not remove its memories; first reposition anyone whose tree
placement depends on that person. The existing tree does not yet provide a
repositioning editor for every kind of entry, so some dependent relationships
must remain visible until such an editor is available.

For Preview, use a dedicated test database and synthetic accounts. Verify the
database target and apply migrations 053 and 054 in order after the earlier
migrations; confirm both versions appear in `schema_migrations`. Do not apply
them to production before release approval. Migration 054 changes the
memorial key and deletion behavior, so take and verify an appropriate backup
before any production migration; do not roll it back by dropping the new
columns, which could discard detached memorials.

Founder Preview review should cover creating and reopening a memorial, editing
its biography and photo crop, and tree visibility and positioning safeguards.
With synthetic accounts, also verify creator access after losing tree
membership, denial to unrelated users, and preservation and editing after a
test placeholder or tree is removed. Confirm detached memorials remain in the
creator's dashboard. Reattachment is not part of this release.

## Recent Activity acknowledgments

Apply `051_recent_activity_acknowledgments.sql` before deploying the Recent
Activity changes; the dashboard requires its table. Clear All acknowledges only the
items shown to the signed-in viewer, without deleting their source records or
changing Family Feed notifications. Older unacknowledged items and new activity
can still appear. Accepted connections use their acceptance time when available.

## Personal Moments: staged recipient delivery

Personal Moment sending is disabled by default; existing drafts may still be
saved, but new unassigned Personal Moments cannot be published. Apply migrations
through `052_personal_moment_relationship_binding` before deploying this application:
the Family Feed query depends on the new database function even while sending is
disabled. Migrations 049 and 050 are compatibility markers; migration 052 installs
media support and relationship binding atomically. After
deployment, set `PERSONAL_MOMENT_PREVIEW_USER_IDS` to a
comma-separated list of approved sender account IDs for founder testing.
`PERSONAL_MOMENT_SENDING_ENABLED=true` enables sending for all accounts; do not
enable it until rollout is approved. Recipients can view delivered Moments
without being on the sender allowlist, including if sending is later disabled.

Migration `087_personal_moment_access_reconciliation` is a guarded, local
forward repair for the reviewed obsolete access function. It requires 084,
rejects remaining 084-eligible recipient-owned legacy records and unexpected
function definitions or execution privileges, and installs the canonical 055
function without replaying historical migrations. A marker alone is not proof
that reconciliation succeeded. Before any separately approved deployment,
recheck the target, migration identity, function metadata and legacy data;
capture the definition and review recovery and locking. Do not automatically
restore the obsolete function after a committed repair. The canonical 055
function does not filter inactive senders; review its interaction with account
deactivation and deletion before deployment, including newly supported media.

Migration 084 converts eligible legacy records into retained deliveries; those
deliveries are visible only when `ACCOUNT_REMOVAL_RETENTION_ENABLED=true`.
Verify the rollout and recipient impact before applying 084 or 087; 087 does
not enable the flag or grant ownership.

Migration `088_time_capsule_validator_reconciliation` separately restores the
reviewed 033 validator, guarding its source and execution properties, assignment
triggers and 068 retention safeguards. It maps only unambiguous, unreleased
legacy current-recipient assignments using the original 033 mapping. Released
or self-owned legacy assignments, inconsistent retained deliveries and other
incompatible records abort the entire migration for individual review; no
triggers are disabled and no ownership or retention flags are changed. Its
number and target inventory must be independently rechecked before any
separately approved deployment. The marker alone does not prove correctness.

**PRODUCTION VERIFIED**: As of November 29, 2026, Phase 1 is deployed with
sending limited to the founder account. The founder accepted the Connected Lives
recipient workflow, including production delivery, recipient access and reopening,
Family Feed activity and unread behavior, and unrelated-user denial. Broader
sender enablement remains a separate rollout decision. Relationship revocation
was tested in Preview and automated tests, but has not been reported as verified
in production. Phase 2 media is not included in that production acceptance.

Each new delivery has one recipient: an accepted Connected Life or a registered
account sharing a Legacy Tree with the sender. Eligibility is checked again
when sending, viewing, counting activity, and marking it read. For deliveries
made after migration 052, access is tied to the specific connection or tree
selected at delivery. Another connection or tree does not restore access; restoring
the recorded connection or membership of the recorded tree does. Removing a
connection through Connected Lives preserves access to its already-delivered
Personal Moments. When multiple eligible relationships of the selected type
exist, the server selects the first
by ID. Existing deliveries retain the Phase 1 relationship-type rule because their
specific relationship was not recorded. The sender retains access to their own
delivered Moment. Recipient Family Feed activity contains no title or story, and
opening the Moment clears only that activity.

The sender chooses a person from one combined list. A saved draft retains its
chosen relationship type while it remains eligible; new selections prefer an
accepted connection when both relationship types exist.

Production Phase 1 sends written content only. Phase 2 media sending is disabled
by default and requires `PERSONAL_MOMENT_MEDIA_ENABLED=true` as well as sender
eligibility through the existing Personal Moment sending controls. Enable it
only in an approved preview first. Disabling the media flag prevents new media
delivery but does not hide previously delivered media from authorized viewers.
Photos use the existing optimized image preparation (up to 20 MiB input, 640 KiB
after preparation); audio accepts MP3, M4A, or WAV and video accepts MP4, MOV, or
M4V, each up to 100 MiB. Playback depends on browser codec support. Media is
served through authenticated, private, no-store routes that recheck access.

Existing unassigned Moments are not backfilled; existing drafts with media, access codes, or placeholders are not
silently converted. When media sending is disabled, saved media remains in the
draft and must be explicitly removed to send. Protected drafts remain saved but
cannot be sent. Future Moment Makers,
Family Placeholder claims and access-code verification remain
out of scope. `/personal-moments` lists delivered Moments, not legacy unassigned
ones. Personal Moments rely on signed-in recipient authorization; the creator
does not offer a new access-code option. Previously protected drafts remain protected.
The My Legacy snapshot and “View Personal Moments” link lead to the private
list, so recipients can reopen accessible Moments after their activity is read.

To validate in a safe preview environment, use two test accounts with an
accepted connection or shared tree. Allowlist the sender, create and send a
written Personal Moment, then sign in as the recipient. Verify its Family Feed
badge and Moments in the Making link, open it, and confirm the badge clears.
Confirm an unrelated account cannot view it. For each relationship type, remove
the recorded relationship while another type remains, and confirm recipient access
and unread activity disappear. Restore the recorded relationship and verify access
returns. Also verify a different connection or tree cannot restore a new delivery.
No production data or flags should be changed without approval.
For Phase 2, test photo-only, audio-only, video-only, and combined deliveries;
save and reopen drafts, play media as both sender and recipient, verify byte-range
playback and unread clearing, and confirm unrelated and signed-out viewers are
denied. Verify media and activity follow the same access rule, including
revocation, restoration and archived Moments.

## Moments for Us: isolated preview

The discovery page and its default post-login redirect are disabled unless
`MOMENTS_FOR_US_ENABLED=true`. Apply migrations through `048_honored_life_contributor`
to the isolated test database before deploying this version. For Preview, scope the flag, database
connection, and a private Blob store token to the feature branch; do not use
production storage or change production flags. The existing Personal Moment
acceptance Preview remains separate.

Legacy Controls lets each user choose Moments for Us, My Legacy, or Family Tree
as their start page. New and existing accounts default to Moments for Us. When
that page is disabled, its selection temporarily opens My Legacy instead; the
saved choice is preserved. These preferences do not change access permissions.

On Vercel, a globally configured `BLOB_STORE_ID` enables OIDC and takes precedence
over the branch token for server-side Blob operations. For an unconnected
Preview store, override `BLOB_STORE_ID` with whitespace on this branch so the
Blob SDK falls back to its branch-scoped read-write token. Verify that both
uploads and server-side reads use the isolated store after redeploying.

The page shows authorized, non-private Shared Moments from the viewer and
currently connected or shared-tree authors, alongside Honored Life stories and
photos visible to members of their tree. Shared Moment audio plays through the
existing authorized media endpoint. The page reads original records; no content
or media is copied. Placeholder, research, administrative, and tree-management
notes are not scrapbook memories. The page refreshes periodically while visible and on focus.
Existing audience and profile settings still apply. Members can hide a person's
content from Moments for Us for one day, one week, one calendar month, or
indefinitely, and can restore it from Muted people. Muting does not change
relationships, ownership, or access outside the feed. New Honored Lives record
their actual contributor; older entries with unknown contributors are labeled
Honored Lives. Content management remains at the original source.

Sort By offers newest or oldest shared first, Date Taken, and Date Uploaded.
Date sorts show the newest known date first and unknown dates last; ties retain
newest-shared order. Date Taken is optional for newly created Shared Moments.
Date Uploaded uses the latest recorded photo or video upload time; audio-only
and historical media without recorded upload times have an unknown date.
Unknown dates are never inferred from the publication date.

## Membership plans

The public `/pricing` page presents the approved Free Legacy, Legacy Plus,
Family Legacy, and Legacy Forever plans. Their prices, advertised limits, and
feature availability are defined in `lib/membership-plans.ts`. Paid purchases
use Stripe-hosted Checkout. Existing grandfathered beta access is preserved;
plan quota and theme enforcement remain disabled by default, and existing
per-file upload limits still apply.

The footer links to pricing for guests and signed-in users. Membership & Usage
links eligible members to pricing with an upgrade action and provides a neutral
pricing link for protected or unreviewed accounts. Purchase prompts remain
suppressed for protected and unreviewed accounts.

The pricing, membership usage, and quota checks use the same approved photo,
story, audio, video, and Future Moment Maker policy limits. Quota enforcement
remains controlled by its rollout flag; grandfathered, unreviewed, and legacy
tier accounts retain their existing exemptions.

More Moments™ is permanent video capacity: Free Legacy may add 10 videos for
$2.99 and Legacy Plus may add 25 for $4.99. Family Legacy and Legacy Forever
cannot purchase the add-on. Verified purchases increase the account's video
allowance and remain available if a monthly membership ends. When quota
enforcement is enabled, video uploads count purchased capacity in the same
transactional publication check; drafts remain unaffected.

The preview catalog defines plan allowances used by `lib/entitlements.ts`, which provides
server-only usage reports. Counts cover active published owned Moments,
attached audio and video, and non-archived owned Future Moment Makers. Drafts do
not count. Video usage is reported as a total. Reports are snapshots; enforcement
checks run within the write transaction when enabled. Reports
are internal server functions; callers must authorize access before exposing
another account's information.

Migration 027 adds a beta access review table but does not populate it or
change anyone's access. An absent review means unreviewed, not ineligible.
Grandfathered accounts retain beta quota and theme access without receiving
future paid-only features automatically. The founder-approved account list must
be reviewed before any restrictions are considered. Legacy `tier-2` and
`tier-3` memberships require explicit review rather than an assumed mapping.
Future Moment Maker creation and restoration use an owner-locked quota check;
non-archived owned records, including claimed records, count toward the limit.
The current signup flow creates Legacy Forever accounts after email verification.
Reminder notifications are not yet implemented.

### Membership enforcement alignment

The following table describes the approved policy used by staged enforcement.
Checks are disabled by default.
All plans include one account profile, Legacy Tree, tree PDF export, Connected
Lives, Family Calendar, and family sharing.
Family-only sharing is the intended policy for new Shared Moments on every
plan; the existing audience choices remain available during beta.

| Feature | Free Legacy | Legacy Plus | Family Legacy | Legacy Forever |
| --- | --- | --- | --- | --- |
| Themes | Classic | Classic, Evergreen, Ocean | Plus, Sunset, Lavender, Cottage | Family |
| Videos | 5 family-shared | 50 | 250 | 1,000 |
| Photos | 25 | 500 | 2,500 | 10,000 |
| Stories | 10 | 500 | 2,500 | 10,000 |
| Audio Moments | 5 | 50 | 250 | 1,000 |
| Future Moment Makers | 3 | 10 | 25 | Unlimited |
| Cannot Open Until Moments | 2 | 25 | 25 | 25 |
| Successor Assignment | Not included | Not included | Not included | Included; one transfer |

Status key: ✅ enforced and verified; ⚠️ staged and verified or access-restricted;
❌ missing.
These statuses describe current behavior, not a future rollout. The staged
checks are not active by default.

| Feature | Free | Plus | Family | Forever |
| --- | --- | --- | --- | --- |
| One account profile | ✅ | ✅ | ✅ | ✅ |
| Legacy Tree | ✅ | ✅ | ✅ | ✅ |
| Printable tree PDF export | ✅ | ✅ | ✅ | ✅ |
| Connected Lives | ✅ | ✅ | ✅ | ✅ |
| Family Calendar | ✅ | ✅ | ✅ | ✅ |
| Future Moment Makers | ⚠️ 3 | ⚠️ 10 | ⚠️ 25 | ✅ Unlimited |
| Family-only Shared Moment audience | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| Themes | ⚠️ Classic | ⚠️ 3 themes | ⚠️ 6 themes | ⚠️ 6 themes |
| Photos | ⚠️ 25 | ⚠️ 500 | ⚠️ 2,500 | ⚠️ 10,000 |
| Stories | ⚠️ 10 | ⚠️ 500 | ⚠️ 2,500 | ⚠️ 10,000 |
| Audio Moments | ⚠️ 5 | ⚠️ 50 | ⚠️ 250 | ⚠️ 1,000 |
| Videos | ⚠️ 5 | ⚠️ 50 | ⚠️ 250 | ⚠️ 1,000 |
| Cannot Open Until | ⚠️ 2 | ⚠️ 25 | ⚠️ 25 | ⚠️ 25 |
| Successor Assignment | ✅ Excluded | ✅ Excluded | ✅ Excluded | ⚠️ Lifetime ownership required; one transfer |

Paid plans are not available for signup. Unlimited means no plan-based quota,
not unlimited file sizes. Existing authorization and per-file constraints apply.

Current enforcement status:

- Account profiles, tree access, tree PDF export, Connected Lives, Family
  Calendar, and Future Moment Makers are available; existing relationship and
  ownership checks still apply.
- Family-only Shared Moment publication and photo, story, audio, video, and
  Cannot Open Until quotas are staged behind
  `MEMBERSHIP_AUDIENCE_ENFORCEMENT_ENABLED=true` and
  `MEMBERSHIP_QUOTA_ENFORCEMENT_ENABLED=true` respectively. Apply migrations
  038, 039, 058, and 059 before testing. Both flags default to disabled. Quota checks
  serialize each owner's publication, restoration, and Cannot Open Until
  content edits; Future Moment Maker creation and restoration also serialize
  on the owner. Drafts and uploads remain unrestricted. Existing content is
  not hidden. Family-only validation applies to new Shared Moments, not
  previously published or restored content.
- Theme selection follows plan access for standard accounts. Grandfathered,
  historical unreviewed, legacy tier, and theme-grandfathered accounts retain
  their protected theme access. Verified signups currently receive Legacy
  Forever and a grandfathered review. Quota and audience enforcement still use their respective
  flags. Cannot Open Until additionally requires its existing account allowlist.
- Legacy Forever successor assignment requires a Lifetime ownership record.
  The founder-only manual workflow and atomic grant are staged behind
  `MEMBERSHIP_LIFETIME_PROVISIONING_ENABLED=true`, disabled by default; see
  **Founder Lifetime provisioning** below.
- Family-only sharing applies to Shared Moments, not directed Cannot Open Until
  deliveries. The existing recipient model and access to delivered content
  remain unchanged, including recipients without a family-tree relationship.

Before any rollout or production billing activation:

1. Review grandfathered, unreviewed, and legacy tier accounts before launch;
   never infer or automatically apply a legacy tier mapping. Coordinate all
   plan or review changes with the same owner-row lock used by quota checks.
2. Review the customer experience and operational grant procedure before
   activating any rollout flag; retain the one-transfer rule.
3. Review the resulting matrix and account mappings before enabling enforcement
   or configuring live Stripe credentials.

Membership, successor, and Cannot Open Until concurrency tests have passed on
an isolated PostgreSQL 17 instance. The membership test uses separate sessions
to verify competing quota-bound publications, restoration, content editing,
plan downgrades, and rollback. Run it against a disposable PostgreSQL database
with `MEMBERSHIP_TEST_POSTGRES` set to its connection string and
`MEMBERSHIP_TEST_PG` set to the absolute path of an installed `pg` package:

```powershell
node --test tests\membership-concurrency.test.mjs
```

The test creates and drops its own schema. Do not point it at production.

An account-level grandfathering and legacy-tier report requires authorized
database access. Proposed mappings require individual review and must not be
applied automatically.

Cannot Open Until™ has passed founder and recipient acceptance testing, but
public rollout remains disabled. Leave `CANNOT_OPEN_UNTIL_ENABLED` unset or
false until public launch is approved. Set the server-only
`CANNOT_OPEN_UNTIL_PREVIEW_USER_IDS` to a comma-separated list of exact user IDs
for approved creators, recipients, and claimants. Only signed-in accounts in
this list or the separate server-only `CANNOT_OPEN_UNTIL_EXISTING_USER_IDS`
list can use the recipient-and-release workflow while public rollout is
disabled. The latter is a fixed, comma-separated cohort of existing account
IDs; it does not automatically include new accounts. A selected recipient
cannot see the inbox unless their account is also listed. Moments are real
database records, not a sandbox.

For local Windows PowerShell testing, first configure the test `DATABASE_URL`
and private Blob storage as described below, then start a separate dev server:

```powershell
$env:CANNOT_OPEN_UNTIL_ENABLED = "false"
$env:CANNOT_OPEN_UNTIL_PREVIEW_USER_IDS = "FOUNDER_USER_ID,RECIPIENT_USER_ID"
npm run dev -- --port 3001
```

Replace the example IDs with the actual `users.id` values from the same
database, and do not commit environment files. Sign in as the founder and visit
`http://localhost:3001/cannot-open-until/preview`. The page shows whether
required migration records 030–034 and 044 are installed in the connected database; install any
missing migrations in order before testing. To check migration 033 directly:

```sql
SELECT version FROM schema_migrations WHERE version = '033_time_capsule_recipients';
```

One row means the migration is recorded as installed; no row means it is not
recorded. This check does not verify each database object. Restart the server
after changing its environment. In another browser session, sign in as an
approved recipient to inspect `/cannot-open-until/inbox`; for claims, sign in
before opening the private link and request access, then approve it as owner.

Owner editing, legacy review, and the recipient inbox are available to
approved accounts. Intended recipients may be current Moment Makers,
Future Moment Makers, or eligible Family Placeholders. Future recipients use
private, single-use claim links that expire after seven days and require the
Moment owner's approval. Recipients sign in before requesting a claim; if they
need to sign in or register first, they must reopen the link. Links are created
and shared manually per Moment. Access ends on disconnection or archive.
Apply migration 042 before deploying recipient awareness. New active deliveries
and approved claims create a recipient-only activity without revealing locked
content. Existing deliveries are not backfilled. The Family Feed badge refreshes
every 30 seconds while the page is visible and on focus; opening the
recipient's Moment marks that activity read. Revoked or archived deliveries are
excluded. No assignment email is sent.
Deploy the expanded Family Feed application before applying migration 043.
Until migration 043 is applied, the new sources do not generate or count activity.
Wait for old deployments and open pages to drain before applying it: the older
Connected Lives bulk-read action can clear the new activity types. Migration 043
tracks newly created family shout-outs, family updates, and Shared Moments
for their eligible viewers; existing items are not backfilled. New Connected
Lives requests, acceptances, and declines are included alongside eligible
Cannot Open Until deliveries. Authors do not receive unread counts for their
own posts. The badge and Family Feed exclude items when access is revoked.
Viewing the specific item in its native experience marks it read.
All Family Calendar events occurring today (using the calendar's UTC date) also
appear with their unchanged calendar titles in Family Feed and contribute to its existing
unread count. Events come from the viewer's own Legacy Tree and honor existing
calendar visibility. Viewing an event item marks its notification read; the
event remains visible in the feed for the day. Occurrences are generated on
demand, without a scheduler. Apply migration 056 before deploying this change.
Birthday entry is optional during signup and profile setup. Birthdays are
derived from the account date on the Family Calendar, rather than duplicated
as manual events. Existing sharing preferences remain unchanged. New signup
birthdays are shared with family as month and day only unless the user chooses
to share the year in family date settings. Existing users without a birthday
may dismiss the dashboard reminder for 30 days. Apply migration 057 before
deploying birthday privacy and reminders.
The founder and
recipient verified a production journey with story, photo, audio, video, and
scheduled release. Unauthorized access and additional recipient types still
need production verification before public launch.
Creators can choose a local date and time or a delay of 1 minute to 365 days.
The server starts a delay when the Moment is sent; its pre-send preview is an
estimate. Times skipped or repeated during daylight-saving transitions are
rejected. Before release, owners can reschedule to a specific date and time.
Existing scheduled Moments retain their original opening instants.

The optional `tests/cannot-open-until-concurrency.test.mjs` test uses a disposable
PostgreSQL database, configured with `CANNOT_OPEN_TEST_POSTGRES` and an installed
`pg` module path in `CANNOT_OPEN_TEST_PG` (use a version supporting
`Client.getTransactionStatus`, such as 8.23.1). It exercises both orders of
manual release against edits, reassignment, disconnection, and archive, plus an
edit crossing a scheduled-release boundary. It also checks connection-removal
races with Personal Moment delivery and Cannot Open Until activation and release,
simultaneous removals, and rollback. The media stream in that test uses simulated
storage; it does not verify a deployed Blob service.

## Successor Assignment

Apply migration 035 before deploying. Lifetime ownership must be provisioned
explicitly; do not infer it from legacy tier memberships. Paid signup remains
unavailable. Existing successor designations are preserved but do not start transfers.

Eligible Lifetime owners can choose a searchable member or an accepted connection
and transfer now or after 30, 60, or 90 days of authenticated inactivity. A daily
authenticated `/api/cron/successor-transfers` job processes due assignments; set
`CRON_SECRET` and monitor failures. Other deployments must schedule that endpoint.
Transfers can occur after the threshold when the job next runs. Invalid recipients
are not transferred and need replacement. A successful transfer is permanent:
the owner becomes Free, the successor receives Lifetime, and that membership cannot
be transferred again. A paid successor's stored plan is superseded; this application
does not currently manage external subscription cancellation.

### Founder Lifetime provisioning

The manual workflow does not accept or record payment. After rollout approval,
apply migrations 035, 040, and 041 in order, configure `FOUNDER_USER_IDS` with
authorized founder accounts, and enable `MEMBERSHIP_LIFETIME_PROVISIONING_ENABLED`
for the server. With the flag disabled no grants can be made through the
workflow. Do not enable it or modify production accounts without approval.

An authenticated founder opens **Founder Dashboard → Legacy Forever
Provisioning**, looks up the exact username, verifies the displayed identity,
plan and account status, confirms the manual grant, and submits it. The server
rechecks founder authorization and locks the account before validating the
reviewed username and plan. A changed or missing account requires a new lookup.
The transaction creates the Lifetime ownership record, sets Legacy Forever,
and records the recipient, authorizing founder, previous plan, and timestamp
together. Recent grants appear on the founder page; this is a grant audit, not
payment evidence. A retry does not create another grant. Deleting a recipient
or founder account clears that account's reference from the retained audit row.

Successor eligibility requires both the Legacy Forever plan and a matching
Lifetime ownership record. Previously transferred owners and legacy tiers need
explicit manual review; the workflow will not automatically grant them. A
recipient who already owns a transferred membership cannot transfer it again.
Restrict database credentials: the SQL functions are not authorization
boundaries and must only be called by trusted server-side workflows.

Paid Legacy Forever purchases use the separate Stripe Checkout and signed
webhook flow below. The founder-only manual action is not a payment webhook
and must not be bypassed or treated as proof of purchase.

## Stripe payments

Before enabling production payments, verify that every account covered by the
founder's existing-account directive holds Legacy Forever, a grandfathered
review, and lifetime ownership. Migration 082 performs a one-time reconciliation;
verify its marker and the actual account state rather than relying on the older
ten-account migration 060. Do not repeat the grant as part of a billing rollout.

Apply `db/migrations/058_stripe_billing.sql` after migrations 001–057 and
confirm `058_stripe_billing` appears in `schema_migrations`. The migration
records customers, orders, idempotent webhook events, recurring membership
state, lifetime purchases, and permanent More Moments video capacity.
An isolated Preview database created with an earlier revision of migration 058
must be rebuilt or explicitly upgraded before testing this revision; its existing
migration marker alone does not establish that the payment-verification gate is present.

Configure these server-only variables separately for Preview and Production:

- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `APP_URL` (the exact HTTPS origin for that deployment; local HTTP is allowed
  only for localhost)
- `STRIPE_PRICE_LEGACY_PLUS`
- `STRIPE_PRICE_FAMILY_LEGACY`
- `STRIPE_PRICE_LEGACY_FOREVER`
- `STRIPE_PRICE_MORE_MOMENTS_FREE`
- `STRIPE_PRICE_MORE_MOMENTS_LEGACY_PLUS`

Checkout is disabled unless `STRIPE_CHECKOUT_ENABLED=true`. To stop new
checkouts, set it to `false` and deploy that configuration. Purchase controls
and availability messaging follow the same setting. For visual review only,
`MEMBERSHIP_PURCHASE_UI_PREVIEW=true` shows eligible purchase controls when
`VERCEL_ENV=preview`, labeled as unavailable; it does not enable checkout.
Then verify every
serving deployment rejects checkout. This does not disable webhook processing
or cancellation. It does not expire Checkout sessions already issued by Stripe:
inventory and expire open sessions separately, account for in-flight payments,
and keep the webhook, Stripe credentials, and billing records available for
fulfillment and reconciliation. Test this procedure before production launch.

Create Stripe Prices that match the approved USD amounts and intervals in
`lib/membership-plans.ts`; the server verifies active status, amount, currency,
billing interval, and test/live mode before creating Checkout. Do not use
`NEXT_PUBLIC_` variables for Stripe secrets. Preview must use Stripe test-mode
keys, test Price IDs, and a test webhook signing secret; Production must use
the corresponding live-mode values.

Register `POST /api/stripe/webhook` as a Stripe webhook endpoint for
`checkout.session.completed`, `checkout.session.expired`,
`checkout.session.async_payment_succeeded`, `customer.subscription.created`,
`customer.subscription.updated`, and `customer.subscription.deleted`. Stripe
signatures are verified against the raw request body. Subscription access requires
a paid Checkout session matching the order; subscription status alone cannot
grant access. Duplicate events are idempotent. Monthly membership
cancellation is scheduled at period end, preserving access through that date.
Previously paid, past-due subscriptions keep their current membership until Stripe
reports a terminal cancellation. Existing `tier-2`/`tier-3` accounts and accounts with
transferred Lifetime history are not automatically remapped or granted a new
Lifetime record.

Validate all products with Stripe test accounts in Preview, including repeated
webhook delivery, subscription cancellation, add-on capacity, and existing
grandfathered accounts before configuring live keys.

Family Calendar displays shared family dates and events from the current user's
owned Legacy Tree. Apply migration 037 for append-only Family Updates on individual
event occurrences. Current tree members can read and post updates, including from
Family Feed across their accessible trees; updates do not repeat with yearly events.
Earlier private notes are retained privately and are not published as updates. Reminder
preferences can be saved, but automated notifications are not sent. Support
is available to every family.

Signed-in members can open Membership & Usage from My Profile to see their
current plan, available themes, and published-content usage. Plan allowances
are enforced for eligible accounts when quota enforcement is enabled.
Grandfathered accounts retain their beta access rather than quota warnings.
Migration 027 must be applied before this page can load membership information.

Apply migration 028 before deploying content management. Members can open
Membership & Usage → Manage Content to archive or restore whole Moments and
Future Moment Makers. Archived Moments retain all attached media and do not
count toward usage; restoration is subject to enabled quota checks.
Archiving a Future Moment Maker hides it from tree and calendar views while
retaining relationships, dates, and separately managed Moments. Earlier records
whose status was `archived` restore as `awaiting-claim` because their previous
status was not recorded. Existing Shared Moment deletion remains permanent.

## My Legacy

The signed-in landing page at `/dashboard` brings together the owner's profile,
owned Shared Moments, family activity, accepted connections, and tree links.
Quick Actions include the Legacy Tree and Family Calendar, and the profile card
links to profile settings, including Email Preferences.
Your Moments has Grid/List and a minimal in-section search. Search matches a
literal word or phrase, case-insensitively, in titles, stories, tags, or written
messages across all eligible Shared Moments owned by the signed-in user.
Entering a search switches to a list; clearing it or closing Search restores
all eligible moments. Personal Moments, drafts, archived moments, and
access-code-protected moments remain outside this section. No records are
created, cleared, or duplicated by these controls.
Other Moment types do not yet have viewing pages. Profile editing, appearance,
privacy controls, and the owner profile preview remain on their existing pages.

Search Legacy uses the existing search page. Signed-in users can find visible
profiles, accessible Shared Moments by title, story, tags or written message,
member trees, owned Future Moment Makers and owned drafts by name or title.
Guests can search visible profiles. Results are limited to 30 per category.

## What NSG Offers

The homepage links to `/what-nsg-offers`, which contains the platform's feature
sections, examples, weekly Moment Makers, and promotional video. The page plays
the video at
`public/videos/never-say-goodbye-ad.mp4` with native playback controls. The file
is loaded on playback rather than autoplaying. Replace that public asset when
the video is updated. A caption track or transcript is not currently provided.

## Site appearance

Apply migration 024 before deploying. Signed-in users can choose a curated
site theme under My Profile → Appearance. The preference is stored on the
user account and follows it across devices; guests use Classic NSG. All six
themes are available to grandfathered and unreviewed accounts. Eligible accounts
are subject to plan theme access when theme enforcement is enabled.

## Shared Moments

Signed-in members can view their own Shared Moments and moments addressed to
their accepted Connected Lives or members of a shared Legacy Tree at `/moments`.
Public Shared Moments can be viewed when the author's profile and Shared
Moments visibility settings permit it. Authors can delete their own Shared
Moments from the actions menu; editing published moments is not yet available.
Select a Shared Moment's title or preview on the Shared Moments page or a
visible profile to open it. Cards show photos,
video previews where supported, or a short text excerpt. Photo and video
previews use the same access checks as the Moment itself.
One photo per moment can be selected, optimized, and saved with a draft or
published moment. Photos on Shared Moments use the existing viewing permissions;
Cannot Open Until™ has a separate recipient viewing flow for approved accounts.
For older drafts containing
only a filename, select the original photo again. Older published moments
cannot be edited, so recreate them to include the original photo.
Inputs up to 20 MB are optimized to at most 640 KB. Shared Moments also support
one MP4, MOV, or M4V video up to 100 MiB, uploaded directly to private Blob
storage. Playback uses the same Shared Moment access check and depends on the
browser supporting the video's codec; no transcoding is performed. Older
filename-only video selections must be uploaded again. Shared Moments can also
include one MP3, M4A, or WAV audio file up to 100 MiB, alone or with other
content. Playback depends on browser codec support. Older filename-only audio
selections must be uploaded again; published moments cannot currently be edited.
Cannot Open Until™ supports scheduled opening and Future Moment Maker recipients
behind its disabled-by-default rollout flag. Eligible new deliveries appear as
recipient-only in-app activity; ordinary delivery emails are not sent.

### Inactivity Release Protection

After applying `db/migrations/066_inactivity_release.sql` and
`db/migrations/067_inactivity_creation.sql` to the same database used by the
application, set `INACTIVITY_RELEASE_ENABLED=true` to enable the per-message
controls, verified account email changes, and daily worker. Protection can be
selected and confirmed while creating a Cannot Open Until Moment, and edited
after creation; a saved draft retains its selection. The
worker requires `CRON_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM` (or
`RECOVERY_FROM_EMAIL`), and `APP_URL`. Existing Cannot Open Until access flags
continue to apply. Reminders are attempted at seven and one days before a
deadline; daily scheduling may make an attempt or release late. Failed reminder
delivery does not prevent release. Archived messages and inactive accounts
pause the countdown. Successful logins continue to be recorded when the feature
flag is off, provided the migration remains installed.

### Account local time for Cannot Open Until™

Apply migration 044 before deploying this application version. On first sign-in,
the browser's local time zone is saved to the account; if detection or saving
fails, scheduling is unavailable until it succeeds. Members can update it from
My Profile using their current device. New schedules use the saved account zone,
and each viewer sees opening times in their own account zone. Existing opening
instants do not change when an account zone changes. Dates and times skipped or
repeated during a clock change must be replaced with a nearby time. Account
zone changes made while a scheduling form is open require that form to be
refreshed and reviewed before submission.

### Theme access

Apply migration 077 before deploying this version. It permanently grants all
themes to accounts existing at migration time without changing their beta status
or other membership limits. Later accounts continue to follow the configured
theme-enforcement policy.

### Account deletion

The Delete Account control is in the Danger Zone on Membership & Usage.
Migrations 068 through 074 and 083 through 086 are required before deploying this version.
Migration 085 retains explicit active memorial grants when the contributor is
deleted. A tree entry left behind when a granted memorial is detached cannot be
selected as a Cannot Open Until recipient.

Migration 086 prevents deletion of a tree with other members, even when it has
no Honored Lives. Before deleting their account, the owner can request an
ownership transfer on Legacy Tree™ to a current member. Ownership changes
immediately only if that member explicitly accepts; either party can cancel a
pending request. The transfer records both authenticated confirmations and
account identifiers. It does not transfer private Moments or Honored Life
rights. When a deleted member is needed to preserve tree positioning, an
anonymous tree placeholder retains those references without retaining their
profile or becoming a Cannot Open Until recipient. Explicit memorial grants
remain governed by migration 085. Future Moment Makers in a retained tree keep
their identifiers and existing recipient bindings without assigning their
original owner's private content or account privileges to the new tree owner.
Set
`ACCOUNT_REMOVAL_RETENTION_ENABLED=true` and `ACCOUNT_DELETION_ENABLED=true`
only after the migrations are installed. Keep the retention flag enabled after
the first deletion, including when disabling new deletion requests. Checkout
fencing and cleanup retries continue when new requests are disabled. The deletion worker requires
`CRON_SECRET`, the Stripe credentials, and the Blob token; monitor the daily
`/api/cron/account-deletion` job and provider failures. Non-Vercel deployments
must schedule the endpoint and configure a public `VERCEL_BLOB_CALLBACK_URL`
for upload-completion callbacks. Deletion disables sign-in immediately; external
cleanup and final disposal may be retried after temporary provider failures.

### Video and audio deployment

Apply migrations 021 and 026 before deploying. Connect a **private** Vercel Blob store
and configure `BLOB_READ_WRITE_TOKEN` for each environment: the client upload
token flow requires it. Configure `CRON_SECRET` and verify the daily
`/api/cron/moment-videos` and `/api/cron/moment-audio` jobs succeed. On other
hosts, invoke both endpoints daily with `Authorization: Bearer <CRON_SECRET>`.

Uploaded videos and audio are kept with saved Shared Moment drafts or published moments.
Deleting a moment makes its media inaccessible immediately; physical Blob
deletion occurs on the next successful cleanup job. Unreferenced uploads are
removed after seven days. Monitor and retry failed jobs. Blob storage and
playback incur provider charges.

The Moments in the Making card on My Legacy shows up to five recent Shared
Moments from accepted Connected Lives and members of a shared Legacy Tree,
subject to the same viewing permissions, and Family Shout-Outs from the viewer's trees.
The feed identifies uploaded videos, photos, audio, and written messages within each
moment; it does not include drafts, private moments, or separate messages.

## Family Shout-Outs

Apply migration 022 before deploying. Family Feed™ is available throughout the
signed-in experience, except on public profiles, marketing, and example pages. Members select a Legacy Tree
to read or post shout-outs of up to 300 characters; only current members of that
tree can access them. Shout-outs include their author and timestamp and appear
in Moments in the Making. Family Updates appear here across accessible trees,
independently of the shout-out tree selector. Posting does not send email notifications.
The unread badge currently counts accessible Cannot Open Until™ delivery
activities, not shout-outs or calendar updates.
Add new public, marketing, or example routes to the exclusions in
`app/global-family-feed.tsx`.

## Run locally and deploy

The application uses Neon managed PostgreSQL for persistent data. It does not
create a local data directory or write account data to the app filesystem.

The migration sequence below is for a new, empty database. For an existing
database, check its actual schema and migration history before applying any
migration. In particular, do not apply migration 029 to production.

1. Create a PostgreSQL database with Neon and copy its pooled connection string.
2. Set `DATABASE_URL` in the shell where you will run the migration, or use the
   Neon SQL Editor directly:
   - In PowerShell, set `$env:DATABASE_URL` to the Neon connection string, then
     run the migrations in order:
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/001_initial_schema.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/002_profile_photo.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/003_profile_details.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/004_profile_words.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/005_profile_fields.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/006_legacy_control_visibility.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/007_family_placeholders.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/008_lives_notifications.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/009_connected_lives_relationship_type.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/010_account_recovery.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/011_profile_birthplace.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/012_profile_location_visibility.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/013_weekly_moment_makers.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/014_family_calendar.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/015_connected_lives_directory.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/016_account_status.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/017_profile_visits.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/018_email_preferences.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/019_site_analytics.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/020_honored_lives.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/021_moment_videos.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/022_family_bulletins.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/023_tree_milestones.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/024_site_theme.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/025_tree_family_lines.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/026_moment_audio.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/027_beta_access_reviews.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/028_content_archives.sql`
     then
     `psql $env:DATABASE_URL -v ON_ERROR_STOP=1 -f db/migrations/029_account_successors.sql`.
   - In Bash, export `DATABASE_URL` and run
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/001_initial_schema.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/002_profile_photo.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/003_profile_details.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/004_profile_words.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/005_profile_fields.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/006_legacy_control_visibility.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/007_family_placeholders.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/008_lives_notifications.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/009_connected_lives_relationship_type.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/010_account_recovery.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/011_profile_birthplace.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/012_profile_location_visibility.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/013_weekly_moment_makers.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/014_family_calendar.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/015_connected_lives_directory.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/016_account_status.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/017_profile_visits.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/018_email_preferences.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/019_site_analytics.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/020_honored_lives.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/021_moment_videos.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/022_family_bulletins.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/023_tree_milestones.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/024_site_theme.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/025_tree_family_lines.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/026_moment_audio.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/027_beta_access_reviews.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/028_content_archives.sql`
     then
     `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/migrations/029_account_successors.sql`.
   - In the Neon Console, open the SQL Editor for the intended database. Run
     [`db/migrations/001_initial_schema.sql`](./db/migrations/001_initial_schema.sql)
     first, then run
     [`db/migrations/002_profile_photo.sql`](./db/migrations/002_profile_photo.sql)
     then [`db/migrations/003_profile_details.sql`](./db/migrations/003_profile_details.sql)
     then [`db/migrations/004_profile_words.sql`](./db/migrations/004_profile_words.sql)
     then [`db/migrations/005_profile_fields.sql`](./db/migrations/005_profile_fields.sql)
     then [`db/migrations/006_legacy_control_visibility.sql`](./db/migrations/006_legacy_control_visibility.sql)
     then [`db/migrations/007_family_placeholders.sql`](./db/migrations/007_family_placeholders.sql)
     then [`db/migrations/008_lives_notifications.sql`](./db/migrations/008_lives_notifications.sql)
     then [`db/migrations/009_connected_lives_relationship_type.sql`](./db/migrations/009_connected_lives_relationship_type.sql)
     then [`db/migrations/010_account_recovery.sql`](./db/migrations/010_account_recovery.sql)
     then [`db/migrations/011_profile_birthplace.sql`](./db/migrations/011_profile_birthplace.sql)
     then [`db/migrations/012_profile_location_visibility.sql`](./db/migrations/012_profile_location_visibility.sql)
     then [`db/migrations/013_weekly_moment_makers.sql`](./db/migrations/013_weekly_moment_makers.sql)
     then [`db/migrations/014_family_calendar.sql`](./db/migrations/014_family_calendar.sql)
     then [`db/migrations/015_connected_lives_directory.sql`](./db/migrations/015_connected_lives_directory.sql)
     then [`db/migrations/016_account_status.sql`](./db/migrations/016_account_status.sql)
     then [`db/migrations/017_profile_visits.sql`](./db/migrations/017_profile_visits.sql)
     then [`db/migrations/018_email_preferences.sql`](./db/migrations/018_email_preferences.sql)
     then [`db/migrations/019_site_analytics.sql`](./db/migrations/019_site_analytics.sql)
     then [`db/migrations/020_honored_lives.sql`](./db/migrations/020_honored_lives.sql)
     then [`db/migrations/021_moment_videos.sql`](./db/migrations/021_moment_videos.sql)
     then [`db/migrations/022_family_bulletins.sql`](./db/migrations/022_family_bulletins.sql)
     then [`db/migrations/023_tree_milestones.sql`](./db/migrations/023_tree_milestones.sql)
     then [`db/migrations/024_site_theme.sql`](./db/migrations/024_site_theme.sql)
     then [`db/migrations/025_tree_family_lines.sql`](./db/migrations/025_tree_family_lines.sql)
     then [`db/migrations/026_moment_audio.sql`](./db/migrations/026_moment_audio.sql)
     then [`db/migrations/027_beta_access_reviews.sql`](./db/migrations/027_beta_access_reviews.sql)
     then [`db/migrations/028_content_archives.sql`](./db/migrations/028_content_archives.sql)
     then [`db/migrations/029_account_successors.sql`](./db/migrations/029_account_successors.sql)
     in order.
3. Set `DATABASE_URL` to the same pooled connection string in local
   `.env.local` and in Vercel Project Settings → Environment Variables for each
   deployment environment. Confirm Vercel points to the same Neon project and
   database where you ran the migration.
4. Redeploy after setting or changing Vercel environment variables.

Most migrations record their application in `schema_migrations`; migration 028
does not write a marker, so its schema effects must be verified separately.
Production is an intentional historical exception for migration 029: it was not
applied and its marker must not be backfilled. The active successor transfer
workflow uses the separate schema introduced by migration 035. Do not apply 029
to production to make its migration ledger appear continuous.
[`db/schema.sql`](./db/schema.sql) is the standalone bootstrap copy for a new,
empty database, not a way to repair or mark migrations on an existing database.
There is no automatic migration runner in the
application, so SQL must be applied to Neon before database-backed features
can use new schema changes. The initial migration creates
`users`, `sessions`, `legacy_trees`, `legacy_tree_members`, `connected_lives`,
`future_moment_makers`, `moments`, `drafts`, `legacy_successors`, and
`legacy_frame_interests`; subsequent migrations add profile photo, bio,
location, personal motto, and three profile descriptor fields.

Verify the selected database and required tables in Neon SQL Editor:

```sql
SELECT current_database(), current_schema();

SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_name IN (
    'users', 'sessions', 'legacy_trees', 'legacy_tree_members',
    'connected_lives', 'future_moment_makers', 'moments', 'drafts',
    'legacy_successors', 'legacy_frame_interests', 'password_reset_tokens',
    'account_recovery_attempts', 'weekly_moment_maker_settings',
    'weekly_moment_maker_weeks', 'weekly_moment_maker_selections',
    'family_relationship_milestones', 'family_tree_milestones', 'family_calendar_events', 'family_bulletins',
    'family_calendar_import_settings', 'family_calendar_reminders',
    'connected_lives_person_tags', 'account_status_history', 'profile_visits',
    'email_preferences', 'site_analytics_visitors',
    'site_analytics_visitor_days', 'site_analytics_daily', 'honored_lives'
  )
ORDER BY table_name;

SELECT version, applied_at
FROM schema_migrations
WHERE version IN (
  '001_initial_schema', '002_profile_photo', '003_profile_details',
  '004_profile_words', '005_profile_fields', '006_legacy_control_visibility',
  '007_family_placeholders', '008_lives_notifications',
  '009_connected_lives_relationship_type', '010_account_recovery',
  '011_profile_birthplace', '012_profile_location_visibility',
  '013_weekly_moment_makers', '014_family_calendar',
  '015_connected_lives_directory', '016_account_status', '017_profile_visits',
  '018_email_preferences', '019_site_analytics', '020_honored_lives',
  '021_moment_videos', '022_family_bulletins', '023_tree_milestones',
  '024_site_theme', '025_tree_family_lines', '026_moment_audio'
)
ORDER BY version;

SELECT column_name
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'users'
  AND column_name IN (
    'username', 'account_status', 'site_theme', 'profile_photo_data', 'bio', 'birthplace', 'location', 'personal_motto',
    'descriptor_one', 'descriptor_two', 'descriptor_three',
    'public_profile_photo', 'public_profile_bio', 'public_birthplace',
    'public_location', 'public_shared_moments',
    'public_connected_lives', 'public_legacy_tree',
    'public_future_moment_makers', 'public_personal_moments',
    'private_moment_access_requests', 'tree_participation',
    'family_contributions', 'connected_life_contributions',
    'require_moment_approval'
  )
ORDER BY column_name;

SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'connected_lives'
  AND column_name = 'relationship_type';
```

The table query should return all twenty-three listed tables; the migration query should
return all eighteen migration versions when each has been applied, and the user column
query should return all profile and visibility columns. The profile migrations
add the photo, bio, location, motto, and descriptor fields used by `/my-profile`;
migration 006 adds the persisted Legacy Controls™ visibility and contribution
settings. Signup creates
the user and that user's Legacy Tree and membership in one transaction, then
writes a session.

Migration 018 adds per-user email notification preferences. Apply it before
deploying the Email Preferences page. Until a user saves a selection, all
categories are enabled by default. The page uses the account email address and
does not send email or enable notification delivery.

Migration 016 adds account statuses (`active`, `inactive`, `memorialized`, and
`frozen`) and records subsequent status changes in `account_status_history`.
Existing and newly created users default to `active`; no initial history entries
are backfilled. The trigger records the database role, not the authenticated
person: `actor_user_id` remains null until a future authenticated transition
workflow provides reliable attribution. Apply the migration before deploying
the owner-only status display on My Profile.
Migration 016 refuses to run for the first time if an account-status column or
history table already exists without its migration record; inspect any such
schema conflict before proceeding.

Run `node --test tests/account-status.test.mjs` for the display test. The
disposable-database integration test additionally requires a separately
installed PGlite package; set `ACCOUNT_STATUS_TEST_PGLITE` to its package path.

This phase does **not** enforce login restrictions, revoke sessions, change
visibility, or provide status transitions. Do not set accounts to non-active
statuses until the corresponding access controls are implemented and tested.
Status history alone does not prevent deletion of users without history, and
existing cascading foreign keys are unchanged.

Later phases should enforce status on login, session validation, and password
recovery; serialize transitions with session creation and revoke existing
sessions and reset tokens atomically when access is disabled. A settings page
can then show the current status and explain preservation, privacy, and recovery
before offering confirmed transitions. Memorialization requests, approvals, and
administrative recovery require separate authorized, audited workflows.
Reactivation, memorialization approval, and frozen-profile visibility remain
policy decisions; future transitions must attribute the authenticated actor and
must not grant additional access to preserved content.

Migration 017 adds private, per-viewer profile-visit days for Frequently Visited.
Only signed-in visits to accessible profiles are recorded, at most once per UTC
day; suggestions are separate accepted Connected Lives and do not create visits.
The dashboard considers the current UTC day and previous 89 days. The daily
Vercel cron in `vercel.json` deletes older rows; late or failed jobs can delay
physical deletion and must be monitored and retried.

Before enabling this feature, apply migration 017, configure a strong Vercel
`CRON_SECRET`, deploy, and verify that the `/api/cron/profile-visits` job is
enabled and succeeds. Then set `FREQUENT_VISITS_ENABLED=true` and redeploy.
Tracking is disabled by default; enabling it without `CRON_SECRET` fails
explicitly. Non-Vercel deployments must arrange an authenticated daily GET to
that endpoint with `Authorization: Bearer <CRON_SECRET>`. Do not log the secret,
visit records, or identifiers. The retention job continues to run when tracking
is disabled, so existing records can expire.

### Founder dashboard and beta analytics

Set `FOUNDER_USER_IDS` to a comma-separated allowlist of immutable `users.id`
values for the founder accounts, and redeploy. An empty or missing allowlist
denies access. The My Profile menu and `/admin-dashboard` enforce the same
server-side check; the page does not provide editing or management tools.

The dashboard displays current account, profile, connection, Moment, tree, and
billing records without duplicate metrics or visitor estimates. A completed
profile has a photo and non-empty bio; first Moments count users with at least
one published Moment. Accepted connections count distinct pairs of existing
accounts; pending requests must have a recipient. Published Moments and Future
Moment Makers include archived records. Forever accounts are users with that
membership. Checkout status reflects the configured switch, not proof of a
working payment. Active subscriptions exclude past-due orders; pending orders
include every purchase type. Billing metrics require migration 058.

Site analytics is disabled by default. Family Beta consent is collected
outside the application: enable tracking only when that consent applies to
all visitors to the deployment. First apply migration 019, configure a strong
`CRON_SECRET`, deploy, and verify that the daily `/api/cron/site-analytics`
job runs successfully. Set `SITE_ANALYTICS_ENABLED=true` and redeploy only
afterward. The endpoint fails closed if the secret is missing. On non-Vercel
deployments, arrange an authenticated daily GET to the cron endpoint using
`Authorization: Bearer <CRON_SECRET>`. Monitor and retry failed jobs: a late
job delays physical deletion. The job continues when tracking is disabled.

The tracker uses first-party, HTTP-only random browser and 30-minute visit
cookies. It stores no IP address, URL, or user ID. A visit is a browser session
separated by 30 minutes without a page navigation; blocked scripts/cookies,
shared devices and bots affect counts. Tracking begins only when enabled.
Anonymous visitor-day detail and signup attribution expire after 90 days;
anonymous daily visit totals remain for the lifetime total. The dashboard does
not display visitor analytics. Removing those cards does not disable tracking or
change its retention job.

### Honored Lives™

Apply migration 020 before deploying the Legacy Tree or Honored Lives page.
Tree owners and administrators can honor an existing Family Placeholder or
create a new one. The name, relationship and birth date belong to the
placeholder; the passing date, short story and optional photo belong to its
Honored Life. Selecting an existing placeholder can update its details and
its birth and passing dates may appear on the tree calendar. All tree
members can see the record; it is not publicly searchable. V1 has no editing,
contributor or user-account memorialization workflow. Removing the underlying
placeholder also removes its Honored Life under the existing cascade rules.

Apply migration 023 before deploying Legacy Tree™ or Family Calendar™. Milestones
are managed within each tree and automatically shown to its current members
in the calendar; manual calendar events remain separate. Saving a new milestone
shares it with that tree. Account holders manage their own milestones and can
explicitly allow that tree's owners and admins to manage them. Owners and admins
can also manage placeholders, Honored Lives, and Future Moment Makers. Revoking
editing permission stops future edits by administrators but does not unshare
milestones already saved; the account holder can remove them.

Existing full birthdays, memorial dates and relationship milestones remain in
their original records and are managed from Legacy Tree. A previously saved
full birthday must be managed there instead of creating a second birthday.
Under Family Milestones, choose a family member or shared relationship in
Manage Family Dates to view the applicable editor and their existing
milestones. Eligible person cards also offer Edit Dates. Previously saved and
shared family-date lists are available in collapsed sections.
Month-and-day birthdays can omit the year, and month/year or undated milestones
are shown separately in the calendar without inventing a day. Birthdays and
anniversaries with a day repeat yearly; other dated milestones can optionally
repeat. February 29 recurs only in leap years. Personal milestone records are
tree-specific; leaving a tree hides that member's milestones there until they
rejoin. Deleting the underlying person or tree removes the associated milestones.

Existing date sharing preferences still apply: only owners and admins can
manage shared placeholder, future maker, and eligible connection dates.
Account holders choose whether to share their own full birthday and memorial
date with tree members. Both participants must opt in to share an anniversary
or relationship milestone, and both must remain members of the selected tree
with an accepted connection. These dates are evaluated on each request, so
revoked sharing and removed membership take effect immediately. Expected births
are one-time events. Reminder settings are saved for future integration; no
reminder notifications are sent.

Migration 015 must be applied before deploying the Connected Lives™ directory.
Existing relationship types and connection dates are not backfilled. New
acceptances record an acceptance timestamp; older connections without one show
that the date is unavailable. Parent and Child labels are reciprocal for the
two participants. Tags describe a specific participant and are shared with,
and editable by, both participants in that accepted connection. Birthday years
are shown only when the person shares their birthday and both people belong to
the same Legacy Tree™. Future Moment Maker records are visible only to their
owner; their associated tree is shown only while the owner belongs to it.
Run `node --test tests/connected-lives-directory.test.mjs` for directory tests.
The disposable-database integration test additionally requires a separately
installed PGlite package; set `CONNECTED_LIVES_TEST_PGLITE` to its package path.

Run the calendar unit and rendering tests with
`node --test tests/family-calendar.test.mjs`. The database integration tests
additionally require a separately installed PGlite package: set
`FAMILY_CALENDAR_TEST_PGLITE` to its package path before running the command.
These tests use an in-memory database, not `DATABASE_URL`.

Migration 009 adds the shared Connected Lives™ relationship type. Existing
connections remain unclassified until either participant edits the relationship;
new requests require the recipient to select a type when accepting.

Migration 010 assigns existing users generated usernames; their email addresses
continue to work for sign-in. New users choose a username at signup.

Migration 011 adds an optional birthplace for the profile setup form. The form
also edits the existing display name, discoverability, descriptors, current
location, and personal motto without changing other Legacy Controls™.
Migration 012 adds public visibility controls for birthplace and current
location. Birthplace is hidden by default; current location remains visible by
default. Owners can still view and edit both fields. The location visibility
setting also controls whether current location appears in search results.

Temporary profile-photo diagnostics appear in the browser console with the
`[profile-photo]` prefix; server save stages appear in server logs. They record
stages and error types, not file names or image contents. A header-read failure
occurs before upload; an image is reported opened only after decoding succeeds.

Migration 013 adds This Week's Moment Makers™ settings and selection history.
The first What NSG Offers request each UTC week selects up to the configured count of
opted-in, discoverable profiles, prioritizing those never featured and then
those featured least recently. Profiles selected in the previous four weeks
are excluded; the section may show fewer profiles. A member who opts out or
becomes private is removed from display immediately. Photo and location
visibility settings are respected.

An authorized database operator can change the number for future weekly
selections without a deployment:

```sql
UPDATE weekly_moment_maker_settings SET profile_count = 6 WHERE singleton = TRUE;
```

The allowed range is 0–100. Changes apply when the next week is first generated;
existing weekly selections are not replaced or expanded midweek. This setting
can be exposed through a secured admin interface later. Apply migration 013
before deployment; otherwise the discovery page reports that featured profiles are
temporarily unavailable.

For database-backed rotation checks, apply the migrations to an empty,
disposable PostgreSQL database and run `tests/weekly-moment-makers.sql`.
The test rejects a database containing users or prior weekly selections and
rolls back its changes.

Family Placeholders use migration 007. Tree members can add a name and
relationship, optional years and notes, and link their own written moments when
publishing. The tree shows only the viewer's own linked moments; protected and
scheduled content is not displayed there. Placeholders have no accounts or
notifications. Photo and other media storage for placeholders is not part of
this feature.

The Legacy Tree page shows trees the signed-in user belongs to, including
members, Future Moment Makers, and placeholders. The Add Family Member wizard
defaults to the signed-in member and uses a selector to choose another person in the
selected tree, select a relationship, and add an existing searchable account or
a placeholder. Future Moment Makers remain available as a separate option.
Placeholder years and notes are optional; existing accounts retain their own
profile information. Recognized relationship labels determine generation
relative to that person; unrecognized or unavailable relationships remain
visible for review. Existing references from migration 025 are retained in the
`line_partner_type` and `line_partner_id` columns, which now also identify
other family members. A successful addition links back to the selected tree.
New signups normally receive a tree automatically;
users without a membership can create one from the page. Signed-out visitors
are prompted to sign up or sign in.

Tree members can download a printable landscape PDF for each tree. An optional
family name sets the title; otherwise the tree owner's display name is used.
The export includes family lines, names, relationships, placeholder years and
Honored Life labels, but not notes, photos or Moments. Long trees continue onto
additional pages. Some characters are not yet supported by the PDF fonts; an
export with unsupported characters reports an error instead of omitting them.

To enable account recovery, set these server-side environment variables in
each deployment environment:

- `RESEND_API_KEY`: a Resend API key.
- `RECOVERY_FROM_EMAIL`: a sender address on a domain verified with Resend.
- `APP_URL`: the canonical application origin (HTTPS in production), used to
  construct password reset links.
- `RECOVERY_RATE_LIMIT_SECRET`: a private random secret of at least 32
  characters, used to hash addresses for per-address recovery throttling.

Password reset links expire after 30 minutes, can be used once, and revoke
existing sessions after a successful reset. Recovery requests are limited to
one per address and purpose per minute; configure additional edge-level abuse
and rate limiting before public deployment. The `account_recovery_attempts`
table stores keyed address hashes and timestamps; arrange periodic deletion of
old entries according to the deployment's retention policy.

New registrations at `/signup` require the emailed verification link and the
password chosen during signup before activation. Links expire after 24 hours
or at the end of the seven-day pending-registration window, whichever is
earlier. A pending registrant can request another link at `/verify-email`;
if many registrations share an address, the form may ask them to continue the
search after the one-minute resend cooldown.
Expired pending registrations are released immediately and removed by the
hourly `/api/cron/pending-signups` job. Existing accounts retain access without
being marked verified. Configure `RESEND_API_KEY`, `EMAIL_FROM` (or
`RECOVERY_FROM_EMAIL`), `APP_URL`, and `CRON_SECRET` in each deployment before
enabling this flow.

Migration 078 is the historical signup-verification migration. Migration 079
is restored from the previously applied admin release for historical
continuity; do not replay its blanket account updates on an existing database.
The previously reviewed, target-specific Preview repair can be generated with
`node scripts/build-preview-schema-repair.mjs`. It verifies the hashes of its
source migrations and emits the same guarded 081 transaction; it is not an
ordinary migration and must not be run automatically. It refuses the wrong
Neon project, branch, database, or incompatible schema, and requires explicit
session opt-in. Independently verify the connection, backup, privileges,
preconditions, feature flags, and rollout order before any separately
authorized application. It installs the required 079-era admin schema without
claiming that historical 079 ran. Apply 082 through 088 only after reviewing
their guards and compatibility with the actual target; do not replay 079.
For the same reviewed Preview baseline, `node scripts/build-preview-schema-repair.mjs --complete`
generates the guarded 081 repair and migrations 082 through 088 as one
transaction. It checks every source hash, retains the Preview identity guards,
and rolls back the full chain on error. Do not separately reapply 082 through
088 after the bundle. This is a local preparation tool, not authorization to
change a remote database.
Migration 082 reconciles existing accounts to the founder-directed Legacy
Forever status once, preserves existing transfer records, and makes verified
signup create a matching Lifetime ownership record. Migration 084 converts
the previously supported written-only recipient-owned Personal Moment format
to the existing retained-delivery format; retained access requires
`ACCOUNT_REMOVAL_RETENTION_ENABLED=true`. Migration 029 already provides the
legacy successor retention behavior proposed by provisional migration 065.
The provisional 064 billing foundation is not part of this history: it disables
the current Stripe webhook path and requires a separate, incomplete billing
coordinator. Do not apply it to this application.
Review each target's
actual schema and migration history before any separately authorized
application; these files have not been applied by this integration.

### Controlled integration checklist

1. Recheck the authoritative GitHub `main` and the integration commit, the
   existing Vercel project's Preview database binding, and the intended Neon
   project, branch, and database. Do not rely on secret names or migration
   markers alone. Obtain approval before pushing or changing remote settings.
2. Before an approved Preview repair, verify a recoverable backup, all bundle
   preconditions, retained-delivery flag availability, and compatibility for
   every consumer of the shared Preview database. Quiesce affected writes,
   including signup and both self-service and admin deletion, until schema,
   application, and flags are coordinated. A failed guard requires review,
   not a bypass or historical migration replay.
3. After separately authorized Preview application and deployment, verify
   Forever membership, lifetime ownership and themes, signup, retained
   recipient access, Honored Lives grants, and accepted tree transfers. Keep
   retained access enabled where deliveries depend on it.
4. Production requires its own current schema and data preflight, backup,
   tested recovery plan, and explicit approval. Review 078 and 082–088 against
   that database; do not replay 079 or assume Preview's repair applies.
   Coordinate signup, account deletion, membership changes and workers during
   the migration-to-deployment window: 078 temporarily installs the historical
   free-signup function until 082 replaces it, and older deployments may not
   enforce the new deletion safeguards. Do not merge or deploy until the
   required approvals and rollout checks are complete.

Sign in at `/login` and use the authenticated dashboard at `/dashboard`.
Passwords are stored as scrypt hashes; sessions use
opaque HTTP-only cookies and are persisted in PostgreSQL. Moments, drafts,
Legacy Trees, Connected Lives, Future Moment Makers, and Legacy Frame interest
are stored in PostgreSQL.

Additional abuse/rate limiting, backups, and the
platform's privacy and data-retention policies should be completed before
public production launch.
