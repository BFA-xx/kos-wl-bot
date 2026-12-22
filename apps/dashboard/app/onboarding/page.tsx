"use client";

import { useDeferredValue, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KosLogo } from "@/components/KosLogo";
import { DrawnArt } from "@/components/live/DrawnArt";
import { LiveColour } from "@/components/live/LiveColour";
import { Reveal } from "@/components/live/Reveal";
import { WorkButton } from "@/components/live/WorkButton";
import { RaffleArt } from "@/components/member/RaffleArt";
import { Field } from "@/components/team/BuilderFields";
import { DEFAULT_PUBLIC_RAFFLE_ORIGIN } from "@/lib/raffle-share";

const HOST = new URL(DEFAULT_PUBLIC_RAFFLE_ORIGIN).host;

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

export default function OnboardingPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [logoUrl, setLogoUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [linking, setLinking] = useState(false);

  const effectiveSlug = slugEdited ? slug : slugify(name);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/orgs", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name,
        slug: effectiveSlug,
        logoUrl: logoUrl || null,
      }),
    });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok && body.slug) {
      router.push(`/${body.slug}/settings?connect=1`);
      router.refresh();
    } else {
      setError(body.error ?? "That didn’t work. Try again.");
    }
  }

  // The art is drawn from the name, so it changes as it is typed.
  const art = useDeferredValue(name.trim() || "your community");

  return (
    <main className="mx-auto grid min-h-dvh max-w-[1360px] gap-x-14 gap-y-8 px-4 pb-10 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:px-8 lg:pb-8">
      <LiveColour name={art} />
      <div className="flex min-w-0 flex-col">
        <div className="flex h-20 items-center justify-between lg:h-24">
          <Link
            href="/me"
            aria-label="KOS home"
            className="kos-focus -my-2 flex min-h-11 items-center"
          >
            <KosLogo className="h-6" />
          </Link>
          <Link
            href="/me"
            className="kos-focus inline-flex min-h-11 items-center px-1 text-[15px] font-medium text-kos-muted hover:text-kos-fg"
          >
            Not now
          </Link>
        </div>
        <div className="flex flex-1 flex-col lg:justify-center lg:pb-16">
          <h1 className="max-w-[12ch] text-[44px] font-semibold leading-[0.96] tracking-[-0.055em] sm:text-6xl xl:text-7xl">
            Bring your community
          </h1>
          <p className="mt-4 max-w-[42ch] text-lg leading-snug text-kos-muted">
            Give it a name. You’ll connect your Discord server next.
          </p>

          <form onSubmit={create} className="mt-9 max-w-lg space-y-6">
            <Field label="Community name">
              {(id) => (
                <input
                  id={id}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="kos-input min-h-14 !text-xl font-medium"
                  placeholder="Neon Tide"
                  required
                  autoFocus
                />
              )}
            </Field>

            <Field
              label="Web address"
              hint="Small letters, numbers and dashes."
            >
              {(id) => (
                <span className="flex min-w-0 items-center gap-2">
                  <span className="shrink-0 text-[15px] text-kos-muted">
                    {HOST}/
                  </span>
                  <input
                    id={id}
                    value={effectiveSlug}
                    onChange={(e) => {
                      setSlugEdited(true);
                      setSlug(slugify(e.target.value));
                    }}
                    className="kos-input min-h-12"
                    placeholder="neon-tide"
                    autoCapitalize="off"
                    spellCheck={false}
                    required
                  />
                </span>
              )}
            </Field>

            <div>
              <button
                type="button"
                aria-expanded={linking}
                aria-controls="logo-link"
                onClick={() => setLinking((open) => !open)}
                className="kos-focus min-h-11 text-[15px] font-medium underline underline-offset-4"
              >
                {linking ? "Skip the logo" : "Add a logo"}
              </button>
              <Reveal id="logo-link" open={linking} focus>
                <div className="pt-2">
                  <Field
                    label="Link to your logo"
                    hint="You can upload a file later, in Settings."
                  >
                    {(id) => (
                      <input
                        id={id}
                        value={logoUrl}
                        onChange={(e) => setLogoUrl(e.target.value)}
                        className="kos-input min-h-12"
                        placeholder="https://…/logo.png"
                      />
                    )}
                  </Field>
                </div>
              </Reveal>
            </div>

            {error ? (
              <p role="alert" className="text-[15px] text-kos-bad">
                {error}
              </p>
            ) : null}

            <WorkButton
              busy={busy}
              failed={Boolean(error)}
              busyLabel="Creating…"
              type="submit"
              data-magnetic
              disabled={!busy && (!name || !effectiveSlug)}
              className="kos-btn-primary min-h-14 px-8 text-lg max-sm:w-full"
            >
              Create it
            </WorkButton>
          </form>
        </div>
      </div>

      <div aria-hidden className="hidden lg:block lg:py-8">
        <div className="relative h-full">
          <span className="kos-art kos-cut absolute inset-0 block [--cut:64px]">
            <DrawnArt name={art} initials={false} />
          </span>
          <div className="absolute bottom-0 left-0 flex max-w-[85%] items-center gap-4 bg-kos-bg py-5 pl-0 pr-8">
            <RaffleArt
              src={logoUrl || null}
              name={art}
              className="kos-cut h-16 w-16 shrink-0 [--cut:12px]"
            />
            <div className="min-w-0">
              <p className="truncate text-3xl font-semibold tracking-[-0.04em]">
                {name.trim() || "Your community"}
              </p>
              <p className="truncate text-[15px] text-kos-muted">
                {HOST}/{effectiveSlug || "your-community"}
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
