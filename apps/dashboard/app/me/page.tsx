import { redirect } from "next/navigation";
import { MemberHome } from "@/components/member/MemberHome";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function MeHomePage({
  searchParams,
}: {
  searchParams: { x?: string | string[] };
}) {
  // Linking X used to end here. Its result is shown on the profile page.
  if (typeof searchParams.x === "string")
    redirect(`/me/profile?x=${encodeURIComponent(searchParams.x)}`);

  const user = await getSessionUser();
  if (!user) redirect("/login?next=/me");
  const telegram = await prisma.connectedAccount.findUnique({
    where: { userId_provider: { userId: user.id, provider: "TELEGRAM" } },
    select: { id: true },
  });
  return <MemberHome telegramLinked={Boolean(telegram)} />;
}
