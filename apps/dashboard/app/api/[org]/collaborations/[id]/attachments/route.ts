import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { logAudit, requireOrgAccess, withAccess } from "@/lib/access";
import { PERMISSIONS } from "@/lib/permissions";
import {
  UPLOAD_HEADERS,
  deletePrivateFile,
  readPrivateFile,
  savePrivateFile,
  uploadsReady,
} from "@/lib/uploads";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MAX = 15 * 1024 * 1024;
const ALLOWED = new Set([
  "application/pdf",
  "text/csv",
  "text/plain",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

function validType(type: string): boolean {
  return type.startsWith("image/") || ALLOWED.has(type);
}

function safeName(value: unknown): string {
  return typeof value === "string"
    ? value
        .replace(/[\r\n"]/g, "")
        .trim()
        .slice(0, 200)
    : "file";
}

/** Names in any language: plain letters for old browsers, the real name after. */
function disposition(download: boolean, value: unknown): string {
  const name = safeName(value);
  const plain = name.replace(/[^\x20-\x7e]|[%\\]/gu, "_");
  const real = encodeURIComponent(name).replace(
    /['()*]/gu,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `${download ? "attachment" : "inline"}; filename="${plain}"; filename*=UTF-8''${real}`;
}

async function findCollaboration(organizationId: string, id: string) {
  return prisma.collaboration.findFirst({
    where: { id, organizationId },
    select: { id: true, projectName: true },
  });
}

/**
 * Sends a private file only after checking organization membership and the
 * collaboration permission. Where it is stored is never returned by detail APIs.
 */
export const GET = withAccess(async (request, { params }) => {
  const req = request as NextRequest;
  const { org } = await requireOrgAccess(params.org, PERMISSIONS.COLLAB_VIEW);
  const attachment = await prisma.collaborationAttachment.findFirst({
    where: {
      id: req.nextUrl.searchParams.get("attachmentId") ?? "",
      collaborationId: params.id,
      collaboration: { organizationId: org.id },
    },
  });
  if (!attachment) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }

  const data = await readPrivateFile(attachment.url);
  if (!data) {
    return NextResponse.json(
      { error: "File is unavailable." },
      { status: 404 },
    );
  }
  const type = attachment.mimeType ?? "application/octet-stream";
  const download = req.nextUrl.searchParams.get("download") === "1";
  return new Response(data, {
    headers: {
      // Only for pictures: browsers won't show a PDF under these rules.
      ...(type.startsWith("image/") ? UPLOAD_HEADERS : {}),
      "content-type": type,
      "content-length": String(data.byteLength),
      "content-disposition": disposition(download, attachment.name),
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
});

/** Store a private file of up to 15 MB and add it to the collaboration. */
export const POST = withAccess(async (request, { params }) => {
  const { org, user } = await requireOrgAccess(
    params.org,
    PERMISSIONS.COLLAB_EDIT,
  );
  if (!uploadsReady()) {
    return NextResponse.json(
      { error: "File upload is not configured." },
      { status: 501 },
    );
  }
  const collaboration = await findCollaboration(org.id, params.id);
  if (!collaboration) {
    return NextResponse.json(
      { error: "Collaboration not found." },
      { status: 404 },
    );
  }
  const tooBig = () =>
    NextResponse.json(
      { error: "Files must be 15 MB or smaller." },
      { status: 413 },
    );
  // The form around the file adds a little, so this first check allows for it.
  if (Number(request.headers.get("content-length") ?? 0) > MAX + 64 * 1024)
    return tooBig();
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file." }, { status: 400 });
  }
  if (!validType(file.type)) {
    return NextResponse.json(
      { error: "This file type is not supported." },
      { status: 400 },
    );
  }
  if (file.size > MAX) return tooBig();
  const name = safeName(file.name) || "file";
  const url = await savePrivateFile(
    `orgs/${org.slug}/collaborations/${collaboration.id}`,
    file,
  );
  const attachment = await prisma
    .$transaction(async (tx) => {
      const saved = await tx.collaborationAttachment.create({
        data: {
          collaborationId: collaboration.id,
          name,
          url,
          mimeType: file.type,
          size: file.size,
          kind: file.type.startsWith("image/") ? "IMAGE" : "DOCUMENT",
          uploadedById: user.id,
        },
      });
      await tx.collaborationActivity.create({
        data: {
          collaborationId: collaboration.id,
          actorId: user.id,
          action: "FILE_ATTACHED",
          title: `${name} attached`,
        },
      });
      await tx.collaboration.update({
        where: { id: collaboration.id },
        data: { lastActivityAt: new Date() },
      });
      return saved;
    })
    .catch(async (error) => {
      await deletePrivateFile(url).catch(() => undefined);
      throw error;
    });
  await logAudit(org.id, user.id, "COLLABORATION_FILE_ATTACHED", {
    targetType: "collaboration",
    targetId: collaboration.id,
    metadata: { attachmentId: attachment.id, size: file.size },
  });
  return NextResponse.json(
    {
      attachment: {
        ...attachment,
        url: undefined,
      },
    },
    { status: 201 },
  );
});

export const DELETE = withAccess(async (request, { params }) => {
  const { org, user } = await requireOrgAccess(
    params.org,
    PERMISSIONS.COLLAB_EDIT,
  );
  const body = await request.json().catch(() => ({}));
  const attachment = await prisma.collaborationAttachment.findFirst({
    where: {
      id: typeof body.attachmentId === "string" ? body.attachmentId : "",
      collaborationId: params.id,
      collaboration: { organizationId: org.id },
    },
  });
  if (!attachment) {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }
  await prisma.$transaction([
    prisma.collaborationAttachment.delete({ where: { id: attachment.id } }),
    prisma.collaborationActivity.create({
      data: {
        collaborationId: params.id,
        actorId: user.id,
        action: "FILE_REMOVED",
        title: `${attachment.name} removed`,
      },
    }),
  ]);
  await deletePrivateFile(attachment.url).catch(() => undefined);
  await logAudit(org.id, user.id, "COLLABORATION_FILE_REMOVED", {
    targetType: "collaboration",
    targetId: params.id,
    metadata: { attachmentId: attachment.id },
  });
  return NextResponse.json({ ok: true });
});
