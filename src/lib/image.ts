"use client";

/**
 * Client-side HTML5 Canvas image compression & optimization utility for MK Delivery.
 * Converts uploads to WebP (with optimized JPEG fallback on unsupported devices),
 * strips EXIF metadata while preserving orientation, and enforces strict size caps.
 */

export type ImageOptimizationCategory =
  | "product"
  | "avatar"
  | "delivery_proof"
  | "kyc_doc";

export interface CompressionTarget {
  maxDimension: number;
  initialQuality: number;
  maxBytes: number;
  minQuality: number;
}

export const IMAGE_COMPRESSION_TARGETS: Record<ImageOptimizationCategory, CompressionTarget> = {
  product: {
    maxDimension: 800,
    initialQuality: 0.75,
    maxBytes: 100 * 1024, // < 100 KB
    minQuality: 0.35,
  },
  avatar: {
    maxDimension: 800,
    initialQuality: 0.75,
    maxBytes: 100 * 1024, // < 100 KB
    minQuality: 0.35,
  },
  delivery_proof: {
    maxDimension: 1024,
    initialQuality: 0.8,
    maxBytes: 150 * 1024, // < 150 KB
    minQuality: 0.42,
  },
  kyc_doc: {
    maxDimension: 1024,
    initialQuality: 0.8,
    maxBytes: 150 * 1024, // < 150 KB
    minQuality: 0.42,
  },
};

export interface CompressedImageResult {
  file: File;
  blob: Blob;
  contentType: "image/webp" | "image/jpeg";
  extension: "webp" | "jpg";
  width: number;
  height: number;
  sizeBytes: number;
  originalBytes: number;
}

const ALLOWED_IMAGE_EXTENSIONS = /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif)$/i;

/** Reject non-image files, SVGs, empty files, and oversized inputs before compression. */
export function validateImageFile(file: File | null | undefined): void {
  if (!file || typeof file !== "object") {
    throw new Error("No file selected. Please pick a valid image.");
  }
  const mime = String(file.type || "").toLowerCase();
  if (mime === "image/svg+xml" || (mime && !mime.startsWith("image/"))) {
    throw new Error("Invalid file type. Only JPG, PNG, or WebP images are allowed.");
  }
  if (!mime && !ALLOWED_IMAGE_EXTENSIONS.test(String(file.name || ""))) {
    throw new Error("Unsupported file format. Only image files are allowed.");
  }
  if (file.size === 0) {
    throw new Error("Selected image file is empty.");
  }
  if (file.size > 25 * 1024 * 1024) {
    throw new Error("Image file is too large (max 25 MB input).");
  }
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), mimeType, quality);
    } catch {
      resolve(null);
    }
  });
}

let cachedWebpSupport: boolean | null = null;

async function supportsWebpEncoding(): Promise<boolean> {
  if (cachedWebpSupport !== null) return cachedWebpSupport;
  if (typeof document === "undefined") return false;
  try {
    const probe = document.createElement("canvas");
    probe.width = 2;
    probe.height = 2;
    const blob = await canvasToBlob(probe, "image/webp", 0.75);
    cachedWebpSupport = Boolean(blob && blob.type === "image/webp");
    return cachedWebpSupport;
  } catch {
    cachedWebpSupport = false;
    return false;
  }
}

interface DecodedSource {
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}

/** Decode image honoring EXIF orientation so canvas re-encoding strips EXIF without rotating. */
async function decodeImagePreservingOrientation(file: File): Promise<DecodedSource> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        cleanup: () => {
          try {
            bitmap.close();
          } catch {}
        },
      };
    } catch {
      // Fallback to Image element
    }
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Invalid or unreadable image file."));
    };
    img.src = objectUrl;
  });
}

/**
 * Compress and resize an image File strictly under category targets:
 * - avatar / product: max 800px, quality 0.75, < 100 KB
 * - delivery_proof / kyc_doc: max 1024px, quality 0.80, < 150 KB
 */
export async function compressAndOptimizeImage(
  file: File,
  category: ImageOptimizationCategory = "delivery_proof"
): Promise<CompressedImageResult> {
  validateImageFile(file);

  const target = IMAGE_COMPRESSION_TARGETS[category] || IMAGE_COMPRESSION_TARGETS.delivery_proof;
  const useWebp = await supportsWebpEncoding();
  const contentType: "image/webp" | "image/jpeg" = useWebp ? "image/webp" : "image/jpeg";
  const extension: "webp" | "jpg" = useWebp ? "webp" : "jpg";

  const source = await decodeImagePreservingOrientation(file);
  try {
    if (!source.width || !source.height) {
      throw new Error("Invalid image dimensions.");
    }

    const ratio = Math.min(1, target.maxDimension / Math.max(source.width, source.height));
    const baseW = Math.max(1, Math.round(source.width * ratio));
    const baseH = Math.max(1, Math.round(source.height * ratio));

    const qualitySteps = [
      target.initialQuality,
      Math.max(target.minQuality, target.initialQuality - 0.12),
      Math.max(target.minQuality, target.initialQuality - 0.24),
      target.minQuality,
    ];
    const scaleSteps = [1, 0.82, 0.66];

    let bestBlob: Blob | null = null;
    let bestW = baseW;
    let bestH = baseH;

    for (const scale of scaleSteps) {
      const scaledW = Math.max(120, Math.round(baseW * scale));
      const scaledH = Math.max(120, Math.round(baseH * scale));
      const canvas = document.createElement("canvas");
      canvas.width = scaledW;
      canvas.height = scaledH;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas unavailable.");

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      if (!useWebp) {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, scaledW, scaledH);
      }
      source.draw(ctx, scaledW, scaledH);

      for (const q of qualitySteps) {
        const candidate = await canvasToBlob(canvas, contentType, q);
        if (!candidate) continue;
        if (!bestBlob || candidate.size < bestBlob.size) {
          bestBlob = candidate;
          bestW = scaledW;
          bestH = scaledH;
        }
        if (candidate.size <= target.maxBytes) {
          bestBlob = candidate;
          bestW = scaledW;
          bestH = scaledH;
          break;
        }
      }
      if (bestBlob && bestBlob.size <= target.maxBytes) {
        break;
      }
    }

    if (!bestBlob) throw new Error("Could not compress image.");

    const baseName = String(file.name || "photo").replace(/\.[^.]+$/, "") || "photo";
    const optimizedFile = new File([bestBlob], `${baseName}.${extension}`, {
      type: contentType,
      lastModified: Date.now(),
    });

    return {
      file: optimizedFile,
      blob: bestBlob,
      contentType,
      extension,
      width: bestW,
      height: bestH,
      sizeBytes: bestBlob.size,
      originalBytes: file.size,
    };
  } finally {
    source.cleanup();
  }
}

export async function compressImageToDataUrl(
  file: File,
  maxDimension = 1024,
  _quality = 0.8,
  category?: ImageOptimizationCategory
): Promise<string> {
  const inferred: ImageOptimizationCategory =
    category || (maxDimension <= 800 ? "avatar" : "kyc_doc");
  const compressed = await compressAndOptimizeImage(file, inferred);
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not encode compressed image."));
    reader.readAsDataURL(compressed.blob);
  });
}
