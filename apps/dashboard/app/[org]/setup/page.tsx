import { redirect } from "next/navigation";

/** Carry on with a community's setup, from links that only know the team. */
export default function SetupPage({ params }: { params: { org: string } }) {
  redirect(`/onboarding?org=${encodeURIComponent(params.org)}`);
}
