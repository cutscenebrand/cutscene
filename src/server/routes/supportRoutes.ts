import { Router, Request, Response } from "express";
import multer from "multer";
import path from "path";
import crypto from "crypto";
import { 
  createSupportTicket, 
  getSupportTickets, 
  updateTicketStatus, 
  deleteSupportTicket,
  getAIStoreReport 
} from "../controllers/supportController";
import { verifyTicket } from "../middleware/authMiddleware";
import { isAdmin } from "../middleware/adminMiddleware";

const router = Router();

// Set up public multer storage for support ticket attachments (e.g. screenshots of payment or website errors)
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(process.cwd(), 'uploads/'));
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const uuid = crypto.randomUUID();
    cb(null, `ticket-${uuid}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("مسموح فقط بصور JPEG, PNG أو WEBP."));
    }
  }
});

// Public route to submit support ticket
router.post("/", createSupportTicket);

// Public route to upload ticket image attachment
router.post("/upload", (req: Request, res: Response) => {
  upload.single("image")(req, res, (err: any) => {
    if (err) {
      return res.status(400).json({ message: err.message || "Failed to upload attachment." });
    }
    if (!req.file) {
      return res.status(400).json({ message: "No file uploaded." });
    }
    res.json({ url: `/uploads/${req.file.filename}` });
  });
});

// Admin-only routes
router.get("/admin/tickets", verifyTicket, isAdmin, getSupportTickets);
router.put("/admin/tickets/:id", verifyTicket, isAdmin, updateTicketStatus);
router.delete("/admin/tickets/:id", verifyTicket, isAdmin, deleteSupportTicket);
router.get("/admin/insights", verifyTicket, isAdmin, getAIStoreReport);

export default router;
