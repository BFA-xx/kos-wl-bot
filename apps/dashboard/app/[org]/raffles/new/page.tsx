import { Suspense } from "react";
import { RaffleBuilder } from "@/components/team/RaffleBuilder";

export default function NewRafflePage() {
  return (
    <Suspense fallback={null}>
      <RaffleBuilder />
    </Suspense>
  );
}
