import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Landing } from "@/components/landing/Landing";
import { getSessionUser } from "@/lib/auth";
import { getUserOrgs } from "@/lib/access";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "KOS Raffles",
  description:
    "Whitelist raffles for communities on Discord, Telegram and the web.",
};

/**
 * Root router. Visitors get the home page. Org managers land on their org
 * dashboard; everyone else lands on their personal KOS profile (community
 * members are first-class — they can enter raffles, manage wallets and browse
 * communities from /me). Creating an org stays one click away via
 * /me/communities → "Create your own".
 */
export default async function Home() {
  const user = await getSessionUser();
  if (!user) return <Landing />;

  const orgs = await getUserOrgs(user.id);
  if (orgs.length === 0) redirect("/me");
  redirect(`/${orgs[0].slug}/dashboard`);
}
