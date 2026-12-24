import type { Request, Response } from "express";

import { readCloudinarySettings, uploadToCloudinary } from "./uploads.cloudinary.ts";
import { parseImageDataUrl, saveImageFile } from "./uploads.storage.ts";

function errorEnvelope(req: Request, code: string, message: string) {
  return {
    success: false,
    error: {
      code,
      message,
      requestId: (req.headers["x-request-id"] as string) || "",
      timestamp: new Date().toISOString(),
    },
  };
}

function sendSuccess<T>(req: Request, res: Response, data: T) {
  res.status(200).json({
    success: true,
    data,
    meta: {
      requestId: (req.headers["x-request-id"] as string) || "",
      timestamp: new Date().toISOString(),
    },
  });
}

const uploadImage = async (req: Request, res: Response) => {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const parsed = parseImageDataUrl(body.dataUrl ?? body.image);
    if (!parsed.ok) {
      res.status(400).json(errorEnvelope(req, "VALIDATION_ERROR", parsed.message));
      return;
    }

    const { buffer, extension, mime } = parsed.value;
    const cloudinary = readCloudinarySettings();
    if (cloudinary) {
      sendSuccess(req, res, { url: await uploadToCloudinary(cloudinary, buffer, mime) });
      return;
    }

    const filename = await saveImageFile(buffer, extension);
    const url = `${req.protocol}://${req.get("host") ?? ""}/uploads/${filename}`;
    sendSuccess(req, res, { url, filename });
  } catch (error) {
    console.error("Upload API error:", error);
    res
      .status(500)
      .json(
        errorEnvelope(
          req,
          "INTERNAL_ERROR",
          "An unexpected error occurred while saving the image.",
        ),
      );
  }
};

const notImplemented = (_req: Request, res: Response) => {
  res.status(501).json({
    success: false,
    error: {
      code: "NOT_IMPLEMENTED",
      message: "Upload signature is not implemented; use data URL uploads.",
    },
  });
};

const getUploadSignature = async (req: Request, res: Response) =>
  notImplemented(req, res);

export default {
  uploadImage,
  getUploadSignature,
};
