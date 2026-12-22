"use client";

import { useState } from "react";
import useSWR from "swr";
import { Loading } from "@/components/live/Handoff";
import { WorkButton } from "@/components/live/WorkButton";
import { fetchJson } from "@/components/member/useMemberRaffles";
import { Field, ManyPicker } from "@/components/team/BuilderFields";
import { copyText } from "@/lib/copy-text";
import { TEAM_ROLES } from "@/lib/team-roles";
import type { ServerInside } from "./ChannelStep";
import { NO_LUCK, send, StepHead } from "./SetupParts";

/** Step 4: who else runs raffles. Everything here can be left as it is. */
export function TeamStep({
  slug,
  api,
  inside,
  onDone,
}: {
  slug: string;
  /** Null for a community without a Discord server. */
  api: string | null;
  inside: ServerInside | undefined;
  onDone: (roles: number) => void;
}) {
  const [picked, setPicked] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const known = inside && !inside.error ? inside : null;
  const roles = picked ?? known?.managerRoleIds ?? [];

  async function save() {
    if (!api || !known) return onDone(0);
    setBusy(true);
    setError(null);
    const { ok, body } = await send(api, "PATCH", { managerRoleIds: roles });
    setBusy(false);
    if (ok) onDone(roles.length);
    else setError(body.error ?? NO_LUCK);
  }

  return (
    <>
      <StepHead
        step={4}
        title="Who helps you?"
        about="Skip this if you run it alone. You can change it later."
      />
      <div className="mt-8 max-w-xl space-y-8">
        {!api ? null : !inside ? (
          <Loading label="Loading your roles" rows={2} />
        ) : known ? (
          <ManyPicker
            label="Roles that can run raffles in Discord"
            hint="Server admins always can."
            add="Add a role"
            mark="@"
            max={25}
            options={known.roles}
            selected={roles}
            onChange={setPicked}
          />
        ) : null}
        <InviteLink slug={slug} />
        {error ? (
          <p role="alert" className="text-[15px] text-kos-bad">
            {error}
          </p>
        ) : null}
        <WorkButton
          data-magnetic
          busy={busy}
          busyLabel="Saving…"
          onClick={() => void save()}
          disabled={Boolean(api) && !inside}
          className="kos-btn-primary min-h-14 px-7 text-lg max-sm:w-full"
        >
          Finish
        </WorkButton>
      </div>
    </>
  );
}

function InviteLink({ slug }: { slug: string }) {
  const { data } = useSWR<{ roles?: { id: string; name: string }[] }>(
    `/api/${slug}/team`,
    fetchJson,
  );
  const roles = (data?.roles ?? []).filter((role) => role.name !== "Owner");
  const [chosen, setChosen] = useState("");
  const role =
    roles.find((item) => item.id === chosen) ??
    roles.find((item) => item.name === "Moderator") ??
    roles[0];
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<boolean | undefined>();
  const [said, setSaid] = useState<string | null>(null);

  async function invite() {
    if (!role) return;
    setBusy(true);
    setSaid(null);
    const { ok, body } = await send(`/api/${slug}/invites`, "POST", {
      roleId: role.id,
    });
    const copied = ok && (await copyText(body.url));
    setFailed(!ok);
    setBusy(false);
    setSaid(
      !ok
        ? (body.error ?? NO_LUCK)
        : copied
          ? "Copied. Send it to one teammate; it works once, for 7 days."
          : body.url,
    );
  }

  return (
    <div>
      <p className="text-[15px] font-semibold">
        Invite a teammate to this site
      </p>
      <div className="mt-2 flex flex-wrap items-end gap-3">
        <Field label="They can" className="flex-1 basis-56">
          {(id) => (
            <select
              id={id}
              className="kos-input min-h-12"
              value={role?.id ?? ""}
              disabled={!data}
              onChange={(event) => setChosen(event.target.value)}
            >
              {roles.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <WorkButton
          busy={busy}
          failed={failed}
          busyLabel="Copying…"
          disabled={!role}
          onClick={() => void invite()}
          className="kos-btn min-h-12 max-sm:w-full"
        >
          Copy an invite link
        </WorkButton>
      </div>
      <p
        role="status"
        className={`mt-2 break-words text-sm ${failed ? "text-kos-bad" : "text-kos-muted"}`}
      >
        {said ?? (role ? TEAM_ROLES[role.name] : "")}
      </p>
    </div>
  );
}
