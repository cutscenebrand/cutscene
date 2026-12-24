import { Router, Request, Response } from "express";
import { 
  createSupportTicket, 
  getSupportTickets, 
  updateTicketStatus, 
  deleteSupportTicket,
  getAIStoreReport 
} from "../controllers/supportController";
import { verifyTicket } from "../middleware/authMiddleware";
import { isAdmin } from "../middleware/adminMiddleware";
import { imageUpload } from "../middleware/imageUpload";
import { isLimited, recordHit } from "../middleware/rateLimit";

const router = Router();

// Public route to submit support ticket
router.post("/", createSupportTicket);

// Public route to upload ticket image attachment
router.post("/upload", (req: Request, res: Response) => {
  const key = `support-upload:${req.ip}`;
  if (isLimited(key, 20)) {
    return res.status(429).json({ message: "رفعت صور كتير. استنى ربع ساعة وجرّب تاني." });
  }
  recordHit(key);
  imageUpload("ticket-")(req, res);
});

// Admin-only routes
router.get("/admin/tickets", verifyTicket, isAdmin, getSupportTickets);
router.put("/admin/tickets/:id", verifyTicket, isAdmin, updateTicketStatus);
router.delete("/admin/tickets/:id", verifyTicket, isAdmin, deleteSupportTicket);
router.get("/admin/insights", verifyTicket, isAdmin, getAIStoreReport);

export default router;
