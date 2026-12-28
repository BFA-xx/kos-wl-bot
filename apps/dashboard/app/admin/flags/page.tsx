import { prisma } from "@/lib/db";
import { withKnownFlags } from "@/lib/admin-flags";
import { guardAdmin } from "@/lib/admin-guard";
import { PageTitle } from "@/components/ui";
import { FlagsManager } from "@/components/admin/FlagsManager";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminFlagsPage() {
  await guardAdmin();
  const flags = await prisma.featureFlag.findMany({ orderBy: { key: "asc" } });

  return (
    <>
      <PageTitle title="Feature flags" subtitle="Switch parts of Mazli on or off for everyone." />
        <FlagsManager
          initial={withKnownFlags(
            flags.map(({ key, enabled, description }) => ({
              key,
              enabled,
              description,
            })),
          )}
        />
    </>
  );
}
