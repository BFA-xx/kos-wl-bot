"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import useSWR from "swr";
import {
  Empty,
  Figures,
  Said,
  SectionTitle,
  Segmented,
  StatusBadge,
} from "@/components/ui";
import { IconPlus } from "@/components/icons";
import { useCan, useOrg } from "@/lib/org-context";
import { PERMISSIONS } from "@/lib/permissions";
import { colorToHex, VERIFICATION_DEFAULTS } from "@/lib/verification";
import { confirmHold } from "@/components/live/HoldDialog";
import { Loading } from "@/components/live/Handoff";
import { MazliMark } from "@/components/MazliLogo";
import { ago, plural } from "@/lib/format";
import { CopyText } from "@/components/live/CopyText";
import { Reveal } from "@/components/live/Reveal";
import { RowMenu, type MenuChoice } from "@/components/live/RowMenu";
import { useMore } from "@/components/live/useMore";
import { WorkButton } from "@/components/live/WorkButton";
import {
  ChannelField,
  Field,
  ManyPicker,
  ServerField,
  Switch,
} from "@/components/team/BuilderFields";

const fetcher = async (url: string) => {
  const response = await fetch(url);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error ?? "Could not load verification settings.");
  }
  return body;
};

interface ConnectedGuild {
  guildId: string;
  name: string;
}

interface DiscordOption {
  id: string;
  name: string;
}

interface GuildMeta {
  channels: DiscordOption[];
  roles: DiscordOption[];
  hasBotToken: boolean;
}

interface VerificationSettings {
  enabled: boolean;
  verificationChannelId: string | null;
  rulesChannelId: string | null;
  logChannelId: string | null;
  unverifiedRoleId: string | null;
  allowedChannelIds: string[];
  defaultRoleIds: string[];
  welcomeTitle: string;
  welcomeDescription: string;
  welcomeColor: number;
  verifyButtonLabel: string;
  verifyButtonEmoji: string | null;
  modalTitle: string;
  modalFieldLabel: string;
  modalPlaceholder: string;
  requireCode: boolean;
  requireRulesAcceptance: boolean;
  preventCodeReuse: boolean;
  successMessage: string;
  failureMessage: string;
  panelMessageId: string | null;
  panelPublishedAt: string | null;
  desiredEnabled: boolean | null;
  accessCleanupRoleIds: string[];
  controlRequestId: string | null;
  controlRequestedAt: string | null;
  controlProcessedAt: string | null;
  controlError: string | null;
  updatedAt: string | null;
}

interface VerificationCodeRow {
  id: string;
  code: string;
  description: string | null;
  roleIds: string[];
  maxUses: number | null;
  uses: number;
  expiresAt: string | null;
  active: boolean;
  oneTimePerMember: boolean;
  createdAt: string;
}

interface VerificationLogRow {
  id: string;
  userId: string;
  code: string | null;
  status: "SUCCESS" | "FAILURE";
  reason: string | null;
  roleIds: string[];
  rulesAcceptedAt: string | null;
  createdAt: string;
}

interface VerificationPayload {
  settings: VerificationSettings;
  codes: VerificationCodeRow[];
  logs: VerificationLogRow[];
  stats: {
    verifiedMembers: number;
    successes: number;
    failures: number;
  };
}

interface SettingsDraft {
  enabled: boolean;
  verificationChannelId: string;
  rulesChannelId: string;
  logChannelId: string;
  unverifiedRoleId: string;
  allowedChannelIds: string[];
  defaultRoleIds: string[];
  welcomeTitle: string;
  welcomeDescription: string;
  welcomeColor: string;
  verifyButtonLabel: string;
  verifyButtonEmoji: string;
  modalTitle: string;
  modalFieldLabel: string;
  modalPlaceholder: string;
  requireCode: boolean;
  requireRulesAcceptance: boolean;
  preventCodeReuse: boolean;
  successMessage: string;
  failureMessage: string;
}

interface CodeDraft {
  code: string;
  description: string;
  roleIds: string[];
  maxUses: string;
  expiresAt: string;
  active: boolean;
  oneTimePerMember: boolean;
}

type Tab = "setup" | "codes" | "activity";

const blankCode: CodeDraft = {
  code: "",
  description: "",
  roleIds: [],
  maxUses: "",
  expiresAt: "",
  active: true,
  oneTimePerMember: true,
};

export function VerificationManager() {
  const { slug } = useOrg();
  const canEdit = useCan(PERMISSIONS.SETTINGS_EDIT);
  const [tab, setTab] = useState<Tab>("setup");
  const [guildId, setGuildId] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setText] = useState<string | null>(null);
  const [failed, setFailed] = useState<boolean | undefined>();
  const [codeOpen, setCodeOpen] = useState(false);
  const [editingCode, setEditingCode] = useState<VerificationCodeRow | null>(
    null,
  );
  const [codeDraft, setCodeDraft] = useState<CodeDraft>(blankCode);
  const [draft, setDraft] = useState<SettingsDraft>(() =>
    settingsToDraft({
      ...VERIFICATION_DEFAULTS,
      updatedAt: null,
    }),
  );

  const { data: guildData, error: guildError } = useSWR<{
    connected: ConnectedGuild[];
  }>(`/api/${slug}/guilds`, fetcher);
  const connected = guildData?.connected ?? [];
  const effectiveGuildId = guildId || connected[0]?.guildId || "";
  const { data: meta } = useSWR<GuildMeta>(
    effectiveGuildId ? `/api/${slug}/guilds/${effectiveGuildId}/meta` : null,
    fetcher,
  );
  const { data, error, mutate, isLoading } = useSWR<VerificationPayload>(
    effectiveGuildId
      ? `/api/${slug}/verification?guildId=${effectiveGuildId}`
      : null,
    fetcher,
    { refreshInterval: 4_000 },
  );

  useEffect(() => {
    if (!guildId && connected[0]) setGuildId(connected[0].guildId);
  }, [connected, guildId]);

  useEffect(() => {
    if (!data?.settings) return;
    setDraft(settingsToDraft(data.settings));
  }, [
    effectiveGuildId,
    data?.settings.updatedAt,
    data?.settings.controlRequestId,
  ]);

  const roleNames = useMemo(
    () => new Map((meta?.roles ?? []).map((role) => [role.id, role.name])),
    [meta?.roles],
  );

  function setMessage(text: string | null, bad = false) {
    setText(text);
    setFailed(text === null ? undefined : bad);
  }

  async function saveSettings(apply: boolean) {
    if (!effectiveGuildId) return;
    setBusy(apply ? "apply" : "save");
    setMessage(null);
    const response = await fetch(`/api/${slug}/verification`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        guildId: effectiveGuildId,
        ...settingsPayload(draft),
        ...(apply
          ? {
              desiredEnabled: draft.enabled,
              syncAccess: true,
              publishPanel: draft.enabled,
            }
          : {}),
      }),
    });
    const body = await response.json().catch(() => ({}));
    setBusy(null);
    if (!response.ok) {
      setMessage(body.error ?? "That didn’t save. Try again.", true);
      return;
    }
    setMessage(
      apply
        ? "Saved. The bot is changing it in Discord now."
        : "Saved as a draft. Discord hasn’t changed.",
    );
    await mutate();
  }

  async function queueAction(action: "sync" | "publish") {
    if (!effectiveGuildId) return;
    setBusy(action);
    setMessage(null);
    const response = await fetch(`/api/${slug}/verification`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        guildId: effectiveGuildId,
        syncAccess: action === "sync",
        publishPanel: action === "publish",
      }),
    });
    const body = await response.json().catch(() => ({}));
    setBusy(null);
    if (!response.ok) {
      setMessage(body.error ?? "That didn’t work. Try again.", true);
      return;
    }
    setMessage(
      action === "sync"
        ? "The bot is going over the channel access now."
        : "The bot is posting the panel now.",
    );
    await mutate();
  }

  function startCreateCode() {
    setEditingCode(null);
    setCodeDraft(blankCode);
    setMessage(null);
    setCodeOpen(true);
  }

  function closeCode() {
    setEditingCode(null);
    setCodeDraft(blankCode);
    setCodeOpen(false);
  }

  function startEditCode(code: VerificationCodeRow) {
    setEditingCode(code);
    setCodeDraft({
      code: code.code,
      description: code.description ?? "",
      roleIds: code.roleIds,
      maxUses: code.maxUses?.toString() ?? "",
      expiresAt: toDateTimeLocal(code.expiresAt),
      active: code.active,
      oneTimePerMember: code.oneTimePerMember,
    });
    setMessage(null);
    setCodeOpen(true);
  }

  async function saveCode(event: React.FormEvent) {
    event.preventDefault();
    if (!effectiveGuildId) return;
    setBusy("code");
    setMessage(null);
    const response = await fetch(
      editingCode
        ? `/api/${slug}/verification/codes/${editingCode.id}`
        : `/api/${slug}/verification/codes`,
      {
        method: editingCode ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          guildId: effectiveGuildId,
          ...codeDraft,
          maxUses: codeDraft.maxUses || null,
          expiresAt: codeDraft.expiresAt
            ? new Date(codeDraft.expiresAt).toISOString()
            : null,
        }),
      },
    );
    const body = await response.json().catch(() => ({}));
    setBusy(null);
    if (!response.ok) {
      setMessage(body.error ?? "Couldn’t save that code.", true);
      return;
    }
    setMessage(
      editingCode ? `${body.code.code} updated.` : `${body.code.code} created.`,
    );
    closeCode();
    await mutate();
  }

  async function deleteCode(code: VerificationCodeRow) {
    const yes = await confirmHold({
      title: `Delete ${code.code}?`,
      body: "Anyone still using it will be turned away. Past uses stay on record.",
      action: "delete",
    });
    if (!yes) return;
    setBusy(`delete:${code.id}`);
    setMessage(null);
    const response = await fetch(`/api/${slug}/verification/codes/${code.id}`, {
      method: "DELETE",
    });
    const body = await response.json().catch(() => ({}));
    setBusy(null);
    if (!response.ok) {
      setMessage(body.error ?? "Couldn’t delete that code.", true);
      return;
    }
    if (editingCode?.id === code.id) closeCode();
    setMessage(`${code.code} deleted.`);
    await mutate();
  }

  if (guildError) return <Empty>{guildError.message}</Empty>;
  if (!guildData) return <Loading label="Loading your servers" rows={3} />;
  if (connected.length === 0)
    return <Empty>Connect a Discord server first, under Servers.</Empty>;

  const settings = data?.settings;
  return (
    <div>
      <div className="mb-6">
        <ServerField
          servers={connected}
          value={effectiveGuildId}
          onChange={(id) => {
            setGuildId(id);
            setMessage(null);
            closeCode();
          }}
        />
      </div>
      <Figures
        className="mb-7"
        items={[
          { label: "Members checked", value: data?.stats.verifiedMembers },
          { label: "Got in", value: data?.stats.successes },
          { label: "Turned away", value: data?.stats.failures },
        ]}
      />
      <div className="mb-8 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Segmented
          value={tab}
          onChange={(next) => {
            setTab(next);
            setMessage(null);
          }}
          options={[
            { key: "setup", label: "Setup" },
            {
              key: "codes",
              label: data?.codes.length
                ? `Codes (${data.codes.length})`
                : "Codes",
            },
            { key: "activity", label: "Activity" },
          ]}
        />
        {settings ? (
          settings.controlRequestId ? (
            <StatusBadge status="PENDING" word="Changing it in Discord…" />
          ) : settings.enabled ? (
            <StatusBadge status="LIVE" word="On" />
          ) : (
            <StatusBadge status="DISABLED" word="Off" />
          )
        ) : null}
      </div>

      {settings?.controlError ? (
        <p role="alert" className="mb-6 max-w-2xl text-[15px] text-kos-hot">
          The last change didn’t reach Discord. {settings.controlError}
        </p>
      ) : null}

      {error ? (
        <Empty>{error.message}</Empty>
      ) : isLoading || !data ? (
        <Loading label="Loading the settings" rows={4} />
      ) : tab === "setup" ? (
        <SetupTab
          canEdit={canEdit}
          draft={draft}
          setDraft={setDraft}
          meta={meta}
          guildId={effectiveGuildId}
          settings={data.settings}
          busy={busy}
          failed={failed}
          message={message}
          onSave={saveSettings}
          onAction={queueAction}
        />
      ) : tab === "codes" ? (
        <CodesTab
          canEdit={canEdit}
          codes={data.codes}
          roles={meta?.roles ?? []}
          roleNames={roleNames}
          draft={codeDraft}
          setDraft={setCodeDraft}
          editing={editingCode}
          open={codeOpen}
          busy={busy}
          failed={failed}
          message={message}
          onSubmit={saveCode}
          onCreate={startCreateCode}
          onClose={closeCode}
          onEdit={startEditCode}
          onDelete={deleteCode}
        />
      ) : (
        <ActivityTab logs={data.logs} roleNames={roleNames} />
      )}

      {!canEdit ? (
        <p className="mt-6">
          <Said>Only teammates who may edit settings can change this.</Said>
        </p>
      ) : null}
    </div>
  );
}

function SetupTab({
  canEdit,
  draft,
  setDraft,
  meta,
  guildId,
  settings,
  busy,
  failed,
  message,
  onSave,
  onAction,
}: {
  canEdit: boolean;
  draft: SettingsDraft;
  setDraft: React.Dispatch<React.SetStateAction<SettingsDraft>>;
  meta?: GuildMeta;
  guildId: string;
  settings: VerificationSettings;
  busy: string | null;
  failed?: boolean;
  message: string | null;
  onSave: (apply: boolean) => void;
  onAction: (action: "sync" | "publish") => void;
}) {
  const channels = meta?.channels ?? [];
  const roles = meta?.roles ?? [];
  const set = <K extends keyof SettingsDraft>(
    key: K,
    value: SettingsDraft[K],
  ) => setDraft((current) => ({ ...current, [key]: value }));
  const now = Date.now();

  return (
    <div className="grid gap-x-14 gap-y-10 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <fieldset disabled={!canEdit} className="min-w-0 space-y-10">
        <div className="border-b border-kos-border">
          <Switch
            label="Check new members"
            hint="Until they pass, they see only the channels you choose here."
            checked={draft.enabled}
            disabled={!canEdit}
            onChange={(value) => set("enabled", value)}
          />
          <Switch
            label="Ask for a code"
            hint="They type it in a private window only they can see."
            checked={draft.requireCode}
            disabled={!canEdit}
            onChange={(value) => set("requireCode", value)}
          />
          <Switch
            label="Ask them to accept the rules"
            hint="They have to press I Agree."
            checked={draft.requireRulesAcceptance}
            disabled={!canEdit}
            onChange={(value) => set("requireRulesAcceptance", value)}
          />
          <Switch
            label="Stop people reusing a code"
            hint="Follows the one-use setting of each code."
            checked={draft.preventCodeReuse}
            disabled={!canEdit}
            onChange={(value) => set("preventCodeReuse", value)}
          />
        </div>

        <section>
          <SectionTitle>Channels and roles</SectionTitle>
          <div className="space-y-6">
            <div className="grid gap-6 sm:grid-cols-2">
              <ChannelField
                label="Where they verify"
                empty="Choose a channel"
                meta={meta ?? null}
                value={draft.verificationChannelId}
                onChange={(value) => set("verificationChannelId", value)}
              />
              <ChannelField
                label="Rules"
                empty="No rules channel"
                meta={meta ?? null}
                value={draft.rulesChannelId}
                onChange={(value) => set("rulesChannelId", value)}
              />
              <ChannelField
                label="Log"
                empty="Only on this page"
                meta={meta ?? null}
                value={draft.logChannelId}
                onChange={(value) => set("logChannelId", value)}
              />
              <Field label="Role until they pass">
                {(id) => (
                  <select
                    id={id}
                    className="kos-input min-h-12"
                    value={draft.unverifiedRoleId}
                    onChange={(event) =>
                      set("unverifiedRoleId", event.target.value)
                    }
                  >
                    <option value="">Let Mazli make one: Unverified</option>
                    {roles.map((role) => (
                      <option key={role.id} value={role.id}>
                        @{role.name}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
            </div>
            <ManyPicker
              label="Other channels they can see before"
              add="Add a channel"
              mark="#"
              options={channels}
              selected={draft.allowedChannelIds}
              onChange={(value) => set("allowedChannelIds", value)}
              max={50}
              disabled={!canEdit}
            />
            <ManyPicker
              label="Roles everyone gets after"
              add="Add a role"
              mark="@"
              options={roles}
              selected={draft.defaultRoleIds}
              onChange={(value) => set("defaultRoleIds", value)}
              max={10}
              disabled={!canEdit}
            />
          </div>
        </section>

        <section>
          <SectionTitle>The welcome message</SectionTitle>
          <div className="space-y-6">
            <div className="grid gap-6 sm:grid-cols-[1fr_6rem]">
              <TextField
                label="Title"
                value={draft.welcomeTitle}
                onChange={(value) => set("welcomeTitle", value)}
                maxLength={256}
              />
              <TextField
                label="Colour"
                type="color"
                value={draft.welcomeColor}
                onChange={(value) => set("welcomeColor", value)}
              />
            </div>
            <TextArea
              label="Text"
              value={draft.welcomeDescription}
              onChange={(value) => set("welcomeDescription", value)}
              maxLength={4000}
              rows={4}
            />
            <div className="grid gap-6 sm:grid-cols-[1fr_9rem]">
              <TextField
                label="Button"
                value={draft.verifyButtonLabel}
                onChange={(value) => set("verifyButtonLabel", value)}
                maxLength={80}
              />
              <TextField
                label="Button emoji"
                value={draft.verifyButtonEmoji}
                onChange={(value) => set("verifyButtonEmoji", value)}
                maxLength={100}
                placeholder="Optional"
              />
            </div>
          </div>
        </section>

        <section>
          <SectionTitle>The code window</SectionTitle>
          <div className="grid gap-6 sm:grid-cols-3">
            <TextField
              label="Title"
              value={draft.modalTitle}
              onChange={(value) => set("modalTitle", value)}
              maxLength={45}
            />
            <TextField
              label="Question"
              value={draft.modalFieldLabel}
              onChange={(value) => set("modalFieldLabel", value)}
              maxLength={45}
            />
            <TextField
              label="Example"
              value={draft.modalPlaceholder}
              onChange={(value) => set("modalPlaceholder", value)}
              maxLength={100}
            />
          </div>
        </section>

        <section>
          <SectionTitle>What they hear back</SectionTitle>
          <div className="space-y-6">
            <TextArea
              label="When they get in"
              value={draft.successMessage}
              onChange={(value) => set("successMessage", value)}
              maxLength={1900}
              rows={3}
              hint="You can use {user}, {server}, {code} and {roles}."
            />
            <TextArea
              label="When they don’t"
              value={draft.failureMessage}
              onChange={(value) => set("failureMessage", value)}
              maxLength={1900}
              rows={3}
            />
          </div>
        </section>

        {canEdit ? (
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <WorkButton
                busy={busy === "apply"}
                failed={failed}
                busyLabel="Applying…"
                className="kos-btn-primary min-h-11"
                disabled={Boolean(busy)}
                onClick={() => onSave(true)}
              >
                Save and apply
              </WorkButton>
              <WorkButton
                busy={busy === "save"}
                failed={failed}
                busyLabel="Saving…"
                className="kos-btn min-h-11"
                disabled={Boolean(busy)}
                onClick={() => onSave(false)}
              >
                Save as a draft
              </WorkButton>
              <RowMenu
                label="More the bot can do"
                items={[
                  {
                    label: "Post the welcome message again",
                    disabled: Boolean(busy),
                    onSelect: () => onAction("publish"),
                  },
                  {
                    label: "Go over the channel access again",
                    disabled: Boolean(busy),
                    onSelect: () => onAction("sync"),
                  },
                ]}
              />
            </div>
            {message ? (
              <p className="mt-3">
                <Said bad={failed}>{message}</Said>
              </p>
            ) : null}
          </div>
        ) : null}
      </fieldset>

      <div className="min-w-0 xl:sticky xl:top-24 xl:self-start">
        <SectionTitle>How it looks in Discord</SectionTitle>
        <DiscordPreview draft={draft} />
        <dl className="mt-6 divide-y divide-kos-border border-t border-kos-border text-[15px]">
          <Fact label="Right now">{settings.enabled ? "On" : "Off"}</Fact>
          <Fact label="Welcome message">
            {settings.panelPublishedAt
              ? `Posted ${ago(settings.panelPublishedAt, now)}`
              : "Not posted yet"}
          </Fact>
          <Fact label="Last change in Discord">
            {settings.controlProcessedAt
              ? ago(settings.controlProcessedAt, now)
              : "None yet"}
          </Fact>
          {draft.rulesChannelId ? (
            <Fact label="Rules">
              <a
                href={`https://discord.com/channels/${guildId}/${draft.rulesChannelId}`}
                target="_blank"
                rel="noreferrer"
                className="underline underline-offset-4"
              >
                Open in Discord
              </a>
            </Fact>
          ) : null}
        </dl>
        {meta && !meta.hasBotToken ? (
          <p className="mt-4 text-sm text-kos-warn">
            We can’t read this server’s channels and roles right now.
          </p>
        ) : null}
      </div>
    </div>
  );
}

function CodesTab({
  canEdit,
  codes,
  roles,
  roleNames,
  draft,
  setDraft,
  editing,
  open,
  busy,
  failed,
  message,
  onSubmit,
  onCreate,
  onClose,
  onEdit,
  onDelete,
}: {
  canEdit: boolean;
  codes: VerificationCodeRow[];
  roles: DiscordOption[];
  roleNames: Map<string, string>;
  draft: CodeDraft;
  setDraft: React.Dispatch<React.SetStateAction<CodeDraft>>;
  editing: VerificationCodeRow | null;
  open: boolean;
  busy: string | null;
  failed?: boolean;
  message: string | null;
  onSubmit: (event: React.FormEvent) => void;
  onCreate: () => void;
  onClose: () => void;
  onEdit: (code: VerificationCodeRow) => void;
  onDelete: (code: VerificationCodeRow) => void;
}) {
  const set = <K extends keyof CodeDraft>(key: K, value: CodeDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  return (
    <div className="max-w-3xl">
      {canEdit ? (
        <button
          type="button"
          aria-expanded={open}
          onClick={open ? onClose : onCreate}
          className={`kos-focus min-h-11 ${open ? "kos-btn" : "kos-btn-primary"}`}
        >
          {open ? (
            "Close"
          ) : (
            <>
              <IconPlus strokeWidth={2.25} /> New code
            </>
          )}
        </button>
      ) : null}
      <Reveal open={open} focus>
        <form onSubmit={onSubmit} className="space-y-6 pt-6">
          <div className="grid gap-6 sm:grid-cols-2">
            <TextField
              label={editing ? `Code (now ${editing.code})` : "Code"}
              value={draft.code}
              onChange={(value) => set("code", value.toUpperCase())}
              maxLength={32}
              placeholder="ALPHA"
            />
            <TextField
              label="Who it’s for"
              value={draft.description}
              onChange={(value) => set("description", value)}
              maxLength={500}
              placeholder="Partners from Low Orbit"
            />
            <TextField
              label="How many can use it"
              type="number"
              value={draft.maxUses}
              onChange={(value) => set("maxUses", value)}
              placeholder="No limit"
            />
            <TextField
              label="Stops working on"
              type="datetime-local"
              value={draft.expiresAt}
              onChange={(value) => set("expiresAt", value)}
            />
          </div>
          <ManyPicker
            label="Roles it gives"
            hint="On top of the roles everyone gets."
            add="Add a role"
            mark="@"
            options={roles}
            selected={draft.roleIds}
            onChange={(value) => set("roleIds", value)}
            max={10}
            disabled={!canEdit}
          />
          <div className="border-b border-kos-border">
            <Switch
              label="The code works"
              hint="Switch it off to stop new people using it."
              checked={draft.active}
              onChange={(value) => set("active", value)}
            />
            <Switch
              label="Once per member"
              hint="The same person can’t use it twice."
              checked={draft.oneTimePerMember}
              onChange={(value) => set("oneTimePerMember", value)}
            />
          </div>
          <WorkButton
            type="submit"
            busy={busy === "code"}
            failed={failed}
            busyLabel="Saving…"
            className="kos-btn-primary min-h-11"
            disabled={Boolean(busy) || !draft.code.trim()}
          >
            {editing ? "Save" : "Create code"}
          </WorkButton>
        </form>
      </Reveal>
      {message ? (
        <p className="mt-4">
          <Said bad={failed}>{message}</Said>
        </p>
      ) : null}

      {codes.length === 0 ? (
        <div className="mt-4">
          <Empty>
            No codes yet. Make one for each group you invite, so everyone lands
            with the right roles.
          </Empty>
        </div>
      ) : (
        <ul className="mt-7 divide-y divide-kos-border border-t border-kos-border">
          {codes.map((code) => (
            <CodeEntry
              key={code.id}
              code={code}
              roleNames={roleNames}
              menu={
                canEdit
                  ? [
                      {
                        label: "Edit",
                        disabled: Boolean(busy),
                        onSelect: () => onEdit(code),
                      },
                      {
                        label: "Delete",
                        danger: true,
                        disabled: Boolean(busy),
                        onSelect: () => onDelete(code),
                      },
                    ]
                  : []
              }
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function CodeEntry({
  code,
  roleNames,
  menu,
}: {
  code: VerificationCodeRow;
  roleNames: Map<string, string>;
  menu: MenuChoice[];
}) {
  const [status, word] = codeStatus(code);
  const until = code.expiresAt
    ? new Date(code.expiresAt).toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;
  return (
    <li className="flex items-start gap-3 py-4">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <CopyText
            text={code.code}
            label={`Copy the code ${code.code}`}
            className="font-mono text-xl font-semibold tracking-[0.02em]"
          >
            {code.code}
          </CopyText>
          <StatusBadge status={status} word={word} />
        </div>
        {code.description ? (
          <p className="mt-0.5 text-[15px]">{code.description}</p>
        ) : null}
        <p className="mt-1 text-sm text-kos-muted">
          {code.roleIds.length > 0
            ? `Gives ${code.roleIds.map((id) => `@${roleNames.get(id) ?? id}`).join(", ")}`
            : "Gives the usual roles"}
          {code.oneTimePerMember ? ", once per member" : ""}
          {until
            ? status === "ENDED"
              ? `, stopped ${until}`
              : `, until ${until}`
            : ""}
        </p>
        <p className="mt-2 text-sm">
          {code.maxUses === null
            ? `Used ${plural(code.uses, "time")}`
            : `${code.uses} of ${code.maxUses} uses`}
        </p>
        {code.maxUses !== null ? (
          <span
            aria-hidden
            className="kos-share mt-1.5 max-w-xs"
            style={
              {
                "--share": `${Math.min(100, (code.uses / code.maxUses) * 100)}%`,
              } as CSSProperties
            }
          >
            <span />
          </span>
        ) : null}
      </div>
      <RowMenu label={`Actions for ${code.code}`} items={menu} />
    </li>
  );
}

function ActivityTab({
  logs,
  roleNames,
}: {
  logs: VerificationLogRow[];
  roleNames: Map<string, string>;
}) {
  const { shown, more } = useMore(logs, 20);
  const now = Date.now();
  if (logs.length === 0) return <Empty>Nobody has tried to get in yet.</Empty>;
  return (
    <div className="max-w-3xl">
      <ul className="divide-y divide-kos-border border-t border-kos-border">
        {shown.map((log) => (
          <li key={log.id} className="flex items-start gap-4 py-3">
            <span className="w-28 shrink-0 pt-0.5">
              <StatusBadge
                status={log.status === "SUCCESS" ? "VERIFIED" : "FAILED"}
                word={log.status === "SUCCESS" ? "Got in" : "Turned away"}
              />
            </span>
            <span className="min-w-0 flex-1 text-[15px]">
              <CopyText
                text={log.userId}
                label={`Copy the Discord ID ${log.userId}`}
                className="tabular-nums underline-offset-4 hover:underline"
              >
                {log.userId}
              </CopyText>
              <span className="block text-sm text-kos-muted">
                {[
                  log.reason,
                  log.code ? `Code ${log.code}` : null,
                  log.roleIds
                    .map((id) => `@${roleNames.get(id) ?? id}`)
                    .join(" "),
                  log.rulesAcceptedAt ? "accepted the rules" : null,
                ]
                  .filter(Boolean)
                  .join(", ")}
              </span>
            </span>
            <time
              dateTime={log.createdAt}
              className="shrink-0 text-sm text-kos-muted"
            >
              {ago(log.createdAt, now)}
            </time>
          </li>
        ))}
      </ul>
      {more}
    </div>
  );
}

/** Discord's own colours on purpose: this is what members get to see. */
function DiscordPreview({ draft }: { draft: SettingsDraft }) {
  return (
    <div aria-hidden className="rounded-xl bg-[#313338] p-4 text-[#f2f3f5]">
      <div className="flex gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#5865f2] text-[#fff]">
          <MazliMark className="h-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-[15px] font-semibold">
            Mazli
            <span className="rounded bg-[#5865f2] px-1.5 text-xs font-medium leading-5 text-[#fff]">
              APP
            </span>
          </p>
          <div
            className="mt-1.5 rounded border-l-4 bg-[#2b2d31] p-3.5"
            style={{ borderLeftColor: draft.welcomeColor }}
          >
            <p className="break-words font-semibold">
              {draft.welcomeTitle || "Welcome."}
            </p>
            <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#dbdee1]">
              {draft.welcomeDescription ||
                "Before accessing the server, verify yourself."}
            </p>
          </div>
          <span className="mt-2 inline-block rounded bg-[#5865f2] px-4 py-2 text-sm font-medium text-[#fff]">
            {draft.verifyButtonEmoji ? `${draft.verifyButtonEmoji} ` : ""}
            {draft.verifyButtonLabel || "Verify"}
          </span>
        </div>
      </div>
      {draft.requireCode ? (
        <div className="mt-4 rounded-lg bg-[#1e1f22] p-4">
          <p className="break-words font-semibold">
            {draft.modalTitle || "Verify Access"}
          </p>
          <p className="mt-2.5 break-words text-sm text-[#dbdee1]">
            {draft.modalFieldLabel || "Verification Code"}
          </p>
          <p className="mt-1 break-words rounded bg-[#313338] px-3 py-2 text-sm text-[#b5bac1]">
            {draft.modalPlaceholder || "Enter your access code..."}
          </p>
        </div>
      ) : null}
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  type = "text",
  maxLength,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  maxLength?: number;
  placeholder?: string;
}) {
  return (
    <Field label={label}>
      {(id) => (
        <input
          id={id}
          className={`kos-input min-h-11 ${type === "color" ? "h-11 cursor-pointer p-1" : ""}`}
          type={type}
          value={value}
          maxLength={maxLength}
          placeholder={placeholder}
          min={type === "number" ? 1 : undefined}
          max={type === "number" ? 1_000_000 : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </Field>
  );
}

function TextArea({
  label,
  value,
  onChange,
  maxLength,
  rows,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  rows: number;
  hint?: string;
}) {
  const left = maxLength - value.length;
  return (
    <Field
      label={label}
      // The limit only matters once it comes near.
      hint={left <= maxLength * 0.1 ? `${plural(left, "letter")} left` : hint}
    >
      {(id) => (
        <textarea
          id={id}
          className="kos-input resize-y"
          value={value}
          maxLength={maxLength}
          rows={rows}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </Field>
  );
}

function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-6 py-2.5">
      <dt className="text-kos-muted">{label}</dt>
      <dd className="min-w-0 text-right font-medium">{children}</dd>
    </div>
  );
}

function settingsToDraft(settings: VerificationSettings): SettingsDraft {
  return {
    enabled: settings.desiredEnabled ?? settings.enabled,
    verificationChannelId: settings.verificationChannelId ?? "",
    rulesChannelId: settings.rulesChannelId ?? "",
    logChannelId: settings.logChannelId ?? "",
    unverifiedRoleId: settings.unverifiedRoleId ?? "",
    allowedChannelIds: settings.allowedChannelIds ?? [],
    defaultRoleIds: settings.defaultRoleIds ?? [],
    welcomeTitle: settings.welcomeTitle,
    welcomeDescription: settings.welcomeDescription,
    welcomeColor: colorToHex(settings.welcomeColor),
    verifyButtonLabel: settings.verifyButtonLabel,
    verifyButtonEmoji: settings.verifyButtonEmoji ?? "",
    modalTitle: settings.modalTitle,
    modalFieldLabel: settings.modalFieldLabel,
    modalPlaceholder: settings.modalPlaceholder,
    requireCode: settings.requireCode,
    requireRulesAcceptance: settings.requireRulesAcceptance,
    preventCodeReuse: settings.preventCodeReuse,
    successMessage: settings.successMessage,
    failureMessage: settings.failureMessage,
  };
}

function settingsPayload(draft: SettingsDraft) {
  const { enabled: _enabled, ...settings } = draft;
  return settings;
}

function toDateTimeLocal(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}

/** The status dot and the word for a code. */
function codeStatus(code: VerificationCodeRow): [string, string] {
  if (!code.active) return ["DISABLED", "Off"];
  if (code.expiresAt && new Date(code.expiresAt) <= new Date())
    return ["ENDED", "Expired"];
  if (code.maxUses !== null && code.uses >= code.maxUses)
    return ["ENDED", "Used up"];
  return ["ACTIVE", "Works"];
}
