/**
 * Stands in for Discord while the visual check runs. Load it into the site with
 * NODE_OPTIONS="--require ./e2e/sample/discord.cjs". The test user is in one
 * server, the one ./data.ts connects to KOS. Nothing reaches the real Discord.
 */
const realFetch = globalThis.fetch;

const guilds = [
  {
    id: "200000000000000001",
    name: "KOS",
    icon: null,
    owner: true,
    permissions: "32",
  },
];

globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.hostname !== "discord.com") return realFetch(input, init);
  return url.pathname === "/api/users/@me/guilds"
    ? Response.json(guilds)
    : Response.json({ message: "Not in the sample" }, { status: 404 });
};
