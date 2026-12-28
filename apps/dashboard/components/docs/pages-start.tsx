import { TEAM_ROLES } from "@/lib/team-roles";
import { A, C, H, Lead, Note, P, Rows, Steps, type DocsGroup } from "./kit";
import { DiscordSample } from "./samples";

const STARTS = [
  ["#set-up", "Set up your community", "It takes about two minutes."],
  ["#new-raffle", "Run a raffle", "From the site, Discord or Telegram."],
  ["#telegram", "Connect Telegram", "Post raffles to your groups too."],
  ["#raids", "Run a raid", "Send members to a post and collect proof."],
  ["#new-members", "Check new members", "Codes and rules before they get in."],
  ["#entering", "Enter a raffle", "For members, in whichever app you use."],
] as const;

export const startGroup: DocsGroup = {
  title: "Start here",
  art: "mazli docs",
  pages: [
    {
      id: "introduction",
      title: "What Mazli does",
      body: (
        <>
          <Lead>
            Mazli runs whitelist raffles, raids, campaigns and points for
            communities on Discord, Telegram and the web.
          </Lead>
          <P>
            Your team sets a raffle up once. Mazli posts it, checks who may
            enter, closes it on time, draws the winners and collects their
            wallets. Members get one account that works in all three places.
          </P>
          <P>It’s free, and there is no card to add.</P>
          <nav
            aria-label="Good places to start"
            className="grid border-b border-kos-border sm:grid-cols-2 sm:gap-x-10"
          >
            {STARTS.map(([href, title, text]) => (
              <a
                key={href}
                href={href}
                className="kos-focus group border-t border-kos-border py-5"
              >
                <span className="block text-xl font-semibold tracking-[-0.025em] text-kos-fg transition-transform duration-300 group-hover:translate-x-1">
                  {title}
                </span>
                <span className="mt-0.5 block leading-snug">{text}</span>
              </a>
            ))}
          </nav>
        </>
      ),
    },
    {
      id: "set-up",
      title: "Set up your community",
      body: (
        <>
          <Lead>
            You need to own the Discord server, or have Manage Server in it.
          </Lead>
          <Steps
            items={[
              [
                "Sign in",
                <>
                  Go to <A to="https://mazli.xyz/login">mazli.xyz</A> and sign
                  in with Discord. Signing in makes your account.
                </>,
              ],
              [
                "Pick your server",
                "Mazli takes the name and picture from it. No server? Choose Set up without Discord. Telegram works right away, and you can add a server when you want to run raffles.",
              ],
              [
                "Add Mazli to it",
                "Discord opens and lists what the bot may do. Press Authorize and the page moves on by itself.",
              ],
              [
                "Choose where raffles go",
                "Use channels you have, or let Mazli make #raffles and #winners. Everyone can read those two, and only Mazli can post in them.",
              ],
              [
                "Say who helps you",
                "Pick the Discord roles that can run raffles, and copy an invite link for a teammate. Skip this if you run it alone.",
              ],
            ]}
          />
          <P>
            Busy? Press Finish later. What you’ve already done stays, and the
            setup carries on from there.
          </P>
          <H>Make it yours</H>
          <P>Everything else is under Settings.</P>
          <Rows
            label="Settings"
            items={[
              [
                "Name and pictures",
                "Your logo, banner, a short description and your X profile. Members see them in the community list, on your page and on raffles.",
              ],
              ["Discord servers", "Connect more servers, or disconnect one."],
              [
                "Usual channels",
                "Where raffles, raids, winners and draw proof go. New ones start with these filled in, and you can still pick others.",
              ],
              [
                "Telegram groups",
                <>
                  Post raffles and results there too. See{" "}
                  <A to="#telegram">Connect a Telegram group</A>.
                </>,
              ],
              [
                "Google Sheets",
                <>
                  Open winner lists as a sheet. See{" "}
                  <A to="#winner-lists">Winner lists and wallets</A>.
                </>,
              ],
              [
                "Checking new members",
                <>
                  Codes and rules before someone sees your server. See{" "}
                  <A to="#new-members">Check new members</A>.
                </>,
              ],
            ]}
          />
        </>
      ),
    },
    {
      id: "team",
      title: "Your team",
      body: (
        <>
          <Lead>
            Each teammate has a role on the site, and the role decides what they
            can do.
          </Lead>
          <Rows label="Team roles" items={Object.entries(TEAM_ROLES)} />
          <H>Invite someone</H>
          <Steps
            items={[
              ["Open Team", "Press Invite someone."],
              ["Choose what they’ll do", "You can change it later."],
              [
                "Send them the link",
                "Each link works once and runs out after 7 days. You can also add someone by their Discord ID.",
              ],
            ]}
          />
          <H>Let a Discord role run raffles</H>
          <P>
            Site roles don’t carry over to Discord. Server admins can always use
            the raffle commands there. To let another role use them, type{" "}
            <C>/config managers add</C> and pick the role.
          </P>
        </>
      ),
    },
  ],
};

export const rafflesGroup: DocsGroup = {
  title: "Raffles",
  art: "kos 9",
  pages: [
    {
      id: "new-raffle",
      title: "Make a raffle",
      body: (
        <>
          <Lead>
            Press New raffle on the site, or type <C>/raffle create</C> in
            Discord.
          </Lead>
          <Steps
            items={[
              [
                "Project",
                "The name, the number of spots and a title. Put GTD or FCFS in the title and members see how sure the spot is. A banner, a description and a link are optional.",
              ],
              [
                "Who can enter",
                "Everyone in the server, or only members with the roles you choose: any one of them, or all of them. Add the steps they have to do here too.",
              ],
              [
                "Schedule",
                "Open it as soon as you publish or at a set time. Close it after 24 hours, 3 days or 7 days, or at a time you pick.",
              ],
              [
                "Post",
                "The channel for the raffle, for the winners and for the draw proof, and who gets pinged when it opens: nobody, @here or @everyone.",
              ],
            ]}
          />
          <P>
            Press Publish raffle and the bot posts it a few seconds later. The
            form keeps what you type on your device, so you can come back to it.
          </P>
          <DiscordSample />
          <H>The switches</H>
          <Rows
            label="Raffle switches"
            wide
            items={[
              [
                "Ask for a wallet before entry",
                "Members without a saved wallet can’t enter, so every winner comes with one.",
              ],
              [
                "Collect winners’ wallets",
                "Winners are asked for a wallet after the draw instead.",
              ],
              [
                "Wallet chains",
                "The networks you accept. One EVM address covers all the EVM networks.",
              ],
              [
                "Hold results for review",
                "Winners stay hidden until your team publishes them.",
              ],
              [
                "Hide entry count",
                "Members never see how many people entered. When it’s off, they see it until entries close.",
              ],
            ]}
          />
          <H>Only in Discord</H>
          <P>
            <C>/raffle create</C> has a More options button. It can ask for a
            Discord account of a certain age, or a number of days in your
            server, which keeps fresh alt accounts out.
          </P>
        </>
      ),
    },
    {
      id: "steps",
      title: "Entry steps",
      body: (
        <>
          <Lead>
            A raffle can ask members to do things first. Some steps Mazli
            checks; others members confirm themselves.
          </Lead>
          <Rows
            label="Kinds of steps"
            items={[
              [
                "Your own step",
                "You write it in the raffle form. Members open the link and press Verify. Mazli knows they opened it, not what they did there. Steps that ask for a follow on X are the exception: those are checked.",
              ],
              [
                "Follow on X",
                "Write “Follow @name” as a step, or add the account’s X link. Mazli asks X whether the member follows it. If X can’t answer, the member confirms it instead.",
              ],
              [
                "Like, repost or comment",
                "Members open the post and confirm. X keeps likes private, so nobody else can look them up.",
              ],
              ["Join a server, have a role", "Checked with Discord."],
              ["Visit a link", "Members open it and confirm."],
              [
                "You check it",
                "Members send proof, and your team approves or rejects it on the Tasks page.",
              ],
            ]}
          />
          <H>Use the ones Mazli checks</H>
          <Steps
            items={[
              [
                "Open Tasks and press New task",
                "Pick the kind, name it, and add the account, post, server or role. Points are optional extras for members.",
              ],
              [
                "Add it to a raffle",
                "In the raffle form, under Who can enter, turn it on in the list called Tasks Mazli checks for you.",
              ],
            ]}
          />
          <Note>
            To pass a follow step, members connect their X account to Mazli
            first. They do it once, and it works for every raffle after that.
          </Note>
        </>
      ),
    },
    {
      id: "running",
      title: "While it’s open",
      body: (
        <>
          <Lead>
            Raffles open and close on their own. You can still change one while
            it runs.
          </Lead>
          <Rows
            label="Things you can do with a raffle"
            items={[
              [
                "Watch entries",
                "Open the raffle to see people come in, search them and copy their names.",
              ],
              [
                "Edit raffle",
                "Change anything and the Discord post updates within a few seconds.",
              ],
              [
                "Copy share link",
                "Every raffle has its own page. Anyone can open it, and members can enter from it.",
              ],
              [
                "Duplicate",
                "Start a new raffle from this one, as it is or as the GTD or FCFS half of a pair.",
              ],
              [
                "Post to Telegram",
                <>
                  From the raffle’s own page. See{" "}
                  <A to="#telegram-raffles">Raffles in Telegram</A>.
                </>,
              ],
              [
                "Post it again",
                <>
                  If the Discord post is gone, <C>/raffle repost</C> puts it
                  back.
                </>,
              ],
              ["End now", "Closes entries early and draws the winners."],
              [
                "Delete raffle",
                "Removes the raffle, its entries, winners and Discord post for good.",
              ],
            ]}
          />
          <H>Keep someone out</H>
          <P>
            <C>/blacklist add</C> in Discord blocks a member from entering, and
            from being drawn if they already did.
          </P>
        </>
      ),
    },
    {
      id: "winners",
      title: "Winners and results",
      body: (
        <>
          <Lead>
            When a raffle closes, Mazli draws the winners at random and posts
            them.
          </Lead>
          <P>Then, without anyone doing anything:</P>
          <Rows
            label="What happens after the draw"
            items={[
              ["Winners’ channel", "The post names every winner."],
              [
                "Members",
                "Winners hear that they won. Everyone else who entered hears that the results are in.",
              ],
              [
                "Wallets",
                "Winners without a saved wallet get a message with a button to add one.",
              ],
              [
                "Proof channel",
                "A winners’ picture, a PDF and the list as a file. The PDF includes the code of that draw.",
              ],
              ["Reports", "The raffle and its files stay there for your team."],
            ]}
          />
          <H>Check the winners first</H>
          <Steps
            items={[
              [
                "Turn on Hold results for review",
                "In the raffle form, or by editing the raffle.",
              ],
              [
                "Look them over",
                "After the draw only your team sees the winners. Members read that the team is reviewing them.",
              ],
              [
                "Reroll if you need to",
                "Draw everyone again, a few, or one, or choose the replacement yourself.",
              ],
              [
                "Press Publish results",
                "Only now do the posts, messages and proof go out.",
              ],
            ]}
          />
          <P>
            You can reroll a published raffle too. In Discord the commands are{" "}
            <C>/raffle reroll</C> and <C>/raffle publish-results</C>.
          </P>
        </>
      ),
    },
    {
      id: "winner-lists",
      title: "Winner lists and wallets",
      body: (
        <>
          <Lead>
            Winners’ addresses are ready to hand to a partner as a Google Sheet,
            a CSV or an Excel file.
          </Lead>
          <P>
            Open a finished raffle to get its list, or Wallets to see every
            winner and who still has no wallet. A winner’s saved wallet is used
            if they didn’t send one for that raffle.
          </P>
          <H>Connect Google Sheets</H>
          <Steps
            items={[
              [
                "Open Settings, then Google Sheets",
                "An admin does this once for the whole team.",
              ],
              [
                "Connect a Google account",
                "When Google asks, tick the Google Drive box. Mazli can only see the sheets it makes itself.",
              ],
              [
                "Say who can edit",
                "One Google address on each line. Anyone else with the link can only look.",
              ],
            ]}
          />
          <H>What’s in the sheet</H>
          <Rows
            label="What the sheet holds"
            items={[
              [
                "Two tabs",
                "The same addresses twice: once under the project’s name, and once on their own to copy.",
              ],
              [
                "GTD and FCFS together",
                "Both halves of a pair land in one list, GTD first. An address that won both is listed once.",
              ],
              ["No names", "Discord names are left out."],
              [
                "Your edits stay",
                "Opening a sheet again never changes it. Rewrite sheet does, and asks first.",
              ],
            ]}
          />
          <Note>
            Anyone who has the sheet’s link can read the addresses, so send it
            only to the partner.
          </Note>
        </>
      ),
    },
  ],
};
