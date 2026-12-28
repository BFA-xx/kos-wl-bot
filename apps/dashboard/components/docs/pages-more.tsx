import { A, C, H, Lead, Note, P, Rows, Steps, type DocsGroup } from "./kit";
import { TelegramSample } from "./samples";

export const communityGroup: DocsGroup = {
  title: "Community",
  art: "orbit week",
  pages: [
    {
      id: "points",
      title: "Points and rewards",
      body: (
        <>
          <Lead>
            Members earn points for tasks and spend them in your reward store.
          </Lead>
          <Steps
            items={[
              [
                "Give your tasks points",
                <>
                  Open Tasks, press New task and set how many it’s worth. See{" "}
                  <A to="#steps">Entry steps</A> for the kinds you can make.
                </>,
              ],
              [
                "Fill the store",
                "Open Rewards and press New reward. Give it a name, a price in points and how many you have.",
              ],
              [
                "Send what people claim",
                "Claims wait under Rewards. Press Mark as sent when it’s done, or Refund to give the points back.",
              ],
            ]}
          />
          <P>
            On the Points page you pick the channel for new points and claimed
            rewards. Type <C>/points panel</C> in Discord to post a hub there
            that shows members how to earn and spend.
          </P>
          <P>
            Points stay with the community they were earned in, so they only buy
            that community’s rewards.
          </P>
        </>
      ),
    },
    {
      id: "raids",
      title: "Raids",
      body: (
        <>
          <Lead>
            A raid sends members to a post on X, collects their proof in Discord
            and gives a role to everyone who did it.
          </Lead>
          <Steps
            items={[
              [
                "Open Raids and press New raid",
                "Add the post, up to five of them, and say what members should do.",
              ],
              [
                "Choose the proof",
                "A link to a comment, quote or repost, a screenshot, or any of these.",
              ],
              [
                "Set the time, channels and role",
                "Pick a role you have, or name a new one and Mazli makes it. You can also limit how many people join.",
              ],
              [
                "Press Send to Discord",
                "Mazli posts the raid with a thread under it. Members drop their proof there and Mazli reacts once it’s recorded.",
              ],
              [
                "Look through the proof",
                "Press See proof and mark each one Valid or Not valid. You can download the list as a file.",
              ],
            ]}
          />
          <Note>
            Mazli checks that a proof link is the right kind of X link. It
            doesn’t ask X who posted it, so look at anything that seems off.
          </Note>
        </>
      ),
    },
    {
      id: "campaigns",
      title: "Campaigns",
      body: (
        <>
          <Lead>
            A campaign puts tasks and raffles together, with bonus points for
            finishing them all.
          </Lead>
          <Steps
            items={[
              [
                "Open Campaigns and press New campaign",
                "Name it, say what it’s about, and add dates if it has any.",
              ],
              [
                "Tick the tasks and raffles",
                "Make them first; they show up here in a list.",
              ],
              [
                "Set the points for finishing",
                "These come on top of the points each task gives.",
              ],
              [
                "Press Publish",
                "Members join it on the site or with a Discord command, and see how far they are.",
              ],
            ]}
          />
        </>
      ),
    },
    {
      id: "new-members",
      title: "Check new members",
      body: (
        <>
          <Lead>
            New members see only the channels you choose until they give a code,
            accept your rules, or both.
          </Lead>
          <Steps
            items={[
              [
                "Open Settings, then Verification",
                "Turn on Check new members, and choose whether to ask for a code, the rules or both.",
              ],
              [
                "Pick the channels and roles",
                "Where they verify, where your rules are, and the roles everyone gets after. Mazli can make the role they hold until then.",
              ],
              [
                "Write the welcome message",
                "The preview shows how it looks in Discord.",
              ],
              [
                "Add codes",
                "Each code can have its own roles, a limit and an end date, so every group you invite lands in the right place.",
              ],
              ["Press Save and apply", "The bot sets it up in your server."],
            ]}
          />
          <P>
            The Activity tab shows who got in, who was turned away and which
            code they used. In Discord, <C>/verification setup</C> opens the
            same controls.
          </P>
          <Note>
            In Discord’s role list, Mazli’s own role must sit above every role
            it gives. It also needs Manage Roles and Manage Channels.
          </Note>
        </>
      ),
    },
    {
      id: "participants",
      title: "Participants",
      body: (
        <>
          <Lead>
            Everyone who has entered one of your raffles, with what they joined
            and won.
          </Lead>
          <P>
            Search for a member to open their page. Accounts that look unusual
            are flagged there, so you can check them before you publish results.
          </P>
        </>
      ),
    },
  ],
};

export const planningGroup: DocsGroup = {
  title: "Partners and planning",
  art: "collab hub",
  pages: [
    {
      id: "collabs",
      title: "Collab Hub",
      body: (
        <>
          <Lead>
            Every partner in one list, from the first idea to the wallets you
            send.
          </Lead>
          <Steps
            items={[
              [
                "Add a collab",
                "The project, its X profile, the GTD and FCFS spots, who hosts it and when.",
              ],
              [
                "Move it along",
                "Ideas, Not started, Ready, Hosting, Hosted, Wallets sent, Completed. See them as a table, a board or a calendar.",
              ],
              [
                "Press Create raffle",
                "The raffle starts with the partner’s details and stays linked to the collab.",
              ],
              [
                "Send the wallets",
                "Download the list from the collab, and it’s marked as sent.",
              ],
            ]}
          />
          <P>
            Each collab also keeps its requirements, contacts, notes, files,
            comments and reminders, so nothing lives in one person’s DMs.
          </P>
        </>
      ),
    },
    {
      id: "calendar",
      title: "Calendar",
      body: (
        <>
          <Lead>Your raffles by week or by month, ready to share.</Lead>
          <P>
            Press Share to save it as a picture, or to copy the link to a page
            anyone can open.
          </P>
        </>
      ),
    },
    {
      id: "numbers",
      title: "Analytics and reports",
      body: (
        <>
          <Lead>
            Analytics shows how your raffles are doing. Reports keeps the files.
          </Lead>
          <Rows
            label="Where to find numbers and files"
            items={[
              [
                "Analytics",
                "Raffles, entries and winners over time. You can share it as a picture.",
              ],
              [
                "Reports",
                "The proof and winner list of every finished raffle, to download again whenever you need them.",
              ],
            ]}
          />
        </>
      ),
    },
  ],
};

export const telegramGroup: DocsGroup = {
  title: "Telegram",
  art: "telegram",
  pages: [
    {
      id: "telegram",
      title: "Connect a Telegram group",
      body: (
        <>
          <Lead>
            Add the Mazli bot to your group as an admin, then tell your
            dashboard which group it is.
          </Lead>
          <Steps
            items={[
              [
                "Add the bot to your group",
                <>
                  It’s <A to="https://t.me/KOSRafflesBot">@KOSRafflesBot</A> on
                  Telegram. Make it an admin.
                </>,
              ],
              [
                "Get the group’s number",
                <>
                  Type <C>/chatid</C> in the group and copy what the bot
                  answers.
                </>,
              ],
              [
                "Connect it",
                "Open Settings, then Telegram, and press Connect a group. Paste the number and pick the Discord server it belongs to.",
              ],
              [
                "Choose what the bot does there",
                "Each thing is a switch, and you can change them later.",
              ],
            ]}
          />
          <H>What the bot can do</H>
          <Rows
            label="Telegram switches"
            items={[
              ["Raffles", "Posts your raffles, and lets members enter them."],
              [
                "Automatic reminders",
                "Says when a raffle has 10 minutes left, and posts the results.",
              ],
              ["Quick raffles", "Admins start a small raffle from the chat."],
              ["Announcements", "Admins post a message as the bot."],
              ["Points and Referrals", "Members earn, compare and invite."],
              [
                "Welcome new members",
                "Greets people and can share your Discord link.",
              ],
              ["Moderation", "Warn, mute and ban from the chat."],
              [
                "Check who is a member",
                "Needed for raffles that only the group may enter.",
              ],
            ]}
          />
          <P>
            Does your group use topics? Type <C>/raffletopic</C> or{" "}
            <C>/welcometopic</C> inside the topic where those posts should go.
          </P>
        </>
      ),
    },
    {
      id: "telegram-raffles",
      title: "Raffles in Telegram",
      body: (
        <>
          <Lead>
            Members enter in a private chat with the bot, without leaving
            Telegram.
          </Lead>
          <H>Post a raffle you already made</H>
          <Steps
            items={[
              [
                "Open the raffle and find Telegram",
                "Choose the group to post to.",
              ],
              [
                "Set the rules",
                "Only group members can enter, and whether they must still be there at the draw. Winners can show by name, stay anonymous, or go to admins only.",
              ],
              [
                "Press Post to Telegram",
                "The post has an Enter raffle button that opens the steps.",
              ],
            ]}
          />
          <TelegramSample />
          <H>Start a quick one</H>
          <P>
            Type <C>/quickraffle</C> and answer the bot: a title, 1 to 100
            winners, and how many minutes it stays open, from 5 minutes to 7
            days.
          </P>
        </>
      ),
    },
    {
      id: "telegram-members",
      title: "Joining on Telegram",
      body: (
        <>
          <Lead>
            Someone new sends the bot <C>/start</C>, and your team lets them in.
          </Lead>
          <Steps
            items={[
              [
                "They follow the steps",
                "The bot sets up their account, offers to add a wallet, and asks them to follow you on X.",
              ],
              [
                "The request reaches your admins",
                <>
                  Type <C>/approvals</C> to see who is waiting and approve them.
                </>,
              ],
              [
                "They’re in",
                <>
                  They can see raffles, points and their entries with{" "}
                  <C>/menu</C>.
                </>,
              ],
            ]}
          />
        </>
      ),
    },
  ],
};

export const membersGroup: DocsGroup = {
  title: "For members",
  art: "for members",
  pages: [
    {
      id: "entering",
      title: "Enter a raffle",
      body: (
        <>
          <Lead>
            Open each step, do it, press Verify, then press Enter raffle. If a
            step asks you to follow someone on X, connect your X account when
            Mazli asks. You only do that once.
          </Lead>
          <Rows
            label="Where you can enter"
            items={[
              ["In Discord", "The buttons are on the raffle’s post."],
              [
                "In Telegram",
                "Press Enter raffle under the post, and the bot walks you through it in a private chat.",
              ],
              [
                "On the web",
                <>
                  Sign in at <A to="https://mazli.xyz/login">mazli.xyz</A> with
                  Discord, or open the raffle’s link.
                </>,
              ],
            ]}
          />
          <P>
            One entry per person, wherever you enter. You can leave a raffle
            while it’s still open.
          </P>
          <H>If you win</H>
          <P>
            You get a message, and the raffle’s page says so. Check that your
            wallet is right, because that’s the one the team receives. You can
            also share a picture of your win.
          </P>
        </>
      ),
    },
    {
      id: "wallets",
      title: "Your wallets",
      body: (
        <>
          <Lead>Save your addresses once and every raffle uses them.</Lead>
          <P>
            Add them on the Wallets page, or type <C>/wallet register</C> in
            Discord. One EVM address covers Ethereum, Base, Robinhood Chain,
            Arc, Ink, Abstract, HyperEVM, Monad, MegaETH, Berachain, ApeChain,
            Arbitrum, Optimism, Polygon, BNB Chain, Zora, Shape, Scroll, Linea
            and Blast. Solana, Bitcoin, Zcash and Monero each have their own.
          </P>
          <Note>
            Mazli only needs your public address. It never asks you to connect a
            wallet, sign anything or share a recovery phrase. Anyone who does is
            not Mazli.
          </Note>
        </>
      ),
    },
    {
      id: "account",
      title: "Your account",
      body: (
        <>
          <Lead>
            One account holds your raffles, points and wallets from every
            community.
          </Lead>
          <Rows
            label="Pages in your account"
            items={[
              ["Raffles", "What’s open, what you entered and what you won."],
              ["Tasks and campaigns", "Things to do for points."],
              [
                "Rewards",
                "Press and hold to claim one. The team then sends it to you.",
              ],
              [
                "Profile",
                "Connect X so Mazli can check follow steps, and Telegram so your entries there count as yours.",
              ],
              [
                "Theme",
                "The colour button in the top bar changes how the site looks on your device.",
              ],
            ]}
          />
        </>
      ),
    },
  ],
};

export const referenceGroup: DocsGroup = {
  title: "Reference",
  art: "reference",
  pages: [
    {
      id: "discord-commands",
      title: "Discord commands",
      body: (
        <>
          <Lead>
            Type / in Discord and pick Mazli to see these with their options.
          </Lead>
          <H>For everyone</H>
          <Rows
            wide
            label="Discord commands for everyone"
            items={[
              [
                <C key="c">/wallet register</C>,
                "Add or change your wallets in one form.",
              ],
              [<C key="c">/wallet set</C>, "Save one address."],
              [<C key="c">/wallet view</C>, "See the addresses you saved."],
              [<C key="c">/wallet remove</C>, "Delete one."],
              [<C key="c">/tasks list</C>, "See what you can do for points."],
              [<C key="c">/tasks verify</C>, "Have a task checked."],
              [
                <C key="c">/points balance</C>,
                "See your points, or someone else’s.",
              ],
              [<C key="c">/points leaderboard</C>, "See who has the most."],
              [<C key="c">/rewards list</C>, "See what points can buy."],
              [<C key="c">/rewards redeem</C>, "Buy a reward."],
              [<C key="c">/rewards mine</C>, "See what you’ve bought."],
              [<C key="c">/campaigns list</C>, "See campaigns you can join."],
              [<C key="c">/campaigns join</C>, "Join one."],
              [<C key="c">/campaigns progress</C>, "See how far you are."],
            ]}
          />
          <H>For your team</H>
          <P>
            Server admins can use all of these. Roles you add with{" "}
            <C>/config managers add</C> can run raffles, the blacklist, points
            and rewards.
          </P>
          <Rows
            wide
            label="Discord commands for the team"
            items={[
              [
                <C key="c">/raffle create</C>,
                "Make a raffle. You can drop a banner in with it.",
              ],
              [
                <C key="c">/raffle edit</C>,
                "Change its title, spots, times, link or banner.",
              ],
              [<C key="c">/raffle repost</C>, "Post it again."],
              [<C key="c">/raffle end</C>, "Close it now and draw winners."],
              [
                <C key="c">/raffle reroll</C>,
                "Replace one winner, several or all.",
              ],
              [
                <C key="c">/raffle publish-results</C>,
                "Publish results you held back.",
              ],
              [<C key="c">/raffle list</C>, "See this server’s raffles."],
              [<C key="c">/raffle stats</C>, "See this server’s numbers."],
              [
                <C key="c">/raffle export</C>,
                "Open a raffle’s list in Google Sheets.",
              ],
              [<C key="c">/raffle delete</C>, "Delete a raffle and its post."],
              [<C key="c">/blacklist add</C>, "Keep someone out of raffles."],
              [<C key="c">/blacklist remove</C>, "Let them back in."],
              [<C key="c">/blacklist list</C>, "See who is kept out."],
              [<C key="c">/points panel</C>, "Post the points hub."],
              [<C key="c">/rewards create</C>, "Add a reward to the store."],
              [<C key="c">/rewards fulfill</C>, "Mark a claim as sent."],
              [<C key="c">/rewards cancel</C>, "Cancel a claim and refund it."],
              [
                <C key="c">/wallet panel</C>,
                "Post a button members press to add wallets.",
              ],
              [
                <C key="c">/wallet export</C>,
                "Download this server’s winners and their wallets.",
              ],
              [
                <C key="c">/verification setup</C>,
                "Open the controls for checking new members.",
              ],
              [
                <C key="c">/verification status</C>,
                "See if anything is missing.",
              ],
              [
                <C key="c">/verification publish</C>,
                "Post or update the welcome message.",
              ],
              [
                <C key="c">/verification code</C>,
                "Create, edit, delete or list codes.",
              ],
              [
                <C key="c">/config managers</C>,
                "Choose the roles that can run raffles.",
              ],
              [<C key="c">/config channels</C>, "Set the usual channels."],
              [
                <C key="c">/config diagnose</C>,
                "Find out why something isn’t posting.",
              ],
              [<C key="c">/config show</C>, "See the current settings."],
            ]}
          />
        </>
      ),
    },
    {
      id: "telegram-commands",
      title: "Telegram commands",
      body: (
        <>
          <Lead>
            Members use the bot in a private chat. Admins can also use it in the
            group.
          </Lead>
          <H>In a private chat</H>
          <Rows
            wide
            label="Telegram commands in a private chat"
            items={[
              [<C key="c">/start</C>, "Set up your account, or carry on."],
              [<C key="c">/menu</C>, "Open the menu."],
              [<C key="c">/raffles</C>, "See open raffles and enter them."],
              [<C key="c">/entries</C>, "See what you’ve entered."],
              [<C key="c">/points</C>, "See your points and level."],
              [<C key="c">/leaderboard</C>, "See who has the most."],
              [<C key="c">/invite</C>, "Get your invite link."],
              [<C key="c">/profile</C>, "See your account."],
              [<C key="c">/status</C>, "See if you’ve been approved."],
              [<C key="c">/notifications</C>, "Choose what the bot tells you."],
              [
                <C key="c">/discordcode</C>,
                "Get the code for the Discord server.",
              ],
            ]}
          />
          <H>For admins in the group</H>
          <P>
            You need to be an admin of the group and have a role on your Mazli
            team that allows it.
          </P>
          <Rows
            wide
            label="Telegram commands for admins"
            items={[
              [<C key="c">/chatid</C>, "Show the group’s number."],
              [<C key="c">/approvals</C>, "See who is waiting to join."],
              [<C key="c">/quickraffle</C>, "Start a small raffle."],
              [
                <C key="c">/raffle publish</C>,
                "Post a raffle you made, by its number.",
              ],
              [<C key="c">/raffletopic</C>, "Post raffles in this topic."],
              [<C key="c">/welcometopic</C>, "Post welcomes in this topic."],
              [<C key="c">/announce</C>, "Post a message as the bot."],
              [
                <C key="c">/givepoints</C>,
                "Reply to a member to give them points.",
              ],
              [<C key="c">/user</C>, "Reply to a member to look them up."],
              [<C key="c">/warn</C>, "Reply to a member to warn them."],
              [<C key="c">/mute 10m</C>, "Reply to mute them. Use m, h or d."],
              [<C key="c">/ban</C>, "Reply to a member to ban them."],
              [
                <C key="c">/unban</C>,
                "Let someone back, by their Telegram ID.",
              ],
              [<C key="c">/stats</C>, "See the community’s numbers."],
              [<C key="c">/settings</C>, "Open the group’s settings."],
              [<C key="c">/cancel</C>, "Stop a quick raffle you’re making."],
            ]}
          />
        </>
      ),
    },
    {
      id: "permissions",
      title: "What the bot needs",
      body: (
        <>
          <Lead>
            Discord asks you to allow these when you add Mazli. It never asks to
            be an administrator.
          </Lead>
          <Rows
            label="Discord permissions"
            items={[
              [
                "See and send messages",
                "To post raffles, raids and results, with their pictures and files.",
              ],
              ["Threads", "To collect raid proof under each raid."],
              [
                "Ping everyone",
                "Used only when you choose @everyone or @here for a raffle or raid.",
              ],
              ["Manage Messages", "To clear away its own work messages."],
              ["Add reactions", "To show that a proof was recorded."],
              ["Manage Roles", "To give raid roles and let new members in."],
              [
                "Manage Channels",
                "Only if Mazli makes your channels or checks new members.",
              ],
            ]}
          />
        </>
      ),
    },
    {
      id: "problems",
      title: "Fix a problem",
      body: (
        <>
          <Lead>
            Most of these take a minute. Start with <C>/config diagnose</C> in
            your server.
          </Lead>
          <Rows
            wide
            label="Common problems"
            items={[
              [
                "A raffle isn’t in Discord",
                <>
                  Mazli can’t post in that channel. Let its role view the
                  channel, send messages, embed links and attach files, then
                  type <C>/raffle repost</C>.
                </>,
              ],
              [
                "My server isn’t in the list",
                "You need to own it or have Manage Server. Check that you signed in with the right Discord account.",
              ],
              [
                "Someone can’t enter",
                "The raffle tells them what’s missing: a role, a step, a wallet, or a Discord account that’s too new. Check the blacklist too.",
              ],
              [
                "A follow isn’t found",
                "They may have connected a different X account from the one that follows. The message names the account Mazli looked at, and they can change it on their profile. After following, they may have to wait a minute before trying again.",
              ],
              [
                "Roles aren’t being given",
                "In Discord’s role list, drag Mazli’s role above the ones it gives.",
              ],
              [
                "Google Sheets won’t connect",
                "Connect again, and tick the Google Drive box when Google asks.",
              ],
              [
                "Telegram stays quiet",
                "Make the bot an admin of the group, then check its switches under Settings, Telegram.",
              ],
              [
                "Results aren’t showing",
                "The raffle may be set to hold results. Open it and press Publish results.",
              ],
            ]}
          />
          <P>
            Still stuck? Open Support in your dashboard, or message{" "}
            <A to="https://x.com/heyoutis">@heyoutis</A> on X.
          </P>
        </>
      ),
    },
  ],
};
