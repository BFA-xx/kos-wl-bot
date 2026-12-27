// What runs on the Mazli server. Everything lives in ~/mazli:
//   current/   the version that is live (a link into releases/)
//   settings/  site.env and bot.env, which are never in git
//   uploads/   files people uploaded
//   proofs/    the bot's draw proofs
const { join } = require("node:path");
const home = join(process.env.HOME, "mazli");
const live = join(home, "current");
const common = {
  instances: 1,
  exec_mode: "fork",
  interpreter: "node",
  autorestart: true,
  max_memory_restart: "700M",
};

module.exports = {
  apps: [
    {
      ...common,
      name: "mazli-site",
      cwd: join(live, "apps/dashboard"),
      script: "node_modules/next/dist/bin/next",
      args: "start -H 127.0.0.1 -p 3001",
      node_args: `--env-file=${join(home, "settings/site.env")}`,
      env: { NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1" },
    },
    {
      ...common,
      name: "mazli-bot",
      cwd: live,
      script: "apps/bot/dist/index.js",
      node_args: `--env-file=${join(home, "settings/bot.env")}`,
      env: { NODE_ENV: "production" },
    },
  ],
};
