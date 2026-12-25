import {
  SlashCommandBuilder,
  MessageFlags,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  AttachmentBuilder,
  type ChatInputCommandInteraction,
} from "discord.js";
import { LogCategory, WalletChain } from "@kos/db";
import type { Command } from "../types.js";
import { KOS } from "../theme.js";
import { buildId, Actions } from "../utils/ids.js";
import { chainLabel, ALL_CHAINS, EVM_CHAINS, EVM_FIELD_ID } from "../utils/wallets.js";
import { isRaffleManager } from "../utils/permissions.js";
import {
  upsertEvmWalletProfiles,
  upsertWalletProfile,
  getWalletProfiles,
  removeWalletProfile,
  serverWinnerWallets,
  buildWalletProfileModal,
} from "../services/walletService.js";
import { audit } from "../services/auditService.js";
import { fetchTextChannel } from "../services/raffleService.js";
import { toCsv } from "../proof/csv.js";

const CHAIN_CHOICES = ALL_CHAINS.map((c) => ({ name: chainLabel(c), value: c }));
// Discord allows 25 choices per option; the EVM shortcut takes one slot.
const SET_CHAIN_CHOICES = [
  { name: `All EVM networks (${EVM_CHAINS.length})`, value: EVM_FIELD_ID },
  ...CHAIN_CHOICES,
];

export const walletCommand: Command = {
  // Members use set/view/remove; panel/export do their own manager check.
  managerOnly: false,
  data: new SlashCommandBuilder()
    .setName("wallet")
    .setDescription("Register and manage your wallet addresses")
    .setDMPermission(false)
    .addSubcommand((sub) =>
      sub
        .setName("register")
        .setDescription("Open a form to add/update all your wallets"),
    )
    .addSubcommand((sub) =>
      sub
        .setName("set")
        .setDescription("Save or update a wallet address")
        .addStringOption((o) =>
          o.setName("chain").setDescription("Which chain").setRequired(true).addChoices(...SET_CHAIN_CHOICES),
        )
        .addStringOption((o) =>
          o.setName("address").setDescription("Your wallet address").setRequired(true),
        ),
    )
    .addSubcommand((sub) =>
      sub.setName("view").setDescription("View your saved wallet addresses"),
    )
    .addSubcommand((sub) =>
      sub
        .setName("remove")
        .setDescription("Remove a saved wallet address")
        .addStringOption((o) =>
          o.setName("chain").setDescription("Which chain").setRequired(true).addChoices(...CHAIN_CHOICES),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName("panel")
        .setDescription("[Manager] Post a wallet-registration panel in this channel"),
    )
    .addSubcommand((sub) =>
      sub
        .setName("export")
        .setDescription("[Manager] Download this server's winners and their wallets"),
    ),

  async execute(interaction: ChatInputCommandInteraction) {
    const sub = interaction.options.getSubcommand();
    switch (sub) {
      case "register":
        return handleRegister(interaction);
      case "set":
        return handleSet(interaction);
      case "view":
        return handleView(interaction);
      case "remove":
        return handleRemove(interaction);
      case "panel":
        return handlePanel(interaction);
      case "export":
        return handleExport(interaction);
      default:
        return interaction.reply({ content: "Unknown subcommand.", flags: MessageFlags.Ephemeral });
    }
  },
};

async function handleRegister(interaction: ChatInputCommandInteraction) {
  const modal = await buildWalletProfileModal(interaction.user.id);
  await interaction.showModal(modal);
}

async function handleSet(interaction: ChatInputCommandInteraction) {
  const requested = interaction.options.getString("chain", true);
  const address = interaction.options.getString("address", true);
  if (requested === EVM_FIELD_ID) {
    const res = await upsertEvmWalletProfiles({
      userId: interaction.user.id,
      username: interaction.user.username,
      address,
    });
    return interaction.reply({
      content: res.ok
        ? `${KOS.emoji.check} Saved your EVM address for all **${EVM_CHAINS.length}** networks.`
        : `${KOS.emoji.cross} ${res.error}`,
      flags: MessageFlags.Ephemeral,
    });
  }
  const chain = requested as WalletChain;
  const res = await upsertWalletProfile({
    userId: interaction.user.id,
    username: interaction.user.username,
    chain,
    address,
  });
  return interaction.reply({
    content: res.ok
      ? `${KOS.emoji.check} Saved your **${chainLabel(chain)}** address.`
      : `${KOS.emoji.cross} ${res.error}`,
    flags: MessageFlags.Ephemeral,
  });
}

async function handleView(interaction: ChatInputCommandInteraction) {
  const profiles = await getWalletProfiles(interaction.user.id);
  const embed = new EmbedBuilder()
    .setColor(KOS.colors.silver)
    .setTitle("Your wallets")
    .setDescription(
      profiles.length === 0
        ? "You haven't saved any wallets yet. Use `/wallet set` or the registration panel."
        : profiles.map((p) => `**${chainLabel(p.chain)}** — \`${p.address}\``).join("\n"),
    )
    .setFooter({ text: KOS.footer });
  return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
}

async function handleRemove(interaction: ChatInputCommandInteraction) {
  const chain = interaction.options.getString("chain", true) as WalletChain;
  const removed = await removeWalletProfile(interaction.user.id, chain);
  return interaction.reply({
    content: removed
      ? `${KOS.emoji.check} Removed your ${chainLabel(chain)} address.`
      : `You don't have a ${chainLabel(chain)} address saved.`,
    flags: MessageFlags.Ephemeral,
  });
}

async function handlePanel(interaction: ChatInputCommandInteraction) {
  if (!(await isRaffleManager(interaction))) {
    return interaction.reply({ content: "Only managers can post the wallet panel.", flags: MessageFlags.Ephemeral });
  }
  const embed = new EmbedBuilder()
    .setColor(KOS.colors.white)
    .setTitle("Add your wallet")
    .setDescription(
      [
        "Register your wallet addresses once and they're saved for every raffle.",
        "",
        `One 0x address covers all **${EVM_CHAINS.length} EVM networks** (${EVM_CHAINS.map(chainLabel).join(", ")}).`,
        `Also supported: **${ALL_CHAINS.filter((c) => !EVM_CHAINS.includes(c)).map(chainLabel).join(", ")}**.`,
        "",
        "You can change them any time.",
      ].join("\n"),
    )
    .setFooter({ text: KOS.footer });

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(buildId(Actions.OpenWalletProfile))
      .setLabel("Add or change wallet")
      .setStyle(ButtonStyle.Secondary),
  );

  const channel = await fetchTextChannel(interaction.client, interaction.channelId);
  if (!channel) {
    return interaction.reply({ content: "Can't post here — use a text channel.", flags: MessageFlags.Ephemeral });
  }
  await channel.send({ embeds: [embed], components: [row] });
  return interaction.reply({ content: `${KOS.emoji.check} Panel posted.`, flags: MessageFlags.Ephemeral });
}

async function handleExport(interaction: ChatInputCommandInteraction) {
  if (!(await isRaffleManager(interaction))) {
    return interaction.reply({ content: "Only managers can export wallets.", flags: MessageFlags.Ephemeral });
  }
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const guildId = interaction.guildId!;
  const rows = await serverWinnerWallets(guildId);
  if (rows.length === 0) {
    return interaction.editReply("Nobody has won a raffle in this server yet.");
  }
  await audit({
    guildId,
    category: LogCategory.WALLET,
    action: "WALLET_EXPORT",
    message: `Downloaded the wallets of ${rows.length} winner(s)`,
    actorId: interaction.user.id,
  });
  const missing = rows.filter((row) => !row.address).length;
  const csv = toCsv(
    ["raffle_id", "project", "position", "discord_id", "username", "chain", "wallet_address"],
    rows.map((r) => [r.raffleId, r.project, r.position, r.userId, r.username, r.chain, r.address]),
  );
  return interaction.editReply({
    content: [
      `This server's winners: ${rows.length}.`,
      missing > 0 ? `Without a wallet yet: ${missing}.` : null,
    ]
      .filter(Boolean)
      .join(" "),
    files: [new AttachmentBuilder(Buffer.from(csv, "utf8"), { name: "winner-wallets.csv" })],
  });
}
