import { EmbedBuilder } from "discord.js";
import { KOS } from "../theme.js";
import { humanDuration, discordShort } from "../utils/time.js";

export interface ProofEmbedData {
  id: number;
  projectName: string;
  startAt: Date;
  endAt: Date;
  entryCount?: number;
  winnerCount: number;
  messageLink: string | null;
  drawSeedHash: string | null;
  /** The raffle in the team's workspace. */
  workspaceUrl?: string | null;
}

/** What the team gets after a draw, with the report, list and card attached. */
export function buildProofEmbed(data: ProofEmbedData): EmbedBuilder {
  const links = [
    data.messageLink ? `[Results post](${data.messageLink})` : null,
    data.workspaceUrl ? `[Open in Mazli](${data.workspaceUrl})` : null,
  ].filter(Boolean);

  const embed = new EmbedBuilder()
    .setColor(KOS.colors.silver)
    .setTitle(`${data.projectName} · proof of the draw`.slice(0, 256))
    .addFields(
      { name: "Winners", value: `${data.winnerCount}`, inline: true },
      ...(data.entryCount === undefined
        ? []
        : [{ name: "Entries", value: `${data.entryCount}`, inline: true }]),
      {
        name: "Ran for",
        value: humanDuration(data.startAt, data.endAt),
        inline: true,
      },
      { name: "Opened", value: discordShort(data.startAt), inline: true },
      { name: "Closed", value: discordShort(data.endAt), inline: true },
    )
    .setFooter({
      text: `Raffle #${data.id} · ${KOS.footer}`,
      iconURL: KOS.footerIcon,
    });

  if (links.length > 0) embed.setDescription(links.join(" · "));
  if (data.drawSeedHash) {
    embed.addFields({
      name: "Draw commitment",
      value: `\`${data.drawSeedHash}\``,
    });
  }
  return embed;
}
