"use client";

import useSWR from "swr";
import { useState } from "react";
import { useOrg, useCan } from "@/lib/org-context";
import { PERMISSIONS } from "@/lib/permissions";
import { TEAM_ROLES } from "@/lib/team-roles";
import { Face } from "@/components/Face";
import { IconPlus } from "@/components/icons";
import { Empty, PageTitle, Said, SectionTitle } from "@/components/ui";
import { CopyText } from "@/components/live/CopyText";
import { confirmHold } from "@/components/live/HoldDialog";
import { Loading } from "@/components/live/Handoff";
import { Reveal } from "@/components/live/Reveal";
import { RowMenu } from "@/components/live/RowMenu";
import { WorkButton } from "@/components/live/WorkButton";
import { Field } from "@/components/team/BuilderFields";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

interface Member {
  userId: string;
  name: string;
  avatarUrl: string | null;
  roleId: string;
  roleName: string;
  status: string;
  isOwner: boolean;
}
interface Role {
  id: string;
  name: string;
  isSystem: boolean;
  permissions: string[];
}
interface TeamData {
  ownerId: string;
  members: Member[];
  roles: Role[];
  invites: { id: string; token: string; roleName: string; expiresAt: string }[];
  error?: string;
}

export function TeamManager() {
  const { slug } = useOrg();
  const canManage = useCan(PERMISSIONS.MEMBER_MANAGE);
  const isOwner = useOrg().isOwner;
  const { data, mutate } = useSWR<TeamData>(`/api/${slug}/team`, fetcher);
  const [discordId, setDiscordId] = useState("");
  const [roleId, setRoleId] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [failed, setFailed] = useState<boolean | undefined>();
  const [inviteUrl, setInviteUrl] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [busy, setBusy] = useState<"add" | "link" | null>(null);

  const roles = (data?.roles ?? []).filter((r) => r.name !== "Owner");
  const effectiveRole = roleId || roles[0]?.id || "";

  async function addMember() {
    setBusy("add");
    setMsg(null);
    const res = await fetch(`/api/${slug}/members`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        discordUserId: discordId.trim(),
        roleId: effectiveRole,
      }),
    });
    const body = await res.json().catch(() => ({}));
    setFailed(!res.ok);
    setBusy(null);
    if (res.ok) {
      setDiscordId("");
      setMsg("They’re on the team.");
      mutate();
    } else {
      setMsg(body.error ?? "Couldn’t add them.");
    }
  }

  async function createInvite() {
    setBusy("link");
    setMsg(null);
    const res = await fetch(`/api/${slug}/invites`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ roleId: effectiveRole }),
    });
    const body = await res.json().catch(() => ({}));
    setFailed(!res.ok);
    setBusy(null);
    if (res.ok) {
      setInviteUrl(body.url);
      try {
        await navigator.clipboard.writeText(body.url);
        setMsg("The link is copied. Send it to them.");
      } catch {
        setMsg("The link is ready.");
      }
      mutate();
    } else {
      setMsg(body.error ?? "Couldn’t make a link.");
    }
  }

  async function changeRole(userId: string, newRoleId: string) {
    await fetch(`/api/${slug}/members/${userId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ roleId: newRoleId }),
    });
    mutate();
  }

  async function removeMember(userId: string, name: string) {
    const yes = await confirmHold({
      title: `Remove ${name}?`,
      body: "They lose the team pages straight away.",
      action: "remove",
    });
    if (!yes) return;
    await fetch(`/api/${slug}/members/${userId}`, { method: "DELETE" });
    mutate();
  }

  async function revokeInvite(id: string) {
    const yes = await confirmHold({
      title: "Cancel this invite link?",
      body: "It stops working for anyone who hasn’t used it yet.",
      action: "cancel it",
      keep: "Keep it",
    });
    if (!yes) return;
    await fetch(`/api/${slug}/invites/${id}`, { method: "DELETE" });
    mutate();
  }

  async function transfer(userId: string, name: string) {
    const yes = await confirmHold({
      title: `Make ${name} the owner?`,
      body: "You become an Admin, and only the new owner can give it back.",
      action: "hand over",
    });
    if (!yes) return;
    const res = await fetch(`/api/${slug}/transfer-owner`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    if (res.ok) mutate();
    else {
      const b = await res.json().catch(() => ({}));
      setFailed(true);
      setMsg(b.error ?? "That didn’t work. Try again.");
    }
  }

  if (data?.error)
    return (
      <>
        <PageTitle title="Team" />
        <Empty>You can’t see the team.</Empty>
      </>
    );

  const roleName = roles.find((role) => role.id === effectiveRole)?.name ?? "";
  return (
    <>
      <PageTitle
        title="Team"
        subtitle="The people who run this with you, and what each of them can do."
        action={
          canManage && data ? (
            <button
              type="button"
              data-magnetic
              aria-expanded={inviting}
              onClick={() => setInviting(!inviting)}
              className={`kos-focus min-h-11 ${inviting ? "kos-btn" : "kos-btn-primary"}`}
            >
              {inviting ? (
                "Close"
              ) : (
                <>
                  <IconPlus strokeWidth={2.25} /> Invite someone
                </>
              )}
            </button>
          ) : null
        }
      />

      {canManage && data ? (
        <Reveal open={inviting}>
          <div className="mb-10 max-w-3xl space-y-6 border-t border-kos-border pt-6">
            <Field
              label="What will they do?"
              hint={TEAM_ROLES[roleName]}
              className="max-w-md"
            >
              {(id) => (
                <select
                  id={id}
                  className="kos-input min-h-11"
                  value={effectiveRole}
                  onChange={(e) => setRoleId(e.target.value)}
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
              <div>
                <p className="mb-1.5 text-[15px] font-semibold">Send a link</p>
                <WorkButton
                  busy={busy === "link"}
                  failed={failed}
                  busyLabel="Making it…"
                  className="kos-btn-primary min-h-11 w-full"
                  onClick={createInvite}
                >
                  Make an invite link
                </WorkButton>
                {inviteUrl ? (
                  <CopyText
                    text={inviteUrl}
                    label="Copy the invite link"
                    className="mt-1 min-h-11 max-w-full text-[15px] underline underline-offset-4"
                  >
                    <span className="block truncate">{inviteUrl}</span>
                  </CopyText>
                ) : null}
              </div>
              <Field label="Or add them by Discord ID">
                {(id) => (
                  <div className="flex gap-2">
                    <input
                      id={id}
                      inputMode="numeric"
                      className="kos-input min-h-11"
                      placeholder="400000000000000000"
                      value={discordId}
                      onChange={(e) => setDiscordId(e.target.value)}
                    />
                    <WorkButton
                      busy={busy === "add"}
                      failed={failed}
                      busyLabel="Adding…"
                      className="kos-btn min-h-11 shrink-0"
                      onClick={addMember}
                      disabled={!discordId.trim()}
                    >
                      Add
                    </WorkButton>
                  </div>
                )}
              </Field>
            </div>
          </div>
        </Reveal>
      ) : null}
      {msg ? (
        <p className="mb-6">
          <Said bad={failed}>{msg}</Said>
        </p>
      ) : null}

      {!data ? (
        <Loading label="Loading the team" />
      ) : (
        <ul className="divide-y divide-kos-border border-t border-kos-border">
          {data.members.map((m) => (
            <li key={m.userId} className="flex items-center gap-4 py-3.5">
              <Face
                name={m.name}
                src={m.avatarUrl}
                className="h-12 w-12 sm:h-14 sm:w-14"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-lg font-semibold leading-tight tracking-[-0.02em]">
                  {m.name}
                </span>
                {canManage && !m.isOwner ? null : (
                  <span className="block text-sm text-kos-muted">
                    {m.isOwner ? "Owner" : m.roleName}
                  </span>
                )}
                <span className="mt-0.5 hidden max-w-xl text-sm text-kos-muted lg:block">
                  {TEAM_ROLES[m.isOwner ? "Owner" : m.roleName]}
                </span>
              </span>
              {canManage && !m.isOwner ? (
                <select
                  aria-label={`Role of ${m.name}`}
                  className="kos-input min-h-11 !w-[7.75rem] shrink-0 max-sm:!pl-3 sm:!w-44"
                  value={m.roleId}
                  onChange={(e) => changeRole(m.userId, e.target.value)}
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              ) : null}
              <RowMenu
                label={`Actions for ${m.name}`}
                items={[
                  {
                    label: "Copy the Discord ID",
                    onSelect: () =>
                      void navigator.clipboard.writeText(m.userId),
                  },
                  isOwner &&
                    !m.isOwner && {
                      label: "Make owner",
                      onSelect: () => void transfer(m.userId, m.name),
                    },
                  canManage &&
                    !m.isOwner && {
                      label: "Remove from the team",
                      danger: true,
                      onSelect: () => void removeMember(m.userId, m.name),
                    },
                ]}
              />
            </li>
          ))}
        </ul>
      )}

      {data?.invites && data.invites.length > 0 ? (
        <section className="mt-12">
          <SectionTitle>Links nobody has used yet</SectionTitle>
          <ul className="divide-y divide-kos-border border-t border-kos-border">
            {data.invites.map((i) => (
              <li
                key={i.id}
                className="flex min-h-14 items-center gap-4 py-2 text-[15px]"
              >
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{i.roleName}</span>
                  <span className="block text-sm text-kos-muted">
                    Works until{" "}
                    {new Date(i.expiresAt).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "long",
                    })}
                  </span>
                </span>
                {canManage ? (
                  <button
                    type="button"
                    className="kos-btn min-h-11"
                    onClick={() => revokeInvite(i.id)}
                  >
                    Cancel link
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
