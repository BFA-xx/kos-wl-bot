import { UPLOAD_HEADERS, readPictureFile } from "@/lib/uploads";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** A picture someone uploaded. A new one always gets a new address. */
export async function GET(
  _request: Request,
  { params }: { params: { path: string[] } },
) {
  const file = await readPictureFile(params.path.join("/"));
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(file.data, {
    headers: {
      ...UPLOAD_HEADERS,
      "cache-control": "public, max-age=31536000, immutable",
      "content-length": String(file.data.byteLength),
      "content-type": file.contentType,
    },
  });
}
