import { NextResponse } from "next/server";
import { AccessError, requireOrgAccess } from "@/lib/access";
import { pictureType, savePicture, uploadsReady } from "@/lib/uploads";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX = 5 * 1024 * 1024; // 5 MB

/** Store a picture on the server and return its public address. */
export async function POST(
  req: Request,
  { params }: { params: { org: string } },
) {
  try {
    const { org } = await requireOrgAccess(params.org);
    if (!uploadsReady()) {
      return NextResponse.json(
        { error: "Pictures can’t be uploaded right now. Use a link instead." },
        { status: 501 },
      );
    }
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file." }, { status: 400 });
    }
    if (file.size > MAX) {
      return NextResponse.json(
        { error: "Image must be under 5 MB." },
        { status: 413 },
      );
    }
    if (!(await pictureType(file))) {
      return NextResponse.json(
        { error: "Use a PNG, JPG, GIF, WebP, AVIF or SVG picture." },
        { status: 400 },
      );
    }

    return NextResponse.json({
      url: await savePicture(`orgs/${org.slug}`, file),
    });
  } catch (err) {
    if (err instanceof AccessError)
      return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("upload failed", err);
    return NextResponse.json({ error: "Upload failed." }, { status: 500 });
  }
}
