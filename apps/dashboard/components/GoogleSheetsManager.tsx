"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import useSWR from "swr";
import { useCan, useOrg } from "@/lib/org-context";
import { PERMISSIONS } from "@/lib/permissions";
import { Face } from "@/components/Face";
import { Empty, Said } from "@/components/ui";
import { ago } from "@/lib/format";
import { Loading } from "@/components/live/Handoff";
import { confirmHold } from "@/components/live/HoldDialog";
import { RowMenu } from "@/components/live/RowMenu";
import { WorkButton } from "@/components/live/WorkButton";
import { Field } from "@/components/team/BuilderFields";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

interface GoogleStatus {
  configured: boolean;
  connection: {
    email: string;
    editorEmails: string[];
    hasDriveAccess: boolean;
    connectedAt: string;
  } | null;
}

const CALLBACK_MESSAGES: Record<string, string> = {
  connected: "Your Google account is connected.",
  cancelled: "You closed the Google sign-in, so nothing was connected.",
  missing_scope:
    "Google signed you in, but we weren’t allowed to create files. Connect again and tick the Google Drive box. If there is no box, the drive.file permission is missing under Data Access in the Google Cloud console.",
  invalid_state: "That sign-in took too long. Start again.",
  no_code: "Google didn’t finish the sign-in. Start again.",
  exchange_failed:
    "Google said no. If you connected before, remove Mazli (or KOS Raffles, its old name) under third-party access in your Google account and try again.",
  forbidden: "You’re not allowed to change this team’s settings.",
  not_configured: "Google Sheets isn’t set up on this site yet.",
  error: "Something went wrong with Google. Try again.",
};

/**
 * Connect the Google account that owns the winner handover sheets, and name
 * the accounts allowed to edit them. Everyone else opening a sheet link gets
 * read-only.
 */
export function GoogleSheetsManager() {
  const { slug } = useOrg();
  const canEdit = useCan(PERMISSIONS.SETTINGS_EDIT);
  const searchParams = useSearchParams();
  const { data, mutate } = useSWR<GoogleStatus>(
    `/api/${slug}/integrations/google`,
    fetcher,
  );
  const [editors, setEditors] = useState("");
  const [busy, setBusy] = useState<"save" | "disconnect" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [failed, setFailed] = useState<boolean | undefined>();

  const connection = data?.connection ?? null;

  useEffect(() => {
    setEditors((connection?.editorEmails ?? []).join("\n"));
  }, [connection?.editorEmails]);

  useEffect(() => {
    const status = searchParams?.get("google");
    if (!status) return;
    setFailed(status !== "connected");
    setMsg(CALLBACK_MESSAGES[status] ?? CALLBACK_MESSAGES.error!);
  }, [searchParams]);

  async function saveEditors() {
    setBusy("save");
    setMsg(null);
    const res = await fetch(`/api/${slug}/integrations/google`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        editorEmails: editors
          .split(/[\n,;]+/u)
          .map((value) => value.trim())
          .filter(Boolean),
      }),
    });
    const body = await res.json().catch(() => ({}));
    setFailed(!res.ok);
    setBusy(null);
    setMsg(res.ok ? "Saved." : (body.error ?? "Couldn’t save that."));
    if (res.ok) void mutate();
  }

  async function disconnect() {
    const yes = await confirmHold({
      title: "Disconnect Google?",
      body: "Sheets you already have stay in that account’s Drive and keep working. New ones need a connected account.",
      action: "disconnect",
    });
    if (!yes) return;
    setBusy("disconnect");
    setMsg(null);
    const res = await fetch(`/api/${slug}/integrations/google`, {
      method: "DELETE",
    });
    setBusy(null);
    setFailed(!res.ok);
    setMsg(res.ok ? "Google is disconnected." : "Couldn’t disconnect it.");
    void mutate();
  }

  if (!data) return <Loading label="Loading Google Sheets" rows={1} />;
  if (!data.configured)
    return (
      <Empty>
        Google Sheets isn’t set up on this site yet. It needs GOOGLE_CLIENT_ID
        and GOOGLE_CLIENT_SECRET on the server.
      </Empty>
    );

  const connect = `/api/${slug}/integrations/google/start`;
  return (
    <div className="max-w-3xl space-y-7">
      {connection ? (
        <div className="flex items-center gap-3.5 border-y border-kos-border py-3">
          <Face name={connection.email} className="h-11 w-11" />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{connection.email}</p>
            <p className="text-sm text-kos-muted">
              Connected {ago(connection.connectedAt, Date.now())}
            </p>
          </div>
          {canEdit ? (
            <RowMenu
              label="Actions for the Google account"
              items={[
                { label: "Connect again", href: connect, download: true },
                {
                  label: "Disconnect",
                  danger: true,
                  disabled: busy !== null,
                  onSelect: () => void disconnect(),
                },
              ]}
            />
          ) : null}
        </div>
      ) : canEdit ? (
        <a
          className="kos-btn-primary inline-flex min-h-11"
          data-magnetic
          href={connect}
        >
          Connect a Google account
        </a>
      ) : (
        <Empty>
          No Google account is connected. An admin can connect one here.
        </Empty>
      )}

      {connection && !connection.hasDriveAccess ? (
        <div>
          <p className="max-w-xl text-[15px] text-kos-warn">
            We’re not allowed to create files in this account yet, so there are
            no sheets. Connect it again and tick the Google Drive box.
          </p>
          {canEdit ? (
            <a className="kos-btn mt-3 min-h-11" href={connect}>
              Connect again
            </a>
          ) : null}
        </div>
      ) : null}

      {connection ? (
        <div>
          <Field
            label="Who can edit the sheets"
            hint="One Google address on each line. Add people before you share a sheet: it takes effect when a sheet is made or refreshed."
          >
            {(id) => (
              <textarea
                id={id}
                className="kos-input min-h-28"
                placeholder={"teammate@gmail.com\npartner@project.xyz"}
                value={editors}
                disabled={!canEdit}
                onChange={(event) => setEditors(event.target.value)}
              />
            )}
          </Field>
          {canEdit ? (
            <WorkButton
              busy={busy === "save"}
              failed={failed}
              busyLabel="Saving…"
              className="kos-btn-primary mt-4 min-h-11"
              onClick={saveEditors}
              disabled={busy !== null}
            >
              Save
            </WorkButton>
          ) : null}
        </div>
      ) : null}

      {msg ? (
        <p>
          <Said bad={failed}>{msg}</Said>
        </p>
      ) : null}
    </div>
  );
}
