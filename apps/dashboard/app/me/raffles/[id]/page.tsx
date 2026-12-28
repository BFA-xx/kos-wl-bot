import { notFound } from "next/navigation";
import { RaffleScreen } from "@/components/member/RaffleScreen";
import { parsePublicRaffleId } from "@/lib/raffle-share";

export default function MeRafflePage({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams: { connect?: string | string[] };
}) {
  const id = parsePublicRaffleId(params.id);
  if (!id) notFound();
  // The bots send people here to connect X, also when X has dropped an account
  // that still looks connected to us.
  return <RaffleScreen id={id} connectX={searchParams.connect === "x"} />;
}
