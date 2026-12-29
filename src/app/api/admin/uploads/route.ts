import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/dal";
import { MAX_UPLOAD_BYTES, isImageModule } from "@/lib/images";
import { ForbiddenError, ValidationError } from "@/server/errors";
import { TooManyUploadsError, uploadImage } from "@/server/services/image-service";
import { StorageNotConfiguredError } from "@/server/storage/types";

export const runtime = "nodejs"; // sharp needs Node
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const MULTIPART_OVERHEAD = 64 * 1024;

const fail = (status: number, error: string) => NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });

/** Server Actions get an origin check from Next.js. A route handler does not, so we do it here. */
function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin) return origin === new URL(request.url).origin;
  const site = request.headers.get("sec-fetch-site");
  return site === "same-origin" || site === "none";
}

/**
 * POST multipart/form-data: `file` (the picture) and `module` ("businesses" or "services").
 * Every check happens here on the server: same origin, signed in, permission for that module (in the service), size, rate limit and real file type.
 */
export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "This request was blocked.");

  const user = await getCurrentUser();
  if (!user) return fail(401, "Please sign in again.");

  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_UPLOAD_BYTES + MULTIPART_OVERHEAD) return fail(413, "The picture is too large.");

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, "The upload could not be read.");
  }
  const target = form.get("module");
  const file = form.get("file");
  if (!isImageModule(target)) return fail(400, "Unknown upload type.");
  if (!(file instanceof File)) return fail(400, "Choose a picture to upload.");

  try {
    const bytes = Buffer.from(await file.arrayBuffer());
    const image = await uploadImage(user, target, { bytes });
    return NextResponse.json({ image }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof ForbiddenError) return fail(403, "You do not have permission to upload pictures here.");
    if (error instanceof ValidationError) return fail(400, Object.values(error.fieldErrors)[0] ?? "This picture cannot be used.");
    if (error instanceof TooManyUploadsError) return fail(429, error.message);
    if (error instanceof StorageNotConfiguredError) return fail(503, "Picture storage is not set up yet. Ask the site developer to add the R2 settings.");
    console.error("Image upload failed:", error instanceof Error ? error.name : "unknown");
    return fail(500, "The picture could not be saved. Please try again.");
  }
}
