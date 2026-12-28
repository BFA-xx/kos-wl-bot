# KOS Architecture

Last verified against production application commit `43b2881` on 2026-07-29.

## Product

KOS is a Discord-first whitelist raffle platform that is becoming a reusable
community-engagement platform. It currently supports multi-tenant organizations,
Discord and web raffle participation, reusable verification tasks, linked X
accounts, points, rewards, role-weighted draws, wallet collection, verifiable
draws, proof artifacts, and platform administration.

Phase 3 is delivered through S2.5 plus the first S3/S4 slices. The first
Campaigns slice is deployed across the dashboard, Neon, and the bot.

Raids are deployed across the dashboard, shared database, and bot. Raid
creation uses the same `@everyone` / `@here` / no-ping start control as raffle
hosting. There is no standalone Ping product.

Discord-native member verification is implemented across the bot, shared
database, and organization Settings dashboard. Administrators can configure
the full flow and codes from Discord or the web, while the bot remains the
authority for join-time Unverified roles, onboarding-only channel visibility,
panel delivery, modal/rules interactions, atomic access-code claims, role
grants, and private verification logs.

## Runtime topology

```mermaid
flowchart LR
  M[Discord members] --> D[Discord API]
  D <--> B[Discord bot]
  W[Web users] --> V[Next.js dashboard]
  B <--> P[(Shared PostgreSQL / Neon)]
  V <--> P
  V --> D
  B --> F[Local proof files]
  V --> X[X OAuth / API]
```

- `apps/bot`: long-running Discord gateway process. It owns Discord
  interactions, scheduling, final draws, announcements, wallet DMs, and proof
  generation. It also owns Raid threads, proof intake, start pings, and reward
  roles.
- `apps/dashboard`: Next.js 14 App Router application. It owns Discord OAuth,
  organization administration, member pages, signed-in community pages,
  anonymous public raffle pages, task verification, and web entry.
- `packages/db`: shared Prisma schema/client and migrations.
- PostgreSQL is the integration boundary between the dashboard and the bot. Both must
  use the same `DATABASE_URL`.

The bot still exposes an authenticated localhost control API on port 4000, but
production dashboard actions no longer depend on it. The dashboard queues publish,
edit, end, reroll, and verification-control work in PostgreSQL; the bot
scheduler consumes it. Raid lifecycle requests use the same database-mediated
boundary.

## Repository layout

```text
apps/bot/             Discord bot, scheduler, raffle engine, proofs
apps/dashboard/       Next.js dashboard, APIs, organization and member UIs
packages/db/          Prisma schema, migrations, shared database client
scripts/              Deployment helper
infra/server/         Production server: setup, services, Caddy
infra/nginx/          Legacy/all-in-one VPS reverse-proxy example
docs/                 Operating and engineering documentation
```

## Identity and authorization

Discord snowflakes are the global `User.id`. Discord OAuth writes encrypted
access/refresh tokens to `User` and issues a seven-day, HMAC-signed,
HTTP-only `kos_session` cookie.

The dashboard has three access levels:

1. Signed-in user: `/me`, web raffle entry, wallets, task completion.
2. Organization member/owner: `/:org/*`, guarded by `requireOrgAccess` and
   string permissions stored on `OrganizationRole`.
3. KOS super-admin: `/admin/*`, guarded by `User.isSuperAdmin`.

Tenant isolation is anchored by unique `GuildConnection.guildId`. Raffle-owned
data is scoped through the set of guild IDs connected to an organization.
Organization-native data such as tasks is scoped directly by
`organizationId`.

Middleware requires a valid session for every route except `/` (the home page for
visitors; signed-in users are redirected on), `/about`, `/docs`, `/privacy`, `/terms`, `/login`,
`/api/auth/*`, `/r/:reference`, Next.js assets, and public icons. `/c/:slug` pages,
the shared calendar among them, are accessible without organization membership but still require a KOS session.
The canonical `/r/:community-x-:project-:id` route is anonymous and
server-rendered; its client entry panel calls the
authenticated `/api/me/raffles/:id` routes and offers Discord OAuth with a safe
same-page return when no session exists.

## Main data model

### Discord raffle domain

- `Guild`: Discord server configuration and manager roles.
- `User`: global Discord identity, OAuth credentials, super-admin flag.
- `Raffle`: schedule, status, channels, eligibility, wallet rules, draw proof,
  and database-mediated bot request fields.
- `RaffleRole`: eligible Discord roles with ANY/ALL semantics.
- `Participant`: unique `(raffleId, userId)` entry plus anti-alt snapshot.
- `Winner`: selected participant, position, reroll/replacement history.
- `WalletProfile`: reusable per-user/per-chain wallet registry.
- `Wallet`: optional raffle-specific winner wallet.
- `Blacklist`, `Log`, `Proof`: guild-scoped enforcement, audit, and artifacts.
- `VerificationSettings`: guild-scoped channels, roles, copy, flow switches,
  and published panel identity.
- `VerificationCode`: active/expiration/use-limit policy and code-specific
  Discord role grants.
- `VerificationAttempt`, `VerificationRedemption`, `VerificationLog`, and
  `MemberVerification`: durable in-progress state, atomic code use, immutable
  outcomes, current verified state, and rules-acceptance timestamps.

### Multi-tenant platform

- `Organization`, `OrganizationMember`, `OrganizationRole`,
  `OrganizationInvite`, `GuildConnection`.
- `Organization.xHandle`: optional normalized public X branding handle.
- `Subscription`: FREE/PRO/SCALE scaffold; paid billing is not wired.
- `AuditLog`: organization audit trail.
- `Announcement`, `FeatureFlag`: super-admin platform controls.
- `SystemStatus`: service liveness key/value store; currently bot heartbeat.
- `TeamWalletPool`, `TeamWalletPoolMember`, and `TeamWallet`: an
  organization-owned, owner-scoped internal wallet registry with encrypted
  addresses, global duplicate fingerprints, availability state, future tags,
  and member priority.
- `RaffleTeamWalletFill` and `TeamWalletUsage`: immutable fill-batch and
  reservation/release history linking pool wallets to completed raffles.

### Setting up a community

`/onboarding` (`components/setup/SetupFlow`) is the only way in, one question at
a time: server, bot, channels, helpers. `/:org/setup` redirects to
`/onboarding?org=`, which carries on at the channels of the primary server
(`&server=` picks another), or at picking a server with `&add=1`.

- `GET /api/orgs/servers` lists the person's own servers and whether each is
  taken. The slug is only returned to that team's members.
- `GET /api/orgs/servers/:id` is polled while Discord is open and answers when
  the bot is in the server.
- `POST /api/orgs` with a `guildId` checks the server (`lib/guild-connect`)
  before it creates anything, then creates and connects in one request. Nobody
  who stops halfway leaves an empty community behind.
- `/api/:org/guilds/:id/setup` needs `SETTINGS_EDIT`. `GET` returns channels
  (with the Discord permissions the bot lacks in each), roles and suggestions;
  `POST` makes `#raffles` and `#winners`; `PATCH` saves only the fields it is
  given. The guessing is in `lib/setup.ts` and makes no calls.
- The setup's invite link asks for Manage Channels. Every other invite link
  still leaves it out.

### Phase 3 account and task domain

- `ConnectedAccount`: one external account per provider per KOS user; one
  provider identity cannot be shared between users. X is implemented;
  Telegram/GitHub are enum reservations.
- `TaskDefinition`: organization-owned reusable task.
- `TaskCompletion`: one user status/evidence record per task.
- `RaffleTask`: task-to-raffle gate.
- `Notification`: personal win/result/system notification. Announcements are
  merged at read time instead of copied per user.
- `PointsLedger`: append-only points awards/spends/refunds.
- `RoleWeight`: organization role multipliers for weighted raffles.
- `Reward`: organization reward catalog item.
- `RewardRedemption`: member reward claim.
- `Campaign`: organization quest with draft/scheduled/live/ended/cancelled
  lifecycle, dates, and a one-time completion points bonus.
- `CampaignTask`, `CampaignRaffle`: ordered links to existing task and raffle
  primitives. The linked records remain the source of truth for verification
  and entry.
- `CampaignEnrollment`: one member's joined/completed state for a campaign.

Campaign completion writes an idempotent `PointsLedger` row with source type
`CAMPAIGN_COMPLETE`; it does not create a second task, raffle, or reward record.

### Member community discovery

`/me/communities` refreshes the member's stored Discord OAuth token when
needed, reads `users/@me/guilds`, and compares those guild IDs with each
organization's unique `GuildConnection` rows. The member can switch between
their matching communities and the full non-suspended directory. Discord guild
icons are used when an organization has not uploaded a dedicated logo. A
failed membership lookup produces an explicit reconnect state, not an empty
membership claim.

## Campaign lifecycle and data flow

1. An authorized organization member creates a draft in `/:org/campaigns`,
   choosing organization tasks and connected-guild raffles.
2. Publishing changes it to `SCHEDULED` when its start is in the future or
   `LIVE` otherwise. The bot scheduler opens and ends campaigns by their dates.
3. A Discord community member joins from `/me/campaigns` or `/campaigns join`;
   web enrollment confirms membership in a connected guild before creating one
   unique `CampaignEnrollment`.
4. Task verification and raffle entry keep their existing records and trigger
   a campaign progress sync in both web and Discord flows.
5. When every required step is complete during the live window, the enrollment
   transitions once to `COMPLETED` and the optional points bonus is appended
   once to the shared ledger.

The first slice treats every step selected in the manager UI as required. The
schema retains a `required` flag for a later optional-step UI. It does not
include campaign-specific reward fulfillment, leaderboards, teams, or referral
mechanics.

## Raffle lifecycle and data flow

### Bot-created raffle

1. `/raffle create` opens a modal and an in-memory setup draft (15-minute TTL).
2. `createRaffle` writes LIVE or UPCOMING state and role/requirement data.
3. The bot posts the Discord embed, stores `messageId`, and ensures the raffle
   is connected to the tenant's Collab Hub.
4. The scheduler transitions UPCOMING to LIVE and LIVE to ENDED.

### Dashboard-created raffle

1. `POST /api/:org/raffles` validates tenant scope and writes status DRAFT.
2. The bot scheduler finds DRAFT rows with a channel, chooses LIVE/UPCOMING,
   and posts the embed.
3. A successful post automatically creates or reuses the matching active
   Collab Hub campaign; a failed post changes the raffle to CANCELLED and logs
   the reason without creating a CRM record.

Dashboard edits set `editRequestedAt`; end-now sets LIVE with `endAt = now`;
rerolls set `rerollRequest` and `rerollRequestedAt`. The scheduler consumes a
reroll request in the same transaction as the winner changes and guild audit.
Rerolls and publication requests take turns under the raffle row lock.

### Public sharing and duplication

- `/docs` is the public guide: one static page whose words live in
  `components/docs/pages-*.tsx`, with a client menu and search in
  `DocsShell.tsx`. It reads no data.
- Every UPCOMING, LIVE, or ENDED raffle in a non-suspended organization has a
  canonical `/r/:community-x-:project-:id` page with SSR metadata, Open
  Graph/Twitter banner data, public requirements, and no admin controls.
- That page and the member raffle page share `components/member/RafflePage.tsx`.
  `lib/raffle-project.ts` decides what both may say about the project, reading
  only the public fields of a linked Collab Hub partner.
- The canonical page owns an always-dark design-token and `color-scheme`
  boundary. A document-level `:has(.kos-public-dark)` rule keeps the HTML/body
  canvas dark during mobile overscroll, while `min-height: 100dvh` avoids the
  light tail caused by mobile browser chrome changing the viewport height.
- Raffle references resolve a positive PostgreSQL integer from either a legacy
  numeric path or the trailing segment of the branded path. Share-link helpers
  normalize the configured HTTP(S) origin, add normalized community/project
  names, and retain the stable global raffle ID as the collision key;
  clipboard actions have a manual-copy fallback.
- Public organization identity is derived from the raffle guild's unique
  `GuildConnection`. The legacy `/c/:slug/raffles/:id` page verifies that
  relationship and permanently redirects to the canonical page.
- `GET /api/:org/raffles/:id/duplicate` returns a permission-checked editable
  blueprint. `POST` creates a fresh `DRAFT` from source configuration plus
  reviewed overrides and preserves raw custom requirement fields.
- Both duplicate endpoints query the source by raffle ID plus the requesting
  organization's connected guild IDs. The client cannot select a different
  organization or guild for the clone.
- Duplication never copies participants, winners, entry counts, Discord message
  IDs, proof/draw state, created dates, or analytics. The bot publishes the new
  draft through the standard database scheduler flow.

### Calendar

- `/[org]/calendar` reads `GET /api/[org]/calendar`: the team's raffles (drafts
  too), raids and campaigns. `/c/[slug]/calendar` is the page to share and reads
  `GET /api/me/calendar/[slug]`: raffles that are upcoming, live or ended, for
  any signed-in user, without entry counts. A suspended community answers 404.
- Both use `components/calendar/Calendar` and build their items with
  `lib/calendar-items.ts`, so a raffle ends on the same day in both.
- `lib/team-calendar.ts` holds the date work. `calendarBlocks` cuts time into
  four-week blocks at fixed Mondays, so stepping reuses what is loaded. The week
  view loads two blocks and the month view five, which covers the months on
  either side.
- `?week=YYYY-MM-DD` opens a week and `?month=YYYY-MM` a month. A link to now
  carries `?view=weeks` or `?view=month` instead, so it never goes stale. With no
  parameter the calendar opens on the view last used in that browser.
- `components/calendar/MonthGrid` draws a month at exactly the height it is
  given, and counts what a day has no room for (`weekThatFits`).
- The Collab Hub calendar (`components/calendar/CollabCalendar`) uses the same
  `MonthGrid`, `PhoneCalendar`, `useRoom` and `useSideways`.

### Shared pictures

`lib/calendar-image.ts`, `lib/month-image.ts`, `lib/stats-image.ts` and
`lib/winner-image.ts` draw on a canvas in the browser with the helpers in
`lib/share-image.ts`. A shared picture
leaves the team, so it must never carry:

- drafts, raids or campaigns (`shareableItems`);
- the entry count of a raffle that is closed or has `hideEntries`;
- the names of people who entered or hosted;
- "today" or "last 7 days". It is seen later, so it carries dates.

### Entry

`publicEntryCount()` in `packages/db` decides whether members see how many
entered: only while entries are open, and never with `hideEntries`. Every member
surface asks it. Results posts and proof files carry no count at all, and the
team reads `entryCount` on its own pages.

Discord and web entry write the same `Participant` table and maintain
`Raffle.entryCount` transactionally. Both insert with conflict skipping; only
the transaction that creates the unique `(raffleId, userId)` participant
increments the count. Concurrent repeats return the existing entered state
without using a unique-constraint exception as normal control flow.

Both paths enforce blacklist, guild membership, eligible roles, additional
roles, account/server age, wallet requirements, and verified `RaffleTask`s.
Discord additionally checks reaction requirements; the web detects these and
requires entry from Discord. The bot auto-verifies same-guild Discord tasks
inline. The web verifies guild membership/roles through Discord REST using the
bot token.

### Draw and proof

1. The bot filters entered users who are not currently blacklisted.
2. It creates a 32-byte random seed and SHA-256 commitment.
3. Each candidate is ranked by `HMAC-SHA256(seed, userId)`; the first N win.
4. The transaction stores ENDED state, the seed/commitment, and winners.
5. Discord announcements, web notifications, wallet DMs, and PDF/CSV/PNG
   proof generation follow.

Random rerolls use a new seed that is currently kept in memory. Authorized
team members can also replace one active winner with any eligible entrant who
is not a current winner, including a winner an earlier reroll replaced. The
replacement keeps the original slot. Members see it as an ordinary winner; only
the team dashboard and audit log mark it as team-selected. Held results stay private until
published. Published raffles notify replacements and refresh the proof, which
retains the original draw commitment.

## Task Verification Engine

`verifyTask` dispatches by `TaskType`:

- X follow/like/repost/comment: requires linked X identity, then records a
  link-and-attest VERIFIED result. No real engagement API check is made.
- Discord join/role: real Discord REST membership/role check when the bot token
  is available; otherwise NEEDS_REVIEW.
- Visit link: click-and-attest VERIFIED.
- Manual: NEEDS_REVIEW for organization approval/rejection.

Task completion evidence is stored as JSON. Organization task CRUD and review
APIs use existing organization permissions. Task points are awarded once per
`(organizationId, userId, taskId)` through the append-only `PointsLedger`.

## Points and rewards

Balances are computed as `SUM(PointsLedger.delta)` per organization/user.
Positive task rows use `sourceType = TASK`; reward claims spend points with
negative `REWARD_REDEEM` rows; rejected/cancelled pending reward claims refund
with positive `REWARD_REFUND` rows.

Each connected `Guild` can set `defaultPointsChannelId`. Web and Discord task
awards plus reward redemptions post best-effort activity updates to that
channel when configured.

Web surfaces:

- `/:org/points`: leaderboard, recent awards, points-channel configuration.
- `/me/points`: member balances/recent awards.
- `/:org/rewards`: reward catalog and redemption fulfillment/refund queue.
- `/me/rewards`: member reward store and personal redemption history.

Discord surfaces:

- `/points balance`, `/points leaderboard`, `/points panel`.
- `/tasks list`, `/tasks verify`.
- `/rewards list`, `/rewards redeem`, `/rewards mine`.
- Manager-only `/rewards create`, `/rewards fulfill`, `/rewards cancel`.

## Wallets and encryption

Wallet chains live in one registry (`apps/dashboard/lib/wallet-validation.ts`,
mirrored in `apps/bot/src/utils/wallets.ts`) that maps each `WalletChain` to a
label and an address family: `EVM` (Ethereum, Base, Robinhood Chain, Arc, Ink,
Abstract, HyperEVM, Monad, MegaETH, Berachain, ApeChain, Arbitrum, Optimism,
Polygon, BNB Chain, Zora, Shape, Scroll, Linea, Blast), `SOLANA`, `BITCOIN`,
`ZCASH`, and `MONERO`. Validation is format-level: every EVM chain uses the same
lowercase-normalized `0x` rule but stays a distinct enum value, so a team can
require the exact payout network without conflating it with a member's
Ethereum record. Zcash accepts transparent `t1`/`t3` (Base58, 35 chars),
Sapling `zs1` (bech32, 78 chars), unified `u1`/`zu1`/`tu1` (bech32m, typically
141–213 chars), and `tex1` (bech32m, 42 chars); the bech32 family is
checksum-verified and lowercased, and retired Sprout `zc…` addresses are
refused. Because Discord modals hold five inputs, the registration modal has
one EVM field that fans out to every EVM chain (filling gaps when the value is
unchanged, replacing everywhere when it changes); `/wallet set` and
`POST /api/me/wallets` accept `chain: "EVM"` for the same fan-out. Discord
caps select menus and slash choices at 25 entries, which bounds the registry.
`WalletProfile` is shared between Discord and web. Winner exports prefer a raffle-specific `Wallet`, then fall back to a
matching reusable profile. Both paths are constrained by the raffle's exact
`walletChains`; a submitted or saved wallet from another chain is omitted and
the winner remains awaiting a valid wallet. This same resolver is used by bot
proofs, team wallet views, CSV/XLSX exports, and Collab Hub reconciliation.

OAuth tokens and wallet addresses use AES-256-GCM with
`WALLET_ENCRYPTION_KEY`. If the key is absent, current helpers permit plaintext
storage for development. Bot and dashboard must share the same key.

Team Wallet Pool uses the same encryption envelope, plus a deterministic
SHA-256 fingerprint over the validated normalized address. The unique
fingerprint is database-wide across team pools, while each wallet still belongs
to one organization-owned pool and one team member. A wallet has one legacy
primary chain plus a `chains` set containing every compatible raffle network it
may serve. This keeps ownership, usage count, reservation state, and global
deduplication on one address record when an EVM wallet is enabled for Ethereum,
Base, and Robinhood together. Organization members may manage only their own
records; the organization owner and built-in Admin may manage all records.
`team-wallet:fill` is granted to Owner, Admin, and Collab Manager.

After a raffle ends, the dashboard counts unique exportable community winner
wallets, subtracts existing team reservations from `Raffle.spots`, and selects
the complete remainder from Available pool records whose chain set intersects
the raffle's configured chains. Round Robin is the default and rotates one
wallet per member; Random and Admin-ordered Priority are alternatives. The
selection and reservation write run in a serializable transaction. Active
reservations are appended to winner CSV/XLSX exports with
`Source = Team Pool`; the export uses the raffle's first configured compatible
chain, while community rows use `Source = Community`. Cancelled raffle
reservations can be released, and bot-mediated permanent deletion releases them
before cascading usage records.

## Phase 4 Collab Hub

Collab Hub is an organization-native whitelist collaboration CRM at
`/:org/collabs`. It has three operational projections over the same records:
a drag-and-drop pipeline board, a sortable/filterable spreadsheet, and a
deadline/reminder calendar. The landing workspace also returns global summary
metrics, recent activity/notes, deadlines, saved filters, partner performance,
team performance, and all-time monthly activity from the first record through
the current month.

The tenant root is `Collaboration.organizationId`. Durable relationship data
belongs to `CollaborationPartner`; each pipeline record snapshots its working
project name, assignment, allocation, requirements, priority, dates, and
status. Contacts belong to a partner and can be scoped to a collaboration.
Notes, comments, files, activities, reminders, tags, and saved filters are
organization-private collaboration data.

`CollaborationRaffle` attaches one existing raffle to at most one
collaboration. The dashboard validates both the collaboration's
`organizationId` and the raffle's connected `guildId`. Creating a raffle from
Collab Hub passes `collaborationId` through the existing dashboard raffle
builder, writes the normal DRAFT raffle, and attaches it without duplicating
entry/draw data.

Successful Discord publication is also an automatic Collab Hub boundary. The
bot resolves the organization from the raffle guild, matches a partner by
normalized project identity or project X URL, reuses an active campaign when
available, and otherwise creates a new Scheduled/Hosting collaboration. The
publish hook writes the source link immediately; the minute automation sweep
retries any published UPCOMING/LIVE/ENDED row that remains unlinked. Terminal
relationships stay historical, so a later campaign for the same partner gets a
new collaboration instead of reopening an accepted/submitted record.

`GET /api/:org/collaborations/import-history` previews the tenant's unlinked
ended/cancelled archive and classifies standard, empty, cancelled, and
test-named records. `POST` applies the selected policy; standard ended records
remain the default, while exceptional categories require explicit opt-in. GTD
and FCFS variants attach to one completed collaboration; older unlabeled rounds
paired with explicit FCFS are inferred as GTD. Empty/cancelled attempts do not
increase allocation, cancelled-only groups stay cancelled, and the importer
leaves participant, winner, proof, and encrypted wallet sources in their
existing tables.

`CollaborationWallet` stores only per-user workflow state (`WAITING`,
`COLLECTED`, `SUBMITTED`, or `REJECTED`) plus a winner reference and detected
chain. It never copies wallet addresses. Permission-checked CSV/XLSX/TXT
exports resolve the existing encrypted winner wallet or reusable wallet
profile, decrypt it in the server response, then mark the exported rows and
collaboration submitted.

Manual wallet-list import accepts CSV/TXT data but does not create a second
wallet registry. Each row must identify an existing KOS user and exactly match
that user's registered encrypted `WalletProfile` for the selected chain.
Accepted rows only create/update `CollaborationWallet` workflow state;
conflicts are rejected with row-level feedback and addresses are excluded from
activity/audit metadata.

Collaboration notes use sanitized rich HTML with an allowlisted visual editor.
Attachments upload directly to private Vercel Blob objects with short-lived,
path-restricted tokens. The detail API omits raw Blob URLs and authorized file
reads stream through the collaboration attachment route. Generated proof
PDF/CSV/PNG buffers are base64 encoded, AES-256-GCM encrypted with the shared
wallet key, and copied into nullable `Proof` byte columns. Bot-local paths
remain for cleanup; authorized Collab Hub routes serve the portable encrypted
copies. A bounded bot backfill covers older artifacts and regenerates them from
raffle/winner data without reposting when a legacy absolute path is missing.

The bot scheduler auto-links missed hosted raffles and sweeps active
collaborations once per minute. A durable
`SystemStatus` keyset cursor continues active-record batches across ticks, and
due reminders drain in bounded batches under a per-sweep time budget. Raffle draws
and the sweep reconcile winners/wallet profiles, move records to Hosting,
Collecting wallets, or Ready for submission, and deliver due reminder/inactive
notifications to the organization owner plus active members with
`collab:view`. Manual status changes remain available in the dashboard.

All scheduler queue and lifecycle reads are deterministically ordered and
bounded by `SCHEDULER_BATCH_SIZE`; a full batch is reported and remaining work
continues on later ticks. The final draw transaction conditionally changes the
raffle from its observed LIVE state, and rerolls conditionally mark each active
winner replaced, so overlapping requests cannot commit two outcomes for the
same state. This remains a single-process scheduler design; multiple bot
processes require a distributed lease or queue.

Collab Hub permissions are `collab:view`, `collab:create`, `collab:edit`,
`collab:assign`, `collab:export`, and `collab:archive`. Owners bypass explicit
permission strings; the Phase 4 migration grants expected access to existing
Admin, Moderator, Collab Manager, and Viewer system roles without changing
custom roles.

The same collaboration records have breakpoint-specific projections. Desktop
uses the draggable horizontal board and month grid; mobile uses status-grouped
cards and an agenda so neither requires a forced wide canvas. The mobile filter
bar participates in normal document flow, and its advanced controls expand on
demand.

`Collaboration.ownerId` is the persisted compatibility field for the
collaboration's hosting admin. Collab Hub APIs expose active organization
members as the assignment team; organization ownership alone does not add
someone to that list. Historical imports derive this field from the attached
raffles' `createdById`. If a grouped campaign has multiple hosts, the importer
chooses the admin with the most rounds, then the admin on the most recently
created round.

Partner identity media and raffle campaign media remain separate. A partner
logo is an explicitly supplied `CollaborationPartner.logoUrl`; historical
imports do not promote `Raffle.bannerUrl` into that field. Attached raffle
cards display the banner in consistent responsive media frames using
`width: 100%`, `height: 100%`, and `object-cover`, and fall back to a branded
project treatment when the source is absent or expired. This favors an
edge-to-edge crop over letterboxing and never distorts the bitmap.

Collab Hub does not require teams to re-enter a chain already configured on a
raffle. Workspace rows, detail views, partner cards, and CSV exports derive a
stable, deduplicated chain list from every attached `Raffle.walletChains`
value. `CollaborationPartner.chain` remains editable and is used only as a
fallback for legacy collaborations whose linked raffles have no chain data.

New Discord-uploaded raffle banners cross a durable-media boundary before
publication. The bot accepts only Discord attachment hosts and supported image
types, reads at most 5 MB, stores the bytes in the one-to-one
`RaffleBannerAsset`, and changes `Raffle.bannerUrl` to a versioned
`/r/:id/banner` URL. The public route serves the immutable copy to Discord and
the dashboard. The URL is built from stable `PUBLIC_RAFFLE_ORIGIN`, not the
internal dashboard control URL; rendering also canonicalizes legacy internal
banner-route hostnames. Dashboard-originated uploads continue to use Vercel
Blob; the 40 already-expired historical attachment URLs cannot be
reconstructed.

The Hub reports relationship cards and source raffles as distinct totals.
Repeated GTD/FCFS rounds can share one collaboration, while the organization
Raffles page remains the one-row-per-raffle archive.

## Raids

`Raid` is organization-owned and also references one connected `Guild`.
Managers configure X post URLs, instructions, proof shape, start/end times,
Discord raid and staff channels, the raffle-style `@everyone` / `@here` /
no-ping start choice, a reward role, an optional participant limit, and
duplicate policy. The dashboard writes `DRAFT` or `SCHEDULED`; the bot scheduler
owns `LIVE`, `ENDED`, and `CANCELLED` Discord transitions. On start, the bot
resolves or creates the reward role, posts the chosen safe mention with the
branded embed, and creates a proof thread when channel permissions allow it.
Each connected `Guild` can set `defaultRaidChannelId` from organization
Settings. New Raid forms prefill that channel, the create API uses it when a
client omits `channelId`, and a manager's explicit per-Raid selection always
wins.

Every Discord proof message becomes a `RaidSubmission` attached to one unique
`RaidParticipant`. The verifier recognizes normalized X status links and
supported image attachments, distinguishes the original target link from a
new comment/quote status, detects exact fingerprints, and enforces one valid
submission unless the raid enables multiples. Comment and quote URLs have the
same public URL shape, so they are represented honestly as
`X_COMMENT_OR_QUOTE`; KOS does not claim paid X read/API verification.
Screenshot-only evidence for a link task remains `PENDING` for staff review.
Supported Discord images are copied into private
`RaidSubmissionAttachment` byte records with count, type, size, and timeout
limits so signed CDN URLs cannot expire out of the audit history.

At the end, the bot ignores further messages, locks/archives the thread, assigns
the resolved Discord role to every valid participant, and creates or updates a
staff summary. Because existing standard, weighted, role-gated, FCFS, and GTD
raffles evaluate live Discord roles, no parallel raffle entitlement table is
needed. Manual review after completion can promote a pending participant and
queues reward reconciliation; a rewarded participant cannot be invalidated
after the raid closes.

Raid permissions are `raid:view`, `raid:create`, `raid:edit`, and
`raid:export`. The original Raid migration granted those permissions to
existing built-in roles while leaving custom roles unchanged. Corrective
migration `20260728143000_remove_standalone_pings_add_raid_start_ping` adds
`Raid.startPing`, removes the unintended `Ping` table/enums, and clears its
permission strings. Migration `20260728160000_default_raid_channel` adds the
Raid-specific channel default and backfills it from each guild's existing
raffle default to preserve the previous behavior.

## Discord member verification

`/verification setup` exposes an ephemeral Discord admin control panel rather
than a JSON configuration surface. Managers choose the Unverified role,
verification/rules/log channels, any extra onboarding-visible channels,
default verified roles, welcome embed/button content, modal content,
success/failure messages, and whether codes or rules acceptance are required.
The requested `/verification code create|edit|delete|list` commands use modals,
role selectors, autocomplete, and confirmation buttons.

Organization Settings provides the same first-class administration on the
web: live state, Discord channel/role pickers, welcome and modal previews,
requirement switches, success/failure copy, complete code CRUD, per-code role
grants, usage/expiration state, and recent verification activity. Web writes
are tenant-scoped with `settings:edit`. Settings and code records persist
directly, while enable/disable, channel access sync, and panel publication are
revisioned control requests consumed by the bot scheduler.

When verification is enabled, `GuildMemberAdd` assigns the configured
Unverified role. KOS applies only the `ViewChannel` overwrite belonging to
that role: configured onboarding channels are allowed and other guild
channels are denied. It never changes `@everyone`, preserves unrelated
overwrite bits, clears its managed visibility bit when disabled, and applies
the deny-by-default policy to newly created channels.

Member verification begins from the public KOS embed. A required code is
entered only in a Discord modal. The bot validates active state, expiration,
remaining uses, and optional one-redemption-per-member policy, then creates a
15-minute durable attempt without consuming the code. If rules are required,
the ephemeral rules embed links to the configured channel and records the
acceptance timestamp only after **I Agree**.

Final completion atomically claims a code use with an optimistic database
guard, writes a redemption snapshot, grants default plus code-specific roles,
and removes Unverified. Role failures compensate the code claim and any roles
added by that attempt. Success updates `MemberVerification`, preserves an
append-only `VerificationLog`, sends the configured member message, and
mirrors a branded event to the private log channel when configured.

Migration `20260729120000_discord_verification` adds the guild settings, code,
attempt, redemption, log, and member-state tables plus the
`VERIFICATION` general audit category.
`20260729150000_verification_web_control` adds the compare-and-clear web
control request fields. A `controlRequestId` acknowledgement can clear only
the revision the bot processed, so a newer dashboard save remains queued for
the next scheduler tick. Prior Unverified role IDs are retained until the bot
clears KOS's old `ViewChannel` overwrite. Both migrations must be applied
before the bot and dashboard are deployed, and the changed global
slash-command definition must then be registered.

## Telegram integration

Telegram is an interaction adapter over the existing raffle domain. The
public Next.js webhook validates Telegram's secret header, deduplicates update
IDs, links Telegram identities through expiring one-time capabilities, and
handles authorized publication and entry callbacks. `KosIdentity` is the
provider-neutral identity root and `IdentityAccount` stores stable provider
IDs. Its optional `legacyUserId` bridge preserves every existing
Discord-backed `User`, raffle, points, and wallet relation while KOS products
move toward the shared identity. `ConnectedAccount` remains the compatibility
link for current dashboard and raffle authorization.

The Telegram runtime is modular under `apps/dashboard/lib/telegram`: identity,
navigation, community, formatting, logging, and rate limiting are separated
from raffle callbacks. `raffle-screen.ts` is the one private view of a raffle;
every way in redraws it. Production uses the webhook; a guarded local polling
runner uses the same grammY handlers. Update receipts prevent replay and a
database-backed per-user window applies across serverless instances.

`TelegramCommunity` is organization-owned and points at one connected backing
guild. `TelegramRafflePublication` stores only Telegram presentation state for
an authoritative `Raffle`. Explicit provider rules live in
`RaffleEligibilityRule`; publishing alone does not change raffle eligibility.
Discord, web, and Telegram entry share the same transactional participant
mutation, while each adapter retains its own live provider checks and response
formatting.

After the authoritative Discord post succeeds, the bot idempotently creates a
Telegram publication for each active community with `AUTO_ANNOUNCEMENTS` and
queues its initial delivery. Draft, cancelled, and failed Discord publications
are not mirrored. Community raffle defaults control membership-at-entry,
membership-at-draw, reminder delivery, and winner visibility.

Communities with `ONBOARDING` receive a welcome only when a human account
actually transitions into membership. The welcome mentions that person through
their immutable Telegram user ID, then links to the private KOS identity flow.
Usernames are display metadata only. Connecting a wallet remains optional
unless an individual raffle requires one.

Scheduled Telegram side effects use `IntegrationDelivery`. Vercel queues
events and the single bot scheduler claims, retries, and delivers them. Draws
with a `DRAW`/`BOTH` Telegram membership rule recheck membership before seed
generation; an unavailable provider defers the draw rather than silently
disqualifying entrants. The integration is disabled unless
`TELEGRAM_BOT_TOKEN` is present. The webhook additionally requires
`TELEGRAM_WEBHOOK_SECRET`; `TELEGRAM_BOT_USERNAME` avoids a `getMe` lookup when
building account-link deep links.

## Deployment

- Site and bot: one server, as the systemd services `mazli-site` and `mazli-bot`,
  behind Caddy. `scripts/deploy-server.sh` builds on the Mac, copies the result,
  registers the slash commands, starts both, and goes back to the version before
  if one doesn't answer. The production origin is `https://mazli.xyz`.
- Uploads: files on that server under `UPLOAD_DIR`. Pictures are public at
  `/uploads/...`; collaboration files are only given out by their API route.
- Database: shared managed PostgreSQL/Neon. Migrations are additive Prisma SQL
  migrations under `packages/db/prisma/migrations`.
- Proof files: generated on the bot host under `PROOF_OUTPUT_DIR`, posted to
  Discord, and copied in encrypted form to PostgreSQL for tenant-authorized
  dashboard downloads. The dashboard never attempts to read the bot's local paths.

## Verification posture

GitHub `Quality` CI covers shared DB build plus bot/dashboard typecheck, tests,
and production builds on every pull request and `main` push. The
`Authenticated visual regression` workflow builds the dashboard, fills an empty
database with sample teams, and compares desktop and mobile pictures. It uses no
secrets and nothing from production.

Vitest covers public raffle policy, duplicate scheduling/variants, and the
duplicate API's tenant boundary. Additional safety nets are strict TypeScript,
Prisma schema validation, package builds, database constraints, and production
smoke checks. Playwright now covers the authenticated Communities directory and
organization Branding/X form on desktop and mobile, including committed visual
baselines. Its global setup signs a short-lived ordinary session from external
credentials and never adds a test authentication route. Draws, full eligibility
parity, and broader Discord workflows still need automated browser coverage.
An authenticated production smoke test also covers the Collab Hub landing
page, creation panel, mobile navigation, responsive overflow, and browser
console. It is intentionally non-mutating; the recommended next acceptance
pass in `docs/HANDOFF.md` exercises a controlled real collaboration lifecycle.
See `docs/HANDOFF.md` for the latest verified commands and known gaps.
