import { prisma } from "@/lib/db";
import { guardAdmin } from "@/lib/admin-guard";
import { AmountBars } from "@/components/admin/AmountBars";
import { Figures, PageTitle, SectionTitle } from "@/components/ui";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Placeholder pricing until real billing lands.
const PRICE: Record<string, number> = { FREE: 0, PRO: 49, SCALE: 199 };

export default async function AdminRevenuePage() {
  await guardAdmin();

  const grouped = await prisma.subscription.groupBy({
    by: ["plan", "status"],
    _count: true,
  });

  const byPlan: Record<string, number> = { FREE: 0, PRO: 0, SCALE: 0 };
  let mrr = 0;
  for (const g of grouped) {
    byPlan[g.plan] = (byPlan[g.plan] ?? 0) + g._count;
    if (g.status === "ACTIVE") mrr += (PRICE[g.plan] ?? 0) * g._count;
  }

  return (
    <>
      <PageTitle
        title="Revenue"
        subtitle="A guess, not money received. Nobody is charged yet, and these prices are placeholders."
      />

      <Figures
        items={[
          {
            label: "If they paid, a month",
            value: `$${mrr.toLocaleString("en-US")}`,
          },
          { label: "Free", value: byPlan.FREE },
          { label: "Pro", value: byPlan.PRO },
          { label: "Scale", value: byPlan.SCALE },
        ]}
      />

      <section className="max-w-3xl">
        <SectionTitle>Communities on each plan</SectionTitle>
        <AmountBars
          rows={Object.entries(PRICE).map(([plan, price]) => ({
            name: plan.charAt(0) + plan.slice(1).toLowerCase(),
            about: price === 0 ? "No charge" : `$${price} a month`,
            value: byPlan[plan] ?? 0,
          }))}
        />
      </section>
    </>
  );
}
