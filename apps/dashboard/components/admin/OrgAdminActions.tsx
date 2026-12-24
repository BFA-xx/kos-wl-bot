"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { confirmHold } from "@/components/live/HoldDialog";
import { RowMenu } from "@/components/live/RowMenu";

export function OrgAdminActions({
  id,
  name,
  suspended,
}: {
  id: string;
  name: string;
  suspended: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function toggle() {
    setBusy(true);
    await fetch(`/api/admin/orgs/${id}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ action: suspended ? "resume" : "suspend" }),
    });
    setBusy(false);
    router.refresh();
  }

  async function kick() {
    const yes = await confirmHold({
      title: `Delete “${name}”?`,
      body: "This removes their Mazli space, members and roles. Their Discord server and raffles are not deleted.",
      action: "delete",
    });
    if (!yes) return;
    setBusy(true);
    await fetch(`/api/admin/orgs/${id}`, { method: "DELETE" });
    setBusy(false);
    router.refresh();
  }

  return (
    <RowMenu
      label={`Actions for ${name}`}
      items={[
        {
          label: suspended ? "Switch back on" : "Pause",
          disabled: busy,
          onSelect: () => void toggle(),
        },
        {
          label: "Delete",
          danger: true,
          disabled: busy,
          onSelect: () => void kick(),
        },
      ]}
    />
  );
}
