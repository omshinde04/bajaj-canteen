"use client";

const DEFAULT_MAX_DIMENSION = 1280;
const DEFAULT_TARGET_MAX_BYTES = 350 * 1024; // 350 KB target for fast mobile upload
const DEFAULT_INITIAL_QUALITY = 0.78;
const DEFAULT_MIN_QUALITY = 0.5;
const SKIP_COMPRESSION_BELOW_BYTES = 180 * 1024;

/**
 * Format a kilobyte value for compact UI badges.
 * @param {number} sizeKb
 * @returns {string}
 */
export function formatSizeKb(sizeKb) {
  const n = Number(sizeKb);
  if (!Number.isFinite(n) || n <= 0) return "";
  if (n >= 1024) return `${(n / 1024).toFixed(1)} MB`;
  return `${Math.round(n)} KB`;
}

function toJpegFileName(originalName = "evidence.jpg") {
  const base = originalName.replace(/\.[^/.]+$/, "") || "evidence";
  return `${base}.jpg`;
}

function isGifFile(file) {
  return (
    (file?.type || "").toLowerCase() === "image/gif" ||
    /\.gif$/i.test(file?.name || "")
  );
}

function canvasToJpegBlob(canvas, quality) {
  return new Promise((resolve, reject) => {
    if (typeof canvas.toBlob !== "function") {
      reject(new Error("Canvas toBlob unavailable"));
      return;
    }
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Failed to encode compressed JPEG"));
          return;
        }
        resolve(blob);
      },
      "image/jpeg",
      quality
    );
  });
}

async function decodeImageSource(file) {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close?.(),
      };
    } catch {
      // Fall back to HTMLImageElement below if createImageBitmap fails
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Browser could not decode image"));
      el.src = objectUrl;
    });
    return {
      source: img,
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

/**
 * Compress camera/iOS photos client-side before uploading so high-res phone images
 * upload reliably and fast on plant mobile networks.
 * Falls back gracefully to the original file if decoding fails (e.g. desktop HEIC).
 *
 * @param {File} file
 * @param {Object} [options]
 * @returns {Promise<{file: File, originalBytes: number, compressedBytes: number, savedPercent: number, wasCompressed: boolean}>}
 */
export async function compressImageForUpload(file, options = {}) {
  const originalBytes = file?.size || 0;
  if (!file || typeof document === "undefined" || isGifFile(file)) {
    return {
      file,
      originalBytes,
      compressedBytes: originalBytes,
      savedPercent: 0,
      wasCompressed: false,
    };
  }

  const maxDimension = options.maxDimension ?? DEFAULT_MAX_DIMENSION;
  const targetMaxBytes = options.targetMaxBytes ?? DEFAULT_TARGET_MAX_BYTES;
  const initialQuality = options.initialQuality ?? DEFAULT_INITIAL_QUALITY;
  const minQuality = options.minQuality ?? DEFAULT_MIN_QUALITY;

  let decoded = null;
  try {
    decoded = await decodeImageSource(file);
    const { source, width: origW, height: origH } = decoded;
    if (!origW || !origH) {
      throw new Error("Empty image dimensions");
    }

    const largestSide = Math.max(origW, origH);
    const isJpeg = /^image\/jpe?g$/i.test(file.type || "");
    if (isJpeg && originalBytes <= SKIP_COMPRESSION_BELOW_BYTES && largestSide <= maxDimension) {
      return {
        file,
        originalBytes,
        compressedBytes: originalBytes,
        savedPercent: 0,
        wasCompressed: false,
      };
    }

    const scale = largestSide > maxDimension ? maxDimension / largestSide : 1;
    let targetW = Math.max(1, Math.round(origW * scale));
    let targetH = Math.max(1, Math.round(origH * scale));

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D context unavailable");
    }

    const drawToCanvas = (w, h) => {
      canvas.width = w;
      canvas.height = h;
      // Fill white so transparent PNG/HEIC alpha channels flatten cleanly into JPEG
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(source, 0, 0, w, h);
    };

    drawToCanvas(targetW, targetH);

    let quality = initialQuality;
    let bestBlob = await canvasToJpegBlob(canvas, quality);

    while (bestBlob.size > targetMaxBytes && quality > minQuality) {
      quality = Math.max(minQuality, Number((quality - 0.1).toFixed(2)));
      bestBlob = await canvasToJpegBlob(canvas, quality);
    }

    // If still above targetMaxBytes (e.g. very detailed 4K texture), step dimensions down once
    if (bestBlob.size > targetMaxBytes && Math.max(targetW, targetH) > 960) {
      const shrink = 960 / Math.max(targetW, targetH);
      targetW = Math.max(1, Math.round(targetW * shrink));
      targetH = Math.max(1, Math.round(targetH * shrink));
      drawToCanvas(targetW, targetH);
      bestBlob = await canvasToJpegBlob(canvas, minQuality);
    }

    const isHeicLike =
      /^image\/hei[cf]$/i.test(file.type || "") || /\.hei[cf]$/i.test(file.name || "");

    // Use original only if already standard JPEG/PNG/WebP and smaller than compressed result
    if (!isHeicLike && bestBlob.size >= originalBytes && originalBytes <= targetMaxBytes) {
      return {
        file,
        originalBytes,
        compressedBytes: originalBytes,
        savedPercent: 0,
        wasCompressed: false,
      };
    }

    const compressedFile = new File([bestBlob], toJpegFileName(file.name), {
      type: "image/jpeg",
      lastModified: Date.now(),
    });

    const savedPercent =
      originalBytes > 0
        ? Math.max(0, Math.round(((originalBytes - compressedFile.size) / originalBytes) * 100))
        : 0;

    return {
      file: compressedFile,
      originalBytes,
      compressedBytes: compressedFile.size,
      savedPercent,
      wasCompressed: true,
    };
  } catch {
    // Graceful fallback: send original file so server/Cloudinary handles exotic formats
    return {
      file,
      originalBytes,
      compressedBytes: originalBytes,
      savedPercent: 0,
      wasCompressed: false,
    };
  } finally {
    decoded?.cleanup?.();
  }
}

/**
 * Compress an image client-side and upload it to /api/uploads.
 *
 * @param {File} rawFile
 * @param {Object} [options]
 * @param {(stage: "compressing" | "uploading") => void} [options.onStage]
 * @returns {Promise<{url: string, filename: string, sizeKb: number, originalSizeKb: number, savedPercent: number, wasCompressed: boolean, mimeType: string}>}
 */
export async function uploadEvidencePhoto(rawFile, options = {}) {
  if (!rawFile) {
    throw new Error("No photo selected.");
  }

  options.onStage?.("compressing");
  const compressed = await compressImageForUpload(rawFile, options);

  options.onStage?.("uploading");
  const formData = new FormData();
  formData.append("file", compressed.file);

  const res = await fetch("/api/uploads", {
    method: "POST",
    body: formData,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success || !data.url) {
    throw new Error(data.error || "Photo upload failed. Please retry.");
  }

  const originalSizeKb = Math.max(1, Math.round(compressed.originalBytes / 1024));
  const finalSizeKb = data.sizeKb || Math.max(1, Math.round(compressed.compressedBytes / 1024));
  const savedPercent =
    originalSizeKb > finalSizeKb
      ? Math.round(((originalSizeKb - finalSizeKb) / originalSizeKb) * 100)
      : compressed.savedPercent;

  return {
    ...data,
    sizeKb: finalSizeKb,
    originalSizeKb,
    savedPercent,
    wasCompressed: compressed.wasCompressed || savedPercent > 0,
  };
}
