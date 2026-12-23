import { prisma } from "@/lib/db";
import { createOrganizationWithDefaults } from "@/lib/orgs";

/**
 * Fills an empty database on this computer with the made-up teams the visual
 * check takes pictures of. `KOS_E2E_USER_ID` signs in as the owner of KOS.
 */
const TEAMS = [
  {
    slug: "kos",
    name: "KOS",
    description: "Raffles for people who show up.",
    xHandle: "kos_sample",
    // The one server ./discord.cjs says the test user is in.
    guildId: "200000000000000001",
  },
  {
    slug: "paper-owls",
    name: "Paper Owls",
    description: "A sample community the test user has not joined.",
    xHandle: null,
    guildId: "200000000000000002",
  },
];

async function main() {
  const { hostname } = new URL(process.env.DATABASE_URL ?? "");
  if (hostname !== "127.0.0.1" && hostname !== "localhost")
    throw new Error("Sample data only goes into a database on this computer.");
  if ((await prisma.user.count()) || (await prisma.organization.count()))
    throw new Error("Sample data only goes into an empty database.");

  const ownerId = process.env.KOS_E2E_USER_ID;
  if (!ownerId) throw new Error("KOS_E2E_USER_ID is required.");
  await prisma.user.createMany({
    data: [
      {
        id: ownerId,
        username: "visual-test",
        globalName: "Visual Test",
        accessToken: "sample",
        tokenExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
      { id: "100000000000000002", username: "someone-else" },
    ],
  });

  for (const { slug, name, description, xHandle, guildId } of TEAMS) {
    const teamOwner = slug === "kos" ? ownerId : "100000000000000002";
    const org = await createOrganizationWithDefaults({
      slug,
      name,
      ownerId: teamOwner,
    });
    await prisma.organization.update({
      where: { id: org.id },
      data: { description, xHandle },
    });
    await prisma.guild.create({ data: { id: guildId, name } });
    await prisma.guildConnection.create({
      data: { organizationId: org.id, guildId, connectedById: teamOwner },
    });
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
