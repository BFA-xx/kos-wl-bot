import { redirect } from "next/navigation";
import { AccessError, requireOrgAccess } from "@/lib/access";
import { PageTitle } from "@/components/ui";
import { BrandingForm } from "@/components/BrandingForm";
import { ServersManager } from "@/components/ServersManager";
import { RoleWeightsManager } from "@/components/RoleWeightsManager";
import { RaffleChannelDefaults } from "@/components/RaffleChannelDefaults";
import { VerificationManager } from "@/components/VerificationManager";
import { TelegramCommunityManager } from "@/components/TelegramCommunityManager";
import { GoogleSheetsManager } from "@/components/GoogleSheetsManager";
import { SettingsParts } from "@/components/team/SettingsParts";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function SettingsPage({
  params,
}: {
  params: { org: string };
}) {
  let org;
  try {
    ({ org } = await requireOrgAccess(params.org));
  } catch (err) {
    if (err instanceof AccessError) redirect("/");
    throw err;
  }

  return (
    <>
      <PageTitle title="Settings" />
      <SettingsParts
        parts={[
          {
            key: "look",
            label: "Look",
            title: "Name and pictures",
            about: "How members see you, in the community list and on raffles.",
            body: (
              <BrandingForm
                initial={{
                  name: org.name,
                  logoUrl: org.logoUrl,
                  bannerUrl: org.bannerUrl,
                  description: org.description,
                  xHandle: org.xHandle,
                }}
              />
            ),
          },
          {
            key: "servers",
            label: "Servers",
            title: "Discord servers",
            about: "Raffles run in the servers you connect here.",
            body: <ServersManager />,
          },
          {
            key: "channels",
            label: "Channels",
            title: "Usual channels",
            about:
              "New raffles and raids start with these channels filled in. You can still pick others each time.",
            body: <RaffleChannelDefaults />,
          },
          {
            key: "telegram",
            label: "Telegram",
            title: "Telegram groups",
            about: "Post raffles and results to your Telegram groups too.",
            body: <TelegramCommunityManager />,
          },
          {
            key: "google",
            label: "Google Sheets",
            title: "Google Sheets",
            about:
              "Winner lists open as a Google Sheet. They live in the Drive of the account you connect; anyone with the link can look, and only the people you name can edit.",
            body: <GoogleSheetsManager />,
          },
          {
            key: "verification",
            label: "Verification",
            title: "Checking new members",
            about:
              "New members see only a few channels until they enter a code or accept your rules.",
            body: <VerificationManager />,
          },
          {
            key: "weights",
            label: "Role weights",
            title: "Better odds for some roles",
            about:
              "In a weighted raffle, someone with a 5× role goes into the draw five times. Only your team can see this. What counts is their best role when they enter.",
            body: <RoleWeightsManager />,
          },
        ]}
      />
    </>
  );
}
