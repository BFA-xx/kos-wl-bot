import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { AccessError, requireOrgAccess } from "@/lib/access";
import { PageTitle } from "@/components/ui";
import { statusWord } from "@/lib/format";
import { IconCheck } from "@/components/icons";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PLANS = [
  {
    name: "Free",
    price: "$0",
    features: ["Unlimited raffles", "1 connected server", "Proof files for every draw", "Wallet collection"],
  },
  {
    name: "Pro",
    price: "Coming soon",
    features: ["Multiple servers", "Campaigns and quests", "Priority support", "Custom branding"],
  },
  {
    name: "Scale",
    price: "Coming soon",
    features: ["Unlimited servers", "API access", "SSO and audit exports", "Dedicated support"],
  },
];

export default async function BillingPage({ params }: { params: { org: string } }) {
  let org;
  try {
    ({ org } = await requireOrgAccess(params.org));
  } catch (err) {
    if (err instanceof AccessError) redirect("/");
    throw err;
  }
  const sub = await prisma.subscription.findUnique({ where: { organizationId: org.id } });

  const plan = statusWord(sub?.plan ?? "FREE");
  const isYours = (name: string) => name === plan;
  return (
    <>
      <PageTitle
        title={`You’re on ${plan}`}
        subtitle={
          sub && sub.status !== "ACTIVE"
            ? `Your plan is ${statusWord(sub.status).toLowerCase()}.`
            : "Paid plans are on the way. Nothing you use today will cost you anything."
        }
      />
      <div className="grid border-t border-kos-border md:grid-cols-3">
        {PLANS.map((p) => (
          <section
            key={p.name}
            className="border-b border-kos-border py-7 md:border-b-0 md:border-l md:px-7 md:first:border-l-0 md:first:pl-0"
          >
            <h2
              className={`text-4xl font-semibold leading-none tracking-[-0.05em] ${isYours(p.name) ? "text-kos-primary" : ""}`}
            >
              {p.name}
            </h2>
            <p className="mt-2 text-[15px] text-kos-muted">
              {isYours(p.name) ? "Your plan" : p.price}
            </p>
            <ul className="mt-6 space-y-2.5 text-[15px]">
              {p.features.map((f) => (
                <li key={f} className="flex items-center gap-2.5">
                  <IconCheck
                    width={17}
                    height={17}
                    strokeWidth={2.5}
                    className="shrink-0 text-kos-muted"
                  />
                  {f}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
