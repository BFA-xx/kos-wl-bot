import { callTelegramApi } from "@kos/db";

const token =
  process.env.TELEGRAM_BOT_TOKEN?.trim() || process.env.BOT_TOKEN?.trim();
if (!token) throw new Error("TELEGRAM_BOT_TOKEN or BOT_TOKEN is required");

const privateCommands = [
  { command: "start", description: "Start or continue Mazli onboarding" },
  { command: "discordcode", description: "Get the Discord entry code" },
  { command: "menu", description: "Open the Mazli menu" },
  { command: "profile", description: "View your Mazli profile" },
  { command: "status", description: "Check community access approval" },
  { command: "raffles", description: "Browse active Mazli raffles" },
  { command: "entries", description: "View your raffle entries" },
  { command: "points", description: "View Mazli points and level" },
  { command: "leaderboard", description: "View the Mazli leaderboard" },
  { command: "invite", description: "Create your Mazli referral link" },
  { command: "notifications", description: "Manage notification preferences" },
  { command: "admin", description: "Open Mazli admin links" },
  { command: "approvals", description: "Review access requests (admins)" },
  { command: "quickraffle", description: "Create a quick raffle (admins)" },
  { command: "settings", description: "Open community settings (admins)" },
];

const groupAdminCommands = [
  { command: "approvals", description: "Review Mazli access requests" },
  { command: "quickraffle", description: "Create a quick Mazli raffle" },
  { command: "raffle", description: "Publish an existing Mazli raffle" },
  { command: "stats", description: "View Mazli community stats" },
  { command: "announce", description: "Post a Mazli announcement" },
  { command: "givepoints", description: "Award points to a replied member" },
  { command: "user", description: "Inspect a replied member" },
  { command: "warn", description: "Warn a replied member" },
  { command: "mute", description: "Temporarily mute a replied member" },
  { command: "ban", description: "Ban a replied member" },
  { command: "unban", description: "Unban by Telegram user ID" },
  { command: "settings", description: "Open Mazli community settings" },
  { command: "chatid", description: "Show this Telegram chat ID" },
  { command: "raffletopic", description: "Post Mazli raffles in this topic" },
  { command: "welcometopic", description: "Post welcomes in this topic" },
  { command: "cancel", description: "Cancel your quick-raffle setup" },
];

async function setCommands(
  commands: Array<{ command: string; description: string }>,
  scope: Record<string, string>,
): Promise<void> {
  const result = await callTelegramApi(token!, "setMyCommands", {
    commands,
    scope,
  });
  if (!result.ok) throw new Error(result.description ?? "setMyCommands failed");
}

async function main(): Promise<void> {
  await setCommands(privateCommands, { type: "all_private_chats" });
  await setCommands(groupAdminCommands, { type: "all_chat_administrators" });
  console.log(
    `Registered ${privateCommands.length} private and ${groupAdminCommands.length} group-admin Mazli Bot commands.`,
  );
}

main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : "Command registration failed",
  );
  process.exitCode = 1;
});
