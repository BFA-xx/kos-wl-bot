"use client";

import useSWR from "swr";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Empty, Said } from "@/components/ui";
import { useCan, useOrg } from "@/lib/org-context";
import { PERMISSIONS } from "@/lib/permissions";
import { Loading } from "@/components/live/Handoff";
import { WorkButton } from "@/components/live/WorkButton";
import { IconClose } from "@/components/icons";
import { Rolling } from "@/components/live/Rolling";
import { ManyPicker, ServerField } from "@/components/team/BuilderFields";

const fetcher = (url: string) => fetch(url).then((r) => r.json());
const MAX_ROLE_WEIGHT = 50;

interface GuildRow {
  guildId: string;
  name: string;
}

interface RoleRow {
  id: string;
  name: string;
}

interface WeightRow {
  guildId: string;
  roleId: string;
  roleName: string;
  multiplier: number;
}

export function RoleWeightsManager() {
  const { slug } = useOrg();
  const canEdit = useCan(PERMISSIONS.SETTINGS_EDIT);
  const { data: guilds } = useSWR<{ connected: GuildRow[] }>(
    `/api/${slug}/guilds`,
    fetcher,
  );
  const { data: weightsData, mutate } = useSWR<{ weights: WeightRow[] }>(
    `/api/${slug}/role-weights`,
    fetcher,
  );
  const [guildId, setGuildId] = useState("");
  const [local, setLocal] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [failed, setFailed] = useState<boolean | undefined>();
  // A role dragged down to 1× stays in the list until it is saved.
  const [listed, setListed] = useState<string[]>([]);

  const connected = guilds?.connected ?? [];
  const selectedGuild =
    connected.find((g) => g.guildId === guildId) ?? connected[0] ?? null;
  const effectiveGuildId = guildId || selectedGuild?.guildId || "";
  const { data: meta } = useSWR<{ roles: RoleRow[]; hasBotToken: boolean }>(
    effectiveGuildId ? `/api/${slug}/guilds/${effectiveGuildId}/meta` : null,
    fetcher,
  );
  const weights = weightsData?.weights ?? [];
  const storedForGuild = useMemo(
    () =>
      new Map(
        weights
          .filter((w) => w.guildId === effectiveGuildId)
          .map((w) => [w.roleId, w.multiplier]),
      ),
    [weights, effectiveGuildId],
  );

  useEffect(() => {
    if (!guildId && connected[0]) setGuildId(connected[0].guildId);
  }, [connected, guildId]);

  useEffect(() => {
    if (!effectiveGuildId || !meta?.roles) return;
    setLocal(
      Object.fromEntries(
        meta.roles.map((role) => [role.id, storedForGuild.get(role.id) ?? 1]),
      ),
    );
    setListed(
      meta.roles
        .filter((role) => (storedForGuild.get(role.id) ?? 1) > 1)
        .map((role) => role.id),
    );
  }, [effectiveGuildId, meta?.roles, storedForGuild]);

  async function save() {
    if (!effectiveGuildId || !meta?.roles) return;
    setBusy(true);
    setMsg(null);
    const currentGuildWeights: WeightRow[] = meta.roles
      .map((role) => ({
        guildId: effectiveGuildId,
        roleId: role.id,
        roleName: role.name,
        multiplier: Math.max(
          1,
          Math.min(MAX_ROLE_WEIGHT, Math.round(local[role.id] ?? 1)),
        ),
      }))
      .filter((w) => w.multiplier > 1);
    const otherGuildWeights = weights.filter(
      (w) => w.guildId !== effectiveGuildId,
    );
    const res = await fetch(`/api/${slug}/role-weights`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        weights: [...otherGuildWeights, ...currentGuildWeights],
      }),
    });
    const body = await res.json().catch(() => ({}));
    setFailed(!res.ok);
    setBusy(false);
    if (res.ok) {
      setMsg("Saved.");
      await mutate();
    } else {
      setMsg(body.error ?? "Couldn’t save the weights.");
    }
  }

  if (!guilds) return <Loading label="Loading role weights" rows={3} />;
  if (connected.length === 0)
    return <Empty>Connect a Discord server first, under Servers.</Empty>;

  const roles = meta?.roles ?? [];
  const rows = listed.flatMap(
    (id) => roles.find((role) => role.id === id) ?? [],
  );
  const setWeight = (id: string, value: number) =>
    setLocal((now) => ({ ...now, [id]: value }));

  return (
    <div className="max-w-3xl space-y-6">
      <ServerField
        servers={connected}
        value={effectiveGuildId}
        onChange={setGuildId}
      />
      {!meta ? (
        <Loading label="Loading the server’s roles" rows={3} />
      ) : !meta.hasBotToken || !meta.roles ? (
        <Empty>
          We can’t read this server’s roles right now, so weights can’t be
          changed here.
        </Empty>
      ) : (
        <>
          {rows.length > 0 ? (
            <ul className="divide-y divide-kos-border border-y border-kos-border">
              {rows.map((role) => {
                const value = local[role.id] ?? 1;
                return (
                  <li
                    key={role.id}
                    className="grid grid-cols-[1fr_auto_2.75rem] items-center gap-x-4 py-2.5 sm:grid-cols-[13rem_1fr_4.5rem_2.75rem]"
                  >
                    <span className="truncate font-semibold">{role.name}</span>
                    <input
                      type="range"
                      min={1}
                      max={MAX_ROLE_WEIGHT}
                      step={1}
                      value={value}
                      disabled={!canEdit}
                      aria-label={`Weight of ${role.name}`}
                      aria-valuetext={`${value} times`}
                      onChange={(e) =>
                        setWeight(role.id, Number(e.target.value))
                      }
                      className="kos-range order-last col-span-3 sm:order-none sm:col-span-1"
                      style={
                        {
                          "--share": `${((value - 1) / (MAX_ROLE_WEIGHT - 1)) * 100}%`,
                        } as CSSProperties
                      }
                    />
                    <span className="text-right text-2xl font-semibold tabular-nums tracking-[-0.03em]">
                      <Rolling value={value} />×
                    </span>
                    {canEdit ? (
                      <button
                        type="button"
                        aria-label={`Remove the weight of ${role.name}`}
                        className="kos-focus flex h-11 w-11 items-center justify-center rounded-xl text-kos-muted hover:bg-white/10 hover:text-kos-fg"
                        onClick={() => {
                          setWeight(role.id, 1);
                          setListed((ids) =>
                            ids.filter((id) => id !== role.id),
                          );
                        }}
                      >
                        <IconClose width={16} height={16} />
                      </button>
                    ) : (
                      <span />
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <Empty>
              No role has better odds yet. Everyone counts the same.
            </Empty>
          )}
          {canEdit ? (
            <ManyPicker
              label="Give a role better odds"
              add="Add a role"
              mark="@"
              options={roles.filter((role) => !listed.includes(role.id))}
              selected={[]}
              max={roles.length + 1}
              onChange={([id]) => {
                if (!id) return;
                setListed((ids) => [...ids, id]);
                setWeight(id, 2);
              }}
            />
          ) : null}
        </>
      )}

      {canEdit ? (
        <div className="flex flex-wrap items-center gap-3">
          <WorkButton
            busy={busy}
            failed={failed}
            busyLabel="Saving…"
            onClick={save}
            disabled={!meta?.roles}
            className="kos-btn-primary min-h-11"
          >
            Save
          </WorkButton>
          {msg ? <Said bad={failed}>{msg}</Said> : null}
        </div>
      ) : (
        <p>
          <Said>Only teammates who may edit settings can change this.</Said>
        </p>
      )}
    </div>
  );
}
