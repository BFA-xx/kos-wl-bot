import { redirect } from "next/navigation";
import { EarnTasks } from "@/components/member/EarnTasks";
import { RafflesWithSteps } from "@/components/member/RafflesWithSteps";
import { PageTitle } from "@/components/ui";
import { parsePublicRaffleId } from "@/lib/raffle-share";

export default function MeTasksPage({
  searchParams,
}: {
  searchParams: { raffle?: string | string[] };
}) {
  // A raffle's own steps are on its page.
  const id =
    typeof searchParams.raffle === "string"
      ? parsePublicRaffleId(searchParams.raffle)
      : null;
  if (id) redirect(`/me/raffles/${id}`);
  return (
    <>
      <PageTitle title="Tasks" subtitle="Small things to do for points." />
      <div className="grid gap-x-14 gap-y-12 xl:grid-cols-[1.35fr_1fr]">
        <EarnTasks />
        <RafflesWithSteps />
      </div>
    </>
  );
}
