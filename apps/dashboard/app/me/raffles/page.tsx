import { redirect } from "next/navigation";
import { RaffleList } from "@/components/member/RaffleList";
import { parsePublicRaffleId } from "@/lib/raffle-share";

export default function MeRafflesPage({
  searchParams,
}: {
  searchParams: { raffle?: string | string[] };
}) {
  // Older links, including those the bots have already sent, use ?raffle=N.
  const id =
    typeof searchParams.raffle === "string"
      ? parsePublicRaffleId(searchParams.raffle)
      : null;
  if (id) redirect(`/me/raffles/${id}`);
  return <RaffleList />;
}
