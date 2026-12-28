import { Bot, InlineKeyboard, type Context } from "grammy";
import type { Update } from "grammy/types";
import { prisma } from "@/lib/db";
import { PERMISSIONS } from "@/lib/permissions";
import { recordWebEntry } from "@/lib/raffle-entry";
import { publishRaffleToTelegram } from "@/lib/telegram-publication";
import { telegramActorHasPermission, telegramConfig } from "@/lib/telegram";
import { isTelegramAdmin, telegramDisplayName } from "@kos/db";
import { registerTelegramCommunityHandlers } from "@/lib/telegram/community";
import { telegramLog } from "@/lib/telegram/log";
import { registerTelegramNavigation } from "@/lib/telegram/navigation";
import { telegramRateLimitMiddleware } from "@/lib/telegram/rate-limit";
import { registerTelegramNotificationHandlers } from "@/lib/telegram/notifications";
import { registerTelegramAdminHandlers } from "@/lib/telegram/admin";
import { registerTelegramRaffleHandlers } from "@/lib/telegram/raffles";
import { registerTelegramRaffleTopicHandlers } from "@/lib/telegram/raffle-topic";
import { registerTelegramDiscordLinkHandlers } from "@/lib/telegram/discord-link";
import { evaluateTelegramRaffleAccess } from "@/lib/telegram/raffle-access";
import { ensureTelegramIdentity } from "@/lib/telegram/identity";
import { awardKosPoints } from "@/lib/telegram/points";
import { registerTelegramEngagementHandlers } from "@/lib/telegram/engagement";
import {
  connectXUrl,
  sendRaffleScreenPrivately,
  showRaffleScreen,
  whatIsLeft,
} from "@/lib/telegram/raffle-screen";
import {
  closeWalletStep,
  registerTelegramWalletHandlers,
} from "@/lib/telegram/wallet-entry";
import { telegramEnteredText } from "@/lib/telegram/format";
import { reconcileTelegramMembership } from "@/lib/telegram/raffle-access";
import {
  getLegacyRaffleTasks,
  parseLegacyTaskId,
} from "@/lib/legacy-raffle-tasks";
import {
  confirmLegacyRaffleTask,
  legacyTaskConfirmed,
} from "@/lib/legacy-raffle-task-attestation";

let cachedBot: Bot | null = null;
let botInit: Promise<unknown> | null = null;

async function answer(ctx: Context, text: string): Promise<void> {
  await ctx.answerCallbackQuery({ text: text.slice(0, 190), show_alert: true });
}

async function publishFromTelegram(ctx: Context, rawId: string): Promise<void> {
  if (
    !ctx.from ||
    !ctx.chat ||
    !["group", "supergroup"].includes(ctx.chat.type)
  ) {
    await ctx.reply("Use this command in an authorized Telegram community.");
    return;
  }
  const raffleId = /^\d+$/u.test(rawId) ? Number(rawId) : 0;
  if (!Number.isSafeInteger(raffleId) || raffleId < 1) {
    await ctx.reply("Usage: /raffle publish <raffle-id>");
    return;
  }
  const community = await prisma.telegramCommunity.findUnique({
    where: { telegramChatId: String(ctx.chat.id) },
  });
  if (!community || community.status !== "ACTIVE") {
    await ctx.reply(
      `This Telegram community is not authorized in Mazli.\n\nChat ID: ${ctx.chat.id}\nAdd it under your Mazli organization Settings.`,
    );
    return;
  }
  const member = await ctx.api
    .getChatMember(ctx.chat.id, ctx.from.id)
    .catch(() => null);
  if (!member || !isTelegramAdmin(member)) {
    await ctx.reply(
      "Only a current Telegram administrator can publish raffles.",
    );
    return;
  }
  const access = await telegramActorHasPermission({
    telegramUserId: String(ctx.from.id),
    organizationId: community.organizationId,
    permission: PERMISSIONS.RAFFLE_EDIT,
  });
  if (!access.ok) {
    await ctx.reply(access.reason);
    return;
  }
  const raffle = await prisma.raffle.findFirst({
    where: {
      id: raffleId,
      guildId: community.backingGuildId,
      status: { not: "CANCELLED" },
    },
    select: { id: true },
  });
  if (!raffle) {
    await ctx.reply("That raffle is not available for this community.");
    return;
  }
  const defaults = (community.defaultRaffleSettings ?? {}) as {
    membershipRequired?: boolean;
    remainUntilEnd?: boolean;
    autoAnnouncements?: boolean;
    winnerVisibility?: "PUBLIC" | "ANONYMOUS" | "ADMIN_ONLY";
  };
  const publication = await publishRaffleToTelegram({
    raffleId,
    communityId: community.id,
    actorId: access.userId,
    membershipRequired: defaults.membershipRequired === true,
    remainUntilEnd: defaults.remainUntilEnd === true,
    autoAnnouncements: defaults.autoAnnouncements !== false,
    winnerVisibility: defaults.winnerVisibility ?? "PUBLIC",
  });
  await prisma.auditLog.create({
    data: {
      organizationId: community.organizationId,
      actorId: access.userId,
      action: "TELEGRAM_RAFFLE_PUBLISH",
      targetType: "raffle",
      targetId: String(raffleId),
      metadata: {
        platform: "TELEGRAM",
        telegramUserId: String(ctx.from.id),
        telegramChatId: String(ctx.chat.id),
        publicationId: publication.id,
      },
    },
  });
  await ctx.reply(`Raffle #${raffleId} is queued for Telegram publication.`);
}

/** The raffle behind a button, or null once the button has run out. */
async function publicationForToken(tokenId: string) {
  const token = await prisma.integrationActionToken.findUnique({
    where: { id: tokenId },
    include: {
      publication: {
        include: {
          community: true,
          raffle: { include: { eligibleRoles: true } },
        },
      },
    },
  });
  return token?.action === "TELEGRAM_ENTER" &&
    token.expiresAt > new Date() &&
    token.publication?.community.status === "ACTIVE"
    ? token.publication
    : null;
}

type TelegramPublication = NonNullable<
  Awaited<ReturnType<typeof publicationForToken>>
>;

async function enterFromTelegram(ctx: Context, tokenId: string): Promise<void> {
  const chat = ctx.callbackQuery?.message?.chat;
  if (!ctx.from || !chat) return;
  const publication = await publicationForToken(tokenId);
  if (
    !publication ||
    (chat.type !== "private" &&
      String(chat.id) !== publication.community.telegramChatId)
  ) {
    await answer(ctx, "This raffle button is no longer active.");
    return;
  }
  await tryToEnter(ctx, tokenId, publication);
}

/**
 * Enter someone if nothing is missing, otherwise show them what is. `verified`
 * names the step they just finished, so the last one takes them straight in.
 */
async function tryToEnter(
  ctx: Context,
  tokenId: string,
  publication: TelegramPublication,
  verified?: string,
): Promise<void> {
  if (!ctx.from) return;
  const { raffle, community } = publication;
  const inPrivate = ctx.callbackQuery?.message?.chat.type === "private";
  const identity = await ensureTelegramIdentity(ctx.from);
  const access = await evaluateTelegramRaffleAccess(
    ctx,
    ctx.from,
    identity.id,
    community,
    raffle,
  );
  const screen = {
    raffle,
    communityName: community.communityName,
    access,
    tokenId,
  };

  if (access.alreadyEntered) {
    await answer(ctx, "You're already in this raffle.");
    if (inPrivate) await showRaffleScreen(ctx, screen);
    return;
  }

  if (!access.canEnter || !access.ready) {
    if (inPrivate) {
      // A quiet note is enough: the screen below shows the same thing.
      const done = verified ? `${verified.slice(0, 60)} verified. ` : "";
      await ctx.answerCallbackQuery({
        text: `${done}${whatIsLeft(access)}`.slice(0, 190),
      });
      await showRaffleScreen(ctx, screen);
      return;
    }
    // Only these two come with something to press, which a pop-up can't hold.
    if (access.block !== "requirements" && access.block !== "not_linked") {
      await answer(ctx, whatIsLeft(access));
      return;
    }
    if (await sendRaffleScreenPrivately(ctx, screen)) {
      await answer(
        ctx,
        `${whatIsLeft(access)} Open your chat with ${ctx.me.first_name} to finish.`,
      );
      return;
    }
    // The bot can't write first. This opens its chat on the same raffle.
    await ctx
      .answerCallbackQuery({
        url: `https://t.me/${ctx.me.username}?start=raffle_${raffle.id}`,
      })
      .catch(() => answer(ctx, whatIsLeft(access)));
    return;
  }

  await prisma.connectedAccount.update({
    where: { id: access.ready.accountId },
    data: {
      handle: ctx.from.username ?? null,
      displayName: telegramDisplayName(ctx.from),
      lastSeenAt: new Date(),
    },
  });
  const entryCount = await recordWebEntry(
    access.ready.user,
    raffle,
    access.ready.member,
    "Telegram",
  );
  if (entryCount !== null) {
    await awardKosPoints({
      identityId: identity.id,
      event: "RAFFLE_ENTERED",
      reason: `Entered Mazli raffle #${raffle.id}`,
      source: "kos_raffle",
      referenceId: String(raffle.id),
    });
  }
  await answer(
    ctx,
    entryCount === null
      ? "You're already in this raffle."
      : `You're in. ${telegramEnteredText(raffle, entryCount)}`,
  );
  // The group's post belongs to everyone, so only the private screen changes.
  if (inPrivate) {
    await showRaffleScreen(ctx, {
      ...screen,
      raffle: { ...raffle, entryCount: entryCount ?? raffle.entryCount },
      access: { ...access, canEnter: false, alreadyEntered: true },
    }).catch(() => undefined);
  }
}

async function attestTaskFromTelegram(
  ctx: Context,
  tokenId: string,
  rawIndex: string,
  taskHash: string,
): Promise<void> {
  if (!ctx.from || !ctx.callbackQuery?.message) return;
  const callbackChat = ctx.callbackQuery.message.chat;
  const taskIndex = Number(rawIndex);
  if (
    callbackChat.type !== "private" ||
    !Number.isSafeInteger(taskIndex) ||
    taskIndex < 0
  ) {
    await answer(ctx, "Open this raffle in your private chat with the bot.");
    return;
  }

  const publication = await publicationForToken(tokenId);
  if (!publication || publication.raffle.status !== "LIVE") {
    await answer(ctx, "This raffle is no longer open for entries.");
    return;
  }

  const identity = await ensureTelegramIdentity(ctx.from);
  const membership = await reconcileTelegramMembership(
    ctx,
    publication.community,
    ctx.from,
    identity.id,
  );
  if (
    !membership ||
    membership.status !== "ACTIVE" ||
    membership.approvalStatus !== "APPROVED"
  ) {
    await answer(
      ctx,
      "Your Mazli community access must be active and approved.",
    );
    return;
  }

  const account = await prisma.connectedAccount.findUnique({
    where: {
      provider_externalId: {
        provider: "TELEGRAM",
        externalId: String(ctx.from.id),
      },
    },
    include: { user: true },
  });
  if (!account) {
    await answer(ctx, "Connect Telegram from your Mazli profile first.");
    return;
  }

  const task = getLegacyRaffleTasks(
    publication.raffle.id,
    publication.raffle.requirements,
  ).find((candidate) => {
    const parsed = parseLegacyTaskId(candidate.id);
    return parsed?.index === taskIndex && parsed.hash === taskHash;
  });
  if (!task) {
    await answer(ctx, "That raffle step is no longer available.");
    return;
  }

  const { raffle } = publication;
  if (!(await legacyTaskConfirmed(account.userId, raffle.id, task))) {
    const confirmed = await confirmLegacyRaffleTask({
      guildId: raffle.guildId,
      raffleId: raffle.id,
      userId: account.userId,
      username: account.user.username,
      task,
      method: "telegram_attest",
    });
    if (!confirmed.ok) {
      await answer(ctx, confirmed.reason);
      // A pop-up can't hold a link.
      if (confirmed.action === "link_x") {
        await ctx.reply(confirmed.reason, {
          reply_markup: new InlineKeyboard().url(
            "Connect X",
            connectXUrl(raffle.id),
          ),
        });
      }
      return;
    }
  }
  await tryToEnter(ctx, tokenId, publication, task.label);
}

export function buildTelegramBot(token: string): Bot {
  const bot = new Bot(token);
  registerTelegramEngagementHandlers(bot);
  bot.use(telegramRateLimitMiddleware);
  registerTelegramNavigation(bot);
  registerTelegramCommunityHandlers(bot);
  registerTelegramNotificationHandlers(bot);
  registerTelegramAdminHandlers(bot);
  bot.command("raffle", async (ctx) => {
    const match = (ctx.match ?? "").trim().match(/^publish\s+(\d+)$/iu);
    if (!match) {
      await ctx.reply("Usage: /raffle publish <raffle-id>");
      return;
    }
    await publishFromTelegram(ctx, match[1]);
  });
  bot.callbackQuery(/^a:([A-Za-z0-9_-]+)$/u, async (ctx) => {
    await closeWalletStep(ctx);
    await enterFromTelegram(ctx, ctx.match[1]);
  });
  bot.callbackQuery(
    /^tv:([A-Za-z0-9_-]+):(\d+):([a-f0-9]{12})$/u,
    async (ctx) => {
      await attestTaskFromTelegram(
        ctx,
        ctx.match[1],
        ctx.match[2],
        ctx.match[3],
      );
    },
  );
  // Before registerTelegramRaffleHandlers: that one ends with a
  // `message:text` catch-all, and command handlers must be reachable.
  registerTelegramRaffleTopicHandlers(bot);
  registerTelegramDiscordLinkHandlers(bot);
  // Its address-reply catch-all passes through when no wallet step is open.
  registerTelegramWalletHandlers(bot);
  registerTelegramRaffleHandlers(bot);
  bot.catch((error) => {
    telegramLog("error", "handler_failed", {
      requestId: `tg:${error.ctx.update.update_id}`,
      updateId: error.ctx.update.update_id,
      telegramUserId: error.ctx.from ? String(error.ctx.from.id) : null,
      chatId: error.ctx.chat ? String(error.ctx.chat.id) : null,
      error:
        error.error instanceof Error
          ? error.error.message.slice(0, 500)
          : "Unknown error",
    });
    throw error.error;
  });
  return bot;
}

export async function handleTelegramUpdate(update: Update): Promise<void> {
  const { botToken } = telegramConfig();
  if (!botToken) throw new Error("Telegram bot is not configured");
  if (!cachedBot) {
    cachedBot = buildTelegramBot(botToken);
    botInit = cachedBot.init();
  }
  await botInit;
  await cachedBot.handleUpdate(update);
}
