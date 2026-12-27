import { prisma } from "@/lib/db";
import { slugify } from "@/lib/slug";
import { BUILTIN_ROLES, OWNER_ROLE } from "@/lib/permissions";
import type { Organization } from "@prisma/client";

/** Slugs that can't be used as an org handle (they're real routes). */
export const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "login",
  "logout",
  "onboarding",
  "invite",
  "select",
  "settings",
  "app",
  "s",
  "_next",
  "favicon.ico",
  "public",
  "static",
  "new",
  "me",
  "c",
  "hub",
  "about",
  "uploads",
  "privacy",
  "connect",
  "auth",
  "integrations",
  "internal",
  "invites",
  "orgs",
]);

export { slugify };

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9][a-z0-9-]{1,31}$/.test(slug) && !RESERVED_SLUGS.has(slug);
}

/** True if the slug is available (not reserved, not taken). */
export async function slugAvailable(slug: string): Promise<boolean> {
  if (!isValidSlug(slug)) return false;
  const existing = await prisma.organization.findUnique({ where: { slug } });
  return !existing;
}

/**
 * A free web address made from a name: "prx", or "prx-2" when that is taken.
 * Null when nothing usable can be made, like a name written only in emoji.
 */
export async function freeSlug(name: string): Promise<string | null> {
  const base = slugify(name);
  const options = [
    base,
    ...[2, 3, 4, 5, 6, 7, 8, 9].map(
      (n) => `${base.slice(0, 30).replace(/-+$/u, "")}-${n}`,
    ),
  ].filter(isValidSlug);
  if (options.length === 0) return null;
  const used = new Set(
    (
      await prisma.organization.findMany({
        where: { slug: { in: options } },
        select: { slug: true },
      })
    ).map((org) => org.slug),
  );
  return options.find((slug) => !used.has(slug)) ?? null;
}

/**
 * Create an organization with the full default set: the 5 built-in roles, the
 * owner as an ACTIVE Owner member, and a FREE/ACTIVE subscription. Atomic.
 */
export async function createOrganizationWithDefaults(input: {
  slug: string;
  name: string;
  ownerId: string;
  logoUrl?: string | null;
}): Promise<Organization> {
  return prisma.$transaction(async (tx) => {
    const org = await tx.organization.create({
      data: {
        slug: input.slug,
        name: input.name,
        logoUrl: input.logoUrl ?? null,
        ownerId: input.ownerId,
      },
    });

    await tx.organizationRole.createMany({
      data: BUILTIN_ROLES.map((r) => ({
        organizationId: org.id,
        name: r.name,
        permissions: r.permissions,
        isSystem: true,
      })),
    });

    const ownerRole = await tx.organizationRole.findFirstOrThrow({
      where: { organizationId: org.id, name: OWNER_ROLE },
    });

    await tx.organizationMember.create({
      data: {
        organizationId: org.id,
        userId: input.ownerId,
        roleId: ownerRole.id,
        status: "ACTIVE",
      },
    });

    await tx.subscription.create({
      data: { organizationId: org.id, plan: "FREE", status: "ACTIVE" },
    });

    return org;
  });
}
