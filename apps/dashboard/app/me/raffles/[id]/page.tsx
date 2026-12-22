import { notFound } from "next/navigation";
import { RaffleScreen } from "@/components/member/RaffleScreen";
import { parsePublicRaffleId } from "@/lib/raffle-share";

export default function MeRafflePage({ params }: { params: { id: string } }) {
  const id = parsePublicRaffleId(params.id);
  if (!id) notFound();
  return <RaffleScreen id={id} />;
}
