/** What each team role may do, in a line. The keys are the built-in roles. */
export const TEAM_ROLES: Record<string, string> = {
  Owner: "Everything, including handing over or deleting the team.",
  Admin:
    "Everything except handing over or deleting the team: raffles, wallets, teammates and branding.",
  Moderator:
    "Runs raffles day to day: creates, edits, rerolls and ends them, sees the numbers and downloads reports.",
  "Collab Manager":
    "Creates and edits raffles, and sees participants, analytics and reports.",
  Viewer: "Looks at participants, wallets, analytics and reports.",
};
