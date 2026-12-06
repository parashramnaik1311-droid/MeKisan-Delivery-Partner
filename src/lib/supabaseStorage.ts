"use client";

import { compressAndOptimizeImage, type ImageOptimizationCategory } from "./image";
import { getSupabaseBrowserClient } from "./supabase/client";

export type UploadStage = "validating" | "compressing" | "uploading" | "cleaning" | "done";

export interface UploadProgressEvent {
  stage: UploadStage;
  progress: number;
  message: string;
}

export interface UploadOptimizedImageParams {
  file: File;
  bucketName: string;
  folderPath: string;
  category: ImageOptimizationCategory;
  kind?: string;
  oldImageUrl?: string | null;
  authFetch?: (input: string, init?: RequestInit) => Promise<Response>;
  timeoutMs?: number;
  onProgress?: (event: UploadProgressEvent) => void;
}

export interface UploadOptimizedImageResult {
  publicUrl: string;
  filePath: string;
  bucketName: string;
  contentType: "image/webp" | "image/jpeg";
  sizeBytes: number;
  originalBytes: number;
}

export function extractStoragePathFromUrl(
  imageUrl: string | null | undefined,
  bucketName: string
): string | null {
  if (!imageUrl || typeof imageUrl !== "string") return null;
  const trimmed = imageUrl.trim();
  if (!trimmed.startsWith("http")) return null;
  try {
    const parsed = new URL(trimmed);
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

function generateRandomId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  }
  return `${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message)), timeoutMs);
    promise.then(
      (val) => {
        window.clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export async function deleteOldStorageImage(
  oldImageUrl: string | null | undefined,
  bucketName: string,
  authFetch?: (input: string, init?: RequestInit) => Promise<Response>
): Promise<void> {
  const objectPath = extractStoragePathFromUrl(oldImageUrl, bucketName);
  if (!objectPath) return;

  try {
    const supabase = getSupabaseBrowserClient();
    const { error } = await supabase.storage.from(bucketName).remove([objectPath]);
    if (!error) return;
  } catch {
    // Fall back to authenticated backend cleanup below
  }

  try {
    const fetcher = authFetch || fetch;
    await fetcher("/api/kyc-upload", {
      method: "DELETE",
      body: JSON.stringify({ bucketName, publicUrl: oldImageUrl }),
    });
  } catch {
    // Non-blocking orphan cleanup
  }
}

/**
 * Reusable client-side compression + Supabase Storage upload pipeline for MK Delivery:
 * - Compresses to WebP/JPEG under strict byte targets (< 100 KB / < 150 KB)
 * - Uploads with 1-year Cache-Control ('31536000') & collision-free filename
 * - Falls back seamlessly to authenticated `/api/kyc-upload` multipart endpoint if RLS restricts direct upload
 * - Automatically deletes replaced `oldImageUrl`
 */
export async function uploadOptimizedImage({
  file,
  bucketName,
  folderPath,
  category,
  kind,
  oldImageUrl,
  authFetch,
  timeoutMs = 20000,
  onProgress,
}: UploadOptimizedImageParams): Promise<UploadOptimizedImageResult> {
  onProgress?.({ stage: "validating", progress: 10, message: "Validating image..." });
  onProgress?.({ stage: "compressing", progress: 35, message: "Compressing photo..." });

  const compressed = await compressAndOptimizeImage(file, category);
  const cleanFolder = String(folderPath || "uploads")
    .replace(/^\/+|\/+$/g, "")
    .replace(/[^a-zA-Z0-9/_-]/g, "_");
  const filePath = `${cleanFolder}/${Date.now()}_${generateRandomId()}.${compressed.extension}`;

  onProgress?.({ stage: "uploading", progress: 70, message: "Uploading to Supabase..." });

  let publicUrl = "";

  // Direct client-side upload for public buckets (delivery-proofs, avatars, kisan-photos)
  if (bucketName !== "partner-kyc") {
    try {
      const supabase = getSupabaseBrowserClient();
      const uploadRes = await withTimeout(
        supabase.storage.from(bucketName).upload(filePath, compressed.file, {
          contentType: compressed.contentType,
          cacheControl: "31536000",
          upsert: false,
        }),
        timeoutMs,
        "Upload timed out. Please check your internet connection and retry."
      );
      if (!uploadRes.error) {
        const { data: pubData } = supabase.storage.from(bucketName).getPublicUrl(filePath);
        if (pubData?.publicUrl) {
          publicUrl = pubData.publicUrl;
        }
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes("timed out")) {
        throw err;
      }
    }
  }

  // Server-assisted multipart upload (handles private `partner-kyc` signed URL or pending RLS)
  if (!publicUrl) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      const formData = new FormData();
      formData.append("file", compressed.file);
      formData.append("bucketName", bucketName);
      formData.append("folderPath", cleanFolder);
      formData.append("filePath", filePath);
      if (kind) formData.append("kind", kind);
      if (oldImageUrl) formData.append("oldImageUrl", oldImageUrl);

      const fetcher = authFetch || fetch;
      const res = await fetcher("/api/kyc-upload", {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });
      const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        throw new Error(json.error || `Upload failed (${res.status}). Please retry.`);
      }
      publicUrl = json.url;
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        throw new Error("Upload timed out. Please check your connection and retry.");
      }
      throw err instanceof Error ? err : new Error("Upload failed. Please retry.");
    } finally {
      window.clearTimeout(timer);
    }
  }

  if (oldImageUrl) {
    onProgress?.({ stage: "cleaning", progress: 92, message: "Removing old photo..." });
    await deleteOldStorageImage(oldImageUrl, bucketName, authFetch);
  }

  onProgress?.({ stage: "done", progress: 100, message: "Uploaded ✓" });

  return {
    publicUrl,
    filePath,
    bucketName,
    contentType: compressed.contentType,
    sizeBytes: compressed.sizeBytes,
    originalBytes: compressed.originalBytes,
  };
}
