import { NextResponse } from "next/server";
import { getAuthUserFromRequest, getSupabaseAdminClient } from "@/lib/supabase/server";

const ALLOWED_KINDS = new Set([
  "aadhaar_front",
  "aadhaar_back",
  "selfie",
  "pan_card",
  "driving_license",
  "vehicle_rc",
  "insurance",
  "live_selfie",
  "pickup_proof",
  "drop_proof",
  "avatar",
]);
const ALLOWED_BUCKETS = new Set(["partner-kyc", "delivery-proofs", "avatars", "kisan-photos"]);
const ALLOWED_MIME_TYPES = new Set(["image/webp", "image/jpeg", "image/jpg", "image/png"]);

function extractStoragePath(publicUrl: string, bucketName: string): string | null {
  if (!publicUrl) return null;
  try {
    const parsed = new URL(publicUrl.trim());
    const markers = [
      `/storage/v1/object/public/${bucketName}/`,
      `/storage/v1/object/sign/${bucketName}/`,
    ];
    for (const marker of markers) {
      const idx = parsed.pathname.indexOf(marker);
      if (idx !== -1) {
        return decodeURIComponent(parsed.pathname.slice(idx + marker.length));
      }
    }
    return null;
  } catch {
    return null;
  }
}

async function ensureBucket(
  supabase: ReturnType<typeof getSupabaseAdminClient>,
  bucketName: string
) {
  const { data: buckets } = await supabase.storage.listBuckets();
  const hasBucket = buckets?.some((b) => b.name === bucketName);
  if (!hasBucket) {
    await supabase.storage.createBucket(bucketName, {
      public: bucketName !== "partner-kyc",
      fileSizeLimit: 2 * 1024 * 1024,
    });
  }
}

export async function POST(request: Request) {
  const { user, error: authError } = await getAuthUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: authError || "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdminClient();
  const contentTypeHeader = request.headers.get("content-type") || "";

  // Preferred multipart FormData upload for compressed WebP/JPEG blobs
  if (contentTypeHeader.includes("multipart/form-data")) {
    try {
      const formData = await request.formData();
      const file = formData.get("file");
      const rawBucket = String(formData.get("bucketName") || "partner-kyc").trim();
      const bucketName = ALLOWED_BUCKETS.has(rawBucket) ? rawBucket : "partner-kyc";
      const kind = String(formData.get("kind") || "kyc").trim();
      const rawFolder = String(formData.get("folderPath") || `${user.id}/${kind}`)
        .replace(/^\/+|\/+$/g, "")
        .replace(/[^a-zA-Z0-9/_-]/g, "_");
      const requestedPath = String(formData.get("filePath") || "").trim();
      const oldImageUrl = String(formData.get("oldImageUrl") || "").trim();

      if (!file || typeof file === "string" || typeof file.arrayBuffer !== "function") {
        return NextResponse.json({ error: "Valid compressed image file is required" }, { status: 400 });
      }
      const mime = String(file.type || "").toLowerCase();
      if (!ALLOWED_MIME_TYPES.has(mime)) {
        return NextResponse.json({ error: "Only WebP, JPEG, or PNG images are supported" }, { status: 400 });
      }
      if (file.size <= 0 || file.size > 1024 * 1024) {
        return NextResponse.json({ error: "Compressed image must be under 1 MB" }, { status: 400 });
      }

      await ensureBucket(supabase, bucketName);

      const ext = mime === "image/webp" ? "webp" : mime === "image/png" ? "png" : "jpg";
      const filePath =
        requestedPath && /^[a-zA-Z0-9/_-]+\.(webp|jpe?g|png)$/i.test(requestedPath)
          ? requestedPath.replace(/^\/+/, "")
          : `${rawFolder}/${Date.now()}_${Math.random().toString(36).slice(2, 10)}.${ext}`;

      const buffer = Buffer.from(await file.arrayBuffer());
      const { error: uploadErr } = await supabase.storage
        .from(bucketName)
        .upload(filePath, buffer, {
          contentType: mime === "image/jpg" ? "image/jpeg" : mime,
          cacheControl: "31536000",
          upsert: false,
        });

      if (uploadErr) {
        return NextResponse.json(
          { error: `Storage upload failed: ${uploadErr.message}` },
          { status: 500 }
        );
      }

      let resolvedUrl = "";
      if (bucketName === "partner-kyc") {
        const { data: signed } = await supabase.storage
          .from(bucketName)
          .createSignedUrl(filePath, 60 * 60 * 24 * 365);
        resolvedUrl = signed?.signedUrl || "";
      }
      if (!resolvedUrl) {
        const { data: pub } = supabase.storage.from(bucketName).getPublicUrl(filePath);
        resolvedUrl = pub?.publicUrl || "";
      }

      if (oldImageUrl) {
        const oldPath = extractStoragePath(oldImageUrl, bucketName);
        if (oldPath && oldPath !== filePath) {
          await supabase.storage.from(bucketName).remove([oldPath]).catch(() => {});
        }
      }

      return NextResponse.json({
        url: resolvedUrl,
        filePath,
        bucketName,
        storage: "supabase",
      });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Upload failed" },
        { status: 500 }
      );
    }
  }

  // Legacy JSON base64 upload fallback
  let body: { kind?: string; dataUrl?: string };
  try {
    body = (await request.json()) as { kind?: string; dataUrl?: string };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const kind = String(body.kind || "");
  const dataUrl = String(body.dataUrl || "");
  if (!ALLOWED_KINDS.has(kind)) {
    return NextResponse.json({ error: "Invalid KYC document kind" }, { status: 400 });
  }

  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    return NextResponse.json({ error: "Invalid image data URL" }, { status: 400 });
  }

  const mimeType = match[1];
  const buffer = Buffer.from(match[2], "base64");
  if (buffer.byteLength > 2 * 1024 * 1024) {
    return NextResponse.json({ error: "Image is too large. Keep under 2MB." }, { status: 400 });
  }

  const ext = mimeType.includes("webp") ? "webp" : mimeType.includes("png") ? "png" : "jpg";
  const filePath = `${user.id}/${kind}-${Date.now()}.${ext}`;

  try {
    await ensureBucket(supabase, "partner-kyc");
    const { error: uploadErr } = await supabase.storage
      .from("partner-kyc")
      .upload(filePath, buffer, {
        contentType: mimeType,
        cacheControl: "31536000",
        upsert: false,
      });

    if (!uploadErr) {
      const { data: signed } = await supabase.storage
        .from("partner-kyc")
        .createSignedUrl(filePath, 60 * 60 * 24 * 365);

      if (signed?.signedUrl) {
        return NextResponse.json({ url: signed.signedUrl, storage: "supabase" });
      }
    }
  } catch {
    // Fallback below
  }

  return NextResponse.json({ url: dataUrl, storage: "inline" });
}

export async function DELETE(request: Request) {
  const { user } = await getAuthUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await request.json()) as { bucketName?: string; publicUrl?: string };
    const rawBucket = String(body.bucketName || "delivery-proofs").trim();
    const bucketName = ALLOWED_BUCKETS.has(rawBucket) ? rawBucket : "delivery-proofs";
    const objectPath = extractStoragePath(String(body.publicUrl || ""), bucketName);
    if (!objectPath) return NextResponse.json({ ok: true, deleted: false });

    const supabase = getSupabaseAdminClient();
    await supabase.storage.from(bucketName).remove([objectPath]);
    return NextResponse.json({ ok: true, deleted: true });
  } catch {
    return NextResponse.json({ ok: true, deleted: false });
  }
}
