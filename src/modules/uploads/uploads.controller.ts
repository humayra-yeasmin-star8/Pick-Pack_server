import type { Request, Response } from "express";

const notImplemented = (_req: Request, res: Response) => {
  res.status(501).json({
    success: false,
    error: {
      code: "NOT_IMPLEMENTED",
      message: "Upload operation is not implemented yet.",
    },
  });
};

const uploadImage = async (req: Request, res: Response) => notImplemented(req, res);
const getUploadSignature = async (req: Request, res: Response) => notImplemented(req, res);

export default {
  uploadImage,
  getUploadSignature,
};
