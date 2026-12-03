import { describe, it, expect, vi, afterEach } from "vitest";
import {
  formatSizeKb,
  compressImageForUpload,
  uploadEvidencePhoto,
} from "../lib/image-upload";

afterEach(() => {
  vi.restoreAllMocks();
  delete globalThis.document;
  delete globalThis.createImageBitmap;
});

describe("Client-Side Image Compression & Upload Helper", () => {
  it("formats KB and MB sizes cleanly", () => {
    expect(formatSizeKb(0)).toBe("");
    expect(formatSizeKb(-5)).toBe("");
    expect(formatSizeKb(184.4)).toBe("184 KB");
    expect(formatSizeKb(1536)).toBe("1.5 MB");
  });

  it("skips compression cleanly for GIF files", async () => {
    const gifFile = new File([new Uint8Array(5000)], "anim.gif", {
      type: "image/gif",
    });
    const res = await compressImageForUpload(gifFile);
    expect(res.wasCompressed).toBe(false);
    expect(res.file).toBe(gifFile);
  });

  it("downscales high-res iOS photo and compresses to JPEG under target size", async () => {
    const mockCtx = {
      fillStyle: "",
      fillRect: vi.fn(),
      drawImage: vi.fn(),
    };
    const mockCanvas = {
      width: 0,
      height: 0,
      getContext: () => mockCtx,
      toBlob: (cb, type, quality) => {
        // Simulate larger blob at high quality, smaller blob at <= 0.68
        const byteCount = quality > 0.7 ? 420 * 1024 : 180 * 1024;
        cb(new Blob([new Uint8Array(byteCount)], { type }));
      },
    };

    globalThis.document = {
      createElement: (tag) => (tag === "canvas" ? mockCanvas : {}),
    };

    const closeMock = vi.fn();
    globalThis.createImageBitmap = vi.fn(async () => ({
      width: 4032,
      height: 3024,
      close: closeMock,
    }));

    const largeIphoneFile = new File(
      [new Uint8Array(3.5 * 1024 * 1024)],
      "IMG_4821.HEIC",
      { type: "image/heic" }
    );

    const res = await compressImageForUpload(largeIphoneFile);
    expect(res.wasCompressed).toBe(true);
    expect(res.file.name).toBe("IMG_4821.jpg");
    expect(res.file.type).toBe("image/jpeg");
    expect(res.compressedBytes).toBe(180 * 1024);
    expect(res.savedPercent).toBeGreaterThan(90);
    expect(mockCanvas.width).toBe(1280);
    expect(mockCanvas.height).toBe(960);
    expect(closeMock).toHaveBeenCalledTimes(1);
  });

  it("falls back gracefully to original file when browser cannot decode image", async () => {
    globalThis.document = { createElement: () => ({}) };
    globalThis.createImageBitmap = vi.fn(async () => {
      throw new Error("Unsupported HEIC codec on this desktop browser");
    });

    const rawFile = new File([new Uint8Array(1024)], "photo.heic", {
      type: "image/heic",
    });

    const res = await compressImageForUpload(rawFile);
    expect(res.wasCompressed).toBe(false);
    expect(res.file).toBe(rawFile);
  });

  it("tracks compression + upload stages and returns size savings", async () => {
    const stages = [];
    const sampleFile = new File([new Uint8Array(1000 * 1024)], "camera.jpg", {
      type: "image/jpeg",
    });

    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        success: true,
        url: "https://res.cloudinary.com/demo/image/upload/v1/evidence.jpg",
        filename: "evidence.jpg",
        sizeKb: 190,
        mimeType: "image/jpeg",
      }),
    }));

    const result = await uploadEvidencePhoto(sampleFile, {
      onStage: (s) => stages.push(s),
    });

    expect(stages).toEqual(["compressing", "uploading"]);
    expect(result.url).toContain("https://res.cloudinary.com");
    expect(result.sizeKb).toBe(190);
    expect(result.originalSizeKb).toBe(1000);
    expect(result.savedPercent).toBe(81);
  });

  it("throws clean error if upload endpoint returns failure", async () => {
    const sampleFile = new File([new Uint8Array(50 * 1024)], "small.jpg", {
      type: "image/jpeg",
    });

    globalThis.fetch = vi.fn(async () => ({
      ok: false,
      json: async () => ({ success: false, error: "Rate limit exceeded" }),
    }));

    await expect(uploadEvidencePhoto(sampleFile)).rejects.toThrow("Rate limit exceeded");
  });

  it("supports per-point single live photo URL and fieldId attribution in Submission model", async () => {
    const Submission = (await import("@/models/Submission")).default;
    const sub = new Submission({
      checkSheet: "6b11707fa19af66adde0e5d9",
      department: "6b1159e04b53ed611f6191bc",
      shift: "6b0599a6fde0145b61b8ac3c",
      submittedBy: "6b115a144b53ed611f6191be",
      responses: [
        {
          fieldId: "f_cleanliness",
          label: "Visual Cleanliness & Surface Hygiene Check",
          fieldType: "boolean",
          value: true,
          isConforming: true,
          photoUrl: "https://res.cloudinary.com/demo/image/upload/v1/pt1.jpg",
        },
      ],
      photos: [
        {
          url: "https://res.cloudinary.com/demo/image/upload/v1/pt1.jpg",
          caption: "Visual Cleanliness & Surface Hygiene Check — Live Photo",
          fieldId: "f_cleanliness",
          fileSizeKb: 140,
        },
        {
          url: "https://res.cloudinary.com/demo/image/upload/v1/extra.jpg",
          caption: "Floor Area — Live Photo",
          fieldId: "",
          fileSizeKb: 180,
        },
      ],
    });

    expect(sub.responses[0].photoUrl).toContain("pt1.jpg");
    expect(sub.photos[0].fieldId).toBe("f_cleanliness");
    expect(sub.photos).toHaveLength(2);
  });
});
