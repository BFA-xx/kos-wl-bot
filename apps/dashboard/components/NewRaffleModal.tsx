"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useOrg } from "@/lib/org-context";
import {
  EMPTY_DRAFT,
  draftFromBlueprint,
  draftPayload,
  firstProblem,
  type RaffleDraft,
} from "@/lib/raffle-draft";
import type { DuplicateVariant } from "@/lib/raffle-share";
import { fetchJson } from "@/components/member/useMemberRaffles";
import { Loading } from "@/components/live/Handoff";
import {
  EntryStep,
  PostStep,
  ProjectStep,
  ScheduleStep,
} from "./team/BuilderSteps";
import { DialogPart, RaffleDialog } from "./team/RaffleDialog";
import { useBuilderData, useUsualServer } from "./team/useBuilderData";

export interface DuplicateRaffleRequest {
  raffleId: number;
  variant: DuplicateVariant;
}

/** A new raffle from a copied one or from a collab, without leaving the page. */
export function NewRaffleModal({
  onClose,
  duplicate,
  collaborationId,
  prefill,
}: {
  onClose: () => void;
  duplicate?: DuplicateRaffleRequest;
  collaborationId?: string;
  prefill?: Partial<
    Pick<
      RaffleDraft,
      "projectName" | "description" | "bannerUrl" | "externalUrl" | "spots"
    >
  >;
}) {
  const { slug } = useOrg();
  const router = useRouter();
  const [draft, setDraft] = useState<RaffleDraft>(() => ({
    ...EMPTY_DRAFT,
    projectName: prefill?.projectName ?? "",
    description: prefill?.description ?? "",
    bannerUrl: prefill?.bannerUrl ?? "",
    externalUrl: prefill?.externalUrl ?? "",
    spots: prefill?.spots ?? EMPTY_DRAFT.spots,
  }));
  const [ready, setReady] = useState(!duplicate);
  const [touched, setTouched] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const data = useBuilderData(slug, draft.guildId);

  const fill = useCallback((patch: Partial<RaffleDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
  }, []);
  const set = useCallback(
    (patch: Partial<RaffleDraft>) => {
      setMessage(null);
      setTouched(true);
      fill(patch);
    },
    [fill],
  );
  useUsualServer({ ready, keep: Boolean(duplicate), draft, fill, data });

  const from = duplicate
    ? `/api/${slug}/raffles/${duplicate.raffleId}/duplicate?variant=${duplicate.variant}`
    : null;
  useEffect(() => {
    if (!from) return;
    let cancelled = false;
    fetchJson(from)
      .then((body) => {
        if (cancelled) return;
        if (body.blueprint) {
          setDraft(draftFromBlueprint(body.blueprint));
          setReady(true);
        } else setMessage(body.error ?? "Couldn’t load that raffle.");
      })
      .catch(() => {
        if (!cancelled) setMessage("Couldn’t load that raffle.");
      });
    return () => {
      cancelled = true;
    };
  }, [from]);

  async function publish() {
    if (data.guildError) return setMessage(data.guildError);
    const missing = firstProblem(draft, Date.now());
    if (missing) return setMessage(missing.problem);
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(from ?? `/api/${slug}/raffles`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...draftPayload(draft), collaborationId }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error);
      router.push(
        `/${slug}/raffles/${body.id}${duplicate ? "?duplicated=1&edit=1" : ""}`,
      );
      router.refresh();
    } catch (error) {
      setBusy(false);
      setMessage(
        (error instanceof Error && error.message) ||
          "Couldn’t publish the raffle. Try again.",
      );
    }
  }

  const step = { draft, set, data, slug };
  return (
    <RaffleDialog
      title={duplicate ? `Copy raffle #${duplicate.raffleId}` : "New raffle"}
      subtitle={
        duplicate
          ? "Everything is copied over. Check the spots and the times, then post it."
          : "The bot posts it to Discord a few seconds after you publish it."
      }
      action={duplicate ? "Publish the copy" : "Publish raffle"}
      busyLabel="Publishing…"
      busy={busy}
      ready={ready && data.guilds.length > 0}
      untouched={!touched}
      message={message ?? data.guildError}
      onSubmit={() => void publish()}
      onClose={onClose}
    >
      {ready ? (
        <>
          <DialogPart title="Project">
            <ProjectStep {...step} />
          </DialogPart>
          <DialogPart title="Who can enter">
            <EntryStep {...step} />
          </DialogPart>
          <DialogPart title="Schedule">
            <ScheduleStep {...step} />
          </DialogPart>
          <DialogPart title="Post">
            <PostStep
              {...step}
              lockedServer={Boolean(duplicate)}
              onGuild={(guildId) =>
                set({
                  guildId,
                  channelId: "",
                  announceChannelId: "",
                  proofChannelId: "",
                  roles: [],
                })
              }
            />
          </DialogPart>
        </>
      ) : message ? null : (
        <Loading label="Loading the raffle" />
      )}
    </RaffleDialog>
  );
}
