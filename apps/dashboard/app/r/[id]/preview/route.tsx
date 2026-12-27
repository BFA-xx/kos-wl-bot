import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { MAZLI_LOGO_PATHS, MAZLI_MARK_PATHS } from "@/components/MazliLogo";
import { prisma } from "@/lib/db";
import {
  bannerSource,
  previewLayout,
  readPicture,
  type PictureType,
} from "@/lib/raffle-preview";
import {
  PUBLIC_RAFFLE_STATUSES,
  parsePublicRaffleId,
} from "@/lib/raffle-share";
import { readPictureFile } from "@/lib/uploads";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX_BANNER_BYTES = 8 * 1024 * 1024;
const HEADERS = {
  "cache-control":
    "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
  "x-content-type-options": "nosniff",
};

type Banner = {
  data: Uint8Array;
  picture: { type: PictureType; width: number; height: number } | null;
  contentType: string;
};

async function loadBanner(bannerUrl: string | null): Promise<Banner | null> {
  const source = bannerSource(bannerUrl);
  if (!source) return null;
  try {
    if ("raffleId" in source) {
      const asset = await prisma.raffleBannerAsset.findUnique({
        where: { raffleId: source.raffleId },
        select: { contentType: true, data: true },
      });
      if (!asset) return null;
      const data = new Uint8Array(asset.data);
      return {
        data,
        picture: readPicture(data),
        contentType: asset.contentType,
      };
    }
    if ("upload" in source) {
      const file = await readPictureFile(source.upload);
      return (
        file && {
          data: file.data,
          picture: readPicture(file.data),
          contentType: file.contentType,
        }
      );
    }
    const response = await fetch(source.url, {
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(6_000),
    });
    if (
      !response.ok ||
      Number(response.headers.get("content-length") ?? 0) > MAX_BANNER_BYTES
    )
      return null;
    const data = new Uint8Array(await response.arrayBuffer());
    if (data.byteLength > MAX_BANNER_BYTES) return null;
    return {
      data,
      picture: readPicture(data),
      contentType: response.headers.get("content-type") ?? "",
    };
  } catch {
    return null;
  }
}

/** The site's own font. Without it the picture is made in a plain one. */
async function loadFonts() {
  try {
    const load = (name: string) =>
      readFile(path.join(process.cwd(), "assets/fonts", name));
    const [semibold, medium] = await Promise.all([
      load("Geist-SemiBold.ttf"),
      load("Geist-Medium.ttf"),
    ]);
    return [
      { name: "Geist", data: semibold, weight: 600 as const },
      { name: "Geist", data: medium, weight: 500 as const },
    ];
  } catch {
    return undefined;
  }
}

function Logo({ height }: { height: number }) {
  return (
    <svg
      width={(height * 584) / 123}
      height={height}
      viewBox="0 0 584 123"
      style={{ flexShrink: 0 }}
    >
      {MAZLI_LOGO_PATHS.map((d, at) => (
        <path
          key={d}
          d={d}
          fillRule="evenodd"
          fill={at === 1 ? "#FFD84A" : "#9A9A9A"}
        />
      ))}
    </svg>
  );
}

/** The picture apps show under a shared raffle link. */
export async function GET(
  _request: Request,
  { params }: { params: { id: string } },
) {
  const id = parsePublicRaffleId(params.id);
  const raffle = id
    ? await prisma.raffle.findFirst({
        where: { id, status: { in: [...PUBLIC_RAFFLE_STATUSES] } },
        select: {
          projectName: true,
          title: true,
          bannerUrl: true,
          guildId: true,
        },
      })
    : null;
  const organization = raffle
    ? await prisma.organization.findFirst({
        where: {
          suspendedAt: null,
          guildConnections: { some: { guildId: raffle.guildId } },
        },
        select: { name: true },
      })
    : null;
  if (!raffle || !organization)
    return new Response("Not found", { status: 404 });

  const [banner, fonts] = await Promise.all([
    loadBanner(raffle.bannerUrl),
    loadFonts(),
  ]);
  // A kind of picture the card can't hold is still better than none.
  if (banner && !banner.picture && banner.contentType.startsWith("image/"))
    return new Response(banner.data as BodyInit, {
      headers: { ...HEADERS, "content-type": banner.contentType },
    });

  const layout = previewLayout(banner?.picture ?? null);
  const src =
    banner?.picture &&
    `data:${banner.picture.type};base64,${Buffer.from(banner.data).toString("base64")}`;
  const name = raffle.projectName.trim();
  const letters = [...name].length;
  const wide = layout.kind === "top";
  const largest =
    layout.kind === "words" ? 132 : layout.kind === "side" ? 84 : 64;
  const room = layout.kind === "words" ? 1080 : wide ? 840 : 450;
  const size = Math.max(
    40,
    Math.min(largest, Math.floor((room * (wide ? 1 : 1.9)) / (letters * 0.56))),
  );

  const words = (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        flexGrow: 1,
        flexBasis: 0,
        minWidth: 0,
      }}
    >
      <div
        style={{
          display: "block",
          fontSize: size,
          fontWeight: 600,
          letterSpacing: "-0.02em",
          lineHeight: 1.05,
          lineClamp: wide ? 2 : 3,
          wordBreak: "break-word",
        }}
      >
        {name}
      </div>
      <div
        style={{
          display: "block",
          marginTop: 12,
          fontSize: 30,
          fontWeight: 500,
          lineHeight: 1.25,
          color: "#A6A6A6",
          lineClamp: wide ? 1 : 2,
        }}
      >
        {`${raffle.title.trim()} · ${organization.name}`}
      </div>
    </div>
  );

  const card = (
    <div
      style={{
        display: "flex",
        flexDirection: layout.kind === "side" ? "row" : "column",
        width: "100%",
        height: "100%",
        background: "#0A0A0A",
        color: "#FFFFFF",
        fontFamily: fonts ? "Geist" : undefined,
      }}
    >
      {layout.kind === "words" ? (
        <svg
          width={640}
          height={640}
          viewBox="0 0 120 120"
          style={{ position: "absolute", right: -40, bottom: -150 }}
        >
          <path d={MAZLI_MARK_PATHS[0]} fill="#171717" />
          <path d={MAZLI_MARK_PATHS[1]} fill="#242424" />
        </svg>
      ) : null}
      {src && layout.kind !== "words" ? (
        // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
        <img
          src={src}
          width={layout.width}
          height={layout.height}
          style={{ objectFit: "cover", flexShrink: 0 }}
        />
      ) : null}
      <div
        style={{
          display: "flex",
          flexDirection: wide ? "row" : "column",
          alignItems: wide ? "center" : "flex-start",
          justifyContent: "space-between",
          flexGrow: 1,
          flexBasis: 0,
          minWidth: 0,
          padding: wide ? "0 56px" : 56,
          gap: 40,
        }}
      >
        {words}
        <Logo height={wide ? 30 : 34} />
      </div>
    </div>
  );

  // Made before answering, so a picture that can't be read never becomes a
  // broken link preview.
  const image = await new ImageResponse(card, {
    width: 1200,
    height: 630,
    fonts,
  }).arrayBuffer();
  return new Response(image, {
    headers: { ...HEADERS, "content-type": "image/png" },
  });
}
