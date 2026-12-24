import type { Metadata } from "next";
import Link from "next/link";
import { MazliLogo } from "@/components/MazliLogo";

export const metadata: Metadata = { title: "Mazli Privacy Policy" };

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-[72ch] px-5 py-6 sm:py-10">
      <Link
        href="/about"
        aria-label="About Mazli"
        className="kos-focus inline-flex h-11 items-center"
      >
        <MazliLogo />
      </Link>
      <article className="mt-8 space-y-4 leading-relaxed [&_a]:underline [&_a]:underline-offset-4 [&_h2]:tracking-[-0.02em]">
        <h1 className="text-4xl font-semibold leading-[1.05] tracking-[-0.04em] sm:text-5xl">
          Mazli Privacy Policy
        </h1>
        <p>Effective date: December 24, 2026</p>
        <p>
          Mazli, formerly KOS Raffles, is operated by KOS. Outis is the privacy
          contact. This policy explains how Mazli handles information when
          people enter raffles, manage communities, or connect Google Sheets.
        </p>
        <h2 className="pt-4 text-xl font-semibold">Information we process</h2>
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>Accounts and communities.</strong> We use Discord account
            and server information to sign you in, determine community
            membership and roles, and give you access to the appropriate
            features. If you link another account, we use the connection to
            support the features you enable.
          </li>
          <li>
            <strong>Servers with the Mazli bot.</strong> The Discord bot keeps a
            copy of the member list of each server it is in: names, profile
            pictures and join dates. It also looks at members’ roles to check
            who can enter. Teams use this to see and manage their community.
            While a raid is live, the bot also saves the messages and pictures
            members post in that raid’s channel or thread, as proof. It does not
            save messages from other channels.
          </li>
          <li>
            <strong>Participation.</strong> We record raffle entries, results,
            task completion and proof, and related community activity to operate
            raffles and show participants and authorized community teams their
            activity.
          </li>
          <li>
            <strong>Wallet addresses.</strong> If you submit a wallet address,
            we use it to check raffle requirements, record the address for the
            relevant network, and prepare winner exports for reward
            distribution. Mazli stores submitted wallet addresses encrypted in
            its database.
          </li>
          <li>
            <strong>Sessions and operational records.</strong> We use session
            cookies to keep you signed in and maintain operational and audit
            records to troubleshoot the service and track administrative
            actions.
          </li>
        </ul>
        <h2 className="pt-4 text-xl font-semibold">
          Optional Google Sheets connection
        </h2>
        <p>
          A community administrator can authorize Mazli to create and maintain
          winner spreadsheets in the connected Google account. Google provides
          the account identifier and email address, granted permissions, and
          OAuth tokens. Mazli stores the account identity, granted permissions,
          and an encrypted refresh token with the community’s connection. It
          uses the refresh token to obtain short-lived access tokens so it can
          update sheets after the administrator leaves the dashboard. Mazli also
          records which Mazli account connected Google and keeps an audit entry
          for the connection.
        </p>
        <p>
          Mazli requests Google’s file-level permission to create, update, and
          manage sharing for the spreadsheets it creates for this feature. It
          uses Google Sheets and Google Drive APIs to write the export and apply
          sharing permissions. It sends editor email addresses configured by the
          community administrator to Google to grant edit access.
        </p>
        <p>
          Winner exports can include the project name, wallet addresses,
          blockchain networks, and winner-list categories. The Google Sheets
          export omits Discord usernames. Mazli configures these sheets so{" "}
          <strong>anyone with the link can view them</strong>. The connected
          Google account can manage access in Drive. People with access may copy
          or forward the information.
        </p>
        <p>
          Mazli’s use and transfer of information received from Google APIs will
          adhere to the{" "}
          <a href="https://developers.google.com/terms/api-services-user-data-policy">
            Google API Services User Data Policy
          </a>
          , including its Limited Use requirements. We use Google account and
          file data to provide and maintain this integration. We do not sell
          that data or use it for advertising.
        </p>
        <h2 className="pt-4 text-xl font-semibold">Who can see information</h2>
        <p>
          Authorized community teams can access records for their community
          according to their permissions. Raffle results may be published in
          Discord, Telegram, or on public raffle pages depending on how the
          raffle is run. When a community exports a winner list or shares a
          winner spreadsheet with a partner, the recipients can use the exported
          information to distribute rewards. Hosting and database providers
          process information to operate the service.
        </p>
        <h2 className="pt-4 text-xl font-semibold">
          Retention, disconnection, and deletion
        </h2>
        <p>
          We keep account and participation records, raffle proofs, and audit
          records for as long as needed to operate the service, preserve raffle
          results, investigate abuse, or meet legal obligations. You can request
          deletion by contacting us below. We review requests against these
          needs and any applicable legal requirements. Copies in backups may
          remain until the backups expire.
        </p>
        <p>
          A community administrator can disconnect Google Sheets in Mazli
          settings. This removes the active connection and its stored refresh
          token from Mazli. Connection events may remain in audit records. To
          revoke the grant with Google, remove Mazli from your{" "}
          <a href="https://myaccount.google.com/connections">
            Google Account connections
          </a>
          .
        </p>
        <p>
          Spreadsheets already created remain in the connected Google account
          after disconnection. The account owner can restrict sharing or delete
          the spreadsheets directly in Drive. Copies that recipients have
          already made are controlled by those recipients.
        </p>
        <h2 className="pt-4 text-xl font-semibold">Privacy requests</h2>
        <p>
          Contact Outis at{" "}
          <a href="mailto:Theonlyrealoutis@gmail.com">
            Theonlyrealoutis@gmail.com
          </a>{" "}
          to ask about this policy or request access, correction, or deletion of
          personal information held by Mazli.
        </p>
      </article>
    </main>
  );
}
