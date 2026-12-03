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
]);
const BUCKET_NAME = "partner-kyc";

export async function POST(request: Request) {
  const { user, error: authError } = await getAuthUserFromRequest(request);
  if (!user) {
    return NextResponse.json({ error: authError || "Unauthorized" }, { status: 401 });
  }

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
  const base64Data = match[2];
  const buffer = Buffer.from(base64Data, "base64");

  if (buffer.byteLength > 2 * 1024 * 1024) {
    return NextResponse.json(
      { error: "Image is too large. Please keep under 2MB." },
      { status: 400 }
    );
  }

  const ext = mimeType.includes("png") ? "png" : "jpg";
  const filePath = `${user.id}/${kind}-${Date.now()}.${ext}`;

  try {
    const supabase = getSupabaseAdminClient();
    // Ensure bucket exists (idempotent)
    const { data: buckets } = await supabase.storage.listBuckets();
    const hasBucket = buckets?.some((b) => b.name === BUCKET_NAME);
    if (!hasBucket) {
      await supabase.storage.createBucket(BUCKET_NAME, {
        public: false,
        fileSizeLimit: 2 * 1024 * 1024,
      });
    }

    const { error: uploadErr } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(filePath, buffer, {
        contentType: mimeType,
        upsert: true,
      });

    if (!uploadErr) {
      const { data: signed } = await supabase.storage
        .from(BUCKET_NAME)
        .createSignedUrl(filePath, 60 * 60 * 24 * 365);

      if (signed?.signedUrl) {
        return NextResponse.json({ url: signed.signedUrl, storage: "supabase" });
      }
    }
  } catch {
    // Fall back to compressed data URL below so onboarding never fails
  }

  return NextResponse.json({ url: dataUrl, storage: "inline" });
}
