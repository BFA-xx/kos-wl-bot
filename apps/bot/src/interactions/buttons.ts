import {
  MessageFlags,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  type ButtonInteraction,
} from "discord.js";
import { prisma, WalletChain } from "@kos/db";
import { config } from "../config.js";
import { parseId, Actions, buildId } from "../utils/ids.js";
import { RateLimiter } from "../utils/rateLimit.js";
import {
  enterRaffle,
  leaveRaffle,
  verifyLegacyRaffleTaskForMember,
  type EnterOutcome,
  type MissingEntryTask,
} from "../services/entryService.js";
import { buildWalletProfileModal } from "../services/walletService.js";
import { handleRaffleWizardButton } from "./raffleWizard.js";
import { chainLabel, MAX_ADDRESS_LENGTH } from "../utils/wallets.js";
import { KOS } from "../theme.js";
import { logger } from "../logger.js";
import { verifyTaskForMember } from "../services/pointsService.js";
import { refreshRaffleMessage } from "../services/raffleService.js";
import {
  handleVerificationButton,
  isVerificationButtonAction,
} from "./verificationButtonHandler.js";
import {
  handleTeamWalletFillComponent,
  isTeamWalletFillAction,
} from "./teamWalletFill.js";

/** Shared per-user enter/leave rate limiter (anti-spam). */
export const entryLimiter = new RateLimiter(
  config.ENTRY_RATE_LIMIT_PER_MINUTE,
  60_000,
);

export async function handleButton(
  interaction: ButtonInteraction,
): Promise<unknown> {
  const parsed = parseId(interaction.customId);
  if (!parsed) return;
  if (isTeamWalletFillAction(parsed.action)) {
    return handleTeamWalletFillComponent(
      interaction,
      parsed.action,
      parsed.args,
    );
  }
  if (isVerificationButtonAction(parsed.action)) {
    return handleVerificationButton(interaction, parsed.action, parsed.args);
  }

  switch (parsed.action) {
    case Actions.EnterRaffle:
      return handleEnter(interaction, Number(parsed.args[0]));
    case Actions.LeaveRaffle:
      return handleLeave(interaction, Number(parsed.args[0]));
    case Actions.OpenWalletForm:
      return handleOpenWalletForm(interaction, Number(parsed.args[0]));
    case Actions.OpenWalletProfile:
      return handleOpenWalletProfile(interaction);
    case Actions.VerifyRaffleTask:
      return handleVerifyRaffleTask(
        interaction,
        String(parsed.args[0] ?? ""),
        Number(parsed.args[1]),
      );
    case Actions.VerifyLegacyTask:
      return handleVerifyLegacyTask(
        interaction,
        Number(parsed.args[0]),
        Number(parsed.args[1]),
        String(parsed.args[2] ?? ""),
      );
    case Actions.RaffleToggleMatch:
    case Actions.RaffleToggleHide:
    case Actions.RaffleCyclePing:
    case Actions.RaffleMoreOptions:
    case Actions.RafflePublish:
    case Actions.RaffleCancel:
      return handleRaffleWizardButton(interaction);
    default:
      return;
  }
}

async function handleOpenWalletProfile(interaction: ButtonInteraction) {
  const modal = await buildWalletProfileModal(interaction.user.id);
  await interaction
    .showModal(modal)
    .catch((err) => logger.warn({ err }, "showModal (profile) failed"));
}

async function handleEnter(interaction: ButtonInteraction, raffleId: number) {
  if (!interaction.inCachedGuild()) {
    return interaction.reply({
      content: "Raffles can only be entered in a server.",
      flags: MessageFlags.Ephemeral,
    });
  }
  if (!entryLimiter.take(`${interaction.user.id}`)) {
    return interaction.reply({
      content: "You're clicking too fast — try again in a moment.",
      flags: MessageFlags.Ephemeral,
    });
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const member = await interaction.guild.members
    .fetch(interaction.user.id)
    .catch(() => null);
  if (!member)
    return interaction.editReply("Could not verify your server membership.");

  const result = await enterRaffle(raffleId, member);
  return editEnterOutcome(interaction, raffleId, result);
}

async function editEnterOutcome(
  interaction: ButtonInteraction,
  raffleId: number,
  result: EnterOutcome,
  prefix = "",
) {
  const raffleLabel = await raffleContextLabel(raffleId);
  switch (result.status) {
    case "entered": {
      void refreshRaffleMessage(interaction.client, raffleId).catch((err) =>
        logger.warn({ err, raffleId }, "refresh after entry failed"),
      );
      let msg = `${prefix}${KOS.emoji.check} You're in ${raffleLabel}. Good luck!`;
      if (result.missingWalletChains.length > 0) {
        const chains = result.missingWalletChains.map(chainLabel).join(", ");
        msg +=
          `\n\n⚠️ You haven't added a **${chains}** wallet yet. If you win, we'll need it — ` +
          `run **/wallet register** to add it now (you can still win without it, but add it to be safe).`;
      }
      return interaction.editReply({
        content: msg,
        components: buildEnteredStatusComponents(raffleId),
      });
    }
    case "duplicate":
      void refreshRaffleMessage(interaction.client, raffleId).catch((err) =>
        logger.warn({ err, raffleId }, "refresh after duplicate entry failed"),
      );
      return interaction.editReply({
        content: `${prefix}${KOS.emoji.check} You're already in ${raffleLabel}.`,
        components: buildEnteredStatusComponents(raffleId),
      });
    case "ineligible":
      return interaction.editReply(
        `${prefix}${KOS.emoji.cross} You do not meet the requirements for ${raffleLabel}.\n${result.reasons
          .map((r) => `• ${r}`)
          .join("\n")}`,
      );
    case "no_wallet": {
      const chains = result.chains.map(chainLabel).join(" / ");
      return interaction.editReply(
        `${prefix}${KOS.emoji.cross} ${raffleLabel} requires a wallet to enter. Add your **${chains}** ` +
          `wallet with **/wallet register**, then press **Enter raffle** again.`,
      );
    }
    case "tasks_incomplete": {
      const list = result.missing.map((t) => `• ${t.label}`).join("\n");
      return interaction.editReply({
        content:
          `${prefix}${KOS.emoji.cross} For ${raffleLabel}, complete these tasks:\n${list}` +
          (result.needsX
            ? "\n\nMazli checks follows on X, so connect your X account first. You only do this once."
            : "") +
          "\n\nOpen each task link, press **Verify**, then I’ll try to enter you again.",
        components: buildMissingTaskComponents(
          result.missing,
          raffleId,
          result.needsX,
        ),
      });
    }
    case "closed":
      return interaction.editReply(
        `${prefix}${raffleLabel} is not currently open for entries.`,
      );
    default:
      return interaction.editReply(
        `${prefix}Something went wrong. Please try again.`,
      );
  }
}

async function raffleContextLabel(raffleId: number): Promise<string> {
  const raffle = await prisma.raffle
    .findUnique({
      where: { id: raffleId },
      select: { projectName: true, title: true },
    })
    .catch(() => null);
  if (!raffle) return `raffle #${raffleId}`;
  const title =
    raffle.title && raffle.title !== raffle.projectName
      ? ` · ${raffle.title}`
      : "";
  return `**${raffle.projectName}${title}** (#${raffleId})`;
}

function buildEnteredStatusComponents(
  raffleId: number,
): ActionRowBuilder<ButtonBuilder>[] {
  return [
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(buildId(Actions.EnterRaffle, raffleId, "entered"))
        .setStyle(ButtonStyle.Success)
        .setLabel("Entered")
        .setDisabled(true),
    ),
  ];
}

/** Discord allows five rows, so connecting X takes the place of a fifth task. */
export function buildMissingTaskComponents(
  tasks: MissingEntryTask[],
  raffleId: number,
  needsX = false,
): ActionRowBuilder<ButtonBuilder>[] {
  const rows: ActionRowBuilder<ButtonBuilder>[] = [];
  if (needsX) {
    rows.push(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setStyle(ButtonStyle.Link)
          .setLabel("Connect X")
          .setURL(
            new URL(
              `/me/raffles/${raffleId}?connect=x`,
              config.PUBLIC_RAFFLE_ORIGIN,
            ).toString(),
          ),
      ),
    );
  }
  for (const task of tasks.slice(0, 5 - rows.length)) {
    const row = new ActionRowBuilder<ButtonBuilder>();
    if (task.url) {
      row.addComponents(
        new ButtonBuilder()
          .setStyle(ButtonStyle.Link)
          .setLabel(task.label.slice(0, 80))
          .setURL(task.url),
      );
    }
    row.addComponents(
      new ButtonBuilder()
        .setStyle(ButtonStyle.Primary)
        .setCustomId(
          task.kind === "legacy"
            ? buildId(
                Actions.VerifyLegacyTask,
                task.raffleId,
                task.index,
                task.hash,
              )
            : buildId(Actions.VerifyRaffleTask, task.taskId, raffleId),
        )
        .setLabel(`Verify ${task.label}`.slice(0, 80)),
    );
    rows.push(row);
  }
  return rows;
}

async function handleVerifyRaffleTask(
  interaction: ButtonInteraction,
  taskId: string,
  raffleId: number,
) {
  if (!interaction.inCachedGuild()) {
    return interaction.reply({
      content: "Use this in the raffle server.",
      flags: MessageFlags.Ephemeral,
    });
  }
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const member = await interaction.guild.members
    .fetch(interaction.user.id)
    .catch(() => null);
  if (!member)
    return interaction.editReply("Could not verify your server membership.");

  const link = await prisma.raffleTask.findFirst({
    where: {
      raffleId,
      taskId,
      raffle: { guildId: interaction.guildId },
      task: { active: true },
    },
    include: { task: true },
  });
  if (!link) return interaction.editReply("Task not found for this raffle.");

  const result = await verifyTaskForMember({ task: link.task, member });
  if (result.status !== "VERIFIED") {
    const raffleLabel = await raffleContextLabel(raffleId);
    return interaction.editReply(
      `${KOS.emoji.cross} Could not verify **${link.task.title}** for ${raffleLabel}: ${result.reason}`,
    );
  }

  const entered = await enterRaffle(raffleId, member);
  return editEnterOutcome(
    interaction,
    raffleId,
    entered,
    `${KOS.emoji.check} **${link.task.title}** verified.${link.task.points > 0 ? ` You earned **+${link.task.points} points**.` : ""}\n\n`,
  );
}

async function handleVerifyLegacyTask(
  interaction: ButtonInteraction,
  raffleId: number,
  index: number,
  hash: string,
) {
  if (!interaction.inCachedGuild()) {
    return interaction.reply({
      content: "Use this in the raffle server.",
      flags: MessageFlags.Ephemeral,
    });
  }
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const member = await interaction.guild.members
    .fetch(interaction.user.id)
    .catch(() => null);
  if (!member)
    return interaction.editReply("Could not verify your server membership.");

  const verified = await verifyLegacyRaffleTaskForMember({
    raffleId,
    index,
    hash,
    member,
  });
  if (!verified.ok)
    return interaction.editReply({
      content: `${KOS.emoji.cross} ${verified.error}`,
      components: verified.retry
        ? buildMissingTaskComponents(
            [verified.retry.task],
            raffleId,
            verified.retry.needsX,
          )
        : [],
    });

  const entered = await enterRaffle(raffleId, member);
  return editEnterOutcome(
    interaction,
    raffleId,
    entered,
    `${KOS.emoji.check} **${verified.label}** verified.\n\n`,
  );
}

async function handleLeave(interaction: ButtonInteraction, raffleId: number) {
  if (!interaction.inCachedGuild()) return;
  if (!entryLimiter.take(`${interaction.user.id}`)) {
    return interaction.reply({
      content: "You're clicking too fast — try again in a moment.",
      flags: MessageFlags.Ephemeral,
    });
  }
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const member = await interaction.guild.members
    .fetch(interaction.user.id)
    .catch(() => null);
  if (!member)
    return interaction.editReply("Could not verify your server membership.");

  const result = await leaveRaffle(raffleId, member);
  switch (result.status) {
    case "left": {
      void refreshRaffleMessage(interaction.client, raffleId).catch((err) =>
        logger.warn({ err, raffleId }, "refresh after leave failed"),
      );
      const raffleLabel = await raffleContextLabel(raffleId);
      return interaction.editReply(`You have left ${raffleLabel}.`);
    }
    case "not_entered":
      return interaction.editReply(
        `You are not entered in ${await raffleContextLabel(raffleId)}.`,
      );
    case "closed":
      return interaction.editReply(
        `${await raffleContextLabel(raffleId)} is closed — entries are locked.`,
      );
    default:
      return interaction.editReply("Something went wrong. Please try again.");
  }
}

async function handleOpenWalletForm(
  interaction: ButtonInteraction,
  raffleId: number,
) {
  const raffle = await prisma.raffle.findUnique({
    where: { id: raffleId },
    select: {
      walletChains: true,
      projectName: true,
      holdResults: true,
      resultsPublishedAt: true,
    },
  });
  if (!raffle) {
    return interaction.reply({
      content: "This raffle no longer exists.",
      flags: MessageFlags.Ephemeral,
    });
  }
  if (raffle.holdResults && !raffle.resultsPublishedAt) {
    return interaction.reply({
      content: "The team is still reviewing this raffle's results.",
      flags: MessageFlags.Ephemeral,
    });
  }

  // Confirm the clicker is actually a current winner.
  const winner = await prisma.winner.findFirst({
    where: { raffleId, userId: interaction.user.id, replaced: false },
    select: { id: true },
  });
  if (!winner) {
    return interaction.reply({
      content: "You are not a current winner of this raffle.",
      flags: MessageFlags.Ephemeral,
    });
  }

  const chains = raffle.walletChains.length
    ? raffle.walletChains
    : [WalletChain.ETHEREUM];
  const modal = new ModalBuilder()
    .setCustomId(buildId(Actions.SubmitWallet, raffleId))
    .setTitle(`Wallet — ${raffle.projectName}`.slice(0, 45));

  for (const chain of chains.slice(0, 5)) {
    const input = new TextInputBuilder()
      .setCustomId(chain)
      .setLabel(`${chainLabel(chain)} address`)
      .setStyle(TextInputStyle.Short)
      .setRequired(chains.length === 1)
      .setMaxLength(MAX_ADDRESS_LENGTH);
    modal.addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(input),
    );
  }

  await interaction
    .showModal(modal)
    .catch((err) => logger.warn({ err }, "showModal failed"));
}
