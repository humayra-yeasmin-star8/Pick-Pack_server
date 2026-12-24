const UPLOAD_FOLDER = "pickandpack";
const UPLOAD_TIMEOUT_MS = 30_000;

export interface CloudinarySettings {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

/** Null when Cloudinary is not set up; photos then stay in the local folder. */
export function readCloudinarySettings(env = process.env): CloudinarySettings | null {
  const cloudName = env.CLOUDINARY_CLOUD_NAME?.trim() ?? "";
  const apiKey = env.CLOUDINARY_API_KEY?.trim() ?? "";
  const apiSecret = env.CLOUDINARY_API_SECRET?.trim() ?? "";
  const given = [cloudName, apiKey, apiSecret].filter(Boolean).length;
  if (given === 0) return null;
  // Falling back quietly would lose photos on the live site.
  if (given < 3) {
    throw new Error(
      "Cloudinary needs CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.",
    );
  }
  return { cloudName, apiKey, apiSecret };
}

/** Stores a photo online and resolves to its public https address. */
export async function uploadToCloudinary(
  settings: CloudinarySettings,
  buffer: Buffer,
  mime: string,
): Promise<string> {
  const form = new FormData();
  form.set("file", `data:${mime};base64,${buffer.toString("base64")}`);
  form.set("folder", UPLOAD_FOLDER);

  const credentials = Buffer.from(`${settings.apiKey}:${settings.apiSecret}`).toString("base64");
  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(settings.cloudName)}/image/upload`,
    {
      method: "POST",
      headers: { Authorization: `Basic ${credentials}` },
      body: form,
      signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
    },
  );
  const body = (await response.json().catch(() => null)) as {
    secure_url?: unknown;
    error?: { message?: unknown };
  } | null;
  if (!response.ok || typeof body?.secure_url !== "string") {
    throw new Error(`Cloudinary refused the photo (${response.status}): ${String(body?.error?.message ?? "no reason given")}`);
  }
  return body.secure_url;
}
