import {
  SlashCommandBuilder,
  MessageFlags,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  type ChatInputCommandInteraction,
  type AutocompleteInteraction,
} from "discord.js";
import { prisma, RaffleStatus, Prisma } from "@kos/db";
import type { Command } from "../types.js";
import { resolveWhen } from "../utils/time.js";
import { KOS, statusBadge } from "../theme.js";
import {
  refreshRaffleMessage,
  publishRaffleMessage,
  deleteRaffle,
  editRaffle,
  listRaffles,
  getRaffle,
  getGuildStats,
} from "../services/raffleService.js";
import {
  closeAndDraw,
  publishRaffleResults,
  rerollWinners,
} from "../services/winnerService.js";
import { stashBanner } from "../services/pendingRaffles.js";
import { buildId, Actions } from "../utils/ids.js";
import { logger } from "../logger.js";
import {
  bannerProblemText,
  persistDiscordRaffleBanner,
} from "../services/raffleBannerService.js";
import { requestWinnerSheet } from "../services/winnerSheetService.js";
import { openTeamWalletFill } from "../interactions/teamWalletFill.js";

export const raffleCommand: Command = {
  managerOnly: true,
  data: new SlashCommandBuilder()
    .setName("raffle")
    .setDescription("Manage Mazli whitelist raffles")
    .setDMPermission(false)
    // ---- create (opens a popup form, then a setup panel) ----
    .addSubcommand((sub) =>
      sub
        .setName("create")
        .setDescription("Create a whitelist raffle (opens a setup form)")
        .addAttachmentOption((o) =>
          o
            .setName("banner")
            .setDescription("Optional banner image (drag & drop)"),
        ),
    )
    // ---- repost ----
    .addSubcommand((sub) =>
      sub
        .setName("repost")
        .setDescription(
          "Re-post a raffle's embed (e.g. after fixing permissions)",
        )
        .addIntegerOption((o) =>
          o
            .setName("id")
            .setDescription("Raffle ID")
            .setRequired(true)
            .setAutocomplete(true),
        ),
    )
    // ---- edit ----
    .addSubcommand((sub) =>
      sub
        .setName("edit")
        .setDescription("Edit an existing raffle")
        .addIntegerOption((o) =>
          o
            .setName("id")
            .setDescription("Raffle ID")
            .setRequired(true)
            .setAutocomplete(true),
        )
        .addStringOption((o) =>
          o.setName("project").setDescription("New project name"),
        )
        .addStringOption((o) =>
          o.setName("title").setDescription("New title (e.g. GTD / FCFS)"),
        )
        .addStringOption((o) =>
          o.setName("description").setDescription("New description"),
        )
        .addIntegerOption((o) =>
          o.setName("spots").setDescription("New WL spot count").setMinValue(1),
        )
        .addStringOption((o) =>
          o
            .setName("start")
            .setDescription("New start (now, 2026-06-25 17:00, tomorrow 5pm)"),
        )
        .addStringOption((o) =>
          o
            .setName("end")
            .setDescription("New end (24h, 2d, or 2026-06-26 17:00)"),
        )
        .addStringOption((o) =>
          o.setName("link").setDescription("New external link"),
        )
        .addAttachmentOption((o) =>
          o.setName("banner").setDescription("New banner image"),
        )
        .addBooleanOption((o) =>
          o
            .setName("hide_entries")
            .setDescription(
              "Hide (true) or show (false) the entry count on the post",
            ),
        )
        .addBooleanOption((o) =>
          o
            .setName("hold_results")
            .setDescription("Hold results for team review before publishing"),
        ),
    )
    // ---- delete ----
    .addSubcommand((sub) =>
      sub
        .setName("delete")
        .setDescription("Delete a raffle and its message")
        .addIntegerOption((o) =>
          o
            .setName("id")
            .setDescription("Raffle ID")
            .setRequired(true)
            .setAutocomplete(true),
        ),
    )
    // ---- end ----
    .addSubcommand((sub) =>
      sub
        .setName("end")
        .setDescription("End a raffle now and draw winners")
        .addIntegerOption((o) =>
          o
            .setName("id")
            .setDescription("Raffle ID")
            .setRequired(true)
            .setAutocomplete(true),
        ),
    )
    // ---- reroll ----
    .addSubcommand((sub) =>
      sub
        .setName("reroll")
        .setDescription("Reroll winners of an ended raffle")
        .addIntegerOption((o) =>
          o
            .setName("id")
            .setDescription("Raffle ID")
            .setRequired(true)
            .setAutocomplete(true),
        )
        .addStringOption((o) =>
          o
            .setName("mode")
            .setDescription("What to reroll")
            .setRequired(true)
            .addChoices(
              { name: "Single winner", value: "single" },
              { name: "Multiple winners", value: "multiple" },
              { name: "Entire winner pool", value: "all" },
            ),
        )
        .addUserOption((o) =>
          o.setName("user").setDescription("Winner to replace (single mode)"),
        )
        .addIntegerOption((o) =>
          o
            .setName("count")
            .setDescription("How many to replace (multiple mode)")
            .setMinValue(1),
        )
        .addUserOption((o) =>
          o
            .setName("replacement")
            .setDescription(
              "Choose an entrant as the replacement (single mode)",
            ),
        ),
    )
    // ---- publish results ----
    .addSubcommand((sub) =>
      sub
        .setName("publish-results")
        .setDescription("Publish the final results of a held raffle")
        .addIntegerOption((o) =>
          o
            .setName("id")
            .setDescription("Raffle ID")
            .setRequired(true)
            .setAutocomplete(true),
        ),
    )
    // ---- list ----
    .addSubcommand((sub) =>
      sub
        .setName("list")
        .setDescription("List raffles in this server")
        .addStringOption((o) =>
          o
            .setName("status")
            .setDescription("Filter by status")
            .addChoices(
              { name: "Live", value: "LIVE" },
              { name: "Upcoming", value: "UPCOMING" },
              { name: "Ended", value: "ENDED" },
            ),
        ),
    )
    // ---- stats ----
    .addSubcommand((sub) =>
      sub
        .setName("stats")
        .setDescription("Show raffle statistics for this server"),
    )
    // ---- export ----
    .addSubcommand((sub) =>
      sub
        .setName("export")
        .setDescription("Open raffle reports in Google Sheets")
        .addIntegerOption((o) =>
          o
            .setName("id")
            .setDescription("Raffle ID")
            .setRequired(true)
            .setAutocomplete(true),
        )
        .addStringOption((o) =>
          o.setName("type").setDescription("What to export").addChoices(
            {
              name: "Winners (Discord ID, username, wallet)",
              value: "winners",
            },
            { name: "Addresses", value: "addresses" },
            { name: "Winners + Wallets", value: "full" },
            { name: "Participants", value: "participants" },
          ),
        ),
    )

    // ---- fill (Team Wallet Pool) ----
    .addSubcommand((sub) =>
      sub
        .setName("fill")
        .setDescription("Fill remaining spots from the Team Wallet Pool")
        .addIntegerOption((o) =>
          o
            .setName("id")
            .setDescription("Raffle ID")
            .setRequired(true)
            .setAutocomplete(true),
        ),
    ),

  async execute(interaction: ChatInputCommandInteraction) {
    const sub = interaction.options.getSubcommand();
    switch (sub) {
      case "create":
        return handleCreate(interaction);
      case "repost":
        return handleRepost(interaction);
      case "edit":
        return handleEdit(interaction);
      case "delete":
        return handleDelete(interaction);
      case "end":
        return handleEnd(interaction);
      case "reroll":
        return handleReroll(interaction);
      case "publish-results":
        return handlePublishResults(interaction);
      case "list":
        return handleList(interaction);
      case "stats":
        return handleStats(interaction);
      case "export":
        return handleExport(interaction);
      case "fill":
        return openTeamWalletFill(interaction);
      default:
        await interaction.reply({
          content: "Unknown subcommand.",
          flags: MessageFlags.Ephemeral,
        });
    }
  },

  async autocomplete(interaction: AutocompleteInteraction) {
    if (!interaction.inGuild()) return interaction.respond([]);
    const focused = interaction.options.getFocused(true);
    if (focused.name !== "id") return interaction.respond([]);

    const raffles = await prisma.raffle.findMany({
      where: { guildId: interaction.guildId! },
      orderBy: { createdAt: "desc" },
      take: 25,
      select: { id: true, title: true, status: true, projectName: true },
    });
    const q = String(focused.value).toLowerCase();
    await interaction.respond(
      raffles
        .filter(
          (r) =>
            !q ||
            String(r.id).includes(q) ||
            r.title.toLowerCase().includes(q) ||
            r.projectName.toLowerCase().includes(q),
        )
        .slice(0, 25)
        .map((r) => {
          const prefix = `#${r.id} · `;
          const suffix = ` [${r.status}] · ${r.projectName.trim().slice(0, 60)}`;
          const title = r.title.slice(
            0,
            Math.max(0, 100 - prefix.length - suffix.length),
          );
          return { name: `${prefix}${title}${suffix}`, value: r.id };
        }),
    );
  },
};

async function handleCreate(interaction: ChatInputCommandInteraction) {
  // If a banner image was attached to the command, stash its URL so the modal
  // submit can attach it to the draft (modals can't hold file uploads).
  const banner = interaction.options.getAttachment("banner");
  if (banner?.url) stashBanner(interaction.user.id, banner.url);

  // Step 1: open the popup form. Channels/roles are chosen on the panel that
  // follows the modal (see raffleWizard).
  const modal = new ModalBuilder()
    .setCustomId(buildId(Actions.SubmitRaffleCreate))
    .setTitle("Create Raffle")
    .addComponents(
      row(
        new TextInputBuilder()
          .setCustomId("project")
          .setLabel("Project name")
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(100),
      ),
      row(
        new TextInputBuilder()
          .setCustomId("title")
          .setLabel("Raffle title")
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(120),
      ),
      row(
        new TextInputBuilder()
          .setCustomId("spots")
          .setLabel("WL spots")
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setPlaceholder("e.g. 5"),
      ),
      row(
        new TextInputBuilder()
          .setCustomId("start")
          .setLabel("Start (date & time)")
          .setStyle(TextInputStyle.Short)
          .setRequired(false)
          .setPlaceholder("now, or 2026-06-25 17:00, or 'tomorrow 5pm'"),
      ),
      row(
        new TextInputBuilder()
          .setCustomId("end")
          .setLabel("End (date & time, or duration)")
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setPlaceholder("e.g. 24h, 2d, or 2026-06-26 17:00"),
      ),
    );

  await interaction.showModal(modal);
}

function row(input: TextInputBuilder): ActionRowBuilder<TextInputBuilder> {
  return new ActionRowBuilder<TextInputBuilder>().addComponents(input);
}

async function handleRepost(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const id = interaction.options.getInteger("id", true);
  const raffle = await getRaffle(id);
  if (!raffle || raffle.guildId !== interaction.guildId) {
    return interaction.editReply("Raffle not found.");
  }
  const result = await publishRaffleMessage(interaction.client, id);
  return interaction.editReply(
    result.ok
      ? `${KOS.emoji.check} Re-posted raffle #${id} in <#${raffle.channelId}>.`
      : `${KOS.emoji.cross} Couldn't post: ${result.reason}`,
  );
}

async function handleEdit(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const id = interaction.options.getInteger("id", true);
  const raffle = await getRaffle(id);
  if (!raffle || raffle.guildId !== interaction.guildId) {
    return interaction.editReply("Raffle not found.");
  }

  const o = interaction.options;
  const data: Prisma.RaffleUpdateInput = {};
  const project = o.getString("project");
  const title = o.getString("title");
  const description = o.getString("description");
  const spots = o.getInteger("spots");
  const startStr = o.getString("start");
  const endStr = o.getString("end");
  const link = o.getString("link");
  const banner = o.getAttachment("banner");

  const hideEntries = o.getBoolean("hide_entries");
  const holdResults = o.getBoolean("hold_results");
  if (project) data.projectName = project;
  if (title) data.title = title;
  if (description !== null) data.description = description || null;
  if (spots) data.spots = spots;
  if (link !== null) data.externalUrl = link || null;
  if (banner?.url) {
    try {
      data.bannerUrl = await persistDiscordRaffleBanner(id, banner.url);
    } catch (error) {
      logger.warn({ error, raffleId: id }, "raffle banner edit failed");
      return interaction.editReply(
        `${KOS.emoji.cross} ${bannerProblemText(error)}`,
      );
    }
  }
  if (hideEntries !== null) data.hideEntries = hideEntries;
  if (holdResults !== null) data.holdResults = holdResults;

  // Time edits: recompute start/end and the live status so the schedule stays
  // correct (e.g. moving start to the future flips a LIVE raffle to UPCOMING).
  if (startStr || endStr) {
    const now = new Date();
    let startAt = raffle.startAt;
    if (startStr) {
      const parsed = resolveWhen(startStr, now);
      if (!parsed)
        return interaction.editReply("Could not read the new **start** time.");
      startAt = parsed;
      data.startAt = parsed;
    }
    let endAt = raffle.endAt;
    if (endStr) {
      const parsed = resolveWhen(endStr, startAt);
      if (!parsed)
        return interaction.editReply("Could not read the new **end** time.");
      endAt = parsed;
      data.endAt = parsed;
    }
    if (endAt.getTime() <= startAt.getTime()) {
      return interaction.editReply("End must be after the start.");
    }
    if (endAt.getTime() <= now.getTime()) {
      return interaction.editReply("End must be in the future.");
    }
    // Recompute status from the new window (don't touch CANCELLED).
    if (raffle.status !== RaffleStatus.CANCELLED) {
      data.status = now < startAt ? RaffleStatus.UPCOMING : RaffleStatus.LIVE;
    }
  }

  if (Object.keys(data).length === 0) {
    return interaction.editReply(
      "Nothing to update — provide at least one field.",
    );
  }

  await editRaffle(id, interaction.user.id, data);
  await refreshRaffleMessage(interaction.client, id);
  await interaction.editReply(`${KOS.emoji.check} Updated raffle #${id}.`);
}

async function handleDelete(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const id = interaction.options.getInteger("id", true);
  const raffle = await getRaffle(id);
  if (!raffle || raffle.guildId !== interaction.guildId) {
    return interaction.editReply("Raffle not found.");
  }
  await deleteRaffle(id, interaction.user.id, interaction.client);
  await interaction.editReply(`${KOS.emoji.check} Deleted raffle #${id}.`);
}

async function handleEnd(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const id = interaction.options.getInteger("id", true);
  const raffle = await getRaffle(id);
  if (!raffle || raffle.guildId !== interaction.guildId) {
    return interaction.editReply("Raffle not found.");
  }
  if (raffle.status === RaffleStatus.ENDED) {
    return interaction.editReply("That raffle has already ended.");
  }
  const completed = await closeAndDraw(
    interaction.client,
    id,
    interaction.user.id,
  );
  if (!completed) {
    return interaction.editReply(
      "That raffle is already closed or another worker is completing it.",
    );
  }
  await interaction.editReply(
    raffle.holdResults
      ? `${KOS.emoji.check} Ended raffle #${id} and drew provisional winners privately. Use \`/raffle reroll\` if needed, then \`/raffle publish-results\`.`
      : `${KOS.emoji.check} Ended raffle #${id} and drew winners. Proof delivered.`,
  );
}

async function handleReroll(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const id = interaction.options.getInteger("id", true);
  const mode = interaction.options.getString("mode", true) as
    | "single"
    | "multiple"
    | "all";
  const user = interaction.options.getUser("user");
  const count = interaction.options.getInteger("count") ?? undefined;
  const replacement = interaction.options.getUser("replacement");
  if (
    replacement &&
    (mode !== "single" || !user || user.id === replacement.id)
  ) {
    return interaction.editReply(
      "To choose a replacement, use Single winner mode and select two different users in the winner and replacement fields.",
    );
  }

  const raffle = await getRaffle(id);
  if (!raffle || raffle.guildId !== interaction.guildId) {
    return interaction.editReply("Raffle not found.");
  }

  const result = await rerollWinners(
    interaction.client,
    id,
    interaction.user.id,
    replacement && user
      ? {
          mode: "manual",
          winnerUserId: user.id,
          replacementUserId: replacement.id,
        }
      : { mode, userIds: user ? [user.id] : undefined, count },
  );
  if (!result) {
    return interaction.editReply(
      replacement
        ? "Selection failed. Check that the raffle has ended, the winner is still active, and the replacement is an eligible entrant who is not already a winner. Wait for any queued result action to finish."
        : "Reroll failed — the raffle must be ENDED with eligible replacements available.",
    );
  }
  if (replacement && user) {
    return interaction.editReply(
      `${KOS.emoji.check} Selected <@${replacement.id}> as the replacement for <@${user.id}>.`,
    );
  }
  await interaction.editReply(
    `${KOS.emoji.check} ${raffle.holdResults && !raffle.resultsPublishedAt ? "Privately rerolled" : "Rerolled"} ${result.replaced.length} winner(s). New: ${
      result.added.map((w) => `<@${w.userId}>`).join(", ") ||
      "none (pool exhausted)"
    }`,
  );
}

async function handlePublishResults(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const id = interaction.options.getInteger("id", true);
  const raffle = await getRaffle(id);
  if (!raffle || raffle.guildId !== interaction.guildId) {
    return interaction.editReply("Raffle not found.");
  }
  if (raffle.status !== RaffleStatus.ENDED || !raffle.holdResults) {
    return interaction.editReply("That raffle is not a held ended raffle.");
  }
  if (raffle.resultsPublishedAt) {
    return interaction.editReply("Final results have already been published.");
  }
  const published = await publishRaffleResults(
    interaction.client,
    id,
    interaction.user.id,
  );
  await interaction.editReply(
    published
      ? `${KOS.emoji.check} Published final results for raffle #${id}.`
      : "Results could not be published — another worker may have handled it.",
  );
}

async function handleList(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const status = interaction.options.getString("status") as RaffleStatus | null;
  const raffles = await listRaffles(interaction.guildId!, status ?? undefined);
  if (raffles.length === 0) {
    return interaction.editReply("No raffles found.");
  }
  const embed = new EmbedBuilder()
    .setColor(KOS.colors.silver)
    .setTitle("Raffles")
    .setDescription(
      raffles
        .map(
          (r) =>
            `**#${r.id}** ${r.title} · ${statusBadge(r.status)} · ${r.entryCount} entries, ${r.spots} spots`,
        )
        .join("\n")
        .slice(0, 4000),
    )
    .setFooter({ text: KOS.footer });
  await interaction.editReply({ embeds: [embed] });
}

async function handleStats(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const stats = await getGuildStats(interaction.guildId!);
  const embed = new EmbedBuilder()
    .setColor(KOS.colors.silver)
    .setTitle("Raffle numbers")
    .addFields(
      {
        name: "Raffles",
        value: String(stats.totalRaffles),
        inline: true,
      },
      { name: "Live now", value: String(stats.liveRaffles), inline: true },
      {
        name: "Winners",
        value: String(stats.totalWinners),
        inline: true,
      },
      {
        name: "Entries",
        value: String(stats.totalEntries),
        inline: true,
      },
      {
        name: "People who entered",
        value: String(stats.uniqueParticipants),
        inline: true,
      },
    )
    .setFooter({ text: KOS.footer });
  await interaction.editReply({ embeds: [embed] });
}

async function handleExport(interaction: ChatInputCommandInteraction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const id = interaction.options.getInteger("id", true);
  const type = interaction.options.getString("type") ?? "winners";
  const raffle = await getRaffle(id);
  if (!raffle || raffle.guildId !== interaction.guildId) {
    return interaction.editReply("Raffle not found.");
  }

  const reportType = ["addresses", "full", "winners", "participants"].includes(
    type,
  )
    ? (type as "addresses" | "full" | "winners" | "participants")
    : "winners";
  const outcome = await requestWinnerSheet({
    raffleId: id,
    guildId: interaction.guildId!,
    actorId: interaction.user.id,
    type: reportType,
  });
  if (!outcome.ok) {
    return interaction.editReply(
      `${KOS.emoji.warn} Couldn't open the Google Sheet — ${outcome.reason}`,
    );
  }
  const labels = {
    addresses: "Addresses",
    full: "Winners + Wallets",
    winners: "Winners",
    participants: "Participants",
  };
  return interaction.editReply({
    content: [
      `${KOS.emoji.check} ${labels[reportType]} sheet for ${(outcome.sheet.raffleIds ?? [id]).map((raffleId) => `#${raffleId}`).join(" + ")}.`,
      reportType === "winners"
        ? "Columns: Discord ID, username, wallet address."
        : null,
      "Open with the connected Google account or one of the configured team editors.",
      outcome.sheet.failedEditors.length
        ? `Google could not grant access to: ${outcome.sheet.failedEditors.join(", ")}`
        : null,
    ]
      .filter(Boolean)
      .join("\n"),
    components: [
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setLabel("Open in Google Sheets")
          .setStyle(ButtonStyle.Link)
          .setURL(outcome.sheet.url),
      ),
    ],
  });
}
