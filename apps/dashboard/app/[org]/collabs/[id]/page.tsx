import { Suspense } from "react";
import { CollabDetail } from "@/components/CollabDetail";
import { Loading } from "@/components/live/Handoff";

export default function CollaborationDetailPage() {
  return (
    <Suspense fallback={<Loading label="Loading collaboration" />}>
      <CollabDetail />
    </Suspense>
  );
}
