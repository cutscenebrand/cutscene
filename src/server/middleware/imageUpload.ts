import { Request, Response } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

/** The type comes from the file's own bytes: the name and mimetype are whatever the client says they are. */
export function detectImageExt(buf: Buffer): ".jpg" | ".png" | ".webp" | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return ".jpg";
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return ".png";
  if (buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP") return ".webp";
  return null;
}

export const imageUpload = (prefix = "") => (req: Request, res: Response) => {
  upload.single("image")(req, res, async (err: any) => {
    if (err) return res.status(400).json({ message: err.message || "Failed to upload file." });
    if (!req.file) return res.status(400).json({ message: "No file uploaded." });

    const ext = detectImageExt(req.file.buffer);
    if (!ext) return res.status(400).json({ message: "مسموح فقط بصور JPEG أو PNG أو WEBP." });

    try {
      const filename = `${prefix}${crypto.randomUUID()}${ext}`;
      await fs.promises.writeFile(path.join(process.cwd(), "uploads", filename), req.file.buffer);
      res.json({ url: `/uploads/${filename}` });
    } catch (writeErr) {
      console.error("Upload write error:", writeErr);
      res.status(500).json({ message: "Failed to save file." });
    }
  });
};
