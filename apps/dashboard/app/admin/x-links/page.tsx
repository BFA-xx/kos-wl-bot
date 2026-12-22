import { guardAdmin } from "@/lib/admin-guard";
import { findXLinks } from "@/lib/telegram/x-link-admin";
import { Empty, PageTitle } from "@/components/ui";
import { XLinksTable } from "@/components/admin/XLinksTable";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminXLinksPage({
  searchParams,
}: {
  searchParams: { q?: string };
}) {
  await guardAdmin();
  const query = searchParams.q ?? "";
  const links = await findXLinks(query);

  return (
    <>
      <PageTitle
        title="X links"
        subtitle="Which X account each Telegram member connected when they signed up."
      />

      <form
        action="/admin/x-links"
        method="get"
        role="search"
        className="mb-8 flex max-w-2xl gap-3"
      >
        <input
          name="q"
          type="search"
          aria-label="Search X links"
          defaultValue={query}
          placeholder="X or Telegram name"
          className="kos-input min-h-12 min-w-0 flex-1"
        />
        <button type="submit" className="kos-btn min-h-12 px-6">
          Search
        </button>
      </form>

      {links.length === 0 ? (
        <Empty>
          {query
            ? `Nobody matches “${query}”.`
            : "Nobody has connected X yet."}
        </Empty>
      ) : (
        <XLinksTable
          links={links.map((link) => ({
            ...link,
            linkedAt: link.linkedAt?.toISOString() ?? null,
          }))}
        />
      )}

      <p className="mt-8 max-w-2xl text-sm text-kos-muted">
        Unlinking lets another member connect that X account, and this one has
        to follow again. Use it when someone connected the wrong account.
      </p>
    </>
  );
}
