import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const MAX_UPLOAD_BYTES = 3 * 1024 * 1024;

const IMAGE_EXTENSIONS: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

export type ImageDataUrlResult =
  | { ok: true; value: { mime: string; extension: string; buffer: Buffer } }
  | { ok: false; message: string };

/**
 * Validates a base64 image data URL without touching the filesystem.
 * Accepts PNG, JPEG, WebP and GIF images up to MAX_UPLOAD_BYTES.
 */
export function parseImageDataUrl(input: unknown): ImageDataUrlResult {
  if (typeof input !== "string" || input.trim().length === 0) {
    return { ok: false, message: "dataUrl must be a base64 image data URL." };
  }

  const match = /^data:(image\/[a-z+.-]+);base64,([A-Za-z0-9+/=\s]+)$/i.exec(
    input.trim(),
  );
  if (!match) {
    return {
      ok: false,
      message: "dataUrl must be a base64 image data URL.",
    };
  }

  const mime = (match[1] ?? "").toLowerCase();
  const extension = IMAGE_EXTENSIONS[mime];
  if (!extension) {
    return {
      ok: false,
      message: "Only PNG, JPEG, WebP and GIF images are supported.",
    };
  }

  const base64 = (match[2] ?? "").replace(/\s+/g, "");
  if (base64.length === 0 || base64.length % 4 !== 0) {
    return { ok: false, message: "dataUrl contains invalid base64 data." };
  }

  const buffer = Buffer.from(base64, "base64");
  if (buffer.length === 0) {
    return { ok: false, message: "The uploaded image is empty." };
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      message: `Images must be ${Math.floor(MAX_UPLOAD_BYTES / (1024 * 1024))} MB or smaller.`,
    };
  }

  return { ok: true, value: { mime, extension, buffer } };
}

export function getUploadDirectory(): string {
  return fileURLToPath(new URL("../../../uploads/", import.meta.url));
}

export async function saveImageFile(
  buffer: Buffer,
  extension: string,
): Promise<string> {
  const directory = getUploadDirectory();
  await mkdir(directory, { recursive: true });
  const filename = `${randomUUID()}.${extension}`;
  await writeFile(path.join(directory, filename), buffer);
  return filename;
}
