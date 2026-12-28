# Engineering Handoff

Last updated: 2026-12-28
Repository: `BFA-xx/kos-wl-bot`
Branch: `main`
Previous audited production baseline: `d079d52`

## Link pictures that survive X's crop (2026-12-28)

- In messages X shows only the middle 980 of a link picture's 1200 pixels, and in
  posts it writes the link's title over the bottom left. The raffle picture and
  `app/opengraph-image.png` now keep words and logos 150 pixels from both sides
  (`PREVIEW_SIDE` in `lib/raffle-preview.ts`).
- A wide banner still fills the top, with the name, details and logo centred under
  it. Anything narrower than 1.7:1 is shown whole beside the words.
- Raise `PREVIEW_DESIGN` when the picture's design changes: it changes the
  picture's address, so apps fetch it again. X can keep a link's old card for days.

## Off Vercel, on our own server (2026-12-27)

- The site and the bot run on one small Amazon server, as `mazli-site` and
  `mazli-bot`. `RUNBOOK.md` has the folders, checks, deploys and a new server's
  setup. Entries below that mention Vercel, EC2, pm2 or `deploy-ec2.sh` are
  history (D060).
- Deploy with `scripts/deploy-server.sh`. Pushing to GitHub no longer deploys;
  `apps/dashboard/vercel.json` turns Vercel's own builds off.
- Uploads are files on the server under `UPLOAD_DIR` (`lib/uploads.ts`), no longer
  Vercel Blob. Public pictures are at `/uploads/...`. SVGs share the site's
  address now, so every upload is sent with a sandboxing CSP.
- `raffle.koslabs.app` is dropped, with its redirect and sign-in carry-over code.
  Links to it in old Discord posts stop working when Vercel does. Banner and logo
  addresses in the database were changed to `mazli.xyz`.
- Behind a proxy `next start` builds redirects from its own address, which sent
  people to `localhost`. Use `sitePage()` (`lib/site-page.ts`) for a redirect to
  one of our own pages.
- DNS for `mazli.xyz` is on Cloudflare, "DNS only", and `www` redirects to it. The
  Telegram webhook points at `mazli.xyz`.
- Vercel does not show saved secrets, so X, Google Sheets and the Discord member
  sheet were set up again on 2026-12-28, and all three work. The member sheet's
  Apps Script calls `mazli.xyz` with `SHEETS_SYNC_TOKEN`; a new address or token has
  to be changed there too. Signing in and uploading as a real user were not tested.
- `X_CLIENT_SECRET` on the old bot had other text pasted into it, so the bot could
  not renew members' X tokens there. It is right on the new server (2026-12-28).

## What the site says about the draw (2026-12-25)

- The site says winners are picked at random, and no longer that anyone can check
  the draw. `closeAndDraw()` makes the seed when the raffle ends, and only its
  hash (the "Draw commitment") is ever shown, so nobody outside can check it.
- To bring the claim back, publish the hash before entries close and the seed and
  entry list after the draw.
- The bot's proof card and PDF still say "verifiable proof".
- The home page's first screen links to `/docs`.

## Wallet download covers one server (2026-12-25)

- `/wallet export` in Discord lists the current winners of raffles run in that
  server, with the wallet each raffle would use. It is the same rule as the
  site's Wallets page. `serverWinnerWallets()` is the only query behind it.
- Saved wallets belong to members of every community. Never list them without
  first limiting to the people who won in the server that asks.
- Each download is written to the server's log as `WALLET_EXPORT`, with who asked
  and how many winners. Downloads before this were not logged.
- `wallet.test.ts` covers a member of another server, a replaced winner, a server
  without winners and someone who is not a manager.

## Public docs at /docs (2026-12-25)

- `/docs` explains every page and command to teams and members, without signing
  in. The home page's top bar and footer link to it, and so does the team's
  Guide and help page.
- The words are in `components/docs/pages-start.tsx` and `pages-more.tsx`, one
  entry per page. A page's `id` is the address people share (`/docs#raids`), so
  don't rename one. `kit.tsx` holds the building blocks, `DocsShell.tsx` the menu
  and search, which reads the words on the page itself.
- When a button, command or setting changes, change its page here too. The
  sample posts in `samples.tsx` follow `rafflePost.ts` and `raffle-screen.ts`.
- Left out on purpose, because they are private to teams: role weights and team
  wallets. Don't write that every entry has the same odds.

## Cleaner Discord posts (2026-12-24)

- Raffle, results and raid posts use Discord's card layout (`IsComponentsV2`),
  built in `rafflePost.ts`, `winnerPost.ts` and `raidPost.ts` in
  `apps/bot/src/embeds` from `card.ts`. Such a
  message can't have `content` or `embeds`, and a post can't go back to the old
  layout once changed. Posts sent before this switch over on their next edit.
- Names on a card notify people, so winners are listed once. Discord notifies at
  most 100 people per message: results go out 80 winners at a time.
- This also fixes results with 36 or more winners, which were too long for the
  old layout and never posted (raffle 175, 38 winners).
- Typed text is on the card itself now, so `quiet()` and `plain()` keep an
  `@everyone` in a description or a name from pinging the server.
- "Verify" sits next to its step, at most 6 on a post. Enter still lists any
  step that is missing. The button ids are unchanged.
- Gold marks a live raffle or raid and the winners. The other messages lost their
  symbols and use sentence case. Proof files are named `mazli-…`.
- `RafflePreview.tsx` on the site shows the same post; change them together.
- The name above a post is the bot's nickname in that server. KOS had set it to
  "KOS"; the bot's own name is Mazli.
- Discord accepted samples of all three cards. Don't look for samples in
  #bot-signals: the bot deletes every message there (`controlChannel.ts`).

## Entry counts close with the raffle (2026-12-24)

- Members see how many entered only while entries are open and the team has not
  hidden it. `publicEntryCount()` is the one rule, for the Discord post, the
  Telegram screen, the site and its member API.
- Results posts, the proof card, PDF and embed lost the count. So did the "most
  entered" list on the shared analytics picture, except for open raffles.
- Posts and proof files sent before this keep what they said.

## One screen to enter on Telegram (2026-12-24)

- `lib/telegram/raffle-screen.ts` draws a raffle in someone's private chat. The
  group's Enter button, /raffles, a `raffle_<id>` link, Verify and Leave all
  use it, on one message. It replaces `entry-requirements.ts` and the old list
  of checks.
- Each step has its link and "Verify" side by side and is ticked off when done.
  The last one enters the person, as on Discord. Telegram can't tell whether a
  link was opened, so Verify is taken on trust there too.
- From a group, someone who never opened the bot is taken to its chat on that
  raffle. Before, they got a pop-up with nothing to press.
- `apps/bot/src/embeds/telegramPost.ts` builds the group post, the reminder and
  the results. A post stays under the 1024 characters a picture allows, and
  results that are too long end with "and N more" instead of failing.
- Times use `<tg-time>`, which shows in the reader's own time zone. The words
  inside are for old apps, so keep them true at any time ("in 2h" is not).
- Print typed text with `telegramPlain()`. Telegram links any "@name" to
  whoever has that name there, which is not the X account a step means.
- Button ids (`a:`, `tv:`, `w:`, `raffle:`) are unchanged, so old messages work.
- The site handles the taps and the bot's server sends the group posts, so
  both have to be updated.

## New name: Mazli (2026-12-24)

- The product is now called Mazli, formerly KOS Raffles. Everything people read
  says Mazli: the site, the Telegram bot, the Discord bot, downloads and
  shareable pictures. The footer, the about page and the privacy page mention
  the old name once.
- Kept on purpose: code names (`kos-` classes, `@kos/db`, `kos:` button ids, the
  `KOS` provider value, `KOS_*` settings), the community called KOS and its
  "KOS X PROJECT" titles, the "gm" and "gKOS" greetings, and KOS as the
  operator in the privacy policy. "KOS Discord" still works in
  Telegram groups, next to "Mazli Discord".
- `components/MazliLogo.tsx` holds the shapes: `MazliLogo` (wordmark) and
  `MazliMark` (the M). The second half of the M takes the theme's main colour;
  use `plain` on a fill of that colour. Shareable pictures and `DrawnArt` use the
  same shapes. Ready-made files are in `brand/`.
- The home page has a section that credits Outis as the creator, in the
  words and with the portrait from realoutis.com. Never put
  the creator's legal name or personal email on a page, in a picture or in docs;
  the privacy page now uses the handle and the support address too.
- `app/opengraph-image.png` is what a shared link to the site shows. Raffle pages
  still show their own banner.
- New servers get a neutral welcome text ("Welcome."). The database default still
  says KOS, so the bot sets its own when it makes the row; saved texts are
  unchanged.
- The home page has "Skip the busywork.", what a raffle takes by hand against
  what Mazli does. Everything there was checked against the code. It does not
  say the draw can be checked by anyone: the seed is made at the draw and only
  its hash is published, the entry list stays private, weights are known to the
  team only, and a replacement winner can be picked by hand.
- Everything people share carries a quiet Mazli logo. A shared raffle link shows
  `/r/<id>/preview` (made by `app/r/[id]/preview/route.tsx`): the project's
  banner, its name and community, and a small logo. It reads banners from this
  site's store, Vercel Blob, X and Discord only; any other banner is shown as it
  is, and so are WebP and AVIF ones, which the picture maker can't read. The
  bot's proof card and PDF end with the logo, and public Discord posts have the
  icon beside "Powered by Mazli" (`KOS.footerIcon`). Sheets and CSV files are
  left plain on purpose, because teams hand them to projects as data.
- To do when this goes live: update the Discord bot, check whether the server
  sets `KOS_BRAND_NAME` or `KOS_LOGO_URL` (they override the name and picture),
  register the Discord and Telegram commands again, and make new pictures for
  the visual check. Only the owner can rename the Discord application, the
  Telegram bot and the Google consent screen.

## Moved to mazli.xyz (2026-12-24)

- The old address and the sign-in carry-over below were removed on 2026-12-27.
- `https://mazli.xyz` is the main address. `raffle.koslabs.app` stays connected:
  `lib/old-address.ts` sends its pages and sign-ins to the same page on
  `DASHBOARD_URL`, and leaves API callers, webhooks and banner pictures alone.
  Don't remove the old domain. `www.mazli.xyz` is not connected.
- Vercel settings: `DASHBOARD_URL`, `GOOGLE_REDIRECT_URI` and
  `NEXT_PUBLIC_RAFFLE_ORIGIN` (built into the pages, so a change needs a new
  build). `APP_URL` is not set and falls back to `DASHBOARD_URL`. Bot server
  settings: `DASHBOARD_URL` and `PUBLIC_RAFFLE_ORIGIN`.
- The owner added the mazli.xyz callback addresses at Discord, X and Google.
  Discord's list was read back and has both. X and Google were not tested,
  because that needs someone signed in.
- `lib/carry-sign-in.ts` brings sign-ins over, so the move doesn't sign people
  out: mazli.xyz marks the browser, the old address signs a one-minute pass for
  that mark, and mazli.xyz swaps it for the same sign-in with the same end date.
  It is tried once per browser and stops by itself on 2027-01-01, when no old
  sign-in can be left. Then delete it, `app/api/auth/carry` and its part of
  `middleware.ts`.
- Sign-ins no longer end after 7 days (the owner's choice, 2026-12-24). Opening
  a page renews them for 400 days, the longest a browser keeps a cookie
  (`lib/session.ts`). There is no list of open sign-ins, so one can only be ended
  by signing out in that browser, or for everyone by changing
  `DASHBOARD_SESSION_TOKEN`.
- The Telegram webhook still points at the old address, which keeps answering.
- To go back: set the settings to `https://raffle.koslabs.app` again, and build.

## Terms page and Discord app verification (2026-12-24)

- `/terms` is public, like `/privacy`, and linked from the home page, about,
  sign-in and raffle pages. It is plain-language and was not written by a lawyer.
- `/privacy` now says that the Discord bot keeps each server's member list and
  saves what people post in a raid's channel while the raid is live.
- Discord asks for verification past 100 servers (the bot is in 4). It needs the
  app in a Team (can't be undone), links to both pages, and the team owner's ID.

## Raffle page: banner frame and project details (2026-12-24)

- The member raffle page and the public page share one layout,
  `components/member/RafflePage.tsx`. The art sits in a 3:1 frame, the shape
  most banners are. Under it come the name, the host, a row of facts (spots,
  prize, entered, wallet) and "About": the project's bio, the raffle's
  description and links to its website and X. The clock, steps and button are
  beside it from 1024px up. Narrower screens get one column.
- What is said about the project comes from `lib/raffle-project.ts`: the
  raffle's `externalUrl`, a "follow" step whose handle resembles the project's
  name, and the Collab Hub partner if the raffle is linked to one. Only the
  partner's logo, bio, website and X are ever read (`projectPartnerSelect`);
  notes, ratings, contacts and the Discord invite are not. Anything unknown is
  left out, never guessed.
- Hidden entry counts stay hidden, and the wallet fact shows only when the
  raffle collects or requires one.
- `RaffleArt` with `whole` uses `artFit` (`lib/art-fit.ts`): a picture close to
  the shape of its space fills it, a longer one is shown whole, and a taller or
  small one is framed at up to 1.5 times its own size, so it is never stretched
  until it looks soft. The large card on the member home page uses
  `whole="if-soft"`: it crops to fill unless that would look soft.
- A `position: relative` rule from the wide-banner change had overridden sticky
  art, moving it down and cutting it off. It no longer can.
- Pictures are stored as they were uploaded, by the dashboard and by the bot.
  Nothing yet warns a team that a picture is small.

## Follow steps are checked on X (2026-12-28)

- "Follow @name" steps typed into a raffle are now checked with X on Discord, the
  site and Telegram (D061). Before, pressing Verify was enough. Members need X
  connected to Mazli; the bots link to `/me/raffles/<id>?connect=x`, and
  connecting from there returns to the raffle.
- The switch is in the admin dashboard, at the top of X costs and in Feature
  flags. Off means members confirm follows themselves, with no X account needed.
- A check that X or our setup can't answer is saved as `x_follow_unavailable` and
  counts. A real one is `x_follow_checked`. After a "no", the same member can ask
  again after `X_RECHECK_COOLDOWN_SECONDS` (60 by default), kept in memory.
- A failed renewal of someone's X connection asks them to reconnect only when X
  answers 400. Anything else is treated as X being unavailable.
- Ended raffles keep showing the steps members confirmed under the old rule.

## Follow steps without a link, and hidden entry counts (2026-12-24)

- A raffle step typed as "Follow @name" with no link used to go straight to
  Confirm, because there was nothing to open. `raffleStepUrl`
  (`packages/db/src/raffle-steps.ts`) now works out the X link from the name. The
  site, the Discord post and the Telegram checklist all use it, so raffles
  already running get it too. It never guesses: "Follow @name on Telegram",
  "Like" or "Comment" without a link still have nothing to open.
- Step keys and hashes are still made from the link as it was saved. Changing
  that would undo confirmed steps and break buttons on posts already in Discord.
- The website makes members open a step before confirming it. Discord can't: it
  doesn't tell a bot when a link button is pressed, so there Verify works
  either way, for every community.
- "Hide entries" now also covers Telegram (the raffle screen and the message
  after entering) and the answer from the website's enter route. The team still
  sees the count.
- The bot was updated on 2026-12-24 at 10:15 UTC from main `1b00060`: 73 bot
  tests passed on the server, and it was healthy 13 seconds after the restart.
  This also brought the blank `CONTROL_CHANNEL_ID` fix. Slash commands had not
  changed, so they were not registered again.
- PRX's `raffles` channel denies the bot Read Message History. Refreshing a
  post used to fetch it first, so there it changed nothing and still counted as
  done. `editOwnPost` (`apps/bot/src/utils/ownPost.ts`) now edits by ID without
  reading, for raffle posts, raid posts and the verification panel. Old raffle
  posts are deleted by ID too. A deleted post or a closed channel is let go;
  any other raffle refresh error is tried again.
- Posts 387, 389 and 391 got their follow buttons through a direct edit before
  that fix.
- `scripts/deploy-ec2.sh` does not stop on a failed test or build before it
  restarts the bot, because the part that runs on the server has no `set -e`.
  This time the steps were run one by one instead.
- The PRX raid "chaotic order" (ended 2026-11-17) was retried on every scheduler
  tick while the bot could not post in PRX's `raids` channel. Solved since.

## Visual check on sample data (2026-12-23)

- `visual-regression.yml` no longer looks at the live site. It builds the site on
  GitHub's machine, fills an empty database with made-up teams, and compares ten
  pictures. It needs no secrets, and it checks a change before it goes live. The
  reasons are in `DECISIONS.md`, D059.
- It runs on `ubuntu-24.04`, which the pinned Playwright supports. A Mac was tried
  first, but GitHub had none free for two of three runs.
- The check had never passed. September's runs stopped because its two secrets
  were never added; December's stopped because `macos-14` was gone.
- `e2e/sample/data.ts` adds the teams. It refuses a database that is not on the
  same computer or is not empty. `e2e/sample/discord.cjs` stands in for Discord
  and is only loaded while the check runs.
- `community-experience.spec.ts` uses the Blackout theme, like the other spec.
  With Live, the communities page changes to the colours of the hour about a
  second after it opens, and settings takes its colours from the team's logo.
- The communities and settings pictures no longer have grey boxes over them. The
  boxes hid real data, and on a phone they covered the "Banner" and "About"
  labels. The top bar is hidden for every picture.
- To make the pictures again after changing a page: delete the old ones, run the
  check, and look at each `*-actual.png` it uploads before saving it.
- The pictures in `e2e/__screenshots__` show the redesign, including the calendar
  and sharing change. They were taken on GitHub on 2026-12-23 and looked at one by
  one. They hold sample data only.
- Text is drawn slightly differently on a Mac. Add `--ignore-snapshots` when
  running these tests on one, and never save pictures taken there.

## Calendar by month, and a Collab Hub calendar that fits (2026-12-23)

- The team and shared calendars switch between Week and Month. The browser
  remembers the choice. Sharing a month gives a picture and a link of that month.
- The month is four, five or six Monday weeks, as tall as the room left in the
  window. A day with more than fits says how many more; clicking it lists them
  all. On a phone the month is a block of dates with the chosen day below.
- The Collab Hub calendar was always six rows of fixed height under the totals
  and the filters, so it ran 500px past a laptop screen. It now shares the month
  grid above. In calendar view the totals are hidden, and search and filters sit
  in the calendar's own line. Its weeks start on Monday now, like the other one.
- No migration, new permission or environment variable. The bot is unchanged.
- Checked on a production build with sample data in Chromium. Not checked:
  Safari, Firefox, a real trackpad or a real phone.

## Calendar, sharing and a home page with nothing open (2026-12-23)

- The home page no longer has an empty column when nothing is open. It leads
  with the next raffle to open, else with the latest result and "Run it again",
  else with an invitation to run a first raffle (`components/team/HomeRaffles`).
  `GET /api/[org]/overview` returns the last four finished raffles as `recent`.
- Going back in the calendar used to blank it. Every step asked for a new two
  weeks and kept nothing, so the page emptied, shrank and jumped to the top until
  the answer came. `components/calendar/useCalendar` now loads fixed four-week
  blocks ahead of where you are and keeps what it has when a refresh fails.
- The calendar is as tall as the room left in the window, never taller
  (`useRoom`). Under 240px of room the page scrolls instead, because the bars
  can't be read. Narrow windows show one week. Phones show two weeks of dates and
  the raffles of the day you tap; that list can still be longer than the screen.
- One sideways flick is one week. `flicks()` tells a new flick from the glide of
  the last one.
- `/c/[slug]/calendar` is the calendar to share. It needs a KOS sign-in like the
  community page, and shows public raffles only.
- The calendar, the home numbers and Analytics have a share window
  (`components/live/ShareSheet`) that makes a picture in the browser. Nothing is
  uploaded. See `ARCHITECTURE.md`, "Shared pictures", for what must stay out.
- Browsers refuse to read a picture from a host that doesn't allow it. A banner
  on such a host is left out of the shared picture; banners uploaded to KOS are
  fine.
- `lib/winner-image.ts` now uses the helpers in `lib/share-image.ts`.
- No migration, new permission or environment variable. The bot is unchanged.
- Checked on a production build with sample data in Chromium. Not checked:
  Safari, Firefox, a real trackpad or a real phone.

## Easier community setup and whole banners (2026-12-22)

- The redesign below went live on 2026-12-22 as
  https://github.com/BFA-xx/kos-wl-bot/pull/11 (`f67ad32`). The database was not
  changed and the bot was not redeployed.
- Why the setup changed: communities were being made without a server, or with
  one but without a raffle channel, because naming one led to a settings page
  with seven tabs. `/onboarding` now goes from picking a server to the first
  raffle in four questions. How it fits together is in `ARCHITECTURE.md`,
  "Setting up a community".
- A community is only created once the bot is in its server. Someone who stops
  before that leaves nothing behind.
- Browsers inside apps open Discord over the page instead of beside it. The
  picked server is kept in the address, so going back lands on the same step.
- The team home asks for a missing server first, and for a raffle channel last
  when none of the team's servers has one. Both lead back into the setup.
- Settings, Discord servers: one "Add a server" button, and "Channels and roles"
  in each server's menu. The list of servers to add moved into the setup.
- The setup's invite link asks for Manage Channels so KOS can make `#raffles` and
  `#winners`. Teams set up before keep the permissions they gave.
- `RaffleArt` has `whole`: the raffle pages show all of a wide banner over a
  blurred copy of itself. They used to cut the ends off banners three times as
  wide as they are tall, which is most of them.
- `KOS-TEAM-GUIDE.md` and `RUNBOOK.md` pointed at a Vercel address that answers 404. They now say `raffle.koslabs.app`.
- Checked with a stand-in for Discord on a production build with sample data. Not
  checked: the real Discord window, and channels made in a real server.
- GitHub's "Member and organization visuals" check fails for reasons of its own,
  not because of any page. See the entry above.

## Every remaining page restyled (2026-12-22)

- No page uses the old layout any more. This pass covered the team pages
  (raffles list, Points, Rewards, Campaigns, Raids, Tasks, Participants, Wallets,
  Team Wallet Pool, Analytics, Reports, Team, Settings, Guide), the member pages
  (Points, Rewards, Campaigns, Communities, Tasks, History, Profile, Wallets),
  onboarding, invites, `/c/:slug`, `/connect/x/telegram` and all of `/admin`.
- Copying a raffle, starting one from a collab and editing one now open the same
  sheet, `components/team/RaffleDialog`, filled with the steps of the raffle
  builder (`BuilderSteps`). `lib/raffle-draft.ts` is the only place that checks
  and sends a raffle. The sheet opens after the page has loaded, because a portal
  drawn during hydration makes React throw.
- More shared pieces: `Figures`, `StatusBadge`, `PageTitle`, `Section` and `Empty`
  in `components/ui.tsx`; `Face` and `Crest` for people and communities; `RowMenu`,
  `PickRow`, `Toggle`, `MoreList`, `LinkTabs`, `CopyText` and `useWindowKeys`
  (focus, Tab and Escape for a window over the page) in `components/live/`.
- Changes in what the pages do, all small:
  - `/me/tasks` sends people to Points, or to the raffle a link names.
  - Confirming a task updates the points total at the top straight away.
  - `/billing` marks the plan a team is on, instead of always Free.
  - Settings says so when the Discord session has run out, with a button to sign
    in again. It used to show an empty list.
  - Telegram and picture upload errors are sentences instead of codes.
- `components/CollabCreatePanel.tsx` is not used anywhere. It was already unused
  and was left alone.
- Checked on a production build with sample data: 428 dashboard and 71 bot tests,
  the ten member, collab and community browser tests, every page in all five
  themes at 1280px and 390px for contrast, overflow and errors, and the changed
  forms, menus and windows by pressing them.
- Bot tests need `DISCORD_TOKEN`, `DISCORD_CLIENT_ID` and `DATABASE_URL` set to
  any sample value.
- Not checked: Safari, Firefox, a real phone, real banners from outside hosts, a
  real picture upload, and anything the bot does after a form is sent. The
  screenshots in `e2e/__screenshots__` show the old design and have to be made
  again once this is live, because the GitHub check compares the live site.

## Home page, blended background and interactions (2026-12-22)

- `/` is now public. Visitors get `components/landing/Landing`; signed-in people
  are still sent to their first org's dashboard or to `/me`. Every other page
  still redirects to `/login?next=`.
- The example raffle on the home page (`TryRaffle`) runs in the browser. It
  calls no API and saves nothing.
- `.kos-blend` in the root layout is the background: `--kos-blend`,
  `--kos-spark` and `--kos-deep` from the theme. It moves only when the artwork
  changes, so a page that is being read costs nothing. `/r/:id` has its own copy,
  faded to black. Bars that content scrolls under use `.kos-bar`.
- After changing `liveTokens`, copy the new values into the Live block of
  `globals.css`; `lib/themes.test.ts` fails until they match.
- Shared interactions live in `components/live/`:
  - `confirmHold()` replaces every browser `confirm()`. `HoldButton` is the same
    thing in place. Both work with a held Enter or Space, and a screen reader's
    press asks twice.
  - `WorkButton` turns into its own progress bar. It shows a tick only when it is
    given `failed`; without it the button goes straight back to its label.
  - `Handoff`, `Loading` and `Bone` draw outlines that dissolve into the content.
    They only fade, because a transform would trap a page's pinned bar.
  - `usePop` makes menus grow out of what opened them. `SearchField` opens out of
    a square button. `CardStack` and `useThrow` are the cards that can be thrown.
    `Magnet` pulls anything marked `data-magnetic` towards a mouse.
- The sign-in page no longer says anyone can check a draw. The seed is made when
  the draw runs and only its hash is published, so that was not yet true.
- Checked on a production build with sample data: 424 dashboard and 71 bot
  tests, the six member and collab browser tests, the home page by mouse, touch
  and keyboard, and the main screens in all five themes at desktop and phone
  sizes. The blend made no measurable difference to load time or frame rate.
- Not checked: Safari, Firefox, a real phone, and real banners from outside
  hosts. The screenshots in `e2e/__screenshots__` still show the old design.

## Live theme and movement (2026-12-22)

- Live is the default theme. `lib/live-colour.ts` works out twelve
  theme variables from a picture, with lightness fixed so text stays readable; its
  test checks every hue. `lib/live-paint.ts` applies them. A screen says what
  it shows with `<LiveColour src name />`; with no artwork the colours follow
  the hour. The last colours are kept in `kos-live` for the next page.
- An old saved "dark" now opens as Live. The four fixed themes are unchanged.
- Banners are read in the browser through a canvas. If an image host does not
  allow that, the colours come from the project's name.
- `DrawnArt` draws a picture from the project's name when there is no banner or
  it fails to load.
- `RaffleDeck` on the member home is a stack of raffles to drag, swipe or step
  through. `EntryTicket` lands after entering. `Rolling` animates numbers and
  gives screen readers the plain text. All movement stops with the system's
  reduced motion setting.
- `/r/:id` takes the artwork's accent, but its background stays black.
- The login page was rebuilt, so it is no longer in the earlier layout.
- Not checked: real banners from outside hosts, and Safari and Firefox.

## Collab Hub (2026-12-22)

- `CollabHub`, `CollabDetail` and `CollabMedia` use the new layout. Requests,
  permissions, the saved view (`kos-collab-view:<slug>`) and the ten
  `?tab=` names on the detail page are the same.
- The numbers at the top filter the list. Table columns now start with status,
  spots and host. Phones get a list instead of the table, and the board has a
  status menu there because dragging does not work by touch.
- The row menu renders in `document.body`, since the table would cut it off.
- Fixed: in the spots and date cells, Escape saved the typed value, and a cell
  could write an old number over a teammate's newer one.
- Display names only: "Wallets Submitted" reads "Wallets sent", and submitted
  wallets read "Sent". The stored statuses are unchanged.
- `CollabCreatePanel.tsx` is not used anywhere and was left alone.
- `e2e/member-and-collab.spec.ts` was checking for text that had already left
  the page. It now matches, and passes on sample data without comparing
  pictures. The saved pictures in `e2e/__screenshots__` show the old design.
- The visual regression workflow runs against `raffle.koslabs.app`, so it will
  fail on the redesign's pull request until that is live. Update the pictures
  after release.
- Not checked: a real signed-in team, uploading a file, and reading a project's
  X profile.
- Still in the earlier layout, with the new colours and font: community pages
  (points, rewards, campaigns, raids, tasks, participants), wallets, analytics,
  reports, settings, member earn and profile pages, onboarding, `/c/:slug` and
  admin.

## Raffle pages (2026-12-22)

- `/r/:id` uses the member raffle layout, always dark. `PublicEntry` in
  `components/public/` shows the static steps to visitors and the live checks
  once someone signs in.
- The team raffle page is titled by project and puts a failed post or held
  results first. On phones the order is winners, actions, entries, Telegram.
- `RaffleActions`, `ParticipantsLive`, `TelegramPublicationManager` and
  `NewRaffleModal` were restyled; their requests and permissions are the same.
- The team wallet window now renders in `document.body`. Inside `.kos-fade`, a
  fixed window is placed against the page and can open off screen.
- Checked in all four themes, including reserving team wallets.

## Team screens (2026-12-22)

- The team home (`components/team/TeamHome.tsx`) opens with what is waiting for
  the team: failed Discord posts, held results, winners without a wallet,
  missing banners, task and raid proofs, and rewards. `GET /api/[org]/needs`
  returns them, each checked against the member's permissions; the wording is
  in `lib/team-needs.ts`. A failed post is read from the bot's `PUBLISH_FAILED`
  log line, so changing that line's prefix hides it here.
- `/[org]/raffles/new` is a four-step builder with Website, Discord and
  Telegram previews. The rules are in `lib/raffle-draft.ts`. The Discord and
  Telegram previews copy the bot's layout by hand, so change them together with
  `rafflePost.ts` and `telegramService.ts`.
- An unfinished raffle is kept in the browser only. A `DRAFT` row in the
  database is picked up and posted by the bot, so it cannot be used for saving.
- `?from=:id` starts from a past raffle and publishes through the existing
  duplicate route. `NewRaffleModal` is still used by the Duplicate menu and the
  Collab Hub.
- `/[org]/calendar` shows two weeks of raffles, raids and campaigns from
  `GET /api/[org]/calendar`. (Phones got a list of days until 2026-12-23.)
- Search is a dialog on Cmd/Ctrl+K and `/`, backed by `GET /api/[org]/search`.
  The Collab Hub keeps `/` for its own search, and now reads `?q=`.
- No migration, new permission or environment variable.
- Checked with sample data in a separate copy, not signed in to a real team.
  The Playwright specs were not run.

## New member screens (2026-12-22)

- `/me` is now a home screen: the raffle closing soonest that can still be
  entered, then the member's other raffles, unclaimed wins first. The old
  profile page moved to `/me/profile`. `/me?x=...` still forwards there, and X
  linking, the entry checks and most Telegram buttons point to it directly.
- Member navigation is four tabs (`lib/me-nav.ts`), a bar at the bottom of the
  screen on phones. Sign out and the team dashboard link are on the profile
  page there.
- `/me/raffles` is a filtered list. Each raffle has its own screen at
  `/me/raffles/:id`, with one list of steps and the enter button. Links using
  `/me/raffles?raffle=:id`, including those already sent by the bots, forward.
- A winner sees a card they can share as an image. `lib/winner-image.ts` draws
  it in the browser; it carries no username and no wallet.
- `GET /api/me/tasks` also returns upcoming raffles and the member's own win.
  `?raffle=N` returns the whole raffle and answers 404 for drafts.
- Fixed: `/me` and `/me/history` counted a win as soon as it was drawn, even
  while the team held the results. Use `memberWinWhere` from
  `lib/member-raffles.ts` for any member-facing query on winners.
- Not built, because the data does not exist yet: ticket numbers, the live
  draw, and the "check this draw" page. The last one needs the draw seed
  committed when the raffle is posted; today the bot creates it at draw time.
- `lib/telegram/raffles.ts` still links "Connect profile" to `/me`. The home
  screen shows a Connect Telegram prompt, so it still works.

## Four themes, Geist and the grouped sidebar (2026-12-22)

- The dashboard has four themes: Blackout (default), Daylight, Oxblood and
  Cobalt. The picker in the header replaces the sun/moon toggle. A saved
  `kos-theme` of `dark` or `light` still works, as Blackout or Daylight.
- Colours live in `apps/dashboard/app/globals.css` under `[data-theme]`.
  `tailwind.config.ts` points `white`, `blue`, `amber`, `red` and the other
  stock colours at them, so existing classes follow the theme. Use an arbitrary
  value such as `text-[#fff]` for a colour that must not change.
- To add a theme, add it to `lib/themes.ts` and add its block in `globals.css`.
  `lib/themes.test.ts` fails if any text falls below 4.5:1.
- Geist replaces Inter through the `geist` package. The team sidebar is grouped
  in `lib/org-nav.ts`; every earlier page is still linked.
- `/r/:id` stays dark for every saved theme.
- The visual baselines in `apps/dashboard/e2e/__screenshots__` predate this
  change and need regenerating. The Collab Hub fixture in
  `member-and-collab.spec.ts` also lacks `attachments`, `fcfsSpots` and
  `raffle._count`, which the page now reads.

## Manual raffle replacements (2026-11-09)

- On an ended raffle, a team member with `raffle:reroll` can open **Reroll →
  Choose a replacement**, select the current winner and search by entrant
  username or user ID. Discord managers can use `/raffle reroll` in single
  mode with both the winner and replacement users supplied.
- Selection preserves the winner's slot, excludes current winners and blacklisted
  entrants, checks applicable Telegram draw rules, and records the team member
  in the guild audit. Held results stay private. Public results, proof and
  announcements present a manual replacement like any other winner; only the
  team dashboard and audit log mark it as team-selected. Random rerolls keep occupied
  slots when the supply of new entrants runs out.
- Release order: take and verify a restricted production database backup,
  apply `20261109090000_manual_raffle_replacements`, deploy the EC2 bot with
  `scripts/deploy-ec2.sh` (the Discord command signature changed), then deploy
  the Vercel dashboard. Check scheduler health and verify the production alias
  points to the new dashboard deployment. Use a test raffle for the signed-in
  replacement and held-publication smoke checks.
- The release source excludes the separate in-progress Telegram raffle menu
  edits and `.gitignore` change. The menu edits have TypeScript errors in the
  original working tree. The desktop sandbox blocked the production SSH
  connection and local PostgreSQL shared memory. The Vercel production alias
  still reported `fdae8ee` when checked.

From a terminal with production access, copy the new migration into the EC2
checkout after taking the backup, verify that it is the only pending migration,
then run `pnpm db:migrate:deploy` on EC2 with its production database connection.
From the isolated release checkout on the Mac, run `./scripts/deploy-ec2.sh`.
Once its health check passes, verify the linked Vercel project is
`kos-wl-bot-dashboard-3a8x`, then run `vercel deploy --prod` from the release
checkout and verify the production alias.

## Telegram Start Here welcomes (2026-09-04)

- Welcome and onboarding messages can be routed independently from raffles by
  running `/welcometopic` inside the community's **Start Here** forum topic.
- The setting is stored as `welcomeTopicId` in the existing
  `TelegramCommunity.defaultRaffleSettings` JSON. `show` reports the current
  destination and `clear` restores main-chat delivery; no migration is needed.
- `chat_member` updates contain no topic name, so the one-time in-topic command
  is required. Welcome delivery falls back to the main chat only when the saved
  topic is closed, deleted, or topics are disabled.
- The Telegram group-admin command menu must be re-registered after deployment.

## Released to production (2026-09-03)

Commit `8d9fd43` is live. Both Vercel production projects built and
`raffle.koslabs.app` is aliased to the new deployment; `./scripts/deploy-ec2.sh`
passed all 34 bot tests on the box, rebuilt the database client and bot,
registered nine Discord commands, and restarted PM2 to a healthy
`ok/ready/lastTickOk` with three guilds. The restart count did not climb
afterwards, so the shared-package change did not crash-loop the bot.

Telegram command scopes were re-registered from the box: 14 private and 15
group-admin, the latter now including `raffletopic`. `getWebhookInfo` reports the
correct URL, zero pending updates and no error.

Note on smoke tests: `/api/me/*` returns the middleware's
`{"error":"unauthorized"}` for signed-out requests whether or not the route
exists, so a 401 there proves nothing about a new route being live. Confirm a
release by checking the production alias resolves to the new deployment id
instead.

Still unverified, and needing a human in Telegram: the raffle card checklist
against a real tap, and a raffle posting into a configured topic — including the
case where that topic is deleted and the post should fall back to the main chat.

## KOS raffle topics in Telegram (2026-09-03)

- Raffle messages can now be routed to one forum topic per community. The thread
  id lives in `TelegramCommunity.defaultRaffleSettings.raffleTopicId`, so the
  feature needs no migration.
- `/raffletopic` inside a topic sets it, `clear` restores the main chat, `show`
  reads it. All three require live Telegram admin status plus `settings:edit`.
- The post, the reminder and the results send with `message_thread_id`; the edit
  path that refreshes a live raffle post correctly does not.
- A deleted or closed topic falls back to the main chat instead of exhausting the
  delivery's eight retries. Unrelated failures still surface to the retry logic.
- This changes `packages/db` and `apps/bot`, so it needs an EC2 deploy as well as
  Vercel. Register commands again as `raffletopic` joins the group-admin scope.
- Verified locally: typecheck across all three packages, 17 database tests, 34
  bot tests, 162 dashboard tests, both builds, Prettier on the touched files, and
  `git diff --check`. Bot tests need the CI env vars from
  `.github/workflows/quality.yml`; without them the whole bot suite fails on
  "Invalid environment configuration" regardless of the change under test.

## KOS web parity and Telegram raffle eligibility (2026-09-03)

- The KOS member economy is now readable on the website. `KosPointTransaction`,
  `KosReferral` and Telegram community access were written only by KOS Bot and
  visible only in Telegram; `GET /api/me/kos` and the `/me` and `/me/points`
  surfaces now read the same identity-keyed rows through the unique
  `KosIdentity.legacyUserId` bridge. The global KOS total is labelled distinctly
  from the per-community `PointsLedger` balance the rewards store spends.
- Collapsing `KosPointTransaction` into `PointsLedger` was considered and
  rejected: `PointsLedger` requires a non-null `userId`, and a Telegram-first
  identity has no Discord `User` row, so those members could not be represented.
- Notification preferences gained write parity through
  `PATCH /api/me/kos/notifications`, which upserts the row Telegram's
  `/notifications` toggles. The key vocabulary lives in `lib/kos/notifications`
  and both surfaces read it, including the `notify:` callback regex.
- Telegram raffle cards now show eligibility before the member taps Enter.
  `lib/telegram/raffle-access.ts` is one evaluation shared by the card and the
  entry button, so they cannot disagree; `enterFromTelegram` consumes it instead
  of re-deriving the checks inline.
- Leaving a raffle worked on Discord and the web but not Telegram. `removeWebEntry`
  now sits beside `recordWebEntry` in `lib/raffle-entry.ts` and backs both.
- Raffle cards show relative countdowns instead of raw ISO timestamps, the list
  pages beyond its first ten, and `/entries` reports wins.
- Verified locally: dashboard typecheck, 162 tests across 43 files, Prettier,
  the production build, and `git diff --check`.

## KOS Telegram guided onboarding and private admin console (2026-09-03)

- The focused continuation guide is `docs/CLAUDE-HANDOFF-TELEGRAM.md`. Read it
  before changing Telegram identity, onboarding, approvals, admin privacy,
  raffle publication, or command registration.
- KOS Bot now has a resumable five-step private onboarding flow: welcome,
  Telegram verification, KOS identity, optional profile/wallet connections,
  review, and submission. Approval remains the boundary for onboarding points
  and referral completion.
- Submitted access requests privately notify current Telegram administrators
  who also hold KOS `member:manage`. Notifications are deduplicated through an
  organization audit marker and link directly to the private approval queue.
- A member who leaves a connected Telegram group can run `/start` again and
  choose `Apply again`. The same KOS identity and history are preserved while
  that community membership receives a new pending review cycle. Banned,
  active, and already-pending memberships cannot use the restart action.
- Connected communities can enable `GREETINGS`. Human group messages containing
  standalone `gm` or `gKOS` tokens receive a direct `gKOS🖤` reply. The handler
  ignores private chats, bots, commands, unconnected groups, and embedded text
  such as `programming`, with per-user and per-chat flood limits.
- Failed Telegram raffle entry no longer collapses multiple requirements into
  a repeated alert. KOS Bot sends the member a private, named gate checklist
  with deduplicated KOS task/wallet actions and a callback to retry the same
  entry after the existing click-and-attest requirements are complete.
- Group welcomes remain public and tag the actual entering account, but adapt
  their copy for incomplete, pending, approved, and rejected members. Approval
  data, reviewer controls, and quick-raffle/settings setup remain private.
- `/approvals`, `/quickraffle`, and `/settings` work directly in the bot DM and
  as group shortcuts that delete the triggering command before moving to DM.
  Telegram has no Discord-style ephemeral group message; private chat is the
  deliberate equivalent.

## KOS Telegram bot Phase 1 (2026-09-02)

- Commit `e8f4732` establishes the central KOS Telegram bot foundation without
  importing Mintooor logic or duplicating KOS Raffle. grammY handlers are split
  into identity, navigation, community, formatting, logging, and rate-limit
  modules; production keeps the secure webhook and local development gains a
  guarded polling runner.
- `KosIdentity` and `IdentityAccount` provide an immutable-ID, provider-neutral
  identity root with a nullable bridge to the existing Discord-backed `User`.
  Telegram `/start` can now create an identity before product-account linking;
  existing raffle, wallet, points, and organization relations are unchanged.
- `/start`, `/menu`, `/profile`, and `/admin` add private inline navigation and
  validated deep links. Authorized join welcomes tag the entering member by
  Telegram user ID even when no username exists. KOS community configuration
  now exposes the broader Phase 1 feature-flag vocabulary.
- Additive migration `20260901213000_kos_identity_phase1` was applied with no
  rollback marker after validating a restricted PostgreSQL 18 custom backup at
  `~/.codex/backups/kos-raf/2026-09-02-kos-telegram-phase1/pre-kos-telegram-phase1.dump`
  (93,456,588 bytes, 547 entries, SHA-256
  `3b9d5b51ef7284a3f69cbcb023bd324d2b089233a69408593d5127a73467a85b`).
  Existing counts remained 259 users, 41 connected accounts, one Telegram
  community, and one Telegram raffle publication; all three new tables were
  empty immediately after migration.
- Local verification passed Prisma validation, database build/typecheck and 16
  tests, bot build/typecheck and 28 tests, dashboard typecheck/build and 117
  tests, targeted identity/deep-link tests, and `git diff --check`. GitHub's
  `Typecheck, test, and build` check and both Vercel projects succeeded.
- The EC2 deploy rebuilt the shared database client, passed all 28 bot tests,
  registered nine Discord commands, restarted PM2, and returned `ready: true`
  with a successful scheduler tick. Telegram reports zero pending webhook
  updates, no webhook error, and KOS Bot remains an administrator of the KOS
  group.
- Telegram display metadata now identifies **KOS Bot**. The global command menu
  contains `start`, `menu`, `profile`, `admin`, `chatid`, and `raffle`. The KOS
  community enables onboarding, raffles, announcements, automatic raffle
  delivery, and membership checks.
- Live route canaries returned `401` for an unsigned Telegram webhook and the
  unauthenticated community API, plus `307` for signed-out Settings. No fake
  Telegram identity, member join, or production raffle was created; the next
  real `/start` and human join are the final user-visible acceptance checks.

## Telegram automation follow-up (2026-09-01)

- A successful authoritative Discord raffle post now idempotently creates and
  queues a Telegram publication for every active connected community with
  `AUTO_ANNOUNCEMENTS`. Drafts, cancelled raffles, failed Discord posts, and
  existing Telegram publications are skipped.
- Telegram community Settings expose live feature toggles. New connections
  default to onboarding, automatic announcements, and membership checks.
- A `chat_member` transition into an authorized community with `ONBOARDING`
  welcomes human members with KOS profile and private bot links. Telegram link
  completion explains that a wallet is needed only when a raffle requires it.
- The production KOS community can enable this follow-up without a migration;
  it reuses the Telegram foundation tables and durable EC2 delivery worker.

## Telegram integration release (2026-09-01)

- Commit `9da40e1` adds the Telegram raffle foundation: secure one-time account
  linking, organization community registration, existing-raffle publication,
  callback entry, explicit membership eligibility rules, durable webhook
  receipts, and retryable lifecycle deliveries.
- Entry and participant counters now use one shared transaction for Discord,
  web, and Telegram. Winner selection rechecks draw-time Telegram rules and
  stops safely when the provider cannot be verified.
- Additive migration `20260901120000_telegram_integration_foundation` was
  applied before either runtime changed. A protected custom-format production
  backup was validated first at
  `~/.codex/backups/kos-raf/2026-09-01-telegram/pre-telegram-integration.dump`.
  Existing counts remained 250 users, 168 raffles, and 34 connected accounts;
  all new Telegram tables were empty after release.
- Local verification passed: Prisma validation, root typecheck, 151 tests (14
  database, 28 bot, 109 dashboard), the production dashboard build, targeted
  Telegram tests, and `git diff --check`. The GitHub `Typecheck, test, and
build` workflow also succeeded for `9da40e1`.
- Both Vercel statuses succeeded for `9da40e1`:
  `Vercel - kos-wl-bot-dashboard` and
  `Vercel - kos-wl-bot-dashboard-3a8x`. Production canaries returned `307` for
  signed-out dashboard pages, `401` for the unauthenticated Telegram community
  API, and `503 telegram_not_configured` for the public webhook.
- `./scripts/deploy-ec2.sh` passed all 28 bot tests, rebuilt the database client
  and bot, registered nine global commands, restarted PM2, and returned
  `ready: true` with three guilds and successful scheduler/member-sync health.
- Telegram remains intentionally inactive until protected production values
  are supplied. Vercel needs `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, and
  `TELEGRAM_WEBHOOK_SECRET`; EC2 needs the bot token and username. Afterward,
  register the production webhook with Telegram using the Vercel secret and
  allow `message`, `callback_query`, and `chat_member` updates.
- This release covers the first production slice, not the full Telegram
  roadmap. Quick raffle creation, a Mini App, and later growth features remain
  future phases; onboarding automation is covered by the follow-up above.

## Current state

Phase 3 is implemented through S2.5:

- S1: Discord-backed participant account, `/me`, X OAuth linking, history.
- S2: reusable task definitions/completions, org builder/review queue, raffle
  task gates, bot inline Discord-task verification.
- S2.5: web raffle entry/leave and gate checklist, member wallet CRUD,
  community directory/pages, winner/result/announcement notifications, member
  login routing.
- Follow-up: database-backed bot heartbeat and Billing hidden from org nav.
- Product UI refresh slices 1 and 2 are committed, pushed, and deployed.
- S3/S4 first slice is committed, pushed, migrated, and deployed: task points
  ledger, org/member points pages, role-weight manager, weighted raffle
  toggles, entry weight snapshots, and deterministic weighted draws.
- S3 rewards/points-channel slice is committed, pushed, migrated, and deployed:
  configurable Discord points channels, web reward store/management, and
  Discord commands for points, tasks, and rewards.
- The first S3 Campaigns slice is committed, migrated, command-registered, and
  deployed across both Vercel dashboards and the EC2 bot.
- Raids are deployed with Discord proof collection, reward roles, the
  established raffle-style start ping choice, and a per-server default Raid
  channel in organization Settings. The mistakenly introduced standalone Ping
  workspace has been removed from production.
- Anonymous raffle sharing and configuration-only duplication are committed,
  pushed, and deployed on the production dashboard.
- Raffle management lists, details, public share pages, and search now expose
  the recorded individual host while retaining community context.
- Member-aware community discovery and optional community X branding are
  migrated and deployed.
- Organization-scoped member activity pages and community-branded Discord
  completion output are implemented and verified.
- The member Raffles tab now includes read-only ended history, and team raffle
  deletion is implemented through the database-mediated bot cleanup flow.
  Both dashboard projects and the EC2 bot are deployed.
- Phase 4 Collab Hub is implemented, migrated, committed, pushed, and deployed.
  Production migration `20260713100000_collab_hub` was applied on 2026-07-13,
  both Vercel dashboard projects report a successful deployment, and the EC2
  bot is healthy in two guilds.
- Collab Hub is populated from existing KOS raffle history: 50 eligible ended
  raffles are linked into 34 completed partner collaborations. Fourteen are
  multi-raffle groups, with same-partner GTD/FCFS rounds combined. Its
  responsive workspace polish and scroll-dismiss workspace switcher are
  deployed on the dashboard.
- Collab Hub history presentation is hardened and deployed: organization
  ownership is no longer shown as the collaboration host, imported records use
  the admin who created/hosted their attached raffle, completed/activity
  analytics cover all time, Completed is the third board column, generic
  partner labels are removed, and attached raffle media uses complete 16:9
  display with branded fallbacks for unavailable historical assets.
- The KOS production Collab Hub now links every retained raffle record. All 57
  ended raffles and both cancelled NUTSY repost attempts are attached to a
  collaboration (59/59 retained records); empty and test-era ended raffles were
  included on the owner's explicit request. Empty/cancelled records contribute
  zero WL allocation, KUON's early raffle is attached to the existing KUONnft
  collaboration, and the cancelled retries are attached to NUTSY instead of
  creating duplicate partner records.
- New hosted raffles now enter Collab Hub automatically after Discord accepts
  the post. Discord attachment banners are made durable before publication,
  history import has an explicit exceptional-row preview, Active is a real
  pipeline filter, and deletion removes untouched auto-created Hub residue.
- Robinhood Chain (`RH`) is deployed as a first-class wallet chain across team
  raffle create/edit, member web/Discord registration, eligibility, winner
  collection, duplication, and exports.
- Full-size raffle banners now fill responsive media boxes edge-to-edge with
  `object-cover`, and Collab Hub chain labels derive from every linked raffle
  instead of relying on the optional partner chain field. The public raffle
  surface also owns a stable dark-theme boundary, preventing saved light-theme
  preferences from turning only its lower cards white. Its dynamic-height root
  and dark document canvas also prevent a white tail below the footer on
  mobile. All are deployed.
- Public banner, navigation-theme, and winner-chain hardening is implemented
  and deployed. Legacy internal `/r/:id/banner` URLs
  are canonicalized to `https://raffle.koslabs.app`, new Discord banners use
  stable `PUBLIC_RAFFLE_ORIGIN`, public-to-dashboard client navigation carries
  the dark document state, and every winner wallet surface now enforces the
  raffle's configured chain instead of using an unrelated first profile.
- User-facing product headings and default brand text now say **KOS Raffles**
  instead of **KOS WL Bot**. Internal package, process, and repository names
  remain unchanged for deployment compatibility.
- Branded public raffle references are implemented and deployed:
  `/r/:community-x-:project-:id` is canonical, while numeric and stale branded
  links permanently redirect without a schema migration.
- Authenticated production visual regression now also covers Member Raffles
  and Collab Hub with deterministic API fixtures on desktop Chromium and Pixel 7. Four reviewed baselines are committed, and the standard gitignored auth
  state is reusable without an extra storage-state environment override.
- Wider-rollout bot hardening is deployed: nine slash commands are globally
  registered, configured manager roles can use the manager surface without a
  conflicting Discord visibility gate, scheduler work is bounded, concurrent
  outcomes are atomically claimed, onboarding has `/config diagnose`, and the
  deploy script now fails unless tests, build, registration, PM2, and a real
  scheduler tick succeed.
- Team Wallet Pool is committed, migrated, and deployed across both Vercel
  dashboard projects and the EC2 bot. Production uses the source-aware
  community/team export and reservation lifecycle added in `f733761`.
- The Team Wallet multi-chain import follow-up is committed, migrated, and
  deployed across both Vercel dashboard projects and the aligned EC2 runtime.
- The Team Wallet Pool mobile optimization is deployed across both Vercel
  dashboard projects. Mobile uses wallet cards and 25-row pages while desktop
  retains the 100-row table; the multi-chain importer is touch-sized and has
  no horizontal overflow at the authenticated production phone viewport.
- Collab Hub Spreadsheet Edition and its non-redesign refinement are migrated
  and deployed. Table remains the default inline-editable tracker, with Board
  and Calendar views, GTD/FCFS spots, host/status controls, document
  links/uploads, linked raffle winners/proofs, wallet exports,
  sorting/filtering, and row/bulk actions. Existing raffle and bot automation
  remains the source of truth.

## Team Wallet Pool — production release 2026-08-01

### Delivered

- Added one default organization-owned pool with future-ready pool membership,
  priority, tags, fill-batch, and usage-history records. Wallets use the shared
  AES-256-GCM envelope and a globally unique normalized SHA-256 address
  fingerprint, so the same address cannot be added to another Team Wallet
  Pool even when ciphertext differs.
- Added **Team Wallet Pool** to organization navigation. Every active team
  member can import, search, view, enable/disable, and delete their own
  validated Ethereum, Base, Robinhood, Solana, or Bitcoin wallets. Owners and
  built-in Admins can manage wallets for every active team member.
- CSV/TXT and pasted imports support a default chain or `chain,address` data,
  enforce a 1 MB request limit and 5,000-wallet batch limit, normalize every
  address server-side, report row-level failures, and keep addresses out of
  audit metadata.
- Added pool metrics for total/available/reserved/disabled wallets, active team
  members, most-used wallets, and the most-active team member. Each wallet has
  raffle-linked project/date/status history.
- Added `team-wallet:fill`. Existing built-in Owner, Admin, and Collab Manager
  roles receive it through the additive migration; custom roles remain
  unchanged. Only this permission can open or confirm the completed-raffle
  fill flow.
- Added Round Robin (default), Random, and Priority selection. Round Robin
  rotates one wallet per eligible member and resumes after the previous fill's
  last owner; per-member wallet order prefers least-used/oldest-used records.
  Priority consumes wallets in the Admin-arranged team order. Selection is
  serializable/retried and atomically reserves the complete requested set; it
  never partially fills an under-capacity raffle.
- Completed raffle details now provide the two-click **Fill Team Wallets**
  flow: open confirmation, review Required/Community/Reserved/Need/Available
  counts and mode, then confirm. Only Available, raffle-chain-compatible
  wallets not already present in the unique community export are eligible.
- Cancelled raffles with reservations expose an Admin-only release action.
  Usage history becomes Released and wallets return to Available. Bot-mediated
  permanent raffle deletion also releases reservations before the raffle's
  cascading records are removed, preventing stranded Reserved wallets.
- Winner CSV and Excel exports now append active Team Pool reservations after
  community wallets and include a `Source` column with `Community` or
  `Team Pool`. The existing collaboration workbook shape is unchanged.

### Verification

- Placeholder-database Prisma validation — passed.
- A disposable local PostgreSQL database applied all 32 migrations from empty,
  including `20260801120000_team_wallet_pool`; migration status was current and
  schema diff reported no drift, and the temporary database was removed
  afterward.
- DB, bot, and dashboard TypeScript checks — passed.
- Full workspace tests — passed: 9 DB, 28 bot, and 84 dashboard tests (121
  total), including round-robin/priority/deduplication, confirmation counts,
  permission boundaries, and workbook Source coverage.
- Full workspace typecheck and build — passed. The dashboard production build
  emitted the Team Wallet Pool page and all five new API route surfaces.
- `git diff --check` passed before the application commit.

### Production release evidence

- Application commit `f733761` (`feat: add team wallet pool`) was pushed to
  `origin/main`.
- Before the migration, the production bot was healthy and Prisma reported all
  31 existing migrations current. The new source was then synced to EC2 without
  restarting the runtime, where Prisma reported exactly
  `20260801120000_team_wallet_pool` pending.
- A restricted custom-format logical backup was created before the migration at
  `/home/ubuntu/backups/kos-neon-pre-team-wallet-pool-20260801T080816Z.dump`.
  It is 41,985,544 bytes, mode `600`, has SHA-256
  `3ff9c3196471274ed4514a02c7a279992dcff17217ad0cfa32ddc2266dfbbbb2`,
  and `pg_restore --list` reads 459 archive entries.
- Additive migration `20260801120000_team_wallet_pool` was applied from the EC2
  production connection before either runtime changed. Prisma then reported all
  32 migrations current.
- Production database canaries found the completed migration row and zero rows
  in each new customer-data table. All nine existing built-in Owner, Admin, and
  Collab Manager system-role records received `team-wallet:fill`; no other
  system role received it.
- `./scripts/deploy-ec2.sh` passed all 28 bot tests, rebuilt the DB and bot,
  registered nine global commands, and restarted PM2 process `kos-bot` as PID
  `252115`. Rechecked health returned `{"ok":true,"ready":true,"guilds":2}`
  with a successful scheduler tick, and Prisma remained current.
- Both connected Vercel statuses succeeded for `f733761`:
  `Vercel – kos-wl-bot-dashboard` and
  `Vercel – kos-wl-bot-dashboard-3a8x`.
- Production route canaries on `https://raffle.koslabs.app` return `307` to the
  signed-out login flow for `/kos/team-wallet-pool` and `401`, not `404`, for
  `/api/kos/team-wallets` and `/api/kos/raffles/1/team-wallets`. The public
  `kos-wl-bot-dashboard.vercel.app` compatibility domain also responds with
  authentication boundaries.
- The exact `kos-wl-bot-dashboard-3a8x` deployment URL is successful and
  protected by Vercel SSO. Its historical naked
  `kos-wl-bot-dashboard-3a8x.vercel.app` alias returns `404`; it is not the
  production origin and should be removed or reassigned in Vercel if it is
  still intended as a public compatibility alias.
- No live wallet, fill, export, or release record was created as a production
  canary, and authenticated manager visual QA was not run. This avoided adding
  or reserving team wallet data solely for deployment testing.

### Multi-chain wallet import follow-up — production release 2026-08-01

- Replaced the single Default chain selector with a compact multi-select for
  Ethereum, Base, Robinhood, Solana, and Bitcoin. Plain pasted/uploaded wallet
  rows are assigned to every selected chain in one action.
- Every address must validate on every selected chain before it is saved. This
  supports the common Ethereum/Base/Robinhood EVM combination without silently
  claiming that an EVM address is valid on Solana or Bitcoin.
- Existing `chain,wallet_address` and header-based CSV imports remain
  compatible. An explicit row chain overrides the UI selection, and repeated
  explicit rows for one compatible address merge into one chain set.
- Each globally unique address remains one Team Wallet record with one owner,
  reservation state, usage count, and history. Re-importing an active wallet
  for the same pool owner expands its chain set; an address owned elsewhere is
  still rejected by the database-wide duplicate boundary.
- Added additive migration `20260801150000_team_wallet_multi_chain`. It keeps
  the original `chain` as a backward-compatible primary value, adds a
  `WalletChain[]` set, and backfills existing records from their primary chain.
- Available-wallet counts and fill selection now match when any wallet chain
  intersects the raffle configuration. CSV/XLSX export chooses the raffle's
  first configured compatible chain. Empty chain sets created by an older
  runtime during rollout fall back to the primary chain.
- The wallet table renders all enabled chains as compact labels, and import
  success feedback distinguishes newly added wallets from existing wallets
  whose chain coverage was expanded.

Follow-up verification:

- Focused multi-chain parser, import API, raffle preview, and workbook tests —
  18 passed.
- Full workspace tests — 9 DB, 28 bot, and 92 dashboard tests (129 total).
- Full workspace typecheck and production build — passed; the Team Wallet Pool
  page and APIs were emitted successfully.
- Placeholder-database Prisma validation and `git diff --check` — passed.
- A disposable local PostgreSQL database applied all 33 migrations from empty,
  reported current migration status, and produced no Prisma schema diff. The
  new migration row and enum-array column were present, and the database was
  removed afterward.

Follow-up production release evidence:

- Application commit `75faa5c` (`feat: support multi-chain team wallets`) was
  pushed to `origin/main`.
- Before the migration, production Prisma reported all 32 existing migrations
  current, the EC2 bot was scheduler-ready, and Team Wallet counts were zero.
  The release source was synced without restarting the runtime, where Prisma
  reported exactly `20260801150000_team_wallet_multi_chain` pending.
- A restricted custom-format logical backup was created before the migration at
  `/home/ubuntu/backups/kos-neon-pre-team-wallet-multichain-20260801T085954Z.dump`.
  It is 42,005,049 bytes, mode `600`, has SHA-256
  `bc74e5d7d5910b2e686a8d0a2f2da2b57b90edc35b54dc7df40fcc305bab42de`,
  and `pg_restore --list` reads 503 archive entries.
- Additive migration `20260801150000_team_wallet_multi_chain` was applied from
  the EC2 production connection before the runtime restart. Prisma then
  reported all 33 migrations current; the migration row exists and no Team
  Wallet record is missing its chain set.
- `./scripts/deploy-ec2.sh` passed all 28 bot tests, rebuilt the DB and bot,
  registered nine global commands, and restarted PM2 process `kos-bot` as PID
  `254809`. Rechecked health returned `{"ok":true,"ready":true,"guilds":2}`
  with a successful scheduler tick.
- Both connected Vercel statuses succeeded for `75faa5c`:
  `Vercel – kos-wl-bot-dashboard` and
  `Vercel – kos-wl-bot-dashboard-3a8x`.
- Production route canaries on `https://raffle.koslabs.app` return `307` to the
  signed-out login flow for `/kos/team-wallet-pool` and `401`, not `404`, for
  `/api/kos/team-wallets`.
- No live wallet import or raffle fill was created as a production canary, and
  authenticated manager visual QA was not run. This avoided adding internal
  wallet inventory solely for deployment testing.

Follow-up modified files:

- `apps/dashboard/app/api/[org]/raffles/[id]/team-wallets/route.test.ts`
- `apps/dashboard/app/api/[org]/raffles/[id]/team-wallets/route.ts`
- `apps/dashboard/app/api/[org]/team-wallets/route.test.ts`
- `apps/dashboard/app/api/[org]/team-wallets/route.ts`
- `apps/dashboard/components/TeamWalletPoolManager.tsx`
- `apps/dashboard/lib/raffle-wallet-export.ts`
- `apps/dashboard/lib/team-wallet-pool.test.ts`
- `apps/dashboard/lib/team-wallet-pool.ts`
- `packages/db/prisma/migrations/20260801150000_team_wallet_multi_chain/migration.sql`
- `packages/db/prisma/schema.prisma`
- `docs/ARCHITECTURE.md`
- `docs/DECISIONS.md`
- `docs/HANDOFF.md`

### Mobile optimization follow-up — production release 2026-08-01

- Replaced the eight-column wallet table below 1024 px with compact wallet
  cards. Each card retains owner, chain set, status, usage count, dates,
  enable/disable, delete, and inline raffle-linked history controls.
- Mobile requests 25 wallets per page to avoid rendering 100 large cards;
  desktop retains 100-row pages. Pagination shows the current page and scrolls
  the wallet section back into view after navigation.
- Multi-chain selectors, priority arrows, importer actions, and pagination use
  40-44 px touch targets. Upload and validation actions span the available
  mobile width, and the bulk-paste field retains a 160 px working height above
  the phone keyboard.
- Desktop behavior and all wallet import, reservation, selection, history, and
  permission boundaries are unchanged.

Mobile verification and production evidence:

- Dashboard typecheck passed. The five focused wallet-pool suites passed all
  20 tests, and the optimized dashboard production build passed before the
  final pagination/CSS-only refinements. Both Vercel projects built the exact
  final commit successfully.
- Production Prisma reported all 33 existing migrations current. This release
  has no schema change, so no migration or database backup was required. The
  EC2 bot stayed scheduler-ready and did not need a restart.
- Responsive commits `6d1415b`, `b6151bb`, and final fix `cfbe80c` were pushed
  to `origin/main`. Both `Vercel – kos-wl-bot-dashboard` and
  `Vercel – kos-wl-bot-dashboard-3a8x` succeeded for `cfbe80c`.
- Authenticated production QA on `https://raffle.koslabs.app/kos/team-wallet-pool`
  at the phone viewport found 25 visible wallet cards, no visible desktop
  table, `110 wallets · Page 1 of 5`, and document scroll width equal to the
  viewport width. Page 2 loaded 25 cards, and inline usage history expanded.
- The importer retained one selected default chain, all five chain controls
  and both action buttons measured 44 px high, and the paste field measured
  160 px high. No wallet was imported, modified, reserved, released, or
  deleted during production QA.
- Concurrent Collab Hub spreadsheet work was preserved in the shared worktree
  and excluded from these commits and this deployment.

### Modified files

- `apps/bot/src/services/raffleService.ts`
- `apps/dashboard/app/[org]/raffles/[id]/page.tsx`
- `apps/dashboard/app/[org]/team-wallet-pool/page.tsx`
- `apps/dashboard/app/api/[org]/raffles/[id]/export-xlsx/route.ts`
- `apps/dashboard/app/api/[org]/raffles/[id]/export/route.ts`
- `apps/dashboard/app/api/[org]/raffles/[id]/team-wallets/release/route.ts`
- `apps/dashboard/app/api/[org]/raffles/[id]/team-wallets/route.test.ts`
- `apps/dashboard/app/api/[org]/raffles/[id]/team-wallets/route.ts`
- `apps/dashboard/app/api/[org]/team-wallets/[walletId]/route.ts`
- `apps/dashboard/app/api/[org]/team-wallets/priorities/route.ts`
- `apps/dashboard/app/api/[org]/team-wallets/route.ts`
- `apps/dashboard/components/OrgSidebar.tsx`
- `apps/dashboard/components/RaffleActions.tsx`
- `apps/dashboard/components/TeamWalletPoolManager.tsx`
- `apps/dashboard/lib/format.ts`
- `apps/dashboard/lib/permissions.ts`
- `apps/dashboard/lib/raffle-wallet-export.ts`
- `apps/dashboard/lib/team-wallet-pool.test.ts`
- `apps/dashboard/lib/team-wallet-pool.ts`
- `apps/dashboard/lib/team-wallet-server.test.ts`
- `apps/dashboard/lib/team-wallet-server.ts`
- `apps/dashboard/lib/xlsx.test.ts`
- `apps/dashboard/lib/xlsx.ts`
- `packages/db/prisma/migrations/20260801120000_team_wallet_pool/migration.sql`
- `packages/db/prisma/schema.prisma`
- `docs/ARCHITECTURE.md`
- `docs/DECISIONS.md`
- `docs/HANDOFF.md`

### Assumptions

- “CM” maps to the built-in **Collab Manager** role. The organization owner is
  also authorized; Moderator and Viewer are not.
- Required wallets means `Raffle.spots`. Community wallets means unique,
  decryptable, format-valid winner/submitted-profile addresses that match the
  raffle's configured chains—the same rows the final export can actually use,
  not the raw participant count.
- Team wallets remain validation-strict for every chain assigned to the
  record. The same validated EVM address may explicitly cover Ethereum, Base,
  and Robinhood without creating duplicate inventory.

### Technical debt

- Partial address search decrypts the authorized pool server-side before
  pagination because ciphertext is intentionally not searchable. Very large
  pools will need a privacy-reviewed search index or cursor strategy.
- Soft-deleted used wallets retain their global fingerprint so usage history
  and global duplicate prevention remain intact. There is no restore UI yet.
- Authenticated browser coverage does not yet exercise CSV import, priority
  reordering, fill confirmation, or cancellation release.
- Chain sets can be expanded by re-importing an owned wallet, but there is no
  direct edit/remove-chain action on an existing wallet yet.
- The old naked `kos-wl-bot-dashboard-3a8x.vercel.app` alias is stale even
  though its connected Vercel project and exact deployment completed
  successfully. The primary production origin is unaffected.

### Recommended next task

- Run one staff-controlled authenticated acceptance raffle with non-sensitive
  multi-chain EVM wallets, verify mixed Community/Team Pool CSV and Excel rows,
  cancel it, release the reservation, and confirm the pool returns to
  Available.

## Collab Hub refinement — production release 2026-08-08

### Delivered

- Preserved the spreadsheet as the default Collab Hub workspace and restored
  Table, Board, and Calendar view switching. Calendar supports Month, Week,
  and Agenda modes; Board supports drag-and-drop pipeline movement.
- Refined the existing table with KPI cards, richer partner and status cells,
  resizable columns, row hover previews, streamlined inline creation, and
  direct winner, proof, wallet CSV/TXT, and wallet XLSX actions.
- Added partner logo/banner/bio/verified metadata, a tenant-scoped X profile
  metadata endpoint, automatic best-effort enrichment, manual branding upload,
  and a branded collaboration detail header without replacing manual image
  overrides.
- Added additive migration `20260808120000_collab_partner_branding` for
  `CollaborationPartner.bannerUrl`, `bio`, and non-null `xVerified` with a
  `false` default.

### Verification

- The full 35-migration history applied successfully to a disposable local
  PostgreSQL database. Prisma reported the database current, all three new
  columns had the expected nullability, and schema diff reported no difference.
- All 96 dashboard tests passed, including the two X metadata parser tests.
  Workspace DB/dashboard/bot typechecks, Prisma validation, `git diff --check`,
  and the optimized dashboard production build passed. The build emitted the
  new `/api/[org]/collaborations/x-profile` route.

### Production release evidence

- Application commit `39b49e9` (`feat: refine Collab Hub experience`) was
  pushed directly to `main`.
- Before migration, a mode-`600` custom-format logical backup was created at
  `/home/ubuntu/backups/kos-neon-pre-collab-hub-refinement-20260808T111852Z.dump`:
  48,194,921 bytes, 501 readable archive entries, SHA-256
  `71df8e83383e7ba411f875f58a224d87c9d4ab9be892c95ec36c9e2bafd0090e`.
- Migration `20260808120000_collab_partner_branding` was applied before the
  dashboard push. Prisma reports all 35 migrations current; all 82 partner
  records remain, `xVerified` has zero nulls, and no branding values were
  fabricated for existing records.
- The EC2 bot was not rebuilt or restarted because the release changes only
  the dashboard and additive partner columns. PM2 kept `kos-bot` online as PID
  `258485` with 49 historical restarts, and health remained `ok:true`,
  `ready:true`, with two guilds and a successful scheduler tick.
- Both connected Vercel projects succeeded for `39b49e9`:
  `Vercel – kos-wl-bot-dashboard` and
  `Vercel – kos-wl-bot-dashboard-3a8x`.
- Live canaries on `https://raffle.koslabs.app` returned the expected `307` to
  login for `/kos/collabs`, and authenticated `401` boundaries rather than
  `404` or `500` for both collaboration APIs, including the new X metadata
  route. The compatibility Vercel domain also returned the expected `401`.
  Deployment QA did not create or modify collaboration, raffle, wallet,
  document, or proof records.

## Collab Hub Spreadsheet Edition — production release 2026-08-01

### Delivered

- Replaced the CRM-style Collab Hub board, calendar, partner directory, and
  analytics workspace with a single large-row spreadsheet designed around the
  project, project X link, Discord invite, collaboration document, GTD/FCFS
  spots, host, status, winner list, wallet export, notes, and created date.
- Added instant local search, status/host/project/date/tag filters, sortable
  sticky headers, inline editing, keyboard-friendly save/tab behavior, secure
  document upload, row creation/duplication/archive/permanent delete, and bulk
  host/status/export/archive/delete actions.
- Reused the existing organization member permissions, linked KOS raffle,
  encrypted proof artifact, and wallet export paths. Creating a raffle from a
  row attaches it through `CollaborationRaffle`; the bot remains responsible
  for raffle transitions, winners, proofs, wallet collection, and automatic
  collaboration state updates.
- Added additive migration `20260801180000_collab_spreadsheet_v1` with
  `Collaboration.fcfsSpots` and `Collaboration.documentUrl`. Existing
  `whitelistAllocation` remains the GTD allocation and historical source for
  wallet automation.

### Verification

- Dashboard tests passed: 92 existing tests plus two new tenant-scoped bulk
  action tests. Bot tests passed all 28 and DB tests passed all nine.
- Dashboard, bot, and DB typechecks passed. Prisma generation, `git diff
--check`, and the dashboard production build passed; browser QA covered the
  spreadsheet layout, horizontal sticky behavior, search, add-row, and bulk
  selection without weakening the authenticated route.

### Production release evidence

- Application commit `b372817` (`feat: redesign collab hub as spreadsheet`)
  was merged with the latest remote dashboard work and pushed to `main` as
  `2b67642`.
- Production was healthy with all 33 previous migrations current before the
  change. A restricted custom-format logical backup was created at
  `/home/ubuntu/backups/kos-neon-pre-collab-spreadsheet-20260801T121311Z.dump`:
  42,028,789 bytes, mode `600`, 501 readable archive entries, SHA-256
  `9599d80c7f7bd6c5e7a563cc0e7bda02a3e5f0b623f248dacd161ed6cbdbb5d9`.
- The additive migration was applied before either runtime changed. Prisma now
  reports all 34 migrations current; both new columns exist and the migration
  ledger contains exactly one completed row. All 75 existing collaborations
  received the zero FCFS default and no customer document URL was created.
- `./scripts/deploy-ec2.sh` passed all 28 bot tests, rebuilt the DB and bot,
  registered nine global commands, and restarted PM2 process `kos-bot` as PID
  `258485`. Rechecked health returned `ok:true`, `ready:true`, two guilds, and
  a successful scheduler tick.
- Both connected Vercel projects succeeded for merged commit `2b67642`:
  `Vercel – kos-wl-bot-dashboard` and
  `Vercel – kos-wl-bot-dashboard-3a8x`.
- Production route canaries on `https://raffle.koslabs.app` return `307` for
  signed-out `/kos/collabs` and `401`, not `404`, for
  `/api/kos/collaborations`. The compatibility Vercel domain also returns the
  expected `401` API boundary. No collaboration, raffle, wallet, document, or
  proof record was created or modified for deployment QA.

## Discord and web member verification — production release 2026-07-29

### Delivered

- Added the guild-scoped KOS verification domain through additive migration
  `20260729120000_discord_verification`: settings, codes, durable attempts,
  redemption snapshots, append-only verification logs, current member state,
  rules-acceptance timestamps, and a `VERIFICATION` general audit category.
- Added join-time assignment of a configurable Unverified role. Enabling or
  synchronizing verification changes only that role's `ViewChannel` overwrite:
  the Verification, Rules, and selected Welcome channels are visible; other
  existing and newly created guild channels are hidden. Disabling clears only
  the managed visibility bit and never changes `@everyone`.
- Added a KOS-branded member flow using a public embed, Verify button,
  configurable private code modal, ephemeral rules embed, View Rules link, and
  explicit I Agree button. No member code is typed into a Discord channel.
- Required codes validate active state, expiration, total use limit, and
  optional one-use-per-member policy. A modal validation creates a 15-minute
  attempt but does not consume a code. Final completion atomically claims the
  use so simultaneous submissions cannot exceed `Max Uses`.
- Successful completion grants all configured default roles plus the selected
  code's roles, removes Unverified, records the current member state and rules
  timestamp, sends the configured success message, and optionally posts a
  branded private log embed. Role failures release the code claim and roll
  back roles added by that attempt.
- Added `/verification setup|status|publish` and the requested
  `/verification code create|edit|delete|list` surface. Settings use ephemeral
  buttons, channel/role selectors, modals, readiness checks, access sync, and
  confirmation states. Code creation/edit covers code, description, roles,
  max uses, expiration, active state, and member reuse without JSON editing.
- Welcome title/description/colour, Verify button label/emoji, modal
  title/label/placeholder, code/rules requirements, default roles, log channel,
  success/failure copy, and onboarding-visible channels are all configurable
  from Discord.
- Added a complete organization Settings surface on `raffle.koslabs.app` with
  connected-server selection, live enable/apply state, Discord channel and role
  pickers, an embed/modal preview, every verification copy and flow switch,
  access sync/panel actions, code create/edit/delete, per-code roles and limits,
  aggregate metrics, and recent member verification activity.
- Added tenant-scoped `settings:edit` web APIs for settings and code writes.
  Reads, writes, code lookup, activity, and deletion are anchored to the
  organization's connected guild IDs; privileged changes also write the
  organization audit trail.
- Added migration `20260729150000_verification_web_control` and a bounded bot
  scheduler processor for enable/disable, Unverified channel-access sync, and
  panel publication requested from Vercel. Each request carries a unique
  revision; compare-and-clear acknowledgement cannot erase a newer web save.
  Changing Unverified roles also carries the previous role into the request so
  KOS clears only its old `ViewChannel` overwrite before syncing the new role.

### Verification

- Prisma schema validation and the shared DB build pass.
- A disposable local PostgreSQL database applied the complete migration
  history successfully, including both verification migrations.
- A focused database integration check raced two members against a one-use
  code and confirmed exactly one completion, one redemption, one member state,
  and `uses = 1`.
- Bot TypeScript and production build pass.
- Bot tests pass with focused code normalization, max-use, expiration,
  active/reuse, availability, success-message, command-surface, and web-control
  error coverage.
- Dashboard tests cover validation, organization isolation, settings/action
  queuing, and role-granting code creation.
- Full workspace typecheck passes.
- Full workspace tests pass: 9 DB, 28 bot, and 72 dashboard tests (109 total).
- DB, bot, and dashboard production builds pass. The dashboard build used the
  documented placeholder `DATABASE_URL` and emitted its complete route set.
- Focused Prettier formatting and `git diff --check` pass.

### Production release evidence

- Application commit `43b2881` was pushed to `origin/main`.
- Both additive verification migrations were applied to the production Neon
  database before the application push. All 31 migrations are complete, all
  nine web-control columns are present, and the initial production counts were
  zero settings, zero codes, zero verification logs, and zero pending control
  requests.
- The standard EC2 deploy passed its frozen install, shared DB build, 28 bot
  tests, bot production build, global command registration, PM2 restart, and
  scheduler readiness gate. Discord reports nine global commands, including
  `verification` with `setup`, `status`, `publish`, and
  `code:create/edit/delete/list`.
- Post-restart bot health is `ok: true`, `ready: true` with two guilds and
  successful scheduler ticks. PM2 is online, the current error log is empty,
  and startup logs show the bot, scheduler, internal API, and guild metadata
  sync all initialized normally.
- Both Vercel projects reported success for application commit `43b2881`.
  Signed-in production QA on `https://raffle.koslabs.app/kos/settings`
  confirmed the disabled-by-default setup state, zero metrics, live Discord
  channel and role metadata, welcome/modal controls, code creation with role
  grants and limits, and the activity empty state. Browser console inspection
  found no warnings or errors.
- Production QA was read-only. No verification settings, codes, channel
  overwrites, roles, member state, or panel messages were created or changed.

### Modified files

- `packages/db/prisma/schema.prisma`
- `packages/db/prisma/migrations/20260729120000_discord_verification/migration.sql`
- `packages/db/prisma/migrations/20260729150000_verification_web_control/migration.sql`
- `apps/bot/src/commands/index.ts`
- `apps/bot/src/commands/verification.ts`
- `apps/bot/src/commands/verification.test.ts`
- `apps/bot/src/commands/verification-ui.test.ts`
- `apps/bot/src/embeds/verificationEmbed.ts`
- `apps/bot/src/gateway/verificationEvents.ts`
- `apps/bot/src/index.ts`
- `apps/bot/src/interactions/buttons.ts`
- `apps/bot/src/interactions/modals.ts`
- `apps/bot/src/interactions/router.ts`
- `apps/bot/src/interactions/verificationAdmin.ts`
- `apps/bot/src/interactions/verificationButtonHandler.ts`
- `apps/bot/src/interactions/verificationModalHandler.ts`
- `apps/bot/src/interactions/verificationRulesHandler.ts`
- `apps/bot/src/interactions/verificationSelectHandler.ts`
- `apps/bot/src/services/verificationCodeService.ts`
- `apps/bot/src/services/verificationCodeService.test.ts`
- `apps/bot/src/services/verificationControlService.ts`
- `apps/bot/src/services/verificationControlService.test.ts`
- `apps/bot/src/services/verificationLogger.ts`
- `apps/bot/src/services/verificationService.ts`
- `apps/bot/src/services/verificationService.test.ts`
- `apps/bot/src/services/verificationSettingsService.ts`
- `apps/bot/src/services/scheduler.ts`
- `apps/bot/src/utils/ids.ts`
- `apps/bot/src/utils/permissions.ts`
- `apps/dashboard/app/[org]/settings/page.tsx`
- `apps/dashboard/app/api/[org]/verification/route.ts`
- `apps/dashboard/app/api/[org]/verification/route.test.ts`
- `apps/dashboard/app/api/[org]/verification/codes/route.ts`
- `apps/dashboard/app/api/[org]/verification/codes/route.test.ts`
- `apps/dashboard/app/api/[org]/verification/codes/[id]/route.ts`
- `apps/dashboard/components/VerificationManager.tsx`
- `apps/dashboard/lib/verification.ts`
- `apps/dashboard/lib/verification.test.ts`
- `README.md`
- `docs/ARCHITECTURE.md`
- `docs/COMMANDS.md`
- `docs/DECISIONS.md`
- `docs/DISCORD-SETUP.md`
- `docs/HANDOFF.md`
- `docs/PROJECT_RULES.md`

### Assumptions and boundaries

- Member onboarding remains Discord-native, while administration has equal
  Discord and web surfaces. The dashboard persists configuration and requests;
  only the connected bot applies Discord roles, channel overwrites, and panel
  messages.
- Verification applies automatically to members who join after it is enabled.
  It does not bulk-assign Unverified to existing members.
- The Verification channel hosts the welcome/verification embed; admins can
  add separate Welcome channels through the extra visible-channel selector.
- Default and code-specific roles are capped at ten each in the Discord role
  selectors, matching Discord component limits.

### Technical debt and rollout boundary

- A very large server access sync performs bounded Discord API batches but
  does not yet persist a resumable permission-sync job or progress cursor.
- Distributed completion is protected at the database claim boundary, but
  Discord role changes and final database state still use compensation rather
  than a durable outbox.
- A controlled live Discord member, role hierarchy, channel overwrite, and
  log-channel smoke test still requires a dedicated scratch guild/member; the
  release does not enable verification on an existing production guild by
  default because doing so would alter member access.

### Recommended next task

Use a controlled scratch server/member to verify join lockdown, modal code
entry, rules acceptance, one-use exhaustion, role hierarchy failure logging,
success roles, and disable/overwrite cleanup before enabling verification in a
live community.

## Campaigns first slice — production release 2026-07-19

### Delivered

- Added additive Campaign models and migration
  `20260719100000_campaigns`: organization-owned campaign lifecycle, ordered
  reusable task/raffle steps, and unique member enrollments.
- Replaced the organization Campaigns placeholder with a manager workspace for
  draft creation, editing, publishing, scheduling, ending, cancelling, and
  deletion. New `campaign:view`, `campaign:create`, and `campaign:edit`
  permissions are enforced server-side and surfaced in built-in roles.
- Added `/me/campaigns` for discovery, joining, task verification, raffle
  navigation, progress refresh, and completion state.
- Added Discord `/campaigns list|join|progress` with shared database semantics.
  Production now has eight globally registered commands.
- Task verification and raffle entry now synchronize enrolled live campaigns
  on both web and Discord. Completion transitions once and awards the optional
  points bonus through the append-only ledger's unique
  `CAMPAIGN_COMPLETE` source.
- Extended the single-process scheduler with bounded scheduled-to-live and
  live-to-ended campaign transitions.

### Verification

- Prisma schema validation passed.
- `corepack pnpm typecheck` passed for DB, bot, and dashboard.
- `corepack pnpm test` passed: 3 DB campaign tests, 15 bot tests, and 56
  dashboard tests.
- The full root production build passed for the DB package, bot, and Next.js
  dashboard. Final formatting/diff checks also passed.
- Production Neon applied `20260719100000_campaigns`; `prisma migrate status`
  reports all 26 migrations current. Read-only smoke checks found zero campaign
  or enrollment test rows and 15 built-in roles with `campaign:view`.
- Application commit `5aa785a` and clean Vercel-build fixes `8638fc6` and
  `060ab72` are pushed to `origin/main`.
- Both Vercel production deployments for `060ab72` completed successfully.
  `https://raffle.koslabs.app` and
  `https://kos-wl-bot-dashboard.vercel.app` return `401` from the member
  Campaign API when signed out; the canonical member page preserves
  `/me/campaigns` through the Discord login redirect.
- The EC2 release reran all 15 bot tests, built DB/bot, registered eight global
  commands, restarted `kos-bot`, and returned `ok: true`, `ready: true`, two
  guilds, and a successful 30 ms scheduler tick at
  `2026-07-19T05:36:37.007Z`.
- The first Vercel attempt exposed that the dashboard's clean runner did not
  compile the newly declared `@kos/db` workspace dependency. The committed
  package script and `vercel.json` build command now build the shared package
  first; a clean local reproduction and both Vercel builds passed afterward.

### Modified files

- `packages/db/prisma/schema.prisma`
- `packages/db/prisma/migrations/20260719100000_campaigns/migration.sql`
- `packages/db/src/campaigns.ts`, `campaigns.test.ts`, and `index.ts`
- `apps/dashboard/app/[org]/campaigns/page.tsx`
- `apps/dashboard/app/api/[org]/campaigns/*`
- `apps/dashboard/app/me/campaigns/page.tsx`
- `apps/dashboard/app/api/me/campaigns/*`
- dashboard member/org navigation, permissions, task points, and raffle entry
- `apps/bot/src/commands/campaigns.ts` and command registration
- bot task points, raffle entry, and scheduler services
- package manifests/lockfile and campaign-facing documentation

### Assumptions and boundaries

- Every step chosen in the first manager UI is required. The data model keeps
  the required flag so optional-step controls can be added later.
- Existing `TaskCompletion` and `Participant` rows are authoritative. Campaigns
  do not duplicate evidence, raffle entry, rewards, or balances.
- Members must explicitly join while a campaign is live. Already-completed
  linked tasks/entries count immediately after joining. Web enrollment confirms
  membership in at least one of the organization's connected Discord guilds.
- A suspended organization cannot complete enrollments or award campaign
  bonuses even if a stale campaign status remains live.
- Completion is durable after it is earned; later raffle withdrawal does not
  revoke the enrollment or points ledger award.
- Campaign-specific reward fulfillment, leaderboards, teams, streaks, and
  referrals are outside this first slice.

### Next task

Run an owner-led acceptance campaign using a real community task and raffle:
create one draft, publish it, join as a real member, complete the required
steps, confirm the one-time points award, and observe one scheduled lifecycle
transition. The automated deployment smoke checks remained read-only and did
not create fake production campaigns, enrollments, or points.

## Wider rollout and protected CI — 2026-07-17

### Delivered

- Added global production slash-command registration with compatibility-guild
  mirroring. Development can still use instant guild registration without
  `--global`.
- Removed the Discord default Manage Server visibility gate from `/raffle` and
  `/blacklist`; `managerOnly` and `isRaffleManager` remain the server-side
  authorization boundary for Administrator, Manage Server, and configured
  manager roles. `/config` remains Administrator-only.
- Added `/config diagnose`, which reports missing default channels, channel
  permissions, the connected KOS web organization, and the privileged intent
  requirement without mutating configuration.
- Bounded every scheduler lifecycle/request query with deterministic ordering
  and `SCHEDULER_BATCH_SIZE` (default 25). Full batches warn and continue on
  later ticks.
- Added atomic draw and reroll claims. Concurrent close requests cannot both
  transition and persist a draw; concurrent rerolls cannot replace the same
  active winner twice.
- Added scheduler timing/outcome telemetry to localhost health and the database
  heartbeat, structured interaction error context, bounded concurrent startup
  guild sync, GuildCreate error handling, and GuildUpdate metadata sync.
- Hardened `scripts/deploy-ec2.sh`: frozen install, bot tests, build, global
  command registration, PM2 restart, and a 40-second scheduler-readiness gate
  are all mandatory.
- Added GitHub `Quality` CI for DB build plus dashboard/bot typecheck, tests,
  and production builds. Added protected authenticated Playwright CI for
  same-repository pull requests/manual dispatch, with fork isolation and
  14-day failure reports/traces/screenshots/diffs.
- Added `docs/ROLLOUT.md` with the corrected Discord install permissions,
  onboarding smoke test, 3–25/25–75/75–100 cohort gates, verification boundary,
  monitoring stop conditions, and the protected visual environment setup.

### Verification and production evidence

- `corepack pnpm typecheck` passed for DB, bot, and dashboard.
- `corepack pnpm test` passed: 49 dashboard tests and 13 bot tests.
- `corepack pnpm build` passed for DB, bot, and the Next.js production build.
- `bash -n scripts/deploy-ec2.sh`, focused Prettier checks, and
  `git diff --check` passed.
- The local authenticated Playwright run stopped safely because its previous
  session state had expired and no protected credentials were injected. No
  authentication boundary was bypassed.
- Commits `d9bb05c`, `345a3c5`, and `75fb56e` were pushed to `origin/main`.
- The EC2 release reran all 13 bot tests, registered all seven commands
  globally while mirroring compatibility guild `1293587526438883400`, and
  restarted `kos-bot` under PM2.
- Live health returned `ok: true`, `ready: true`, two connected guilds, and a
  successful 283 ms scheduler tick at `2026-07-17T07:23:24.972Z`.
- GitHub Quality run `29563017041` completed successfully on the clean Ubuntu
  runner. Vercel deployment status is recorded in the final task response
  after both connected projects finish their asynchronous builds.

### Modified files

- `.env.example`
- `.github/workflows/quality.yml`
- `.github/workflows/visual-regression.yml`
- `apps/bot/package.json`
- `apps/bot/src/commands/blacklist.ts`
- `apps/bot/src/commands/config.ts`
- `apps/bot/src/commands/raffle.ts`
- `apps/bot/src/commands/registration.test.ts`
- `apps/bot/src/commands/registration.ts`
- `apps/bot/src/config.ts`
- `apps/bot/src/deploy-commands.ts`
- `apps/bot/src/http/server.ts`
- `apps/bot/src/index.ts`
- `apps/bot/src/interactions/router.ts`
- `apps/bot/src/services/scheduler.ts`
- `apps/bot/src/services/winnerService.ts`
- `docs/AGENTS.md`
- `docs/ARCHITECTURE.md`
- `docs/COMMANDS.md`
- `docs/DECISIONS.md`
- `docs/DEPLOYMENT.md`
- `docs/DISCORD-SETUP.md`
- `docs/EC2-DEPLOYMENT.md`
- `docs/HANDOFF.md`
- `docs/ROLLOUT.md`
- `docs/SECURITY.md`
- `scripts/deploy-ec2.sh`

### Assumptions

- Production continues to run one PM2 bot process. The current work targets a
  measured, controlled beta up to 75 guilds, not an unbounded public launch.
- Discord Server Members Intent is enabled today and will be submitted with
  application/privileged-intent verification before the bot reaches 100
  guilds.
- The existing configured guild remains useful for instant compatibility
  commands, so it is mirrored rather than deleted during global registration.
- No schema or production environment change was needed. The protected GitHub
  environment and its secret values remain an administrator-owned external
  setup step.

### Technical debt

- The scheduler and Discord gateway still assume one bot process. A distributed
  scheduler lease/queue and Discord sharding are required before multi-process
  or roughly 2,500-guild operation.
- Draw persistence is now race-safe, but post-commit Discord announcements,
  notifications, wallet DMs, proof delivery, and Collab Hub sync do not use a
  durable completion outbox. A failure after the committed draw requires an
  explicit replay path.
- Rerolls still do not persist their own seed/commitment.
- Central dashboards do not yet chart scheduler duration, batch saturation,
  Discord 429s, publish/proof latency, or per-guild error rates.
- Protected visual CI cannot run until the `visual-regression` environment,
  required reviewer, `DASHBOARD_SESSION_TOKEN`, and dedicated ordinary
  `KOS_E2E_USER_ID` are configured. The current local session state is expired.

### Recommended next task

Create and approve the protected `visual-regression` GitHub environment, run
the first authenticated green baseline, then onboard a 3–25 guild pilot using
`/config diagnose` and the telemetry checklist in `docs/ROLLOUT.md`. Before the
75–100 guild stage, implement a durable draw-completion outbox/replay path and
begin Discord verification/Server Members Intent approval.

The original takeover workstream was **S2.5 hardening**. Two hardening slices
have been committed and pushed to `main`:

- raffle verification task gates can now be edited, relation replacement is
  atomic, and editing legacy social tasks preserves the other anti-alt
  requirements;
- the member Tasks area now acts as an active-raffle workspace, and the org
  raffle detail page renders entry requirements as clean cards instead of raw
  requirements JSON. A follow-up also renders legacy raffle social/link tasks
  (Follow/Like/Retweet/etc.) in the member Tasks cards. Those legacy tasks now
  require Open → Verify before web or Discord entry is allowed.

Claude reported the earlier S2.5 production database migration, bot online in
two guilds, and Vercel dashboard deployment. This takeover has now directly
verified the points/weighted migration, EC2 bot deployment, and Vercel route
availability described below.

## Verified locally

### Full-width raffle media, hosted-chain labels, and public contrast — production verified

- Public raffle pages, member raffle/task cards, community raffle cards, and
  Collab Hub media now render inside consistent responsive-height boxes with
  `width: 100%`, `height: 100%`, and `object-cover`. This removes the narrow
  centered-banner treatment and fills every box without distorting the bitmap.
- Banner crops adapt to the box when source proportions differ. Partner logos
  remain separate identity media and still use `object-contain`.
- Collab Hub list and partner APIs now return `walletChains` from linked
  raffles. Board cards, mobile cards, spreadsheet rows, detail headers,
  per-raffle detail cards, partner-directory cards, and CSV exports display the
  stable deduplicated union across all hosted rounds. Known enum values use the
  shared product wording, including `Robinhood Chain (RH)`.
- A manually entered `CollaborationPartner.chain` is retained as the fallback
  only when attached raffles provide no chain data. No schema migration or
  environment change is required.
- `/r/:id` now establishes its own dark design-token scope and color scheme.
  This fixes the mixed-theme repaint where the hard-coded dark hero remained
  dark but theme-aware eligibility, task, entry, and rules cards became white
  when `kos-theme=light` was stored.
- The page root now uses `min-height: 100dvh`, and the HTML/body canvas becomes
  dark whenever `.kos-public-dark` is present. Mobile browser chrome and
  overscroll can no longer expose a long white area below the footer.

Verification:

- `corepack pnpm --filter @kos/dashboard test` — 16 files, 49 tests passed.
- `corepack pnpm --filter @kos/dashboard test -- lib/raffle-share.test.ts` — 4
  focused public-policy tests passed after both theme-boundary fixes.
- `corepack pnpm --filter @kos/dashboard typecheck`
- `DATABASE_URL=postgresql://placeholder:placeholder@127.0.0.1:5432/placeholder corepack pnpm --filter @kos/dashboard build`
- `git diff --check`
- Application commits `a7737d2`, `1bd5aee`, and `4d7cff1` were pushed to
  `origin/main`.
- Both connected Vercel dashboard projects reported successful deployments for
  `4d7cff1`.
- Production canary `https://raffle.koslabs.app/r/64` returned `200`, included
  the `kos-public-dark`, `min-h-dvh`, and `object-cover` classes, and loaded the
  active Mukuro banner asset from Vercel Blob with `200`. Its deployed CSS
  includes the dark `body:has(.kos-public-dark)` canvas, `min-height: 100dvh`,
  and horizontal overflow clipping.

Modified files:

- `apps/dashboard/app/globals.css`
- `apps/dashboard/app/api/[org]/collaborations/route.ts`
- `apps/dashboard/app/api/[org]/partners/route.ts`
- `apps/dashboard/app/c/[slug]/page.tsx`
- `apps/dashboard/app/me/raffles/page.tsx`
- `apps/dashboard/app/r/[id]/page.tsx`
- `apps/dashboard/components/CollabDetail.tsx`
- `apps/dashboard/components/CollabHub.tsx`
- `apps/dashboard/components/CollabMedia.tsx`
- `apps/dashboard/components/MemberTasksWorkspace.tsx`
- `apps/dashboard/lib/collab-presentation.ts`
- `apps/dashboard/lib/collab-presentation.test.ts`
- `docs/AGENTS.md`
- `docs/ARCHITECTURE.md`
- `docs/DECISIONS.md`
- `docs/HANDOFF.md`
- `docs/PROJECT_RULES.md`

Assumptions:

- "Stretch to fit the box" means fill both dimensions with `object-cover`.
  Cropping is acceptable; distorting the bitmap with `object-fill` is not.
- Linked raffle configuration is authoritative for hosted wallet networks.
  Partner chain remains a valid fallback for older manually created records.
- The request changes raffle campaign media only; organization cover images
  and partner logos keep their existing presentation rules.

Technical debt discovered:

- Historical raffles created before explicit multi-chain configuration can
  only report the value retained in `Raffle.walletChains` (normally the legacy
  Ethereum default). The application cannot infer an unrecorded chain from a
  banner or project name safely.
- The authenticated Playwright baselines require externally supplied session
  credentials and were not regenerated during this release. Unit, typecheck,
  production-build, Vercel-status, and public-route validation passed.

Recommended next task:

- Supply the ordinary authenticated Playwright session credentials and refresh
  the desktop/mobile baselines for the member Raffles and Collab Hub views.

### Phase 4 Collab Hub — production release verified

- Added organization-scoped collaboration and partner CRM models, pipeline/
  priority/submission/wallet/reminder enums, contacts, notes, comments,
  attachments, activities, reminders, custom tags, saved filters, raffle
  links, and wallet workflow rows.
- Added `collab:view/create/edit/assign/export/archive` permissions and migrated
  expected grants for existing system roles without changing custom roles.
- Added `/:org/collabs` with six headline metrics, search/filter/saved-filter
  controls, drag-and-drop board, responsive spreadsheet, calendar, bulk
  actions, CSV export, partner directory, recent activity/deadlines/notes, and
  collaboration analytics.
- Added `/:org/collabs/:id` with editable Overview, Timeline, Requirements,
  Wallet Collection, Raffles & Proof, Contacts, Notes, Files, Activity, and
  Comments sections. Notes/comments/contacts can be added, edited, and removed;
  comments support team mentions, notes can be pinned, and supported files are
  stored in Vercel Blob.
- Raffles can be attached or created from a collaboration. New raffles still
  use the existing DRAFT/database-mediated publish path and automatically move
  their collaboration to Hosting.
- Winner and reusable wallet data is reconciled without copying addresses.
  CSV/XLSX/TXT exports require `collab:export`, resolve the encrypted source at
  response time, and move exported wallet rows/the collaboration to Submitted.
- The bot performs a throttled collaboration sweep, syncs after raffle draws,
  advances Hosting → Collecting Wallets → Ready for Submission, creates
  inactivity reminders, and sends due reminders through existing in-app
  notifications.
- Collaboration files now use private Vercel Blob uploads and authorized
  streaming downloads; raw storage URLs are omitted from detail responses.
- Notes now use a sanitized visual rich-text editor. Wallet Collection accepts
  CSV/TXT reconciliation against registered member wallets with row feedback.
- Proof PDF/CSV/PNG packages now have encrypted database copies for authorized
  dashboard downloads, plus bounded legacy EC2 artifact backfill. If an older
  row points at a path from another host, the bot regenerates the package from
  raffle data without sending another Discord proof message.
- Active collaboration automation uses a durable keyset cursor and reminder
  batches continue under a time budget instead of silently stopping at a fixed
  first page.
- Added focused tenant-isolation, workflow, wallet-import, and rich-text tests.
  Dashboard suite is 39 tests across 14 files; bot presentation suite remains
  2 tests.
- Prisma validates; dashboard and bot typechecks pass; DB, bot, and Next.js
  production builds pass; `git diff --check` passes.

Production release evidence:

1. Production migration is applied and `prisma migrate status` reports current.
2. Application commits `ab5d995` and `609bbd4` are pushed to `origin/main`.
3. Both Vercel commit statuses succeeded and the primary production route is
   `https://raffle.koslabs.app/:org/collabs`.
4. The EC2 bot rebuilt, registered seven slash commands, restarted under PM2,
   returned `{"ok":true,"ready":true}`, and reported two connected guilds.
5. All 57 production proof rows now contain portable encrypted artifacts; no
   proof row remains pending backfill.
6. Authenticated production QA loaded the Collab Hub, opened the three-step
   creation flow without writing a record, verified the mobile navigation and
   responsive breakpoint, found no horizontal overflow after layout settled,
   and recorded zero browser console errors.

### Collab Hub history and mobile hardening — production verified

- Removed the `Phase 4 · Relationship operations` eyebrow and the `1/2/3`
  labels from Board, Spreadsheet, and Calendar. View controls now expose their
  selected state accessibly and render visibly different projections even on
  small screens.
- The filter bar is only sticky on desktop. Mobile uses an on-demand two-column
  filter panel, equal-width view controls, a stacked status board, and a
  calendar agenda. Production QA at a narrow viewport measured no horizontal
  overflow and `position: relative` for the filter bar.
- The organization workspace switcher now dismisses on any captured scroll,
  resize, or Escape. Production QA confirmed a scroll closes the switcher while
  leaving the mobile navigation drawer open.
- Added the permission-checked, tenant-scoped
  `POST /api/:org/collaborations/import-history` bootstrap. A production dry
  run found 50 eligible raffles and 34 partner groups; the live import created
  34 partners, 34 completed collaborations, 50 source-raffle links, 34 import
  activities, and 376 address-free wallet workflow rows.
- Fourteen groups contain repeated raffle rounds. Verified pairs include
  VOLTOADS, PIXELATOR, GomeJpeg, SESAME, Mochimons, NUTSY, and others; each
  pair/group resolves to one collaboration. Cancelled raffles #59/#60,
  zero-entry raffles, and test records were not linked.
- Application commits `cbb12c3`, `432d2cb`, and `7030fd2` are on `origin/main`.
  Both Vercel dashboard projects report successful deployments for the audited
  application commit.
- Dashboard validation passes: 39 tests across 14 files, TypeScript, the
  production Next.js build, and `git diff --check`.

### Current assumptions

- An ended raffle with at least one entry represents useful collaboration
  history; cancelled, empty, and explicitly named test raffles do not.
- An older unlabeled raffle paired with an explicit same-project FCFS round is
  the GTD half of that relationship.
- A shared X task identity may bridge at most two normalized project names.
  Handles shared across more projects are treated as community-wide signals,
  not partner identity.

### Current historical limitations

- Historical grouping is deterministic but heuristic. A partner that changed
  both its project name and X identity can remain split; two truly distinct
  names that share one X identity can require a manual split. The recommended
  partner merge/split workflow is a new operator feature, not release debt in
  the current import/linking engine.
- Forty historical raffle banners were stored as Discord interaction
  `ephemeral-attachments` URLs and have expired. Their original bytes cannot be
  recovered from those URLs or the published Discord embeds. The UI shows a
  project-branded fallback; migration `20260713230000_raffle_banner_assets`
  and pre-publication persistence prevent this historical gap from growing.

The previously listed Phase 4 release-blocking implementation debt remains
closed; the historical review workflow above is the current follow-up.

### Collab Hub host, history, and media hardening — production verified

- Renamed every collaboration-facing Owner label to Hosted by and restricted
  assignment choices/validation to active organization members. The
  organization owner keeps authorization ownership but is not silently added
  to the operational team list.
- Applied data migration `20260713190000_collab_team_import_cleanup`. All 34
  generic `Raffle partner` categories and banner-derived partner logos were
  removed without touching manually supplied branding. Follow-up migration
  `20260713200000_collab_raffle_host_assignment` attributes all 34 imported
  collaborations to the active admin stored on their attached raffle.
- Completed summary now reports all-time completed records, and the activity
  chart spans the first collaboration month through the current month with
  year-qualified labels and horizontal overflow for long histories.
- Completed is the third desktop board column and the first populated status in
  the current mobile board. Board/table cards use raffle counts instead of
  repeating Partner/Raffle partner text when no meaningful chain/category is
  set.
- Added reusable partner-mark and raffle-banner media. Partner marks fall back
  to project initials. Attached raffle banners render in a full 16:9 frame with
  `object-contain`; failed/expired sources render a branded archive fallback
  rather than a broken image.
- Dashboard Vitest passes 42 tests across 15 files. Dashboard TypeScript,
  Prisma schema validation, the production Next.js build with
  `NODE_ENV=production`, and `git diff --check` pass.
- Application commits `110300a` and `3fa9204` are pushed to `origin/main`.
  Both connected Vercel deployments completed successfully for `3fa9204`.
  Production database verification found zero host mismatches across 34
  imported records: BigOhms hosts 22, H A S H R Y hosts 9, and Outis hosts 3.
  Signed-in QA confirmed the Spreadsheet header says Hosted by, row-level host
  names vary by raffle creator, and KUONnft now shows `Hosted by · BigOhms` in
  both its header and overview. The earlier presentation QA also verified
  `Completed 29 · all time`, Completed in the first three board columns, zero
  horizontal overflow at a 772 px viewport, the expired KUONnft media fallback,
  and two valid 1500x500 Mochimons banners rendered with
  `object-fit: contain`.

### Complete KOS raffle archive import — production verified

- The earlier bootstrap deliberately left nine records unlinked: five ended
  raffles with zero entries, two ended test-era raffles, and two cancelled
  NUTSY repost attempts. On 2026-07-13, the owner explicitly requested the
  complete archive, so all nine were imported or attached.
- Production now has zero unlinked retained raffle records across `ENDED` and
  `CANCELLED`: 59 linked out of 59. The six newly represented partner records
  are neonbaby, neonflash, vermie, PILLAS, Test test, and testy. The early KUON
  raffle was merged into KUONnft, while both NUTSY cancellations were attached
  to the existing NUTSY record.
- Empty and cancelled records do not increase `whitelistAllocation`. The two
  ended test-era raffles retain their one delivered spot and winner workflow
  row each. The import wrote tenant-scoped collaboration activities and the
  `COLLABORATION_FULL_HISTORY_IMPORT` organization audit event.
- The historical import verification confirmed 38 collaboration records, 35
  completed records, three active records, and 458 collected WL spots at that
  time. NUTSY showed four attached raffles with allocation still seven, and
  KUONnft showed two attached raffles with allocation still three. A later
  signed-in browser check showed 32 unarchived grouped relationships in the
  current Hub view while the source archive still contained all 59 raffles.
- The Collab Hub `Active · 3` metric is collaboration pipeline state, not the
  reusable task count. At verification time the active records were the manual
  `test` lead, submitted JEETErS, and submitted KUONnft. Production currently
  has zero active reusable `TaskDefinition` rows. Team task management remains
  at `/:org/tasks`; members complete standalone point tasks at `/me/points` and
  raffle-specific tasks at `/me/raffles`.

### Collab project-banner presentation — production verified

- Collab Hub list responses now include each attached raffle's `bannerUrl` and
  `endAt`. Board cards render the project's linked raffle banner as full-width
  media, while spreadsheet/mobile rows use a compact horizontal banner
  thumbnail instead of treating the banner as a square partner logo.
- Banner selection prefers the newest ended raffle over cancelled attempts and
  retries older attached banner sources automatically when the preferred URL
  fails. When every historical Discord attachment has expired, the existing
  project-branded archive fallback remains in place.
- Partner directory marks still use `CollaborationPartner.logoUrl`; raffle
  banners remain raffle media and are not copied into partner branding.
- Focused presentation tests, dashboard TypeScript, the production dashboard
  build, and `git diff --check` pass. The change is included in production
  commit `61d605b`.

### Automatic hosted-raffle connection — production verified

- A successful Discord post now calls the bot-side Collab Hub linker after the
  raffle `messageId` is stored. This covers Discord-created raffles, dashboard
  DRAFT publication, scheduled raffles, and successful reposts through the same
  `publishRaffleMessage` boundary.
- The linker resolves the organization from the raffle's unique guild
  connection, matches partner identity by normalized project name/project X
  URL, reuses a non-terminal campaign, or creates a new Scheduled/Hosting
  collaboration. Terminal completed/submitted/cancelled relationships are not
  reopened for a later campaign.
- The once-per-minute bot automation sweep retries up to 50 published
  UPCOMING/LIVE/ENDED raffles that remain unlinked, so a transient database
  error after Discord publication is self-healing. Draw-time reconciliation
  also ensures the link before syncing winners and wallets.
- Collab Hub now reports the all-time connected-raffle count independently of
  grouped collaboration cards and provides a `View all N raffles` link to the
  organization raffle archive. A fresh production browser check counted all 59
  rows in `/:org/raffles` while the Hub reported 32 visible grouped
  collaboration relationships. Repeated GTD/FCFS rounds—and any relationship
  records outside the current unarchived workspace—explain why those totals are
  intentionally different.
- Bot tests cover collaboration project normalization, GTD/FCFS tagging, safe
  X-profile extraction, and protected auto-cleanup classification. Production
  smoke raffle #63 proved the Discord publish boundary creates the Hub link;
  dashboard deletion then removed the raffle, auto-created collaboration, and
  unused partner without touching manual CRM records.

### Collab debt closure and RH wallets — production verified

- New Discord attachment banners are now persisted before publication in the
  one-to-one `RaffleBannerAsset` table. The bot accepts only Discord attachment
  hosts and supported image types, enforces a 5 MB streamed limit, and rewrites
  `Raffle.bannerUrl` to the versioned public `/r/:id/banner` endpoint before
  Discord receives the post. Dashboard Vercel Blob uploads are unchanged.
- Migration `20260713230000_raffle_banner_assets` was applied successfully to
  production Neon on 2026-07-13. It is additive and cascades asset deletion
  with its source raffle.
- History import now opens a tenant-scoped preview showing unlinked, standard,
  selected, and grouped totals. Empty ended raffles, cancelled attempts, and
  test-named records are explicit opt-ins; exceptional attempts contribute no
  allocation unless they are ended records with entries.
- The Active summary card is now keyboard-accessible and toggles the complete
  active-status filter. The status selector exposes the same Active pipeline
  option.
- The Robinhood Chain migration
  `20260713234500_robinhood_wallet_chain` is applied. Teams can select
  `Robinhood Chain (RH)` on web or Discord raffle creation/editing; members can
  register the exact chain on web or with `/wallet`, and EVM format validation
  is shared by both runtimes.
- All 10 bot tests and all 47 dashboard tests pass. DB/bot/dashboard
  typechecks, Prisma validation, DB/bot builds, the dashboard production
  build, and `git diff --check` pass.
- Commits `61d605b`, `9ae01fb`, `d52e25c`, and `85b82e8` are pushed to
  `origin/main`. Both additive migrations are applied, the EC2 bot is online
  with the compiled cleanup/RH code, and production dashboard QA shows RH in
  both the team raffle builder and member wallet editor.
- Controlled no-ping smoke raffle #63 stored `ROBINHOOD`, published to Discord,
  and appeared as `KOS System QA` while the Hub moved from 59 to 60 connected
  raffles. Dashboard deletion returned the Hub to 59 and production database
  verification found no raffle, collaboration, or unused partner residue.
- A production-log audit found repeated entry clicks were correctly handled as
  duplicates but still caused noisy Prisma P2002 messages. Commit `d922ac0`
  replaces exception-driven inserts with transactional conflict skipping on
  both Discord and web. Only the winning insert increments `entryCount`; every
  raced repeat keeps the existing “already entered” response.

Current assumptions:

- “All raffle history” means every retained ended/cancelled raffle row. Deleted
  raffle records cannot be reconstructed from the current database.
- Cancelled repost attempts belong to the successful partner relationship for
  audit visibility but are not additional allocations or completed campaigns.
- “Hosted” begins only after Discord accepts the raffle post. A DRAFT row or a
  failed publish does not represent a real hosted collaboration.
- Multiple concurrently active raffles for the same normalized partner belong
  to one campaign; a raffle published after that relationship becomes terminal
  starts a new campaign for the same durable partner.
- `Raffle.createdById` identifies the team admin who hosted an imported raffle.
- Current production groups have one host each; the majority/recent tiebreaker
  is retained for future mixed-host history.
- A raffle banner remains attached-raffle media and is not inferred to be a
  partner logo.
- Robinhood Chain is treated as an EVM network for address formatting only;
  KOS does not perform signature or on-chain ownership verification.

Current technical debt:

- No actionable release debt remains from this hardening slice. The 40
  already-expired Discord interaction banners are an irrecoverable historical
  data limitation; their branded fallback is permanent and new uploads are
  durable.

Recommended next task:

- Add a tenant-scoped partner merge/split review workflow with a dry-run impact
  preview, source-raffle reassignment, audit entries, and undo-safe validation.

- Git worktree was clean before documentation changes.
- Prisma schema validates with Prisma 5.22.0.
- `pnpm typecheck` passes for DB, dashboard, and bot.
- `@kos/db`, `@kos/bot`, and `@kos/dashboard` build successfully when invoked
  individually.
- Next.js production build compiles all pages and API routes successfully.
- The first S2.5 hardening slice passes the dashboard TypeScript check and a
  fresh Next.js production build.
- The profile Tasks hub and org raffle detail UI hardening also pass dashboard
  TypeScript and a fresh Next.js production build.
- The legacy social-task rendering and responsive banner/card follow-up passes
  dashboard TypeScript and a fresh Next.js production build.
- The legacy social-task click/verify gate passes dashboard and bot TypeScript
  checks plus dashboard and bot production builds.
- The member task-card visual cleanup passes dashboard TypeScript and a fresh
  Next.js production build.
- The first product-wide UI refresh slice passes dashboard TypeScript and a
  fresh Next.js production build.
- The second product-wide UI refresh slice passes dashboard TypeScript,
  `git diff --check`, and a fresh Next.js production build.
- The points + weighted-role raffle slice passes dashboard/bot TypeScript,
  `git diff --check`, `@kos/db` build, `@kos/bot` build, and a fresh
  `@kos/dashboard` production build.
- The profile/full-width layout follow-up passes dashboard TypeScript and a
  fresh `@kos/dashboard` production build.
- Production migration `20260707170000_points_role_weights` has been applied
  to Neon via `pnpm --filter @kos/db migrate:deploy`.
- Commit `e0bd4c8` has been pushed to `origin/main`.
- EC2 bot deploy was run with `./scripts/deploy-ec2.sh`; it synced code,
  rebuilt `@kos/db` and `@kos/bot`, re-registered Discord slash commands,
  restarted PM2 process `kos-bot`, and returned
  `{"ok":true,"ready":true}` from `http://127.0.0.1:4000/internal/health`.
- Vercel production domain `https://kos-wl-bot-dashboard-3a8x.vercel.app`
  responds. `/me` redirects unauthenticated users to `/login?next=%2Fme`,
  `/me/points` redirects to `/login?next=%2Fme%2Fpoints`, and the new
  `/api/me/points` and `/api/kos/points` endpoints return `401` instead of
  `404`, confirming the points routes are live on the web deployment.
- Focused dashboard policy and tenant-isolation tests are available through
  `pnpm --filter @kos/dashboard test`; broader coverage remains incomplete.

## Handoff reconciliation

Claude's final message matches the shipped commits and most behavior. Important
precision points:

1. Community pages under `/c/:slug` do not require organization membership,
   but middleware still requires a signed session. They are not anonymous.
2. The new-raffle and edit modals can both select verification tasks. The
   raffle detail API now returns attached task-gate metadata.
3. X and visit-link tasks are attestations. They prove linked identity/click
   intent, not the underlying follow/like/repost/comment/visit action.
4. Rerolls are deterministic for their generated seed, but that seed is not
   persisted and the refreshed proof still exposes the original raffle draw
   commitment. Reroll reproducibility is therefore incomplete.
5. Billing is hidden from navigation only; `/:org/billing` remains reachable.
6. `/me/tasks` is no longer only a deep-link target. It now lists live raffles
   from public KOS communities, shows attached verification tasks and legacy
   raffle social/link tasks inline, and embeds the same web entry panel used by
   public raffle pages. Legacy social/link tasks are click-and-attest steps:
   users must open the link, then verify the step before entry.

## Known technical debt and risks

### High priority

- Automated tests now cover public raffle policy, duplication/tenant isolation,
  community discovery, X normalization, OAuth refresh/rate-limit resilience,
  and authenticated desktop/mobile Communities + Branding visuals. Draw logic,
  full eligibility parity, wallet validation, scheduler requests, and broader
  Discord member workflows still lack automated browser coverage.
- Documentation outside the new takeover docs is substantially pre-Phase 3.
  `README.md`, `GUIDE.md`, `docs/VERCEL.md`, deployment/security guides, and
  `.env.example` still emphasize the localhost control API and omit several
  Phase 2/3 environment variables.
- Dashboard image upload requires only base org membership, not
  `branding:edit` or another mutation permission.

### Correctness / product gaps

- `minMessages` is only a non-blocking bot flag and is ignored on web.
- Discord reaction lookup fetches at most 100 reaction users, so valid reactors
  beyond that page can be rejected.
- Bot inline Discord-task verification does not write an organization
  `AuditLog`; verification attempts generally are not audited as required by
  the Phase 3 specification.
- Notifications for rerolls notify new winners but do not notify replaced
  winners, and losers are intentionally omitted from the reroll call.
- Winner CSV export on the per-raffle dashboard route uses only
  raffle-specific `Wallet`; XLSX and org-wide wallet exports correctly fall
  back to `WalletProfile`.
- Public raffle pages show legacy honor-system social tasks but do not render
  Task Engine definitions until the signed-in entry checklist/API is loaded.

### Operational

- Proof artifacts retain an EC2-local cleanup copy and Discord delivery, but
  every production proof now also has a portable encrypted database copy for
  tenant-authorized dashboard downloads.
- Raffle deletion removes the live raffle post and EC2 proof files, but cannot
  remove the previously delivered proof-channel message because its Discord
  message ID is not stored.
- Legacy internal control API code/config remains even though production uses
  DB mediation.
- The scheduler is designed for one bot instance; multiple bot instances could
  race on state transitions and queued requests.
- Dependency versions are intentionally old enough to have major upgrades
  available (Prisma 5, Next 14); do not upgrade incidentally.

## Recommended next task

Add a lightweight historical-partner review and merge/split workflow, then run
the controlled Phase 4 operational acceptance pass:

1. review the 34 imported partners, merge genuine brand/name aliases, split any
   false social match, and preserve all unique source-raffle links;
2. create a collaboration, assign a teammate, add a sanitized note and private
   attachment, attach/create a raffle, and exercise the reminder workflow;
3. complete the raffle, reconcile a registered member wallet, export the
   submission file, and download all three portable proof artifacts;
4. convert the acceptance path into authenticated browser/API tests covering
   tenant isolation, private file authorization, wallet conflicts, and status
   automation;
5. after acceptance, start the full Campaigns layer while keeping points,
   rewards, raffles, and Discord/web participation on the shared ledgers.

## Member activity and private proof hardening — committed/deployed

- Participant identities are clickable from the organization Participants
  table, live raffle participant table, points leaderboard/recent activity,
  and winner-wallet table.
- `/:org/participants/:userId` consolidates tenant-scoped raffle entries,
  active/replaced wins, points balance and events, task verification, reward
  claims, entry weights, Discord identity snapshots, and permitted wallet-chain
  registration status.
- The member route requires `participant:view`, proves that the user has
  activity owned by the current organization, scopes guild-backed records by
  connected guild IDs, scopes native records by `organizationId`, and requires
  `wallet:view` before showing even wallet registration status. It never shows
  wallet addresses.
- Totals use database aggregates; activity lists are bounded to recent rows so
  heavily active members do not create unbounded dashboard responses.
- Discord winner announcements now use
  `Community × Project — WL Raffle Finished`, with the linked organization name
  and the Discord guild name as a fallback.
- Community branding now carries into generated proof cards/reports by using
  the organization name/logo when available.
- When `hideEntries` is enabled, the winner announcement, proof Discord embed,
  PNG card, and PDF report omit entry totals entirely. No `Private` label or
  placeholder is rendered. The winners-only CSV never contained entry totals.
- Added bot presentation tests for community/project winner titles and private
  completion output.

Verification:

- `pnpm --filter @kos/dashboard typecheck`
- `pnpm --filter @kos/bot typecheck`
- `pnpm --filter @kos/dashboard test` — 7 files, 19 tests passed.
- `pnpm --filter @kos/bot test` — 2 tests passed.
- `pnpm --filter @kos/bot build`
- `pnpm --filter @kos/dashboard build`
- `git diff --check`

No schema migration or environment change is required. The working tree has
been committed and pushed as part of `6f252d7`.

## Ended member raffles and team deletion — committed/deployed

- `/api/me/tasks` retains `raffles` for up to 50 live raffles and adds a
  separate `endedRaffles` collection for the 30 most recently ended raffles.
  Historical cards include inactive attached task definitions so members can
  still understand the requirements that applied when the raffle ran.
- `/me/raffles` now has separate **Enter raffles** and **Ended raffles**
  sections. Ended cards retain banners, community/project details, visibility-
  safe entry totals, a compact task-completion summary, and results links while
  replacing entry with an explicit `Raffle ended` panel. Full historical task
  rows load only after **Review tasks**, avoiding an oversized 30-card page.
- Focused ended raffle views render the same historical tasks in read-only mode
  and disable task verification/open actions. `EntryPanel` also uses the exact
  `Raffle ended` state for ENDED records.
- Team action menus expose **Delete raffle** only to owners/roles with
  `raffle:delete`, across the overview, raffle list, and raffle detail page.
  The confirmation explains cascading removal and is keyboard dismissible.
- Dashboard deletion is tenant-scoped and idempotent. It immediately changes
  the raffle to CANCELLED and writes `RAFFLE_DELETE_REQUEST`; no Discord or EC2
  filesystem side effect runs from Vercel.
- The bot scheduler consumes deletion requests before publish/edit/draw work,
  removes the shared Discord raffle post, removes stored PDF/CSV/PNG proof
  files, records the deletion audit, and deletes the raffle row. Existing
  Discord `/raffle delete` now receives the same proof cleanup and audit-order
  correction.
- Added route tests for tenant isolation, atomic cancellation/queueing, audit
  logging, and idempotent repeat requests.

Verification and deployment:

- `pnpm typecheck` passes for DB, dashboard, and bot.
- `pnpm test` passes: dashboard 22 tests across eight files; bot two tests.
- `pnpm build` passes for DB, dashboard, and bot.
- Application commit `6f252d7` (`Add member insights and raffle lifecycle
controls`) and compact ended-history follow-up `eef3257` were pushed to
  `origin/main`.
- EC2 deploy rebuilt DB/bot, registered seven guild commands, restarted PM2
  process `kos-bot`, reported `online`, and returned
  `{"ok":true,"ready":true}` from the internal health endpoint.
- Both Vercel projects reported successful/Ready production deployments for
  `eef3257`. Deployment `dpl_CCYkxNL7JGAs5yuZsquSEvGRhFbi` was verified as
  commit `eef3257` and explicitly assigned to `https://raffle.koslabs.app`.
- Authenticated production QA confirmed `/me/raffles` exposes separate live
  and ended sections with 30 recent ended raffles and read-only ended states.
  It also confirmed all 59 team raffle rows expose Actions and that an expanded
  menu includes **Delete raffle**. No raffle was deleted during QA.
- No schema migration or environment-variable change is required.

## Changes in this takeover task

Documentation only:

- `docs/AGENTS.md` — created.
- `docs/HANDOFF.md` — created.
- `docs/ARCHITECTURE.md` — replaced stale single-tenant architecture with the
  current Phase 3 topology and flows.
- `docs/DECISIONS.md` — created to capture accepted product and architecture
  decisions.
- `docs/PROJECT_RULES.md` — created.

No application logic, schema, migration, environment variable, secret,
deployment, or production state was changed in that initial takeover
checkpoint. The documentation was committed as `e0acedf` before hardening
began.

## S2.5 hardening progress

### Raffle task-gate editing and atomic updates — complete locally

- Raffle detail data now includes current active `RaffleTask` links and the
  organization's available active task definitions.
- The edit modal renders the verified-task checklist and sends
  `verificationTaskIds` with saves.
- The raffle detail API includes attached task metadata.
- Raffle scalar changes, eligible-role replacement, and task-gate replacement
  now run in one Prisma transaction.
- Duplicate role/task IDs are normalized before insertion.
- Updating legacy social tasks merges them into the existing requirements JSON
  instead of erasing account-age, server-age, reaction, or extra-role gates.

Verification at that point: dashboard typecheck and production build passed;
no database, Discord, or browser integration smoke test was run for that
specific slice. A focused dashboard test harness was added later.

### Profile task hub and org raffle detail cleanup — committed/pushed

- `/api/me/tasks` now supports two modes:
  - no `raffle` query param: returns up to 50 live raffles from non-suspended
    public KOS communities, plus the signed-in user's attached task completion
    states and the raffle's legacy social/link tasks from `requirements.tasks`;
  - `?raffle=N`: preserves the existing one-raffle task detail response.
- `/me/tasks` now shows active raffle cards with inline Task Engine verification
  tasks, legacy Follow/Like/Retweet/etc. social steps, X-link prompting, task
  verification buttons, a focus view link, and the existing `EntryPanel` so
  members can complete tasks and enter from the Tasks tab.
- `/me/tasks?raffle=N` now keeps the focused task list but also embeds the web
  entry panel and no longer tells users to enter in Discord after completing
  tasks.
- Legacy social/link tasks render as "Open step" actions, not fake verified
  checks, because they are honor-system links rather than X API checks.
- Legacy social/link tasks now persist click and verify attestations as guild
  `Log` rows (`SOCIAL_TASK_CLICK` and `SOCIAL_TASK_VERIFY`) with a stable
  `taskKey` in metadata. This avoided a production database migration but means
  these attestations are state stored in the audit log table.
- Web entry gates and Discord bot entry gates both require those legacy
  social/link tasks to be verified. The bot reuses its existing
  `tasks_incomplete` response and points users to `/me/tasks?raffle=N`.
- Active raffle cards now use a compact natural-aspect banner strip, not a
  large side column or forced 16:9/vertical frame. The task rows are now a
  cleaner one-CTA checklist (`Open task` -> `Verify` -> `Verified`), and the
  embedded entry panel uses a compact style inside the profile Tasks hub.
- The org raffle detail page now renders an `Entry Requirements` card for
  wallet, account-age, server-age, reaction, Task Engine, and legacy social
  requirements instead of dumping `requirements` JSON.
- The org raffle detail winners empty state is now a designed "Winners pending"
  card instead of plain text.

Verification: `pnpm --filter @kos/dashboard typecheck`,
`pnpm --filter @kos/bot typecheck`, `pnpm --filter @kos/dashboard build`, and
`pnpm --filter @kos/bot build` pass with a placeholder `DATABASE_URL` for the
dashboard build. The latest UI cleanup was verified with
`pnpm --filter @kos/dashboard typecheck` and
`pnpm --filter @kos/dashboard build`. Changes were pushed to GitHub `main` for
Vercel deployment. No authenticated browser smoke test or live Discord gate
check was run.

### Product UI refresh slice 1 — committed/pushed

- Dark-mode design tokens now follow the premium KOS palette more closely:
  `#0A0A0A` background, `#111111` panels, `#181818` cards, subtle borders,
  electric-blue primary accents, purple secondary accents, stronger focus
  states, and more polished card/button depth.
- Shared primitives were refreshed: stat cards, page titles, segmented tabs,
  cards, empty states, inputs, badges, and primary buttons now establish the
  new SaaS baseline across existing pages.
- Org manager shell now has a collapsible desktop sidebar, premium command
  center header, stronger current-page state, command/search bar treatment, and
  visible disabled Points/Rewards IA placeholders.
- Member `/me` shell now shares the new dark premium header, gradient KOS mark,
  segmented navigation, and wider content frame.
- The org dashboard overview was refreshed with clearer hierarchy, improved
  stats, chart framing, live refresh affordance, and sharper quick actions.
- Login was redesigned as a premium split hero/auth panel instead of a simple
  centered card.

Verification: `pnpm --filter @kos/dashboard typecheck` and
`pnpm --filter @kos/dashboard build` pass with a placeholder `DATABASE_URL`.
No authenticated visual/browser QA was run.

### Product UI refresh slice 2 — committed/pushed/deployed

- Shared design system was expanded with premium SaaS surfaces:
  - stronger Inter/Geist/SF-style font stack;
  - larger rounded cards/buttons/inputs;
  - reusable `TableShell` with sticky headers, horizontal scrolling, and
    consistent row hover treatment;
  - improved empty states, page title hero treatment, metrics, labels, and
    focus styling.
- Data-heavy org/admin pages now use the shared table treatment:
  `/[org]/raffles`, `/[org]/participants`, `/[org]/wallets`,
  `/[org]/analytics` host table, `/admin`, `/admin/users`,
  `/admin/subscriptions`, and the live participant table on raffle detail.
- Public community and raffle pages were redesigned around premium cards,
  better hierarchy, and mobile-friendly spacing.
- Banner rendering no longer forces a wide horizontal crop on public community
  pages, public raffle pages, or profile task cards. Banners now render as
  natural-aspect contained media with max-height limits and polished backdrop
  treatment, so vertical/square/wide project art can all fit.
- Public raffle steps now render as clean numbered cards instead of a plain
  list.
- `/me/tasks` raffle cards were tightened further: cleaner card shell,
  refined task rows, clearer status/points badges, larger CTA column, and the
  compact entry panel/gate checklist now uses premium nested cards.
- Member profile, communities, history, and wallet pages were pulled into the
  same visual language with stronger stats/actions, richer community cards,
  cleaner history cards, and a more polished wallet editor.
- The web entry panel checklist now lays out gates as cards on desktop/mobile
  instead of a dense plain list.
- New/edit raffle modals were widened and restyled as premium modal windows
  with clear section hierarchy, mobile padding, and stronger close/action
  treatment while preserving existing behavior.

Verification:

- `pnpm --filter @kos/dashboard typecheck`
- `git diff --check`
- `DATABASE_URL=postgresql://placeholder:placeholder@127.0.0.1:5432/placeholder pnpm --filter @kos/dashboard build`

No authenticated browser visual QA was run.

### Points and weighted role raffles — committed/pushed/deployed, migration applied

- Migration `20260707170000_points_role_weights` adds:
  - `Raffle.useRoleWeights`;
  - `Participant.weight`;
  - `RoleWeight`;
  - `PointsLedger`.
- Production Neon migration was applied successfully with
  `pnpm --filter @kos/db migrate:deploy`.
- Task Engine completions now award points exactly once per
  `(organizationId, userId, taskId)` through the append-only
  `PointsLedger`.
- Points award paths are wired through:
  - web task verification;
  - manual review approvals;
  - bot inline Discord join/role verification.
- Members can view balances at `/me/points`; org managers can view a
  leaderboard and recent point awards at `/:org/points`.
- Org managers can configure role multipliers under
  `/:org/settings` → Weighted raffle roles. The UI uses sliders; the API
  stores multipliers above `1×` and treats missing rows as default `1×`.
- New/edit raffle modals can enable `useRoleWeights`. Public and admin raffle
  views surface when a draw is weighted.
- Web and Discord entry both snapshot the participant's draw weight at entry
  time. The value is the maximum configured multiplier among the member's held
  roles; missing/unconfigured roles default to `1×`.
- Final draws and rerolls use deterministic weighted sampling when
  `useRoleWeights` is enabled and the existing uniform sampler otherwise.
  Weighted draw audit metadata records that the draw was weighted and the total
  eligible weight.
- The org dashboard header now includes a persistent `/me` profile button and
  avatar link, so users are no longer forced to find the profile link at the
  bottom of the sidebar.

Verification:

- `pnpm --filter @kos/dashboard typecheck`
- `pnpm --filter @kos/bot typecheck`
- `git diff --check`
- `pnpm --filter @kos/db build`
- `pnpm --filter @kos/bot build`
- `DATABASE_URL=postgresql://placeholder:placeholder@127.0.0.1:5432/placeholder pnpm --filter @kos/dashboard build`

Operational note: sourcing the entire root `.env` before `next build` sets a
non-standard `NODE_ENV` and can cause Next/React prerender failures. Use the
dashboard's normal Vercel environment or set only the needed variables for
local build verification.

Deployment verification:

- Code committed as `e0bd4c8` (`Ship points, weighted raffles, and UI refresh`)
  and pushed to `origin/main`.
- Production Neon migration `20260707170000_points_role_weights` applied.
- EC2 bot deployed via `./scripts/deploy-ec2.sh`; PM2 reported `kos-bot`
  online and the local internal health endpoint returned
  `{"ok":true,"ready":true}`.
- Vercel production route canaries for the new points slice returned expected
  auth responses rather than not-found responses:
  `/api/me/points` → `401`, `/api/kos/points` → `401`,
  `/me/points` → `307 /login?next=%2Fme%2Fpoints`.

### Profile layout and footer follow-up — committed/pushed/deployed

- Removed decorative bottom footers from the member shell and org dashboard
  shell so `Powered by KOS` no longer appears as a stuck bottom bar while
  navigating app pages.
- Removed the bottom footer-style branding line from public community pages.
- Expanded the member `/me/*` shell from a centered `max-w-6xl` frame to a
  full-width content area with responsive page padding, giving profile, tasks,
  points, wallet, history, and communities pages more room on desktop.
- The member header now uses full-width spacing, keeps the KOS mark fixed, and
  lets the tab nav scroll cleanly when horizontal space is tight.

Verification:

- `corepack pnpm --filter @kos/dashboard typecheck`
- `DATABASE_URL=postgresql://placeholder:placeholder@127.0.0.1:5432/placeholder corepack pnpm --filter @kos/dashboard build`
- Code committed as `eea9273` (`Fix profile layout footer spacing`) and
  pushed to `origin/main`.
- Vercel production build changed from `7_xpqp9WPfMPaNH-RVtNU` to
  `M9DVZBMCojLuMapfxppx1`, confirming the web deployment rolled over.

Operational note: invoking the Codex-bundled `pnpm` currently resolves to
pnpm 11, while this repository is pinned to `pnpm@9.12.0`. Use
`corepack pnpm ...` for local verification to avoid pnpm 11's unrelated
build-approval prompts and workspace-file scaffolding.

### Typography follow-up — committed/pushed/deployed

- The dashboard initially moved from device/system fallback fonts to tracked
  Inter font assets.
- Global typography now routes through `--font-kos-sans` and enables Inter's
  readability alternates for cleaner UI text rendering.

Verification:

- `corepack pnpm --filter @kos/dashboard typecheck`
- `git diff --check`
- `DATABASE_URL=postgresql://placeholder:placeholder@127.0.0.1:5432/placeholder corepack pnpm --filter @kos/dashboard build`
- Code committed as `c5c5a08` (`Load proper dashboard font`) and pushed to
  `origin/main`.
- Vercel production build changed to `vyHDOsTNlFBJAuqCOBxyJ`; the served CSS
  contains both `--font-kos-sans` and `@font-face`, confirming the self-hosted
  Inter font is active in production.

### Points channel, rewards, and Discord parity slice — committed/pushed/deployed

- Migration `20260707230000_rewards_points_channel` adds:
  - `Guild.defaultPointsChannelId`;
  - `Reward`;
  - `RewardRedemption`;
  - `RewardRedemptionStatus`.
- Typography was upgraded again from two static local Inter weights to the
  full Inter variable family through `next/font/google`, so medium/semibold
  and heading weights are no longer browser-synthesized.
- Org managers can configure a points channel from `/:org/points`; Discord
  admins can also set it with `/config channels points:#channel`.
- Task point awards and reward redemptions post best-effort updates to the
  configured points channel.
- Org managers can create/pause rewards and fulfill/refund pending claims at
  `/:org/rewards`.
- Members can browse and redeem rewards at `/me/rewards`; `/me/points` now
  links directly to both earning tasks and spending rewards.
- Discord parity added:
  - `/points balance`, `/points leaderboard`, `/points panel`;
  - `/tasks list`, `/tasks verify`;
  - `/rewards list`, `/rewards redeem`, `/rewards mine`;
  - manager-only `/rewards create`, `/rewards fulfill`, `/rewards cancel`.
- Reward redemptions spend points through the append-only `PointsLedger` with
  negative `REWARD_REDEEM` rows. Cancelled/rejected pending claims refund via
  positive `REWARD_REFUND` rows and restore stock when the reward has limited
  inventory.
- Limited-stock redemptions claim stock with an atomic conditional decrement on
  both web and Discord paths to avoid overselling during concurrent clicks.

Verification:

- `corepack pnpm --filter @kos/db build`
- `corepack pnpm --filter @kos/bot typecheck`
- `corepack pnpm --filter @kos/dashboard typecheck`
- `corepack pnpm --filter @kos/bot build`
- `DATABASE_URL=postgresql://placeholder:placeholder@127.0.0.1:5432/placeholder corepack pnpm --filter @kos/dashboard build`
- `git diff --check`
- Code committed as `b4485ea` (`Launch points rewards and Discord parity`) and
  pushed to `origin/main`; the follow-up atomic stock-claim fix was committed
  as `6a6a5d2` (`Make reward stock claims atomic`) and pushed to `origin/main`.
- Production Neon migration `20260707230000_rewards_points_channel` applied
  successfully via `corepack pnpm --filter @kos/db migrate:deploy`.
- A fresh production migration check after `6a6a5d2` reported 18 migrations
  and "No pending migrations to apply."
- EC2 bot deployed again via `./scripts/deploy-ec2.sh` after `6a6a5d2`;
  Discord slash command count remained 7, PM2 reported `kos-bot` online, and
  the local internal health endpoint returned `{"ok":true,"ready":true}`.
- Vercel production serves the rewards routes: `/api/me/rewards` returns `401`
  and `/me/rewards` redirects to `/login?next=%2Fme%2Frewards`. The Vercel
  project is assumed to auto-deploy `main`; this shell has no Vercel CLI/API
  credential to inspect the deployment record directly.

### Standalone member tasks clarity — committed/pushed/deployed

- `/api/me/tasks` now returns two explicit member lanes:
  - `taskGroups`: active standalone Task Engine tasks grouped by community,
    with each member's completion/click state and current org point balance;
  - `raffles`: live raffle task workspaces for the Raffles tab/focused
    compatibility flows.
- `/me/points` now leads with "Standalone earning tasks" so members can
  complete org-created tasks and earn points even when those tasks are not
  attached to a raffle.
- Raffle task workspaces belong in `/me/raffles?raffle=N` (and the hidden
  `/me/tasks` compatibility route), preserving web raffle entry behavior
  without mixing raffle gates into the Points tab.
- Web X/link/visit tasks now use the same Open → Verify flow as legacy raffle
  social steps: members must open the task link before the server accepts
  verification. Already-verified tasks remain backward-compatible.
- Org task-builder copy now explains that active tasks appear immediately in
  the member points/tasks workspace, and should be attached to raffles only
  when they also gate entry.
- `/me/points` is the member earning surface for standalone point tasks.
- Discord already exposes standalone org tasks through `/tasks list` and
  `/tasks verify`; `/points panel` copy now says that explicitly.

Verification:

- `corepack pnpm --filter @kos/dashboard typecheck`
- `corepack pnpm --filter @kos/bot typecheck`
- `git diff --check`
- `DATABASE_URL=postgresql://placeholder:placeholder@127.0.0.1:5432/placeholder corepack pnpm --filter @kos/dashboard build`
- `corepack pnpm --filter @kos/bot build`
- Code committed as `a8f44b9` (`Clarify standalone member tasks`) and pushed
  to `origin/main`.
- EC2 bot deployed via `./scripts/deploy-ec2.sh`; Discord slash command count
  remained 7, PM2 reported `kos-bot` online, and the local internal health
  endpoint returned `{"ok":true,"ready":true}`.
- Vercel production route canaries for the member task surface returned
  expected auth responses: `/api/me/tasks` → `401`, `/me/tasks` →
  `307 /login?next=%2Fme%2Ftasks`.

No database migration is required; the implementation reuses
`TaskDefinition`, `TaskCompletion`, `PointsLedger`, and `Log` for click state.

### Discord raffle task verification parity — committed/pushed/deployed

- Discord raffle entry no longer pushes members to the website when raffle
  social/link tasks are incomplete.
- Live raffle posts now render a Verify button row for legacy
  `requirements.tasks` steps, alongside the existing task link buttons.
- If a member clicks Enter before tasks are complete, the ephemeral Discord
  response lists the missing tasks and includes Discord-native buttons:
  task link buttons where a URL exists plus Verify buttons for each missing
  step.
- Pressing Verify for a legacy raffle task writes the same
  `SOCIAL_TASK_VERIFY` audit/log state used by the web gate, then immediately
  re-attempts entry. If all gates pass, the member is entered automatically.
- Pressing Verify for a Task Engine raffle task runs the existing bot-side task
  verifier, awards points when applicable, then immediately re-attempts entry.
- No database migration is required; the implementation reuses the existing
  raffle requirements JSON, `TaskCompletion`, `PointsLedger`, and `Log`.

Verification:

- `corepack pnpm --filter @kos/bot typecheck`
- `corepack pnpm --filter @kos/bot build`
- `corepack pnpm --filter @kos/dashboard typecheck`
- `DATABASE_URL=postgresql://placeholder:placeholder@127.0.0.1:5432/placeholder corepack pnpm --filter @kos/dashboard build`
- `git diff --check`
- Code committed as `3a51112` (`Restore Discord raffle task entry`) and pushed
  to `origin/main`.
- EC2 bot deployed via `./scripts/deploy-ec2.sh`; Discord slash command count
  remained 7, PM2 reported `kos-bot` online, and the local internal health
  endpoint returned `{"ok":true,"ready":true}`.

### Member profile IA cleanup — committed/pushed/deployed

- Member navigation now exposes a dedicated `/me/raffles` panel and removes the
  visible Tasks tab.
- `/me/raffles` is intentionally entry-focused: live raffle cards, stats,
  `EntryPanel` controls, and focused `/me/raffles?raffle=N` task/entry flows
  when a raffle gate needs task verification.
- `/me/points` owns earning: it keeps balances/recent activity and embeds the
  reusable standalone task workspace below the points summary.
- `/me/tasks` remains available as a hidden compatibility route for old links,
  but new UI links and gate "Fix it" links point to `/me/points` for earning
  tasks or `/me/raffles?raffle=N` for raffle-specific gates.
- Auth middleware now preserves the full path and query in `next`, so
  unauthenticated focus links such as `/me/raffles?raffle=N` return to the
  same focused view after login.
- Profile and Rewards CTAs now route users to `/me/raffles` for entry and
  `/me/points` for earning.
- Org task-builder and raffle-builder copy now says member tasks appear in the
  Points panel, not a Tasks tab.
- Discord `/tasks verify` fallback link and `/points panel` copy now point to
  the web Points panel.

Verification:

- `corepack pnpm --filter @kos/dashboard typecheck`
- `corepack pnpm --filter @kos/bot typecheck`
- `git diff --check`
- `DATABASE_URL=postgresql://placeholder:placeholder@127.0.0.1:5432/placeholder corepack pnpm --filter @kos/dashboard build`
- `corepack pnpm --filter @kos/bot build`
- Code committed as `aea02b2` (`Split member raffles and points panels`) and
  pushed to `origin/main`.
- EC2 bot deployed via `./scripts/deploy-ec2.sh`; Discord slash command count
  remained 7, PM2 reported `kos-bot` online, and the local internal health
  endpoint returned `{"ok":true,"ready":true}`.
- Vercel production route canaries for the new member IA returned expected auth
  redirects instead of not-found responses: `/me/raffles` →
  `307 /login?next=%2Fme%2Fraffles` and `/me/points?raffle=1` → `307`.
- Follow-up middleware fix verified with
  `corepack pnpm --filter @kos/dashboard typecheck`,
  `DATABASE_URL=postgresql://placeholder:placeholder@127.0.0.1:5432/placeholder corepack pnpm --filter @kos/dashboard build`,
  and `git diff --check`.

No database migration is required; this is a dashboard/bot-copy IA cleanup.

### Dashboard search, mobile member sidebar, raffle/points IA correction, and Discord entry feedback — committed/pushed/deployed

- Org dashboard search now performs real work instead of silently falling back
  to the unfiltered raffle list:
  - section keywords such as `dashboard`, `raffles`, `points`, `wallets`,
    `settings`, and `team` jump directly to that org section;
  - `#123` / `123` still opens a raffle detail page;
  - all other text searches the org raffle API by project name, title,
    description, or exact numeric ID.
- `/:org/raffles` now reads the `q` query string, shows search-result copy,
  calls `/api/:org/raffles?q=...`, and exposes a clear-search action.
- Member mobile navigation now opens a drawer/sidebar instead of relying on the
  horizontal tab rail. The drawer includes the member tabs plus a prominent
  `Team dashboards` switcher link so mobile users can get back to org
  dashboards quickly.
- `/me/points` now shows standalone point-earning tasks only. It no longer
  renders live raffle task workspaces inside the Points tab.
- Raffle-specific task gates now route to `/me/raffles?raffle=N`, where members
  can open/verify raffle steps and enter from the same Raffles tab.
- `/me/tasks` remains a hidden compatibility route for older deep links and can
  still render the reusable standalone + raffle task workspace.
- Org dashboard logos now prefer the configured org logo, then fall back to the
  connected Discord guild icon for both the active dashboard and the org
  switcher list, with initials as the final fallback.
- Live Discord raffle embeds now show entries while the raffle is live when
  entries are not hidden.
- Successful Discord enter/leave actions now trigger a targeted refresh of that
  raffle's Discord post so the live entry count catches up immediately.
- Discord task verification feedback now names the exact raffle/project
  (`Project · Title (#id)`) and retries entry for that same raffle, avoiding
  generic feedback when multiple raffles are live in the server.

Verification:

- `corepack pnpm --filter @kos/dashboard typecheck`
- `corepack pnpm --filter @kos/dashboard build`
- `corepack pnpm --filter @kos/bot typecheck`
- `corepack pnpm --filter @kos/bot build`
- `git diff --check`
- Code committed as `52157fd` (`Fix dashboard search and raffle entry UX`) and
  pushed to `origin/main`.
- EC2 bot deployed via `./scripts/deploy-ec2.sh`; Discord slash command count
  remained 7, PM2 reported `kos-bot` online, and the local internal health
  endpoint returned `{"ok":true,"ready":true}`.
- Vercel is expected to auto-deploy the dashboard from the `main` push; no
  Vercel CLI/API credential is available in this local shell to inspect the
  deployment record directly.

No database migration is required; this is a dashboard UI/API routing update
plus a Discord interaction/rendering fix.

### Default raffle channels — committed/pushed/deployed

- Added `Guild.defaultRaffleChannelId` with migration
  `20260709090000_default_raffle_channel`.
- Org Settings now includes a "Default raffle channels" card per connected
  Discord server:
  - raffle post channel;
  - winners announcement channel;
  - proof delivery channel.
- Settings saves through `PATCH /api/:org/guilds/:guildId/defaults`, gated by
  `settings:edit`.
- `/api/:org/guilds` and `/api/:org/guilds/:guildId/meta` now expose channel
  defaults for the Settings card and raffle builder.
- The dashboard New Raffle modal now prefills the selected server's default
  raffle/winner/proof channels, but hosts can still override all three before
  publishing.
- Dashboard raffle creation falls back to the configured default raffle post
  channel when no channel is provided; if neither exists, it returns a clear
  "configure one in Settings" error.
- Discord `/config channels` now accepts a `raffle` channel option and shows the
  configured default raffle channel in `/config show`.
- Discord `/raffle create` now starts from the configured default raffle post
  channel when present, falling back to the current Discord channel otherwise.

Verification:

- `corepack pnpm --filter @kos/db generate`
- `corepack pnpm --filter @kos/db build`
- `corepack pnpm --filter @kos/dashboard typecheck`
- `corepack pnpm --filter @kos/dashboard build`
- `corepack pnpm --filter @kos/bot typecheck`
- `corepack pnpm --filter @kos/bot build`
- `git diff --check`
- Code committed as `bfb09c9` (`Add default raffle channel settings`) and
  pushed to `origin/main`.
- Migration `20260709090000_default_raffle_channel` applied locally using
  `apps/dashboard/.env.local` and applied to production Neon using
  `apps/dashboard/.env.vercel`.
- EC2 bot deployed via `./scripts/deploy-ec2.sh`; Discord slash command count
  remained 7, PM2 reported `kos-bot` online, and the local internal health
  endpoint returned `{"ok":true,"ready":true}`.
- Vercel is expected to auto-deploy the dashboard from the `main` push; no
  Vercel CLI/API credential is available in this local shell to inspect the
  deployment record directly.

### Inline raffle tasks and shared same-link verification — committed/pushed/deployed

- `/me/raffles` now renders each live raffle's task controls directly inside
  the raffle card above the entry checklist, so members can open/verify tasks
  without clicking "Fix it" into a separate focused view.
- The entry checklist still shows unmet task gates, but when inline task
  controls are present it tells members to use the raffle steps above instead
  of linking away.
- Verifying/opening a legacy social/link raffle task now refreshes all live
  raffle cards and entry panels in the member Raffles tab.
- Legacy social/link task logs now include a URL-derived `sharedTaskKey` in
  addition to the existing per-raffle `taskKey`.
- Web task status, web entry gates, and Discord bot entry gates now accept
  either the per-raffle key or the shared URL key. This means once a member
  opens/verifies a specific link, other raffles with that exact same link show
  the matching clicked/verified state and can unlock entry without repeating
  the same task.
- Existing historical logs remain valid because the old `taskKey` path is still
  checked first.

Verification:

- `corepack pnpm --filter @kos/dashboard typecheck`
- `corepack pnpm --filter @kos/dashboard build`
- `corepack pnpm --filter @kos/bot typecheck`
- `corepack pnpm --filter @kos/bot build`
- `git diff --check`
- Code committed as `72c3347` (`Inline raffle tasks and share link
verification`) and pushed to `origin/main`.
- EC2 bot deployed via `./scripts/deploy-ec2.sh`; Discord slash command count
  remained 7, PM2 reported `kos-bot` online, and the local internal health
  endpoint returned `{"ok":true,"ready":true}`.
- Vercel is expected to auto-deploy the dashboard from the `main` push; no
  Vercel CLI/API credential is available in this local shell to inspect the
  deployment record directly.

No database migration is required; this uses existing `Log.metadata`.

### Discord raffle-enter confirmation hardening — committed/pushed/deployed

- Discord raffle entry success replies now explicitly say
  `Raffle entered` and include a disabled per-user Discord button labeled
  `Raffle entered ✓`.
- Duplicate enter clicks also return the same entered state instead of a plain
  text-only "already entered" response, and they trigger a best-effort raffle
  post refresh to catch stale entry-count renders.
- This intentionally does not mutate the public `Enter Giveaway` button into
  `Entered`, because that Discord message is shared by every server member; the
  entered state must be shown in the member's ephemeral interaction response.
- Website enter/leave now sets `Raffle.editRequestedAt` while updating
  `entryCount`, allowing the EC2 bot scheduler to refresh the Discord raffle
  post after web entries and exits.
- No database migration is required; this uses the existing
  `editRequestedAt` dashboard-to-bot mediation flow.

Verification:

- `corepack pnpm --filter @kos/bot typecheck`
- `corepack pnpm --filter @kos/dashboard typecheck`
- `corepack pnpm --filter @kos/bot build`
- `DATABASE_URL=postgresql://placeholder:placeholder@127.0.0.1:5432/placeholder corepack pnpm --filter @kos/dashboard build`
- `git diff --check`
- Code committed as `0102cc9` (`Clarify Discord raffle entry confirmation`)
  and pushed to `origin/main`.
- EC2 bot deployed via `./scripts/deploy-ec2.sh`; Discord slash command count
  remained 7, PM2 reported `kos-bot` online, and the local internal health
  endpoint returned `{"ok":true,"ready":true}`.
- Vercel is expected to auto-deploy the dashboard API update from the `main`
  push; no Vercel CLI/API credential is available in this local shell to
  inspect the deployment record directly.

### Cancelled raffle URL hardening and dashboard repost — committed/pushed/deployed

- Root cause confirmed from production audit rows and EC2 PM2 logs: raffles
  #58-#60 were rejected by Discord with `50035` because legacy task button URLs
  contained trailing spaces. Raffle #57 was published earlier but its later
  message refreshes failed for the same reason.
- Dashboard create/edit APIs now trim and validate HTTP(S) task/project URLs
  before persistence.
- Discord embed/component rendering performs the same validation defensively,
  allowing existing affected rows to publish safely without a data migration.
- Discord publish failures now retain the detailed Discord field error instead
  of replacing it with the generic `Invalid Form Body` summary.
- Cancelled raffle detail pages show the latest publish-failure audit message.
- Users with `raffle:edit` can click **Repost raffle** for an unexpired
  cancelled raffle. The API clears stale message state and returns it to
  `DRAFT`; the EC2 scheduler publishes it on its next tick using the existing
  database-mediated flow. Entries and raffle configuration are preserved.
- Repost is rejected for non-cancelled raffles, expired raffles, missing
  channels, invalid IDs, and out-of-organization records.
- No database migration is required.

Verification:

- `corepack pnpm --filter @kos/bot typecheck`
- `corepack pnpm --filter @kos/bot build`
- `corepack pnpm --filter @kos/dashboard typecheck`
- `DATABASE_URL=postgresql://placeholder:placeholder@127.0.0.1:5432/placeholder corepack pnpm --filter @kos/dashboard build`
- `git diff --check`
- Production-row smoke test built raffle #60's Discord components and confirmed
  the stored task URLs now render without trailing whitespace.
- Code committed as `108acb2` (`Fix cancelled raffle repost flow`) and pushed
  to `origin/main`.
- EC2 bot deployed via `./scripts/deploy-ec2.sh`; PM2 reported `kos-bot` online
  and the internal health endpoint returned `{"ok":true,"ready":true}`.
- Both connected Vercel deployment statuses completed successfully for commit
  `108acb2`.
- Signed-in production browser verification on `raffle.koslabs.app` confirmed
  the cancelled-raffle failure panel, trimmed task links, and **Repost raffle**
  button are live. No raffle was requeued during verification.

### Public raffle sharing and configuration-only duplication — committed/pushed/deployed

- Added canonical anonymous SSR raffle pages at `/r/:id`. Middleware explicitly
  allows this route while `/c/:slug` remains session-gated.
- Public pages show natural-aspect banners, project/community identity, inferred
  GTD/FCFS type, status, spots, visible entry count, schedule, live countdown,
  Discord roles, tasks, rules, winners, and verifiable draw commitment without
  exposing any organization controls or entrant identities.
- Signed-out visitors receive a prominent Discord login CTA that returns to the
  same raffle. Signed-in visitors reuse the existing web gate evaluator and
  enter/leave APIs, so Discord roles and all current eligibility semantics stay
  consistent.
- Added canonical, Open Graph, and Twitter metadata with the banner as the share
  image. Public links use `https://raffle.koslabs.app/r/:id` by default and can
  be overridden at build time with `NEXT_PUBLIC_RAFFLE_ORIGIN`.
- Added accessible Actions menus to live/upcoming dashboard cards, raffle table
  rows, and raffle details. Copy Share Link uses the Clipboard API, a legacy
  copy fallback, and a selectable manual-copy field if both fail.
- Added **Duplicate**, **Duplicate as GTD**, and **Duplicate as FCFS**. Actions
  open the existing raffle builder with source configuration prefilled and a
  fresh duration-preserving schedule. Successful creation redirects to the new
  raffle in edit mode and shows `Raffle duplicated successfully.`
- Duplication preserves banner/project/external links, description, channels,
  roles/match mode, raw custom requirements, legacy tasks, reusable task gates,
  wallet settings, role weighting, visibility, and ping behavior.
- Duplication explicitly does not copy status, participants, winners, entry
  count, message ID, proof, draw seeds/commitments, timestamps, join history, or
  analytics. The new row starts `DRAFT` and uses the existing bot scheduler.
- Existing community/member links and future result notifications now point to
  `/r/:id`.
- No database migration is required; stable existing raffle IDs are canonical.

Verification:

- `corepack pnpm --filter @kos/dashboard typecheck`
- `corepack pnpm --filter @kos/bot typecheck`
- `corepack pnpm --filter @kos/bot build`
- `DATABASE_URL=postgresql://placeholder:placeholder@127.0.0.1:5432/placeholder corepack pnpm --filter @kos/dashboard build`
- Anonymous local production-build QA rendered real raffle #57 without a login
  redirect, confirmed the Discord CTA returns to `/r/57`, and verified canonical,
  Open Graph, Twitter card, and banner metadata.
- `git diff --check`
- Application code committed as `46ec673` (`Add public raffle sharing and
duplication`); the cross-browser quick-action follow-up committed as
  `436e67d` (`Harden raffle quick actions`). Both commits are pushed to
  `origin/main`.
- Both connected Vercel deployment statuses completed successfully for commit
  `436e67d`.
- Anonymous production request to `https://raffle.koslabs.app/r/57` returned
  `200` with canonical URL, `NUTZY · GTD` Open Graph title, and its banner as
  the Open Graph image.
- Signed-in production browser QA confirmed every raffle table row exposes the
  Actions menu; **Duplicate as FCFS** opened a prefilled raffle #57 builder with
  FCFS type, source project/banner/channels/roles/tasks/wallet settings, four
  spots, and fresh timing. The builder was closed without publishing.
- Production browser QA also confirmed **Copy share link** completes without
  navigating away and exposes the selectable
  `https://raffle.koslabs.app/r/57` fallback when clipboard permissions are
  denied.

### Multi-tenant sharing hardening and debt cleanup — committed/pushed/deployed

- Confirmed the production design is multi-tenant: unique
  `GuildConnection.guildId` anchors ownership, and duplicate GET/POST source
  reads use both the source raffle ID and the requesting organization's guild
  IDs.
- Extracted and tested the mandatory duplicate tenant scope. Route tests prove
  an out-of-tenant raffle returns `404` and malformed IDs are rejected before a
  database read.
- Encoded public policy as code-level invariants: positive PostgreSQL `Int`
  identifiers, normalized HTTP(S) origin, and an allowlist of UPCOMING/LIVE/
  ENDED. DRAFT and CANCELLED remain private.
- Replaced the duplicate legacy raffle implementation with a tenant-verified
  permanent redirect from `/c/:slug/raffles/:id` to `/r/:id`.
- Added Framer Motion to raffle action menus, toasts, and the raffle builder.
- Added Vitest and nine focused tests across three files.
- Fixed the root build script by quoting recursive pnpm filters; root
  `pnpm build` now builds DB, bot, and dashboard successfully.
- No schema migration or environment-variable change is required.

Verification:

- `corepack pnpm test` — 3 files, 9 tests passed.
- `corepack pnpm --filter @kos/dashboard typecheck`
- `DATABASE_URL=postgresql://placeholder:placeholder@127.0.0.1:5432/placeholder corepack pnpm build`
- `git diff --check`
- Application committed as `2e6ef94` (`Harden multi-tenant raffle sharing`)
  and pushed to `origin/main`.
- Both connected Vercel deployments completed successfully for `2e6ef94`.
- Production canaries confirmed `/r/57` returns `200`, while cancelled raffle
  `/r/60` and malformed `/r/not-valid` return `404`.
- Anonymous requests to the signed-in compatibility route still pass through
  middleware and return the expected login redirect; after authentication the
  page verifies tenant ownership and permanently redirects to `/r/:id`.

### Member community views and community X branding — committed/pushed/migrated/deployed

- `/me/communities` now has **Your communities** and **Discover all** views,
  counts, joined badges, live-raffle totals, cleaner responsive cards, and
  Discord guild-icon fallback when an organization has no uploaded logo.
- "Your communities" is derived privately from the signed-in user's Discord
  OAuth guild list and matches an organization when any connected guild is
  present. Token/API failure shows a Discord reconnect action instead of a
  misleading zero-community state.
- Organization Settings → Branding now accepts an optional X handle or
  x.com/twitter.com profile URL. The API validates it under `branding:edit`,
  stores only the normalized handle, and keeps the existing organization audit
  entry.
- Community X links render on directory cards, community headers, and the host
  block on canonical public raffle pages. They are plain public branding links,
  not paid X API verification.
- Added additive migration `20260711195000_organization_x_handle` for nullable
  `Organization.xHandle`.
- Added five focused tests for community membership matching and X handle
  normalization, bringing the dashboard suite to 14 tests across five files.

Verification:

- Prisma schema validation passes with Prisma 5.22.0.
- `corepack pnpm test` — 5 files, 14 tests passed.
- `DATABASE_URL=postgresql://placeholder:placeholder@127.0.0.1:5432/placeholder corepack pnpm build`
- `git diff --check`
- Application and migration committed as `64e8158` (`Add member community
views and X profiles`) and pushed to `origin/main`.
- Local production migration attempts could not reach Neon. The existing EC2
  production connection applied migration
  `20260711195000_organization_x_handle` successfully; Prisma reported all 20
  migrations applied.
- Both connected Vercel deployments completed successfully for `64e8158`.
- Production canaries confirmed canonical raffle #57 still returns `200` after
  selecting the new organization field, and signed-out
  `/me/communities?view=all` preserves its login return URL.

### Authenticated community visual regression and OAuth resilience — complete

- Added Playwright with an authenticated global setup that accepts a supplied
  session cookie/storage-state file or signs a 30-minute ordinary KOS session
  from external `DASHBOARD_SESSION_TOKEN` + `KOS_E2E_USER_ID` values. Auth
  state, reports, traces, and failure artifacts are gitignored.
- Added desktop (1440×1000) and Pixel 7 projects covering **Your communities**,
  **Discover all**, joined state, responsive cards, and the Branding/X form.
- Committed six masked visual baselines: mine/all/branding for desktop and
  mobile. Dynamic counts, live status, images, and stored branding values are
  masked with a neutral color so content changes do not create noisy failures.
- The first parallel browser run exposed two real production issues. Discord
  refresh-token rotation is now serialized across Vercel instances with a
  transaction-scoped PostgreSQL advisory lock, and transient guild-list calls
  retry `429`/`5xx` responses.
- EC2 diagnostics confirmed Discord's `Retry-After: 997` header is milliseconds,
  not seconds. The retry parser now supports Discord milliseconds, decimal
  seconds, and JSON `retry_after`, with bounded backoff.
- Visual projects run serially because both intentionally share one test
  Discord identity and its rate-limit bucket. This keeps visual comparison
  deterministic while production retains the concurrency protections above.
- Dashboard Vitest now passes 19 tests across seven files, including token-lock,
  consumed-rotation, rate-limit retry, membership, X normalization, sharing,
  and duplicate tenant-isolation cases.

Verification:

- `corepack pnpm --filter @kos/dashboard test` — 7 files, 19 tests passed.
- `corepack pnpm --filter @kos/dashboard typecheck`
- Dashboard production build passes.
- Baseline generation: `test:e2e:update` — 4 passed.
- Independent visual comparison: `test:e2e` — 4 passed in 24.5 seconds.
- Vercel deployments completed successfully for runtime fix `2ba4343`.
- Commits: `7885db0` (Playwright harness), `ec6820f`/`11ebb03` (distributed
  token refresh hardening), `f08e963`/`2ba4343` (Discord retry handling), and
  `ac2c76b` (visual baselines).

### Member Raffles and Collab Hub visual regression — production verified

- Added deterministic authenticated Playwright coverage for `/me/raffles` and
  `/:org/collabs`. Network fixtures keep the screenshots focused on layout and
  interaction regressions instead of changing production raffle/collaboration
  data, while the pages still run through the deployed production SSR shells,
  authentication, routing, fonts, CSS, and responsive breakpoints.
- Member Raffles covers summary metrics, a live entered raffle, inline task
  verification states, responsive banner fill, the entry confirmation panel,
  and ended-raffle history.
- Collab Hub covers search/filters, responsive view controls, all-time metrics,
  activity panels, the board with Completed in the third desktop column,
  hosted chain labels, wallet progress, and analytics.
- Four reviewed baselines are committed: Member Raffles and Collab Hub at
  1440×1000 desktop Chromium and Pixel 7 mobile Chromium. The screenshot helper
  hides only the shell's sticky header during element capture so Playwright
  does not scroll it over and clip the workspace title.
- The global setup now reuses the normal gitignored
  `.playwright/auth-state.json` whenever it contains a usable KOS session. A
  missing, malformed, or expired state can be replaced from externally
  supplied signing inputs instead of silently running into login redirects.
- Behavior-neutral `data-testid` landmarks were deployed in application commit
  `5c7f5a0`; both connected Vercel projects reported successful deployment.

Verification:

- `corepack pnpm --filter @kos/dashboard test` — 16 files, 49 tests passed.
- `corepack pnpm --filter @kos/dashboard typecheck` — passed.
- `corepack pnpm --filter @kos/dashboard build` — production build passed with
  the configured local environment; no schema or environment change was made.
- Baseline generation against `https://raffle.koslabs.app` — 4 passed.
- Independent production visual comparison — 4 passed in 16.9 seconds after
  final baseline regeneration.
- All four images were visually inspected after generation.
- `git diff --check` — passed.

Modified files for this task:

- `apps/dashboard/app/me/raffles/page.tsx`
- `apps/dashboard/components/CollabHub.tsx`
- `apps/dashboard/e2e/global-setup.ts`
- `apps/dashboard/e2e/member-and-collab.spec.ts`
- `apps/dashboard/e2e/__screenshots__/member-and-collab.spec.ts/collab-hub-desktop-chromium.png`
- `apps/dashboard/e2e/__screenshots__/member-and-collab.spec.ts/collab-hub-mobile-chromium.png`
- `apps/dashboard/e2e/__screenshots__/member-and-collab.spec.ts/member-raffles-desktop-chromium.png`
- `apps/dashboard/e2e/__screenshots__/member-and-collab.spec.ts/member-raffles-mobile-chromium.png`
- `docs/HANDOFF.md`

Assumptions:

- KOS remains the default visual-test organization unless
  `KOS_E2E_ORG_SLUG` explicitly selects another tenant.
- Stable mocked API records are the correct baseline source for these mutable
  workspaces; tenant authorization and deployed SSR behavior remain real.
- The test-only session may be refreshed from the configured local signing
  secret and the saved test-user identity without persisting or exposing either
  value.

Technical debt:

- Authenticated visual state is intentionally short-lived and still needs a
  manual/local refresh when it expires. CI does not yet provision an ordinary
  test-user session or publish Playwright image diffs as build artifacts.
- The older community-experience visual suite still depends on live directory
  and branding API data with masks; it is more sensitive to production account
  state than these deterministic workspace fixtures.

Recommended next task:

- Add a protected dashboard visual-regression CI job that provisions a
  dedicated ordinary test-user session, runs both authenticated specs on pull
  requests, and uploads HTML reports, traces, and image diffs on failure.

### Public media, theme navigation, and winner-chain integrity — deployed

- Raffle #65's banner bytes are intact in `RaffleBannerAsset`; the broken page
  was caused by `Raffle.bannerUrl` pointing at the retired
  `kos-wl-bot-dashboard-3a8x.vercel.app` deployment. Public rendering now
  canonicalizes internal `/r/:id/banner` routes and future Discord uploads use
  the stable `PUBLIC_RAFFLE_ORIGIN` instead of `DASHBOARD_URL`.
- `/r/:id` now activates the document dark class before paint and carries it
  through client navigation. This closes the mixed light/dark dashboard state
  seen when leaving a forced-dark share page without changing the stored theme
  preference or removing the authenticated theme toggle.
- Raffle #64 is configured for `ROBINHOOD`; the Solana winner display came from
  an unsafe first-profile fallback, not from address validation or a Solana
  raffle submission. Wallet collection now rejects a chain outside the
  raffle's configuration, and bot proofs, org wallet lists, CSV/XLSX exports,
  historical imports, and Collab Hub all use the same strict selection rule.
- Collab reconciliation clears a stale wrong-chain workflow row back to
  `WAITING` when the member has no wallet matching the attached raffle. It does
  not alter or expose the member's saved wallet profiles.
- Dashboard metadata, Discord configuration copy/default branding, workbook
  metadata, and primary documentation headings now use **KOS Raffles**.

Verification and production checks:

- `pnpm --filter @kos/bot typecheck`
- `pnpm --filter @kos/bot test` — 14 tests passed.
- `pnpm --filter @kos/bot build`
- `pnpm --filter @kos/dashboard typecheck`
- `pnpm --filter @kos/dashboard test` — 18 files, 55 tests passed.
- `pnpm --filter @kos/dashboard build`
- `git diff --check`
- The production-origin banner test also passes under CI's configured
  `NEXT_PUBLIC_RAFFLE_ORIGIN=http://127.0.0.1:3001`; GitHub Actions checkout
  and Node setup actions use their Node 24-based v5 releases. Setup-node's
  automatic package-manager cache is disabled because Corepack enables pnpm in
  the following workflow step.
- EC2 deploy passed all 14 bot tests, rebuilt the bot, registered seven global
  commands, restarted PM2, and returned scheduler-ready health in two guilds.
- Both Vercel production deployments completed successfully for `056e7ae`.
- Production raffle #65 now stores the canonical banner route and serves its
  existing 5.15 MB PNG asset. Raffle #64 reconciliation found zero
  mismatched raffle submissions, retained seven matching Robinhood wallets,
  marked eleven missing matching wallets as Waiting, and left zero invalid
  Collab Hub chain rows. No plaintext address was read or logged.

Modified files for this task:

- `.github/workflows/quality.yml`
- `.github/workflows/visual-regression.yml`
- `.env.example`
- `GUIDE.md`
- `README.md`
- `RUNBOOK.md`
- `apps/bot/src/commands/config.ts`
- `apps/bot/src/config.ts`
- `apps/bot/src/index.ts`
- `apps/bot/src/services/collaborationService.ts`
- `apps/bot/src/services/raffleBannerService.ts`
- `apps/bot/src/services/walletChainSupport.test.ts`
- `apps/bot/src/services/walletService.ts`
- `apps/bot/src/utils/wallets.ts`
- `apps/dashboard/app/api/[org]/collaborations/[id]/wallets/export/route.ts`
- `apps/dashboard/app/api/[org]/collaborations/import-history/route.ts`
- `apps/dashboard/app/api/[org]/raffles/[id]/export-xlsx/route.ts`
- `apps/dashboard/app/api/[org]/raffles/[id]/export/route.ts`
- `apps/dashboard/app/api/[org]/wallets/export/route.ts`
- `apps/dashboard/app/api/[org]/wallets/route.ts`
- `apps/dashboard/app/layout.tsx`
- `apps/dashboard/app/r/[id]/page.tsx`
- `apps/dashboard/components/PublicThemeBridge.tsx`
- `apps/dashboard/lib/collab.ts`
- `apps/dashboard/lib/public-theme.test.ts`
- `apps/dashboard/lib/public-theme.ts`
- `apps/dashboard/lib/raffle-share.test.ts`
- `apps/dashboard/lib/raffle-share.ts`
- `apps/dashboard/lib/winner-wallet.test.ts`
- `apps/dashboard/lib/winner-wallet.ts`
- `apps/dashboard/lib/xlsx.ts`
- `docs/AGENTS.md`
- `docs/ARCHITECTURE.md`
- `docs/DECISIONS.md`
- `docs/DISCORD-SETUP.md`
- `docs/EC2-DEPLOYMENT.md`
- `docs/HANDOFF.md`
- `docs/USER-GUIDE.md`

Assumptions:

- `https://raffle.koslabs.app` remains the stable public raffle origin; internal
  dashboard control/deployment URLs may change independently.
- A legacy raffle with no configured wallet chains may retain its explicit
  raffle-specific submission, but the system must not guess from reusable
  profiles when the required network is unknown.
- A wrong-chain collaboration workflow status is derived metadata and may be
  reset to Waiting; member-owned encrypted wallet records remain untouched.

Technical debt:

- The strict resolver is duplicated in the bot and dashboard because they do
  not yet share a runtime-neutral domain package. The behaviors are covered by
  matching focused tests, but a future shared package would eliminate drift.
- Relational database constraints cannot directly assert that `Wallet.chain`
  belongs to the parent raffle's enum array. Enforcement currently lives in
  application writes plus reconciliation of derived/exported state.

Recommended next task:

- Add a scheduled wallet-chain integrity audit that reports any legacy
  raffle-specific or Collab Hub row outside its raffle configuration and raises
  an admin health alert before an export is requested.

### Branded public raffle references — deployed

- Canonical public raffle links now read like
  `/r/kos-x-dorian-pepentice-65`. The organization slug and project name make
  the host and raffle recognizable; the trailing immutable ID prevents
  collisions when communities host projects with the same name.
- `/r/65`, `/c/kos/raffles/65`, and any stale branded name resolve the same
  global ID and permanently redirect to the current canonical link. Renaming a
  project or community therefore updates the visible URL without breaking
  historical shares.
- Open Graph canonical metadata, Discord result notifications, dashboard Copy
  share link actions, community cards, member raffle/task cards, and Collab Hub
  public-page actions all generate the branded format.
- Durable banner assets intentionally remain at numeric `/r/:id/banner` routes;
  they are internal media identifiers rather than user-facing share links.
- No database migration or backfill is required.

Verification before deployment:

- `pnpm --filter @kos/bot typecheck`
- `pnpm --filter @kos/bot test` — 15 tests passed.
- `pnpm --filter @kos/bot build`
- `pnpm --filter @kos/dashboard typecheck`
- `pnpm --filter @kos/dashboard test` — 18 files, 56 tests passed.
- `pnpm --filter @kos/dashboard build`
- `git diff --check`
- Commit `f5f5fbf` was pushed to `origin/main`; GitHub Quality run #7 completed
  successfully and both connected Vercel deployments reached success.
- Production `/r/65` returns `308` to
  `/r/kos-x-dorian-pepentice-65`; that canonical page returns `200` and its
  Open Graph/canonical metadata uses the branded absolute URL.
- EC2 deploy passed all 15 bot tests, rebuilt the bot, registered seven global
  commands, restarted PM2, and returned scheduler-ready health in two guilds.

Modified files for this task:

- `apps/bot/src/services/raffleShare.test.ts`
- `apps/bot/src/services/winnerService.ts`
- `apps/bot/src/utils/raffleShare.ts`
- `apps/dashboard/app/[org]/dashboard/page.tsx`
- `apps/dashboard/app/[org]/raffles/[id]/page.tsx`
- `apps/dashboard/app/[org]/raffles/page.tsx`
- `apps/dashboard/app/c/[slug]/page.tsx`
- `apps/dashboard/app/c/[slug]/raffles/[id]/page.tsx`
- `apps/dashboard/app/me/raffles/page.tsx`
- `apps/dashboard/app/r/[id]/page.tsx`
- `apps/dashboard/components/CollabDetail.tsx`
- `apps/dashboard/components/MemberTasksWorkspace.tsx`
- `apps/dashboard/components/RaffleQuickActions.tsx`
- `apps/dashboard/lib/raffle-share.test.ts`
- `apps/dashboard/lib/raffle-share.ts`
- `docs/AGENTS.md`
- `docs/ARCHITECTURE.md`
- `docs/DECISIONS.md`
- `docs/HANDOFF.md`
- `docs/PROJECT_RULES.md`

Assumptions:

- `Organization.slug` and `Raffle.projectName` are the correct public labels
  for the community and raffle portions of the link.
- The trailing global raffle ID may remain visible because it is the stable
  collision and legacy-resolution key, not a tenant-local raffle number.
- A name edit should change the canonical display URL while old links continue
  to redirect.

Technical debt:

- The small slug builder exists in both bot and dashboard runtimes. Tests pin
  identical behavior, but a future runtime-neutral domain package should own
  the helper to eliminate duplication.

Recommended next task:

- Add optional organization custom domains so approved communities can share
  the same branded paths from their own raffle subdomain without changing the
  canonical identity or tenant authorization model.

### Raid start-ping correction — production deployed

- User clarification confirmed that “ping” meant the same start-notification
  choice used while hosting a raffle, not a separate announcement product.
- Raid create/edit now includes **Ping on start** with `@everyone`, `@here`, or
  **No ping**. The value is persisted on `Raid`, copied by duplication, locked
  once a Raid is live, and expanded by the bot through explicit
  `allowedMentions`.
- An optional Raid announcement is posted beneath the selected mention.
  Free-text announcement copy cannot expand arbitrary Discord mentions.
- The standalone Pings sidebar entry, command-center search jump, page, API
  routes, composer/history UI, permissions, scheduler queue, bot service, tests,
  Prisma model, relations, and enums are removed.
- Corrective migration
  `20260728143000_remove_standalone_pings_add_raid_start_ping` adds
  `Raid.startPing`, removes stale `ping:*` permissions, and drops the unintended
  `pings` table plus its two enums. A live pre-migration audit confirmed both
  `pings` and `raids` contain zero rows, so the correction discards no manager
  or participant data.

Verification:

- Prisma validation and DB build — passed.
- DB tests — 9 passed.
- Bot typecheck/build — passed.
- Bot tests — 17 passed, including all three Raid start-ping choices.
- Dashboard tests — 19 files, 61 tests passed.
- Dashboard typecheck — passed after regenerating stale Next route types.
- Dashboard production build — passed; `/[org]/raids` remains present and no
  `/[org]/pings` page or API route is emitted.
- Root tests — 87 passed across DB, bot, and dashboard.
- Root typecheck and `git diff --check` — passed.
- Application commit `764316f` was pushed to `main`; both Vercel dashboard
  projects reported successful production deployments.
- Production migration status — all 28 migrations applied. Direct database
  canaries confirmed `public.pings` is absent, `Raid.startPing` is non-null
  with default `everyone`, zero organization roles retain `ping:*`
  permissions, and the empty Raid table remains intact.
- EC2 bot release — remote bot tests passed 17/17, the build and global command
  registration passed, PM2 restarted cleanly, and localhost health reported
  `ok`, `ready`, two guilds, and successful scheduler ticks.
- The first EC2 deploy attempt was safely blocked before restart because rsync
  had retained the two deleted Ping service files. Those exact stale source
  files and the other removed Ping dashboard files were deleted from the EC2
  checkout, then the standard deployment passed.
- Applying the removal migration before the corrected bot restart caused the
  old running scheduler to log transient missing-`pings`-table errors during
  that short deployment window. The corrected process has no Ping queue,
  subsequent scheduler ticks are healthy, and no current post-restart error is
  present.

Modified files:

- `README.md`
- `apps/bot/src/commands/config.ts`
- `apps/bot/src/services/pingService.test.ts` (removed)
- `apps/bot/src/services/pingService.ts` (removed)
- `apps/bot/src/services/raidService.test.ts`
- `apps/bot/src/services/raidService.ts`
- `apps/bot/src/services/scheduler.ts`
- `apps/dashboard/app/[org]/pings/page.tsx` (removed)
- `apps/dashboard/app/api/[org]/pings/[id]/duplicate/route.ts` (removed)
- `apps/dashboard/app/api/[org]/pings/[id]/route.ts` (removed)
- `apps/dashboard/app/api/[org]/pings/route.ts` (removed)
- `apps/dashboard/app/api/[org]/raids/[id]/duplicate/route.ts`
- `apps/dashboard/app/api/[org]/raids/[id]/route.ts`
- `apps/dashboard/components/OrgShell.tsx`
- `apps/dashboard/components/OrgSidebar.tsx`
- `apps/dashboard/components/PingManager.tsx` (removed)
- `apps/dashboard/components/RaidManager.tsx`
- `apps/dashboard/lib/permissions.ts`
- `apps/dashboard/lib/ping-input.test.ts` (removed)
- `apps/dashboard/lib/ping-input.ts` (removed)
- `apps/dashboard/lib/raid-input.test.ts`
- `apps/dashboard/lib/raid-input.ts`
- `packages/db/prisma/migrations/20260728143000_remove_standalone_pings_add_raid_start_ping/migration.sql`
- `packages/db/prisma/schema.prisma`
- `docs/AGENTS.md`
- `docs/ARCHITECTURE.md`
- `docs/DECISIONS.md`
- `docs/HANDOFF.md`
- `docs/PROJECT_RULES.md`
- `docs/ROLLOUT.md`

Assumptions:

- “Just as during raffle hosting” means the exact existing choice:
  `@everyone`, `@here`, or no ping. It does not introduce a standalone
  scheduler, arbitrary role mentions, or free-form user mentions.

Technical debt:

- The original applied migration remains immutable history and therefore still
  creates the short-lived Ping objects before the corrective migration removes
  them on a brand-new database.

Recommended next task:

- Run one controlled Raid in a scratch channel to exercise the selected start
  ping, proof capture, completion summary, and reward-role assignment through
  Discord with no production participant impact.

### Default Raid channel — production deployed

- Organization Settings now shows a **Raid posts** selector beside the existing
  raffle, winner, and proof channel defaults for each connected Discord server.
- `Guild.defaultRaidChannelId` is exposed through the guild list/meta APIs and
  saved through the existing `settings:edit`-gated defaults route.
- New Raid forms preselect the configured Raid channel. Managers can still
  override it per Raid, and the create API falls back to the saved default when
  a client omits `channelId`.
- Migration `20260728160000_default_raid_channel` adds the nullable guild field
  and backfills it from `defaultRaffleChannelId`, preserving the channel Raids
  previously inherited implicitly.

Verification:

- Prisma validation and DB build — passed.
- Root typecheck — passed.
- Root tests — 89 passed: DB 9, bot 17, dashboard 63 across 20 files.
- Placeholder-database dashboard production build — passed.
- Application commit `8de71d0` was pushed to `main`; both Vercel dashboard
  projects reported successful production deployments.
- Production migration status — all 29 migrations applied. The migration row
  is finished, both guilds remain present, the one existing raffle default was
  copied into its Raid default, and both guilds match their prior raffle
  default state.
- The production Settings route resolves through the expected authentication
  guard, and the unchanged EC2 bot remains ready in two guilds with successful
  scheduler ticks. No bot restart was required.

Modified files:

- `apps/dashboard/app/[org]/settings/page.tsx`
- `apps/dashboard/app/api/[org]/guilds/[id]/defaults/route.ts`
- `apps/dashboard/app/api/[org]/guilds/[id]/meta/route.ts`
- `apps/dashboard/app/api/[org]/guilds/route.ts`
- `apps/dashboard/app/api/[org]/raids/route.test.ts`
- `apps/dashboard/app/api/[org]/raids/route.ts`
- `apps/dashboard/components/RaffleChannelDefaults.tsx`
- `apps/dashboard/components/RaidManager.tsx`
- `packages/db/prisma/migrations/20260728160000_default_raid_channel/migration.sql`
- `packages/db/prisma/schema.prisma`
- `docs/ARCHITECTURE.md`
- `docs/HANDOFF.md`

Recommended next task:

- Run one controlled Raid in a scratch channel after choosing a distinct Raid
  default in Settings, then confirm the builder prefills it and the Discord
  post/thread lands in that channel.

### Raffle host visibility — production deployed

- The organization Raffles table now shows **Hosted by** beneath each raffle
  title, using the creator identity already recorded by Discord/dashboard
  raffle creation.
- Raffle details include the host in the Details card.
- Public raffle pages show the recorded host name/avatar while retaining the
  organization and Discord server as community context. Historical rows without
  a stored display name fall back to the existing community identity.
- Organization raffle search now matches `createdByName`, so managers can find
  raffles by host.
- No schema migration or bot restart was required; Discord raffle embeds
  already displayed the same recorded host identity.

Verification:

- Root typecheck — passed.
- Dashboard tests — 63 passed across 20 files.
- Placeholder-database dashboard production build — passed.
- Application commit `7560c66` was pushed to `main`; both Vercel dashboard
  projects reported successful production deployments.
- Production public raffle canary returned `200` with the **Hosted by** block
  present.
- Production data audit found 91 raffles, including 75 with stored host names;
  unnamed historical rows use the documented fallback.
- An unrelated concurrent `apps/dashboard/components/CollabHub.tsx` worktree
  change was preserved, excluded from this commit, and not deployed.

Modified files:

- `apps/dashboard/app/[org]/raffles/[id]/page.tsx`
- `apps/dashboard/app/[org]/raffles/page.tsx`
- `apps/dashboard/app/api/[org]/raffles/route.ts`
- `apps/dashboard/app/r/[id]/page.tsx`
- `docs/ARCHITECTURE.md`
- `docs/HANDOFF.md`

### Superseded initial Raid and standalone Ping rollout — production deployed

- The organization sidebar now has permission-gated **Raids** and **Pings**
  workspaces in the existing dark command-center design.
- Raid managers can create/edit/publish/cancel/duplicate raids with one or more
  normalized X post URLs, instructions, Auto/Comment/Quote/Repost/Image/Any
  proof shapes, start/end time, Discord raid/staff channels, existing or new
  reward role, optional participant cap, announcement copy, and multiple-proof
  policy.
- The bot owns scheduled start/end transitions. It resolves or creates the
  reward role, posts the Raid embed, opens a proof thread when permitted,
  ingests ordinary Discord messages, reacts/replies with immediate status,
  locks the thread at completion, assigns roles, and posts/updates the staff
  summary.
- Proof intake normalizes X/Twitter status URLs, identifies the original target
  link versus a distinct comment/quote-shaped status, detects screenshots,
  fingerprints exact duplicates, enforces one valid proof by default, and
  maintains Pending/Valid/Invalid/Duplicate submission history.
- Comment and quote post URLs are intentionally classified together because
  their public URL shape is identical without X read access. Screenshot-only
  evidence for a link task is Pending for staff review. This is proof-shape
  verification under the established KOS attestation policy, not paid X
  engagement verification.
- Up to three supported 5 MB screenshots per message are copied from temporary
  Discord URLs into private PostgreSQL byte records and served only through
  `raid:view` tenant-authorized routes.
- Participant review updates the aggregate participant state and participant
  cap atomically. A Pending participant promoted after completion queues bot
  reward reconciliation; an already rewarded participant cannot be invalidated
  after completion.
- The Raid dashboard includes Active/Scheduled/Completed views, aggregate
  analytics, participant/submission review, failure feedback, role-assignment
  state, and tenant-authorized CSV export.
- The Ping dashboard supports draft, send-now, scheduling, edit, cancel, retry,
  duplicate, delivery history, optional links, and none/@here/@everyone/role
  mention modes. The bot atomically claims due Pings, recovers stale
  interrupted sends, records Sent/Failed state, and uses explicit
  `allowedMentions` so user copy cannot expand arbitrary mentions.
  Delivery also uses the Ping ID as an enforced Discord nonce so an interrupted
  retry cannot create a second announcement.
- Migration `20260728120000_raids_and_pings` creates Raid, participant,
  submission, durable attachment, and Ping records plus the new permission
  strings. It grants expected permissions to existing built-in roles and
  leaves custom organization roles unchanged.
- Existing standard, weighted, role-gated, FCFS, and GTD raffle behavior needs
  no parallel integration table: it already evaluates live Discord roles, so a
  successfully assigned Raid role is immediately eligible for those products.
- No slash command definitions changed. Command re-registration is not needed
  for this slice.

Verification:

- Placeholder-database Prisma validation — passed.
- `pnpm --filter @kos/db build` — passed.
- `pnpm --filter @kos/db test` — 9 tests passed.
- `pnpm --filter @kos/bot typecheck` — passed.
- `pnpm --filter @kos/bot test` — 19 tests passed.
- `pnpm --filter @kos/bot build` — passed.
- `pnpm --filter @kos/dashboard typecheck` — passed.
- `pnpm --filter @kos/dashboard test` — 20 files, 61 tests passed.
- Placeholder-database dashboard production build — passed and emitted the new
  `/[org]/raids`, `/[org]/pings`, and API routes.
- `git diff --check` — passed before the application commit.

Production release evidence:

- Application commit `76c9011` (`feat: add raids and scheduled pings`) is
  pushed to `origin/main`.
- Additive migration `20260728120000_raids_and_pings` was applied from the EC2
  production connection before either runtime changed. Prisma then reported
  all 27 migrations current.
- Both connected Vercel statuses succeeded for `76c9011`:
  `Vercel – kos-wl-bot-dashboard` and
  `Vercel – kos-wl-bot-dashboard-3a8x`.
- Production route canaries on `https://raffle.koslabs.app` return `307` for
  signed-out `/kos/raids` and `/kos/pings` page requests and `401`, not `404`,
  for `/api/kos/raids` and `/api/kos/pings`.
- Production database canaries found zero Raid and Ping rows, confirming that
  validation created no customer-facing records. Every built-in Owner, Admin,
  Collab Manager, and Moderator role has the seven new manager permissions;
  Viewer roles received only `raid:view` and `ping:view`.
- Discord Message Content Intent is enabled for application
  `1518505497500717186`. Its persisted default guild-install permissions now
  include the complete Raid role, thread, reaction, attachment, history, and
  message set.
- The existing KOS guild installation already has the complete required
  permission bitset. Moon Mission still lacks **Manage Roles** and
  **Manage Threads**; the available Discord account cannot authorize that
  server, so Raid role creation/assignment and thread locking there remain
  unavailable until a Moon Mission server manager reauthorizes the bot.
- `./scripts/deploy-ec2.sh` passed all 19 bot tests, rebuilt the DB and bot,
  registered eight global commands, and restarted PM2 process `kos-bot` as PID
  `223533`. Health returned
  `{"ok":true,"ready":true,"guilds":2}` with a successful scheduler tick.
  Post-restart logs contain the online, scheduler, API, and guild-sync events
  and no error-level event.
- The current browser session was not authenticated to the KOS dashboard, so
  signed-in manager visual QA was not performed. No live Raid, reward role, or
  Ping was created as a production canary; doing so would send messages and
  potentially mention members.

Modified files:

- `README.md`
- `apps/bot/src/client.ts`
- `apps/bot/src/commands/config.ts`
- `apps/bot/src/index.ts`
- `apps/bot/src/services/pingService.test.ts`
- `apps/bot/src/services/pingService.ts`
- `apps/bot/src/services/raidService.test.ts`
- `apps/bot/src/services/raidService.ts`
- `apps/bot/src/services/scheduler.ts`
- `apps/dashboard/app/[org]/pings/page.tsx`
- `apps/dashboard/app/[org]/raids/page.tsx`
- `apps/dashboard/app/api/[org]/pings/[id]/duplicate/route.ts`
- `apps/dashboard/app/api/[org]/pings/[id]/route.ts`
- `apps/dashboard/app/api/[org]/pings/route.ts`
- `apps/dashboard/app/api/[org]/raids/[id]/duplicate/route.ts`
- `apps/dashboard/app/api/[org]/raids/[id]/export/route.ts`
- `apps/dashboard/app/api/[org]/raids/[id]/route.ts`
- `apps/dashboard/app/api/[org]/raids/[id]/submissions/[submissionId]/attachments/[attachmentId]/route.ts`
- `apps/dashboard/app/api/[org]/raids/[id]/submissions/[submissionId]/route.ts`
- `apps/dashboard/app/api/[org]/raids/route.ts`
- `apps/dashboard/components/OrgShell.tsx`
- `apps/dashboard/components/OrgSidebar.tsx`
- `apps/dashboard/components/PingManager.tsx`
- `apps/dashboard/components/RaidManager.tsx`
- `apps/dashboard/lib/discord-oauth.ts`
- `apps/dashboard/lib/format.ts`
- `apps/dashboard/lib/permissions.ts`
- `apps/dashboard/lib/ping-input.test.ts`
- `apps/dashboard/lib/ping-input.ts`
- `apps/dashboard/lib/raid-input.test.ts`
- `apps/dashboard/lib/raid-input.ts`
- `packages/db/prisma/migrations/20260728120000_raids_and_pings/migration.sql`
- `packages/db/prisma/schema.prisma`
- `packages/db/src/index.ts`
- `packages/db/src/raids.test.ts`
- `packages/db/src/raids.ts`
- `docs/AGENTS.md`
- `docs/ARCHITECTURE.md`
- `docs/DECISIONS.md`
- `docs/DISCORD-SETUP.md`
- `docs/HANDOFF.md`
- `docs/PROJECT_RULES.md`
- `docs/ROLLOUT.md`

Assumptions:

- “Ping tab” means a manager-facing Discord announcement composer/scheduler
  with controlled broad/role mentions and delivery history.
- If a Raid staff channel is omitted, the bot may use the configured guild log
  channel and then the raid channel as fallbacks.
- Public X URLs are accepted under the existing link-and-attest product policy;
  KOS does not have paid X read verification in this slice.
- The long-running bot remains a single scheduler process as documented.

Technical debt:

- Public X status URLs cannot prove the submitting Discord member owns the X
  account or distinguish a reply from a quote. Paid/API-backed enrichment can
  replace the verifier boundary later without changing Raid records.
- Durable screenshot bytes live in PostgreSQL. A future retention policy and
  private object-store backend will be more economical at large Raid volume.
- Message Content is a privileged Discord intent and becomes an external
  approval dependency as KOS scales.
- The Raid thread flow has no Submit Participation button yet; direct message
  submission is the shipped path.
- Moon Mission needs a server manager to reauthorize the bot with
  `permissions=326686469184`. Live Discord role/thread behavior and signed-in
  dashboard interaction still need a controlled, staff-visible acceptance
  test.

Recommended next task:

- Reauthorize KOS Raffles in Moon Mission, then run a short no-`@everyone`
  acceptance Raid plus a no-mention or private test-role Ping with staff
  awareness.

## Confirmed invariants and current product policies

- The active repository is `$HOME/KOS RAF`; its `origin` is
  `BFA-xx/kos-wl-bot` and the deployment branch is `main`.
- "Active raffles" for the profile Tasks hub is defined as `Raffle.status = LIVE`
  within non-suspended organizations that have connected guilds.
- Active org-created tasks are intended to be visible as standalone earning
  tasks to signed-in members; raffle attachment is only needed when that task
  must gate raffle entry.
- Legacy social/link task verification is intentionally click-and-attest, not
  paid X API verification.
- Vercel auto-deploys pushes to `main`; deployment state is verified through
  the repository's two connected Vercel commit statuses and production route
  canaries.
- "Points channel" means a Discord channel per connected guild where KOS posts
  points/rewards activity and where managers can host `/points panel`.
- Reward fulfillment is manual for now; points spend/refund and stock changes
  are handled automatically.
- X OAuth linking remains web-first; Discord `/tasks verify` can attest X tasks
  after the member has linked X on the web.
- For the UI refresh, preserving existing behavior took priority over replacing
  every manager form/table in one pass. Some lower-traffic setup/admin/support
  surfaces still need deeper product-design passes.
- The attached “KOS Phase 3” specification is the intended roadmap, while the
  code and migrations define what is actually shipped.

## Google Sheets external onboarding (2026-11-10)

- The KOS Raffles privacy policy is available on the dashboard at `/privacy` and linked from `/login`. The public app homepage at `/about` describes the raffle service and Sheets integration and links to the policy. Both routes are accessible without a KOS session.
- The `kosraffles` OAuth project was External and Testing. The rollout requires the public app homepage and privacy-policy URLs in Branding, followed by verification of a non-test community administrator connecting and exporting a sample raffle.

## Winner spreadsheet links (2026-11-10)

- The dashboard navigates the tab opened by the export click and keeps the raffle page in place. The sheet summary links to the spreadsheet if the browser blocks the popup, and failed requests close the empty tab.
- Discord's private `/raffle export` reply includes an **Open in Google Sheets** button. When Sheets is unavailable, it explains why and attaches the winners CSV.
- The `kosraffles` Google OAuth audience is External and In production. Confirm onboarding with a community administrator outside the former Google test list.

## Winner address sections (2026-11-10)

- The shared Google Sheets export writes one address column with a heading for each non-empty GTD, FCFS, or WL section and a blank row between sections. The Discord and dashboard export paths use the same writer.
- Existing sheets adopt the layout when a manager uses **Rewrite sheet** on the raffle page. This replaces the sheet contents, including manual edits, and clears the old filter and merged banner. Opening an existing sheet preserves its current contents.

## Legacy raffle step labels (2026-11-10)

- The Discord setup modal writes text-only tasks without a URL placeholder and accepts older modal inputs that used a literal `undefined` in the URL slot.
- The dashboard hides the stored placeholder from legacy task labels while deriving verification IDs from the original label. PRX PlunderPort raffles 303 and 304 have stored examples. The FCFS label was already truncated at save time, so display cleanup cannot recover the missing text.
