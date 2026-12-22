"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useOrg, useCan } from "@/lib/org-context";
import { PERMISSIONS } from "@/lib/permissions";
import { ImageDrop } from "./ImageDrop";
import { Said } from "@/components/ui";
import { WorkButton } from "@/components/live/WorkButton";
import { Field } from "@/components/team/BuilderFields";
import { Crest } from "./Face";

export function BrandingForm({
  initial,
}: {
  initial: {
    name: string;
    logoUrl: string | null;
    bannerUrl: string | null;
    description: string | null;
    xHandle: string | null;
  };
}) {
  const { slug } = useOrg();
  const router = useRouter();
  const canEdit = useCan(PERMISSIONS.BRANDING_EDIT);
  const [name, setName] = useState(initial.name);
  const [logoUrl, setLogoUrl] = useState(initial.logoUrl ?? "");
  const [bannerUrl, setBannerUrl] = useState(initial.bannerUrl ?? "");
  const [description, setDescription] = useState(initial.description ?? "");
  const [xHandle, setXHandle] = useState(initial.xHandle ?? "");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<boolean | undefined>();

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const res = await fetch(`/api/${slug}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, logoUrl, bannerUrl, description, xHandle }),
    });
    setFailed(!res.ok);
    setBusy(false);
    if (res.ok) {
      setMsg("Saved.");
      router.refresh();
    } else {
      const b = await res.json().catch(() => ({}));
      setMsg(b.error ?? "Couldn’t save.");
    }
  }

  return (
    <form
      data-testid="branding-form"
      onSubmit={save}
      className="max-w-3xl space-y-7"
    >
      <Field label="Name">
        {(id) => (
          <input
            id={id}
            className="kos-input min-h-12 text-lg font-semibold"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={!canEdit}
          />
        )}
      </Field>
      {canEdit ? (
        <div className="flex flex-wrap gap-x-8 gap-y-5">
          <ImageDrop
            square
            label="Logo"
            value={logoUrl}
            onChange={setLogoUrl}
          />
          <div className="min-w-0 flex-1 basis-72">
            <ImageDrop
              label="Banner"
              value={bannerUrl}
              onChange={setBannerUrl}
            />
          </div>
        </div>
      ) : (
        <Crest name={name} src={logoUrl} className="h-28 w-28 [--cut:20px]" />
      )}
      <Field label="About">
        {(id) => (
          <textarea
            id={id}
            className="kos-input min-h-24"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={!canEdit}
            placeholder="What is your community about?"
          />
        )}
      </Field>
      <div className="grid gap-6 sm:grid-cols-2">
        <Field
          label="Community X profile"
          hint="Members see it in the community list, on your page and on raffles."
        >
          {(id) => (
            <input
              id={id}
              className="kos-input min-h-11"
              value={xHandle}
              onChange={(e) => setXHandle(e.target.value)}
              disabled={!canEdit}
              placeholder="KOSLabs or a link to it"
              autoComplete="off"
            />
          )}
        </Field>
        <div>
          <p className="mb-1.5 text-[15px] font-semibold">Your web address</p>
          <p className="flex min-h-11 items-center break-all text-[15px]">
            /c/{slug}
          </p>
          <p className="mt-1.5 text-sm text-kos-muted">
            This one can’t be changed.
          </p>
        </div>
      </div>
      {canEdit ? (
        <div className="flex flex-wrap items-center gap-3">
          <WorkButton
            busy={busy}
            failed={failed}
            busyLabel="Saving…"
            type="submit"
            className="kos-btn-primary min-h-11"
          >
            Save
          </WorkButton>
          {msg ? <Said bad={failed}>{msg}</Said> : null}
        </div>
      ) : (
        <p className="text-[15px] text-kos-muted">
          Only teammates who may edit the branding can change this.
        </p>
      )}
    </form>
  );
}
